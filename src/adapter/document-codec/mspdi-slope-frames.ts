// File: DocumentCodec, MSPDI half: maps the slope minutes to and from the frames of the extended-attribute area.
// @unit      UF-155  (docs/spec/05-07-design.md, table T-075)
// @component DocumentCodec, layer Adapter (table T-062)
// @purity    pure

import { codePointCountOf } from '../../entity/document-model/document/document'
import {
  slopeMinutesPerDayOf,
  slopeRoomMinutesOf,
  type MspdiValue,
  type Passthrough,
  type Project,
  type ScheduleData,
  type Task,
} from '../../entity/document-model/schedule/schedule'
import {
  isHeldValues,
  passthroughOf,
  writtenChildren,
  writtenMspdiElement,
  type HeldValues,
  type PlacedChild,
} from './mspdi-child-placement'
import {
  PATHS,
  childOf,
  integerColumn,
  leaf,
  notice,
  scheduleDatesForCounting,
  textColumn,
  wholeNumberOf,
  type MspdiNotice,
} from './mspdi-codec'
import customFields from './mspdi-custom-fields.json'
import type { XmlElement } from './mspdi-xml'

export type SlopeColumn = 'startSlopeElapsedMinutes' | 'finishSlopeElapsedMinutes'

interface CustomFieldFrame {
  readonly name: string
  readonly fieldId: number
  readonly prefers: string
  readonly alias: string
}

const CUSTOM_FIELD_FRAMES: readonly CustomFieldFrame[] = customFields.frames

const EXTENDED_ATTRIBUTES_AT = '/Project/ExtendedAttributes'

const DEFINITIONS = 'ExtendedAttributes'

const VALUE = 'ExtendedAttribute'

/** @purity pure */
function slopeColumnOf(prefers: string): SlopeColumn | null {
  if (prefers === 'startSlopeElapsedMinutes') return 'startSlopeElapsedMinutes'
  if (prefers === 'finishSlopeElapsedMinutes') return 'finishSlopeElapsedMinutes'
  return null
}

/** @purity pure */
function aliasOfColumn(column: SlopeColumn): string {
  return CUSTOM_FIELD_FRAMES.find((frame) => frame.prefers === column)?.alias ?? ''
}

// Spec: EX-6
/** @purity pure */
function isAliasUsable(alias: string): boolean {
  return alias !== '' && codePointCountOf(alias) <= customFields.aliasMaxLength
}

/** @purity pure */
function heldItemsOf(value: MspdiValue | undefined): readonly HeldValues[] {
  if (value === undefined) return []
  return (Array.isArray(value) ? value : [value]).filter(isHeldValues)
}

/** @purity pure */
function fieldOf(held: HeldValues, name: string): string | null {
  const value = held[name]
  return typeof value === 'string' ? value : null
}

/** @purity pure */
function carriedDefinitions(projectPassthrough: Passthrough | undefined): readonly HeldValues[] {
  const collection = projectPassthrough?.[DEFINITIONS]
  return isHeldValues(collection) ? heldItemsOf(collection[VALUE]) : []
}

// Why: matched by Alias, not FieldID alone, or the partner's own value in the frame would read as minutes.
/** @purity pure */
function slopeColumnsByFieldId(root: XmlElement): ReadonlyMap<number, SlopeColumn> {
  const claimed = new Map<number, SlopeColumn>()
  const collection = childOf(root, DEFINITIONS)
  if (collection === null) return claimed
  const columnOfAlias = new Map<string, SlopeColumn>()
  const knownFieldIds = new Set<number>()
  for (const frame of CUSTOM_FIELD_FRAMES) {
    knownFieldIds.add(frame.fieldId)
    const column = slopeColumnOf(frame.prefers)
    if (column === null || !isAliasUsable(frame.alias)) continue
    columnOfAlias.set(frame.alias, column)
  }
  if (columnOfAlias.size === 0) return claimed
  for (const definition of collection.children) {
    if (definition.name !== VALUE) continue
    const fieldId = integerColumn(definition, 'FieldID')
    const column = columnOfAlias.get(textColumn(definition, 'Alias') ?? '')
    if (fieldId === null || column === undefined || !knownFieldIds.has(fieldId)) continue
    claimed.set(fieldId, column)
  }
  return claimed
}

