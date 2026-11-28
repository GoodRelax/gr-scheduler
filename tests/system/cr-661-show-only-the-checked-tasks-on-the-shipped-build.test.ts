// CR-661 on the shipped build, read after CR-722: narrow to one assignee, check its rows in the Visibility column (SQ-10), press IC-143; the band, minimize and close, SJ-0's three doors, undo, save and export.

import { expect, test, type Browser, type Page } from '@playwright/test'
import { readRepoFile } from '../spec-files'
import { join } from 'node:path'
import { bare, specTable, unbroken } from '../contract/spec-table'
import { validateDocument } from '../fixtures/grs-document'
import { CLEARING_UP_MS, launchReferenceBrowser } from './live-app'
import { UNDO, keyOf, openDocument, openStage, pressEntrance, readTree, saveDocument, settle, stateOf, type Stage } from './cr-570-tree-state-stage'
import { rowOf } from './sws-case'

const REQUIREMENTS = unbroken(readRepoFile(join(process.cwd(), 'docs', 'spec', '01-04-requirements.md'), 'utf8'))

// Why: each constant ends exactly at its marker, cut from the manuscript as check 39 reads it.
const FR_151_RULES =
  '`GRS` は、検索の表・遅延診断レポートの表・担当リストの表の表示の列（Visibility）と、表ごとの日程抽出の入口（`_assets/tbl-glossary.md` の 表 T-109 の `IC-143`）で `Task Group Lanes` に描くタスクを抽出すること（日程抽出）を、表 T-353 に従わせること'
const FR_151_SAVED = '`GRS` は、検索の表・遅延診断レポートの表・担当リストの表の見え方 —— 表示の列の値・日程抽出の入切・列のフィルター・並べ替え —— を文書に保存すること'
const FR_151_ONE_STEP = '3 つの表の見え方が変わったとき、`GRS` は、見え方の変更を取り消しの 1 段（`FR-031` の 表 T-027 の `UN-20`）とすること。'
const TV_3_NOT_FAINT = '「描かれていないタスク」）。`GRS` は、積に入らないタスクを薄く描かないこと'
const EL_21_SJ_0 = '続きマークを押して離したとき、印の先の端のタスクを日程抽出（`FR-151` の 表 T-353）で描いていなければ、`GRS` は、先に 表 T-332 の `SJ-0` を行うこと'
const FR_134_JUMP = '表の 1 行の名前を押したとき、`GRS` は、行の `Task` へ、`FR-151` の 表 T-332 の飛び方（`SJ-0`・`SJ-2` 〜 `SJ-8`・`SJ-10`）で飛ぶこと'
const IX_11_NO_BAND_WORDS =
  '⛔ 絵にチェックで日程抽出バー（`_assets/tbl-glossary.md` の `U-67`）の語を書き込んではならない（MUST NOT）'

const CLAUSES = [FR_151_RULES, FR_151_SAVED, FR_151_ONE_STEP, TV_3_NOT_FAINT, EL_21_SJ_0, FR_134_JUMP, IX_11_NO_BAND_WORDS]

const T_353 = specTable('T-353')
const T_332 = specTable('T-332')
const cellOf = (table: typeof T_353, id: string): string => unbroken(rowOf(table, id).by['定め'] ?? '')

