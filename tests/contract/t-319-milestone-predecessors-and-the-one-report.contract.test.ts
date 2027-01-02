// File: t-319-milestone-predecessors-and-the-one-report.contract.test: T-319 / T-426 spec-only cases: the derived milestone predecessors stay out of the document, hand links win, a same-day finish is neither before nor after, and AM-19 reads one report

import { describe, expect, it } from 'vitest'

import { installAgentApi } from '../../src/adapter/agent-api-endpoint/agent-api-endpoint'
import type { Document } from '../../src/entity/document-model/document/document'
import { ONE_PARENT } from './cr-731-documents'
import { FINISH_OF, FS, START_OF, TEMPLATE, diagnosed, documentOf, taskIn, type TaskSpec } from './cr-731-stage'
import { windowStage } from './cr-731-window-stage'

const AFTER_MAY = '2027-06-01T00:00:00'
const M = 9

const done = (uid: number, from: string, to: string, extra: Partial<TaskSpec> = {}): TaskSpec => ({
  uid,
  start: START_OF(`2027-${from}`),
  finish: FINISH_OF(`2027-${to}`),
  actualStart: START_OF(`2027-${from}`),
  actualFinish: FINISH_OF(`2027-${to}`),
  ...extra,
})

const open = (uid: number, from: string, to: string, extra: Partial<TaskSpec> = {}): TaskSpec => ({
  uid,
  start: START_OF(`2027-${from}`),
  finish: FINISH_OF(`2027-${to}`),
  actualStart: START_OF(`2027-${from}`),
  ...extra,
})

// Why: a milestone sits on the finish side of its day (WT-5), at the same instant as a task finishing that day.
const milestoneOn = (day: string, extra: Partial<TaskSpec> = {}): TaskSpec => ({
  uid: M,
  start: FINISH_OF(`2027-${day}`),
  finish: FINISH_OF(`2027-${day}`),
  milestone: true,
  ...extra,
})

const findingsOn = (document: Document, uid: number): string[] =>
  (diagnosed(document).findings as readonly { findingReason: string; taskUid: number }[])
    .filter((one) => one.taskUid === uid)
    .map((one) => one.findingReason)

describe('IMPS-1431 -- the derived predecessors and achievement are not written to the document', () => {
  // Spec: IMPS-1431
  it('after the diagnosis the milestone still has no link and no actual, and the schedule is as it was', () => {
    const document = documentOf([done(1, '05-03', '05-07'), milestoneOn('05-10')], { statusDate: AFTER_MAY })
    const copy = structuredClone(document.scheduleData)
    expect(findingsOn(document, M), 'premise: MP-1 derives task 1 and MP-4 finds the milestone achieved').toContain('milestoneAchievedWithoutActualFinish')
    expect(taskIn(document, M)['predecessorLinks']).toBeUndefined()
    expect(taskIn(document, M)['actualFinish']).toBeUndefined()
    expect(document.scheduleData).toEqual(copy)
  })
})

describe('IMPS-1432 -- a dependency the person entered wins over the MP-1 derivation', () => {
  // Spec: IMPS-1432
  it('premise: without the hand link the unfinished task 2 is derived and the milestone is not achieved', () => {
    const document = documentOf([done(1, '05-03', '05-07'), open(2, '05-03', '05-07'), milestoneOn('05-10')], { statusDate: AFTER_MAY })
    expect(findingsOn(document, M)).not.toContain('milestoneAchievedWithoutActualFinish')
  })

  // Spec: IMPS-1432
  it('with a hand link from the finished task 1, the milestone reads achieved (VO-5) though task 2 is open', () => {
    const document = documentOf(
      [done(1, '05-03', '05-07'), open(2, '05-03', '05-07'), milestoneOn('05-10', { after: [[1, FS]] })],
      { statusDate: AFTER_MAY },
    )
    expect(findingsOn(document, M)).toContain('milestoneAchievedWithoutActualFinish')
  })
})

describe('IMPS-1438 -- a finish on the milestone day is neither before nor after it', () => {
  // Spec: IMPS-1438
  it('an open task finishing on the milestone day is no predecessor: the milestone reads achieved', () => {
    const document = documentOf([done(1, '05-03', '05-07'), open(2, '05-05', '05-10'), milestoneOn('05-10')], { statusDate: AFTER_MAY })
    expect(findingsOn(document, M)).toContain('milestoneAchievedWithoutActualFinish')
  })

  // Spec: IMPS-1438
  it('the same open task finishing the day before is a predecessor: the milestone does not read achieved', () => {
    const document = documentOf([done(1, '05-03', '05-07'), open(2, '05-05', '05-07'), milestoneOn('05-10')], { statusDate: AFTER_MAY })
    expect(findingsOn(document, M)).not.toContain('milestoneAchievedWithoutActualFinish')
  })
})

describe('IMPS-625 -- the diagnosis is one report holding the T-317 fields', () => {
  // Spec: IMPS-625
  it('AM-19 answers one value with the parts AM-19 names, the status date of the project and isDiagnosed true', async () => {
    const stage = await windowStage(ONE_PARENT())
    const api = installAgentApi({
      ...stage.loop.agentApiSeams(),
      writerName: 't-319-agent',
      schemaVersion: String(TEMPLATE['grsJsonVersion']),
    } as never) as unknown as { readDelayDiagnosis(parts: readonly string[], limit: number): Record<string, unknown> }
    const report = api.readDelayDiagnosis([], 0)
    for (const part of ['isDiagnosed', 'statusDate', 'unreliableTaskCount', 'findings', 'bottlenecks', 'endTaskDelays', 'diagnosisBlockers', 'diagnosisStatuses', 'fixProposals', 'fixLogEntries']) {
      expect(report, `the report holds ${part}`).toHaveProperty(part)
    }
    expect(report).not.toHaveProperty('diagnosisMarks')
    expect(report['isDiagnosed']).toBe(true)
    expect(report['statusDate']).toBe(stage.loop.document().scheduleData.project?.statusDate)
    expect((report['fixProposals'] as readonly unknown[]).length).toBeGreaterThan(0)
  })
})
