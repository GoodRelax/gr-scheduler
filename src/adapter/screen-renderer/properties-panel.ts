// File: ScreenRenderer: the Properties Panel's content for one frame.
// @unit      UF-64   (docs/spec/05-07-design.md, table T-075)
// @component ScreenRenderer, layer Adapter (table T-062)
// @purity    pure

import { SETTINGS_CONSTANTS, type DocumentSettings } from '../../entity/document-model/document-settings/document-settings'
import { TEXT_COLUMN_LENGTHS, type TextColumn } from '../../entity/document-model/document/document'
import {
  COLUMN_SHAPES,
  DATE_COLUMNS,
  type ColumnShape,
  dayOnSideOf,
  taskByUid,
  taskGroupNameOf,
  textOfDay,
  textOfInstant,
  type DateTimeSide,
  type Color,
  type ReadInstantOnSide,
  type PredecessorLink,
  type Project,
  type ScheduleData,
  type Task,
} from '../../entity/document-model/schedule/schedule'
import {
  lastPicked,
  type ItemRef,
  type Selection,
} from '../../entity/document-model/selection/selection'
import { labelWidth, type TaskGroupPlacement } from '../../entity/layout-engine/schedule-layout/schedule-layout'
import type {
  PropertiesSubject,
  ScreenSession,
} from '../../use-case/advance-screen-session/advance-screen-session'
import { colorTextOf, themeHueDegreesOf } from '../svg-renderer/svg-renderer'
import type {
  CommandItem,
  DisplayLanguage,
  IconId,
  PropertiesPanel,
  PropertyControl,
  PropertyControlKind,
  PropertyField,
  PropertyFieldKey,
  ScreenViewReadings,
  TextLimit,
} from './screen-renderer'
import { displayLanguageOf } from './screen-renderer'
import { iconLabel } from './tooltips'
import displayWords from './display-words.json'
import iconRoster from './icon-roster.json'
import propertyItems from './property-items.json'
import {
  linkedEndsOf,
  badgeOf,
  lagWordOf,
  DEPENDENCIES_KEY_COLUMN,
  type LagUnitLength,
  dependencyFields,
} from './dependency-fields'
import { taskFields, shownValueOf } from './task-fields'
export { assigneeCandidatesOf } from './task-fields'
import {
  shownInTimeOf,
  documentInfoFields,
  themeHueField,
  themeHueOf,
  steppedSettingField,
  checkField,
  taskGroupPanelWidthField,
  drawnWidthField,
  statusDateField,
  fitSpanField,
  shownSpanField,
  parentTaskProgressToleranceField,
  parentTaskProgressToleranceOf,
  wholeScheduleShiftField,
  documentInfoGroupOf,
} from './document-settings-fields'
import { READOUT_LINE_BREAK, baseTimeZoneField, displayTimeZonesFields, timeShiftField } from './time-zone-fields'
import { readOnlySettingsFields, readOnlyWord } from './read-only-settings-fields'
import { withFieldWords, withColorFields } from './color-fields'

export const PART_SEPARATOR = ' / '

const KEY_PATH_SEPARATOR = '.'

const DAY_TIME_SEPARATOR = 'T'

const PROPERTIES_PANEL = 'Properties Panel'

const ITEM_WORDS_BY_ROW = new Map(displayWords.properties.map((item) => [item.specTableRowId, item]))

const SETTINGS_WORDS_BY_KEY = new Map(
  displayWords.settings.flatMap((entry) =>
    entry.keys.map((key) => [key, entry] as const),
  ),
)

export const NO_ENTRY_WORDS = ''

// Spec: IMPS-12, IMPS-15, IMPS-16, PR-1, IMPS-1184
// Why: a milestone's name row reads the row's own milestone word, any other row its label.
/** @purity pure */
export function itemName(row: string, language: DisplayLanguage, isMilestone = false): string {
  const words = ITEM_WORDS_BY_ROW.get(row)
  const said = isMilestone && words !== undefined && 'milestoneLabel' in words ? words.milestoneLabel : words?.label
  const word = said?.[language]
  if (word === undefined) return NO_ENTRY_WORDS
  return word === '' ? NO_ENTRY_WORDS : word
}

/** @purity pure */
export function settingsWordOf(key: string): (typeof displayWords.settings)[number] | undefined {
  const own = SETTINGS_WORDS_BY_KEY.get(key)
  if (own !== undefined) return own
  const separator = key.lastIndexOf(KEY_PATH_SEPARATOR)
  return separator === -1 ? undefined : SETTINGS_WORDS_BY_KEY.get(key.slice(0, separator))
}

/** @purity pure */
function settingsName(key: string, language: DisplayLanguage): string {
  const word = settingsWordOf(key)?.label[language]
  if (word === undefined) return NO_ENTRY_WORDS
  return word === '' ? NO_ENTRY_WORDS : word
}

export type NamedField = Pick<PropertyField, 'name' | 'nameBreakSegments'>

// Spec: IMPS-36
/** @purity pure */
export function breakSegmentsOf(entry: object | undefined, language: DisplayLanguage): readonly string[] | undefined {
  if (entry === undefined || !('labelBreakSegments' in entry)) return undefined
  return (entry.labelBreakSegments as Partial<Record<DisplayLanguage, readonly string[]>>)[language]
}

/** @purity pure */
export function namedField(name: string, segments: readonly string[] | undefined): NamedField {
  return segments === undefined ? { name } : { name, nameBreakSegments: segments }
}

/** @purity pure */
export function settingsNamed(key: string, language: DisplayLanguage): NamedField {
  return namedField(settingsName(key, language), breakSegmentsOf(settingsWordOf(key), language))
}

/** @purity pure */
export function partNamed(entries: readonly { readonly part: string }[], part: string, language: DisplayLanguage): NamedField {
  const entry = entries.find((one) => one.part === part) as { readonly text?: { readonly ja: string; readonly en: string } } | undefined
  return namedField(entry?.text?.[language] ?? NO_ENTRY_WORDS, breakSegmentsOf(entry, language))
}

