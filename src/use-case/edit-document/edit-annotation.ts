// File: EditDocument: EditDocument's annotation aggregate: comment boxes and highlight boxes.
// @unit      UF-14  (docs/spec/05-07-design.md, table T-075)
// @component EditDocument, layer UseCase (table T-062)
// @purity    pure

import type { Document } from '../../entity/document-model/document/document'
import {
  bySiblingIndex,
  commentBoxShownDateOf,
  compareDays,
  dayOf,
  isStoredColor,
  textOfDayStart,
  THEME_COLOR,
  type CalendarDay,
  type CommentBox,
  type CommentBoxStyle,
  type HighlightBox,
  type HighlightBoxStyle,
  type LeaderTarget,
  type Paint,
  type ScheduleData,
  startColumnDayOf,
} from '../../entity/document-model/schedule/schedule'
import type { EditResult, Refusal, ScheduleDataParts, SetAndClear } from './edit-document'
import {
  acceptedEdit,
  editedRecord,
  fieldOf,
  hyperlinkRefusals,
  isCommandDateTime,
  keyOutsideOf,
  listsOf,
  refusedEdit,
  reject,
  unwrittenEditRefusal,
  setGroupsOf,
  withScheduleData,
  editResultOfWrittenRecord,
  withRowReplaced,
} from './edit-document'
import { isAcceptedDay } from './edit-project'

// Spec: AT-218, ET-22
export type AnnotationAnchor = LeaderTarget

// Spec: AT-117, AT-118, AT-119, AT-120
// Why: the range is what editHighlightBox sets besides the look, so a new range key reaches here.
export type HighlightRange = Pick<HighlightBox, Exclude<keyof EditHighlightBoxSet, 'style'>>

// <generated -- do not edit by hand>
// From docs/spec/_source/document-commands.json (table T-108, AnnotationCommand).
// Spec: T-108, CM-109
export interface EditCommentBoxSet {
  readonly text?: NonNullable<CommentBox['text']>
  readonly leaderTarget?: NonNullable<CommentBox['leaderTarget']>
  readonly bodyOffsetPx?: NonNullable<CommentBox['bodyOffsetPx']>
  readonly style?: {
    readonly fill?: NonNullable<NonNullable<CommentBox['style']>['fill']>
    readonly stroke?: NonNullable<NonNullable<CommentBox['style']>['stroke']>
    readonly font?: {
      readonly color?: NonNullable<NonNullable<NonNullable<CommentBox['style']>['font']>['color']>
      readonly sizePx?: NonNullable<NonNullable<NonNullable<CommentBox['style']>['font']>['sizePx']>
    }
  }
  readonly hyperlinkAddress?: NonNullable<CommentBox['hyperlinkAddress']>
  readonly hyperlink?: NonNullable<CommentBox['hyperlink']>
}
export type EditCommentBoxClear = '/text' | '/style/stroke' | '/hyperlinkAddress' | '/hyperlink'
const EDIT_COMMENT_BOX_CLEARS: readonly EditCommentBoxClear[] = [
  '/text',
  '/style/stroke',
  '/hyperlinkAddress',
  '/hyperlink',
]

// Spec: T-108, CM-110
export interface EditHighlightBoxSet {
  readonly firstDay?: NonNullable<HighlightBox['firstDay']>
  readonly lastDay?: NonNullable<HighlightBox['lastDay']>
  readonly firstTaskGroupId?: NonNullable<HighlightBox['firstTaskGroupId']>
  readonly lastTaskGroupId?: NonNullable<HighlightBox['lastTaskGroupId']>
  readonly style?: {
    readonly fill?: NonNullable<NonNullable<HighlightBox['style']>['fill']>
    readonly stroke?: NonNullable<NonNullable<HighlightBox['style']>['stroke']>
  }
}
export type EditHighlightBoxClear = '/style/stroke'
const EDIT_HIGHLIGHT_BOX_CLEARS: readonly EditHighlightBoxClear[] = ['/style/stroke']

