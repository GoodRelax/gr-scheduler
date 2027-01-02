// File: cr-918-scn-176-a-document-started-from-the-template-shares-no-id.test: CR-918: a document started from the startup template shares no id with the template or with another such one.
import { expect, test, type Browser, type Page } from '@playwright/test'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { createServer, type ViteDevServer } from 'vite'
import { HOST_STUB, VIEWPORT, enableAgentApi, launch, press, readDocument, savedFiles, settle, type GrsDocument } from '../use-case/uc-harness'
import { grsJsonFileOf, heldDocumentOf } from '../fixtures/grs-json-file-document'

// Spec: SCN-176, UC-018, FR-027, IMPS-2107, FR-023
test.use({ viewport: VIEWPORT, locale: 'en-US' })

const readRepoText = (path: string): string => readFileSync(resolve(path), 'utf8')

const GRS_JSON_VERSION = (JSON.parse(readRepoText('src/framework/single-html-shell/startup-template-manifest.json')) as { grsJsonVersion: string }).grsJsonVersion

const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/
const ANY_UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/g

const TEMPLATE_IDS = [...new Set(readRepoText('src/framework/single-html-shell/startup-template.json').match(ANY_UUID) ?? [])]

const entityIds = (document: GrsDocument): string[] =>
  [...document.scheduleData.taskGroups, ...(document.scheduleData.commentBoxes ?? []), ...(document.scheduleData.highlightBoxes ?? [])].map((entity) => entity['id'] as string)

type Codec = typeof import('../../src/adapter/document-codec/document-codec')

// Why: Node cannot load the validator's JSON imports by itself, so vite loads the source module.
let loader: ViteDevServer
let documentFromJson: Codec['documentFromJson']

test.beforeAll(async () => {
  loader = await createServer({ configFile: false, optimizeDeps: { noDiscovery: true, include: [] }, appType: 'custom', logLevel: 'error', server: { middlewareMode: true, hmr: false, ws: false, watch: null } })
  documentFromJson = ((await loader.ssrLoadModule('/src/adapter/document-codec/document-codec.ts')) as Codec).documentFromJson
})

test.afterAll(async () => {
  await loader.close()
})

// Spec: FR-023
const validatorVerdict = (text: string): string => {
  const read = documentFromJson(text, GRS_JSON_VERSION)
  return read.ok ? 'passed' : JSON.stringify(read).slice(0, 2000)
}

// Spec: IC-2, IO-2
const saveAsGrsJson = async (page: Page): Promise<string> => {
  const before = (await savedFiles(page)).length
  await press(page, 'IC-2')
  await page.click('[data-role="Save As Dialog"] [data-format="IO-2"]')
  await expect.poll(async () => (await savedFiles(page)).length).toBe(before + 1)
  return (await savedFiles(page))[before]!.text
}

const savedFromAFreshStart = async (browser: Browser): Promise<string> => {
  const context = await browser.newContext({ viewport: VIEWPORT, locale: 'en-US' })
  try {
    const page = await context.newPage()
    await launch(page)
    return await saveAsGrsJson(page)
  } finally {
    await context.close()
  }
}

test('SCN-176 UC-018 two documents started from the startup template share no id (CR-918, IMPS-2107, FR-023) @UC-018.OK', async ({ browser }) => {
  test.setTimeout(120000)
  expect(TEMPLATE_IDS.length, 'premise: the startup template writes ids').toBeGreaterThan(0)

  const texts = [await savedFromAFreshStart(browser), await savedFromAFreshStart(browser)]
  const documents = texts.map((text) => JSON.parse(text) as GrsDocument)

  const [first, second] = documents.map(entityIds) as [string[], string[]]
  expect(first.length, 'premise: the first document holds entities with an id').toBeGreaterThan(0)
  expect(second.length, 'premise: the second document holds entities with an id').toBeGreaterThan(0)
  const inFirst = new Set(first)
  expect(second.filter((id) => inFirst.has(id)), 'ids that stand in both documents').toEqual([])

  for (const [index, document] of documents.entries()) {
    const name = index === 0 ? 'a.json' : 'b.json'
    const ids = entityIds(document)
    expect(ids.filter((id) => !UUID_V4.test(id)), name + ': ids that are not version-4 UUIDs').toEqual([])
    expect(new Set(ids).size, name + ': ids are distinct inside one document').toBe(ids.length)
    expect(TEMPLATE_IDS.filter((id) => texts[index]!.includes(id)), name + ': template ids carried into the saved text').toEqual([])
    const groups = new Set(document.scheduleData.taskGroups.map((group) => group['id'] as string))
    expect(document.scheduleData.tasks.length, name + ': premise: tasks').toBeGreaterThan(0)
    expect(
      document.scheduleData.tasks.filter((task) => !groups.has(task['grs']?.taskGroupId)).map((task) => task['uid']),
      name + ': tasks whose grs.taskGroupId names no task group of the document',
    ).toEqual([])
    expect(validatorVerdict(texts[index]!), name + ': the validator').toBe('passed')
  }
})

