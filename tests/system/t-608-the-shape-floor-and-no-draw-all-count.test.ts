// File: t-608-the-shape-floor-and-no-draw-all-count.test: Spec-only cases of table T-608 on the shipped build: a task shape is never narrower than the S-49 floor, and no count draws all.

import { expect, test, type Page } from '@playwright/test'

import { applied, middle, opened } from './manual-scenarios-stage'
import { drag, figureBox, openByDrop, readDocument, settle, VIEWPORT } from '../use-case/uc-harness'
import { groupIdFor, scenarioDocument, settingDefault } from '../use-case/uc-scenario-document'

// Spec: S-49, S-236
const FLOOR_PX = Number(settingDefault('T-201', 'S-49')) * 0.625

// Why: no actual bar and no dummy, so a press on the plan reaches the plan itself.
const SHAPES = scenarioDocument({
  groups: ['Lane'],
  leftEdgeDay: '2026-11-30',
  dayWidthPx: 1,
  canvas: { isActualBarVisible: false, isProgressStatusMarkVisible: false },
  tasks: [
    { uid: 1, name: 'A', group: 'Lane', start: '2026-12-01', finish: '2026-12-01' },
    { uid: 2, name: 'B', group: 'Lane', start: '2026-12-07', finish: '2026-12-09' },
    { uid: 3, name: 'C', group: 'Lane', start: '2026-12-14', finish: '2027-01-12' },
  ],
})

const widthOf = async (page: Page, uid: number): Promise<number> => (await figureBox(page, `task-${uid}-plan`))?.w ?? NaN

test.describe('T-608 -- drawing a task shape and the task groups by the zoom on the shipped build', () => {
  test.setTimeout(120_000)

  // Spec: IMPS-772
  test('IMPS-772: the drawn width is max(calendar days x px per day, S-49 x the draw ratio)', async ({ page }) => {
    await page.setViewportSize(VIEWPORT)
    await opened(page)
    await openByDrop(page, 'floor.json', SHAPES)
    expect(FLOOR_PX, 'premise: S-49 at display scale 1 is 4 px').toBeCloseTo(4, 5)
    expect(await widthOf(page, 1), 'one day at 1 px per day takes the floor').toBeCloseTo(FLOOR_PX, 0)
    expect(await widthOf(page, 2), 'three days at 1 px per day take the floor').toBeCloseTo(FLOOR_PX, 0)
    expect(await widthOf(page, 3), 'thirty days at 1 px per day are 30 px').toBeCloseTo(30, 0)
    await applied(page, [{ type: 'editDocumentSettings', set: { dayWidthPx: 20 } }], 'the day is 20 px wide')
    expect(await widthOf(page, 1), 'one day at 20 px per day is 20 px').toBeCloseTo(20, 0)
    expect(await widthOf(page, 2), 'three days at 20 px per day are 60 px').toBeCloseTo(60, 0)
  })

  // Spec: IMPS-772
  test('IMPS-772: the floor-wide shape is grabbed by its body (GA-9), so a pull moves both plan ends alike', async ({ page }) => {
    await page.setViewportSize(VIEWPORT)
    await opened(page)
    await openByDrop(page, 'floor.json', SHAPES)
    await applied(page, [{ type: 'editDocumentSettings', set: { dayWidthPx: 2 } }], 'the day is 2 px wide')
    const box = (await figureBox(page, 'task-1-plan'))!
    expect(box.w, 'premise: the one-day shape is drawn at the floor, wider than its 2 px day').toBeCloseTo(FLOOR_PX, 0)
    const from = middle(box)
    await drag(page, from, { x: from.x + 40, y: from.y }, [], 10)
    await settle(page)
    const task = (await readDocument(page)).scheduleData.tasks.find((one) => one['uid'] === 1)!
    const moved = (Date.parse(task['start']) - Date.parse('2026-12-01T08:00:00')) / 86_400_000
    const span = (Date.parse(task['finish']) - Date.parse(task['start'])) / 3_600_000
    expect(moved, `the plan moved to the right: ${JSON.stringify({ start: task['start'], finish: task['finish'], actualStart: task['actualStart'] })}`).toBeGreaterThan(0)
    expect(span, 'the plan kept its 08:00 to 17:00 length').toBe(9)
  })

  // Spec: IMPS-775
  test('IMPS-775: with only two task groups the automatic depth still leaves the depth-2 group undrawn', async ({ page }) => {
    await page.setViewportSize(VIEWPORT)
    await opened(page)
    const document = scenarioDocument({
      groups: ['Design', 'Basic design'],
      leftEdgeDay: '2026-11-30',
      dayWidthPx: 40,
      tasks: [
        { uid: 1, name: 'A', group: 'Design', start: '2026-12-01', finish: '2026-12-04' },
        { uid: 2, name: 'B', group: 'Basic design', start: '2026-12-07', finish: '2026-12-09' },
      ],
      extra: (scheduleData) => {
        ;(scheduleData['taskGroups'] as Array<Record<string, unknown>>)[1]!['parentTaskGroupId'] = groupIdFor(0)
      },
    })
    // Why: Agent API 2.0.0 writes no automaticallyShownDepth (CM-120 is agent: false), so each depth comes in with the opened file.
    const atDepth = (automaticallyShownDepth: number): string => {
      const held = JSON.parse(document) as { documentSettings: Record<string, unknown> }
      held.documentSettings['verticalZoom'] = { ratio: 1, automaticallyShownDepth }
      return JSON.stringify(held)
    }
    const child = `task-group-${groupIdFor(1)}-band`
    await openByDrop(page, 'two-groups-depth-2.json', atDepth(2))
    expect((await readDocument(page)).documentSettings['verticalZoom'], 'premise: the file zoom is kept').toEqual({ ratio: 1, automaticallyShownDepth: 2 })
    expect(await figureBox(page, child), 'premise: at depth 2 the child group is drawn').not.toBeNull()
    await openByDrop(page, 'two-groups-depth-1.json', atDepth(1))
    expect((await readDocument(page)).documentSettings['verticalZoom'], 'premise: the file zoom is kept').toEqual({ ratio: 1, automaticallyShownDepth: 1 })
    expect(await figureBox(page, child)).toBeNull()
  })
})
