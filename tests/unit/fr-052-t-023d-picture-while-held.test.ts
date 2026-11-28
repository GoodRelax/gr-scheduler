// Unit tests: on UF-48, the picture a held press owes and the value it may not write yet.

/* eslint-disable @typescript-eslint/no-explicit-any -- the fake host patches a browser global and the fixtures reach into loose shapes */

import { readRepoFile } from '../spec-files'
import { join } from 'node:path'

import { afterEach, describe, expect, it } from 'vitest'

import type {
  HumanInput,
  InputModifiers,
  KeyInput,
  PointerButton,
  PointerInput,
  PointerPhase,
} from '../../src/adapter/input-command-translator/input-command-translator'
import type {
  DisplayLanguage,
  ScreenPart,
  ScreenSurface,
  ScreenView,
} from '../../src/adapter/screen-renderer/screen-renderer'
import type { Document } from '../../src/entity/document-model/document/document'
import { blankTaskStyle, type Task } from '../../src/entity/document-model/schedule/schedule'
import type {
  BarGeometry,
  Point,
  TaskGeometry,
} from '../../src/entity/layout-engine/schedule-geometry/schedule-geometry'
import {
  frameLoop,
  type FrameEnvironment,
  type FrameLoop,
  type ScreenWiring,
} from '../../src/framework/single-html-shell/frame-loop'
import { specTable, unbroken } from '../contract/spec-table'
import { DEFAULT_DISPLAY_RATIO, DEFAULT_DISPLAY_SCALE } from '../fixtures/display-scale'

// Why: beta settles the dragged panel width over displayScaleRatio alone ("Px keys are CSS px, multiplied by this
// ratio", frozen schema; JDG-3277 folds S-236 away; seat decision on fix-3 item 3), not over the S-236 drawn ratio.
const PANEL_SETTLE_RATIO = DEFAULT_DISPLAY_SCALE

const SPEC = join(process.cwd(), 'docs', 'spec')

const rowOf = (table: string, id: string) => {
  const found = specTable(table).rows.find((row) => row.id === id)
  if (found === undefined) throw new Error(`table ${table} has no row ${id}`)
  return found
}

// Why: the place cell is read, not copied, so a case hard-coding points 4 and
// 2 cannot go on passing when the cell moves again.
function pointNamedBy(grabTaskGroup: string): number {
  const cell = rowOf('T-266', grabTaskGroup).by['基準点'] ?? ''
  const found = /点\s*(\d+)/.exec(cell)
  if (found === null) {
    throw new Error(`table T-266 row ${grabTaskGroup} names no numbered point of table T-012a: ${cell}`)
  }
  return Number(found[1])
}

// Why: specTable cannot read this table (its first column is not a row ID), so
// it is parsed here, still out of the manuscript rather than copied.
function fadeOutlinePoints(): Map<number, { readonly x: string; readonly y: string }> {
  const text = unbroken(readRepoFile(join(SPEC, '01-04-requirements.md'), 'utf8')).split('\n')
  const at = text.findIndex((line) => line.startsWith('**表 T-012a —'))
  if (at < 0) throw new Error('the specification has no table T-012a')
  const points = new Map<number, { x: string; y: string }>()
  for (const line of text.slice(at + 1)) {
    if (line.startsWith('**表 ') || line.startsWith('#')) break
    if (!line.trim().startsWith('|')) continue
    const cells = line.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map((oneCell) => oneCell.trim())
    const first = cells[0] ?? ''
    if (!/^\d+$/.test(first)) continue
    points.set(Number(first), { x: cells[1] ?? '', y: cells[2] ?? '' })
  }
  if (points.size !== 4) {
    throw new Error(`table T-012a's polygon has ${points.size} points, not the four it states`)
  }
  return points
}

const OUTLINE = fadeOutlinePoints()

const TOP = '上'
const BOTTOM = '下'

// Why: the calendar, project and settings come from FR-027's template (BT-4);
// the task groups and Tasks are written out so what is drawn can be named.
const TEMPLATE_PATH = join(
  process.cwd(),
  'src',
  'framework',
  'single-html-shell',
  'startup-template.json',
)
const TEMPLATE = JSON.parse(readRepoFile(TEMPLATE_PATH, 'utf8')) as Record<string, unknown>

const ROW_ID = '11111111-1111-4111-8111-111111111111'

const FADED_UID = 1
const FADE_START = '2026-04-06'
const FADE_FINISH = '2026-04-20'
// Why: two different non-zero fades: FD-4 collapses points 4 and 2 onto the
// corners at 0, and equal fades could not tell GA-7's place from GA-8's.
const FADE_IN_DAYS = 2
const FADE_OUT_DAYS = 5

// Why: set wide so that one day is legible in pixels.
const PX_PER_DAY_AT_1X = 20

