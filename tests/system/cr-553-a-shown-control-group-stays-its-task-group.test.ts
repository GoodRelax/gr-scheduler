// File: cr-553-a-shown-control-group-stays-its-task-group.test: CR-553 in the running app: a shown control group stays its task group's (HF-6, JDG-394), and the last task group keeps room for it (LF-16).

import { expect, test, type Browser, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { specTable } from '../contract/spec-table'
import { validateDocument } from '../fixtures/grs-document'
import { grsJsonFileOf, heldDocumentOf } from '../fixtures/grs-json-file-document'
import { CLEARING_UP_MS, launchReferenceBrowser, nextPaint, readSettledDrawnSvg, screenOf } from './live-app'
import { shortIdOf, taskGroupIdOf } from './cr-570-tree-state-stage'
import { rowOf } from './sws-case'

const BASE_SCREEN = screenOf(rowOf(specTable('T-025'), 'MC-6'))

// Spec: DR-4, S-540
const TEMPLATE = heldDocumentOf(JSON.parse(
  readFileSync(join(process.cwd(), 'src', 'framework', 'single-html-shell', 'startup-template.json'), 'utf8'),
)) as { $schema: string }

// Spec: T-109, HF-13
const OPEN_ONE_TIER = ((): string => {
  const found = specTable('T-109').rows.filter((row) => row.cells.some((cell) => /HF-13(?![0-9])/.test(cell)))
  if (found.length !== 1) throw new Error(`table T-109 has ${found.length} entrances governed by HF-13`)
  return found[0]?.id ?? ''
})()

// Spec: FR-065, T-109
const AGENT_API_ENTRANCE = ((): string => {
  const found = specTable('T-109').rows.filter((row) => row.cells.some((cell) => /FR-065(?![0-9])/.test(cell)))
  if (found.length !== 1) throw new Error(`table T-109 has ${found.length} entrances governed by FR-065`)
  return found[0]?.id ?? ''
})()

const HF_6_NOT_THE_LOWER_TASK_GROUP =
  '群が下のタスクグループに重なっているとき、`GRS` は、群の上にあるポインターを、下のタスクグループ名に乗っていると数えないこと'

const ROW = '[data-depth]'
const GRID = '[data-row-folding-grid]'
const SCROLLBARS = '[data-role="Scrollbars"]'
const CANVAS = '[data-role="Schedule Canvas"]'

let browser: Browser | null = null

test.beforeAll(async () => {
  browser = await launchReferenceBrowser()
})

test.afterAll(async () => {
  test.setTimeout(CLEARING_UP_MS)
  await browser?.close()
})

/** @purity semi-pure-mutable */
function openedBrowser(): Browser {
  if (browser === null) throw new Error('the reference browser was not opened')
  return browser
}

/** @purity non-pure */
async function pressAt(page: Page, at: { x: number; y: number }): Promise<void> {
  await page.mouse.move(at.x, at.y)
  await page.mouse.down()
  await page.mouse.up()
}

// Spec: FR-067, FR-065, T-107
// Why: the document is built from the one the app opens with, so every column keeps the shape the
// schema holds; it reaches the page through the embedded-document route of FR-067, not AM-8 (FR-022 waits).
/** @purity non-pure */
async function documentWithTaskGroups(baseURL: string, roots: number, offset: number): Promise<string> {
  const context = await openedBrowser().newContext({ baseURL, viewport: BASE_SCREEN })
  try {
    const page = await context.newPage()
    await page.goto('/')
    await readSettledDrawnSvg(page)
    const at = await page.evaluate((wanted: string) => {
      const box = document.querySelector(`[data-icon="${wanted}"]`)?.getBoundingClientRect()
      return box === undefined ? null : { x: box.x + box.width / 2, y: box.y + box.height / 2 }
    }, AGENT_API_ENTRANCE)
    if (at === null) throw new Error(`the entrance ${AGENT_API_ENTRANCE} is not drawn`)
    await pressAt(page, at)
    await page.waitForFunction(() => (window as unknown as { grSchedulerAgentApi?: unknown }).grSchedulerAgentApi !== undefined)
    return await page.evaluate((asked: { count: number; offset: number; schemaAddress: string; ids: readonly { root: string; child: string }[] }) => {
      type Bag = Record<string, unknown>
      const api = (window as unknown as { grSchedulerAgentApi?: { readDocument(includesPassthrough?: boolean): unknown } }).grSchedulerAgentApi
      if (api === undefined) throw new Error('the Agent API did not open')
      const held = api.readDocument(true) as { scheduleData: Bag & { tasks?: Bag[] }; documentSettings: Bag }
      const taskStyle = ((held.scheduleData.tasks ?? [])[0]?.['grs'] as Bag | undefined)?.['style']
      const style = { color: { type: 'theme' } }
      const groups: Bag[] = []
      const tasks: Bag[] = []
      let uid = 1
      for (let index = 0; index < asked.count; index += 1) {
        const ids = asked.ids[index] ?? { root: '', child: '' }
        groups.push({ id: ids.root, name: `Row ${index}`, siblingIndex: index, style })
        groups.push({ id: ids.child, name: `Child ${index}`, parentTaskGroupId: ids.root, siblingIndex: 0, style, showMode: 'hiddenUntilZoomIn' })
        for (const taskGroupId of [ids.root, ids.child]) {
          tasks.push({ uid, name: `T${uid}`, start: '2026-01-05T08:00:00', finish: '2026-01-20T17:00:00', grs: { style: taskStyle, taskGroupId } })
          uid += 1
        }
      }
      const { resources: _r, assignments: _a, highlightBoxes: _h, commentBoxes: _c, baselineTasks: _b, taskGroupTree: _t, passthroughTasks: _pt, passthroughResources: _pr, passthroughAssignments: _pa, ...scheduleData } = held.scheduleData
      const { pinnedTaskGroupIds: _p, taskGroupDisplaySettings: _d, ...documentSettings } = held.documentSettings
      return JSON.stringify({
        '$schema': asked.schemaAddress,
        ...held,
        scheduleData: { ...scheduleData, highestIssuedUid: uid + 1, tasks, taskGroups: groups },
        documentSettings: {
          ...documentSettings,
          displayScaleRatio: 1,
          verticalZoom: { ratio: 1, automaticallyShownDepth: 5 },
          dayWidthPx: 1,
          scrollPosition: { type: 'fixed', leftEdgeDay: '2026-01-01', leftEdgeDayOffsetPercent: 0, topEdgeTaskGroupId: asked.ids[0]?.root ?? '', topEdgeTaskGroupOffsetPercent: asked.offset * 100 },
        },
      })
    }, { count: roots, offset, schemaAddress: TEMPLATE['$schema'], ids: Array.from({ length: roots }, (_, index) => ({ root: taskGroupIdOf(`r${index}`), child: taskGroupIdOf(`r${index}c`) })) })
  } finally {
    await context.close()
  }
}

interface Opened {
  readonly page: Page
  close(): Promise<void>
}

/** @purity non-pure */
async function openWith(
  baseURL: string | undefined,
  roots: number,
  viewport = BASE_SCREEN,
  offset = 0,
): Promise<Opened> {
  if (baseURL === undefined) throw new Error('playwright.config.ts declares no baseURL')
  const built = JSON.stringify(grsJsonFileOf(JSON.parse(await documentWithTaskGroups(baseURL, roots, offset))))
  const checked = validateDocument(JSON.parse(built))
  expect(checked.errors, 'the fixture document is one the schema accepts').toEqual([])
  const context = await openedBrowser().newContext({ baseURL, viewport })
  const page = await context.newPage()
  await page.route('**/*', async (route) => {
    if (route.request().resourceType() !== 'document') return route.continue()
    const response = await route.fetch()
    const html = await response.text()
    const tag = `<script type="application/json" id="embedded-document">${built}</script>`
    return route.fulfill({ response, body: html.replace('</head>', `${tag}</head>`) })
  })
  await page.goto('/')
  await readSettledDrawnSvg(page)
  return {
    page,
    /** @purity non-pure */
    async close(): Promise<void> {
      await context.close()
    },
  }
}

interface Box {
  readonly x: number
  readonly y: number
  readonly width: number
  readonly height: number
}

interface DrawnTaskGroup {
  readonly id: string
  readonly box: Box
  readonly grid: Box | null
  readonly entrance: Box | null
  readonly entranceShown: boolean
}

/** @purity semi-pure-mutable */
async function drawnTaskGroups(page: Page): Promise<DrawnTaskGroup[]> {
  const rows = await page.evaluate(
    (asked: { row: string; grid: string; icon: string }) =>
      Array.from(document.querySelectorAll(asked.row)).map((row) => {
        const boxOf = (element: Element | null | undefined) => {
          if (element === null || element === undefined) return null
          const box = element.getBoundingClientRect()
          return { x: box.x, y: box.y, width: box.width, height: box.height }
        }
        const entrance = row.querySelector(`[data-icon="${asked.icon}"]`)
        return {
          id: row.getAttribute('data-group-id') ?? '',
          box: boxOf(row) ?? { x: 0, y: 0, width: 0, height: 0 },
          grid: boxOf(row.querySelector(asked.grid)),
          entrance: boxOf(entrance),
          entranceShown: entrance !== null && getComputedStyle(entrance).visibility === 'visible',
        }
      }),
    { row: ROW, grid: GRID, icon: OPEN_ONE_TIER },
  )
  return rows.map((row) => ({ ...row, id: shortIdOf(row.id) }))
}

/** @purity semi-pure-mutable */
async function taskGroupById(page: Page, id: string): Promise<DrawnTaskGroup> {
  const found = (await drawnTaskGroups(page)).find((row) => row.id === id)
  if (found === undefined) throw new Error(`task group ${id} is not drawn`)
  return found
}

// Why: the left end of the name, where the page itself says the name is on top: the ground of the
// group runs from the leftmost control to the right edge (HF-6), so it never covers this spot.
/** @purity semi-pure-mutable */
async function nameSpotOf(page: Page, id: string): Promise<{ x: number; y: number }> {
  const spot = await page.evaluate(
    (asked: { id: string; row: string }) => {
      const row = Array.from(document.querySelectorAll(asked.row)).find((one) => one.getAttribute('data-group-id') === asked.id)
      const name = row?.querySelector('span')
      if (name === null || name === undefined) return null
      const box = name.getBoundingClientRect()
      const taskGroupBox = row?.getBoundingClientRect()
      const top = Math.max(box.y, taskGroupBox?.y ?? box.y)
      const bottom = Math.min(box.bottom, taskGroupBox?.bottom ?? box.bottom, window.innerHeight)
      for (let y = top + 1; y < bottom; y += 1) {
        for (let x = Math.ceil(box.x) + 1; x < box.x + 40; x += 2) {
          if (document.elementFromPoint(x, y) === name) return { x, y }
        }
      }
      return null
    },
    { id: taskGroupIdOf(id), row: ROW },
  )
  if (spot === null) throw new Error(`the name of task group ${id} is nowhere on top`)
  return spot
}

/** @purity semi-pure-mutable */
async function ownerAt(page: Page, at: { x: number; y: number }): Promise<string | null> {
  const owner = await page.evaluate(
    (asked: { x: number; y: number; row: string }) =>
      document.elementFromPoint(asked.x, asked.y)?.closest(asked.row)?.getAttribute('data-group-id') ?? null,
    { ...at, row: ROW },
  )
  return owner === null ? null : shortIdOf(owner)
}

test.describe('HF-6 / JDG-394 (MUST): a shown group stays the task group it was drawn for', () => {
  test('the lower rank over the next task group still presses the task group the group was drawn for', async ({ baseURL }) => {
    test.setTimeout(180_000)
    expect(rowOf(specTable('T-051'), 'HF-6').cells.join(' '), 'the clause this case presses').toContain(HF_6_NOT_THE_LOWER_TASK_GROUP)
    const opened = await openWith(baseURL, 30)
    try {
      const { page } = opened
      const first = await taskGroupById(page, 'r0')
      const second = await taskGroupById(page, 'r1')
      expect(second.box.y, 'the premise: r1 is the task group right under r0').toBeCloseTo(first.box.y + first.box.height, 1)

      const name = await nameSpotOf(page, 'r0')
      await page.mouse.move(name.x, name.y)
      await expect
        .poll(async () => (await taskGroupById(page, 'r0')).entranceShown, `HF-6: hovering r0's name draws its group (${OPEN_ONE_TIER})`)
        .toBe(true)
      const shown = await taskGroupById(page, 'r0')
      const entrance = shown.entrance
      const grid = shown.grid
      if (entrance === null || grid === null) throw new Error('r0 draws no lattice')
      expect(grid.height, 'the premise: the lattice (LF-16) is taller than the one-lane band (HF-19)').toBeGreaterThan(first.box.height)
      const taskGroupBottom = first.box.y + first.box.height
      expect(entrance.y + entrance.height, `the premise: ${OPEN_ONE_TIER} in the lower rank reaches over r1`).toBeGreaterThan(taskGroupBottom + 1)

      const middle = { x: entrance.x + entrance.width / 2, y: entrance.y + entrance.height / 2 }
      const overNext = { x: middle.x, y: (taskGroupBottom + entrance.y + entrance.height) / 2 }
      await page.mouse.move(middle.x, middle.y, { steps: 8 })
      await page.mouse.move(overNext.x, overNext.y, { steps: 4 })
      await nextPaint(page)
      expect(overNext.y, 'the premise: the pressed point is inside r1 band').toBeGreaterThan(second.box.y)
      expect(await ownerAt(page, overNext), HF_6_NOT_THE_LOWER_TASK_GROUP).toBe('r0')
      await pressAt(page, overNext)

      await expect
        .poll(async () => (await drawnTaskGroups(page)).map((row) => row.id), 'JDG-394: the press reached r0 and opened its child')
        .toContain('r0c')
      const ids = (await drawnTaskGroups(page)).map((row) => row.id)
      expect(ids, 'and it did not reach r1').not.toContain('r1c')
    } finally {
      await opened.close()
    }
  })

  test('the control: leaving the group onto r1 name hands the group to r1', async ({ baseURL }) => {
    test.setTimeout(180_000)
    const opened = await openWith(baseURL, 30)
    try {
      const { page } = opened
      const nameOfFirst = await nameSpotOf(page, 'r0')
      await page.mouse.move(nameOfFirst.x, nameOfFirst.y)
      await nextPaint(page)
      const nameOfSecond = await nameSpotOf(page, 'r1')
      await page.mouse.move(nameOfSecond.x, nameOfSecond.y, { steps: 6 })
      await expect.poll(async () => (await taskGroupById(page, 'r0')).entranceShown, 'HF-6: r0 group is gone once the pointer left it').toBe(false)
      await expect.poll(async () => (await taskGroupById(page, 'r1')).entranceShown, 'HF-6: the pointer on r1 name draws r1 group').toBe(true)
      const second = await taskGroupById(page, 'r1')
      if (second.entrance === null) throw new Error('r1 draws no entrance')
      await pressAt(page, { x: second.entrance.x + second.entrance.width / 2, y: second.entrance.y + second.entrance.height / 2 })
      await expect.poll(async () => (await drawnTaskGroups(page)).map((row) => row.id)).toContain('r1c')
      const ids = (await drawnTaskGroups(page)).map((row) => row.id)
      expect(ids).not.toContain('r0c')
    } finally {
      await opened.close()
    }
  })
})

interface TaskGroupLanes {
  readonly top: number
  readonly bottom: number
  readonly scrollbarTop: number
}

// Spec: FR-051, GR-21
/** @purity semi-pure-mutable */
async function taskGroupLanesOf(page: Page): Promise<TaskGroupLanes> {
  return page.evaluate((selector: string) => {
    const bars = Array.from(document.querySelectorAll(selector)).map((one) => one.getBoundingClientRect())
    const down = bars.filter((box) => box.height > box.width)
    const across = bars.filter((box) => box.width > box.height)
    if (down.length !== 1 || across.length !== 1) throw new Error(`${down.length} vertical and ${across.length} horizontal Scrollbars`)
    return { top: down[0]?.y ?? Number.NaN, bottom: down[0]?.bottom ?? Number.NaN, scrollbarTop: across[0]?.y ?? Number.NaN }
  }, SCROLLBARS)
}

/** @purity non-pure */
async function scrollToTheEnd(page: Page): Promise<void> {
  const canvas = await page.evaluate((selector: string) => {
    const box = document.querySelector(selector)?.getBoundingClientRect()
    return box === undefined ? null : { x: box.x + box.width / 2, y: box.y + box.height / 2 }
  }, CANVAS)
  if (canvas === null) throw new Error('no Schedule Canvas')
  await page.mouse.move(canvas.x, canvas.y)
  let last = ''
  for (let turn = 0; turn < 60; turn += 1) {
    await page.mouse.wheel(0, 600)
    await readSettledDrawnSvg(page)
    const seen = JSON.stringify((await drawnTaskGroups(page)).map((row) => [row.id, row.box.y]))
    if (seen === last) return
    last = seen
  }
  throw new Error('the task groups kept moving after 60 turns of the wheel')
}

/** @purity non-pure */
async function hoverAndRead(page: Page, id: string): Promise<DrawnTaskGroup> {
  const spot = await nameSpotOf(page, id)
  await page.mouse.move(spot.x, spot.y)
  await expect.poll(async () => (await taskGroupById(page, id)).entranceShown, `HF-6: hovering task group ${id} draws its group`).toBe(true)
  return taskGroupById(page, id)
}

test.describe('LF-16 / HF-19 (MUST): the last task group keeps room for its lattice', () => {
  test('scrolled to the end, the whole lattice of the last task group is inside the Task Group Lanes', async ({ baseURL }) => {
    test.setTimeout(180_000)
    const opened = await openWith(baseURL, 60)
    try {
      const { page } = opened
      const area = await taskGroupLanesOf(page)
      expect((await drawnTaskGroups(page)).map((row) => row.id), 'the premise: the last task group starts off the screen').not.toContain('r59')
      await scrollToTheEnd(page)
      const shown = await hoverAndRead(page, 'r59')
      if (shown.grid === null || shown.entrance === null) throw new Error('the last task group draws no lattice')
      expect(shown.grid.height, 'the premise: the lattice is taller than the band').toBeGreaterThan(shown.box.height)
      expect(shown.grid.y + shown.grid.height, 'LF-16: the lattice bottom is inside the Task Group Lanes').toBeLessThanOrEqual(area.bottom + 0.5)
      const lowest = { x: shown.entrance.x + shown.entrance.width / 2, y: shown.entrance.y + shown.entrance.height - 1 }
      expect(await ownerAt(page, lowest), 'the lowest rank takes the pointer').toBe('r59')
    } finally {
      await opened.close()
    }
  })

  // Spec: FR-055, T-109
  const FIT_ENTRANCE = ((): string => {
    const found = specTable('T-109').rows.filter((row) => row.cells.some((cell) => /FR-055(?![0-9])/.test(cell)))
    if (found.length !== 1) throw new Error(`table T-109 has ${found.length} entrances governed by FR-055`)
    return found[0]?.id ?? ''
  })()

  // Why: the Task Group Lanes is sized so that 40 one-lane task groups fit and 40 task groups plus the reserve do not; FR-055
  // (MUST) then has to settle on depth 1, and a fit that forgot LF-16 would draw depth 2 and cut the lattice.
  const fittedWith = async (baseURL: string | undefined, spare: (reserve: number) => number) => {
    const measuring = await openWith(baseURL, 20)
    let height = 0
    let band = 0
    let reserve = 0
    try {
      const area = await taskGroupLanesOf(measuring.page)
      const first = await taskGroupById(measuring.page, 'r0')
      band = first.box.height
      reserve = (first.grid?.height ?? Number.NaN) - band
      height = Math.round(BASE_SCREEN.height - (area.bottom - area.top) + 40 * band + spare(reserve))
    } finally {
      await measuring.close()
    }
    const opened = await openWith(baseURL, 20, { width: BASE_SCREEN.width, height })
    const { page } = opened
    const entrance = await page.evaluate((wanted: string) => {
      const box = document.querySelector(`[data-icon="${wanted}"]`)?.getBoundingClientRect()
      return box === undefined ? null : { x: box.x + box.width / 2, y: box.y + box.height / 2 }
    }, FIT_ENTRANCE)
    if (entrance === null) throw new Error(`the entrance ${FIT_ENTRANCE} is not drawn`)
    await pressAt(page, entrance)
    await nextPaint(page)
    await readSettledDrawnSvg(page)
    return { opened, area: await taskGroupLanesOf(page), band, reserve, rows: await drawnTaskGroups(page) }
  }

  test('FR-055 (MUST): the fit refuses the depth whose task groups fit only without the reserve', async ({ baseURL }) => {
    test.setTimeout(240_000)
    const fitted = await fittedWith(baseURL, (reserve) => reserve / 2)
    try {
      const height = fitted.area.bottom - fitted.area.top
      expect(height, 'the premise: 40 bands fit').toBeGreaterThan(40 * fitted.band - 0.5)
      expect(height, 'the premise: 40 bands and the reserve do not').toBeLessThan(40 * fitted.band + fitted.reserve)
      expect(fitted.rows.map((row) => row.id), 'depth 1 only: no child task group is drawn').not.toContain('r0c')
      expect(fitted.rows).toHaveLength(20)
    } finally {
      await fitted.opened.close()
    }
  })

  test('the control: one reserve more of Task Group Lanes and the fit draws depth 2, the last lattice inside', async ({ baseURL }) => {
    test.setTimeout(240_000)
    const fitted = await fittedWith(baseURL, (reserve) => reserve + 2)
    try {
      const ids = fitted.rows.map((row) => row.id)
      expect(ids).toContain('r0c')
      expect(ids).toHaveLength(40)
      const shown = await hoverAndRead(fitted.opened.page, 'r19c')
      if (shown.grid === null) throw new Error('the last task group draws no lattice')
      expect(shown.grid.y + shown.grid.height, 'LF-16: the last lattice is inside the Task Group Lanes').toBeLessThanOrEqual(fitted.area.bottom + 0.5)
    } finally {
      await fitted.opened.close()
    }
  })
})

test.describe('FR-051 / JDG-376 (MUST NOT): the group is not drawn into the horizontal Scrollbars band', () => {
  test('a task group cut at the Task Group Lanes bottom, hovered, paints nothing of its group into the band', async ({ baseURL }) => {
    test.setTimeout(180_000)
    const opened = await openWith(baseURL, 60, BASE_SCREEN, 0.5)
    try {
      const { page } = opened
      const area = await taskGroupLanesOf(page)
      const rows = await drawnTaskGroups(page)
      const cut = rows.find((row) => row.box.y < area.bottom - 2 && row.box.y + (row.grid?.height ?? 0) > area.scrollbarTop + 1)
      if (cut === undefined) throw new Error(`no lattice reaches past ${area.scrollbarTop}: ${JSON.stringify(rows.slice(-2))}`)
      const shown = await hoverAndRead(page, cut.id)
      expect(shown.entranceShown, `HF-6: hovering task group ${cut.id} draws its group`).toBe(true)
      if (shown.grid === null) throw new Error(`task group ${cut.id} draws no lattice`)
      const bottom = await page.evaluate(() => window.innerHeight)
      const intruders: string[] = []
      for (let y = Math.ceil(area.scrollbarTop) + 1; y < bottom; y += 2) {
        for (let x = Math.ceil(shown.grid.x); x < shown.grid.x + shown.grid.width; x += 2) {
          if ((await ownerAt(page, { x, y })) === cut.id) intruders.push(`${x},${y}`)
        }
      }
      expect(intruders.slice(0, 6), `FR-051 (MUST NOT): nothing of task group ${cut.id} below y ${area.scrollbarTop}`).toEqual([])
    } finally {
      await opened.close()
    }
  })
})
