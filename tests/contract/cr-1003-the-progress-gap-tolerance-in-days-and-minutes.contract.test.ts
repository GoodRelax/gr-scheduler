// File: cr-1003-the-progress-gap-tolerance-in-days-and-minutes.contract.test: CR-1003 cut E: VS-6 compares the progress of a parent and its leaves as instants, and the allowed amount is working days plus minutes (SCN-1015 to SCN-1019, SCN-1022).

import { describe, expect, it } from 'vitest'

import { documentFromJson } from '../../src/adapter/document-codec/json-codec'
import { commandFromFieldCommit } from '../../src/adapter/input-command-translator/field-commit'
import type { InputContext } from '../../src/adapter/input-command-translator/input-command-translator'
import { findingText, shownTimesOf } from '../../src/adapter/screen-renderer/delay-diagnosis-report'
import type { FieldCommit, PropertyField } from '../../src/adapter/screen-renderer/screen-renderer'
import type { Document } from '../../src/entity/document-model/document/document'
import { diagnoseDelay, workingCalendarOf } from '../../src/entity/document-model/schedule/schedule'
import { emptySelection } from '../../src/entity/document-model/selection/selection'
import { emptyScreenSession } from '../../src/use-case/advance-screen-session/advance-screen-session'
import type { DocumentCommand } from '../../src/use-case/apply-document-change/apply-document-change'
import { editDocumentSettings, NOT_STORED_ZOOM_BOUNDS } from '../../src/use-case/edit-document/edit-document'
import { grsJsonFileOf } from '../fixtures/grs-json-file-document'
import { taskGroupDocument, taskOf } from '../unit/cr-541-stage'
import { LANGUAGES, partWord, settingLabel, settingsPanel, TEMPLATE, type Loose } from './cr-754-stage'
import { specTable, unbroken } from './spec-table'

interface Tolerance {
  readonly workingDays: number
  readonly minutes: number
}

const TOLERANCE = 'parentChildTaskProgressGapTolerance'
const PARENT = 700
const NEAR = 701
const FAR = 702

const cellOf = (table: string, id: string, heading: string): string =>
  unbroken(specTable(table).rows.find((one) => one.id === id)?.by[heading] ?? '')

describe('CR-1003 premise -- the clauses these cases are built from', () => {
  it('VS-6 compares instants in working minutes and a gap of exactly the allowed amount is not told', () => {
    const text = cellOf('T-311', 'VS-6', '観点')
    for (const clause of ['点は瞬間である', '頂点を打たない配下は基準日の瞬間（終了の側の読み）を点とする', '（ちょうどは判じない）']) expect(text).toContain(clause)
  })
})

// Why: the working day is 8:00 to 12:00 and 13:00 to 17:00, and 2027-05-17 is a Monday.
function documentOf(parentTo: string, children: readonly Loose[], tolerance: Tolerance | null, project: Loose = {}): Document {
  const raw = taskGroupDocument([{ id: '70000000-0000-4000-8000-000000000001', parentId: null }]) as Loose
  const groupId = raw['scheduleData'].taskGroups[0].id as string
  const plan = { start: '2027-05-03T08:00:00', finish: '2027-05-28T17:00:00', grs: { taskGroupId: groupId } }
  raw['scheduleData'].highestIssuedUid = 1000
  raw['scheduleData'].project = { ...raw['scheduleData'].project, statusDate: '2027-05-20T17:00:00', minutesPerDay: 480, ...project }
  raw['scheduleData'].tasks = [
    taskOf(PARENT, { ...plan, name: 'Outer wall', actualStart: plan.start, actualStop: parentTo }),
    ...children.map((child, at) => taskOf(NEAR + at, { ...plan, name: `Child ${at}`, parentTaskUid: PARENT, ...child })),
  ]
  delete raw['documentSettings'].delayDiagnosisSettings
  if (tolerance !== null) raw['documentSettings'].delayDiagnosisSettings = { [TOLERANCE]: tolerance }
  const read = documentFromJson(JSON.stringify(grsJsonFileOf(raw)))
  if (!read.ok) throw new Error(`premise: the document opens, was ${JSON.stringify(read.faults)}`)
  return read.document
}

