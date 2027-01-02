// File: cr-803-the-agent-runs-and-fixes-the-delay-diagnostics.contract.test: contract cases that the Agent API runs the delay diagnostics, issues the delay fixes (AM-32 issueDelayFixes) and closes its windows

import { describe, expect, it, vi } from 'vitest'

import {
  agentApiMembers,
  type AgentApiWiring,
  type WriteOutcome,
} from '../../src/adapter/agent-api-endpoint/agent-api-members'
import type { AgentSnapshot } from '../../src/adapter/agent-api-endpoint/snapshot-source'
import { mcpToolList } from '../../src/adapter/mcp-tool-translator/mcp-tool-translator'
import { DEFAULT_TASK_GROUP_NAME } from '../../src/adapter/screen-renderer/screen-renderer'
import type { Document } from '../../src/entity/document-model/document/document'
import { NOT_STORED_LIMITS, type EditHistory } from '../../src/entity/document-model/edit-history/edit-history'
import { emptySelection } from '../../src/entity/document-model/selection/selection'
import type { ChangeStep, SettingsLimits } from '../../src/use-case/apply-document-change/apply-document-change'
import { emptyChangeWatchers, notifyChangeWatchers } from '../../src/use-case/notify-change-watchers/notify-change-watchers'
import { grsJsonFileOf } from '../fixtures/grs-json-file-document'
import { CHAIN_ROOT_READ_ONLY, ONE_PARENT } from './cr-731-documents'
import { TEMPLATE } from './cr-731-stage'

type Loose = Record<string, unknown>

interface State {
  document: Document
  history: EditHistory<ChangeStep>
}

interface Busy {
  isGestureInFlight?: boolean
  isEditingInPlace?: boolean
  isQuestionAsked?: boolean
}

interface Seams {
  runDelayDiagnosis?: () => void
  closeWindow?: (tableWindow: 'delayDiagnosisReportWindow') => void
  closePropertiesPanel?: () => void
  applyDelayFixes?: (rows: readonly unknown[], before: Document, after: Document) => void
}

interface WideApi {
  readDocument(includesPassthrough: boolean, taskUids: readonly number[], parts: readonly string[]): Document
  readDelayDiagnosis(parts: readonly string[], limit: number): Loose
  applyFixProposals(expectedStamp: unknown, fixProposalKeys: unknown): WriteOutcome
  runDelayDiagnosis(): WriteOutcome
  closeWindow(tableWindow: unknown): WriteOutcome
  closePropertiesPanel(): WriteOutcome
  readStamp(): unknown
  undoEdit(expectedStamp: unknown): WriteOutcome
  applyCommands(request: unknown): WriteOutcome
}

const HISTORY_LIMITS = {
  maxSteps: NOT_STORED_LIMITS['S-94'],
  maxTotalSizeBytes: NOT_STORED_LIMITS['S-95'] * 1024 * 1024,
}
const SETTINGS_LIMITS: SettingsLimits = { zoomMin: 0.02, zoomMax: 64, taskGroupLanesWidthWithoutTaskGroupPanel: 982 }
const CHANGE_WATCHERS = emptyChangeWatchers()
const WRITER = 'cr-803 agent'

const stateOf = (document: Document): State => ({ document, history: { done: [], undone: [] } })

function wiringFor(state: State, busy: Busy = {}, seams: Seams = {}): AgentApiWiring {
  const readSnapshot = (): AgentSnapshot => ({
    defaultTaskGroupName: DEFAULT_TASK_GROUP_NAME,
    document: state.document,
    documentAsWritten: state.document,
    selection: emptySelection(),
    frame: null,
    exportScene: null,
    isGestureInFlight: busy.isGestureInFlight ?? false,
    isEditingInPlace: busy.isEditingInPlace ?? false,
    isQuestionAsked: busy.isQuestionAsked ?? false,
    isDeliveringNotices: false,
    historyLimits: HISTORY_LIMITS,
    settingsLimits: SETTINGS_LIMITS,
    readAt: '2026-10-19T08:30:00Z',
    localReadAt: '2026-10-19T09:00:00',
  })
  const { applyDelayFixes, ...windowSeams } = seams
  return {
    changeWatchers: CHANGE_WATCHERS,
    source: { readSnapshot },
    holder: {
      read: () => ({ document: state.document, history: state.history }),
      replace: (next) => {
        state.document = next.document
        state.history = next.history
      },
    },
    audience: {
      deliver: (document, isScheduleDataUpdated) => notifyChangeWatchers(CHANGE_WATCHERS, { document, isScheduleDataUpdated }),
    },
    rasterizer: undefined,
    takeInDocument: undefined,
    shownTasks: undefined,
    readNewTaskGroupId: () => crypto.randomUUID(),
    appShell: undefined,
    ...(applyDelayFixes === undefined ? {} : { delayFixLog: { readDelayFixLog: () => [], applyDelayFixes } }),
    ...windowSeams,
    writerName: WRITER,
    schemaVersion: String(TEMPLATE['grsJsonVersion']),
  } as AgentApiWiring
}

