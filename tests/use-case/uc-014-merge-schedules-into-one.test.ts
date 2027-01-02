// File: uc-014-merge-schedules-into-one.test: Use-case test for UC-014 (merge several schedules into one), table T-334 row VT-1.
import { expect, test, type Page } from '@playwright/test'
import { VIEWPORT, answerConfirmation, enableAgentApi, figureBox, icon, launch, openByDrop, openThroughIc1, press, proceedThroughQuestions, readDocument, readSample, settle } from './uc-harness'

test.use({ viewport: VIEWPORT, locale: 'en-US' })

const ERP = 'sample-large-erp-program.ja.xml'
const MEDIUM = 'sample-medium-sfa-webapp.en.xml'
const EDITED_UID = 2
const REVIEW = '[data-role="Difference Review Dialog"]'

const NOTIFICATIONS = '[data-role="Notification Area"] > *'

// Spec: UZ-4, NT-8
// Why: a notification stands in front of Difference Review Dialog; the ones a merge told are cleared before the next drop.
const clearNotifications = async (page: Page): Promise<void> => {
  for (let i = 0; i < 20 && (await page.locator(NOTIFICATIONS).count()) > 0; i++) {
    await page.keyboard.press('Escape')
    await settle(page)
  }
  await expect(page.locator(NOTIFICATIONS)).toHaveCount(0)
}

const mergeByDrop = async (page: Page): Promise<void> => {
  await clearNotifications(page)
  // Why: a dropped file opens as a replace (OP-19), so the merge opens through IC-1.
  await openThroughIc1(page, ERP, readSample(ERP), 'IC-72')
}

// Spec: OP-4, QN-22
// Why: the sample holds Baseline 0, so QN-22 follows the U-61 answer; the author answers Yes (MG-4).
const answerReview = async (page: Page, id: 'IC-95' | 'IC-96' | 'IC-97'): Promise<void> => {
  await page.click(icon(id, REVIEW))
  await settle(page)
  await proceedThroughQuestions(page)
  await settle(page)
}

// Spec: MG-3, MG-9, IMPS-900, IMPS-901, IMPS-903, IMPS-906, MG-2
test('SCN-39 SCN-53 SCN-55 SCN-56 UC-014 merge several schedules into one (FR-022 T-032a MM-1 MM-2 MM-4, FR-056, OP-3 IC-72, U-61) @UC-010.OK @UC-014.OK', async ({ page }) => {
  test.setTimeout(120000)
  await launch(page)
  await enableAgentApi(page)
  await openByDrop(page, ERP, readSample(ERP))
  await press(page, 'IC-7')
  const originalName = (await readDocument(page)).scheduleData.tasks.find((t) => t.uid === EDITED_UID)!.name
  const plan = (await figureBox(page, 'task-' + EDITED_UID + '-plan'))!
  await page.mouse.dblclick(plan.x + Math.min(plan.w / 2, 20), plan.y + plan.h / 2)
  await settle(page)
  await page.keyboard.press('Control+A')
  await page.keyboard.type('Changed here')
  await page.keyboard.press('Enter')
  await page.keyboard.press('Escape')
  await settle(page)
  const taskCount = (await readDocument(page)).scheduleData.tasks.length

  await test.step('SCN-53 UC-014.OK: the author opens a file and picks merge, not replace (OP-3, IC-72)', async () => {
    await mergeByDrop(page)
  })

  await test.step('SCN-53 UC-014.OK: tasks that may correspond are gathered and the author is asked (FR-022, U-61)', async () => {
    await expect(page.locator(REVIEW)).toHaveCount(1)
    const row = page.locator(REVIEW + ' [data-uid="' + EDITED_UID + '"]')
    await expect(row.locator('[data-side="current"]')).toHaveText('Changed here')
    await expect(row.locator('[data-side="incoming"]')).toHaveText(originalName)
  })

  await test.step('SCN-53 UC-014.OK: the author picks one of the offered answers (IC-95, MM-1)', async () => {
    await answerReview(page, 'IC-95')
    await expect(page.locator(REVIEW)).toHaveCount(0)
  })

  await test.step('SCN-53 UC-014.OK: the origin is recorded, the file is added in, and what happened is told (FR-056, T-032)', async () => {
    const doc = await readDocument(page)
    expect(doc.scheduleData.tasks.length).toBe(taskCount)
    expect(doc.scheduleData.tasks.find((t) => t.uid === EDITED_UID)!.name).toBe(originalName)
    expect(doc.scheduleData.tasks.find((t) => t.uid === EDITED_UID)?.grs.importOrigin?.sourceTaskUid).toBe(EDITED_UID)
    await expect.soft(page.locator('[data-role="Import Report Dialog"]')).not.toHaveText('')
  })

  await test.step('SCN-56 UC-014.OK: stopping the import leaves the document exactly as before (IC-97, MM-4)', async () => {
    await page.keyboard.press('Escape')
    const before = JSON.stringify((await readDocument(page)).scheduleData)
    await mergeByDrop(page)
    await answerReview(page, 'IC-97')
    expect(JSON.stringify((await readDocument(page)).scheduleData)).toBe(before)
  })

  await test.step('SCN-55 UC-014.OK: tasks kept apart last time are not copied again when they arrive again (IC-96, MM-2)', async () => {
    await mergeByDrop(page)
    await answerReview(page, 'IC-96')
    const apart = (await readDocument(page)).scheduleData.tasks.length
    expect(apart).toBeGreaterThan(taskCount)
    await mergeByDrop(page)
    if (await page.locator(REVIEW).count()) await answerReview(page, 'IC-95')
    expect((await readDocument(page)).scheduleData.tasks.length).toBe(apart)
  })
})

// Spec: MG-3, OP-4, QN-22
// Why: a No takes the baseline out of the file after the review, and the merge must still overwrite the tasks the review showed.
test('SCN-55 UC-014 a file kept apart is merged again and again while the author declines or takes its baseline (OP-4, QN-22) @UC-014.OK', async ({ page }) => {
  test.setTimeout(120000)
  await launch(page)
  await enableAgentApi(page)
  await openByDrop(page, MEDIUM, readSample(MEDIUM))
  const opened = (await readDocument(page)).scheduleData.tasks.length
  for (const [round, answer] of (['cancel', 'cancel', 'cancel', 'proceed', 'cancel'] as const).entries()) {
    await test.step(`merge ${round + 1}, QN-22 answered ${answer}`, async () => {
      await clearNotifications(page)
      await openThroughIc1(page, MEDIUM, readSample(MEDIUM), 'IC-72')
      await expect(page.locator(REVIEW)).toHaveCount(1)
      await page.click(icon(round === 0 ? 'IC-96' : 'IC-95', REVIEW))
      await settle(page)
      await answerConfirmation(page, answer)
      await settle(page)
      const { scheduleData } = await readDocument(page)
      expect(scheduleData.documentMergeCount).toBe(round + 1)
      expect(scheduleData.tasks.length).toBe(opened * 2)
    })
  }
})
