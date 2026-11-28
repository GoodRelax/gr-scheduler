// CR-559: comment box bundles, the anchor handle, the LF-17 corner and the five look columns.

import { readRepoFile } from '../spec-files'
import { join } from 'node:path'

import { afterEach, describe, expect, it } from 'vitest'

import { documentFromJson } from '../../src/adapter/document-codec/json-codec'
import type { HumanInput, PointerInput, PointerPhase } from '../../src/adapter/input-command-translator/input-command-translator'
import displayWords from '../../src/adapter/screen-renderer/display-words.json'
import type { Notice, ScreenPart, ScreenSurface, ScreenView } from '../../src/adapter/screen-renderer/screen-renderer'
import type { Document } from '../../src/entity/document-model/document/document'
import { blankTaskStyle } from '../../src/entity/document-model/schedule/schedule'
import { grabSizesOf, itemAtPointer, type Hit } from '../../src/entity/layout-engine/item-hit-area/item-hit-area'
import {
  leaderOf,
  type CommentGeometry,
  type Point,
} from '../../src/entity/layout-engine/schedule-geometry/schedule-geometry'
import type { ScreenRect } from '../../src/entity/layout-engine/screen-regions/screen-regions'
import { frameLoop, type FrameEnvironment, type FrameLoop, type ScreenWiring } from '../../src/framework/single-html-shell/frame-loop'
import { pointerImageOf, pointerRowOf } from '../../src/framework/single-html-shell/pointer-shape'
import { editAnnotation } from '../../src/use-case/edit-document/edit-annotation'
import { specTable, unbroken } from '../contract/spec-table'
import { boxOfBar } from './cr-430-bench'
import { DEFAULT_DISPLAY_RATIO } from '../fixtures/display-scale'

const SPEC = join(process.cwd(), 'docs', 'spec')
const REQUIREMENTS = unbroken(readRepoFile(join(SPEC, '01-04-requirements.md'), 'utf8').replace(/\r\n/g, '\n'))
const DESIGN = unbroken(readRepoFile(join(SPEC, '05-07-design.md'), 'utf8').replace(/\r\n/g, '\n'))
const DOCUMENT_COMMANDS = readRepoFile(join(SPEC, '_assets', 'tbl-document-commands.md'), 'utf8').replace(/\r\n/g, '\n')

// Spec: T-023d
const BODY_OR_LEADER_MOVES_ALONE =
  '本体（本文の箱の全体）か引出し線（線から左右へ `_assets/tbl-settings.md` の 表 T-206 の `S-291`）を掴んで引いたとき、`GRS` は、本文の箱だけを引いた量だけ動かし、線先の日とタスクグループを今のままにすること。'
const ONE_BUNDLE =
  '`GRS` は、`IMPS-1538` の動きを、`_assets/tbl-document-commands.md` の 表 T-108 の `CM-109` の `bodyOffsetPx`（ずれ）だけで書くこと（`leaderTarget`（線先）は書かない）。'
const BODY_NO_TASK_GROUP =
  '線先を引いて離した位置の下に描かれたタスクグループが無いとき、`GRS` は、本文の箱と線先のどちらも動かさず、表 T-233 の `RS-44` を運ぶこと。'
const ANCHOR_MOVES_ALONE =
  '線先（線先から 表 T-206 の `S-292`）を掴んで引いたとき、`GRS` は、線先だけを動かし、本文の箱を画面の上で動かさないこと。'
const ONE_UNDO = '`GRS` は、`IMPS-1541` の束を、1 度の取り消し（`FR-031`）で 2 つとも戻すこと。'
const HANDLE_WHILE_SELECTED =
  'コメントボックスを選んでいる間（表 T-023c の `SL-8`）、`GRS` は、線先に四角の印を描き、線先を掴めることを示すこと。'
const HANDLE_SHAPE =
  '`GRS` は、線先の印を、線先の点を中心とする一辺 `_assets/tbl-settings.md` の 表 T-206 の `S-376` の正方形とし、中を `_assets/tbl-settings.md` の 表 T-236 の `S-146`、縁を 表 T-236 の `S-151`、縁の太さを 表 T-206 の `S-174` で描くこと。'
const HANDLE_NOT_SCALED = '`GRS` は、線先の印に倍率を掛けないこと。'
const HANDLE_AT_ZO_10 = '`GRS` は、線先の印の重ね順を 表 T-020 の `ZO-10` とすること。'
const NO_HANDLE_UNSELECTED = '`GRS` は、選んでいないコメントボックスの線先に印を描かないこと。'
const HANDLE_KEEPS_THE_REACH = '`GRS` は、線先を、選んでいてもいなくても `S-292` で応えさせること（線先の印は掴み代を変えない）。'
const BODY_DOES_NOT_PASS_THROUGH =
  '`GRS` は、本文の箱の中を素通しにせず、塗りの透過率（`_assets/fig-erd-detail.md` の `AT-151`、`FR-019`）によらず本体として応えさせること。'
// Spec: FR-106
const FR_106_ANCHOR =
  '`GRS` は、コメントボックスの線先の掴み代（表 T-023d の `GR-14`、`_assets/tbl-settings.md` の 表 T-206 の `S-292`）では、表 T-269 の `PK-11` にすること。'
// Spec: FR-019
const LEADER_ONE_CORNER =
  '`GRS` は、留めた点と、本文の箱の 4 隅のうち `05-07-design.md` の 表 T-221 の `LF-17` が選ぶ 1 隅とを、1 本の線で結んで引出しを描くこと。'
// Spec: IMPS-853
const NULLS_DRAW_DEFAULTS =
  '太さと透過率の列が `null` のとき、`GRS` は、`IMPS-845` の 1 文目と同じく、表 T-217 の同じ列の既定で描くこと。色の 3 列が `null` のとき、`GRS` は、線を注記の色（`_assets/tbl-settings.md` の 表 T-236 の `S-312`）、塗りを地の色（表 T-236 の `S-146`）、字を文字の色（表 T-236 の `S-147`）で描くこと。字の大きさの列（`AT-168`）が `null` のとき、`GRS` は、表 T-217 の `S-624` の既定で描くこと。'
const PLACED_WITH_NULLS = 'コメントボックスを置くとき（`_assets/tbl-document-commands.md` の 表 T-108 の `CM-46`）、`GRS` は、6 列を `null` とすること。'
const ONE_COLOR_ONE_WIDTH = '`GRS` は、枠と引出し線を 1 つの色と 1 つの太さで描くこと。'
// Spec: IMPS-854
const WIDTH_NOT_SCALED = '`GRS` は、線の太さに倍率を掛けないこと。'
const FILL_RULE =
  '`GRS` は、本文の箱の中を、`CommentBox.fillColor`（`AT-150`）の色の塗りの値で、不透明度を 1 − `AT-151` ÷ 100 として塗ること'
const STROKE_RULE = '`GRS` は、本文の箱の枠と引出し線を、`CommentBox.strokeColor`（`AT-148`）の色の縁の値で描くこと'
const TEXT_RULE = '`GRS` は、本文の字を、`CommentBox.textColor`（`AT-152`）の色の縁の値で描くこと'
// Spec: IMPS-855
const FILL_ONLY = '`GRS` は、透過率を塗りにだけ掛け、枠・引出し線・字には掛けないこと。'
const NO_TRANSPARENT_LINE_OR_TEXT = '`GRS` は、コメントボックスの線の色と字の色に透明を選ばせないこと。'
// Spec: IMPS-856
const FILL_MAY_BE_TRANSPARENT = '`GRS` は、塗りに透明を選ばせてもよい。'
// Spec: IMPS-836
// Why: the clamp on read is gone; an out-of-range document is refused on open (JDG-4120).
const OUT_OF_RANGE_NOT_OPENED =
  'もし 表 T-217 の数値の列（`AT-122` ・ `AT-145` ・ `AT-147` ・ `AT-149` ・ `AT-151`）が 表 T-217 の下限と上限の外の値を持つ `GRS JSON` を開こうとした場合、`GRS` は文書を開かず、表 T-233 の `RS-25` で拒むこと。'
const OUT_OF_RANGE_REFUSED =
  '`GRS` は、同じ範囲の外の値を置く命令（表 T-108 の `CM-109` ・ `CM-110`）を拒むこと。'
// Spec: LF-17
const LF_17_SIDE = '横は、留めた点（`LF-15`）が本文の箱の横の中点より右に在れば右、そうでなければ左の隅とする。'
const LF_17_UPDOWN = '縦は、留めた点が箱の縦の中点より上に在れば上、そうでなければ下の隅とする。'
const LF_17_TIE = '⭐ 中点に等しいときは左と下を採る'
const LF_17_INSIDE = '⭐ 留めた点が本文の箱の中（縁を含む）に在るときは、引出し線を描かない'
const LF_17_HANDLE_INSIDE = '⚠️ 線先の印（同書の 表 T-023d の結び）はそのときも描く'
const MISSING_COLUMNS_READ_AS_NULL =
  '`AT-148` 〜 `AT-152` と `AT-168` の列を持たない `CommentBox` の項に、欠けている列を `null` として足すこと。'
// Spec: IMPS-1309
const WHATEVER_THE_VERSION = '`GRS` は、欠けている列を形式の版（`FR-073`）によらずに足すこと。'
const SILENTLY = '`GRS` は、欠けている列を足したことを通知しないこと。'

// Why: setCommentBoxStrokeColor .. setCommentBoxTextColor are folded into editCommentBox (CM-109; commands-map.md, JDG-3267): its set names the line,
// the fill and the text color as /style/stroke, /style/fill and /style/font/color.
const CM_109_ROW = ['CM-109', 'editCommentBox'] as const
const CM_109_STYLE_POINTERS = ['/style/stroke', '/style/fill', '/style/font/color'] as const

