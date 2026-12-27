// File: cr-430-t-020-the-order-things-are-drawn.test: FR-110 table T-020: the back-to-front order the schedule is drawn in.

import { describe, expect, it } from 'vitest'

import { readRepoFile } from '../spec-files'
import { specTable, unbroken } from './spec-table'
import { marqueeOverlaySvg, svgFromSchedule } from '../../src/adapter/svg-renderer/svg-renderer'
import type { ScheduleData } from '../../src/entity/document-model/schedule/schedule'
import { geometryFromLayout } from '../../src/entity/layout-engine/schedule-geometry/schedule-geometry'
import { layoutFromSchedule } from '../../src/entity/layout-engine/schedule-layout/schedule-layout'
import { regionsFromScreen } from '../../src/entity/layout-engine/screen-regions/screen-regions'
import {
  SCREEN,
  cellOf,
  day,
  scheduleOf,
  sceneOf,
  taskOf,
  type DrawWish,
  type SceneWish,
} from '../unit/cr-430-cross-section-scene'

const RANK = '順'
const ELEMENT = '要素'

const says = (row: string): string =>
  `T-020 ${row} [${RANK}: ${cellOf('T-020', row, RANK)}] ${ELEMENT}: ${cellOf('T-020', row, ELEMENT)}`

const FR_110_ONE_TABLE_DECIDES =
  '`GRS` は、`Schedule Canvas` に描くものの前後（どれが手前に見えるか）を 1 つの表で決めること（MUST）。'
const FR_110_LABELS_IN_FRONT_OF_LINES =
  '`GRS` は、名称・担当と進捗・進捗ステータスマークを、イナズマ線と選んだ依存線を除く線と形より手前に描くこと。'
const FR_110_THE_THREE_IN_FRONT =
  '`GRS` は、選択の枠・選んだ依存線（表 T-023c の `SL-8`）・構えて引いている仮の依存線・範囲選択の矩形を、名称・担当と進捗・進捗ステータスマークよりさらに手前に描くこと。'
const ZO_THE_ACTUAL_NEVER_COVERS_THE_NAME = '**実績バーが名称ラベルを覆ってはならない（MUST NOT）。**'
const ZO_6_ONLY_WHILE_HELD =
  '⛔ **握っているあいだだけ描き、離したら消すこと（MUST）** —— **離した時点で残るのは選択そのものであり、矩形ではない**'
const ZO_15_PLACE = '`GRS` は、前回予定の輪郭を、予定バーと実績バーより手前、依存線（`ZO-4`）より奥に描くこと。'
const ZO_THE_ROW_ORDER_IS_NOT_THE_ID_ORDER =
  '本表の並び順と行 ID の順は一致しない —— ほかの行から名指されている行 ID を変えないためである。'

const numberIn = (text: string): number => {
  const found = /-?\d+(?:\.\d+)?/.exec(text)
  if (found === null) throw new Error(`no number in ${JSON.stringify(text)}`)
  return Number(found[0])
}

const ROWS = specTable('T-020').rows.map((row) => ({
  id: row.id,
  rank: numberIn(row.by[RANK] ?? ''),
}))

const COMMENT_BOX = {
  id: 'c1',
  text: 'a note',
  style: {
    fill: { color: { type: 'theme' }, opacityPercent: 100 },
    stroke: { color: { type: 'theme' }, widthPx: 1 },
    font: { color: { type: 'theme' }, sizePx: 10 },
  },
  leaderTarget: { type: 'freePoint', dateTime: '2026-03-10', taskGroupId: 'g1', taskGroupTopOffsetPercent: 50 },
  bodyOffsetPx: { dx: 40, dy: -30 },
}

const HIGHLIGHT_BOX = {
  id: 'h1',
  firstDay: '2026-03-05',
  lastDay: '2026-03-20',
  firstTaskGroupId: 'g1',
  lastTaskGroupId: 'g1',
  // Why: FR-019 draws the fill at ZO-14 only when it is not transparent, and S-370's default is transparent.
  style: { fill: { color: { type: 'palette', name: 'blue' }, opacityPercent: 50 }, stroke: { color: { type: 'theme' }, widthPx: 1 } },
}

const TENTATIVE_LINK = {
  predecessorUid: 1,
  successorUid: 2,
  linkType: 1,
  pattern: 'RP-1',
  points: [
    { x: 400, y: 100 },
    { x: 500, y: 140 },
  ],
}

const BASELINE_VISIBLE = cellOf('T-202', 'S-69', 'キー')
// Why: S-64 defaults to false, and ZO-16 (the progress line) is a row the sweep must see drawn.
const PROGRESS_LINE_VISIBLE = cellOf('T-202', 'S-64', 'キー')

const BASELINE = { uid: 1, start: day(4), finish: day(12), milestone: false }

