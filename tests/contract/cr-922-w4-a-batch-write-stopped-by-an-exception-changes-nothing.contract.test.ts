// File: cr-922-w4-a-batch-write-stopped-by-an-exception-changes-nothing.contract.test: CR-922 W4: a batch write that stops on an exception while its commands are being applied leaves the document, the stamp and the undo history as they were (NFR-017, IMPS-2113).

import { join } from 'node:path'

import { beforeEach, describe, expect, it, vi } from 'vitest'

import { agentApiMembers, type AgentApiWiring } from '../../src/adapter/agent-api-endpoint/agent-api-members'
import type { AgentSnapshot } from '../../src/adapter/agent-api-endpoint/snapshot-source'
import { DEFAULT_TASK_GROUP_NAME } from '../../src/adapter/screen-renderer/screen-renderer'
import type { Document } from '../../src/entity/document-model/document/document'
import { NOT_STORED_LIMITS, stepCount, type EditHistory } from '../../src/entity/document-model/edit-history/edit-history'
import { emptySelection } from '../../src/entity/document-model/selection/selection'
import {
  applyDocumentChange,
  type ChangeStep,
  type DocumentCommand,
  type DocumentHolder,
  type HeldDocument,
  type SettingsLimits,
} from '../../src/use-case/apply-document-change/apply-document-change'
import { emptyChangeWatchers, notifyChangeWatchers } from '../../src/use-case/notify-change-watchers/notify-change-watchers'
import { readRepoFile } from '../spec-files'
import { heldDocumentOf } from '../fixtures/grs-json-file-document'

type Loose = Record<string, unknown>

// Why: only the command made to fail throws; every other call is the real edit, so the commands before it really land in the batch's working copy.
const edit = vi.hoisted(() => ({ throwAtCall: null as number | null, calls: 0 }))

vi.mock('../../src/use-case/edit-document/edit-document', async (importOriginal) => {
  const real = await importOriginal<typeof import('../../src/use-case/edit-document/edit-document')>()
  return {
    ...real,
    editDocument: (...given: Parameters<typeof real.editDocument>): ReturnType<typeof real.editDocument> => {
      edit.calls += 1
      if (edit.throwAtCall === edit.calls) throw new RangeError('made to fail while the commands are applied')
      return real.editDocument(...given)
    },
  }
})

const TEMPLATE = heldDocumentOf(JSON.parse(
  readRepoFile(join(process.cwd(), 'src', 'framework', 'single-html-shell', 'startup-template.json'), 'utf8'),
)) as Loose & { readonly scheduleData: Loose }

const OPENED_STAMP = {
  scheduleDataUpdatedAt: '2026-03-04T05:06:07Z',
  documentUpdatedAt: '2026-03-04T05:06:07Z',
  lastEditedBy: { type: 'template' },
}
const HISTORY_LIMITS = {
  maxSteps: NOT_STORED_LIMITS['S-94'],
  maxTotalSizeBytes: NOT_STORED_LIMITS['S-95'] * 1024 * 1024,
}
const SETTINGS_LIMITS: SettingsLimits = { zoomMin: 0.02, zoomMax: 64, taskGroupLanesWidthWithoutTaskGroupPanel: 982 }
const CHANGE_WATCHERS = emptyChangeWatchers()

const tasks = TEMPLATE.scheduleData['tasks'] as readonly Loose[]
const FIRST_UID = tasks[0]?.['uid'] as number
const SECOND_UID = tasks[1]?.['uid'] as number
const THIRD_UID = tasks[2]?.['uid'] as number

interface State {
  document: Document
  history: EditHistory<ChangeStep>
  replaced: number
  delivered: number
}

function startingState(): State {
  const document = { ...structuredClone(TEMPLATE), documentStamp: { ...OPENED_STAMP } } as unknown as Document
  return { document, history: { done: [], undone: [] }, replaced: 0, delivered: 0 }
}

const holderOf = (state: State): DocumentHolder => ({
  read: (): HeldDocument => ({ document: state.document, history: state.history }),
  replace: (next): void => {
    state.replaced += 1
    state.document = next.document
    state.history = next.history
  },
})

