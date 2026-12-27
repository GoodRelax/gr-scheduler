// File: cr-570-tree-state-drawing-and-arming.test: CR-570 section 9 claims 12-13 on the shipped build: which task groups T-329 draws, and when an entrance is armed (14.6, RS-28..RS-32).

import { expect, test, type Browser, type Page } from '@playwright/test'
import { specTable } from '../contract/spec-table'
import { CLEARING_UP_MS, launchReferenceBrowser } from './live-app'
import {
  HEAD_OPEN_EVERY_TASK_GROUP,
  DEEP_VERTICAL_ZOOM,
  REQUIREMENTS,
  SHALLOW_VERTICAL_ZOOM,
  documentOf,
  type Arrangement,
  TASK_GROUP_FOLD_ALL_BELOW,
  TASK_GROUP_OPEN_ALL_BELOW,
  TASK_GROUP_OPEN_ONE_LEVEL,
  drawnRowIds,
  isArmed,
  isTaskGroupEntranceArmed,
  openDocument,
  openStage,
  pressEntrance,
  pressRowEntrance,
  readTree,
  toldReason,
  type Stage,
} from './cr-570-tree-state-stage'

const T_329_DRAWS_WHEN =
  '`GRS` は、表 T-329 の種類が「すべて要る」の行がすべて成り立ち、「どれか 1 つ」の行が 1 つでも成り立つときだけ、タスクグループを描くこと'
const HF_10_FAINT_WHEN = '折りたたまれているタスクグループ（`IMPS-1979`）が 1 つも無いときだけ、`HF-10` のボタンを `FR-029` に従って薄く描くこと'

let browser: Browser | null = null

// Spec: T-329
test.beforeAll(async () => {
  browser = await launchReferenceBrowser()
})

// Spec: T-329
test.afterAll(async () => {
  test.setTimeout(CLEARING_UP_MS)
  await browser?.close()
})

/** @purity non-pure */
async function openArranged(arranged: Arrangement): Promise<Stage> {
  if (browser === null) throw new Error('the reference browser was not opened')
  const stage = await openStage(browser)
  await openDocument(stage.page, 'arranged.json', documentOf(arranged))
  const reading = await readTree(stage.page)
  expect(reading.verticalZoom, 'premise: the file zoom is kept (OP-10 does not fit a placed file)').toEqual(arranged.verticalZoom)
  return stage
}

/** @purity non-pure */
async function drawnSorted(page: Page): Promise<string[]> {
  return [...(await drawnRowIds(page))].sort()
}

// Spec: T-329, HF-10
test('the manuscript: table T-329 and the HF-10 faint rule this file presses', () => {
  expect(REQUIREMENTS).toContain(T_329_DRAWS_WHEN)
  expect(REQUIREMENTS).toContain(HF_10_FAINT_WHEN)
  const kinds = specTable('T-329').rows.map((row) => `${row.id}`)
  expect(kinds).toEqual(['TD-1', 'TD-2', 'TD-3', 'TD-4', 'TD-5', 'TD-6', 'TD-7', 'TD-8'])
})

const DRAWING_CASES: readonly { readonly name: string; readonly arranged: Arrangement; readonly drawn: readonly string[] }[] = [
  {
    name: 'TD-4: every depth within the zoom is drawn',
    arranged: { verticalZoom: DEEP_VERTICAL_ZOOM },
    drawn: ['T1', 'T1a', 'T1a1', 'T1a1x', 'T1b', 'T2', 'T2a', 'T3'],
  },
  {
    name: 'TD-4: only depth 1 at automaticallyShownDepth 1',
    arranged: { verticalZoom: SHALLOW_VERTICAL_ZOOM },
    drawn: ['T1', 'T2', 'T3'],
  },
  {
    // Why: JDG-3662: shown draws the task group at any depth, and automatic ancestors on its path stand as headings.
    name: 'TD-7: a shown deep task group keeps its ancestors and itself; its automatic child stays past the depth',
    arranged: { verticalZoom: SHALLOW_VERTICAL_ZOOM, showModes: { T1a1: 'shown' } },
    drawn: ['T1', 'T1a', 'T1a1', 'T2', 'T3'],
  },
  {
    name: 'TD-3 beats TD-7: a hiddenUntilZoomIn ancestor hides a shown task group',
    arranged: { verticalZoom: SHALLOW_VERTICAL_ZOOM, showModes: { T1a: 'hiddenUntilZoomIn', T1b: 'hiddenUntilZoomIn', T1a1: 'shown' } },
    drawn: ['T1', 'T2', 'T3'],
  },
  {
    name: 'TD-2: a hidden task group is not drawn beside its shown sibling',
    arranged: { verticalZoom: SHALLOW_VERTICAL_ZOOM, showModes: { T1a: 'hidden', T1b: 'shown' } },
    drawn: ['T1', 'T1b', 'T2', 'T3'],
  },
  {
    name: 'TD-3 beats TD-4: a hidden task group takes its subtree even at the deep zoom',
    arranged: { verticalZoom: DEEP_VERTICAL_ZOOM, showModes: { T1a: 'hidden' } },
    drawn: ['T1', 'T1b', 'T2', 'T2a', 'T3'],
  },
  {
    name: 'TD-5: a pinned deep task group is drawn',
    arranged: { verticalZoom: SHALLOW_VERTICAL_ZOOM, pinned: ['T1a1'] },
    drawn: ['T1', 'T1a1', 'T2', 'T3'],
  },
  {
    name: 'CR-862 TD-3: a pinned task group under a hidden ancestor is drawn; the ancestor and its children are not',
    arranged: { verticalZoom: DEEP_VERTICAL_ZOOM, showModes: { T1a: 'hidden' }, pinned: ['T1a1'] },
    drawn: ['T1', 'T1a1', 'T1b', 'T2', 'T2a', 'T3'],
  },
  {
    name: 'CR-862 TD-2: a pinned task group whose own showMode is hidden is drawn; its children are not',
    arranged: { verticalZoom: DEEP_VERTICAL_ZOOM, showModes: { T1a1: 'hidden' }, pinned: ['T1a1'] },
    drawn: ['T1', 'T1a', 'T1a1', 'T1b', 'T2', 'T2a', 'T3'],
  },
  {
    name: 'CR-862 TD-3 / TD-5: a pinned deep task group under a hiddenUntilZoomIn ancestor is drawn at depth 1',
    arranged: { verticalZoom: SHALLOW_VERTICAL_ZOOM, showModes: { T1a: 'hiddenUntilZoomIn', T1b: 'hiddenUntilZoomIn' }, pinned: ['T1a1'] },
    drawn: ['T1', 'T1a1', 'T2', 'T3'],
  },
]

