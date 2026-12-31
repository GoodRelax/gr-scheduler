// File: dfc-2571-the-actual-floor-while-time-is-shown.test: DFC-2571: while the time of day is shown, an actual never ends before the floor of FR-011 (IMPS-401 to IMPS-403).

import { afterEach, describe, expect, it } from 'vitest'

import type { Document } from '../../src/entity/document-model/document/document'
import { instantOf, type Task } from '../../src/entity/document-model/schedule/schedule'
import type { Point } from '../../src/entity/layout-engine/schedule-geometry/schedule-geometry'
import { xOfInstant } from '../../src/entity/layout-engine/schedule-layout/time-axis'
import { editTask, type TaskCommand } from '../../src/use-case/edit-document/edit-task'
import { documentOf, TIMED_UID } from '../contract/cr-756-stage'
import { actualBox, restoreAnimationFrames, stage, taskIn, type Stage } from './cr-430-stage'
import { fixtureDocument, hitAt, HOUR_TIER, SOURCE, TIME_HIDDEN, type Scene } from './cr-850-stage'

afterEach(restoreAnimationFrames)

const ACTUAL_START = '2026-04-07T10:00:00'

type Written = { readonly ok: true; readonly task: Task } | { readonly ok: false; readonly rules: readonly string[] }

const written = (isTimeOfDayVisible: boolean, command: TaskCommand): Written => {
  const result = editTask(documentOf({ isTimeOfDayVisible, pxPerDay: 400 }), command, 'fixture default task group name')
  if (!result.ok) return { ok: false, rules: result.refusals.map((one) => one.rule) }
  const task = result.document.scheduleData.tasks?.find((one) => one.uid === TIMED_UID)
  if (task === undefined) throw new Error('the task left the document')
  return { ok: true, task }
}

const finishedAt = (actualFinish: string): TaskCommand => ({
  type: 'setTaskProgressStatus', taskUid: TIMED_UID, progressStatus: 'finished', actualStart: ACTUAL_START, actualFinish,
})

const stoppedAt = (stop: string): TaskCommand => ({
  type: 'setTaskProgressStatus', taskUid: TIMED_UID, progressStatus: 'inProgress', actualStart: ACTUAL_START, actualStop: stop,
})

const lastOf = (one: Written): string | null | undefined =>
  one.ok ? (one.task.actualFinish ?? one.task.actualStop) : null

// Spec: FR-011, T-378, SG-2
describe('DFC-2571: a typed actual is floored at the 1-minute step while the time of day is shown (IMPS-401, IMPS-1605)', () => {
  it('lifts a zero-length finished actual to one minute after actualStart', () => {
    expect(lastOf(written(true, finishedAt(ACTUAL_START)))).toBe('2026-04-07T10:01:00')
  })

  it('lifts a zero-length stop to one minute after actualStart', () => {
    expect(lastOf(written(true, stoppedAt(ACTUAL_START)))).toBe('2026-04-07T10:01:00')
  })

  it('keeps an actual of ten minutes as typed', () => {
    expect(lastOf(written(true, finishedAt('2026-04-07T10:10:00')))).toBe('2026-04-07T10:10:00')
  })

  it('refuses an end before actualStart on the same day by IV-21 (IMPS-403)', () => {
    expect(written(true, finishedAt('2026-04-07T09:00:00'))).toEqual({ ok: false, rules: ['IV-21'] })
    expect(written(true, stoppedAt('2026-04-07T09:00:00'))).toEqual({ ok: false, rules: ['IV-21'] })
  })

  it('refuses an end before actualStart on the same day while the time of day is hidden too (IV-21)', () => {
    expect(written(false, finishedAt('2026-04-07T09:00:00'))).toEqual({ ok: false, rules: ['IV-21'] })
  })

  it('keeps the day floor while the time of day is hidden: a same-instant end is not lifted', () => {
    expect(lastOf(written(false, finishedAt(ACTUAL_START)))).toBe(ACTUAL_START)
  })
})

