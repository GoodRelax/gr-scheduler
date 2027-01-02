// File: MSPDI omissions in the converters: Verifies the omission list on older GRS JSON.
import { expect, it } from 'vitest'

import manuscript from '../../../docs/spec/_source/mspdi-read-omissions.json'
import { ALPHA_SCHEMA_VERSION, convertAlphaToBeta } from '../../../tools/grs-json-converter/alpha-to-beta.mjs'
// @ts-expect-error -- The version router is a JavaScript module without declarations.
import { checkVersionTable, convertBetween, detectVersion, newestIndex, targetIndexes } from '../../../tools/grs-json-converter/grs-json-versions.mjs'
import versionTable from '../../../tools/grs-json-converter/grs-json-versions.json'
// @ts-expect-error -- The generated omission module has no TypeScript declaration.
import { KEPT_GUID_PARENTS, OMITTED_ELEMENTS, OMITTED_ROWS, RETIRED_NOTE_KEYS } from '../../../tools/grs-json-converter/mspdi-read-omissions.mjs'
import { convertSemver1ToSemver2 } from '../../../tools/grs-json-converter/semver-1-to-2.mjs'

type Fields = Record<string, unknown>

const VERSIONS = checkVersionTable(versionTable)
const GROUP_ID = '11111111-1111-4111-8111-111111111111'
const START = '2026-12-01T08:00:00'
const FINISH = '2026-12-01T17:00:00'
const BETA_VERSION = '2026-11-29T06:07:34Z'
const SUMMARY = { UID: '0', Name: 'Summary', CalendarUID: '1' }
const BLANK = { UID: '9', IsNull: '1', CalendarUID: '-1' }
const COLUMN_NOTE = 'DATA LOSS: The converter dropped Task.calendarUid'
const TASK_NOTE = 'DATA LOSS: The converter dropped Task MSPDI passthrough values'
const RETIRED_NOTE = 'DATA LOSS: The converter dropped Task.grs.passthrough.#StopCountedFrom'
const PARTNER_NAMESPACE = 'urn:partner'
const SAVED_NAMESPACE = 'urn:saved'

function alphaDocumentOf(taskFields: readonly Fields[]) {
  const tasks = taskFields.map((fields, index) => ({ uid: index + 2, start: START, finish: FINISH, ...fields }))
  return {
    schemaVersion: ALPHA_SCHEMA_VERSION,
    documentSettings: {},
    schedule: {
      project: {
        calendarUid: 1,
        scheduleDataTimeZone: 'UTC+00:00',
        carryElements: [SUMMARY, BLANK].map((fields, ordinal) => ({ name: 'Task', fields, ordinal })),
      },
      calendars: [{ uid: 1, isBaseCalendar: true }],
      tasks,
      resources: [{ uid: 8, calendarUid: 1 }],
      assignments: [],
      taskGroups: [{ id: GROUP_ID }],
      taskGroupMembers: tasks.map(({ uid }) => ({ taskUid: uid, taskGroupId: GROUP_ID })),
      taskVisuals: [],
    },
  }
}

const ROW_LISTS = {
  Calendar: ['calendars', 'passthroughCalendars'],
  Task: ['tasks', 'passthroughTasks'],
  Resource: ['resources', 'passthroughResources'],
  Assignment: ['assignments', 'passthroughAssignments'],
} as const

type RowEntity = keyof typeof ROW_LISTS
type Omission = {
  readonly entity: RowEntity | 'Project'
  readonly elementPath: string
  readonly rowScope: 'everyRow' | 'heldRow' | 'costFieldOnly'
}

