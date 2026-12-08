// 工作区 → 旧接口适配层
// ---------------------------------------------------------------
// 现有前端（App.jsx）通过 /api/projects/:projectId/chapters/:chapterId/draft
// 以及 /api/foreshadows、/api/story-memories、/api/dashboard 等接口工作，
// 其中 projectId 是作品 id、chapterId 是整数章节号。
//
// 本地工作区模式下：
//   projectId = 工作区根路径
//   chapterId = 从「正文/第NNN章_标题.md」解析出的章节号
//   结构化数据（伏笔/记忆/关系图/统计）落在 <工作区>/.yemu/*.json
//
// 这一层让现有 UI 无需改动就能跑在「文件夹即真相」之上。
// ---------------------------------------------------------------
import path from 'node:path'
import {
  chapterFileName,
  createChapter,
  deleteWorkspaceFile,
  listChapters,
  listSnapshots,
  parseChapterFileName,
  readSnapshot,
  readWorkspaceMeta,
  readWorkspaceState,
  readWorkspaceText,
  renameChapter,
  snapshotFile,
  workspaceSegment,
  writeWorkspaceMeta,
  writeWorkspaceState,
  writeWorkspaceText,
} from './workspace-store.mjs'
import { currentWorkspaceRoot } from './workspace-runtime.mjs'
import { relationshipGraph } from './story-artifacts.mjs'

export function workspaceRoot() {
  return currentWorkspaceRoot()
}

// projectId 既可能是工作区根路径，也可能是旧 db 里的 uuid。只有前者走磁盘。
export function isWorkspaceProjectId(projectId) {
  const root = workspaceRoot()
  return Boolean(root) && String(projectId) === String(root)
}

function workspaceFor(root = workspaceRoot()) {
  if (!root) throw Object.assign(new Error('尚未打开工作区'), { status: 409 })
  return { root, meta: null }
}

function countWords(text) {
  return String(text || '').replace(/\s/g, '').length
}

function formatWords(value) {
  return Number(value || 0).toLocaleString('en-US')
}

function localDateKey(date = new Date()) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function cleanSnippet(value, limit) {
  return String(value || '').replace(/\s+/g, ' ').trim().slice(0, limit)
}

async function readChapterOutline(workspace, number) {
  if (!Number.isFinite(Number(number))) return ''
  const token = String(number).padStart(3, '0')
  const file = await readWorkspaceText(workspace, `大纲/细纲_第${token}章.md`).catch(() => null)
  return file?.content || ''
}

// 前端「作品」对象：字段与旧 db.projects 保持一致，值来自 yemu.json 与磁盘统计。
export async function workspaceProject(root = workspaceRoot()) {
  const workspace = workspaceFor(root)
  const meta = await readWorkspaceMeta(workspace)
  const { chapters } = await listChapters(workspace)
  let totalWords = 0
  for (const chapter of chapters) {
    const file = await readWorkspaceText(workspace, chapter.path).catch(() => null)
    totalWords += countWords(file?.content)
  }
  const updatedAt = chapters.reduce((latest, chapter) => {
    const value = String(chapter.modifiedAt || '')
    return value > latest ? value : latest
  }, meta.updatedAt || '')
  const status = meta.status || '连载中'
  let progress = Number.isFinite(Number(meta.progress)) ? Number(meta.progress) : 0
  if (status === '已完结') progress = 100
  else if (totalWords > 0 && progress === 0) progress = 1
  return {
    id: workspace.root,
    userId: 'local-user',
    title: meta.title,
    type: meta.type,
    genre: meta.genre,
    style: meta.style,
    tone: meta.premise,
    premise: meta.premise,
    status,
    progress,
    words: formatWords(totalWords),
    updated: updatedAt ? '刚刚' : '',
    chapters: chapters.length,
    cover: 'cover-new',
    isActive: true,
    createdAt: meta.createdAt,
    updatedAt: updatedAt || meta.updatedAt,
  }
}

