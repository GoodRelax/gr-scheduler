// File: cr-756-go-6-go-7-pv-1-the-dummy-actual-with-time-shown.test: CR-756 spec-only cases: an actual begun from the dummy with time of day shown starts on the instant and runs S-585.

import { afterEach, describe, expect, it } from 'vitest'

import type { Document } from '../../src/entity/document-model/document/document'
import type { Task } from '../../src/entity/document-model/schedule/schedule'
import { editTask, type TaskCommand } from '../../src/use-case/edit-document/edit-task'
import { drawnTask, pointer, restoreAnimationFrames, taskIn, type Stage } from '../unit/cr-430-stage'
import { specTable } from './spec-table'
import {
  MINUTES_PER_DAY,
  REQUIREMENTS,
  S_585_MINUTES,
  TIMED_MILESTONE_UID,
  TIMED_UID,
  documentOf,
  inkOf,
  minuteOf,
  stageOf,
  xOfInstant,
} from './cr-756-stage'

afterEach(restoreAnimationFrames)

const FR_043_THE_TIMED_VALUES =
  '時刻を表示しているとき（`FR-158`）の値は 表 T-245 の `GO-6`・`GO-7` の時刻の段が持つ。'
const FR_043_THE_OTHER_END =
  'ダミーの終了点を掴んだとき、`GRS` は、開始点を予定の開始日（時刻を表示しているときは予定の開始の瞬間 —— 表 T-240 の `DM-1`）で確定させること（値は 表 T-245 の `GO-6` / `GO-7`）。'
// Spec: GO-6, IMPS-401
const GO_6_S_585_WORKING_MINUTES =
  '時刻を表示する間、`GRS` は、`actualStart` から表 T-206 の `S-585` の稼働時間を進めた瞬間と `FR-011` の床のうち、遅い方を `actualStop` とすること。'
const GO_6_THE_FLOOR =
  '`GRS` は、時刻を表示している間も、床の日（`IMPS-400`）を当てること —— 寄せの単位が日のときの日の床は、床の日が持つ。'
// Spec: GO-7
const GO_7_THE_PLAN_START_INSTANT =
  '作成者がダミーの終了を離したとき、`GRS` は、表 T-240 の `DM-1` の位置を `actualStart` に、離した位置を `actualStop` に一度に置くこと（進行中、`PA-2`、`FR-011`）。' +
  '時刻を表示しない間、`GRS` は、予定開始日の既定の開始時刻を `actualStart` とすること。' +
  '時刻を表示する間、`GRS` は、予定の開始の瞬間を `actualStart` とすること。'
// Spec: GO-8, GO-4
const GO_8_THE_SAME_DAY =
  '作成者がマイルストーンのダミーを離したとき、`GRS` は、`GO-4` と同じ日時の置き方でマイルストーンを完了（`PA-5`）にすること。'
// Spec: GO-9
const GO_9_RIGHT_OF_THE_DUMMY =
  '作成者が未着手のバーのダミーの右のマークを予定の開始以後に離したとき、`GRS` は、`GO-7` に従って実績を置くこと。'
const GO_9_LEFT_OF_THE_PLAN_START =
  '作成者が未着手のバーのダミーの右のマークを予定の開始より前に離したとき、`GRS` は、`DM-1` の位置から `GO-6` の長さの実績を置くこと（`DM-2`）。'
// Spec: PV-1
const PV_1_NOT_ROUNDED =
  '`ScreenState` に実績がなく `GRS` が時刻を表示する間、`GRS` は `actualStart` に `start` の瞬間を置くこと（`FR-054`）。'
const PV_1_THE_STOP =
  '`ScreenState` に実績がなく `GRS` が時刻を表示する間、`GRS` は `actualStop` に表 T-245 の `GO-6` が定める瞬間を置くこと（`S-585` と `FR-011` の床）。'
