// CR-786 spec-only tests: SQ-9 and SJ-6 read the date where a snapped tip stands now, not the copy taken at snap time (FR-019).

import { describe, expect, it } from 'vitest'

import type { Document } from '../../src/entity/document-model/document/document'
import { commentBoxShownDateOf, searchRowsOf, type CommentBox } from '../../src/entity/document-model/schedule/schedule'
import { searchJumpWrites } from '../../src/use-case/edit-document/edit-document'
import {
  COMMENT_ID,
  HIGHLIGHT_ID,
  MILESTONE_UID,
  SECOND_BAR_UID,
  SNAP_ORDER,
  april,
  FREE_UID,
  commentRow,
  documentWith,
  freePoint,
  groupOf,
  highlightRow,
  leaderOf,
  taskOfDocument,
} from './cr-777-stage'
import { FR_019_SHOWN_DATE, REQUIREMENTS, accepted, run } from './cr-786-stage'
import { specTable, unbroken } from './spec-table'

type SnapPoint = (typeof SNAP_ORDER)[number]

// Why: the date of a free tip, far from every target: a reading of it shows here. A beta snapped tip holds no copy
// of a free point beside its target (ET-22), so the snapped rows below hold the target alone.
const STALE = april(28, '00:00:00')
const MINUTE_TEXT = 16
const MS_PER_MINUTE = 60_000
const ALL_ROWS = ''

const SQ_9_CELL = '線先が立つ日時（`FR-019`） —— 吸着していれば吸着先のその点の日時、そうでなければ `CommentBox.anchorDate`（`AT-113`）'
const SJ_6_CELL = 'コメントボックスは `SQ-9` と同じ線先が立つ日時'

// Spec: LF-15
const LEFT_POINTS: readonly SnapPoint[] = ['topLeftCorner', 'leftMiddle', 'bottomLeftCorner']
const MIDDLE_POINTS: readonly SnapPoint[] = ['topMiddle', 'bottomMiddle']
const RIGHT_POINTS: readonly SnapPoint[] = ['topRightCorner', 'rightMiddle', 'bottomRightCorner']

// Spec: FR-019, AT-118
// Why: the box is drawn from the start day's column to the right edge of the finish day's column.
const BOX_START = april(8).slice(0, 10)
const BOX_FINISH = april(11).slice(0, 10)
const BOX_LEFT = '2026-04-08T00:00'
const BOX_RIGHT = '2026-04-12T00:00'
const BOX_MIDDLE = '2026-04-10T00:00'

const minuteOf = (text: string | null | undefined): string | null => (text === null || text === undefined ? null : text.slice(0, MINUTE_TEXT))
const minutesOf = (text: string): number => Date.parse(`${text.slice(0, MINUTE_TEXT)}:00Z`) / MS_PER_MINUTE
const midpointOf = (left: string, right: string): number => (minutesOf(left) + minutesOf(right)) / 2

const toTask = (uid: number, figure: string, point: SnapPoint): Record<string, unknown> => ({
  type: 'task',
  taskUid: uid,
  snapPart: figure,
  snapPoint: point,
})
const toBox = (point: SnapPoint): Record<string, unknown> => ({
  type: 'highlightBox',
  highlightBoxId: HIGHLIGHT_ID,
  snapPoint: point,
})

// Why: no tip is a free tip at STALE on Task 3's band (the stage's default band).
const withTip = (tip: Record<string, unknown> | null): Document =>
  documentWith(
    [commentRow({ leaderTarget: tip ?? freePoint(STALE, groupOf(FREE_UID)) })],
    [highlightRow({ firstDay: BOX_START, lastDay: BOX_FINISH })],
  )

const boxOf = (document: Document): CommentBox => {
  const found = (document.scheduleData.commentBoxes ?? []).find((one) => one.id === COMMENT_ID)
  if (found === undefined) throw new Error('premise: the comment box is in the document')
  return found
}

const searchedDate = (document: Document): string | null => {
  const row = searchRowsOf(document.scheduleData, ALL_ROWS).commentBoxRows.find((one) => one.commentBoxId === COMMENT_ID)
  if (row === undefined) throw new Error('premise: the comment box has a search row')
  return minuteOf(row.anchorDate)
}

const shownDate = (document: Document): string | null => minuteOf(commentBoxShownDateOf(document.scheduleData, boxOf(document)))

// Why: FR-019 says the shown date is found the way the delete command writes the freed point; this is that write.
const freedDate = (document: Document, deletion: Record<string, unknown>): string | null =>
  minuteOf(leaderOf(boxOf(accepted(run(document, deletion))))['dateTime'] as string | undefined)

const cellOf = (table: string, id: string): string =>
  unbroken((specTable(table).rows.find((one) => one.id === id)?.cells ?? []).join(' '))

