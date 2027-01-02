// File: dfc-2641-an-mcp-tool-call-reaches-its-member-under-the-manuscript-argument-names.test: DFC-2641 spec-only cases: for every member of table T-107, the MCP tool input keys are the manuscript's argument names and a tool call under them reaches the AgentApi member with those arguments, in the manuscript's order.

import { readRepoFile } from '../spec-files'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import { answerRelayedCall, type AgentApi } from '../../src/adapter/agent-api-endpoint/agent-api-endpoint'
import { mcpToolList, relayedCallOf } from '../../src/adapter/mcp-tool-translator/mcp-tool-translator'
import { unbroken } from './spec-table'

const SPEC = join(process.cwd(), 'docs', 'spec')
const MANUSCRIPT = JSON.parse(readRepoFile(join(SPEC, '_source', 'agent-api-members.json'), 'utf8'))
const RELAY_DESIGN = unbroken(readRepoFile(join(SPEC, '_assets', 'design-mcp-relay.md'), 'utf8').replace(/\r\n/g, '\n'))

// Spec: AG-12, T-107
const INPUT_KEYS_ARE_ARGUMENTS = '1 つのオブジェクトとし、鍵はそのメンバの引数の名とする。'
const ARGUMENTS_HELD_BY_T_107 = '引数の名・型・意味は 表 T-107 の引数の欄が持ち（`tbl-agent-api-members.md`）、道具の入力の形はその原稿から刷り、手で書かない。'
const WAIT_KEY_ONLY = '⚠️ `watchChanges` だけは受け手の代わりに待つ長さ `waitMilliseconds` を受ける（`AG-12` の ⑤）'
const RELAY_ANSWERS_READ_SCHEMA = '⚠️ `readSchema`（`AM-30`）・`readPageUrl`（`AM-36`）・既定のブラウザーでページを開く道具（`AM-37`）・`readHowToConvertScheduleToGrsJson`（`AM-42`、`FR-392`）の 4 つだけは取次が自分で答える（`AG-12` の ④）'

interface ManuscriptKey {
  readonly name: string
}

interface ManuscriptMember {
  readonly id: string
  readonly name: string
  readonly kind: 'property' | 'method'
  readonly arguments: readonly ManuscriptKey[]
  readonly mcpOnlyKeys?: readonly ManuscriptKey[]
}

const MEMBERS: readonly ManuscriptMember[] = MANUSCRIPT.members.rows
const READ_SCHEMA = 'readSchema'
const READ_PAGE_URL = 'readPageUrl'
const OPEN_PAGE_IN_BROWSER = 'openPageInBrowser'
const READ_HOW_TO_CONVERT = 'readHowToConvertScheduleToGrsJson'
// Why: AG-12 (4) names exactly three members the relay answers itself (CR-846, CR-880); the page never sees them.
const RELAY_ANSWERED: ReadonlySet<string> = new Set([READ_SCHEMA, READ_PAGE_URL, OPEN_PAGE_IN_BROWSER, READ_HOW_TO_CONVERT])
const WATCH = 'watchChanges'
const PAGE_MEMBERS = MEMBERS.filter((member) => !RELAY_ANSWERED.has(member.name))
const PAGE_METHODS = PAGE_MEMBERS.filter((member) => member.kind === 'method' && member.name !== WATCH)

const noNotice = (): void => undefined
const sentinelOf = (member: string, key: string): string => `dfc-2641-${member}-${key}`

const toolNamed = (name: string) => {
  const found = mcpToolList().find((tool) => tool.name === name)
  if (found === undefined) throw new Error(`mcpToolList has no tool ${name}`)
  return found
}

// Spec: AG-12
// Why: a member with MCP-only keys takes those at the MCP door; the receiver of watchChanges never reaches it.
const mcpKeysOf = (member: ManuscriptMember): readonly string[] => {
  if (member.name === WATCH) return (member.mcpOnlyKeys ?? []).map((key) => key.name)
  return [...member.arguments, ...(member.mcpOnlyKeys ?? [])].map((key) => key.name)
}

