// File: ScreenRenderer: the Properties Panel's fields of a Task: an entrance and a text per input type of table T-016, the assignee choice (FR-099) and the parent field.
// @unit      UF-262   (docs/spec/05-07-design.md, table T-075)
// @component ScreenRenderer, layer Adapter (table T-062)
// @purity    pure

import {
  DATE_COLUMNS,
  actualInstantsOf,
  actualLastDay,
  actualLengthOf,
  actualMinutesOf,
  startColumnDayOf,
  isSearchWordFound,
  minutesPerWorkingDayOf,
  slopeMinutesPerDayOf,
  sideOfTaskColumn,
  taskByUid,
  statedOrDerivedParentsOf,
  workingCalendarOf,
  type ReadInstantOnSide,
  type ScheduleData,
  type Task,
} from '../../entity/document-model/schedule/schedule'
import { MORE_ASSIGNEES_MARK, lengthTextOf } from '../../entity/layout-engine/schedule-layout/schedule-layout'
import { actualToPlannedDurationPercent } from '../../use-case/edit-document/edit-document'
import {
  type AssigneeCandidate,
  type AssigneeCombo,
  type DisplayLanguage,
  type PropertyControl,
  type PropertyField,
  type PropertyFieldKey,
  type PropertyLink,
  ASSIGNEE_LIST_SEPARATOR,
} from './screen-renderer'
import {
  type PropertyItem,
  dependencyEndText,
  ACTUAL_LENGTH_ITEM,
  textOfValue,
  panelValueOf,
  textOfDateTimeColumn,
  textOfDateColumn,
  projectOf,
  PART_SEPARATOR,
  linkedNameOf,
  PROPERTY_FIELD_WORDS,
  NAME_SLOT,
  COUNT_SLOT,
  type TaskPropertyItem,
  NO_ROOM_FLOOR,
  itemName,
  type PanelEntity,
  annotationBoundsOf,
  nameWithUid,
  commandItemOf,
  ASCENDING_ENTRY,
  DESCENDING_ENTRY,
  CHECK_ALL_ENTRY,
  UNCHECK_ALL_ENTRY,
  READ_ONLY_ROWS,
  controlOf,
  controlInTime,
  TASK_ITEMS,
  linkedEndControls,
  dateEntryWidthOf,
} from './properties-panel'

// Spec: IMPS-21, IMPS-22, IMPS-23, AT-30
// Why: by Task.milestone, never by the shape column.
/** @purity pure */
function isShownFor(item: PropertyItem, task: Task): boolean {
  if (item.shownFor === null || item.shownFor === 'both') return true
  return item.shownFor === (task.milestone === true ? 'milestone' : 'task')
}

const LINE_BREAK = '\n'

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

const COUNTED_PERCENT_ITEM = 'actualToPlannedDurationPercent'

// Trap: assumes TaskStyle has no date column; textOfItem would write a new one raw.
/** @purity pure */
function textOfTaskColumn(schedule: ScheduleData, task: Task, column: string, inTime: ReadInstantOnSide | null): string {
  if (column === ACTUAL_LENGTH_ITEM) return textOfActualLength(schedule, task, inTime)
  // Why: PR-9 is counted, never stored (FR-012), so the panel counts it as search and the Agent API do.
  if (column === COUNTED_PERCENT_ITEM) return textOfValue(actualToPlannedDurationPercent(workingCalendarOf(schedule), task))
  const dateColumn = DATE_COLUMNS.Task.find((one) => one === column)
  if (dateColumn === undefined) return textOfValue(panelValueOf('Task', column, task))
  const stored = task[dateColumn]
  return inTime !== null ? textOfDateTimeColumn(stored, sideOfTaskColumn(task, dateColumn), inTime) : textOfDateColumn(stored)
}

