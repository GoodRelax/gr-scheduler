// File: MSPDI read omissions: Verifies each listed value by row scope, and the bytes of the export.
import { createHash } from 'node:crypto'

import { expect, it } from 'vitest'

import manuscript from '../../docs/spec/_source/mspdi-read-omissions.json'
import { documentFromJson, jsonFromDocument } from '../../src/adapter/document-codec/json-codec'
import { documentFromMspdi, MSPDI_NAMESPACE, mspdiFromDocument } from '../../src/adapter/document-codec/mspdi-codec'
import type { Document } from '../../src/entity/document-model/document/document'
import type { MspdiValue, Passthrough, ScheduleData } from '../../src/entity/document-model/schedule/schedule'

type Entity = 'Project' | 'Calendar' | 'Task' | 'Resource' | 'Assignment'
type RowScope = 'everyRow' | 'heldRow' | 'costFieldOnly'
type Omission = { readonly entity: Entity; readonly elementPath: string; readonly rowScope: RowScope }

const OMISSIONS = manuscript.omittedElements as readonly Omission[]
const EXPECTED_PATHS = {
  everyRow: {
    Project: 'ExtendedAttributes/ExtendedAttribute/SecondaryGuid',
    Task: 'Work WorkVariance FixedCost FixedCostAccrual Cost OvertimeCost OvertimeWork ActualCost ActualOvertimeCost ActualWork ActualOvertimeWork RegularWork RemainingCost RemainingWork RemainingOvertimeCost RemainingOvertimeWork ACWP CV BCWS BCWP ActualWorkProtected ActualOvertimeWorkProtected TimephasedData Baseline/TimephasedData Baseline/Work Baseline/Cost Baseline/BCWS Baseline/BCWP Baseline/FixedCost',
    Resource: 'Work RegularWork OvertimeWork ActualWork RemainingWork ActualOvertimeWork RemainingOvertimeWork StandardRate Cost OvertimeRate OvertimeCost CostPerUse ActualCost ActualOvertimeCost RemainingCost RemainingOvertimeCost WorkVariance CostVariance SV CV ACWP BCWS BCWP ActualWorkProtected ActualOvertimeWorkProtected Rates TimephasedData Baseline/Work Baseline/Cost Baseline/BCWS Baseline/BCWP',
    Assignment: 'ActualCost ActualOvertimeCost ActualOvertimeWork ActualWork ACWP Cost CostVariance CV WorkVariance OvertimeCost OvertimeWork RegularWork RemainingCost RemainingOvertimeCost RemainingOvertimeWork RemainingWork SV VAC Work BCWS BCWP ActualWorkProtected ActualOvertimeWorkProtected BudgetCost BudgetWork TimephasedData Baseline/TimephasedData Baseline/Work Baseline/Cost Baseline/BCWS Baseline/BCWP',
  },
  heldRow: {
    Task: 'Duration RemainingDuration PercentWorkComplete PhysicalPercentComplete CalendarUID IgnoreResourceCalendar',
    Assignment: 'Units Start Finish ActualStart ActualFinish Stop Resume PercentWorkComplete',
    Project: 'FinishDate',
  },
  costFieldOnly: {
    Task: 'ExtendedAttribute',
    Resource: 'ExtendedAttribute',
    Assignment: 'ExtendedAttribute',
    Project: 'ExtendedAttributes/ExtendedAttribute/ValueList',
  },
} satisfies Record<RowScope, Partial<Record<Entity, string>>>

// Spec: IMPS-2451
// Why: the name of a GUID drops the GUID, so the manuscript lists no path for these elements.
const GUID_NAMES: Readonly<Record<Entity, readonly string[]>> = {
  Project: ['GUID'], Calendar: ['GUID'], Task: ['GUID'],
  Resource: ['GUID', 'ActiveDirectoryGUID', 'AssnOwnerGuid'], Assignment: ['GUID', 'AssnOwnerGuid'],
}