export interface SlopeReading {
  readonly startSlopeElapsedMinutes?: number
  readonly finishSlopeElapsedMinutes?: number
  readonly passthrough?: Passthrough
}

const ROSTER_FIELD_IDS: ReadonlySet<number> = new Set(CUSTOM_FIELD_FRAMES.map((frame) => frame.fieldId))

// Spec: EX-16
/** @purity pure */
function isSlopeMark(held: HeldValues): boolean {
  const keys = Object.keys(held)
  const fieldId = wholeNumberOf(fieldOf(held, 'FieldID'))
  return keys.length === 1 && fieldId !== null && ROSTER_FIELD_IDS.has(fieldId)
}

// Spec: EX-10
// Why: the values keep the place their key arrived in; a spread would move the key to the end of the task.
/** @purity pure */
function withValues(passthrough: Passthrough, values: readonly MspdiValue[]): Passthrough | undefined {
  const { [VALUE]: _replaced, ...rest } = passthrough
  const kept = values.length === 0 ? rest : VALUE in passthrough ? { ...passthrough, [VALUE]: values } : { ...rest, [VALUE]: values }
  return Object.keys(kept).length === 0 ? undefined : kept
}

// Spec: EX-6, EX-16
// Why: a claimed value leaves the passthrough, or the writer writes it twice; its mark keeps its place.
/** @purity pure */
function slopeOfPassthrough(
  passthrough: Passthrough | undefined,
  slopeColumns: ReadonlyMap<number, SlopeColumn>,
): SlopeReading {
  const values = passthrough?.[VALUE]
  if (passthrough === undefined || values === undefined || slopeColumns.size === 0) return { ...(passthrough === undefined ? {} : { passthrough }) }
  const found: { -readonly [K in SlopeColumn]?: number } = {}
  const kept = (Array.isArray(values) ? values : [values]).map(/** @purity non-pure */ (one: MspdiValue): MspdiValue => {
    if (!isHeldValues(one)) return one
    const fieldId = wholeNumberOf(fieldOf(one, 'FieldID'))
    const column = fieldId === null ? undefined : slopeColumns.get(fieldId)
    const minutes = column === undefined ? null : wholeNumberOf(fieldOf(one, 'Value'))
    if (column === undefined || minutes === null || minutes < 0) return one
    found[column] = minutes
    return { FieldID: fieldOf(one, 'FieldID') ?? '' }
  })
  const rest = withValues(passthrough, kept)
  return { ...found, ...(rest === undefined ? {} : { passthrough: rest }) }
}

// Spec: EX-6
// Why: the headings GRS wrote before GRS JSON 2.0.0; the frames under them hold days.
const COLUMN_OF_DAY_ALIAS: ReadonlyMap<string, SlopeColumn> = new Map([
  ['startSlopeCalendarDays', 'startSlopeElapsedMinutes'],
  ['finishSlopeCalendarDays', 'finishSlopeElapsedMinutes'],
])

/** @purity pure */
function dayFramesOf(definitions: readonly HeldValues[]): ReadonlyMap<number, SlopeColumn> {
  const named = new Set(definitions.map((one) => fieldOf(one, 'Alias')))
  const frames = new Map<number, SlopeColumn>()
  for (const definition of definitions) {
    const fieldId = wholeNumberOf(fieldOf(definition, 'FieldID'))
    const column = COLUMN_OF_DAY_ALIAS.get(fieldOf(definition, 'Alias') ?? '')
    if (fieldId === null || column === undefined || !ROSTER_FIELD_IDS.has(fieldId)) continue
    if (named.has(aliasOfColumn(column)) || [...frames.values()].includes(column)) continue
    frames.set(fieldId, column)
  }
  return frames
}

/** @purity pure */
function withDayAliasesRenamed(projectPassthrough: Passthrough, frames: ReadonlyMap<number, SlopeColumn>): Passthrough {
  const collection = projectPassthrough[DEFINITIONS]
  if (!isHeldValues(collection)) return projectPassthrough
  const renamed = heldItemsOf(collection[VALUE]).map(/** @purity pure */ (definition): HeldValues => {
    const column = frames.get(wholeNumberOf(fieldOf(definition, 'FieldID')) ?? -1)
    return column === undefined ? definition : { ...definition, Alias: aliasOfColumn(column) }
  })
  return { ...projectPassthrough, [DEFINITIONS]: { ...collection, [VALUE]: renamed } }
}

