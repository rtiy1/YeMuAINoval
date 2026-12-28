import { useEffect, useMemo, useRef, useState } from 'react'
import {
  AlignLeft,
  BookOpen,
  BrainCircuit,
  Check,
  CheckSquare2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Copy,
  Download,
  FileCode2,
  FilePlus2,
  FileText,
  Highlighter,
  History,
  Italic,
  LoaderCircle,
  MoreHorizontal,
  PanelLeft,
  PenLine,
  Plus,
  Redo2,
  Search,
  SearchCode,
  Split,
  Target,
  Trash2,
  Type,
  Undo2,
  Volume2,
  Wand2,
  X,
  Zap,
} from 'lucide-react'
import { api } from '../api'
import { parseCompactCommandArgs, parseSlashCommand, resolveSelection } from '../agent-commands.mjs'
import {
  agentResponseText,
  agentTaskDurationMs,
  agentThreadMessages,
  agentTurnEvents,
  applyAgentItemStreamEvent,
  buildAgentTurnView,
  describeAgentActivity,
  isEditorAgentEdit,
  reconcileAgentTurnItems,
  resolveEditorAgentCommand,
  shouldShowAgentDiff,
  waitForAgentPoll,
} from '../editor-agent.mjs'
import {
  CHAPTER_TARGET_WORD_OPTIONS,
  EDITOR_FONT_SIZES,
  EDITOR_LINE_HEIGHTS,
  PAPER_TONES,
  formatShortcut,
  isDesktopShell,
  saveTextDocument,
  sendAgentNotification,
} from '../platform.mjs'
import {
  WORKSPACE_FILE_FOLDERS,
  countTreeFiles,
  extractWorkspaceTreeNodes,
  findChapterForWorkspaceNode,
  isReadOnlyWorkspaceFile,
  joinWorkspaceAbsolutePath,
  normalizeNewWorkspaceFilePath,
} from '../workspace-tree.mjs'
import {
  ASSISTANT_NAME,
  DEFAULT_CONTEXT_WINDOW,
  EDITOR_AGENT_COMMANDS_UI,
  LOCAL_AGENT_COMMANDS,
  REVIEW_PLATFORM_OPTIONS,
  TUI_COMPACTION_DEFAULTS,
  agentRunEffectiveStatus,
  agentRunNotificationKey,
  agentRunTokenUsage,
  artifactRailTab,
  composerTriggerAt,
  compactTokenCount,
  estimateStoryContextTokens,
  formatNumber,
  normalizeReasoningEffort,
  reasoningOptionLabel,
  reasoningOptionsForCapabilities,
  resolveWebCompactionThreshold,
  sortIdeas,
} from './shared.mjs'
import { LeftInspector } from './LeftInspector.jsx'
import { AgentInspector } from './AgentInspector.jsx'
import {
  ForeshadowModal,
  MaterialDetailModal,
  MaterialPicker,
  MemoryEditModal,
  MemoryReviewModal,
} from './EditorModals.jsx'

