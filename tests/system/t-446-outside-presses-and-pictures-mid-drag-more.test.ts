// File: t-446-outside-presses-and-pictures-mid-drag-more.test: FR-152 table T-446 on the shipped build: no UI part stops a press outside itself, and a picture mid-drag stays in the tier of what was grabbed.

import { expect, test, type Page } from '@playwright/test'

import { VIEWPORT, press, settle, taskGroupSelector } from '../use-case/uc-harness'
import { applied, documentWithTask, frame, opened, type Point } from './manual-scenarios-stage'

test.use({ viewport: VIEWPORT, locale: 'en-US' })

const PALETTE = '[data-role="Command Palette"]'
const FLOATING = ['Command Palette', 'Help Window', 'Search Window', 'Resource List', 'Holiday Settings']

// Why: the drawn extent of a part is the union of its own box and every drawn descendant's box.
const outsidePoints = (page: Page, role: string): Promise<readonly Point[]> =>
  page.evaluate(
    ({ role, width, height }) => {
      const part = document.querySelector(`[data-role="${role}"]`)
      if (part === null) return []
      const boxes = [part, ...part.querySelectorAll('*')].map((one) => one.getBoundingClientRect()).filter((r) => r.width > 0 && r.height > 0)
      const left = Math.min(...boxes.map((r) => r.left))
      const right = Math.max(...boxes.map((r) => r.right))
      const top = Math.min(...boxes.map((r) => r.top))
      const bottom = Math.max(...boxes.map((r) => r.bottom))
      const out: { x: number; y: number }[] = []
      for (const f of [0.1, 0.5, 0.9]) {
        out.push({ x: left - 3, y: top + (bottom - top) * f }, { x: right + 3, y: top + (bottom - top) * f })
        out.push({ x: left + (right - left) * f, y: top - 3 }, { x: left + (right - left) * f, y: bottom + 3 })
      }
      return out.filter((p) => p.x > 0 && p.y > 0 && p.x < width && p.y < height)
    },
    { role, width: VIEWPORT.width, height: VIEWPORT.height },
  )

const caughtBy = (page: Page, role: string, at: Point): Promise<boolean> =>
  page.evaluate(
    ({ role, at }) => {
      const hit = document.elementFromPoint(at.x, at.y)
      return hit !== null && hit.closest(`[data-role="${role}"]`) !== null
    },
    { role, at },
  )

// Spec: IMPS-1751
test('IMPS-1751: just outside each floating UI part a press reaches what lies beneath, never the part itself', async ({ page }) => {
  await opened(page)
  await documentWithTask(page, 'Basic design')
  for (const entry of ['IC-22', 'IC-117', 'IC-62', 'IC-132']) await press(page, entry)
  const caught: string[] = []
  for (const role of FLOATING) {
    const points = await outsidePoints(page, role)
    expect(points.length, `premise: ${role} stands on the screen`).toBeGreaterThan(0)
    for (const at of points) if (await caughtBy(page, role, at)) caught.push(`${role} at ${Math.round(at.x)},${Math.round(at.y)}`)
  }
  expect(caught).toEqual([])
})

// Why: the outermost data-role of every element, counted by kind; a kind that appears only mid-drag is the drag's picture.
const pictureKinds = (page: Page): Promise<Record<string, number>> =>
  page.evaluate(() => {
    const counts: Record<string, number> = {}
    for (const one of document.body.querySelectorAll('*')) {
      let outer = 'body'
      for (let at: Element | null = one; at !== null && at !== document.body; at = at.parentElement) {
        const role = at.getAttribute('data-role')
        if (role !== null) outer = role
      }
      const key = `${outer}|${one.tagName}|${one.getAttribute('data-figure')?.replace(/\d+/g, 'n') ?? ''}`
      counts[key] = (counts[key] ?? 0) + 1
    }
    return counts
  })

const newKinds = (before: Record<string, number>, during: Record<string, number>): readonly string[] =>
  Object.keys(during).filter((key) => (during[key] ?? 0) > (before[key] ?? 0))

const centerOf = async (page: Page, selector: string): Promise<Point> => {
  const box = await page.locator(selector).first().boundingBox()
  expect(box, `premise: ${selector} is drawn`).not.toBeNull()
  return { x: box!.x + box!.width / 2, y: box!.y + box!.height / 2 }
}