const START = '2027-01-04T08:00:00'
const FINISH = '2027-01-04T17:00:00'
const LAST_SAVED = '2027-01-05T12:34:56'
const OLD_FINISH = '2027-01-15T17:00:00'
const CURRENT: Document = {
  grsJsonVersion: '2.0.0',
  scheduleData: { scheduleDataTimeZone: { utcOffset: '+00:00' } },
}
const COST_FIELD_ID = '101'
const TEXT_FIELD_ID = '102'
const UNDEFINED_FIELD_ID = '103'
const COST_VALUE = { FieldID: COST_FIELD_ID, Value: '42' }
const TEXT_VALUE = { FieldID: TEXT_FIELD_ID, Value: 'keep text' }
const UNDEFINED_FIELD_VALUE = { FieldID: UNDEFINED_FIELD_ID, Value: 'keep undefined field' }
const COST_DEFINITION = { FieldID: COST_FIELD_ID, FieldName: 'Cost1', CFType: '0' }
const TEXT_DEFINITION = { FieldID: TEXT_FIELD_ID, FieldName: 'Text1', CFType: '7' }
const COST_OPTIONS = { Value: [{ ID: '1', Value: '42' }] }
const TEXT_OPTIONS = { Value: [{ ID: '1', Value: 'keep option' }] }
const PROJECT_RATES = { DefaultStandardRate: '12', DefaultOvertimeRate: '24' }
const BASELINE_DATES = { Start: START, Finish: FINISH }
const TASK_UID = '3'
const RESOURCE_UID = '6'
const LEAF_VALUES: Passthrough = {
  Start: START, Finish: FINISH, ActualStart: START, ActualFinish: FINISH, Stop: FINISH, Resume: FINISH,
  FinishDate: OLD_FINISH, Duration: 'PT8H', RemainingDuration: 'PT8H', CalendarUID: '7',
  Units: '0.25', IgnoreResourceCalendar: '1',
  Rates: { Rate: [{ RateTable: '0', StandardRate: '12', OvertimeRate: '24' }] },
  TimephasedData: [{ Type: '1', UID: '70', Start: START, Finish: FINISH, Unit: '2', Value: 'PT1H' }],
}

type RowList = 'tasks' | 'passthroughTasks' | 'resources' | 'passthroughResources' | 'assignments' | 'passthroughAssignments'
type FixtureRow = {
  readonly entity: Exclude<Entity, 'Project'>
  readonly list: RowList
  readonly columns: Passthrough & { readonly UID: string }
  readonly isHeldRow: boolean
}

const ROWS: readonly FixtureRow[] = [
  { entity: 'Task', list: 'passthroughTasks', isHeldRow: false,
    columns: { UID: '0', ID: '0', Name: 'Project summary', OutlineNumber: '0', OutlineLevel: '0', Summary: '1' } },
  { entity: 'Task', list: 'tasks', isHeldRow: true,
    columns: { UID: TASK_UID, ID: '1', Name: 'Design', OutlineNumber: '1', OutlineLevel: '1', Start: START, Finish: FINISH } },
  { entity: 'Task', list: 'passthroughTasks', isHeldRow: false,
    columns: { UID: '4', IsNull: '1' } },
  { entity: 'Resource', list: 'resources', isHeldRow: true,
    columns: { UID: RESOURCE_UID, ID: '1', Name: 'Analyst', Type: '1' } },
  { entity: 'Resource', list: 'passthroughResources', isHeldRow: false,
    columns: { UID: '7', IsNull: '1' } },
  { entity: 'Assignment', list: 'assignments', isHeldRow: true,
    columns: { UID: '11', TaskUID: TASK_UID, ResourceUID: RESOURCE_UID } },
  { entity: 'Assignment', list: 'assignments', isHeldRow: false,
    columns: { UID: '12', TaskUID: TASK_UID } },
  { entity: 'Assignment', list: 'assignments', isHeldRow: false,
    columns: { UID: '13', TaskUID: TASK_UID, ResourceUID: '99' } },
  { entity: 'Assignment', list: 'passthroughAssignments', isHeldRow: false,
    columns: { UID: '14', TaskUID: '0', ResourceUID: RESOURCE_UID } },
  { entity: 'Assignment', list: 'passthroughAssignments', isHeldRow: false,
    columns: { UID: '15', TaskUID: TASK_UID, ResourceUID: '-1' } },
]

