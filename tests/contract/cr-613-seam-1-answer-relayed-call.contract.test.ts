// File: cr-613-seam-1-answer-relayed-call.contract.test: CR-613 spec-only tests: SEAM-1, answerRelayedCall (PI-17, UF-185) against a fake AgentApi built from table T-107.

import { describe, expect, it } from 'vitest'

import {
  answerRelayedCall,
  type AgentApi,
  type RelayedAnswer,
  type RelayedCall,
} from '../../src/adapter/agent-api-endpoint/agent-api-endpoint'
import { specTable } from './spec-table'

// Spec: T-107, AG-12
// Why: the argument column writes each argument as `name`: type, and a member with an MCP-only key carries none to the
// page -- the relay reads that key itself. The Japanese is the table's own heading and label.
const ARGUMENT_HEADING = '\u5f15\u6570'
const TOOL_ONLY_LABEL = '\u26a0\ufe0f MCP \u3060\u3051\u306e\u9375'
const ARGUMENT_NAME = /`([A-Za-z_$][\w$]*)`:/g

// Why: AM-30 readSchema is answered by the relay itself (AG-12 (4), CR-799); the page's AgentApi, and so this seam, has no such member.
const RELAY_ANSWERED = new Set(['readSchema'])
const PAGE_ROWS = specTable('T-107').rows.filter((row) => !RELAY_ANSWERED.has((row.cells[1] ?? '').replace(/`/g, '')))

const PARAM_KEYS: Readonly<Record<string, readonly string[]>> = Object.fromEntries(
  PAGE_ROWS.map((row) => {
    const cell = row.by[ARGUMENT_HEADING] ?? ''
    const keys = cell.includes(TOOL_ONLY_LABEL) ? [] : [...cell.matchAll(ARGUMENT_NAME)].map((found) => found[1] ?? '')
    return [(row.cells[1] ?? '').replace(/`/g, ''), keys]
  }),
)

const PROPERTIES = new Set(['pageAgentApiVersion', 'newestKnownGrsJsonVersion'])

// Why: the two write members answer the stamp and the call itself, every other member a value; all say isAccepted (SEAM-1).
const ANSWERS_ACCEPTED = new Set(['applyCommands', 'importDocument'])

