// File: codex-uat-c-timestamps-are-converted-before-derived-values.contract.test: Regression (UAT before beta, root C): fractional seconds and offsets are converted before percent, Stop and slopes are derived (IMPS-764, IMPS-420, EX-6).

import { expect, it } from 'vitest'

import { jsonFromDocument } from '../../src/adapter/document-codec/document-codec'
import type { Document } from '../../src/entity/document-model/document/document'
import { workingCalendarOf, workingTimeCounterOf } from '../../src/entity/document-model/schedule/schedule'
import { actualToPlannedDurationPercent } from '../../src/use-case/edit-document/actual-to-planned-duration-percent'
import { asOpenedForTheCheck } from '../../src/framework/single-html-shell/document-open-flow'
import { convertSemver1ToSemver2 } from '../../tools/grs-json-converter/semver-1-to-2.mjs'
import { relocateSettingsInSemver2 } from '../../tools/grs-json-converter/relocate-settings-in-2.mjs'
import { checkOpen, mspdiText, readJson, readMspdi, taskOf, VERSION, withTask } from './codex-uat-codec-stage'

// Spec: IMPS-420, IMPS-764
it('UAT mspdi F1: a fractional ActualStart still derives Stop from ActualDuration', () => {
  const text = mspdiText(
    '2026-04-08T08:00:00', '2026-04-08T17:00:00', 'PT8H0M0S',
    '<ActualStart>2026-04-08T08:00:00.000</ActualStart><ActualDuration>PT4H0M0S</ActualDuration>',
  )
  const opened = asOpenedForTheCheck(readMspdi(text).document)
  expect(taskOf(opened)).toMatchObject({
    actualStart: '2026-04-08T08:00:00',
    actualStop: '2026-04-08T12:00:00',
  })
})

// Spec: EX-6, IV-12, IMPS-764
it('UAT mspdi F2: a fractional plan clips its start slope and reports one shortened task', () => {
  const fieldId = 188743767
  const text = mspdiText(
    '2026-04-08T08:00:00.000', '2026-04-08T09:00:00.000', 'PT1H0M0S',
    `<ExtendedAttribute><FieldID>${fieldId}</FieldID><Value>120</Value></ExtendedAttribute>`,
    `<ExtendedAttributes><ExtendedAttribute><FieldID>${fieldId}</FieldID>` +
      '<ElemType>20</ElemType><CFType>5</CFType><Alias>startSlopeElapsedMinutes</Alias>' +
      '</ExtendedAttribute></ExtendedAttributes>',
  )
  const read = readMspdi(text)
  const opened = asOpenedForTheCheck(read.document)
  expect({
    verdict: checkOpen(opened, text, 'mspdi'),
    slope: taskOf(opened).grs.startSlopeElapsedMinutes,
    shortened: read.shortenedSlopeTasks,
  }).toEqual({ verdict: { ok: true }, slope: 60, shortened: 1 })
})

// Spec: IMPS-462, IMPS-468, IMPS-764, UF-75
it('UAT saveload F9: a Z-suffixed actual start yields 50 percent on both opens', () => {
  const source = withTask({
    start: '2026-12-21T09:00:00', finish: '2026-12-21T11:00:00',
    actualStart: '2026-12-21T09:00:00Z', actualFinish: '2026-12-21T10:00:00',
  })
  const document: Document = {
    ...source,
    scheduleData: {
      ...source.scheduleData,
      calendars: [{
        uid: 1, name: 'Standard', isBaseCalendar: true,
        weekDays: [{
          dayType: 2, dayWorking: true, workingTimes: [{ fromTime: '09:00:00', toTime: '17:00:00' }],
        }],
      }],
    },
  }
  const opened = asOpenedForTheCheck(readJson(jsonFromDocument(document)))
  const reopened = asOpenedForTheCheck(readJson(jsonFromDocument(opened)))
  const percentOf = (one: Document): number => actualToPlannedDurationPercent(workingCalendarOf(one.scheduleData), taskOf(one))
  expect([percentOf(opened), percentOf(reopened)]).toEqual([50, 50])
})

function convertSemver(source: unknown): Record<string, unknown> {
  const converted = convertSemver1ToSemver2(source, VERSION)
  if (!converted.ok) throw new Error(converted.message)
  const relocated = relocateSettingsInSemver2(converted.doc)
  if (!relocated.ok) throw new Error(relocated.message)
  return relocated.doc
}

// Spec: IMPS-460, IMPS-462, IMPS-764
it('UAT converter F1: converted fractional offset actual work opens at 100 percent', () => {
  const source = withTask({
    start: '2027-01-04T08:00:00', finish: '2027-01-04T17:00:00',
    actualStart: '2027-01-04T08:00:00.500+09:00', actualFinish: '2027-01-04T17:00:00',
  }, '+09:00')
  const text = JSON.stringify(convertSemver({ ...source, grsJsonVersion: '1.1.0' }))
  const opened = asOpenedForTheCheck(readJson(text))
  const task = taskOf(opened)
  const counter = workingTimeCounterOf(workingCalendarOf(opened.scheduleData))
  expect([counter.plannedLengthMinutes(task), counter.actualLengthMinutes(task), actualToPlannedDurationPercent(workingCalendarOf(opened.scheduleData), task)])
    .toEqual([480, 480, 100])
})