const RICH: SceneWish = {
    tasks: [
      taskOf({
        uid: 1,
        name: 'the first',
        start: day(2),
        finish: day(8),
        actualStart: day(12),
        stop: day(16),
        resume: day(22),
        resumeValid: true,
        percentComplete: 40,
        deadline: day(6),
      }),
      taskOf({
        uid: 2,
        name: 'the second',
        start: day(10),
        finish: day(24),
        actualStart: day(10),
        actualFinish: day(18),
        percentComplete: 70,
        predecessorLinks: [{ predecessorUid: 1, type: 1 }],
      }),
    ],
    taskShape: 'rectangle',
    assignedTaskUids: [1, 2],
    commentBoxes: [COMMENT_BOX],
    highlightBoxes: [HIGHLIGHT_BOX],
    statusDate: day(14),
    selectTaskUid: 1,
    settings: {
      'scheduleCanvasElements.isAssigneeLabelVisible': true,
      'scheduleCanvasElements.isPercentCompleteLabelVisible': true,
      dualCursorVisible: true,
      'scheduleCanvasElements.isProgressStatusMarkVisible': true, // Spec: S-63
      [BASELINE_VISIBLE]: true,
      [PROGRESS_LINE_VISIBLE]: true,
    },
}

const richScene = (): { readonly svg: (draw?: DrawWish) => string } => {
  const scene = sceneOf(RICH)
  const schedule = { ...scheduleOf(RICH), baselineTasks: [BASELINE] } as unknown as ScheduleData
  const regions = regionsFromScreen(SCREEN, scene.settings, 0)
  const layout = layoutFromSchedule(schedule, scene.settings, regions)
  const geometry = geometryFromLayout(schedule, scene.settings, layout, regions, scene.selection, null)
  return {
    svg: (draw: DrawWish = {}): string =>
      svgFromSchedule(
        schedule,
        scene.settings,
        layout,
        geometry,
        regions,
        scene.selection,
        'screen',
        { themePreference: 'light', guideCursorMode: 'none' },
        (draw.follow ?? null) as never,
        [],
        (draw.pointer ?? null) as never,
        null,
        (draw.watermark ?? null) as never,
        (draw.tentativeLink ?? null) as never,
      ) +
      // Why: table T-065 IF-1 lays the marquee overlay in front of the picture beneath, so the screen reads them in this order.
      marqueeOverlaySvg(schedule, scene.settings, regions, { themePreference: 'light', guideCursorMode: 'none' }, (draw.marquee ?? null) as never),
  }
}

const EVERYTHING: DrawWish = {
  pointer: { x: 500, y: 120 },
  marquee: { x: 300, y: 95, width: 120, height: 40 },
  watermark: { openedBy: 'a reader', stampedAt: '2026-03-01T00:00:00' },
  tentativeLink: TENTATIVE_LINK,
  follow: { side: 'cursorA', x: 420 },
}

const layersOf = (svg: string): readonly string[] =>
  [...svg.matchAll(/data-zo="([^"]+)"/g)].map((one) => one[1] as string)

const drawnOrder = (): readonly string[] => layersOf(richScene().svg(EVERYTHING))

const firstIndexOf = (order: readonly string[], id: string): number => order.indexOf(id)

const rankOf = (id: string): number => {
  const found = ROWS.find((one) => one.id === id)
  if (found === undefined) throw new Error(`table T-020 has no row ${id}`)
  return found.rank
}

const isBackToFront = (order: readonly string[], ranked: readonly { id: string; rank: number }[]): boolean => {
  const seen = ranked
    .filter((one) => order.includes(one.id))
    .map((one) => ({ rank: one.rank, at: order.indexOf(one.id) }))
    .sort((a, b) => a.rank - b.rank)
  return seen.every((one, index) => index === 0 || one.at > (seen[index - 1] as { at: number }).at)
}

describe('T-020 -- every row of the table is a drawn layer, in the order the table gives', () => {
  it(`premise: ${FR_110_ONE_TABLE_DECIDES}`, () => {
    // Why: the table grows (ZO-13..ZO-15 came since), so the ranks are read against the rows it holds.
    expect(new Set(ROWS.map((one) => one.id)).size, FR_110_ONE_TABLE_DECIDES).toBe(ROWS.length)
    expect([...ROWS].map((one) => one.rank).sort((a, b) => a - b), FR_110_ONE_TABLE_DECIDES).toEqual(
      Array.from({ length: ROWS.length }, (_, index) => index + 1),
    )
  })

  for (const row of ROWS) {
    // Spec: IMPS-1739, IMPS-1744, IMPS-399
    it(`${says(row.id)} -- the layer is drawn, and every lower rank is drawn behind it`, () => {
      const order = drawnOrder()
      expect(order, says(row.id)).toContain(row.id)
      const here = firstIndexOf(order, row.id)
      for (const other of ROWS) {
        if (!order.includes(other.id) || other.id === row.id) continue
        const there = firstIndexOf(order, other.id)
        if (other.rank < row.rank) expect(there, `${says(other.id)} behind ${says(row.id)}`).toBeLessThan(here)
        else expect(there, `${says(other.id)} in front of ${says(row.id)}`).toBeGreaterThan(here)
      }
    })
  }
})

