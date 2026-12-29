// File: cr-765-the-agent-api-type-and-the-relayed-params.contract.test: CR-765 spec-only tests: the AgentApi type, AGENT_API_VERSION and RelayedParams the generator prints from table T-107 and T-400.

import { readRepoFile } from '../spec-files'
import { join } from 'node:path'

import { describe, expect, expectTypeOf, it } from 'vitest'

import {
  answerRelayedCall,
  installAgentApi,
  type AgentApi as PublishedAgentApi,
  type AgentApiWiring,
  type RelayedCall,
} from '../../src/adapter/agent-api-endpoint/agent-api-endpoint'
import type {
  AgentApi,
  ChangeReceiver,
  DelayDiagnosisReport,
  ExportOutcome,
  FocusOutcome,
  ImportSource,
  Refusal,
  RefusalReason,
  DrawnTasks,
  WatchOutcome,
  WriteOutcome,
  ImportOutcome,
  SearchWindowPage,
  WriteRequest,
} from '../../src/adapter/agent-api-endpoint/agent-api-members'
import type { RelayedParams } from '../../src/adapter/agent-api-endpoint/relayed-call'
import type { Document } from '../../src/entity/document-model/document/document'
import type { Selection } from '../../src/adapter/agent-api-endpoint/selection-answer'
import type { DelayDiagnosisPartName, DocumentPartName } from '../../src/adapter/agent-api-endpoint/agent-api-members'
import { printedMembers } from './cr-765-printed-tables'
import { unbroken } from './spec-table'

const { members: printedAll } = printedMembers()

// Why: AM-30 readSchema, AM-36 readPageUrl and AM-37 openPageInBrowser are answered by the relay (AG-12 (4)); the page's AgentApi has no such member (CR-799, CR-846, CR-880).
const RELAY_ANSWERED: readonly string[] = ['readSchema', 'readPageUrl', 'openPageInBrowser']
const members = printedAll.filter((one) => !RELAY_ANSWERED.includes(one.name))

const SCHEMA_VERSION_HELD = 'the-format-version-of-this-build'

const stubbedWiring = { schemaVersion: SCHEMA_VERSION_HELD } as unknown as AgentApiWiring

const MANUSCRIPT = JSON.parse(
  readRepoFile(join(process.cwd(), 'docs', 'spec', '_source', 'agent-api-members.json'), 'utf8'),
) as { readonly version: number }

const PRINTED = unbroken(readRepoFile(join(process.cwd(), 'docs', 'spec', '_assets', 'tbl-agent-api-members.md'), 'utf8'))

type Stamp = NonNullable<Document['documentStamp']>

const noNotice = (): void => undefined

describe('AM-1 and AG-1: the version the AgentApi hands out is the one the table prints', () => {
  // Spec: IMPS-1059
  it('pageAgentApiVersion is the semver the prose of T-107 gives and the manuscript declares (JDG-2741, CR-905)', () => {
    // Why: 4.1.0 since CR-945 adds two commands, a minor change (10-versions.md section 1).
    expect(installAgentApi(stubbedWiring).pageAgentApiVersion).toBe('4.1.0')
    expect(MANUSCRIPT.version).toBe('4.1.0')
    expect(MANUSCRIPT.version).toMatch(/^(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)$/)
    expect(PRINTED).toContain('いまの版は `4.1.0` である（`AM-1` が返す値）')
  })

  it('newestKnownGrsJsonVersion is the format version the page was wired with (AM-2)', () => {
    expect(installAgentApi(stubbedWiring).newestKnownGrsJsonVersion).toBe(SCHEMA_VERSION_HELD)
  })
})

describe('the AgentApi value has exactly the 22 members of T-107 the page holds (all but the relay-answered AM-30, AM-36 and AM-37), a property or a method as the table says', () => {
  const api = installAgentApi(stubbedWiring) as unknown as Record<string, unknown>

  it('the keys are the confirmed names', () => {
    expect(Object.keys(api).sort()).toEqual(members.map((one) => one.name).sort())
  })

  it.each(members.map((one) => [one.id, one.name, one.isProperty] as const))('%s %s: a property is a value and a method is a function', (_id, name, isProperty) => {
    expect(typeof api[name] === 'function', name).toBe(!isProperty)
  })

  it('a method takes as many arguments as the table prints for it, MCP-only keys not counted', () => {
    for (const one of members.filter((member) => !member.isProperty)) {
      const taken = one.arguments.filter((argument) => !argument.isMcpOnly).length
      expect((api[one.name] as (...rest: unknown[]) => unknown).length, `${one.id} ${one.name}`).toBe(taken)
    }
  })
})

