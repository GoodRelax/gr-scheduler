// File: duplicate-paste-and-dual-cursor.test: Copying, pasting and the two cursors (FR-033, SK-4/SK-5, FR-048, table T-029a).

import { expect, test, type Browser, type BrowserContext, type Page } from '@playwright/test'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { specTable, type SpecTable } from '../contract/spec-table'
import { afterPaint, settledShape } from './after-paint'
import { CLEARING_UP_MS, launchReferenceBrowser, readSettledDrawnSvg, screenOf } from './live-app'
import { rowOf } from './sws-case'
import { AGENT_API_ENTRANCE_ROW, cancelRelayConnectionDialog } from './relay-connection-dialog'

const T025: SpecTable = specTable('T-025')
const T036: SpecTable = specTable('T-036')
const T109: SpecTable = specTable('T-109')
const T206: SpecTable = specTable('T-206')
const T211: SpecTable = specTable('T-211')

const BASE_SCREEN = screenOf(rowOf(T025, 'MC-6'))

// Why: by position, not heading -- these headings are Japanese (rule 03
// section 5 keeps this tree ASCII), so a changed column fails loudly here.
/** @purity pure */
function cellOf(table: SpecTable, id: string, column: number, columns: number): string {
  const row = rowOf(table, id)
  if (row.cells.length !== columns) {
    throw new Error(
      `table ${table.id} row ${id} has ${row.cells.length} cells after the row ID, not the ` +
        `${columns} this file reads by position -- a column was added or taken away`,
    )
  }
  return row.cells[column] ?? ''
}

// Why: table T-036 holds three cells after the row ID -- what the key does,
// the assignment, and the entrance the assignment moves.
const T036_COLUMNS = 4
const T036_ASSIGNMENT = 1

// Why: table T-036 writes the modifier as Ctrl (what a keyboard prints on
// itself); the driver's own name for the same key is Control.
/** @purity pure */
function asDriven(spelling: string): string {
  return spelling
    .replace(/\s*\+\s*/g, '+')
    .split('+')
    .map((part) => (part === 'Ctrl' ? 'Control' : part))
    .join('+')
}

// Why: the assignment column marks each key on its own and joins them with a
// fullwidth plus, so the first mark alone reads Ctrl and copies nothing.
const T036_ALTERNATIVE = /[\uFF0F/]/
const T036_KEY_MARK = /`([^`]+)`/g

/** @purity pure */
function keyOf(id: string): string {
  const said = cellOf(T036, id, T036_ASSIGNMENT, T036_COLUMNS)
  const found = said
    .split(T036_ALTERNATIVE)
    .map((one) => [...one.matchAll(T036_KEY_MARK)].map((mark) => (mark[1] ?? '').trim()))
    .filter((keys) => keys.length > 0)[0]
  if (found === undefined) {
    throw new Error(`table T-036 row ${id} names no key this file can read: ${JSON.stringify(said)}`)
  }
  return asDriven(found.join('+'))
}

// Spec: SK-4
const COPY_KEY = keyOf('SK-4')
// Spec: SK-5
const PASTE_KEY = keyOf('SK-5')

// Why: table T-109 holds six cells after the row ID -- the surface, the group,
// the purpose, the requirement, the setting it toggles, and the holding it arms.
const T109_COLUMNS = 6
const T109_PURPOSE = 2
const T109_SOURCE = 3

// Why: anchored so FR-04 cannot be found by asking for FR-048, and a
// three-digit neighbor cannot answer for a two-digit one.
/** @purity pure */
function entrancesServing(requirement: string): readonly string[] {
  const wanted = new RegExp(`${requirement}(?![0-9])`)
  return T109.rows
    .filter((row) => wanted.test(row.cells[T109_SOURCE] ?? ''))
    .map((row) => row.id)
}

/** @purity pure */
function theEntranceServing(requirement: string): string {
  const found = entrancesServing(requirement)
  if (found.length !== 1) {
    throw new Error(
      `table T-109 has ${found.length} entrances governed by ${requirement}, and this file ` +
        'needs one',
    )
  }
  return found[0] ?? ''
}

// Spec: FR-065
const AGENT_API_ENTRANCE = theEntranceServing('FR-065')

// Spec: FR-082
const DUAL_CURSOR_ENTRANCE = theEntranceServing('FR-082')

// Why: table T-206 holds three cells after the row ID -- the value, the
// default, and why it is not saved.
const T206_COLUMNS = 3
const T206_VALUE = 0

/** @purity pure */
function screenValueKeyOf(id: string): string {
  const found = /`([A-Za-z][A-Za-z0-9]*)`/.exec(cellOf(T206, id, T206_VALUE, T206_COLUMNS))
  if (found === null) throw new Error(`table T-206 row ${id} names no key this file can read`)
  return found[1] ?? ''
}

// Spec: S-65
const DUAL_CURSOR_SETTING = screenValueKeyOf('S-65')
// Spec: S-66
const GUIDE_CURSOR_SETTING = screenValueKeyOf('S-66')

// Why: read out of the value cell so a value retired there leaves this file
// without being edited.
/** @purity pure */
const GUIDE_CURSOR_VALUES: readonly string[] = (() => {
  const said = cellOf(T206, 'S-66', T206_VALUE, T206_COLUMNS)
  const found = [...said.matchAll(/`'([a-z-]+)'`/g)].map((one) => one[1] ?? '')
  if (found.length < 2) {
    throw new Error(`table T-206 row S-66 names ${found.length} modes, and this file needs two`)
  }
  return found
})()

const GUIDE_CURSOR_NONE = GUIDE_CURSOR_VALUES[0] ?? ''

interface GuideLines {
  readonly vertical: number
  readonly horizontal: number
}

// Spec: CU-3
// Why: S-66 is a screen value no reader hands back, so the mode is read off
// the lines CU-3 draws at the pointer: none, a cross, or one vertical line.
const GUIDE_LINES_OF_MODE: Readonly<Record<string, GuideLines>> = (() => {
  const known: Readonly<Record<string, GuideLines>> = {
    none: { vertical: 0, horizontal: 0 },
    crosshair: { vertical: 1, horizontal: 1 },
    'single-vertical': { vertical: 1, horizontal: 0 },
  }
  const unread = GUIDE_CURSOR_VALUES.filter((mode) => known[mode] === undefined)
  if (unread.length > 0) {
    throw new Error(`table T-206 row S-66 names modes whose lines CU-3 this file cannot read: ${unread.join(', ')}`)
  }
  return known
})()

/** @purity pure */
function guideModeDrawn(lines: GuideLines): string {
  const found = GUIDE_CURSOR_VALUES.find((mode) => {
    const wanted = GUIDE_LINES_OF_MODE[mode]
    return wanted?.vertical === lines.vertical && wanted.horizontal === lines.horizontal
  })
  return found ?? `unreadable (${String(lines.vertical)} vertical, ${String(lines.horizontal)} horizontal)`
}

// Why: not written out here -- table T-109's purpose column is the one home
// of the pairing, so a retired entrance drops out without this file changing.
/** @purity pure */
const GUIDE_CURSOR_ENTRANCES: readonly { readonly icon: string; readonly mode: string }[] = (() => {
  const armed = GUIDE_CURSOR_VALUES.filter((mode) => mode !== GUIDE_CURSOR_NONE)
  const found = entrancesServing('FR-048').flatMap((icon) => {
    const said = cellOf(T109, icon, T109_PURPOSE, T109_COLUMNS)
    const mode = armed.find((one) => said.includes(`'${one}'`))
    return mode === undefined ? [] : [{ icon, mode }]
  })
  if (found.length !== armed.length) {
    throw new Error(
      `table T-206 row S-66 has ${armed.length} modes to arm and table T-109 names ` +
        `${found.length} entrances arming one`,
    )
  }
  return found
})()

// Why: table T-211 holds five cells after the row ID -- the name, the
// value, the floor, the ceiling, and a note.
const T211_COLUMNS = 5
const T211_VALUE = 1

// Spec: S-125
const MAX_GROUP_DEPTH = (() => {
  const said = cellOf(T211, 'S-125', T211_VALUE, T211_COLUMNS)
  const found = /-?\d+/.exec(said.replace(/`/g, ''))
  const value = Number(found?.[0] ?? '')
  if (!Number.isInteger(value) || value < 1) {
    throw new Error(`table T-211 row S-125 states no depth this file can read: ${said}`)
  }
  return value
})()

