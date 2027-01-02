// File: uc-002-build-task-groups-as-a-hierarchy.test: Use-case test for UC-002 (build task groups as a hierarchy), table T-334 row VT-1.
import { expect, test, type Page } from '@playwright/test'
import { VIEWPORT, enableAgentApi, icon, launch, openByDrop, press, pressRowControl, readDocument, readSample, revealTaskGroup, taskGroupSelector, savedFiles, settle } from './uc-harness'

// Spec: UC-002
test.use({ viewport: VIEWPORT })

const ERP = 'sample-large-erp-program.ja.xml'
const PROGRAM_MANAGEMENT = '00000000-0000-4000-8000-000000000001'
const PROGRAM_PLANNING = '00000000-0000-4000-8000-000000000010'
const TECHNICAL_BASE = '00000000-0000-4000-8000-00000000001c'

const drawnRowIds = (page: Page): Promise<string[]> =>
  page.evaluate(() => [...document.querySelectorAll('[data-role="Task Group Title Tree"] [data-group-id]')].map((r) => r.getAttribute('data-group-id') ?? ''))

const grabTaskGroupRight = async (page: Page, taskGroupId: string, dx: number): Promise<void> => {
  const grip = (await page.locator(taskGroupSelector(taskGroupId) + ' [data-task-group-grab]').boundingBox())!
  const x = grip.x + grip.width / 2
  const y = grip.y + grip.height / 2
  await page.mouse.move(x, y)
  await page.mouse.down()
  for (let i = 1; i <= 10; i++) await page.mouse.move(x + (dx * i) / 10, y)
  await page.mouse.up()
  await settle(page)
}

