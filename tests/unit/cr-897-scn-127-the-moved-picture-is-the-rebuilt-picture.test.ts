// CR-897 / SCN-127, IMPS-2053, IMPS-2054, CA-1, IF-1: the picture beneath moved by the view equals the picture rebuilt at that view.

import { readFileSync } from 'node:fs'

import { describe, expect, it } from 'vitest'

import {
  beneathPictureFromSchedule,
  type BeneathPicture,
  type PicturePiece,
  type PictureShift,
  type SvgInputs,
} from '../../src/adapter/svg-renderer/svg-renderer'
import type { Document } from '../../src/entity/document-model/document/document'
import type { DocumentSettings } from '../../src/entity/document-model/document-settings/document-settings'
import { emptySelection } from '../../src/entity/document-model/selection/selection'
import { regionsFromScreen } from '../../src/entity/layout-engine/screen-regions/screen-regions'
import { beneathPictureHoldOf, type ShownBeneathPicture } from '../../src/framework/single-html-shell/beneath-picture-hold'
import { drawnPictureHoldOf } from '../../src/framework/single-html-shell/drawn-picture-hold'
import { emptyScreenSession } from '../../src/use-case/advance-screen-session/advance-screen-session'
import { specTable, unbroken } from '../contract/spec-table'

const MEASURING = JSON.parse(readFileSync('tests/fixtures/measuring-document.json', 'utf8')) as Document
const SCHEDULE = MEASURING.scheduleData
const TASK_GROUP_IDS = (SCHEDULE.taskGroups ?? []).map((one) => one.id)
const FULL_HD = { width: 1920, height: 1080, appHeaderHeight: 56, scrollbarThickness: 17, propertyPanelWidth: 0 }
const BASE_DAY = Date.parse('2026-04-01T00:00:00Z')
const DAY_MS = 86_400_000
const DAY_WIDTH_PX = MEASURING.documentSettings?.dayWidthPx ?? 4
// Why: SCN-127 allows 0.01 px; both pictures print each coordinate to 0.01 px, so each may carry half of it.
const ALLOWED_PX = 0.01 + 1e-9

const TEST_SPEC = unbroken(readFileSync('docs/spec/08-10-test.md', 'utf8'))

interface ViewPlace {
  readonly days: number
  readonly topAt: number
  readonly percent: number
  readonly dayWidthPx?: number
}

const settingsAt = (place: ViewPlace): DocumentSettings => {
  const whole = Math.floor(place.days)
  return {
    ...MEASURING.documentSettings,
    ...(place.dayWidthPx === undefined ? {} : { dayWidthPx: place.dayWidthPx }),
    scrollPosition: {
      type: 'fixed',
      leftEdgeDay: new Date(BASE_DAY + whole * DAY_MS).toISOString().slice(0, 10),
      leftEdgeDayOffsetPercent: Math.round((place.days - whole) * 10000) / 100,
      topEdgeTaskGroupId: TASK_GROUP_IDS[place.topAt] ?? '',
      topEdgeTaskGroupOffsetPercent: place.percent,
    },
  }
}

interface Frame {
  readonly inputs: SvgInputs
  readonly shown: ShownBeneathPicture
}

// Summary: framesOf() runs the shell's two holders over the view places, one frame each, as frame-run does.
const framesOf = (places: readonly ViewPlace[]): readonly Frame[] => {
  const drawnPictureAt = drawnPictureHoldOf()
  const beneathPictureAt = beneathPictureHoldOf()
  const selection = emptySelection()
  return places.map((place) => {
    const settings = settingsAt(place)
    const regions = regionsFromScreen(FULL_HD, settings)
    const drawn = drawnPictureAt({
      schedule: SCHEDULE, settings, regions, taskGroupControlsHeightPx: undefined, selection, dualCursor: null,
      delayDiagnostics: undefined, parentTaskFamilies: null, shownTaskUids: null,
    })
    const inputs: SvgInputs = [
      SCHEDULE, settings, drawn.layout, drawn.geometry, regions, selection, 'screen', emptyScreenSession.screen, null, [], null, null, null, null,
    ]
    const shown = beneathPictureAt({ documentLayout: drawn.documentLayout, scheduleGeometry: drawn.scheduleGeometry }, ...inputs)
    return { inputs, shown }
  })
}

