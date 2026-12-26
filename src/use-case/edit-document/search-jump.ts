// File: EditDocument: the writes that open a search hit's task group and its ancestors and bring it into view.
// @unit      UF-179  (docs/spec/05-07-design.md, table T-075)
// @component EditDocument, layer UseCase (table T-062)
// @purity    pure

import type { Document } from '../../entity/document-model/document/document'
import {
  pinnedTaskGroupIdsOf,
  scrollPositionOf,
  storedViewPlaceOf,
  type StoredViewPlace,
} from '../../entity/document-model/document-settings/document-settings'
import type { ScheduleData } from '../../entity/document-model/schedule/schedule'
import { commentBoxShownDateOf, dateTextOf, dayFromSerial, dayOf, serial } from '../../entity/document-model/schedule/schedule'
import {
  dateAtX,
  landedShapeBoxOf,
  taskGroupAnchorIn,
  taskPlacement,
  type LandedTarget,
  type TaskGroupPlacement,
  xFromDay,
  type ScheduleLayout,
} from '../../entity/layout-engine/schedule-layout/schedule-layout'
import type { ScreenRect } from '../../entity/layout-engine/screen-regions/screen-regions'
import type { DocumentCommand } from './edit-document'
import { listsOf, settingsOf } from './edit-document'
import type { DocumentSettingsCommand } from './edit-document-settings'
import type { ShowModeEvent } from './task-group-folding'
import { showModeWritesFor } from './task-group-folding'

export type SearchJumpTarget = LandedTarget

type SettingsEdit = Extract<DocumentSettingsCommand, { readonly type: 'editDocumentSettings' }>

export type SearchJumpPlan = {
  readonly showModeWrites: readonly DocumentCommand[]
  readonly scrollWrite: SettingsEdit | null
  readonly isBlockedByPinnedTaskGroups: boolean
}

export interface SearchJumpReach {
  readonly pxPerDay: number
  readonly leftReachPx: number
  readonly drawnTaskGroups: readonly Pick<TaskGroupPlacement, 'taskGroupId' | 'isPinned'>[]
  readonly areaWidth: number
  readonly landing: SearchJumpLanding | null
}

// Why: read off a picture drawn after SJ-2's reveal: the reveal moves every task group below the one it opens.
export interface SearchJumpLanding {
  readonly shapeFromDatePx: number
  readonly shapeWidthPx: number
  readonly shapeMiddleY: number
  readonly roomTop: number
  readonly roomHeight: number
  readonly scrollingTaskGroups: readonly Pick<TaskGroupPlacement, 'taskGroupId' | 'y' | 'height'>[]
}

// Spec: SJ-5, OP-10
// Why: the zoom the screen shows but has not stored rides in the same write as the jump's place.
export interface UnstoredZoom {
  readonly dayWidthPx: number
  readonly verticalZoom: { readonly ratio: number }
}

interface DrawnCommentBoxes {
  readonly commentBoxes: readonly { readonly id: string; readonly anchor: { readonly x: number }; readonly body: ScreenRect }[]
}

interface JumpPlace {
  readonly taskGroupId: string | null
  readonly date: string | null
}

const NO_JUMP: SearchJumpPlan = { showModeWrites: [], scrollWrite: null, isBlockedByPinnedTaskGroups: false }

// Spec: SJ-2, SJ-6, AT-114
/** @purity pure */
function placeOf(data: ScheduleData, target: SearchJumpTarget): JumpPlace | null {
  const lists = listsOf(data)
  const heldTaskGroup = (taskGroupId: string | null): string | null =>
    taskGroupId !== null && lists.taskGroups.some((taskGroup) => taskGroup.id === taskGroupId) ? taskGroupId : null
  if (target.kind === 'task') {
    const task = lists.tasks.find((one) => one.uid === target.taskUid)
    if (task === undefined) return null
    return { taskGroupId: heldTaskGroup(task.grs.taskGroupId), date: task.start }
  }
  const box = lists.commentBoxes.find((one) => one.id === target.commentBoxId)
  if (box === undefined) return null
  const leader = box.leaderTarget
  // Why: AT-114 keeps the band of the snapped point; a beta task leader names only the task, so its task group stands in.
  const snappedTask = leader.type === 'task' ? lists.tasks.find((one) => one.uid === leader.taskUid) : undefined
  const taskGroupId = leader.type === 'freePoint' ? leader.taskGroupId : snappedTask?.grs.taskGroupId ?? null
  return { taskGroupId: heldTaskGroup(taskGroupId), date: commentBoxShownDateOf(data, box) }
}