function valueOf(name: string): MspdiValue {
  return LEAF_VALUES[name] ?? (name.endsWith('Work') ? 'PT1H' : '1')
}

function originalPassthroughOf(entity: Entity, includesPreviousPlan: boolean): Passthrough {
  const fields: Record<string, MspdiValue> = Object.fromEntries(GUID_NAMES[entity].map((name) => [name, '1']))
  const baseline: Record<string, MspdiValue> = {}
  for (const { elementPath, rowScope } of OMISSIONS.filter((row) => row.entity === entity)) {
    const [name, child] = elementPath.split('/')
    if (name === undefined) throw new Error('An omission path must name an element')
    if (rowScope === 'costFieldOnly') {
      fields[name] = entity === 'Project'
        ? { ExtendedAttribute: [
          { ...COST_DEFINITION, ValueList: COST_OPTIONS },
          { ...TEXT_DEFINITION, ValueList: TEXT_OPTIONS, SecondaryGuid: '1' },
        ] }
        : [COST_VALUE, TEXT_VALUE, UNDEFINED_FIELD_VALUE]
    } else if (child === undefined) {
      fields[name] = valueOf(name)
    } else if (name === 'Baseline') {
      baseline[child] = valueOf(child)
    }
  }
  if (Object.keys(baseline).length > 0) {
    const dates = entity === 'Resource' ? {} : BASELINE_DATES
    const numbered = { ...baseline, ...dates, Number: '2' } as Passthrough
    fields['Baseline'] = includesPreviousPlan
      ? [{ ...numbered, Number: '0' }, numbered]
      : [numbered]
  }
  return fields
}

function elementsOf(fields: Passthrough): string {
  return Object.entries(fields).map(([name, value]) => elementOf(name, value)).join('')
}

function elementOf(name: string, value: MspdiValue): string {
  if (typeof value === 'string') return `<${name}>${value}</${name}>`
  if (!isFields(value)) return value.map((item) => elementOf(name, item)).join('')
  return `<${name}>${elementsOf(value)}</${name}>`
}

function isFields(value: MspdiValue): value is Passthrough {
  return typeof value === 'object' && !Array.isArray(value)
}

function fixtureText(extraProjectFields: Passthrough = {}): string {
  const project = elementsOf({
    SaveVersion: '12', Name: 'MSPDI omissions', CalendarUID: '1',
    ...PROJECT_RATES, ...originalPassthroughOf('Project', false), ...extraProjectFields,
  })
  const lists = (['Task', 'Resource', 'Assignment'] as const).map((entity) => {
    const rows = ROWS.filter((row) => row.entity === entity)
      .map((row) => elementOf(entity, { ...row.columns, ...originalPassthroughOf(entity, entity === 'Task') }))
    return `<${entity}s>${rows.join('')}</${entity}s>`
  })
  const weekdays = [2, 3, 4, 5, 6].map((day) =>
    `<WeekDay><DayType>${day}</DayType><DayWorking>1</DayWorking>` +
    '<WorkingTimes><WorkingTime><FromTime>08:00:00</FromTime><ToTime>17:00:00</ToTime></WorkingTime></WorkingTimes></WeekDay>').join('')
  return `<Project xmlns="${MSPDI_NAMESPACE}">${project}` +
    `<Calendars><Calendar><UID>1</UID><Name>Project calendar</Name><IsBaseCalendar>1</IsBaseCalendar>` +
    `<BaseCalendarUID>-1</BaseCalendarUID><WeekDays>${weekdays}</WeekDays></Calendar></Calendars>` +
    `${lists.join('')}</Project>`
}

function imported(text: string): Document {
  const read = documentFromMspdi(text, CURRENT)
  if (!read.ok) throw new Error(`MSPDI fixture was refused: ${JSON.stringify(read.faults)}`)
  return read.document
}

