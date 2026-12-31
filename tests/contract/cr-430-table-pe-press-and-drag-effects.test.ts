// File: cr-430-table-pe-press-and-drag-effects.test: CR-430, CR-441: table T-270 (ten rows, PE-0..PE-13) -- what a press and a drag do, and what FR-107 keeps still.

import { readRepoFile } from '../spec-files'
import { join } from 'node:path'

import { afterEach, describe, expect, it } from 'vitest'

import type { InputModifiers } from '../../src/adapter/input-command-translator/input-command-translator'
import type { Task } from '../../src/entity/document-model/schedule/schedule'
import type { Point } from '../../src/entity/layout-engine/schedule-geometry/schedule-geometry'
import { specTable } from './spec-table'
import { unbroken } from './spec-table'
import { pointAnswering, scanGrabAreas, type GrabScan } from '../unit/cr-430-bench'
import {
  ARROW_UID,
  BAR_UID,
  DONE_UID,
  SLOPED_UID,
  FRESH_ARROW_UID,
  FRESH_MILESTONE_UID,
  FRESH_UID,
  MILESTONE_UID,
  PAUSED_UID,
  WIDE_UID,
  april,
  benchDocument,
  dayPart,
  dragTo,
  drawnTask,
  frameOf,
  pointer,
  pressAndRelease,
  restoreAnimationFrames,
  stage,
  taskIn,
  xOfDay,
  type Stage,
} from '../unit/cr-430-stage'

const REQUIREMENTS = unbroken(readRepoFile(join(process.cwd(), 'docs', 'spec', '01-04-requirements.md'), 'utf8'))

const FR_107_ONLY_THESE =
  '`GRS` は、`Task Group Lanes` の上の直接操作では、利用者が実績（ダミーを含む）を掴んで意図して動かしたとき、または進捗ステータスマークを押す・引くとき（表 T-270 の `PE-8` と `PE-10` と「押下の巡り」の段）にだけ、実績の日付を変えること。'
const FR_107_NOT_ON_THE_SIDE = '（表 T-270 の `PE-8` と `PE-10` と「押下の巡り」の段）にだけ、実績の日付を変えること。'
const T_270_EVERY_ROAD = '`GRS` は、どの操作が何を変えるかを表 T-270 に従わせること。'
const T_270_NO_OTHER_ROAD = '`GRS` は、表 T-270 に無い直接操作で実績の日付を変えないこと。'
const T_270_PAUSED_MARKER =
  '⚠️ `PE-10` —— 作成者は、中断中のタスクの実績最終日を、実績の終了の端（`PE-3`）を引いて変更する。'
const T_270_SELECTS =
  'タスクに属する行（`PE-1` ／ `PE-3` ／ `PE-6` ／ `PE-7` ／ `PE-8` ／ `PE-10` ／ `PE-11`）を押して離したとき、`GRS` は押したタスクを選ぶこと。'
const FR_105_NO_TEXT_SELECTION =
  '`GRS` は、`Schedule Canvas`（`Time Ruler` の帯を含む）の上の押下と引く操作で、字の選択を始めないこと。'
const FR_105_MODIFIED_TOO =
  '`GRS` は、修飾キーを付けた割当の無い引く操作でも、字の選択を始めないこと —— 表 T-023 の `MK-12` の「ブラウザーの既定動作に委ねる」に、`IMPS-1623` の 1 つの例外を置く。'
const T_270_PE_0_EVERYWHERE = '⚠️ `Schedule Canvas` の上で字の選択を始めない規則（`IMPS-1622`）は、押下でも引く操作でも同じである —— 表 T-270 の `PE-0` が全数を持つ。'
const FR_105_RIGHT_BUTTON_LEFT_ALONE =
  '`GRS` は、' +
  '右ボタンの押下を止めないこと。'

