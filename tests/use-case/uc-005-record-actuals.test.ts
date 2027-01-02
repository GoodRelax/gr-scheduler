// File: uc-005-record-actuals.test: Use-case test for UC-005 (record actuals), table T-334 row VT-1.
import { expect, test, type Page } from '@playwright/test'
import { VIEWPORT, answerConfirmation, countedPercentOf, drag, enableAgentApi, figureBox, launch, press, readDocument, settle, waitPastDoubleClick } from './uc-harness'

test.use({ viewport: VIEWPORT, locale: 'en-US' })

const DAY_MS = 86400000

interface CalendarRows {
  readonly weekDays: readonly { readonly dayType: number; readonly dayWorking: boolean }[]
  readonly exceptions?: readonly { readonly fromDate: string; readonly toDate: string; readonly dayWorking: boolean }[]
}

// Why: a shutdown of the calendar is no working day either; counting weekdays alone moved with today (DFC-4066).
const isWorkingDay = (t: number, calendar: CalendarRows): boolean => {
  const day = new Date(t).toISOString().slice(0, 10)
  const exception = calendar.exceptions?.find((one) => one.fromDate.slice(0, 10) <= day && day <= one.toDate.slice(0, 10))
  if (exception !== undefined) return exception.dayWorking
  return calendar.weekDays.find((one) => one.dayType === new Date(t).getUTCDay() + 1)?.dayWorking ?? false
}

const workingDaysBetween = (fromIso: string, toIso: string, calendar: CalendarRows): number => {
  let count = 0
  const end = Date.parse(toIso.slice(0, 10) + 'T00:00:00Z')
  for (let t = Date.parse(fromIso.slice(0, 10) + 'T00:00:00Z'); t < end; t += DAY_MS) {
    if (isWorkingDay(t, calendar)) count++
  }
  return count
}

// Spec: FR-011
// Why: both ends count as one day even on a non-working day; only the days between are working days.
const actualLength = (fromIso: string, lastIso: string, calendar: CalendarRows): number => {
  const from = Date.parse(fromIso.slice(0, 10) + 'T00:00:00Z')
  const last = Date.parse(lastIso.slice(0, 10) + 'T00:00:00Z')
  if (last === from) return 1
  return 2 + workingDaysBetween(new Date(from + DAY_MS).toISOString(), lastIso, calendar)
}

const markerShape = (page: Page, uid: number): Promise<string> =>
  page.evaluate((uid) => [...document.querySelectorAll('[data-figure="task-' + uid + '-marker"]')].map((e) => e.tagName).join('|'), uid)

const pressMarker = async (page: Page, uid: number): Promise<void> => {
  await waitPastDoubleClick(page)
  const marker = (await figureBox(page, 'task-' + uid + '-marker'))!
  const before = JSON.stringify(await readDocument(page))
  await page.mouse.click(marker.x + marker.w * 0.85, marker.y + marker.h / 2)
  // Why: every press of T-021a moves the state on, so the document read back differs once the press has landed.
  await expect.poll(async () => JSON.stringify(await readDocument(page)), { message: 'the press on the progress marker changed the document' }).not.toBe(before)
  await settle(page)
}