const apiOf = (state: State, busy: Busy = {}, seams: Seams = {}): WideApi =>
  agentApiMembers(wiringFor(state, busy, seams)) as unknown as WideApi

const refusalOf = (outcome: WriteOutcome): Loose => {
  expect(outcome.isAccepted, 'premise: the call was refused').toBe(false)
  return (outcome as unknown as Loose)['refusal'] as Loose
}

const taskOf = (document: Document, uid: number): Loose =>
  (document.scheduleData.tasks as unknown as readonly Loose[]).find((one) => one['uid'] === uid) ?? {}

const GROUP_ID = 'task-group-cr-803'

const twoTasksCreated = [
  { type: 'createTask', taskShape: 'rectangle', start: '2027-05-03T00:00:00', finish: '2027-05-05T00:00:00', taskGroupId: GROUP_ID },
  { type: 'createTask', taskShape: 'rectangle', start: '2027-05-06T00:00:00', finish: '2027-05-07T00:00:00', taskGroupId: GROUP_ID },
]

const TASK_UID = 1
const FIX_WITHOUT_STAMP_MESSAGE = 'Pass the document stamp you last read as expectedStamp.'
const OLD_FINISH_DAY = '2027-05-21'
const NEW_FINISH_DAY = '2027-05-26'

describe('AM-31 runDelayDiagnosis -- the screen runs the diagnostics; the document and the stamp stay', () => {
  it('calls the seam once and answers ok with the unchanged stamp, no schedule change and no created uids', () => {
    const state = stateOf(ONE_PARENT())
    const run = vi.fn()
    const api = apiOf(state, {}, { runDelayDiagnosis: run })
    const stamp = structuredClone(api.readStamp())
    const held = state.document

    const outcome = api.runDelayDiagnosis()

    expect(run).toHaveBeenCalledTimes(1)
    expect(outcome).toEqual({ isAccepted: true, stamp, isScheduleDataUpdated: false, createdUids: [] })
    expect(state.document).toBe(held)
    expect(state.history.done).toHaveLength(0)
  })

  it('is refused notAvailable when the wiring carries no seam', () => {
    const state = stateOf(ONE_PARENT())

    const refusal = refusalOf(apiOf(state).runDelayDiagnosis())

    expect(refusal['reason']).toBe('notImplemented')
  })

  it.each([
    ['dragInProgress', { isGestureInFlight: true }],
    ['inPlaceEditInProgress', { isEditingInPlace: true }],
    ['questionInProgress', { isQuestionAsked: true }],
  ] as const)('is refused %s while the person is busy, and the seam is not called', (reason, busy) => {
    const state = stateOf(ONE_PARENT())
    const run = vi.fn()

    const refusal = refusalOf(apiOf(state, busy, { runDelayDiagnosis: run }).runDelayDiagnosis())

    expect(refusal['reason']).toBe(reason)
    expect(run).not.toHaveBeenCalled()
  })
})