// Spec: SJ-2, T-328, IMPS-1855
/** @purity pure */
function revealWrites(document: Document, taskGroupId: string | null): readonly DocumentCommand[] {
  if (taskGroupId === null) return []
  const event: ShowModeEvent = { type: 'taskGroupRevealAsked', revealTargetId: taskGroupId }
  return showModeWritesFor(document.scheduleData, event)
}

// Spec: TV-6, SJ-2
// Why: one write per task group; shown wins over the automatic another target's path asks for, so no target is lost.
/** @purity pure */
export function shownTasksRevealWrites(document: Document, taskUids: readonly number[]): readonly DocumentCommand[] {
  const wanted = new Set(taskUids)
  const lists = listsOf(document.scheduleData)
  const held = new Set(lists.taskGroups.map((taskGroup) => taskGroup.id))
  const rows = new Set(
    lists.tasks.filter((one) => wanted.has(one.uid) && held.has(one.grs.taskGroupId)).map((one) => one.grs.taskGroupId),
  )
  const writes = new Map<string, DocumentCommand>()
  for (const taskGroupId of rows) {
    for (const write of revealWrites(document, taskGroupId)) {
      const key = write.type === 'setTaskGroupShowMode' ? write.taskGroupId : write.type
      if (!isShownWrite(writes.get(key))) writes.set(key, write)
    }
  }
  return [...writes.values()]
}

/** @purity pure */
function isShownWrite(write: DocumentCommand | undefined): boolean {
  return write?.type === 'setTaskGroupShowMode' && write.showMode === 'shown'
}

// Spec: SJ-6, T-038, SJ-7, LF-15
/** @purity pure */
function dateXOf(layout: ScheduleLayout, geometry: DrawnCommentBoxes, target: SearchJumpTarget): number | null {
  if (target.kind === 'commentBox') {
    const drawn = geometry.commentBoxes.filter((one) => one.id === target.commentBoxId)[0]
    const day = drawn === undefined ? null : dateAtX(layout, drawn.anchor.x)
    return day === null ? null : xFromDay(layout, day)
  }
  const placed = taskPlacement(layout, target.taskUid)
  if (placed === null) return null
  return placed.shapeKind === 'milestone' ? placed.x + placed.width / 2 : placed.x
}

/** @purity pure */
function landingOf(layout: ScheduleLayout, box: ScreenRect | null, dateX: number | null, taskGroupLanes: ScreenRect): SearchJumpLanding | null {
  if (box === null || dateX === null) return null
  const roomTop = layout.scrollAreaY ?? taskGroupLanes.y
  return {
    shapeFromDatePx: box.x - dateX,
    shapeWidthPx: box.width,
    shapeMiddleY: box.y + box.height / 2,
    roomTop,
    roomHeight: taskGroupLanes.y + taskGroupLanes.height - roomTop,
    scrollingTaskGroups: layout.taskGroups.filter((taskGroup) => taskGroup.isPinned !== true),
  }
}

// Spec: SJ-5, SJ-6, T-038, SJ-7
/** @purity pure */
export function searchJumpReachOf(
  layout: ScheduleLayout,
  geometry: DrawnCommentBoxes,
  taskGroupLanes: ScreenRect,
  target: SearchJumpTarget,
): SearchJumpReach {
  const placed = target.kind === 'task' ? taskPlacement(layout, target.taskUid) : null
  const dateX = dateXOf(layout, geometry, target)
  return {
    pxPerDay: layout.pxPerDay,
    leftReachPx: placed === null || dateX === null ? 0 : Math.max(0, dateX - placed.occupiedX0),
    drawnTaskGroups: layout.taskGroups,
    areaWidth: taskGroupLanes.width,
    landing: landingOf(layout, landedShapeBoxOf(layout, geometry, target), dateX, taskGroupLanes),
  }
}

