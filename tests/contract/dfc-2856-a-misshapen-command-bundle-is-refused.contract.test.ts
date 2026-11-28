// DFC-2856: applyCommands (AM-7) refuses a command out of table T-108's shape as malformedRequest and leaves the document alone (FR-028, AG-9a).

import { readRepoFile } from '../spec-files'
import { join } from 'node:path'

import { afterEach, describe, expect, it } from 'vitest'

import { installAgentApi, type AgentApi } from '../../src/adapter/agent-api-endpoint/agent-api-endpoint'
import { commandShapeFaults } from '../../src/adapter/document-codec/document-codec'
import { shell, taskGroupDocument, taskOf, TEMPLATE, type ShellBench } from '../unit/cr-541-stage'
import { unbroken } from './spec-table'

const SPEC = join(process.cwd(), 'docs', 'spec')
const REQUIREMENTS = unbroken(readRepoFile(join(SPEC, '01-04-requirements.md'), 'utf8'))
const MEMBERS = unbroken(readRepoFile(join(SPEC, '_assets', 'tbl-agent-api-members.md'), 'utf8'))
const PUBLISHED = unbroken(readRepoFile(join(SPEC, '_assets', 'tbl-published-entries.md'), 'utf8'))

// Spec: IMPS-1057
const FR_028_NO_THROW = '`GRS` は、`Agent API` の呼び出しで例外を投げないこと。'
// Why: CR-851 reworded AV-4 (the call or the command does not fit the schema); the landed words are quoted.
const AV_4_MALFORMED = "`'malformedRequest'` —— 呼び方・命令の形がスキーマに合わない（`FR-028`）"
const AM_7 = '| AM-7 | 書く | `applyCommands` |'
const PI_20_SHAPE = '`commandShapeFaults`'

// Spec: T-108
const WORKING_DAY_LAG = { type: 'workingDays', workingDays: 2 }
const TYPED_LAG = { type: 'duration', minutes: 120, displayUnit: 'hour' }
const LAG_BASE = { type: 'setDependencyLag', predecessorUid: 1, successorUid: 2 }

// Why: beta task group ids are UUIDs (moveTaskGroup checks the pattern), so the rows are named by them.
const G1 = '00000000-0000-4000-8000-0000000000a1'
const G2 = '00000000-0000-4000-8000-0000000000a2'

const benches: ShellBench[] = []
afterEach(() => {
  for (const one of benches.splice(0)) one.restore()
})

function stage(): { api: AgentApi; bench: ShellBench } {
  const document = taskGroupDocument([
    { id: G1, parentId: null },
    { id: G2, parentId: null },
  ])
  const tasks = document.scheduleData.tasks as Record<string, unknown>[]
  document.scheduleData.tasks = [
    tasks[0],
    taskOf(2, {
      predecessorLinks: [{ predecessorUid: 1, type: 1, linkLag: 0, lagFormat: 7 }],
      grs: { taskGroupId: G2 },
    }),
  ]
  const bench = shell(document)
  benches.push(bench)
  const api = installAgentApi({
    ...bench.loop.agentApiSeams(),
    writerName: 'dfc-2856 tester',
    '$schema': TEMPLATE['$schema'],
    schemaVersion: TEMPLATE.schemaVersionUtc,
  } as never)
  return { api, bench }
}

const titleOf = (bench: ShellBench): unknown => (bench.loop.document().scheduleData.project as { title?: unknown }).title

function write(api: AgentApi, commands: readonly unknown[]) {
  return api.applyCommands({ expectedStamp: api.readStamp(), commands: commands as never })
}

// Spec: AG-9a
function expectRefused(commands: readonly unknown[], why: string): void {
  const { api, bench } = stage()
  const documentBefore = JSON.stringify(bench.loop.document())
  const stampBefore = JSON.stringify(api.readStamp())
  const outcome = write(api, commands)
  expect(outcome.isAccepted, `${why} -- ${AV_4_MALFORMED}`).toBe(false)
  if (outcome.isAccepted) return
  expect(outcome.refusal.reason, why).toBe('malformedRequest')
  expect(JSON.stringify(bench.loop.document()), `${why}: the document is left as it was`).toBe(documentBefore)
  expect(JSON.stringify(api.readStamp()), `${why}: the stamp is left as it was`).toBe(stampBefore)
}

