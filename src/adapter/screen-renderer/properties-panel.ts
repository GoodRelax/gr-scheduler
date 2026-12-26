// File: ScreenRenderer: the Properties Panel's content for one frame.
// @unit      UF-64   (docs/spec/05-07-design.md, table T-075)
// @component ScreenRenderer, layer Adapter (table T-062)
// @purity    pure

import {
  DISPLAY_SCALE_STEPS,
  SETTINGS_CONSTANTS,
  type DocumentSettings,
  type TableWindows,
} from '../../entity/document-model/document-settings/document-settings'
import {
  COLUMN_SHAPES,
  DATE_COLUMNS,
  type ColumnShape,
  actualInstantsOf,
  actualLastDay,
  actualLengthOf,
  actualMinutesOf,
  dayOf,
  DaySpanTooWide,
  earliestPlanStartDayOf,
  isSearchWordFound,
  isTaskGroupColor,
  lagWorkingDaysOf,
  minutesPerWorkingDayOf,
  NoWorkingDayReached,
  shownInstantReader,
  sideOfTaskColumn,
  startSideOf,
  TENTHS_OF_A_MINUTE,
  taskByUid,
  taskGroupNameOf,
  textOfDay,
  textOfInstant,
  parentTaskResolutionsOf,
  TIME_ZONE_ROWS,
  standardTimeZoneKeyOf,
  timeZoneKeyOf,
  utcOffsetOfKey,
  viewRegionOf,
  workingCalendarOf,
  workingDayShiftOf,
  type CalendarDay,
  type DateTimeSide,
  type Color,
  type InstantOnSide,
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
import {
  clockTextOf,
  labelWidth,
  MORE_ASSIGNEES_MARK,
  lengthTextOf,
  planDateText,
  type TaskGroupPlacement,
} from '../../entity/layout-engine/schedule-layout/schedule-layout'
import type {
  PropertiesSubject,
  ScreenSession,
} from '../../use-case/advance-screen-session/advance-screen-session'
import { colorOf, colorTextOf, inkOn, swatchOf, THEME_HUE_ROSTER as themeHueRoster, themeHueDegreesOf } from '../svg-renderer/svg-renderer'
import type {
  AssigneeCandidate,
  AssigneeCombo,
  ColorEntrance,
  CommandItem,
  DisplayLanguage,
  IconId,
  PropertiesPanel,
  PropertyControl,
  PropertyControlKind,
  PropertyField,
  PropertyFieldGroup,
  PropertyBadge,
  PropertyFieldKey,
  PropertyLink,
  ScreenViewReadings,
} from './screen-renderer'
import { ASSIGNEE_LIST_SEPARATOR, DISPLAY_TIME_ZONE_SLOT_SEPARATOR, FIT_SPAN_COPY_TEXT, displayLanguageOf, settingDefaultOf } from './screen-renderer'
import { storedColumnOf } from './search-table-filters'
import { dateText } from './table-window'
import dependencyKinds from './dependency-kinds.json'
import { iconHint, iconLabel } from './tooltips'
import {
  shiftAmountText,
  timeZoneAbbreviationOf,
  timeZoneFieldWord,
  timeZoneLinesOf,
  wholeScheduleShiftFieldWord,
} from './notices'
import displayWords from './display-words.json'
import iconRoster from './icon-roster.json'
import propertyItems from './property-items.json'

const PART_SEPARATOR = ' / '

const KEY_PATH_SEPARATOR = '.'

const DAY_TIME_SEPARATOR = 'T'

const PROPERTIES_PANEL = 'Properties Panel'

const ITEM_WORDS_BY_ROW = new Map(displayWords.properties.map((item) => [item.specTableRowId, item]))

const DEPENDENCY_KINDS = dependencyKinds.dependencyKinds

/** @purity pure */
function dependencyKindOf(dependency: PredecessorLink): (typeof DEPENDENCY_KINDS)[number] | undefined {
  return DEPENDENCY_KINDS.find((one) => one.linkType === dependency.type)
}

const SETTINGS_WORDS_BY_KEY = new Map(
  displayWords.settings.flatMap((entry) =>
    entry.keys.map((key) => [key, entry] as const),
  ),
)

const NO_ENTRY_WORDS = ''

// Spec: IMPS-12, IMPS-15, IMPS-16, PR-1, IMPS-1184
// Why: a milestone's name row reads the row's own milestone word, any other row its label.
/** @purity pure */
function itemName(row: string, language: DisplayLanguage, isMilestone = false): string {
  const words = ITEM_WORDS_BY_ROW.get(row)
  const said = isMilestone && words !== undefined && 'milestoneLabel' in words ? words.milestoneLabel : words?.label
  const word = said?.[language]
  if (word === undefined) return NO_ENTRY_WORDS
  return word === '' ? NO_ENTRY_WORDS : word
}

/** @purity pure */
function settingsWordOf(key: string): (typeof displayWords.settings)[number] | undefined {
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

type NamedField = Pick<PropertyField, 'name' | 'nameBreakSegments'>

// Spec: IMPS-36
/** @purity pure */
function breakSegmentsOf(entry: object | undefined, language: DisplayLanguage): readonly string[] | undefined {
  if (entry === undefined || !('labelBreakSegments' in entry)) return undefined
  return (entry.labelBreakSegments as Partial<Record<DisplayLanguage, readonly string[]>>)[language]
}

/** @purity pure */
function namedField(name: string, segments: readonly string[] | undefined): NamedField {
  return segments === undefined ? { name } : { name, nameBreakSegments: segments }
}

/** @purity pure */
function settingsNamed(key: string, language: DisplayLanguage): NamedField {
  return namedField(settingsName(key, language), breakSegmentsOf(settingsWordOf(key), language))
}

/** @purity pure */
function partNamed(entries: readonly { readonly part: string }[], part: string, language: DisplayLanguage): NamedField {
  const entry = entries.find((one) => one.part === part) as { readonly text?: { readonly ja: string; readonly en: string } } | undefined
  return namedField(entry?.text?.[language] ?? NO_ENTRY_WORDS, breakSegmentsOf(entry, language))
}

const ASCENDING_ENTRY: IconId = 'IC-123'
const DESCENDING_ENTRY: IconId = 'IC-124'
const CHECK_ALL_ENTRY: IconId = 'IC-125'
const UNCHECK_ALL_ENTRY: IconId = 'IC-126'
const GRS_RESET_ENTRY: IconId = 'IC-139'
const TIME_SHIFT_ENTRY: IconId = 'IC-162'
// Why: these sit inside a field of the panel, not on its way-out line beside IC-52.
const IN_FIELD_ENTRIES: readonly IconId[] = [
  ASCENDING_ENTRY, DESCENDING_ENTRY, CHECK_ALL_ENTRY, UNCHECK_ALL_ENTRY, GRS_RESET_ENTRY, TIME_SHIFT_ENTRY,
]

/** @purity pure */
function commandItemOf(icon: IconId, language: DisplayLanguage): CommandItem {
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
type PropertyItem = {
  readonly row: string
  readonly appliesTo: AppliesTo
  readonly shownFor: string | null
  readonly hasOneInput: boolean
} & (
  | { readonly heldBy: 'task'; readonly columns: readonly string[] }
  | { readonly heldBy: 'taskVisual'; readonly columns: readonly string[] }
  | { readonly heldBy: 'assignment'; readonly columns: readonly ['assignee'] }
  | { readonly heldBy: 'derived'; readonly columns: readonly string[] }
  | { readonly heldBy: 'taskGroup'; readonly columns: readonly string[] }
  | { readonly heldBy: 'commentBox'; readonly columns: readonly string[] }
  | { readonly heldBy: 'highlightBox'; readonly columns: readonly string[] }
  | { readonly heldBy: 'dependency'; readonly columns: readonly string[] }
)

type TaskPropertyItem = Extract<PropertyItem, { heldBy: 'task' | 'taskVisual' | 'assignment' | 'derived' }>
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
  'PR-12': 'taskVisual',
  'PR-14': 'task',
  'PR-15': 'task',
  'PR-16': 'assignment',
  'PR-17': 'taskVisual',
  'PR-34': 'task',
  'PR-35': 'task',
  'PR-36': 'task',
  'PR-37': 'derived',
  'PR-38': 'derived',
  'PR-39': 'taskVisual',
  'PR-40': 'taskVisual',
  'PR-47': 'task',
  'PR-51': 'task',
  'PR-52': 'task',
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

const TASK_ITEMS: readonly TaskPropertyItem[] = PROPERTY_ITEMS.filter(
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

const DEPENDENCY_ITEMS: readonly DependencyPropertyItem[] = PROPERTY_ITEMS.filter(
  (item): item is DependencyPropertyItem => item.appliesTo === APPLIES_TO_DEPENDENCY,
)

// Spec: IMPS-21, IMPS-22, IMPS-23, AT-30
// Why: by Task.milestone, never by the shape column.
/** @purity pure */
function isShownFor(item: PropertyItem, task: Task): boolean {
  if (item.shownFor === null || item.shownFor === 'both') return true
  return item.shownFor === (task.milestone === true ? 'milestone' : 'task')
}

const PROPERTY_FIELD_WORDS = new Map(displayWords.propertyField.map((entry) => [entry.part, entry.text]))

const NAME_SLOT = '{name}'
const UID_SLOT = '{uid}'
const LINE_BREAK = '\n'

// Spec: IMPS-369
// Why: replaced by a function, so a $ in a task's name is not read as a replacement pattern.
/** @purity pure */
function nameWithUid(name: string, uid: number, language: DisplayLanguage): string {
  return (PROPERTY_FIELD_WORDS.get('dependencyEnd')?.[language] ?? '')
    .replace(NAME_SLOT, () => name)
    .replace(UID_SLOT, () => String(uid))
}

/** @purity pure */
function dependencyEndText(schedule: ScheduleData, uid: number, language: DisplayLanguage): string {
  return nameWithUid(taskByUid(schedule, uid)?.name ?? '', uid, language)
}

/** @purity pure */
function linkedEndsText(schedule: ScheduleData, task: Task, column: string, language: DisplayLanguage): string {
  const uids =
    column === 'predecessors'
      ? (task.predecessorLinks ?? []).map((link) => link.predecessorUid)
      : (schedule.tasks ?? []).flatMap((one) =>
          (one.predecessorLinks ?? []).filter((link) => link.predecessorUid === task.uid).map(() => one.uid),
        )
  return [...uids]
    .sort((a, b) => a - b)
    .map((uid) => dependencyEndText(schedule, uid, language))
    .join(LINE_BREAK)
}

const READ_ONLY_ROWS: readonly string[] = propertyItems.items
  .filter((item) => item.isReadOnly)
  .map((item) => item.specTableRowId)

const NO_PROJECT: Project = {}

/** @purity pure */
function projectOf(schedule: ScheduleData): Project {
  return schedule.project ?? NO_PROJECT
}

/** @purity pure */
function textOfValue(value: unknown): string {
  if (value === null || value === undefined) return ''
  if (typeof value === 'string') return value
  if (typeof value === 'number' || typeof value === 'boolean') return String(value)
  if (Array.isArray(value)) return value.map(textOfValue).join(PART_SEPARATOR)

  return ''
}

// Spec: FR-054, EX-7
/** @purity pure */
function textOfDateColumn(stored: unknown): string {
  const day = typeof stored === 'string' ? dayOf(stored) : null
  if (day === null) return ''
  return textOfDay(day).split(DAY_TIME_SEPARATOR)[0] ?? ''
}

// Spec: TX-3, FR-158, FR-054, FR-156
// Why: the host's `yyyy-mm-ddThh:mm` entry (the minute is the stored unit), read on its side in the view base (field-commit reads it back).
/** @purity pure */
function textOfDateTimeColumn(stored: unknown, side: DateTimeSide, inTime: InstantOnSide): string {
  const instant = typeof stored === 'string' ? inTime(stored, side) : null
  return instant === null ? '' : textOfInstant(instant).slice(0, DATE_TIME_ENTRY_LENGTH)
}

const DATE_TIME_ENTRY_LENGTH = 16

// Trap: assumes TaskVisual has no date column; textOfItem would write a new one raw.
/** @purity pure */
function textOfTaskColumn(schedule: ScheduleData, task: Task, column: string, inTime: InstantOnSide | null): string {
  if (column === ACTUAL_LENGTH_ITEM) return textOfActualLength(schedule, task, inTime)
  const dateColumn = DATE_COLUMNS.Task.find((one) => one === column)
  if (dateColumn === undefined) return textOfValue(panelValueOf('Task', column, task))
  const stored = task[dateColumn]
  return inTime !== null ? textOfDateTimeColumn(stored, sideOfTaskColumn(task, dateColumn), inTime) : textOfDateColumn(stored)
}

// Why: the name of PR-5's row, not a Task column; the length is counted from the dates (FR-011).
const ACTUAL_LENGTH_ITEM = 'actualDuration'

// Spec: PR-5
/** @purity pure */
function textOfActualLength(schedule: ScheduleData, task: Task, inTime: InstantOnSide | null): string {
  if (inTime !== null) return actualLengthTextInTime(schedule, task)
  const start = dayOf(task.actualStart)
  const lastDay = actualLastDay(task)
  if (start === null || lastDay === null) return textOfValue(null)
  return textOfValue(actualLengthOf(workingCalendarOf(schedule), start, lastDay))
}

// Spec: PR-5, TX-3, TX-10, FR-011
// Why: with time of day the length is the working minutes from actualStart to the actual's end, spelled by TX-10.
/** @purity pure */
function actualLengthTextInTime(schedule: ScheduleData, task: Task): string {
  const within = workingCalendarOf(schedule)
  const ends = actualInstantsOf(within, task)
  if (ends === null) return textOfValue(null)
  return lengthTextOf(actualMinutesOf(within, ends[0], ends[1]), minutesPerWorkingDayOf(projectOf(schedule)))
}

interface Assignee {
  readonly name: string
  readonly uid: number
}

// Spec: AS-8, FR-059
// Why: code-unit order, not a locale collation: no row fixes one, and a locale orders one document differently per machine.
/** @purity pure */
function compareAssignees(a: Assignee, b: Assignee): number {
  if (a.name === b.name) return a.uid - b.uid
  return a.name < b.name ? -1 : 1
}

// Spec: AS-6, AS-13
// Why: no FR-059 work-resource filter: this surface edits assignments, and a hidden resource could not be removed.
// In document order: the first is the primary (AS-13).
/** @purity pure */
function assigneesOf(schedule: ScheduleData, taskUid: number): readonly Assignee[] {
  const assignees: Assignee[] = []

  const resources = schedule.resources ?? []
  for (const assignment of schedule.assignments ?? []) {
    if (assignment.taskUid !== taskUid || assignment.resourceUid === undefined) continue
    const resource = resources.find((held) => held.uid === assignment.resourceUid)
    if (resource?.name === undefined) continue
    assignees.push({ name: resource.name, uid: resource.uid })
  }
  return assignees
}

/** @purity pure */
function assigneeText(schedule: ScheduleData, taskUid: number): string {
  return assigneesOf(schedule, taskUid)
    .map((assignee) => assignee.name)
    .join(PART_SEPARATOR)
}

// Spec: AS-5, AS-9
/** @purity pure */
function assigneeChoices(schedule: ScheduleData): readonly Assignee[] {
  const people: Assignee[] = []
  for (const resource of schedule.resources ?? []) {
    if (resource.name === undefined) continue
    people.push({ name: resource.name, uid: resource.uid })
  }
  people.sort(compareAssignees)
  return people
}

const MULTILINE_COLUMNS: readonly string[] = ['notes', 'text']

type ShapedEntity = keyof typeof COLUMN_SHAPES

// Why: TaskVisual is the panel's holder only; beta keeps it as task.grs.style.
type PanelEntity = AppliesTo | 'TaskVisual'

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
  TaskVisual: {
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

const TASK_VISUAL_SHAPE: ShapedEntity = 'TaskStyle'

// Why: every other holder is read by the shape of its own name.
/** @purity pure */
function ownShapeOf(entity: PanelEntity): ShapedEntity {
  return entity === 'TaskVisual' ? TASK_VISUAL_SHAPE : entity
}

/** @purity pure */
function betaPlaceOf(entity: PanelEntity, column: string): BetaPlace {
  const place = BETA_PLACES[entity]?.[column] ?? placeAt(ownShapeOf(entity), column)
  return { ...place, path: column.split(PATH_STEP) }
}

// Temporary: CR-851 behaviour: CV-3, a custom color is spelled by its light side. Until: the color worker
// settles the dark side's entrance.
const TRANSPARENT = 'transparent'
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
function panelValueOf(entity: PanelEntity, column: string, held: object): unknown {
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
function controlOf(
  key: PropertyFieldKey,
  entity: PanelEntity,
  column: string,
  text: string,
  labelCoef: number,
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
    widthInFontSizes: kind === 'date' ? dateEntryWidthOf(false) : widthOf(text, choices, labelCoef),
  }
}

const PARENT_COLUMN = 'parentTaskUid'

const COUNT_SLOT = '{n}'

const PARENT_WORD_PARTS = { derived: 'derivedParent', undecided: 'undecidedParent', none: 'noParent' } as const

interface ParentShown {
  readonly text: string
  readonly link: PropertyLink | null
}

// Spec: PTL-15, SQ-1
// Why: an empty name would draw a link with nothing to press, so the uid stands in for it.
/** @purity pure */
function linkedNameOf(task: Task): string {
  return task.name === undefined || task.name === '' ? String(task.uid) : task.name
}

// Spec: PTL-15, VS-2, IP-1, IP-2, IP-5, VO-4
// Why: the stated value is read first, so a stated milestone parent still shows (PTL-15 1) though IP-2 reads past it.
/** @purity pure */
function parentShownOf(schedule: ScheduleData, task: Task, language: DisplayLanguage): ParentShown {
  const stated = task.parentTaskUid === undefined ? null : taskByUid(schedule, task.parentTaskUid)
  if (stated !== null) return { text: linkedNameOf(stated), link: { taskUid: stated.uid, canUnlink: true } }
  const resolution = parentTaskResolutionsOf({ scheduleData: schedule }, task.uid).get(task.uid)
  const word = (part: string): string | null => PROPERTY_FIELD_WORDS.get(part)?.[language] ?? null
  const derived = resolution?.kind === 'derived' ? taskByUid(schedule, resolution.parentUid) : null
  if (derived !== null) {
    const name = linkedNameOf(derived)
    const text = (word(PARENT_WORD_PARTS.derived) ?? NAME_SLOT).replace(NAME_SLOT, () => name)
    return { text, link: { taskUid: derived.uid, canUnlink: false } }
  }
  if (resolution?.kind === 'undecided') {
    return { text: (word(PARENT_WORD_PARTS.undecided) ?? '').replace(COUNT_SLOT, String(resolution.enclosing)), link: null }
  }
  return { text: word(PARENT_WORD_PARTS.none) ?? '', link: null }
}

// Spec: PTL-15, PTL-16, PTL-17, PR-15, FR-006, IMPS-1418
// Why: plain words carry no control, so they draw as text and never as a link that does nothing (PTL-15).
/** @purity pure */
function parentField(schedule: ScheduleData, task: Task, item: TaskPropertyItem, language: DisplayLanguage): PropertyField {
  const shown = parentShownOf(schedule, task, language)
  const key: PropertyFieldKey = { holder: 'task', uid: task.uid, column: PARENT_COLUMN }
  const control: PropertyControl = {
    key,
    kind: 'taskReference',
    text: shown.text,
    choices: null,
    min: null,
    max: null,
    widthInFontSizes: NO_ROOM_FLOOR,
  }
  return {
    row: item.row,
    name: itemName(item.row, language),
    text: shown.text,
    isEditable: shown.link?.canUnlink === true,
    controls: shown.link === null ? [] : [{ ...control, link: shown.link }],
  }
}

// Spec: IMPS-29, T-217
// Why: the schema leaves these columns unbounded on purpose; table T-217 holds their range (FR-006).
/** @purity pure */
function annotationBoundsOf(
  entity: PanelEntity,
  column: string,
): { readonly min: number; readonly max: number; readonly default: number } | null {
  const key = `${entity}.${column}`
  return Object.values(NOT_STORED_ANNOTATION_BOUNDS).find((row) => row.key === key) ?? null
}

// Why: a null font size is drawn at the table's default, so its field shows that number instead of an empty box.
const SHOWS_ITS_DEFAULT: ReadonlySet<string> = new Set(['CommentBox.style.font.sizePx'])

/** @purity pure */
function shownValueOf(entity: PanelEntity, column: string, value: unknown): unknown {
  if ((value !== null && value !== undefined) || !SHOWS_ITS_DEFAULT.has(`${entity}.${column}`)) return value
  return annotationBoundsOf(entity, column)?.default ?? value
}

// Why: a chooser of names gathered from the document takes no floor: it fits the panel and the
// drawing side cuts a name too long for it (FR-006), so the longest name cannot push it past the edge.
const NO_ROOM_FLOOR = 0

// Spec: FR-006, S-589, S-590, TX-3, IMPS-44, IMPS-45, IMPS-46
// Why: the host draws its own format and calendar button, so the room is the same with or without a value (JDG-1491).
/** @purity pure */
export function dateEntryWidthOf(isDateTime: boolean): number {
  return isDateTime ? NOT_STORED_PROPERTY_CONTROL_SIZES['S-590'] : NOT_STORED_PROPERTY_CONTROL_SIZES['S-589']
}

// Spec: FR-006, FR-093, S-199, IMPS-41, IMPS-42, IMPS-51
/** @purity pure */
export function widthOf(text: string, choices: readonly string[] | null, labelCoef: number): number {
  const widest = (choices ?? []).reduce((most, one) => Math.max(most, labelWidth(one, 1, { labelCoef })), labelWidth(text, 1, { labelCoef }))
  return widest + NOT_STORED_PROPERTY_CONTROL_SIZES['S-199']
}

// Spec: AS-5, AS-6
// Why: the uid is added to a name only where two people share it (AS-6).
/** @purity pure */
function assigneeComboOf(schedule: ScheduleData, language: DisplayLanguage): Omit<AssigneeCombo, 'seated' | 'fieldWord'> {
  const people = assigneeChoices(schedule)
  const shared = (name: string): boolean => people.filter((one) => one.name === name).length > 1
  const held = {
    people: people.map((one) => ({
      ...one,
      word: shared(one.name) ? nameWithUid(one.name, one.uid, language) : one.name,
    })),
    addWord: PROPERTY_FIELD_WORDS.get('addResource')?.[language] ?? '',
    sortEntries: [commandItemOf(ASCENDING_ENTRY, language), commandItemOf(DESCENDING_ENTRY, language)],
    checkEntries: [commandItemOf(CHECK_ALL_ENTRY, language), commandItemOf(UNCHECK_ALL_ENTRY, language)],
  }
  // Why: carried with the roster, so the drawing side narrows it without a second reading of SV-4.
  return { ...held, candidatesOf: (typed, isDescending) => assigneeCandidatesOf(held, typed, isDescending) }
}

// Spec: AS-5, AS-3, SV-4, IC-123, IC-124
// Why: an empty text adds no one: the add item names the person it makes (AS-7).
/** @purity pure */
export function assigneeCandidatesOf(
  combo: Pick<AssigneeCombo, 'people' | 'addWord'>,
  typed: string,
  isDescending: boolean,
): readonly AssigneeCandidate[] {
  const found = combo.people.filter((one) => isSearchWordFound(one.name, typed))
  const ordered = isDescending
    ? [...found].sort((a, b) => (a.name === b.name ? a.uid - b.uid : a.name < b.name ? 1 : -1))
    : found
  const candidates = ordered.map((one) => ({ pick: 'candidate' as const, value: String(one.uid), word: one.word }))
  const settled = typed.trim()
  if (settled === '' || settled === UNASSIGN_TEXT || combo.people.some((one) => one.name === settled)) return candidates
  return [...candidates, { pick: 'add' as const, value: settled, word: combo.addWord.replace(NAME_SLOT, () => settled) }]
}

const UNASSIGN_TEXT = '-'

// Spec: PR-16, AS-1, AS-5, AS-13, IMPS-61
// Why: one field: the people seated in document order, the primary's word and the mark when more sit (FR-059).
/** @purity pure */
function assigneeControls(
  schedule: ScheduleData,
  taskUid: number,
  language: DisplayLanguage,
): readonly PropertyControl[] {
  const people = assigneeChoices(schedule)
  const seated = [...new Set(assigneesOf(schedule, taskUid).map((person) => person.uid))]
  const combo = assigneeComboOf(schedule, language)
  const primary = combo.people.find((one) => one.uid === seated[0])?.word ?? ''
  const fieldWord = seated.length > 1 ? `${primary}${MORE_ASSIGNEES_MARK}` : primary
  return [{
    key: { holder: 'assignment', taskUid, resourceUid: null, column: 'resourceUid' },
    kind: 'choice',
    text: seated.join(ASSIGNEE_LIST_SEPARATOR),
    choices: people.map((person) => person.name),
    choiceValues: people.map((person) => String(person.uid)),
    assignee: { ...combo, seated, fieldWord },
    min: null,
    max: null,
    widthInFontSizes: NO_ROOM_FLOOR,
    isFocusTarget: true,
  }]
}

// Why: a oneInput row draws one input, for its first column; the commit writes the others (field-commit.ts).
/** @purity pure */
function drawnColumnsOf<Column>(item: { readonly hasOneInput: boolean; readonly columns: readonly Column[] }): readonly Column[] {
  return item.hasOneInput ? item.columns.slice(0, 1) : item.columns
}

/** @purity pure */
function controlsOfItem(
  schedule: ScheduleData,
  task: Task,
  item: TaskPropertyItem,
  labelCoef: number,
  language: DisplayLanguage,
  inTime: InstantOnSide | null,
): readonly PropertyControl[] {
  if (READ_ONLY_ROWS.includes(item.row) || item.heldBy === 'derived') return []
  if (item.heldBy === 'assignment') return assigneeControls(schedule, task.uid, language)

  const entity: PanelEntity = item.heldBy === 'task' ? 'Task' : 'TaskVisual'

  return drawnColumnsOf<string>(item).map(/** @purity pure */ (column) => {
    const key: PropertyFieldKey =
      item.heldBy === 'task'
        ? { holder: 'task', uid: task.uid, column }
        : { holder: 'taskVisual', uid: task.uid, column }
    const text =
      item.heldBy === 'task'
        ? textOfTaskColumn(schedule, task, column, inTime)
        : textOfValue(panelValueOf('TaskVisual', column, task))
    const control = controlOf(key, entity, column, text, labelCoef)
    return inTime !== null ? controlInTime(control, column) : control
  })
}

// Spec: TX-3, FR-158, FR-009, PR-5, PR-42, IMPS-352, IMPS-45
// Why: a host number entry refuses the d / h / m of TX-10, so a typed length is a text entry while time of day is shown.
/** @purity pure */
function controlInTime(control: PropertyControl, column: string): PropertyControl {
  if (control.kind === 'date') return { ...control, isDateTime: true, widthInFontSizes: dateEntryWidthOf(true) }
  if (!TYPED_LENGTH_COLUMNS.includes(column)) return control
  return { ...control, kind: 'text', min: null, max: null }
}

const TYPED_LENGTH_COLUMNS: readonly string[] = ['actualDuration', 'linkLag']

/** @purity pure */
function textOfItem(
  schedule: ScheduleData,
  task: Task,
  item: TaskPropertyItem,
  language: DisplayLanguage,
  inTime: InstantOnSide | null,
): string {
  switch (item.heldBy) {
    case 'task':
      return drawnColumnsOf(item).map((column) => textOfTaskColumn(schedule, task, column, inTime)).join(PART_SEPARATOR)
    case 'taskVisual':
      return item.columns.map((column) => textOfValue(panelValueOf('TaskVisual', column, task))).join(PART_SEPARATOR)
    case 'assignment':
      return assigneeText(schedule, task.uid)
    case 'derived':
      return linkedEndsText(schedule, task, item.columns[0] ?? '', language)
  }
}

// Spec: IMPS-1, IMPS-14, IMPS-2
/** @purity pure */
function taskFields(
  schedule: ScheduleData,
  task: Task,
  labelCoef: number,
  language: DisplayLanguage,
  inTime: InstantOnSide | null,
): readonly PropertyField[] {
  const isMilestone = task.milestone === true
  return TASK_ITEMS.filter((item) => isShownFor(item, task)).map((item) => item.columns[0] === PARENT_COLUMN ? parentField(schedule, task, item, language) : ({
    row: item.row,
    name: itemName(item.row, language, isMilestone),
    text: textOfItem(schedule, task, item, language, inTime),
    isEditable: !READ_ONLY_ROWS.includes(item.row) && item.heldBy !== 'derived',
    controls: item.heldBy === 'derived'
      ? linkedEndControls(schedule, task, item.columns[0] ?? '', language, inTime)
      : controlsOfItem(schedule, task, item, labelCoef, language, inTime),
  }))
}

interface LinkedEnd {
  readonly uid: number
  readonly dependency: PredecessorLink
}

const PREDECESSORS_COLUMN = 'predecessors'

const DEPENDENCIES_KEY_COLUMN = 'dependencies'

const ABBREVIATION_SLOT = '{abbreviation}'

const LAG_SLOT = '{lag}'

const LINK_HINT_PART_PREFIX = 'linkHint'

/** @purity pure */
function linkedEndsOf(schedule: ScheduleData, task: Task, column: string): readonly LinkedEnd[] {
  const ends =
    column === PREDECESSORS_COLUMN
      ? (task.predecessorLinks ?? []).map((dependency) => ({ uid: dependency.predecessorUid, dependency }))
      : (schedule.tasks ?? []).flatMap((one) =>
          (one.predecessorLinks ?? []).filter((link) => link.predecessorUid === task.uid).map((dependency) => ({ uid: one.uid, dependency })),
        )
  return [...ends].sort((a, b) => a.uid - b.uid)
}

// Spec: IMPS-317
// Why: FS carries no badge, so a document of FS links shows names only and a rarer kind stands out.
/** @purity pure */
function badgeOf(dependency: PredecessorLink, language: DisplayLanguage): PropertyBadge | null {
  const kind = dependencyKindOf(dependency)
  if (kind === undefined || kind.specTableRowId === FINISH_TO_START_ROW) return null
  const hint = PROPERTY_FIELD_WORDS.get(`${LINK_HINT_PART_PREFIX}${kind.abbreviation}`)?.[language] ?? ''
  return { text: kind.abbreviation, hint: hint.replace(ABBREVIATION_SLOT, () => kind.abbreviation) }
}

const FINISH_TO_START_ROW = 'DP-1'

const PLUS_SIGN = '+'

// Spec: IMPS-350
// Why: read in working days whatever unit it was taken in; a lag no day count settles is read through the day's minutes.
/** @purity pure */
function lagWordOf(project: Project, dependency: PredecessorLink, language: DisplayLanguage, inTime: InstantOnSide | null): string {
  if (dependency.linkLag === undefined || dependency.linkLag === 0) return ''
  const typed = typedLagTextOf(project, dependency, inTime)
  if (typed !== null) return `${dependency.linkLag > 0 ? PLUS_SIGN : ''}${typed}`
  const minutesPerDay = minutesPerWorkingDayOf(project)
  const days = lagWorkingDaysOf(dependency, minutesPerDay) ?? dependency.linkLag / TENTHS_OF_A_MINUTE / minutesPerDay
  const signed = `${days > 0 ? PLUS_SIGN : ''}${shownLagNumber(days)}`
  return (PROPERTY_FIELD_WORDS.get('lagDays')?.[language] ?? '').replace(LAG_SLOT, () => signed)
}

// Spec: PR-37, PR-38, PTL-16
/** @purity pure */
function linkedEndControls(
  schedule: ScheduleData,
  task: Task,
  column: string,
  language: DisplayLanguage,
  inTime: InstantOnSide | null,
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
const MINUTES_PER_HOUR = 60
const MINUTES_PER_ELAPSED_DAY = 24 * MINUTES_PER_HOUR
const MINUTES_PER_ELAPSED_WEEK = 7 * MINUTES_PER_ELAPSED_DAY

type LagUnitLength = number | 'workingDay' | 'workingWeek' | 'workingMonth' | null

// Why: the codes and symbols are mspdi_pj12.xsd:2203's; a null length is one FR-009 cannot settle (percent, elapsed month); such a lag is shown in minutes.
const LAG_FORMAT_UNITS: ReadonlyMap<number, { readonly symbol: string; readonly length: LagUnitLength }> = new Map([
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

// Why: mspdi_pj12.xsd:2203 numbers the estimated forms ("?") 32 above their plain ones.
const ESTIMATED_LAG_FORMAT_OFFSET = 32
const ESTIMATED_MARK = '?'
const MINUTE_SYMBOL = 'm'

const SHOWN_LAG_SCALE = 100

// Spec: IMPS-365
/** @purity pure */
function shownLagNumber(value: number): string {
  return String(Math.round(value * SHOWN_LAG_SCALE) / SHOWN_LAG_SCALE)
}

// Spec: IMPS-363
/** @purity pure */
function positiveOrNull(value: number | undefined): number | null {
  return value !== undefined && value > 0 ? value : null
}

/** @purity pure */
function minutesOfUnit(project: Project, length: LagUnitLength): number | null {
  const minutesPerDay = minutesPerWorkingDayOf(project)
  switch (length) {
    case 'workingDay': return minutesPerDay
    case 'workingWeek': return positiveOrNull(project.minutesPerWeek)
    case 'workingMonth': return positiveOrNull(project.daysPerMonth === undefined ? undefined : project.daysPerMonth * minutesPerDay)
    default: return length
  }
}

// Spec: IMPS-350, IMPS-359, IMPS-361, IMPS-364
/** @purity pure */
export function lagText(project: Project, dependency: PredecessorLink, inTime: InstantOnSide | null): string {
  if (dependency.linkLag === undefined) return ''
  const spelled = typedLagTextOf(project, dependency, inTime)
  if (spelled !== null) return spelled
  const workingDays = lagWorkingDaysOf(dependency, minutesPerWorkingDayOf(project))
  if (workingDays !== null) return shownLagNumber(workingDays)
  const minutes = dependency.linkLag / TENTHS_OF_A_MINUTE
  const format = dependency.lagFormat ?? 0
  const isEstimated = format > ESTIMATED_LAG_FORMAT_OFFSET
  const unit = LAG_FORMAT_UNITS.get(isEstimated ? format - ESTIMATED_LAG_FORMAT_OFFSET : format)
  const unitMinutes = unit === undefined ? null : minutesOfUnit(project, unit.length)
  if (unit === undefined || unitMinutes === null) return `${shownLagNumber(minutes)}${MINUTE_SYMBOL}`
  return `${shownLagNumber(minutes / unitMinutes)}${unit.symbol}${isEstimated ? ESTIMATED_MARK : ''}`
}

// Spec: FR-009, TX-3, TX-10, AT-48, IMPS-352
// Why: null is no time of day, or a format not typed in d / h / m; that lag keeps the spelling of FR-009.
/** @purity pure */
function typedLagTextOf(project: Project, dependency: PredecessorLink, inTime: InstantOnSide | null): string | null {
  const lag = dependency.linkLag ?? 0
  if (inTime === null) return null
  if (lag !== 0 && !TYPED_LAG_FORMATS.includes(dependency.lagFormat ?? 0)) return null
  return lengthTextOf(lag / TENTHS_OF_A_MINUTE, minutesPerWorkingDayOf(project))
}

// <generated -- do not edit by hand>
// From docs/spec/_source/document-commands.json (table T-108, Lag.displayUnit).
// Spec: T-108, TX-10
const LENGTH_LETTERS = ['day', 'hour', 'minute'] as const
// </generated>

// Why: the generated values name the unit as a word (CR-851); TX-10 spells it with these letters, as name-label.ts does.
const LETTER_OF_UNIT: Readonly<Record<(typeof LENGTH_LETTERS)[number], string>> = { day: 'd', hour: 'h', minute: 'm' }

// Why: the formats whose symbol is a letter TX-10 spells a length with (7 d, 5 h, 3 m), read off the one table of codes.
const TYPED_LAG_FORMATS: readonly number[] = [...LAG_FORMAT_UNITS]
  .filter(([, unit]) => LENGTH_LETTERS.some((one) => LETTER_OF_UNIT[one] === unit.symbol))
  .map(([format]) => format)

const DEPENDENCY_KIND_COLUMN = 'type'

// Spec: IMPS-317, IMPS-318, IMPS-368
/** @purity pure */
function dependencyText(
  schedule: ScheduleData,
  dependency: PredecessorLink,
  successorUid: number,
  column: string,
  language: DisplayLanguage,
  inTime: InstantOnSide | null,
): string {
  if (column === 'predecessorUid') return dependencyEndText(schedule, dependency.predecessorUid, language)
  if (column === 'successorUid') return dependencyEndText(schedule, successorUid, language)
  if (column === 'linkLag') return lagText(projectOf(schedule), dependency, inTime)
  if (column !== DEPENDENCY_KIND_COLUMN) return textOfValue(panelValueOf('PredecessorLink', column, dependency))
  const kind = dependencyKindOf(dependency)
  return kind === undefined ? textOfValue(dependency.type) : kind.abbreviation
}

// Spec: IMPS-349, IMPS-366, IMPS-367, IMPS-350, IMPS-361, TX-3
// Why: only the lag is editable (CM-38); kind and both ends are read-only rows of table T-016.
// Why: a host number entry shows nothing for a lag spelled with a unit (3h, 30m), so that lag is a text entry.
/** @purity pure */
function dependencyFields(
  schedule: ScheduleData,
  dependency: PredecessorLink,
  successorUid: number,
  ordinal: number,
  labelCoef: number,
  language: DisplayLanguage,
  inTime: InstantOnSide | null,
): readonly PropertyField[] {
  return DEPENDENCY_ITEMS.map(/** @purity semi-pure-immutable */ (item) => {
    const column = item.columns[0] ?? ''
    const isEditable = !READ_ONLY_ROWS.includes(item.row)
    const key: PropertyFieldKey = { holder: 'dependency', successorUid, ordinal, column }
    const text = dependencyText(schedule, dependency, successorUid, column, language, inTime)
    const control = controlOf(key, 'PredecessorLink', column, text, labelCoef)
    const isSpelledLength = inTime !== null || !Number.isFinite(Number(text))
    return {
      row: item.row,
      name: itemName(item.row, language),
      text,
      isEditable,
      controls: isEditable ? [isSpelledLength ? controlInTime(control, column) : control] : [],
    }
  })
}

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
  labelCoef: number,
  language: DisplayLanguage,
  inTime: InstantOnSide | null,
): readonly PropertyField[] | null {
  switch (subject.kind) {
    case 'task': {
      const task = taskByUid(schedule, subject.uid)
      return task === null ? null : taskFields(schedule, task, labelCoef, language, inTime)
    }
    case 'dependency': {
      const successor = taskByUid(schedule, subject.successorUid)
      const dependency = successor?.predecessorLinks?.[subject.ordinal]
      if (successor === null || dependency === undefined) return null
      return dependencyFields(schedule, dependency, successor.uid, subject.ordinal, labelCoef, language, inTime)
    }
    case 'commentBox':
      return fieldsOfFound((schedule.commentBoxes ?? []).find(withId(subject.id)), commentBoxRows, labelCoef, language)
    case 'highlightBox': {
      const box = (schedule.highlightBoxes ?? []).find(withId(subject.id))
      return fieldsOfFound(box, highlightBoxRows, labelCoef, language)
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
  labelCoef: number,
  language: DisplayLanguage,
): readonly PropertyField[] | null {
  return found === undefined ? null : objectFields(rowsOf(found), labelCoef, language)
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
  labelCoef: number,
  language: DisplayLanguage,
): readonly PropertyField[] {
  const { items, held, keyOf, entity } = rows
  return items.map(/** @purity semi-pure-immutable */ (item) => {
    const [first] = item.columns
    if (first !== undefined && first === COMMAND_COLUMN) return commandField(item.row, keyOf(first), entity, labelCoef, language)
    return {
      row: rows.rowOf?.(item) ?? item.row,
      name: itemName(item.row, language),
      text: item.columns.map((column) => textOfValue(shownValueOf(entity, column, panelValueOf(entity, column, held)))).join(PART_SEPARATOR),
      isEditable: !READ_ONLY_ROWS.includes(item.row),
      controls: READ_ONLY_ROWS.includes(item.row)
        ? []
        : item.columns.map((column) =>
          controlOf(keyOf(column), entity, column, textOfValue(shownValueOf(entity, column, panelValueOf(entity, column, held))), labelCoef)),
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
  labelCoef: number,
  language: DisplayLanguage,
): PropertyField {
  const word = itemName(row, language)
  const control = controlOf(key, entity, COMMAND_COLUMN, COMMAND_PRESS_TEXT, labelCoef)
  return { row, name: '', text: '', isEditable: true, controls: [{ ...control, press: word, widthInFontSizes: widthOf(word, null, labelCoef) }] }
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

const READOUT_PX_SLOT = '{px}'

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
  labelCoef: number,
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
  return objectFields(rows, labelCoef, language).flatMap((field) =>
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
  labelCoef: number,
  language: DisplayLanguage,
  placedTaskGroups: readonly TaskGroupPlacement[],
  inTime: InstantOnSide | null,
): readonly PropertyField[] | null {
  const item = subjectOf(subject.selection)
  if (item !== null) return fieldsOfItem(schedule, item, labelCoef, language, inTime)

  const taskGroupId = onlyTaskGroupId(subject.taskGroupIds)
  if (taskGroupId === null) return []

  const group = (schedule.taskGroups ?? []).find((held) => held.id === taskGroupId)
  if (group === undefined) return null
  return groupFields(schedule, group, labelCoef, language, placedTaskGroups)
}

// Trap: repeats the private reach() walk of clampedSettings; change both together.
/** @purity pure */
function valueAt(settings: DocumentSettings, key: string): unknown {
  return key
    .split(KEY_PATH_SEPARATOR)
    .reduce<unknown>(
      (held, step) =>
        held !== null && typeof held === 'object' ? (held as Record<string, unknown>)[step] : undefined,
      settings,
    )
}

const THEME_HUE_WORDS = new Map(displayWords.themeHues.map((entry) => [entry.specTableRowId, entry.text]))

// Spec: S-73, CM-111
const THEME_HUE_KEY = { holder: 'documentSettings', column: 'themeHue' } as const

type ThemeHueName = NonNullable<DocumentSettings['themeHue']>

/** @purity pure */
function themeHueOf(settings: DocumentSettings): ThemeHueName {
  return settings.themeHue ?? settingDefaultOf<ThemeHueName>('themeHue')
}

const THEME_HUE_SWATCH_ROW = 'S-151'

// Spec: IMPS-155, IMPS-158, IMPS-159, IMPS-161, IMPS-164, FO-2, IMPS-170
// Why: the swatches gray with the rest under monochrome (JDG-1244 6): the author picks by the gray each hue becomes.
/** @purity pure */
function themeHueField(hue: ThemeHueName, isDarkTheme: boolean, isMonochrome: boolean, language: DisplayLanguage): PropertyField {
  const words = themeHueRoster.map((one) => THEME_HUE_WORDS.get(one.specTableRowId)?.[language] ?? '')
  const chosen = themeHueRoster.findIndex((one) => one.name === hue)
  const text = hue
  return {
    row: settingsWordOf(THEME_HUE_KEY.column)?.specTableRowId ?? THEME_HUE_KEY.column,
    ...settingsNamed(THEME_HUE_KEY.column, language),
    text: words[chosen] ?? text,
    isEditable: true,
    controls: [
      {
        key: THEME_HUE_KEY,
        kind: 'choice',
        text,
        choices: words,
        choiceValues: themeHueRoster.map((one) => one.name),
        swatches: themeHueRoster.map((one) => colorOf(THEME_HUE_SWATCH_ROW, one.hue, isDarkTheme, isMonochrome)),
        min: null,
        max: null,
        widthInFontSizes: widthOf(text, words, SETTINGS_CONSTANTS.labelCoef),
      },
    ],
  }
}

const PARENT_TASK_PROGRESS_TOLERANCE_KEY = { holder: 'documentSettings', column: 'parentTaskProgressToleranceWorkingDays' } as const

const PARENT_TASK_PROGRESS_TOLERANCE_PATH = 'delayDiagnosisSettings.parentTaskProgressToleranceWorkingDays'

/** @purity pure */
function parentTaskProgressToleranceOf(settings: DocumentSettings): number {
  return settings.delayDiagnosisSettings?.parentTaskProgressToleranceWorkingDays ?? settingDefaultOf<number>(PARENT_TASK_PROGRESS_TOLERANCE_PATH)
}

const WORKING_DAYS_UNIT_PART = 'workingDaysUnit'

// Spec: IMPS-573, IMPS-576
// Why: no floor here: CM-111 alone refuses a value below S-487's bound and says so, so the range lives once.
/** @purity pure */
function parentTaskProgressToleranceField(workingDays: number, language: DisplayLanguage): PropertyField {
  const column = PARENT_TASK_PROGRESS_TOLERANCE_KEY.column
  const text = String(workingDays)
  return {
    row: settingsWordOf(column)?.specTableRowId ?? column,
    ...settingsNamed(column, language),
    text,
    isEditable: true,
    unit: PROPERTY_FIELD_WORDS.get(WORKING_DAYS_UNIT_PART)?.[language] ?? NO_ENTRY_WORDS,
    controls: [settingsControl(PARENT_TASK_PROGRESS_TOLERANCE_KEY, 'number', text, widthOf(text, null, SETTINGS_CONSTANTS.labelCoef))],
  }
}

const FIT_SPAN_COLUMNS = ['fitSpanStart', 'fitSpanFinish'] as const

const DISABLED_UNLESS_FIXED = { isDisabled: true } as const

// Why: the settings face's controls take no choices and no bounds (a bound lives once, in its command).
/** @purity pure */
function settingsControl(
  key: PropertyFieldKey,
  kind: PropertyControl['kind'],
  text: string,
  widthInFontSizes: number,
): PropertyControl {
  return { key, kind, text, choices: null, min: null, max: null, widthInFontSizes }
}

// Spec: FX-5, K-141, CM-111, FO-10
// Why: one line, two date entrances, written only while the span is fixed; the read-only rows leave these keys out.
/** @purity pure */
function fitSpanField(settings: DocumentSettings, language: DisplayLanguage): PropertyField {
  const [startColumn] = FIT_SPAN_COLUMNS
  const range = settings.fitDayRange
  const days = range?.type === 'fixed' ? [range.firstDay, range.lastDay] : []
  const texts = FIT_SPAN_COLUMNS.map((_column, at) => textOfDateColumn(days[at]))
  return {
    row: settingsWordOf(startColumn)?.specTableRowId ?? startColumn,
    ...settingsNamed(startColumn, language),
    text: texts.filter((one) => one !== '').join(PART_SEPARATOR),
    isEditable: true,
    isSettledAsOne: true,
    controls: FIT_SPAN_COLUMNS.map(/** @purity semi-pure-immutable */ (column, at) => {
      const text = texts[at] ?? ''
      return {
        ...settingsControl({ holder: 'documentSettings', column }, 'date', text, dateEntryWidthOf(false)),
        ...(isFitSpanFixedIn(settings) ? {} : DISABLED_UNLESS_FIXED),
      }
    }),
  }
}

type CheckColumn = 'isFitSpanFixed' | 'isTaskGroupPanelWidthFixed' | 'isTimeOfDayVisible'

// Spec: FX-4, S-518
/** @purity pure */
function isFitSpanFixedIn(settings: DocumentSettings): boolean {
  return settings.fitDayRange?.type === 'fixed'
}

/** @purity pure */
function checkValueOf(settings: DocumentSettings, column: CheckColumn): boolean {
  if (column === 'isFitSpanFixed') return isFitSpanFixedIn(settings)
  return settings[column] ?? settingDefaultOf<boolean>(column)
}

// Spec: FX-4, WF-1, K-142, K-143, CM-111, FO-13, K-146, FO-5, FO-9
/** @purity pure */
function checkField(settings: DocumentSettings, column: CheckColumn, language: DisplayLanguage): PropertyField {
  const text = String(checkValueOf(settings, column))
  return {
    row: settingsWordOf(column)?.specTableRowId ?? column,
    ...settingsNamed(column, language),
    text,
    isEditable: true,
    controls: [settingsControl({ holder: 'documentSettings', column }, 'boolean', text, NO_ROOM_FLOOR)],
  }
}

const FIT_SPAN_WORDS = new Map(displayWords.fitSpanField.map((entry) => [entry.part, entry.text]))

const TASK_GROUP_TITLE_WIDTH_WORDS = new Map(displayWords.taskGroupPanelWidthField.map((entry) => [entry.part, entry.text]))

const SHOWN_SPAN_TASK_GROUP = 'FX-6'

const DRAWN_WIDTH_TASK_GROUP = 'WF-3'

const SPAN_SLOTS = { start: '{start}', finish: '{finish}' } as const

/** @purity pure */
function fieldWord(words: ReadonlyMap<string, { readonly ja: string; readonly en: string }>, part: string, language: DisplayLanguage): string {
  return words.get(part)?.[language] ?? NO_ENTRY_WORDS
}

// Spec: FX-6, FX-8
/** @purity pure */
function shownSpanReadoutOf(readings: ScreenViewReadings, language: DisplayLanguage): string {
  const shown = readings.shownSpan ?? null
  if (shown === null) return ''
  return fieldWord(FIT_SPAN_WORDS, 'currentValue', language)
    .replace(SPAN_SLOTS.start, dateText(shown.start))
    .replace(SPAN_SLOTS.finish, dateText(shown.finish))
}

// Spec: FX-6, FX-7, FO-11
// Why: one field holds the read-out and the copy entrance under it (FX-7: no rule between them).
/** @purity pure */
function shownSpanField(settings: DocumentSettings, readings: ScreenViewReadings, language: DisplayLanguage): PropertyField {
  const word = fieldWord(FIT_SPAN_WORDS, 'copyCurrent', language)
  return {
    row: SHOWN_SPAN_TASK_GROUP,
    ...partNamed(displayWords.fitSpanField, 'currentName', language),
    text: '',
    isEditable: false,
    readout: shownSpanReadoutOf(readings, language),
    controls: [
      {
        ...settingsControl({ holder: 'documentSettings', column: 'fitSpanStart' }, 'text', FIT_SPAN_COPY_TEXT, widthOf(word, null, SETTINGS_CONSTANTS.labelCoef)),
        press: word,
        ...(isFitSpanFixedIn(settings) ? {} : DISABLED_UNLESS_FIXED),
      },
    ],
  }
}

// Spec: WF-2, K-71, CM-111, S-79, IMPS-1797, IMPS-1798, FO-6
/** @purity pure */
function taskGroupPanelWidthField(settings: DocumentSettings, language: DisplayLanguage): PropertyField {
  const column = 'taskGroupPanelWidthPx'
  const text = String(Math.round(settings.taskGroupPanelWidthPx ?? settingDefaultOf<number>('taskGroupPanelWidthPx')))
  return {
    row: settingsWordOf(column)?.specTableRowId ?? column,
    ...settingsNamed(column, language),
    text,
    isEditable: true,
    unit: fieldWord(TASK_GROUP_TITLE_WIDTH_WORDS, 'unit', language),
    controls: [
      {
        ...settingsControl({ holder: 'documentSettings', column }, 'number', text, widthOf(text, null, SETTINGS_CONSTANTS.labelCoef)),
        ...(settings.isTaskGroupPanelWidthFixed ? {} : DISABLED_UNLESS_FIXED),
      },
    ],
  }
}

// Spec: WF-3, FO-7
/** @purity pure */
function drawnWidthField(readings: ScreenViewReadings, language: DisplayLanguage): PropertyField {
  const drawn = readings.taskGroupPanelDrawnWidth
  const readout =
    drawn === undefined
      ? ''
      : fieldWord(TASK_GROUP_TITLE_WIDTH_WORDS, 'currentValue', language).replace(READOUT_PX_SLOT, String(Math.round(drawn)))
  return {
    row: DRAWN_WIDTH_TASK_GROUP,
    ...partNamed(displayWords.taskGroupPanelWidthField, 'currentName', language),
    text: '',
    isEditable: false,
    controls: [],
    readout,
  }
}

const STATUS_DATE_KEY = { holder: 'project', column: 'statusDate' } as const

const STATUS_DATE_ENTRY: IconId = 'IC-44'

// Spec: FR-046, IC-44, CM-104, TX-3, IMPS-533, IMPS-534, IMPS-536, FO-8
// Why: named by IC-44's own words (FR-046), so the field and the palette entry say the same thing.
// With time of day shown it is a date-and-time entry like a Task's (TX-3), read on the finish side (WT-4).
/** @purity pure */
function statusDateField(statusDate: string | undefined, language: DisplayLanguage, inTime: InstantOnSide | null): PropertyField {
  const text = inTime === null ? textOfDateColumn(statusDate) : textOfDateTimeColumn(statusDate, 'finish', inTime)
  const control = settingsControl(STATUS_DATE_KEY, 'date', text, dateEntryWidthOf(false))
  return {
    row: STATUS_DATE_ENTRY,
    name: iconLabel(STATUS_DATE_ENTRY, language),
    text,
    isEditable: true,
    controls: [inTime === null ? control : controlInTime(control, STATUS_DATE_KEY.column)],
  }
}

// Spec: T-224, PF-1, PF-2, PF-3, PF-4, PF-5, PF-6, PF-7, PF-8, PF-9
// Why: T-224 row order; the words come from the dictionary section keyed by row id, the stored column from the row.
const DOCUMENT_INFO_ROWS = [
  { row: 'PF-1', column: 'name' },
  { row: 'PF-2', column: 'subject' },
  { row: 'PF-3', column: 'category' },
  { row: 'PF-4', column: 'company' },
  { row: 'PF-5', column: 'manager' },
  { row: 'PF-6', column: 'author' },
  { row: 'PF-7', column: 'revision' },
  { row: 'PF-8', column: 'startDate' },
  { row: 'PF-9', column: 'creationDate' },
] as const satisfies readonly { readonly row: string; readonly column: keyof NonNullable<ScheduleData['project']> }[]

/** @purity pure */
function documentInfoNamed(row: string, language: DisplayLanguage): NamedField {
  const entry = displayWords.documentInfoItems.find((one) => one.specTableRowId === row)
  return namedField(entry?.text[language] ?? NO_ENTRY_WORDS, breakSegmentsOf(entry, language))
}

// Spec: IMPS-2010, PF-8, FO-8
/** @purity pure */
function documentInfoDateText(stored: string | undefined, inTime: InstantOnSide | null): string {
  return inTime === null ? textOfDateColumn(stored) : textOfDateTimeColumn(stored, 'start', inTime)
}

// Spec: IMPS-2009, IMPS-2010, T-224, PF-1, PF-2, PF-3, PF-4, PF-5, PF-6, PF-7, PF-8, PF-9
/** @purity pure */
function documentInfoField(
  entry: (typeof DOCUMENT_INFO_ROWS)[number],
  project: ScheduleData['project'],
  language: DisplayLanguage,
  inTime: InstantOnSide | null,
): PropertyField {
  const named = { row: entry.row, ...documentInfoNamed(entry.row, language) }
  if (entry.column === 'creationDate') {
    return { ...named, text: textOfDateColumn(project?.creationDate), isEditable: false, controls: [] }
  }
  const key = { holder: 'project', column: entry.column } as const
  if (entry.column === 'startDate') {
    const text = documentInfoDateText(project?.startDate, inTime)
    const control = settingsControl(key, 'date', text, dateEntryWidthOf(false))
    return { ...named, text, isEditable: true, controls: [inTime === null ? control : controlInTime(control, entry.column)] }
  }
  const text = textOfValue(project?.[entry.column])
  return { ...named, text, isEditable: true, controls: [settingsControl(key, 'text', text, widthOf(text, null, SETTINGS_CONSTANTS.labelCoef))] }
}

// Spec: IMPS-2009, FO-18, T-224
/** @purity pure */
function documentInfoFields(project: ScheduleData['project'], language: DisplayLanguage, inTime: InstantOnSide | null): readonly PropertyField[] {
  return DOCUMENT_INFO_ROWS.map((entry) => documentInfoField(entry, project, language, inTime))
}

// Spec: IMPS-2009, FO-1, FO-18, FR-153
// Why: the group stands under the reset entry and above the theme color field (T-369 order).
/** @purity pure */
function documentInfoGroupOf(language: DisplayLanguage): NonNullable<PropertiesPanel['documentInfoGroup']> {
  const heading = displayWords.documentInfo.find((one) => one.part === 'heading')
  return { heading: heading?.text[language] ?? NO_ENTRY_WORDS, fieldCount: DOCUMENT_INFO_ROWS.length }
}

// Spec: TX-3, FR-158
// Why: the one reader of the time of day the panel's date fields share, or null while time of day is hidden.
/** @purity pure */
function shownInTimeOf(schedule: ScheduleData, settings: DocumentSettings): InstantOnSide | null {
  return settings.isTimeOfDayVisible === true ? shownInstantReader(schedule, settings.viewTimeZone) : null
}

type SteppedSetting = 'displayScale' | 'fontSizeStep'

// Why: the steps are the type column's own order (S-234, S-70), so the field lists them as the palette entries step through them.
const SETTING_STEPS: Readonly<Record<SteppedSetting, readonly string[]>> = {
  displayScale: DISPLAY_SCALE_STEPS.map(String),
  fontSizeStep: ['small', 'medium', 'large'] satisfies readonly NonNullable<DocumentSettings['fontSizePreset']>[],
}

const STORED_KEY_OF_STEPPED: Readonly<Record<SteppedSetting, 'displayScaleRatio' | 'fontSizePreset'>> = {
  displayScale: 'displayScaleRatio',
  fontSizeStep: 'fontSizePreset',
}

// Spec: IMPS-1238, IMPS-1241, IMPS-1243, FO-3, FO-4
/** @purity pure */
function steppedSettingField(settings: DocumentSettings, column: SteppedSetting, language: DisplayLanguage): PropertyField {
  const stored = STORED_KEY_OF_STEPPED[column]
  const text = textOfValue(settings[stored] ?? settingDefaultOf<unknown>(stored))
  const steps = SETTING_STEPS[column]
  return {
    row: settingsWordOf(column)?.specTableRowId ?? column,
    ...settingsNamed(column, language),
    text,
    isEditable: true,
    controls: [
      {
        key: { holder: 'documentSettings', column },
        kind: 'choice',
        text,
        choices: steps,
        min: null,
        max: null,
        widthInFontSizes: widthOf(text, steps, SETTINGS_CONSTANTS.labelCoef),
      },
    ],
  }
}

const TIME_ZONE_KEYS = TIME_ZONE_ROWS.map((row) => row.key)

const STANDARD_TIME_ZONE_KEYS = TIME_ZONE_ROWS.filter((row) => !row.isDaylight).map((row) => row.key)

const VIEW_TIME_ZONE_KEY = { holder: 'documentSettings', column: 'viewTimeZone' } as const

const DISPLAY_TIME_ZONES_KEY = { holder: 'documentSettings', column: 'displayTimeZones' } as const

const TIME_SHIFT_KEY = { holder: 'timeShift', column: 'minutes' } as const

const TIME_SHIFT_ENTRY_KEY = { holder: 'timeShift', column: 'entry' } as const

// Why: the read-out is drawn pre-line (MH-3), so a line break starts the example on its own line.
const READOUT_LINE_BREAK = '\n'

/** @purity pure */
function readoutLines(lines: readonly string[]): string {
  return lines.filter((line) => line !== '').join(READOUT_LINE_BREAK)
}

const DISABLED_ENTRY = { isDisabled: true } as const

const CHOSEN_REGION_KEY = { holder: 'baseTimeZoneDraft', column: 'chosenRegion' } as const

type BaseChangeWay = 'keepGlobalTime' | 'keepLocalTime'

const BASE_CHANGE_HINTS: Readonly<Record<BaseChangeWay, string>> = {
  keepGlobalTime: 'keepGlobalTimeHint',
  keepLocalTime: 'keepLocalTimeHint',
}

const BASE_CHANGE_WAYS: readonly BaseChangeWay[] = ['keepGlobalTime', 'keepLocalTime']

const BASE_CHANGE_CANCEL_KEY = { holder: 'baseTimeZoneDraft', column: 'cancel' } as const

const DISPLAY_TIME_ZONE_SLOTS = [0, 1, 2, 3] as const

const DISPLAY_TIME_ZONE_ROW_SEPARATOR = ':'

// Spec: FO-14, FO-15, T-376
/** @purity pure */
function timeZoneChoiceLines(keys: readonly string[], language: DisplayLanguage): readonly (readonly [string, string])[] {
  return keys.map((key) => timeZoneLinesOf(key, language))
}

// Spec: FO-14, FO-15, FR-006, S-171, IMPS-740
// Why: the room is the widest first line; a place too long for the field wraps inside it (JDG-2541), so the
// longest English place does not set the panel's width. The one-line name joins them for a reader of `choices`.
/** @purity pure */
function twoLineChoice(lines: readonly (readonly [string, string])[], leading: readonly string[]): {
  readonly choices: readonly string[]
  readonly choiceLines: readonly (readonly [string, string])[]
  readonly widthInFontSizes: number
} {
  const choiceLines = [...leading.map((word): readonly [string, string] => [word, '']), ...lines]
  return {
    choices: choiceLines.map(([head, place]) => (place === '' ? head : `${head} ${place}`)),
    choiceLines,
    widthInFontSizes: widthOf('', choiceLines.map(([head]) => head), SETTINGS_CONSTANTS.labelCoef),
  }
}

// Spec: FO-14, FR-156, T-280
/** @purity pure */
function draftedBaseOf(screen: ScreenSession['screen']): string | null {
  const state = screen.currentBaseTimeZoneDraftState
  return state.kind === 'drafted' ? state.chosenRegion : null
}

// Spec: TX-11, FR-156, T-376
/** @purity pure */
function changeDateTimeOf(instant: number, key: string, language: DisplayLanguage): string {
  const day = dayOf(textOfInstant(instant))
  return day === null ? '' : `${planDateText(day, false)} ${clockTextOf(instant)} ${timeZoneAbbreviationOf(key, language)}`
}

/** @purity pure */
function answeredReaderOf(schedule: ScheduleData, chosen: string, way: BaseChangeWay): InstantOnSide {
  if (way === 'keepGlobalTime') return shownInstantReader(schedule, fixedViewOf(chosen))
  const utcOffset = utcOffsetOfKey(chosen)
  const moved: ScheduleData = utcOffset === null ? schedule : { ...schedule, scheduleDataTimeZone: { utcOffset } }
  return shownInstantReader(moved, undefined)
}

type ViewTimeZone = NonNullable<DocumentSettings['viewTimeZone']>

// Spec: S-574, T-376
/** @purity pure */
function fixedViewOf(key: string): ViewTimeZone | undefined {
  const utcOffset = utcOffsetOfKey(key)
  return utcOffset === null ? undefined : { type: 'fixed', utcOffset }
}

/** @purity pure */
function dataZoneKeyOf(schedule: ScheduleData): string {
  return standardTimeZoneKeyOf(schedule.scheduleDataTimeZone.utcOffset)
}

// Spec: FO-14, FR-156, TX-11, IMPS-742
// Why: the first task with a start, read now and after the answer, each with its zone's abbreviation; none, no lines.
/** @purity pure */
function beforeAfterLines(
  schedule: ScheduleData,
  shownBase: string,
  chosen: string,
  way: BaseChangeWay,
  language: DisplayLanguage,
): string {
  const first = (schedule.tasks ?? [])[0]
  if (first === undefined) return ''
  const side = startSideOf(first)
  const before = shownInstantReader(schedule, fixedViewOf(shownBase))(first.start, side)
  const after = answeredReaderOf(schedule, chosen, way)(first.start, side)
  if (before === null || after === null) return ''
  return readoutLines([
    timeZoneFieldWord('beforeLine', language).replace('{time}', changeDateTimeOf(before, shownBase, language)),
    timeZoneFieldWord('afterLine', language).replace('{time}', changeDateTimeOf(after, chosen, language)),
  ])
}

// Spec: FO-14, FR-156
/** @purity pure */
function wordsLine(words: string): PropertyControl {
  return { ...settingsControl(CHOSEN_REGION_KEY, 'text', '', 0), words, isOwnLine: true }
}

// Spec: FO-14, FR-156
/** @purity pure */
function answerControl(key: PropertyFieldKey, word: string, hint: string | null): PropertyControl {
  return {
    ...settingsControl(key, 'text', '', widthOf(word, null, SETTINGS_CONSTANTS.labelCoef)),
    press: word,
    isOwnLine: true,
    ...(hint === null ? {} : { hint }),
  }
}

// Spec: FO-14, FR-156, TX-11, T-280, IMPS-741
// Why: shown only while a draft holds another time zone; the two that write carry their before / after lines.
/** @purity pure */
function baseChangeAnswers(schedule: ScheduleData, shownBase: string, chosen: string, language: DisplayLanguage): readonly PropertyControl[] {
  const answers = BASE_CHANGE_WAYS.flatMap(/** @purity semi-pure-immutable */ (way) => {
    const lines = beforeAfterLines(schedule, shownBase, chosen, way, language)
    const key = { holder: 'baseTimeZoneDraft', column: way } as const
    const answer = answerControl(key, timeZoneFieldWord(way, language), timeZoneFieldWord(BASE_CHANGE_HINTS[way], language))
    return lines === '' ? [answer] : [answer, wordsLine(lines)]
  })
  return [
    wordsLine(timeZoneFieldWord('baseChangeQuestion', language)),
    ...answers,
    answerControl(BASE_CHANGE_CANCEL_KEY, timeZoneFieldWord('cancelBaseChange', language), null),
  ]
}

// Spec: FO-14, FR-156, K-144, T-280, IMPS-735, IMPS-737
/** @purity pure */
function baseTimeZoneField(
  schedule: ScheduleData,
  settings: DocumentSettings,
  screen: ScreenSession['screen'],
  language: DisplayLanguage,
): PropertyField {
  const column = VIEW_TIME_ZONE_KEY.column
  const shownBase = viewRegionOf(dataZoneKeyOf(schedule), settings.viewTimeZone)
  const drafted = draftedBaseOf(screen)
  const listed = twoLineChoice(timeZoneChoiceLines(STANDARD_TIME_ZONE_KEYS, language), [])
  const chooser = {
    ...settingsControl(CHOSEN_REGION_KEY, 'choice', drafted ?? shownBase, listed.widthInFontSizes),
    choices: listed.choices,
    choiceLines: listed.choiceLines,
    choiceValues: STANDARD_TIME_ZONE_KEYS,
  }
  return {
    row: settingsWordOf(column)?.specTableRowId ?? column,
    ...settingsNamed(column, language),
    text: '',
    isEditable: true,
    controls: drafted === null ? [chooser] : [chooser, ...baseChangeAnswers(schedule, shownBase, drafted, language)],
  }
}

// Spec: FO-15, FR-156, K-145, CM-111, S-575, IMPS-735
/** @purity pure */
function displayTimeZonesFields(settings: DocumentSettings, language: DisplayLanguage): readonly PropertyField[] {
  const column = DISPLAY_TIME_ZONES_KEY.column
  const listed = twoLineChoice(timeZoneChoiceLines(TIME_ZONE_KEYS, language), [timeZoneFieldWord('none', language)])
  const zones = (settings.additionalTimeZones ?? []).map(timeZoneKeyOf)
  const row = settingsWordOf(column)?.specTableRowId ?? column
  const named = settingsNamed(column, language)
  return DISPLAY_TIME_ZONE_SLOTS.map(/** @purity semi-pure-immutable */ (slot) => {
    const of = (key: string): string => `${slot}${DISPLAY_TIME_ZONE_SLOT_SEPARATOR}${key}`
    const number = String(slot + 1)
    const numbered = (word: string): string => `${word} ${number}`
    const segments = named.nameBreakSegments
    return {
      row: `${row}${DISPLAY_TIME_ZONE_ROW_SEPARATOR}${number}`,
      ...namedField(numbered(named.name), segments === undefined ? undefined : [...segments.slice(0, -1), numbered(segments.at(-1) ?? '')]),
      text: zones[slot] ?? '',
      isEditable: true,
      controls: [{
        ...settingsControl(DISPLAY_TIME_ZONES_KEY, 'choice', of(zones[slot] ?? ''), listed.widthInFontSizes),
        choices: listed.choices,
        choiceLines: listed.choiceLines,
        choiceValues: [of(''), ...TIME_ZONE_KEYS.map(of)],
      }],
    }
  })
}

// Spec: FO-16, FR-157, IC-162, CM-98, T-280, IMPS-750
// Why: settling the amount only holds it (timeShiftDraftStateMachine); IC-162 asks QN-14 and is dim while no amount is held.
/** @purity pure */
function timeShiftField(screen: ScreenSession['screen'], language: DisplayLanguage): PropertyField {
  const unit = timeZoneFieldWord('shiftUnit', language)
  const held = screen.currentTimeShiftDraftState
  const amount = held.kind === 'amountHeld' ? shiftAmountText(held.shiftMinutes) : ''
  const entryWord = iconLabel(TIME_SHIFT_ENTRY, language)
  return {
    row: TIME_SHIFT_ENTRY,
    name: entryWord,
    text: '',
    isEditable: true,
    unit,
    controls: [
      { ...settingsControl(TIME_SHIFT_KEY, 'text', amount, widthOf(unit, null, SETTINGS_CONSTANTS.labelCoef)), hint: iconHint(TIME_SHIFT_ENTRY, language) },
      {
        ...settingsControl(TIME_SHIFT_ENTRY_KEY, 'text', '', widthOf(entryWord, null, SETTINGS_CONSTANTS.labelCoef)),
        press: entryWord,
        hint: iconHint(TIME_SHIFT_ENTRY, language),
        ...(held.kind === 'amountHeld' ? {} : DISABLED_ENTRY),
      },
    ],
  }
}

const WHOLE_SCHEDULE_SHIFT_ROW = 'FO-17'

const WHOLE_SCHEDULE_SHIFT_DATE_KEY = { holder: 'wholeScheduleShift', column: 'newStartDate' } as const

const WHOLE_SCHEDULE_SHIFT_ENTRY_KEY = { holder: 'wholeScheduleShift', column: 'entry' } as const

const NO_CURRENT_START = '\u2014'

interface WholeScheduleShiftReadout {
  readonly holidayLine: string
  readonly isIdle: boolean
}

// Spec: WH-2, WH-9, WH-12, TX-12
// Trap: only the walks' own refusals read as idle; anything else is a fault and is thrown on.
/** @purity pure */
function wholeScheduleShiftReadoutOf(schedule: ScheduleData, current: CalendarDay | null, typed: string, language: DisplayLanguage): WholeScheduleShiftReadout {
  const day = dayOf(typed)
  if (current === null || day === null) return { holidayLine: '', isIdle: true }
  try {
    const shift = workingDayShiftOf(workingCalendarOf(schedule), current, day)
    const holidayLine = shift.isNewStartNonWorking
      ? wholeScheduleShiftFieldWord('holidayStartLine', language).replace('{typed}', dateText(typed)).replace('{start}', dateText(textOfDay(shift.toZero)))
      : ''
    return { holidayLine, isIdle: shift.workingDays === 0 }
  } catch (error) {
    if (error instanceof NoWorkingDayReached || error instanceof DaySpanTooWide) return { holidayLine: '', isIdle: true }
    throw error
  }
}

// Spec: FO-17, FR-159, WH-1, WH-2, WH-12, T-280, IMPS-754
// Why: settling the date only holds it (wholeScheduleShiftDraftStateMachine); the text-only Apply button carries no hint (WH-12).
/** @purity pure */
function wholeScheduleShiftField(schedule: ScheduleData, screen: ScreenSession['screen'], language: DisplayLanguage): PropertyField {
  const held = screen.currentWholeScheduleShiftDraftState
  const typed = held.kind === 'dateHeld' ? held.newStartDate : ''
  const current = earliestPlanStartDayOf(schedule.tasks ?? [])
  const readout = wholeScheduleShiftReadoutOf(schedule, current, typed, language)
  const currentLine = wholeScheduleShiftFieldWord('currentStart', language).replace('{date}', current === null ? NO_CURRENT_START : dateText(textOfDay(current)))
  const unit = wholeScheduleShiftFieldWord('newStartUnit', language)
  const apply = wholeScheduleShiftFieldWord('apply', language)
  return {
    row: WHOLE_SCHEDULE_SHIFT_ROW,
    ...partNamed(displayWords.wholeScheduleShiftField, 'name', language),
    text: '',
    isEditable: true,
    unit,
    readout: readoutLines([currentLine, readout.holidayLine]),
    controls: [
      settingsControl(WHOLE_SCHEDULE_SHIFT_DATE_KEY, 'date', typed, dateEntryWidthOf(false)),
      {
        ...settingsControl(WHOLE_SCHEDULE_SHIFT_ENTRY_KEY, 'text', '', widthOf(apply, null, SETTINGS_CONSTANTS.labelCoef)),
        press: apply,
        ...(readout.isIdle ? DISABLED_ENTRY : {}),
      },
    ],
  }
}

const READ_ONLY_WORDS = new Map(displayWords.readOnlySettings.map((entry) => [entry.part, entry.text]))

const SURFACE_WORDS = new Map(displayWords.surfaces.map((entry) => [entry.name, entry.heading]))

const TABLE_COLUMN_WORDS = new Map(
  [...displayWords.searchColumns, ...displayWords.resourceListColumns, ...displayWords.delayReportColumns].map((entry) => [entry.specTableRowId, entry.text]),
)

// Spec: IMPS-111
/** @purity pure */
function readOnlyWord(part: string, language: DisplayLanguage): string {
  return READ_ONLY_WORDS.get(part)?.[language] ?? NO_ENTRY_WORDS
}

type ReadOnlyShape =
  | 'visible'
  | 'overlaid'
  | 'monochrome'
  | 'filter'
  | 'percent'
  | 'dayWidth'
  | 'leftEdge'
  | 'topEdge'
  | 'count'
  | 'columns'
  | 'stack'
  | 'sort'

// Why: every dotted path into the generated DocumentSettings, so a read-only row reads only a key the beta schema holds.
// Trap: it distributes over a union (scrollPosition's two shapes) and stops at an array, which T-380 shows as a count.
type SettingPathOf<T> = T extends readonly unknown[]
  ? never
  : T extends object
    ? {
        [K in keyof T & string]-?: K | (NonNullable<T[K]> extends readonly unknown[] ? never : NonNullable<T[K]> extends object ? `${K}.${SettingPathOf<NonNullable<T[K]>>}` : never)
      }[keyof T & string]
    : never

type SettingPath = SettingPathOf<DocumentSettings>

// Why: `readAt` is T-380's key (the stored beta path); `key` is the dictionary key that names the row and gives its id.
interface ReadOnlyRow {
  readonly key: string
  readonly readAt: SettingPath
  readonly shape: ReadOnlyShape
  readonly namePart?: string
  readonly columns?: readonly string[]
}

interface ReadOnlyGroupRows {
  readonly group: string
  readonly section?: string
  readonly rows: readonly ReadOnlyRow[]
}

/** @purity pure */
function shaped(shape: ReadOnlyShape): (key: string, readAt: SettingPath) => ReadOnlyRow {
  return (key, readAt) => ({ key, readAt, shape })
}

const visibleRow = shaped('visible')

const CANVAS = 'scheduleCanvasElements'

type TableWindowName = keyof TableWindows

// Why: the keys every table window holds, read off the generated TableWindows type (T-380 RN-6..RN-8).
// Trap: keyof a union is only the shared keys; a window's own key (checkedTaskUids) comes in with its whole path.
type SharedTableWindowKey = keyof NonNullable<TableWindows[TableWindowName]> & string

type TableViewRow = Required<Pick<ReadOnlyRow, 'namePart'>> & ReadOnlyRow

// Why: a stored columnSort names its column by the stored name, which two tables may share (resourceNames),
// so the sort row looks the name up among its own table's columns only (T-380 RN-6: that table's heading word).
const TABLE_WINDOW_COLUMNS: Readonly<Record<TableWindowName, readonly string[]>> = {
  searchWindow: displayWords.searchColumns.map((entry) => entry.specTableRowId),
  resourceListWindow: displayWords.resourceListColumns.map((entry) => entry.specTableRowId),
  delayDiagnosisReportWindow: displayWords.delayReportColumns.map((entry) => entry.specTableRowId),
}

/** @purity pure */
function sharedRow(key: string, readAt: SharedTableWindowKey, shape: ReadOnlyShape, namePart: string) {
  return (tableWindow: TableWindowName): TableViewRow => ({
    key,
    readAt: `tableWindows.${tableWindow}.${readAt}`,
    shape,
    namePart,
    columns: TABLE_WINDOW_COLUMNS[tableWindow],
  })
}

// Spec: T-380, RN-6, RN-7, RN-8
// Why: `key` keeps the row id the panel has always carried (tableViews.<table>.<key>); the value is read at T-380's path.
/** @purity pure */
function tableViewRows(table: string, tableWindow: TableWindowName, own: readonly TableViewRow[]): readonly ReadOnlyRow[] {
  const [checked, ...extra] = own
  const rows = [
    sharedRow('isScheduleFilterApplied', 'isScheduleFilteredByChecks', 'filter', 'scheduleFilter')(tableWindow),
    ...(checked === undefined ? [] : [checked]),
    ...extra,
    sharedRow('columnFilters', 'columnFilters', 'columns', 'columnFilters')(tableWindow),
    sharedRow('sort', 'columnSort', 'sort', 'sortOrder')(tableWindow),
  ]
  return rows.map((row) => ({ ...row, key: `tableViews.${table}.${row.key}` }))
}

/** @purity pure */
function shownTasks(tableWindow: 'searchWindow' | 'delayDiagnosisReportWindow'): TableViewRow {
  return { key: 'shownTaskUids', readAt: `tableWindows.${tableWindow}.checkedTaskUids`, shape: 'count', namePart: 'shownTasks' }
}

// Spec: T-380, IMPS-117
const READ_ONLY_GROUPS: readonly ReadOnlyGroupRows[] = [
  {
    group: 'groupShowHide',
    rows: [
      visibleRow('isPlanVisible', `${CANVAS}.isPlanBarVisible`),
      visibleRow('isActualVisible', `${CANVAS}.isActualBarVisible`),
      visibleRow('isProgressMarkerVisible', `${CANVAS}.isProgressStatusMarkVisible`),
      visibleRow('isDependencyVisible', `${CANVAS}.isDependencyLineVisible`),
      visibleRow('isProgressLineVisible', `${CANVAS}.isProgressLineVisible`),
      shaped('overlaid')('isBaselineVisible', `${CANVAS}.isBaselineOutlineVisible`),
    ],
  },
  {
    group: 'groupLabels',
    rows: [
      visibleRow('isAssigneeVisible', `${CANVAS}.isAssigneeLabelVisible`),
      visibleRow('isPercentCompleteVisible', `${CANVAS}.isPercentCompleteLabelVisible`),
      visibleRow('isPlanDatesVisible', `${CANVAS}.isPlanDatesVisible`),
    ],
  },
  {
    group: 'groupView',
    rows: [
      shaped('dayWidth')('zoomX', 'dayWidthPx'),
      shaped('percent')('zoomY', 'verticalZoom.ratio'),
      // Why: one row each, the date with its place in the day and the task group with its place in it (JDG-2469).
      { key: 'leftEdgeDay', readAt: 'scrollPosition.leftEdgeDay', shape: 'leftEdge', namePart: 'viewLeftEdge' },
      { key: 'topEdgeTaskGroupId', readAt: 'scrollPosition.topEdgeTaskGroupId', shape: 'topEdge', namePart: 'viewTopEdge' },
      shaped('count')('pinnedTaskGroupIds', 'pinnedTaskGroupIds'),
    ],
  },
  {
    group: 'groupGridLinesAndColor',
    rows: [
      visibleRow('isDateGridLinesVisible', `${CANVAS}.isDateGridLinesVisible`),
      visibleRow('isGroupGridLinesVisible', `${CANVAS}.isTaskGroupGridLinesVisible`),
      shaped('monochrome')('isThemeMonochrome', 'isThemeMonochrome'),
    ],
  },
  // Why: the ruler's font size and band height are derived from the font size step, not stored (JDG-3294),
  // so RN-5 keeps only the stack direction; a row read from an absent key would print NaN.
  { group: 'groupRulerAndStack', rows: [shaped('stack')('stackDirection', 'taskPlacementDirection')] },
  { group: 'groupTableViews', section: 'Search Window', rows: tableViewRows('searchPanel', 'searchWindow', [shownTasks('searchWindow')]) },
  {
    group: 'groupTableViews',
    section: iconRoster.uiPartNames['U-49'],
    rows: tableViewRows('resourceList', 'resourceListWindow', [
      { key: 'shownResourceUids', readAt: 'tableWindows.resourceListWindow.checkedResourceUids', shape: 'count', namePart: 'shownResources' },
      { key: 'isUnassignedShown', readAt: 'tableWindows.resourceListWindow.isUnassignedChecked', shape: 'visible', namePart: 'unassignedRow' },
    ]),
  },
  {
    group: 'groupTableViews',
    section: 'Delay Diagnosis Report',
    rows: tableViewRows('delayDiagnosticsReport', 'delayDiagnosisReportWindow', [shownTasks('delayDiagnosisReportWindow')]),
  },
]

const PERCENT_SCALE = 100

const PIXEL_DECIMALS_SCALE = 100

const PERCENT_SLOT = '{percent}'

const NAME_OF_GROUP_SLOT = '{name}'

const COLUMN_SLOT = '{column}'

const CLOCK_DIGITS = 2

/** @purity pure */
function counted(part: string, n: number, language: DisplayLanguage): string {
  return readOnlyWord(part, language).replace(COUNT_SLOT, String(n))
}

/** @purity pure */
function percentText(ratio: number, language: DisplayLanguage): string {
  return counted('percent', Math.round(ratio * PERCENT_SCALE), language)
}

/** @purity pure */
function clockOfDay(ratio: number): string {
  const minutes = Math.round(ratio * MINUTES_PER_ELAPSED_DAY)
  const pad = (n: number): string => String(n).padStart(CLOCK_DIGITS, '0')
  return `${pad(Math.floor(minutes / MINUTES_PER_HOUR))}:${pad(minutes % MINUTES_PER_HOUR)}`
}

/** @purity pure */
function lengthOf(value: unknown): number {
  return Array.isArray(value) ? value.length : 0
}

/** @purity pure */
function sortText(value: unknown, columns: readonly string[], language: DisplayLanguage): string {
  if (value === null || typeof value !== 'object') return readOnlyWord('defaultOrder', language)
  const sort = value as { readonly column: string; readonly direction: string }
  const row = columns.find((one) => storedColumnOf(one) === sort.column) ?? sort.column
  const column = TABLE_COLUMN_WORDS.get(row)?.[language] ?? sort.column
  return readOnlyWord(sort.direction === 'descending' ? 'sortDescending' : 'sortAscending', language).replace(COLUMN_SLOT, column)
}

type ReadOnlyFormat = (value: unknown, schedule: ScheduleData, language: DisplayLanguage, settings: DocumentSettings, row: ReadOnlyRow) => string

// Spec: IMPS-118
/** @purity pure */
function leftEdgeText(settings: DocumentSettings, language: DisplayLanguage): string {
  const held = settings.scrollPosition
  if (held?.type !== 'fixed') return readOnlyWord('notSet', language)
  return `${dateText(held.leftEdgeDay)} ${clockOfDay(held.leftEdgeDayOffsetPercent / PERCENT_SCALE)}`
}

// Spec: IMPS-118
/** @purity pure */
function topEdgeText(settings: DocumentSettings, schedule: ScheduleData, language: DisplayLanguage): string {
  const held = settings.scrollPosition
  const group = held?.type === 'fixed' ? (schedule.taskGroups ?? []).find((one) => one.id === held.topEdgeTaskGroupId) : undefined
  if (group === undefined || held?.type !== 'fixed') return readOnlyWord('notSetFromTop', language)
  return readOnlyWord('groupFromTop', language)
    .replace(NAME_OF_GROUP_SLOT, () => taskGroupNameOf(schedule, group.id))
    .replace(PERCENT_SLOT, percentText(held.topEdgeTaskGroupOffsetPercent / PERCENT_SCALE, language))
}

/** @purity pure */
function either(onTrue: string, onFalse: string): ReadOnlyFormat {
  return (value, _schedule, language) => readOnlyWord(value === true ? onTrue : onFalse, language)
}

/** @purity pure */
function countOrNone(part: string): ReadOnlyFormat {
  return (value, _schedule, language) => (lengthOf(value) === 0 ? readOnlyWord('none', language) : counted(part, lengthOf(value), language))
}

// Why: one formatter per value shape, so no stored spelling (true, auto, a ratio, a T00:00:00) reaches the row.
const READ_ONLY_FORMATS: Readonly<Record<ReadOnlyShape, ReadOnlyFormat>> = {
  visible: either('shown', 'hidden'),
  overlaid: either('overlaid', 'notOverlaid'),
  monochrome: either('monochrome', 'color'),
  filter: either('filterOn', 'filterOff'),
  percent: (value, _schedule, language) => percentText(Number(value), language),
  // Why: T-380 RN-3 shows dayWidthPx itself in px to two decimals, not a ratio (JDG-3707, JDG-3292); Zoom to Fit leaves many more.
  dayWidth: (value, _schedule, language) => counted('pixels', Math.round(Number(value ?? settingDefaultOf<number>('dayWidthPx')) * PIXEL_DECIMALS_SCALE) / PIXEL_DECIMALS_SCALE, language),
  leftEdge: (_value, _schedule, language, settings) => leftEdgeText(settings, language),
  topEdge: (_value, schedule, language, settings) => topEdgeText(settings, schedule, language),
  count: countOrNone('itemCount'),
  columns: (value, schedule, language, settings, row) =>
    countOrNone(lengthOf(value) === 1 ? 'columnCountOne' : 'columnCount')(value, schedule, language, settings, row),
  stack: (value, _schedule, language) => readOnlyWord(value === 'topToBottom' ? 'stackDown' : 'stackUp', language),
  sort: (value, _schedule, language, _settings, row) => sortText(value, row.columns ?? [], language),
}

// Spec: IMPS-106, IMPS-111, IMPS-112, IMPS-113, IMPS-114, IMPS-115, IMPS-116, IMPS-98, IMPS-99
/** @purity pure */
function readOnlySettingsFields(settings: DocumentSettings, schedule: ScheduleData, language: DisplayLanguage): readonly PropertyField[] {
  return READ_ONLY_GROUPS.flatMap(/** @purity semi-pure-immutable */ (group) => {
    const section = group.section === undefined ? {} : { section: SURFACE_WORDS.get(group.section)?.[language] ?? group.section }
    const readOnlyGroup: PropertyFieldGroup = { key: group.group, name: readOnlyWord(group.group, language), ...section }
    return group.rows.map((row) => ({
      row: settingsWordOf(row.key)?.specTableRowId ?? row.key,
      ...(row.namePart === undefined ? settingsNamed(row.key, language) : partNamed(displayWords.readOnlySettings, row.namePart, language)),
      text: READ_ONLY_FORMATS[row.shape](valueAt(settings, row.readAt), schedule, language, settings, row),
      isEditable: false,
      controls: [],
      readOnlyGroup,
    }))
  })
}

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

const COLOR_FORM_OF_COLUMN: Readonly<Partial<Record<string, ColorForm>>> = {
  'grs.style.fill.color': 'fill',
  'style.fill.color': 'fill',
  'grs.style.stroke.color': 'outline',
  'style.stroke.color': 'outline',
  'style.font.color': 'outline',
  'style.color': 'band',
}

// Spec: CV-9, AT-58, FR-019
/** @purity pure */
function colorChoicesOf(key: PropertyFieldKey): readonly string[] | null {
  const entity = COLOR_HOLDER_ENTITIES[key.holder]
  if (entity === undefined) return null
  const place = betaPlaceOf(entity, key.column)
  if (place.isColor !== true) return null
  const names = place.isTaskGroupColor === true ? TASK_GROUP_PALETTE_NAMES : PALETTE_NAMES
  return place.offersTransparent === true ? [...names, TRANSPARENT] : names
}

const COLOR_HOLDER_ENTITIES: Readonly<Partial<Record<PropertyFieldKey['holder'], PanelEntity>>> = {
  taskVisual: 'TaskVisual',
  taskGroup: 'TaskGroup',
  commentBox: 'CommentBox',
  highlightBox: 'HighlightBox',
}

const PALETTE_NAMES: readonly string[] = (COLUMN_SHAPES.Color['name']?.choices ?? []).map(String)

// Spec: CV-9, AT-242
// Why: the beta TaskGroupColor is Color less black; the entity's isTaskGroupColor holds that one list (no copy here).
const TASK_GROUP_PALETTE_NAMES: readonly string[] = PALETTE_NAMES.filter((name) =>
  isTaskGroupColor({ type: 'palette', name }),
)

const HEX_PAINT = /^#[0-9a-f]{6}$/

// Trap: table T-294's generated spellings are lower case (dimgray); the beta palette names are camel case (dimGray).
/** @purity pure */
function paletteNameOf(spelling: string): string {
  return PALETTE_NAMES.find((name) => name.toLowerCase() === spelling) ?? spelling
}

// Spec: CV-9, T-294
const PALETTE_ORDER: readonly string[] = displayWords.colorNames.map((entry) => paletteNameOf(entry.spelling))

const COLOR_NAME_WORDS = new Map(displayWords.colorNames.map((entry) => [paletteNameOf(entry.spelling), entry.text]))

const COLOR_FIELD_WORDS = new Map(displayWords.colorField.map((entry) => [entry.part, entry.text]))

interface ColorLook {
  readonly hue: number
  readonly isDarkTheme: boolean
  readonly isMonochrome: boolean
  readonly language: DisplayLanguage
}

type ColorForm = Parameters<typeof swatchOf>[1]

// Why: the T-236 row each field's null draws; its hue column names the null theme or default.
const NULL_ROW_OF_FIELD: Readonly<Record<string, string>> = {
  'taskVisual.grs.style.fill.color': 'S-155',
  'taskVisual.grs.style.stroke.color': 'S-156',
  'taskGroup.style.color': 'S-164',
  'commentBox.style.stroke.color': 'S-312',
  'commentBox.style.fill.color': 'S-146',
  'commentBox.style.font.color': 'S-147',
  'highlightBox.style.stroke.color': 'S-312',
  'highlightBox.style.fill.color': 'S-155',
}

const TRANSPARENT_WORD_OF_COLUMN: Readonly<Partial<Record<string, string>>> = {
  'grs.style.fill.color': 'noFill',
  'style.fill.color': 'noFill',
  'style.color': 'noFill',
  'grs.style.stroke.color': 'noLine',
  'style.stroke.color': 'noLine',
}

// Why: a row follows the theme hue (its hue column is a circle) exactly when its color moves with
// the hue; read through colorOf, the one published reading of table T-236.
const HUES_APART: readonly [number, number] = [0, 180]

/** @purity pure */
function followsThemeHue(specTableRowId: string): boolean {
  const [one, other] = HUES_APART
  return [false, true].some((dark) => colorOf(specTableRowId, one, dark, false) !== colorOf(specTableRowId, other, dark, false))
}

/** @purity pure */
function colorWord(part: string, language: DisplayLanguage): string {
  return COLOR_FIELD_WORDS.get(part)?.[language] ?? ''
}

const VALUE_SLOT = '{value}'

// Spec: CV-9, CV-5, CV-7, IMPS-849
/** @purity pure */
function themeEntranceOf(form: ColorForm, nullRow: string | undefined, look: ColorLook): ColorEntrance {
  const isThemeNull = nullRow === undefined || followsThemeHue(nullRow)
  const paint =
    nullRow === undefined
      ? swatchOf(null, form, look.hue, look.isDarkTheme, look.isMonochrome).paint
      : colorOf(nullRow, look.hue, look.isDarkTheme, look.isMonochrome)
  return {
    glyph: colorWord('themeGlyph', look.language),
    hint: colorWord(isThemeNull ? 'themeHint' : 'defaultColor', look.language),
    paint,
    ink: inkOn(paint),
  }
}

// Spec: CV-9, CV-3, CV-7
// Why: the tooltip names the value drawn now, not the grayed paint, so monochrome still reads the chosen color.
/** @purity pure */
function customEntranceOf(stored: string | null, form: ColorForm, look: ColorLook): ColorEntrance {
  const glyph = colorWord('customGlyph', look.language)
  if (stored === null || !HEX_PAINT.test(stored)) {
    return { glyph, hint: colorWord('custom', look.language), paint: null, ink: '' }
  }
  const paint = swatchOf(stored, form, look.hue, look.isDarkTheme, look.isMonochrome).paint
  const value = swatchOf(stored, form, look.hue, look.isDarkTheme, false).paint.toUpperCase()
  return { glyph, hint: colorWord('customValue', look.language).replace(VALUE_SLOT, () => value), paint, ink: inkOn(paint) }
}

// Spec: CV-9, CV-4, CV-5, CV-7
/** @purity pure */
function withColorField(control: PropertyControl, look: ColorLook): PropertyControl {
  const forms: Readonly<Partial<Record<string, ColorForm>>> = COLOR_FORM_OF_COLUMN
  const form = forms[control.key.column]
  const offered = colorChoicesOf(control.key)
  if (control.kind !== 'color' || form === undefined || offered === null) return control
  const stored = control.text === '' ? null : control.text
  const custom = stored !== null && HEX_PAINT.test(stored) ? stored : null
  const order = PALETTE_ORDER
  const names = order.filter((name) => offered.includes(name))
  const customWord = colorWord('custom', look.language)
  const nullRow = NULL_ROW_OF_FIELD[`${control.key.holder}.${control.key.column}`]
  const transparentPart = TRANSPARENT_WORD_OF_COLUMN[control.key.column]
  const values = ['', ...names, ...(custom === null || stored === null ? [] : [stored])]
  // Why: the color input is seeded with a value to choose, not a swatch, so it keeps
  // the hue while monochrome is on; CV-7 grays only what is painted.
  const drawn = swatchOf(stored, form, look.hue, look.isDarkTheme, false).paint
  const swatches = values.map((value) =>
    swatchOf(value === '' ? null : value, form, look.hue, look.isDarkTheme, look.isMonochrome),
  )
  return {
    ...control,
    choices: values.map((value) =>
      value === stored && custom !== null ? customWord : (COLOR_NAME_WORDS.get(value)?.[look.language] ?? ''),
    ),
    choiceValues: values,
    color: {
      swatches: swatches.map((one) => one.paint),
      inks: swatches.map((one) => one.ink),
      customWord,
      customValue: custom ?? (HEX_PAINT.test(drawn) ? drawn : ''),
      names: order.map((name) => ({ name, isOffered: names.includes(name) })),
      theme: themeEntranceOf(form, nullRow, look),
      custom: customEntranceOf(stored, form, look),
      ...(transparentPart === undefined || !names.includes(TRANSPARENT)
        ? {}
        : { transparentWord: colorWord(transparentPart, look.language) }),
      transparentName: TRANSPARENT,
    },
  }
}

// Spec: CV-9, FR-006
/** @purity pure */
function withColorFields(fields: readonly PropertyField[], look: ColorLook): readonly PropertyField[] {
  return fields.map((field) => ({ ...field, controls: field.controls.map((one) => withColorField(one, look)) }))
}

// Why: keyed by column, so a box's outline width takes the same unit as a task's (CR-689 decision 11).
const UNIT_PART_OF_COLUMN: Readonly<Record<string, string>> = {
  'grs.style.stroke.widthPx': 'pxUnit',
  'style.stroke.widthPx': 'pxUnit',
  'style.font.sizePx': 'pxUnit',
  actualDuration: 'daysUnit',
}
const HINT_PART_OF_COLUMN: Readonly<Record<string, string>> = { resumeValid: 'resumeValidHint' }

// Spec: IMPS-53, IMPS-54
/** @purity pure */
function withFieldWords(fields: readonly PropertyField[], language: DisplayLanguage, isTimeOfDayVisible: boolean): readonly PropertyField[] {
  return fields.map(/** @purity semi-pure-immutable */ (field) => {
    const column: string = field.controls[0]?.key.column ?? ''
    const unitPart = isTimeOfDayVisible && TYPED_LENGTH_COLUMNS.includes(column) ? undefined : UNIT_PART_OF_COLUMN[column]
    const hintPart = HINT_PART_OF_COLUMN[column]
    // Why: PR-5 takes the date width even when the time of day drops its unit word (DFC-2870).
    const isActualLength = column === ACTUAL_LENGTH_ITEM
    if (unitPart === undefined && hintPart === undefined && !isActualLength) return field
    const hint = hintPart === undefined ? {} : { hint: PROPERTY_FIELD_WORDS.get(hintPart)?.[language] ?? '' }
    const sized = isActualLength
      ? { isSizedAsDate: true as const, widthInFontSizes: dateEntryWidthOf(isTimeOfDayVisible) }
      : {}
    return {
      ...field,
      ...(unitPart === undefined ? {} : { unit: PROPERTY_FIELD_WORDS.get(unitPart)?.[language] ?? '' }),
      controls: field.controls.map((control) => ({ ...control, ...hint, ...sized })),
    }
  })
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
      fields: settingsFields(settings, schedule, session.screen, language, readings),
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
  const described = fieldsOfSubject(schedule, subject, SETTINGS_CONSTANTS.labelCoef, language, placedTaskGroups, inTime)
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
    fields: fields ?? [],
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
  | 'PR-15'
  | 'PR-37'
  | 'PR-38'
  | 'PR-2'
  | 'PR-51'
  | 'PR-52'
  | 'PR-40'
  | 'PR-39'
  | 'PR-12'
// </generated>
