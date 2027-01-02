// File: press-a3-rows-and-undo.test: Press (prebeta 2026-12): A3 ledger rows on row copy and paste, the row selection and undo, pressed on the shipped build. Spec-only.
import { expect, test, type Page } from '@playwright/test'
import { VIEWPORT, answerConfirmation, enableAgentApi, figureBox, launch, openByDrop, press, readDocument, settle, type GrsDocument } from '../../use-case/uc-harness'
import { grsJsonFileOf } from '../../fixtures/grs-json-file-document'

test.describe.configure({ mode: 'default' })

const TREE = '[data-role="Task Group Title Tree"]'

let page: Page
let template: GrsDocument

const documentWith = (taskGroups: Record<string, unknown>[], tasks: Record<string, unknown>[]): string => {
  const { resources: _r, assignments: _a, ...scheduleData } = template.scheduleData
  const { scrollPosition: _s, ...documentSettings } = template.documentSettings as Record<string, unknown>
  return JSON.stringify(grsJsonFileOf({
    grsJsonVersion: (template as unknown as { grsJsonVersion: string }).grsJsonVersion,
    documentStamp: template.documentStamp,
    documentSettings,
    scheduleData: { ...scheduleData, highestIssuedUid: 5000, tasks, taskGroups },
  }))
}
const STYLE = (): Record<string, unknown> => (template.scheduleData.tasks[0]?.['grs'] as { style: Record<string, unknown> }).style
const groupId = (n: number): string => `a3a30000-0000-4000-8000-${String(n).padStart(12, '0')}`
const theme = { color: { type: 'theme' } }
const taskOn = (uid: number, taskGroupId: string, name: string, extra: Record<string, unknown> = {}): Record<string, unknown> => ({
  uid,
  name,
  start: '2026-03-02T08:00:00',
  finish: '2026-03-06T17:00:00',
  siblingIndex: uid,
  grs: { style: STYLE(), taskGroupId },
  ...extra,
})

const wouldWarn = (): Promise<boolean> =>
  page.evaluate(() => {
    const asking = new Event('beforeunload', { cancelable: true })
    window.dispatchEvent(asking)
    return asking.defaultPrevented
  })

const notifications = (): Promise<string> => page.evaluate(() => Array.from(document.querySelectorAll('[data-role="Notification Area"]')).map((one) => (one.textContent ?? '').trim()).join(' | '))

// Spec: GR-20
const chooseRow = async (id: string): Promise<void> => {
  const strip = page.locator(`${TREE} [data-group-id="${id}"] [data-task-group-grab]`).first()
  const box = await strip.boundingBox()
  if (box === null) throw new Error(`task group ${id} shows no grab strip`)
  await page.mouse.click(box.x + box.width / 2, box.y + Math.min(box.height, 20) / 2)
  await settle(page)
}

const blur = (): Promise<void> => page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur())

test.beforeAll(async ({ browser }) => {
  page = await browser.newPage({ viewport: VIEWPORT })
  await launch(page)
  await enableAgentApi(page)
  template = await readDocument(page)
})
test.afterAll(async () => {
  await page.close()
})

// Spec: FR-033, DU-1, DU-2, JDG-1631
test('DFC-1240: a row whose task has a WBS child on another row is copied without a refusal, and only the row\'s own task is copied', async () => {
  test.setTimeout(120_000)
  const a = groupId(1)
  const b = groupId(2)
  await openByDrop(page, 'press-a3-1240.json', documentWith([{ id: a, name: 'Row A', siblingIndex: 0, style: theme }, { id: b, name: 'Row B', siblingIndex: 1, style: theme }], [taskOn(1, a, 'Parent work'), taskOn(2, b, 'Child work', { parentTaskUid: 1 })]))
  const before = await readDocument(page)
  expect(before.scheduleData.tasks.find((t) => t['uid'] === 2)?.['parentTaskUid'], 'premise: the child is a WBS child of the parent').toBe(1)
  await chooseRow(a)
  await page.keyboard.press('Control+c')
  await page.keyboard.press('Escape')
  await settle(page)
  const notificationsBefore = await notifications()
  await page.keyboard.press('Control+v')
  await settle(page)
  const after = await readDocument(page)
  const newGroups = after.scheduleData.taskGroups.filter((g) => g['id'] !== a && g['id'] !== b)
  const newTasks = after.scheduleData.tasks.filter((t) => t['uid'] !== 1 && t['uid'] !== 2)
  const said = await notifications()
  test.info().annotations.push({ type: 'measured', description: `after Ctrl+C on Row A and Ctrl+V with nothing chosen: task groups ${before.scheduleData.taskGroups.length} -> ${after.scheduleData.taskGroups.length} (new ${newGroups.map((g) => String(g['name'])).join(', ')}); new tasks ${newTasks.map((t) => `${String(t['name'])} on ${String(t['grs']?.['taskGroupId']).slice(-4)}`).join(', ') || 'none'}; notifications before "${notificationsBefore}" after "${said}"` })
  expect(newGroups.length, 'one row is pasted').toBe(1)
  expect(newTasks.map((t) => t['name']), 'only the copy of the row\'s own task is made').toEqual(['Parent work'])
  expect(newTasks[0]?.['grs']?.['taskGroupId'], 'the copy stands on the new row').toBe(newGroups[0]?.['id'])
  expect(said, 'no refusal is told').toBe(notificationsBefore)
})

