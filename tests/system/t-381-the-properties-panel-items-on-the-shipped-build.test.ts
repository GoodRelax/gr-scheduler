// File: t-381-the-properties-panel-items-on-the-shipped-build.test: FR-006 table T-381 on the shipped build: where the Properties Panel puts names, entries and units, read from the spec alone.

import { expect, test, type Browser, type Page } from '@playwright/test'
import { specTable } from '../contract/spec-table'
import { CLEARING_UP_MS, launchReferenceBrowser } from './live-app'
import { settle } from './cr-570-tree-state-stage'
import { readDocumentOf } from './w3-t1-stage'
import { PROPERTIES, apply, openSample, openTaskPanel } from './t-383-stage'

const LONG_NAME = 'Integration test coordinator for the second delivery wave of the whole product line'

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

interface Box {
  readonly left: number
  readonly right: number
  readonly top: number
  readonly bottom: number
}

/** @purity semi-pure-mutable */
async function entryBoxes(page: Page, row: string): Promise<Box[]> {
  return page.evaluate(
    ({ panel, id }: { panel: string; id: string }) =>
      Array.from(document.querySelectorAll(`${panel} input[data-field-row="${id}"], ${panel} textarea[data-field-row="${id}"]`)).map((one) => {
        const r = one.getBoundingClientRect()
        return { left: r.left, right: r.right, top: r.top, bottom: r.bottom }
      }),
    { panel: PROPERTIES, id: row },
  )
}

/** @purity semi-pure-mutable */
async function oneEntry(page: Page, row: string): Promise<Box> {
  const found = await entryBoxes(page, row)
  expect(found.length, `premise: ${row} draws one entry`).toBe(1)
  return found[0] as Box
}

/** @purity semi-pure-mutable */
async function entryFontPx(page: Page): Promise<number[]> {
  return page.evaluate(
    (panel: string) => Array.from(document.querySelectorAll(`${panel} input[data-field-row]`)).map((one) => parseFloat(getComputedStyle(one).fontSize)),
    PROPERTIES,
  )
}

// Why: the Panel Divider is pulled right by a real pointer until the panel stops shrinking.
/** @purity non-pure */
async function narrowThePanel(page: Page): Promise<number> {
  const at = await page.evaluate(() => {
    const box = document.querySelector('[data-role="Panel Divider"]')?.getBoundingClientRect()
    return box === undefined ? null : { x: box.x + box.width / 2, y: box.y + box.height / 2 }
  })
  expect(at, 'premise: the Panel Divider is on the screen').not.toBeNull()
  if (at === null) return NaN
  await page.mouse.move(at.x, at.y)
  await page.mouse.down()
  await page.mouse.move(at.x + 900, at.y, { steps: 12 })
  await page.mouse.up()
  await settle(page)
  return page.evaluate((panel: string) => document.querySelector(panel)?.getBoundingClientRect().width ?? NaN, PROPERTIES)
}

