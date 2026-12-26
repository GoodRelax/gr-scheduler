// File: SvgRenderer: a label whose start is off the lanes' left edge, pulled to that edge behind its mark (FR-109).
// @unit      UF-248  (docs/spec/05-07-design.md, table T-075)
// @component SvgRenderer, layer Adapter (table T-062)
// @purity    pure

import type { DrawnSettings } from '../../entity/document-model/document-settings/document-settings'
import type { DrawnGeometry } from '../../entity/layout-engine/schedule-geometry/schedule-geometry'
import type { ScheduleLayout } from '../../entity/layout-engine/schedule-layout/schedule-layout'
import type { ScreenRect, ScreenRegions } from '../../entity/layout-engine/screen-regions/screen-regions'
import { barBoxOf, isCulled, resumeSvg, type TaskFiguresInput } from './schedule-task-figures'
import { drawnBoundsOf, figureKey, pointsOf, rounded } from './svg-renderer'

type Placed = ScheduleLayout['placements'][number]
type TaskGeometry = DrawnGeometry['tasks'][number]
type LabelPull = NonNullable<TaskGeometry['labelPull']>
type Drawn = NonNullable<TaskGeometry['pulled']>

export interface PulledLabel {
  readonly nameX: number | null
  readonly markerLeft: number | null
  readonly assigneeX: number | null
  readonly mark: Drawn['mark']
  readonly markBox: ScreenRect
}

export type PulledGeometryInput = Pick<TaskFiguresInput,
  'geometry' | 'placedOf' | 'isOffScreenSkipped' | 'drawnFrom' | 'drawnTo' | 'drawnLeftOf' | 'drawnRightOf'> & {
  readonly pullEdge: number
}

export type PulledFiguresInput = PulledGeometryInput & Pick<TaskFiguresInput, 'settings' | 'themed'>

export interface PulledFigures {
  readonly geometry: DrawnGeometry
  readonly markParts: readonly string[]
  readonly markPartsPinned: readonly string[]
  readonly resumeParts: readonly string[]
  readonly resumePartsPinned: readonly string[]
}

interface Pulling {
  readonly drawn: TaskGeometry
  readonly placed: Placed
  readonly pulled: PulledLabel
}

// Spec: IMPS-2034, IMPS-2035, IMPS-2036, IMPS-2037, IMPS-2043, IMPS-2041
// Why: each part starts where its replaced end meets the pull position, so neither part jumps (IMPS-2035).
/** @purity pure */
export function pulledLabelOf(pull: LabelPull, edge: number): PulledLabel | null {
  if (pull.drawnEnd <= edge) return null
  const position = edge + pull.offset
  const isNamePulled = pull.anchor < position + pull.assigneeRoom
  const isAssigneePulled = pull.assigneeLeft !== null && pull.assigneeLeft < position
  if (!isNamePulled && !isAssigneePulled) return null
  const anchor = position + pull.assigneeRoom
  const tip = edge + pull.mark.inset
  const { width, height, middleY } = pull.mark
  return {
    nameX: isNamePulled ? Math.max(anchor + pull.lead, pull.nameFloor) : null,
    markerLeft: isNamePulled && pull.markerOffset !== null ? anchor + pull.markerOffset : null,
    assigneeX: isAssigneePulled ? position : null,
    mark: pull.referenceStart < edge
      ? [{ x: tip, y: middleY }, { x: tip + width, y: middleY - height / 2 }, { x: tip + width, y: middleY + height / 2 }]
      : null,
    markBox: { x: tip, y: middleY - height / 2, width, height },
  }
}

