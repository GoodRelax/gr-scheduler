// File: cr-915-imps-404-a-grabbed-actual-never-shrinks-to-zero.test: CR-915: a grabbed actual end never shrinks the actual to zero working time (IMPS-404), and one released before the start is refused, not lifted (IMPS-401, IMPS-403).

import { describe, expect, it } from 'vitest'

import { actualEndCommand } from '../../src/adapter/input-command-translator/actual-end-grab'
import { snapMinutesOfView, type InputContext } from '../../src/adapter/input-command-translator/input-command-translator'
import type { Document } from '../../src/entity/document-model/document/document'
import { actualLengthOf, dayOf, workingCalendarOf, type CalendarDay, type Task } from '../../src/entity/document-model/schedule/schedule'
import { workingTimeCounterOf } from '../../src/entity/document-model/schedule/working-calendar'
import { editDocument, type DocumentCommand, type EditResult } from '../../src/use-case/edit-document/edit-document'
import { documentOf, TIMED_UID } from '../contract/cr-756-stage'

const LIMITS = { zoomMin: 0.02, zoomMax: 240, taskGroupLanesWidthWithoutTaskGroupPanel: 1000 }
const PX_PER_DAY = 400

const running = (isTimeOfDayVisible: boolean, actualStart: string, stop: string): Document => {
  const document = documentOf({ isTimeOfDayVisible, pxPerDay: PX_PER_DAY })
  const tasks = (document.scheduleData.tasks ?? []).map((task) =>
    task.uid === TIMED_UID ? { ...task, actualStart, actualStop: stop } : task)
  return { ...document, scheduleData: { ...document.scheduleData, tasks } }
}

const contextOf = (document: Document): InputContext => ({ document, layout: { pxPerDay: PX_PER_DAY } }) as unknown as InputContext

const taskIn = (document: Document): Task => {
  const found = document.scheduleData.tasks?.find((one) => one.uid === TIMED_UID)
  if (found === undefined) throw new Error('the task left the document')
  return found
}

const releasedEnd = (document: Document, at: string): { readonly command: DocumentCommand; readonly result: EditResult } => {
  const command = actualEndCommand(contextOf(document), TIMED_UID, taskIn(document), 'GA-4', { start: at, finish: at })
  if (command === null) throw new Error('premise: the release writes a command')
  return { command, result: editDocument(document, command, LIMITS, 'fixture default task group name') }
}

// Why: the length IMPS-412 counts, the same count the IMPS-402 floor reads.
const workingMinutesOf = (document: Document): number | null =>
  workingTimeCounterOf(workingCalendarOf(document.scheduleData)).actualLengthMinutes(taskIn(document))

const workingDaysOf = (document: Document): number => {
  const task = taskIn(document)
  const start = dayOf(task.actualStart as string)
  const last = dayOf((task.actualFinish ?? task.actualStop) as string)
  if (start === null || last === null) throw new Error('premise: both ends are days')
  return actualLengthOf(workingCalendarOf(document.scheduleData), start as CalendarDay, last as CalendarDay)
}

describe('CR-915 IMPS-404: the actual end released on the start keeps a length above zero', () => {
  // Spec: IMPS-404, IMPS-401, GO-3
  it('with the time of day shown, the end lands one snap after the start and the actual still holds working time', () => {
    const document = running(true, '2026-04-07T10:00:00', '2026-04-07T12:00:00')
    const snap = snapMinutesOfView(contextOf(document))
    expect(snap, 'premise: a snap under one day').toBeLessThan(24 * 60)
    const { result } = releasedEnd(document, '2026-04-07T10:00:00')
    if (!result.ok) throw new Error(`refused: ${result.refusals.map((one) => one.rule).join(', ')}`)
    expect(workingMinutesOf(result.document), 'IMPS-404: never 0 working minutes').toBeGreaterThan(0)
    expect(workingMinutesOf(result.document)).toBe(snap)
  })

  // Spec: IMPS-404, IMPS-400
  it.each([
    ['a working day', '2026-04-07T00:00:00', '2026-04-09T00:00:00'],
    ['a rest day', '2026-04-11T00:00:00', '2026-04-14T00:00:00'],
  ])('with the time of day hidden, the end released on a start on %s keeps at least one working day', (_kind, start, stop) => {
    const document = running(false, start, stop)
    const { result } = releasedEnd(document, start)
    if (!result.ok) throw new Error(`refused: ${result.refusals.map((one) => one.rule).join(', ')}`)
    expect(workingDaysOf(result.document), 'IMPS-404: never 0 working days').toBeGreaterThanOrEqual(1)
  })
})

describe('CR-915 IMPS-401 and IMPS-403: an end released before the start outside the working time is not lifted', () => {
  // Spec: IMPS-401, IMPS-403
  // Why: the fixture works 08:00 to 17:00, so 17:15 to 17:30 holds no working minute and only the order tells the two apart.
  it('keeps 17:15 under a 17:30 start as released, and the edit is refused by IV-21', () => {
    const document = running(true, '2026-04-07T17:30:00', '2026-04-08T10:00:00')
    const { command, result } = releasedEnd(document, '2026-04-07T17:15:00')
    expect((command as { readonly actualStop?: string }).actualStop, 'not lifted to the floor').toBe('2026-04-07T17:15:00')
    expect(result.ok ? [] : result.refusals.map((one) => one.rule)).toEqual(['IV-21'])
  })
})
