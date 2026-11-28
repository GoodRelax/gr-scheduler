// CR-424: the property panel width never goes under S-248 by a drag, starts at the default width of the kind shown as a screen value (CR-572, CR-787), and IC-17 after a close shows the settings.

import { readRepoFile } from '../spec-files'
import { join } from 'node:path'

import { afterEach, describe, expect, it } from 'vitest'

import type {
  HumanInput,
  InputModifiers,
  KeyInput,
  PointerInput,
} from '../../src/adapter/input-command-translator/input-command-translator'
import type {
  PropertiesPanel,
  ScreenPart,
  ScreenSurface,
  ScreenView,
} from '../../src/adapter/screen-renderer/screen-renderer'
import type { Document } from '../../src/entity/document-model/document/document'
import { blankTaskStyle, DEFAULT_CALENDAR_VALUES } from '../../src/entity/document-model/schedule/schedule'
import { frameLoop, type FrameEnvironment, type FrameLoop } from '../../src/framework/single-html-shell/frame-loop'
import { bare, specTable, unbroken } from '../contract/spec-table'

const REQUIREMENTS = unbroken(readRepoFile(join(process.cwd(), 'docs', 'spec', '01-04-requirements.md'), 'utf8'))

// Why: CR-787 -- the width starts at the default width of the kind shown (S-171 the settings face, S-602 a Task).
const FR_052_STARTS_AT_THE_KIND_DEFAULT =
  '`GRS` は、プロパティパネルの幅を、出している中身の種の既定の幅から始めること'
const FR_052_KIND_CHANGE_RESETS = '出す中身の種が変わったとき、`GRS` は、プロパティパネルの幅を、新しい種の既定の幅へ戻すこと。'
const FR_052_SAME_KIND_KEEPS = '同じ種の別の物を出したときと、パネルを閉じて同じ種で開き直したとき、`GRS` は、人が境界で決めた幅を保つこと。'
const FR_052_COUNTED_FROM_THE_DRAWN_WIDTH = '境界を掴んでいる間、`GRS` は、プロパティパネルの幅を、境界を押した時点に描いていた幅から、ポインターが動いたぶんだけ変えること。'
const FR_052_STOPS_AT_S_248 =
  '境界を掴んでいる間、もしポインター位置が決めるプロパティパネルの幅が `S-248` を下回る場合、`GRS` はプロパティパネルの幅を `S-248` で止めて描くこと。'
const FR_052_KEEPS_THE_STOPPED_WIDTH = '境界を離したとき、`GRS` は、止めて描いた幅を、プロパティパネルの幅の画面の値にすること。'
const FR_052_WRITES_NOTHING = '`GRS` は、プロパティパネルの幅を、文書にもブラウザーの保管庫にも書かないこと。'
const FR_072_SECOND_PRESS_CLOSES =
  'プロパティパネルが文書設定を出している間、設定を出す入口を再び押したとき、`GRS` は、直前の選択物の有無によらず、中身を選択物へ戻さずにプロパティパネルを閉じること（`_assets/tbl-state-machines.md` の 表 T-280 の `propertiesPanelContentStateMachine`）。'
const FR_072_NOT_BACK_TO_THE_SELECTION = '直前の選択物の有無によらず、中身を選択物へ戻さずにプロパティパネルを閉じること'
const FR_072_SETTINGS_AFTER_A_CLOSE =
  '文書設定を出したままプロパティパネルを閉じたあとに設定を出す入口を押したとき、`GRS` は、文書設定を出すこと（閉じたあとの押しは `IMPS-83` の「再び押した」に数えない）。'
const FR_072_NOT_THE_SELECTION_AFTER_A_CLOSE = '文書設定を出したままプロパティパネルを閉じたあとに設定を出す入口を押したとき、`GRS` は、中身を直前の選択物へ切り替えないこと。'
const FR_072_THE_PRESSED_STATE = '`GRS` は、いま何を出しているかを、入口の押下状態で示すこと。'

