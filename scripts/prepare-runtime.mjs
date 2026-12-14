// 准备桌面版运行时目录（打包瘦身 + 独立启动自检）
// ---------------------------------------------------------------
// `tauri build` 的 bundle.resources 原先直接指向仓库根，把整个 node_modules
// （含 onnxruntime / fastembed / @huggingface 等 800MB+ 的 ML 依赖、以及
// 全部 devDependencies）都打进安装包。
//
// 本脚本生成一个最小运行时目录 .server-runtime/，只包含：
//   server/  src/  skills/  dist/  package.json  LICENSE  index.html
//   node_modules/ ← server 与 agent-runtime 实际用到的第三方包 + @yemu/* 工作区包
//
// 用法：
//   bun scripts/prepare-runtime.mjs            # 生成 .server-runtime/
//   bun scripts/prepare-runtime.mjs --verify   # 生成后复制到系统临时目录做脱离仓库的启动自检
//   bun scripts/prepare-runtime.mjs --report   # 只打印依赖清单，不落盘
// ---------------------------------------------------------------
import { spawn } from 'node:child_process'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const outDir = path.join(repoRoot, '.server-runtime')

// 服务端直接 import 的第三方包。
const RUNTIME_PACKAGES = [
  'express',
  'express-rate-limit',
  'helmet',
]

// 服务端与 src/agent-runtime.ts 实际用到的工作区包（按 package.json 的真实包名落盘）。
const RUNTIME_WORKSPACES = [
  'packages/agent',
  'packages/catalog',
  'packages/ai',
  'packages/utils',
  'packages/wire',
  'packages/snapcompact',
  'packages/natives',
]

// 需要整体复制的应用目录。
const COPY_DIRS = ['server', 'src', 'skills']
// 仓库里的示例数据不该进安装包：桌面版的数据在应用数据目录。
const COPY_SKIP_DIRS = {
  server: new Set(['data']),
}
const COPY_FILES = ['LICENSE', 'index.html']
const TEST_FILE_PATTERN = /\.test\.[cm]?[jt]sx?$/i

async function exists(target) {
  return Boolean(await fs.stat(target).catch(() => null))
}

function log(message) {
  console.log(`[runtime] ${message}`)
}

async function copyDirectory(from, to, { skipDirs = new Set(), skipTests = false } = {}) {
  const entries = await fs.readdir(from, { withFileTypes: true })
  await fs.mkdir(to, { recursive: true })
  for (const entry of entries) {
    if (skipDirs.has(entry.name)) continue
    if (skipTests && entry.isFile() && TEST_FILE_PATTERN.test(entry.name)) continue
    const source = path.join(from, entry.name)
    const target = path.join(to, entry.name)
    if (entry.isDirectory()) {
      await copyDirectory(source, target, { skipDirs: skipTests ? new Set(['test', 'tests', '__tests__']) : new Set(), skipTests })
    } else if (entry.isFile() || entry.isSymbolicLink()) {
      const info = await fs.stat(source).catch(() => null)
      if (!info) continue
      if (info.isDirectory()) {
        await copyDirectory(source, target, { skipDirs: skipTests ? new Set(['test', 'tests', '__tests__']) : new Set(), skipTests })
      } else if (info.isFile()) {
        await fs.copyFile(source, target)
      }
    }
  }
}

async function directorySize(dir) {
  let total = 0
  const entries = await fs.readdir(dir, { withFileTypes: true }).catch(() => [])
  for (const entry of entries) {
    const target = path.join(dir, entry.name)
    if (entry.isDirectory()) total += await directorySize(target)
    else {
      const info = await fs.stat(target).catch(() => null)
      total += info?.size ?? 0
    }
  }
  return total
}

