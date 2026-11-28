// File: DocumentCodec, MSPDI half: maps the slope days to and from the frames of the extended-attribute area.
// @unit      UF-155  (docs/spec/05-07-design.md, table T-075)
// @component DocumentCodec, layer Adapter (table T-062)
// @purity    pure

import type { MspdiValue, Passthrough, ScheduleData, Task } from '../../entity/document-model/schedule/schedule'
import { writtenChildren, writtenMspdiElement, type PlacedChild } from './mspdi-child-placement'
import {
  PATHS,
  childOf,
  integerColumn,
  leaf,
  notice,
  textColumn,
  wholeNumberOf,
  type ExportRun,
} from './mspdi-codec'
import customFields from './mspdi-custom-fields.json'
import type { XmlElement } from './mspdi-xml'

export type FadeColumn = 'startSlopeCalendarDays' | 'finishSlopeCalendarDays'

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

type HeldValues = Readonly<Record<string, MspdiValue>>

/** @purity pure */
function fadeColumnOf(prefers: string): FadeColumn | null {
  if (prefers === 'startSlopeCalendarDays') return 'startSlopeCalendarDays'
  if (prefers === 'finishSlopeCalendarDays') return 'finishSlopeCalendarDays'
  return null
}

/** @purity pure */
function aliasOfColumn(column: FadeColumn): string {
  return CUSTOM_FIELD_FRAMES.find((frame) => frame.prefers === column)?.alias ?? ''
}

// Spec: EX-6
/** @purity pure */
function isAliasUsable(alias: string): boolean {
  // Trap: count code points, as xsd:maxLength does; alias.length counts UTF-16 units.
  return alias !== '' && [...alias].length <= customFields.aliasMaxLength
}

/** @purity pure */
function isHeld(value: MspdiValue | undefined): value is HeldValues {
  return typeof value === 'object' && !Array.isArray(value)
}

/** @purity pure */
function heldItemsOf(value: MspdiValue | undefined): readonly HeldValues[] {
  if (value === undefined) return []
  return (Array.isArray(value) ? value : [value]).filter(isHeld)
}

/** @purity pure */
function fieldOf(held: HeldValues, name: string): string | null {
  const value = held[name]
  return typeof value === 'string' ? value : null
}

/** @purity pure */
function carriedDefinitions(projectPassthrough: Passthrough | undefined): readonly HeldValues[] {
  const collection = projectPassthrough?.[DEFINITIONS]
  return isHeld(collection) ? heldItemsOf(collection[VALUE]) : []
}