test.describe('IMPS-1753 the picture mid-drag stays in the tier of what was grabbed', () => {
  // Spec: IMPS-1753
  test('the palette follows its grip as itself and stays in front of an open window', async ({ page }) => {
    await opened(page)
    await documentWithTask(page, 'Basic design')
    await press(page, 'IC-117')
    const window = await page.locator('[data-role="Search Window"]').boundingBox()
    expect(window, 'premise: the search window stands').not.toBeNull()
    const grip = await centerOf(page, `${PALETTE} [data-icon="IC-53"]`)
    const paletteBefore = (await page.locator(PALETTE).boundingBox())!
    const before = await pictureKinds(page)
    const to = { x: window!.x + window!.width / 2, y: window!.y + 20 }
    await page.mouse.move(grip.x, grip.y)
    await page.mouse.down()
    for (let i = 1; i <= 8; i += 1) await page.mouse.move(grip.x + ((to.x - grip.x) * i) / 8, grip.y + ((to.y - grip.y) * i) / 8)
    await settle(page)
    const paletteDuring = (await page.locator(PALETTE).boundingBox())!
    const added = newKinds(before, await pictureKinds(page))
    const onTop = await caughtBy(page, 'Command Palette', to)
    await page.mouse.up()
    expect(Math.round(paletteDuring.x - paletteBefore.x), 'premise: the palette follows the grip').toBe(Math.round(to.x - grip.x))
    expect(added.filter((key) => !key.startsWith('Command Palette|') && !key.startsWith('Tooltip|')), 'nothing outside the palette pictures the move').toEqual([])
    expect(onTop, 'over the search window the moving palette stays in front (UZ-5 over UZ-6)').toBe(true)
  })

  // Spec: IMPS-1753
  test('the tentative dependency line is drawn in the Schedule Canvas, behind the palette it passes under', async ({ page }) => {
    await opened(page)
    const uid = await documentWithTask(page, 'Basic design')
    const bar = await centerOf(page, `[data-figure="task-${uid}-plan"]`)
    const palette = (await page.locator(PALETTE).boundingBox())!
    const under = { x: palette.x + palette.width / 2, y: palette.y + palette.height - 4 }
    await press(page, 'IC-61')
    const before = await pictureKinds(page)
    await page.mouse.move(bar.x, bar.y)
    await page.mouse.down()
    for (let i = 1; i <= 8; i += 1) await page.mouse.move(bar.x + ((under.x - bar.x) * i) / 8, bar.y + ((under.y - bar.y) * i) / 8)
    await settle(page)
    const added = newKinds(before, await pictureKinds(page))
    const front = await caughtBy(page, 'Command Palette', under)
    await page.mouse.up()
    expect(added.length, 'premise: a tentative line is drawn while pulling').toBeGreaterThan(0)
    expect(added.filter((key) => !key.startsWith('Schedule Canvas|') && !key.startsWith('Tooltip|'))).toEqual([])
    expect(front, 'where the line runs under the palette the palette is in front').toBe(true)
  })

  // Spec: IMPS-1753
  test('a task group carried under the palette is drawn behind it, in the Task Group Panel tier (UZ-11 under UZ-5)', async ({ page }) => {
    await opened(page)
    await documentWithTask(page, 'Basic design')
    const second = '5c0e0000-0000-4000-8000-000000000002'
    await applied(page, [{ type: 'createTaskGroup', id: second, name: 'Integration test', siblingIndex: 1 }], 'a second task group is made')
    await settle(page)
    const from = await centerOf(page, `${taskGroupSelector(second)} [data-task-group-grab]`)
    const palette = (await page.locator(PALETTE).boundingBox())!
    const to = { x: palette.x + palette.width / 2, y: palette.y + palette.height / 2 }
    await page.mouse.move(from.x, from.y)
    await page.mouse.down()
    for (let i = 1; i <= 8; i += 1) await page.mouse.move(from.x + ((to.x - from.x) * i) / 8, from.y + ((to.y - from.y) * i) / 8)
    await frame(page)
    // Why: the copy lets presses through, so it is made pressable for this one reading to ask which of it and the palette is in front.
    const front = await page.evaluate((palette) => {
      const copy = document.querySelector('[data-role="Drag Copy"]')
      if (copy === null) return 'no copy'
      const c = copy.getBoundingClientRect()
      const p = document.querySelector(palette)!.getBoundingClientRect()
      const left = Math.max(c.left, p.left)
      const right = Math.min(c.right, p.right)
      const top = Math.max(c.top, p.top)
      const bottom = Math.min(c.bottom, p.bottom)
      if (left >= right || top >= bottom) return 'no overlap'
      for (let at: HTMLElement | null = copy as HTMLElement; at !== null; at = at.parentElement) at.style.pointerEvents = 'auto'
      for (const inner of copy.querySelectorAll<HTMLElement>('*')) inner.style.pointerEvents = 'auto'
      const hit = document.elementFromPoint((left + right) / 2, (top + bottom) / 2)
      return hit?.closest('[data-role="Drag Copy"]') !== null ? 'Drag Copy' : hit?.closest(palette) !== null ? 'Command Palette' : String(hit?.closest('[data-role]')?.getAttribute('data-role'))
    }, PALETTE)
    await page.keyboard.press('Escape')
    await page.mouse.up()
    expect(['no copy', 'no overlap'], 'premise: the carried copy is drawn over the palette area').not.toContain(front)
    expect(front).toBe('Command Palette')
  })
})
