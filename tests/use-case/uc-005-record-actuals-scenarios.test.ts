// Use-case scenarios of UC-005 (record actuals) that uc-005-record-actuals.test.ts does not name, table T-334 row VT-1.
import { expect, test, type Page } from '@playwright/test'
import { VIEWPORT, dayAxis, dayNumber, drag, enableAgentApi, figureBox, launch, openByDrop, readDocument } from './uc-harness'
import { NAME, scenarioDocument } from './uc-scenario-document'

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