test.describe('CR-661 the manuscript these cases are driven by', () => {
  for (const clause of CLAUSES) {
    test(`01-04 still says: ${clause.slice(-40)}`, () => {
      expect(REQUIREMENTS).toContain(clause)
    })
  }
  test('T-353 and T-332 still hold the rows these cases press', () => {
    expect(cellOf(T_353, 'TV-2')).toContain('`GRS` は、初めはどの表のどの行のチェックも外しておくこと（「非表示」）')
    expect(cellOf(T_353, 'TV-2')).toContain('`GRS` は、チェックの入った行を「表示」とすること')
    expect(cellOf(T_353, 'TV-5')).toContain('表で日程抽出していない間、表のタイトルバーの `IC-143` を押したとき、`GRS` は、表で日程抽出すること')
    expect(cellOf(T_353, 'TV-6')).toContain('日程抽出するとき、`GRS` は、タスクグループを展開しないこと')
    expect(cellOf(T_353, 'TV-8')).toContain('`GRS` は、ウィンドウの最小化（`SV-12`）で日程抽出を解除しないこと')
    expect(cellOf(T_353, 'TV-8')).toContain('日程抽出を解除したとき、`GRS` は、表示の列の値を残すこと')
    expect(cellOf(T_353, 'TV-11')).toContain('`GRS` は、N を文書のタスクの数に、M を描いているタスクの数（積）にすること')
    expect(unbroken(rowOf(T_332, 'SJ-0').by['定め'] ?? '')).toContain('描いていないタスク（表 T-353 の `TV-1` の積の外）へ飛ぶとき、`GRS` は、日程抽出していて飛ぶ先のタスクを「表示」としない検索の表とレポートの表で、飛ぶ先のタスクの行だけを「表示」にすること（チェックを入れる）。')
  })
})

const roleOf = (id: string): string => `[data-role="${bare(rowOf(specTable('T-103'), id).cells[0] ?? '')}"]`
const PANEL = roleOf('U-64')
const REPORT = roleOf('U-66')
const BAND = roleOf('U-67')
const CANVAS = roleOf('U-32')
// Why: the canvas element spans the window; the ruler's ground is drawn at the top of the region the band moves down.
const RULER = '[data-figure="ruler-ground"]'
const ENTER = rowOf(specTable('T-109'), 'IC-143').id
const MINIMIZE = rowOf(specTable('T-109'), 'IC-129').id
const CLOSE = rowOf(specTable('T-109'), 'IC-52').id
const DIAGNOSE = rowOf(specTable('T-109'), 'IC-107').id
const OPEN_SEARCH = keyOf('SK-24')

// Spec: S-497, S-498
const settingPx = (id: string): number => Number(/^(\d+)px/.exec(unbroken(rowOf(specTable('T-206'), id).by['既定'] ?? ''))?.[1] ?? NaN)
const BAND_HEIGHT = settingPx('S-497')

const TEMPLATE = JSON.parse(
  readRepoFile(join(process.cwd(), 'src', 'framework', 'single-html-shell', 'startup-template.json'), 'utf8'),
) as { $schema: string; schemaVersion: string; schedule: Record<string, any>; documentSettings: Record<string, unknown>; documentStamp: unknown }

// Why: January 2026; Sato carries Alpha (task group C under the folded task group P) and Charlie (task group Q); Tanaka carries Bravo and
// Delta; Alpha -> Delta is a link whose far end the narrowing hides while its task group Q stays drawn for Charlie.
const day = (dayOfMonth: number): string => `2026-01-${String(dayOfMonth).padStart(2, '0')}T00:00:00`
// Why: the Command Palette opens over the left of the canvas; the view starts two weeks early so the bars lie clear of it.
const CLEAR_OF_THE_PALETTE = '2025-12-20T00:00:00'
const TASK_GROUP_P = '5c000000-0000-4000-8000-000000006620'
const TASK_GROUP_C = '5c000000-0000-4000-8000-000000006621'
const TASK_GROUP_Q = '5c000000-0000-4000-8000-000000006622'
const SATO = 'Sato Hanako'
const TANAKA = 'Tanaka Jiro'
const ALPHA = 1
const BRAVO = 2
const CHARLIE = 3
const DELTA = 4
const NAMES: Readonly<Record<number, string>> = { [ALPHA]: 'Alpha', [BRAVO]: 'Bravo', [CHARLIE]: 'Charlie', [DELTA]: 'Delta' }

