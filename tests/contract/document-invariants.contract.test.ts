// File: document-invariants.contract.test: Contract tests: the document invariants of table T-220.

import { describe, expect, it } from 'vitest'

import { bare, specTable, type SpecRow } from './spec-table'
import { spansOf } from './cr-710-w1-stage'
import { documentFromJson, grsJsonDocumentOf, type GrsJsonDocument } from '../../src/adapter/document-codec/document-codec'
import {
  blankTaskStyle,
  DEFAULT_CALENDAR_VALUES,
  scheduleViolations,
  type Assignment,
  type BaselineTask,
  type Calendar,
  type CommentBox,
  type Exception,
  type HighlightBox,
  type ImportOrigin,
  type InvariantKind,
  type Project,
  type Resource,
  type ScheduleData,
  type ScheduleViolation,
  type Task,
  type TaskGroup,
  type WeekDay,
} from '../../src/entity/document-model/schedule/schedule'
import {
  SETTINGS_BOUNDS,
  SETTINGS_CONSTANTS,
  SETTINGS_DEFAULTS,
  type DocumentSettings,
} from '../../src/entity/document-model/document-settings/document-settings'

const T220 = specTable('T-220')

// Why: a kind the table grows is absent from this map and kindOf throws, so the table cannot
// gain a kind without this file saying so.
const KIND_BY_COLUMN: Readonly<Record<string, InvariantKind>> = {
  '一意': 'unique',
  '参照': 'reference',
  '構造': 'structure',
  '組合せ': 'combination',
  '範囲': 'range',
}

/** @purity pure */
const kindOf = (column: string): InvariantKind => {
  const kind = KIND_BY_COLUMN[column]
  if (kind === undefined) {
    throw new Error(`table T-220 states a kind this test cannot read: ${JSON.stringify(column)}`)
  }
  return kind
}

interface Invariant {
  readonly id: string
  readonly kind: InvariantKind
}

const INVARIANTS: readonly Invariant[] = T220.rows.map((row) => ({
  id: row.id,
  kind: kindOf(row.by['種別'] ?? ''),
}))

// Spec: IMPS-2435, IMPS-2436
// Why: GRS holds no taskGroupTree and no taskGroupDisplaySettings, so these rows are judged while the file is read (CR-1003).
const ROWS_OF_THE_FILE: Readonly<Record<string, (file: GrsJsonDocument) => GrsJsonDocument>> = {
  'IV-26': (file) => ({ ...file, scheduleData: { ...file.scheduleData, taskGroupTree: [{ taskGroupId: GROUP_ONE_ID }] } }),
  'IV-27': (file) => ({ ...file, scheduleData: { ...file.scheduleData, taskGroupTree: [...(file.scheduleData.taskGroupTree ?? []), { taskGroupId: MISSING_GROUP_ID }] } }),
  'IV-28': (file) => ({ ...file, documentSettings: { ...file.documentSettings, taskGroupDisplaySettings: [{ taskGroupId: MISSING_GROUP_ID, minHeightPx: 80 }] } }),
}

const FILE_ONLY_FOREIGN_KEYS: readonly string[] = ['TaskGroupTreeNode.taskGroupId']

const KIND_BY_ROW: Readonly<Record<string, InvariantKind>> = INVARIANTS.reduce<
  Record<string, InvariantKind>
>((all, one) => {
  all[one.id] = one.kind
  return all
}, {})

// Why: IV-1 and IV-2 reach their material through the key column of T-058, so the sweeps below
// break every column the table marks; one broken column proves only that column.
const T058 = specTable('T-058')

const HEADING_ENTITY = 'エンティティ'
const HEADING_COLUMN = '列'
const HEADING_KEY = '鍵'

/** @purity pure */
const memberOf = (row: SpecRow): string =>
  `${bare(row.by[HEADING_ENTITY] ?? '')}.${bare(row.by[HEADING_COLUMN] ?? '')}`

// Why: two separators are accepted because T-220 and T-058 punctuate the compound key differently.
/** @purity pure */
const keyMarksOf = (row: SpecRow): readonly string[] =>
  bare(row.by[HEADING_KEY] ?? '')
    .split(/[,/]/)
    .map((mark) => mark.trim())

/** @purity pure */
const columnsMarked = (mark: string): readonly string[] =>
  T058.rows.filter((row) => keyMarksOf(row).includes(mark)).map(memberOf)

const PRIMARY_KEY_COLUMNS = columnsMarked('PK')
const FOREIGN_KEY_COLUMNS = columnsMarked('FK')

// Why: DR-1 binds three groups into a Document, but the signature takes the schedule and the
// presentation group separately, so the cases carry the same two.
interface DocumentUnderTest {
  readonly schedule: ScheduleData
  readonly settings: DocumentSettings
}

