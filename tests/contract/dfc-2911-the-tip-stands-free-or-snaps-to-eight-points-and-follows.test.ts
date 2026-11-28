// DFC-2911 spec-only cases: a comment box tip is a free point (AT-113, AT-114, AT-163) or snapped to one of the eight points of a task figure or highlight box (AT-164 .. AT-167); a release within the S-292 square snaps, otherwise it stands where let go; a snapped tip follows its target, falls back to a free point when the target is deleted, and the body keeps its screen px offset (FR-019, GR-14, LF-15, LF-17).

import { afterEach, describe, expect, it } from 'vitest'

import { editDocument } from '../../src/use-case/edit-document/edit-document'
import { drawnTipLanePercentsOf } from '../../src/entity/layout-engine/schedule-geometry/schedule-geometry'
import type { Document } from '../../src/entity/document-model/document/document'
import { DESIGN, ERD_DETAIL, REQUIREMENTS, restoreAnimationFrames } from '../unit/cr-646-stage'
import {
  BAR_UID,
  HIGHLIGHT_ID,
  LIMITS,
  SNAP_ORDER,
  april,
  bandOf,
  boxOfTask,
  columnLeft,
  commentDrawn,
  commentRow,
  commentStored,
  documentWith,
  eightPointsOf,
  frameOf,
  groupOf,
  highlightRow,
  stage,
  tipOf,
  type Stage,
} from './cr-777-stage'
import { specTable } from './spec-table'

afterEach(restoreAnimationFrames)

const FR_019_TWO_KINDS = '`GRS` は、コメントボックスの線先（留めた点）を、次の 2 つのどちらかとして持つこと。'
// Spec: IMPS-831
const FR_019_FREE = '① 自由点 —— 日時（`_assets/fig-erd-detail.md` の `AT-113`、分まで）、タスクグループ（`AT-114`）、タスクグループの帯の中の高さ（`AT-163`）。'
const FR_019_SNAPPED = '② 吸着した対象の点 —— タスク（`AT-164` の `UID` と `AT-165` の図形）かハイライトボックス（`AT-166`）と、対象の 8 点のどれか（`AT-167`）。'
const FR_019_FOLLOW = '`GRS` は、② の線先を、描くたびに対象の図形から点を求めて描くこと。'
const FR_019_DELETED =
  '`GRS` は、吸着した対象を消す命令（表 T-108 の `CM-7` ・ `CM-53`、タスクグループを消して共に消える対象）の中で、消す対象に吸着した線先を ① の自由点に書き換えること'
const FR_019_DELETED_VALUES = '横は対象のその点の日時（文書の日付から求める）、タスクグループは対象のもの、帯の中の高さは画面が離す時に線先を描いていた高さ（帯の上端からの百分率）とする。'
const GR_14_SQUARE =
  '離した点から縦と横へそれぞれ `S-292` の正方形の中に、描いたタスクの図形かハイライトボックスの 8 点（`05-07-design.md` の 表 T-221 の `LF-15`）が在れば、`GRS` は、離した点にいちばん近い点へ線先を吸着させること。'
const GR_14_FREE = '吸着する点が無いとき、`GRS` は、離した点そのものを自由点として持つこと'
const LF_15_ORDER = '並びは左上・上・右上・右・右下・下・左下・左（`anchorSnapPoint` の値の順）。'
const LF_15_FREE_Y = '縦は `anchorTaskGroupId` のタスクグループが描かれた帯'
// Why: CR-851 reworded the AT-167 row (LeaderTarget.snapPoint); the landed words are quoted.
const AT_167_EIGHT = '吸着する 8 点の 1 つ（task・highlightBox）'

// Spec: T-206, S-292
const S_292 = (() => {
  const row = specTable('T-206').rows.find((one) => one.id === 'S-292')
  const found = /(\d+(?:\.\d+)?)px/.exec(row?.cells[1] ?? '')
  if (found === null) throw new Error('table T-206 S-292 holds no px value')
  return Number(found[1])
})()

