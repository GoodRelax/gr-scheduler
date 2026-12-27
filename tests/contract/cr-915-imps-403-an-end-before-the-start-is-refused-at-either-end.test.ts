// File: cr-915-imps-403-an-end-before-the-start-is-refused-at-either-end.test: CR-915 (BGQA84 Q3): an edit that leaves an actual ending before it starts is refused at either end (IMPS-402, IMPS-403).

import { describe, expect, it } from 'vitest'

import type { Document } from '../../src/entity/document-model/document/document'
import type { Task } from '../../src/entity/document-model/schedule/schedule'
import {
  commandRefusalOf,
  editDocument,
  type DocumentCommand,
  type EditResult,
  type SettingsLimits,
} from '../../src/use-case/edit-document/edit-document'
import { documentOf, RULER_UID, TIMED_MILESTONE_UID, TIMED_UID } from './cr-756-stage'

const LIMITS: SettingsLimits = { zoomMin: 0.02, zoomMax: 240, taskGroupLanesWidthWithoutTaskGroupPanel: 1000 }

const DAY = '2026-04-07'

const at = (time: string): string => `${DAY}T${time}:00`

// Why: the calendar of the fixture works 08:00 to 17:00, so 17:30 and 18:00 lie outside the working time.
const withActual = (document: Document, uid: number, actual: Partial<Task>): Document => ({
  ...document,
  scheduleData: {
    ...document.scheduleData,
    tasks: (document.scheduleData.tasks ?? []).map((task) => (task.uid === uid ? { ...task, ...actual } : task)),
  },
})

const timed = (isTimeOfDayVisible: boolean, actual: Partial<Task>): Document =>
  withActual(documentOf({ isTimeOfDayVisible, pxPerDay: 400 }), TIMED_UID, actual)

const edited = (document: Document, command: DocumentCommand): EditResult =>
  editDocument(document, command, LIMITS, 'fixture default task group name')

const taskOf = (result: EditResult, uid: number = TIMED_UID): Task => {
  if (!result.ok) throw new Error(`refused: ${result.refusals.map((one) => one.what).join('; ')}`)
  const found = result.document.scheduleData.tasks?.find((one) => one.uid === uid)
  if (found === undefined) throw new Error(`task ${String(uid)} left the document`)
  return found
}

const refusedRules = (result: EditResult): readonly string[] => (result.ok ? [] : result.refusals.map((one) => one.rule))

const inProgress = (actualStart: string, stop: string): DocumentCommand =>
  ({ type: 'setTaskProgressStatus', taskUid: TIMED_UID, progressStatus: 'inProgress', actualStart, stop }) as DocumentCommand

const minutesBetween = (from: string, to: string): number => (Date.parse(`${to}Z`) - Date.parse(`${from}Z`)) / 60_000

describe('CR-915 IMPS-403: moving the start later until the end lies before it is refused', () => {
  // Spec: IMPS-403, RS-88, AV-4
  it('refuses actualStart 18:00 over a stop at 17:30, on the screen by IV-21 and through the Agent API as actualFinishBeforeActualStart', () => {
    const document = timed(true, { actualStart: at('17:00'), stop: at('17:30'), resumeValid: true })
    const result = edited(document, inProgress(at('18:00'), at('17:30')))
    expect(refusedRules(result), 'IMPS-403: refused by IV-21, which RS-88 tells').toEqual(['IV-21'])
    if (result.ok) return
    const [refusal] = result.refusals
    if (refusal === undefined) throw new Error('no refusal')
    expect(commandRefusalOf(refusal, 0, 'setTaskProgressStatus').reason, 'AV-4: actualFinishBeforeActualStart').toBe('actualFinishBeforeActualStart')
  })

  // Spec: IMPS-403
  it('refuses the same edit while the time of day is hidden', () => {
    const document = timed(false, { actualStart: at('17:00'), stop: at('17:30'), resumeValid: true })
    expect(refusedRules(edited(document, inProgress(at('18:00'), at('17:30'))))).toEqual(['IV-21'])
  })
})