function formatSize(bytes) {
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`
}

async function loadWorkspaceManifests() {
  const entries = []
  const byName = new Map()
  for (const workspace of RUNTIME_WORKSPACES) {
    const source = path.join(repoRoot, workspace)
    const manifestPath = path.join(source, 'package.json')
    const raw = await fs.readFile(manifestPath, 'utf8').catch(() => null)
    if (!raw) continue
    const manifest = JSON.parse(raw)
    const name = String(manifest.name || '').trim()
    if (!name) continue
    const record = { workspace, source, name, manifest }
    entries.push(record)
    byName.set(name, record)
  }
  return { entries, byName }
}

// 解析包及其全部运行时依赖（含工作区包的第三方依赖与嵌套 node_modules）。
async function resolveDependencyClosure(roots, workspaceByName) {
  const reached = new Map() // packageName -> sourceDir
  const queue = []

  const enqueueDeps = (manifest, searchRoots) => {
    const deps = [
      ...Object.keys(manifest?.dependencies || {}),
      ...Object.keys(manifest?.optionalDependencies || {}),
    ]
    for (const dep of deps) {
      if (!dep || workspaceByName.has(dep)) continue
      queue.push({ name: dep, searchRoots })
    }
  }

  for (const rootPkg of roots) {
    queue.push({ name: rootPkg, searchRoots: [path.join(repoRoot, 'node_modules')] })
  }
  for (const ws of workspaceByName.values()) {
    enqueueDeps(ws.manifest, [path.join(ws.source, 'node_modules'), path.join(repoRoot, 'node_modules')])
  }

  while (queue.length) {
    const item = queue.shift()
    if (!item || reached.has(item.name) || workspaceByName.has(item.name)) continue

    let pkgDir = null
    for (const base of item.searchRoots) {
      const candidate = path.join(base, ...item.name.split('/'))
      if (await exists(path.join(candidate, 'package.json'))) {
        pkgDir = candidate
        break
      }
    }
    if (!pkgDir) continue

    reached.set(item.name, pkgDir)
    const raw = await fs.readFile(path.join(pkgDir, 'package.json'), 'utf8').catch(() => null)
    if (!raw) continue
    let manifest
    try {
      manifest = JSON.parse(raw)
    } catch {
      continue
    }
    enqueueDeps(manifest, [path.join(pkgDir, 'node_modules'), path.join(repoRoot, 'node_modules')])
  }
  return reached
}

// 脱离仓库目录验证 .server-runtime 能否独立启动并响应关键接口。
// 在仓库内部测试会被 Bun 向上解析父级 node_modules 掩盖漏打包的依赖。
async function verifyIsolatedRuntime() {
  const sandbox = await fs.mkdtemp(path.join(os.tmpdir(), 'yemu-runtime-verify-'))
  const runtimeCopy = path.join(sandbox, 'runtime')
  const dataDir = path.join(sandbox, 'data')
  const portFile = path.join(dataDir, 'port.txt')
  let child = null
  try {
    await copyDirectory(outDir, runtimeCopy)
    await fs.mkdir(dataDir, { recursive: true })
    let stderrLog = ''
    child = spawn(process.execPath, [path.join(runtimeCopy, 'server', 'index.mjs')], {
      cwd: runtimeCopy,
      env: {
        ...process.env,
        NODE_ENV: 'production',
        AUTH_SECRET: '0123456789abcdef0123456789abcdef',
        HOST: '127.0.0.1',
        PORT: '0',
        STORY_PORT_FILE: portFile,
        STORY_DATA_FILE: path.join(dataDir, 'db.json'),
        DESKTOP_DATA_DIR: dataDir,
        ALLOW_SHARED_MODEL_KEY: 'false',
      },
      stdio: ['ignore', 'pipe', 'pipe'],
    })
    child.stderr.on('data', (chunk) => { stderrLog += chunk.toString('utf8') })

    let exitCode = null
    child.once('exit', (code) => { exitCode = code ?? 0 })

    const deadline = Date.now() + 20_000
    let port = 0
    while (Date.now() < deadline) {
      if (exitCode !== null) {
        throw new Error(`独立运行时启动即退出（code=${exitCode}）：\n${stderrLog.trim()}`)
      }
      const raw = await fs.readFile(portFile, 'utf8').catch(() => '')
      const parsed = Number(raw.trim())
      if (Number.isInteger(parsed) && parsed > 0) {
        port = parsed
        break
      }
      await new Promise((resolve) => setTimeout(resolve, 150))
    }
    if (!port) {
      throw new Error(`独立运行时在 20s 内未写入端口文件：\n${stderrLog.trim()}`)
    }

    const baseUrl = `http://127.0.0.1:${port}`
    const health = await fetch(`${baseUrl}/api/health`).then((r) => {
      if (!r.ok) throw new Error(`/api/health 返回 ${r.status}`)
      return r.json()
    })
    const skills = await fetch(`${baseUrl}/api/ai/skills`).then((r) => {
      if (!r.ok) throw new Error(`/api/ai/skills 返回 ${r.status}`)
      return r.json()
    })
    const ws = await fetch(`${baseUrl}/api/workspace`).then((r) => {
      if (!r.ok) throw new Error(`/api/workspace 返回 ${r.status}`)
      return r.json()
    })
    if (!health?.ok || !Array.isArray(skills?.skills) || skills.skills.length < 10 || !Array.isArray(ws?.recent)) {
      throw new Error(`独立运行时接口返回异常：health=${JSON.stringify(health)} skills=${skills?.skills?.length}`)
    }
    log(`脱离仓库独立启动自检通过（port=${port}, skills=${skills.skills.length}）`)
  } finally {
    if (child && !child.killed) {
      child.kill('SIGTERM')
      await new Promise((resolve) => setTimeout(resolve, 250))
    }
    await fs.rm(sandbox, { recursive: true, force: true }).catch(() => undefined)
  }
}