// Spec: SCN-6, UC-002, FR-085, FR-042, FR-005, HM-1, HM-2, T-015, HR-4, HR-6, HF-15
test('SCN-6 UC-002 build task groups as a hierarchy (FR-085, FR-042, FR-005 HM-1 HM-2, T-015 HR-4 HR-6, HF-15) @UC-002.OK', async ({ page }) => {
  test.setTimeout(120000)
  await launch(page)
  await enableAgentApi(page)
  await openByDrop(page, ERP, readSample(ERP))

  let madeId = ''
  await test.step('SCN-6 UC-002.OK: make a TaskGroup, name it, set its color and height (FR-085, HF-17, FR-042)', async () => {
    const before = (await readDocument(page)).scheduleData.taskGroups.map((g) => g.id)
    await press(page, 'IC-93')
    const made = (await readDocument(page)).scheduleData.taskGroups.find((g) => !before.includes(g.id))!
    madeId = made.id
    expect(made.parentTaskGroupId).toBeUndefined()
    await expect(page.locator('[data-role="Properties Panel"] textarea[data-field-row="AT-53"]')).toBeFocused()
    await page.keyboard.type('Review board')
    await page.keyboard.press('Enter')
    await settle(page)
    await page.click('[data-role="Properties Panel"] [data-color-choice="green"]')
    await settle(page)
    // Why: T-338 MH-2 (CR-689): the value input opens only once its check is ticked, which writes the band now.
    await expect(page.locator('[data-role="Properties Panel"] input[data-field-row="PR-20"]')).toBeDisabled()
    await page.check('[data-role="Properties Panel"] input[type="checkbox"][data-field-row="MH-2"]')
    await settle(page)
    expect((await readDocument(page)).scheduleData.taskGroups.find((g) => g.id === madeId)!.minHeightPx).toBeDefined()
    await page.fill('[data-role="Properties Panel"] input[data-field-row="PR-20"]', '60')
    await page.keyboard.press('Enter')
    await settle(page)
    const named = (await readDocument(page)).scheduleData.taskGroups.find((g) => g.id === madeId)!
    expect(named.name).toBe('Review board')
    expect(named.style?.color).toEqual({ type: 'palette', name: 'green' })
    expect(named.minHeightPx).toBe(60)
    await expect(page.locator(taskGroupSelector(madeId) + ' > span')).toHaveText('Review board')
  })

  await test.step('SCN-6 UC-002.OK: move a TaskGroup under another TaskGroup by its grab band (HF-15, GR-20)', async () => {
    await press(page, 'IC-10')
    await grabTaskGroupRight(page, TECHNICAL_BASE, 25)
  })

  await test.step('SCN-6 UC-002.OK: the hierarchy is rebuilt and reaches the WBS, keeping the UID (FR-005 HM-1, HM-2)', async () => {
    const doc = await readDocument(page)
    const moved = doc.scheduleData.taskGroups.find((g) => g.id === TECHNICAL_BASE)!
    const parent = doc.scheduleData.taskGroups.find((g) => g.id === PROGRAM_PLANNING)!
    expect(moved.parentTaskGroupId).toBe(PROGRAM_PLANNING)
    const task = doc.scheduleData.tasks.find((t) => t.uid === moved.representativeTaskUid)
    expect(task).toBeDefined()
    expect.soft(task!.parentTaskUid).toBe(parent.representativeTaskUid)
  })

  await test.step('SCN-6 UC-002.OK: fold one level of the tree and hide a task group (IC-58, IC-77, IC-59)', async () => {
    await pressRowControl(page, madeId, 'IC-59')
    await pressRowControl(page, PROGRAM_MANAGEMENT, 'IC-58')
    const children = (await readDocument(page)).scheduleData.taskGroups.filter((g) => g.parentTaskGroupId === PROGRAM_MANAGEMENT).map((g) => g.id)
    expect(children.length).toBeGreaterThan(0)
    expect(await drawnRowIds(page)).toEqual(expect.arrayContaining(children))
    await pressRowControl(page, PROGRAM_MANAGEMENT, 'IC-77')
  })

  // Spec: SCN-89, HR-6, HF-13, HF-2
  await test.step('SCN-6 SCN-89 UC-002.OK UC-024.OK: task groups under the fold are not drawn and a hidden task group can be brought back (HR-4, HR-1a, HR-6, HF-16)', async () => {
    const doc = await readDocument(page)
    // Why: beta keeps the fold on the folded children, not on the parent (JDG-3663: alpha collapsed -> each child hiddenUntilZoomIn).
    expect(doc.scheduleData.taskGroups.filter((g) => g.parentTaskGroupId === PROGRAM_MANAGEMENT).map((g) => g.showMode)).toEqual(
      doc.scheduleData.taskGroups.filter((g) => g.parentTaskGroupId === PROGRAM_MANAGEMENT).map(() => 'hiddenUntilZoomIn'),
    )
    const children = doc.scheduleData.taskGroups.filter((g) => g.parentTaskGroupId === PROGRAM_MANAGEMENT).map((g) => g.id)
    const drawn = await drawnRowIds(page)
    expect(drawn).toContain(PROGRAM_MANAGEMENT)
    for (const child of children) expect(drawn).not.toContain(child)
    // Why: HR-6 brings a task group back by its parent's Expand One Level Button (HF-13, IC-90) or Expand Below Button
    // (HF-2, IC-58), and sets up no surface of its own; on the folded parent both stand and are not faint (FR-029).
    const folded = page.locator(taskGroupSelector(PROGRAM_MANAGEMENT))
    await folded.locator(':scope > span').first().hover()
    for (const entrance of ['IC-90', 'IC-58']) {
      const entry = folded.locator(icon(entrance))
      await expect(entry, `HR-6: the folded parent draws ${entrance}`).toHaveCount(1)
      expect(await entry.getAttribute('aria-disabled'), `FR-029: ${entrance} on the folded parent is not faint`).not.toBe('true')
      expect(await entry.getAttribute('data-enabled'), `FR-029: ${entrance} on the folded parent is not faint`).not.toBe('false')
    }
    await pressRowControl(page, PROGRAM_MANAGEMENT, 'IC-90')
    expect(await drawnRowIds(page), 'HR-6 HF-13: one level back brings the children back').toEqual(expect.arrayContaining(children))
    await pressRowControl(page, PROGRAM_MANAGEMENT, 'IC-77')
    const refolded = await drawnRowIds(page)
    for (const child of children) expect(refolded, 'premise: folded again for the save below').not.toContain(child)
    expect(doc.scheduleData.taskGroups.find((g) => g.id === madeId)!.showMode).toBe('hidden')
    expect(drawn).not.toContain(madeId)
    await press(page, 'IC-92')
    expect((await readDocument(page)).scheduleData.taskGroups.find((g) => g.id === madeId)!.showMode).not.toBe('hidden')
    await revealTaskGroup(page, madeId)
    await expect(page.locator(taskGroupSelector(madeId))).toHaveCount(1)
  })

  await test.step('SCN-6 UC-002.OK kept over a save: the fold survives saving and reopening (FR-024, IO-2)', async () => {
    await press(page, 'IC-2')
    await page.click('[data-role="Save As Dialog"] [data-format="IO-2"]')
    await expect.poll(async () => (await savedFiles(page)).length).toBe(1)
    const saved = (await savedFiles(page))[0]!
    await openByDrop(page, saved.name, saved.text)
    const doc = await readDocument(page)
    // Why: beta keeps the fold on the folded children, not on the parent (JDG-3663: alpha collapsed -> each child hiddenUntilZoomIn).
    expect(doc.scheduleData.taskGroups.filter((g) => g.parentTaskGroupId === PROGRAM_MANAGEMENT).map((g) => g.showMode)).toEqual(
      doc.scheduleData.taskGroups.filter((g) => g.parentTaskGroupId === PROGRAM_MANAGEMENT).map(() => 'hiddenUntilZoomIn'),
    )
    const drawn = await drawnRowIds(page)
    for (const child of doc.scheduleData.taskGroups.filter((g) => g.parentTaskGroupId === PROGRAM_MANAGEMENT)) expect(drawn).not.toContain(child.id)
    expect(doc.scheduleData.taskGroups.find((g) => g.id === TECHNICAL_BASE)!.parentTaskGroupId).toBe(PROGRAM_PLANNING)
  })
})
