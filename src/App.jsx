import { useEffect, useMemo, useRef, useState } from 'react'
import {
  AlertCircle,
  Archive,
  ArrowLeft,
  ArrowUpDown,
  ArrowUpRight,
  AlignLeft,
  BarChart3,
  BookOpen,
  BookMarked,
  BookOpenCheck,
  BookPlus,
  Bot,
  BrainCircuit,
  Check,
  CheckSquare2,
  CalendarDays,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleHelp,
  Copy,
  Clock3,
  Code2,
  Command,
  Download,
  Eye,
  EyeOff,
  FileCode2,
  FilePlus2,
  FileText,
  Folder,
  FolderOpen,
  FolderTree,
  Flame,
  Globe,
  Highlighter,
  History,
  Info,
  Italic,
  LayoutDashboard,
  Library,
  Lightbulb,
  List,
  LoaderCircle,
  LockKeyhole,
  LogOut,
  Maximize2,
  MessageCircle,
  Mail,
  Menu,
  Minimize2,
  Moon,
  MousePointer2,
  MoreHorizontal,
  Network,
  PanelLeft,
  PanelRight,
  Paperclip,
  Package,
  PenLine,
  Pin,
  Plus,
  Redo2,
  RefreshCw,
  Search,
  SearchCode,
  Send,
  Settings2,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Star,
  Split,
  Store,
  Sun,
  Target,
  Tags,
  Trophy,
  Trash2,
  Type,
  Undo2,
  UserRound,
  UploadCloud,
  UsersRound,
  Users,
  Volume2,
  Wand2,
  WandSparkles,
  X,
  Zap,
} from 'lucide-react'
import { api } from './api'
import { buildEditHunks, composeAcceptedText } from './edit-proposal.mjs'
import { EDITOR_AGENT_COMMANDS, parseCompactCommandArgs, parseSlashCommand, resolveSelection } from './agent-commands.mjs'
import {
  agentResponseText,
  agentTaskDurationMs,
  agentTurnEvents,
  agentThreadMessages,
  applyAgentItemStreamEvent,
  buildAgentTurnView,
  describeAgentActivity,
  isEditorAgentEdit,
  normalizeAgentChecks,
  normalizeAgentFindings,
  normalizeReviewReport,
  reconcileAgentTurnItems,
  resolveEditorAgentCommand,
  shouldShowAgentDiff,
  waitForAgentPoll,
} from './editor-agent.mjs'
import { AgentEditorTurn, YemuAssistantTranscript } from './agent-editor.jsx'
import AgentMarkdown from './agent-markdown.jsx'
import { canReplaceActiveDraft, shouldRefreshActiveDraft } from './artifact-sync.mjs'
import { resolveModelIcon } from './model-icons.mjs'
import { recordsWithoutProject } from './project-records.mjs'
import {
  RELATIONSHIP_KINDS,
  buildRelationshipLayout,
  relationshipEdgeCurve,
  relationshipGraphText,
  relationshipKind,
} from './relationship-graph.mjs'
import {
  CHAPTER_TARGET_WORD_OPTIONS,
  DEFAULT_EDITOR_PREFERENCES,
  EDITOR_FONT_SIZES,
  EDITOR_LINE_HEIGHTS,
  PAPER_TONES,
  closeDesktopWindow,
  formatShortcut,
  getDesktopWindowMaximized,
  isDesktopShell,
  isMacPlatform,
  mergeEditorPreferences,
  mergeWritingAids,
  minimizeDesktopWindow,
  pickWorkspaceFolder,
  readEditorPreferences,
  readWritingAids,
  resolveEditorTheme,
  revealWorkspaceInFileManager,
  saveTextDocument,
  sendAgentNotification,
  setDesktopWindowTitle,
  subscribeDesktopEvents,
  toggleMaximizeDesktopWindow,
  writeEditorPreferences,
  writeWritingAids,
} from './platform.mjs'
import { buildCommandPaletteItems } from './command-palette.mjs'
import {
  WORKSPACE_FILE_FOLDERS,
  countTreeFiles,
  findChapterForWorkspaceNode,
  isReadOnlyWorkspaceFile,
  joinWorkspaceAbsolutePath,
  normalizeNewWorkspaceFilePath,
} from './workspace-tree.mjs'

const ASSISTANT_NAME = '夜雨'
const SIDEBAR_COLLAPSED_KEY = 'story-studio-sidebar-collapsed'
const CHAPTER_RAIL_OPEN_KEY = 'yemu:chapter-rail-open'

function artifactRailTab(application) {
  const changes = Array.isArray(application?.fileChanges) ? application.fileChanges : []
  const categories = changes.map((item) => `${item?.category || ''}/${item?.path || ''}`).join('\n')
  if (/正文/.test(categories)) return '目录'
  if (application?.chapters > 0 || /大纲/.test(categories)) return '大纲'
  if (application?.characters > 0 || /人物|角色/.test(categories)) return '人物'
  if (application?.worldbuilding > 0 || /设定|世界|词条|追踪/.test(categories)) return '设定'
  return '文件'
}
const SOURCE_REPOSITORY_URL = import.meta.env.VITE_SOURCE_REPOSITORY_URL || 'https://github.com/rtiy1/YeMuAINoval'
const callableSkill = (skill) => skill?.status === 'ready' || skill?.status === 'needs_model'

function AgentModelGlyph({ model = '' }) {
  const iconFile = resolveModelIcon(model)
  const [iconFailed, setIconFailed] = useState(false)

  useEffect(() => setIconFailed(false), [iconFile])

  return <span className="agent-model-glyph" aria-hidden="true">
    {iconFile && !iconFailed
      ? <img src={`${import.meta.env.BASE_URL}model-icons/${iconFile}`} alt="" draggable="false" onError={() => setIconFailed(true)} />
      : <Bot size={12} />}
  </span>
}

const PROJECT_GENRE_GROUPS = [
  {
    label: '幻想与冒险',
    options: ['东方玄幻', '西方奇幻', '武侠仙侠', '玄幻言情', '科幻末世', '无限流', '规则怪谈', '游戏竞技', '轻小说'],
  },
  {
    label: '都市与现实',
    options: ['都市现实', '都市生活', '都市高武', '都市修真', '都市脑洞', '职场商战', '战神赘婿', '年代'],
  },
  {
    label: '情感与关系',
    options: ['现代言情', '古代言情', '豪门总裁', '青春甜宠', '职场婚恋', '宫斗宅斗', '种田经商', '快穿', '双男主'],
  },
  {
    label: '悬疑与历史',
    options: ['悬疑推理', '悬疑灵异', '女频悬疑', '历史架空', '历史脑洞', '民国言情', '抗战谍战', '群像'],
  },
]
const PROJECT_GENRES = PROJECT_GENRE_GROUPS.flatMap((group) => group.options)

const primaryNavItems = [
  { id: 'editor', label: '工作台', icon: PenLine },
  { id: 'works', label: '作品信息', icon: BookOpen },
  { id: 'relations', label: '人物关系图', icon: Network },
  { id: 'library', label: '素材库', icon: Library },
  { id: 'stats', label: '写作统计', icon: BarChart3 },
]

const navItems = primaryNavItems

const editorAgentCommands = EDITOR_AGENT_COMMANDS.map((item) => ({
  ...item,
  insertText: `/${item.name} `,
  kind: 'command',
}))

const localAgentCommands = new Set(['help', 'settings', 'status', 'context', 'compact', 'model', 'models', 'tools', 'memory', 'projects', 'use', 'chapters', 'chapter', 'draft', 'history', 'new', 'rename', 'undo', 'apply', 'skills', 'tasks', 'task', 'cancel', 'retry', 'confirm', 'queue', 'quit'])

function resolveWebCompactionThreshold(contextWindow, compaction) {
  const windowTokens = Math.max(2, Number(contextWindow) || 100000)
  const fixed = Number(compaction?.thresholdTokens)
  if (fixed > 0) return Math.min(windowTokens - 1, Math.max(1, Math.floor(fixed)))
  const percent = Number(compaction?.thresholdPercent)
  if (percent > 0) return Math.floor(windowTokens * (Math.min(99, Math.max(1, percent)) / 100))
  const proportional = Math.max(1, Math.floor(windowTokens * 0.15))
  const explicitReserve = compaction?.reserveTokens
  const reserve = explicitReserve == null
    ? Math.max(proportional, 16384)
    : Math.max(proportional, Number(explicitReserve) || 0)
  const effectiveReserve = (explicitReserve == null && reserve >= windowTokens - proportional) || reserve >= windowTokens
    ? proportional
    : reserve
  return Math.max(0, Math.min(windowTokens - 1, windowTokens - effectiveReserve))
}

const agentReasoningOptions = [
  { value: '', label: 'Auto', description: '按模型能力使用默认档位', badge: '推荐' },
  { value: 'off', label: 'Off', description: '关闭可选思考；强制推理模型会使用最低档' },
  { value: 'minimal', label: 'Minimal', description: '几乎不推理，优先获得最快响应' },
  { value: 'low', label: 'Low', description: '适合改写、摘要等轻量任务' },
  { value: 'medium', label: 'Medium', description: '平衡响应速度与创作质量' },
  { value: 'high', label: 'High', description: '适合结构、人物与复杂修改' },
  { value: 'xhigh', label: 'XHigh', description: '更深入地推演长篇上下文' },
  { value: 'max', label: 'Max', description: '使用模型支持的最高推理强度', badge: '最深' },
]

function reasoningOptionsForCapabilities(capabilities) {
  if (!Array.isArray(capabilities?.supportedEfforts)) return agentReasoningOptions
  const supported = new Set(['', 'off', ...capabilities.supportedEfforts])
  return agentReasoningOptions.filter((option) => supported.has(option.value))
}

function reasoningOptionLabel(value) {
  return agentReasoningOptions.find((option) => option.value === value)?.label || 'Auto'
}

const authQuotes = [
  { chapter: '第 8 章', title: '风从旧码头来', text: '“她终于明白，潮水从来不是为了带走什么。它只是一次次回来，提醒岸边的人，时间仍在往前。”' },
  { chapter: '第 1 章', title: '雨落之前', text: '“故事往往从一个微不足道的决定开始，而命运只负责把它推向更远的地方。”' },
  { chapter: '第 17 章', title: '无人回信', text: '“他把最后一句话写在信里，等了很久，直到窗外的灯一盏一盏熄灭。”' },
  { chapter: '尾声', title: '仍在路上', text: '“写下去不是为了抵达结局，而是为了让此刻的心声，终于有一个可以回去的地方。”' },
]

// 每个 skill 的默认指令和功能标签
const skillMeta = {
  'story': { label: '智能创作路由', command: '我想写小说' },
  'story-long-write': { label: '长篇写作', command: '帮我规划并创作一本长篇小说', needsContent: false },
  'story-short-write': { label: '短篇写作', command: '帮我规划并创作一篇短篇小说', needsContent: false },
  'story-long-analyze': { label: '长篇正文分析', command: '分析我提供的长篇正文结构', needsContent: true },
  'story-short-analyze': { label: '短篇正文分析', command: '分析我提供的短篇正文结构', needsContent: true },
  'story-long-scan': { label: '长篇题材趋势', command: '分析长篇网文的题材与市场趋势；不要声称获取了实时榜单', needsContent: false },
  'story-short-scan': { label: '短篇题材趋势', command: '分析短篇网文的题材与市场趋势；不要声称获取了实时榜单', needsContent: false },
  'story-deslop': { label: '自然化润色', command: '对以下正文去 AI 味', needsContent: true },
  'story-review': { label: '章节诊断报告', command: '审查这一章并输出报告，不直接修改正文', needsContent: true },
  'story-import': { label: '粘贴文稿分析', command: '分析我粘贴的小说正文结构', needsContent: true },
  'story-setup': { label: '写作准备建议', command: '给我一份开始写书前的准备建议，不执行系统部署', needsContent: false },
  'story-relationship': { label: '人物关系图', command: '分析当前作品的人物关系并更新关系图', needsContent: false },
}

// 需要正文的 skill
const contentSkills = new Set(['story-deslop', 'story-review', 'story-long-analyze', 'story-short-analyze', 'story-import'])

function formatNumber(value) {
  return Number(value || 0).toLocaleString('zh-CN')
}

function compactTokenCount(value) {
  const number = Math.max(0, Number(value || 0))
  if (number >= 1_000_000) return `${(number / 1_000_000).toFixed(number >= 10_000_000 ? 0 : 1)}M`
  if (number >= 1_000) return `${(number / 1_000).toFixed(number >= 100_000 ? 0 : 1)}K`
  return number.toLocaleString('zh-CN')
}

function agentRunTokenUsage(run) {
  const result = run?.response?.result || {}
  const usage = run?.usage || result.usage || run?.response?.usage || {}
  const output = String(result.edit_proposal?.revised_text || result.output || result.summary || result.message || run?.text || '')
  const source = String(run?.source?.selectedText || run?.source?.sourceText || '')
  const hasUsage = Number(usage.input_tokens) || Number(usage.output_tokens) || Number(usage.cached_input_tokens)
  const inputTokens = Math.max(0, Number(usage.input_tokens || (source ? Math.ceil(source.length / 2.2) : 0)))
  const outputTokens = Math.max(0, Number(usage.output_tokens || (output ? Math.ceil(output.length / 2.2) : 0)))
  const cachedInputTokens = Math.max(0, Number(usage.cached_input_tokens || 0))
  const cacheWriteTokens = Math.max(0, Number(usage.cache_write_tokens || usage.cache_creation_input_tokens || 0))
  return {
    inputTokens,
    outputTokens,
    cachedInputTokens,
    cacheWriteTokens,
    promptTokens: inputTokens + cachedInputTokens + cacheWriteTokens,
    reasoningTokens: Math.max(0, Number(usage.reasoning_output_tokens || 0)),
    estimated: usage.estimated === true || !hasUsage,
  }
}

function estimateStoryContextTokens(messages, draft) {
  const text = [
    ...(Array.isArray(messages) ? messages : []).map((message) => {
      const result = message?.response?.result && typeof message.response.result === 'object'
        ? message.response.result
        : {}
      return [
        message?.text || '',
        result.output || '',
        result.summary || '',
        result.edit_proposal?.revised_text || '',
      ].filter(Boolean).join('\n')
    }),
    String(draft || ''),
  ].join('\n')
  // DSH-style approximate prompt accounting: system/tool overhead + active text.
  return Math.ceil(text.length / 2.2) + 4000
}

function formatRelativeTime(value, fallback = '刚刚') {
  if (!value) return fallback
  const timestamp = new Date(value).getTime()
  if (!Number.isFinite(timestamp)) return fallback
  const seconds = Math.max(0, Math.round((Date.now() - timestamp) / 1000))
  if (seconds < 60) return '刚刚'
  const minutes = Math.floor(seconds / 60)
  if (minutes < 60) return `${minutes} 分钟前`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours} 小时前`
  const days = Math.floor(hours / 24)
  if (days < 7) return `${days} 天前`
  return new Date(value).toLocaleDateString('zh-CN', { month: 'numeric', day: 'numeric' })
}

function toastKind(message) {
  const text = String(message || '')
  if (/正在|请稍候|读取中|载入中|保存中|导入中|导出中|创建中|删除中|分章中/.test(text)) return 'loading'
  if (/失败|错误|无效|不能为空|不存在|不可|不能|没有|未找到|暂不可|请先|已过期/.test(text)) return 'error'
  return 'success'
}

function sortIdeas(items) {
  return [...items].sort((left, right) => Number(Boolean(right.pinned)) - Number(Boolean(left.pinned)) || String(right.updatedAt || right.createdAt || '').localeCompare(String(left.updatedAt || left.createdAt || '')))
}

function parseNovelText(rawText) {
  const normalized = String(rawText || '').replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').trim()
  if (!normalized) return []
  const headingPattern = /^(?:第.{1,16}[章回节卷部篇集](?:\s+|[:：、._-])?.*|(?:chapter|chap\.?)\s*\d+(?:\s+|[:：、._-])?.*|序章|楔子|前言|引子|尾声|后记|番外(?:\s*[一二三四五六七八九十百千万两\d]+)?.*)$/i
  const chapters = []
  const preface = []
  let current = null
  let foundHeading = false

  function pushCurrent() {
    if (!current) return
    chapters.push({ title: current.title.slice(0, 100), content: current.lines.join('\n').trim() })
  }

  for (const line of normalized.split('\n')) {
    const candidate = line.trim()
    if (candidate && candidate.length <= 100 && headingPattern.test(candidate)) {
      if (!foundHeading && preface.join('\n').trim()) chapters.push({ title: '前言', content: preface.join('\n').trim() })
      pushCurrent()
      current = { title: candidate, lines: [] }
      foundHeading = true
    } else if (current) {
      current.lines.push(line)
    } else {
      preface.push(line)
    }
  }
  pushCurrent()
  if (!foundHeading) return [{ title: '第一章', content: normalized }]
  return chapters.length ? chapters : [{ title: '第一章', content: normalized }]
}

function parseSmartProposal(response) {
  const source = response?.result || {}
  const raw = source.output ?? source
  let parsed = raw && typeof raw === 'object' ? raw : null
  if (!parsed && typeof raw === 'string') {
    const text = raw.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim()
    try {
      parsed = JSON.parse(text)
    } catch {
      const objectText = text.match(/\{[\s\S]*\}/)?.[0]
      try { parsed = objectText ? JSON.parse(objectText) : null } catch { parsed = null }
      if (!parsed) {
        const title = text.match(/(?:书名|作品名|标题)\s*[:：]\s*[「『“"]?([^」』”"\n]+)/)?.[1]?.trim()
        const genre = text.match(/题材\s*[:：]\s*([^\n]+)/)?.[1]?.trim()
        const tone = text.match(/(?:主线|故事主线|核心冲突)\s*[:：]\s*([^\n]+)/)?.[1]?.trim()
        const chapters = [...text.matchAll(/(?:^|\n)\s*(第.{1,30}[章回节]|序章|楔子|番外[^\n]*)\s*[:：、-]?\s*([^\n]+)/g)].map((match) => ({ title: match[1].trim(), content: match[2].trim() }))
        parsed = { title, genre, tone, chapters }
      }
    }
  }
  if (!parsed || typeof parsed !== 'object') return null
  const title = String(parsed.title || parsed.book_title || parsed.bookName || parsed.name || '').trim()
  const type = String(parsed.type || parsed.length || '长篇').trim() === '短篇' ? '短篇' : '长篇'
  const genre = String(parsed.genre || parsed.category || parsed.type_name || '').trim()
  const style = String(parsed.style || parsed.school || parsed.trope || '').trim()
  const tone = String(parsed.tone || parsed.mainline || parsed.main_line || parsed.storyline || parsed.synopsis || parsed.summary || '').trim()
  const sourceChapters = parsed.chapters || parsed.outline || parsed.chapter_outline || parsed.chapterOutline || []
  const chapters = Array.isArray(sourceChapters) ? sourceChapters.map((chapter, index) => {
    if (typeof chapter === 'string') return { title: `第 ${index + 1} 章`, content: chapter.trim() }
    return {
      title: String(chapter?.title || chapter?.name || `第 ${index + 1} 章`).trim(),
      content: String(chapter?.content || chapter?.outline || chapter?.summary || chapter?.plot || '').trim(),
    }
  }).filter((chapter) => chapter.title && chapter.content) : []
  if (!title || !genre || !tone || !chapters.length) return null
  return { title: title.slice(0, 80), type, genre: genre.slice(0, 30), style: style.slice(0, 80), tone: tone.slice(0, 2000), chapters: chapters.slice(0, 100).map((chapter) => ({ title: chapter.title.slice(0, 100), content: chapter.content.slice(0, 5000) })) }
}


function DesktopDropOverlay() {
  return (
    <div className="desktop-drop-overlay" role="status" aria-live="polite">
      <div className="desktop-drop-card">
        <FolderOpen size={28} strokeWidth={1.7} />
        <strong>松开鼠标打开作品工作区</strong>
        <span>支持拖入作品文件夹或其中的 Markdown 文件</span>
      </div>
    </div>
  )
}

function DesktopTitlebar({
  title = '叙事工坊',
  workspaceRoot = '',
  hasWorkspace = false,
  maximized = false,
  showLayoutToggles = false,
  chapterRailOpen = true,
  assistantOpen = true,
  readingMode = false,
  onOpenWorkspace,
  onNewWorkspace,
  onSwitchWorkspace,
  onRevealWorkspace,
  onCloseWorkspace,
  onSaveDraft,
  onToggleSidebar,
  onToggleChapterRail,
  onToggleReadingMode,
  onToggleAssistant,
  onOpenSearch,
  onOpenSettings,
  onToggleMaximize,
}) {
  const [menuOpen, setMenuOpen] = useState(false)
  const menuRef = useRef(null)
  const mac = isMacPlatform()

  useEffect(() => {
    if (!menuOpen) return undefined
    function handleOutside(event) {
      if (!menuRef.current?.contains(event.target)) setMenuOpen(false)
    }
    function handleEscape(event) {
      if (event.key === 'Escape') setMenuOpen(false)
    }
    document.addEventListener('mousedown', handleOutside)
    document.addEventListener('keydown', handleEscape)
    return () => {
      document.removeEventListener('mousedown', handleOutside)
      document.removeEventListener('keydown', handleEscape)
    }
  }, [menuOpen])

  if (!isDesktopShell()) return null

  return (
    <header className={`desktop-titlebar ${mac ? 'is-mac' : 'is-win'}`} data-tauri-drag-region="deep">
      <div className="desktop-titlebar-left">
        <div className="desktop-app-menu-anchor" ref={menuRef} data-tauri-drag-region="false">
          <button
            type="button"
            className={`desktop-app-menu-trigger ${menuOpen ? 'open' : ''}`}
            aria-haspopup="menu"
            aria-expanded={menuOpen}
            title={workspaceRoot || '叙事工坊'}
            onClick={() => setMenuOpen((open) => !open)}
          >
            <span className="desktop-titlebar-logo" aria-hidden="true">叙</span>
            <span className="desktop-titlebar-title">{title || '叙事工坊'}</span>
            <ChevronDown size={12} className="desktop-titlebar-caret" />
          </button>
          {menuOpen && (
            <div className="desktop-app-menu" role="menu" aria-label="应用菜单">
              <button type="button" role="menuitem" onClick={() => { setMenuOpen(false); void onOpenWorkspace?.() }}>
                <FolderOpen size={14} /><span>打开工作区…</span><kbd>{formatShortcut('o')}</kbd>
              </button>
              <button type="button" role="menuitem" onClick={() => { setMenuOpen(false); void onNewWorkspace?.() }}>
                <BookPlus size={14} /><span>新建作品工作区…</span><kbd>{formatShortcut('n', { shift: true })}</kbd>
              </button>
              {hasWorkspace && (
                <button type="button" role="menuitem" onClick={() => { setMenuOpen(false); void onSwitchWorkspace?.() }}>
                  <Folder size={14} /><span>切换工作区</span>
                </button>
              )}
              {hasWorkspace && workspaceRoot && (
                <button type="button" role="menuitem" onClick={() => { setMenuOpen(false); void onRevealWorkspace?.() }}>
                  <FolderTree size={14} /><span>在文件管理器中打开</span>
                </button>
              )}
              {hasWorkspace && <>
                <span className="desktop-app-menu-divider" />
                <button type="button" role="menuitem" onClick={() => { setMenuOpen(false); void onSaveDraft?.() }}>
                  <Check size={14} /><span>保存当前文稿</span><kbd>{formatShortcut('s')}</kbd>
                </button>
                <button type="button" role="menuitem" onClick={() => { setMenuOpen(false); onOpenSearch?.() }}>
                  <Search size={14} /><span>命令面板与搜索</span><kbd>{formatShortcut('k')}</kbd>
                </button>
                <button type="button" role="menuitem" onClick={() => { setMenuOpen(false); onToggleSidebar?.() }}>
                  <PanelLeft size={14} /><span>切换左侧导航</span><kbd>{formatShortcut('b')}</kbd>
                </button>
                {showLayoutToggles && <>
                  <button type="button" role="menuitem" onClick={() => { setMenuOpen(false); onToggleChapterRail?.() }}>
                    <List size={14} /><span>{chapterRailOpen && !readingMode ? '收起章节与资料栏' : '展开章节与资料栏'}</span>
                  </button>
                  <button type="button" role="menuitem" onClick={() => { setMenuOpen(false); onToggleAssistant?.() }}>
                    <PanelRight size={14} /><span>{assistantOpen && !readingMode ? `收起${ASSISTANT_NAME} AI` : `展开${ASSISTANT_NAME} AI`}</span>
                  </button>
                  <button type="button" role="menuitem" onClick={() => { setMenuOpen(false); onToggleReadingMode?.() }}>
                    {readingMode ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
                    <span>{readingMode ? '退出专注写作模式' : '专注写作模式'}</span>
                  </button>
                </>}
                <button type="button" role="menuitem" onClick={() => { setMenuOpen(false); onOpenSettings?.() }}>
                  <Settings2 size={14} /><span>偏好与模型设置</span>
                </button>
              </>}
              <span className="desktop-app-menu-divider" />
              {hasWorkspace && (
                <button type="button" role="menuitem" onClick={() => { setMenuOpen(false); void onCloseWorkspace?.() }}>
                  <X size={14} /><span>关闭当前工作区</span>
                </button>
              )}
              <button type="button" role="menuitem" onClick={() => { setMenuOpen(false); window.location.reload() }}>
                <RefreshCw size={14} /><span>重新加载界面</span><kbd>{formatShortcut('r')}</kbd>
              </button>
              {!mac && (
                <button type="button" role="menuitem" className="danger" onClick={() => { setMenuOpen(false); void closeDesktopWindow() }}>
                  <LogOut size={14} /><span>退出叙事工坊</span><kbd>Alt+F4</kbd>
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      <div className="desktop-titlebar-center">
        {hasWorkspace ? (
          <button
            type="button"
            className="desktop-search-pill"
            data-tauri-drag-region="false"
            onClick={onOpenSearch}
            title={`命令面板与全局搜索 (${formatShortcut('k')})`}
          >
            <Search size={13} />
            <span>搜索命令、章节、文件与素材…</span>
            <kbd>{formatShortcut('k')}</kbd>
          </button>
        ) : (
          <span className="desktop-titlebar-brand-hint">叙事工坊 · 本地创作工作台</span>
        )}
      </div>

      <div className="desktop-titlebar-right">
        {showLayoutToggles && (
          <div className="desktop-layout-toggles" data-tauri-drag-region="false" role="group" aria-label="工作区面板布局">
            <button
              type="button"
              className={`desktop-layout-btn ${chapterRailOpen && !readingMode ? 'active' : ''}`}
              aria-pressed={chapterRailOpen && !readingMode}
              aria-label={chapterRailOpen && !readingMode ? '收起章节与资料栏' : '展开章节与资料栏'}
              title={chapterRailOpen && !readingMode ? '收起章节与资料栏' : '展开章节与资料栏'}
              onClick={onToggleChapterRail}
            >
              <PanelLeft size={15} strokeWidth={1.75} />
            </button>
            <button
              type="button"
              className={`desktop-layout-btn ${readingMode ? 'active' : ''}`}
              aria-pressed={readingMode}
              aria-label={readingMode ? '退出专注写作模式' : '进入专注写作模式'}
              title={readingMode ? '退出专注写作模式' : '专注写作模式'}
              onClick={onToggleReadingMode}
            >
              {readingMode ? <Minimize2 size={14} strokeWidth={1.8} /> : <Maximize2 size={14} strokeWidth={1.8} />}
            </button>
            <button
              type="button"
              className={`desktop-layout-btn ${assistantOpen && !readingMode ? 'active' : ''}`}
              aria-pressed={assistantOpen && !readingMode}
              aria-label={assistantOpen && !readingMode ? `收起${ASSISTANT_NAME} AI 助手` : `展开${ASSISTANT_NAME} AI 助手`}
              title={assistantOpen && !readingMode ? `收起${ASSISTANT_NAME} AI 助手` : `展开${ASSISTANT_NAME} AI 助手`}
              onClick={onToggleAssistant}
            >
              <PanelRight size={15} strokeWidth={1.75} />
            </button>
          </div>
        )}
        {!mac && showLayoutToggles && <span className="desktop-titlebar-divider" aria-hidden="true" />}
        {!mac && (
          <div className="desktop-window-controls" data-tauri-drag-region="false">
            <button
              type="button"
              className="desktop-win-btn"
              aria-label="最小化"
              title="最小化"
              onClick={() => void minimizeDesktopWindow()}
            >
              <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
                <line x1="1" y1="5" x2="9" y2="5" stroke="currentColor" strokeWidth="1.1" />
              </svg>
            </button>
            <button
              type="button"
              className="desktop-win-btn"
              aria-label={maximized ? '向下还原' : '最大化'}
              title={maximized ? '向下还原' : '最大化'}
              onClick={() => void onToggleMaximize?.()}
            >
              {maximized ? (
                <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
                  <path d="M3 3V1.5H8.5V7H7" fill="none" stroke="currentColor" strokeWidth="1.05" />
                  <rect x="1.5" y="3" width="5.5" height="5.5" fill="none" stroke="currentColor" strokeWidth="1.05" />
                </svg>
              ) : (
                <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
                  <rect x="1.5" y="1.5" width="7" height="7" fill="none" stroke="currentColor" strokeWidth="1.05" />
                </svg>
              )}
            </button>
            <button
              type="button"
              className="desktop-win-btn close"
              aria-label="关闭"
              title="关闭"
              onClick={() => void closeDesktopWindow()}
            >
              <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
                <line x1="1.5" y1="1.5" x2="8.5" y2="8.5" stroke="currentColor" strokeWidth="1.15" />
                <line x1="8.5" y1="1.5" x2="1.5" y2="8.5" stroke="currentColor" strokeWidth="1.15" />
              </svg>
            </button>
          </div>
        )}
      </div>
    </header>
  )
}

function WorkspacePicker({ recent, error, busy, canCancel = false, isDragging = false, onOpen, onCancel, onRemoveRecent, onRevealRecent }) {
  const [path, setPath] = useState('')
  const desktop = isDesktopShell()
  return (
    <div className="workspace-picker">
      <div className="workspace-picker-inner">
        {canCancel && (
          <div className="workspace-picker-top">
            <button type="button" className="secondary-button" disabled={busy} onClick={onCancel}>
              <ArrowLeft size={15} />
              返回当前工作区
            </button>
          </div>
        )}
        <div className="workspace-picker-brand">
          <span className="brand-mark"><span>叙</span></span>
          <div>
            <h1>叙事工坊</h1>
            <p>打开一个本地文件夹开始写作。文件夹里的 Markdown 就是你的作品，可以用任何编辑器同时修改。</p>
          </div>
        </div>

        <form
          className="workspace-open-form"
          onSubmit={(event) => {
            event.preventDefault()
            if (!path.trim() || busy) return
            onOpen({ path: path.trim() })
          }}
        >
          {desktop ? (
            <div className="workspace-desktop-open">
              <button
                type="button"
                className="primary-button"
                disabled={busy}
                onClick={async () => {
                  const selected = await pickWorkspaceFolder({ title: '选择作品工作区', buttonLabel: '打开' })
                  if (selected) onOpen({ path: selected })
                }}
              >
                {busy ? <LoaderCircle size={16} className="spin" /> : <FolderOpen size={16} />}
                选择文件夹…
              </button>
              <button
                type="button"
                className="secondary-button"
                disabled={busy}
                onClick={async () => {
                  const selected = await pickWorkspaceFolder({ title: '选择新建作品所在文件夹', buttonLabel: '新建并打开' })
                  if (selected) onOpen({ path: selected, create: true })
                }}
              >
                <Plus size={16} />
                新建作品
              </button>
            </div>
          ) : (
            <>
              <label>
                <span>工作区路径</span>
                <input
                  value={path}
                  onChange={(event) => setPath(event.target.value)}
                  placeholder="例如 D:\Novels\我的小说 或 /Users/你/Documents/我的小说"
                  spellCheck={false}
                  disabled={busy}
                />
              </label>
              <button type="submit" className="primary-button" disabled={busy || !path.trim()}>
                {busy ? <LoaderCircle size={16} className="spin" /> : <FolderOpen size={16} />}
                打开
              </button>
              <button
                type="button"
                className="secondary-button"
                disabled={busy || !path.trim()}
                onClick={() => onOpen({ path: path.trim(), create: true })}
              >
                <Plus size={16} />
                新建作品
              </button>
            </>
          )}
        </form>
        {desktop && (
          <p className="workspace-picker-hint">提示：也可以直接将作品文件夹拖入此窗口，或按 {formatShortcut('o')} 打开。</p>
        )}
        {error && <p className="workspace-error">{error}</p>}

        <div className="workspace-recent">
          <h2>最近打开</h2>
          {recent.length ? (
            <ul>
              {recent.map((item) => {
                const missing = item.exists === false
                const titleText = item.title || item.path
                const initial = String(titleText).trim().slice(0, 1) || '书'
                const hasStats = !missing && (Number.isFinite(Number(item.chapterCount)) || Number.isFinite(Number(item.totalWords)))
                return (
                  <li key={item.path} className={`workspace-recent-row ${missing ? 'is-missing' : ''}`}>
                    <button
                      type="button"
                      className="workspace-recent-open"
                      onClick={() => onOpen({ path: item.path })}
                      disabled={busy || missing}
                      title={missing ? `目录不存在或已移动：${item.path}` : `打开 ${titleText}`}
                    >
                      <span className="workspace-recent-badge" aria-hidden="true">{initial}</span>
                      <span className="workspace-recent-copy">
                        <span className="workspace-recent-title-line">
                          <strong>{titleText}</strong>
                          {missing ? (
                            <em className="workspace-recent-pill missing">目录不存在</em>
                          ) : (
                            <>
                              {item.genre && <em className="workspace-recent-pill genre">{item.genre}</em>}
                              {hasStats && (
                                <em className="workspace-recent-pill stats">
                                  {item.chapterCount || 0} 章 · {formatNumber(item.totalWords || 0)} 字
                                </em>
                              )}
                            </>
                          )}
                        </span>
                        <small>{item.path}</small>
                      </span>
                    </button>
                    <div className="workspace-recent-actions">
                      {desktop && !missing && typeof onRevealRecent === 'function' && (
                        <button
                          type="button"
                          className="workspace-recent-action"
                          title="在文件管理器中打开"
                          aria-label={`在文件管理器中打开 ${titleText}`}
                          disabled={busy}
                          onClick={() => onRevealRecent(item.path)}
                        >
                          <FolderTree size={14} />
                        </button>
                      )}
                      {typeof onRemoveRecent === 'function' && (
                        <button
                          type="button"
                          className="workspace-recent-remove"
                          title="从最近列表移除"
                          aria-label={`移除 ${titleText}`}
                          disabled={busy}
                          onClick={() => onRemoveRecent(item.path)}
                        >
                          <X size={14} />
                        </button>
                      )}
                    </div>
                  </li>
                )
              })}
            </ul>
          ) : (
            <p className="workspace-empty-hint">还没有打开过工作区。</p>
          )}
        </div>
      </div>
      {isDragging && <DesktopDropOverlay />}
    </div>
  )
}

function App() {
  const [user, setUser] = useState(null)
  const [authLoading, setAuthLoading] = useState(true)
  const [passwordResetToken, setPasswordResetToken] = useState(() => {
    try {
      return new URLSearchParams(window.location.search).get('reset_token') || ''
    } catch {
      return ''
    }
  })
  const [authMode, setAuthMode] = useState(() => passwordResetToken ? 'reset' : 'login')
  const [authError, setAuthError] = useState('')
  // 本地工作区：未打开时先让用户选文件夹，其余交互与旧界面完全一致。
  const [workspaceInfo, setWorkspaceInfo] = useState(null)
  const [previousWorkspace, setPreviousWorkspace] = useState(null)
  const [workspaceLoading, setWorkspaceLoading] = useState(true)
  const [workspaceError, setWorkspaceError] = useState('')
  const [recentWorkspaces, setRecentWorkspaces] = useState([])
  const [workspaceBusy, setWorkspaceBusy] = useState(false)
  const [desktopDragging, setDesktopDragging] = useState(false)
  const [windowMaximized, setWindowMaximized] = useState(false)
  const [workspaceRevision, setWorkspaceRevision] = useState(0)
  const desktopDialogOpenRef = useRef(false)
  const desktopHandlersRef = useRef({})
  const editorSaveOverrideRef = useRef(null)
  const [activeSection, setActiveSection] = useState('editor')
  const [projects, setProjects] = useState([])
  const [activeProject, setActiveProject] = useState(null)
  const [chapters, setChapters] = useState([])
  const [activeChapterId, setActiveChapterId] = useState(null)
  const [ideas, setIdeas] = useState([])
  const [foreshadows, setForeshadows] = useState([])
  const [storyMemories, setStoryMemories] = useState([])
  const [dashboard, setDashboard] = useState(null)
  const [showNew, setShowNew] = useState(false)
  const [importProjectOpen, setImportProjectOpen] = useState(false)
  const [importProjectLoading, setImportProjectLoading] = useState(false)
  const [showMobileMenu, setShowMobileMenu] = useState(false)
  const [profileMenuOpen, setProfileMenuOpen] = useState(false)
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => {
    try {
      const saved = window.localStorage.getItem(SIDEBAR_COLLAPSED_KEY)
      return saved === null ? true : saved === 'true'
    } catch {
      return true
    }
  })
  const [editorPreferences, setEditorPreferences] = useState(() => readEditorPreferences())
  const [writingAids, setWritingAids] = useState(() => readWritingAids())
  const [chapterRailOpen, setChapterRailOpen] = useState(() => {
    try {
      const saved = window.localStorage.getItem(CHAPTER_RAIL_OPEN_KEY)
      return saved === null ? true : saved === 'true'
    } catch {
      return true
    }
  })
  const [assistantOpen, setAssistantOpen] = useState(() => (
    typeof window === 'undefined' || !window.matchMedia('(max-width: 760px)').matches
  ))
  const [readingMode, setReadingMode] = useState(false)
  const [pendingEditorCommand, setPendingEditorCommand] = useState(null)
  const [exportingBook, setExportingBook] = useState(false)
  const [preferencesSaved, setPreferencesSaved] = useState(true)
  const [systemDark, setSystemDark] = useState(() => globalThis.matchMedia?.('(prefers-color-scheme: dark)')?.matches ?? false)
  const theme = resolveEditorTheme(editorPreferences.theme, systemDark)
  const [toast, setToast] = useState('')
  const [skillCatalog, setSkillCatalog] = useState([])
  const [skillsLoading, setSkillsLoading] = useState(false)
  const [reviewReport, setReviewReport] = useState(null)
  const [reviewOpen, setReviewOpen] = useState(false)
  const [reviewLoading, setReviewLoading] = useState(false)
  const [reviewPlatform, setReviewPlatform] = useState('通用网文')
  const [runnerSkill, setRunnerSkill] = useState(null)
  const [runnerCommand, setRunnerCommand] = useState('')
  const [runnerContext, setRunnerContext] = useState(null)
  const [runnerOpen, setRunnerOpen] = useState(false)
  const [runnerLoading, setRunnerLoading] = useState(false)
  const [runnerResult, setRunnerResult] = useState(null)
  const [editorApplyRequest, setEditorApplyRequest] = useState(null)
  const [lastAiRestore, setLastAiRestore] = useState(null)
  const [deslopLoading, setDeslopLoading] = useState(false)
  const [settingsCategory, setSettingsCategory] = useState(null)
  const [searchOpen, setSearchOpen] = useState(false)
  const [editProjectTarget, setEditProjectTarget] = useState(null)
  const [draft, setDraft] = useState('')
  const [draftStatus, setDraftStatus] = useState('saved')
  const [draftLoading, setDraftLoading] = useState(false)
  const [historySnapshots, setHistorySnapshots] = useState([])
  const [historyLoading, setHistoryLoading] = useState(false)
  const [smartProposal, setSmartProposal] = useState(null)
  const [smartCreateLoading, setSmartCreateLoading] = useState(false)
  const draftRef = useRef('')
  const savedDraftRef = useRef('')
  const activeDraftKeyRef = useRef('')
  const saveQueueRef = useRef(Promise.resolve())

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    document.documentElement.style.colorScheme = theme
  }, [theme])

  useEffect(() => {
    // The selected theme still applies for this session when storage is unavailable.
    setPreferencesSaved(writeEditorPreferences(editorPreferences))
  }, [editorPreferences])

  useEffect(() => {
    writeWritingAids(writingAids)
  }, [writingAids])

  useEffect(() => {
    try {
      window.localStorage.setItem(CHAPTER_RAIL_OPEN_KEY, String(chapterRailOpen))
    } catch {
      // 忽略本地存储异常
    }
  }, [chapterRailOpen])

  useEffect(() => {
    const media = globalThis.matchMedia?.('(prefers-color-scheme: dark)')
    if (!media) return
    const update = (event) => setSystemDark(event.matches)
    setSystemDark(media.matches)
    media.addEventListener('change', update)
    return () => media.removeEventListener('change', update)
  }, [])

  function updateEditorPreferences(update) {
    setEditorPreferences((current) => mergeEditorPreferences(current, typeof update === 'function' ? update(current) : update))
  }

  function updateWritingAids(update) {
    setWritingAids((current) => mergeWritingAids(current, typeof update === 'function' ? update(current) : update))
  }

  function toggleTheme(event) {
    const nextTheme = theme === 'dark' ? 'light' : 'dark'
    const root = document.documentElement
    const applyTheme = () => {
      root.dataset.theme = nextTheme
      root.style.colorScheme = nextTheme
      updateEditorPreferences({ theme: nextTheme })
    }
    const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    if (!event?.currentTarget || reduceMotion || typeof document.startViewTransition !== 'function') {
      applyTheme()
      return
    }
    const bounds = event.currentTarget.getBoundingClientRect()
    const x = bounds.left + bounds.width / 2
    const y = bounds.top + bounds.height / 2
    const radius = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y))
    root.classList.add('theme-transitioning')
    const transition = document.startViewTransition(applyTheme)
    transition.ready.then(() => {
      root.animate({
        clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`],
      }, {
        duration: 520,
        easing: 'cubic-bezier(.2,.72,.2,1)',
        pseudoElement: '::view-transition-new(root)',
      })
    }).catch(() => undefined)
    transition.finished.finally(() => root.classList.remove('theme-transitioning'))
  }
  const skillSubmissionRef = useRef(null)
  const profileMenuRef = useRef(null)

  useEffect(() => {
    if (passwordResetToken) {
      setUser(null)
      setAuthLoading(false)
      return undefined
    }
    let mounted = true
    // 本地单用户：先确认工作区是否已打开，再加载本地用户。
    api.getWorkspace()
      .then((response) => {
        if (!mounted) return
        setWorkspaceInfo(response?.workspace || null)
        setRecentWorkspaces(response?.recent || [])
      })
      .catch(() => { if (mounted) setWorkspaceInfo(null) })
      .finally(() => {
        if (!mounted) return
        setWorkspaceLoading(false)
        api.restoreSession()
          .then((session) => { if (mounted) setUser(session?.user || null) })
          .catch(() => { if (mounted) setUser(null) })
          .finally(() => { if (mounted) setAuthLoading(false) })
      })
    return () => { mounted = false }
  }, [passwordResetToken])

  useEffect(() => {
    const handleExpired = () => {
      setUser(null)
      setAuthMode('login')
      setAuthError('登录已过期，请重新登录')
    }
    window.addEventListener('story-auth-expired', handleExpired)
    return () => window.removeEventListener('story-auth-expired', handleExpired)
  }, [])

  useEffect(() => {
    if (!user) return undefined
    let mounted = true
    Promise.all([api.getProjects(), api.getIdeas(), api.getForeshadows(), api.getStoryMemories(), api.getDashboard()])
      .then(([projectResponse, ideaResponse, foreshadowResponse, memoryResponse, dashboardResponse]) => {
        if (!mounted) return
        const nextProjects = projectResponse.projects || []
        setProjects(nextProjects)
        setActiveProject((current) => nextProjects.find((project) => project.id === current?.id) || nextProjects.find((project) => project.isActive) || nextProjects[0])
        if (ideaResponse.ideas) setIdeas(ideaResponse.ideas)
        setForeshadows(foreshadowResponse.foreshadows || [])
        setStoryMemories(memoryResponse.memories || [])
        setDashboard(dashboardResponse.stats || null)
      })
      .catch(() => {
        if (mounted) setToast('账号数据读取失败，请检查后端服务')
      })
    return () => { mounted = false }
  }, [user])

  useEffect(() => {
    try {
      window.localStorage.setItem(SIDEBAR_COLLAPSED_KEY, String(sidebarCollapsed))
    } catch {
      // 浏览器禁用本地存储时仍可在当前会话使用折叠状态。
    }
  }, [sidebarCollapsed])

  useEffect(() => {
    if (!profileMenuOpen) return undefined
    function closeProfileMenu(event) {
      if (!profileMenuRef.current?.contains(event.target)) setProfileMenuOpen(false)
    }
    function closeProfileMenuOnEscape(event) {
      if (event.key === 'Escape') setProfileMenuOpen(false)
    }
    document.addEventListener('mousedown', closeProfileMenu)
    document.addEventListener('keydown', closeProfileMenuOnEscape)
    return () => {
      document.removeEventListener('mousedown', closeProfileMenu)
      document.removeEventListener('keydown', closeProfileMenuOnEscape)
    }
  }, [profileMenuOpen])

  useEffect(() => {
    if (!user) return undefined
    let mounted = true
    setSkillsLoading(true)
    api.getSkills()
      .then((response) => { if (mounted) setSkillCatalog(response.skills || []) })
      .catch(() => undefined)
      .finally(() => { if (mounted) setSkillsLoading(false) })
    return () => { mounted = false }
  }, [user])

  useEffect(() => {
    if (!user || !activeProject?.id) return undefined
    let mounted = true
    setDraftLoading(true)
    setActiveChapterId(null)
    setChapters([])
    setDraft('')
    draftRef.current = ''
    savedDraftRef.current = ''
    activeDraftKeyRef.current = ''
    setHistorySnapshots([])
    setHistoryLoading(false)
    api.getChapters(activeProject.id)
      .then(async (chapterResponse) => {
        let nextChapters = chapterResponse.chapters || []
        if (!nextChapters.length) {
          const created = await api.createChapter(activeProject.id, '第一章')
          nextChapters = [created.chapter]
        }
        if (!mounted) return
        setChapters(nextChapters)
        const nextChapter = nextChapters.find((chapter) => chapter.state === 'current') || nextChapters.reduce((latest, chapter) => String(chapter.updatedAt || '') > String(latest.updatedAt || '') ? chapter : latest, nextChapters[0])
        setActiveChapterId(nextChapter?.id ?? null)
      })
      .catch(() => {
        if (mounted) {
          setDraftLoading(false)
          setToast('作品数据读取失败，请检查后端服务')
        }
      })
    return () => { mounted = false }
  }, [activeProject?.id, user])

  useEffect(() => {
    if (!user || !activeProject?.id || activeChapterId == null) {
      setDraftLoading(false)
      return undefined
    }
    const key = `${activeProject.id}:${activeChapterId}`
    activeDraftKeyRef.current = key
    setDraftLoading(true)
    let mounted = true
    api.getChapterDraft(activeProject.id, activeChapterId)
      .then((response) => {
        if (!mounted || activeDraftKeyRef.current !== key) return
        const content = response.content || ''
        setDraft(content)
        draftRef.current = content
        savedDraftRef.current = content
        setDraftStatus('saved')
      })
      .catch((error) => {
        if (mounted) {
          setDraftStatus('error')
          setToast(error.message || '章节正文读取失败')
        }
      })
      .finally(() => { if (mounted && activeDraftKeyRef.current === key) setDraftLoading(false) })
    return () => { mounted = false }
  }, [activeChapterId, activeProject?.id, user])

  useEffect(() => {
    if (!user || !activeProject?.id || activeChapterId == null) {
      setHistorySnapshots([])
      setHistoryLoading(false)
      return undefined
    }
    let mounted = true
    setHistoryLoading(true)
    api.getChapterHistory(activeProject.id, activeChapterId)
      .then((response) => { if (mounted) setHistorySnapshots(response.snapshots || []) })
      .catch(() => { if (mounted) setHistorySnapshots([]) })
      .finally(() => { if (mounted) setHistoryLoading(false) })
    return () => { mounted = false }
  }, [activeChapterId, activeProject?.id, user])

  useEffect(() => {
    draftRef.current = draft
  }, [draft])

  useEffect(() => {
    if (draftLoading || !activeProject?.id || activeChapterId == null || draft === savedDraftRef.current) return undefined
    const projectId = activeProject.id
    const chapterId = activeChapterId
    const content = draft
    const key = `${projectId}:${chapterId}`
    setDraftStatus('dirty')
    const timer = setTimeout(() => {
      if (activeDraftKeyRef.current === key) void persistDraft(projectId, chapterId, content, { silent: true })
    }, 1000)
    return () => clearTimeout(timer)
  }, [activeChapterId, activeProject?.id, draft, draftLoading])

  useEffect(() => {
    if (!toast) return undefined
    const timer = setTimeout(() => setToast(''), 2600)
    return () => clearTimeout(timer)
  }, [toast])

  useEffect(() => {
    function handleKeydown(event) {
      if (!(event.metaKey || event.ctrlKey) || event.altKey) return
      const key = String(event.key || '').toLowerCase()
      // macOS 桌面端由系统顶部原生菜单派发快捷键，避免重复触发；
      // Windows / Linux 无边框桌面壳与浏览器统一在此处理。
      if (isDesktopShell() && isMacPlatform()) return
      if (key === 'k' && workspaceInfo) {
        event.preventDefault()
        setSearchOpen((open) => !open)
      } else if (key === 'b' && workspaceInfo && !event.defaultPrevented) {
        const target = event.target
        if (target instanceof HTMLElement && target.tagName === 'TEXTAREA') return
        event.preventDefault()
        setSidebarCollapsed((collapsed) => !collapsed)
      } else if (key === 'o' && !event.shiftKey) {
        event.preventDefault()
        if (isDesktopShell()) void desktopHandlersRef.current.pickAndOpen?.({ create: false })
        else void desktopHandlersRef.current.switchWorkspace?.()
      } else if (key === 'n' && event.shiftKey && isDesktopShell()) {
        event.preventDefault()
        void desktopHandlersRef.current.pickAndOpen?.({ create: true })
      } else if (key === 'r' && !event.shiftKey && isDesktopShell()) {
        event.preventDefault()
        window.location.reload()
      }
    }
    window.addEventListener('keydown', handleKeydown)
    return () => window.removeEventListener('keydown', handleKeydown)
  }, [workspaceInfo])

  useEffect(() => {
    if (!isDesktopShell()) return undefined
    let mounted = true
    void getDesktopWindowMaximized().then((maximized) => {
      if (mounted) setWindowMaximized(Boolean(maximized))
    })
    function handleContextMenu(event) {
      const target = event.target
      if (target instanceof HTMLElement && target.closest('textarea, input, [contenteditable="true"]')) return
      const selected = window.getSelection?.()?.toString?.() || ''
      if (selected.trim()) return
      event.preventDefault()
    }
    window.addEventListener('contextmenu', handleContextMenu)
    return () => {
      mounted = false
      window.removeEventListener('contextmenu', handleContextMenu)
    }
  }, [])

  useEffect(() => {
    const title = workspaceInfo
      ? `${activeProject?.title || workspaceInfo?.meta?.title || '叙事工坊'} — 叙事工坊`
      : '叙事工坊'
    void setDesktopWindowTitle(title)
  }, [activeProject?.title, workspaceInfo])

  useEffect(() => {
    return subscribeDesktopEvents({
      onMenuAction: (action) => {
        if (action === 'open-workspace') void desktopHandlersRef.current.pickAndOpen?.({ create: false })
        else if (action === 'new-workspace') void desktopHandlersRef.current.pickAndOpen?.({ create: true })
        else if (action === 'switch-workspace') void desktopHandlersRef.current.switchWorkspace?.()
        else if (action === 'close-workspace') void desktopHandlersRef.current.closeWorkspace?.()
        else if (action === 'save-draft') void desktopHandlersRef.current.saveDraft?.()
        else if (action === 'reveal-workspace') void desktopHandlersRef.current.revealWorkspace?.()
        else if (action === 'toggle-sidebar') setSidebarCollapsed((collapsed) => !collapsed)
        else if (action === 'search' && desktopHandlersRef.current.hasWorkspace) setSearchOpen((open) => !open)
      },
      onDragState: (active) => setDesktopDragging(Boolean(active)),
      onDropPaths: (paths) => {
        const target = paths?.[0]
        if (target) void desktopHandlersRef.current.openWorkspaceFolder?.({ path: target })
      },
      onMaximizedChange: (maximized) => setWindowMaximized(Boolean(maximized)),
    })
  }, [])

  // 工作区即真相：切回应用窗口时自动核对磁盘章节与当前章正文，同步外部编辑器改动。
  useEffect(() => {
    if (!workspaceInfo?.root || !activeProject?.id || !user) return undefined
    let syncing = false
    const handleFocus = async () => {
      if (syncing || draftLoading) return
      const projectId = activeProject.id
      const chapterId = activeChapterId
      const expectedKey = chapterId != null ? `${projectId}:${chapterId}` : ''
      syncing = true
      try {
        const [chapterResponse, projectResponse] = await Promise.all([
          api.getChapters(projectId),
          api.getProject(projectId),
        ])
        const diskChapters = chapterResponse.chapters || []
        setChapters(diskChapters)
        if (projectResponse.project) {
          setProjects((current) => current.map((project) => project.id === projectResponse.project.id ? projectResponse.project : project))
          setActiveProject((current) => current?.id === projectResponse.project.id ? projectResponse.project : current)
        }
        setWorkspaceRevision((rev) => rev + 1)
        if (chapterId != null && activeDraftKeyRef.current === expectedKey && diskChapters.some((item) => String(item.id) === String(chapterId))) {
          const draftResponse = await api.getChapterDraft(projectId, chapterId)
          const diskContent = draftResponse.content || ''
          if (activeDraftKeyRef.current === expectedKey && diskContent !== savedDraftRef.current) {
            if (draftRef.current === savedDraftRef.current) {
              setDraft(diskContent)
              draftRef.current = diskContent
              savedDraftRef.current = diskContent
              setDraftStatus('saved')
              api.getChapterHistory(projectId, chapterId)
                .then((historyResponse) => setHistorySnapshots(historyResponse.snapshots || []))
                .catch(() => undefined)
              setToast('已同步外部编辑器修改')
            } else {
              setToast('检测到外部编辑器修改了当前章节，已保留本地未保存内容')
            }
          }
        }
      } catch {
        // 静默忽略切窗同步失败，避免打断写作。
      } finally {
        syncing = false
      }
    }
    window.addEventListener('focus', handleFocus)
    return () => window.removeEventListener('focus', handleFocus)
  }, [activeChapterId, activeProject?.id, draftLoading, user, workspaceInfo?.root])

  const currentProject = projects.find((project) => project.id === activeProject?.id) || projects[0] || null
  const activeChapter = useMemo(() => chapters.find((chapter) => String(chapter.id) === String(activeChapterId)) || null, [activeChapterId, chapters])
  const wordCount = useMemo(() => draft.replace(/\s/g, '').length, [draft])
  const hasUnsavedDraft = Boolean(currentProject?.id && activeChapterId != null && draft !== savedDraftRef.current)

  async function refreshSkills({ notifyResult = true } = {}) {
    if (skillsLoading) return false
    setSkillsLoading(true)
    try {
      const response = await api.getSkills()
      setSkillCatalog(response.skills || [])
      if (notifyResult) setToast('能力目录已刷新')
      return true
    } catch (error) {
      if (notifyResult) setToast(error.message || '能力目录刷新失败，已保留当前状态')
      return false
    } finally {
      setSkillsLoading(false)
    }
  }

  async function refreshDashboard() {
    try {
      const response = await api.getDashboard()
      setDashboard(response.stats || null)
    } catch {
      // 写作主流程不应被统计刷新阻断。
    }
  }

  async function refreshGeneratedArtifacts(application) {
    if (!currentProject?.id || application?.applied !== true) return
    const projectId = currentProject.id
    const chapterId = activeChapterId
    const refreshActiveDraft = shouldRefreshActiveDraft(application, chapterId)
    const expectedDraftKey = refreshActiveDraft ? `${projectId}:${chapterId}` : ''
    try {
      const [chapterResponse, ideaResponse, projectResponse, dashboardResponse, draftResponse, historyResponse] = await Promise.all([
        api.getChapters(projectId),
        api.getIdeas(),
        api.getProject(projectId),
        api.getDashboard(),
        refreshActiveDraft ? api.getChapterDraft(projectId, chapterId) : Promise.resolve(null),
        refreshActiveDraft ? api.getChapterHistory(projectId, chapterId) : Promise.resolve(null),
      ])
      setChapters(chapterResponse.chapters || [])
      setIdeas(ideaResponse.ideas || [])
      if (projectResponse.project) {
        setProjects((current) => current.map((project) => project.id === projectResponse.project.id ? projectResponse.project : project))
        setActiveProject(projectResponse.project)
      }
      setDashboard(dashboardResponse.stats || null)
      setWorkspaceRevision((rev) => rev + 1)
      let preservedConcurrentEdit = false
      if (draftResponse && activeDraftKeyRef.current === expectedDraftKey) {
        const content = draftResponse.content || ''
        const cleanDraft = canReplaceActiveDraft({
          activeKey: activeDraftKeyRef.current,
          expectedKey: expectedDraftKey,
          currentDraft: draftRef.current,
          savedDraft: savedDraftRef.current,
        })
        if (!cleanDraft && draftRef.current !== content) {
          preservedConcurrentEdit = true
          setLastAiRestore({ chapterId, content: draftRef.current, source: 'artifact-sync' })
        }
        setDraft(content)
        draftRef.current = content
        savedDraftRef.current = content
        setDraftStatus('saved')
        if (historyResponse) setHistorySnapshots(historyResponse.snapshots || [])
      }
      const summary = application.summary || '设定与大纲已写入项目'
      setToast(preservedConcurrentEdit ? `${summary}；写作期间的本地修改可一键恢复` : summary)
    } catch (error) {
      setToast(error.message || '设定已写入，但界面刷新失败')
    }
  }

  async function persistDraft(projectId, chapterId, content, { silent = false } = {}) {
    const key = `${projectId}:${chapterId}`
    if (activeDraftKeyRef.current === key) setDraftStatus('saving')
    try {
      const request = saveQueueRef.current.catch(() => undefined).then(() => api.saveChapterDraft(projectId, chapterId, content))
      saveQueueRef.current = request
      const response = await request
      if (response.project) {
        setProjects((current) => current.map((project) => project.id === response.project.id ? response.project : project))
        setActiveProject((current) => current?.id === response.project.id ? response.project : current)
      }
      if (response.chapter) setChapters((current) => current.map((chapter) => String(chapter.id) === String(response.chapter.id) ? response.chapter : chapter))
      if (response.stats) setDashboard(response.stats)
      if (activeDraftKeyRef.current === key) {
        savedDraftRef.current = content
        setDraftStatus(draftRef.current === content ? 'saved' : 'dirty')
      }
      if (!silent) setToast('章节已保存')
      return response
    } catch (error) {
      if (activeDraftKeyRef.current === key) setDraftStatus('error')
      setToast(error.message)
      throw error
    }
  }

  async function openProject(project) {
    if (hasUnsavedDraft) {
      try {
        await saveDraft({ silent: true })
      } catch {
        return
      }
    }
    setActiveProject(project)
    setActiveSection('editor')
    setShowMobileMenu(false)
  }

  async function createProject(event) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const title = String(form.get('title') || '').trim()
    if (!title) return
    try {
      if (hasUnsavedDraft) await saveDraft({ silent: true })
      const response = await api.createProject({ title, type: String(form.get('type') || '长篇'), genre: String(form.get('genre') || '现代言情'), style: String(form.get('style') || '') })
      const project = response.project
      setProjects((current) => [project, ...current.map((item) => ({ ...item, isActive: false }))])
      setActiveProject(project)
      setShowNew(false)
      setActiveSection('editor')
      setToast('作品已创建，开始写下第一章吧')
      void refreshDashboard()
    } catch (error) {
      setToast(error.message)
    }
  }

  async function createSmartProject(proposal) {
    if (smartCreateLoading || !proposal?.chapters?.length) return
    setSmartCreateLoading(true)
    try {
      if (hasUnsavedDraft) await saveDraft({ silent: true })
      const response = await api.createSmartProject(proposal)
      setProjects((current) => [response.project, ...current.map((project) => ({ ...project, isActive: false }))])
      setActiveProject(response.project)
      setChapters(response.chapters || [])
      setActiveChapterId(response.chapters?.[0]?.id ?? null)
      setSmartProposal(null)
      setActiveSection('editor')
      setToast(`已根据 AI 方案创建《${response.project.title}》`)
      void refreshDashboard()
    } catch (error) {
      setToast(error.message || '智能创建失败，原方案仍保留')
    } finally {
      setSmartCreateLoading(false)
    }
  }

  async function importProject(data) {
    if (!data?.chapters?.length) return
    setImportProjectLoading(true)
    try {
      if (hasUnsavedDraft) await saveDraft({ silent: true })
      const response = await api.importProject(data)
      setProjects((current) => [response.project, ...current.map((project) => ({ ...project, isActive: false }))])
      setActiveProject(response.project)
      setChapters(response.chapters || [])
      setActiveChapterId(response.chapters?.[0]?.id ?? null)
      setImportProjectOpen(false)
      setActiveSection('editor')
      setToast(`已导入《${response.project.title}》· ${response.chapters?.length || 0} 章`)
      void refreshDashboard()
    } catch (error) {
      setToast(error.message || '导入失败')
    } finally {
      setImportProjectLoading(false)
    }
  }

  async function saveDraft({ silent = false } = {}) {
    if (!currentProject?.id || activeChapterId == null || draftLoading) return null
    if (draft === savedDraftRef.current) {
      setDraftStatus('saved')
      if (!silent) setToast('章节已是最新版本')
      return null
    }
    return persistDraft(currentProject.id, activeChapterId, draft, { silent })
  }

  function updateDraft(content) {
    setDraft(content)
    draftRef.current = content
    setDraftStatus(content === savedDraftRef.current ? 'saved' : 'dirty')
  }

  async function createChapter() {
    if (!currentProject?.id) return
    try {
      if (hasUnsavedDraft) await saveDraft({ silent: true })
      const nextNumber = chapters.reduce((max, chapter) => Math.max(max, Number(chapter.id) || 0), 0) + 1
      const response = await api.createChapter(currentProject.id, `第 ${nextNumber} 章`)
      setChapters((current) => [...current, response.chapter])
      setActiveChapterId(response.chapter.id)
      setToast('新章节已加入目录')
      void Promise.all([api.getProject(currentProject.id), api.getDashboard()]).then(([projectResponse, dashboardResponse]) => {
        if (projectResponse.project) {
          setProjects((current) => current.map((project) => project.id === projectResponse.project.id ? projectResponse.project : project))
          setActiveProject(projectResponse.project)
        }
        setDashboard(dashboardResponse.stats || null)
      }).catch(() => undefined)
    } catch (error) {
      setToast(error.message)
    }
  }

  async function splitChapter(position, title) {
    if (!currentProject?.id || activeChapterId == null) return false
    const splitAt = Number(position)
    const before = draft.slice(0, splitAt).trimEnd()
    const after = draft.slice(splitAt).trimStart()
    if (!before || !after) {
      setToast('拆分位置前后都需要有正文')
      return false
    }
    let createdChapter = null
    let currentChapterShortened = false
    try {
      const currentResponse = await persistDraft(currentProject.id, activeChapterId, before, { silent: true })
      currentChapterShortened = true
      const nextNumber = chapters.reduce((max, chapter) => Math.max(max, Number(chapter.id) || 0), 0) + 1
      const created = await api.createChapter(currentProject.id, title?.trim() || `第 ${nextNumber} 章`)
      createdChapter = created.chapter
      const nextResponse = await api.saveChapterDraft(currentProject.id, created.chapter.id, after)
      const currentChapter = currentResponse?.chapter
      const nextChapter = nextResponse?.chapter || created.chapter
      setChapters((current) => [...current.map((chapter) => String(chapter.id) === String(currentChapter?.id) ? currentChapter : chapter), nextChapter])
      if (nextResponse?.project) {
        setProjects((current) => current.map((project) => project.id === nextResponse.project.id ? nextResponse.project : project))
        setActiveProject(nextResponse.project)
      }
      if (nextResponse?.stats) setDashboard(nextResponse.stats)
      setDraft(before)
      draftRef.current = before
      savedDraftRef.current = before
      setDraftStatus('saved')
      setActiveChapterId(nextChapter.id)
      setToast(`已拆分并新建《${nextChapter.title}》`)
      return true
    } catch (error) {
      if (createdChapter?.id != null) {
        await api.deleteChapter(currentProject.id, createdChapter.id).catch(() => undefined)
      }
      if (currentChapterShortened) {
        await persistDraft(currentProject.id, activeChapterId, draft, { silent: true }).catch(() => undefined)
      }
      setToast(error.message || '拆分章节失败')
      return false
    }
  }

  async function selectChapter(chapter) {
    if (!chapter || String(chapter.id) === String(activeChapterId)) return
    try {
      if (hasUnsavedDraft) await saveDraft({ silent: true })
      setActiveChapterId(chapter.id)
    } catch {
      // 保存失败时留在当前章节，避免覆盖未保存内容。
    }
  }

  async function renameChapter(chapter, title) {
    if (!currentProject?.id) return
    try {
      const response = await api.updateChapter(currentProject.id, chapter.id, { title })
      setChapters((current) => current.map((c) => c.id === chapter.id ? response.chapter : c))
      setToast('章节已重命名')
    } catch (error) {
      setToast(error.message)
    }
  }

  async function updateChapterState(chapter, state) {
    if (!currentProject?.id) return
    try {
      const response = await api.updateChapter(currentProject.id, chapter.id, { state })
      setChapters((current) => current.map((item) => String(item.id) === String(chapter.id) ? response.chapter : item))
      setToast(state === 'done' ? '章节已标记完成' : '章节已恢复为草稿')
      return response.chapter
    } catch (error) {
      setToast(error.message)
      return null
    }
  }

  async function deleteChapter(chapter) {
    if (!currentProject?.id) return
    if (chapters.length <= 1) {
      setToast('每个作品至少保留一个章节')
      return
    }
    try {
      await api.deleteChapter(currentProject.id, chapter.id)
      const remaining = chapters.filter((item) => String(item.id) !== String(chapter.id))
      setChapters(remaining)
      if (String(activeChapterId) === String(chapter.id)) {
        const deletedIndex = chapters.findIndex((item) => String(item.id) === String(chapter.id))
        const nextChapter = remaining[Math.min(deletedIndex, remaining.length - 1)] || remaining.at(-1)
        setActiveChapterId(nextChapter?.id ?? null)
      }
      const [projectResponse, dashboardResponse] = await Promise.all([api.getProject(currentProject.id), api.getDashboard()])
      if (projectResponse.project) {
        setProjects((current) => current.map((project) => project.id === projectResponse.project.id ? projectResponse.project : project))
        setActiveProject(projectResponse.project)
      }
      setDashboard(dashboardResponse.stats || null)
      setToast('章节已删除')
    } catch (error) {
      setToast(error.message)
    }
  }

  async function createIdea(data) {
    try {
      const projectId = data && Object.prototype.hasOwnProperty.call(data, 'projectId') ? data.projectId : currentProject?.id
      const response = await api.createIdea({
        label: data?.label || '灵感',
        title: data?.title || '未命名灵感',
        body: data?.body || '记录下此刻的想法。',
        projectId: projectId || null,
        folder: data?.folder || '未分类',
        tags: data?.tags || [],
        pinned: data?.pinned === true,
      })
      setIdeas((current) => sortIdeas([response.idea, ...current]))
      setToast('新灵感卡已创建')
    } catch (error) {
      setToast(error.message)
    }
  }

  async function editIdea(idea, data) {
    try {
      const response = await api.updateIdea(idea.id, { title: data.title, body: data.body, label: data.label, projectId: data.projectId || null, folder: data.folder, tags: data.tags, pinned: data.pinned })
      setIdeas((current) => sortIdeas(current.map((i) => i.id === idea.id ? response.idea : i)))
      setToast('灵感卡已更新')
    } catch (error) {
      setToast(error.message)
    }
  }

  async function deleteIdea(idea) {
    try {
      await api.deleteIdea(idea.id)
      setIdeas((current) => current.filter((i) => i.id !== idea.id))
      const isStoryFile = (idea.tags || []).some((tag) => String(tag).startsWith('文件:'))
      setToast(isStoryFile ? '作品文件已删除' : '灵感卡已删除')
      return true
    } catch (error) {
      setToast(error.message)
      return false
    }
  }

  async function createForeshadow(data) {
    try {
      const response = await api.createForeshadow({ ...data, projectId: data.projectId || currentProject?.id })
      setForeshadows((current) => [response.foreshadow, ...current])
      setToast('伏笔已加入作品')
      return response.foreshadow
    } catch (error) {
      setToast(error.message)
      return null
    }
  }

  async function updateForeshadow(foreshadow, updates) {
    try {
      const response = await api.updateForeshadow(foreshadow.id, updates)
      setForeshadows((current) => current.map((item) => item.id === foreshadow.id ? response.foreshadow : item))
      setToast('伏笔状态已更新')
      return response.foreshadow
    } catch (error) {
      setToast(error.message)
      return null
    }
  }

  async function deleteForeshadow(foreshadow) {
    try {
      await api.deleteForeshadow(foreshadow.id)
      setForeshadows((current) => current.filter((item) => item.id !== foreshadow.id))
      setToast('伏笔已删除')
      return true
    } catch (error) {
      setToast(error.message)
      return false
    }
  }

  async function editProject(project, updates) {
    try {
      const response = await api.updateProject(project.id, updates)
      setProjects((current) => current.map((p) => p.id === project.id ? response.project : p))
      if (activeProject?.id === project.id) setActiveProject(response.project)
      if (response.project && workspaceInfo) {
        setWorkspaceInfo((current) => current ? {
          ...current,
          meta: {
            ...current.meta,
            title: response.project.title,
            type: response.project.type,
            genre: response.project.genre,
            style: response.project.style || '',
            status: response.project.status,
            premise: response.project.tone || '',
          },
        } : current)
        setWorkspaceRevision((rev) => rev + 1)
      }
      setToast('作品信息已保存')
      void refreshDashboard()
      return response.project
    } catch (error) {
      setToast(error.message)
      return null
    }
  }

  async function deleteProject(project) {
    try {
      await api.deleteProject(project.id)
      const remaining = projects.filter((p) => p.id !== project.id)
      setProjects(remaining)
      setIdeas((current) => recordsWithoutProject(current, project.id))
      setForeshadows((current) => recordsWithoutProject(current, project.id))
      setStoryMemories((current) => recordsWithoutProject(current, project.id))
      if (activeProject?.id === project.id) {
        setActiveProject(remaining[0] || null)
        setActiveChapterId(null)
        setChapters([])
        setDraft('')
        draftRef.current = ''
        savedDraftRef.current = ''
      }
      setToast('作品已删除')
      void refreshDashboard()
      return true
    } catch (error) {
      setToast(error.message)
      return false
    }
  }

  async function deleteStoryMemory(memory) {
    try {
      await api.deleteStoryMemory(memory.id)
      setStoryMemories((current) => current.filter((item) => item.id !== memory.id))
      setToast('作品记忆已删除')
      return true
    } catch (error) {
      setToast(error.message || '删除作品记忆失败')
      return false
    }
  }

  async function updateStoryMemory(memory, updates) {
    try {
      const response = await api.updateStoryMemory(memory.id, updates)
      setStoryMemories((current) => current.map((item) => item.id === memory.id ? response.memory : item))
      setToast(response.memory.status === 'archived' ? '作品记忆已归档' : '作品记忆已更新')
      return response.memory
    } catch (error) {
      setToast(error.message || '更新作品记忆失败')
      return null
    }
  }

  async function confirmStoryMemories(candidates) {
    if (!currentProject?.id || !candidates.length) return false
    try {
      const response = await api.confirmStoryMemories(currentProject.id, candidates.map((candidate) => ({ ...candidate, characterName: candidate.characterName ?? candidate.character_name ?? '', replacesMemoryId: candidate.replacesMemoryId ?? candidate.replaces_memory_id ?? null, sourceChapterId: candidate.sourceChapterId ?? activeChapterId })))
      setStoryMemories((current) => [...response.created, ...response.updated, ...current.filter((item) => !response.updated.some((updated) => updated.id === item.id))])
      setToast(`已确认 ${response.created.length + response.updated.length} 条作品记忆`)
      return true
    } catch (error) {
      setToast(error.message || '确认作品记忆失败')
      return false
    }
  }

  async function createHistorySnapshot(content, options = {}) {
    if (!currentProject?.id || activeChapterId == null || typeof content !== 'string') return null
    const request = api.createChapterHistory(currentProject.id, activeChapterId, content)
    if (options.awaitSave) return request
    void request.catch(() => undefined)
    return null
  }

  async function reviewChapter(title = '未命名章节') {
    if (!draft.trim()) {
      setToast('先写一点正文，再开始章节审查')
      return
    }
    setReviewLoading(true)
    setToast('正在审查章节，请稍候')
    try {
      const response = await api.runStoryAgent({
        message: `使用 story-review 审查章节《${title}》`,
        skill: 'story-review',
        payload: { title, genre: currentProject?.genre || '网络小说', platform: reviewPlatform, mode: 'full', content: draft },
      })
      const report = normalizeReviewReport(response, {
        requestedMode: 'full',
        rubric: reviewPlatform,
      })
      setReviewReport(report)
      setReviewOpen(true)
      setToast(`Skill 审稿完成 · ${report.verdict}${report.score == null ? '' : ` · ${report.score} 分`}`)
    } catch (error) {
      setToast(error.message)
    } finally {
      setReviewLoading(false)
    }
  }

  function openSkillRunner(skill, command = '', context = null) {
    setRunnerSkill(skill)
    setRunnerCommand(command || skillMeta[skill]?.command || '')
    setRunnerContext(context)
    setRunnerResult(null)
    setRunnerOpen(true)
  }

  function applySkillOutput(content, mode, meta = {}) {
    const output = String(content || '').trim()
    if (!output || activeSection !== 'editor' || !currentProject?.id || activeChapterId == null) {
      setToast('当前没有可写入的章节')
      return
    }
    const selectionStart = Number(runnerContext?.selectionStart)
    const selectionEnd = Number(runnerContext?.selectionEnd)
    const hasSelection = runnerContext?.selectedText && Number.isFinite(selectionStart) && Number.isFinite(selectionEnd) && selectionEnd > selectionStart
    const sourceMatches = hasSelection
      ? draft.slice(selectionStart, selectionEnd) === runnerContext.selectedText
      : draft === (runnerContext?.sourceText ?? draft)
    if (String(runnerContext?.chapterId ?? '') !== String(activeChapterId) || !sourceMatches) {
      setToast('正文已发生变化，这份 AI 建议已过期，请重新运行 Skill')
      return
    }
    setEditorApplyRequest({ id: `${Date.now()}-${Math.random()}`, content: output, mode, context: runnerContext, meta })
    setRunnerOpen(false)
  }

  async function runSkill(skill, message, payload = {}) {
    if (skillSubmissionRef.current) return skillSubmissionRef.current
    const idempotencyKey = `${skill}:${payload.project_id || ''}:${payload.chapter_id || ''}:${Date.now()}`
    const request = (async () => {
      setRunnerLoading(true)
    setRunnerResult(null)
    setToast(`已提交 ${skillMeta[skill]?.label || skill} 任务`)
    try {
      const created = await api.createAiTask({ message, skill, payload, idempotencyKey })
      if (created.task.reused) setToast('已复用进行中的相同任务')
      let task = created.task
      for (let attempt = 0; attempt < 240 && ['queued', 'running'].includes(task.status); attempt += 1) {
        await new Promise((resolve) => window.setTimeout(resolve, 700))
        const response = await api.getAiTask(task.id)
        task = response.task
      }
      if (task.status === 'completed' && task.result) {
        setRunnerResult({ ...task.result, taskId: task.id })
        setToast(`${skillMeta[skill]?.label || skill} 执行完成 · ${task.result.status}`)
      } else {
        setRunnerResult({ status: task.status === 'cancelled' ? 'failed' : 'failed', result: { message: task.error || task.statusMessage || 'AI 任务未完成' }, selected_skill: skill, route: 'task' })
        setToast(task.status === 'cancelled' ? 'AI 任务已取消' : task.error || 'AI 任务执行失败')
      }
    } catch (error) {
      setRunnerResult({ status: 'failed', result: { message: error.message }, selected_skill: skill, route: 'error' })
      setToast(error.message)
    } finally {
      setRunnerLoading(false)
    }
    })()
    skillSubmissionRef.current = request
    try {
      return await request
    } finally {
      skillSubmissionRef.current = null
    }
  }

  async function deslopChapter() {
    if (!draft.trim()) {
      setToast('先写一点正文，再去 AI 味')
      return
    }
    setDeslopLoading(true)
    setToast('正在去 AI 味，请稍候')
    try {
      const response = await api.runStoryAgent({
        message: '对以下正文去 AI 味',
        skill: 'story-deslop',
        payload: { content: draft },
      })
      setRunnerSkill('story-deslop')
      setRunnerCommand('对以下正文去 AI 味')
      setRunnerContext({ chapterId: activeChapterId, chapterTitle: chapters.find((chapter) => String(chapter.id) === String(activeChapterId))?.title || '当前章节', selectionStart: draft.length, selectionEnd: draft.length, selectedText: '' })
      setRunnerResult(response)
      setRunnerOpen(true)
      setToast(`去 AI 味完成 · ${response.status}`)
    } catch (error) {
      setToast(error.message)
    } finally {
      setDeslopLoading(false)
    }
  }

  async function selectSection(id) {
    if (activeSection === 'editor' && id !== 'editor' && hasUnsavedDraft) {
      try {
        await saveDraft({ silent: true })
      } catch {
        return
      }
    }
    setActiveSection(id)
    setShowMobileMenu(false)
  }

  function notify(message) {
    setToast(message)
  }

  async function submitAuth(credentials) {
    setAuthError('')
    try {
      if (authMode === 'forgot') return await api.requestPasswordReset(credentials.email)
      if (authMode === 'reset') {
        const response = await api.resetPassword(passwordResetToken, credentials.password)
        setPasswordResetToken('')
        const url = new URL(window.location.href)
        url.searchParams.delete('reset_token')
        window.history.replaceState({}, '', `${url.pathname}${url.search}${url.hash}`)
        setAuthMode('login')
        return response
      }
      const response = authMode === 'register' ? await api.register(credentials) : await api.login(credentials)
      setUser(response.user)
      setActiveSection('editor')
      return response
    } catch (error) {
      setAuthError(error.message)
      return null
    }
  }

  function changeAuthMode(mode) {
    setAuthMode(mode)
    setAuthError('')
    if (mode !== 'reset' && passwordResetToken) {
      setPasswordResetToken('')
      const url = new URL(window.location.href)
      url.searchParams.delete('reset_token')
      window.history.replaceState({}, '', `${url.pathname}${url.search}${url.hash}`)
    }
  }

  async function logout() {
    if (hasUnsavedDraft) {
      try {
        await saveDraft({ silent: true })
      } catch {
        return
      }
    }
    await api.logout()
    setUser(null)
    setProjects([])
    setActiveProject(null)
    setActiveChapterId(null)
    setChapters([])
    setIdeas([])
    setDashboard(null)
    setDraft('')
    draftRef.current = ''
    savedDraftRef.current = ''
    activeDraftKeyRef.current = ''
    setDraftStatus('saved')
    setActiveSection('editor')
    setAuthMode('login')
  }

  async function switchWorkspace() {
    if (hasUnsavedDraft) {
      try {
        await saveDraft({ silent: true })
      } catch {
        return
      }
    }
    // 不清空服务端工作区：记住当前工作区，用户取消时可一键返回。
    if (workspaceInfo) setPreviousWorkspace(workspaceInfo)
    setWorkspaceError('')
    const listing = await api.getWorkspace().catch(() => null)
    setRecentWorkspaces(listing?.recent || [])
    setWorkspaceInfo(null)
  }

  async function closeWorkspace() {
    if (hasUnsavedDraft) {
      try {
        await saveDraft({ silent: true })
      } catch {
        return
      }
    }
    await api.closeWorkspace().catch(() => undefined)
    setPreviousWorkspace(null)
    setWorkspaceError('')
    const listing = await api.getWorkspace().catch(() => null)
    setRecentWorkspaces(listing?.recent || [])
    setWorkspaceInfo(null)
  }

  function cancelWorkspaceSwitch() {
    if (!previousWorkspace) return
    setWorkspaceError('')
    setWorkspaceInfo(previousWorkspace)
    setPreviousWorkspace(null)
  }

  async function removeRecentWorkspace(targetPath) {
    try {
      const response = await api.removeRecentWorkspace(targetPath)
      setRecentWorkspaces(response?.recent || [])
    } catch (error) {
      setWorkspaceError(error.message || '移除失败')
    }
  }

  async function revealWorkspace(customPath = '') {
    const target = String(customPath || '').trim() || workspaceInfo?.root || previousWorkspace?.root
    if (!target) return
    try {
      const ok = await revealWorkspaceInFileManager(target)
      if (!ok) setToast(`当前工作区路径：${target}`)
    } catch (error) {
      setToast(error.message || '无法打开文件管理器')
    }
  }

  async function saveActiveEditorOrDraft(options = {}) {
    if (typeof editorSaveOverrideRef.current === 'function') {
      return editorSaveOverrideRef.current(options)
    }
    return saveDraft(options)
  }

  async function openWorkspaceFolder(input) {
    if (hasUnsavedDraft) {
      try {
        await saveDraft({ silent: true })
      } catch {
        return
      }
    }
    setWorkspaceBusy(true)
    setWorkspaceError('')
    try {
      const response = await api.openWorkspace(input)
      setPreviousWorkspace(null)
      setWorkspaceInfo(response.workspace)
      const listing = await api.getWorkspace().catch(() => null)
      if (listing?.recent) setRecentWorkspaces(listing.recent)
      // 打开后重新拉一次作品，让编辑器立刻绑定到这本工作区。
      window.location.reload()
    } catch (error) {
      setWorkspaceError(error.message || '无法打开该文件夹')
    } finally {
      setWorkspaceBusy(false)
    }
  }

  async function pickAndOpenWorkspace({ create = false } = {}) {
    if (desktopDialogOpenRef.current || workspaceBusy) return
    if (!isDesktopShell()) {
      await switchWorkspace()
      return
    }
    desktopDialogOpenRef.current = true
    try {
      const selected = await pickWorkspaceFolder({
        title: create ? '选择新建作品所在文件夹' : '选择作品工作区',
        buttonLabel: create ? '新建并打开' : '打开',
      })
      if (selected) await openWorkspaceFolder({ path: selected, create })
    } finally {
      desktopDialogOpenRef.current = false
    }
  }

  desktopHandlersRef.current = {
    pickAndOpen: pickAndOpenWorkspace,
    switchWorkspace,
    closeWorkspace,
    saveDraft: saveActiveEditorOrDraft,
    revealWorkspace: () => revealWorkspace(),
    openWorkspaceFolder,
    hasWorkspace: Boolean(workspaceInfo),
  }

  async function handleToggleDesktopMaximize() {
    const next = await toggleMaximizeDesktopWindow()
    if (typeof next === 'boolean') setWindowMaximized(next)
  }

  function handleToggleChapterRail() {
    if (readingMode) {
      setReadingMode(false)
      setChapterRailOpen(true)
      return
    }
    setChapterRailOpen((open) => !open)
  }

  function handleToggleAssistant() {
    if (readingMode) {
      setReadingMode(false)
      setAssistantOpen(true)
      return
    }
    setAssistantOpen((open) => !open)
  }

  function handleToggleReadingMode() {
    setReadingMode((mode) => !mode)
  }

  async function exportCurrentBook() {
    if (!currentProject?.id || !chapters.length || exportingBook) return
    setExportingBook(true)
    setToast('正在整理全书正文')
    try {
      if (hasUnsavedDraft) await saveDraft({ silent: true })
      const drafts = await Promise.all(chapters.map((chapter) => api.getChapterDraft(currentProject.id, chapter.id)))
      const content = chapters.map((chapter, index) => `${chapter.title}\n\n${drafts[index]?.content || ''}`.trimEnd()).join('\n\n\n')
      const result = await saveTextDocument({ fileName: `${currentProject.title || '未命名作品'} - 全书.txt`, content })
      if (result.saved) setToast(`已导出全书 · ${chapters.length} 章`)
    } catch (error) {
      setToast(error.message || '全书导出失败')
    } finally {
      setExportingBook(false)
    }
  }

  function dispatchEditorCommand(command) {
    if (activeSection !== 'editor') void selectSection('editor')
    setPendingEditorCommand({ ...command, id: `${Date.now()}-${Math.random()}` })
  }

  function handleOpenWorkspaceFileFromPalette(file) {
    if (!file?.path) return
    dispatchEditorCommand({ type: 'open-file', path: file.path, name: file.name })
  }

  async function handleCommandPaletteAction(commandId) {
    if (commandId === 'new-chapter') {
      if (activeSection !== 'editor') await selectSection('editor')
      await createChapter()
    } else if (commandId === 'new-file') {
      dispatchEditorCommand({ type: 'new-file' })
    } else if (commandId === 'toggle-chapter-rail') {
      if (activeSection !== 'editor') await selectSection('editor')
      handleToggleChapterRail()
    } else if (commandId === 'toggle-assistant') {
      if (activeSection !== 'editor') await selectSection('editor')
      handleToggleAssistant()
    } else if (commandId === 'toggle-reading-mode') {
      if (activeSection !== 'editor') await selectSection('editor')
      handleToggleReadingMode()
    } else if (commandId === 'toggle-theme') {
      toggleTheme()
    } else if (commandId === 'toggle-indent') {
      updateWritingAids((current) => ({ paragraphIndent: !current.paragraphIndent }))
      setToast(writingAids.paragraphIndent ? '已关闭段首缩进' : '已开启段首缩进 2 字')
    } else if (commandId === 'toggle-paper') {
      const nextTone = writingAids.paperTone === 'warm' ? 'clean' : 'warm'
      updateWritingAids({ paperTone: nextTone })
      setToast(nextTone === 'warm' ? '已切换为暖纸护眼模式' : '已切换为洁净白纸模式')
    } else if (commandId === 'nav-editor') {
      await selectSection('editor')
    } else if (commandId === 'nav-works') {
      await selectSection('works')
    } else if (commandId === 'nav-relations') {
      await selectSection('relations')
    } else if (commandId === 'nav-library') {
      await selectSection('library')
    } else if (commandId === 'nav-stats') {
      await selectSection('stats')
    } else if (commandId === 'export-book') {
      await exportCurrentBook()
    } else if (commandId === 'reveal-workspace') {
      await revealWorkspace()
    } else if (commandId === 'switch-workspace') {
      await switchWorkspace()
    } else if (commandId === 'open-settings') {
      setSettingsCategory('appearance')
    }
  }

  const desktopShell = isDesktopShell()
  const hasActiveWorkspaceSession = Boolean(workspaceInfo && user && !workspaceLoading && !authLoading)
  const showEditorLayoutToggles = Boolean(hasActiveWorkspaceSession && activeSection === 'editor' && currentProject)
  const commandPaletteCommands = useMemo(() => {
    const items = [
      { id: 'new-chapter', title: '新建章节', subtitle: '在当前作品末尾创建新章节', keywords: 'chapter add xinjian', icon: 'plus' },
      { id: 'new-file', title: '新建本地文件', subtitle: '在工作区的大纲/设定/角色目录下创建 Markdown', keywords: 'file markdown md', icon: 'file-plus' },
      { id: 'toggle-chapter-rail', title: chapterRailOpen && !readingMode ? '收起章节与资料栏' : '展开章节与资料栏', subtitle: '切换编辑器左侧目录与文件面板', keywords: 'panel sidebar chapter rail', icon: 'panel-left', active: chapterRailOpen && !readingMode },
      { id: 'toggle-assistant', title: assistantOpen && !readingMode ? `收起${ASSISTANT_NAME} AI 助手` : `展开${ASSISTANT_NAME} AI 助手`, subtitle: '切换右侧 AI 协作面板', keywords: 'ai assistant yeyu panel', icon: 'panel-right', active: assistantOpen && !readingMode },
      { id: 'toggle-reading-mode', title: readingMode ? '退出专注写作模式' : '进入专注写作模式', subtitle: '隐藏双侧栏，全屏沉浸写作', keywords: 'zen focus reading mode', icon: 'focus', active: readingMode },
      { id: 'toggle-paper', title: writingAids.paperTone === 'warm' ? '切换为洁净白纸' : '切换为暖纸护眼模式', subtitle: '温和纸面底色，减轻长时间写作眼疲劳', keywords: 'paper warm eye sepia', icon: 'type', active: writingAids.paperTone === 'warm' },
      { id: 'toggle-indent', title: writingAids.paragraphIndent ? '关闭段落首行缩进' : '开启段落首行缩进 2 字', subtitle: '仅调整写作区显示，不修改磁盘文件', keywords: 'indent paragraph', icon: 'type', active: writingAids.paragraphIndent },
      { id: 'toggle-theme', title: theme === 'dark' ? '切换为日间模式' : '切换为夜间模式', subtitle: '在浅色与深色外观之间切换', keywords: 'dark light theme night', icon: 'theme' },
      { id: 'nav-works', title: '作品信息与章节总览', subtitle: '查看与编辑本书元信息（yemu.json）与全书目录', keywords: 'book info overview works meta', icon: 'book' },
      { id: 'nav-relations', title: '人物关系图', subtitle: '查看角色网络与阵营关系', keywords: 'graph relationship characters', icon: 'network' },
      { id: 'nav-library', title: '素材与灵感库', subtitle: '浏览人物卡、设定与灵感笔记', keywords: 'library ideas notes', icon: 'library' },
      { id: 'nav-stats', title: '写作统计', subtitle: '查看全年写作日历、字数趋势与连更记录', keywords: 'stats analytics words', icon: 'stats' },
      { id: 'export-book', title: '导出全书为 TXT', subtitle: '将全部章节合并导出到本地文本文件', keywords: 'export txt download', icon: 'download' },
      { id: 'open-settings', title: '打开外观与模型设置', subtitle: '配置 API Key、模型连接与编辑器排版', keywords: 'settings model api key', icon: 'settings' },
      { id: 'switch-workspace', title: '切换或新建作品工作区', subtitle: '打开其他本地小说文件夹', shortcut: formatShortcut('o'), keywords: 'workspace folder switch open', icon: 'folder' },
    ]
    if (desktopShell && workspaceInfo?.root) {
      items.splice(items.length - 1, 0, {
        id: 'reveal-workspace',
        title: '在文件管理器中打开工作区',
        subtitle: workspaceInfo.root,
        keywords: 'explorer finder reveal folder disk',
        icon: 'folder-tree',
      })
    }
    return items
  }, [assistantOpen, chapterRailOpen, desktopShell, readingMode, theme, workspaceInfo?.root, writingAids.paperTone, writingAids.paragraphIndent])

  const titlebarNode = desktopShell ? (
    <DesktopTitlebar
      title={workspaceInfo ? (activeProject?.title || workspaceInfo?.meta?.title || '叙事工坊') : '叙事工坊'}
      workspaceRoot={workspaceInfo?.root || ''}
      hasWorkspace={hasActiveWorkspaceSession}
      maximized={windowMaximized}
      showLayoutToggles={showEditorLayoutToggles}
      chapterRailOpen={chapterRailOpen}
      assistantOpen={assistantOpen}
      readingMode={readingMode}
      onOpenWorkspace={() => pickAndOpenWorkspace({ create: false })}
      onNewWorkspace={() => pickAndOpenWorkspace({ create: true })}
      onSwitchWorkspace={switchWorkspace}
      onRevealWorkspace={() => revealWorkspace()}
      onCloseWorkspace={closeWorkspace}
      onSaveDraft={() => saveActiveEditorOrDraft()}
      onToggleSidebar={() => setSidebarCollapsed((collapsed) => !collapsed)}
      onToggleChapterRail={handleToggleChapterRail}
      onToggleReadingMode={handleToggleReadingMode}
      onToggleAssistant={handleToggleAssistant}
      onOpenSearch={() => setSearchOpen((open) => !open)}
      onOpenSettings={() => setSettingsCategory('appearance')}
      onToggleMaximize={handleToggleDesktopMaximize}
    />
  ) : null

  const wrapDesktopFrame = (content) => {
    if (!desktopShell) return content
    return (
      <div className={`desktop-frame is-desktop ${windowMaximized ? 'is-maximized' : ''}`}>
        {titlebarNode}
        <div className="desktop-frame-body">{content}</div>
      </div>
    )
  }

  if (workspaceLoading || authLoading) {
    return wrapDesktopFrame(
      <div className="auth-loading"><div className="brand-mark"><span>叙</span></div><LoaderCircle size={20} className="spin" /><span>正在恢复创作空间</span></div>,
    )
  }

  if (!workspaceInfo) {
    return wrapDesktopFrame(
      <WorkspacePicker
        recent={recentWorkspaces}
        error={workspaceError}
        busy={workspaceBusy}
        canCancel={Boolean(previousWorkspace)}
        isDragging={desktopDragging}
        onOpen={openWorkspaceFolder}
        onCancel={cancelWorkspaceSwitch}
        onRemoveRecent={removeRecentWorkspace}
        onRevealRecent={(targetPath) => void revealWorkspace(targetPath)}
      />,
    )
  }

  if (!user) {
    return wrapDesktopFrame(
      <AuthScreen mode={authMode} error={authError} onModeChange={changeAuthMode} onSubmit={submitAuth} />,
    )
  }

  return wrapDesktopFrame(
    <div className={`app-shell web-surface ${sidebarCollapsed ? 'sidebar-collapsed' : ''}`}>
      <aside className={`sidebar ${showMobileMenu ? 'is-open' : ''}`}>
        <div className="brand-lockup">
          <div className="brand-mark" title={workspaceInfo?.meta?.title || '叙事工坊'}><span>叙</span></div>
          <div className="brand-copy">
            <div className="brand-name" title={workspaceInfo?.root || ''}>{workspaceInfo?.meta?.title || '叙事工坊'}</div>
            <button
              type="button"
              className="brand-subtitle brand-workspace-switch"
              title={workspaceInfo?.root || '切换本地工作区'}
              onClick={switchWorkspace}
            >
              切换工作区
            </button>
          </div>
          <button type="button" className="sidebar-collapse-button" aria-label={sidebarCollapsed ? '展开左侧栏' : '收起左侧栏'} title={sidebarCollapsed ? `展开左侧栏 (${formatShortcut('b')})` : `收起左侧栏 (${formatShortcut('b')})`} onClick={() => setSidebarCollapsed((collapsed) => !collapsed)}>
            {sidebarCollapsed ? <PanelRight size={16} /> : <PanelLeft size={16} />}
          </button>
        </div>

        <div className="sidebar-section-label">创作空间</div>
        <nav className="primary-nav" aria-label="主导航">
          {primaryNavItems.map(({ id, label, icon: Icon }) => (
            <button key={id} className={`nav-item ${activeSection === id ? 'active' : ''}`} aria-label={label} title={sidebarCollapsed ? label : undefined} onClick={() => selectSection(id)}>
              <Icon size={17} strokeWidth={1.8} />
              <span>{label}</span>
              {id === 'library' && ideas.length > 0 && <span className="nav-count">{ideas.length}</span>}
            </button>
          ))}
        </nav>

        {projects.length > 1 && <>
          <div className="sidebar-section-label recent-label">我的书架 · {projects.length}</div>
          <div className="recent-projects project-shelf">
            {projects.map((project) => (
              <button key={project.id} className={`recent-project ${String(currentProject?.id) === String(project.id) ? 'active' : ''}`} onClick={() => openProject(project)}>
                <span className={`mini-cover ${project.cover}`} aria-hidden="true">{project.title.slice(0, 1)}</span>
                <span className="recent-project-name">{project.title}</span>
                {String(currentProject?.id) === String(project.id) && <span className="active-dot" />}
              </button>
            ))}
          </div>
        </>}

        <div className="sidebar-bottom">
          {isDesktopShell() && workspaceInfo?.root && (
            <button className="nav-item" aria-label="在文件管理器中打开" title={sidebarCollapsed ? '在文件管理器中打开' : workspaceInfo.root} onClick={() => void revealWorkspace()}>
              <FolderTree size={17} strokeWidth={1.8} />
              <span>打开文件夹</span>
            </button>
          )}
          <button className="nav-item" aria-label="切换工作区" title={sidebarCollapsed ? `切换工作区 (${formatShortcut('o')})` : undefined} onClick={switchWorkspace}>
            <FolderOpen size={17} strokeWidth={1.8} />
            <span>切换工作区</span>
          </button>
          <button className={`nav-item theme-toggle ${theme}`} aria-label={theme === 'dark' ? '切换为日间模式' : '切换为夜间模式'} title={sidebarCollapsed ? (theme === 'dark' ? '切换为日间模式' : '切换为夜间模式') : undefined} onClick={toggleTheme}>
            <span className="theme-toggle-icon" aria-hidden="true"><Moon className="theme-moon" size={17} strokeWidth={1.8} /><Sun className="theme-sun" size={17} strokeWidth={1.8} /></span>
            <span>{theme === 'dark' ? '日间模式' : '夜间模式'}</span>
          </button>
          <button className="nav-item" aria-label="设置" title={sidebarCollapsed ? '设置' : undefined} onClick={() => setSettingsCategory('appearance')}><Settings2 size={17} strokeWidth={1.8} /><span>设置</span></button>
        </div>
      </aside>

      <main className="main-shell">
        {activeSection !== 'editor' && !desktopShell && <header className="topbar">
          <button className="mobile-menu-button icon-button" aria-label="打开菜单" onClick={() => setShowMobileMenu((open) => !open)} title="打开菜单"><Menu size={20} /></button>
          <div className="breadcrumbs">
            <span>{navItems.find((item) => item.id === activeSection)?.label || '叙事工坊'}</span>
          </div>
          <div className="topbar-actions">
            <button className="search-button" onClick={() => setSearchOpen(true)}><Search size={17} /><span>搜索</span><kbd>{formatShortcut('k')}</kbd></button>
            <button className="primary-button top-new-button" onClick={() => setShowNew(true)}><Plus size={17} />新建作品</button>
          </div>
        </header>}

        <div className="content-wrap">
          {activeSection === 'editor' && currentProject && <Editor project={currentProject} projects={projects} workspaceRoot={workspaceInfo?.root || ''} workspaceRevision={workspaceRevision} skills={skillCatalog} chapters={chapters} activeChapter={activeChapter} ideas={ideas} onDeleteIdea={deleteIdea} foreshadows={foreshadows} storyMemories={storyMemories.filter((memory) => memory.projectId === currentProject.id)} onUpdateStoryMemory={updateStoryMemory} onDeleteStoryMemory={deleteStoryMemory} onConfirmStoryMemories={confirmStoryMemories} onCreateForeshadow={createForeshadow} onUpdateForeshadow={updateForeshadow} onDeleteForeshadow={deleteForeshadow} draft={draft} onDraftChange={updateDraft} draftStatus={draftStatus} draftLoading={draftLoading} wordCount={wordCount} historySnapshots={historySnapshots} historyLoading={historyLoading} onCreateHistory={createHistorySnapshot} lastAiRestore={lastAiRestore} onAiApplied={(snapshot) => setLastAiRestore(snapshot)} onAiRestored={() => setLastAiRestore(null)} onArtifactsApplied={refreshGeneratedArtifacts} onNotify={notify} onSave={saveDraft} onRegisterSaveHandler={(handler) => { editorSaveOverrideRef.current = handler }} onEditProject={() => setEditProjectTarget(currentProject)} onRevealPath={revealWorkspace} onReview={reviewChapter} reviewLoading={reviewLoading} reviewPlatform={reviewPlatform} onPlatformChange={setReviewPlatform} onDeslop={deslopChapter} deslopLoading={deslopLoading} onNewChapter={createChapter} onSplitChapter={splitChapter} onSelectChapter={selectChapter} onRenameChapter={renameChapter} onUpdateChapterState={updateChapterState} onDeleteChapter={deleteChapter} onOpenProject={openProject} onOpenSkill={openSkillRunner} onOpenSettings={() => setSettingsCategory('model')} preferences={editorPreferences} onPreferencesChange={updateEditorPreferences} writingAids={writingAids} onWritingAidsChange={updateWritingAids} chapterRailOpen={chapterRailOpen} onToggleChapterRail={handleToggleChapterRail} assistantOpen={assistantOpen} onAssistantOpenChange={setAssistantOpen} readingMode={readingMode} onReadingModeChange={setReadingMode} pendingCommand={pendingEditorCommand} onPendingCommandHandled={() => setPendingEditorCommand(null)} onExportBook={exportCurrentBook} exportingBook={exportingBook} applyRequest={editorApplyRequest} onApplyRequestHandled={() => setEditorApplyRequest(null)} />}
          {activeSection === 'editor' && !currentProject && <div className="page inner-page workspace-empty"><div className="empty-state"><div className="empty-state-icon"><BookOpen size={28} /></div><h2>还没有作品</h2><p>新建或导入作品后，工作台会直接显示正文和助手。</p><div className="empty-state-actions"><button className="primary-button" onClick={() => setShowNew(true)}><BookPlus size={17} />新建作品</button><button className="secondary-button" onClick={() => setImportProjectOpen(true)}><Download size={16} />导入文稿</button></div></div></div>}
          {activeSection === 'works' && (workspaceInfo && currentProject ? (
            <BookOverview
              project={currentProject}
              workspaceRoot={workspaceInfo.root}
              chapters={chapters}
              ideasCount={ideas.length}
              foreshadowsCount={foreshadows.filter((item) => item.projectId === currentProject.id).length}
              memoriesCount={storyMemories.filter((item) => item.projectId === currentProject.id && item.status !== 'archived').length}
              exportingBook={exportingBook}
              onContinueWriting={() => void selectSection('editor')}
              onSelectChapter={(chapter) => { void selectChapter(chapter); void selectSection('editor') }}
              onNewChapter={() => { void createChapter(); void selectSection('editor') }}
              onSaveProject={(updates) => editProject(currentProject, updates)}
              onImport={() => setImportProjectOpen(true)}
              onExportBook={() => void exportCurrentBook()}
              onRevealWorkspace={() => void revealWorkspace()}
              onSwitchWorkspace={() => void switchWorkspace()}
            />
          ) : (
            <Works projects={projects} onOpen={openProject} onNew={() => setShowNew(true)} onEdit={(p) => setEditProjectTarget(p)} onDelete={deleteProject} onImport={() => setImportProjectOpen(true)} />
          ))}
          {activeSection === 'relations' && <RelationshipGraphPage projects={projects} onNotify={notify} onCreateProject={() => setShowNew(true)} />}
          {activeSection === 'library' && <LibraryView ideas={ideas} onCreate={createIdea} onEditIdea={editIdea} onDeleteIdea={deleteIdea} projects={projects} />}
          {activeSection === 'stats' && <WritingStats stats={dashboard} projects={projects} />}
          {activeSection === 'profile' && <ProfileCenter user={user} stats={dashboard} projects={projects} onNavigate={selectSection} onOpenSettings={() => setSettingsCategory('model')} onOpenProject={openProject} />}
        </div>
      </main>

      <div className="mobile-nav">
        {primaryNavItems.map(({ id, label, icon: Icon }) => (
          <button key={id} className={activeSection === id ? 'active' : ''} onClick={() => selectSection(id)}><Icon size={18} /><span>{label}</span></button>
        ))}
      </div>

      {showNew && <NewProjectModal onClose={() => setShowNew(false)} onCreate={createProject} />}
      {importProjectOpen && <ImportProjectModal loading={importProjectLoading} onClose={() => !importProjectLoading && setImportProjectOpen(false)} onImport={importProject} />}
      {reviewOpen && reviewReport && <ReviewReport report={reviewReport} onClose={() => setReviewOpen(false)} />}
      {runnerOpen && runnerSkill && <SkillRunnerModal skill={runnerSkill} skills={skillCatalog} loading={runnerLoading} result={runnerResult} onClose={() => setRunnerOpen(false)} onRun={runSkill} draft={draft} initialMessage={runnerCommand} context={runnerContext} canApplyToDraft={activeSection === 'editor' && Boolean(currentProject?.id && activeChapterId != null)} onApplyOutput={applySkillOutput} smartCreateMode={runnerContext?.purpose === 'smart-create'} onUseSmartResult={(result) => { const proposal = parseSmartProposal(result); if (!proposal) { setToast('AI 结果缺少书名、题材、主线或章节大纲，请重新生成'); return } setSmartProposal(proposal); setRunnerOpen(false) }} />}
      {smartProposal && <SmartCreateModal proposal={smartProposal} loading={smartCreateLoading} onClose={() => !smartCreateLoading && setSmartProposal(null)} onCreate={createSmartProject} />}
      {settingsCategory && (
        <SettingsModal
          initialCategory={settingsCategory}
          preferences={editorPreferences}
          preferencesSaved={preferencesSaved}
          onPreferencesChange={updateEditorPreferences}
          writingAids={writingAids}
          onWritingAidsChange={updateWritingAids}
          workspaceRoot={workspaceInfo?.root || ''}
          projectTitle={currentProject?.title || workspaceInfo?.meta?.title || ''}
          onRevealWorkspace={() => void revealWorkspace()}
          onSwitchWorkspace={() => { setSettingsCategory(null); void switchWorkspace() }}
          onClose={() => setSettingsCategory(null)}
          onNotify={notify}
        />
      )}
      {searchOpen && (
        <SearchModal
          workspaceRoot={workspaceInfo?.root || ''}
          commands={commandPaletteCommands}
          chapters={chapters}
          ideas={ideas}
          onClose={() => setSearchOpen(false)}
          onRunCommand={(commandId) => void handleCommandPaletteAction(commandId)}
          onSelectChapter={selectChapter}
          onOpenWorkspaceFile={handleOpenWorkspaceFileFromPalette}
          onNavigate={selectSection}
        />
      )}
      {editProjectTarget && <EditProjectModal project={editProjectTarget} onClose={() => setEditProjectTarget(null)} onSave={(updates) => { editProject(editProjectTarget, updates); setEditProjectTarget(null) }} />}
      {toast && <div className={`toast ${toastKind(toast)}`} role="status" aria-live="polite">{toastKind(toast) === 'loading' ? <LoaderCircle size={16} className="spin" /> : toastKind(toast) === 'error' ? <Info size={16} /> : <Check size={16} />}{toast}</div>}
      {desktopDragging && <DesktopDropOverlay />}
    </div>,
  )
}

function composerTriggerAt(value, cursor) {
  const text = String(value || '')
  const position = Number.isFinite(cursor) ? cursor : text.length
  const before = text.slice(0, position)
  const lineStart = before.lastIndexOf('\n') + 1
  const line = before.slice(lineStart)
  if (/^\/[^\s]*$/.test(line)) {
    return { type: 'command', query: line.slice(1).toLowerCase(), start: lineStart, end: position }
  }
  const mention = before.match(/(?:^|\s)@([^\s@]*)$/)
  if (mention) {
    const start = before.lastIndexOf('@')
    return { type: 'file', query: mention[1].toLowerCase(), start, end: position }
  }
  return null
}

function writingLevel(words) {
  const value = Number(words || 0)
  if (!value) return 0
  if (value < 500) return 1
  if (value < 1500) return 2
  if (value < 3000) return 3
  return 4
}

function WritingCalendar({ days = [] }) {
  const calendarDays = days.length ? days : Array.from({ length: 365 }, (_, index) => {
    const date = new Date()
    date.setHours(0, 0, 0, 0)
    date.setDate(date.getDate() - (364 - index))
    return { date: `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`, words: 0 }
  })
  const firstDate = new Date(`${calendarDays[0].date}T00:00:00`)
  const leadingDays = (firstDate.getDay() + 6) % 7
  const calendarCells = [...Array.from({ length: leadingDays }, () => null), ...calendarDays]
  const months = []
  for (const day of calendarDays) {
    const key = day.date.slice(0, 7)
    if (months.at(-1)?.key !== key) months.push({ key, label: `${Number(key.slice(5, 7))}月` })
  }

  return <div className="writing-calendar">
    <div className="calendar-months">{months.map((month) => <span key={month.key}>{month.label}</span>)}</div>
    <div className="calendar-body">
      <div className="calendar-weekdays" aria-hidden="true"><span>一</span><span /><span>三</span><span /><span>五</span><span /><span>日</span></div>
      <div className="calendar-grid" role="img" aria-label="过去一年每日写作字数日历">
        {calendarCells.map((day, index) => day
          ? <span key={day.date} className={`calendar-cell level-${writingLevel(day.words)}`} title={`${day.date} · ${formatNumber(day.words)} 字`} aria-label={`${day.date}，写作 ${formatNumber(day.words)} 字`} />
          : <span key={`blank-${index}`} className="calendar-cell blank" aria-hidden="true" />)}
      </div>
    </div>
    <div className="calendar-legend"><span>少</span>{[0, 1, 2, 3, 4].map((level) => <i key={level} className={`calendar-cell level-${level}`} />)}<span>多</span></div>
  </div>
}

function WritingStats({ stats, projects }) {
  const rankedProjects = [...projects].sort((left, right) => Number(String(right.words || '0').replaceAll(',', '')) - Number(String(left.words || '0').replaceAll(',', ''))).slice(0, 5)
  const metricCards = [
    { label: '累计字数', value: formatNumber(stats?.totalWords), suffix: '字', icon: FileText, tone: 'coral' },
    { label: '本月写作', value: formatNumber(stats?.monthWords), suffix: '字', icon: CalendarDays, tone: 'teal' },
    { label: '今日新增', value: formatNumber(stats?.todayWords), suffix: '字', icon: PenLine, tone: 'purple' },
    { label: '作品数量', value: formatNumber(stats?.projectCount), suffix: '部', icon: BookOpen, tone: 'yellow' },
    { label: '章节总数', value: formatNumber(stats?.chapterCount), suffix: '章', icon: List, tone: 'blue' },
    { label: '写作日均', value: formatNumber(stats?.averageWordsPerWritingDay), suffix: '字', icon: BarChart3, tone: 'green' },
  ]

  return <div className="page inner-page analytics-page">
    <div className="page-heading analytics-heading">
      <div><span className="section-overline">WRITING INSIGHTS</span><h1>写作统计</h1><p>每一次保存都算数。这里记录你的创作节奏，而不只是最终字数。</p></div>
      <div className="analytics-period"><CalendarDays size={16} /><span>过去 365 天</span></div>
    </div>

    <section className="writing-calendar-card">
      <div className="calendar-summary">
        <div className="writing-days-total"><small>累计写作</small><div><strong>{formatNumber(stats?.totalWritingDays)}</strong><span>天</span></div><p>{stats?.firstWritingDate ? `从 ${stats.firstWritingDate.replaceAll('-', '.')} 开始记录` : '从今天开始留下第一格'}</p></div>
        <div className="streak-summary">
          <div><span className="streak-icon current"><Flame size={18} /></span><p><small>当前连续</small><strong>{formatNumber(stats?.currentStreak)} 天</strong></p></div>
          <div><span className="streak-icon best"><Trophy size={18} /></span><p><small>最长连续</small><strong>{formatNumber(stats?.longestStreak)} 天</strong></p></div>
        </div>
      </div>
      <WritingCalendar days={stats?.calendar || []} />
    </section>

    <section className="analytics-metrics" aria-label="写作指标">
      {metricCards.map(({ label, value, suffix, icon: Icon, tone }) => <article className="analytics-metric-card" key={label}>
        <span className={`metric-icon ${tone}`}><Icon size={17} /></span>
        <small>{label}</small>
        <div><strong>{value}</strong><span>{suffix}</span></div>
      </article>)}
    </section>

    <div className="analytics-detail-grid">
      <WritingPulse stats={stats} />
      <section className="project-ranking">
        <div className="section-heading compact"><div><span className="section-overline">作品贡献</span><h2>字数分布</h2></div><span className="tiny-meta">{projects.length} 部作品</span></div>
        <div className="ranking-list">
          {rankedProjects.length ? rankedProjects.map((project, index) => {
            const words = Number(String(project.words || '0').replaceAll(',', ''))
            const share = stats?.totalWords ? Math.round((words / stats.totalWords) * 100) : 0
            return <div className="ranking-item" key={project.id}>
              <span className="ranking-index">{String(index + 1).padStart(2, '0')}</span>
              <span className={`mini-cover ${project.cover}`}>{project.title.slice(0, 1)}</span>
              <div><strong>{project.title}</strong><span><i style={{ width: `${share}%` }} /></span></div>
              <p><strong>{formatNumber(words)}</strong><small>字</small></p>
            </div>
          }) : <div className="ranking-empty"><BookOpen size={21} /><p>创建第一部作品后，这里会显示字数贡献。</p></div>}
        </div>
      </section>
    </div>
  </div>
}

function ProfileCenter({ user, stats, projects, onNavigate, onOpenSettings, onOpenProject }) {
  const joinedAt = user?.createdAt ? new Date(user.createdAt) : null
  const joinedDays = joinedAt && !Number.isNaN(joinedAt.getTime()) ? Math.max(1, Math.floor((Date.now() - joinedAt.getTime()) / 86_400_000) + 1) : 1
  const recentProjects = [...projects].sort((left, right) => new Date(right.updatedAt || 0) - new Date(left.updatedAt || 0)).slice(0, 3)
  const milestones = [
    { label: '第一部作品', description: '建立属于自己的故事世界', earned: Number(stats?.projectCount || 0) >= 1, icon: BookPlus },
    { label: '万字作者', description: '累计完成 10,000 字', earned: Number(stats?.totalWords || 0) >= 10000, icon: PenLine },
    { label: '七日执笔', description: '累计写作达到 7 天', earned: Number(stats?.totalWritingDays || 0) >= 7, icon: Flame },
    { label: '完成一本', description: '至少有一部作品已完结', earned: Number(stats?.completedProjects || 0) >= 1, icon: Trophy },
  ]

  return <div className="page inner-page profile-page">
    <section className="profile-hero">
      <div className="profile-avatar-large">{user?.name?.slice(0, 1) || '作'}</div>
      <div className="profile-hero-copy"><span className="section-overline">AUTHOR PROFILE</span><h1>{user?.name || '创作者'}</h1><p>{user?.email}</p><div><span><Clock3 size={13} />加入创作空间第 {formatNumber(joinedDays)} 天</span><span><PenLine size={13} />累计写作 {formatNumber(stats?.totalWritingDays)} 天</span></div></div>
      <button className="secondary-button profile-settings-button" onClick={onOpenSettings}><Settings2 size={16} />模型与 API 设置</button>
    </section>

    <section className="profile-overview-grid">
      <article><small>累计创作</small><div><strong>{formatNumber(stats?.totalWords)}</strong><span>字</span></div><p>所有作品正文总和</p></article>
      <article><small>作品空间</small><div><strong>{formatNumber(stats?.projectCount)}</strong><span>部</span></div><p>{formatNumber(stats?.chapterCount)} 个章节</p></article>
      <article><small>连续写作</small><div><strong>{formatNumber(stats?.currentStreak)}</strong><span>天</span></div><p>历史最佳 {formatNumber(stats?.longestStreak)} 天</p></article>
      <article><small>本月进度</small><div><strong>{formatNumber(stats?.monthWords)}</strong><span>字</span></div><p>今天新增 {formatNumber(stats?.todayWords)} 字</p></article>
    </section>

    <div className="profile-content-grid">
      <section className="profile-panel">
        <div className="section-heading compact"><div><span className="section-overline">创作成就</span><h2>里程碑</h2></div><span className="tiny-meta">{milestones.filter((item) => item.earned).length} / {milestones.length} 已获得</span></div>
        <div className="milestone-grid">
          {milestones.map(({ label, description, earned, icon: Icon }) => <div className={`milestone-card ${earned ? 'earned' : ''}`} key={label}><span><Icon size={18} /></span><div><strong>{label}</strong><small>{description}</small></div>{earned && <Check size={14} />}</div>)}
        </div>
      </section>

      <section className="profile-panel account-panel">
        <div className="section-heading compact"><div><span className="section-overline">账号信息</span><h2>个人资料</h2></div></div>
        <dl><div><dt>创作者名称</dt><dd>{user?.name || '—'}</dd></div><div><dt>登录邮箱</dt><dd>{user?.email || '—'}</dd></div><div><dt>加入时间</dt><dd>{joinedAt && !Number.isNaN(joinedAt.getTime()) ? joinedAt.toLocaleDateString('zh-CN') : '—'}</dd></div></dl>
        <button className="text-button" onClick={() => onNavigate('stats')}><BarChart3 size={15} />查看完整写作统计<ChevronRight size={15} /></button>
      </section>
    </div>

    <section className="profile-panel profile-recent-projects">
      <div className="section-heading compact"><div><span className="section-overline">最近创作</span><h2>继续你的故事</h2></div><button className="text-button" onClick={() => onNavigate('works')}>管理全部作品 <ArrowUpRight size={15} /></button></div>
      <div className="profile-project-list">
        {recentProjects.length ? recentProjects.map((project) => <button key={project.id} onClick={() => onOpenProject(project)}><span className={`row-cover ${project.cover}`}>{project.title.slice(0, 1)}</span><span><strong>{project.title}</strong><small>{project.genre} · {project.chapters || 0} 章 · {project.words || 0} 字</small></span><em>{project.progress || 0}%</em><ChevronRight size={16} /></button>) : <div className="ranking-empty"><BookOpen size={21} /><p>还没有作品，去工作台开始第一本书。</p></div>}
      </div>
    </section>
  </div>
}

function AuthScreen({ mode, error, onModeChange, onSubmit }) {
  const [submitting, setSubmitting] = useState(false)
  const [localError, setLocalError] = useState('')
  const [notice, setNotice] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [sendingVerificationCode, setSendingVerificationCode] = useState(false)
  const [verificationCooldown, setVerificationCooldown] = useState(0)
  const [quoteIndex, setQuoteIndex] = useState(0)
  const emailInputRef = useRef(null)
  const isRegister = mode === 'register'
  const isLogin = mode === 'login'
  const isForgot = mode === 'forgot'
  const isReset = mode === 'reset'
  const quote = authQuotes[quoteIndex]
  const heading = isRegister
    ? { overline: '创建创作空间', title: '写下第一行。', description: '建立账号后，作品会隔离保存在你的空间中。' }
    : isForgot
      ? { overline: '找回创作空间', title: '重拾你的故事。', description: '输入注册邮箱，我们会发送一封密码重置邮件。' }
      : isReset
        ? { overline: '设置新密码', title: '重新打开故事。', description: '新密码设置成功后，其他设备上的旧登录会话会全部失效。' }
        : { overline: '欢迎回来', title: '继续你的故事。', description: '登录后回到上次停笔的位置。' }

  useEffect(() => {
    const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches
    if (reduceMotion) return undefined
    const timer = window.setInterval(() => setQuoteIndex((current) => (current + 1) % authQuotes.length), 6200)
    return () => window.clearInterval(timer)
  }, [])

  useEffect(() => {
    if (verificationCooldown <= 0) return undefined
    const timer = window.setTimeout(() => setVerificationCooldown((seconds) => Math.max(0, seconds - 1)), 1000)
    return () => window.clearTimeout(timer)
  }, [verificationCooldown])

  function changeMode(nextMode) {
    setLocalError('')
    setNotice('')
    setShowPassword(false)
    setShowConfirmPassword(false)
    setVerificationCooldown(0)
    onModeChange(nextMode)
  }

  async function requestVerificationCode() {
    const emailInput = emailInputRef.current
    const email = emailInput?.value.trim() || ''
    setLocalError('')
    setNotice('')
    if (!email || !emailInput?.checkValidity()) {
      setLocalError('请先输入正确的邮箱地址')
      emailInput?.focus()
      return
    }
    setSendingVerificationCode(true)
    try {
      const response = await api.requestRegistrationCode(email)
      setNotice(response.message)
      setVerificationCooldown(Number(response.retryAfterSeconds) || 60)
    } catch (requestError) {
      setLocalError(requestError.message)
    } finally {
      setSendingVerificationCode(false)
    }
  }

  async function submit(event) {
    event.preventDefault()
    setLocalError('')
    setNotice('')
    const form = new FormData(event.currentTarget)
    const password = String(form.get('password') || '')
    if ((isRegister || isReset) && password !== String(form.get('confirmPassword') || '')) {
      setLocalError('两次输入的密码不一致')
      return
    }
    setSubmitting(true)
    const response = await onSubmit({
      name: String(form.get('name') || ''),
      email: String(form.get('email') || ''),
      password,
      verificationCode: String(form.get('verificationCode') || ''),
    })
    if (response?.message) setNotice(response.message)
    setSubmitting(false)
  }

  const submitLabel = submitting
    ? '请稍候'
    : isRegister
      ? '创建账号'
      : isForgot
        ? '发送重置邮件'
        : isReset
          ? '保存新密码'
          : '进入工作台'

  return (
    <main className="auth-page">
      <section className="auth-brand-panel">
        <div className="auth-brand">
          <div className="brand-mark"><span>叙</span></div>
          <div><div className="brand-name">叙事工坊</div><div className="brand-subtitle">STORY STUDIO</div></div>
        </div>
        <div className="auth-quote" aria-live="polite">
          <span className="section-overline">今日摘句 · {quote.title}</span>
          <div className="auth-quote-slide" key={`${quoteIndex}-${quote.title}`}>
            <blockquote>{quote.text}</blockquote>
            <div className="auth-quote-meta"><span>{quote.chapter}</span><span>{quote.title}</span></div>
          </div>
        </div>
        <div className="auth-progress-art" aria-hidden="true">
          {authQuotes.map((item, index) => <span className={index === quoteIndex ? 'active' : ''} key={item.title} />)}
        </div>
        <p className="auth-copyright">叙事工坊 · 你的故事只属于你</p>
      </section>

      <section className="auth-form-panel">
        <div className="auth-form-wrap">
          <div className="auth-mode" aria-label="认证方式">
            <button type="button" className={isLogin ? 'active' : ''} onClick={() => changeMode('login')}>登录</button>
            <button type="button" className={isRegister ? 'active' : ''} onClick={() => changeMode('register')}>注册</button>
          </div>
          <div className="auth-heading">
            <span className="section-overline">{heading.overline}</span>
            <h1>{heading.title}</h1>
            <p>{heading.description}</p>
          </div>
          <form className="auth-form" onSubmit={submit}>
            {isRegister && <label><span>昵称</span><div className="auth-input"><UserRound size={16} /><input name="name" autoComplete="name" placeholder="你的创作者昵称" required maxLength="40" /></div></label>}
            {!isReset && <label><span>邮箱</span><div className="auth-input"><Mail size={16} /><input ref={isRegister ? emailInputRef : null} name="email" type="email" autoComplete="email" placeholder="name@example.com" required maxLength="160" /></div></label>}
            {isRegister && (
              <label>
                <span>邮箱验证码</span>
                <div className="auth-input auth-verification-input">
                  <ShieldCheck size={16} />
                  <input name="verificationCode" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" placeholder="6 位验证码" required maxLength="6" />
                  <button className="auth-code-button" type="button" disabled={sendingVerificationCode || verificationCooldown > 0} onClick={requestVerificationCode}>
                    {sendingVerificationCode ? '发送中' : verificationCooldown > 0 ? `${verificationCooldown}s` : '获取验证码'}
                  </button>
                </div>
              </label>
            )}
            {!isForgot && (
              <label>
                <span className="auth-label-row"><span>{isReset ? '新密码' : '密码'}</span>{isLogin && <button type="button" onClick={() => changeMode('forgot')}>忘记密码？</button>}</span>
                <div className="auth-input">
                  <LockKeyhole size={16} />
                  <input name="password" type={showPassword ? 'text' : 'password'} autoComplete={isLogin ? 'current-password' : 'new-password'} placeholder="至少 8 个字符" required minLength="8" maxLength="128" />
                  <button className="auth-password-toggle" type="button" aria-label={showPassword ? '隐藏密码' : '显示密码'} aria-pressed={showPassword} onClick={() => setShowPassword((visible) => !visible)}>
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </label>
            )}
            {(isRegister || isReset) && (
              <label>
                <span>确认密码</span>
                <div className="auth-input">
                  <LockKeyhole size={16} />
                  <input name="confirmPassword" type={showConfirmPassword ? 'text' : 'password'} autoComplete="new-password" placeholder="再次输入密码" required minLength="8" maxLength="128" />
                  <button className="auth-password-toggle" type="button" aria-label={showConfirmPassword ? '隐藏确认密码' : '显示确认密码'} aria-pressed={showConfirmPassword} onClick={() => setShowConfirmPassword((visible) => !visible)}>
                    {showConfirmPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </label>
            )}
            {(localError || error) && <div className="auth-error" role="alert">{localError || error}</div>}
            {notice && <div className="auth-notice" role="status">{notice}</div>}
            <button className="auth-submit" disabled={submitting} type="submit">{submitting ? <LoaderCircle size={17} className="spin" /> : <ArrowUpRight size={17} />}{submitLabel}</button>
            {(isForgot || isReset) && <button className="auth-back-button" type="button" onClick={() => changeMode('login')}><ArrowLeft size={14} />返回登录</button>}
          </form>
          <p className="auth-security"><LockKeyhole size={13} />{isForgot || isReset ? '重置链接仅可使用一次，并会在短时间后过期。' : '密码经过加盐哈希处理，登录会话可随时退出。'}</p>
          <p className="auth-source"><a href={SOURCE_REPOSITORY_URL} target="_blank" rel="noreferrer"><Code2 size={12} />源代码 · MIT</a></p>
        </div>
      </section>
    </main>
  )
}

function Overview({ projects, stats, onOpen, onNew, onNavigate }) {
  const active = projects.find((project) => project.isActive) || projects[0]
  const today = new Date()
  const weekday = ['日', '一', '二', '三', '四', '五', '六'][today.getDay()]
  const dateLabel = `${today.getFullYear()} 年 ${today.getMonth() + 1} 月 ${today.getDate()} 日 · 星期${weekday}`
  const greeting = today.getHours() < 6 ? '夜深了，注意休息' : today.getHours() < 12 ? '早上好' : today.getHours() < 18 ? '下午好' : '晚上好'
  return (
    <div className="page overview-page">
      <section className="welcome-row">
        <div>
          <div className="eyebrow"><span className="eyebrow-line" />{dateLabel}</div>
          <h1>{projects.length ? `${greeting}，继续写下去。` : `${greeting}，从第一本书开始。`}</h1>
          <p className="welcome-copy">{projects.length ? '回到正在推进的故事，或者先和夜雨理清下一步。' : '和夜雨聊聊你的想法，或手动建立第一部作品。'}</p>
        </div>
        <div className="welcome-actions">
          {active ? <><button className="secondary-button" onClick={() => onNavigate('editor')}><PenLine size={16} />进入工作台</button><button className="primary-button" onClick={() => onOpen(active)}><PenLine size={17} />继续写作</button></> : <><button className="secondary-button" onClick={onNew}><BookPlus size={16} />手动新建</button><button className="primary-button" onClick={() => onNavigate('editor')}><PenLine size={17} />进入工作台</button></>}
        </div>
      </section>

      {!active ? (
        <section className="empty-state hero-empty">
          <div className="empty-state-icon"><BookOpen size={28} /></div>
          <h2>开始你的第一本书</h2>
          <p>告诉{ASSISTANT_NAME}你想写什么，它会选择合适的 Skill 并只追问真正影响下一步的信息。</p>
          <div className="empty-state-actions"><button className="primary-button" onClick={() => onNavigate('editor')}><PenLine size={17} />进入工作台</button><button className="secondary-button" onClick={onNew}><BookPlus size={16} />手动新建</button></div>
        </section>
      ) : (
        <>
          <section className="focus-section overview-focus-section">
            <div className="section-heading"><div><span className="section-overline">正在进行</span><h2>当前作品</h2></div><button className="text-button" onClick={() => onNavigate('works')}>查看全部 <ArrowUpRight size={15} /></button></div>
            <div className="focus-project">
              <div className={`large-cover ${active.cover}`}><span>{active.title}</span><i>STORY<br />NO. 01</i></div>
              <div className="focus-copy">
                <div className="tag-row"><span className="status-tag"><span className="status-pulse" />{active.status}</span><span className="muted-tag">{active.type} · {active.genre}</span></div>
                <h3>{active.title}</h3><p>{active.tone}</p>
                <div className="progress-line"><span style={{ width: `${active.progress}%` }} /></div>
                <div className="focus-metrics"><span><strong>{active.progress}%</strong> 完成度</span><span><strong>{active.words}</strong> 字</span><span>更新于 {formatRelativeTime(active.updatedAt, active.updated)}</span></div>
                <button className="dark-button" onClick={() => onOpen(active)}>继续写作 <ArrowUpRight size={16} /></button>
              </div>
              <div className="focus-side-note"><span className="note-label">下一章提示</span><p>继续推进当前章节的情节。</p><button className="icon-button small" aria-label="打开章节提示" onClick={() => onOpen(active)} title="打开章节提示"><ChevronRight size={16} /></button></div>
            </div>
          </section>

          <section className="dashboard-summary dashboard-stat-strip" aria-label="创作数据概览">
            <div className="summary-card"><span className="summary-icon coral"><FileText size={16} /></span><div><small>累计字数</small><strong>{formatNumber(stats?.totalWords)}</strong></div></div>
            <div className="summary-card"><span className="summary-icon teal"><PenLine size={16} /></span><div><small>今日新增</small><strong>{formatNumber(stats?.todayWords)}</strong></div></div>
            <div className="summary-card"><span className="summary-icon yellow"><BookOpen size={16} /></span><div><small>章节总数</small><strong>{formatNumber(stats?.chapterCount)}</strong></div></div>
            <div className="summary-card"><span className="summary-icon purple"><Clock3 size={16} /></span><div><small>本周活跃</small><strong>{formatNumber(stats?.activeDays)} 天</strong></div></div>
          </section>

          <section className="dashboard-grid overview-pulse-grid">
            <WritingPulse stats={stats} />
            <section className="overview-secondary-links" aria-label="工作区入口">
              <div className="section-heading compact"><div><span className="section-overline">工作区</span><h2>需要时再打开</h2></div></div>
              <div className="overview-link-list">
                <button onClick={() => onNavigate('library')}><span className="quick-action-icon teal"><Library size={16} /></span><span><strong>素材库</strong><small>人物、设定与灵感</small></span><ChevronRight size={15} /></button>
              </div>
            </section>
          </section>

          <section className="recent-section"><div className="section-heading compact"><div><span className="section-overline">作品空间</span><h2>最近的作品</h2></div><button className="text-button" onClick={() => onNavigate('works')}>管理作品 <ArrowUpRight size={15} /></button></div><div className="project-grid">{projects.map((project) => <ProjectCard key={project.id} project={project} onOpen={onOpen} />)}</div></section>
        </>
      )}
    </div>
  )
}

function WritingPulse({ stats }) {
  const daily = stats?.daily?.length ? stats.daily : Array.from({ length: 7 }, (_, index) => ({ date: `empty-${index}`, words: 0 }))
  const maxWords = Math.max(...daily.map((item) => Number(item.words) || 0), 1)
  const growth = stats?.growthPercent
  const firstDate = /^\d{4}-\d{2}-\d{2}$/.test(daily[0]?.date || '') ? new Date(`${daily[0].date}T00:00:00`) : null
  const lastDate = /^\d{4}-\d{2}-\d{2}$/.test(daily.at(-1)?.date || '') ? new Date(`${daily.at(-1).date}T00:00:00`) : null
  return <div className="pulse-panel"><div className="section-heading compact"><div><span className="section-overline">本周写作</span><h2>{stats?.weekWords ? '保持住这个节奏' : '从今天开始积累'}</h2></div><span className="tiny-meta">活跃 {stats?.activeDays || 0} 天</span></div><div className="pulse-number"><strong>{formatNumber(stats?.weekWords)}</strong><span>字</span>{growth != null && <em className={growth < 0 ? 'negative' : ''}><ArrowUpRight size={13} />{growth > 0 ? '+' : ''}{growth}%</em>}</div><div className="bar-chart" aria-label="近七天写作字数图表">{daily.map((item, index) => <span key={item.date} style={{ height: `${Math.max(6, Math.round((Number(item.words || 0) / maxWords) * 100))}%` }} className={index === daily.length - 1 ? 'today' : ''} title={`${item.date} · ${formatNumber(item.words)} 字`} />)}</div><div className="chart-labels"><span>{firstDate ? `${firstDate.getMonth() + 1}/${firstDate.getDate()}` : '7 天前'}</span><span>今天</span><span>{lastDate ? `${lastDate.getMonth() + 1}/${lastDate.getDate()}` : '今天'}</span></div></div>
}

function ProjectCard({ project, onOpen }) {
  return <button className="project-card" onClick={() => onOpen(project)}><div className={`card-cover ${project.cover}`}><span>{project.title.slice(0, 1)}</span></div><div className="card-content"><div className="card-topline"><span>{project.type}</span><MoreHorizontal size={15} /></div><h3>{project.title}</h3><p>{project.genre}</p><div className="card-footer"><span>{project.words} 字</span><span>{project.progress}%</span></div><div className="mini-progress"><span style={{ width: `${project.progress}%` }} /></div></div></button>
}

function agentRunEffectiveStatus(run) {
  return buildAgentTurnView(run).effectiveStatus
}

function agentRunNotificationKey(run) {
  const view = buildAgentTurnView(run)
  const status = view.effectiveStatus
  if (status !== 'needs_input') return `${run.id}:${status}`
  const prompt = view.choicePrompt
  const questionKey = `${view.completedInputItems.length}:`
    + (prompt?.questions?.map((question) => `${question.id}:${question.question}`).join('|')
    || prompt?.question
    || 'question')
  return `${run.id}:${status}:${questionKey}`
}

function AgentComposerMenu({ title, description, options, value, loading, onSelect }) {
  function moveFocus(event) {
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return
    event.preventDefault()
    const buttons = [...event.currentTarget.querySelectorAll('[role="option"]:not(:disabled)')]
    if (!buttons.length) return
    const currentIndex = buttons.indexOf(document.activeElement)
    const nextIndex = event.key === 'Home'
      ? 0
      : event.key === 'End'
        ? buttons.length - 1
        : event.key === 'ArrowDown'
          ? (currentIndex + 1 + buttons.length) % buttons.length
          : (currentIndex - 1 + buttons.length) % buttons.length
    buttons[nextIndex]?.focus()
  }

  return <div className="agent-control-popover" role="listbox" aria-label={title} onKeyDown={moveFocus}>
    <div className="agent-control-popover-heading">
      <div><strong>{title}</strong><small>{description}</small></div>
      {loading && <LoaderCircle size={14} className="spin" />}
    </div>
    <div className="agent-control-option-list">
      {options.map((option, index) => {
        const selected = option.value === value
        return <button
          type="button"
          role="option"
          aria-selected={selected}
          autoFocus={selected || (!value && index === 0)}
          className={`agent-control-option ${selected ? 'selected' : ''}`}
          key={option.value || 'default'}
          onClick={() => onSelect(option.value)}
        >
          <span className="agent-control-option-mark">{selected && <Check size={12} />}</span>
          <span className="agent-control-option-copy"><strong>{option.label}</strong><small>{option.description}</small></span>
          {option.badge && <em>{option.badge}</em>}
        </button>
      })}
      {!loading && options.length <= 1 && <div className="agent-control-empty"><Bot size={15} /><span>暂未读取到其他模型，请先在设置中测试连接。</span></div>}
    </div>
  </div>
}

function agentThreadTime(value) {
  const timestamp = new Date(value || 0).getTime()
  if (!Number.isFinite(timestamp)) return ''
  const delta = Math.max(0, Date.now() - timestamp)
  if (delta < 60_000) return '刚刚'
  if (delta < 3_600_000) return `${Math.floor(delta / 60_000)} 分钟前`
  if (delta < 86_400_000) return `${Math.floor(delta / 3_600_000)} 小时前`
  if (delta < 604_800_000) return `${Math.floor(delta / 86_400_000)} 天前`
  return new Intl.DateTimeFormat('zh-CN', { month: 'numeric', day: 'numeric' }).format(new Date(timestamp))
}

function AgentThreadHistory({ threads, chapters, currentThreadId, loading, switchingDisabled, onBack, onOpen, onRename, onFavorite, onArchive }) {
  const [query, setQuery] = useState('')
  const [editingId, setEditingId] = useState(null)
  const [editingTitle, setEditingTitle] = useState('')
  const chapterMap = useMemo(() => new Map(chapters.map((chapter) => [String(chapter.id), chapter.title])), [chapters])
  const visibleThreads = useMemo(() => {
    const normalized = query.trim().toLowerCase()
    return threads.filter((thread) => !normalized
      || `${thread.title} ${thread.latestMessage} ${chapterMap.get(String(thread.chapterId)) || ''}`.toLowerCase().includes(normalized))
  }, [chapterMap, query, threads])

  async function submitRename(event, thread) {
    event.preventDefault()
    const title = editingTitle.trim()
    if (title && title !== thread.title) await onRename(thread, title)
    setEditingId(null)
    setEditingTitle('')
  }

  return <div className="agent-history-view">
    <div className="agent-history-toolbar">
      <button type="button" className="icon-button small" onClick={onBack} aria-label="返回当前会话" title="返回当前会话"><ArrowLeft size={15} /></button>
      <div><strong>会话历史</strong><small>{threads.length} 个会话</small></div>
    </div>
    <label className="agent-history-search">
      <Search size={14} />
      <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="搜索标题、消息或章节" aria-label="搜索会话" />
      {query && <button type="button" onClick={() => setQuery('')} aria-label="清空搜索"><X size={12} /></button>}
    </label>
    <div className="agent-history-list">
      {loading && <div className="agent-history-empty"><LoaderCircle size={18} className="spin" /><span>正在读取会话</span></div>}
      {!loading && visibleThreads.map((thread) => {
        const isCurrent = thread.id === currentThreadId
        const isArchived = thread.status === 'archived'
        const isRunning = thread.turns?.some((turn) => ['queued', 'running', 'inProgress', 'waiting_input'].includes(turn.task?.status || turn.status))
        return <article className={`agent-history-item ${isCurrent ? 'current' : ''}`} key={thread.id}>
          <div className="agent-history-item-main">
            {editingId === thread.id ? <form onSubmit={(event) => submitRename(event, thread)}>
              <input autoFocus value={editingTitle} maxLength={120} onChange={(event) => setEditingTitle(event.target.value)} onBlur={() => setEditingId(null)} aria-label="会话标题" />
            </form> : <button type="button" disabled={switchingDisabled || isCurrent} onClick={() => onOpen(thread)}>
              <span>{thread.title || '新会话'}</span>
              <small>{thread.latestMessage || '还没有消息'}</small>
            </button>}
            <div className="agent-history-meta">
              <span>{chapterMap.get(String(thread.chapterId)) || `第 ${thread.chapterId} 章`}</span>
              <span>{thread.turnCount || 0} 轮</span>
              <span>{agentThreadTime(thread.updatedAt)}</span>
              {isRunning && <em>运行中</em>}
              {isCurrent && <em>当前</em>}
              {isArchived && <em>已归档</em>}
            </div>
          </div>
          <div className="agent-history-actions">
            <button type="button" className={thread.isFavorited ? 'active' : ''} onClick={() => onFavorite(thread, !thread.isFavorited)} aria-label={thread.isFavorited ? '取消收藏' : '收藏会话'} title={thread.isFavorited ? '取消收藏' : '收藏会话'}><Star size={13} fill={thread.isFavorited ? 'currentColor' : 'none'} /></button>
            <button type="button" onClick={() => { setEditingId(thread.id); setEditingTitle(thread.title || '') }} aria-label="重命名会话" title="重命名"><Type size={13} /></button>
            <button type="button" disabled={isCurrent || isRunning || isArchived} onClick={() => onArchive(thread)} aria-label="归档会话" title="归档"><Archive size={13} /></button>
          </div>
        </article>
      })}
      {!loading && !visibleThreads.length && <div className="agent-history-empty"><History size={20} /><span>{query ? '没有匹配的会话' : '还没有历史会话'}</span></div>}
    </div>
  </div>
}

function RelationshipGraphPage({ projects, onNotify, onCreateProject }) {
  const [selectedProjectId, setSelectedProjectId] = useState(projects[0]?.id || '')
  const [graph, setGraph] = useState({ nodes: [], edges: [] })
  const [loading, setLoading] = useState(false)
  const [reloadVersion, setReloadVersion] = useState(0)
  const [searchQuery, setSearchQuery] = useState('')
  const [activeRelation, setActiveRelation] = useState('all')
  const [selectedNodeId, setSelectedNodeId] = useState('')
  const [zoom, setZoom] = useState(1)

  useEffect(() => {
    if (!projects.length) {
      setSelectedProjectId('')
      setGraph({ nodes: [], edges: [] })
      return
    }
    if (!selectedProjectId || !projects.some((project) => project.id === selectedProjectId)) {
      setGraph({ nodes: [], edges: [] })
      setSelectedProjectId(projects[0].id)
    }
  }, [projects, selectedProjectId])

  useEffect(() => {
    if (!selectedProjectId) return
    let cancelled = false
    setLoading(true)
    api.getProjectRelationships(selectedProjectId)
      .then((response) => {
        if (!cancelled) setGraph(response.relationships || { nodes: [], edges: [] })
      })
      .catch((error) => {
        if (!cancelled) {
          setGraph({ nodes: [], edges: [] })
          onNotify(error.message || '人物关系图读取失败')
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => { cancelled = true }
  }, [selectedProjectId, reloadVersion])

  useEffect(() => {
    setSearchQuery('')
    setActiveRelation('all')
    setSelectedNodeId('')
    setZoom(1)
  }, [selectedProjectId])

  const nodes = graph?.nodes || []
  const edges = graph?.edges || []
  const positionedNodes = useMemo(() => buildRelationshipLayout(nodes, edges), [nodes, edges])
  const nodeById = useMemo(() => new Map(positionedNodes.map((node) => [node.id, node])), [positionedNodes])
  const relationKindById = useMemo(() => new Map(RELATIONSHIP_KINDS.map((kind) => [kind.id, kind])), [])
  const edgeRecords = useMemo(() => edges.map((edge, index) => {
    const source = nodeById.get(edge?.source)
    const target = nodeById.get(edge?.target)
    if (!source || !target) return null
    const kind = relationshipKind(edge)
    return {
      edge,
      index,
      source,
      target,
      kind,
      curve: relationshipEdgeCurve(source, target, edge, index),
    }
  }).filter(Boolean), [edges, nodeById])
  const relationCounts = useMemo(() => Object.fromEntries(RELATIONSHIP_KINDS.map((kind) => [
    kind.id,
    edgeRecords.filter((record) => record.kind === kind.id).length,
  ])), [edgeRecords])
  const selectedNode = nodeById.get(selectedNodeId) || null
  const selectedConnections = useMemo(() => {
    if (!selectedNodeId) return []
    return edgeRecords
      .filter((record) => record.edge.source === selectedNodeId || record.edge.target === selectedNodeId)
      .map((record) => ({
        ...record,
        otherNode: record.edge.source === selectedNodeId ? record.target : record.source,
      }))
      .filter((record) => record.otherNode)
      .sort((first, second) => String(first.otherNode.name).localeCompare(String(second.otherNode.name), 'zh-CN'))
  }, [edgeRecords, selectedNodeId])
  const focusedNodeIds = useMemo(() => {
    if (!selectedNodeId) return null
    return new Set([selectedNodeId, ...selectedConnections.map((connection) => connection.otherNode.id)])
  }, [selectedConnections, selectedNodeId])
  const filteredNodeIds = useMemo(() => {
    if (activeRelation === 'all') return null
    const ids = new Set()
    edgeRecords.forEach((record) => {
      if (record.kind !== activeRelation) return
      ids.add(record.edge.source)
      ids.add(record.edge.target)
    })
    return ids
  }, [activeRelation, edgeRecords])
  const normalizedQuery = searchQuery.trim().toLocaleLowerCase('zh-CN')
  const matchingNodeIds = useMemo(() => {
    if (!normalizedQuery) return null
    return new Set(positionedNodes
      .filter((node) => (String(node.name) + ' ' + String(node.role || '')).toLocaleLowerCase('zh-CN').includes(normalizedQuery))
      .map((node) => node.id))
  }, [normalizedQuery, positionedNodes])
  const coreNode = useMemo(() => [...positionedNodes].sort((first, second) => second.degree - first.degree)[0] || null, [positionedNodes])
  const relationVariety = RELATIONSHIP_KINDS.filter((kind) => relationCounts[kind.id] > 0).length
  const possibleEdges = Math.max(1, (nodes.length * (nodes.length - 1)) / 2)
  const relationshipDensity = Math.min(100, Math.round((edgeRecords.length / possibleEdges) * 100))
  const selectedKinds = new Set(selectedConnections.map((connection) => connection.kind))
  const graphWidth = 920
  const graphHeight = 620
  const zoomedWidth = graphWidth / zoom
  const zoomedHeight = graphHeight / zoom
  const viewBox = [
    (graphWidth - zoomedWidth) / 2,
    (graphHeight - zoomedHeight) / 2,
    zoomedWidth,
    zoomedHeight,
  ].join(' ')
  const selectedProject = projects.find((project) => project.id === selectedProjectId)
  const searchResultCount = matchingNodeIds?.size || 0

  function selectProject(projectId) {
    setGraph({ nodes: [], edges: [] })
    setSelectedProjectId(projectId)
  }

  function selectFirstSearchResult(event) {
    if (event.key !== 'Enter' || !matchingNodeIds?.size) return
    const match = positionedNodes.find((node) => matchingNodeIds.has(node.id))
    if (match) setSelectedNodeId(match.id)
  }

  return <div className="page relationship-page">
    <div className="page-heading relationship-page-heading">
      <div className="relationship-heading-copy">
        <span className="section-overline">STORY RELATIONSHIP</span>
        <h1>人物关系图</h1>
        <p>从全局看清人物阵营、情感牵引与冲突脉络，点击角色即可追踪他的关系链。</p>
      </div>
      {projects.length > 0 && <div className="relationship-project-picker">
        <span>当前作品</span>
        <label>
          <BookOpen size={15} />
          <select value={selectedProjectId} onChange={(event) => selectProject(event.target.value)} aria-label="选择作品">
            {projects.map((project) => <option key={project.id} value={project.id}>{project.title}</option>)}
          </select>
          <ChevronDown size={14} />
        </label>
      </div>}
    </div>

    {!projects.length && <section className="relationship-empty-shell">
      <div className="relationship-empty-visual" aria-hidden="true">
        <span className="relationship-empty-node main">主角</span>
        <span className="relationship-empty-node ally">同伴</span>
        <span className="relationship-empty-node rival">对手</span>
        <i className="line-one" />
        <i className="line-two" />
      </div>
      <div className="empty-state">
        <div className="empty-state-icon"><Network size={28} /></div>
        <h2>先创建一部作品</h2>
        <p>有了作品和人物设定后，夜雨会在创作过程中持续整理关系网络。</p>
        <button type="button" className="primary-button" onClick={onCreateProject}><BookPlus size={17} />新建作品</button>
      </div>
    </section>}

    {projects.length > 0 && <>
      {!loading && positionedNodes.length > 0 && <div className="relationship-overview-strip" aria-label="关系图概览">
        <article><span><UsersRound size={16} /></span><div><strong>{positionedNodes.length}</strong><small>登场角色</small></div></article>
        <article><span><Network size={16} /></span><div><strong>{edgeRecords.length}</strong><small>人物关系</small></div></article>
        <article><span><Zap size={16} /></span><div><strong>{relationVariety}</strong><small>关系类型</small></div></article>
        <article className="relationship-core-stat"><span>{relationshipGraphText(coreNode?.name, 1) || '—'}</span><div><strong>{coreNode?.name || '暂无'}</strong><small>网络核心 · {coreNode?.degree || 0} 条连接</small></div></article>
      </div>}

      <section className="relationship-explorer" aria-label={(selectedProject?.title || '当前作品') + '人物关系'}>
        <header className="relationship-explorer-toolbar">
          <div className="relationship-network-title">
            <span className="relationship-live-dot" />
            <div><strong>关系网络</strong><small>{graph.updatedAt ? '更新于 ' + formatRelativeTime(graph.updatedAt) : '由夜雨随创作进度自动维护'}</small></div>
          </div>
          {positionedNodes.length > 0 && <div className="relationship-toolbar-actions">
            <label className="relationship-search">
              <Search size={14} />
              <input
                value={searchQuery}
                onChange={(event) => { setSearchQuery(event.target.value); setSelectedNodeId('') }}
                onKeyDown={selectFirstSearchResult}
                placeholder="查找人物或身份"
                aria-label="查找人物或身份"
              />
              {normalizedQuery && <span>{searchResultCount}</span>}
              {searchQuery && <button type="button" onClick={() => setSearchQuery('')} aria-label="清除搜索"><X size={12} /></button>}
            </label>
            <div className="relationship-zoom-controls" aria-label="视图缩放">
              <button type="button" onClick={() => setZoom((current) => Math.max(0.7, Number((current - 0.15).toFixed(2))))} disabled={zoom <= 0.7} aria-label="缩小">−</button>
              <span>{Math.round(zoom * 100)}%</span>
              <button type="button" onClick={() => setZoom((current) => Math.min(1.6, Number((current + 0.15).toFixed(2))))} disabled={zoom >= 1.6} aria-label="放大"><Plus size={12} /></button>
              <button type="button" onClick={() => setZoom(1)} disabled={zoom === 1} aria-label="重置缩放"><Maximize2 size={12} /></button>
            </div>
          </div>}
          <button type="button" className="relationship-refresh-button" onClick={() => setReloadVersion((current) => current + 1)} disabled={loading}>
            <Redo2 size={14} className={loading ? 'spin' : ''} />
            <span>刷新</span>
          </button>
        </header>

        {loading && <div className="relationship-loading relationship-loading-panel"><LoaderCircle size={22} className="spin" /><span>正在梳理人物关系…</span></div>}

        {!loading && !positionedNodes.length && <div className="relationship-empty-data">
          <div className="relationship-empty-orbit" aria-hidden="true"><Network size={32} /><i /><i /><i /></div>
          <span className="section-overline">RELATIONSHIP DATA</span>
          <h2>这部作品还没有关系数据</h2>
          <p>在工作台告诉夜雨“分析当前作品的人物关系并更新关系图”，人物与连线就会出现在这里。</p>
          <div><span>01</span>建立人物设定<i /><span>02</span>让夜雨分析关系<i /><span>03</span>随正文自动更新</div>
        </div>}

        {!loading && positionedNodes.length > 0 && <>
          <div className="relationship-filterbar">
            <div className="relationship-relation-filters" role="group" aria-label="筛选关系类型">
              <button type="button" className={activeRelation === 'all' ? 'active' : ''} onClick={() => setActiveRelation('all')}>
                全部 <span>{edgeRecords.length}</span>
              </button>
              {RELATIONSHIP_KINDS.map((kind) => <button
                type="button"
                key={kind.id}
                className={(activeRelation === kind.id ? 'active ' : '') + 'relation-' + kind.id}
                onClick={() => setActiveRelation(kind.id)}
              >
                <i />{kind.label}<span>{relationCounts[kind.id] || 0}</span>
              </button>)}
            </div>
            <small><MousePointer2 size={12} />选择人物，查看他的完整关系链</small>
          </div>

          <div className="relationship-explorer-main">
            <div className="relationship-canvas-wrap">
              <div className="relationship-canvas-meta">
                <span>关系密度 <strong>{relationshipDensity}%</strong></span>
                {normalizedQuery && <span>匹配 <strong>{searchResultCount}</strong> 人</span>}
              </div>
              <svg className="relationship-graph" viewBox={viewBox} role="img" aria-label="可交互人物关系图">
                <g className="relationship-edges">
                  {edgeRecords.map((record) => {
                    const label = relationshipGraphText(record.edge.label || record.edge.kind, 12)
                    const labelWidth = Math.min(138, Math.max(38, Array.from(label).reduce((width, character) => width + ((character.codePointAt(0) || 0) > 255 ? 11 : 6), 12)))
                    const isFilteredOut = activeRelation !== 'all' && record.kind !== activeRelation
                    const isSelectedConnection = selectedNodeId && (record.edge.source === selectedNodeId || record.edge.target === selectedNodeId)
                    const missesSearch = matchingNodeIds && !matchingNodeIds.has(record.edge.source) && !matchingNodeIds.has(record.edge.target)
                    const isMuted = (selectedNodeId && !isSelectedConnection) || missesSearch
                    const edgeClassName = [
                      'relationship-edge-group',
                      'relation-' + record.kind,
                      isFilteredOut ? 'is-hidden' : '',
                      isSelectedConnection ? 'is-active' : '',
                      isMuted ? 'is-muted' : '',
                    ].filter(Boolean).join(' ')
                    return <g key={record.edge.source + '-' + record.edge.target + '-' + record.index} className={edgeClassName}>
                      <path d={record.curve.path} className="relationship-edge-hitarea" />
                      <path d={record.curve.path} className="relationship-edge" />
                      {label && <g className="relationship-edge-label-wrap" transform={'translate(' + record.curve.labelX + ' ' + record.curve.labelY + ')'}>
                        <rect x={-labelWidth / 2} y="-11" width={labelWidth} height="22" rx="11" className="relationship-edge-label-bg" />
                        <text y="3.5" className="relationship-edge-label" textAnchor="middle">{label}</text>
                      </g>}
                    </g>
                  })}
                </g>
                <g className="relationship-nodes">
                  {positionedNodes.map((node) => {
                    const isSelected = node.id === selectedNodeId
                    const isMuted = (focusedNodeIds && !focusedNodeIds.has(node.id))
                      || (filteredNodeIds && !filteredNodeIds.has(node.id))
                      || (matchingNodeIds && !matchingNodeIds.has(node.id))
                    const nodeClassName = [
                      'relationship-node',
                      'role-' + node.roleKind,
                      isSelected ? 'is-selected' : '',
                      isMuted ? 'is-muted' : '',
                    ].filter(Boolean).join(' ')
                    return <g
                      key={node.id}
                      className={nodeClassName}
                      transform={'translate(' + node.x + ' ' + node.y + ')'}
                      role="button"
                      tabIndex="0"
                      aria-label={(node.name || node.id) + (node.role ? '，' + node.role : '') + '，' + node.degree + ' 条关系'}
                      onClick={() => setSelectedNodeId(isSelected ? '' : node.id)}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter' || event.key === ' ') {
                          event.preventDefault()
                          setSelectedNodeId(isSelected ? '' : node.id)
                        }
                      }}
                    >
                      <title>{node.name}{node.role ? ' · ' + node.role : ''}</title>
                      <rect className="relationship-node-halo" x="-65" y="-34" width="130" height="68" rx="18" />
                      <rect className="relationship-node-card" x="-59" y="-28" width="118" height="56" rx="14" />
                      <circle className="relationship-node-avatar" cx="-35" cy="0" r="16" />
                      <text className="relationship-node-initial" x="-35" y="4" textAnchor="middle">{relationshipGraphText(node.name, 1) || '?'}</text>
                      <text className="relationship-node-name" x="-10" y="-3">{relationshipGraphText(node.name, 6)}</text>
                      <text className="relationship-node-role" x="-10" y="14">{relationshipGraphText(node.role || '身份未标注', 8)}</text>
                      {node.degree > 0 && <g className="relationship-node-degree">
                        <circle cx="53" cy="-23" r="9" />
                        <text x="53" y="-20" textAnchor="middle">{node.degree}</text>
                      </g>}
                    </g>
                  })}
                </g>
              </svg>
              <div className="relationship-canvas-legend" aria-label="人物类型图例">
                <span className="role-lead"><i />核心人物</span>
                <span className="role-support"><i />主要配角</span>
                <span className="role-antagonist"><i />对立人物</span>
                <span className="role-neutral"><i />其他角色</span>
              </div>
            </div>

            <aside className={'relationship-detail-panel ' + (selectedNode ? 'has-selection' : '')}>
              {selectedNode ? <>
                <div className="relationship-detail-heading">
                  <span className={'relationship-detail-avatar role-' + selectedNode.roleKind}>{relationshipGraphText(selectedNode.name, 1)}</span>
                  <div><small>已选择人物</small><h2>{selectedNode.name}</h2><p>{selectedNode.role || '身份暂未标注'}</p></div>
                  <button type="button" onClick={() => setSelectedNodeId('')} aria-label="关闭人物详情"><X size={15} /></button>
                </div>
                <div className="relationship-detail-metrics">
                  <div><strong>{selectedConnections.length}</strong><span>直接关系</span></div>
                  <div><strong>{selectedKinds.size}</strong><span>关系类型</span></div>
                </div>
                <div className="relationship-connection-heading"><strong>关系链</strong><span>{selectedConnections.length}</span></div>
                <div className="relationship-connection-list">
                  {selectedConnections.map((connection) => {
                    const kind = relationKindById.get(connection.kind)
                    return <button
                      type="button"
                      key={connection.edge.source + '-' + connection.edge.target + '-' + connection.index}
                      className={'relation-' + connection.kind}
                      onClick={() => setSelectedNodeId(connection.otherNode.id)}
                    >
                      <i />
                      <span><strong>{connection.otherNode.name}</strong><small>{connection.edge.label || kind?.label || '人物关系'}</small></span>
                      <em>{relationshipGraphText(connection.otherNode.role || '角色', 8)}</em>
                      <ChevronRight size={14} />
                    </button>
                  })}
                  {!selectedConnections.length && <p className="relationship-no-connections">暂时没有与其他人物建立直接关系。</p>}
                </div>
              </> : <>
                <div className="relationship-overview-heading">
                  <span className="section-overline">NETWORK OVERVIEW</span>
                  <h2>关系概览</h2>
                  <p>选择画布中的人物，查看与他直接相关的角色和关系。</p>
                </div>
                {coreNode && <button type="button" className="relationship-core-person" onClick={() => setSelectedNodeId(coreNode.id)}>
                  <span>{relationshipGraphText(coreNode.name, 1)}</span>
                  <div><small>当前网络核心</small><strong>{coreNode.name}</strong><em>{coreNode.role || '角色'} · {coreNode.degree} 条关系</em></div>
                  <ChevronRight size={15} />
                </button>}
                <div className="relationship-distribution">
                  <div className="relationship-connection-heading"><strong>关系构成</strong><span>{edgeRecords.length}</span></div>
                  {RELATIONSHIP_KINDS.map((kind) => {
                    const count = relationCounts[kind.id] || 0
                    const percentage = edgeRecords.length ? Math.round((count / edgeRecords.length) * 100) : 0
                    return <button type="button" key={kind.id} className={'relation-' + kind.id} onClick={() => setActiveRelation(kind.id)}>
                      <span><i />{kind.label}<em>{count}</em></span>
                      <b><i style={{ width: percentage + '%' }} /></b>
                    </button>
                  })}
                </div>
                <div className="relationship-panel-tip"><Info size={14} /><span>关系图会在夜雨识别到结盟、决裂或情感变化后自动更新。</span></div>
              </>}
            </aside>
          </div>
        </>}
      </section>
    </>}
  </div>
}
function WorkspaceFileTree({
  nodes = [],
  depth = 0,
  expandedDirs,
  activeFilePath,
  activeChapterId,
  workspaceRoot,
  onToggleDir,
  onOpenFile,
  onRevealNode,
  onDeleteFile,
}) {
  const desktop = isDesktopShell()
  return nodes.map((node) => {
    if (node.type === 'directory') {
      const expanded = expandedDirs.has(node.path)
      const fileCount = countTreeFiles(node.children)
      return (
        <div key={node.path} className="ws-tree-branch">
          <div className="ws-tree-dir-row">
            <button
              type="button"
              className={`ws-tree-dir ${expanded ? 'expanded' : ''}`}
              style={{ paddingLeft: `${10 + depth * 14}px` }}
              onClick={() => onToggleDir(node.path)}
              aria-expanded={expanded}
            >
              {expanded ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
              {expanded ? <FolderOpen size={14} className="ws-tree-folder-icon" /> : <Folder size={14} className="ws-tree-folder-icon" />}
              <span className="ws-tree-label">{node.name}</span>
              <span className="ws-tree-count">{fileCount}</span>
            </button>
            {desktop && workspaceRoot && (
              <button
                type="button"
                className="ws-tree-action"
                aria-label={`在文件管理器中打开 ${node.name}`}
                title="在文件管理器中打开"
                onClick={() => onRevealNode(node)}
              >
                <FolderTree size={12} />
              </button>
            )}
          </div>
          {expanded && (
            node.children?.length ? (
              <WorkspaceFileTree
                nodes={node.children}
                depth={depth + 1}
                expandedDirs={expandedDirs}
                activeFilePath={activeFilePath}
                activeChapterId={activeChapterId}
                workspaceRoot={workspaceRoot}
                onToggleDir={onToggleDir}
                onOpenFile={onOpenFile}
                onRevealNode={onRevealNode}
                onDeleteFile={onDeleteFile}
              />
            ) : (
              <div className="ws-tree-empty-dir" style={{ paddingLeft: `${28 + depth * 14}px` }}>空文件夹</div>
            )
          )}
        </div>
      )
    }

    const isMeta = isReadOnlyWorkspaceFile(node.path)
    const isChapter = node.chapterNumber != null
    const isActive = activeFilePath
      ? activeFilePath === node.path
      : (isChapter && Number(node.chapterNumber) === Number(activeChapterId))
    const isCodeLike = /\.(json|ya?ml|toml|csv)$/i.test(node.name)
    return (
      <div key={node.path} className={`ws-tree-file-row ${isActive ? 'active' : ''}`}>
        <button
          type="button"
          className="ws-tree-file-open"
          style={{ paddingLeft: `${14 + depth * 14}px` }}
          title={node.path}
          onClick={() => onOpenFile(node)}
        >
          {isCodeLike ? <FileCode2 size={14} className="ws-tree-file-icon" /> : <FileText size={14} className="ws-tree-file-icon" />}
          <span className="ws-tree-label">{node.name}</span>
          {isChapter && <em className="ws-tree-badge">第{node.chapterNumber}章</em>}
          {isMeta && <em className="ws-tree-badge">配置</em>}
        </button>
        <div className="ws-tree-row-actions">
          {desktop && workspaceRoot && (
            <button
              type="button"
              className="ws-tree-action"
              aria-label={`定位 ${node.name}`}
              title="在文件管理器中定位"
              onClick={() => onRevealNode(node)}
            >
              <FolderTree size={12} />
            </button>
          )}
          {!isMeta && !isChapter && (
            <button
              type="button"
              className="ws-tree-action danger"
              aria-label={`删除 ${node.name}`}
              title="删除本地文件"
              onClick={() => onDeleteFile(node)}
            >
              <Trash2 size={12} />
            </button>
          )}
        </div>
      </div>
    )
  })
}

function Editor({ project, projects = [], workspaceRoot = '', workspaceRevision = 0, skills = [], chapters, activeChapter, ideas, onDeleteIdea, foreshadows = [], storyMemories = [], onUpdateStoryMemory, onDeleteStoryMemory, onConfirmStoryMemories, onCreateForeshadow, onUpdateForeshadow, onDeleteForeshadow, draft, onDraftChange, draftStatus, draftLoading, wordCount, historySnapshots = [], historyLoading = false, onCreateHistory, lastAiRestore = null, onAiApplied, onAiRestored, onArtifactsApplied, onNotify, onSave, onRegisterSaveHandler, onEditProject, onRevealPath, onReview, reviewLoading, reviewPlatform, onPlatformChange, onDeslop, deslopLoading, onNewChapter, onSplitChapter, onSelectChapter, onRenameChapter, onUpdateChapterState, onDeleteChapter, onOpenProject, onOpenSkill, onOpenSettings, preferences, onPreferencesChange, writingAids = null, onWritingAidsChange, chapterRailOpen = true, onToggleChapterRail, assistantOpen: controlledAssistantOpen, onAssistantOpenChange, readingMode: controlledReadingMode, onReadingModeChange, pendingCommand = null, onPendingCommandHandled, onExportBook, exportingBook: controlledExportingBook = false, applyRequest, onApplyRequestHandled }) {
  const [menuOpenId, setMenuOpenId] = useState(null)
  const [renameTarget, setRenameTarget] = useState(null)
  const [renameValue, setRenameValue] = useState('')
  const [inlineTitleEditing, setInlineTitleEditing] = useState(false)
  const [inlineTitleDraft, setInlineTitleDraft] = useState('')
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [ideaPickerOpen, setIdeaPickerOpen] = useState(false)
  const [materialViewing, setMaterialViewing] = useState(null)
  const [fileDeleteTarget, setFileDeleteTarget] = useState(null)
  const [fileDeleteLoading, setFileDeleteLoading] = useState(false)
  const [foreshadowOpen, setForeshadowOpen] = useState(false)
  const [foreshadowTarget, setForeshadowTarget] = useState(null)
  const [railTab, setRailTab] = useState('目录')
  const [searchOpen, setSearchOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [localReadingMode, setLocalReadingMode] = useState(false)
  const [localAssistantOpen, setLocalAssistantOpen] = useState(() => (
    typeof window === 'undefined' || !window.matchMedia('(max-width: 760px)').matches
  ))
  const readingMode = typeof controlledReadingMode === 'boolean' ? controlledReadingMode : localReadingMode
  const setReadingMode = onReadingModeChange || setLocalReadingMode
  const assistantOpen = typeof controlledAssistantOpen === 'boolean' ? controlledAssistantOpen : localAssistantOpen
  const setAssistantOpen = onAssistantOpenChange || setLocalAssistantOpen
  const [mobileRailOpen, setMobileRailOpen] = useState(false)
  const [chapterOrder, setChapterOrder] = useState('asc')
  const [unfinishedOnly, setUnfinishedOnly] = useState(false)
  const [clearOpen, setClearOpen] = useState(false)
  const [historyOpen, setHistoryOpen] = useState(false)
  const [frequencyOpen, setFrequencyOpen] = useState(false)
  const [splitOpen, setSplitOpen] = useState(false)
  const [splitPosition, setSplitPosition] = useState(0)
  const [splitTitle, setSplitTitle] = useState('')
  const [splitLoading, setSplitLoading] = useState(false)
  const [memoryReviewOpen, setMemoryReviewOpen] = useState(false)
  const [memoryCandidates, setMemoryCandidates] = useState([])
  const [memoryLoading, setMemoryLoading] = useState(false)
  const [memoryEditing, setMemoryEditing] = useState(null)
  const [localExportingBook, setLocalExportingBook] = useState(false)
  const exportingBook = onExportBook ? controlledExportingBook : localExportingBook
  const [assistantInput, setAssistantInput] = useState('')
  const [assistantMessages, setAssistantMessages] = useState([])
  const [assistantThread, setAssistantThread] = useState(null)
  const [assistantHistoryOpen, setAssistantHistoryOpen] = useState(false)
  const [assistantHistory, setAssistantHistory] = useState([])
  const [assistantHistoryLoading, setAssistantHistoryLoading] = useState(false)
  const [assistantContextStatus, setAssistantContextStatus] = useState(null)
  const workspaceWidths = preferences.panelWidths
  const editorFontSize = preferences.fontSize
  const editorLineHeight = preferences.lineHeight
  function setWorkspaceWidths(update) {
    onPreferencesChange((current) => ({ panelWidths: update(current.panelWidths) }))
  }
  const [assistantLoading, setAssistantLoading] = useState(false)
  const [assistantRunning, setAssistantRunning] = useState(false)
  const [assistantElapsedMs, setAssistantElapsedMs] = useState(0)
  const [assistantAttachments, setAssistantAttachments] = useState([])
  const [assistantSuggestion, setAssistantSuggestion] = useState(null)
  const [assistantSuggestionIndex, setAssistantSuggestionIndex] = useState(0)
  const [assistantAttachmentLoading, setAssistantAttachmentLoading] = useState(false)
  const [openChapterIds, setOpenChapterIds] = useState([])
  const [styleMenuOpen, setStyleMenuOpen] = useState(false)
  const [moreToolsOpen, setMoreToolsOpen] = useState(false)
  const [editorBold, setEditorBold] = useState(false)
  const [editorItalic, setEditorItalic] = useState(false)
  const [speaking, setSpeaking] = useState(false)
  const [agentModel, setAgentModel] = useState('')
  const [agentHasApiKey, setAgentHasApiKey] = useState(true)
  const [agentModels, setAgentModels] = useState([])
  const [agentModelsLoading, setAgentModelsLoading] = useState(false)
  const [agentReasoningEffort, setAgentReasoningEffort] = useState('')
  const [agentModelCapabilities, setAgentModelCapabilities] = useState(null)
  const [agentModelCapabilitiesById, setAgentModelCapabilitiesById] = useState({})
  const [agentContextWindow, setAgentContextWindow] = useState(100000)
  const [agentCompaction, setAgentCompaction] = useState({ enabled: true, strategy: 'context-full', thresholdPercent: -1, thresholdTokens: -1, reserveTokens: null, keepRecentTokens: 20000 })
  const [agentSettingSaving, setAgentSettingSaving] = useState(false)
  const [workspaceTree, setWorkspaceTree] = useState([])
  const [workspaceTreeLoading, setWorkspaceTreeLoading] = useState(false)
  const [expandedDirs, setExpandedDirs] = useState(() => new Set(['正文', '大纲', '设定', '追踪', '参考资料']))
  const [activeWorkspaceFile, setActiveWorkspaceFile] = useState(null)
  const [newFileModalOpen, setNewFileModalOpen] = useState(false)
  const [newFileFolder, setNewFileFolder] = useState('设定')
  const [newFileName, setNewFileName] = useState('')
  const [newFileError, setNewFileError] = useState('')
  const [newFileSaving, setNewFileSaving] = useState(false)
  const [diskFileDeleteTarget, setDiskFileDeleteTarget] = useState(null)
  const [diskFileDeleteLoading, setDiskFileDeleteLoading] = useState(false)
  const activeWorkspaceFileRef = useRef(null)
  activeWorkspaceFileRef.current = activeWorkspaceFile
  
  const agentMode = 'build'
  const [agentPickerOpen, setAgentPickerOpen] = useState(null)
  const [, setHistoryVersion] = useState(0)
  const historyRef = useRef({ past: [], future: [] })
  const historyTimerRef = useRef(null)
  const historyPendingRef = useRef(null)
  const textareaRef = useRef(null)
  const assistantAbortRef = useRef(null)
  const assistantClockStartedAtRef = useRef(null)
  const assistantTaskIdRef = useRef(null)
  const assistantTurnIdRef = useRef(null)
  const assistantStreamRef = useRef(null)
  const assistantInputRef = useRef(null)
  const assistantFileInputRef = useRef(null)
  const requestedAssistantThreadRef = useRef(null)
  const artifactSyncRef = useRef(new Set())
  const autoAppliedRunsRef = useRef(new Set())
  const assistantNotificationRef = useRef({ ready: false, seen: new Set() })
  const agentControlsRef = useRef(null)
  const styleMenuRef = useRef(null)
  const moreToolsRef = useRef(null)
  const inlineTitleInputRef = useRef(null)
  const editorLayoutRef = useRef(null)
  const workspaceResizeRef = useRef(null)
  const displayChapter = activeChapter || chapters.at(-1) || { id: 1, title: '第一章', words: '0' }
  const visibleChapters = useMemo(() => [...chapters]
    .filter((chapter) => !unfinishedOnly || chapter.state !== 'done' || String(chapter.id) === String(displayChapter.id))
    .sort((left, right) => chapterOrder === 'asc' ? Number(left.id) - Number(right.id) : Number(right.id) - Number(left.id)), [chapterOrder, chapters, displayChapter.id, unfinishedOnly])
  const statusText = {
    saved: '已自动保存',
    dirty: '有未保存更改',
    saving: '正在自动保存',
    error: '保存失败，点击重试',
  }[draftStatus] || '已自动保存'

  useEffect(() => {
    if (!assistantRunning) return undefined
    const updateElapsed = () => {
      const startedAt = assistantClockStartedAtRef.current
      if (typeof startedAt === 'number') setAssistantElapsedMs(performance.now() - startedAt)
    }
    updateElapsed()
    const timer = window.setInterval(updateElapsed, 1_000)
    return () => window.clearInterval(timer)
  }, [assistantRunning])

  useEffect(() => {
    let mounted = true
    const applyAgentSettings = (settings) => {
      if (!mounted) return
      const profiles = Array.isArray(settings?.modelProfiles) ? settings.modelProfiles : []
      const activeProfile = profiles.find((profile) => profile?.id === settings?.activeModelProfileId)
      const hasKey = Boolean(settings?.apiKeyMask || activeProfile?.apiKeyMask)
      setAgentHasApiKey(hasKey)
      setAgentModel(settings?.model || '')
      setAgentReasoningEffort(settings?.reasoningEffort || '')
      setAgentModelCapabilities(settings?.modelCapabilities || null)
      setAgentContextWindow(Math.max(100, Number(settings?.contextWindow) || 100000))
      setAgentCompaction({ enabled: true, strategy: 'context-full', thresholdPercent: -1, thresholdTokens: -1, reserveTokens: null, keepRecentTokens: 20000, ...(settings?.compaction || {}) })
      setAgentModels(Array.isArray(settings?.availableModels) ? settings.availableModels : [])
    }
    api.getSettings()
      .then(({ settings }) => applyAgentSettings(settings))
      .catch(() => {})
    const handleSettingsUpdate = (event) => applyAgentSettings(event.detail)
    window.addEventListener('story:model-settings-updated', handleSettingsUpdate)
    return () => {
      mounted = false
      window.removeEventListener('story:model-settings-updated', handleSettingsUpdate)
    }
  }, [])

  useEffect(() => {
    setOpenChapterIds(displayChapter?.id == null ? [] : [String(displayChapter.id)])
  }, [project.id])

  useEffect(() => {
    if (displayChapter?.id == null) return
    const id = String(displayChapter.id)
    setOpenChapterIds((current) => current.includes(id) ? current : [...current, id].slice(-5))
  }, [displayChapter.id])

  useEffect(() => {
    setInlineTitleEditing(false)
    setInlineTitleDraft('')
  }, [displayChapter.id, activeWorkspaceFile?.path])

  useEffect(() => {
    if (!styleMenuOpen) return undefined
    function closeOnOutside(event) {
      if (!styleMenuRef.current?.contains(event.target)) setStyleMenuOpen(false)
    }
    function closeOnEscape(event) {
      if (event.key === 'Escape') setStyleMenuOpen(false)
    }
    document.addEventListener('mousedown', closeOnOutside)
    document.addEventListener('keydown', closeOnEscape)
    return () => {
      document.removeEventListener('mousedown', closeOnOutside)
      document.removeEventListener('keydown', closeOnEscape)
    }
  }, [styleMenuOpen])

  useEffect(() => {
    if (!moreToolsOpen) return undefined
    function closeOnOutside(event) {
      if (!moreToolsRef.current?.contains(event.target)) setMoreToolsOpen(false)
    }
    function closeOnEscape(event) {
      if (event.key === 'Escape') setMoreToolsOpen(false)
    }
    document.addEventListener('mousedown', closeOnOutside)
    document.addEventListener('keydown', closeOnEscape)
    return () => {
      document.removeEventListener('mousedown', closeOnOutside)
      document.removeEventListener('keydown', closeOnEscape)
    }
  }, [moreToolsOpen])

  useEffect(() => {
    if (!agentPickerOpen) return undefined
    function closeOnOutsideClick(event) {
      if (!agentControlsRef.current?.contains(event.target)) setAgentPickerOpen(null)
    }
    function closeOnEscape(event) {
      if (event.key === 'Escape') setAgentPickerOpen(null)
    }
    document.addEventListener('mousedown', closeOnOutsideClick)
    document.addEventListener('keydown', closeOnEscape)
    return () => {
      document.removeEventListener('mousedown', closeOnOutsideClick)
      document.removeEventListener('keydown', closeOnEscape)
    }
  }, [agentPickerOpen])

  async function loadAgentModels() {
    if (agentModelsLoading || agentModels.length) return
    setAgentModelsLoading(true)
    try {
      const response = await api.getModels()
      setAgentModels(response.models || [])
      setAgentModelCapabilitiesById(response.modelCapabilities || {})
      if (response.modelCapabilities?.[agentModel]) setAgentModelCapabilities(response.modelCapabilities[agentModel])
    } catch (error) {
      onNotify?.(error.message || '模型列表获取失败，请检查连接设置')
    } finally {
      setAgentModelsLoading(false)
    }
  }

  async function updateAgentSetting(field, value) {
    const previous = field === 'model' ? agentModel : agentReasoningEffort
    const previousCapabilities = agentModelCapabilities
    if (field === 'model') {
      setAgentModel(value)
      setAgentModelCapabilities(agentModelCapabilitiesById[value] || null)
    }
    else setAgentReasoningEffort(value)
    setAgentSettingSaving(true)
    try {
      const response = await api.updateSettings({ [field]: value })
      window.dispatchEvent(new CustomEvent('story:model-settings-updated', { detail: response.settings }))
      return true
    } catch (error) {
      if (field === 'model') {
        setAgentModel(previous)
        setAgentModelCapabilities(previousCapabilities)
      }
      else setAgentReasoningEffort(previous)
      onNotify?.(error.message || '模型设置保存失败')
      return false
    } finally {
      setAgentSettingSaving(false)
    }
  }

  function toggleAgentPicker(picker) {
    setAssistantSuggestion(null)
    setAgentPickerOpen((current) => current === picker ? null : picker)
    if (picker === 'model' && agentPickerOpen !== 'model') loadAgentModels()
  }

  function refreshAssistantSuggestion(value, cursor) {
    const trigger = composerTriggerAt(value, cursor)
    setAssistantSuggestion(trigger)
    setAssistantSuggestionIndex(0)
    if (trigger) setAgentPickerOpen(null)
  }

  function replaceAssistantTrigger(replacement) {
    if (!assistantSuggestion) return
    const next = `${assistantInput.slice(0, assistantSuggestion.start)}${replacement}${assistantInput.slice(assistantSuggestion.end)}`
    const cursor = assistantSuggestion.start + replacement.length
    setAssistantInput(next)
    setAssistantSuggestion(null)
    requestAnimationFrame(() => {
      assistantInputRef.current?.focus()
      assistantInputRef.current?.setSelectionRange(cursor, cursor)
    })
  }

  function selectAssistantCommand(command) {
    replaceAssistantTrigger(command.insertText)
  }

  async function selectAssistantFile(file) {
    if (assistantAttachmentLoading) return
    const existing = assistantAttachments.find((item) => item.key === file.key)
    if (existing) {
      replaceAssistantTrigger(`@${existing.name} `)
      return
    }
    setAssistantAttachmentLoading(true)
    try {
      let content = file.content || ''
      if (!file.reference && file.chapterId != null && String(file.chapterId) !== String(displayChapter.id)) {
        const response = await api.getChapterDraft(project.id, file.chapterId)
        content = response.content || ''
      } else if (!file.reference && file.chapterId != null) {
        content = draft
      }
      const attachment = { ...file, content: file.reference ? '' : String(content).slice(0, 60000) }
      setAssistantAttachments((current) => [...current, attachment].slice(-6))
      replaceAssistantTrigger(`@${file.name} `)
    } catch (error) {
      onNotify(error.message || '文件内容读取失败')
    } finally {
      setAssistantAttachmentLoading(false)
    }
  }

  function openExternalFilePicker() {
    assistantFileInputRef.current?.click()
  }

  async function handleExternalFiles(event) {
    const files = [...(event.target.files || [])]
    event.target.value = ''
    if (!files.length) return
    const remaining = Math.max(0, 6 - assistantAttachments.length)
    if (!remaining) {
      onNotify('一次最多添加 6 个上下文文件')
      return
    }
    setAssistantAttachmentLoading(true)
    try {
      const accepted = files.slice(0, remaining)
      const attachments = await Promise.all(accepted.map(async (file, index) => {
        if (file.size > 2 * 1024 * 1024) throw new Error(`文件 ${file.name} 超过 2 MB`)
        const content = await file.text()
        return {
          key: `external:${Date.now()}:${index}:${file.name}`,
          name: file.name,
          kind: '外部文件',
          description: `${Math.max(1, Math.round(file.size / 1024))} KB`,
          content: content.slice(0, 60000),
        }
      }))
      setAssistantAttachments((current) => [...current, ...attachments].slice(-6))
      const mentions = `${attachments.map((file) => `@${file.name}`).join(' ')} `
      if (assistantSuggestion?.type === 'file') replaceAssistantTrigger(mentions)
      else setAssistantInput((current) => `${current}${current && !/\s$/.test(current) ? ' ' : ''}${mentions}`)
      onNotify(`已添加 ${attachments.length} 个外部文件`)
    } catch (error) {
      onNotify(error.message || '外部文件读取失败')
    } finally {
      setAssistantAttachmentLoading(false)
    }
  }

  function removeAssistantAttachment(key) {
    const target = assistantAttachments.find((item) => item.key === key)
    setAssistantAttachments((current) => current.filter((item) => item.key !== key))
    if (target) {
      setAssistantInput((current) => current.replace(new RegExp(`@${target.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*`, 'g'), ''))
    }
  }

  function handleAssistantInputChange(event) {
    const value = event.target.value
    setAssistantInput(value)
    refreshAssistantSuggestion(value, event.target.selectionStart)
  }

  function handleAssistantComposerKeyDown(event) {
    const options = assistantSuggestion?.type === 'command'
      ? filteredAgentCommands
      : [{ key: 'external:file-picker', external: true }, ...filteredAgentFiles]
    if (assistantSuggestion && options.length) {
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault()
        setAssistantSuggestionIndex((current) => {
          const direction = event.key === 'ArrowDown' ? 1 : -1
          return (current + direction + options.length) % options.length
        })
        return
      }
      if ((event.key === 'Enter' || event.key === 'Tab') && !(event.ctrlKey || event.metaKey)) {
        event.preventDefault()
        const option = options[assistantSuggestionIndex] || options[0]
        if (assistantSuggestion.type === 'command') selectAssistantCommand(option)
        else if (option.external) openExternalFilePicker()
        else void selectAssistantFile(option)
        return
      }
      if (event.key === 'Escape') {
        event.preventDefault()
        setAssistantSuggestion(null)
        return
      }
    }
    if (
      event.key === 'Enter'
      && !event.shiftKey
      && !event.isComposing
      && !event.nativeEvent?.isComposing
    ) {
      event.preventDefault()
      submitAssistant(event)
    }
  }

  useEffect(() => {
    if (historyTimerRef.current) {
      window.clearTimeout(historyTimerRef.current)
      historyTimerRef.current = null
    }
    historyRef.current = { past: [], future: [] }
    historyPendingRef.current = null
    setHistoryVersion((version) => version + 1)
    setSearchOpen(false)
    setSearchQuery('')
    setAssistantMessages([])
    setAssistantThread(null)
    autoAppliedRunsRef.current = new Set()
    assistantNotificationRef.current = { ready: false, seen: new Set() }
    setAssistantLoading(true)
    setAssistantRunning(false)
    setAssistantElapsedMs(0)
    setAssistantHistoryOpen(false)
    assistantAbortRef.current?.abort()
    assistantAbortRef.current = null
    assistantTaskIdRef.current = null
    assistantTurnIdRef.current = null
  }, [displayChapter.id])

  useEffect(() => {
    const controller = new AbortController()
    setAssistantContextStatus(null)
    api.getWritingContext(project.id, displayChapter.id)
      .then(({ context }) => {
        if (!controller.signal.aborted) setAssistantContextStatus(context?.summaryStatus || null)
      })
      .catch(() => undefined)
    return () => controller.abort()
  }, [displayChapter.id, project.id])

  async function restoreAssistantThread(thread, controller) {
    if (controller.signal.aborted) return
    setAssistantThread(thread || null)
    const restored = agentThreadMessages(thread)
    setAssistantMessages(restored)
    autoAppliedRunsRef.current = new Set(
      restored
        .filter((item) => item.role === 'agent' && !['queued', 'running'].includes(item.status))
        .map((item) => item.taskId || item.id),
    )
    const running = [...restored].reverse().find((item) => item.role === 'agent' && ['queued', 'running'].includes(item.status))
    if (!running?.taskId) return
    const startedAt = performance.now() - Math.max(0, Number(running.durationMs) || 0)
    assistantClockStartedAtRef.current = startedAt
    setAssistantRunning(true)
    assistantTaskIdRef.current = running.taskId
    assistantTurnIdRef.current = running.turnId
    await monitorAssistantTurn(thread.id, running.turnId, running.taskId, running.id, controller, startedAt)
    if (assistantAbortRef.current === controller) {
      assistantTaskIdRef.current = null
      assistantTurnIdRef.current = null
      setAssistantElapsedMs(performance.now() - startedAt)
      setAssistantRunning(false)
    }
  }

  async function loadAssistantThreadById(threadId) {
    if (!threadId || assistantRunning) return
    const controller = new AbortController()
    assistantAbortRef.current?.abort()
    assistantAbortRef.current = controller
    setAssistantLoading(true)
    setAssistantMessages([])
    setAssistantThread(null)
    setAssistantRunning(false)
    setAssistantElapsedMs(0)
    assistantTaskIdRef.current = null
    assistantTurnIdRef.current = null
    try {
      const { thread } = await api.resumeAgentThread(threadId)
      await restoreAssistantThread(thread, controller)
    } catch (error) {
      if (!controller.signal.aborted) onNotify(error.message || 'Agent 会话恢复失败')
    } finally {
      if (assistantAbortRef.current === controller) setAssistantLoading(false)
    }
  }

  async function refreshAssistantHistory() {
    setAssistantHistoryLoading(true)
    try {
      const response = await api.getAgentThreads({ projectId: project.id, includeArchived: true })
      setAssistantHistory(response.threads || [])
    } catch (error) {
      onNotify(error.message || '会话历史读取失败')
    } finally {
      setAssistantHistoryLoading(false)
    }
  }

  async function openAssistantHistoryView() {
    setAssistantHistoryOpen(true)
    await refreshAssistantHistory()
  }

  async function openHistoricalThread(thread) {
    if (assistantRunning || !thread?.id) return
    setAssistantHistoryOpen(false)
    if (String(thread.chapterId) === String(displayChapter.id)) {
      await loadAssistantThreadById(thread.id)
      return
    }
    const chapter = chapters.find((item) => String(item.id) === String(thread.chapterId))
    if (!chapter) {
      onNotify('这个会话对应的章节已不存在')
      return
    }
    requestedAssistantThreadRef.current = thread.id
    await selectEditorChapter(chapter)
  }

  async function updateHistoricalThread(thread, updates) {
    try {
      const response = await api.updateAgentThread(thread.id, updates)
      setAssistantHistory((current) => current.map((item) => item.id === thread.id ? response.thread : item)
        .sort((left, right) => Number(right.isFavorited) - Number(left.isFavorited)
          || String(right.updatedAt || '').localeCompare(String(left.updatedAt || ''))))
      if (assistantThread?.id === thread.id) setAssistantThread(response.thread)
    } catch (error) {
      onNotify(error.message || '会话更新失败')
    }
  }

  async function archiveHistoricalThread(thread) {
    try {
      await api.archiveAgentThread(thread.id)
      setAssistantHistory((current) => current.map((item) => item.id === thread.id ? { ...item, status: 'archived' } : item))
      onNotify('会话已归档')
    } catch (error) {
      onNotify(error.message || '会话归档失败')
    }
  }

  useEffect(() => {
    const controller = new AbortController()
    assistantAbortRef.current?.abort()
    assistantAbortRef.current = controller
    setAssistantLoading(true)
    setAssistantMessages([])
    setAssistantThread(null)
    setAssistantRunning(false)
    setAssistantElapsedMs(0)
    assistantTaskIdRef.current = null
    assistantTurnIdRef.current = null
    const requestedThreadId = requestedAssistantThreadRef.current
    requestedAssistantThreadRef.current = null
    const request = requestedThreadId
      ? api.resumeAgentThread(requestedThreadId)
      : api.getAgentThread(project.id, displayChapter.id)
    request
      .then(async ({ thread }) => {
        await restoreAssistantThread(thread, controller)
      })
      .catch((error) => {
        if (!controller.signal.aborted) onNotify(error.message || 'Agent 会话恢复失败')
      })
      .finally(() => {
        if (assistantAbortRef.current === controller) setAssistantLoading(false)
      })
    return () => controller.abort()
  }, [displayChapter.id, project.id])

  useEffect(() => {
    if (assistantLoading || !assistantThread) return
    const tracker = assistantNotificationRef.current
    const agentRuns = assistantMessages.filter((message) => message.role === 'agent')
    if (!tracker.ready) {
      agentRuns.forEach((run) => tracker.seen.add(agentRunNotificationKey(run)))
      tracker.ready = true
      return
    }
    const latestRun = agentRuns.at(-1)
    if (!latestRun) return
    const status = agentRunEffectiveStatus(latestRun)
    if (!['needs_input', 'completed', 'failed'].includes(status)) return
    const key = agentRunNotificationKey(latestRun)
    if (tracker.seen.has(key)) return
    tracker.seen.add(key)
    const notification = status === 'needs_input'
      ? { title: `${ASSISTANT_NAME} 正在等你`, body: `${displayChapter.title} · 请选择一个方向后继续` }
      : status === 'failed'
        ? { title: `${ASSISTANT_NAME} 运行失败`, body: `${displayChapter.title} · 返回工作台查看详情` }
        : latestRun.editRequested
          ? { title: `${ASSISTANT_NAME} 已写入`, body: `${displayChapter.title} · AI 修改已直接写入正文` }
          : { title: `${ASSISTANT_NAME} 已完成`, body: `${displayChapter.title} · Agent 回复已生成` }
    void sendAgentNotification(notification).catch(() => undefined)
  }, [assistantLoading, assistantMessages, assistantThread, displayChapter.title])

  useEffect(() => {
    if (assistantLoading || assistantRunning) return
    const runs = assistantMessages.filter((message) => message.role === 'agent')
    const latest = runs.at(-1)
    if (!latest || agentRunEffectiveStatus(latest) !== 'completed' || latest.applied) return
    const view = buildAgentTurnView(latest)
    if (shouldShowAgentDiff(latest, view)) {
      const key = latest.taskId || latest.id
      if (!autoAppliedRunsRef.current.has(key)) {
        autoAppliedRunsRef.current.add(key)
        void applyAssistantRevision(latest, view.outputText)
      }
    }
    if (latest.artifactPreview && !latest.artifactApplication?.applied) {
      const key = `artifact:${latest.taskId || latest.id}`
      if (!autoAppliedRunsRef.current.has(key)) {
        autoAppliedRunsRef.current.add(key)
        void applyAssistantArtifacts(latest)
      }
    }
  }, [assistantLoading, assistantMessages, assistantRunning])

  useEffect(() => {
    if (historyLoading) return
    historyRef.current = {
      past: historySnapshots.map((snapshot) => snapshot.content).filter((content) => typeof content === 'string').slice(-40),
      future: [],
    }
    setHistoryVersion((version) => version + 1)
  }, [displayChapter.id, historyLoading])

  async function refreshWorkspaceTree({ notifyOnError = false } = {}) {
    if (!workspaceRoot) return
    setWorkspaceTreeLoading(true)
    try {
      const response = await api.getWorkspaceTree()
      setWorkspaceTree(Array.isArray(response?.tree) ? response.tree : [])
    } catch (error) {
      if (notifyOnError) onNotify(error.message || '工作区目录读取失败')
    } finally {
      setWorkspaceTreeLoading(false)
    }
  }

  useEffect(() => {
    if (!workspaceRoot) {
      setWorkspaceTree([])
      return
    }
    void refreshWorkspaceTree()
  }, [workspaceRoot, workspaceRevision, chapters.length, ideas.length])

  useEffect(() => {
    if (railTab === '文件' && workspaceRoot) void refreshWorkspaceTree()
  }, [railTab, workspaceRoot])

  async function saveWorkspaceFile({ silent = false } = {}) {
    const current = activeWorkspaceFileRef.current
    if (!current || current.loading || current.readOnly) return null
    if (current.content === current.savedContent) {
      setActiveWorkspaceFile((prev) => prev && prev.path === current.path ? { ...prev, status: 'saved' } : prev)
      if (!silent) onNotify('文件已是最新版本')
      return null
    }
    const targetPath = current.path
    const targetContent = current.content
    const targetName = current.name
    setActiveWorkspaceFile((prev) => prev && prev.path === targetPath ? { ...prev, status: 'saving' } : prev)
    try {
      await api.writeWorkspaceFile(targetPath, targetContent, { snapshot: true })
      setActiveWorkspaceFile((prev) => {
        if (!prev || prev.path !== targetPath) return prev
        return {
          ...prev,
          savedContent: targetContent,
          status: prev.content === targetContent ? 'saved' : 'dirty',
        }
      })
      void refreshWorkspaceTree()
      if (!silent) onNotify(`已保存 ${targetName}`)
      return true
    } catch (error) {
      setActiveWorkspaceFile((prev) => prev && prev.path === targetPath ? { ...prev, status: 'error' } : prev)
      onNotify(error.message || `保存 ${targetName} 失败`)
      return null
    }
  }

  useEffect(() => {
    if (!pendingCommand?.id) return
    const command = pendingCommand
    onPendingCommandHandled?.()
    if (command.type === 'open-file' && command.path) {
      setRailTab('文件')
      void openWorkspaceFileNode({
        type: 'file',
        path: command.path,
        name: command.name || command.path.split('/').pop(),
      })
    } else if (command.type === 'new-file') {
      setRailTab('文件')
      openNewWorkspaceFileModal()
    }
  }, [pendingCommand?.id])

  useEffect(() => {
    if (!activeWorkspaceFile || activeWorkspaceFile.loading || activeWorkspaceFile.readOnly) return undefined
    if (activeWorkspaceFile.content === activeWorkspaceFile.savedContent) return undefined
    const targetPath = activeWorkspaceFile.path
    const timer = window.setTimeout(() => {
      if (activeWorkspaceFileRef.current?.path === targetPath) {
        void saveWorkspaceFile({ silent: true })
      }
    }, 900)
    return () => window.clearTimeout(timer)
  }, [activeWorkspaceFile?.path, activeWorkspaceFile?.content, activeWorkspaceFile?.savedContent, activeWorkspaceFile?.loading, activeWorkspaceFile?.readOnly])

  useEffect(() => {
    const current = activeWorkspaceFileRef.current
    if (!workspaceRevision || !current || current.loading) return
    if (current.content !== current.savedContent) return
    const targetPath = current.path
    api.readWorkspaceFile(targetPath)
      .then(({ file }) => {
        const diskContent = file?.content ?? ''
        setActiveWorkspaceFile((prev) => {
          if (!prev || prev.path !== targetPath || prev.content !== prev.savedContent) return prev
          if (diskContent === prev.savedContent) return prev
          return { ...prev, content: diskContent, savedContent: diskContent, status: 'saved' }
        })
      })
      .catch(() => undefined)
  }, [workspaceRevision])

  useEffect(() => {
    if (!onRegisterSaveHandler) return undefined
    if (activeWorkspaceFile) {
      onRegisterSaveHandler((options) => saveWorkspaceFile(options))
    } else {
      onRegisterSaveHandler(null)
    }
    return () => onRegisterSaveHandler(null)
  }, [activeWorkspaceFile?.path, activeWorkspaceFile?.readOnly, onRegisterSaveHandler])

  useEffect(() => {
    function handleSaveShortcut(event) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 's') {
        event.preventDefault()
        if (activeWorkspaceFileRef.current) void saveWorkspaceFile()
        else void onSave()
      }
    }
    window.addEventListener('keydown', handleSaveShortcut)
    return () => window.removeEventListener('keydown', handleSaveShortcut)
  }, [onSave])

  useEffect(() => () => {
    if (historyTimerRef.current) window.clearTimeout(historyTimerRef.current)
    assistantAbortRef.current?.abort()
    if ('speechSynthesis' in window) window.speechSynthesis.cancel()
  }, [])

  useEffect(() => {
    const stream = assistantStreamRef.current
    if (!stream) return
    stream.scrollTo({ top: stream.scrollHeight, behavior: 'smooth' })
  }, [assistantMessages.length, assistantRunning])

  useEffect(() => {
    if (!applyRequest?.id || draftLoading) return
    const content = String(applyRequest.content || '').trim()
    if (!content) {
      onApplyRequestHandled?.()
      return
    }
    let cancelled = false
    async function apply() {
      const contextMatches = String(applyRequest.context?.chapterId ?? '') === String(displayChapter.id)
      const requestedStart = contextMatches ? Number(applyRequest.context?.selectionStart) : draft.length
      const requestedEnd = contextMatches ? Number(applyRequest.context?.selectionEnd) : requestedStart
      const start = Number.isFinite(requestedStart) ? Math.min(Math.max(0, requestedStart), draft.length) : draft.length
      const end = Number.isFinite(requestedEnd) ? Math.min(Math.max(start, requestedEnd), draft.length) : start
      const hasSelection = end > start && Boolean(applyRequest.context?.selectedText)
      const sourceMatches = contextMatches && (hasSelection
        ? draft.slice(start, end) === applyRequest.context.selectedText
        : draft === (applyRequest.context?.sourceText ?? draft))
      if (!sourceMatches) {
        onApplyRequestHandled?.()
        onNotify('正文已发生变化，这份 AI 建议已过期')
        return
      }
      try {
        await onCreateHistory?.(draft, { awaitSave: true })
      } catch {
        onNotify('应用前快照保存失败，已取消修改')
        onApplyRequestHandled?.()
        return
      }
      if (cancelled) return
      let next = content
      let cursor = content.length
      if (applyRequest.mode !== 'replace') {
        const insertingAtEnd = start === draft.length && end === draft.length
        const separator = insertingAtEnd && draft.trim() && !draft.endsWith('\n') ? '\n\n' : ''
        next = `${draft.slice(0, start)}${separator}${content}${draft.slice(end)}`
        cursor = start + separator.length + content.length
      }
      const before = draft
      commitDraftChange(next)
      onAiApplied?.({ chapterId: displayChapter.id, content: before, taskId: applyRequest.meta?.taskId || null })
      onApplyRequestHandled?.()
      requestAnimationFrame(() => {
        const textarea = textareaRef.current
        if (!textarea) return
        textarea.focus()
        textarea.setSelectionRange(cursor, cursor)
      })
      onNotify(applyRequest.mode === 'replace' ? 'AI 结果已替换当前正文，可一键恢复' : end > start ? 'AI 修改已应用，可一键恢复' : 'AI 结果已插入正文，可一键恢复')
    }
    void apply()
    return () => { cancelled = true }
  }, [applyRequest?.id, draftLoading])

  function startRename(chapter) {
    setRenameTarget(chapter)
    setRenameValue(chapter.title)
    setMenuOpenId(null)
  }

  function toggleWorkspaceDir(dirPath) {
    setExpandedDirs((current) => {
      const next = new Set(current)
      if (next.has(dirPath)) next.delete(dirPath)
      else next.add(dirPath)
      return next
    })
  }

  async function openWorkspaceFileNode(node) {
    if (!node || node.type !== 'file') return
    const matchedChapter = findChapterForWorkspaceNode(node, chapters)
    if (matchedChapter) {
      if (activeWorkspaceFileRef.current && !activeWorkspaceFileRef.current.readOnly && activeWorkspaceFileRef.current.content !== activeWorkspaceFileRef.current.savedContent) {
        await saveWorkspaceFile({ silent: true })
      }
      setActiveWorkspaceFile(null)
      await selectEditorChapter(matchedChapter)
      return
    }
    if (activeWorkspaceFileRef.current?.path === node.path) {
      setMobileRailOpen(false)
      return
    }
    if (activeWorkspaceFileRef.current && !activeWorkspaceFileRef.current.readOnly && activeWorkspaceFileRef.current.content !== activeWorkspaceFileRef.current.savedContent) {
      await saveWorkspaceFile({ silent: true })
    }
    setMobileRailOpen(false)
    const readOnly = isReadOnlyWorkspaceFile(node.path)
    setActiveWorkspaceFile({
      path: node.path,
      name: node.name,
      content: '',
      savedContent: '',
      status: 'saved',
      loading: true,
      readOnly,
    })
    try {
      const { file } = await api.readWorkspaceFile(node.path)
      const text = file?.content ?? ''
      setActiveWorkspaceFile({
        path: file?.path || node.path,
        name: node.name,
        content: text,
        savedContent: text,
        status: 'saved',
        loading: false,
        readOnly,
      })
    } catch (error) {
      setActiveWorkspaceFile(null)
      onNotify(error.message || `读取 ${node.name} 失败`)
    }
  }

  async function closeWorkspaceFileTab(event) {
    event?.stopPropagation?.()
    if (activeWorkspaceFileRef.current && !activeWorkspaceFileRef.current.readOnly && activeWorkspaceFileRef.current.content !== activeWorkspaceFileRef.current.savedContent) {
      await saveWorkspaceFile({ silent: true })
    }
    setActiveWorkspaceFile(null)
  }

  function handleWorkspaceFileInput(nextText) {
    setActiveWorkspaceFile((prev) => {
      if (!prev || prev.readOnly) return prev
      return {
        ...prev,
        content: nextText,
        status: nextText === prev.savedContent ? 'saved' : 'dirty',
      }
    })
  }

  function openNewWorkspaceFileModal() {
    setNewFileFolder('设定')
    setNewFileName('')
    setNewFileError('')
    setNewFileModalOpen(true)
  }

  async function confirmCreateWorkspaceFile(event) {
    event.preventDefault()
    if (newFileSaving) return
    const normalized = normalizeNewWorkspaceFilePath(newFileFolder, newFileName)
    if (!normalized.ok) {
      setNewFileError(normalized.error)
      return
    }
    setNewFileSaving(true)
    setNewFileError('')
    try {
      const initialContent = /\.md$/i.test(normalized.path) ? `# ${normalized.title}\n\n` : ''
      await api.writeWorkspaceFile(normalized.path, initialContent, { snapshot: false })
      const parentDir = normalized.path.includes('/') ? normalized.path.split('/').slice(0, -1).join('/') : ''
      if (parentDir) {
        setExpandedDirs((current) => {
          const next = new Set(current)
          const parts = parentDir.split('/')
          for (let i = 1; i <= parts.length; i += 1) next.add(parts.slice(0, i).join('/'))
          return next
        })
      }
      setNewFileModalOpen(false)
      await refreshWorkspaceTree()
      await openWorkspaceFileNode({
        type: 'file',
        path: normalized.path,
        name: normalized.path.split('/').pop(),
      })
      onNotify(`已创建文件 ${normalized.path}`)
    } catch (error) {
      setNewFileError(error.message || '创建文件失败')
    } finally {
      setNewFileSaving(false)
    }
  }

  async function confirmDiskFileDelete() {
    if (!diskFileDeleteTarget || diskFileDeleteLoading) return
    setDiskFileDeleteLoading(true)
    try {
      await api.deleteWorkspaceFile(diskFileDeleteTarget.path)
      if (activeWorkspaceFileRef.current?.path === diskFileDeleteTarget.path) {
        setActiveWorkspaceFile(null)
      }
      onNotify(`已从本地工作区删除 ${diskFileDeleteTarget.name}`)
      setDiskFileDeleteTarget(null)
      await refreshWorkspaceTree()
    } catch (error) {
      onNotify(error.message || '文件删除失败')
    } finally {
      setDiskFileDeleteLoading(false)
    }
  }

  function revealWorkspaceNode(node) {
    if (!workspaceRoot) return
    const absPath = joinWorkspaceAbsolutePath(workspaceRoot, node?.path || '')
    void onRevealPath?.(absPath)
  }

  async function selectEditorChapter(chapter) {
    setMobileRailOpen(false)
    if (activeWorkspaceFileRef.current && !activeWorkspaceFileRef.current.readOnly && activeWorkspaceFileRef.current.content !== activeWorkspaceFileRef.current.savedContent) {
      await saveWorkspaceFile({ silent: true })
    }
    setActiveWorkspaceFile(null)
    setOpenChapterIds((current) => {
      const id = String(chapter.id)
      return current.includes(id) ? current : [...current, id].slice(-5)
    })
    await onSelectChapter?.(chapter)
  }

  async function closeEditorTab(event, chapter) {
    event.stopPropagation()
    const id = String(chapter.id)
    const closingIndex = editorTabs.findIndex((item) => String(item.id) === id)
    const remaining = editorTabs.filter((item) => String(item.id) !== id)
    setOpenChapterIds((current) => current.filter((item) => String(item) !== id))
    if (String(displayChapter.id) === id && remaining.length) {
      const nextChapter = remaining[Math.min(Math.max(0, closingIndex), remaining.length - 1)]
      await onSelectChapter?.(nextChapter)
    }
  }

  async function confirmRename(event) {
    event.preventDefault()
    const title = renameValue.trim()
    if (!title || !renameTarget) return
    await onRenameChapter?.(renameTarget, title)
    setRenameTarget(null)
  }

  async function confirmDelete() {
    if (!deleteTarget) return
    await onDeleteChapter?.(deleteTarget)
    setDeleteTarget(null)
  }

  async function confirmFileDelete() {
    if (!fileDeleteTarget || fileDeleteLoading) return
    setFileDeleteLoading(true)
    const deleted = await onDeleteIdea?.(fileDeleteTarget)
    setFileDeleteLoading(false)
    if (!deleted) return
    if (materialViewing?.id === fileDeleteTarget.id) setMaterialViewing(null)
    setFileDeleteTarget(null)
  }

  function toggleEditorBold() {
    setEditorBold((current) => {
      const next = !current
      onNotify(next ? '已开启正文加粗显示，不会修改正文内容' : '已关闭正文加粗显示')
      return next
    })
  }

  function toggleEditorItalic() {
    setEditorItalic((current) => {
      const next = !current
      onNotify(next ? '已开启正文斜体显示，不会修改正文内容' : '已关闭正文斜体显示')
      return next
    })
  }

  function cleanInlineMarkdownMarkers() {
    const cleaned = draft
      .replace(/\*\*([^*\n]+)\*\*/g, '$1')
      .replace(/_([^_\n]+)_/g, '$1')
    if (cleaned === draft) {
      onNotify('正文中没有可清理的格式标记')
      return
    }
    commitDraftChange(cleaned)
    onNotify('已清理正文中的 Markdown 格式标记，可用撤销恢复')
  }

  function rememberDraft(previous) {
    if (previous === undefined || historyRef.current.past.at(-1) === previous) return
    historyRef.current.past = [...historyRef.current.past, previous].slice(-40)
    historyRef.current.future = []
    setHistoryVersion((version) => version + 1)
    onCreateHistory?.(previous)
  }

  function flushPendingHistory() {
    if (historyTimerRef.current) {
      window.clearTimeout(historyTimerRef.current)
      historyTimerRef.current = null
    }
    if (historyPendingRef.current !== null) {
      rememberDraft(historyPendingRef.current)
      historyPendingRef.current = null
    }
  }

  function commitDraftChange(next) {
    if (next === draft) return
    flushPendingHistory()
    rememberDraft(draft)
    onDraftChange(next)
  }

  function handleDraftInput(next) {
    if (historyTimerRef.current) window.clearTimeout(historyTimerRef.current)
    if (historyPendingRef.current === null) historyPendingRef.current = draft
    onDraftChange(next)
    historyTimerRef.current = window.setTimeout(() => {
      rememberDraft(historyPendingRef.current)
      historyPendingRef.current = null
      historyTimerRef.current = null
    }, 650)
  }

  function handleEditorKeyDown(event) {
    if (event.isComposing || !(event.ctrlKey || event.metaKey)) return
    const key = event.key.toLowerCase()
    if (key === 'z' && event.shiftKey) {
      event.preventDefault()
      redoDraft()
      return
    }
    if (key === 'y') {
      event.preventDefault()
      redoDraft()
      return
    }
    if (key === 'z') {
      event.preventDefault()
      undoDraft()
      return
    }
    if (key === 'b') {
      event.preventDefault()
      toggleEditorBold()
      return
    }
    if (key === 'i') {
      event.preventDefault()
      toggleEditorItalic()
    }
  }

  function undoDraft() {
    flushPendingHistory()
    const previous = historyRef.current.past.pop()
    if (previous === undefined) {
      onNotify('没有可撤销的编辑')
      return
    }
    historyRef.current.future.push(draft)
    setHistoryVersion((version) => version + 1)
    onDraftChange(previous)
  }

  function redoDraft() {
    flushPendingHistory()
    const next = historyRef.current.future.pop()
    if (next === undefined) {
      onNotify('没有可重做的编辑')
      return
    }
    historyRef.current.past.push(draft)
    setHistoryVersion((version) => version + 1)
    onDraftChange(next)
  }

  function insertMaterial(idea) {
    const textarea = textareaRef.current
    const start = textarea?.selectionStart ?? draft.length
    const end = textarea?.selectionEnd ?? start
    const leading = start > 0 && !draft.slice(0, start).endsWith('\n') ? '\n\n' : ''
    const content = `${leading}${idea.body}`
    const next = `${draft.slice(0, start)}${content}${draft.slice(end)}`
    commitDraftChange(next)
    setIdeaPickerOpen(false)
    requestAnimationFrame(() => {
      if (!textarea) return
      textarea.focus()
      textarea.selectionStart = textarea.selectionEnd = start + content.length
    })
    onNotify(`已插入素材《${idea.title}》`)
  }

  async function copyChapter() {
    try {
      if (!navigator.clipboard?.writeText) throw new Error('clipboard unavailable')
      const textToCopy = activeWorkspaceFile ? activeWorkspaceFile.content : draft
      await navigator.clipboard.writeText(textToCopy)
      onNotify(activeWorkspaceFile ? '文件内容已复制' : '本章正文已复制')
    } catch {
      const textarea = textareaRef.current
      if (!textarea) return
      textarea.focus()
      textarea.select()
      document.execCommand('copy')
      onNotify(activeWorkspaceFile ? '文件内容已复制' : '本章正文已复制')
    }
  }

  function selectAllText() {
    const textarea = textareaRef.current
    if (!textarea) return
    const activeText = activeWorkspaceFile ? activeWorkspaceFile.content : draft
    if (!activeText) {
      onNotify(activeWorkspaceFile ? '当前文件还是空的' : '本章还没有正文')
      return
    }
    textarea.focus()
    textarea.select()
    onNotify(activeWorkspaceFile ? '已选中全文' : '已选中本章全文')
  }

  function autoFormatChapter() {
    const formatted = draft.replace(/\r\n/g, '\n').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim()
    if (formatted === draft) {
      onNotify('当前正文已经是整洁格式')
      return
    }
    commitDraftChange(formatted)
    onNotify('已完成自动排版')
  }

  function readChapterAloud() {
    if (speaking) {
      window.speechSynthesis.cancel()
      setSpeaking(false)
      onNotify('已停止朗读')
      return
    }
    if (!draft.trim()) {
      onNotify('本章还没有正文')
      return
    }
    if (!('speechSynthesis' in window)) {
      onNotify('当前浏览器不支持朗读')
      return
    }
    window.speechSynthesis.cancel()
    const utterance = new SpeechSynthesisUtterance(draft)
    utterance.lang = 'zh-CN'
    utterance.rate = 0.95
    utterance.onend = () => setSpeaking(false)
    utterance.onerror = () => {
      setSpeaking(false)
      onNotify('朗读中断，请检查系统语音服务')
    }
    window.speechSynthesis.speak(utterance)
    setSpeaking(true)
    onNotify('已开始朗读本章')
  }

  function jumpToSearch(direction = 1) {
    const query = searchQuery.trim()
    const textarea = textareaRef.current
    if (!query || !textarea) return
    const source = (activeWorkspaceFile ? activeWorkspaceFile.content : draft).toLowerCase()
    const needle = query.toLowerCase()
    let index = direction < 0
      ? source.lastIndexOf(needle, Math.max(0, textarea.selectionStart - 1))
      : source.indexOf(needle, textarea.selectionEnd)
    if (index < 0) index = direction < 0 ? source.lastIndexOf(needle) : source.indexOf(needle)
    if (index < 0) {
      onNotify(`没有找到「${query}」`)
      return
    }
    textarea.focus()
    textarea.setSelectionRange(index, index + query.length)
  }

  function openSplitDialog() {
    if (!draft.trim()) {
      onNotify('先写一点正文，再按光标拆分章节')
      return
    }
    const textarea = textareaRef.current
    const selectedPosition = textarea?.selectionStart || 0
    const fallbackPosition = Math.floor(draft.length / 2)
    const paragraphBreaks = [...draft.matchAll(/\n{2,}/g)].map((match) => Number(match.index) + match[0].length).filter((position) => position > 0 && position < draft.length)
    const nearestParagraph = paragraphBreaks.reduce((nearest, position) => Math.abs(position - fallbackPosition) < Math.abs(nearest - fallbackPosition) ? position : nearest, fallbackPosition)
    const position = selectedPosition > 0 && selectedPosition < draft.length ? selectedPosition : nearestParagraph
    const nextNumber = chapters.reduce((max, chapter) => Math.max(max, Number(chapter.id) || 0), 0) + 1
    setSplitPosition(position)
    setSplitTitle(`第 ${nextNumber} 章`)
    setSplitOpen(true)
  }

  async function confirmSplit(event) {
    event.preventDefault()
    if (!splitTitle.trim() || !onSplitChapter) return
    setSplitLoading(true)
    const success = await onSplitChapter(splitPosition, splitTitle)
    setSplitLoading(false)
    if (success) setSplitOpen(false)
  }

  function restoreHistory(snapshot) {
    if (snapshot === undefined || snapshot === draft) return
    flushPendingHistory()
    const snapshotIndex = historyRef.current.past.lastIndexOf(snapshot)
    if (snapshotIndex >= 0) {
      const newerSnapshots = [...historyRef.current.past.slice(snapshotIndex + 1), draft].reverse()
      historyRef.current.past = historyRef.current.past.slice(0, snapshotIndex)
      historyRef.current.future = newerSnapshots
    } else {
      historyRef.current.future.push(draft)
    }
    setHistoryVersion((version) => version + 1)
    onDraftChange(snapshot)
    setHistoryOpen(false)
    onNotify('已恢复这次编辑快照')
  }

  const frequentWords = useMemo(() => {
    if (!draft.trim()) return []
    const counts = new Map()
    try {
      if (typeof Intl !== 'undefined' && Intl.Segmenter) {
        const segmenter = new Intl.Segmenter('zh-CN', { granularity: 'word' })
        for (const part of segmenter.segment(draft)) {
          const word = String(part.segment || '').trim()
          if (part.isWordLike && word.length >= 2 && /[\u3400-\u9fffA-Za-z]/.test(word)) counts.set(word, (counts.get(word) || 0) + 1)
        }
      }
    } catch {
      // 浏览器没有 Intl.Segmenter 时使用下面的简易切分。
    }
    if (!counts.size) {
      for (const word of draft.match(/[\u3400-\u9fff]{2,4}/g) || []) counts.set(word, (counts.get(word) || 0) + 1)
    }
    return [...counts.entries()].filter(([, count]) => count > 1).sort((left, right) => right[1] - left[1] || right[0].length - left[0].length).slice(0, 16)
  }, [draft])

  function locateFrequentWord(word) {
    const index = draft.toLowerCase().indexOf(String(word).toLowerCase())
    if (index < 0) return
    setFrequencyOpen(false)
    setSearchOpen(true)
    setSearchQuery(word)
    requestAnimationFrame(() => {
      const textarea = textareaRef.current
      if (!textarea) return
      textarea.focus()
      textarea.setSelectionRange(index, index + word.length)
    })
  }

  async function extractMemories(targetChapter = displayChapter, { automatic = false } = {}) {
    const chapter = targetChapter?.id == null ? displayChapter : targetChapter
    const isCurrentChapter = String(chapter.id) === String(displayChapter.id)
    if (!project?.id || !chapter?.id || (isCurrentChapter && !draft.trim()) || memoryLoading) {
      if (isCurrentChapter && !draft.trim()) onNotify('先写一点正文，再整理本章记忆')
      return
    }
    if (isCurrentChapter && draftStatus !== 'saved' && !automatic) {
      try {
        await onSave?.({ silent: true })
      } catch {
        onNotify('正文保存失败，尚未整理本章记忆')
        return
      }
    }
    setMemoryLoading(true)
    try {
      const response = await api.extractChapterMemories(project.id, chapter.id)
      if (response.status !== 'completed') {
        onNotify(response.message || (automatic ? '章节已完成，但自动整理记忆未完成' : '作品记忆整理未完成'))
        return
      }
      const candidates = (response.candidates || []).map((candidate, index) => ({
        ...candidate,
        id: `candidate-${chapter.id}-${index}`,
        sourceChapterId: chapter.id,
        selected: true,
      }))
      if (!candidates.length) {
        onNotify(automatic ? '章节已完成，本章没有需要新增的长期记忆' : '本章没有整理出新的长期记忆')
        return
      }
      setMemoryCandidates(candidates)
      setMemoryReviewOpen(true)
      if (automatic) onNotify(`章节已完成 · 已整理 ${candidates.length} 条待确认记忆`)
    } catch (error) {
      onNotify(error.message || (automatic ? '章节已完成，但自动整理记忆失败' : '作品记忆整理失败'))
    } finally {
      setMemoryLoading(false)
    }
  }

  async function toggleChapterCompletion(chapter) {
    const nextState = chapter.state === 'done' ? 'draft' : 'done'
    setMenuOpenId(null)
    if (nextState === 'done' && String(chapter.id) === String(displayChapter.id) && draftStatus !== 'saved') {
      try {
        await onSave?.({ silent: true })
      } catch {
        onNotify('正文保存失败，暂未标记完成')
        return
      }
    }
    const updated = await onUpdateChapterState?.(chapter, nextState)
    if (updated && nextState === 'done') {
      onNotify('章节已完成，正在整理长期记忆…')
      await extractMemories(updated, { automatic: true })
    }
  }

  async function saveMemoryCandidates() {
    const selected = memoryCandidates.filter((candidate) => candidate.selected).map(({ id, selected, ...candidate }) => candidate)
    if (!selected.length) {
      onNotify('请至少选择一条候选记忆')
      return
    }
    setMemoryLoading(true)
    const saved = await onConfirmStoryMemories?.(selected)
    setMemoryLoading(false)
    if (saved) setMemoryReviewOpen(false)
  }

  function updateMemoryCandidate(id, field, value) {
    setMemoryCandidates((current) => current.map((candidate) => candidate.id === id ? { ...candidate, [field]: value } : candidate))
  }

  function openEditorSkill(skill, command) {
    const textarea = textareaRef.current
    const selectionStart = textarea?.selectionStart ?? draft.length
    const selectionEnd = textarea?.selectionEnd ?? selectionStart
    onOpenSkill?.(skill, command, {
      projectId: project.id,
      projectType: project.type,
      genre: project.genre,
      style: project.style || '',
      premise: project.tone || '',
      preferredWritingSkill: project.type === '短篇' ? 'story-short-write' : 'story-long-write',
      chapterId: displayChapter.id,
      chapterTitle: displayChapter.title,
      selectionStart,
      selectionEnd,
      selectedText: draft.slice(selectionStart, selectionEnd).slice(0, 20000),
      sourceText: draft,
    })
  }

  function appendLocalCommandResult(commandText, resultText) {
    const id = `local-${Date.now()}`
    setAssistantMessages((current) => [...current.slice(-18),
      { id: `${id}-user`, role: 'user', text: commandText },
      {
        id,
        role: 'agent',
        status: 'completed',
        text: resultText,
        durationMs: 0,
        statusMessage: '已在本地执行命令',
        events: [{ id: `${id}:command`, type: 'lifecycle', label: '已在本地执行命令', status: 'completed' }],
      },
    ])
    setAssistantInput('')
    setAssistantAttachments([])
    setAssistantSuggestion(null)
  }

  async function runLocalAssistantCommand(message) {
    const command = parseSlashCommand(message)
    if (!command || !localAgentCommands.has(command.name)) return false
    if (command.name === 'quit') {
      setAssistantOpen(false)
      setAssistantInput('')
      setAssistantSuggestion(null)
      return true
    }
    if (command.name === 'settings') {
      setAssistantInput('')
      setAssistantSuggestion(null)
      onOpenSettings?.()
      return true
    }
    if (command.name === 'new') {
      await clearAssistant()
      setAssistantInput('')
      setAssistantAttachments([])
      setAssistantSuggestion(null)
      return true
    }
    if (command.name === 'undo') {
      undoDraft()
      appendLocalCommandResult(message, '已执行正文撤销。')
      return true
    }
    if (command.name === 'apply') {
      const run = [...assistantMessages].reverse().find((item) => {
        const result = item.response?.result || {}
        return item.role === 'agent' && !item.applied && (result.edit_proposal?.revised_text || result.output)
      })
      if (!run) throw new Error('当前没有可应用的正文建议')
      const result = run.response?.result || {}
      await applyAssistantRevision(run, result.edit_proposal?.revised_text || result.output)
      setAssistantInput('')
      setAssistantAttachments([])
      setAssistantSuggestion(null)
      return true
    }
    if (command.name === 'chapter') {
      const target = resolveSelection(chapters, command.argument, '章节')
      await selectEditorChapter(target)
      appendLocalCommandResult(message, `已切换到《${target.title}》。`)
      return true
    }
    if (command.name === 'use') {
      const target = resolveSelection(projects, command.argument, '作品')
      await onOpenProject?.(target)
      appendLocalCommandResult(message, `已切换到《${target.title}》。`)
      return true
    }
    if (command.name === 'help') {
      appendLocalCommandResult(message, editorAgentCommands.map((item) => `${item.usage}　${item.description}`).join('\n'))
      return true
    }
    if (command.name === 'context') {
      const threshold = resolveWebCompactionThreshold(agentContextWindow, agentCompaction)
      const state = agentCompaction.enabled !== false && agentCompaction.strategy !== 'off' ? 'Auto-compact on' : 'Auto-compact off'
      const summary = assistantThread?.contextSummary
        ? `${assistantThread.contextSummary.slice(0, 1200)}${assistantThread.contextSummary.length > 1200 ? '\n…' : ''}`
        : '尚未生成滚动摘要。'
      appendLocalCommandResult(message, `${agentContextLabel}\n${state} · Context-full\n触发阈值：${compactTokenCount(threshold)} Tokens\n最近原文保留：${compactTokenCount(agentCompaction.keepRecentTokens || 20000)} Tokens\n已压缩：${assistantThread?.compactedTurnCount || 0} 轮\n\n${summary}`)
      return true
    }
    if (command.name === 'compact') {
      if (!assistantThread?.id) throw new Error('当前会话还没有可压缩的对话')
      const options = parseCompactCommandArgs(command.argument)
      const response = await api.compactAgentThread(assistantThread.id, options)
      setAssistantThread(response.thread)
      const result = response.result || {}
      appendLocalCommandResult(message, result.status === 'compacted'
        ? `Context compacted · ${result.compactedTurns} 轮已写入滚动摘要，保留 ${result.keptTurnCount} 轮最近对话。`
        : result.reason || '当前没有可压缩的较早对话。')
      return true
    }
    if (command.name === 'model') {
      if (command.argument) {
        const updated = await updateAgentSetting('model', command.argument)
        if (updated) appendLocalCommandResult(message, `Model switched · ${command.argument}`)
        else setAssistantInput('')
      } else {
        appendLocalCommandResult(message, `当前模型：${agentModel || 'default'}\n使用 /models 查看可用模型，或 /model <名称> 切换。`)
      }
      return true
    }
    if (command.name === 'models') {
      const response = await api.getModels()
      const models = response.models || []
      setAgentModels(models)
      appendLocalCommandResult(message, models.length ? models.map((model) => `${model === agentModel ? '●' : '○'} ${model}`).join('\n') : '当前连接没有返回可用模型。')
      return true
    }
    if (command.name === 'tools') {
      appendLocalCommandResult(message, [
        'read_story_skill　读取 Story Skill 与参考文件',
        'list_story_files　浏览 PostgreSQL 作品工作区',
        'read_story_file　读取 PostgreSQL 作品文件',
        'write_story_file　创建或更新作品文件',
        'edit_story_file　精确修改一份作品文件',
        'request_user_input　渲染可选择问题',
        'submit_story_result　提交最终结果',
      ].join('\n'))
      return true
    }
    if (command.name === 'memory') {
      setRailTab('记忆')
      const activeMemories = storyMemories.filter((item) => item.status !== 'archived')
      appendLocalCommandResult(message, `已打开作品记忆 · ${activeMemories.length} 条\n这些记忆会由写作上下文分层读取；候选记忆仍需你确认后才会持久化。`)
      return true
    }
    if (command.name === 'status') {
      const effort = reasoningOptionLabel(agentReasoningEffort)
      appendLocalCommandResult(message, `作品：${project.title}\n章节：${displayChapter.title}\n正文：${wordCount.toLocaleString()} 字\n模型：${agentModel || '默认模型'}\n思考强度：${effort}`)
      return true
    }
    if (command.name === 'chapters') {
      appendLocalCommandResult(message, chapters.map((chapter, index) => `${String(index + 1).padStart(2, '0')}　${String(chapter.id) === String(displayChapter.id) ? '● ' : ''}${chapter.title}　${chapter.words || 0} 字`).join('\n') || '当前作品还没有章节。')
      return true
    }
    if (command.name === 'projects') {
      appendLocalCommandResult(message, projects.map((item, index) => `${String(index + 1).padStart(2, '0')}　${String(item.id) === String(project.id) ? '● ' : ''}${item.title}　${item.type} · ${item.genre}`).join('\n') || '当前还没有作品。')
      return true
    }
    if (command.name === 'skills') {
      const storySkills = skills.filter((skill) => skill.name?.startsWith('story') || skill.source === 'market')
      appendLocalCommandResult(message, storySkills.length ? storySkills.map((skill) => `${skill.status === 'ready' ? '●' : '○'} ${skill.displayName || skill.name}　${skill.description || skill.status}`).join('\n') : '当前没有可用的 Story Skills。')
      return true
    }
    if (command.name === 'tasks') {
      const response = await api.getAiTasks(project.id)
      const tasks = response.tasks || []
      appendLocalCommandResult(message, tasks.length ? tasks.slice(0, 20).map((task) => `${task.id}　${task.status}　${task.skill || 'story'}\n${task.message || ''}`).join('\n\n') : '当前作品还没有 Agent 任务。')
      return true
    }
    if (command.name === 'task') {
      if (!command.argument) throw new Error('请提供任务 ID')
      const response = await api.getAiTask(command.argument)
      const task = response.task
      appendLocalCommandResult(message, `任务：${task.id}\n状态：${task.status}\nSkill：${task.skill || 'story'}\n指令：${task.message || ''}\n${task.error || task.statusMessage || ''}`)
      return true
    }
    if (command.name === 'cancel') {
      const taskId = command.argument || assistantTaskIdRef.current
      if (!taskId) throw new Error('没有可取消的任务，请提供任务 ID')
      const response = await api.cancelAiTask(taskId)
      appendLocalCommandResult(message, `任务 ${response.task.id} 当前状态：${response.task.status}`)
      return true
    }
    if (command.name === 'retry') {
      const fallbackTask = [...assistantMessages].reverse().find((item) => item.role === 'agent' && ['failed', 'cancelled'].includes(item.status) && item.taskId)
      const taskId = command.argument || fallbackTask?.taskId
      if (!taskId) throw new Error('没有可重试的失败任务，请提供任务 ID')
      const response = await api.retryAiTask(taskId)
      appendLocalCommandResult(message, `任务已重新排队：${response.task.id}`)
      return true
    }
    if (command.name === 'rename') {
      if (!assistantThread?.id) throw new Error('当前还没有可重命名的会话')
      if (!command.argument) throw new Error('请提供新的会话标题')
      const response = await api.updateAgentThread(assistantThread.id, { title: command.argument })
      setAssistantThread(response.thread)
      appendLocalCommandResult(message, `Session renamed · ${response.thread.title}`)
      return true
    }
    if (command.name === 'queue') {
      throw new Error('当前没有正在运行的轮次；/queue 仅用于追加运行中的指令')
    }
    if (command.name === 'confirm') {
      const response = await api.getWritingAssistantSession()
      if (!response.session?.proposal) throw new Error('当前没有待确认的建书方案')
      const created = await api.confirmWritingAssistant(response.session.id, response.session.proposal)
      await onOpenProject?.(created.project)
      appendLocalCommandResult(message, `《${created.project.title}》已创建并打开。`)
      return true
    }
    if (command.name === 'draft') {
      appendLocalCommandResult(message, draft ? `${draft.slice(0, 2400)}${draft.length > 2400 ? `\n\n…（共 ${draft.length} 字符）` : ''}` : '当前章节还没有正文。')
      return true
    }
    if (command.name === 'history') {
      const history = assistantMessages.filter((item) => item.role === 'user').slice(-8)
      appendLocalCommandResult(message, history.length ? history.map((item, index) => `${index + 1}. ${item.text}`).join('\n') : '当前还没有对话历史。')
      return true
    }
    return false
  }

  async function submitAssistantAnswer(run, response) {
    const threadId = assistantThread?.id
    const turnId = run?.turnId
    const answer = String(response?.text || response || '').trim()
    const answers = response?.answers && typeof response.answers === 'object' ? response.answers : { answer }
    if (!threadId || !turnId || !answer || assistantRunning || assistantLoading) return
    const startedAt = performance.now()
    const requestId = run.id
    const controller = new AbortController()
    assistantClockStartedAtRef.current = startedAt
    assistantAbortRef.current = controller
    assistantTaskIdRef.current = run.taskId || null
    assistantTurnIdRef.current = turnId
    setAssistantRunning(true)
    setAssistantElapsedMs(0)
    const answeredAt = new Date().toISOString()
    setAssistantMessages((current) => current.map((item) => item.id === requestId
      ? {
        ...item,
        status: 'running',
        response: null,
        text: '',
        items: (item.items || []).map((timelineItem) => (
          timelineItem.type === 'requestUserInput' && timelineItem.status === 'inProgress'
            ? { ...timelineItem, status: 'completed', response: answers, completedAt: answeredAt }
            : timelineItem
        )),
        reasoningHistory: item.reasoningSummary
          ? [...(item.reasoningHistory || []), {
            id: `${turnId}:reasoning:${Math.max(1, Number(item.reasoningHistory?.length || 0) + 1)}`,
            summary: item.reasoningSummary,
          }]
          : item.reasoningHistory || [],
        reasoningSummary: '',
        statusMessage: '已确认补充信息，正在继续执行',
        activityPhase: 'queued',
        activityPhaseStartedAt: answeredAt,
        lastActivityAt: answeredAt,
        lastStreamAt: null,
        streamState: 'connecting',
        durationMs: 0,
      }
      : item))
    try {
      const resumed = await api.answerAgentTurn(threadId, turnId, answers, { signal: controller.signal })
      const task = resumed.task
      assistantTaskIdRef.current = task.id
      await monitorAssistantTurn(threadId, turnId, task.id, requestId, controller, startedAt)
    } catch (error) {
      if (error?.name !== 'AbortError') {
        setAssistantMessages((current) => current.map((item) => item.id === requestId ? { ...item, status: 'failed', text: error.message || 'Agent 回答提交失败。' } : item))
      }
    } finally {
      if (assistantAbortRef.current === controller) {
        assistantAbortRef.current = null
        assistantTaskIdRef.current = null
        assistantTurnIdRef.current = null
        setAssistantRunning(false)
      }
    }
  }

  async function submitAssistantFollowup(response) {
    const answer = Object.values(
      response?.answers && typeof response.answers === 'object' ? response.answers : {},
    ).find((value) => typeof value === 'string' && value.trim())
    const message = String(answer || response?.text || response || '').trim()
    if (!message) return
    await submitAssistant(null, message)
  }

  async function regenerateAssistant(run) {
    const threadId = assistantThread?.id
    const turnId = run?.turnId
    if (!threadId || !turnId || assistantRunning || assistantLoading) return
    const previousRun = { ...run }
    const startedAt = performance.now()
    const controller = new AbortController()
    assistantClockStartedAtRef.current = startedAt
    assistantAbortRef.current = controller
    assistantTaskIdRef.current = run.taskId || null
    assistantTurnIdRef.current = turnId
    setAssistantRunning(true)
    setAssistantElapsedMs(0)
    setAssistantMessages((current) => current.map((item) => item.id === run.id ? {
      ...item,
      status: 'running',
      text: '',
      response: null,
      events: [],
      plan: [],
      progress: 0,
      statusMessage: '正在重新生成回复',
      activityPhase: 'queued',
      activityPhaseStartedAt: new Date().toISOString(),
      lastActivityAt: new Date().toISOString(),
      lastStreamAt: null,
      streamState: 'connecting',
      reasoningSummary: '',
      reasoningHistory: [],
      inputHistory: [],
      durationMs: 0,
    } : item))
    try {
      const regenerated = await api.regenerateAgentTurn(threadId, turnId, { signal: controller.signal })
      const task = regenerated.task
      assistantTaskIdRef.current = task.id
      setAssistantMessages((current) => current.map((item) => item.id === run.id ? {
        ...item,
        taskId: task.id,
        turnId,
        status: 'running',
        items: regenerated.turn?.items || [],
        events: regenerated.turn ? agentTurnEvents(regenerated.turn) : task.events || [],
        plan: regenerated.turn?.plan || [],
        progress: task.progress || 0,
        statusMessage: task.statusMessage || '正在重新生成回复',
      } : item))
      await monitorAssistantTurn(threadId, turnId, task.id, run.id, controller, startedAt)
    } catch (error) {
      if (error?.name !== 'AbortError') {
        setAssistantMessages((current) => current.map((item) => item.id === run.id ? previousRun : item))
        onNotify(error.message || '重新生成失败，原回复已保留')
      }
    } finally {
      if (assistantAbortRef.current === controller) {
        assistantAbortRef.current = null
        assistantTaskIdRef.current = null
        assistantTurnIdRef.current = null
        setAssistantElapsedMs(performance.now() - startedAt)
        setAssistantRunning(false)
      }
    }
  }

  async function submitAssistantSteer(message) {
    const threadId = assistantThread?.id
    const turnId = assistantTurnIdRef.current
    if (!threadId || !turnId) {
      onNotify('当前运行还没有可追加指令的轮次')
      return
    }
    const clientId = `steer-${Date.now()}-${Math.random().toString(36).slice(2)}`
    const optimistic = {
      id: clientId,
      role: 'user',
      text: message,
      turnId,
      steer: true,
      steerStatus: 'pending',
    }
    setAssistantMessages((current) => [...current, optimistic])
    setAssistantInput('')
    setAssistantSuggestion(null)
    try {
      const response = await api.steerAgentTurn(threadId, turnId, {
        message,
        expectedTurnId: turnId,
        idempotencyKey: clientId,
      })
      if (response?.input?.id) {
        setAssistantMessages((current) => {
          const hasServerMessage = current.some((item) => item.id === response.input.id)
          if (hasServerMessage) {
            return current
              .filter((item) => item.id !== clientId)
              .map((item) => item.id === response.input.id
                ? { ...item, steerStatus: response.input.status }
                : item)
          }
          return current.map((item) => item.id === clientId ? {
              ...item,
              id: response.input.id,
              steerStatus: response.input.status,
            } : item)
        })
      }
    } catch (error) {
      setAssistantMessages((current) => current.filter((item) => item.id !== clientId))
      setAssistantInput((current) => current || message)
      onNotify(error.message || '追加指令提交失败')
    }
  }

  async function submitAssistant(event, quickMessage = '') {
    event?.preventDefault()
    const message = String(quickMessage || assistantInput).trim()
    if (!message || assistantLoading || draftLoading) return
    if (assistantAwaitingInput && !assistantRunning) {
      onNotify('请先完成 Agent 上方的选项，再开始新的任务')
      return
    }
    if (assistantRunning) {
      const runningCommand = parseSlashCommand(message)
      if (runningCommand?.name === 'cancel') {
        stopAssistant()
        setAssistantInput('')
        setAssistantSuggestion(null)
        return
      }
      if (runningCommand?.name === 'queue') {
        if (!runningCommand.argument) {
          onNotify('请在 /queue 后提供追加指令')
          return
        }
        await submitAssistantSteer(runningCommand.argument)
        return
      }
      await submitAssistantSteer(message)
      return
    }
    try {
      if (await runLocalAssistantCommand(message)) return
    } catch (error) {
      onNotify(error.message || '命令执行失败')
      return
    }
    const slashCommand = parseSlashCommand(message)
    const requestMode = slashCommand?.name === 'plan' ? 'plan' : agentMode
    const command = slashCommand?.name === 'plan'
      ? {
        message: slashCommand.argument || '分析当前章节与作品工作区，给出分步骤执行方案，暂不写入或修改数据。',
        skill: `story-${project?.type === '短篇' ? 'short' : 'long'}-analyze`,
      }
      : resolveEditorAgentCommand(message, project)
    const explicitCommand = message.startsWith('/')
    const modeSkill = slashCommand?.name === 'plan'
      ? command.skill
      : !explicitCommand && agentMode === 'review'
      ? 'story-review'
      : !explicitCommand && agentMode === 'plan'
        ? `story-${project?.type === '短篇' ? 'short' : 'long'}-analyze`
        : command.skill
    // 联网是工具权限，不能覆盖 /write 等命令已经选定的 Story Skill。
    const effectiveSkill = modeSkill
    const useMultiAgent = requestMode === 'plan'
      || /review|analyze|scan|诊断|分析|规划|审阅|评审/.test(effectiveSkill || '')
      || message.length > 160
    const textarea = textareaRef.current
    const selectionStart = textarea?.selectionStart ?? draft.length
    const selectionEnd = textarea?.selectionEnd ?? selectionStart
    const selectedText = draft.slice(selectionStart, selectionEnd)
    const editRequested = isEditorAgentEdit(command.message, effectiveSkill)
    const requestId = `agent-${Date.now()}-${Math.random().toString(36).slice(2)}`
    const startedAt = performance.now()
    const attachedFiles = assistantAttachments.map(({ key, name, kind, content, reference }) => ({ key, name, kind, content, ...(reference ? { reference } : {}) }))
    const source = {
      chapterId: displayChapter.id,
      chapterTitle: displayChapter.title,
      mode: requestMode,
      multiAgent: useMultiAgent,
      sourceText: draft,
      selectionStart,
      selectionEnd,
      selectedText,
      attachedFiles: attachedFiles.map(({ name, kind }) => ({ name, kind })),
    }
    const userMessage = { id: `${requestId}-user`, role: 'user', text: message }
    const submittedAt = new Date().toISOString()
    const runMessage = {
      id: requestId,
      role: 'agent',
      status: 'running',
      text: '',
      source,
      mode: requestMode,
      editRequested,
      requestedSkill: effectiveSkill,
      statusMessage: '正在提交任务',
      activityPhase: 'queued',
      activityPhaseStartedAt: submittedAt,
      lastActivityAt: submittedAt,
      lastStreamAt: null,
      streamState: 'connecting',
    }
    setAssistantMessages((current) => [...current.slice(-18), userMessage, runMessage])
    setAssistantInput('')
    setAssistantAttachments([])
    setAssistantSuggestion(null)
    setAssistantRunning(true)
    setAssistantElapsedMs(0)
    assistantClockStartedAtRef.current = startedAt
    const controller = new AbortController()
    let createdTaskId = null
    let createdTurnId = null
    assistantAbortRef.current = controller
    try {
      const thread = assistantThread || (await api.createAgentThread(project.id, displayChapter.id)).thread
      if (controller.signal.aborted) return
      setAssistantThread(thread)
      const created = await api.createAgentTurn(thread.id, {
        message: command.message,
        skill: effectiveSkill,
        payload: {
          project_id: project.id,
          chapter_id: displayChapter.id,
          project_type: project.type,
          genre: project.genre,
          style: project.style || '',
          premise: project.tone || '',
          preferred_writing_skill: project.type === '短篇' ? 'story-short-write' : 'story-long-write',
          chapter_title: displayChapter.title,
          content: selectedText || draft,
          source_text: draft,
          selected_text: selectedText,
          attached_files: attachedFiles,
          collaboration_mode: requestMode,
          multi_agent: useMultiAgent,
          selection_start: selectionStart,
          selection_end: selectionEnd,
          reviewable_edit: editRequested,
          tool_policy: {
            mutateStoryData: requestMode === 'build' ? 'allow' : 'propose',
            deleteStoryData: 'deny',
          },
        },
        idempotencyKey: requestId,
      }, { signal: controller.signal })
      let task = created.task
      const turn = created.turn
      createdTaskId = task.id
      createdTurnId = turn.id
      assistantTaskIdRef.current = task.id
      assistantTurnIdRef.current = turn.id
      setAssistantMessages((current) => current.map((item) => item.id === requestId ? {
        ...item,
        turnId: turn.id,
        taskId: task.id,
        items: turn.items || [],
        events: agentTurnEvents(turn),
        plan: turn.plan || [],
        progress: task.progress || 0,
        statusMessage: task.statusMessage || item.statusMessage,
        activityPhase: task.activityPhase || item.activityPhase,
        activityPhaseStartedAt: task.activityPhaseStartedAt || item.activityPhaseStartedAt,
        lastActivityAt: task.lastActivityAt || item.lastActivityAt,
      } : item))
      await monitorAssistantTurn(thread.id, turn.id, task.id, requestId, controller, startedAt)
    } catch (error) {
      const durationMs = performance.now() - startedAt
      const cancelled = error?.name === 'AbortError'
      if (!cancelled) {
        setAssistantMessages((current) => current.map((item) => item.id === requestId ? {
          ...item,
          status: 'failed',
          text: error.message || 'Agent 执行失败。',
          durationMs,
        } : item))
      }
    } finally {
      if (assistantAbortRef.current === controller) {
        assistantAbortRef.current = null
        if (assistantTaskIdRef.current && assistantTaskIdRef.current === createdTaskId) assistantTaskIdRef.current = null
        if (assistantTurnIdRef.current === createdTurnId) assistantTurnIdRef.current = null
        setAssistantElapsedMs(performance.now() - startedAt)
        setAssistantRunning(false)
      }
    }
  }

  function applyStreamedTask(task, requestId, startedAt, turn = null, { streamState = 'live' } = {}) {
    const terminal = ['completed', 'failed', 'cancelled'].includes(task.status)
    const response = task.result
    const artifactApplication = task.artifactApplication || response?.result?.artifacts_applied
    if (terminal && artifactApplication?.applied === true && !artifactSyncRef.current.has(task.id)) {
      artifactSyncRef.current.add(task.id)
      if (artifactApplication.fileChanges?.length) setRailTab(artifactRailTab(artifactApplication))
      void onArtifactsApplied?.(artifactApplication)
    }
    setAssistantMessages((current) => current.map((item) => item.role === 'agent' && (item.id === requestId || item.taskId === task.id) ? {
      ...item,
      taskId: task.id,
      turnId: turn?.id || item.turnId,
      status: terminal
        ? task.status === 'completed' ? response?.status || 'completed' : task.status
        : task.status,
      response: response === null && ['queued', 'running'].includes(task.status) ? null : response || item.response,
      text: terminal
        ? task.status === 'completed' ? agentResponseText(response) : task.error || task.statusMessage || '任务未完成。'
        : typeof task.partialOutput === 'string' && task.partialOutput.length >= String(item.text || '').length
          ? task.partialOutput
          : item.text,
      items: turn ? reconcileAgentTurnItems(item.items, turn.items) : item.items || [],
      events: turn ? agentTurnEvents(turn) : task.events || item.events || [],
      plan: turn?.plan || item.plan || [],
      progress: task.progress || 0,
      statusMessage: task.statusMessage || '',
      activityPhase: task.activityPhase || item.activityPhase || '',
      activityPhaseStartedAt: task.activityPhaseStartedAt || item.activityPhaseStartedAt || null,
      lastActivityAt: task.lastActivityAt || item.lastActivityAt || null,
      lastStreamAt: Date.now(),
      streamState: terminal ? 'idle' : streamState,
      reasoningSummary: terminal
        ? typeof task.reasoningSummary === 'string' ? task.reasoningSummary : item.reasoningSummary || ''
        : typeof task.reasoningSummary === 'string' && task.reasoningSummary.length >= String(item.reasoningSummary || '').length
          ? task.reasoningSummary
          : item.reasoningSummary || '',
      reasoningHistory: Array.isArray(task.reasoningHistory) ? task.reasoningHistory : item.reasoningHistory || [],
      inputHistory: Array.isArray(task.inputHistory) ? task.inputHistory : item.inputHistory || [],
      usage: task.usage || item.usage || null,
      usageHistory: Array.isArray(task.usageHistory) ? task.usageHistory : item.usageHistory || [],
      artifactPreview: task.artifactPreview || null,
      artifactApplication: task.artifactApplication || item.artifactApplication || null,
      durationMs: terminal ? agentTaskDurationMs(task) : performance.now() - startedAt,
    } : item))
    return terminal
  }

  async function monitorAssistantTurn(threadId, turnId, taskId, requestId, controller, startedAt) {
    let latestTurn = null
    // Coalesce streamed deltas so dense bursts (especially thinking deltas)
    // render as a few state updates per animation frame instead of one full
    // transcript re-render per model token. Deltas are keyed per event+item so
    // merging stays semantically identical to applying them one by one.
    const pendingDeltas = new Map()
    let pendingChars = 0
    let flushScheduled = false
    const flushPendingDeltas = () => {
      if (!pendingDeltas.size) return
      const entries = [...pendingDeltas.entries()]
      pendingDeltas.clear()
      pendingChars = 0
      const itemUpdates = []
      let outputAccum = ''
      let reasoningAccum = ''
      for (const [key, delta] of entries) {
        const separator = key.indexOf('|')
        const type = key.slice(0, separator)
        const itemId = key.slice(separator + 1)
        itemUpdates.push({ type, itemId, delta })
        if (type === 'item/reasoning/summaryTextDelta') reasoningAccum += delta
        else outputAccum += delta
      }
      if (!outputAccum && !reasoningAccum) return
      const activityAt = Date.now()
      setAssistantMessages((current) => current.map((item) => item.role === 'agent' && (item.id === requestId || item.turnId === turnId) ? {
        ...item,
        text: outputAccum ? `${item.text || ''}${outputAccum}` : item.text,
        reasoningSummary: reasoningAccum ? `${item.reasoningSummary || ''}${reasoningAccum}` : item.reasoningSummary,
        statusMessage: outputAccum ? '正在生成回复' : '模型正在处理',
        activityPhase: outputAccum ? 'output' : 'reasoning',
        activityPhaseStartedAt: item.activityPhase === (outputAccum ? 'output' : 'reasoning')
          ? item.activityPhaseStartedAt
          : new Date(activityAt).toISOString(),
        lastActivityAt: new Date(activityAt).toISOString(),
        lastStreamAt: activityAt,
        streamState: 'live',
        items: itemUpdates.reduce((items, update) => applyAgentItemStreamEvent(items, update.type, {
          turnId,
          itemId: update.itemId,
          delta: update.delta,
        }), item.items || []),
      } : item))
    }
    const scheduleDeltaFlush = () => {
      if (flushScheduled) return
      flushScheduled = true
      requestAnimationFrame(() => {
        flushScheduled = false
        flushPendingDeltas()
      })
    }
    const queueDelta = (type, itemId, delta) => {
      const key = `${type}|${itemId}`
      pendingDeltas.set(key, `${pendingDeltas.get(key) || ''}${delta}`)
      pendingChars += delta.length
      // Under a throttled/hidden tab requestAnimationFrame can stall; bound the
      // buffer so a long thinking phase never accumulates unbounded memory.
      if (pendingChars >= 100_000) {
        flushScheduled = false
        flushPendingDeltas()
        return
      }
      scheduleDeltaFlush()
    }
    const turnFinished = (turn) => Boolean(turn?.task && (
      ['completed', 'failed', 'cancelled'].includes(turn.task.status)
      || turn.task.status === 'waiting_input'
    ))
    const updateStreamState = (streamState, updates = {}) => {
      setAssistantMessages((current) => current.map((item) => item.role === 'agent'
        && (item.id === requestId || item.turnId === turnId) ? {
          ...item,
          streamState,
          ...updates,
        } : item))
    }
    const pollLatestTurn = async (streamState = 'polling') => {
      latestTurn = (await api.getAgentTurn(threadId, turnId, { signal: controller.signal })).turn
      if (latestTurn?.task) applyStreamedTask(latestTurn.task, requestId, startedAt, latestTurn, { streamState })
      return turnFinished(latestTurn)
    }
    let reconnectAttempt = 0
    while (!controller.signal.aborted && !turnFinished(latestTurn)) {
      const streamController = new AbortController()
      const abortStream = () => streamController.abort()
      controller.signal.addEventListener('abort', abortStream, { once: true })
      let lastStreamFrameAt = Date.now()
      let watchdogBusy = false
      let reconnectRequested = false
      let watchdogFinished = false
      const watchdog = window.setInterval(() => {
        if (watchdogBusy || streamController.signal.aborted || controller.signal.aborted
          || Date.now() - lastStreamFrameAt < 25_000) return
        watchdogBusy = true
        updateStreamState('checking')
        void pollLatestTurn('polling')
          .then((finished) => {
            watchdogFinished = finished
            if (!finished) {
              reconnectRequested = true
              updateStreamState('reconnecting')
            }
            streamController.abort()
          })
          .catch(() => {
            if (!controller.signal.aborted) updateStreamState('polling')
          })
          .finally(() => { watchdogBusy = false })
      }, 5_000)
      try {
        await api.streamAgentTurn(threadId, turnId, {
          signal: streamController.signal,
          onEvent: (event, payload) => {
            lastStreamFrameAt = Date.now()
            reconnectAttempt = 0
            if (event === 'turn/heartbeat' && payload?.turnId === turnId) {
              setAssistantMessages((current) => current.map((item) => item.role === 'agent'
                && (item.id === requestId || item.turnId === turnId) ? {
                  ...item,
                  statusMessage: payload.statusMessage || item.statusMessage,
                  activityPhase: payload.activityPhase || item.activityPhase,
                  lastStreamAt: Date.now(),
                  streamState: 'live',
                } : item))
              return
            }
            if (event === 'turn/activity' && payload?.turnId === turnId && payload.phase) {
              setAssistantMessages((current) => current.map((item) => item.role === 'agent'
                && (item.id === requestId || item.turnId === turnId) ? {
                  ...item,
                  statusMessage: payload.message || item.statusMessage,
                  activityPhase: payload.phase,
                  activityPhaseStartedAt: payload.occurredAt || new Date().toISOString(),
                  lastActivityAt: payload.occurredAt || new Date().toISOString(),
                  lastStreamAt: Date.now(),
                  streamState: 'live',
                } : item))
              return
            }
            if (['item/started', 'item/completed'].includes(event) && payload?.turnId === turnId && payload.item) {
              flushPendingDeltas()
              const activityAt = new Date().toISOString()
              const itemPhase = payload.item.type === 'reasoning'
                ? 'reasoning'
                : ['agentMessage', 'plan'].includes(payload.item.type)
                  ? 'output'
                  : ['dynamicToolCall', 'collabAgentToolCall'].includes(payload.item.type)
                    ? event === 'item/started' ? 'tool' : 'model_waiting'
                    : null
              setAssistantMessages((current) => current.map((item) => item.role === 'agent' && (item.id === requestId || item.turnId === turnId) ? {
                ...item,
                items: applyAgentItemStreamEvent(item.items, event, payload),
                ...(itemPhase ? {
                  activityPhase: itemPhase,
                  activityPhaseStartedAt: activityAt,
                  lastActivityAt: activityAt,
                } : {}),
                lastStreamAt: Date.now(),
                streamState: 'live',
              } : item))
              return
            }
            if (['item/agentMessage/delta', 'item/plan/delta'].includes(event) && payload?.turnId === turnId && typeof payload.delta === 'string') {
              queueDelta(event, payload.itemId, payload.delta)
              return
            }
            if (event === 'item/reasoning/summaryTextDelta' && payload?.turnId === turnId && typeof payload.delta === 'string') {
              queueDelta(event, payload.itemId, payload.delta)
              return
            }
            // Every non-delta event flushes pending deltas first to preserve order.
            flushPendingDeltas()
            if (event === 'turn/plan/updated' && payload?.turnId === turnId) {
              setAssistantMessages((current) => current.map((item) => item.role === 'agent' && (item.id === requestId || item.turnId === turnId) ? {
                ...item,
                plan: Array.isArray(payload.plan) ? payload.plan : item.plan || [],
                lastStreamAt: Date.now(),
                streamState: 'live',
              } : item))
              return
            }
            if (event === 'turn/steer/accepted' && payload?.turnId === turnId && payload?.input?.text) {
              setAssistantMessages((current) => {
                const existing = current.some((item) => item.id === payload.input.id
                  || (item.steer === true && item.turnId === turnId && item.text === payload.input.text))
                if (existing) {
                  return current.map((item) => item.id === payload.input.id
                    || (item.steer === true && item.turnId === turnId && item.text === payload.input.text)
                    ? { ...item, steerStatus: payload.input.status }
                    : item)
                }
                return [...current, {
                  id: payload.input.id,
                  role: 'user',
                  text: payload.input.text,
                  turnId,
                  steer: true,
                  steerStatus: payload.input.status,
                }]
              })
              return
            }
            if (event === 'turn/steered' && payload?.turnId === turnId) {
              const steeredAt = new Date().toISOString()
              setAssistantMessages((current) => current.map((item) => item.role === 'agent'
                && (item.id === requestId || item.turnId === turnId) ? {
                  ...item,
                  status: 'running',
                  text: '',
                  response: null,
                  reasoningSummary: '',
                  statusMessage: '已应用追加指令，正在重新规划',
                  activityPhase: 'queued',
                  activityPhaseStartedAt: steeredAt,
                  lastActivityAt: steeredAt,
                  lastStreamAt: Date.now(),
                  streamState: 'live',
                } : item))
              return
            }
            if (!event.startsWith('turn/') || !payload?.turn) return
            latestTurn = payload.turn
            if (event === 'turn/started' && ['queued', 'running'].includes(latestTurn.task?.status)) {
              setAssistantMessages((current) => current.map((item) => item.role === 'agent'
                && (item.id === requestId || item.turnId === turnId) ? {
                  ...item,
                  text: '',
                  reasoningSummary: '',
                } : item))
            }
            if (latestTurn.task) applyStreamedTask(latestTurn.task, requestId, startedAt, latestTurn)
            if (turnFinished(latestTurn)) streamController.abort()
          },
        })
      } catch (error) {
        if (controller.signal.aborted) throw error
        if (error?.name !== 'AbortError' && !turnFinished(latestTurn)) {
          updateStreamState('checking')
          try {
            watchdogFinished = await pollLatestTurn('polling')
          } catch {
            updateStreamState('reconnecting')
          }
        }
      } finally {
        window.clearInterval(watchdog)
        controller.signal.removeEventListener('abort', abortStream)
        flushPendingDeltas()
      }
      if (watchdogFinished || turnFinished(latestTurn)) break
      reconnectAttempt += 1
      if (!reconnectRequested) updateStreamState('reconnecting')
      await waitForAgentPoll(Math.min(5_000, 500 * (2 ** Math.min(reconnectAttempt, 4))), controller.signal)
    }
    return latestTurn
  }

  function stopAssistant() {
    const taskId = assistantTaskIdRef.current
    const turnId = assistantTurnIdRef.current
    const threadId = assistantThread?.id
    if (threadId && turnId) void api.interruptAgentTurn(threadId, turnId).catch(() => undefined)
    else if (taskId) void api.cancelAiTask(taskId).catch(() => undefined)
    assistantAbortRef.current?.abort()
    setAssistantMessages((current) => current.map((item) => item.role === 'agent' && item.taskId === taskId ? {
      ...item,
      status: 'cancelled',
      text: '已停止本次运行。',
    } : item))
    setAssistantRunning(false)
  }

  async function clearAssistant() {
    const taskId = assistantTaskIdRef.current
    const activeTurnId = assistantTurnIdRef.current
    if (assistantThread?.id && activeTurnId) void api.interruptAgentTurn(assistantThread.id, activeTurnId).catch(() => undefined)
    else if (taskId) void api.cancelAiTask(taskId).catch(() => undefined)
    assistantAbortRef.current?.abort()
    assistantAbortRef.current = null
    assistantTaskIdRef.current = null
    assistantTurnIdRef.current = null
    setAssistantMessages([])
    setAssistantHistoryOpen(false)
    const threadId = assistantThread?.id
    setAssistantThread(null)
    setAssistantRunning(false)
    setAssistantElapsedMs(0)
    setAssistantInput('')
    if (threadId) {
      try {
        await api.archiveAgentThread(threadId)
        onNotify('已新建 Agent 会话')
      } catch (error) {
        onNotify(error.message || 'Agent 会话归档失败')
      }
    }
  }

  async function applyAssistantRevision(run, reviewedText) {
    const content = String(reviewedText || '').trim()
    if (!content || run.applied) return
    const source = run.source || {}
    if (String(source.chapterId ?? '') !== String(displayChapter.id)) {
      onNotify('这份修改属于其他章节，无法应用到当前正文')
      return
    }
    const hasSelection = Number(source.selectionEnd) > Number(source.selectionStart) && Boolean(source.selectedText)
    const sourceMatches = hasSelection
      ? draft.slice(source.selectionStart, source.selectionEnd) === source.selectedText
      : draft === source.sourceText
    if (!sourceMatches) {
      onNotify('正文已发生变化，这份 Agent 修改已过期')
      return
    }
    try {
      await onCreateHistory?.(draft, { awaitSave: true })
    } catch {
      onNotify('应用前快照保存失败，已取消修改')
      return
    }
    const before = draft
    const next = hasSelection
      ? `${draft.slice(0, source.selectionStart)}${content}${draft.slice(source.selectionEnd)}`
      : content
    commitDraftChange(next)
    onAiApplied?.({ chapterId: displayChapter.id, content: before, runId: run.response?.run_id || run.id })
    setAssistantMessages((current) => current.map((item) => item.id === run.id ? { ...item, applied: true } : item))
    onNotify(hasSelection ? '已应用选中的 Agent 修改，可一键恢复' : '已应用 Agent 修改，可一键恢复')
  }

  async function applyAssistantArtifacts(run) {
    if (!run?.taskId || !run.artifactPreview) return
    try {
      const response = await api.applyAiTaskArtifacts(run.taskId)
      setAssistantMessages((current) => current.map((item) => item.taskId === run.taskId ? {
        ...item,
        artifactPreview: null,
        artifactApplication: response.application || response.task?.artifactApplication || null,
      } : item))
      if (response.application?.fileChanges?.length) setRailTab(artifactRailTab(response.application))
      await onArtifactsApplied?.(response.application)
      onNotify(response.application?.summary || '资料变更已写入')
    } catch (error) {
      onNotify(error.message || '资料变更写入失败')
    }
  }

  async function exportChapter() {
    const filename = `${project?.title || '章节'} - ${displayChapter.title || '未命名'}.txt`
    try {
      const result = await saveTextDocument({ fileName: filename, content: draft })
      if (result.saved) onNotify('章节已导出为 TXT')
    } catch (error) {
      onNotify(error.message || '章节导出失败')
    }
  }

  async function exportProject() {
    if (onExportBook) {
      await onExportBook()
      return
    }
    if (!project?.id || !chapters.length || localExportingBook) return
    setLocalExportingBook(true)
    onNotify('正在整理全书正文')
    try {
      if (draftStatus !== 'saved') await onSave({ silent: true })
      const drafts = await Promise.all(chapters.map((chapter) => api.getChapterDraft(project.id, chapter.id)))
      const content = chapters.map((chapter, index) => `${chapter.title}\n\n${drafts[index]?.content || ''}`.trimEnd()).join('\n\n\n')
      const result = await saveTextDocument({ fileName: `${project.title || '未命名作品'} - 全书.txt`, content })
      if (result.saved) onNotify(`已导出全书 · ${chapters.length} 章`)
    } catch (error) {
      onNotify(error.message || '全书导出失败')
    } finally {
      setLocalExportingBook(false)
    }
  }

  function startInlineTitleEdit() {
    if (draftLoading || activeWorkspaceFile) return
    setInlineTitleDraft(displayChapter.title || '')
    setInlineTitleEditing(true)
    requestAnimationFrame(() => {
      inlineTitleInputRef.current?.focus()
      inlineTitleInputRef.current?.select()
    })
  }

  async function commitInlineTitleEdit() {
    if (!inlineTitleEditing) return
    const nextTitle = inlineTitleDraft.trim()
    setInlineTitleEditing(false)
    if (nextTitle && nextTitle !== displayChapter.title) {
      await onRenameChapter?.(displayChapter, nextTitle)
    }
  }

  function cancelInlineTitleEdit() {
    setInlineTitleEditing(false)
    setInlineTitleDraft('')
  }

  const activeDocText = activeWorkspaceFile ? activeWorkspaceFile.content : draft
  const activeWordCount = activeWorkspaceFile ? activeDocText.replace(/\s/g, '').length : wordCount
  const readMinutes = Math.max(1, Math.round(activeWordCount / 400))
  const activeDocStatus = activeWorkspaceFile ? activeWorkspaceFile.status : draftStatus
  const activeDocLoading = activeWorkspaceFile ? activeWorkspaceFile.loading : draftLoading
  const activeDocStatusText = activeWorkspaceFile?.readOnly
    ? '只读元信息'
    : ({
      saved: '已自动保存',
      dirty: '有未保存更改',
      saving: '正在自动保存',
      error: '保存失败，点击重试',
    }[activeDocStatus] || '已自动保存')
  const saveBusy = activeDocStatus === 'saving'
  const workspaceFileCount = useMemo(() => countTreeFiles(workspaceTree), [workspaceTree])
  const matchedIdeas = ideas.filter((idea) => idea.projectId === project?.id || !idea.projectId)
  const projectForeshadows = foreshadows.filter((item) => item.projectId === project?.id)
  const storyFilePath = (idea) => (idea.tags || []).find((tag) => String(tag).startsWith('文件:'))?.slice(3) || ''
  const storyFileIdeas = sortIdeas(matchedIdeas.filter((idea) => storyFilePath(idea)))
  const outlineIdeas = sortIdeas(matchedIdeas.filter((idea) => idea.folder === '大纲' || /大纲/.test(`${idea.label}`)))
  const characterIdeas = sortIdeas(matchedIdeas.filter((idea) => idea.folder === '人物' || /人物|角色|主角|配角/.test(`${idea.label}`)))
  const termIdeas = sortIdeas(matchedIdeas.filter((idea) => !outlineIdeas.some((outline) => outline.id === idea.id)
    && !characterIdeas.some((character) => character.id === idea.id)
    && (['世界观', '设定', '追踪'].includes(idea.folder) || /词条|设定|世界|地点|规则|关系|追踪|时间线/.test(`${idea.label}${idea.title}`))))
  const outlineEntries = [
    ...outlineIdeas,
    ...chapters
      .filter((chapter) => String(chapter.outline || '').trim()
        && !outlineIdeas.some((idea) => idea.title === chapter.title && idea.label === '章节大纲'))
      .map((chapter) => ({
        id: `chapter-outline:${chapter.id}`,
        title: chapter.title,
        body: chapter.outline,
        label: '章节大纲',
        folder: '大纲',
        tags: ['章节大纲'],
        color: 'yellow',
        chapterId: chapter.id,
        updatedAt: chapter.updatedAt,
      })),
  ]
  const railTitle = railTab === '目录'
    ? `章节目录 · ${chapters.length}`
    : railTab === '大纲'
      ? `大纲 · ${outlineEntries.length}`
      : railTab === '人物'
        ? `人物 · ${characterIdeas.length}`
        : railTab === '设定'
          ? `设定 · ${termIdeas.length}`
          : railTab === '文件'
            ? `本地文件 · ${workspaceFileCount}`
          : railTab === '伏笔'
            ? `伏笔 · ${projectForeshadows.length}`
            : railTab === '记忆'
              ? `作品记忆 · ${storyMemories.filter((item) => item.status !== 'archived').length}`
              : railTab
  const availableAgentModels = [...new Set([...(agentModel ? [agentModel] : []), ...agentModels])]
  const agentModelOptions = [
    { value: '', label: '默认模型', description: '使用连接设置中的默认模型', badge: '默认' },
    ...availableAgentModels.map((model) => ({ value: model, label: model, description: '通过当前 API 连接提供' })),
  ]
  const availableAgentReasoningOptions = reasoningOptionsForCapabilities(agentModelCapabilities)
  const agentSessionUsage = assistantMessages
    .filter((message) => message.role === 'agent')
    .reduce((total, run) => {
      const usage = agentRunTokenUsage(run)
      total.inputTokens += usage.inputTokens
      total.outputTokens += usage.outputTokens
      total.cachedInputTokens += usage.cachedInputTokens
      total.reasoningTokens += usage.reasoningTokens
      total.estimated ||= usage.estimated
      return total
    }, { inputTokens: 0, outputTokens: 0, cachedInputTokens: 0, reasoningTokens: 0, estimated: false })
  const latestAgentRun = [...assistantMessages].reverse().find((message) => message.role === 'agent')
  const latestAgentRunId = latestAgentRun?.id || null
  const assistantActivity = assistantRunning && latestAgentRun
    ? describeAgentActivity(latestAgentRun, {
      elapsedMs: assistantElapsedMs,
      now: Date.now(),
      reasoningEffort: agentReasoningEffort,
    })
    : null
  const latestUserMessage = [...assistantMessages].reverse().find((message) => message.role === 'user' && !message.steer)?.text?.trim() || '等待你的下一步指示'
  const assistantAwaitingInput = Boolean(latestAgentRun && agentRunEffectiveStatus(latestAgentRun) === 'needs_input')
  const goalStatusLabel = assistantRunning ? '执行中' : assistantAwaitingInput ? '等待选择' : '就绪'
  // Context gauge reflects the LATEST execution's prompt footprint, not the
  // thread-cumulative `task.usage` (which grows across turns and would exceed
  // the window). Cached reads genuinely occupy the window (input+cached are
  // disjoint in this stack); cache *write* tokens are a separate production
  // cost and are deliberately excluded.
  const lastAttemptUsage = (Array.isArray(latestAgentRun?.usageHistory) ? latestAgentRun.usageHistory : [])
    .filter((entry) => entry?.usage && typeof entry.usage === 'object')
    .at(-1)
  const lastAttemptTokens = lastAttemptUsage
    ? Math.max(0, Number(lastAttemptUsage.usage.input_tokens || 0))
      + Math.max(0, Number(lastAttemptUsage.usage.cached_input_tokens || 0))
    : null
  const agentContextUsed = Math.max(0, lastAttemptTokens ?? estimateStoryContextTokens(assistantMessages, draft))
  const agentContextPercent = Math.min(100, Math.round((agentContextUsed / Math.max(100, agentContextWindow)) * 100))
  const agentContextLabel = `上下文已使用 ${agentContextPercent}% · ${compactTokenCount(agentContextUsed)} / ${compactTokenCount(agentContextWindow)} Tokens`
  const agentFileOptions = [
    {
      key: `project:${project.id}`,
      name: `${project.title}.story.md`,
      kind: '作品设定',
      description: `${project.type} · ${project.genre} · 作品设定`,
      reference: { type: 'project', id: project.id },
    },
    ...chapters.map((chapter) => ({
      key: `chapter:${chapter.id}`,
      name: `${String(chapter.id).padStart(2, '0')}-${chapter.title}.md`,
      kind: '章节正文',
      description: `${String(chapter.id) === String(displayChapter.id) ? '当前章节 · ' : ''}${chapter.words || 0} 字`,
      chapterId: chapter.id,
      reference: { type: 'chapter', id: chapter.id },
    })),
    ...matchedIdeas.map((idea) => ({
      key: `idea:${idea.id}`,
      name: idea.title,
      kind: idea.label || '灵感卡片',
      description: `${idea.pinned ? '已置顶 · ' : ''}${(idea.tags || []).slice(0, 3).join('、') || '创作资料'}`,
      reference: { type: 'idea', id: idea.id },
    })),
    ...projectForeshadows.map((item) => ({
      key: `foreshadow:${item.id}`,
      name: item.title,
      kind: '伏笔',
      description: `${item.status || '未设置'} · 重要度 ${item.importance || 3}`,
      reference: { type: 'foreshadow', id: item.id },
    })),
    ...storyMemories.filter((item) => item.status !== 'archived').map((item) => ({
      key: `memory:${item.id}`,
      name: item.title,
      kind: '作品记忆',
      description: `${item.type || '记忆'} · 重要度 ${item.importance || 3}`,
      reference: { type: 'memory', id: item.id },
    })),
  ]
  const suggestionQuery = assistantSuggestion?.query || ''
  const agentSkillCommands = skills
    .filter((skill) => skill.name?.startsWith('story') || skill.source === 'market')
    .map((skill) => ({
      name: `skill:${skill.name}`,
      usage: skill.name,
      description: skill.source === 'market' ? `社区 Skill · ${skill.displayName || skill.name}` : skill.description || '运行这个 Story Skill',
      insertText: `/skill ${skill.name} `,
      kind: 'skill',
      status: skill.status,
    }))
  const filteredAgentCommands = [...editorAgentCommands, ...agentSkillCommands]
    .filter((command) => !suggestionQuery || command.name.includes(suggestionQuery) || command.description.includes(suggestionQuery) || command.aliases?.some((alias) => alias.includes(suggestionQuery)))
    .slice(0, 40)
  const filteredAgentFiles = agentFileOptions
    .filter((file) => !suggestionQuery || `${file.name} ${file.kind} ${file.description}`.toLowerCase().includes(suggestionQuery))
    .slice(0, 40)
  const anchorIdeas = matchedIdeas.filter((idea) => idea.pinned || /剧情|冲突|场景|线索|锚点/.test(`${idea.label}${idea.title}${(idea.tags || []).join('')}`)).slice(0, 4)
  const searchCount = searchQuery.trim() ? (activeDocText.toLowerCase().match(new RegExp(searchQuery.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi')) || []).length : 0
  const splitBefore = draft.slice(0, splitPosition).trim()
  const splitAfter = draft.slice(splitPosition).trim()
  const editorTabs = openChapterIds.map((id) => chapters.find((chapter) => String(chapter.id) === String(id))).filter(Boolean)

  function openForeshadowEditor(target = null) {
    setForeshadowTarget(target)
    setForeshadowOpen(true)
  }

  function startWorkspaceResize(side, event) {
    if (readingMode || window.matchMedia('(max-width: 1050px)').matches) return
    if (side === 'chapter' && !chapterRailOpen) return
    if (side === 'assistant' && !assistantOpen) return
    event.preventDefault()
    event.currentTarget.setPointerCapture(event.pointerId)
    workspaceResizeRef.current = { side }
  }

  function resizeWorkspace(event) {
    const side = workspaceResizeRef.current?.side
    const layout = editorLayoutRef.current
    if (!side || !layout) return
    const bounds = layout.getBoundingClientRect()
    setWorkspaceWidths((current) => {
      if (side === 'chapter') {
        const rightReserve = assistantOpen ? current.assistant : 44
        const maximum = Math.max(220, Math.min(420, bounds.width - rightReserve - 430))
        return { ...current, chapter: Math.round(Math.min(maximum, Math.max(220, event.clientX - bounds.left))) }
      }
      const leftReserve = chapterRailOpen ? current.chapter : 0
      const maximum = Math.max(320, Math.min(520, bounds.width - leftReserve - 430))
      return { ...current, assistant: Math.round(Math.min(maximum, Math.max(320, bounds.right - event.clientX))) }
    })
  }

  function stopWorkspaceResize(event) {
    if (!workspaceResizeRef.current) return
    workspaceResizeRef.current = null
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId)
  }

  function nudgeWorkspace(side, event) {
    if (!['ArrowLeft', 'ArrowRight'].includes(event.key)) return
    event.preventDefault()
    const screenDirection = event.key === 'ArrowRight' ? 1 : -1
    setWorkspaceWidths((current) => side === 'chapter'
      ? { ...current, chapter: Math.min(420, Math.max(220, current.chapter + screenDirection * 20)) }
      : { ...current, assistant: Math.min(520, Math.max(320, current.assistant - screenDirection * 20)) })
  }

  const effectiveWritingAids = writingAids || { paragraphIndent: false, paperTone: 'clean', chapterTargetWords: 2000 }
  const chapterTargetWords = Number(effectiveWritingAids.chapterTargetWords) || 0
  const chapterTargetPercent = chapterTargetWords > 0 ? Math.min(100, Math.round((wordCount / chapterTargetWords) * 100)) : 0
  const chapterTargetReached = chapterTargetWords > 0 && wordCount >= chapterTargetWords

  return <>
    <div className={`page editor-page ${readingMode ? 'reading-mode' : ''} ${chapterRailOpen ? '' : 'chapter-hidden'} ${assistantOpen ? '' : 'assistant-hidden'}`}>
      <div className="editor-document-tabs" aria-label="已打开文档">
        <button type="button" className="mobile-chapter-button icon-button" aria-label="打开章节目录" title="打开章节目录" onClick={() => setMobileRailOpen(true)}><PanelLeft size={16} /></button>
        {!chapterRailOpen && !readingMode && typeof onToggleChapterRail === 'function' && (
          <button
            type="button"
            className="editor-rail-reopen-btn icon-button"
            aria-label="展开章节与资料栏"
            title="展开章节与资料栏"
            onClick={onToggleChapterRail}
          >
            <PanelLeft size={15} />
          </button>
        )}
        <div className="editor-tabs-strip">
          {editorTabs.map((chapter) => {
            const current = !activeWorkspaceFile && String(chapter.id) === String(displayChapter.id)
            return <div className={`editor-document-tab ${current ? 'active' : ''}`} key={chapter.id}>
              <button type="button" className="editor-document-tab-main" onClick={() => selectEditorChapter(chapter)} disabled={draftLoading && !current}>
                <FileText size={13} />
                <span>{chapter.title}</span>
              </button>
              <button type="button" className="editor-tab-close" aria-label={`关闭 ${chapter.title}`} title="关闭标签" onClick={(event) => closeEditorTab(event, chapter)}><X size={12} /></button>
            </div>
          })}
          {activeWorkspaceFile && (
            <div className="editor-document-tab active workspace-file-tab" key={`file:${activeWorkspaceFile.path}`}>
              <button type="button" className="editor-document-tab-main" title={activeWorkspaceFile.path}>
                <FileCode2 size={13} />
                <span>{activeWorkspaceFile.name}</span>
                {activeWorkspaceFile.status === 'dirty' && <i className="tab-dirty-dot" aria-label="未保存" />}
              </button>
              <button type="button" className="editor-tab-close" aria-label={`关闭 ${activeWorkspaceFile.name}`} title="返回章节" onClick={closeWorkspaceFileTab}><X size={12} /></button>
            </div>
          )}
          <button type="button" className="editor-new-tab" aria-label="新建章节" title="新建章节" onClick={onNewChapter}><Plus size={15} /></button>
        </div>

        <div className="editor-tabs-actions">
          {!activeWorkspaceFile && lastAiRestore && String(lastAiRestore.chapterId) === String(displayChapter.id) && (
            <button className="ai-restore-button" onClick={() => { commitDraftChange(lastAiRestore.content); onAiRestored?.(); onNotify('已恢复应用 AI 修改前的正文') }}><Undo2 size={13} />恢复 AI 修改前</button>
          )}
          <button
            className="editor-status"
            onClick={() => activeDocStatus === 'error' && (activeWorkspaceFile ? saveWorkspaceFile() : onSave())}
            title={activeDocStatus === 'error' ? '点击重试保存' : activeDocStatusText}
          >
            <span className={activeDocStatus === 'saved' ? 'saved-dot' : 'unsaved-dot'} />
            {activeDocLoading ? '载入中' : activeDocStatusText}
          </button>
          <div className="editor-actions">
            {!activeWorkspaceFile && <>
              <button className="icon-button" aria-label="导出本章" title="导出本章" onClick={exportChapter}><Download size={16} /></button>
              <button className="icon-button" aria-label="导出全书" title="导出全书" disabled={exportingBook || draftLoading} onClick={exportProject}>{exportingBook ? <LoaderCircle size={16} className="spin" /> : <BookOpen size={16} />}</button>
            </>}
            <button
              className="dark-button save-button"
              disabled={activeDocLoading || saveBusy || Boolean(activeWorkspaceFile?.readOnly)}
              onClick={() => activeWorkspaceFile ? void saveWorkspaceFile() : void onSave()}
              title={`保存 (${formatShortcut('s')})`}
            >
              {saveBusy ? <LoaderCircle size={14} className="spin" /> : <Check size={14} />}
              {saveBusy ? '保存中' : '保存'}
            </button>
            {!assistantOpen && (
              <button
                type="button"
                className="editor-ai-reopen-btn"
                aria-label={`展开${ASSISTANT_NAME}`}
                title={`展开${ASSISTANT_NAME} AI 助手`}
                onClick={() => setAssistantOpen(true)}
              >
                <Bot size={15} />
                <span>{ASSISTANT_NAME}</span>
              </button>
            )}
          </div>
        </div>
      </div>

      <div
        className="editor-layout"
        ref={editorLayoutRef}
        style={{ '--chapter-panel-width': `${workspaceWidths.chapter}px`, '--assistant-panel-width': `${workspaceWidths.assistant}px` }}
      >
        {mobileRailOpen && <button type="button" className="mobile-rail-scrim" aria-label="关闭章节目录" onClick={() => setMobileRailOpen(false)} />}
        <aside className={`chapter-rail ${mobileRailOpen ? 'mobile-open' : ''}`}>
          <div className="rail-tabs" role="tablist" aria-label="作品资料">
            {[
              { label: '目录', icon: List },
              { label: '文件', icon: FolderOpen },
              { label: '大纲', icon: BookMarked },
              { label: '人物', icon: UsersRound },
              { label: '设定', icon: Tags },
              { label: '伏笔', icon: Pin },
              { label: '记忆', icon: BrainCircuit },
            ].map(({ label, icon: Icon }) => <button key={label} role="tab" aria-selected={railTab === label} className={railTab === label ? 'active' : ''} onClick={() => setRailTab(label)}><Icon size={13} /><span>{label}</span></button>)}
          </div>
          <div className="rail-header">
            <strong>{railTitle}</strong>
            <div className="rail-header-actions">
              {railTab === '目录' && <>
                <button className={`icon-button small ${unfinishedOnly ? 'active' : ''}`} aria-label="只看未完成章节" title={unfinishedOnly ? '显示全部章节' : '只看未完成章节'} onClick={() => setUnfinishedOnly((value) => !value)}><CheckSquare2 size={15} /></button>
                <button className="icon-button small" aria-label="切换章节排序" title={chapterOrder === 'asc' ? '当前正序，点击倒序' : '当前倒序，点击正序'} onClick={() => setChapterOrder((order) => order === 'asc' ? 'desc' : 'asc')}><ArrowUpDown size={15} /></button>
              </>}
              {railTab === '文件' && <>
                <button type="button" className="icon-button small" aria-label="刷新工作区目录" title="刷新本地目录" disabled={workspaceTreeLoading} onClick={() => void refreshWorkspaceTree({ notifyOnError: true })}><RefreshCw size={14} className={workspaceTreeLoading ? 'spin' : ''} /></button>
                {isDesktopShell() && workspaceRoot && (
                  <button type="button" className="icon-button small" aria-label="在文件管理器中打开" title="在文件管理器中打开工作区" onClick={() => void onRevealPath?.(workspaceRoot)}><FolderTree size={14} /></button>
                )}
              </>}
              <button
                className="icon-button small"
                aria-label={railTab === '目录' ? '新建章节' : railTab === '文件' ? '新建本地文件' : railTab === '伏笔' ? '新增伏笔' : railTab === '记忆' ? '整理本章记忆' : '新增资料'}
                title={railTab === '目录' ? '新建章节' : railTab === '文件' ? '新建本地文件' : railTab === '伏笔' ? '新增伏笔' : railTab === '记忆' ? '整理本章记忆' : '新增资料'}
                onClick={() => railTab === '目录' ? onNewChapter() : railTab === '文件' ? openNewWorkspaceFileModal() : railTab === '伏笔' ? openForeshadowEditor() : railTab === '记忆' ? extractMemories() : setIdeaPickerOpen(true)}
              >
                {railTab === '记忆' && memoryLoading ? <LoaderCircle size={15} className="spin" /> : railTab === '文件' ? <FilePlus2 size={15} /> : <Plus size={15} />}
              </button>
              {typeof onToggleChapterRail === 'function' && (
                <button type="button" className="icon-button small desktop-rail-collapse-btn" aria-label="收起章节与资料栏" title="收起章节与资料栏" onClick={onToggleChapterRail}><PanelLeft size={14} /></button>
              )}
              <button type="button" className="icon-button small mobile-rail-close" aria-label="关闭章节目录" onClick={() => setMobileRailOpen(false)}><X size={16} /></button>
            </div>
          </div>
          {railTab === '目录' && <div className="chapter-list">
            {visibleChapters.map((chapter) => {
              const current = !activeWorkspaceFile && String(chapter.id) === String(displayChapter.id)
              return <div key={chapter.id} className={`chapter-item-wrap ${current ? 'current' : ''}`}>
                <button className={`chapter-item ${current ? 'current' : ''}`} onClick={() => selectEditorChapter(chapter)} disabled={draftLoading && !current}>
                  <span className="chapter-number">{String(chapter.id).padStart(2, '0')}</span>
                  <span className="chapter-name">{chapter.title}</span>
                  <span className="chapter-words">{chapter.words} 字 · {chapter.state === 'done' ? '已完成' : '草稿'}</span>
                </button>
                <button className="chapter-menu-btn" aria-label="章节操作" title="章节操作" onClick={(event) => { event.stopPropagation(); setMenuOpenId(menuOpenId === chapter.id ? null : chapter.id) }}><MoreHorizontal size={14} /></button>
                {menuOpenId === chapter.id && <div className="chapter-menu" role="menu"><button onClick={() => startRename(chapter)}>重命名</button><button onClick={() => void toggleChapterCompletion(chapter)}>{chapter.state === 'done' ? '恢复为草稿' : '标记为完成'}</button><button className="danger" onClick={() => { setDeleteTarget(chapter); setMenuOpenId(null) }}>删除</button></div>}
              </div>
            })}
          </div>}
          {railTab === '文件' && (
            <div className="rail-file-list ws-tree-container">
              {workspaceTreeLoading && !workspaceTree.length ? (
                <div className="rail-empty-block"><LoaderCircle size={20} className="spin" /><p>正在读取本地目录…</p></div>
              ) : workspaceTree.length ? (
                <WorkspaceFileTree
                  nodes={workspaceTree}
                  expandedDirs={expandedDirs}
                  activeFilePath={activeWorkspaceFile?.path || ''}
                  activeChapterId={displayChapter.id}
                  workspaceRoot={workspaceRoot}
                  onToggleDir={toggleWorkspaceDir}
                  onOpenFile={openWorkspaceFileNode}
                  onRevealNode={revealWorkspaceNode}
                  onDeleteFile={(node) => setDiskFileDeleteTarget(node)}
                />
              ) : (
                <div className="rail-empty-block">
                  <FolderOpen size={22} />
                  <p>工作区暂无文本文件</p>
                  <button type="button" onClick={openNewWorkspaceFileModal}>新建第一个文件</button>
                </div>
              )}
            </div>
          )}
          {railTab === '大纲' && <div className="rail-outline-list">{outlineEntries.length ? outlineEntries.map((item, index) => <button key={item.id} onClick={() => setMaterialViewing(item)}><span>{String(index + 1).padStart(2, '0')}</span><strong>{item.title}</strong><small>{item.label || '大纲'}</small></button>) : <div className="rail-empty-block"><BookMarked size={22} /><p>还没有已落库的大纲</p><small>让 Agent 生成大纲并确认写入，或在「文件」栏创建大纲文档。</small></div>}</div>}
          {railTab === '人物' && <div className="rail-entity-list">{characterIdeas.length ? characterIdeas.map((idea) => <button key={idea.id} onClick={() => setMaterialViewing(idea)}><span className="entity-dot coral" /><span><strong>{idea.title}</strong><small>{idea.body.slice(0, 42)}</small></span></button>) : <div className="rail-empty-block"><UsersRound size={22} /><p>还没有人物卡</p><button onClick={() => setIdeaPickerOpen(true)}>从素材库添加</button></div>}</div>}
          {railTab === '设定' && <div className="rail-entity-list">{termIdeas.length ? termIdeas.map((idea) => <button key={idea.id} onClick={() => setMaterialViewing(idea)}><span className="entity-dot teal" /><span><strong>{idea.title}</strong><small>{idea.body.slice(0, 42)}</small></span></button>) : <div className="rail-empty-block"><Tags size={22} /><p>还没有作品设定</p><button onClick={() => setIdeaPickerOpen(true)}>从素材库添加</button></div>}</div>}
          {railTab === '记忆' && <div className="rail-memory-list">{storyMemories.filter((item) => item.status !== 'archived').length ? storyMemories.filter((item) => item.status !== 'archived').map((memory) => <button key={memory.id} className="rail-memory-item" onClick={() => setMemoryEditing(memory)}><span className={`memory-type-dot ${memory.type}`} /><span><strong>{memory.title}</strong><small>{memory.characterName ? `${memory.characterName} · ` : ''}{memory.content.slice(0, 46)}</small></span><em>{memory.importance || 3}</em></button>) : <div className="rail-empty-block"><BrainCircuit size={22} /><p>还没有确认的作品记忆</p><button onClick={() => void extractMemories()} disabled={memoryLoading}>{memoryLoading ? '整理中…' : '整理本章记忆'}</button></div>}</div>}
          {railTab === '伏笔' && <div className="rail-foreshadow-list">{projectForeshadows.length ? projectForeshadows.map((item) => <button key={item.id} className="rail-foreshadow-item" onClick={() => openForeshadowEditor(item)}><span className={`foreshadow-status-dot ${item.status}`} /><span className="rail-foreshadow-copy"><strong>{item.title}</strong><small>{item.category || '未分类'} · {item.status === 'resolved' ? '已回收' : item.status === 'planted' ? '已埋入' : item.status === 'abandoned' ? '已放弃' : '计划中'}</small></span><span className="foreshadow-importance" title={`重要性 ${item.importance || 3}`}>{item.importance || 3}</span></button>) : <div className="rail-empty-block"><Pin size={22} /><p>还没有登记伏笔</p><button onClick={() => openForeshadowEditor()}>新增第一个伏笔</button></div>}</div>}
        </aside>

        <div className="workspace-resizer chapter-resizer" role="separator" tabIndex={0} aria-label="调整章节栏宽度" aria-orientation="vertical" aria-valuemin="220" aria-valuemax="420" aria-valuenow={workspaceWidths.chapter} onKeyDown={(event) => nudgeWorkspace('chapter', event)} onPointerDown={(event) => startWorkspaceResize('chapter', event)} onPointerMove={resizeWorkspace} onPointerUp={stopWorkspaceResize} onPointerCancel={stopWorkspaceResize} />

        <section className={`writing-canvas ${effectiveWritingAids.paperTone === 'warm' ? 'paper-warm' : ''}`}>
          <div className="writing-toolbar">
            {!activeWorkspaceFile && <>
              <div className="toolbar-group">
                <button className="toolbar-button" aria-label="撤销" title={`撤销 (${formatShortcut('z')})`} onClick={undoDraft} disabled={!historyRef.current.past.length}><Undo2 size={15} /></button>
                <button className="toolbar-button" aria-label="重做" title={`重做 (${formatShortcut('z', { shift: true })})`} onClick={redoDraft} disabled={!historyRef.current.future.length}><Redo2 size={15} /></button>
                <button className="toolbar-button" aria-label="历史记录" title="历史记录" onClick={() => setHistoryOpen(true)}><History size={15} /></button>
              </div>
              <span className="toolbar-divider" />
            </>}
            <div className="toolbar-group">
              <div className="editor-style-anchor" ref={styleMenuRef}>
                <button className={`toolbar-button ${styleMenuOpen || editorFontSize !== 16 || editorLineHeight !== 2.05 || effectiveWritingAids.paperTone === 'warm' || effectiveWritingAids.paragraphIndent ? 'active' : ''}`} aria-label="正文样式" aria-expanded={styleMenuOpen} title="调整字号、行距、纸色、首行缩进与单章目标" onClick={() => { setMoreToolsOpen(false); setStyleMenuOpen((open) => !open) }}><Type size={16} /></button>
                {styleMenuOpen && <div className="editor-style-menu" role="dialog" aria-label="正文样式设置">
                  <div className="editor-style-menu-heading"><strong>正文与写作体验</strong><button type="button" aria-label="关闭正文样式" onClick={() => setStyleMenuOpen(false)}><X size={13} /></button></div>
                  <p className="editor-style-note">仅调整编辑区显示与进度，不改动正文内容。</p>
                  <span>字号</span>
                  <div className="editor-style-options">{EDITOR_FONT_SIZES.map((option) => <button type="button" key={option.value} className={editorFontSize === option.value ? 'active' : ''} onClick={() => { onPreferencesChange({ fontSize: option.value }); onNotify(`正文字号已切换为${option.label}`) }}>{option.label}</button>)}</div>
                  <span>行距</span>
                  <div className="editor-style-options">{EDITOR_LINE_HEIGHTS.map((option) => <button type="button" key={option.value} className={editorLineHeight === option.value ? 'active' : ''} onClick={() => { onPreferencesChange({ lineHeight: option.value }); onNotify(`正文行距已切换为${option.label}`) }}>{option.label}</button>)}</div>
                  {onWritingAidsChange && <>
                    <span>纸张色调</span>
                    <div className="editor-style-options two-col">
                      {PAPER_TONES.map((tone) => (
                        <button
                          type="button"
                          key={tone.value}
                          className={effectiveWritingAids.paperTone === tone.value ? 'active' : ''}
                          onClick={() => { onWritingAidsChange({ paperTone: tone.value }); onNotify(`纸张色调已切换为${tone.label}`) }}
                        >
                          {tone.label}
                        </button>
                      ))}
                    </div>
                    <span>段落首行缩进</span>
                    <div className="editor-style-options two-col">
                      <button type="button" className={!effectiveWritingAids.paragraphIndent ? 'active' : ''} onClick={() => { onWritingAidsChange({ paragraphIndent: false }); onNotify('已关闭段首缩进') }}>齐头排版</button>
                      <button type="button" className={effectiveWritingAids.paragraphIndent ? 'active' : ''} onClick={() => { onWritingAidsChange({ paragraphIndent: true }); onNotify('已开启段首缩进 2 字') }}>首行缩进 2 字</button>
                    </div>
                    <span>单章目标字数</span>
                    <div className="editor-style-options target-grid">
                      {CHAPTER_TARGET_WORD_OPTIONS.map((value) => (
                        <button
                          type="button"
                          key={value}
                          className={chapterTargetWords === value ? 'active' : ''}
                          onClick={() => {
                            onWritingAidsChange({ chapterTargetWords: value })
                            onNotify(value > 0 ? `单章目标已设为 ${value.toLocaleString()} 字` : '已隐藏单章目标进度')
                          }}
                        >
                          {value === 0 ? '关闭' : `${value / 1000}k`}
                        </button>
                      ))}
                    </div>
                  </>}
                  {!activeWorkspaceFile && /\*\*[^*\n]+\*\*|_[^_\n]+_/.test(draft) && <button type="button" className="editor-clean-markers" onClick={cleanInlineMarkdownMarkers}><Wand2 size={13} />清理正文中的 ** / _ 标记</button>}
                </div>}
              </div>
              <button className={`toolbar-button ${editorBold ? 'active' : ''}`} aria-pressed={editorBold} aria-label="加粗显示" title="整篇加粗显示，不修改正文" onClick={toggleEditorBold}><strong>B</strong></button>
              <button className={`toolbar-button ${editorItalic ? 'active' : ''}`} aria-pressed={editorItalic} aria-label="斜体显示" title="整篇斜体显示，不修改正文" onClick={toggleEditorItalic}><Italic size={16} /></button>
            </div>
            <span className="toolbar-divider" />
            <div className="toolbar-group">
              <button className={`toolbar-button ${searchOpen ? 'active' : ''}`} aria-label="搜索正文" title="搜索文档内容" onClick={() => setSearchOpen((open) => !open)}><SearchCode size={15} /></button>
              {!activeWorkspaceFile && <button className="toolbar-button" aria-label="快捷插入" title="快捷插入素材" onClick={() => setIdeaPickerOpen(true)}><Zap size={15} /></button>}
              <div className="editor-more-anchor" ref={moreToolsRef}>
                <button
                  type="button"
                  className={`toolbar-button ${moreToolsOpen || speaking ? 'active' : ''} ${speaking ? 'speaking' : ''}`}
                  aria-label="更多编辑工具"
                  aria-expanded={moreToolsOpen}
                  title="更多编辑工具"
                  onClick={() => { setStyleMenuOpen(false); setMoreToolsOpen((open) => !open) }}
                >
                  <MoreHorizontal size={16} />
                </button>
                {moreToolsOpen && (
                  <div className="editor-more-menu" role="menu" aria-label="更多编辑工具">
                    <button type="button" role="menuitem" onClick={() => { setMoreToolsOpen(false); void copyChapter() }}><Copy size={14} /><span>复制全文</span></button>
                    <button type="button" role="menuitem" onClick={() => { setMoreToolsOpen(false); selectAllText() }}><CheckSquare2 size={14} /><span>全选正文</span><small>{formatShortcut('a')}</small></button>
                    {!activeWorkspaceFile && <>
                      <span className="editor-more-divider" />
                      <button type="button" role="menuitem" onClick={() => { setMoreToolsOpen(false); autoFormatChapter() }}><AlignLeft size={14} /><span>自动排版</span></button>
                      <button type="button" role="menuitem" onClick={() => { setMoreToolsOpen(false); frequentWords.length ? setFrequencyOpen(true) : onNotify('当前正文还没有可分析的重复词') }}><Highlighter size={14} /><span>高频词分析</span></button>
                      <button type="button" role="menuitem" onClick={() => { setMoreToolsOpen(false); openSplitDialog() }}><Split size={14} /><span>按光标拆章</span></button>
                      <button type="button" role="menuitem" className={speaking ? 'active' : ''} onClick={() => { setMoreToolsOpen(false); readChapterAloud() }}><Volume2 size={14} /><span>{speaking ? '停止朗读' : '朗读本章'}</span></button>
                      <span className="editor-more-divider" />
                      <button type="button" role="menuitem" className="danger" onClick={() => { setMoreToolsOpen(false); setClearOpen(true) }}><Trash2 size={14} /><span>清空本章正文</span></button>
                    </>}
                  </div>
                )}
              </div>
            </div>
            <span className="toolbar-spacer" />
            {!activeWorkspaceFile && (
              <div className="skill-review-controls">
                <select className="skill-platform-select" aria-label="审稿平台" value={reviewPlatform} onChange={(event) => onPlatformChange(event.target.value)}><option>通用网文</option><option>番茄</option><option>起点</option><option>知乎盐言</option></select>
                <button className="skill-deslop-button" disabled={deslopLoading || draftLoading} onClick={onDeslop} title="对当前正文去 AI 味">{deslopLoading ? <LoaderCircle size={14} className="spin" /> : <Zap size={14} />}<span>{deslopLoading ? '去味中' : '去 AI 味'}</span></button>
                <button className="skill-review-button" disabled={reviewLoading || draftLoading} onClick={() => onReview(displayChapter.title)} title="对当前章节执行 Skill 审稿">{reviewLoading ? <LoaderCircle size={14} className="spin" /> : <BrainCircuit size={14} />}<span>{reviewLoading ? '审稿中' : '审稿'}</span></button>
              </div>
            )}
            <div className="toolbar-group toolbar-group-end">
              <button className={`toolbar-button ${readingMode ? 'active' : ''}`} aria-label={readingMode ? '退出阅读模式' : '阅读模式'} title={readingMode ? '退出阅读模式' : '阅读模式'} onClick={() => setReadingMode((mode) => !mode)}>{readingMode ? <Minimize2 size={15} /> : <Maximize2 size={15} />}</button>
            </div>
          </div>
          {searchOpen && <div className="editor-searchbar"><Search size={14} /><input autoFocus value={searchQuery} onChange={(event) => setSearchQuery(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); jumpToSearch(event.shiftKey ? -1 : 1) } }} placeholder={activeWorkspaceFile ? '搜索当前文件…' : '搜索本章正文…'} aria-label="搜索文档内容" /><span>{searchCount ? `${searchCount} 处` : searchQuery ? '未找到' : '输入关键词'}</span><button className="icon-button small" aria-label="上一个搜索结果" title="上一个" onClick={() => jumpToSearch(-1)}><ChevronLeft size={15} /></button><button className="icon-button small" aria-label="下一个搜索结果" title="下一个" onClick={() => jumpToSearch(1)}><ChevronRight size={15} /></button><button className="icon-button small" aria-label="关闭搜索" title="关闭搜索" onClick={() => { setSearchOpen(false); setSearchQuery('') }}><X size={14} /></button></div>}
          <div className="writing-body">
            {activeDocLoading && <div className="writing-loading"><LoaderCircle size={19} className="spin" /><span>{activeWorkspaceFile ? '正在读取本地文件' : '正在载入章节正文'}</span></div>}
            {activeWorkspaceFile ? (
              <>
                <header className="manuscript-heading workspace-file-heading">
                  <div className="workspace-file-heading-meta">
                    <span className="workspace-file-path">{activeWorkspaceFile.path}</span>
                    <span className={`workspace-file-pill ${activeWorkspaceFile.readOnly ? 'readonly' : ''}`}>
                      {activeWorkspaceFile.readOnly ? '只读配置' : '本地文件'}
                    </span>
                    <div className="workspace-file-heading-actions">
                      {activeWorkspaceFile.readOnly && onEditProject && (
                        <button type="button" className="workspace-file-inline-btn" onClick={onEditProject}>编辑作品信息</button>
                      )}
                      {isDesktopShell() && workspaceRoot && (
                        <button type="button" className="workspace-file-inline-btn" onClick={() => revealWorkspaceNode({ path: activeWorkspaceFile.path })}>在文件管理器中定位</button>
                      )}
                      <button type="button" className="workspace-file-inline-btn" onClick={closeWorkspaceFileTab}>返回章节</button>
                    </div>
                  </div>
                  <h1>{activeWorkspaceFile.name.replace(/\.md$/i, '')}</h1>
                </header>
                <textarea
                  ref={textareaRef}
                  className={activeWorkspaceFile.readOnly ? 'workspace-file-readonly' : ''}
                  value={activeWorkspaceFile.content}
                  readOnly={activeWorkspaceFile.readOnly}
                  disabled={activeWorkspaceFile.loading}
                  onChange={(event) => handleWorkspaceFileInput(event.target.value)}
                  spellCheck="false"
                  aria-label={activeWorkspaceFile.path}
                  placeholder={activeWorkspaceFile.readOnly ? '' : '直接编辑本地 Markdown / 文本文件，改动将自动保存到磁盘…'}
                  style={{ fontSize: `${editorFontSize}px`, lineHeight: editorLineHeight, fontWeight: editorBold ? 700 : 400, fontStyle: editorItalic ? 'italic' : 'normal' }}
                />
                <div className="writing-footer">
                  <span><FileCode2 size={14} />{activeWordCount.toLocaleString()} 字</span>
                  <span><Clock3 size={14} />预计阅读 {readMinutes} 分钟</span>
                  <span className="footer-hint">{activeWorkspaceFile.readOnly ? 'yemu.json 为只读元信息' : `${formatShortcut('s')} 保存到本地磁盘`}</span>
                </div>
              </>
            ) : (
              <>
                <header className="manuscript-heading">
                  <span>第 {displayChapter.id} 章</span>
                  {inlineTitleEditing ? (
                    <input
                      ref={inlineTitleInputRef}
                      className="manuscript-title-input"
                      value={inlineTitleDraft}
                      maxLength={100}
                      aria-label="编辑章节标题"
                      placeholder="输入章节标题…"
                      onChange={(event) => setInlineTitleDraft(event.target.value)}
                      onBlur={() => void commitInlineTitleEdit()}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter' && !event.isComposing && !event.nativeEvent?.isComposing) {
                          event.preventDefault()
                          void commitInlineTitleEdit()
                        } else if (event.key === 'Escape') {
                          event.preventDefault()
                          cancelInlineTitleEdit()
                        }
                      }}
                    />
                  ) : (
                    <button
                      type="button"
                      className="manuscript-title-btn"
                      title="点击直接修改章节标题"
                      onClick={startInlineTitleEdit}
                    >
                      <h1>{displayChapter.title}</h1>
                      <PenLine size={15} className="manuscript-title-edit-icon" aria-hidden="true" />
                    </button>
                  )}
                </header>
                <textarea
                  ref={textareaRef}
                  className={effectiveWritingAids.paragraphIndent ? 'indent-paragraphs' : undefined}
                  value={draft}
                  onChange={(event) => handleDraftInput(event.target.value)}
                  onKeyDown={handleEditorKeyDown}
                  disabled={draftLoading}
                  spellCheck="false"
                  aria-label="章节正文"
                  placeholder="开始写下这一章的正文…"
                  style={{ fontSize: `${editorFontSize}px`, lineHeight: editorLineHeight, fontWeight: editorBold ? 700 : 400, fontStyle: editorItalic ? 'italic' : 'normal' }}
                />
                <div className="writing-footer">
                  <span><FileText size={14} />{wordCount.toLocaleString()} 字</span>
                  <span><Clock3 size={14} />预计阅读 {readMinutes} 分钟</span>
                  {chapterTargetWords > 0 && (
                    <button
                      type="button"
                      className={`writing-goal-progress ${chapterTargetReached ? 'reached' : ''}`}
                      title="点击调整单章目标字数"
                      onClick={() => { setMoreToolsOpen(false); setStyleMenuOpen((open) => !open) }}
                    >
                      <Target size={13} />
                      <span>{chapterTargetPercent}% · 目标 {chapterTargetWords.toLocaleString()} 字</span>
                      <span className="writing-goal-track" aria-hidden="true"><i style={{ width: `${chapterTargetPercent}%` }} /></span>
                      {chapterTargetReached && <Check size={12} />}
                    </button>
                  )}
                  <span className="footer-hint">{formatShortcut('s')} 保存 · {formatShortcut('z')} 撤销</span>
                </div>
              </>
            )}
          </div>
        </section>

        <div className="workspace-resizer assistant-resizer" role="separator" tabIndex={0} aria-label="调整助手栏宽度" aria-orientation="vertical" aria-valuemin="320" aria-valuemax="520" aria-valuenow={workspaceWidths.assistant} onKeyDown={(event) => nudgeWorkspace('assistant', event)} onPointerDown={(event) => startWorkspaceResize('assistant', event)} onPointerMove={resizeWorkspace} onPointerUp={stopWorkspaceResize} onPointerCancel={stopWorkspaceResize} />

        <aside className={`insight-rail agent-rail tui-agent-shell chat-agent-shell ${assistantOpen ? '' : 'collapsed'}`}>
          {assistantOpen ? <>
            <div className="assistant-panel-heading agent-panel-heading tui-agent-header">
              <div className="assistant-title tui-agent-title">
                <span className="tui-agent-sigil" aria-hidden="true">◆</span>
                <span className="tui-agent-title-copy">
                  <strong>{ASSISTANT_NAME}</strong>
                  <span className="agent-header-chapter" title={`${project?.title} / ${displayChapter.title}`}>{displayChapter.title}</span>
                </span>
                {!agentHasApiKey ? (
                  <button type="button" className="agent-header-status unconfigured" onClick={onOpenSettings} title="点击前往配置模型 API Key">
                    <AlertCircle size={12} />
                    <span>未配置模型</span>
                  </button>
                ) : (
                  <span className={`agent-header-status ${assistantRunning ? 'running' : assistantAwaitingInput ? 'waiting' : 'ready'}`}>
                    <i aria-hidden="true" />
                    {assistantRunning ? '执行中' : assistantAwaitingInput ? '待选择' : '就绪'}
                  </span>
                )}
              </div>
              <div className="agent-header-actions"><button className={`icon-button small ${assistantHistoryOpen ? 'active' : ''}`} aria-label="会话历史" title="会话历史" onClick={openAssistantHistoryView}><History size={15} /></button><button className="icon-button small" disabled={assistantLoading} aria-label="新建会话" title="新建会话" onClick={clearAssistant}><Plus size={15} /></button><button className="icon-button small" aria-label={`收起${ASSISTANT_NAME}`} title={`收起${ASSISTANT_NAME}`} onClick={() => setAssistantOpen(false)}><PanelRight size={15} /></button></div>
            </div>
            {assistantHistoryOpen ? <AgentThreadHistory
              threads={assistantHistory}
              chapters={chapters}
              currentThreadId={assistantThread?.id}
              loading={assistantHistoryLoading}
              switchingDisabled={assistantRunning || assistantLoading}
              onBack={() => setAssistantHistoryOpen(false)}
              onOpen={openHistoricalThread}
              onRename={(thread, title) => updateHistoricalThread(thread, { title })}
              onFavorite={(thread, isFavorited) => updateHistoricalThread(thread, { isFavorited })}
              onArchive={archiveHistoricalThread}
            /> : <>
            {(assistantRunning || assistantAwaitingInput) && (
              <div className="agent-goal-line" title={latestUserMessage}>
                <Target size={12} />
                <span>当前任务</span>
                <strong>{latestUserMessage.length > 44 ? `${latestUserMessage.slice(0, 44)}…` : latestUserMessage}</strong>
                <em className={`${assistantRunning ? 'running' : ''}${assistantAwaitingInput ? ' waiting' : ''}`}>{goalStatusLabel}</em>
              </div>
            )}
            {assistantThread?.compactedTurnCount > 0 && <div className="agent-compaction-note" title={assistantThread.contextSummary || '较早对话已压缩为滚动摘要，并会继续参与后续写作'}>
              <BrainCircuit size={12} />
              <span>已压缩 {assistantThread.compactedTurnCount} 轮上下文 · 摘要持续参与写作</span>
            </div>}
            <div className={`agent-conversation ${assistantMessages.length ? 'collab-native' : ''}`} ref={assistantStreamRef}>
              {assistantLoading && <div className="agent-empty"><LoaderCircle size={20} className="spin" /><strong>正在恢复会话</strong><p>读取本章的 Agent Turn 与任务状态。</p></div>}
              {!assistantLoading && assistantMessages.length === 0 && <div className="agent-empty tui-agent-empty">
                <div className="agent-welcome-emblem" aria-hidden="true"><span>叙</span></div>
                <div className="tui-agent-empty-heading"><strong>和 {ASSISTANT_NAME} 一起写</strong></div>
                <p>当前作品、章节正文与选区已自动挂载。用自然语言描述需求，或直接选用下方指令。</p>
                {!agentHasApiKey && (
                  <button type="button" className="agent-setup-banner" onClick={onOpenSettings}>
                    <AlertCircle size={15} />
                    <span>
                      <strong>尚未配置模型 API Key</strong>
                      <small>前往设置填写任意兼容模型 Key，即可启用续写、审稿与文件整理</small>
                    </span>
                    <ChevronRight size={14} />
                  </button>
                )}
                <div className="agent-starters">
                  <button onClick={(event) => submitAssistant(event, '/write 加强冲突，结尾留下新的悬念')}><code>/write</code><span>续写本章并加强冲突</span><kbd>↵</kbd></button>
                  <button onClick={(event) => submitAssistant(event, '/review 重点检查人物动机和节奏')}><code>/review</code><span>检查人物动机与节奏</span><kbd>↵</kbd></button>
                  <button onClick={(event) => submitAssistant(event, '/polish 保留作者语气，降低模板感')}><code>/polish</code><span>保留语气并自然化润色</span><kbd>↵</kbd></button>
                </div>
              </div>}
              {assistantMessages.length > 0 && <YemuAssistantTranscript
                messages={assistantMessages}
                assistantName={ASSISTANT_NAME}
                working={assistantRunning}
                activity={assistantActivity}
                choiceDisabled={assistantRunning || assistantLoading}
                onChoose={(run, reply) => submitAssistantAnswer(run, reply)}
              />}
              {latestAgentRun && <div className="agent-native-controls chat-run-controls"><AgentEditorTurn
                key={`${latestAgentRun.id}:controls`}
                run={latestAgentRun}
                elapsedMs={latestAgentRun.status === 'running' ? assistantElapsedMs : latestAgentRun.durationMs}
                assistantName={ASSISTANT_NAME}
                onApply={applyAssistantRevision}
                onApplyArtifacts={applyAssistantArtifacts}
                onChoose={(reply) => submitAssistantAnswer(latestAgentRun, reply)}
                onFollowup={submitAssistantFollowup}
                onRegenerate={regenerateAssistant}
                choiceDisabled={assistantRunning || assistantLoading}
                regenerateDisabled={assistantRunning || assistantLoading}
                controlsOnly
              /></div>}
            </div>
            <div className="agent-composer-wrap">
              <div className="agent-context-line"><span><FileText size={12} />{displayChapter.title}</span>{assistantContextStatus?.missingChapterIds?.length > 0 && <span className="agent-context-warning" title={`有 ${assistantContextStatus.missingChapterIds.length} 个前置章节尚未生成确认摘要，Agent 会使用大纲与章末片段作为回退上下文`}><ShieldAlert size={11} />{assistantContextStatus.missingChapterIds.length} 章缺摘要</span>}<small>{wordCount.toLocaleString()} 字{!activeWorkspaceFile && textareaRef.current?.selectionEnd > textareaRef.current?.selectionStart ? ' · 已关联选区' : ''}</small></div>
              {assistantAwaitingInput && <div className="agent-composer-blocked"><CircleHelp size={13} /><span>当前任务正在等待选择，请先回答上方问题</span></div>}
              <form className={`assistant-form agent-composer ${assistantAwaitingInput ? 'waiting-input' : ''}`} onSubmit={submitAssistant}>
                <input ref={assistantFileInputRef} className="agent-file-input" type="file" multiple accept=".txt,.md,.markdown,.json,.csv,.yaml,.yml,.xml,.html,.css,.js,.jsx,.ts,.tsx,.py,.java,.go,.rs,text/*,application/json" onChange={handleExternalFiles} />
                {assistantAttachments.length > 0 && <div className="agent-attachment-list" aria-label="已添加的上下文文件">{assistantAttachments.map((file) => <span className="agent-attachment-chip" key={file.key}><FileText size={11} /><span>{file.name}</span><button type="button" aria-label={`移除 ${file.name}`} onClick={() => removeAssistantAttachment(file.key)}><X size={10} /></button></span>)}</div>}
                <div className="tui-composer-input">
                  <textarea
                    ref={assistantInputRef}
                    value={assistantInput}
                    disabled={assistantLoading || assistantAwaitingInput}
                    onChange={handleAssistantInputChange}
                    onClick={(event) => refreshAssistantSuggestion(event.currentTarget.value, event.currentTarget.selectionStart)}
                    onKeyDown={handleAssistantComposerKeyDown}
                    rows={3}
                    placeholder={assistantAwaitingInput ? '请先完成上方选择…' : assistantRunning ? '追加指令到当前轮次…' : '输入任务；@ 添加文件，/ 使用命令'}
                    aria-label="输入问题或需求"
                    aria-autocomplete="list"
                    aria-expanded={Boolean(assistantSuggestion)}
                  />
                </div>
                {assistantSuggestion && <div className="agent-composer-suggestions" role="listbox" aria-label={assistantSuggestion.type === 'command' ? '命令建议' : '文件建议'}>
                  <div className="agent-suggestion-list">
                    {assistantSuggestion.type === 'command' ? <>
                      {filteredAgentCommands.some((item) => item.kind === 'command') && <div className="agent-suggestion-section-label">命令</div>}
                      {filteredAgentCommands.filter((item) => item.kind === 'command').map((command) => {
                        const index = filteredAgentCommands.indexOf(command)
                        return <button type="button" role="option" aria-selected={index === assistantSuggestionIndex} className={index === assistantSuggestionIndex ? 'active' : ''} key={command.name} onMouseEnter={() => setAssistantSuggestionIndex(index)} onMouseDown={(event) => event.preventDefault()} onClick={() => selectAssistantCommand(command)}><Command size={13} /><strong>{command.usage}</strong><small>{command.description}</small></button>
                      })}
                      {filteredAgentCommands.some((item) => item.kind === 'skill') && <div className="agent-suggestion-section-label">Skills</div>}
                      {filteredAgentCommands.filter((item) => item.kind === 'skill').map((command) => {
                        const index = filteredAgentCommands.indexOf(command)
                        return <button type="button" role="option" aria-selected={index === assistantSuggestionIndex} className={index === assistantSuggestionIndex ? 'active' : ''} key={command.name} onMouseEnter={() => setAssistantSuggestionIndex(index)} onMouseDown={(event) => event.preventDefault()} onClick={() => selectAssistantCommand(command)}><Sparkles size={13} /><strong>{command.usage}</strong><small>{command.description}</small><em>{command.status === 'ready' ? '可用' : command.status === 'needs_model' ? '需模型' : command.status || '已安装'}</em></button>
                      })}
                    </> : <>
                      <div className="agent-suggestion-section-label">添加</div>
                      <button type="button" role="option" aria-selected={assistantSuggestionIndex === 0} className={`agent-external-file-option ${assistantSuggestionIndex === 0 ? 'active' : ''}`} onMouseEnter={() => setAssistantSuggestionIndex(0)} onMouseDown={(event) => event.preventDefault()} onClick={openExternalFilePicker}><Paperclip size={13} /><strong>文件</strong><small>从电脑选择文本文件</small></button>
                      <div className="agent-suggestion-section-label">当前作品</div>
                      {filteredAgentFiles.map((file, fileIndex) => {
                        const index = fileIndex + 1
                        return <button type="button" role="option" aria-selected={index === assistantSuggestionIndex} className={index === assistantSuggestionIndex ? 'active' : ''} key={file.key} onMouseEnter={() => setAssistantSuggestionIndex(index)} onMouseDown={(event) => event.preventDefault()} onClick={() => void selectAssistantFile(file)}><FileText size={13} /><strong>{file.name}</strong><small>{file.kind} · {file.description}</small>{assistantAttachments.some((item) => item.key === file.key) && <Check size={12} />}</button>
                      })}
                    </>}
                    {((assistantSuggestion.type === 'command' && !filteredAgentCommands.length) || (assistantSuggestion.type === 'file' && !filteredAgentFiles.length)) && <div className="agent-suggestion-empty">没有匹配项</div>}
                    {assistantAttachmentLoading && <div className="agent-suggestion-loading"><LoaderCircle size={13} className="spin" />正在读取文件</div>}
                  </div>
                  <div className="agent-suggestion-footer"><span><kbd>↑</kbd><kbd>↓</kbd>选择</span><span><kbd>↵</kbd>确认</span><span><kbd>Esc</kbd>关闭</span></div>
                </div>}
                <div className="agent-composer-footer">
                  <div className="agent-composer-controls" ref={agentControlsRef}>
                    <button
                      type="button"
                      className={`agent-control-trigger model ${agentPickerOpen === 'model' ? 'open' : ''} ${!agentHasApiKey ? 'unconfigured' : ''}`}
                      aria-haspopup={agentHasApiKey ? 'listbox' : undefined}
                      aria-expanded={agentPickerOpen === 'model'}
                      disabled={agentSettingSaving}
                      onClick={() => !agentHasApiKey ? onOpenSettings?.() : toggleAgentPicker('model')}
                      title={!agentHasApiKey ? '尚未配置模型 API Key，点击前往设置' : '选择模型'}
                    >
                      {!agentHasApiKey ? <AlertCircle size={13} /> : <AgentModelGlyph model={agentModel} />}
                      <span>{!agentHasApiKey ? '未配置模型' : (agentModel || (agentModelsLoading ? '读取中…' : '默认模型'))}</span>
                    </button>
                    <button type="button" className={`agent-control-trigger reasoning ${agentPickerOpen === 'reasoning' ? 'open' : ''}`} aria-haspopup="listbox" aria-expanded={agentPickerOpen === 'reasoning'} disabled={agentSettingSaving} onClick={() => toggleAgentPicker('reasoning')} title="选择思考强度">
                      <span>{reasoningOptionLabel(agentReasoningEffort)}</span>
                    </button>
                    {agentPickerOpen === 'model' && <AgentComposerMenu
                      title="选择模型"
                      description="模型来自当前 API 连接"
                      options={agentModelOptions}
                      value={agentModel}
                      loading={agentModelsLoading}
                      onSelect={(value) => { setAgentPickerOpen(null); updateAgentSetting('model', value) }}
                    />}
                    {agentPickerOpen === 'reasoning' && <AgentComposerMenu
                      title="思考强度"
                      description="强度越高，通常耗时和 token 越多"
                      options={availableAgentReasoningOptions}
                      value={agentReasoningEffort}
                      loading={false}
                      onSelect={(value) => { setAgentPickerOpen(null); updateAgentSetting('reasoningEffort', value) }}
                    />}
                    <button type="button" className="agent-tool-button icon-only" onClick={onOpenSettings} title="打开模型设置" aria-label="打开模型设置"><Settings2 size={14} /></button>
                  </div>
                  <div className="agent-composer-actions">
                    {assistantRunning && <button type="submit" className="assistant-send steer" disabled={!assistantInput.trim()} aria-label="追加指令" title="追加到当前轮次"><Send size={15} /></button>}
                    {assistantRunning ? <button type="button" className="assistant-send stop" onClick={stopAssistant} aria-label="停止" title="停止"><X size={15} /></button> : <button type="submit" className="assistant-send" disabled={assistantLoading || assistantAwaitingInput || !assistantInput.trim()} aria-label="发送" title="发送"><Send size={15} /></button>}
                  </div>
                </div>
              </form>
              <div className="tui-agent-statusline">
                <div className="agent-token-usage" title={agentSessionUsage.estimated ? '部分模型未返回 usage，缺失部分为估算值' : '模型返回的 Token 用量'}>
                  <span>{agentSessionUsage.estimated && agentSessionUsage.inputTokens ? 'tokens ≈' : 'tokens'}</span>
                  <span>↑{compactTokenCount(agentSessionUsage.inputTokens)}</span>
                  <span>↓{compactTokenCount(agentSessionUsage.outputTokens)}</span>
                  <span>◇{compactTokenCount(agentSessionUsage.cachedInputTokens)}</span>
                  {agentSessionUsage.reasoningTokens > 0 && <span>◈{compactTokenCount(agentSessionUsage.reasoningTokens)}</span>}
                </div>
                <button type="button" className={`agent-context-progress tui-context-status ${assistantRunning ? 'running' : ''}`} title={agentContextLabel} aria-label={agentContextLabel} onClick={onOpenSettings}>
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    <circle className="agent-context-track" cx="12" cy="12" r="9" pathLength="100" />
                    <circle className="agent-context-value" cx="12" cy="12" r="9" pathLength="100" strokeDasharray={`${agentContextPercent} 100`} />
                  </svg>
                  <span>{agentContextPercent}% ctx</span>
                </button>
                <span className="tui-status-model" title={!agentHasApiKey ? '未配置模型' : (agentModel || '默认模型')}>{!agentHasApiKey ? '未配置' : (agentModel || 'default')} · {reasoningOptionLabel(agentReasoningEffort)}</span>
              </div>
            </div>
            </>}
          </> : <button className="assistant-reopen" aria-label={`展开${ASSISTANT_NAME}`} title={`展开${ASSISTANT_NAME}`} onClick={() => setAssistantOpen(true)}><Bot size={17} /><span>AI</span><ChevronLeft size={14} /></button>}
        </aside>
      </div>
    </div>

    {clearOpen && <div className="modal-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && setClearOpen(false)}><div className="modal" role="dialog" aria-modal="true"><div className="modal-heading"><div><span className="section-overline">章节操作</span><h2>清空本章正文？</h2></div><button className="icon-button" aria-label="关闭" onClick={() => setClearOpen(false)}><X size={18} /></button></div><p className="confirm-text">正文会先进入撤销栈，确认后仍可点击撤销恢复。</p><div className="modal-actions"><button type="button" className="secondary-button" onClick={() => setClearOpen(false)}>取消</button><button type="button" className="dark-button danger-button" onClick={() => { commitDraftChange(''); setClearOpen(false); onNotify('本章正文已清空') }}>清空正文</button></div></div></div>}
    {renameTarget && <div className="modal-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && setRenameTarget(null)}><div className="modal" role="dialog" aria-modal="true"><div className="modal-heading"><div><span className="section-overline">章节操作</span><h2>重命名章节</h2></div><button className="icon-button" aria-label="关闭" onClick={() => setRenameTarget(null)}><X size={18} /></button></div><form onSubmit={confirmRename}><label>章节标题<input autoFocus value={renameValue} onChange={(event) => setRenameValue(event.target.value)} maxLength={100} /></label><div className="modal-actions"><button type="button" className="secondary-button" onClick={() => setRenameTarget(null)}>取消</button><button type="submit" className="dark-button">保存</button></div></form></div></div>}
    {deleteTarget && <div className="modal-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && setDeleteTarget(null)}><div className="modal" role="dialog" aria-modal="true"><div className="modal-heading"><div><span className="section-overline">删除章节</span><h2>确认删除</h2></div><button className="icon-button" aria-label="关闭" onClick={() => setDeleteTarget(null)}><X size={18} /></button></div><p className="confirm-text">确定删除《{deleteTarget.title}》吗？此操作不可撤销。</p><div className="modal-actions"><button type="button" className="secondary-button" onClick={() => setDeleteTarget(null)}>取消</button><button type="button" className="dark-button danger-button" onClick={confirmDelete}>删除</button></div></div></div>}
    {fileDeleteTarget && <div className="modal-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && !fileDeleteLoading && setFileDeleteTarget(null)}><div className="modal" role="dialog" aria-modal="true" aria-labelledby="delete-story-file-title"><div className="modal-heading"><div><span className="section-overline">删除作品资料</span><h2 id="delete-story-file-title">确认删除</h2></div><button className="icon-button" aria-label="关闭" disabled={fileDeleteLoading} onClick={() => setFileDeleteTarget(null)}><X size={18} /></button></div><p className="confirm-text">即将删除《{fileDeleteTarget.title}》（{storyFilePath(fileDeleteTarget)}）。删除后它将从本地工作区中移除，此操作不可恢复。</p><div className="modal-actions"><button type="button" className="secondary-button" disabled={fileDeleteLoading} onClick={() => setFileDeleteTarget(null)}>取消</button><button type="button" className="dark-button danger-button" disabled={fileDeleteLoading} onClick={confirmFileDelete}>{fileDeleteLoading ? <LoaderCircle size={16} className="spin" /> : <Trash2 size={16} />}{fileDeleteLoading ? '删除中' : '永久删除'}</button></div></div></div>}
    {newFileModalOpen && <div className="modal-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && !newFileSaving && setNewFileModalOpen(false)}><div className="modal" role="dialog" aria-modal="true" aria-labelledby="new-workspace-file-title"><div className="modal-heading"><div><span className="section-overline">本地工作区</span><h2 id="new-workspace-file-title">新建本地文件</h2></div><button className="icon-button" aria-label="关闭" disabled={newFileSaving} onClick={() => setNewFileModalOpen(false)}><X size={18} /></button></div><form onSubmit={confirmCreateWorkspaceFile}><label>所在目录<select value={newFileFolder} onChange={(event) => setNewFileFolder(event.target.value)} disabled={newFileSaving}>{WORKSPACE_FILE_FOLDERS.map((item) => <option key={item.value || 'root'} value={item.value}>{item.label}</option>)}</select></label><label>文件名（未写扩展名将自动补全 .md）<input autoFocus value={newFileName} onChange={(event) => { setNewFileName(event.target.value); setNewFileError('') }} placeholder="例如：世界观设定 或 林晚" maxLength={120} disabled={newFileSaving} /></label>{newFileError && <p className="workspace-error">{newFileError}</p>}<div className="modal-actions"><button type="button" className="secondary-button" disabled={newFileSaving} onClick={() => setNewFileModalOpen(false)}>取消</button><button type="submit" className="dark-button" disabled={newFileSaving || !newFileName.trim()}>{newFileSaving ? <LoaderCircle size={15} className="spin" /> : <FilePlus2 size={15} />}{newFileSaving ? '创建中' : '创建并打开'}</button></div></form></div></div>}
    {diskFileDeleteTarget && <div className="modal-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && !diskFileDeleteLoading && setDiskFileDeleteTarget(null)}><div className="modal" role="dialog" aria-modal="true" aria-labelledby="delete-disk-file-title"><div className="modal-heading"><div><span className="section-overline">删除本地文件</span><h2 id="delete-disk-file-title">确认删除</h2></div><button className="icon-button" aria-label="关闭" disabled={diskFileDeleteLoading} onClick={() => setDiskFileDeleteTarget(null)}><X size={18} /></button></div><p className="confirm-text">即将从本地工作区磁盘永久删除 <code>{diskFileDeleteTarget.path}</code>，此操作不可恢复。</p><div className="modal-actions"><button type="button" className="secondary-button" disabled={diskFileDeleteLoading} onClick={() => setDiskFileDeleteTarget(null)}>取消</button><button type="button" className="dark-button danger-button" disabled={diskFileDeleteLoading} onClick={confirmDiskFileDelete}>{diskFileDeleteLoading ? <LoaderCircle size={15} className="spin" /> : <Trash2 size={15} />}{diskFileDeleteLoading ? '删除中' : '永久删除'}</button></div></div></div>}
    {historyOpen && <div className="modal-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && setHistoryOpen(false)}><div className="modal history-modal" role="dialog" aria-modal="true"><div className="modal-heading"><div><span className="section-overline">编辑器</span><h2>历史记录</h2></div><button className="icon-button" aria-label="关闭历史记录" onClick={() => setHistoryOpen(false)}><X size={18} /></button></div><p className="modal-subtitle">选择一个快照恢复到正文，当前内容会保留在重做栈中。</p><div className="history-list">{historyLoading ? <div className="history-empty"><LoaderCircle size={22} className="spin" /><p>正在读取历史快照</p></div> : historyRef.current.past.length ? historyRef.current.past.slice().reverse().map((snapshot, index) => { const version = historyRef.current.past.length - index; const preview = snapshot.replace(/\s+/g, ' ').trim(); return <button type="button" className="history-item" key={`${version}-${index}`} onClick={() => restoreHistory(snapshot)}><span className="history-item-version">版本 {version}</span><span className="history-item-copy"><strong>{formatNumber(snapshot.replace(/\s/g, '').length)} 字</strong><small>{preview || '（空正文）'}</small></span><ChevronRight size={16} /></button> }) : <div className="history-empty"><History size={22} /><p>还没有可恢复的编辑快照</p><small>继续输入一会儿，历史记录会自动生成。</small></div>}</div><div className="modal-actions"><button type="button" className="secondary-button" onClick={() => setHistoryOpen(false)}>关闭</button></div></div></div>}
    {frequencyOpen && <div className="modal-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && setFrequencyOpen(false)}><div className="modal frequency-modal" role="dialog" aria-modal="true"><div className="modal-heading"><div><span className="section-overline">正文分析</span><h2>高频词</h2></div><button className="icon-button" aria-label="关闭高频词" onClick={() => setFrequencyOpen(false)}><X size={18} /></button></div><p className="modal-subtitle">统计当前章节中重复出现的词语，点击词语可回到正文定位第一次出现的位置。</p><div className="frequency-cloud">{frequentWords.map(([word, count]) => <button type="button" className="frequency-chip" key={word} onClick={() => locateFrequentWord(word)}><strong>{word}</strong><small>{count} 次</small></button>)}</div><div className="modal-actions"><button type="button" className="secondary-button" onClick={() => setFrequencyOpen(false)}>关闭</button></div></div></div>}
    {splitOpen && <div className="modal-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && !splitLoading && setSplitOpen(false)}><div className="modal split-modal" role="dialog" aria-modal="true"><div className="modal-heading"><div><span className="section-overline">本地章节操作</span><h2>按光标拆章</h2></div><button className="icon-button" aria-label="关闭拆分章节" disabled={splitLoading} onClick={() => setSplitOpen(false)}><X size={18} /></button></div><p className="modal-subtitle">以当前光标位置为分界，在本地拆分正文并保存为新章节；此操作不调用 AI。</p><form onSubmit={confirmSplit}><label>新章节标题<input autoFocus value={splitTitle} onChange={(event) => setSplitTitle(event.target.value)} maxLength={100} placeholder="例如：潮声之后" /></label><div className="split-preview"><div><span>当前章节保留</span><strong>{formatNumber(splitBefore.length)} 字</strong><p>{splitBefore.slice(-90) || '拆分位置之前暂无正文'}</p></div><ChevronRight size={17} /><div><span>新章节内容</span><strong>{formatNumber(splitAfter.length)} 字</strong><p>{splitAfter.slice(0, 90) || '拆分位置之后暂无正文'}</p></div></div><div className="modal-actions"><button type="button" className="secondary-button" disabled={splitLoading} onClick={() => setSplitOpen(false)}>取消</button><button type="submit" className="dark-button" disabled={splitLoading || !splitTitle.trim()}>{splitLoading ? <LoaderCircle size={16} className="spin" /> : <Split size={16} />}{splitLoading ? '拆分中' : '确认拆分'}</button></div></form></div></div>}
    {memoryReviewOpen && <MemoryReviewModal candidates={memoryCandidates} loading={memoryLoading} onChange={updateMemoryCandidate} onClose={() => setMemoryReviewOpen(false)} onSave={saveMemoryCandidates} />}
    {memoryEditing && <MemoryEditModal memory={memoryEditing} onClose={() => setMemoryEditing(null)} onSave={async (updates) => { const saved = await onUpdateStoryMemory?.(memoryEditing, updates); if (saved) setMemoryEditing(null) }} onDelete={async () => { const deleted = await onDeleteStoryMemory?.(memoryEditing); if (deleted) setMemoryEditing(null) }} />}
    {foreshadowOpen && <ForeshadowModal project={project} chapters={chapters} target={foreshadowTarget} onClose={() => { setForeshadowOpen(false); setForeshadowTarget(null) }} onCreate={onCreateForeshadow} onUpdate={onUpdateForeshadow} onDelete={onDeleteForeshadow} />}
    {materialViewing && <MaterialDetailModal
      item={materialViewing}
      onClose={() => setMaterialViewing(null)}
      onInsert={(item) => {
        insertMaterial(item)
        setMaterialViewing(null)
      }}
      onDelete={(item) => {
        setMaterialViewing(null)
        setFileDeleteTarget(item)
      }}
      onOpenChapter={materialViewing.chapterId ? async () => {
        const chapter = chapters.find((item) => String(item.id) === String(materialViewing.chapterId))
        if (chapter) await selectEditorChapter(chapter)
        setMaterialViewing(null)
      } : null}
    />}
    {ideaPickerOpen && <MaterialPicker ideas={ideas} projectId={project?.id} onClose={() => setIdeaPickerOpen(false)} onInsert={insertMaterial} />}
  </>
}

const memoryTypeLabels = { character_state: '角色状态', event: '已发生事件', world_rule: '世界规则', chapter_summary: '章节摘要', canon_fact: '不可违背事实', voice_habit: '语言习惯' }

function MemoryReviewModal({ candidates, loading, onChange, onClose, onSave }) {
  return <div className="modal-backdrop memory-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && !loading && onClose()}><div className="modal memory-review-modal" role="dialog" aria-modal="true"><div className="modal-heading"><div><span className="section-overline">夜雨 · 作品记忆</span><h2>确认本章长期事实</h2><p className="modal-subtitle">以下只是候选项，勾选并修订后才会进入作品记忆。</p></div><button className="icon-button" disabled={loading} onClick={onClose}><X size={18} /></button></div><div className="memory-candidate-list">{candidates.map((candidate) => <article className={`memory-candidate ${candidate.selected ? 'selected' : ''}`} key={candidate.id}><label className="memory-candidate-toggle"><input type="checkbox" checked={candidate.selected} onChange={(event) => onChange(candidate.id, 'selected', event.target.checked)} /><span>{memoryTypeLabels[candidate.type] || candidate.type}</span><small>重要性 {candidate.importance || 3}</small></label><div className="form-row"><label>类型<select value={candidate.type} onChange={(event) => onChange(candidate.id, 'type', event.target.value)}>{Object.entries(memoryTypeLabels).map(([value, label]) => <option value={value} key={value}>{label}</option>)}</select></label><label>标题<input value={candidate.title} maxLength={160} onChange={(event) => onChange(candidate.id, 'title', event.target.value)} /></label></div><label>内容<textarea rows={3} maxLength={4000} value={candidate.content} onChange={(event) => onChange(candidate.id, 'content', event.target.value)} /></label><div className="form-row"><label>角色<input value={candidate.character_name || ''} maxLength={80} onChange={(event) => onChange(candidate.id, 'character_name', event.target.value)} placeholder="可选" /></label><label>重要性<select value={candidate.importance || 3} onChange={(event) => onChange(candidate.id, 'importance', Number(event.target.value))}>{[1, 2, 3, 4, 5].map((value) => <option value={value} key={value}>{value}</option>)}</select></label></div>{candidate.reason && <p className="memory-candidate-reason"><Info size={13} />{candidate.reason}</p>}</article>)}</div><div className="modal-actions"><button className="secondary-button" disabled={loading} onClick={onClose}>取消</button><button className="dark-button" disabled={loading || !candidates.some((item) => item.selected)} onClick={onSave}>{loading ? <LoaderCircle size={16} className="spin" /> : <Check size={16} />}{loading ? '写入中' : `确认 ${candidates.filter((item) => item.selected).length} 条`}</button></div></div></div>
}

function MemoryEditModal({ memory, onClose, onSave, onDelete }) {
  const [form, setForm] = useState({ type: memory.type, title: memory.title, content: memory.content, characterName: memory.characterName || '', importance: memory.importance || 3, status: memory.status || 'active' })
  function update(field, value) { setForm((current) => ({ ...current, [field]: value })) }
  return <div className="modal-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}><div className="modal memory-edit-modal" role="dialog" aria-modal="true"><div className="modal-heading"><div><span className="section-overline">作品记忆</span><h2>编辑长期事实</h2></div><button className="icon-button" onClick={onClose}><X size={18} /></button></div><div className="form-row"><label>类型<select value={form.type} onChange={(event) => update('type', event.target.value)}>{Object.entries(memoryTypeLabels).map(([value, label]) => <option value={value} key={value}>{label}</option>)}</select></label><label>重要性<select value={form.importance} onChange={(event) => update('importance', Number(event.target.value))}>{[1, 2, 3, 4, 5].map((value) => <option value={value} key={value}>{value}</option>)}</select></label></div><label>标题<input value={form.title} maxLength={160} onChange={(event) => update('title', event.target.value)} /></label><label>内容<textarea rows={5} value={form.content} maxLength={4000} onChange={(event) => update('content', event.target.value)} /></label><label>角色<input value={form.characterName} maxLength={80} onChange={(event) => update('characterName', event.target.value)} placeholder="可选" /></label><div className="modal-actions"><button className="danger-text-button" onClick={onDelete}><Trash2 size={15} />删除</button><button className="secondary-button" onClick={() => onSave({ status: form.status === 'archived' ? 'active' : 'archived' })}>{form.status === 'archived' ? '恢复' : '归档'}</button><button className="dark-button" onClick={() => onSave(form)}><Check size={15} />保存</button></div></div></div>
}

const foreshadowStatusLabels = { planned: '计划中', planted: '已埋入', resolved: '已回收', abandoned: '已放弃' }

function ForeshadowModal({ project, chapters, target, onClose, onCreate, onUpdate, onDelete }) {
  const [form, setForm] = useState(() => ({
    title: target?.title || '',
    content: target?.content || '',
    status: target?.status || 'planned',
    importance: String(target?.importance || 3),
    category: target?.category || '',
    plantChapterId: target?.plantChapterId ? String(target.plantChapterId) : '',
    targetChapterId: target?.targetChapterId ? String(target.targetChapterId) : '',
    resolvedChapterId: target?.resolvedChapterId ? String(target.resolvedChapterId) : '',
  }))
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const editing = Boolean(target)

  function update(field, value) {
    setForm((current) => ({ ...current, [field]: value, ...(field === 'status' && value !== 'resolved' ? { resolvedChapterId: '' } : {}) }))
  }

  async function submit(event) {
    event.preventDefault()
    if (!form.title.trim() || !form.content.trim()) {
      setError('伏笔标题和内容不能为空')
      return
    }
    setError('')
    setLoading(true)
    const payload = {
      title: form.title.trim(), content: form.content.trim(), status: form.status,
      importance: Number(form.importance), category: form.category.trim(),
      plantChapterId: form.plantChapterId || null, targetChapterId: form.targetChapterId || null,
      resolvedChapterId: form.resolvedChapterId || null,
      projectId: project?.id,
    }
    const result = editing ? await onUpdate?.(target, payload) : await onCreate?.(payload)
    setLoading(false)
    if (result) onClose()
  }

  async function remove() {
    if (!target || loading) return
    setLoading(true)
    const result = await onDelete?.(target)
    setLoading(false)
    if (result) onClose()
  }

  return <div className="modal-backdrop foreshadow-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && !loading && onClose()}><div className="modal foreshadow-modal" role="dialog" aria-modal="true" aria-labelledby="foreshadow-modal-title"><div className="modal-heading"><div><span className="section-overline">{project?.title || '作品'} · 叙事管理</span><h2 id="foreshadow-modal-title">{editing ? '编辑伏笔' : '登记伏笔'}</h2></div><button className="icon-button" aria-label="关闭伏笔编辑" title="关闭" disabled={loading} onClick={onClose}><X size={18} /></button></div><p className="modal-subtitle">记录线索如何埋下、准备在哪一章回收，{ASSISTANT_NAME}会自动把未回收伏笔加入章节上下文。</p><form onSubmit={submit}><label>伏笔标题<input autoFocus value={form.title} onChange={(event) => update('title', event.target.value)} maxLength={120} placeholder="例如：反锁的门" /></label><label>线索内容<textarea value={form.content} onChange={(event) => update('content', event.target.value)} maxLength={2000} rows={4} placeholder="描述读者能看到的线索，以及它最终指向什么。" /></label><div className="form-row"><label>状态<select value={form.status} onChange={(event) => update('status', event.target.value)}>{Object.entries(foreshadowStatusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label><label>重要性<select value={form.importance} onChange={(event) => update('importance', event.target.value)}>{[1, 2, 3, 4, 5].map((value) => <option key={value} value={value}>{value} · {value >= 4 ? '关键线索' : value === 3 ? '普通线索' : '轻量线索'}</option>)}</select></label></div><label>分类<input value={form.category} onChange={(event) => update('category', event.target.value)} maxLength={40} placeholder="例如：人物身世、世界观、案件线索" /></label><div className="form-row"><label>埋入章节<select value={form.plantChapterId} onChange={(event) => update('plantChapterId', event.target.value)}><option value="">暂不指定</option>{chapters.map((chapter) => <option key={chapter.id} value={chapter.id}>第 {chapter.id} 章 · {chapter.title}</option>)}</select></label><label>计划回收章节<select value={form.targetChapterId} onChange={(event) => update('targetChapterId', event.target.value)}><option value="">暂不指定</option>{chapters.map((chapter) => <option key={chapter.id} value={chapter.id}>第 {chapter.id} 章 · {chapter.title}</option>)}</select></label></div><label>实际回收章节<select value={form.resolvedChapterId} onChange={(event) => update('resolvedChapterId', event.target.value)}><option value="">尚未回收</option>{chapters.map((chapter) => <option key={chapter.id} value={chapter.id}>第 {chapter.id} 章 · {chapter.title}</option>)}</select></label>{error && <div className="skill-runner-validation" role="alert">{error}</div>}<div className="modal-actions"><button type="button" className="secondary-button" disabled={loading} onClick={onClose}>取消</button>{editing && <button type="button" className="danger-text-button" disabled={loading} onClick={remove}><Trash2 size={15} />删除</button>}<button type="submit" className="dark-button" disabled={loading}>{loading ? <LoaderCircle size={16} className="spin" /> : <Check size={16} />}{loading ? '保存中' : editing ? '保存伏笔' : '加入作品'}</button></div></form></div></div>
}

function BookOverview({
  project,
  workspaceRoot = '',
  chapters = [],
  ideasCount = 0,
  foreshadowsCount = 0,
  memoriesCount = 0,
  exportingBook = false,
  onContinueWriting,
  onSelectChapter,
  onNewChapter,
  onSaveProject,
  onImport,
  onExportBook,
  onRevealWorkspace,
  onSwitchWorkspace,
}) {
  const [form, setForm] = useState(() => ({
    title: project?.title || '',
    type: project?.type || '长篇',
    genre: project?.genre || '现代言情',
    style: project?.style || '',
    status: project?.status || '连载中',
    tone: project?.tone || '',
  }))
  const [saving, setSaving] = useState(false)
  const desktop = isDesktopShell()

  useEffect(() => {
    setForm({
      title: project?.title || '',
      type: project?.type || '长篇',
      genre: project?.genre || '现代言情',
      style: project?.style || '',
      status: project?.status || '连载中',
      tone: project?.tone || '',
    })
  }, [project?.id, project?.title, project?.type, project?.genre, project?.style, project?.status, project?.tone])

  const dirty = form.title !== (project?.title || '')
    || form.type !== (project?.type || '长篇')
    || form.genre !== (project?.genre || '现代言情')
    || form.style !== (project?.style || '')
    || form.status !== (project?.status || '连载中')
    || form.tone !== (project?.tone || '')

  const doneCount = chapters.filter((chapter) => chapter.state === 'done').length

  function updateField(field, value) {
    setForm((current) => ({ ...current, [field]: value }))
  }

  function resetForm() {
    setForm({
      title: project?.title || '',
      type: project?.type || '长篇',
      genre: project?.genre || '现代言情',
      style: project?.style || '',
      status: project?.status || '连载中',
      tone: project?.tone || '',
    })
  }

  async function submitForm(event) {
    event.preventDefault()
    if (!form.title.trim() || saving) return
    setSaving(true)
    try {
      await onSaveProject?.({
        ...form,
        title: form.title.trim(),
        style: form.style.trim(),
        tone: form.tone.trim(),
      })
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="page inner-page book-overview-page">
      <section className="book-overview-hero">
        <div className={`book-overview-cover large-cover ${project?.cover || 'cover-1'}`}>
          <span>{project?.title || '未命名作品'}</span>
          <i>LOCAL<br />WORKSPACE</i>
        </div>
        <div className="book-overview-copy">
          <div className="book-overview-tags">
            <span className="status-tag"><span className="status-pulse" />{project?.status || '连载中'}</span>
            <span className="muted-tag">{project?.type || '长篇'} · {project?.genre || '未分类'}</span>
            {project?.style && <span className="muted-tag">{project.style}</span>}
          </div>
          <h1>{project?.title || '未命名作品'}</h1>
          <p className="book-overview-premise">{project?.tone || '在下方补充一句话故事核或创作基调，夜雨 AI 会在每次续写和审稿时自动参考。'}</p>
          {workspaceRoot && (
            <div className="book-overview-path-row">
              <FolderTree size={14} />
              <span title={workspaceRoot}>{workspaceRoot}</span>
            </div>
          )}
          <div className="book-overview-actions">
            <button type="button" className="primary-button" onClick={onContinueWriting}>
              <PenLine size={16} />
              继续写作
            </button>
            <button type="button" className="secondary-button" onClick={onImport}>
              <Download size={15} />
              导入 TXT 拆章
            </button>
            <button type="button" className="secondary-button" disabled={exportingBook || !chapters.length} onClick={onExportBook}>
              {exportingBook ? <LoaderCircle size={15} className="spin" /> : <BookOpen size={15} />}
              {exportingBook ? '导出中…' : '导出全书 (.txt)'}
            </button>
            {desktop && workspaceRoot && (
              <button type="button" className="secondary-button" onClick={onRevealWorkspace}>
                <FolderTree size={15} />
                打开文件夹
              </button>
            )}
            <button type="button" className="secondary-button" onClick={onSwitchWorkspace}>
              <FolderOpen size={15} />
              切换工作区
            </button>
          </div>
        </div>
      </section>

      <section className="book-overview-metrics" aria-label="本书数据概览">
        <article className="book-metric-card">
          <small>正文总字数</small>
          <div><strong>{project?.words || '0'}</strong><span>字</span></div>
          <p>最近更新 {formatRelativeTime(project?.updatedAt, project?.updated)}</p>
        </article>
        <article className="book-metric-card">
          <small>章节进度</small>
          <div><strong>{chapters.length}</strong><span>章</span></div>
          <p>已完成 {doneCount} 章 · 草稿 {Math.max(0, chapters.length - doneCount)} 章</p>
        </article>
        <article className="book-metric-card">
          <small>素材与设定</small>
          <div><strong>{ideasCount}</strong><span>条</span></div>
          <p>大纲、人物卡与世界观笔记</p>
        </article>
        <article className="book-metric-card">
          <small>伏笔与记忆</small>
          <div><strong>{foreshadowsCount + memoriesCount}</strong><span>项</span></div>
          <p>{foreshadowsCount} 条伏笔 · {memoriesCount} 条作品记忆</p>
        </article>
      </section>

      <div className="book-overview-grid">
        <section className="book-overview-panel">
          <div className="book-panel-heading">
            <div>
              <span className="section-overline">BOOK METADATA</span>
              <h2>作品信息与设定</h2>
            </div>
            <span className={`book-sync-pill ${dirty ? 'dirty' : ''}`}>
              {dirty ? '有未保存更改' : '已同步 yemu.json'}
            </span>
          </div>
          <form className="book-meta-form" onSubmit={submitForm}>
            <label>
              <span>作品名称</span>
              <input value={form.title} onChange={(event) => updateField('title', event.target.value)} maxLength={80} placeholder="作品书名" />
            </label>
            <div className="book-meta-row">
              <label>
                <span>篇幅</span>
                <select value={form.type} onChange={(event) => updateField('type', event.target.value)}>
                  <option>长篇</option>
                  <option>短篇</option>
                  <option>参考书</option>
                </select>
              </label>
              <label>
                <span>题材</span>
                <select value={form.genre} onChange={(event) => updateField('genre', event.target.value)}>
                  <ProjectGenreOptions value={form.genre} />
                </select>
              </label>
              <label>
                <span>连载状态</span>
                <select value={form.status} onChange={(event) => updateField('status', event.target.value)}>
                  <option>构思中</option>
                  <option>连载中</option>
                  <option>已完结</option>
                  <option>已拆文</option>
                </select>
              </label>
            </div>
            <label>
              <span>流派 / 核心爽点</span>
              <input value={form.style} onChange={(event) => updateField('style', event.target.value)} maxLength={80} placeholder="例如：克苏鲁悬疑、慢热群像、重生逆袭" />
            </label>
            <label>
              <span>创作基调与故事核</span>
              <textarea value={form.tone} onChange={(event) => updateField('tone', event.target.value)} rows={4} maxLength={2000} placeholder="用一两句话概括核心冲突、文风气质与主角目标…" />
            </label>
            <div className="book-meta-actions">
              <button type="button" className="secondary-button" disabled={!dirty || saving} onClick={resetForm}>还原</button>
              <button type="submit" className="dark-button" disabled={!dirty || !form.title.trim() || saving}>
                {saving ? <LoaderCircle size={15} className="spin" /> : <Check size={15} />}
                {saving ? '保存中…' : '保存作品信息'}
              </button>
            </div>
          </form>
        </section>

        <section className="book-overview-panel book-chapters-panel">
          <div className="book-panel-heading">
            <div>
              <span className="section-overline">CHAPTERS · {chapters.length}</span>
              <h2>章节目录速览</h2>
            </div>
            <button type="button" className="secondary-button small" onClick={onNewChapter}>
              <Plus size={14} />
              新建章节
            </button>
          </div>
          {chapters.length ? (
            <div className="book-chapter-list">
              {chapters.map((chapter) => (
                <button
                  type="button"
                  key={chapter.id}
                  className="book-chapter-row"
                  onClick={() => onSelectChapter?.(chapter)}
                >
                  <span className="book-chapter-index">{String(chapter.id).padStart(2, '0')}</span>
                  <span className="book-chapter-title">{chapter.title}</span>
                  <span className="book-chapter-words">{chapter.words || 0} 字</span>
                  <em className={`book-chapter-state ${chapter.state === 'done' ? 'done' : ''}`}>
                    {chapter.state === 'done' ? '已完成' : '草稿'}
                  </em>
                  <ChevronRight size={14} className="book-chapter-arrow" />
                </button>
              ))}
            </div>
          ) : (
            <div className="empty-state small">
              <FileText size={22} />
              <p>当前工作区还没有章节，点击右上角新建第一章。</p>
            </div>
          )}
        </section>
      </div>
    </div>
  )
}

function Works({ projects, onOpen, onNew, onEdit, onDelete, onImport }) {
  const [typeFilter, setTypeFilter] = useState('全部')
  const [statusFilter, setStatusFilter] = useState('全部')
  const [menuOpenId, setMenuOpenId] = useState(null)
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [deleteLoading, setDeleteLoading] = useState(false)
  const types = ['全部', '长篇', '短篇', '参考书']
  const statuses = ['全部', '进行中', '已完结']
  const typeCounts = { 全部: projects.length }
  for (const project of projects) typeCounts[project.type] = (typeCounts[project.type] || 0) + 1
  const statusCounts = { 全部: projects.length, 进行中: projects.filter((project) => project.status !== '已完结').length, 已完结: projects.filter((project) => project.status === '已完结').length }
  const filtered = projects.filter((project) => {
    const typeMatch = typeFilter === '全部' || project.type === typeFilter
    const statusMatch = statusFilter === '全部' || (statusFilter === '已完结' ? project.status === '已完结' : project.status !== '已完结')
    return typeMatch && statusMatch
  })
  async function confirmDelete() {
    if (!deleteTarget || deleteLoading) return
    setDeleteLoading(true)
    const deleted = await onDelete(deleteTarget)
    setDeleteLoading(false)
    if (deleted) setDeleteTarget(null)
  }
  return <>
  <div className="page inner-page">
    <div className="page-heading"><div><span className="section-overline">作品空间</span><h1>我的作品</h1><p>所有故事都在这里继续。</p></div><div className="works-heading-actions"><button className="secondary-button" onClick={onImport}><Download size={16} />导入本地文稿</button><button className="primary-button" onClick={onNew}><BookPlus size={17} />新建作品</button></div></div>
    <div className="works-toolbar works-toolbar-expanded"><div className="filter-tabs">{types.map((type) => <button key={type} className={typeFilter === type ? 'selected' : ''} onClick={() => setTypeFilter(type)}>{type} <span>{typeCounts[type] || 0}</span></button>)}</div><div className="filter-tabs status-filter-tabs">{statuses.map((status) => <button key={status} className={statusFilter === status ? 'selected' : ''} onClick={() => setStatusFilter(status)}>{status} <span>{statusCounts[status] || 0}</span></button>)}</div></div>
    {filtered.length ? <div className="works-list">{filtered.map((project) => <div className="work-row-wrap" key={project.id}><button className="work-row" onClick={() => onOpen(project)}><div className={`row-cover ${project.cover}`}><span>{project.title.slice(0, 1)}</span></div><div className="row-main"><div className="row-title"><h3>{project.title}</h3><span className="muted-tag">{project.type}</span></div><p>{project.genre} · {project.status}</p><div className="row-progress"><span style={{ width: `${project.progress}%` }} /></div></div><div className="row-stat"><strong>{project.words}</strong><span>总字数</span></div><div className="row-stat"><strong>{project.progress}%</strong><span>完成度</span></div><div className="row-updated"><span>最近编辑</span><strong>{formatRelativeTime(project.updatedAt, project.updated)}</strong></div><ChevronRight size={18} className="row-arrow" /></button><button className="work-row-menu" aria-label="作品操作" title="作品操作" onClick={(event) => { event.stopPropagation(); setMenuOpenId(menuOpenId === project.id ? null : project.id) }}><MoreHorizontal size={16} /></button>{menuOpenId === project.id && <div className="chapter-menu work-menu" role="menu"><button onClick={() => { onEdit(project); setMenuOpenId(null) }}>编辑作品</button><button className="danger" onClick={() => { setDeleteTarget(project); setMenuOpenId(null) }}>删除作品</button></div>}</div>)}</div> : <div className="empty-state"><div className="empty-state-icon"><BookOpen size={28} /></div><h2>没有匹配的作品</h2><p>调整筛选条件，或新建一本作品开始创作。</p><button className="primary-button" onClick={onNew}><BookPlus size={17} />新建作品</button></div>}
  </div>
  {deleteTarget && <div className="modal-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && !deleteLoading && setDeleteTarget(null)}><div className="modal" role="dialog" aria-modal="true" aria-labelledby="delete-project-title"><div className="modal-heading"><div><span className="section-overline">删除作品</span><h2 id="delete-project-title">确认永久删除</h2></div><button className="icon-button" aria-label="关闭" disabled={deleteLoading} onClick={() => setDeleteTarget(null)}><X size={18} /></button></div><p className="confirm-text">即将删除《{deleteTarget.title}》及其全部章节、正文、编辑历史和关联素材。此操作不可恢复。</p><div className="modal-actions"><button type="button" className="secondary-button" disabled={deleteLoading} onClick={() => setDeleteTarget(null)}>取消</button><button type="button" className="dark-button danger-button" disabled={deleteLoading} onClick={confirmDelete}>{deleteLoading ? <LoaderCircle size={16} className="spin" /> : <Trash2 size={16} />}{deleteLoading ? '删除中' : '永久删除'}</button></div></div></div>}
  </>
}

function LibraryView({ ideas, onCreate, onEditIdea, onDeleteIdea, projects }) {
  const [query, setQuery] = useState('')
  const [labelFilter, setLabelFilter] = useState('全部')
  const [projectFilter, setProjectFilter] = useState('')
  const [pinnedOnly, setPinnedOnly] = useState(false)
  const [createOpen, setCreateOpen] = useState(false)
  const [editTarget, setEditTarget] = useState(null)
  const [deleteTarget, setDeleteTarget] = useState(null)
  const labels = ['全部', ...new Set(ideas.map((idea) => idea.label).filter(Boolean))]
  const normalizedQuery = query.trim().toLowerCase()
  const filtered = ideas.filter((idea) => {
    const haystack = [idea.title, idea.body, idea.label, idea.folder, ...(idea.tags || [])].join(' ').toLowerCase()
    return (!normalizedQuery || haystack.includes(normalizedQuery))
      && (labelFilter === '全部' || idea.label === labelFilter)
      && (!projectFilter || idea.projectId === projectFilter)
      && (!pinnedOnly || idea.pinned)
  })

  return <>
    <div className="page inner-page">
      <div className="page-heading">
        <div><span className="section-overline">创作知识库</span><h1>素材与灵感</h1><p>集中管理人物、设定、剧情锚点与随手灵感。</p></div>
        <button className="primary-button" onClick={() => setCreateOpen(true)}><Plus size={17} />新增素材</button>
      </div>

      <div className="library-toolbar material-toolbar">
        <div className="library-search"><Search size={16} /><input type="text" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="搜索标题、正文、目录或标签…" aria-label="搜索素材" /></div>
        <select className="material-project-filter" value={projectFilter} onChange={(event) => setProjectFilter(event.target.value)} aria-label="按作品筛选"><option value="">全部作品</option>{projects.map((project) => <option key={project.id} value={project.id}>{project.title}</option>)}</select>
        <button className={`material-pin-filter ${pinnedOnly ? 'selected' : ''}`} onClick={() => setPinnedOnly((value) => !value)}><Pin size={14} />只看置顶</button>
      </div>

      <div className="material-filter-row">
        <div className="filter-tabs">{labels.map((label) => <button key={label} className={labelFilter === label ? 'selected' : ''} onClick={() => setLabelFilter(label)}>{label}<span>{label === '全部' ? ideas.length : ideas.filter((idea) => idea.label === label).length}</span></button>)}</div>
        <span className="tiny-meta">{filtered.length} / {ideas.length} 条素材</span>
      </div>

      {filtered.length ? <div className="idea-grid material-grid">{filtered.map((idea) => {
        const project = projects.find((item) => item.id === idea.projectId)
        return <button className={`idea-card material-card ${idea.color} ${idea.pinned ? 'pinned' : ''}`} key={idea.id} onClick={() => setEditTarget(idea)}>
          <div className="idea-card-top"><span>{idea.label} · {idea.folder || '未分类'}</span>{idea.pinned ? <Pin size={15} /> : <MoreHorizontal size={16} />}</div>
          <h3>{idea.title}</h3>
          <p>{idea.body}</p>
          {(idea.tags || []).length > 0 && <div className="material-tags">{idea.tags.map((tag) => <span key={tag}>#{tag}</span>)}</div>}
          <div className="idea-card-foot"><span>{project?.title || '全局素材'} · {formatRelativeTime(idea.updatedAt || idea.createdAt, '刚刚')}</span><ArrowUpRight size={15} /></div>
        </button>
      })}</div> : <div className="empty-state"><div className="empty-state-icon"><Library size={28} /></div><h2>{ideas.length ? '没有匹配的素材' : '素材库还是空的'}</h2><p>{ideas.length ? '调整关键词或筛选条件再试试。' : '先记录一个人物、一条设定或一句突然出现的台词。'}</p>{!ideas.length && <button className="primary-button" onClick={() => setCreateOpen(true)}><Plus size={17} />新增第一条素材</button>}</div>}
    </div>

    {createOpen && <IdeaModal projects={projects} onClose={() => setCreateOpen(false)} onSubmit={(data) => { onCreate(data); setCreateOpen(false) }} />}
    {editTarget && <IdeaModal projects={projects} idea={editTarget} onClose={() => setEditTarget(null)} onSubmit={(data) => { onEditIdea(editTarget, data); setEditTarget(null) }} onDelete={() => { setDeleteTarget(editTarget); setEditTarget(null) }} />}
    {deleteTarget && <div className="modal-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && setDeleteTarget(null)}><div className="modal" role="dialog" aria-modal="true"><div className="modal-heading"><div><span className="section-overline">删除素材</span><h2>确认删除</h2></div><button className="icon-button" aria-label="关闭" onClick={() => setDeleteTarget(null)}><X size={18} /></button></div><p className="confirm-text">确定删除《{deleteTarget.title}》吗？</p><div className="modal-actions"><button type="button" className="secondary-button" onClick={() => setDeleteTarget(null)}>取消</button><button type="button" className="dark-button danger-button" onClick={() => { onDeleteIdea(deleteTarget); setDeleteTarget(null) }}>删除</button></div></div></div>}
  </>
}

function IdeaModal({ idea, projects, onClose, onSubmit, onDelete }) {
  const [label, setLabel] = useState(idea?.label || '灵感')
  const [title, setTitle] = useState(idea?.title || '')
  const [body, setBody] = useState(idea?.body || '')
  const [projectId, setProjectId] = useState(idea?.projectId || '')
  const [folder, setFolder] = useState(idea?.folder || '未分类')
  const [tags, setTags] = useState((idea?.tags || []).join('，'))
  const [pinned, setPinned] = useState(Boolean(idea?.pinned))
  const labels = ['灵感', '人物', '世界观', '场景', '冲突', '剧情', '台词', '设定']
  function submit(event) {
    event.preventDefault()
    if (!title.trim()) return
    onSubmit({ label, title: title.trim(), body: body.trim() || '记录下此刻的想法。', projectId: projectId || null, folder: folder.trim() || '未分类', tags: tags.split(/[,，]/).map((tag) => tag.trim()).filter(Boolean), pinned })
  }
  return <div className="modal-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}><div className="modal material-modal" role="dialog" aria-modal="true"><div className="modal-heading"><div><span className="section-overline">{idea ? '编辑创作素材' : '收集创作素材'}</span><h2>{idea ? '编辑素材卡' : '新素材卡'}</h2></div><button className="icon-button" aria-label="关闭" onClick={onClose}><X size={18} /></button></div><form onSubmit={submit}><label>类型<div className="idea-label-row">{labels.map((item) => <button type="button" key={item} className={label === item ? 'selected' : ''} onClick={() => setLabel(item)}>{item}</button>)}</div></label><label>标题<input name="title" autoFocus value={title} onChange={(event) => setTitle(event.target.value)} placeholder="一句话概括这条素材" maxLength={160} /></label><label>内容<textarea name="body" value={body} onChange={(event) => setBody(event.target.value)} placeholder="人物小传、世界观规则、剧情片段或灵感正文…" rows={7} maxLength={10000} /></label><div className="form-row"><label>目录<input value={folder} onChange={(event) => setFolder(event.target.value)} placeholder="例如：核心人物" maxLength={40} /></label><label>关联作品<select value={projectId} onChange={(event) => setProjectId(event.target.value)}><option value="">全局素材</option>{projects.map((project) => <option key={project.id} value={project.id}>{project.title}</option>)}</select></label></div><label>标签<input value={tags} onChange={(event) => setTags(event.target.value)} placeholder="逗号分隔，例如：女主，秘密，第一卷" /></label><label className="material-pin-toggle"><input type="checkbox" checked={pinned} onChange={(event) => setPinned(event.target.checked)} /><span><Pin size={14} />置顶这条素材</span></label><div className="modal-actions">{idea && <button type="button" className="secondary-button danger-button" onClick={onDelete}>删除</button>}<button type="button" className="secondary-button" onClick={onClose}>取消</button><button type="submit" className="dark-button">{idea ? '保存' : '创建'}</button></div></form></div></div>
}

function MaterialDetailModal({ item, onClose, onInsert, onOpenChapter, onDelete }) {
  const sourcePath = (item.tags || []).find((tag) => String(tag).startsWith('文件:'))?.slice(3)
  return <div className="modal-backdrop material-detail-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
    <div className="modal material-detail-modal" role="dialog" aria-modal="true" aria-labelledby="material-detail-title">
      <div className="modal-heading">
        <div>
          <span className="section-overline">{item.label || '资料'} · {item.folder || '未分类'}</span>
          <h2 id="material-detail-title">{item.title}</h2>
          {sourcePath && <p className="material-detail-path"><FileText size={13} />{sourcePath}</p>}
        </div>
        <button type="button" className="icon-button" aria-label="关闭资料查看器" onClick={onClose}><X size={18} /></button>
      </div>
      <div className="material-detail-body">
        <AgentMarkdown value={item.body || '（暂无内容）'} />
      </div>
      <div className="modal-actions">
        {sourcePath && onDelete && <button type="button" className="secondary-button danger-button" onClick={() => onDelete(item)}><Trash2 size={15} />删除文件</button>}
        <button type="button" className="secondary-button" onClick={onClose}>关闭</button>
        {onOpenChapter && <button type="button" className="secondary-button" onClick={onOpenChapter}><BookOpen size={15} />打开章节</button>}
        <button type="button" className="dark-button" onClick={() => onInsert(item)}><PenLine size={15} />插入正文</button>
      </div>
    </div>
  </div>
}

function MaterialPicker({ ideas, projectId, onClose, onInsert }) {
  const [query, setQuery] = useState('')
  const normalizedQuery = query.trim().toLowerCase()
  const relevant = sortIdeas(ideas.filter((idea) => (!idea.projectId || idea.projectId === projectId) && (!normalizedQuery || [idea.title, idea.body, idea.label, idea.folder, ...(idea.tags || [])].join(' ').toLowerCase().includes(normalizedQuery))))
  return <div className="modal-backdrop material-picker-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
    <div className="material-picker-dialog" role="dialog" aria-modal="true" aria-labelledby="material-picker-title">
      <div className="modal-heading"><div><span className="section-overline">写作辅助</span><h2 id="material-picker-title">插入素材</h2><p className="material-picker-subtitle">显示当前作品与全局素材，点击后插入光标位置。</p></div><button className="icon-button" aria-label="关闭" onClick={onClose}><X size={18} /></button></div>
      <div className="material-picker-search"><Search size={16} /><input autoFocus value={query} onChange={(event) => setQuery(event.target.value)} placeholder="搜索人物、设定、台词或标签…" /></div>
      <div className="material-picker-list">
        {relevant.length ? relevant.map((idea) => <button key={idea.id} className="material-picker-item" onClick={() => onInsert(idea)}>
          <span className={`material-picker-mark ${idea.color}`}>{idea.pinned ? <Pin size={14} /> : <Sparkles size={14} />}</span>
          <span className="material-picker-copy"><strong>{idea.title}</strong><small>{idea.label} · {idea.folder || '未分类'}</small><p>{idea.body}</p></span>
          <ArrowUpRight size={15} />
        </button>) : <div className="empty-state small"><Library size={20} /><p>{ideas.length ? '没有匹配的素材。' : '素材库为空，先去“素材与灵感”新增内容。'}</p></div>}
      </div>
    </div>
  </div>
}

function formatFileSize(value) {
  const bytes = Math.max(0, Number(value) || 0)
  if (bytes >= 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(1)} MB`
  if (bytes >= 1024) return `${Math.round(bytes / 1024)} KB`
  return `${bytes} B`
}

function readFileAsBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result || '').split(',')[1] || '')
    reader.onerror = () => reject(new Error('读取 Skill 文件失败'))
    reader.readAsDataURL(file)
  })
}

function SkillMarket({ user, onNotify, onSkillsChanged }) {
  const [items, setItems] = useState([])
  const [categories, setCategories] = useState(['写作', '审稿', '人物', '世界观', '效率', '其他'])
  const [reviewConfig, setReviewConfig] = useState({ mode: 'optional', configured: false, provider: 'static' })
  const [loading, setLoading] = useState(true)
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('')
  const [mineOnly, setMineOnly] = useState(false)
  const [uploadOpen, setUploadOpen] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [deleting, setDeleting] = useState(false)
  const [installingId, setInstallingId] = useState(null)
  const [reviewingId, setReviewingId] = useState(null)

  async function loadMarket() {
    setLoading(true)
    try {
      const response = await api.getSkillMarket()
      setItems(response.items || [])
      if (response.categories?.length) setCategories(response.categories)
      if (response.review) setReviewConfig(response.review)
    } catch (error) {
      onNotify(error.message || '技能市场读取失败')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { void loadMarket() }, [])

  const normalizedQuery = query.trim().toLowerCase()
  const filtered = items.filter((item) => {
    const haystack = [item.name, item.description, item.category, item.author?.name, ...(item.tags || [])].join(' ').toLowerCase()
    return (!normalizedQuery || haystack.includes(normalizedQuery))
      && (!category || item.category === category)
      && (!mineOnly || item.isOwner)
  })

  async function installSkill(item) {
    setInstallingId(item.id)
    try {
      const response = await api.installMarketSkill(item.id)
      setItems((current) => current.map((entry) => entry.id === item.id ? response.item : entry))
      await onSkillsChanged?.({ notifyResult: false })
      onNotify(`已导入 ${item.name}，现在可以在 Skill 选择器中使用`)
    } catch (error) {
      onNotify(error.message || 'Skill 导入失败')
    } finally {
      setInstallingId(null)
    }
  }

  async function uninstallSkill(item) {
    setInstallingId(item.id)
    try {
      await api.uninstallMarketSkill(item.id)
      setItems((current) => current.map((entry) => entry.id === item.id ? { ...entry, installed: false, installCount: Math.max(0, Number(entry.installCount || 0) - 1) } : entry))
      await onSkillsChanged?.({ notifyResult: false })
      onNotify(`已从能力目录移除 ${item.name}`)
    } catch (error) {
      onNotify(error.message || 'Skill 移除失败')
    } finally {
      setInstallingId(null)
    }
  }

  async function reviewAgain(item) {
    setReviewingId(item.id)
    try {
      const response = await api.reviewMarketSkill(item.id)
      setItems((current) => current.map((entry) => entry.id === item.id ? response.item : entry))
      onNotify(`安全审查通过，${item.name} 已上架`)
    } catch (error) {
      onNotify(error.message || 'Skill 审查未通过')
      await loadMarket()
    } finally {
      setReviewingId(null)
    }
  }

  async function deleteSkill() {
    if (!deleteTarget) return
    setDeleting(true)
    try {
      await api.deleteMarketSkill(deleteTarget.id)
      setItems((current) => current.filter((item) => item.id !== deleteTarget.id))
      onNotify(`已下架 ${deleteTarget.name}`)
      setDeleteTarget(null)
    } catch (error) {
      onNotify(error.message || 'Skill 下架失败')
    } finally {
      setDeleting(false)
    }
  }

  const listedItems = items.filter((item) => item.isListed)
  const totalInstalls = listedItems.reduce((sum, item) => sum + Number(item.installCount || 0), 0)
  const creatorCount = new Set(listedItems.map((item) => item.author?.id).filter(Boolean)).size

  return <>
    <div className="page inner-page skill-market-page">
      <div className="page-heading">
        <div><span className="section-overline">COMMUNITY SKILLS</span><h1>技能市场</h1><p>发现其他作者分享的创作工作流，也可以发布自己的 Skill。</p></div>
        <button className="primary-button" onClick={() => setUploadOpen(true)}><UploadCloud size={17} />上传 Skill</button>
      </div>

      <section className="skill-market-overview">
        <div><Store size={21} /><span><strong>{listedItems.length}</strong><small>已上架技能</small></span></div>
        <div><UsersRound size={21} /><span><strong>{creatorCount}</strong><small>社区作者</small></span></div>
        <div><Download size={21} /><span><strong>{formatNumber(totalInstalls)}</strong><small>累计导入</small></span></div>
        <p className={reviewConfig.configured ? 'review-ready' : 'review-basic'}>
          {reviewConfig.configured ? <ShieldCheck size={15} /> : <ShieldAlert size={15} />}
          {reviewConfig.configured
            ? '发布前先做归档检查与专用模型严格安全审查；高风险内容不会进入市场。'
            : '当前仅启用基础文件审查；生产部署应配置专用审查模型后再开放上传。'}
        </p>
      </section>

      <div className="skill-market-toolbar">
        <div className="library-search"><Search size={16} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="搜索技能、作者或标签…" aria-label="搜索技能市场" /></div>
        <select value={category} onChange={(event) => setCategory(event.target.value)} aria-label="按技能分类筛选"><option value="">全部分类</option>{categories.map((item) => <option key={item} value={item}>{item}</option>)}</select>
        <button className={mineOnly ? 'selected' : ''} onClick={() => setMineOnly((value) => !value)}><UserRound size={14} />只看我的</button>
      </div>

      {loading ? <div className="skill-market-loading"><LoaderCircle size={22} className="spin" /><span>正在读取社区 Skill</span></div>
        : filtered.length ? <div className="skill-market-grid">{filtered.map((item) => <article className={`market-skill-card ${item.isListed ? '' : 'pending'}`} key={item.id}>
          <div className="market-skill-top">
            <span className="market-skill-icon"><Package size={20} /></span>
            <span className="market-category">{item.category}</span>
            <span className={`market-review-badge ${item.isListed ? 'verified' : 'pending'}`}>
              {item.isListed ? <ShieldCheck size={10} /> : <ShieldAlert size={10} />}
              {item.isListed ? '审查通过' : '待模型审查'}
            </span>
            {item.isOwner && <span className="market-owner">我的</span>}
          </div>
          <h2>{item.name}</h2>
          <p>{item.description}</p>
          <div className="market-skill-tags">{(item.tags || []).map((tag) => <span key={tag}>#{tag}</span>)}</div>
          <dl>
            <div><dt>作者</dt><dd>{item.author?.name || '匿名作者'}</dd></div>
            <div><dt>版本</dt><dd>v{item.version}</dd></div>
            <div><dt>文件</dt><dd>{formatFileSize(item.fileSize)}</dd></div>
          </dl>
          <footer>
            <span><Download size={13} />{formatNumber(item.installCount)} 次导入</span>
            {item.isOwner && <button type="button" className="market-delete" onClick={() => setDeleteTarget(item)}>下架</button>}
            {!item.isListed && item.isOwner && <button type="button" className="market-download" disabled={reviewingId === item.id} onClick={() => reviewAgain(item)}>{reviewingId === item.id ? <LoaderCircle size={14} className="spin" /> : <ShieldCheck size={14} />}{reviewingId === item.id ? '审查中' : '重新审查'}</button>}
            {item.isListed && item.installed && <button type="button" className="market-installed" disabled={installingId === item.id} onClick={() => uninstallSkill(item)}>{installingId === item.id ? <LoaderCircle size={14} className="spin" /> : <Check size={14} />}{installingId === item.id ? '处理中' : '已导入 · 移除'}</button>}
            {item.isListed && !item.installed && <button type="button" className="market-download" disabled={installingId === item.id} onClick={() => installSkill(item)}>{installingId === item.id ? <LoaderCircle size={14} className="spin" /> : <Download size={14} />}{installingId === item.id ? '导入中' : '导入使用'}</button>}
          </footer>
        </article>)}</div>
          : <div className="empty-state skill-market-empty"><Package size={27} /><h2>{items.length ? '没有匹配的 Skill' : '技能市场还没有内容'}</h2><p>{items.length ? '调整搜索词或筛选条件再试试。' : '成为第一个分享创作 Skill 的作者。'}</p><button className="primary-button" onClick={() => setUploadOpen(true)}><UploadCloud size={16} />上传第一个 Skill</button></div>}
    </div>

    {uploadOpen && <SkillUploadModal categories={categories} reviewConfig={reviewConfig} user={user} onClose={() => setUploadOpen(false)} onUploaded={(item) => { setItems((current) => [item, ...current]); setUploadOpen(false); onNotify(item.isListed ? `安全审查通过，已上架 ${item.name}` : `${item.name} 已保存，等待专用模型审查后上架`) }} />}
    {deleteTarget && <div className="modal-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && !deleting && setDeleteTarget(null)}><div className="modal" role="dialog" aria-modal="true"><div className="modal-heading"><div><span className="section-overline">下架技能</span><h2>下架《{deleteTarget.name}》？</h2></div><button className="icon-button" disabled={deleting} aria-label="关闭" onClick={() => setDeleteTarget(null)}><X size={18} /></button></div><p className="confirm-text">下架后其他用户将无法继续下载，已下载到本地的文件不会被删除。</p><div className="modal-actions"><button className="secondary-button" disabled={deleting} onClick={() => setDeleteTarget(null)}>取消</button><button className="dark-button danger-button" disabled={deleting} onClick={deleteSkill}>{deleting ? <LoaderCircle size={15} className="spin" /> : <Trash2 size={15} />}{deleting ? '下架中' : '确认下架'}</button></div></div></div>}
  </>
}

function SkillUploadModal({ categories, reviewConfig, user, onClose, onUploaded }) {
  const [form, setForm] = useState({ name: '', description: '', version: '1.0.0', category: '写作', tags: '' })
  const [file, setFile] = useState(null)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState('')

  async function submit(event) {
    event.preventDefault()
    setError('')
    if (!file) {
      setError('请选择一个 .md、.markdown 或 .zip Skill 文件')
      return
    }
    if (file.size > 2 * 1024 * 1024) {
      setError('Skill 文件不能超过 2 MB')
      return
    }
    setUploading(true)
    try {
      const contentBase64 = await readFileAsBase64(file)
      const response = await api.uploadMarketSkill({
        ...form,
        tags: form.tags.split(/[,，]/).map((tag) => tag.trim()).filter(Boolean),
        fileName: file.name,
        contentBase64,
      })
      onUploaded(response.item)
    } catch (uploadError) {
      setError(uploadError.message || 'Skill 上传失败')
    } finally {
      setUploading(false)
    }
  }

  return <div className="modal-backdrop skill-upload-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && !uploading && onClose()}>
    <div className="modal skill-upload-modal" role="dialog" aria-modal="true" aria-labelledby="skill-upload-title">
      <div className="modal-heading"><div><span className="section-overline">发布到社区</span><h2 id="skill-upload-title">上传 Skill</h2><p className="skill-upload-author">发布者：{user?.name}</p></div><button className="icon-button" disabled={uploading} aria-label="关闭" onClick={onClose}><X size={18} /></button></div>
      <form onSubmit={submit}>
        <div className="form-row"><label>Skill 名称<input autoFocus value={form.name} onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))} maxLength={80} placeholder="例如：长篇伏笔检查" required /></label><label>版本号<input value={form.version} onChange={(event) => setForm((current) => ({ ...current, version: event.target.value }))} maxLength={32} placeholder="1.0.0" required /></label></div>
        <label>简介<textarea value={form.description} onChange={(event) => setForm((current) => ({ ...current, description: event.target.value }))} maxLength={500} rows={4} placeholder="说明这个 Skill 能解决什么问题、适合什么场景…" required /></label>
        <div className="form-row"><label>分类<select value={form.category} onChange={(event) => setForm((current) => ({ ...current, category: event.target.value }))}>{categories.map((item) => <option key={item}>{item}</option>)}</select></label><label>标签<input value={form.tags} onChange={(event) => setForm((current) => ({ ...current, tags: event.target.value }))} placeholder="长篇，伏笔，连续性" /></label></div>
        <label className={`skill-file-picker ${file ? 'selected' : ''}`}>
          <input type="file" accept=".md,.markdown,.zip,text/markdown,application/zip" onChange={(event) => { setFile(event.target.files?.[0] || null); setError('') }} />
          <UploadCloud size={24} />
          <span><strong>{file ? file.name : '选择 Skill 文件'}</strong><small>{file ? `${formatFileSize(file.size)} · 点击可更换` : '支持 Markdown 或 ZIP，最大 2 MB'}</small></span>
        </label>
        <div className="skill-upload-safety">
          {reviewConfig.configured ? <ShieldCheck size={15} /> : <ShieldAlert size={15} />}
          <span>{reviewConfig.configured
            ? '提交后将先进行归档规则扫描和专用模型严格安全审查。内容不会自动执行，只有审查通过才会发布。'
            : '当前开发环境未配置专用审查模型，将只进行基础归档与秘密信息检查；生产环境会安全地阻止未审查发布。'}</span>
        </div>
        {error && <p className="skill-upload-error">{error}</p>}
        <div className="modal-actions"><button type="button" className="secondary-button" disabled={uploading} onClick={onClose}>取消</button><button type="submit" className="dark-button" disabled={uploading}>{uploading ? <LoaderCircle size={15} className="spin" /> : <UploadCloud size={15} />}{uploading ? '上传中' : '发布 Skill'}</button></div>
      </form>
    </div>
  </div>
}

function Deconstruct({ onNotify, onRunSkill }) {
  const [importOpen, setImportOpen] = useState(false)
  const [form, setForm] = useState({ title: '', length: '长篇', content: '' })
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState(null)
  const [resultOpen, setResultOpen] = useState(false)
  async function runAnalyze(event) {
    event.preventDefault()
    if (!form.content.trim()) { onNotify('请粘贴参考书正文'); return }
    const skill = form.length === '短篇' ? 'story-short-analyze' : 'story-long-analyze'
    setLoading(true)
    setResult(null)
    onNotify(`正在拆解《${form.title || '未命名'}》，请稍候`)
    try {
      const response = await api.runStoryAgent({
        message: `拆解《${form.title || '未命名'}》`,
        skill,
        payload: { content: form.content, title: form.title },
      })
      setResult(response)
      setResultOpen(true)
      onNotify(`拆文完成 · ${response.status}`)
    } catch (error) {
      setResult({ status: 'failed', result: { message: error.message }, selected_skill: skill, route: 'error' })
      setResultOpen(true)
      onNotify(error.message)
    } finally {
      setLoading(false)
    }
  }
  return <div className="page inner-page"><div className="page-heading"><div><span className="section-overline">结构工作室</span><h1>拆文台</h1><p>把读过的故事，变成下一本书的养分。</p></div><button className="primary-button" onClick={() => setImportOpen(true)}><FolderOpen size={17} />导入参考书</button></div><div className="empty-state"><div className="empty-state-icon"><BookOpenCheck size={28} /></div><h2>拆解一本参考书</h2><p>粘贴一本你合法持有的小说正文，AI 会拆解黄金三章、人设架构、爽点设计与节奏控制。</p><button className="primary-button" onClick={() => setImportOpen(true)}><FolderOpen size={17} />导入参考书</button></div><div className="analysis-grid"><div className="analysis-card"><span className="analysis-number">01</span><FileText size={20} /><h3>故事概要</h3><p>全书主线、章节索引与关键转折</p></div><div className="analysis-card"><span className="analysis-number">02</span><Users size={20} /><h3>人物图谱</h3><p>角色关系、动机链与状态变化</p></div><div className="analysis-card"><span className="analysis-number">03</span><Clock3 size={20} /><h3>节奏报告</h3><p>情绪触发、信息递进与爽点密度</p></div></div>{importOpen && <div className="modal-backdrop" role="presentation" onMouseDown={(e) => e.target === e.currentTarget && setImportOpen(false)}><div className="modal deconstruct-modal" role="dialog" aria-modal="true"><div className="modal-heading"><div><span className="section-overline">导入参考书</span><h2>拆解一本小说</h2></div><button className="icon-button" aria-label="关闭" onClick={() => setImportOpen(false)}><X size={18} /></button></div><form onSubmit={runAnalyze}><label>书名<input value={form.title} onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))} placeholder="例如：剑道独尊" maxLength={80} /></label><label>篇幅<select value={form.length} onChange={(e) => setForm((f) => ({ ...f, length: e.target.value }))}><option>长篇</option><option>短篇</option></select></label><label>正文<textarea value={form.content} onChange={(e) => setForm((f) => ({ ...f, content: e.target.value }))} placeholder="粘贴小说正文（至少黄金三章）…" rows={8} /></label><div className="modal-note"><Info size={16} /><span>请确保你合法持有该作品的使用权。拆文仅用于学习与文学批评。</span></div><div className="modal-actions"><button type="button" className="secondary-button" onClick={() => setImportOpen(false)}>取消</button><button type="submit" className="dark-button" disabled={loading}>{loading ? <LoaderCircle size={16} className="spin" /> : <BookOpenCheck size={16} />}{loading ? '拆文中' : '开始拆文'}</button></div></form></div></div>}{resultOpen && result && <SkillRunnerModal skill={result.selected_skill} skills={[]} loading={false} result={result} onClose={() => setResultOpen(false)} onRun={() => {}} draft="" />}</div>
}

// 高级工具：只保留作者真正会单独打开的低频/专项能力
const toolkitSkillGroups = [
  {
    label: '题材趋势',
    skills: ['story-long-scan', 'story-short-scan'],
  },
  {
    label: '润色审稿',
    skills: ['story-deslop', 'story-review'],
  },
]

// 每个 skill 卡片的展示信息
const skillCardMeta = {
  'story-long-scan': { label: '长篇题材趋势', desc: '基于模型知识分析长篇热门题材与市场方向，不获取实时榜单', tone: 'coral', icon: 'Target' },
  'story-short-scan': { label: '短篇题材趋势', desc: '基于模型知识分析短篇选题与市场方向，不获取实时榜单', tone: 'coral', icon: 'Target' },
  'story-deslop': { label: '自然化润色', desc: '检查并改写套话与常见 AI 句式痕迹', tone: 'teal', icon: 'WandSparkles' },
  'story-review': { label: '章节诊断', desc: '结构化审查章节并输出评分与建议报告，不直接修改正文', tone: 'teal', icon: 'BrainCircuit' },
}

function Toolkit({ onNotify, skills, skillsLoading, onRefreshSkills, onRunSkill, onOpenSettings, onNavigate }) {
  const [guideOpen, setGuideOpen] = useState(false)
  const skillMap = useMemo(() => Object.fromEntries(skills.map((s) => [s.name, s])), [skills])
  const callable = callableSkill
  const listedSkills = toolkitSkillGroups.flatMap((group) => group.skills.map((name) => skillMap[name]).filter(Boolean))
  const readyCount = listedSkills.filter((s) => s.status === 'ready').length
  const needsModelCount = listedSkills.filter((s) => s.status === 'needs_model').length
  return <><div className="page inner-page"><div className="page-heading"><div><span className="section-overline">低频专项</span><h1>高级工具</h1><p>写作请走{ASSISTANT_NAME}与编辑器；这里只放题材趋势、自然化润色和章节诊断。</p></div><div className="page-heading-actions"><button className="text-button" onClick={onOpenSettings}><Settings2 size={15} />模型设置</button><button className="text-button" onClick={() => setGuideOpen(true)}><CircleHelp size={15} />使用指南</button></div></div>
  <div className="toolkit-redirect-card">
    <div><span className="section-overline">主路径</span><h2>想开书或继续写？</h2><p>建书方案用{ASSISTANT_NAME}，正文续写和润色在编辑器里更顺手。</p></div>
    <div className="toolkit-redirect-actions">
      <button className="primary-button" onClick={() => onNavigate('editor')}><PenLine size={16} />工作台</button>
      <button className="secondary-button" onClick={() => onNavigate('works')}><BookOpen size={16} />我的作品</button>
      <button className="secondary-button" onClick={() => onNavigate('deconstruct')}><BookOpenCheck size={16} />拆文台</button>
    </div>
  </div>
  <div className="toolkit-status-bar"><span className={`skill-status ${readyCount ? 'ready' : ''}`}>{readyCount} 可调用</span><span className="skill-status needs_model">{needsModelCount} 需模型</span><span className="tiny-meta">未配置模型时部分功能不可用，点击「模型设置」配置 LLM API</span></div>
  {toolkitSkillGroups.map((group) => {
    const groupSkills = group.skills.map((name) => skillMap[name]).filter(Boolean)
    if (!groupSkills.length) return null
    return <section className="toolkit-group" key={group.label}><div className="toolkit-group-label">{group.label}</div><div className="skill-card-grid">{groupSkills.map((skill) => {
      const card = skillCardMeta[skill.name] || { label: skill.name, desc: skill.description || '', tone: 'blue', icon: 'Sparkles' }
      const Icon = card.icon === 'BrainCircuit' ? BrainCircuit : card.icon === 'PenLine' ? PenLine : card.icon === 'Target' ? Target : card.icon === 'WandSparkles' ? WandSparkles : card.icon === 'Settings2' ? Settings2 : Sparkles
      const canCall = callable(skill)
      return <button className={`skill-card ${card.tone} ${canCall ? '' : 'disabled'}`} key={skill.name} disabled={!canCall} onClick={() => canCall && onRunSkill(skill.name)}><div className="skill-card-top"><span className={`skill-card-icon ${card.tone}`}><Icon size={22} /></span><span className={`skill-status ${skill.status}`}>{skill.status === 'ready' ? '可调用' : skill.status === 'needs_model' ? '需模型' : skill.status === 'registered' ? '待适配' : '不可用'}</span></div><h3>{card.label}</h3><p>{card.desc}</p><div className="skill-card-foot"><span>{skill.name}</span>{skill.version && <span className="tiny-meta">v{skill.version}</span>}<ArrowUpRight size={16} /></div></button>
    })}</div></section>
  })}
  <div className="tool-footer"><Sparkles size={17} /><span>叙事工坊 0.1 · 本地工作区</span><button className="text-button" disabled={skillsLoading} onClick={() => onRefreshSkills()}>{skillsLoading ? <LoaderCircle size={14} className="spin" /> : null}{skillsLoading ? '刷新中' : '刷新状态'} {!skillsLoading && <ArrowUpRight size={14} />}</button></div></div>{guideOpen && <GuideModal onClose={() => setGuideOpen(false)} />}</>
}

function GuideModal({ onClose }) {
  return <div className="modal-backdrop" role="presentation" onMouseDown={(e) => e.target === e.currentTarget && onClose()}><div className="modal guide-modal" role="dialog" aria-modal="true"><div className="modal-heading"><div><span className="section-overline">使用指南</span><h2>叙事工坊怎么用</h2></div><button className="icon-button" aria-label="关闭" onClick={onClose}><X size={18} /></button></div><div className="guide-content"><h3>开始创作</h3><p>优先打开「{ASSISTANT_NAME}」，先描述想法，再确认篇幅、题材和设定，生成建书方案。也可以在「我的作品」手动新建。</p><h3>章节写作</h3><p>进入编辑器后，续写、自然化润色、章节诊断和素材插入都在当前章节上下文中完成，正文会自动保存。诊断类 Skill 输出报告，不会直接修改正文。</p><h3>素材库</h3><p>集中管理人物、设定、剧情锚点与灵感卡，可关联到具体作品。</p><h3>高级工具</h3><p>题材趋势分析、自然化润色和章节诊断放在这里；趋势分析基于模型知识，不获取实时榜单。拆文台用于分析你合法持有并主动提供的参考正文。</p><h3>设置</h3><p>在左下角「设置」中配置 OpenAI 兼容的 API Base URL、Key 和模型名，所有 AI 调用会使用此配置。</p></div><div className="modal-actions"><button type="button" className="dark-button" onClick={onClose}>知道了</button></div></div></div>
}

function ReviewReport({ report, onClose }) {
  const verdictLabels = { APPROVE: '可以发布', CONCERNS: '修改后发布', REJECT: '暂不发布' }
  const categoryLabels = { structure: '结构', character: '人物', prose: '文字', consistency: '一致性', platform: '平台', factual: '事实', format: '格式', causal: '因果', rule_boundary: '规则边界' }
  const normalized = report?.severityCounts ? report : normalizeReviewReport(report)
  const counts = normalized.severityCounts
  return <div className="modal-backdrop review-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
    <div className="review-dialog" role="dialog" aria-modal="true" aria-labelledby="review-report-title">
      <header className="review-report-header">
        <div>
          <span className="section-overline">{normalized.skill}{normalized.skillVersion ? ` · v${normalized.skillVersion}` : ' · YeMu Agent Runtime'}</span>
          <h2 id="review-report-title">章节审稿报告</h2>
        </div>
        <button className="icon-button" aria-label="关闭审稿报告" title="关闭" onClick={onClose}><X size={19} /></button>
      </header>
      <div className="review-verdict">
        <div className={`verdict-mark ${normalized.verdict.toLowerCase()}`}><span>{normalized.score ?? '—'}</span><small>评分</small></div>
        <div><span className="review-verdict-label">{verdictLabels[normalized.verdict] || normalized.verdict}</span><p>{normalized.summary}</p></div>
        <div className="severity-summary">{['S1', 'S2', 'S3', 'S4'].map((severity) => <span key={severity} className={`severity-pill ${severity.toLowerCase()}`}>{severity} {counts[severity] || 0}</span>)}</div>
      </div>
      <dl className="review-metadata">
        <div><dt>请求模式</dt><dd>{normalized.requestedMode}</dd></div>
        <div><dt>执行模式</dt><dd>{normalized.effectiveMode}</dd></div>
        <div><dt>降级路径</dt><dd>{normalized.fallback}</dd></div>
        <div><dt>平台规则</dt><dd>{normalized.rubric}</dd></div>
        <div><dt>规则来源</dt><dd>{normalized.rubricSource}</dd></div>
      </dl>
      <section className="review-findings">
        <div className="review-section-heading"><h3>问题清单</h3><span>{normalized.findings.length} 项</span></div>
        {normalized.findings.length ? normalized.findings.map((finding, index) => <article className="review-finding" key={`${finding.location}-${index}`}>
          <div className="finding-topline"><span className={`severity-pill ${finding.severity.toLowerCase()}`}>{finding.severity}</span><span>{categoryLabels[finding.category] || finding.category}</span>{finding.location && <span>{finding.location}</span>}</div>
          {finding.evidence && <blockquote>{finding.evidence}</blockquote>}
          <strong>{finding.issue}</strong>
          {finding.fix && <p><span>修改方向</span>{finding.fix}</p>}
        </article>) : normalized.output ? <AgentMarkdown value={normalized.output} /> : <div className="review-empty"><Check size={18} /><span>本轮审查未返回问题项</span></div>}
      </section>
    </div>
  </div>
}

function CommandPaletteIcon({ kind, icon }) {
  if (kind === 'chapter') return <FileText size={15} />
  if (kind === 'file') return <FileCode2 size={15} />
  if (kind === 'idea') return <Sparkles size={15} />
  if (icon === 'plus') return <Plus size={15} />
  if (icon === 'file-plus') return <FilePlus2 size={15} />
  if (icon === 'panel-left') return <PanelLeft size={15} />
  if (icon === 'panel-right') return <PanelRight size={15} />
  if (icon === 'focus') return <Maximize2 size={15} />
  if (icon === 'type') return <Type size={15} />
  if (icon === 'theme') return <Moon size={15} />
  if (icon === 'book') return <BookOpen size={15} />
  if (icon === 'network') return <Network size={15} />
  if (icon === 'library') return <Library size={15} />
  if (icon === 'stats') return <BarChart3 size={15} />
  if (icon === 'download') return <Download size={15} />
  if (icon === 'settings') return <Settings2 size={15} />
  if (icon === 'folder-tree') return <FolderTree size={15} />
  if (icon === 'folder') return <FolderOpen size={15} />
  return <Command size={15} />
}

function SearchModal({
  workspaceRoot = '',
  commands = [],
  chapters = [],
  ideas = [],
  onClose,
  onRunCommand,
  onSelectChapter,
  onOpenWorkspaceFile,
  onNavigate,
}) {
  const [query, setQuery] = useState('')
  const [treeNodes, setTreeNodes] = useState([])
  const [activeIndex, setActiveIndex] = useState(0)
  const inputRef = useRef(null)
  const listRef = useRef(null)

  useEffect(() => {
    inputRef.current?.focus()
  }, [])

  useEffect(() => {
    if (!workspaceRoot) return undefined
    let mounted = true
    api.getWorkspaceTree()
      .then((response) => {
        if (mounted && Array.isArray(response?.tree)) setTreeNodes(response.tree)
      })
      .catch(() => undefined)
    return () => { mounted = false }
  }, [workspaceRoot])

  const palette = useMemo(() => buildCommandPaletteItems({
    commands,
    chapters,
    treeNodes,
    ideas,
    query,
  }), [chapters, commands, ideas, query, treeNodes])

  useEffect(() => {
    setActiveIndex(0)
  }, [query])

  useEffect(() => {
    if (activeIndex >= palette.total && palette.total > 0) {
      setActiveIndex(palette.total - 1)
    }
  }, [activeIndex, palette.total])

  useEffect(() => {
    const activeEl = listRef.current?.querySelector(`[data-palette-index="${activeIndex}"]`)
    if (activeEl && typeof activeEl.scrollIntoView === 'function') {
      activeEl.scrollIntoView({ block: 'nearest' })
    }
  }, [activeIndex])

  function executeItem(item) {
    if (!item) return
    onClose()
    if (item.kind === 'command') {
      onRunCommand?.(item.commandId)
    } else if (item.kind === 'chapter') {
      void onSelectChapter?.(item.chapter)
      onNavigate?.('editor')
    } else if (item.kind === 'file') {
      onOpenWorkspaceFile?.(item.file)
    } else if (item.kind === 'idea') {
      onNavigate?.('library')
    }
  }

  function handleKeyDown(event) {
    if (event.key === 'Escape') {
      event.preventDefault()
      onClose()
      return
    }
    if (!palette.total) return
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      setActiveIndex((index) => (index + 1) % palette.total)
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      setActiveIndex((index) => (index - 1 + palette.total) % palette.total)
    } else if (event.key === 'Enter' && !event.isComposing && !event.nativeEvent?.isComposing) {
      event.preventDefault()
      executeItem(palette.flat[activeIndex] || palette.flat[0])
    }
  }

  return (
    <div className="modal-backdrop search-backdrop" role="presentation" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="search-dialog command-palette-dialog" role="dialog" aria-modal="true" aria-label="命令面板与全局搜索" onKeyDown={handleKeyDown}>
        <div className="search-input-wrap command-palette-input-wrap">
          <Search size={17} />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="输入命令、章节名、工作区文件路径或素材关键词…"
            aria-label="命令面板搜索"
          />
          {query && (
            <button type="button" className="icon-button small" aria-label="清空输入" onClick={() => setQuery('')}>
              <X size={15} />
            </button>
          )}
          <button type="button" className="icon-button small" aria-label="关闭命令面板" onClick={onClose}>
            <X size={17} />
          </button>
        </div>
        <div className="search-results command-palette-results" ref={listRef} role="listbox" aria-label="匹配结果">
          {palette.total === 0 ? (
            <div className="search-hint">没有匹配「{query}」的命令、章节、文件或素材</div>
          ) : (
            palette.groups.map((group) => (
              <div className="search-group command-palette-group" key={group.id}>
                <span className="search-group-label">{group.label}</span>
                {group.items.map((item) => {
                  const selected = item.flatIndex === activeIndex
                  return (
                    <button
                      type="button"
                      key={item.id}
                      role="option"
                      aria-selected={selected}
                      data-palette-index={item.flatIndex}
                      className={`search-result-item command-palette-item ${selected ? 'is-selected' : ''}`}
                      onMouseEnter={() => setActiveIndex(item.flatIndex)}
                      onClick={() => executeItem(item)}
                    >
                      <span className={`command-palette-icon kind-${item.kind}`}>
                        <CommandPaletteIcon kind={item.kind} icon={item.icon} />
                      </span>
                      <span className="command-palette-copy">
                        <span className="search-result-title">{item.title}</span>
                        {item.subtitle && <span className="command-palette-sub">{item.subtitle}</span>}
                      </span>
                      {item.active && <span className="command-palette-active-dot" title="已开启" />}
                      {item.shortcut && <kbd className="command-palette-kbd">{item.shortcut}</kbd>}
                    </button>
                  )
                })}
              </div>
            ))
          )}
        </div>
        <div className="command-palette-footer">
          <span><kbd>↑</kbd><kbd>↓</kbd> 移动</span>
          <span><kbd>↵</kbd> 执行 / 打开</span>
          <span><kbd>Esc</kbd> 关闭</span>
          <span className="command-palette-count">{palette.total} 项</span>
        </div>
      </div>
    </div>
  )
}

function ImportProjectModal({ loading, onClose, onImport }) {
  const [title, setTitle] = useState('')
  const [type, setType] = useState('长篇')
  const [genre, setGenre] = useState('未分类')
  const [content, setContent] = useState('')
  const [fileName, setFileName] = useState('')
  const [error, setError] = useState('')
  const chapters = useMemo(() => parseNovelText(content), [content])
  const totalWords = useMemo(() => chapters.reduce((total, chapter) => total + chapter.content.replace(/\s/g, '').length, 0), [chapters])

  async function chooseFile(event) {
    const file = event.target.files?.[0]
    if (!file) return
    if (file.size > 20 * 1024 * 1024) {
      setError('文件不能超过 20 MB')
      return
    }
    try {
      const text = await file.text()
      setContent(text)
      setFileName(file.name)
      setTitle((current) => current || file.name.replace(/\.[^.]+$/, '').slice(0, 80))
      setError('')
    } catch {
      setError('文件读取失败，请换一个 TXT 文件重试')
    }
  }

  function submit(event) {
    event.preventDefault()
    if (!title.trim()) {
      setError('请填写作品名')
      return
    }
    if (!chapters.length) {
      setError('请选择 TXT 文件或粘贴正文')
      return
    }
    if (chapters.length > 500) {
      setError('单次最多导入 500 个章节')
      return
    }
    if (chapters.some((chapter) => chapter.content.length > 500000)) {
      setError('存在超过 500,000 字符的单章，请先拆分后再导入')
      return
    }
    setError('')
    onImport({ title: title.trim(), type, genre: genre.trim() || '未分类', chapters })
  }

  return <div className="modal-backdrop import-project-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && !loading && onClose()}><div className="modal import-project-modal" role="dialog" aria-modal="true" aria-labelledby="import-project-title"><div className="modal-heading"><div><span className="section-overline">本地 TXT</span><h2 id="import-project-title">导入本地文稿</h2><p className="modal-subtitle">浏览器会在本地读取 TXT，并按“第X章、序章、番外、Chapter X”等标题规则拆分章节；此流程不调用 AI 或 story-import Skill。</p></div><button className="icon-button" aria-label="关闭导入" disabled={loading} onClick={onClose}><X size={18} /></button></div><form onSubmit={submit}><label className="import-file-picker"><input type="file" accept=".txt,text/plain" disabled={loading} onChange={chooseFile} /><span><FolderOpen size={18} /><strong>{fileName || '选择 TXT 文件'}</strong><small>也可以在下方直接粘贴全文</small></span></label><div className="form-row"><label>作品名<input autoFocus value={title} onChange={(event) => setTitle(event.target.value)} maxLength={80} placeholder="作品名称" /></label><label>篇幅<select value={type} onChange={(event) => setType(event.target.value)}><option>长篇</option><option>短篇</option><option>参考书</option></select></label></div><label>题材<input value={genre} onChange={(event) => setGenre(event.target.value)} maxLength={30} placeholder="例如：东方玄幻" /></label><label>全文<textarea value={content} onChange={(event) => { setContent(event.target.value); setFileName(''); setError('') }} rows={8} maxLength={10000000} placeholder="粘贴小说全文，章节标题单独占一行…" /></label>{content && <div className="import-detection"><div><BookOpen size={16} /><span>识别到 <strong>{chapters.length}</strong> 章</span></div><div><FileText size={16} /><span>约 <strong>{formatNumber(totalWords)}</strong> 字</span></div></div>}{chapters.length > 0 && <div className="import-preview">{chapters.slice(0, 6).map((chapter, index) => <span key={`${chapter.title}-${index}`}><b>{String(index + 1).padStart(2, '0')}</b>{chapter.title}<small>{formatNumber(chapter.content.replace(/\s/g, '').length)} 字</small></span>)}{chapters.length > 6 && <em>还有 {chapters.length - 6} 章…</em>}</div>}{error && <div className="skill-runner-validation" role="alert">{error}</div>}<div className="modal-actions"><button type="button" className="secondary-button" disabled={loading} onClick={onClose}>取消</button><button type="submit" className="dark-button" disabled={loading || !content.trim()}>{loading ? <LoaderCircle size={16} className="spin" /> : <Download size={16} />}{loading ? '导入中' : '开始导入'}</button></div></form></div></div>
}

function SmartCreateModal({ proposal, loading, onClose, onCreate }) {
  const [form, setForm] = useState(proposal)
  const [error, setError] = useState('')

  function update(field, value) {
    setForm((current) => ({ ...current, [field]: value }))
  }

  function updateChapter(index, field, value) {
    setForm((current) => ({ ...current, chapters: current.chapters.map((chapter, chapterIndex) => chapterIndex === index ? { ...chapter, [field]: value } : chapter) }))
  }

  function removeChapter(index) {
    setForm((current) => ({ ...current, chapters: current.chapters.filter((_, chapterIndex) => chapterIndex !== index) }))
  }

  function submit(event) {
    event.preventDefault()
    const normalized = {
      ...form,
      title: form.title.trim(),
      genre: form.genre.trim(),
      style: String(form.style || '').trim(),
      tone: form.tone.trim(),
      chapters: form.chapters.map((chapter) => ({ title: chapter.title.trim(), content: chapter.content.trim() })).filter((chapter) => chapter.title && chapter.content),
    }
    if (!normalized.title || !normalized.genre || !normalized.tone || !normalized.chapters.length) {
      setError('请补齐作品名、题材、故事主线和至少一个章节大纲')
      return
    }
    setError('')
    onCreate(normalized)
  }

  return <div className="modal-backdrop smart-create-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && !loading && onClose()}><div className="modal smart-create-modal" role="dialog" aria-modal="true" aria-labelledby="smart-create-title"><div className="modal-heading"><div><span className="section-overline">AI 方案校验</span><h2 id="smart-create-title">创建智能作品</h2><p className="modal-subtitle">确认书名、主线和章节大纲后，将一次性生成可编辑的作品。</p></div><button className="icon-button" aria-label="关闭智能创建" disabled={loading} onClick={onClose}><X size={18} /></button></div><form onSubmit={submit}><div className="form-row"><label>作品名<input autoFocus value={form.title} maxLength={80} onChange={(event) => update('title', event.target.value)} /></label><label>篇幅<select value={form.type} onChange={(event) => update('type', event.target.value)}><option>长篇</option><option>短篇</option></select></label></div><div className="form-row"><label>题材<input value={form.genre} maxLength={30} onChange={(event) => update('genre', event.target.value)} /></label><label>流派 / 核心爽点<input value={form.style || ''} maxLength={80} onChange={(event) => update('style', event.target.value)} placeholder="例如：克苏鲁悬疑" /></label></div><label>故事主线<textarea value={form.tone} rows={3} maxLength={2000} onChange={(event) => update('tone', event.target.value)} /></label><div className="smart-outline-heading"><span>初始章节</span><button type="button" className="secondary-button" disabled={loading || form.chapters.length >= 100} onClick={() => setForm((current) => ({ ...current, chapters: [...current.chapters, { title: `第 ${current.chapters.length + 1} 章`, content: '' }] }))}><Plus size={14} />添加章节</button></div><div className="smart-outline-list">{form.chapters.map((chapter, index) => <div className="smart-outline-item" key={index}><span className="smart-outline-index">{String(index + 1).padStart(2, '0')}</span><div><input aria-label={`第 ${index + 1} 章标题`} value={chapter.title} maxLength={100} onChange={(event) => updateChapter(index, 'title', event.target.value)} /><textarea aria-label={`第 ${index + 1} 章大纲`} value={chapter.content} rows={2} maxLength={5000} onChange={(event) => updateChapter(index, 'content', event.target.value)} /></div><button type="button" className="icon-button" aria-label={`删除第 ${index + 1} 章`} title="删除章节" disabled={loading || form.chapters.length <= 1} onClick={() => removeChapter(index)}><Trash2 size={15} /></button></div>)}</div>{error && <div className="skill-runner-validation" role="alert">{error}</div>}<div className="modal-actions"><button type="button" className="secondary-button" disabled={loading} onClick={onClose}>返回修改方案</button><button type="submit" className="dark-button" disabled={loading}>{loading ? <LoaderCircle size={16} className="spin" /> : <BookPlus size={16} />}{loading ? '创建中' : '创建并开始写作'}</button></div></form></div></div>
}

function NewProjectModal({ onClose, onCreate }) {
  return <div className="modal-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}><div className="modal" role="dialog" aria-modal="true" aria-labelledby="new-project-title"><div className="modal-heading"><div><span className="section-overline">开始一个新故事</span><h2 id="new-project-title">新建作品</h2></div><button className="icon-button" aria-label="关闭" title="关闭" onClick={onClose}><X size={18} /></button></div><form onSubmit={onCreate}><label>作品名<input name="title" autoFocus placeholder="例如：潮汐之上" /></label><div className="form-row"><label>篇幅<select name="type" defaultValue="长篇"><option>长篇</option><option>短篇</option><option>参考书</option></select></label><label>题材<select name="genre" defaultValue="现代言情"><ProjectGenreOptions /></select></label></div><label>流派 / 核心爽点<input name="style" maxLength={80} placeholder="例如：重生复仇、甜宠拉扯" /></label><div className="modal-note"><Sparkles size={16} /><span>创建后，你可以先写一句话故事核，其他设定随时补充。</span></div><div className="modal-actions"><button type="button" className="secondary-button" onClick={onClose}>取消</button><button type="submit" className="dark-button"><Plus size={16} />创建作品</button></div></form></div></div>
}

function ProjectGenreOptions({ value = '' }) {
  return <>
    {value && !PROJECT_GENRES.includes(value) && <option value={value}>{value}</option>}
    {PROJECT_GENRE_GROUPS.map((group) => <optgroup label={group.label} key={group.label}>
      {group.options.map((genre) => <option value={genre} key={genre}>{genre}</option>)}
    </optgroup>)}
  </>
}

function EditProjectModal({ project, onClose, onSave }) {
  const [form, setForm] = useState({ title: project.title, type: project.type, genre: project.genre, style: project.style || '', status: project.status, tone: project.tone })
  function submit(event) {
    event.preventDefault()
    onSave(form)
  }
  function update(field, value) { setForm((f) => ({ ...f, [field]: value })) }
  return <div className="modal-backdrop" role="presentation" onMouseDown={(e) => e.target === e.currentTarget && onClose()}><div className="modal" role="dialog" aria-modal="true"><div className="modal-heading"><div><span className="section-overline">编辑作品</span><h2>作品设置</h2></div><button className="icon-button" aria-label="关闭" onClick={onClose}><X size={18} /></button></div><form onSubmit={submit}><label>作品名<input value={form.title} onChange={(e) => update('title', e.target.value)} maxLength={80} /></label><div className="form-row"><label>篇幅<select value={form.type} onChange={(e) => update('type', e.target.value)}><option>长篇</option><option>短篇</option><option>参考书</option></select></label><label>题材<select value={form.genre} onChange={(e) => update('genre', e.target.value)}><ProjectGenreOptions value={form.genre} /></select></label></div><label>流派 / 核心爽点<input value={form.style} onChange={(e) => update('style', e.target.value)} maxLength={80} placeholder="例如：逆袭打脸、克苏鲁悬疑" /></label><label>状态<select value={form.status} onChange={(e) => update('status', e.target.value)}><option>构思中</option><option>连载中</option><option>已完结</option><option>已拆文</option></select></label><label>创作基调<input value={form.tone} onChange={(e) => update('tone', e.target.value)} maxLength={160} placeholder="一句话描述整体气质" /></label><div className="modal-actions"><button type="button" className="secondary-button" onClick={onClose}>取消</button><button type="submit" className="dark-button">保存</button></div></form></div></div>
}

function SkillRunnerModal({ skill, skills, loading, result, onClose, onRun, draft, initialMessage = '', context = null, canApplyToDraft = false, onApplyOutput, smartCreateMode = false, onUseSmartResult }) {
  const meta = skillMeta[skill] || { label: skill, command: '' }
  const skillInfo = skills.find((item) => item.name === skill)
  const needsContent = contentSkills.has(skill)
  const hasDraft = Boolean(draft.trim())
  const defaultUseDraft = needsContent && hasDraft && Boolean(context?.chapterId)
  const [message, setMessage] = useState(initialMessage || meta.command || '')
  const [useDraft, setUseDraft] = useState(defaultUseDraft)
  const [customContent, setCustomContent] = useState('')
  const [rewriteMode, setRewriteMode] = useState('similar')
  const [validationError, setValidationError] = useState('')

  useEffect(() => {
    setMessage(initialMessage || meta.command || '')
    setUseDraft(defaultUseDraft)
    setCustomContent('')
    setRewriteMode('similar')
    setValidationError('')
  }, [initialMessage, skill, defaultUseDraft, meta.command])

  const contextPayload = context ? {
    project_id: context.projectId || '',
    chapter_id: context.chapterId || '',
    project_type: context.projectType || '',
    genre: context.genre || '',
    style: context.style || '',
    premise: context.premise || '',
    preferred_writing_skill: context.preferredWritingSkill || '',
    chapter_title: context.chapterTitle || '',
    selected_text: context.selectedText || '',
    source_text: context.sourceText || draft,
    selection_start: context.selectionStart,
    selection_end: context.selectionEnd,
  } : {}
  const payload = needsContent ? { ...contextPayload, content: useDraft ? draft : customContent } : context ? { ...contextPayload, content: draft } : contextPayload
  if (context?.selectedText) payload.rewrite_mode = rewriteMode
  if (canApplyToDraft && skill !== 'story-review') payload.reviewable_edit = true

  function handleRun(event) {
    event.preventDefault()
    if (!message.trim()) return
    if (needsContent && !String(payload.content || '').trim()) {
      setValidationError('请使用当前正文，或粘贴需要处理的内容。')
      return
    }
    setValidationError('')
    onRun(skill, message, payload)
  }

  return <div className="modal-backdrop skill-runner-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
    <div className="skill-runner-dialog" role="dialog" aria-modal="true" aria-labelledby="skill-runner-title">
      <header className="skill-runner-header">
        <div>
          <span className="section-overline">{meta.label} · {skillInfo?.executor || 'skill'}</span>
          <h2 id="skill-runner-title">{meta.label}</h2>
          <p className="skill-runner-desc">{skillInfo?.description || ''}</p>
        </div>
        <button className="icon-button" aria-label="关闭" title="关闭" onClick={onClose}><X size={19} /></button>
      </header>

      <form className="skill-runner-form" onSubmit={handleRun}>
        <label className="skill-runner-field">
          <span>指令</span>
          <textarea value={message} onChange={(event) => setMessage(event.target.value)} placeholder="输入你的指令…" rows={2} />
        </label>
        {needsContent && (
          <div className="skill-runner-content-toggle">
            <button type="button" className={useDraft ? 'active' : ''} disabled={!hasDraft} onClick={() => setUseDraft(true)}>{hasDraft ? '使用当前正文' : '当前正文为空'}</button>
            <button type="button" className={!useDraft ? 'active' : ''} onClick={() => setUseDraft(false)}>粘贴正文</button>
            {!useDraft && <textarea value={customContent} onChange={(event) => setCustomContent(event.target.value)} placeholder="粘贴需要处理的正文…" rows={4} className="skill-runner-content-input" />}
          </div>
        )}
        {context?.selectedText && <div className="skill-runner-rewrite-modes" aria-label="局部重写长度"><span>重写方式</span>{[['similar', '相近长度'], ['expand', '扩写细节'], ['condense', '精简内容']].map(([value, label]) => <button type="button" key={value} className={rewriteMode === value ? 'active' : ''} onClick={() => setRewriteMode(value)}>{label}</button>)}</div>}
        {context?.selectedText && <div className="skill-runner-selection"><Highlighter size={14} /><span>已关联选中内容 · {formatNumber(context.selectedText.length)} 字</span></div>}
        {validationError && <div className="skill-runner-validation" role="alert">{validationError}</div>}
        <div className="skill-runner-actions">
          <button type="submit" className="dark-button" disabled={loading || !message.trim()}>
            {loading ? <LoaderCircle size={16} className="spin" /> : <Send size={16} />}
            <span>{loading ? '执行中' : '执行 Skill'}</span>
          </button>
        </div>
      </form>

      {result && <SkillResultPanel result={result} originalText={context?.selectedText || ''} canApplyToDraft={canApplyToDraft} hasSelection={Boolean(context?.selectedText)} onApplyOutput={onApplyOutput} smartCreateMode={smartCreateMode} onUseSmartResult={onUseSmartResult} />}
    </div>
  </div>
}

function SkillResultPanel({ result, originalText = '', canApplyToDraft = false, hasSelection = false, onApplyOutput, smartCreateMode = false, onUseSmartResult }) {
  const r = result.result || {}
  const checks = normalizeAgentChecks(r.checks)
  const findings = normalizeAgentFindings(r.findings)
  const statusLabel = { completed: '完成', needs_model: '需模型', needs_input: '需输入', needs_adapter: '需适配', failed: '失败' }[result.status] || result.status
  const isCompleted = result.status === 'completed'
  const proposal = r.edit_proposal || null
  const outputText = typeof (proposal?.revised_text ?? r.output) === 'string' ? (proposal?.revised_text ?? r.output) : r.output ? JSON.stringify(r.output, null, 2) : ''
  const [copied, setCopied] = useState(false)
  const [hunks, setHunks] = useState(() => buildEditHunks(originalText, outputText, proposal?.blocks || []))

  useEffect(() => {
    setHunks(buildEditHunks(originalText, outputText, proposal?.blocks || []))
  }, [originalText, outputText, proposal])

  const changedHunks = hunks.filter((hunk) => hunk.type !== 'equal')
  const reviewedText = changedHunks.length ? composeAcceptedText(hunks) : outputText
  function setAllHunks(accepted) { setHunks((current) => current.map((hunk) => hunk.type === 'equal' ? hunk : { ...hunk, accepted })) }
  function toggleHunk(id, accepted) { setHunks((current) => current.map((hunk) => hunk.id === id ? { ...hunk, accepted } : hunk)) }

  async function copyOutput() {
    if (!outputText) return
    try {
      if (!navigator.clipboard?.writeText) throw new Error('clipboard unavailable')
      await navigator.clipboard.writeText(outputText)
    } catch {
      const textarea = document.createElement('textarea')
      textarea.value = outputText
      textarea.style.position = 'fixed'
      textarea.style.opacity = '0'
      document.body.appendChild(textarea)
      textarea.select()
      document.execCommand('copy')
      textarea.remove()
    }
    setCopied(true)
    window.setTimeout(() => setCopied(false), 1600)
  }

  return <section className="skill-result-panel">
    <div className="skill-result-header">
      <span className={`skill-result-status ${result.status}`}>{statusLabel}</span>
      <span className="skill-result-skill">{result.selected_skill}</span>
      <span className="skill-result-route">{result.route}</span>
    </div>

    {result.status === 'needs_model' && (
      <div className="skill-result-notice"><Info size={15} /><p>{r.message || '执行该 Skill 需要配置 OPENAI_API_KEY。'}</p></div>
    )}
    {result.status === 'needs_input' && (
      <div className="skill-result-notice"><Info size={15} /><p>{r.message || '请补充所需输入。'}</p></div>
    )}
    {result.status === 'needs_adapter' && (
      <div className="skill-result-notice"><Info size={15} /><p>{r.message || '该 Skill 已注册，但当前应用还没有可执行它的适配器。'}</p></div>
    )}
    {result.status === 'failed' && (
      <div className="skill-result-notice skill-result-error"><Info size={15} /><p>{r.message || '执行失败。'}</p></div>
    )}

    {r.references_loaded && r.references_loaded.length > 0 && (
      <div className="skill-result-refs">
        <span className="skill-result-refs-label">已加载引用{r.references_truncated ? '（部分截断）' : ''}</span>
        <div className="skill-result-refs-list">{r.references_loaded.map((ref) => <span key={ref} className="skill-result-ref-chip">{ref}</span>)}</div>
      </div>
    )}

    {checks.length > 0 && (
      <div className="skill-result-checks">
        <span className="skill-result-checks-label">确定性检查 · {checks.length} 项</span>
        <div className="skill-result-checks-list">{checks.slice(0, 8).map((check, index) => <div key={index} className="skill-result-check">{check.severity && <span className={`severity-pill ${check.severity.toLowerCase()}`}>{check.severity}</span>}<span>{check.issue}</span></div>)}</div>
      </div>
    )}

    {outputText && (
      <div className="skill-result-output">
        <div className="skill-result-output-heading"><span className="skill-result-output-label">{proposal ? '可审阅修改建议' : isCompleted ? '输出' : '执行详情'}</span>{isCompleted && <div className="skill-result-output-actions"><button type="button" onClick={copyOutput}>{copied ? <Check size={14} /> : <Copy size={14} />}{copied ? '已复制' : '复制结果'}</button>{proposal && changedHunks.length > 0 && <><button type="button" onClick={() => setAllHunks(true)}>全部接受</button><button type="button" onClick={() => setAllHunks(false)}>全部拒绝</button></>}{smartCreateMode && onUseSmartResult && <button type="button" className="smart-result-button" onClick={() => onUseSmartResult(result)}><BookPlus size={14} />使用方案创建</button>}{canApplyToDraft && onApplyOutput && <><button type="button" onClick={() => onApplyOutput(reviewedText, 'insert', { taskId: result.taskId, summary: proposal?.summary || '' })}><PenLine size={14} />{hasSelection ? '应用已接受修改' : '插入正文'}</button><button type="button" className="replace-output" onClick={() => onApplyOutput(reviewedText, 'replace', { taskId: result.taskId, summary: proposal?.summary || '' })}><Wand2 size={14} />替换全文</button></>}</div>}</div>
        {proposal && proposal.summary && <p className="edit-proposal-summary"><Info size={14} />{proposal.summary}。以下内容尚未修改正文。</p>}
        {proposal && changedHunks.length > 0 ? <div className="edit-hunk-list">{changedHunks.map((hunk, index) => <article className={`edit-hunk ${hunk.accepted ? 'accepted' : 'rejected'}`} key={hunk.id}><header><strong>修改 {index + 1}</strong><span>{hunk.type === 'insert' ? '新增' : hunk.type === 'delete' ? '删除' : '替换'}</span><div><button className={hunk.accepted ? 'active' : ''} onClick={() => toggleHunk(hunk.id, true)}><Check size={13} />接受</button><button className={!hunk.accepted ? 'active' : ''} onClick={() => toggleHunk(hunk.id, false)}><X size={13} />拒绝</button></div></header>{hunk.original && <div className="edit-hunk-copy original"><span>原文</span><pre>{hunk.original}</pre></div>}{hunk.replacement && <div className="edit-hunk-copy replacement"><span>建议</span><pre>{hunk.replacement}</pre></div>}<p><Info size={13} />{hunk.reason}</p></article>)}</div> : originalText ? <div className="skill-result-comparison"><div><span>原文选区</span><pre>{originalText}</pre></div><div><span>AI 新内容</span><pre>{outputText}</pre></div></div> : <pre className="skill-result-output-text">{outputText}</pre>}
      </div>
    )}

    {findings.length > 0 && (
      <div className="skill-result-findings">
        <span className="skill-result-findings-label">问题清单 · {findings.length} 项</span>
        {findings.slice(0, 10).map((finding, index) => <div key={index} className="skill-result-finding"><span className={`severity-pill ${finding.severity.toLowerCase()}`}>{finding.severity}</span><strong>{finding.issue}</strong>{finding.fix && <p>{finding.fix}</p>}</div>)}
      </div>
    )}
  </section>
}

const TUI_THINKING_BUDGETS = Object.freeze({
  minimal: 1024,
  low: 2048,
  medium: 8192,
  high: 16384,
  xhigh: 32768,
  max: 32768,
})

const THINKING_BUDGET_LEVELS = ['minimal', 'low', 'medium', 'high', 'xhigh', 'max']

const TUI_COMPACTION_DEFAULTS = Object.freeze({
  enabled: true,
  strategy: 'context-full',
  thresholdPercent: -1,
  thresholdTokens: -1,
  reserveTokens: null,
  keepRecentTokens: 20000,
})

const MODEL_VENDOR_OPTIONS = [
  { id: 'openai', label: 'OpenAI', provider: 'openai', apiBaseUrl: '', description: '官方 API' },
  { id: 'anthropic', label: 'Anthropic', provider: 'anthropic', apiBaseUrl: '', description: 'Claude 官方 API' },
  { id: 'deepseek', label: 'DeepSeek', provider: 'openai', apiBaseUrl: 'https://api.deepseek.com/v1', description: 'OpenAI 兼容' },
  { id: 'openrouter', label: 'OpenRouter', provider: 'openai', apiBaseUrl: 'https://openrouter.ai/api/v1', description: '多模型聚合' },
  { id: 'custom', label: '自定义', provider: 'openai', apiBaseUrl: '', description: '代理或私有服务' },
]

function freshModelProfile(index, source = null) {
  const id = globalThis.crypto?.randomUUID?.() || `profile-${Date.now()}-${index}`
  return {
    id,
    name: source ? `${source.name || '模型连接'} 副本`.slice(0, 60) : `新连接 ${index + 1}`,
    vendor: source?.vendor || 'openai',
    provider: source?.provider === 'anthropic' ? 'anthropic' : 'openai',
    apiBaseUrl: source?.apiBaseUrl || '',
    apiKey: '',
    apiKeyMask: null,
    clearApiKey: false,
    model: source?.model || '',
    reasoningEffort: source?.reasoningEffort || '',
    thinkingBudgets: { ...TUI_THINKING_BUDGETS, ...(source?.thinkingBudgets || {}) },
    temperature: source?.temperature ?? 0.7,
    contextWindow: source?.contextWindow ?? '',
  }
}

function settingsFormValue(settings = {}) {
  const sourceProfiles = Array.isArray(settings.modelProfiles) && settings.modelProfiles.length
    ? settings.modelProfiles
    : [{
        id: 'default',
        name: '默认连接',
        vendor: settings.vendor || (settings.provider === 'anthropic' ? 'anthropic' : 'openai'),
        provider: settings.provider,
        apiBaseUrl: settings.apiBaseUrl,
        apiKeyMask: settings.apiKeyMask,
        model: settings.model,
        reasoningEffort: settings.reasoningEffort,
        thinkingBudgets: settings.thinkingBudgets,
        temperature: settings.temperature,
        contextWindow: settings.contextWindow,
      }]
  const modelProfiles = sourceProfiles.map((profile) => ({
    ...profile,
    apiKey: '',
    clearApiKey: false,
    thinkingBudgets: { ...TUI_THINKING_BUDGETS, ...(profile.thinkingBudgets || {}) },
    temperature: profile.temperature ?? 0.7,
    contextWindow: profile.contextWindow ?? '',
  }))
  const activeModelProfileId = modelProfiles.some((profile) => profile.id === settings.activeModelProfileId)
    ? settings.activeModelProfileId
    : modelProfiles[0].id
  return {
    activeModelProfileId,
    modelProfiles,
    compaction: { ...TUI_COMPACTION_DEFAULTS, ...(settings.compaction || {}) },
  }
}

const SETTINGS_SECTIONS = [
  { id: 'appearance', group: '常规', label: '外观与布局', description: '切换纸墨浅色与夜灯深色主题，调整三栏默认比例。', icon: Sun },
  { id: 'writing', group: '常规', label: '写作体验', description: '调整正文字号、行距、暖纸护眼、段首缩进与单章字数目标。', icon: PenLine },
  { id: 'model', group: 'AI 助手', label: '模型与 API', description: '配置模型供应商、API Key 与当前生效的模型连接。', icon: Bot },
  { id: 'generation', group: 'AI 助手', label: '生成与上下文', description: '管理思考强度、采样温度、模型能力与长对话自动压缩。', icon: BrainCircuit },
  { id: 'workspace', group: '工作区', label: '工作区与快捷键', description: '查看本地文件夹路径、自动保存机制与全局快捷键速查。', icon: Command },
]

function AppearanceSettingsPane({ preferences, preferencesSaved, onPreferencesChange }) {
  const themes = [
    { value: 'system', label: '跟随系统', note: '随系统明暗自动切换', swatch: 'system', icon: Settings2 },
    { value: 'light', label: '浅色纸墨', note: '宣纸微暖 · 松烟墨字', swatch: 'light', icon: Sun },
    { value: 'dark', label: '深色夜灯', note: '温炭夜读 · 柔和护眼', swatch: 'dark', icon: Moon },
  ]
  const defaultWidths = DEFAULT_EDITOR_PREFERENCES.panelWidths
  const widthsAreDefault = preferences.panelWidths.chapter === defaultWidths.chapter && preferences.panelWidths.assistant === defaultWidths.assistant

  return (
    <div className="settings-pane">
      {!preferencesSaved && (
        <p className="settings-preference-status is-warning" role="status">
          修改已生效，但本地存储暂不可用；重启应用后可能恢复默认设置。
        </p>
      )}
      <section className="settings-section">
        <div className="settings-section-heading">
          <div>
            <h3>界面主题</h3>
            <p>全站采用温润纸墨色系，明暗切换柔和不刺眼。</p>
          </div>
        </div>
        <div className="settings-theme-cards" role="group" aria-label="界面主题">
          {themes.map(({ value, label, note, swatch, icon: Icon }) => (
            <button
              type="button"
              key={value}
              className={`settings-theme-card ${preferences.theme === value ? 'active' : ''}`}
              aria-pressed={preferences.theme === value}
              onClick={() => onPreferencesChange({ theme: value })}
            >
              <span className={`settings-theme-swatch swatch-${swatch}`} aria-hidden="true">
                <i className="swatch-rail" />
                <i className="swatch-canvas" />
                <i className="swatch-accent" />
              </span>
              <span className="settings-theme-card-meta">
                <Icon size={15} />
                <strong>{label}</strong>
                {preferences.theme === value && <Check size={14} className="settings-theme-check" />}
              </span>
              <small>{note}</small>
            </button>
          ))}
        </div>
      </section>

      <section className="settings-section">
        <div className="settings-section-heading">
          <div>
            <h3>工作台栏宽</h3>
            <p>编辑器中可自由拖拽分隔线调整宽度，这里支持一键还原默认值。</p>
          </div>
        </div>
        <div className="settings-layout-card">
          <div className="settings-layout-metrics">
            <div>
              <small>左侧章节与资料栏</small>
              <strong>{preferences.panelWidths.chapter} px</strong>
            </div>
            <div>
              <small>右侧夜雨 AI 助手栏</small>
              <strong>{preferences.panelWidths.assistant} px</strong>
            </div>
          </div>
          <button
            type="button"
            className="secondary-button"
            disabled={widthsAreDefault}
            onClick={() => onPreferencesChange({ panelWidths: defaultWidths })}
          >
            恢复默认栏宽
          </button>
        </div>
      </section>
    </div>
  )
}

function WritingExperiencePane({ preferences, onPreferencesChange, writingAids, onWritingAidsChange }) {
  const aids = writingAids || { paragraphIndent: false, paperTone: 'clean', chapterTargetWords: 2000 }
  const targetWords = Number(aids.chapterTargetWords) || 0

  return (
    <div className="settings-pane">
      <section className="settings-section">
        <div className="settings-section-heading">
          <div>
            <h3>字号与行距</h3>
            <p>与编辑器工具栏「T」设置实时同步，只调整阅读观感，不改写 Markdown 原文。</p>
          </div>
        </div>
        <div className="settings-editor-options">
          <div className="settings-field">
            <span>正文字号</span>
            <div className="settings-choice-grid" role="group" aria-label="正文字号">
              {EDITOR_FONT_SIZES.map((option) => (
                <button
                  type="button"
                  key={option.value}
                  className={preferences.fontSize === option.value ? 'active' : ''}
                  aria-pressed={preferences.fontSize === option.value}
                  onClick={() => onPreferencesChange({ fontSize: option.value })}
                >
                  <strong>{option.label}</strong>
                  <small>{option.value} px</small>
                </button>
              ))}
            </div>
          </div>
          <div className="settings-field">
            <span>正文行距</span>
            <div className="settings-choice-grid" role="group" aria-label="正文行距">
              {EDITOR_LINE_HEIGHTS.map((option) => (
                <button
                  type="button"
                  key={option.value}
                  className={preferences.lineHeight === option.value ? 'active' : ''}
                  aria-pressed={preferences.lineHeight === option.value}
                  onClick={() => onPreferencesChange({ lineHeight: option.value })}
                >
                  <strong>{option.label}</strong>
                  <small>{option.value} 倍</small>
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {onWritingAidsChange && (
        <section className="settings-section">
          <div className="settings-section-heading">
            <div>
              <h3>纸面与排版辅助</h3>
              <p>面向长时间中文创作的护眼纸色、首行缩进与单章目标进度。</p>
            </div>
          </div>
          <div className="settings-editor-options">
            <div className="settings-field">
              <span>纸张色调</span>
              <div className="settings-choice-grid two-col" role="group" aria-label="纸张色调">
                {PAPER_TONES.map((tone) => (
                  <button
                    type="button"
                    key={tone.value}
                    className={aids.paperTone === tone.value ? 'active' : ''}
                    aria-pressed={aids.paperTone === tone.value}
                    onClick={() => onWritingAidsChange({ paperTone: tone.value })}
                  >
                    <strong>{tone.label}</strong>
                    <small>{tone.value === 'warm' ? '柔暖宣纸底色' : '清爽生宣亮白'}</small>
                  </button>
                ))}
              </div>
            </div>
            <div className="settings-field">
              <span>段落首行缩进</span>
              <div className="settings-choice-grid two-col" role="group" aria-label="段落首行缩进">
                <button
                  type="button"
                  className={!aids.paragraphIndent ? 'active' : ''}
                  aria-pressed={!aids.paragraphIndent}
                  onClick={() => onWritingAidsChange({ paragraphIndent: false })}
                >
                  <strong>齐头排版</strong>
                  <small>现代 Markdown 风格</small>
                </button>
                <button
                  type="button"
                  className={aids.paragraphIndent ? 'active' : ''}
                  aria-pressed={aids.paragraphIndent}
                  onClick={() => onWritingAidsChange({ paragraphIndent: true })}
                >
                  <strong>首行缩进 2 字</strong>
                  <small>传统中文书稿排式</small>
                </button>
              </div>
            </div>
          </div>

          <div className="settings-field settings-target-field">
            <span>单章目标字数</span>
            <div className="settings-target-pills" role="group" aria-label="单章目标字数">
              {CHAPTER_TARGET_WORD_OPTIONS.map((value) => (
                <button
                  type="button"
                  key={value}
                  className={targetWords === value ? 'active' : ''}
                  aria-pressed={targetWords === value}
                  onClick={() => onWritingAidsChange({ chapterTargetWords: value })}
                >
                  {value === 0 ? '关闭进度条' : `${value.toLocaleString()} 字`}
                </button>
              ))}
            </div>
          </div>
        </section>
      )}

      <section className="settings-section">
        <div className="settings-section-heading">
          <div>
            <h3>实时纸面预览</h3>
            <p>即时反映当前字号、行距、纸张色调与段首缩进效果。</p>
          </div>
        </div>
        <div
          className={`settings-writing-preview ${aids.paperTone === 'warm' ? 'paper-warm' : ''}`}
          aria-label="正文样式预览"
        >
          <span className="settings-preview-chapter">第 1 章 · 雨落码头</span>
          <p
            className={aids.paragraphIndent ? 'indent-paragraphs' : undefined}
            style={{ fontSize: `${preferences.fontSize}px`, lineHeight: preferences.lineHeight }}
          >
            {'夜色落在窗边，远处的灯塔缓缓扫过潮湿的石堤，故事从这一行开始。\n让温润的纸面与舒适的节奏，陪你安静写完下一章。'}
          </p>
        </div>
      </section>
    </div>
  )
}

function WorkspaceShortcutsPane({ workspaceRoot = '', projectTitle = '', onRevealWorkspace, onSwitchWorkspace }) {
  const desktop = isDesktopShell()
  const shortcuts = [
    { label: '打开命令面板 / 全局搜索', keys: formatShortcut('k') },
    { label: '保存当前章节或本地文件', keys: formatShortcut('s') },
    { label: '折叠 / 展开左侧导航条', keys: formatShortcut('b') },
    { label: '打开或切换作品工作区', keys: formatShortcut('o') },
    ...(desktop ? [{ label: '新建作品工作区', keys: formatShortcut('n', { shift: true }) }] : []),
    { label: '正文撤销', keys: formatShortcut('z') },
    { label: '正文重做', keys: formatShortcut('z', { shift: true }) },
    ...(desktop ? [{ label: '重新加载界面', keys: formatShortcut('r') }] : []),
  ]

  return (
    <div className="settings-pane">
      <section className="settings-section">
        <div className="settings-section-heading">
          <div>
            <h3>当前本地工作区</h3>
            <p>一文件夹一本书，正文与设定直接以纯文本 Markdown 存于磁盘，可随时用其他工具同步或备份。</p>
          </div>
        </div>
        <div className="settings-workspace-card">
          <div className="settings-workspace-row">
            <span className="settings-workspace-badge" aria-hidden="true">{(projectTitle || '叙').slice(0, 1)}</span>
            <div className="settings-workspace-copy">
              <strong>{projectTitle || '未命名工作区'}</strong>
              <code>{workspaceRoot || '浏览器模式'}</code>
            </div>
          </div>
          <div className="settings-workspace-actions">
            {desktop && workspaceRoot && (
              <button type="button" className="secondary-button" onClick={onRevealWorkspace}>
                <FolderTree size={15} />
                在文件管理器中打开
              </button>
            )}
            <button type="button" className="secondary-button" onClick={onSwitchWorkspace}>
              <FolderOpen size={15} />
              切换工作区
            </button>
          </div>
          <div className="settings-workspace-notes">
            <span><Check size={13} />正文与本地文件改动后约 1 秒自动落盘</span>
            <span><History size={13} />每次保存自动在 <code>.yemu/history/</code> 保留历史快照</span>
          </div>
        </div>
      </section>

      <section className="settings-section">
        <div className="settings-section-heading">
          <div>
            <h3>全局快捷键</h3>
            <p>已根据当前操作系统（{isMacPlatform() ? 'macOS' : 'Windows / Linux'}）自动适配快捷键。</p>
          </div>
        </div>
        <div className="settings-shortcut-list" role="list">
          {shortcuts.map((item) => (
            <div className="settings-shortcut-row" role="listitem" key={item.label}>
              <span>{item.label}</span>
              <kbd>{item.keys}</kbd>
            </div>
          ))}
        </div>
      </section>
    </div>
  )
}

function SettingsModal({
  initialCategory = 'appearance',
  preferences,
  preferencesSaved,
  onPreferencesChange,
  writingAids,
  onWritingAidsChange,
  workspaceRoot = '',
  projectTitle = '',
  onRevealWorkspace,
  onSwitchWorkspace,
  onClose,
  onNotify,
}) {
  const validInitial = SETTINGS_SECTIONS.some((section) => section.id === initialCategory) ? initialCategory : 'appearance'
  const [settings, setSettings] = useState(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [modelList, setModelList] = useState([])
  const [modelPickerOpen, setModelPickerOpen] = useState(false)
  const [showApiKey, setShowApiKey] = useState(false)
  const [modelCapabilities, setModelCapabilities] = useState(null)
  const [modelCapabilitiesById, setModelCapabilitiesById] = useState({})
  const [fetchingModels, setFetchingModels] = useState(false)
  const [activeSection, setActiveSection] = useState(validInitial)
  const [connectionStatus, setConnectionStatus] = useState('idle')
  const [loadError, setLoadError] = useState('')
  const [loadVersion, setLoadVersion] = useState(0)
  const [form, setForm] = useState(() => settingsFormValue())
  const modelPickerRef = useRef(null)

  useEffect(() => {
    let mounted = true
    setLoading(true)
    setLoadError('')
    api.getSettings()
      .then((response) => {
        if (!mounted) return
        const s = response.settings || {}
        setSettings(s)
        setModelCapabilities(s.modelCapabilities || null)
        setForm(settingsFormValue(s))
      })
      .catch((error) => { if (mounted) setLoadError(error.message || '读取模型设置失败') })
      .finally(() => { if (mounted) setLoading(false) })
    return () => { mounted = false }
  }, [loadVersion])

  useEffect(() => {
    function handleKeyDown(event) {
      if (event.key !== 'Escape') return
      if (modelPickerOpen) {
        event.stopPropagation()
        setModelPickerOpen(false)
      } else {
        onClose()
      }
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [modelPickerOpen, onClose])

  useEffect(() => {
    if (!modelPickerOpen) return undefined
    function handleOutside(event) {
      if (!modelPickerRef.current?.contains(event.target)) setModelPickerOpen(false)
    }
    document.addEventListener('mousedown', handleOutside)
    return () => document.removeEventListener('mousedown', handleOutside)
  }, [modelPickerOpen])

  const selectedProfile = form.modelProfiles.find((profile) => profile.id === form.activeModelProfileId) || form.modelProfiles[0]
  const currentSectionMeta = SETTINGS_SECTIONS.find((section) => section.id === activeSection) || SETTINGS_SECTIONS[0]
  const isModelSection = activeSection === 'model' || activeSection === 'generation'

  async function handleSave(event) {
    event.preventDefault()
    if (loading || loadError || !settings) return
    setSaving(true)
    try {
      const response = await api.updateSettings({
        activeModelProfileId: form.activeModelProfileId,
        modelProfiles: form.modelProfiles.map((profile) => ({
          id: profile.id,
          name: profile.name,
          vendor: profile.vendor,
          provider: profile.provider,
          apiBaseUrl: profile.apiBaseUrl,
          apiKey: profile.apiKey,
          clearApiKey: profile.clearApiKey,
          model: profile.model,
          reasoningEffort: profile.reasoningEffort,
          thinkingBudgets: profile.thinkingBudgets,
          temperature: profile.temperature,
          contextWindow: profile.contextWindow,
        })),
        compaction: form.compaction,
      })
      setSettings(response.settings)
      setModelCapabilities(response.settings?.modelCapabilities || null)
      setForm(settingsFormValue(response.settings))
      let availableModels = []
      let modelRefreshError = null
      if (response.settings?.apiKeyMask) {
        try {
          const modelResponse = await api.getModels({ profileId: response.settings.activeModelProfileId })
          availableModels = modelResponse.models || []
          setModelList(availableModels)
          setModelCapabilitiesById(modelResponse.modelCapabilities || {})
          setConnectionStatus('connected')
        } catch (error) {
          modelRefreshError = error
          setModelList([])
          setModelCapabilitiesById({})
          setConnectionStatus('error')
        }
      } else {
        setModelList([])
        setModelCapabilitiesById({})
        setConnectionStatus('idle')
      }
      window.dispatchEvent(new CustomEvent('story:model-settings-updated', {
        detail: { ...response.settings, availableModels },
      }))
      onNotify(modelRefreshError
        ? `设置已保存，但模型列表刷新失败：${modelRefreshError.message}`
        : availableModels.length
          ? `设置已保存 · 已刷新 ${availableModels.length} 个模型`
          : '设置已保存')
    } catch (error) {
      onNotify(error.message)
    } finally {
      setSaving(false)
    }
  }

  async function handleFetchModels() {
    setFetchingModels(true)
    setConnectionStatus('testing')
    try {
      const response = await api.getModels({
        profileId: selectedProfile.id,
        provider: selectedProfile.provider,
        apiBaseUrl: selectedProfile.apiBaseUrl,
        apiKey: selectedProfile.apiKey,
        clearApiKey: selectedProfile.clearApiKey,
      })
      const fetched = response.models || []
      setModelList(fetched)
      setModelCapabilitiesById(response.modelCapabilities || {})
      setModelCapabilities(response.modelCapabilities?.[selectedProfile.model] || modelCapabilities)
      setConnectionStatus('connected')
      if (fetched.length) setModelPickerOpen(true)
      else onNotify('连接成功，但接口没有返回可用模型')
    } catch (error) {
      setConnectionStatus('error')
      onNotify(error.message || '获取模型列表失败')
    } finally {
      setFetchingModels(false)
    }
  }

  function updateField(field, value) {
    setForm((current) => {
      const profiles = current.modelProfiles.map((profile) => {
        if (profile.id !== current.activeModelProfileId) return profile
        if (field !== 'model') return { ...profile, [field]: value }
        const capabilities = modelCapabilitiesById[value]
        const supported = new Set(capabilities?.supportedEfforts || [])
        const configured = profile.reasoningEffort
        const reasoningEffort = configured && configured !== 'off' && capabilities && !supported.has(configured)
          ? capabilities.effectiveEffort || ''
          : configured
        return { ...profile, model: value, reasoningEffort }
      })
      return { ...current, modelProfiles: profiles }
    })
    if (field === 'model') setModelCapabilities(modelCapabilitiesById[value] || null)
    if (['provider', 'apiBaseUrl', 'apiKey'].includes(field)) {
      setConnectionStatus('idle')
      setModelList([])
      setModelPickerOpen(false)
      setModelCapabilities(null)
      setModelCapabilitiesById({})
    }
  }

  function updateThinkingBudget(level, value) {
    setForm((current) => ({ ...current, modelProfiles: current.modelProfiles.map((profile) => profile.id === current.activeModelProfileId
      ? { ...profile, thinkingBudgets: { ...profile.thinkingBudgets, [level]: value } }
      : profile) }))
  }

  function updateCompaction(field, value) {
    setForm((current) => ({
      ...current,
      compaction: { ...current.compaction, [field]: value },
    }))
  }

  function selectProfile(profileId) {
    setForm((current) => ({ ...current, activeModelProfileId: profileId }))
    setModelList([])
    setModelPickerOpen(false)
    setShowApiKey(false)
    setModelCapabilitiesById({})
    setModelCapabilities(settings?.activeModelProfileId === profileId ? settings.modelCapabilities || null : null)
    setConnectionStatus('idle')
  }

  function addProfile(source = null) {
    if (form.modelProfiles.length >= 12) {
      onNotify('最多保存 12 个模型连接')
      return
    }
    setForm((current) => {
      const profile = freshModelProfile(current.modelProfiles.length, source)
      return { ...current, modelProfiles: [...current.modelProfiles, profile], activeModelProfileId: profile.id }
    })
    setModelList([])
    setModelPickerOpen(false)
    setShowApiKey(false)
    setModelCapabilities(null)
    setModelCapabilitiesById({})
    setConnectionStatus('idle')
    if (source) onNotify('已复制连接参数；为安全起见，API Key 不会复制')
  }

  function removeSelectedProfile() {
    if (form.modelProfiles.length <= 1) {
      onNotify('至少需要保留一个模型连接')
      return
    }
    setForm((current) => {
      const index = current.modelProfiles.findIndex((profile) => profile.id === current.activeModelProfileId)
      const modelProfiles = current.modelProfiles.filter((profile) => profile.id !== current.activeModelProfileId)
      const next = modelProfiles[Math.min(Math.max(index, 0), modelProfiles.length - 1)]
      return { ...current, modelProfiles, activeModelProfileId: next.id }
    })
    setModelList([])
    setModelPickerOpen(false)
    setShowApiKey(false)
    setModelCapabilities(null)
    setModelCapabilitiesById({})
    setConnectionStatus('idle')
  }

  function updateVendor(vendorId) {
    const option = MODEL_VENDOR_OPTIONS.find((item) => item.id === vendorId) || MODEL_VENDOR_OPTIONS.at(-1)
    setForm((current) => ({ ...current, modelProfiles: current.modelProfiles.map((profile) => {
      if (profile.id !== current.activeModelProfileId) return profile
      if (option.id === 'custom') return { ...profile, vendor: 'custom' }
      return { ...profile, vendor: option.id, provider: option.provider, apiBaseUrl: option.apiBaseUrl }
    }) }))
    setModelList([])
    setModelPickerOpen(false)
    setModelCapabilities(null)
    setModelCapabilitiesById({})
    setConnectionStatus('idle')
  }

  function clearSelectedApiKey() {
    setForm((current) => ({ ...current, modelProfiles: current.modelProfiles.map((profile) => profile.id === current.activeModelProfileId
      ? { ...profile, apiKey: '', apiKeyMask: null, clearApiKey: true }
      : profile) }))
    setConnectionStatus('idle')
  }

  const apiKeyPlaceholder = selectedProfile.apiKeyMask ? `已保存 ${selectedProfile.apiKeyMask}，留空保持不变` : '粘贴你的 API Key（如 sk-...）'
  const connectionCopy = {
    idle: selectedProfile.apiKeyMask || selectedProfile.apiKey ? '密钥已配置' : '尚未配置密钥',
    testing: '正在测试连接…',
    connected: `连接正常${modelList.length ? ` · ${modelList.length} 个模型` : ''}`,
    error: '连接测试失败',
  }[connectionStatus]
  const effectiveContextWindow = Number(selectedProfile.contextWindow) || Number(modelCapabilities?.contextWindow) || 100000
  const compactionThreshold = resolveWebCompactionThreshold(effectiveContextWindow, form.compaction)
  const availableReasoningOptions = reasoningOptionsForCapabilities(modelCapabilities)
  const explicitReasoning = selectedProfile.reasoningEffort && selectedProfile.reasoningEffort !== 'off'
  const temperaturePercent = `${Math.min(100, Math.max(0, (Number(selectedProfile.temperature) / 2) * 100))}%`
  const filteredModels = useMemo(() => {
    const q = String(selectedProfile.model || '').trim().toLowerCase()
    if (!q) return modelList.slice(0, 60)
    return modelList.filter((model) => model.toLowerCase().includes(q)).slice(0, 60)
  }, [modelList, selectedProfile.model])
  const navGroups = ['常规', 'AI 助手', '工作区']

  return (
    <div className="modal-backdrop settings-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <div className="settings-dialog settings-studio-dialog" role="dialog" aria-modal="true" aria-labelledby="settings-title">
        <div className="settings-layout settings-studio-layout">
          <aside className="settings-nav settings-studio-nav" aria-label="设置导航">
            <div className="settings-nav-brand">
              <span className="settings-nav-brand-icon" aria-hidden="true"><Settings2 size={16} /></span>
              <div>
                <h2 id="settings-title">设置</h2>
                <small>叙事工坊偏好中心</small>
              </div>
            </div>

            <div className="settings-nav-groups">
              {navGroups.map((groupName) => (
                <div className="settings-nav-group" key={groupName}>
                  <span className="settings-nav-group-label">{groupName}</span>
                  {SETTINGS_SECTIONS.filter((section) => section.group === groupName).map(({ id, label, icon: Icon }) => (
                    <button
                      type="button"
                      key={id}
                      className={`settings-nav-item ${activeSection === id ? 'active' : ''}`}
                      aria-current={activeSection === id ? 'page' : undefined}
                      onClick={() => setActiveSection(id)}
                    >
                      <Icon size={16} strokeWidth={1.8} />
                      <span>{label}</span>
                    </button>
                  ))}
                </div>
              ))}
            </div>

            {!loading && !loadError && (
              <div className={`settings-connection-state ${connectionStatus}`}>
                <span aria-hidden="true" />
                <div>
                  <strong>{connectionCopy}</strong>
                  <small>API Key 仅在本机加密保存</small>
                </div>
              </div>
            )}
          </aside>

          <div className="settings-content">
            <header className="settings-pane-header">
              <div>
                <h3>{currentSectionMeta.label}</h3>
                <p>{currentSectionMeta.description}</p>
              </div>
              <button type="button" className="icon-button" aria-label="关闭设置" title="关闭 (Esc)" onClick={onClose}>
                <X size={18} />
              </button>
            </header>

            {activeSection === 'appearance' ? (
              <AppearanceSettingsPane
                preferences={preferences}
                preferencesSaved={preferencesSaved}
                onPreferencesChange={onPreferencesChange}
              />
            ) : activeSection === 'writing' ? (
              <WritingExperiencePane
                preferences={preferences}
                onPreferencesChange={onPreferencesChange}
                writingAids={writingAids}
                onWritingAidsChange={onWritingAidsChange}
              />
            ) : activeSection === 'workspace' ? (
              <WorkspaceShortcutsPane
                workspaceRoot={workspaceRoot}
                projectTitle={projectTitle}
                onRevealWorkspace={onRevealWorkspace}
                onSwitchWorkspace={onSwitchWorkspace}
              />
            ) : loading ? (
              <div className="settings-loading"><LoaderCircle size={20} className="spin" /><span>正在读取模型设置…</span></div>
            ) : loadError ? (
              <div className="settings-load-error" role="alert"><Info size={22} /><p>{loadError}</p><button type="button" className="secondary-button" onClick={() => setLoadVersion((current) => current + 1)}>重新读取</button></div>
            ) : (
              <form id="model-settings-form" className="settings-form" onSubmit={handleSave}>
                <div className="settings-pane">
                  {activeSection === 'model' ? (
                    <>
                      <section className="settings-section">
                        <div className="settings-section-heading">
                          <div>
                            <h3>供应商与接入配置</h3>
                            <p>选择常用供应商或自定义兼容代理，填写 API Key 后点击「测试连接」自动拉取可用模型。</p>
                          </div>
                        </div>

                        <div className="settings-connection-fields">
                          <div className="settings-field">
                            <span>模型供应商</span>
                            <div className="settings-vendor-picker">
                              {MODEL_VENDOR_OPTIONS.map((option) => (
                                <button
                                  type="button"
                                  key={option.id}
                                  className={selectedProfile.vendor === option.id ? 'active' : ''}
                                  onClick={() => updateVendor(option.id)}
                                >
                                  <strong>{option.label}</strong>
                                  <small>{option.description}</small>
                                </button>
                              ))}
                            </div>
                          </div>

                          {selectedProfile.vendor === 'custom' && (
                            <div className="settings-provider-picker settings-protocol-picker">
                              <button type="button" className={selectedProfile.provider === 'openai' ? 'active' : ''} onClick={() => updateField('provider', 'openai')}>
                                <Bot size={17} />
                                <span><strong>OpenAI 兼容协议</strong><small>Chat Completions 接口（大多数中转站）</small></span>
                                <Check size={15} />
                              </button>
                              <button type="button" className={selectedProfile.provider === 'anthropic' ? 'active' : ''} onClick={() => updateField('provider', 'anthropic')}>
                                <Sparkles size={17} />
                                <span><strong>Anthropic 协议</strong><small>Claude Messages 原生接口</small></span>
                                <Check size={15} />
                              </button>
                            </div>
                          )}

                          <div className="settings-field-pair">
                            <label className="settings-field">
                              <span>连接名称</span>
                              <input type="text" maxLength="60" value={selectedProfile.name} onChange={(event) => updateField('name', event.target.value)} placeholder="例如：DeepSeek 写作主力" />
                            </label>
                            <label className="settings-field">
                              <span>API Base URL</span>
                              <input type="url" value={selectedProfile.apiBaseUrl} onChange={(e) => updateField('apiBaseUrl', e.target.value)} placeholder={selectedProfile.provider === 'anthropic' ? 'https://api.anthropic.com/v1' : 'https://api.openai.com/v1'} />
                            </label>
                          </div>

                          <div className="settings-field">
                            <div className="settings-field-label-row">
                              <span>API Key</span>
                              {selectedProfile.apiKeyMask && (
                                <button type="button" className="settings-clear-key" onClick={clearSelectedApiKey}>清除已保存密钥</button>
                              )}
                            </div>
                            <div className="settings-secret-wrap">
                              <input
                                type={showApiKey ? 'text' : 'password'}
                                value={selectedProfile.apiKey}
                                onChange={(e) => { updateField('apiKey', e.target.value); updateField('clearApiKey', false) }}
                                placeholder={apiKeyPlaceholder}
                                autoComplete="new-password"
                              />
                              <button
                                type="button"
                                className="settings-secret-toggle"
                                aria-label={showApiKey ? '隐藏 API Key' : '显示 API Key'}
                                title={showApiKey ? '隐藏密钥' : '显示密钥'}
                                onClick={() => setShowApiKey((visible) => !visible)}
                              >
                                {showApiKey ? <EyeOff size={15} /> : <Eye size={15} />}
                              </button>
                            </div>
                            <small>{selectedProfile.apiKeyMask ? `当前已保存 ${selectedProfile.apiKeyMask}，留空则继续使用原密钥。` : '仅保存在本地数据目录中，不会上传到任何第三方服务器。'}</small>
                          </div>

                          <div className="settings-model-row">
                            <div className="settings-field settings-model-field" ref={modelPickerRef}>
                              <span>默认模型</span>
                              <div className="settings-model-input-wrap">
                                <input
                                  type="text"
                                  value={selectedProfile.model}
                                  onFocus={() => { if (modelList.length) setModelPickerOpen(true) }}
                                  onChange={(e) => { updateField('model', e.target.value); if (modelList.length) setModelPickerOpen(true) }}
                                  placeholder={selectedProfile.provider === 'anthropic' ? '输入或选择 Claude 模型名' : '输入或选择模型名'}
                                />
                                {modelList.length > 0 && (
                                  <button
                                    type="button"
                                    className="settings-model-dropdown-btn"
                                    aria-label="展开可用模型列表"
                                    aria-expanded={modelPickerOpen}
                                    onClick={() => setModelPickerOpen((open) => !open)}
                                  >
                                    <ChevronDown size={15} />
                                  </button>
                                )}
                                {modelPickerOpen && filteredModels.length > 0 && (
                                  <div className="settings-model-popover" role="listbox" aria-label="可用模型列表">
                                    {filteredModels.map((model) => (
                                      <button
                                        type="button"
                                        role="option"
                                        aria-selected={selectedProfile.model === model}
                                        className={selectedProfile.model === model ? 'selected' : ''}
                                        key={model}
                                        onClick={() => { updateField('model', model); setModelPickerOpen(false) }}
                                      >
                                        <span>{model}</span>
                                        {selectedProfile.model === model && <Check size={14} />}
                                      </button>
                                    ))}
                                  </div>
                                )}
                              </div>
                              <small>可手动填写，或点击右侧「测试连接」后从列表点选。</small>
                            </div>
                            <button type="button" className={`settings-fetch-models ${connectionStatus === 'connected' ? 'success' : ''}`} disabled={fetchingModels} onClick={handleFetchModels}>
                              {fetchingModels ? <LoaderCircle size={15} className="spin" /> : connectionStatus === 'connected' ? <Check size={15} /> : <Zap size={15} />}
                              <span>{fetchingModels ? '连接中…' : connectionStatus === 'connected' ? '重新测试' : '测试连接'}</span>
                            </button>
                          </div>
                        </div>
                      </section>

                      <section className="settings-section">
                        <div className="settings-section-heading">
                          <div>
                            <h3>已保存的连接方案</h3>
                            <p>支持保存多组 API 配置（如日常续写 + 长文审稿），随时切换。</p>
                          </div>
                          <div className="settings-profile-header-actions">
                            <button type="button" className="settings-inline-action" disabled={form.modelProfiles.length >= 12} onClick={() => addProfile(selectedProfile)}>
                              <Copy size={13} />复制当前
                            </button>
                            <button type="button" className="settings-inline-action danger" disabled={form.modelProfiles.length <= 1} onClick={removeSelectedProfile}>
                              <Trash2 size={13} />删除
                            </button>
                            <button type="button" className="settings-add-profile" disabled={form.modelProfiles.length >= 12} onClick={() => addProfile()}>
                              <Plus size={14} />新增方案
                            </button>
                          </div>
                        </div>
                        <div className="settings-profile-list">
                          {form.modelProfiles.map((profile) => (
                            <button
                              type="button"
                              key={profile.id}
                              className={`settings-profile-card ${profile.id === form.activeModelProfileId ? 'active' : ''}`}
                              onClick={() => selectProfile(profile.id)}
                            >
                              <span className="settings-profile-icon">{profile.provider === 'anthropic' ? <Sparkles size={15} /> : <Bot size={15} />}</span>
                              <span className="settings-profile-copy">
                                <strong>{profile.name || '未命名连接'}</strong>
                                <small>{profile.model || MODEL_VENDOR_OPTIONS.find((item) => item.id === profile.vendor)?.label || '未指定模型'} · {profile.apiKeyMask || profile.apiKey ? '已配密钥' : '未配密钥'}</small>
                              </span>
                              <span className="settings-profile-state">{profile.id === settings?.activeModelProfileId ? '使用中' : profile.id === form.activeModelProfileId ? '已选中' : ''}</span>
                            </button>
                          ))}
                        </div>
                      </section>
                    </>
                  ) : (
                    <>
                      <section className="settings-section">
                        <div className="settings-section-heading">
                          <div>
                            <h3>推理与生成风格</h3>
                            <p>模型不支持某项参数时，服务端会自动兼容忽略。</p>
                          </div>
                        </div>
                        <div className="settings-connection-fields">
                          <label className="settings-field">
                            <span>思考强度</span>
                            <div className="settings-select-wrap">
                              <BrainCircuit size={16} />
                              <select value={selectedProfile.reasoningEffort} onChange={(e) => updateField('reasoningEffort', e.target.value)}>
                                {availableReasoningOptions.map((option) => (
                                  <option key={option.value || 'auto'} value={option.value}>
                                    {option.label}{option.value === '' ? '（模型默认）' : ` — ${option.description}`}
                                  </option>
                                ))}
                              </select>
                              <ChevronDown size={14} />
                            </div>
                            <small>{modelCapabilities?.reasoning === false ? '当前模型不支持可控思考。' : '仅展示当前模型支持的思考档位；档位越高，深度推理耗时越长。'}</small>
                          </label>

                          <label className="settings-field">
                            <div className="settings-field-label-row">
                              <span>采样温度</span>
                              <strong className="settings-temp-value">{Number(selectedProfile.temperature).toFixed(1)}</strong>
                            </div>
                            <input
                              type="range"
                              min="0"
                              max="2"
                              step="0.1"
                              value={selectedProfile.temperature}
                              onChange={(e) => updateField('temperature', Number(e.target.value))}
                              className="settings-slider"
                              style={{ '--slider-progress': temperaturePercent }}
                              disabled={explicitReasoning}
                            />
                            <div className="settings-range-labels"><span>0.0 严谨稳定</span><span>0.7 平衡自然</span><span>2.0 发散创意</span></div>
                            <small>{explicitReasoning ? '已启用思考强度，当前模型会自动忽略采样温度。' : '写小说推荐 0.7 – 1.0，审稿或大纲整理推荐 0.3 – 0.6。'}</small>
                          </label>
                        </div>
                      </section>

                      <section className="settings-section">
                        <div className="settings-section-heading">
                          <div>
                            <h3>上下文自动压缩</h3>
                            <p>长篇对话接近模型窗口上限时，将较早对话整理成摘要，持续保持连贯。</p>
                          </div>
                          <strong className="settings-threshold-preview">约 {compactTokenCount(compactionThreshold)} 触发</strong>
                        </div>
                        <div className="settings-provider-picker">
                          <button type="button" className={form.compaction.enabled && form.compaction.strategy !== 'off' ? 'active' : ''} onClick={() => setForm((current) => ({ ...current, compaction: { ...current.compaction, enabled: true, strategy: 'context-full' } }))}>
                            <Archive size={17} />
                            <span><strong>自动维护</strong><small>推荐，长对话自动摘要不中断</small></span>
                            <Check size={15} />
                          </button>
                          <button type="button" className={!form.compaction.enabled || form.compaction.strategy === 'off' ? 'active' : ''} onClick={() => setForm((current) => ({ ...current, compaction: { ...current.compaction, enabled: false, strategy: 'off' } }))}>
                            <X size={17} />
                            <span><strong>手动控制</strong><small>仅在输入 /compact 时压缩</small></span>
                            <Check size={15} />
                          </button>
                        </div>
                        <small className="settings-context-note">压缩只整理较早对话，最近内容保持原文；磁盘中的章节与设定文件不会被改动。</small>
                      </section>

                      <section className="settings-section settings-capability-section">
                        <div className="settings-section-heading">
                          <div>
                            <h3>当前模型能力与高级覆盖</h3>
                            <p>默认自动从模型目录识别，普通写作无需手动干预。</p>
                          </div>
                        </div>
                        <div className="settings-capability-strip">
                          <span><small>上下文窗口</small><strong>{compactTokenCount(modelCapabilities?.contextWindow || effectiveContextWindow)}</strong></span>
                          <span><small>最大输出</small><strong>{compactTokenCount(modelCapabilities?.maxTokens || 16384)}</strong></span>
                          <span><small>可控思考</small><strong>{modelCapabilities?.reasoning === false ? '不支持' : modelCapabilities?.reasoning === true ? '支持' : '自动识别'}</strong></span>
                        </div>
                        <details className="settings-advanced">
                          <summary>展开高级覆盖与压缩阈值参数</summary>
                          <div className="settings-advanced-body">
                            <label className="settings-field">
                              <span>上下文窗口覆盖</span>
                              <input type="number" min="100" max="2000000" step="1" value={selectedProfile.contextWindow} placeholder={modelCapabilities?.contextWindow ? `自动 · ${modelCapabilities.contextWindow}` : '自动识别'} onChange={(e) => updateField('contextWindow', e.target.value === '' ? '' : Number(e.target.value))} />
                              <small>留空即使用自动识别值；仅在私有代理目录不准确时填写。</small>
                            </label>
                            <div className="settings-number-row settings-advanced-grid">
                              <label className="settings-field">
                                <span>固定触发 Tokens</span>
                                <input type="number" min="-1" max="2000000" step="1" value={form.compaction.thresholdTokens} onChange={(event) => updateCompaction('thresholdTokens', Number(event.target.value))} />
                                <small>-1 表示自动计算</small>
                              </label>
                              <label className="settings-field">
                                <span>触发比例 %</span>
                                <input type="number" min="-1" max="99" step="1" value={form.compaction.thresholdPercent} onChange={(event) => updateCompaction('thresholdPercent', Number(event.target.value))} />
                                <small>-1 表示自动计算</small>
                              </label>
                              <label className="settings-field">
                                <span>预留 Tokens</span>
                                <input type="number" min="0" max="2000000" step="1" value={form.compaction.reserveTokens ?? ''} placeholder="自动 · 16384" onChange={(event) => updateCompaction('reserveTokens', event.target.value === '' ? null : Number(event.target.value))} />
                                <small>为回答与工具结果预留</small>
                              </label>
                              <label className="settings-field">
                                <span>保留最近 Tokens</span>
                                <input type="number" min="1" max="2000000" step="1" value={form.compaction.keepRecentTokens} onChange={(event) => updateCompaction('keepRecentTokens', Number(event.target.value))} />
                                <small>最近原文不进入摘要</small>
                              </label>
                            </div>
                            <div className="settings-thinking-budgets">
                              <div className="settings-thinking-budgets-heading"><span>精确思考预算</span><small>Tokens</small></div>
                              <div className="settings-thinking-budget-grid">
                                {THINKING_BUDGET_LEVELS.map((level) => (
                                  <label className="settings-field" key={level}>
                                    <span>{level === 'xhigh' ? 'XHigh' : `${level[0].toUpperCase()}${level.slice(1)}`}</span>
                                    <input type="number" min="0" max="128000" step="1" value={selectedProfile.thinkingBudgets[level]} onChange={(event) => updateThinkingBudget(level, Number(event.target.value))} />
                                  </label>
                                ))}
                              </div>
                              <small className="settings-thinking-budget-note">仅对按 Token 计费思考预算的模型生效。</small>
                            </div>
                          </div>
                        </details>
                      </section>
                    </>
                  )}
                </div>
              </form>
            )}

            <div className="settings-actions">
              {isModelSection ? (
                <>
                  <div className="settings-save-note">
                    <LockKeyhole size={14} />
                    <span>{settings ? `当前方案：${selectedProfile.name || '未命名连接'}` : '读取成功后即可保存'}</span>
                  </div>
                  <button type="button" className="secondary-button" onClick={onClose}>取消</button>
                  <button type="submit" form="model-settings-form" className="dark-button" disabled={saving || loading || Boolean(loadError) || !settings}>
                    {saving ? <LoaderCircle size={15} className="spin" /> : <Check size={15} />}
                    <span>{saving ? '保存中…' : '保存并应用'}</span>
                  </button>
                </>
              ) : (
                <>
                  <div className="settings-save-note">
                    <Check size={14} />
                    <span>偏好修改即时生效，自动保存在{isDesktopShell() ? '本机' : '当前浏览器'}</span>
                  </div>
                  <button type="button" className="dark-button" onClick={onClose}>完成</button>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

export default App