// Spec: EX-6, IMPS-2121
// Why: the start slope keeps what fits first, as the converter page cuts it.
/** @purity pure */
function minutesThatFit(read: SlopeReading, plan: number | null): SlopeReading {
  const { startSlopeElapsedMinutes: start, finishSlopeElapsedMinutes: finish } = read
  const room = plan === null ? Number.POSITIVE_INFINITY : Math.max(plan, 0)
  const keptStart = start === undefined ? undefined : Math.min(start, room)
  const keptFinish = finish === undefined ? undefined : Math.min(finish, room - (keptStart ?? 0))
  return {
    ...(keptStart === undefined ? {} : { startSlopeElapsedMinutes: keptStart }),
    ...(keptFinish === undefined ? {} : { finishSlopeElapsedMinutes: keptFinish }),
  }
}

// Spec: EX-6
/** @purity pure */
function minutesOfDays(days: SlopeReading, minutesPerDay: number): SlopeReading {
  const { startSlopeElapsedMinutes: start, finishSlopeElapsedMinutes: finish } = days
  return {
    ...(start === undefined ? {} : { startSlopeElapsedMinutes: start * minutesPerDay }),
    ...(finish === undefined ? {} : { finishSlopeElapsedMinutes: finish * minutesPerDay }),
  }
}

export interface TaskSlopeFields {
  readonly elapsedMinuteColumns: ReadonlyMap<number, SlopeColumn>
  readonly calendarDayColumns: ReadonlyMap<number, SlopeColumn>
  readonly minutesPerDay: number
}

/** @purity pure */
export function taskSlopeFieldsOf(root: XmlElement, project: Project): TaskSlopeFields {
  return {
    elapsedMinuteColumns: slopeColumnsByFieldId(root),
    calendarDayColumns: dayFramesOf(carriedDefinitions(project.grs?.passthrough)),
    minutesPerDay: slopeMinutesPerDayOf(project),
  }
}

/** @purity pure */
function slopeReadingInMinutes(carried: Passthrough | undefined, fields: TaskSlopeFields): SlopeReading {
  const { passthrough: withElapsedMarks, ...minutes } = slopeOfPassthrough(carried, fields.elapsedMinuteColumns)
  const { passthrough, ...days } = slopeOfPassthrough(withElapsedMarks, fields.calendarDayColumns)
  return {
    ...minutes,
    ...minutesOfDays(days, fields.minutesPerDay),
    ...(passthrough === undefined ? {} : { passthrough }),
  }
}

// Spec: EX-6, IMPS-878
// Why: Reading the filtered values alone would change slope columns when a cost definition also names a slope.
/** @purity pure */
export function taskSlopesOf(
  original: XmlElement,
  carried: Passthrough | undefined,
  fields: TaskSlopeFields,
): SlopeReading {
  const kept = slopeReadingInMinutes(carried, fields)
  if (fields.elapsedMinuteColumns.size === 0 && fields.calendarDayColumns.size === 0) return kept
  const slopeSource = { ...original, children: original.children.filter((child) => child.name === VALUE) }
  const { passthrough: _originalValues, ...slopes } = slopeReadingInMinutes(
    passthroughOf(slopeSource, PATHS.task, []),
    fields,
  )
  return { ...kept, ...slopes }
}

/** @purity pure */
function lengthOf(slopes: SlopeReading): number {
  return (slopes.startSlopeElapsedMinutes ?? 0) + (slopes.finishSlopeElapsedMinutes ?? 0)
}

