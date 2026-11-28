// Shared fixtures for the cr-430 tests: scenes, manuscript readers and the probe sweep.

import { SETTINGS_DEFAULTS } from '../../src/entity/document-model/document-settings/document-settings'
import { blankTaskStyle } from '../../src/entity/document-model/schedule/schedule'
import { emptySelection, selectionWith } from '../../src/entity/document-model/selection/selection'
import { grabSizesOf, itemAtPointer } from '../../src/entity/layout-engine/item-hit-area/item-hit-area'
import { geometryFromLayout } from '../../src/entity/layout-engine/schedule-geometry/schedule-geometry'
import { layoutFromSchedule } from '../../src/entity/layout-engine/schedule-layout/schedule-layout'
import { regionsFromScreen } from '../../src/entity/layout-engine/screen-regions/screen-regions'
import { specTable, type SpecRow } from '../contract/spec-table'

export const rowsOf = (table: string): readonly SpecRow[] => specTable(table).rows

export const rowOf = (table: string, id: string): SpecRow => {
  const row = rowsOf(table).find((one) => one.id === id)
  if (row === undefined) throw new Error(`table ${table} has no row ${id}`)
  return row
}

export const cellOf = (table: string, id: string, column: string): string => {
  const cell = rowOf(table, id).by[column]
  if (cell === undefined) throw new Error(`table ${table} row ${id} has no column ${JSON.stringify(column)}`)
  return cell
}

export const settingIdsIn = (cell: string): readonly string[] => [...new Set(cell.match(/S-\d+/g) ?? [])]

export const pointerIdsIn = (cell: string): readonly string[] => [...new Set(cell.match(/PK-\d+/g) ?? [])]

