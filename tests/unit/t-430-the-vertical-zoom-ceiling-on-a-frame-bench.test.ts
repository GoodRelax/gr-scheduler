// File: t-430-the-vertical-zoom-ceiling-on-a-frame-bench.test: Table T-430 (FR-016) spec-only cases: where IC-15 stops raising zoomY, for other shapes, other display scales and a tall band.

import { readRepoFile } from '../spec-files'
import { join } from 'node:path'

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { InputModifiers, PointerInput } from '../../src/adapter/input-command-translator/input-command-translator'
import type { ScreenPart, ScreenSurface } from '../../src/adapter/screen-renderer/screen-renderer'
import type { Document } from '../../src/entity/document-model/document/document'
import { domScreenSurface, type ScreenTheme } from '../../src/framework/dom-screen-surface/dom-screen-surface'
import { frameLoop, type FrameEnvironment, type FrameLoop } from '../../src/framework/single-html-shell/frame-loop'
import { bare, specTable } from '../contract/spec-table'
import { stage as fakeBrowser, wiringOf } from '../fixtures/fake-browser'
import { DEFAULT_DISPLAY_SCALE, DISPLAY_SCALE_STEPS } from '../fixtures/display-scale'

const numberIn = (cell: string): number => {
  const found = /-?\d+(?:\.\d+)?/.exec(bare(cell).replace(/`/g, ''))
  const value = Number(found?.[0] ?? '')
  if (!Number.isFinite(value)) throw new Error(`no number in ${JSON.stringify(cell)}`)
  return value
}

const settingIn = (table: string, id: string, column: string): number => {
  const row = specTable(table).rows.find((one) => one.id === id)
  if (row === undefined) throw new Error(`table ${table} has no row ${id}`)
  return numberIn(row.by[column] ?? '')
}

// Spec: T-201, T-203
const S_1 = settingIn('T-201', 'S-1', '既定値')
const S_4 = settingIn('T-201', 'S-4', '既定値')
const S_5 = settingIn('T-201', 'S-5', '既定値')
const S_7 = settingIn('T-201', 'S-7', '既定値')
const S_13 = settingIn('T-201', 'S-13', '既定値')
const S_36 = settingIn('T-201', 'S-36', '既定値')
const S_38 = settingIn('T-201', 'S-38', '既定値')
const S_76_FLOOR = settingIn('T-203', 'S-76', '下限')

// Why: IMPS-1469 -- the rectangle name font (S-4 x S-13 x S-5 x S-7 x zoomY) equals the depth-1 task group name font.
const TEXT_SIDE_CEILING = (S_36 * S_38) / (S_4 * S_13 * S_5 * S_7)

const TEMPLATE = JSON.parse(
  readRepoFile(join(process.cwd(), 'src', 'framework', 'single-html-shell', 'startup-template.json'), 'utf8'),
) as Record<string, any>

const LANE = 'bbbbbbbb-0000-4000-8000-000000000001'
const OTHER = 'bbbbbbbb-0000-4000-8000-000000000002'

type Shape = 'rectangle' | 'chevron' | 'arrow' | 'dumbbell' | 'milestone'

interface Asked {
  readonly shape: Shape
  readonly displayScale: number
  // Why: tasks on the same days stack inside one band, so a large count makes the band side of the ceiling win.
  readonly stackedInLane: number
}

const theme = { type: 'theme' } as const

/** @purity pure */
function documentOf(asked: Asked): Document {
  const isMilestone = asked.shape === 'milestone'
  const style = {
    ...(isMilestone ? { milestoneShape: 'diamond' } : { taskShape: asked.shape }),
    fill: { color: theme, opacityPercent: 100 },
    stroke: { color: theme, opacityPercent: 100, widthPx: 1 },
  }
  const task = (uid: number, taskGroupId: string, siblingIndex: number) => ({
    uid,
    name: `Task${uid}`,
    start: '2026-04-01T08:00:00',
    finish: isMilestone ? '2026-04-01T08:00:00' : '2026-04-10T17:00:00',
    milestone: isMilestone,
    percentComplete: 0,
    siblingIndex,
    grs: { style, taskGroupId },
  })
  const tasks = [
    ...Array.from({ length: asked.stackedInLane }, (_one, index) => task(index + 1, LANE, index)),
    task(asked.stackedInLane + 1, OTHER, asked.stackedInLane),
  ]
  const { statusDate: _statusDate, ...project } = structuredClone(TEMPLATE.scheduleData.project)
  return {
    '$schema': TEMPLATE['$schema'],
    grsJsonVersion: TEMPLATE.grsJsonVersion,
    documentStamp: structuredClone(TEMPLATE.documentStamp),
    documentSettings: {
      ...structuredClone(TEMPLATE.documentSettings),
      displayScaleRatio: asked.displayScale,
      scrollPosition: { type: 'fixed', leftEdgeDay: '2026-03-28', leftEdgeDayOffsetPercent: 0, topEdgeTaskGroupId: LANE, topEdgeTaskGroupOffsetPercent: 0 },
      dayWidthPx: S_1 * 4,
      verticalZoom: { ratio: S_76_FLOOR, automaticallyShownDepth: 1 },
    },
    scheduleData: {
      scheduleDataTimeZone: structuredClone(TEMPLATE.scheduleData.scheduleDataTimeZone),
      highestIssuedUid: 500,
      project,
      calendars: structuredClone(TEMPLATE.scheduleData.calendars),
      tasks,
      taskGroups: [
        { id: LANE, name: 'Lane', siblingIndex: 0, style: { color: theme } },
        { id: OTHER, name: 'Other', siblingIndex: 1, style: { color: theme } },
      ],
    },
  } as unknown as Document
}

const SCREEN: FrameEnvironment = { width: 1400, height: 800, appHeaderHeight: 56, scrollbarThickness: 8 }
const THEME: ScreenTheme = { preference: 'light', hue: 214 }
const realRaf = (globalThis as Record<string, unknown>)['requestAnimationFrame']

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Date', 'performance'], now: Date.UTC(2026, 3, 1, 3, 0, 0) })
})

afterEach(() => {
  vi.useRealTimers()
  if (realRaf === undefined) delete (globalThis as Record<string, unknown>)['requestAnimationFrame']
  else (globalThis as Record<string, unknown>)['requestAnimationFrame'] = realRaf
})

const MODS: InputModifiers = { isCtrlPressed: false, isShiftPressed: false, isAltPressed: false, isMetaPressed: false }
const pointer = (phase: 'down' | 'up'): PointerInput => ({ kind: 'pointer', phase, button: 'left', x: 500, y: 20, modifiers: MODS, clickCount: 1 })

interface Bench {
  readonly loop: FrameLoop
  pressIc15(): void
  zoomY(): number
}

/** @purity non-pure */
function bench(document: Document): Bench {
  const waiting: ((time: number) => void)[] = []
  ;(globalThis as Record<string, unknown>)['requestAnimationFrame'] = (callback: (time: number) => void): number => waiting.push(callback)
  const drain = (): void => {
    for (let turn = 0; turn < 8 && waiting.length > 0; turn += 1) {
      for (const callback of waiting.splice(0, waiting.length)) callback(performance.now())
    }
  }
  const browser = fakeBrowser({ 'App Header': 37 })
  const real = domScreenSurface(wiringOf(browser, THEME))
  let part: ScreenPart | null = null
  const surface: ScreenSurface = {
    showScreenView: (view) => real.showScreenView(view),
    readFieldCommit: () => real.readFieldCommit(),
    readScreenPartAt: () => part,
  }
  const loop = frameLoop({ showBeneathPicture: () => undefined } as never, document, SCREEN, { surface, language: 'ja' })
  drain()
  return {
    loop,
    pressIc15: () => {
      part = { part: 'App Header', entry: 'IC-15', format: null, taskGroupId: null, resourceUid: null, dividerPanel: null, notificationDismissKey: null } as ScreenPart
      loop.receiveInput(pointer('down'))
      loop.receiveInput(pointer('up'))
      part = null
      drain()
    },
    zoomY: () => loop.document().documentSettings?.verticalZoom?.ratio as number,
  }
}

/** @purity non-pure */
function ceilingOf(asked: Asked): { built: Bench; ceiling: number } {
  const built = bench(documentOf(asked))
  let before = built.zoomY()
  for (let press = 0; press < 200; press += 1) {
    built.pressIc15()
    const now = built.zoomY()
    if (now === before) return { built, ceiling: now }
    before = now
  }
  throw new Error('IC-15 never stopped raising zoomY')
}

/** @purity pure */
function tallestBandOf(built: Bench): { tallest: number; lanes: number } {
  const frame = built.loop.current()
  if (frame === null || frame === undefined) throw new Error('the loop has drawn no frame')
  return {
    tallest: Math.max(...frame.layout.taskGroups.map((one) => one.height)),
    lanes: frame.regions.taskGroupLanes.height,
  }
}

const QUIET_LANE = 1

describe('T-430 -- the premises read from the manuscript', () => {
  it('the text side of the ceiling is the 176% example of ZE-5', () => {
    expect(Math.round(TEXT_SIDE_CEILING * 100)).toBe(176)
  })

  it('a rectangle document with a quiet band stops at the text side', () => {
    expect(ceilingOf({ shape: 'rectangle', displayScale: DEFAULT_DISPLAY_SCALE, stackedInLane: QUIET_LANE }).ceiling).toBeCloseTo(TEXT_SIDE_CEILING, 6)
  })
})

describe('IMPS-1470 -- the text side is measured as a rectangle, whatever shape is drawn', () => {
  // Spec: IMPS-1470
  it.each<Shape>(['arrow', 'dumbbell', 'chevron', 'milestone'])('a document whose every task is drawn as %s stops where a rectangle stops', (shape) => {
    const { ceiling } = ceilingOf({ shape, displayScale: DEFAULT_DISPLAY_SCALE, stackedInLane: QUIET_LANE })
    expect(ceiling).toBeCloseTo(TEXT_SIDE_CEILING, 6)
  })
})

describe('IMPS-1478 -- both fonts are compared after the display ratio', () => {
  // Spec: IMPS-1478
  it.each(DISPLAY_SCALE_STEPS.map((one) => [one]))('display scale %s: the text side of the ceiling stays where scale 1 puts it', (displayScale) => {
    const { built, ceiling } = ceilingOf({ shape: 'rectangle', displayScale, stackedInLane: QUIET_LANE })
    const band = tallestBandOf(built)
    expect(band.tallest, 'premise: the band side does not win here').toBeLessThan(band.lanes)
    expect(ceiling).toBeCloseTo(TEXT_SIDE_CEILING, 6)
  })
})

describe('IMPS-1479 / IMPS-1476 -- the band side follows the display scale, and its band is the band that is drawn', () => {
  const TALL = 24
  const scales = DISPLAY_SCALE_STEPS.filter((one) => one >= 1 && one <= 1.25)

  // Spec: IMPS-1479
  it('a band of many stacked tasks stops lower as the display scale grows', () => {
    const ceilings = scales.map((displayScale) => ceilingOf({ shape: 'rectangle', displayScale, stackedInLane: TALL }).ceiling)
    for (const one of ceilings) {
      expect(one, 'premise: the band side wins below the text side').toBeLessThan(TEXT_SIDE_CEILING - 0.01)
      expect(one, 'premise: the band side is above the S-76 floor').toBeGreaterThan(S_76_FLOOR)
    }
    for (let at = 1; at < ceilings.length; at += 1) expect(ceilings[at]!).toBeLessThan(ceilings[at - 1]!)
  })

  // Spec: IMPS-1476
  it('at the band-side ceiling the tallest drawn band reaches the Task Group Lanes, and just below it does not', () => {
    const asked: Asked = { shape: 'rectangle', displayScale: DEFAULT_DISPLAY_SCALE, stackedInLane: TALL }
    const { built, ceiling } = ceilingOf(asked)
    expect(ceiling, 'premise: the band side wins').toBeLessThan(TEXT_SIDE_CEILING - 0.01)
    const at = tallestBandOf(built)
    expect(at.tallest).toBeGreaterThanOrEqual(at.lanes)
    const below = bench({
      ...documentOf(asked),
      documentSettings: { ...documentOf(asked).documentSettings, verticalZoom: { ratio: ceiling - 0.001, automaticallyShownDepth: 1 } },
    } as Document)
    const under = tallestBandOf(below)
    expect(under.tallest).toBeLessThan(under.lanes)
  })
})
