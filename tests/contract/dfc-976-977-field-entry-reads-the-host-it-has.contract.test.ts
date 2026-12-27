// File: dfc-976-977-field-entry-reads-the-host-it-has.contract.test: Guard cases for DFC-976 and DFC-977: the field-entry state follows the host's focus seam and its edit notifications.

import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { afterEach, describe, expect, it } from 'vitest'

import type {
  HumanInput,
  InputModifiers,
  KeyInput,
  PointerInput,
  PointerPhase,
} from '../../src/adapter/input-command-translator/input-command-translator'
import type { FieldEditPhaseChange, ScreenSurface, ScreenView } from '../../src/adapter/screen-renderer/screen-renderer'
import type { Document } from '../../src/entity/document-model/document/document'
import { blankTaskStyle, type Task } from '../../src/entity/document-model/schedule/schedule'
import { SETTINGS_CONSTANTS, SETTINGS_DEFAULTS } from '../../src/entity/document-model/document-settings/document-settings'
import type { Point } from '../../src/entity/layout-engine/schedule-geometry/schedule-geometry'
import {
  frameLoop,
  type FrameEnvironment,
  type FrameLoop,
  type ScreenWiring,
} from '../../src/framework/single-html-shell/frame-loop'
import { isFieldFocusWanted } from '../../src/framework/single-html-shell/field-entry'

const TEMPLATE = JSON.parse(
  readFileSync(join(process.cwd(), 'src', 'framework', 'single-html-shell', 'startup-template.json'), 'utf8'),
) as Record<string, any>

const TASK_UID = 1
const ROW_ID = 'g1'
const PX_PER_DAY = 20
// Spec: PR-1
const NAME_FIELD_ROW = 'PR-1'
// Spec: SK-14
const PALETTE_KEY = 'P'

const oneTaskDocument = (): Document => {
  const { statusDate: _statusDate, ...project } = structuredClone(TEMPLATE.scheduleData.project)
  return {
    '$schema': TEMPLATE['$schema'],
    grsJsonVersion: TEMPLATE.grsJsonVersion,
    documentStamp: structuredClone(TEMPLATE.documentStamp),
    documentSettings: {
      ...structuredClone(TEMPLATE.documentSettings),
      scrollPosition: {
        type: 'fixed',
        leftEdgeDay: '2026-04-01',
        leftEdgeDayOffsetPercent: 0,
        topEdgeTaskGroupId: ROW_ID,
        topEdgeTaskGroupOffsetPercent: 0,
      },
      dayWidthPx: (PX_PER_DAY / SETTINGS_CONSTANTS.pxPerDayAt1x) * (SETTINGS_DEFAULTS['dayWidthPx'] as number),
    },
    scheduleData: {
      scheduleDataTimeZone: structuredClone(TEMPLATE.scheduleData.scheduleDataTimeZone),
      highestIssuedUid: 100,
      project,
      calendars: structuredClone(TEMPLATE.scheduleData.calendars),
      tasks: [
        {
          uid: TASK_UID, name: 'named', start: '2026-04-06T00:00:00', finish: '2026-04-14T00:00:00',
          milestone: false, percentComplete: 0, siblingIndex: 0,
          grs: { style: blankTaskStyle(false), taskGroupId: ROW_ID },
        } as Task,
      ],
      taskGroups: [{ id: ROW_ID, name: 'task group', siblingIndex: 0, style: { color: { type: 'theme' } } }],
    },
  } as unknown as Document
}

const SCREEN: FrameEnvironment = { width: 1200, height: 700, appHeaderHeight: 0, scrollbarThickness: 0 }
const NO_MODIFIERS: InputModifiers = { isCtrlPressed: false, isShiftPressed: false, isAltPressed: false, isMetaPressed: false }
const realRaf = (globalThis as Record<string, unknown>)['requestAnimationFrame']

afterEach(() => {
  if (realRaf === undefined) delete (globalThis as Record<string, unknown>)['requestAnimationFrame']
  else (globalThis as Record<string, unknown>)['requestAnimationFrame'] = realRaf
})

const key = (which: string): KeyInput => ({ kind: 'key', key: which, modifiers: NO_MODIFIERS })
const pointer = (phase: PointerPhase, at: Point, clickCount = 1): PointerInput => ({
  kind: 'pointer', phase, button: 'left', x: at.x, y: at.y, modifiers: NO_MODIFIERS, clickCount,
})

interface Bench {
  readonly loop: FrameLoop
  readonly notifications: FieldEditPhaseChange[]
  send(input: HumanInput): void
  last(): ScreenView
}

