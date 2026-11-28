// CR-408: the property panel boundary is held by GR-22 and counts from the drawn width; text fields wrap inside the panel.

import { readRepoFile } from '../spec-files'
import { join } from 'node:path'

import { afterEach, describe, expect, it } from 'vitest'

import type { HumanInput, PointerInput } from '../../src/adapter/input-command-translator/input-command-translator'
import type {
  PropertiesPanel,
  PropertyControl,
  PropertyField,
  ScreenPart,
  ScreenSurface,
  ScreenView,
} from '../../src/adapter/screen-renderer/screen-renderer'
import type { Document } from '../../src/entity/document-model/document/document'
import { blankTaskStyle, DEFAULT_CALENDAR_VALUES } from '../../src/entity/document-model/schedule/schedule'
import type { ScreenRect } from '../../src/entity/layout-engine/screen-regions/screen-regions'
import { domScreenSurface, type ScreenTheme } from '../../src/framework/dom-screen-surface/dom-screen-surface'
import { frameLoop, type FrameEnvironment, type FrameLoop } from '../../src/framework/single-html-shell/frame-loop'
import {
  FakeElement,
  selfAndDescendants,
  stage,
  styleMap,
  surfaceOf,
  whatWasDrawn,
  wiringOf,
  type Stage,
} from '../fixtures/fake-browser'
import { bare, specTable, unbroken } from '../contract/spec-table'

const REQUIREMENTS = unbroken(readRepoFile(join(process.cwd(), 'docs', 'spec', '01-04-requirements.md'), 'utf8'))

const CLAUSES: readonly (readonly [string, string])[] = [
  ['FR-052 (MUST) -- the property panel counts from the width drawn at the press', '境界を掴んでいる間、`GRS` は、プロパティパネルの幅を、境界を押した時点に描いていた幅から、ポインターが動いたぶんだけ変えること。'],
  ['FR-052 (MUST NOT) -- the width is written nowhere (CR-572)', '`GRS` は、プロパティパネルの幅を、文書にもブラウザーの保管庫にも書かないこと。'],
  ['FR-052 (MUST) -- the held boundary is drawn where the pointer names', '境界を掴んでいる間、`GRS` は、`IMPS-1785`・`IMPS-1794` の場合と、タスクグループパネルの幅が床を下回る場合を除き、境界を掴んでいる時点のポインター位置が決める 2 つの幅で画面を描くこと。'],
  ['FR-052 (MUST NOT) -- no pair leaving Task Group Lanes at 0 or less', '`GRS` は、`Task Group Lanes` の幅が 0 以下になる幅の組を受け付けないこと。'],
  ['T-023d (MUST) -- a higher row wins', '`GRS` は、表 T-023d で先に並ぶ `GR` の行ほど優先すること。'],
  ['T-023d GR-22 (MUST NOT) -- no part of the band misses the band', '`GRS` は、帯の幅のうち、押しても帯に届かない所を残さないこと。'],
  ['FR-006 (MUST) -- text and multiline fit inside the panel', '`GRS` は、表 T-016 の `入力の型` が `文字` と `複数行` の入力欄に `IMPS-41` を当てず、入力欄をパネルの幅の中に収めること。'],
  ['FR-006 (MUST NOT) -- they do not run out to the right', '`GRS` は、`文字` と `複数行` の入力欄をパネルの右へはみ出させないこと。'],
  ['FR-006 (MUST) -- a long value wraps and the field grows down', '`GRS` は、`文字` と `複数行` の欄の幅に入り切らない値を欄の中で折り返し、欄を縦に伸ばすこと。'],
  ['FR-006 (MUST NOT) -- wrapping adds no line break to the value', '`GRS` は、欄の中の折り返しで値に改行を足さないこと。'],
  ['FR-006 (MUST NOT) -- the close entrance lies on no field', '`GRS` は、パネルの閉じる入口（`_assets/tbl-glossary.md` の 表 T-109 の `IC-52`）を、どの欄にも重ねないこと。'],
]

describe('CR-408 -- the manuscript these cases are driven by', () => {
  it.each(CLAUSES)('still says it, word for word: %s', (_name, clause) => {
    expect(REQUIREMENTS).toContain(clause)
  })
})

