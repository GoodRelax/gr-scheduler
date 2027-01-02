// File: ReadOnlyTaskGroups: Exercises refusals through the page and the Agent API.
import { expect, test, type Page } from '@playwright/test'
import { dismissImportReport } from '../system/import-report'
import {
  VIEWPORT, enableAgentApi, figureBox, launch, openByDrop, openThroughIc1, press,
  readDocument, settle,
} from './uc-harness'
import { NAME, scenarioDocument, type ScenarioTask } from './uc-scenario-document'

test.use({ viewport: VIEWPORT, locale: 'en-US' })

const READ_ONLY = 'GRS refused the edit. The current version of GRS cannot check whether the person using GRS is allowed to edit, so in a task group with restricted editing, the current version of GRS treats everyone as having no permission to edit.'
const READ_ONLY_FOR_AGENTS = 'GRS refused the edit: the task group has allowedEditorIds, and the current version of GRS cannot check who is using GRS.'
const MERGE_REFUSED = 'GRS did not merge the file. The document is unchanged. The current version of GRS cannot check whether the person using GRS is allowed to edit'
const NOTICES = '[data-role="Notification Area"]'
const REVIEW = '[data-role="Difference Review Dialog"]'
const REPORT = '[data-role="Delay Diagnosis Report"]'
const FIRST_DAY = '2027-05-01'
const DAY_WIDTH_PX = 40
const DESIGN: ScenarioTask = {
  uid: 1, name: NAME.design, group: NAME.manufacturing, start: '2027-05-10', finish: '2027-05-21',
}
const PROTECTED_GROUP_BASE = 50

function protectedSchedule(tasks: readonly ScenarioTask[]): string {
  return scenarioDocument({
    groups: [NAME.manufacturing, NAME.test], groupIdBase: PROTECTED_GROUP_BASE,
    tasks, leftEdgeDay: FIRST_DAY, dayWidthPx: DAY_WIDTH_PX,
    extra: (schedule) => {
      schedule['taskGroups'][0].allowedEditorIds = ['taro@example.com']
    },
  })
}

async function openSchedule(page: Page, schedule: string): Promise<void> {
  await launch(page)
  await enableAgentApi(page)
  await openByDrop(page, 'current.json', schedule)
  await dismissImportReport(page)
}

async function mergeByUid(page: Page, schedule: string): Promise<void> {
  await openThroughIc1(page, 'incoming.json', schedule, 'IC-72')
  await press(page, 'IC-95', REVIEW)
  await dismissImportReport(page)
}

async function selectDesign(page: Page, clicks: number): Promise<void> {
  await openSchedule(page, protectedSchedule([DESIGN]))
  const plan = (await figureBox(page, `task-${DESIGN.uid}-plan`))!
  await page.mouse.click(plan.x + plan.w / 2, plan.y + plan.h / 2, { clickCount: clicks })
  await settle(page)
}

// Spec: GP-1, IMPS-1994
test('SCN-920 UC-003 a refused name commit leaves the original name @UC-003.RJ1', async ({ page }) => {
  await selectDesign(page, 2)
  const field = page.locator('[data-role="Properties Panel"] textarea[data-field-row="PR-1"]')
  await expect(field).toHaveValue(NAME.design)
  await field.fill(NAME.detailedDesign)
  await page.keyboard.press('Tab')
  await expect(page.locator(NOTICES)).toContainText(READ_ONLY)
  expect((await readDocument(page)).scheduleData.tasks[0]!.name).toBe(NAME.design)
})

// Spec: GP-1, IMPS-236
test('SCN-921 UC-001 Delete keeps the protected leaf without asking for confirmation @UC-001.RJ2', async ({ page }) => {
  await selectDesign(page, 1)
  await page.keyboard.press('Delete')
  await expect(page.locator(NOTICES)).toContainText(READ_ONLY)
  await expect(page.locator('[data-role="Confirmation Message"]')).toHaveCount(0)
  expect((await readDocument(page)).scheduleData.tasks).toMatchObject([{ uid: DESIGN.uid, name: NAME.design }])
})