const bench = (focusPropertyField?: ScreenWiring['focusPropertyField']): Bench => {
  const waiting: ((time: number) => void)[] = []
  ;(globalThis as Record<string, unknown>)['requestAnimationFrame'] = (callback: (time: number) => void): number =>
    waiting.push(callback)
  const drain = (): void => {
    for (let turn = 0; turn < 8 && waiting.length > 0; turn += 1) {
      for (const callback of waiting.splice(0, waiting.length)) callback(turn)
    }
  }
  const views: ScreenView[] = []
  const notifications: FieldEditPhaseChange[] = []
  const surface: ScreenSurface = {
    showScreenView: (view) => void views.push(view),
    readFieldCommit: () => null,
    readScreenPartAt: () => null,
    readFieldEditPhaseChanges: () => notifications.splice(0, notifications.length),
  }
  const wiring: ScreenWiring = focusPropertyField === undefined
    ? { surface, language: 'en' }
    : { surface, language: 'en', focusPropertyField }
  const loop = frameLoop({ showBeneathPicture: () => undefined } as never, oneTaskDocument(), SCREEN, wiring)
  drain()
  return {
    loop,
    notifications,
    send: (input) => {
      loop.receiveInput(input)
      drain()
    },
    last: () => {
      const view = views[views.length - 1]
      if (view === undefined) throw new Error('the loop described no screen')
      return view
    },
  }
}

const bodyOfTheBar = (loop: FrameLoop): Point => {
  const plan = loop.current()?.geometry.tasks.find((one) => one.taskUid === TASK_UID)?.plan
  if (plan === null || plan === undefined || plan.form !== 'outline') throw new Error('the task drew no plan outline')
  const xs = plan.points.map((one) => one.x)
  const ys = plan.points.map((one) => one.y)
  return { x: (Math.min(...xs) + Math.max(...xs)) / 2, y: (Math.min(...ys) + Math.max(...ys)) / 2 }
}

const doubleClickTheTask = (built: Bench): void => {
  const at = bodyOfTheBar(built.loop)
  built.send(pointer('down', at))
  built.send(pointer('up', at))
  built.send(pointer('down', at, 2))
  built.send(pointer('up', at, 2))
}

const paletteIsUp = (built: Bench): boolean => built.last().commandPalette !== null

// Why: the seam's own hands, cut to the two it reads: the session's field-entry
// state and the host's screen wiring.
const handsWanting = (screen: Partial<ScreenWiring> | undefined): Parameters<typeof isFieldFocusWanted>[0] =>
  ({
    readSession: () => ({ fieldEntry: { currentFieldEditState: { kind: 'fieldFocusWanted', fieldRow: NAME_FIELD_ROW } } }),
    screen,
  }) as never

describe('DFC-976 / IN-5a, IN-5b, MK-13 -- a host with no focus seam never holds the single-character keys', () => {
  it('isFieldFocusWanted: a want on a host without focusPropertyField is no want', () => {
    expect(isFieldFocusWanted(handsWanting({ surface: {} as ScreenSurface }))).toBe(false)
    expect(isFieldFocusWanted(handsWanting(undefined))).toBe(false)
  })

  it('premise: the same want on a host with focusPropertyField is a want', () => {
    expect(isFieldFocusWanted(handsWanting({ surface: {} as ScreenSurface, focusPropertyField: () => false }))).toBe(true)
  })

  it('MK-13 on a host without the seam: the panel is raised, and P still toggles the palette (SK-14)', () => {
    const built = bench()
    doubleClickTheTask(built)
    expect(built.last().propertiesPanel, 'premise: MK-13 raised the panel').not.toBeNull()
    const before = paletteIsUp(built)
    built.send(key(PALETTE_KEY))
    expect(paletteIsUp(built), 'IN-5a: no field can take the key, so it stays a shortcut').toBe(!before)
  })

  it('premise: MK-13 on a host whose seam never takes the focus holds P back (IN-5a)', () => {
    const built = bench(() => false)
    doubleClickTheTask(built)
    const before = paletteIsUp(built)
    built.send(key(PALETTE_KEY))
    expect(paletteIsUp(built)).toBe(before)
  })
})

describe('DFC-977 / IF-9, T-292, AG-9 -- the edit notifications are read before the edit state is', () => {
  it('a began notification the surface holds is in the state the next reading answers, with no input between', () => {
    const built = bench()
    expect(built.loop.agentApiSeams().source.readSnapshot().isEditingInPlace, 'premise: no edit stands').toBe(false)
    built.notifications.push({ kind: 'began', row: NAME_FIELD_ROW })
    expect(built.loop.agentApiSeams().source.readSnapshot().isEditingInPlace, 'IF-9: the began notification is read first')
      .toBe(true)
  })

  it('an ended notification the surface holds is in the state the next reading answers', () => {
    const built = bench()
    built.notifications.push({ kind: 'began', row: NAME_FIELD_ROW })
    // Step: an input carries the began notification in, then the field ends with no input after it
    built.send(pointer('move', bodyOfTheBar(built.loop)))
    expect(built.loop.agentApiSeams().source.readSnapshot().isEditingInPlace, 'premise: the edit stands').toBe(true)
    built.notifications.push({ kind: 'ended', row: NAME_FIELD_ROW })
    expect(built.loop.agentApiSeams().source.readSnapshot().isEditingInPlace, 'IF-9: the ended notification is read first')
      .toBe(false)
  })
})
