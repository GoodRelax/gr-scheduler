// CR-892 / IMPS-2065: one Delay Diagnosis and one rebuild of its fixes build the document's index once, never once per row.

import { readFileSync } from 'node:fs'

import { describe, expect, it } from 'vitest'

import {
  diagnoseDelay,
  proposeDelayFixes,
  workingCalendarOf,
  type DelayDiagnosticsReport,
  type DelayFixCheck,
  type ScheduleData,
} from '../../src/entity/document-model/schedule/schedule'

type FixedDocument = Parameters<typeof proposeDelayFixes>[0]

const MEASURING = JSON.parse(readFileSync('tests/fixtures/measuring-document.json', 'utf8')) as FixedDocument

// Why: every build of the index walks the document's Task list from its first row, so the walks count the builds.
const withTaskWalksCounted = (document: FixedDocument): { readonly document: FixedDocument; readonly walks: () => number } => {
  let walks = 0
  const tasks = new Proxy([...(document.scheduleData.tasks ?? [])], {
    get(target, key, receiver) {
      if (key === Symbol.iterator) walks += 1
      return Reflect.get(target, key, receiver)
    },
  })
  const scheduleData: ScheduleData = { ...document.scheduleData, tasks }
  return { document: { ...document, scheduleData }, walks: () => walks }
}

const diagnosed = (document: FixedDocument): DelayDiagnosticsReport => {
  const report = diagnoseDelay(document, workingCalendarOf(document.scheduleData))
  if (report.outcome !== 'diagnosed') throw new Error('the measuring document carries no status date')
  return report
}

const walksOf = (report: DelayDiagnosticsReport, checks: (rows: ReturnType<typeof proposeDelayFixes>) => readonly DelayFixCheck[]): number => {
  const counted = withTaskWalksCounted(MEASURING)
  const checked = checks(proposeDelayFixes(MEASURING, report, []))
  const before = counted.walks()
  proposeDelayFixes(counted.document, report, checked)
  return counted.walks() - before
}

const ALL_OFF = (rows: ReturnType<typeof proposeDelayFixes>): readonly DelayFixCheck[] =>
  rows.map((row) => ({ key: row.key, checked: false, choice: null, date: null }))

// Spec: IMPS-2065, NFR-016, SCN-119
describe('IMPS-2065 -- the fixes of one diagnosis read one index of the document', () => {
  const report = diagnosed(MEASURING)
  const one = { ...report, findings: report.findings.slice(0, 1) }

  it('Given the measuring document has many findings When the fixes are proposed Then the Task list is walked as often as for one finding', () => {
    expect(report.findings.length).toBeGreaterThan(50)
    const many = walksOf(report, ALL_OFF)
    const single = walksOf(one, ALL_OFF)
    expect(many).toBe(single)
  })

  it('Given no row is checked When the fixes are proposed Then the Task list is walked no more than one build of the index takes', () => {
    expect(walksOf(report, ALL_OFF)).toBeLessThanOrEqual(3)
  })

  it('Given the fixes are proposed twice for the same picks When the rows are compared Then they are the same rows', () => {
    const first = proposeDelayFixes(MEASURING, report, [])
    const second = proposeDelayFixes(withTaskWalksCounted(MEASURING).document, report, [])
    expect(second).toEqual(first)
  })
})