// Why: the deliverable, not sources or the dev server -- NFR-004 row CN-1
// has dist/ hold one .html file, which tests/nfr/ assembles and judges.
const SHIPPED_BUILD = join(process.cwd(), 'dist', 'index.html')

// Why: not decided by the specification, but the same two markings the
// neighboring System files lean on, and no others.
const TASK_GROUP_PANEL_BOX = '[data-role="Task Group Panel"]'
const CANVAS_PART = '[data-role="Schedule Canvas"]'

interface DocGroup {
  readonly id: string
  readonly parentId: string | null
  readonly label: string | null
}

interface DocTask {
  readonly uid: number
  readonly parentTaskUid: number | null
}

interface DocShot {
  readonly taskUids: readonly number[]
  readonly tasks: readonly DocTask[]
  readonly names: Readonly<Record<string, string>>
  readonly groups: readonly DocGroup[]
  readonly members: ReadonlyArray<{ readonly taskUid: number; readonly taskGroupId: string }>
}

// Why: S-65 and S-66 are screen values (table T-206) that AM-3 no longer
// hands back, so both are read off what the Schedule Canvas draws.
interface CursorShot {
  readonly dualCursorLines: number
  readonly guideCursorMode: string
}

interface TaskGroupPaste {
  readonly sourceId: string
  readonly chosenIds: readonly string[]
  readonly before: DocShot
  readonly after: DocShot
}

interface Measured {
  readonly pickedTaskUid: number
  readonly pickedTaskRowId: string
  readonly beforeTaskPaste: DocShot
  readonly afterTaskPaste: DocShot
  readonly intoChosenTaskGroup: TaskGroupPaste
  readonly intoItself: TaskGroupPaste
  readonly drawnAfterIntoItself: readonly string[]
  readonly atTopLevel: TaskGroupPaste
  readonly pastTheDepthCeiling: TaskGroupPaste
  readonly depthThatWasRefused: number
  readonly clipboardReads: number
  readonly dualCursorWhileDown: number
  readonly dualCursorAfterFirstPress: number
  readonly dualCursorAfterSecondPress: number
  readonly guideCursorRuns: ReadonlyArray<{
    readonly icon: string
    readonly modeWanted: string
    readonly modeAfterFirstPress: string
    readonly modeAfterSecondPress: string
    readonly dualCursorAfterFirstPress: number
    readonly dualCursorAfterSecondPress: number
  }>
  readonly beforeEmptyPaste: DocShot
  readonly afterEmptyPaste: DocShot
}

let browser: Browser | null = null
let measured: Measured | null = null
let sweepFailed: Error | null = null