const MEMBERS: readonly string[] = PAGE_ROWS.map((row) => (row.cells[1] ?? '').replace(/`/g, ''))

const METHODS = MEMBERS.filter((name) => !PROPERTIES.has(name))

const A_STAMP = 'stamp-41'

const PARAMS_OF: Readonly<Record<string, Record<string, unknown>>> = {
  readDocument: { includesPassthrough: true, taskUids: [17], parts: ['tasks'] },
  readSearchRows: { word: 'kick-off', followsScreenFiltersAndSort: true, offset: 0, limit: 100 },
  readTasks: { taskUids: [], progressStatuses: [], overlapsRange: { start: '2027-01-04T08:00:00', finish: '2027-01-05T08:00:00' }, isDelayedOnly: false, columnKeys: [], offset: 0, limit: 100 },
  validateDocument: { checkKinds: [] },
  readTableRows: { table: 'resourceList', word: 'kick-off', followsScreenFiltersAndSort: true, offset: 0, limit: 100 },
  readDelayDiagnosis: { parts: ['findings'], limit: 2 },
  applyCommands: { request: { expectedStamp: A_STAMP, commands: [{ type: 'editProject', set: { title: 'x' } }] } },
  importDocument: { source: { text: '{}' } },
  // Spec: AM-38
  reopenFile: { canDiscardUnsavedEdits: true, expectedStamp: A_STAMP, appliesMspdiBaseline: true, removesMissingReferences: true },
  applyFixProposals: { expectedStamp: A_STAMP, fixProposalKeys: ['FA-11:1'] },
  undoEdit: { expectedStamp: A_STAMP },
  redoEdit: { expectedStamp: A_STAMP },
  focusTask: { taskUid: 17 },
  showOnlyTasks: { taskUids: [17] },
  closeWindow: { tableWindow: 'delayDiagnosisReportWindow' },
}

const paramsFor = (member: string): Record<string, unknown> => PARAMS_OF[member] ?? {}

const PNG_BYTES = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 255, 128])

type Mode = 'answer' | 'refuse'

interface Fake {
  readonly api: AgentApi
  readonly calls: { member: string; args: unknown[] }[]
  readonly receivers: ((notice: unknown) => void)[]
}

const refusalOf = (member: string): Record<string, unknown> => ({
  refusedBy: 'page',
  member,
  reason: 'RS-61',
  stamp: A_STAMP,
  commandRefusals: [{ target: 'task:3', reason: 'IV-2' }],
})

const valueOf = (member: string, mode: Mode, args: readonly unknown[]): unknown => {
  if (member === 'exportPng') {
    return mode === 'answer' ? { isAccepted: true, exportedContent: PNG_BYTES } : { isAccepted: false, refusal: refusalOf(member) }
  }
  if (ANSWERS_ACCEPTED.has(member)) {
    return mode === 'answer'
      ? { isAccepted: true, stamp: A_STAMP, echo: args }
      : { isAccepted: false, refusal: refusalOf(member) }
  }
  return mode === 'answer'
    ? { isAccepted: true, stamp: A_STAMP, value: { member, echo: args } }
    : { isAccepted: false, refusal: refusalOf(member) }
}

// Why: exportPng and importDocument answer a promise, so an implementation
// that forgets to await is seen; the rest answer at once.
const ASYNC_MEMBERS = new Set(['exportPng', 'importDocument'])

const fakeApi = (mode: Mode): Fake => {
  const calls: { member: string; args: unknown[] }[] = []
  const receivers: ((notice: unknown) => void)[] = []
  const api: Record<string, unknown> = { pageAgentApiVersion: '2098-07-06T05:04:03Z', grsJsonVersion: '2042-04-02T00:00:00Z' }
  for (const member of METHODS) {
    api[member] = (...args: unknown[]): unknown => {
      calls.push({ member, args })
      if (member === 'watchChanges') {
        receivers.push(args[0] as (notice: unknown) => void)
        return { isEarlierWatchReplaced: receivers.length > 1 }
      }
      const value = valueOf(member, mode, args)
      return ASYNC_MEMBERS.has(member) ? Promise.resolve(value) : value
    }
  }
  return { api: api as unknown as AgentApi, calls, receivers }
}

const callOf = (member: string, params: Record<string, unknown> = paramsFor(member)): RelayedCall =>
  ({ member, params }) as unknown as RelayedCall

const noNotice = (): void => undefined

const resultOf = (answer: RelayedAnswer): unknown => {
  if (!('result' in answer)) throw new Error(`expected a result, got ${JSON.stringify(answer)}`)
  return answer.result
}

const directAnswer = async (api: AgentApi, member: string): Promise<unknown> => {
  const table = api as unknown as Record<string, unknown>
  if (PROPERTIES.has(member)) return table[member]
  const args = (PARAM_KEYS[member] ?? []).map((key) => paramsFor(member)[key])
  return await (table[member] as (...a: unknown[]) => unknown)(...args)
}

describe('SEAM-1: the fake is built from table T-107', () => {
  it('T-107 names exactly the members the seam gives parameters to', () => {
    expect([...MEMBERS].sort()).toEqual(Object.keys(PARAM_KEYS).sort())
  })

  // Spec: AM-3, AM-25
  it('the argument column gives fifteen members arguments the relay carries, in their order', () => {
    expect(Object.entries(PARAM_KEYS).filter(([, keys]) => keys.length > 0)).toEqual([
      ['readDocument', ['includesPassthrough', 'taskUids', 'parts']],
      ['readSearchRows', ['word', 'followsScreenFiltersAndSort', 'offset', 'limit']],
      ['readTasks', ['taskUids', 'progressStatuses', 'overlapsRange', 'isDelayedOnly', 'columnKeys', 'offset', 'limit']],
      ['validateDocument', ['checkKinds']],
      ['readTableRows', ['table', 'word', 'followsScreenFiltersAndSort', 'offset', 'limit']],
      ['readDelayDiagnosis', ['parts', 'limit']],
      ['applyCommands', ['request']],
      ['importDocument', ['source']],
      ['reopenFile', ['canDiscardUnsavedEdits', 'expectedStamp', 'appliesMspdiBaseline', 'removesMissingReferences']],
      ['applyFixProposals', ['expectedStamp', 'fixProposalKeys']],
      ['undoEdit', ['expectedStamp']],
      ['redoEdit', ['expectedStamp']],
      ['focusTask', ['taskUid']],
      ['showOnlyTasks', ['taskUids']],
      ['closeWindow', ['tableWindow']],
    ])
  })
})

describe('SEAM-1 answerRelayedCall: every member answers what a direct call answers', () => {
  it('SEAM-1 properties: agentApiVersion and schemaVersion come back as the property value', async () => {
    const { api } = fakeApi('answer')
    expect(resultOf(await answerRelayedCall(api, callOf('pageAgentApiVersion'), noNotice))).toBe('2098-07-06T05:04:03Z')
    expect(resultOf(await answerRelayedCall(api, callOf('grsJsonVersion'), noNotice))).toBe('2042-04-02T00:00:00Z')
  })

  it('SEAM-1 observable: each method of T-107 (but exportPng and watchChanges) answers what it returns, awaited', async () => {
    for (const member of METHODS.filter((name) => name !== 'exportPng' && name !== 'watchChanges')) {
      const { api } = fakeApi('answer')
      const answer = await answerRelayedCall(api, callOf(member), noNotice)
      expect(answer, member).not.toHaveProperty('error')
      expect(resultOf(answer), member).toEqual(await directAnswer(fakeApi('answer').api, member))
    }
  })

  it('SEAM-1: the params are spread into the member in the order of the seam\'s keys', async () => {
    for (const member of METHODS.filter((name) => name !== 'watchChanges')) {
      const fake = fakeApi('answer')
      await answerRelayedCall(fake.api, callOf(member), noNotice)
      const expected = (PARAM_KEYS[member] ?? []).map((key) => paramsFor(member)[key])
      expect(fake.calls, member).toEqual([{ member, args: expected }])
    }
  })

  it('AG-9a / SEAM-1: a refusal of every member comes back as the value it is -- never as error, same reason and stamp', async () => {
    for (const member of METHODS.filter((name) => name !== 'watchChanges')) {
      const { api } = fakeApi('refuse')
      const answer = await answerRelayedCall(api, callOf(member), noNotice)
      expect(answer, member).not.toHaveProperty('error')
      expect(resultOf(answer), member).toEqual(await directAnswer(fakeApi('refuse').api, member))
    }
  })

  it('design 3.2: exportPng\'s bytes come back as their base64 string', async () => {
    const { api } = fakeApi('answer')
    const answer = await answerRelayedCall(api, callOf('exportPng'), noNotice)
    expect(resultOf(answer)).toEqual({ isAccepted: true, exportedContent: Buffer.from(PNG_BYTES).toString('base64') })
  })

  it('AG-8 / SEAM-1: exportPng\'s refusal is unchanged', async () => {
    const { api } = fakeApi('refuse')
    const answer = await answerRelayedCall(api, callOf('exportPng'), noNotice)
    expect(resultOf(answer)).toEqual({ isAccepted: false, refusal: refusalOf('exportPng') })
  })

  it('SEAM-1: the answer is plain JSON -- it survives JSON.stringify and parse unchanged for every member', async () => {
    for (const member of MEMBERS.filter((name) => name !== 'watchChanges')) {
      const { api } = fakeApi('answer')
      const answer = await answerRelayedCall(api, callOf(member), noNotice)
      expect(JSON.parse(JSON.stringify(answer)), member).toEqual(answer)
    }
  })
})

describe('SEAM-1 watchChanges: subscribes and forwards every notice (design 3.3, AG-6)', () => {
  it('subscribes once through api.watchChanges and answers what it returned', async () => {
    const fake = fakeApi('answer')
    const answer = await answerRelayedCall(fake.api, callOf('watchChanges'), noNotice)
    expect(fake.calls.filter((one) => one.member === 'watchChanges')).toHaveLength(1)
    expect(fake.receivers).toHaveLength(1)
    expect(resultOf(answer)).toEqual({ isEarlierWatchReplaced: false })
  })

  it('every notice the subscription receives goes to sendNotice, in order', async () => {
    const fake = fakeApi('answer')
    const sent: unknown[] = []
    await answerRelayedCall(fake.api, callOf('watchChanges'), (notice) => void sent.push(notice))
    const first = { kind: 'scheduleChanged', stamp: 'stamp-42' }
    const second = { kind: 'scheduleChanged', stamp: 'stamp-43' }
    fake.receivers[0]?.(first)
    fake.receivers[0]?.(second)
    expect(sent).toEqual([first, second])
  })

  it('AG-6: a second watch answers hasReplacedEarlierWatch as the member returned it', async () => {
    const fake = fakeApi('answer')
    await answerRelayedCall(fake.api, callOf('watchChanges'), noNotice)
    const again = await answerRelayedCall(fake.api, callOf('watchChanges'), noNotice)
    expect(resultOf(again)).toEqual({ isEarlierWatchReplaced: true })
  })

  it('no other member sends a notice', async () => {
    const sent: unknown[] = []
    for (const member of MEMBERS.filter((name) => name !== 'watchChanges')) {
      await answerRelayedCall(fakeApi('answer').api, callOf(member), (notice) => void sent.push(notice))
    }
    expect(sent).toEqual([])
  })
})

describe('SEAM-1: an error only when the member could not be called', () => {
  const errorOf = (answer: RelayedAnswer): { code: number; message: string } => {
    if (!('error' in answer)) throw new Error(`expected an error, got ${JSON.stringify(answer)}`)
    return answer.error
  }

  it('a name that is not a member of AgentApi gives -32601', async () => {
    for (const member of ['notAMember', 'readstamp', 'constructor', 'toString', '__proto__']) {
      const answer = await answerRelayedCall(fakeApi('answer').api, callOf(member, {}), noNotice)
      const error = errorOf(answer)
      expect(error.code, member).toBe(-32601)
      expect(typeof error.message, member).toBe('string')
    }
  })

  it('a member that throws gives -32603 with a message', async () => {
    const fake = fakeApi('answer')
    const api = { ...(fake.api as unknown as Record<string, unknown>) }
    api['readStamp'] = (): never => {
      throw new Error('the member threw')
    }
    const error = errorOf(await answerRelayedCall(api as unknown as AgentApi, callOf('readStamp'), noNotice))
    expect(error.code).toBe(-32603)
    expect(error.message.length).toBeGreaterThan(0)
  })

  it('a member that rejects gives -32603 with a message', async () => {
    const fake = fakeApi('answer')
    const api = { ...(fake.api as unknown as Record<string, unknown>) }
    api['exportPng'] = (): Promise<never> => Promise.reject(new Error('the member rejected'))
    const error = errorOf(await answerRelayedCall(api as unknown as AgentApi, callOf('exportPng'), noNotice))
    expect(error.code).toBe(-32603)
    expect(error.message.length).toBeGreaterThan(0)
  })
})