// 前端「章节」对象：id 用章节号，字段与旧 db.chapters 对齐。
export async function workspaceChapterList(root = workspaceRoot()) {
  const workspace = workspaceFor(root)
  const { chapters } = await listChapters(workspace)
  const output = []
  for (const [index, chapter] of chapters.entries()) {
    const [file, outline] = await Promise.all([
      readWorkspaceText(workspace, chapter.path).catch(() => null),
      readChapterOutline(workspace, chapter.number),
    ])
    output.push({
      id: chapter.number,
      number: chapter.number,
      title: chapter.title,
      path: chapter.path,
      fileName: chapter.fileName,
      outline,
      state: index === chapters.length - 1 ? 'current' : 'done',
      words: formatWords(countWords(file?.content)),
      createdAt: chapter.modifiedAt || '',
      updatedAt: chapter.modifiedAt || '',
      singleFile: Boolean(chapter.singleFile),
    })
  }
  return output
}

export async function findWorkspaceChapter(chapterId, root = workspaceRoot()) {
  const chapters = await workspaceChapterList(root)
  return chapters.find((chapter) => String(chapter.id) === String(chapterId)) || null
}

export async function readChapterContent(chapterId, root = workspaceRoot()) {
  const chapter = await findWorkspaceChapter(chapterId, root)
  if (!chapter) return null
  const file = await readWorkspaceText(workspaceFor(root), chapter.path)
  return { chapter, content: file.content, modifiedAt: file.modifiedAt }
}

async function readWorkspaceWritingLog(workspace) {
  const raw = await readWorkspaceState(workspace, 'stats', null)
  const entries = Array.isArray(raw) ? raw : Array.isArray(raw?.writingLog) ? raw.writingLog : []
  return entries
    .filter((item) => item && typeof item.date === 'string' && Number.isFinite(Number(item.words)))
    .map((item) => ({
      date: item.date,
      words: Number(item.words) || 0,
      chapterId: item.chapterId ?? null,
      updatedAt: item.updatedAt || '',
    }))
}

async function recordWorkspaceWritingDelta(workspace, { chapterId, delta, timestamp = new Date().toISOString() }) {
  if (delta <= 0) return
  const date = localDateKey(new Date(timestamp))
  const log = await readWorkspaceWritingLog(workspace)
  const existing = log.find((entry) => entry.date === date && String(entry.chapterId ?? '') === String(chapterId ?? ''))
  if (existing) {
    existing.words += delta
    existing.updatedAt = timestamp
  } else {
    log.push({ date, words: delta, chapterId, updatedAt: timestamp })
  }
  await writeWorkspaceState(workspace, 'stats', { version: 1, writingLog: log.slice(-2000) })
}

export async function workspaceDashboardStats(root = workspaceRoot()) {
  const workspace = workspaceFor(root)
  const project = await workspaceProject(root)
  const totalWords = Number(String(project.words || '0').replaceAll(',', '')) || 0
  const chapterCount = Number(project.chapters || 0)
  const log = await readWorkspaceWritingLog(workspace)
  const wordsByDate = new Map()
  for (const entry of log) {
    wordsByDate.set(entry.date, (wordsByDate.get(entry.date) || 0) + Number(entry.words || 0))
  }
  const now = new Date()
  const daily = []
  for (let offset = 6; offset >= 0; offset -= 1) {
    const date = new Date(now)
    date.setHours(0, 0, 0, 0)
    date.setDate(date.getDate() - offset)
    const key = localDateKey(date)
    daily.push({ date: key, words: wordsByDate.get(key) || 0 })
  }
  let previousWeekWords = 0
  for (let offset = 13; offset >= 7; offset -= 1) {
    const date = new Date(now)
    date.setHours(0, 0, 0, 0)
    date.setDate(date.getDate() - offset)
    const key = localDateKey(date)
    previousWeekWords += wordsByDate.get(key) || 0
  }
  const weekWords = daily.reduce((total, item) => total + item.words, 0)
  const calendar = []
  for (let offset = 364; offset >= 0; offset -= 1) {
    const date = new Date(now)
    date.setHours(0, 0, 0, 0)
    date.setDate(date.getDate() - offset)
    const key = localDateKey(date)
    calendar.push({ date: key, words: wordsByDate.get(key) || 0 })
  }
  const activeDateKeys = [...wordsByDate.entries()]
    .filter(([, words]) => words > 0)
    .map(([date]) => date)
    .sort()
  const activeDateSet = new Set(activeDateKeys)
  const todayKey = localDateKey(now)
  const streakCursor = new Date(now)
  streakCursor.setHours(0, 0, 0, 0)
  if (!activeDateSet.has(todayKey)) streakCursor.setDate(streakCursor.getDate() - 1)
  let currentStreak = 0
  while (activeDateSet.has(localDateKey(streakCursor))) {
    currentStreak += 1
    streakCursor.setDate(streakCursor.getDate() - 1)
  }
  let longestStreak = 0
  let runningStreak = 0
  let previousActiveDate = null
  for (const key of activeDateKeys) {
    const date = new Date(`${key}T00:00:00`)
    const followsPrevious = previousActiveDate && Math.round((date.getTime() - previousActiveDate.getTime()) / 86_400_000) === 1
    runningStreak = followsPrevious ? runningStreak + 1 : 1
    longestStreak = Math.max(longestStreak, runningStreak)
    previousActiveDate = date
  }
  const monthKey = todayKey.slice(0, 7)
  const monthWords = [...wordsByDate.entries()]
    .filter(([date]) => date.startsWith(monthKey))
    .reduce((total, [, words]) => total + words, 0)
  const totalWritingDays = activeDateKeys.length
  const averageWordsPerWritingDay = totalWritingDays
    ? Math.round([...wordsByDate.values()].reduce((total, words) => total + words, 0) / totalWritingDays)
    : 0
  return {
    projectCount: 1,
    completedProjects: project.status === '已完结' ? 1 : 0,
    chapterCount,
    totalWords,
    todayWords: daily.at(-1)?.words || 0,
    weekWords,
    previousWeekWords,
    growthPercent: previousWeekWords > 0 ? Math.round(((weekWords - previousWeekWords) / previousWeekWords) * 100) : null,
    activeDays: daily.filter((item) => item.words > 0).length,
    totalWritingDays,
    currentStreak,
    longestStreak,
    monthWords,
    averageWordsPerWritingDay,
    maxDailyWords: Math.max(0, ...wordsByDate.values()),
    firstWritingDate: activeDateKeys[0] || null,
    daily,
    calendar,
  }
}

