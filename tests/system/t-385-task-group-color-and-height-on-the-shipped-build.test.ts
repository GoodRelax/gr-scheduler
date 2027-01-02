// File: t-385-task-group-color-and-height-on-the-shipped-build.test: FR-042 table T-385 on the shipped build: the band color, the stripes, the band height and the name field focus, read from the spec alone.

import { expect, test, type Browser, type Page } from '@playwright/test'
import { bare, specTable } from '../contract/spec-table'
import { CLEARING_UP_MS, launchReferenceBrowser } from './live-app'
import { settle } from './cr-570-tree-state-stage'
import { rowIdOf } from './w3-t1-stage'
import { PROPERTIES, apply, bandOf, documentOf, figureAttribute, figureBox, hueAngleOf, openWith, rgbOf, themeRowAt } from './t-383-stage'

const CHILDREN = [1, 2, 3, 4, 5, 6]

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

// Why: one depth-1 task group holding six depth-2 ones; task group 2 holds three tasks on the same days, so three lanes.
/** @purity pure */
function treeDocument(): string {
  return documentOf(7, (doc) => {
    for (const index of CHILDREN) {
      doc.scheduleData.taskGroups[index].parentTaskGroupId = rowIdOf(0)
      doc.scheduleData.taskGroups[index].siblingIndex = index - 1
    }
    const third = doc.scheduleData.tasks[2]
    for (const uid of [8, 9]) {
      doc.scheduleData.tasks.push({ ...third, uid, name: `Task ${String(uid)}`, siblingIndex: uid - 1, grs: { ...third.grs } })
    }
  })
}

/** @purity semi-pure-mutable */
async function fills(page: Page, indexes: readonly number[]): Promise<string[]> {
  const found: string[] = []
  for (const index of indexes) {
    const fill = await figureAttribute(page, bandOf(index), 'fill')
    expect(fill, `premise: task group ${String(index)} draws a band`).not.toBeNull()
    found.push(JSON.stringify(rgbOf(fill ?? '')))
  }
  return found
}

/** @purity semi-pure-mutable */
async function heightOf(page: Page, index: number): Promise<number> {
  const box = await figureBox(page, bandOf(index))
  expect(box, `premise: task group ${String(index)} draws a band`).not.toBeNull()
  return box?.height ?? NaN
}

/** @purity pure */
function bandValueOf(name: string): string {
  const row = specTable('T-294').rows.find((one) => bare(one.cells[1] ?? '') === name)
  return bare(row?.cells[5] ?? '')
}

/** @purity non-pure */
async function titleSpot(page: Page, index: number): Promise<{ x: number; y: number }> {
  const spot = await page.evaluate((id: string) => {
    const name = document.querySelector(`[data-depth][data-group-id="${id}"] span`)
    const box = name?.getBoundingClientRect()
    return box === undefined ? null : { x: box.x + Math.min(10, box.width / 2), y: box.y + box.height / 2 }
  }, rowIdOf(index))
  expect(spot, `premise: the title of task group ${String(index)} is drawn`).not.toBeNull()
  return spot ?? { x: 0, y: 0 }
}

/** @purity semi-pure-mutable */
async function nameFieldFocused(page: Page): Promise<boolean> {
  return page.evaluate((panel: string) => {
    const focused = document.activeElement
    return focused instanceof HTMLTextAreaElement && focused.closest(panel) !== null && focused.getAttribute('data-field-kind') === 'text'
  }, PROPERTIES)
}

test.describe('T-385 the task group color and height', () => {
  test.setTimeout(180_000)

  // Spec: IMPS-171
  test('IMPS-171 a chosen color and minimum height draw the band in that color and that height', async () => {
    const stage = await openWith(need(), treeDocument())
    try {
      await apply(stage.page, [{ type: 'editTaskGroup', taskGroupId: rowIdOf(4), set: { style: { color: { type: 'palette', name: 'green' } }, minHeightPx: 80 } }])
      expect(await fills(stage.page, [4]), 'the T-294 band value of green').toEqual([JSON.stringify(rgbOf(bandValueOf('green')))])
      expect(await heightOf(stage.page, 4), 'the minimum height at display scale 1').toBeCloseTo(80, 0)
    } finally {
      await stage.close()
    }
  })

  // Spec: IMPS-178
  test('IMPS-178 an uncolored task group is drawn in the band color its depth and position resolve from the theme hue', async () => {
    const stage = await openWith(need(), treeDocument())
    try {
      for (const hue of ['blue', 'red']) {
        await apply(stage.page, [{ type: 'editDocumentSettings', set: { themeHue: hue } }])
        const angle = hueAngleOf(hue)
        expect(await fills(stage.page, [0]), `${hue}: the depth-1 task group is S-166`).toEqual([JSON.stringify(rgbOf(themeRowAt('S-166', 'light', angle)))])
        const stripes = new Set([themeRowAt('S-164', 'light', angle), themeRowAt('S-167', 'light', angle)].map((one) => JSON.stringify(rgbOf(one))))
        for (const fill of await fills(stage.page, CHILDREN)) expect(stripes.has(fill), `${hue}: a depth-2 band ${fill} is S-164 or S-167`).toBe(true)
      }
    } finally {
      await stage.close()
    }
  })

  // Spec: IMPS-179
  test('IMPS-179 with no minimum height the band height follows the lane count', async () => {
    const stage = await openWith(need(), treeDocument())
    try {
      const one = await heightOf(stage.page, 1)
      const three = await heightOf(stage.page, 2)
      expect(one, 'premise: a one-lane band has a height').toBeGreaterThan(0)
      expect(three, 'three lanes take three times one lane').toBeCloseTo(3 * one, 0)
    } finally {
      await stage.close()
    }
  })

  // Spec: IMPS-189, IMPS-190
  test('IMPS-189 IMPS-190 the stripes alternate by position and do not move when one task group is colored', async () => {
    const stage = await openWith(need(), treeDocument())
    try {
      const before = await fills(stage.page, CHILDREN)
      for (let at = 0; at + 1 < before.length; at += 1) expect(before[at], `children ${String(at)} and ${String(at + 1)} differ`).not.toBe(before[at + 1])
      for (let at = 0; at + 2 < before.length; at += 1) expect(before[at], `children ${String(at)} and ${String(at + 2)} match`).toBe(before[at + 2])
      await apply(stage.page, [{ type: 'editTaskGroup', taskGroupId: rowIdOf(3), set: { style: { color: { type: 'palette', name: 'orange' } } } }])
      const after = await fills(stage.page, CHILDREN)
      expect(after[2], 'premise: the colored task group changed').not.toBe(before[2])
      expect(after.filter((_one, at) => at !== 2), 'the other stripes stay').toEqual(before.filter((_one, at) => at !== 2))
    } finally {
      await stage.close()
    }
  })

  // Spec: IMPS-177
  test('IMPS-177 only the MK-13 double-click moves the focus to the name field', async () => {
    const stage = await openWith(need(), treeDocument())
    try {
      const first = await titleSpot(stage.page, 2)
      await stage.page.mouse.click(first.x, first.y)
      await settle(stage.page)
      expect(await nameFieldFocused(stage.page), 'a single click leaves the name field unfocused').toBe(false)
      const second = await titleSpot(stage.page, 3)
      await stage.page.mouse.dblclick(second.x, second.y)
      await settle(stage.page)
      expect(await nameFieldFocused(stage.page), 'the double-click focuses the name field').toBe(true)
    } finally {
      await stage.close()
    }
  })
})