export function EditorWorkspace({
  project,
  projects = [],
  workspaceRoot = '',
  workspaceRevision = 0,
  skills = [],
  chapters = [],
  activeChapter,
  ideas = [],
  onDeleteIdea,
  foreshadows = [],
  storyMemories = [],
  onUpdateStoryMemory,
  onDeleteStoryMemory,
  onConfirmStoryMemories,
  onCreateForeshadow,
  onUpdateForeshadow,
  onDeleteForeshadow,
  draft = '',
  onDraftChange,
  draftStatus = 'saved',
  draftLoading = false,
  wordCount = 0,
  historySnapshots = [],
  historyLoading = false,
  onCreateHistory,
  lastAiRestore = null,
  onAiApplied,
  onAiRestored,
  onArtifactsApplied,
  onNotify,
  onSave,
  onRegisterSaveHandler,
  onSaveStateChange,
  onEditProject,
  onRevealPath,
  onSwitchWorkspace,
  theme = 'light',
  onToggleTheme,
  onReview,
  reviewLoading = false,
  reviewPlatform = '通用网文',
  onPlatformChange,
  onDeslop,
  deslopLoading = false,
  onNewChapter,
  onSplitChapter,
  onSelectChapter,
  onRenameChapter,
  onUpdateChapterState,
  onDeleteChapter,
  onOpenProject,
  onOpenSettings,
  preferences,
  onPreferencesChange,
  writingAids = null,
  onWritingAidsChange,
  chapterRailOpen = true,
  assistantOpen: controlledAssistantOpen,
  onAssistantOpenChange,
  readingMode: controlledReadingMode,
  pendingCommand = null,
  onPendingCommandHandled,
  onExportBook,
  exportingBook: controlledExportingBook = false,
  applyRequest,
  onApplyRequestHandled,
}) {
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
  const [lastBibleTab, setLastBibleTab] = useState('大纲')
  const isBibleRailTab = ['大纲', '人物', '设定', '伏笔', '记忆'].includes(railTab)

  useEffect(() => {
    if (isBibleRailTab) setLastBibleTab(railTab)
  }, [isBibleRailTab, railTab])

  const [searchOpen, setSearchOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [localAssistantOpen, setLocalAssistantOpen] = useState(() => (
    typeof window === 'undefined' || !window.matchMedia('(max-width: 760px)').matches
  ))
  const readingMode = Boolean(controlledReadingMode)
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
  const [platformMenuOpen, setPlatformMenuOpen] = useState(false)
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
  const [agentContextWindow, setAgentContextWindow] = useState(DEFAULT_CONTEXT_WINDOW)
  const [agentCompaction, setAgentCompaction] = useState(() => ({ ...TUI_COMPACTION_DEFAULTS }))
  const [agentSettingSaving, setAgentSettingSaving] = useState(false)
  const [agentPickerOpen, setAgentPickerOpen] = useState(null)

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
  const platformMenuRef = useRef(null)
  const inlineTitleInputRef = useRef(null)
  const editorLayoutRef = useRef(null)
  const workspaceResizeRef = useRef(null)

  const displayChapter = activeChapter || chapters.at(-1) || { id: 1, title: '第一章', words: '0' }
  const visibleChapters = useMemo(() => [...chapters]
    .filter((chapter) => !unfinishedOnly || chapter.state !== 'done' || String(chapter.id) === String(displayChapter.id))
    .sort((left, right) => chapterOrder === 'asc' ? Number(left.id) - Number(right.id) : Number(right.id) - Number(left.id)),
  [chapterOrder, chapters, displayChapter.id, unfinishedOnly])

  // Sync active document save state up to Titlebar's single prominent Save button
  const activeDocStatus = activeWorkspaceFile ? activeWorkspaceFile.status : draftStatus
  const activeDocLoading = activeWorkspaceFile ? activeWorkspaceFile.loading : draftLoading
  const activeDocReadOnly = Boolean(activeWorkspaceFile?.readOnly)
  useEffect(() => {
    onSaveStateChange?.({ status: activeDocStatus, loading: activeDocLoading, readOnly: activeDocReadOnly })
  }, [activeDocStatus, activeDocLoading, activeDocReadOnly, onSaveStateChange])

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
      setAgentReasoningEffort(normalizeReasoningEffort(settings?.reasoningEffort))
      setAgentModelCapabilities(settings?.modelCapabilities || null)
      setAgentContextWindow(Math.max(100, Number(settings?.contextWindow) || DEFAULT_CONTEXT_WINDOW))
      setAgentCompaction({ ...TUI_COMPACTION_DEFAULTS, ...(settings?.compaction || {}) })
      setAgentModels(Array.isArray(settings?.availableModels) ? settings.availableModels : [])
    }
    api.getSettings().then(({ settings }) => applyAgentSettings(settings)).catch(() => {})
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

  // Close popovers on outside click / Escape
  useEffect(() => {
    if (!styleMenuOpen) return undefined
    const closeOnOutside = (e) => { if (!styleMenuRef.current?.contains(e.target)) setStyleMenuOpen(false) }
    const closeOnEscape = (e) => { if (e.key === 'Escape') setStyleMenuOpen(false) }
    document.addEventListener('mousedown', closeOnOutside)
    document.addEventListener('keydown', closeOnEscape)
    return () => { document.removeEventListener('mousedown', closeOnOutside); document.removeEventListener('keydown', closeOnEscape) }
  }, [styleMenuOpen])

  useEffect(() => {
    if (!moreToolsOpen) return undefined
    const closeOnOutside = (e) => { if (!moreToolsRef.current?.contains(e.target)) setMoreToolsOpen(false) }
    const closeOnEscape = (e) => { if (e.key === 'Escape') setMoreToolsOpen(false) }
    document.addEventListener('mousedown', closeOnOutside)
    document.addEventListener('keydown', closeOnEscape)
    return () => { document.removeEventListener('mousedown', closeOnOutside); document.removeEventListener('keydown', closeOnEscape) }
  }, [moreToolsOpen])

  useEffect(() => {
    if (!platformMenuOpen) return undefined
    const closeOnOutside = (e) => { if (!platformMenuRef.current?.contains(e.target)) setPlatformMenuOpen(false) }
    const closeOnEscape = (e) => { if (e.key === 'Escape') setPlatformMenuOpen(false) }
    document.addEventListener('mousedown', closeOnOutside)
    document.addEventListener('keydown', closeOnEscape)
    return () => { document.removeEventListener('mousedown', closeOnOutside); document.removeEventListener('keydown', closeOnEscape) }
  }, [platformMenuOpen])

  useEffect(() => {
    if (!agentPickerOpen) return undefined
    const closeOnOutside = (e) => { if (!agentControlsRef.current?.contains(e.target)) setAgentPickerOpen(null) }
    const closeOnEscape = (e) => { if (e.key === 'Escape') setAgentPickerOpen(null) }
    document.addEventListener('mousedown', closeOnOutside)
    document.addEventListener('keydown', closeOnEscape)
    return () => { document.removeEventListener('mousedown', closeOnOutside); document.removeEventListener('keydown', closeOnEscape) }
  }, [agentPickerOpen])

  useEffect(() => {
    if (menuOpenId == null) return undefined
    const close = () => setMenuOpenId(null)
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [menuOpenId])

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
    } else setAgentReasoningEffort(value)
    setAgentSettingSaving(true)
    try {
      const response = await api.updateSettings({ [field]: value })
      window.dispatchEvent(new CustomEvent('story:model-settings-updated', { detail: response.settings }))
      return true
    } catch (error) {
      if (field === 'model') {
        setAgentModel(previous)
        setAgentModelCapabilities(previousCapabilities)
      } else setAgentReasoningEffort(previous)
      onNotify?.(error.message || '模型设置保存失败')
      return false
    } finally {
      setAgentSettingSaving(false)
    }
  }

  function toggleAgentPicker(picker) {
    setAssistantSuggestion(null)
    setAgentPickerOpen((current) => current === picker ? null : picker)
    if (picker === 'model' && agentPickerOpen !== 'model') void loadAgentModels()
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

  function selectAssistantCommand(command) { replaceAssistantTrigger(command.insertText) }

  async function selectAssistantFile(file) {
    if (assistantAttachmentLoading) return
    const existing = assistantAttachments.find((item) => item.key === file.key)
    if (existing) { replaceAssistantTrigger(`@${existing.name} `); return }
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

  function openExternalFilePicker() { assistantFileInputRef.current?.click() }

  async function handleExternalFiles(event) {
    const files = [...(event.target.files || [])]
    event.target.value = ''
    if (!files.length) return
    const remaining = Math.max(0, 6 - assistantAttachments.length)
    if (!remaining) { onNotify('一次最多添加 6 个上下文文件'); return }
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
        setAssistantSuggestionIndex((current) => (current + (event.key === 'ArrowDown' ? 1 : -1) + options.length) % options.length)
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
    if (event.key === 'Enter' && !event.shiftKey && !event.isComposing && !event.nativeEvent?.isComposing) {
      event.preventDefault()
      void submitAssistant(event)
    }
  }

  // Chapter switch cleanup & thread restore
  useEffect(() => {
    if (historyTimerRef.current) { window.clearTimeout(historyTimerRef.current); historyTimerRef.current = null }
    historyRef.current = { past: [], future: [] }
    historyPendingRef.current = null
    setHistoryVersion((v) => v + 1)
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
      .then(({ context }) => { if (!controller.signal.aborted) setAssistantContextStatus(context?.summaryStatus || null) })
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

  async function openAssistantHistoryView() {
    setAssistantHistoryOpen(true)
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

  async function openHistoricalThread(thread) {
    if (assistantRunning || !thread?.id) return
    setAssistantHistoryOpen(false)
    if (String(thread.chapterId) === String(displayChapter.id)) {
      await loadAssistantThreadById(thread.id)
      return
    }
    const chapter = chapters.find((item) => String(item.id) === String(thread.chapterId))
    if (!chapter) { onNotify('这个会话对应的章节已不存在'); return }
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
      .then(async ({ thread }) => { await restoreAssistantThread(thread, controller) })
      .catch((error) => { if (!controller.signal.aborted) onNotify(error.message || 'Agent 会话恢复失败') })
      .finally(() => { if (assistantAbortRef.current === controller) setAssistantLoading(false) })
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
    setHistoryVersion((v) => v + 1)
  }, [displayChapter.id, historyLoading])

  // Workspace file tree
  async function refreshWorkspaceTree({ notifyOnError = false } = {}) {
    if (!workspaceRoot) return
    setWorkspaceTreeLoading(true)
    try {
      const response = await api.getWorkspaceTree()
      setWorkspaceTree(extractWorkspaceTreeNodes(response))
    } catch (error) {
      if (notifyOnError) onNotify(error.message || '工作区目录读取失败')
    } finally {
      setWorkspaceTreeLoading(false)
    }
  }

  useEffect(() => {
    if (!workspaceRoot) { setWorkspaceTree([]); return }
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
      setActiveWorkspaceFile((prev) => prev && prev.path === targetPath
        ? { ...prev, savedContent: targetContent, status: prev.content === targetContent ? 'saved' : 'dirty' }
        : prev)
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
      void openWorkspaceFileNode({ type: 'file', path: command.path, name: command.name || command.path.split('/').pop() })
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
      if (activeWorkspaceFileRef.current?.path === targetPath) void saveWorkspaceFile({ silent: true })
    }, 900)
    return () => window.clearTimeout(timer)
  }, [activeWorkspaceFile?.path, activeWorkspaceFile?.content, activeWorkspaceFile?.savedContent, activeWorkspaceFile?.loading, activeWorkspaceFile?.readOnly])

  useEffect(() => {
    const current = activeWorkspaceFileRef.current
    if (!workspaceRevision || !current || current.loading || current.content !== current.savedContent) return
    const targetPath = current.path
    api.readWorkspaceFile(targetPath)
      .then(({ file }) => {
        const diskContent = file?.content ?? ''
        setActiveWorkspaceFile((prev) => {
          if (!prev || prev.path !== targetPath || prev.content !== prev.savedContent || diskContent === prev.savedContent) return prev
          return { ...prev, content: diskContent, savedContent: diskContent, status: 'saved' }
        })
      })
      .catch(() => undefined)
  }, [workspaceRevision])

  useEffect(() => {
    if (!onRegisterSaveHandler) return undefined
    onRegisterSaveHandler(activeWorkspaceFile ? (options) => saveWorkspaceFile(options) : null)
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
    if (!content) { onApplyRequestHandled?.(); return }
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

  function startRename(chapter) { setRenameTarget(chapter); setRenameValue(chapter.title); setMenuOpenId(null) }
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
    if (activeWorkspaceFileRef.current?.path === node.path) { setMobileRailOpen(false); return }
    if (activeWorkspaceFileRef.current && !activeWorkspaceFileRef.current.readOnly && activeWorkspaceFileRef.current.content !== activeWorkspaceFileRef.current.savedContent) {
      await saveWorkspaceFile({ silent: true })
    }
    setMobileRailOpen(false)
    const readOnly = isReadOnlyWorkspaceFile(node.path)
    setActiveWorkspaceFile({ path: node.path, name: node.name, content: '', savedContent: '', status: 'saved', loading: true, readOnly })
    try {
      const { file } = await api.readWorkspaceFile(node.path)
      const text = file?.content ?? ''
      setActiveWorkspaceFile({ path: file?.path || node.path, name: node.name, content: text, savedContent: text, status: 'saved', loading: false, readOnly })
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
    setActiveWorkspaceFile((prev) => (!prev || prev.readOnly) ? prev : ({ ...prev, content: nextText, status: nextText === prev.savedContent ? 'saved' : 'dirty' }))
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
    if (!normalized.ok) { setNewFileError(normalized.error); return }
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
      await openWorkspaceFileNode({ type: 'file', path: normalized.path, name: normalized.path.split('/').pop() })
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
      if (activeWorkspaceFileRef.current?.path === diskFileDeleteTarget.path) setActiveWorkspaceFile(null)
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
    void onRevealPath?.(joinWorkspaceAbsolutePath(workspaceRoot, node?.path || ''))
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
      await onSelectChapter?.(remaining[Math.min(Math.max(0, closingIndex), remaining.length - 1)])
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
    const cleaned = draft.replace(/\*\*([^*\n]+)\*\*/g, '$1').replace(/_([^_\n]+)_/g, '$1')
    if (cleaned === draft) { onNotify('正文中没有可清理的格式标记'); return }
    commitDraftChange(cleaned)
    onNotify('已清理正文中的 Markdown 格式标记，可用撤销恢复')
  }

  function rememberDraft(previous) {
    if (previous === undefined || historyRef.current.past.at(-1) === previous) return
    historyRef.current.past = [...historyRef.current.past, previous].slice(-40)
    historyRef.current.future = []
    setHistoryVersion((v) => v + 1)
    onCreateHistory?.(previous)
  }

  function flushPendingHistory() {
    if (historyTimerRef.current) { window.clearTimeout(historyTimerRef.current); historyTimerRef.current = null }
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
    if ((key === 'z' && event.shiftKey) || key === 'y') { event.preventDefault(); redoDraft(); return }
    if (key === 'z') { event.preventDefault(); undoDraft(); return }
    if (key === 'b') { event.preventDefault(); toggleEditorBold(); return }
    if (key === 'i') { event.preventDefault(); toggleEditorItalic() }
  }

  function undoDraft() {
    flushPendingHistory()
    const previous = historyRef.current.past.pop()
    if (previous === undefined) { onNotify('没有可撤销的编辑'); return }
    historyRef.current.future.push(draft)
    setHistoryVersion((v) => v + 1)
    onDraftChange(previous)
  }

  function redoDraft() {
    flushPendingHistory()
    const next = historyRef.current.future.pop()
    if (next === undefined) { onNotify('没有可重做的编辑'); return }
    historyRef.current.past.push(draft)
    setHistoryVersion((v) => v + 1)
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
    if (!activeText) { onNotify(activeWorkspaceFile ? '当前文件还是空的' : '本章还没有正文'); return }
    textarea.focus()
    textarea.select()
    onNotify(activeWorkspaceFile ? '已选中全文' : '已选中本章全文')
  }

  function autoFormatChapter() {
    const formatted = draft.replace(/\r\n/g, '\n').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim()
    if (formatted === draft) { onNotify('当前正文已经是整洁格式'); return }
    commitDraftChange(formatted)
    onNotify('已完成自动排版')
  }

  function readChapterAloud() {
    if (speaking) { window.speechSynthesis.cancel(); setSpeaking(false); onNotify('已停止朗读'); return }
    if (!draft.trim()) { onNotify('本章还没有正文'); return }
    if (!('speechSynthesis' in window)) { onNotify('当前浏览器不支持朗读'); return }
    window.speechSynthesis.cancel()
    const utterance = new SpeechSynthesisUtterance(draft)
    utterance.lang = 'zh-CN'
    utterance.rate = 0.95
    utterance.onend = () => setSpeaking(false)
    utterance.onerror = () => { setSpeaking(false); onNotify('朗读中断，请检查系统语音服务') }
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
    if (index < 0) { onNotify(`没有找到「${query}」`); return }
    textarea.focus()
    textarea.setSelectionRange(index, index + query.length)
  }

  function openSplitDialog() {
    if (!draft.trim()) { onNotify('先写一点正文，再按光标拆分章节'); return }
    const textarea = textareaRef.current
    const selectedPosition = textarea?.selectionStart || 0
    const fallbackPosition = Math.floor(draft.length / 2)
    const paragraphBreaks = [...draft.matchAll(/\n{2,}/g)].map((match) => Number(match.index) + match[0].length).filter((pos) => pos > 0 && pos < draft.length)
    const nearestParagraph = paragraphBreaks.reduce((nearest, pos) => Math.abs(pos - fallbackPosition) < Math.abs(nearest - fallbackPosition) ? pos : nearest, fallbackPosition)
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
    setHistoryVersion((v) => v + 1)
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
    } catch { /* fallback below */ }
    if (!counts.size) {
      for (const word of draft.match(/[\u3400-\u9fff]{2,4}/g) || []) counts.set(word, (counts.get(word) || 0) + 1)
    }
    return [...counts.entries()].filter(([, count]) => count > 1).sort((a, b) => b[1] - a[1] || b[0].length - a[0].length).slice(0, 16)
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
      try { await onSave?.({ silent: true }) } catch { onNotify('正文保存失败，尚未整理本章记忆'); return }
    }
    setMemoryLoading(true)
    try {
      const response = await api.extractChapterMemories(project.id, chapter.id)
      if (response.status !== 'completed') {
        onNotify(response.message || (automatic ? '章节已完成，但自动整理记忆未完成' : '作品记忆整理未完成'))
        return
      }
      const candidates = (response.candidates || []).map((candidate, index) => ({
        ...candidate, id: `candidate-${chapter.id}-${index}`, sourceChapterId: chapter.id, selected: true,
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
      try { await onSave?.({ silent: true }) } catch { onNotify('正文保存失败，暂未标记完成'); return }
    }
    const updated = await onUpdateChapterState?.(chapter, nextState)
    if (updated && nextState === 'done') {
      onNotify('章节已完成，正在整理长期记忆…')
      await extractMemories(updated, { automatic: true })
    }
  }

  async function saveMemoryCandidates() {
    const selected = memoryCandidates.filter((c) => c.selected).map(({ id, selected: _s, ...candidate }) => candidate)
    if (!selected.length) { onNotify('请至少选择一条候选记忆'); return }
    setMemoryLoading(true)
    const saved = await onConfirmStoryMemories?.(selected)
    setMemoryLoading(false)
    if (saved) setMemoryReviewOpen(false)
  }

  function updateMemoryCandidate(id, field, value) {
    setMemoryCandidates((current) => current.map((c) => c.id === id ? { ...c, [field]: value } : c))
  }

  // Local Agent slash commands & full streaming turn engine
  function appendLocalCommandResult(commandText, resultText) {
    const id = `local-${Date.now()}`
    setAssistantMessages((current) => [...current.slice(-18),
      { id: `${id}-user`, role: 'user', text: commandText },
      { id, role: 'agent', status: 'completed', text: resultText, durationMs: 0, statusMessage: '已在本地执行命令', events: [{ id: `${id}:command`, type: 'lifecycle', label: '已在本地执行命令', status: 'completed' }] },
    ])
    setAssistantInput('')
    setAssistantAttachments([])
    setAssistantSuggestion(null)
  }

  async function runLocalAssistantCommand(message) {
    const command = parseSlashCommand(message)
    if (!command || !LOCAL_AGENT_COMMANDS.has(command.name)) return false
    if (command.name === 'quit') { setAssistantOpen(false); setAssistantInput(''); setAssistantSuggestion(null); return true }
    if (command.name === 'settings') { setAssistantInput(''); setAssistantSuggestion(null); onOpenSettings?.(); return true }
    if (command.name === 'new') { await clearAssistant(); setAssistantInput(''); setAssistantAttachments([]); setAssistantSuggestion(null); return true }
    if (command.name === 'undo') { undoDraft(); appendLocalCommandResult(message, '已执行正文撤销。'); return true }
    if (command.name === 'apply') {
      const run = [...assistantMessages].reverse().find((item) => item.role === 'agent' && !item.applied && (item.response?.result?.edit_proposal?.revised_text || item.response?.result?.output))
      if (!run) throw new Error('当前没有可应用的正文建议')
      await applyAssistantRevision(run, run.response?.result?.edit_proposal?.revised_text || run.response?.result?.output)
      setAssistantInput(''); setAssistantAttachments([]); setAssistantSuggestion(null)
      return true
    }
    if (command.name === 'chapter') { const target = resolveSelection(chapters, command.argument, '章节'); await selectEditorChapter(target); appendLocalCommandResult(message, `已切换到《${target.title}》。`); return true }
    if (command.name === 'use') { const target = resolveSelection(projects, command.argument, '作品'); await onOpenProject?.(target); appendLocalCommandResult(message, `已切换到《${target.title}》。`); return true }
    if (command.name === 'help') { appendLocalCommandResult(message, EDITOR_AGENT_COMMANDS_UI.map((i) => `${i.usage}　${i.description}`).join('\n')); return true }
    if (command.name === 'context') {
      const threshold = resolveWebCompactionThreshold(agentContextWindow, agentCompaction)
      const state = agentCompaction.enabled !== false && agentCompaction.strategy !== 'off' ? 'Auto-compact on' : 'Auto-compact off'
      const summary = assistantThread?.contextSummary ? `${assistantThread.contextSummary.slice(0, 1200)}${assistantThread.contextSummary.length > 1200 ? '\n…' : ''}` : '尚未生成滚动摘要。'
      appendLocalCommandResult(message, `${agentContextLabel}\n${state} · Context-full\n触发阈值：${compactTokenCount(threshold)} Tokens\n最近原文保留：${compactTokenCount(agentCompaction.keepRecentTokens || TUI_COMPACTION_DEFAULTS.keepRecentTokens)} Tokens\n已压缩：${assistantThread?.compactedTurnCount || 0} 轮\n\n${summary}`)
      return true
    }
    if (command.name === 'compact') {
      if (!assistantThread?.id) throw new Error('当前会话还没有可压缩的对话')
      const response = await api.compactAgentThread(assistantThread.id, parseCompactCommandArgs(command.argument))
      setAssistantThread(response.thread)
      const result = response.result || {}
      appendLocalCommandResult(message, result.status === 'compacted' ? `Context compacted · ${result.compactedTurns} 轮已写入滚动摘要，保留 ${result.keptTurnCount} 轮最近对话。` : result.reason || '当前没有可压缩的较早对话。')
      return true
    }
    if (command.name === 'model') {
      if (command.argument) { const ok = await updateAgentSetting('model', command.argument); if (ok) appendLocalCommandResult(message, `Model switched · ${command.argument}`); else setAssistantInput('') }
      else appendLocalCommandResult(message, `当前模型：${agentModel || 'default'}\n使用 /models 查看可用模型，或 /model <名称> 切换。`)
      return true
    }
    if (command.name === 'models') {
      const models = (await api.getModels()).models || []
      setAgentModels(models)
      appendLocalCommandResult(message, models.length ? models.map((m) => `${m === agentModel ? '●' : '○'} ${m}`).join('\n') : '当前连接没有返回可用模型。')
      return true
    }
    if (command.name === 'tools') {
      appendLocalCommandResult(message, ['read_story_skill　读取 Story Skill 与参考文件', 'list_story_files　浏览本地作品工作区', 'read_story_file　读取作品文件', 'write_story_file　创建或更新作品文件', 'edit_story_file　精确修改一份作品文件', 'request_user_input　渲染可选择问题', 'submit_story_result　提交最终结果'].join('\n'))
      return true
    }
    if (command.name === 'memory') { setRailTab('记忆'); appendLocalCommandResult(message, `已打开作品记忆 · ${storyMemories.filter((i) => i.status !== 'archived').length} 条`); return true }
    if (command.name === 'status') { appendLocalCommandResult(message, `作品：${project.title}\n章节：${displayChapter.title}\n正文：${wordCount.toLocaleString()} 字\n模型：${agentModel || '默认模型'}\n思考强度：${reasoningOptionLabel(agentReasoningEffort)}`); return true }
    if (command.name === 'chapters') { appendLocalCommandResult(message, chapters.map((c, i) => `${String(i + 1).padStart(2, '0')}　${String(c.id) === String(displayChapter.id) ? '● ' : ''}${c.title}　${c.words || 0} 字`).join('\n') || '当前作品还没有章节。'); return true }
    if (command.name === 'projects') { appendLocalCommandResult(message, projects.map((p, i) => `${String(i + 1).padStart(2, '0')}　${String(p.id) === String(project.id) ? '● ' : ''}${p.title}　${p.type} · ${p.genre}`).join('\n') || '当前还没有作品。'); return true }
    if (command.name === 'skills') { const storySkills = skills.filter((s) => s.name?.startsWith('story')); appendLocalCommandResult(message, storySkills.length ? storySkills.map((s) => `${s.status === 'ready' ? '●' : '○'} ${s.displayName || s.name}　${s.description || s.status}`).join('\n') : '当前没有可用的 Story Skills。'); return true }
    if (command.name === 'tasks') { const tasks = (await api.getAiTasks(project.id)).tasks || []; appendLocalCommandResult(message, tasks.length ? tasks.slice(0, 20).map((t) => `${t.id}　${t.status}　${t.skill || 'story'}\n${t.message || ''}`).join('\n\n') : '当前作品还没有 Agent 任务。'); return true }
    if (command.name === 'task') { if (!command.argument) throw new Error('请提供任务 ID'); const { task } = await api.getAiTask(command.argument); appendLocalCommandResult(message, `任务：${task.id}\n状态：${task.status}\nSkill：${task.skill || 'story'}\n指令：${task.message || ''}\n${task.error || task.statusMessage || ''}`); return true }
    if (command.name === 'cancel') { const taskId = command.argument || assistantTaskIdRef.current; if (!taskId) throw new Error('没有可取消的任务'); const { task } = await api.cancelAiTask(taskId); appendLocalCommandResult(message, `任务 ${task.id} 当前状态：${task.status}`); return true }
    if (command.name === 'retry') { const fallback = [...assistantMessages].reverse().find((i) => i.role === 'agent' && ['failed', 'cancelled'].includes(i.status) && i.taskId); const taskId = command.argument || fallback?.taskId; if (!taskId) throw new Error('没有可重试的失败任务'); const { task } = await api.retryAiTask(taskId); appendLocalCommandResult(message, `任务已重新排队：${task.id}`); return true }
    if (command.name === 'rename') { if (!assistantThread?.id) throw new Error('当前还没有可重命名的会话'); if (!command.argument) throw new Error('请提供新的会话标题'); const { thread } = await api.updateAgentThread(assistantThread.id, { title: command.argument }); setAssistantThread(thread); appendLocalCommandResult(message, `Session renamed · ${thread.title}`); return true }
    if (command.name === 'queue') throw new Error('当前没有正在运行的轮次；/queue 仅用于追加运行中的指令')
    if (command.name === 'confirm') { const { session } = await api.getWritingAssistantSession(); if (!session?.proposal) throw new Error('当前没有待确认的建书方案'); const created = await api.confirmWritingAssistant(session.id, session.proposal); await onOpenProject?.(created.project); appendLocalCommandResult(message, `《${created.project.title}》已创建并打开。`); return true }
    if (command.name === 'draft') { appendLocalCommandResult(message, draft ? `${draft.slice(0, 2400)}${draft.length > 2400 ? `\n\n…（共 ${draft.length} 字符）` : ''}` : '当前章节还没有正文。'); return true }
    if (command.name === 'history') { const history = assistantMessages.filter((i) => i.role === 'user').slice(-8); appendLocalCommandResult(message, history.length ? history.map((i, idx) => `${idx + 1}. ${i.text}`).join('\n') : '当前还没有对话历史。'); return true }
    return false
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
      status: terminal ? (task.status === 'completed' ? response?.status || 'completed' : task.status) : task.status,
      response: response === null && ['queued', 'running'].includes(task.status) ? null : response || item.response,
      text: terminal
        ? (task.status === 'completed' ? agentResponseText(response) : task.error || task.statusMessage || '任务未完成。')
        : typeof task.partialOutput === 'string' && task.partialOutput.length >= String(item.text || '').length ? task.partialOutput : item.text,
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
        ? (typeof task.reasoningSummary === 'string' ? task.reasoningSummary : item.reasoningSummary || '')
        : typeof task.reasoningSummary === 'string' && task.reasoningSummary.length >= String(item.reasoningSummary || '').length ? task.reasoningSummary : item.reasoningSummary || '',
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
        const sep = key.indexOf('|')
        const type = key.slice(0, sep)
        const itemId = key.slice(sep + 1)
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
        activityPhaseStartedAt: item.activityPhase === (outputAccum ? 'output' : 'reasoning') ? item.activityPhaseStartedAt : new Date(activityAt).toISOString(),
        lastActivityAt: new Date(activityAt).toISOString(),
        lastStreamAt: activityAt,
        streamState: 'live',
        items: itemUpdates.reduce((items, u) => applyAgentItemStreamEvent(items, u.type, { turnId, itemId: u.itemId, delta: u.delta }), item.items || []),
      } : item))
    }
    const queueDelta = (type, itemId, delta) => {
      const key = `${type}|${itemId}`
      pendingDeltas.set(key, `${pendingDeltas.get(key) || ''}${delta}`)
      pendingChars += delta.length
      if (pendingChars >= 100_000) { flushScheduled = false; flushPendingDeltas(); return }
      if (flushScheduled) return
      flushScheduled = true
      requestAnimationFrame(() => { flushScheduled = false; flushPendingDeltas() })
    }
    const turnFinished = (turn) => Boolean(turn?.task && (['completed', 'failed', 'cancelled', 'waiting_input'].includes(turn.task.status)))
    const updateStreamState = (streamState, updates = {}) => {
      setAssistantMessages((current) => current.map((item) => item.role === 'agent' && (item.id === requestId || item.turnId === turnId) ? { ...item, streamState, ...updates } : item))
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
        if (watchdogBusy || streamController.signal.aborted || controller.signal.aborted || Date.now() - lastStreamFrameAt < 25_000) return
        watchdogBusy = true
        updateStreamState('checking')
        void pollLatestTurn('polling')
          .then((finished) => { watchdogFinished = finished; if (!finished) { reconnectRequested = true; updateStreamState('reconnecting') } streamController.abort() })
          .catch(() => { if (!controller.signal.aborted) updateStreamState('polling') })
          .finally(() => { watchdogBusy = false })
      }, 5_000)
      try {
        await api.streamAgentTurn(threadId, turnId, {
          signal: streamController.signal,
          onEvent: (event, payload) => {
            lastStreamFrameAt = Date.now()
            reconnectAttempt = 0
            if (event === 'turn/heartbeat' && payload?.turnId === turnId) {
              updateStreamState('live', { statusMessage: payload.statusMessage, activityPhase: payload.activityPhase, lastStreamAt: Date.now() })
              return
            }
            if (event === 'turn/activity' && payload?.turnId === turnId && payload.phase) {
              const at = payload.occurredAt || new Date().toISOString()
              updateStreamState('live', { statusMessage: payload.message, activityPhase: payload.phase, activityPhaseStartedAt: at, lastActivityAt: at, lastStreamAt: Date.now() })
              return
            }
            if (['item/started', 'item/completed'].includes(event) && payload?.turnId === turnId && payload.item) {
              flushPendingDeltas()
              const activityAt = new Date().toISOString()
              const itemPhase = payload.item.type === 'reasoning' ? 'reasoning' : ['agentMessage', 'plan'].includes(payload.item.type) ? 'output' : ['dynamicToolCall', 'collabAgentToolCall'].includes(payload.item.type) ? (event === 'item/started' ? 'tool' : 'model_waiting') : null
              setAssistantMessages((current) => current.map((item) => item.role === 'agent' && (item.id === requestId || item.turnId === turnId) ? {
                ...item,
                items: applyAgentItemStreamEvent(item.items, event, payload),
                ...(itemPhase ? { activityPhase: itemPhase, activityPhaseStartedAt: activityAt, lastActivityAt: activityAt } : {}),
                lastStreamAt: Date.now(),
                streamState: 'live',
              } : item))
              return
            }
            if (['item/agentMessage/delta', 'item/plan/delta', 'item/reasoning/summaryTextDelta'].includes(event) && payload?.turnId === turnId && typeof payload.delta === 'string') {
              queueDelta(event, payload.itemId, payload.delta)
              return
            }
            flushPendingDeltas()
            if (event === 'turn/plan/updated' && payload?.turnId === turnId) {
              updateStreamState('live', { plan: Array.isArray(payload.plan) ? payload.plan : [], lastStreamAt: Date.now() })
              return
            }
            if (event === 'turn/steer/accepted' && payload?.turnId === turnId && payload?.input?.text) {
              setAssistantMessages((current) => {
                const exists = current.some((i) => i.id === payload.input.id || (i.steer === true && i.turnId === turnId && i.text === payload.input.text))
                if (exists) return current.map((i) => i.id === payload.input.id || (i.steer === true && i.turnId === turnId && i.text === payload.input.text) ? { ...i, steerStatus: payload.input.status } : i)
                return [...current, { id: payload.input.id, role: 'user', text: payload.input.text, turnId, steer: true, steerStatus: payload.input.status }]
              })
              return
            }
            if (event === 'turn/steered' && payload?.turnId === turnId) {
              const at = new Date().toISOString()
              updateStreamState('live', { status: 'running', text: '', response: null, reasoningSummary: '', statusMessage: '已应用追加指令，正在重新规划', activityPhase: 'queued', activityPhaseStartedAt: at, lastActivityAt: at, lastStreamAt: Date.now() })
              return
            }
            if (!event.startsWith('turn/') || !payload?.turn) return
            latestTurn = payload.turn
            if (event === 'turn/started' && ['queued', 'running'].includes(latestTurn.task?.status)) {
              updateStreamState('live', { text: '', reasoningSummary: '' })
            }
            if (latestTurn.task) applyStreamedTask(latestTurn.task, requestId, startedAt, latestTurn)
            if (turnFinished(latestTurn)) streamController.abort()
          },
        })
      } catch (error) {
        if (controller.signal.aborted) throw error
        if (error?.name !== 'AbortError' && !turnFinished(latestTurn)) {
          updateStreamState('checking')
          try { watchdogFinished = await pollLatestTurn('polling') } catch { updateStreamState('reconnecting') }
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
    setAssistantMessages((current) => current.map((item) => item.id === requestId ? {
      ...item,
      status: 'running',
      response: null,
      text: '',
      items: (item.items || []).map((t) => t.type === 'requestUserInput' && t.status === 'inProgress' ? { ...t, status: 'completed', response: answers, completedAt: answeredAt } : t),
      reasoningSummary: '',
      statusMessage: '已确认补充信息，正在继续执行',
      activityPhase: 'queued',
      activityPhaseStartedAt: answeredAt,
      lastActivityAt: answeredAt,
      lastStreamAt: null,
      streamState: 'connecting',
      durationMs: 0,
    } : item))
    try {
      const resumed = await api.answerAgentTurn(threadId, turnId, answers, { signal: controller.signal })
      assistantTaskIdRef.current = resumed.task.id
      await monitorAssistantTurn(threadId, turnId, resumed.task.id, requestId, controller, startedAt)
    } catch (error) {
      if (error?.name !== 'AbortError') setAssistantMessages((current) => current.map((i) => i.id === requestId ? { ...i, status: 'failed', text: error.message || 'Agent 回答提交失败。' } : i))
    } finally {
      if (assistantAbortRef.current === controller) {
        assistantAbortRef.current = null; assistantTaskIdRef.current = null; assistantTurnIdRef.current = null; setAssistantRunning(false)
      }
    }
  }

  async function submitAssistantFollowup(response) {
    const answer = Object.values(response?.answers && typeof response.answers === 'object' ? response.answers : {}).find((v) => typeof v === 'string' && v.trim())
    const message = String(answer || response?.text || response || '').trim()
    if (message) await submitAssistant(null, message)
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
    const now = new Date().toISOString()
    setAssistantMessages((current) => current.map((i) => i.id === run.id ? { ...i, status: 'running', text: '', response: null, events: [], plan: [], progress: 0, statusMessage: '正在重新生成回复', activityPhase: 'queued', activityPhaseStartedAt: now, lastActivityAt: now, lastStreamAt: null, streamState: 'connecting', reasoningSummary: '', durationMs: 0 } : i))
    try {
      const regenerated = await api.regenerateAgentTurn(threadId, turnId, { signal: controller.signal })
      assistantTaskIdRef.current = regenerated.task.id
      await monitorAssistantTurn(threadId, turnId, regenerated.task.id, run.id, controller, startedAt)
    } catch (error) {
      if (error?.name !== 'AbortError') {
        setAssistantMessages((current) => current.map((i) => i.id === run.id ? previousRun : i))
        onNotify(error.message || '重新生成失败，原回复已保留')
      }
    } finally {
      if (assistantAbortRef.current === controller) {
        assistantAbortRef.current = null; assistantTaskIdRef.current = null; assistantTurnIdRef.current = null; setAssistantElapsedMs(performance.now() - startedAt); setAssistantRunning(false)
      }
    }
  }

  async function submitAssistantSteer(message) {
    const threadId = assistantThread?.id
    const turnId = assistantTurnIdRef.current
    if (!threadId || !turnId) { onNotify('当前运行还没有可追加指令的轮次'); return }
    const clientId = `steer-${Date.now()}-${Math.random().toString(36).slice(2)}`
    setAssistantMessages((current) => [...current, { id: clientId, role: 'user', text: message, turnId, steer: true, steerStatus: 'pending' }])
    setAssistantInput('')
    setAssistantSuggestion(null)
    try {
      const response = await api.steerAgentTurn(threadId, turnId, { message, expectedTurnId: turnId, idempotencyKey: clientId })
      if (response?.input?.id) {
        setAssistantMessages((current) => current.map((i) => i.id === clientId ? { ...i, id: response.input.id, steerStatus: response.input.status } : i))
      }
    } catch (error) {
      setAssistantMessages((current) => current.filter((i) => i.id !== clientId))
      setAssistantInput((current) => current || message)
      onNotify(error.message || '追加指令提交失败')
    }
  }

  async function submitAssistant(event, quickMessage = '') {
    event?.preventDefault()
    const message = String(quickMessage || assistantInput).trim()
    if (!message || assistantLoading || draftLoading) return
    if (assistantAwaitingInput && !assistantRunning) { onNotify('请先完成 Agent 上方的选项，再开始新的任务'); return }
    if (assistantRunning) {
      const cmd = parseSlashCommand(message)
      if (cmd?.name === 'cancel') { stopAssistant(); setAssistantInput(''); setAssistantSuggestion(null); return }
      if (cmd?.name === 'queue') { if (!cmd.argument) { onNotify('请在 /queue 后提供追加指令'); return } await submitAssistantSteer(cmd.argument); return }
      await submitAssistantSteer(message)
      return
    }
    try { if (await runLocalAssistantCommand(message)) return } catch (error) { onNotify(error.message || '命令执行失败'); return }

    const slashCommand = parseSlashCommand(message)
    const requestMode = slashCommand?.name === 'plan' ? 'plan' : agentMode
    const command = slashCommand?.name === 'plan'
      ? { message: slashCommand.argument || '分析当前章节与作品工作区，给出分步骤执行方案，暂不写入或修改数据。', skill: `story-${project?.type === '短篇' ? 'short' : 'long'}-analyze` }
      : resolveEditorAgentCommand(message, project)
    const effectiveSkill = command.skill
    const useMultiAgent = requestMode === 'plan' || /review|analyze|scan|诊断|分析|规划|审阅|评审/.test(effectiveSkill || '') || message.length > 160
    const textarea = textareaRef.current
    const selectionStart = textarea?.selectionStart ?? draft.length
    const selectionEnd = textarea?.selectionEnd ?? selectionStart
    const selectedText = draft.slice(selectionStart, selectionEnd)
    const editRequested = isEditorAgentEdit(command.message, effectiveSkill)
    const requestId = `agent-${Date.now()}-${Math.random().toString(36).slice(2)}`
    const startedAt = performance.now()
    const attachedFiles = assistantAttachments.map(({ key, name, kind, content, reference }) => ({ key, name, kind, content, ...(reference ? { reference } : {}) }))
    const source = { chapterId: displayChapter.id, chapterTitle: displayChapter.title, mode: requestMode, multiAgent: useMultiAgent, sourceText: draft, selectionStart, selectionEnd, selectedText, attachedFiles: attachedFiles.map(({ name, kind }) => ({ name, kind })) }
    const submittedAt = new Date().toISOString()
    setAssistantMessages((current) => [...current.slice(-18),
      { id: `${requestId}-user`, role: 'user', text: message },
      { id: requestId, role: 'agent', status: 'running', text: '', source, mode: requestMode, editRequested, requestedSkill: effectiveSkill, statusMessage: '正在提交任务', activityPhase: 'queued', activityPhaseStartedAt: submittedAt, lastActivityAt: submittedAt, lastStreamAt: null, streamState: 'connecting' },
    ])
    setAssistantInput(''); setAssistantAttachments([]); setAssistantSuggestion(null); setAssistantRunning(true); setAssistantElapsedMs(0)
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
          tool_policy: { mutateStoryData: requestMode === 'build' ? 'allow' : 'propose', deleteStoryData: 'deny' },
        },
        idempotencyKey: requestId,
      }, { signal: controller.signal })
      createdTaskId = created.task.id
      createdTurnId = created.turn.id
      assistantTaskIdRef.current = createdTaskId
      assistantTurnIdRef.current = createdTurnId
      setAssistantMessages((current) => current.map((item) => item.id === requestId ? {
        ...item, turnId: createdTurnId, taskId: createdTaskId, items: created.turn.items || [], events: agentTurnEvents(created.turn), plan: created.turn.plan || [], progress: created.task.progress || 0, statusMessage: created.task.statusMessage || item.statusMessage,
      } : item))
      await monitorAssistantTurn(thread.id, createdTurnId, createdTaskId, requestId, controller, startedAt)
    } catch (error) {
      if (error?.name !== 'AbortError') {
        setAssistantMessages((current) => current.map((item) => item.id === requestId ? { ...item, status: 'failed', text: error.message || 'Agent 执行失败。', durationMs: performance.now() - startedAt } : item))
      }
    } finally {
      if (assistantAbortRef.current === controller) {
        assistantAbortRef.current = null
        if (assistantTaskIdRef.current === createdTaskId) assistantTaskIdRef.current = null
        if (assistantTurnIdRef.current === createdTurnId) assistantTurnIdRef.current = null
        setAssistantElapsedMs(performance.now() - startedAt)
        setAssistantRunning(false)
      }
    }
  }

  function stopAssistant() {
    const taskId = assistantTaskIdRef.current
    const turnId = assistantTurnIdRef.current
    const threadId = assistantThread?.id
    if (threadId && turnId) void api.interruptAgentTurn(threadId, turnId).catch(() => undefined)
    else if (taskId) void api.cancelAiTask(taskId).catch(() => undefined)
    assistantAbortRef.current?.abort()
    setAssistantMessages((current) => current.map((i) => i.role === 'agent' && i.taskId === taskId ? { ...i, status: 'cancelled', text: '已停止本次运行。' } : i))
    setAssistantRunning(false)
  }

  async function clearAssistant() {
    const taskId = assistantTaskIdRef.current
    const activeTurnId = assistantTurnIdRef.current
    if (assistantThread?.id && activeTurnId) void api.interruptAgentTurn(assistantThread.id, activeTurnId).catch(() => undefined)
    else if (taskId) void api.cancelAiTask(taskId).catch(() => undefined)
    assistantAbortRef.current?.abort()
    assistantAbortRef.current = null; assistantTaskIdRef.current = null; assistantTurnIdRef.current = null
    setAssistantMessages([]); setAssistantHistoryOpen(false)
    const threadId = assistantThread?.id
    setAssistantThread(null); setAssistantRunning(false); setAssistantElapsedMs(0); setAssistantInput('')
    if (threadId) {
      try { await api.archiveAgentThread(threadId); onNotify('已新建 Agent 会话') } catch (error) { onNotify(error.message || 'Agent 会话归档失败') }
    }
  }

  async function applyAssistantRevision(run, reviewedText) {
    const content = String(reviewedText || '').trim()
    if (!content || run.applied) return
    const source = run.source || {}
    if (String(source.chapterId ?? '') !== String(displayChapter.id)) { onNotify('这份修改属于其他章节，无法应用到当前正文'); return }
    const hasSelection = Number(source.selectionEnd) > Number(source.selectionStart) && Boolean(source.selectedText)
    const sourceMatches = hasSelection ? draft.slice(source.selectionStart, source.selectionEnd) === source.selectedText : draft === source.sourceText
    if (!sourceMatches) { onNotify('正文已发生变化，这份 Agent 修改已过期'); return }
    try { await onCreateHistory?.(draft, { awaitSave: true }) } catch { onNotify('应用前快照保存失败，已取消修改'); return }
    const before = draft
    const next = hasSelection ? `${draft.slice(0, source.selectionStart)}${content}${draft.slice(source.selectionEnd)}` : content
    commitDraftChange(next)
    onAiApplied?.({ chapterId: displayChapter.id, content: before, runId: run.response?.run_id || run.id })
    setAssistantMessages((current) => current.map((i) => i.id === run.id ? { ...i, applied: true } : i))
    onNotify(hasSelection ? '已应用选中的 Agent 修改，可一键恢复' : '已应用 Agent 修改，可一键恢复')
  }

  async function applyAssistantArtifacts(run) {
    if (!run?.taskId || !run.artifactPreview) return
    try {
      const response = await api.applyAiTaskArtifacts(run.taskId)
      setAssistantMessages((current) => current.map((i) => i.taskId === run.taskId ? { ...i, artifactPreview: null, artifactApplication: response.application || response.task?.artifactApplication || null } : i))
      if (response.application?.fileChanges?.length) setRailTab(artifactRailTab(response.application))
      await onArtifactsApplied?.(response.application)
      onNotify(response.application?.summary || '资料变更已写入')
    } catch (error) {
      onNotify(error.message || '资料变更写入失败')
    }
  }

  async function exportChapter() {
    try {
      const result = await saveTextDocument({ fileName: `${project?.title || '章节'} - ${displayChapter.title || '未命名'}.txt`, content: draft })
      if (result.saved) onNotify('章节已导出为 TXT')
    } catch (error) { onNotify(error.message || '章节导出失败') }
  }

  async function exportProject() {
    if (onExportBook) { await onExportBook(); return }
    if (!project?.id || !chapters.length || localExportingBook) return
    setLocalExportingBook(true)
    onNotify('正在整理全书正文')
    try {
      if (draftStatus !== 'saved') await onSave({ silent: true })
      const drafts = await Promise.all(chapters.map((c) => api.getChapterDraft(project.id, c.id)))
      const content = chapters.map((c, i) => `${c.title}\n\n${drafts[i]?.content || ''}`.trimEnd()).join('\n\n\n')
      const result = await saveTextDocument({ fileName: `${project.title || '未命名作品'} - 全书.txt`, content })
      if (result.saved) onNotify(`已导出全书 · ${chapters.length} 章`)
    } catch (error) { onNotify(error.message || '全书导出失败') } finally { setLocalExportingBook(false) }
  }

  function startInlineTitleEdit() {
    if (draftLoading || activeWorkspaceFile) return
    setInlineTitleDraft(displayChapter.title || '')
    setInlineTitleEditing(true)
    requestAnimationFrame(() => { inlineTitleInputRef.current?.focus(); inlineTitleInputRef.current?.select() })
  }

  async function commitInlineTitleEdit() {
    if (!inlineTitleEditing) return
    const nextTitle = inlineTitleDraft.trim()
    setInlineTitleEditing(false)
    if (nextTitle && nextTitle !== displayChapter.title) await onRenameChapter?.(displayChapter, nextTitle)
  }

  // Derived data for LeftInspector, Manuscript, and AgentInspector
  const activeDocText = activeWorkspaceFile ? activeWorkspaceFile.content : draft
  const activeWordCount = activeWorkspaceFile ? activeDocText.replace(/\s/g, '').length : wordCount
  const readMinutes = Math.max(1, Math.round(activeWordCount / 400))
  const workspaceFileCount = useMemo(() => countTreeFiles(workspaceTree), [workspaceTree])
  const matchedIdeas = ideas.filter((idea) => idea.projectId === project?.id || !idea.projectId)
  const projectForeshadows = foreshadows.filter((item) => item.projectId === project?.id)
  const storyFilePath = (idea) => (idea.tags || []).find((tag) => String(tag).startsWith('文件:'))?.slice(3) || ''
  const outlineIdeas = sortIdeas(matchedIdeas.filter((idea) => idea.folder === '大纲' || /大纲/.test(`${idea.label}`)))
  const characterIdeas = sortIdeas(matchedIdeas.filter((idea) => idea.folder === '人物' || /人物|角色|主角|配角/.test(`${idea.label}`)))
  const termIdeas = sortIdeas(matchedIdeas.filter((idea) => !outlineIdeas.some((o) => o.id === idea.id) && !characterIdeas.some((c) => c.id === idea.id) && (['世界观', '设定', '追踪'].includes(idea.folder) || /词条|设定|世界|地点|规则|关系|追踪|时间线/.test(`${idea.label}${idea.title}`))))
  const outlineEntries = [
    ...outlineIdeas,
    ...chapters.filter((c) => String(c.outline || '').trim() && !outlineIdeas.some((i) => i.title === c.title && i.label === '章节大纲'))
      .map((c) => ({ id: `chapter-outline:${c.id}`, title: c.title, body: c.outline, label: '章节大纲', folder: '大纲', tags: ['章节大纲'], chapterId: c.id, updatedAt: c.updatedAt })),
  ]
  const railTitle = railTab === '目录' ? `章节目录 · ${chapters.length}`
    : railTab === '大纲' ? `大纲 · ${outlineEntries.length}`
      : railTab === '人物' ? `人物 · ${characterIdeas.length}`
        : railTab === '设定' ? `设定 · ${termIdeas.length}`
          : railTab === '文件' ? `本地文件 · ${workspaceFileCount}`
            : railTab === '伏笔' ? `伏笔 · ${projectForeshadows.length}`
              : railTab === '记忆' ? `作品记忆 · ${storyMemories.filter((i) => i.status !== 'archived').length}`
                : railTab

  const availableAgentModels = [...new Set([...(agentModel ? [agentModel] : []), ...agentModels])]
  const agentModelOptions = [
    { value: '', label: '默认模型', description: '使用连接设置中的默认模型', badge: '默认' },
    ...availableAgentModels.map((model) => ({ value: model, label: model, description: '通过当前 API 连接提供' })),
  ]
  const availableAgentReasoningOptions = reasoningOptionsForCapabilities()
  const agentSessionUsage = assistantMessages.filter((m) => m.role === 'agent').reduce((total, run) => {
    const usage = agentRunTokenUsage(run)
    total.inputTokens += usage.inputTokens; total.outputTokens += usage.outputTokens
    total.cachedInputTokens += usage.cachedInputTokens; total.reasoningTokens += usage.reasoningTokens
    total.estimated ||= usage.estimated
    return total
  }, { inputTokens: 0, outputTokens: 0, cachedInputTokens: 0, reasoningTokens: 0, estimated: false })
  const latestAgentRun = [...assistantMessages].reverse().find((m) => m.role === 'agent')
  const assistantActivity = assistantRunning && latestAgentRun ? describeAgentActivity(latestAgentRun, { elapsedMs: assistantElapsedMs, now: Date.now(), reasoningEffort: agentReasoningEffort }) : null
  const latestUserMessage = [...assistantMessages].reverse().find((m) => m.role === 'user' && !m.steer)?.text?.trim() || '等待你的下一步指示'
  const assistantAwaitingInput = Boolean(latestAgentRun && agentRunEffectiveStatus(latestAgentRun) === 'needs_input')
  const goalStatusLabel = assistantRunning ? '执行中' : assistantAwaitingInput ? '等待选择' : '就绪'
  const lastAttemptUsage = (Array.isArray(latestAgentRun?.usageHistory) ? latestAgentRun.usageHistory : []).filter((e) => e?.usage && typeof e.usage === 'object').at(-1)
  const lastAttemptTokens = lastAttemptUsage
    ? (Number(lastAttemptUsage.usage.context_tokens) > 0
      ? Math.max(0, Number(lastAttemptUsage.usage.context_tokens))
      : Math.max(0, Number(lastAttemptUsage.usage.input_tokens || 0)) + Math.max(0, Number(lastAttemptUsage.usage.cached_input_tokens || 0)))
    : null
  const agentContextUsed = Math.max(0, lastAttemptTokens ?? estimateStoryContextTokens(assistantMessages, draft))
  const agentContextPercent = Math.min(100, Math.round((agentContextUsed / Math.max(100, agentContextWindow)) * 100))
  const agentContextLabel = `上下文已使用 ${agentContextPercent}% · ${compactTokenCount(agentContextUsed)} / ${compactTokenCount(agentContextWindow)} Tokens`

  const agentFileOptions = [
    { key: `project:${project.id}`, name: `${project.title}.story.md`, kind: '作品设定', description: `${project.type} · ${project.genre} · 作品设定`, reference: { type: 'project', id: project.id } },
    ...chapters.map((c) => ({ key: `chapter:${c.id}`, name: `${String(c.id).padStart(2, '0')}-${c.title}.md`, kind: '章节正文', description: `${String(c.id) === String(displayChapter.id) ? '当前章节 · ' : ''}${c.words || 0} 字`, chapterId: c.id, reference: { type: 'chapter', id: c.id } })),
    ...matchedIdeas.map((i) => ({ key: `idea:${i.id}`, name: i.title, kind: i.label || '灵感卡片', description: `${i.pinned ? '已置顶 · ' : ''}${(i.tags || []).slice(0, 3).join('、') || '创作资料'}`, reference: { type: 'idea', id: i.id } })),
    ...projectForeshadows.map((f) => ({ key: `foreshadow:${f.id}`, name: f.title, kind: '伏笔', description: `${f.status || '未设置'} · 重要度 ${f.importance || 3}`, reference: { type: 'foreshadow', id: f.id } })),
    ...storyMemories.filter((m) => m.status !== 'archived').map((m) => ({ key: `memory:${m.id}`, name: m.title, kind: '作品记忆', description: `${m.type || '记忆'} · 重要度 ${m.importance || 3}`, reference: { type: 'memory', id: m.id } })),
  ]
  const suggestionQuery = assistantSuggestion?.query || ''
  const agentSkillCommands = skills.filter((s) => s.name?.startsWith('story')).map((s) => ({ name: `skill:${s.name}`, usage: s.name, description: s.description || '运行这个 Story Skill', insertText: `/skill ${s.name} `, kind: 'skill', status: s.status }))
  const filteredAgentCommands = [...EDITOR_AGENT_COMMANDS_UI, ...agentSkillCommands].filter((c) => !suggestionQuery || c.name.includes(suggestionQuery) || c.description.includes(suggestionQuery) || c.aliases?.some((a) => a.includes(suggestionQuery))).slice(0, 40)
  const filteredAgentFiles = agentFileOptions.filter((f) => !suggestionQuery || `${f.name} ${f.kind} ${f.description}`.toLowerCase().includes(suggestionQuery)).slice(0, 40)

  const searchCount = searchQuery.trim() ? (activeDocText.toLowerCase().match(new RegExp(searchQuery.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi')) || []).length : 0
  const splitBefore = draft.slice(0, splitPosition).trim()
  const splitAfter = draft.slice(splitPosition).trim()
  const editorTabs = openChapterIds.map((id) => chapters.find((c) => String(c.id) === String(id))).filter(Boolean)
  const canRestoreAi = Boolean(!activeWorkspaceFile && lastAiRestore && String(lastAiRestore.chapterId) === String(displayChapter.id))
  const showContextBar = editorTabs.length > 1 || Boolean(activeWorkspaceFile) || canRestoreAi

  // Resizers
  function startWorkspaceResize(side, event) {
    if (readingMode || window.matchMedia('(max-width: 1050px)').matches) return
    if ((side === 'chapter' && !chapterRailOpen) || (side === 'assistant' && !assistantOpen)) return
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
        const rightReserve = assistantOpen ? current.assistant : 42
        const max = Math.max(220, Math.min(420, bounds.width - rightReserve - 430))
        return { ...current, chapter: Math.round(Math.min(max, Math.max(220, event.clientX - bounds.left))) }
      }
      const leftReserve = chapterRailOpen ? current.chapter : 0
      const max = Math.max(320, Math.min(520, bounds.width - leftReserve - 430))
      return { ...current, assistant: Math.round(Math.min(max, Math.max(320, bounds.right - event.clientX))) }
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
    const dir = event.key === 'ArrowRight' ? 1 : -1
    setWorkspaceWidths((current) => side === 'chapter'
      ? { ...current, chapter: Math.min(420, Math.max(220, current.chapter + dir * 20)) }
      : { ...current, assistant: Math.min(520, Math.max(320, current.assistant - dir * 20)) })
  }

  const effectiveWritingAids = writingAids || { paragraphIndent: false, paperTone: 'clean', chapterTargetWords: 2000 }
  const chapterTargetWords = Number(effectiveWritingAids.chapterTargetWords) || 0
  const chapterTargetPercent = chapterTargetWords > 0 ? Math.min(100, Math.round((wordCount / chapterTargetWords) * 100)) : 0
  const chapterTargetReached = chapterTargetWords > 0 && wordCount >= chapterTargetWords

  return <>
    <div className={`editor-page ${readingMode ? 'reading-mode' : ''} ${chapterRailOpen ? '' : 'chapter-hidden'} ${assistantOpen ? '' : 'assistant-hidden'}`}>
      <div
        className="editor-layout"
        ref={editorLayoutRef}
        style={{ '--chapter-panel-width': `${workspaceWidths.chapter}px`, '--assistant-panel-width': `${workspaceWidths.assistant}px` }}
      >
        {mobileRailOpen && <button type="button" className="mobile-rail-scrim" aria-label="关闭章节目录" onClick={() => setMobileRailOpen(false)} />}

        <LeftInspector
          mobileOpen={mobileRailOpen}
          onCloseMobile={() => setMobileRailOpen(false)}
          railTab={railTab}
          setRailTab={setRailTab}
          isBibleRailTab={isBibleRailTab}
          lastBibleTab={lastBibleTab}
          railTitle={railTitle}
          visibleChapters={visibleChapters}
          displayChapter={displayChapter}
          activeWorkspaceFile={activeWorkspaceFile}
          draftLoading={draftLoading}
          unfinishedOnly={unfinishedOnly}
          onToggleUnfinishedOnly={() => setUnfinishedOnly((v) => !v)}
          chapterOrder={chapterOrder}
          onToggleChapterOrder={() => setChapterOrder((o) => o === 'asc' ? 'desc' : 'asc')}
          menuOpenId={menuOpenId}
          setMenuOpenId={setMenuOpenId}
          onSelectChapter={selectEditorChapter}
          onNewChapter={onNewChapter}
          onStartRename={startRename}
          onToggleChapterCompletion={toggleChapterCompletion}
          onRequestDeleteChapter={(chapter) => { setDeleteTarget(chapter); setMenuOpenId(null) }}
          workspaceTree={workspaceTree}
          workspaceTreeLoading={workspaceTreeLoading}
          expandedDirs={expandedDirs}
          workspaceRoot={workspaceRoot}
          onToggleDir={toggleWorkspaceDir}
          onRefreshTree={() => void refreshWorkspaceTree({ notifyOnError: true })}
          onOpenWorkspaceFile={openWorkspaceFileNode}
          onRevealNode={revealWorkspaceNode}
          onOpenNewFileModal={openNewWorkspaceFileModal}
          onRequestDeleteDiskFile={(node) => setDiskFileDeleteTarget(node)}
          outlineEntries={outlineEntries}
          characterIdeas={characterIdeas}
          termIdeas={termIdeas}
          projectForeshadows={projectForeshadows}
          storyMemories={storyMemories}
          memoryLoading={memoryLoading}
          onViewMaterial={setMaterialViewing}
          onOpenIdeaPicker={() => setIdeaPickerOpen(true)}
          onOpenForeshadowEditor={(target = null) => { setForeshadowTarget(target); setForeshadowOpen(true) }}
          onExtractMemories={() => void extractMemories()}
          onEditMemory={setMemoryEditing}
          theme={theme}
          onToggleTheme={onToggleTheme}
          onRevealWorkspace={() => void onRevealPath?.(workspaceRoot)}
          onSwitchWorkspace={onSwitchWorkspace}
          onOpenSettings={() => onOpenSettings?.('appearance')}
        />

        <div className="workspace-resizer chapter-resizer" role="separator" tabIndex={0} aria-label="调整章节栏宽度" aria-orientation="vertical" aria-valuemin="220" aria-valuemax="420" aria-valuenow={workspaceWidths.chapter} onKeyDown={(e) => nudgeWorkspace('chapter', e)} onPointerDown={(e) => startWorkspaceResize('chapter', e)} onPointerMove={resizeWorkspace} onPointerUp={stopWorkspaceResize} onPointerCancel={stopWorkspaceResize} />

        <section className={`manuscript-pane writing-canvas ${effectiveWritingAids.paperTone === 'warm' ? 'paper-warm' : ''}`}>
          {showContextBar && (
            <div className="editor-context-bar" aria-label="已打开文档">
              <div className="editor-tabs-strip">
                {editorTabs.map((chapter) => {
                  const current = !activeWorkspaceFile && String(chapter.id) === String(displayChapter.id)
                  return (
                    <div className={`editor-document-tab ${current ? 'active' : ''}`} key={chapter.id}>
                      <button type="button" className="editor-document-tab-main" onClick={() => selectEditorChapter(chapter)} disabled={draftLoading && !current}>
                        <FileText size={13} />
                        <span>{chapter.title}</span>
                      </button>
                      {editorTabs.length > 1 && (
                        <button type="button" className="editor-tab-close" aria-label={`关闭 ${chapter.title}`} onClick={(e) => closeEditorTab(e, chapter)}><X size={12} /></button>
                      )}
                    </div>
                  )
                })}
                {activeWorkspaceFile && (
                  <div className="editor-document-tab active workspace-file-tab">
                    <button type="button" className="editor-document-tab-main" title={activeWorkspaceFile.path}>
                      <FileCode2 size={13} />
                      <span>{activeWorkspaceFile.name}</span>
                      {activeWorkspaceFile.status === 'dirty' && <i className="tab-dirty-dot" aria-label="未保存" />}
                    </button>
                    <button type="button" className="editor-tab-close" aria-label={`关闭 ${activeWorkspaceFile.name}`} onClick={closeWorkspaceFileTab}><X size={12} /></button>
                  </div>
                )}
                <button type="button" className="editor-new-tab" aria-label="新建章节" title="新建章节" onClick={onNewChapter}><Plus size={14} /></button>
              </div>
              {canRestoreAi && (
                <button type="button" className="ai-restore-button" onClick={() => { commitDraftChange(lastAiRestore.content); onAiRestored?.(); onNotify('已恢复应用 AI 修改前的正文') }}>
                  <Undo2 size={13} />恢复 AI 修改前
                </button>
              )}
            </div>
          )}

          <div className="writing-toolbar">
            <button type="button" className="toolbar-button mobile-chapter-button" aria-label="打开章节目录" title="打开章节目录" onClick={() => setMobileRailOpen(true)}><PanelLeft size={16} /></button>
            {!activeWorkspaceFile && <>
              <div className="toolbar-group">
                <button type="button" className="toolbar-button" aria-label="撤销" title={`撤销 (${formatShortcut('z')})`} onClick={undoDraft} disabled={!historyRef.current.past.length}><Undo2 size={15} /></button>
                <button type="button" className="toolbar-button" aria-label="重做" title={`重做 (${formatShortcut('z', { shift: true })})`} onClick={redoDraft} disabled={!historyRef.current.future.length}><Redo2 size={15} /></button>
                <button type="button" className="toolbar-button" aria-label="历史记录" title="历史记录" onClick={() => setHistoryOpen(true)}><History size={15} /></button>
              </div>
              <span className="toolbar-divider" />
            </>}
            <div className="toolbar-group">
              <div className="editor-style-anchor" ref={styleMenuRef}>
                <button type="button" className={`toolbar-button ${styleMenuOpen || editorFontSize !== 16 || editorLineHeight !== 2.05 || effectiveWritingAids.paperTone === 'warm' || effectiveWritingAids.paragraphIndent ? 'active' : ''}`} aria-label="正文样式" aria-expanded={styleMenuOpen} title="字号、行距、暖纸护眼、首行缩进与单章目标" onClick={() => { setMoreToolsOpen(false); setStyleMenuOpen((open) => !open) }}><Type size={16} /></button>
                {styleMenuOpen && (
                  <div className="editor-style-menu" role="dialog" aria-label="正文样式设置">
                    <div className="editor-style-menu-heading"><strong>正文与写作体验</strong><button type="button" className="icon-button small" aria-label="关闭正文样式" onClick={() => setStyleMenuOpen(false)}><X size={13} /></button></div>
                    <p className="editor-style-note">仅调整编辑区显示与进度，不改动正文内容。</p>
                    <span>字号</span>
                    <div className="editor-style-options">{EDITOR_FONT_SIZES.map((o) => <button type="button" key={o.value} className={editorFontSize === o.value ? 'active' : ''} onClick={() => { onPreferencesChange({ fontSize: o.value }); onNotify(`正文字号已切换为${o.label}`) }}>{o.label}</button>)}</div>
                    <span>行距</span>
                    <div className="editor-style-options">{EDITOR_LINE_HEIGHTS.map((o) => <button type="button" key={o.value} className={editorLineHeight === o.value ? 'active' : ''} onClick={() => { onPreferencesChange({ lineHeight: o.value }); onNotify(`正文行距已切换为${o.label}`) }}>{o.label}</button>)}</div>
                    {onWritingAidsChange && <>
                      <span>纸张色调</span>
                      <div className="editor-style-options two-col">
                        {PAPER_TONES.map((tone) => <button type="button" key={tone.value} className={effectiveWritingAids.paperTone === tone.value ? 'active' : ''} onClick={() => { onWritingAidsChange({ paperTone: tone.value }); onNotify(`纸张色调已切换为${tone.label}`) }}>{tone.label}</button>)}
                      </div>
                      <span>段落首行缩进</span>
                      <div className="editor-style-options two-col">
                        <button type="button" className={!effectiveWritingAids.paragraphIndent ? 'active' : ''} onClick={() => { onWritingAidsChange({ paragraphIndent: false }); onNotify('已关闭段首缩进') }}>齐头排版</button>
                        <button type="button" className={effectiveWritingAids.paragraphIndent ? 'active' : ''} onClick={() => { onWritingAidsChange({ paragraphIndent: true }); onNotify('已开启段首缩进 2 字') }}>首行缩进 2 字</button>
                      </div>
                      <span>单章目标字数</span>
                      <div className="editor-style-options target-grid">
                        {CHAPTER_TARGET_WORD_OPTIONS.map((v) => (
                          <button type="button" key={v} className={chapterTargetWords === v ? 'active' : ''} onClick={() => { onWritingAidsChange({ chapterTargetWords: v }); onNotify(v > 0 ? `单章目标已设为 ${v.toLocaleString()} 字` : '已隐藏单章目标进度') }}>
                            {v === 0 ? '关闭' : `${v / 1000}k`}
                          </button>
                        ))}
                      </div>
                    </>}
                    {!activeWorkspaceFile && /\*\*[^*\n]+\*\*|_[^_\n]+_/.test(draft) && (
                      <button type="button" className="editor-clean-markers" onClick={cleanInlineMarkdownMarkers}><Wand2 size={13} />清理正文中的 ** / _ 标记</button>
                    )}
                  </div>
                )}
              </div>
              <button type="button" className={`toolbar-button ${editorBold ? 'active' : ''}`} aria-pressed={editorBold} aria-label="加粗显示" title="整篇加粗显示，不修改正文" onClick={toggleEditorBold}><strong>B</strong></button>
              <button type="button" className={`toolbar-button ${editorItalic ? 'active' : ''}`} aria-pressed={editorItalic} aria-label="斜体显示" title="整篇斜体显示，不修改正文" onClick={toggleEditorItalic}><Italic size={15} /></button>
            </div>
            <span className="toolbar-divider" />
            <div className="toolbar-group">
              <button type="button" className={`toolbar-button ${searchOpen ? 'active' : ''}`} aria-label="搜索正文" title="搜索文档内容" onClick={() => setSearchOpen((o) => !o)}><SearchCode size={15} /></button>
              {!activeWorkspaceFile && <button type="button" className="toolbar-button" aria-label="快捷插入素材" title="快捷插入素材" onClick={() => setIdeaPickerOpen(true)}><Zap size={15} /></button>}
              <div className="editor-more-anchor" ref={moreToolsRef}>
                <button type="button" className={`toolbar-button ${moreToolsOpen || speaking ? 'active' : ''}`} aria-label="更多编辑工具" aria-expanded={moreToolsOpen} title="更多编辑工具与导出" onClick={() => { setStyleMenuOpen(false); setMoreToolsOpen((o) => !o) }}><MoreHorizontal size={16} /></button>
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
                      <button type="button" role="menuitem" onClick={() => { setMoreToolsOpen(false); void exportChapter() }}><Download size={14} /><span>导出本章 (.txt)</span></button>
                      <button type="button" role="menuitem" disabled={exportingBook || draftLoading} onClick={() => { setMoreToolsOpen(false); void exportProject() }}><BookOpen size={14} /><span>{exportingBook ? '导出全书中…' : '导出全书 (.txt)'}</span></button>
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
                <div className="skill-platform-anchor" ref={platformMenuRef}>
                  <button
                    type="button"
                    className={`skill-platform-select ${platformMenuOpen ? 'open' : ''}`}
                    aria-label="审稿平台"
                    aria-haspopup="listbox"
                    aria-expanded={platformMenuOpen}
                    onClick={() => { setStyleMenuOpen(false); setMoreToolsOpen(false); setPlatformMenuOpen((open) => !open) }}
                  >
                    <span>{reviewPlatform}</span>
                    <ChevronDown size={13} className="skill-platform-chevron" />
                  </button>
                  {platformMenuOpen && (
                    <div className="skill-platform-popover" role="listbox" aria-label="选择审稿平台">
                      {REVIEW_PLATFORM_OPTIONS.map((option) => (
                        <button
                          type="button"
                          role="option"
                          key={option.value}
                          aria-selected={reviewPlatform === option.value}
                          className={reviewPlatform === option.value ? 'active' : ''}
                          onClick={() => { onPlatformChange(option.value); setPlatformMenuOpen(false) }}
                        >
                          <span>
                            <strong>{option.label}</strong>
                            <small>{option.note}</small>
                          </span>
                          {reviewPlatform === option.value && <Check size={14} />}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
                <button type="button" className="skill-deslop-button" disabled={deslopLoading || draftLoading} onClick={onDeslop} title="对当前正文去 AI 味">
                  {deslopLoading ? <LoaderCircle size={13} className="spin" /> : null}
                  <span>{deslopLoading ? '去味中' : '去 AI 味'}</span>
                </button>
                <button type="button" className="skill-review-button" disabled={reviewLoading || draftLoading} onClick={() => onReview(displayChapter.title)} title="对当前章节执行 Skill 审稿">
                  {reviewLoading ? <LoaderCircle size={13} className="spin" /> : null}
                  <span>{reviewLoading ? '审稿中' : '审稿'}</span>
                </button>
              </div>
            )}
          </div>

          {searchOpen && (
            <div className="editor-searchbar">
              <Search size={14} />
              <input autoFocus value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); jumpToSearch(e.shiftKey ? -1 : 1) } }} placeholder={activeWorkspaceFile ? '搜索当前文件…' : '搜索本章正文…'} aria-label="搜索文档内容" />
              <span>{searchCount ? `${searchCount} 处` : searchQuery ? '未找到' : '输入关键词'}</span>
              <button type="button" className="icon-button small" aria-label="上一个" onClick={() => jumpToSearch(-1)}><ChevronLeft size={15} /></button>
              <button type="button" className="icon-button small" aria-label="下一个" onClick={() => jumpToSearch(1)}><ChevronRight size={15} /></button>
              <button type="button" className="icon-button small" aria-label="关闭搜索" onClick={() => { setSearchOpen(false); setSearchQuery('') }}><X size={14} /></button>
            </div>
          )}

          <div className="writing-body">
            {activeDocLoading && (
              <div className="writing-loading"><LoaderCircle size={19} className="spin" /><span>{activeWorkspaceFile ? '正在读取本地文件' : '正在载入章节正文'}</span></div>
            )}
            <div className="manuscript-scroll-area">
              <div className="manuscript-column">
                {activeWorkspaceFile ? <>
                  <header className="manuscript-heading workspace-file-heading">
                    <div className="workspace-file-heading-meta">
                      <span className="workspace-file-path">{activeWorkspaceFile.path}</span>
                      <span className={`workspace-file-pill ${activeWorkspaceFile.readOnly ? 'readonly' : ''}`}>{activeWorkspaceFile.readOnly ? '只读配置' : '本地文件'}</span>
                      <div className="workspace-file-heading-actions">
                        {activeWorkspaceFile.readOnly && onEditProject && <button type="button" className="workspace-file-inline-btn" onClick={onEditProject}>编辑作品信息</button>}
                        {isDesktopShell() && workspaceRoot && <button type="button" className="workspace-file-inline-btn" onClick={() => revealWorkspaceNode({ path: activeWorkspaceFile.path })}>在文件管理器中定位</button>}
                        <button type="button" className="workspace-file-inline-btn" onClick={closeWorkspaceFileTab}>返回章节</button>
                      </div>
                    </div>
                    <h1>{activeWorkspaceFile.name.replace(/\.md$/i, '')}</h1>
                  </header>
                  <textarea
                    ref={textareaRef}
                    className={`manuscript-editor ${activeWorkspaceFile.readOnly ? 'workspace-file-readonly' : ''}`}
                    value={activeWorkspaceFile.content}
                    readOnly={activeWorkspaceFile.readOnly}
                    disabled={activeWorkspaceFile.loading}
                    onChange={(e) => handleWorkspaceFileInput(e.target.value)}
                    spellCheck="false"
                    aria-label={activeWorkspaceFile.path}
                    placeholder={activeWorkspaceFile.readOnly ? '' : '直接编辑本地 Markdown / 文本文件，改动将自动保存到磁盘…'}
                    style={{ fontSize: `${editorFontSize}px`, lineHeight: editorLineHeight, fontWeight: editorBold ? 700 : 400, fontStyle: editorItalic ? 'italic' : 'normal' }}
                  />
                </> : <>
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
                        onChange={(e) => setInlineTitleDraft(e.target.value)}
                        onBlur={() => void commitInlineTitleEdit()}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && !e.isComposing && !e.nativeEvent?.isComposing) { e.preventDefault(); void commitInlineTitleEdit() }
                          else if (e.key === 'Escape') { e.preventDefault(); setInlineTitleEditing(false); setInlineTitleDraft('') }
                        }}
                      />
                    ) : (
                      <button type="button" className="manuscript-title-btn" title="点击直接修改章节标题" onClick={startInlineTitleEdit}>
                        <h1>{displayChapter.title}</h1>
                        <PenLine size={15} className="manuscript-title-edit-icon" aria-hidden="true" />
                      </button>
                    )}
                  </header>
                  <textarea
                    ref={textareaRef}
                    className={`manuscript-editor ${effectiveWritingAids.paragraphIndent ? 'indent-paragraphs' : ''}`}
                    value={draft}
                    onChange={(e) => handleDraftInput(e.target.value)}
                    onKeyDown={handleEditorKeyDown}
                    disabled={draftLoading}
                    spellCheck="false"
                    aria-label="章节正文"
                    placeholder="开始写下这一章的正文…"
                    style={{ fontSize: `${editorFontSize}px`, lineHeight: editorLineHeight, fontWeight: editorBold ? 700 : 400, fontStyle: editorItalic ? 'italic' : 'normal' }}
                  />
                </>}
              </div>
            </div>

            <footer className="writing-footer">
              <span>{activeWorkspaceFile ? <FileCode2 size={13} /> : <FileText size={13} />}{activeWordCount.toLocaleString()} 字</span>
              <span><Clock3 size={13} />预计阅读 {readMinutes} 分钟</span>
              {!activeWorkspaceFile && chapterTargetWords > 0 && (
                <button type="button" className={`writing-goal-progress ${chapterTargetReached ? 'reached' : ''}`} title="点击调整单章目标字数" onClick={() => { setMoreToolsOpen(false); setStyleMenuOpen((o) => !o) }}>
                  <span className="writing-goal-track" aria-hidden="true"><i style={{ width: `${chapterTargetPercent}%` }} /></span>
                  <span>{chapterTargetPercent}% · 目标 {chapterTargetWords.toLocaleString()} 字</span>
                  {chapterTargetReached && <Check size={12} />}
                </button>
              )}
              <span className="footer-hint">{activeWorkspaceFile ? (activeWorkspaceFile.readOnly ? 'yemu.json 只读' : `${formatShortcut('s')} 保存`) : `${formatShortcut('s')} 保存 · ${formatShortcut('z')} 撤销`}</span>
            </footer>
          </div>
        </section>

        <div className="workspace-resizer assistant-resizer" role="separator" tabIndex={0} aria-label="调整助手栏宽度" aria-orientation="vertical" aria-valuemin="320" aria-valuemax="520" aria-valuenow={workspaceWidths.assistant} onKeyDown={(e) => nudgeWorkspace('assistant', e)} onPointerDown={(e) => startWorkspaceResize('assistant', e)} onPointerMove={resizeWorkspace} onPointerUp={stopWorkspaceResize} onPointerCancel={stopWorkspaceResize} />

        <AgentInspector
          open={assistantOpen}
          onSetOpen={setAssistantOpen}
          project={project}
          chapters={chapters}
          displayChapter={displayChapter}
          wordCount={wordCount}
          hasSelection={!activeWorkspaceFile && Boolean(textareaRef.current?.selectionEnd > textareaRef.current?.selectionStart)}
          agentHasApiKey={agentHasApiKey}
          agentModel={agentModel}
          agentModelsLoading={agentModelsLoading}
          agentModelOptions={agentModelOptions}
          agentReasoningEffort={agentReasoningEffort}
          availableAgentReasoningOptions={availableAgentReasoningOptions}
          agentSettingSaving={agentSettingSaving}
          agentPickerOpen={agentPickerOpen}
          setAgentPickerOpen={setAgentPickerOpen}
          agentControlsRef={agentControlsRef}
          onToggleAgentPicker={toggleAgentPicker}
          onUpdateAgentSetting={updateAgentSetting}
          onOpenSettings={() => onOpenSettings?.('model')}
          assistantLoading={assistantLoading}
          assistantRunning={assistantRunning}
          assistantAwaitingInput={assistantAwaitingInput}
          assistantElapsedMs={assistantElapsedMs}
          assistantMessages={assistantMessages}
          assistantThread={assistantThread}
          assistantActivity={assistantActivity}
          latestAgentRun={latestAgentRun}
          latestUserMessage={latestUserMessage}
          goalStatusLabel={goalStatusLabel}
          assistantContextStatus={assistantContextStatus}
          assistantHistoryOpen={assistantHistoryOpen}
          assistantHistory={assistantHistory}
          assistantHistoryLoading={assistantHistoryLoading}
          onOpenHistory={() => void openAssistantHistoryView()}
          onCloseHistory={() => setAssistantHistoryOpen(false)}
          onOpenHistoricalThread={openHistoricalThread}
          onUpdateHistoricalThread={updateHistoricalThread}
          onArchiveHistoricalThread={archiveHistoricalThread}
          onClearAssistant={clearAssistant}
          assistantStreamRef={assistantStreamRef}
          onSubmitAnswer={submitAssistantAnswer}
          onSubmitFollowup={submitAssistantFollowup}
          onRegenerate={regenerateAssistant}
          onApplyRevision={applyAssistantRevision}
          onApplyArtifacts={applyAssistantArtifacts}
          assistantInput={assistantInput}
          assistantInputRef={assistantInputRef}
          assistantFileInputRef={assistantFileInputRef}
          assistantAttachments={assistantAttachments}
          assistantSuggestion={assistantSuggestion}
          assistantSuggestionIndex={assistantSuggestionIndex}
          setAssistantSuggestionIndex={setAssistantSuggestionIndex}
          assistantAttachmentLoading={assistantAttachmentLoading}
          filteredAgentCommands={filteredAgentCommands}
          filteredAgentFiles={filteredAgentFiles}
          onInputChange={handleAssistantInputChange}
          onInputClick={(e) => refreshAssistantSuggestion(e.currentTarget.value, e.currentTarget.selectionStart)}
          onInputKeyDown={handleAssistantComposerKeyDown}
          onSubmit={submitAssistant}
          onStop={stopAssistant}
          onSelectCommand={selectAssistantCommand}
          onSelectFile={selectAssistantFile}
          onOpenExternalFilePicker={openExternalFilePicker}
          onHandleExternalFiles={handleExternalFiles}
          onRemoveAttachment={removeAssistantAttachment}
          agentSessionUsage={agentSessionUsage}
          agentContextPercent={agentContextPercent}
          agentContextLabel={agentContextLabel}
        />
      </div>
    </div>

    {clearOpen && (
      <div className="modal-backdrop" role="presentation" onMouseDown={(e) => e.target === e.currentTarget && setClearOpen(false)}>
        <div className="modal" role="dialog" aria-modal="true">
          <div className="modal-heading"><div><span className="section-overline">章节操作</span><h2>清空本章正文？</h2></div><button type="button" className="icon-button" aria-label="关闭" onClick={() => setClearOpen(false)}><X size={18} /></button></div>
          <p className="confirm-text">正文会先进入撤销栈，确认后仍可点击撤销恢复。</p>
          <div className="modal-actions"><button type="button" className="secondary-button" onClick={() => setClearOpen(false)}>取消</button><button type="button" className="dark-button danger-button" onClick={() => { commitDraftChange(''); setClearOpen(false); onNotify('本章正文已清空') }}>清空正文</button></div>
        </div>
      </div>
    )}
    {renameTarget && (
      <div className="modal-backdrop" role="presentation" onMouseDown={(e) => e.target === e.currentTarget && setRenameTarget(null)}>
        <div className="modal" role="dialog" aria-modal="true">
          <div className="modal-heading"><div><span className="section-overline">章节操作</span><h2>重命名章节</h2></div><button type="button" className="icon-button" aria-label="关闭" onClick={() => setRenameTarget(null)}><X size={18} /></button></div>
          <form onSubmit={confirmRename}><label>章节标题<input autoFocus value={renameValue} onChange={(e) => setRenameValue(e.target.value)} maxLength={100} /></label><div className="modal-actions"><button type="button" className="secondary-button" onClick={() => setRenameTarget(null)}>取消</button><button type="submit" className="dark-button">保存</button></div></form>
        </div>
      </div>
    )}
    {deleteTarget && (
      <div className="modal-backdrop" role="presentation" onMouseDown={(e) => e.target === e.currentTarget && setDeleteTarget(null)}>
        <div className="modal" role="dialog" aria-modal="true">
          <div className="modal-heading"><div><span className="section-overline">删除章节</span><h2>确认删除</h2></div><button type="button" className="icon-button" aria-label="关闭" onClick={() => setDeleteTarget(null)}><X size={18} /></button></div>
          <p className="confirm-text">确定删除《{deleteTarget.title}》吗？此操作不可撤销。</p>
          <div className="modal-actions"><button type="button" className="secondary-button" onClick={() => setDeleteTarget(null)}>取消</button><button type="button" className="dark-button danger-button" onClick={confirmDelete}>删除</button></div>
        </div>
      </div>
    )}
    {fileDeleteTarget && (
      <div className="modal-backdrop" role="presentation" onMouseDown={(e) => e.target === e.currentTarget && !fileDeleteLoading && setFileDeleteTarget(null)}>
        <div className="modal" role="dialog" aria-modal="true">
          <div className="modal-heading"><div><span className="section-overline">删除作品资料</span><h2>确认删除</h2></div><button type="button" className="icon-button" aria-label="关闭" disabled={fileDeleteLoading} onClick={() => setFileDeleteTarget(null)}><X size={18} /></button></div>
          <p className="confirm-text">即将删除《{fileDeleteTarget.title}》（{storyFilePath(fileDeleteTarget)}）。删除后它将从本地工作区中移除，此操作不可恢复。</p>
          <div className="modal-actions"><button type="button" className="secondary-button" disabled={fileDeleteLoading} onClick={() => setFileDeleteTarget(null)}>取消</button><button type="button" className="dark-button danger-button" disabled={fileDeleteLoading} onClick={confirmFileDelete}>{fileDeleteLoading ? <LoaderCircle size={15} className="spin" /> : <Trash2 size={15} />}{fileDeleteLoading ? '删除中' : '永久删除'}</button></div>
        </div>
      </div>
    )}
    {newFileModalOpen && (
      <div className="modal-backdrop" role="presentation" onMouseDown={(e) => e.target === e.currentTarget && !newFileSaving && setNewFileModalOpen(false)}>
        <div className="modal" role="dialog" aria-modal="true">
          <div className="modal-heading"><div><span className="section-overline">本地工作区</span><h2>新建本地文件</h2></div><button type="button" className="icon-button" aria-label="关闭" disabled={newFileSaving} onClick={() => setNewFileModalOpen(false)}><X size={18} /></button></div>
          <form onSubmit={confirmCreateWorkspaceFile}>
            <label>所在目录<select value={newFileFolder} onChange={(e) => setNewFileFolder(e.target.value)} disabled={newFileSaving}>{WORKSPACE_FILE_FOLDERS.map((item) => <option key={item.value || 'root'} value={item.value}>{item.label}</option>)}</select></label>
            <label>文件名（未写扩展名将自动补全 .md）<input autoFocus value={newFileName} onChange={(e) => { setNewFileName(e.target.value); setNewFileError('') }} placeholder="例如：世界观设定 或 林晚" maxLength={120} disabled={newFileSaving} /></label>
            {newFileError && <p className="workspace-error">{newFileError}</p>}
            <div className="modal-actions"><button type="button" className="secondary-button" disabled={newFileSaving} onClick={() => setNewFileModalOpen(false)}>取消</button><button type="submit" className="dark-button" disabled={newFileSaving || !newFileName.trim()}>{newFileSaving ? <LoaderCircle size={15} className="spin" /> : <FilePlus2 size={15} />}{newFileSaving ? '创建中' : '创建并打开'}</button></div>
          </form>
        </div>
      </div>
    )}
    {diskFileDeleteTarget && (
      <div className="modal-backdrop" role="presentation" onMouseDown={(e) => e.target === e.currentTarget && !diskFileDeleteLoading && setDiskFileDeleteTarget(null)}>
        <div className="modal" role="dialog" aria-modal="true">
          <div className="modal-heading"><div><span className="section-overline">删除本地文件</span><h2>确认删除</h2></div><button type="button" className="icon-button" aria-label="关闭" disabled={diskFileDeleteLoading} onClick={() => setDiskFileDeleteTarget(null)}><X size={18} /></button></div>
          <p className="confirm-text">即将从本地工作区磁盘永久删除 <code>{diskFileDeleteTarget.path}</code>，此操作不可恢复。</p>
          <div className="modal-actions"><button type="button" className="secondary-button" disabled={diskFileDeleteLoading} onClick={() => setDiskFileDeleteTarget(null)}>取消</button><button type="button" className="dark-button danger-button" disabled={diskFileDeleteLoading} onClick={confirmDiskFileDelete}>{diskFileDeleteLoading ? <LoaderCircle size={15} className="spin" /> : <Trash2 size={15} />}{diskFileDeleteLoading ? '删除中' : '永久删除'}</button></div>
        </div>
      </div>
    )}
    {historyOpen && (
      <div className="modal-backdrop" role="presentation" onMouseDown={(e) => e.target === e.currentTarget && setHistoryOpen(false)}>
        <div className="modal history-modal" role="dialog" aria-modal="true">
          <div className="modal-heading"><div><span className="section-overline">编辑器</span><h2>历史记录</h2></div><button type="button" className="icon-button" aria-label="关闭历史记录" onClick={() => setHistoryOpen(false)}><X size={18} /></button></div>
          <p className="modal-subtitle">选择一个快照恢复到正文，当前内容会保留在重做栈中。</p>
          <div className="history-list">
            {historyLoading ? <div className="history-empty"><LoaderCircle size={22} className="spin" /><p>正在读取历史快照</p></div>
              : historyRef.current.past.length ? historyRef.current.past.slice().reverse().map((snapshot, index) => {
                const version = historyRef.current.past.length - index
                const preview = snapshot.replace(/\s+/g, ' ').trim()
                return <button type="button" className="history-item" key={`${version}-${index}`} onClick={() => restoreHistory(snapshot)}><span className="history-item-version">版本 {version}</span><span className="history-item-copy"><strong>{formatNumber(snapshot.replace(/\s/g, '').length)} 字</strong><small>{preview || '（空正文）'}</small></span><ChevronRight size={16} /></button>
              }) : <div className="history-empty"><History size={22} /><p>还没有可恢复的编辑快照</p><small>继续输入一会儿，历史记录会自动生成。</small></div>}
          </div>
          <div className="modal-actions"><button type="button" className="secondary-button" onClick={() => setHistoryOpen(false)}>关闭</button></div>
        </div>
      </div>
    )}
    {frequencyOpen && (
      <div className="modal-backdrop" role="presentation" onMouseDown={(e) => e.target === e.currentTarget && setFrequencyOpen(false)}>
        <div className="modal frequency-modal" role="dialog" aria-modal="true">
          <div className="modal-heading"><div><span className="section-overline">正文分析</span><h2>高频词</h2></div><button type="button" className="icon-button" aria-label="关闭高频词" onClick={() => setFrequencyOpen(false)}><X size={18} /></button></div>
          <p className="modal-subtitle">统计当前章节中重复出现的词语，点击词语可回到正文定位第一次出现的位置。</p>
          <div className="frequency-cloud">{frequentWords.map(([word, count]) => <button type="button" className="frequency-chip" key={word} onClick={() => locateFrequentWord(word)}><strong>{word}</strong><small>{count} 次</small></button>)}</div>
          <div className="modal-actions"><button type="button" className="secondary-button" onClick={() => setFrequencyOpen(false)}>关闭</button></div>
        </div>
      </div>
    )}
    {splitOpen && (
      <div className="modal-backdrop" role="presentation" onMouseDown={(e) => e.target === e.currentTarget && !splitLoading && setSplitOpen(false)}>
        <div className="modal split-modal" role="dialog" aria-modal="true">
          <div className="modal-heading"><div><span className="section-overline">本地章节操作</span><h2>按光标拆章</h2></div><button type="button" className="icon-button" aria-label="关闭拆分章节" disabled={splitLoading} onClick={() => setSplitOpen(false)}><X size={18} /></button></div>
          <p className="modal-subtitle">以当前光标位置为分界，在本地拆分正文并保存为新章节；此操作不调用 AI。</p>
          <form onSubmit={confirmSplit}>
            <label>新章节标题<input autoFocus value={splitTitle} onChange={(e) => setSplitTitle(e.target.value)} maxLength={100} placeholder="例如：潮声之后" /></label>
            <div className="split-preview">
              <div><span>当前章节保留</span><strong>{formatNumber(splitBefore.length)} 字</strong><p>{splitBefore.slice(-90) || '拆分位置之前暂无正文'}</p></div>
              <ChevronRight size={17} />
              <div><span>新章节内容</span><strong>{formatNumber(splitAfter.length)} 字</strong><p>{splitAfter.slice(0, 90) || '拆分位置之后暂无正文'}</p></div>
            </div>
            <div className="modal-actions"><button type="button" className="secondary-button" disabled={splitLoading} onClick={() => setSplitOpen(false)}>取消</button><button type="submit" className="dark-button" disabled={splitLoading || !splitTitle.trim()}>{splitLoading ? <LoaderCircle size={15} className="spin" /> : <Split size={15} />}{splitLoading ? '拆分中' : '确认拆分'}</button></div>
          </form>
        </div>
      </div>
    )}
    {memoryReviewOpen && <MemoryReviewModal candidates={memoryCandidates} loading={memoryLoading} onChange={updateMemoryCandidate} onClose={() => setMemoryReviewOpen(false)} onSave={saveMemoryCandidates} />}
    {memoryEditing && <MemoryEditModal memory={memoryEditing} onClose={() => setMemoryEditing(null)} onSave={async (updates) => { const saved = await onUpdateStoryMemory?.(memoryEditing, updates); if (saved) setMemoryEditing(null) }} onDelete={async () => { const deleted = await onDeleteStoryMemory?.(memoryEditing); if (deleted) setMemoryEditing(null) }} />}
    {foreshadowOpen && <ForeshadowModal project={project} chapters={chapters} target={foreshadowTarget} onClose={() => { setForeshadowOpen(false); setForeshadowTarget(null) }} onCreate={onCreateForeshadow} onUpdate={onUpdateForeshadow} onDelete={onDeleteForeshadow} />}
    {materialViewing && (
      <MaterialDetailModal
        item={materialViewing}
        onClose={() => setMaterialViewing(null)}
        onInsert={(item) => { insertMaterial(item); setMaterialViewing(null) }}
        onDelete={(item) => { setMaterialViewing(null); setFileDeleteTarget(item) }}
        onOpenChapter={materialViewing.chapterId ? async () => { const c = chapters.find((i) => String(i.id) === String(materialViewing.chapterId)); if (c) await selectEditorChapter(c); setMaterialViewing(null) } : null}
      />
    )}
    {ideaPickerOpen && <MaterialPicker ideas={ideas} projectId={project?.id} onClose={() => setIdeaPickerOpen(false)} onInsert={insertMaterial} />}
  </>
}
