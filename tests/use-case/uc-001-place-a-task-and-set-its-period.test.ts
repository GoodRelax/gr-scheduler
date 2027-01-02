// File: uc-001-place-a-task-and-set-its-period.test: Use-case test for UC-001 (place a task and set its period), table T-334 row VT-1.
import { expect, test, type Page } from '@playwright/test'
import { VIEWPORT, answerConfirmation, dayAxis, dayNumber, drag, enableAgentApi, figureBox, icon, launch, press, readDocument, settle } from './uc-harness'

test.use({ viewport: VIEWPORT })

const TASK_GROUP_Y = 83
const typeName = async (page: Page, name: string): Promise<void> => {
  await page.keyboard.type(name)
  await page.keyboard.press('Enter')
  await settle(page)
}

// Spec: TC-3, IMPS-1916, IMPS-1921
test('SCN-1 SCN-5 UC-001 place a task and set its period (FR-001 TC-6 TC-9, FR-091, FR-002, FR-109 LP-3, FR-003 ST-2) @UC-001.OK', async ({ page }) => {
  await launch(page)
  await enableAgentApi(page)
  await press(page, 'IC-106')
  await answerConfirmation(page, 'proceed')
  const onlyTaskGroup = (await readDocument(page)).scheduleData.taskGroups
  expect(onlyTaskGroup).toHaveLength(1)

  const axis = await dayAxis(page)
  const from = { x: 700, y: TASK_GROUP_Y }
  const to = { x: 900, y: TASK_GROUP_Y }

  await test.step('SCN-1 UC-001.OK: arm the rectangle shape (IC-23) and drag over empty ground', async () => {
    await press(page, 'IC-23')
    await expect(page.locator(icon('IC-23'))).toHaveAttribute('data-armed', 'true')
    await drag(page, from, to)
  })

  let firstUid = 0
  await test.step('SCN-1 UC-001.OK: a task of that period is made and drawn in the armed shape (FR-001 TC-6, T-012 SH-1)', async () => {
    const doc = await readDocument(page)
    expect(doc.scheduleData.tasks).toHaveLength(1)
    const task = doc.scheduleData.tasks[0]!
    firstUid = task.uid
    // Why: beta omits a value equal to the schema default (Task.milestone default false).
    expect(task.milestone ?? false).toBe(false)
    expect(Math.abs(dayNumber(task.start) - axis.dayOf(from.x))).toBeLessThanOrEqual(1)
    expect(Math.abs(dayNumber(task.finish) - axis.dayOf(to.x))).toBeLessThanOrEqual(1)
    expect(task.grs.style.taskShape).toBe('rectangle')
    expect(task.grs.taskGroupId).toBe(onlyTaskGroup[0]!.id)
    const plan = await figureBox(page, 'task-' + firstUid + '-plan')
    expect(plan).not.toBeNull()
    expect(Math.abs(plan!.x - from.x)).toBeLessThan(6)
    expect(Math.abs(plan!.x + plan!.w - to.x)).toBeLessThan(6)
  })

  await test.step('SCN-1 UC-001.OK: the name is typed straight away (FR-091, TC-9)', async () => {
    await expect(page.locator('[data-role="Properties Panel"] textarea[data-field-row="PR-1"]')).toBeFocused()
    await typeName(page, 'Alpha task')
    const task = (await readDocument(page)).scheduleData.tasks.find((t) => t.uid === firstUid)!
    expect(task.name).toBe('Alpha task')
  })

  await test.step('SCN-1 UC-001.OK: the name label sits where it hides no shape (FR-002, FR-109 LP-3)', async () => {
    const plan = (await figureBox(page, 'task-' + firstUid + '-plan'))!
    const label = (await figureBox(page, 'task-' + firstUid + '-label'))!
    await expect(page.locator('[data-figure="task-' + firstUid + '-label"]')).toHaveText('Alpha task')
    expect(label.x).toBeGreaterThanOrEqual(plan.x)
    expect(label.x + label.w).toBeLessThanOrEqual(plan.x + plan.w)
    expect(label.y + label.h / 2).toBeGreaterThan(plan.y)
    expect(label.y + label.h / 2).toBeLessThan(plan.y + plan.h)
  })

  await test.step('SCN-1 UC-001.OK: a second task overlapping in time is stacked in the fixed order (FR-003 ST-2, ST-3, ST-5)', async () => {
    await expect(page.locator(icon('IC-23'))).toHaveAttribute('data-armed', 'true')
    await drag(page, { x: 550, y: TASK_GROUP_Y }, { x: 800, y: TASK_GROUP_Y })
    await typeName(page, 'Beta task')
    const doc = await readDocument(page)
    expect(doc.scheduleData.tasks).toHaveLength(2)
    const earlier = doc.scheduleData.tasks.find((t) => t.uid !== firstUid)!
    expect(dayNumber(earlier.start)).toBeLessThan(dayNumber(doc.scheduleData.tasks.find((t) => t.uid === firstUid)!.start))
    expect(earlier.grs.taskGroupId).toBe(onlyTaskGroup[0]!.id)
    const shallow = (await figureBox(page, 'task-' + earlier.uid + '-plan'))!
    const deep = (await figureBox(page, 'task-' + firstUid + '-plan'))!
    expect(Math.abs(shallow.y - deep.y)).toBeGreaterThanOrEqual(Math.min(shallow.h, deep.h))
    const shallowIsHigher = shallow.y < deep.y
    expect(shallowIsHigher).toBe(doc.documentSettings.taskPlacementDirection === 'topToBottom')
  })

  await test.step('SCN-5 UC-001.OK: a name wider than truncateWidthInHalfWidthChars is cut on screen only (FR-002, S-35)', async () => {
    const longName = 'An intentionally long task name that runs well past the forty-eight unit cap'
    await page.locator('[data-figure="task-' + firstUid + '-label"]').dblclick()
    await settle(page)
    await page.keyboard.press('Control+A')
    await typeName(page, longName)
    const task = (await readDocument(page)).scheduleData.tasks.find((t) => t.uid === firstUid)!
    expect(task.name).toBe(longName)
    const drawn = (await page.locator('[data-figure="task-' + firstUid + '-label"]').textContent()) ?? ''
    expect(drawn.length).toBeLessThan(longName.length)
    expect(longName.startsWith(drawn.slice(0, 20))).toBe(true)
  })
})