export async function writeChapterContent(chapterId, content, root = workspaceRoot()) {
  const workspace = workspaceFor(root)
  const chapter = await findWorkspaceChapter(chapterId, root)
  if (!chapter) throw Object.assign(new Error('章节不存在'), { status: 404 })
  const previous = await readWorkspaceText(workspace, chapter.path).catch(() => null)
  const previousWords = countWords(previous?.content)
  const nextText = String(content ?? '')
  const nextWords = countWords(nextText)
  const result = await writeWorkspaceText(workspace, chapter.path, nextText, { snapshot: true })
  const delta = Math.max(0, nextWords - previousWords)
  if (delta > 0) {
    await recordWorkspaceWritingDelta(workspace, { chapterId: chapter.id, delta, timestamp: result.modifiedAt })
  }
  const updatedChapter = {
    ...chapter,
    words: formatWords(nextWords),
    updatedAt: result.modifiedAt,
  }
  const [project, stats] = await Promise.all([
    workspaceProject(root),
    workspaceDashboardStats(root),
  ])
  return {
    chapter: updatedChapter,
    project,
    stats,
    content: nextText,
    snapshot: result.snapshot,
    words: updatedChapter.words,
  }
}

export async function createWorkspaceChapter(title, content = '', root = workspaceRoot()) {
  const created = await createChapter(workspaceFor(root), { title, content })
  const chapters = await workspaceChapterList(root)
  return chapters.find((chapter) => chapter.path === created.path) || {
    id: created.number,
    number: created.number,
    title: created.title,
    path: created.path,
    state: 'current',
    words: formatWords(countWords(content)),
  }
}

export async function renameWorkspaceChapter(chapterId, title, root = workspaceRoot()) {
  const chapter = await findWorkspaceChapter(chapterId, root)
  if (!chapter) throw Object.assign(new Error('章节不存在'), { status: 404 })
  const renamed = await renameChapter(workspaceFor(root), chapter.path, title)
  return { ...chapter, title: renamed.title, path: renamed.path, fileName: renamed.fileName }
}

export async function deleteWorkspaceChapter(chapterId, root = workspaceRoot()) {
  const chapters = await workspaceChapterList(root)
  if (chapters.length <= 1) throw Object.assign(new Error('每个作品至少保留一个章节'), { status: 400 })
  const chapter = chapters.find((item) => String(item.id) === String(chapterId))
  if (!chapter) throw Object.assign(new Error('章节不存在'), { status: 404 })
  await deleteWorkspaceFile(workspaceFor(root), chapter.path)
  return { deleted: chapter }
}

