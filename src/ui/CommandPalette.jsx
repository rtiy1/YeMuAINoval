import { useEffect, useMemo, useRef, useState } from 'react'
import {
  BarChart3,
  BookOpen,
  Command,
  Download,
  FileCode2,
  FilePlus2,
  FileText,
  FolderOpen,
  FolderTree,
  Library,
  Maximize2,
  Moon,
  Network,
  PanelLeft,
  PanelRight,
  Plus,
  Search,
  Settings2,
  Sparkles,
  Type,
  X,
} from 'lucide-react'
import { api } from '../api'
import { buildCommandPaletteItems } from '../command-palette.mjs'
import { extractWorkspaceTreeNodes } from '../workspace-tree.mjs'

function CommandPaletteIcon({ kind, icon }) {
  if (kind === 'chapter') return <FileText size={15} />
  if (kind === 'file') return <FileCode2 size={15} />
  if (kind === 'idea') return <Sparkles size={15} />
  if (icon === 'plus') return <Plus size={15} />
  if (icon === 'file-plus') return <FilePlus2 size={15} />
  if (icon === 'panel-left') return <PanelLeft size={15} />
  if (icon === 'panel-right') return <PanelRight size={15} />
  if (icon === 'focus') return <Maximize2 size={15} />
  if (icon === 'type') return <Type size={15} />
  if (icon === 'theme') return <Moon size={15} />
  if (icon === 'book') return <BookOpen size={15} />
  if (icon === 'network') return <Network size={15} />
  if (icon === 'library') return <Library size={15} />
  if (icon === 'stats') return <BarChart3 size={15} />
  if (icon === 'download') return <Download size={15} />
  if (icon === 'settings') return <Settings2 size={15} />
  if (icon === 'folder-tree') return <FolderTree size={15} />
  if (icon === 'folder') return <FolderOpen size={15} />
  return <Command size={15} />
}

export function CommandPalette({
  workspaceRoot = '',
  commands = [],
  chapters = [],
  ideas = [],
  onClose,
  onRunCommand,
  onSelectChapter,
  onOpenWorkspaceFile,
  onNavigate,
}) {
  const [query, setQuery] = useState('')
  const [treeNodes, setTreeNodes] = useState([])
  const [activeIndex, setActiveIndex] = useState(0)
  const inputRef = useRef(null)
  const listRef = useRef(null)

  useEffect(() => {
    inputRef.current?.focus()
  }, [])

  useEffect(() => {
    if (!workspaceRoot) return undefined
    let mounted = true
    api.getWorkspaceTree()
      .then((response) => {
        if (mounted) setTreeNodes(extractWorkspaceTreeNodes(response))
      })
      .catch(() => undefined)
    return () => { mounted = false }
  }, [workspaceRoot])

  const palette = useMemo(() => buildCommandPaletteItems({
    commands,
    chapters,
    treeNodes,
    ideas,
    query,
  }), [chapters, commands, ideas, query, treeNodes])

  useEffect(() => {
    setActiveIndex(0)
  }, [query])

  useEffect(() => {
    if (activeIndex >= palette.total && palette.total > 0) {
      setActiveIndex(palette.total - 1)
    }
  }, [activeIndex, palette.total])

  useEffect(() => {
    const activeEl = listRef.current?.querySelector(`[data-palette-index="${activeIndex}"]`)
    if (activeEl && typeof activeEl.scrollIntoView === 'function') {
      activeEl.scrollIntoView({ block: 'nearest' })
    }
  }, [activeIndex])

  function executeItem(item) {
    if (!item) return
    onClose()
    if (item.kind === 'command') {
      onRunCommand?.(item.commandId)
    } else if (item.kind === 'chapter') {
      void onSelectChapter?.(item.chapter)
      onNavigate?.('editor')
    } else if (item.kind === 'file') {
      onOpenWorkspaceFile?.(item.file)
    } else if (item.kind === 'idea') {
      onNavigate?.('library')
    }
  }

  function handleKeyDown(event) {
    if (event.key === 'Escape') {
      event.preventDefault()
      onClose()
      return
    }
    if (!palette.total) return
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      setActiveIndex((index) => (index + 1) % palette.total)
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      setActiveIndex((index) => (index - 1 + palette.total) % palette.total)
    } else if (event.key === 'Enter' && !event.isComposing && !event.nativeEvent?.isComposing) {
      event.preventDefault()
      executeItem(palette.flat[activeIndex] || palette.flat[0])
    }
  }

  return (
    <div className="modal-backdrop search-backdrop" role="presentation" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="search-dialog command-palette-dialog" role="dialog" aria-modal="true" aria-label="命令面板与全局搜索" onKeyDown={handleKeyDown}>
        <div className="search-input-wrap command-palette-input-wrap">
          <Search size={17} />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="输入命令、章节名、工作区文件路径或素材关键词…"
            aria-label="命令面板搜索"
          />
          {query && (
            <button type="button" className="icon-button small" aria-label="清空输入" onClick={() => setQuery('')}>
              <X size={15} />
            </button>
          )}
          <button type="button" className="icon-button small" aria-label="关闭命令面板" onClick={onClose}>
            <X size={17} />
          </button>
        </div>
        <div className="search-results command-palette-results" ref={listRef} role="listbox" aria-label="匹配结果">
          {palette.total === 0 ? (
            <div className="search-hint">没有匹配「{query}」的命令、章节、文件或素材</div>
          ) : (
            palette.groups.map((group) => (
              <div className="search-group command-palette-group" key={group.id}>
                <span className="search-group-label">{group.label}</span>
                {group.items.map((item) => {
                  const selected = item.flatIndex === activeIndex
                  return (
                    <button
                      type="button"
                      key={item.id}
                      role="option"
                      aria-selected={selected}
                      data-palette-index={item.flatIndex}
                      className={`search-result-item command-palette-item ${selected ? 'is-selected' : ''}`}
                      onMouseEnter={() => setActiveIndex(item.flatIndex)}
                      onClick={() => executeItem(item)}
                    >
                      <span className={`command-palette-icon kind-${item.kind}`}>
                        <CommandPaletteIcon kind={item.kind} icon={item.icon} />
                      </span>
                      <span className="command-palette-copy">
                        <span className="search-result-title">{item.title}</span>
                        {item.subtitle && <span className="command-palette-sub">{item.subtitle}</span>}
                      </span>
                      {item.active && <span className="command-palette-active-dot" title="已开启" />}
                      {item.shortcut && <kbd className="command-palette-kbd">{item.shortcut}</kbd>}
                    </button>
                  )
                })}
              </div>
            ))
          )}
        </div>
        <div className="command-palette-footer">
          <span><kbd>↑</kbd><kbd>↓</kbd> 移动</span>
          <span><kbd>↵</kbd> 执行 / 打开</span>
          <span><kbd>Esc</kbd> 关闭</span>
          <span className="command-palette-count">{palette.total} 项</span>
        </div>
      </div>
    </div>
  )
}