describe('the AgentApi type, member by member (T-107)', () => {
  it('has 28 members and the published AgentApi is the same type', () => {
    expectTypeOf<keyof AgentApi>().toEqualTypeOf<
      | 'pageAgentApiVersion'
      | 'newestKnownGrsJsonVersion'
      | 'readDocument'
      | 'readStamp'
      | 'readSelection'
      | 'readSearchRows'
      | 'readTasks'
      | 'validateDocument'
      | 'readTableRows'
      | 'readDrawnTasks'
      | 'readDelayDiagnosis'
      | 'applyCommands'
      | 'importDocument'
      | 'requestOpenFile'
      | 'reopenFile'
      | 'applyFixProposals'
      | 'undoEdit'
      | 'redoEdit'
      | 'exportJson'
      | 'exportMspdi'
      | 'exportSvg'
      | 'exportPng'
      | 'exportEmbeddedHtml'
      | 'exportFixLogTsv'
      | 'focusTask'
      | 'showOnlyTasks'
      | 'runDelayDiagnosis'
      | 'closeWindow'
      | 'closePropertiesPanel'
      | 'watchChanges'
    >()
    expectTypeOf<PublishedAgentApi>().toEqualTypeOf<AgentApi>()
  })

  it('the two properties are a number and a string', () => {
    expectTypeOf<AgentApi['pageAgentApiVersion']>().toEqualTypeOf<string>()
    expectTypeOf<AgentApi['newestKnownGrsJsonVersion']>().toEqualTypeOf<string>()
  })

  it('the readers return what the return column names', () => {
    expectTypeOf<ReturnType<AgentApi['readDocument']>>().toEqualTypeOf<Document>()
    expectTypeOf<ReturnType<AgentApi['readStamp']>>().toEqualTypeOf<Stamp>()
    expectTypeOf<ReturnType<AgentApi['readSelection']>>().toEqualTypeOf<Selection>()
    expectTypeOf<ReturnType<AgentApi['readSearchRows']>>().toEqualTypeOf<SearchWindowPage>()
    expectTypeOf<ReturnType<AgentApi['readDrawnTasks']>>().toEqualTypeOf<DrawnTasks>()
    expectTypeOf<ReturnType<AgentApi['readDelayDiagnosis']>>().toEqualTypeOf<DelayDiagnosisReport>()
    // Spec: AM-3, AM-25, AV-42
    expectTypeOf<Parameters<AgentApi['readDocument']>>().toEqualTypeOf<
      [includesPassthrough: boolean, taskUids: readonly number[], parts: readonly DocumentPartName[]]
    >()
    // Spec: AM-19, AV-43
    expectTypeOf<Parameters<AgentApi['readDelayDiagnosis']>>().toEqualTypeOf<[parts: readonly DelayDiagnosisPartName[], limit: number]>()
    expectTypeOf<Parameters<AgentApi['readSearchRows']>>().toEqualTypeOf<
      [word: string, followsScreenFiltersAndSort: boolean, offset: number, limit: number]
    >()
  })

  it('the writers take and return what the argument and return columns name', () => {
    expectTypeOf<Parameters<AgentApi['applyCommands']>>().toEqualTypeOf<[request: WriteRequest]>()
    expectTypeOf<ReturnType<AgentApi['applyCommands']>>().toEqualTypeOf<WriteOutcome>()
    expectTypeOf<Parameters<AgentApi['importDocument']>>().toEqualTypeOf<[source: ImportSource]>()
    expectTypeOf<ReturnType<AgentApi['importDocument']>>().toEqualTypeOf<Promise<ImportOutcome>>()
    expectTypeOf<ReturnType<AgentApi['undoEdit']>>().toEqualTypeOf<WriteOutcome>()
    expectTypeOf<ReturnType<AgentApi['redoEdit']>>().toEqualTypeOf<WriteOutcome>()
    expectTypeOf<Parameters<AgentApi['focusTask']>>().toEqualTypeOf<[taskUid: number]>()
    expectTypeOf<ReturnType<AgentApi['focusTask']>>().toEqualTypeOf<FocusOutcome>()
    expectTypeOf<Parameters<AgentApi['showOnlyTasks']>>().toEqualTypeOf<[taskUids: readonly number[]]>()
    expectTypeOf<ReturnType<AgentApi['showOnlyTasks']>>().toEqualTypeOf<WriteOutcome>()
  })

  it('the exporters return a value or a refusal; the two that wait return a promise of it', () => {
    expectTypeOf<ReturnType<AgentApi['exportJson']>>().toEqualTypeOf<ExportOutcome<string>>()
    expectTypeOf<ReturnType<AgentApi['exportMspdi']>>().toEqualTypeOf<ExportOutcome<string>>()
    expectTypeOf<ReturnType<AgentApi['exportSvg']>>().toEqualTypeOf<ExportOutcome<string>>()
    expectTypeOf<ReturnType<AgentApi['exportPng']>>().toEqualTypeOf<Promise<ExportOutcome<Uint8Array>>>()
    expectTypeOf<ReturnType<AgentApi['exportEmbeddedHtml']>>().toEqualTypeOf<Promise<ExportOutcome<string>>>()
  })

  it('watching takes a receiver and returns a watch', () => {
    expectTypeOf<Parameters<AgentApi['watchChanges']>>().toEqualTypeOf<[receive: ChangeReceiver]>()
    expectTypeOf<ReturnType<AgentApi['watchChanges']>>().toEqualTypeOf<WatchOutcome>()
  })

  it('a refusal carries the five fields of AV-3 (no document) and its reason is the type of AV-4', () => {
    expectTypeOf<keyof Refusal>().toEqualTypeOf<
      | 'refusedBy'
      | 'member'
      | 'reason'
      | 'message'
      | 'stamp'
      | 'commandRefusals'
      | 'documentFaults'
      | 'pageUrl'
      | 'waitedSeconds'
      | 'fileName'
      | 'existingFilePath'
      | 'saveFolderPath'
      | 'converterUrl'
      | 'newestKnownGrsJsonVersion'
      | 'oldestReadableGrsJsonVersion'
      | 'missingTaskUids'
      | 'cause'
      | 'jsonPointer'
      | 'min'
      | 'max'
    >()
    expectTypeOf<Refusal['reason']>().toEqualTypeOf<RefusalReason>()
  })
})

