// File: cr-550-dual-cursor-readout.test: CR-550: the Dual Cursor readout beside the pointer (DC-3); CR-870: EZ-6 shown in the mode, below the readout.

import { readRepoFile } from '../spec-files'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import {
  SETTINGS_CONSTANTS,
  SETTINGS_DEFAULTS,
  type DocumentSettings,
} from '../../src/entity/document-model/document-settings/document-settings'
import { blankTaskStyle, calendarSpanOf, type ScheduleData, type Task } from '../../src/entity/document-model/schedule/schedule'
import { emptySelection } from '../../src/entity/document-model/selection/selection'
import { geometryFromLayout } from '../../src/entity/layout-engine/schedule-geometry/schedule-geometry'
import {
  dateAtX,
  layoutFromSchedule,
  timeAxisOf,
  xFromDay,
} from '../../src/entity/layout-engine/schedule-layout/schedule-layout'
import {
  regionsFromScreen,
  type ScreenEnvironment,
} from '../../src/entity/layout-engine/screen-regions/screen-regions'
import type { ScreenView, ScreenViewReadings } from '../../src/adapter/screen-renderer/screen-renderer'
import {
  dualCursorReadoutOf,
  guideCursorLabelOf,
  tooltipsFromScreenView,
} from '../../src/adapter/screen-renderer/tooltips'
import { svgFromSchedule } from '../../src/adapter/svg-renderer/svg-renderer'
import { showPointTip, tooltipMarksOf } from '../../src/framework/dom-screen-surface/tooltips-drawing'
import { NOT_STORED_HELP_SIZES } from '../../src/framework/dom-screen-surface/dom-screen-surface'
import {
  emptyScreenSession,
  type ScreenSession,
} from '../../src/use-case/advance-screen-session/advance-screen-session'
import { unbroken } from '../contract/spec-table'

const REQUIREMENTS = unbroken(readRepoFile(join(process.cwd(), 'docs', 'spec', '01-04-requirements.md'), 'utf8'))

const DC_3_THREE_LINES = '本モードにいる間、`GRS` は、ポインターのそばに 3 行を示すこと'
const DC_3_BY_DATE =
  '`GRS` は、左と右を、カーソル A（`cursorADate`）とカーソル B（`cursorBDate`）の別ではなく、日付の順で名づけること'
const DC_3_FOLLOWING = '`GRS` は、追従している側の日付を、追従している線がいま立っている日とすること'
const DC_3_DATE = '`GRS` は、日付を、表 T-029 の `CU-3` の日付のラベルと同じ書き方で書くこと'
const DC_3_SPAN =
  '`GRS` は、間隔を、2 つの日付のうち早いほうを E、遅いほうを L として、年・か月・日の数 y・m・d と暦日の数 n で 1 行に書くこと'
const DC_3_ZEROS = '`GRS` は、y・m・d を、0 のときも含めて 3 つとも書くこと'
const DC_3_ONE_DAY = 'n が 1 のとき、`GRS` は、`(1 day)` と書くこと'
const DC_3_UNDECIDED =
  '日付が 1 つしか決まっていないとき、`GRS` は、決まっている日付を左の行に示すこと。日付が 1 つしか決まっていないとき、`GRS` は、右の行と間隔の行を `—` で示すこと'
const DC_3_PLACE =
  '`GRS` は、3 行の置き方を、表 T-028 の `IN-7` の後段（ポインターの点に出す説明）に従わせること —— `IN-3` が `FR-092` の `EZ-6` の説明に定める例外と同じ置き方であり、3 行が画面の外で切れない。`GRS` は、3 行にポインターを受け取らせないこと'
const IN_7_BELOW =
  '左上の隅を、ポインターの点と同じ横の位置で、点から `_assets/tbl-settings.md` の 表 T-206 の `S-460` だけ下に置く'
const IN_7_RIGHT =
  '右端が窓の右端から `S-339` の内側に収まらないとき、`GRS` は、右端をポインターの点の横の位置に揃えて、説明をポインターの左へ返すこと'