describe('CR-424 -- the manuscript these cases are driven by', () => {
  it.each([
    ['FR-052 (MUST) -- the width is a screen value that starts at the default of the kind shown', FR_052_STARTS_AT_THE_KIND_DEFAULT],
    ['FR-052 (MUST) -- the width is a screen value that starts at the default of the kind shown', '`GRS` は、プロパティパネルの幅を画面の値にすること。'],
    ['FR-052 (MUST) -- another kind goes back to its default', FR_052_KIND_CHANGE_RESETS],
    ['FR-052 -- the same kind, or a reopen on it, keeps the dragged width', FR_052_SAME_KIND_KEEPS],
    ['FR-052 (MUST) -- a press counts from the drawn width', FR_052_COUNTED_FROM_THE_DRAWN_WIDTH],
    ['FR-052 (MUST) -- the held width stops at S-248', FR_052_STOPS_AT_S_248],
    ['FR-052 (MUST) -- the release keeps the stopped width', FR_052_KEEPS_THE_STOPPED_WIDTH],
    ['FR-052 (MUST NOT) -- the width is written nowhere', FR_052_WRITES_NOTHING],
    ['FR-072 (MUST) -- a second press closes the panel', FR_072_SECOND_PRESS_CLOSES],
    ['FR-072 -- with or without a selection, never back to it', FR_072_NOT_BACK_TO_THE_SELECTION],
    ['FR-072 (MUST) -- after a close the entrance shows the settings', FR_072_SETTINGS_AFTER_A_CLOSE],
    ['FR-072 (MUST NOT) -- not the previous selection', FR_072_NOT_THE_SELECTION_AFTER_A_CLOSE],
    ['FR-072 (MUST) -- the pressed state says what is shown', FR_072_THE_PRESSED_STATE],
  ])('still says it, word for word: %s', (_name, clause) => {
    expect(REQUIREMENTS).toContain(clause)
  })
})

const H_DEFAULT = '既定'

const settingOf = (id: string): number => {
  const row = specTable('T-206').rows.find((one) => one.id === id)
  if (row === undefined) throw new Error(`table T-206 has no row ${id}`)
  return Number(/-?\d+(?:\.\d+)?/.exec(bare(row.by[H_DEFAULT] ?? ''))?.[0] ?? Number.NaN)
}

// Spec: T-206
const S_171 = settingOf('S-171')
const S_602 = settingOf('S-602')
const S_248 = settingOf('S-248')

const settingsEntrance = (): string => {
  const row = specTable('T-109').rows.find((one) => bare(one.by['正'] ?? '') === 'FR-072')
  if (row === undefined) throw new Error('table T-109 names no entrance for FR-072')
  return row.id
}

// Spec: T-109, FR-072
const IC_17 = settingsEntrance()
const APP_HEADER = bare(specTable('T-109').rows.find((one) => one.id === IC_17)?.by['面'] ?? '')

describe('CR-424 -- the premises read from the manuscript', () => {
  it('S-248 stays under the Task default S-602 by more than 10 px, and S-602 differs from the settings default S-171', () => {
    expect(S_602 - S_248).toBeGreaterThan(10)
    expect(S_602).not.toBe(S_171)
  })

  it('table T-109 gives FR-072 the IC-17 entrance on the App Header', () => {
    expect([IC_17, APP_HEADER]).toEqual(['IC-17', 'App Header'])
  })
})

const TEMPLATE = JSON.parse(
  readRepoFile(join(process.cwd(), 'src', 'framework', 'single-html-shell', 'startup-template.json'), 'utf8'),
) as Record<string, any>

const ROW_ID = '11111111-1111-4111-8111-111111111111'
const TASK_UID = 1

