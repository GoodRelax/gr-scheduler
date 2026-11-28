// CR-775 spec-only cases: Alt selects no snap unit (FR-103, CR-850), Shift keeps dates (MK-16), Ctrl+Shift copy amount 0 (CY-5), dark S-587 (NFR-007).

import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { afterEach, describe, expect, it } from 'vitest'

import {
  commandFromInput,
  pressedRowOf,
  type HumanInput,
  type InputContext,
  type InputModifiers,
  type PointerInput,
  type PointerPhase,
  type PointerPress,
} from '../../src/adapter/input-command-translator/input-command-translator'
import type { ScreenPart, ScreenSurface } from '../../src/adapter/screen-renderer/screen-renderer'
import { colorOf } from '../../src/adapter/svg-renderer/svg-renderer'
import type { Document } from '../../src/entity/document-model/document/document'
import { SETTINGS_DEFAULTS, type DocumentSettings } from '../../src/entity/document-model/document-settings/document-settings'
import { drawnSettingsOf, rulerFontSizePxOf } from '../../src/entity/layout-engine/screen-regions/screen-regions'
import type { Task } from '../../src/entity/document-model/schedule/schedule'
import type { Selection } from '../../src/entity/document-model/selection/selection'
import { grabSizesOf, itemAtPointer, type Hit } from '../../src/entity/layout-engine/item-hit-area/item-hit-area'
import type { BarGeometry, Point } from '../../src/entity/layout-engine/schedule-geometry/schedule-geometry'
import { snapMinutesOf } from '../../src/entity/layout-engine/schedule-layout/schedule-layout'
import type { ScreenRect } from '../../src/entity/layout-engine/screen-regions/screen-regions'
import { frameLoop, type FrameEnvironment, type FrameLoop, type ScreenWiring } from '../../src/framework/single-html-shell/frame-loop'
import { emptyScreenSession } from '../../src/use-case/advance-screen-session/advance-screen-session'
import { NOT_STORED_ZOOM_BOUNDS, type DocumentCommand } from '../../src/use-case/edit-document/edit-document'
import { bare, specTable } from './spec-table'

const rowOf = (table: string, id: string) => {
  const found = specTable(table).rows.find((one) => one.id === id)
  if (found === undefined) throw new Error(`table ${table} has no row ${id}`)
  return found
}

// Why: the column headings of the settings tables are Japanese; they are written as escapes to keep this file ASCII.
const HEADING_DEFAULT_VALUE = '既定値'
const HEADING_DEFAULT = '既定'

const numberOf = (table: string, id: string, heading: string): number => {
  const numbers = bare(rowOf(table, id).by[heading] ?? '').match(/\d+(?:\.\d+)?/g) ?? []
  if (numbers.length !== 1) throw new Error(`${id} of table ${table} does not hold one number`)
  return Number(numbers[0])
}

// Why: every number below is read from the settings tables, never held here.
const S_8 = numberOf('T-201', 'S-8', HEADING_DEFAULT_VALUE)
const S_577 = numberOf('T-205', 'S-577', HEADING_DEFAULT)
const S_578 = numberOf('T-205', 'S-578', HEADING_DEFAULT)
const S_208 = numberOf('T-206', 'S-208', HEADING_DEFAULT)

// Why: two task groups, one task in the first; 2026-10-12 is a Monday, 10/14 a Wednesday, 10/15 a Thursday.

const TASK_GROUP_A = '75300000-0000-4000-8000-00000000000a'
const TASK_GROUP_B = '75300000-0000-4000-8000-00000000000b'
const SOURCE = 1
const SOURCE_NAME = 'Source'

const TEMPLATE = JSON.parse(
  readFileSync(join(process.cwd(), 'src', 'framework', 'single-html-shell', 'startup-template.json'), 'utf8'),
) as Record<string, Record<string, unknown>>

// Why: the defaults are printed with dotted keys (settings.json); nested here into the stored shape.
const DEFAULTS: Record<string, unknown> = (() => {
  const out: Record<string, any> = {}
  for (const [key, value] of Object.entries(SETTINGS_DEFAULTS)) {
    const parts = key.split('.')
    let at = out
    for (const part of parts.slice(0, -1)) at = at[part] ??= {}
    at[parts[parts.length - 1]!] = structuredClone(value)
  }
  return out
})()