const NUMBER = /-?\d+(?:\.\d+)?(?:e-?\d+)?/g
const X_NAMES = new Set(['x', 'x1', 'x2', 'cx'])
const Y_NAMES = new Set(['y', 'y1', 'y2', 'cy'])

// Why: the move each number takes, read from the attribute it stands in; a path takes it from its command.
const movesOfPath = (value: string): readonly ('x' | 'y' | null)[] => {
  const moves: ('x' | 'y' | null)[] = []
  for (const command of value.matchAll(/([A-Za-z])([^A-Za-z]*)/g)) {
    const letter = command[1] as string
    const count = (command[2]?.match(NUMBER) ?? []).length
    for (let at = 0; at < count; at += 1) {
      if (letter !== letter.toUpperCase()) moves.push(null)
      else if (letter === 'H') moves.push('x')
      else if (letter === 'V') moves.push('y')
      else if (letter === 'A') moves.push(at % 7 === 5 ? 'x' : at % 7 === 6 ? 'y' : null)
      else moves.push(at % 2 === 0 ? 'x' : 'y')
    }
  }
  return moves
}

const movesOfTransform = (value: string): readonly ('x' | 'y' | null)[] => {
  const moves: ('x' | 'y' | null)[] = []
  for (const call of value.matchAll(/(\w+)\(([^)]*)\)/g)) {
    const count = (call[2]?.match(NUMBER) ?? []).length
    for (let at = 0; at < count; at += 1) {
      if (call[1] === 'translate') moves.push(at === 0 ? 'x' : 'y')
      else if (call[1] === 'rotate') moves.push(at === 1 ? 'x' : at === 2 ? 'y' : null)
      else moves.push(null)
    }
  }
  return moves
}

const movesOf = (name: string, value: string): readonly ('x' | 'y' | null)[] | null => {
  const count = (value.match(NUMBER) ?? []).length
  if (X_NAMES.has(name)) return Array.from({ length: count }, () => 'x')
  if (Y_NAMES.has(name)) return Array.from({ length: count }, () => 'y')
  if (name === 'd') return movesOfPath(value)
  if (name === 'points') return Array.from({ length: count }, (_none, at) => (at % 2 === 0 ? 'x' : 'y'))
  if (name === 'transform') return movesOfTransform(value)
  return null
}

// Summary: mismatchOf() names the first coordinate of a moved piece that, with the shift added, is not the rebuilt one.
const mismatchOf = (moved: PicturePiece, shift: PictureShift, rebuilt: PicturePiece): string | null => {
  const dx = moved.space === 'screen' ? 0 : shift.x
  const dy = moved.space === 'document' ? shift.y : 0
  const template = (svg: string): string => svg.replace(/([\w:-]+)="([^"]*)"/g, (all, name: string, value: string) =>
    movesOf(name, value) === null ? all : `${name}="${value.replace(NUMBER, '#')}"`)
  if (template(moved.svg) !== template(rebuilt.svg)) return `the piece's markup differs:\n${moved.svg}\n${rebuilt.svg}`
  const numbersOf = (svg: string): { readonly value: number; readonly move: 'x' | 'y' | null }[] => {
    const out: { value: number; move: 'x' | 'y' | null }[] = []
    for (const attribute of svg.matchAll(/([\w:-]+)="([^"]*)"/g)) {
      const moves = movesOf(attribute[1] as string, attribute[2] as string)
      if (moves === null) continue
      for (const [at, text] of ((attribute[2] as string).match(NUMBER) ?? []).entries()) out.push({ value: Number(text), move: moves[at] ?? null })
    }
    return out
  }
  const before = numbersOf(moved.svg)
  const after = numbersOf(rebuilt.svg)
  for (const [at, one] of before.entries()) {
    const added = one.move === 'x' ? dx : one.move === 'y' ? dy : 0
    const other = after[at]?.value ?? Number.NaN
    if (!(Math.abs(one.value + added - other) <= ALLOWED_PX)) return `number ${at} (${one.move ?? 'fixed'}): ${one.value} + ${added} is not ${other}`
  }
  return null
}