// Spec: T-108
export type AnnotationCommand =
  | {
      readonly type: 'createCommentBox'
      readonly commentBoxId: NonNullable<CommentBox['id']>
      readonly leaderTarget: NonNullable<CommentBox['leaderTarget']>
    }
  | { readonly type: 'deleteCommentBox'; readonly commentBoxId: NonNullable<CommentBox['id']> }
  | {
      readonly type: 'editCommentBox'
      readonly commentBoxId: NonNullable<CommentBox['id']>
      readonly set?: EditCommentBoxSet
      readonly clear?: readonly EditCommentBoxClear[]
    }
  | { readonly type: 'bringCommentBoxToFront'; readonly commentBoxId: NonNullable<CommentBox['id']> }
  | {
      readonly type: 'createHighlightBox'
      readonly highlightBoxId: NonNullable<HighlightBox['id']>
      readonly firstDay: NonNullable<HighlightBox['firstDay']>
      readonly lastDay: NonNullable<HighlightBox['lastDay']>
      readonly firstTaskGroupId: NonNullable<HighlightBox['firstTaskGroupId']>
      readonly lastTaskGroupId: NonNullable<HighlightBox['lastTaskGroupId']>
    }
  | { readonly type: 'deleteHighlightBox'; readonly highlightBoxId: NonNullable<HighlightBox['id']> }
  | {
      readonly type: 'editHighlightBox'
      readonly highlightBoxId: NonNullable<HighlightBox['id']>
      readonly set?: EditHighlightBoxSet
      readonly clear?: readonly EditHighlightBoxClear[]
    }
  | { readonly type: 'bringHighlightBoxToFront'; readonly highlightBoxId: NonNullable<HighlightBox['id']> }
// </generated>

const COMMENT_BOX_GROUPS = setGroupsOf<EditCommentBoxSet>()('/style', '/style/font')

const HIGHLIGHT_BOX_GROUPS = setGroupsOf<EditHighlightBoxSet>()('/style')

const FULL_OPACITY = 100

// Spec: T-217, FR-019, AT-217, AT-216, S-371, S-375
// Why: S-370 still names the word transparent; the beta paint has no such color, so a transparent fill is the theme
// color at opacity 0 (JDG-3276).
/** @purity pure */
function boxFillOf(color: string, opacityPercent: number): Paint {
  return { color: THEME_COLOR, opacityPercent: color === 'transparent' ? 0 : opacityPercent }
}

/** @purity pure */
function commentBoxStyleOf(): CommentBoxStyle {
  return {
    fill: boxFillOf('', NOT_STORED_ANNOTATION_SIZES['S-375']),
    stroke: { color: THEME_COLOR, opacityPercent: FULL_OPACITY, widthPx: NOT_STORED_ANNOTATION_SIZES['S-374'] },
    font: { color: THEME_COLOR, sizePx: NOT_STORED_ANNOTATION_SIZES['S-624'] },
  }
}

/** @purity pure */
function highlightBoxStyleOf(): HighlightBoxStyle {
  return {
    cornerRadiusPx: NOT_STORED_ANNOTATION_SIZES['S-132'],
    fill: boxFillOf(NOT_STORED_ANNOTATION_SIZES['S-370'], NOT_STORED_ANNOTATION_SIZES['S-371']),
    stroke: { color: THEME_COLOR, opacityPercent: FULL_OPACITY, widthPx: NOT_STORED_ANNOTATION_SIZES['S-369'] },
  }
}

interface RuleContext {
  readonly command: string
  readonly data: ScheduleData
  readonly heldDateTime?: unknown
}

type BoxRule<B> = (box: B, context: RuleContext) => readonly Refusal[]

/** @purity pure */
function isWholeIn(value: unknown, least: number, most: number): boolean {
  return Number.isInteger(value) && (value as number) >= least && (value as number) <= most
}

/** @purity pure */
function colorRefusals(command: string, color: unknown): readonly Refusal[] {
  return isStoredColor(color) ? [] : [reject(command, 'CV-1', `not the theme, a palette name or a custom color: ${JSON.stringify(color)}`)]
}

/** @purity pure */
function opacityRefusals(command: string, row: string, value: unknown): readonly Refusal[] {
  return value === undefined || isWholeIn(value, 0, FULL_OPACITY) ? [] : [reject(command, row, `not a whole percent from 0 to 100: ${String(value)}`)]
}

type BoundRow = keyof typeof NOT_STORED_ANNOTATION_BOUNDS

// Spec: IMPS-29, IMPS-836, T-217, IMPS-1031
// Why: refused, not clamped: a clamped write would store a value other than the one the command placed.
/** @purity pure */
function wholeRefusals(command: string, row: BoundRow, value: unknown): readonly Refusal[] {
  const { min, max } = NOT_STORED_ANNOTATION_BOUNDS[row]
  return isWholeIn(value, min, max) ? [] : [reject(command, row, `not a whole number from ${min} to ${max}: ${String(value)}`)]
}

