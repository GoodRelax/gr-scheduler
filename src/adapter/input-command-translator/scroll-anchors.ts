// File: InputCommandTranslator: comment box anchors and scroll anchors and positions (OP-10a).
// @unit      UF-261  (docs/spec/05-07-design.md, table T-075)
// @component InputCommandTranslator, layer Adapter (table T-062)
// @purity    pure

import {
  type CalendarDay,
  dayOf,
  type LeaderTarget,
  textOfDayStart,
} from '../../entity/document-model/schedule/schedule'
import { freeAnchorAt } from '../../use-case/annotate-schedule/annotate-schedule'
import { anchorSnapAt, grabSizesOf } from '../../entity/layout-engine/item-hit-area/item-hit-area'
import type { AnchorSnap, DrawnGeometry, Point } from '../../entity/layout-engine/schedule-geometry/schedule-geometry'
import {
  dateAtX,
  type ScheduleLayout,
  taskGroupAnchorIn,
  type TaskGroupPlacement,
  xFromDay,
} from '../../entity/layout-engine/schedule-layout/schedule-layout'
import {
  type CanvasElementKey,
  type DocumentSettings,
  isCanvasElementVisible,
  scrollPositionOf as storedScrollPositionOf,
  SETTINGS_DEFAULTS,
  type StoredTopEdge,
  storedTopEdgeOf,
  storedViewPlaceOf,
} from '../../entity/document-model/document-settings/document-settings'
import { type DocumentCommand, settingsOf, type VisibleElement } from '../../use-case/edit-document/edit-document'
import { unstoredZoomWrites } from './zoom-and-fit'
import {
  changed,
  CONSUMED_ELSEWHERE,
  type InputContext,
  nothingToDo,
  serialOfDay,
  type TaskGroupGrabScroll,
  type TranslatedInput,
} from './input-command-translator'

/** @purity pure */
export function dayAtX(layout: ScheduleLayout, x: number): CalendarDay | null {
  return dateAtX(layout, x)
}

/** @purity pure */
export function scrollingTaskGroupsOf(layout: ScheduleLayout): readonly TaskGroupPlacement[] {
  return layout.taskGroups.filter((taskGroup) => taskGroup.isPinned !== true)
}

/** @purity pure */
export function scrollAreaTopOf(context: InputContext): number {
  return context.layout.scrollAreaY ?? context.regions.taskGroupLanes.y
}

/** @purity pure */
export function taskGroupAtY(layout: ScheduleLayout, y: number): TaskGroupPlacement | null {
  for (const taskGroup of layout.taskGroups) {
    if (y >= taskGroup.y && y < taskGroup.y + taskGroup.height) return taskGroup
  }
  return null
}

export interface PlacedCommentAnchor {
  readonly anchor: LeaderTarget
  readonly at: Point
}

// Spec: GR-14, AR-5, FR-019, LF-15, RS-44, IMPS-1543, IMPS-1552, IMPS-1553, IMPS-1558, IMPS-843
// Why: the release point, not the drag amount; a snap within S-292 wins, else the pointer itself is the free point.
/** @purity pure */
export function commentAnchorAt(
  layout: ScheduleLayout,
  snapsFrom: Pick<DrawnGeometry, 'tasks' | 'highlightBoxes'>,
  x: number,
  y: number,
): PlacedCommentAnchor | TranslatedInput {
  const snap = anchorSnapAt(snapsFrom, x, y, grabSizesOf())
  const snapped = snap === null ? null : snappedAnchorOf(layout, snap)
  if (snapped !== null) return snapped
  const day = dayAtX(layout, x)
  if (day === null) return CONSUMED_ELSEWHERE
  const taskGroup = taskGroupAtY(layout, y)
  if (taskGroup === null) return nothingToDo('noTaskGroupToPutTheAnnotationOn')
  return { anchor: freeAnchorAt(layout, taskGroup, x, y), at: { x, y } }
}

// Spec: LF-15, FR-019, IMPS-1554, IMPS-831
// Why: a snapped leader names its target only (ET-22); the band is read just inside for a highlight box's top or bottom row.
/** @purity pure */
function snappedAnchorOf(layout: ScheduleLayout, snap: AnchorSnap): PlacedCommentAnchor | null {
  const { target, at } = snap
  const inward = target.snapPoint.startsWith('top') ? 0.5 : target.snapPoint.startsWith('bottom') ? -0.5 : 0
  const named = target.kind === 'task' ? target.taskGroupId : null
  const taskGroup =
    (named === null ? undefined : layout.taskGroups.find((one) => one.taskGroupId === named)) ??
    taskGroupAtY(layout, at.y + inward)
  if (taskGroup === null || taskGroup === undefined || dayAtX(layout, at.x) === null) return null
  const anchor: LeaderTarget =
    target.kind === 'task'
      ? { type: 'task', taskUid: target.taskUid, snapPart: target.taskFigure, snapPoint: target.snapPoint }
      : { type: 'highlightBox', highlightBoxId: target.highlightBoxId, snapPoint: target.snapPoint }
  return { anchor, at }
}

// Why: the folder's view place, in fractions of a day and of a slab; the document holds it as scrollPosition.
export interface ScrollAnchor {
  readonly scrollDate: string | null
  readonly scrollDateFraction: number
  readonly scrollTaskGroupId: string | null
  readonly scrollTaskGroupFraction: number
}