export const ASCENDING_ENTRY: IconId = 'IC-123'
export const DESCENDING_ENTRY: IconId = 'IC-124'
export const CHECK_ALL_ENTRY: IconId = 'IC-125'
export const UNCHECK_ALL_ENTRY: IconId = 'IC-126'
const GRS_RESET_ENTRY: IconId = 'IC-139'
export const TIME_SHIFT_ENTRY: IconId = 'IC-162'
// Why: these sit inside a field of the panel, not on its way-out line beside IC-52.
const IN_FIELD_ENTRIES: readonly IconId[] = [
  ASCENDING_ENTRY, DESCENDING_ENTRY, CHECK_ALL_ENTRY, UNCHECK_ALL_ENTRY, GRS_RESET_ENTRY, TIME_SHIFT_ENTRY,
]

/** @purity pure */
export function commandItemOf(icon: IconId, language: DisplayLanguage): CommandItem {
  return { icon, isEnabled: true, isPressed: false, isArmed: false, isChosen: false, label: iconLabel(icon, language) }
}

/** @purity pure */
function panelCommands(language: DisplayLanguage): readonly CommandItem[] {
  return iconRoster.icons
    .filter((row) => row.surfaces.includes(PROPERTIES_PANEL) && !IN_FIELD_ENTRIES.includes(row.specTableRowId))
    .map((row) => commandItemOf(row.specTableRowId, language))
}

// Why: 'derived' rows are not columns of the document (PR-37, PR-38); 'dependency' rows are
// a selected dependency line's (FR-009).
export type PropertyItem = {
  readonly row: string
  readonly appliesTo: AppliesTo
  readonly shownFor: string | null
  readonly hasOneInput: boolean
} & (
  | { readonly heldBy: 'task'; readonly columns: readonly string[] }
  | { readonly heldBy: 'taskStyle'; readonly columns: readonly string[] }
  | { readonly heldBy: 'assignment'; readonly columns: readonly ['assignee'] }
  | { readonly heldBy: 'derived'; readonly columns: readonly string[] }
  | { readonly heldBy: 'taskGroup'; readonly columns: readonly string[] }
  | { readonly heldBy: 'commentBox'; readonly columns: readonly string[] }
  | { readonly heldBy: 'highlightBox'; readonly columns: readonly string[] }
  | { readonly heldBy: 'dependency'; readonly columns: readonly string[] }
)

export type TaskPropertyItem = Extract<PropertyItem, { heldBy: 'task' | 'taskStyle' | 'assignment' | 'derived' }>
type GroupPropertyItem = Extract<PropertyItem, { heldBy: 'taskGroup' }>
type CommentBoxPropertyItem = Extract<PropertyItem, { heldBy: 'commentBox' }>
type HighlightBoxPropertyItem = Extract<PropertyItem, { heldBy: 'highlightBox' }>
type DependencyPropertyItem = Extract<PropertyItem, { heldBy: 'dependency' }>

const APPLIES_TO_TASK: AppliesTo = 'Task'
const APPLIES_TO_TASK_GROUP: AppliesTo = 'TaskGroup'
const APPLIES_TO_COMMENT_BOX: AppliesTo = 'CommentBox'
const APPLIES_TO_HIGHLIGHT_BOX: AppliesTo = 'HighlightBox'
const APPLIES_TO_DEPENDENCY: AppliesTo = 'PredecessorLink'

const HELD_BY_OF_OBJECT: Readonly<Partial<Record<AppliesTo, PropertyItem['heldBy']>>> = {
  TaskGroup: 'taskGroup',
  CommentBox: 'commentBox',
  HighlightBox: 'highlightBox',
  PredecessorLink: 'dependency',
}

const HELD_BY_ON_A_TASK: Readonly<Record<TaskPropertyItemRow, PropertyItem['heldBy']>> = {
  'PR-1': 'task',
  'PR-2': 'task',
  'PR-3': 'task',
  'PR-4': 'task',
  'PR-5': 'task',
  'PR-6': 'task',
  'PR-7': 'task',
  'PR-8': 'task',
  'PR-9': 'task',
  'PR-10': 'task',
  'PR-12': 'taskStyle',
  'PR-14': 'task',
  'PR-15': 'task',
  'PR-16': 'assignment',
  'PR-17': 'taskStyle',
  'PR-34': 'task',
  'PR-35': 'task',
  'PR-36': 'task',
  'PR-37': 'derived',
  'PR-38': 'derived',
  'PR-39': 'taskStyle',
  'PR-40': 'taskStyle',
  'PR-47': 'task',
  'PR-51': 'task',
  'PR-52': 'task',
  'PR-57': 'task',
  'PR-58': 'task',
}

/** @purity pure */
function heldByOf(row: string, appliesTo: AppliesTo): PropertyItem['heldBy'] {
  const heldBy = HELD_BY_OF_OBJECT[appliesTo] ?? HELD_BY_ON_A_TASK[row as TaskPropertyItemRow]
  if (heldBy === undefined) {
    throw new Error(`table T-016 holds ${row}, and nothing says which entity holds its value`)
  }
  return heldBy
}

// Trap: keep the roster's order, which is FR-006's printed order; never sort by row id.
// Spec: IMPS-11, IMPS-20, IMPS-26, IMPS-6, IMPS-7, IMPS-9
const PROPERTY_ITEMS: readonly PropertyItem[] = propertyItems.items.map(/** @purity pure */ (item) => {
  const appliesTo = item.appliesTo as AppliesTo
  return {
    row: item.specTableRowId,
    appliesTo,
    shownFor: item.shownFor,
    hasOneInput: item.oneInput,
    heldBy: heldByOf(item.specTableRowId, appliesTo),
    columns: item.columns,
  } as PropertyItem
})

export const TASK_ITEMS: readonly TaskPropertyItem[] = PROPERTY_ITEMS.filter(
  (item): item is TaskPropertyItem => item.appliesTo === APPLIES_TO_TASK,
)

const GROUP_ITEMS: readonly GroupPropertyItem[] = PROPERTY_ITEMS.filter(
  (item): item is GroupPropertyItem => item.appliesTo === APPLIES_TO_TASK_GROUP,
)

const COMMENT_BOX_ITEMS: readonly CommentBoxPropertyItem[] = PROPERTY_ITEMS.filter(
  (item): item is CommentBoxPropertyItem => item.appliesTo === APPLIES_TO_COMMENT_BOX,
)

const HIGHLIGHT_BOX_ITEMS: readonly HighlightBoxPropertyItem[] = PROPERTY_ITEMS.filter(
  (item): item is HighlightBoxPropertyItem => item.appliesTo === APPLIES_TO_HIGHLIGHT_BOX,
)

