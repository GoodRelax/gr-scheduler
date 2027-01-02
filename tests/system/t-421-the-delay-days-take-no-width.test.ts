// File: t-421-the-delay-days-take-no-width.test: Spec-only case of table T-421 on the shipped build: the days of a delay take no occupied width (OC-8), so a late task stacks as on time.

import { expect, test, type Page } from '@playwright/test'

import { applied, opened } from './manual-scenarios-stage'
import { figureBox, openByDrop, VIEWPORT } from '../use-case/uc-harness'
import { lightColorOf, markerFills, scenarioDocument } from '../use-case/uc-scenario-document'

// Why: A has not started and its start lies six working days before the status date (DL-2); B begins two days later in the
// Why: same group, clear of A's name and its S-651 room (OC-1) but well inside the six days a counted delay would take.
const DOCUMENT = scenarioDocument({
  groups: ['Lane'],
  statusDate: '2026-12-09',
  leftEdgeDay: '2026-11-23',
  dayWidthPx: 40,
  tasks: [
    { uid: 1, name: 'A', group: 'Lane', start: '2026-12-01', finish: '2026-12-01' },
    { uid: 2, name: 'B', group: 'Lane', start: '2026-12-03', finish: '2026-12-04' },
  ],
})

const topOf = async (page: Page, uid: number): Promise<number> => Math.round((await figureBox(page, `task-${uid}-plan`))?.y ?? NaN)

// Spec: IMPS-543
test('IMPS-543: the late A and the B after it share a row with the status date set as with none', async ({ page }) => {
  test.setTimeout(120_000)
  await page.setViewportSize(VIEWPORT)
  await opened(page)
  await openByDrop(page, 'late.json', DOCUMENT)
  expect(await markerFills(page, 1), 'premise: A shows the late (!) mark').toContain(lightColorOf('S-326'))
  const late = { a: await topOf(page, 1), b: await topOf(page, 2) }
  await applied(page, [{ type: 'editProject', clear: ['/statusDate'] }], 'the status date is cleared')
  const onTime = { a: await topOf(page, 1), b: await topOf(page, 2) }
  expect(onTime.a, 'premise: with no status date A and B share one row').toBe(onTime.b)
  expect(late).toEqual(onTime)
})