export type ScrollPosition = NonNullable<DocumentSettings['scrollPosition']>

/** @purity pure */
export function heldScrollAnchorOf(settings: DocumentSettings): ScrollAnchor {
  const held = storedViewPlaceOf(settings)
  return {
    scrollDate: held.leftEdgeDay,
    scrollDateFraction: held.leftEdgeDayFraction,
    scrollTaskGroupId: held.topEdgeTaskGroupId,
    scrollTaskGroupFraction: held.topEdgeTaskGroupFraction,
  }
}

// Trap: the beta place names both edges or none, so an anchor missing either edge stores automatic (CR-851).
/** @purity pure */
export function scrollPositionOf(anchor: ScrollAnchor): ScrollPosition {
  const day = dayOf(anchor.scrollDate)
  return storedScrollPositionOf({
    leftEdgeDay: day === null ? null : dayTextOf(day),
    leftEdgeDayFraction: anchor.scrollDateFraction,
    topEdgeTaskGroupId: anchor.scrollTaskGroupId,
    topEdgeTaskGroupFraction: anchor.scrollTaskGroupFraction,
  })
}

// Spec: HF-15, S-631
// Why: the grab speaks this folder's anchor names; the stored place names its top edge in percent (CR-851).
/** @purity pure */
export function grabScrollTopOf(to: TaskGroupGrabScroll): StoredTopEdge | null {
  return storedTopEdgeOf({ topEdgeTaskGroupId: to.scrollTaskGroupId, topEdgeTaskGroupFraction: to.scrollTaskGroupFraction })
}

/** @purity pure */
export function scrollPositionWrite(anchor: ScrollAnchor): DocumentCommand {
  return { type: 'editDocumentSettings', set: { scrollPosition: scrollPositionOf(anchor) } }
}

/** @purity pure */
export function dayTextOf(day: CalendarDay): string {
  return textOfDayStart(day).slice(0, DAY_TEXT_LENGTH)
}

const DAY_TEXT_LENGTH = 'YYYY-MM-DD'.length

// Why: the generated defaults are untyped; one reader keeps the casts in one place.
/** @purity pure */
export function settingOr<K extends keyof DocumentSettings>(settings: DocumentSettings, key: K): NonNullable<DocumentSettings[K]> {
  return (settings[key] ?? SETTINGS_DEFAULTS[key]) as NonNullable<DocumentSettings[K]>
}

/** @purity pure */
export function isElementVisible(settings: DocumentSettings, element: VisibleElement): boolean {
  return isCanvasElementVisible(settings, element.slice(element.indexOf('.') + 1) as CanvasElementKey)
}

/** @purity pure */
function unitFraction(value: number): number {
  if (!Number.isFinite(value)) return 0
  // Why: dateAtX snaps a boundary within 1e-9 to the day it opens, so -1e-15 here is that edge, not 0.999... of a day.
  if (value < 0 && value > -1e-9) return 0
  const dropped = value - Math.floor(value)
  return dropped < 1 ? dropped : 0
}

// Spec: GA-7, GA-8, HB-4
/** @purity pure */
export function pointerDaySerial(layout: ScheduleLayout, x: number): number | null {
  const day = dayAtX(layout, x)
  if (day === null) return null
  return serialOfDay(day) + unitFraction((x - xFromDay(layout, day)) / layout.pxPerDay)
}

// Spec: WT-8
/** @purity pure */
export function dayAnchorAt(
  context: InputContext,
  x: number,
): Pick<ScrollAnchor, 'scrollDate' | 'scrollDateFraction'> {
  const settings = settingsOf(context.document)
  const layout = context.layout
  const day = dayAtX(layout, x)
  if (day === null || !(layout.pxPerDay > 0)) {
    const held = heldScrollAnchorOf(settings)
    return { scrollDate: held.scrollDate, scrollDateFraction: held.scrollDateFraction }
  }
  return {
    scrollDate: textOfDayStart(day),
    scrollDateFraction: unitFraction((x - xFromDay(layout, day)) / layout.pxPerDay),
  }
}

/** @purity pure */
function taskGroupAnchorAt(
  context: InputContext,
  y: number,
): Pick<ScrollAnchor, 'scrollTaskGroupId' | 'scrollTaskGroupFraction'> {
  const held = heldScrollAnchorOf(settingsOf(context.document))
  return taskGroupAnchorIn(scrollingTaskGroupsOf(context.layout), y, {
    scrollTaskGroupId: held.scrollTaskGroupId,
    scrollTaskGroupFraction: held.scrollTaskGroupFraction,
  })
}

// Spec: IMPS-1755
/** @purity pure */
export function panTo(context: InputContext, dx: number, dy: number): TranslatedInput {
  const moved = scrolledAnchor(context, dx, dy)
  return changed([...unstoredZoomWrites(context), scrollPositionWrite(moved)])
}

/** @purity pure */
export function scrolledAnchor(context: InputContext, dx: number, dy: number): ScrollAnchor {
  const area = context.regions.taskGroupLanes
  return {
    ...dayAnchorAt(context, area.x + dx),
    ...taskGroupAnchorAt(context, area.y + dy),
  }
}