const T_270 = specTable('T-270')
const GRABBED = '掴んだもの'
const ON_RELEASE = '押して離す（動かさない）'
const SIDEWAYS = '横に引く'
const DOWNWARDS = '縦に引く（タスクグループを移る）'

const cellOf = (row: string, heading: string): string => {
  const found = T_270.rows.find((one) => one.id === row)
  if (found === undefined) throw new Error(`table T-270 has no row ${row}`)
  const cell = found.by[heading]
  if (cell === undefined) throw new Error(`table T-270 has no column ${heading}`)
  return cell
}

afterEach(restoreAnimationFrames)

// Spec: S-63
const built = (): Stage => stage(benchDocument({ scheduleCanvasElements: { isProgressStatusMarkVisible: true } }))

const scanOf = (one: Stage, uid: number): GrabScan => {
  const frame = frameOf(one.loop)
  return scanGrabAreas(frame.geometry, uid, frame.taskGroupLanes)
}

const at = (one: Stage, uid: number, grabArea: string): Point => pointAnswering(scanOf(one, uid), grabArea)

const datesOf = (one: Stage, uid: number): Readonly<Record<string, string | null>> => {
  const task: Task = taskIn(one.loop, uid)
  return {
    start: dayPart(task.start),
    finish: dayPart(task.finish),
    actualStart: dayPart(task.actualStart),
    actualStop: dayPart(task.actualStop),
    actualFinish: dayPart(task.actualFinish),
    plannedResume: dayPart(task.plannedResume),
  }
}

const lastActualDayOf = (one: Stage, uid: number): string | null => {
  const task: Task = taskIn(one.loop, uid)
  return dayPart(task.actualFinish ?? task.actualStop)
}

const rowIdOf = (one: Stage, uid: number): string | null => {
  const found = (one.loop.document().scheduleData.tasks ?? []).find((task) => task.uid === uid)
  return found === undefined ? null : found.grs.taskGroupId
}

describe('CR-430 -- the manuscript these cases are driven by', () => {
  it.each([
    FR_107_ONLY_THESE,
    FR_107_NOT_ON_THE_SIDE,
    T_270_EVERY_ROAD,
    T_270_NO_OTHER_ROAD,
    T_270_PAUSED_MARKER,
    T_270_SELECTS,
    FR_105_NO_TEXT_SELECTION,
    FR_105_MODIFIED_TOO,
    T_270_PE_0_EVERYWHERE,
    FR_105_RIGHT_BUTTON_LEFT_ALONE,
  ])('still says it, word for word: %s', (clause) => {
    expect(REQUIREMENTS).toContain(clause)
  })

  it('table T-270 holds the ten rows PE-0, PE-1, PE-3, PE-6, PE-7, PE-8, PE-10 to PE-13 and nothing else', () => {
    expect(T_270.rows.map((one) => one.id)).toEqual([
      'PE-0',
      'PE-1',
      'PE-3',
      'PE-6',
      'PE-7',
      'PE-8',
      'PE-10',
      'PE-11',
      'PE-12',
      'PE-13',
    ])
  })
})

describe('control -- a quotation this file leans on can go red', () => {
  it('one character off the FR-107 statement is not in the manuscript', () => {
    expect(REQUIREMENTS).not.toContain(FR_107_ONLY_THESE.replace('にだけ、実績の日付を変えること', 'にだけ、実績の日付を変えぬこと'))
  })
})