// Spec: T-329
test.describe('claim 12: table T-329, row by row', () => {
  test.describe.configure({ timeout: 180_000 })
  for (const one of DRAWING_CASES) {
    // Why: red if the panel draws a task group T-329 does not, or leaves out one it does.
    test(one.name, async () => {
      const stage = await openArranged(one.arranged)
      try {
        expect(await drawnSorted(stage.page), T_329_DRAWS_WHEN).toEqual([...one.drawn].sort())
      } finally {
        await stage.close()
      }
    })
  }
})

// Spec: T-233, HF-10, RS-31, HF-11, RS-29, HF-13, RS-30, HF-2, RS-28
test.describe('claim 13: when an entrance is armed (CR-570 14.6), and a faint press that T-233 hides', () => {
  test.describe.configure({ timeout: 180_000 })

  test('HF-10 / RS-31: every task group drawn and nothing folded -- the head [vv] is faint and RS-31 is hidden', async () => {
    const stage = await openArranged({ verticalZoom: DEEP_VERTICAL_ZOOM })
    try {
      const { page } = stage
      const before = JSON.stringify(await readTree(page))
      expect(await isArmed(page, HEAD_OPEN_EVERY_TASK_GROUP), HF_10_FAINT_WHEN).toBe(false)
      await pressEntrance(page, HEAD_OPEN_EVERY_TASK_GROUP)
      expect(await toldReason(page, 'RS-31'), 'T-233: RS-31 is hidden, the faint press tells nothing').toBe(false)
      expect(JSON.stringify(await readTree(page)), 'FR-029: the faint press changes nothing').toBe(before)
    } finally {
      await stage.close()
    }
  })

  test('HF-10: nothing folded but the zoom drops depth 2 -- the head [vv] is armed', async () => {
    const stage = await openArranged({ verticalZoom: SHALLOW_VERTICAL_ZOOM })
    try {
      expect(await isArmed(stage.page, HEAD_OPEN_EVERY_TASK_GROUP), HF_10_FAINT_WHEN).toBe(true)
    } finally {
      await stage.close()
    }
  })

  test('HF-11 / RS-29: a task group with no drawn child -- [^^] is faint and RS-29 is hidden', async () => {
    const stage = await openArranged({ verticalZoom: SHALLOW_VERTICAL_ZOOM })
    try {
      const { page } = stage
      expect(await isTaskGroupEntranceArmed(page, 'T1', TASK_GROUP_FOLD_ALL_BELOW), 'RS-29: T1 draws no child').toBe(false)
      await pressRowEntrance(page, 'T1', TASK_GROUP_FOLD_ALL_BELOW)
      expect(await toldReason(page, 'RS-29')).toBe(false)
    } finally {
      await stage.close()
    }
  })

  test('HF-13 / RS-30 and HF-2 / RS-28: nothing to bring back -- [v] and [vv] are faint and their reasons are hidden', async () => {
    const stage = await openArranged({ verticalZoom: DEEP_VERTICAL_ZOOM })
    try {
      const { page } = stage
      expect(await isTaskGroupEntranceArmed(page, 'T2', TASK_GROUP_OPEN_ONE_LEVEL), 'RS-30: T2a is drawn by the zoom').toBe(false)
      await pressRowEntrance(page, 'T2', TASK_GROUP_OPEN_ONE_LEVEL)
      expect(await toldReason(page, 'RS-30')).toBe(false)
      expect(await isTaskGroupEntranceArmed(page, 'T3', TASK_GROUP_OPEN_ALL_BELOW), 'RS-28: T3 has nothing below').toBe(false)
      await pressRowEntrance(page, 'T3', TASK_GROUP_OPEN_ALL_BELOW)
      expect(await toldReason(page, 'RS-28')).toBe(false)
    } finally {
      await stage.close()
    }
  })


})
