// File: cr-949-w7-cm-13-refuses-a-date-the-state-lacks.contract.test: CR-949 W7 -- setTaskProgressStatus refuses a date argument the asked state does not hold, and keeps the actuals (CM-13, T-019).

import { describe, expect, it } from 'vitest'

import type { Document } from '../../src/entity/document-model/document/document'
import { editDocument, type DocumentCommand, type SettingsLimits } from '../../src/use-case/edit-document/edit-document'
import { documentOf, TIMED_UID } from './cr-756-stage'

const LIMITS: SettingsLimits = { zoomMin: 0.02, zoomMax: 240, taskGroupLanesWidthWithoutTaskGroupPanel: 1000 }
const START = '2026-04-07T08:00:00'
const STOP = '2026-04-07T12:00:00'
const RESUME = '2026-04-09T08:00:00'
const FINISH = '2026-04-07T17:00:00'

/** @purity pure */
function finishedDocument(): Document {
  const document = documentOf({ isTimeOfDayVisible: true, pxPerDay: 400 })
  const tasks = (document.scheduleData.tasks ?? []).map((task) =>
    task.uid === TIMED_UID ? { ...task, actualStart: START, actualFinish: FINISH } : task)
  return { ...document, scheduleData: { ...document.scheduleData, tasks } }
}

// Spec: CM-13, T-019, IV-14
describe('CM-13 -- a date argument the asked state lacks refuses the whole command', () => {
  it.each([
    ['notStarted', { actualFinish: FINISH }],
    ['notStarted', { actualStart: START }],
    ['inProgress', { actualStart: START, actualStop: STOP, actualFinish: FINISH }],
    ['inProgress', { actualStart: START, actualStop: STOP, plannedResume: RESUME }],
    ['suspendedWithoutResumeDate', { actualStart: START, actualStop: STOP, plannedResume: RESUME }],
    ['suspendedWithResumeDate', { actualStart: START, actualStop: STOP, plannedResume: RESUME, actualFinish: FINISH }],
    ['finished', { actualStart: START, actualFinish: FINISH, actualStop: STOP }],
  ] as const)('%s with %j is refused by IV-14, and the finished actuals stay', (progressStatus, dates) => {
    const before = finishedDocument()
    const command = { type: 'setTaskProgressStatus', taskUid: TIMED_UID, progressStatus, ...dates } as DocumentCommand
    const result = editDocument(before, command, LIMITS, 'fixture default task group name')
    expect(result.ok).toBe(false)
    if (result.ok) return
    expect(result.refusals.map((one) => one.rule)).toContain('IV-14')
  })

  it('notStarted with no date clears the actuals', () => {
    const command = { type: 'setTaskProgressStatus', taskUid: TIMED_UID, progressStatus: 'notStarted' } as DocumentCommand
    const result = editDocument(finishedDocument(), command, LIMITS, 'fixture default task group name')
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.document.scheduleData.tasks?.find((one) => one.uid === TIMED_UID)).not.toHaveProperty('actualStart')
  })
})