function storedPassthroughOf(schedule: ScheduleData, fixture: FixtureRow): Passthrough {
  const uid = fixture.columns.UID
  for (const row of schedule[fixture.list] ?? []) {
    if ('mspdiElement' in row) {
      if (row.mspdiElement['UID'] === uid) return row.mspdiElement
    } else if (String(row.uid) === uid) return row.grs?.passthrough ?? {}
  }
  throw new Error(`Missing ${fixture.list} row ${uid}`)
}

function valuesAt(value: MspdiValue | undefined, path: readonly string[]): readonly MspdiValue[] {
  if (value === undefined) return []
  const [name, ...rest] = path
  if (name === undefined) return typeof value === 'string' || isFields(value) ? [value] : value
  if (typeof value === 'string') return []
  if (isFields(value)) return valuesAt(value[name], rest)
  return value.flatMap((item) => valuesAt(item, path))
}

function withOriginalPassthrough(document: Document): Document {
  const schedule = document.scheduleData
  const project = schedule.project
  if (project === undefined) throw new Error('Missing project')
  const originals = {
    Project: originalPassthroughOf('Project', false),
    Task: originalPassthroughOf('Task', false),
    Resource: originalPassthroughOf('Resource', false),
    Assignment: originalPassthroughOf('Assignment', false),
  }
  return {
    ...document,
    scheduleData: {
      ...schedule,
      project: { ...project, grs: { ...project.grs, passthrough: { ...project.grs?.passthrough, ...originals.Project } } },
      tasks: (schedule.tasks ?? []).map((row) => ({
        ...row, grs: { ...row.grs, passthrough: { ...row.grs.passthrough, ...originals.Task } },
      })),
      resources: (schedule.resources ?? []).map((row) => ({
        ...row, grs: { ...row.grs, passthrough: { ...row.grs?.passthrough, ...originals.Resource } },
      })),
      assignments: (schedule.assignments ?? []).map((row) => ({
        ...row, grs: { ...row.grs, passthrough: { ...row.grs?.passthrough, ...originals.Assignment } },
      })),
      passthroughTasks: (schedule.passthroughTasks ?? []).map((row) => ({
        ...row, mspdiElement: { ...row.mspdiElement, ...originalPassthroughOf('Task', true) },
      })),
      passthroughResources: (schedule.passthroughResources ?? []).map((row) => ({
        ...row, mspdiElement: { ...row.mspdiElement, ...originals.Resource },
      })),
      passthroughAssignments: (schedule.passthroughAssignments ?? []).map((row) => ({
        ...row, mspdiElement: { ...row.mspdiElement, ...originals.Assignment },
      })),
    },
  }
}

// Spec: IMPS-878
it('uses exactly the omission paths and scopes decided for MSPDI import', () => {
  const expected = Object.entries(EXPECTED_PATHS).flatMap(([scope, entities]) =>
    Object.entries(entities).flatMap(([entity, paths]) => paths.split(' ').map((path) => `${scope} ${entity}/${path}`)))
  const actual = OMISSIONS.map(({ rowScope, entity, elementPath }) => `${rowScope} ${entity}/${elementPath}`)
  expect(actual.sort()).toEqual(expected.sort())
})