test.beforeAll(async () => {
  // Why: the sweep opens two contexts, loads the deliverable twice and
  // drives hundreds of pointer presses -- see CLEARING_UP_MS in ./live-app.
  test.setTimeout(600_000)
  if (!existsSync(SHIPPED_BUILD)) {
    throw new Error(
      'the shipped build this file presses is not there; run `npx vite build` first ' +
        '(dist/index.html)',
    )
  }
  browser = await launchReferenceBrowser()
  try {
    measured = await sweep()
  } catch (thrown) {
    sweepFailed = thrown instanceof Error ? thrown : new Error(String(thrown))
  }
})

test.afterAll(async () => {
  test.setTimeout(CLEARING_UP_MS)
  await browser?.close()
})

// Why: a counter in front of navigator.clipboard is the only way to judge
// FR-033's MUST NOT -- a working paste alone does not prove the store is the app's own.
/** @purity non-pure */
async function openTheApp(): Promise<{ context: BrowserContext; page: Page }> {
  if (browser === null) throw new Error('the reference browser was not opened')
  const context = await browser.newContext({ viewport: BASE_SCREEN })
  const page = await context.newPage()
  await page.addInitScript(() => {
    const held = window as unknown as { grsClipboardReads?: number }
    held.grsClipboardReads = 0
    const count = (): Promise<never> => {
      held.grsClipboardReads = (held.grsClipboardReads ?? 0) + 1
      return Promise.reject(new Error('this run does not hand over the host clipboard'))
    }
    try {
      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: {
          read: count,
          readText: count,
          write: () => Promise.resolve(),
          writeText: () => Promise.resolve(),
        },
      })
    } catch {
      // Why: a browser that refuses this leaves the count at zero, and the
      // case that reads it says so.
    }
  })
  await page.goto(pathToFileURL(SHIPPED_BUILD).href)
  await readSettledDrawnSvg(page)
  await pressEntrance(page, AGENT_API_ENTRANCE)
  const opened = await page.evaluate(
    () => typeof (window as unknown as Record<string, unknown>).grSchedulerAgentApi,
  )
  if (opened !== 'object') {
    throw new Error(`pressing ${AGENT_API_ENTRANCE} did not publish the Agent API`)
  }
  return { context, page }
}

// Why: a real pointer, not element.click() -- the shell builds its input
// from pointer events, and a synthetic click has reached nothing here before.
// Why: two presses inside the host's double-click interval are one double press (MK-13); no row of T-206 names it.
const SEPARATE_PRESSES_MS = 800
let lastPressMs = 0

/** @purity non-pure */
async function pressAt(page: Page, at: { x: number; y: number }): Promise<void> {
  const since = Date.now() - lastPressMs
  // Why: MK-13 -- elapsed time is what this case tests: a press stands alone only past the double-click interval.
  if (since < SEPARATE_PRESSES_MS) await page.waitForTimeout(SEPARATE_PRESSES_MS - since)
  await page.mouse.move(at.x, at.y)
  await page.mouse.down()
  await page.mouse.up()
  lastPressMs = Date.now()
}

/** @purity non-pure */
async function pressEntrance(page: Page, icon: string): Promise<void> {
  const pressed = await pressEntranceAlone(page, icon)
  if (icon === AGENT_API_ENTRANCE_ROW) await cancelRelayConnectionDialog(page)
  return pressed
}

/** @purity non-pure */
async function pressEntranceAlone(page: Page, icon: string): Promise<void> {
  const at = await page.evaluate((wanted: string) => {
    const entry = document.querySelector(`[data-icon="${wanted}"]`)
    if (entry === null) return null
    const box = entry.getBoundingClientRect()
    if (box.width < 1 || box.height < 1) return null
    return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
  }, icon)
  if (at === null) throw new Error(`the entrance ${icon} of table T-109 is not on the screen`)
  await pressAt(page, at)
  await settledShape(page)
}

// Spec: AM-3
/** @purity semi-pure-mutable */
async function readShot(page: Page): Promise<DocShot> {
  return page.evaluate(
    () => {
      const api = (window as unknown as { grSchedulerAgentApi: { readDocument(): unknown } })
        .grSchedulerAgentApi
      const held = api.readDocument() as {
        scheduleData: {
          tasks?: { uid: number; name?: string; parentTaskUid?: number; grs: { taskGroupId: string } }[]
          taskGroups?: { id: string; parentTaskGroupId?: string; name?: string }[]
        }
      }
      // Why: beta omits an absent value (JDG-3309) and keeps the task group of a task on the task itself.
      const tasks = held.scheduleData.tasks ?? []
      const names: Record<string, string> = {}
      for (const task of tasks) names[String(task.uid)] = task.name ?? ''
      return {
        taskUids: tasks.map((one) => one.uid),
        tasks: tasks.map((one) => ({
          uid: one.uid,
          parentTaskUid: one.parentTaskUid ?? null,
        })),
        names,
        groups: (held.scheduleData.taskGroups ?? []).map((one) => ({
          id: one.id,
          parentId: one.parentTaskGroupId ?? null,
          label: one.name ?? null,
        })),
        members: tasks.map((one) => ({
          taskUid: one.uid,
          taskGroupId: one.grs.taskGroupId,
        })),
      }
    },
  )
}