const cellOf = (table: string, row: string, heading: string): string => {
  const found = specTable(table).rows.find((one) => one.id === row)
  if (found === undefined) throw new Error(`table ${table} has no row ${row}`)
  const cell = found.by[heading]
  if (cell === undefined) throw new Error(`table ${table} has no column ${heading}`)
  return cell
}

const oneNumberIn = (cell: string, what: string): number => {
  const numbers = cell.replace(/`/g, '').match(/-?\d+(?:\.\d+)?/g) ?? []
  if (numbers.length !== 1) throw new Error(`${what} does not hold one number: ${cell}`)
  return Number(numbers[0])
}

const t206 = (row: string): number => oneNumberIn(cellOf('T-206', row, '既定'), row)
const S_291 = t206('S-291')
const S_292 = t206('S-292')
const S_376 = t206('S-376')
const S_174 = t206('S-174')

interface Bounds {
  readonly fallback: number
  readonly low: number
  readonly high: number
}

const t217 = (row: string): Bounds => ({
  fallback: oneNumberIn(cellOf('T-217', row, '既定'), `${row} 既定`),
  low: oneNumberIn(cellOf('T-217', row, '下限'), `${row} 下限`),
  high: oneNumberIn(cellOf('T-217', row, '上限'), `${row} 上限`),
})
const S_374 = t217('S-374')
const S_375 = t217('S-375')

// Why: a palette name is drawn with the value table T-294 holds for it, in whichever theme is drawn (CV-6).
const paletteValues = (spelling: string, kind: '塗り' | '縁'): readonly string[] => {
  const row = specTable('T-294').rows.find((one) => one.by['保存する綴り'] === `\`${spelling}\``)
  if (row === undefined) throw new Error(`table T-294 has no spelling ${spelling}`)
  return [row.by[`明るいテーマの${kind}`] ?? '', row.by[`暗いテーマの${kind}`] ?? ''].map((one) => one.replace(/`/g, '').toLowerCase())
}

// Why: a T-236 color may carry the theme hue H, so it is read as a pattern with H any whole number.
const themeColorPattern = (row: string): RegExp => {
  const cells = [cellOf('T-236', row, '明るいテーマ'), cellOf('T-236', row, '暗いテーマ')].map((one) =>
    one.replace(/`/g, '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\bH\b/, '\\d+(?:\\.\\d+)?'),
  )
  return new RegExp(`^(?:${cells.join('|')})$`, 'i')
}

const environmentShapeOf = (pk: string): string => {
  const found = /`([a-z-]+)`/.exec(cellOf('T-269', pk, '形'))
  if (found === null) throw new Error(`table T-269 row ${pk} names no environment shape`)
  return found[1] ?? ''
}

const RS_44_WORDS = ((): string => {
  const reasons = (displayWords as unknown as { reasons: { specTableRowId: string; text: { en: string } }[] }).reasons
  const found = reasons.find((one) => one.specTableRowId === 'RS-44')
  if (found === undefined) throw new Error('the dictionary holds no row RS-44')
  return found.text.en
})()

const TEMPLATE = JSON.parse(
  readRepoFile(join(process.cwd(), 'src', 'framework', 'single-html-shell', 'startup-template.json'), 'utf8'),
) as Record<string, Record<string, unknown>>

const LETTERS = ['A', 'B', 'C', 'D', 'E', 'F'] as const
type Letter = (typeof LETTERS)[number]
const ROW: Readonly<Record<Letter, string>> = Object.fromEntries(
  LETTERS.map((letter, index) => [letter, `3a000000-0000-4000-8000-00000000000${String(index + 1)}`]),
) as Record<Letter, string>
const LETTER_OF: Readonly<Record<string, string>> = Object.fromEntries(LETTERS.map((letter) => [ROW[letter], letter]))

const NOTE_ID = '3c000000-0000-4000-8000-000000000001'
const OTHER_NOTE_ID = '3c000000-0000-4000-8000-000000000002'

const day = (d: number): string => `2026-04-${String(d).padStart(2, '0')}T00:00:00`
const dayOf = (stored: unknown): number => Number(String(stored).slice(8, 10))
const PX_PER_DAY_AT_1X = 20 / DEFAULT_DISPLAY_RATIO

const ANCHOR_DAY = 10
const ANCHOR_TASK_GROUP: Letter = 'E'

interface NoteSpec {
  readonly id?: string
  readonly anchorDay?: number
  readonly anchorTaskGroup?: Letter
  readonly dx?: number
  readonly dy?: number
  readonly text?: string
  readonly strokeColor?: string | null
  readonly strokeWidthPx?: number | null
  readonly fillColor?: string | null
  readonly fillTransparencyPercent?: number | null
  readonly textColor?: string | null
  // Why: a beta note may hold no stroke at all (no outline, no leader line; SCH CommentBoxStyle).
  readonly withoutStroke?: boolean
}

interface Fixture {
  readonly notes?: readonly NoteSpec[]
  readonly withTasks?: boolean
  readonly zoomFactor?: number
}

// Why: the beta CommentBox (CR-851): the anchor is a free-point leaderTarget (dateTime, taskGroupId, the band offset
// 50 for the alpha null), the look is style.stroke / style.fill / style.font. A spec column written as the alpha
// column reads as the converter writes it (tools/grs-json-converter/MAPPING.md, R7): a null color is the theme, a
// null width S-374, a null transparency is the S-375 default opacity, any other opacity is 100 - transparency, transparent fill is the theme at 0.
const THEME = { type: 'theme' } as const
const S_624 = t217('S-624')

const colorOf = (color: string | null | undefined): Record<string, unknown> => {
  if (color == null || color === 'transparent') return THEME
  const custom = /^(#[0-9a-fA-F]{6})?\/(#[0-9a-fA-F]{6})?$/.exec(color)
  if (custom !== null) {
    return {
      type: 'custom',
      ...(custom[1] === undefined ? {} : { light: { hexColor: custom[1].toLowerCase() } }),
      ...(custom[2] === undefined ? {} : { dark: { hexColor: custom[2].toLowerCase() } }),
    }
  }
  return { type: 'palette', name: color }
}

const strokeOf = (strokeColor: string | null | undefined, strokeWidthPx: number | null | undefined): Record<string, unknown> => ({
  color: colorOf(strokeColor),
  opacityPercent: 100,
  widthPx: strokeWidthPx ?? S_374.fallback,
})

const fillOf = (fillColor: string | null | undefined, fillTransparencyPercent: number | null | undefined): Record<string, unknown> =>
  fillColor === 'transparent'
    ? { color: THEME, opacityPercent: 0 }
    : { color: colorOf(fillColor), opacityPercent: fillTransparencyPercent == null ? S_375.fallback : 100 - fillTransparencyPercent }

const fontOf = (textColor: string | null | undefined): Record<string, unknown> => ({ color: colorOf(textColor), sizePx: S_624.fallback })

const noteRecord = (spec: NoteSpec): Record<string, unknown> => ({
  id: spec.id ?? NOTE_ID,
  text: spec.text ?? 'Note',
  style: {
    fill: fillOf(spec.fillColor, spec.fillTransparencyPercent),
    ...(spec.withoutStroke === true ? {} : { stroke: strokeOf(spec.strokeColor, spec.strokeWidthPx) }),
    font: fontOf(spec.textColor),
  },
  leaderTarget: {
    type: 'freePoint',
    dateTime: day(spec.anchorDay ?? ANCHOR_DAY),
    taskGroupId: ROW[spec.anchorTaskGroup ?? ANCHOR_TASK_GROUP],
    taskGroupTopOffsetPercent: 50,
  },
  bodyOffsetPx: { dx: spec.dx ?? 60, dy: spec.dy ?? -60 },
})

// Why: one plain Task per task group from day 2 to day 28, so every band has a drawn shape under the note.
const taskOf = (uid: number): Record<string, unknown> => ({
  uid,
  siblingIndex: uid - 1,
  start: day(2),
  finish: day(28),
  milestone: false,
  percentComplete: 0,
  grs: { style: blankTaskStyle(false), taskGroupId: ROW[LETTERS[uid - 1]!] },
})

function fixtureDocument(fixture: Fixture = {}): Document {
  const template = structuredClone(TEMPLATE)
  const schedule = template['scheduleData'] as Record<string, unknown>
  const withTasks = fixture.withTasks === true
  const notes = (fixture.notes ?? [{}]).map(noteRecord)
  return {
    '$schema': template['$schema'],
    schemaVersionUtc: template['schemaVersionUtc'],
    documentStamp: template['documentStamp'],
    documentSettings: {
      ...(template['documentSettings'] as Record<string, unknown>),
      // Why: the beta day width is drawn as stored (no display ratio, unlike alpha zoomX x S-1), so it is the drawn width.
      dayWidthPx: PX_PER_DAY_AT_1X * DEFAULT_DISPLAY_RATIO * (fixture.zoomFactor ?? 1),
      scrollPosition: {
        type: 'fixed',
        leftEdgeDay: '2026-04-01',
        leftEdgeDayOffsetPercent: 0,
        topEdgeTaskGroupId: ROW.A,
        topEdgeTaskGroupOffsetPercent: 0,
      },
    },
    scheduleData: {
      scheduleDataTimeZone: schedule['scheduleDataTimeZone'],
      sourceFormat: 'grs',
      highestIssuedUid: 100,
      project: schedule['project'],
      calendars: schedule['calendars'],
      ...(withTasks ? { tasks: LETTERS.map((_, index) => taskOf(index + 1)) } : {}),
      taskGroups: LETTERS.map((letter, siblingIndex) => ({
        id: ROW[letter],
        name: `task group ${letter}`,
        siblingIndex,
        style: { color: THEME },
      })),
      ...(notes.length === 0 ? {} : { commentBoxes: notes }),
    },
  } as unknown as Document
}

const SCREEN: FrameEnvironment = { width: 1200, height: 700, appHeaderHeight: 0, scrollbarThickness: 0 }

const realRaf = (globalThis as Record<string, unknown>)['requestAnimationFrame']

afterEach(() => {
  if (realRaf === undefined) delete (globalThis as Record<string, unknown>)['requestAnimationFrame']
  else (globalThis as Record<string, unknown>)['requestAnimationFrame'] = realRaf
})

interface Stage {
  readonly loop: FrameLoop
  send(input: HumanInput): void
  noticeTexts(): readonly string[]
  lastSvg(): string
}

function stageOf(document: Document): Stage {
  const waiting: ((time: number) => void)[] = []
  ;(globalThis as Record<string, unknown>)['requestAnimationFrame'] = (callback: (time: number) => void): number =>
    waiting.push(callback)
  const drain = (): void => {
    for (let turn = 0; turn < 8 && waiting.length > 0; turn += 1) {
      for (const callback of waiting.splice(0, waiting.length)) callback(turn)
    }
  }
  const views: ScreenView[] = []
  const surface: ScreenSurface = {
    showScreenView: (view) => {
      views.push(view)
    },
    readFieldCommit: () => null,
    readScreenPartAt: (): ScreenPart | null => null,
  }
  const wiring: ScreenWiring = { surface, language: 'en' }
  let svg = ''
  const loop = frameLoop({ showSvg: (drawn: string) => void (svg = drawn) } as never, document, SCREEN, wiring)
  drain()
  return {
    loop,
    send: (input) => {
      loop.receiveInput(input)
      drain()
    },
    noticeTexts: () => (views[views.length - 1]?.notices ?? []).map((one: Notice) => one.text),
    lastSvg: () => svg,
  }
}

const stage = (fixture: Fixture = {}): Stage => stageOf(fixtureDocument(fixture))

const NO_MODIFIERS = { ctrl: false, shift: false, alt: false, meta: false }

const pointer = (phase: PointerPhase, at: Point): PointerInput => ({
  kind: 'pointer',
  phase,
  button: 'left',
  x: at.x,
  y: at.y,
  modifiers: { ...NO_MODIFIERS },
  clickCount: 1,
})

const undo = (built: Stage): void => built.send({ kind: 'key', key: 'Z', modifiers: { ...NO_MODIFIERS, ctrl: true } })

const valuesOf = (loop: FrameLoop) => {
  const values = loop.current()
  if (values === null) throw new Error('the loop has run no frame')
  return values
}

const drawnNote = (loop: FrameLoop, id: string = NOTE_ID): CommentGeometry => {
  const found = valuesOf(loop).geometry.commentBoxes.find((one) => one.id === id)
  if (found === undefined) throw new Error(`the frame drew no comment box ${id}`)
  return found
}

const taskGroupBand = (loop: FrameLoop, letter: Letter): { readonly y: number; readonly height: number } => {
  const found = valuesOf(loop).layout.taskGroups.find((one) => one.taskGroupId === ROW[letter])
  if (found === undefined) throw new Error(`the frame drew no task group ${letter}`)
  return found
}

const taskGroupStep = (loop: FrameLoop): number => taskGroupBand(loop, 'D').y - taskGroupBand(loop, 'C').y
const pxPerDay = (loop: FrameLoop): number => valuesOf(loop).layout.pxPerDay

const hitAt = (loop: FrameLoop, at: Point): Hit | null => itemAtPointer(valuesOf(loop).geometry, at.x, at.y, grabSizesOf())

const storedNote = (loop: FrameLoop, id: string = NOTE_ID): Record<string, unknown> => {
  const found = (loop.document().scheduleData.commentBoxes as unknown as readonly Record<string, unknown>[]).find(
    (one) => one['id'] === id,
  )
  if (found === undefined) throw new Error(`the document has no comment box ${id}`)
  return structuredClone(found)
}

const anchorText = (loop: FrameLoop): string => {
  const stored = storedNote(loop)['leaderTarget'] as Record<string, unknown>
  return `${dayOf(stored['dateTime'])} ${LETTER_OF[String(stored['taskGroupId'])] ?? String(stored['taskGroupId'])}`
}

function drag(built: Stage, from: Point, dx: number, dy: number): void {
  built.send(pointer('down', from))
  built.send(pointer('move', { x: from.x + dx / 2, y: from.y + dy / 2 }))
  built.send(pointer('move', { x: from.x + dx, y: from.y + dy }))
  built.send(pointer('up', { x: from.x + dx, y: from.y + dy }))
}

function dragInSteps(built: Stage, from: Point, dx: number, dy: number, steps: number): void {
  built.send(pointer('down', from))
  for (let step = 1; step <= steps; step += 1) {
    built.send(pointer('move', { x: from.x + (dx * step) / steps, y: from.y + (dy * step) / steps }))
  }
  built.send(pointer('up', { x: from.x + dx, y: from.y + dy }))
}

function click(built: Stage, at: Point): void {
  built.send(pointer('down', at))
  built.send(pointer('up', at))
}

const centerOf = (box: ScreenRect): Point => ({ x: box.x + box.width / 2, y: box.y + box.height / 2 })

interface Tag {
  readonly text: string
  readonly at: number
}

const escaped = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

const tagsOf = (svg: string, element: string, figure: RegExp): readonly Tag[] =>
  [...svg.matchAll(new RegExp(`<${element}\\b[^>]*>`, 'g'))]
    .filter((one) => figure.test(/data-figure="([^"]*)"/.exec(one[0])?.[1] ?? ''))
    .map((one) => ({ text: one[0], at: one.index ?? 0 }))

const attributeOf = (tag: string, name: string): string | null => new RegExp(`\\s${name}="([^"]*)"`).exec(tag)?.[1] ?? null
const numberAttribute = (tag: string, name: string): number => Number(attributeOf(tag, name) ?? Number.NaN)

// Why: the layer an element sits in is the last data-zo opened before it in the drawn text.
const layerOf = (svg: string, at: number): string | null => {
  const opened = [...svg.slice(0, at).matchAll(/data-zo="([^"]+)"/g)]
  return opened.length === 0 ? null : (opened[opened.length - 1]![1] ?? null)
}

const BODY_FIGURE = (id: string = NOTE_ID): RegExp => new RegExp(`^comment-${escaped(id)}$`)
const LEADER_FIGURE = (id: string = NOTE_ID): RegExp => new RegExp(`^comment-${escaped(id)}-leader$`)
const LINE_FIGURE = (id: string = NOTE_ID): RegExp => new RegExp(`^comment-${escaped(id)}-line-\\d+$`)
const HANDLE_FIGURE = (id: string = NOTE_ID): RegExp => new RegExp(`^comment-${escaped(id)}-handle$`)

const bodyTag = (svg: string, id: string = NOTE_ID): string => {
  const found = tagsOf(svg, 'rect', BODY_FIGURE(id))
  expect(found, 'the picture draws one comment body').toHaveLength(1)
  return found[0]!.text
}

const leaderTags = (svg: string, id: string = NOTE_ID): readonly Tag[] => tagsOf(svg, 'line', LEADER_FIGURE(id))

const endsOf = (tag: string): readonly Point[] => [
  { x: numberAttribute(tag, 'x1'), y: numberAttribute(tag, 'y1') },
  { x: numberAttribute(tag, 'x2'), y: numberAttribute(tag, 'y2') },
]

const near = (a: Point, b: Point, within = 0.05): boolean => Math.abs(a.x - b.x) <= within && Math.abs(a.y - b.y) <= within

const CORNERS = {
  'top-left': (b: ScreenRect): Point => ({ x: b.x, y: b.y }),
  'top-right': (b: ScreenRect): Point => ({ x: b.x + b.width, y: b.y }),
  'bottom-left': (b: ScreenRect): Point => ({ x: b.x, y: b.y + b.height }),
  'bottom-right': (b: ScreenRect): Point => ({ x: b.x + b.width, y: b.y + b.height }),
} as const
type CornerName = keyof typeof CORNERS

// Why: the leader joins two points; the order it lists them in is not the specification's.
const expectJoins = (ends: readonly Point[] | null, anchor: Point, corner: Point, what: string): void => {
  expect(ends, `${what}: no leader`).not.toBeNull()
  expect(ends!.length, `${what}: the leader is not one straight line`).toBe(2)
  const [a, b] = ends!
  const joins = (near(a!, anchor) && near(b!, corner)) || (near(a!, corner) && near(b!, anchor))
  expect(joins, `${what}: the leader joins (${a!.x}, ${a!.y}) and (${b!.x}, ${b!.y}), not the anchor and the corner`).toBe(true)
}

describe('CR-559 premises: the clauses these cases read, and the fixture they stand on', () => {
  it('T-023d, FR-106 and FR-019 still say it, word for word', () => {
    for (const clause of [
      BODY_OR_LEADER_MOVES_ALONE,
      ONE_BUNDLE,
      BODY_NO_TASK_GROUP,
      ANCHOR_MOVES_ALONE,
      '`GRS` は、`IMPS-1540` の動きを、`CM-50` で線先を、`CM-51` で置き直した線先を描く点から押したときの本文の箱の左下隅までのずれを、1 つの束にして書くこと。',
      ONE_UNDO,
      HANDLE_WHILE_SELECTED,
      HANDLE_SHAPE,
      HANDLE_NOT_SCALED,
      HANDLE_AT_ZO_10,
      NO_HANDLE_UNSELECTED,
      HANDLE_KEEPS_THE_REACH,
      BODY_DOES_NOT_PASS_THROUGH,
      FR_106_ANCHOR,
      LEADER_ONE_CORNER,
      NULLS_DRAW_DEFAULTS,
      PLACED_WITH_NULLS,
      ONE_COLOR_ONE_WIDTH,
      WIDTH_NOT_SCALED,
      FILL_RULE,
      STROKE_RULE,
      TEXT_RULE,
      FILL_ONLY,
      NO_TRANSPARENT_LINE_OR_TEXT,
      FILL_MAY_BE_TRANSPARENT,
      OUT_OF_RANGE_NOT_OPENED,
      OUT_OF_RANGE_REFUSED,
    ]) {
      expect(REQUIREMENTS, 'the requirements lost a clause').toContain(clause)
    }
  })

  it('T-221 LF-17 and the loader paragraph of 05-07-design still say it, word for word', () => {
    const lf17 = DESIGN.split('\n').filter((line) => line.startsWith('| LF-17 |'))
    expect(lf17).toHaveLength(1)
    for (const clause of [LF_17_SIDE, LF_17_UPDOWN, LF_17_TIE, LF_17_INSIDE, LF_17_HANDLE_INSIDE]) {
      expect(lf17[0], 'LF-17 lost a clause').toContain(clause)
    }
    for (const clause of [MISSING_COLUMNS_READ_AS_NULL, WHATEVER_THE_VERSION, SILENTLY]) {
      expect(DESIGN, 'the design lost a clause').toContain(clause)
    }
  })

  it('T-108 holds CM-109 on CommentBox with the line, fill and text color pointers, and T-206 / T-217 give every value one number', () => {
    const [row, name] = CM_109_ROW
    expect(DOCUMENT_COMMANDS).toContain(`| ${row} | \`CommentBox\` | \`${name}\` |`)
    const line = DOCUMENT_COMMANDS.split('\n').find((one) => one.startsWith(`| ${row} |`)) ?? ''
    for (const pointer of CM_109_STYLE_POINTERS) expect(line, pointer).toContain(`\`${pointer}\``)
    for (const value of [S_291, S_292, S_376, S_174]) expect(value).toBeGreaterThan(0)
    expect(S_376, 'S-376 fits inside the S-292 reach').toBeLessThanOrEqual(2 * S_292)
    expect(S_374.low).toBeLessThanOrEqual(S_374.fallback)
    expect(S_374.fallback).toBeLessThanOrEqual(S_374.high)
    expect(S_375.low).toBeLessThanOrEqual(S_375.fallback)
    expect(S_375.fallback).toBeLessThanOrEqual(S_375.high)
    expect(environmentShapeOf('PK-11')).toMatch(/^[a-z-]+$/)
  })

  it('the default note stands up-right of its anchor, clear of it by more than S-292, inside the task group area', () => {
    const built = stage()
    const note = drawnNote(built.loop)
    expect(note.body.x - note.anchor.x).toBeCloseTo(60, 1)
    expect(note.anchor.y - (note.body.y + note.body.height)).toBeCloseTo(60, 1)
    const area = valuesOf(built.loop).regions.taskGroupArea
    expect(note.body.y).toBeGreaterThan(area.y)
    expect(taskGroupBand(built.loop, 'F').y + taskGroupBand(built.loop, 'F').height + 4 * S_292, 'room below the last band').toBeLessThan(SCREEN.height)
    expect(S_292, 'S-292 is narrower than half a day').toBeLessThan(pxPerDay(built.loop) / 2)
    for (const letter of LETTERS) expect(taskGroupBand(built.loop, letter).height).toBeGreaterThan(2 * S_292)
    expect(taskGroupStep(built.loop)).toBeGreaterThan(0)
  })
})

describe(`T-023d: ${BODY_OR_LEADER_MOVES_ALONE}`, () => {
  const pull = (loop: FrameLoop): Point => ({ x: Math.round(3.3 * pxPerDay(loop)), y: Math.round(taskGroupStep(loop)) + 3 })

  // Spec: IMPS-1537
  it('premise: the body center answers as the body and the leader midpoint as the leader', () => {
    const built = stage()
    const note = drawnNote(built.loop)
    expect(hitAt(built.loop, centerOf(note.body))?.boxPart).toEqual({ kind: 'body' })
    const leader = leaderOf(note)
    expect(leader).not.toBeNull()
    const middle = { x: (leader![0]!.x + leader![1]!.x) / 2, y: (leader![0]!.y + leader![1]!.y) / 2 }
    const hit = hitAt(built.loop, middle)
    expect(hit?.item).toEqual({ kind: 'commentBox', id: NOTE_ID })
    expect(hit?.boxPart).toEqual({ kind: 'leader' })
  })

  for (const part of ['body', 'leader'] as const) {
    it(`the ${part}, pulled 3.3 days right and one task group down, moves the box by the pull and leaves the anchor on day 10 of task group E`, () => {
      const built = stage()
      const before = drawnNote(built.loop)
      const leader = leaderOf(before)!
      const press =
        part === 'body' ? centerOf(before.body) : { x: (leader[0]!.x + leader[1]!.x) / 2, y: (leader[0]!.y + leader[1]!.y) / 2 }
      const by = pull(built.loop)
      const offsetBefore = storedNote(built.loop)['bodyOffsetPx'] as { dx: number; dy: number }
      drag(built, press, by.x, by.y)
      expect(anchorText(built.loop), `${part}: the anchor moved`).toBe(`${ANCHOR_DAY} ${ANCHOR_TASK_GROUP}`)
      const after = drawnNote(built.loop)
      expect(after.body.x, `${part}: the box did not move by the pull`).toBeCloseTo(before.body.x + by.x, 1)
      expect(after.body.y, `${part}: the box did not move by the pull`).toBeCloseTo(before.body.y + by.y, 1)
      // Step: setCommentBoxBodyOffsetPx alone holds the move, the offset grown by the pull
      const offset = storedNote(built.loop)['bodyOffsetPx'] as { dx: number; dy: number }
      expect(offset.dx).toBeCloseTo(offsetBefore.dx + by.x, 1)
      expect(offset.dy).toBeCloseTo(offsetBefore.dy + by.y, 1)
    })
  }

  it('pulled under half a day, the box moves by the pull and the anchor stays on day 10', () => {
    const built = stage()
    const before = drawnNote(built.loop)
    // Why: the pull stays clear of S-208 (the press/pull split FR-019 names for placing) and under half a day.
    const by = Math.floor(pxPerDay(built.loop) / 2) - 1
    expect(by, 'premise: the pull is longer than S-208').toBeGreaterThan(t206('S-208'))
    drag(built, centerOf(before.body), by, 0)
    expect(anchorText(built.loop)).toBe(`${ANCHOR_DAY} ${ANCHOR_TASK_GROUP}`)
    const after = drawnNote(built.loop)
    expect(after.body.x).toBeCloseTo(before.body.x + by, 1)
    expect(after.body.y).toBeCloseTo(before.body.y, 1)
    expect(after.anchor).toEqual(before.anchor)
  })

  it(`${ONE_BUNDLE} -- one undo after a body pull brings back the offset`, () => {
    const built = stage()
    const stored = storedNote(built.loop)
    const before = drawnNote(built.loop)
    const by = pull(built.loop)
    drag(built, centerOf(before.body), by.x, by.y)
    const moved = storedNote(built.loop)
    expect((moved['leaderTarget'] as Record<string, unknown>)['dateTime'], 'the anchor moved').toEqual(
      (stored['leaderTarget'] as Record<string, unknown>)['dateTime'],
    )
    expect(moved['bodyOffsetPx'], 'premise: the offset moved').not.toEqual(stored['bodyOffsetPx'])
    undo(built)
    expect(storedNote(built.loop), 'one undo left part of the move in place').toEqual(stored)
    expect(drawnNote(built.loop).body).toEqual(before.body)
  })

  // Spec: IMPS-1543
  it(`${BODY_NO_TASK_GROUP} -- the anchor released so far down that no task group is drawn under it`, () => {
    const built = stage()
    const note = drawnNote(built.loop)
    const stored = storedNote(built.loop)
    const bottom = taskGroupBand(built.loop, 'F').y + taskGroupBand(built.loop, 'F').height
    const by = Math.round(bottom - note.anchor.y + 2 * S_292)
    drag(built, note.anchor, 0, by)
    expect(storedNote(built.loop), 'a release with no task group under it moved something').toEqual(stored)
    expect(built.noticeTexts(), 'RS-44 is hidden (表 T-233, CR-712)').not.toContain(RS_44_WORDS)
  })

  // Why: the pull is the release minus the press; how many moves the pointer reported on the way is not in it.
  const PULLS: readonly (readonly [string, (loop: FrameLoop) => Point, string])[] = [
    ['1.2 days right only', (loop) => ({ x: Math.round(1.2 * pxPerDay(loop)), y: 0 }), `${ANCHOR_DAY} ${ANCHOR_TASK_GROUP}`],
    ['one task group down only', (loop) => ({ x: 0, y: Math.round(taskGroupStep(loop)) }), `${ANCHOR_DAY} ${ANCHOR_TASK_GROUP}`],
    ['3.3 days right and one task group down', (loop) => pull(loop), `${ANCHOR_DAY} ${ANCHOR_TASK_GROUP}`],
  ]

  for (const [label, pullOf, pinned] of PULLS) {
    for (const steps of [1, 2, 6]) {
      it(`the body pulled ${label}, reported in ${steps} move(s), moves the box by the pull and leaves the anchor on ${pinned}`, () => {
        const built = stage()
        const before = drawnNote(built.loop)
        const by = pullOf(built.loop)
        dragInSteps(built, centerOf(before.body), by.x, by.y, steps)
        expect(anchorText(built.loop), 'the anchor').toBe(pinned)
        const after = drawnNote(built.loop)
        expect(after.body.x - before.body.x, 'the box did not move across by the pull').toBeCloseTo(by.x, 1)
        expect(after.body.y - before.body.y, 'the box did not move down by the pull').toBeCloseTo(by.y, 1)
      })
    }
  }
})

describe(`T-023d: ${ANCHOR_MOVES_ALONE}`, () => {
  const releaseOn = (loop: FrameLoop, d: number, letter: Letter): Point => {
    const band = taskGroupBand(loop, letter)
    const note = drawnNote(loop)
    const dayTen = note.anchor.x
    return { x: dayTen + (d - ANCHOR_DAY + 0.2) * pxPerDay(loop), y: band.y + band.height / 2 }
  }

  it('the anchor released on day 16 of task group C pins there, and the box does not move on screen', () => {
    const built = stage()
    const before = drawnNote(built.loop)
    const to = releaseOn(built.loop, 16, 'C')
    drag(built, before.anchor, to.x - before.anchor.x, to.y - before.anchor.y)
    expect(anchorText(built.loop)).toBe('16 C')
    const after = drawnNote(built.loop)
    expect(after.body.x, 'the box moved with the anchor').toBeCloseTo(before.body.x, 1)
    expect(after.body.y, 'the box moved with the anchor').toBeCloseTo(before.body.y, 1)
    expect(after.anchor.x).not.toBeCloseTo(before.anchor.x, 1)
  })

  it(`a press within S-292 of the anchor, not on it, moves the anchor the same way`, () => {
    const built = stage()
    const before = drawnNote(built.loop)
    const press = { x: before.anchor.x, y: before.anchor.y + S_292 - 1 }
    const to = releaseOn(built.loop, 13, 'C')
    drag(built, press, to.x - press.x, to.y - press.y)
    expect(anchorText(built.loop)).toBe('13 C')
    expect(drawnNote(built.loop).body.x).toBeCloseTo(before.body.x, 1)
  })

  // Spec: IMPS-1542
  it(`${ONE_UNDO} -- one undo after an anchor move brings back both the anchor and the offset`, () => {
    const built = stage()
    const stored = storedNote(built.loop)
    const before = drawnNote(built.loop)
    const to = releaseOn(built.loop, 16, 'C')
    drag(built, before.anchor, to.x - before.anchor.x, to.y - before.anchor.y)
    const moved = storedNote(built.loop)
    expect((moved['leaderTarget'] as Record<string, unknown>)['taskGroupId'], 'premise: the anchor moved').not.toEqual(
      (stored['leaderTarget'] as Record<string, unknown>)['taskGroupId'],
    )
    expect(moved['bodyOffsetPx'], 'premise: the offset was rewritten to keep the box still').not.toEqual(stored['bodyOffsetPx'])
    undo(built)
    expect(storedNote(built.loop), 'one undo left part of the move in place').toEqual(stored)
    expect(drawnNote(built.loop).anchor).toEqual(before.anchor)
  })

  for (const steps of [1, 6]) {
    for (const [label, d, letter] of [['day 16 of task group C', 16, 'C'], ['day 13 of its own task group', 13, ANCHOR_TASK_GROUP]] as const) {
      it(`the anchor released on ${label}, reported in ${steps} move(s), pins there and leaves the box still`, () => {
        const built = stage()
        const before = drawnNote(built.loop)
        const to = releaseOn(built.loop, d, letter)
        dragInSteps(built, before.anchor, to.x - before.anchor.x, to.y - before.anchor.y, steps)
        expect(anchorText(built.loop)).toBe(`${d} ${letter}`)
        expect(drawnNote(built.loop).body.x, 'the box moved with the anchor').toBeCloseTo(before.body.x, 1)
        expect(drawnNote(built.loop).body.y, 'the box moved with the anchor').toBeCloseTo(before.body.y, 1)
      })
    }
  }
})

describe(`T-221 LF-17: ${LEADER_ONE_CORNER}`, () => {
  const BODY: ScreenRect = { x: 100, y: 100, width: 80, height: 40 }
  const geometryAt = (anchor: Point): CommentGeometry => ({
    id: NOTE_ID,
    anchor,
    body: BODY,
    lines: ['Note'],
    fontSize: 12,
    strokeWidthPx: 1,
    fillOpacity: 1,
    strokeColor: null,
    fillColor: THEME,
    textColor: THEME,
  })

  const CASES: readonly (readonly [string, Point, CornerName])[] = [
    ['up-left', { x: 50, y: 50 }, 'top-left'],
    ['up-right', { x: 250, y: 50 }, 'top-right'],
    ['down-left', { x: 50, y: 200 }, 'bottom-left'],
    ['down-right', { x: 250, y: 200 }, 'bottom-right'],
    ['straight above, right of the middle', { x: 160, y: 50 }, 'top-right'],
    ['straight above, left of the middle', { x: 120, y: 50 }, 'top-left'],
    ['straight below, right of the middle', { x: 170, y: 190 }, 'bottom-right'],
    ['beside on the right, above the middle', { x: 230, y: 110 }, 'top-right'],
    ['beside on the left, below the middle', { x: 40, y: 130 }, 'bottom-left'],
    ['just outside the left edge at the middle height', { x: 99.9, y: 120 }, 'bottom-left'],
  ]

  for (const [label, anchor, corner] of CASES) {
    it(`${LF_17_SIDE} ${LF_17_UPDOWN} -- ${label} takes the ${corner} corner`, () => {
      expectJoins(leaderOf(geometryAt(anchor)), anchor, CORNERS[corner](BODY), label)
    })
  }

  const TIES: readonly (readonly [string, Point, CornerName])[] = [
    ['above, on the horizontal middle', { x: 140, y: 50 }, 'top-left'],
    ['below, on the horizontal middle', { x: 140, y: 200 }, 'bottom-left'],
    ['left, on the vertical middle', { x: 40, y: 120 }, 'bottom-left'],
    ['right, on the vertical middle', { x: 250, y: 120 }, 'bottom-right'],
  ]

  for (const [label, anchor, corner] of TIES) {
    it(`${LF_17_TIE} -- ${label} takes the ${corner} corner`, () => {
      expectJoins(leaderOf(geometryAt(anchor)), anchor, CORNERS[corner](BODY), label)
    })
  }

  const INSIDE: readonly (readonly [string, Point])[] = [
    ['the center', { x: 140, y: 120 }],
    ['inside, up-left of the middle', { x: 110, y: 105 }],
    ['on the left edge', { x: 100, y: 120 }],
    ['on the right edge', { x: 180, y: 130 }],
    ['on the top edge', { x: 150, y: 100 }],
    ['on the bottom edge', { x: 140, y: 140 }],
    ['on the top-right corner', { x: 180, y: 100 }],
    ['on the bottom-left corner', { x: 100, y: 140 }],
  ]

  for (const [label, anchor] of INSIDE) {
    it(`${LF_17_INSIDE} -- ${label}: no leader`, () => {
      expect(leaderOf(geometryAt(anchor)), label).toBeNull()
    })
  }
})

describe(`FR-019: ${LEADER_ONE_CORNER} -- in the drawn picture`, () => {
  // Why: the body's size comes from its text (FR-097), so each placement is set from the drawn size.
  const measured = (): ScreenRect => drawnNote(stage().loop).body

  const placements = (body: ScreenRect): readonly (readonly [CornerName, number, number])[] => [
    ['bottom-left', 60, -60],
    ['bottom-right', -(body.width + 60), -60],
    ['top-left', 60, body.height + 60],
    ['top-right', -(body.width + 60), body.height + 60],
  ]

  for (const index of [0, 1, 2, 3]) {
    // Spec: FR-323
    it(`placement ${index + 1}: one line from the anchor to the corner LF-17 picks, in the drawn picture`, () => {
      const [corner, dx, dy] = placements(measured())[index]!
      const built = stage({ notes: [{ dx, dy }] })
      const note = drawnNote(built.loop)
      const lines = leaderTags(built.lastSvg())
      expect(lines, `${corner}: the picture draws not one leader line`).toHaveLength(1)
      const body = bodyTag(built.lastSvg())
      const drawnBody: ScreenRect = {
        x: numberAttribute(body, 'x'),
        y: numberAttribute(body, 'y'),
        width: numberAttribute(body, 'width'),
        height: numberAttribute(body, 'height'),
      }
      expectJoins(endsOf(lines[0]!.text), note.anchor, CORNERS[corner](drawnBody), corner)
    })
  }

  for (const [label, dx, dy] of [
    ['inside the body', -10, 5],
    ['on the bottom-left corner of the body', 0, 0],
    ['on the left edge of the body', 0, 5],
  ] as const) {
    it(`${LF_17_INSIDE} -- the anchor ${label}: no leader is drawn and no press answers as the leader`, () => {
      const built = stage({ notes: [{ dx, dy }] })
      const note = drawnNote(built.loop)
      expect(note.body.width, 'premise: the body is wider than the offset').toBeGreaterThan(20)
      expect(note.body.height, 'premise: the body is taller than the offset').toBeGreaterThan(10)
      expect(leaderOf(note)).toBeNull()
      expect(leaderTags(built.lastSvg()), 'a leader was drawn').toEqual([])
      for (const corner of Object.values(CORNERS)) {
        const to = corner(note.body)
        for (let step = 0; step <= 10; step += 1) {
          const at = { x: note.anchor.x + ((to.x - note.anchor.x) * step) / 10, y: note.anchor.y + ((to.y - note.anchor.y) * step) / 10 }
          expect(hitAt(built.loop, at)?.boxPart?.kind ?? 'none', `(${at.x}, ${at.y})`).not.toBe('leader')
        }
      }
    })
  }

  it(`${LF_17_HANDLE_INSIDE} -- the anchor inside the body still answers as the anchor, and its handle is drawn when selected`, () => {
    const built = stage({ notes: [{ dx: -10, dy: 5 }] })
    const note = drawnNote(built.loop)
    expect(hitAt(built.loop, note.anchor)?.boxPart).toEqual({ kind: 'anchor' })
    click(built, { x: note.body.x + note.body.width - 3, y: note.body.y + 3 })
    expect(tagsOf(built.lastSvg(), 'rect', HANDLE_FIGURE()), 'no handle on the anchor inside the body').toHaveLength(1)
  })
})

describe(`T-023d: ${HANDLE_WHILE_SELECTED}`, () => {
  const TWO_NOTES: Fixture = { notes: [{}, { id: OTHER_NOTE_ID, anchorDay: 20, anchorTaskGroup: 'E', dx: 40, dy: -40 }] }

  // Spec: IMPS-1548
  it(`${NO_HANDLE_UNSELECTED} -- nothing selected, no handle`, () => {
    const built = stage(TWO_NOTES)
    expect(tagsOf(built.lastSvg(), 'rect', HANDLE_FIGURE(NOTE_ID))).toEqual([])
    expect(tagsOf(built.lastSvg(), 'rect', HANDLE_FIGURE(OTHER_NOTE_ID))).toEqual([])
  })

  // Spec: IMPS-1544, IMPS-1547
  it(`selecting one note draws its handle alone, ${HANDLE_AT_ZO_10}`, () => {
    const built = stage(TWO_NOTES)
    click(built, centerOf(drawnNote(built.loop).body))
    const svg = built.lastSvg()
    const handles = tagsOf(svg, 'rect', HANDLE_FIGURE(NOTE_ID))
    expect(handles).toHaveLength(1)
    expect(layerOf(svg, handles[0]!.at)).toBe('ZO-10')
    expect(tagsOf(svg, 'rect', HANDLE_FIGURE(OTHER_NOTE_ID)), 'the unselected note drew a handle').toEqual([])
  })

  // Spec: IMPS-1545
  it(`${HANDLE_SHAPE}`, () => {
    const built = stage()
    const note = drawnNote(built.loop)
    click(built, centerOf(note.body))
    const handle = tagsOf(built.lastSvg(), 'rect', HANDLE_FIGURE())[0]
    expect(handle, 'no handle').toBeDefined()
    const tag = handle!.text
    expect(numberAttribute(tag, 'width')).toBe(S_376)
    expect(numberAttribute(tag, 'height')).toBe(S_376)
    expect(numberAttribute(tag, 'x') + S_376 / 2).toBeCloseTo(note.anchor.x, 1)
    expect(numberAttribute(tag, 'y') + S_376 / 2).toBeCloseTo(note.anchor.y, 1)
    expect(attributeOf(tag, 'fill') ?? '').toMatch(themeColorPattern('S-146'))
    expect(attributeOf(tag, 'stroke') ?? '').toMatch(themeColorPattern('S-151'))
    expect(numberAttribute(tag, 'stroke-width')).toBe(S_174)
  })

  // Spec: IMPS-1546
  it(`${HANDLE_NOT_SCALED} -- at twice and half the zoom the side is still S-376`, () => {
    for (const zoomFactor of [2, 0.5]) {
      const built = stage({ zoomFactor })
      click(built, centerOf(drawnNote(built.loop).body))
      const handle = tagsOf(built.lastSvg(), 'rect', HANDLE_FIGURE())[0]
      expect(handle, `zoom x${zoomFactor}: no handle`).toBeDefined()
      expect(numberAttribute(handle!.text, 'width'), `zoom x${zoomFactor}`).toBe(S_376)
      expect(numberAttribute(handle!.text, 'height'), `zoom x${zoomFactor}`).toBe(S_376)
      expect(numberAttribute(handle!.text, 'stroke-width'), `zoom x${zoomFactor}`).toBe(S_174)
    }
  })
})

describe(`FR-106: ${FR_106_ANCHOR}`, () => {
  it('the anchor shows PK-11, drawn as the environment shape table T-269 names', () => {
    const built = stage()
    const hit = hitAt(built.loop, drawnNote(built.loop).anchor)
    expect(hit?.grab).toBe('GR-14')
    expect(hit?.item).toEqual({ kind: 'commentBox', id: NOTE_ID })
    expect(hit?.boxPart).toEqual({ kind: 'anchor' })
    const row = pointerRowOf(hit as never, false)
    expect(row).toBe('PK-11')
    expect(pointerImageOf(row as never)).toBe(environmentShapeOf('PK-11'))
  })

  it('the body and the leader show the palm, PK-8 (FR-106, CR-782)', () => {
    const built = stage()
    const note = drawnNote(built.loop)
    const leader = leaderOf(note)!
    const body = hitAt(built.loop, centerOf(note.body))
    const line = hitAt(built.loop, { x: (leader[0]!.x + leader[1]!.x) / 2, y: (leader[0]!.y + leader[1]!.y) / 2 })
    expect(body?.boxPart).toEqual({ kind: 'body' })
    expect(line?.boxPart).toEqual({ kind: 'leader' })
    expect(pointerRowOf(body as never, false)).toBe('PK-8')
    expect(pointerRowOf(line as never, false)).toBe('PK-8')
  })

  for (const selected of [false, true]) {
    // Spec: IMPS-1549
    it(`${HANDLE_KEEPS_THE_REACH} -- ${selected ? 'selected' : 'not selected'}: within S-292 below the anchor is the anchor, beyond it is not`, () => {
      const built = stage()
      const note = drawnNote(built.loop)
      if (selected) {
        click(built, centerOf(note.body))
        expect(tagsOf(built.lastSvg(), 'rect', HANDLE_FIGURE()), 'premise: selected').toHaveLength(1)
      }
      const anchor = drawnNote(built.loop).anchor
      expect(hitAt(built.loop, { x: anchor.x, y: anchor.y + S_292 - 0.5 })?.boxPart).toEqual({ kind: 'anchor' })
      expect(hitAt(built.loop, { x: anchor.x, y: anchor.y + S_292 + 0.5 })?.boxPart?.kind ?? 'none').not.toBe('anchor')
    })
  }
})

describe(`T-023d: ${BODY_DOES_NOT_PASS_THROUGH}`, () => {
  // Why: find a point inside the body that is also inside a drawn plan bar, so the press has a task to fall to.
  const overlap = (loop: FrameLoop): Point => {
    const note = drawnNote(loop)
    for (const task of valuesOf(loop).geometry.tasks) {
      const bar = boxOfBar(task.plan, 'the plan bar')
      const x0 = Math.max(bar.x0, note.body.x) + 1
      const x1 = Math.min(bar.x1, note.body.x + note.body.width) - 1
      const y0 = Math.max(bar.y0, note.body.y) + 1
      const y1 = Math.min(bar.y1, note.body.y + note.body.height) - 1
      if (x0 < x1 && y0 < y1) return { x: (x0 + x1) / 2, y: (y0 + y1) / 2 }
    }
    throw new Error('premise: no plan bar lies under the body')
  }

  for (const percent of [100, 0, null]) {
    // Spec: IMPS-1550
    it(`transparency ${String(percent)}: a press on the body over a plan bar answers as the body`, () => {
      const built = stage({ withTasks: true, notes: [{ fillTransparencyPercent: percent, text: 'Note\nsecond line\nthird line' }] })
      const at = overlap(built.loop)
      const hit = hitAt(built.loop, at)
      expect(hit?.item).toEqual({ kind: 'commentBox', id: NOTE_ID })
      expect(hit?.boxPart).toEqual({ kind: 'body' })
    })
  }

  it('control: with no comment box, the same point answers as the task', () => {
    const built = stage({ withTasks: true, notes: [{ fillTransparencyPercent: 100, text: 'Note\nsecond line\nthird line' }] })
    const at = overlap(built.loop)
    const { commentBoxes: _none, ...withoutNotes } = fixtureDocument({ withTasks: true }).scheduleData
    const bare = stageOf({ ...fixtureDocument({ withTasks: true }), scheduleData: withoutNotes } as Document)
    expect(hitAt(bare.loop, at)?.item.kind).toBe('task')
  })
})

describe('FR-019: the five look columns AT-148 .. AT-152 as drawn', () => {
  const drawnSvg = (spec: NoteSpec, zoomFactor = 1): string => stage({ notes: [spec], zoomFactor }).lastSvg()
  const textTags = (svg: string): readonly Tag[] => tagsOf(svg, 'text', LINE_FIGURE())

  // Spec: IMPS-852
  it(`${NULLS_DRAW_DEFAULTS}`, () => {
    const svg = drawnSvg({})
    const body = bodyTag(svg)
    const leader = leaderTags(svg)[0]?.text ?? ''
    expect(numberAttribute(body, 'stroke-width')).toBe(S_374.fallback)
    expect(numberAttribute(leader, 'stroke-width')).toBe(S_374.fallback)
    // Why: S-375 is the default opacity now (fix-4, PR-27 fillOpacityPercent), not a transparency.
    expect(numberAttribute(body, 'fill-opacity')).toBeCloseTo(S_375.fallback / 100, 6)
    expect(attributeOf(body, 'stroke') ?? '').toMatch(themeColorPattern('S-312'))
    expect(attributeOf(leader, 'stroke') ?? '').toMatch(themeColorPattern('S-312'))
    expect(attributeOf(body, 'fill') ?? '').toMatch(themeColorPattern('S-146'))
    const texts = textTags(svg)
    expect(texts.length, 'no text line drawn').toBeGreaterThan(0)
    for (const text of texts) expect(attributeOf(text.text, 'fill') ?? '', text.text).toMatch(themeColorPattern('S-147'))
  })

  it(`${STROKE_RULE} ${ONE_COLOR_ONE_WIDTH} -- red draws the T-294 outline value on the frame and the leader`, () => {
    const svg = drawnSvg({ strokeColor: 'red', strokeWidthPx: 3 })
    const body = bodyTag(svg)
    const leader = leaderTags(svg)[0]?.text ?? ''
    expect(paletteValues('red', '縁')).toContain((attributeOf(body, 'stroke') ?? '').toLowerCase())
    expect(attributeOf(leader, 'stroke')).toBe(attributeOf(body, 'stroke'))
    expect(numberAttribute(body, 'stroke-width')).toBe(3)
    expect(numberAttribute(leader, 'stroke-width')).toBe(3)
  })

  it(`${FILL_RULE} -- blue draws the T-294 fill value`, () => {
    const body = bodyTag(drawnSvg({ fillColor: 'blue' }))
    expect(paletteValues('blue', '塗り')).toContain((attributeOf(body, 'fill') ?? '').toLowerCase())
  })

  it(`${TEXT_RULE} -- green draws the T-294 outline value on every text line`, () => {
    const texts = textTags(drawnSvg({ textColor: 'green', text: 'one\ntwo' }))
    expect(texts.length).toBeGreaterThanOrEqual(2)
    for (const text of texts) expect(paletteValues('green', '縁')).toContain((attributeOf(text.text, 'fill') ?? '').toLowerCase())
  })

  it('a custom color is drawn with the value it holds (CV-3 / CV-6) on the line, the fill and the text', () => {
    const svg = drawnSvg({ strokeColor: '#123456/', fillColor: '#234567/', textColor: '#345678/' })
    expect(attributeOf(bodyTag(svg), 'stroke')?.toLowerCase()).toBe('#123456')
    expect(attributeOf(leaderTags(svg)[0]?.text ?? '', 'stroke')?.toLowerCase()).toBe('#123456')
    expect(attributeOf(bodyTag(svg), 'fill')?.toLowerCase()).toBe('#234567')
    for (const text of textTags(svg)) expect(attributeOf(text.text, 'fill')?.toLowerCase()).toBe('#345678')
  })

  it(`${FILL_RULE} -- 30 draws fill-opacity 0.7, 0 draws 1, 100 draws 0`, () => {
    for (const [percent, opacity] of [[30, 0.7], [0, 1], [100, 0], [75, 0.25]] as const) {
      const body = bodyTag(drawnSvg({ fillColor: 'red', fillTransparencyPercent: percent }))
      expect(numberAttribute(body, 'fill-opacity'), `transparency ${percent}`).toBeCloseTo(opacity, 6)
    }
  })

  it(`${FILL_ONLY} -- at 60 the frame, the leader and the text carry no opacity below 1`, () => {
    const svg = drawnSvg({ fillColor: 'red', fillTransparencyPercent: 60 })
    const drawn = [bodyTag(svg), leaderTags(svg)[0]?.text ?? '', ...textTags(svg).map((one) => one.text)]
    for (const tag of drawn) {
      for (const name of ['opacity', 'stroke-opacity']) {
        const value = attributeOf(tag, name)
        if (value !== null) expect(Number(value), `${name} on ${tag}`).toBe(1)
      }
    }
    for (const text of textTags(svg)) {
      const value = attributeOf(text.text, 'fill-opacity')
      if (value !== null) expect(Number(value), `fill-opacity on ${text.text}`).toBe(1)
    }
  })

  // Spec: IMPS-837
  it(`${WIDTH_NOT_SCALED} -- at twice the zoom the frame and the leader keep the width the column holds`, () => {
    for (const zoomFactor of [1, 2, 0.5]) {
      const svg = drawnSvg({ strokeWidthPx: 4 }, zoomFactor)
      expect(numberAttribute(bodyTag(svg), 'stroke-width'), `zoom x${zoomFactor}`).toBe(4)
      expect(numberAttribute(leaderTags(svg)[0]?.text ?? '', 'stroke-width'), `zoom x${zoomFactor}`).toBe(4)
    }
  })

  it(`${OUT_OF_RANGE_NOT_OPENED} -- out-of-range stored values above and below the bounds are refused on open`, () => {
    const cases = [
      { strokeWidthPx: S_374.high + 12, fillTransparencyPercent: S_375.high + 50 },
      { strokeWidthPx: S_374.low - 1, fillTransparencyPercent: S_375.low - 10 },
    ]
    for (const one of cases) {
      const read = documentFromJson(JSON.stringify(fixtureDocument({ notes: [{ fillColor: 'red', ...one }] })))
      expect(read.ok, JSON.stringify(one)).toBe(false)
      if (read.ok) continue
      expect(read.reason).toBe('RS-25')
      const at = read.faults.map((fault) => fault.at)
      expect(at).toContain('/scheduleData/commentBoxes/0/style/stroke/widthPx')
      expect(at).toContain('/scheduleData/commentBoxes/0/style/fill/opacityPercent')
    }
  })
})

describe(`05-07-design: ${MISSING_COLUMNS_READ_AS_NULL}`, () => {
  const COLUMNS = ['strokeColor', 'strokeWidthPx', 'fillColor', 'fillTransparencyPercent', 'textColor'] as const

  const withoutColumns = (schemaVersion?: string): string => {
    const document = JSON.parse(JSON.stringify(fixtureDocument())) as Record<string, any>
    for (const note of document['scheduleData']['commentBoxes'] as Record<string, unknown>[]) {
      for (const column of COLUMNS) delete note[column]
    }
    if (schemaVersion !== undefined) document['schemaVersionUtc'] = schemaVersion
    return JSON.stringify(document)
  }

  // Why: the beta note requires style.fill and style.font and holds style.stroke only when it draws a line
  // (JDG-3309; SCH CommentBoxStyle); a missing fill is refused, a missing stroke reads as no line. The
  // older-version row went with JDG-3306.
  const without = (key: 'fill' | 'stroke'): string => {
    const document = JSON.parse(JSON.stringify(fixtureDocument())) as Record<string, any>
    for (const note of document['scheduleData']['commentBoxes'] as Record<string, any>[]) delete note['style'][key]
    return JSON.stringify(document)
  }

  it(`${WHATEVER_THE_VERSION} -- a note without its fill is refused (RS-25)`, () => {
    const read = documentFromJson(without('fill'))
    expect(read.ok).toBe(false)
    if (read.ok) return
    expect(read.reason).toBe('RS-25')
    expect(read.faults.map((fault) => fault.at).join(' ')).toContain('/scheduleData/commentBoxes/0/style')
  })

  it(`${WHATEVER_THE_VERSION} -- a note without its stroke opens with no line, and ${SILENTLY}`, () => {
    const read = documentFromJson(without('stroke'))
    if (!read.ok) throw new Error(`refused: ${JSON.stringify(read.faults)}`)
    const note = (read.document.scheduleData.commentBoxes as unknown as readonly Record<string, any>[])[0]!
    expect(Object.keys(note['style'])).not.toContain('stroke')
    expect(read.unreadColumns, 'the missing stroke was told as unread').toEqual([])
    expect(read.clampedCount, 'the missing stroke was told as clamped').toBe(0)
    const svg = stage({ notes: [{ withoutStroke: true }] }).lastSvg()
    expect(leaderTags(svg), 'a leader line was drawn').toEqual([])
    expect(attributeOf(bodyTag(svg), 'stroke') ?? 'none', 'the body has an outline').toBe('none')
  })

  it(`${NULLS_DRAW_DEFAULTS} -- the note read without the columns draws the same picture as one holding five nulls`, () => {
    const read = documentFromJson(withoutColumns('2026-08-20T00:00:00Z'))
    if (!read.ok) throw new Error(`refused: ${JSON.stringify(read.faults)}`)
    const opened = bodyTag(stageOf(read.document).lastSvg())
    const nulls = bodyTag(stage().lastSvg())
    expect(opened).toBe(nulls)
  })

  it(`${OUT_OF_RANGE_NOT_OPENED} -- an out-of-range stored value is refused, and no document comes back`, () => {
    const document = fixtureDocument({ notes: [{ strokeWidthPx: S_374.high + 12, fillTransparencyPercent: S_375.high + 50 }] })
    const read = documentFromJson(JSON.stringify(document))
    expect(read.ok).toBe(false)
    if (read.ok) return
    expect(read.reason).toBe('RS-25')
    expect(Object.keys(read)).not.toContain('document')
  })
})

describe(`T-108 CM-80 .. CM-84: ${OUT_OF_RANGE_REFUSED} ${NO_TRANSPARENT_LINE_OR_TEXT}`, () => {
  type Command = Parameters<typeof editAnnotation>[1]

  const refusalOf = (command: Command): { command?: string; rule: string } | null => {
    const result = editAnnotation(fixtureDocument(), command)
    if (result.ok) return null
    expect(result.refusals).toHaveLength(1)
    return result.refusals[0] as { command?: string; rule: string }
  }

  // Why: setCommentBoxStrokeColor .. setCommentBoxTextColor are folded into editCommentBox (CM-109; commands-map.md, JDG-3267): the line, the fill and
  // the text color are written as the beta style.stroke, style.fill and style.font, a transparency as 100 - opacity;
  // a transparent line is a cleared stroke (MAPPING.md); a transparent text color has no beta value and is sent as
  // the palette name the alpha command held.
  const styleSet = (commentBoxId: string, style: Record<string, unknown>): Command =>
    ({ type: 'editCommentBox', commentBoxId, set: { style } }) as never
  const widthSet = (commentBoxId: string, strokeWidthPx: number | null): Command => styleSet(commentBoxId, { stroke: strokeOf(null, strokeWidthPx) })
  const fillSet = (commentBoxId: string, fillColor: string | null, fillTransparencyPercent: number | null = null): Command =>
    styleSet(commentBoxId, { fill: fillOf(fillColor, fillTransparencyPercent) })
  const transparencySet = (commentBoxId: string, fillTransparencyPercent: number | null): Command => fillSet(commentBoxId, null, fillTransparencyPercent)
  const strokeColorSet = (commentBoxId: string, strokeColor: string | null): Command =>
    strokeColor === 'transparent'
      ? ({ type: 'editCommentBox', commentBoxId, clear: ['/style/stroke'] } as never)
      : styleSet(commentBoxId, { stroke: strokeOf(strokeColor, null) })
  const textColorSet = (commentBoxId: string, textColor: string | null): Command =>
    styleSet(commentBoxId, { font: { color: textColor === 'transparent' ? { type: 'palette', name: textColor } : colorOf(textColor) } })
  const COLOR_SETS = { strokeColor: strokeColorSet, textColor: textColorSet } as const
  const storedOf = (note: Record<string, any>, key: 'strokeColor' | 'textColor'): unknown =>
    key === 'strokeColor' ? note['style']['stroke']['color'] : note['style']['font']['color']

  const acceptedNote = (command: Command): Record<string, any> => {
    const result = editAnnotation(fixtureDocument(), command)
    if (!result.ok) throw new Error(`refused: ${JSON.stringify(result.refusals)}`)
    const found = (result.document.scheduleData.commentBoxes as unknown as readonly Record<string, unknown>[]).find((one) => one['id'] === NOTE_ID)
    if (found === undefined) throw new Error('the note is gone')
    return found
  }

  it('CM-81 places a width inside S-374, and null, and refuses one outside it or not whole', () => {
    for (const width of [S_374.low, S_374.high, null]) {
      expect(acceptedNote(widthSet(NOTE_ID, width))['style']['stroke']['widthPx']).toBe(width ?? S_374.fallback)
    }
    for (const width of [S_374.low - 1, S_374.high + 1, S_374.low + 0.5]) {
      expect(refusalOf(widthSet(NOTE_ID, width)), `width ${width}`).toEqual(
        expect.objectContaining({ command: 'CM-109', rule: 'S-374' }),
      )
    }
  })

  it('CM-83 places a transparency inside S-375, and null, and refuses one outside it or not whole', () => {
    for (const percent of [S_375.low, S_375.high, null]) {
      expect(acceptedNote(transparencySet(NOTE_ID, percent))['style']['fill']['opacityPercent']).toBe(percent === null ? S_375.fallback : 100 - percent)
    }
    // Why: the beta paint stores an opacity, judged by AT-151 (a whole percent 0..100) where alpha judged S-375.
    for (const percent of [S_375.low - 1, S_375.high + 1, 12.5]) {
      expect(refusalOf(transparencySet(NOTE_ID, percent)), `percent ${percent}`).toEqual(
        expect.objectContaining({ command: 'CM-109', rule: 'AT-151' }),
      )
    }
  })

  it(`CM-82 places a palette name, a custom color, transparent and null (${FILL_MAY_BE_TRANSPARENT}), and refuses what is not a color (CV-1)`, () => {
    for (const color of ['red', '#123456/', 'transparent', null]) {
      expect(acceptedNote(fillSet(NOTE_ID, color))['style']['fill']).toEqual(fillOf(color, null))
    }
    for (const color of ['crimson', '#12345', '']) {
      expect(refusalOf(fillSet(NOTE_ID, color)), `color ${color}`).toEqual(
        expect.objectContaining({ command: 'CM-109', rule: 'CV-1' }),
      )
    }
  })

  for (const [row, kind, key] of [
    ['CM-80', 'setCommentBoxStrokeColor', 'strokeColor'],
    ['CM-84', 'setCommentBoxTextColor', 'textColor'],
  ] as const) {
    it(`${row} places a palette name, a custom color and null, and refuses what is not a color (CV-1)`, () => {
      const set = COLOR_SETS[key]
      expect(kind, 'premise: the alpha command the row named').toMatch(/^setCommentBox/)
      for (const color of ['red', '#123456/', null]) {
        expect(storedOf(acceptedNote(set(NOTE_ID, color)), key), `color ${String(color)}`).toEqual(colorOf(color))
      }
      for (const color of ['crimson', '#12345', '']) {
        expect(refusalOf(set(NOTE_ID, color)), `color ${color} (${row})`).toEqual(
          expect.objectContaining({ command: 'CM-109', rule: 'CV-1' }),
        )
      }
    })
  }

  // Why: retired by JDG-3807 (CR-851): the frozen schema lets editCommentBox clear /style/stroke (absent = no line),
  // so the alpha setCommentBoxStrokeColor "refuses transparent" becomes: clearing the stroke is accepted and the note holds no line.
  it('CM-80 (folded into CM-109): a transparent line clears /style/stroke, and the note holds no stroke', () => {
    expect(refusalOf(strokeColorSet(NOTE_ID, 'transparent')), 'transparent (CM-80)').toBeNull()
    expect(Object.keys(acceptedNote(strokeColorSet(NOTE_ID, 'transparent'))['style'])).not.toContain('stroke')
  })

  // Why: font.color is required and Color has no transparent (SCH CommentBoxStyle; JDG-3807), so the alpha FR-019
  // refusal is now the color refusal the command gives.
  it('CM-84 (folded into CM-109): a transparent text color is refused as not a color (CV-1)', () => {
    expect(refusalOf(textColorSet(NOTE_ID, 'transparent')), 'transparent (CM-84)').toEqual(
      expect.objectContaining({ command: 'CM-109', rule: 'CV-1' }),
    )
  })

  it('each of the five commands refuses a note that does not exist (AT-110)', () => {
    const missing = '3c000000-0000-4000-8000-0000000000ff'
    const commands: readonly (readonly [string, Command])[] = [
      ['CM-80', strokeColorSet(missing, 'red')],
      ['CM-81', widthSet(missing, 2)],
      ['CM-82', fillSet(missing, 'red')],
      ['CM-83', transparencySet(missing, 2)],
      ['CM-84', textColorSet(missing, 'red')],
    ]
    for (const [row, command] of commands) {
      expect(refusalOf(command), row).toEqual(expect.objectContaining({ command: 'CM-109', rule: 'AT-110' }))
    }
  })

  it(`${PLACED_WITH_NULLS} -- createCommentBox leaves the five columns null`, () => {
    const result = editAnnotation(fixtureDocument(), {
      type: 'createCommentBox',
      commentBoxId: OTHER_NOTE_ID,
      leaderTarget: { type: 'freePoint', dateTime: day(20), taskGroupId: ROW.E, taskGroupTopOffsetPercent: 50 },
    })
    if (!result.ok) throw new Error(`refused: ${JSON.stringify(result.refusals)}`)
    const made = (result.document.scheduleData.commentBoxes as unknown as readonly Record<string, any>[]).find((one) => one['id'] === OTHER_NOTE_ID)
    // Why: the beta box holds no null (MAPPING.md): each of the five alpha nulls is the value the converter writes for it.
    const nulls: Readonly<Record<string, unknown>> = {
      strokeColor: made?.['style']['stroke']['color'],
      strokeWidthPx: made?.['style']['stroke']['widthPx'],
      fillColor: made?.['style']['fill']['color'],
      fillTransparencyPercent: made?.['style']['fill']['opacityPercent'],
      textColor: made?.['style']['font']['color'],
    }
    const written: Readonly<Record<string, unknown>> = {
      strokeColor: THEME,
      strokeWidthPx: S_374.fallback,
      fillColor: THEME,
      fillTransparencyPercent: S_375.fallback,
      textColor: THEME,
    }
    for (const column of ['strokeColor', 'strokeWidthPx', 'fillColor', 'fillTransparencyPercent', 'textColor']) {
      expect(nulls[column], column).toEqual(written[column])
    }
  })
})

describe('control -- the checks here can go red', () => {
  it('an anchor text reads a moved anchor differently from an unmoved one', () => {
    const built = stage()
    const before = anchorText(built.loop)
    const note = drawnNote(built.loop)
    drag(built, note.anchor, 0, taskGroupStep(built.loop))
    expect(anchorText(built.loop)).not.toBe(before)
  })

  it('the corner check tells a wrong corner from the right one', () => {
    const body: ScreenRect = { x: 0, y: 0, width: 10, height: 10 }
    const anchor = { x: -5, y: -5 }
    const ends = [anchor, CORNERS['bottom-right'](body)]
    expect(near(ends[1]!, CORNERS['top-left'](body))).toBe(false)
  })

  it('one character off a quoted clause is not in the manuscript', () => {
    expect(REQUIREMENTS).not.toContain(ONE_UNDO.replace('1 度', '2 度'))
  })
})