// Spec: IMPS-490, IMPS-511, IMPS-512, IMPS-463, IMPS-1663, IMPS-1664, IMPS-1665, IMPS-1666, IMPS-430, IMPS-431, NFR-006
test('SCN-18 SCN-21 UC-005 record actuals (FR-043, FR-011, FR-012, FR-013 T-021 T-021a PV-1..PV-4, T-019) @UC-005.OK', async ({ page }) => {
  await launch(page)
  await enableAgentApi(page)
  await press(page, 'IC-106')
  await answerConfirmation(page, 'proceed')
  await press(page, 'IC-23')
  await drag(page, { x: 700, y: 83 }, { x: 1100, y: 83 })
  await page.keyboard.type('Work')
  await page.keyboard.press('Enter')
  await press(page, 'IC-23')
  if (!(await readDocument(page)).documentSettings.scheduleCanvasElements.isProgressStatusMarkVisible) await press(page, 'IC-40')
  const uid = (await readDocument(page)).scheduleData.tasks[0]!.uid as number
  const task = async () => (await readDocument(page)).scheduleData.tasks[0]!

  await test.step('SCN-18 UC-005.OK: grab the end of the actual bar and place it (FR-043 dummy, FR-011)', async () => {
    expect((await task()).actualStart).toBeUndefined()
    const dummy = (await figureBox(page, 'task-' + uid + '-dummies'))!
    await drag(page, { x: dummy.x + dummy.w - 1, y: dummy.y + dummy.h / 2 }, { x: dummy.x + dummy.w + 99, y: dummy.y + dummy.h / 2 })
    const first = await task()
    expect(first.actualStart).toBeDefined()
    const actual = (await figureBox(page, 'task-' + uid + '-actual'))!
    await drag(page, { x: actual.x + actual.w - 1, y: actual.y + actual.h / 2 }, { x: actual.x + actual.w + 79, y: actual.y + actual.h / 2 })
    expect(Date.parse((await task()).actualStop)).toBeGreaterThan(Date.parse(first.actualStop))
  })

  await test.step('SCN-18 UC-005.OK: actual start and stop are stored, and the Actual to Planned Duration is worked out from the dates (FR-012)', async () => {
    const now = await task()
    expect(Object.keys(now), 'FR-012 stores no percent').not.toContain('percentComplete')
    const { calendars, project } = (await readDocument(page)).scheduleData as unknown as { calendars: (CalendarRows & { uid: number })[]; project: { calendarUid?: number } }
    const calendar = calendars.find((one) => one.uid === project.calendarUid) ?? calendars[0]!
    expect(now.actualStart).toBe(now.start)
    expect(now.actualFinish).toBeUndefined()
    // Why: FR-012 counts the plan by FR-011's rule too, so a plan start on a rest day is one day.
    const expected = Math.round((actualLength(now.actualStart, now.actualStop, calendar) / actualLength(now.start, now.finish, calendar)) * 100)
    expect(Math.abs((await countedPercentOf(page, uid)) - expected)).toBeLessThanOrEqual(1)
    const actual = (await figureBox(page, 'task-' + uid + '-actual'))!
    const plan = (await figureBox(page, 'task-' + uid + '-plan'))!
    expect(Math.abs(actual.x - plan.x)).toBeLessThan(2)
  })

  const shapes: string[] = []
  await test.step('SCN-18 UC-005.OK: press the progress marker to move the state on (T-021a PV-2)', async () => {
    shapes.push(await markerShape(page, uid))
    const before = await task()
    await pressMarker(page, uid)
    const after = await task()
    expect(after.actualFinish).toBe(before.actualStop)
    expect(after.actualStop).toBeUndefined()
    expect(after.isSuspended).toBeUndefined()
    expect(after.actualStart).toBe(before.actualStart)
  })

  await test.step('SCN-21 UC-005.OK: the state cycles and each state has its own marker shape (T-021, T-021a PV-3 PV-4 PV-1, FR-030)', async () => {
    shapes.push(await markerShape(page, uid))
    const complete = await task()
    await pressMarker(page, uid)
    const interrupted = await task()
    expect(interrupted.actualStop).toBe(complete.actualFinish)
    expect(interrupted.actualFinish).toBeUndefined()
    expect(interrupted.plannedResume).toBeUndefined()
    expect(interrupted.isSuspended).toBe(true)
    shapes.push(await markerShape(page, uid))
    await pressMarker(page, uid)
    const notStarted = await task()
    expect(notStarted.actualStart).toBeUndefined()
    expect(notStarted.actualStop).toBeUndefined()
    await pressMarker(page, uid)
    const restarted = await task()
    expect(restarted.actualStart).toBe(interrupted.actualStart)
    expect(restarted.actualStop).toBe(interrupted.actualStop)
    expect(restarted.isSuspended).toBeUndefined()
    expect(new Set(shapes).size).toBe(3)
  })
})
