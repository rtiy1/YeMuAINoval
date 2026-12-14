import { useEffect, useMemo, useRef, useState } from 'react'
import {
  Bot,
  BrainCircuit,
  Check,
  ChevronDown,
  Copy,
  Eye,
  EyeOff,
  FolderOpen,
  FolderTree,
  History,
  Info,
  LoaderCircle,
  LockKeyhole,
  Moon,
  Plus,
  Settings2,
  Sparkles,
  Sun,
  Trash2,
  X,
  Zap,
} from 'lucide-react'
import { api } from '../api'
import {
  CHAPTER_TARGET_WORD_OPTIONS,
  DEFAULT_EDITOR_PREFERENCES,
  EDITOR_FONT_SIZES,
  EDITOR_LINE_HEIGHTS,
  formatShortcut,
  isDesktopShell,
  isMacPlatform,
} from '../platform.mjs'
import {
  COMPACTION_STRATEGY_PRESETS,
  CONTEXT_WINDOW_PRESETS,
  DEFAULT_COMPACTION_RESERVE_TOKENS,
  DEFAULT_CONTEXT_WINDOW,
  MODEL_VENDOR_OPTIONS,
  SETTINGS_SECTIONS,
  TEMPERATURE_PRESETS,
  THINKING_BUDGET_LEVELS,
  TUI_COMPACTION_DEFAULTS,
  compactTokenCount,
  detectCompactionPresetId,
  formatChineseCharEstimate,
  freshModelProfile,
  reasoningOptionsForCapabilities,
  resolveWebCompactionThreshold,
  settingsFormValue,
} from './shared.mjs'

function AppleSwitch({ checked, onChange, label, id }) {
  return (
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      className={`apple-switch ${checked ? 'checked' : ''}`}
      onClick={() => onChange(!checked)}
    >
      <span className="apple-switch-thumb" aria-hidden="true" />
    </button>
  )
}

