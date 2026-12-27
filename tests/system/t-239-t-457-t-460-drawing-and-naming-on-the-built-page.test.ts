// File: t-239-t-457-t-460-drawing-and-naming-on-the-built-page.test: DFC-3703 spec-only cases on the built page: FR-001 T-239 IMPS-1887, FR-083 T-453 IMPS-1889, FR-091 T-457, FR-085 T-460.
import { expect, test, type Page } from '@playwright/test'
import {
  VIEWPORT,
  answerConfirmation,
  drag,
  enableAgentApi,
  icon,
  launch,
  openByDrop,
  press,
  readDocument,
  readSample,
  settle,
} from '../use-case/uc-harness'

test.use({ viewport: VIEWPORT, locale: 'en-US' })

const TASK_GROUP_Y = 83
const NAME_FIELD = '[data-role="Properties Panel"] textarea[data-field-row="PR-1"]'
const SAMPLE = 'sample-small-website-renewal.en.xml'

const focusedField = (page: Page) =>
  page.evaluate(() => {
    const field = document.activeElement as HTMLInputElement | HTMLTextAreaElement | null
    const inPanel = field?.closest('[data-role="Properties Panel"]') !== null && field?.closest('[data-role="Properties Panel"]') !== undefined
    return field === null || !('value' in field)
      ? null
      : { inPanel, value: field.value, from: field.selectionStart, to: field.selectionEnd, row: field.getAttribute('data-field-row') }
  })

const drawOne = async (page: Page): Promise<number> => {
  await launch(page)
  await enableAgentApi(page)
  await press(page, 'IC-106')
  await answerConfirmation(page, 'proceed')
  await press(page, 'IC-23')
  await drag(page, { x: 700, y: TASK_GROUP_Y }, { x: 900, y: TASK_GROUP_Y })
  const tasks = (await readDocument(page)).scheduleData.tasks
  expect(tasks, 'premise: the drag made one task').toHaveLength(1)
  return tasks[0]!.uid as number
}

// Spec: IMPS-1887
test('IMPS-1887: Delete right after drawing edits the name field; after Esc leaves the field, Delete removes the task', async ({ page }) => {
  await drawOne(page)
  await expect(page.locator(NAME_FIELD), 'premise: the name field holds the focus').toBeFocused()
  await page.keyboard.type('Alpha')
  await page.keyboard.press('Home')
  await page.keyboard.press('Delete')
  await settle(page)
  await expect(page.locator(NAME_FIELD)).toHaveValue('lpha')
  expect((await readDocument(page)).scheduleData.tasks, 'Delete in the field removes no task').toHaveLength(1)
  await page.keyboard.press('Escape')
  await settle(page)
  await expect(page.locator(NAME_FIELD)).not.toBeFocused()
  await page.keyboard.press('Delete')
  await settle(page)
  expect((await readDocument(page)).scheduleData.tasks ?? [], 'Delete after Esc removes the drawn task').toHaveLength(0)
})

// Spec: IMPS-1914
test('IMPS-1914: the task name is entered on the FR-085 road -- the Properties Panel name field, focused, its text all chosen', async ({ page }) => {
  const uid = await drawOne(page)
  const drawn = await focusedField(page)
  expect(drawn?.inPanel, 'right after drawing, the focus is in the Properties Panel').toBe(true)
  expect(drawn?.row).toBe('PR-1')
  await page.keyboard.type('Alpha')
  await page.keyboard.press('Enter')
  await settle(page)
  await page.locator('[data-figure="task-' + uid + '-label"]').dblclick()
  await settle(page)
  const again = await focusedField(page)
  expect(again).toMatchObject({ inPanel: true, row: 'PR-1', value: 'Alpha', from: 0, to: 'Alpha'.length })
})

