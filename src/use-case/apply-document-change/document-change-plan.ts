// File: ApplyDocumentChange: The pure half of ApplyDocumentChange: steps WS-1 to WS-5 for both write roads.
// @unit      UF-9   (docs/spec/05-07-design.md, table T-075)
// @component ApplyDocumentChange, layer UseCase (table T-062)
// @purity    pure

import type { Document } from '../../entity/document-model/document/document'
import type { DocumentSettings } from '../../entity/document-model/document-settings/document-settings'
import {
  advancedStamp,
  isStampMatched,
  type DocumentStamp,
  type Editor,
} from '../../entity/document-model/document-stamp/document-stamp'
import {
  emptyHistory,
  historyWithStep,
  type EditHistory,
  type HistoryLimits,
} from '../../entity/document-model/edit-history/edit-history'
import {
  scheduleViolations,
  slopeRoomMinutesOf,
  withCompletedCustomColors,
  workingCalendarOf,
  type ScheduleData,
  type TaskGroup,
} from '../../entity/document-model/schedule/schedule'
import {
  editDocument,
  isSameValue,
  settingsOf,
  withOptional,
  withScheduleData,
  type ChangeLogAuthorship,
  type DocumentCommand,
  type DrawnTipLanePercents,
  type EditReport,
  type InvariantRefusal,
  type InvariantRow,
  type Refusal,
  type SettingsLimits,
} from '../edit-document/edit-document'
import { importDocument, type ImportRefusal, type ImportRequest } from '../import-document/import-document'
import { redoEdit } from '../redo-edit/redo-edit'
import { undoEdit, type ChangeStep, type HeldDocument } from '../undo-edit/undo-edit'

export interface WriteReadiness {
  readonly isGestureInFlight: boolean
  readonly isEditingInPlace: boolean
  readonly isQuestionAsked: boolean
  readonly isDeliveringNotices: boolean
}

export interface PlanInput {
  readonly document: Document
  readonly expectedStamp: DocumentStamp | undefined
  readonly commands: readonly DocumentCommand[]
  readonly moment: WriteReadiness
  readonly history: EditHistory<ChangeStep>
  readonly historyLimits: HistoryLimits
  readonly settingsLimits: SettingsLimits
  readonly defaultTaskGroupName: string
  readonly newTaskGroupId: string
  readonly editedBy: string
  readonly isAgentWrite?: boolean
  readonly updatedAt: string
  // Spec: IMPS-833, FA-11, IMPS-2363
  // Why: optional: only the screen draws the tips (without them a snapped tip goes free at the lane middle); only the fix entrances set isDelayFix.
  readonly drawnTipLanePercents?: DrawnTipLanePercents
  readonly isDelayFix?: boolean
}

export type StampRefusal = { readonly step: 'WS-1'; readonly reason: 'staleStamp' }

export type MomentRefusal = {
  readonly step: 'WS-2'
  readonly reason: 'dragInProgress' | 'inPlaceEditInProgress' | 'questionInProgress' | 'noticeDeliveryInProgress'
}

export type ChangeRefusal =
  | StampRefusal
  | MomentRefusal
  | { readonly step: 'WS-3'; readonly reason: 'refused'; readonly refusals: readonly BatchRefusal[] }

// Spec: AG-3, AV-22
// Why: a refusal of one command keeps the command's place in the batch, which AV-22 hands the caller as commandIndex.
export type BatchRefusal = Refusal & { readonly commandIndex: number }

export type ChangePlan =
  | { readonly ok: false; readonly refusal: ChangeRefusal }
  | {
      readonly ok: true
      readonly document: Document
      readonly history: EditHistory<ChangeStep>
      readonly isScheduleDataUpdated: boolean
      readonly report: EditReport
    }

type EditSettingsCommand = Extract<DocumentCommand, { readonly type: 'editDocumentSettings' }>

type SettingsKey = keyof DocumentSettings

// Spec: T-027, UN-7, UN-8, UN-16, IMPS-205
// Trap: never list a key the history owns; keeping it would silently undo the undo.
const KEYS_OUTSIDE_HISTORY: readonly SettingsKey[] = [
  'scheduleCanvasElements',
  'isTimeOfDayVisible',
  'taskGroupPanelWidthPx',
  'isTaskGroupPanelWidthFixed',
  'dayWidthPx',
  'scrollPosition',
]

const VIEW_PLACE_KEYS: readonly SettingsKey[] = ['dayWidthPx', 'scrollPosition']

