// CR-783 spec-only cases: FR-001 table T-239 TC-6 / TC-10 -- a drag-created task reads its ends in the T-378 unit, like a grabbed end.

import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { afterEach, describe, expect, it } from 'vitest'

import {
  commandFromInput,
  pressedRowOf,
  type InputAction,
  type InputContext,
  type InputModifiers,
  type PointerInput,
  type PointerPhase,
  type PointerPress,
} from '../../src/adapter/input-command-translator/input-command-translator'
import { screenEventFromInput } from '../../src/adapter/input-command-translator/screen-state-input'
import type { ScreenPart, ScreenSurface } from '../../src/adapter/screen-renderer/screen-renderer'
import type { Document } from '../../src/entity/document-model/document/document'
import { SETTINGS_DEFAULTS, type DocumentSettings } from '../../src/entity/document-model/document-settings/document-settings'
import { drawnSettingsOf, rulerFontSizePxOf } from '../../src/entity/layout-engine/screen-regions/screen-regions'
import { emptySelection } from '../../src/entity/document-model/selection/selection'
import { grabSizesOf, itemAtPointer } from '../../src/entity/layout-engine/item-hit-area/item-hit-area'
import { snapMinutesOf, xFromDay } from '../../src/entity/layout-engine/schedule-layout/schedule-layout'
import { frameLoop, type FrameEnvironment, type FrameLoop, type ScreenWiring } from '../../src/framework/single-html-shell/frame-loop'
import { advanceScreenSession, emptyScreenSession, type ScreenValues } from '../../src/use-case/advance-screen-session/advance-screen-session'
import { NOT_STORED_ZOOM_BOUNDS } from '../../src/use-case/edit-document/edit-document'
import { bare, specTable } from './spec-table'

// Why: the TC-6 clause is copied verbatim, so that the check that counts held MUST clauses finds it in this file's bytes.
const TC_6_THE_DRAWN_SPAN_IS_READ_AS_SNAPPED_INSTANTS =
  '⭐ 引いた期間は、押した点を開始、離した点を終了とし（左へ引けば入れ替える）、`FR-103` の 表 T-378 の単位で寄せた瞬間として読むこと（MUST）'
const TC_10_THE_MILESTONE_AT_THE_SNAPPED_PRESS = '寄せの単位が日より細かいとき（表 T-378 の `SG-2`）、`GRS` は、押した点を寄せの単位で寄せた瞬間にマイルストーンを置くこと。'

const rowOf = (table: string, id: string) => {
  const found = specTable(table).rows.find((one) => one.id === id)
  if (found === undefined) throw new Error(`table ${table} has no row ${id}`)
  return found
}

// Why: the column headings of the spec tables are Japanese; they are written as escapes to keep the logic ASCII.
const HEADING_DEFAULT_VALUE = '既定値'
const HEADING_DEFAULT = '既定'
const HEADING_VALUE = '値'
const HEADING_ARM = '構え'
const HEADING_WHAT = '何の入口か'
const HEADING_SURFACE = '面'

const numberOf = (table: string, id: string, heading: string): number => {
  const numbers = bare(rowOf(table, id).by[heading] ?? '').match(/\d+(?:\.\d+)?/g) ?? []
  if (numbers.length !== 1) throw new Error(`${id} of table ${table} does not hold one number`)
  return Number(numbers[0])
}

// Why: S-482 / S-483 hold the default start / finish times of T-350, written hh:mm:ss.
const timeOf = (table: string, id: string): string => {
  const found = /\d{2}:\d{2}:\d{2}/.exec(bare(rowOf(table, id).by[HEADING_VALUE] ?? ''))
  if (found === null) throw new Error(`${id} of table ${table} holds no time`)
  return found[0]
}

const S_8 = numberOf('T-201', 'S-8', HEADING_DEFAULT_VALUE)
const S_577 = numberOf('T-205', 'S-577', HEADING_DEFAULT)
const S_578 = numberOf('T-205', 'S-578', HEADING_DEFAULT)
const S_208 = numberOf('T-206', 'S-208', HEADING_DEFAULT)
const DEFAULT_START_TIME = timeOf('T-209', 'S-482')
const DEFAULT_FINISH_TIME = timeOf('T-209', 'S-483')

