// File: t-398-a-calendar-edit-tells-the-recount.test: Spec-only cases of table T-398 on the shipped build: a calendar edit tells the recount with its count, and a reversed edit is not rounded.

import { expect, test, type Page } from '@playwright/test'

import { dismissImportReport } from './import-report'
import { apply, opened } from './manual-scenarios-stage'
import { openByDrop, press, readDocument, settle, VIEWPORT } from '../use-case/uc-harness'
import { scenarioDocument } from '../use-case/uc-scenario-document'

// Why: taking Wednesday off changes the rates of tasks 1 and 3 and leaves task 2 (Monday and Tuesday only) alone.
const DOCUMENT = scenarioDocument({
  groups: ['Lane'],
  leftEdgeDay: '2026-11-30',
  dayWidthPx: 30,
  tasks: [
    { uid: 1, name: 'Basic design', group: 'Lane', start: '2026-12-07', finish: '2026-12-11', actualStart: '2026-12-07', actualStop: '2026-12-08' },
    { uid: 2, name: 'Detailed design', group: 'Lane', start: '2026-12-14', finish: '2026-12-15', actualStart: '2026-12-14', actualStop: '2026-12-14' },
    { uid: 3, name: 'Integration test', group: 'Lane', start: '2026-12-01', finish: '2026-12-11', actualStart: '2026-12-01', actualStop: '2026-12-03' },
  ],
})

async function openedWithDocument(page: Page): Promise<void> {
  await page.setViewportSize(VIEWPORT)
  await opened(page)
  await openByDrop(page, 'recount.json', DOCUMENT)
  await dismissImportReport(page)
}

const TASK_UIDS = [1, 2, 3]

// Why: FR-012 counts the Actual to Planned Duration and stores none (IMPS-466), so readTasks hands the counted values.
const percents = async (page: Page): Promise<number[]> =>
  page.evaluate((uids) => {
    const answer = (window as any).grSchedulerAgentApi.readTasks(uids, undefined, undefined, false, ['actualToPlannedDurationPercent'], 0, uids.length)
    return uids.map((uid) => answer.tasks.find((task: any) => task.taskUid === uid).actualToPlannedDurationPercent as number)
  }, TASK_UIDS)

test.describe('T-398 -- the completion rate on the shipped build', () => {
  test.setTimeout(120_000)

  // Spec: IMPS-465
  test('IMPS-465: a calendar edit in Holiday Settings that changes two completion rates tells RS-52 with the count 2', async ({ page }) => {
    await openedWithDocument(page)
    await expect(page.locator('[data-notification-box~="RS-52"]'), 'premise: no recount notification stands').toHaveCount(0)
    const before = await percents(page)
    await press(page, 'IC-132')
    await page.locator('[data-role="Holiday Settings"] [data-icon="IC-133"][data-holiday-target="4"]').click()
    await page.locator('[data-role="Holiday Settings"] [data-icon="IC-138"]').click()
    await settle(page)
    const after = await percents(page)
    expect(after.map((value, index) => value !== before[index]), 'premise: tasks 1 and 3 change, task 2 does not').toEqual([true, false, true])
    const notification = page.locator('[data-notification-box~="RS-52"]')
    await expect(notification).toHaveCount(1)
    expect(await notification.innerText()).toMatch(/(^|\D)2(\D|$)/)
  })

  // Spec: IMPS-484
  test('IMPS-484: an edit that puts the finish a day before the start is refused and the finish is not moved onto the start', async ({ page }) => {
    await openedWithDocument(page)
    const held = (await readDocument(page)).scheduleData.tasks.find((task) => task['uid'] === 2)!
    const outcome = await apply(page, [{ type: 'editTask', taskUid: 2, set: { finish: '2026-12-11T17:00:00' } }])
    await settle(page)
    const now = (await readDocument(page)).scheduleData.tasks.find((task) => task['uid'] === 2)!
    expect(outcome.isAccepted).toBe(false)
    expect(now['finish']).not.toBe(now['start'])
    expect({ start: now['start'], finish: now['finish'] }).toEqual({ start: held['start'], finish: held['finish'] })
  })
})