const H_DEFAULT = String.fromCodePoint(0x65e2, 0x5b9a)
const H_PLACE = String.fromCodePoint(0x5834, 0x6240)
const H_KIND = String.fromCodePoint(0x5165, 0x529b, 0x306e, 0x578b)
const KIND_TEXT = String.fromCodePoint(0x6587, 0x5b57)
const KIND_MULTILINE = String.fromCodePoint(0x8907, 0x6570, 0x884c)

const settingOf = (id: string): number => {
  const row = specTable('T-206').rows.find((one) => one.id === id)
  if (row === undefined) throw new Error(`table T-206 has no row ${id}`)
  return Number(/-?\d+(?:\.\d+)?/.exec(bare(row.by[H_DEFAULT] ?? ''))?.[0] ?? Number.NaN)
}

const S_134 = settingOf('S-134')
// Why: CR-787 -- a Task opens the panel at S-602 (FR-052: the default width of the kind shown).
const S_602 = settingOf('S-602')
const S_248 = settingOf('S-248')
const S_193 = settingOf('S-193')

const T_023D = specTable('T-023d')
const T_016 = specTable('T-016')

const kindOf = (row: string): string => (T_016.rows.find((one) => one.id === row)?.by[H_KIND] ?? '').trim()

describe('CR-408 -- the premises read from the manuscript', () => {
  it('T-023d ranks GR-22 below GR-19, GR-24, GR-25 and GR-28 only, on the Panel Divider band of S-134', () => {
    const ids = T_023D.rows.map((one) => one.id)
    expect(ids.slice(0, ids.indexOf('GR-22'))).toEqual(['GR-19', 'GR-24', 'GR-25', 'GR-28'])
    expect(T_023D.rows.find((one) => one.id === 'GR-22')?.by[H_PLACE] ?? '').toContain('S-134')
  })

  it('S-134 is 8 and S-193 is 2; a pull right of d from the Task default S-602 stays above S-248', () => {
    expect([S_134, S_193]).toEqual([8, 2])
    expect(S_602 - TRAVEL).toBeGreaterThan(S_248)
  })

  it('T-016 makes PR-1 and PR-18 text, and PR-2 and PR-21 multiline', () => {
    expect([kindOf('PR-1'), kindOf('PR-18')]).toEqual([KIND_TEXT, KIND_TEXT])
    expect([kindOf('PR-2'), kindOf('PR-21')]).toEqual([KIND_MULTILINE, KIND_MULTILINE])
  })
})

const TEMPLATE = JSON.parse(
  readRepoFile(join(process.cwd(), 'src', 'framework', 'single-html-shell', 'startup-template.json'), 'utf8'),
) as Record<string, unknown>

const ROW_ID = '11111111-1111-4111-8111-111111111111'
const TASK_UID = 1

