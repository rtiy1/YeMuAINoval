import { useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowLeft,
  ArrowUpRight,
  BarChart3,
  BookOpen,
  BookPlus,
  CalendarDays,
  ChevronDown,
  ChevronRight,
  Code2,
  Eye,
  EyeOff,
  FileText,
  Flame,
  Info,
  Library,
  List,
  LoaderCircle,
  LockKeyhole,
  Mail,
  Maximize2,
  MoreHorizontal,
  MousePointer2,
  Network,
  PenLine,
  Pin,
  Plus,
  Redo2,
  Search,
  ShieldCheck,
  Trophy,
  UserRound,
  UsersRound,
  X,
  Zap,
} from 'lucide-react'
import { api } from '../api'
import {
  RELATIONSHIP_KINDS,
  buildRelationshipLayout,
  relationshipEdgeCurve,
  relationshipGraphText,
  relationshipKind,
} from '../relationship-graph.mjs'
import {
  AUTH_QUOTES,
  SOURCE_REPOSITORY_URL,
  formatNumber,
  formatRelativeTime,
  writingLevel,
} from './shared.mjs'

export function RelationshipGraphPage({ projects = [], onNotify, onCreateProject }) {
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
      .filter((node) => `${node.name} ${node.role || ''}`.toLocaleLowerCase('zh-CN').includes(normalizedQuery))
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

  function selectFirstSearchResult(event) {
    if (event.key !== 'Enter' || !matchingNodeIds?.size) return
    const match = positionedNodes.find((node) => matchingNodeIds.has(node.id))
    if (match) setSelectedNodeId(match.id)
  }

  return (
    <div className="studio-scroll-page">
      <div className="page relationship-page">
        <div className="page-heading relationship-page-heading">
          <div className="relationship-heading-copy">
            <span className="section-overline">STORY RELATIONSHIP</span>
            <h1>人物关系图</h1>
            <p>从全局看清人物阵营、情感牵引与冲突脉络，点击角色即可追踪他的关系链。</p>
          </div>
          {projects.length > 1 && (
            <div className="relationship-project-picker">
              <span>当前作品</span>
              <label>
                <BookOpen size={15} />
                <select value={selectedProjectId} onChange={(event) => { setGraph({ nodes: [], edges: [] }); setSelectedProjectId(event.target.value) }} aria-label="选择作品">
                  {projects.map((project) => <option key={project.id} value={project.id}>{project.title}</option>)}
                </select>
                <ChevronDown size={14} />
              </label>
            </div>
          )}
        </div>

        {!projects.length && (
          <section className="relationship-empty-shell">
            <div className="empty-state">
              <div className="empty-state-icon"><Network size={28} /></div>
              <h2>先创建一部作品</h2>
              <p>有了作品和人物设定后，夜雨会在创作过程中持续整理关系网络。</p>
              <button type="button" className="primary-button" onClick={onCreateProject}><BookPlus size={17} />新建作品</button>
            </div>
          </section>
        )}

        {projects.length > 0 && <>
          {!loading && positionedNodes.length > 0 && (
            <div className="relationship-overview-strip" aria-label="关系图概览">
              <article><span><UsersRound size={16} /></span><div><strong>{positionedNodes.length}</strong><small>登场角色</small></div></article>
              <article><span><Network size={16} /></span><div><strong>{edgeRecords.length}</strong><small>人物关系</small></div></article>
              <article><span><Zap size={16} /></span><div><strong>{relationVariety}</strong><small>关系类型</small></div></article>
              <article><span>{relationshipGraphText(coreNode?.name, 1) || '—'}</span><div><strong>{coreNode?.name || '暂无'}</strong><small>网络核心 · {coreNode?.degree || 0} 条连接</small></div></article>
            </div>
          )}

          <section className="relationship-explorer" aria-label={`${selectedProject?.title || '当前作品'}人物关系`}>
            <header className="relationship-explorer-toolbar">
              <div className="relationship-network-title">
                <span className="relationship-live-dot" />
                <div>
                  <strong>关系网络</strong>
                  <small>{graph.updatedAt ? `更新于 ${formatRelativeTime(graph.updatedAt)}` : '由夜雨随创作进度自动维护'}</small>
                </div>
              </div>
              {positionedNodes.length > 0 && (
                <div className="relationship-toolbar-actions">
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
                </div>
              )}
              <button type="button" className="relationship-refresh-button" onClick={() => setReloadVersion((current) => current + 1)} disabled={loading}>
                <Redo2 size={14} className={loading ? 'spin' : ''} />
                <span>刷新</span>
              </button>
            </header>

            {loading && <div className="relationship-loading relationship-loading-panel"><LoaderCircle size={22} className="spin" /><span>正在梳理人物关系…</span></div>}

            {!loading && !positionedNodes.length && (
              <div className="relationship-empty-data">
                <div className="relationship-empty-orbit" aria-hidden="true"><Network size={30} /></div>
                <span className="section-overline">RELATIONSHIP DATA</span>
                <h2>这部作品还没有关系数据</h2>
                <p>在工作台告诉夜雨“分析当前作品的人物关系并更新关系图”，人物与连线就会出现在这里。</p>
                <div><span>01</span>建立人物设定<span>02</span>让夜雨分析关系<span>03</span>随正文自动更新</div>
              </div>
            )}

            {!loading && positionedNodes.length > 0 && <>
              <div className="relationship-filterbar">
                <div className="relationship-relation-filters" role="group" aria-label="筛选关系类型">
                  <button type="button" className={activeRelation === 'all' ? 'active' : ''} onClick={() => setActiveRelation('all')}>
                    全部 <span>{edgeRecords.length}</span>
                  </button>
                  {RELATIONSHIP_KINDS.map((kind) => (
                    <button
                      type="button"
                      key={kind.id}
                      className={`${activeRelation === kind.id ? 'active ' : ''}relation-${kind.id}`}
                      onClick={() => setActiveRelation(kind.id)}
                    >
                      <i />{kind.label}<span>{relationCounts[kind.id] || 0}</span>
                    </button>
                  ))}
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
                          `relation-${record.kind}`,
                          isFilteredOut ? 'is-hidden' : '',
                          isSelectedConnection ? 'is-active' : '',
                          isMuted ? 'is-muted' : '',
                        ].filter(Boolean).join(' ')
                        return (
                          <g key={`${record.edge.source}-${record.edge.target}-${record.index}`} className={edgeClassName}>
                            <path d={record.curve.path} className="relationship-edge-hitarea" />
                            <path d={record.curve.path} className="relationship-edge" />
                            {label && (
                              <g className="relationship-edge-label-wrap" transform={`translate(${record.curve.labelX} ${record.curve.labelY})`}>
                                <rect x={-labelWidth / 2} y="-11" width={labelWidth} height="22" rx="11" className="relationship-edge-label-bg" />
                                <text y="3.5" className="relationship-edge-label" textAnchor="middle">{label}</text>
                              </g>
                            )}
                          </g>
                        )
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
                          `role-${node.roleKind}`,
                          isSelected ? 'is-selected' : '',
                          isMuted ? 'is-muted' : '',
                        ].filter(Boolean).join(' ')
                        return (
                          <g
                            key={node.id}
                            className={nodeClassName}
                            transform={`translate(${node.x} ${node.y})`}
                            role="button"
                            tabIndex="0"
                            aria-label={`${node.name || node.id}${node.role ? `，${node.role}` : ''}，${node.degree} 条关系`}
                            onClick={() => setSelectedNodeId(isSelected ? '' : node.id)}
                            onKeyDown={(event) => {
                              if (event.key === 'Enter' || event.key === ' ') {
                                event.preventDefault()
                                setSelectedNodeId(isSelected ? '' : node.id)
                              }
                            }}
                          >
                            <title>{node.name}{node.role ? ` · ${node.role}` : ''}</title>
                            <rect className="relationship-node-halo" x="-65" y="-34" width="130" height="68" rx="18" />
                            <rect className="relationship-node-card" x="-59" y="-28" width="118" height="56" rx="14" />
                            <circle className="relationship-node-avatar" cx="-35" cy="0" r="16" />
                            <text className="relationship-node-initial" x="-35" y="4" textAnchor="middle">{relationshipGraphText(node.name, 1) || '?'}</text>
                            <text className="relationship-node-name" x="-10" y="-3">{relationshipGraphText(node.name, 6)}</text>
                            <text className="relationship-node-role" x="-10" y="14">{relationshipGraphText(node.role || '身份未标注', 8)}</text>
                            {node.degree > 0 && (
                              <g className="relationship-node-degree">
                                <circle cx="53" cy="-23" r="9" />
                                <text x="53" y="-20" textAnchor="middle">{node.degree}</text>
                              </g>
                            )}
                          </g>
                        )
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

                <aside className={`relationship-detail-panel ${selectedNode ? 'has-selection' : ''}`}>
                  {selectedNode ? <>
                    <div className="relationship-detail-heading">
                      <span className={`relationship-detail-avatar role-${selectedNode.roleKind}`}>{relationshipGraphText(selectedNode.name, 1)}</span>
                      <div><small>已选择人物</small><h2>{selectedNode.name}</h2><p>{selectedNode.role || '身份暂未标注'}</p></div>
                      <button type="button" className="icon-button small" onClick={() => setSelectedNodeId('')} aria-label="关闭人物详情"><X size={15} /></button>
                    </div>
                    <div className="relationship-detail-metrics">
                      <div><strong>{selectedConnections.length}</strong><span>直接关系</span></div>
                      <div><strong>{selectedKinds.size}</strong><span>关系类型</span></div>
                    </div>
                    <div className="relationship-connection-heading"><strong>关系链</strong><span>{selectedConnections.length}</span></div>
                    <div className="relationship-connection-list">
                      {selectedConnections.map((connection) => {
                        const kind = relationKindById.get(connection.kind)
                        return (
                          <button
                            type="button"
                            key={`${connection.edge.source}-${connection.edge.target}-${connection.index}`}
                            className={`relation-${connection.kind}`}
                            onClick={() => setSelectedNodeId(connection.otherNode.id)}
                          >
                            <span><strong>{connection.otherNode.name}</strong><small>{connection.edge.label || kind?.label || '人物关系'}</small></span>
                            <ChevronRight size={14} />
                          </button>
                        )
                      })}
                      {!selectedConnections.length && <p className="relationship-no-connections">暂时没有与其他人物建立直接关系。</p>}
                    </div>
                  </> : <>
                    <div className="relationship-overview-heading">
                      <span className="section-overline">NETWORK OVERVIEW</span>
                      <h2>关系概览</h2>
                      <p>选择画布中的人物，查看与他直接相关的角色和关系。</p>
                    </div>
                    {coreNode && (
                      <button type="button" className="relationship-core-person" onClick={() => setSelectedNodeId(coreNode.id)}>
                        <span className="relationship-detail-avatar">{relationshipGraphText(coreNode.name, 1)}</span>
                        <div><small>当前网络核心</small><strong>{coreNode.name}</strong><em>{coreNode.role || '角色'} · {coreNode.degree} 条关系</em></div>
                        <ChevronRight size={15} />
                      </button>
                    )}
                    <div className="relationship-distribution">
                      <div className="relationship-connection-heading"><strong>关系构成</strong><span>{edgeRecords.length}</span></div>
                      {RELATIONSHIP_KINDS.map((kind) => {
                        const count = relationCounts[kind.id] || 0
                        const percentage = edgeRecords.length ? Math.round((count / edgeRecords.length) * 100) : 0
                        return (
                          <button type="button" key={kind.id} className={`relation-${kind.id}`} onClick={() => setActiveRelation(kind.id)}>
                            <span>{kind.label}<em>{count}</em></span>
                            <b><i style={{ width: `${percentage}%` }} /></b>
                          </button>
                        )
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
    </div>
  )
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
    onSubmit({
      label,
      title: title.trim(),
      body: body.trim() || '记录下此刻的想法。',
      projectId: projectId || null,
      folder: folder.trim() || '未分类',
      tags: tags.split(/[,，]/).map((tag) => tag.trim()).filter(Boolean),
      pinned,
    })
  }

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <div className="modal material-modal" role="dialog" aria-modal="true">
        <div className="modal-heading">
          <div>
            <span className="section-overline">{idea ? '编辑创作素材' : '收集创作素材'}</span>
            <h2>{idea ? '编辑素材卡' : '新素材卡'}</h2>
          </div>
          <button type="button" className="icon-button" aria-label="关闭" onClick={onClose}><X size={18} /></button>
        </div>
        <form onSubmit={submit}>
          <label>
            类型
            <div className="idea-label-row">
              {labels.map((item) => (
                <button type="button" key={item} className={label === item ? 'selected' : ''} onClick={() => setLabel(item)}>{item}</button>
              ))}
            </div>
          </label>
          <label>标题<input name="title" autoFocus value={title} onChange={(event) => setTitle(event.target.value)} placeholder="一句话概括这条素材" maxLength={160} /></label>
          <label>内容<textarea name="body" value={body} onChange={(event) => setBody(event.target.value)} placeholder="人物小传、世界观规则、剧情片段或灵感正文…" rows={7} maxLength={10000} /></label>
          <div className="form-row">
            <label>目录<input value={folder} onChange={(event) => setFolder(event.target.value)} placeholder="例如：核心人物" maxLength={40} /></label>
            <label>关联作品<select value={projectId} onChange={(event) => setProjectId(event.target.value)}><option value="">全局素材</option>{projects.map((project) => <option key={project.id} value={project.id}>{project.title}</option>)}</select></label>
          </div>
          <label>标签<input value={tags} onChange={(event) => setTags(event.target.value)} placeholder="逗号分隔，例如：女主，秘密，第一卷" /></label>
          <label className="material-pin-toggle"><input type="checkbox" checked={pinned} onChange={(event) => setPinned(event.target.checked)} /><span><Pin size={14} />置顶这条素材</span></label>
          <div className="modal-actions">
            {idea && <button type="button" className="secondary-button danger-button" onClick={onDelete}>删除</button>}
            <button type="button" className="secondary-button" onClick={onClose}>取消</button>
            <button type="submit" className="dark-button">{idea ? '保存' : '创建'}</button>
          </div>
        </form>
      </div>
    </div>
  )
}

export function LibraryView({ ideas = [], onCreate, onEditIdea, onDeleteIdea, projects = [] }) {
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

  return (
    <div className="studio-scroll-page">
      <div className="page inner-page">
        <div className="page-heading">
          <div>
            <span className="section-overline">创作知识库</span>
            <h1>素材与灵感</h1>
            <p>集中管理人物、设定、剧情锚点与随手灵感。</p>
          </div>
          <button type="button" className="primary-button" onClick={() => setCreateOpen(true)}><Plus size={17} />新增素材</button>
        </div>

        <div className="library-toolbar material-toolbar">
          <div className="library-search">
            <Search size={16} />
            <input type="text" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="搜索标题、正文、目录或标签…" aria-label="搜索素材" />
          </div>
          {projects.length > 1 && (
            <select className="material-project-filter" value={projectFilter} onChange={(event) => setProjectFilter(event.target.value)} aria-label="按作品筛选">
              <option value="">全部作品</option>
              {projects.map((project) => <option key={project.id} value={project.id}>{project.title}</option>)}
            </select>
          )}
          <button type="button" className={`material-pin-filter ${pinnedOnly ? 'selected' : ''}`} onClick={() => setPinnedOnly((value) => !value)}>
            <Pin size={14} />只看置顶
          </button>
        </div>

        <div className="material-filter-row">
          <div className="filter-tabs">
            {labels.map((label) => (
              <button type="button" key={label} className={labelFilter === label ? 'selected' : ''} onClick={() => setLabelFilter(label)}>
                {label}<span>{label === '全部' ? ideas.length : ideas.filter((idea) => idea.label === label).length}</span>
              </button>
            ))}
          </div>
          <span className="tiny-meta">{filtered.length} / {ideas.length} 条素材</span>
        </div>

        {filtered.length ? (
          <div className="idea-grid material-grid">
            {filtered.map((idea) => {
              const project = projects.find((item) => item.id === idea.projectId)
              return (
                <button type="button" className={`idea-card material-card ${idea.pinned ? 'pinned' : ''}`} key={idea.id} onClick={() => setEditTarget(idea)}>
                  <div className="idea-card-top">
                    <span>{idea.label} · {idea.folder || '未分类'}</span>
                    {idea.pinned ? <Pin size={14} /> : <MoreHorizontal size={15} />}
                  </div>
                  <h3>{idea.title}</h3>
                  <p>{idea.body}</p>
                  {(idea.tags || []).length > 0 && (
                    <div className="material-tags">{idea.tags.map((tag) => <span key={tag}>#{tag}</span>)}</div>
                  )}
                  <div className="idea-card-foot">
                    <span>{project?.title || '全局素材'} · {formatRelativeTime(idea.updatedAt || idea.createdAt, '刚刚')}</span>
                    <ArrowUpRight size={15} />
                  </div>
                </button>
              )
            })}
          </div>
        ) : (
          <div className="empty-state">
            <div className="empty-state-icon"><Library size={28} /></div>
            <h2>{ideas.length ? '没有匹配的素材' : '素材库还是空的'}</h2>
            <p>{ideas.length ? '调整关键词或筛选条件再试试。' : '先记录一个人物、一条设定或一句突然出现的台词。'}</p>
            {!ideas.length && <button type="button" className="primary-button" onClick={() => setCreateOpen(true)}><Plus size={17} />新增第一条素材</button>}
          </div>
        )}
      </div>

      {createOpen && <IdeaModal projects={projects} onClose={() => setCreateOpen(false)} onSubmit={(data) => { onCreate(data); setCreateOpen(false) }} />}
      {editTarget && <IdeaModal projects={projects} idea={editTarget} onClose={() => setEditTarget(null)} onSubmit={(data) => { onEditIdea(editTarget, data); setEditTarget(null) }} onDelete={() => { setDeleteTarget(editTarget); setEditTarget(null) }} />}
      {deleteTarget && (
        <div className="modal-backdrop" role="presentation" onMouseDown={(event) => event.target === event.currentTarget && setDeleteTarget(null)}>
          <div className="modal" role="dialog" aria-modal="true">
            <div className="modal-heading">
              <div><span className="section-overline">删除素材</span><h2>确认删除</h2></div>
              <button type="button" className="icon-button" aria-label="关闭" onClick={() => setDeleteTarget(null)}><X size={18} /></button>
            </div>
            <p className="confirm-text">确定删除《{deleteTarget.title}》吗？</p>
            <div className="modal-actions">
              <button type="button" className="secondary-button" onClick={() => setDeleteTarget(null)}>取消</button>
              <button type="button" className="dark-button danger-button" onClick={() => { onDeleteIdea(deleteTarget); setDeleteTarget(null) }}>删除</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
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

  return (
    <div className="writing-calendar">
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
  )
}

function WritingPulse({ stats }) {
  const daily = stats?.daily?.length ? stats.daily : Array.from({ length: 7 }, (_, index) => ({ date: `empty-${index}`, words: 0 }))
  const maxWords = Math.max(...daily.map((item) => Number(item.words) || 0), 1)
  const growth = stats?.growthPercent
  const firstDate = /^\d{4}-\d{2}-\d{2}$/.test(daily[0]?.date || '') ? new Date(`${daily[0].date}T00:00:00`) : null
  const lastDate = /^\d{4}-\d{2}-\d{2}$/.test(daily.at(-1)?.date || '') ? new Date(`${daily.at(-1).date}T00:00:00`) : null

  return (
    <div className="pulse-panel">
      <div className="section-heading compact">
        <div>
          <span className="section-overline">本周写作</span>
          <h2>{stats?.weekWords ? '保持住这个节奏' : '从今天开始积累'}</h2>
        </div>
        <span className="tiny-meta">活跃 {stats?.activeDays || 0} 天</span>
      </div>
      <div className="pulse-number">
        <strong>{formatNumber(stats?.weekWords)}</strong>
        <span>字</span>
        {growth != null && (
          <em className={growth < 0 ? 'negative' : ''}>
            <ArrowUpRight size={13} />{growth > 0 ? '+' : ''}{growth}%
          </em>
        )}
      </div>
      <div className="bar-chart" aria-label="近七天写作字数图表">
        {daily.map((item, index) => (
          <span
            key={item.date}
            style={{ height: `${Math.max(6, Math.round((Number(item.words || 0) / maxWords) * 100))}%` }}
            className={index === daily.length - 1 ? 'today' : ''}
            title={`${item.date} · ${formatNumber(item.words)} 字`}
          />
        ))}
      </div>
      <div className="chart-labels">
        <span>{firstDate ? `${firstDate.getMonth() + 1}/${firstDate.getDate()}` : '7 天前'}</span>
        <span>今天</span>
        <span>{lastDate ? `${lastDate.getMonth() + 1}/${lastDate.getDate()}` : '今天'}</span>
      </div>
    </div>
  )
}

export function WritingStats({ stats, projects = [] }) {
  const rankedProjects = [...projects]
    .sort((left, right) => Number(String(right.words || '0').replaceAll(',', '')) - Number(String(left.words || '0').replaceAll(',', '')))
    .slice(0, 5)
  const metricCards = [
    { label: '累计字数', value: formatNumber(stats?.totalWords), suffix: '字', icon: FileText, tone: 'coral' },
    { label: '本月写作', value: formatNumber(stats?.monthWords), suffix: '字', icon: CalendarDays, tone: 'teal' },
    { label: '今日新增', value: formatNumber(stats?.todayWords), suffix: '字', icon: PenLine, tone: 'teal' },
    { label: '作品数量', value: formatNumber(stats?.projectCount), suffix: '部', icon: BookOpen, tone: 'yellow' },
    { label: '章节总数', value: formatNumber(stats?.chapterCount), suffix: '章', icon: List, tone: 'teal' },
    { label: '写作日均', value: formatNumber(stats?.averageWordsPerWritingDay), suffix: '字', icon: BarChart3, tone: 'coral' },
  ]

  return (
    <div className="studio-scroll-page">
      <div className="page inner-page analytics-page">
        <div className="page-heading analytics-heading">
          <div>
            <span className="section-overline">WRITING INSIGHTS</span>
            <h1>写作统计</h1>
            <p>每一次保存都算数。这里记录你的创作节奏，而不只是最终字数。</p>
          </div>
          <div className="analytics-period"><CalendarDays size={16} /><span>过去 365 天</span></div>
        </div>

        <section className="writing-calendar-card">
          <div className="calendar-summary">
            <div className="writing-days-total">
              <small>累计写作</small>
              <div><strong>{formatNumber(stats?.totalWritingDays)}</strong><span>天</span></div>
              <p>{stats?.firstWritingDate ? `从 ${stats.firstWritingDate.replaceAll('-', '.')} 开始记录` : '从今天开始留下第一格'}</p>
            </div>
            <div className="streak-summary">
              <div><span className="streak-icon current"><Flame size={18} /></span><p><small>当前连续</small><strong>{formatNumber(stats?.currentStreak)} 天</strong></p></div>
              <div><span className="streak-icon best"><Trophy size={18} /></span><p><small>最长连续</small><strong>{formatNumber(stats?.longestStreak)} 天</strong></p></div>
            </div>
          </div>
          <WritingCalendar days={stats?.calendar || []} />
        </section>

        <section className="analytics-metrics" aria-label="写作指标">
          {metricCards.map(({ label, value, suffix, icon: Icon, tone }) => (
            <article className="analytics-metric-card" key={label}>
              <span className={`metric-icon ${tone}`}><Icon size={17} /></span>
              <small>{label}</small>
              <div><strong>{value}</strong><span>{suffix}</span></div>
            </article>
          ))}
        </section>

        <div className="analytics-detail-grid">
          <WritingPulse stats={stats} />
          <section className="project-ranking">
            <div className="section-heading compact">
              <div><span className="section-overline">作品贡献</span><h2>字数分布</h2></div>
              <span className="tiny-meta">{projects.length} 部作品</span>
            </div>
            <div className="ranking-list">
              {rankedProjects.length ? rankedProjects.map((project, index) => {
                const words = Number(String(project.words || '0').replaceAll(',', ''))
                const share = stats?.totalWords ? Math.round((words / stats.totalWords) * 100) : 0
                return (
                  <div className="ranking-item" key={project.id}>
                    <span className="ranking-index">{String(index + 1).padStart(2, '0')}</span>
                    <span className={`mini-cover ${project.cover}`}>{project.title.slice(0, 1)}</span>
                    <div><strong>{project.title}</strong><span><i style={{ width: `${share}%` }} /></span></div>
                    <p><strong>{formatNumber(words)}</strong><small>字</small></p>
                  </div>
                )
              }) : (
                <div className="empty-state small"><BookOpen size={21} /><p>创建第一部作品后，这里会显示字数贡献。</p></div>
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  )
}

export function AuthScreen({ mode, error, onModeChange, onSubmit }) {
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
  const quote = AUTH_QUOTES[quoteIndex]

  useEffect(() => {
    const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches
    if (reduceMotion) return undefined
    const timer = window.setInterval(() => setQuoteIndex((current) => (current + 1) % AUTH_QUOTES.length), 6200)
    return () => window.clearInterval(timer)
  }, [])

  useEffect(() => {
    if (verificationCooldown <= 0) return undefined
    const timer = window.setTimeout(() => setVerificationCooldown((seconds) => Math.max(0, seconds - 1)), 1000)
    return () => window.clearTimeout(timer)
  }, [verificationCooldown])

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

  return (
    <main className="auth-page">
      <section className="auth-brand-panel">
        <div className="auth-brand">
          <div className="brand-mark"><span>叙</span></div>
          <div><strong>叙事工坊</strong><div className="tiny-meta">STORY STUDIO</div></div>
        </div>
        <div className="auth-quote" aria-live="polite">
          <span className="section-overline">今日摘句 · {quote.title}</span>
          <blockquote>{quote.text}</blockquote>
          <span className="tiny-meta">{quote.chapter} · {quote.title}</span>
        </div>
        <p className="tiny-meta">叙事工坊 · 你的故事只属于你</p>
      </section>

      <section className="auth-form-panel">
        <div className="auth-form-wrap">
          <div className="auth-mode" aria-label="认证方式">
            <button type="button" className={isLogin ? 'active' : ''} onClick={() => onModeChange('login')}>登录</button>
            <button type="button" className={isRegister ? 'active' : ''} onClick={() => onModeChange('register')}>注册</button>
          </div>
          <form className="auth-form" onSubmit={submit}>
            {isRegister && <label><span>昵称</span><div className="auth-input"><UserRound size={16} /><input name="name" placeholder="你的创作者昵称" required maxLength="40" /></div></label>}
            {!isReset && <label><span>邮箱</span><div className="auth-input"><Mail size={16} /><input ref={isRegister ? emailInputRef : null} name="email" type="email" placeholder="name@example.com" required maxLength="160" /></div></label>}
            {isRegister && (
              <label>
                <span>邮箱验证码</span>
                <div className="auth-input">
                  <ShieldCheck size={16} />
                  <input name="verificationCode" inputMode="numeric" pattern="[0-9]{6}" placeholder="6 位验证码" required maxLength="6" />
                  <button type="button" className="text-button" disabled={sendingVerificationCode || verificationCooldown > 0} onClick={requestVerificationCode}>
                    {sendingVerificationCode ? '发送中' : verificationCooldown > 0 ? `${verificationCooldown}s` : '获取验证码'}
                  </button>
                </div>
              </label>
            )}
            {!isForgot && (
              <label>
                <span>{isReset ? '新密码' : '密码'}</span>
                <div className="auth-input">
                  <LockKeyhole size={16} />
                  <input name="password" type={showPassword ? 'text' : 'password'} placeholder="至少 8 个字符" required minLength="8" maxLength="128" />
                  <button type="button" onClick={() => setShowPassword((v) => !v)} aria-label="切换密码显示">{showPassword ? <EyeOff size={15} /> : <Eye size={15} />}</button>
                </div>
              </label>
            )}
            {(isRegister || isReset) && (
              <label>
                <span>确认密码</span>
                <div className="auth-input">
                  <LockKeyhole size={16} />
                  <input name="confirmPassword" type={showConfirmPassword ? 'text' : 'password'} placeholder="再次输入密码" required minLength="8" maxLength="128" />
                  <button type="button" onClick={() => setShowConfirmPassword((v) => !v)} aria-label="切换确认密码显示">{showConfirmPassword ? <EyeOff size={15} /> : <Eye size={15} />}</button>
                </div>
              </label>
            )}
            {(localError || error) && <div className="auth-error" role="alert">{localError || error}</div>}
            {notice && <div className="modal-note" role="status">{notice}</div>}
            <button className="auth-submit" disabled={submitting} type="submit">
              {submitting ? <LoaderCircle size={16} className="spin" /> : <ArrowUpRight size={16} />}
              {isRegister ? '创建账号' : isForgot ? '发送重置邮件' : isReset ? '保存新密码' : '进入工作台'}
            </button>
            {(isForgot || isReset) && <button className="text-button" type="button" onClick={() => onModeChange('login')}><ArrowLeft size={14} />返回登录</button>}
          </form>
          <p className="tiny-meta"><a href={SOURCE_REPOSITORY_URL} target="_blank" rel="noreferrer"><Code2 size={12} /> 源代码 · MIT</a></p>
        </div>
      </section>
    </main>
  )
}