type VerticalZoomKey = keyof NonNullable<DocumentSettings['verticalZoom']>

// Spec: UN-8, T-027
// Why: JDG-3676: every vertical zoom and the fit write the shown depth with the ratio; both stay outside the history.
const VERTICAL_ZOOM_KEYS_OUTSIDE_HISTORY: readonly VerticalZoomKey[] = ['ratio', 'automaticallyShownDepth']

/** @purity pure */
function writesOnly(command: EditSettingsCommand, keys: readonly SettingsKey[]): boolean {
  const setKeys = Object.keys(command.set ?? {}) as SettingsKey[]
  return setKeys.every((key) => keys.includes(key)) && command.clear === undefined
}

/** @purity pure */
function isVerticalZoomOnly(command: Extract<DocumentCommand, { readonly type: 'editVerticalZoom' }>): boolean {
  const zoom = command.set?.verticalZoom ?? {}
  return (Object.keys(zoom) as VerticalZoomKey[]).every((key) => VERTICAL_ZOOM_KEYS_OUTSIDE_HISTORY.includes(key))
}

const PAGE_EXPANDED_COMMANDS: ReadonlySet<DocumentCommand['type']> = new Set(['zoomToFit', 'verticalZoomIn', 'verticalZoomOut', 'verticalZoomTo'])

// Spec: T-027, AG-10, IMPS-205, IMPS-218, UN-1, UN-2, UN-4, UN-6a, UN-15, UN-17, UN-22, UN-23, IMPS-1403, IMPS-157, IMPS-724, ZE-12, CM-120
// Trap: change with KEYS_OUTSIDE_HISTORY; FR-031's zoomToFit (no step) and CM-72 (a step) stay apart (UN-8).
/** @purity pure */
function isUndoable(command: DocumentCommand): boolean {
  if (PAGE_EXPANDED_COMMANDS.has(command.type)) return false
  if (command.type === 'editVerticalZoom') return !isVerticalZoomOnly(command)
  return command.type !== 'editDocumentSettings' || !writesOnly(command, KEYS_OUTSIDE_HISTORY)
}

// Spec: IMPS-216, IMPS-979, OP-23
// Why: the very document when nothing outside the history moved, so isBackToSavedDocument holds.
/** @purity pure */
export function withViewValuesOf(document: Document, leaving: Document): Document {
  const kept = settingsOf(leaving)
  const held = settingsOf(document)
  const isZoomKept = VERTICAL_ZOOM_KEYS_OUTSIDE_HISTORY.every((key) => Object.is(held.verticalZoom?.[key], kept.verticalZoom?.[key]))
  if (isZoomKept && KEYS_OUTSIDE_HISTORY.every((key) => Object.is(held[key], kept[key]))) return document
  let settings = KEYS_OUTSIDE_HISTORY.reduce<DocumentSettings>((row, key) => withOptional(row, key, kept[key]), held)
  if (!isZoomKept) {
    const zoom = VERTICAL_ZOOM_KEYS_OUTSIDE_HISTORY.reduce((row, key) => withOptional(row, key, kept.verticalZoom?.[key]), held.verticalZoom ?? {})
    settings = withOptional(settings, 'verticalZoom', Object.keys(zoom).length === 0 ? undefined : zoom)
  }
  return { ...document, documentSettings: settings }
}

/** @purity pure */
function keepingColumnsOutsideHistory(restored: HeldDocument, leaving: Document): HeldDocument {
  const document = withViewValuesOf(restored.document, leaving)
  return document === restored.document ? restored : { document, history: restored.history }
}

// Why: two documents that differ only in the values a write outside the history writes hold the same schedule; no unsaved edit lies between them.
/** @purity pure */
export function isSameApartFromViewValues(one: Document, other: Document): boolean {
  return isSameValue(withViewValuesOf(one, other), other)
}

// Spec: OP-22
// Why: a discard holds only against the last unsavedEditsExist refusal, so an edit made after the person was asked stays (SCN-223).
/** @purity pure */
export function isUnsavedEditsDiscardAgreed(held: Document, refused: Document | null, expectedStamp: DocumentStamp | null): boolean {
  if (refused === null || expectedStamp === null) return false
  return refusalOfStamp(expectedStamp, refused.documentStamp ?? TEMPLATE_STAMP) === null && isSameApartFromViewValues(held, refused)
}

const TEMPLATE_STAMP: DocumentStamp = { lastEditedBy: { type: 'template' } }

type VerticalZoom = NonNullable<DocumentSettings['verticalZoom']>

