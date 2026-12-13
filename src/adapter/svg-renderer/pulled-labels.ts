// File: SvgRenderer: a label whose start is off the lanes' left edge, pulled to that edge behind its mark (FR-109).
// @unit      UF-248  (docs/spec/05-07-design.md, table T-075)
// @component SvgRenderer, layer Adapter (table T-062)
// @purity    pure

import type { DrawnSettings } from '../../entity/document-model/document-settings/document-settings'
import type { ScheduleGeometry } from '../../entity/layout-engine/schedule-geometry/schedule-geometry'
import type { ScheduleLayout } from '../../entity/layout-engine/schedule-layout/schedule-layout'
import type { ScreenRect } from '../../entity/layout-engine/screen-regions/screen-regions'
import { barBoxOf, isCulled, resumeSvg, type TaskFiguresInput } from './schedule-task-figures'
import { figureKey, pointsOf, rounded } from './svg-renderer'

type Placed = ScheduleLayout['placements'][number]
type TaskGeometry = ScheduleGeometry['tasks'][number]
type LabelPull = NonNullable<TaskGeometry['labelPull']>

export interface PulledLabel {
  readonly start: number
  readonly nameX: number
  readonly markerLeft: number | null
  readonly assigneeShift: number
  readonly mark: readonly { readonly x: number; readonly y: number }[] | null
}

export type PulledFiguresInput = Pick<TaskFiguresInput,
  'geometry' | 'settings' | 'themed' | 'placedOf' | 'isOffScreenSkipped' | 'drawnFrom' | 'drawnTo' | 'drawnLeftOf' | 'drawnRightOf'> & {
  readonly pullEdge: number
}

export interface PulledFigures {
  readonly geometry: ScheduleGeometry
  readonly markParts: readonly string[]
  readonly markPartsPinned: readonly string[]
  readonly resumeParts: readonly string[]
  readonly resumePartsPinned: readonly string[]
}

interface Pulling {
  readonly drawn: TaskGeometry
  readonly placed: Placed
  readonly mark: PulledLabel['mark']
}

// Spec: IMPS-2034, IMPS-2035, IMPS-2036, IMPS-2037, IMPS-2043, IMPS-2041
// Why: the start T-273 reads is replaced by edge + width, which equals the start where the pull begins: no jump.
/** @purity pure */
export function pulledLabelOf(pull: LabelPull, edge: number): PulledLabel | null {
  const start = edge + pull.width
  if (pull.start >= start || pull.end <= edge) return null
  const tip = edge + pull.mark.inset
  const half = pull.mark.height / 2
  const far = tip + pull.mark.width
  return {
    start,
    nameX: Math.max(start + pull.lead, pull.nameFloor),
    markerLeft: pull.markerOffset === null ? null : start + pull.markerOffset,
    assigneeShift: pull.assigneeAnchor === null ? 0 : start - pull.assigneeAnchor,
    mark: pull.start < edge
      ? [{ x: tip, y: pull.mark.middleY }, { x: far, y: pull.mark.middleY - half }, { x: far, y: pull.mark.middleY + half }]
      : null,
  }
}

/** @purity pure */
function pulledTaskOf(task: TaskGeometry, pulled: PulledLabel): TaskGeometry {
  const label = task.label === null ? null : { ...task.label, x: pulled.nameX }
  const assigneeLabel = task.assigneeLabel === null
    ? null
    : { ...task.assigneeLabel, x: task.assigneeLabel.x + pulled.assigneeShift }
  const marker = task.marker === null || pulled.markerLeft === null
    ? task.marker
    : { ...task.marker, center: { x: pulled.markerLeft + task.marker.radius, y: task.marker.center.y }, standsOffX: pulled.start }
  return { ...task, label, assigneeLabel, marker }
}

/** @purity pure */
function spanOf(task: TaskGeometry, placed: Placed): { readonly left: number; readonly right: number } {
  const boxes: ScreenRect[] = [barBoxOf(placed)]
  if (task.label !== null) boxes.push(task.label)
  if (task.assigneeLabel !== null) boxes.push(task.assigneeLabel)
  if (task.marker !== null) {
    const { center, radius } = task.marker
    boxes.push({ x: center.x - radius, y: center.y - radius, width: radius * 2, height: radius * 2 })
  }
  return {
    left: Math.min(...boxes.map(/** @purity pure */ (box) => box.x)),
    right: Math.max(...boxes.map(/** @purity pure */ (box) => box.x + box.width)),
  }
}

/** @purity pure */
function laneKeyOf(placed: Placed): string {
  return `${placed.taskGroupId}|${placed.stack}`
}