// Why: the beta document stores no ruler font: GRS derives it from the font size preset (JDG-3294); at the default
// display scale ratio 1 the drawn size is the stored one.
const RULER_FONT = rulerFontSizePxOf(drawnSettingsOf(DEFAULTS as DocumentSettings))

// Why: FR-017 judges pxPerDay / (rulerFontSizePx * ratio / S-8) and the drawn pxPerDay is dayWidthPx * ratio, so the
// ratio cancels: a dayWidthPx for a wanted judged width is judged * rulerFontSizePx / S-8 (the beta stores the day
// width itself, JDG-3292).
const dayWidthFor = (judged: number): number => (judged * RULER_FONT) / S_8

interface Scene {
  readonly start: string
  readonly finish: string
  readonly isTimeOfDayVisible: boolean
  readonly dayWidthPx: number
  readonly leftEdgeDay: string
  readonly leftEdgeDayOffsetPercent: number
}

function fixtureDocument(scene: Scene): Document {
  const template = structuredClone(TEMPLATE)
  const data = template['scheduleData'] as Record<string, unknown>
  const settings = template['documentSettings'] as Record<string, unknown>
  // Why: the beta Task (CR-851): absent values are left out (JDG-3309), its task group and style sit in grs (JDG-3614,
  // JDG-3699); an alpha row of nulls in taskVisuals is the theme rectangle with a 1 px line (MAPPING TaskVisual rows).
  const source = {
    uid: SOURCE,
    name: SOURCE_NAME,
    start: scene.start,
    finish: scene.finish,
    milestone: false,
    percentComplete: 0,
    siblingIndex: 0,
    grs: {
      style: {
        taskShape: 'rectangle',
        fill: { color: { type: 'theme' }, opacityPercent: 100 },
        stroke: { color: { type: 'theme' }, opacityPercent: 100, widthPx: 1 },
      },
      taskGroupId: TASK_GROUP_A,
    },
  }
  const { statusDate: _statusDate, ...project } = data['project'] as Record<string, unknown>
  return {
    '$schema': template['$schema'],
    schemaVersionUtc: template['schemaVersionUtc'],
    documentStamp: template['documentStamp'],
    documentSettings: {
      ...settings,
      isTimeOfDayVisible: scene.isTimeOfDayVisible,
      // Why: the progress marker (GA-18) of an unstarted task would cover the middle of a short body.
      scheduleCanvasElements: { ...(settings['scheduleCanvasElements'] as Record<string, unknown>), isProgressStatusMarkVisible: false },
      dayWidthPx: scene.dayWidthPx,
      scrollPosition: {
        type: 'fixed',
        leftEdgeDay: scene.leftEdgeDay,
        leftEdgeDayOffsetPercent: scene.leftEdgeDayOffsetPercent,
        topEdgeTaskGroupId: TASK_GROUP_A,
        topEdgeTaskGroupOffsetPercent: 0,
      },
    },
    scheduleData: {
      scheduleDataTimeZone: data['scheduleDataTimeZone'],
      highestIssuedUid: 100,
      project: { ...project, startDate: '2026-10-12T08:00:00' },
      calendars: data['calendars'],
      tasks: [source],
      taskGroups: [TASK_GROUP_A, TASK_GROUP_B].map((id, order) => ({
        id,
        name: `task group ${order}`,
        siblingIndex: order,
        style: { color: { type: 'theme' } },
      })),
    },
  } as unknown as Document
}

// Why: SG-2 on the hour tier -- judged between S-577 and S-578.
const HOUR_TIER: Scene = {
  start: '2026-10-14T09:00:00',
  finish: '2026-10-14T12:00:00',
  isTimeOfDayVisible: true,
  dayWidthPx: dayWidthFor((S_577 + S_578) / 2),
  leftEdgeDay: '2026-10-14',
  // Why: the fraction 0.25 of a day in percent (MAPPING scrollDateFraction, x 100).
  leftEdgeDayOffsetPercent: 25,
}

// Why: SG-2 on the half-hour grid tier (CR-850 folded SG-3 into SG-2) -- judged over S-578, kept under the FR-016 zoomX ceiling S-55 by staying near S-578.
const HALF_HOUR_TIER: Scene = {
  ...HOUR_TIER,
  dayWidthPx: dayWidthFor(S_578 * 1.3),
}

