// File: uc-005-record-actuals-scenarios.test: Use-case scenarios of UC-005 (record actuals) that uc-005-record-actuals.test.ts does not name, table T-334 row VT-1.
import { expect, test, type Page } from '@playwright/test'
import { VIEWPORT, dayAxis, dayNumber, drag, enableAgentApi, figureBox, launch, openByDrop, press, readDocument, settle, waitPastDoubleClick } from './uc-harness'
import { displayRatioOf } from '../../src/entity/layout-engine/screen-regions/screen-regions'
import { NAME, scenarioDocument, settingDefault, type ScenarioTask } from './uc-scenario-document'

test.use({ viewport: VIEWPORT, locale: 'en-US' })

const NOW = new Date('2027-01-08T10:00:00')
const UID = 1

const openDone = async (page: Page, name: string, shape: 'rectangle' | 'arrow'): Promise<void> => {
  await page.clock.setFixedTime(NOW)
  await launch(page)
  await enableAgentApi(page)
  await openByDrop(
    page,
    'scenario.json',
    scenarioDocument({
      groups: [NAME.design],
      leftEdgeDay: '2026-12-28',
      dayWidthPx: 40,
      tasks: [{ uid: UID, name, group: NAME.design, start: '2027-01-04', finish: '2027-01-08', actualStart: '2027-01-04', actualFinish: '2027-01-08', shape }],
    }),
  )
}

// Spec: FR-011
test('SCN-19 UC-005 where plan and actual overlap the strip of the plan above or below the actual grabs the plan @UC-005.OK', async ({ page }) => {
  await openDone(page, NAME.basicDesign, 'rectangle')
  const before = (await readDocument(page)).scheduleData.tasks[0]!
  const plan = (await figureBox(page, 'task-' + UID + '-plan'))!
  const actual = (await figureBox(page, 'task-' + UID + '-actual'))!
  expect(actual.y, 'premise: the plan stands out above the actual').toBeGreaterThan(plan.y + 1)
  const axis = await dayAxis(page)
  const y = (plan.y + actual.y) / 2
  await drag(page, { x: plan.x + plan.w - 2, y }, { x: axis.xOf(dayNumber('2027-01-12')) - 3, y })
  const after = (await readDocument(page)).scheduleData.tasks[0]!
  expect(after.finish.slice(0, 10)).toBe('2027-01-11')
  expect([after.actualStart, after.actualFinish]).toEqual([before.actualStart, before.actualFinish])
})

// Spec: FR-011
test('SCN-20 UC-005 a shape with no height draws the actual shifted below the plan @UC-005.OK', async ({ page }) => {
  await openDone(page, NAME.shipping, 'arrow')
  const plan = (await figureBox(page, 'task-' + UID + '-plan'))!
  const actual = (await figureBox(page, 'task-' + UID + '-actual'))!
  expect(actual.y + actual.h / 2).toBeGreaterThan(plan.y + plan.h / 2 + 1)
})

// Why: the names of SCN-94, written as escapes so the code stays ASCII.
const SURVEY = '\u8abf\u67fb'
const SURVEY_DONE = '\u8abf\u67fb\u5b8c\u4e86'
const SURVEY_UID = 2
const DONE_UID = 3

// Why: the route of a drawn dependency line, read in the same client px as figureBox.
const routeOf = (page: Page, figure: string): Promise<Array<{ x: number; y: number }>> =>
  page.evaluate((figure) => {
    const line = document.querySelector('[data-figure="' + figure + '"]') as SVGPolylineElement | null
    const matrix = line?.getScreenCTM()
    if (!line || !matrix) return []
    return Array.from(line.points, (one) => {
      const at = new DOMPoint(one.x, one.y).matrixTransform(matrix)
      return { x: at.x, y: at.y }
    })
  }, figure)