describe('PE-0 -- 日程表のどこでも, a press and a drag start no text selection', () => {
  const MODIFIER_TURNS: readonly InputModifiers[] = [
    { isCtrlPressed: false, isShiftPressed: false, isAltPressed: false, isMetaPressed: false },
    { isCtrlPressed: true, isShiftPressed: false, isAltPressed: false, isMetaPressed: false },
    { isCtrlPressed: false, isShiftPressed: true, isAltPressed: false, isMetaPressed: false },
    { isCtrlPressed: false, isShiftPressed: false, isAltPressed: true, isMetaPressed: false },
    { isCtrlPressed: true, isShiftPressed: true, isAltPressed: false, isMetaPressed: false },
    { isCtrlPressed: true, isShiftPressed: false, isAltPressed: true, isMetaPressed: false },
    { isCtrlPressed: false, isShiftPressed: true, isAltPressed: true, isMetaPressed: false },
    { isCtrlPressed: true, isShiftPressed: true, isAltPressed: true, isMetaPressed: false },
  ]

  const places = (one: Stage): readonly { readonly what: string; readonly at: Point }[] => {
    const frame = frameOf(one.loop)
    const mid = (box: { x0: number; x1: number; y0: number; y1: number }): Point => ({
      x: (box.x0 + box.x1) / 2,
      y: (box.y0 + box.y1) / 2,
    })
    return [
      { what: 'Task Group Lanes', at: mid(frame.taskGroupLanes) },
      { what: 'Time Ruler', at: mid(frame.ruler) },
    ]
  }

  it.each(MODIFIER_TURNS)(`PE-0: a press is stopped with %j: ${FR_105_NO_TEXT_SELECTION}`, (modifiers) => {
    const one = built()
    for (const place of places(one)) {
      const press = pointer('down', place.at.x, place.at.y, modifiers)
      expect(one.loop.isBrowserDefaultStopped(press), `${place.what}: ${FR_105_NO_TEXT_SELECTION}`).toBe(true)
    }
  })

  it.each(MODIFIER_TURNS)(`PE-0: a drag is stopped with %j: ${FR_105_MODIFIED_TOO}`, (modifiers) => {
    const one = built()
    for (const place of places(one)) {
      const press = pointer('down', place.at.x, place.at.y, modifiers)
      one.loop.isBrowserDefaultStopped(press)
      one.send(press)
      const move = pointer('move', place.at.x + 40, place.at.y, modifiers)
      expect(one.loop.isBrowserDefaultStopped(move), `${place.what}: ${FR_105_MODIFIED_TOO}`).toBe(true)
      one.send(pointer('up', place.at.x + 40, place.at.y, modifiers))
    }
  })

  it(`PE-0: table T-270 names the whole canvas, word for word: ${cellOf('PE-0', GRABBED)}`, () => {
    const grabbed = cellOf('PE-0', GRABBED)
    expect(grabbed).toContain('Schedule Canvas')
    expect(grabbed).toContain('Time Ruler')
    expect(cellOf('PE-0', ON_RELEASE), grabbed).toBe('字の選択を始めない')
    expect(cellOf('PE-0', SIDEWAYS), grabbed).toBe('字の選択を始めない')
    expect(cellOf('PE-0', DOWNWARDS), grabbed).toBe('字の選択を始めない')
  })

  it.each(MODIFIER_TURNS)(`PE-0: a right-button press is left alone with %j: ${FR_105_RIGHT_BUTTON_LEFT_ALONE}`, (modifiers) => {
    const one = built()
    for (const place of places(one)) {
      const press = pointer('down', place.at.x, place.at.y, modifiers, 'right')
      expect(
        one.loop.isBrowserDefaultStopped(press),
        `${place.what}: ${FR_105_RIGHT_BUTTON_LEFT_ALONE}`,
      ).toBe(false)
    }
  })
})

