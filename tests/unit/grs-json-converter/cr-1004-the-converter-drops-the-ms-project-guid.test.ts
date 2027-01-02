// File: cr-1004-the-converter-drops-the-ms-project-guid.test: every step of the GRS JSON Version Converter drops the GUID of MS Project without a note (JCR-60, IMPS-2451, SCN-1034).
import { expect, it } from 'vitest'

import { ALPHA_SCHEMA_VERSION, convertAlphaToBeta } from '../../../tools/grs-json-converter/alpha-to-beta.mjs'
// @ts-expect-error -- The version router is a JavaScript module without declarations.
import { checkVersionTable, convertBetween, detectVersion, newestIndex } from '../../../tools/grs-json-converter/grs-json-versions.mjs'
import versionTable from '../../../tools/grs-json-converter/grs-json-versions.json'
import { relocateSettingsInSemver2 } from '../../../tools/grs-json-converter/relocate-settings-in-2.mjs'
import { betaOpenRefusals } from './beta-opens'

type Obj = Record<string, any>

const VERSIONS = checkVersionTable(versionTable)
const MADE_UP_NODE = '0123456789AB'
const GUID = { GUID: `00000001-AAAA-11F0-8000-${MADE_UP_NODE}` }
const GROUP_ID = '11111111-1111-4111-8111-111111111111'
const DATES = { start: '2026-12-01T08:00:00', finish: '2026-12-04T17:00:00' }
const INK = { color: { type: 'theme' }, opacityPercent: 100 }
const STYLE = { taskShape: 'rectangle', fill: INK, stroke: { ...INK, widthPx: 1 } }
const WORKING_TIMES = [{ fromTime: '08:00:00', toTime: '17:00:00' }]
const WEEK_DAYS = [2, 3, 4, 5, 6].map((dayType) => ({ dayType, dayWorking: true, workingTimes: WORKING_TIMES }))

/** @purity pure */
function documentOf(version: string, guid: Obj = GUID): Obj {
  const alone = Object.keys(guid).length === 0 ? [] : [{ mspdiElement: guid }]
  return { grsJsonVersion: version, scheduleData: {
    scheduleDataTimeZone: { utcOffset: '+09:00' },
    project: { calendarUid: 1, name: 'Shop', ...(alone.length === 0 ? {} : { grs: { passthrough: guid } }) },
    calendars: [{ uid: 1, isBaseCalendar: true, weekDays: WEEK_DAYS, ...(alone.length === 0 ? {} : { grs: { passthrough: guid } }) }],
    passthroughCalendars: [{ mspdiElement: { UID: '0', ...guid } }],
    tasks: [{ uid: 3, name: 'Design', ...DATES, grs: { taskGroupId: GROUP_ID, style: STYLE, passthrough: { WBS: '1', ...guid } } }],
    passthroughTasks: [{ mspdiElement: { UID: '0', Name: 'Shop', ...guid } }],
    resources: [{ uid: 6, name: 'Analyst', grs: { passthrough: { Initials: 'A', ...guid } } }],
    ...(alone.length === 0 ? {} : { passthroughResources: alone }),
    assignments: [{ uid: 11, taskUid: 3, resourceUid: 6, grs: { passthrough: { Delay: '0', ...guid } } }],
    passthroughAssignments: [{ precedingAssignmentUid: 11, mspdiElement: { UID: '14', TaskUID: '0', ResourceUID: '6', ...guid } }],
    taskGroups: [{ id: GROUP_ID, name: 'Design' }],
  } }
}

/** @purity pure */
function convertedToNewest(document: Obj): { readonly doc: Obj; readonly notes: readonly string[] } {
  const result = convertBetween(VERSIONS, document, detectVersion(VERSIONS, document).index, newestIndex(VERSIONS))
  if (!result.ok) throw new Error(result.message)
  return { doc: result.doc as Obj, notes: result.notes }
}

// Spec: JCR-60, IMPS-2451, FR-073
it.each(['1.1.0', '2.0.0'])('SCN-1034: from %s the page drops the GUID of every row, keeps the WBS, and writes no note', (version) => {
  const { doc, notes } = convertedToNewest(documentOf(version))
  expect(JSON.stringify(doc)).not.toMatch(new RegExp(`"GUID"|${MADE_UP_NODE}`))
  expect(doc.scheduleData.tasks[0].grs.passthrough).toEqual({ WBS: '1' })
  expect(doc.scheduleData.passthroughTasks).toEqual([{ mspdiElement: { UID: '0', Name: 'Shop' } }])
  expect(doc.scheduleData.project, 'an empty grs goes with the GUID').not.toHaveProperty('grs')
  expect(doc.scheduleData, 'an empty list goes with the GUID').not.toHaveProperty('passthroughResources')
  expect(notes).toEqual([])
  expect(doc).toEqual(convertedToNewest(documentOf(version, {})).doc)
  expect(betaOpenRefusals(doc)).toEqual([])
})