// Spec: FR-109, FR-009, IMPS-1716
test('SCN-94 UC-005 a milestone whose plan stands before its actual hangs the assignee and percent label from the plan diamond, clear of where the dependency line bends in @UC-005.OK', async ({ page }) => {
  await page.clock.setFixedTime(NOW)
  await launch(page)
  await enableAgentApi(page)
  await openByDrop(
    page,
    'scenario.json',
    scenarioDocument({
      groups: [NAME.design, NAME.test],
      leftEdgeDay: '2026-12-28',
      dayWidthPx: 40,
      canvas: { isPlanBarVisible: true, isActualBarVisible: true, isAssigneeLabelVisible: true, isActualToPlannedDurationLabelVisible: true, isDependencyLineVisible: true },
      tasks: [
        { uid: SURVEY_UID, name: SURVEY, group: NAME.design, start: '2027-01-04', finish: '2027-01-06' },
        { uid: DONE_UID, name: SURVEY_DONE, group: NAME.test, start: '2027-01-08', finish: '2027-01-08', actualStart: '2027-01-13', actualFinish: '2027-01-13', predecessors: [SURVEY_UID] },
      ],
      extra: (scheduleData) => {
        const done = (scheduleData['tasks'] as Array<Record<string, any>>).find((one) => one['uid'] === DONE_UID)!
        done['milestone'] = true
        done['start'] = done['finish'] = '2027-01-08T17:00:00'
        done['actualStart'] = done['actualFinish'] = '2027-01-13T17:00:00'
        const { taskShape: _taskShape, ...style } = done['grs']['style']
        done['grs']['style'] = { ...style, milestoneShape: 'diamond' }
        scheduleData['resources'] = [{ uid: 1001, name: 'Analyst A', type: 1, isCostResource: false }]
        scheduleData['assignments'] = [{ uid: 1015, taskUid: DONE_UID, resourceUid: 1001 }]
      },
    }),
  )
  const plan = (await figureBox(page, 'task-' + DONE_UID + '-plan'))!
  const actual = (await figureBox(page, 'task-' + DONE_UID + '-actual'))!
  const label = (await figureBox(page, 'task-' + DONE_UID + '-oc2-label'))!
  expect(plan.x + plan.w, 'premise: the plan diamond stands left of the actual diamond').toBeLessThan(actual.x)
  expect(label, 'premise: the assignee and percent label is drawn').not.toBeNull()
  const gap = Number(settingDefault('T-201', 'S-302')) * displayRatioOf({ displayScaleRatio: 1 })
  const right = label.x + label.w
  expect(Math.abs(right - (plan.x - gap)), 'the label ends S-302 left of the left end of the plan diamond').toBeLessThanOrEqual(1.5)
  expect(right, 'the label does not hang from the actual diamond').toBeLessThan(actual.x - gap - 1.5)
  const route = await routeOf(page, 'dep-' + SURVEY_UID + '-' + DONE_UID)
  expect(route.length, 'premise: the dependency line is drawn with a bend').toBeGreaterThanOrEqual(3)
  const bend = route[route.length - 2]!
  const inside = 0.5
  const isInLabel = bend.x > label.x + inside && bend.x < label.x + label.w - inside && bend.y > label.y + inside && bend.y < label.y + label.h - inside
  expect(isInLabel, 'the bend before the plan diamond stands outside the label box').toBe(false)
})

const PROPERTIES_PANEL = '[data-role="Properties Panel"]'
const NAME_FIELD = PROPERTIES_PANEL + ' [data-field-row="PR-1"]'
const PANEL_OPENING_MS = 600
const OTHER_UID = 2

const isPanelShown = (page: Page): Promise<boolean> => page.locator(PROPERTIES_PANEL).isVisible()
const taskNow = async (page: Page): Promise<Record<string, unknown>> => (await readDocument(page)).scheduleData.tasks.find((one) => one.uid === UID)!

// Spec: T-019a
const stateNow = async (page: Page): Promise<'notStarted' | 'inProgress' | 'done' | 'other'> => {
  const task = await taskNow(page)
  if (task['actualStart'] === undefined) return 'notStarted'
  if (task['actualFinish'] !== undefined) return 'done'
  return task['isSuspended'] === true || task['plannedResume'] !== undefined ? 'other' : 'inProgress'
}

const openMarked = async (page: Page, start: string, finish: string, others: readonly ScenarioTask[] = [], statusDate?: string): Promise<void> => {
  await launch(page)
  await enableAgentApi(page)
  await openByDrop(
    page,
    'scenario.json',
    scenarioDocument({
      groups: [NAME.design, NAME.test],
      leftEdgeDay: '2027-03-01',
      dayWidthPx: 40,
      ...(statusDate === undefined ? {} : { statusDate }),
      canvas: { isPlanBarVisible: true, isActualBarVisible: true, isProgressStatusMarkVisible: true },
      tasks: [{ uid: UID, name: NAME.design, group: NAME.design, start, finish }, ...others],
    }),
  )
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur())
  await settle(page)
  expect(await stateNow(page), 'premise: the task is not started').toBe('notStarted')
  expect(await isPanelShown(page), 'premise: the Properties Panel is closed').toBe(false)
}