const FREE_ROW = groupOf(3)
const OFFSET = { dx: 60, dy: 30 }

const minutesOf = (text: unknown): number => Date.parse(`${String(text).slice(0, 16)}:00Z`) / 60000

const dragTipTo = (built: Stage, to: { x: number; y: number }): void => {
  const tip = tipOf(built.loop)
  built.drag(tip.x, tip.y, to.x, to.y)
}

// Spec: LF-15, AT-167
const planPointsOf = (built: Stage, uid: number) => eightPointsOf(boxOfTask(built.loop, uid, 'plan'), false)

const highlightPointsOf = (built: Stage) => {
  const drawn = frameOf(built.loop).geometry.highlightBoxes.find((one) => one.id === HIGHLIGHT_ID)
  if (drawn === undefined) throw new Error('premise: the highlight box is drawn')
  const { x, y, width, height } = drawn.box
  return eightPointsOf({ x0: x, y0: y, x1: x + width, y1: y + height }, false)
}

// Why: the beta leader target is one of three kinds (AT-223): a snapped one holds only its target and point,
// so the alpha date, task group and band height of a snapped row have no beta place (RN-009 .. RN-015).
const snappedToBar = (point: (typeof SNAP_ORDER)[number]): Record<string, unknown> =>
  commentRow({
    bodyOffsetPx: OFFSET,
    leaderTarget: { type: 'task', taskUid: BAR_UID, snapPart: 'planBar', snapPoint: point },
  })

type Target = Record<string, unknown>

const targetOf = (built: Stage): Target => commentStored(built.loop).leaderTarget as unknown as Target

// Why: the alpha four target columns all null is the beta free point (AT-223 freePoint).
const FREE = { type: 'freePoint' }

const accepted = (result: ReturnType<typeof editDocument>): Document => {
  if (!result.ok) throw new Error(`premise: the command was accepted, was ${JSON.stringify(result.refusals)}`)
  return result.document
}

describe('DFC-2911 -- the clauses these cases hold are the manuscript words', () => {
  it('FR-019, table T-023d closing GR-14 paragraph, LF-15 and AT-167 still say what the cases press', () => {
    for (const clause of [FR_019_TWO_KINDS, FR_019_FREE, FR_019_SNAPPED, FR_019_FOLLOW, FR_019_DELETED, FR_019_DELETED_VALUES, GR_14_SQUARE, GR_14_FREE]) {
      expect(REQUIREMENTS).toContain(clause)
    }
    expect(DESIGN).toContain(LF_15_ORDER)
    expect(DESIGN).toContain(LF_15_FREE_Y)
    expect(ERD_DETAIL).toContain(AT_167_EIGHT)
    expect(S_292, 'S-292 is a positive px value').toBeGreaterThan(0)
  })
})

describe('GR-14 / S-292 / LF-15: a release within the S-292 square of a point snaps to it', () => {
  it('GR-14 / AT-164 / AT-165 / AT-167: a release diagonally inside the square of the planned bar upper-right corner snaps there', () => {
    const built = stage(documentWith([commentRow({ bodyOffsetPx: OFFSET })]))
    const corner = planPointsOf(built, BAR_UID)[2]!
    const reach = S_292 - 0.5
    dragTipTo(built, { x: corner.x + reach, y: corner.y - reach })
    expect(targetOf(built)).toEqual({ type: 'task', taskUid: BAR_UID, snapPart: 'planBar', snapPoint: 'topRightCorner' })
    expect(tipOf(built.loop).x).toBeCloseTo(corner.x, 1)
    expect(tipOf(built.loop).y).toBeCloseTo(corner.y, 1)
  })

  it('GR-14 / AT-166 / AT-167: a release inside the square of the highlight box lower-right corner snaps to the box', () => {
    const built = stage(documentWith([commentRow({ bodyOffsetPx: OFFSET })], [highlightRow()]))
    const corner = highlightPointsOf(built)[4]!
    dragTipTo(built, { x: corner.x - 3, y: corner.y - 2 })
    expect(targetOf(built)).toEqual({ type: 'highlightBox', highlightBoxId: HIGHLIGHT_ID, snapPoint: 'bottomRightCorner' })
    expect(tipOf(built.loop).x).toBeCloseTo(corner.x, 1)
    expect(tipOf(built.loop).y).toBeCloseTo(corner.y, 1)
  })
})