// Spec: CU-2, CU-3
// Why: the guide lines are drawn only while the pointer is over the Task group
// Area, so the pointer is first put on a point of the canvas's lower half.
/** @purity non-pure */
async function readCursors(page: Page): Promise<CursorShot> {
  const at = await page.evaluate((canvas: string) => {
    const part = document.querySelector(canvas)
    if (part === null) return null
    const box = part.getBoundingClientRect()
    for (let y = Math.round(box.y + box.height * 0.6); y < box.bottom - 20; y += 7) {
      for (let x = Math.round(box.x + box.width * 0.3); x < box.right - 20; x += 11) {
        if (document.elementFromPoint(x, y)?.closest(canvas) != null) return { x, y }
      }
    }
    return null
  }, CANVAS_PART)
  if (at === null) throw new Error('no point of the Schedule Canvas is left uncovered to put the pointer on')
  await page.mouse.move(at.x, at.y)
  const svg = await readSettledDrawnSvg(page)
  const figures = (prefix: string): string[] =>
    [...svg.matchAll(/<line\b[^>]*>/g)]
      .map((one) => one[0])
      .filter((tag) => tag.includes(`data-figure="${prefix}`))
  const coordinate = (tag: string, name: string): string =>
    new RegExp(`\\s${name}="([^"]*)"`).exec(tag)?.[1] ?? ''
  const guides = figures('guide-cursor-')
  return {
    dualCursorLines: figures('dual-cursor-').length,
    guideCursorMode: guideModeDrawn({
      vertical: guides.filter((tag) => coordinate(tag, 'x1') === coordinate(tag, 'x2')).length,
      horizontal: guides.filter((tag) => coordinate(tag, 'y1') === coordinate(tag, 'y2')).length,
    }),
  }
}

// Spec: AM-5
/** @purity semi-pure-mutable */
async function readSelection(page: Page): Promise<{ type: string; taskUid?: number }[]> {
  return page.evaluate(() => {
    const api = (window as unknown as { grSchedulerAgentApi: { readSelection(): unknown } })
      .grSchedulerAgentApi
    return (api.readSelection() as { selectedItems: { type: string; taskUid?: number }[] }).selectedItems
  })
}

/** @purity semi-pure-mutable */
async function drawnRowIds(page: Page): Promise<string[]> {
  return page.evaluate(() =>
    Array.from(document.querySelectorAll('[data-depth]')).map(
      (row) => row.getAttribute('data-group-id') ?? '',
    ),
  )
}

/** @purity semi-pure-mutable */
async function chosenRowIds(page: Page): Promise<string[]> {
  return page.evaluate(() =>
    Array.from(document.querySelectorAll('[data-depth][data-selected="true"]')).map(
      (row) => row.getAttribute('data-group-id') ?? '',
    ),
  )
}

// Why: the pointer goes on the task group first, then the point is chosen -- HF-6
// hides a task group's own controls (GR-20's grab strip too) until hovered.
/** @purity non-pure */
async function chooseTaskGroup(page: Page, taskGroupId: string, isExtending: boolean): Promise<void> {
  const hover = await page.evaluate((wanted: string) => {
    const row = document.querySelector(`[data-depth][data-group-id="${wanted}"]`)
    if (row === null) return null
    const box = row.getBoundingClientRect()
    return { x: Math.round(box.x + box.width / 2), y: Math.round(box.y + box.height / 2) }
  }, taskGroupId)
  if (hover === null) throw new Error(`the panel is not drawing the task group ${taskGroupId}`)
  await page.mouse.move(hover.x, hover.y)
  await settledShape(page)
  const at = await page.evaluate((wanted: string) => {
    const row = document.querySelector(`[data-depth][data-group-id="${wanted}"]`)
    if (row === null) return null
    const box = row.getBoundingClientRect()
    for (let x = Math.round(box.x) + 2; x < box.right - 2; x += 3) {
      for (const y of [Math.round(box.y) + 4, Math.round(box.y + box.height / 2)]) {
        const node = document.elementFromPoint(x, y)
        if (node === null) continue
        if (node.closest('[data-icon]') !== null) continue
        if (node.closest('[data-task-group-grab]') !== null) continue
        if (node.closest('[data-group-id]') !== row) continue
        return { x, y }
      }
    }
    return null
  }, taskGroupId)
  if (at === null) {
    throw new Error(`every point of the task group ${taskGroupId} is covered by one of its own controls`)
  }
  if (isExtending) await page.keyboard.down('Shift')
  await pressAt(page, at)
  if (isExtending) await page.keyboard.up('Shift')
  await settledShape(page)
}

// Why: there is no handle to aim at, so the only honest way to pick one is
// to press and read AM-5 back; every point is checked to be on the drawing.
/** @purity non-pure */
async function pickATask(
  page: Page,
  rowId: string,
  acceptable: ReadonlySet<number>,
): Promise<number | null> {
  const points = await page.evaluate(
    (asked: { row: string; panel: string; canvas: string; right: number }) => {
      const row = document.querySelector(`[data-depth][data-group-id="${asked.row}"]`)
      const panel = document.querySelector(asked.panel)
      if (row === null || panel === null) return null
      const box = row.getBoundingClientRect()
      const left = Math.round(panel.getBoundingClientRect().right) + 10
      const found: { x: number; y: number }[] = []
      for (let y = Math.round(box.y) + 2; y <= Math.round(box.bottom) - 2; y += 6) {
        for (let x = left; x < asked.right; x += 6) {
          if (document.elementFromPoint(x, y)?.closest(asked.canvas) != null) found.push({ x, y })
        }
      }
      return found
    },
    {
      row: rowId,
      panel: TASK_GROUP_PANEL_BOX,
      canvas: CANVAS_PART,
      right: BASE_SCREEN.width - 5,
    },
  )
  if (points === null) throw new Error(`the panel is not drawing the task group ${rowId}`)
  for (const at of points) {
    await pressAt(page, at)
    const items = await readSelection(page)
    const only = items.length === 1 ? items[0] : undefined
    if (only?.type === 'task' && typeof only.taskUid === 'number' && acceptable.has(only.taskUid)) {
      return only.taskUid
    }
  }
  return null
}