// Spec: CV-1, AT-151, AT-237
/** @purity pure */
function paintRefusals(command: string, paint: unknown): readonly Refusal[] {
  return [...colorRefusals(command, fieldOf(paint, 'color')), ...opacityRefusals(command, 'AT-151', fieldOf(paint, 'opacityPercent'))]
}

// Spec: CV-1, AT-238, AT-239, AT-104
/** @purity pure */
function strokeRefusals(command: string, widthRow: BoundRow, stroke: unknown): readonly Refusal[] {
  return [
    ...colorRefusals(command, fieldOf(stroke, 'color')),
    ...opacityRefusals(command, 'AT-239', fieldOf(stroke, 'opacityPercent')),
    ...wholeRefusals(command, widthRow, fieldOf(stroke, 'widthPx')),
  ]
}

const DAY_TEXT = /^\d{4}-\d{2}-\d{2}$/

// Spec: IV-14, AT-113, AT-117, AT-118, JDG-3261
/** @purity pure */
function dayRefusals(command: string, row: string, text: unknown, isDayOnly: boolean, held?: unknown): readonly Refusal[] {
  const isForm = isDayOnly ? typeof text === 'string' && DAY_TEXT.test(text) : text === held || isCommandDateTime(text)
  const day = isForm ? dayOf(text as string) : null
  if (day === null) return [reject(command, row === 'AT-118' ? 'IV-14' : row, `not a ${isDayOnly ? 'day' : 'date'}: ${String(text)}`)]
  return isAcceptedDay(day) ? [] : [reject(command, 'IV-14', `the day leaves the accepted days: ${text as string}`)]
}

/** @purity pure */
function groupRefusals({ command, data }: RuleContext, taskGroupId: unknown, relation: string): readonly Refusal[] {
  if (listsOf(data).taskGroups.some((one) => one.id === taskGroupId)) return []
  return [reject(command, 'IV-2', `the document holds no task group with id ${String(taskGroupId)} (${relation})`)]
}

type SnapPoint = Extract<LeaderTarget, { readonly type: 'task' }>['snapPoint']

type SnapPart = Extract<LeaderTarget, { readonly type: 'task' }>['snapPart']

const SNAP_POINTS: Readonly<Record<SnapPoint, true>> = {
  topLeftCorner: true,
  topMiddle: true,
  topRightCorner: true,
  rightMiddle: true,
  bottomRightCorner: true,
  bottomMiddle: true,
  bottomLeftCorner: true,
  leftMiddle: true,
}

const SNAP_PARTS: Readonly<Record<SnapPart, true>> = { planBar: true, actualBar: true, milestoneMark: true }

type LeaderKind = LeaderTarget['type']

const LEADER_KEYS: Readonly<Record<LeaderKind, Readonly<Record<string, true>>>> = {
  freePoint: { type: true, dateTime: true, taskGroupId: true, taskGroupTopOffsetPercent: true },
  task: { type: true, taskUid: true, snapPart: true, snapPoint: true },
  highlightBox: { type: true, highlightBoxId: true, snapPoint: true },
}

/** @purity pure */
function isOneOf(names: Readonly<Record<string, unknown>>, value: unknown): boolean {
  return typeof value === 'string' && Object.hasOwn(names, value)
}

// Spec: AT-113, AT-114, AT-163, IV-14, IV-2
/** @purity pure */
function freePointRefusals(target: Readonly<Record<string, unknown>>, context: RuleContext): readonly Refusal[] {
  const offset = target['taskGroupTopOffsetPercent']
  const isOffset = typeof offset === 'number' && Number.isFinite(offset) && offset >= 0 && offset <= FULL_OPACITY
  return [
    ...dayRefusals(context.command, 'AT-113', target['dateTime'], false, context.heldDateTime),
    ...groupRefusals(context, target['taskGroupId'], 'RL-18'),
    ...(isOffset ? [] : [reject(context.command, 'AT-163', `not a height from 0 to 100 percent within the lane: ${String(offset)}`)]),
  ]
}