const SCREEN: FrameEnvironment = { width: 1400, height: 700, appHeaderHeight: 0, scrollbarThickness: 0 }

const realRaf = (globalThis as Record<string, unknown>)['requestAnimationFrame']

afterEach(() => {
  if (realRaf === undefined) delete (globalThis as Record<string, unknown>)['requestAnimationFrame']
  else (globalThis as Record<string, unknown>)['requestAnimationFrame'] = realRaf
})

interface Stage {
  readonly loop: FrameLoop
  send(input: HumanInput): void
  selection(): Selection
  tasks(): readonly Task[]
}

function stage(scene: Scene): Stage {
  const waiting: ((time: number) => void)[] = []
  ;(globalThis as Record<string, unknown>)['requestAnimationFrame'] = (callback: (time: number) => void): number =>
    waiting.push(callback)
  const drain = (): void => {
    for (let turn = 0; turn < 8 && waiting.length > 0; turn += 1) {
      for (const callback of waiting.splice(0, waiting.length)) callback(turn)
    }
  }
  const surface: ScreenSurface = {
    showScreenView: () => undefined,
    readFieldCommit: () => null,
    readScreenPartAt: (): ScreenPart | null => null,
  }
  const wiring: ScreenWiring = { surface, language: 'en' }
  const loop = frameLoop({ showSvg: () => undefined } as never, fixtureDocument(scene), SCREEN, wiring, undefined, () => undefined)
  drain()
  return {
    loop,
    send: (input) => {
      loop.receiveInput(input)
      drain()
    },
    selection: () => loop.agentApiSeams().source.readSnapshot().selection as unknown as Selection,
    tasks: () => loop.document().scheduleData.tasks ?? [],
  }
}

const NO_MODIFIERS: InputModifiers = { ctrl: false, shift: false, alt: false, meta: false }
const CTRL_SHIFT: Partial<InputModifiers> = { ctrl: true, shift: true }
const PLAIN: Partial<InputModifiers> = {}

const pointer = (phase: PointerPhase, at: Point, modifiers: Partial<InputModifiers> = {}): PointerInput => ({
  kind: 'pointer',
  phase,
  button: 'left',
  x: at.x,
  y: at.y,
  modifiers: { ...NO_MODIFIERS, ...modifiers },
  clickCount: 1,
})

const frameOf = (loop: FrameLoop) => {
  const values = loop.current()
  if (values === null) throw new Error('the loop has run no frame')
  return values
}

function boxOf(bar: BarGeometry | null, what: string): ScreenRect {
  if (bar === null) throw new Error(`${what} was not drawn`)
  const points: readonly Point[] = bar.form === 'outline' ? bar.points : [bar.from, bar.to]
  const xs = points.map((one) => one.x)
  const ys = points.map((one) => one.y)
  const x = Math.min(...xs)
  const y = Math.min(...ys)
  return { x, y, width: Math.max(...xs) - x, height: Math.max(...ys) - y }
}

const planBox = (loop: FrameLoop, uid: number): ScreenRect => {
  const found = frameOf(loop).geometry.tasks.find((one) => one.taskUid === uid)
  if (found === undefined) throw new Error(`Task ${uid} is not drawn`)
  return boxOf(found.plan, `the plan of Task ${uid}`)
}

const hitAt = (loop: FrameLoop, at: Point): Hit | null => itemAtPointer(frameOf(loop).geometry, at.x, at.y, grabSizesOf())

// Why: the three grabs of a task body -- table T-270 PE-1 / PE-6 through T-266 GA-9 / GA-14 / GA-15.
const BODY_GRABS = ['GA-9', 'GA-14', 'GA-15']

const bodyOf = (loop: FrameLoop, uid: number): Point => {
  const box = planBox(loop, uid)
  const at = { x: box.x + box.width / 2, y: box.y + box.height / 2 }
  const hit = hitAt(loop, at)
  expect(hit?.item.kind, `the body point of task ${uid} hits a task`).toBe('task')
  expect(BODY_GRABS, `the body point of task ${uid} is a body grab`).toContain(hit?.grab as string)
  return at
}

const pxPerDay = (loop: FrameLoop): number => frameOf(loop).layout.pxPerDay

