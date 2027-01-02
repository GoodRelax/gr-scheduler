// File: cr-892-imps-2065-the-diagnosis-index-is-built-once.test: CR-892 / IMPS-2065: one Delay Diagnosis and one rebuild of its fixes build the document's index once, never once per row.

import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'

import { describe, expect, it } from 'vitest'

import {
  diagnoseDelay,
  proposeDelayFixes,
  workingCalendarOf,
  type DelayDiagnosisReport,
  type DelayFixCheck,
  type ScheduleData,
} from '../../src/entity/document-model/schedule/schedule'
import { heldDocumentOf } from '../fixtures/grs-json-file-document'

type FixedDocument = Parameters<typeof proposeDelayFixes>[0]

const MEASURING = heldDocumentOf(JSON.parse(readFileSync('tests/fixtures/measuring-document.json', 'utf8'))) as FixedDocument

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

const diagnosed = (document: FixedDocument): DelayDiagnosisReport => {
  const report = diagnoseDelay(document, workingCalendarOf(document.scheduleData))
  if (!report.isDiagnosed) throw new Error('the measuring document carries no status date')
  return report
}

const walksOf = (report: DelayDiagnosisReport, checks: (rows: ReturnType<typeof proposeDelayFixes>) => readonly DelayFixCheck[]): number => {
  const counted = withTaskWalksCounted(MEASURING)
  const checked = checks(proposeDelayFixes(MEASURING, report, []))
  const before = counted.walks()
  proposeDelayFixes(counted.document, report, checked)
  return counted.walks() - before
}

const ALL_OFF = (rows: ReturnType<typeof proposeDelayFixes>): readonly DelayFixCheck[] =>
  rows.map((row) => ({ key: row.key, checked: false, choice: null, date: null }))

// Why: a checked row is applied, so the index is patched by its commands (contextAfter) before the next row reads it.
const ALL_ON = (rows: ReturnType<typeof proposeDelayFixes>): readonly DelayFixCheck[] =>
  rows.map((row) => ({ key: row.key, checked: true, choice: null, date: null }))

const digestOf = (rows: ReturnType<typeof proposeDelayFixes>): string => createHash('sha256').update(JSON.stringify(rows)).digest('hex').slice(0, 16)

// Why: the digests of the rows that develop 5dacd286 gave, when the index was built again for every row. CR-919 (JDG-3285, JDG-4842)
// renamed the rows, so the digests were taken again only after those rows, translated name for name, equalled the new ones.
// Why: CR-949 renamed stop to actualStop; the rows translated back name for name give the old digests c9109fc3f6a86d17 and 669b06f7be5da23d.
const ROWS_BUILT_PER_ROW = { picksKept: { rows: 103, digest: '7d9e7a7272f2a806' }, everyRowChecked: { rows: 99, checked: 28, digest: '7ab2d0b3041e33f9' } }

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

  it('Given every row is checked When the fixes are proposed Then the Task list is walked as often as for one finding', () => {
    const applied = proposeDelayFixes(MEASURING, report, ALL_ON(proposeDelayFixes(MEASURING, report, [])))
    expect(applied.filter((row) => row.isChecked).length).toBeGreaterThan(10)
    expect(walksOf(report, ALL_ON)).toBe(walksOf(one, ALL_ON))
  })

  it('Given the measuring document When the fixes are proposed with the picks kept and with every row checked Then the rows are the rows an index built for every row gave', () => {
    const kept = proposeDelayFixes(MEASURING, report, [])
    const checked = proposeDelayFixes(MEASURING, report, ALL_ON(kept))
    expect({ rows: kept.length, digest: digestOf(kept) }).toEqual(ROWS_BUILT_PER_ROW.picksKept)
    expect({ rows: checked.length, checked: checked.filter((row) => row.isChecked).length, digest: digestOf(checked) }).toEqual(ROWS_BUILT_PER_ROW.everyRowChecked)
  })
})
