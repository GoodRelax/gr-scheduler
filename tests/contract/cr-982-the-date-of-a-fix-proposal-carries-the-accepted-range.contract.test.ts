// File: cr-982-the-date-of-a-fix-proposal-carries-the-accepted-range.contract.test: CR-982: the After Fix date of a suggested-date row carries S-119 and S-120, and an emptied date ticks nothing (FM-8, IMPS-664).

import { describe, expect, it } from 'vitest'

import {
  OPENED_DELAY_DIAGNOSIS_REPORT,
  delayDiagnosisReportFromWindow,
  type DelayDiagnosisReportWindow,
} from '../../src/adapter/screen-renderer/delay-diagnosis-report'
import { NO_DELAY_FIX_VALUES, delayDiagnosisReportWithPick, delayFixValuesOf, type DelayFixTables } from '../../src/adapter/screen-renderer/delay-fix-tables'
import { delayFixProposalRows } from '../../src/entity/document-model/schedule/delay-diagnosis-report-table'
import { proposeDelayFixes } from '../../src/entity/document-model/schedule/schedule'
import { NO_ROW_CHECKED, type ScreenSession } from '../../src/use-case/advance-screen-session/advance-screen-session'
import { FINISH_OF, START_OF, diagnosed, documentOf } from './cr-731-stage'
import { specTable } from './spec-table'

const DOCUMENT = documentOf([{ uid: 1, name: 'Late', start: START_OF('2027-05-10'), finish: FINISH_OF('2027-06-11') }], { statusDate: '2027-05-31T17:00:00' })
const REPORT = diagnosed(DOCUMENT)
const SESSION = { screen: { screenLanguage: 'en' } } as unknown as ScreenSession
const LAYOUT = { canvas: { x: 0, y: 40, width: 1000, height: 600 }, textSizeStep: 0 }
const OPENED: DelayDiagnosisReportWindow = { ...OPENED_DELAY_DIAGNOSIS_REPORT, fixes: { ...NO_DELAY_FIX_VALUES, table: 'proposals' } }

const tablesOf = (window: DelayDiagnosisReportWindow): DelayFixTables => ({
  proposals: delayFixProposalRows(proposeDelayFixes(DOCUMENT, REPORT, Object.values(delayFixValuesOf(window).picks)), DOCUMENT.scheduleData),
  log: [],
})

const datedCellOf = (window: DelayDiagnosisReportWindow) => {
  const view = delayDiagnosisReportFromWindow(SESSION, 'Control', window, { ...NO_ROW_CHECKED }, REPORT, DOCUMENT.scheduleData, LAYOUT, tablesOf(window))
  const cells = (view?.rows ?? []).flatMap((row) => ('fix' in row && row.fix?.date != null ? [row.fix] : []))
  expect(cells, 'the scene has one suggested-date row').toHaveLength(1)
  return cells[0]!
}

const withDate = (window: DelayDiagnosisReportWindow, value: string): DelayDiagnosisReportWindow =>
  delayDiagnosisReportWithPick(window, { kind: 'fixPick', column: 'FM-8', key: datedCellOf(OPENED).key, part: 'date', value })

const settingOf = (row: string): string => /\d{4}-\d{2}-\d{2}/.exec(Object.values(specTable('T-214').rows.find((one) => one.id === row)?.cells ?? {}).join(' '))?.[0] ?? `no day in ${row}`

// Spec: FM-8, S-119, S-120
describe('the date of a fix proposal', () => {
  it('carries the first and the last day the manuscript accepts', () => {
    expect(datedCellOf(OPENED).dateBounds).toEqual({ min: settingOf('S-119'), max: settingOf('S-120') })
  })

  it('a day put in ticks the row with that day', () => {
    const cell = datedCellOf(withDate(OPENED, '2027-06-02'))
    expect([cell.check, cell.date?.slice(0, 10)]).toEqual(['on', '2027-06-02'])
  })

  // Spec: IMPS-664
  it('an emptied date puts the suggested day back and ticks nothing', () => {
    const cell = datedCellOf(withDate(OPENED, ''))
    expect([cell.check, cell.date]).toEqual(['off', datedCellOf(OPENED).date])
  })
})
