import { useEffect, useMemo, useState } from 'react'
import {
  AlertCircle,
  Archive,
  ArrowLeft,
  ArrowUp,
  Bot,
  BrainCircuit,
  Check,
  ChevronLeft,
  ChevronRight,
  CircleHelp,
  Command,
  FileText,
  History,
  LoaderCircle,
  Paperclip,
  Plus,
  Search,
  Send,
  Settings2,
  ShieldAlert,
  Sparkles,
  Star,
  Target,
  Type,
  X,
} from 'lucide-react'
import { AgentEditorTurn, YemuAssistantTranscript } from '../agent-editor.jsx'
import { resolveModelIcon } from '../model-icons.mjs'
import {
  ASSISTANT_NAME,
  agentThreadTime,
  compactTokenCount,
  reasoningOptionLabel,
} from './shared.mjs'

function AgentModelGlyph({ model = '' }) {
  const iconFile = resolveModelIcon(model)
  const [iconFailed, setIconFailed] = useState(false)

  useEffect(() => setIconFailed(false), [iconFile])

  return (
    <span className="agent-model-glyph" aria-hidden="true">
      {iconFile && !iconFailed
        ? <img src={`${import.meta.env.BASE_URL}model-icons/${iconFile}`} alt="" draggable="false" onError={() => setIconFailed(true)} />
        : <Bot size={12} />}
    </span>
  )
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

  return (
    <div className="agent-control-popover" role="listbox" aria-label={title} onKeyDown={moveFocus}>
      <div className="agent-control-popover-heading">
        <div><strong>{title}</strong><small>{description}</small></div>
        {loading && <LoaderCircle size={14} className="spin" />}
      </div>
      <div className="agent-control-option-list">
        {options.map((option, index) => {
          const selected = option.value === value
          return (
            <button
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
          )
        })}
        {!loading && options.length <= 1 && (
          <div className="agent-control-empty"><Bot size={15} /><span>暂未读取到其他模型，请先在设置中测试连接。</span></div>
        )}
      </div>
    </div>
  )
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

  return (
    <div className="agent-history-view">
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
          return (
            <article className={`agent-history-item ${isCurrent ? 'current' : ''}`} key={thread.id}>
              <div className="agent-history-item-main">
                {editingId === thread.id ? (
                  <form onSubmit={(event) => submitRename(event, thread)}>
                    <input autoFocus value={editingTitle} maxLength={120} onChange={(event) => setEditingTitle(event.target.value)} onBlur={() => setEditingId(null)} aria-label="会话标题" />
                  </form>
                ) : (
                  <button type="button" disabled={switchingDisabled || isCurrent} onClick={() => onOpen(thread)}>
                    <span>{thread.title || '新会话'}</span>
                    <small>{thread.latestMessage || '还没有消息'}</small>
                  </button>
                )}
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
          )
        })}
        {!loading && !visibleThreads.length && <div className="agent-history-empty"><History size={20} /><span>{query ? '没有匹配的会话' : '还没有历史会话'}</span></div>}
      </div>
    </div>
  )
}