// Spec: DU-2, FR-033, AT-153
test('DFC-989: a pasted row subtree shows its root and copies every show mode below from its source', async () => {
  test.setTimeout(120_000)
  const root = groupId(10)
  const modes = ['hidden', 'hiddenUntilZoomIn', 'shown', 'automatic']
  const groups: Record<string, unknown>[] = [{ id: root, name: 'Source', siblingIndex: 0, style: theme, showMode: 'shown' }]
  const tasks: Record<string, unknown>[] = [taskOn(10, root, 'Root work')]
  modes.forEach((mode, i) => {
    groups.push({ id: groupId(11 + i), name: `Child ${mode}`, parentTaskGroupId: root, siblingIndex: i, style: theme, showMode: mode })
    tasks.push(taskOn(11 + i, groupId(11 + i), `Work ${mode}`))
  })
  groups.push({ id: groupId(20), name: 'Other', siblingIndex: 1, style: theme })
  await openByDrop(page, 'press-a3-989.json', documentWith(groups, tasks))
  const before = await readDocument(page)
  const sourceMode = (name: string): string => String(before.scheduleData.taskGroups.find((g) => g['name'] === name)?.['showMode'] ?? 'automatic')
  await chooseRow(root)
  await page.keyboard.press('Control+c')
  await page.keyboard.press('Escape')
  await settle(page)
  await page.keyboard.press('Control+v')
  await settle(page)
  const after = await readDocument(page)
  const known = new Set(before.scheduleData.taskGroups.map((g) => g['id']))
  const copies = after.scheduleData.taskGroups.filter((g) => !known.has(g['id']))
  const copyRoot = copies.find((g) => g['name'] === 'Source')
  const below = copies.filter((g) => g['parentTaskGroupId'] === copyRoot?.['id'])
  test.info().annotations.push({ type: 'measured', description: `copied ${copies.length} task groups; copy root showMode ${String(copyRoot?.['showMode'] ?? 'automatic')}; below: ${below.map((g) => `${String(g['name'])} ${String(g['showMode'] ?? 'automatic')} (source ${sourceMode(String(g['name']))})`).join(', ')}` })
  expect(copies.length, 'the root and its four children are copied').toBe(5)
  expect(copyRoot?.['showMode'] ?? 'automatic', 'DU-2: the copy root is shown').toBe('shown')
  expect(below.length).toBe(4)
  for (const g of below) expect(String(g['showMode'] ?? 'automatic'), `DU-2: ${String(g['name'])} keeps the source value`).toBe(sourceMode(String(g['name'])))
})

// Spec: FR-085, FR-033
test('DFC-696: a chosen row taken away by undo leaves the row selection, and redo brings it back unchosen', async () => {
  test.setTimeout(120_000)
  const groups = [{ id: groupId(30), name: 'Kept row', siblingIndex: 0, style: theme }]
  await openByDrop(page, 'press-a3-696.json', documentWith(groups, [taskOn(30, groupId(30), 'Kept work')]))
  const known = new Set((await readDocument(page)).scheduleData.taskGroups.map((g) => String(g['id'])))
  await page.mouse.move(VIEWPORT.width / 2, 14)
  await press(page, 'IC-93')
  await page.keyboard.press('Escape')
  await blur()
  await settle(page)
  const added = (await readDocument(page)).scheduleData.taskGroups.find((g) => !known.has(String(g['id'])))
  expect(added, 'premise: IC-93 added a row').toBeDefined()
  const id = String(added!['id'])
  await chooseRow(id)
  const chosenAttr = (): Promise<string | null> => page.evaluate(({ tree, id }) => document.querySelector(`${tree} [data-group-id="${id}"]`)?.getAttribute('data-selected') ?? null, { tree: TREE, id })
  const chosenBefore = await chosenAttr()
  await page.keyboard.press('Control+z')
  await settle(page)
  const goneAfterUndo = (await readDocument(page)).scheduleData.taskGroups.every((g) => String(g['id']) !== id)
  await page.keyboard.press('Control+y')
  await settle(page)
  const back = (await readDocument(page)).scheduleData.taskGroups.some((g) => String(g['id']) === id)
  const chosenAfter = await chosenAttr()
  const selection = await page.evaluate(() => JSON.stringify((window as any).grSchedulerAgentApi.readSelection()))
  test.info().annotations.push({ type: 'measured', description: `added row ${id.slice(-4)} chosen data-selected=${chosenBefore}; after Ctrl+Z gone ${goneAfterUndo}; after Ctrl+Y back ${back}, data-selected=${chosenAfter}; readSelection ${selection}` })
  expect(chosenBefore, 'premise: the added row is chosen').toBe('true')
  expect(goneAfterUndo, 'premise: undo took the row away').toBe(true)
  expect(back, 'premise: redo brought the row back').toBe(true)
  expect(chosenAfter, 'FR-085: the row that came back is not chosen').not.toBe('true')
  expect(selection.includes(id), 'the selection does not name the row').toBe(false)
})