const taskRow = (uid: number, from: number, to: number, dependencies: readonly unknown[] = []): Record<string, unknown> => ({
  uid,
  parentTaskUid: null,
  wbsOrder: uid,
  name: NAMES[uid],
  start: day(from),
  finish: day(to),
  milestone: false,
  deadline: null,
  notes: null,
  calendarUid: null,
  actualStart: null,
  actualFinish: null,
  stop: null,
  resume: null,
  resumeValid: null,
  percentComplete: 0,
  fadeInDays: null,
  fadeOutDays: null,
  dependencies,
  carry: {},
  carryElements: [],
})

// Why: TV-6 opens nothing on entering, so a case that needs Alpha drawn opens task group P in the document itself.
type FoldOfP = 'collapsed' | 'expanded'

/** @purity pure */
function fixture(foldOfP: FoldOfP): string {
  const group = TEMPLATE.scheduleData['taskGroups'][0] as Record<string, unknown>
  const resource = TEMPLATE.scheduleData['resources'][0] as Record<string, unknown>
  const link = { predecessorUid: ALPHA, linkType: 1, linkLag: 0, lagFormat: 7, carry: {}, carryElements: [] }
  const tasks = [taskRow(ALPHA, 5, 9), taskRow(BRAVO, 6, 8), taskRow(CHARLIE, 12, 14), taskRow(DELTA, 13, 16, [link])]
  const built = {
    '$schema': TEMPLATE['$schema'],
    schemaVersion: TEMPLATE.schemaVersion,
    schedule: {
      ...TEMPLATE.scheduleData,
      project: { ...TEMPLATE.scheduleData['project'], statusDate: '2026-01-20T17:00:00', uidHighWaterMark: 3000 },
      tasks,
      resources: [
        { ...resource, uid: 2001, name: SATO },
        { ...resource, uid: 2002, name: TANAKA },
      ],
      assignments: [
        { uid: 2101, taskUid: ALPHA, resourceUid: 2001, carry: {}, carryElements: [] },
        { uid: 2102, taskUid: BRAVO, resourceUid: 2002, carry: {}, carryElements: [] },
        { uid: 2103, taskUid: CHARLIE, resourceUid: 2001, carry: {}, carryElements: [] },
        { uid: 2104, taskUid: DELTA, resourceUid: 2002, carry: {}, carryElements: [] },
      ],
      taskGroups: [
        { ...group, id: TASK_GROUP_P, parentId: null, name: 'Row P', order: 0, treeState: foldOfP, minHeightPx: null },
        { ...group, id: TASK_GROUP_C, parentId: TASK_GROUP_P, name: 'Row C', order: 1, treeState: 'auto', minHeightPx: null },
        { ...group, id: TASK_GROUP_Q, parentId: null, name: 'Row Q', order: 2, treeState: 'auto', minHeightPx: null },
      ],
      taskGroupMembers: [
        { taskUid: ALPHA, taskGroupId: TASK_GROUP_C },
        { taskUid: BRAVO, taskGroupId: TASK_GROUP_C },
        { taskUid: CHARLIE, taskGroupId: TASK_GROUP_Q },
        { taskUid: DELTA, taskGroupId: TASK_GROUP_Q },
      ],
      taskVisuals: tasks.map((one) => ({ taskUid: one['uid'], shapeKind: null, milestoneGlyph: null, fillColor: null, strokeColor: null, strokeWidthPx: null })),
      commentBoxes: [],
      highlightBoxes: [],
      taskOrigins: [],
      baselineTasks: [],
    },
    documentSettings: { ...TEMPLATE.documentSettings, zoomX: 6, scrollDate: CLEAR_OF_THE_PALETTE, scrollDateFraction: 0, scrollTaskGroupId: TASK_GROUP_P, scrollTaskGroupFraction: 0 },
    documentStamp: TEMPLATE.documentStamp,
    changeLog: [],
  }
  const checked = validateDocument(built)
  expect(checked.errors, 'the fixture is a document the schema accepts').toEqual([])
  return JSON.stringify(built)
}