const TEMPLATE_CONTAINER = /(<script type="application\/json" id="grs-startup-template">)([\s\S]*?)(<\/script>)/

const HIGHLIGHT_BOX_ID = '0c1f6a52-7b1e-5d3a-9a41-2f6f1b0e9d01'
const FREE_POINT_COMMENT_ID = '0c1f6a52-7b1e-5d3a-9a41-2f6f1b0e9d02'
const BOX_COMMENT_ID = '0c1f6a52-7b1e-5d3a-9a41-2f6f1b0e9d03'

// Why: the shipped template holds no box, no pin and no fixed scroll position, so six of the eight values that
// point at an id have nothing to be read from; this adds one of each to a copy of the template.
const augmented = (template: GrsDocument): GrsDocument => {
  const copy = structuredClone(template)
  const groupId = (index: number): string => copy.scheduleData.taskGroups[index]!['id'] as string
  const commentStyle = { fill: { color: { type: 'theme' } }, font: { color: { type: 'theme' }, sizePx: 12 } }
  copy.scheduleData.highlightBoxes = [
    { id: HIGHLIGHT_BOX_ID, style: { fill: { color: { type: 'theme' } } }, firstDay: '2026-05-01', lastDay: '2026-06-30', firstTaskGroupId: groupId(1), lastTaskGroupId: groupId(2) },
  ]
  copy.scheduleData.commentBoxes = [
    {
      id: FREE_POINT_COMMENT_ID,
      text: 'free point',
      style: commentStyle,
      leaderTarget: { type: 'freePoint', dateTime: '2026-05-15T08:00:00', taskGroupId: groupId(4), taskGroupTopOffsetPercent: 50 },
      bodyOffsetPx: { dx: 40, dy: -40 },
    },
    {
      id: BOX_COMMENT_ID,
      text: 'highlight box',
      style: commentStyle,
      leaderTarget: { type: 'highlightBox', highlightBoxId: HIGHLIGHT_BOX_ID, snapPoint: 'topMiddle' },
      bodyOffsetPx: { dx: 40, dy: -40 },
    },
  ]
  copy.documentSettings['pinnedTaskGroupIds'] = [groupId(1), groupId(5)]
  copy.documentSettings['scrollPosition'] = {
    type: 'fixed',
    leftEdgeDay: '2026-04-01',
    leftEdgeDayOffsetPercent: 0,
    topEdgeTaskGroupId: groupId(3),
    topEdgeTaskGroupOffsetPercent: 0,
  }
  return copy
}