const byKey = (picture: BeneathPicture): ReadonlyMap<string, PicturePiece> => new Map(picture.pieces.map((one) => [one.key, one]))

interface Lanes {
  readonly left: number
  readonly right: number
  readonly top: number
  readonly bottom: number
}

// Why: a task group's band and rule and the non-working shade span the built range (OD-6), so their ends follow the
// anchor; what the lanes show of them is held to the rebuild instead (asked of the Designer with this change).
const SPANS_BUILT_RANGE = /^ZO-7\|grid\|(task-group-.*-(band|rule)|non-working-days)$/

const visibleOf = (piece: PicturePiece, shift: PictureShift, lanes: Lanes): readonly number[] => {
  const dx = piece.space === 'screen' ? 0 : shift.x
  const dy = piece.space === 'document' ? shift.y : 0
  const number = (name: string): number => Number(new RegExp(` ${name}="([-\\d.]+)"`).exec(piece.svg)?.[1])
  const across = (from: number, to: number): readonly number[] => {
    const [left, right] = [Math.max(lanes.left, from + dx), Math.min(lanes.right, to + dx)]
    return right > left ? [left, right] : []
  }
  if (piece.svg.startsWith('<rect')) {
    const [top, bottom] = [Math.max(lanes.top, number('y') + dy), Math.min(lanes.bottom, number('y') + number('height') + dy)]
    return bottom > top ? [...across(number('x'), number('x') + number('width')), top, bottom] : []
  }
  if (piece.svg.startsWith('<line')) return [...across(number('x1'), number('x2')), number('y1') + dy]
  const runs = [...piece.svg.matchAll(/M(-?[\d.]+) (-?[\d.]+) H(-?[\d.]+) V(-?[\d.]+)/g)]
  return runs.flatMap((run) => across(Number(run[1]), Number(run[3])))
}

// Summary: expectRebuiltPicture() holds a shown frame to the picture built afresh at that frame's view place.
const expectRebuiltPicture = (frame: Frame, at: number): void => {
  // Why: a rebuild in a scroll or a pan builds past the drawn range (IMPS-2053); a held picture whose anchor no
  // view can keep makes beneathPictureFromSchedule build so, around this frame's view place.
  const unkept = { ...frame.shown.picture, anchor: { ...frame.shown.picture.anchor, pxPerDay: Number.NaN } }
  const rebuilt = beneathPictureFromSchedule(frame.inputs, frame.shown.picture.reach.x > 0 ? unkept : null)
  const area = frame.inputs[4].taskGroupArea
  const lanes = { left: area.x, right: area.x + area.width, top: area.y, bottom: area.y + area.height }
  const shown = byKey(frame.shown.picture)
  const fresh = byKey(rebuilt)
  expect([...shown.keys()].sort(), `frame ${at}: the keys shown`).toEqual([...fresh.keys()].sort())
  for (const [key, piece] of shown) {
    const other = fresh.get(key) as PicturePiece
    // Why: a task pulled this frame is built on the screen (IMPS-2038), the rebuild holds it in the document; the place is the same.
    expect({ layer: piece.layer, clip: piece.clip }, `frame ${at}: ${key}`).toEqual({ layer: other.layer, clip: other.clip })
    if (SPANS_BUILT_RANGE.test(key)) {
      const shown = visibleOf(piece, frame.shown.shift, lanes)
      const fresh = visibleOf(other, { x: 0, y: 0 }, lanes)
      expect(shown.length, `frame ${at}: ${key}`).toBe(fresh.length)
      for (const [index, value] of shown.entries()) expect(Math.abs(value - (fresh[index] ?? Number.NaN)), `frame ${at}: ${key}`).toBeLessThanOrEqual(ALLOWED_PX)
      continue
    }
    expect(mismatchOf(piece, frame.shown.shift, other), `frame ${at}: ${key}`).toBeNull()
  }
}

// Why: one wheel notch moves 90 px; the lanes of a Full HD screen are about 1700 px wide and 990 px high.
const STEP_PX = 90

