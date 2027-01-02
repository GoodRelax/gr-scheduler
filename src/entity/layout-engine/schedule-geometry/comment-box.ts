// File: ScheduleGeometry: the comment box: its wrapped text, its body box and its leader line (FR-097).
// @unit      UF-148  (docs/spec/05-07-design.md, table T-075)
// @component ScheduleGeometry, layer layoutEngine (table T-062)
// @purity    pure

import type { DrawnSettings } from '../../document-model/document-settings/document-settings'
import {
  COLUMN_SHAPES,
  dayOf,
  instantOf,
  textOfDayStart,
  type CommentBox,
  type LeaderTarget,
  type ScheduleData,
} from '../../document-model/schedule/schedule'
import { charUnits, labelWidth, xOfInstant, type LayoutInView } from '../schedule-layout/schedule-layout'
import { drawnAnnotationNumber, opacityOf } from './highlight-box'
import {
  point,
  type BarGeometry,
  type CommentGeometry,
  type HighlightGeometry,
  type Path,
  type Point,
  type TaskGeometry,
} from './schedule-geometry'

// Spec: GR-14, LF-17, IMPS-850, IMPS-851
// Why: the nearest of the four corners, chosen per axis against the body's middle (a tie takes left and bottom, the
// offset's own corner); an anchor inside the body, edges included, has no leader -- any corner would cross the text.
/** @purity pure */
export function leaderOf(comment: CommentGeometry): Path | null {
  const { anchor, body } = comment
  const right = body.x + body.width
  const bottom = body.y + body.height
  const isInside = anchor.x >= body.x && anchor.x <= right && anchor.y >= body.y && anchor.y <= bottom
  if (isInside) return null
  const x = anchor.x > body.x + body.width / 2 ? right : body.x
  const y = anchor.y < body.y + body.height / 2 ? body.y : bottom
  return [anchor, point(x, y)]
}

export type AnchorSnapPoint = Extract<LeaderTarget, { readonly type: 'task' }>['snapPoint']
export type AnchorTaskFigure = Extract<LeaderTarget, { readonly type: 'task' }>['snapPart']

// Why: read from the generated column shapes, in AT-167's order: a tie between two points takes the earlier one.
// The casts hold because the generator prints each union and its choices from the same erd.json values.
const SNAP_POINTS = (COLUMN_SHAPES.LeaderTarget['snapPoint']?.choices ?? []) as readonly AnchorSnapPoint[]
const TASK_FIGURES = (COLUMN_SHAPES.LeaderTarget['snapPart']?.choices ?? []) as readonly AnchorTaskFigure[]

export type AnchorTarget =
  | {
      readonly kind: 'task'
      readonly taskUid: number
      readonly taskFigure: AnchorTaskFigure
      readonly taskGroupId: string | null
      readonly snapPoint: AnchorSnapPoint
    }
  | { readonly kind: 'highlightBox'; readonly highlightBoxId: string; readonly snapPoint: AnchorSnapPoint }

export interface AnchorSnap {
  readonly target: AnchorTarget
  readonly at: Point
}

interface FigureBox {
  readonly left: number
  readonly top: number
  readonly right: number
  readonly bottom: number
}

/** @purity pure */
function figureBoxOf(figure: BarGeometry): FigureBox | null {
  if (figure.form === 'line') {
    const half = figure.strokeWidth / 2
    return {
      left: Math.min(figure.from.x, figure.to.x),
      right: Math.max(figure.from.x, figure.to.x),
      top: Math.min(figure.from.y, figure.to.y) - half,
      bottom: Math.max(figure.from.y, figure.to.y) + half,
    }
  }
  if (figure.points.length === 0) return null
  const xs = figure.points.map((one) => one.x)
  const ys = figure.points.map((one) => one.y)
  return { left: Math.min(...xs), top: Math.min(...ys), right: Math.max(...xs), bottom: Math.max(...ys) }
}

// Spec: LF-15
// Why: a milestone's corners stand halfway between two side midpoints, so on a diamond all eight lie on the shape.
/** @purity pure */
function snapPointOn(box: FigureBox, snapPoint: AnchorSnapPoint, isMilestone: boolean): Point {
  const middleX = (box.left + box.right) / 2
  const middleY = (box.top + box.bottom) / 2
  const inset = isMilestone ? 0.5 : 0
  const leftX = box.left + (middleX - box.left) * inset
  const rightX = box.right - (box.right - middleX) * inset
  const topY = box.top + (middleY - box.top) * inset
  const bottomY = box.bottom - (box.bottom - middleY) * inset
  switch (snapPoint) {
    case 'topLeftCorner':
      return point(leftX, topY)
    case 'topMiddle':
      return point(middleX, box.top)
    case 'topRightCorner':
      return point(rightX, topY)
    case 'rightMiddle':
      return point(box.right, middleY)
    case 'bottomRightCorner':
      return point(rightX, bottomY)
    case 'bottomMiddle':
      return point(middleX, box.bottom)
    case 'bottomLeftCorner':
      return point(leftX, bottomY)
    case 'leftMiddle':
      return point(box.left, middleY)
  }
}