export const DEPENDENCY_ITEMS: readonly DependencyPropertyItem[] = PROPERTY_ITEMS.filter(
  (item): item is DependencyPropertyItem => item.appliesTo === APPLIES_TO_DEPENDENCY,
)

export const PROPERTY_FIELD_WORDS = new Map(displayWords.propertyField.map((entry) => [entry.part, entry.text]))

export const NAME_SLOT = '{name}'
const UID_SLOT = '{uid}'

// Spec: IMPS-369
// Why: replaced by a function, so a $ in a task's name is not read as a replacement pattern.
/** @purity pure */
export function nameWithUid(name: string, uid: number, language: DisplayLanguage): string {
  return (PROPERTY_FIELD_WORDS.get('dependencyEnd')?.[language] ?? '')
    .replace(NAME_SLOT, () => name)
    .replace(UID_SLOT, () => String(uid))
}

/** @purity pure */
export function dependencyEndText(schedule: ScheduleData, uid: number, language: DisplayLanguage): string {
  return nameWithUid(taskByUid(schedule, uid)?.name ?? '', uid, language)
}

export const READ_ONLY_ROWS: readonly string[] = propertyItems.items
  .filter((item) => item.isReadOnly)
  .map((item) => item.specTableRowId)

const NO_PROJECT: Project = {}

/** @purity pure */
function projectOf(schedule: ScheduleData): Project {
  return schedule.project ?? NO_PROJECT
}

export { projectOf }

/** @purity pure */
export function textOfValue(value: unknown): string {
  if (value === null || value === undefined) return ''
  if (typeof value === 'string') return value
  if (typeof value === 'number' || typeof value === 'boolean') return String(value)
  if (Array.isArray(value)) return value.map(textOfValue).join(PART_SEPARATOR)

  return ''
}

// Spec: FR-054, EX-7, IMPS-766
// Why: a finish-side column shows its last day, so a finish held at 00:00:00 shows the day before (MSPDI).
/** @purity pure */
export function textOfDateColumn(stored: unknown, side: DateTimeSide): string {
  const day = typeof stored === 'string' ? dayOnSideOf(stored, side) : null
  if (day === null) return ''
  return textOfDay(day).split(DAY_TIME_SEPARATOR)[0] ?? ''
}

// Spec: TX-3, FR-158, FR-054, FR-156
// Why: the host's `yyyy-mm-ddThh:mm` entry (the minute is the stored unit), read on its side in the view base (field-commit reads it back).
/** @purity pure */
export function textOfDateTimeColumn(stored: unknown, side: DateTimeSide, inTime: ReadInstantOnSide): string {
  const instant = typeof stored === 'string' ? inTime(stored, side) : null
  return instant === null ? '' : textOfInstant(instant).slice(0, DATE_TIME_ENTRY_LENGTH)
}

const DATE_TIME_ENTRY_LENGTH = 16

// Why: the name of PR-5's row, not a Task column; the length is counted from the dates (FR-011).
export const ACTUAL_LENGTH_ITEM = 'actualDuration'

// Spec: PR-58, IMPS-2195
const MULTILINE_COLUMNS: readonly string[] = ['notes', 'grs.aiUsageNote', 'text']

type ShapedEntity = keyof typeof COLUMN_SHAPES

// Why: TaskStyle is the panel's holder only; beta keeps it as task.grs.style.
export type PanelEntity = AppliesTo | 'TaskStyle'

interface BetaPlace {
  readonly shape: ShapedEntity
  readonly column: string
  readonly path: readonly string[]
  readonly isColor?: true
  readonly offersTransparent?: true
  readonly isOpacity?: true
  readonly isTaskGroupColor?: true
}

type ShapePlace = Omit<BetaPlace, 'path'>

type PlaceMarks = Omit<ShapePlace, 'shape' | 'column'>

const NO_MARKS: PlaceMarks = {}

/** @purity pure */
function placeAt(shape: ShapedEntity, column: string, marks: PlaceMarks = NO_MARKS): ShapePlace {
  return { shape, column, ...marks }
}

const PATH_STEP = '.'

const COLOR: PlaceMarks = { isColor: true }
const TRANSPARENT_OFFERED_COLOR: PlaceMarks = { isColor: true, offersTransparent: true }
const OPACITY: PlaceMarks = { isOpacity: true }
const TASK_GROUP_COLOR: PlaceMarks = { ...TRANSPARENT_OFFERED_COLOR, isTaskGroupColor: true }

// Spec: T-016, T-056
// Why: a table T-016 column is its beta path from the entity (CR-851), so the path is the column split at its dots;
// a nested place names the shape holding its last step and the marks of its value (unlisted: the entity's own column).
const BETA_PLACES: { readonly [E in PanelEntity]?: Readonly<Record<string, ShapePlace>> } = {
  TaskStyle: {
    'grs.style.milestoneShape': placeAt('TaskStyle', 'milestoneShape'),
    'grs.style.stroke.widthPx': placeAt('Stroke', 'widthPx'),
    'grs.style.stroke.color': placeAt('Stroke', 'color', TRANSPARENT_OFFERED_COLOR),
    'grs.style.fill.color': placeAt('Paint', 'color', TRANSPARENT_OFFERED_COLOR),
  },
  TaskGroup: {
    'style.color': placeAt('TaskGroupStyle', 'color', TASK_GROUP_COLOR),
  },
  CommentBox: {
    'style.font.sizePx': placeAt('CommentBoxStyle', 'font.sizePx'),
    'style.stroke.widthPx': placeAt('Stroke', 'widthPx'),
    // Why: CV-9 offers no transparent on the comment box line (FR-019), though the beta stroke may be left out.
    'style.stroke.color': placeAt('Stroke', 'color', COLOR),
    'style.fill.color': placeAt('Paint', 'color', TRANSPARENT_OFFERED_COLOR),
    'style.fill.opacityPercent': placeAt('Paint', 'opacityPercent', OPACITY),
    'style.font.color': placeAt('CommentBoxStyle', 'font.color', COLOR),
  },
  HighlightBox: {
    'style.stroke.widthPx': placeAt('Stroke', 'widthPx'),
    'style.stroke.color': placeAt('Stroke', 'color', TRANSPARENT_OFFERED_COLOR),
    'style.fill.color': placeAt('Paint', 'color', TRANSPARENT_OFFERED_COLOR),
    'style.fill.opacityPercent': placeAt('Paint', 'opacityPercent', OPACITY),
  },
}