test('IMPS-2107: every one of the eight pointing values takes the renewed id', async ({ page }) => {
  test.setTimeout(120000)
  const html = readRepoText('dist/index.html')
  const container = TEMPLATE_CONTAINER.exec(html)
  expect(container, 'premise: the built page holds the startup template container').not.toBeNull()
  const template = heldDocumentOf(augmented(JSON.parse(container![2]!) as GrsDocument)) as GrsDocument
  // Why: "<" is escaped so that no text inside the JSON can close the script element.
  const templateText = JSON.stringify(grsJsonFileOf(template)).replace(/</g, '\\u003c')
  expect(validatorVerdict(templateText), 'premise: the augmented template passes the validator').toBe('passed')

  const folder = mkdtempSync(join(tmpdir(), 'grs-scn-176-'))
  try {
    const file = join(folder, 'index.html')
    writeFileSync(file, html.replace(TEMPLATE_CONTAINER, (_whole, open: string, _old: string, close: string) => open + templateText + close))
    await page.addInitScript(HOST_STUB)
    await page.goto(pathToFileURL(file).href)
    await page.waitForSelector('[data-role="Schedule Canvas"]')
    await settle(page)
    await enableAgentApi(page)
    const started = await readDocument(page)

    const templateGroups = template.scheduleData.taskGroups
    const groups = started.scheduleData.taskGroups
    expect(groups.map((group) => group['name']), 'premise: the task groups keep their places').toEqual(templateGroups.map((group) => group['name']))
    const boxes = started.scheduleData.highlightBoxes ?? []
    const comments = started.scheduleData.commentBoxes ?? []
    expect(boxes, 'premise: the highlight box of the augmented template').toHaveLength(1)
    expect(comments.map((comment) => comment['text']), 'premise: the comment boxes keep their places').toEqual(['free point', 'highlight box'])

    const authored = [...templateGroups, ...template.scheduleData.highlightBoxes!, ...template.scheduleData.commentBoxes!].map((entity) => entity['id'] as string)
    const renewed = [...groups, ...boxes, ...comments].map((entity) => entity['id'] as string)
    expect.soft(renewed.filter((id) => !UUID_V4.test(id)), 'ids that are not version-4 UUIDs').toEqual([])
    expect.soft(renewed.filter((id) => authored.includes(id)), 'template ids kept by an entity').toEqual([])
    expect.soft(new Set(renewed).size, 'ids are distinct').toBe(renewed.length)

    const renewedOf = new Map<string, string>()
    templateGroups.forEach((group, index) => renewedOf.set(group['id'] as string, groups[index]!['id'] as string))
    renewedOf.set(HIGHLIGHT_BOX_ID, boxes[0]!['id'] as string)
    const expected = (templateId: unknown): string | undefined => (templateId === undefined ? undefined : renewedOf.get(templateId as string))

    expect.soft(groups.map((group) => group['parentTaskGroupId']), '1 of 8: TaskGroup.parentTaskGroupId').toEqual(templateGroups.map((group) => expected(group['parentTaskGroupId'])))

    const taskGroupOfTask = new Map(started.scheduleData.tasks.map((task) => [task['uid'] as number, task['grs']?.taskGroupId as string]))
    const wrongTasks = template.scheduleData.tasks.filter((task) => taskGroupOfTask.get(task['uid']) !== expected(task['grs']?.taskGroupId))
    expect.soft(wrongTasks.map((task) => task['uid']), '2 of 8: Task.grs.taskGroupId (uids of the tasks that name another value)').toEqual([])

    const authoredBox = template.scheduleData.highlightBoxes![0]!
    expect.soft(boxes[0]!['firstTaskGroupId'], '3 of 8: HighlightBox.firstTaskGroupId').toBe(expected(authoredBox['firstTaskGroupId']))
    expect.soft(boxes[0]!['lastTaskGroupId'], '4 of 8: HighlightBox.lastTaskGroupId').toBe(expected(authoredBox['lastTaskGroupId']))
    expect.soft(comments[0]!['leaderTarget']?.taskGroupId, '5 of 8: LeaderTarget.taskGroupId').toBe(expected(template.scheduleData.commentBoxes![0]!['leaderTarget'].taskGroupId))
    expect.soft(comments[1]!['leaderTarget']?.highlightBoxId, '6 of 8: LeaderTarget.highlightBoxId').toBe(expected(HIGHLIGHT_BOX_ID))
    expect
      .soft(started.documentSettings['pinnedTaskGroupIds'], '7 of 8: documentSettings.pinnedTaskGroupIds')
      .toEqual((template.documentSettings['pinnedTaskGroupIds'] as string[]).map(expected))
    const scroll = started.documentSettings['scrollPosition']
    expect
      .soft(scroll?.type, '8 of 8: the started document has no fixed scrollPosition (it holds ' + JSON.stringify(scroll) + '), so topEdgeTaskGroupId cannot be read')
      .toBe('fixed')
    if (scroll?.type === 'fixed') {
      expect.soft(scroll.topEdgeTaskGroupId, '8 of 8: documentSettings.scrollPosition.topEdgeTaskGroupId').toBe(expected(template.documentSettings['scrollPosition'].topEdgeTaskGroupId))
    }

    const saved = await saveAsGrsJson(page)
    expect.soft(authored.filter((id) => saved.includes(id)), 'template ids carried into the saved text').toEqual([])
    expect(validatorVerdict(saved), 'the started document passes the validator').toBe('passed')
  } finally {
    rmSync(folder, { recursive: true, force: true })
  }
})
