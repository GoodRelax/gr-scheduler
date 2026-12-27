// File: t-621-zoom-to-fit-on-the-shipped-build.test: FR-055 table T-621 on the shipped build: fit on an empty document, an axis that cannot fit, and the floor of the smallest view.

import { expect, test, type Browser, type Page } from '@playwright/test'
import { bare, specTable } from '../contract/spec-table'
import { CLEARING_UP_MS, launchReferenceBrowser } from './live-app'
import { FIT, drawnRowIds, pressEntrance, settle, shrinkToTheEnd } from './cr-570-tree-state-stage'
import { readDocumentOf, rowIdOf } from './w3-t1-stage'
import { apply, documentOf, openWith } from './t-383-stage'

const LEFT_EDGE = '2026-05-11'

let browser: Browser | null = null

test.beforeAll(async () => {
  browser = await launchReferenceBrowser()
})

test.afterAll(async () => {
  test.setTimeout(CLEARING_UP_MS)
  await browser?.close()
})

const need = (): Browser => {
  if (browser === null) throw new Error('no browser')
  return browser
}

/** @purity semi-pure-mutable */
async function drawnDepths(page: Page): Promise<{ id: string; depth: number }[]> {
  return page.evaluate(() =>
    Array.from(document.querySelectorAll('[data-depth][data-group-id]')).map((one) => ({ id: one.getAttribute('data-group-id') ?? '', depth: Number(one.getAttribute('data-depth')) })),
  )
}

// Why: task groups 0 and 3 at depth 1 with children below; task 2 is a WBS child of task 1, both in task group 0.
/** @purity pure */
function treeDocument(): string {
  return documentOf(6, (doc) => {
    const groups = doc.scheduleData.taskGroups
    groups[1].parentTaskGroupId = rowIdOf(0)
    groups[1].siblingIndex = 0
    groups[2].parentTaskGroupId = rowIdOf(1)
    groups[2].siblingIndex = 0
    groups[4].parentTaskGroupId = rowIdOf(3)
    groups[4].siblingIndex = 0
    groups[5].parentTaskGroupId = rowIdOf(3)
    groups[5].siblingIndex = 1
    groups.forEach((one: any) => (one.showMode = 'automatic'))
    const tasks = doc.scheduleData.tasks
    tasks[1].parentTaskUid = 1
    tasks[1].siblingIndex = 0
    tasks[1].grs.taskGroupId = rowIdOf(0)
  })
}