const TASK_STYLE_SHAPE: ShapedEntity = 'TaskStyle'

// Why: every other holder is read by the shape of its own name.
/** @purity pure */
function ownShapeOf(entity: PanelEntity): ShapedEntity {
  return entity === 'TaskStyle' ? TASK_STYLE_SHAPE : entity
}

/** @purity pure */
export function betaPlaceOf(entity: PanelEntity, column: string): BetaPlace {
  const place = BETA_PLACES[entity]?.[column] ?? placeAt(ownShapeOf(entity), column)
  return { ...place, path: column.split(PATH_STEP) }
}

// Temporary: CR-851 behaviour: CV-3, a custom color is spelled by its light side. Until: the color worker
// settles the dark side's entrance.
export const TRANSPARENT = 'transparent'
const BOX_FILL_COLUMN = 'style.fill.color'

// Spec: CV-9
// Why: a box fill (only a box holds style.fill.color) at opacity 0 keeps its color, yet shows transparent (BGQA84 Q4).
/** @purity pure */
function colorControlTextOf(value: unknown, isFillHidden: boolean): string {
  return isFillHidden ? TRANSPARENT : (colorTextOf(value instanceof Object ? (value as Color) : undefined, false) ?? '')
}

const FULL_PERCENT = 100

// Spec: PR-24, PR-27
// Why: the panel shows the opacity the row holds, 100 = opaque (DFC-3710); an absent opacity is fully opaque.
/** @purity pure */
function shownOpacityOf(opacity: unknown): number {
  return typeof opacity === 'number' ? opacity : FULL_PERCENT
}

/** @purity pure */
export function panelValueOf(entity: PanelEntity, column: string, held: object): unknown {
  const place = betaPlaceOf(entity, column)
  const value = place.path.reduce<unknown>((at, step) => (at instanceof Object ? (at as Record<string, unknown>)[step] : undefined), held)
  const fill = column === BOX_FILL_COLUMN ? (held as { readonly style?: { readonly fill?: { readonly opacityPercent?: number } } }).style?.fill : undefined
  if (place.isColor === true) return colorControlTextOf(value, fill?.opacityPercent === 0)
  return place.isOpacity === true ? shownOpacityOf(value) : value
}

/** @purity pure */
function shapeOfPlace(place: BetaPlace): ColumnShape | undefined {
  return COLUMN_SHAPES[place.shape][place.column]
}

// Spec: IMPS-28
/** @purity pure */
function controlKindOf(entity: PanelEntity, column: string): PropertyControlKind {
  const place = betaPlaceOf(entity, column)
  // Trap: keep these first: notes and dates are strings.
  if (place.isColor === true) return 'color'
  if (MULTILINE_COLUMNS.includes(column)) return 'multiline'
  // Why: PR-5 has no column shape to read since Task.actualDuration left the schema, and table T-016 still takes a number.
  if (entity === 'Task' && column === ACTUAL_LENGTH_ITEM) return 'number'
  const dateRoster: Partial<Record<ShapedEntity, readonly string[]>> = DATE_COLUMNS
  if ((dateRoster[place.shape] ?? []).includes(place.column)) return 'date'
  const shape = shapeOfPlace(place)
  if (shape === undefined) return 'text'
  if (shape.kind === 'boolean') return 'boolean'
  if (shape.choices !== null) return 'choice'
  return shape.kind === 'integer' || shape.kind === 'number' ? 'number' : 'text'
}

// Spec: IMPS-43, IMPS-47, IMPS-51
/** @purity pure */
export function controlOf(
  key: PropertyFieldKey,
  entity: PanelEntity,
  column: string,
  text: string,
  halfWidthCharWidthOfFont: number,
): PropertyControl {
  const kind = controlKindOf(entity, column)
  const shape = shapeOfPlace(betaPlaceOf(entity, column))
  const choices = kind === 'choice' ? (shape?.choices?.map(String) ?? null) : null
  return {
    key,
    kind,
    text,
    choices,
    min: kind === 'number' ? (shape?.min ?? annotationBoundsOf(entity, column)?.min ?? null) : null,
    max: kind === 'number' ? (shape?.max ?? annotationBoundsOf(entity, column)?.max ?? null) : null,
    widthInFontSizes: kind === 'date' ? dateEntryWidthOf(false) : widthOf(text, choices, halfWidthCharWidthOfFont),
  }
}

export const COUNT_SLOT = '{n}'

// Spec: IMPS-2220, IMPS-2222
// Why: the entity whose text column a field writes; the assignee field adds a resource by its name.
const TEXT_ENTITY_OF_HOLDER: Readonly<Record<string, string>> = {
  task: 'Task',
  taskGroup: 'TaskGroup',
  commentBox: 'CommentBox',
  project: 'Project',
  assignment: 'Resource',
  calendarDraft: 'Exception',
}

/** @purity pure */
export function textLimitOf(key: PropertyFieldKey, fieldName: string): TextLimit | undefined {
  const entity = TEXT_ENTITY_OF_HOLDER[key.holder]
  const column = `${entity ?? ''}.${key.holder === 'assignment' ? 'name' : key.column}`
  if (entity === undefined || !Object.hasOwn(TEXT_COLUMN_LENGTHS, column)) return undefined
  return { characterLimit: TEXT_COLUMN_LENGTHS[column as TextColumn].max, fieldName, isUrl: key.column === 'hyperlinkAddress' }
}

const TEXT_KINDS: ReadonlySet<PropertyControl['kind']> = new Set(['text', 'multiline'])

// Why: every typed text field of the panel learns its column's limit here, wherever its control was made.
/** @purity pure */
function withTextLimits(fields: readonly PropertyField[]): readonly PropertyField[] {
  return fields.map(/** @purity pure */ (field) => ({
    ...field,
    controls: field.controls.map(/** @purity pure */ (control) => {
      const isTyped = (TEXT_KINDS.has(control.kind) && control.isSizedAsDate !== true) || control.assignee !== undefined
      const limit = isTyped ? textLimitOf(control.key, field.name) : undefined
      return limit === undefined ? control : { ...control, textLimit: limit }
    }),
  }))
}