const OMISSIONS = manuscript.omittedElements as readonly Omission[]
// Why: the name of a GUID drops the GUID (IMPS-2451), so the manuscript lists no path for these elements.
const GUID_OMISSIONS = ([
  ['Calendar', 'GUID'], ['Task', 'GUID'], ['Resource', 'GUID'], ['Resource', 'ActiveDirectoryGUID'], ['Resource', 'AssnOwnerGuid'],
  ['Assignment', 'GUID'], ['Assignment', 'AssnOwnerGuid'],
] as const).map(([entity, elementPath]): Omission => ({ entity, elementPath, rowScope: 'everyRow' }))
const PROJECT_OMISSIONS: readonly Omission[] = [
  { entity: 'Project', elementPath: 'GUID', rowScope: 'everyRow' }, ...OMISSIONS.filter(({ entity }) => entity === 'Project'),
]
const ROW_OMISSIONS = [...GUID_OMISSIONS, ...OMISSIONS].filter(
  (omission): omission is Omission & { readonly entity: RowEntity } => omission.entity !== 'Project',
)
const HELD_ROWS = {
  Calendar: { uid: 1, isBaseCalendar: true },
  Task: { uid: 2 },
  Resource: { uid: 8 },
  Assignment: { uid: 20, taskUid: 2, resourceUid: 8 },
}
const CARRIED_UID = '99'
const COST_DEFINITION = { FieldID: '007', CFType: '0' }
const TEXT_DEFINITION = { FieldID: '7', CFType: '7' }
const COST_VALUE = { FieldID: COST_DEFINITION.FieldID, Value: '42' }
const TEXT_VALUE = { FieldID: TEXT_DEFINITION.FieldID, Value: 'keep' }
const VALUE_LIST = { Value: [{ ID: '1', Value: '42' }] }

/** @purity pure */
function fieldsAt(path: readonly string[], value: unknown): Fields {
  const [name, ...descendants] = path
  if (name === undefined) return {}
  return { [name]: descendants.length === 0 ? value : fieldsAt(descendants, value) }
}

// Spec: JCR-32, IMPS-878
it('uses the manuscript omission rules and retired note keys', () => {
  expect(OMITTED_ELEMENTS).toEqual(manuscript.omittedElements)
  expect(KEPT_GUID_PARENTS).toEqual(manuscript.keptGuidParents)
  expect(RETIRED_NOTE_KEYS).toEqual(manuscript.retiredNoteKeys)
})

// Spec: JCR-32, IMPS-878, DF-3, EX-52
it.each(ROW_OMISSIONS)('applies $rowScope to $entity/$elementPath in held and carried 1.x rows', ({ entity, elementPath, rowScope }) => {
  const [heldList, carriedList] = ROW_LISTS[entity]
  const path = elementPath.split('/')
  const isCostField = rowScope === 'costFieldOnly'
  const original = fieldsAt(path, isCostField ? [COST_VALUE, TEXT_VALUE] : '1')
  const kept = isCostField ? fieldsAt(path, [TEXT_VALUE]) : fieldsAt(path.slice(0, -1), '')
  const carried = rowScope === 'heldRow' ? original : kept
  const heldRow = HELD_ROWS[entity]
  const scheduleData = {
    tasks: [HELD_ROWS.Task],
    resources: [HELD_ROWS.Resource],
    project: { grs: { passthrough: { ExtendedAttributes: { ExtendedAttribute: [COST_DEFINITION] } } } },
    [heldList]: [{ ...heldRow, grs: { passthrough: original } }],
    [carriedList]: [{ mspdiElement: { UID: CARRIED_UID, ...original } }],
  }

  const result = convertSemver1ToSemver2({ grsJsonVersion: '1.1.0', scheduleData }, '2.0.0')
  if (!result.ok) throw new Error(result.message)
  const schedule = result.doc.scheduleData as Fields
  expect(schedule[heldList]).toEqual([Object.keys(kept).length === 0 ? heldRow : { ...heldRow, grs: { passthrough: kept } }])
  expect(schedule[carriedList]).toEqual([{ mspdiElement: { UID: CARRIED_UID, ...carried } }])
})

// Spec: JCR-32, IMPS-878, EX-52
it.each(PROJECT_OMISSIONS)('applies $rowScope to Project/$elementPath in 1.x', ({ elementPath, rowScope }) => {
  const path = elementPath.split('/')
  const definitionPath = path.slice(0, -1)
  const valueList = fieldsAt(path.slice(-1), VALUE_LIST)
  const textDefinition = { ...TEXT_DEFINITION, ...valueList }
  const isCostField = rowScope === 'costFieldOnly'
  const original = isCostField
    ? fieldsAt(definitionPath, [{ ...COST_DEFINITION, ...valueList }, textDefinition])
    : definitionPath.length === 0 ? fieldsAt(path, FINISH) : fieldsAt(definitionPath, { ...TEXT_DEFINITION, ...fieldsAt(path.slice(-1), FINISH) })
  const result = convertSemver1ToSemver2({
    grsJsonVersion: '1.1.0',
    scheduleData: { project: { grs: { passthrough: original } } },
  }, '2.0.0')

  if (!result.ok) throw new Error(result.message)
  expect(result.doc).toHaveProperty('scheduleData.project', isCostField
    ? { grs: { passthrough: fieldsAt(definitionPath, [COST_DEFINITION, textDefinition]) } }
    : definitionPath.length === 0 ? {} : { grs: { passthrough: fieldsAt(definitionPath, TEXT_DEFINITION) } })
})