const audienceOf = (state: State): AgentApiWiring['audience'] => ({
  deliver: (document, isScheduleDataUpdated): void => {
    state.delivered += 1
    notifyChangeWatchers(CHANGE_WATCHERS, { document, isScheduleDataUpdated })
  },
})

function wiringFor(state: State): AgentApiWiring {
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
    readAt: '2026-10-18T08:30:00Z',
    localReadAt: '2026-10-18T09:00:00',
  })
  return {
    changeWatchers: CHANGE_WATCHERS,
    source: { readSnapshot },
    holder: holderOf(state),
    audience: audienceOf(state),
    rasterizer: undefined,
    takeInDocument: undefined,
    shownTasks: undefined,
    readNewTaskGroupId: () => crypto.randomUUID(),
    appShell: undefined,
    writerName: 'cr-922 w4 agent',
    schemaVersion: String(TEMPLATE['grsJsonVersion']),
  }
}

const rename = (uid: number, name: string): DocumentCommand => ({ type: 'editTask', taskUid: uid, set: { name } }) as unknown as DocumentCommand
const nameOf = (state: State, uid: number): unknown =>
  ((state.document.scheduleData.tasks as unknown as readonly Loose[]).find((one) => one['uid'] === uid) ?? {})['name']

const THREE_RENAMES = [rename(FIRST_UID, 'first, renamed'), rename(SECOND_UID, 'second, renamed'), rename(THIRD_UID, 'third, renamed')]

beforeEach(() => {
  edit.throwAtCall = null
  edit.calls = 0
})

