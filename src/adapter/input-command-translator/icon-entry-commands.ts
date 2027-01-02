// File: InputCommandTranslator: the answer to an entry pressed and released (table T-109).
// @unit      UF-259  (docs/spec/05-07-design.md, table T-075)
// @component InputCommandTranslator, layer Adapter (table T-062)
// @purity    pure

import type { Document } from '../../entity/document-model/document/document'
import { nextIssuedUid, type ScheduleData } from '../../entity/document-model/schedule/schedule'
import type { DocumentSettings } from '../../entity/document-model/document-settings/document-settings'
import { confirmationOwedBy, type DocumentCommand, settingsOf, type VisibleElement } from '../../use-case/edit-document/edit-document'
import {
  CONFIRMATION_MANNER,
  type ArmModeArmedState,
  type FileFlowOwedAction,
  type NotificationReason,
  type ScreenValues,
  type SessionEvent,
} from '../../use-case/advance-screen-session/advance-screen-session'
import { ASSIGNEE_LIST_SEPARATOR, type FieldCommit } from '../screen-renderer/screen-renderer'
import type { HumanInput, PointerInput } from './input-source'
import { commandFromArmingEntry } from './armed-placement'
import { displayScaleStep } from './display-scale-steps'
import { commandFromPanelDivider, commandFromScrollbar } from './frame-drags'
import { commandFromRowGrab, grabbedTaskGroupId } from './task-group-grab'
import { commandFromTaskGroupPanelEntry } from './task-group-tree-entrances'
import { fitWrites, keyZoomFactor, statusLineWrites, verticalZoomAnswer, zoomTimes, zoomWrites } from './zoom-and-fit'
import { FONT_SIZE_PRESETS, settledText } from './field-commit'
import { isElementVisible, settingOr } from './scroll-anchors'
import {
  acted,
  alignWrites,
  changed,
  changedInOrder,
  chosenOnScreenTaskCount,
  CONSUMED_ELSEWHERE,
  DOCUMENT_TITLE_PART,
  FIELD_CTRL_KEYS,
  followingTravel,
  type InputAction,
  type InputContext,
  isCombo,
  isSingleCharacterKey,
  KEY,
  nothingToDo,
  type PointerPress,
  scheduleDataOf,
  type SpentEntranceSituation,
  type TranslatedInput,
  UNASSIGNED,
} from './input-command-translator'

export const ENTRY = {
  openDocument: 'IC-1',
  exportChooser: 'IC-2',
  copyPicture: 'IC-3',
  isBaselineVisible: 'IC-4',
  undo: 'IC-5',
  redo: 'IC-6',
  palette: 'IC-7',
  fitToScreen: 'IC-10',
  fullScreen: 'IC-11',
  zoomTimeOut: 'IC-12',
  zoomTimeIn: 'IC-13',
  zoomVerticalOut: 'IC-14',
  zoomVerticalIn: 'IC-15',
  displayScaleDown: 'IC-104',
  displayScaleUp: 'IC-105',
  themePreference: 'IC-16',
  documentSettingsProperties: 'IC-17',
  imageToJsonPrompt: 'IC-115',
  agentApi: 'IC-20',
  help: 'IC-22',
  fontSizeStep: 'IC-99',
  isThemeMonochrome: 'IC-100',
  stackDirection: 'IC-101',
  watermark: 'IC-41',
  statusLine: 'IC-44',
  alignStart: 'IC-37',
  alignFinish: 'IC-38',
  dualCursor: 'IC-45',
  milestoneList: 'IC-50',
  paletteMinimize: 'IC-75',
  interactionRecord: 'IC-76',
  closeSurface: 'IC-52',
  paletteGrabBand: 'IC-53',
  expandBelowButton: 'IC-58',
  collapseButton: 'IC-59',
  collapseBelowButton: 'IC-77',
  expandOneLevelButton: 'IC-90',
  taskGroupAddChild: 'IC-91',
  taskGroupExpanderOpenAll: 'IC-74',
  taskGroupExpanderCloseAll: 'IC-78',
  taskGroupExpanderOpenLevelZero: 'IC-92',
  taskGroupAddTopTaskGroup: 'IC-93',
  pinButton: 'IC-60',
  taskGroupDelete: 'IC-82',
  taskGroupDeleteAll: 'IC-106',
  resourceList: 'IC-62',
  resourceListChooseAll: 'IC-63',
  resourceListClearChosen: 'IC-64',
  resourceListChooseUnreferenced: 'IC-65',
  resourceListChosen: 'IC-67',
  resourceListUnchosen: 'IC-68',
  search: 'IC-117',
  windowMinimize: 'IC-129',
  windowMaximize: 'IC-130',
  windowRestore: 'IC-131',
  // Why: IC-134 and IC-165 of T-344 are fields, settled through screenEventFromFieldCommit, so they are not listed here;
  // IC-132 and the window's title row are the shell's, which holds the window (S-639).
  holidayWeekday: 'IC-133',
  holidayExceptionAdd: 'IC-135',
  holidayExceptionDelete: 'IC-136',
  holidayExceptionWorking: 'IC-137',
  holidayApply: 'IC-138',
  holidayRangeAdd: 'IC-163',
  holidayRangeDelete: 'IC-164',
} as const