// Why: HOUR_TIER snaps to 15 minutes (T-378 SG-2); 2026-10-14 is a Wednesday, a working day.
const RUNNING_START = '2026-10-14T09:00:00'
const RUNNING_STOP = '2026-10-14T11:00:00'

const runningDocument = (scene: Scene): Document => {
  const document = fixtureDocument(scene)
  const tasks = (document.scheduleData.tasks ?? []).map((one) =>
    one.uid === SOURCE ? { ...one, actualStart: RUNNING_START, actualStop: RUNNING_STOP } : one)
  return { ...document, scheduleData: { ...document.scheduleData, tasks } } as Document
}

const xOf = (built: Stage, text: string): number => {
  const values = built.loop.current()
  if (values === null) throw new Error('the loop has run no frame')
  return xOfInstant(values.layout, instantOf(text) as number)
}

const grabOf = (built: Stage, area: 'GA-3' | 'GA-4'): Point => {
  const box = actualBox(built.loop, SOURCE)
  const y = (box.y0 + box.y1) / 2
  const from = area === 'GA-4' ? box.x1 + 4 : box.x0 - 4
  const step = area === 'GA-4' ? -0.25 : 0.25
  for (let x = from; area === 'GA-4' ? x >= box.x0 : x <= box.x1; x += step) {
    if (hitAt(built.loop, { x, y })?.grab === area) return { x, y }
  }
  throw new Error(`premise: the actual bar answers ${area}`)
}

const dragActual = (scene: Scene, area: 'GA-3' | 'GA-4', to: string): Task => {
  const built = stage(runningDocument(scene))
  const at = grabOf(built, area)
  const toX = xOf(built, to)
  built.send({ kind: 'pointer', phase: 'down', button: 'left', x: at.x, y: at.y, modifiers: NO_KEYS, clickCount: 1 })
  built.send({ kind: 'pointer', phase: 'move', button: 'left', x: toX, y: at.y, modifiers: NO_KEYS, clickCount: 1 })
  built.send({ kind: 'pointer', phase: 'up', button: 'left', x: toX, y: at.y, modifiers: NO_KEYS, clickCount: 1 })
  return taskIn(built.loop, SOURCE)
}

const NO_KEYS = { isCtrlPressed: false, isShiftPressed: false, isAltPressed: false, isMetaPressed: false }

describe('DFC-2571: a dragged actual is floored at the snap unit in force (IMPS-401, GO-3, GO-5)', () => {
  it('lifts the actual end released on actualStart to one 15-minute snap after it (GO-3, SG-2)', () => {
    const task = dragActual(HOUR_TIER, 'GA-4', RUNNING_START)
    expect([task.actualStart, task.actualStop]).toEqual([RUNNING_START, '2026-10-14T09:15:00'])
  })

  it('keeps an actual end released one snap after actualStart where it was released (GO-3)', () => {
    const task = dragActual(HOUR_TIER, 'GA-4', '2026-10-14T09:30:00')
    expect([task.actualStart, task.actualStop]).toEqual([RUNNING_START, '2026-10-14T09:30:00'])
  })

  it('refuses the actual end released before actualStart on the same day and keeps the actual (IV-21)', () => {
    const task = dragActual(HOUR_TIER, 'GA-4', '2026-10-14T08:30:00')
    expect([task.actualStart, task.actualStop]).toEqual([RUNNING_START, RUNNING_STOP])
  })

  it('lifts the kept end when the actual start is released on it (GO-5, SG-2)', () => {
    const task = dragActual(HOUR_TIER, 'GA-3', RUNNING_STOP)
    expect([task.actualStart, task.actualStop]).toEqual([RUNNING_STOP, '2026-10-14T11:15:00'])
  })

  it('keeps the day floor while the time of day is hidden (SG-1)', () => {
    const task = dragActual(TIME_HIDDEN, 'GA-4', RUNNING_START)
    expect(task.actualStart).toBe(RUNNING_START)
    expect(task.actualStop?.slice(0, 10)).toBe('2026-10-14')
  })
})
