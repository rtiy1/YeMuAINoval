import {
  ArrowUpDown,
  BookMarked,
  BrainCircuit,
  CheckSquare2,
  ChevronDown,
  ChevronRight,
  FileCode2,
  FilePlus2,
  FileText,
  Folder,
  FolderOpen,
  FolderTree,
  List,
  LoaderCircle,
  Moon,
  MoreHorizontal,
  Pin,
  Plus,
  RefreshCw,
  Settings2,
  Sun,
  Tags,
  Trash2,
  UsersRound,
  X,
} from 'lucide-react'
import { isDesktopShell } from '../platform.mjs'
import { countTreeFiles, isReadOnlyWorkspaceFile, workspaceNodeChapterNumber } from '../workspace-tree.mjs'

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
    const chapterNum = workspaceNodeChapterNumber(node)
    const isChapter = chapterNum != null
    const isActive = activeFilePath
      ? activeFilePath === node.path
      : (isChapter && chapterNum === Number(activeChapterId))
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
          {isChapter && <em className="ws-tree-badge">第{chapterNum}章</em>}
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

export function LeftInspector({
  mobileOpen = false,
  onCloseMobile,
  railTab,
  setRailTab,
  isBibleRailTab,
  lastBibleTab,
  railTitle,
  visibleChapters = [],
  displayChapter,
  activeWorkspaceFile,
  draftLoading,
  unfinishedOnly,
  onToggleUnfinishedOnly,
  chapterOrder,
  onToggleChapterOrder,
  menuOpenId,
  setMenuOpenId,
  onSelectChapter,
  onNewChapter,
  onStartRename,
  onToggleChapterCompletion,
  onRequestDeleteChapter,
  workspaceTree = [],
  workspaceTreeLoading = false,
  expandedDirs,
  workspaceRoot = '',
  onToggleDir,
  onRefreshTree,
  onOpenWorkspaceFile,
  onRevealNode,
  onOpenNewFileModal,
  onRequestDeleteDiskFile,
  outlineEntries = [],
  characterIdeas = [],
  termIdeas = [],
  projectForeshadows = [],
  storyMemories = [],
  memoryLoading = false,
  onViewMaterial,
  onOpenIdeaPicker,
  onOpenForeshadowEditor,
  onExtractMemories,
  onEditMemory,
  theme = 'light',
  onToggleTheme,
  onRevealWorkspace,
  onSwitchWorkspace,
  onOpenSettings,
}) {
  const activeMemories = storyMemories.filter((item) => item.status !== 'archived')
  const desktop = isDesktopShell()

  return (
    <aside className={`left-inspector chapter-rail ${mobileOpen ? 'mobile-open' : ''}`}>
      <div className="rail-segment-wrap">
        <div className="rail-segment-bar" role="tablist" aria-label="工作区视图">
          <button
            type="button"
            role="tab"
            aria-selected={railTab === '目录'}
            className={railTab === '目录' ? 'active' : ''}
            onClick={() => setRailTab('目录')}
          >
            <List size={13} />
            <span>目录</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={railTab === '文件'}
            className={railTab === '文件' ? 'active' : ''}
            onClick={() => setRailTab('文件')}
          >
            <FolderOpen size={13} />
            <span>文件</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={isBibleRailTab}
            className={isBibleRailTab ? 'active' : ''}
            onClick={() => setRailTab(isBibleRailTab ? railTab : lastBibleTab)}
          >
            <BookMarked size={13} />
            <span>资料</span>
          </button>
        </div>

        {isBibleRailTab && (
          <div className="rail-subtabs" role="tablist" aria-label="作品资料分类">
            {[
              { label: '大纲', count: outlineEntries.length },
              { label: '人物', count: characterIdeas.length },
              { label: '设定', count: termIdeas.length },
              { label: '伏笔', count: projectForeshadows.length },
              { label: '记忆', count: activeMemories.length },
            ].map(({ label, count }) => (
              <button
                type="button"
                key={label}
                role="tab"
                aria-selected={railTab === label}
                className={railTab === label ? 'active' : ''}
                onClick={() => setRailTab(label)}
              >
                <span>{label}</span>
                {count > 0 && <em>{count}</em>}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="rail-header">
        <strong>{railTitle}</strong>
        <div className="rail-header-actions">
          {railTab === '目录' && <>
            <button type="button" className={`icon-button small ${unfinishedOnly ? 'active' : ''}`} aria-label="只看未完成章节" title={unfinishedOnly ? '显示全部章节' : '只看未完成章节'} onClick={onToggleUnfinishedOnly}><CheckSquare2 size={14} /></button>
            <button type="button" className="icon-button small" aria-label="切换章节排序" title={chapterOrder === 'asc' ? '当前正序，点击倒序' : '当前倒序，点击正序'} onClick={onToggleChapterOrder}><ArrowUpDown size={14} /></button>
          </>}
          {railTab === '文件' && <>
            <button type="button" className="icon-button small" aria-label="刷新工作区目录" title="刷新本地目录" disabled={workspaceTreeLoading} onClick={onRefreshTree}><RefreshCw size={13} className={workspaceTreeLoading ? 'spin' : ''} /></button>
            {desktop && workspaceRoot && (
              <button type="button" className="icon-button small" aria-label="在文件管理器中打开" title="在文件管理器中打开工作区" onClick={onRevealWorkspace}><FolderTree size={13} /></button>
            )}
          </>}
          <button
            type="button"
            className="icon-button small"
            aria-label={railTab === '目录' ? '新建章节' : railTab === '文件' ? '新建本地文件' : railTab === '伏笔' ? '新增伏笔' : railTab === '记忆' ? '整理本章记忆' : '新增资料'}
            title={railTab === '目录' ? '新建章节' : railTab === '文件' ? '新建本地文件' : railTab === '伏笔' ? '新增伏笔' : railTab === '记忆' ? '整理本章记忆' : '新增资料'}
            onClick={() => {
              if (railTab === '目录') onNewChapter?.()
              else if (railTab === '文件') onOpenNewFileModal?.()
              else if (railTab === '伏笔') onOpenForeshadowEditor?.()
              else if (railTab === '记忆') onExtractMemories?.()
              else onOpenIdeaPicker?.()
            }}
          >
            {railTab === '记忆' && memoryLoading ? <LoaderCircle size={14} className="spin" /> : railTab === '文件' ? <FilePlus2 size={14} /> : <Plus size={14} />}
          </button>
          <button type="button" className="icon-button small mobile-rail-close" aria-label="关闭章节目录" onClick={onCloseMobile}><X size={15} /></button>
        </div>
      </div>

      <div className="rail-card">
        {railTab === '目录' && (
          <div className="chapter-list">
            {visibleChapters.map((chapter) => {
              const current = !activeWorkspaceFile && String(chapter.id) === String(displayChapter.id)
              return (
                <div key={chapter.id} className={`chapter-item-wrap ${current ? 'current' : ''}`}>
                  <button type="button" className={`chapter-item ${current ? 'current' : ''}`} onClick={() => onSelectChapter(chapter)} disabled={draftLoading && !current}>
                    <span className="chapter-number">{String(chapter.id).padStart(2, '0')}</span>
                    <span className="chapter-name">{chapter.title}</span>
                    <span className="chapter-words">{chapter.words} 字 · {chapter.state === 'done' ? '已完成' : '草稿'}</span>
                  </button>
                  <button
                    type="button"
                    className="chapter-menu-btn"
                    aria-label="章节操作"
                    title="章节操作"
                    onClick={(event) => { event.stopPropagation(); setMenuOpenId(menuOpenId === chapter.id ? null : chapter.id) }}
                  >
                    <MoreHorizontal size={14} />
                  </button>
                  {menuOpenId === chapter.id && (
                    <div className="chapter-menu" role="menu">
                      <button type="button" onClick={() => onStartRename(chapter)}>重命名</button>
                      <button type="button" onClick={() => void onToggleChapterCompletion(chapter)}>{chapter.state === 'done' ? '恢复为草稿' : '标记为完成'}</button>
                      <button type="button" className="danger" onClick={() => onRequestDeleteChapter(chapter)}>删除</button>
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        )}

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
                onToggleDir={onToggleDir}
                onOpenFile={onOpenWorkspaceFile}
                onRevealNode={onRevealNode}
                onDeleteFile={onRequestDeleteDiskFile}
              />
            ) : (
              <div className="rail-empty-block">
                <FolderOpen size={22} />
                <p>工作区暂无文本文件</p>
                <button type="button" onClick={onOpenNewFileModal}>新建第一个文件</button>
              </div>
            )}
          </div>
        )}

        {railTab === '大纲' && (
          <div className="rail-outline-list">
            {outlineEntries.length ? outlineEntries.map((item, index) => (
              <button type="button" key={item.id} onClick={() => onViewMaterial(item)}>
                <span>{String(index + 1).padStart(2, '0')} · {item.label || '大纲'}</span>
                <strong>{item.title}</strong>
              </button>
            )) : (
              <div className="rail-empty-block"><BookMarked size={22} /><p>还没有已落库的大纲</p><small>让 Agent 生成大纲并确认写入，或在「文件」栏创建大纲文档。</small></div>
            )}
          </div>
        )}

        {railTab === '人物' && (
          <div className="rail-entity-list">
            {characterIdeas.length ? characterIdeas.map((idea) => (
              <button type="button" key={idea.id} onClick={() => onViewMaterial(idea)}>
                <span className="entity-dot coral" />
                <span><strong>{idea.title}</strong><small>{idea.body.slice(0, 42)}</small></span>
              </button>
            )) : (
              <div className="rail-empty-block"><UsersRound size={22} /><p>还没有人物卡</p><button type="button" onClick={onOpenIdeaPicker}>从素材库添加</button></div>
            )}
          </div>
        )}

        {railTab === '设定' && (
          <div className="rail-entity-list">
            {termIdeas.length ? termIdeas.map((idea) => (
              <button type="button" key={idea.id} onClick={() => onViewMaterial(idea)}>
                <span className="entity-dot teal" />
                <span><strong>{idea.title}</strong><small>{idea.body.slice(0, 42)}</small></span>
              </button>
            )) : (
              <div className="rail-empty-block"><Tags size={22} /><p>还没有作品设定</p><button type="button" onClick={onOpenIdeaPicker}>从素材库添加</button></div>
            )}
          </div>
        )}

        {railTab === '记忆' && (
          <div className="rail-memory-list">
            {activeMemories.length ? activeMemories.map((memory) => (
              <button type="button" key={memory.id} className="rail-memory-item" onClick={() => onEditMemory(memory)}>
                <span className={`memory-type-dot ${memory.type}`} />
                <span><strong>{memory.title}</strong><small>{memory.characterName ? `${memory.characterName} · ` : ''}{memory.content.slice(0, 46)}</small></span>
                <em>{memory.importance || 3}</em>
              </button>
            )) : (
              <div className="rail-empty-block"><BrainCircuit size={22} /><p>还没有确认的作品记忆</p><button type="button" onClick={onExtractMemories} disabled={memoryLoading}>{memoryLoading ? '整理中…' : '整理本章记忆'}</button></div>
            )}
          </div>
        )}

        {railTab === '伏笔' && (
          <div className="rail-foreshadow-list">
            {projectForeshadows.length ? projectForeshadows.map((item) => (
              <button type="button" key={item.id} className="rail-foreshadow-item" onClick={() => onOpenForeshadowEditor(item)}>
                <span className={`foreshadow-status-dot ${item.status}`} />
                <span className="rail-foreshadow-copy">
                  <strong>{item.title}</strong>
                  <small>{item.category || '未分类'} · {item.status === 'resolved' ? '已回收' : item.status === 'planted' ? '已埋入' : item.status === 'abandoned' ? '已放弃' : '计划中'}</small>
                </span>
                <span className="foreshadow-importance" title={`重要性 ${item.importance || 3}`}>{item.importance || 3}</span>
              </button>
            )) : (
              <div className="rail-empty-block"><Pin size={22} /><p>还没有登记伏笔</p><button type="button" onClick={() => onOpenForeshadowEditor()}>新增第一个伏笔</button></div>
            )}
          </div>
        )}
      </div>

      <footer className="rail-footer">
        <button
          type="button"
          className="icon-button small"
          aria-label={desktop && workspaceRoot ? '在文件管理器中打开工作区' : '切换本地工作区'}
          title={desktop && workspaceRoot ? '在文件管理器中打开工作区' : '切换本地工作区'}
          onClick={desktop && workspaceRoot ? onRevealWorkspace : onSwitchWorkspace}
        >
          <FolderOpen size={15} />
        </button>
        <button
          type="button"
          className="icon-button small"
          aria-label={theme === 'dark' ? '切换浅色纸墨' : '切换深色夜灯'}
          title={theme === 'dark' ? '切换浅色纸墨' : '切换深色夜灯'}
          onClick={onToggleTheme}
        >
          {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
        </button>
        <button
          type="button"
          className="icon-button small"
          aria-label="打开偏好与模型设置"
          title="偏好与模型设置"
          onClick={onOpenSettings}
        >
          <Settings2 size={15} />
        </button>
      </footer>
    </aside>
  )
}