// Spec: SJ-7, SJ-8, FR-098
// Why: a pinned task group the reveal opens is not in the last picture, so the room below the pins decides, as for any undrawn task group.
/** @purity pure */
function isShownAfterJump(
  document: Document,
  place: JumpPlace,
  reveals: readonly DocumentCommand[],
  hasRoomBelowPins: boolean,
  reach: SearchJumpReach,
): boolean {
  if (isOnADrawnPin(document, place, reach)) return true
  return isPinnedPlace(document, place) ? reveals.length > 0 && hasRoomBelowPins : hasRoomBelowPins
}

/** @purity pure */
function isPinnedPlace(document: Document, place: JumpPlace): boolean {
  return place.taskGroupId !== null && pinnedTaskGroupIdsOf(settingsOf(document)).includes(place.taskGroupId)
}

/** @purity pure */
function isOnADrawnPin(document: Document, place: JumpPlace, reach: SearchJumpReach): boolean {
  return isPinnedPlace(document, place) && reach.drawnTaskGroups.some((one) => one.taskGroupId === place.taskGroupId && one.isPinned === true)
}

type AcrossPlace = Pick<StoredViewPlace, 'leftEdgeDay' | 'leftEdgeDayFraction'>
type DownPlace = Pick<StoredViewPlace, 'topEdgeTaskGroupId' | 'topEdgeTaskGroupFraction'>

// Spec: SJ-6, EL-11, FR-046, S-428
// Why: a shape wider than the area less two insets would start off the left, so it keeps the start in sight (S-428).
/** @purity pure */
function acrossOf(held: StoredViewPlace, date: string | null, reach: SearchJumpReach): AcrossPlace {
  const day = dayOf(date)
  if (day === null || reach.pxPerDay <= 0) return { leftEdgeDay: held.leftEdgeDay, leftEdgeDayFraction: held.leftEdgeDayFraction }
  const inset = NOT_STORED_SEARCH_JUMP_INSET['S-428']
  const landing = reach.landing
  const isCentered = landing !== null && landing.shapeWidthPx <= reach.areaWidth - 2 * inset
  const leftPx = isCentered
    ? reach.areaWidth / 2 - landing.shapeFromDatePx - landing.shapeWidthPx / 2
    : reach.leftReachPx + inset
  const left = serial(day) - leftPx / reach.pxPerDay
  const leftDay = Math.floor(left)
  return { leftEdgeDay: dateTextOf(dayFromSerial(leftDay)), leftEdgeDayFraction: left - leftDay }
}

// Spec: SJ-5, S-554, S-176, FR-098
// Why: the top edge stands S-554 of the room above the shape's middle; it cannot go above the first task group (S-176 from 0).
/** @purity pure */
function downOf(row: string, reach: SearchJumpReach): DownPlace {
  const atTop = { topEdgeTaskGroupId: row, topEdgeTaskGroupFraction: 0 }
  const landing = reach.landing
  if (landing === null) return atTop
  const topEdge = landing.shapeMiddleY - landing.roomHeight * NOT_STORED_SEARCH_JUMP_HEIGHT_SHARE['S-554']
  const first = landing.scrollingTaskGroups[0]
  if (first !== undefined && topEdge <= first.y) return { topEdgeTaskGroupId: first.taskGroupId, topEdgeTaskGroupFraction: 0 }
  const anchor = taskGroupAnchorIn(landing.scrollingTaskGroups, topEdge, { scrollTaskGroupId: row, scrollTaskGroupFraction: 0 })
  return { topEdgeTaskGroupId: anchor.scrollTaskGroupId, topEdgeTaskGroupFraction: anchor.scrollTaskGroupFraction }
}