test.describe('T-621 fit to the screen', () => {
  test.setTimeout(240_000)

  // Spec: IMPS-805
  test('IMPS-805 fit on a document with nothing to draw goes back to zoom 1 at the saved left edge day', async () => {
    const stage = await openWith(need(), documentOf(1, () => undefined))
    try {
      await apply(stage.page, [{ type: 'deleteTask', taskUid: 1 }])
      await apply(stage.page, [{ type: 'deleteTaskGroup', taskGroupId: rowIdOf(0) }])
      const left = (await readDocumentOf(stage.page)).scheduleData.taskGroups[0].id
      const scrollPosition = { type: 'fixed', leftEdgeDay: LEFT_EDGE, leftEdgeDayOffsetPercent: 0, topEdgeTaskGroupId: left, topEdgeTaskGroupOffsetPercent: 0 }
      await apply(stage.page, [{ type: 'editDocumentSettings', set: { dayWidthPx: 12, scrollPosition } }])
      // Why: Agent API 2.0.0 moves the vertical ratio by verticalZoomTo (CM-119), sent alone in its batch, not by editDocumentSettings.
      await apply(stage.page, [{ type: 'verticalZoomTo', targetRatio: 2 }])
      const held = await readDocumentOf(stage.page)
      // Why: a document keeps at least one task group (the schema's minItems), so the emptiest one holds a single empty task group.
      expect((held.scheduleData.tasks ?? []).length, 'premise: no task is left to draw').toBe(0)
      expect((held.scheduleData.highlightBoxes ?? []).length + (held.scheduleData.commentBoxes ?? []).length, 'premise: no annotation').toBe(0)
      expect(held.documentSettings.dayWidthPx, 'premise: the zoom is not 1').toBe(12)
      // Why: verticalZoomTo stops at the vertical upper limit (ZE-9, IMPS-1469), which may lie below 2.
      expect(held.documentSettings.verticalZoom?.ratio, 'premise: the vertical zoom is not 1').toBeGreaterThan(1)
      expect(await pressEntrance(stage.page, FIT), 'IC-10 is on the screen').toBe(true)
      const settings = (await readDocumentOf(stage.page)).documentSettings
      const unit = Number(bare(specTable('T-203').rows.find((row) => row.id === 'S-75')?.cells[2] ?? ''))
      expect(Number.isFinite(unit), 'premise: S-75 states the day width at zoom 1').toBe(true)
      expect(settings.dayWidthPx, 'the horizontal zoom is back to 1').toBe(unit)
      expect(settings.verticalZoom?.ratio ?? 1, 'the vertical zoom is back to 1').toBe(1)
      expect(settings.scrollPosition?.leftEdgeDay, 'the view stands at scrollPosition.leftEdgeDay').toBe(LEFT_EDGE)
    } finally {
      await stage.close()
    }
  })

  // Spec: IMPS-804
  test('IMPS-804 when the task groups cannot all fit, fit leaves the vertical axis scrolling', async () => {
    const stage = await openWith(need(), documentOf(200, () => undefined))
    try {
      expect(await pressEntrance(stage.page, FIT), 'IC-10 is on the screen').toBe(true)
      const before = await drawnRowIds(stage.page)
      expect(before.length, 'premise: two hundred depth-1 task groups do not all fit').toBeLessThan(200)
      const box = await stage.page.evaluate(() => document.querySelector('[data-role="Schedule Canvas"] svg')?.getBoundingClientRect() ?? null)
      await stage.page.mouse.move((box?.x ?? 0) + (box?.width ?? 0) / 2, (box?.y ?? 0) + (box?.height ?? 0) / 2)
      for (let turn = 0; turn < 5; turn += 1) await stage.page.mouse.wheel(0, 400)
      await settle(stage.page)
      expect((await drawnRowIds(stage.page))[0], 'the wheel still scrolls the task groups').not.toBe(before[0])
    } finally {
      await stage.close()
    }
  })

  // Spec: IMPS-811
  test('IMPS-811 at the smallest view only depth 1 is drawn, a pinned deeper task group kept', async () => {
    const stage = await openWith(need(), treeDocument())
    try {
      await apply(stage.page, [{ type: 'pinTaskGroup', taskGroupId: rowIdOf(4) }])
      await shrinkToTheEnd(stage.page)
      const drawn = await drawnDepths(stage.page)
      const top = Math.min(...drawn.map((one) => one.depth))
      expect(drawn.map((one) => one.id), 'premise: the depth-1 task groups are drawn').toEqual(expect.arrayContaining([rowIdOf(0), rowIdOf(3)]))
      expect(drawn.filter((one) => one.depth !== top && one.id !== rowIdOf(4)), 'nothing deeper than depth 1 but the pinned one').toEqual([])
      expect(drawn.map((one) => one.id), 'the pinned depth-2 task group is kept').toContain(rowIdOf(4))
    } finally {
      await stage.close()
    }
  })

  // Spec: IMPS-811, IMPS-770
  // Why: the floor counts task group depth only (Chapter 5.4), so a drawn group draws its WBS children too.
  test('IMPS-811 at the smallest view a WBS depth-2 task in a depth-1 task group is still drawn', async () => {
    const stage = await openWith(need(), treeDocument())
    try {
      await shrinkToTheEnd(stage.page)
      const plans = await stage.page.evaluate(() => Array.from(document.querySelectorAll('[data-role="Schedule Canvas"] svg [data-figure$="-plan"]')).map((one) => one.getAttribute('data-figure')))
      expect(plans, 'premise: the WBS depth-1 task is drawn').toContain('task-1-plan')
      expect(plans, 'the WBS depth-2 task in the same depth-1 task group is drawn').toContain('task-2-plan')
    } finally {
      await stage.close()
    }
  })
})