describe('PE-1 -- 予定の本体', () => {
  // Spec: IMPS-1646, IMPS-1678, IMPS-425, IMPS-426
  it(`PE-1 sideways: ${cellOf('PE-1', SIDEWAYS)}`, () => {
    const one = built()
    const before = datesOf(one, BAR_UID)
    const from = at(one, BAR_UID, 'GA-9')
    dragTo(one, from, xOfDay(one.loop, april(20)))
    const after = datesOf(one, BAR_UID)
    expect(after['start'], 'the plan moved').not.toBe(before['start'])
    expect(after['actualStart'], cellOf('PE-1', SIDEWAYS)).toBe(before['actualStart'])
    expect(after['actualStop'], cellOf('PE-1', SIDEWAYS)).toBe(before['actualStop'])
  })

  // Spec: IMPS-427, IMPS-428
  it(`PE-1 downwards: ${cellOf('PE-1', DOWNWARDS)}`, () => {
    const one = built()
    const before = datesOf(one, BAR_UID)
    const beforeTaskGroup = rowIdOf(one, BAR_UID)
    const from = at(one, BAR_UID, 'GA-9')
    const band = frameOf(one.loop).taskGroupLanes
    dragTo(one, from, from.x, from.y + (band.y1 - band.y0) / 8)
    expect(rowIdOf(one, BAR_UID), 'the Task moved to another task group').not.toBe(beforeTaskGroup)
    expect(datesOf(one, BAR_UID), cellOf('PE-1', DOWNWARDS)).toEqual(before)
  })
})

describe(`PE-3 -- ${cellOf('PE-3', GRABBED)}`, () => {
  it(`PE-3 sideways on the plan end: ${cellOf('PE-3', SIDEWAYS)}`, () => {
    const one = built()
    const before = datesOf(one, BAR_UID)
    dragTo(one, at(one, BAR_UID, 'GA-2'), xOfDay(one.loop, april(20)))
    const after = datesOf(one, BAR_UID)
    expect(after['finish'], cellOf('PE-3', SIDEWAYS)).toBe('2026-04-20')
    expect(after['start'], cellOf('PE-3', SIDEWAYS)).toBe(before['start'])
    expect(after['actualStart'], FR_107_NOT_ON_THE_SIDE).toBe(before['actualStart'])
    expect(after['actualStop'], FR_107_NOT_ON_THE_SIDE).toBe(before['actualStop'])
  })

  it(`PE-3 sideways on the actual end: ${cellOf('PE-3', SIDEWAYS)}`, () => {
    const one = built()
    const before = datesOf(one, BAR_UID)
    dragTo(one, at(one, BAR_UID, 'GA-4'), xOfDay(one.loop, april(16)))
    const after = datesOf(one, BAR_UID)
    expect(lastActualDayOf(one, BAR_UID), cellOf('PE-3', SIDEWAYS)).toBe('2026-04-16')
    expect(after['actualStart'], cellOf('PE-3', SIDEWAYS)).toBe(before['actualStart'])
    expect(after['start'], FR_107_NOT_ON_THE_SIDE).toBe(before['start'])
    expect(after['finish'], FR_107_NOT_ON_THE_SIDE).toBe(before['finish'])
  })

  it('PE-3 holds the plan end, the actual end and the dummy end of === and --->', () => {
    const grabbed = cellOf('PE-3', GRABBED)
    for (const word of ['予定の端', '実績の端', 'ダミーの端', '`===`', '`--->`']) expect(grabbed).toContain(word)
  })

  const DUMMY_SHAPES: readonly { readonly what: string; readonly uid: number; readonly ends: readonly string[] }[] = [
    { what: '===', uid: FRESH_UID, ends: ['GA-6', 'GA-5'] },
    { what: '--->', uid: FRESH_ARROW_UID, ends: ['GA-22', 'GA-21'] },
  ]

  it.each(DUMMY_SHAPES)(`PE-3 sideways on the dummy end of $what: ${cellOf('PE-3', SIDEWAYS)}`, ({ what, uid, ends }) => {
    const one = built()
    expect(datesOf(one, uid)['actualStart'], `${what}: premise: the Task has no actual`).toBeNull()
    const scan = scanOf(one, uid)
    const end = ends.find((row) => scan.points.has(row)) ?? ends[0]!
    dragTo(one, pointAnswering(scan, end), xOfDay(one.loop, april(15)))
    expect(datesOf(one, uid)['actualStart'], `${what}: ${cellOf('PE-3', SIDEWAYS)}`).not.toBeNull()
    expect(lastActualDayOf(one, uid), `${what}: ${cellOf('PE-3', SIDEWAYS)}`).not.toBeNull()
  })
})

