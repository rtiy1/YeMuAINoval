import { useEffect, useMemo, useRef, useState } from 'react'
import {
  BookOpen,
  BookPlus,
  Check,
  Download,
  Info,
  LoaderCircle,
} from 'lucide-react'
import { api } from './api'
import { canReplaceActiveDraft, shouldRefreshActiveDraft } from './artifact-sync.mjs'
import { buildCommandPaletteItems } from './command-palette.mjs'
import { normalizeReviewReport } from './editor-agent.mjs'
import {
  formatShortcut,
  getDesktopWindowMaximized,
  isDesktopShell,
  isMacPlatform,
  mergeEditorPreferences,
  mergeWritingAids,
  pickWorkspaceFolder,
  readEditorPreferences,
  readWritingAids,
  resolveEditorTheme,
  revealWorkspaceInFileManager,
  saveTextDocument,
  setDesktopWindowTitle,
  subscribeDesktopEvents,
  toggleMaximizeDesktopWindow,
  writeEditorPreferences,
  writeWritingAids,
} from './platform.mjs'
import { recordsWithoutProject } from './project-records.mjs'
import {
  ASSISTANT_NAME,
  CHAPTER_RAIL_OPEN_KEY,
  PRIMARY_NAV_ITEMS,
  SKILL_META,
  parseSmartProposal,
  sortIdeas,
  toastKind,
} from './ui/shared.mjs'
import { Titlebar } from './ui/Titlebar.jsx'
import { DesktopDropOverlay, WorkspacePicker } from './ui/WorkspacePicker.jsx'
import { EditorWorkspace } from './ui/EditorWorkspace.jsx'
import { BookOverview, Works } from './ui/BookOverview.jsx'
import { AuthScreen, LibraryView, RelationshipGraphPage, WritingStats } from './ui/SecondaryPages.jsx'
import { SettingsModal } from './ui/SettingsModal.jsx'
import { CommandPalette } from './ui/CommandPalette.jsx'
import {
  EditProjectModal,
  ImportProjectModal,
  NewProjectModal,
  ReviewReport,
  SkillRunnerModal,
  SmartCreateModal,
} from './ui/EditorModals.jsx'

// Re-export pure helper reference for command palette integration clarity
void buildCommandPaletteItems