const FR_103_THE_NEAREST_DAY_EDGE =
  '時刻を表示している間（`FR-158`）、寄せの単位が日のとき、`GRS` は、稼働日の列で離した予定の終了（`IMPS-2361`）とマイルストーン（`IMPS-1603`）のほかの端について、寄せた日を、離した位置に最も近い日の境（`00:00`）を `FR-054` の側で読んだ日とすること —— 開始の側は境で始まる日、終了の側は境で終わる日である。'
// Spec: IMPS-421
const FR_011_THE_EARLIEST_INSTANT =
  '`GRS` が `IMPS-420` で正の稼働時間を進めた先に同じ稼働時間に当たる瞬間が複数あるとき、`GRS` は最も早い瞬間を `actualStop` とすること。'

const cellOf = (table: string, id: string, heading: string): string =>
  specTable(table).rows.find((one) => one.id === id)?.by[heading] ?? ''

const HOUR = 60
const HALF_HOUR = 30
const DAY_UNIT = MINUTES_PER_DAY
const HOUR_TIER = 400
const DAY_TIER = 100

const written = (task: Task): { readonly actualStart: string | null; readonly last: string | null } => ({
  actualStart: minuteOf(task.actualStart),
  last: minuteOf(task.actualFinish ?? task.actualStop),
})

const taskAfter = (document: Document, command: TaskCommand, uid: number): Task => {
  const result = editTask(document, command, 'fixture default task group name')
  if (!result.ok) throw new Error(`the command was refused: ${JSON.stringify(result.refusals)}`)
  const found = result.document.scheduleData.tasks?.find((one) => one.uid === uid)
  if (found === undefined) throw new Error(`Task ${String(uid)} left the document`)
  return found
}

const begun = (
  isTimeOfDayVisible: boolean,
  grabbed: 'barDummyStart' | 'barDummyFinish' | 'milestoneDummy',
  released: string,
  snapMinutes: number,
  uid: number = TIMED_UID,
): Task =>
  taskAfter(
    documentOf({ isTimeOfDayVisible, pxPerDay: HOUR_TIER }),
    { type: 'beginTaskActual', taskUid: uid, grabbedPoint: grabbed, releasedPlace: { start: released, finish: released }, snapMinutes },
    uid,
  )

const pressed = (isTimeOfDayVisible: boolean, snapMinutes: number | undefined, uid: number = TIMED_UID): Task =>
  taskAfter(
    documentOf({ isTimeOfDayVisible, pxPerDay: HOUR_TIER }),
    snapMinutes === undefined
      ? { type: 'switchTaskToNextProgressStatus', taskUid: uid }
      : { type: 'switchTaskToNextProgressStatus', taskUid: uid, snapMinutes },
    uid,
  )

describe('CR-756 -- the manuscript still says what these cases press', () => {
  it.each([
    FR_043_THE_TIMED_VALUES,
    FR_043_THE_OTHER_END,
    GO_6_S_585_WORKING_MINUTES,
    GO_6_THE_FLOOR,
    GO_7_THE_PLAN_START_INSTANT,
    GO_8_THE_SAME_DAY,
    '作成者が実績のマイルストーンを離したとき、`GRS` は、離した位置の同じ日時を `actualStart` と `actualFinish` に置くこと（`PA-5`、`S-130`）。',
    GO_9_RIGHT_OF_THE_DUMMY,
    GO_9_LEFT_OF_THE_PLAN_START,
    PV_1_NOT_ROUNDED,
    PV_1_THE_STOP,
    FR_103_THE_NEAREST_DAY_EDGE,
    FR_011_THE_EARLIEST_INSTANT,
  ])('still says it, word for word: %s', (clause) => {
    expect(REQUIREMENTS).toContain(clause)
  })

  it('the rows the clauses stand in are GO-6, GO-7, GO-9 of table T-245 and PV-1 of table T-021a', () => {
    expect(cellOf('T-245', 'GO-6', '置く値')).toContain(GO_6_S_585_WORKING_MINUTES)
    expect(cellOf('T-245', 'GO-7', '置く値')).toContain(GO_7_THE_PLAN_START_INSTANT)
    expect(cellOf('T-245', 'GO-9', '置く値')).toContain(GO_9_LEFT_OF_THE_PLAN_START)
    expect(cellOf('T-021a', 'PV-1', '置く値')).toContain(PV_1_NOT_ROUNDED)
    expect(S_585_MINUTES).toBe(HOUR)
  })
})