interface Shown {
  readonly drawnTaskUids: readonly number[] | null
  readonly filteringTables: readonly string[]
}

// Spec: AM-26
/** @purity semi-pure-mutable */
async function readShown(page: Page): Promise<Shown> {
  const shown = await page.evaluate(() => {
    const api = (window as unknown as { grSchedulerAgentApi: { readShownTasks(): { drawnTaskUids: number[] | null; filteringTables: string[] } } }).grSchedulerAgentApi
    return api.readShownTasks()
  })
  return { drawnTaskUids: shown.drawnTaskUids === null ? null : [...shown.drawnTaskUids].sort((a, b) => a - b), filteringTables: [...shown.filteringTables] }
}

const NARROWED = { drawnTaskUids: [ALPHA, CHARLIE], filteringTables: ['searchPanel'] }
const NOT_NARROWED = { drawnTaskUids: null, filteringTables: [] }

// Why: every task figure is keyed task-<uid>-... (the drawing's own keys), so the drawn tasks are read off the keys.
/** @purity semi-pure-mutable */
async function drawnTaskUids(page: Page): Promise<number[]> {
  const keys = await page.evaluate(() => Array.from(document.querySelectorAll('[data-figure^="task-"]')).map((one) => one.getAttribute('data-figure') ?? ''))
  return [...new Set(keys.map((key) => Number(/^task-(\d+)-/.exec(key)?.[1] ?? NaN)).filter((uid) => Number.isInteger(uid)))].sort((a, b) => a - b)
}

/** @purity semi-pure-mutable */
async function drawnTexts(page: Page): Promise<string> {
  return page.evaluate((canvas: string) => document.querySelector(`${canvas} svg`)?.textContent ?? '', CANVAS)
}

interface Box {
  readonly x: number
  readonly y: number
  readonly width: number
  readonly height: number
}

/** @purity semi-pure-mutable */
async function boxOf(page: Page, selector: string): Promise<Box | null> {
  return page.evaluate((wanted: string) => {
    const r = document.querySelector(wanted)?.getBoundingClientRect()
    return r === undefined ? null : { x: r.x, y: r.y, width: r.width, height: r.height }
  }, selector)
}

/** @purity non-pure */
async function press(page: Page, selector: string): Promise<void> {
  const box = await boxOf(page, selector)
  if (box === null) throw new Error(`${selector} is not on the screen`)
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await page.mouse.down()
  await page.mouse.up()
  await settle(page)
}

/** @purity semi-pure-mutable */
async function bandText(page: Page): Promise<string | null> {
  return page.evaluate((band: string) => document.querySelector(band)?.textContent ?? null, BAND)
}

let browser: Browser | null = null

test.beforeAll(async () => {
  browser = await launchReferenceBrowser()
})

test.afterAll(async () => {
  test.setTimeout(CLEARING_UP_MS)
  await browser?.close()
})

/** @purity non-pure */
async function opened(foldOfP: FoldOfP = 'collapsed'): Promise<Stage> {
  if (browser === null) throw new Error('no browser')
  const stage = await openStage(browser)
  await openDocument(stage.page, 'cr-661.json', fixture(foldOfP))
  return stage
}

// Why: every row starts unchecked (TV-2, CR-798); the word narrows the table to Sato (SV-4), the heading box checks every listed row (SQ-10), and the word is cleared again.
/** @purity non-pure */
async function checkSato(page: Page): Promise<void> {
  await page.keyboard.press(OPEN_SEARCH)
  await settle(page)
  await page.keyboard.type(SATO)
  await settle(page)
  await press(page, `${PANEL} [data-search-shown-all]`)
  await press(page, `${PANEL} input`)
  await page.keyboard.press('Control+a')
  await page.keyboard.press('Backspace')
  await settle(page)
}

/** @purity non-pure */
async function enter(page: Page): Promise<void> {
  await checkSato(page)
  await press(page, `${PANEL} [data-icon="${ENTER}"]`)
}