// Why: alpha wrote the plan days without a time, read at the working-day edge of each side (IMPS-767); a beta
// DateTime holds that edge: S-482 on the start side, S-483 on the finish side. Lists the bench has none of are left out.
function oneTaskDocument(): Document {
  const { resources: _resources, assignments: _assignments, ...scheduleData } = structuredClone(TEMPLATE.scheduleData)
  const { statusDate: _statusDate, ...project } = scheduleData['project']
  return {
    '$schema': TEMPLATE['$schema'],
    schemaVersionUtc: TEMPLATE.schemaVersionUtc,
    documentStamp: structuredClone(TEMPLATE.documentStamp),
    documentSettings: structuredClone(TEMPLATE.documentSettings),
    scheduleData: {
      ...scheduleData,
      highestIssuedUid: 100,
      project,
      tasks: [
        {
          uid: TASK_UID,
          name: 'Held',
          start: `2026-04-06T${DEFAULT_CALENDAR_VALUES['S-482']}`,
          finish: `2026-04-20T${DEFAULT_CALENDAR_VALUES['S-483']}`,
          milestone: false,
          percentComplete: 0,
          siblingIndex: 0,
          grs: { style: blankTaskStyle(false), taskGroupId: ROW_ID },
        },
      ],
      taskGroups: [{ id: ROW_ID, name: 'Alpha', siblingIndex: 0, style: { color: { type: 'theme' } } }],
    },
  } as unknown as Document
}

const SCREEN: FrameEnvironment = { width: 1400, height: 800, appHeaderHeight: 56, scrollbarThickness: 8 }

const GLOBAL = globalThis as unknown as Record<string, unknown>
const realRaf = GLOBAL['requestAnimationFrame']

afterEach(() => {
  if (realRaf === undefined) delete GLOBAL['requestAnimationFrame']
  else GLOBAL['requestAnimationFrame'] = realRaf
})

const NO_MODIFIERS: InputModifiers = { ctrl: false, shift: false, alt: false, meta: false }

const pointer = (phase: PointerInput['phase'], x: number, y: number, clickCount = 1): PointerInput => ({
  kind: 'pointer', phase, button: 'left', x, y, modifiers: NO_MODIFIERS, clickCount,
})

const key = (which: string): KeyInput => ({ kind: 'key', key: which, modifiers: NO_MODIFIERS })

interface Bench {
  readonly loop: FrameLoop
  send(input: HumanInput): void
  view(): ScreenView
  pressIc17(): void
  openBySelectingTheTask(): void
  panel(): PropertiesPanel | null
  isIc17Pressed(): boolean | undefined
  // Why: CR-572 -- the document never carries a properties panel width; this says whether it does.
  isWidthStored(): boolean
  drawnWidth(): number
}