const inProgressTo = (actualStop: string): Loose => ({ actualStart: '2027-05-03T08:00:00', actualStop })

const findingsOf = (document: Document): readonly Loose[] =>
  diagnoseDelay(document, workingCalendarOf(document.scheduleData)).findings
    .filter((one) => one.findingReason === 'parentProgressPointOutsideLeafDescendants' && one.taskUid === PARENT) as unknown as readonly Loose[]

describe('SCN-1015, VS-6: the gap is counted from instant to instant in working minutes', () => {
  it.each([
    ['2027-05-20T14:00:00', '2027-05-20T15:00:00', { workingDays: 0, minutes: 60 }, null],
    ['2027-05-20T14:00:00', '2027-05-20T15:00:00', { workingDays: 0, minutes: 59 }, 60],
    ['2027-05-20T10:00:00', '2027-05-20T14:00:00', { workingDays: 0, minutes: 60 }, 180],
    ['2027-05-20T10:00:00', '2027-05-20T14:00:00', { workingDays: 0, minutes: 180 }, null],
    ['2027-05-19T17:00:00', '2027-05-20T09:00:00', { workingDays: 0, minutes: 60 }, null],
    ['2027-05-18T10:00:00', '2027-05-19T14:00:00', { workingDays: 1, minutes: 0 }, 660],
    ['2027-05-18T10:00:00', '2027-05-19T14:00:00', { workingDays: 1, minutes: 180 }, null],
  ] as const)('the parent to %s, the nearer child to %s, %j allowed: outside minutes %s', (parent, child, tolerance, outside) => {
    const found = findingsOf(documentOf(parent, [inProgressTo(child), inProgressTo('2027-05-20T16:30:00')], tolerance))
    expect(found.map((one) => one['values'].outsideMinutes)).toEqual(outside === null ? [] : [outside])
    if (outside !== null) expect(found[0]?.['values']).toMatchObject({ leftmostTaskUid: NEAR, rightmostTaskUid: FAR, [TOLERANCE]: tolerance })
  })

  it('a parent after every child is judged by the same minutes', () => {
    const children = [inProgressTo('2027-05-20T09:00:00'), inProgressTo('2027-05-20T10:00:00')]
    expect(findingsOf(documentOf('2027-05-20T11:00:00', children, { workingDays: 0, minutes: 60 }))).toEqual([])
    expect(findingsOf(documentOf('2027-05-20T11:00:00', children, { workingDays: 0, minutes: 59 }))).toHaveLength(1)
  })

  // Spec: PL-3, PL-4
  it.each([
    ['suspended, resuming at 10:00', { ...inProgressTo('2027-05-12T17:00:00'), isSuspended: true, plannedResume: '2027-05-19T10:00:00' }],
    ['not started, starting at 10:00', { start: '2027-05-19T10:00:00' }],
  ] as const)('a child %s stands at that time of day', (_name, child) => {
    const near = (minutes: number): number => findingsOf(documentOf('2027-05-19T09:00:00', [child], { workingDays: 0, minutes })).length
    expect([near(60), near(59)]).toEqual([0, 1])
  })
})

describe('SCN-1016, VS-6: children that are all on plan stand at the status date and time', () => {
  const notDue = { start: '2027-05-24T08:00:00' }
  it.each([
    ['2027-05-20T17:00:00', 0],
    ['2027-05-19T17:00:00', 0],
    ['2027-05-18T17:00:00', 1],
  ] as const)('the parent to %s, no allowed amount in the document: %i findings', (parent, count) => {
    expect(findingsOf(documentOf(parent, [notDue, notDue], null))).toHaveLength(count)
  })
})

const H1 = { workingDays: 0, minutes: 60 }

function toldOf(document: Document, isTimeOfDayVisible: boolean, language: 'ja' | 'en' = 'ja'): { readonly text: string; readonly days: readonly string[] } {
  const schedule = document.scheduleData
  const report = diagnoseDelay(document, workingCalendarOf(schedule))
  const found = report.findings.filter((one) => one.findingReason === 'parentProgressPointOutsideLeafDescendants' && one.taskUid === PARENT)
  const one = found[0]
  if (found.length !== 1 || one === undefined) throw new Error(`premise: one finding of VS-6 on the parent, got ${found.length}`)
  const values = one.values as Loose
  return {
    text: findingText(one, language, shownTimesOf(report, schedule, isTimeOfDayVisible, null)),
    days: ['parentPointDay', 'leftmostPointDay', 'rightmostPointDay'].map((key) => String(values[key]).slice(0, 10)),
  }
}

