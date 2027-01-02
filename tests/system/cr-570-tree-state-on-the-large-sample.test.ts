// File: cr-570-tree-state-on-the-large-sample.test: CR-570 section 9 claims 1-10 on the shipped build with sample-large-erp-program.ja.xml (T-328, T-329).

import { expect, test, type Browser, type Page } from '@playwright/test'
import { specTable } from '../contract/spec-table'
import { heldDocumentOf } from '../fixtures/grs-json-file-document'
import { CLEARING_UP_MS, launchReferenceBrowser } from './live-app'
import {
  DATE_ZOOM_IN,
  DATE_ZOOM_OUT,
  ERP_PROGRAM_TASK_GROUP,
  ERP_SAMPLE,
  FIT,
  HEAD_OPEN_EVERY_TASK_GROUP,
  HEAD_OPEN_TOP_LEVEL,
  REQUIREMENTS,
  SHALLOW_VERTICAL_ZOOM,
  TASK_GROUP_FOLD_ALL_BELOW,
  TASK_GROUP_HIDE,
  TASK_GROUP_OPEN_ALL_BELOW,
  TASK_GROUP_OPEN_ONE_LEVEL,
  VERTICAL_ZOOM_ENLARGE,
  VERTICAL_ZOOM_SHRINK,
  UNDO,
  childrenOf,
  descendantsOf,
  documentOf,
  drawnRowIds,
  isArmed,
  isTaskGroupEntranceArmed,
  isLeaf,
  openDocument,
  openStage,
  pressEntrance,
  pressKey,
  pressRowEntrance,
  readTree,
  taskGroupNamed,
  saveDocument,
  settle,
  shrinkToTheEnd,
  showModeOf,
  wouldWarn,
  type Arrangement,
  type Stage,
  type ShowMode,
  type TreeReading,
} from './cr-570-tree-state-stage'

const HF_2_BY_T_328 =
  '`Expand Below Button` を押したとき、`GRS` は、タスクグループが取る値を `_assets/tbl-state-machines.md` の 表 T-328 の `expandBelowPressed` の行に従わせること'
const HF_3_BY_T_328 = '`Retract Into Parent Button` を押したとき、`GRS` は、タスクグループが取る値を `_assets/tbl-state-machines.md` の 表 T-328 の `retractIntoParentPressed` の行に従わせること'
const HF_8_BY_T_328 =
  '人が全体表示（`FR-055`）を求めたとき、`GRS` は、タスクグループの値を `_assets/tbl-state-machines.md` の 表 T-328 の `fitPressed` の行に従って戻すこと'
const HF_10_BY_T_328 = '`HF-10` のボタンを押したとき、`GRS` は、タスクグループが取る値を 表 T-328 の `expandBelowPressed` の行（根を押したもの、`IMPS-1990`）に従わせること'
const HF_11_BY_T_328 = '`Collapse Below Button` を押したとき、`GRS` は、タスクグループが取る値を 表 T-328 の `collapseBelowPressed` の行に従わせること'
const HF_13_BY_T_328 = '`Expand One Level Button` を押したとき、`GRS` は、押したタスクグループの直下の子と、押したタスクグループへの道が取る値を 表 T-328 の `expandOneLevelPressed` の行に従わせること'
const FR_031_SHRINK_ZOOM_ONLY = '縦軸を縮める入力が 1 回あったとき、`GRS` は、縦の倍率か自動で出す深さを置く書き込み'

let browser: Browser | null = null

test.beforeAll(async () => {
  browser = await launchReferenceBrowser()
})

test.afterAll(async () => {
  test.setTimeout(CLEARING_UP_MS)
  await browser?.close()
})

// Spec: OP-3, FR-055
// Why: the sample holds two levels only, so the claims that need a third open the four-level
// tree of the stage instead (T1 > T1a > T1a1 > T1a1x).
/** @purity non-pure */
async function openArranged(arranged: Arrangement): Promise<Stage> {
  if (browser === null) throw new Error('the reference browser was not opened')
  const stage = await openStage(browser)
  await openDocument(stage.page, 'arranged.json', documentOf(arranged))
  return stage
}