// Spec: IMPS-878, DF-3, EX-52, MR-16
it('drops each omitted value by scope and keeps the other values on the same GRS JSON row', () => {
  const document = imported(fixtureText())
  const { scheduleData: schedule } = JSON.parse(jsonFromDocument(document)) as Document
  const project = schedule.project?.grs?.passthrough ?? {}
  expect(project).toMatchObject(PROJECT_RATES)
  expect(project).not.toHaveProperty('GUID')
  for (const { elementPath, rowScope } of OMISSIONS.filter(({ entity }) => entity === 'Project')) {
    const values = valuesAt(project, elementPath.split('/'))
    expect(values, `Project/${elementPath}`).toEqual(rowScope === 'costFieldOnly' ? [TEXT_OPTIONS] : [])
  }
  expect(valuesAt(project, ['ExtendedAttributes', 'ExtendedAttribute'])).toEqual([
    COST_DEFINITION, { ...TEXT_DEFINITION, ValueList: TEXT_OPTIONS },
  ])

  for (const fixture of ROWS) {
    const kept = storedPassthroughOf(schedule, fixture)
    const original = originalPassthroughOf(fixture.entity, fixture.entity === 'Task')
    for (const { elementPath, rowScope } of OMISSIONS.filter(({ entity }) => entity === fixture.entity)) {
      const path = elementPath.split('/')
      const expected = rowScope === 'costFieldOnly' ? [TEXT_VALUE, UNDEFINED_FIELD_VALUE]
        : rowScope === 'heldRow' && !fixture.isHeldRow ? valuesAt(original, path) : []
      expect(valuesAt(kept, path), `${fixture.list}[${fixture.columns.UID}]/${elementPath}`).toEqual(expected)
    }
    for (const name of GUID_NAMES[fixture.entity]) expect(kept, `${fixture.list}[${fixture.columns.UID}]/${name}`).not.toHaveProperty(name)
    const numbers = fixture.entity === 'Task' && !fixture.isHeldRow ? ['0', '2'] : ['2']
    expect(valuesAt(kept, ['Baseline'])).toEqual(numbers.map((Number) => fixture.entity === 'Resource'
      ? { Number }
      : { Number, ...BASELINE_DATES }))
  }
  expect(schedule.baselineTasks).toEqual([{ uid: Number(TASK_UID), name: 'Design', start: START, finish: FINISH, milestone: false }])
})

function withoutGuid(passthrough: Passthrough | undefined): Passthrough {
  const { GUID: dropped, ActiveDirectoryGUID: _directory, AssnOwnerGuid: _owner, ...kept } = passthrough ?? {}
  expect(dropped, 'the original row holds a GUID').toBeDefined()
  return kept
}

// Spec: GRS-25, IMPS-878, IMPS-2451, EX-52
it('opens a same-major file with original passthrough values but the GUID, and exports the same bytes', () => {
  const document = imported(fixtureText())
  const original = withOriginalPassthrough(document)
  const json = jsonFromDocument(original)
  const reopened = documentFromJson(json, CURRENT.grsJsonVersion)
  if (!reopened.ok) throw new Error(`Same-major fixture was refused: ${JSON.stringify(reopened.faults)}`)
  const definitions = { ExtendedAttribute: [{ ...COST_DEFINITION, ValueList: COST_OPTIONS }, { ...TEXT_DEFINITION, ValueList: TEXT_OPTIONS }] }
  expect(reopened.document.scheduleData.project?.grs?.passthrough)
    .toEqual({ ...withoutGuid(original.scheduleData.project?.grs?.passthrough), ExtendedAttributes: definitions })
  expect(reopened.document.scheduleData.tasks?.map((task) => task.grs.passthrough))
    .toEqual(original.scheduleData.tasks?.map((task) => withoutGuid(task.grs.passthrough)))
  expect(mspdiFromDocument(document, LAST_SAVED).text).toBe(mspdiFromDocument(original, LAST_SAVED).text)
})

// Spec: IMPS-878, DF-3
it('carries a resource with only Work through GRS JSON and preserves the MSPDI export bytes', () => {
  const document = imported(fixtureText().replace('</Resources>', '<Resource><Work>PT1H</Work></Resource></Resources>'))
  const carried = { precedingResourceUid: Number(RESOURCE_UID), mspdiElement: { Work: 'PT1H' } }
  expect(document.scheduleData.passthroughResources).toContainEqual(carried)
  const beforeSave = mspdiFromDocument(document, LAST_SAVED).text

  const reopened = documentFromJson(jsonFromDocument(document), CURRENT.grsJsonVersion)
  if (!reopened.ok) throw new Error(`Carried resource fixture was refused: ${JSON.stringify(reopened.faults)}`)
  expect(reopened.document.scheduleData.passthroughResources).toContainEqual(carried)
  expect(mspdiFromDocument(reopened.document, LAST_SAVED).text).toBe(beforeSave)
})

