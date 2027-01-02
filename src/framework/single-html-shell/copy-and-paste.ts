// File: SingleHtmlShell frame loop: copies the chosen task group or Tasks, and builds the command that pastes the copy back.
// @unit      UF-168  (docs/spec/05-07-design.md, table T-075)
// @component SingleHtmlShell, layer Framework (table T-062)
// @purity    non-pure

import { taskUidsIn, type Selection } from '../../entity/document-model/selection/selection'
import { readOnlyTaskGroupIdsOf, taskByUid, type ScheduleData, type TaskGroup } from '../../entity/document-model/schedule/schedule'
import { layoutFromSchedule } from '../../entity/layout-engine/schedule-layout/schedule-layout'
import type { DocumentCommand } from '../../use-case/apply-document-change/apply-document-change'
import { actualToPlannedDurationPercentCounterOf, editDocument, listsOf } from '../../use-case/edit-document/edit-document'
import {
  selectedObjectsIn,
  type ScreenSession,
  NOTHING_TO_DO_REASON,
  STACK_SAFETY_CAP_REASON,
} from '../../use-case/advance-screen-session/advance-screen-session'
import { DEFAULT_TASK_GROUP_NAME } from '../../adapter/screen-renderer/screen-renderer'
import type {
  FrameLoopHands,
  FrameValues,
} from './frame-loop'

type SelectionCopied = NonNullable<ScreenSession['selection']['copiedForPaste']>

// Spec: IMPS-293
// Why: one chosen task group wins over chosen Tasks; two task groups or nothing copy nothing (RS-27). see FR-033, SL-7b
/** @purity pure */
export function copiedForPasteOf(chosenTaskGroups: readonly string[], selected: Selection): SelectionCopied | null {
  if (chosenTaskGroups.length === 1) return { kind: 'taskGroup', taskGroupId: chosenTaskGroups[0] as string }
  if (chosenTaskGroups.length > 1) return null
  const uids = taskUidsIn(selected)
  return uids.length === 0 ? null : { kind: 'task', uids }
}

// Spec: IMPS-302
// Why: two or more paste targets refuse any paste, a task group copy or a Task copy alike (RS-27). see FR-033
/** @purity pure */
export function isPasteRefusedFor(chosenTaskGroups: readonly string[]): boolean {
  return chosenTaskGroups.length > 1
}

export type CopyAndPasteHands = Pick<
  FrameLoopHands,
  'readSession' | 'readHeld' | 'readValues' | 'readEnvironment' | 'sendToSession' | 'raiseNotification' | 'writeDocument'
  | 'settingsLimitsOf'
>

// Spec: SK-4, FR-033, IMPS-307
/** @purity non-pure */
export function copyForPaste(hands: CopyAndPasteHands): void {
  const session = hands.readSession()
  const copiedForPaste = copiedForPasteOf(session.selection.chosenTaskGroups, selectedObjectsIn(session))
  if (copiedForPaste === null) {
    hands.raiseNotification(NOTHING_TO_DO_REASON, null)
    return
  }
  hands.sendToSession({ type: 'copyTaken', copiedForPaste }, hands.readValues())
}

// Spec: SK-5, FR-033, IMPS-289, IMPS-303, IMPS-308, ST-7, CY-10, IMPS-288, DU-2, IV-2, RS-82, IMPS-300, IMPS-301
/** @purity non-pure */
export function pasteWhatWasCopied(hands: CopyAndPasteHands, frame: FrameValues): void {
  const { copiedForPaste: copied, chosenTaskGroups } = hands.readSession().selection
  if (copied === null || isPasteRefusedFor(chosenTaskGroups)) {
    hands.raiseNotification(NOTHING_TO_DO_REASON, null)
    return
  }
  const schedule = hands.readHeld().document.scheduleData
  const command = pasteCommandFor(chosenTaskGroups, copied, schedule)
  if (isStackSafetyCapReachedBy(hands, [command], frame)) {
    hands.raiseNotification(STACK_SAFETY_CAP_REASON, null)
    return
  }
  hands.writeDocument([command], frame)
}

// Why: one test for both roads that copy -- a cap that held the paste but not the drag would work in one place only.
/** @purity semi-pure-mutable */
function isStackSafetyCapReachedBy(
  hands: CopyAndPasteHands,
  bundle: readonly DocumentCommand[],
  frame: FrameValues,
): boolean {
  let document = hands.readHeld().document
  for (const command of bundle) {
    const folded = editDocument(document, command, hands.settingsLimitsOf(frame), DEFAULT_TASK_GROUP_NAME)
    if (!folded.ok) return false
    document = folded.document
  }
  const wouldDraw = layoutFromSchedule(
    document.scheduleData,
    frame.settingsMeasuredWith,
    frame.regions,
    undefined,
    hands.readEnvironment().taskGroupControlsHeightPx,
    null,
    actualToPlannedDurationPercentCounterOf(document.scheduleData),
  )
  return wouldDraw.stackSafetyCapReached !== null
}