// Spec: T-109, T-023b
// Why: the entrance that arms one shape row is read from the table, never named here.
interface Entrance {
  readonly row: string
  readonly surface: string
}

function entranceArming(arm: string, shapeRow: string | null): Entrance {
  const found = specTable('T-109').rows.filter(
    (row) => bare(row.by[HEADING_ARM] ?? '') === arm && (shapeRow === null || bare(row.by[HEADING_WHAT] ?? '') === shapeRow),
  )
  const first = found[0]
  if (first === undefined || (shapeRow !== null && found.length !== 1)) {
    throw new Error(`table T-109 arms ${arm} ${shapeRow ?? ''} from ${found.length} entrances`)
  }
  return { row: first.id, surface: bare(first.by[HEADING_SURFACE] ?? '') }
}

const RECTANGLE = entranceArming('AR-2', 'SH-1')
const MILESTONE = entranceArming('AR-3', null)

const shapeSpelling = (specTableRowId: string): string =>
  bare(rowOf('T-012', specTableRowId).by[HEADING_VALUE] ?? '').replace(/'/g, '')

const TASK_GROUP_A = '78300000-0000-4000-8000-00000000000a'
const TASK_GROUP_B = '78300000-0000-4000-8000-00000000000b'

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
// ratio cancels (the beta stores the day width itself, JDG-3292).
const dayWidthFor = (judged: number): number => (judged * RULER_FONT) / S_8

interface Scene {
  readonly isTimeOfDayVisible: boolean
  readonly dayWidthPx: number
}

function fixtureDocument(scene: Scene): Document {
  const template = structuredClone(TEMPLATE)
  const data = template['scheduleData'] as Record<string, unknown>
  const settings = template['documentSettings'] as Record<string, unknown>
  const { statusDate: _statusDate, ...project } = data['project'] as Record<string, unknown>
  // Why: the beta document (CR-851): no task and no empty list is written (JDG-3309, JDG-3616); a null colour of a task
  // group is the theme band (MAPPING TaskGroup color); the scroll place is fixed at 14 October plus a quarter day.
  return {
    '$schema': template['$schema'],
    schemaVersionUtc: template['schemaVersionUtc'],
    documentStamp: template['documentStamp'],
    documentSettings: {
      ...settings,
      isTimeOfDayVisible: scene.isTimeOfDayVisible,
      dayWidthPx: scene.dayWidthPx,
      scrollPosition: {
        type: 'fixed',
        leftEdgeDay: '2026-10-14',
        leftEdgeDayOffsetPercent: 25,
        topEdgeTaskGroupId: TASK_GROUP_A,
        topEdgeTaskGroupOffsetPercent: 0,
      },
    },
    scheduleData: {
      scheduleDataTimeZone: data['scheduleDataTimeZone'],
      highestIssuedUid: 100,
      project: { ...project, startDate: '2026-10-12T08:00:00' },
      calendars: data['calendars'],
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
const HOUR_TIER: Scene = { isTimeOfDayVisible: true, dayWidthPx: dayWidthFor((S_577 + S_578) / 2) }
// Why: SG-2 on the half-hour grid tier (CR-850 folded SG-3 into SG-2) -- judged over S-578, kept under the FR-016 zoomX ceiling by staying near S-578.
const HALF_HOUR_TIER: Scene = { isTimeOfDayVisible: true, dayWidthPx: dayWidthFor(S_578 * 1.3) }
// Why: SG-1 by hiding the time of day.
const TIME_HIDDEN: Scene = { isTimeOfDayVisible: false, dayWidthPx: HOUR_TIER.dayWidthPx }
// Why: SG-1 by a scale under the hour tier while the time of day is shown.
const BELOW_HOUR_TIER: Scene = { isTimeOfDayVisible: true, dayWidthPx: dayWidthFor(S_577 * 0.5) }

const SCREEN: FrameEnvironment = { width: 1400, height: 700, appHeaderHeight: 0, scrollbarThickness: 0 }

const realRaf = (globalThis as Record<string, unknown>)['requestAnimationFrame']

afterEach(() => {
  if (realRaf === undefined) delete (globalThis as Record<string, unknown>)['requestAnimationFrame']
  else (globalThis as Record<string, unknown>)['requestAnimationFrame'] = realRaf
})

function loopOf(scene: Scene): FrameLoop {
  const waiting: ((time: number) => void)[] = []
  ;(globalThis as Record<string, unknown>)['requestAnimationFrame'] = (callback: (time: number) => void): number =>
    waiting.push(callback)
  const surface: ScreenSurface = {
    showScreenView: () => undefined,
    readFieldCommit: () => null,
    readScreenPartAt: (): ScreenPart | null => null,
  }
  const wiring: ScreenWiring = { surface, language: 'en' }
  const loop = frameLoop({ showSvg: () => undefined } as never, fixtureDocument(scene), SCREEN, wiring, undefined, () => undefined)
  for (let turn = 0; turn < 8 && waiting.length > 0; turn += 1) {
    for (const callback of waiting.splice(0, waiting.length)) callback(turn)
  }
  return loop
}

const NO_MODIFIERS: InputModifiers = { ctrl: false, shift: false, alt: false, meta: false }
const PLAIN: Partial<InputModifiers> = {}
const ALT: Partial<InputModifiers> = { alt: true }

const pointer = (phase: PointerPhase, at: { x: number; y: number }, modifiers: Partial<InputModifiers> = {}): PointerInput => ({
  kind: 'pointer',
  phase,
  button: 'left',
  x: at.x,
  y: at.y,
  modifiers: { ...NO_MODIFIERS, ...modifiers },
  clickCount: 1,
})

const partOf = (entrance: Entrance): ScreenPart =>
  ({
    part: entrance.surface,
    entry: entrance.row,
    format: null,
    taskGroupId: null,
    resourceUid: null,
    dividerPanel: null,
    noticeDismissKey: null,
  }) as unknown as ScreenPart

const screenAfter = (screen: ScreenValues, event: ReturnType<typeof screenEventFromInput>): ScreenValues =>
  event === null ? screen : advanceScreenSession({ ...emptyScreenSession, screen }, event).state.screen

function contextOf(loop: FrameLoop, screen: ScreenValues): InputContext {
  const values = loop.current()
  if (values === null) throw new Error('the loop has run no frame')
  return {
    document: loop.document(),
    layout: values.layout,
    geometry: values.geometry,
    regions: values.regions,
    screen,
    selection: emptySelection(),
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

// Why: the palette entrance is pressed as the shell presses it, so the arm stands as it would for a person.
function armedBy(loop: FrameLoop, entrance: Entrance): ScreenValues {
  const at = { x: 40, y: 200 }
  const down = pointer('down', at)
  const bareContext = contextOf(loop, emptyScreenSession.screen)
  const press: PointerPress = {
    at: down,
    hit: null,
    on: partOf(entrance),
    pressRow: pressedRowOf({ at: down, hit: null }, { screen: bareContext.screen, dualCursorFollowing: null, selection: emptySelection() }),
  }
  const atPress: InputContext = { ...bareContext, pressed: press }
  const afterDown = screenAfter(bareContext.screen, screenEventFromInput(down, atPress))
  return screenAfter(afterDown, screenEventFromInput(pointer('up', at), { ...atPress, screen: afterDown }))
}

const MINUTES_PER_DAY = 1440
const DAY = { year: 2026, month: 10, day: 14 }

// Why: an x for a wall-clock minute of 2026-10-14, read off the exported day-to-x map so no pixel is held here.
const xAt = (loop: FrameLoop, minuteOfDay: number): number => {
  const values = loop.current()
  if (values === null) throw new Error('the loop has run no frame')
  return xFromDay(values.layout, DAY) + (minuteOfDay / MINUTES_PER_DAY) * values.layout.pxPerDay
}

const at = (hour: number, minute: number): number => hour * 60 + minute

const groupBY = (loop: FrameLoop): number => {
  const found = loop.current()?.layout.taskGroups.find((one) => one.taskGroupId === TASK_GROUP_B)
  if (found === undefined) throw new Error('the frame drew no task group B')
  return found.y + found.height / 2
}

// Why: a beta createTask names its shape as taskShape (a bar) or milestoneShape (a milestone) (JDG-3311).
interface Created {
  readonly taskShape?: string
  readonly milestoneShape?: string
  readonly start: string
  readonly finish: string
  readonly taskGroupId: string
}

function creations(action: InputAction | null): readonly Created[] {
  if (action === null || action.kind !== 'changeDocument') return []
  return action.writes.flat().filter((one) => one.type === 'createTask') as unknown as readonly Created[]
}

interface Drag {
  readonly scene: Scene
  readonly entrance: Entrance
  readonly pressMinute: number
  readonly releaseMinute: number
  readonly pressDay?: number
  readonly releaseDay?: number
  readonly pressed?: Partial<InputModifiers>
  readonly released?: Partial<InputModifiers>
}

// Why: the release is read through the translator against the press it got, the way the shell runs both.
function createdByDrag(drag: Drag): readonly Created[] {
  const loop = loopOf(drag.scene)
  const armed = armedBy(loop, drag.entrance)
  const y = groupBY(loop)
  const pressAt = { x: xAt(loop, drag.pressMinute + (drag.pressDay ?? 0) * MINUTES_PER_DAY), y }
  const releaseAt = { x: xAt(loop, drag.releaseMinute + (drag.releaseDay ?? 0) * MINUTES_PER_DAY), y }
  const down = pointer('down', pressAt, drag.pressed)
  const values = loop.current()
  if (values === null) throw new Error('the loop has run no frame')
  const hit = itemAtPointer(values.geometry, pressAt.x, pressAt.y, grabSizesOf())
  const base = contextOf(loop, armed)
  const press: PointerPress = { at: down, hit, on: null, pressRow: pressedRowOf({ at: down, hit }, base) }
  const atPress: InputContext = { ...base, pressed: press }
  const afterDown = screenAfter(armed, screenEventFromInput(down, atPress))
  const up = pointer('up', releaseAt, drag.released)
  return creations(commandFromInput(up, { ...atPress, screen: afterDown }).action)
}

const theOne = (made: readonly Created[]): Created => {
  expect(made.length, 'the drag planned one createTask').toBe(1)
  return made[0] as Created
}

const spanOf = (made: readonly Created[]): { start: string; finish: string } => {
  const one = theOne(made)
  return { start: one.start, finish: one.finish }
}

const settingsOf = (scene: Scene): DocumentSettings =>
  ({ ...DEFAULTS, isTimeOfDayVisible: scene.isTimeOfDayVisible, dayWidthPx: scene.dayWidthPx }) as unknown as DocumentSettings

describe('premise: the scenes sit on the T-378 rows they are named after', () => {
  it.each([
    ['SG-2 hour tier', HOUR_TIER, 15],
    ['SG-2 half-hour grid tier', HALF_HOUR_TIER, 15],
    ['SG-1 time hidden', TIME_HIDDEN, MINUTES_PER_DAY],
    ['SG-1 time shown below the hour tier', BELOW_HOUR_TIER, MINUTES_PER_DAY],
  ])('%s', (_name, scene, minutes) => {
    const loop = loopOf(scene)
    expect(snapMinutesOf(loop.current()?.layout.pxPerDay as number, settingsOf(scene))).toBe(minutes)
  })

  it('the bar shape and the milestone are armed by an entrance the spec names', () => {
    expect(RECTANGLE.surface).toBe('Command Palette')
    // Why: wave 2 of CR-767 (JDG-2364) holds the arm as a child of the composite `armed`.
    expect(armedBy(loopOf(HOUR_TIER), RECTANGLE).armModeState).toMatchObject({ kind: 'armed', child: { kind: 'taskShapeArmed' } })
    expect(armedBy(loopOf(HOUR_TIER), MILESTONE).armModeState).toMatchObject({ kind: 'armed', child: { kind: 'milestoneShapeArmed' } })
  })
})

describe(`FR-001 / T-239 TC-6 -- ${TC_6_THE_DRAWN_SPAN_IS_READ_AS_SNAPPED_INSTANTS}`, () => {
  const bar = (drag: Omit<Drag, 'entrance'>): Drag => ({ ...drag, entrance: RECTANGLE })

  describe('(a) time shown, hour tier (SG-2)', () => {
    it('a drag from about 9:10 to about 11:40 creates 09:15 to 11:45', () => {
      const made = createdByDrag(bar({ scene: HOUR_TIER, pressMinute: at(9, 10), releaseMinute: at(11, 40) }))
      expect(spanOf(made)).toEqual({ start: '2026-10-14T09:15:00', finish: '2026-10-14T11:45:00' })
      expect(theOne(made).taskShape).toBe(shapeSpelling('SH-1'))
      expect(theOne(made).taskGroupId, 'the task group pressed in').toBe(TASK_GROUP_B)
    })
  })

  describe('(b) time shown, half-hour grid tier (SG-2 too since CR-850)', () => {
    it('the same drag creates the same 09:15 to 11:45', () => {
      const made = createdByDrag(bar({ scene: HALF_HOUR_TIER, pressMinute: at(9, 10), releaseMinute: at(11, 40) }))
      expect(spanOf(made)).toEqual({ start: '2026-10-14T09:15:00', finish: '2026-10-14T11:45:00' })
    })
  })

  // Why: CR-850 retired SG-4 and the TC-6 words that Alt is read at release; these cases press the opposite -- Alt selects no unit.
  describe('(c) Alt selects no unit (SG-4 retired)', () => {
    it('pressed without Alt and released with Alt creates the same 09:15 to 11:45', () => {
      const made = createdByDrag(bar({ scene: HOUR_TIER, pressMinute: at(9, 10), releaseMinute: at(11, 40), released: ALT }))
      expect(spanOf(made)).toEqual({ start: '2026-10-14T09:15:00', finish: '2026-10-14T11:45:00' })
    })

    it('pressed with Alt and released without Alt creates the same 09:15 to 11:45', () => {
      const made = createdByDrag(bar({ scene: HOUR_TIER, pressMinute: at(9, 10), releaseMinute: at(11, 40), pressed: ALT }))
      expect(spanOf(made)).toEqual({ start: '2026-10-14T09:15:00', finish: '2026-10-14T11:45:00' })
    })

    it('pressed and released with Alt at the half-hour grid tier creates the same 09:15 to 11:45, not a 1-minute span', () => {
      const made = createdByDrag(
        bar({ scene: HALF_HOUR_TIER, pressMinute: at(9, 10), releaseMinute: at(11, 40), pressed: ALT, released: ALT }),
      )
      expect(spanOf(made)).toEqual({ start: '2026-10-14T09:15:00', finish: '2026-10-14T11:45:00' })
    })
  })

  describe('(d) a right-to-left drag gives the same task as a left-to-right one', () => {
    it.each([
      ['hour tier', HOUR_TIER, PLAIN],
      ['half-hour grid tier', HALF_HOUR_TIER, PLAIN],
      ['Alt at release (selects no unit)', HOUR_TIER, ALT],
    ])('%s', (_name, scene, released) => {
      const rightward = createdByDrag(bar({ scene, pressMinute: at(9, 10), releaseMinute: at(11, 40), released }))
      const leftward = createdByDrag(bar({ scene, pressMinute: at(11, 40), releaseMinute: at(9, 10), released }))
      expect(spanOf(leftward)).toEqual(spanOf(rightward))
    })
  })

  describe('(e) two ends that snap to the same instant span one unit in the pulled direction', () => {
    // Why: 9:08 and 9:22 both snap to 9:15 in the 15-minute unit (7 minutes off it, 8 off 9:00 and 9:30).
    // Why: two ends inside one quarter hour are under S-208 apart at the HOUR_TIER zoom (a click, not a drag),
    // so this SG-2 case is pressed at the half-hour grid tier, which CR-850 put on the same SG-2 unit.
    it('half-hour grid tier, rightward: start to start plus 15 minutes', () => {
      const made = createdByDrag(bar({ scene: HALF_HOUR_TIER, pressMinute: at(9, 8), releaseMinute: at(9, 22) }))
      expect(spanOf(made)).toEqual({ start: '2026-10-14T09:15:00', finish: '2026-10-14T09:30:00' })
    })

    it('half-hour grid tier, leftward: end minus 15 minutes to end', () => {
      const made = createdByDrag(bar({ scene: HALF_HOUR_TIER, pressMinute: at(9, 22), releaseMinute: at(9, 8) }))
      expect(spanOf(made)).toEqual({ start: '2026-10-14T09:00:00', finish: '2026-10-14T09:15:00' })
    })

    it.each([
      ['half-hour grid tier', HALF_HOUR_TIER, at(9, 8), at(9, 22)],
    ])('premise: the %s pull is past S-208', (_name, scene, from, to) => {
      const loop = loopOf(scene)
      expect(Math.abs(xAt(loop, to) - xAt(loop, from))).toBeGreaterThan(S_208)
    })
  })

  describe('(f) a day unit keeps the day reading with the T-350 default times', () => {
    // Spec: IMPS-946
    it('time hidden: the pressed day starts at the default start, the released day ends at the default finish', () => {
      const made = createdByDrag(bar({ scene: TIME_HIDDEN, pressMinute: at(12, 0), releaseMinute: at(12, 0), releaseDay: 2 }))
      expect(spanOf(made)).toEqual({ start: `2026-10-14T${DEFAULT_START_TIME}`, finish: `2026-10-16T${DEFAULT_FINISH_TIME}` })
    })

    it('time hidden, right to left: the same task', () => {
      const made = createdByDrag(bar({ scene: TIME_HIDDEN, pressMinute: at(12, 0), pressDay: 2, releaseMinute: at(12, 0) }))
      expect(spanOf(made)).toEqual({ start: `2026-10-14T${DEFAULT_START_TIME}`, finish: `2026-10-16T${DEFAULT_FINISH_TIME}` })
    })

    it('time shown below the hour tier: the nearest day boundaries, start day to the day ending at the released boundary', () => {
      const made = createdByDrag(
        bar({ scene: BELOW_HOUR_TIER, pressMinute: at(8, 0), releaseMinute: at(16, 0), releaseDay: 2 }),
      )
      expect(spanOf(made)).toEqual({ start: `2026-10-14T${DEFAULT_START_TIME}`, finish: `2026-10-16T${DEFAULT_FINISH_TIME}` })
    })
  })
})

describe('FR-001 / T-239 TC-10 -- a milestone at a finer unit is placed at the snapped press instant', () => {
  const milestone = (drag: Omit<Drag, 'entrance'>): Drag => ({ ...drag, entrance: MILESTONE })

  it('TC-10 still names SG-2 as the finer unit', () => {
    expect(rowOf('T-239', 'TC-10').cells.join(' | ').replace(/<br\s*\/?>/g, '')).toContain(TC_10_THE_MILESTONE_AT_THE_SNAPPED_PRESS)
  })

  // Why: pressed at 9:40 (hour tier) and 9:20 (half-hour grid tier): the nearest quarter hours are 9:45 and 9:15.
  it.each([
    ['hour tier (SG-2)', HOUR_TIER, '2026-10-14T09:45:00'],
    ['half-hour grid tier (SG-2)', HALF_HOUR_TIER, '2026-10-14T09:15:00'],
  ])('(g) dragged at the %s: start and finish are that instant', (_name, scene, instant) => {
    const made = createdByDrag(milestone({ scene, pressMinute: at(9, 40) - (scene === HALF_HOUR_TIER ? 20 : 0), releaseMinute: at(13, 20) }))
    expect(spanOf(made)).toEqual({ start: instant, finish: instant })
  })

  it('(g) a plain press at the hour tier lands where the dragged one does', () => {
    const pressed = createdByDrag(milestone({ scene: HOUR_TIER, pressMinute: at(9, 40), releaseMinute: at(9, 40) }))
    const dragged = createdByDrag(milestone({ scene: HOUR_TIER, pressMinute: at(9, 40), releaseMinute: at(13, 20) }))
    expect(spanOf(dragged)).toEqual(spanOf(pressed))
  })
})
