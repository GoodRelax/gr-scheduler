// File: dfc-3710-the-fill-opacity-fields-on-the-shipped-build.test: DFC-3710 on the shipped build: the fill opacity fields of a comment box (PR-27) and a highlight box (PR-24), 100 = opaque.

import { expect, test, type Page } from '@playwright/test'

import { enableAgentApi, launch, press, readDocument, settle, VIEWPORT, type Box } from '../use-case/uc-harness'

test.use({ viewport: VIEWPORT, locale: 'ja-JP' })

type Point = { x: number; y: number }

const PROPERTIES_PANEL = '[data-role="Properties Panel"]'

const opacityField = (row: string): string => `${PROPERTIES_PANEL} [data-field-row="${row}"] input[type="number"]`

/** @purity non-pure */
async function boxOf(page: Page, selector: string): Promise<Box | null> {
  return page.evaluate((selector) => {
    const element = document.querySelector(selector)
    if (!element) return null
    const r = element.getBoundingClientRect()
    return { x: r.x, y: r.y, w: r.width, h: r.height }
  }, selector)
}

/** @purity non-pure */
async function pressAt(page: Page, at: Point): Promise<void> {
  await page.mouse.move(at.x, at.y)
  await page.mouse.down()
  await page.mouse.up()
  await settle(page)
}

/** @purity non-pure */
async function pull(page: Page, from: Point, to: Point): Promise<void> {
  await page.mouse.move(from.x, from.y)
  await page.mouse.down()
  await page.mouse.move((from.x + to.x) / 2, (from.y + to.y) / 2)
  await page.mouse.move(to.x, to.y)
  await page.mouse.up()
  await settle(page)
}

/** @purity non-pure */
async function isArmed(page: Page, id: string): Promise<boolean> {
  return (await page.getAttribute(`[data-icon="${id}"]`, 'data-armed')) === 'true'
}

/** @purity non-pure */
async function typeInto(page: Page, selector: string, value: string): Promise<void> {
  await page.locator(selector).click()
  await page.keyboard.press('Control+A')
  await page.keyboard.type(value)
  await page.keyboard.press('Enter')
  await settle(page)
}

/** @purity non-pure */
async function fillOpacityOf(page: Page, figure: string): Promise<string | null> {
  return page.getAttribute(`[data-figure="${figure}"]`, 'fill-opacity')
}

// Spec: PR-27, S-375
test('DFC-3710: the comment box field shows and takes the opacity, 100 opaque', async ({ page }) => {
  await launch(page)
  await enableAgentApi(page)
  if (!(await isArmed(page, 'IC-35'))) await press(page, 'IC-35')
  await pressAt(page, { x: 700, y: 600 })
  await page.keyboard.type('Opacity')
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur())
  await settle(page)
  const id = (await readDocument(page)).scheduleData.commentBoxes![0]!.id
  const body = (await boxOf(page, `[data-figure="comment-${id}"]`))!
  await pressAt(page, { x: body.x + 3, y: body.y + 3 })
  await expect(page.locator(opacityField('PR-27')), 'S-375: a new comment box is opaque, and the field says 100').toHaveValue('100')
  expect(await fillOpacityOf(page, `comment-${id}`)).toBe('1')
  await typeInto(page, opacityField('PR-27'), '30')
  expect((await readDocument(page)).scheduleData.commentBoxes![0]!.style?.fill?.opacityPercent, 'the field writes the opacity as typed').toBe(30)
  expect(await fillOpacityOf(page, `comment-${id}`), '30 % opaque is drawn at 0.3').toBe('0.3')
})

// Spec: PR-24, S-370, S-371
test('DFC-3710: the highlight box field shows and takes the opacity, 100 opaque', async ({ page }) => {
  await launch(page)
  await enableAgentApi(page)
  const free = await page.evaluate(() => {
    const isBand = (x: number, y: number): boolean => /-band$/.test(document.elementFromPoint(x, y)?.getAttribute('data-figure') ?? '')
    for (let y = 300; y < 900; y += 10) for (let x = 400; x < 1300; x += 10) if (isBand(x, y) && isBand(x + 120, y + 60)) return { x, y }
    return null
  })
  expect(free, 'premise: an empty band to draw a highlight box on').not.toBeNull()
  if (!(await isArmed(page, 'IC-36'))) await press(page, 'IC-36')
  await pull(page, free!, { x: free!.x + 120, y: free!.y + 60 })
  await page.keyboard.press('Escape')
  await settle(page)
  const box = (await readDocument(page)).scheduleData.highlightBoxes![0]!
  const frame = (await boxOf(page, `[data-figure="box-${box.id}"]`))!
  await page.mouse.dblclick(frame.x + 1, frame.y + frame.h / 2)
  await settle(page)
  await expect(page.locator(opacityField('PR-24')), 'S-370: a new highlight box is placed at opacity 0').toHaveValue('0')
  expect(await page.locator(`[data-figure="box-${box.id}-fill"]`).count(), 'S-370: a fill at opacity 0 is not drawn').toBe(0)
  await typeInto(page, opacityField('PR-24'), '100')
  expect((await readDocument(page)).scheduleData.highlightBoxes![0]!.style?.fill?.opacityPercent, 'the field writes the opacity as typed').toBe(100)
  expect(await fillOpacityOf(page, `box-${box.id}-fill`), '100 is opaque').toBe('1')
  await typeInto(page, opacityField('PR-24'), '50')
  expect((await readDocument(page)).scheduleData.highlightBoxes![0]!.style?.fill?.opacityPercent).toBe(50)
  expect(await fillOpacityOf(page, `box-${box.id}-fill`), '50 % opaque is drawn at 0.5').toBe('0.5')
})