function bench(): Bench {
  const waiting: ((time: number) => void)[] = []
  GLOBAL['requestAnimationFrame'] = (callback: (time: number) => void): number => waiting.push(callback)
  const drain = (): void => {
    for (let turn = 0; turn < 8 && waiting.length > 0; turn += 1) for (const run of waiting.splice(0)) run(turn)
  }
  const views: ScreenView[] = []
  let aimed: ScreenPart | null = null
  const surface: ScreenSurface = {
    showScreenView: (view) => {
      views.push(view)
    },
    readFieldCommit: () => null,
    readScreenPartAt: (x, y) => {
      if (aimed !== null) return aimed
      const view = views[views.length - 1]
      const divider = view?.frame.dividers.find(
        (one) => x >= one.band.x && x < one.band.x + one.band.width && y >= one.band.y && y < one.band.y + one.band.height,
      )
      if (divider === undefined) return null
      return {
        part: 'Panel Divider', entry: null, format: null, taskGroupId: null, resourceUid: null,
        dividerPanel: divider.panel, noticeDismissKey: null,
      } as unknown as ScreenPart
    },
  }
  const loop = frameLoop(
    { showSvg: () => undefined } as unknown as Parameters<typeof frameLoop>[0],
    oneTaskDocument(),
    SCREEN,
    { surface, language: 'ja' },
  )
  drain()
  const send = (input: HumanInput): void => {
    loop.receiveInput(input)
    drain()
  }
  const frame = () => {
    const values = loop.current()
    if (values === null) throw new Error('the loop has run no frame')
    return values
  }
  const view = (): ScreenView => {
    const last = views[views.length - 1]
    if (last === undefined) throw new Error('the surface was given no description')
    return last
  }
  return {
    loop,
    send,
    view,
    pressIc17: () => {
      aimed = { part: APP_HEADER, entry: IC_17, format: null, taskGroupId: null, resourceUid: null, dividerPanel: null, noticeDismissKey: null } as unknown as ScreenPart
      send(pointer('down', 700, 20))
      send(pointer('up', 700, 20))
      aimed = null
    },
    openBySelectingTheTask: () => {
      const task = frame().geometry.tasks.find((one) => one.taskUid === TASK_UID)
      if (task === undefined || task.plan === null || task.plan.form !== 'outline') throw new Error('the task bar is not drawn')
      const xs = task.plan.points.map((one) => one.x)
      const ys = task.plan.points.map((one) => one.y)
      const right = Math.max(...xs)
      const left = task.marker === null ? Math.min(...xs) : Math.max(Math.min(...xs), task.marker.center.x + task.marker.radius)
      const at = { x: (left + right) / 2, y: (Math.min(...ys) + Math.max(...ys)) / 2 }
      send(pointer('down', at.x, at.y, 2))
      send(pointer('up', at.x, at.y, 2))
      if (view().propertiesPanel === null) throw new Error('MK-13 did not put the panel up')
    },
    panel: () => view().propertiesPanel,
    isIc17Pressed: () => view().appHeaderItems.commands.find((one) => one.icon === IC_17)?.isPressed,
    isWidthStored: () => Object.prototype.hasOwnProperty.call(loop.document().documentSettings, 'propertyPanelWidth'),
    drawnWidth: () => frame().regions.propertiesPanel.width,
  }
}

function boundaryOf(built: Bench): { x: number; y: number } {
  const band = built.view().frame.dividers.find((one) => one.panel === 'propertiesPanel')?.band
  if (band === undefined) throw new Error('no Panel Divider band is drawn for the property panel')
  return { x: band.x + band.width / 2, y: band.y + band.height / 2 }
}

// Spec: FR-052, IN-1
function dragTo(built: Bench, x: number): { readonly held: number; readonly storedWhileHeld: boolean } {
  const at = boundaryOf(built)
  built.send(pointer('down', at.x, at.y))
  built.send(pointer('move', (at.x + x) / 2, at.y))
  built.send(pointer('move', x, at.y))
  const held = built.drawnWidth()
  const storedWhileHeld = built.isWidthStored()
  built.send(pointer('up', x, at.y))
  return { held, storedWhileHeld }
}

// Why: CR-787 -- MK-13 shows a Task (S-602), IC-17 the settings face (S-171).
const OPENINGS: readonly (readonly [string, (built: Bench) => void, () => number])[] = [
  ['MK-13 (a Task, S-602)', (built) => built.openBySelectingTheTask(), () => S_602],
  ['IC-17 (the settings face, S-171)', (built) => built.pressIc17(), () => S_171],
]