const groupY = (loop: FrameLoop, taskGroupId: string): number => {
  const found = frameOf(loop).layout.taskGroups.find((one) => one.taskGroupId === taskGroupId)
  if (found === undefined) throw new Error(`the frame drew no task group ${taskGroupId}`)
  return found.y
}

// Why: a travel of a number of calendar days (fractions allowed) across, and from task group A to `to` down.
const travel = (loop: FrameLoop, days: number, to: string = TASK_GROUP_A): Point => ({
  x: days * pxPerDay(loop),
  y: groupY(loop, to) - groupY(loop, TASK_GROUP_A),
})

const hours = (count: number): number => count / 24

const click = (built: Stage, at: Point): void => {
  built.send(pointer('move', at))
  built.send(pointer('down', at))
  built.send(pointer('up', at))
}

const taskOf = (built: Stage, uid: number): Task => {
  const found = built.tasks().find((one) => one.uid === uid)
  if (found === undefined) throw new Error(`no task ${uid}`)
  return found
}

const newTasks = (before: readonly Task[], after: readonly Task[]): readonly Task[] => {
  const old = new Set(before.map((one) => one.uid))
  return after.filter((one) => !old.has(one.uid))
}

const theCopy = (before: readonly Task[], after: readonly Task[]): Task => {
  const found = newTasks(before, after)
  if (found.length !== 1) throw new Error(`expected one copy; found ${found.length}`)
  return found[0] as Task
}

const groupOf = (built: Stage, uid: number): string | undefined =>
  (built.loop.document().scheduleData.tasks ?? []).find((one) => one.uid === uid)?.grs.taskGroupId

const planOf = (one: Task) => ({ start: one.start, finish: one.finish })

const selectedUids = (built: Stage): number[] =>
  (built.selection() as unknown as { readonly items: readonly { kind: string; uid: number }[] }).items
    .filter((one) => one.kind === 'task')
    .map((one) => one.uid)

const selectSource = (built: Stage): void => {
  click(built, bodyOf(built.loop, SOURCE))
  expect(selectedUids(built), 'SL-2: a click on the body picks the task').toEqual([SOURCE])
}

const PICKED_SOURCE: Selection = { items: [{ kind: 'task', uid: SOURCE }], isOrdered: true } as unknown as Selection

function contextOf(built: Stage): InputContext {
  const values = frameOf(built.loop)
  return {
    document: built.loop.document(),
    layout: values.layout,
    geometry: values.geometry,
    regions: values.regions,
    screen: emptyScreenSession.screen,
    selection: PICKED_SOURCE,
    zoomStep: 3,
    zoomMin: NOT_STORED_ZOOM_BOUNDS['S-97'],
    zoomMax: NOT_STORED_ZOOM_BOUNDS['S-98'],
    pressed: null,
    isTextEntryUnsettled: false,
    isSurfaceStanding: false,
    dualCursorFollowing: null,
    today: '2026-10-01',
    newTaskGroupId: 'task-group-minted-outside',
    newCommentBoxId: 'comment-box-minted-outside',
    newHighlightBoxId: 'highlight-box-minted-outside',
  } as unknown as InputContext
}

const CTRL_SHIFT_ALT: Partial<InputModifiers> = { ctrl: true, shift: true, alt: true }
const SHIFT: Partial<InputModifiers> = { shift: true }
const ALT: Partial<InputModifiers> = { alt: true }
const SHIFT_ALT: Partial<InputModifiers> = { shift: true, alt: true }

// Why: the intermediate move carries the release-time keys by default, as a hand holding the key does.
function dragWith(
  built: Stage,
  from: Point,
  by: Point,
  pressed: Partial<InputModifiers>,
  released: Partial<InputModifiers>,
  moveCarriesRelease = true,
): void {
  const to = { x: from.x + by.x, y: from.y + by.y }
  built.send(pointer('move', from, pressed))
  built.send(pointer('down', from, pressed))
  built.send(pointer('move', to, moveCarriesRelease ? released : pressed))
  built.send(pointer('up', to, released))
}

const hasKind = (writes: readonly DocumentCommand[], kind: string): boolean =>
  writes.some((one) => one.type === kind)