function App() {
  const [user, setUser] = useState(null)
  const [authLoading, setAuthLoading] = useState(true)
  const [passwordResetToken, setPasswordResetToken] = useState(() => {
    try { return new URLSearchParams(window.location.search).get('reset_token') || '' } catch { return '' }
  })
  const [authMode, setAuthMode] = useState(() => passwordResetToken ? 'reset' : 'login')
  const [authError, setAuthError] = useState('')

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
  const skillSubmissionRef = useRef(null)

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
  const [editorPreferences, setEditorPreferences] = useState(() => readEditorPreferences())
  const [writingAids, setWritingAids] = useState(() => readWritingAids())
  const [chapterRailOpen, setChapterRailOpen] = useState(() => {
    try {
      const saved = window.localStorage.getItem(CHAPTER_RAIL_OPEN_KEY)
      return saved === null ? true : saved === 'true'
    } catch { return true }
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
  const [editorSaveState, setEditorSaveState] = useState({ status: 'saved', loading: false, readOnly: false })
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

  useEffect(() => { setPreferencesSaved(writeEditorPreferences(editorPreferences)) }, [editorPreferences])
  useEffect(() => { writeWritingAids(writingAids) }, [writingAids])
  useEffect(() => {
    try { window.localStorage.setItem(CHAPTER_RAIL_OPEN_KEY, String(chapterRailOpen)) } catch { /* ignore */ }
  }, [chapterRailOpen])

  useEffect(() => {
    const media = globalThis.matchMedia?.('(prefers-color-scheme: dark)')
    if (!media) return undefined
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
    const transition = document.startViewTransition(applyTheme)
    transition.ready.then(() => {
      root.animate({ clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] }, {
        duration: 480,
        easing: 'cubic-bezier(.2,.72,.2,1)',
        pseudoElement: '::view-transition-new(root)',
      })
    }).catch(() => undefined)
  }

  // Initial workspace & local session bootstrap
  useEffect(() => {
    if (passwordResetToken) { setUser(null); setAuthLoading(false); return undefined }
    let mounted = true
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
    const handleExpired = () => { setUser(null); setAuthMode('login'); setAuthError('登录已过期，请重新登录') }
    window.addEventListener('story-auth-expired', handleExpired)
    return () => window.removeEventListener('story-auth-expired', handleExpired)
  }, [])

  useEffect(() => {
    if (!user) return undefined
    let mounted = true
    Promise.all([api.getProjects(), api.getIdeas(), api.getForeshadows(), api.getStoryMemories(), api.getDashboard(), api.getSkills().catch(() => ({ skills: [] }))])
      .then(([projectRes, ideaRes, foreshadowRes, memoryRes, dashboardRes, skillRes]) => {
        if (!mounted) return
        const nextProjects = projectRes.projects || []
        setProjects(nextProjects)
        setActiveProject((cur) => nextProjects.find((p) => p.id === cur?.id) || nextProjects.find((p) => p.isActive) || nextProjects[0])
        if (ideaRes.ideas) setIdeas(ideaRes.ideas)
        setForeshadows(foreshadowRes.foreshadows || [])
        setStoryMemories(memoryRes.memories || [])
        setDashboard(dashboardRes.stats || null)
        setSkillCatalog(skillRes.skills || [])
      })
      .catch(() => { if (mounted) setToast('数据读取失败，请检查后端服务') })
    return () => { mounted = false }
  }, [user])

  useEffect(() => {
    if (!user || !activeProject?.id) return undefined
    let mounted = true
    setDraftLoading(true); setActiveChapterId(null); setChapters([]); setDraft('')
    draftRef.current = ''; savedDraftRef.current = ''; activeDraftKeyRef.current = ''
    setHistorySnapshots([]); setHistoryLoading(false)
    api.getChapters(activeProject.id)
      .then(async (chapterResponse) => {
        let nextChapters = chapterResponse.chapters || []
        if (!nextChapters.length) {
          const created = await api.createChapter(activeProject.id, '第一章')
          nextChapters = [created.chapter]
        }
        if (!mounted) return
        setChapters(nextChapters)
        const nextChapter = nextChapters.find((c) => c.state === 'current')
          || nextChapters.reduce((latest, c) => String(c.updatedAt || '') > String(latest.updatedAt || '') ? c : latest, nextChapters[0])
        setActiveChapterId(nextChapter?.id ?? null)
      })
      .catch(() => { if (mounted) { setDraftLoading(false); setToast('作品数据读取失败，请检查后端服务') } })
    return () => { mounted = false }
  }, [activeProject?.id, user])

  useEffect(() => {
    if (!user || !activeProject?.id || activeChapterId == null) { setDraftLoading(false); return undefined }
    const key = `${activeProject.id}:${activeChapterId}`
    activeDraftKeyRef.current = key
    setDraftLoading(true)
    let mounted = true
    api.getChapterDraft(activeProject.id, activeChapterId)
      .then((res) => {
        if (!mounted || activeDraftKeyRef.current !== key) return
        const content = res.content || ''
        setDraft(content); draftRef.current = content; savedDraftRef.current = content; setDraftStatus('saved')
      })
      .catch((error) => { if (mounted) { setDraftStatus('error'); setToast(error.message || '章节正文读取失败') } })
      .finally(() => { if (mounted && activeDraftKeyRef.current === key) setDraftLoading(false) })
    return () => { mounted = false }
  }, [activeChapterId, activeProject?.id, user])

  useEffect(() => {
    if (!user || !activeProject?.id || activeChapterId == null) { setHistorySnapshots([]); setHistoryLoading(false); return undefined }
    let mounted = true
    setHistoryLoading(true)
    api.getChapterHistory(activeProject.id, activeChapterId)
      .then((res) => { if (mounted) setHistorySnapshots(res.snapshots || []) })
      .catch(() => { if (mounted) setHistorySnapshots([]) })
      .finally(() => { if (mounted) setHistoryLoading(false) })
    return () => { mounted = false }
  }, [activeChapterId, activeProject?.id, user])

  useEffect(() => { draftRef.current = draft }, [draft])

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

  // Global keyboard shortcuts
  useEffect(() => {
    function handleKeydown(event) {
      if (!(event.metaKey || event.ctrlKey) || event.altKey) return
      const key = String(event.key || '').toLowerCase()
      if (isDesktopShell() && isMacPlatform()) return
      if (key === 'k' && workspaceInfo) {
        event.preventDefault()
        setSearchOpen((open) => !open)
      } else if (key === 'b' && workspaceInfo && !event.defaultPrevented) {
        const target = event.target
        if (target instanceof HTMLElement && target.tagName === 'TEXTAREA') return
        event.preventDefault()
        handleToggleChapterRail()
      } else if (key === 'o' && !event.shiftKey) {
        event.preventDefault()
        if (isDesktopShell()) void desktopHandlersRef.current.pickAndOpen?.({ create: false })
        else void desktopHandlersRef.current.switchWorkspace?.()
      } else if (key === 'n' && event.shiftKey && isDesktopShell()) {
        event.preventDefault()
        void desktopHandlersRef.current.pickAndOpen?.({ create: true })
      } else if (key === ',' && !event.shiftKey && workspaceInfo) {
        event.preventDefault()
        setSettingsCategory((current) => current ? null : 'appearance')
      } else if (key === 'r' && !event.shiftKey && isDesktopShell()) {
        event.preventDefault()
        window.location.reload()
      }
    }
    window.addEventListener('keydown', handleKeydown)
    return () => window.removeEventListener('keydown', handleKeydown)
  }, [workspaceInfo, readingMode])

  useEffect(() => {
    if (!isDesktopShell()) return undefined
    let mounted = true
    void getDesktopWindowMaximized().then((max) => { if (mounted) setWindowMaximized(Boolean(max)) })
    function handleContextMenu(event) {
      const target = event.target
      if (target instanceof HTMLElement && target.closest('textarea, input, [contenteditable="true"]')) return
      if ((window.getSelection?.()?.toString?.() || '').trim()) return
      event.preventDefault()
    }
    window.addEventListener('contextmenu', handleContextMenu)
    return () => { mounted = false; window.removeEventListener('contextmenu', handleContextMenu) }
  }, [])

  useEffect(() => {
    const title = workspaceInfo
      ? `${activeProject?.title || workspaceInfo?.meta?.title || '叙事工坊'} — 叙事工坊`
      : '叙事工坊'
    void setDesktopWindowTitle(title)
  }, [activeProject?.title, workspaceInfo])

  useEffect(() => subscribeDesktopEvents({
    onMenuAction: (action) => {
      if (action === 'open-workspace') void desktopHandlersRef.current.pickAndOpen?.({ create: false })
      else if (action === 'new-workspace') void desktopHandlersRef.current.pickAndOpen?.({ create: true })
      else if (action === 'switch-workspace') void desktopHandlersRef.current.switchWorkspace?.()
      else if (action === 'close-workspace') void desktopHandlersRef.current.closeWorkspace?.()
      else if (action === 'save-draft') void desktopHandlersRef.current.saveDraft?.()
      else if (action === 'reveal-workspace') void desktopHandlersRef.current.revealWorkspace?.()
      else if (action === 'toggle-sidebar') desktopHandlersRef.current.toggleChapterRail?.()
      else if (action === 'search' && desktopHandlersRef.current.hasWorkspace) setSearchOpen((open) => !open)
    },
    onDragState: (active) => setDesktopDragging(Boolean(active)),
    onDropPaths: (paths) => { const target = paths?.[0]; if (target) void desktopHandlersRef.current.openWorkspaceFolder?.({ path: target }) },
    onMaximizedChange: (maximized) => setWindowMaximized(Boolean(maximized)),
  }), [])

  // Sync external disk edits when window regains focus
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
        const [chapterRes, projectRes] = await Promise.all([api.getChapters(projectId), api.getProject(projectId)])
        const diskChapters = chapterRes.chapters || []
        setChapters(diskChapters)
        if (projectRes.project) {
          setProjects((cur) => cur.map((p) => p.id === projectRes.project.id ? projectRes.project : p))
          setActiveProject((cur) => cur?.id === projectRes.project.id ? projectRes.project : cur)
        }
        setWorkspaceRevision((rev) => rev + 1)
        if (chapterId != null && activeDraftKeyRef.current === expectedKey && diskChapters.some((i) => String(i.id) === String(chapterId))) {
          const draftRes = await api.getChapterDraft(projectId, chapterId)
          const diskContent = draftRes.content || ''
          if (activeDraftKeyRef.current === expectedKey && diskContent !== savedDraftRef.current) {
            if (draftRef.current === savedDraftRef.current) {
              setDraft(diskContent); draftRef.current = diskContent; savedDraftRef.current = diskContent; setDraftStatus('saved')
              api.getChapterHistory(projectId, chapterId).then((h) => setHistorySnapshots(h.snapshots || [])).catch(() => undefined)
              setToast('已同步外部编辑器修改')
            } else {
              setToast('检测到外部编辑器修改了当前章节，已保留本地未保存内容')
            }
          }
        }
      } catch { /* silent */ } finally { syncing = false }
    }
    window.addEventListener('focus', handleFocus)
    return () => window.removeEventListener('focus', handleFocus)
  }, [activeChapterId, activeProject?.id, draftLoading, user, workspaceInfo?.root])

  const currentProject = projects.find((project) => project.id === activeProject?.id) || projects[0] || null
  const activeChapter = useMemo(() => chapters.find((chapter) => String(chapter.id) === String(activeChapterId)) || null, [activeChapterId, chapters])
  const wordCount = useMemo(() => draft.replace(/\s/g, '').length, [draft])
  const hasUnsavedDraft = Boolean(currentProject?.id && activeChapterId != null && draft !== savedDraftRef.current)

  async function refreshDashboard() {
    try { const res = await api.getDashboard(); setDashboard(res.stats || null) } catch { /* ignore */ }
  }

  async function refreshGeneratedArtifacts(application) {
    if (!currentProject?.id || application?.applied !== true) return
    const projectId = currentProject.id
    const chapterId = activeChapterId
    const refreshActiveDraft = shouldRefreshActiveDraft(application, chapterId)
    const expectedDraftKey = refreshActiveDraft ? `${projectId}:${chapterId}` : ''
    try {
      const [chapterRes, ideaRes, projectRes, dashboardRes, draftRes, historyRes] = await Promise.all([
        api.getChapters(projectId),
        api.getIdeas(),
        api.getProject(projectId),
        api.getDashboard(),
        refreshActiveDraft ? api.getChapterDraft(projectId, chapterId) : Promise.resolve(null),
        refreshActiveDraft ? api.getChapterHistory(projectId, chapterId) : Promise.resolve(null),
      ])
      setChapters(chapterRes.chapters || [])
      setIdeas(ideaRes.ideas || [])
      if (projectRes.project) {
        setProjects((cur) => cur.map((p) => p.id === projectRes.project.id ? projectRes.project : p))
        setActiveProject(projectRes.project)
      }
      setDashboard(dashboardRes.stats || null)
      setWorkspaceRevision((rev) => rev + 1)
      let preservedConcurrentEdit = false
      if (draftRes && activeDraftKeyRef.current === expectedDraftKey) {
        const content = draftRes.content || ''
        const cleanDraft = canReplaceActiveDraft({ activeKey: activeDraftKeyRef.current, expectedKey: expectedDraftKey, currentDraft: draftRef.current, savedDraft: savedDraftRef.current })
        if (!cleanDraft && draftRef.current !== content) {
          preservedConcurrentEdit = true
          setLastAiRestore({ chapterId, content: draftRef.current, source: 'artifact-sync' })
        }
        setDraft(content); draftRef.current = content; savedDraftRef.current = content; setDraftStatus('saved')
        if (historyRes) setHistorySnapshots(historyRes.snapshots || [])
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
      const res = await request
      if (res.project) {
        setProjects((cur) => cur.map((p) => p.id === res.project.id ? res.project : p))
        setActiveProject((cur) => cur?.id === res.project.id ? res.project : cur)
      }
      if (res.chapter) setChapters((cur) => cur.map((c) => String(c.id) === String(res.chapter.id) ? res.chapter : c))
      if (res.stats) setDashboard(res.stats)
      if (activeDraftKeyRef.current === key) {
        savedDraftRef.current = content
        setDraftStatus(draftRef.current === content ? 'saved' : 'dirty')
      }
      if (!silent) setToast('章节已保存')
      return res
    } catch (error) {
      if (activeDraftKeyRef.current === key) setDraftStatus('error')
      setToast(error.message)
      throw error
    }
  }

  async function openProject(project) {
    if (hasUnsavedDraft) { try { await saveDraft({ silent: true }) } catch { return } }
    setActiveProject(project)
    setActiveSection('editor')
  }

  async function createProject(event) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const title = String(form.get('title') || '').trim()
    if (!title) return
    try {
      if (hasUnsavedDraft) await saveDraft({ silent: true })
      const res = await api.createProject({ title, type: String(form.get('type') || '长篇'), genre: String(form.get('genre') || '现代言情'), style: String(form.get('style') || '') })
      setProjects((cur) => [res.project, ...cur.map((i) => ({ ...i, isActive: false }))])
      setActiveProject(res.project); setShowNew(false); setActiveSection('editor')
      setToast('作品已创建，开始写下第一章吧')
      void refreshDashboard()
    } catch (error) { setToast(error.message) }
  }

  async function createSmartProject(proposal) {
    if (smartCreateLoading || !proposal?.chapters?.length) return
    setSmartCreateLoading(true)
    try {
      if (hasUnsavedDraft) await saveDraft({ silent: true })
      const res = await api.createSmartProject(proposal)
      setProjects((cur) => [res.project, ...cur.map((p) => ({ ...p, isActive: false }))])
      setActiveProject(res.project); setChapters(res.chapters || []); setActiveChapterId(res.chapters?.[0]?.id ?? null)
      setSmartProposal(null); setActiveSection('editor')
      setToast(`已根据 AI 方案创建《${res.project.title}》`)
      void refreshDashboard()
    } catch (error) { setToast(error.message || '智能创建失败，原方案仍保留') } finally { setSmartCreateLoading(false) }
  }

  async function importProject(data) {
    if (!data?.chapters?.length) return
    setImportProjectLoading(true)
    try {
      if (hasUnsavedDraft) await saveDraft({ silent: true })
      const res = await api.importProject(data)
      setProjects((cur) => [res.project, ...cur.map((p) => ({ ...p, isActive: false }))])
      setActiveProject(res.project); setChapters(res.chapters || []); setActiveChapterId(res.chapters?.[0]?.id ?? null)
      setImportProjectOpen(false); setActiveSection('editor')
      setToast(`已导入《${res.project.title}》· ${res.chapters?.length || 0} 章`)
      void refreshDashboard()
    } catch (error) { setToast(error.message || '导入失败') } finally { setImportProjectLoading(false) }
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
    setDraft(content); draftRef.current = content
    setDraftStatus(content === savedDraftRef.current ? 'saved' : 'dirty')
  }

  async function createChapter() {
    if (!currentProject?.id) return
    try {
      if (hasUnsavedDraft) await saveDraft({ silent: true })
      const nextNumber = chapters.reduce((max, c) => Math.max(max, Number(c.id) || 0), 0) + 1
      const res = await api.createChapter(currentProject.id, `第 ${nextNumber} 章`)
      setChapters((cur) => [...cur, res.chapter])
      setActiveChapterId(res.chapter.id)
      setToast('新章节已加入目录')
      void Promise.all([api.getProject(currentProject.id), api.getDashboard()]).then(([pRes, dRes]) => {
        if (pRes.project) { setProjects((cur) => cur.map((p) => p.id === pRes.project.id ? pRes.project : p)); setActiveProject(pRes.project) }
        setDashboard(dRes.stats || null)
      }).catch(() => undefined)
    } catch (error) { setToast(error.message) }
  }

  async function splitChapter(position, title) {
    if (!currentProject?.id || activeChapterId == null) return false
    const splitAt = Number(position)
    const before = draft.slice(0, splitAt).trimEnd()
    const after = draft.slice(splitAt).trimStart()
    if (!before || !after) { setToast('拆分位置前后都需要有正文'); return false }
    let createdChapter = null
    let shortened = false
    try {
      const currentRes = await persistDraft(currentProject.id, activeChapterId, before, { silent: true })
      shortened = true
      const nextNumber = chapters.reduce((max, c) => Math.max(max, Number(c.id) || 0), 0) + 1
      const created = await api.createChapter(currentProject.id, title?.trim() || `第 ${nextNumber} 章`)
      createdChapter = created.chapter
      const nextRes = await api.saveChapterDraft(currentProject.id, created.chapter.id, after)
      const currentChapter = currentRes?.chapter
      const nextChapter = nextRes?.chapter || created.chapter
      setChapters((cur) => [...cur.map((c) => String(c.id) === String(currentChapter?.id) ? currentChapter : c), nextChapter])
      if (nextRes?.project) { setProjects((cur) => cur.map((p) => p.id === nextRes.project.id ? nextRes.project : p)); setActiveProject(nextRes.project) }
      if (nextRes?.stats) setDashboard(nextRes.stats)
      setDraft(before); draftRef.current = before; savedDraftRef.current = before; setDraftStatus('saved')
      setActiveChapterId(nextChapter.id)
      setToast(`已拆分并新建《${nextChapter.title}》`)
      return true
    } catch (error) {
      if (createdChapter?.id != null) await api.deleteChapter(currentProject.id, createdChapter.id).catch(() => undefined)
      if (shortened) await persistDraft(currentProject.id, activeChapterId, draft, { silent: true }).catch(() => undefined)
      setToast(error.message || '拆分章节失败')
      return false
    }
  }

  async function selectChapter(chapter) {
    if (!chapter || String(chapter.id) === String(activeChapterId)) return
    try { if (hasUnsavedDraft) await saveDraft({ silent: true }); setActiveChapterId(chapter.id) } catch { /* stay */ }
  }

  async function renameChapter(chapter, title) {
    if (!currentProject?.id) return
    try {
      const res = await api.updateChapter(currentProject.id, chapter.id, { title })
      setChapters((cur) => cur.map((c) => c.id === chapter.id ? res.chapter : c))
      setToast('章节已重命名')
    } catch (error) { setToast(error.message) }
  }

  async function updateChapterState(chapter, state) {
    if (!currentProject?.id) return null
    try {
      const res = await api.updateChapter(currentProject.id, chapter.id, { state })
      setChapters((cur) => cur.map((c) => String(c.id) === String(chapter.id) ? res.chapter : c))
      setToast(state === 'done' ? '章节已标记完成' : '章节已恢复为草稿')
      return res.chapter
    } catch (error) { setToast(error.message); return null }
  }

  async function deleteChapter(chapter) {
    if (!currentProject?.id) return
    if (chapters.length <= 1) { setToast('每个作品至少保留一个章节'); return }
    try {
      await api.deleteChapter(currentProject.id, chapter.id)
      const remaining = chapters.filter((c) => String(c.id) !== String(chapter.id))
      setChapters(remaining)
      if (String(activeChapterId) === String(chapter.id)) {
        const idx = chapters.findIndex((c) => String(c.id) === String(chapter.id))
        setActiveChapterId((remaining[Math.min(idx, remaining.length - 1)] || remaining.at(-1))?.id ?? null)
      }
      const [pRes, dRes] = await Promise.all([api.getProject(currentProject.id), api.getDashboard()])
      if (pRes.project) { setProjects((cur) => cur.map((p) => p.id === pRes.project.id ? pRes.project : p)); setActiveProject(pRes.project) }
      setDashboard(dRes.stats || null)
      setToast('章节已删除')
    } catch (error) { setToast(error.message) }
  }

  async function createIdea(data) {
    try {
      const projectId = data && Object.prototype.hasOwnProperty.call(data, 'projectId') ? data.projectId : currentProject?.id
      const res = await api.createIdea({ label: data?.label || '灵感', title: data?.title || '未命名灵感', body: data?.body || '记录下此刻的想法。', projectId: projectId || null, folder: data?.folder || '未分类', tags: data?.tags || [], pinned: data?.pinned === true })
      setIdeas((cur) => sortIdeas([res.idea, ...cur]))
      setToast('新灵感卡已创建')
    } catch (error) { setToast(error.message) }
  }

  async function editIdea(idea, data) {
    try {
      const res = await api.updateIdea(idea.id, { title: data.title, body: data.body, label: data.label, projectId: data.projectId || null, folder: data.folder, tags: data.tags, pinned: data.pinned })
      setIdeas((cur) => sortIdeas(cur.map((i) => i.id === idea.id ? res.idea : i)))
      setToast('灵感卡已更新')
    } catch (error) { setToast(error.message) }
  }

  async function deleteIdea(idea) {
    try {
      await api.deleteIdea(idea.id)
      setIdeas((cur) => cur.filter((i) => i.id !== idea.id))
      setToast((idea.tags || []).some((t) => String(t).startsWith('文件:')) ? '作品文件已删除' : '灵感卡已删除')
      return true
    } catch (error) { setToast(error.message); return false }
  }

  async function createForeshadow(data) {
    try { const res = await api.createForeshadow({ ...data, projectId: data.projectId || currentProject?.id }); setForeshadows((cur) => [res.foreshadow, ...cur]); setToast('伏笔已加入作品'); return res.foreshadow } catch (e) { setToast(e.message); return null }
  }
  async function updateForeshadow(f, updates) {
    try { const res = await api.updateForeshadow(f.id, updates); setForeshadows((cur) => cur.map((i) => i.id === f.id ? res.foreshadow : i)); setToast('伏笔状态已更新'); return res.foreshadow } catch (e) { setToast(e.message); return null }
  }
  async function deleteForeshadow(f) {
    try { await api.deleteForeshadow(f.id); setForeshadows((cur) => cur.filter((i) => i.id !== f.id)); setToast('伏笔已删除'); return true } catch (e) { setToast(e.message); return false }
  }

  async function editProject(project, updates) {
    try {
      const res = await api.updateProject(project.id, updates)
      setProjects((cur) => cur.map((p) => p.id === project.id ? res.project : p))
      if (activeProject?.id === project.id) setActiveProject(res.project)
      if (res.project && workspaceInfo) {
        setWorkspaceInfo((cur) => cur ? { ...cur, meta: { ...cur.meta, title: res.project.title, type: res.project.type, genre: res.project.genre, style: res.project.style || '', status: res.project.status, premise: res.project.tone || '' } } : cur)
        setWorkspaceRevision((rev) => rev + 1)
      }
      setToast('作品信息已保存')
      void refreshDashboard()
      return res.project
    } catch (error) { setToast(error.message); return null }
  }

  async function deleteProject(project) {
    try {
      await api.deleteProject(project.id)
      const remaining = projects.filter((p) => p.id !== project.id)
      setProjects(remaining)
      setIdeas((cur) => recordsWithoutProject(cur, project.id))
      setForeshadows((cur) => recordsWithoutProject(cur, project.id))
      setStoryMemories((cur) => recordsWithoutProject(cur, project.id))
      if (activeProject?.id === project.id) {
        setActiveProject(remaining[0] || null); setActiveChapterId(null); setChapters([]); setDraft(''); draftRef.current = ''; savedDraftRef.current = ''
      }
      setToast('作品已删除')
      void refreshDashboard()
      return true
    } catch (error) { setToast(error.message); return false }
  }

  async function deleteStoryMemory(m) {
    try { await api.deleteStoryMemory(m.id); setStoryMemories((cur) => cur.filter((i) => i.id !== m.id)); setToast('作品记忆已删除'); return true } catch (e) { setToast(e.message || '删除作品记忆失败'); return false }
  }
  async function updateStoryMemory(m, updates) {
    try { const res = await api.updateStoryMemory(m.id, updates); setStoryMemories((cur) => cur.map((i) => i.id === m.id ? res.memory : i)); setToast(res.memory.status === 'archived' ? '作品记忆已归档' : '作品记忆已更新'); return res.memory } catch (e) { setToast(e.message || '更新作品记忆失败'); return null }
  }
  async function confirmStoryMemories(candidates) {
    if (!currentProject?.id || !candidates.length) return false
    try {
      const res = await api.confirmStoryMemories(currentProject.id, candidates.map((c) => ({ ...c, characterName: c.characterName ?? c.character_name ?? '', replacesMemoryId: c.replacesMemoryId ?? c.replaces_memory_id ?? null, sourceChapterId: c.sourceChapterId ?? activeChapterId })))
      setStoryMemories((cur) => [...res.created, ...res.updated, ...cur.filter((i) => !res.updated.some((u) => u.id === i.id))])
      setToast(`已确认 ${res.created.length + res.updated.length} 条作品记忆`)
      return true
    } catch (e) { setToast(e.message || '确认作品记忆失败'); return false }
  }

  async function createHistorySnapshot(content, options = {}) {
    if (!currentProject?.id || activeChapterId == null || typeof content !== 'string') return null
    const request = api.createChapterHistory(currentProject.id, activeChapterId, content)
    if (options.awaitSave) return request
    void request.catch(() => undefined)
    return null
  }

  async function reviewChapter(title = '未命名章节') {
    if (!draft.trim()) { setToast('先写一点正文，再开始章节审查'); return }
    setReviewLoading(true); setToast('正在审查章节，请稍候')
    try {
      const res = await api.runStoryAgent({ message: `使用 story-review 审查章节《${title}》`, skill: 'story-review', payload: { title, genre: currentProject?.genre || '网络小说', platform: reviewPlatform, mode: 'full', content: draft } })
      const report = normalizeReviewReport(res, { requestedMode: 'full', rubric: reviewPlatform })
      setReviewReport(report); setReviewOpen(true)
      setToast(`Skill 审稿完成 · ${report.verdict}${report.score == null ? '' : ` · ${report.score} 分`}`)
    } catch (error) { setToast(error.message) } finally { setReviewLoading(false) }
  }

  function applySkillOutput(content, mode, meta = {}) {
    const output = String(content || '').trim()
    if (!output || activeSection !== 'editor' || !currentProject?.id || activeChapterId == null) { setToast('当前没有可写入的章节'); return }
    const sStart = Number(runnerContext?.selectionStart)
    const sEnd = Number(runnerContext?.selectionEnd)
    const hasSelection = runnerContext?.selectedText && Number.isFinite(sStart) && Number.isFinite(sEnd) && sEnd > sStart
    const matches = hasSelection ? draft.slice(sStart, sEnd) === runnerContext.selectedText : draft === (runnerContext?.sourceText ?? draft)
    if (String(runnerContext?.chapterId ?? '') !== String(activeChapterId) || !matches) { setToast('正文已发生变化，这份 AI 建议已过期'); return }
    setEditorApplyRequest({ id: `${Date.now()}-${Math.random()}`, content: output, mode, context: runnerContext, meta })
    setRunnerOpen(false)
  }

  async function runSkill(skill, message, payload = {}) {
    if (skillSubmissionRef.current) return skillSubmissionRef.current
    const idempotencyKey = `${skill}:${payload.project_id || ''}:${payload.chapter_id || ''}:${Date.now()}`
    const request = (async () => {
      setRunnerLoading(true); setRunnerResult(null); setToast(`已提交 ${SKILL_META[skill]?.label || skill} 任务`)
      try {
        const created = await api.createAiTask({ message, skill, payload, idempotencyKey })
        let task = created.task
        for (let attempt = 0; attempt < 240 && ['queued', 'running'].includes(task.status); attempt += 1) {
          await new Promise((resolve) => window.setTimeout(resolve, 700))
          task = (await api.getAiTask(task.id)).task
        }
        if (task.status === 'completed' && task.result) {
          setRunnerResult({ ...task.result, taskId: task.id })
          setToast(`${SKILL_META[skill]?.label || skill} 执行完成`)
        } else {
          setRunnerResult({ status: 'failed', result: { message: task.error || task.statusMessage || 'AI 任务未完成' }, selected_skill: skill, route: 'task' })
          setToast(task.error || 'AI 任务执行失败')
        }
      } catch (error) {
        setRunnerResult({ status: 'failed', result: { message: error.message }, selected_skill: skill, route: 'error' })
        setToast(error.message)
      } finally { setRunnerLoading(false) }
    })()
    skillSubmissionRef.current = request
    try { return await request } finally { skillSubmissionRef.current = null }
  }

  async function deslopChapter() {
    if (!draft.trim()) { setToast('先写一点正文，再去 AI 味'); return }
    setDeslopLoading(true); setToast('正在去 AI 味，请稍候')
    try {
      const res = await api.runStoryAgent({ message: '对以下正文去 AI 味', skill: 'story-deslop', payload: { content: draft } })
      setRunnerSkill('story-deslop'); setRunnerCommand('对以下正文去 AI 味')
      setRunnerContext({ chapterId: activeChapterId, chapterTitle: activeChapter?.title || '当前章节', selectionStart: draft.length, selectionEnd: draft.length, selectedText: '' })
      setRunnerResult(res); setRunnerOpen(true)
      setToast(`去 AI 味完成 · ${res.status}`)
    } catch (error) { setToast(error.message) } finally { setDeslopLoading(false) }
  }

  async function selectSection(id) {
    if (activeSection === 'editor' && id !== 'editor' && hasUnsavedDraft) {
      try { await saveDraft({ silent: true }) } catch { return }
    }
    setActiveSection(id)
  }

  async function submitAuth(credentials) {
    setAuthError('')
    try {
      if (authMode === 'forgot') return await api.requestPasswordReset(credentials.email)
      if (authMode === 'reset') {
        const res = await api.resetPassword(passwordResetToken, credentials.password)
        setPasswordResetToken('')
        const url = new URL(window.location.href); url.searchParams.delete('reset_token')
        window.history.replaceState({}, '', `${url.pathname}${url.search}${url.hash}`)
        setAuthMode('login')
        return res
      }
      const res = authMode === 'register' ? await api.register(credentials) : await api.login(credentials)
      setUser(res.user); setActiveSection('editor')
      return res
    } catch (error) { setAuthError(error.message); return null }
  }

  async function switchWorkspace() {
    if (hasUnsavedDraft) { try { await saveDraft({ silent: true }) } catch { return } }
    if (workspaceInfo) setPreviousWorkspace(workspaceInfo)
    setWorkspaceError('')
    const listing = await api.getWorkspace().catch(() => null)
    setRecentWorkspaces(listing?.recent || [])
    setWorkspaceInfo(null)
  }

  async function closeWorkspace() {
    if (hasUnsavedDraft) { try { await saveDraft({ silent: true }) } catch { return } }
    await api.closeWorkspace().catch(() => undefined)
    setPreviousWorkspace(null); setWorkspaceError('')
    const listing = await api.getWorkspace().catch(() => null)
    setRecentWorkspaces(listing?.recent || [])
    setWorkspaceInfo(null)
  }

  function cancelWorkspaceSwitch() {
    if (!previousWorkspace) return
    setWorkspaceError(''); setWorkspaceInfo(previousWorkspace); setPreviousWorkspace(null)
  }

  async function removeRecentWorkspace(targetPath) {
    try { const res = await api.removeRecentWorkspace(targetPath); setRecentWorkspaces(res?.recent || []) } catch (error) { setWorkspaceError(error.message || '移除失败') }
  }

  async function revealWorkspace(customPath = '') {
    const target = String(customPath || '').trim() || workspaceInfo?.root || previousWorkspace?.root
    if (!target) return
    try { const ok = await revealWorkspaceInFileManager(target); if (!ok) setToast(`当前工作区路径：${target}`) } catch (e) { setToast(e.message || '无法打开文件管理器') }
  }

  async function saveActiveEditorOrDraft(options = {}) {
    if (typeof editorSaveOverrideRef.current === 'function') return editorSaveOverrideRef.current(options)
    return saveDraft(options)
  }

  async function openWorkspaceFolder(input) {
    if (hasUnsavedDraft) { try { await saveDraft({ silent: true }) } catch { return } }
    setWorkspaceBusy(true); setWorkspaceError('')
    try {
      const res = await api.openWorkspace(input)
      setPreviousWorkspace(null); setWorkspaceInfo(res.workspace)
      const listing = await api.getWorkspace().catch(() => null)
      if (listing?.recent) setRecentWorkspaces(listing.recent)
      window.location.reload()
    } catch (error) { setWorkspaceError(error.message || '无法打开该文件夹') } finally { setWorkspaceBusy(false) }
  }

  async function pickAndOpenWorkspace({ create = false } = {}) {
    if (desktopDialogOpenRef.current || workspaceBusy) return
    if (!isDesktopShell()) { await switchWorkspace(); return }
    desktopDialogOpenRef.current = true
    try {
      const selected = await pickWorkspaceFolder({ title: create ? '选择新建作品所在文件夹' : '选择作品工作区', buttonLabel: create ? '新建并打开' : '打开' })
      if (selected) await openWorkspaceFolder({ path: selected, create })
    } finally { desktopDialogOpenRef.current = false }
  }

  function handleToggleChapterRail() {
    if (readingMode) { setReadingMode(false); setChapterRailOpen(true); return }
    setChapterRailOpen((open) => !open)
  }

  function handleToggleAssistant() {
    if (readingMode) { setReadingMode(false); setAssistantOpen(true); return }
    setAssistantOpen((open) => !open)
  }

  function handleToggleReadingMode() { setReadingMode((mode) => !mode) }

  async function handleToggleDesktopMaximize() {
    const next = await toggleMaximizeDesktopWindow()
    if (typeof next === 'boolean') setWindowMaximized(next)
  }

  desktopHandlersRef.current = {
    pickAndOpen: pickAndOpenWorkspace,
    switchWorkspace,
    closeWorkspace,
    saveDraft: saveActiveEditorOrDraft,
    revealWorkspace: () => revealWorkspace(),
    openWorkspaceFolder,
    toggleChapterRail: handleToggleChapterRail,
    hasWorkspace: Boolean(workspaceInfo),
  }

  async function exportCurrentBook() {
    if (!currentProject?.id || !chapters.length || exportingBook) return
    setExportingBook(true); setToast('正在整理全书正文')
    try {
      if (hasUnsavedDraft) await saveDraft({ silent: true })
      const drafts = await Promise.all(chapters.map((c) => api.getChapterDraft(currentProject.id, c.id)))
      const content = chapters.map((c, i) => `${c.title}\n\n${drafts[i]?.content || ''}`.trimEnd()).join('\n\n\n')
      const result = await saveTextDocument({ fileName: `${currentProject.title || '未命名作品'} - 全书.txt`, content })
      if (result.saved) setToast(`已导出全书 · ${chapters.length} 章`)
    } catch (error) { setToast(error.message || '全书导出失败') } finally { setExportingBook(false) }
  }

  function dispatchEditorCommand(command) {
    if (activeSection !== 'editor') void selectSection('editor')
    setPendingEditorCommand({ ...command, id: `${Date.now()}-${Math.random()}` })
  }

  async function handleCommandPaletteAction(commandId) {
    if (commandId === 'new-chapter') { if (activeSection !== 'editor') await selectSection('editor'); await createChapter() }
    else if (commandId === 'new-file') dispatchEditorCommand({ type: 'new-file' })
    else if (commandId === 'toggle-chapter-rail') { if (activeSection !== 'editor') await selectSection('editor'); handleToggleChapterRail() }
    else if (commandId === 'toggle-assistant') { if (activeSection !== 'editor') await selectSection('editor'); handleToggleAssistant() }
    else if (commandId === 'toggle-reading-mode') { if (activeSection !== 'editor') await selectSection('editor'); handleToggleReadingMode() }
    else if (commandId === 'toggle-theme') toggleTheme()
    else if (commandId === 'toggle-indent') { updateWritingAids((c) => ({ paragraphIndent: !c.paragraphIndent })); setToast(writingAids.paragraphIndent ? '已关闭段首缩进' : '已开启段首缩进 2 字') }
    else if (commandId === 'toggle-paper') { const next = writingAids.paperTone === 'warm' ? 'clean' : 'warm'; updateWritingAids({ paperTone: next }); setToast(next === 'warm' ? '已切换为暖纸护眼模式' : '已切换为洁净白纸模式') }
    else if (commandId === 'nav-editor') await selectSection('editor')
    else if (commandId === 'nav-works') await selectSection('works')
    else if (commandId === 'nav-relations') await selectSection('relations')
    else if (commandId === 'nav-library') await selectSection('library')
    else if (commandId === 'nav-stats') await selectSection('stats')
    else if (commandId === 'export-book') await exportCurrentBook()
    else if (commandId === 'reveal-workspace') await revealWorkspace()
    else if (commandId === 'switch-workspace') await switchWorkspace()
    else if (commandId === 'open-settings') setSettingsCategory('appearance')
  }

  const desktopShell = isDesktopShell()
  const hasActiveWorkspaceSession = Boolean(workspaceInfo && user && !workspaceLoading && !authLoading)
  const showEditorControls = Boolean(hasActiveWorkspaceSession && activeSection === 'editor' && currentProject)

  const commandPaletteCommands = useMemo(() => {
    const items = [
      { id: 'new-chapter', title: '新建章节', subtitle: '在当前作品末尾创建新章节', keywords: 'chapter add xinjian', icon: 'plus' },
      { id: 'new-file', title: '新建本地文件', subtitle: '在工作区的大纲/设定/角色目录下创建 Markdown', keywords: 'file markdown md', icon: 'file-plus' },
      { id: 'toggle-chapter-rail', title: chapterRailOpen && !readingMode ? '收起章节与资料栏' : '展开章节与资料栏', subtitle: '切换编辑器左侧目录与文件面板', shortcut: formatShortcut('b'), keywords: 'panel sidebar chapter rail', icon: 'panel-left', active: chapterRailOpen && !readingMode },
      { id: 'toggle-assistant', title: assistantOpen && !readingMode ? `收起${ASSISTANT_NAME} AI 助手` : `展开${ASSISTANT_NAME} AI 助手`, subtitle: '切换右侧 AI 协作面板', keywords: 'ai assistant yeyu panel', icon: 'panel-right', active: assistantOpen && !readingMode },
      { id: 'toggle-reading-mode', title: readingMode ? '退出专注写作模式' : '进入专注写作模式', subtitle: '隐藏双侧栏，全屏沉浸写作', keywords: 'zen focus reading mode', icon: 'focus', active: readingMode },
      { id: 'toggle-paper', title: writingAids.paperTone === 'warm' ? '切换为洁净白纸' : '切换为暖纸护眼模式', subtitle: '温和纸面底色，减轻长时间写作眼疲劳', keywords: 'paper warm eye sepia', icon: 'type', active: writingAids.paperTone === 'warm' },
      { id: 'toggle-indent', title: writingAids.paragraphIndent ? '关闭段落首行缩进' : '开启段落首行缩进 2 字', subtitle: '仅调整写作区显示，不修改磁盘文件', keywords: 'indent paragraph', icon: 'type', active: writingAids.paragraphIndent },
      { id: 'toggle-theme', title: theme === 'dark' ? '切换浅色纸墨' : '切换深色夜灯', subtitle: '在浅色纸墨与深色夜灯之间切换', keywords: 'dark light theme night', icon: 'theme' },
      { id: 'nav-works', title: '作品信息与章节总览', subtitle: '查看与编辑本书元信息（yemu.json）与全书目录', keywords: 'book info overview works meta', icon: 'book' },
      { id: 'nav-relations', title: '人物关系图', subtitle: '查看角色网络与阵营关系', keywords: 'graph relationship characters', icon: 'network' },
      { id: 'nav-library', title: '素材与灵感库', subtitle: '浏览人物卡、设定与灵感笔记', keywords: 'library ideas notes', icon: 'library' },
      { id: 'nav-stats', title: '写作统计', subtitle: '查看全年写作日历、字数趋势与连更记录', keywords: 'stats analytics words', icon: 'stats' },
      { id: 'export-book', title: '导出全书为 TXT', subtitle: '将全部章节合并导出到本地文本文件', keywords: 'export txt download', icon: 'download' },
      { id: 'open-settings', title: '打开外观与模型设置', subtitle: '配置 API Key、模型连接与编辑器排版', shortcut: formatShortcut(','), keywords: 'settings model api key', icon: 'settings' },
      { id: 'switch-workspace', title: '切换或新建作品工作区', subtitle: '打开其他本地小说文件夹', shortcut: formatShortcut('o'), keywords: 'workspace folder switch open', icon: 'folder' },
    ]
    if (desktopShell && workspaceInfo?.root) {
      items.splice(items.length - 1, 0, { id: 'reveal-workspace', title: '在文件管理器中打开工作区', subtitle: workspaceInfo.root, keywords: 'explorer finder reveal folder disk', icon: 'folder-tree' })
    }
    return items
  }, [assistantOpen, chapterRailOpen, desktopShell, readingMode, theme, workspaceInfo?.root, writingAids.paperTone, writingAids.paragraphIndent])

  const renderFrame = (content) => (
    <div className={`studio-frame ${desktopShell ? 'is-desktop' : ''} ${windowMaximized ? 'is-maximized' : ''}`}>
      <Titlebar
        title={workspaceInfo ? (currentProject?.title || workspaceInfo?.meta?.title || '叙事工坊') : '叙事工坊'}
        workspaceRoot={workspaceInfo?.root || ''}
        hasWorkspace={hasActiveWorkspaceSession}
        activeSection={activeSection}
        onSelectSection={(id) => void selectSection(id)}
        maximized={windowMaximized}
        showEditorControls={showEditorControls}
        chapterRailOpen={chapterRailOpen}
        assistantOpen={assistantOpen}
        readingMode={readingMode}
        theme={theme}
        saveState={editorSaveState}
        onOpenWorkspace={() => pickAndOpenWorkspace({ create: false })}
        onNewWorkspace={() => pickAndOpenWorkspace({ create: true })}
        onSwitchWorkspace={switchWorkspace}
        onRevealWorkspace={() => revealWorkspace()}
        onCloseWorkspace={closeWorkspace}
        onSaveDraft={() => saveActiveEditorOrDraft()}
        onToggleChapterRail={handleToggleChapterRail}
        onToggleReadingMode={handleToggleReadingMode}
        onToggleAssistant={handleToggleAssistant}
        onToggleTheme={toggleTheme}
        onOpenSearch={() => setSearchOpen((open) => !open)}
        onOpenSettings={() => setSettingsCategory('appearance')}
        onToggleMaximize={handleToggleDesktopMaximize}
      />
      <div className="studio-frame-body">{content}</div>
    </div>
  )

  if (workspaceLoading || authLoading) {
    return renderFrame(
      <div className="auth-loading">
        <div className="brand-mark"><span>叙</span></div>
        <LoaderCircle size={20} className="spin" />
        <span>正在恢复创作空间</span>
      </div>,
    )
  }

  if (!workspaceInfo) {
    return renderFrame(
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
    return renderFrame(
      <AuthScreen mode={authMode} error={authError} onModeChange={(m) => { setAuthMode(m); setAuthError('') }} onSubmit={submitAuth} />,
    )
  }

  return renderFrame(
    <>
      {activeSection === 'editor' && currentProject && (
        <EditorWorkspace
          project={currentProject}
          projects={projects}
          workspaceRoot={workspaceInfo?.root || ''}
          workspaceRevision={workspaceRevision}
          skills={skillCatalog}
          chapters={chapters}
          activeChapter={activeChapter}
          ideas={ideas}
          onDeleteIdea={deleteIdea}
          foreshadows={foreshadows}
          storyMemories={storyMemories.filter((m) => m.projectId === currentProject.id)}
          onUpdateStoryMemory={updateStoryMemory}
          onDeleteStoryMemory={deleteStoryMemory}
          onConfirmStoryMemories={confirmStoryMemories}
          onCreateForeshadow={createForeshadow}
          onUpdateForeshadow={updateForeshadow}
          onDeleteForeshadow={deleteForeshadow}
          draft={draft}
          onDraftChange={updateDraft}
          draftStatus={draftStatus}
          draftLoading={draftLoading}
          wordCount={wordCount}
          historySnapshots={historySnapshots}
          historyLoading={historyLoading}
          onCreateHistory={createHistorySnapshot}
          lastAiRestore={lastAiRestore}
          onAiApplied={(snapshot) => setLastAiRestore(snapshot)}
          onAiRestored={() => setLastAiRestore(null)}
          onArtifactsApplied={refreshGeneratedArtifacts}
          onNotify={setToast}
          onSave={saveDraft}
          onRegisterSaveHandler={(handler) => { editorSaveOverrideRef.current = handler }}
          onSaveStateChange={setEditorSaveState}
          onEditProject={() => setEditProjectTarget(currentProject)}
          onRevealPath={revealWorkspace}
          onSwitchWorkspace={switchWorkspace}
          theme={theme}
          onToggleTheme={toggleTheme}
          onReview={reviewChapter}
          reviewLoading={reviewLoading}
          reviewPlatform={reviewPlatform}
          onPlatformChange={setReviewPlatform}
          onDeslop={deslopChapter}
          deslopLoading={deslopLoading}
          onNewChapter={createChapter}
          onSplitChapter={splitChapter}
          onSelectChapter={selectChapter}
          onRenameChapter={renameChapter}
          onUpdateChapterState={updateChapterState}
          onDeleteChapter={deleteChapter}
          onOpenProject={openProject}
          onOpenSettings={(section = 'model') => setSettingsCategory(section)}
          preferences={editorPreferences}
          onPreferencesChange={updateEditorPreferences}
          writingAids={writingAids}
          onWritingAidsChange={updateWritingAids}
          chapterRailOpen={chapterRailOpen}
          assistantOpen={assistantOpen}
          onAssistantOpenChange={setAssistantOpen}
          readingMode={readingMode}
          pendingCommand={pendingEditorCommand}
          onPendingCommandHandled={() => setPendingEditorCommand(null)}
          onExportBook={exportCurrentBook}
          exportingBook={exportingBook}
          applyRequest={editorApplyRequest}
          onApplyRequestHandled={() => setEditorApplyRequest(null)}
        />
      )}

      {activeSection === 'editor' && !currentProject && (
        <div className="studio-scroll-page">
          <div className="inner-page">
            <div className="empty-state">
              <div className="empty-state-icon"><BookOpen size={28} /></div>
              <h2>还没有作品</h2>
              <p>新建或导入作品后，工作台会直接显示正文和助手。</p>
              <div className="empty-state-actions">
                <button type="button" className="primary-button" onClick={() => setShowNew(true)}><BookPlus size={16} />新建作品</button>
                <button type="button" className="secondary-button" onClick={() => setImportProjectOpen(true)}><Download size={16} />导入文稿</button>
              </div>
            </div>
          </div>
        </div>
      )}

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
        <Works projects={projects} onOpen={openProject} onNew={() => setShowNew(true)} onEdit={setEditProjectTarget} onDelete={deleteProject} onImport={() => setImportProjectOpen(true)} />
      ))}

      {activeSection === 'relations' && <RelationshipGraphPage projects={projects} onNotify={setToast} onCreateProject={() => setShowNew(true)} />}
      {activeSection === 'library' && <LibraryView ideas={ideas} onCreate={createIdea} onEditIdea={editIdea} onDeleteIdea={deleteIdea} projects={projects} />}
      {activeSection === 'stats' && <WritingStats stats={dashboard} projects={projects} />}

      <nav className="mobile-nav" aria-label="移动导航">
        {PRIMARY_NAV_ITEMS.map(({ id, label, icon: Icon }) => (
          <button type="button" key={id} className={activeSection === id ? 'active' : ''} onClick={() => void selectSection(id)}>
            <Icon size={18} />
            <span>{label}</span>
          </button>
        ))}
      </nav>

      {showNew && <NewProjectModal onClose={() => setShowNew(false)} onCreate={createProject} />}
      {importProjectOpen && <ImportProjectModal loading={importProjectLoading} onClose={() => !importProjectLoading && setImportProjectOpen(false)} onImport={importProject} />}
      {reviewOpen && reviewReport && <ReviewReport report={reviewReport} onClose={() => setReviewOpen(false)} />}
      {runnerOpen && runnerSkill && (
        <SkillRunnerModal
          skill={runnerSkill}
          skills={skillCatalog}
          loading={runnerLoading}
          result={runnerResult}
          onClose={() => setRunnerOpen(false)}
          onRun={runSkill}
          draft={draft}
          initialMessage={runnerCommand}
          context={runnerContext}
          canApplyToDraft={activeSection === 'editor' && Boolean(currentProject?.id && activeChapterId != null)}
          onApplyOutput={applySkillOutput}
          smartCreateMode={runnerContext?.purpose === 'smart-create'}
          onUseSmartResult={(result) => {
            const proposal = parseSmartProposal(result)
            if (!proposal) { setToast('AI 结果缺少书名、题材、主线或章节大纲，请重新生成'); return }
            setSmartProposal(proposal); setRunnerOpen(false)
          }}
        />
      )}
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
          onNotify={setToast}
        />
      )}
      {searchOpen && (
        <CommandPalette
          workspaceRoot={workspaceInfo?.root || ''}
          commands={commandPaletteCommands}
          chapters={chapters}
          ideas={ideas}
          onClose={() => setSearchOpen(false)}
          onRunCommand={(commandId) => void handleCommandPaletteAction(commandId)}
          onSelectChapter={selectChapter}
          onOpenWorkspaceFile={(file) => file?.path && dispatchEditorCommand({ type: 'open-file', path: file.path, name: file.name })}
          onNavigate={(id) => void selectSection(id)}
        />
      )}
      {editProjectTarget && (
        <EditProjectModal
          project={editProjectTarget}
          onClose={() => setEditProjectTarget(null)}
          onSave={(updates) => { void editProject(editProjectTarget, updates); setEditProjectTarget(null) }}
        />
      )}
      {toast && (
        <div className={`toast ${toastKind(toast)}`} role="status" aria-live="polite">
          {toastKind(toast) === 'loading' ? <LoaderCircle size={15} className="spin" /> : toastKind(toast) === 'error' ? <Info size={15} /> : <Check size={15} />}
          <span>{toast}</span>
        </div>
      )}
      {desktopDragging && <DesktopDropOverlay />}
    </>,
  )
}

export default App
