// File: cr-943-slope-commands-and-opening.contract.test: CR-943 spec-only cases: applyCommands and document opening refuse a slope longer than start to finish at the same count (SCN-199, SCN-193).

import { describe, expect, it } from 'vitest'

import { agentApiMembers, type AgentApiWiring } from '../../src/adapter/agent-api-endpoint/agent-api-members'
import type { AgentSnapshot } from '../../src/adapter/agent-api-endpoint/snapshot-source'
import { DEFAULT_TASK_GROUP_NAME } from '../../src/adapter/screen-renderer/screen-renderer'
import type { Document } from '../../src/entity/document-model/document/document'
import { NOT_STORED_LIMITS, type EditHistory } from '../../src/entity/document-model/edit-history/edit-history'
import { emptySelection } from '../../src/entity/document-model/selection/selection'
import type { ChangeStep, DocumentCommand } from '../../src/use-case/apply-document-change/apply-document-change'
import { emptyChangeWatchers } from '../../src/use-case/notify-change-watchers/notify-change-watchers'
import { asDocument, taskOf, taskRow } from '../unit/cr-646-stage'
import { betaOpenRefusals } from '../unit/grs-json-converter/beta-opens'
import { grsJsonFileOf } from '../fixtures/grs-json-file-document'

const PROTOTYPE = 1
const APPROVAL = 2

const scheduled = (start: string, finish: string, grs: Record<string, unknown> = {}): Document =>
  asDocument({ tasks: [taskRow(PROTOTYPE, { start, finish, grs })] })

function apiOver(first: Document) {
  let held = { document: first, history: { done: [], undone: [] } as EditHistory<ChangeStep> }
  const wiring = {
    changeWatchers: emptyChangeWatchers(),
    source: {
      readSnapshot: (): AgentSnapshot => ({
        defaultTaskGroupName: DEFAULT_TASK_GROUP_NAME,
        document: held.document,
        documentAsWritten: held.document,
        selection: emptySelection(),
        frame: null,
        exportScene: null,
        isGestureInFlight: false,
        isEditingInPlace: false,
        isQuestionAsked: false,
        isDeliveringNotices: false,
        historyLimits: { maxSteps: NOT_STORED_LIMITS['S-94'], maxTotalSizeBytes: NOT_STORED_LIMITS['S-95'] * 1024 * 1024 },
        settingsLimits: { zoomMin: 0.02, zoomMax: 64, taskGroupLanesWidthWithoutTaskGroupPanel: 982 },
        readAt: '2026-12-28T08:30:00Z',
        localReadAt: '2026-12-28T09:00:00',
      }),
    },
    holder: { read: () => held, replace: (next: typeof held) => void (held = next) },
    audience: { deliver: () => undefined },
    readNewTaskGroupId: () => crypto.randomUUID(),
    writerName: 'cr-943 agent',
    schemaVersion: first.grsJsonVersion,
  } as unknown as AgentApiWiring
  const api = agentApiMembers(wiring)
  return {
    write: (taskUid: number, grs: Record<string, number>) =>
      api.applyCommands({ expectedStamp: api.readStamp(), commands: [{ type: 'editTask', taskUid, set: { grs } } as unknown as DocumentCommand] }),
    slopes: (uid: number) => {
      const found = taskOf(held.document, uid).grs
      return [found.startSlopeElapsedMinutes, found.finishSlopeElapsedMinutes]
    },
  }
}

// Spec: IV-12, FD-6, CM-105
describe('SCN-199 -- applyCommands editTask at the limit of the span', () => {
  it('SCN-199: 2000 and 1420 (3420) land, 2001 is slopeLongerThanTask, a milestone takes 0 and refuses 1', () => {
    const api = apiOver(
      asDocument({
        tasks: [
          taskRow(PROTOTYPE, { start: '2026-12-07T08:00:00', finish: '2026-12-09T17:00:00' }),
          taskRow(APPROVAL, { start: '2026-12-07T08:00:00', finish: '2026-12-07T08:00:00', milestone: true }),
        ],
      }),
    )
    expect(api.write(PROTOTYPE, { startSlopeElapsedMinutes: 2000, finishSlopeElapsedMinutes: 1420 }).isAccepted).toBe(true)
    expect(api.slopes(PROTOTYPE)).toEqual([2000, 1420])
    const over = api.write(PROTOTYPE, { startSlopeElapsedMinutes: 2001 })
    expect(over.isAccepted).toBe(false)
    expect(JSON.stringify(over)).toContain('slopeLongerThanTask')
    expect(api.slopes(PROTOTYPE)).toEqual([2000, 1420])
    expect(api.write(APPROVAL, { startSlopeElapsedMinutes: 0 }).isAccepted).toBe(true)
    expect(api.slopes(APPROVAL)[0]).toBe(0)
    const onMilestone = api.write(APPROVAL, { startSlopeElapsedMinutes: 1 })
    expect(onMilestone.isAccepted).toBe(false)
    expect(JSON.stringify(onMilestone)).toContain('slopeLongerThanTask')
  })
})

// Spec: IV-12, FD-6, FD-7, FR-023
describe('SCN-193 -- an opened document meets the same count', () => {
  it.each([
    ['08:00 to two days later 17:00', '2026-12-07T08:00:00', '2026-12-09T17:00:00', 3420],
    ['08:00 to 17:00 of one day', '2026-12-07T08:00:00', '2026-12-07T17:00:00', 540],
    ['three whole days', '2026-12-07T00:00:00', '2026-12-10T00:00:00', 4320],
  ])('SCN-193: %s opens at exactly %s..%s = %i minutes and is refused one minute past', (_name, start, finish, span) => {
    const at = (startSlope: number, finishSlope: number) =>
      betaOpenRefusals(grsJsonFileOf(scheduled(start, finish, { startSlopeElapsedMinutes: startSlope, finishSlopeElapsedMinutes: finishSlope })))
    expect(at(span - 100, 100)).toEqual([])
    expect(at(span - 100, 101).join('\n')).toContain('IV-12')
  })
})