describe('CR-915 IMPS-403: a task imported reversed still takes edits that do not narrow the gap', () => {
  const reversed = (): Document => timed(true, { actualStart: at('17:30'), stop: at('17:00'), resumeValid: true })

  // Spec: IMPS-403
  it('accepts a name change, which touches no actual end', () => {
    const task = taskOf(edited(reversed(), { type: 'editTask', taskUid: TIMED_UID, set: { name: 'renamed' } } as DocumentCommand))
    expect(task.name).toBe('renamed')
    expect(task.stop, 'the reversed actual stays as read').toBe(at('17:00'))
  })

  // Spec: IMPS-403, AG-3
  it('accepts a shift of the whole schedule by 60 minutes and keeps the gap of the reversed task', () => {
    const document = withActual(withActual(reversed(), TIMED_MILESTONE_UID, {}), RULER_UID, {
      actualStart: '2026-04-06T08:00:00', stop: '2026-04-06T12:00:00', resumeValid: true,
    })
    const result = edited(document, { type: 'shiftScheduleByMinutes', minutes: 60 } as DocumentCommand)
    const task = taskOf(result)
    const ruler = taskOf(result, RULER_UID)
    expect(task.actualStart).toBe(at('18:30'))
    expect(task.stop).toBe(at('18:00'))
    expect(minutesBetween(task.actualStart as string, task.stop as string), 'the gap before and after the shift').toBe(-30)
    expect(ruler.actualStart).toBe('2026-04-06T09:00:00')
  })

  // Spec: IMPS-403
  it('refuses a stop at 16:30, which widens the reversal, and accepts a stop at 17:15, which narrows it', () => {
    expect(refusedRules(edited(reversed(), inProgress(at('17:30'), at('16:30'))))).toEqual(['IV-21'])
    const narrowed = taskOf(edited(reversed(), inProgress(at('17:30'), at('17:15'))))
    expect(narrowed.stop, 'IMPS-402 lifts only the same instant, so 17:15 stays as typed').toBe(at('17:15'))
  })
})

describe('CR-915 IMPS-402 and IMPS-403: a zero working length outside the working time', () => {
  // Spec: IMPS-403
  it('refuses 18:00 start with a 17:00 end on the same day, though the working length is 0', () => {
    expect(refusedRules(edited(timed(true, {}), inProgress(at('18:00'), at('17:00'))))).toEqual(['IV-21'])
  })

  // Spec: IMPS-402, IMPS-401
  it('lifts an end on the very instant of the start to one minute later', () => {
    expect(taskOf(edited(timed(true, {}), inProgress(at('18:00'), at('18:00')))).stop).toBe(at('18:01'))
  })
})

describe('CR-915 IMPS-403 (13.3): a task with no actual before the edit has no gap to compare', () => {
  // Spec: IMPS-403, AV-4
  it('refuses the first actual 17:30 to 17:00 through setTaskProgressStatus, as actualFinishBeforeActualStart', () => {
    const result = edited(timed(true, {}), inProgress(at('17:30'), at('17:00')))
    expect(refusedRules(result)).toEqual(['IV-21'])
    if (result.ok) return
    const [refusal] = result.refusals
    if (refusal === undefined) throw new Error('no refusal')
    expect(commandRefusalOf(refusal, 0, 'setTaskProgressStatus').reason).toBe('actualFinishBeforeActualStart')
  })

  // Spec: IMPS-403
  it('refuses the same two values written as cells, the road a column edit takes', () => {
    const command = { type: 'editTask', taskUid: TIMED_UID, set: { actualStart: at('17:30'), stop: at('17:00'), resumeValid: true } } as DocumentCommand
    expect(refusedRules(edited(timed(true, {}), command))).toEqual(['IV-21'])
  })
})

describe('CR-915 IMPS-403 (13.3) and GO-7: the dummy finish released before the start while the time of day shows', () => {
  const releasedAt = (finish: string, snapMinutes: number): DocumentCommand =>
    ({ type: 'beginTaskActual', taskUid: TIMED_UID, grabbedPoint: 'barDummyFinish', releasedPlace: { start: finish, finish }, snapMinutes }) as DocumentCommand

  // Spec: IMPS-403, IMPS-401, GO-7
  it.each([
    ['the same day, before the plan start 10:30', '2026-04-06T09:00:00'],
    ['the day before the plan start', '2026-04-05T12:00:00'],
  ])('refuses a release on %s by IV-21 instead of lifting it to the floor', (_where, finish) => {
    expect(refusedRules(edited(timed(true, {}), releasedAt(finish, 60)))).toEqual(['IV-21'])
  })

  // Spec: IMPS-401
  it('still lifts a release after the start but inside the snap to the floor', () => {
    const task = taskOf(edited(timed(true, {}), releasedAt('2026-04-06T10:45:00', 60)))
    expect(task.actualStart).toBe('2026-04-06T10:30:00')
    expect(task.stop).toBe('2026-04-06T11:30:00')
  })
})