// Spec: PTL-15, SQ-1
// Why: an empty name would draw a link with nothing to press, so the uid stands in for it.
/** @purity pure */
export function linkedNameOf(task: Task): string {
  return task.name === undefined || task.name === '' ? String(task.uid) : task.name
}

// Spec: IMPS-29, T-217
// Why: the schema leaves these columns unbounded on purpose; table T-217 holds their range (FR-006).
/** @purity pure */
export function annotationBoundsOf(
  entity: PanelEntity,
  column: string,
): { readonly min: number; readonly max: number; readonly default: number } | null {
  const key = `${entity}.${column}`
  return Object.values(NOT_STORED_ANNOTATION_BOUNDS).find((row) => row.key === key) ?? null
}

// Why: a chooser of names gathered from the document takes no floor: it fits the panel and the
// drawing side cuts a name too long for it (FR-006), so the longest name cannot push it past the edge.
export const NO_ROOM_FLOOR = 0

// Spec: FR-006, S-589, S-590, TX-3, IMPS-44, IMPS-45, IMPS-46
// Why: the host draws its own format and calendar button, so the room is the same with or without a value (JDG-1491).
/** @purity pure */
export function dateEntryWidthOf(isDateTime: boolean): number {
  return isDateTime ? NOT_STORED_PROPERTY_CONTROL_SIZES['S-590'] : NOT_STORED_PROPERTY_CONTROL_SIZES['S-589']
}

// Spec: FR-006, FR-093, S-199, IMPS-41, IMPS-42, IMPS-51
/** @purity pure */
export function widthOf(text: string, choices: readonly string[] | null, halfWidthCharWidthOfFont: number): number {
  const widest = (choices ?? []).reduce((most, one) => Math.max(most, labelWidth(one, 1, { halfWidthCharWidthOfFont })), labelWidth(text, 1, { halfWidthCharWidthOfFont }))
  return widest + NOT_STORED_PROPERTY_CONTROL_SIZES['S-199']
}

// Spec: TX-3, FR-158, FR-009, PR-5, PR-42, IMPS-352, IMPS-45
// Why: a host number entry refuses the d / h / m of TX-10, so a typed length is a text entry while time of day is shown.
/** @purity pure */
export function controlInTime(control: PropertyControl, column: string): PropertyControl {
  if (control.kind === 'date') return { ...control, isDateTime: true, widthInFontSizes: dateEntryWidthOf(true) }
  if (!TYPED_LENGTH_COLUMNS.includes(column)) return control
  return { ...control, kind: 'text', min: null, max: null }
}

export const TYPED_LENGTH_COLUMNS: readonly string[] = ['actualDuration', 'linkLag']

export interface LinkedEnd {
  readonly uid: number
  readonly dependency: PredecessorLink
}

// Spec: PR-37, PR-38, PTL-16
/** @purity pure */
export function linkedEndControls(
  schedule: ScheduleData,
  task: Task,
  column: string,
  language: DisplayLanguage,
  inTime: ReadInstantOnSide | null,
): readonly PropertyControl[] {
  return linkedEndsOf(schedule, task, column).map(/** @purity semi-pure-immutable */ (end) => {
    const linked = taskByUid(schedule, end.uid)
    const badge = badgeOf(end.dependency, language)
    const lag = lagWordOf(projectOf(schedule), end.dependency, language, inTime)
    return {
      key: { holder: 'task', uid: task.uid, column: DEPENDENCIES_KEY_COLUMN },
      kind: 'taskReference',
      text: linked === null ? String(end.uid) : linkedNameOf(linked),
      choices: null,
      min: null,
      max: null,
      widthInFontSizes: NO_ROOM_FLOOR,
      link: { taskUid: end.uid, canUnlink: false },
      ...(badge === null ? {} : { badge }),
      ...(lag === '' ? {} : { lag }),
    }
  })
}

// Why: the elapsed units are fixed by their name; the working ones follow the Project columns (FR-009).
export const MINUTES_PER_HOUR = 60
export const MINUTES_PER_ELAPSED_DAY = 24 * MINUTES_PER_HOUR
const MINUTES_PER_ELAPSED_WEEK = 7 * MINUTES_PER_ELAPSED_DAY

// Why: the codes and symbols are mspdi_pj12.xsd:2203's; a null length is one FR-009 cannot settle (percent, elapsed month); such a lag is shown in minutes.
export const LAG_FORMAT_UNITS: ReadonlyMap<number, { readonly symbol: string; readonly length: LagUnitLength }> = new Map([
  [3, { symbol: 'm', length: 1 }],
  [4, { symbol: 'em', length: 1 }],
  [5, { symbol: 'h', length: MINUTES_PER_HOUR }],
  [6, { symbol: 'eh', length: MINUTES_PER_HOUR }],
  [7, { symbol: 'd', length: 'workingDay' }],
  [8, { symbol: 'ed', length: MINUTES_PER_ELAPSED_DAY }],
  [9, { symbol: 'w', length: 'workingWeek' }],
  [10, { symbol: 'ew', length: MINUTES_PER_ELAPSED_WEEK }],
  [11, { symbol: 'mo', length: 'workingMonth' }],
  [12, { symbol: 'emo', length: null }],
  [19, { symbol: '%', length: null }],
  [20, { symbol: 'e%', length: null }],
])

// <generated -- do not edit by hand>
// From docs/spec/_source/document-commands.json (table T-108, Lag.displayUnit).
// Spec: T-108, TX-10
const LENGTH_LETTERS = ['day', 'hour', 'minute'] as const
// </generated>

// Why: the generated values name the unit as a word (CR-851); TX-10 spells it with these letters, as name-label.ts does.
const LETTER_OF_UNIT: Readonly<Record<(typeof LENGTH_LETTERS)[number], string>> = { day: 'd', hour: 'h', minute: 'm' }

// Why: the formats whose symbol is a letter TX-10 spells a length with (7 d, 5 h, 3 m), read off the one table of codes.
export const TYPED_LAG_FORMATS: readonly number[] = [...LAG_FORMAT_UNITS]
  .filter(([, unit]) => LENGTH_LETTERS.some((one) => LETTER_OF_UNIT[one] === unit.symbol))
  .map(([format]) => format)

/** @purity pure */
function subjectOf(selection: Selection): ItemRef | null {
  const [only] = selection.items
  if (selection.items.length === 1 && only !== undefined) return only
  return lastPicked(selection)
}