describe('FR-052 -- a drag stops the property panel at S-248', () => {
  it('⭐ プロパティパネルの幅は、ポインター位置が決める幅が `S-248` を下回るとき、`S-248` で止めて描くこと（MUST） -- the boundary pulled to the right edge of the window', () => {
    const built = bench()
    built.openBySelectingTheTask()
    expect(built.drawnWidth(), 'premise: a Task opens the panel at S-602').toBeCloseTo(S_602, 6)
    const { held, storedWhileHeld } = dragTo(built, SCREEN.width - 1)
    expect(held, FR_052_STOPS_AT_S_248).toBeCloseTo(S_248, 6)
    expect(storedWhileHeld, FR_052_WRITES_NOTHING).toBe(false)
  })

  // Spec: IMPS-1795
  it('離したときの幅は止めて描いた幅とし、それを画面の値とすること（MUST） -- released at the right edge, and past it, the panel stays S-248 wide', () => {
    for (const x of [SCREEN.width - 1, SCREEN.width + 200]) {
      const built = bench()
      built.openBySelectingTheTask()
      dragTo(built, x)
      expect(built.drawnWidth(), `${FR_052_KEEPS_THE_STOPPED_WIDTH} -- released at x ${x}`).toBeCloseTo(S_248, 6)
      expect(built.isWidthStored(), FR_052_WRITES_NOTHING).toBe(false)
      expect(built.loop.hasUnsavedEdits(), `${FR_052_WRITES_NOTHING} -- FR-100`).toBe(false)
    }
  })

  it('a pointer naming 10 px under S-248 draws and keeps S-248, and one naming 10 px over it follows the pointer', () => {
    const under = bench()
    under.openBySelectingTheTask()
    const underAt = boundaryOf(under)
    const underDrag = dragTo(under, underAt.x + (S_602 - (S_248 - 10)))
    expect(underDrag.held, FR_052_STOPS_AT_S_248).toBeCloseTo(S_248, 6)
    expect(under.drawnWidth(), FR_052_KEEPS_THE_STOPPED_WIDTH).toBeCloseTo(S_248, 6)

    const over = bench()
    over.openBySelectingTheTask()
    const overAt = boundaryOf(over)
    const overDrag = dragTo(over, overAt.x + (S_602 - (S_248 + 10)))
    expect(overDrag.held, 'FR-052 (MUST): the held width follows the pointer above S-248').toBeCloseTo(S_248 + 10, 6)
    expect(over.drawnWidth()).toBeCloseTo(S_248 + 10, 6)
  })
})

describe('FR-052 -- the width is a screen value that starts at the default of the kind shown (CR-572, CR-787)', () => {
  // Spec: IMPS-1788
  it.each(OPENINGS)(
    '⭐ プロパティパネルの幅は画面の値とし、出している中身の種の既定の幅から始めること（MUST） -- opened by %s',
    (_name, open, expected) => {
      const built = bench()
      open(built)
      expect(built.drawnWidth(), FR_052_STARTS_AT_THE_KIND_DEFAULT).toBeCloseTo(expected(), 6)
      expect(built.isWidthStored(), FR_052_WRITES_NOTHING).toBe(false)
      expect(built.loop.hasUnsavedEdits(), `${FR_052_WRITES_NOTHING} -- FR-100`).toBe(false)
    },
  )

  // Spec: IMPS-1793
  it('pulled left by 10 px, the panel is drawn and kept at S-602 + 10 (counted from the drawn width)', () => {
    const built = bench()
    built.openBySelectingTheTask()
    const at = boundaryOf(built)
    const { held } = dragTo(built, at.x - 10)
    expect(held, FR_052_COUNTED_FROM_THE_DRAWN_WIDTH).toBeCloseTo(S_602 + 10, 6)
    expect(built.drawnWidth(), FR_052_KEEPS_THE_STOPPED_WIDTH).toBeCloseTo(S_602 + 10, 6)
  })

  // Spec: IMPS-1787
  it('a settled width is the screen value: closed by Esc and opened again on the same Task by MK-13, the panel keeps it', () => {
    const built = bench()
    built.openBySelectingTheTask()
    dragTo(built, boundaryOf(built).x - 10)
    built.send(key('Esc'))
    expect(built.panel(), 'premise: the panel is closed').toBeNull()
    expect(built.drawnWidth(), 'S-99h: a panel that is not shown takes no room').toBe(0)
    built.openBySelectingTheTask()
    expect(built.drawnWidth(), FR_052_SAME_KIND_KEEPS).toBeCloseTo(S_602 + 10, 6)
  })

  it('a settled Task width closed by Esc and opened again by IC-17 goes back to S-171 -- the kind changed', () => {
    const built = bench()
    built.openBySelectingTheTask()
    dragTo(built, boundaryOf(built).x - 10)
    built.send(key('Esc'))
    expect(built.panel(), 'premise: the panel is closed').toBeNull()
    built.pressIc17()
    expect(built.drawnWidth(), FR_052_KIND_CHANGE_RESETS).toBeCloseTo(S_171, 6)
  })
})

