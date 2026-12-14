const ALLOWED_TEXT_EXTENSIONS = new Set([
  '.md',
  '.markdown',
  '.txt',
  '.json',
  '.yaml',
  '.yml',
  '.csv',
  '.toml',
])

export const WORKSPACE_FILE_FOLDERS = Object.freeze([
  { value: '大纲', label: '大纲/' },
  { value: '设定', label: '设定/' },
  { value: '设定/角色', label: '设定/角色/' },
  { value: '追踪', label: '追踪/' },
  { value: '参考资料', label: '参考资料/' },
  { value: '', label: '工作区根目录' },
])

export function countTreeFiles(nodes = []) {
  if (!Array.isArray(nodes)) return 0
  let total = 0
  for (const node of nodes) {
    if (!node || typeof node !== 'object') continue
    if (node.type === 'file') total += 1
    else if (node.type === 'directory' && Array.isArray(node.children)) {
      total += countTreeFiles(node.children)
    }
  }
  return total
}

export function flattenTreeFiles(nodes = []) {
  const result = []
  const visit = (list) => {
    if (!Array.isArray(list)) return
    for (const node of list) {
      if (!node || typeof node !== 'object') continue
      if (node.type === 'file') result.push(node)
      else if (node.type === 'directory') visit(node.children)
    }
  }
  visit(nodes)
  return result
}

export function isReadOnlyWorkspaceFile(relativePath) {
  return String(relativePath || '').replace(/\\/g, '/').replace(/^\/+/, '') === 'yemu.json'
}

export function extractWorkspaceTreeNodes(payload) {
  if (Array.isArray(payload)) return payload
  if (Array.isArray(payload?.nodes)) return payload.nodes
  if (Array.isArray(payload?.tree)) return payload.tree
  if (Array.isArray(payload?.tree?.nodes)) return payload.tree.nodes
  return []
}

export function workspaceNodeChapterNumber(node) {
  if (!node || node.type !== 'file') return null
  const num = node.chapterNumber ?? node.chapter?.number
  return num != null && Number.isFinite(Number(num)) ? Number(num) : null
}

export function findChapterForWorkspaceNode(node, chapters = []) {
  const chapterNum = workspaceNodeChapterNumber(node)
  if (chapterNum == null) return null
  return chapters.find((chapter) => Number(chapter.id) === chapterNum) || null
}

export function normalizeNewWorkspaceFilePath(folder, rawName) {
  const cleanFolder = String(folder || '')
    .replace(/\\/g, '/')
    .replace(/^\/+|\/+$/g, '')
  const trimmed = String(rawName || '')
    .trim()
    .replace(/\\/g, '/')
    .replace(/^\/+|\/+$/g, '')

  if (!trimmed) {
    return { ok: false, error: '请输入文件名' }
  }

  const combined = cleanFolder ? `${cleanFolder}/${trimmed}` : trimmed
  const segments = combined.split('/').filter(Boolean)
  if (!segments.length || segments.some((seg) => seg === '.' || seg === '..' || seg.startsWith('.'))) {
    return { ok: false, error: '文件路径不能包含隐藏目录或上级跳转' }
  }
  if (segments.some((seg) => /[<>:"|?*\u0000-\u001f]/.test(seg))) {
    return { ok: false, error: '文件名包含非法字符' }
  }

  const last = segments[segments.length - 1]
  const dotIndex = last.lastIndexOf('.')
  const ext = dotIndex > 0 ? last.slice(dotIndex).toLowerCase() : ''
  let finalName = last
  if (!ext) {
    finalName = `${last}.md`
  } else if (!ALLOWED_TEXT_EXTENSIONS.has(ext)) {
    return { ok: false, error: '仅支持创建 Markdown / 文本类文件（.md、.txt、.json、.yaml 等）' }
  }

  segments[segments.length - 1] = finalName
  const normalizedPath = segments.join('/')
  if (isReadOnlyWorkspaceFile(normalizedPath)) {
    return { ok: false, error: 'yemu.json 为作品元信息文件，请改用其他文件名' }
  }

  const title = finalName.replace(/\.[^.]+$/, '')
  return { ok: true, path: normalizedPath, title }
}

export function joinWorkspaceAbsolutePath(root, relativePath = '') {
  const base = String(root || '').trim()
  if (!base) return ''
  const rel = String(relativePath || '').trim().replace(/^[/\\]+/, '')
  if (!rel) return base
  const sep = base.includes('\\') ? '\\' : '/'
  const trimmedBase = base.replace(/[/\\]+$/, '')
  const normalizedRel = rel.split(/[/\\]+/).filter(Boolean).join(sep)
  return `${trimmedBase}${sep}${normalizedRel}`
}
