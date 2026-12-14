import { useEffect, useMemo, useState } from 'react'
import {
  ArrowUpRight,
  BookOpen,
  BookPlus,
  Check,
  Copy,
  Download,
  FileText,
  FolderOpen,
  Highlighter,
  Info,
  Library,
  LoaderCircle,
  PenLine,
  Pin,
  Plus,
  Search,
  Send,
  Sparkles,
  Trash2,
  Wand2,
  X,
} from 'lucide-react'
import { buildEditHunks, composeAcceptedText } from '../edit-proposal.mjs'
import { normalizeAgentChecks, normalizeAgentFindings, normalizeReviewReport } from '../editor-agent.mjs'
import AgentMarkdown from '../agent-markdown.jsx'
import {
  ASSISTANT_NAME,
  CONTENT_SKILLS,
  FORESHADOW_STATUS_LABELS,
  MEMORY_TYPE_LABELS,
  PROJECT_GENRES,
  PROJECT_GENRE_GROUPS,
  SKILL_META,
  formatNumber,
  parseNovelText,
  sortIdeas,
} from './shared.mjs'

export function ProjectGenreOptions({ value = '' }) {
  return <>
    {value && !PROJECT_GENRES.includes(value) && <option value={value}>{value}</option>}
    {PROJECT_GENRE_GROUPS.map((group) => (
      <optgroup label={group.label} key={group.label}>
        {group.options.map((genre) => <option value={genre} key={genre}>{genre}</option>)}
      </optgroup>
    ))}
  </>
}

export function NewProjectModal({ onClose, onCreate }) {
  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby="new-project-title">
        <div className="modal-heading">
          <div><span className="section-overline">开始一个新故事</span><h2 id="new-project-title">新建作品</h2></div>
          <button type="button" className="icon-button" aria-label="关闭" onClick={onClose}><X size={18} /></button>
        </div>
        <form onSubmit={onCreate}>
          <label>作品名<input name="title" autoFocus placeholder="例如：潮汐之上" /></label>
          <div className="form-row">
            <label>篇幅<select name="type" defaultValue="长篇"><option>长篇</option><option>短篇</option><option>参考书</option></select></label>
            <label>题材<select name="genre" defaultValue="现代言情"><ProjectGenreOptions /></select></label>
          </div>
          <label>流派 / 核心爽点<input name="style" maxLength={80} placeholder="例如：重生复仇、甜宠拉扯" /></label>
          <div className="modal-note"><Sparkles size={16} /><span>创建后，你可以先写一句话故事核，其他设定随时补充。</span></div>
          <div className="modal-actions">
            <button type="button" className="secondary-button" onClick={onClose}>取消</button>
            <button type="submit" className="dark-button"><Plus size={16} />创建作品</button>
          </div>
        </form>
      </div>
    </div>
  )
}

export function EditProjectModal({ project, onClose, onSave }) {
  const [form, setForm] = useState({
    title: project.title,
    type: project.type,
    genre: project.genre,
    style: project.style || '',
    status: project.status,
    tone: project.tone,
  })
  function submit(event) {
    event.preventDefault()
    onSave(form)
  }
  function update(field, value) { setForm((f) => ({ ...f, [field]: value })) }

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" role="dialog" aria-modal="true">
        <div className="modal-heading">
          <div><span className="section-overline">编辑作品</span><h2>作品设置</h2></div>
          <button type="button" className="icon-button" aria-label="关闭" onClick={onClose}><X size={18} /></button>
        </div>
        <form onSubmit={submit}>
          <label>作品名<input value={form.title} onChange={(e) => update('title', e.target.value)} maxLength={80} /></label>
          <div className="form-row">
            <label>篇幅<select value={form.type} onChange={(e) => update('type', e.target.value)}><option>长篇</option><option>短篇</option><option>参考书</option></select></label>
            <label>题材<select value={form.genre} onChange={(e) => update('genre', e.target.value)}><ProjectGenreOptions value={form.genre} /></select></label>
          </div>
          <label>流派 / 核心爽点<input value={form.style} onChange={(e) => update('style', e.target.value)} maxLength={80} placeholder="例如：逆袭打脸、克苏鲁悬疑" /></label>
          <label>状态<select value={form.status} onChange={(e) => update('status', e.target.value)}><option>构思中</option><option>连载中</option><option>已完结</option><option>已拆文</option></select></label>
          <label>创作基调<input value={form.tone} onChange={(e) => update('tone', e.target.value)} maxLength={160} placeholder="一句话描述整体气质" /></label>
          <div className="modal-actions">
            <button type="button" className="secondary-button" onClick={onClose}>取消</button>
            <button type="submit" className="dark-button">保存</button>
          </div>
        </form>
      </div>
    </div>
  )
}

