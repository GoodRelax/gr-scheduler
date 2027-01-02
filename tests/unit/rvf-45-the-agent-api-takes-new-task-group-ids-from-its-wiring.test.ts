// File: rvf-45-the-agent-api-takes-new-task-group-ids-from-its-wiring.test: RVF-45 (BGQA87 question 2): the Agent API takes the id of a task group it makes from its wiring, and the Adapter reads no random value or clock itself (LR-5).

import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import { agentApiMembers, type AgentApiWiring } from '../../src/adapter/agent-api-endpoint/agent-api-members'
import type { AgentSnapshot } from '../../src/adapter/agent-api-endpoint/snapshot-source'
import { DEFAULT_TASK_GROUP_NAME } from '../../src/adapter/screen-renderer/screen-renderer'
import type { Document } from '../../src/entity/document-model/document/document'
import { NOT_STORED_LIMITS, type EditHistory } from '../../src/entity/document-model/edit-history/edit-history'
import { emptySelection } from '../../src/entity/document-model/selection/selection'
import type { ChangeStep, SettingsLimits } from '../../src/use-case/apply-document-change/apply-document-change'
import { emptyChangeWatchers, notifyChangeWatchers } from '../../src/use-case/notify-change-watchers/notify-change-watchers'

type Loose = Record<string, unknown>

const TEMPLATE = JSON.parse(
  readFileSync(join(process.cwd(), 'src', 'framework', 'single-html-shell', 'startup-template.json'), 'utf8'),
) as Loose & { readonly scheduleData: Loose }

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
const AI = 'rvf-45 agent'
const ONLY_TASK_GROUP = 'rvf-45-only-task-group'
const MADE_BY_THE_AI = 'rvf-45-made-by-the-ai'

interface State {
  document: Document
  history: EditHistory<ChangeStep>
}

// Why: a stand-in for the shell's random read; it hands out the ids in order and counts the reads.
function idsInOrder(ids: readonly string[]): { readonly read: () => string; readonly count: () => number } {
  let reads = 0
  return {
    read: () => {
      const id = ids[reads] ?? `rvf-45-spare-${reads}`
      reads += 1
      return id
    },
    count: () => reads,
  }
}

function wiringFor(state: State, readNewTaskGroupId: () => string): AgentApiWiring {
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
    readNewTaskGroupId,
    appShell: undefined,
    writerName: AI,
    schemaVersion: String(TEMPLATE['grsJsonVersion']),
  }
}

// Why: no task and no assignment, so a task group can go without touching anything else.
function stateWithTaskGroups(taskGroups: readonly Loose[]): State {
  const document = {
    ...structuredClone(TEMPLATE),
    documentStamp: { ...OPENED_STAMP },
    scheduleData: { ...structuredClone(TEMPLATE.scheduleData), tasks: [], assignments: [], taskGroups },
  } as unknown as Document
  return { document, history: { done: [], undone: [] } }
}

const taskGroupIdsOf = (state: State): readonly string[] => (state.document.scheduleData.taskGroups ?? []).map((one) => one.id)

// Spec: LR-5, CM-27, BK-2
describe('RVF-45 applyCommands -- deleting the last task group makes the new one under the id the wiring hands', () => {
  it('Given a document with one task group, when the AI deletes the task group, then the one task group left has the id readNewTaskGroupId answered', () => {
    const state = stateWithTaskGroups([{ id: ONLY_TASK_GROUP, name: 'Only', siblingIndex: 0 }])
    const ids = idsInOrder(['rvf-45-fresh-1'])
    const api = agentApiMembers(wiringFor(state, ids.read))

    const outcome = api.applyCommands({
      expectedStamp: api.readStamp(),
      commands: [{ type: 'deleteTaskGroup', taskGroupId: ONLY_TASK_GROUP }] as never,
    })

    expect(outcome.isAccepted, 'the write was accepted').toBe(true)
    expect(taskGroupIdsOf(state)).toEqual(['rvf-45-fresh-1'])
    expect(state.document.scheduleData.taskGroups?.[0]?.name, 'the made task group takes the default name').toBe(DEFAULT_TASK_GROUP_NAME)
    expect(ids.count(), 'one write reads one id').toBe(1)
  })
})

// Spec: LR-5, RD-1, BK-2
describe('RVF-45 undoEdit -- a step back to a document with no task group makes the one task group under the id the wiring hands', () => {
  it('Given the AI made the only task group, when the AI undoes the step without the shell history steps, then the task group made has the next id readNewTaskGroupId answered', () => {
    const state = stateWithTaskGroups([])
    const ids = idsInOrder(['rvf-45-unused-by-the-write', 'rvf-45-fresh-2'])
    const api = agentApiMembers(wiringFor(state, ids.read))
    const made = api.applyCommands({
      expectedStamp: api.readStamp(),
      commands: [{ type: 'createTaskGroup', id: MADE_BY_THE_AI, name: 'Made', siblingIndex: 0 }] as never,
    })
    expect(made.isAccepted, 'premise: the AI write was accepted').toBe(true)
    expect(taskGroupIdsOf(state), 'premise: the AI made the only task group').toEqual([MADE_BY_THE_AI])

    const undone = api.undoEdit(api.readStamp())

    expect(undone.isAccepted, 'the undo was accepted').toBe(true)
    expect(taskGroupIdsOf(state)).toEqual(['rvf-45-fresh-2'])
    expect(ids.count(), 'the write and the step each read one id').toBe(2)
  })
})

const INNER_LAYERS = ['adapter', 'use-case', 'entity'] as const
// Why: what LR-5 leaves to the Framework; a `new Date(...)` with values is arithmetic, not a read of the clock.
const OUTSIDE_READS = /randomUUID|getRandomValues|Math\.random|Date\.now|new Date\(\)|performance\.now/

function sourceFilesUnder(directory: string): readonly string[] {
  return readdirSync(directory, { withFileTypes: true, recursive: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith('.ts'))
    .map((entry) => join(entry.parentPath, entry.name))
}

// Spec: LR-5
describe('RVF-45 the inner layers read no random value and no clock', () => {
  it.each(INNER_LAYERS)('no source file under src/%s reads a random value or the clock', (layer) => {
    const files = sourceFilesUnder(join(process.cwd(), 'src', layer))
    expect(files.length, `premise: src/${layer} has source files`).toBeGreaterThan(0)
    const reads = files.flatMap((file) =>
      readFileSync(file, 'utf8')
        .split('\n')
        .flatMap((line, at) => (OUTSIDE_READS.test(line) && !line.trimStart().startsWith('//') ? [`${file}:${at + 1}: ${line.trim()}`] : [])),
    )
    expect(reads).toEqual([])
  })
})