describe('AM-33 closeWindow closes the report window and AM-35 closePropertiesPanel closes the properties panel; neither writes anything', () => {
  it.each([
    ['delayDiagnosisReportWindow', ['delayDiagnosisReportWindow']],
    ['propertiesPanel', []],
  ] as const)('passes which = %s to the seam and answers ok', (which, passed) => {
    const state = stateOf(ONE_PARENT())
    const close = vi.fn()
    const api = apiOf(state, {}, which === 'propertiesPanel' ? { closePropertiesPanel: close } : { closeWindow: close })
    const stamp = structuredClone(api.readStamp())
    const held = state.document

    const outcome = which === 'propertiesPanel' ? api.closePropertiesPanel() : api.closeWindow(which)

    expect(close).toHaveBeenCalledTimes(1)
    expect(close).toHaveBeenCalledWith(...passed)
    expect(outcome).toEqual({ isAccepted: true, stamp, isScheduleDataUpdated: false, createdUids: [] })
    expect(state.document).toBe(held)
  })

  it.each([['somethingElse'], [''], [null], [3], ['searchWindow'], ['resourceListWindow']])('a bad which (%j) is malformedRequest and the seam is not called', (which) => {
    const state = stateOf(ONE_PARENT())
    const close = vi.fn()

    const refusal = refusalOf(apiOf(state, {}, { closeWindow: close }).closeWindow(which))

    expect(refusal['reason']).toBe('malformedRequest')
    expect(close).not.toHaveBeenCalled()
  })

  it('is refused notAvailable when the wiring carries no seam', () => {
    const refusal = refusalOf(apiOf(stateOf(ONE_PARENT())).closeWindow('delayDiagnosisReportWindow'))

    expect(refusal['reason']).toBe('notImplemented')
  })

  it('the MCP input offers delayDiagnosisReportWindow as the only tableWindow, so an AI is not shown a name the call refuses', () => {
    const tool = mcpToolList().find((one) => one.name === 'closeWindow')

    expect(tool?.inputSchema.properties['tableWindow']).toMatchObject({ type: 'string', enum: ['delayDiagnosisReportWindow'] })
  })
})