export function ImportProjectModal({ loading, onClose, onImport }) {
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
    if (!title.trim()) { setError('请填写作品名'); return }
    if (!chapters.length) { setError('请选择 TXT 文件或粘贴正文'); return }
    if (chapters.length > 500) { setError('单次最多导入 500 个章节'); return }
    if (chapters.some((chapter) => chapter.content.length > 500000)) { setError('存在超过 500,000 字符的单章，请先拆分后再导入'); return }
    setError('')
    onImport({ title: title.trim(), type, genre: genre.trim() || '未分类', chapters })
  }

  return (
    <div className="modal-backdrop import-project-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && !loading && onClose()}>
      <div className="modal import-project-modal" role="dialog" aria-modal="true" aria-labelledby="import-project-title">
        <div className="modal-heading">
          <div>
            <span className="section-overline">本地 TXT</span>
            <h2 id="import-project-title">导入本地文稿</h2>
            <p className="modal-subtitle">在本地读取 TXT，并按“第X章、序章、番外、Chapter X”等标题规则拆分章节；不调用 AI。</p>
          </div>
          <button type="button" className="icon-button" aria-label="关闭导入" disabled={loading} onClick={onClose}><X size={18} /></button>
        </div>
        <form onSubmit={submit}>
          <label className="import-file-picker">
            <input type="file" accept=".txt,text/plain" disabled={loading} onChange={chooseFile} />
            <span><FolderOpen size={18} /><strong>{fileName || '选择 TXT 文件'}</strong><small>也可以在下方直接粘贴全文</small></span>
          </label>
          <div className="form-row">
            <label>作品名<input autoFocus value={title} onChange={(event) => setTitle(event.target.value)} maxLength={80} placeholder="作品名称" /></label>
            <label>篇幅<select value={type} onChange={(event) => setType(event.target.value)}><option>长篇</option><option>短篇</option><option>参考书</option></select></label>
          </div>
          <label>题材<input value={genre} onChange={(event) => setGenre(event.target.value)} maxLength={30} placeholder="例如：东方玄幻" /></label>
          <label>全文<textarea value={content} onChange={(event) => { setContent(event.target.value); setFileName(''); setError('') }} rows={8} maxLength={10000000} placeholder="粘贴小说全文，章节标题单独占一行…" /></label>
          {content && (
            <div className="import-detection">
              <span className="muted-tag"><BookOpen size={13} /> 识别到 {chapters.length} 章</span>
              <span className="muted-tag"><FileText size={13} /> 约 {formatNumber(totalWords)} 字</span>
            </div>
          )}
          {chapters.length > 0 && (
            <div className="import-preview">
              {chapters.slice(0, 6).map((chapter, index) => (
                <span key={`${chapter.title}-${index}`}><b>{String(index + 1).padStart(2, '0')}</b>{chapter.title}<small>{formatNumber(chapter.content.replace(/\s/g, '').length)} 字</small></span>
              ))}
              {chapters.length > 6 && <span className="tiny-meta">还有 {chapters.length - 6} 章…</span>}
            </div>
          )}
          {error && <div className="skill-runner-validation" role="alert">{error}</div>}
          <div className="modal-actions">
            <button type="button" className="secondary-button" disabled={loading} onClick={onClose}>取消</button>
            <button type="submit" className="dark-button" disabled={loading || !content.trim()}>
              {loading ? <LoaderCircle size={16} className="spin" /> : <Download size={16} />}
              {loading ? '导入中' : '开始导入'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

export function SmartCreateModal({ proposal, loading, onClose, onCreate }) {
  const [form, setForm] = useState(proposal)
  const [error, setError] = useState('')

  function update(field, value) { setForm((current) => ({ ...current, [field]: value })) }
  function updateChapter(index, field, value) {
    setForm((current) => ({
      ...current,
      chapters: current.chapters.map((chapter, chapterIndex) => chapterIndex === index ? { ...chapter, [field]: value } : chapter),
    }))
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

  return (
    <div className="modal-backdrop smart-create-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && !loading && onClose()}>
      <div className="modal smart-create-modal" role="dialog" aria-modal="true" aria-labelledby="smart-create-title">
        <div className="modal-heading">
          <div>
            <span className="section-overline">AI 方案校验</span>
            <h2 id="smart-create-title">创建智能作品</h2>
            <p className="modal-subtitle">确认书名、主线和章节大纲后，将一次性生成可编辑的作品。</p>
          </div>
          <button type="button" className="icon-button" aria-label="关闭智能创建" disabled={loading} onClick={onClose}><X size={18} /></button>
        </div>
        <form onSubmit={submit}>
          <div className="form-row">
            <label>作品名<input autoFocus value={form.title} maxLength={80} onChange={(event) => update('title', event.target.value)} /></label>
            <label>篇幅<select value={form.type} onChange={(event) => update('type', event.target.value)}><option>长篇</option><option>短篇</option></select></label>
          </div>
          <div className="form-row">
            <label>题材<input value={form.genre} maxLength={30} onChange={(event) => update('genre', event.target.value)} /></label>
            <label>流派 / 核心爽点<input value={form.style || ''} maxLength={80} onChange={(event) => update('style', event.target.value)} placeholder="例如：克苏鲁悬疑" /></label>
          </div>
          <label>故事主线<textarea value={form.tone} rows={3} maxLength={2000} onChange={(event) => update('tone', event.target.value)} /></label>
          <div className="book-panel-heading">
            <span className="tiny-meta">初始章节</span>
            <button type="button" className="secondary-button small" disabled={loading || form.chapters.length >= 100} onClick={() => setForm((current) => ({ ...current, chapters: [...current.chapters, { title: `第 ${current.chapters.length + 1} 章`, content: '' }] }))}><Plus size={14} />添加章节</button>
          </div>
          <div className="smart-outline-list">
            {form.chapters.map((chapter, index) => (
              <div className="smart-outline-item" key={index}>
                <span className="ranking-index">{String(index + 1).padStart(2, '0')}</span>
                <div>
                  <input aria-label={`第 ${index + 1} 章标题`} value={chapter.title} maxLength={100} onChange={(event) => updateChapter(index, 'title', event.target.value)} />
                  <textarea aria-label={`第 ${index + 1} 章大纲`} value={chapter.content} rows={2} maxLength={5000} onChange={(event) => updateChapter(index, 'content', event.target.value)} />
                </div>
                <button type="button" className="icon-button" aria-label={`删除第 ${index + 1} 章`} disabled={loading || form.chapters.length <= 1} onClick={() => removeChapter(index)}><Trash2 size={15} /></button>
              </div>
            ))}
          </div>
          {error && <div className="skill-runner-validation" role="alert">{error}</div>}
          <div className="modal-actions">
            <button type="button" className="secondary-button" disabled={loading} onClick={onClose}>返回修改方案</button>
            <button type="submit" className="dark-button" disabled={loading}>{loading ? <LoaderCircle size={16} className="spin" /> : <BookPlus size={16} />}{loading ? '创建中' : '创建并开始写作'}</button>
          </div>
        </form>
      </div>
    </div>
  )
}

export function ReviewReport({ report, onClose }) {
  const verdictLabels = { APPROVE: '可以发布', CONCERNS: '修改后发布', REJECT: '暂不发布' }
  const categoryLabels = { structure: '结构', character: '人物', prose: '文字', consistency: '一致性', platform: '平台', factual: '事实', format: '格式', causal: '因果', rule_boundary: '规则边界' }
  const normalized = report?.severityCounts ? report : normalizeReviewReport(report)
  const counts = normalized.severityCounts

  return (
    <div className="modal-backdrop review-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <div className="review-dialog" role="dialog" aria-modal="true" aria-labelledby="review-report-title">
        <header className="review-report-header">
          <div>
            <span className="section-overline">{normalized.skill}{normalized.skillVersion ? ` · v${normalized.skillVersion}` : ' · YeMu Agent Runtime'}</span>
            <h2 id="review-report-title">章节审稿报告</h2>
          </div>
          <button type="button" className="icon-button" aria-label="关闭审稿报告" onClick={onClose}><X size={19} /></button>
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
          <div className="review-section-heading"><h3>问题清单</h3><span className="tiny-meta">{normalized.findings.length} 项</span></div>
          {normalized.findings.length ? normalized.findings.map((finding, index) => (
            <article className="review-finding" key={`${finding.location}-${index}`}>
              <div className="finding-topline">
                <span className={`severity-pill ${finding.severity.toLowerCase()}`}>{finding.severity}</span>
                <span>{categoryLabels[finding.category] || finding.category}</span>
                {finding.location && <span>{finding.location}</span>}
              </div>
              {finding.evidence && <blockquote>{finding.evidence}</blockquote>}
              <strong>{finding.issue}</strong>
              {finding.fix && <p><span>修改方向</span>{finding.fix}</p>}
            </article>
          )) : normalized.output ? <AgentMarkdown value={normalized.output} /> : <div className="modal-note"><Check size={16} /><span>本轮审查未返回问题项</span></div>}
        </section>
      </div>
    </div>
  )
}

function SkillResultPanel({ result, originalText = '', canApplyToDraft = false, hasSelection = false, onApplyOutput, smartCreateMode = false, onUseSmartResult }) {
  const r = result.result || {}
  const checks = normalizeAgentChecks(r.checks)
  const findings = normalizeAgentFindings(r.findings)
  const statusLabel = { completed: '完成', needs_model: '需模型', needs_input: '需输入', needs_adapter: '需适配', failed: '失败' }[result.status] || result.status
  const isCompleted = result.status === 'completed'
  const proposal = r.edit_proposal || null
  const outputText = typeof (proposal?.revised_text ?? r.output) === 'string'
    ? (proposal?.revised_text ?? r.output)
    : r.output ? JSON.stringify(r.output, null, 2) : ''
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

  return (
    <section className="skill-result-panel">
      <div className="skill-result-header">
        <span className="status-tag">{statusLabel}</span>
        <span className="muted-tag">{result.selected_skill}</span>
        <span className="tiny-meta">{result.route}</span>
      </div>

      {['needs_model', 'needs_input', 'needs_adapter', 'failed'].includes(result.status) && (
        <div className={result.status === 'failed' ? 'skill-runner-validation' : 'modal-note'}>
          <Info size={15} /><span>{r.message || '执行未完成。'}</span>
        </div>
      )}

      {checks.length > 0 && (
        <div className="agent-finding-list">
          {checks.slice(0, 8).map((check, index) => (
            <div key={index}>
              {check.severity && <span>{check.severity}</span>}
              <p><strong>{check.issue}</strong></p>
            </div>
          ))}
        </div>
      )}

      {outputText && (
        <div className="skill-result-output">
          <div className="skill-result-output-heading">
            <strong>{proposal ? '可审阅修改建议' : isCompleted ? '输出' : '执行详情'}</strong>
            {isCompleted && (
              <div className="skill-result-output-actions">
                <button type="button" onClick={copyOutput}>{copied ? <Check size={14} /> : <Copy size={14} />}{copied ? '已复制' : '复制结果'}</button>
                {proposal && changedHunks.length > 0 && <>
                  <button type="button" onClick={() => setAllHunks(true)}>全部接受</button>
                  <button type="button" onClick={() => setAllHunks(false)}>全部拒绝</button>
                </>}
                {smartCreateMode && onUseSmartResult && <button type="button" onClick={() => onUseSmartResult(result)}><BookPlus size={14} />使用方案创建</button>}
                {canApplyToDraft && onApplyOutput && <>
                  <button type="button" onClick={() => onApplyOutput(reviewedText, 'insert', { taskId: result.taskId, summary: proposal?.summary || '' })}><PenLine size={14} />{hasSelection ? '应用已接受修改' : '插入正文'}</button>
                  <button type="button" onClick={() => onApplyOutput(reviewedText, 'replace', { taskId: result.taskId, summary: proposal?.summary || '' })}><Wand2 size={14} />替换全文</button>
                </>}
              </div>
            )}
          </div>
          {proposal && changedHunks.length > 0 ? (
            <div className="agent-diff-list">
              {changedHunks.map((hunk, index) => (
                <article className={`agent-diff-hunk ${hunk.accepted ? '' : 'rejected'}`} key={hunk.id}>
                  <div className="agent-diff-hunk-heading">
                    <span>修改 {index + 1}</span>
                    <small>{hunk.reason}</small>
                    <div>
                      <button type="button" className={hunk.accepted ? 'active' : ''} onClick={() => toggleHunk(hunk.id, true)}><Check size={12} /></button>
                      <button type="button" className={!hunk.accepted ? 'active reject' : ''} onClick={() => toggleHunk(hunk.id, false)}><X size={12} /></button>
                    </div>
                  </div>
                  {hunk.original && <pre className="diff-line removed"><span>-</span>{hunk.original}</pre>}
                  {hunk.replacement && <pre className="diff-line added"><span>+</span>{hunk.replacement}</pre>}
                </article>
              ))}
            </div>
          ) : originalText ? (
            <div className="skill-result-comparison">
              <div><span className="tiny-meta">原文选区</span><pre>{originalText}</pre></div>
              <div><span className="tiny-meta">AI 新内容</span><pre>{outputText}</pre></div>
            </div>
          ) : (
            <pre className="skill-result-output-text">{outputText}</pre>
          )}
        </div>
      )}

      {findings.length > 0 && (
        <div className="agent-finding-list">
          {findings.slice(0, 10).map((finding, index) => (
            <div key={index}><span>{finding.severity}</span><p><strong>{finding.issue}</strong>{finding.fix && <small>{finding.fix}</small>}</p></div>
          ))}
        </div>
      )}
    </section>
  )
}

export function SkillRunnerModal({
  skill,
  skills = [],
  loading,
  result,
  onClose,
  onRun,
  draft,
  initialMessage = '',
  context = null,
  canApplyToDraft = false,
  onApplyOutput,
  smartCreateMode = false,
  onUseSmartResult,
}) {
  const meta = SKILL_META[skill] || { label: skill, command: '' }
  const skillInfo = skills.find((item) => item.name === skill)
  const needsContent = CONTENT_SKILLS.has(skill)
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

  return (
    <div className="modal-backdrop skill-runner-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <div className="skill-runner-dialog" role="dialog" aria-modal="true" aria-labelledby="skill-runner-title">
        <header className="skill-runner-header">
          <div>
            <span className="section-overline">{meta.label} · {skillInfo?.executor || 'skill'}</span>
            <h2 id="skill-runner-title">{meta.label}</h2>
            <p className="skill-runner-desc">{skillInfo?.description || ''}</p>
          </div>
          <button type="button" className="icon-button" aria-label="关闭" onClick={onClose}><X size={19} /></button>
        </header>

        <form className="skill-runner-form" onSubmit={handleRun}>
          <label>
            指令
            <textarea value={message} onChange={(event) => setMessage(event.target.value)} placeholder="输入你的指令…" rows={2} />
          </label>
          {needsContent && (
            <div className="skill-runner-content-toggle">
              <button type="button" className={useDraft ? 'active' : ''} disabled={!hasDraft} onClick={() => setUseDraft(true)}>{hasDraft ? '使用当前正文' : '当前正文为空'}</button>
              <button type="button" className={!useDraft ? 'active' : ''} onClick={() => setUseDraft(false)}>粘贴正文</button>
              {!useDraft && <textarea value={customContent} onChange={(event) => setCustomContent(event.target.value)} placeholder="粘贴需要处理的正文…" rows={4} />}
            </div>
          )}
          {context?.selectedText && (
            <div className="skill-runner-rewrite-modes" aria-label="局部重写长度">
              <span className="tiny-meta">重写方式</span>
              {[['similar', '相近长度'], ['expand', '扩写细节'], ['condense', '精简内容']].map(([value, label]) => (
                <button type="button" key={value} className={rewriteMode === value ? 'active' : ''} onClick={() => setRewriteMode(value)}>{label}</button>
              ))}
            </div>
          )}
          {context?.selectedText && <div className="modal-note"><Highlighter size={14} /><span>已关联选中内容 · {formatNumber(context.selectedText.length)} 字</span></div>}
          {validationError && <div className="skill-runner-validation" role="alert">{validationError}</div>}
          <div className="modal-actions">
            <button type="submit" className="dark-button" disabled={loading || !message.trim()}>
              {loading ? <LoaderCircle size={16} className="spin" /> : <Send size={16} />}
              <span>{loading ? '执行中' : '执行 Skill'}</span>
            </button>
          </div>
        </form>

        {result && (
          <SkillResultPanel
            result={result}
            originalText={context?.selectedText || ''}
            canApplyToDraft={canApplyToDraft}
            hasSelection={Boolean(context?.selectedText)}
            onApplyOutput={onApplyOutput}
            smartCreateMode={smartCreateMode}
            onUseSmartResult={onUseSmartResult}
          />
        )}
      </div>
    </div>
  )
}

export function MemoryReviewModal({ candidates = [], loading, onChange, onClose, onSave }) {
  return (
    <div className="modal-backdrop memory-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && !loading && onClose()}>
      <div className="modal memory-review-modal" role="dialog" aria-modal="true">
        <div className="modal-heading">
          <div>
            <span className="section-overline">{ASSISTANT_NAME} · 作品记忆</span>
            <h2>确认本章长期事实</h2>
            <p className="modal-subtitle">以下只是候选项，勾选并修订后才会进入作品记忆。</p>
          </div>
          <button type="button" className="icon-button" disabled={loading} onClick={onClose}><X size={18} /></button>
        </div>
        <div className="memory-candidate-list">
          {candidates.map((candidate) => (
            <article className={`memory-candidate ${candidate.selected ? 'selected' : ''}`} key={candidate.id}>
              <label className="material-pin-toggle">
                <input type="checkbox" checked={candidate.selected} onChange={(event) => onChange(candidate.id, 'selected', event.target.checked)} />
                <span>{MEMORY_TYPE_LABELS[candidate.type] || candidate.type} · 重要性 {candidate.importance || 3}</span>
              </label>
              <div className="form-row">
                <label>类型<select value={candidate.type} onChange={(event) => onChange(candidate.id, 'type', event.target.value)}>{Object.entries(MEMORY_TYPE_LABELS).map(([value, label]) => <option value={value} key={value}>{label}</option>)}</select></label>
                <label>标题<input value={candidate.title} maxLength={160} onChange={(event) => onChange(candidate.id, 'title', event.target.value)} /></label>
              </div>
              <label>内容<textarea rows={3} maxLength={4000} value={candidate.content} onChange={(event) => onChange(candidate.id, 'content', event.target.value)} /></label>
              <div className="form-row">
                <label>角色<input value={candidate.character_name || ''} maxLength={80} onChange={(event) => onChange(candidate.id, 'character_name', event.target.value)} placeholder="可选" /></label>
                <label>重要性<select value={candidate.importance || 3} onChange={(event) => onChange(candidate.id, 'importance', Number(event.target.value))}>{[1, 2, 3, 4, 5].map((value) => <option value={value} key={value}>{value}</option>)}</select></label>
              </div>
              {candidate.reason && <p className="tiny-meta"><Info size={12} /> {candidate.reason}</p>}
            </article>
          ))}
        </div>
        <div className="modal-actions">
          <button type="button" className="secondary-button" disabled={loading} onClick={onClose}>取消</button>
          <button type="button" className="dark-button" disabled={loading || !candidates.some((item) => item.selected)} onClick={onSave}>
            {loading ? <LoaderCircle size={16} className="spin" /> : <Check size={16} />}
            {loading ? '写入中' : `确认 ${candidates.filter((item) => item.selected).length} 条`}
          </button>
        </div>
      </div>
    </div>
  )
}

export function MemoryEditModal({ memory, onClose, onSave, onDelete }) {
  const [form, setForm] = useState({
    type: memory.type,
    title: memory.title,
    content: memory.content,
    characterName: memory.characterName || '',
    importance: memory.importance || 3,
    status: memory.status || 'active',
  })
  function update(field, value) { setForm((current) => ({ ...current, [field]: value })) }

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <div className="modal memory-edit-modal" role="dialog" aria-modal="true">
        <div className="modal-heading">
          <div><span className="section-overline">作品记忆</span><h2>编辑长期事实</h2></div>
          <button type="button" className="icon-button" onClick={onClose}><X size={18} /></button>
        </div>
        <form onSubmit={(event) => { event.preventDefault(); onSave(form) }}>
          <div className="form-row">
            <label>类型<select value={form.type} onChange={(event) => update('type', event.target.value)}>{Object.entries(MEMORY_TYPE_LABELS).map(([value, label]) => <option value={value} key={value}>{label}</option>)}</select></label>
            <label>重要性<select value={form.importance} onChange={(event) => update('importance', Number(event.target.value))}>{[1, 2, 3, 4, 5].map((value) => <option value={value} key={value}>{value}</option>)}</select></label>
          </div>
          <label>标题<input value={form.title} maxLength={160} onChange={(event) => update('title', event.target.value)} /></label>
          <label>内容<textarea rows={5} value={form.content} maxLength={4000} onChange={(event) => update('content', event.target.value)} /></label>
          <label>角色<input value={form.characterName} maxLength={80} onChange={(event) => update('characterName', event.target.value)} placeholder="可选" /></label>
          <div className="modal-actions">
            <button type="button" className="danger-text-button" onClick={onDelete}><Trash2 size={15} />删除</button>
            <button type="button" className="secondary-button" onClick={() => onSave({ status: form.status === 'archived' ? 'active' : 'archived' })}>{form.status === 'archived' ? '恢复' : '归档'}</button>
            <button type="submit" className="dark-button"><Check size={15} />保存</button>
          </div>
        </form>
      </div>
    </div>
  )
}

export function ForeshadowModal({ project, chapters = [], target, onClose, onCreate, onUpdate, onDelete }) {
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
      title: form.title.trim(),
      content: form.content.trim(),
      status: form.status,
      importance: Number(form.importance),
      category: form.category.trim(),
      plantChapterId: form.plantChapterId || null,
      targetChapterId: form.targetChapterId || null,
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

  return (
    <div className="modal-backdrop foreshadow-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && !loading && onClose()}>
      <div className="modal foreshadow-modal" role="dialog" aria-modal="true" aria-labelledby="foreshadow-modal-title">
        <div className="modal-heading">
          <div>
            <span className="section-overline">{project?.title || '作品'} · 叙事管理</span>
            <h2 id="foreshadow-modal-title">{editing ? '编辑伏笔' : '登记伏笔'}</h2>
          </div>
          <button type="button" className="icon-button" aria-label="关闭伏笔编辑" disabled={loading} onClick={onClose}><X size={18} /></button>
        </div>
        <p className="modal-subtitle">记录线索如何埋下、准备在哪一章回收，{ASSISTANT_NAME}会自动把未回收伏笔加入章节上下文。</p>
        <form onSubmit={submit}>
          <label>伏笔标题<input autoFocus value={form.title} onChange={(event) => update('title', event.target.value)} maxLength={120} placeholder="例如：反锁的门" /></label>
          <label>线索内容<textarea value={form.content} onChange={(event) => update('content', event.target.value)} maxLength={2000} rows={4} placeholder="描述读者能看到的线索，以及它最终指向什么。" /></label>
          <div className="form-row">
            <label>状态<select value={form.status} onChange={(event) => update('status', event.target.value)}>{Object.entries(FORESHADOW_STATUS_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
            <label>重要性<select value={form.importance} onChange={(event) => update('importance', event.target.value)}>{[1, 2, 3, 4, 5].map((value) => <option key={value} value={value}>{value} · {value >= 4 ? '关键线索' : value === 3 ? '普通线索' : '轻量线索'}</option>)}</select></label>
          </div>
          <label>分类<input value={form.category} onChange={(event) => update('category', event.target.value)} maxLength={40} placeholder="例如：人物身世、世界观、案件线索" /></label>
          <div className="form-row">
            <label>埋入章节<select value={form.plantChapterId} onChange={(event) => update('plantChapterId', event.target.value)}><option value="">暂不指定</option>{chapters.map((chapter) => <option key={chapter.id} value={chapter.id}>第 {chapter.id} 章 · {chapter.title}</option>)}</select></label>
            <label>计划回收章节<select value={form.targetChapterId} onChange={(event) => update('targetChapterId', event.target.value)}><option value="">暂不指定</option>{chapters.map((chapter) => <option key={chapter.id} value={chapter.id}>第 {chapter.id} 章 · {chapter.title}</option>)}</select></label>
          </div>
          <label>实际回收章节<select value={form.resolvedChapterId} onChange={(event) => update('resolvedChapterId', event.target.value)}><option value="">尚未回收</option>{chapters.map((chapter) => <option key={chapter.id} value={chapter.id}>第 {chapter.id} 章 · {chapter.title}</option>)}</select></label>
          {error && <div className="skill-runner-validation" role="alert">{error}</div>}
          <div className="modal-actions">
            <button type="button" className="secondary-button" disabled={loading} onClick={onClose}>取消</button>
            {editing && <button type="button" className="danger-text-button" disabled={loading} onClick={remove}><Trash2 size={15} />删除</button>}
            <button type="submit" className="dark-button" disabled={loading}>{loading ? <LoaderCircle size={16} className="spin" /> : <Check size={16} />}{loading ? '保存中' : editing ? '保存伏笔' : '加入作品'}</button>
          </div>
        </form>
      </div>
    </div>
  )
}

export function MaterialDetailModal({ item, onClose, onInsert, onOpenChapter, onDelete }) {
  const sourcePath = (item.tags || []).find((tag) => String(tag).startsWith('文件:'))?.slice(3)
  return (
    <div className="modal-backdrop material-detail-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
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
  )
}

export function MaterialPicker({ ideas = [], projectId, onClose, onInsert }) {
  const [query, setQuery] = useState('')
  const normalizedQuery = query.trim().toLowerCase()
  const relevant = sortIdeas(ideas.filter((idea) => (!idea.projectId || idea.projectId === projectId)
    && (!normalizedQuery || [idea.title, idea.body, idea.label, idea.folder, ...(idea.tags || [])].join(' ').toLowerCase().includes(normalizedQuery))))

  return (
    <div className="modal-backdrop material-picker-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <div className="material-picker-dialog" role="dialog" aria-modal="true" aria-labelledby="material-picker-title">
        <div className="modal-heading">
          <div>
            <span className="section-overline">写作辅助</span>
            <h2 id="material-picker-title">插入素材</h2>
            <p className="material-picker-subtitle">显示当前作品与全局素材，点击后插入光标位置。</p>
          </div>
          <button type="button" className="icon-button" aria-label="关闭" onClick={onClose}><X size={18} /></button>
        </div>
        <div className="material-picker-search">
          <Search size={16} />
          <input autoFocus value={query} onChange={(event) => setQuery(event.target.value)} placeholder="搜索人物、设定、台词或标签…" />
        </div>
        <div className="material-picker-list">
          {relevant.length ? relevant.map((idea) => (
            <button type="button" key={idea.id} className="material-picker-item" onClick={() => onInsert(idea)}>
              <span className="material-picker-mark">{idea.pinned ? <Pin size={14} /> : <Sparkles size={14} />}</span>
              <span className="material-picker-copy"><strong>{idea.title}</strong><small>{idea.label} · {idea.folder || '未分类'}</small><p>{idea.body}</p></span>
              <ArrowUpRight size={15} />
            </button>
          )) : (
            <div className="empty-state small"><Library size={20} /><p>{ideas.length ? '没有匹配的素材。' : '素材库为空，先去“素材”新增内容。'}</p></div>
          )}
        </div>
      </div>
    </div>
  )
}