describe(`T-245 GO-6 (beginTaskActual, GA-5): ${GO_6_S_585_WORKING_MINUTES}`, () => {
  it.each([
    { snap: HOUR, released: '2026-04-07T10:00:00', start: '2026-04-07T10:00', last: '2026-04-07T11:00', why: 'one working hour' },
    { snap: HALF_HOUR, released: '2026-04-07T10:00:00', start: '2026-04-07T10:00', last: '2026-04-07T11:00', why: 'S-585, not the 30-minute snap unit' },
    { snap: HOUR, released: '2026-04-07T11:30:00', start: '2026-04-07T11:30', last: '2026-04-07T13:30', why: 'working minutes skip 12:00-13:00' },
    { snap: HOUR, released: '2026-04-07T16:30:00', start: '2026-04-07T16:30', last: '2026-04-08T08:30', why: 'working minutes skip the night' },
    { snap: HOUR, released: '2026-04-07T11:00:00', start: '2026-04-07T11:00', last: '2026-04-07T12:00', why: FR_011_THE_EARLIEST_INSTANT },
  ])('snap $snap min, released $released: $start to $last ($why)', ({ snap, released, start, last }) => {
    const task = begun(true, 'barDummyStart', released, snap)
    expect(written(task), GO_6_S_585_WORKING_MINUTES).toEqual({ actualStart: start, last })
    expect(task.isSuspended, '⭐ 片端だけが決まった状態を作らないこと（MUST）').toBeUndefined()
  })

  // Spec: IMPS-401
  it(`time shown on the day unit (SG-1): ${GO_6_THE_FLOOR}`, () => {
    const task = begun(true, 'barDummyStart', '2026-04-07T08:00:00', DAY_UNIT)
    expect(written(task), GO_6_THE_FLOOR).toEqual({ actualStart: '2026-04-07T08:00', last: '2026-04-07T17:00' })
  })

  it('time hidden: the day unit and the floor day, as before CR-756 (JDG-2059)', () => {
    const task = begun(false, 'barDummyStart', '2026-04-07T08:00:00', DAY_UNIT)
    expect(written(task), FR_043_THE_TIMED_VALUES).toEqual({ actualStart: '2026-04-07T08:00', last: '2026-04-07T17:00' })
  })
})

describe(`T-245 GO-7 (beginTaskActual, GA-6): ${GO_7_THE_PLAN_START_INSTANT}`, () => {
  it(`time shown, released at 15:00: ${FR_043_THE_OTHER_END}`, () => {
    const task = begun(true, 'barDummyFinish', '2026-04-06T15:00:00', HOUR)
    // Spec: GO-7, PA-2
    expect(minuteOf(task.actualStart), FR_043_THE_OTHER_END).toBe('2026-04-06T10:30')
    expect(minuteOf(task.actualStop), GO_7_THE_PLAN_START_INSTANT).toBe('2026-04-06T15:00')
    expect(task).not.toHaveProperty('actualFinish')
  })

  it('time hidden: the plan start day at its default start time (JDG-2059)', () => {
    // Why: hidden, the release writes the finish-side text of the day (releasedText, textOfFinishSide); 00:00:00 would close 04-07.
    const task = begun(false, 'barDummyFinish', '2026-04-08T17:00:00', DAY_UNIT)
    // Spec: GO-7, PA-2
    expect(minuteOf(task.actualStart), GO_7_THE_PLAN_START_INSTANT).toBe('2026-04-06T08:00')
    expect(minuteOf(task.actualStop), GO_7_THE_PLAN_START_INSTANT).toBe('2026-04-08T17:00')
    expect(task).not.toHaveProperty('actualFinish')
  })
})