const IN_7_LEFT =
  '左へ返しても左端が窓の左端から `S-339` の内側に収まらないとき、`GRS` は、左端を窓の左端から `S-339` の位置に置くこと'
const IN_7_BOTTOM =
  '下端が窓の下端から `S-339` の内側に収まらないとき、`GRS` は、下端を点から `S-460` だけ上に揃えて、説明をポインターの上へ返すこと —— 説明は常にポインターの下に出し、下に収まらないときだけ上へ返す'
const IN_7_NOT_ABOVE =
  '上へ返しても上端が窓の上端から `S-339` の内側に収まらないとき、`GRS` は、説明を返さずに下に置くこと'
// Why: CR-870 (BGQA21 Q7 = a) turned these two from "not shown" to "shown", and placed the tip below the readout.
const DC_3_EZ_6_SHOWN = '本モードにいる間も、`GRS` は、`EZ-6` の説明を出すこと'
const DC_3_NOT_EXPORTED = '`GRS` は、3 行をエクスポート（表 T-076）に出さないこと'
const EZ_6_IN_MODE =
  '`Dual Cursor` のモード（表 T-029a の `DC-1` から `DC-4` のあいだ）にいる間も、`GRS` は、本行の説明を出すこと'

const CLAUSES = [
  DC_3_THREE_LINES,
  DC_3_BY_DATE,
  DC_3_FOLLOWING,
  DC_3_DATE,
  DC_3_SPAN,
  DC_3_ZEROS,
  DC_3_ONE_DAY,
  DC_3_UNDECIDED,
  DC_3_PLACE,
  IN_7_BELOW,
  IN_7_RIGHT,
  IN_7_LEFT,
  IN_7_BOTTOM,
  IN_7_NOT_ABOVE,
  DC_3_EZ_6_SHOWN,
  DC_3_NOT_EXPORTED,
  EZ_6_IN_MODE,
]

describe('CR-550 -- the clauses still stand in the manuscript', () => {
  it.each(CLAUSES)('%s', (clause) => {
    expect(REQUIREMENTS).toContain(clause)
  })
})

const LEFT_WORD = '左: '
const RIGHT_WORD = '右: '
const SPAN_WORD = '間隔: '
const UNDECIDED = '—'
// Why: the CU-3 form, written out from the manuscript's examples (2026/04/01 is a Wednesday).
const APRIL_2026: Readonly<Record<number, string>> = {
  1: '2026/04/01 (水)',
  2: '2026/04/02 (木)',
  3: '2026/04/03 (金)',
  10: '2026/04/10 (金)',
  15: '2026/04/15 (水)',
  20: '2026/04/20 (月)',
}

const nested = (flat: Readonly<Record<string, unknown>>): Record<string, unknown> => {
  const out: Record<string, unknown> = {}
  for (const key of Object.keys(flat)) {
    const path = key.split('.')
    let at = out
    for (const step of path.slice(0, -1)) {
      if (typeof at[step] !== 'object' || at[step] === null) at[step] = {}
      at = at[step] as Record<string, unknown>
    }
    at[path[path.length - 1] as string] = flat[key]
  }
  return out
}

const settingsOf = (part: Record<string, unknown> = {}): DocumentSettings =>
  nested({
    ...SETTINGS_DEFAULTS,
    scrollPosition: {
      type: 'fixed',
      leftEdgeDay: '2026-03-25',
      leftEdgeDayOffsetPercent: 0,
      topEdgeTaskGroupId: 'g1',
      topEdgeTaskGroupOffsetPercent: 0,
    },
    ...part,
  }) as unknown as DocumentSettings

const ENV: ScreenEnvironment = { width: 1000, height: 700, appHeaderHeight: 56, scrollbarThickness: 8, propertiesPanelWidthPx: 0 }