// Spec: AT-164, AT-165, AT-166, AT-167, IV-2
/** @purity pure */
function snapTargetRefusals(target: Readonly<Record<string, unknown>>, { command, data }: RuleContext): readonly Refusal[] {
  const lists = listsOf(data)
  const isTask = target['type'] === 'task'
  const isFound = isTask
    ? lists.tasks.some((one) => one.uid === target['taskUid'])
    : lists.highlightBoxes.some((one) => one.id === target['highlightBoxId'])
  const named = isTask ? `task with uid ${String(target['taskUid'])}` : `highlight box with id ${String(target['highlightBoxId'])}`
  return [
    ...(isFound ? [] : [reject(command, 'IV-2', `the document holds no ${named}`)]),
    ...(!isTask || isOneOf(SNAP_PARTS, target['snapPart']) ? [] : [reject(command, 'AT-165', `not a part of a task: ${String(target['snapPart'])}`)]),
    ...(isOneOf(SNAP_POINTS, target['snapPoint']) ? [] : [reject(command, 'AT-167', `not a snap point: ${String(target['snapPoint'])}`)]),
  ]
}

// Spec: IMPS-831, ET-22, AT-223
// Why: judged at run time, not left to the type; the Agent API hands commands over as data (AG-5).
/** @purity pure */
function leaderTargetRefusals(value: unknown, context: RuleContext): readonly Refusal[] {
  const target = (value instanceof Object ? value : {}) as Readonly<Record<string, unknown>>
  const type = target['type']
  if (!isOneOf(LEADER_KEYS, type)) return [reject(context.command, 'AT-223', `not a leader target type: ${String(type)}`)]
  const keys = LEADER_KEYS[type as LeaderTarget['type']]
  const foreign = keyOutsideOf(target, keys)
  if (foreign !== undefined) return [reject(context.command, 'AT-223', `a ${String(type)} target holds no ${foreign}`)]
  return type === 'freePoint' ? freePointRefusals(target, context) : snapTargetRefusals(target, context)
}

/** @purity pure */
function isOffset(value: unknown): boolean {
  return [fieldOf(value, 'dx'), fieldOf(value, 'dy')].every((one) => typeof one === 'number' && Number.isFinite(one))
}

/** @purity pure */
function styleFillRefusals(box: { readonly style: unknown }, { command }: RuleContext): readonly Refusal[] {
  return paintRefusals(command, fieldOf(box.style, 'fill'))
}

const COMMENT_BOX_RULES: Readonly<Partial<Record<string, BoxRule<CommentBox>>>> = {
  '/text': (box, { command }) => (box.text === '' ? [reject(command, 'AT-112', 'the text may not be empty; clear it instead')] : []),
  '/leaderTarget': (box, context) => leaderTargetRefusals(box.leaderTarget, context),
  '/bodyOffsetPx': (box, { command }) => (isOffset(box.bodyOffsetPx) ? [] : [reject(command, 'AT-115', 'the offset must be two finite numbers')]),
  '/style/fill': styleFillRefusals,
  '/style/stroke': (box, { command }) => strokeRefusals(command, 'S-374', fieldOf(box.style, 'stroke')),
  '/style/font/color': (box, { command }) => colorRefusals(command, fieldOf(fieldOf(box.style, 'font'), 'color')),
  '/style/font/sizePx': (box, { command }) => wholeRefusals(command, 'S-624', fieldOf(fieldOf(box.style, 'font'), 'sizePx')),
  '/hyperlinkAddress': (box, { command }) => hyperlinkRefusals(command, box.hyperlinkAddress),
}

const HIGHLIGHT_BOX_RULES: Readonly<Partial<Record<string, BoxRule<HighlightBox>>>> = {
  '/firstDay': (box, { command }) => dayRefusals(command, 'AT-117', box.firstDay, true),
  '/lastDay': (box, { command }) => dayRefusals(command, 'AT-118', box.lastDay, true),
  '/firstTaskGroupId': (box, context) => groupRefusals(context, box.firstTaskGroupId, 'RL-19'),
  '/lastTaskGroupId': (box, context) => groupRefusals(context, box.lastTaskGroupId, 'RL-20'),
  '/style/fill': styleFillRefusals,
  '/style/stroke': (box, { command }) => strokeRefusals(command, 'S-369', fieldOf(box.style, 'stroke')),
}

/** @purity pure */
function ruleRefusals<B>(rules: Readonly<Partial<Record<string, BoxRule<B>>>>, box: B, pointers: readonly string[], context: RuleContext): readonly Refusal[] {
  return pointers.flatMap((pointer) => rules[pointer]?.(box, context) ?? [])
}

// Spec: CM-46, CM-109, IMPS-836, FR-097, IMPS-1025, IMPS-852
// Why: the rules judge the row after the write, and only the leaves the command wrote.
/** @purity pure */
function commentBoxRefusals(box: CommentBox, pointers: readonly string[], context: RuleContext): readonly Refusal[] {
  return ruleRefusals(COMMENT_BOX_RULES, box, pointers, context)
}