describe('T-020 -- the rules FR-110 states in words', () => {
  // Spec: IMPS-1743
  it(ZO_THE_ACTUAL_NEVER_COVERS_THE_NAME, () => {
    const order = drawnOrder()
    expect(firstIndexOf(order, 'ZO-2'), ZO_THE_ACTUAL_NEVER_COVERS_THE_NAME).toBeGreaterThanOrEqual(0)
    expect(firstIndexOf(order, 'ZO-5'), ZO_THE_ACTUAL_NEVER_COVERS_THE_NAME).toBeGreaterThan(
      firstIndexOf(order, 'ZO-2'),
    )
  })

  // Spec: IMPS-1740, IMPS-1741
  it.each([FR_110_LABELS_IN_FRONT_OF_LINES, FR_110_THE_THREE_IN_FRONT])('the clause still stands: %s', (clause) => {
    expect(unbroken(readRepoFile('docs/spec/spec-ch4-09.md', 'utf8'))).toContain(clause)
  })

  // Spec: IMPS-1740
  it(FR_110_LABELS_IN_FRONT_OF_LINES, () => {
    const order = drawnOrder()
    for (const behind of ['ZO-1', 'ZO-2', 'ZO-4']) {
      expect(firstIndexOf(order, 'ZO-5'), FR_110_LABELS_IN_FRONT_OF_LINES).toBeGreaterThan(
        firstIndexOf(order, behind),
      )
      expect(firstIndexOf(order, 'ZO-3'), FR_110_LABELS_IN_FRONT_OF_LINES).toBeGreaterThan(
        firstIndexOf(order, behind),
      )
    }
  })

  // Spec: IMPS-1741
  it(FR_110_THE_THREE_IN_FRONT, () => {
    const order = drawnOrder()
    for (const front of ['ZO-10', 'ZO-11', 'ZO-6']) {
      expect(firstIndexOf(order, front), FR_110_THE_THREE_IN_FRONT).toBeGreaterThan(
        firstIndexOf(order, 'ZO-5'),
      )
      expect(rankOf(front), FR_110_THE_THREE_IN_FRONT).toBeGreaterThan(rankOf('ZO-5'))
    }
  })

  it(`ZO-15 「${ZO_15_PLACE}」: the outline is drawn after ZO-1 and ZO-2 and before ZO-4`, () => {
    const row = specTable('T-020').rows.find((one) => one.id === 'ZO-15')
    expect(unbroken(row?.by[ELEMENT] ?? ''), ZO_15_PLACE).toContain(ZO_15_PLACE)
    const order = drawnOrder()
    expect(order, ZO_15_PLACE).toContain('ZO-15')
    for (const behind of ['ZO-1', 'ZO-2']) {
      expect(firstIndexOf(order, behind), `${behind}: ${ZO_15_PLACE}`).toBeGreaterThanOrEqual(0)
      expect(firstIndexOf(order, 'ZO-15'), `${behind}: ${ZO_15_PLACE}`).toBeGreaterThan(firstIndexOf(order, behind))
    }
    expect(firstIndexOf(order, 'ZO-4'), ZO_15_PLACE).toBeGreaterThan(firstIndexOf(order, 'ZO-15'))
  })

  it(ZO_6_ONLY_WHILE_HELD, () => {
    const held = layersOf(richScene().svg(EVERYTHING))
    const released = layersOf(richScene().svg({ ...EVERYTHING, marquee: null }))
    expect(held, ZO_6_ONLY_WHILE_HELD).toContain('ZO-6')
    expect(released, ZO_6_ONLY_WHILE_HELD).not.toContain('ZO-6')
  })

  it(ZO_THE_ROW_ORDER_IS_NOT_THE_ID_ORDER, () => {
    const written = ROWS.map((one) => one.id)
    const byId = [...ROWS]
      .map((one) => one.id)
      .sort((a, b) => numberIn(a) - numberIn(b) || a.localeCompare(b))
    expect(written, ZO_THE_ROW_ORDER_IS_NOT_THE_ID_ORDER).not.toEqual(byId)
  })
})

describe('T-020 control -- the order check refuses a swapped pair', () => {
  const sound = [...ROWS].sort((a, b) => a.rank - b.rank).map((one) => one.id)

  it('accepts the order the table gives', () => {
    expect(isBackToFront(sound, ROWS)).toBe(true)
  })

  it('refuses the order with the name label drawn behind the actual bar', () => {
    const swapped = [...sound]
    const name = swapped.indexOf('ZO-5')
    const actual = swapped.indexOf('ZO-2')
    swapped[name] = 'ZO-2'
    swapped[actual] = 'ZO-5'
    expect(isBackToFront(swapped, ROWS)).toBe(false)
  })

  it('refuses the order with the marquee rectangle sent to the back', () => {
    expect(isBackToFront(['ZO-6', ...sound.filter((one) => one !== 'ZO-6')], ROWS)).toBe(false)
  })
})