// Spec: PR-5
/** @purity pure */
function textOfActualLength(schedule: ScheduleData, task: Task, inTime: ReadInstantOnSide | null): string {
  if (inTime !== null) return actualLengthTextInTime(schedule, task)
  const start = startColumnDayOf(task, task.actualStart, projectOf(schedule))
  const lastDay = actualLastDay(task, projectOf(schedule))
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

const PARENT_COLUMN = 'parentTaskUid'

const PARENT_WORD_PARTS = { derived: 'derivedParent', undecided: 'undecidedParent', none: 'noParent' } as const

interface ParentShown {
  readonly text: string
  readonly link: PropertyLink | null
}

// Spec: PTL-15, VS-2, IP-1, IP-2, IP-5, VO-4
// Why: the stated value is read first, so a stated milestone parent still shows (PTL-15 1) though IP-2 reads past it.
/** @purity pure */
function parentShownOf(schedule: ScheduleData, task: Task, language: DisplayLanguage): ParentShown {
  const stated = task.parentTaskUid === undefined ? null : taskByUid(schedule, task.parentTaskUid)
  if (stated !== null) return { text: linkedNameOf(stated), link: { taskUid: stated.uid, canUnlink: true } }
  const resolution = statedOrDerivedParentsOf({ scheduleData: schedule }, task.uid).get(task.uid)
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

// Why: a null font size is drawn at the table's default, so its field shows that number instead of an empty box.
const SHOWS_ITS_DEFAULT: ReadonlySet<string> = new Set(['CommentBox.style.font.sizePx'])

/** @purity pure */
export function shownValueOf(entity: PanelEntity, column: string, value: unknown): unknown {
  if ((value !== null && value !== undefined) || !SHOWS_ITS_DEFAULT.has(`${entity}.${column}`)) return value
  return annotationBoundsOf(entity, column)?.default ?? value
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
  halfWidthCharWidthOfFont: number,
  language: DisplayLanguage,
  inTime: ReadInstantOnSide | null,
): readonly PropertyControl[] {
  if (READ_ONLY_ROWS.includes(item.row) || item.heldBy === 'derived') return []
  if (item.heldBy === 'assignment') return assigneeControls(schedule, task.uid, language)

  const entity: PanelEntity = item.heldBy === 'task' ? 'Task' : 'TaskStyle'

  return drawnColumnsOf<string>(item).map(/** @purity pure */ (column) => {
    const key: PropertyFieldKey =
      item.heldBy === 'task'
        ? { holder: 'task', uid: task.uid, column }
        : { holder: 'taskStyle', uid: task.uid, column }
    const text =
      item.heldBy === 'task'
        ? textOfTaskColumn(schedule, task, column, inTime)
        : textOfValue(panelValueOf('TaskStyle', column, task))
    const control = controlOf(key, entity, column, text, halfWidthCharWidthOfFont)
    return inTime !== null ? controlInTime(control, column) : control
  })
}

const SLOPE_COLUMN_OF_ROW: Readonly<Record<string, 'startSlopeElapsedMinutes' | 'finishSlopeElapsedMinutes'>> = {
  'PR-14': 'startSlopeElapsedMinutes',
  'PR-57': 'finishSlopeElapsedMinutes',
}

// Spec: PR-14, PR-57, TX-10, TX-13, IMPS-2119, IMPS-2120
// Why: with the time of day hidden a fraction still shows, or 1d 12h would read as one day.
/** @purity pure */
function slopeField(schedule: ScheduleData, task: Task, item: TaskPropertyItem, column: 'startSlopeElapsedMinutes' | 'finishSlopeElapsedMinutes',
                    language: DisplayLanguage, isTimeOfDayVisible: boolean): PropertyField {
  const minutes = task.grs[column]
  const minutesPerDay = slopeMinutesPerDayOf(projectOf(schedule))
  const isDayCount = !isTimeOfDayVisible && (minutes ?? 0) % minutesPerDay === 0
  const spelled = isDayCount ? String((minutes ?? 0) / minutesPerDay) : lengthTextOf(minutes ?? 0, minutesPerDay)
  const text = minutes === undefined ? '' : spelled
  return {
    row: item.row,
    name: itemName(item.row, language),
    text,
    isEditable: true,
    controls: [{
      key: { holder: 'task', uid: task.uid, column: `grs.${column}` },
      kind: 'text',
      text,
      choices: null,
      min: null,
      max: null,
      isSizedAsDate: true,
      widthInFontSizes: dateEntryWidthOf(isTimeOfDayVisible),
      hint: PROPERTY_FIELD_WORDS.get('slopeDayHint')?.[language] ?? '',
    }],
    ...(isDayCount ? { unit: PROPERTY_FIELD_WORDS.get('daysUnit')?.[language] ?? '' } : {}),
  }
}

/** @purity pure */
function textOfItem(
  schedule: ScheduleData,
  task: Task,
  item: TaskPropertyItem,
  language: DisplayLanguage,
  inTime: ReadInstantOnSide | null,
): string {
  switch (item.heldBy) {
    case 'task':
      return drawnColumnsOf(item).map((column) => textOfTaskColumn(schedule, task, column, inTime)).join(PART_SEPARATOR)
    case 'taskStyle':
      return item.columns.map((column) => textOfValue(panelValueOf('TaskStyle', column, task))).join(PART_SEPARATOR)
    case 'assignment':
      return assigneeText(schedule, task.uid)
    case 'derived':
      return linkedEndsText(schedule, task, item.columns[0] ?? '', language)
  }
}

// Spec: IMPS-1, IMPS-14, IMPS-2
/** @purity pure */
export function taskFields(
  schedule: ScheduleData,
  task: Task,
  halfWidthCharWidthOfFont: number,
  language: DisplayLanguage,
  inTime: ReadInstantOnSide | null,
): readonly PropertyField[] {
  const isMilestone = task.milestone === true
  return TASK_ITEMS.filter((item) => isShownFor(item, task)).map(/** @purity pure */ (item) => {
    if (item.columns[0] === PARENT_COLUMN) return parentField(schedule, task, item, language)
    const slope = SLOPE_COLUMN_OF_ROW[item.row]
    if (slope !== undefined) return slopeField(schedule, task, item, slope, language, inTime !== null)
    return {
      row: item.row,
      name: itemName(item.row, language, isMilestone),
      text: textOfItem(schedule, task, item, language, inTime),
      isEditable: !READ_ONLY_ROWS.includes(item.row) && item.heldBy !== 'derived',
      controls: item.heldBy === 'derived'
        ? linkedEndControls(schedule, task, item.columns[0] ?? '', language, inTime)
        : controlsOfItem(schedule, task, item, halfWidthCharWidthOfFont, language, inTime),
    }
  })
}
