import {
  BarChart3,
  BookOpen,
  Bot,
  BrainCircuit,
  Command,
  Library,
  Network,
  PenLine,
  Sun,
} from 'lucide-react'
import { EDITOR_AGENT_COMMANDS } from '../agent-commands.mjs'
import { buildAgentTurnView } from '../editor-agent.mjs'

export const ASSISTANT_NAME = '夜雨'
export const CHAPTER_RAIL_OPEN_KEY = 'yemu:chapter-rail-open'
export const SOURCE_REPOSITORY_URL = import.meta.env?.VITE_SOURCE_REPOSITORY_URL || 'https://github.com/rtiy1/YeMuAINoval'

export const PRIMARY_NAV_ITEMS = [
  { id: 'editor', label: '写作', fullLabel: '写作工作台', icon: PenLine },
  { id: 'works', label: '作品', fullLabel: '作品信息', icon: BookOpen },
  { id: 'relations', label: '关系图', fullLabel: '人物关系图', icon: Network },
  { id: 'library', label: '素材', fullLabel: '素材与灵感', icon: Library },
  { id: 'stats', label: '统计', fullLabel: '写作统计', icon: BarChart3 },
]

export const PROJECT_GENRE_GROUPS = [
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

export const PROJECT_GENRES = PROJECT_GENRE_GROUPS.flatMap((group) => group.options)

export const EDITOR_AGENT_COMMANDS_UI = EDITOR_AGENT_COMMANDS.map((item) => ({
  ...item,
  insertText: `/${item.name} `,
  kind: 'command',
}))

export const LOCAL_AGENT_COMMANDS = new Set([
  'help', 'settings', 'status', 'context', 'compact', 'model', 'models',
  'tools', 'memory', 'projects', 'use', 'chapters', 'chapter', 'draft',
  'history', 'new', 'rename', 'undo', 'apply', 'skills', 'tasks', 'task',
  'cancel', 'retry', 'confirm', 'queue', 'quit',
])

export const AGENT_REASONING_OPTIONS = [
  { value: '', label: 'Auto', shortLabel: '自动', description: '跟随模型默认思考策略', badge: '默认' },
  { value: 'off', label: 'Off', shortLabel: '关闭', description: '关闭可选思考；强制推理模型会使用最低档' },
  { value: 'low', label: 'Low', shortLabel: '低', description: '轻量思考，适合改写、摘要与快速润色' },
  { value: 'medium', label: 'Medium', shortLabel: '中', description: '均衡速度与质量，适合日常章节续写', badge: '推荐' },
  { value: 'high', label: 'High', shortLabel: '高', description: '深度推演，适合结构规划、人物与复杂修改' },
  { value: 'max', label: 'Max', shortLabel: '最高', description: '最高思考强度，充分展开长篇推演', badge: '最深' },
]

export function normalizeReasoningEffort(value) {
  const normalized = typeof value === 'string' ? value.trim().toLowerCase() : ''
  if (normalized === 'minimal') return 'low'
  if (normalized === 'xhigh') return 'high'
  if (['', 'off', 'low', 'medium', 'high', 'max'].includes(normalized)) return normalized
  return ''
}

export const SKILL_META = {
  story: { label: '智能创作路由', command: '我想写小说' },
  'story-long-write': { label: '长篇写作', command: '帮我规划并创作一本长篇小说', needsContent: false },
  'story-short-write': { label: '短篇写作', command: '帮我规划并创作一篇短篇小说', needsContent: false },
  'story-long-analyze': { label: '长篇正文分析', command: '分析我提供的长篇正文结构', needsContent: true },
  'story-short-analyze': { label: '短篇正文分析', command: '分析我提供的短篇正文结构', needsContent: true },
  'story-long-scan': { label: '长篇题材趋势', command: '分析长篇网文的题材与市场趋势；不要声称获取了实时榜单', needsContent: false },
  'story-short-scan': { label: '短篇题材趋势', command: '分析短篇网文的题材与市场趋势；不要声称获取了实时榜单', needsContent: false },
  'story-deslop': { label: '自然化润色', command: '对以下正文去 AI 味', needsContent: true },
  'story-review': { label: '章节诊断报告', command: '审查这一章并输出报告，不直接修改正文', needsContent: true },
  'story-import': { label: '粘贴文稿分析', command: '分析我粘贴的小说正文结构', needsContent: true },
  'story-publish': { label: '发布资料准备', command: '整理当前作品的平台发布资料（书名、简介、标签与封面准备）', needsContent: false },
  'story-setup': { label: '写作准备建议', command: '给我一份开始写书前的准备建议，不执行系统部署', needsContent: false },
  'story-relationship': { label: '人物关系图', command: '分析当前作品的人物关系并更新关系图', needsContent: false },
}

export const CONTENT_SKILLS = new Set([
  'story-deslop',
  'story-review',
  'story-long-analyze',
  'story-short-analyze',
  'story-import',
])

export const MEMORY_TYPE_LABELS = {
  character_state: '角色状态',
  event: '已发生事件',
  world_rule: '世界规则',
  chapter_summary: '章节摘要',
  canon_fact: '不可违背事实',
  voice_habit: '语言习惯',
}

export const FORESHADOW_STATUS_LABELS = {
  planned: '计划中',
  planted: '已埋入',
  resolved: '已回收',
  abandoned: '已放弃',
}

export const TUI_THINKING_BUDGETS = Object.freeze({
  minimal: 1024,
  low: 2048,
  medium: 8192,
  high: 16384,
  xhigh: 32768,
  max: 32768,
})

export const THINKING_BUDGET_LEVELS = ['low', 'medium', 'high', 'max']

export const DEFAULT_CONTEXT_WINDOW = 200_000
export const DEFAULT_COMPACTION_RESERVE_TOKENS = 32_768
export const DEFAULT_AUTO_COMPACTION_SOFT_CAP_TOKENS = 200_000

export const TUI_COMPACTION_DEFAULTS = Object.freeze({
  enabled: true,
  strategy: 'context-full',
  thresholdPercent: -1,
  thresholdTokens: -1,
  reserveTokens: null,
  keepRecentTokens: 48_000,
})

export const TEMPERATURE_PRESETS = [
  { value: 0.3, label: '严谨审稿', note: '逻辑稳健' },
  { value: 0.7, label: '均衡续写', note: '推荐默认' },
  { value: 1.0, label: '生动创意', note: '文风灵动' },
]

export const CONTEXT_WINDOW_PRESETS = [
  { value: '', label: '自动' },
  { value: 128000, label: '128K' },
  { value: 200000, label: '200K' },
  { value: 512000, label: '512K' },
  { value: 1000000, label: '1M' },
  { value: 2000000, label: '2M' },
]

export const COMPACTION_STRATEGY_PRESETS = [
  {
    id: 'balanced',
    label: '智能均衡',
    badge: '推荐',
    description: '1M 模型默认在 200K 附近压缩，兼顾文风连贯、响应速度与 200K 费用甜点区',
    patch: { enabled: true, strategy: 'context-full', thresholdTokens: -1, thresholdPercent: -1, reserveTokens: null, keepRecentTokens: 48000 },
  },
  {
    id: 'long-1m',
    label: '百万长记忆',
    badge: '1M 推荐',
    description: '约 400K 触发压缩并保留最近 96K 原文，适合整卷连贯创作与多章互校',
    patch: { enabled: true, strategy: 'context-full', thresholdTokens: 400000, thresholdPercent: -1, reserveTokens: null, keepRecentTokens: 96000 },
  },
  {
    id: 'full-window',
    label: '全窗满载',
    description: '按窗口 85% 触发（1M 即 850K），保留最近 128K 原文，最大化历史上下文',
    patch: { enabled: true, strategy: 'context-full', thresholdTokens: -1, thresholdPercent: 85, reserveTokens: null, keepRecentTokens: 128000 },
  },
  {
    id: 'economical',
    label: '轻量省费',
    description: '约 80K 触发压缩、保留最近 24K 原文，加快首字响应并降低日常润色成本',
    patch: { enabled: true, strategy: 'context-full', thresholdTokens: 80000, thresholdPercent: -1, reserveTokens: null, keepRecentTokens: 24000 },
  },
]

export const REVIEW_PLATFORM_OPTIONS = [
  { value: '通用网文', label: '通用网文', note: '均衡节奏与可读性' },
  { value: '番茄', label: '番茄', note: '强开篇钩子与快节奏' },
  { value: '起点', label: '起点', note: '世界观厚度与长线布局' },
  { value: '知乎盐言', label: '知乎盐言', note: '高密度冲突与反转张力' },
]

export function detectCompactionPresetId(compaction) {
  if (!compaction || compaction.enabled === false || compaction.strategy === 'off') return 'manual'
  const thresholdTokens = Number(compaction.thresholdTokens ?? -1)
  const thresholdPercent = Number(compaction.thresholdPercent ?? -1)
  const reserveTokens = compaction.reserveTokens ?? null
  const keepRecentTokens = Number(compaction.keepRecentTokens ?? TUI_COMPACTION_DEFAULTS.keepRecentTokens)
  const match = COMPACTION_STRATEGY_PRESETS.find(({ patch }) => (
    patch.thresholdTokens === thresholdTokens
    && patch.thresholdPercent === thresholdPercent
    && patch.reserveTokens === reserveTokens
    && patch.keepRecentTokens === keepRecentTokens
  ))
  return match ? match.id : 'custom'
}

export function formatChineseCharEstimate(tokens) {
  const value = Math.max(0, Number(tokens) || 0)
  const approxChars = Math.round(value * 0.55)
  if (approxChars >= 10000) {
    const wan = approxChars / 10000
    return `约 ${wan >= 10 ? Math.round(wan) : wan.toFixed(1)} 万字`
  }
  if (approxChars >= 1000) return `约 ${(approxChars / 1000).toFixed(1)} 千字`
  return `约 ${approxChars} 字`
}

export const MODEL_VENDOR_OPTIONS = [
  { id: 'openai', label: 'OpenAI', provider: 'openai', apiBaseUrl: '', description: '官方 API' },
  { id: 'anthropic', label: 'Anthropic', provider: 'anthropic', apiBaseUrl: '', description: 'Claude 官方 API' },
  { id: 'deepseek', label: 'DeepSeek', provider: 'openai', apiBaseUrl: 'https://api.deepseek.com/v1', description: 'OpenAI 兼容' },
  { id: 'openrouter', label: 'OpenRouter', provider: 'openai', apiBaseUrl: 'https://openrouter.ai/api/v1', description: '多模型聚合' },
  { id: 'custom', label: '自定义', provider: 'openai', apiBaseUrl: '', description: '代理或私有服务' },
]

export const SETTINGS_SECTIONS = [
  { id: 'appearance', group: '常规', label: '外观与布局', description: '切换纸墨浅色与夜灯深色主题，调整三栏默认比例。', icon: Sun },
  { id: 'writing', group: '常规', label: '写作体验', description: '调整正文字号、行距、暖纸护眼、段首缩进与单章字数目标。', icon: PenLine },
  { id: 'model', group: 'AI 助手', label: '模型与 API', description: '配置模型供应商、API Key 与当前生效的模型连接。', icon: Bot },
  { id: 'generation', group: 'AI 助手', label: '生成与上下文', description: '管理思考强度、采样温度、模型能力与长对话自动压缩。', icon: BrainCircuit },
  { id: 'workspace', group: '工作区', label: '工作区与快捷键', description: '查看本地文件夹路径、自动保存机制与全局快捷键速查。', icon: Command },
]

export const AUTH_QUOTES = [
  { chapter: '第 8 章', title: '风从旧码头来', text: '“她终于明白，潮水从来不是为了带走什么。它只是一次次回来，提醒岸边的人，时间仍在往前。”' },
  { chapter: '第 1 章', title: '雨落之前', text: '“故事往往从一个微不足道的决定开始，而命运只负责把它推向更远的地方。”' },
  { chapter: '第 17 章', title: '无人回信', text: '“他把最后一句话写在信里，等了很久，直到窗外的灯一盏一盏熄灭。”' },
  { chapter: '尾声', title: '仍在路上', text: '“写下去不是为了抵达结局，而是为了让此刻的心声，终于有一个可以回去的地方。”' },
]

export function artifactRailTab(application) {
  const changes = Array.isArray(application?.fileChanges) ? application.fileChanges : []
  const categories = changes.map((item) => `${item?.category || ''}/${item?.path || ''}`).join('\n')
  if (/正文/.test(categories)) return '目录'
  if (application?.chapters > 0 || /大纲/.test(categories)) return '大纲'
  if (application?.characters > 0 || /人物|角色/.test(categories)) return '人物'
  if (application?.worldbuilding > 0 || /设定|世界|词条|追踪/.test(categories)) return '设定'
  return '文件'
}

export function resolveWebCompactionThreshold(contextWindow, compaction) {
  const windowTokens = Math.max(2, Number(contextWindow) || DEFAULT_CONTEXT_WINDOW)
  const fixed = Number(compaction?.thresholdTokens)
  if (fixed > 0) return Math.min(windowTokens - 1, Math.max(1, Math.floor(fixed)))
  const percent = Number(compaction?.thresholdPercent)
  if (percent > 0) return Math.floor(windowTokens * (Math.min(99, Math.max(1, percent)) / 100))
  const proportional = Math.max(1, Math.floor(windowTokens * 0.15))
  const explicitReserve = compaction?.reserveTokens
  const reserve = explicitReserve == null
    ? Math.max(proportional, DEFAULT_COMPACTION_RESERVE_TOKENS)
    : Math.max(proportional, Number(explicitReserve) || 0)
  const effectiveReserve = (explicitReserve == null && reserve >= windowTokens - proportional) || reserve >= windowTokens
    ? proportional
    : reserve
  const windowThreshold = Math.max(0, Math.min(windowTokens - 1, windowTokens - effectiveReserve))
  if (explicitReserve == null && windowThreshold > DEFAULT_AUTO_COMPACTION_SOFT_CAP_TOKENS) {
    return DEFAULT_AUTO_COMPACTION_SOFT_CAP_TOKENS
  }
  return windowThreshold
}

export function reasoningOptionsForCapabilities() {
  return AGENT_REASONING_OPTIONS
}

export function reasoningOptionLabel(value) {
  const normalized = normalizeReasoningEffort(value)
  return AGENT_REASONING_OPTIONS.find((option) => option.value === normalized)?.label || 'Auto'
}

export function formatNumber(value) {
  return Number(value || 0).toLocaleString('zh-CN')
}

export function compactTokenCount(value) {
  const number = Math.max(0, Number(value || 0))
  if (number >= 1_000_000) return `${(number / 1_000_000).toFixed(number >= 10_000_000 ? 0 : 1)}M`
  if (number >= 1_000) return `${(number / 1_000).toFixed(number >= 100_000 ? 0 : 1)}K`
  return number.toLocaleString('zh-CN')
}

export function agentRunTokenUsage(run) {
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

export function estimateStoryContextTokens(messages, draft) {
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
  return Math.ceil(text.length / 2.2) + 4000
}

export function formatRelativeTime(value, fallback = '刚刚') {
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

export function toastKind(message) {
  const text = String(message || '')
  if (/正在|请稍候|读取中|载入中|保存中|导入中|导出中|创建中|删除中|分章中/.test(text)) return 'loading'
  if (/失败|错误|无效|不能为空|不存在|不可|不能|没有|未找到|暂不可|请先|已过期/.test(text)) return 'error'
  return 'success'
}

export function sortIdeas(items) {
  return [...items].sort((left, right) => (
    Number(Boolean(right.pinned)) - Number(Boolean(left.pinned))
    || String(right.updatedAt || right.createdAt || '').localeCompare(String(left.updatedAt || left.createdAt || ''))
  ))
}

export function parseNovelText(rawText) {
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

export function parseSmartProposal(response) {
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
  return {
    title: title.slice(0, 80),
    type,
    genre: genre.slice(0, 30),
    style: style.slice(0, 80),
    tone: tone.slice(0, 2000),
    chapters: chapters.slice(0, 100).map((chapter) => ({
      title: chapter.title.slice(0, 100),
      content: chapter.content.slice(0, 5000),
    })),
  }
}

export function composerTriggerAt(value, cursor) {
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

export function writingLevel(words) {
  const value = Number(words || 0)
  if (!value) return 0
  if (value < 500) return 1
  if (value < 1500) return 2
  if (value < 3000) return 3
  return 4
}

export function agentRunEffectiveStatus(run) {
  return buildAgentTurnView(run).effectiveStatus
}

export function agentRunNotificationKey(run) {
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

export function agentThreadTime(value) {
  const timestamp = new Date(value || 0).getTime()
  if (!Number.isFinite(timestamp)) return ''
  const delta = Math.max(0, Date.now() - timestamp)
  if (delta < 60_000) return '刚刚'
  if (delta < 3_600_000) return `${Math.floor(delta / 60_000)} 分钟前`
  if (delta < 86_400_000) return `${Math.floor(delta / 3_600_000)} 小时前`
  if (delta < 604_800_000) return `${Math.floor(delta / 86_400_000)} 天前`
  return new Intl.DateTimeFormat('zh-CN', { month: 'numeric', day: 'numeric' }).format(new Date(timestamp))
}

export function freshModelProfile(index, source = null) {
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
    reasoningEffort: normalizeReasoningEffort(source?.reasoningEffort),
    thinkingBudgets: { ...TUI_THINKING_BUDGETS, ...(source?.thinkingBudgets || {}) },
    temperature: source?.temperature ?? 0.7,
    contextWindow: source?.contextWindow ?? '',
  }
}

export function settingsFormValue(settings = {}) {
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
    reasoningEffort: normalizeReasoningEffort(profile.reasoningEffort),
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