/** @purity pure */
function visibleElementOfEntry(entry: string): VisibleElement | null {
  if (!Object.prototype.hasOwnProperty.call(VISIBLE_ELEMENT_BY_ENTRY, entry)) return null
  return VISIBLE_ELEMENT_BY_ENTRY[entry] ?? null
}

type PressedGuideCursor = Exclude<ScreenValues['guideCursorMode'], 'none'>

/** @purity pure */
export function guideCursorModeOfEntry(entry: string): PressedGuideCursor | null {
  if (!Object.prototype.hasOwnProperty.call(GUIDE_CURSOR_MODE_BY_ENTRY, entry)) return null
  return GUIDE_CURSOR_MODE_BY_ENTRY[entry] ?? null
}

type FontSizeStep = NonNullable<DocumentSettings['fontSizePreset']>

/** @purity pure */
function nextFontSizeStep(current: FontSizeStep): FontSizeStep {
  const at = FONT_SIZE_PRESETS.indexOf(current)
  return FONT_SIZE_PRESETS[(at + 1) % FONT_SIZE_PRESETS.length] as FontSizeStep
}

export type Armed = ArmModeArmedState

// Trap: the arm types shapeKind and glyph as bare strings; a misspelling here compiles and arms nothing.
const ARMED_BY_ENTRY: Readonly<Record<string, Armed>> = {
  'IC-23': { kind: 'taskShapeArmed', shapeKind: 'rectangle' },
  'IC-24': { kind: 'taskShapeArmed', shapeKind: 'chevron' },
  'IC-25': { kind: 'taskShapeArmed', shapeKind: 'arrow' },
  'IC-26': { kind: 'taskShapeArmed', shapeKind: 'dumbbell' },
  'IC-27': { kind: 'milestoneShapeArmed', glyph: 'circle' },
  'IC-28': { kind: 'milestoneShapeArmed', glyph: 'hexagon' },
  'IC-29': { kind: 'milestoneShapeArmed', glyph: 'pentagon' },
  'IC-30': { kind: 'milestoneShapeArmed', glyph: 'diamond' },
  'IC-31': { kind: 'milestoneShapeArmed', glyph: 'square' },
  'IC-32': { kind: 'milestoneShapeArmed', glyph: 'star' },
  'IC-33': { kind: 'milestoneShapeArmed', glyph: 'triangleUp' },
  'IC-34': { kind: 'milestoneShapeArmed', glyph: 'triangleDown' },
  'IC-83': { kind: 'milestoneShapeArmed', glyph: 'file' },
  'IC-84': { kind: 'milestoneShapeArmed', glyph: 'box' },
  'IC-85': { kind: 'milestoneShapeArmed', glyph: 'floppyDisk' },
  'IC-86': { kind: 'milestoneShapeArmed', glyph: 'cylinder' },
  'IC-87': { kind: 'milestoneShapeArmed', glyph: 'meetingPeople' },
  'IC-88': { kind: 'milestoneShapeArmed', glyph: 'smilingFace' },
  'IC-89': { kind: 'milestoneShapeArmed', glyph: 'beerMug' },
  'IC-35': { kind: 'commentBoxArmed' },
  'IC-36': { kind: 'highlightBoxArmed' },
  'IC-61': { kind: 'dependencyArmed' },
  'IC-142': { kind: 'parentTaskArmed' },
}