// Spec: FR-100, T-290
test('DFC-780: after saving, renaming a task marks the document unsaved, undo back to the saved document lowers the mark, and redo raises it again', async () => {
  test.setTimeout(120_000)
  await press(page, 'IC-98')
  if ((await page.locator('[data-role="Confirmation Message"]').count()) > 0) await answerConfirmation(page, 'proceed')
  const group = String((await readDocument(page)).scheduleData.taskGroups[0]?.['id'] ?? '')
  const made = await page.evaluate((group) => {
    const api = (window as any).grSchedulerAgentApi
    const one = api.applyCommands({ expectedStamp: api.readStamp(), commands: [{ type: 'editDocumentSettings', set: { dayWidthPx: 30, scrollPosition: { type: 'fixed', leftEdgeDay: '2026-11-30', leftEdgeDayOffsetPercent: 0, topEdgeTaskGroupId: group, topEdgeTaskGroupOffsetPercent: 0 } } }] })
    if (!one.isAccepted) return one
    return api.applyCommands({ expectedStamp: api.readStamp(), commands: [{ type: 'createTask', taskShape: 'rectangle', start: '2026-12-07T08:00:00', finish: '2026-12-18T17:00:00', taskGroupId: group }] })
  }, group)
  expect(made.isAccepted, `premise: a task is made (${JSON.stringify(made.refusal ?? null)})`).toBe(true)
  const uid = made.createdUids[0] as number
  await page.evaluate((uid) => (window as any).grSchedulerAgentApi.focusTask(uid), uid)
  await settle(page)
  const savedBefore = await page.evaluate(() => ((window as any).__grsSaved as unknown[]).length)
  await page.keyboard.press('Control+s')
  await expect.poll(() => page.evaluate(() => ((window as any).__grsSaved as unknown[]).length)).toBe(savedBefore + 1)
  await settle(page)
  const afterSave = await wouldWarn()
  const plan = await figureBox(page, `task-${uid}-plan`)
  expect(plan, 'premise: the task is drawn').not.toBeNull()
  await page.mouse.click(plan!.x + plan!.w * 0.7, plan!.y + plan!.h / 2)
  await settle(page)
  const field = page.locator('[data-role="Properties Panel"] textarea[data-field-row="PR-1"]')
  await field.click()
  await page.keyboard.press('Control+a')
  await page.keyboard.type('Renamed')
  await page.keyboard.press('Enter')
  await blur()
  await settle(page)
  const name = (await readDocument(page)).scheduleData.tasks.find((t) => t['uid'] === uid)?.['name']
  const afterRename = await wouldWarn()
  await page.keyboard.press('Control+z')
  await settle(page)
  const nameAfterUndo = (await readDocument(page)).scheduleData.tasks.find((t) => t['uid'] === uid)?.['name']
  const afterUndo = await wouldWarn()
  await page.keyboard.press('Control+y')
  await settle(page)
  const afterRedo = await wouldWarn()
  test.info().annotations.push({ type: 'measured', description: `unsaved (beforeunload asks) after Ctrl+S ${afterSave}; renamed to ${String(name)}: ${afterRename}; Ctrl+Z (name ${String(nameAfterUndo)}): ${afterUndo}; Ctrl+Y: ${afterRedo}` })
  expect(afterSave, 'premise: nothing is unsaved after saving').toBe(false)
  expect(name, 'premise: the task was renamed').toBe('Renamed')
  expect(afterRename, 'premise: the rename is an unsaved edit').toBe(true)
  expect(afterUndo, 'FR-100: back to the saved document, nothing is unsaved').toBe(false)
  expect(afterRedo, 'redo makes the edit unsaved again').toBe(true)
})