// Spec: JCR-32, IMPS-878, DF-3
it.each(ROW_OMISSIONS.filter(({ rowScope }) => rowScope === 'everyRow'))('omits $entity/$elementPath in held and carried alpha rows', ({ entity, elementPath }) => {
  const [name, ...descendants] = elementPath.split('/')
  if (name === undefined) throw new Error('Missing omission element name')
  const fields = descendants.length === 0 ? { [name]: '1' } : {}
  const children = descendants.length === 0 ? [] : [{ name, fields: fieldsAt(descendants, '1') }]
  const rowCarry = { carry: fields, carryElements: children }
  const alpha = alphaDocumentOf(entity === 'Task' ? [rowCarry] : [{}])
  const result = convertAlphaToBeta({
    ...alpha,
    schedule: {
      ...alpha.schedule,
      project: {
        ...alpha.schedule.project,
        carryElements: [
          ...alpha.schedule.project.carryElements,
          { name: entity, ordinal: 0, fields: { UID: CARRIED_UID, ...fields }, children },
        ],
      },
      calendars: [{ ...HELD_ROWS.Calendar, ...(entity === 'Calendar' ? rowCarry : {}) }],
      resources: [{ ...HELD_ROWS.Resource, ...(entity === 'Resource' ? rowCarry : {}) }],
      assignments: [{ ...HELD_ROWS.Assignment, ...(entity === 'Assignment' ? rowCarry : {}) }],
    },
  }, BETA_VERSION)

  if (!result.ok) throw new Error(result.message)
  const [heldList, carriedList] = ROW_LISTS[entity]
  const schedule = result.beta.scheduleData as Fields
  const kept = descendants.length === 0 ? {} : { [name]: [''] }
  expect(schedule[heldList]).toHaveLength(1)
  if (descendants.length === 0) expect(schedule[heldList]).not.toHaveProperty('0.grs.passthrough')
  else expect(schedule[heldList]).toHaveProperty('0.grs.passthrough', kept)
  expect(schedule[carriedList]).toContainEqual(expect.objectContaining({ mspdiElement: { UID: CARRIED_UID, ...kept } }))
})

// Spec: JCR-32, FR-073
it('converts alpha task columns and reports affected rows once even when two stores carry the same element', () => {
  const alpha = alphaDocumentOf([
    {
      calendarUid: 1,
      carry: { CalendarUID: '1', '#StopCountedFrom': 'PT1H', '#FutureNote': 'keep' },
      carryElements: [{ name: 'CalendarUID', fields: { value: '2' } }],
    },
    { calendarUid: -1, carry: { '#StopCountedFrom': 'PT2H' } },
    { calendarUid: 100 },
    { calendarUid: null },
    {},
  ])
  const before = structuredClone(alpha)
  const result = convertBetween(VERSIONS, alpha, 0, newestIndex(VERSIONS))
  if (!result.ok) throw new Error(result.message)

  const schedule = result.doc.scheduleData as {
    tasks: Fields[]
    project: Fields
    resources: Fields[]
    passthroughTasks: { mspdiElement: Fields }[]
  }
  expect(schedule.tasks.map((task) => Object.hasOwn(task, 'calendarUid'))).toEqual([false, false, false, false, false])
  expect(schedule.tasks[0]).toHaveProperty('grs.passthrough', { '#FutureNote': 'keep' })
  expect(schedule.project).toHaveProperty('calendarUid', 1)
  expect(schedule.resources[0]).toHaveProperty('calendarUid', 1)
  expect(schedule.passthroughTasks.map(({ mspdiElement }) => mspdiElement)).toEqual([SUMMARY, BLANK])
  expect(result.notes.filter((note: string) => note.startsWith('DATA LOSS: The converter dropped Task'))).toEqual([
    `${COLUMN_NOTE} (3 times; 2, 3, 4)`,
    `${RETIRED_NOTE} (2 times; 2, 3)`,
    `${TASK_NOTE} (1 row)`,
  ])
  expect(result.notes.join('\n')).not.toMatch(/A task named a calendar|A task calendar uid|joined into one array/)
  expect(alpha).toEqual(before)
})