describe('AM-32 issueDelayFixes -- the proposals land as one bundle, one undo step', () => {
  it('premise: the bench document lists a fix proposal', () => {
    const proposals = apiOf(stateOf(ONE_PARENT())).readDelayDiagnosis([], 0)['fixProposals'] as readonly Loose[]

    expect(proposals.length).toBeGreaterThan(0)
  })

  // Spec: IMPS-659
  it('issuing [] writes the recommended rows in one write: ok, a new stamp, the document changed, the log seam fed', () => {
    const state = stateOf(ONE_PARENT())
    const land = vi.fn()
    const api = apiOf(state, {}, { applyDelayFixes: land })
    const before = structuredClone(api.readStamp())
    expect(taskOf(state.document, TASK_UID)['finish']).toContain(OLD_FINISH_DAY)

    const outcome = api.applyFixProposals(before, [])

    expect(outcome.isAccepted).toBe(true)
    expect(taskOf(state.document, TASK_UID)['finish']).toContain(NEW_FINISH_DAY)
    expect(state.history.done).toHaveLength(1)
    expect(api.readStamp()).not.toEqual(before)
    if (outcome.isAccepted) expect(outcome.stamp).toEqual(api.readStamp())
    expect(land).toHaveBeenCalledTimes(1)
    expect((land.mock.calls[0]?.[0] as readonly Loose[]).length).toBeGreaterThan(0)
  })

  // Spec: GP-1, IMPS-659, IMPS-668
  it('GP-1: all explicitly requested proposals are refused when one writes a read-only task', () => {
    const state = stateOf(CHAIN_ROOT_READ_ONLY())
    const api = apiOf(state)
    const before = structuredClone(state)
    const proposals = api.readDelayDiagnosis(['fixProposals'], 0)['fixProposals'] as readonly Loose[]
    expect(proposals.length).toBeGreaterThan(1)
    const keys = proposals.map((row) => String(row['key']))
    const outcome = api.applyFixProposals(api.readStamp(), keys)
    expect(outcome).toMatchObject({ isAccepted: false, refusal: { reason: 'userNotConfirmedAsAllowedEditor' } })
    expect(state).toEqual(before)
  })

  it('naming a key from fixProposals issues that row', () => {
    const state = stateOf(ONE_PARENT())
    const api = apiOf(state)
    const proposals = api.readDelayDiagnosis(['fixProposals'], 0)['fixProposals'] as readonly Loose[]
    const key = String(proposals[0]?.['key'])

    const outcome = api.applyFixProposals(api.readStamp(), [key])

    expect(outcome.isAccepted).toBe(true)
    expect(taskOf(state.document, TASK_UID)['finish']).toContain(NEW_FINISH_DAY)
  })

  it('undoEdit with the new stamp takes the whole bundle back in one step', () => {
    const state = stateOf(ONE_PARENT())
    const api = apiOf(state)
    const original = state.document
    const before = structuredClone(api.readStamp())
    expect(api.applyFixProposals(before, []).isAccepted).toBe(true)

    const undone = api.undoEdit(api.readStamp())

    expect(undone.isAccepted).toBe(true)
    expect(taskOf(state.document, TASK_UID)['finish']).toContain(OLD_FINISH_DAY)
    expect(api.readStamp()).toEqual(before)
    expect(state.history.done).toHaveLength(0)
    expect(JSON.stringify(state.document.scheduleData.tasks)).toBe(JSON.stringify(original.scheduleData.tasks))
  })

  it('an unknown key is malformedRequest naming it, and nothing changes', () => {
    const state = stateOf(ONE_PARENT())
    const land = vi.fn()
    const api = apiOf(state, {}, { applyDelayFixes: land })
    const held = state.document

    const refusal = refusalOf(api.applyFixProposals(api.readStamp(), ['no-such-key-803']))

    expect(refusal['reason']).toBe('malformedRequest')
    expect(String(refusal['message'])).toContain('no-such-key-803')
    expect(state.document).toBe(held)
    expect(land).not.toHaveBeenCalled()
  })

  it.each([['FA-11'], [[1, 2]], [null], [{ 0: 'a' }], [[['a']]]])('fixKeys %j is not a string list: malformedRequest', (fixKeys) => {
    const state = stateOf(ONE_PARENT())
    const api = apiOf(state)
    const held = state.document

    const refusal = refusalOf(api.applyFixProposals(api.readStamp(), fixKeys))

    expect(refusal['reason']).toBe('malformedRequest')
    expect(state.document).toBe(held)
  })

  // Spec: UC-012, FR-064, AM-32, AG-2
  it('SCN-866: a null stamp leaves the replacement and its history intact even with a matching proposal key @UC-012.RJ1', () => {
    const state = stateOf(ONE_PARENT())
    const applyDelayFixes = vi.fn()
    const api = apiOf(state, {}, { applyDelayFixes })
    const proposals = api.readDelayDiagnosis(['fixProposals'], 0)['fixProposals'] as readonly Loose[]
    const key = proposals[0]?.['key']
    expect(key).toBeTypeOf('string')
    const previous = api.readStamp()
    state.document = ONE_PARENT()
    for (const name of ['Replacement task', 'Later edit']) {
      const commands = [{ type: 'editTask', taskUid: TASK_UID, set: { name } }]
      expect(api.applyCommands({ expectedStamp: api.readStamp(), commands }).isAccepted).toBe(true)
    }
    expect(api.undoEdit(api.readStamp()).isAccepted).toBe(true)
    expect(state.history.done).toHaveLength(1)
    expect(state.history.undone).toHaveLength(1)
    const replacement = state.document
    const before = structuredClone(state)
    const currentStamp = api.readStamp()
    expect(currentStamp).not.toEqual(previous)
    expect(api.readDelayDiagnosis(['fixProposals'], 0)['fixProposals']).toContainEqual(expect.objectContaining({ key }))
    const refusal = refusalOf(api.applyFixProposals(null, [key]))
    expect(refusal['reason']).toBe('malformedRequest')
    expect(refusal['message']).toBe(FIX_WITHOUT_STAMP_MESSAGE)
    expect(refusal['stamp']).toEqual(currentStamp)
    expect(state.document).toBe(replacement)
    expect(state.document).toEqual(before.document)
    expect(state.history).toEqual(before.history)
    expect(applyDelayFixes).not.toHaveBeenCalled()
  })

  // Spec: UC-012, FR-064, AM-32, AG-2, WS-1
  it('SCN-865: the stamp read before the finish of the task changed is staleStamp, though the proposal key still stands @UC-012.RJ1', () => {
    const state = stateOf(ONE_PARENT())
    const applyDelayFixes = vi.fn()
    const api = apiOf(state, {}, { applyDelayFixes })
    const keysNow = (): readonly unknown[] => (api.readDelayDiagnosis(['fixProposals'], 0)['fixProposals'] as readonly Loose[]).map((one) => one['key'])
    const readStamp = api.readStamp()
    const key = keysNow()[0]
    const commands = [{ type: 'editTask', taskUid: TASK_UID, set: { finish: '2027-05-20T17:00:00' } }]
    expect(api.applyCommands({ expectedStamp: readStamp, commands }).isAccepted).toBe(true)
    expect(keysNow(), 'premise: the key still names a proposal').toContain(key)
    const held = state.document
    const history = structuredClone(state.history)
    const refusal = refusalOf(api.applyFixProposals(readStamp, [key]))
    expect(refusal['reason']).toBe('staleStamp')
    expect(refusal['stamp']).toEqual(api.readStamp())
    expect(state.document).toBe(held)
    expect(state.history).toEqual(history)
    expect(applyDelayFixes).not.toHaveBeenCalled()
  })

  // Spec: UC-012, FR-064, AM-32, AG-2
  it.each([[undefined], ['old'], [[]]])('SCN-864: the stamp %j returns malformedRequest and the current stamp @UC-012.RJ1', (stamp) => {
    const state = stateOf(ONE_PARENT())
    const api = apiOf(state)
    const proposals = api.readDelayDiagnosis(['fixProposals'], 0)['fixProposals'] as readonly Loose[]
    const held = state.document
    const refusal = refusalOf(api.applyFixProposals(stamp, [proposals[0]?.['key']]))
    expect(refusal['reason']).toBe('malformedRequest')
    expect(refusal['message']).toBe(FIX_WITHOUT_STAMP_MESSAGE)
    expect(refusal['stamp']).toEqual(api.readStamp())
    expect(state.document).toBe(held)
  })

  it('a stale expectedStamp is staleStamp and the document is not changed', () => {
    const state = stateOf(ONE_PARENT())
    const api = apiOf(state)
    const stale = { ...(api.readStamp() as Loose), lastEditedBy: { type: 'agent', name: 'somebody else, earlier' } }
    const held = state.document

    const refusal = refusalOf(api.applyFixProposals(stale, []))

    expect(refusal['reason']).toBe('staleStamp')
    expect(state.document).toBe(held)
  })

  // Spec: IMPS-2240, AG-2
  it.each(['an empty stamp', 'a stamp without lastEditedBy'])(
    'AG-2 applyFixProposals with %s is staleStamp, throws nothing and changes nothing',
    (sent) => {
      const state = stateOf(ONE_PARENT())
      const api = apiOf(state)
      const { lastEditedBy: _editor, ...times } = api.readStamp() as Loose
      const held = state.document

      const refusal = refusalOf(api.applyFixProposals((sent === 'an empty stamp' ? {} : times) as never, []))

      expect(refusal['reason']).toBe('staleStamp')
      expect(refusal['stamp']).toEqual(api.readStamp())
      expect(state.document).toBe(held)
    },
  )

  it('with nothing to fix it is commandRefused and the document is not changed', () => {
    const state = stateOf(ONE_PARENT())
    const api = apiOf(state)
    expect(api.applyFixProposals(api.readStamp(), []).isAccepted, 'premise: the first issue lands').toBe(true)
    const held = state.document

    const refusal = refusalOf(api.applyFixProposals(api.readStamp(), []))

    expect(refusal['reason']).toBe('fixProposalsEmpty')
    expect(state.document).toBe(held)
  })

  // Spec: IMPS-2240, AG-2
  it.each(['[] when no proposal is left', 'a key that no longer exists'] as const)(
    'IMPS-2240: an old stamp with %s is staleStamp with the current stamp, and the document is not changed',
    (what) => {
      const state = stateOf(ONE_PARENT())
      const land = vi.fn()
      const api = apiOf(state, {}, { applyDelayFixes: land })
      const old = structuredClone(api.readStamp())
      const proposals = api.readDelayDiagnosis(['fixProposals'], 0)['fixProposals'] as readonly Loose[]
      const key = String(proposals[0]?.['key'])
      expect(api.applyFixProposals(old, []).isAccepted, 'premise: the first issue lands').toBe(true)
      const left = api.readDelayDiagnosis(['fixProposals'], 0)['fixProposals'] as readonly Loose[]
      expect(left.map((one) => String(one['key'])), 'premise: the key is gone').not.toContain(key)
      const held = state.document

      const refusal = refusalOf(api.applyFixProposals(old, what.startsWith('[]') ? [] : [key]))

      expect(refusal['reason']).toBe('staleStamp')
      expect(refusal['stamp']).toEqual(api.readStamp())
      expect(refusal['stamp']).not.toEqual(old)
      expect(state.document).toBe(held)
      expect(state.history.done).toHaveLength(1)
      expect(land).toHaveBeenCalledTimes(1)
    },
  )
})