// .yemu/history 下的文件名是 ISO 时间戳（冒号替换成短横线）：
// 2026-11-27T08-12-51-218Z → 2026-11-27T08:12:51.218Z
function snapshotTimestamp(id) {
  const match = /^(\d{4}-\d{2}-\d{2})T(\d{2})-(\d{2})-(\d{2})-(\d{3})Z$/.exec(String(id || ''))
  if (!match) return null
  return `${match[1]}T${match[2]}:${match[3]}:${match[4]}.${match[5]}Z`
}

// 历史快照：映射成前端期望的 { id, content, words, createdAt }。
export async function workspaceChapterHistory(chapterId, root = workspaceRoot()) {
  const chapter = await findWorkspaceChapter(chapterId, root)
  if (!chapter) return []
  const snapshots = await listSnapshots(workspaceFor(root), chapter.path)
  const output = []
  for (const snapshot of snapshots) {
    const record = await readSnapshot(workspaceFor(root), chapter.path, snapshot.id).catch(() => null)
    if (!record) continue
    output.push({
      id: snapshot.id,
      content: record.content,
      words: countWords(record.content),
      createdAt: snapshotTimestamp(snapshot.id),
    })
  }
  return output
}

export async function createHistorySnapshot(chapterId, content, root = workspaceRoot()) {
  const chapter = await findWorkspaceChapter(chapterId, root)
  if (!chapter) throw Object.assign(new Error('章节不存在'), { status: 404 })
  const current = await readWorkspaceText(workspaceFor(root), chapter.path).catch(() => null)
  if (current && current.content === String(content ?? '')) {
    return { snapshot: null, duplicate: true }
  }
  const snapshot = await snapshotFile(workspaceFor(root), chapter.path, String(content ?? ''))
  return { snapshot, duplicate: false }
}

export async function updateWorkspaceMeta(patch, root = workspaceRoot()) {
  const normalizedPatch = { ...patch }
  if (normalizedPatch.tone !== undefined && normalizedPatch.premise === undefined) {
    normalizedPatch.premise = normalizedPatch.tone
  }
  delete normalizedPatch.tone
  await writeWorkspaceMeta(workspaceFor(root), normalizedPatch)
  return workspaceProject(root)
}

// ---- .yemu 结构化状态：关系图 / 伏笔 / 作品记忆 ----

export async function readWorkspaceRelationships(root = workspaceRoot()) {
  const workspace = workspaceFor(root)
  const raw = await readWorkspaceState(workspace, 'relationships', null)
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return { nodes: [], edges: [] }
  return {
    nodes: Array.isArray(raw.nodes) ? raw.nodes : [],
    edges: Array.isArray(raw.edges) ? raw.edges : [],
    ...(raw.updatedAt ? { updatedAt: raw.updatedAt } : {}),
  }
}

export async function writeWorkspaceRelationships(graph, root = workspaceRoot()) {
  const workspace = workspaceFor(root)
  const saved = {
    nodes: Array.isArray(graph?.nodes) ? graph.nodes : [],
    edges: Array.isArray(graph?.edges) ? graph.edges : [],
    updatedAt: graph?.updatedAt || new Date().toISOString(),
  }
  await writeWorkspaceState(workspace, 'relationships', saved)
  return saved
}

export async function readWorkspaceForeshadows(root = workspaceRoot()) {
  const workspace = workspaceFor(root)
  const raw = await readWorkspaceState(workspace, 'foreshadows', [])
  if (!Array.isArray(raw)) return []
  return raw
    .filter((item) => item && typeof item === 'object')
    .map((item) => ({ ...item, projectId: workspace.root, userId: item.userId || 'local-user' }))
}

export async function writeWorkspaceForeshadows(items, root = workspaceRoot()) {
  const workspace = workspaceFor(root)
  const normalized = (Array.isArray(items) ? items : []).map((item) => ({
    ...item,
    projectId: workspace.root,
    userId: item.userId || 'local-user',
  }))
  await writeWorkspaceState(workspace, 'foreshadows', normalized)
  return normalized
}