// Spec: JCR-29, JCR-32
it.each([
  ['schemaVersionUtc', BETA_VERSION],
  ['grsJsonVersion', '1.1.0'],
])('converts %s %s and preserves original calendar values in carried rows', (key, value) => {
  if (key === undefined || value === undefined) throw new Error('Missing version fixture')
  const document = {
    [key]: value,
    scheduleData: {
      project: { calendarUid: 1 },
      resources: [{ uid: 8, calendarUid: 1 }],
      calendars: [{ uid: 1 }],
      passthroughCalendars: [{ mspdiElement: { UID: '10' } }],
      passthroughTasks: [{ mspdiElement: SUMMARY }, { precedingTaskUid: 2, mspdiElement: BLANK }],
      tasks: [
        { uid: 2, calendarUid: 1, grs: { taskGroupId: GROUP_ID, passthrough: { CalendarUID: '1', '#StopCountedFrom': 'PT1H' } } },
        { uid: 3, grs: { taskGroupId: GROUP_ID, passthrough: { CalendarUID: '-1', '#FutureNote': 'keep' } } },
        { uid: 4, grs: { taskGroupId: GROUP_ID, passthrough: { '#StopCountedFrom': 'PT2H' } } },
      ],
    },
  }
  const before = structuredClone(document)
  const source = detectVersion(VERSIONS, document)
  expect(source.kind).toBe('version')
  const result = convertBetween(VERSIONS, document, source.index, newestIndex(VERSIONS))
  if (!result.ok) throw new Error(result.message)
  expect(result.doc.scheduleData).toEqual({
    ...before.scheduleData,
    tasks: [
      { uid: 2, grs: { taskGroupId: GROUP_ID } },
      { uid: 3, grs: { taskGroupId: GROUP_ID, passthrough: { '#FutureNote': 'keep' } } },
      { uid: 4, grs: { taskGroupId: GROUP_ID } },
    ],
  })
  expect(result.notes).toEqual([`${COLUMN_NOTE} (2)`, `${RETIRED_NOTE} (2 times; 2, 4)`, `${TASK_NOTE} (2 rows)`])
  expect(document).toEqual(before)
})

// Spec: JCR-28
it('offers no conversion target for a same-major file with a retired column', () => {
  const document = { grsJsonVersion: '2.1.0', scheduleData: { tasks: [{ uid: 2, calendarUid: 1 }] } }
  const source = detectVersion(VERSIONS, document)
  expect(source.kind).toBe('version')
  expect(source.index).toBe(newestIndex(VERSIONS))
  expect(targetIndexes(VERSIONS, source.index)).toEqual([])
})