const TASK: Task = {
  uid: 1,
  name: 'alpha',
  start: '2026-04-01T08:00:00',
  finish: '2026-04-08T17:00:00',
  grs: { style: blankTaskStyle(false), taskGroupId: 'g1' },
}

const SCHEDULE: ScheduleData = {
  scheduleDataTimeZone: { utcOffset: '+00:00' },
  highestIssuedUid: 100,
  documentMergeCount: 0,
  project: { title: 'A', revision: 1 },
  tasks: [TASK],
  taskGroups: [{ id: 'g1', name: 'task group', siblingIndex: 0, style: { color: { type: 'theme' } } }],
}

type Mode = 'off' | 'placingCursorA' | 'placingCursorB'

type Placed = { readonly cursorADate: string; readonly cursorBDate: string } | null

// Why: DC-1 holds the two dates in the screen values (CR-572), carried by `on` (CR-928); a null `placed` is
// the DC-3 one-date case the readout still answers, which the state type no longer lets a step build.
const sessionIn = (mode: Mode, placed: Placed = null, language: 'ja' | 'en' = 'ja'): ScreenSession =>
  ({
    ...emptyScreenSession,
    screen: {
      ...emptyScreenSession.screen,
      screenLanguage: language,
      helpLanguage: language,
      currentDualCursorModeState:
        mode === 'off' ? { kind: 'off' } : { kind: 'on', ...(placed === null ? {} : { dualCursor: placed }), child: { kind: mode } },
    },
  }) as unknown as ScreenSession

const readingsAt = (pointer: { x: number; y: number } | null, part: Record<string, unknown> = {}) =>
  ({
    openedFileName: null,
    fileSavedAt: null,
    fileSavedByteLength: null,
    isAgentApiEnabled: false,
    pointer,
    pointerRestedMs: 0,
    hintTargetDwellMs: 0,
    commandPaletteAt: { x: 0, y: 0 },
    iconUnderPointer: null,
    themePreference: 'light',
    themeHue: 214,
    selectedTaskGroupIds: [],
    selectedResourceUids: [],
    notifications: [],
    confirmation: null,
    taskGroupBoxes: [],
    scrollExtent: { contentWidth: 0, contentHeight: 0, visibleHeight: 0 },
    ...part,
  }) as unknown as ScreenViewReadings

const stageOf = (stored: Placed) => {
  const settings = settingsOf()
  const regions = regionsFromScreen(ENV, settings, 0)
  const layout = layoutFromSchedule(SCHEDULE, settings, regions)
  const axis = timeAxisOf(settings, regions)
  const middleY = regions.taskGroupLanes.y + regions.taskGroupLanes.height / 2
  const pointOn = (year: number, month: number, day: number) => {
    const x = xFromDay(layout, { year, month, day })
    expect(dateAtX(axis, x), 'premise: the point stands on that day').toEqual({ year, month, day })
    return { x, y: middleY }
  }
  const readout = (mode: Mode, pointer: { x: number; y: number } | null, language: 'ja' | 'en' = 'ja') =>
    dualCursorReadoutOf(regions, settings, sessionIn(mode, stored, language), readingsAt(pointer))
  return { settings, regions, layout, axis, pointOn, readout, middleY }
}

const STORED = { cursorADate: '2026-04-01T00:00:00', cursorBDate: '2026-04-15T00:00:00' }