export interface ChangedViewValues {
  readonly settings: Partial<DocumentSettings>
  readonly verticalZoom: Partial<VerticalZoom>
}

// Why: the view values the person or the Agent API moved since the unsaved edits went away; a value taken away is not kept.
/** @purity pure */
export function changedViewValuesOf(current: Document, saved: Document): ChangedViewValues {
  const now = settingsOf(current)
  const then = settingsOf(saved)
  const settings: Record<string, unknown> = {}
  for (const key of KEYS_OUTSIDE_HISTORY) {
    if (now[key] !== undefined && !isSameValue(now[key], then[key])) settings[key] = now[key]
  }
  const verticalZoom: Record<string, unknown> = {}
  for (const key of VERTICAL_ZOOM_KEYS_OUTSIDE_HISTORY) {
    const value = now.verticalZoom?.[key]
    if (value !== undefined && !isSameValue(value, then.verticalZoom?.[key])) verticalZoom[key] = value
  }
  return { settings: settings as Partial<DocumentSettings>, verticalZoom: verticalZoom as Partial<VerticalZoom> }
}

// Spec: AT-128, AT-224, AT-225
/** @purity pure */
function editorOf(editedBy: string, isAgentWrite = editedBy !== 'user'): Exclude<Editor, { readonly type: 'template' }> {
  return isAgentWrite ? { type: 'agent', name: editedBy } : { type: 'user' }
}

// Spec: IMPS-2126, IMPS-2127
// Why: the change log names the editor kind by editorType, where the stamp names it by type.
/** @purity pure */
function authorshipOf(editedBy: string, updatedAt: string, isAgentWrite?: boolean): ChangeLogAuthorship {
  const { type, ...named } = editorOf(editedBy, isAgentWrite)
  return { changedAt: updatedAt, changedBy: { editorType: type, ...named } }
}

// Spec: AT-172, AT-128
const NO_STAMP: DocumentStamp = { lastEditedBy: { type: 'user' } }

/** @purity pure */
function stampOf(document: Document): DocumentStamp {
  return document.documentStamp ?? NO_STAMP
}

// Spec: IMPS-208, IMPS-210
/** @purity pure */
function utf8Length(text: string): number {
  let bytes = 0
  for (const character of text) {
    const point = character.codePointAt(0) ?? 0
    bytes += point < 0x80 ? 1 : point < 0x800 ? 2 : point < 0x10000 ? 3 : 4
  }
  return bytes
}

// Spec: IMPS-208, IMPS-209
/** @purity pure */
function stepSizeBytes(document: Document): number {
  return utf8Length(JSON.stringify(document))
}

// Why: only CM-27 can leave no task group; the made one takes the caller's fresh id, never the deleted one (JDG-4122).
/** @purity pure */
function madeTaskGroupIdOf(commands: readonly DocumentCommand[], newTaskGroupId: string): string | null {
  return commands.some((command) => command.type === 'deleteTaskGroup') ? newTaskGroupId : null
}

// Spec: T-050, FR-004, CM-27, BK-2
// Trap: a non-empty document must come back as the same reference; WS-6 replaces one reference.
/** @purity pure */
function documentHoldingOneTaskGroup(
  document: Document,
  defaultTaskGroupName: string,
  freshRowId: string | null,
): Document {
  if ((document.scheduleData.taskGroups ?? []).length > 0 || freshRowId === null) return document
  // Why: no person pressed for it, so it holds automatic, here by its absence (AT-153's default); depth 1 is always drawn.
  const taskGroup: TaskGroup = { id: freshRowId, name: defaultTaskGroupName, siblingIndex: 0 }
  return withScheduleData(document, { taskGroups: [taskGroup] })
}

// Spec: IMPS-2437
// Why: folding and row height are how the rows look, so they move no schedule; each row stays the object it was otherwise.
/** @purity pure */
function withoutRowSettings({ showMode: _showMode, minHeightPx: _minHeightPx, ...kept }: TaskGroup): Omit<TaskGroup, 'showMode' | 'minHeightPx'> {
  return kept
}

/** @purity pure */
function scheduleWithoutRowSettings(schedule: ScheduleData): object {
  const { taskGroups, ...kept } = schedule
  return { ...kept, taskGroups: taskGroups?.map(withoutRowSettings) }
}

/** @purity pure */
function isHoldingSameValues(before: object, after: object): boolean {
  const [held, next] = [before, after] as readonly Readonly<Record<string, unknown>>[]
  return [...new Set([...Object.keys(before), ...Object.keys(after)])].every((key) => held?.[key] === next?.[key])
}

