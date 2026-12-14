// 桌面端命令面板（Ctrl+K / Cmd+K）构建与搜索逻辑。
// 纯函数模块，无 React / DOM 依赖，便于单元测试与后续扩展。

function normalizeText(value) {
  return String(value || '').trim().toLowerCase()
}

export function flattenWorkspaceTreeFiles(nodes = [], parentFolder = '') {
  if (!Array.isArray(nodes)) return []
  const files = []
  for (const node of nodes) {
    if (!node || typeof node !== 'object') continue
    if (node.type === 'directory') {
      const nextFolder = parentFolder ? `${parentFolder}/${node.name}` : String(node.name || '')
      files.push(...flattenWorkspaceTreeFiles(node.children || [], nextFolder))
      continue
    }
    if (node.type === 'file' && node.path) {
      files.push({
        type: 'file',
        path: String(node.path),
        name: String(node.name || node.path.split('/').pop() || node.path),
        folder: parentFolder || '根目录',
        chapterNumber: node.chapter?.number ?? node.chapterNumber ?? null,
      })
    }
  }
  return files
}

function matchScore(item, tokens) {
  if (!tokens.length) return 1
  const title = normalizeText(item.title)
  const subtitle = normalizeText(item.subtitle)
  const keywords = normalizeText(item.keywords)
  const haystack = `${title} ${subtitle} ${keywords}`
  for (const token of tokens) {
    if (!haystack.includes(token)) return 0
  }
  const fullQuery = tokens.join(' ')
  if (title === fullQuery) return 100
  if (title.startsWith(fullQuery)) return 80
  if (title.includes(fullQuery)) return 60
  if (tokens.every((token) => title.includes(token))) return 50
  return 25
}

function filterAndRank(items, tokens, emptyLimit) {
  if (!tokens.length) return items.slice(0, emptyLimit)
  const scored = []
  for (let index = 0; index < items.length; index += 1) {
    const item = items[index]
    const score = matchScore(item, tokens)
    if (score > 0) scored.push({ item, score, index })
  }
  scored.sort((left, right) => right.score - left.score || left.index - right.index)
  return scored.map((entry) => entry.item)
}

export function buildCommandPaletteItems({
  commands = [],
  chapters = [],
  treeNodes = [],
  ideas = [],
  query = '',
} = {}) {
  const tokens = normalizeText(query).split(/\s+/).filter(Boolean)

  const commandItems = (Array.isArray(commands) ? commands : []).map((command) => ({
    id: `cmd:${command.id}`,
    kind: 'command',
    commandId: command.id,
    title: String(command.title || ''),
    subtitle: String(command.subtitle || ''),
    shortcut: String(command.shortcut || ''),
    keywords: String(command.keywords || ''),
    icon: command.icon || 'command',
    active: Boolean(command.active),
  }))

  const chapterItems = (Array.isArray(chapters) ? chapters : []).map((chapter) => ({
    id: `chapter:${chapter.id}`,
    kind: 'chapter',
    chapter,
    title: String(chapter.title || `第 ${chapter.id} 章`),
    subtitle: `第 ${chapter.id} 章 · ${chapter.words ?? 0} 字${chapter.state === 'done' ? ' · 已完成' : ''}`,
    keywords: `第${chapter.id}章 chapter ${chapter.id} ${chapter.title || ''}`,
    icon: 'chapter',
  }))

  const chapterIds = new Set(chapterItems.map((item) => Number(item.chapter?.id)).filter((value) => Number.isFinite(value)))
  const rawFiles = flattenWorkspaceTreeFiles(treeNodes)
  const fileItems = rawFiles
    .filter((file) => !(file.chapterNumber != null && chapterIds.has(Number(file.chapterNumber))))
    .map((file) => ({
      id: `file:${file.path}`,
      kind: 'file',
      file,
      title: file.name,
      subtitle: file.path,
      keywords: `${file.folder} ${file.path} ${file.name}`,
      icon: 'file',
    }))

  const ideaItems = (Array.isArray(ideas) ? ideas : []).map((idea) => ({
    id: `idea:${idea.id}`,
    kind: 'idea',
    idea,
    title: String(idea.title || '未命名素材'),
    subtitle: `${idea.label || '灵感'}${idea.folder ? ` · ${idea.folder}` : ''}`,
    keywords: `${idea.label || ''} ${idea.folder || ''} ${(idea.tags || []).join(' ')} ${String(idea.body || '').slice(0, 160)}`,
    icon: 'idea',
  }))

  const sections = [
    { id: 'commands', label: '快捷命令', items: filterAndRank(commandItems, tokens, 8) },
    { id: 'chapters', label: '章节正文', items: filterAndRank(chapterItems, tokens, 6) },
    { id: 'files', label: '工作区文件', items: filterAndRank(fileItems, tokens, 6) },
    { id: 'ideas', label: '素材与灵感', items: filterAndRank(ideaItems, tokens, 4) },
  ].filter((group) => group.items.length > 0)

  const flat = []
  const groups = sections.map((group) => {
    const startIndex = flat.length
    const indexedItems = group.items.map((item, offset) => {
      const entry = { ...item, flatIndex: startIndex + offset }
      flat.push(entry)
      return entry
    })
    return { id: group.id, label: group.label, items: indexedItems }
  })

  return { groups, flat, total: flat.length }
}