// Spec: DC-3
describe('DC-3 -- the readout', () => {
  it(DC_3_THREE_LINES, () => {
    const stage = stageOf(STORED)
    const point = stage.pointOn(2026, 4, 10)
    const shown = stage.readout('placingCursorA', point)
    expect(shown?.lines, 'three lines while the mode stands').toHaveLength(3)
    expect(shown?.at, 'beside the pointer').toEqual(point)
    expect(stage.readout('off', point), 'nothing outside the mode').toBe(null)
  })

  it(DC_3_FOLLOWING, () => {
    const stage = stageOf(STORED)
    const point = stage.pointOn(2026, 4, 10)
    const whileA = stage.readout('placingCursorA', point)
    expect(whileA?.lines[0], 'A follows: its line stands under the pointer').toBe(`${LEFT_WORD}${APRIL_2026[10]}`)
    expect(whileA?.lines[1], 'B stays where it was placed').toBe(`${RIGHT_WORD}${APRIL_2026[15]}`)
    const whileB = stage.readout('placingCursorB', point)
    expect(whileB?.lines[0]).toBe(`${LEFT_WORD}${APRIL_2026[1]}`)
    expect(whileB?.lines[1]).toBe(`${RIGHT_WORD}${APRIL_2026[10]}`)
  })

  it(DC_3_BY_DATE, () => {
    const reversed = stageOf({ cursorADate: '2026-04-15T00:00:00', cursorBDate: STORED.cursorBDate })
    const shown = reversed.readout('placingCursorB', reversed.pointOn(2026, 4, 1))
    expect(shown?.lines[0], 'cursorBDate is the earlier day, so it stands on the left line').toBe(`${LEFT_WORD}${APRIL_2026[1]}`)
    expect(shown?.lines[1]).toBe(`${RIGHT_WORD}${APRIL_2026[15]}`)
    const stage = stageOf(STORED)
    const before = stage.readout('placingCursorA', stage.pointOn(2026, 4, 10))
    const past = stage.readout('placingCursorA', stage.pointOn(2026, 4, 20))
    expect(before?.lines[0], 'the following day is the earlier one').toBe(`${LEFT_WORD}${APRIL_2026[10]}`)
    expect(past?.lines[0], 'past the standing day, the standing day moves to the left line').toBe(
      `${LEFT_WORD}${APRIL_2026[15]}`,
    )
    expect(past?.lines[1]).toBe(`${RIGHT_WORD}${APRIL_2026[20]}`)
  })

  it(DC_3_DATE, () => {
    const stage = stageOf(STORED)
    const point = stage.pointOn(2026, 4, 3)
    const shown = stage.readout('placingCursorB', point)
    expect(shown?.lines[0], 'month and day padded to two digits').toBe(`${LEFT_WORD}${APRIL_2026[1]}`)
    const guided = sessionIn('off')
    const label = guideCursorLabelOf(
      stage.regions,
      stage.settings,
      { ...guided, screen: { ...guided.screen, guideCursorMode: 'single-vertical' } },
      readingsAt(point),
      [],
    )
    expect(label?.text, 'the CU-3 label of the same day').toBe(APRIL_2026[3])
    expect(shown?.lines[1], 'the readout writes the day as the CU-3 label does').toBe(`${RIGHT_WORD}${label?.text}`)
    const english = stage.readout('placingCursorB', point, 'en')
    expect(english?.lines[1]).toBe('Right: 2026/04/03 (Fri)')
  })

  it(DC_3_SPAN, () => {
    const examples = [
      [[2026, 4, 1], [2026, 4, 15], [0, 0, 14, 14]],
      [[2026, 1, 31], [2026, 2, 28], [0, 1, 0, 28]],
      [[2026, 1, 31], [2026, 3, 1], [0, 1, 1, 29]],
      [[2024, 2, 29], [2025, 2, 28], [1, 0, 0, 365]],
      [[2024, 1, 1], [2026, 3, 4], [2, 2, 3, 793]],
      [[2026, 4, 1], [2026, 4, 1], [0, 0, 0, 0]],
    ] as const
    for (const [a, b, [years, months, days, dayCount]] of examples) {
      const e = { year: a[0], month: a[1], day: a[2] }
      const l = { year: b[0], month: b[1], day: b[2] }
      expect(calendarSpanOf(e, l), `${a} .. ${b}`).toEqual({ years, months, days, dayCount })
      expect(calendarSpanOf(l, e), `${b} .. ${a}`).toEqual({ years, months, days, dayCount })
    }
    const stage = stageOf(STORED)
    const at15 = stage.pointOn(2026, 4, 15)
    expect(stage.readout('placingCursorB', at15)?.lines[2]).toBe(`${SPAN_WORD}0年 0か月 14日 (14 days)`)
    expect(stage.readout('placingCursorB', at15, 'en')?.lines[2]).toBe('Interval: 0 yr 0 mo 14 d (14 days)')
    const reversed = stageOf({ cursorADate: '2026-04-15T00:00:00', cursorBDate: STORED.cursorBDate })
    expect(reversed.readout('placingCursorB', reversed.pointOn(2026, 4, 1))?.lines[2], 'A after B').toBe(
      `${SPAN_WORD}0年 0か月 14日 (14 days)`,
    )
  })

  it(DC_3_ZEROS, () => {
    const stage = stageOf(STORED)
    expect(stage.readout('placingCursorB', stage.pointOn(2026, 4, 1))?.lines[2]).toBe(`${SPAN_WORD}0年 0か月 0日 (0 days)`)
  })

  it(DC_3_ONE_DAY, () => {
    const stage = stageOf(STORED)
    const at2 = stage.pointOn(2026, 4, 2)
    expect(stage.readout('placingCursorB', at2)?.lines[2]).toBe(`${SPAN_WORD}0年 0か月 1日 (1 day)`)
    expect(stage.readout('placingCursorB', at2, 'en')?.lines[2]).toBe('Interval: 0 yr 0 mo 1 d (1 day)')
  })

  it(DC_3_UNDECIDED, () => {
    const stage = stageOf(null)
    const shown = stage.readout('placingCursorA', stage.pointOn(2026, 4, 10))
    expect(shown?.lines).toEqual([`${LEFT_WORD}${APRIL_2026[10]}`, `${RIGHT_WORD}${UNDECIDED}`, `${SPAN_WORD}${UNDECIDED}`])
    const second = stage.readout('placingCursorB', stage.pointOn(2026, 4, 10))
    expect(second?.lines[0], 'the one known day is on the left line, whichever cursor holds it').toBe(
      `${LEFT_WORD}${APRIL_2026[10]}`,
    )
  })
})