// Why: right of the middle, where the marker answers and the dummy beside it does not.
const markerPoint = async (page: Page): Promise<{ x: number; y: number }> => {
  const marker = (await figureBox(page, 'task-' + UID + '-marker'))!
  const plan = (await figureBox(page, 'task-' + UID + '-plan'))!
  expect(marker.x > plan.x && marker.x + marker.w < plan.x + plan.w, 'premise: the marker stands on the planned bar').toBe(true)
  return { x: marker.x + marker.w * 0.8, y: marker.y + marker.h / 2 }
}

// Why: the panel opens a frame or more after the press, so "stays closed" is read once it would have opened.
const expectPanelStaysClosed = async (page: Page): Promise<void> => {
  await page.waitForTimeout(PANEL_OPENING_MS)
  await settle(page)
  expect(await isPanelShown(page), 'the Properties Panel stays closed').toBe(false)
}

// Spec: IMPS-2340, MK-13, PE-8, PE-10
test('SCN-540 UC-005 a double click on the progress marker moves the state one step and opens no panel @UC-005.OK', async ({ page }) => {
  await openMarked(page, '2027-03-08', '2027-03-12')
  const at = await markerPoint(page)
  await page.mouse.dblclick(at.x, at.y)
  await expectPanelStaysClosed(page)
  expect(await stateNow(page)).toBe('inProgress')
  await page.keyboard.press('Control+z')
  await settle(page)
  expect(await stateNow(page), 'one undo takes the double click back').toBe('notStarted')
})

// Spec: IMPS-2340, IMPS-1663
test('SCN-541 UC-005 two presses with a pause move the state two steps @UC-005.OK', async ({ page }) => {
  await openMarked(page, '2027-03-08', '2027-03-12')
  const first = await markerPoint(page)
  await page.mouse.click(first.x, first.y)
  await expect.poll(() => stateNow(page), { message: 'the first press' }).toBe('inProgress')
  await waitPastDoubleClick(page)
  const second = await markerPoint(page)
  await page.mouse.click(second.x, second.y)
  await expect.poll(() => stateNow(page), { message: 'the second press' }).toBe('done')
})

// Spec: IMPS-2340, MK-13
test('SCN-542 UC-005 a second press lands on the bar once the marker moved away and opens no panel @UC-005.OK', async ({ page }) => {
  await openMarked(page, '2027-03-08', '2027-03-19')
  const at = await markerPoint(page)
  await page.mouse.move(at.x, at.y)
  // Why: timed inside the page, so the round trips of a loaded machine do not stretch the 200 ms past the double click.
  const movedClearOfThePoint = await page.evaluate(
    async ({ x, y, figure }) => {
      const send = (type: 'pointerdown' | 'pointerup'): void => {
        const target = document.elementFromPoint(x, y)!
        const isDown = type === 'pointerdown'
        target.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, composed: true, clientX: x, clientY: y, button: 0, buttons: isDown ? 1 : 0, pointerId: 1, pointerType: 'mouse', isPrimary: true }))
      }
      send('pointerdown')
      send('pointerup')
      await new Promise((resolve) => setTimeout(resolve, 200))
      const isClear = [...document.querySelectorAll(`[data-figure="${figure}"]`)].every((one) => {
        const box = one.getBoundingClientRect()
        return x < box.left || x > box.right
      })
      send('pointerdown')
      send('pointerup')
      return isClear
    },
    { x: at.x, y: at.y, figure: 'task-' + UID + '-marker' },
  )
  expect(movedClearOfThePoint, 'premise: the marker was drawn away from the point before the second press').toBe(true)
  await expectPanelStaysClosed(page)
  expect(await stateNow(page)).toBe('inProgress')
})

// Spec: MK-13
test('SCN-543 UC-005 a double click on the body of the bar still opens the name field @UC-005.OK', async ({ page }) => {
  await openMarked(page, '2027-03-08', '2027-03-19')
  const plan = (await figureBox(page, 'task-' + UID + '-plan'))!
  const at = { x: plan.x + plan.w * 0.75, y: plan.y + plan.h / 2 }
  for (const part of ['marker', 'dummies', 'label']) {
    const box = await figureBox(page, 'task-' + UID + '-' + part)
    const isClear = box === null || at.x < box.x - 12 || at.x > box.x + box.w + 12
    expect(isClear, 'premise: the point is clear of the ' + part).toBe(true)
  }
  await page.mouse.dblclick(at.x, at.y)
  await expect(page.locator(NAME_FIELD).first()).toBeVisible()
  const chosen = (): Promise<string | null> =>
    page.evaluate((selector) => {
      const field = document.activeElement
      const isName = field?.closest(selector) != null && (field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement)
      return isName ? field.value.slice(field.selectionStart ?? 0, field.selectionEnd ?? 0) : null
    }, NAME_FIELD)
  await expect.poll(chosen, { message: 'the name field holds the focus with its text all chosen' }).toBe(NAME.design)
  expect(await stateNow(page)).toBe('notStarted')
})