// Spec: SJ-6, SJ-7, S-630
// Trap: a place names both edges or none (S-630), so an across-only jump from an unplaced view keeps the drawn top edge.
/** @purity pure */
function heldOrDrawnTopOf(held: StoredViewPlace, reach: SearchJumpReach): DownPlace {
  const landing = reach.landing
  const first = landing?.scrollingTaskGroups[0]
  if (held.topEdgeTaskGroupId !== null || landing === null || first === undefined) return held
  const anchor = taskGroupAnchorIn(landing.scrollingTaskGroups, landing.roomTop, { scrollTaskGroupId: first.taskGroupId, scrollTaskGroupFraction: 0 })
  return { topEdgeTaskGroupId: anchor.scrollTaskGroupId, topEdgeTaskGroupFraction: anchor.scrollTaskGroupFraction }
}

/** @purity pure */
function isSamePlace(a: StoredViewPlace, b: StoredViewPlace): boolean {
  return a.leftEdgeDay === b.leftEdgeDay && a.leftEdgeDayFraction === b.leftEdgeDayFraction
    && a.topEdgeTaskGroupId === b.topEdgeTaskGroupId && a.topEdgeTaskGroupFraction === b.topEdgeTaskGroupFraction
}

// Spec: SJ-5, SJ-6, SJ-7, S-630, IMPS-1856
/** @purity pure */
function scrollWriteTo(document: Document, place: JumpPlace, reach: SearchJumpReach): SettingsEdit | null {
  const settings = settingsOf(document)
  const held = storedViewPlaceOf(settings)
  const isPinned = place.taskGroupId !== null && pinnedTaskGroupIdsOf(settings).includes(place.taskGroupId)
  const row = isPinned ? null : place.taskGroupId
  const down: DownPlace = row === null ? heldOrDrawnTopOf(held, reach) : downOf(row, reach)
  const next: StoredViewPlace = {
    ...acrossOf(held, place.date, reach),
    topEdgeTaskGroupId: down.topEdgeTaskGroupId,
    topEdgeTaskGroupFraction: down.topEdgeTaskGroupFraction,
  }
  if (isSamePlace(next, held)) return null
  return { type: 'editDocumentSettings', set: { scrollPosition: scrollPositionOf(next) } }
}

// Spec: T-332, IMPS-1859
/** @purity pure */
export function searchJumpWrites(
  document: Document,
  target: SearchJumpTarget,
  hasRoomBelowPins: boolean,
  reach: SearchJumpReach,
): SearchJumpPlan {
  const place = placeOf(document.scheduleData, target)
  if (place === null) return NO_JUMP
  const showModeWrites = isOnADrawnPin(document, place, reach) ? [] : revealWrites(document, place.taskGroupId)
  if (!isShownAfterJump(document, place, showModeWrites, hasRoomBelowPins, reach)) {
    return { showModeWrites, scrollWrite: null, isBlockedByPinnedTaskGroups: true }
  }
  return { showModeWrites, scrollWrite: scrollWriteTo(document, place, reach), isBlockedByPinnedTaskGroups: false }
}

// Spec: SJ-5, OP-10, CM-120
/** @purity pure */
export function searchJumpCommands(plan: SearchJumpPlan, unstoredZoom: UnstoredZoom | null): readonly DocumentCommand[] {
  const scroll = plan.scrollWrite
  if (scroll === null) return plan.showModeWrites
  if (unstoredZoom === null) return [...plan.showModeWrites, scroll]
  // Why: the date axis rides in the jump's editDocumentSettings, the vertical axis in editVerticalZoom (CM-120, CR-919).
  const write: SettingsEdit = { ...scroll, set: { dayWidthPx: unstoredZoom.dayWidthPx, ...scroll.set } }
  return [...plan.showModeWrites, write, { type: 'editVerticalZoom', set: { verticalZoom: unstoredZoom.verticalZoom } }]
}

// <generated -- do not edit by hand>
// Single source of truth:
//   docs/spec/_source/settings.json (table T-206)
// Rebuild: npm run gen   ||   npm run gen:check fails on drift.
// Spec: T-206
const NOT_STORED_SEARCH_JUMP_INSET: {
  readonly 'S-428': number
} = {
  'S-428': 24,
}

// Spec: T-206
const NOT_STORED_SEARCH_JUMP_HEIGHT_SHARE: {
  readonly 'S-554': number
} = {
  'S-554': 0.33,
}
// </generated>
