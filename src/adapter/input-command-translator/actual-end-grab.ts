// File: InputCommandTranslator: a released actual end (table T-266) into the CM-13 write by table T-245.
// @unit      UF-256  (docs/spec/05-07-design.md, table T-075)
// @component InputCommandTranslator, layer Adapter (table T-062)
// @purity    pure

import {
  dayOf,
  instantOnSide,
  MINUTES_PER_CALENDAR_DAY,
  progressStatus,
  textOfInstant,
  workingCalendarOf,
  type Task,
} from '../../entity/document-model/schedule/schedule'
import type { DocumentCommand } from '../../use-case/edit-document/edit-document'
import {
  placementAt,
  snapMinutesOfView,
  type ActualEndHold,
  type InputContext,
  type PlacedPlanActual,
  scheduleDataOf,
} from './input-command-translator'

const ACTUAL_START_HOLDS: readonly ActualEndHold[] = ['GA-3', 'GA-12']

// Spec: GO-3, GO-4, GO-5
/** @purity pure */
function actualEndPlacement(
  task: Task,
  grab: ActualEndHold,
  released: { readonly start: string; readonly finish: string },
): PlacedPlanActual | null {
  const heldText = task.actualStart
  if (heldText === undefined || dayOf(heldText) === null) return null
  const isStartHeld = ACTUAL_START_HOLDS.includes(grab)
  // Why: an actual start not moved keeps its text as it stands (T-350 WT-10).
  const actualStart = isStartHeld || grab === 'GA-16' ? released.start : heldText
  // Why: GO-4 finishes the milestone on the released instant (PA-5), whatever progress status it held before.
  if (grab === 'GA-16') {
    const { actualStop: _stop, plannedResume: _resume, isSuspended: _suspended, ...unsuspended } = task
    return placementAt({ ...unsuspended, actualStart, actualFinish: actualStart })
  }
  // Why: GO-5 keeps the last day; the end holds put the released place itself, not a working day (GO-3).
  const lastDay = isStartHeld ? null : released.finish
  const lastDayColumn = progressStatus(task) === 'finished' ? 'actualFinish' : 'actualStop'
  const moved: Task = lastDay === null
    ? { ...task, actualStart }
    : { ...task, actualStart, [lastDayColumn]: lastDay }
  return placementAt(moved)
}

// Spec: FR-011, IMPS-401, IMPS-402, IMPS-404, GO-3, GO-5, T-378
// Why: a drag is floored at the snap unit in force; an end before the start, even one outside the working time, is left for IV-21 to refuse (IMPS-401, IMPS-403).
/** @purity pure */
function snapFlooredPlacement(context: InputContext, task: Task, place: PlacedPlanActual): PlacedPlanActual {
  const snap = snapMinutesOfView(context)
  if (snap >= MINUTES_PER_CALENDAR_DAY || task.milestone === true || place.actualStart === undefined) return place
  const column = place.actualFinish === undefined ? 'actualStop' : 'actualFinish'
  const last = place[column]
  const within = workingCalendarOf(scheduleDataOf(context))
  const from = instantOnSide(within, place.actualStart, 'start')
  const to = last === undefined ? null : instantOnSide(within, last, 'finish')
  if (from === null || to === null || to < from || to >= from + snap) return place
  return { ...place, [column]: textOfInstant(from + snap) }
}

// Spec: GO-3, GO-4, GO-5, PE-3, PE-7, CM-13
/** @purity pure */
export function actualEndCommand(
  context: InputContext,
  uid: number,
  task: Task,
  grab: ActualEndHold,
  released: { readonly start: string; readonly finish: string },
): DocumentCommand | null {
  const place = actualEndPlacement(task, grab, released)
  if (place === null) return null
  return { type: 'setTaskProgressStatus', taskUid: uid, ...snapFlooredPlacement(context, task, place) }
}