describe('DFC-2856 -- the manuscript these cases are driven by', () => {
  it('FR-028 still forbids a throw', () => {
    expect(REQUIREMENTS).toContain(FR_028_NO_THROW)
  })
  it('AV-4 still names malformedRequest and AM-7 still names applyCommands', () => {
    expect(MEMBERS).toContain(AV_4_MALFORMED)
    expect(MEMBERS).toContain(AM_7)
  })
  it('PI-20 still publishes commandShapeFaults for this use', () => {
    expect(PUBLISHED).toContain(PI_20_SHAPE)
    expect(PUBLISHED).toContain('`malformedRequest`')
  })
})

describe('AG-9a -- applyCommands refuses a command out of table T-108 shape as malformedRequest', () => {
  it('case 1: a command of an unknown kind', () => {
    expectRefused([{ type: 'noSuchCommand', title: 'x' }], 'unknown kind')
  })

  it('case 2: a command missing a required value (editProject without set or clear)', () => {
    expectRefused([{ type: 'editProject' }], 'missing set')
  })

  it('case 3: a command carrying a misspelled extra value (titel for title)', () => {
    expectRefused([{ type: 'editProject', set: { titel: 'Typo' } }], 'misspelled titel, no title')
    expectRefused([{ type: 'editProject', set: { title: 'Fine', titel: 'Typo' } }], 'a value the command does not carry')
  })

  it('case 4: a value of the wrong JSON type (a string where an integer is required)', () => {
    expectRefused([{ type: 'editTask', taskUid: '1', set: { name: 'Renamed' } }], 'taskUid as a string')
    expectRefused([{ type: 'moveTaskGroup', taskGroupId: G2, siblingIndex: 'first' }], 'siblingIndex as a string')
    expectRefused([{ type: 'editProject', set: { title: 42 } }], 'title as a number')
  })

  it('case 5: one good command then one bad command -- the good one is NOT applied (atomic)', () => {
    const { api, bench } = stage()
    const titleBefore = titleOf(bench)
    const documentBefore = JSON.stringify(bench.loop.document())
    const stampBefore = JSON.stringify(api.readStamp())
    const outcome = write(api, [{ type: 'editProject', set: { title: 'DFC-2856 applied?' } }, { type: 'editProject', set: { titel: 'bad' } }])
    expect(outcome.isAccepted).toBe(false)
    if (outcome.isAccepted) return
    expect(outcome.refusal.reason).toBe('malformedRequest')
    expect(titleOf(bench)).toBe(titleBefore)
    expect(JSON.stringify(bench.loop.document())).toBe(documentBefore)
    expect(JSON.stringify(api.readStamp())).toBe(stampBefore)
  })

  it('FR-028: a command that is not even an object is refused as a value, not thrown', () => {
    expectRefused([null], 'null command')
    expectRefused([42], 'number command')
    expectRefused([{ title: 'no kind' }], 'no kind')
  })

  it('case 6: a well-shaped bundle is still accepted', () => {
    const { api, bench } = stage()
    const outcome = write(api, [{ type: 'editProject', set: { title: 'DFC-2856 well shaped' } }])
    expect(outcome.isAccepted).toBe(true)
    expect(titleOf(bench)).toBe('DFC-2856 well shaped')
  })

  it('case 6b: a well-shaped bundle of two commands is accepted and both land', () => {
    const { api, bench } = stage()
    const outcome = write(api, [
      { type: 'editProject', set: { title: 'DFC-2856 two' } },
      { type: 'editTask', taskUid: 1, set: { name: 'Renamed by bundle' } },
    ])
    expect(outcome.isAccepted).toBe(true)
    expect(titleOf(bench)).toBe('DFC-2856 two')
  })

  it('an empty refusal still carries the AV-3 fields (member, stamp, message)', () => {
    const { api } = stage()
    const outcome = write(api, [{ type: 'noSuchCommand' }])
    expect(outcome.isAccepted).toBe(false)
    if (outcome.isAccepted) return
    expect(typeof outcome.refusal.member).toBe('string')
    expect(typeof outcome.refusal.message).toBe('string')
    expect(JSON.stringify(outcome.refusal.stamp)).toBe(JSON.stringify(api.readStamp()))
  })
})