export const numbersIn = (cell: string): readonly number[] =>
  (cell.replace(/`/g, '').match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number)

// Spec: T-206
export const defaultOf = (settingId: string): number => {
  const found = numbersIn(cellOf('T-206', settingId, '既定'))
  if (found.length === 0) throw new Error(`table T-206 row ${settingId} prints no number in the default column`)
  return found[0]!
}

export interface GrabTaskGroup {
  readonly id: string
  readonly shape: string
  readonly target: string
  readonly anchor: string
  readonly across: string
  readonly down: string
  readonly pointer: string
  readonly settingIds: readonly string[]
}

export const COLUMN_SHAPE = '形'
export const COLUMN_TARGET = '掴む所'
export const COLUMN_ANCHOR = '基準点'
export const COLUMN_ACROSS = '横'
export const COLUMN_DOWN = '縦（帯 ＋ 上下）'
export const COLUMN_POINTER = 'ポインタ（表 T-269）'

// Spec: T-266
export const grabTaskGroups = (): readonly GrabTaskGroup[] =>
  rowsOf('T-266').map((row) => {
    const across = row.by[COLUMN_ACROSS] ?? ''
    const down = row.by[COLUMN_DOWN] ?? ''
    return {
      id: row.id,
      shape: row.by[COLUMN_SHAPE] ?? '',
      target: row.by[COLUMN_TARGET] ?? '',
      anchor: row.by[COLUMN_ANCHOR] ?? '',
      across,
      down,
      pointer: row.by[COLUMN_POINTER] ?? '',
      settingIds: settingIdsIn(`${across} ${down}`),
    }
  })

export const grabTaskGroup = (id: string): GrabTaskGroup => {
  const found = grabTaskGroups().find((one) => one.id === id)
  if (found === undefined) throw new Error(`table T-266 has no row ${id}`)
  return found
}

export const ownerOf = (settingId: string): GrabTaskGroup => {
  const owners = grabTaskGroups().filter((row) => row.settingIds.includes(settingId))
  if (owners.length !== 1) throw new Error(`table T-266 gives ${settingId} ${owners.length} owning rows, not one`)
  return owners[0]!
}

export const grabSettingIds = (): readonly string[] => grabTaskGroups().flatMap((row) => row.settingIds)

type Loose = Record<string, unknown>

const nestedDefaults = (): Loose => {
  const out: Loose = {}
  for (const [key, value] of Object.entries(SETTINGS_DEFAULTS)) {
    const path = key.split('.')
    let into = out
    for (const step of path.slice(0, -1)) {
      into[step] = { ...((into[step] as Loose | undefined) ?? {}) }
      into = into[step] as Loose
    }
    into[path[path.length - 1]!] = value
  }
  return out
}

type Settings = Parameters<typeof layoutFromSchedule>[1]
type Schedule = Parameters<typeof layoutFromSchedule>[0]
type Environment = Parameters<typeof regionsFromScreen>[0]

export const ENVIRONMENT = { width: 2400, height: 900, appHeaderHeight: 56, scrollbarThickness: 8, propertyPanelWidth: 0 } as Environment

const isPlainObject = (value: unknown): value is Loose =>
  value !== null && typeof value === 'object' && !Array.isArray(value)

// Why: a beta settings part is nested (scheduleCanvasElements, scrollPosition ...), so a part names
// only the keys it changes and the rest of the nested object stays.
const mergedDeep = (base: Loose, part: Loose): Loose => {
  const out: Loose = { ...base }
  for (const [key, value] of Object.entries(part)) {
    const under = out[key]
    out[key] = isPlainObject(under) && isPlainObject(value) ? mergedDeep(under, value) : value
  }
  return out
}

export const settingsOf = (part: Loose = {}): Settings =>
  mergedDeep(
    mergedDeep(nestedDefaults(), {
      scrollPosition: {
        type: 'fixed',
        leftEdgeDay: '2026-01-26',
        leftEdgeDayOffsetPercent: 0,
        topEdgeTaskGroupId: 'g0',
        topEdgeTaskGroupOffsetPercent: 0,
      },
      taskPlacementDirection: 'topToBottom',
      scheduleCanvasElements: { isAssigneeLabelVisible: true, isPercentCompleteLabelVisible: true },
      // Why: alpha zoomX 8 at 3.75 px per zoom step (MAPPING.md:121, JDG-3292).
      dayWidthPx: 3.75 * 8,
    }),
    part,
  ) as unknown as Settings

export const PLAN_START = '2026-02-02'

export const isoPlus = (from: string, days: number): string =>
  new Date(new Date(`${from}T00:00:00Z`).getTime() + days * 86400000).toISOString().slice(0, 10)

// Why: callers name days; beta stores a DateTime (JDG-3261). A day on the start side starts the
// working day, a day on the finish side ends it (T00:00:00 would read as the day before, JDG-3342).
const START_SIDE = new Set(['start', 'actualStart', 'resume'])
const FINISH_SIDE = new Set(['finish', 'actualFinish', 'stop', 'deadline'])
const DAY_ONLY = /^\d{4}-\d{2}-\d{2}$/

const asDateTime = (key: string, value: unknown): unknown => {
  if (typeof value !== 'string' || !DAY_ONLY.test(value)) return value
  if (START_SIDE.has(key)) return `${value}T08:00:00`
  if (FINISH_SIDE.has(key)) return `${value}T17:00:00`
  return value
}

// Why: beta writes no null column -- an absent value is an absent key (JDG-3309).
const taskOf = (part: Loose): Loose => {
  const out: Loose = {}
  for (const [key, value] of Object.entries({ uid: 0, ...part })) {
    if (value !== undefined && value !== null) out[key] = asDateTime(key, value)
  }
  return out
}

export const STARTED_UID = 1
export const UNSTARTED_UID = 2
export const DOWNSTREAM_UID = 3

// Why: a milestone stands at one instant, so its finish is its start instant (not that day's end).
const milestoneFinish = (day: string): string => `${day}T08:00:00`

const startedTask = (milestone: boolean, part: Loose = {}): Loose =>
  taskOf({
    uid: STARTED_UID,
    name: 'alpha',
    start: PLAN_START,
    finish: milestone ? milestoneFinish(PLAN_START) : isoPlus(PLAN_START, 24),
    milestone: milestone ? true : undefined,
    percentComplete: 40,
    actualStart: PLAN_START,
    stop: isoPlus(PLAN_START, 8),
    resume: isoPlus(PLAN_START, 12),
    resumeValid: true,
    ...part,
  })

const unstartedTask = (milestone: boolean): Loose =>
  taskOf({
    uid: UNSTARTED_UID,
    name: 'beta',
    start: isoPlus(PLAN_START, 2),
    finish: milestone ? milestoneFinish(isoPlus(PLAN_START, 2)) : isoPlus(PLAN_START, 26),
    milestone: milestone ? true : undefined,
  })

const downstreamTask = (milestone: boolean): Loose =>
  taskOf({
    uid: DOWNSTREAM_UID,
    name: 'gamma',
    start: isoPlus(PLAN_START, 30),
    finish: milestone ? milestoneFinish(isoPlus(PLAN_START, 30)) : isoPlus(PLAN_START, 40),
    milestone: milestone ? true : undefined,
    predecessorLinks: [{ predecessorUid: STARTED_UID, type: 1 }],
  })

// Why: the scene keeps its alpha-era shape names; beta stores them as grs.style.taskShape, with
// endpointSpan renamed dumbbell (RN-108) and a milestone taking milestoneShape (RN-112).
export type ShapeKind = 'rectangle' | 'chevron' | 'arrow' | 'endpointSpan' | 'milestone'

const styleOf = (shapeKind: ShapeKind): Loose => {
  const style = blankTaskStyle(shapeKind === 'milestone') as unknown as Loose
  if (shapeKind === 'milestone') return style
  return { ...style, taskShape: shapeKind === 'endpointSpan' ? 'dumbbell' : shapeKind }
}

const scheduleOf = (tasks: readonly Loose[], shapeKind: ShapeKind, groups: readonly string[]): Schedule =>
  ({
    scheduleDataTimeZone: { utcOffset: '+00:00' },
    tasks: tasks.map((task, at) => ({ ...task, grs: { style: styleOf(shapeKind), taskGroupId: groups[at] } })),
    taskGroups: [...new Set(groups)].map((id, siblingIndex) => ({ id, siblingIndex })),
  }) as unknown as Schedule

export type Geometry = ReturnType<typeof geometryFromLayout>
export type TaskGeometry = Geometry['tasks'][number]
export type GrabSizes = ReturnType<typeof grabSizesOf>

export interface Scene {
  readonly shapeKind: ShapeKind
  readonly geometry: Geometry
  readonly sizes: GrabSizes
  readonly started: TaskGeometry
  readonly unstarted: TaskGeometry
  readonly downstream: TaskGeometry
}

const taskIn = (geometry: Geometry, uid: number): TaskGeometry => {
  const found = geometry.tasks.find((one) => one.taskUid === uid)
  if (found === undefined) throw new Error(`the fixture did not draw Task ${uid}`)
  return found
}

export type GrabSizesOrFault = GrabSizes

const sizesNow = (): GrabSizesOrFault => {
  try {
    return grabSizesOf()
  } catch (cause) {
    return { grabSizesOfThrew: String(cause) } as unknown as GrabSizes
  }
}

export const sizesReady = (sizes: GrabSizes): boolean =>
  (sizes as unknown as Record<string, unknown>)['S-250'] !== undefined

const demandSizes = (sizes: GrabSizes): GrabSizes => {
  if (sizesReady(sizes)) return sizes
  const threw = (sizes as unknown as Record<string, unknown>)['grabSizesOfThrew']
  throw new Error(
    `grabSizesOf() does not carry the table T-266 values yet (S-250 is missing)${threw === undefined ? '' : `; it threw ${String(threw)}`}`,
  )
}

const built = (shapeKind: ShapeKind, groups: readonly string[], part: Loose, startedPart: Loose): Scene => {
  const milestone = shapeKind === 'milestone'
  const settings = settingsOf(part)
  const regions = regionsFromScreen(ENVIRONMENT, settings)
  const schedule = scheduleOf(
    [startedTask(milestone, startedPart), unstartedTask(milestone), downstreamTask(milestone)],
    shapeKind,
    groups,
  )
  const layout = layoutFromSchedule(schedule, settings, regions)
  const selection = selectionWith(emptySelection(), { kind: 'task', uid: STARTED_UID } as never)
  const geometry = geometryFromLayout(schedule, settings, layout, regions, selection, null)
  return {
    shapeKind,
    geometry,
    sizes: sizesNow(),
    started: taskIn(geometry, STARTED_UID),
    unstarted: taskIn(geometry, UNSTARTED_UID),
    downstream: taskIn(geometry, DOWNSTREAM_UID),
  }
}

export const sceneOf = (shapeKind: ShapeKind, part: Loose = {}, startedPart: Loose = {}): Scene =>
  built(shapeKind, ['g0', 'g1', 'g2'], part, startedPart)

export const stackedScene = (shapeKind: ShapeKind, part: Loose = {}, startedPart: Loose = {}): Scene =>
  built(shapeKind, ['g0', 'g0', 'g0'], part, startedPart)

export const PLAN_DAYS = 24

export interface Box {
  readonly left: number
  readonly right: number
  readonly top: number
  readonly bottom: number
  readonly middleX: number
  readonly middleY: number
  readonly width: number
  readonly height: number
}

const boxOfPoints = (given: readonly { readonly x: number; readonly y: number }[]): Box => {
  const points = given.filter((one) => Number.isFinite(one?.x) && Number.isFinite(one?.y))
  if (points.length === 0) throw new Error(`no finite point among ${JSON.stringify(given)}`)
  const xs = points.map((one) => one.x)
  const ys = points.map((one) => one.y)
  const left = Math.min(...xs)
  const right = Math.max(...xs)
  const top = Math.min(...ys)
  const bottom = Math.max(...ys)
  return {
    left,
    right,
    top,
    bottom,
    middleX: (left + right) / 2,
    middleY: (top + bottom) / 2,
    width: right - left,
    height: bottom - top,
  }
}

interface LooseBar {
  readonly form?: string
  readonly points?: readonly { x: number; y: number }[]
  readonly from?: { x: number; y: number }
  readonly to?: { x: number; y: number }
  readonly head?: readonly { x: number; y: number }[]
  readonly dots?: readonly { x: number; y: number }[]
}

export const boxOf = (bar: unknown): Box => {
  if (bar === null || bar === undefined) throw new Error('the fixture drew no shape there')
  const one = bar as LooseBar
  if (Array.isArray(one.points) && one.points.length > 0) return boxOfPoints(one.points)
  const ends = [one.from, one.to, ...(one.head ?? []), ...(one.dots ?? [])].filter(
    (point): point is { x: number; y: number } => point !== undefined && point !== null,
  )
  if (ends.length > 0) return boxOfPoints(ends)
  throw new Error(`a drawn shape with neither points nor ends: ${JSON.stringify(bar)}`)
}

export const boxOfRect = (rect: unknown): Box => {
  const one = rect as { x: number; y: number; width: number; height: number }
  return boxOfPoints([
    { x: one.x, y: one.y },
    { x: one.x + one.width, y: one.y + one.height },
  ])
}

export const planOf = (task: TaskGeometry): unknown => (task as unknown as { readonly plan: unknown }).plan

export const actualOf = (task: TaskGeometry): unknown => (task as unknown as { readonly actual: unknown }).actual

export const dummiesOf = (task: TaskGeometry): readonly { readonly grab: string; readonly ink: unknown }[] =>
  (task as unknown as { readonly dummies?: readonly { grab: string; ink: unknown }[] }).dummies ?? []

export const fadeHandlesOf = (task: TaskGeometry): readonly { readonly x: number; readonly y: number }[] =>
  (task as unknown as { readonly fadeHandles?: readonly { x: number; y: number }[] }).fadeHandles ?? []

export const markerOf = (
  task: TaskGeometry,
): { readonly center: { x: number; y: number }; readonly radius: number } | null =>
  (task as unknown as { readonly marker: { center: { x: number; y: number }; radius: number } | null }).marker ?? null

export const resumeOf = (task: TaskGeometry): { readonly box?: unknown; readonly isUndecided?: boolean } | null =>
  (task as unknown as { readonly resume: { box?: unknown; isUndecided?: boolean } | null }).resume ?? null

export interface Answer {
  readonly grab: string | null
  readonly taskUid: number | null
}

export const answerAt = (
  scene: Scene,
  x: number,
  y: number,
  sizes: GrabSizes = scene.sizes,
  resolving?: string,
): Answer => {
  const hit = itemAtPointer(scene.geometry, x, y, demandSizes(sizes), resolving as never) as
    | { readonly grab?: string; readonly item?: { readonly taskUid?: number } }
    | null
  if (hit === null || hit === undefined) return { grab: null, taskUid: null }
  return { grab: hit.grab ?? null, taskUid: hit.item?.taskUid ?? null }
}

export const grabAt = (scene: Scene, x: number, y: number, sizes: GrabSizes = scene.sizes): string | null =>
  answerAt(scene, x, y, sizes).grab

export const sizesWith = (sizes: GrabSizes, settingId: string, value: number): GrabSizes =>
  ({ ...(sizes as unknown as Loose), [settingId]: value }) as unknown as GrabSizes

export const sizeIn = (sizes: GrabSizes, settingId: string): number | undefined =>
  (sizes as unknown as Record<string, number | undefined>)[settingId]

const PROBE_STEP = 4
const PROBE_MARGIN = 24

export interface Probe {
  readonly x: number
  readonly y: number
}

interface Reach {
  readonly left: number
  readonly right: number
  readonly top: number
  readonly bottom: number
}

const inReach = (at: Probe, reach: Reach): boolean =>
  at.x >= reach.left && at.x <= reach.right && at.y >= reach.top && at.y <= reach.bottom

const markerReachesOf = (scene: Scene): readonly Reach[] => {
  const out: Reach[] = []
  for (const task of [scene.started, scene.unstarted, scene.downstream]) {
    const marker = markerOf(task) as { center: { x: number; y: number }; radius: number; standsOffX?: number } | null
    if (marker === null) continue
    const reach = marker.radius + defaultOf('S-284')
    out.push({
      left: Math.min(marker.standsOffX ?? marker.center.x - reach, marker.center.x - reach),
      right: marker.center.x + reach,
      top: marker.center.y - reach,
      bottom: marker.center.y + reach,
    })
  }
  return out
}

// Spec: GA-18, GA-19, S-285
// Why: the successor's marker stands over the line head's S-285 margin, so a lattice probe there
// Why: sits in both grabs; it moves onto the head's tip row, where only the head margin answers.
const offContestedHead = (scene: Scene): ((at: Probe) => Probe) => {
  const markers = markerReachesOf(scene)
  const margin = defaultOf('S-285')
  const lines = scene.geometry.dependencies as unknown as readonly { readonly head?: readonly Probe[] }[]
  const heads = lines
    .map((line) => line.head ?? [])
    .filter((head) => head.length > 0)
    .map((head) => {
      const box = boxOfPoints(head)
      const reach = { left: box.left - margin, right: box.right + margin, top: box.top - margin, bottom: box.bottom + margin }
      return { reach, tipY: head[0]!.y }
    })
  return (at) => {
    if (!markers.some((reach) => inReach(at, reach))) return at
    const head = heads.find((one) => inReach(at, one.reach))
    return head === undefined ? at : { x: at.x, y: head.tipY }
  }
}

export const probesOf = (scene: Scene): readonly Probe[] => {
  const boxes: Box[] = []
  for (const task of [scene.started, scene.unstarted, scene.downstream]) {
    for (const bar of [planOf(task), actualOf(task)]) {
      if (bar !== null && bar !== undefined) boxes.push(boxOf(bar))
    }
  }
  if (boxes.length === 0) throw new Error('the fixture drew no shape at all')
  const left = Math.min(...boxes.map((one) => one.left)) - PROBE_MARGIN
  const right = Math.max(...boxes.map((one) => one.right)) + PROBE_MARGIN
  const top = Math.min(...boxes.map((one) => one.top)) - PROBE_MARGIN
  const bottom = Math.max(...boxes.map((one) => one.bottom)) + PROBE_MARGIN
  const placed = offContestedHead(scene)
  const out: Probe[] = []
  for (let y = top; y <= bottom; y += PROBE_STEP) {
    for (let x = left; x <= right; x += PROBE_STEP) out.push(placed({ x, y }))
  }
  // Why: a dummy's grab can be thinner than PROBE_STEP once CR-553 shrank the band, so the grid
  // also runs one row of probes through the middle of every drawn dummy.
  for (const task of [scene.started, scene.unstarted, scene.downstream]) {
    for (const dummy of dummiesOf(task)) {
      const ink = dummy.ink as { readonly y?: number; readonly height?: number }
      if (!Number.isFinite(ink?.y) || !Number.isFinite(ink?.height)) continue
      const y = (ink.y as number) + (ink.height as number) / 2
      for (let x = left; x <= right; x += PROBE_STEP) out.push({ x, y })
    }
  }
  return out
}

export interface Change {
  readonly at: Probe
  readonly before: string | null
  readonly after: string | null
}

export const changesUnder = (scene: Scene, probes: readonly Probe[], sizes: GrabSizes): readonly Change[] => {
  const out: Change[] = []
  for (const at of probes) {
    const before = grabAt(scene, at.x, at.y)
    const after = grabAt(scene, at.x, at.y, sizes)
    if (before !== after) out.push({ at, before, after })
  }
  return out
}