// Why: matched by Alias, not FieldID alone, or the partner's own value in the frame would read as days.
/** @purity pure */
export function fadeColumnsByFieldId(root: XmlElement): ReadonlyMap<number, FadeColumn> {
  const claimed = new Map<number, FadeColumn>()
  const collection = childOf(root, DEFINITIONS)
  if (collection === null) return claimed
  const columnOfAlias = new Map<string, FadeColumn>()
  const knownFieldIds = new Set<number>()
  for (const frame of CUSTOM_FIELD_FRAMES) {
    knownFieldIds.add(frame.fieldId)
    const column = fadeColumnOf(frame.prefers)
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

export interface FadeReading {
  readonly startSlopeCalendarDays?: number
  readonly finishSlopeCalendarDays?: number
  readonly passthrough?: Passthrough
}

const ROSTER_FIELD_IDS: ReadonlySet<number> = new Set(CUSTOM_FIELD_FRAMES.map((frame) => frame.fieldId))

// Spec: EX-16
/** @purity pure */
function isFadeMark(held: HeldValues): boolean {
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
export function fadeOfPassthrough(
  passthrough: Passthrough | undefined,
  fadeColumns: ReadonlyMap<number, FadeColumn>,
): FadeReading {
  const values = passthrough?.[VALUE]
  if (passthrough === undefined || values === undefined || fadeColumns.size === 0) return { ...(passthrough === undefined ? {} : { passthrough }) }
  const found: { -readonly [K in FadeColumn]?: number } = {}
  const kept = (Array.isArray(values) ? values : [values]).map((one: MspdiValue): MspdiValue => {
    if (!isHeld(one)) return one
    const fieldId = wholeNumberOf(fieldOf(one, 'FieldID'))
    const column = fieldId === null ? undefined : fadeColumns.get(fieldId)
    const days = column === undefined ? null : wholeNumberOf(fieldOf(one, 'Value'))
    if (column === undefined || days === null || days < 0) return one
    found[column] = days
    return { FieldID: fieldOf(one, 'FieldID') ?? '' }
  })
  const rest = withValues(passthrough, kept)
  return { ...found, ...(rest === undefined ? {} : { passthrough: rest }) }
}

export interface ClaimedFrame {
  readonly column: FadeColumn
  readonly fieldId: number
  readonly alias: string
}

/** @purity pure */
function columnsInUse(scheduleData: ScheduleData): ReadonlySet<FadeColumn> {
  const inUse = new Set<FadeColumn>()
  for (const task of scheduleData.tasks ?? []) {
    if (task.grs.startSlopeCalendarDays !== undefined) inUse.add('startSlopeCalendarDays')
    if (task.grs.finishSlopeCalendarDays !== undefined) inUse.add('finishSlopeCalendarDays')
  }
  return inUse
}

// Spec: EX-6
/** @purity pure */
export function claimedFrames(scheduleData: ScheduleData, run: ExportRun): readonly ClaimedFrame[] {
  const inUse = columnsInUse(scheduleData)
  if (inUse.size === 0) return []
  const spokenFor = aliasesOfDefinitions(scheduleData.project?.grs?.passthrough)
  const claimed: ClaimedFrame[] = []
  for (const preferred of CUSTOM_FIELD_FRAMES) {
    const column = fadeColumnOf(preferred.prefers)
    if (column === null || !inUse.has(column)) continue
    const alias = aliasOfColumn(column)
    if (!isAliasUsable(alias)) {
      run.notices.push(notice(EXTENDED_ATTRIBUTES_AT, `${column} was not written: `
        + 'the roster mspdi-custom-fields.json states no usable Alias for it, and '
        + 'without one a frame GRS wrote cannot be told from one the import '
        + 'source wrote (EX-6)'))
      continue
    }
    const free = [preferred, ...CUSTOM_FIELD_FRAMES].find((frame) => {
      const standing = spokenFor.get(frame.fieldId)
      return (standing === undefined || standing === alias)
        && !claimed.some((one) => one.fieldId === frame.fieldId)
    })
    if (free === undefined) {
      run.notices.push(notice(EXTENDED_ATTRIBUTES_AT, `${column} was not written: `
        + 'every frame of the roster is spoken for (EX-6)'))
      continue
    }
    if (free !== preferred) {
      run.notices.push(notice(EXTENDED_ATTRIBUTES_AT,
        `${column} was written to ${free.name} because ${preferred.name} is already spoken for`))
    }
    claimed.push({ column, fieldId: free.fieldId, alias })
  }
  return claimed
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

export interface FadeDefinitions {
  readonly passthrough: Passthrough | undefined
  readonly named: readonly PlacedChild[]
}

// Spec: EX-8
/** @purity pure */
export function writtenFadeDefinitions(
  frames: readonly ClaimedFrame[],
  projectPassthrough: Passthrough | undefined,
): FadeDefinitions {
  const unchanged: FadeDefinitions = { passthrough: projectPassthrough, named: [] }
  const present = carriedDefinitions(projectPassthrough)
  const missing = frames.filter((claimed) => !present.some(
    (one) => wholeNumberOf(fieldOf(one, 'FieldID')) === claimed.fieldId && fieldOf(one, 'Alias') === claimed.alias,
  ))
  if (missing.length === 0) return unchanged
  const collection = projectPassthrough?.[DEFINITIONS]
  if (projectPassthrough === undefined || !isHeld(collection)) {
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

export interface WrittenFadeValues {
  readonly passthrough: Passthrough | undefined
  readonly appended: readonly PlacedChild[]
}

// Spec: EX-16, FR-021
// Why: a mark of a frame no longer claimed, or of an emptied column, is a place with nothing to hold.
/** @purity pure */
function valueAtMark(task: Task, mark: HeldValues, frames: readonly ClaimedFrame[]): HeldValues | null {
  const fieldId = wholeNumberOf(fieldOf(mark, 'FieldID'))
  const claimed = frames.find((frame) => frame.fieldId === fieldId)
  const days = claimed === undefined ? undefined : task.grs[claimed.column]
  if (days === undefined) return null
  return { ...mark, Value: String(days) }
}

// Spec: EX-16, EX-10
/** @purity pure */
export function writtenFadeValues(task: Task, frames: readonly ClaimedFrame[]): WrittenFadeValues {
  const passthrough = task.grs.passthrough
  const values = passthrough?.[VALUE]
  const marked = new Set<string>()
  const kept: MspdiValue[] = []
  for (const one of values === undefined ? [] : Array.isArray(values) ? values : [values]) {
    if (!isHeld(one) || !isFadeMark(one)) {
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
    appended: appendedFadeValues(task, unmarked),
  }
}

/** @purity pure */
function appendedFadeValues(task: Task, frames: readonly ClaimedFrame[]): PlacedChild[] {
  const placed: PlacedChild[] = []
  for (const claimed of frames) {
    const days = task.grs[claimed.column]
    if (days === undefined) continue
    const named = [leaf('FieldID', String(claimed.fieldId)), leaf('Value', String(days))]
    placed.push({ element: { name: VALUE, text: '', children: writtenChildren(PATHS.taskValue, named, undefined) } })
  }
  return placed
}
