import { useState } from 'react'
import {
  ArrowLeft,
  FolderOpen,
  FolderTree,
  LoaderCircle,
  Plus,
  X,
} from 'lucide-react'
import { formatShortcut, isDesktopShell, pickWorkspaceFolder } from '../platform.mjs'
import { formatNumber } from './shared.mjs'

export function DesktopDropOverlay() {
  return (
    <div className="desktop-drop-overlay" role="status" aria-live="polite">
      <div className="desktop-drop-card">
        <FolderOpen size={28} strokeWidth={1.7} />
        <strong>松开鼠标打开作品工作区</strong>
        <span>支持拖入作品文件夹或其中的 Markdown 文件</span>
      </div>
    </div>
  )
}

export function WorkspacePicker({
  recent = [],
  error = '',
  busy = false,
  canCancel = false,
  isDragging = false,
  onOpen,
  onCancel,
  onRemoveRecent,
  onRevealRecent,
}) {
  const [path, setPath] = useState('')
  const desktop = isDesktopShell()

  return (
    <div className="workspace-picker">
      <div className="workspace-picker-inner">
        {canCancel && (
          <div className="workspace-picker-top">
            <button type="button" className="secondary-button" disabled={busy} onClick={onCancel}>
              <ArrowLeft size={15} />
              返回当前工作区
            </button>
          </div>
        )}

        <div className="workspace-picker-brand">
          <span className="brand-mark"><span>叙</span></span>
          <div>
            <h1>叙事工坊</h1>
            <p>打开一个本地文件夹开始写作。文件夹里的 Markdown 就是你的作品，可随时用任何编辑器协同修改。</p>
          </div>
        </div>

        <form
          className="workspace-open-form"
          onSubmit={(event) => {
            event.preventDefault()
            if (!path.trim() || busy) return
            onOpen({ path: path.trim() })
          }}
        >
          {desktop ? (
            <div className="workspace-desktop-open">
              <button
                type="button"
                className="primary-button"
                disabled={busy}
                onClick={async () => {
                  const selected = await pickWorkspaceFolder({ title: '选择作品工作区', buttonLabel: '打开' })
                  if (selected) onOpen({ path: selected })
                }}
              >
                {busy ? <LoaderCircle size={16} className="spin" /> : <FolderOpen size={16} />}
                选择文件夹…
              </button>
              <button
                type="button"
                className="secondary-button"
                disabled={busy}
                onClick={async () => {
                  const selected = await pickWorkspaceFolder({ title: '选择新建作品所在文件夹', buttonLabel: '新建并打开' })
                  if (selected) onOpen({ path: selected, create: true })
                }}
              >
                <Plus size={16} />
                新建作品
              </button>
            </div>
          ) : (
            <>
              <label>
                <span>工作区路径</span>
                <input
                  value={path}
                  onChange={(event) => setPath(event.target.value)}
                  placeholder="例如 D:\Novels\我的小说 或 /Users/你/Documents/我的小说"
                  spellCheck={false}
                  disabled={busy}
                />
              </label>
              <button type="submit" className="primary-button" disabled={busy || !path.trim()}>
                {busy ? <LoaderCircle size={16} className="spin" /> : <FolderOpen size={16} />}
                打开
              </button>
              <button
                type="button"
                className="secondary-button"
                disabled={busy || !path.trim()}
                onClick={() => onOpen({ path: path.trim(), create: true })}
              >
                <Plus size={16} />
                新建作品
              </button>
            </>
          )}
        </form>

        {desktop && (
          <p className="workspace-picker-hint">提示：也可以直接将作品文件夹拖入此窗口，或按 {formatShortcut('o')} 打开。</p>
        )}
        {error && <p className="workspace-error">{error}</p>}

        <div className="workspace-recent">
          <h2>最近打开</h2>
          {recent.length ? (
            <ul>
              {recent.map((item) => {
                const missing = item.exists === false
                const titleText = item.title || item.path
                const initial = String(titleText).trim().slice(0, 1) || '书'
                const hasStats = !missing && (Number.isFinite(Number(item.chapterCount)) || Number.isFinite(Number(item.totalWords)))
                return (
                  <li key={item.path} className={`workspace-recent-row ${missing ? 'is-missing' : ''}`}>
                    <button
                      type="button"
                      className="workspace-recent-open"
                      onClick={() => onOpen({ path: item.path })}
                      disabled={busy || missing}
                      title={missing ? `目录不存在或已移动：${item.path}` : `打开 ${titleText}`}
                    >
                      <span className="workspace-recent-badge" aria-hidden="true">{initial}</span>
                      <span className="workspace-recent-copy">
                        <span className="workspace-recent-title-line">
                          <strong>{titleText}</strong>
                          {missing ? (
                            <em className="workspace-recent-pill missing">目录不存在</em>
                          ) : (
                            <>
                              {item.genre && <em className="workspace-recent-pill genre">{item.genre}</em>}
                              {hasStats && (
                                <em className="workspace-recent-pill stats">
                                  {item.chapterCount || 0} 章 · {formatNumber(item.totalWords || 0)} 字
                                </em>
                              )}
                            </>
                          )}
                        </span>
                        <small>{item.path}</small>
                      </span>
                    </button>
                    <div className="workspace-recent-actions">
                      {desktop && !missing && typeof onRevealRecent === 'function' && (
                        <button
                          type="button"
                          className="workspace-recent-action"
                          title="在文件管理器中打开"
                          aria-label={`在文件管理器中打开 ${titleText}`}
                          disabled={busy}
                          onClick={() => onRevealRecent(item.path)}
                        >
                          <FolderTree size={14} />
                        </button>
                      )}
                      {typeof onRemoveRecent === 'function' && (
                        <button
                          type="button"
                          className="workspace-recent-remove"
                          title="从最近列表移除"
                          aria-label={`移除 ${titleText}`}
                          disabled={busy}
                          onClick={() => onRemoveRecent(item.path)}
                        >
                          <X size={14} />
                        </button>
                      )}
                    </div>
                  </li>
                )
              })}
            </ul>
          ) : (
            <p className="workspace-empty-hint">还没有打开过工作区。</p>
          )}
        </div>
      </div>
      {isDragging && <DesktopDropOverlay />}
    </div>
  )
}
