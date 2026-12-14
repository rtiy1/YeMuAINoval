import { useEffect, useRef, useState } from 'react'
import {
  BookPlus,
  Check,
  ChevronDown,
  Folder,
  FolderOpen,
  FolderTree,
  List,
  LoaderCircle,
  LogOut,
  Maximize2,
  Minimize2,
  Moon,
  PanelLeft,
  PanelRight,
  RefreshCw,
  Search,
  Settings2,
  Sun,
  X,
} from 'lucide-react'
import {
  closeDesktopWindow,
  formatShortcut,
  isDesktopShell,
  isMacPlatform,
  minimizeDesktopWindow,
} from '../platform.mjs'
import { ASSISTANT_NAME, PRIMARY_NAV_ITEMS } from './shared.mjs'

export function Titlebar({
  title = '叙事工坊',
  workspaceRoot = '',
  hasWorkspace = false,
  activeSection = 'editor',
  onSelectSection,
  maximized = false,
  showEditorControls = false,
  chapterRailOpen = true,
  assistantOpen = true,
  readingMode = false,
  theme = 'light',
  saveState = null,
  onOpenWorkspace,
  onNewWorkspace,
  onSwitchWorkspace,
  onRevealWorkspace,
  onCloseWorkspace,
  onSaveDraft,
  onToggleChapterRail,
  onToggleReadingMode,
  onToggleAssistant,
  onToggleTheme,
  onOpenSearch,
  onOpenSettings,
  onToggleMaximize,
}) {
  const [menuOpen, setMenuOpen] = useState(false)
  const menuRef = useRef(null)
  const desktop = isDesktopShell()
  const mac = desktop && isMacPlatform()
  const winControls = desktop && !mac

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

  const docStatus = saveState?.status || 'saved'
  const docLoading = Boolean(saveState?.loading)
  const docReadOnly = Boolean(saveState?.readOnly)
  const saveBusy = docStatus === 'saving'
  const statusLabel = docReadOnly
    ? '只读'
    : docLoading
      ? '载入中'
      : ({
        saved: '已保存',
        dirty: '未保存',
        saving: '保存中',
        error: '保存失败',
      }[docStatus] || '已保存')

  return (
    <header
      className={`studio-titlebar ${mac ? 'is-mac' : ''} ${winControls ? 'is-win' : ''}`}
      data-tauri-drag-region={desktop ? 'deep' : undefined}
    >
      <div className="titlebar-left">
        <div className="titlebar-book-anchor" ref={menuRef} data-tauri-drag-region="false">
          <button
            type="button"
            className={`titlebar-book-trigger ${menuOpen ? 'open' : ''}`}
            aria-haspopup="menu"
            aria-expanded={menuOpen}
            title={workspaceRoot || '叙事工坊'}
            onClick={() => setMenuOpen((open) => !open)}
          >
            <span className="titlebar-emblem" aria-hidden="true">叙</span>
            <span className="titlebar-book-name">{title || '叙事工坊'}</span>
            <ChevronDown size={13} className="titlebar-caret" />
          </button>

          {menuOpen && (
            <div className="titlebar-book-menu" role="menu" aria-label="应用菜单">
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
                <span className="titlebar-menu-divider" />
                <button type="button" role="menuitem" onClick={() => { setMenuOpen(false); void onSaveDraft?.() }}>
                  <Check size={14} /><span>保存当前文稿</span><kbd>{formatShortcut('s')}</kbd>
                </button>
                <button type="button" role="menuitem" onClick={() => { setMenuOpen(false); onOpenSearch?.() }}>
                  <Search size={14} /><span>命令面板与全局搜索</span><kbd>{formatShortcut('k')}</kbd>
                </button>
                {showEditorControls && <>
                  <button type="button" role="menuitem" onClick={() => { setMenuOpen(false); onToggleChapterRail?.() }}>
                    <List size={14} /><span>{chapterRailOpen && !readingMode ? '收起章节与资料栏' : '展开章节与资料栏'}</span><kbd>{formatShortcut('b')}</kbd>
                  </button>
                  <button type="button" role="menuitem" onClick={() => { setMenuOpen(false); onToggleAssistant?.() }}>
                    <PanelRight size={14} /><span>{assistantOpen && !readingMode ? `收起${ASSISTANT_NAME} AI` : `展开${ASSISTANT_NAME} AI`}</span>
                  </button>
                  <button type="button" role="menuitem" onClick={() => { setMenuOpen(false); onToggleReadingMode?.() }}>
                    {readingMode ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
                    <span>{readingMode ? '退出专注写作模式' : '专注写作模式'}</span>
                  </button>
                </>}
                <button type="button" role="menuitem" onClick={(event) => { setMenuOpen(false); onToggleTheme?.(event) }}>
                  {theme === 'dark' ? <Sun size={14} /> : <Moon size={14} />}
                  <span>{theme === 'dark' ? '切换浅色纸墨' : '切换深色夜灯'}</span>
                </button>
                <button type="button" role="menuitem" onClick={() => { setMenuOpen(false); onOpenSettings?.() }}>
                  <Settings2 size={14} /><span>偏好与模型设置</span><kbd>{formatShortcut(',')}</kbd>
                </button>
              </>}
              <span className="titlebar-menu-divider" />
              {hasWorkspace && (
                <button type="button" role="menuitem" onClick={() => { setMenuOpen(false); void onCloseWorkspace?.() }}>
                  <X size={14} /><span>关闭当前工作区</span>
                </button>
              )}
              <button type="button" role="menuitem" onClick={() => { setMenuOpen(false); window.location.reload() }}>
                <RefreshCw size={14} /><span>重新加载界面</span><kbd>{formatShortcut('r')}</kbd>
              </button>
              {winControls && (
                <button type="button" role="menuitem" className="danger" onClick={() => { setMenuOpen(false); void closeDesktopWindow() }}>
                  <LogOut size={14} /><span>退出叙事工坊</span><kbd>Alt+F4</kbd>
                </button>
              )}
            </div>
          )}
        </div>

        {showEditorControls && (
          <button
            type="button"
            className={`titlebar-tool-btn ${chapterRailOpen && !readingMode ? 'active' : ''}`}
            data-tauri-drag-region="false"
            aria-pressed={chapterRailOpen && !readingMode}
            aria-label={chapterRailOpen && !readingMode ? '收起章节与资料栏' : '展开章节与资料栏'}
            title={chapterRailOpen && !readingMode ? `收起章节与资料栏 (${formatShortcut('b')})` : `展开章节与资料栏 (${formatShortcut('b')})`}
            onClick={onToggleChapterRail}
          >
            <PanelLeft size={16} strokeWidth={1.75} />
          </button>
        )}
      </div>

      <div className="titlebar-center">
        {hasWorkspace ? (
          <nav className="titlebar-nav-segment" role="tablist" aria-label="创作视图" data-tauri-drag-region="false">
            {PRIMARY_NAV_ITEMS.map(({ id, label, fullLabel }) => (
              <button
                type="button"
                role="tab"
                key={id}
                aria-selected={activeSection === id}
                title={fullLabel}
                className={activeSection === id ? 'active' : ''}
                onClick={() => onSelectSection?.(id)}
              >
                {label}
              </button>
            ))}
          </nav>
        ) : (
          <span className="titlebar-brand-hint">叙事工坊 · 本地创作工作台</span>
        )}
      </div>

      <div className="titlebar-right">
        {hasWorkspace && (
          <button
            type="button"
            className="titlebar-tool-btn"
            data-tauri-drag-region="false"
            aria-label="命令面板与搜索"
            title={`命令面板与搜索 (${formatShortcut('k')})`}
            onClick={onOpenSearch}
          >
            <Search size={15} strokeWidth={1.8} />
          </button>
        )}

        {showEditorControls && (
          <>
            <button
              type="button"
              className={`titlebar-tool-btn ${readingMode ? 'active' : ''}`}
              data-tauri-drag-region="false"
              aria-pressed={readingMode}
              aria-label={readingMode ? '退出专注写作模式' : '专注写作模式'}
              title={readingMode ? '退出专注写作模式' : '专注写作模式'}
              onClick={onToggleReadingMode}
            >
              {readingMode ? <Minimize2 size={15} strokeWidth={1.8} /> : <Maximize2 size={15} strokeWidth={1.8} />}
            </button>
            <button
              type="button"
              className={`titlebar-tool-btn ${assistantOpen && !readingMode ? 'active' : ''}`}
              data-tauri-drag-region="false"
              aria-pressed={assistantOpen && !readingMode}
              aria-label={assistantOpen && !readingMode ? `收起${ASSISTANT_NAME} AI` : `展开${ASSISTANT_NAME} AI`}
              title={assistantOpen && !readingMode ? `收起${ASSISTANT_NAME} AI` : `展开${ASSISTANT_NAME} AI`}
              onClick={onToggleAssistant}
            >
              <PanelRight size={16} strokeWidth={1.75} />
            </button>
            <span
              className={`titlebar-save-status ${docStatus}`}
              title={statusLabel}
              data-tauri-drag-region="false"
            >
              <i aria-hidden="true" />
              <span>{statusLabel}</span>
            </span>
            <button
              type="button"
              className="titlebar-save-btn"
              data-tauri-drag-region="false"
              disabled={docLoading || saveBusy || docReadOnly}
              title={`保存当前文稿 (${formatShortcut('s')})`}
              onClick={() => void onSaveDraft?.()}
            >
              {saveBusy ? <LoaderCircle size={13} className="spin" /> : null}
              <span>{saveBusy ? '保存中' : '保存'}</span>
            </button>
          </>
        )}

        {hasWorkspace && !showEditorControls && (
          <button
            type="button"
            className="titlebar-tool-btn"
            data-tauri-drag-region="false"
            aria-label="打开设置"
            title={`偏好与模型设置 (${formatShortcut(',')})`}
            onClick={onOpenSettings}
          >
            <Settings2 size={15} strokeWidth={1.8} />
          </button>
        )}

        {winControls && (
          <>
            <span className="titlebar-divider" aria-hidden="true" />
            <div className="titlebar-win-controls" data-tauri-drag-region="false">
              <button
                type="button"
                className="titlebar-win-btn"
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
                className="titlebar-win-btn"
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
                className="titlebar-win-btn close"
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
          </>
        )}
      </div>
    </header>
  )
}