describe('CR-786 premise -- FR-019, SQ-9 and SJ-6 hold the clauses these cases quote', () => {
  it('FR-019, T-331 SQ-9 and T-332 SJ-6', () => {
    expect(REQUIREMENTS).toContain(FR_019_SHOWN_DATE)
    expect(cellOf('T-331', 'SQ-9')).toContain(SQ_9_CELL)
    expect(cellOf('T-332', 'SJ-6')).toContain(SJ_6_CELL)
  })
})

describe(`SQ-9 -- a tip not snapped reads its own anchorDate (AT-113)`, () => {
  it('a free tip: the search row and commentBoxShownDateOf read the stored date', () => {
    const document = withTip(null)
    expect(searchedDate(document)).toBe(minuteOf(STALE))
    expect(shownDate(document)).toBe(minuteOf(STALE))
  })

  it('a free tip with no date reads null', () => {
    // Trap: a beta free point always holds its dateTime (ET-22, AT-113 required); this row cannot be written in beta.
    // Kept as written; a ruling is asked.
    const document = withTip({ type: 'freePoint', taskGroupId: groupOf(FREE_UID), taskGroupTopOffsetPercent: 50 })
    expect(searchedDate(document)).toBeNull()
    expect(shownDate(document)).toBeNull()
  })
})

describe(`SQ-9 -- ${FR_019_SHOWN_DATE}`, () => {
  // Spec: IMPS-835
  it.each(SNAP_ORDER)('planned bar %s: the search row reads the date the delete command would write', (point) => {
    const document = withTip(toTask(SECOND_BAR_UID, 'planBar', point))
    const expected = freedDate(document, { type: 'deleteTask', taskUid: SECOND_BAR_UID })
    expect(searchedDate(document)).toBe(expected)
    expect(shownDate(document)).toBe(expected)
  })

  it.each(SNAP_ORDER)('milestone %s: the search row reads the date the delete command would write', (point) => {
    const document = withTip(toTask(MILESTONE_UID, 'milestoneMark', point))
    expect(searchedDate(document)).toBe(freedDate(document, { type: 'deleteTask', taskUid: MILESTONE_UID }))
  })

  it.each(SNAP_ORDER)('highlight box %s: the search row reads the date the delete command would write', (point) => {
    const document = withTip(toBox(point))
    expect(searchedDate(document)).toBe(freedDate(document, { type: 'deleteHighlightBox', highlightBoxId: HIGHLIGHT_ID }))
  })

  it.each(LEFT_POINTS)('planned bar %s reads the planned start, not the stale stored copy', (point) => {
    const document = withTip(toTask(SECOND_BAR_UID, 'planBar', point))
    expect(searchedDate(document)).toBe(minuteOf(taskOfDocument(document, SECOND_BAR_UID).start))
  })

  it('planned bar: the right points read one date, later than the left; the middle points read their midpoint', () => {
    const left = searchedDate(withTip(toTask(SECOND_BAR_UID, 'planBar', 'leftMiddle'))) as string
    const rights = RIGHT_POINTS.map((point) => searchedDate(withTip(toTask(SECOND_BAR_UID, 'planBar', point))))
    const right = rights[0] as string
    expect(new Set(rights).size).toBe(1)
    expect(minutesOf(right)).toBeGreaterThan(minutesOf(left))
    for (const point of MIDDLE_POINTS) {
      expect(minutesOf(searchedDate(withTip(toTask(SECOND_BAR_UID, 'planBar', point))) as string)).toBe(midpointOf(left, right))
    }
  })

  it.each([
    ...LEFT_POINTS.map((point) => [point, BOX_LEFT] as const),
    ...MIDDLE_POINTS.map((point) => [point, BOX_MIDDLE] as const),
    ...RIGHT_POINTS.map((point) => [point, BOX_RIGHT] as const),
  ])('highlight box %s reads %s (the right edge is 0:00 of the day after the finish day)', (point, expected) => {
    expect(searchedDate(withTip(toBox(point)))).toBe(expected)
  })
})

// Why: the target moves by a whole week, so every point moves by that much while the stored copy stays.
const SHIFT_DAYS = 7
const MINUTES_PER_DAY = 24 * 60
// Why: the planned days of SECOND_BAR_UID in the cr-777 stage.
const SECOND_BAR_START_DAY = 16
const SECOND_BAR_FINISH_DAY = 20
const MOVED_START = april(SECOND_BAR_START_DAY + SHIFT_DAYS, '00:00:00')
const MOVED_FINISH = april(SECOND_BAR_FINISH_DAY + SHIFT_DAYS, '17:00:00')
const MOVED_BOX_START = april(1).slice(0, 10)
const MOVED_BOX_FINISH = april(2).slice(0, 10)
const MOVED_BOX_RIGHT = '2026-04-03T00:00'