test.describe('FR-151 / T-353 on the shipped build', () => {
  test.setTimeout(180_000)

  test(`FR-151 (MUST): ${FR_151_RULES.slice(-30)} -- the checked tasks only, the band, no task group opened on entering`, async () => {
    const stage = await opened()
    try {
      const { page } = stage
      const rulerBefore = await boxOf(page, RULER)
      await checkSato(page)
      expect(await readShown(page)).toEqual(NOT_NARROWED)
      expect(await bandText(page), 'no band before IC-143').toBeNull()
      await press(page, `${PANEL} [data-icon="${ENTER}"]`)
      expect(await readShown(page)).toEqual(NARROWED)
      // Spec: TV-6
      expect(stateOf(await readTree(page), TASK_GROUP_P), 'entering leaves the folded task group above Alpha folded').toBe('collapsed')
      // Spec: TV-1, TV-3
      const drawn = await drawnTaskUids(page)
      expect(drawn).toContain(CHARLIE)
      expect(drawn).not.toContain(BRAVO)
      expect(drawn).not.toContain(DELTA)
      // Spec: TV-11
      expect(await bandText(page) ?? '').toMatch(/4 件中 2 件|2 of 4/)
      const band = await boxOf(page, BAND)
      const rulerAfter = await boxOf(page, RULER)
      expect(band?.height).toBeCloseTo(BAND_HEIGHT, 0)
      expect((rulerAfter?.y ?? 0) - (rulerBefore?.y ?? 0), 'the canvas moves down by the band height').toBeCloseTo(BAND_HEIGHT, 0)
      expect((band?.y ?? 0) + (band?.height ?? 0)).toBeLessThanOrEqual((rulerAfter?.y ?? 0) + 0.5)
    } finally {
      await stage.close()
    }
  })

  test(`TV-3 (MUST NOT): ${TV_3_NOT_FAINT.slice(-22)} -- an unchecked task leaves no figure and no word in the drawing`, async () => {
    const stage = await opened()
    try {
      const { page } = stage
      await enter(page)
      const drawn = await drawnTaskUids(page)
      expect(drawn).not.toContain(BRAVO)
      expect(drawn).not.toContain(DELTA)
      const words = await drawnTexts(page)
      expect(words).toContain(NAMES[CHARLIE])
      expect(words).not.toContain(NAMES[BRAVO])
      expect(words).not.toContain(NAMES[DELTA])
    } finally {
      await stage.close()
    }
  })

  test(`FR-151 (MUST): ${FR_151_SAVED.slice(-30)} -- a save holds the checked rows and the eye, and one undo takes back the eye alone`, async () => {
    const stage = await opened()
    try {
      const { page } = stage
      const savedBefore = JSON.parse(await saveDocument(page)) as Record<string, any>
      await enter(page)
      expect(stateOf(await readTree(page), TASK_GROUP_P), 'TV-6: entering opens nothing').toBe('collapsed')
      const savedDuring = JSON.parse(await saveDocument(page)) as Record<string, any>
      expect(savedDuring['scheduleData']).toEqual(savedBefore['scheduleData'])
      expect(savedBefore['documentSettings']['tableViews']['searchPanel']).toMatchObject({ isScheduleFilterApplied: false, shownTaskUids: [] })
      expect(savedDuring['documentSettings']['tableViews']['searchPanel']).toMatchObject({ isScheduleFilterApplied: true, shownTaskUids: [ALPHA, CHARLIE] })
      expect(await pressEntrance(page, UNDO), 'IC-5 is on the screen').toBe(true)
      expect(stateOf(await readTree(page), TASK_GROUP_P), `${FR_151_ONE_STEP} -- the undo of the eye opens nothing either`).toBe('collapsed')
      expect(await readShown(page), 'UN-20: one undo took back the eye, the rows stay checked').toEqual(NOT_NARROWED)
      expect(await bandText(page)).toBeNull()
    } finally {
      await stage.close()
    }
  })

  test('TV-8: minimizing keeps the Schedule Filter; closing the panel turns it off and keeps the checked rows', async () => {
    const stage = await opened('expanded')
    try {
      const { page } = stage
      await enter(page)
      await press(page, `${PANEL} [data-icon="${MINIMIZE}"]`)
      expect(await readShown(page)).toEqual(NARROWED)
      expect(await bandText(page)).not.toBeNull()
      await press(page, `${PANEL} [data-icon="${CLOSE}"]`)
      expect(await readShown(page)).toEqual(NOT_NARROWED)
      expect(await bandText(page)).toBeNull()
      expect(await drawnTaskUids(page)).toEqual([ALPHA, BRAVO, CHARLIE, DELTA])
      await page.keyboard.press(OPEN_SEARCH)
      await settle(page)
      await press(page, `${PANEL} [data-icon="${ENTER}"]`)
      expect(await readShown(page), 'the checked rows outlived the close').toEqual(NARROWED)
    } finally {
      await stage.close()
    }
  })

  test('SJ-0: a jump from the search table to an unchecked task checks its row first and draws it', async () => {
    const stage = await opened()
    try {
      const { page } = stage
      await enter(page)
      await press(page, `${PANEL} [data-search-task="${BRAVO}"]`)
      expect(await readShown(page)).toEqual({ drawnTaskUids: [ALPHA, BRAVO, CHARLIE], filteringTables: ['searchPanel'] })
      expect(await drawnTaskUids(page)).toContain(BRAVO)
    } finally {
      await stage.close()
    }
  })

  test(`EL-21 (MUST): ${EL_21_SJ_0.slice(-30)} -- pressing the continuation mark toward Delta checks Delta`, async () => {
    const stage = await opened('expanded')
    try {
      const { page } = stage
      await enter(page)
      const dot = `circle[data-figure="dep-${ALPHA}-${DELTA}"]`
      expect(await boxOf(page, dot), 'the link to the unchecked Delta ends in the continuation mark (EL-20)').not.toBeNull()
      await press(page, dot)
      expect(await readShown(page)).toEqual({ drawnTaskUids: [ALPHA, CHARLIE, DELTA], filteringTables: ['searchPanel'] })
      expect(await drawnTaskUids(page)).toContain(DELTA)
    } finally {
      await stage.close()
    }
  })

  test(`FR-134 (MUST): ${FR_134_JUMP.slice(-30)} -- a report row's name checks its unchecked task first`, async () => {
    const stage = await opened()
    try {
      const { page } = stage
      await enter(page)
      await press(page, `[data-icon="${DIAGNOSE}"]`)
      const cell = `${REPORT} [data-search-task="${DELTA}"]`
      expect(await boxOf(page, cell), 'TV-10: the report lists Delta although the search table does not check it').not.toBeNull()
      await press(page, cell)
      expect((await readShown(page)).drawnTaskUids).toContain(DELTA)
      expect(await drawnTaskUids(page)).toContain(DELTA)
    } finally {
      await stage.close()
    }
  })

  test(`IX-11 (MUST NOT): ${IX_11_NO_BAND_WORDS.slice(-30)} -- the exported picture is narrowed and carries no band words`, async () => {
    const stage = await opened()
    try {
      const { page } = stage
      await enter(page)
      const svg = await page.evaluate(() => {
        const api = (window as unknown as { grSchedulerAgentApi: { exportSvg(): { ok: boolean; value?: string; svg?: string } } }).grSchedulerAgentApi
        const made = api.exportSvg() as unknown as Record<string, unknown>
        return String(made['value'] ?? made['svg'] ?? made['text'] ?? '')
      })
      expect(svg.length).toBeGreaterThan(0)
      expect(/4 件中 2 件|2 of 4/.test(svg), 'no line of the band is written into the picture').toBe(false)
      expect(svg).not.toContain('>Bravo<')
    } finally {
      await stage.close()
    }
  })
})
