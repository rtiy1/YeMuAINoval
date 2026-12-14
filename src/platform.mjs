export function normalizeApiBase(value) {
  const input = String(value || '').trim()
  if (!input) return '/api'
  if (input.startsWith('/')) return input.replace(/\/+$/, '') || '/api'

  const withProtocol = /^[a-z][a-z\d+.-]*:\/\//i.test(input) ? input : `http://${input}`
  let url
  try {
    url = new URL(withProtocol)
  } catch {
    throw new Error('服务器地址格式不正确')
  }
  if (!['http:', 'https:'].includes(url.protocol)) throw new Error('服务器地址仅支持 HTTP 或 HTTPS')
  url.username = ''
  url.password = ''
  url.search = ''
  url.hash = ''
  const path = url.pathname.replace(/\/+$/, '')
  url.pathname = /\/api$/i.test(path) ? path : `${path}/api`
  return url.toString().replace(/\/$/, '')
}

export function getApiBase() {
  const configured = import.meta.env.VITE_API_URL
  if (configured) return normalizeApiBase(configured)
  return '/api'
}

export async function appFetch(input, init) {
  return globalThis.fetch(input, init)
}

export async function sendAgentNotification({ title, body }) {
  if (typeof document !== 'undefined' && document.visibilityState === 'visible' && document.hasFocus()) return false
  if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return false
  new Notification(String(title || '夜幕 AI 小说'), { body: String(body || '') })
  return true
}