// Spec: IMPS-2340, PE-1
test('SCN-545 UC-005 a quick second press at the same point pulled a day right leaves the plan, and a later pull moves it @UC-005.OK', async ({ page }) => {
  await openMarked(page, '2027-03-08', '2027-03-19')
  const axis = await dayAxis(page)
  const dayPx = axis.xOf(dayNumber('2027-03-09')) - axis.xOf(dayNumber('2027-03-08'))
  const at = await markerPoint(page)
  // Why: timed inside the page, so the round trips of a loaded machine do not stretch the 200 ms past the double click.
  await page.evaluate(
    async ({ x, y, dayPx }) => {
      const send = (type: 'pointerdown' | 'pointermove' | 'pointerup', toX: number): void => {
        document.elementFromPoint(toX, y)!.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, composed: true, clientX: toX, clientY: y, button: type === 'pointermove' ? -1 : 0, buttons: type === 'pointerup' ? 0 : 1, pointerId: 1, pointerType: 'mouse', isPrimary: true }))
      }
      send('pointerdown', x)
      send('pointerup', x)
      await new Promise((resolve) => setTimeout(resolve, 200))
      send('pointerdown', x)
      for (const share of [0.5, 1]) {
        send('pointermove', x + dayPx * share)
        await new Promise((resolve) => requestAnimationFrame(resolve))
      }
      send('pointerup', x + dayPx)
    },
    { ...at, dayPx },
  )
  await settle(page)
  const day = (value: unknown): string => String(value).slice(0, 10)
  const held = await taskNow(page)
  expect(await stateNow(page)).toBe('inProgress')
  expect([held['start'], held['finish']].map(day)).toEqual(['2027-03-08', '2027-03-19'])
  expect([held['actualStart'], held['actualStop']].map(day), 'the one day the first press put').toEqual(['2027-03-08', '2027-03-08'])
  await page.waitForTimeout(1000)
  const plan = (await figureBox(page, 'task-' + UID + '-plan'))!
  const body = { x: plan.x + plan.w * 0.75, y: plan.y + plan.h / 2 }
  await drag(page, body, { x: body.x + dayPx, y: body.y })
  const moved = await taskNow(page)
  expect([moved['start'], moved['finish']].map(day)).toEqual(['2027-03-09', '2027-03-20'])
})

// Spec: IMPS-2340, RW-19
test('SCN-544 UC-005 a double click on a diagnosis marker marks its row and leaves the state @UC-005.OK', async ({ page }) => {
  // Why: the successor is begun while this task is not done, so the diagnosis marks this task DG-1 (VO-3).
  const successor: ScenarioTask = { uid: OTHER_UID, name: NAME.test, group: NAME.test, start: '2027-03-15', finish: '2027-03-19', actualStart: '2027-03-08', actualStop: '2027-03-09', predecessors: [UID] }
  await openMarked(page, '2027-03-08', '2027-03-12', [successor], '2027-03-10')
  const markerFills = (): Promise<string[]> =>
    page.locator('[data-figure="task-' + UID + '-marker"]').evaluateAll((parts) => parts.map((one) => getComputedStyle(one).fill))
  const undiagnosed = await markerFills()
  await press(page, 'IC-107')
  await settle(page)
  const report = page.locator('[data-role="Delay Diagnosis Report"]')
  await expect(report, 'premise: the report window is open').toBeVisible()
  expect(await markerFills(), 'premise: the diagnosis marks the task').not.toEqual(undiagnosed)
  const markedLines = (): Promise<string[]> =>
    report.locator('tr').evaluateAll((lines) => lines.filter((one) => [...one.children].some((cell) => (cell as HTMLElement).style.boxShadow !== '')).map((one) => (one as HTMLElement).innerText))
  expect(await markedLines(), 'premise: no row holds the current-row mark').toEqual([])
  const before = await taskNow(page)
  const at = await markerPoint(page)
  await page.mouse.dblclick(at.x, at.y)
  await expect.poll(async () => (await markedLines()).some((line) => line.includes(NAME.design)), { message: 'the row of the task holds the mark' }).toBe(true)
  await settle(page)
  expect(await taskNow(page)).toEqual(before)
})