function ReasoningEffortSelect({
  value,
  options,
  open,
  onOpenChange,
  onChange,
  containerRef,
}) {
  const activeOption = options.find((option) => option.value === value) || options[0]
  const activeIndex = Math.max(0, options.findIndex((option) => option.value === activeOption?.value))

  function handleTriggerKeyDown(event) {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      if (!open) {
        onOpenChange(true)
        return
      }
      const delta = event.key === 'ArrowDown' ? 1 : -1
      const next = options[(activeIndex + delta + options.length) % options.length]
      if (next) onChange(next.value)
    } else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      onOpenChange(!open)
    } else if (event.key === 'Home' && open) {
      event.preventDefault()
      if (options[0]) onChange(options[0].value)
    } else if (event.key === 'End' && open) {
      event.preventDefault()
      if (options.at(-1)) onChange(options.at(-1).value)
    }
  }

  return (
    <div className="apple-select-wrap" ref={containerRef}>
      <button
        type="button"
        className={`apple-select-trigger ${open ? 'open' : ''}`}
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label="思考强度"
        onClick={() => onOpenChange(!open)}
        onKeyDown={handleTriggerKeyDown}
      >
        <span className="apple-select-icon" aria-hidden="true">
          <BrainCircuit size={16} />
        </span>
        <span className="apple-select-value">
          <span className="apple-select-title-row">
            <strong>{activeOption?.label || 'Auto'}</strong>
            {activeOption?.value === '' && <span className="apple-select-inline-sub">模型默认</span>}
            {activeOption?.badge && <span className="apple-select-badge">{activeOption.badge}</span>}
          </span>
          <small>{activeOption?.description || ''}</small>
        </span>
        <ChevronDown size={15} className="apple-select-chevron" aria-hidden="true" />
      </button>

      {open && (
        <div className="apple-select-popover" role="listbox" aria-label="选择思考强度">
          {options.map((option) => {
            const selected = option.value === activeOption?.value
            return (
              <button
                type="button"
                role="option"
                key={option.value || 'auto'}
                aria-selected={selected}
                className={`apple-select-option ${selected ? 'selected' : ''}`}
                onClick={() => {
                  onChange(option.value)
                  onOpenChange(false)
                }}
              >
                <span className="apple-select-option-copy">
                  <span className="apple-select-title-row">
                    <strong>{option.label}</strong>
                    {option.value === '' && <span className="apple-select-inline-sub">模型默认</span>}
                    {option.badge && <span className="apple-select-badge">{option.badge}</span>}
                  </span>
                  <small>{option.description}</small>
                </span>
                {selected && <Check size={15} className="apple-select-check" aria-hidden="true" />}
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}

function AppearanceSettingsPane({ preferences, preferencesSaved, onPreferencesChange }) {
  const themes = [
    { value: 'system', label: '跟随系统', note: '随系统明暗自动切换', swatch: 'system', icon: Settings2 },
    { value: 'light', label: '浅色纸墨', note: '宣纸微暖 · 松烟墨字', swatch: 'light', icon: Sun },
    { value: 'dark', label: '深色夜灯', note: '温炭夜读 · 柔和护眼', swatch: 'dark', icon: Moon },
  ]
  const defaultWidths = DEFAULT_EDITOR_PREFERENCES.panelWidths
  const widthsAreDefault = preferences.panelWidths.chapter === defaultWidths.chapter
    && preferences.panelWidths.assistant === defaultWidths.assistant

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
            <h3>字号与纸面排版</h3>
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

        {onWritingAidsChange && (
          <div className="settings-switch-list">
            <div className="settings-switch-row">
              <div>
                <strong>暖纸护眼</strong>
                <small>开启温和微暖的宣纸底色，减轻长时间写作眼疲劳</small>
              </div>
              <AppleSwitch
                id="switch-warm-paper"
                label="暖纸护眼"
                checked={aids.paperTone === 'warm'}
                onChange={(checked) => onWritingAidsChange({ paperTone: checked ? 'warm' : 'clean' })}
              />
            </div>
            <div className="settings-switch-row">
              <div>
                <strong>首行缩进 2 字</strong>
                <small>传统中文书稿排式，仅影响界面显示，不改动磁盘纯文本</small>
              </div>
              <AppleSwitch
                id="switch-paragraph-indent"
                label="首行缩进 2 字"
                checked={Boolean(aids.paragraphIndent)}
                onChange={(checked) => onWritingAidsChange({ paragraphIndent: checked })}
              />
            </div>
          </div>
        )}
      </section>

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
          <span className="settings-preview-chapter">第 2 章 · 三号仓库的暗门</span>
          <p
            className={aids.paragraphIndent ? 'indent-paragraphs' : undefined}
            style={{ fontSize: `${preferences.fontSize}px`, lineHeight: preferences.lineHeight }}
          >
            {'雨水沿着生锈的铁皮檐槽滴落，在昏暗的巷尾砸出沉闷的声响。林默压低帽檐，指尖摩挲着粗糙的红砖墙，直到触及那一处隐蔽的黄铜转扣。\n门缝里透出一缕微弱的松脂香气，混合着旧纸张陈腐的味道。'}
          </p>
        </div>
      </section>

      {onWritingAidsChange && (
        <section className="settings-section">
          <div className="settings-section-heading">
            <div>
              <h3>单章目标字数</h3>
              <p>编辑器底部会以细进度条温和提示当前章节的完成度。</p>
            </div>
          </div>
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
        </section>
      )}
    </div>
  )
}

function WorkspaceShortcutsPane({ workspaceRoot = '', projectTitle = '', onRevealWorkspace, onSwitchWorkspace }) {
  const desktop = isDesktopShell()
  const shortcuts = [
    { label: '打开命令面板 / 全局搜索', keys: formatShortcut('k') },
    { label: '打开偏好与模型设置', keys: formatShortcut(',') },
    { label: '保存当前章节或本地文件', keys: formatShortcut('s') },
    { label: '折叠 / 展开左侧章节与资料栏', keys: formatShortcut('b') },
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

export function SettingsModal({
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
  const [reasoningPickerOpen, setReasoningPickerOpen] = useState(false)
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
  const reasoningPickerRef = useRef(null)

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
      if (reasoningPickerOpen) {
        event.stopPropagation()
        setReasoningPickerOpen(false)
      } else if (modelPickerOpen) {
        event.stopPropagation()
        setModelPickerOpen(false)
      } else {
        onClose()
      }
    }
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [modelPickerOpen, reasoningPickerOpen, onClose])

  useEffect(() => {
    if (!modelPickerOpen) return undefined
    function handleOutside(event) {
      if (!modelPickerRef.current?.contains(event.target)) setModelPickerOpen(false)
    }
    document.addEventListener('mousedown', handleOutside)
    return () => document.removeEventListener('mousedown', handleOutside)
  }, [modelPickerOpen])

  useEffect(() => {
    if (!reasoningPickerOpen) return undefined
    function handleOutside(event) {
      if (!reasoningPickerRef.current?.contains(event.target)) setReasoningPickerOpen(false)
    }
    document.addEventListener('mousedown', handleOutside)
    return () => document.removeEventListener('mousedown', handleOutside)
  }, [reasoningPickerOpen])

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
    setForm((current) => ({
      ...current,
      modelProfiles: current.modelProfiles.map((profile) => profile.id === current.activeModelProfileId
        ? { ...profile, thinkingBudgets: { ...profile.thinkingBudgets, [level]: value } }
        : profile),
    }))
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
    setForm((current) => ({
      ...current,
      modelProfiles: current.modelProfiles.map((profile) => {
        if (profile.id !== current.activeModelProfileId) return profile
        if (option.id === 'custom') return { ...profile, vendor: 'custom' }
        return { ...profile, vendor: option.id, provider: option.provider, apiBaseUrl: option.apiBaseUrl }
      }),
    }))
    setModelList([])
    setModelPickerOpen(false)
    setModelCapabilities(null)
    setModelCapabilitiesById({})
    setConnectionStatus('idle')
  }

  function clearSelectedApiKey() {
    setForm((current) => ({
      ...current,
      modelProfiles: current.modelProfiles.map((profile) => profile.id === current.activeModelProfileId
        ? { ...profile, apiKey: '', apiKeyMask: null, clearApiKey: true }
        : profile),
    }))
    setConnectionStatus('idle')
  }

  const apiKeyPlaceholder = selectedProfile.apiKeyMask ? `已保存 ${selectedProfile.apiKeyMask}，留空保持不变` : '粘贴你的 API Key（如 sk-...）'
  const connectionCopy = {
    idle: selectedProfile.apiKeyMask || selectedProfile.apiKey ? '密钥已配置' : '尚未配置密钥',
    testing: '正在测试连接…',
    connected: `连接正常${modelList.length ? ` · ${modelList.length} 个模型` : ''}`,
    error: '连接测试失败',
  }[connectionStatus]
  const effectiveContextWindow = Number(selectedProfile.contextWindow) || Number(modelCapabilities?.contextWindow) || DEFAULT_CONTEXT_WINDOW
  const compactionThreshold = resolveWebCompactionThreshold(effectiveContextWindow, form.compaction)
  const autoCompactEnabled = form.compaction.enabled && form.compaction.strategy !== 'off'
  const activeCompactionPresetId = detectCompactionPresetId(form.compaction)
  const keepRecentTokens = Math.max(1, Number(form.compaction.keepRecentTokens) || TUI_COMPACTION_DEFAULTS.keepRecentTokens)
  const effectiveKeepRecent = Math.min(keepRecentTokens, compactionThreshold)
  const budgetRecentPct = Math.min(100, Math.max(3, (effectiveKeepRecent / Math.max(1, effectiveContextWindow)) * 100))
  const budgetTriggerPct = Math.min(100, Math.max(budgetRecentPct, (compactionThreshold / Math.max(1, effectiveContextWindow)) * 100))
  const budgetHistoryPct = Math.max(0, budgetTriggerPct - budgetRecentPct)
  const budgetReserveTokens = Math.max(0, effectiveContextWindow - compactionThreshold)
  const contextWindowSource = selectedProfile.contextWindow
    ? '手动指定'
    : selectedProfile.model && modelCapabilities?.contextWindow
      ? '目录识别'
      : '默认兜底'
  const availableReasoningOptions = reasoningOptionsForCapabilities(modelCapabilities)
  const explicitReasoning = selectedProfile.reasoningEffort && selectedProfile.reasoningEffort !== 'off'
  const currentTemp = Number(selectedProfile.temperature ?? 0.7)
  const tempRangePct = Math.min(100, Math.max(0, (currentTemp / 2) * 100))
  const tempDescriptor = currentTemp <= 0.4 ? '严谨稳定' : currentTemp <= 0.85 ? '均衡自然' : currentTemp <= 1.25 ? '生动创意' : '高度发散'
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
                                {selectedProfile.provider === 'openai' && <Check size={15} />}
                              </button>
                              <button type="button" className={selectedProfile.provider === 'anthropic' ? 'active' : ''} onClick={() => updateField('provider', 'anthropic')}>
                                <Sparkles size={17} />
                                <span><strong>Anthropic 协议</strong><small>Claude Messages 原生接口</small></span>
                                {selectedProfile.provider === 'anthropic' && <Check size={15} />}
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
                          <div className="settings-field">
                            <div className="settings-field-label-row">
                              <span>思考强度</span>
                              <span className="settings-field-meta">
                                {modelCapabilities?.reasoning === false ? '当前模型不支持' : modelCapabilities?.reasoning === true ? '模型支持可控思考' : '随模型能力自动适配'}
                              </span>
                            </div>
                            <ReasoningEffortSelect
                              value={selectedProfile.reasoningEffort}
                              options={availableReasoningOptions}
                              open={reasoningPickerOpen}
                              onOpenChange={setReasoningPickerOpen}
                              onChange={(nextValue) => updateField('reasoningEffort', nextValue)}
                              containerRef={reasoningPickerRef}
                            />
                            <small>{modelCapabilities?.reasoning === false ? '当前模型不支持可控思考，保持 Auto 或 Off 即可。' : '仅展示当前模型支持的思考档位；档位越高，深度推演耗时越长。'}</small>
                          </div>

                          <div className="settings-field settings-temp-field">
                            <div className="settings-field-label-row">
                              <span>采样温度</span>
                              <span className="settings-temp-pill">
                                <strong className="settings-temp-value">{currentTemp.toFixed(1)}</strong>
                                <span>{tempDescriptor}</span>
                              </span>
                            </div>
                            <div className="settings-temp-presets" role="group" aria-label="采样温度快捷档位">
                              {TEMPERATURE_PRESETS.map((preset) => {
                                const isCurrent = Math.abs(currentTemp - preset.value) < 0.05
                                return (
                                  <button
                                    type="button"
                                    key={preset.value}
                                    className={`settings-temp-preset ${isCurrent ? 'active' : ''}`}
                                    disabled={explicitReasoning}
                                    onClick={() => updateField('temperature', preset.value)}
                                  >
                                    <strong>{preset.label}</strong>
                                    <small>{preset.value.toFixed(1)}</small>
                                  </button>
                                )
                              })}
                            </div>
                            <input
                              type="range"
                              min="0"
                              max="2"
                              step="0.1"
                              value={currentTemp}
                              onChange={(e) => updateField('temperature', Number(e.target.value))}
                              className="apple-range-slider"
                              style={{ '--range-pct': `${tempRangePct}%` }}
                              disabled={explicitReasoning}
                              aria-label="采样温度滑块"
                            />
                            <div className="settings-range-labels">
                              <span>0.0 严谨稳定</span>
                              <span>1.0 生动自然</span>
                              <span>2.0 发散创意</span>
                            </div>
                            <small>{explicitReasoning ? '已启用显式思考强度，推理模型会自动忽略采样温度。' : '写小说推荐 0.7 – 1.0，审稿或大纲整理推荐 0.3 – 0.6。'}</small>
                          </div>
                        </div>
                      </section>

                      <section className="settings-section settings-context-section">
                        <div className="settings-section-heading">
                          <div>
                            <h3>上下文窗口与自动压缩</h3>
                            <p>现代主力模型普遍支持 1M 窗口；在甜点区触发滚动摘要可兼顾文风连贯、响应速度与 Token 成本。</p>
                          </div>
                          <span className={`settings-threshold-pill ${autoCompactEnabled ? 'active' : ''}`}>
                            {autoCompactEnabled ? `约 ${compactTokenCount(compactionThreshold)} 触发` : '手动 /compact'}
                          </span>
                        </div>

                        <div className="context-switch-row">
                          <div className="context-switch-copy">
                            <strong>长对话自动压缩</strong>
                            <small>接近阈值时自动将较早对话整理为滚动摘要；磁盘中的章节与设定文件不会被改动。</small>
                          </div>
                          <AppleSwitch
                            id="compaction-auto-switch"
                            checked={autoCompactEnabled}
                            label="长对话自动压缩"
                            onChange={(checked) => setForm((current) => ({
                              ...current,
                              compaction: {
                                ...current.compaction,
                                enabled: checked,
                                strategy: checked ? 'context-full' : 'off',
                              },
                            }))}
                          />
                        </div>

                        <div className="context-window-block">
                          <div className="settings-field-label-row">
                            <span>上下文窗口档位</span>
                            <span className="settings-field-meta">
                              当前生效：{compactTokenCount(effectiveContextWindow)}（{contextWindowSource}）
                            </span>
                          </div>
                          <div className="context-window-pills" role="group" aria-label="上下文窗口档位">
                            {CONTEXT_WINDOW_PRESETS.map((preset) => {
                              const isSelected = preset.value === ''
                                ? selectedProfile.contextWindow === '' || selectedProfile.contextWindow == null
                                : Number(selectedProfile.contextWindow) === preset.value
                              return (
                                <button
                                  type="button"
                                  key={preset.label}
                                  className={isSelected ? 'active' : ''}
                                  aria-pressed={isSelected}
                                  onClick={() => updateField('contextWindow', preset.value)}
                                >
                                  {preset.label}
                                </button>
                              )
                            })}
                          </div>
                        </div>

                        <div className={`context-budget-card ${autoCompactEnabled ? '' : 'is-manual'}`}>
                          <div className="context-budget-header">
                            <strong>上下文配额分布</strong>
                            <small>
                              {autoCompactEnabled
                                ? `总窗口 ${compactTokenCount(effectiveContextWindow)} · ${formatChineseCharEstimate(compactionThreshold)}对话后自动压缩`
                                : `总窗口 ${compactTokenCount(effectiveContextWindow)} · 自动压缩已关闭，仅手动 /compact 时整理`}
                            </small>
                          </div>
                          <div className="context-budget-bar" aria-hidden="true">
                            <span className="budget-seg-recent" style={{ width: `${budgetRecentPct}%` }} />
                            <span className="budget-seg-history" style={{ width: `${budgetHistoryPct}%` }} />
                            <span className="budget-seg-reserve" />
                          </div>
                          <div className="context-budget-metrics">
                            <div>
                              <span className="budget-dot recent" aria-hidden="true" />
                              <div>
                                <small>保留最近原文</small>
                                <strong>{compactTokenCount(effectiveKeepRecent)} <em>{formatChineseCharEstimate(effectiveKeepRecent)}</em></strong>
                              </div>
                            </div>
                            <div>
                              <span className="budget-dot trigger" aria-hidden="true" />
                              <div>
                                <small>自动压缩触发线</small>
                                <strong>{autoCompactEnabled ? compactTokenCount(compactionThreshold) : '手动'} <em>{autoCompactEnabled ? formatChineseCharEstimate(compactionThreshold) : '不自动触发'}</em></strong>
                              </div>
                            </div>
                            <div>
                              <span className="budget-dot reserve" aria-hidden="true" />
                              <div>
                                <small>剩余安全与输出余量</small>
                                <strong>{compactTokenCount(budgetReserveTokens)} <em>总窗 {compactTokenCount(effectiveContextWindow)}</em></strong>
                              </div>
                            </div>
                          </div>
                        </div>

                        <div className="context-presets-block">
                          <div className="settings-field-label-row">
                            <span>压缩策略预设</span>
                            {activeCompactionPresetId === 'custom' && (
                              <button
                                type="button"
                                className="settings-clear-key"
                                onClick={() => setForm((current) => ({ ...current, compaction: { ...COMPACTION_STRATEGY_PRESETS[0].patch } }))}
                              >
                                当前为自定义参数 · 恢复推荐默认
                              </button>
                            )}
                          </div>
                          <div className={`context-preset-grid ${autoCompactEnabled ? '' : 'is-dimmed'}`}>
                            {COMPACTION_STRATEGY_PRESETS.map((preset) => {
                              const selected = activeCompactionPresetId === preset.id
                              const previewThreshold = resolveWebCompactionThreshold(effectiveContextWindow, preset.patch)
                              return (
                                <button
                                  type="button"
                                  key={preset.id}
                                  className={`context-preset-card ${selected ? 'active' : ''}`}
                                  aria-pressed={selected}
                                  onClick={() => setForm((current) => ({ ...current, compaction: { ...preset.patch } }))}
                                >
                                  <div className="context-preset-head">
                                    <span className="context-preset-title">
                                      <strong>{preset.label}</strong>
                                      {preset.badge && <span className="apple-select-badge">{preset.badge}</span>}
                                    </span>
                                    {selected && <Check size={14} className="context-preset-check" aria-hidden="true" />}
                                  </div>
                                  <p>{preset.description}</p>
                                  <span className="context-preset-meta">
                                    约 {compactTokenCount(previewThreshold)} 触发 · 留 {compactTokenCount(preset.patch.keepRecentTokens)} 原文
                                  </span>
                                </button>
                              )
                            })}
                          </div>
                        </div>
                      </section>

                      <section className="settings-section settings-capability-section">
                        <div className="settings-section-heading">
                          <div>
                            <h3>当前模型能力与高级微调</h3>
                            <p>常用设置均已在上方一键集成；如需精细调参可展开下方选项。</p>
                          </div>
                        </div>
                        <div className="settings-capability-strip">
                          <span><small>生效上下文窗口</small><strong>{compactTokenCount(effectiveContextWindow)}</strong></span>
                          <span><small>最大输出上限</small><strong>{compactTokenCount(modelCapabilities?.maxTokens || 32768)}</strong></span>
                          <span><small>可控思考能力</small><strong>{modelCapabilities?.reasoning === false ? '不支持' : modelCapabilities?.reasoning === true ? '支持' : '自动识别'}</strong></span>
                        </div>
                        <details className="settings-advanced">
                          <summary>
                            <span>展开高级覆盖与精确思考预算</span>
                            <ChevronDown size={14} className="settings-advanced-chevron" aria-hidden="true" />
                          </summary>
                          <div className="settings-advanced-body">
                            <label className="settings-field">
                              <span>自定义上下文窗口（Tokens）</span>
                              <input type="number" min="100" max="2000000" step="1" value={selectedProfile.contextWindow} placeholder={modelCapabilities?.contextWindow ? `自动 · ${modelCapabilities.contextWindow}` : `自动 · ${DEFAULT_CONTEXT_WINDOW}`} onChange={(e) => updateField('contextWindow', e.target.value === '' ? '' : Number(e.target.value))} />
                              <small>留空即按模型目录识别（未知代理默认 200K）；最高支持 2,000,000。</small>
                            </label>
                            <div className="settings-advanced-grid">
                              <label className="settings-field">
                                <span>固定触发 Tokens</span>
                                <input type="number" min="-1" max="2000000" step="1" value={form.compaction.thresholdTokens} onChange={(event) => updateCompaction('thresholdTokens', Number(event.target.value))} />
                                <small>-1 表示自动计算（1M 模型自动甜点 200K）</small>
                              </label>
                              <label className="settings-field">
                                <span>触发比例 %</span>
                                <input type="number" min="-1" max="99" step="1" value={form.compaction.thresholdPercent} onChange={(event) => updateCompaction('thresholdPercent', Number(event.target.value))} />
                                <small>-1 表示自动；设为 85 可用满 85% 窗口</small>
                              </label>
                              <label className="settings-field">
                                <span>预留 Tokens</span>
                                <input type="number" min="0" max="2000000" step="1" value={form.compaction.reserveTokens ?? ''} placeholder={`自动 · ${DEFAULT_COMPACTION_RESERVE_TOKENS}`} onChange={(event) => updateCompaction('reserveTokens', event.target.value === '' ? null : Number(event.target.value))} />
                                <small>为深度思考、长章输出与工具结果预留</small>
                              </label>
                              <label className="settings-field">
                                <span>保留最近 Tokens</span>
                                <input type="number" min="1" max="2000000" step="1" value={form.compaction.keepRecentTokens} onChange={(event) => updateCompaction('keepRecentTokens', Number(event.target.value))} />
                                <small>压缩时最近原文不进入摘要（默认 48,000）</small>
                              </label>
                            </div>
                            <div className="settings-field">
                              <span>精确思考预算（Tokens）</span>
                              <div className="settings-thinking-budget-grid">
                                {THINKING_BUDGET_LEVELS.map((level) => (
                                  <label className="settings-field" key={level}>
                                    <span>{level === 'xhigh' ? 'XHigh' : `${level[0].toUpperCase()}${level.slice(1)}`}</span>
                                    <input type="number" min="0" max="128000" step="1" value={selectedProfile.thinkingBudgets[level]} onChange={(event) => updateThinkingBudget(level, Number(event.target.value))} />
                                  </label>
                                ))}
                              </div>
                              <small>仅对按 Token 计费思考预算的模型生效。</small>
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