describe(`T-245 GO-8 (beginTaskActual, GA-17): ${GO_8_THE_SAME_DAY}`, () => {
  it('time shown: a milestone actual starts and ends on the released instant (S-130 is 0)', () => {
    const task = begun(true, 'milestoneDummy', '2026-04-07T15:00:00', HOUR, TIMED_MILESTONE_UID)
    // Spec: GO-8, PA-5
    expect(minuteOf(task.actualStart), GO_8_THE_SAME_DAY).toBe('2026-04-07T15:00')
    expect(minuteOf(task.actualFinish), GO_8_THE_SAME_DAY).toBe('2026-04-07T15:00')
    expect(task).not.toHaveProperty('actualStop')
  })
})

describe(`T-021a PV-1 (switchTaskToNextProgressStatus): ${PV_1_NOT_ROUNDED}`, () => {
  it.each([
    { snap: HOUR, last: '2026-04-06T11:30' },
    { snap: HALF_HOUR, last: '2026-04-06T11:30' },
  ])(`snap $snap min: actualStart is the 10:30 start, ${PV_1_THE_STOP}`, ({ snap, last }) => {
    const task = pressed(true, snap)
    expect(written(task), PV_1_THE_STOP).toEqual({ actualStart: '2026-04-06T10:30', last })
    expect(task.isSuspended).toBeUndefined()
  })

  it('no snap unit given (the day unit): the start instant still, and the floor day', () => {
    const task = pressed(true, undefined)
    expect(written(task), PV_1_NOT_ROUNDED).toEqual({ actualStart: '2026-04-06T10:30', last: '2026-04-06T17:00' })
  })

  it('a milestone: actualStart is the 15:00 start and the last day is actualStart (S-130)', () => {
    const task = pressed(true, HOUR, TIMED_MILESTONE_UID)
    expect(written(task), PV_1_NOT_ROUNDED).toEqual({ actualStart: '2026-04-06T15:00', last: '2026-04-06T15:00' })
  })
})

const dragFrom = (one: Stage, from: { readonly x: number; readonly y: number }, toX: number): void => {
  one.send(pointer('down', from.x, from.y))
  one.send(pointer('move', (from.x + toX) / 2, from.y))
  one.send(pointer('move', toX, from.y))
  one.send(pointer('up', toX, from.y))
}

// Spec: FR-104, GA-5, GA-6
const halfOf = (one: Stage, uid: number, side: 'left' | 'right'): { readonly x: number; readonly y: number } => {
  const ink = inkOf(one, uid)
  const quarter = ink.width / 4
  return { x: side === 'left' ? ink.x + quarter : ink.x + ink.width - quarter, y: ink.y + ink.height / 2 }
}

const markerOf = (one: Stage, uid: number): { readonly x: number; readonly y: number } => {
  const marker = drawnTask(one.loop, uid).marker
  if (marker === null) throw new Error('premise: the progress marker is drawn (S-63)')
  return marker.center
}

const FIVE_PAST = 5

const pastBy = (one: Stage, iso: string): number =>
  xOfInstant(one, iso) + (FIVE_PAST / MINUTES_PER_DAY) * (xOfInstant(one, '2026-04-07T00:00:00') - xOfInstant(one, '2026-04-06T00:00:00'))