// Why: the release is read through the translator with the press row the press gets -- no premise on which row that is.
function writesOfDrag(
  scene: Scene,
  days: number,
  to: string,
  pressed: Partial<InputModifiers>,
  released: Partial<InputModifiers>,
): readonly DocumentCommand[] {
  const built = stage(scene)
  const context = contextOf(built)
  const from = bodyOf(built.loop, SOURCE)
  const by = travel(built.loop, days, to)
  const down = pointer('down', from, pressed)
  const hit = hitAt(built.loop, from)
  const press: PointerPress = { at: down, hit, on: null, pressRow: pressedRowOf({ at: down, hit }, context) }
  const up = pointer('up', { x: from.x + by.x, y: from.y + by.y }, released) as HumanInput
  const action = commandFromInput(up, { ...context, pressed: press }).action as unknown as {
    kind?: string
    writes?: readonly (readonly DocumentCommand[])[]
  } | null
  return action?.kind === 'changeDocument' && action.writes !== undefined ? action.writes.flat() : []
}

const settingsOf = (scene: Scene): DocumentSettings =>
  ({ ...DEFAULTS, isTimeOfDayVisible: scene.isTimeOfDayVisible, dayWidthPx: scene.dayWidthPx }) as unknown as DocumentSettings

// Why: a pull of 2 h 20 min ends off a quarter hour: the 15-minute snap (11:15) differs from the raw pull (11:20).
const PULL_DAYS = hours(2 + 20 / 60)

describe('premise: the scenes sit on the T-378 rows they are named after', () => {
  it.each([
    ['SG-2 on the hour tier', HOUR_TIER, 15],
    ['SG-2 on the half-hour grid tier', HALF_HOUR_TIER, 15],
  ])('%s', (_name, scene, minutes) => {
    const built = stage(scene)
    expect(snapMinutesOf(pxPerDay(built.loop), settingsOf(scene))).toBe(minutes)
    expect(PULL_DAYS * pxPerDay(built.loop), 'premise: the pull is past S-208').toBeGreaterThan(S_208)
  })
})

const T_378_SG_4_RETIRED = '（欠番 —— CR-850 で消した —— `Alt` は寄せの単位を選ばず、利用者が `Alt` の 1 分は要らないと定めた）'
const T_023_MK_17_RETIRED = '（欠番 —— CR-850 で消した —— `Alt` ＋ 掴み代のドラッグは寄せの単位を選ばず、`MK-12` の割当の無い組合せであり、利用者が `Alt` の 1 分は要らないと定めた）'
const QUARTER_HOUR_LANDING = { start: '2026-10-14T11:15:00', finish: '2026-10-14T14:15:00' }

// Why: CR-850 deleted "Alt (SG-4) is read at release"; these cases press the opposite -- Alt at press or release changes nothing.
describe(`FR-103 / T-378 SG-4 -- ${T_378_SG_4_RETIRED} -- Alt selects no snap unit, at press or at release`, () => {
  it('the retired rows still read as quoted', () => {
    expect(rowOf('T-378', 'SG-4').by['とき']).toBe(T_378_SG_4_RETIRED)
    expect(rowOf('T-023', 'MK-17').cells.join(' | ')).toContain(T_023_MK_17_RETIRED)
  })

  it.each([true, false])('FR-103 -- pressed without Alt, released with Alt (move carries Alt: %s): the start lands on the 15-minute step', (carries) => {
    const built = stage(HOUR_TIER)
    dragWith(built, bodyOf(built.loop, SOURCE), travel(built.loop, PULL_DAYS), PLAIN, ALT, carries)
    expect(planOf(taskOf(built, SOURCE))).toEqual(QUARTER_HOUR_LANDING)
  })

  it.each([true, false])('FR-103 -- pressed with Alt, released without Alt (move carries Alt: %s): the start lands on the 15-minute step', (carries) => {
    const built = stage(HOUR_TIER)
    dragWith(built, bodyOf(built.loop, SOURCE), travel(built.loop, PULL_DAYS), ALT, PLAIN, carries)
    expect(planOf(taskOf(built, SOURCE))).toEqual(QUARTER_HOUR_LANDING)
  })

  it('FR-103 contrast -- pressed and released without Alt: the 15-minute unit', () => {
    const built = stage(HOUR_TIER)
    dragWith(built, bodyOf(built.loop, SOURCE), travel(built.loop, PULL_DAYS), PLAIN, PLAIN)
    expect(planOf(taskOf(built, SOURCE))).toEqual(QUARTER_HOUR_LANDING)
  })

  it('FR-103 contrast -- pressed and released with Alt: the same 15-minute unit, no 1-minute unit (MK-17 retired)', () => {
    const built = stage(HOUR_TIER)
    dragWith(built, bodyOf(built.loop, SOURCE), travel(built.loop, PULL_DAYS), ALT, ALT)
    expect(planOf(taskOf(built, SOURCE))).toEqual(QUARTER_HOUR_LANDING)
  })
})