/** @purity pure */
function isInvisible(paint: Paint | undefined): boolean {
  return paint === undefined || (paint.opacityPercent ?? FULL_OPACITY) === 0
}

// Spec: IV-9, FR-019, FR-007, AT-118, IMPS-848, IMPS-123
// Why: the row's own two rules, judged on the whole row whatever leaf was written.
/** @purity pure */
function highlightBoxRefusals(box: HighlightBox, pointers: readonly string[], context: RuleContext): readonly Refusal[] {
  const found = ruleRefusals(HIGHLIGHT_BOX_RULES, box, pointers, context)
  if (found.length > 0) return found
  const [first, last] = [dayOf(box.firstDay), dayOf(box.lastDay)]
  if (first !== null && last !== null && compareDays(last, first) < 0) {
    return [reject(context.command, 'AT-118', 'the last day comes before the first day')]
  }
  if (!isInvisible(box.style.fill) || !isInvisible(box.style.stroke)) return []
  return [reject(context.command, 'IV-9', 'a highlight box may not have both its fill and its outline invisible')]
}

interface BoxKind<B> {
  readonly key: 'commentBoxes' | 'highlightBoxes'
  readonly idRow: string
  readonly noun: string
  readonly groups: readonly string[]
  readonly clears: readonly string[]
  readonly refusalsOf: (box: B, pointers: readonly string[], context: RuleContext) => readonly Refusal[]
}

const COMMENT_BOXES: BoxKind<CommentBox> = {
  key: 'commentBoxes',
  idRow: 'AT-110',
  noun: 'comment box',
  groups: COMMENT_BOX_GROUPS,
  clears: EDIT_COMMENT_BOX_CLEARS,
  refusalsOf: commentBoxRefusals,
}

/** @purity pure */
export function commentBoxClears(): readonly string[] {
  return COMMENT_BOXES.clears
}

const HIGHLIGHT_BOXES: BoxKind<HighlightBox> = {
  key: 'highlightBoxes',
  idRow: 'AT-116',
  noun: 'highlight box',
  groups: HIGHLIGHT_BOX_GROUPS,
  clears: EDIT_HIGHLIGHT_BOX_CLEARS,
  refusalsOf: highlightBoxRefusals,
}

type Box = CommentBox | HighlightBox

/** @purity pure */
function boxesOf<B extends Box>(document: Document, kind: BoxKind<B>): readonly B[] {
  return listsOf(document.scheduleData)[kind.key] as readonly Box[] as readonly B[]
}

/** @purity pure */
function withBoxes<B extends Box>(document: Document, kind: BoxKind<B>, boxes: readonly B[]): Document {
  return withScheduleData(document, { [kind.key]: boxes } as ScheduleDataParts)
}

/** @purity pure */
function missingBox<B extends Box>(command: string, kind: BoxKind<B>, id: string): EditResult {
  return refusedEdit([reject(command, kind.idRow, `no ${kind.noun} with id ${id}`)])
}

// Spec: CM-46, CM-52, IV-1
/** @purity pure */
function boxCreated<B extends Box>(document: Document, kind: BoxKind<B>, command: string, made: { readonly box: B; readonly pointers: readonly string[] }): EditResult {
  const boxes = boxesOf(document, kind)
  const refusals = [
    ...(boxes.some((one) => one.id === made.box.id) ? [reject(command, 'IV-1', `a ${kind.noun} with id ${made.box.id} is already here`)] : []),
    ...kind.refusalsOf(made.box, made.pointers, { command, data: document.scheduleData }),
  ]
  if (refusals.length > 0) return refusedEdit(refusals)
  return acceptedEdit(withBoxes(document, kind, [...boxes, made.box]))
}

// Spec: CM-109, CM-110, T-108, UN-5
// Trap: a no-op must return the document itself: document-change-plan.ts compares the schedule data by reference.
/** @purity pure */
function boxEdited<B extends Box>(document: Document, kind: BoxKind<B>, command: string, edit: SetAndClear<object, string> & { readonly id: string }): EditResult {
  const boxes = boxesOf(document, kind)
  const held = boxes.find((one) => one.id === edit.id)
  if (held === undefined) return missingBox(command, kind, edit.id)
  const written = editedRecord(held, edit, kind.groups, kind.clears)
  if (!written.ok) return refusedEdit([unwrittenEditRefusal(command, written)])
  const heldDateTime = fieldOf(fieldOf(held, 'leaderTarget'), 'dateTime')
  const refusals = kind.refusalsOf(written.record, written.setPointers, { command, data: document.scheduleData, heldDateTime })
  return editResultOfWrittenRecord(document, held, written.record, refusals,
    (record) => withBoxes(document, kind, withRowReplaced(boxes, held, record)))
}