// Spec: IMPS-1881, IMPS-1882
/** @purity pure */
export function armedByEntry(entry: string): Armed | null {
  return Object.prototype.hasOwnProperty.call(ARMED_BY_ENTRY, entry)
    ? (ARMED_BY_ENTRY[entry] as Armed)
    : null
}

// Spec: IN-5a, SV-5, SK-2
// Why: Enter too, while the word field holds the focus: SV-5 hands it to the browser, not SK-19.
/** @purity pure */
export function isTypedIntoSearchWord(input: HumanInput, context: InputContext): boolean {
  if (input.kind !== 'key' || context.isSearchWordFocused !== true) return false
  const key = input.key
  if (isCombo(input.modifiers, true, false, false)) return FIELD_CTRL_KEYS.has(key)
  if (!isCombo(input.modifiers, false, false, false) && !isCombo(input.modifiers, false, true, false)) return false
  return isSingleCharacterKey(key) || key === KEY.del || key === KEY.backspace || key === KEY.enter
}

export const VIEW_SCALE_ENTRIES: readonly string[] = [
  ENTRY.zoomTimeOut,
  ENTRY.zoomTimeIn,
  ENTRY.zoomVerticalOut,
  ENTRY.zoomVerticalIn,
  ENTRY.displayScaleDown,
  ENTRY.displayScaleUp,
]

// Spec: T-109, IN-1, FR-085, OP-15, MK-9, IMPS-1452, IMPS-1943, IMPS-1114, IMPS-1214, IMPS-152, IMPS-177
/** @purity pure */
export function commandFromEntry(
  release: PointerInput,
  press: PointerPress,
  context: InputContext,
): TranslatedInput {
  const on = press.on
  if (on === null) return CONSUMED_ELSEWHERE
  // Trap: before the entry === null branch: divider, scrollbar and GR-20 presses carry no entry.
  if (on.dividerPanel !== null) return commandFromPanelDivider(on.dividerPanel, release, press, context)
  if (on.scrollbarAxis !== undefined) {
    return commandFromScrollbar(on.scrollbarAxis, release, press, context)
  }
  const grabbed = grabbedTaskGroupId(press)
  if (grabbed !== null) return commandFromRowGrab(release, press, context, grabbed)
  if (on.entry === null) {
    if (on.taskGroupId !== null) {
      if (press.at.clickCount >= 2) {
        return acted({ kind: 'editInPlace', target: { kind: 'taskGroupName', taskGroupId: on.taskGroupId } })
      }
      return acted({
        kind: 'chooseTaskGroup',
        taskGroupId: on.taskGroupId,
        isExtending: press.at.modifiers.isShiftPressed,
      })
    }
    if (on.part === DOCUMENT_TITLE_PART && press.at.clickCount >= 2) {
      return acted({ kind: 'editInPlace', target: { kind: 'documentTitle' } })
    }
    // Trap: consuming this breaks caret placement in FR-035's name field, settled on pointerup.
    return UNASSIGNED
  }
  const entry = on.entry
  if (entry === ENTRY.isBaselineVisible && (scheduleDataOf(context).baselineTasks ?? []).length === 0) {
    return acted({ kind: 'openDocumentFile', openRoute: 'baseline' })
  }
  const element = visibleElementOfEntry(entry)
  if (element !== null) return commandFromVisibleElement(element, context)
  // Why: screenStateFromInput answers a guide cursor entry; no document command follows it.
  if (guideCursorModeOfEntry(entry) !== null) return CONSUMED_ELSEWHERE
  const treeAnswer = commandFromTaskGroupPanelEntry(entry, on.taskGroupId, context)
  if (treeAnswer !== null) return treeAnswer

  switch (entry) {
    case ENTRY.openDocument:
      return acted({ kind: 'openDocumentFile' })
    case ENTRY.copyPicture:
      return acted({ kind: 'copyPictureToClipboard' })
    case ENTRY.undo:
      return acted({ kind: 'undoEdit' })
    case ENTRY.redo:
      return acted({ kind: 'redoEdit' })
    case ENTRY.fitToScreen:
      return changedInOrder(fitWrites(context))
    // Trap: while held, the same press is answered again; these arms must not read the release.
    case ENTRY.zoomTimeIn:
    case ENTRY.zoomTimeOut: {
      const factor = keyZoomFactor(context, entry === ENTRY.zoomTimeIn)
      return changed(zoomWrites(context, zoomTimes(context, factor, 'x'), null, null, null))
    }
    // Trap: at an end the message alone tells it; an FR-029 notification beside it is forbidden.
    case ENTRY.zoomVerticalIn:
    case ENTRY.zoomVerticalOut:
      return verticalZoomAnswer(context, keyZoomFactor(context, entry === ENTRY.zoomVerticalIn), null, null)
    case ENTRY.displayScaleDown:
    case ENTRY.displayScaleUp:
      return displayScaleStep(context, entry === ENTRY.displayScaleUp ? 1 : -1)
    case ENTRY.fontSizeStep:
    case ENTRY.isThemeMonochrome:
    case ENTRY.stackDirection:
      return changed([lookToggleOf(entry, settingsOf(context.document))])
    case ENTRY.statusLine:
      return changed(statusLineWrites(context))
    case ENTRY.paletteGrabBand:
      return acted({ kind: 'moveCommandPalette', by: followingTravel(release, press) })
    case ENTRY.alignStart:
    case ENTRY.alignFinish:
      // Trap: count chosen Tasks among drawn task groups (a fold hides one without changing Selection),
      // and read Selection, not the drawn palette, which can be a skipped paint old.
      if (context.selection.isOrdered && chosenOnScreenTaskCount(context) >= 2) {
        return changed(alignWrites(context, entry === ENTRY.alignStart))
      }
      return nothingToDo('noTaskChosenToAlignWith')
    case ENTRY.documentSettingsProperties:
      return acted({ kind: 'toggleDocumentSettingsProperties' })
    case ENTRY.agentApi:
      return acted({ kind: 'toggleAgentApi' })
    case ENTRY.imageToJsonPrompt:
      return acted({ kind: 'copyImageToJsonPrompt' })
    case ENTRY.resourceListChooseAll:
    case ENTRY.resourceListClearChosen:
    case ENTRY.resourceListChooseUnreferenced:
      return resourceListChoiceCommand(entry, context)
    case ENTRY.resourceListChosen:
    case ENTRY.resourceListUnchosen: {
      if (on.resourceUid === null) return CONSUMED_ELSEWHERE
      return acted({ kind: 'toggleChosenResource', uid: on.resourceUid })
    }
    default:
      return commandFromArmingEntry(entry, context)
  }
}

