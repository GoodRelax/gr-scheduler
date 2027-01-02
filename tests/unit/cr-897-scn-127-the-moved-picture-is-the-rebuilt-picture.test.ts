// File: cr-897-scn-127-the-moved-picture-is-the-rebuilt-picture.test: CR-897 / SCN-127, IMPS-2053, IMPS-2054, CE-5, IF-1: the picture beneath moved by the view equals the picture rebuilt at that view.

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
import { heldDocumentOf } from '../fixtures/grs-json-file-document'

const MEASURING = heldDocumentOf(JSON.parse(readFileSync('tests/fixtures/measuring-document.json', 'utf8'))) as Document
const SCHEDULE = MEASURING.scheduleData
const TASK_GROUP_IDS = (SCHEDULE.taskGroups ?? []).map((one) => one.id)
const FULL_HD = { width: 1920, height: 1080, appHeaderHeight: 56, scrollbarThickness: 17, propertiesPanelWidthPx: 0 }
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

// Why: the pinned path puts a band of pinned task groups over the scrolling ones (FR-098), cut below it ('belowBand').
const PINNED: Partial<DocumentSettings> = { pinnedTaskGroupIds: [TASK_GROUP_IDS[3] as string, TASK_GROUP_IDS[10] as string] }

const settingsAt = (place: ViewPlace, extra: Partial<DocumentSettings> = {}): DocumentSettings => {
  const whole = Math.floor(place.days)
  return {
    ...MEASURING.documentSettings,
    ...extra,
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

// Summary: framesOf() shall run the shell's two holders over the view places, one frame each, as frame-run does.
const framesOf = (places: readonly ViewPlace[], extra: Partial<DocumentSettings> = {}): readonly Frame[] => {
  const drawnPictureAt = drawnPictureHoldOf()
  const beneathPictureAt = beneathPictureHoldOf()
  const selection = emptySelection()
  return places.map((place) => {
    const settings = settingsAt(place, extra)
    const regions = regionsFromScreen(FULL_HD, settings, 0)
    const drawn = drawnPictureAt({
      schedule: SCHEDULE, settings, regions, taskGroupControlsHeightPx: undefined, selection, dualCursor: null,
      delayDiagnosis: undefined, parentTaskFamilies: null, shownTaskUids: null,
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

interface ParsedPiece {
  readonly template: string
  readonly values: readonly number[]
  readonly moves: readonly ('x' | 'y' | null)[]
}

const ATTRIBUTE = /([\w:-]+)="([^"]*)"/g

// Why: the markup with each moving number put as '#', and those numbers with the move each takes, read in one pass.
const parse = (svg: string): ParsedPiece => {
  const values: number[] = []
  const moves: ('x' | 'y' | null)[] = []
  const template = svg.replace(ATTRIBUTE, (all, name: string, value: string) => {
    const movesHere = movesOf(name, value)
    if (movesHere === null) return all
    for (const [at, text] of (value.match(NUMBER) ?? []).entries()) {
      values.push(Number(text))
      moves.push(movesHere[at] ?? null)
    }
    return `${name}="${value.replace(NUMBER, '#')}"`
  })
  return { template, values, moves }
}

// Why: a held piece stands in many frames, and many a rebuilt piece has the markup of one built before, so each markup
// is read once; each frame read it again, and the reading took most of the case's time.
const PARSED = new Map<string, ParsedPiece>()
const parsedOf = (svg: string): ParsedPiece => {
  const known = PARSED.get(svg)
  if (known !== undefined) return known
  const parsed = parse(svg)
  PARSED.set(svg, parsed)
  return parsed
}

// Summary: mismatchOf() shall name the first coordinate of a moved piece that, with the shift added, is not the rebuilt one.
const mismatchOf = (moved: PicturePiece, shift: PictureShift, rebuilt: PicturePiece): string | null => {
  const dx = moved.space === 'screen' ? 0 : shift.x
  const dy = moved.space === 'document' ? shift.y : 0
  // Why: the same markup with nothing to add holds each number to itself, so it matches without being read.
  if (dx === 0 && dy === 0 && moved.svg === rebuilt.svg) return null
  const before = parsedOf(moved.svg)
  const after = parsedOf(rebuilt.svg)
  if (before.template !== after.template) return `the piece's markup differs:\n${moved.svg}\n${rebuilt.svg}`
  for (const [at, value] of before.values.entries()) {
    const move = before.moves[at] ?? null
    const added = move === 'x' ? dx : move === 'y' ? dy : 0
    const other = after.values[at] ?? Number.NaN
    if (!(Math.abs(value + added - other) <= ALLOWED_PX)) return `number ${at} (${move ?? 'fixed'}): ${value} + ${added} is not ${other}`
  }
  return null
}

interface Lanes {
  readonly left: number
  readonly right: number
  readonly top: number
  readonly bottom: number
}

// Why: a task group's band and rule and the non-working shade span the built range (OD-6), so their ends follow the
// anchor; what the clip shows of them is held to the new picture instead (IMPS-2053, SCN-127).
const SPANS_BUILT_RANGE = /^ZO-7\|grid\|(task-group-.*-(band|rule)|non-working-days)$/

// Why: the box a piece's clip cuts it to; 'belowBand' is the lanes below the pinned band, 'none' cuts nothing.
const clipOf = (piece: PicturePiece, frame: Frame): Lanes | null => {
  const area = frame.inputs[4].taskGroupLanes
  const lanes = { left: area.x, right: area.x + area.width, top: area.y, bottom: area.y + area.height }
  if (piece.clip === 'none') return null
  return piece.clip === 'belowBand' ? { ...lanes, top: frame.inputs[2].scrollAreaY ?? area.y } : lanes
}

// Summary: visibleOf() shall give the part of a rect, a line or a run of bands its clip shows, moved by the shift, and null when the piece's shape is none of those, so it counts as shown.
const visibleOf = (piece: PicturePiece, shift: PictureShift, clip: Lanes): readonly number[] | null => {
  const dx = piece.space === 'screen' ? 0 : shift.x
  const dy = piece.space === 'document' ? shift.y : 0
  const number = (name: string): number => Number(new RegExp(` ${name}="([-\\d.]+)"`).exec(piece.svg)?.[1])
  const span = (from: number, to: number, low: number, high: number): readonly number[] => {
    const [start, end] = [Math.max(low, Math.min(from, to)), Math.min(high, Math.max(from, to))]
    return end > start || (end === start && from === to) ? [start, end] : []
  }
  const box = (left: number, right: number, top: number, bottom: number): readonly number[] => {
    const across = span(left + dx, right + dx, clip.left, clip.right)
    const down = span(top + dy, bottom + dy, clip.top, clip.bottom)
    return across.length === 0 || down.length === 0 ? [] : [...across, ...down]
  }
  if (piece.svg.startsWith('<rect')) return box(number('x'), number('x') + number('width'), number('y'), number('y') + number('height'))
  if (piece.svg.startsWith('<line')) return box(number('x1'), number('x2'), number('y1'), number('y2'))
  const runs = [...piece.svg.matchAll(/M(-?[\d.]+) (-?[\d.]+) H(-?[\d.]+) V(-?[\d.]+)/g)]
  if (runs.length === 0) return null
  return runs.flatMap((run) => box(Number(run[1]), Number(run[3]), Number(run[2]), Number(run[4])))
}

// Why: SCN-127 counts the pieces with a part inside their clip; a piece wholly outside it shows nothing (IMPS-2053).
const shownKeysOf = (picture: BeneathPicture, shift: PictureShift, frame: Frame): ReadonlyMap<string, PicturePiece> =>
  new Map(picture.pieces.filter((one) => {
    const clip = clipOf(one, frame)
    const visible = clip === null ? null : visibleOf(one, shift, clip)
    return visible === null || visible.length > 0
  }).map((one) => [one.key, one]))

// Summary: differencesOf() shall name each shown piece of a frame whose layer, clip or place is not the rebuilt piece's.
const differencesOf = (frame: Frame, shown: ReadonlyMap<string, PicturePiece>, fresh: ReadonlyMap<string, PicturePiece>): readonly string[] => {
  const atAnchor = { x: 0, y: 0 }
  const differences: string[] = []
  for (const [key, piece] of shown) {
    const other = fresh.get(key) as PicturePiece
    // Why: a task pulled this frame is built on the screen (IMPS-2038), the rebuild holds it in the document; the place is the same.
    if (piece.layer !== other.layer || piece.clip !== other.clip) {
      differences.push(`${key}: layer ${piece.layer}, clip ${piece.clip} is not layer ${other.layer}, clip ${other.clip}`)
      continue
    }
    const clip = clipOf(piece, frame)
    if (SPANS_BUILT_RANGE.test(key) && clip !== null) {
      const shownPart = visibleOf(piece, frame.shown.shift, clip) ?? []
      const freshPart = visibleOf(other, atAnchor, clip) ?? []
      const isSame = shownPart.length === freshPart.length &&
        shownPart.every((value, index) => Math.abs(value - (freshPart[index] ?? Number.NaN)) <= ALLOWED_PX)
      if (!isSame) differences.push(`${key}: the part shown ${shownPart.join(' ')} is not ${freshPart.join(' ')}`)
      continue
    }
    const mismatch = mismatchOf(piece, frame.shown.shift, other)
    if (mismatch !== null) differences.push(`${key}: ${mismatch}`)
  }
  return differences
}

// Summary: expectRebuiltPicture() shall hold a shown frame to the picture built afresh at that frame's view place.
// Why: one expect a frame, not one a piece: about 940 pieces a frame made the expects alone take longer than the
// comparing; the pieces compared and the tolerance are the same, and the message still names each piece that differs.
const expectRebuiltPicture = (frame: Frame, at: number): void => {
  // Why: SCN-127 compares with the picture built afresh at this frame's view place, nothing held.
  const rebuilt = beneathPictureFromSchedule(frame.inputs, null)
  const shown = shownKeysOf(frame.shown.picture, frame.shown.shift, frame)
  const fresh = shownKeysOf(rebuilt, { x: 0, y: 0 }, frame)
  expect([...shown.keys()].sort(), `frame ${at}: the keys shown`).toEqual([...fresh.keys()].sort())
  const differences = differencesOf(frame, shown, fresh)
  // Why: the count and the first five, so a broken run names the pieces in a message that can be read.
  expect({ count: differences.length, first: differences.slice(0, 5) }, `frame ${at}: the pieces that differ from the rebuilt ones`).toEqual({ count: 0, first: [] })
}

// Why: one wheel notch moves 90 px; the lanes of a Full HD screen are about 1700 px wide and 990 px high.
const STEP_PX = 90

const acrossPlaces = (): readonly ViewPlace[] => {
  const pxPerDay = DAY_WIDTH_PX
  const regions = regionsFromScreen(FULL_HD, settingsAt({ days: 0, topAt: 0, percent: 0 }), 0)
  const steps = Math.ceil((regions.taskGroupLanes.width * 1.5) / STEP_PX) + 2
  return Array.from({ length: steps }, (_none, at) => ({ days: (at * STEP_PX) / pxPerDay, topAt: 0, percent: 0 }))
}

// Why: half a task group a notch, through more than one and a half screen heights of task groups.
const downPlaces = (from: ViewPlace): readonly ViewPlace[] =>
  Array.from({ length: 48 }, (_none, at) => ({ ...from, topAt: Math.floor(at / 2), percent: (at % 2) * 50 }))

// Spec: SCN-127
describe('SCN-127 the manuscript the cases below are driven by', () => {
  it.each([
    '切り抜きの中に見える部分を持つ断片の鍵の集合を、そのフレームの表示位置で下の絵を新しく組んだときと同じにする',
    '見せる断片の各座標に平行移動の量を足した値を、組み直した断片の同じ座標と 0.01 px 以内で一致させる',
    '描く範囲が組む範囲の外へ出るフレームの前に、組む範囲を組み直す',
    '送る間のほかのフレームで、表 T-743 の `IMPS-2053` がフレームごとに組むと挙げる断片のほかを組み直さない',
    '目盛の帯の右端を越えるラベルを、目盛の帯の右端で切らない',
  ])('08-10-test.md holds %s', (clause) => {
    expect(TEST_SPEC).toContain(clause)
  })

  it('T-065 IF-1 hands the picture beneath as keyed pieces and a shift', () => {
    expect(unbroken(specTable('T-065').rows.find((row) => row.id === 'IF-1')?.cells.join(' ') ?? '')).toContain('平行移動の量は、文書の座標の断片を動かす横と縦の 2 つの数である')
  })
})

// Spec: SCN-127, IMPS-2053, IMPS-2054, CE-5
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

  // Spec: SCN-117
  it('SCN-117 a frame that only moves the view keeps the pieces built before, until the drawn range would leave the built range', () => {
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
    expect(zoom.shown.picture.reach).toEqual({ x: 0, y: 0 })
  })

  it('the first frame, with nothing held, builds on the built range (IMPS-2082)', () => {
    const area = (frames[0] as Frame).inputs[4].taskGroupLanes
    expect((frames[0] as Frame).shown.picture.reach).toEqual({ x: area.width, y: area.height })
  })

  // Why: the pinned frames run once, as the frames above do; each scene is held to the rebuild in a case of its own, so
  // no one case carries all 109 rebuilds. The places, the one run through them and the comparing are unchanged.
  const back = Array.from({ length: 30 }, (_none, at) => ({ ...(down[down.length - 1] as ViewPlace), days: last.days - (at * STEP_PX) / DAY_WIDTH_PX }))
  const pinned = framesOf([...across, ...down, ...back], PINNED)
  const pinnedScenes: readonly (readonly [string, number, number])[] = [
    ['across', 0, across.length],
    ['down', across.length, across.length + down.length],
    ['back', across.length + down.length, pinned.length],
  ]

  it('with two task groups pinned, the picture has a scroll clip and pieces cut below the band', () => {
    expect(pinned[0]?.shown.picture.scrollClipId).not.toBeNull()
    expect(pinned.some((frame) => frame.shown.picture.pieces.some((one) => one.clip === 'belowBand'))).toBe(true)
  })

  it.each(pinnedScenes)('with two task groups pinned, every frame %s shows the picture built afresh', (_scene, from, to) => {
    expect(to).toBeGreaterThan(from)
    pinned.slice(from, to).forEach((frame, at) => expectRebuiltPicture(frame, from + at))
  })

  it('the ruler is not cut at the band: its pieces stand in no clip', () => {
    for (const frame of frames) {
      for (const piece of frame.shown.picture.pieces.filter((one) => one.layer === 'ruler')) expect(piece.clip).toBe('none')
    }
  })
})