// Spec: PTD-7, CY-8, CY-10, IMPS-304, IMPS-306, FR-033, ST-7, IMPS-288
/** @purity non-pure */
export function placeCopyDrag(
  hands: CopyAndPasteHands,
  bundle: readonly DocumentCommand[],
  picked: Selection,
  frame: FrameValues,
): void {
  if (isStackSafetyCapReachedBy(hands, bundle, frame)) {
    hands.raiseNotification(STACK_SAFETY_CAP_REASON, null)
    return
  }
  hands.writeDocument(bundle, frame)
  const schedule = hands.readHeld().document.scheduleData
  const isApplied = picked.items.every((one) => one.kind !== 'task' || taskByUid(schedule, one.uid) !== null)
  if (isApplied) hands.sendToSession({ type: 'objectsPicked', pickedObjects: picked }, frame)
}

// Why: pasted into the source or below it, the copy is the source's sibling, right after it (IMPS-300, AT-55).
/** @purity pure */
function pasteParentOf(
  chosenTaskGroups: readonly string[],
  copiedSubtree: Readonly<Record<string, string>>,
  schedule: ScheduleData,
  sourceTaskGroupId: string,
): string | null {
  if (chosenTaskGroups.length !== 1) return null
  const chosen = chosenTaskGroups[0] as string
  if (copiedSubtree[chosen] === undefined) return chosen
  const source = listsOf(schedule).taskGroups.find((one) => one.id === sourceTaskGroupId)
  return source?.parentTaskGroupId ?? null
}

// Spec: IMPS-286, IMPS-287
// Why: a copied source that is gone is still sent, so CM-8 refuses it by IV-2 and the paste is told RS-82, not RS-27.
/** @purity pure */
function taskPasteOf(schedule: ScheduleData, uids: readonly number[], targetId: string | undefined): DocumentCommand {
  const chosen = new Set(uids)
  const sources = (schedule.tasks ?? []).filter((task) => chosen.has(task.uid))
  const sourceTaskUids = sources.length === 0 ? uids : sources.map((task) => task.uid)
  const command = { type: 'pasteTasks', sourceTaskUids } as const
  if (targetId === undefined) return command
  const readOnlyIds = readOnlyTaskGroupIdsOf(schedule)
  const redirected = sources.filter((task) => readOnlyIds.has(task.grs.taskGroupId))
  if (redirected.length === 0) return command
  const taskGroupIdBySourceTaskUid = Object.fromEntries(redirected.map((task) => [task.uid, targetId]))
  return { ...command, placement: { shiftElapsedMinutes: 0, taskGroupIdBySourceTaskUid } }
}

/** @purity non-pure */
function pasteCommandFor(
  chosenTaskGroups: readonly string[],
  copied: SelectionCopied,
  schedule: ScheduleData,
): DocumentCommand {
  if (copied.kind === 'task') return taskPasteOf(schedule, copied.uids, chosenTaskGroups[0])
  const byParent = new Map<string | null, TaskGroup[]>()
  for (const taskGroup of listsOf(schedule).taskGroups) {
    const parentId = taskGroup.parentTaskGroupId ?? null
    byParent.set(parentId, [...(byParent.get(parentId) ?? []), taskGroup])
  }
  const newTaskGroupIds: Record<string, string> = {}
  const walking = [copied.taskGroupId]
  while (walking.length > 0) {
    const id = walking.pop() as string
    if (newTaskGroupIds[id] !== undefined) continue
    newTaskGroupIds[id] = crypto.randomUUID()
    for (const child of byParent.get(id) ?? []) walking.push(child.id)
  }
  const parentTaskGroupId = pasteParentOf(chosenTaskGroups, newTaskGroupIds, schedule, copied.taskGroupId)
  return {
    type: 'pasteTaskGroupSubtree',
    sourceTaskGroupId: copied.taskGroupId,
    ...(parentTaskGroupId === null ? {} : { parentTaskGroupId }),
    newTaskGroupIdBySourceTaskGroupId: newTaskGroupIds,
    // Why: a person's paste lands where it is seen, the copies below keep their values (JDG-3683); the command's absent is automatic.
    showMode: 'shown',
  }
}