// Spec: IMPS-1062, IMPS-947, IMPS-2128, IMPS-2437, IMPS-2439
// Why: the days a delay is allowed decide the diagnosis, so changing them updates the schedule data though GRS holds them in the settings.
/** @purity pure */
function hasUpdatedScheduleGroup(before: Document, after: Document): boolean {
  if (!isSameValue(before.documentSettings?.delayDiagnosisSettings, after.documentSettings?.delayDiagnosisSettings)) return true
  if (before.scheduleData === after.scheduleData) return false
  const { taskGroups: held = [], ...heldRest } = before.scheduleData
  const { taskGroups: next = [], ...nextRest } = after.scheduleData
  return !isHoldingSameValues(heldRest, nextRest)
    || held.length !== next.length
    || held.some((group, index) => group !== next[index] && !isHoldingSameValues(withoutRowSettings(group), withoutRowSettings(next[index] as TaskGroup)))
}

// Spec: AG-2, T-230
// Trap: match the held stamp, never the incoming document's; null asks no check, undefined matches no stamp.
/** @purity pure */
function refusalOfStamp(declared: DocumentStamp | null | undefined, current: DocumentStamp | undefined): StampRefusal | null {
  if (declared === null) return null
  const isMatched = declared === undefined || current === undefined ? declared === current : isStampMatched(declared, current)
  return isMatched ? null : { step: 'WS-1', reason: 'staleStamp' }
}

// Spec: WS-2, UN-8, MH-4, ZE-12
/** @purity pure */
function isViewOnly(commands: readonly DocumentCommand[]): boolean {
  return commands.length > 0 && commands.every((command) =>
    PAGE_EXPANDED_COMMANDS.has(command.type)
    || (command.type === 'editVerticalZoom' && isVerticalZoomOnly(command))
    || (command.type === 'editDocumentSettings' && writesOnly(command, VIEW_PLACE_KEYS)))
}

// Spec: AG-9, WS-2, NT-7, RS-74
/** @purity pure */
function refusalOfMoment(moment: WriteReadiness, commands: readonly DocumentCommand[] = []): MomentRefusal | null {
  if (moment.isGestureInFlight) return { step: 'WS-2', reason: 'dragInProgress' }
  const isViewOnlyWrite = isViewOnly(commands)
  if (moment.isEditingInPlace && !isViewOnlyWrite) return { step: 'WS-2', reason: 'inPlaceEditInProgress' }
  if (moment.isQuestionAsked && !isViewOnlyWrite) return { step: 'WS-2', reason: 'questionInProgress' }
  if (moment.isDeliveringNotices) return { step: 'WS-2', reason: 'noticeDeliveryInProgress' }
  return null
}

// Why: two task groups can stand for one task, which RS-150 counts once (HM-13).
/** @purity pure */
function lastMoveOfEachTask(moves: EditReport['keptParentTaskMoves']): EditReport['keptParentTaskMoves'] {
  const lastIndexByTaskUid = new Map(moves.map(({ taskUid }, index) => [taskUid, index]))
  return moves.filter(({ taskUid }, index) => lastIndexByTaskUid.get(taskUid) === index)
}

// Spec: WS-3, HM-3a, HM-13, AG-3, AG-5, IMPS-1421, IMPS-2134
// Why: every command is checked where it lands (JDG-2414), against IV-14 too (JDG-3261); one refusal refuses all.
// Trap: check only the rows a command wrote; a walk of every Task per command froze IC-74 for 19 s (CR-981).
/** @purity pure */
function editedInTurn(input: PlanInput): { readonly held: Document; readonly refusals: readonly BatchRefusal[]; readonly report: EditReport } {
  let held = input.document
  const authorship = authorshipOf(input.editedBy, input.updatedAt, input.isAgentWrite)
  const refusals: BatchRefusal[] = []
  const recountedTaskUids = new Set<number>()
  const keptMoveByTaskGroupId = new Map<string, EditReport['keptParentTaskMoves'][number]>()
  let lastWriteIndex: number | null = null
  for (const [commandIndex, command] of input.commands.entries()) {
    const result = editDocument(held, command, input.settingsLimits, input.defaultTaskGroupName, input.drawnTipLanePercents, authorship, input.isDelayFix)
    if (!result.ok) {
      refusals.push(...result.refusals.map((refusal) => ({ ...refusal, commandIndex })))
      continue
    }
    if (result.document.scheduleData !== held.scheduleData) {
      const left = newUnreadableDatesOf(held.scheduleData, result.document.scheduleData)
      if (left.length > 0) {
        refusals.push(...left.map(({ rule, at, what }) => ({ rule, at, what, commandIndex })))
        continue
      }
      lastWriteIndex = commandIndex
    }
    held = result.document
    for (const uid of result.report.recountedTaskUids) recountedTaskUids.add(uid)
    for (const move of result.report.keptParentTaskMoves) {
      keptMoveByTaskGroupId.delete(move.taskGroupId)
      if (move.isOtherParentReached) keptMoveByTaskGroupId.set(move.taskGroupId, move)
    }
  }
  if (lastWriteIndex !== null) {
    const commandIndex = lastWriteIndex
    refusals.push(...newScheduleRefusalsOf(input.document.scheduleData, held.scheduleData).map((one) => ({ ...one, commandIndex })))
  }
  return { held, refusals, report: { recountedTaskUids: [...recountedTaskUids], keptParentTaskMoves: lastMoveOfEachTask([...keptMoveByTaskGroupId.values()]) } }
}