// Why: AT-51 types the column as a UUID, so the cases use one; the number only keeps them apart.
/** @purity pure */
const uuidOf = (n: number): string => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`

/** @purity pure */
const settingsOf = (over: Readonly<Record<string, unknown>> = {}): DocumentSettings => {
  const out: Record<string, unknown> = {}
  for (const [key, value] of Object.entries({ ...SETTINGS_DEFAULTS, ...over })) {
    const dot = key.indexOf('.')
    if (dot < 0) {
      out[key] = value
      continue
    }
    const head = key.slice(0, dot)
    const nest = { ...((out[head] as Record<string, unknown>) ?? {}) }
    nest[key.slice(dot + 1)] = value
    out[head] = nest
  }
  return out as unknown as DocumentSettings
}

const SETTINGS = settingsOf()

// Why: the day type is the key of a week day only inside its calendar, so the roster gives one row per day type.
/** @purity pure */
const workedWeekDays = (): readonly WeekDay[] =>
  DEFAULT_CALENDAR_VALUES['S-106'].map((dayType) => ({
    dayType: dayType as WeekDay['dayType'],
    dayWorking: true,
  }))

const CALENDAR_UID = 1

const CALENDAR: Calendar = {
  uid: CALENDAR_UID,
  isBaseCalendar: true,
  weekDays: workedWeekDays(),
}

const SIX_SPANS = spansOf(
  ['01:00', '02:00'],
  ['03:00', '04:00'],
  ['05:00', '06:00'],
  ['07:00', '08:00'],
  ['09:00', '10:00'],
  ['11:00', '12:00'],
)

const calendarWithMonday = (workingTimes: ReturnType<typeof spansOf>): Calendar => ({
  ...CALENDAR,
  weekDays: workedWeekDays().map((day, i) => (i === 0 ? { ...day, workingTimes } : day)),
})

const calendarWithException = (workingTimes: ReturnType<typeof spansOf>): Calendar => ({
  ...CALENDAR,
  exceptions: [{ ...EXCEPTION_ONE, dayWorking: true, workingTimes }],
})

const PROJECT: Project = {
  // Why: naming the calendar keeps the IV-17 case honest: it breaks the resolved one (FR-054).
  calendarUid: CALENDAR_UID,
}

// Why: IV-15 weighs each import origin against this count.
const MSPDI_IMPORT_COUNT = 3

const TASK_A_UID = 101
const TASK_B_UID = 102

const GROUP_ONE_ID = uuidOf(1)
const GROUP_TWO_ID = uuidOf(2)

// Why: IV-15 weighs this against ScheduleData.documentMergeCount, so the two are equal: the boundary the row admits.
const ORIGIN: ImportOrigin = {
  sourceTaskUid: 7,
  importSessionId: uuidOf(31),
  documentMergeCountWhenLastIncluded: MSPDI_IMPORT_COUNT,
}

const TASK_A: Task = {
  uid: TASK_A_UID,
  name: 'first',
  start: '2026-01-05T00:00:00',
  finish: '2026-01-09T00:00:00',
  siblingIndex: 0,
  grs: { style: blankTaskStyle(false), taskGroupId: GROUP_ONE_ID, importOrigin: ORIGIN },
}

const TASK_B: Task = {
  uid: TASK_B_UID,
  name: 'second',
  start: '2026-01-12T00:00:00',
  finish: '2026-01-16T00:00:00',
  parentTaskUid: TASK_A_UID,
  siblingIndex: 0,
  grs: { style: blankTaskStyle(false), taskGroupId: GROUP_TWO_ID },
  predecessorLinks: [
    { predecessorUid: TASK_A_UID, type: 1 },
  ],
}

/** @purity pure */
const withGrs = (task: Task, grs: Partial<Task['grs']>): Task => ({ ...task, grs: { ...task.grs, ...grs } })

/** @purity pure */
const withoutGrsKey = (task: Task, key: 'style' | 'taskGroupId'): Task => {
  const { [key]: _dropped, ...grs } = task.grs
  return { ...task, grs } as unknown as Task
}

const GROUP_ONE: TaskGroup = {
  id: GROUP_ONE_ID,
  name: 'task group one',
  siblingIndex: 0,
}

const GROUP_TWO: TaskGroup = {
  ...GROUP_ONE,
  id: GROUP_TWO_ID,
  parentTaskGroupId: GROUP_ONE_ID,
  name: 'task group two',
}

const RESOURCE_UID = 201

const RESOURCE: Resource = {
  uid: RESOURCE_UID,
  name: 'someone',
}

const ASSIGNMENT: Assignment = {
  uid: 301,
  taskUid: TASK_A_UID,
  resourceUid: RESOURCE_UID,
}

const SCHEDULE: ScheduleData = {
  scheduleDataTimeZone: { utcOffset: '+00:00' },
  sourceFormat: 'grs',
  importedTopTaskOutlineLevel: 1,
  documentMergeCount: MSPDI_IMPORT_COUNT,
  highestIssuedUid: 400,
  project: PROJECT,
  calendars: [CALENDAR],
  tasks: [TASK_A, TASK_B],
  resources: [RESOURCE],
  assignments: [ASSIGNMENT],
  taskGroups: [GROUP_ONE, GROUP_TWO],
}

const SOUND: DocumentUnderTest = { schedule: SCHEDULE, settings: SETTINGS }

/** @purity pure */
const withSchedule = (part: Partial<ScheduleData>): DocumentUnderTest => ({
  ...SOUND,
  schedule: { ...SCHEDULE, ...part },
})

// Why: an empty list is not written (R1 of the GRS JSON mapping), so a list emptied is a key left out.
/** @purity pure */
const withoutKeys = (keys: readonly (keyof ScheduleData)[], part: Partial<ScheduleData> = {}): DocumentUnderTest => ({
  ...SOUND,
  schedule: {
    ...(Object.fromEntries(
      Object.entries(SCHEDULE).filter(([key]) => !(keys as readonly string[]).includes(key)),
    ) as unknown as ScheduleData),
    ...part,
  },
})

/** @purity pure */
const withSettings = (part: Readonly<Record<string, unknown>>): DocumentUnderTest => ({
  ...SOUND,
  settings: settingsOf(part),
})

// Why: derived from the floor the settings carry rather than typed, so moving S-119 moves this case.
/** @purity pure */
const beforeAcceptedDates = (): string =>
  `${Number(SETTINGS_CONSTANTS.importMinDate.slice(0, 4)) - 1}-01-01T00:00:00`

// Why: read from the bound the settings carry rather than typed, so moving the ceiling moves this case.
/** @purity pure */
const shownDepthCeiling = (): number => {
  const token = SETTINGS_BOUNDS['verticalZoom.automaticallyShownDepth']?.maxExpression?.[0] as { readonly num?: number } | undefined
  if (token?.num === undefined) throw new Error('verticalZoom.automaticallyShownDepth names no ceiling of another row')
  return token.num
}

// Why: S-125 counts the depth from the root, so the chain is one link longer than the bound and only IV-5 breaks.
/** @purity pure */
const overDeepGroups = (): readonly TaskGroup[] => {
  const links: TaskGroup[] = []
  for (let depth = 1; depth <= SETTINGS_CONSTANTS.maxGroupDepth + 1; depth += 1) {
    links.push({
      id: uuidOf(100 + depth),
      ...(depth === 1 ? {} : { parentTaskGroupId: uuidOf(100 + depth - 1) }),
      name: `link ${depth}`,
      siblingIndex: 100 + depth,
    })
  }
  return links
}

// Why: these lists are absent from the sound document, but T-058 marks a key column in each,
// so the sweeps need a row in them.

const EXCEPTION_ONE: Exception = {}

const COMMENT_BOX_ONE: CommentBox = {
  id: uuidOf(11),
  style: { fill: { color: { type: 'theme' } }, font: { color: { type: 'theme' }, sizePx: SETTINGS_CONSTANTS.fontMinPx } },
  leaderTarget: { type: 'freePoint', dateTime: TASK_A.start, taskGroupId: GROUP_ONE_ID, taskGroupTopOffsetPercent: 0 },
  bodyOffsetPx: { dx: 0, dy: 0 },
}

const HIGHLIGHT_BOX_ONE: HighlightBox = {
  id: uuidOf(21),
  style: { fill: { color: { type: 'theme' } } },
  firstDay: TASK_A.start.slice(0, 10),
  lastDay: TASK_A.finish.slice(0, 10),
  firstTaskGroupId: GROUP_ONE_ID,
  lastTaskGroupId: GROUP_ONE_ID,
}

const BASELINE_ONE: BaselineTask = {
  uid: TASK_A_UID,
  start: TASK_A.start,
  finish: TASK_A.finish,
}

const MISSING_UID = 999

const MISSING_GROUP_ID = uuidOf(999)

const BREACH: Readonly<Record<string, () => DocumentUnderTest>> = {
  // Why: Resource is used because no other invariant looks at it, so the breach is one row wide.
  'IV-1': () => withSchedule({ resources: [RESOURCE, { ...RESOURCE, name: 'another' }] }),

  'IV-2': () => withSchedule({ assignments: [{ ...ASSIGNMENT, resourceUid: 999 }] }),

  'IV-3': () => withSettings({ pinnedTaskGroupIds: [uuidOf(999)] }),

  'IV-29': () => withSettings({ pinnedTaskGroupIds: [GROUP_ONE_ID, GROUP_ONE_ID] }),

  'IV-4': () =>
    withSchedule({
      tasks: [{ ...TASK_A, parentTaskUid: TASK_B_UID }, TASK_B],
    }),

  'IV-5': () => withSchedule({ taskGroups: [GROUP_ONE, GROUP_TWO, ...overDeepGroups()] }),

  // Why: IV-5 may be answered alongside, since a ring has no depth to compare against S-125;
  // the assertion asks only that IV-18 is among the answers.
  'IV-18': () =>
    withSchedule({
      taskGroups: [{ ...GROUP_ONE, parentTaskGroupId: GROUP_TWO_ID }, GROUP_TWO],
    }),

  'IV-6': () => withSchedule({ tasks: [TASK_A, withoutGrsKey(TASK_B, 'taskGroupId')] }),

  'IV-23': () => withSchedule({ tasks: [TASK_A, withoutGrsKey(TASK_B, 'style')] }),

  // Why: calendarUid is left out too so IV-2 is not raised alongside; FR-054 then resolves the
  // default calendar of T-209, which is worked, so IV-17 is not raised either.
  'IV-7': () => withoutKeys(['calendars'], { project: {} }),

  // Why: every weekday the calendar has is switched off (FR-088), not none carried: a calendar with
  // no weekday rows reads two ways under IV-17, and this breaks under either.
  'IV-17': () =>
    withSchedule({
      calendars: [
        { ...CALENDAR, weekDays: workedWeekDays().map((day) => ({ ...day, dayWorking: false })) },
      ],
    }),

  // Why: retired by JDG-3315 (CR-851): the unnamed task group row left table T-220, and its breach case with it.

  'IV-9': () =>
    withSchedule({
      tasks: [withGrs(TASK_A, { style: { taskShape: 'rectangle' } }), TASK_B],
    }),

  'IV-10': () =>
    withSchedule({
      tasks: [{ ...TASK_A, start: TASK_A.finish, finish: TASK_A.start }, TASK_B],
    }),

  // Why: finish is required (AT-29), so the Task left without one is cast; the row judges it all the same.
  'IV-11': () => {
    const { finish: _finish, ...unfinished } = withGrs(TASK_A, { startSlopeElapsedMinutes: 1440 })
    return withSchedule({ tasks: [unfinished as unknown as Task, TASK_B] })
  },

  // Why: the slopes overshoot the span by two orders of magnitude, so no reading of the span
  // (calendar or working days, ends counted or not) leaves them inside it.
  'IV-12': () =>
    withSchedule({
      tasks: [withGrs(TASK_A, { startSlopeElapsedMinutes: 100 * 1440, finishSlopeElapsedMinutes: 100 * 1440 }), TASK_B],
    }),

  'IV-14': () => withSchedule({ tasks: [{ ...TASK_A, start: beforeAcceptedDates() }, TASK_B] }),

  'IV-15': () =>
    withSchedule({
      tasks: [
        withGrs(TASK_A, { importOrigin: { ...ORIGIN, documentMergeCountWhenLastIncluded: MSPDI_IMPORT_COUNT + 1 } }),
        TASK_B,
      ],
    }),

  // Why: this breaks the date half of IV-19 (REVERSED breaks the group half); the ids stay sound and the
  // dates inside T-214, so no IV-2 or IV-14 is raised; FR-019 leaves typed or imported values as the material.
  'IV-19': () =>
    withSchedule({
      highlightBoxes: [
        {
          ...HIGHLIGHT_BOX_ONE,
          firstDay: TASK_A.finish.slice(0, 10),
          lastDay: TASK_A.start.slice(0, 10),
          firstTaskGroupId: GROUP_ONE_ID,
          lastTaskGroupId: GROUP_TWO_ID,
        },
      ],
    }),

  'IV-16': () => withSettings({ 'verticalZoom.automaticallyShownDepth': shownDepthCeiling() + 1 }),

  // Why: every list that leans on a task group or a task goes too, or IV-2 and IV-6 would
  // be raised alongside; IV-20 is then the only row left to break.
  'IV-20': () => withoutKeys(['taskGroups', 'tasks', 'assignments']),

  'IV-21': () =>
    withSchedule({
      tasks: [{ ...TASK_A, actualStart: TASK_A.start, actualStop: '2026-01-01T00:00:00' }, TASK_B],
    }),

  'IV-24': () => withSchedule({ calendars: [calendarWithMonday(SIX_SPANS)] }),

  // Why: read as the browser reads it, so outer blanks, an inner tab and upper case still run the script.
  'IV-25': () => withSchedule({ tasks: [{ ...TASK_A, hyperlinkAddress: ' Java\tScript:alert(1)' }, TASK_B] }),

  // Why: a Task that is not a milestone takes a task shape and no milestone shape (AT-100, AT-101).
  'IV-22': () =>
    withSchedule({
      tasks: [withGrs(TASK_A, { style: blankTaskStyle(true) }), TASK_B],
    }),
}

const IV_21_OUTSIDE: Readonly<Record<string, () => DocumentUnderTest>> = {
  'a last day whose counted length is 0': () =>
    withSchedule({
      tasks: [{ ...TASK_A, actualStart: TASK_A.start, actualStop: '2026-01-04T00:00:00' }, TASK_B],
    }),

  'no actualStart': () =>
    withSchedule({
      tasks: [{ ...TASK_A, actualStop: '2026-01-02T00:00:00' }, TASK_B],
    }),
}

/** @purity pure */
const breachOf = (id: string): DocumentUnderTest => {
  const build = BREACH[id]
  if (build === undefined) throw new Error(`no case breaks table T-220 row ${id}`)
  return build()
}

/** @purity pure */
const listed = (found: readonly ScheduleViolation[]): string =>
  found.length === 0 ? 'nothing' : found.map((one) => `${one.row}/${one.kind}`).join(', ')

// Why: IV-1 and IV-2 point at the key column of T-058, and one case per row passes an answer that
// hard-codes that column; these sweeps break every column that table marks.

interface Probe {
  readonly row: string
  readonly member: string
  readonly document: () => DocumentUnderTest
}

const OUT_OF_REACH: readonly string[] = []

// Why: keyed the way memberOf spells the rows of T-058, so the roster is checked against the table.
const REPEATED: Readonly<Record<string, () => DocumentUnderTest>> = {
  'Task.uid': () => withSchedule({ tasks: [TASK_A, TASK_B, { ...TASK_B, name: 'copy' }] }),

  'TaskGroup.id': () =>
    withSchedule({ taskGroups: [GROUP_ONE, GROUP_TWO, { ...GROUP_TWO, siblingIndex: 3 }] }),

  'Calendar.uid': () =>
    withSchedule({ calendars: [CALENDAR, { ...CALENDAR, isBaseCalendar: false }] }),

  'Resource.uid': () => withSchedule({ resources: [RESOURCE, { ...RESOURCE, name: 'another' }] }),

  'Assignment.uid': () =>
    withSchedule({ assignments: [ASSIGNMENT, { ...ASSIGNMENT, taskUid: TASK_B_UID }] }),

  'CommentBox.id': () =>
    withSchedule({ commentBoxes: [COMMENT_BOX_ONE, { ...COMMENT_BOX_ONE }] }),

  'HighlightBox.id': () =>
    withSchedule({ highlightBoxes: [HIGHLIGHT_BOX_ONE, { ...HIGHLIGHT_BOX_ONE }] }),

  'BaselineTask.uid': () =>
    withSchedule({ baselineTasks: [BASELINE_ONE, { ...BASELINE_ONE, name: 'copy' }] }),
}

// Why: a passthrough element needs some MSPDI content; the name is one the partner writes.
const PASSTHROUGH_ELEMENT = { Name: 'kept' }

const DANGLING: Readonly<Record<string, () => DocumentUnderTest>> = {
  'ScheduleData.passthroughCalendars.precedingCalendarUid': () =>
    withSchedule({ passthroughCalendars: [{ precedingCalendarUid: MISSING_UID, mspdiElement: PASSTHROUGH_ELEMENT }] }),

  'ScheduleData.passthroughTasks.precedingTaskUid': () =>
    withSchedule({ passthroughTasks: [{ precedingTaskUid: MISSING_UID, mspdiElement: PASSTHROUGH_ELEMENT }] }),

  'ScheduleData.passthroughResources.precedingResourceUid': () =>
    withSchedule({ passthroughResources: [{ precedingResourceUid: MISSING_UID, mspdiElement: PASSTHROUGH_ELEMENT }] }),

  'ScheduleData.passthroughAssignments.precedingAssignmentUid': () =>
    withSchedule({
      passthroughAssignments: [{ precedingAssignmentUid: MISSING_UID, mspdiElement: PASSTHROUGH_ELEMENT }],
    }),

  'Project.calendarUid': () => withSchedule({ project: { ...PROJECT, calendarUid: MISSING_UID } }),

  'Task.parentTaskUid': () =>
    withSchedule({ tasks: [TASK_A, { ...TASK_B, parentTaskUid: MISSING_UID }] }),

  'Task.grs.taskGroupId': () =>
    withSchedule({ tasks: [TASK_A, withGrs(TASK_B, { taskGroupId: MISSING_GROUP_ID })] }),

  // Why: a predecessor link is nested under its successor (DF-4), so the one the sound document carries is bent.
  'PredecessorLink.predecessorUid': () =>
    withSchedule({
      tasks: [
        TASK_A,
        {
          ...TASK_B,
          predecessorLinks: (TASK_B.predecessorLinks ?? []).map((one) => ({
            ...one,
            predecessorUid: MISSING_UID,
          })),
        },
      ],
    }),

  'TaskGroup.parentTaskGroupId': () =>
    withSchedule({ taskGroups: [GROUP_ONE, { ...GROUP_TWO, parentTaskGroupId: MISSING_GROUP_ID }] }),

  'TaskGroup.representativeTaskUid': () =>
    withSchedule({
      taskGroups: [{ ...GROUP_ONE, representativeTaskUid: MISSING_UID }, GROUP_TWO],
    }),

  'Calendar.baseCalendarUid': () =>
    withSchedule({ calendars: [{ ...CALENDAR, baseCalendarUid: MISSING_UID }] }),

  'Resource.calendarUid': () =>
    withSchedule({ resources: [{ ...RESOURCE, calendarUid: MISSING_UID }] }),

  'Assignment.taskUid': () =>
    withSchedule({ assignments: [{ ...ASSIGNMENT, taskUid: MISSING_UID }] }),

  'Assignment.resourceUid': () =>
    withSchedule({ assignments: [{ ...ASSIGNMENT, resourceUid: MISSING_UID }] }),

  'LeaderTarget.taskGroupId': () =>
    withSchedule({
      commentBoxes: [
        {
          ...COMMENT_BOX_ONE,
          leaderTarget: { type: 'freePoint', dateTime: TASK_A.start, taskGroupId: MISSING_GROUP_ID, taskGroupTopOffsetPercent: 0 },
        },
      ],
    }),

  'LeaderTarget.taskUid': () =>
    withSchedule({
      commentBoxes: [
        {
          ...COMMENT_BOX_ONE,
          leaderTarget: { type: 'task', taskUid: MISSING_UID, snapPart: 'planBar', snapPoint: 'topMiddle' },
        },
      ],
    }),

  'LeaderTarget.highlightBoxId': () =>
    withSchedule({
      commentBoxes: [
        {
          ...COMMENT_BOX_ONE,
          leaderTarget: { type: 'highlightBox', highlightBoxId: MISSING_GROUP_ID, snapPoint: 'topMiddle' },
        },
      ],
    }),

  'HighlightBox.firstTaskGroupId': () =>
    withSchedule({ highlightBoxes: [{ ...HIGHLIGHT_BOX_ONE, firstTaskGroupId: MISSING_GROUP_ID }] }),

  'HighlightBox.lastTaskGroupId': () =>
    withSchedule({ highlightBoxes: [{ ...HIGHLIGHT_BOX_ONE, lastTaskGroupId: MISSING_GROUP_ID }] }),
}

// Why: this breaks the group half of IV-19, so an answer that judged only the dates fails;
// GROUP_TWO is the child of GROUP_ONE, so naming it the first puts the first below the last.
const REVERSED: Readonly<Record<string, () => DocumentUnderTest>> = {
  'HighlightBox.firstTaskGroupId': () =>
    withSchedule({
      highlightBoxes: [
        {
          ...HIGHLIGHT_BOX_ONE,
          firstDay: TASK_A.start.slice(0, 10),
          lastDay: TASK_A.finish.slice(0, 10),
          firstTaskGroupId: GROUP_TWO_ID,
          lastTaskGroupId: GROUP_ONE_ID,
        },
      ],
    }),
}

// Spec: IV-24
const BAD_WORKING_TIMES: Readonly<Record<string, () => DocumentUnderTest>> = {
  'a weekday span that ends before it starts': () =>
    withSchedule({ calendars: [calendarWithMonday(spansOf(['17:00', '08:00']))] }),

  'a weekday span that starts where it ends': () =>
    withSchedule({ calendars: [calendarWithMonday(spansOf(['08:00', '08:00']))] }),

  'two weekday spans that overlap': () =>
    withSchedule({ calendars: [calendarWithMonday(spansOf(['08:00', '13:00'], ['12:00', '17:00']))] }),

  'an exception day with six spans': () => withSchedule({ calendars: [calendarWithException(SIX_SPANS)] }),

  'an exception day span that ends before it starts': () =>
    withSchedule({ calendars: [calendarWithException(spansOf(['17:00', '08:00']))] }),

  'two exception day spans that overlap': () =>
    withSchedule({ calendars: [calendarWithException(spansOf(['08:00', '13:00'], ['12:00', '17:00']))] }),
}

// Spec: IV-10
const REVERSED_BY_THE_CLOCK: Readonly<Record<string, () => DocumentUnderTest>> = {
  'the same day, finish at 08:00 and start at 17:00': () =>
    withSchedule({ tasks: [{ ...TASK_A, start: '2026-01-05T17:00:00', finish: '2026-01-05T08:00:00' }, TASK_B] }),

  'the same day, finish one minute before the start': () =>
    withSchedule({ tasks: [{ ...TASK_A, start: '2026-01-05T08:01:00', finish: '2026-01-05T08:00:00' }, TASK_B] }),
}

// Spec: IV-14
const UNREADABLE_TIMES: Readonly<Record<string, () => DocumentUnderTest>> = {
  'an hour that does not exist': () =>
    withSchedule({ tasks: [{ ...TASK_A, start: '2026-01-05T25:00:00' }, TASK_B] }),
}

// Spec: IV-24, IV-10, IV-14
const NOT_REPORTED: Readonly<Record<string, { readonly row: string; readonly document: () => DocumentUnderTest }>> = {
  // Why: a day with no span holds no workingTimes key (an empty list is not written).
  'IV-24 for a weekday with no span': { row: 'IV-24', document: () => withSchedule({ calendars: [CALENDAR] }) },

  'IV-24 for five spans of one weekday': {
    row: 'IV-24',
    document: () =>
      withSchedule({
        calendars: [
          calendarWithMonday(spansOf(['01:00', '02:00'], ['03:00', '04:00'], ['05:00', '06:00'], ['07:00', '08:00'], ['09:00', '10:00'])),
        ],
      }),
  },

  'IV-24 for two spans that touch': {
    row: 'IV-24',
    document: () => withSchedule({ calendars: [calendarWithMonday(spansOf(['08:00', '12:00'], ['12:00', '17:00']))] }),
  },

  'IV-24 for a span that ends at 00:00:00, which is 24:00': {
    row: 'IV-24',
    document: () => withSchedule({ calendars: [calendarWithMonday(spansOf(['22:00', '00:00']))] }),
  },

  'IV-24 for a working exception day with a sound span': {
    row: 'IV-24',
    document: () => withSchedule({ calendars: [calendarWithException(spansOf(['09:00', '12:00']))] }),
  },

  'IV-10 for a finish that is the start': {
    row: 'IV-10',
    document: () =>
      withSchedule({ tasks: [{ ...TASK_A, start: '2026-01-05T17:00:00', finish: '2026-01-05T17:00:00' }, TASK_B] }),
  },

  'IV-10 for a finish later on the same day': {
    row: 'IV-10',
    document: () =>
      withSchedule({ tasks: [{ ...TASK_A, start: '2026-01-05T08:00:00', finish: '2026-01-05T17:00:00' }, TASK_B] }),
  },

  'IV-14 for a time on the minute': {
    row: 'IV-14',
    document: () => withSchedule({ tasks: [{ ...TASK_A, start: '2026-01-05T08:01:00' }, TASK_B] }),
  },
}

/** @purity pure */
const probesOf = (
  row: string,
  built: Readonly<Record<string, () => DocumentUnderTest>>,
): readonly Probe[] =>
  Object.entries(built).map(([member, document]) => ({ row, member, document }))

const reportedFor = ({ row, member, document }: Probe): void => {
  const broken = document()
  const found = scheduleViolations(broken.schedule, broken.settings)
  const mine = found.filter((one) => one.row === row)

  expect(
    mine.length,
    `${row} was not reported for ${member}; the answer held ${listed(found)}`,
  ).toBeGreaterThan(0)
  for (const one of mine) expect(one.kind).toBe(KIND_BY_ROW[row])
}

const UNREACHED_PASSTHROUGH_KEYS: ReadonlySet<string> = new Set([
  'ScheduleData.passthroughCalendars.precedingCalendarUid',
  'ScheduleData.passthroughTasks.precedingTaskUid',
  'ScheduleData.passthroughResources.precedingResourceUid',
  'ScheduleData.passthroughAssignments.precedingAssignmentUid',
])

const HELD_INVARIANTS = INVARIANTS.filter((one) => !Object.hasOwn(ROWS_OF_THE_FILE, one.id))

const PROBES: readonly Probe[] = [
  ...probesOf('IV-1', REPEATED),
  ...probesOf('IV-2', DANGLING),
  ...probesOf('IV-19', REVERSED),
  ...probesOf('IV-24', BAD_WORKING_TIMES),
  ...probesOf('IV-10', REVERSED_BY_THE_CLOCK),
  ...probesOf('IV-14', UNREADABLE_TIMES),
]

// Spec: T-220, PI-1
// Why: only row and kind are asserted, and presence rather than count or order: the table states
// no order, no count, and nothing of what `at` and `what` hold.
describe('table T-220 -- the document invariants, through scheduleViolations (PI-1)', () => {
  it('has a case for every row of the table, and no case for a row it does not have', () => {
    // Why: both directions, or a row added to T-220 passes unnoticed.
    expect([...Object.keys(BREACH), ...Object.keys(ROWS_OF_THE_FILE)].sort()).toEqual(INVARIANTS.map((one) => one.id).sort())
  })

  it('answers nothing for a document that breaks no row', () => {
    const found = scheduleViolations(SOUND.schedule, SOUND.settings)
    expect(found, `the sound document was reported for ${listed(found)}`).toEqual([])
  })

  // Spec: IMPS-1300
  it.each(HELD_INVARIANTS)('$id is reported, and as a $kind', ({ id, kind }) => {
    const broken = breachOf(id)
    const found = scheduleViolations(broken.schedule, broken.settings)
    const mine = found.filter((one) => one.row === id)

    expect(mine.length, `${id} was not reported; the answer held ${listed(found)}`).toBeGreaterThan(0)
    for (const one of mine) expect(one.kind).toBe(kind)
  })

  it.each(Object.entries(ROWS_OF_THE_FILE))('%s is reported while the file is read, and refuses the file', (id, broken) => {
    const file = grsJsonDocumentOf({ grsJsonVersion: '2.0.0', documentSettings: SOUND.settings, scheduleData: SOUND.schedule })
    expect(documentFromJson(JSON.stringify(file), '2.0.0')).toMatchObject({ ok: true })
    const reading = documentFromJson(JSON.stringify(broken(file)), '2.0.0')
    expect(reading).toMatchObject({ ok: false, reason: id })
    expect(new Set(reading.ok ? [] : reading.ruleFaults?.map((one) => one.rule))).toEqual(new Set([id]))
  })

  it('names no row outside the table, and gives no row a kind the table does not', () => {
    const all = [
      ...HELD_INVARIANTS.map((invariant) => ({ named: invariant.id, built: () => breachOf(invariant.id) })),
      ...PROBES.map((probe) => ({ named: `${probe.row} over ${probe.member}`, built: probe.document })),
    ]
    for (const { named, built } of all) {
      const broken = built()
      for (const one of scheduleViolations(broken.schedule, broken.settings)) {
        expect(
          KIND_BY_ROW[one.row],
          `the case for ${named} answered ${one.row}/${one.kind}`,
        ).toBe(one.kind)
      }
    }
  })

  it('breaks every primary key column table T-058 marks, and no column it does not', () => {
    // Why: both directions, so a key column added to T-058 has to reach this file.
    expect([...Object.keys(REPEATED), ...OUT_OF_REACH].sort()).toEqual([...PRIMARY_KEY_COLUMNS].sort())
  })

  it('breaks every foreign key column table T-058 marks, and no column it does not', () => {
    expect([...Object.keys(DANGLING), ...FILE_ONLY_FOREIGN_KEYS].sort()).toEqual([...FOREIGN_KEY_COLUMNS].sort())
  })

  it('T-058 / IV-2: the retired Task.calendarUid is absent from the roster and raises no foreign key violation', () => {
    expect(T058.rows.map(memberOf)).not.toContain('Task.calendarUid')
    const taskWithRetiredCalendar = { ...TASK_A, calendarUid: MISSING_UID }
    const { schedule, settings } = withSchedule({ tasks: [taskWithRetiredCalendar, TASK_B] })
    expect(scheduleViolations(schedule, settings).filter((violation) => violation.row === 'IV-2')).toEqual([])
  })

  // Spec: IMPS-841
  it.each(PROBES.filter((probe) => !UNREACHED_PASSTHROUGH_KEYS.has(probe.member)))('$row is reported for $member too', reportedFor)

  it.fails.each(PROBES.filter((probe) => UNREACHED_PASSTHROUGH_KEYS.has(probe.member)))('$row is reported for $member too', reportedFor)

  it.each(Object.entries(IV_21_OUTSIDE))('IV-21 is not reported for %s', (_label, document) => {
    const broken = document()
    const found = scheduleViolations(broken.schedule, broken.settings)

    expect(found.filter((one) => one.row === 'IV-21'), listed(found)).toEqual([])
  })

  it.each(Object.entries(NOT_REPORTED))('%s', (_label, { row, document }) => {
    const broken = document()
    const found = scheduleViolations(broken.schedule, broken.settings)

    expect(found.filter((one) => one.row === row), listed(found)).toEqual([])
  })

  // Spec: IMPS-765
  it('IV-14 is not reported for a time with seconds: it reads truncated to the minute (DFC-2453, CR-741)', () => {
    const held = withSchedule({ tasks: [{ ...TASK_A, start: '2026-01-05T08:00:30' }, TASK_B] })
    const found = scheduleViolations(held.schedule, held.settings)

    expect(found.filter((one) => one.row === 'IV-14'), listed(found)).toEqual([])
  })
})
