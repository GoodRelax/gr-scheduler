// File: t-422-the-diagnosis-runs-any-time-and-through-am-31.test: Spec-only cases of table T-422 on the shipped build: the diagnosis runs in any state, and AM-31 takes the IC-107 and IC-168 paths.

import { expect, test, type Page } from '@playwright/test'

import { applied, opened, REPORT } from './manual-scenarios-stage'
import { openByDrop, press, settle, VIEWPORT } from '../use-case/uc-harness'
import { scenarioDocument } from '../use-case/uc-scenario-document'

// Why: "Integration test" has not started two days after its start (DL-2), so a diagnosis always lists it.
const DOCUMENT = scenarioDocument({
  groups: ['Lane'],
  statusDate: '2026-12-09',
  leftEdgeDay: '2026-11-30',
  dayWidthPx: 40,
  tasks: [
    { uid: 1, name: 'Basic design', group: 'Lane', start: '2026-12-01', finish: '2026-12-04', actualStart: '2026-12-01', actualFinish: '2026-12-04' },
    { uid: 2, name: 'Integration test', group: 'Lane', start: '2026-12-07', finish: '2026-12-11', predecessors: [1] },
  ],
})

async function openedWithDocument(page: Page): Promise<void> {
  await page.setViewportSize(VIEWPORT)
  await opened(page)
  await openByDrop(page, 'diagnosis.json', DOCUMENT)
}

async function runThroughAgentApi(page: Page): Promise<{ isAccepted: boolean }> {
  const outcome = await page.evaluate(() => (window as any).grSchedulerAgentApi.runDelayDiagnosis())
  await settle(page)
  return outcome
}

const reportText = (page: Page): Promise<string> => page.locator(REPORT).innerText()

// Why: the same document diagnosed by a person's press of IC-107 on a fresh page, as the reference AM-31 must match.
async function reportAfterIc107(page: Page): Promise<string> {
  await openedWithDocument(page)
  await press(page, 'IC-107')
  await expect(page.locator(REPORT)).toHaveCount(1)
  return reportText(page)
}

test.describe('T-422 -- running the delay diagnosis on the shipped build', () => {
  test.setTimeout(180_000)

  // Spec: IMPS-546
  test('IMPS-546: IC-107 diagnoses with a selection and the panel open, with an unsaved edit, and with the time of day shown', async ({ page }) => {
    await openedWithDocument(page)
    const states: Array<[string, () => Promise<void>]> = [
      ['a task selected and its Properties Panel open', async () => {
        await page.evaluate(() => (window as any).grSchedulerAgentApi.focusTask(2))
        await settle(page)
      }],
      ['an unsaved edit standing', async () => {
        await applied(page, [{ type: 'editTask', taskUid: 2, set: { name: 'Integration test A' } }], 'the task is renamed')
      }],
      ['the time of day shown', async () => {
        await applied(page, [{ type: 'editDocumentSettings', set: { isTimeOfDayVisible: true } }], 'the time of day is shown')
      }],
    ]
    for (const [state, reach] of states) {
      await reach()
      await press(page, 'IC-107')
      await expect(page.locator(REPORT), `the report opens with ${state}`).toHaveCount(1)
      expect(await reportText(page), `the diagnosis lists the late task with ${state}`).toContain('Integration test')
      await press(page, 'IC-107')
      await expect(page.locator(REPORT), 'premise: IC-107 closes the open window').toHaveCount(0)
    }
  })

  // Spec: IMPS-558
  test('IMPS-558: with the window closed, AM-31 diagnoses and opens the window as a press of IC-107 does', async ({ page, browser }) => {
    const reference = await browser.newPage()
    const byPress = await reportAfterIc107(reference)
    await reference.close()
    await openedWithDocument(page)
    await expect(page.locator(REPORT)).toHaveCount(0)
    expect((await runThroughAgentApi(page)).isAccepted).toBe(true)
    await expect(page.locator(REPORT)).toHaveCount(1)
    expect(await reportText(page)).toBe(byPress)
  })

  // Spec: IMPS-559
  test('IMPS-559: with the window open, AM-31 builds the diagnosis again from the document as it now is', async ({ page }) => {
    await openedWithDocument(page)
    await runThroughAgentApi(page)
    expect(await reportText(page), 'premise: the late task is listed').toContain('Integration test')
    await applied(page, [{ type: 'editTask', taskUid: 2, set: { start: '2026-12-14T08:00:00', finish: '2026-12-18T17:00:00' } }], 'the late task is planned after the status date')
    const held = await reportText(page)
    expect(held, 'premise: the open window keeps the old result until asked (IMPS-556)').toContain('Integration test')
    expect((await runThroughAgentApi(page)).isAccepted).toBe(true)
    await expect(page.locator(REPORT)).toHaveCount(1)
    expect(await reportText(page)).not.toBe(held)
    expect(await reportText(page)).not.toContain('Integration test')
  })
})
