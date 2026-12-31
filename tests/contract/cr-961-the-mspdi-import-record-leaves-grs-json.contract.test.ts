// File: MSPDI import record omission: Verifies MSPDI intake, legacy conversion, and GRS JSON validation.

import { expect, it } from 'vitest'

import { documentFromJson, jsonFromDocument } from '../../src/adapter/document-codec/document-codec'
import { MSPDI_NAMESPACE, documentFromMspdi } from '../../src/adapter/document-codec/mspdi-codec'
import emptyDocument from '../../src/framework/single-html-shell/empty-document.json'
import { importDocument } from '../../src/use-case/import-document/import-document'
import { ALPHA_SCHEMA_VERSION, convertAlphaToBeta } from '../../tools/grs-json-converter/alpha-to-beta.mjs'
import { convertEarlyBetaToSemver } from '../../tools/grs-json-converter/early-beta-to-semver.mjs'
import { convertSemver1ToSemver2 } from '../../tools/grs-json-converter/semver-1-to-2.mjs'

const CURRENT_VERSION = emptyDocument.grsJsonVersion
const EARLY_BETA_VERSION = '2026-11-29T06:07:34Z'
const SEMVER_ONE_VERSION = '1.1.0'
const CONVERTED_VERSION = '2.0.0'
const PROJECT_CALENDAR_UID = 1
const TASK_UID = 2
const TASK_NAME = 'Design'
const TASK_START = '2027-01-04T08:00:00'
const TASK_FINISH = '2027-01-04T17:00:00'
const IMPORT_RECORD = { importedAt: '2027-01-04T09:00:00Z', fileName: 'master.xml' }
const OMISSION_NOTE = 'DATA LOSS: The converter dropped ScheduleData.lastMspdiImport'
const LEGACY_SCHEDULE = { ...emptyDocument.scheduleData, lastMspdiImport: IMPORT_RECORD }
const MSPDI = `<Project xmlns="${MSPDI_NAMESPACE}">
  <SaveVersion>12</SaveVersion>
  <Name>Plan</Name>
  <CalendarUID>${PROJECT_CALENDAR_UID}</CalendarUID>
  <Calendars><Calendar>
    <UID>${PROJECT_CALENDAR_UID}</UID><Name>Standard</Name><IsBaseCalendar>1</IsBaseCalendar>
    <WeekDays><WeekDay><DayType>2</DayType><DayWorking>1</DayWorking></WeekDay></WeekDays>
  </Calendar></Calendars>
  <Tasks><Task>
    <UID>${TASK_UID}</UID><ID>1</ID><Name>${TASK_NAME}</Name><OutlineNumber>1</OutlineNumber><OutlineLevel>1</OutlineLevel>
    <Start>${TASK_START}</Start><Finish>${TASK_FINISH}</Finish><Milestone>0</Milestone><Summary>0</Summary>
  </Task></Tasks>
</Project>`

// Spec: FR-021, FR-056, SCN-686
it.each([
  { choice: 'replace', documentMergeCount: 0 },
  { choice: 'merge', documentMergeCount: 1 },
] as const)(
  'SCN-686 leaves no import record after MSPDI $choice',
  /** @purity non-pure */
  ({ choice, documentMergeCount }) => {
    const current = documentFromJson(JSON.stringify(emptyDocument), CURRENT_VERSION)
    if (!current.ok) throw new Error(JSON.stringify(current.faults))
    const incoming = documentFromMspdi(MSPDI, current.document)
    if (!incoming.ok) throw new Error(JSON.stringify(incoming.faults))
    expect(incoming.document.scheduleData).not.toHaveProperty('lastMspdiImport')

    const outcome = importDocument({
      current: current.document,
      incoming: incoming.document,
      format: 'mspdi',
      choice,
      isValidationPassed: true,
      isAnotherOpenInProgress: false,
      isUnsavedEditsDiscardConfirmed: true,
      merge: null,
      defaultSettings: current.document.documentSettings ?? {},
      importSessionId: '96100000-0000-4000-8000-000000000003',
    })
    if (!outcome.ok) throw new Error(JSON.stringify(outcome.refusal))
    expect(outcome.document.scheduleData.tasks).toMatchObject([{ name: TASK_NAME }])
    expect(outcome.document.scheduleData).not.toHaveProperty('lastMspdiImport')
    expect(outcome.report.documentMergeCount).toBe(documentMergeCount)
    expect(JSON.parse(jsonFromDocument(outcome.document)).scheduleData).not.toHaveProperty('lastMspdiImport')
  },
)