// Spec: JCR-32, IMPS-878, EX-52, EX-19
it('converts alpha carries by entity and scope after placing carried rows and preserves other baseline fields', () => {
  const alpha = alphaDocumentOf([{
    carry: { Work: 'PT1H', Duration: 'PT2H' },
    carryElements: [
      { name: 'Baseline', fields: { Work: 'PT1H' } },
      { name: 'Baseline', fields: { Number: '0', Start: START, Finish: FINISH, Work: 'PT1H' } },
    ],
  }])
  const source = {
    ...alpha,
    schedule: {
      ...alpha.schedule,
      project: {
        ...alpha.schedule.project,
        carry: { xmlns: PARTNER_NAMESPACE, FinishDate: FINISH, DefaultStandardRate: '12', DefaultOvertimeRate: '24' },
        carryElements: [
          ...alpha.schedule.project.carryElements,
          { name: 'FinishDate', fields: { Value: FINISH } },
          { name: 'Resource', ordinal: 0, fields: { UID: '0', IsNull: '1', Work: 'PT1H' } },
          { name: 'Resource', ordinal: 1, fields: { Work: 'PT2H' } },
          { name: 'Assignment', ordinal: 0, fields: { UID: '19', TaskUID: '0', ResourceUID: '8', Units: '0.5', Work: 'PT1H' } },
        ],
      },
      resources: [{
        uid: 8, calendarUid: 1, carry: { Work: 'PT1H' },
        carryElements: [{ name: 'Work', fields: { Value: 'PT2H' } }],
      }],
      assignments: [
        {
          uid: 20, taskUid: 2, resourceUid: 8, carry: { Units: '0.5', Work: 'PT1H' },
          carryElements: [{ name: 'Work', fields: { Value: 'PT2H' } }, { name: 'Units', fields: { Value: '0.75' } }],
        },
        { uid: 21, taskUid: 2, resourceUid: null, carry: { Units: '0.5', Work: 'PT1H' } },
      ],
    },
  }
  const before = structuredClone(source)
  const result = convertAlphaToBeta(source, BETA_VERSION)
  if (!result.ok) throw new Error(result.message)
  const schedule = result.beta.scheduleData as Fields
  expect(schedule.project).toHaveProperty('grs.passthrough', {
    '#xmlns': PARTNER_NAMESPACE, DefaultStandardRate: '12', DefaultOvertimeRate: '24',
  })
  expect(schedule.tasks).toMatchObject([{ grs: { passthrough: { Baseline: ['', { Number: '0', Start: START, Finish: FINISH }] } } }])
  expect(schedule.tasks).not.toHaveProperty('0.grs.passthrough.Work')
  expect(schedule.tasks).not.toHaveProperty('0.grs.passthrough.Duration')
  expect(schedule.resources).not.toHaveProperty('0.grs')
  expect(schedule.passthroughResources).toEqual([
    { mspdiElement: { UID: '0', IsNull: '1' } },
    { mspdiElement: { Work: 'PT2H' } },
  ])
  expect(schedule.passthroughResources).not.toHaveProperty('0.mspdiElement.Work')
  expect(schedule.assignments).toEqual([
    { uid: 20, taskUid: 2, resourceUid: 8 },
    { uid: 21, taskUid: 2, grs: { passthrough: { Units: '0.5' } } },
  ])
  expect(schedule.passthroughAssignments).toMatchObject([{ mspdiElement: { UID: '19', Units: '0.5' } }])
  expect(schedule.passthroughAssignments).not.toHaveProperty('0.mspdiElement.Work')
  expect(result.notes.filter((note) => note.includes('joined into one array'))).toEqual([
    'A passthrough value and a passthrough element had the same MSPDI name and were joined into one array (assignment 20) (Units)',
  ])
  expect(result.notes.filter((note) => note.includes('MSPDI passthrough values'))).toEqual([
    'DATA LOSS: The converter dropped Project MSPDI passthrough values (1 row)',
    `${TASK_NOTE} (1 row)`,
    'DATA LOSS: The converter dropped Resource MSPDI passthrough values (2 rows)',
    'DATA LOSS: The converter dropped Assignment MSPDI passthrough values (3 rows)',
  ])
  expect(source).toEqual(before)
})