// Spec: GP-1, AG-3
// Why: Playwright cannot load the JSON the MCP translator reads; tests/unit/cr-994-read-only-task-groups.test.ts holds the MCP step of SCN-922.
test('SCN-922 UC-012 deleting one protected task by name blocks the whole batch @UC-012.RJ1', async ({ page }) => {
  const parent = { ...DESIGN, group: NAME.test, name: NAME.basicDesign }
  const child = { ...DESIGN, uid: 2, parent: parent.uid }
  await openSchedule(page, protectedSchedule([parent, child]))
  const before = await readDocument(page)
  const result = await page.evaluate(([parentUid, childUid]) => {
    const api = (window as any).grSchedulerAgentApi
    return api.applyCommands({ expectedStamp: api.readStamp(), commands: [
      { type: 'editTask', taskUid: parentUid, set: { name: 'Changed' } },
      { type: 'deleteTask', taskUid: childUid },
    ] })
  }, [parent.uid, child.uid])
  expect(result).toMatchObject({ isAccepted: false, refusal: {
    reason: 'commandRefused', commandRefusals: [
      { commandIndex: 1, commandType: 'deleteTask', reason: 'userNotConfirmedAsAllowedEditor', message: READ_ONLY_FOR_AGENTS },
    ],
  } })
  expect(await readDocument(page)).toEqual(before)
})

async function askAgent(page: Page, command: object | null): Promise<void> {
  const outcome = await page.evaluate((one) => {
    const api = (window as any).grSchedulerAgentApi
    const stamp = api.readStamp()
    return one === null ? api.undoEdit(stamp) : api.applyCommands({ expectedStamp: stamp, commands: [one] })
  }, command)
  expect(outcome).toMatchObject({ isAccepted: true })
}

async function scheduleOf(page: Page): Promise<any> {
  return (await readDocument(page)).scheduleData
}

// Why: the deleted tasks have a child, dependencies both ways and baseline tasks, so an undo that loses one of them fails the whole comparison.
function scheduleToDeleteFrom(): string {
  const parent = { ...DESIGN, group: NAME.test, name: NAME.basicDesign }
  const child = { ...DESIGN, uid: 2, parent: parent.uid, predecessors: [4] }
  return scenarioDocument({
    groups: [NAME.manufacturing, NAME.test], groupIdBase: PROTECTED_GROUP_BASE, leftEdgeDay: FIRST_DAY, dayWidthPx: DAY_WIDTH_PX,
    tasks: [
      parent, child,
      { ...DESIGN, uid: 3, parent: child.uid, name: NAME.detailedDesign },
      { ...DESIGN, uid: 4, group: NAME.test, name: 'Before', start: '2027-05-03', finish: '2027-05-07' },
      { ...DESIGN, uid: 5, group: NAME.test, name: 'After', start: '2027-05-24', finish: '2027-05-28', predecessors: [child.uid, 4] },
    ],
    extra: (schedule) => {
      schedule['taskGroups'][0].allowedEditorIds = ['taro@example.com']
      schedule['baselineTasks'] = schedule['tasks'].map((task: any) => ({ uid: task.uid, name: task.name, start: '2027-05-03T08:00:00', finish: '2027-05-14T17:00:00' }))
    },
  })
}

async function expectBothUndo(page: Page, before: any, command: object): Promise<void> {
  await askAgent(page, null)
  expect(await scheduleOf(page)).toEqual(before)
  await askAgent(page, command)
  await page.keyboard.press('Control+z')
  await settle(page)
  expect(await scheduleOf(page)).toEqual(before)
}

const uidsOf = (schedule: any): number[] => schedule.tasks.map((task: any) => task.uid)
const predecessorsOf = (schedule: any, uid: number): number[] => (schedule.tasks.find((task: any) => task.uid === uid).predecessorLinks ?? []).map((link: any) => link.predecessorUid)

