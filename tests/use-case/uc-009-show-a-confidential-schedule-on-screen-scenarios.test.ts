// File: uc-009-show-a-confidential-schedule-on-screen-scenarios.test: Use-case scenarios of UC-009 (show a confidential schedule on screen) that uc-009-show-a-confidential-schedule-on-screen.test.ts does not name, table T-334 row VT-1.
import { expect, test } from '@playwright/test'
import { VIEWPORT, launch, openByDrop } from './uc-harness'
import { NAME, scenarioDocument, settingDefault } from './uc-scenario-document'

test.use({ viewport: VIEWPORT, locale: 'en-US' })

const NOW = new Date('2027-01-08T10:00:00')

// Spec: FR-086
test('SCN-36 UC-009 while there is no way to enter a name the watermark is drawn with the default name @UC-009.OK', async ({ page }) => {
  await page.clock.setFixedTime(NOW)
  await launch(page)
  await openByDrop(
    page,
    'scenario.json',
    scenarioDocument({ groups: [NAME.design], tasks: [{ uid: 1, name: NAME.basicDesign, group: NAME.design, start: '2027-01-04', finish: '2027-01-08' }] }),
  )
  const texts = await page.locator('[data-role="Watermark"] text').allTextContents()
  expect(texts.length).toBeGreaterThan(0)
  const name = settingDefault('T-206', 'S-99a')
  for (const text of texts) expect(text.startsWith(name + ' '), 'the watermark reads "' + text + '"').toBe(true)
})