// Spec: JCR-32, EX-52
it('converts cost values by exact FieldID in both forms of passthrough and prunes only emptied containers', () => {
  const cost = { FieldID: '007', Value: '42' }
  const text = { FieldID: '7', Value: 'keep' }
  const undefinedField = { FieldID: '8', Value: 'also keep' }
  const valueList = { Value: [{ Value: 'option' }] }
  const costDefinition = { FieldID: '007', CFType: '+00', Alias: 'Cost' }
  const textDefinition = { FieldID: '7', CFType: '7', ValueList: valueList }
  const source = {
    grsJsonVersion: '1.1.0',
    scheduleData: {
      project: { grs: { passthrough: {
        ExtendedAttributes: [
          { ExtendedAttribute: { ...costDefinition, ValueList: valueList } },
          { ExtendedAttribute: textDefinition },
        ],
      } } },
      tasks: [{ uid: 2, grs: { passthrough: { ExtendedAttribute: [cost, text, undefinedField] } } }],
      passthroughTasks: [{ mspdiElement: { UID: '0', ExtendedAttribute: cost } }],
      resources: [{ uid: 8, grs: { passthrough: { ExtendedAttribute: cost, Baseline: { Work: 'PT1H' } } } }],
      passthroughResources: [{ mspdiElement: { UID: '0', ExtendedAttribute: [text, cost] } }],
      assignments: [{ uid: 3, taskUid: 2, grs: { passthrough: { ExtendedAttribute: cost, Units: '0.4' } } }],
      passthroughAssignments: [{
        mspdiElement: { UID: '4', ExtendedAttribute: [cost, text], Baseline: [{ Cost: '42' }, { Number: '2', Cost: '43' }] },
      }],
    },
  }
  const before = structuredClone(source)
  const result = convertSemver1ToSemver2(source, '2.0.0')
  if (!result.ok) throw new Error(result.message)
  expect(result.doc.scheduleData).toEqual({
    project: { grs: { passthrough: {
      ExtendedAttributes: [{ ExtendedAttribute: costDefinition }, { ExtendedAttribute: textDefinition }],
    } } },
    tasks: [{ uid: 2, grs: { passthrough: { ExtendedAttribute: [text, undefinedField] } } }],
    passthroughTasks: [{ mspdiElement: { UID: '0' } }],
    resources: [{ uid: 8, grs: { passthrough: { Baseline: '' } } }],
    passthroughResources: [{ mspdiElement: { UID: '0', ExtendedAttribute: [text] } }],
    assignments: [{ uid: 3, taskUid: 2, grs: { passthrough: { Units: '0.4' } } }],
    passthroughAssignments: [{ mspdiElement: { UID: '4', ExtendedAttribute: [text], Baseline: ['', { Number: '2' }] } }],
  })
  expect(result.notes).toEqual([
    'DATA LOSS: The converter dropped Project MSPDI passthrough values (1 row)',
    `${TASK_NOTE} (2 rows)`,
    'DATA LOSS: The converter dropped Resource MSPDI passthrough values (2 rows)',
    'DATA LOSS: The converter dropped Assignment MSPDI passthrough values (2 rows)',
  ])
  expect(source).toEqual(before)
})

// Spec: JCR-32, IMPS-878, EX-41, SCN-699
it('drops assignment dates and units only where the document holds both the task and the resource', () => {
  const grs = { passthrough: { Units: '0.4', Start: START, Finish: FINISH } }
  const source = {
    grsJsonVersion: '1.1.0',
    scheduleData: {
      tasks: [{ uid: 2 }, { uid: 3, parentTaskUid: 2 }],
      resources: [{ uid: 8, grs: { passthrough: { Baseline: '' } } }],
      passthroughResources: [{ mspdiElement: { UID: '9', Name: 'Carried analyst' } }],
      assignments: [
        { uid: 11, taskUid: 3, resourceUid: 8, grs },
        { uid: 12, taskUid: 3, grs },
        { uid: 13, taskUid: 3, resourceUid: 99, grs },
        { uid: 14, resourceUid: 8, grs },
        { uid: 15, taskUid: 99, resourceUid: 8, grs },
        { uid: 16, taskUid: 2, resourceUid: 8, grs },
        { uid: 17, taskUid: 3, resourceUid: 9, grs },
        { uid: 18, taskUid: 3, resourceUid: 9, grs },
        { uid: 19, taskUid: 2, resourceUid: 9, grs },
        { uid: 20, taskUid: 3, resourceUid: 8, grs },
        { uid: 21, taskUid: 99, resourceUid: 9, grs },
      ],
    },
  }
  const result = convertSemver1ToSemver2(source, '2.0.0')
  if (!result.ok) throw new Error(result.message)
  const omittedUids = new Set([11, 16, 20])
  expect(result.doc.scheduleData).toHaveProperty('assignments',
    source.scheduleData.assignments.map(({ grs: original, ...row }) => omittedUids.has(row.uid) ? row : { ...row, grs: original }))
  expect(result.notes).toEqual(['DATA LOSS: The converter dropped Assignment MSPDI passthrough values (3 rows)'])
})

// Spec: JCR-32, IMPS-878, EX-41, SCN-705
it('drops a carried assignment to no resource through 1.x conversion with one note, and writes no empty list', () => {
  expect(OMITTED_ROWS).toEqual(manuscript.omittedRows)
  const noResource = { mspdiElement: { UID: '30', TaskUID: '3', ResourceUID: '-65535', PercentWorkComplete: '50' } }
  const onSummary = { mspdiElement: { UID: '31', TaskUID: '0', ResourceUID: '8' } }
  const convertedWith = (passthroughAssignments: readonly unknown[]) => {
    const result = convertSemver1ToSemver2({ grsJsonVersion: '1.1.0', scheduleData: { tasks: [HELD_ROWS.Task], passthroughAssignments } }, '2.0.0')
    if (!result.ok) throw new Error(result.message)
    return result
  }
  const alone = convertedWith([noResource])
  expect(alone.doc.scheduleData).toEqual({ tasks: [HELD_ROWS.Task] })
  expect(alone.notes).toEqual(['DATA LOSS: The converter dropped Assignment MSPDI passthrough values (1 row)'])
  expect(convertedWith([noResource, onSummary]).doc.scheduleData).toHaveProperty('passthroughAssignments', [onSummary])
})

