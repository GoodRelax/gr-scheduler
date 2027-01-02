// File: InputCommandTranslator: decides the next selection from an input by table T-023c.
// @unit      UF-101  (docs/spec/05-07-design.md, table T-075)
// @component InputCommandTranslator, layer Adapter (table T-062)
// @purity    pure

import { escapeTarget, type EscapeTarget } from '../../entity/document-model/screen-state/screen-state'
import {
  taskByUid,
  type ScheduleData,
} from '../../entity/document-model/schedule/schedule'
import {
  selectionOfAll,
  selectionWith,
  selectionWithout,
  emptySelection,
  isSelected,
  type ItemRef,
  type Selection,
} from '../../entity/document-model/selection/selection'
import {
  isTaskDrawn,
  itemsInMarquee,
  type Hit,
} from '../../entity/layout-engine/item-hit-area/item-hit-area'
import type { ScreenRect } from '../../entity/layout-engine/screen-regions/screen-regions'
import { armedOf } from '../../use-case/advance-screen-session/advance-screen-session'
import type {
  HumanInput,
  KeyInput,
  PointerInput,
} from './input-source'
import {
  KEY,
  escapeContextOf,
  grabTaskGroupOf,
  hasDraggedPastThreshold,
  isDateKeepingDrag,
  isCombo,
  isPressedOnTaskGroupLanes,
  isParentPickingCtrlClick,
  isSwallowedSecondPress,
  pressedRowOf,
  type GrabTaskGroup,
  type InputContext,
  type PointerPress,
  scheduleDataOf,
} from './input-command-translator'
import { isContinuationMarkClick } from './item-grab'
import { isPointerRelease } from './screen-state-input'

const BODY_GRAB_TASK_GROUPS: ReadonlySet<string> = new Set(['GA-9', 'GA-14', 'GA-15'])

/** @purity pure */
function itemRefOf(schedule: ScheduleData, item: Hit['item']): ItemRef | null {
  switch (item.kind) {
    case 'task':
      return { kind: 'task', uid: item.taskUid }
    case 'dependency': {
      const successor = taskByUid(schedule, item.successorUid)
      if (successor === null) return null
      const ordinal = (successor.predecessorLinks ?? []).findIndex(
        (one) => one.predecessorUid === item.predecessorUid,
      )
      return ordinal < 0 ? null : { kind: 'dependency', successorUid: item.successorUid, ordinal }
    }
    case 'highlightBox':
      return { kind: 'highlightBox', id: item.id }
    case 'commentBox':
      return { kind: 'commentBox', id: item.id }
    case 'statusLine':
      return { kind: 'statusLine' }
    case 'parentTaskLink':
      return item.isStated ? { kind: 'parentTaskLink', childUid: item.childUid } : null
  }
}

// Spec: SL-2, T-023c, IMPS-227
// Why: the progress marker of a Task nothing else draws still answers its own act (JDG-187); it picks nothing.
/** @purity pure */
function pickableRefOf(context: InputContext, item: Hit['item']): ItemRef | null {
  if (item.kind !== 'task') return itemRefOf(scheduleDataOf(context), item)
  const isDrawn = context.geometry.tasks.some((task) => task.taskUid === item.taskUid && isTaskDrawn(task))
  return isDrawn ? itemRefOf(scheduleDataOf(context), item) : null
}

// Spec: SL-5, T-023c, IMPS-227
/** @purity pure */
function everythingSelectable(context: InputContext): readonly ItemRef[] {
  const geometry = context.geometry
  const schedule = scheduleDataOf(context)
  const all: ItemRef[] = []
  for (const task of geometry.tasks) {
    if (isTaskDrawn(task)) all.push({ kind: 'task', uid: task.taskUid })
  }
  // Spec: IMPS-2077, EL-14
  // Why: every line, the undrawn ones too: the drawn lines are only those the frame took.
  for (const line of geometry.everyDependency ?? geometry.dependencies) {
    const ref = itemRefOf(schedule, {
      kind: 'dependency',
      predecessorUid: line.predecessorUid,
      successorUid: line.successorUid,
    })
    if (ref !== null) all.push(ref)
  }
  for (const box of geometry.commentBoxes) {
    all.push({ kind: 'commentBox', id: box.id })
  }
  for (const box of geometry.highlightBoxes) {
    all.push({ kind: 'highlightBox', id: box.id })
  }
  if (geometry.statusLine !== null) all.push({ kind: 'statusLine' })
  return all
}

/** @purity pure */
function marqueeRect(from: PointerInput, to: PointerInput): ScreenRect {
  return {
    x: Math.min(from.x, to.x),
    y: Math.min(from.y, to.y),
    width: Math.abs(to.x - from.x),
    height: Math.abs(to.y - from.y),
  }
}

// Spec: EL-18, IMPS-2340, T-023c
// Why: a press on a surface part, and a swallowed second press, leave the selection as it is.
/** @purity pure */
function chartPressOf(release: PointerInput, context: InputContext): PointerPress | null {
  const press = context.pressed
  if (press === null || press.on !== null) return null
  return isSwallowedSecondPress(press, release, context) ? null : press
}

// Spec: T-023a, SL-4, PTL-3, PTL-10
/** @purity pure */
function pickRowOf(press: PointerPress, release: PointerInput, context: InputContext): string {
  return isParentPickingCtrlClick(press, release, context) ? 'PTD-3' : pressedRowOf(press, context)
}