describe('GR-14 / FR-019 ①: a release outside every square stands free where it was let go', () => {
  it('GR-14 / AT-113 / AT-114 / AT-163: a release S-292 + 1 px left of the bar left middle keeps no target and stands at the release point', () => {
    const built = stage(documentWith([commentRow({ bodyOffsetPx: OFFSET })]))
    const leftMiddle = planPointsOf(built, BAR_UID)[7]!
    const to = { x: leftMiddle.x - S_292 - 1, y: leftMiddle.y }
    dragTipTo(built, to)
    expect(targetOf(built)).toMatchObject(FREE)
    const stored = targetOf(built)
    expect(stored['taskGroupId']).toBe(groupOf(BAR_UID))
    const band = bandOf(built.loop, groupOf(BAR_UID))
    expect(band.y + (band.height * ((stored['taskGroupTopOffsetPercent'] as number | undefined) ?? 50)) / 100).toBeCloseTo(to.y, 1)
    expect(tipOf(built.loop).x).toBeCloseTo(to.x, 0)
    expect(tipOf(built.loop).y).toBeCloseTo(to.y, 1)
  })

  it('GR-14 / AT-113: the free instant keeps the time inside the day column (to the minute), not the column middle', () => {
    const built = stage(documentWith([commentRow({ bodyOffsetPx: OFFSET })]))
    const band = bandOf(built.loop, FREE_ROW)
    const to = { x: columnLeft(built.loop, april(27)) + 0.75 * frameOf(built.loop).layout.pxPerDay, y: band.y + 0.8 * band.height }
    dragTipTo(built, to)
    const stored = targetOf(built)
    expect(stored).toMatchObject(FREE)
    expect(Math.abs(minutesOf(stored['dateTime']) - minutesOf(april(27, '18:00:00')))).toBeLessThanOrEqual(2)
    expect(((stored['taskGroupTopOffsetPercent'] as number | undefined) ?? Number.NaN) / 100).toBeCloseTo(0.8, 2)
  })
})