// Spec: IMPS-19, IMPS-10
/** @purity pure */
function fieldsOfItem(
  schedule: ScheduleData,
  subject: ItemRef,
  halfWidthCharWidthOfFont: number,
  language: DisplayLanguage,
  inTime: ReadInstantOnSide | null,
): readonly PropertyField[] | null {
  switch (subject.kind) {
    case 'task': {
      const task = taskByUid(schedule, subject.uid)
      return task === null ? null : taskFields(schedule, task, halfWidthCharWidthOfFont, language, inTime)
    }
    case 'dependency': {
      const successor = taskByUid(schedule, subject.successorUid)
      const dependency = successor?.predecessorLinks?.[subject.ordinal]
      if (successor === null || dependency === undefined) return null
      return dependencyFields(schedule, dependency, successor.uid, subject.ordinal, halfWidthCharWidthOfFont, language, inTime)
    }
    case 'commentBox':
      return fieldsOfFound((schedule.commentBoxes ?? []).find(withId(subject.id)), commentBoxRows, halfWidthCharWidthOfFont, language)
    case 'highlightBox': {
      const box = (schedule.highlightBoxes ?? []).find(withId(subject.id))
      return fieldsOfFound(box, highlightBoxRows, halfWidthCharWidthOfFont, language)
    }
    case 'statusLine':
    case 'parentTaskLink':
      return []
  }
}

/** @purity pure */
function withId(id: string): (one: { readonly id: string }) => boolean {
  return (one) => one.id === id
}

/** @purity pure */
function fieldsOfFound<Held extends object>(
  found: Held | undefined,
  rowsOf: (held: Held) => ObjectRows<Held>,
  halfWidthCharWidthOfFont: number,
  language: DisplayLanguage,
): readonly PropertyField[] | null {
  return found === undefined ? null : objectFields(rowsOf(found), halfWidthCharWidthOfFont, language)
}

/** @purity pure */
function commentBoxRows(box: CommentBox): ObjectRows<CommentBox> {
  const keyOf = (column: string): PropertyFieldKey => ({ holder: 'commentBox', id: box.id, column })
  return { items: COMMENT_BOX_ITEMS, held: box, keyOf, entity: 'CommentBox' }
}

/** @purity pure */
function highlightBoxRows(box: HighlightBox): ObjectRows<HighlightBox> {
  const keyOf = (column: string): PropertyFieldKey => ({ holder: 'highlightBox', id: box.id, column })
  return { items: HIGHLIGHT_BOX_ITEMS, held: box, keyOf, entity: 'HighlightBox' }
}

type CommentBox = NonNullable<ScheduleData['commentBoxes']>[number]
type HighlightBox = NonNullable<ScheduleData['highlightBoxes']>[number]

interface ItemRows {
  readonly row: string
  readonly columns: readonly string[]
}

interface ObjectRows<Held extends object> {
  readonly items: readonly { readonly row: string; readonly columns: readonly string[] }[]
  readonly held: Held
  readonly keyOf: (column: string) => PropertyFieldKey
  readonly entity: PanelEntity
  readonly rowOf?: (item: ItemRows) => string
}

// Spec: T-016, MK-13, FR-019, IMPS-1, IMPS-14, IMPS-8
/** @purity pure */
function objectFields<Held extends object>(
  rows: ObjectRows<Held>,
  halfWidthCharWidthOfFont: number,
  language: DisplayLanguage,
): readonly PropertyField[] {
  const { items, held, keyOf, entity } = rows
  return items.map(/** @purity semi-pure-immutable */ (item) => {
    const [first] = item.columns
    if (first !== undefined && first === COMMAND_COLUMN) return commandField(item.row, keyOf(first), entity, halfWidthCharWidthOfFont, language)
    return {
      row: rows.rowOf?.(item) ?? item.row,
      name: itemName(item.row, language),
      text: item.columns.map((column) => textOfValue(shownValueOf(entity, column, panelValueOf(entity, column, held)))).join(PART_SEPARATOR),
      isEditable: !READ_ONLY_ROWS.includes(item.row),
      controls: READ_ONLY_ROWS.includes(item.row)
        ? []
        : item.columns.map((column) =>
          controlOf(keyOf(column), entity, column, textOfValue(shownValueOf(entity, column, panelValueOf(entity, column, held))), halfWidthCharWidthOfFont)),
    }
  })
}

// Why: a command row edits no column; its one column is the box's key, and pressing its word commits that key,
// which the translator reads as the row's command (the box to the front, FR-019).
const COMMAND_COLUMN = 'id'

// Why: never the empty text, so a press is never read as leaving the field as it was.
const COMMAND_PRESS_TEXT = 'bringToFront'

/** @purity pure */
function commandField(
  row: string,
  key: PropertyFieldKey,
  entity: PanelEntity,
  halfWidthCharWidthOfFont: number,
  language: DisplayLanguage,
): PropertyField {
  const word = itemName(row, language)
  const control = controlOf(key, entity, COMMAND_COLUMN, COMMAND_PRESS_TEXT, halfWidthCharWidthOfFont)
  return { row, name: '', text: '', isEditable: true, controls: [{ ...control, press: word, widthInFontSizes: widthOf(word, null, halfWidthCharWidthOfFont) }] }
}

type TaskGroup = NonNullable<ScheduleData['taskGroups']>[number]

const TASK_GROUP_NAME_COLUMN = 'name'
const TASK_GROUP_NAME_FIELD_TASK_GROUP = 'AT-53'

// Spec: IR-1, FR-085, FR-042
/** @purity pure */
function declaredRowOf(item: ItemRows): string {
  const [first] = item.columns
  return first === TASK_GROUP_NAME_COLUMN ? TASK_GROUP_NAME_FIELD_TASK_GROUP : item.row
}

const TASK_GROUP_MIN_HEIGHT_WORDS = new Map(displayWords.rowMinHeightField.map((entry) => [entry.part, entry.text]))

const MIN_HEIGHT_COLUMN = 'minHeightPx'

export const READOUT_PX_SLOT = '{px}'

/** @purity pure */
function taskGroupMinHeightWord(part: string, language: DisplayLanguage): string {
  return TASK_GROUP_MIN_HEIGHT_WORDS.get(part)?.[language] ?? NO_ENTRY_WORDS
}