describe('the screen: a dummy released or pressed with time of day shown (DFC-2572)', () => {
  it(`hour tier, GA-5 released at 10:05 on 04-07: ${FR_043_THE_TIMED_VALUES}`, () => {
    const one = stageOf({ isTimeOfDayVisible: true, pxPerDay: HOUR_TIER })
    dragFrom(one, halfOf(one, TIMED_UID, 'left'), pastBy(one, '2026-04-07T10:00:00'))
    expect(written(taskIn(one.loop, TIMED_UID)), GO_6_S_585_WORKING_MINUTES).toEqual({
      actualStart: '2026-04-07T10:00',
      last: '2026-04-07T11:00',
    })
  })

  it(`hour tier, GA-6 released at 15:05 on 04-06: ${FR_043_THE_OTHER_END}`, () => {
    const one = stageOf({ isTimeOfDayVisible: true, pxPerDay: HOUR_TIER })
    dragFrom(one, halfOf(one, TIMED_UID, 'right'), pastBy(one, '2026-04-06T15:00:00'))
    // Spec: GO-7, PA-2
    const task = taskIn(one.loop, TIMED_UID)
    expect(minuteOf(task.actualStart), GO_7_THE_PLAN_START_INSTANT).toBe('2026-04-06T10:30')
    expect(minuteOf(task.actualStop), GO_7_THE_PLAN_START_INSTANT).toBe('2026-04-06T15:00')
    expect(task).not.toHaveProperty('actualFinish')
  })

  // Spec: IMPS-1602
  it(`day tier with time shown, GA-5 released at 03:00 on 04-07: ${FR_103_THE_NEAREST_DAY_EDGE}`, () => {
    const one = stageOf({ isTimeOfDayVisible: true, pxPerDay: DAY_TIER })
    dragFrom(one, halfOf(one, TIMED_UID, 'left'), xOfInstant(one, '2026-04-07T03:00:00'))
    expect(written(taskIn(one.loop, TIMED_UID)), GO_6_THE_FLOOR).toEqual({
      actualStart: '2026-04-07T08:00',
      last: '2026-04-07T17:00',
    })
  })

  it(`hour tier, the milestone dummy GA-17 released at 15:05 on 04-07: ${GO_8_THE_SAME_DAY}`, () => {
    const one = stageOf({ isTimeOfDayVisible: true, pxPerDay: HOUR_TIER })
    const ink = inkOf(one, TIMED_MILESTONE_UID)
    dragFrom(one, { x: ink.x + ink.width / 2, y: ink.y + ink.height / 2 }, pastBy(one, '2026-04-07T15:00:00'))
    // Spec: GO-8, PA-5
    const task = taskIn(one.loop, TIMED_MILESTONE_UID)
    expect(minuteOf(task.actualStart), GO_8_THE_SAME_DAY).toBe('2026-04-07T15:00')
    expect(minuteOf(task.actualFinish), GO_8_THE_SAME_DAY).toBe('2026-04-07T15:00')
    expect(task).not.toHaveProperty('actualStop')
  })

  it(`hour tier, the progress marker pressed: ${PV_1_NOT_ROUNDED}`, () => {
    const one = stageOf({ isTimeOfDayVisible: true, pxPerDay: HOUR_TIER })
    const at = markerOf(one, TIMED_UID)
    one.send(pointer('down', at.x, at.y))
    one.send(pointer('up', at.x, at.y))
    expect(written(taskIn(one.loop, TIMED_UID)), PV_1_THE_STOP).toEqual({
      actualStart: '2026-04-06T10:30',
      last: '2026-04-06T11:30',
    })
  })

  it(`hour tier, the progress marker pulled to 14:05 on 04-07: ${GO_9_RIGHT_OF_THE_DUMMY}`, () => {
    const one = stageOf({ isTimeOfDayVisible: true, pxPerDay: HOUR_TIER })
    dragFrom(one, markerOf(one, TIMED_UID), pastBy(one, '2026-04-07T14:00:00'))
    expect(written(taskIn(one.loop, TIMED_UID)), GO_9_RIGHT_OF_THE_DUMMY).toEqual({
      actualStart: '2026-04-06T10:30',
      last: '2026-04-07T14:00',
    })
  })

  it(`hour tier, the progress marker pulled to 09:05 on 04-06: ${GO_9_LEFT_OF_THE_PLAN_START}`, () => {
    const one = stageOf({ isTimeOfDayVisible: true, pxPerDay: HOUR_TIER })
    dragFrom(one, markerOf(one, TIMED_UID), pastBy(one, '2026-04-06T09:00:00'))
    expect(written(taskIn(one.loop, TIMED_UID)), GO_9_LEFT_OF_THE_PLAN_START).toEqual({
      actualStart: '2026-04-06T10:30',
      last: '2026-04-06T11:30',
    })
  })
})