describe('CM-38 setDependencyLag -- two alternative shapes, a mix that fits neither is refused', () => {
  it('case 7a: the working-day shape is accepted', () => {
    const { api } = stage()
    const outcome = write(api, [{ ...LAG_BASE, lag: WORKING_DAY_LAG }])
    expect(outcome.isAccepted).toBe(true)
  })

  it('case 7b: the typed shape is accepted', () => {
    const { api } = stage()
    const outcome = write(api, [{ ...LAG_BASE, lag: TYPED_LAG }])
    expect(outcome.isAccepted).toBe(true)
  })

  it.each([
    ['both shapes at once', { ...TYPED_LAG, ...WORKING_DAY_LAG }],
    ['a typed shape without its unit', { type: 'duration', minutes: 120 }],
    ['a typed shape without its minutes', { type: 'duration', displayUnit: 'hour' }],
    ['a working-day lag with a unit', { ...WORKING_DAY_LAG, displayUnit: 'hour' }],
    ['a unit outside the enum', { type: 'duration', minutes: 120, displayUnit: 'week' }],
    ['neither shape', {}],
  ])('case 7c: %s is refused as malformedRequest', (why, lag) => {
    expectRefused([{ ...LAG_BASE, lag }], why)
  })
})

describe('PI-20 -- commandShapeFaults answers whether one command fits table T-108', () => {
  it('case 8: a fitting command has no faults', () => {
    expect(commandShapeFaults({ type: 'editProject', set: { title: 'T' } })).toEqual([])
    expect(commandShapeFaults({ type: 'editTask', taskUid: 1, set: { name: 'N' } })).toEqual([])
    expect(commandShapeFaults({ type: 'moveTaskGroup', taskGroupId: G2, siblingIndex: 0 })).toEqual([])
    expect(commandShapeFaults({ ...LAG_BASE, lag: WORKING_DAY_LAG })).toEqual([])
    expect(commandShapeFaults({ ...LAG_BASE, lag: TYPED_LAG })).toEqual([])
  })

  it.each([
    ['unknown kind', { type: 'noSuchCommand' }],
    ['no kind', { title: 'x' }],
    ['missing required value', { type: 'editProject' }],
    ['misspelled extra value', { type: 'editProject', set: { titel: 'x' } }],
    ['extra value beside a good one', { type: 'editProject', set: { title: 'x', titel: 'y' } }],
    ['wrong JSON type (string for integer)', { type: 'editTask', taskUid: '1', set: { name: 'N' } }],
    ['wrong JSON type (number for string)', { type: 'editProject', set: { title: 42 } }],
    ['moveTaskGroup siblingIndex as a string', { type: 'moveTaskGroup', taskGroupId: G2, siblingIndex: 'first' }],
    ['lag mix fitting neither shape', { ...LAG_BASE, lag: { ...TYPED_LAG, ...WORKING_DAY_LAG } }],
    ['lag typed shape without unit', { ...LAG_BASE, lag: { type: 'duration', minutes: 120 } }],
    ['null', null],
    ['a number', 42],
  ])('case 8: %s has at least one fault', (_why, command) => {
    const faults = commandShapeFaults(command)
    expect(faults.length).toBeGreaterThan(0)
    for (const fault of faults) {
      expect(typeof fault.at).toBe('string')
      expect(typeof fault.what).toBe('string')
    }
  })
})
