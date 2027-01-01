// File: cr-976-delete-after-another-document-takes-nothing.test: CR-976 on the dev server: with a task selected, opening another document that holds the same UID leaves nothing selected, and Delete takes no task (SCN-743), and so after the opened file is read again (CR-991, SCN-860, SCN-863); an actual taken off in the old document does not come back in the new one (SCN-750).
import { expect, test, type Page } from '@playwright/test'
import { HOST_STUB, VIEWPORT, enableAgentApi, figureBox, openByDrop, openThroughIc1, readDocument, settle, waitPastDoubleClick } from '../use-case/uc-harness'
import { barPointOf } from './live-app'
import { taskGroupsDocument } from './w3-t1-stage'

test.use({ viewport: VIEWPORT, locale: 'en-US' })

const CANVAS = '[data-role="Schedule Canvas"]'
const PANEL = '[data-role="Properties Panel"]'

/** @purity semi-pure-mutable */
const selectedIn = (page: Page): Promise<unknown> => page.evaluate(() => (window as any).grSchedulerAgentApi.readSelection().selectedItems)

/** @purity semi-pure-mutable */
const taskUidsOf = async (page: Page): Promise<number[]> => (await readDocument(page)).scheduleData.tasks.map((one) => one.uid)

// Why: another program writes the opened file, as HOST_STUB keeps one text per file name.
/** @purity non-pure */
const writeOpenedFile = (page: Page, text: string): Promise<void> =>
  page.evaluate(async (written: string) => {
    const stream = await (window as any).__grsFileHandle('plan-a.json', '').createWritable()
    await stream.write(written)
    await stream.close()
  }, text)

/** @purity non-pure */
async function readAgainWithCtrlR(page: Page, text: string): Promise<void> {
  await writeOpenedFile(page, text)
  await page.keyboard.press('Control+r')
  await expect.poll(async () => (await taskUidsOf(page)).length, { message: 'SK-21 read the file again' }).toBe(5)
  await settle(page)
}

/** @purity non-pure */
async function readAgainWithReopenFile(page: Page, text: string): Promise<void> {
  await writeOpenedFile(page, text)
  const outcome = await page.evaluate(() => (window as any).grSchedulerAgentApi.reopenFile(false, null, false, false))
  expect(outcome, 'premise: reopenFile is accepted').toMatchObject({ isAccepted: true })
  await settle(page)
}

type Road = { readonly name: string; readonly scenario: string; readonly path: string; readonly openPlanB: (page: Page, text: string) => Promise<unknown> }

const ROADS: readonly Road[] = [
  { name: 'IC-71 on a chosen file', scenario: 'SCN-743 UC-018', path: '@UC-018.OK', openPlanB: (page, text) => openThroughIc1(page, 'plan-b.json', text, 'IC-71') },
  { name: 'a dropped file', scenario: 'SCN-743 UC-018', path: '@UC-018.OK', openPlanB: (page, text) => openByDrop(page, 'plan-b.json', text) },
  { name: 'Ctrl+R on a file another program changed', scenario: 'SCN-860 UC-018', path: '@UC-018.OK', openPlanB: readAgainWithCtrlR },
  { name: 'reopenFile on a file another program changed', scenario: 'SCN-863 UC-012', path: '@UC-012.OK', openPlanB: readAgainWithReopenFile },
]

// Spec: IMPS-2375, IMPS-2376, IMPS-2377, OP-3, OP-13, OP-19, OP-22
for (const road of ROADS) {
  test(`${road.scenario}: after ${road.name} the task of the same UID is not selected, and Delete takes nothing ${road.path}`, async ({ page }) => {
    await page.addInitScript(HOST_STUB)
    await page.goto('/')
    await page.waitForSelector(CANVAS)
    await settle(page)
    await enableAgentApi(page)
    await openByDrop(page, 'plan-a.json', taskGroupsDocument({ rows: 3, settings: { dayWidthPx: 24 } }))
    const bar = await barPointOf(page, await taskUidsOf(page))
    if (bar === null) throw new Error('premise: no task bar is drawn')
    await page.mouse.dblclick(bar.x, bar.y)
    await settle(page)
    // Why: the double click starts editing the name, and WS-2 refuses a replace while an edit is open.
    await page.keyboard.press('Escape')
    await settle(page)
    expect(await selectedIn(page), 'premise: the task is selected').toEqual([{ type: 'task', taskUid: bar.uid }])
    await expect(page.locator(PANEL), 'premise: the panel shows the task').toBeVisible()

    const planB = taskGroupsDocument({ rows: 5, settings: { dayWidthPx: 24 } })
    await road.openPlanB(page, planB)
    const uids = await taskUidsOf(page)
    expect(uids, 'premise: plan B is open').toHaveLength(5)
    expect(uids, 'premise: plan B holds the same UID').toContain(bar.uid)

    expect(await selectedIn(page)).toEqual([])
    await expect(page.locator(PANEL)).toBeHidden()
    await page.keyboard.press('Delete')
    await settle(page)
    expect(await taskUidsOf(page)).toEqual(uids)
  })
}

const UID = 1
const MARKER_STATES = 5

/** @purity non-pure */
async function pressMarker(page: Page): Promise<string | undefined> {
  const marker = await figureBox(page, `task-${String(UID)}-marker`)
  if (marker === null) throw new Error('premise: the progress status mark is not drawn')
  await page.mouse.click(marker.x + marker.w / 2, marker.y + marker.h / 2)
  await waitPastDoubleClick(page)
  await settle(page)
  return actualStartIn(page)
}

/** @purity semi-pure-mutable */
const actualStartIn = async (page: Page): Promise<string | undefined> =>
  ((await readDocument(page)).scheduleData.tasks.find((one) => one.uid === UID) as { actualStart?: string } | undefined)?.actualStart

// Spec: IMPS-2379, IMPS-1665, FR-107
test('SCN-750 UC-018: the actual taken off a task of plan A does not enter the task of the same UID in plan B @UC-018.OK', async ({ page }) => {
  await page.addInitScript(HOST_STUB)
  await page.goto('/')
  await page.waitForSelector(CANVAS)
  await settle(page)
  await enableAgentApi(page)
  const planA = taskGroupsDocument({ rows: 1, settings: { dayWidthPx: 24 } })
  await openByDrop(page, 'plan-a.json', planA)
  expect(await pressMarker(page), 'premise: the press starts the task of plan A').toContain('2026-03-02')
  for (let press = 1; press < MARKER_STATES && (await actualStartIn(page)) !== undefined; press += 1) await pressMarker(page)
  expect(await actualStartIn(page), 'premise: the task is not started again').toBeUndefined()

  await openByDrop(page, 'plan-b.json', planA.replaceAll('2026-03-02T', '2026-03-16T').replaceAll('2026-03-04T', '2026-03-18T'))
  expect(await actualStartIn(page), 'premise: the task of plan B is not started').toBeUndefined()
  expect(await pressMarker(page)).toContain('2026-03-16')
})