// Spec: IV-10, IV-12, IV-19, MG-4
/** @purity pure */
function newScheduleRefusalsOf(before: ScheduleData, after: ScheduleData): readonly InvariantRefusal[] {
  const found = brokenRowsOf(after)
  if (found.length === 0) return []
  return withSlopeLimits(beyondHeld(found, countsByKey(brokenRowsOf(before))), after)
}

// Spec: IV-14, WS-3, JDG-3261, IMPS-2135
// Why: IV-14 judges a row by its own text, so a row that came over unchanged adds no breach.
/** @purity pure */
function newUnreadableDatesOf(before: ScheduleData, after: ScheduleData): readonly KeyedRefusal[] {
  if (unreadableDatesOf(writtenRowsOf(before, after)).length === 0) return []
  return beyondHeld(unreadableDatesOf(after), countsByKey(unreadableDatesOf(before)))
}

/** @purity pure */
function writtenRowsOf(before: ScheduleData, after: ScheduleData): ScheduleData {
  const heldLists: Readonly<Record<string, unknown>> = { ...before }
  const written = Object.entries(after).flatMap(/** @purity pure */ ([key, value]: [string, unknown]) => {
    const held = heldLists[key]
    if (value === held) return []
    return [[key, Array.isArray(value) && Array.isArray(held) ? rowsBetweenSharedEnds(held, value) : value]]
  })
  return Object.fromEntries(written) as ScheduleData
}

// Why: an edit keeps every other row as the same object; the answer may hold a row that did not change, never miss one that did.
/** @purity pure */
function rowsBetweenSharedEnds(before: readonly unknown[], after: readonly unknown[]): readonly unknown[] {
  const shorter = Math.min(before.length, after.length)
  let start = 0
  while (start < shorter && before[start] === after[start]) start += 1
  let end = 0
  while (end < shorter - start && before[before.length - 1 - end] === after[after.length - 1 - end]) end += 1
  return after.slice(start, after.length - end)
}

// Spec: IMPS-2122, FD-6
/** @purity pure */
function withSlopeLimits(found: readonly KeyedRefusal[], schedule: ScheduleData): readonly InvariantRefusal[] {
  const within = found.some((one) => one.rule === 'IV-12') ? workingCalendarOf(schedule) : null
  return found.map(/** @purity pure */ ({ rule, at, what }) => {
    const task = within === null || rule !== 'IV-12' ? undefined : (schedule.tasks ?? [])[Number(at.split('/')[3])]
    const span = within === null || task === undefined ? null : slopeRoomMinutesOf(within, task)
    return { rule, at, what, ...(span === null ? {} : { slopeLimitMinutes: span }) }
  })
}

// Why: a key of the rule and the row's uid or id; a row that only moves in its list is no new breach.
/** @purity pure */
function brokenKeyOf(schedule: ScheduleData, row: string, at: string, what: string): string {
  const [, , list, index] = at.split('/')
  const rows: readonly unknown[] = list === 'tasks' ? schedule.tasks ?? [] : schedule.highlightBoxes ?? []
  return `${row}:${list}/${rowNameOf(rows[Number(index)])}=${what}`
}

/** @purity pure */
function unreadableDatesOf(schedule: ScheduleData): readonly KeyedRefusal[] {
  return scheduleViolations(schedule, {}, [UNREADABLE_DATE_ROW]).map(({ at, what }) => ({
    rule: UNREADABLE_DATE_ROW, at, what, key: rowKeyOf(schedule, at),
  }))
}