// Spec: MH-3, MH-6
/** @purity pure */
function minHeightReadoutOf(taskGroupId: string, placedTaskGroups: readonly TaskGroupPlacement[], language: DisplayLanguage): string {
  const placed = placedTaskGroups.find((taskGroup) => taskGroup.taskGroupId === taskGroupId)
  if (placed === undefined) return taskGroupMinHeightWord('currentlyHidden', language)
  return taskGroupMinHeightWord('currentValue', language).replace(READOUT_PX_SLOT, String(Math.round(placed.height)))
}

// Spec: T-338, MH-1, MH-2, MH-3, FR-006, IMPS-17, IMPS-18, IMPS-175, IMPS-191
// Why: the readout row's own text stays empty: the panel key leaves out readout alone (MH-4), so a zoom step rebuilds nothing.
/** @purity pure */
function minHeightFields(
  field: PropertyField,
  taskGroupId: string,
  placedTaskGroups: readonly TaskGroupPlacement[],
  language: DisplayLanguage,
): readonly PropertyField[] {
  const value = field.controls.find((control) => control.key.column === MIN_HEIGHT_COLUMN)
  if (value === undefined) return [field]
  const isSet = value.text !== ''
  const check: PropertyControl = { ...value, kind: 'boolean', text: String(isSet), choices: null, min: null, max: null, widthInFontSizes: NO_ROOM_FLOOR }
  const hint = taskGroupMinHeightWord('basisHint', language)
  return [
    { row: MIN_HEIGHT_CHECK_TASK_GROUP, name: taskGroupMinHeightWord('enable', language), text: String(isSet), isEditable: field.isEditable, controls: [check] },
    { ...field, unit: taskGroupMinHeightWord('unit', language), controls: [{ ...value, hint, ...(isSet ? {} : { isDisabled: true as const }) }] },
    { row: MIN_HEIGHT_READOUT_TASK_GROUP, name: taskGroupMinHeightWord('currentName', language), text: '', isEditable: false, controls: [], readout: minHeightReadoutOf(taskGroupId, placedTaskGroups, language) },
  ]
}

const MIN_HEIGHT_CHECK_TASK_GROUP = 'MH-2'

const MIN_HEIGHT_READOUT_TASK_GROUP = 'MH-3'

// Spec: IMPS-176
// Why: the name field shows the name the panel shows (FR-058), so a derived name is not an empty field (DFC-3320).
/** @purity pure */
function groupFields(
  schedule: ScheduleData,
  group: TaskGroup,
  halfWidthCharWidthOfFont: number,
  language: DisplayLanguage,
  placedTaskGroups: readonly TaskGroupPlacement[],
): readonly PropertyField[] {
  const keyOf = (column: string): PropertyFieldKey => ({
    holder: 'taskGroup',
    taskGroupId: group.id,
    column,
  })
  const held = { ...group, name: taskGroupNameOf(schedule, group.id) }
  const rows = { items: GROUP_ITEMS, held, keyOf, entity: 'TaskGroup', rowOf: declaredRowOf } as const
  return objectFields(rows, halfWidthCharWidthOfFont, language).flatMap((field) =>
    minHeightFields(field, group.id, placedTaskGroups, language),
  )
}

/** @purity pure */
function onlyTaskGroupId(taskGroupIds: readonly string[]): string | null {
  const [only] = taskGroupIds
  if (taskGroupIds.length === 1 && only !== undefined) return only
  return null
}

// Spec: IMPS-24, IMPS-25
// Why: one subject's fields only (FR-006 MUST NOT): a picked item's, else the one picked task group's.
/** @purity pure */
function fieldsOfSubject(
  schedule: ScheduleData,
  subject: PropertiesSubject,
  halfWidthCharWidthOfFont: number,
  language: DisplayLanguage,
  placedTaskGroups: readonly TaskGroupPlacement[],
  inTime: ReadInstantOnSide | null,
): readonly PropertyField[] | null {
  const item = subjectOf(subject.selection)
  if (item !== null) return fieldsOfItem(schedule, item, halfWidthCharWidthOfFont, language, inTime)

  const taskGroupId = onlyTaskGroupId(subject.taskGroupIds)
  if (taskGroupId === null) return []

  const group = (schedule.taskGroups ?? []).find((held) => held.id === taskGroupId)
  if (group === undefined) return null
  return groupFields(schedule, group, halfWidthCharWidthOfFont, language, placedTaskGroups)
}

// Trap: repeats the private reach() walk of clampedSettings; change both together.
/** @purity pure */
export function valueAt(settings: DocumentSettings, key: string): unknown {
  return key
    .split(KEY_PATH_SEPARATOR)
    .reduce<unknown>(
      (held, step) =>
        held !== null && typeof held === 'object' ? (held as Record<string, unknown>)[step] : undefined,
      settings,
    )
}

// Why: the settings face's controls take no choices and no bounds (a bound lives once, in its command).
/** @purity pure */
export function settingsControl(
  key: PropertyFieldKey,
  kind: PropertyControl['kind'],
  text: string,
  widthInFontSizes: number,
): PropertyControl {
  return { key, kind, text, choices: null, min: null, max: null, widthInFontSizes }
}

/** @purity pure */
export function readoutLines(lines: readonly string[]): string {
  return lines.filter((line) => line !== '').join(READOUT_LINE_BREAK)
}

export const DISABLED_ENTRY = { isDisabled: true } as const

// Spec: IC-17, T-104, FR-072, T-369, FO-18, IMPS-2009, FO-1, FO-12, IMPS-530, IMPS-719, IMPS-1237, IMPS-1240, IMPS-1797, IMPS-750, IMPS-100, IMPS-101, IMPS-104, IMPS-106, IMPS-572
/** @purity pure */
function settingsFields(
  settings: DocumentSettings,
  schedule: ScheduleData,
  screen: ScreenSession['screen'],
  language: DisplayLanguage,
  readings: ScreenViewReadings,
): readonly PropertyField[] {
  const dark = screen.themePreference === 'dark'
  const readOnly = readOnlySettingsFields(settings, schedule, language)
  const inTime = shownInTimeOf(schedule, settings)
  return [
    ...documentInfoFields(schedule.project, language, inTime),
    themeHueField(themeHueOf(settings), dark, settings.isThemeMonochrome === true, language),
    steppedSettingField(settings, 'displayScale', language),
    steppedSettingField(settings, 'fontSizeStep', language),
    checkField(settings, 'isTaskGroupPanelWidthFixed', language),
    taskGroupPanelWidthField(settings, language),
    drawnWidthField(readings, language),
    statusDateField(schedule.project?.statusDate, language, inTime),
    checkField(settings, 'isFitSpanFixed', language),
    fitSpanField(settings, language),
    shownSpanField(settings, readings, language),
    parentTaskProgressToleranceField(parentTaskProgressToleranceOf(settings), language),
    checkField(settings, 'isTimeOfDayVisible', language),
    baseTimeZoneField(schedule, settings, screen, language),
    ...displayTimeZonesFields(settings, language),
    wholeScheduleShiftField(schedule, screen, language),
    timeShiftField(screen, language),
    ...readOnly,
  ]
}