// Spec: IMPS-878
it('exports an indented resource Baseline containing only Work as an empty element', () => {
  const resource = '<Resource><UID>8</UID><Name>Planner</Name><Type>1</Type>' +
    '<Baseline>\n  <Work>PT1H</Work>\n</Baseline></Resource>'
  const document = imported(fixtureText().replace('</Resources>', `${resource}</Resources>`))

  expect(mspdiFromDocument(document, LAST_SAVED).text).toContain('<Baseline></Baseline>')
})

const HELD_ASSIGNMENT_VALUES = {
  Units: '0.25', Start: START, Finish: FINISH, ActualStart: START, ActualFinish: FINISH, Stop: FINISH, Resume: FINISH,
  PercentWorkComplete: '40',
}
const CARRIED_RESOURCE_UID = '9'
const CARRIED_ASSIGNMENT_UID = '21'

function fixtureTextWithCarriedAssignee(): string {
  const resource = { UID: CARRIED_RESOURCE_UID, Name: 'Retired analyst', IsNull: '1' }
  const assignment = {
    UID: CARRIED_ASSIGNMENT_UID, TaskUID: TASK_UID, ResourceUID: CARRIED_RESOURCE_UID, ...HELD_ASSIGNMENT_VALUES,
  }
  return fixtureText()
    .replace('</Resources>', `${elementOf('Resource', resource)}</Resources>`)
    .replace('</Assignments>', `${elementOf('Assignment', assignment)}</Assignments>`)
}

// Spec: IMPS-878, DF-3, SCN-697
it('keeps the dates and units of an assignment whose named resource is only carried over', () => {
  const schedule = imported(fixtureTextWithCarriedAssignee()).scheduleData
  expect(schedule.resources?.map((row) => String(row.uid))).toEqual([RESOURCE_UID])
  const assignment = schedule.assignments?.find((row) => String(row.uid) === CARRIED_ASSIGNMENT_UID)
  expect(assignment?.grs?.passthrough).toMatchObject(HELD_ASSIGNMENT_VALUES)
})

// Spec: IMPS-878, EX-41, SCN-698
it('writes an assignment whose resource is only carried over as it came after its task gets a child', () => {
  const document = imported(fixtureTextWithCarriedAssignee())
  const tasks = (document.scheduleData.tasks ?? []).flatMap((task) => [task, { ...task, uid: 30, parentTaskUid: task.uid }])
  const edited: Document = { ...document, scheduleData: { ...document.scheduleData, tasks } }
  const written = mspdiFromDocument(edited, LAST_SAVED).text.match(/<Assignment>.*?<\/Assignment>/gs)
    ?.find((element) => element.includes(`<UID>${CARRIED_ASSIGNMENT_UID}</UID>`))
  for (const [name, value] of Object.entries(HELD_ASSIGNMENT_VALUES)) expect(written).toContain(`<${name}>${value}</${name}>`)
})

// Why: the code before CR-961 (commit 79e18da11) wrote these bytes for the two texts.
const PRE_CHANGE_EXPORT_SHA256 = {
  pj12: '54d63fdbee2541891deda3f5e1d7fd0b065d7d6fca5d9f63ee83604f5827bb03',
  pj15: '002443b5e8c6fbef14670ff1c3600e550b4afd6d9da71e4987fcc82223a25042',
}

const EXPORT_FIXTURES = [
  { name: 'pj12', sourceFormat: 'mspdi12', text: fixtureText() },
  { name: 'pj15', sourceFormat: 'mspdi15', text: fixtureText({ NewTasksAreManual: '1' }) },
] as const

// Spec: AT-143, IMPS-878, EX-1
it.each(EXPORT_FIXTURES)('preserves the source format and pre-change MSPDI export bytes of $name', ({ name, sourceFormat, text }) => {
  const document = imported(text)
  expect(document.scheduleData.sourceFormat).toBe(sourceFormat)
  const exported = mspdiFromDocument(document, LAST_SAVED).text
  expect(createHash('sha256').update(exported, 'utf8').digest('hex')).toBe(PRE_CHANGE_EXPORT_SHA256[name])
})
