import { describe, expect, test } from 'bun:test'

const styles = await Bun.file(new URL('./styles.css', import.meta.url)).text()

function ruleBody(selector, from = 0) {
  const selectorStart = styles.indexOf(selector, from)
  expect(selectorStart).toBeGreaterThanOrEqual(0)
  const bodyStart = styles.indexOf('{', selectorStart)
  let depth = 1
  for (let index = bodyStart + 1; index < styles.length; index += 1) {
    if (styles[index] === '{') depth += 1
    if (styles[index] === '}') depth -= 1
    if (depth === 0) return styles.slice(bodyStart + 1, index)
  }
  throw new Error(`Unclosed CSS rule: ${selector}`)
}

describe('editor assistant styles', () => {
  test('keeps a reopen control visible on tablet widths', () => {
    const responsiveWorkspace = styles.indexOf('/* Persistent, resizable editor workspace */')
    expect(responsiveWorkspace).toBeGreaterThanOrEqual(0)
    const collapsed = ruleBody('.editor-page .agent-rail.collapsed', responsiveWorkspace)

    expect(collapsed).toContain('position: absolute')
    expect(collapsed).toContain('display: flex')
    expect(collapsed).not.toContain('display: none')

    // On desktop widths, .assistant-resizer is display:none when collapsed, leaving
    // 4 visible grid children — ensure no 0-width track crushes .agent-rail.collapsed.
    const desktopCollapsedLayout = ruleBody('.editor-page.assistant-hidden .editor-layout', responsiveWorkspace)
    expect(desktopCollapsedLayout).not.toMatch(/\b0(?:px)?\s+4[0-9]px/)
  })

  test('keeps the assistant palette dark-compatible and transcript controls flat', () => {
    const darkAssistant = styles.indexOf('/* The assistant owns denser UI than the editor')
    expect(darkAssistant).toBeGreaterThanOrEqual(0)
    const darkSession = ruleBody('.tui-agent-session,', darkAssistant)
    const flatTool = ruleBody('.yemu-collab-transcript .tv-card')
    const flatChoice = ruleBody('.tui-agent-shell .agent-choice-card')
    const webMode = ruleBody('.agent-mode-trigger.web.active')

    expect(darkSession).toContain('background: var(--tui-panel)')
    expect(flatTool).toContain('background: transparent')
    expect(flatTool).toContain('border: 0')
    expect(flatChoice).toContain('background: transparent')
    expect(webMode).toContain('background: #e9f5ef')
    expect(styles.slice(darkAssistant)).toContain("html[data-theme='dark'] .tui-agent-shell.collapsed .assistant-reopen")
  })

  test('gives transcript prose and tool rows a readable full-width rhythm', () => {
    const row = ruleBody('.yemu-collab-transcript .tr-row')
    const gutter = ruleBody('.yemu-collab-transcript .tr-gutter')
    const markdown = ruleBody('.yemu-collab-transcript .tr-md {')
    const paragraph = ruleBody('.yemu-collab-transcript .tr-md p')
    const inlineQuestion = ruleBody('.yemu-collab-transcript .tr-row--custom .tr-body')
    const mobileCollab = ruleBody('.editor-page .tui-agent-shell .agent-conversation.collab-native')

    expect(row).toContain('display: block')
    expect(row).toContain('padding: 9px 0')
    expect(gutter).toContain('display: none')
    expect(markdown).toContain('font-size: 12.5px')
    expect(markdown).toContain('line-height: 1.82')
    expect(paragraph).toContain('margin: 0 0 12px')
    expect(paragraph).toContain('white-space: normal')
    expect(inlineQuestion).toContain('width: 100%')
    expect(inlineQuestion).toContain('align-self: stretch')
    expect(mobileCollab).toContain('padding: 0')
  })
})

describe('editor outline styles', () => {
  test('removes obsolete outline popup styles', () => {
    expect(styles).not.toMatch(/\.outline-(?:link|modal|list|num|title|state|words)\b/)
  })

  test('preserves the real outline tab and shared dark modal styles', () => {
    expect(ruleBody('.rail-outline-list, .rail-entity-list')).toContain('display: flex')
    const sharedModal = ruleBody("html[data-theme='dark'] :is(.history-item, .smart-outline-item, .import-preview > span)")
    expect(sharedModal).toContain('color: var(--ide-text)')
    expect(sharedModal).toContain('border-color: var(--ide-line)')
    expect(ruleBody("html[data-theme='dark'] .history-item-version {")).toContain('color: var(--night-warm-text)')
  })
})

describe('settings preference styles', () => {
  test('keeps settings content scrollable with theme-aware choices', () => {
    expect(ruleBody('.settings-content {')).toContain('min-height: 0')
    expect(ruleBody('.settings-pane {')).toContain('overflow-y: auto')
    expect(ruleBody('.settings-choice-grid {')).toContain('repeat(3, minmax(0, 1fr))')
    expect(ruleBody('.settings-choice-grid button {')).toContain('background: var(--ide-paper)')
  })

  test('fits the two settings categories and editor options on mobile', () => {
    const mobile = styles.indexOf('@media (max-width: 760px)', styles.indexOf('.settings-model-tabs {'))
    expect(mobile).toBeGreaterThanOrEqual(0)
    expect(ruleBody('.settings-nav {', mobile)).toContain('repeat(2, minmax(0, 1fr))')
    expect(ruleBody('.settings-editor-options {', mobile)).toContain('grid-template-columns: 1fr')
  })
})

describe('desktop workspace layout styles', () => {
  test('matches exact visible grid tracks for all four chapter/assistant visibility states', async () => {
    const workspaceCss = await Bun.file(new URL('./workspace.css', import.meta.url)).text()
    expect(workspaceCss).toContain('.editor-page.chapter-hidden:not(.reading-mode) .chapter-rail')
    expect(workspaceCss).toContain('.editor-page.chapter-hidden:not(.reading-mode):not(.assistant-hidden) .editor-layout')
    expect(workspaceCss).toContain('.editor-page.chapter-hidden.assistant-hidden:not(.reading-mode) .editor-layout')
    expect(workspaceCss).not.toMatch(/grid-template-columns:[^;]*\b0(?:px)?\s+4[0-9]px/)
  })

  test('applies unified Warm Paper & Ink tokens and rebuilt settings studio styles', async () => {
    const workspaceCss = await Bun.file(new URL('./workspace.css', import.meta.url)).text()
    expect(workspaceCss).toContain('--surface-app: #f2efe8')
    expect(workspaceCss).toContain('--surface-raised: #fdfcf9')
    expect(workspaceCss).toContain('--surface-app: #161513')
    expect(workspaceCss).toContain('.settings-dialog.settings-studio-dialog')
    expect(workspaceCss).toContain('.settings-studio-dialog .settings-vendor-picker')
  })
})
