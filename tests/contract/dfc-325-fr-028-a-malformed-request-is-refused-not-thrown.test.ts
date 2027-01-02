// File: dfc-325-fr-028-a-malformed-request-is-refused-not-thrown.test: `FR-028`'s STATEMENT (docs/spec/01-04-requirements.md):

import { emptyChangeWatchers } from '../../src/use-case/notify-change-watchers/notify-change-watchers'
import { readRepoFile } from '../spec-files'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import {
  installAgentApi,
  type AgentApi,
  type AgentApiWiring,
  type AgentSnapshot,
  type WriteOutcome,
} from '../../src/adapter/agent-api-endpoint/agent-api-endpoint'
import type { Document } from '../../src/entity/document-model/document/document'
import {
  NOT_STORED_LIMITS,
  type EditHistory,
} from '../../src/entity/document-model/edit-history/edit-history'
import { emptySelection } from '../../src/entity/document-model/selection/selection'
import type {
  ChangeStep,
  SettingsLimits,
} from '../../src/use-case/apply-document-change/apply-document-change'
import { specTable, unbroken } from './spec-table'
import { DEFAULT_TASK_GROUP_NAME } from '../../src/adapter/screen-renderer/screen-renderer'
import { heldDocumentOf } from '../fixtures/grs-json-file-document'


// Spec: IMPS-1057
const FR_028_NEVER_THROWS =
  '呼び手が `Agent API` の関数を呼んだとき、`GRS` は、受理したか否かを値で返すこと。`GRS` は、`Agent API` の呼び出しで例外を投げないこと。'

const AG_9A_WHAT_A_REFUSAL_CARRIES =
  'ードのダイアログを出さずに値で返せるようにすること。 | FR-064 |\n| AG-8 | もし `Agent API` の画像化に失敗した場合、`GRS` は、失敗を値で呼び出した側に返すこと。 | FR-064 |\n| AG-9a | `GRS` は、拒否の値に、拒否された対象・理由の区分・現在の刻印を含めること。'

const REQUIREMENTS = unbroken(readRepoFile(
  join(process.cwd(), 'docs', 'spec', '01-04-requirements.md'),
  'utf8',
))

const AGENT_API_MEMBERS = unbroken(readRepoFile(
  join(process.cwd(), 'docs', 'spec', '_assets', 'tbl-agent-api-members.md'),
  'utf8',
))


const TEMPLATE = heldDocumentOf(JSON.parse(
  readRepoFile(
    join(process.cwd(), 'src', 'framework', 'single-html-shell', 'startup-template.json'),
    'utf8',
  ),
)) as Document

const STARTING_STAMP = {
  scheduleDataUpdatedAt: '2026-08-19T10:00:00Z',
  lastEditedBy: { type: 'user', name: 'a person at the keyboard' },
  documentUpdatedAt: '2026-08-19T10:00:00Z',
} as const

const NAME_BEFORE = 'the name it started with'

const startingDocument = (): Document =>
  ({
    ...structuredClone(TEMPLATE),
    documentStamp: { ...STARTING_STAMP },
  }) as unknown as Document

const HISTORY_LIMITS = {
  maxSteps: NOT_STORED_LIMITS['S-94'],
  maxTotalSizeBytes: NOT_STORED_LIMITS['S-95'] * 1024 * 1024,
}

const SETTINGS_LIMITS: SettingsLimits = {
  zoomMin: 0.02,
  zoomMax: 64,
  taskGroupLanesWidthWithoutTaskGroupPanel: 982,
}

const READ_AT = '2026-08-20T08:30:00Z'

interface Bench {
  readonly api: AgentApi
  readonly titleNow: () => string | null
  readonly stampNow: () => Document['documentStamp']
}

let benchCount = 0