// Why: alpha wrote the plan days without a time, read at the working-day edge of each side (IMPS-767); a beta
// DateTime holds that edge: S-482 on the start side, S-483 on the finish side. Lists the bench has none of are left out.
function oneTaskDocument(): Document {
  const template = structuredClone(TEMPLATE) as {
    $schema: unknown
    schemaVersionUtc: unknown
    scheduleData: Record<string, unknown>
    documentSettings: Record<string, unknown>
    documentStamp: unknown
  }
  const { resources: _resources, assignments: _assignments, ...scheduleData } = template.scheduleData
  const { statusDate: _statusDate, ...project } = scheduleData['project'] as Record<string, unknown>
  return {
    '$schema': template['$schema'],
    schemaVersionUtc: template.schemaVersionUtc,
    documentStamp: template.documentStamp,
    documentSettings: template.documentSettings,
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

const pointer = (phase: PointerInput['phase'], x: number, y: number, clickCount = 1): PointerInput => ({
  kind: 'pointer', phase, button: 'left', x, y, modifiers: { ctrl: false, shift: false, alt: false, meta: false }, clickCount,
})

interface LoopStage {
  readonly loop: FrameLoop
  send(input: HumanInput): void
  view(): ScreenView
}

function loopStage(): LoopStage {
  const waiting: ((time: number) => void)[] = []
  GLOBAL['requestAnimationFrame'] = (callback: (time: number) => void): number => waiting.push(callback)
  const drain = (): void => {
    for (let turn = 0; turn < 8 && waiting.length > 0; turn += 1) for (const run of waiting.splice(0)) run(turn)
  }
  const views: ScreenView[] = []
  const surface: ScreenSurface = {
    showScreenView: (view) => {
      views.push(view)
    },
    readFieldCommit: () => null,
    readScreenPartAt: (x, y) => {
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
  const loop = frameLoop({ showSvg: () => undefined } as unknown as Parameters<typeof frameLoop>[0], oneTaskDocument(), SCREEN, { surface, language: 'en' })
  drain()
  return {
    loop,
    send: (input) => {
      loop.receiveInput(input)
      drain()
    },
    view: () => views[views.length - 1] as ScreenView,
  }
}

const frameOf = (loop: FrameLoop) => {
  const values = loop.current()
  if (values === null) throw new Error('the loop has run no frame')
  return values
}

// Why: CR-572 -- the width is a screen value, so the document never carries one.
const isWidthStored = (loop: FrameLoop): boolean =>
  Object.prototype.hasOwnProperty.call(loop.document().documentSettings, 'propertyPanelWidth')

const drawnWidth = (loop: FrameLoop): number => frameOf(loop).regions.propertiesPanel.width

// Spec: MK-13, FR-072
function withThePanelOpen(): LoopStage {
  const built = loopStage()
  const task = frameOf(built.loop).geometry.tasks.find((one) => one.taskUid === TASK_UID)
  if (task === undefined || task.plan === null || task.plan.form !== 'outline') throw new Error('the task bar is not drawn')
  const xs = task.plan.points.map((one) => one.x)
  const ys = task.plan.points.map((one) => one.y)
  const at = { x: Math.max(...xs) - 6, y: (Math.min(...ys) + Math.max(...ys)) / 2 }
  built.send(pointer('down', at.x, at.y, 2))
  built.send(pointer('up', at.x, at.y, 2))
  if (built.view().propertiesPanel === null) throw new Error('the double click did not open the panel')
  return built
}

function boundary(built: LoopStage): { x: number; y: number } {
  const band = built.view().frame.dividers.find((one) => one.panel === 'propertiesPanel')?.band
  if (band === undefined) throw new Error('no Panel Divider band is drawn for the property panel')
  return { x: band.x + band.width / 2, y: band.y + band.height / 2 }
}

function drag(built: LoopStage, travel: number): { held: number; storedWhileHeld: boolean } {
  const at = boundary(built)
  built.send(pointer('down', at.x, at.y))
  built.send(pointer('move', at.x + travel / 2, at.y))
  built.send(pointer('move', at.x + travel, at.y))
  const held = drawnWidth(built.loop)
  const storedWhileHeld = isWidthStored(built.loop)
  built.send(pointer('up', at.x + travel, at.y))
  return { held, storedWhileHeld }
}

const TRAVEL = 40

describe('FR-052 (MUST / MUST NOT) -- the property panel width counts from the width drawn at the press', () => {
  it('premise: the opened panel is drawn at S-602 (a Task, FR-052), and the document carries no width', () => {
    const built = withThePanelOpen()
    expect(isWidthStored(built.loop)).toBe(false)
    expect(drawnWidth(built.loop)).toBeCloseTo(S_602, 6)
  })

  it('pulled right by d from S-602, the panel is drawn and kept at S-602 - d', () => {
    const built = withThePanelOpen()
    const { held, storedWhileHeld } = drag(built, TRAVEL)
    expect(held, 'the held picture').toBeCloseTo(S_602 - TRAVEL, 6)
    expect(storedWhileHeld, 'nothing is written while held').toBe(false)
    expect(drawnWidth(built.loop), 'the release').toBeCloseTo(S_602 - TRAVEL, 6)
    expect(isWidthStored(built.loop), 'nothing is written by the release either').toBe(false)
  })

  it('pulled left by d from S-602, the panel is drawn and kept at S-602 + d, not at d', () => {
    const built = withThePanelOpen()
    const { held } = drag(built, -TRAVEL)
    expect(held, 'the held picture').toBeCloseTo(S_602 + TRAVEL, 6)
    expect(drawnWidth(built.loop), 'the release').toBeCloseTo(S_602 + TRAVEL, 6)
  })

  it('from a settled width, a press released where it began leaves that width', () => {
    const built = withThePanelOpen()
    drag(built, -TRAVEL)
    const settled = S_602 + TRAVEL
    expect(drawnWidth(built.loop)).toBeCloseTo(settled, 6)
    drag(built, 0)
    expect(drawnWidth(built.loop)).toBeCloseTo(settled, 6)
  })

  it('from a settled width, a pull left by d counts from that width', () => {
    const built = withThePanelOpen()
    drag(built, -TRAVEL)
    drag(built, -TRAVEL)
    expect(drawnWidth(built.loop)).toBeCloseTo(S_602 + 2 * TRAVEL, 6)
  })

  it('a pull right past the whole drawn width never draws a negative width', () => {
    const built = withThePanelOpen()
    drag(built, S_602 + 100)
    expect(drawnWidth(built.loop)).toBeGreaterThanOrEqual(0)
  })

  // Spec: IMPS-1782
  it('a pull left past the Task Group Lanes never leaves the Task Group Lanes at 0 or less', () => {
    const built = withThePanelOpen()
    drag(built, -SCREEN.width)
    expect(frameOf(built.loop).regions.taskGroupArea.width).toBeGreaterThan(0)
  })
})

const WINDOW = { width: 1200, height: 800 }

const pxOf = (value: string | undefined, whole: number): number | null => {
  const written = (value ?? '').trim()
  const px = /^(-?[\d.]+)px$/.exec(written)
  if (px !== null) return Number(px[1])
  const percent = /^(-?[\d.]+)%$/.exec(written)
  if (percent !== null) return (Number(percent[1]) / 100) * whole
  if (written === '0') return 0
  return null
}

const isPlaced = (element: FakeElement): boolean =>
  ['absolute', 'fixed'].includes((styleMap(element).get('position') ?? '').trim())

function containerOf(element: FakeElement): ScreenRect {
  for (let at = element.parentNode; at !== null; at = at.parentNode) {
    if (isPlaced(at)) {
      const box = boxOf(at)
      if (box !== null) return box
    }
  }
  return { x: 0, y: 0, width: WINDOW.width, height: WINDOW.height }
}

// Why: a browser places these parts from the inline left/top/right/bottom/width/height the surface writes;
// a part written some other way takes the union of what it holds, as a plain box does.
function boxOf(element: FakeElement): ScreenRect | null {
  const style = styleMap(element)
  if (isPlaced(element)) {
    const outer = containerOf(element)
    const left = pxOf(style.get('left'), outer.width)
    const right = pxOf(style.get('right'), outer.width)
    const top = pxOf(style.get('top'), outer.height)
    const bottom = pxOf(style.get('bottom'), outer.height)
    let width = pxOf(style.get('width'), outer.width)
    let height = pxOf(style.get('height'), outer.height)
    if (width === null && left !== null && right !== null) width = outer.width - left - right
    if (height === null && top !== null && bottom !== null) height = outer.height - top - bottom
    const x = left !== null ? outer.x + left : right !== null && width !== null ? outer.x + outer.width - right - width : null
    const y = top !== null ? outer.y + top : bottom !== null && height !== null ? outer.y + outer.height - bottom - height : null
    if (x !== null && y !== null && width !== null && height !== null) return { x, y, width, height }
  }
  let union: ScreenRect | null = null
  for (const child of element.children) {
    const inside = boxOf(child)
    if (inside === null || inside.width <= 0 || inside.height <= 0) continue
    if (union === null) union = inside
    else {
      const x = Math.min(union.x, inside.x)
      const y = Math.min(union.y, inside.y)
      union = {
        x, y,
        width: Math.max(union.x + union.width, inside.x + inside.width) - x,
        height: Math.max(union.y + union.height, inside.y + inside.height) - y,
      }
    }
  }
  return union
}

const takesPointer = (element: FakeElement): boolean => {
  for (let at: FakeElement | null = element; at !== null; at = at.parentNode) {
    const style = styleMap(at)
    if ((style.get('display') ?? '').trim() === 'none' || (style.get('visibility') ?? '').trim() === 'hidden') return false
  }
  for (let at: FakeElement | null = element; at !== null; at = at.parentNode) {
    const events = (styleMap(at).get('pointer-events') ?? '').trim()
    if (events === 'none') return false
    if (events !== '') return true
  }
  return true
}

const stackingPath = (element: FakeElement): readonly number[] => {
  const path: number[] = []
  for (let at: FakeElement | null = element; at !== null; at = at.parentNode) {
    const z = (styleMap(at).get('z-index') ?? '').trim()
    if (z !== '' && z !== 'auto' && (isPlaced(at) || (styleMap(at).get('position') ?? '').trim() === 'relative')) path.unshift(Number(z))
  }
  return path
}

const comparePaths = (a: readonly number[], b: readonly number[]): number => {
  for (let index = 0; index < Math.max(a.length, b.length); index += 1) {
    const difference = (a[index] ?? 0) - (b[index] ?? 0)
    if (difference !== 0) return difference
  }
  return 0
}

function stackAt(mount: FakeElement, x: number, y: number): FakeElement[] {
  const all = selfAndDescendants(mount).slice(1)
  const hit = all
    .map((element, index) => ({ element, index, box: boxOf(element) }))
    .filter((one) => one.box !== null && x >= one.box.x && x < one.box.x + one.box.width && y >= one.box.y && y < one.box.y + one.box.height)
    .filter((one) => takesPointer(one.element))
  hit.sort((a, b) => comparePaths(stackingPath(b.element), stackingPath(a.element)) || b.index - a.index)
  return hit.map((one) => one.element)
}

const rect = (x: number, y: number, width: number, height: number): ScreenRect => ({ x, y, width, height })

const LINE_X = 900
const TASK_GROUP_AREA_TOP = 88
const TASK_GROUP_AREA_HEIGHT = 600

const control = (row: string, kind: PropertyControl['kind'], text: string, widthInFontSizes: number): PropertyControl =>
  ({
    key: { holder: 'task', uid: TASK_UID, column: row === 'PR-1' ? 'name' : 'notes' },
    kind, text, choices: null, min: null, max: null, widthInFontSizes,
  }) as PropertyControl

const LONG_NAME = 'AVeryLongTaskName '.repeat(20).trim()
const LONG_NOTES = 'NotesWordsThatRunOn '.repeat(30).trim()

const panelWith = (nameWidth: number, notesWidth: number): PropertiesPanel =>
  ({
    showing: 'selection',
    isSubjectGone: false,
    fields: [
      { row: 'PR-1', name: 'NameLabelToken', text: LONG_NAME, isEditable: true, controls: [control('PR-1', 'text', LONG_NAME, nameWidth)] },
      { row: 'PR-2', name: 'NotesLabelToken', text: LONG_NOTES, isEditable: true, controls: [control('PR-2', 'multiline', LONG_NOTES, notesWidth)] },
    ] as PropertyField[],
    commands: [{ icon: 'IC-52', label: 'ClosePanel', isEnabled: true, isPressed: false, isArmed: false }],
  }) as unknown as PropertiesPanel

const viewWith = (propertiesPanel: PropertiesPanel | null): ScreenView => ({
  language: 'en',
  frame: {
    isFullScreen: false,
    dividers: [
      { panel: 'taskGroupPanel', band: rect(200 - S_134 / 2, 40, S_134, 740), line: rect(200, 40, 1, 740) },
      { panel: 'propertiesPanel', band: rect(LINE_X - S_134 / 2, 40, S_134, 740), line: rect(LINE_X, 40, 1, 740) },
    ],
    scrollbars: [
      { axis: 'vertical', track: rect(LINE_X - 8, TASK_GROUP_AREA_TOP, 8, TASK_GROUP_AREA_HEIGHT), thumb: rect(LINE_X - 8, TASK_GROUP_AREA_TOP, 8, 200) },
      { axis: 'horizontal', track: rect(200, TASK_GROUP_AREA_TOP + TASK_GROUP_AREA_HEIGHT, LINE_X - 208, 8), thumb: rect(200, TASK_GROUP_AREA_TOP + TASK_GROUP_AREA_HEIGHT, 300, 8) },
    ],
  },
  appHeaderItems: { documentTitle: null, openedFileName: null, fileSavedAt: null, fileSavedByteLength: null, fileNeverSavedText: '', commands: [], language: 'en' },
  taskGroupPanel: { pinnedTitles: [], titles: [] },
  propertiesPanel,
  commandPalette: null,
  openModal: null,
  notices: [],
  confirmation: null,
  tooltips: [],
})

const THEME: ScreenTheme = { preference: 'light', hue: 214 }

// Why: a browser element answers parentElement, and the shared fake does not; the walk from a hit point needs it.
if (!('parentElement' in FakeElement.prototype)) {
  Object.defineProperty(FakeElement.prototype, 'parentElement', {
    get(this: FakeElement): FakeElement | null {
      return this.parentNode
    },
  })
}

function drawnSurface(view: ScreenView): Stage {
  const built = stage({ 'App Header': 37 })
  Object.assign(built.host, {
    elementFromPoint: (x: number, y: number): FakeElement | null => stackAt(built.mount, x, y)[0] ?? null,
    elementsFromPoint: (x: number, y: number): FakeElement[] => stackAt(built.mount, x, y),
  })
  built.surface = domScreenSurface(wiringOf(built, THEME))
  surfaceOf(built).showScreenView(view)
  return built
}

const OFFSETS = Array.from({ length: S_134 }, (_unused, index) => index - S_134 / 2)

describe('T-023d GR-22 (MUST NOT) -- every point of the band answers the band, whatever lies under it', () => {
  it.each(OFFSETS)('the property panel boundary %ipx from the line, at mid Task Group Lanes height', (offset) => {
    const built = drawnSurface(viewWith(panelWith(10, 10)))
    const y = TASK_GROUP_AREA_TOP + TASK_GROUP_AREA_HEIGHT / 2
    const answer = surfaceOf(built).readScreenPartAt(LINE_X + offset, y)
    expect(answer?.dividerPanel ?? null, `${answer?.part ?? 'nothing'} answered at ${LINE_X + offset}`).toBe('propertiesPanel')
  })

  it.each(OFFSETS)('the task group panel boundary %ipx from the line', (offset) => {
    const built = drawnSurface(viewWith(panelWith(10, 10)))
    const answer = surfaceOf(built).readScreenPartAt(200 + offset, TASK_GROUP_AREA_TOP + TASK_GROUP_AREA_HEIGHT / 2)
    expect(answer?.dividerPanel ?? null, `${answer?.part ?? 'nothing'} answered`).toBe('taskGroupPanel')
  })

  it('control: the fake browser does place the vertical scrollbar and the panel over the band', () => {
    const built = drawnSurface(viewWith(panelWith(10, 10)))
    const y = TASK_GROUP_AREA_TOP + TASK_GROUP_AREA_HEIGHT / 2
    const roles = (x: number): string[] =>
      stackAt(built.mount, x, y).map((one) => one.getAttribute('data-role') ?? '').filter((one) => one !== '')
    expect(roles(LINE_X - 2)).toContain('Scrollbars')
    expect(roles(LINE_X + 2)).toContain('Properties Panel')
  })
})

const CONTROL_TAGS = new Set(['INPUT', 'TEXTAREA', 'SELECT'])

function controlOf(built: Stage, fieldName: string): { control: FakeElement; row: FakeElement } {
  const panel = selfAndDescendants(built.root()).find((one) => one.getAttribute('data-role') === 'Properties Panel')
  if (panel === undefined) throw new Error('no Properties Panel is drawn')
  const label = selfAndDescendants(panel).find(
    (one) => one.textContent.includes(fieldName) && !one.children.some((child) => child.textContent.includes(fieldName)),
  )
  if (label === undefined) throw new Error(`no field shows ${fieldName}: ${whatWasDrawn(panel)}`)
  let row: FakeElement | null = label
  while (row !== null && !selfAndDescendants(row).some((one) => CONTROL_TAGS.has(one.tagName) || one.hasAttribute('contenteditable'))) {
    row = row.parentNode
  }
  if (row === null) throw new Error(`no control stands with ${fieldName}`)
  const found = selfAndDescendants(row).find((one) => CONTROL_TAGS.has(one.tagName) || one.hasAttribute('contenteditable'))
  return { control: found as FakeElement, row }
}

const minWidthOf = (element: FakeElement): string => (styleMap(element).get('min-width') ?? '').trim()

describe('FR-006 (MUST / MUST NOT) -- text and multiline fields stay inside the panel and wrap', () => {
  // Spec: IMPS-56
  it.each([
    ['PR-1', 'NameLabelToken'],
    ['PR-2', 'NotesLabelToken'],
  ])('%s: the width it needs does not widen the control', (_row, label) => {
    const narrow = controlOf(drawnSurface(viewWith(panelWith(5, 5))), label).control
    const wide = controlOf(drawnSurface(viewWith(panelWith(80, 80))), label).control
    expect(minWidthOf(wide), `${whatWasDrawn(wide)} against ${whatWasDrawn(narrow)}`).toBe(minWidthOf(narrow))
  })

  // Spec: IMPS-57
  it('PR-1 (text): the control can wrap -- it is not a one-line input', () => {
    const { control } = controlOf(drawnSurface(viewWith(panelWith(80, 80))), 'NameLabelToken')
    expect(control.tagName === 'TEXTAREA' || control.hasAttribute('contenteditable'), whatWasDrawn(control)).toBe(true)
    expect((styleMap(control).get('white-space') ?? '').trim()).not.toBe('nowrap')
  })

  // Spec: IMPS-58
  it('PR-2 (multiline): at least S-193 lines are shown, and no fixed height holds a long value to them', () => {
    const { control } = controlOf(drawnSurface(viewWith(panelWith(80, 80))), 'NotesLabelToken')
    const rows = Number(control.getAttribute('rows') ?? '0')
    const minHeight = (styleMap(control).get('min-height') ?? '').trim()
    expect(rows >= S_193 || minHeight !== '', whatWasDrawn(control)).toBe(true)
    expect(/^[\d.]+(px|em|rem)$/.test((styleMap(control).get('height') ?? '').trim()), whatWasDrawn(control)).toBe(false)
  })

  // Spec: IMPS-59
  it.each([
    ['PR-1', 'NameLabelToken', LONG_NAME],
    ['PR-2', 'NotesLabelToken', LONG_NOTES],
  ])('%s: the long value is shown as it is, with no line break added', (_row, label, text) => {
    const { control } = controlOf(drawnSurface(viewWith(panelWith(80, 80))), label)
    const shown = control.tagName === 'TEXTAREA' || control.tagName === 'INPUT' ? control.value : control.textContent
    expect(shown).toBe(text)
    expect(shown.includes('\n')).toBe(false)
  })

  it.skip('FR-006: the control right edge stays inside the panel and the control grows taller than one line -- needs layout, only a browser can measure it', () => {})
})

describe('FR-006 (MUST NOT) -- the close entrance IC-52 lies on no field', () => {
  // Spec: IMPS-60
  it('IC-52 is drawn on the panel, apart from every field control', () => {
    const built = drawnSurface(viewWith(panelWith(80, 80)))
    const close = selfAndDescendants(built.root()).filter((one) => one.getAttribute('data-icon') === 'IC-52')
    expect(close.length, 'IC-52 is drawn on the panel').toBeGreaterThan(0)
    for (const label of ['NameLabelToken', 'NotesLabelToken']) {
      const { control } = controlOf(built, label)
      for (const one of close) expect(control.contains(one) || one.contains(control), label).toBe(false)
    }
  })

  // Why: browser only: geometric overlap (FR-006); the MUST NOT forbids boxes overlapping on the screen,
  // and which DOM row holds the entrance decides nothing about that without layout.
  it.skip('browser only: geometric overlap (FR-006) -- the IC-52 box intersects no field box, also with a long name', () => {})
})