// Spec: IMPS-153
// Why: the three header toggles of the look, each one step of its stored setting (FR-039, FR-041).
/** @purity pure */
function lookToggleOf(entry: string, settings: DocumentSettings): DocumentCommand {
  if (entry === ENTRY.fontSizeStep) {
    return { type: 'editDocumentSettings', set: { fontSizePreset: nextFontSizeStep(settingOr(settings, 'fontSizePreset')) } }
  }
  if (entry === ENTRY.isThemeMonochrome) {
    return { type: 'editDocumentSettings', set: { isThemeMonochrome: !settingOr(settings, 'isThemeMonochrome') } }
  }
  const isUpNow = settingOr(settings, 'taskPlacementDirection') === 'bottomToTop'
  return { type: 'editDocumentSettings', set: { taskPlacementDirection: isUpNow ? 'topToBottom' : 'bottomToTop' } }
}

// Spec: IMPS-861, IMPS-865
/** @purity pure */
function commandFromVisibleElement(element: VisibleElement, context: InputContext): TranslatedInput {
  // Trap: read the document, not the drawn entry: a skipped paint leaves it stale and stuck.
  const isVisibleNow = isElementVisible(settingsOf(context.document), element)
  const name = element.slice(element.indexOf('.') + 1)
  return changed([{ type: 'editDocumentSettings', set: { scheduleCanvasElements: { [name]: !isVisibleNow } } }])
}

// Spec: IMPS-1109, IMPS-1112
// Why: a press that leaves the choice as it is, or finds no assignee to choose, changes nothing (FR-029).
/** @purity pure */
function resourceListChoiceCommand(entry: string, context: InputContext): TranslatedInput {
  const schedule = scheduleDataOf(context)
  const uids = resourceListChoiceOfEntry(entry, schedule, context.listedResourceUids)
  const listed = new Set((schedule.resources ?? []).map((one) => one.uid))
  const chosen = new Set((context.chosenResources ?? []).filter((uid) => listed.has(uid)))
  const isSameChoice = uids.length === chosen.size && uids.every((uid) => chosen.has(uid))
  const isIdle = entry === ENTRY.resourceListClearChosen ? chosen.size === 0 : uids.length === 0 || isSameChoice
  return isIdle ? nothingToDo(null) : acted({ kind: 'chooseResources', uids })
}