// Spec: JCR-60, IMPS-2451
it.each(['1.1.0', '2.0.0'])('from %s the page drops the owner, directory and secondary GUIDs, and keeps the GUIDs that tie a field to its choices', (version) => {
  const text = GUID.GUID
  const definition = { FieldID: '188743731', Guid: 'FIELD', Ltuid: 'TABLE', DefaultGuid: 'CHOICE' }
  const plain = documentOf(version, {})
  plain.scheduleData.project.grs = { passthrough: { ExtendedAttributes: { ExtendedAttribute: definition } } }
  const given = structuredClone(plain)
  given.scheduleData.project.grs.passthrough.ExtendedAttributes.ExtendedAttribute.SecondaryGuid = text
  Object.assign(given.scheduleData.resources[0].grs.passthrough, { ActiveDirectoryGUID: text, AssnOwnerGuid: text })
  Object.assign(given.scheduleData.assignments[0].grs.passthrough, { AssnOwnerGuid: text })
  Object.assign(given.scheduleData.passthroughAssignments[0].mspdiElement, { AssnOwnerGuid: text })
  given.scheduleData.passthroughResources = [{ mspdiElement: { ActiveDirectoryGUID: text } }]
  const converted = convertedToNewest(given)
  expect(converted).toEqual(convertedToNewest(plain))
  expect(converted.doc.scheduleData.project.grs.passthrough.ExtendedAttributes.ExtendedAttribute).toEqual(definition)
  expect(converted.notes).toEqual([])
})

// Spec: JCR-60, IMPS-2451
it.each(['1.1.0', '2.0.0'])('from %s the page drops a GUID under an element that the xsd does not name, and keeps the UIDs', (version) => {
  const lists = (guid: Obj): Obj => ({
    BoardColumns: { BoardColumn: [{ UID: '1', Name: 'To do', ...guid }, { UID: '2', Name: 'Done', ...guid }] },
    Sprints: { Sprint: { UID: '5', Name: 'Sprint 1', ...guid } },
    FutureList: { FutureRow: [{ FutureCell: { Name: 'deep', ...guid, ...(guid.GUID === undefined ? {} : { FutureGuid: guid.GUID }) } }] },
  })
  const documentWith = (guid: Obj): Obj => {
    const given = documentOf(version, {})
    const nested = Object.keys(guid).length === 0 ? {} : { grs: { passthrough: guid } }
    given.scheduleData.project.grs = { passthrough: lists(guid) }
    Object.assign(given.scheduleData.tasks[0].grs.passthrough, { BoardColumnUID: '2', SprintUID: '5', ...lists(guid) })
    Object.assign(given.scheduleData.passthroughTasks[0].mspdiElement, lists(guid))
    given.scheduleData.calendars[0].weekDays = WEEK_DAYS.map((day) => ({ ...day, ...nested }))
    return given
  }
  const { doc, notes } = convertedToNewest(documentWith(GUID))
  expect(JSON.stringify(doc)).not.toContain(MADE_UP_NODE)
  expect(doc).toEqual(convertedToNewest(documentWith({})).doc)
  expect(doc.scheduleData.project.grs.passthrough).toEqual(lists({}))
  expect(doc.scheduleData.tasks[0].grs.passthrough).toMatchObject({ BoardColumnUID: '2', SprintUID: '5' })
  expect(notes).toEqual([])
  expect(betaOpenRefusals(doc)).toEqual([])
})

// Spec: JCR-60
it('step JCS-4 drops the GUID from a document that already holds the taskGroupTree, and leaves the argument as it was', () => {
  const given = convertedToNewest(documentOf('2.0.0', {})).doc
  given.scheduleData.tasks[0].grs.passthrough.GUID = GUID.GUID
  const before = JSON.stringify(given)
  const result = relocateSettingsInSemver2(given)
  expect(JSON.stringify(given)).toBe(before)
  expect(result).toMatchObject({ ok: true, notes: [] })
  expect(JSON.stringify(result)).not.toContain(MADE_UP_NODE)
})

// Spec: JCR-60, JCS-1
it('drops the GUID of an alpha document without a note', () => {
  const row = { carry: GUID }
  const alpha = (carried: Obj): Obj => ({
    schemaVersion: ALPHA_SCHEMA_VERSION, documentSettings: {},
    schedule: {
      project: { calendarUid: 1, scheduleDataTimeZone: 'UTC+00:00', ...carried, carryElements: [{ name: 'Task', ordinal: 0, fields: { UID: '0', ...carried.carry } }] },
      calendars: [{ uid: 1, isBaseCalendar: true, ...carried }],
      tasks: [{ uid: 2, ...DATES, ...carried }],
      resources: [{ uid: 8, ...carried }],
      assignments: [{ uid: 20, taskUid: 2, resourceUid: 8, ...carried }],
      taskGroups: [{ id: GROUP_ID }], taskGroupMembers: [{ taskUid: 2, taskGroupId: GROUP_ID }], taskVisuals: [],
    },
  })
  const [withGuid, plain] = [row, {}].map((carried) => convertAlphaToBeta(alpha(carried), '2026-11-29T06:07:34Z'))
  if (!withGuid!.ok || !plain!.ok) throw new Error('the alpha document is refused')
  expect(JSON.stringify(withGuid!.beta)).not.toContain(MADE_UP_NODE)
  expect(withGuid!.beta).toEqual(plain!.beta)
  expect(withGuid!.notes).toEqual(plain!.notes)
})