// Spec: NFR-017, IMPS-2113
describe('IMPS-2113: a batch write that stops on an exception while it applies its commands keeps the document, the stamp and the history', () => {
  it('premise: with no failure the same three commands all land, advance the stamp and add one undo step', () => {
    const state = startingState()
    const api = agentApiMembers(wiringFor(state))

    const written = api.applyCommands({ expectedStamp: api.readStamp(), commands: THREE_RENAMES })

    expect(written.isAccepted).toBe(true)
    expect([nameOf(state, FIRST_UID), nameOf(state, SECOND_UID), nameOf(state, THIRD_UID)]).toEqual(['first, renamed', 'second, renamed', 'third, renamed'])
    expect(state.document.documentStamp).not.toEqual(OPENED_STAMP)
    expect(stepCount(state.history)).toBe(1)
  })

  it('the second of three commands throws: the document is the very same value, the stamp is the opened stamp and the history has no step', () => {
    const state = startingState()
    const before = state.document
    const historyBefore = state.history
    const api = agentApiMembers(wiringFor(state))
    const stamp = structuredClone(api.readStamp())
    edit.throwAtCall = 2

    const written = api.applyCommands({ expectedStamp: stamp, commands: THREE_RENAMES })

    expect(edit.calls, 'premise: the failure came while the commands were being applied').toBe(2)
    expect(written.isAccepted).toBe(false)
    expect((written as unknown as { refusal: Loose }).refusal['reason']).toBe('internalFault')
    expect(state.document).toBe(before)
    expect(state.document.documentStamp).toEqual(OPENED_STAMP)
    expect(state.history).toBe(historyBefore)
    expect(stepCount(state.history)).toBe(0)
    expect(nameOf(state, FIRST_UID), 'the first command of the batch did not stay').not.toBe('first, renamed')
    expect(state.replaced).toBe(0)
    expect(state.delivered, 'no watcher hears of a write that did not land').toBe(0)
  })

  it('the refusal says internalFault, has the fields every refusal has, and does not call the request malformed', () => {
    const state = startingState()
    const api = agentApiMembers(wiringFor(state))
    const stale = api.applyCommands({ expectedStamp: { ...OPENED_STAMP, documentUpdatedAt: '2020-01-01T00:00:00Z' } as never, commands: THREE_RENAMES })
    const usual = (stale as unknown as { refusal: Loose }).refusal
    expect(usual['reason'], 'premise: an ordinary refusal to compare the fields with').toBe('staleStamp')
    edit.throwAtCall = 2

    const written = api.applyCommands({ expectedStamp: api.readStamp(), commands: THREE_RENAMES })

    expect(written.isAccepted).toBe(false)
    const refusal = (written as unknown as { refusal: Loose }).refusal
    expect(refusal['reason']).toBe('internalFault')
    expect(Object.keys(refusal).sort()).toEqual(Object.keys(usual).sort())
    expect(refusal['refusedBy']).toBe(usual['refusedBy'])
    expect(refusal['member']).toBe('applyCommands')
    expect(refusal['stamp']).toEqual(OPENED_STAMP)
    expect(String(refusal['message'])).toContain('made to fail while the commands are applied')
    expect(String(refusal['message']).toLowerCase()).not.toContain('shape')
    expect(String(refusal['message'])).toContain('GRS failed while GRS applied the commands. GRS applied none of the commands.')
    expect(String(refusal['message'])).not.toMatch(/\b(it|them)\b/)
  })

  it('the last command throws: the earlier two do not stay either', () => {
    const state = startingState()
    const before = state.document
    const api = agentApiMembers(wiringFor(state))
    edit.throwAtCall = 3

    const written = api.applyCommands({ expectedStamp: api.readStamp(), commands: THREE_RENAMES })

    expect(edit.calls).toBe(3)
    expect(written.isAccepted).toBe(false)
    expect(state.document).toBe(before)
    expect(stepCount(state.history)).toBe(0)
    expect(state.replaced).toBe(0)
  })

  it('an undo step an earlier write left stays as it was when a later batch stops', () => {
    const state = startingState()
    const api = agentApiMembers(wiringFor(state))
    expect(api.applyCommands({ expectedStamp: api.readStamp(), commands: [rename(FIRST_UID, 'kept')] }).isAccepted).toBe(true)
    const heldDocument = state.document
    const heldHistory = state.history
    const heldStamp = structuredClone(state.document.documentStamp)
    edit.calls = 0
    edit.throwAtCall = 2

    const written = api.applyCommands({ expectedStamp: api.readStamp(), commands: THREE_RENAMES })

    expect(written.isAccepted).toBe(false)
    expect(state.document).toBe(heldDocument)
    expect(state.document.documentStamp).toEqual(heldStamp)
    expect(state.history).toBe(heldHistory)
    expect(stepCount(state.history)).toBe(1)
    expect(nameOf(state, FIRST_UID)).toBe('kept')
  })

  it('the one path that replaces the held document is never reached: the holder keeps its value and the audience is told nothing', () => {
    const state = startingState()
    const holder = holderOf(state)
    const audience = audienceOf(state)
    const held = holder.read()
    edit.throwAtCall = 2

    expect(() =>
      applyDocumentChange(
        {
          expectedStamp: held.document.documentStamp,
          commands: THREE_RENAMES,
          moment: { isGestureInFlight: false, isEditingInPlace: false, isQuestionAsked: false, isDeliveringNotices: false },
          historyLimits: HISTORY_LIMITS,
          settingsLimits: SETTINGS_LIMITS,
          defaultTaskGroupName: DEFAULT_TASK_GROUP_NAME,
          newTaskGroupId: 'a-fresh-id',
          editedBy: 'cr-922 w4 agent',
          updatedAt: '2026-10-18T08:30:00Z',
        },
        holder,
        audience,
      ),
    ).toThrow(RangeError)

    expect(holder.read().document).toBe(held.document)
    expect(holder.read().history).toBe(held.history)
    expect(state.replaced).toBe(0)
    expect(state.delivered).toBe(0)
  })

  it('after the stop, the same stamp still writes: nothing the failed batch did moved the stamp', () => {
    const state = startingState()
    const api = agentApiMembers(wiringFor(state))
    const stamp = structuredClone(api.readStamp())
    edit.throwAtCall = 2
    expect(api.applyCommands({ expectedStamp: stamp, commands: THREE_RENAMES }).isAccepted).toBe(false)
    edit.throwAtCall = null

    const again = api.applyCommands({ expectedStamp: stamp, commands: THREE_RENAMES })

    expect(again.isAccepted).toBe(true)
    expect(nameOf(state, SECOND_UID)).toBe('second, renamed')
    expect(stepCount(state.history)).toBe(1)
  })
})