interface FakeNode {
  style: string
  text: string
  children: FakeNode[]
  size: { width: number; height: number }
}

const drawnReadout = (at: { x: number; y: number }, room: { width: number; height: number }) => {
  const made: FakeNode[] = []
  const box = { width: 200, height: 60 }
  const element = (): FakeNode & Record<string, unknown> => {
    const node: FakeNode & Record<string, unknown> = { style: '', text: '', children: [], size: box }
    node.setAttribute = (name: string, value: string) => {
      if (name === 'style') node.style = value
    }
    node.getAttribute = (name: string) => (name === 'style' ? node.style : null)
    node.append = (...kids: FakeNode[]) => node.children.push(...kids)
    node.getBoundingClientRect = () => ({ x: 0, y: 0, left: 0, top: 0, ...node.size })
    Object.defineProperty(node, 'textContent', {
      set: (value: string) => {
        node.text = value
      },
      get: () => node.text,
    })
    return node
  }
  const host = {
    createElement: () => {
      const node = element()
      made.push(node)
      return node
    },
  }
  const layer = element()
  layer.size = room
  layer.replaceChildren = (...kids: FakeNode[]) => {
    layer.children = kids
  }
  Object.defineProperty(layer, 'firstElementChild', { get: () => layer.children[0] ?? null })
  const readout: ScreenView['dualCursorReadout'] = { lines: ['a', 'b', 'c'], at }
  showPointTip(host as unknown as Document, layer as unknown as HTMLElement, readout, tooltipMarksOf())
  const shown = layer.children[0] as FakeNode | undefined
  expect(shown, 'premise: the readout is in the layer').toBeDefined()
  const style = shown!.style.replace(/\s/g, '')
  const px = (name: string): number => Number(new RegExp(`(?:^|;)${name}:(-?[\\d.]+)px`).exec(style)?.[1])
  return { style, left: px('left'), top: px('top'), box }
}

