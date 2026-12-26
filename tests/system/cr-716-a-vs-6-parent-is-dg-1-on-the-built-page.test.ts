// CR-716 on the shipped build: the large sample's VS-6 parents are DG-1 in readDelayDiagnostics (T-315 DG-1, DX-7, DX-8).
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { expect, test, type Page } from '@playwright/test'

import { VIEWPORT, enableAgentApi, launch, openByDrop } from '../use-case/uc-harness'
import { REQUIREMENTS } from './cr-570-tree-state-stage'

test.use({ viewport: VIEWPORT, locale: 'en-US', colorScheme: 'light' })

// Why: the large sample before CR-790, frozen for the CR-651 / CR-716 sweeps; the shipped sample now shows one VS-6 (CR-790).
const ERP = 'cr-651-large-sample-before-cr-790.ja.xml'
const readFixture = (name: string): string => readFileSync(resolve('tests', 'fixtures', name), 'utf8')

// Why: the VS-6 parents of the large sample at S-487 = 1: four named ones and six inside uids 125 .. 145.
const NAMED_PARENTS = [208, 200, 182, 181]
const RANGE_FIRST = 125
const RANGE_LAST = 145
const RANGE_PARENTS = 6

// Spec: AG-1
const callApi = <T>(page: Page, body: string): Promise<T> =>
  page.evaluate((code) => new Function('api', code)((window as any).grSchedulerAgentApi), body) as Promise<T>

interface Report {
  readonly findings: readonly { findingReason: string; taskUid: number }[]
  readonly diagnosisMarks: readonly { taskUid: number; diagnosisMark: string }[]
  readonly unreliableTaskCount: number
}

const reportOf = (answer: unknown): Report => {
  const wrapped = answer as { value?: Report }
  return wrapped.value ?? (answer as Report)
}

test('the clauses are the specification words', () => {
  for (const clause of [
    '表 T-311 の `VS-6` の指摘を持つ',
    '本行の親は 表 T-315 の `DG-1`（`?`）とする',
    '紫（`DG-1`）の `Task` の数',
  ]) {
    expect(REQUIREMENTS, clause).toContain(clause)
  }
})

test('SCN-58 SCN-60 SCN-63 DX-8 / T-315 DG-1: on the shipped build every VS-6 parent of the large sample is DG-1 and DX-7 counts them @UC-015.OK', async ({ page }) => {
  test.setTimeout(120_000)
  await launch(page)
  await enableAgentApi(page)
  await openByDrop(page, ERP, readFixture(ERP))
  const report = reportOf(await callApi<unknown>(page, 'return api.readDelayDiagnosis()'))
  const parents = report.findings.filter((one) => one.findingReason === 'parentProgressPointOutsideLeafDescendants').map((one) => one.taskUid)
  expect(parents, 'precondition: VS-6 finds the ten parents').toHaveLength(NAMED_PARENTS.length + RANGE_PARENTS)
  for (const uid of NAMED_PARENTS) expect(parents, `uid ${uid}`).toContain(uid)
  const others = parents.filter((uid) => !NAMED_PARENTS.includes(uid))
  expect(others).toHaveLength(RANGE_PARENTS)
  for (const uid of others) {
    expect(uid, `uid ${uid}`).toBeGreaterThanOrEqual(RANGE_FIRST)
    expect(uid, `uid ${uid}`).toBeLessThanOrEqual(RANGE_LAST)
  }
  const marked = (uid: number): string | undefined => report.diagnosisMarks.find((one) => one.taskUid === uid)?.diagnosisMark
  for (const uid of parents) expect(marked(uid), `uid ${uid}`).toBe('unreliable')
  expect(report.unreliableTaskCount).toBe(report.diagnosisMarks.filter((one) => one.diagnosisMark === 'unreliable').length)
  expect(report.unreliableTaskCount).toBeGreaterThanOrEqual(parents.length)
})