const acrossPlaces = (): readonly ViewPlace[] => {
  const pxPerDay = DAY_WIDTH_PX
  const regions = regionsFromScreen(FULL_HD, settingsAt({ days: 0, topAt: 0, percent: 0 }))
  const steps = Math.ceil((regions.taskGroupArea.width * 1.5) / STEP_PX) + 2
  return Array.from({ length: steps }, (_none, at) => ({ days: (at * STEP_PX) / pxPerDay, topAt: 0, percent: 0 }))
}

// Why: half a task group a notch, through more than one and a half screen heights of task groups.
const downPlaces = (from: ViewPlace): readonly ViewPlace[] =>
  Array.from({ length: 48 }, (_none, at) => ({ ...from, topAt: Math.floor(at / 2), percent: (at % 2) * 50 }))

// Spec: SCN-127
describe('SCN-127 the manuscript the cases below are driven by', () => {
  it.each([
    '見せる断片の鍵の集合を、そのフレームの表示位置で下の絵を組み直したときと同じにする',
    '見せる断片の各座標に平行移動の量を足した値を、組み直した断片の同じ座標と 0.01 px 以内で一致させる',
    '描く範囲が組む範囲の外へ出るフレームの前に、組む範囲を組み直す',
    '送る間のほかのフレームで、表示位置で中身の変わらない下の絵の断片を組み直さない',
    '目盛の帯の右端を越えるラベルを、目盛の帯の右端で切らない',
  ])('08-10-test.md holds %s', (clause) => {
    expect(TEST_SPEC).toContain(clause)
  })

  it('T-065 IF-1 hands the picture beneath as keyed pieces and a shift', () => {
    expect(unbroken(specTable('T-065').rows.find((row) => row.id === 'IF-1')?.cells.join(' ') ?? '')).toContain('平行移動の量は、文書の座標の断片を動かす横と縦の 2 つの数である')
  })
})

// Spec: SCN-127, IMPS-2053, IMPS-2054, CA-1
describe('SCN-127 a scroll across, a scroll down, a pan and a zoom show the picture a rebuild shows', () => {
  const across = acrossPlaces()
  const last = across[across.length - 1] as ViewPlace
  const down = downPlaces(last)
  const panned: ViewPlace = { ...(down[down.length - 1] as ViewPlace), days: last.days - 1700 / 4 / DAY_WIDTH_PX }
  const zoomed: ViewPlace = { ...panned, dayWidthPx: DAY_WIDTH_PX * 1.25 }
  const places = [...across, ...down, panned, zoomed]
  const frames = framesOf(places)

  it('every frame shows the keys and, moved by the shift, the coordinates of the picture rebuilt at its view place', () => {
    expect(frames.length).toBeGreaterThan(60)
    frames.forEach(expectRebuiltPicture)
  })

  it('a frame that only moves the view keeps the pieces built before, until the drawn range would leave the built range', () => {
    let builds = 0
    for (const [at, frame] of frames.entries()) {
      const before = frames[at - 1]
      const isRebuilt = before === undefined || frame.shown.picture.still !== before.shown.picture.still
      if (isRebuilt) builds += 1
      const { reach } = frame.shown.picture
      expect(Math.abs(frame.shown.shift.x), `frame ${at}`).toBeLessThanOrEqual(reach.x)
      expect(Math.abs(frame.shown.shift.y), `frame ${at}`).toBeLessThanOrEqual(reach.y)
    }
    // Why: the first frame, one rebuild a lane width across, one a lane height down, and the zoom; never one a notch.
    expect(builds).toBeGreaterThanOrEqual(3)
    expect(builds).toBeLessThan(frames.length / 8)
  })

  it('a zoom rebuilds on the drawn range, with no shift', () => {
    const zoom = frames[frames.length - 1] as Frame
    expect(zoom.shown.picture.still).not.toBe(frames[frames.length - 2]?.shown.picture.still)
    expect(zoom.shown.shift).toEqual({ x: 0, y: 0 })
  })

  it('the ruler is not cut at the band: its pieces stand in no clip', () => {
    for (const frame of frames) {
      for (const piece of frame.shown.picture.pieces.filter((one) => one.layer === 'ruler')) expect(piece.clip).toBe('none')
    }
  })
})
