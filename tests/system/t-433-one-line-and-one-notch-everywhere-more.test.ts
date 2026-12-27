// File: t-433-one-line-and-one-notch-everywhere-more.test: FR-016 table T-433 on the shipped build: a wheel line is the same length over the schedule and the Holiday Settings list, and a wheel handed to the browser is not counted.

import { expect, test, type Page } from '@playwright/test'

import { bare, specTable } from '../contract/spec-table'
import { VIEWPORT, drag, figureBox, openByDrop, press, settle } from '../use-case/uc-harness'
import { scenarioDocument } from '../use-case/uc-scenario-document'
import { opened, type Point } from './manual-scenarios-stage'

test.use({ viewport: VIEWPORT, locale: 'en-US' })

// Spec: S-514
const LINE_PX = Number(/\d+/.exec(bare(specTable('T-206').rows.find((one) => one.id === 'S-514')?.cells[1] ?? ''))?.[0] ?? NaN)

const WINDOW = '[data-role="Holiday Settings"]'

// Why: forty days off with long names make the list long, and narrowing the window makes it wider than it shows.
const DOCUMENT = scenarioDocument({
  groups: ['Lane'],
  leftEdgeDay: '2026-11-30',
  dayWidthPx: 40,
  tasks: [{ uid: 1, name: 'Basic design', group: 'Lane', start: '2026-12-07', finish: '2026-12-11' }],
  extra: (scheduleData) => {
    ;(scheduleData['calendars'] as Array<Record<string, unknown>>)[0]!['exceptions'] = Array.from({ length: 40 }, (_, index) => {
      const day = new Date(Date.UTC(2027, 0, 4 + index * 7)).toISOString().slice(0, 10)
      return { name: `Day off ${String(index + 1).padStart(2, '0')} with a long name for the list`, fromDate: `${day}T00:00:00`, toDate: `${day}T23:59:00`, dayWorking: false, type: 1 }
    })
  },
})

type Wheel = { deltaY: number; deltaMode: number; ctrlKey?: boolean; shiftKey?: boolean }

const wheelAt = async (page: Page, at: Point, wheel: Wheel): Promise<void> => {
  await page.mouse.move(at.x, at.y)
  await page.evaluate(
    ({ at, wheel }) => {
      const target = document.elementFromPoint(at.x, at.y) ?? document.body
      target.dispatchEvent(new WheelEvent('wheel', { ...wheel, clientX: at.x, clientY: at.y, bubbles: true, cancelable: true }))
    },
    { at, wheel },
  )
  await settle(page)
}

const planBox = async (page: Page) => {
  const box = await figureBox(page, 'task-1-plan')
  expect(box, 'premise: the Task is drawn').not.toBeNull()
  return box!
}

const openWithNarrowList = async (page: Page): Promise<Point> => {
  await opened(page)
  await openByDrop(page, 'holidays.json', DOCUMENT)
  await press(page, 'IC-132')
  const frame = (await page.locator(WINDOW).boundingBox())!
  await drag(page, { x: frame.x + frame.width - 2, y: frame.y + frame.height / 2 }, { x: frame.x + frame.width - 452, y: frame.y + frame.height / 2 })
  const marked = await page.evaluate((selector) => {
    const one = [...(document.querySelector(selector)?.querySelectorAll('*') ?? [])].find(
      (element) => element.scrollWidth > element.clientWidth + 100 && /auto|scroll/.test(getComputedStyle(element).overflowX),
    )
    one?.setAttribute('data-wheel-list', '')
    return one !== undefined
  }, WINDOW)
  expect(marked, 'premise: the narrowed list can be sent sideways by more than a few lines').toBe(true)
  const list = (await page.locator('[data-wheel-list]').boundingBox())!
  return { x: list.x + list.width / 2, y: list.y + list.height / 2 }
}

const onCanvas = (page: Page, at: Point): Promise<boolean> =>
  page.evaluate((at) => document.elementFromPoint(at.x, at.y)?.closest('[data-role]')?.getAttribute('data-role') === 'Schedule Canvas', at)

const scrollLeftOf = (page: Page): Promise<number> => page.evaluate(() => document.querySelector('[data-wheel-list]')!.scrollLeft)

// Spec: IMPS-1515, IMPS-1519
test('IMPS-1515 / IMPS-1519: a line-mode Ctrl + Shift wheel sends the list and the schedule the same S-514 per line', async ({ page }) => {
  const overList = await openWithNarrowList(page)
  const lines = 2
  const listBefore = await scrollLeftOf(page)
  await wheelAt(page, overList, { deltaY: lines, deltaMode: 1, ctrlKey: true, shiftKey: true })
  const listMoved = (await scrollLeftOf(page)) - listBefore
  const plan = await planBox(page)
  const overSchedule = { x: 1500, y: 900 }
  expect(await onCanvas(page, overSchedule), 'premise: the schedule lies bare at the wheeled point').toBe(true)
  await wheelAt(page, overSchedule, { deltaY: lines, deltaMode: 1, ctrlKey: true, shiftKey: true })
  const scheduleMoved = plan.x - (await planBox(page)).x
  expect(Number.isFinite(LINE_PX), 'premise: table T-206 gives S-514').toBe(true)
  expect(Math.abs(listMoved), 'the list moves S-514 per line').toBeCloseTo(lines * LINE_PX, 0)
  expect(Math.abs(scheduleMoved), 'the schedule moves S-514 per line').toBeCloseTo(lines * LINE_PX, 0)
})

const SEARCH = '[data-role="Search Window"]'

// Why: the plan bar width after a Shift wheel (MK-3, time-axis zoom), relative to its width before.
const zoomRatio = async (page: Page, handedFirst: boolean, scheduleWheels: number): Promise<number> => {
  await opened(page)
  await openByDrop(page, 'plan.json', DOCUMENT)
  await press(page, 'IC-117')
  const window = await page.locator(SEARCH).boundingBox()
  expect(window, 'premise: the search window stands').not.toBeNull()
  const before = await planBox(page)
  if (handedFirst) {
    await wheelAt(page, { x: window!.x + window!.width / 2, y: window!.y + window!.height / 2 }, { deltaY: 50, deltaMode: 0, shiftKey: true })
    expect((await planBox(page)).w, 'premise: a wheel over the search window goes to the browser and zooms nothing').toBe(before.w)
  }
  const onPlan = { x: before.x + before.w / 2, y: before.y + before.h / 2 }
  expect(await onCanvas(page, onPlan), 'premise: the plan bar lies bare').toBe(true)
  for (let i = 0; i < scheduleWheels; i += 1) await wheelAt(page, onPlan, { deltaY: 50, deltaMode: 0, shiftKey: true })
  return (await planBox(page)).w / before.w
}

// Spec: IMPS-1516
test('IMPS-1516: a half-notch wheel handed to the browser adds nothing to the next half notch on the schedule', async ({ browser }) => {
  // Why: each reading on a fresh browser context, so no count and no stored setting carries over between them.
  const readFresh = async (handedFirst: boolean, scheduleWheels: number): Promise<number> => {
    const context = await browser.newContext({ viewport: VIEWPORT, locale: 'en-US' })
    try {
      return await zoomRatio(await context.newPage(), handedFirst, scheduleWheels)
    } finally {
      await context.close()
    }
  }
  const alone = await readFresh(false, 1)
  const twice = await readFresh(false, 2)
  expect(twice, 'premise: two half notches on the schedule zoom otherwise than one').not.toBeCloseTo(alone, 3)
  expect(await readFresh(true, 1)).toBeCloseTo(alone, 3)
})
