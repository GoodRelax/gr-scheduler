// File: uc-001-place-a-task-and-set-its-period-scenarios.test: Use-case scenarios of UC-001 (place a task and set its period) that uc-001-place-a-task-and-set-its-period.test.ts does not name, table T-334 row VT-1.
import { expect, test } from '@playwright/test'
import { VIEWPORT, dayAxis, dayNumber, drag, enableAgentApi, figureBox, icon, launch, openByDrop, press, readDocument } from './uc-harness'
import { NAME, groupIdFor, scenarioDocument, settingDefault } from './uc-scenario-document'

test.use({ viewport: VIEWPORT, locale: 'en-US' })

const NOW = new Date('2027-01-08T10:00:00')
const DAY = '2027-01-06'
// Why: S-49 is drawn times the drawing ratio of S-236 at the display scale 1 of the template (FR-039 DS-1).
const MIN_SHAPE_WIDTH_PX = Number(settingDefault('T-201', 'S-49')) * Number(settingDefault('T-206', 'S-236'))

// Spec: FR-001
test('SCN-3 UC-001 a drag shorter than one day makes a task whose start and finish are the same day @UC-001.OK', async ({ page }) => {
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
      tasks: [{ uid: 1, name: NAME.basicDesign, group: NAME.design, start: '2027-01-18', finish: '2027-01-20' }],
    }),
  )
  expect((await readDocument(page)).documentSettings.isTimeOfDayVisible, 'premise: the time of day is not shown').toBe(false)
  await press(page, 'IC-23')
  await expect(page.locator(icon('IC-23'))).toHaveAttribute('data-armed', 'true')
  const band = (await figureBox(page, 'task-group-' + groupIdFor(0) + '-band'))!
  const axis = await dayAxis(page)
  const left = axis.xOf(dayNumber(DAY))
  const width = axis.xOf(dayNumber(DAY) + 1) - left
  const y = band.y + band.h / 2
  await drag(page, { x: left + width * 0.2, y }, { x: left + width * 0.8, y })
  const made = (await readDocument(page)).scheduleData.tasks.filter((task) => task.uid !== 1)
  expect(made).toHaveLength(1)
  expect([made[0]!.start.slice(0, 10), made[0]!.finish.slice(0, 10)]).toEqual([DAY, DAY])
  const uid = made[0]!.uid as number
  await page.keyboard.press('Escape')
  for (let i = 0; i < 40 && (await dayAxis(page).then((now) => now.xOf(1) - now.xOf(0))) >= MIN_SHAPE_WIDTH_PX; i++) await press(page, 'IC-12')
  const zoomed = await dayAxis(page)
  expect(zoomed.xOf(1) - zoomed.xOf(0), 'premise: one day is drawn narrower than S-49').toBeLessThan(MIN_SHAPE_WIDTH_PX)
  expect((await figureBox(page, 'task-' + uid + '-plan'))!.w).toBeGreaterThanOrEqual(MIN_SHAPE_WIDTH_PX - 0.01)
})