// Spec: IV-10, IV-12, IV-19, T-220
/** @purity pure */
function brokenRowsOf(schedule: ScheduleData): readonly KeyedRefusal[] {
  return scheduleViolations(schedule, {}, BROKEN_ROWS).map(({ row, at, what }) => ({
    rule: row as InvariantRow, at, what, key: brokenKeyOf(schedule, row, at, what),
  }))
}

// Why: a key is the row's uid or id, the column and the text; an exception has neither, so its copies share one key
// and only a count above the held count is the write's (deleting or editing another row or column moves no key).
/** @purity pure */
function rowKeyOf(schedule: ScheduleData, at: string): string {
  const keyed: string[] = []
  let node: unknown = { scheduleData: schedule }
  for (const step of at.split('/').slice(1)) {
    const isRow = Array.isArray(node)
    node = typeof node === 'object' && node !== null ? (node as Readonly<Record<string, unknown>>)[step] : undefined
    keyed.push(isRow ? rowNameOf(node) : step)
  }
  return `${keyed.join('/')}=${JSON.stringify(node)}`
}

/** @purity pure */
function rowNameOf(row: unknown): string {
  const named = typeof row === 'object' && row !== null ? (row as Readonly<Record<string, unknown>>) : {}
  if (named.uid !== undefined) return `uid:${String(named.uid)}`
  return named.id !== undefined ? `id:${String(named.id)}` : '*'
}

/** @purity pure */
function countsByKey(found: readonly { readonly key: string }[]): ReadonlyMap<string, number> {
  const counts = new Map<string, number>()
  for (const one of found) counts.set(one.key, (counts.get(one.key) ?? 0) + 1)
  return counts
}

/** @purity pure */
function beyondHeld<T extends { readonly key: string }>(found: readonly T[], held: ReadonlyMap<string, number>): readonly T[] {
  const seen = new Map<string, number>()
  const beyond: T[] = []
  for (const one of found) {
    const count = (seen.get(one.key) ?? 0) + 1
    seen.set(one.key, count)
    if (count > (held.get(one.key) ?? 0)) beyond.push(one)
  }
  return beyond
}

const UNREADABLE_DATE_ROW = 'IV-14' as const
const BROKEN_ROWS = ['IV-10', 'IV-12', 'IV-19'] as const

type KeyedRefusal = InvariantRefusal & { readonly key: string }

const MS_PER_SECOND = 1000
const MS_PER_DAY = 86_400_000

// Spec: IMPS-2260, AG-2
/** @purity pure */
export function updateTimeAfterEarlierOnes(now: string, held: HeldDocument): string {
  const nowMs = Date.parse(now)
  const { scheduleDataUpdatedAt, documentUpdatedAt } = stampOf(held.document)
  const earlier = [scheduleDataUpdatedAt, documentUpdatedAt, ...(held.writtenUpdateTimes ?? [])]
    .map((time) => Date.parse(time ?? ''))
    .filter((time) => time >= nowMs && time <= nowMs + MS_PER_DAY)
  if (earlier.length === 0) return now
  const latest = earlier.reduce((first, second) => Math.max(first, second))
  return new Date(latest + MS_PER_SECOND).toISOString().replace(/\.\d+Z$/, 'Z')
}

// Spec: T-067, AG-3, AG-10, FR-063, IMPS-212, IMPS-213, IMPS-217, IMPS-1064, IMPS-575, IMPS-2113, CV-3
/** @purity pure */
export function planDocumentChange(input: PlanInput): ChangePlan {
  const stale = refusalOfStamp(input.expectedStamp, input.document.documentStamp)
  if (stale !== null) return { ok: false, refusal: stale }

  const untimely = refusalOfMoment(input.moment, input.commands)
  if (untimely !== null) return { ok: false, refusal: untimely }

  const { held, refusals, report } = editedInTurn(input)
  if (refusals.length > 0) {
    return { ok: false, refusal: { step: 'WS-3', reason: 'refused', refusals } }
  }

  const completed = withCompletedCustomColors(held, input.document)
  const settled = documentHoldingOneTaskGroup(completed, input.defaultTaskGroupName, madeTaskGroupIdOf(input.commands, input.newTaskGroupId))

  // Trap: identity means nothing moved only while every edit-document arm returns the document it got.
  const recorded = input.commands.filter(isUndoable)
  const editor = editorOf(input.editedBy, input.isAgentWrite)
  const history =
    recorded.length === 0 || settled === input.document
      ? input.history
      : historyWithStep(
          input.history,
          { document: input.document, commands: recorded.map((one) => one.type), editedBy: input.editedBy, writerKind: editor.type },
          stepSizeBytes(input.document),
          input.historyLimits,
        )

  const isScheduleDataUpdated = hasUpdatedScheduleGroup(input.document, settled)
  const document: Document =
    settled === input.document || recorded.length === 0
      ? settled
      : {
          ...settled,
          documentStamp: advancedStamp(stampOf(settled), editor, input.updatedAt, {
            isScheduleDataUpdated,
          }),
        }

  return {
    ok: true,
    document,
    history,
    isScheduleDataUpdated,
    report,
  }
}