/** @purity pure */
function resourceListChoiceOfEntry(entry: string, schedule: ScheduleData, listedUids?: readonly number[]): readonly number[] {
  if (entry === ENTRY.resourceListClearChosen) return []
  const listed = listedUids === undefined ? null : new Set(listedUids)
  const resources = (schedule.resources ?? []).filter((one) => listed === null || listed.has(one.uid))
  if (entry === ENTRY.resourceListChooseAll) return resources.map((one) => one.uid)
  const referred = new Set<number>()
  for (const assignment of schedule.assignments ?? []) {
    if (assignment.resourceUid !== undefined) referred.add(assignment.resourceUid)
  }
  return resources.filter((one) => !referred.has(one.uid)).map((one) => one.uid)
}

export const NOTIFICATION_REASON_OF_SPENT_ENTRANCE: Readonly<
  Record<SpentEntranceSituation, NotificationReason>
> = {
  noFoldedTaskGroupBelow: 'RS-28',
  noUnfoldedTaskGroupBelow: 'RS-29',
  taskGroupIsOpenWithNoHiddenChild: 'RS-30',
  noFoldedTaskGroupAtAll: 'RS-31',
  noUnfoldedTaskGroupAtAll: 'RS-32',
  onlyOneOfPlanAndActualShown: 'RS-33',
  noTaskChosenToAlignWith: 'RS-34',
  noTaskGroupToPutTheAnnotationOn: 'RS-44',
  taskGroupIsAtTheDeepestLevel: 'RS-46',
  barShapeReleasedWithoutADrag: 'RS-53',
  milestoneCannotBeAParent: 'RS-69',
  derivedParentCannotBePicked: 'RS-70',
  childInBatchWouldFormALoop: 'RS-95',
}

/** @purity pure */
export function changeQuestionRaisedBy(
  action: Extract<InputAction, { readonly kind: 'changeDocument' }>,
  document: Document,
): Extract<SessionEvent, { readonly type: 'changeQuestionRaised' }> | null {
  const deletion = confirmationOwedBy(action.writes.flat(), document, action.question)
  if (deletion === null) return null
  const owedAction: FileFlowOwedAction = { kind: 'changeDocument', writes: action.writes, created: action.created ?? null }
  return { type: 'changeQuestionRaised', question: { manner: CONFIRMATION_MANNER, ...deletion }, owedAction }
}

// <generated -- do not edit by hand>
// Single source of truth:
//   docs/spec/_assets/tbl-glossary.md (table T-109)
// Rebuild: npm run gen   ||   npm run gen:check fails on drift.
// Spec: T-109, FR-049
const VISIBLE_ELEMENT_BY_ENTRY: Readonly<Record<string, 'scheduleCanvasElements.isBaselineOutlineVisible' | 'scheduleCanvasElements.isPlanBarVisible' | 'scheduleCanvasElements.isActualBarVisible' | 'scheduleCanvasElements.isProgressLineVisible' | 'scheduleCanvasElements.isProgressStatusMarkVisible' | 'scheduleCanvasElements.isDateGridLinesVisible' | 'scheduleCanvasElements.isTaskGroupGridLinesVisible' | 'scheduleCanvasElements.isAssigneeLabelVisible' | 'scheduleCanvasElements.isActualToPlannedDurationLabelVisible' | 'scheduleCanvasElements.isDependencyLineVisible' | 'scheduleCanvasElements.isPlanDatesVisible'>> = {
  'IC-4': 'scheduleCanvasElements.isBaselineOutlineVisible',
  'IC-8': 'scheduleCanvasElements.isPlanBarVisible',
  'IC-9': 'scheduleCanvasElements.isActualBarVisible',
  'IC-39': 'scheduleCanvasElements.isProgressLineVisible',
  'IC-40': 'scheduleCanvasElements.isProgressStatusMarkVisible',
  'IC-42': 'scheduleCanvasElements.isDateGridLinesVisible',
  'IC-43': 'scheduleCanvasElements.isTaskGroupGridLinesVisible',
  'IC-79': 'scheduleCanvasElements.isAssigneeLabelVisible',
  'IC-80': 'scheduleCanvasElements.isActualToPlannedDurationLabelVisible',
  'IC-81': 'scheduleCanvasElements.isDependencyLineVisible',
  'IC-103': 'scheduleCanvasElements.isPlanDatesVisible',
}