/** @purity pure */
function depthOf(groups: readonly DocGroup[], id: string): number {
  const byId = new Map(groups.map((one) => [one.id, one]))
  let depth = 1
  let at = byId.get(id)
  while (at !== undefined && at.parentId !== null) {
    depth += 1
    at = byId.get(at.parentId)
  }
  return depth
}

/** @purity pure */
function isWithin(groups: readonly DocGroup[], id: string, ancestorId: string): boolean {
  const byId = new Map(groups.map((one) => [one.id, one]))
  for (let at = byId.get(id); at !== undefined; at = at.parentId === null ? undefined : byId.get(at.parentId)) {
    if (at.id === ancestorId) return true
  }
  return false
}

/** @purity pure */
function spanOf(groups: readonly DocGroup[], id: string): number {
  const children = groups.filter((one) => one.parentId === id)
  return children.length === 0 ? 1 : 1 + Math.max(...children.map((one) => spanOf(groups, one.id)))
}

/** @purity non-pure */
async function sweep(): Promise<Measured> {
  const { context, page } = await openTheApp()
  try {
    const shot = (): Promise<DocShot> => readShot(page)
    const cursors = (): Promise<CursorShot> => readCursors(page)

    const atStart = await shot()
    // Why: only a Task with no WBS descendants will do, so DU-1 has exactly
    // one thing to carry and this case can count it.
    const parentTasks = new Set(
      atStart.tasks.flatMap((one) => (one.parentTaskUid === null ? [] : [one.parentTaskUid])),
    )
    const wbsLeaves = new Set(
      atStart.tasks.flatMap((one) => (parentTasks.has(one.uid) ? [] : [one.uid])),
    )
    let picked: number | null = null
    for (const rowId of await drawnRowIds(page)) {
      const carries = atStart.members.some(
        (one) => one.taskGroupId === rowId && wbsLeaves.has(one.taskUid),
      )
      if (!carries) continue
      picked = await pickATask(page, rowId, wbsLeaves)
      if (picked !== null) break
    }
    if (picked === null) {
      throw new Error('no press on the drawing picked a Task that has no WBS descendants')
    }
    const pickedTaskUid = picked
    // Why: read after the walk, not before -- picking a Task takes many
    // presses, so the paste is measured against the state the walk left.
    const beforeTaskPaste = await shot()
    const pickedTaskRowId =
      beforeTaskPaste.members.find((one) => one.taskUid === pickedTaskUid)?.taskGroupId ?? ''
    await page.keyboard.press(COPY_KEY)
    await afterPaint(page)
    await page.keyboard.press(PASTE_KEY)
    await settledShape(page)
    const afterTaskPaste = await shot()

    // Why: this run comes first of the three task group runs -- only a drawn task group
    // can be pressed, and the two runs below add task groups that could hide a deep one.
    // Why: the landing is another task group, outside the copied subtree -- pasted into its own
    // subtree, a copy lands beside the source instead (IMPS-300's one exception).
    const beforeDeep = await shot()
    const drawnBeforeDeep = await drawnRowIds(page)
    const deepPair = drawnBeforeDeep
      .flatMap((source) => drawnBeforeDeep.map((targetTaskGroup) => ({ source, targetTaskGroup })))
      .find(
        ({ source, targetTaskGroup }) =>
          !isWithin(beforeDeep.groups, targetTaskGroup, source) &&
          depthOf(beforeDeep.groups, targetTaskGroup) + spanOf(beforeDeep.groups, source) > MAX_GROUP_DEPTH,
      )
    if (deepPair === undefined) {
      throw new Error(
        `the panel is drawing no task group whose targetTaskGroup under another would pass ${String(MAX_GROUP_DEPTH)}`,
      )
    }
    const depthThatWasRefused =
      depthOf(beforeDeep.groups, deepPair.targetTaskGroup) + spanOf(beforeDeep.groups, deepPair.source)
    await chooseTaskGroup(page, deepPair.source, false)
    await page.keyboard.press(COPY_KEY)
    await afterPaint(page)
    await chooseTaskGroup(page, deepPair.targetTaskGroup, false)
    await page.keyboard.press(PASTE_KEY)
    await settledShape(page)
    const pastTheDepthCeiling: TaskGroupPaste = {
      sourceId: deepPair.source,
      chosenIds: [deepPair.targetTaskGroup],
      before: beforeDeep,
      after: await shot(),
    }

    // Why: a task group with no children of its own, so its landing cannot be the
    // depth ceiling's business -- that refusal is the run above.
    const beforeIntoChosen = await shot()
    const leafWithTasks = (await drawnRowIds(page)).find(
      (id) =>
        spanOf(beforeIntoChosen.groups, id) === 1 &&
        beforeIntoChosen.members.some((one) => one.taskGroupId === id),
    )
    if (leafWithTasks === undefined) {
      throw new Error('the panel is drawing no childless task group that carries a Task')
    }
    const placementRow = (await drawnRowIds(page)).find(
      (id) => id !== leafWithTasks && depthOf(beforeIntoChosen.groups, id) < MAX_GROUP_DEPTH,
    )
    if (placementRow === undefined) {
      throw new Error('the panel is drawing no other task group with room for one more depth')
    }
    await chooseTaskGroup(page, leafWithTasks, false)
    await page.keyboard.press(COPY_KEY)
    await afterPaint(page)
    await chooseTaskGroup(page, placementRow, false)
    await page.keyboard.press(PASTE_KEY)
    await settledShape(page)
    const intoChosenTaskGroup: TaskGroupPaste = {
      sourceId: leafWithTasks,
      chosenIds: [placementRow],
      before: beforeIntoChosen,
      after: await shot(),
    }

    // Why: the same copy pasted with its own source chosen -- IMPS-300's one exception.
    await chooseTaskGroup(page, leafWithTasks, false)
    const beforeIntoItself = await shot()
    await page.keyboard.press(PASTE_KEY)
    await settledShape(page)
    const intoItself: TaskGroupPaste = {
      sourceId: leafWithTasks,
      chosenIds: [leafWithTasks],
      before: beforeIntoItself,
      after: await shot(),
    }
    const drawnAfterIntoItself = await drawnRowIds(page)

    // Why: SL-4's letting-go half -- the chosen task group is pressed again with
    // the extending key, which takes it back out of the set.
    await chooseTaskGroup(page, leafWithTasks, true)
    const stillChosen = await chosenRowIds(page)
    if (stillChosen.length !== 0) {
      throw new Error(`letting the task group go left ${stillChosen.length} task groups chosen`)
    }
    const beforeTopLevel = await shot()
    await page.keyboard.press(PASTE_KEY)
    await settledShape(page)
    const atTopLevel: TaskGroupPaste = {
      sourceId: leafWithTasks,
      chosenIds: [],
      before: beforeTopLevel,
      after: await shot(),
    }

    const clipboardReads = await page.evaluate(
      () => (window as unknown as { grsClipboardReads?: number }).grsClipboardReads ?? -1,
    )

    const dualCursorWhileDown = (await cursors()).dualCursorLines
    await pressEntrance(page, DUAL_CURSOR_ENTRANCE)
    const dualCursorAfterFirstPress = (await cursors()).dualCursorLines
    await pressEntrance(page, DUAL_CURSOR_ENTRANCE)
    const dualCursorAfterSecondPress = (await cursors()).dualCursorLines

    const guideCursorRuns: Measured['guideCursorRuns'][number][] = []
    for (const armed of GUIDE_CURSOR_ENTRANCES) {
      // Why: a Dual Cursor stands before each press -- DC-9 of table T-029a
      // has the guide-cursor entrance take it down, and that is what is read.
      if ((await cursors()).dualCursorLines === 0) {
        await pressEntrance(page, DUAL_CURSOR_ENTRANCE)
      }
      await pressEntrance(page, armed.icon)
      const first = await cursors()
      await pressEntrance(page, armed.icon)
      const second = await cursors()
      guideCursorRuns.push({
        icon: armed.icon,
        modeWanted: armed.mode,
        modeAfterFirstPress: first.guideCursorMode,
        modeAfterSecondPress: second.guideCursorMode,
        dualCursorAfterFirstPress: first.dualCursorLines,
        dualCursorAfterSecondPress: second.dualCursorLines,
      })
    }

    // Why: its own visit -- "nothing has been copied" is a state only a
    // page that has never been asked to copy can be in.
    const fresh = await openTheApp()
    try {
      const beforeEmptyPaste = await readShot(fresh.page)
      await fresh.page.keyboard.press(PASTE_KEY)
      await settledShape(fresh.page)
      const afterEmptyPaste = await readShot(fresh.page)
      return {
        pickedTaskUid,
        pickedTaskRowId,
        beforeTaskPaste,
        afterTaskPaste,
        intoChosenTaskGroup,
        intoItself,
        drawnAfterIntoItself,
        atTopLevel,
        pastTheDepthCeiling,
        depthThatWasRefused,
        clipboardReads,
        dualCursorWhileDown,
        dualCursorAfterFirstPress,
        dualCursorAfterSecondPress,
        guideCursorRuns,
        beforeEmptyPaste,
        afterEmptyPaste,
      }
    } finally {
      await fresh.context.close()
    }
  } finally {
    await context.close()
  }
}