describe('FR-107 / MK-16 -- a Shift-only body drag keeps the dates whatever the snap unit', () => {
  const RELEASES: readonly [string, Partial<InputModifiers>][] = [
    ['Shift held', SHIFT],
    ['Shift and Alt held', SHIFT_ALT],
    ['only Alt held', ALT],
    ['nothing held', PLAIN],
  ]
  const SCENES: readonly [string, Scene][] = [
    ['SG-2 hour tier', HOUR_TIER],
    ['SG-2 half-hour grid tier', HALF_HOUR_TIER],
  ]

  describe.each(SCENES)('%s', (_tier, scene) => {
    it.each(RELEASES)('MK-16 -- pulled across and one task group down, released with %s: the dates stay, the task group changes', (_name, released) => {
      const built = stage(scene)
      const before = taskOf(built, SOURCE)
      dragWith(built, bodyOf(built.loop, SOURCE), travel(built.loop, PULL_DAYS, TASK_GROUP_B), SHIFT, released)
      expect(planOf(taskOf(built, SOURCE))).toEqual({ start: before.start, finish: before.finish })
      expect(groupOf(built, SOURCE), 'FR-107: only the task group moves').toBe(TASK_GROUP_B)
    })

    it.each(RELEASES)('MK-16 -- pulled across only, released with %s: nothing in the document changes', (_name, released) => {
      const built = stage(scene)
      const before = built.tasks()
      dragWith(built, bodyOf(built.loop, SOURCE), travel(built.loop, PULL_DAYS), SHIFT, released)
      expect(built.tasks()).toEqual(before)
      expect(groupOf(built, SOURCE)).toBe(TASK_GROUP_A)
    })
  })

  it('MK-16 -- the same holds for a selected task', () => {
    const built = stage(HOUR_TIER)
    selectSource(built)
    const before = taskOf(built, SOURCE)
    dragWith(built, bodyOf(built.loop, SOURCE), travel(built.loop, PULL_DAYS, TASK_GROUP_B), SHIFT, SHIFT_ALT)
    expect(planOf(taskOf(built, SOURCE))).toEqual({ start: before.start, finish: before.finish })
    expect(groupOf(built, SOURCE)).toBe(TASK_GROUP_B)
  })
})

describe('CY-5 / CY-11 / MK-15 -- a Ctrl+Shift copy keeps the dates; Alt at release does not change that', () => {
  it.each([
    ['Ctrl+Shift', CTRL_SHIFT],
    ['Ctrl+Shift+Alt', CTRL_SHIFT_ALT],
  ])('CY-5 -- pressed with Ctrl+Shift, released with %s at the hour tier: the copy has the original start and finish', (_name, released) => {
    const built = stage(HOUR_TIER)
    selectSource(built)
    const before = built.tasks()
    dragWith(built, bodyOf(built.loop, SOURCE), travel(built.loop, PULL_DAYS, TASK_GROUP_B), CTRL_SHIFT, released)
    const copy = theCopy(before, built.tasks())
    expect(planOf(copy)).toEqual({ start: HOUR_TIER.start, finish: HOUR_TIER.finish })
    expect(groupOf(built, copy.uid), 'CY-6: the copy sits in the task group pulled to').toBe(TASK_GROUP_B)
    expect(planOf(taskOf(built, SOURCE)), 'the original stays').toEqual({ start: HOUR_TIER.start, finish: HOUR_TIER.finish })
  })

  it('CY-5 -- the Alt-at-release copy writes one pasteTasks with an amount of 0', () => {
    const writes = writesOfDrag(HOUR_TIER, PULL_DAYS, TASK_GROUP_B, CTRL_SHIFT, CTRL_SHIFT_ALT)
    const pastes = writes.filter((one) => one.type === 'pasteTasks')
    expect(pastes.length).toBe(1)
    expect((pastes[0] as unknown as { placement: { shiftMinutes: number } }).placement.shiftMinutes).toBe(0)
  })

  it('CY-11 -- Alt held at the release only (no task group change) copies nothing, as CY-9 says for amount 0', () => {
    const built = stage(HOUR_TIER)
    selectSource(built)
    const before = built.tasks()
    dragWith(built, bodyOf(built.loop, SOURCE), travel(built.loop, PULL_DAYS), CTRL_SHIFT, CTRL_SHIFT_ALT)
    expect(built.tasks()).toEqual(before)
  })
})

