import test from 'node:test'
import assert from 'node:assert/strict'

import {
  countTreeFiles,
  extractWorkspaceTreeNodes,
  findChapterForWorkspaceNode,
  flattenTreeFiles,
  isReadOnlyWorkspaceFile,
  joinWorkspaceAbsolutePath,
  normalizeNewWorkspaceFilePath,
  workspaceNodeChapterNumber,
} from './workspace-tree.mjs'

test('countTreeFiles and flattenTreeFiles traverse nested workspace directories', () => {
  const tree = [
    {
      type: 'directory',
      name: '正文',
      path: '正文',
      children: [
        { type: 'file', name: '第001章_开端.md', path: '正文/第001章_开端.md', chapterNumber: 1 },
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

  assert.equal(countTreeFiles(tree), 3)
  assert.deepEqual(
    flattenTreeFiles(tree).map((item) => item.path),
    ['正文/第001章_开端.md', '设定/角色/林晚.md', 'yemu.json'],
  )
})

test('normalizeNewWorkspaceFilePath appends .md and rejects unsafe paths', () => {
  assert.deepEqual(normalizeNewWorkspaceFilePath('设定/角色', '林晚'), {
    ok: true,
    path: '设定/角色/林晚.md',
    title: '林晚',
  })
  assert.deepEqual(normalizeNewWorkspaceFilePath('大纲', '总纲.txt'), {
    ok: true,
    path: '大纲/总纲.txt',
    title: '总纲',
  })
  assert.equal(normalizeNewWorkspaceFilePath('设定', '../secret.md').ok, false)
  assert.equal(normalizeNewWorkspaceFilePath('', 'yemu.json').ok, false)
  assert.equal(normalizeNewWorkspaceFilePath('设定', 'image.png').ok, false)
  assert.equal(normalizeNewWorkspaceFilePath('设定', '   ').ok, false)
})

test('workspace node helpers match chapters, readonly files, and OS paths', () => {
  const chapters = [{ id: 1, title: '开端' }, { id: 2, title: '风起' }]
  assert.equal(
    findChapterForWorkspaceNode({ type: 'file', chapterNumber: 2 }, chapters)?.title,
    '风起',
  )
  assert.equal(
    findChapterForWorkspaceNode({ type: 'file', chapter: { number: 1, title: '开端' } }, chapters)?.title,
    '开端',
  )
  assert.equal(workspaceNodeChapterNumber({ type: 'file', chapter: { number: 2 } }), 2)
  assert.equal(extractWorkspaceTreeNodes({ tree: { root: '/tmp', nodes: [{ type: 'file', name: 'a.md' }] } }).length, 1)
  assert.equal(findChapterForWorkspaceNode({ type: 'file', path: '大纲/总纲.md' }, chapters), null)
  assert.equal(isReadOnlyWorkspaceFile('yemu.json'), true)
  assert.equal(isReadOnlyWorkspaceFile('大纲/大纲.md'), false)
  assert.equal(
    joinWorkspaceAbsolutePath('D:\\Novels\\ps', '设定/角色/林晚.md'),
    'D:\\Novels\\ps\\设定\\角色\\林晚.md',
  )
  assert.equal(
    joinWorkspaceAbsolutePath('/Users/author/ps/', '大纲/大纲.md'),
    '/Users/author/ps/大纲/大纲.md',
  )
})