// Spec: SL-7, PTL-5, IMPS-1649
/** @purity pure */
function isChoiceKeptByDrag(grab: GrabTaskGroup, ref: ItemRef, press: PointerPress, release: PointerInput,
                           context: InputContext): boolean {
  const isArmedForParents = armedOf(context.screen.currentArmModeState)?.kind === 'parentTaskArmed'
  const isDragGrab = BODY_GRAB_TASK_GROUPS.has(grab) || isArmedForParents
  return isDragGrab && isSelected(context.selection, ref) && hasDraggedPastThreshold(press, release)
}

// Spec: SL-4, MK-16
/** @purity pure */
function isShiftBodyMove(press: PointerPress, release: PointerInput, context: InputContext): boolean {
  const armed = armedOf(context.screen.currentArmModeState)?.kind
  const isMoveArm = armed !== 'dependencyArmed' && armed !== 'parentTaskArmed'
  return isMoveArm && isDateKeepingDrag(press) && hasDraggedPastThreshold(press, release)
}

// Spec: SL-2, SL-7, T-270, IMPS-1678, IMPS-1647, IMPS-1652, IMPS-1654, SL-7a
/** @purity pure */
function selectionAfterDrag(press: PointerPress, release: PointerInput, context: InputContext,
                            grab: GrabTaskGroup, ref: ItemRef): Selection {
  if (isChoiceKeptByDrag(grab, ref, press, release, context)) return context.selection
  const isJoining = BODY_GRAB_TASK_GROUPS.has(grab) && isShiftBodyMove(press, release, context)
  return selectionWith(isJoining ? context.selection : emptySelection(), ref)
}

// Spec: SL-3
/** @purity pure */
function caughtInMarquee(context: InputContext, rect: ScreenRect): readonly ItemRef[] {
  return itemsInMarquee(context.geometry, rect).flatMap((item) => itemRefOf(scheduleDataOf(context), item) ?? [])
}

// Spec: IN-4, T-283
// Why: a caller that also sees the question and the tooltip passes the rung it judged, so one press spends one rung.
/** @purity pure */
function isSelectionRung(context: InputContext, judgedRung: EscapeTarget | null | undefined): boolean {
  const rung = judgedRung === undefined ? escapeTarget(escapeContextOf(context)) : judgedRung
  return rung === 'selection'
}

// Spec: T-023c
/** @purity pure */
function selectionFromKey(input: KeyInput, context: InputContext, judgedRung: EscapeTarget | null | undefined): Selection {
  const isSelectAll = isCombo(input.modifiers, true, false, false) && input.key === KEY.a
  if (isSelectAll && !context.isTextEntryUnsettled) {
    return selectionOfAll(everythingSelectable(context))
  }
  if (
    isCombo(input.modifiers, false, false, false) &&
    input.key === KEY.escape &&
    isSelectionRung(context, judgedRung)
  ) {
    return emptySelection()
  }
  if (
    isCombo(input.modifiers, false, false, false) &&
    input.key === KEY.enter &&
    context.isNotificationStanding !== true &&
    !context.isTextEntryUnsettled &&
    context.isPropertiesPanelShowing !== true
  ) {
    return emptySelection()
  }
  return context.selection
}

// Spec: T-023c, AR-1
/** @purity pure */
function selectionFromItemPress(release: PointerInput, press: PointerPress, context: InputContext, isAdding: boolean): Selection {
  const held = context.selection
  const grab: GrabTaskGroup | null = press.hit === null ? null : grabTaskGroupOf(press.hit)
  const ref = press.hit === null ? null : pickableRefOf(context, press.hit.item)
  if (isContinuationMarkClick(press, release)) return emptySelection()
  if (ref === null || grab === null) return held
  if (grab === 'GA-20' && !hasDraggedPastThreshold(press, release)) return held
  if (isAdding && !hasDraggedPastThreshold(press, release)) {
    return isSelected(held, ref) ? selectionWithout(held, ref) : selectionWith(held, ref)
  }
  return selectionAfterDrag(press, release, context, grab, ref)
}

// Spec: T-023c, AR-1, MK-11, MK-6, SL-6
/** @purity pure */
export function selectionFromInput(
  input: HumanInput,
  context: InputContext,
  judgedRung?: EscapeTarget | null,
): Selection {
  const held = context.selection

  if (input.kind === 'key') return selectionFromKey(input, context, judgedRung)
  if (!isPointerRelease(input)) return held

  const press = chartPressOf(input, context)
  if (press === null) return held
  if (!isPressedOnTaskGroupLanes(context, press)) return held

  const isAdding = press.at.modifiers.isShiftPressed || isParentPickingCtrlClick(press, input, context)

  switch (pickRowOf(press, input, context)) {
    case 'PTD-3':
      return selectionFromItemPress(input, press, context, isAdding)
    case 'PTD-5': {
      const rect = marqueeRect(press.at, input)
      if (rect.width === 0 && rect.height === 0) {
        return isAdding ? held : emptySelection()
      }
      const caught = caughtInMarquee(context, rect)
      return isAdding ? selectionOfAll([...held.items, ...caught]) : selectionOfAll(caught)
    }
    default:
      return held
  }
}