describe('RelayedParams: what the relay carries to each member is the argument column, without the MCP-only key', () => {
  it('has one entry per member of the AgentApi', () => {
    expectTypeOf<keyof RelayedParams>().toEqualTypeOf<keyof AgentApi>()
  })

  it('each entry holds the named arguments of its member', () => {
    expectTypeOf<RelayedParams['readDocument']>().toEqualTypeOf<{
      includesPassthrough: boolean
      taskUids: readonly number[]
      parts: readonly DocumentPartName[]
    }>()
    expectTypeOf<RelayedParams['readSearchRows']>().toEqualTypeOf<{
      word: string
      followsScreenFiltersAndSort: boolean
      offset: number
      limit: number
    }>()
    expectTypeOf<RelayedParams['applyCommands']>().toEqualTypeOf<{ request: WriteRequest }>()
    expectTypeOf<RelayedParams['importDocument']>().toEqualTypeOf<{ source: ImportSource }>()
    expectTypeOf<RelayedParams['focusTask']>().toEqualTypeOf<{ taskUid: number }>()
    expectTypeOf<RelayedParams['showOnlyTasks']>().toEqualTypeOf<{ taskUids: readonly number[] }>()
    expectTypeOf<RelayedParams['readDelayDiagnosis']>().toEqualTypeOf<{ parts: readonly DelayDiagnosisPartName[]; limit: number }>()
    expectTypeOf<RelayedParams['applyFixProposals']>().toEqualTypeOf<{ expectedStamp: Stamp; fixProposalKeys: readonly string[] }>()
    expectTypeOf<RelayedParams['runDelayDiagnosis']>().toEqualTypeOf<{}>()
    expectTypeOf<RelayedParams['closeWindow']>().toEqualTypeOf<{ tableWindow: 'delayDiagnosisReportWindow' }>()
    expectTypeOf<RelayedParams['closePropertiesPanel']>().toEqualTypeOf<{}>()
  })

  it('watchChanges carries nothing -- the relay reads waitMilliseconds itself and the page supplies the receiver', () => {
    expectTypeOf<RelayedParams['watchChanges']>().toEqualTypeOf<{}>()
    expectTypeOf<RelayedParams['pageAgentApiVersion']>().toEqualTypeOf<{}>()
  })
})

describe('answerRelayedCall hands the named params to the member in the order the table prints them', () => {
  const sentinelOf = (member: string, key: string): string => `value-of-${member}-${key}`

  it.each(members.filter((one) => !one.isProperty && one.name !== 'watchChanges' && one.name !== 'exportPng').map((one) => [one.id, one.name] as const))(
    '%s %s',
    async (_id, name) => {
      const member = members.find((one) => one.name === name)
      if (member === undefined) throw new Error(`no member ${name}`)
      const keys = member.arguments.filter((argument) => !argument.isMcpOnly).map((argument) => argument.name)
      const seen: unknown[][] = []
      const fake = {
        [name]: (...taken: unknown[]): unknown => {
          seen.push(taken)
          return { echoed: true }
        },
      } as unknown as AgentApi
      const params = Object.fromEntries(keys.map((key) => [key, sentinelOf(name, key)]))
      const answer = await answerRelayedCall(fake, { member: name, params } as unknown as RelayedCall, noNotice)
      expect(answer).toEqual({ result: { echoed: true } })
      expect(seen).toEqual([keys.map((key) => sentinelOf(name, key))])
    },
  )

  it('a property comes back as its value, and watchChanges is given a receiver of the page\'s own', async () => {
    const received: unknown[] = []
    const fake = {
      pageAgentApiVersion: 4,
      watchChanges: (receive: unknown): unknown => {
        received.push(receive)
        return { isEarlierWatchReplaced: false, stopWatching: () => true }
      },
    } as unknown as AgentApi
    expect(await answerRelayedCall(fake, { member: 'pageAgentApiVersion', params: {} }, noNotice)).toEqual({ result: 4 })
    expect(await answerRelayedCall(fake, { member: 'watchChanges', params: {} }, noNotice)).toEqual({
      result: { isEarlierWatchReplaced: false },
    })
    expect(received).toHaveLength(1)
    expect(typeof received[0]).toBe('function')
  })
})