describe(`PE-7 -- ${cellOf('PE-7', GRABBED)}`, () => {
  it(`PE-7 sideways on the dummy: ${cellOf('PE-7', SIDEWAYS)}`, () => {
    expect(cellOf('PE-7', GRABBED)).toContain('ダミーを含む')
    const one = built()
    expect(datesOf(one, FRESH_MILESTONE_UID)['actualStart'], 'premise: no actual yet').toBeNull()
    dragTo(one, at(one, FRESH_MILESTONE_UID, 'GA-17'), xOfDay(one.loop, april(16)))
    const after = datesOf(one, FRESH_MILESTONE_UID)
    expect(after['actualStart'], cellOf('PE-7', SIDEWAYS)).toBe('2026-04-16')
    expect(lastActualDayOf(one, FRESH_MILESTONE_UID), cellOf('PE-7', SIDEWAYS)).toBe('2026-04-16')
  })

  it(`PE-7 sideways on the actual: ${cellOf('PE-7', SIDEWAYS)}`, () => {
    const one = built()
    const before = datesOf(one, MILESTONE_UID)
    dragTo(one, at(one, MILESTONE_UID, 'GA-16'), xOfDay(one.loop, april(21)))
    const after = datesOf(one, MILESTONE_UID)
    expect(after['actualStart'], cellOf('PE-7', SIDEWAYS)).toBe('2026-04-21')
    expect(after['start'], FR_107_NOT_ON_THE_SIDE).toBe(before['start'])
    expect(after['finish'], FR_107_NOT_ON_THE_SIDE).toBe(before['finish'])
  })
})

describe('PE-6 -- ◆ の予定', () => {
  // Why: the released day is not asserted: no row says whether a milestone plan
  // Why: reads the released position or the dragged amount (reported as a gap).
  it(`PE-6 sideways: ${cellOf('PE-6', SIDEWAYS)}`, () => {
    const one = built()
    const before = datesOf(one, MILESTONE_UID)
    dragTo(one, at(one, MILESTONE_UID, 'GA-15'), xOfDay(one.loop, april(10)))
    const after = datesOf(one, MILESTONE_UID)
    expect(after['start'], cellOf('PE-6', SIDEWAYS)).not.toBe(before['start'])
    expect(after['finish'], cellOf('PE-6', SIDEWAYS)).toBe(after['start'])
    expect(after['actualStart'], FR_107_NOT_ON_THE_SIDE).toBe(before['actualStart'])
    expect(after['actualStop'], FR_107_NOT_ON_THE_SIDE).toBe(before['actualStop'])
  })

  it(`PE-6 downwards: ${cellOf('PE-6', DOWNWARDS)}`, () => {
    const one = built()
    const before = datesOf(one, MILESTONE_UID)
    const beforeTaskGroup = rowIdOf(one, MILESTONE_UID)
    const from = at(one, MILESTONE_UID, 'GA-15')
    const band = frameOf(one.loop).taskGroupLanes
    dragTo(one, from, from.x, from.y + (band.y1 - band.y0) / 8)
    expect(rowIdOf(one, MILESTONE_UID), 'the milestone moved to another task group').not.toBe(beforeTaskGroup)
    expect(datesOf(one, MILESTONE_UID), cellOf('PE-6', DOWNWARDS)).toEqual(before)
  })
})