/** @purity pure */
function figureOf(task: TaskGeometry, figure: AnchorTaskFigure): BarGeometry | null {
  if (figure === 'actualBar') return task.actual
  if (figure === 'milestoneMark') return task.milestoneFigure
  return task.shapeKind === 'milestone' ? null : task.plan
}

// Spec: LF-15, GR-14, AR-5
/** @purity pure */
export function anchorSnapsOf(
  tasks: readonly TaskGeometry[],
  highlights: readonly HighlightGeometry[],
): readonly AnchorSnap[] {
  const out: AnchorSnap[] = []
  for (const task of tasks) {
    for (const taskFigure of TASK_FIGURES) {
      const drawn = figureOf(task, taskFigure)
      const box = drawn === null ? null : figureBoxOf(drawn)
      if (box === null) continue
      const taskGroupId = task.taskGroupId ?? null
      for (const snapPoint of SNAP_POINTS) {
        out.push({
          target: { kind: 'task', taskUid: task.taskUid, taskFigure, taskGroupId, snapPoint },
          at: snapPointOn(box, snapPoint, taskFigure === 'milestoneMark'),
        })
      }
    }
  }
  for (const highlight of highlights) {
    const { x, y, width, height } = highlight.box
    const box = { left: x, top: y, right: x + width, bottom: y + height }
    for (const snapPoint of SNAP_POINTS) {
      out.push({
        target: { kind: 'highlightBox', highlightBoxId: highlight.id, snapPoint },
        at: snapPointOn(box, snapPoint, false),
      })
    }
  }
  return out
}

// Spec: LF-15, IMPS-838
/** @purity pure */
export function freeAnchorPointOf(
  layout: LayoutInView,
  instant: number,
  taskGroupId: string,
  bandFraction: number | null,
): Point | null {
  const taskGroup = layout.taskGroups.find((one) => one.taskGroupId === taskGroupId)
  if (taskGroup === undefined) return null
  const fraction = bandFraction === null || !Number.isFinite(bandFraction) ? 0.5 : Math.min(1, Math.max(0, bandFraction))
  return point(xOfInstant(layout, instant), taskGroup.y + taskGroup.height * fraction)
}

// Spec: IMPS-833, FR-019
// Why: the inverse of freeAnchorPointOf: where each task-snapped tip is drawn, in percent of its task's band, so a
// delete frees the tip where the person saw it; the use case runs no layout (JDG-4124).
/** @purity pure */
export function drawnTipLanePercentsOf(
  schedule: ScheduleData,
  layout: LayoutInView,
  comments: readonly CommentGeometry[],
): ReadonlyMap<CommentBox['id'], number> {
  const anchorOf = new Map(comments.map((one) => [one.id, one.anchor]))
  const taskGroupOf = new Map((schedule.tasks ?? []).map((task) => [task.uid, task.grs.taskGroupId]))
  const bandOf = new Map(layout.taskGroups.map((one) => [one.taskGroupId, one]))
  const out = new Map<CommentBox['id'], number>()
  for (const box of schedule.commentBoxes ?? []) {
    if (box.leaderTarget.type !== 'task') continue
    const anchor = anchorOf.get(box.id)
    const band = bandOf.get(taskGroupOf.get(box.leaderTarget.taskUid) ?? '')
    if (anchor === undefined || band === undefined || !(band.height > 0)) continue
    out.set(box.id, Math.min(PERCENT, Math.max(0, ((anchor.y - band.y) / band.height) * PERCENT)))
  }
  return out
}

export interface AnchorSurroundings {
  readonly schedule: ScheduleData
  readonly layout: LayoutInView
  readonly snaps: readonly AnchorSnap[]
}

const PERCENT = 100

// Spec: LF-15, FR-019, NG-7, AT-218, IMPS-832
// Why: the one formula for where a tip stands, read by the drawing and the drag; an undrawn target answers null.
/** @purity pure */
export function commentAnchorPointOf(around: AnchorSurroundings, box: CommentBox): Point | null {
  const leader = box.leaderTarget
  if (leader.type === 'freePoint') {
    const instant = freePointInstantOf(around, leader.dateTime)
    const fraction = leader.taskGroupTopOffsetPercent / PERCENT
    return instant === null ? null : freeAnchorPointOf(around.layout, instant, leader.taskGroupId, fraction)
  }
  const target = targetOf(leader)
  return isHeldTarget(around.schedule, target) ? targetPointOf(around.snaps, target, null) : null
}