describe('DFC-2641 -- the specification these cases are driven by', () => {
  it('design 3.1 still says the input keys are the argument names table T-107 holds, waitMs aside, readSchema answered by the relay', () => {
    expect(RELAY_DESIGN).toContain(INPUT_KEYS_ARE_ARGUMENTS)
    expect(RELAY_DESIGN).toContain(ARGUMENTS_HELD_BY_T_107)
    expect(RELAY_DESIGN).toContain(WAIT_KEY_ONLY)
    expect(RELAY_DESIGN).toContain(RELAY_ANSWERS_READ_SCHEMA)
  })

  // Why: T-107 gained AM-36 readPageUrl (CR-846) and AM-37 openPageInBrowser (CR-880), and AM-42 readHowToConvertScheduleToGrsJson (CR-948), so the manuscript holds 34 members; each is walked row by row below.
  it('the manuscript holds the 34 members of T-107, AM-30 is readSchema, AM-36 is readPageUrl, AM-37 is openPageInBrowser and AM-42 is readHowToConvertScheduleToGrsJson', () => {
    expect(MEMBERS).toHaveLength(34)
    expect(MEMBERS.find((member) => member.id === 'AM-30')?.name).toBe(READ_SCHEMA)
    expect(MEMBERS.find((member) => member.id === 'AM-36')?.name).toBe(READ_PAGE_URL)
    expect(MEMBERS.find((member) => member.id === 'AM-37')?.name).toBe(OPEN_PAGE_IN_BROWSER)
    expect(MEMBERS.find((member) => member.id === 'AM-42')?.name).toBe(READ_HOW_TO_CONVERT)
    const relayRows = MANUSCRIPT.members.rows.filter((row: { answeredBy?: string }) => row.answeredBy === 'relay')
    expect(relayRows.map((row: { name: string }) => row.name).sort()).toEqual([...RELAY_ANSWERED].sort())
  })
})

describe('T-107 row by row: the MCP tool, the relayed call and the member agree on the manuscript argument names', () => {
  it.each(MEMBERS.map((member) => [member.id, member.name, member] as const))(
    '%s %s (T-107, design 3.1): the tool input keys are the manuscript argument names',
    (_id, name, member) => {
      expect(Object.keys(toolNamed(name).inputSchema.properties).sort()).toEqual([...mcpKeysOf(member)].sort())
    },
  )

  it.each(PAGE_METHODS.map((member) => [member.id, member.name, member] as const))(
    '%s %s (T-107, AG-12 (4)): a tool call keyed by the argument names reaches the member with those values, in the manuscript order',
    async (_id, name, member) => {
      const keys = member.arguments.map((key) => key.name)
      expect(Object.keys(toolNamed(name).inputSchema.properties)).toEqual(expect.arrayContaining(keys))
      const seen: unknown[][] = []
      const fake = {
        [name]: (...taken: unknown[]): unknown => {
          seen.push(taken)
          return { ok: true, value: '' }
        },
      } as unknown as AgentApi
      const call = relayedCallOf({ name, arguments: Object.fromEntries(keys.map((key) => [key, sentinelOf(name, key)])) })
      expect(call?.member).toBe(name)
      if (call === null) return
      await answerRelayedCall(fake, call, noNotice)
      expect(seen).toEqual([keys.map((key) => sentinelOf(name, key))])
    },
  )

  it.each(PAGE_MEMBERS.filter((member) => member.kind === 'property').map((member) => [member.id, member.name] as const))(
    '%s %s (T-107, design 3.1): a property is a tool with an empty input whose call answers the value',
    async (_id, name) => {
      expect(Object.keys(toolNamed(name).inputSchema.properties)).toEqual([])
      const call = relayedCallOf({ name, arguments: {} })
      if (call === null) throw new Error(`no relayed call for ${name}`)
      expect(await answerRelayedCall({ [name]: 'dfc-2641-value' } as unknown as AgentApi, call, noNotice)).toEqual({
        result: 'dfc-2641-value',
      })
    },
  )
})
