// File: SingleHtmlShell frame loop: jumps to a search hit (table T-332): finds the hit from the cell pressed and released, sends the view writes and the choice, and places a target the picture did not draw again on the next picture (SJ-0..SJ-10, AM-16).
// @unit      UF-228  (docs/spec/05-07-design.md, table T-075)
// @component SingleHtmlShell, layer Framework (table T-062)
// @purity    non-pure

import type { Document } from '../../entity/document-model/document/document'
import { emptySelection, selectionWith, type ItemRef } from '../../entity/document-model/selection/selection'
import { hasRoomBelowPinsIn, taskPlacement, type LayoutInView } from '../../entity/layout-engine/schedule-layout/schedule-layout'
import type { ScreenRegions } from '../../entity/layout-engine/screen-regions/screen-regions'
import type { DocumentCommand } from '../../use-case/apply-document-change/apply-document-change'
import { listsOf } from '../../use-case/edit-document/edit-document'
import { searchJumpCommands, searchJumpReachOf, searchJumpWrites } from '../../use-case/search-tasks/search-tasks'
import type { NotificationReason, ScreenSession, ScreenValuesEvent } from '../../use-case/advance-screen-session/advance-screen-session'
import type {
  commandFromInput,
  HumanInput,
  InputAction,
  PointerPress,
} from '../../adapter/input-command-translator/input-command-translator'
import type {
  DelayDiagnosisReportWindow,
  IconId,
  ScreenPart,
  ScreenViewReadings,
} from '../../adapter/screen-renderer/screen-renderer'
import { jumpLandingRingOf } from '../../adapter/svg-renderer/svg-renderer'
import { noteChoiceMoved } from './field-entry'
import type { AgentApiWiring, FrameLoopHands, FrameValues } from './frame-loop'

const REPORT_RESTORE_ENTRY: IconId = 'IC-131'

const SEARCH_HIT_JUMPED: ScreenValuesEvent = { type: 'searchHitJumped' }

const PINNED_TASK_GROUPS_LEAVE_NO_ROOM_REASON: NotificationReason = 'RS-66'

type SearchJumpCell = NonNullable<ScreenPart['searchJumpTarget']>

type JumpLandingHands = Pick<FrameLoopHands, 'readHeld' | 'sendToSession' | 'writeDocument'>

type SearchJumpHands = JumpLandingHands & Pick<FrameLoopHands, 'raiseNotification'>

// Spec: SJ-1, IN-1
/** @purity pure */
export function searchJumpOnRelease(input: HumanInput, press: PointerPress | null, on: ScreenPart | null): SearchJumpCell | null {
  if (input.kind !== 'pointer' || input.phase !== 'up' || press?.on == null) return null
  const pressedCell = press.on.searchJumpTarget ?? null
  const releasedCell = on?.searchJumpTarget ?? null
  if (pressedCell === null || releasedCell === null || press.on.windowGrab !== undefined) return null
  const isSameCell =
    pressedCell.kind === 'task'
      ? releasedCell.kind === 'task' && releasedCell.taskUid === pressedCell.taskUid
      : releasedCell.kind === 'commentBox' && releasedCell.commentBoxId === pressedCell.commentBoxId
  return isSameCell ? releasedCell : null
}

// Spec: SJ-2, SJ-4
/** @purity pure */
function searchHitOf(schedule: Document['scheduleData'], cell: SearchJumpCell): { readonly item: ItemRef; readonly taskGroupId: string | null } {
  const lists = listsOf(schedule)
  if (cell.kind === 'task') {
    const task = lists.tasks.find((one) => one.uid === cell.taskUid)
    return { item: { kind: 'task', uid: cell.taskUid }, taskGroupId: task?.grs.taskGroupId ?? null }
  }
  const target = lists.commentBoxes.find((one) => one.id === cell.commentBoxId)?.leaderTarget
  return { item: { kind: 'commentBox', id: cell.commentBoxId }, taskGroupId: target?.type === 'freePoint' ? target.taskGroupId : null }
}

// Spec: EL-21, SJ-0, SJ-2, UN-20
/** @purity semi-pure-mutable */
export function actionWithJumpViews(
  translated: ReturnType<typeof commandFromInput>,
  jumpViewWrites: (taskUid: number) => readonly DocumentCommand[],
): InputAction | null {
  const action = translated.action
  if (translated.landingMarked === undefined) return action
  const views = jumpViewWrites(translated.landingMarked.landedTaskUid)
  if (views.length === 0) return action
  if (action === null) return { kind: 'changeDocument', writes: [views] }
  if (action.kind !== 'changeDocument') return action
  const [first = [], ...rest] = action.writes
  return { ...action, writes: [[...views, ...first], ...rest] }
}

interface ReportBeforeJump {
  readonly windows: { readonly report: () => DelayDiagnosisReportWindow | null }
  readonly jumpViewWrites: (taskUid: number) => readonly DocumentCommand[]
  readonly answerReportEntry: (entry: IconId, filterColumn: string | null) => boolean
  readonly oweLanding: JumpLandingHold['owe']
  readonly openPropertyRow?: (row: string) => void
}

