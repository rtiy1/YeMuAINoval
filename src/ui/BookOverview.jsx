import { useEffect, useState } from 'react'
import {
  BookOpen,
  BookPlus,
  Check,
  ChevronRight,
  Download,
  FileText,
  FolderOpen,
  FolderTree,
  LoaderCircle,
  MoreHorizontal,
  PenLine,
  Plus,
  Trash2,
  X,
} from 'lucide-react'
import { isDesktopShell } from '../platform.mjs'
import { formatRelativeTime } from './shared.mjs'
import { ProjectGenreOptions } from './EditorModals.jsx'

export function BookOverview({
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
    <div className="studio-scroll-page">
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
                <PenLine size={15} />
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
    </div>
  )
}

export function Works({ projects = [], onOpen, onNew, onEdit, onDelete, onImport }) {
  const [typeFilter, setTypeFilter] = useState('全部')
  const [statusFilter, setStatusFilter] = useState('全部')
  const [menuOpenId, setMenuOpenId] = useState(null)
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [deleteLoading, setDeleteLoading] = useState(false)
  const types = ['全部', '长篇', '短篇', '参考书']
  const statuses = ['全部', '进行中', '已完结']
  const typeCounts = { 全部: projects.length }
  for (const project of projects) typeCounts[project.type] = (typeCounts[project.type] || 0) + 1
  const statusCounts = {
    全部: projects.length,
    进行中: projects.filter((project) => project.status !== '已完结').length,
    已完结: projects.filter((project) => project.status === '已完结').length,
  }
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

  return (
    <div className="studio-scroll-page">
      <div className="page inner-page">
        <div className="page-heading">
          <div>
            <span className="section-overline">作品空间</span>
            <h1>我的作品</h1>
            <p>所有故事都在这里继续。</p>
          </div>
          <div className="works-heading-actions">
            <button type="button" className="secondary-button" onClick={onImport}><Download size={16} />导入本地文稿</button>
            <button type="button" className="primary-button" onClick={onNew}><BookPlus size={17} />新建作品</button>
          </div>
        </div>
        <div className="works-toolbar">
          <div className="filter-tabs">
            {types.map((type) => (
              <button type="button" key={type} className={typeFilter === type ? 'selected' : ''} onClick={() => setTypeFilter(type)}>
                {type} <span>{typeCounts[type] || 0}</span>
              </button>
            ))}
          </div>
          <div className="filter-tabs">
            {statuses.map((status) => (
              <button type="button" key={status} className={statusFilter === status ? 'selected' : ''} onClick={() => setStatusFilter(status)}>
                {status} <span>{statusCounts[status] || 0}</span>
              </button>
            ))}
          </div>
        </div>
        {filtered.length ? (
          <div className="works-list">
            {filtered.map((project) => (
              <div className="work-row-wrap" key={project.id}>
                <button type="button" className="work-row" onClick={() => onOpen(project)}>
                  <div className={`row-cover ${project.cover}`}><span>{project.title.slice(0, 1)}</span></div>
                  <div className="row-main">
                    <div className="row-title">
                      <h3>{project.title}</h3>
                      <span className="muted-tag">{project.type}</span>
                    </div>
                    <p>{project.genre} · {project.status}</p>
                    <div className="row-progress"><span style={{ width: `${project.progress}%` }} /></div>
                  </div>
                  <div className="row-stat"><strong>{project.words}</strong><span>总字数</span></div>
                  <div className="row-stat"><strong>{project.progress}%</strong><span>完成度</span></div>
                  <div className="row-updated"><span>最近编辑</span><strong>{formatRelativeTime(project.updatedAt, project.updated)}</strong></div>
                  <ChevronRight size={18} />
                </button>
                <button
                  type="button"
                  className="work-row-menu"
                  aria-label="作品操作"
                  title="作品操作"
                  onClick={(event) => { event.stopPropagation(); setMenuOpenId(menuOpenId === project.id ? null : project.id) }}
                >
                  <MoreHorizontal size={16} />
                </button>
                {menuOpenId === project.id && (
                  <div className="chapter-menu work-menu" role="menu">
                    <button type="button" onClick={() => { onEdit(project); setMenuOpenId(null) }}>编辑作品</button>
                    <button type="button" className="danger" onClick={() => { setDeleteTarget(project); setMenuOpenId(null) }}>删除作品</button>
                  </div>
                )}
              </div>
            ))}
          </div>
        ) : (
          <div className="empty-state">
            <div className="empty-state-icon"><BookOpen size={28} /></div>
            <h2>没有匹配的作品</h2>
            <p>调整筛选条件，或新建一本作品开始创作。</p>
            <button type="button" className="primary-button" onClick={onNew}><BookPlus size={17} />新建作品</button>
          </div>
        )}
      </div>

      {deleteTarget && (
        <div className="modal-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && !deleteLoading && setDeleteTarget(null)}>
          <div className="modal" role="dialog" aria-modal="true" aria-labelledby="delete-project-title">
            <div className="modal-heading">
              <div>
                <span className="section-overline">删除作品</span>
                <h2 id="delete-project-title">确认永久删除</h2>
              </div>
              <button type="button" className="icon-button" aria-label="关闭" disabled={deleteLoading} onClick={() => setDeleteTarget(null)}><X size={18} /></button>
            </div>
            <p className="confirm-text">即将删除《{deleteTarget.title}》及其全部章节、正文、编辑历史和关联素材。此操作不可恢复。</p>
            <div className="modal-actions">
              <button type="button" className="secondary-button" disabled={deleteLoading} onClick={() => setDeleteTarget(null)}>取消</button>
              <button type="button" className="dark-button danger-button" disabled={deleteLoading} onClick={confirmDelete}>
                {deleteLoading ? <LoaderCircle size={16} className="spin" /> : <Trash2 size={16} />}
                {deleteLoading ? '删除中' : '永久删除'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