// Spec: EX-6, EX-16, RS-116
/** @purity pure */
export function withSlopesReadToFit(scheduleData: ScheduleData): {
  readonly scheduleData: ScheduleData
  readonly shortenedSlopeTasks: number
} {
  const project = scheduleData.project
  const projectPassthrough = project?.grs?.passthrough
  const frames = dayFramesOf(carriedDefinitions(projectPassthrough))
  if (project === undefined) return { scheduleData, shortenedSlopeTasks: 0 }
  const { workingCalendar, taskWithDatesAsRead } = scheduleDatesForCounting(scheduleData)
  let shortenedSlopeTasks = 0
  const tasks = scheduleData.tasks?.map(/** @purity non-pure */ (task): Task => {
    const minutes = minutesThatFit(task.grs, slopeRoomMinutesOf(workingCalendar, taskWithDatesAsRead(task)))
    if (lengthOf(minutes) >= lengthOf(task.grs)) return task
    shortenedSlopeTasks += 1
    return { ...task, grs: { ...task.grs, ...minutes } }
  })
  const fitted = tasks === undefined ? scheduleData : { ...scheduleData, tasks }
  if (projectPassthrough === undefined || frames.size === 0) return { scheduleData: fitted, shortenedSlopeTasks }
  const renamed = { ...project, grs: { ...project.grs, passthrough: withDayAliasesRenamed(projectPassthrough, frames) } }
  return { scheduleData: { ...fitted, project: renamed }, shortenedSlopeTasks }
}

export interface ClaimedFrame {
  readonly column: SlopeColumn
  readonly fieldId: number
  readonly alias: string
}

/** @purity pure */
function columnsInUse(scheduleData: ScheduleData): ReadonlySet<SlopeColumn> {
  const inUse = new Set<SlopeColumn>()
  for (const task of scheduleData.tasks ?? []) {
    if (task.grs.startSlopeElapsedMinutes !== undefined) inUse.add('startSlopeElapsedMinutes')
    if (task.grs.finishSlopeElapsedMinutes !== undefined) inUse.add('finishSlopeElapsedMinutes')
  }
  return inUse
}

interface FramesClaiming {
  readonly frames: readonly ClaimedFrame[]
  readonly notices: readonly MspdiNotice[]
}

// Spec: EX-6
/** @purity pure */
export function claimedFrames(scheduleData: ScheduleData): FramesClaiming {
  const inUse = columnsInUse(scheduleData)
  if (inUse.size === 0) return { frames: [], notices: [] }
  const spokenFor = aliasesOfDefinitions(scheduleData.project?.grs?.passthrough)
  const claimed: ClaimedFrame[] = []
  const notices: MspdiNotice[] = []
  for (const preferred of CUSTOM_FIELD_FRAMES) {
    const column = slopeColumnOf(preferred.prefers)
    if (column === null || !inUse.has(column)) continue
    const alias = aliasOfColumn(column)
    if (!isAliasUsable(alias)) {
      notices.push(notice(EXTENDED_ATTRIBUTES_AT, `${column} was not written: `
        + 'the roster mspdi-custom-fields.json states no usable Alias for it, and '
        + 'without one a frame GRS wrote cannot be told from one the import '
        + 'source wrote (EX-6)'))
      continue
    }
    const free = [preferred, ...CUSTOM_FIELD_FRAMES].find(/** @purity semi-pure-mutable */ (frame) => {
      const standing = spokenFor.get(frame.fieldId)
      return (standing === undefined || standing === alias)
        && !claimed.some((one) => one.fieldId === frame.fieldId)
    })
    if (free === undefined) {
      notices.push(notice(EXTENDED_ATTRIBUTES_AT, `${column} was not written: `
        + 'every frame of the roster is spoken for (EX-6)'))
      continue
    }
    if (free !== preferred) {
      notices.push(notice(EXTENDED_ATTRIBUTES_AT,
        `${column} was written to ${free.name} because ${preferred.name} is already spoken for`))
    }
    claimed.push({ column, fieldId: free.fieldId, alias })
  }
  return { frames: claimed, notices }
}

// Why: free only with no definition or this column's alias; any roster word would let one slope column evict the other.
/** @purity pure */
function aliasesOfDefinitions(projectPassthrough: Passthrough | undefined): ReadonlyMap<number, string> {
  const aliases = new Map<number, string>()
  for (const definition of carriedDefinitions(projectPassthrough)) {
    const fieldId = wholeNumberOf(fieldOf(definition, 'FieldID'))
    if (fieldId === null || !ROSTER_FIELD_IDS.has(fieldId)) continue
    aliases.set(fieldId, fieldOf(definition, 'Alias') ?? '')
  }
  return aliases
}

