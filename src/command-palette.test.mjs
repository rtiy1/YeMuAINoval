import test from 'node:test'
import assert from 'node:assert/strict'

import { buildCommandPaletteItems, flattenWorkspaceTreeFiles } from './command-palette.mjs'

const sampleTree = [
  {
    type: 'directory',
    name: '正文',
    path: '正文',
    children: [
      { type: 'file', name: '第001章_初遇.md', path: '正文/第001章_初遇.md', chapter: { number: 1, title: '初遇' } },
    ],
  },
  {
    type: 'directory',
    name: '设定',
    path: '设定',
    children: [
      {
        type: 'directory',
        name: '角色',
        path: '设定/角色',
        children: [
          { type: 'file', name: '林晚.md', path: '设定/角色/林晚.md' },
        ],
      },
    ],
  },
  { type: 'file', name: 'yemu.json', path: 'yemu.json' },
]

const sampleCommands = [
  { id: 'new-chapter', title: '新建章节', subtitle: '在当前作品末尾添加新章节', keywords: 'chapter add' },
  { id: 'toggle-theme', title: '切换夜间/日间模式', subtitle: '即时切换外观主题', keywords: 'dark light theme' },
  { id: 'focus-mode', title: '切换专注写作模式', subtitle: '隐藏侧栏，专注正文', keywords: 'reading zen focus' },
]

const sampleChapters = [
  { id: 1, title: '初遇', words: '2,340', state: 'done' },
  { id: 2, title: '雨夜归来', words: '820', state: 'current' },
]

const sampleIdeas = [
  { id: 'i1', title: '潮汐法阵', label: '世界观', folder: '设定', body: '满月时潮汐能量翻倍。', tags: ['法阵'] },
]

test('flattenWorkspaceTreeFiles extracts nested disk files with folder labels', () => {
  const files = flattenWorkspaceTreeFiles(sampleTree)
  assert.deepEqual(files.map((item) => item.path), [
    '正文/第001章_初遇.md',
    '设定/角色/林晚.md',
    'yemu.json',
  ])
  assert.equal(files[0].chapterNumber, 1)
  assert.equal(files[1].folder, '设定/角色')
  assert.equal(files[2].folder, '根目录')
})

test('buildCommandPaletteItems shows default grouped items when query is empty and deduplicates chapters from files', () => {
  const result = buildCommandPaletteItems({
    commands: sampleCommands,
    chapters: sampleChapters,
    treeNodes: sampleTree,
    ideas: sampleIdeas,
    query: '',
  })
  assert.deepEqual(result.groups.map((group) => group.id), ['commands', 'chapters', 'files', 'ideas'])
  const fileGroup = result.groups.find((group) => group.id === 'files')
  assert.deepEqual(fileGroup.items.map((item) => item.file.path), ['设定/角色/林晚.md', 'yemu.json'])
  assert.equal(result.total, result.flat.length)
  assert.deepEqual(result.flat.map((item) => item.flatIndex), result.flat.map((_, idx) => idx))
})

test('buildCommandPaletteItems matches across commands, chapters, files, and ideas using multi-token queries', () => {
  const byFile = buildCommandPaletteItems({
    commands: sampleCommands,
    chapters: sampleChapters,
    treeNodes: sampleTree,
    ideas: sampleIdeas,
    query: '角色 林晚',
  })
  assert.equal(byFile.total, 1)
  assert.equal(byFile.flat[0].kind, 'file')
  assert.equal(byFile.flat[0].file.path, '设定/角色/林晚.md')

  const byKeyword = buildCommandPaletteItems({
    commands: sampleCommands,
    chapters: sampleChapters,
    treeNodes: sampleTree,
    ideas: sampleIdeas,
    query: 'zen',
  })
  assert.equal(byKeyword.total, 1)
  assert.equal(byKeyword.flat[0].commandId, 'focus-mode')

  const byIdeaBody = buildCommandPaletteItems({
    commands: sampleCommands,
    chapters: sampleChapters,
    treeNodes: sampleTree,
    ideas: sampleIdeas,
    query: '满月',
  })
  assert.equal(byIdeaBody.total, 1)
  assert.equal(byIdeaBody.flat[0].kind, 'idea')
})