test.describe('T-381 the Properties Panel items', () => {
  test.setTimeout(180_000)

  // Spec: IMPS-2
  test('IMPS-2 after the task is moved on the canvas the panel shows its moved start', async () => {
    const stage = await openSample(need())
    try {
      const uid = await openTaskPanel(stage.page)
      const before = await stage.page.inputValue(`${PROPERTIES} input[data-field-row="PR-3"]`)
      const at = await stage.page.evaluate((id: string) => {
        const box = document.querySelector(`[data-role="Schedule Canvas"] svg [data-figure="task-${id}-plan"]`)?.getBoundingClientRect()
        return box === undefined ? null : { x: box.x + box.width / 2, y: box.y + box.height / 2 }
      }, uid)
      expect(at, 'premise: the bar is drawn').not.toBeNull()
      if (at === null) return
      await stage.page.mouse.move(at.x, at.y)
      await stage.page.mouse.down()
      await stage.page.mouse.move(at.x + 80, at.y, { steps: 10 })
      await stage.page.mouse.up()
      await settle(stage.page)
      const task = (await readDocumentOf(stage.page)).scheduleData.tasks.find((one: { uid: number }) => one.uid === Number(uid))
      const after = await stage.page.inputValue(`${PROPERTIES} input[data-field-row="PR-3"]`)
      expect(String(task?.start ?? '').slice(0, 10), 'premise: the drag moved the task').not.toBe(before)
      expect(after, 'the panel follows the moved task').toBe(String(task?.start ?? '').slice(0, 10))
    } finally {
      await stage.close()
    }
  })

  // Spec: IMPS-35, IMPS-54
  test('IMPS-35 IMPS-54 the check box starts at the value column left edge and the actual length unit stands right of its entry', async () => {
    const stage = await openSample(need())
    try {
      await openTaskPanel(stage.page)
      const check = await oneEntry(stage.page, 'PR-8')
      const date = await oneEntry(stage.page, 'PR-3')
      expect(Math.abs(check.left - date.left), `PR-8 at ${String(check.left)}, PR-3 at ${String(date.left)}`).toBeLessThanOrEqual(1)
      const length = await oneEntry(stage.page, 'PR-5')
      const unit = await stage.page.evaluate((panel: string) => {
        const entry = document.querySelector(`${panel} input[data-field-row="PR-5"]`)
        const word = Array.from(entry?.parentElement?.querySelectorAll('span') ?? []).find((one) => (one.textContent ?? '').trim() !== '')
        const r = word?.getBoundingClientRect()
        return r === undefined ? null : { left: r.left, top: r.top, bottom: r.bottom, text: word?.textContent ?? '' }
      }, PROPERTIES)
      expect(unit, 'a unit word is drawn beside PR-5').not.toBeNull()
      expect(unit?.left ?? -1, 'the unit is right of the entry').toBeGreaterThanOrEqual(length.right - 0.5)
      expect((unit?.top ?? 0) < length.bottom && (unit?.bottom ?? 0) > length.top, 'on the same line').toBe(true)
    } finally {
      await stage.close()
    }
  })

  // Spec: IMPS-40
  test('IMPS-40 no item name runs out of the item name column, at the default and the narrowest panel', async () => {
    const stage = await openSample(need())
    try {
      await openTaskPanel(stage.page)
      for (const when of ['default', 'narrowest']) {
        if (when === 'narrowest') await narrowThePanel(stage.page)
        const spills = await stage.page.evaluate((panel: string) => {
          const rows = Array.from(document.querySelectorAll(`${panel} [data-field-row][data-editable]`))
          return rows.flatMap((row) => {
            const name = row.firstElementChild as HTMLElement | null
            const value = name?.nextElementSibling
            if (name === null || value === null || value === undefined) return []
            const n = name.getBoundingClientRect()
            const v = value.getBoundingClientRect()
            const out = name.scrollWidth > name.clientWidth + 1 || n.right > v.left + 0.5
            return out ? [`${row.getAttribute('data-field-row') ?? ''} ${String(n.right)} > ${String(v.left)}`] : []
          })
        }, PROPERTIES)
        expect(spills, `${when}: names that spill`).toEqual([])
      }
    } finally {
      await stage.close()
    }
  })

  // Spec: IMPS-49, IMPS-50
  test('IMPS-49 IMPS-50 at the narrowest panel a row of two entries wraps and no entry font shrinks', async () => {
    const stage = await openSample(need(), 64)
    try {
      // Why: the fit span row (K-141) of the settings panel is a row that still holds two entries.
      await stage.page.click('[data-icon="IC-17"]')
      await settle(stage.page)
      const fonts = await entryFontPx(stage.page)
      await narrowThePanel(stage.page)
      expect(await entryFontPx(stage.page), 'the entry font sizes stay').toEqual(fonts)
      const [first, second] = await entryBoxes(stage.page, 'K-141')
      expect(second, 'premise: K-141 draws two entries').toBeDefined()
      const room = await stage.page.evaluate((panel: string) => {
        const entry = document.querySelector(`${panel} input[data-field-row="K-141"]`)
        return entry?.parentElement?.getBoundingClientRect().width ?? NaN
      }, PROPERTIES)
      const needed = (first?.right ?? 0) - (first?.left ?? 0) + (second?.right ?? 0) - (second?.left ?? 0)
      expect(needed, 'premise: the two entries cannot stand side by side in the value column').toBeGreaterThan(room)
      expect(second?.top ?? 0, 'the second entry wraps below the first').toBeGreaterThanOrEqual(first?.bottom ?? Infinity)
    } finally {
      await stage.close()
    }
  })

  // Spec: IMPS-42
  test('IMPS-42 the room beside the value is S-199 times the entry font, at every host font size', async () => {
    const times = Number(/[\d.]+/.exec(specTable('T-206').rows.find((row) => row.id === 'S-199')?.cells[1] ?? '')?.[0])
    expect(times, 'premise: S-199 is a number').toBeGreaterThan(1)
    for (const standard of [16, 40, 64]) {
      const stage = await openSample(need(), standard)
      try {
        await openTaskPanel(stage.page)
        const entry = await oneEntry(stage.page, 'PR-40')
        const font = await stage.page.evaluate((panel: string) => parseFloat(getComputedStyle(document.querySelector(`${panel} input[data-field-row="PR-40"]`) as Element).fontSize), PROPERTIES)
        expect(entry.right - entry.left, `host ${String(standard)} px: at least ${String(times)} x ${String(font)} px`).toBeGreaterThanOrEqual(times * font)
      } finally {
        await stage.close()
      }
    }
  })

  // Spec: IMPS-64
  test('IMPS-64 the opened candidate list shows a long name whole', async () => {
    const stage = await openSample(need())
    try {
      await apply(stage.page, [{ type: 'createResource', name: LONG_NAME }])
      await openTaskPanel(stage.page)
      await stage.page.click(`${PROPERTIES} button[data-field-row="PR-16"][data-field-kind="choice"]`)
      await settle(stage.page)
      const shown = await stage.page.evaluate(
        ({ panel, name }: { panel: string; name: string }) =>
          Array.from(document.querySelectorAll('body *'))
            .filter((one) => one.children.length === 0 && (one.textContent ?? '').includes(name.slice(0, 20)) && one.closest(`${panel} button[data-field-row="PR-16"]`) === null)
            .map((one) => {
              const element = one as HTMLElement
              const r = element.getBoundingClientRect()
              return { text: element.textContent ?? '', clipped: element.scrollWidth > element.clientWidth + 1, visible: r.width > 0 && r.height > 0 }
            }),
        { panel: PROPERTIES, name: LONG_NAME },
      )
      const listed = shown.filter((one) => one.visible)
      expect(listed.length, 'premise: the open list carries the long name').toBeGreaterThan(0)
      for (const one of listed) {
        expect(one.text.trim(), 'the name is whole').toBe(LONG_NAME)
        expect(one.clipped, 'the name is not cut by its box').toBe(false)
      }
    } finally {
      await stage.close()
    }
  })
})