const CLOSINGS: readonly (readonly [string, KeyInput])[] = [
  ['Esc (IN-4)', key('Esc')],
  ['Enter (SK-19)', key('Enter')],
]

describe('FR-072 -- the settings entrance after a close shows the settings', () => {
  it.each(CLOSINGS)(
    '⭐ 文書設定を出したままパネルを閉じたあとに、設定を出す入口を押したときは、設定を出すこと（MUST） -- the settings shown, closed by %s, IC-17 pressed again',
    (_name, close) => {
      const built = bench()
      built.pressIc17()
      expect(built.panel()?.showing, 'premise: IC-17 shows the settings').toBe('documentSettings')
      built.send(close)
      expect(built.panel(), 'premise: the panel is closed').toBeNull()
      built.pressIc17()
      expect(built.panel()?.showing, FR_072_SETTINGS_AFTER_A_CLOSE).toBe('documentSettings')
      expect(built.isIc17Pressed(), FR_072_THE_PRESSED_STATE).toBe(true)
    },
  )

  it.each(CLOSINGS)(
    '⛔ 閉じたあとの押しで、中身を直前の選択物へ切り替えてはならない（MUST NOT） -- a Task shown by MK-13, then the settings, closed by %s, IC-17 pressed again',
    (_name, close) => {
      const built = bench()
      built.openBySelectingTheTask()
      expect(built.panel()?.showing, 'premise: MK-13 shows the Task').toBe('selection')
      built.pressIc17()
      expect(built.panel()?.showing, 'premise: IC-17 shows the settings').toBe('documentSettings')
      built.send(close)
      expect(built.panel(), 'premise: the panel is closed').toBeNull()
      built.pressIc17()
      expect(built.panel()?.showing, FR_072_NOT_THE_SELECTION_AFTER_A_CLOSE).toBe('documentSettings')
      expect(built.isIc17Pressed(), FR_072_THE_PRESSED_STATE).toBe(true)
    },
  )

  it('IC-17 pressed while the settings are shown closes the panel, not back to the Task shown before', () => {
    const built = bench()
    built.openBySelectingTheTask()
    built.pressIc17()
    expect(built.panel()?.showing, 'premise: IC-17 shows the settings').toBe('documentSettings')
    expect(built.isIc17Pressed(), FR_072_THE_PRESSED_STATE).toBe(true)
    built.pressIc17()
    expect(built.panel(), FR_072_SECOND_PRESS_CLOSES).toBeNull()
    expect(built.isIc17Pressed(), FR_072_THE_PRESSED_STATE).toBe(false)
  })

  it('IC-17 pressed while the settings are shown closes the panel when nothing was selected too', () => {
    const built = bench()
    built.pressIc17()
    expect(built.panel()?.showing, 'premise: IC-17 shows the settings').toBe('documentSettings')
    built.pressIc17()
    expect(built.panel(), FR_072_NOT_BACK_TO_THE_SELECTION).toBeNull()
    expect(built.isIc17Pressed(), FR_072_THE_PRESSED_STATE).toBe(false)
  })
})

describe('CR-424 section 9 -- returned questions', () => {
  it.skip('a window so narrow that S-248 leaves the Task Group Lanes at 0 or less -- open: CR-424 question 1 (JDG-78, DFC-586)', () => {})
})