// Why: the picture OP-10 draws on opening, with no fit pressed -- the zoom the fit chose is the
// current one (FR-055), which the cases below start from.
/** @purity non-pure */
async function openTheSampleAsOpened(): Promise<Stage> {
  if (browser === null) throw new Error('the reference browser was not opened')
  const stage = await openStage(browser)
  await openDocument(stage.page, 'sample-large-erp-program.ja.xml', ERP_SAMPLE)
  return stage
}

/** @purity non-pure */
async function openTheSample(): Promise<Stage> {
  if (browser === null) throw new Error('the reference browser was not opened')
  const stage = await openStage(browser)
  await openDocument(stage.page, 'sample-large-erp-program.ja.xml', ERP_SAMPLE)
  await pressEntrance(stage.page, FIT)
  return stage
}

/** @purity pure */
function withShowMode(reading: TreeReading, wanted: ShowMode): string[] {
  return reading.rows.filter((row) => row.showMode === wanted).map((row) => row.id)
}

/** @purity pure */
function showModes(reading: TreeReading): ShowMode[] {
  return reading.rows.map((row) => row.showMode)
}

// Why: the picture where only depth 1 is drawn, so a task group's children are drawn only if a show mode
// asks for them -- the setting the one-level entrance needs.
/** @purity non-pure */
async function toTheShallowestPicture(page: Page): Promise<void> {
  await shrinkToTheEnd(page)
  const reading = await readTree(page)
  const drawn = await drawnRowIds(page)
  const deep = drawn.filter((id) => reading.rows.find((row) => row.id === id)?.parentId !== null)
  expect(deep, 'premise: at the shrinking end only depth 1 is drawn (FR-018, FR-016 ZE-1)').toEqual([])
}

test('the manuscript: HF-2, HF-3, HF-8, HF-10, HF-11, HF-13 send their values to table T-328', () => {
  const said = (id: string): string => specTable('T-051').rows.find((row) => row.id === id)?.cells.join(' ') ?? ''
  expect(REQUIREMENTS).toContain(HF_2_BY_T_328)
  expect(REQUIREMENTS).toContain(HF_3_BY_T_328)
  expect(REQUIREMENTS).toContain(HF_8_BY_T_328)
  expect(REQUIREMENTS).toContain(HF_10_BY_T_328)
  expect(REQUIREMENTS).toContain(HF_11_BY_T_328)
  expect(REQUIREMENTS).toContain(HF_13_BY_T_328)
  expect(REQUIREMENTS).toContain(FR_031_SHRINK_ZOOM_ONLY)
  expect(said('HF-10')).toContain('expandBelowPressed')
})