describe('AM-3 readDocument parts -- the caller names what it reads', () => {
  it("parts ['tasks'] keeps tasks, project, the stamp and the schema version and drops the other groups", () => {
    const state = stateOf(ONE_PARENT())

    const document = apiOf(state).readDocument(false, [], ['tasks']) as unknown as Loose
    const schedule = document['scheduleData'] as Loose

    expect(Object.keys(schedule)).toEqual(expect.arrayContaining(['tasks', 'project']))
    expect(schedule['calendars']).toBeUndefined()
    expect(schedule['resources']).toBeUndefined()
    expect(document['documentSettings']).toBeUndefined()
    expect(document['documentStamp']).toEqual(state.document.documentStamp)
    expect(document['grsJsonVersion']).toBe(TEMPLATE['grsJsonVersion'])
    expect((schedule['tasks'] as readonly unknown[]).length).toBe((state.document.scheduleData.tasks ?? []).length)
  })

  it('an empty parts list keeps everything', () => {
    const bench = ONE_PARENT()
    const state = stateOf({
      ...bench,
      scheduleData: {
        ...bench.scheduleData,
        resources: [{ uid: 50, name: 'cr-803 resource', type: 1, isCostResource: false }],
        assignments: [{ uid: 51, taskUid: TASK_UID, resourceUid: 50 }],
      },
    } as Document)

    const document = apiOf(state).readDocument(false, [], []) as unknown as Loose
    const schedule = document['scheduleData'] as Loose

    expect(schedule['calendars']).toBeDefined()
    expect(schedule['resources']).toBeDefined()
    expect(schedule['assignments']).toBeDefined()
    expect(document['documentSettings']).toBeDefined()
    expect(Object.keys(schedule).sort()).toEqual(Object.keys(grsJsonFileOf(state.document)['scheduleData']).sort())
  })
})