describe('SCN-1022, VS-6, TX-7: the told points are the days the instants show, with the time of day when it is shown', () => {
  it.each([
    [false, '2027-05-18T17:00:00', '2027-05-20T17:00:00', '（2027/05/18）', '（2027/05/20 - 2027/05/20）', '2 稼働日外れている', '2027-05-18'],
    [true, '2027-05-20T10:00:00', '2027-05-20T14:00:00', '（2027/05/20 10:00）', '（2027/05/20 14:00 - 2027/05/20 14:00）', '3h 外れている', '2027-05-20'],
  ] as const)('time of day shown %s, the parent to %s, both children to %s', (isShown, parent, child, shownParent, shownChildren, outside, parentDay) => {
    const told = toldOf(documentOf(parent, [inProgressTo(child), inProgressTo(child)], H1), isShown)
    for (const part of [shownParent, shownChildren, outside, '（いまは 1h）']) expect(told.text).toContain(part)
    expect(told.days).toEqual([parentDay, '2027-05-20', '2027-05-20'])
  })

  // Spec: PL-3, PL-4, FR-014
  it.each([
    ['not started, due at 10:00', { start: '2027-05-19T10:00:00' }, '2027/05/19 10:00 - 2027/05/19 10:00'],
    ['suspended, resuming at 10:00', { ...inProgressTo('2027-05-12T17:00:00'), isSuspended: true, plannedResume: '2027-05-19T10:00:00' }, '2027/05/19 10:00 - 2027/05/19 10:00'],
    ['not due yet, read at the status date', { start: '2027-05-24T08:00:00' }, '2027/05/20 17:00 - 2027/05/20 17:00'],
  ] as const)('a child %s', (_name, child, shown) => {
    expect(toldOf(documentOf('2027-05-17T15:00:00', [child], H1), true, 'en').text).toContain(`(${shown})`)
  })

  it('a point that ends at 0:00 shows the day its text names', () => {
    const told = toldOf(documentOf('2027-05-18T00:00:00', [inProgressTo('2027-05-20T00:00:00')], H1, { defaultStartTime: '00:00:00', defaultFinishTime: '00:00:00' }), false)
    expect(told.days).toEqual(['2027-05-18', '2027-05-20', '2027-05-20'])
  })
})

describe('SCN-1019, IMPS-571: the working days of the allowed amount follow Project.minutesPerDay', () => {
  // Why: both of each pair are counted from Tuesday 17:00, the last one a minute past the allowed amount.
  it.each([
    [{ workingDays: 1, minutes: 0 }, '2027-05-19T16:00:00', '2027-05-19T16:01:00', '1d'],
    [{ workingDays: 0, minutes: 480 }, '2027-05-19T17:00:00', '2027-05-20T08:01:00', '8h'],
    [{ workingDays: 1, minutes: 123 }, '2027-05-20T09:03:00', '2027-05-20T09:04:00', '1d 2h 3m'],
  ] as const)('%j in a document of 420 minutes a day', (tolerance, within, past, shown) => {
    const told = (child: string): number => findingsOf(documentOf('2027-05-18T17:00:00', [inProgressTo(child)], tolerance, { minutesPerDay: 420 })).length
    expect([told(within), told(past)]).toEqual([0, 1])
    expect(fieldOf({ isTimeOfDayVisible: true, delayDiagnosisSettings: { [TOLERANCE]: tolerance } }).controls[0]?.text).toBe(shown)
  })
})

const fieldOf = (settings: Loose, language: 'ja' | 'en' = 'ja'): PropertyField => {
  const found = settingsPanel({ language, settings }).fields.filter((one) => one.name === settingLabel('K-140', language))
  if (found.length !== 1) throw new Error(`premise: one field of K-140 stands on the settings face, got ${found.length}`)
  return found[0] as PropertyField
}