// Spec: IMPS-830, IMPS-2051, FR-019, JDG-320
// Why: an unreadable date-time stands at the start date, else at firstLaidDay; with neither no day is there, so the
// box is not drawn. The drag reads the instant back through commentAnchorPointOf, so it grabs only what is drawn.
/** @purity pure */
function freePointInstantOf(around: Pick<AnchorSurroundings, 'schedule' | 'layout'>, dateTime: string): number | null {
  const instant = instantOf(dateTime)
  if (instant !== null) return instant
  const day = dayOf(around.schedule.project?.startDate) ?? around.layout.firstLaidDay ?? null
  return day === null ? null : instantOf(textOfDayStart(day))
}

type HeldTarget =
  | {
      readonly kind: 'task'
      readonly taskUid: number
      readonly taskFigure: AnchorTaskFigure
      readonly snapPoint: AnchorSnapPoint
    }
  | { readonly kind: 'highlightBox'; readonly highlightBoxId: string; readonly snapPoint: AnchorSnapPoint }

// Spec: IMPS-832
/** @purity pure */
function targetOf(leader: Exclude<LeaderTarget, { readonly type: 'freePoint' }>): HeldTarget {
  if (leader.type === 'task') {
    return { kind: 'task', taskUid: leader.taskUid, taskFigure: leader.snapPart, snapPoint: leader.snapPoint }
  }
  return { kind: 'highlightBox', highlightBoxId: leader.highlightBoxId, snapPoint: leader.snapPoint }
}

/** @purity pure */
function isHeldTarget(schedule: ScheduleData, target: HeldTarget): boolean {
  return target.kind === 'task'
    ? (schedule.tasks ?? []).some((one) => one.uid === target.taskUid)
    : (schedule.highlightBoxes ?? []).some((one) => one.id === target.highlightBoxId)
}

// Spec: LF-15
// Why: a task drawn in several task groups stands in the band the tip snapped in, else the first drawn.
/** @purity pure */
function targetPointOf(snaps: readonly AnchorSnap[], target: HeldTarget, taskGroupId: string | null): Point | null {
  let first: Point | null = null
  for (const snap of snaps) {
    const one = snap.target
    if (one.snapPoint !== target.snapPoint) continue
    if (one.kind === 'highlightBox') {
      if (target.kind === 'highlightBox' && one.highlightBoxId === target.highlightBoxId) return snap.at
      continue
    }
    if (target.kind !== 'task' || one.taskUid !== target.taskUid || one.taskFigure !== target.taskFigure) continue
    if (one.taskGroupId === taskGroupId) return snap.at
    first ??= snap.at
  }
  return first
}

// Spec: IMPS-1027, IMPS-1028
/** @purity pure */
function wrappedLines(text: string, limit: number): readonly string[] {
  const out: string[] = []
  for (const paragraph of text.replace(/\r\n?/g, '\n').split('\n')) {
    let line = ''
    let units = 0
    for (const character of paragraph) {
      const width = charUnits(character)
      if (units + width > limit && line !== '') {
        out.push(line)
        line = ''
        units = 0
      }
      line += character
      units += width
    }
    out.push(line)
  }
  return out
}

// Spec: IMPS-1027, IMPS-1029, FR-093
// Why: an empty or null text estimates 0 wide, so it takes the box's own font size as its floor, never one full-width
// character: that one is scaled by S-650 and would move the floor with the coefficient (IMPS-1029).
/** @purity pure */
function textWidthOf(lines: readonly string[], fontSize: number, settings: DrawnSettings): number {
  let widest = 0
  for (const line of lines) widest = Math.max(widest, labelWidth(line, fontSize, settings))
  return widest === 0 ? fontSize : widest
}

// Spec: FR-019, FR-097, IMPS-827, IMPS-837, IMPS-803, IMPS-1027, IMPS-1030, IMPS-1032, IMPS-853, IMPS-855, TV-4
/** @purity pure */
export function commentGeometry(
  schedule: ScheduleData,
  settings: DrawnSettings,
  layout: LayoutInView,
  snaps: readonly AnchorSnap[],
): readonly CommentGeometry[] {
  const out: CommentGeometry[] = []
  const around = { schedule, layout, snaps }
  for (const box of schedule.commentBoxes ?? []) {
    const anchor = commentAnchorPointOf(around, box)
    if (anchor === null) continue
    const lines = wrappedLines(box.text ?? '', settings.commentBoxWrapWidthInHalfWidthChars)
    const offset = box.bodyOffsetPx
    const fontSize = drawnAnnotationNumber(box.style.font.sizePx, 'S-624')
    const pad = settings.commentBoxPadPx
    const width = textWidthOf(lines, fontSize, settings) + 2 * pad
    const height = lines.length * fontSize + 2 * pad
    out.push({
      id: box.id,
      anchor,
      body: {
        x: anchor.x + offset.dx,
        y: anchor.y + offset.dy - height,
        width,
        height,
      },
      lines,
      fontSize,
      strokeWidthPx: drawnAnnotationNumber(box.style.stroke?.widthPx, 'S-374'),
      fillOpacity: opacityOf(box.style.fill),
      strokeColor: box.style.stroke?.color ?? null,
      fillColor: box.style.fill.color,
      textColor: box.style.font.color,
    })
  }
  return out
}