// Spec: IMPS-1889
test('IMPS-1889: pressing the armed entrance again with a task chosen gives it the pressed shape and puts the arm down', async ({ page }) => {
  const uid = await drawOne(page)
  await page.keyboard.type('Alpha')
  await page.keyboard.press('Enter')
  await settle(page)
  await press(page, 'IC-24')
  await expect(page.locator(icon('IC-24')), 'premise: the chevron is armed').toHaveAttribute('data-armed', 'true')
  const plan = await page.locator('[data-figure="task-' + uid + '-plan"]').boundingBox()
  if (plan === null) throw new Error('premise: the plan is drawn')
  await page.mouse.click(plan.x + plan.width * 0.8, plan.y + plan.height / 2)
  await settle(page)
  expect((await readDocument(page)).scheduleData.tasks[0]?.grs.style.taskShape, 'premise: a click chooses, it does not change the shape').toBe('rectangle')
  await press(page, 'IC-24')
  expect((await readDocument(page)).scheduleData.tasks[0]?.grs.style.taskShape).toBe('chevron')
  await expect(page.locator(icon('IC-24')), 'SP-4: the arm is down').not.toHaveAttribute('data-armed', 'true')
})

test.describe('T-460 -- the task groups in the Task Group Panel', () => {
  const rows = '[data-group-id]'

  const opened = async (page: Page): Promise<readonly string[]> => {
    await launch(page)
    await openByDrop(page, SAMPLE, readSample(SAMPLE))
    const ids = await page.locator(rows).evaluateAll((all) => all.map((one) => one.getAttribute('data-group-id') ?? ''))
    expect(ids.length, 'premise: the sample shows two task groups or more').toBeGreaterThan(1)
    return ids
  }
  const nameOf = (page: Page, id: string) => page.locator('[data-group-id="' + id + '"] > span').first()
  const selectedOf = (page: Page) =>
    page.locator(rows + '[data-selected="true"]').evaluateAll((all) => all.map((one) => one.getAttribute('data-group-id')))

  // Spec: IMPS-1956
  test('IMPS-1956: two task groups can be chosen at once', async ({ page }) => {
    const [first, second] = await opened(page)
    await nameOf(page, first!).click()
    await settle(page)
    expect(await selectedOf(page), 'premise: one click chooses one').toEqual([first])
    // Why: T-460 leaves the gesture that adds one open; SL-4 adds with Shift, so Shift is tried first, Ctrl next.
    await nameOf(page, second!).click({ modifiers: ['Shift'] })
    await settle(page)
    if ((await selectedOf(page)).length < 2) {
      await nameOf(page, second!).click({ modifiers: ['Control'] })
      await settle(page)
    }
    expect([...(await selectedOf(page))].sort()).toEqual([first, second].sort())
  })

  // Spec: IMPS-1961
  test('IMPS-1961: a double click on a task group name focuses its name field with every letter chosen', async ({ page }) => {
    const [first] = await opened(page)
    const name = ((await nameOf(page, first!).textContent()) ?? '').trim()
    expect(name.length, 'premise: the task group has a name').toBeGreaterThan(0)
    await nameOf(page, first!).dblclick()
    await settle(page)
    const field = await focusedField(page)
    expect(field?.inPanel).toBe(true)
    expect(field?.from).toBe(0)
    expect(field?.to).toBe(field?.value.length)
    expect(name.endsWith('…') ? field!.value.startsWith(name.slice(0, -1)) : field!.value === name, 'the field holds the name').toBe(true)
  })

  // Spec: IMPS-1965
  test('IMPS-1965: the grab strip never lies over the task group name', async ({ page }) => {
    const ids = await opened(page)
    for (const id of ids) {
      const grab = await page.locator('[data-group-id="' + id + '"] [data-task-group-grab]').boundingBox()
      const name = await nameOf(page, id).boundingBox()
      if (grab === null || name === null) throw new Error(`premise: task group ${id} draws its grab strip and its name`)
      expect(grab.x + grab.width, `task group ${id}`).toBeLessThanOrEqual(name.x + 0.5)
    }
  })

  // Spec: IMPS-1966
  test('IMPS-1966: the pointer over a task group, which draws its buttons, leaves the name its room and its cut', async ({ page }) => {
    const [first] = await opened(page)
    await page.mouse.move(VIEWPORT.width - 10, VIEWPORT.height - 10)
    await settle(page)
    const away = { box: await nameOf(page, first!).boundingBox(), text: await nameOf(page, first!).textContent() }
    const row = await page.locator('[data-group-id="' + first + '"]').boundingBox()
    if (row === null) throw new Error('premise: the row is drawn')
    await page.mouse.move(row.x + row.width / 2, row.y + row.height / 2)
    await settle(page)
    expect({ box: await nameOf(page, first!).boundingBox(), text: await nameOf(page, first!).textContent() }).toEqual(away)
  })
})