describe(`PE-8 -- ${cellOf('PE-8', GRABBED)}`, () => {
  it(`PE-8 sideways right of an actual: ${cellOf('PE-8', SIDEWAYS)}`, () => {
    const one = built()
    const drawn = drawnTask(one.loop, BAR_UID)
    expect(drawn.marker, 'premise: a marker is drawn on the bar Task').not.toBeNull()
    const before = datesOf(one, BAR_UID)
    dragTo(one, at(one, BAR_UID, 'GA-18'), xOfDay(one.loop, april(17)))
    expect(lastActualDayOf(one, BAR_UID), cellOf('PE-8', SIDEWAYS)).toBe('2026-04-17')
    expect(datesOf(one, BAR_UID)['actualStart'], cellOf('PE-8', SIDEWAYS)).toBe(before['actualStart'])
  })

  it(`PE-8 sideways right of a dummy: ${cellOf('PE-8', SIDEWAYS)}`, () => {
    expect(cellOf('PE-8', GRABBED)).toContain('実績はダミーを含む')
    const one = built()
    expect(datesOf(one, FRESH_UID)['actualStart'], 'premise: the Task has not started').toBeNull()
    dragTo(one, at(one, FRESH_UID, 'GA-18'), xOfDay(one.loop, april(15)))
    const after = datesOf(one, FRESH_UID)
    expect(after['actualStart'], cellOf('PE-8', SIDEWAYS)).toBe(dayPart(april(6)))
    expect(lastActualDayOf(one, FRESH_UID), cellOf('PE-8', SIDEWAYS)).toBe('2026-04-15')
  })
})

describe('PE-10 -- 進捗ステータスマーク（それ以外）', () => {
  const ELSEWHERE: readonly { readonly what: string; readonly uid: number }[] = [
    { what: '実績の中', uid: WIDE_UID },
    { what: '--->', uid: ARROW_UID },
    { what: '◆', uid: MILESTONE_UID },
    { what: '中断のあいだ', uid: PAUSED_UID },
  ]

  it.each(ELSEWHERE)(`PE-10 on $what: ${cellOf('PE-10', SIDEWAYS)}`, ({ what, uid }) => {
    const one = built()
    const before = datesOf(one, uid)
    dragTo(one, at(one, uid, 'GA-18'), xOfDay(one.loop, april(22)))
    expect(datesOf(one, uid), `${what}: ${cellOf('PE-10', SIDEWAYS)}`).toEqual(before)
  })

  // Spec: PE-10, PE-3
  it(`PE-10 during a pause moves nothing: ${T_270_PAUSED_MARKER}`, () => {
    expect(cellOf('PE-10', GRABBED)).toBe('進捗ステータスマーク（それ以外 —— 実績の中・`--->`・◆・中断のあいだ）')
    expect(cellOf('PE-10', SIDEWAYS)).toBe('何もしない')
    const one = built()
    const before = datesOf(one, PAUSED_UID)
    const from = at(one, PAUSED_UID, 'GA-18')
    const to = xOfDay(one.loop, april(6))
    // Why: a day far to the left -- the marker of this Task stands within a pixel of april(11), and
    // Why: a travel under the threshold is a press, which the ring of table T-021a answers instead.
    expect(Math.abs(from.x - to), 'premise: the drag is longer than a press').toBeGreaterThan(8)
    dragTo(one, from, to)
    expect(datesOf(one, PAUSED_UID), T_270_PAUSED_MARKER).toEqual(before)
  })
})

describe('PE-11 -- スロープハンドル', () => {
  it(`PE-11 sideways: ${cellOf('PE-11', SIDEWAYS)}`, () => {
    const one = built()
    const body = at(one, SLOPED_UID, 'GA-9')
    pressAndRelease(one, body)
    const drawn = drawnTask(one.loop, SLOPED_UID)
    expect(drawn.slopeHandles.length, 'premise: FR-075 gives the selected Task its points').toBeGreaterThan(0)
    const before = taskIn(one.loop, SLOPED_UID)
    const handle = at(one, SLOPED_UID, 'GA-7')
    dragTo(one, handle, handle.x + frameOf(one.loop).pxPerDay * 3)
    const after = taskIn(one.loop, SLOPED_UID)
    expect(
      [after.grs.startSlopeElapsedMinutes, after.grs.finishSlopeElapsedMinutes],
      cellOf('PE-11', SIDEWAYS),
    ).not.toEqual([before.grs.startSlopeElapsedMinutes, before.grs.finishSlopeElapsedMinutes])
  })
})

