// Use-case scenarios of UC-005 (record actuals) that uc-005-record-actuals.test.ts does not name, table T-334 row VT-1.
import { expect, test, type Page } from '@playwright/test'
import { VIEWPORT, dayAxis, dayNumber, drag, enableAgentApi, figureBox, launch, openByDrop, readDocument } from './uc-harness'
import { displayRatioOf } from '../../src/entity/layout-engine/screen-regions/screen-regions'
import { NAME, scenarioDocument, settingDefault } from './uc-scenario-document'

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
      canvas: { isPlanBarVisible: true, isActualBarVisible: true, isAssigneeLabelVisible: true, isPercentCompleteLabelVisible: true, isDependencyLineVisible: true },
      tasks: [
        { uid: SURVEY_UID, name: SURVEY, group: NAME.design, start: '2027-01-04', finish: '2027-01-06' },
        { uid: DONE_UID, name: SURVEY_DONE, group: NAME.test, start: '2027-01-08', finish: '2027-01-08', actualStart: '2027-01-13', actualFinish: '2027-01-13', predecessors: [SURVEY_UID] },
      ],
      extra: (scheduleData) => {
        const done = (scheduleData['tasks'] as Array<Record<string, any>>).find((one) => one['uid'] === DONE_UID)!
        done['milestone'] = true
        done['start'] = done['finish'] = '2027-01-08T17:00:00'
        done['actualStart'] = done['actualFinish'] = '2027-01-13T17:00:00'
        done['percentComplete'] = 100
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
  const share = Number(settingDefault('T-201', 'S-303'))
  const gap = Number(settingDefault('T-201', 'S-302')) * displayRatioOf({ displayScaleRatio: 1 })
  const planPoint = plan.x + plan.w * share
  const actualPoint = actual.x + actual.w * share
  expect(Math.abs(label.x + label.w - (planPoint - gap)), 'the label ends S-302 left of the S-303 point of the plan diamond').toBeLessThanOrEqual(1.5)
  expect(Math.abs(label.x + label.w - (actualPoint - gap)), 'the label does not hang from the actual diamond').toBeGreaterThan(1.5)
  const route = await routeOf(page, 'dep-' + SURVEY_UID + '-' + DONE_UID)
  expect(route.length, 'premise: the dependency line is drawn with a bend').toBeGreaterThanOrEqual(3)
  const bend = route[route.length - 2]!
  const inside = 0.5
  const isInLabel = bend.x > label.x + inside && bend.x < label.x + label.w - inside && bend.y > label.y + inside && bend.y < label.y + label.h - inside
  expect(isInLabel, 'the bend before the plan diamond stands outside the label box').toBe(false)
})