function bench(): Bench {
  benchCount += 1
  const state = {
    document: (() => {
      const start = startingDocument()
      return {
        ...start,
        scheduleData: { ...start.scheduleData, project: { ...start.scheduleData.project, title: NAME_BEFORE } },
      } as unknown as Document
    })(),
    history: { done: [], undone: [] } as EditHistory<ChangeStep>,
  }

  const readSnapshot = (): AgentSnapshot => ({
    defaultTaskGroupName: DEFAULT_TASK_GROUP_NAME,
    document: state.document,
    documentAsWritten: state.document,
    selection: emptySelection(),
    frame: null,
    exportScene: null,
    isGestureInFlight: false,
    isEditingInPlace: false,
    isQuestionAsked: false,
    isDeliveringNotices: false,
    historyLimits: HISTORY_LIMITS,
    settingsLimits: SETTINGS_LIMITS,
    readAt: READ_AT,
    localReadAt: '2026-10-03T09:00:00',
  })

  const wiring: AgentApiWiring = {
    changeWatchers: emptyChangeWatchers(),
    source: { readSnapshot },
    holder: {
      read: () => ({ document: state.document, history: state.history }),
      replace: (next) => {
        state.document = next.document
        state.history = next.history
      },
    },
    audience: { deliver: () => undefined },
    rasterizer: undefined,
    takeInDocument: undefined,
    shownTasks: undefined,
    readNewTaskGroupId: () => crypto.randomUUID(),
    appShell: undefined,
    writerName: `agent under test ${benchCount}`,
    schemaVersion: TEMPLATE['grsJsonVersion'] as string,
  }

  return {
    api: installAgentApi(wiring),
    titleNow: () => state.document.scheduleData.project?.title ?? null,
    stampNow: () => state.document.documentStamp,
  }
}


const MALFORMED: ReadonlyArray<{ readonly what: string; readonly request: unknown }> = [
  { what: 'nothing at all', request: undefined },
  { what: 'null', request: null },
  { what: 'a request with neither member', request: {} },
  { what: 'commands without an expectedStamp', request: { commands: [] } },
  {
    what: 'a non-empty bundle without an expectedStamp',
    request: { commands: [{ type: 'editProject', set: { title: 'written by a malformed call' } }] },
  },
  { what: 'an expectedStamp without commands', request: { expectedStamp: { ...STARTING_STAMP } } },
  { what: 'an expectedStamp that is not an object', request: { expectedStamp: 'not a stamp', commands: [] } },
  { what: 'an expectedStamp missing one of AT-127..AT-129', request: {
    expectedStamp: { scheduleDataUpdatedAt: STARTING_STAMP.scheduleDataUpdatedAt },
    commands: [],
  } },
  {
    what: 'commands that are not a list',
    request: { expectedStamp: { ...STARTING_STAMP }, commands: 'not a list' },
  },
  {
    what: 'a command that is null',
    request: { expectedStamp: { ...STARTING_STAMP }, commands: [null] },
  },
  {
    what: 'a command naming no row of table T-108',
    request: { expectedStamp: { ...STARTING_STAMP }, commands: [{ type: 'no such row' }] },
  },
  {
    what: 'a command of a real row whose field is spelled wrong',
    request: {
      expectedStamp: { ...STARTING_STAMP },
      commands: [{ type: 'editProject', set: { date: '2026-08-21T00:00:00' } }],
    },
  },
  {
    what: 'a command of a real row with every field missing',
    request: { expectedStamp: { ...STARTING_STAMP }, commands: [{ type: 'createTask' }] },
  },
  {
    what: 'a command that is a string',
    request: { expectedStamp: { ...STARTING_STAMP }, commands: ['editProject'] },
  },
  { what: 'a string where a request belongs', request: 'apply my commands please' },
  { what: 'a list where a request belongs', request: [] },
]

const applying = (api: AgentApi, request: unknown): WriteOutcome =>
  api.applyCommands(request as never)


describe('DFC-325 -- the manuscript these cases are driven by', () => {
  it('still forbids the Agent API to throw, without qualifying it', () => {
    expect(REQUIREMENTS).toContain(FR_028_NEVER_THROWS)
    expect(FR_028_NEVER_THROWS).toContain('受理したか否かを値で返すこと。`GRS` は、`Agent API` の呼び出しで例外を投げないこと。')
  })

  it('still requires a refusal to carry the target, the category and the stamp', () => {
    expect(REQUIREMENTS).toContain(AG_9A_WHAT_A_REFUSAL_CARRIES)
  })

  it('still puts applyCommands on AM-7, answering by value, and points it at FR-028', () => {
    const row = specTable('T-107').rows.find((one) => one.id === 'AM-7')
    expect(row?.cells.join(' ')).toContain('`applyCommands`')
    expect(row?.cells.join(' ')).toContain('受理したか否かを値で返す')
    expect(row?.cells.join(' ')).toContain('`FR-028`')
    expect(AGENT_API_MEMBERS).toContain('| AM-7 | 書く | `applyCommands` |')
  })
})