export type ImportCall<TChoice extends ImportRequest['choice']> = Omit<
  ImportRequest,
  'current' | 'choice'
> & { readonly choice: TChoice }

// Why: writer is named only by the Agent API; the person's press moves any step.
export type ReplacementCall =
  | { readonly row: 'RD-1'; readonly writer?: string }
  | { readonly row: 'RD-2'; readonly writer?: string }
  | {
      readonly row: 'RD-3'
      readonly importing: ImportCall<'merge' | 'baseline'>
      readonly historyLimits: HistoryLimits
      readonly editedBy: string
      readonly updatedAt: string
    }
  // Why: updatedAt is the time of reading, handed only for a file that brings no stamp (AT-172, IMPS-1067).
  | { readonly row: 'RD-4'; readonly importing: ImportCall<'replace'>; readonly updatedAt?: string }
  | { readonly row: 'RD-6'; readonly document: Document }
  | {
      readonly row: 'RD-7'
      readonly document: Document
      readonly editedBy: string
      readonly updatedAt: string
    }

export interface ReplacementInput {
  readonly held: HeldDocument
  readonly expectedStamp: DocumentStamp | null | undefined
  readonly moment: WriteReadiness
  readonly call: ReplacementCall
  readonly defaultTaskGroupName: string
  readonly newTaskGroupId: string
}

export type StepOwnerRefusal = { readonly step: 'WS-3'; readonly reason: 'noStepToMove' | 'notOwnStep' }

export type ReplacementRefusal =
  | StampRefusal
  | MomentRefusal
  | StepOwnerRefusal
  | { readonly step: 'WS-3'; readonly reason: 'refused'; readonly refusals: readonly InvariantRefusal[] }
  | {
      readonly step: 'WS-3'
      readonly reason: 'importRefused'
      readonly refusal: ImportRefusal
    }

export type ReplacementPlan =
  | { readonly ok: false; readonly refusal: ReplacementRefusal }
  | {
      readonly ok: true
      readonly next: HeldDocument
      readonly isScheduleDataUpdated: boolean
    }

// Spec: IMPS-1067
// Trap: compare for equality, never order; an undo restores an older stamp.
/** @purity pure */
function hasUpdatedScheduleBetween(outgoing: Document, incoming: Document): boolean {
  return outgoing.documentStamp?.scheduleDataUpdatedAt !== incoming.documentStamp?.scheduleDataUpdatedAt
}

/** @purity pure */
function replacementSettled(
  held: HeldDocument,
  next: HeldDocument,
  input: ReplacementInput,
): ReplacementPlan {
  // Why: CV-3: a file's one-sided custom color is completed as it is read, outside the history and unsaved state.
  const completed = withCompletedCustomColors(next.document, held.document)
  const settled = documentHoldingOneTaskGroup(completed, input.defaultTaskGroupName, input.newTaskGroupId)
  const pair: HeldDocument =
    settled === next.document ? next : { document: settled, history: next.history }
  return { ok: true, next: pair, isScheduleDataUpdated: hasUpdatedScheduleBetween(held.document, pair.document) }
}

// Spec: BK-6
/** @purity pure */
function startedAfresh(outgoing: Document, call: Extract<ReplacementCall, { readonly row: 'RD-7' }>): Document {
  const isScheduleDataUpdated = hasUpdatedScheduleGroup(outgoing, call.document)
  const documentStamp = advancedStamp(stampOf(call.document), editorOf(call.editedBy), call.updatedAt, { isScheduleDataUpdated })
  return { ...call.document, documentStamp }
}

/** @purity pure */
function stampedAsRead(document: Document, readAt: string | undefined): Document {
  if (readAt === undefined) return document
  return { ...document, documentStamp: advancedStamp(NO_STAMP, NO_STAMP.lastEditedBy, readAt, { isScheduleDataUpdated: true }) }
}