// Spec: T-109, FR-048
const GUIDE_CURSOR_MODE_BY_ENTRY: Readonly<Record<string, 'crosshair' | 'single-vertical'>> = {
  'IC-47': 'crosshair',
  'IC-48': 'single-vertical',
}
// </generated>

const UNASSIGN_TOKEN = '-'

// Spec: AS-8
/** @purity pure */
function resourceUidOfName(schedule: ScheduleData, name: string): number | null {
  let found: number | null = null
  for (const resource of (schedule.resources ?? [])) {
    if (resource.name !== name) continue
    if (found === null || resource.uid < found) found = resource.uid
  }
  return found
}

// Spec: AS-9
/** @purity pure */
function resourceUidOfChoice(schedule: ScheduleData, text: string): number | null {
  const uid = Number(text)
  if (!Number.isInteger(uid)) return null
  // Trap: ask the roster: a uid gone since the list was drawn writes nothing.
  return (schedule.resources ?? []).some((one) => one.uid === uid) ? uid : null
}

// Spec: AS-5, AS-8
/** @purity pure */
function resourceUidOfCommit(schedule: ScheduleData, text: string, pick: FieldCommit['pick']): number | null {
  return pick === 'candidate' ? resourceUidOfChoice(schedule, text) : resourceUidOfName(schedule, text)
}

// Spec: AS-5, AS-10, AS-13, IC-125, IC-126, IMPS-203
// Why: one undo step; check-all seats the named people not yet seated, after the seated, so the primary stays.
/** @purity pure */
function commandsFromAssigneeList(
  schedule: ScheduleData,
  taskUid: number,
  onTask: ReadonlySet<number | undefined>,
  text: string,
  pick: 'all' | 'none',
): readonly DocumentCommand[] {
  const known = text
    .split(ASSIGNEE_LIST_SEPARATOR)
    .map((one) => resourceUidOfChoice(schedule, one))
    .filter((uid): uid is number => uid !== null)
  if (pick === 'none') {
    return known
      .filter((uid) => onTask.has(uid))
      .map((resourceUid): DocumentCommand => ({ type: 'deleteAssignment', taskUid, resourceUid }))
  }
  return [...new Set(known)]
    .filter((uid) => !onTask.has(uid))
    .map((resourceUid): DocumentCommand => ({ type: 'createAssignment', taskUid, resourceUid }))
}

// Spec: AS-3, AS-5, AS-7, AS-8, AS-9, AS-10, AS-12, T-225, AS-4, IMPS-192, IMPS-202
/** @purity pure */
export function commandsFromAssigneeField(
  schedule: ScheduleData,
  taskUid: number,
  seatedUid: number | null,
  text: string,
  pick: FieldCommit['pick'],
): readonly DocumentCommand[] {
  const onTask = new Set<number | undefined>(
    (schedule.assignments ?? []).filter((one) => one.taskUid === taskUid).map((one) => one.resourceUid),
  )
  if (pick === 'all' || pick === 'none') return commandsFromAssigneeList(schedule, taskUid, onTask, text, pick)
  const settled = settledText(text)
  // Trap: a line drawn before its person was taken off (UN-15) must write nothing: CM-45 refuses
  // a pair not held, and AG-3 then throws the whole bundle away.
  if (settled === null || (seatedUid !== null && !onTask.has(seatedUid))) return []
  const unseat: readonly DocumentCommand[] =
    seatedUid === null ? [] : [{ type: 'deleteAssignment', taskUid, resourceUid: seatedUid }]
  if (settled === UNASSIGN_TOKEN) return unseat

  const held = pick === 'add' ? null : resourceUidOfCommit(schedule, settled, pick)
  if (held !== null) {
    return onTask.has(held) ? [] : [{ type: 'createAssignment', taskUid, resourceUid: held }, ...unseat]
  }
  if (pick !== 'add') return []

  return [
    { type: 'createResource', name: settled },
    {
      type: 'createAssignment',
      taskUid,
      // Trap: read before the bundle runs; it names the resource CM-40 makes only while nothing
      // ahead of CM-44 in this bundle but CM-40 issues a uid.
      resourceUid: nextIssuedUid(schedule),
    },
    ...unseat,
  ]
}