export function AgentInspector({
  open = true,
  onSetOpen,
  project,
  chapters = [],
  displayChapter,
  wordCount = 0,
  hasSelection = false,
  agentHasApiKey = true,
  agentModel = '',
  agentModelsLoading = false,
  agentModelOptions = [],
  agentReasoningEffort = '',
  availableAgentReasoningOptions = [],
  agentSettingSaving = false,
  agentPickerOpen = null,
  setAgentPickerOpen,
  agentControlsRef,
  onToggleAgentPicker,
  onUpdateAgentSetting,
  onOpenSettings,
  assistantLoading = false,
  assistantRunning = false,
  assistantAwaitingInput = false,
  assistantElapsedMs = 0,
  assistantMessages = [],
  assistantThread = null,
  assistantActivity = null,
  latestAgentRun = null,
  latestUserMessage = '',
  goalStatusLabel = '就绪',
  assistantContextStatus = null,
  assistantHistoryOpen = false,
  assistantHistory = [],
  assistantHistoryLoading = false,
  onOpenHistory,
  onCloseHistory,
  onOpenHistoricalThread,
  onUpdateHistoricalThread,
  onArchiveHistoricalThread,
  onClearAssistant,
  assistantStreamRef,
  onSubmitAnswer,
  onSubmitFollowup,
  onRegenerate,
  onApplyRevision,
  onApplyArtifacts,
  assistantInput = '',
  assistantInputRef,
  assistantFileInputRef,
  assistantAttachments = [],
  assistantSuggestion = null,
  assistantSuggestionIndex = 0,
  setAssistantSuggestionIndex,
  assistantAttachmentLoading = false,
  filteredAgentCommands = [],
  filteredAgentFiles = [],
  onInputChange,
  onInputClick,
  onInputKeyDown,
  onSubmit,
  onStop,
  onSelectCommand,
  onSelectFile,
  onOpenExternalFilePicker,
  onHandleExternalFiles,
  onRemoveAttachment,
  agentSessionUsage,
  agentContextPercent = 0,
  agentContextLabel = '',
}) {
  return (
    <aside className={`agent-inspector agent-rail ${open ? '' : 'collapsed'}`}>
      {open ? <>
        <header className="agent-panel-heading">
          <div className="agent-title">
            <span className="agent-sigil" aria-hidden="true">◆</span>
            <strong>{ASSISTANT_NAME}</strong>
            <span className="agent-header-chapter" title={`${project?.title} / ${displayChapter.title}`}>{displayChapter.title}</span>
            {!agentHasApiKey ? (
              <button type="button" className="agent-header-status unconfigured" onClick={onOpenSettings} title="点击前往配置模型 API Key">
                <AlertCircle size={12} />
                <span>未配置</span>
              </button>
            ) : (
              <span className={`agent-header-status ${assistantRunning ? 'running' : assistantAwaitingInput ? 'waiting' : 'ready'}`}>
                <i aria-hidden="true" />
                {assistantRunning ? '执行中' : assistantAwaitingInput ? '待选择' : '就绪'}
              </span>
            )}
          </div>
          <div className="agent-header-actions">
            <button type="button" className={`icon-button small ${assistantHistoryOpen ? 'active' : ''}`} aria-label="会话历史" title="会话历史" onClick={onOpenHistory}><History size={15} /></button>
            <button type="button" className="icon-button small" disabled={assistantLoading} aria-label="新建会话" title="新建会话" onClick={onClearAssistant}><Plus size={15} /></button>
            <button type="button" className="icon-button small" aria-label={`收起${ASSISTANT_NAME}`} title={`收起${ASSISTANT_NAME}`} onClick={() => onSetOpen(false)}><X size={15} /></button>
          </div>
        </header>

        {assistantHistoryOpen ? (
          <AgentThreadHistory
            threads={assistantHistory}
            chapters={chapters}
            currentThreadId={assistantThread?.id}
            loading={assistantHistoryLoading}
            switchingDisabled={assistantRunning || assistantLoading}
            onBack={onCloseHistory}
            onOpen={onOpenHistoricalThread}
            onRename={(thread, title) => onUpdateHistoricalThread(thread, { title })}
            onFavorite={(thread, isFavorited) => onUpdateHistoricalThread(thread, { isFavorited })}
            onArchive={onArchiveHistoricalThread}
          />
        ) : <>
          {(assistantRunning || assistantAwaitingInput) && (
            <div className="agent-goal-line" title={latestUserMessage}>
              <Target size={12} />
              <span>当前任务</span>
              <strong>{latestUserMessage.length > 44 ? `${latestUserMessage.slice(0, 44)}…` : latestUserMessage}</strong>
              <em className={`${assistantRunning ? 'running' : ''}${assistantAwaitingInput ? ' waiting' : ''}`}>{goalStatusLabel}</em>
            </div>
          )}
          {assistantThread?.compactedTurnCount > 0 && (
            <div className="agent-compaction-note" title={assistantThread.contextSummary || '较早对话已压缩为滚动摘要，并会继续参与后续写作'}>
              <BrainCircuit size={12} />
              <span>已压缩 {assistantThread.compactedTurnCount} 轮上下文 · 摘要持续参与写作</span>
            </div>
          )}

          <div className={`agent-conversation ${assistantMessages.length ? 'collab-native' : ''}`} ref={assistantStreamRef}>
            {assistantLoading && (
              <div className="agent-empty"><LoaderCircle size={20} className="spin" /><strong>正在恢复会话</strong><p>读取本章的 Agent Turn 与任务状态。</p></div>
            )}
            {!assistantLoading && assistantMessages.length === 0 && (
              <div className="agent-empty">
                <div className="agent-welcome-emblem" aria-hidden="true"><span>叙</span></div>
                <div className="agent-empty-heading"><strong>和 {ASSISTANT_NAME} 一起写</strong></div>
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
                  <button type="button" onClick={(event) => onSubmit(event, '/write 加强冲突，结尾留下新的悬念')}><code>/write</code><span>续写本章并加强冲突</span><kbd>↵</kbd></button>
                  <button type="button" onClick={(event) => onSubmit(event, '/review 重点检查人物动机和节奏')}><code>/review</code><span>检查人物动机与节奏</span><kbd>↵</kbd></button>
                  <button type="button" onClick={(event) => onSubmit(event, '/polish 保留作者语气，降低模板感')}><code>/polish</code><span>保留语气并自然化润色</span><kbd>↵</kbd></button>
                </div>
              </div>
            )}
            {assistantMessages.length > 0 && (
              <YemuAssistantTranscript
                messages={assistantMessages}
                assistantName={ASSISTANT_NAME}
                working={assistantRunning}
                activity={assistantActivity}
                choiceDisabled={assistantRunning || assistantLoading}
                onChoose={(run, reply) => onSubmitAnswer(run, reply)}
              />
            )}
            {latestAgentRun && (
              <div className="agent-native-controls">
                <AgentEditorTurn
                  key={`${latestAgentRun.id}:controls`}
                  run={latestAgentRun}
                  elapsedMs={latestAgentRun.status === 'running' ? assistantElapsedMs : latestAgentRun.durationMs}
                  assistantName={ASSISTANT_NAME}
                  onApply={onApplyRevision}
                  onApplyArtifacts={onApplyArtifacts}
                  onChoose={(reply) => onSubmitAnswer(latestAgentRun, reply)}
                  onFollowup={onSubmitFollowup}
                  onRegenerate={onRegenerate}
                  choiceDisabled={assistantRunning || assistantLoading}
                  regenerateDisabled={assistantRunning || assistantLoading}
                  controlsOnly
                />
              </div>
            )}
          </div>

          <div className="agent-composer-wrap">
            <div className="agent-context-line">
              <span><FileText size={12} />{displayChapter.title}</span>
              {assistantContextStatus?.missingChapterIds?.length > 0 && (
                <span className="agent-context-warning" title={`有 ${assistantContextStatus.missingChapterIds.length} 个前置章节尚未生成确认摘要`}>
                  <ShieldAlert size={11} />{assistantContextStatus.missingChapterIds.length} 章缺摘要
                </span>
              )}
              <small>{wordCount.toLocaleString()} 字{hasSelection ? ' · 已关联选区' : ''}</small>
            </div>
            {assistantAwaitingInput && (
              <div className="agent-composer-blocked"><CircleHelp size={13} /><span>当前任务正在等待选择，请先回答上方问题</span></div>
            )}
            <form className={`agent-composer ${assistantAwaitingInput ? 'waiting-input' : ''}`} onSubmit={onSubmit}>
              <input
                ref={assistantFileInputRef}
                className="agent-file-input"
                type="file"
                multiple
                accept=".txt,.md,.markdown,.json,.csv,.yaml,.yml,.xml,.html,.css,.js,.jsx,.ts,.tsx,.py,.java,.go,.rs,text/*,application/json"
                onChange={onHandleExternalFiles}
              />
              {assistantAttachments.length > 0 && (
                <div className="agent-attachment-list" aria-label="已添加的上下文文件">
                  {assistantAttachments.map((file) => (
                    <span className="agent-attachment-chip" key={file.key}>
                      <FileText size={11} />
                      <span>{file.name}</span>
                      <button type="button" aria-label={`移除 ${file.name}`} onClick={() => onRemoveAttachment(file.key)}><X size={10} /></button>
                    </span>
                  ))}
                </div>
              )}
              <textarea
                ref={assistantInputRef}
                value={assistantInput}
                disabled={assistantLoading || assistantAwaitingInput}
                onChange={onInputChange}
                onClick={onInputClick}
                onKeyDown={onInputKeyDown}
                rows={3}
                placeholder={assistantAwaitingInput ? '请先完成上方选择…' : assistantRunning ? '追加指令到当前轮次…' : '输入写作指令…（@ 添加文件，/ 使用命令）'}
                aria-label="输入问题或需求"
                aria-autocomplete="list"
                aria-expanded={Boolean(assistantSuggestion)}
              />

              {assistantSuggestion && (
                <div className="agent-composer-suggestions" role="listbox" aria-label={assistantSuggestion.type === 'command' ? '命令建议' : '文件建议'}>
                  <div className="agent-suggestion-list">
                    {assistantSuggestion.type === 'command' ? <>
                      {filteredAgentCommands.some((item) => item.kind === 'command') && <div className="agent-suggestion-section-label">命令</div>}
                      {filteredAgentCommands.filter((item) => item.kind === 'command').map((command) => {
                        const index = filteredAgentCommands.indexOf(command)
                        return (
                          <button type="button" role="option" aria-selected={index === assistantSuggestionIndex} className={index === assistantSuggestionIndex ? 'active' : ''} key={command.name} onMouseEnter={() => setAssistantSuggestionIndex(index)} onMouseDown={(event) => event.preventDefault()} onClick={() => onSelectCommand(command)}>
                            <Command size={13} /><strong>{command.usage}</strong><small>{command.description}</small>
                          </button>
                        )
                      })}
                      {filteredAgentCommands.some((item) => item.kind === 'skill') && <div className="agent-suggestion-section-label">Skills</div>}
                      {filteredAgentCommands.filter((item) => item.kind === 'skill').map((command) => {
                        const index = filteredAgentCommands.indexOf(command)
                        return (
                          <button type="button" role="option" aria-selected={index === assistantSuggestionIndex} className={index === assistantSuggestionIndex ? 'active' : ''} key={command.name} onMouseEnter={() => setAssistantSuggestionIndex(index)} onMouseDown={(event) => event.preventDefault()} onClick={() => onSelectCommand(command)}>
                            <Sparkles size={13} /><strong>{command.usage}</strong><small>{command.description}</small><em>{command.status === 'ready' ? '可用' : command.status === 'needs_model' ? '需模型' : command.status || '已安装'}</em>
                          </button>
                        )
                      })}
                    </> : <>
                      <div className="agent-suggestion-section-label">添加</div>
                      <button type="button" role="option" aria-selected={assistantSuggestionIndex === 0} className={assistantSuggestionIndex === 0 ? 'active' : ''} onMouseEnter={() => setAssistantSuggestionIndex(0)} onMouseDown={(event) => event.preventDefault()} onClick={onOpenExternalFilePicker}>
                        <Paperclip size={13} /><strong>文件</strong><small>从电脑选择文本文件</small>
                      </button>
                      <div className="agent-suggestion-section-label">当前作品</div>
                      {filteredAgentFiles.map((file, fileIndex) => {
                        const index = fileIndex + 1
                        return (
                          <button type="button" role="option" aria-selected={index === assistantSuggestionIndex} className={index === assistantSuggestionIndex ? 'active' : ''} key={file.key} onMouseEnter={() => setAssistantSuggestionIndex(index)} onMouseDown={(event) => event.preventDefault()} onClick={() => void onSelectFile(file)}>
                            <FileText size={13} /><strong>{file.name}</strong><small>{file.kind} · {file.description}</small>{assistantAttachments.some((item) => item.key === file.key) && <Check size={12} />}
                          </button>
                        )
                      })}
                    </>}
                    {((assistantSuggestion.type === 'command' && !filteredAgentCommands.length) || (assistantSuggestion.type === 'file' && !filteredAgentFiles.length)) && <div className="agent-suggestion-empty">没有匹配项</div>}
                    {assistantAttachmentLoading && <div className="agent-suggestion-loading"><LoaderCircle size={13} className="spin" />正在读取文件</div>}
                  </div>
                  <div className="agent-suggestion-footer"><span><kbd>↑</kbd><kbd>↓</kbd> 选择</span><span><kbd>↵</kbd> 确认</span><span><kbd>Esc</kbd> 关闭</span></div>
                </div>
              )}

              <div className="agent-composer-footer">
                <div className="agent-composer-controls" ref={agentControlsRef}>
                  <button
                    type="button"
                    className={`agent-control-trigger model ${agentPickerOpen === 'model' ? 'open' : ''} ${!agentHasApiKey ? 'unconfigured' : ''}`}
                    aria-haspopup={agentHasApiKey ? 'listbox' : undefined}
                    aria-expanded={agentPickerOpen === 'model'}
                    disabled={agentSettingSaving}
                    onClick={() => !agentHasApiKey ? onOpenSettings?.() : onToggleAgentPicker('model')}
                    title={!agentHasApiKey ? '尚未配置模型 API Key，点击前往设置' : '选择模型'}
                  >
                    {!agentHasApiKey ? <AlertCircle size={12} /> : <AgentModelGlyph model={agentModel} />}
                    <span>{!agentHasApiKey ? '未配置模型' : (agentModel || (agentModelsLoading ? '读取中…' : '默认模型'))}</span>
                  </button>
                  <button
                    type="button"
                    className={`agent-control-trigger reasoning ${agentPickerOpen === 'reasoning' ? 'open' : ''}`}
                    aria-haspopup="listbox"
                    aria-expanded={agentPickerOpen === 'reasoning'}
                    disabled={agentSettingSaving}
                    onClick={() => onToggleAgentPicker('reasoning')}
                    title="选择思考强度"
                  >
                    <span>{reasoningOptionLabel(agentReasoningEffort)}</span>
                  </button>
                  {agentPickerOpen === 'model' && (
                    <AgentComposerMenu
                      title="选择模型"
                      description="模型来自当前 API 连接"
                      options={agentModelOptions}
                      value={agentModel}
                      loading={agentModelsLoading}
                      onSelect={(value) => { setAgentPickerOpen(null); onUpdateAgentSetting('model', value) }}
                    />
                  )}
                  {agentPickerOpen === 'reasoning' && (
                    <AgentComposerMenu
                      title="思考强度"
                      description="固定 6 档 · 自定义代理与未收录模型同样透传"
                      options={availableAgentReasoningOptions}
                      value={agentReasoningEffort}
                      loading={false}
                      onSelect={(value) => { setAgentPickerOpen(null); onUpdateAgentSetting('reasoningEffort', value) }}
                    />
                  )}
                  <button type="button" className="agent-tool-button icon-only" onClick={onOpenSettings} title="打开模型设置" aria-label="打开模型设置"><Settings2 size={14} /></button>
                </div>

                <div className="agent-composer-actions">
                  {assistantRunning && <button type="submit" className="assistant-send steer" disabled={!assistantInput.trim()} aria-label="追加指令" title="追加到当前轮次"><Send size={14} /></button>}
                  {assistantRunning ? (
                    <button type="button" className="assistant-send stop" onClick={onStop} aria-label="停止" title="停止"><X size={15} /></button>
                  ) : (
                    <button type="submit" className="assistant-send" disabled={assistantLoading || assistantAwaitingInput || !assistantInput.trim()} aria-label="发送" title="发送"><ArrowUp size={16} strokeWidth={2.2} /></button>
                  )}
                </div>
              </div>
            </form>

            <div className="agent-statusline">
              <div className="agent-token-usage" title={agentSessionUsage.estimated ? '部分模型未返回 usage，缺失部分为估算值' : '模型返回的 Token 用量'}>
                <span>{agentSessionUsage.estimated && agentSessionUsage.inputTokens ? '≈' : 'tok'}</span>
                <span>↑{compactTokenCount(agentSessionUsage.inputTokens)}</span>
                <span>↓{compactTokenCount(agentSessionUsage.outputTokens)}</span>
                <span>◇{compactTokenCount(agentSessionUsage.cachedInputTokens)}</span>
                {agentSessionUsage.reasoningTokens > 0 && <span>◈{compactTokenCount(agentSessionUsage.reasoningTokens)}</span>}
              </div>
              <button type="button" className={`agent-context-progress ${assistantRunning ? 'running' : ''}`} title={agentContextLabel} aria-label={agentContextLabel} onClick={onOpenSettings}>
                <svg viewBox="0 0 24 24" aria-hidden="true">
                  <circle className="agent-context-track" cx="12" cy="12" r="9" pathLength="100" />
                  <circle className="agent-context-value" cx="12" cy="12" r="9" pathLength="100" strokeDasharray={`${agentContextPercent} 100`} />
                </svg>
                <span>{agentContextPercent}%</span>
              </button>
              <span className="agent-status-model" title={!agentHasApiKey ? '未配置模型' : (agentModel || '默认模型')}>
                {!agentHasApiKey ? '未配置' : (agentModel || 'default')} · {reasoningOptionLabel(agentReasoningEffort)}
              </span>
            </div>
          </div>
        </>}
      </> : (
        <button type="button" className="assistant-reopen" aria-label={`展开${ASSISTANT_NAME}`} title={`展开${ASSISTANT_NAME}`} onClick={() => onSetOpen(true)}>
          <Bot size={16} />
          <span>AI</span>
          <ChevronLeft size={13} />
        </button>
      )}
    </aside>
  )
}