const firstNumberIn = (cell: string): number => {
  const value = Number(/-?\d+(?:\.\d+)?/.exec(cell.replace(/`/g, ''))?.[0] ?? '')
  if (!Number.isFinite(value)) throw new Error(`no number in ${JSON.stringify(cell)}`)
  return value
}

// Spec: T-203, S-79, T-252
// Why: S-37 x S-125 x ratio is the first term of the T-252 floor, so this S-79 stands on the floor at every
// step; the default S-79 (300 x 0.625 = 187.5) stands above the floor 114.0032 and would break the premises.
const TASK_GROUP_PANEL_WIDTH_ON_THE_FLOOR =
  firstNumberIn(rowOf('T-201', 'S-37').by['既定値'] ?? '') * firstNumberIn(rowOf('T-211', 'S-125').by['値'] ?? '')

function fixtureDocument(): Document {
  const template = structuredClone(TEMPLATE) as any
  const { statusDate: _statusDate, ...project } = template.scheduleData.project
  // Why: the beta Task (CR-851): an absent value is left out; the fades are grs.startSlopeCalendarDays and
  // grs.finishSlopeCalendarDays, beside the task's style and task group.
  const task = (
    uid: number,
    start: string,
    finish: string,
    name: string,
    startSlopeCalendarDays: number,
    finishSlopeCalendarDays: number,
  ): Task =>
    ({
      uid,
      name,
      start,
      // Why: an end is written at the day's close (WT-2); a date alone is read by FR-054 as the day before (RV-6).
      finish: `${finish}T17:00:00`,
      milestone: false,
      percentComplete: 0,
      siblingIndex: 0,
      grs: { style: blankTaskStyle(false), taskGroupId: ROW_ID, startSlopeCalendarDays, finishSlopeCalendarDays },
    }) as unknown as Task
  const draft = {
    '$schema': template['$schema'],
    schemaVersionUtc: template.schemaVersionUtc,
    documentStamp: structuredClone(template.documentStamp),
    documentSettings: {
      ...structuredClone(template.documentSettings),
      // Why: dayWidthPx (S-75) carries the day width this fixture draws at.
      dayWidthPx: PX_PER_DAY_AT_1X,
      taskGroupPanelWidthPx: TASK_GROUP_PANEL_WIDTH_ON_THE_FLOOR,
    },
    scheduleData: {
      scheduleDataTimeZone: template.scheduleData.scheduleDataTimeZone,
      sourceFormat: 'grs',
      importedTopTaskOutlineLevel: template.scheduleData.importedTopTaskOutlineLevel,
      mspdiImportCount: template.scheduleData.mspdiImportCount,
      highestIssuedUid: 100,
      project,
      calendars: structuredClone(template.scheduleData.calendars),
      tasks: [task(FADED_UID, FADE_START, FADE_FINISH, 'Faded', FADE_IN_DAYS, FADE_OUT_DAYS)],
      taskGroups: [{ id: ROW_ID, name: 'Alpha', siblingIndex: 0, style: { color: { type: 'theme' } } }],
    },
  }
  return draft as unknown as Document
}

const taskOf = (loop: FrameLoop, uid: number): Task => {
  const found = (loop.document().scheduleData.tasks ?? []).find((one) => one.uid === uid)
  if (found === undefined) throw new Error(`the document has no Task ${uid}`)
  return found
}

const settingsOf = (loop: FrameLoop): any => (loop.document() as any).documentSettings

const SCREEN: FrameEnvironment = {
  width: 1200,
  height: 700,
  appHeaderHeight: 0,
  scrollbarThickness: 0,
}

interface Host {
  readonly surface: { showSvg(svg: string): void }
  runAnimationFrames(): void
}

const realRaf = (globalThis as any).requestAnimationFrame

// Summary: The fake host shall drain the animation-frame queue and count pictures, and decide nothing else.
function host(): Host {
  const waiting: ((time: number) => void)[] = []
  let handle = 0
  ;(globalThis as any).requestAnimationFrame = (callback: (time: number) => void): number => {
    waiting.push(callback)
    return ++handle
  }
  return {
    surface: { showSvg: () => undefined },
    runAnimationFrames: () => {
      // Why: bounded, so a loop that asks for a frame from inside a frame (NFR-010
      // forbids it) ends the test instead of hanging it.
      for (let turn = 0; turn < 8 && waiting.length > 0; turn += 1) {
        for (const callback of waiting.splice(0, waiting.length)) callback(turn)
      }
      expect(waiting.length, 'the loop kept asking for animation frames with nothing to draw').toBe(
        0,
      )
    },
  }
}

interface ScreenPane {
  readonly wiring: ScreenWiring
  last(): ScreenView
}

// Why: readScreenPartAt answers from the frame it was told to draw, since the
// side that drew an entry answers where it is; no band place is decided here.
function screenPane(language: DisplayLanguage = 'en'): ScreenPane {
  const views: ScreenView[] = []
  const surface: ScreenSurface = {
    showScreenView: (view) => {
      views.push(view)
    },
    readFieldCommit: () => null,
    readScreenPartAt: (x, y): ScreenPart | null => {
      const view = views[views.length - 1]
      if (view === undefined) return null
      for (const divider of view.frame.dividers) {
        const band = divider.band
        const inside =
          x >= band.x && x < band.x + band.width && y >= band.y && y < band.y + band.height
        if (inside) {
          return {
            part: 'Panel Divider',
            entry: null,
            format: null,
            taskGroupId: null,
            resourceUid: null,
            dividerPanel: divider.panel,
            noticeDismissKey: null,
          }
        }
      }
      return null
    },
  }
  return {
    wiring: { surface, language },
    last: () => {
      const view = views[views.length - 1]
      if (view === undefined) throw new Error('the surface was given no description')
      return view
    },
  }
}

afterEach(() => {
  if (realRaf === undefined) delete (globalThis as any).requestAnimationFrame
  else (globalThis as any).requestAnimationFrame = realRaf
})

const NO_MODIFIERS: InputModifiers = { ctrl: false, shift: false, alt: false, meta: false }

const key = (which: string, modifiers: Partial<InputModifiers> = {}): KeyInput => ({
  kind: 'key',
  key: which,
  modifiers: { ...NO_MODIFIERS, ...modifiers },
})

const pointer = (
  phase: PointerPhase,
  x: number,
  y: number,
  options: { readonly button?: PointerButton } = {},
): PointerInput => ({
  kind: 'pointer',
  phase,
  button: options.button ?? 'left',
  x,
  y,
  modifiers: { ...NO_MODIFIERS },
  clickCount: 1,
})

// Spec: SK-6
const UNDO = (): HumanInput => key('Z', { ctrl: true })
// Spec: SK-8, IN-4
const ESCAPE = (): HumanInput => key('Esc')

interface Stage {
  readonly loop: FrameLoop
  readonly pane: ScreenPane
  send(input: HumanInput): void
}

function stage(): Stage {
  const pane = screenPane()
  const pen = host()
  const loop = frameLoop(pen.surface as any, fixtureDocument(), SCREEN, pane.wiring)
  const send = (input: HumanInput): void => {
    loop.receiveInput(input)
    pen.runAnimationFrames()
  }
  // Why: the first frame is owed by making the loop, not by FT-3, so it is
  // drained before any case reads current().
  pen.runAnimationFrames()
  return { loop, pane, send }
}

const frameOf = (loop: FrameLoop) => {
  const values = loop.current()
  if (values === null) throw new Error('the loop has run no frame')
  return values
}

const drawnTask = (loop: FrameLoop, uid: number): TaskGeometry => {
  const found = frameOf(loop).geometry.tasks.find((one) => one.taskUid === uid)
  if (found === undefined) throw new Error(`Task ${uid} is not in this frame`)
  return found
}

function outlineOf(bar: BarGeometry | null): readonly Point[] {
  if (bar === null) throw new Error('the Task has no plan bar')
  if (bar.form !== 'outline') {
    throw new Error(`the plan bar came out as a ${bar.form}, which table T-012a gives no fade`)
  }
  return bar.points
}

// Why: points are identified by what T-012a says each one is, not by array
// order, so a renderer starting at another corner is not failed for it.
function numberedPoints(points: readonly Point[]): Map<number, Point> {
  expect(points.length, 'table T-012a: 多角形は 4 点を次の順に結ぶ').toBe(4)
  const ys = points.map((one) => one.y)
  const top = Math.min(...ys)
  const bottom = Math.max(...ys)
  const onTop = points.filter((one) => one.y === top).sort((a, b) => a.x - b.x)
  const onBottom = points.filter((one) => one.y === bottom).sort((a, b) => a.x - b.x)
  expect(onTop.length, 'table T-012a puts 点 3 and 点 4 on the bar\'s top edge').toBe(2)
  expect(onBottom.length, 'table T-012a puts 点 1 and 点 2 on the bar\'s bottom edge').toBe(2)
  const by = new Map<number, Point>()
  for (const [number, where] of OUTLINE) {
    if (where.y !== TOP && where.y !== BOTTOM) {
      throw new Error(`table T-012a 点 ${number} has a 縦 this file cannot read: ${where.y}`)
    }
    const edge = where.y === TOP ? onTop : onBottom
    // Why: on each edge the point whose x names a fade is the inner one; the one
    // naming start or end alone is the outer corner.
    const isInner = where.x.includes('fade')
    const left = edge[0] as Point
    const right = edge[1] as Point
    if (where.y === TOP) by.set(number, isInner ? left : right)
    else by.set(number, isInner ? right : left)
  }
  return by
}

// Summary: The helper shall measure the width of one drawn day in pixels from the fade the document holds.
function pxPerDay(loop: FrameLoop): number {
  const by = numberedPoints(outlineOf(drawnTask(loop, FADED_UID).plan))
  const one = by.get(1) as Point
  const four = by.get(4) as Point
  const task = taskOf(loop, FADED_UID)
  const days = task.grs.startSlopeCalendarDays ?? 0
  expect(days, 'the fixture Task must carry a fade for this scale to exist').toBeGreaterThan(0)
  return (four.x - one.x) / days
}

function fadeHandlesOf(loop: FrameLoop): readonly Point[] {
  return drawnTask(loop, FADED_UID).fadeHandles
}

function selectTheTask(built: Stage): void {
  const points = outlineOf(drawnTask(built.loop, FADED_UID).plan)
  const xs = points.map((one) => one.x)
  const ys = points.map((one) => one.y)
  const at = {
    x: (Math.min(...xs) + Math.max(...xs)) / 2,
    y: (Math.min(...ys) + Math.max(...ys)) / 2,
  }
  built.send(pointer('down', at.x, at.y))
  built.send(pointer('up', at.x, at.y))
}

// Spec: MK-13, FR-072
function openThePanelOnTheTask(built: Stage): void {
  const points = outlineOf(drawnTask(built.loop, FADED_UID).plan)
  const xs = points.map((one) => one.x)
  const ys = points.map((one) => one.y)
  const at = { x: (Math.min(...xs) + Math.max(...xs)) / 2, y: (Math.min(...ys) + Math.max(...ys)) / 2 }
  built.send({ ...pointer('down', at.x, at.y), clickCount: 2 })
  built.send({ ...pointer('up', at.x, at.y), clickCount: 2 })
  if (built.pane.last().propertiesPanel === null) throw new Error('MK-13 did not put the property panel up')
}

function withFadeHandles(): Stage {
  const built = stage()
  selectTheTask(built)
  expect(
    fadeHandlesOf(built.loop).length,
    'FR-075 (MUST): 掴み点は選択しているタスクにだけ出すこと -- and this Task is selected',
  ).toBe(2)
  return built
}

function bandOf(built: Stage, panel: 'taskGroupPanel' | 'propertiesPanel') {
  const found = built.pane.last().frame.dividers.find((one) => one.panel === panel)
  if (found === undefined) throw new Error(`no Panel Divider was drawn for the ${panel}`)
  return found.band
}

// Spec: FR-051, S-134
// Why: the band lies on the boundary, so pressing its center makes FR-052's
// pointer width one number under either reading of it.
function boundaryOf(built: Stage, panel: 'taskGroupPanel' | 'propertiesPanel'): Point {
  const band = bandOf(built, panel)
  return { x: band.x + band.width / 2, y: band.y + band.height / 2 }
}

const drawnPanelWidth = (loop: FrameLoop): number => frameOf(loop).regions.taskGroupPanel.width
const storedPanelWidth = (loop: FrameLoop): number => settingsOf(loop).taskGroupPanelWidthPx

describe('the fixture draws what the fade rows are about', () => {
  it('draws the plan bar as an area of four points (FD-5, table T-012a)', () => {
    const built = stage()
    expect(outlineOf(drawnTask(built.loop, FADED_UID).plan)).toHaveLength(4)
  })

  it('gives the Task two DIFFERENT non-zero fades, so FD-4 does not collapse the points', () => {
    const built = stage()
    const task = taskOf(built.loop, FADED_UID)
    expect(task.grs.startSlopeCalendarDays).toBeGreaterThan(0)
    expect(task.grs.finishSlopeCalendarDays).toBeGreaterThan(0)
    expect(task.grs.startSlopeCalendarDays).not.toBe(task.grs.finishSlopeCalendarDays)
  })

  it('draws no grab point until the Task is selected (FR-075, MUST)', () => {
    const built = stage()
    expect(
      fadeHandlesOf(built.loop),
      'FR-075: 掴み点は選択しているタスクにだけ出すこと（MUST）',
    ).toHaveLength(0)
  })

  it('draws both grab points once the Task is clicked (SL-2 of table T-023c)', () => {
    const built = withFadeHandles()
    expect(fadeHandlesOf(built.loop)).toHaveLength(2)
  })

  it('reads the two 基準点 cells of table T-266 as numbered points of table T-012a', () => {
    expect(pointNamedBy('GA-7'), 'table T-266 GA-7 基準点').toBe(4)
    expect(pointNamedBy('GA-8'), 'table T-266 GA-8 基準点').toBe(2)
  })
})

describe('table T-266: GA-7 sits on 点 4 and GA-8 on 点 2 of table T-012a', () => {
  it('puts GA-7 exactly on the point its 基準点 cell names', () => {
    const built = withFadeHandles()
    const by = numberedPoints(outlineOf(drawnTask(built.loop, FADED_UID).plan))
    expect(
      fadeHandlesOf(built.loop)[0],
      'table T-266 GA-7 基準点: 表 T-012a の 点 4（予定の上辺）',
    ).toEqual(by.get(pointNamedBy('GA-7')))
  })

  it('puts GA-8 exactly on the point its 基準点 cell names', () => {
    const built = withFadeHandles()
    const by = numberedPoints(outlineOf(drawnTask(built.loop, FADED_UID).plan))
    expect(
      fadeHandlesOf(built.loop)[1],
      'table T-266 GA-8 基準点: 表 T-012a の 点 2（予定の下辺）',
    ).toEqual(by.get(pointNamedBy('GA-8')))
  })

  it('does not put either of them on the bar\'s own corner (FD-4 is not this Task)', () => {
    const built = withFadeHandles()
    const points = outlineOf(drawnTask(built.loop, FADED_UID).plan)
    const xs = points.map((one) => one.x)
    const [gr1, gr2] = fadeHandlesOf(built.loop) as [Point, Point]
    expect(gr1.x, 'table T-012a 点 4 = start + fadeIn').toBeGreaterThan(Math.min(...xs))
    expect(gr2.x, 'table T-012a 点 2 = end − fadeOut').toBeLessThan(Math.max(...xs))
  })

  it('sets the two offsets in the ratio of the two fades (table T-012a)', () => {
    const built = withFadeHandles()
    const by = numberedPoints(outlineOf(drawnTask(built.loop, FADED_UID).plan))
    const at = (number: number): Point => by.get(number) as Point
    const task = taskOf(built.loop, FADED_UID)
    const inOffset = at(4).x - at(1).x
    const outOffset = at(3).x - at(2).x
    expect(inOffset / outOffset).toBeCloseTo(
      (task.grs.startSlopeCalendarDays as number) / (task.grs.finishSlopeCalendarDays as number),
      6,
    )
  })
})

// Why: a day's own edge is the rounding tie and floating point lands on either
// side of it; a quarter in is inside the target day under both readings.
const A_QUARTER_INTO_THE_DAY = 0.25

const insideTheDay = (fromX: number, days: number, scale: number): number =>
  fromX + (days + A_QUARTER_INTO_THE_DAY) * scale

// Spec: T-023d, GA-7, GA-8
describe('table T-023d: while GA-7 is held the fade is DRAWN and not WRITTEN', () => {
  // Summary: The helper shall carry a held grab point into the day `days` along and return where that day begins as dayEdge.
  function dragGrabPoint(
    built: Stage,
    handle: 0 | 1,
    days: number,
  ): { readonly to: Point; readonly dayEdge: number } {
    const scale = pxPerDay(built.loop)
    const from = fadeHandlesOf(built.loop)[handle] as Point
    const to = { x: insideTheDay(from.x, days, scale), y: from.y }
    built.send(pointer('down', from.x, from.y))
    built.send(pointer('move', to.x, to.y))
    return { to, dayEdge: from.x + days * scale }
  }

  it('moves the drawn grab point to the day the pointer names (MUST)', () => {
    const built = withFadeHandles()
    const before = fadeHandlesOf(built.loop)[0] as Point
    const { dayEdge } = dragGrabPoint(built, 0, 3)
    const now = fadeHandlesOf(built.loop)[0] as Point
    expect(
      now.x,
      'T-023d: 掴んでいるあいだ……掴み点はポインターが決める日に置くこと（MUST）',
    ).toBeCloseTo(dayEdge, 6)
    expect(now.x).toBeGreaterThan(before.x)
  })

  it('puts it on the DAY and not under the pointer (MUST)', () => {
    // Why: a grab point that tracked the pointer would pass every case above; the
    // pointer stands a quarter day past an edge so only one answer is the day.
    const built = withFadeHandles()
    const { to, dayEdge } = dragGrabPoint(built, 0, 3)
    const now = fadeHandlesOf(built.loop)[0] as Point
    expect(now.x, 'the picture followed the pointer rather than the day').not.toBeCloseTo(to.x, 6)
    expect(now.x).toBeCloseTo(dayEdge, 6)
  })

  it('redraws the whole fade shape, not the grab point alone (MUST)', () => {
    const built = withFadeHandles()
    const wasAt = numberedPoints(outlineOf(drawnTask(built.loop, FADED_UID).plan)).get(4) as Point
    const { dayEdge } = dragGrabPoint(built, 0, 3)
    const nowAt = numberedPoints(outlineOf(drawnTask(built.loop, FADED_UID).plan)).get(4) as Point
    expect(
      nowAt.x,
      'T-023d: 置くことになるフェードの形と掴み点を描いて示すこと（MUST）',
    ).toBeCloseTo(dayEdge, 6)
    expect(nowAt.x).toBeGreaterThan(wasAt.x)
  })

  it('leaves `fadeInDays` in the document untouched while the button is down (MUST NOT)', () => {
    const built = withFadeHandles()
    const before = taskOf(built.loop, FADED_UID).grs.startSlopeCalendarDays
    dragGrabPoint(built, 0, 3)
    expect(
      taskOf(built.loop, FADED_UID).grs.startSlopeCalendarDays,
      'T-023d: ⛔ 掴んでいるあいだ日数を文書へ書いてはならない（MUST NOT）（FR-031）',
    ).toBe(before)
  })

  it('writes nothing on any of a run of moves (MUST NOT)', () => {
    const built = withFadeHandles()
    const before = structuredClone(taskOf(built.loop, FADED_UID))
    const scale = pxPerDay(built.loop)
    const from = fadeHandlesOf(built.loop)[0] as Point
    built.send(pointer('down', from.x, from.y))
    for (const days of [1, 2, 3, 4]) {
      built.send(pointer('move', from.x + days * scale, from.y))
      expect(taskOf(built.loop, FADED_UID)).toEqual(before)
    }
  })

  it('follows a move of ONE day, so no threshold stands in front of the drag', () => {
    // Why: one day is the smallest travel that names a different day, so it is
    // the smallest the picture can be required to answer.
    const built = withFadeHandles()
    const before = fadeHandlesOf(built.loop)[0] as Point
    const { dayEdge } = dragGrabPoint(built, 0, 1)
    expect(
      (fadeHandlesOf(built.loop)[0] as Point).x,
      'T-023d: ⛔ ドラッグの開始にしきい値を設けてはならない（MUST NOT）',
    ).toBeCloseTo(dayEdge, 6)
    expect((fadeHandlesOf(built.loop)[0] as Point).x).toBeGreaterThan(before.x)
  })

  it('carries GA-8 the same way (its own half of the closing rule)', () => {
    const built = withFadeHandles()
    const before = taskOf(built.loop, FADED_UID).grs.finishSlopeCalendarDays
    const wasAt = fadeHandlesOf(built.loop)[1] as Point
    // Why: leftwards, because point 2 is end minus fadeOut: a longer fade out
    // carries this grab point towards the start.
    const { dayEdge } = dragGrabPoint(built, 1, -2)
    const now = fadeHandlesOf(built.loop)[1] as Point
    expect(now.x, 'T-266 GA-8: 掴み点はポインターが決める日に置くこと（MUST）').toBeCloseTo(
      dayEdge,
      6,
    )
    expect(now.x).toBeLessThan(wasAt.x)
    expect(taskOf(built.loop, FADED_UID).grs.finishSlopeCalendarDays).toBe(before)
  })
})

describe('table T-028 IN-1: the fade is settled on the release', () => {
  it('writes the day the pointer left the grab point on', () => {
    const built = withFadeHandles()
    const scale = pxPerDay(built.loop)
    const from = fadeHandlesOf(built.loop)[0] as Point
    const to = { x: insideTheDay(from.x, 3, scale), y: from.y }
    built.send(pointer('down', from.x, from.y))
    built.send(pointer('move', to.x, to.y))
    built.send(pointer('up', to.x, to.y))
    expect(
      taskOf(built.loop, FADED_UID).grs.startSlopeCalendarDays,
      'T-023d: `GA-7` は `start` からの日数 …… 1 日単位に四捨五入する',
    ).toBe(FADE_IN_DAYS + 3)
  })

  it('draws the settled fade from the document once the button is up', () => {
    const built = withFadeHandles()
    const scale = pxPerDay(built.loop)
    const from = fadeHandlesOf(built.loop)[0] as Point
    const to = { x: insideTheDay(from.x, 3, scale), y: from.y }
    built.send(pointer('down', from.x, from.y))
    built.send(pointer('move', to.x, to.y))
    built.send(pointer('up', to.x, to.y))
    const by = numberedPoints(outlineOf(drawnTask(built.loop, FADED_UID).plan))
    const one = by.get(1) as Point
    const four = by.get(4) as Point
    expect((four.x - one.x) / scale).toBeCloseTo(
      taskOf(built.loop, FADED_UID).grs.startSlopeCalendarDays as number,
      6,
    )
  })

  it('leaves the document alone on moves that come after the release', () => {
    const built = withFadeHandles()
    const scale = pxPerDay(built.loop)
    const from = fadeHandlesOf(built.loop)[0] as Point
    const to = { x: insideTheDay(from.x, 3, scale), y: from.y }
    built.send(pointer('down', from.x, from.y))
    built.send(pointer('move', to.x, to.y))
    built.send(pointer('up', to.x, to.y))
    const settled = structuredClone(taskOf(built.loop, FADED_UID))
    built.send(pointer('move', to.x + 4 * scale, to.y))
    built.send(pointer('move', to.x + 8 * scale, to.y))
    expect(taskOf(built.loop, FADED_UID)).toEqual(settled)
  })

  it('⛔ MUST: rounds to whole days -- both sides of one day boundary settle on the SAME day', () => {
    // Why: the two presses stand a sliver either side of one boundary: rounding
    // settles both on it, truncating would settle them a day apart.
    const A_SLIVER_OF_A_DAY = 0.02
    const CARRIED = 3

    const settledFrom = (offsetInDays: number): number => {
      const built = withFadeHandles()
      const scale = pxPerDay(built.loop)
      const from = fadeHandlesOf(built.loop)[0] as Point
      const at = from.x + (CARRIED + offsetInDays) * scale
      built.send(pointer('down', from.x, from.y))
      built.send(pointer('move', at, from.y))
      built.send(pointer('up', at, from.y))
      return taskOf(built.loop, FADED_UID).grs.startSlopeCalendarDays as number
    }

    const justBefore = settledFrom(-A_SLIVER_OF_A_DAY)
    const justAfter = settledFrom(+A_SLIVER_OF_A_DAY)

    expect(
      justBefore,
      'T-023d: いずれも 1 日単位に四捨五入する -- a sliver short of the boundary still names its day',
    ).toBe(FADE_IN_DAYS + CARRIED)
    expect(
      justAfter,
      'T-023d: いずれも 1 日単位に四捨五入する -- a sliver past the boundary names the same day',
    ).toBe(FADE_IN_DAYS + CARRIED)
    expect(justBefore, 'one boundary, two answers').toBe(justAfter)
  })
})

describe('FR-031: one whole drag is ONE undo step', () => {
  // Spec: IMPS-217
  it('takes the fade back to where the drag began, in a single undo', () => {
    const built = withFadeHandles()
    const scale = pxPerDay(built.loop)
    const from = fadeHandlesOf(built.loop)[0] as Point
    built.send(pointer('down', from.x, from.y))
    for (const days of [1, 2, 3, 4]) {
      built.send(pointer('move', insideTheDay(from.x, days, scale), from.y))
    }
    built.send(pointer('up', insideTheDay(from.x, 4, scale), from.y))
    expect(taskOf(built.loop, FADED_UID).grs.startSlopeCalendarDays).toBe(FADE_IN_DAYS + 4)

    built.send(UNDO())
    expect(
      taskOf(built.loop, FADED_UID).grs.startSlopeCalendarDays,
      'FR-031: 文書を変えるドラッグ 1 回を 1 段にまとめること（MUST）',
    ).toBe(FADE_IN_DAYS)
  })

  it('has nothing of that drag left to undo a second time', () => {
    const built = withFadeHandles()
    const scale = pxPerDay(built.loop)
    const from = fadeHandlesOf(built.loop)[0] as Point
    built.send(pointer('down', from.x, from.y))
    for (const days of [1, 2, 3, 4]) {
      built.send(pointer('move', insideTheDay(from.x, days, scale), from.y))
    }
    built.send(pointer('up', insideTheDay(from.x, 4, scale), from.y))
    built.send(UNDO())
    built.send(UNDO())
    expect(
      taskOf(built.loop, FADED_UID).grs.startSlopeCalendarDays,
      'FR-031: 押してから離すまでの途中経過を段に刻むと、1 本のバーを動かしただけで履歴が数十段埋まる',
    ).toBe(FADE_IN_DAYS)
  })
})

describe('table T-028 IN-1a: a lost pointer abandons the fade drag', () => {
  it('writes nothing at all', () => {
    const built = withFadeHandles()
    const before = structuredClone(taskOf(built.loop, FADED_UID))
    const scale = pxPerDay(built.loop)
    const from = fadeHandlesOf(built.loop)[0] as Point
    built.send(pointer('down', from.x, from.y))
    built.send(pointer('move', insideTheDay(from.x, 3, scale), from.y))
    built.send(pointer('lost', insideTheDay(from.x, 3, scale), from.y))
    expect(
      taskOf(built.loop, FADED_UID),
      'IN-1a: ボタンを離す前に窓の外でポインターが失われたときは、ドラッグを中断として終わらせること（MUST）',
    ).toEqual(before)
  })

  it('puts the picture back where the document says it is', () => {
    const built = withFadeHandles()
    const before = fadeHandlesOf(built.loop)[0] as Point
    const scale = pxPerDay(built.loop)
    built.send(pointer('down', before.x, before.y))
    built.send(pointer('move', insideTheDay(before.x, 3, scale), before.y))
    built.send(pointer('lost', insideTheDay(before.x, 3, scale), before.y))
    expect(
      fadeHandlesOf(built.loop)[0],
      'the gesture is over and nothing was written, so table T-012a draws the fade the Task holds',
    ).toEqual(before)
  })

  it('lets a later drag settle normally, so the gesture really ended', () => {
    const built = withFadeHandles()
    const scale = pxPerDay(built.loop)
    const from = fadeHandlesOf(built.loop)[0] as Point
    built.send(pointer('down', from.x, from.y))
    built.send(pointer('move', insideTheDay(from.x, 3, scale), from.y))
    built.send(pointer('lost', insideTheDay(from.x, 3, scale), from.y))
    built.send(pointer('down', from.x, from.y))
    built.send(pointer('move', insideTheDay(from.x, 2, scale), from.y))
    built.send(pointer('up', insideTheDay(from.x, 2, scale), from.y))
    expect(taskOf(built.loop, FADED_UID).grs.startSlopeCalendarDays).toBe(FADE_IN_DAYS + 2)
  })
})

describe('table T-028 IN-1 / IN-4: Esc interrupts the fade drag', () => {
  it('writes nothing and puts the picture back', () => {
    const built = withFadeHandles()
    const before = structuredClone(taskOf(built.loop, FADED_UID))
    const wasAt = fadeHandlesOf(built.loop)[0] as Point
    const scale = pxPerDay(built.loop)
    built.send(pointer('down', wasAt.x, wasAt.y))
    built.send(pointer('move', insideTheDay(wasAt.x, 3, scale), wasAt.y))
    built.send(ESCAPE())
    expect(taskOf(built.loop, FADED_UID), 'IN-1: 中断は `Esc` で行い').toEqual(before)
    expect(fadeHandlesOf(built.loop)[0]).toEqual(wasAt)
  })
})

describe('FR-052: while the boundary is held the widths are DRAWN and not WRITTEN', () => {
  it('draws a grab band on the task group panel\'s boundary (S-134)', () => {
    const built = stage()
    const band = bandOf(built, 'taskGroupPanel')
    const boundary = boundaryOf(built, 'taskGroupPanel')
    const panel = frameOf(built.loop).regions.taskGroupPanel
    expect(band.width, 'S-134: 境界に重なる 8px').toBeGreaterThan(0)
    expect(boundary.x, 'S-134: the band lies ON the boundary').toBeCloseTo(panel.x + panel.width, 6)
  })

  // Spec: IMPS-1784
  it('moves the drawn width with the pointer (MUST)', () => {
    const built = stage()
    const at = boundaryOf(built, 'taskGroupPanel')
    const was = drawnPanelWidth(built.loop)
    built.send(pointer('down', at.x, at.y))
    built.send(pointer('move', at.x + 40, at.y))
    expect(
      drawnPanelWidth(built.loop),
      'FR-052: 境界を掴んでいるあいだ、その時点のポインター位置が決める 2 つの幅で画面を描いて示すこと（MUST）',
    ).toBeCloseTo(was + 40, 6)
  })

  it('follows every move, not only the last one (MUST)', () => {
    const built = stage()
    const at = boundaryOf(built, 'taskGroupPanel')
    const was = drawnPanelWidth(built.loop)
    built.send(pointer('down', at.x, at.y))
    for (const travel of [10, 25, 60, 35]) {
      built.send(pointer('move', at.x + travel, at.y))
      expect(drawnPanelWidth(built.loop)).toBeCloseTo(was + travel, 6)
    }
  })

  // Spec: IMPS-1801
  it('leaves the stored width untouched while the button is down (MUST NOT)', () => {
    const built = stage()
    const at = boundaryOf(built, 'taskGroupPanel')
    const stored = storedPanelWidth(built.loop)
    built.send(pointer('down', at.x, at.y))
    for (const travel of [10, 25, 60]) {
      built.send(pointer('move', at.x + travel, at.y))
      expect(
        storedPanelWidth(built.loop),
        'FR-052: ⛔ 掴んでいるあいだ、その幅を文書へ書いてはならない（MUST NOT）',
      ).toBe(stored)
    }
  })

  it('stops the drawn width at the floor while the pointer is left of it (MUST)', () => {
    const built = stage()
    const at = boundaryOf(built, 'taskGroupPanel')
    const was = drawnPanelWidth(built.loop)
    expect(was, 'premise: at rest the panel stands on its floor, above S-79 x the drawn ratio').toBeGreaterThan(
      storedPanelWidth(built.loop) * DEFAULT_DISPLAY_RATIO,
    )
    built.send(pointer('down', at.x, at.y))
    built.send(pointer('move', at.x - 30, at.y))
    expect(
      drawnPanelWidth(built.loop),
      'FR-052: ⭐ ただしタスクグループパネルの幅は、ポインター位置が決める幅が `FR-039` の 表 T-252 の後の段が定める床を下回るとき、床で止めて描くこと（MUST）',
    ).toBeCloseTo(was, 6)
  })

  it('measures the frame with the picture\'s widths, not the stored ones', () => {
    const built = stage()
    const at = boundaryOf(built, 'taskGroupPanel')
    const was = drawnPanelWidth(built.loop)
    built.send(pointer('down', at.x, at.y))
    built.send(pointer('move', at.x + 40, at.y))
    expect(
      (frameOf(built.loop).settingsMeasuredWith as any).taskGroupPanelWidthPx,
      'the settings this frame was measured with are the ones it DREW: the drawn width over the drawn ratio (T-252)',
    ).toBeCloseTo((was + 40) / PANEL_SETTLE_RATIO, 6)
  })

  // Spec: IMPS-1800
  it('settles the width on the release (IN-1)', () => {
    const built = stage()
    const at = boundaryOf(built, 'taskGroupPanel')
    const was = drawnPanelWidth(built.loop)
    const stored = storedPanelWidth(built.loop)
    expect(was, 'premise: the press starts on the floor, so S-79 + travel / ratio is not the answer').toBeGreaterThan(
      stored * DEFAULT_DISPLAY_RATIO,
    )
    built.send(pointer('down', at.x, at.y))
    built.send(pointer('move', at.x + 40, at.y))
    built.send(pointer('up', at.x + 40, at.y))
    expect(
      storedPanelWidth(built.loop),
      'FR-052: 確定は 表 T-028 の IN-1 に従う -- T-252: 離した時点で描いた幅が本段の床より広ければ、描いた幅を描く比で割った値',
    ).toBeCloseTo((was + 40) / PANEL_SETTLE_RATIO, 6)
    expect(drawnPanelWidth(built.loop)).toBeCloseTo(was + 40, 6)
  })

  it('keeps the stored width when released left of the floor, being under floor / ratio (T-252, MUST)', () => {
    const built = stage()
    const at = boundaryOf(built, 'taskGroupPanel')
    const was = drawnPanelWidth(built.loop)
    const stored = storedPanelWidth(built.loop)
    expect(
      was / DEFAULT_DISPLAY_RATIO,
      'premise and control: at rest the panel stands on its floor, and storing floor / ratio would widen it',
    ).toBeGreaterThan(stored)
    built.send(pointer('down', at.x, at.y))
    built.send(pointer('move', at.x - 30, at.y))
    built.send(pointer('up', at.x - 30, at.y))
    expect(
      storedPanelWidth(built.loop),
      'T-252: 床と等しければ（`FR-052` が床で止めて描いているときを含む）、いま保存している `S-79` と、床を描く比で割った値の小さい方とすること（MUST）',
    ).toBeCloseTo(stored, 6)
    expect(drawnPanelWidth(built.loop)).toBeCloseTo(was, 6)
  })

  it('DFC-639 1, 2, 4, MUST: the width drawn while held is the width drawn once released at that pointer position', () => {
    for (const travel of [-300, -30, -1, 0, 1, 15, 40, 120]) {
      const built = stage()
      const at = boundaryOf(built, 'taskGroupPanel')
      built.send(pointer('down', at.x, at.y))
      built.send(pointer('move', at.x + travel, at.y))
      const held = drawnPanelWidth(built.loop)
      built.send(pointer('up', at.x + travel, at.y))
      expect(drawnPanelWidth(built.loop), `FR-052: held at travel ${travel}, released at the same place`).toBeCloseTo(held, 6)
    }
  })

  it('DFC-638 / DFC-639 3, MUST NOT: a release that leaves the stored width as it was is no unsaved edit and no undo step', () => {
    const released = (travel: number) => {
      const built = stage()
      const at = boundaryOf(built, 'taskGroupPanel')
      const stored = storedPanelWidth(built.loop)
      built.send(pointer('down', at.x, at.y))
      if (travel !== 0) built.send(pointer('move', at.x + travel, at.y))
      built.send(pointer('up', at.x + travel, at.y))
      return { built, stored }
    }
    for (const travel of [0, -30]) {
      const { built, stored } = released(travel)
      expect(storedPanelWidth(built.loop), `travel ${travel}: the stored width is as it was`).toBeCloseTo(stored, 6)
      expect(
        built.loop.hasUnsavedEdits(),
        `travel ${travel}. FR-100: no unsaved edit when the write changed nothing; T-252: the same value is not written`,
      ).toBe(false)
    }
    const { built } = released(40)
    expect(built.loop.hasUnsavedEdits(), 'control: a release that did move the stored width is an unsaved edit').toBe(true)
  })

  it('settles it once: later moves with no button change nothing', () => {
    const built = stage()
    const at = boundaryOf(built, 'taskGroupPanel')
    const was = drawnPanelWidth(built.loop)
    built.send(pointer('down', at.x, at.y))
    built.send(pointer('move', at.x + 40, at.y))
    built.send(pointer('up', at.x + 40, at.y))
    built.send(pointer('move', at.x + 90, at.y))
    built.send(pointer('move', at.x + 140, at.y))
    expect(storedPanelWidth(built.loop)).toBeCloseTo((was + 40) / PANEL_SETTLE_RATIO, 6)
  })

  it('changes the OTHER panel from its own boundary (a screen value, CR-572)', () => {
    const built = stage()
    // Step: MK-13 puts the property panel up at the screen value S-171
    openThePanelOnTheTask(built)
    const at = boundaryOf(built, 'propertiesPanel')
    const drawn = frameOf(built.loop).regions.propertiesPanel.width
    expect(drawn, 'premise: the panel is up and wider than zero').toBeGreaterThan(0)
    built.send(pointer('down', at.x, at.y))
    built.send(pointer('move', at.x - 120, at.y))
    expect(
      frameOf(built.loop).regions.propertiesPanel.width,
      'FR-052: その時点のポインター位置が決める 2 つの幅で画面を描いて示すこと（MUST）',
    ).toBeCloseTo(drawn + 120, 6)
    built.send(pointer('up', at.x - 120, at.y))
    expect(frameOf(built.loop).regions.propertiesPanel.width, 'FR-052: 確定は IN-1 に従う').toBeCloseTo(
      drawn + 120,
      6,
    )
    expect(
      settingsOf(built.loop),
      'FR-052: ⛔ プロパティパネルの幅を、文書にもブラウザーの保管庫にも書いてはならない（MUST NOT）',
    ).not.toHaveProperty('propertyPanelWidth')
  })

  it('abandons the drag when the pointer is lost (IN-1a)', () => {
    const built = stage()
    const at = boundaryOf(built, 'taskGroupPanel')
    const stored = storedPanelWidth(built.loop)
    const was = drawnPanelWidth(built.loop)
    built.send(pointer('down', at.x, at.y))
    built.send(pointer('move', at.x + 40, at.y))
    built.send(pointer('lost', at.x + 40, at.y))
    expect(
      storedPanelWidth(built.loop),
      'IN-1a: ドラッグを中断として終わらせること（MUST）',
    ).toBe(stored)
    expect(
      drawnPanelWidth(built.loop),
      'nothing is held any more, so the picture is the one drawn before the press again (T-252: S-79 x ratio or the floor)',
    ).toBeCloseTo(was, 6)
  })

  it('abandons the drag on Esc (IN-1 / IN-4)', () => {
    const built = stage()
    const at = boundaryOf(built, 'taskGroupPanel')
    const stored = storedPanelWidth(built.loop)
    const was = drawnPanelWidth(built.loop)
    built.send(pointer('down', at.x, at.y))
    built.send(pointer('move', at.x + 40, at.y))
    built.send(ESCAPE())
    expect(storedPanelWidth(built.loop), 'IN-1: 中断は `Esc` で行い').toBe(stored)
    expect(drawnPanelWidth(built.loop)).toBeCloseTo(was, 6)
  })
})

describe('table T-027 UN-16: undoing an edit must not take the panel width back', () => {
  // Why: the width is a documentSettings key (S-79), so a step carrying the whole
  // document would roll it back on an undo of the fade, which UN-16 refuses.
  it('leaves the divider\'s width alone when the fade edit is undone', () => {
    const built = withFadeHandles()
    const scale = pxPerDay(built.loop)
    const from = fadeHandlesOf(built.loop)[0] as Point
    built.send(pointer('down', from.x, from.y))
    built.send(pointer('move', from.x + 3 * scale, from.y))
    built.send(pointer('up', from.x + 3 * scale, from.y))
    expect(taskOf(built.loop, FADED_UID).grs.startSlopeCalendarDays).toBe(FADE_IN_DAYS + 3)

    const at = boundaryOf(built, 'taskGroupPanel')
    const settled = (drawnPanelWidth(built.loop) + 40) / PANEL_SETTLE_RATIO
    built.send(pointer('down', at.x, at.y))
    built.send(pointer('move', at.x + 40, at.y))
    built.send(pointer('up', at.x + 40, at.y))
    expect(storedPanelWidth(built.loop)).toBeCloseTo(settled, 6)

    built.send(UNDO())
    // Why: soft, so a failure reports both halves: whether the width came back and
    // what the one undo did to the fade edit.
    expect.soft(
      storedPanelWidth(built.loop),
      'T-027 UN-16: 対象外 …… パネル幅（`FR-052`）…… ⚠️ 保存することと戻せることは別である',
    ).toBeCloseTo(settled, 6)
    expect.soft(
      taskOf(built.loop, FADED_UID).grs.startSlopeCalendarDays,
      'UN-3 IS a target, so this is the half of the undo that must happen',
    ).toBe(FADE_IN_DAYS)
  })
})

describe('FD-6 and IV-12: the fade a release writes is cut to the Task', () => {
  const CALENDAR_DAYS = Math.round(
    (Date.parse(`${FADE_FINISH}T00:00:00Z`) - Date.parse(`${FADE_START}T00:00:00Z`)) / 86_400_000,
  )

  it('cuts `fadeInDays` to the Task\'s own span, however far the pointer went', () => {
    const built = withFadeHandles()
    const scale = pxPerDay(built.loop)
    const from = fadeHandlesOf(built.loop)[0] as Point
    const far = from.x + (CALENDAR_DAYS + 20) * scale
    built.send(pointer('down', from.x, from.y))
    built.send(pointer('move', far, from.y))
    built.send(pointer('up', far, from.y))
    expect(
      taskOf(built.loop, FADED_UID).grs.startSlopeCalendarDays as number,
      'FD-6: `fadeIn` を `[0, 期間]` に丸めた後……本表の「期間」は暦日で数えること（MUST）',
      // Why: the weaker reading of the span on purpose: FD-6 does not say whether it
      // counts the finishing day.
    ).toBeLessThanOrEqual(CALENDAR_DAYS + 1)
  })

  it('never lets the two fades add up to more than the span (IV-12)', () => {
    const built = withFadeHandles()
    const scale = pxPerDay(built.loop)
    const from = fadeHandlesOf(built.loop)[0] as Point
    const far = from.x + (CALENDAR_DAYS + 20) * scale
    built.send(pointer('down', from.x, from.y))
    built.send(pointer('move', far, from.y))
    built.send(pointer('up', far, from.y))
    const task = taskOf(built.loop, FADED_UID)
    expect(
      (task.grs.startSlopeCalendarDays ?? 0) + (task.grs.finishSlopeCalendarDays ?? 0),
      'IV-12: `fadeInDays` と `fadeOutDays` の和が、その `Task` の期間を超えないこと',
    ).toBeLessThanOrEqual(CALENDAR_DAYS + 1)
  })

  it('never draws the grab point outside the bar it belongs to', () => {
    // Why: where T-023d's two sentences pull apart, the fade that would be placed
    // wins: a picture of a day that will not be placed misleads.
    const built = withFadeHandles()
    const scale = pxPerDay(built.loop)
    const from = fadeHandlesOf(built.loop)[0] as Point
    const points = outlineOf(drawnTask(built.loop, FADED_UID).plan)
    const right = Math.max(...points.map((one) => one.x))
    const far = from.x + (CALENDAR_DAYS + 20) * scale
    built.send(pointer('down', from.x, from.y))
    built.send(pointer('move', far, from.y))
    expect(
      (fadeHandlesOf(built.loop)[0] as Point).x,
      'T-023d: 置くことになるフェードの形と掴み点を描いて示すこと（MUST）+ FD-6',
    ).toBeLessThanOrEqual(right + 1)
  })
})

describe('FR-052: the pair a release writes keeps the `Task Group Lanes` above zero', () => {
  it('refuses a pair that would leave no `Task Group Lanes` (MUST NOT)', () => {
    const built = stage()
    const at = boundaryOf(built, 'taskGroupPanel')
    const canvas = frameOf(built.loop).regions.scheduleCanvas
    const far = canvas.x + canvas.width + 400
    built.send(pointer('down', at.x, at.y))
    built.send(pointer('move', far, at.y))
    built.send(pointer('up', far, at.y))
    expect(
      frameOf(built.loop).regions.taskGroupArea.width,
      'FR-052: 判定は `Task Group Lanes` の幅が 0 より大きいことをもって行うこと（MUST）……これが 0 以下になる組を受け付けてはならない（MUST NOT）',
    ).toBeGreaterThan(0)
  })

  it('never writes a task group panel width of 0 (MUST NOT)', () => {
    const built = stage()
    const at = boundaryOf(built, 'taskGroupPanel')
    built.send(pointer('down', at.x, at.y))
    built.send(pointer('move', -600, at.y))
    built.send(pointer('up', -600, at.y))
    expect(
      storedPanelWidth(built.loop),
      'FR-052: タスクグループパネルの幅を 0 にできてはならない（MUST NOT）—— 表 T-031 の SC-3',
    ).toBeGreaterThan(0)
  })

  it('keeps the `Task Group Lanes` above zero in the PICTURE too, while the pointer is out there', () => {
    // Why: what to draw for a refused pair is unsettled, but a Task Group Lanes of
    // 0 or less is never accepted, and a collapsed frame has drawn one.
    const built = stage()
    const at = boundaryOf(built, 'taskGroupPanel')
    const canvas = frameOf(built.loop).regions.scheduleCanvas
    built.send(pointer('down', at.x, at.y))
    built.send(pointer('move', canvas.x + canvas.width + 400, at.y))
    expect(frameOf(built.loop).regions.taskGroupArea.width).toBeGreaterThan(0)
  })
})
