// File: cr-981-a-press-that-writes-many-task-groups-reads-each-task-once.contract.test: CR-981, WS-3, IV-14, IC-74, HF-10: a batch of many writes checks the rows it wrote, not every Task once per write.

import { beforeEach, describe, expect, it, vi } from 'vitest'

const read = { tasks: 0 }

vi.mock('../../src/entity/document-model/schedule/schedule', async (importOriginal) => {
  const real = await importOriginal<typeof import('../../src/entity/document-model/schedule/schedule')>()
  return {
    ...real,
    /** @purity non-pure */
    scheduleViolations: (...args: Parameters<typeof real.scheduleViolations>) => {
      read.tasks += args[0].tasks?.length ?? 0
      return real.scheduleViolations(...args)
    },
  }
})

import type { Document } from '../../src/entity/document-model/document/document'
import { planDocumentChange, type ChangePlan } from '../../src/use-case/apply-document-change/document-change-plan'
import type { DocumentCommand, SettingsLimits, WriteReadiness } from '../../src/use-case/apply-document-change/apply-document-change'
import { showModeWritesFor } from '../../src/use-case/edit-document/task-group-folding'
import { measuringDocument, measuringDocumentTimesTen } from '../fixtures/delay-diagnosis-documents'
import { asDocument, rowIdOf, taskRow } from '../unit/cr-646-stage'

const LIMITS: SettingsLimits = { zoomMin: 0.02, zoomMax: 64, taskGroupLanesWidthWithoutTaskGroupPanel: 982 }
const CALM: WriteReadiness = { isGestureInFlight: false, isEditingInPlace: false, isQuestionAsked: false, isDeliveringNotices: false }
const CENTURIES = 300 * 366 * 24 * 60
const UNREADABLE = '2026-12-20Tgarbage'

/** @purity pure */
function planned(held: Document, commands: readonly unknown[]): ChangePlan {
  return planDocumentChange({
    defaultTaskGroupName: 'Row',
    newTaskGroupId: '00000000-0000-4000-8000-0000000000f1',
    document: held,
    expectedStamp: held.documentStamp,
    commands: commands as readonly DocumentCommand[],
    moment: CALM,
    history: { done: [], undone: [] },
    historyLimits: { maxSteps: 50, maxTotalSizeBytes: 64 * 1024 * 1024 },
    settingsLimits: LIMITS,
    editedBy: 'tester',
    updatedAt: '2026-12-26T00:00:00Z',
  })
}

/** @purity pure */
function refusedPlaces(plan: ChangePlan): readonly string[] {
  if (plan.ok || plan.refusal.step !== 'WS-3') return []
  return plan.refusal.refusals.map((one) => `${one.commandIndex} ${one.rule} ${'at' in one ? one.at : ''}`)
}

const UIDS = [1, 2, 3]

/** @purity pure */
function threeTasks(deadlineOfSecond?: string): Document {
  const plan = { start: '2026-12-07T08:00:00', finish: '2026-12-18T17:00:00' }
  const document = asDocument({
    tasks: UIDS.map((uid) => taskRow(uid, { ...plan, ...(uid === 2 && deadlineOfSecond !== undefined ? { deadline: deadlineOfSecond } : {}) })),
  })
  return { ...document, scheduleData: { ...document.scheduleData, highestIssuedUid: 100 } } as Document
}

const renamed = (taskUid: number, name = 'renamed'): unknown => ({ type: 'editTask', taskUid, set: { name } })
const pastedOut = (taskUid: number): unknown => ({
  type: 'pasteTasks', sourceTaskUids: [taskUid], placement: { shiftElapsedMinutes: CENTURIES, taskGroupIdBySourceTaskUid: { [String(taskUid)]: rowIdOf(0) } },
})

beforeEach(() => {
  read.tasks = 0
})

// Spec: IC-74, HF-10, WS-3
// Why: the work is counted, not timed, so a busy machine cannot turn it red. One read of every Task is the check of the
// written document; a read per write froze the page for 19 s on 10,000 Tasks in 1,000 task groups (measured 2027-01-01).
describe('Scenario: opening every task group of a large document reads each Task at most once', () => {
  it.each([
    { name: '1,000 Tasks', document: measuringDocument() },
    { name: '10,000 Tasks', document: measuringDocumentTimesTen(measuringDocument()) },
  ])('Given $name with every task group collapsed, When all are opened in one batch, Then the check reads no Task twice', ({ document }) => {
    const large = document as unknown as Document
    const groups = large.scheduleData.taskGroups ?? []
    const collapsed: Document = {
      ...large,
      scheduleData: { ...large.scheduleData, taskGroups: groups.map((one) => ({ ...one, showMode: 'hiddenUntilZoomIn' as const })) },
    }
    const writes = showModeWritesFor(collapsed.scheduleData, { type: 'expandBelowPressed', pressedTarget: { type: 'root' } })
    expect(writes.length, 'the batch holds one write per task group').toBeGreaterThan(groups.length / 2)

    const plan = planned(collapsed, writes)

    expect(plan.ok).toBe(true)
    expect(read.tasks).toBeLessThanOrEqual(large.scheduleData.tasks?.length ?? 0)
  })

  it('Given 1,000 Tasks, When 50 Tasks are renamed in one batch, Then the check reads the 50 and then each Task once', () => {
    const large = measuringDocument() as unknown as Document
    const tasks = large.scheduleData.tasks ?? []
    expect(planned(large, tasks.slice(100, 150).map((one) => renamed(one.uid))).ok).toBe(true)
    expect(read.tasks).toBeLessThanOrEqual(tasks.length + 50)
  })
})

// Spec: WS-3, IV-14, JDG-2414, JDG-3261, AV-22
describe('Scenario: a batch is refused for the same rows as when every Task was read per write', () => {
  it('a new unreadable date in the middle of a batch is refused at its own command and its own place', () => {
    expect(refusedPlaces(planned(threeTasks(), [renamed(1), pastedOut(2), renamed(3)]))).toEqual([
      '1 IV-14 /scheduleData/tasks/3/start',
      '1 IV-14 /scheduleData/tasks/3/finish',
    ])
  })

  it('an unreadable date the document already held is not the write\'s when its own Task is written', () => {
    expect(refusedPlaces(planned(threeTasks(UNREADABLE), [renamed(2), renamed(1), renamed(2, 'again')]))).toEqual([])
  })

  it('a held unreadable date does not let a copy of it through', () => {
    const copied = { type: 'pasteTasks', sourceTaskUids: [2], placement: { shiftElapsedMinutes: CENTURIES, taskGroupIdBySourceTaskUid: { '2': rowIdOf(0) } } }
    const places = refusedPlaces(planned(threeTasks(UNREADABLE), [renamed(2), copied]))
    expect(places.length).toBeGreaterThan(0)
    expect(places.every((one) => one.startsWith('1 IV-14 /scheduleData/tasks/3/'))).toBe(true)
  })

  it('a Task pasted out of range and deleted again in the same batch is still refused where it landed', () => {
    const deletedAgain = { type: 'deleteTask', taskUid: 101 }
    expect(refusedPlaces(planned(threeTasks(), [pastedOut(2), deletedAgain])).filter((one) => one.startsWith('0 '))).toEqual([
      '0 IV-14 /scheduleData/tasks/3/start',
      '0 IV-14 /scheduleData/tasks/3/finish',
    ])
  })
})