async function main() {
  const reportOnly = process.argv.includes('--report')
  const shouldVerify = process.argv.includes('--verify')

  if (!(await exists(path.join(repoRoot, 'dist', 'index.html')))) {
    console.error('[runtime] 缺少 dist/，请先运行 `bun run build`')
    process.exitCode = 1
    return
  }

  log('解析运行时依赖闭包…')
  const { entries: workspaceEntries, byName: workspaceByName } = await loadWorkspaceManifests()
  const closure = await resolveDependencyClosure(RUNTIME_PACKAGES, workspaceByName)
  log(`需要 ${closure.size} 个第三方包 + ${workspaceEntries.length} 个工作区包`)
  if (reportOnly) {
    log(`工作区包：${workspaceEntries.map((item) => `${item.name} (${item.workspace})`).join(', ')}`)
    log(`第三方包：${[...closure.keys()].sort().join(', ')}`)
    return
  }

  await fs.rm(outDir, { recursive: true, force: true })
  await fs.mkdir(outDir, { recursive: true })

  for (const name of COPY_DIRS) {
    if (!(await exists(path.join(repoRoot, name)))) continue
    const skipDirs = COPY_SKIP_DIRS[name] || new Set()
    await copyDirectory(path.join(repoRoot, name), path.join(outDir, name), {
      skipDirs,
      skipTests: name !== 'skills',
    })
    log(`复制 ${name}/`)
  }
  for (const name of COPY_FILES) {
    if (!(await exists(path.join(repoRoot, name)))) continue
    await fs.copyFile(path.join(repoRoot, name), path.join(outDir, name))
  }
  await copyDirectory(path.join(repoRoot, 'dist'), path.join(outDir, 'dist'), {
    // og 图片只用于社交分享预览卡片，桌面应用里看不到。
    skipDirs: new Set(['og.png', 'og-ide.png']),
  })

  // 精简 package.json：去掉 devDependencies 与 scripts，避免打包器误判。
  const rootManifest = JSON.parse(await fs.readFile(path.join(repoRoot, 'package.json'), 'utf8'))
  const runtimeManifest = {
    name: rootManifest.name,
    version: rootManifest.version,
    private: true,
    type: rootManifest.type,
    dependencies: Object.fromEntries(
      RUNTIME_PACKAGES.map((name) => [name, rootManifest.dependencies?.[name] || 'latest']),
    ),
  }
  await fs.writeFile(path.join(outDir, 'package.json'), JSON.stringify(runtimeManifest, null, 2), 'utf8')

  // 拷贝第三方依赖：保留原有目录层级（@scope/name 与嵌套 node_modules）。
  for (const [name, source] of closure.entries()) {
    const target = path.join(outDir, 'node_modules', ...name.split('/'))
    await copyDirectory(source, target, { skipDirs: new Set(['test', 'tests', '__tests__']) })
  }
  // 工作区包按 package.json 声明的真实包名落盘（例如 packages/agent → node_modules/@yemu/agent-core）。
  for (const ws of workspaceEntries) {
    const target = path.join(outDir, 'node_modules', ...ws.name.split('/'))
    await copyDirectory(ws.source, target, {
      skipDirs: new Set(['node_modules', 'test', 'tests', '__tests__', 'dist', 'bench']),
      skipTests: true,
    })
    log(`复制 ${ws.workspace} → node_modules/${ws.name}`)
  }

  // 校验 tauri.conf.json 里声明的每个资源都实际存在。
  // 曾经因为 bundle.resources 还留着已删除的 public/ 导致 Windows 构建失败。
  const tauriConfigPath = path.join(repoRoot, 'src-tauri', 'tauri.conf.json')
  const tauriConfigRaw = await fs.readFile(tauriConfigPath, 'utf8').catch(() => null)
  if (tauriConfigRaw) {
    const resources = JSON.parse(tauriConfigRaw)?.bundle?.resources || []
    const missing = []
    for (const entry of resources) {
      const resolved = path.resolve(path.join(repoRoot, 'src-tauri'), entry)
      if (!(await exists(resolved))) missing.push(entry)
    }
    if (missing.length) {
      console.error('[runtime] tauri.conf.json 引用了不存在的资源：')
      for (const entry of missing) console.error(`  ${entry}`)
      process.exitCode = 1
      return
    }
    log(`tauri.conf.json 资源校验通过（${resources.length} 项）`)
  }

  const total = await directorySize(outDir)
  log(`完成：${outDir}（${formatSize(total)}）`)

  if (shouldVerify) {
    await verifyIsolatedRuntime()
  }
}

await main()
