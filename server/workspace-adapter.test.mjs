import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import {
  openWorkspace,
  readWorkspaceMeta,
  readWorkspaceText,
  resolveWorkspaceDir,
  workspacePaths,
} from './workspace-store.mjs'
import { inspectRecentWorkspace, workspaceState } from './workspace-runtime.mjs'
import {
  applyStoryArtifactsToWorkspace,
  createWorkspaceChapter,
  importChaptersToWorkspace,
  readChapterContent,
  readWorkspaceForeshadows,
  readWorkspaceMemories,
  readWorkspaceRelationships,
  updateWorkspaceMeta,
  workspaceDashboardStats,
  workspaceProject,
  writeChapterContent,
  writeWorkspaceForeshadows,
  writeWorkspaceMemories,
  writeWorkspaceRelationships,
} from './workspace-adapter.mjs'
import { buildWritingContext, enrichStoryAgentPayload } from './writing-context.mjs'

async function withTempWorkspace(fn) {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'yemu-ws-adapter-test-'))
  const previous = workspaceState.current
  try {
    const workspace = await openWorkspace(dir, { create: true, title: '雾港来信' })
    workspaceState.current = workspace
    await fn(workspace)
  } finally {
    workspaceState.current = previous
    await fs.rm(dir, { recursive: true, force: true }).catch(() => undefined)
  }
}

test('workspace meta updates persist to yemu.json including status and progress', async () => {
  await withTempWorkspace(async (ws) => {
    const updated = await updateWorkspaceMeta({
      title: '潮汐灯塔',
      genre: '悬疑推理',
      style: '群像慢热',
      status: '连载中',
      progress: 42,
      tone: '一座被潮水隔绝的孤岛灯塔。',
    }, ws.root)
    assert.equal(updated.title, '潮汐灯塔')
    assert.equal(updated.genre, '悬疑推理')
    assert.equal(updated.progress, 42)
    const diskMeta = await readWorkspaceMeta(ws)
    assert.equal(diskMeta.title, '潮汐灯塔')
    assert.equal(diskMeta.premise, '一座被潮水隔绝的孤岛灯塔。')
    assert.equal(diskMeta.progress, 42)
  })
})

test('writeChapterContent records daily writing delta and workspaceDashboardStats aggregates it', async () => {
  await withTempWorkspace(async (ws) => {
    const chapter = await createWorkspaceChapter('初夜', '', ws.root)
    const text1 = '海风拍打着灯塔的玻璃窗。'
    const first = await writeChapterContent(chapter.id, text1, ws.root)
    assert.equal(first.words, String(text1.length))
    assert.equal(first.chapter.words, String(text1.length))
    assert.equal(first.project.words, String(text1.length))
    assert.equal(first.stats.totalWords, text1.length)
    assert.equal(first.stats.todayWords, text1.length)
    assert.equal(first.stats.currentStreak, 1)

    const text2 = '海风拍打着灯塔的玻璃窗，守塔人点亮了煤油灯。'
    const second = await writeChapterContent(chapter.id, text2, ws.root)
    assert.equal(second.stats.totalWords, text2.length)
    assert.equal(second.stats.todayWords, text2.length)

    const stats = await workspaceDashboardStats(ws.root)
    assert.equal(stats.chapterCount, 1)
    assert.equal(stats.totalWords, text2.length)
    assert.equal(stats.todayWords, text2.length)
  })
})

test('relationships, foreshadows, and memories persist under .yemu and flow into writing context', async () => {
  await withTempWorkspace(async (ws) => {
    const chapter = await createWorkspaceChapter('暗礁', '沈昭站在栈桥尽头。', ws.root)
    await writeWorkspaceRelationships({
      nodes: [{ id: 'c1', name: '沈昭', role: '主角' }, { id: 'c2', name: '周泊', role: '搭档' }],
      edges: [{ source: 'c1', target: 'c2', label: '旧识', kind: 'ally' }],
    }, ws.root)
    await writeWorkspaceForeshadows([{
      id: 'f1',
      title: '生锈的铜钥匙',
      content: '钥匙齿纹对应三号仓库的暗门。',
      status: 'planted',
      importance: 5,
      plantChapterId: String(chapter.id),
    }], ws.root)
    await writeWorkspaceMemories([{
      id: 'm1',
      type: 'canon_fact',
      title: '灯塔断电时间',
      content: '每晚十一点半潮位最高时断电五分钟。',
      status: 'active',
      importance: 4,
    }], ws.root)

    const [rel, foreshadows, memories] = await Promise.all([
      readWorkspaceRelationships(ws.root),
      readWorkspaceForeshadows(ws.root),
      readWorkspaceMemories(ws.root),
    ])
    assert.equal(rel.nodes.length, 2)
    assert.equal(foreshadows.length, 1)
    assert.equal(memories.length, 1)

    const emptyDb = { projects: [], chapters: {}, drafts: {}, ideas: [], foreshadows: [], storyMemories: [], relationshipGraphs: {} }
    const project = await workspaceProject(ws.root)
    const context = await buildWritingContext(emptyDb, project, chapter)
    assert.equal(context.relationshipGraph.nodes.length, 2)
    assert.equal(context.unresolvedForeshadows.length, 1)
    assert.equal(context.unresolvedForeshadows[0].title, '生锈的铜钥匙')
    assert.equal(context.storyMemory.length, 1)
    assert.equal(context.storyMemory[0].title, '灯塔断电时间')

    const enriched = await enrichStoryAgentPayload(emptyDb, 'local-user', {
      project_id: ws.root,
      chapter_id: chapter.id,
      attached_files: [
        { reference: { type: 'chapter', id: String(chapter.id) } },
        { reference: { type: 'foreshadow', id: 'f1' } },
        { reference: { type: 'memory', id: 'm1' } },
      ],
    })
    assert.equal(enriched.attached_files.length, 3)
    assert.match(enriched.attached_files[0].content, /沈昭站在栈桥尽头/)
    assert.match(enriched.attached_files[1].content, /三号仓库/)
    assert.match(enriched.attached_files[2].content, /断电五分钟/)
  })
})