/** @purity pure */
function readingsOfTheSweep(): Measured {
  if (sweepFailed !== null) throw sweepFailed
  if (measured === null) throw new Error('the sweep recorded nothing')
  return measured
}

/** @purity pure */
function taskGroupsAdded(run: TaskGroupPaste): readonly DocGroup[] {
  return run.after.groups.filter((one) => !run.before.groups.some((was) => was.id === one.id))
}

/** @purity pure */
function tasksAdded(run: TaskGroupPaste): readonly number[] {
  return run.after.taskUids.filter((one) => !run.before.taskUids.includes(one))
}

test.describe(`FR-033, driven by ${COPY_KEY} and ${PASTE_KEY} of table T-036`, () => {
  // Why: goes red if a copy of a Task lands as no Task, or as more than the
  // one subtree picked out of the drawing.
  test('SCN-4 copying one Task and pasting makes exactly one more Task @UC-001.OK', () => {
    const seen = readingsOfTheSweep()
    const added = seen.afterTaskPaste.taskUids.filter(
      (one) => !seen.beforeTaskPaste.taskUids.includes(one),
    )
    expect(
      added,
      `${COPY_KEY} then ${PASTE_KEY} on the Task ${String(seen.pickedTaskUid)}, which has no WBS ` +
        'descendants, should add the one Task of DU-1 in table T-223',
    ).toHaveLength(1)
  })

  // Why: goes red if the duplicate reuses the UID FR-033 (MUST NOT)
  // reserves -- the failure that makes a redo hand out one UID twice.
  test('SCN-4 the pasted Task does not take the UID it was copied from @UC-001.OK', () => {
    const seen = readingsOfTheSweep()
    const added = seen.afterTaskPaste.taskUids.filter(
      (one) => !seen.beforeTaskPaste.taskUids.includes(one),
    )
    expect(added, 'the sweep recorded no pasted Task to judge').toHaveLength(1)
    expect(
      added[0],
      'FR-033 (MUST NOT) forbids the duplicate carrying the UID it was copied from',
    ).not.toBe(seen.pickedTaskUid)
  })

  // Why: goes red if the duplicate lands off the task group it was copied from --
  // table T-050 row CD-2 leans on this to know what a deletion reaches.
  test('SCN-4 the pasted Task stands on the task group it was copied from @UC-001.OK', () => {
    const seen = readingsOfTheSweep()
    const added = seen.afterTaskPaste.taskUids.filter(
      (one) => !seen.beforeTaskPaste.taskUids.includes(one),
    )
    expect(added, 'the sweep recorded no pasted Task to judge').toHaveLength(1)
    const placedOn = seen.afterTaskPaste.members.find((one) => one.taskUid === added[0])?.taskGroupId
    expect(placedOn, 'FR-033 (MUST) puts the duplicate on the same task group as its source').toBe(
      seen.pickedTaskRowId,
    )
    expect(
      seen.afterTaskPaste.names[String(added[0])],
      'the duplicate should carry the name of what was copied',
    ).toBe(seen.beforeTaskPaste.names[String(seen.pickedTaskUid)])
  })

  // Why: goes red if a copied task group lands anywhere but under the chosen task group.
  // Spec: IMPS-300
  test('a copied task group lands as a child of the task group that is chosen', () => {
    const seen = readingsOfTheSweep()
    const added = taskGroupsAdded(seen.intoChosenTaskGroup)
    expect(
      added.length,
      `${PASTE_KEY} with the task group ${seen.intoChosenTaskGroup.sourceId} copied and chosen should add task groups`,
    ).toBeGreaterThan(0)
    const roots = added.filter((one) => !added.some((kin) => kin.id === one.parentId))
    expect(roots, 'DU-2 of table T-223 copies one subtree, so one task group comes in at the top').toHaveLength(1)
    expect(
      roots[0]?.parentId,
      'FR-033 (MUST) makes the chosen task group the parent of what is pasted',
    ).toBe(seen.intoChosenTaskGroup.chosenIds[0])
  })

  // Why: goes red if a task group pasted with its own source chosen nests inside the source
  // instead of standing right after it as its sibling.
  // Spec: IMPS-300
  test('a copied task group pasted with its source chosen lands right after the source, as its sibling', () => {
    const seen = readingsOfTheSweep()
    const run = seen.intoItself
    const added = taskGroupsAdded(run)
    const roots = added.filter((one) => !added.some((kin) => kin.id === one.parentId))
    expect(roots, 'DU-2 of table T-223 copies one subtree, so one task group comes in at the top').toHaveLength(1)
    const source = run.before.groups.find((one) => one.id === run.sourceId)
    expect(roots[0]?.parentId, 'IMPS-300 makes the copy a child of the source parent').toBe(source?.parentId)
    const drawn = seen.drawnAfterIntoItself
    expect(drawn.indexOf(roots[0]?.id ?? ''), 'IMPS-300 puts the copy right after the source').toBe(
      drawn.indexOf(run.sourceId) + 1,
    )
  })

  // Why: goes red if a task group arrives without the Tasks standing on it --
  // DU-2's whole point, and why FR-033 does not apply DU-1's same-task-group rule.
  test('a copied task group brings the Tasks that stood on it', () => {
    const seen = readingsOfTheSweep()
    const stoodOnTheSource = seen.intoChosenTaskGroup.before.members.filter(
      (one) => one.taskGroupId === seen.intoChosenTaskGroup.sourceId,
    ).length
    expect(stoodOnTheSource, 'the task group that was copied carried no Task to judge').toBeGreaterThan(0)
    const added = tasksAdded(seen.intoChosenTaskGroup)
    expect(added, 'DU-2 of table T-223 copies every Task standing on the copied task group').toHaveLength(
      stoodOnTheSource,
    )
    const addedTaskGroups = taskGroupsAdded(seen.intoChosenTaskGroup).map((one) => one.id)
    const placedElsewhere = added.filter((uid) => {
      const on = seen.intoChosenTaskGroup.after.members.find((one) => one.taskUid === uid)?.taskGroupId ?? ''
      return !addedTaskGroups.includes(on)
    })
    expect(
      placedElsewhere,
      'DU-2 puts the copied Tasks on the copied task groups, not on the task groups they came from',
    ).toHaveLength(0)
  })

  // Why: goes red if a paste with no task group chosen buries the new task group somewhere.
  // Spec: IMPS-301
  test('a copied task group pasted with no task group chosen lands at the top level', () => {
    const seen = readingsOfTheSweep()
    const added = taskGroupsAdded(seen.atTopLevel)
    expect(added.length, `${PASTE_KEY} with nothing chosen should add task groups`).toBeGreaterThan(0)
    const roots = added.filter((one) => !added.some((kin) => kin.id === one.parentId))
    expect(roots, 'one subtree comes in, so one task group comes in at the top').toHaveLength(1)
    expect(roots[0]?.parentId, 'FR-033 (MUST) puts it at the top level when nothing is chosen').toBeNull()
  })

  // Why: goes red if a paste is taken past S-125's depth -- the MUST NOT
  // FR-033 states, with FR-004 owning the ceiling.
  // Spec: IMPS-290
  test(`a paste that would pass the depth of S-125 (${String(MAX_GROUP_DEPTH)}) is refused whole`, () => {
    const seen = readingsOfTheSweep()
    expect(
      seen.depthThatWasRefused,
      'the sweep should have chosen a landing that passes the ceiling',
    ).toBeGreaterThan(MAX_GROUP_DEPTH)
    expect(
      taskGroupsAdded(seen.pastTheDepthCeiling),
      'FR-033 (MUST NOT) refuses the whole duplicate rather than trimming it',
    ).toHaveLength(0)
    expect(
      tasksAdded(seen.pastTheDepthCeiling),
      'a refused duplicate leaves no Task behind either',
    ).toHaveLength(0)
  })

  // Why: goes red if a paste on a page that has copied nothing writes anything.
  test('pasting with nothing copied leaves the document as it stood', () => {
    const seen = readingsOfTheSweep()
    expect(
      seen.afterEmptyPaste.taskUids,
      `${PASTE_KEY} on a page that has copied nothing must add no Task`,
    ).toEqual(seen.beforeEmptyPaste.taskUids)
    expect(
      seen.afterEmptyPaste.groups.map((one) => one.id),
      `${PASTE_KEY} on a page that has copied nothing must add no task group`,
    ).toEqual(seen.beforeEmptyPaste.groups.map((one) => one.id))
  })

  // Why: goes red if the application ever asks the host for its clipboard
  // -- the MUST NOT FR-033 states, and why table T-008 row CHN-9's route is outward only.
  // Spec: IMPS-308
  test('nothing in a copy or a paste reads the clipboard of the host', () => {
    const seen = readingsOfTheSweep()
    expect(
      seen.clipboardReads,
      'the counter was never stood up, so this run proves nothing about FR-033',
    ).toBeGreaterThanOrEqual(0)
    expect(
      seen.clipboardReads,
      'FR-033 (MUST NOT) forbids reading the OS clipboard, and the store is FR-033`s own',
    ).toBe(0)
  })
})

