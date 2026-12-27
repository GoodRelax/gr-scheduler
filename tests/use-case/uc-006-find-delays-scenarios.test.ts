// File: uc-006-find-delays-scenarios.test: Use-case scenarios of UC-006 (find delays) that uc-006-find-delays.test.ts does not name, table T-334 row VT-1.
import { expect, test } from '@playwright/test'
import { VIEWPORT, figureBox, launch, openByDrop } from './uc-harness'
import { NAME, groupIdFor, scenarioDocument } from './uc-scenario-document'

test.use({ viewport: VIEWPORT, locale: 'en-US' })

const NOW = new Date('2027-01-08T10:00:00')
const THREE_DAYS_LATE = 1
const ONE_DAY_LATE = 2

// Spec: FR-014
test('SCN-23 UC-006 when vertices compete on one level the most delayed vertex is taken @UC-006.OK', async ({ page }) => {
  await page.clock.setFixedTime(NOW)
  await launch(page)
  // Why: two tasks not yet started whose start has passed (T-022 PL-4) and whose dates do not overlap, so they share one level.
  await openByDrop(
    page,
    'scenario.json',
    scenarioDocument({
      groups: [NAME.design],
      statusDate: '2027-01-08',
      leftEdgeDay: '2026-12-28',
      dayWidthPx: 40,
      canvas: { isProgressLineVisible: true },
      tasks: [
        { uid: THREE_DAYS_LATE, name: NAME.basicDesign, group: NAME.design, start: '2027-01-05', finish: '2027-01-05' },
        { uid: ONE_DAY_LATE, name: NAME.detailedDesign, group: NAME.design, start: '2027-01-07', finish: '2027-01-07' },
      ],
    }),
  )
  const late = (await figureBox(page, 'task-' + THREE_DAYS_LATE + '-plan'))!
  const lesser = (await figureBox(page, 'task-' + ONE_DAY_LATE + '-plan'))!
  expect(Math.abs(late.y - lesser.y), 'premise: both tasks stand on the same level').toBeLessThan(1)
  const band = (await figureBox(page, 'task-group-' + groupIdFor(0) + '-band'))!
  const lines = page.locator('[data-figure="progress-line"]')
  await expect(lines).toHaveCount(1)
  const points = ((await lines.getAttribute('points')) ?? '').trim().split(/\s+/).map((pair) => pair.split(',').map(Number))
  const inBand = points.filter((point) => point[1]! > band.y && point[1]! < band.y + band.h)
  expect(inBand.some((point) => Math.abs(point[0]! - late.x) < 2), 'a vertex stands at the start of the 3-day late task').toBe(true)
  expect(points.some((point) => Math.abs(point[0]! - lesser.x) < 2), 'no vertex stands at the start of the 1-day late task').toBe(false)
})