// Spec: IMPS-2039, IMPS-2052, LF-19
/** @purity pure */
function isReaching(one: Pulling, lefts: ReadonlyMap<string, readonly { readonly uid: number; readonly left: number }[]>,
                    edge: number): boolean {
  const right = Math.max(edge, one.drawn.label === null ? edge : one.drawn.label.x + one.drawn.label.width,
    one.drawn.marker === null ? edge : one.drawn.marker.center.x + one.drawn.marker.radius)
  return (lefts.get(laneKeyOf(one.placed)) ?? []).some(/** @purity pure */ (other) =>
    other.uid !== one.drawn.taskUid && other.left > edge && other.left <= right)
}

// Spec: IMPS-2043, IMPS-1725, ZO-5
/** @purity pure */
function markSvg(points: NonNullable<PulledLabel['mark']>, uid: number, fontSize: number,
                 settings: DrawnSettings, themed: (specTableRowId: string) => string): string {
  return (
    `<polygon points="${pointsOf(points)}" fill="${themed('S-168')}" stroke="${themed('S-169')}"` +
    ` stroke-width="${rounded(fontSize * settings.labelHaloOfFont)}" stroke-linejoin="round" paint-order="stroke"` +
    `${figureKey(`task-${uid}-pulled-mark`)}/>`
  )
}

// Spec: IMPS-2039, IMPS-2043, IMPS-1728
// Why: the resume icon is no part of the label (IMPS-2034), so it stays while IMPS-2039 keeps the label out.
/** @purity pure */
function drawnPullOf(one: Pulling, isReaching: boolean, input: PulledFiguresInput): { readonly task: TaskGeometry; readonly part: string | null } {
  const { settings, themed } = input
  const uid = one.drawn.taskUid
  if (!isReaching) {
    return { task: one.drawn, part: one.mark === null ? null : markSvg(one.mark, uid, one.placed.labelFontSize, settings, themed) }
  }
  const hidden = { ...one.drawn, label: null, assigneeLabel: null, marker: null, resume: null }
  const resume = one.drawn.marker === null || one.drawn.resume === null
    ? null
    : resumeSvg(one.drawn.resume, themed('S-161'), settings, `task-${uid}-resume`)
  return { task: hidden, part: resume }
}

// Spec: IMPS-2034, IMPS-2038, IMPS-2039, IMPS-2040, IMPS-2041, IMPS-2042, IMPS-2043, IMPS-2052, FR-109
// Trap: once IMPS-2051 lays out in document coordinates, pullEdge must be in them too, and the pulled fragment
// is still rebuilt on each frame its place moves though IMPS-2053 moves the rest by a translation (IMPS-2038).
/** @purity pure */
export function pulledFiguresOf(input: PulledFiguresInput): PulledFigures {
  const { geometry, placedOf, pullEdge } = input
  const lefts = new Map<string, { readonly uid: number; readonly left: number }[]>()
  const pulling: Pulling[] = []
  for (const task of geometry.tasks) {
    const placed = placedOf.get(task.taskUid)
    if (placed === undefined || isCulled(barBoxOf(placed), input)) continue
    const pulled = task.labelPull == null ? null : pulledLabelOf(task.labelPull, pullEdge)
    const drawn = pulled === null ? task : pulledTaskOf(task, pulled)
    const lane = lefts.get(laneKeyOf(placed)) ?? []
    if (lane.length === 0) lefts.set(laneKeyOf(placed), lane)
    lane.push({ uid: task.taskUid, left: spanOf(drawn, placed).left })
    if (pulled !== null) pulling.push({ drawn, placed, mark: pulled.mark })
  }
  const out = { markParts: [] as string[], markPartsPinned: [] as string[], resumeParts: [] as string[], resumePartsPinned: [] as string[] }
  if (pulling.length === 0) return { geometry, ...out }
  const replaced = new Map<number, TaskGeometry>()
  for (const one of pulling) {
    const reaching = isReaching(one, lefts, pullEdge)
    const drawn = drawnPullOf(one, reaching, input)
    replaced.set(one.drawn.taskUid, drawn.task)
    const isPinned = geometry.pinnedBand?.pinnedTaskUids.has(one.drawn.taskUid) === true
    const parts = reaching ? (isPinned ? out.resumePartsPinned : out.resumeParts) : (isPinned ? out.markPartsPinned : out.markParts)
    if (drawn.part !== null) parts.push(drawn.part)
  }
  const tasks = geometry.tasks.map(/** @purity pure */ (task) => replaced.get(task.taskUid) ?? task)
  return { geometry: { ...geometry, tasks }, ...out }
}