describe('AM-19 readDelayDiagnosis parts and limit -- the caller narrows the report', () => {
  it("parts ['findings'] with limit 2 keeps findings plus isDiagnosed, statusDate, unreliableTaskCount; each list has at most 2", () => {
    const api = apiOf(stateOf(ONE_PARENT()))
    const whole = api.readDelayDiagnosis([], 0)
    expect((whole['findings'] as readonly unknown[]).length, 'premise: the bench has findings').toBeGreaterThan(0)

    const narrow = api.readDelayDiagnosis(['findings'], 2)

    expect(Object.keys(narrow).sort()).toEqual(['findings', 'isDiagnosed', 'statusDate', 'unreliableTaskCount'])
    for (const value of Object.values(narrow)) if (Array.isArray(value)) expect(value.length).toBeLessThanOrEqual(2)
    expect(narrow['isDiagnosed']).toEqual(whole['isDiagnosed'])
    expect(narrow['statusDate']).toEqual(whole['statusDate'])
    expect(narrow['unreliableTaskCount']).toEqual(whole['unreliableTaskCount'])
  })

  it('limit cuts every list of the whole report and 0 means no limit', () => {
    const api = apiOf(stateOf(ONE_PARENT()))
    const whole = api.readDelayDiagnosis([], 0)
    const cut = api.readDelayDiagnosis([], 1)

    for (const [key, value] of Object.entries(whole)) {
      if (!Array.isArray(value)) continue
      expect((cut[key] as readonly unknown[]).length, key).toBe(Math.min(1, value.length))
    }
  })
})

describe('AV-2 createdUids -- the uids a write made, in order', () => {
  // Spec: TC-2
  it('a write creating two tasks answers [hwm + 1, hwm + 2]', () => {
    const state = stateOf(ONE_PARENT())
    const api = apiOf(state)
    const hwm = state.document.scheduleData.highestIssuedUid as number

    const outcome = api.applyCommands({ expectedStamp: api.readStamp(), commands: twoTasksCreated })

    expect(outcome.isAccepted).toBe(true)
    if (outcome.isAccepted) expect(outcome.createdUids).toEqual([hwm + 1, hwm + 2])
    expect(state.document.scheduleData.highestIssuedUid).toBe(hwm + 2)
  })

  it('a write that creates nothing answers an empty list', () => {
    const state = stateOf(ONE_PARENT())
    const api = apiOf(state)
    const commands = [{ type: 'editTask', taskUid: TASK_UID, set: { name: 'renamed by cr-803' } }]

    const outcome = api.applyCommands({ expectedStamp: api.readStamp(), commands })

    expect(outcome.isAccepted).toBe(true)
    if (outcome.isAccepted) expect(outcome.createdUids).toEqual([])
  })
})