// Spec: JCR-32, IMPS-878, EX-38, SCN-708
it('SCN-708 keeps Units and Work of a material and of a cost, and drops both of a work resource', () => {
  const grs = { passthrough: { Units: '10', Work: 'PT10H0M0S', RemainingWork: 'PT10H0M0S' } }
  const scheduleData = {
    tasks: [HELD_ROWS.Task],
    resources: [{ uid: 8, type: 1 }, { uid: 9, type: 0 }, { uid: 10, type: 1, isCostResource: true }],
    assignments: [8, 9, 10].map((resourceUid) => ({ uid: resourceUid, taskUid: 2, resourceUid, grs })),
  }
  const result = convertSemver1ToSemver2({ grsJsonVersion: '1.1.0', scheduleData }, '2.0.0')
  if (!result.ok) throw new Error(result.message)
  const kept = { grs: { passthrough: { Units: '10', Work: 'PT10H0M0S' } } }
  expect(result.doc.scheduleData).toHaveProperty('assignments', [
    { uid: 8, taskUid: 2, resourceUid: 8 }, { uid: 9, taskUid: 2, resourceUid: 9, ...kept }, { uid: 10, taskUid: 2, resourceUid: 10, ...kept },
  ])
})

// Spec: JCR-32, IMPS-878, DF-3
it('keeps carried rows made entirely of omitted values through 1.x conversion without loss notes', () => {
  const mspdiElement = { Work: 'PT1H' }
  const scheduleData = {
    tasks: [HELD_ROWS.Task],
    resources: [HELD_ROWS.Resource],
    assignments: [HELD_ROWS.Assignment],
    passthroughTasks: [{ precedingTaskUid: HELD_ROWS.Task.uid, mspdiElement }],
    passthroughResources: [{ precedingResourceUid: HELD_ROWS.Resource.uid, mspdiElement }],
    passthroughAssignments: [{ precedingAssignmentUid: HELD_ROWS.Assignment.uid, mspdiElement }],
  }
  const result = convertSemver1ToSemver2({ grsJsonVersion: '1.1.0', scheduleData }, '2.0.0')

  if (!result.ok) throw new Error(result.message)
  expect(result.doc.scheduleData).toEqual(scheduleData)
  expect(result.notes).toEqual([])
})

// Spec: EX-19, GK-1
it.each([false, true])('converts xmlns without a note when #xmlns already exists: %s', (hasNamespaceNote) => {
  const namespaceNote = hasNamespaceNote ? { '#xmlns': SAVED_NAMESPACE } : {}
  const expected = { '#xmlns': hasNamespaceNote ? SAVED_NAMESPACE : PARTNER_NAMESPACE }
  const alpha = alphaDocumentOf([{}])
  const alphaResult = convertAlphaToBeta({
    ...alpha,
    schedule: {
      ...alpha.schedule,
      project: { ...alpha.schedule.project, carry: { xmlns: PARTNER_NAMESPACE, ...namespaceNote } },
    },
  }, BETA_VERSION)
  if (!alphaResult.ok) throw new Error(alphaResult.message)
  expect(alphaResult.beta).toHaveProperty('scheduleData.project.grs.passthrough', expected)
  expect(alphaResult.notes.join('\n')).not.toContain('xmlns')

  const semverResult = convertSemver1ToSemver2({
    grsJsonVersion: '1.1.0',
    scheduleData: { project: { grs: { passthrough: { xmlns: PARTNER_NAMESPACE, ...namespaceNote } } } },
  }, '2.0.0')
  if (!semverResult.ok) throw new Error(semverResult.message)
  expect(semverResult.doc).toHaveProperty('scheduleData.project.grs.passthrough', expected)
  expect(semverResult.notes).toEqual([])
})