export async function readWorkspaceMemories(root = workspaceRoot()) {
  const workspace = workspaceFor(root)
  const raw = await readWorkspaceState(workspace, 'memories', [])
  if (!Array.isArray(raw)) return []
  return raw
    .filter((item) => item && typeof item === 'object')
    .map((item) => ({ ...item, projectId: workspace.root, userId: item.userId || 'local-user' }))
}

export async function writeWorkspaceMemories(items, root = workspaceRoot()) {
  const workspace = workspaceFor(root)
  const normalized = (Array.isArray(items) ? items : []).map((item) => ({
    ...item,
    projectId: workspace.root,
    userId: item.userId || 'local-user',
  }))
  await writeWorkspaceState(workspace, 'memories', normalized)
  return normalized
}

export async function importChaptersToWorkspace({ title, type, genre, chapters = [] }, root = workspaceRoot()) {
  const workspace = workspaceFor(root)
  await writeWorkspaceMeta(workspace, {
    ...(title ? { title } : {}),
    ...(type ? { type } : {}),
    ...(genre ? { genre } : {}),
  })
  for (const item of chapters) {
    await createChapter(workspace, {
      title: String(item?.title || '').trim(),
      content: typeof item?.content === 'string' ? item.content : '',
    })
  }
  const [project, list] = await Promise.all([
    workspaceProject(root),
    workspaceChapterList(root),
  ])
  return { project, chapters: list }
}