function safeFileName(value, fallback = '文稿.txt') {
  const normalized = String(value || '')
    .replace(/[<>:"/\\|?*\u0000-\u001f]/g, '_')
    .replace(/[. ]+$/g, '')
    .trim()
  return normalized || fallback
}

function browserDownload({ fileName, content, mimeType }) {
  const blob = new Blob([content], { type: mimeType })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = fileName
  anchor.click()
  URL.revokeObjectURL(url)
}

export async function saveTextDocument({ fileName, content }) {
  const normalizedName = safeFileName(fileName)
  if (isDesktopShell()) {
    try {
      const [{ save }, { invoke }] = await Promise.all([
        import('@tauri-apps/plugin-dialog'),
        import('@tauri-apps/api/core'),
      ])
      const targetPath = await save({
        title: '导出文稿',
        defaultPath: normalizedName,
        filters: [
          { name: '文本文档', extensions: ['txt', 'md'] },
        ],
      })
      if (!targetPath) return { saved: false, path: null }
      await invoke('save_text_file', { path: String(targetPath), content: String(content ?? '') })
      return { saved: true, path: String(targetPath) }
    } catch {
      // 桌面保存失败时回退浏览器下载，确保导出不中断。
    }
  }
  browserDownload({ fileName: normalizedName, content, mimeType: 'text/plain;charset=utf-8' })
  return { saved: true, path: null }
}

export const EDITOR_PREFERENCES_KEY = 'yemu:editor-preferences'
export const EDITOR_FONT_SIZES = Object.freeze([
  { value: 15, label: '小' },
  { value: 16, label: '标准' },
  { value: 18, label: '大' },
])
export const EDITOR_LINE_HEIGHTS = Object.freeze([
  { value: 1.8, label: '紧凑' },
  { value: 2.05, label: '舒适' },
  { value: 2.35, label: '宽松' },
])
export const DEFAULT_EDITOR_PREFERENCES = Object.freeze({
  theme: 'system',
  fontSize: 16,
  lineHeight: 2.05,
  panelWidths: Object.freeze({ chapter: 300, assistant: 420 }),
})

function preferenceObject(value) {
  return value && typeof value === 'object' && !Array.isArray(value) ? value : {}
}

function preferenceWidth(value, minimum, maximum, fallback) {
  return Number.isFinite(value) && value > 0 ? Math.min(maximum, Math.max(minimum, Math.round(value))) : fallback
}

export function normalizeEditorPreferences(value = {}) {
  const source = preferenceObject(value)
  const widths = preferenceObject(source.panelWidths)
  return {
    theme: ['system', 'light', 'dark'].includes(source.theme) ? source.theme : 'system',
    fontSize: EDITOR_FONT_SIZES.some((option) => option.value === source.fontSize) ? source.fontSize : 16,
    lineHeight: EDITOR_LINE_HEIGHTS.some((option) => option.value === source.lineHeight) ? source.lineHeight : 2.05,
    panelWidths: {
      chapter: preferenceWidth(widths.chapter, 220, 420, 300),
      assistant: preferenceWidth(widths.assistant, 320, 520, 420),
    },
  }
}

export function mergeEditorPreferences(current, patch) {
  const base = normalizeEditorPreferences(current)
  const update = preferenceObject(patch)
  return normalizeEditorPreferences({
    ...base,
    ...update,
    panelWidths: { ...base.panelWidths, ...preferenceObject(update.panelWidths) },
  })
}

function parsePreferenceObject(value) {
  try {
    const parsed = JSON.parse(value)
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : null
  } catch {
    return null
  }
}

export function readEditorPreferences(storage) {
  try {
    const target = storage ?? globalThis.localStorage
    const saved = parsePreferenceObject(target?.getItem(EDITOR_PREFERENCES_KEY))
    if (saved) return normalizeEditorPreferences(saved)
    return normalizeEditorPreferences({
      theme: target?.getItem('story-studio-theme'),
      panelWidths: parsePreferenceObject(target?.getItem('yemu:editor-panel-widths')),
    })
  } catch {
    return normalizeEditorPreferences()
  }
}

export function writeEditorPreferences(preferences, storage) {
  try {
    const target = storage ?? globalThis.localStorage
    if (!target) return false
    target.setItem(EDITOR_PREFERENCES_KEY, JSON.stringify(normalizeEditorPreferences(preferences)))
    return true
  } catch {
    return false
  }
}

export function resolveEditorTheme(mode, systemDark = false) {
  return mode === 'light' || mode === 'dark' ? mode : systemDark ? 'dark' : 'light'
}

export const WRITING_AIDS_KEY = 'yemu:writing-aids'
export const PAPER_TONES = Object.freeze([
  { value: 'clean', label: '洁净白纸' },
  { value: 'warm', label: '暖纸护眼' },
])
export const CHAPTER_TARGET_WORD_OPTIONS = Object.freeze([0, 1000, 2000, 3000, 4000, 5000])
export const DEFAULT_WRITING_AIDS = Object.freeze({
  paragraphIndent: false,
  paperTone: 'clean',
  chapterTargetWords: 2000,
})

export function normalizeWritingAids(value = {}) {
  const source = preferenceObject(value)
  const rawTarget = Number(source.chapterTargetWords)
  const chapterTargetWords = CHAPTER_TARGET_WORD_OPTIONS.includes(rawTarget)
    ? rawTarget
    : DEFAULT_WRITING_AIDS.chapterTargetWords
  return {
    paragraphIndent: source.paragraphIndent === true,
    paperTone: PAPER_TONES.some((tone) => tone.value === source.paperTone) ? source.paperTone : DEFAULT_WRITING_AIDS.paperTone,
    chapterTargetWords,
  }
}

export function mergeWritingAids(current, patch) {
  return normalizeWritingAids({ ...normalizeWritingAids(current), ...preferenceObject(patch) })
}

export function readWritingAids(storage) {
  try {
    const target = storage ?? globalThis.localStorage
    const saved = parsePreferenceObject(target?.getItem(WRITING_AIDS_KEY))
    return saved ? normalizeWritingAids(saved) : normalizeWritingAids()
  } catch {
    return normalizeWritingAids()
  }
}

export function writeWritingAids(aids, storage) {
  try {
    const target = storage ?? globalThis.localStorage
    if (!target) return false
    target.setItem(WRITING_AIDS_KEY, JSON.stringify(normalizeWritingAids(aids)))
    return true
  } catch {
    return false
  }
}

// 是否运行在 Tauri 桌面壳里。壳会注入 __TAURI_INTERNALS__。
export function isDesktopShell() {
  return typeof window !== 'undefined' && Boolean(window.__TAURI_INTERNALS__)
}

// 判断当前平台是否为 macOS，用于显示贴合操作系统的快捷键文案（⌘ vs Ctrl）。
export function isMacPlatform(nav = globalThis.navigator) {
  const platform = String(nav?.userAgentData?.platform || nav?.platform || nav?.userAgent || '')
  return /mac|iphone|ipad|ipod/i.test(platform)
}

export function formatShortcut(key, { shift = false, mac = isMacPlatform() } = {}) {
  const normalizedKey = String(key || '').trim().toUpperCase()
  if (!normalizedKey) return ''
  if (mac) return shift ? `⇧⌘${normalizedKey}` : `⌘${normalizedKey}`
  return shift ? `Ctrl+Shift+${normalizedKey}` : `Ctrl+${normalizedKey}`
}

// 原生文件夹选择器。浏览器里返回 null，调用方应回退到手输路径。
// 动态 import 是为了让浏览器构建不把 Tauri 包打进主 bundle。
export async function pickWorkspaceFolder({ title = '选择作品工作区', buttonLabel = '打开' } = {}) {
  if (!isDesktopShell()) return null
  try {
    const { open } = await import('@tauri-apps/plugin-dialog')
    const selected = await open({
      directory: true,
      multiple: false,
      title,
      buttonLabel,
    })
    if (!selected) return null
    return Array.isArray(selected) ? selected[0] : String(selected)
  } catch {
    return null
  }
}

// 同步窗口标题（桌面壳同步原生标题栏，浏览器同步 document.title）。
export async function setDesktopWindowTitle(title) {
  const label = String(title || '').trim() || '叙事工坊'
  if (typeof document !== 'undefined') document.title = label
  if (!isDesktopShell()) return false
  try {
    const { invoke } = await import('@tauri-apps/api/core')
    await invoke('set_desktop_title', { title: label })
    return true
  } catch {
    try {
      const { getCurrentWindow } = await import('@tauri-apps/api/window')
      await getCurrentWindow().setTitle(label)
      return true
    } catch {
      return false
    }
  }
}

// 在系统文件管理器（资源管理器 / Finder）中定位当前工作区目录或文件。
export async function revealWorkspaceInFileManager(targetPath) {
  const cleaned = String(targetPath || '').trim()
  if (!cleaned || !isDesktopShell()) return false
  const { invoke } = await import('@tauri-apps/api/core')
  try {
    await invoke('reveal_workspace_in_explorer', { path: cleaned })
    return true
  } catch {
    await invoke('plugin:opener|reveal_item_in_dir', { paths: [cleaned] })
    return true
  }
}

// 桌面无边框窗口原生控制（最小化 / 最大化还原 / 关闭 / 查询最大化状态）。
export async function minimizeDesktopWindow() {
  if (!isDesktopShell()) return false
  try {
    const { getCurrentWindow } = await import('@tauri-apps/api/window')
    await getCurrentWindow().minimize()
    return true
  } catch {
    return false
  }
}

export async function toggleMaximizeDesktopWindow() {
  if (!isDesktopShell()) return null
  try {
    const { getCurrentWindow } = await import('@tauri-apps/api/window')
    const win = getCurrentWindow()
    await win.toggleMaximize()
    return await win.isMaximized()
  } catch {
    return null
  }
}

export async function closeDesktopWindow() {
  if (!isDesktopShell()) return false
  try {
    const { getCurrentWindow } = await import('@tauri-apps/api/window')
    await getCurrentWindow().close()
    return true
  } catch {
    return false
  }
}

export async function getDesktopWindowMaximized() {
  if (!isDesktopShell()) return false
  try {
    const { getCurrentWindow } = await import('@tauri-apps/api/window')
    return Boolean(await getCurrentWindow().isMaximized())
  } catch {
    return false
  }
}

// 订阅桌面壳发出的原生菜单动作、文件拖拽与窗口状态事件。浏览器环境下为空操作。
export function subscribeDesktopEvents({ onMenuAction, onDragState, onDropPaths, onMaximizedChange } = {}) {
  if (!isDesktopShell()) return () => {}
  let disposed = false
  const unlisteners = []

  void import('@tauri-apps/api/event')
    .then(async ({ listen }) => {
      if (disposed) return
      if (typeof onMenuAction === 'function') {
        const un = await listen('desktop://menu-action', (event) => {
          if (!disposed && typeof event?.payload === 'string') onMenuAction(event.payload)
        })
        if (disposed) un()
        else unlisteners.push(un)
      }
      if (typeof onDragState === 'function') {
        const un = await listen('desktop://drag-state', (event) => {
          if (!disposed) onDragState(Boolean(event?.payload))
        })
        if (disposed) un()
        else unlisteners.push(un)
      }
      if (typeof onDropPaths === 'function') {
        const un = await listen('desktop://drop-paths', (event) => {
          if (!disposed && Array.isArray(event?.payload) && event.payload.length) {
            onDropPaths(event.payload.map((item) => String(item)))
          }
        })
        if (disposed) un()
        else unlisteners.push(un)
      }
      if (typeof onMaximizedChange === 'function') {
        const un = await listen('desktop://maximized-changed', (event) => {
          if (!disposed) onMaximizedChange(Boolean(event?.payload))
        })
        if (disposed) un()
        else unlisteners.push(un)
      }
    })
    .catch(() => undefined)

  return () => {
    disposed = true
    while (unlisteners.length) {
      const fn = unlisteners.pop()
      try { fn?.() } catch { /* ignore */ }
    }
  }
}