// Spec: FR-019, CM-100, CM-101, ZO-8, ZO-9, IMPS-834
// Why: the array order is the drawing order (later in front), so the box moves to the end; already last is no edit.
/** @purity pure */
function boxToFront<B extends Box>(document: Document, kind: BoxKind<B>, command: string, id: string): EditResult {
  const boxes = boxesOf(document, kind)
  const box = boxes.find((one) => one.id === id)
  if (box === undefined) return missingBox(command, kind, id)
  if (boxes[boxes.length - 1] === box) return acceptedEdit(document)
  return acceptedEdit(withBoxes(document, kind, [...boxes.filter((one) => one !== box), box]))
}

// Why: by CommentBox.id, the percent of its task's band the screen drew a task-snapped tip at (IMPS-833, JDG-4124).
export type DrawnTipLanePercents = ReadonlyMap<CommentBox['id'], number>

export const NO_DRAWN_TIPS: DrawnTipLanePercents = new Map()

export interface ReleasedTargets {
  readonly taskUids: ReadonlySet<number>
  readonly highlightBoxIds: ReadonlySet<string>
  readonly isKeptTaskGroup: (taskGroupId: string) => boolean
  readonly drawnTipLanePercents: DrawnTipLanePercents
}

type FreePoint = Extract<LeaderTarget, { readonly type: 'freePoint' }>

type LanePlace = Pick<FreePoint, 'taskGroupId' | 'taskGroupTopOffsetPercent'>

const LANE_TOP = 0
const LANE_MIDDLE = 50
const LANE_BOTTOM = 100

// Spec: LF-15, IMPS-833
// Why: the beta stores no snapped height: a task's anchor keeps the drawn one (else the lane middle), a box's top or
// bottom point goes to its first or last lane's edge, and a box's middle point to its first lane.
/** @purity pure */
function lanePlaceOf(data: ScheduleData, comment: CommentBox, released: ReleasedTargets): LanePlace | null {
  const lists = listsOf(data)
  const target = comment.leaderTarget
  if (target.type === 'task') {
    const task = lists.tasks.find((one) => one.uid === target.taskUid)
    const height = released.drawnTipLanePercents.get(comment.id) ?? LANE_MIDDLE
    return task === undefined ? null : { taskGroupId: task.grs.taskGroupId, taskGroupTopOffsetPercent: height }
  }
  if (target.type !== 'highlightBox') return null
  const box = lists.highlightBoxes.find((one) => one.id === target.highlightBoxId)
  if (box === undefined) return null
  const isBottom = target.snapPoint.startsWith('bottom')
  const [edge, other] = isBottom ? [box.lastTaskGroupId, box.firstTaskGroupId] : [box.firstTaskGroupId, box.lastTaskGroupId]
  const taskGroupId = released.isKeptTaskGroup(edge) || !released.isKeptTaskGroup(other) ? edge : other
  const offset = isBottom ? LANE_BOTTOM : target.snapPoint.startsWith('top') ? LANE_TOP : LANE_MIDDLE
  return { taskGroupId, taskGroupTopOffsetPercent: offset }
}

/** @purity pure */
function isReleased(target: LeaderTarget, released: ReleasedTargets): boolean {
  if (target.type === 'task') return released.taskUids.has(target.taskUid)
  return target.type === 'highlightBox' && released.highlightBoxIds.has(target.highlightBoxId)
}

// Spec: FR-019, CM-7, CM-53, IMPS-833
// Why: released inside the deleting command, so one undo brings back the target and the anchor together (FR-031);
// read on the schedule data before the delete, while the target is still there to say where it stood.
/** @purity pure */
export function commentBoxesReleasedFrom(data: ScheduleData, released: ReleasedTargets): readonly CommentBox[] {
  const boxes = listsOf(data).commentBoxes
  let isChanged = false
  const next = boxes.map(/** @purity non-pure */ (box) => {
    if (!isReleased(box.leaderTarget, released)) return box
    const dateTime = commentBoxShownDateOf(data, box)
    const place = lanePlaceOf(data, box, released)
    if (dateTime === null || place === null) return box
    isChanged = true
    return { ...box, leaderTarget: { type: 'freePoint', dateTime, ...place } as const }
  })
  return isChanged ? next : boxes
}