// Spec: T-332, SJ-0, SJ-2, SJ-3, SJ-4, SJ-5, SJ-6, SJ-8, SJ-10, UN-20, IMPS-630, IMPS-632, IMPS-637
// Why: placed on this picture; a target this picture does not draw is placed again on the picture its reveal draws (SJ-5).
/** @purity non-pure */
export function jumpToSearchHit(hands: SearchJumpHands, cell: SearchJumpCell | null, frame: FrameValues, report: ReportBeforeJump): void {
  if (cell === null) return
  const viewWrites = cell.kind === 'task' ? report.jumpViewWrites(cell.taskUid) : []
  if (report.windows.report()?.shown === 'maximized') report.answerReportEntry(REPORT_RESTORE_ENTRY, null)
  hands.sendToSession(SEARCH_HIT_JUMPED, frame)
  const document = hands.readHeld().document
  const hit = searchHitOf(document.scheduleData, cell)
  const hasRoom = hasRoomBelowPinsIn(frame.layout, frame.regions.taskGroupLanes, hit.taskGroupId)
  const reach = searchJumpReachOf(frame.layout, frame.geometry, frame.regions.taskGroupLanes, cell)
  const plan = searchJumpWrites(document, cell, hasRoom, reach)
  const writes = [...viewWrites, ...searchJumpCommands(plan, frame.unstoredZoom)]
  if (writes.length > 0) hands.writeDocument(writes, frame)
  hands.sendToSession({ type: 'objectsPicked', pickedObjects: selectionWith(emptySelection(), hit.item) }, frame)
  noteChoiceMoved(hands, frame)
  if (cell.kind === 'task' && typeof cell.propertyRowToOpen === 'string') report.openPropertyRow?.(cell.propertyRowToOpen)
  if (plan.isBlockedByPinnedTaskGroups) hands.raiseNotification(PINNED_TASK_GROUPS_LEAVE_NO_ROOM_REASON, null)
  else report.oweLanding(cell, reach.landing === null)
}

/** @purity pure */
function jumpLandingOf(cell: NonNullable<ScreenPart['searchJumpTarget']>) {
  if (cell.kind !== 'task') return { landedTarget: cell, landedRelatedTasks: [] }
  return { landedTarget: { kind: 'task' as const, taskUid: cell.taskUid }, landedRelatedTasks: cell.relatedTaskUids ?? [] }
}

// Spec: SJ-5, SJ-6, SJ-7, SJ-8, SJ-10, AM-16
// Why: asked again on the picture after the jump; a target the first picture did not draw is placed now (SJ-5).
/** @purity non-pure */
function landJump(hands: JumpLandingHands, owed: OwedJump, frame: FrameValues): boolean {
  const { target, isPlacedAgain } = owed
  const document = hands.readHeld().document
  const hasRoom = hasRoomBelowPinsIn(frame.layout, frame.regions.taskGroupLanes, searchHitOf(document.scheduleData, target).taskGroupId)
  const plan = searchJumpWrites(document, target, hasRoom, searchJumpReachOf(frame.layout, frame.geometry, frame.regions.taskGroupLanes, target))
  if (plan.isBlockedByPinnedTaskGroups) return false
  const placedAgain = isPlacedAgain ? searchJumpCommands({ ...plan, showModeWrites: [] }, frame.unstoredZoom) : []
  if (placedAgain.length > 0) hands.writeDocument(placedAgain, frame)
  hands.sendToSession({ type: 'searchJumpLanded', ...jumpLandingOf(target) }, frame)
  return true
}

interface OwedJump {
  readonly target: SearchJumpCell
  readonly isPlacedAgain: boolean
}

interface JumpLandingHold {
  readonly owe: (target: SearchJumpCell, isPlacedAgain: boolean) => void
  readonly land: (hands: JumpLandingHands, frame: FrameValues) => boolean
  readonly rippleOf: (
    screen: ScreenSession['screen'], layout: LayoutInView, geometry: FrameValues['geometry'], regions: ScreenRegions,
  ) => ScreenViewReadings['jumpRipple']
}

// Spec: SJ-5, SJ-10, AM-16
/** @purity non-pure */
export function owedJumpHolder(ask: () => void): JumpLandingHold {
  let owed: OwedJump | null = null
  let landings = 0
  return {
    /** @purity non-pure */
    owe(target, isPlacedAgain): void {
      owed = { target, isPlacedAgain }
      ask()
    },
    /** @purity non-pure */
    land(hands, frame): boolean {
      const taken = owed
      owed = null
      if (taken === null || !landJump(hands, taken, frame)) return false
      landings += 1
      return true
    },
    /** @purity semi-pure-mutable */
    rippleOf(screen, layout, geometry, regions) {
      const mark = screen.currentLandingMarkDisplayState
      if (mark.kind !== 'shown' || mark.landedBy !== 'jump') return undefined
      const ring = jumpLandingRingOf(layout, geometry, mark.landedTarget)
      return ring === null ? undefined : { ...ring, within: regions.taskGroupLanes, landing: landings }
    },
  }
}

// Spec: AM-16, SJ-0, SJ-5, SJ-9, SJ-10
/** @purity non-pure */
export function landingAgentHolder(
  holder: AgentApiWiring['shownTasks'], oweLanding: JumpLandingHold['owe'], readFrame: () => FrameValues | null,
): AgentApiWiring['shownTasks'] {
  if (holder === undefined) return undefined
  return {
    ...holder,
    /** @purity non-pure */
    holdJumpTarget: (taskUid) => {
      holder.holdJumpTarget(taskUid)
      const frame = readFrame()
      oweLanding({ kind: 'task', taskUid }, frame === null || taskPlacement(frame.layout, taskUid) === null)
    },
  }
}