describe('FR-019 ②: a snapped tip follows its target and the body keeps its screen px offset', () => {
  it('FR-019 / CM-11: moving the bar writes no comment column, and the tip and body are drawn at the moved corner', () => {
    const document = documentWith([snappedToBar('topRightCorner')])
    const before = stage(document)
    const bodyDelta = (built: Stage) => {
      const drawn = commentDrawn(built.loop)!
      return { dx: drawn.body.x - drawn.anchor.x, dy: drawn.body.y - drawn.anchor.y }
    }
    const deltaBefore = bodyDelta(before)
    const moved = accepted(
      editDocument(document, { type: 'editTask', taskUid: BAR_UID, set: { start: april(13, '00:00:00'), finish: april(17, '17:00:00') } } as never, LIMITS, 'row'),
    )
    expect(moved.scheduleData.commentBoxes).toEqual(document.scheduleData.commentBoxes)
    restoreAnimationFrames()
    const after = stage(moved)
    const corner = planPointsOf(after, BAR_UID)[2]!
    expect(corner.x - planPointsOf(before, BAR_UID)[2]!.x, 'premise: the bar moved right').toBeGreaterThan(0)
    expect(tipOf(after.loop).x).toBeCloseTo(corner.x, 1)
    expect(tipOf(after.loop).y).toBeCloseTo(corner.y, 1)
    expect(bodyDelta(after).dx).toBeCloseTo(deltaBefore.dx, 3)
    expect(bodyDelta(after).dy).toBeCloseTo(deltaBefore.dy, 3)
  })

  it('FR-019 / CM-54: resizing the highlight box writes no comment column, and the tip stands at the new corner', () => {
    const comment = commentRow({
      bodyOffsetPx: OFFSET,
      leaderTarget: { type: 'highlightBox', highlightBoxId: HIGHLIGHT_ID, snapPoint: 'topLeftCorner' },
    })
    const document = documentWith([comment], [highlightRow()])
    // Why: the alpha setHighlightBoxRange is folded into editHighlightBox set (RN-152); the range ends are days (RN-036, RN-087).
    const range = { firstDay: april(20, '00:00:00').slice(0, 10), lastDay: april(23, '23:59:00').slice(0, 10), firstTaskGroupId: groupOf(3), lastTaskGroupId: groupOf(4) }
    const moved = accepted(editDocument(document, { type: 'editHighlightBox', highlightBoxId: HIGHLIGHT_ID, set: range } as never, LIMITS, 'row'))
    expect(moved.scheduleData.commentBoxes).toEqual(document.scheduleData.commentBoxes)
    const after = stage(moved)
    const corner = highlightPointsOf(after)[0]!
    expect(tipOf(after.loop).x).toBeCloseTo(corner.x, 1)
    expect(tipOf(after.loop).y).toBeCloseTo(corner.y, 1)
  })
})

describe('FR-019: deleting the target turns the tip into a free point in the same command', () => {
  it('FR-019 / CM-7: deleting the task clears AT-164 .. AT-167, writes the corner instant and keeps the task group and band height', () => {
    const document = documentWith([snappedToBar('topLeftCorner')])
    // Why: the screen hands the tip height it drew with the delete (IMPS-833, JDG-4124); the use case runs no layout.
    const before = stage(document)
    const frame = frameOf(before.loop)
    const tips = drawnTipLanePercentsOf(document.scheduleData, frame.layout, frame.geometry.commentBoxes)
    const after = accepted(editDocument(document, { type: 'deleteTask', taskUid: BAR_UID } as never, LIMITS, 'row', tips))
    const row = after.scheduleData.commentBoxes![0]!.leaderTarget as unknown as Target
    expect(row).toMatchObject(FREE)
    expect(String(row['dateTime']).slice(0, 16)).toBe('2026-04-06T00:00')
    expect(row['taskGroupId']).toBe(groupOf(BAR_UID))
    // Why: a beta snapped target stores no band height (ET-22), so the freed point stands where the corner was drawn:
    // its y in the task group's band, in percent (seat verdict dfc-2911 CM-7 REWRITE, JDG-3547), not the alpha stored 20.
    const band = bandOf(before.loop, groupOf(BAR_UID))
    const bar = boxOfTask(before.loop, BAR_UID, 'plan')
    expect(row['taskGroupTopOffsetPercent']).toBeCloseTo(((bar.y0 - band.y) / band.height) * 100, 1)
  })

  it('FR-019 / CM-53: deleting the highlight box clears AT-166 and AT-167 and writes the corner instant', () => {
    const comment = commentRow({
      bodyOffsetPx: OFFSET,
      leaderTarget: { type: 'highlightBox', highlightBoxId: HIGHLIGHT_ID, snapPoint: 'topLeftCorner' },
    })
    const document = documentWith([comment], [highlightRow()])
    const after = accepted(editDocument(document, { type: 'deleteHighlightBox', highlightBoxId: HIGHLIGHT_ID } as never, LIMITS, 'row'))
    const row = after.scheduleData.commentBoxes![0]!.leaderTarget as unknown as Target
    expect(row).toMatchObject(FREE)
    expect(String(row['dateTime']).slice(0, 16)).toBe('2026-04-08T00:00')
    expect(row['taskGroupTopOffsetPercent']).toBe(0)
  })
})