// Spec: GP-7, FR-032, AG-10
test('SCN-970 UC-012 an agent deletes a protected task group, and the agent and the person can both undo it @UC-012.OK', async ({ page }) => {
  await openSchedule(page, scheduleToDeleteFrom())
  const before = await scheduleOf(page)
  expect(before.baselineTasks).toHaveLength(5)
  const command = { type: 'deleteTaskGroup', taskGroupId: before.taskGroups[0].id }
  await askAgent(page, command)
  const after = await scheduleOf(page)
  expect(after.taskGroups.map((one: any) => one.name)).toEqual([NAME.test])
  expect(uidsOf(after)).toEqual([1, 4, 5])
  expect(predecessorsOf(after, 5)).toEqual([4])
  await expectBothUndo(page, before, command)
})

// Spec: GP-7, CD-1, FR-032
test('SCN-971 UC-012 an agent deletes a parent with its protected child, and the agent and the person can both undo it @UC-012.OK', async ({ page }) => {
  await openSchedule(page, scheduleToDeleteFrom())
  const before = await scheduleOf(page)
  const command = { type: 'deleteTask', taskUid: DESIGN.uid }
  await askAgent(page, command)
  const after = await scheduleOf(page)
  expect(uidsOf(after)).toEqual([4, 5])
  expect(predecessorsOf(after, 5)).toEqual([4])
  expect(after.taskGroups).toHaveLength(2)
  await expectBothUndo(page, before, command)
})

// Spec: FR-056, MG-21, RS-147
test('SCN-923 UC-014 a protected overwrite leaves the document and merge count intact @UC-014.RJ2', async ({ page }) => {
  await openSchedule(page, protectedSchedule([DESIGN]))
  const before = await readDocument(page)
  await mergeByUid(page, scenarioDocument({
    groups: [NAME.manufacturing], tasks: [{ ...DESIGN, name: NAME.detailedDesign }],
  }))
  await expect(page.locator(NOTICES)).toContainText(MERGE_REFUSED)
  await expect(page.locator(NOTICES)).toContainText(`\u2022 Delete the task group "${NAME.manufacturing}"`)
  expect(await readDocument(page)).toEqual(before)
})

// Spec: IMPS-650, UN-21, GP-1
test('SCN-924 UC-015 applying a stale bundle identifies the protected row and keeps both dates @UC-015.RJ2', async ({ page }) => {
  const root = { ...DESIGN, name: 'Root' }
  const parent = { ...DESIGN, uid: 2, parent: root.uid }
  await openSchedule(page, scenarioDocument({
    groups: [NAME.manufacturing], statusDate: FIRST_DAY, leftEdgeDay: FIRST_DAY,
    tasks: [
      root, parent,
      { ...DESIGN, uid: 3, parent: parent.uid, name: 'Start', finish: '2027-05-14' },
      { ...DESIGN, uid: 4, parent: parent.uid, name: 'End', start: '2027-05-17', finish: '2027-05-26' },
      { ...DESIGN, uid: 5, parent: root.uid, name: 'Review', finish: '2027-05-12' },
    ],
  }))
  await press(page, 'IC-107')
  await press(page, 'IC-155', REPORT)
  const checked = page.locator('[data-role="Delay Fix Proposals"] input[type="checkbox"]:checked:not([data-search-shown-all])')
  await expect(checked).toHaveCount(2)
  const original = (await readDocument(page)).scheduleData
  await mergeByUid(page, protectedSchedule([root]))
  const before = (await readDocument(page)).scheduleData
  const target = before.tasks.find((task) => task.uid === root.uid)!
  expect(before.taskGroups.find((group) => group.id === target.grs.taskGroupId)?.allowedEditorIds).toBeTruthy()
  await press(page, 'IC-157', REPORT)
  const footer = page.locator('[data-role="Delay Fix Footer"]')
  await expect(footer).toContainText(root.name)
  await expect(footer).toContainText(READ_ONLY)
  expect((await readDocument(page)).scheduleData).toEqual(before)
  await page.keyboard.press('Control+z')
  await settle(page)
  expect((await readDocument(page)).scheduleData).toEqual(original)
})