/** @purity pure */
function isLostTarget(target: LeaderTarget, lists: ReturnType<typeof listsOf>): boolean {
  if (target.type === 'task') return !lists.tasks.some((one) => one.uid === target.taskUid)
  if (target.type === 'highlightBox') return !lists.highlightBoxes.some((one) => one.id === target.highlightBoxId)
  return !lists.taskGroups.some((one) => one.id === target.taskGroupId)
}

// Spec: IMPS-2109, AT-12
/** @purity pure */
function firstDayOfDocument(data: ScheduleData): CalendarDay | null {
  if (data.project?.startDate !== undefined) return dayOf(data.project.startDate)
  const days = listsOf(data).tasks.map((task) => startColumnDayOf(task, task.start, data.project ?? {})).filter((day) => day !== null)
  return days.reduce<CalendarDay | null>((first, day) => (first === null || compareDays(day, first) < 0 ? day : first), null)
}

// Spec: IMPS-2109, LC-9, AT-55
/** @purity pure */
function documentHeadPoint(data: ScheduleData): FreePoint | null {
  const day = firstDayOfDocument(data)
  const [head] = listsOf(data).taskGroups.filter((one) => one.parentTaskGroupId === undefined).sort(bySiblingIndex)
  if (day === null || head === undefined) return null
  return { type: 'freePoint', dateTime: textOfDayStart(day), taskGroupId: head.id, taskGroupTopOffsetPercent: LANE_MIDDLE }
}

// Spec: IMPS-2109, LF-17
// Why: a body offset of zero draws no leader line; a document with no place for the point keeps its boxes and is refused under IV-2.
/** @purity pure */
export function withLostLeaderLinesRemoved(document: Document): { readonly document: Document; readonly removedLeaderLines: number } {
  const lists = listsOf(document.scheduleData)
  const lost = new Set(lists.commentBoxes.filter((box) => isLostTarget(box.leaderTarget, lists)))
  const leaderTarget = lost.size === 0 ? null : documentHeadPoint(document.scheduleData)
  if (leaderTarget === null) return { document, removedLeaderLines: 0 }
  const commentBoxes = lists.commentBoxes.map((box) => (lost.has(box) ? { ...box, leaderTarget, bodyOffsetPx: { dx: 0, dy: 0 } } : box))
  return { document: withScheduleData(document, { commentBoxes }), removedLeaderLines: lost.size }
}

type AnnotationEdit<K extends AnnotationCommand['type']> = (
  document: Document,
  command: Extract<AnnotationCommand, { readonly type: K }>,
  drawnTips: DrawnTipLanePercents,
) => EditResult

// Spec: CM-46, S-600, LF-17
// Why: the body stands up and right of the anchor, so the anchor and its leader stand out at the lower left.
/** @purity pure */
const commentBoxCreated: AnnotationEdit<'createCommentBox'> = (document, command) => {
  const offset = NOT_STORED_ANNOTATION_SIZES['S-600']
  const box: CommentBox = { id: command.commentBoxId, style: commentBoxStyleOf(), leaderTarget: command.leaderTarget, bodyOffsetPx: { dx: offset, dy: -offset } }
  return boxCreated(document, COMMENT_BOXES, 'CM-46', { box, pointers: ['/leaderTarget'] })
}

/** @purity pure */
const commentBoxDeleted: AnnotationEdit<'deleteCommentBox'> = (document, command) => {
  const boxes = boxesOf(document, COMMENT_BOXES)
  if (!boxes.some((one) => one.id === command.commentBoxId)) return missingBox('CM-47', COMMENT_BOXES, command.commentBoxId)
  return acceptedEdit(withBoxes(document, COMMENT_BOXES, boxes.filter((one) => one.id !== command.commentBoxId)))
}

const HIGHLIGHT_RANGE_POINTERS = ['/firstDay', '/lastDay', '/firstTaskGroupId', '/lastTaskGroupId'] as const

/** @purity pure */
const highlightBoxCreated: AnnotationEdit<'createHighlightBox'> = (document, command) => {
  const { firstDay, lastDay, firstTaskGroupId, lastTaskGroupId } = command
  const box: HighlightBox = { id: command.highlightBoxId, style: highlightBoxStyleOf(), firstDay, lastDay, firstTaskGroupId, lastTaskGroupId }
  return boxCreated(document, HIGHLIGHT_BOXES, 'CM-52', { box, pointers: HIGHLIGHT_RANGE_POINTERS })
}