// Spec: FR-073, JCR-32, SCN-687
it('SCN-687 converts a 1.x document, reports one omission, and passes GRS JSON validation', /** @purity non-pure */ () => {
  const converted = convertSemver1ToSemver2({
    ...emptyDocument,
    grsJsonVersion: SEMVER_ONE_VERSION,
    scheduleData: LEGACY_SCHEDULE,
  }, CONVERTED_VERSION)
  if (!converted.ok) throw new Error(converted.message)
  expect(converted.doc.scheduleData).toEqual(emptyDocument.scheduleData)
  expect(converted.notes).toEqual([OMISSION_NOTE])
  expect(documentFromJson(JSON.stringify(converted.doc), CURRENT_VERSION).ok).toBe(true)
})

// Spec: IMPS-1389, RS-25
it('uses the existing unknown-column decision for a same-major document with the retired key', /** @purity non-pure */ () => {
  const withLegacySchedule = { ...emptyDocument, scheduleData: LEGACY_SCHEDULE }
  expect(documentFromJson(JSON.stringify(withLegacySchedule), CURRENT_VERSION)).toMatchObject({
    ok: false,
    reason: 'RS-25',
    faults: [{ at: '/scheduleData/lastMspdiImport' }],
    repair: { unknownColumns: ['lastMspdiImport'] },
  })
})

// Spec: FR-073, JCR-29
it('drops the early beta import record and reports the omission once across both steps', /** @purity non-pure */ () => {
  const earlyBeta = { schemaVersionUtc: EARLY_BETA_VERSION, scheduleData: LEGACY_SCHEDULE }
  const first = convertEarlyBetaToSemver(earlyBeta, EARLY_BETA_VERSION, '1.0.0')
  if (!first.ok) throw new Error(first.message)
  expect(first.doc.scheduleData).toEqual(emptyDocument.scheduleData)
  expect(first.notes).toEqual([OMISSION_NOTE])

  const second = convertSemver1ToSemver2(first.doc, CONVERTED_VERSION)
  if (!second.ok) throw new Error(second.message)
  expect(second.notes).toEqual([])
})

const ALPHA_SCHEDULE = {
  project: { scheduleDataTimeZone: 'UTC+00:00', calendarUid: PROJECT_CALENDAR_UID },
  calendars: [{ uid: PROJECT_CALENDAR_UID, isBaseCalendar: true }],
  tasks: [{ uid: TASK_UID, name: TASK_NAME, start: TASK_START, finish: TASK_FINISH }],
  resources: [],
  assignments: [],
  taskGroups: [{ id: '96100000-0000-4000-8000-000000000004', name: 'Planning' }],
  taskGroupMembers: [{ taskUid: TASK_UID, taskGroupId: '96100000-0000-4000-8000-000000000004' }],
  taskVisuals: [],
}

// Spec: FR-073
it.each([
  { location: 'schedule', schedule: { ...ALPHA_SCHEDULE, lastMspdiImport: IMPORT_RECORD } },
  { location: 'scheduleData', schedule: ALPHA_SCHEDULE, scheduleData: { lastMspdiImport: IMPORT_RECORD } },
])(
  'reports the omitted record in an alpha file with the key under $location',
  /** @purity non-pure */
  ({ schedule, scheduleData }) => {
    const converted = convertAlphaToBeta({
      schemaVersion: ALPHA_SCHEMA_VERSION,
      schedule,
      ...(scheduleData === undefined ? {} : { scheduleData }),
      documentSettings: {},
    }, EARLY_BETA_VERSION)
    if (!converted.ok) throw new Error(converted.message)
    expect(converted.beta.scheduleData).not.toHaveProperty('lastMspdiImport')
    expect(converted.notes.filter((note) => note === OMISSION_NOTE)).toEqual([OMISSION_NOTE])
  },
)