const OFFSET = NOT_STORED_HELP_SIZES['S-460']
const MARGIN = NOT_STORED_HELP_SIZES['S-339']

// Spec: DC-3, IN-7
describe('DC-3 / IN-7 -- where the readout stands', () => {
  it(`${DC_3_PLACE} / ${IN_7_BELOW}`, () => {
    const { style, left, top } = drawnReadout({ x: 100, y: 120 }, { width: 1000, height: 700 })
    expect(left).toBe(100)
    expect(top, 'S-460 below the point').toBe(120 + OFFSET)
    expect(style).toContain('pointer-events:none')
  })

  it(IN_7_RIGHT, () => {
    const { left, top, box } = drawnReadout({ x: 900, y: 120 }, { width: 1000, height: 700 })
    expect(left, 'turned to the left of the pointer').toBe(900 - box.width)
    expect(top).toBe(120 + OFFSET)
  })

  it(IN_7_LEFT, () => {
    const { left } = drawnReadout({ x: 100, y: 20 }, { width: 150, height: 700 })
    expect(left, 'neither side fits: the left edge stands S-339 in').toBe(MARGIN)
  })

  it(IN_7_BOTTOM, () => {
    const { left, top, box } = drawnReadout({ x: 100, y: 680 }, { width: 1000, height: 700 })
    expect(top, 'turned above the pointer').toBe(680 - OFFSET - box.height)
    expect(left).toBe(100)
  })

  it(IN_7_NOT_ABOVE, () => {
    const { top } = drawnReadout({ x: 100, y: 60 }, { width: 1000, height: 100 })
    expect(top, 'neither fits: it stays below').toBe(60 + OFFSET)
  })
})

const taskTooltips = (mode: Mode): number => {
  const stage = stageOf(STORED)
  const settings = stage.settings
  const readings = readingsAt(
    { x: stage.pointOn(2026, 4, 3).x, y: stage.middleY },
    // Why: EZ-6, S-439 -- the task wait is its own value, not S-124 (CR-576)
    {
      pointerRestedMs: SETTINGS_CONSTANTS.taskHintDelayMs,
      hintTargetDwellMs: SETTINGS_CONSTANTS.taskHintDelayMs,
      hintHolderUnderPointer: { kind: 'task', taskUid: TASK.uid },
    },
  )
  const shown = { frame: { scrollbars: [] } } as unknown as Omit<ScreenView, 'tooltips'>
  return tooltipsFromScreenView(shown, settings, sessionIn(mode, STORED), readings, SCHEDULE).filter(
    (one) => one.anchor.kind === 'task',
  ).length
}

// Spec: EZ-6, DC-3
describe('EZ-6 -- shown while the Dual Cursor mode stands (CR-870)', () => {
  it(DC_3_EZ_6_SHOWN, () => {
    expect(taskTooltips('off'), 'premise: out of the mode the task tooltip is due').toBe(1)
    expect(taskTooltips('placingCursorA'), 'placing cursor A: the task tooltip is still due').toBe(1)
  })

  it(EZ_6_IN_MODE, () => {
    expect(taskTooltips('off'), 'premise').toBe(1)
    expect(taskTooltips('placingCursorB'), 'placing cursor B: the task tooltip is still due').toBe(1)
  })
})

// Spec: DC-3
describe('DC-3 -- the export', () => {
  it(DC_3_NOT_EXPORTED, () => {
    const stage = stageOf(STORED)
    const geometry = geometryFromLayout(SCHEDULE, stage.settings, stage.layout, stage.regions, emptySelection(), STORED)
    const svg = svgFromSchedule(
      SCHEDULE,
      stage.settings,
      stage.layout,
      geometry,
      stage.regions,
      emptySelection(),
      'export',
      sessionIn('placingCursorB', STORED).screen,
    )
    for (const word of [LEFT_WORD, RIGHT_WORD, SPAN_WORD, APRIL_2026[1] as string, '(14 days)']) {
      expect(svg).not.toContain(word)
    }
  })
})