export interface SlopeDefinitions {
  readonly passthrough: Passthrough | undefined
  readonly named: readonly PlacedChild[]
}

// Spec: EX-8
/** @purity pure */
export function writtenSlopeDefinitions(
  frames: readonly ClaimedFrame[],
  projectPassthrough: Passthrough | undefined,
): SlopeDefinitions {
  const unchanged: SlopeDefinitions = { passthrough: projectPassthrough, named: [] }
  const present = carriedDefinitions(projectPassthrough)
  const missing = frames.filter((claimed) => !present.some(
    (one) => wholeNumberOf(fieldOf(one, 'FieldID')) === claimed.fieldId && fieldOf(one, 'Alias') === claimed.alias,
  ))
  if (missing.length === 0) return unchanged
  const collection = projectPassthrough?.[DEFINITIONS]
  if (projectPassthrough === undefined || !isHeldValues(collection)) {
    // Trap: an empty ExtendedAttributes that arrived is a string here; it is dropped once a frame is claimed.
    const { [DEFINITIONS]: _takenOver, ...rest } = projectPassthrough ?? {}
    const element = writtenMspdiElement(DEFINITIONS, { [VALUE]: missing.map(definitionOfFrame) }, `Project/${DEFINITIONS}`)
    return { passthrough: Object.keys(rest).length === 0 ? undefined : rest, named: [{ element }] }
  }
  const grown = { ...collection, [VALUE]: [...heldItemsOf(collection[VALUE]), ...missing.map(definitionOfFrame)] }
  return { passthrough: { ...projectPassthrough, [DEFINITIONS]: grown }, named: [] }
}

/** @purity pure */
function definitionOfFrame(claimed: ClaimedFrame): HeldValues {
  return {
    FieldID: String(claimed.fieldId),
    CFType: String(customFields.cfType),
    ElemType: String(customFields.elemType),
    UserDef: '1',
    Alias: claimed.alias,
  }
}

export interface WrittenSlopeValues {
  readonly passthrough: Passthrough | undefined
  readonly appended: readonly PlacedChild[]
}

// Spec: EX-16, FR-021
// Why: a mark of a frame no longer claimed, or of an emptied column, is a place with nothing to hold.
/** @purity pure */
function valueAtMark(task: Task, mark: HeldValues, frames: readonly ClaimedFrame[]): HeldValues | null {
  const fieldId = wholeNumberOf(fieldOf(mark, 'FieldID'))
  const claimed = frames.find((frame) => frame.fieldId === fieldId)
  const minutes = claimed === undefined ? undefined : task.grs[claimed.column]
  if (minutes === undefined) return null
  return { ...mark, Value: String(minutes) }
}

// Spec: EX-16, EX-10
/** @purity pure */
export function writtenSlopeValues(task: Task, frames: readonly ClaimedFrame[]): WrittenSlopeValues {
  const passthrough = task.grs.passthrough
  const values = passthrough?.[VALUE]
  const marked = new Set<string>()
  const kept: MspdiValue[] = []
  for (const one of values === undefined ? [] : Array.isArray(values) ? values : [values]) {
    if (!isHeldValues(one) || !isSlopeMark(one)) {
      kept.push(one)
      continue
    }
    const value = valueAtMark(task, one, frames)
    if (value === null) continue
    marked.add(fieldOf(value, 'FieldID') ?? '')
    kept.push(value)
  }
  const unmarked = frames.filter((claimed) => !marked.has(String(claimed.fieldId)))
  return {
    passthrough: passthrough === undefined ? undefined : withValues(passthrough, kept),
    appended: appendedSlopeValues(task, unmarked),
  }
}

/** @purity pure */
function appendedSlopeValues(task: Task, frames: readonly ClaimedFrame[]): PlacedChild[] {
  const placed: PlacedChild[] = []
  for (const claimed of frames) {
    const minutes = task.grs[claimed.column]
    if (minutes === undefined) continue
    const named = [leaf('FieldID', String(claimed.fieldId)), leaf('Value', String(minutes))]
    placed.push({ element: { name: VALUE, text: '', children: writtenChildren(PATHS.taskValue, named, undefined) } })
  }
  return placed
}
