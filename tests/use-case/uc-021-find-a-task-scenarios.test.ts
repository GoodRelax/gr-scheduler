// File: uc-021-find-a-task-scenarios.test: Use-case scenarios of UC-021 (find a task), table T-334 row VT-1, on the built dist/index.html.
import { expect, test, type Page } from '@playwright/test'
import { keyOf } from '../system/cr-570-tree-state-stage'
import { VIEWPORT, enableAgentApi, figureBox, launch, openByDrop, readDocument, settle, type Box } from './uc-harness'
import { NAME, roleOf, scenarioDocument } from './uc-scenario-document'

test.use({ viewport: VIEWPORT, locale: 'en-US' })

const BASIC = 1
const INTEGRATION = 2
// Why: the first two characters of the task name SCN-87 types, written as escapes to keep the file ASCII.
const WORD = '\u7d50\u5408'

// Spec: U-64, SV-2, SK-24
const SEARCH_WINDOW = roleOf('U-64')
const SEARCH_WORD = SEARCH_WINDOW + ' [data-field-row="SV-2"]'
const OPEN_SEARCH = keyOf('SK-24')
const APP_HEADER = roleOf('U-31')

// Spec: SQ-1, SJ-1
// Why: the jump entrance of the task table is the SQ-1 cell of the row that names the task (SJ-1).
const jumpCellOf = (page: Page, uid: number): Promise<{ x: number; y: number } | null> =>
  page.evaluate(
    (asked: { panel: string; uid: string }) => {
      const panel = document.querySelector(asked.panel)
      const heads = Array.from(panel?.querySelectorAll('thead th') ?? [])
      const index = heads.findIndex((one) => one.getAttribute('data-column') === 'SQ-1')
      const row = Array.from(panel?.querySelectorAll('tbody tr') ?? []).find((one) => one.querySelector('[data-search-task]')?.getAttribute('data-search-task') === asked.uid)
      const lines = row === undefined ? [] : Array.from(panel?.querySelectorAll(`tbody tr[data-row-at="${row.getAttribute('data-row-at') ?? ''}"]`) ?? [])
      const cell = lines.flatMap((one) => Array.from(one.children))[index]
      if (index < 0 || cell === undefined) return null
      const box = cell.getBoundingClientRect()
      return { x: box.x + Math.min(box.width / 2, 40), y: box.y + box.height / 2 }
    },
    { panel: SEARCH_WINDOW, uid: String(uid) },
  )

const listedTaskUids = (page: Page): Promise<number[]> =>
  page.evaluate(
    (panel: string) =>
      Array.from(document.querySelectorAll(`${panel} tbody tr [data-search-task]`)).map((one) => Number(one.getAttribute('data-search-task'))),
    SEARCH_WINDOW,
  )

// Spec: U-32
// Why: the Schedule Canvas is the screen below the App Header (U-32), not the box of an element.
const canvasRange = async (page: Page): Promise<Box> => {
  const header = await page.locator(APP_HEADER).first().boundingBox()
  if (header === null) throw new Error('the App Header is not on the screen')
  const bottom = header.y + header.height
  return { x: 0, y: bottom, w: VIEWPORT.width, h: VIEWPORT.height - bottom }
}

const isInside = (shape: Box | null, range: Box): boolean =>
  shape !== null && shape.x < range.x + range.w && shape.x + shape.w > range.x && shape.y < range.y + range.h && shape.y + shape.h > range.y

// Spec: SCN-87, FR-151, SJ-1, SJ-5, SV-2, SV-5
test('SCN-87 UC-021 the author types a word, sees the task listed in the Search Window, and its place is brought to the Schedule Canvas @UC-021.OK', async ({ page }) => {
  await launch(page)
  await enableAgentApi(page)
  await openByDrop(
    page,
    'scenario.json',
    scenarioDocument({
      groups: [NAME.design, NAME.test],
      leftEdgeDay: '2026-12-28',
      dayWidthPx: 40,
      tasks: [
        { uid: BASIC, name: NAME.basicDesign, group: NAME.design, start: '2027-01-04', finish: '2027-01-08' },
        { uid: INTEGRATION, name: NAME.integrationTest, group: NAME.test, start: '2027-09-06', finish: '2027-09-10' },
      ],
    }),
  )
  expect((await readDocument(page)).scheduleData.tasks.map((task) => task.name)).toContain(NAME.integrationTest)
  expect(isInside(await figureBox(page, 'task-' + INTEGRATION + '-plan'), await canvasRange(page)), 'premise: the task is outside the screen').toBe(false)

  await test.step('SCN-87: the author opens the Search Window (SK-24) and types the word, and the table lists the task', async () => {
    await page.keyboard.press(OPEN_SEARCH)
    await settle(page)
    await expect(page.locator(SEARCH_WORD)).toBeFocused()
    await page.keyboard.type(WORD)
    await settle(page)
    await expect.poll(() => listedTaskUids(page)).toContain(INTEGRATION)
    expect(await listedTaskUids(page), 'a task without the word is not listed').not.toContain(BASIC)
  })

  await test.step('SCN-87: the author picks the row of the task, and GRS brings its place onto the Schedule Canvas', async () => {
    const at = await jumpCellOf(page, INTEGRATION)
    expect(at, 'the row of the task has its SQ-1 cell').not.toBeNull()
    await page.mouse.move(at!.x, at!.y)
    await page.mouse.down()
    await page.mouse.up()
    await settle(page)
    await expect.poll(async () => isInside(await figureBox(page, 'task-' + INTEGRATION + '-plan'), await canvasRange(page))).toBe(true)
  })
})