describe('PE-12 -- 依存線', () => {
  it(`PE-12 sideways: ${cellOf('PE-12', SIDEWAYS)}`, () => {
    const one = built()
    const line = frameOf(one.loop).geometry.dependencies[0]
    expect(line, 'premise: the bench draws one dependency').toBeDefined()
    const points = line!.points
    const middle = points[Math.floor(points.length / 2)]!
    const before = JSON.stringify(one.loop.document().scheduleData.tasks)
    dragTo(one, middle, middle.x + 60)
    expect(JSON.stringify(one.loop.document().scheduleData.tasks), cellOf('PE-12', SIDEWAYS)).toBe(before)
  })
})

describe('PE-13 -- 再開マーク', () => {
  it(`PE-13 on release: ${cellOf('PE-13', ON_RELEASE)}`, () => {
    const one = built()
    const before = JSON.stringify(one.loop.document().scheduleData)
    pressAndRelease(one, at(one, PAUSED_UID, 'GA-20'))
    expect(JSON.stringify(one.loop.document().scheduleData), cellOf('PE-13', ON_RELEASE)).toBe(before)
  })

  // Spec: IMPS-457
  it(`PE-13 sideways: ${cellOf('PE-13', SIDEWAYS)}`, () => {
    const one = built()
    dragTo(one, at(one, PAUSED_UID, 'GA-20'), xOfDay(one.loop, april(22)))
    const after = taskIn(one.loop, PAUSED_UID)
    expect(dayPart(after.plannedResume), cellOf('PE-13', SIDEWAYS)).toBe('2026-04-22')
    expect(after.isSuspended, cellOf('PE-13', SIDEWAYS)).toBe(true)
  })
})

describe('T-270 closing -- a Task row is selected by a press that does not move', () => {
  it.each([BAR_UID, FRESH_UID, SLOPED_UID])(`${T_270_SELECTS}: Task %s`, (uid) => {
    const one = built()
    pressAndRelease(one, at(one, uid, 'GA-9'))
    expect(drawnTask(one.loop, uid).slopeHandles.length, T_270_SELECTS).toBeGreaterThan(0)
  })

  // Spec: IMPS-1647
  it(`${T_270_SELECTS} -- and the one before it is replaced`, () => {
    const one = built()
    pressAndRelease(one, at(one, SLOPED_UID, 'GA-9'))
    pressAndRelease(one, at(one, BAR_UID, 'GA-9'))
    expect(drawnTask(one.loop, SLOPED_UID).slopeHandles.length, T_270_SELECTS).toBe(0)
  })
})

describe('T-270 closing -- a completed Task keeps its actual when the plan is dragged', () => {
  // Spec: IMPS-1658
  it(`${T_270_NO_OTHER_ROAD}`, () => {
    const one = built()
    const before = datesOf(one, DONE_UID)
    dragTo(one, at(one, DONE_UID, 'GA-9'), xOfDay(one.loop, april(12)))
    const after = datesOf(one, DONE_UID)
    expect(after['actualStart'], T_270_NO_OTHER_ROAD).toBe(before['actualStart'])
    expect(after['actualFinish'], T_270_NO_OTHER_ROAD).toBe(before['actualFinish'])
  })
})

describe('control -- the bench can tell one released day from another', () => {
  it('two different releases of PE-3 on the plan end put two different finishes', () => {
    const one = built()
    dragTo(one, at(one, BAR_UID, 'GA-2'), xOfDay(one.loop, april(20)))
    const first = datesOf(one, BAR_UID)['finish']
    const two = built()
    dragTo(two, at(two, BAR_UID, 'GA-2'), xOfDay(two.loop, april(22)))
    expect(datesOf(two, BAR_UID)['finish']).not.toBe(first)
  })
})