describe('MK-15 / MK-12 -- a press with Ctrl+Shift+Alt on a selected task body does not copy', () => {
  it.each([
    ['across and one task group down', PULL_DAYS, TASK_GROUP_B],
    ['across only', PULL_DAYS, TASK_GROUP_A],
  ])('MK-15 -- %s: no new task appears', (_name, days, to) => {
    const built = stage(HOUR_TIER)
    selectSource(built)
    const before = built.tasks()
    dragWith(built, bodyOf(built.loop, SOURCE), travel(built.loop, days, to), CTRL_SHIFT_ALT, CTRL_SHIFT_ALT)
    expect(newTasks(before, built.tasks())).toEqual([])
  })

  it('MK-12 -- the release writes no pasteTasks', () => {
    const writes = writesOfDrag(HOUR_TIER, PULL_DAYS, TASK_GROUP_B, CTRL_SHIFT_ALT, CTRL_SHIFT_ALT)
    expect(hasKind(writes, 'pasteTasks')).toBe(false)
  })

  it('MK-12 -- releasing Alt before the end does not turn the press into a copy (CY-11)', () => {
    const writes = writesOfDrag(HOUR_TIER, PULL_DAYS, TASK_GROUP_B, CTRL_SHIFT_ALT, CTRL_SHIFT)
    expect(hasKind(writes, 'pasteTasks')).toBe(false)
  })
})

// Why: WCAG 2.1 contrast of two colors rounded to 8-bit sRGB (CF-6); the cells are #rrggbb or hsl(H S% L%).
function rgbOf(cell: string): readonly [number, number, number] {
  const hex = /^#([0-9a-f]{6})$/i.exec(cell.trim())
  if (hex !== null) {
    const value = parseInt(hex[1] as string, 16)
    return [(value >> 16) & 255, (value >> 8) & 255, value & 255]
  }
  const hsl = /^hsla?\(\s*([\d.]+)[\s,]+([\d.]+)%[\s,]+([\d.]+)%/.exec(cell.trim())
  if (hsl === null) throw new Error(`cannot read the color cell ${cell}`)
  const h = Number(hsl[1])
  const s = Number(hsl[2]) / 100
  const l = Number(hsl[3]) / 100
  const a = s * Math.min(l, 1 - l)
  const channel = (n: number): number => {
    const k = (n + h / 30) % 12
    return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))))
  }
  return [channel(0), channel(8), channel(4)]
}

function luminanceOf(cell: string): number {
  const [r, g, b] = rgbOf(cell).map((one) => {
    const unit = one / 255
    return unit <= 0.04045 ? unit / 12.92 : ((unit + 0.055) / 1.055) ** 2.4
  }) as [number, number, number]
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

function contrastOf(first: string, second: string): number {
  const [light, dark] = [luminanceOf(first), luminanceOf(second)].sort((a, b) => b - a) as [number, number]
  return (light + 0.05) / (dark + 0.05)
}

describe('NFR-007 / T-236 S-587 -- the dark pointed-at mark holds 3:1 on the planned bar fill S-155', () => {
  it('S-587 -- dark theme, theme hue 60, not monochrome: ratio >= 3 (T-366 solves S-155 first)', () => {
    const fill = colorOf('S-155', 60, true, false)
    const mark = colorOf('S-587', 60, true, false)
    expect(contrastOf(mark, fill), `S-587 ${mark} on S-155 ${fill}`).toBeGreaterThanOrEqual(3)
  })

  it.each([58, 60, 62, 69])('S-587 -- dark theme, theme hue %i: ratio >= 3', (hue) => {
    const fill = colorOf('S-155', hue, true, false)
    const mark = colorOf('S-587', hue, true, false)
    expect(contrastOf(mark, fill), `S-587 ${mark} on S-155 ${fill}`).toBeGreaterThanOrEqual(3)
  })
})