/** @purity pure */
const highlightBoxDeleted: AnnotationEdit<'deleteHighlightBox'> = (document, command, drawnTips) => {
  const boxes = boxesOf(document, HIGHLIGHT_BOXES)
  const box = boxes.find((one) => one.id === command.highlightBoxId)
  if (box === undefined) return missingBox('CM-53', HIGHLIGHT_BOXES, command.highlightBoxId)
  const released = { taskUids: new Set<number>(), highlightBoxIds: new Set([box.id]), isKeptTaskGroup: () => true, drawnTipLanePercents: drawnTips }
  return acceptedEdit(withScheduleData(document, {
    highlightBoxes: boxes.filter((one) => one !== box),
    commentBoxes: commentBoxesReleasedFrom(document.scheduleData, released),
  }))
}

const ANNOTATION_EDITS: { readonly [K in AnnotationCommand['type']]: AnnotationEdit<K> } = {
  createCommentBox: commentBoxCreated,
  deleteCommentBox: commentBoxDeleted,
  editCommentBox: (document, command) => boxEdited(document, COMMENT_BOXES, 'CM-109', { ...command, id: command.commentBoxId }),
  bringCommentBoxToFront: (document, command) => boxToFront(document, COMMENT_BOXES, 'CM-100', command.commentBoxId),
  createHighlightBox: highlightBoxCreated,
  deleteHighlightBox: highlightBoxDeleted,
  editHighlightBox: (document, command) => boxEdited(document, HIGHLIGHT_BOXES, 'CM-110', { ...command, id: command.highlightBoxId }),
  bringHighlightBoxToFront: (document, command) => boxToFront(document, HIGHLIGHT_BOXES, 'CM-101', command.highlightBoxId),
}

// Spec: T-108, FR-019, IMPS-825, IMPS-828, CD-4, IMPS-845
/** @purity pure */
export function editAnnotation(document: Document, command: AnnotationCommand, drawnTips = NO_DRAWN_TIPS): EditResult {
  const run = ANNOTATION_EDITS[command.type] as (held: Document, one: AnnotationCommand, tips: DrawnTipLanePercents) => EditResult
  return run(document, command, drawnTips)
}

// <generated -- do not edit by hand>
// Single source of truth:
//   docs/spec/_source/settings.json (table T-217)
// Rebuild: npm run gen   ||   npm run gen:check fails on drift.
// Spec: T-217, FR-019
const NOT_STORED_ANNOTATION_SIZES: {
  readonly 'S-132': number
  readonly 'S-369': number
  readonly 'S-370': string
  readonly 'S-371': number
  readonly 'S-374': number
  readonly 'S-375': number
  readonly 'S-600': number
  readonly 'S-624': number
} = {
  'S-132': 4,
  'S-369': 1,
  'S-370': 'transparent',
  'S-371': 50,
  'S-374': 1,
  'S-375': 100,
  'S-600': 12,
  'S-624': 10,
}

// Spec: T-217, FR-006, FR-019
const NOT_STORED_ANNOTATION_BOUNDS: {
  readonly 'S-132': { readonly key: string; readonly min: number; readonly max: number; readonly default: number }
  readonly 'S-369': { readonly key: string; readonly min: number; readonly max: number; readonly default: number }
  readonly 'S-371': { readonly key: string; readonly min: number; readonly max: number; readonly default: number }
  readonly 'S-374': { readonly key: string; readonly min: number; readonly max: number; readonly default: number }
  readonly 'S-375': { readonly key: string; readonly min: number; readonly max: number; readonly default: number }
  readonly 'S-624': { readonly key: string; readonly min: number; readonly max: number; readonly default: number }
} = {
  'S-132': { key: 'cornerRadiusPx', min: 0, max: 24, default: 4 },
  'S-369': { key: 'HighlightBox.style.stroke.widthPx', min: 1, max: 10, default: 1 },
  'S-371': { key: 'HighlightBox.style.fill.opacityPercent', min: 0, max: 100, default: 50 },
  'S-374': { key: 'CommentBox.style.stroke.widthPx', min: 1, max: 10, default: 1 },
  'S-375': { key: 'CommentBox.style.fill.opacityPercent', min: 0, max: 100, default: 100 },
  'S-624': { key: 'CommentBox.style.font.sizePx', min: 8, max: 24, default: 10 },
}
// </generated>