function normalizeArtifactDocument(item) {
  if (!item || typeof item !== 'object' || Array.isArray(item)) return null
  const rawPath = String(item.path || item.file || '').replaceAll('\\', '/').trim().slice(0, 240)
  if (!rawPath || rawPath.startsWith('/') || /^[A-Za-z]:\//.test(rawPath)) return null
  const parts = rawPath.split('/').filter(Boolean)
  if (!parts.length || parts.some((part) => part === '.' || part === '..' || part.includes('\0'))) return null
  const relPath = parts.join('/')
  const content = String(item.content || item.body || item.text || '').replace(/\r\n?/g, '\n').trim().slice(0, 200_000)
  const fallbackTitle = parts.at(-1).replace(/\.[^.]+$/, '')
  const title = cleanSnippet(item.title || fallbackTitle, 160)
  const category = cleanSnippet(item.category || parts[0] || '资料', 40)
  if (!relPath || !title || !content) return null
  return { path: relPath, title, category, content }
}

// 工作区模式下的 Agent 产物落盘：直接写工作区 Markdown 文件与 .yemu/relationships.json。
export async function applyStoryArtifactsToWorkspace({
  artifacts,
  timestamp = new Date().toISOString(),
  root = workspaceRoot(),
} = {}) {
  if (!root || !artifacts || typeof artifacts !== 'object' || Array.isArray(artifacts)) {
    return { applied: false, summary: '', characters: 0, worldbuilding: 0, chapters: 0, documents: 0, fileChanges: [], projectUpdated: false }
  }
  const workspace = workspaceFor(root)
  let projectUpdated = false
  const projectArtifact = artifacts.project && typeof artifacts.project === 'object' ? artifacts.project : {}
  const metaPatch = {}
  if (cleanSnippet(projectArtifact.genre, 30)) metaPatch.genre = cleanSnippet(projectArtifact.genre, 30)
  if (cleanSnippet(projectArtifact.style, 80)) metaPatch.style = cleanSnippet(projectArtifact.style, 80)
  if (cleanSnippet(projectArtifact.premise, 2000)) metaPatch.premise = cleanSnippet(projectArtifact.premise, 2000)
  if (Object.keys(metaPatch).length) {
    await writeWorkspaceMeta(workspace, metaPatch)
    projectUpdated = true
  }

  const fileChanges = []

  let characterCount = 0
  const characters = Array.isArray(artifacts.characters) ? artifacts.characters.slice(0, 24) : []
  for (const item of characters) {
    if (!item || typeof item !== 'object') continue
    const name = cleanSnippet(item.name || item.title, 80)
    const description = String(item.description || item.body || item.summary || '').trim().slice(0, 20_000)
    const role = cleanSnippet(item.role, 80)
    if (!name || !description) continue
    const relPath = `设定/角色/${workspaceSegment(name, '角色')}.md`
    const markdown = `# ${name}${role ? `\n\n定位：${role}` : ''}\n\n${description}\n`
    await writeWorkspaceText(workspace, relPath, markdown, { snapshot: true })
    fileChanges.push({ id: relPath, path: relPath, title: name, category: '设定', action: 'updated' })
    characterCount += 1
  }

  let worldbuildingCount = 0
  const worldbuilding = Array.isArray(artifacts.worldbuilding) ? artifacts.worldbuilding.slice(0, 40) : []
  for (const item of worldbuilding) {
    if (!item || typeof item !== 'object') continue
    const title = cleanSnippet(item.title || item.name, 160)
    const content = String(item.content || item.body || item.description || '').trim().slice(0, 20_000)
    if (!title || !content) continue
    const relPath = `设定/世界观/${workspaceSegment(title, '设定')}.md`
    await writeWorkspaceText(workspace, relPath, `# ${title}\n\n${content}\n`, { snapshot: true })
    fileChanges.push({ id: relPath, path: relPath, title, category: '设定', action: 'updated' })
    worldbuildingCount += 1
  }

  let chapterCount = 0
  const existingChapters = await workspaceChapterList(root)
  const artifactChapters = Array.isArray(artifacts.chapters) ? artifacts.chapters.slice(0, 100) : []
  for (const [index, item] of artifactChapters.entries()) {
    if (!item || typeof item !== 'object') continue
    const title = cleanSnippet(item.title || item.name, 100)
    const outline = String(item.outline || item.content || item.summary || '').trim().slice(0, 20_000)
    if (!title || !outline) continue
    const matched = existingChapters.find((candidate) => cleanSnippet(candidate.title, 100) === title)
    const chapterNum = matched ? matched.number : index + 1
    const token = String(chapterNum).padStart(3, '0')
    const relPath = `大纲/细纲_第${token}章.md`
    await writeWorkspaceText(workspace, relPath, `# ${title}\n\n${outline}\n`, { snapshot: true })
    fileChanges.push({ id: relPath, path: relPath, title, category: '大纲', action: 'updated' })
    chapterCount += 1
  }

  let documentCount = 0
  const docs = (Array.isArray(artifacts.documents || artifacts.files) ? (artifacts.documents || artifacts.files).slice(0, 80) : [])
    .map(normalizeArtifactDocument)
    .filter(Boolean)
  for (const doc of docs) {
    await writeWorkspaceText(workspace, doc.path, doc.content, { snapshot: true })
    const chapterFile = doc.path.startsWith('正文/') ? parseChapterFileName(doc.path.slice('正文/'.length)) : null
    fileChanges.push({
      id: chapterFile ? `chapter:${chapterFile.number}` : doc.path,
      path: doc.path,
      title: chapterFile?.title || doc.title,
      category: doc.category,
      action: 'updated',
    })
    documentCount += 1
  }

  let relationshipCount = 0
  const graph = relationshipGraph(artifacts)
  if (graph) {
    await writeWorkspaceRelationships({ ...graph, updatedAt: timestamp }, root)
    relationshipCount = 1
  }

  const applied = projectUpdated || characterCount > 0 || worldbuildingCount > 0 || chapterCount > 0 || documentCount > 0 || relationshipCount > 0
  const parts = [
    projectUpdated ? '作品设定' : '',
    characterCount ? `${characterCount} 张人物卡` : '',
    worldbuildingCount ? `${worldbuildingCount} 条世界观` : '',
    chapterCount ? `${chapterCount} 章大纲` : '',
    documentCount ? `${documentCount} 份资料文件` : '',
    graph ? `人物关系图（${graph.nodes.length} 角色 / ${graph.edges.length} 关系）` : '',
  ].filter(Boolean)
  return {
    applied,
    summary: parts.length ? `已写入${parts.join('、')}` : '',
    characters: characterCount,
    worldbuilding: worldbuildingCount,
    chapters: chapterCount,
    documents: documentCount,
    relationships: relationshipCount ? { nodes: graph.nodes.length, edges: graph.edges.length } : null,
    fileChanges,
    projectUpdated,
  }
}

// 新建工作区时写入的元信息（供 /api/projects 新建走文件系统）。
export function defaultWorkspaceMeta({ title, type, genre, style, premise }) {
  return {
    title: String(title || '未命名作品').trim() || '未命名作品',
    type: type || '长篇',
    genre: genre || '',
    style: style || '',
    premise: premise || '',
  }
}

export { chapterFileName, path }
