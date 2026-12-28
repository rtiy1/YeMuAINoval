import { describe, expect, test } from 'bun:test'

const tokensCss = await Bun.file(new URL('./styles/tokens.css', import.meta.url)).text()
const studioCss = await Bun.file(new URL('./styles/studio.css', import.meta.url)).text()

function ruleBody(source, selector, from = 0) {
  const selectorStart = source.indexOf(selector, from)
  expect(selectorStart).toBeGreaterThanOrEqual(0)
  const bodyStart = source.indexOf('{', selectorStart)
  let depth = 1
  for (let index = bodyStart + 1; index < source.length; index += 1) {
    if (source[index] === '{') depth += 1
    if (source[index] === '}') depth -= 1
    if (depth === 0) return source.slice(bodyStart + 1, index)
  }
  throw new Error(`Unclosed CSS rule: ${selector}`)
}

describe('Warm Paper & Ink design tokens', () => {
  test('defines WCAG AA Warm Paper light and dark surfaces and collab-web bridges', () => {
    expect(tokensCss).toContain('--surface-app: #efece6')
    expect(tokensCss).toContain('--surface-panel: #f5f2ec')
    expect(tokensCss).toContain('--surface-raised: #fcfbf8')
    expect(tokensCss).toContain('--brand: #246355')

    expect(tokensCss).toContain("html[data-theme='dark']")
    expect(tokensCss).toContain('--surface-app: #151412')
    expect(tokensCss).toContain('--surface-panel: #1c1a17')
    expect(tokensCss).toContain('--surface-raised: #23211d')
    expect(tokensCss).toContain('--brand: #5ec29d')

    // collab-web transcript bridge tokens
    expect(tokensCss).toContain('--fg: var(--text-primary)')
    expect(tokensCss).toContain('--accent: var(--brand)')
  })

  test('respects Apple accessibility media preferences', () => {
    expect(tokensCss).toContain('@media (prefers-reduced-transparency: reduce)')
    expect(tokensCss).toContain('@media (prefers-contrast: more)')
    expect(tokensCss).toContain('@media (prefers-reduced-motion: reduce)')
  })
})

describe('Editor 4-state split view layout', () => {
  test('matches exact visible grid tracks for all four pane visibility states plus focus mode', () => {
    const leftHidden = ruleBody(studioCss, '.editor-page.chapter-hidden:not(.assistant-hidden):not(.reading-mode) .editor-layout')
    const rightHidden = ruleBody(studioCss, '.editor-page.assistant-hidden:not(.chapter-hidden):not(.reading-mode) .editor-layout')
    const bothHidden = ruleBody(studioCss, '.editor-page.chapter-hidden.assistant-hidden:not(.reading-mode) .editor-layout')
    const readingMode = ruleBody(studioCss, '.editor-page.reading-mode .editor-layout')

    expect(leftHidden).toContain('minmax(420px, 1fr)')
    expect(leftHidden).toContain('minmax(320px, var(--assistant-panel-width, 400px))')
    expect(rightHidden).toContain('42px')
    expect(bothHidden).toContain('minmax(0, 1fr) 42px')
    expect(readingMode).toContain('minmax(0, 1fr)')

    // Ensure no legacy 0px + 42px track crush and no !important override traps on .left-inspector
    expect(studioCss).not.toMatch(/grid-template-columns:[^;]*\b0(?:px)?\s+4[0-9]px/)
    expect(studioCss).not.toMatch(/\.chapter-rail\s*\{[^}]*display:\s*flex\s*!important/)
  })

  test('keeps AI header title and reasoning trigger single-line without truncation', () => {
    const agentTitle = ruleBody(studioCss, '.agent-title strong')
    const reasoningTrigger = ruleBody(studioCss, '.agent-control-trigger.reasoning')

    expect(agentTitle).toContain('white-space: nowrap')
    expect(reasoningTrigger).toContain('flex: 0 0 auto')
    expect(reasoningTrigger).toContain('white-space: nowrap')
  })

  test('renders clean editorial transcript rows without terminal gutters', () => {
    const row = ruleBody(studioCss, '.yemu-collab-transcript .tr-row {')
    const gutter = ruleBody(studioCss, '.yemu-collab-transcript .tr-gutter {')

    expect(row).toContain('display: block')
    expect(gutter).toContain('display: none')
  })
})

describe('Unified Titlebar, Settings Studio, and Apple controls', () => {
  test('includes unified Apple titlebar segmented navigation and genuine Apple switch controls', () => {
    expect(studioCss).toContain('.studio-titlebar')
    expect(studioCss).toContain('.titlebar-nav-segment')
    expect(studioCss).toContain('.apple-switch')
    expect(studioCss).toContain('.reasoning-tier-pills')
    expect(studioCss).toContain('.reasoning-tier-summary')
    expect(studioCss).toContain('.apple-range-slider')
    expect(studioCss).toContain('.context-budget-bar')
    expect(studioCss).toContain('.context-preset-grid')
    expect(studioCss).toContain('.skill-platform-popover')
    expect(studioCss).toContain('.settings-dialog.settings-studio-dialog')
    expect(studioCss).toContain('.rail-segment-bar')
    expect(studioCss).toContain('.book-overview-cover span')
    expect(ruleBody(studioCss, '.book-overview-cover span')).toContain('overflow-wrap: anywhere')
  })
})