test('applyStoryArtifactsToWorkspace writes characters, worldbuilding, outlines, docs, and relationships to disk', async () => {
  await withTempWorkspace(async (ws) => {
    const ch = await createWorkspaceChapter('旧港', '旧文本', ws.root)
    const application = await applyStoryArtifactsToWorkspace({
      root: ws.root,
      artifacts: {
        project: { genre: '奇幻悬疑', style: '冷峻写实', premise: '海雾笼罩的百年旧港' },
        characters: [{ name: '沈昭', role: '调查员', description: '擅长辨认潮汐与旧物。' }],
        worldbuilding: [{ title: '潮汐历', content: '全岛以涨落潮划分昼夜班次。' }],
        chapters: [{ title: '旧港', outline: '主角抵达旧港并发现铜钥匙。' }],
        documents: [{ path: ch.path, content: '改写后的第一章正文。' }],
        relationship_graph: {
          nodes: [{ id: 'n1', name: '沈昭', role: '主角' }],
          edges: [],
        },
      },
    })
    assert.equal(application.applied, true)
    assert.equal(application.projectUpdated, true)
    assert.equal(application.characters, 1)
    assert.equal(application.worldbuilding, 1)
    assert.equal(application.chapters, 1)
    assert.equal(application.documents, 1)
    assert.equal(application.relationships?.nodes, 1)
    assert.ok(application.fileChanges.some((item) => item.id === `chapter:${ch.id}`))

    const charDoc = await readWorkspaceText(ws, '设定/角色/沈昭.md')
    assert.match(charDoc.content, /擅长辨认潮汐与旧物/)
    const worldDoc = await readWorkspaceText(ws, '设定/世界观/潮汐历.md')
    assert.match(worldDoc.content, /涨落潮/)
    const outlineDoc = await readWorkspaceText(ws, '大纲/细纲_第001章.md')
    assert.match(outlineDoc.content, /铜钥匙/)
    const updatedChapter = await readChapterContent(ch.id, ws.root)
    assert.equal(updatedChapter.content, '改写后的第一章正文。')
    const graph = await readWorkspaceRelationships(ws.root)
    assert.equal(graph.nodes[0].name, '沈昭')
  })
})

test('importChaptersToWorkspace writes markdown files and resolveWorkspaceDir maps dropped files up to workspace root', async () => {
  await withTempWorkspace(async (ws) => {
    const imported = await importChaptersToWorkspace({
      title: '归港手记',
      type: '长篇',
      genre: '悬疑',
      chapters: [
        { title: '第一夜', content: '雨落码头。' },
        { title: '第二夜', content: '钟声响起。' },
      ],
    }, ws.root)
    assert.equal(imported.project.title, '归港手记')
    assert.equal(imported.chapters.length, 2)
    assert.ok(await fs.stat(workspacePaths(ws.root).meta))

    const nestedFile = path.join(ws.root, imported.chapters[0].path)
    const resolved = await resolveWorkspaceDir(nestedFile)
    assert.equal(resolved, ws.root)

    const inspected = await inspectRecentWorkspace({ path: ws.root, title: '旧名', openedAt: '2026-01-01T00:00:00.000Z' })
    assert.equal(inspected.exists, true)
    assert.equal(inspected.title, '归港手记')
    assert.equal(inspected.genre, '悬疑')
    assert.equal(inspected.chapterCount, 2)
    assert.equal(inspected.totalWords, '雨落码头。钟声响起。'.length)

    const missing = await inspectRecentWorkspace({ path: path.join(ws.root, '__missing_dir__'), title: '已移动', openedAt: '' })
    assert.equal(missing.exists, false)
    assert.equal(missing.chapterCount, 0)
    assert.equal(missing.totalWords, 0)
  })
})