function typedInto(document: Document, text: string): readonly DocumentCommand[] {
  const key = fieldOf((document.documentSettings ?? {}) as Loose).controls[0]?.key
  const context = { document, screen: emptyScreenSession.screen, selection: emptySelection() } as unknown as InputContext
  return commandFromFieldCommit({ row: 'K-140', key, text } as FieldCommit, context)
}

function settingsAfter(document: Document, text: string): Loose {
  const limits = { zoomMin: NOT_STORED_ZOOM_BOUNDS['S-97'], zoomMax: NOT_STORED_ZOOM_BOUNDS['S-98'], taskGroupLanesWidthWithoutTaskGroupPanel: 982 }
  const after = typedInto(document, text).reduce((held, command) => {
    const edited = editDocumentSettings(held, command as Parameters<typeof editDocumentSettings>[1], limits)
    if (!edited.ok) throw new Error(`the command was refused: ${JSON.stringify(edited.refusals)}`)
    return edited.document
  }, document)
  return (after.documentSettings ?? {}) as Loose
}

const templateWith = (tolerance: Tolerance, isTimeOfDayVisible: boolean): Document =>
  ({ ...TEMPLATE, documentSettings: { ...TEMPLATE.documentSettings, isTimeOfDayVisible, delayDiagnosisSettings: { [TOLERANCE]: tolerance } } }) as Document

describe('SCN-1017, IMPS-573, TX-14: the field keeps the days, hours and minutes as typed', () => {
  const UNIT = partWord('propertyField', 'workingDaysUnit', 'ja')
  it.each([
    [false, '2', 2, 0, '2', UNIT],
    [false, '1h', 0, 60, '1h', undefined],
    [false, '1d 2h 3m', 1, 123, '1d 2h 3m', undefined],
    [false, '0', 0, 0, '0', UNIT],
    [true, '2', 2, 0, '2d', undefined],
    [true, '8h', 0, 480, '8h', undefined],
    [true, '90m', 0, 90, '1h 30m', undefined],
    [true, '0', 0, 0, '0h', undefined],
    [true, '1d2h', 1, 120, '1d 2h', undefined],
    [true, '2d 30m', 2, 30, '2d 30m', undefined],
  ] as const)('time of day shown %s, typing %s: %i working days and %i minutes, shown as %s', (isShown, text, workingDays, minutes, shown, unit) => {
    const settings = settingsAfter(templateWith({ workingDays: 7, minutes: 7 }, isShown), text)
    expect(settings['delayDiagnosisSettings']).toEqual({ [TOLERANCE]: { workingDays, minutes } })
    const field = fieldOf(settings)
    expect([field.controls[0]?.text, field.text, field.unit]).toEqual([shown, shown, unit])
  })

  it.each(LANGUAGES)('%s: a document without the setting shows the default, one working day', (language) => {
    const field = fieldOf({ delayDiagnosisSettings: undefined }, language)
    expect([field.controls[0]?.kind, field.controls[0]?.text, field.unit]).toEqual(['text', '1', partWord('propertyField', 'workingDaysUnit', language)])
  })

  it.each(['1d', '1', '1d 0h', ' 1D '])('typing %j over one working day changes nothing and issues no command', (text) => {
    expect(typedInto(templateWith({ workingDays: 1, minutes: 0 }, true), text)).toEqual([])
  })

  it('typing 8h over 1d is a change: the two are different amounts once the working day has another length', () => {
    expect(typedInto(templateWith({ workingDays: 1, minutes: 0 }, true), '8h')).toHaveLength(1)
  })
})

describe('SCN-1018, IMPS-573: a text that is no length, or below zero, writes nothing', () => {
  it.each(['1 週', '', ' ', 'abc', '1.5', '1.5h', '-1', '-1h', '2h 1d', 'd', '9'.repeat(400)])('typing %j leaves 1h in the document and in the field', (text) => {
    const document = templateWith({ workingDays: 0, minutes: 60 }, false)
    expect(typedInto(document, text)).toEqual([])
    expect(fieldOf(document.documentSettings as Loose).controls[0]?.text).toBe('1h')
  })
})