type PanelSubject = Extract<ScreenSession['screen']['currentPropertiesPanelContentState'], { kind: 'selectionDisplayed' }>['subject']

// Spec: IMPS-81, IMPS-95, IMPS-25
// Why: a held subject naming task groups alone was a task group pick (FR-072), so the items still selected stay off the panel.
/** @purity pure */
function panelSubjectOf(held: PanelSubject, selection: Selection, selectedTaskGroupIds: readonly string[]): PanelSubject {
  if (selection.items.length === 0 && selectedTaskGroupIds.length === 0) return held
  const isTaskGroupPick = held.selection.items.length === 0 && held.taskGroupIds.length > 0
  return { selection: isTaskGroupPick ? held.selection : selection, taskGroupIds: selectedTaskGroupIds }
}

export type PanelFace = 'documentSettings' | 'task' | 'taskGroup' | 'commentBox' | 'highlightBox' | 'dependency'

const FACE_OF_ITEM: Readonly<Record<Selection['items'][number]['kind'], PanelFace | null>> = {
  task: 'task',
  dependency: 'dependency',
  highlightBox: 'highlightBox',
  commentBox: 'commentBox',
  statusLine: null,
  parentTaskLink: null,
}

// Spec: FR-052, IMPS-1789, IMPS-2021, IMPS-25
// Why: the kind of the one object whose fields the panel draws, picked as fieldsOfSubject picks it; null while it draws none.
/** @purity pure */
export function panelFaceOf(
  content: ScreenSession['screen']['currentPropertiesPanelContentState'],
  selection: Selection,
  selectedTaskGroupIds: readonly string[],
): PanelFace | null {
  if (content.kind === 'hidden') return null
  if (content.kind === 'documentSettingsDisplayed') return 'documentSettings'
  const subject = panelSubjectOf(content.subject, selection, selectedTaskGroupIds)
  const item = subjectOf(subject.selection)
  if (item !== null) return FACE_OF_ITEM[item.kind]
  return onlyTaskGroupId(subject.taskGroupIds) === null ? null : 'taskGroup'
}

// Spec: FR-072, U-25, T-280
/** @purity pure */
export function propertiesPanelFromSelection(
  schedule: ScheduleData,
  settings: DocumentSettings,
  selection: Selection,
  session: ScreenSession,
  readings: ScreenViewReadings,
): PropertiesPanel | null {
  const content = session.screen.currentPropertiesPanelContentState
  if (content.kind === 'hidden') return null
  const language = displayLanguageOf(session)

  const dark = session.screen.themePreference === 'dark'
  if (content.kind === 'documentSettingsDisplayed') {
    return {
      showing: 'documentSettings',
      isSubjectGone: false,
      fields: withTextLimits(settingsFields(settings, schedule, session.screen, language, readings)),
      commands: panelCommands(language),
      headEntry: commandItemOf(GRS_RESET_ENTRY, language),
      documentInfoGroup: documentInfoGroupOf(language),
      readOnlyHeading: readOnlyWord('heading', language),
    }
  }

  const isNothingPicked = selection.items.length === 0 && readings.selectedTaskGroupIds.length === 0
  const subject = panelSubjectOf(content.subject, selection, readings.selectedTaskGroupIds)
  // Why: readings with no layout place no task group, so the task group reads as not drawn (MH-6), never as 0 px.
  const placedTaskGroups = readings.placedTaskGroups ?? []
  const inTime = shownInTimeOf(schedule, settings)
  const described = fieldsOfSubject(schedule, subject, SETTINGS_CONSTANTS.halfWidthCharWidthOfFont, language, placedTaskGroups, inTime)
  const look = {
    hue: themeHueDegreesOf(settings),
    isDarkTheme: dark,
    isMonochrome: settings.isThemeMonochrome === true,
    language,
  }
  const fields = described === null ? null : withFieldWords(withColorFields(described, look), language, settings.isTimeOfDayVisible === true)

  const isSubjectGone = isNothingPicked || fields === null

  return {
    showing: 'selection',
    isSubjectGone,
    fields: withTextLimits(fields ?? []),
    commands: panelCommands(language),
  }
}

// <generated -- do not edit by hand>
// Single source of truth:
//   docs/spec/_source/settings.json (tables T-206 and T-217)
//   docs/spec/_source/property-items.json (table T-016)
// Rebuild: npm run gen   ||   npm run gen:check fails on drift.
// Spec: T-206
const NOT_STORED_PROPERTY_CONTROL_SIZES: {
  readonly 'S-199': number
  readonly 'S-589': number
  readonly 'S-590': number
} = {
  'S-199': 2.19,
  'S-589': 9.5,
  'S-590': 12.5,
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

// Spec: T-016, FR-006
type AppliesTo = 'Task' | 'TaskGroup' | 'CommentBox' | 'HighlightBox' | 'PredecessorLink'

// Spec: T-016, FR-006
type TaskPropertyItemRow =
  | 'PR-1'
  | 'PR-34'
  | 'PR-16'
  | 'PR-3'
  | 'PR-47'
  | 'PR-35'
  | 'PR-4'
  | 'PR-6'
  | 'PR-36'
  | 'PR-5'
  | 'PR-9'
  | 'PR-7'
  | 'PR-8'
  | 'PR-10'
  | 'PR-17'
  | 'PR-14'
  | 'PR-57'
  | 'PR-15'
  | 'PR-37'
  | 'PR-38'
  | 'PR-2'
  | 'PR-58'
  | 'PR-51'
  | 'PR-52'
  | 'PR-40'
  | 'PR-39'
  | 'PR-12'
// </generated>