test.describe('CR-570 section 9 on sample-large-erp-program.ja.xml', () => {
  test.describe.configure({ timeout: 300_000 })

  // Why: red if the head [vv] is faint while the zoom hides task groups, or it moves the zoom, or it
  // leaves a task group not shown.
  // Spec: HF-10
  test('claim 1: while the zoom drops the deep tiers the head [vv] is armed, draws every task group, keeps the zoom and shows every task group', async () => {
    const stage = await openTheSample()
    try {
      const { page } = stage
      const program = taskGroupNamed(await readTree(page), ERP_PROGRAM_TASK_GROUP)
      await toTheShallowestPicture(page)
      await pressRowEntrance(page, program.id, TASK_GROUP_OPEN_ONE_LEVEL)
      const opened = await readTree(page)
      for (const child of childrenOf(opened, program.id)) {
        expect(child.showMode, `HF-13 / SMJ expandOneLevelPressed: ${child.label} is shown`).toBe('shown')
      }
      const before = await readTree(page)
      expect(await isArmed(page, HEAD_OPEN_EVERY_TASK_GROUP), 'HF-10: task groups the zoom does not draw arm the head [vv]').toBe(true)
      await pressEntrance(page, HEAD_OPEN_EVERY_TASK_GROUP)
      const after = await readTree(page)
      expect(after.verticalZoom, 'HF-10: the zoom does not move').toEqual(before.verticalZoom)
      expect(await isArmed(page, HEAD_OPEN_EVERY_TASK_GROUP), 'HF-10 / RS-31: every task group is drawn now').toBe(false)
      for (const row of after.rows) {
        expect(row.showMode, `SMJ expandBelowPressed: ${row.label} from ${showModeOf(before, row.id)}`).toBe('shown')
      }
    } finally {
      await stage.close()
    }
  })

  // Why: red if a task group [vv] leaves a descendant not shown, or rewrites the pressed task group.
  // Spec: SMJ showModeStateMachine expandBelowPressed (isBelowPressedTarget)
  test('claim 2: a task group [vv] draws its whole subtree; every descendant becomes shown, the pressed one keeps its value', async () => {
    const stage = await openArranged({ verticalZoom: SHALLOW_VERTICAL_ZOOM })
    try {
      const { page } = stage
      await pressRowEntrance(page, 'T1', TASK_GROUP_OPEN_ONE_LEVEL)
      await pressRowEntrance(page, 'T1a', TASK_GROUP_OPEN_ONE_LEVEL)
      expect(showModeOf(await readTree(page), 'T1a'), 'premise: T1a is shown').toBe('shown')
      expect(await isTaskGroupEntranceArmed(page, 'T1', TASK_GROUP_OPEN_ALL_BELOW), 'HF-2: undrawn task groups below arm the task group [vv]').toBe(true)
      await pressRowEntrance(page, 'T1', TASK_GROUP_OPEN_ALL_BELOW)
      const after = await readTree(page)
      expect(showModeOf(after, 'T1'), 'SMJ: [vv] does not write the pressed task group').toBe('automatic')
      for (const id of ['T1a', 'T1a1', 'T1a1x', 'T1b']) {
        expect(showModeOf(after, id), `SMJ expandBelowPressed: ${id} is shown`).toBe('shown')
      }
      expect([...(await drawnRowIds(page))].sort(), 'T-329: the whole subtree is drawn').toEqual(['T1', 'T1a', 'T1a1', 'T1a1x', 'T1b', 'T2', 'T3'])
      expect(await isTaskGroupEntranceArmed(page, 'T1', TASK_GROUP_OPEN_ALL_BELOW), 'HF-2 / RS-28: nothing below is undrawn now').toBe(false)
    } finally {
      await stage.close()
    }
  })

  // Why: red if a shrink writes a show mode, or takes a shown task group away (JDG-3662: shown draws at any depth).
  // Spec: SMJ showModeStateMachine (no transition on a vertical zoom-out; JDG-3663)
  test('claim 3: one shrink after the head [vv] writes no show mode and every task group stays drawn', async () => {
    const stage = await openTheSample()
    try {
      const { page } = stage
      expect(await isArmed(page, HEAD_OPEN_EVERY_TASK_GROUP), 'premise: the fit picture leaves task groups undrawn').toBe(true)
      await pressEntrance(page, HEAD_OPEN_EVERY_TASK_GROUP)
      const opened = await readTree(page)
      const drawn = [...(await drawnRowIds(page))].sort()
      await pressEntrance(page, VERTICAL_ZOOM_SHRINK)
      const after = await readTree(page)
      expect(showModes(after), 'SMJ: a zoom-out writes no show mode').toEqual(showModes(opened))
      expect([...(await drawnRowIds(page))].sort(), 'JDG-3662: shown task groups are drawn at any depth').toEqual(drawn)
    } finally {
      await stage.close()
    }
  })


  // Why: red if a date zoom, a scroll or a shrink ends hiddenUntilZoomIn, or the next enlarge does not.
  // Spec: SMJ showModeStateMachine verticalZoomInRequested (MK-4, IC-15, ZE-3); JDG-3663
  test('claim 4: date zoom, scroll and shrink keep hiddenUntilZoomIn; the next enlarge turns it to automatic', async () => {
    const stage = await openTheSample()
    try {
      const { page } = stage
      const program = taskGroupNamed(await readTree(page), ERP_PROGRAM_TASK_GROUP)
      // Why: [^^] counts drawn task groups only (IMPS-1979), so the children are drawn first.
      await pressRowEntrance(page, program.id, TASK_GROUP_OPEN_ONE_LEVEL)
      await pressRowEntrance(page, program.id, TASK_GROUP_FOLD_ALL_BELOW)
      const folded = withShowMode(await readTree(page), 'hiddenUntilZoomIn')
      expect(folded.length, 'premise: [^^] gave hiddenUntilZoomIn task groups').toBeGreaterThan(0)
      await pressEntrance(page, DATE_ZOOM_IN)
      await pressEntrance(page, DATE_ZOOM_OUT)
      await page.mouse.move(1200, 600)
      await page.mouse.wheel(0, 400)
      await settle(page)
      await pressEntrance(page, VERTICAL_ZOOM_SHRINK)
      expect(withShowMode(await readTree(page), 'hiddenUntilZoomIn'), 'JDG-3663: only a zoom-in ends hiddenUntilZoomIn').toEqual(folded)
      await pressEntrance(page, VERTICAL_ZOOM_ENLARGE)
      const after = await readTree(page)
      expect(withShowMode(after, 'hiddenUntilZoomIn'), 'SMJ verticalZoomInRequested: none left').toEqual([])
      for (const id of folded) expect(showModeOf(after, id), `SMJ: ${id} melts to automatic`).toBe('automatic')
    } finally {
      await stage.close()
    }
  })

  // Why: red if a shrink at the ZE-2 end moves the zoom or a show mode, or a shrink with nothing to change
  // changes the document, marks it unsaved or stacks a step.
  test('claim 5: at the shrinking end a shrink changes nothing, with or without shown task groups', async () => {
    const stage = await openTheSample()
    try {
      const { page } = stage
      const end = await shrinkToTheEnd(page)
      await saveDocument(page)
      expect(await wouldWarn(page), 'premise: saved, so nothing is unsaved').toBe(false)
      const clean = JSON.stringify(await readTree(page))
      const undoBefore = await isArmed(page, UNDO)
      await pressEntrance(page, VERTICAL_ZOOM_SHRINK)
      expect(JSON.stringify(await readTree(page)), 'ZE-2: nothing changes').toBe(clean)
      expect(await wouldWarn(page), 'ZE-4 (MUST NOT): no unsaved edit').toBe(false)
      expect(await isArmed(page, UNDO), 'UN-8 / FR-031: no step was stacked').toBe(undoBefore)
      await pressEntrance(page, HEAD_OPEN_EVERY_TASK_GROUP)
      const opened = await readTree(page)
      await pressEntrance(page, VERTICAL_ZOOM_SHRINK)
      const after = await readTree(page)
      expect(after.verticalZoom, 'ZE-2 (MUST NOT): the zoom is not rewritten at the end').toEqual(end)
      expect(showModes(after), 'SMJ: a zoom-out writes no show mode').toEqual(showModes(opened))
    } finally {
      await stage.close()
    }
  })

  // Why: red if [^^], [vv], [^] or the head [v] writes another value than SMJ gives, or touches the wrong task groups.
  // Spec: SMJ showModeStateMachine collapseBelowPressed, expandBelowPressed, retractIntoParentPressed, expandOneLevelPressed
  test('claim 7: [^^], [vv], [^] and the head [v] on the program task group write the SMJ values', async () => {
    const stage = await openTheSample()
    try {
      const { page } = stage
      await toTheShallowestPicture(page)
      const program = taskGroupNamed(await readTree(page), ERP_PROGRAM_TASK_GROUP)
      const below = descendantsOf(await readTree(page), program.id).map((row) => row.id)
      expect(below.length, 'premise: the program task group has task groups below').toBeGreaterThan(0)
      const belowAre = async (wanted: ShowMode, why: string): Promise<void> => {
        const reading = await readTree(page)
        for (const id of below) expect(showModeOf(reading, id), `${why}: ${id}`).toBe(wanted)
      }
      await pressRowEntrance(page, program.id, TASK_GROUP_OPEN_ONE_LEVEL)
      await pressRowEntrance(page, program.id, TASK_GROUP_FOLD_ALL_BELOW)
      await belowAre('hiddenUntilZoomIn', 'SMJ collapseBelowPressed')
      expect(showModeOf(await readTree(page), program.id), 'SMJ: [^^] does not write the pressed task group').toBe('automatic')
      await pressRowEntrance(page, program.id, TASK_GROUP_OPEN_ALL_BELOW)
      await belowAre('shown', 'SMJ expandBelowPressed')
      await pressRowEntrance(page, program.id, TASK_GROUP_HIDE)
      expect(showModeOf(await readTree(page), program.id), 'SMJ retractIntoParentPressed: the pressed task group').toBe('hidden')
      await belowAre('hidden', 'SMJ retractIntoParentPressed: below the pressed task group')
      await pressEntrance(page, HEAD_OPEN_TOP_LEVEL)
      expect(showModeOf(await readTree(page), program.id), 'SMJ expandOneLevelPressed at the root: a hidden top task group -> shown').toBe('shown')
      await belowAre('hidden', 'SMJ: the head [v] reaches the top level only')
      await pressRowEntrance(page, program.id, TASK_GROUP_OPEN_ALL_BELOW)
      await belowAre('shown', 'SMJ expandBelowPressed: hidden -> shown')
    } finally {
      await stage.close()
    }
  })

  // Why: red if fit keeps a hiddenUntilZoomIn or shown task group, un-hides a task group, or its undo is not
  // one step that restores the values and keeps the new zoom.
  // Spec: IMPS-806, FR-055, HF-8
  test('claim 8: fit returns every value but hidden to automatic; one undo restores them', async () => {
    const stage = await openTheSample()
    try {
      const { page } = stage
      const start = await readTree(page)
      const program = taskGroupNamed(start, ERP_PROGRAM_TASK_GROUP)
      const other = start.rows.find((row) => row.parentId === null && row.id !== program.id)
      if (other === undefined) throw new Error('premise: a second top-level task group')
      await pressRowEntrance(page, other.id, TASK_GROUP_HIDE)
      // Why: [^^] counts drawn task groups only (IMPS-1979), so the children are drawn first.
      await pressRowEntrance(page, program.id, TASK_GROUP_OPEN_ONE_LEVEL)
      await pressRowEntrance(page, program.id, TASK_GROUP_FOLD_ALL_BELOW)
      const folded = await readTree(page)
      expect(withShowMode(folded, 'hiddenUntilZoomIn').length, 'premise: [^^] gave hiddenUntilZoomIn task groups').toBeGreaterThan(0)
      await pressEntrance(page, FIT)
      const fitted = await readTree(page)
      for (const row of fitted.rows) {
        const was = showModeOf(folded, row.id)
        expect(row.showMode, `SMJ fitPressed: ${row.label} from ${was}`).toBe(was === 'hidden' ? 'hidden' : 'automatic')
      }
      await pressEntrance(page, UNDO)
      const undone = await readTree(page)
      expect(showModes(undone), 'UN-17: the task group values come back in one step').toEqual(showModes(folded))
      expect(undone.verticalZoom, 'UN-8: the zoom stays the fitted one').toEqual(fitted.verticalZoom)
    } finally {
      await stage.close()
    }
  })

  // Why: red if a value change is not an unsaved edit or one undo step, or the undo brings back the zoom.
  test('claim 9: every value change is an unsaved edit and one undo step; the undo keeps the zoom', async () => {
    // Why: above ratio 1 the plan height is off its floor, so ZE-1 is false and the shrink writes a zoom;
    // the hiddenUntilZoomIn children of T1 are undrawn, which arms the head [vv].
    const stage = await openArranged({
      verticalZoom: { ratio: 1.5, automaticallyShownDepth: 5 },
      showModes: { T1a: 'hiddenUntilZoomIn', T1b: 'hiddenUntilZoomIn' },
    })
    try {
      const { page } = stage
      await saveDocument(page)
      const before = await readTree(page)
      await pressEntrance(page, HEAD_OPEN_EVERY_TASK_GROUP)
      const opened = await readTree(page)
      expect(showModes(opened), 'premise: the head [vv] changed values').not.toEqual(showModes(before))
      expect(await wouldWarn(page), 'FR-018 / UN-14: the change is an unsaved edit').toBe(true)
      await pressEntrance(page, VERTICAL_ZOOM_SHRINK)
      const shrunk = await readTree(page)
      expect(shrunk.verticalZoom, 'premise: the shrink moved the zoom').not.toEqual(opened.verticalZoom)
      expect(showModes(shrunk), 'SMJ: a zoom-out writes no show mode').toEqual(showModes(opened))
      await pressKey(page, 'SK-6')
      const undone = await readTree(page)
      expect(showModes(undone), 'UN-14: one step for the press').toEqual(showModes(before))
      expect(undone.verticalZoom, 'UN-8: the zoom is not undone').toEqual(shrunk.verticalZoom)
    } finally {
      await stage.close()
    }
  })

  // Why: red if a value is lost or changed by saving and opening.
  test('claim 10: the four values are saved and a reopened file draws them the same', async () => {
    const stage = await openTheSample()
    try {
      const { page } = stage
      await toTheShallowestPicture(page)
      const start = await readTree(page)
      const tops = start.rows.filter((row) => row.parentId === null && !isLeaf(start, row.id))
      if (tops.length < 4) throw new Error('premise: four top-level task groups with children')
      const [first, second, third, fourth] = tops
      // Why: bottom-up, so a task group opened above never pushes a task group still to press off the screen.
      await pressRowEntrance(page, fourth?.id ?? '', TASK_GROUP_HIDE)
      await pressRowEntrance(page, third?.id ?? '', TASK_GROUP_OPEN_ALL_BELOW)
      await pressRowEntrance(page, third?.id ?? '', TASK_GROUP_FOLD_ALL_BELOW)
      await pressRowEntrance(page, second?.id ?? '', TASK_GROUP_OPEN_ALL_BELOW)
      await pressRowEntrance(page, first?.id ?? '', TASK_GROUP_OPEN_ONE_LEVEL)
      const held = await readTree(page)
      expect([...new Set(showModes(held))].sort(), 'premise: all four values are held').toEqual(['automatic', 'hidden', 'hiddenUntilZoomIn', 'shown'])
      const drawn = await drawnRowIds(page)
      const body = await saveDocument(page)
      const saved = heldDocumentOf(JSON.parse(body)) as { scheduleData: { taskGroups?: { id: string; showMode?: ShowMode }[] } }
      expect((saved.scheduleData.taskGroups ?? []).map((row) => row.showMode ?? 'automatic'), 'AT-153: the file holds each value').toEqual(showModes(held))
      await openDocument(page, 'saved.json', body)
      const reopened = await readTree(page)
      expect(showModes(reopened), 'the file values').toEqual(showModes(held))
      expect(await drawnRowIds(page), 'T-329: the same picture').toEqual(drawn)
    } finally {
      await stage.close()
    }
  })

  // Why: red if the shrink right after opening steps from any zoom but the fit's (OP-10, FR-055,
  // ZE-1), so that the picture widens instead.
  test('opening: one task group shrink right after opening adds no task group', async () => {
    const stage = await openTheSampleAsOpened()
    try {
      const { page } = stage
      const opened = await drawnRowIds(page)
      await pressEntrance(page, VERTICAL_ZOOM_SHRINK)
      const added = (await drawnRowIds(page)).filter((id) => !opened.includes(id))
      expect(added, 'FR-018 / ZE-1: a shrink never draws more task groups').toEqual([])
    } finally {
      await stage.close()
    }
  })

  // Why: red if, from the opening picture, a shown child is taken away by the shrink (JDG-3662).
  test('claim 6 from the opening picture: [vv], then [v] on the program task group, then a shrink keeps its child', async () => {
    const stage = await openTheSampleAsOpened()
    try {
      const { page } = stage
      const start = await readTree(page)
      const program = taskGroupNamed(start, ERP_PROGRAM_TASK_GROUP)
      const children = childrenOf(start, program.id)
      expect(children.length, 'premise: the program task group has a child').toBeGreaterThan(0)
      await pressEntrance(page, HEAD_OPEN_EVERY_TASK_GROUP)
      await pressRowEntrance(page, program.id, TASK_GROUP_OPEN_ONE_LEVEL)
      const opened = await readTree(page)
      for (const child of children) expect(showModeOf(opened, child.id), `SMJ: ${child.label} is shown`).toBe('shown')
      await pressEntrance(page, VERTICAL_ZOOM_SHRINK)
      const drawn = await drawnRowIds(page)
      for (const child of children) {
        expect(drawn, `JDG-3662: ${child.label} is still drawn`).toContain(child.id)
      }
    } finally {
      await stage.close()
    }
  })
})
