// File: cr-954-a-refused-document-lists-its-faults.contract.test: CR-954: SCN-507 and AV-3, a document refused for its faults lists them in documentFaults.

import { describe, expect, it } from 'vitest'

import { jsonFromDocument } from '../../src/adapter/document-codec/document-codec'
import { majorAfter, majorBefore, minorAfter } from '../fixtures/grs-json-version'
import { TEMPLATE } from '../unit/cr-541-stage'
import { settle } from './cr-610-file-flow-stage'
import { UTF8, benchWithOpenedPlan, planDocument, reopen, type Loose, type ReopenBench } from './cr-947-stage'

const THIS_BUILD = TEMPLATE.grsJsonVersion as string
const UNKNOWN_KEY = 'aKeyNoBuildKnows'
const SPEC_ID = /\b[A-Z]{1,4}-\d+\b/

type Road = 'importDocument' | 'reopenFile'
type Edit = (tasks: Loose[]) => void

const ROADS: readonly Road[] = ['importDocument', 'reopenFile']

/** @purity pure */
function twoTaskText(version: string, edit: Edit = () => undefined): string {
  const root = JSON.parse(jsonFromDocument(planDocument('2027-01-08T17:00:00') as never)) as Loose
  root['grsJsonVersion'] = version
  const tasks = root['scheduleData'].tasks as Loose[]
  tasks.push({ ...structuredClone(tasks[0]!), uid: 2, name: 'Task 2', siblingIndex: 1 })
  edit(tasks)
  return JSON.stringify(root)
}

/** @purity pure */
function textUid(at: number): Edit {
  return (tasks) => void (tasks[at]!['uid'] = String(tasks[at]!['uid']))
}

/** @purity pure */
function finishWithoutStart(at: number): Edit {
  return (tasks) => {
    delete tasks[at]!['actualStart']
    tasks[at]!['actualFinish'] = '2027-01-08T17:00:00'
  }
}

/** @purity pure */
function unknownKey(at: number): Edit {
  return (tasks) => void (tasks[at]![UNKNOWN_KEY] = 1)
}

/** @purity non-pure */
async function refused(road: Road, text: string): Promise<Loose> {
  const bench: ReopenBench = await benchWithOpenedPlan(UTF8.encode(twoTaskText(THIS_BUILD)))
  const before = bench.built.loop.document()
  const stamp = bench.api.readStamp()
  let outcome: Loose
  if (road === 'reopenFile') {
    bench.plan.set(UTF8.encode(text))
    outcome = await reopen(bench)
  } else {
    outcome = await bench.api.importDocument({ grsJsonText: text }) as unknown as Loose
  }
  await settle()
  expect(outcome['isAccepted']).toBe(false)
  expect(bench.built.loop.document()).toBe(before)
  expect(bench.api.readStamp()).toEqual(stamp)
  return outcome['refusal'] as Loose
}

/** @purity pure */
function expectFaults(refusal: Loose, reason: string, pointers: readonly string[]): void {
  expect(refusal['reason']).toBe(reason)
  const faults = (refusal['documentFaults'] ?? []) as Loose[]
  expect(faults.map((one) => [one['jsonPointer'], one['reason']]).sort()).toEqual(pointers.map((at) => [at, reason]))
  for (const one of faults) {
    expect(one['message']).toMatch(/\S/)
    expect(one['message']).not.toMatch(SPEC_ID)
  }
}

describe('a document refused for its faults lists them (FR-073, FR-360)', () => {
  // Spec: SCN-507, AV-3, OP-22, IMPS-388
  it.each([
    { fault: 'a text uid', road: 'importDocument', edit: textUid(1), reason: 'schemaViolation', at: '/scheduleData/tasks/1/uid' },
    { fault: 'actualFinish without actualStart', road: 'importDocument', edit: finishWithoutStart(1), reason: 'documentInvalid', at: '/scheduleData/tasks/1' },
    { fault: 'a text uid', road: 'reopenFile', edit: textUid(1), reason: 'schemaViolation', at: '/scheduleData/tasks/1/uid' },
    { fault: 'actualFinish without actualStart', road: 'reopenFile', edit: finishWithoutStart(1), reason: 'documentInvalid', at: '/scheduleData/tasks/1' },
  ] as const)('SCN-507 $road refuses $fault as $reason with one documentFault', async ({ road, edit, reason, at }) => {
    expectFaults(await refused(road, twoTaskText(THIS_BUILD, edit)), reason, [at])
  })

  // Spec: AV-3
  it.each([
    { fault: 'text uids', fault1: textUid(0), fault2: textUid(1), reason: 'schemaViolation', tail: '/uid' },
    { fault: 'actualFinish values without actualStart', fault1: finishWithoutStart(0), fault2: finishWithoutStart(1), reason: 'documentInvalid', tail: '' },
  ])('AV-3: importDocument lists two $fault as two documentFaults in one answer', async ({ fault1, fault2, reason, tail }) => {
    const text = twoTaskText(THIS_BUILD, (tasks) => {
      fault1(tasks)
      fault2(tasks)
    })
    expectFaults(await refused('importDocument', text), reason, [`/scheduleData/tasks/0${tail}`, `/scheduleData/tasks/1${tail}`])
  })

  // Spec: AV-3, FR-360
  it.each(ROADS)('AV-3: %s names the unknown key of a newer minor version in documentFaults', async (road) => {
    const refusal = await refused(road, twoTaskText(minorAfter(THIS_BUILD), unknownKey(1)))
    expect(refusal['reason']).toBe('grsJsonVersionTooNew')
    const faults = (refusal['documentFaults'] ?? []) as Loose[]
    expect(faults.map((one) => `${String(one['jsonPointer'])} ${String(one['message'])}`).join('\n')).toContain(UNKNOWN_KEY)
    for (const one of faults) expect(one['message']).not.toMatch(SPEC_ID)
  })

  // Spec: AV-3, IMPS-388, IMPS-2095
  it.each(ROADS.flatMap((road) => [
    { road, state: 'a newer minor version with only a task state conflict', version: minorAfter(THIS_BUILD), edit: finishWithoutStart(1), reason: 'grsJsonVersionTooNew' },
    { road, state: 'a greater major version', version: majorAfter(THIS_BUILD), edit: unknownKey(1), reason: 'grsJsonVersionTooNew' },
    { road, state: 'an older major version', version: majorBefore(THIS_BUILD), edit: unknownKey(1), reason: 'grsJsonVersionTooOld' },
  ]))('AV-3: $road refuses $state without documentFaults', async ({ road, version, edit, reason }) => {
    const refusal = await refused(road, twoTaskText(version, edit))
    expect(refusal['reason']).toBe(reason)
    expect(refusal).not.toHaveProperty('documentFaults')
  })
})