describe('FR-028 / AM-7 -- the well-formed shape still works', () => {
  it('accepts a bundle whose expectedStamp matches, and writes it', () => {
    const it_ = bench()
    expect(it_.titleNow()).toBe(NAME_BEFORE)
    const answer = applying(it_.api, {
      expectedStamp: it_.stampNow(),
      commands: [{ type: 'editProject', set: { title: 'a name the agent chose' } }],
    })
    expect(answer.isAccepted, JSON.stringify(answer)).toBe(true)
    expect(it_.titleNow()).toBe('a name the agent chose')
  })

  it('accepts an empty bundle whose expectedStamp matches', () => {
    const it_ = bench()
    const answer = applying(it_.api, { expectedStamp: it_.stampNow(), commands: [] })
    expect(answer.isAccepted, JSON.stringify(answer)).toBe(true)
  })

  it('answers accepted with the stamp a caller holds for its next AG-2 check', () => {
    const it_ = bench()
    const answer = applying(it_.api, {
      expectedStamp: it_.stampNow(),
      commands: [{ type: 'editProject', set: { title: 'another name' } }],
    })
    expect(answer.isAccepted).toBe(true)
    if (answer.isAccepted) {
      expect(answer.stamp).toEqual(it_.stampNow())
      expect(answer.stamp.scheduleDataUpdatedAt).not.toBe(STARTING_STAMP.scheduleDataUpdatedAt)
    }
  })
})


describe('FR-028 (MUST NOT) -- a malformed request is refused, never thrown', () => {
  it.each(MALFORMED)('does not throw for $what', ({ request }) => {
    const it_ = bench()
    expect(() => applying(it_.api, request)).not.toThrow()
  })

  it.each(MALFORMED)('answers a REFUSAL for $what', ({ request }) => {
    const it_ = bench()
    const answer = applying(it_.api, request)
    expect(answer.isAccepted, JSON.stringify(answer)).toBe(false)
  })

  it.each(MALFORMED)('leaves the document untouched for $what', ({ request }) => {
    const it_ = bench()
    const before = it_.titleNow()
    const stampBefore = it_.stampNow()
    applying(it_.api, request)
    expect(it_.titleNow()).toBe(before)
    expect(it_.stampNow()).toEqual(stampBefore)
  })
})


describe('T-035 AG-9a (MUST) -- what every refusal carries', () => {
  it.each(MALFORMED)('names the target that was refused, for $what', ({ request }) => {
    const it_ = bench()
    const answer = applying(it_.api, request)
    expect(answer.isAccepted).toBe(false)
    if (answer.isAccepted) return
    expect(typeof answer.refusal.member).toBe('string')
    expect(answer.refusal.member.length).toBeGreaterThan(0)
  })

  it.each(MALFORMED)('carries a category for the reason, for $what', ({ request }) => {
    const it_ = bench()
    const answer = applying(it_.api, request)
    expect(answer.isAccepted).toBe(false)
    if (answer.isAccepted) return
    expect(typeof answer.refusal.reason).toBe('string')
    expect(answer.refusal.reason.length).toBeGreaterThan(0)
  })

  it.each(MALFORMED)('carries the CURRENT stamp, all three values, for $what', ({ request }) => {
    const it_ = bench()
    const answer = applying(it_.api, request)
    expect(answer.isAccepted).toBe(false)
    if (answer.isAccepted) return
    expect(answer.refusal.stamp).toEqual(it_.stampNow())
    expect(Object.keys(answer.refusal.stamp ?? {}).sort()).toEqual([
      'documentUpdatedAt',
      'lastEditedBy',
      'scheduleDataUpdatedAt',
    ])
  })

  it('the stamp a refusal carries is good enough to retry with', () => {
    const it_ = bench()
    const refused = applying(it_.api, { commands: [] })
    expect(refused.isAccepted).toBe(false)
    if (refused.isAccepted) return
    const retried = applying(it_.api, {
      expectedStamp: refused.refusal.stamp,
      commands: [{ type: 'editProject', set: { title: 'the retry landed' } }],
    })
    expect(retried.isAccepted, JSON.stringify(retried)).toBe(true)
    expect(it_.titleNow()).toBe('the retry landed')
  })
})
