// File: dfc-2458-a-push-out-counts-against-s-397-in-whole-working-days.contract.test: DFC-2458 (spec-only): FR-132 counts the push-out in working minutes and rounds it up to working days only to compare it with S-397.

import { readRepoFile } from '../spec-files'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import { documentFromJson } from '../../src/adapter/document-codec/json-codec'
import type { Document } from '../../src/entity/document-model/document/document'
import { diagnoseDelay, workingCalendarOf, type DelayDiagnosisReport } from '../../src/entity/document-model/schedule/schedule'
import { taskGroupDocument, taskOf } from '../unit/cr-541-stage'
import { grsJsonFileOf } from '../fixtures/grs-json-file-document'
import { specTable, unbroken } from './spec-table'

const SPEC = join(process.cwd(), 'docs', 'spec')
const REQUIREMENTS = unbroken(readRepoFile(join(SPEC, '01-04-requirements.md'), 'utf8'))

// Spec: FR-132, S-397, T-314
const FR_132_COMPARED = '遅延寄与（`DQ-4`）を稼働日へ切り上げた数が `S-397` 以上で完了していない `Task` をボトルネックとすること'
const FR_132_IN_MINUTES =
  '`GRS` は、`S-397` と比べるときだけ、`Project.minutesPerDay` 分（空のときは `S-128`）を 1 日として稼働日へ切り上げること。'
const FR_132_SETTLED = '`GRS` は、遅延寄与を `IMPS-592` と同じく切り上げた数が `S-397` 以上の完了したタスクを、レポートの 表 T-317 の `DX-9` に完了済みの遅延寄与として出すこと。'
const S_397_NOTE = '比べるのは `DQ-4`（稼働時間の分）を稼働日へ切り上げた数である（`FR-132`） —— 30 分の遅延寄与も 1 稼働日として数える'

describe('the clauses and the row these cases are built from still read as quoted', () => {
  it.each([FR_132_COMPARED, FR_132_IN_MINUTES, FR_132_SETTLED])('FR-132: %s', (clause) => {
    expect(REQUIREMENTS).toContain(clause)
  })

  it('S-397 is 1 and its note compares the push-out rounded up to working days', () => {
    const row = specTable('T-206').rows.find((one) => one.id === 'S-397')
    expect(row, 'table T-206 holds S-397').toBeDefined()
    expect(unbroken(row?.by['既定'] ?? '').trim()).toBe('1')
    expect(unbroken(row?.by['保存しない理由'] ?? '')).toContain(S_397_NOTE)
  })
})

// Why: May 2027 has Monday the 3rd and Monday the 10th; the bundled calendar works Monday to Friday, 08:00-12:00 and 13:00-17:00.
const may = (date: number, hhmm: string): string => `2027-05-${String(date).padStart(2, '0')}T${hhmm}:00`
const UID = 300
const ROW_ID = '24580000-0000-4000-8000-000000000000'

function documentOf(statusDate: string, task: Record<string, unknown>): Document {
  const raw = taskGroupDocument([{ id: ROW_ID, parentId: null }])
  raw.scheduleData.project.statusDate = statusDate
  raw.scheduleData.highestIssuedUid = 1000
  raw.scheduleData.tasks = [{ ...task, grs: { ...(task['grs'] as Record<string, unknown>), taskGroupId: ROW_ID } }]
  const decoded = documentFromJson(JSON.stringify(grsJsonFileOf(raw)))
  if (!decoded.ok) throw new Error(`premise: the schedule does not decode: ${JSON.stringify(decoded.faults)}`)
  return decoded.document
}

// Why: planned Mon 08:00 to Fri 17:00 (2400 min), worked to Thu 17:00 (1920), so 480 remain and BD-1 ends 480
// working minutes after the status date: the push-out is the working minutes from Friday 08:00 to the status date.
const startedOpen = (statusDate: string): Document =>
  documentOf(statusDate, taskOf(UID, { start: may(3, '08:00'), finish: may(7, '17:00'), actualStart: may(3, '08:00'), actualStop: may(6, '17:00') }))

// Why: finished at actualFinish; the push-out is the working minutes from the planned finish to it.
const finishedAt = (actualFinish: string): Document =>
  documentOf(may(10, '17:00'), taskOf(UID, { start: may(3, '08:00'), finish: may(7, '17:00'), actualStart: may(3, '08:00'), actualFinish }))

const diagnose = (document: Document, threshold?: number): DelayDiagnosisReport =>
  threshold === undefined
    ? diagnoseDelay(document, workingCalendarOf(document.scheduleData))
    : diagnoseDelay(document, workingCalendarOf(document.scheduleData), threshold)

const pushOutOf = (report: DelayDiagnosisReport): number | undefined =>
  [...report.bottlenecks, ...report.finishedDelayContributions].find((one) => one.taskUid === UID)?.delayContributionMinutes
const isBottleneck = (report: DelayDiagnosisReport): boolean => report.bottlenecks.some((one) => one.taskUid === UID)
const isSettled = (report: DelayDiagnosisReport): boolean => report.finishedDelayContributions.some((one) => one.taskUid === UID)

describe('DFC-2458 FR-132: an open task that pushes its end by 30 working minutes', () => {
  const report = diagnose(startedOpen(may(7, '08:30')))

  it('premise: the report is diagnosed and the push-out is counted in minutes, 30', () => {
    expect(report.isDiagnosed).toBe(true)
    expect(pushOutOf(report)).toBe(30)
  })

  it('is a bottleneck at S-397 = 1: 30 minutes round up to 1 working day', () => {
    expect(isBottleneck(report)).toBe(true)
  })

  it('is not a bottleneck at a lower limit of 2 working days: 30 minutes round up to 1, not more', () => {
    expect(isBottleneck(diagnose(startedOpen(may(7, '08:30')), 2))).toBe(false)
  })
})

describe('DFC-2458 FR-132: the rounding is by Project.minutesPerDay (S-128, 480, while empty)', () => {
  it('480 minutes are 1 working day: not a bottleneck at a lower limit of 2', () => {
    const report = diagnose(startedOpen(may(10, '08:00')), 2)
    expect(pushOutOf(diagnose(startedOpen(may(10, '08:00'))))).toBe(480)
    expect(isBottleneck(report)).toBe(false)
  })

  it('481 minutes round up to 2 working days: a bottleneck at a lower limit of 2', () => {
    const report = diagnose(startedOpen(may(10, '08:01')), 2)
    expect(pushOutOf(report)).toBe(481)
    expect(isBottleneck(report)).toBe(true)
  })
})

describe('DFC-2458 FR-132 DX-9: a finished task that pushed its end by 30 working minutes', () => {
  const report = diagnose(finishedAt(may(10, '08:30')))

  it('premise: the push-out is 30 minutes', () => {
    expect(pushOutOf(report)).toBe(30)
  })

  it('is no bottleneck, being finished', () => {
    expect(isBottleneck(report)).toBe(false)
  })

  it('is a settled push-out at S-397 = 1: 30 minutes round up to 1 working day', () => {
    expect(isSettled(report)).toBe(true)
  })

  it('is no settled push-out at a lower limit of 2 working days', () => {
    expect(isSettled(diagnose(finishedAt(may(10, '08:30')), 2))).toBe(false)
  })

  it('a task finished on its planned finish pushes nothing and is no settled push-out', () => {
    expect(isSettled(diagnose(finishedAt(may(7, '17:00'))))).toBe(false)
  })
})