test.describe(`FR-048 and table T-029a, driven by ${DUAL_CURSOR_ENTRANCE} of table T-109`, () => {
  // Why: goes red if the entrance puts up no pair, or half of one -- DC-1
  // places both dates, and S-65 holds the pair as one screen value.
  test(`${DUAL_CURSOR_ENTRANCE} places both dates of ${DUAL_CURSOR_SETTING}`, () => {
    const seen = readingsOfTheSweep()
    expect(seen.dualCursorWhileDown, 'the run should begin with no pair drawn').toBe(0)
    expect(
      seen.dualCursorAfterFirstPress,
      'DC-1 of table T-029a puts BOTH dates down on the way in, and CU-2 draws each as a vertical line',
    ).toBe(2)
  })

  // Why: goes red if the pair outlives the mode -- FR-048 has the entrance
  // that put it up take it down, and DC-7 clears it on leaving the mode.
  test(`pressing ${DUAL_CURSOR_ENTRANCE} again clears ${DUAL_CURSOR_SETTING}`, () => {
    const seen = readingsOfTheSweep()
    expect(
      seen.dualCursorAfterSecondPress,
      'FR-048 (MUST) and DC-7 of table T-029a take the pair down with the mode',
    ).toBe(0)
  })

  // Why: goes red if a guide-cursor entrance does not come back to its own
  // way out -- FR-048 forbids a second entrance for taking one down.
  test('each guide-cursor entrance arms its mode and disarms it on the next press', () => {
    const seen = readingsOfTheSweep()
    expect(
      seen.guideCursorRuns.map((one) => one.icon),
      'table T-109 should still name an entrance for every mode S-66 admits',
    ).toEqual(GUIDE_CURSOR_ENTRANCES.map((one) => one.icon))
    for (const run of seen.guideCursorRuns) {
      expect(
        run.modeAfterFirstPress,
        `${run.icon} of table T-109 should put ${GUIDE_CURSOR_SETTING} into its own mode`,
      ).toBe(run.modeWanted)
      expect(
        run.modeAfterSecondPress,
        `FR-048 (MUST) has ${run.icon} take down what it put up, with no second entrance`,
      ).toBe(GUIDE_CURSOR_NONE)
    }
  })

  // Why: goes red if a guide-cursor entrance leaves the pair standing -- DC-9 of
  // table T-029a (MUST) leaves the mode, DC-7 clears the pair, S-66 takes the press.
  test('a guide-cursor entrance clears a standing Dual Cursor and takes its own mode', () => {
    const seen = readingsOfTheSweep()
    expect(seen.guideCursorRuns.length, 'the sweep drove no guide-cursor entrance').toBeGreaterThan(0)
    for (const run of seen.guideCursorRuns) {
      expect(
        run.dualCursorAfterFirstPress,
        `DC-9 and DC-7 of table T-029a (MUST) have ${run.icon} leave the mode and clear ${DUAL_CURSOR_SETTING}`,
      ).toBe(0)
      expect(
        run.modeAfterFirstPress,
        `DC-9 of table T-029a (MUST) writes the value ${run.icon} arms to ${GUIDE_CURSOR_SETTING}`,
      ).toBe(run.modeWanted)
      expect(
        run.dualCursorAfterSecondPress,
        `${run.icon} going back to ${GUIDE_CURSOR_NONE} must not bring the cleared pair back`,
      ).toBe(0)
    }
  })
})
