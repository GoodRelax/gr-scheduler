// File: EditDocument: Edits how a Task looks (its shape, fill and stroke) and judges its start and finish slopes.
// @unit      UF-76   (docs/spec/05-07-design.md, table T-075)
// @component EditDocument, layer UseCase (table T-062)
// @purity    pure

import type { Document } from '../../entity/document-model/document/document'
import {
  COLUMN_SHAPES,
  calendarDaysBetween,
  type Stroke,
  type Task,
  type TaskStyle,
  startSideDayOf,
  finishSideDayOf,
} from '../../entity/document-model/schedule/schedule'
import type { EditResult, Refusal } from './edit-document'
import { acceptedEdit, editedRecord, refusedEdit, reject, unwrittenEditRefusal, setGroupsOf } from './edit-document'
import { EDIT_TASK_STYLE_CLEARS, isMilestone, withTask, type EditTaskStyleSet, type TaskCommandOf } from './edit-task'

const NO_REFUSALS: readonly Refusal[] = []

// Spec: FD-6, IV-12
// Trap: count calendar days; worked days would refuse slopes the handle allowed (FD-7).
/** @purity pure */
function slopeSpanOf(task: Task): number | null {
  const start = startSideDayOf(task, task.start)
  const finish = finishSideDayOf(task.finish)
  if (start === null || finish === null) return null
  return calendarDaysBetween(start, finish)
}

// Spec: FD-7, IV-12, CM-105
// Why: judged on the row as written, so moving the plan and changing a slope meet the same rule.
/** @purity pure */
export function slopeRefusals(row: string, task: Task): readonly Refusal[] {
  const slopes = [task.grs.startSlopeCalendarDays, task.grs.finishSlopeCalendarDays]
  const broken = slopes.find((days) => days !== undefined && (!Number.isInteger(days) || days < 0))
  if (broken !== undefined) {
    return [reject(row, 'FD-7', `slope days must be a whole number of days, not ${broken}`)]
  }
  const sum = (slopes[0] ?? 0) + (slopes[1] ?? 0)
  const span = slopeSpanOf(task)
  // Why: a finish before the start is refused by FR-012 alone (RS-58); a slope does not fit a negative span either.
  if (span === null || span < 0 || sum <= span) return NO_REFUSALS
  return [reject(row, 'IV-12', `slopes of ${sum} days do not fit a plan of ${span}`)]
}

// Spec: CM-106, AT-104, CL-2
// Why: the range is the column's own (AT-104), read from its generated shape, never a second copy.
/** @purity pure */
function strokeWidthRefusals(stroke: Stroke | undefined): readonly Refusal[] {
  if (stroke === undefined) return NO_REFUSALS
  const shape = COLUMN_SHAPES.Stroke['widthPx']
  const low = shape?.min ?? null
  const high = shape?.max ?? null
  const width = stroke.widthPx
  const isOutside = !Number.isInteger(width) || (low !== null && width < low) || (high !== null && width > high)
  if (!isOutside) return NO_REFUSALS
  return [reject('CM-106', 'AT-104', `the outline width must be a whole number from ${low} to ${high}, not ${width}`)]
}

// Spec: CM-106, FR-083, IV-22, IV-9, IMPS-123
// Why: only the shape of the other kind is refused; a style that holds no shape draws the default of its kind.
/** @purity pure */
function styleRefusals(task: Task, style: TaskStyle): readonly Refusal[] {
  const faults: Refusal[] = []
  const wrongShape = isMilestone(task) ? style.taskShape : style.milestoneShape
  if (wrongShape !== undefined) {
    faults.push(reject('CM-106', 'FR-083', 'a milestone takes only milestoneShape and any other task only taskShape'))
  }
  if (style.fill === undefined && style.stroke === undefined) {
    faults.push(reject('CM-106', 'IV-9', 'a task may not be drawn with neither a fill nor a stroke'))
  }
  return [...faults, ...shapeChoiceRefusals(style), ...strokeWidthRefusals(style.stroke)]
}

// Spec: CM-106, AT-100, AT-101, SH-5, AG-5
// Why: judged at run time, not left to the type; the Agent API hands commands over as data (AG-5).
// The rosters are the columns' own generated choices, never a second copy.
/** @purity pure */
function shapeChoiceRefusals(style: TaskStyle): readonly Refusal[] {
  const faults: Refusal[] = []
  const taskShapes = COLUMN_SHAPES.TaskStyle.taskShape?.choices ?? []
  if (style.taskShape !== undefined && !taskShapes.includes(style.taskShape)) {
    faults.push(reject('CM-106', 'AT-100', `the task shape is not one of ${taskShapes.join(', ')}`))
  }
  const milestoneShapes = COLUMN_SHAPES.TaskStyle.milestoneShape?.choices ?? []
  if (style.milestoneShape !== undefined && !milestoneShapes.includes(style.milestoneShape)) {
    faults.push(reject('CM-106', 'AT-101', 'the milestone figure is not one of those table T-012 SH-5 names'))
  }
  return faults
}

// Spec: T-108, CM-106
const EDIT_TASK_STYLE_GROUPS = setGroupsOf<EditTaskStyleSet>()()

// Spec: CM-106, FR-083, FR-016, IMPS-1893, IMPS-135, FR-161
/** @purity pure */
export function editTaskStyle(document: Document, command: TaskCommandOf<'editTaskStyle'>, task: Task): EditResult {
  const written = editedRecord(task.grs.style, command, EDIT_TASK_STYLE_GROUPS, EDIT_TASK_STYLE_CLEARS)
  if (!written.ok) return refusedEdit([unwrittenEditRefusal('CM-106', written)])
  const faults = styleRefusals(task, written.record)
  if (faults.length > 0) return refusedEdit(faults)
  return acceptedEdit(withTask(document, { ...task, grs: { ...task.grs, style: written.record } }))
}