// Spec: IMPS-2035, IMPS-2072
/** @purity pure */
function pulledTaskOf(task: TaskGeometry, pulled: PulledLabel): TaskGeometry {
  const label = task.label === null || pulled.nameX === null ? task.label : { ...task.label, x: pulled.nameX }
  const assigneeLabel = task.assigneeLabel === null || pulled.assigneeX === null
    ? task.assigneeLabel
    : { ...task.assigneeLabel, x: pulled.assigneeX }
  const shift = task.marker === null || pulled.markerLeft === null ? 0 : pulled.markerLeft + task.marker.radius - task.marker.center.x
  const marker = task.marker === null || shift === 0
    ? task.marker
    : { ...task.marker, center: { x: task.marker.center.x + shift, y: task.marker.center.y },
        ...(task.marker.standsOffX === undefined ? {} : { standsOffX: task.marker.standsOffX + shift }) }
  return {
    ...task, label, assigneeLabel, marker,
    pulled: {
      mark: pulled.mark,
      markBox: pulled.mark === null ? null : pulled.markBox,
      isNamePulled: pulled.nameX !== null,
      isAssigneePulled: pulled.assigneeX !== null && assigneeLabel !== null,
      isHidden: false,
    },
  }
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
function stackTierKeyOf(placed: Placed): string {
  return `${placed.taskGroupId}|${placed.stack}`
}

// Spec: IMPS-2039, IMPS-2052, LF-19, IMPS-2102
/** @purity pure */
function isReaching(one: Pulling, lefts: ReadonlyMap<string, readonly { readonly uid: number; readonly left: number }[]>,
                    edge: number): boolean {
  const label = one.drawn.label
  const right = Math.max(edge, label === null ? edge : label.x + label.width)
  return (lefts.get(stackTierKeyOf(one.placed)) ?? []).some(/** @purity pure */ (other) =>
    other.uid !== one.drawn.taskUid && other.left > edge && other.left <= right)
}

// Spec: IMPS-2034, IMPS-2038, IMPS-2039, IMPS-2040, IMPS-2041, IMPS-2042, IMPS-2052, IMPS-2072, FR-109
// Why: a geometry already pulled to this edge comes back as it is, so the frame and its picture pull once.
// Trap: pull only a geometry already moved to the view (geometryInView moves labelPull too), as pullEdge is a view x;
// pulled in document coordinates (IMPS-2051), the labels would stick to the document's edge, not the view's (IMPS-2038).
/** @purity pure */
export function pulledGeometryOf(input: PulledGeometryInput): DrawnGeometry {
  const { geometry, placedOf, pullEdge } = input
  if (geometry.pulledTo === pullEdge) return geometry
  const lefts = new Map<string, { readonly uid: number; readonly left: number }[]>()
  const pulling: Pulling[] = []
  for (const task of geometry.tasks) {
    const placed = placedOf.get(task.taskUid)
    if (placed === undefined || isCulled(barBoxOf(placed), input)) continue
    const pulled = task.labelPull == null ? null : pulledLabelOf(task.labelPull, pullEdge)
    const drawn = pulled === null ? task : pulledTaskOf(task, pulled)
    const stackTier = lefts.get(stackTierKeyOf(placed)) ?? []
    if (stackTier.length === 0) lefts.set(stackTierKeyOf(placed), stackTier)
    stackTier.push({ uid: task.taskUid, left: spanOf(drawn, placed).left })
    if (pulled !== null) pulling.push({ drawn, placed, pulled })
  }
  const hidden: Drawn = { mark: null, markBox: null, isNamePulled: false, isAssigneePulled: false, isHidden: true }
  const replaced = new Map(pulling.map(/** @purity pure */ (one) => [one.drawn.taskUid, isReaching(one, lefts, pullEdge)
    ? { ...one.drawn, label: null, assigneeLabel: null, marker: null, pulled: hidden }
    : one.drawn]))
  const tasks = geometry.tasks.map(/** @purity pure */ (task) => replaced.get(task.taskUid) ?? task)
  return { ...geometry, tasks, pulledTo: pullEdge }
}

/** @purity pure */
export function placedOfLayout(layout: ScheduleLayout): ReadonlyMap<number, Placed> {
  return new Map(layout.placements.map(/** @purity pure */ (one) => [one.taskUid, one]))
}

// Spec: IMPS-2034, IMPS-2041, DA-7, IMPS-2072
// Why: the frame pulls with the screen picture's own edge and culling, so a press meets the labels where they are drawn.
/** @purity pure */
export function screenPulledGeometryOf(geometry: DrawnGeometry, layout: ScheduleLayout, regions: ScreenRegions): DrawnGeometry {
  const area = regions.taskGroupLanes
  return pulledGeometryOf({ geometry, placedOf: placedOfLayout(layout), pullEdge: area.x, ...drawnBoundsOf(area, 'screen') })
}

// Spec: IMPS-2043, IMPS-1725, ZO-5
/** @purity pure */
function markSvg(points: NonNullable<Drawn['mark']>, uid: number, fontSize: number,
                 settings: DrawnSettings, themed: (specTableRowId: string) => string): string {
  return (
    `<polygon points="${pointsOf(points)}" fill="${themed('S-168')}" stroke="${themed('S-169')}"` +
    ` stroke-width="${rounded(fontSize * settings.labelHaloOfFont)}" stroke-linejoin="round" paint-order="stroke"` +
    `${figureKey(`task-${uid}-pulled-mark`)}/>`
  )
}

// Spec: IMPS-2039, IMPS-2043, IMPS-1728, ZO-3, ZO-5
// Why: the resume icon is no part of the label (IMPS-2034), so it stays while IMPS-2039 keeps the label out.
/** @purity pure */
export function pulledFiguresOf(input: PulledFiguresInput): PulledFigures {
  const { settings, themed, placedOf } = input
  const geometry = pulledGeometryOf(input)
  const out = { markParts: [] as string[], markPartsPinned: [] as string[], resumeParts: [] as string[], resumePartsPinned: [] as string[] }
  for (const task of geometry.tasks) {
    const placed = placedOf.get(task.taskUid)
    if (task.pulled === undefined || placed === undefined) continue
    const uid = task.taskUid
    const isPinned = geometry.pinnedBand?.pinnedTaskUids.has(uid) === true
    if (task.pulled.isHidden && task.resume !== null) {
      (isPinned ? out.resumePartsPinned : out.resumeParts).push(resumeSvg(task.resume, themed('S-161'), settings, `task-${uid}-resume`))
    }
    if (task.pulled.mark !== null) {
      (isPinned ? out.markPartsPinned : out.markParts).push(markSvg(task.pulled.mark, uid, placed.labelFontSize, settings, themed))
    }
  }
  return { geometry, ...out }
}