// Spec: AM-9, AM-10, AG-10, ED-2
/** @purity pure */
function refusalOfStepOwner(held: HeldDocument, call: ReplacementCall): StepOwnerRefusal | null {
  if ((call.row !== 'RD-1' && call.row !== 'RD-2') || call.writer === undefined) return null
  const moved = call.row === 'RD-1' ? held.history.done[held.history.done.length - 1] : held.history.undone[0]
  if (moved === undefined) return { step: 'WS-3', reason: 'noStepToMove' }
  if (moved.step.writerKind === 'agent' && moved.step.editedBy === call.writer) return null
  return { step: 'WS-3', reason: 'notOwnStep' }
}

/** @purity pure */
function refusalBeforeReplacing(input: ReplacementInput): ReplacementRefusal | null {
  return refusalOfStamp(input.expectedStamp, input.held.document.documentStamp)
    ?? refusalOfMoment(input.moment)
    ?? refusalOfStepOwner(input.held, input.call)
}

/** @purity pure */
function importRefused(refusal: ImportRefusal): ReplacementPlan {
  return { ok: false, refusal: { step: 'WS-3', reason: 'importRefused', refusal } }
}

/** @purity pure */
function stepMovePlanOf(input: ReplacementInput, next: HeldDocument, isMoved: boolean): ReplacementPlan {
  const { held } = input
  // Trap: nothing moved, so return the very pair; a fresh object breaks WS-6's one-reference swap.
  if (!isMoved) return replacementSettled(held, next, input)
  return replacementSettled(
    held,
    keepingColumnsOutsideHistory(next, held.document),
    input,
  )
}

/** @purity pure */
function importStepPlanOf(
  input: ReplacementInput,
  call: Extract<ReplacementCall, { readonly row: 'RD-3' }>,
  outcome: Extract<ReturnType<typeof importDocument>, { readonly ok: true }>,
): ReplacementPlan {
  const { held } = input
  if (call.importing.choice === 'merge') {
    const refusals = newScheduleRefusalsOf(held.document.scheduleData, outcome.document.scheduleData)
    if (refusals.length > 0) return { ok: false, refusal: { step: 'WS-3', reason: 'refused', refusals } }
  }
  const editor = editorOf(call.editedBy)
  const history =
    outcome.report.undo === 'oneStep'
      ? historyWithStep(
          held.history,
          { document: held.document, commands: [], editedBy: call.editedBy, writerKind: editor.type },
          stepSizeBytes(held.document),
          call.historyLimits,
        )
      : held.history
  const document: Document = {
    ...outcome.document,
    documentStamp: advancedStamp(
      stampOf(outcome.document),
      editor,
      call.updatedAt,
      { isScheduleDataUpdated: !isSameValue(scheduleWithoutRowSettings(held.document.scheduleData), scheduleWithoutRowSettings(outcome.document.scheduleData)) },
    ),
  }
  return replacementSettled(held, { document, history }, input)
}

// Spec: T-230, T-067, UN-6, UN-18
/** @purity pure */
export function planDocumentReplacement(input: ReplacementInput): ReplacementPlan {
  const { held, call } = input

  const refused = refusalBeforeReplacing(input)
  if (refused !== null) return { ok: false, refusal: refused }

  switch (call.row) {
    case 'RD-1': {
      const outcome = undoEdit(held)
      return stepMovePlanOf(input, outcome.next, outcome.undone)
    }

    case 'RD-2': {
      const outcome = redoEdit(held)
      return stepMovePlanOf(input, outcome.next, outcome.redone)
    }

    case 'RD-3': {
      const outcome = importDocument({ ...call.importing, current: held.document })
      if (!outcome.ok) return importRefused(outcome.refusal)
      return importStepPlanOf(input, call, outcome)
    }

    case 'RD-4': {
      const outcome = importDocument({ ...call.importing, current: held.document })
      if (!outcome.ok) return importRefused(outcome.refusal)
      return replacementSettled(
        held,
        { document: stampedAsRead(outcome.document, call.updatedAt), history: emptyHistory() },
        input,
      )
    }

    case 'RD-6':
      return replacementSettled(
        held,
        { document: call.document, history: emptyHistory() },
        input,
      )

    case 'RD-7':
      return replacementSettled(held, { document: startedAfresh(held.document, call), history: emptyHistory() }, input)
  }
}