describe(`SQ-9 after the target moved -- ${FR_019_SHOWN_DATE}`, () => {
  // Why: setTaskPlanDates is folded into editTask set.start / set.finish (JDG-3267).
  const movedTask = (point: SnapPoint): Document =>
    accepted(run(withTip(toTask(SECOND_BAR_UID, 'planBar', point)), {
      type: 'editTask',
      taskUid: SECOND_BAR_UID,
      set: { start: MOVED_START, finish: MOVED_FINISH },
    }))

  it('the move leaves the stored copy alone (premise: the tip follows by reading, not by writing)', () => {
    // Why: the stored row of a snapped tip is its target alone (ET-22); the move leaves it as it was.
    expect(leaderOf(boxOf(movedTask('topLeftCorner')))).toEqual(toTask(SECOND_BAR_UID, 'planBar', 'topLeftCorner'))
  })

  it.each(LEFT_POINTS)('planned bar %s reads the moved start', (point) => {
    const moved = movedTask(point)
    expect(searchedDate(moved)).toBe(minuteOf(taskOfDocument(moved, SECOND_BAR_UID).start))
  })

  it.each(SNAP_ORDER)('planned bar %s moves by the same days as the task', (point) => {
    const before = searchedDate(withTip(toTask(SECOND_BAR_UID, 'planBar', point))) as string
    const after = searchedDate(movedTask(point)) as string
    expect(minutesOf(after) - minutesOf(before)).toBe(SHIFT_DAYS * MINUTES_PER_DAY)
  })

  it('a highlight box right point reads 0:00 of the day after its new finish day', () => {
    // Why: setHighlightBoxRange is folded into editHighlightBox set (JDG-3267).
    const moved = accepted(run(withTip(toBox('rightMiddle')), {
      type: 'editHighlightBox',
      highlightBoxId: HIGHLIGHT_ID,
      set: { firstDay: MOVED_BOX_START, lastDay: MOVED_BOX_FINISH, firstTaskGroupId: groupOf(MILESTONE_UID), lastTaskGroupId: groupOf(MILESTONE_UID) },
    }))
    expect(searchedDate(moved)).toBe(MOVED_BOX_RIGHT)
  })
})

// Spec: SJ-6
// Why: the reach of the cr-571 jump cases: ten pixels a day, nothing left of the date, no picture read.
type SearchJumpReach = Parameters<typeof searchJumpWrites>[3]
const NO_REACH: SearchJumpReach = { pxPerDay: 10, leftReachPx: 0, drawnTaskGroups: [], areaWidth: 800, landing: null }
const TO_BOX = { kind: 'commentBox', commentBoxId: COMMENT_ID } as const

// Why: the jump writes the view place as editDocumentSettings set.scrollPosition (JDG-3705): its sideways part is
// the left edge day and the percent of it.
const sideways = (document: Document): unknown => {
  const write = searchJumpWrites(document, TO_BOX, true, NO_REACH).scrollWrite
  const place = (write?.set?.scrollPosition ?? null) as Record<string, unknown> | null
  return place === null ? null : { leftEdgeDay: place['leftEdgeDay'], leftEdgeDayOffsetPercent: place['leftEdgeDayOffsetPercent'] }
}

const freeAt = (date: string): Document => withTip(freePoint(date, groupOf(SECOND_BAR_UID)))

describe(`SJ-6 -- ${SJ_6_CELL}`, () => {
  it('premise: a free tip at the stale date and one at the shown date jump to different places', () => {
    const snapped = withTip(toTask(SECOND_BAR_UID, 'planBar', 'leftMiddle'))
    expect(sideways(freeAt(STALE))).not.toEqual(sideways(freeAt(`${shownDate(snapped)}:00`)))
  })

  it.each(SNAP_ORDER)('a tip snapped to the planned bar at %s jumps where a free tip at its shown date jumps', (point) => {
    const snapped = withTip(toTask(SECOND_BAR_UID, 'planBar', point))
    expect(sideways(snapped)).toEqual(sideways(freeAt(`${searchedDate(snapped)}:00`)))
  })

  it.each(SNAP_ORDER)('a tip snapped to the highlight box at %s jumps where a free tip at its shown date jumps', (point) => {
    const snapped = withTip(toBox(point))
    expect(sideways(snapped)).toEqual(sideways(freeAt(`${searchedDate(snapped)}:00`)))
  })

  it('after the task moved, the jump follows the moved bar', () => {
    const snapped = accepted(run(withTip(toTask(SECOND_BAR_UID, 'planBar', 'topLeftCorner')), {
      type: 'editTask',
      taskUid: SECOND_BAR_UID,
      set: { start: MOVED_START, finish: MOVED_FINISH },
    }))
    expect(sideways(snapped)).toEqual(sideways(freeAt(`${minuteOf(taskOfDocument(snapped, SECOND_BAR_UID).start)}:00`)))
  })
})
