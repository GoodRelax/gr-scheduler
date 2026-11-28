// see CR-423, CR-570, T-262, T-328, FR-031

import { readRepoFile } from '../spec-files'
import { join } from 'node:path'

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type {
  HumanInput,
  InputModifiers,
  KeyInput,
  PointerInput,
  WheelInput,
} from '../../src/adapter/input-command-translator/input-command-translator'
import type { ScreenPart, ScreenSurface, ScreenView } from '../../src/adapter/screen-renderer/screen-renderer'
import type { Document } from '../../src/entity/document-model/document/document'
import { domScreenSurface, type ScreenTheme } from '../../src/framework/dom-screen-surface/dom-screen-surface'
import { frameLoop, type FrameEnvironment, type FrameLoop } from '../../src/framework/single-html-shell/frame-loop'
import { bare, specTable, unbroken } from '../contract/spec-table'
import { selfAndDescendants, stage as fakeBrowser, wiringOf, type FakeElement } from '../fixtures/fake-browser'
import { DEFAULT_DISPLAY_SCALE, DISPLAY_SCALE_STEPS } from '../fixtures/display-scale'
import { SETTINGS_DEFAULTS } from '../../src/entity/document-model/document-settings/document-settings'
import { blankTaskStyle } from '../../src/entity/document-model/schedule/schedule'

const DAY_WIDTH_AT_ZOOM_ONE = SETTINGS_DEFAULTS['dayWidthPx'] as number

const REQUIREMENTS = unbroken(
  readRepoFile(join(process.cwd(), 'docs', 'spec', '01-04-requirements.md'), 'utf8'),
)

const FR_016_BY_T_262 = '縦軸だけを動かす入力が端で絵を変えないとき、`GRS` は表 T-262 に従うこと。'
const ZE_1_THE_LOWER_END =
  '`GRS` は、いまの `zoomY` が次の ① と ② をともに満たすとき、縦軸を縮める側の端にあるとすること。'
const ZE_2_NO_WRITE_AT_THE_END =
  '縦軸が縮める側の端にある間、縮める入力（表 T-023 の `MK-4` の縮める向き、`_assets/tbl-glossary.md` の 表 T-109 の `IC-14`、表 T-036 の `SK-16c`）を受けたとき、`GRS` は `zoomY` を書き換えないこと。'
const ZE_2_ENTERING_WRITES_THE_STEP =
  '端の外から縮める入力で端の中へ入るとき、`GRS` は `S-53` で刻んだ値（`S-76` の下限で止める）を書くこと。'
const ZE_3_NO_WRITE_AT_THE_CEILING =
  '拡げる入力（`MK-4` の拡げる向き、`IC-15`、`SK-16a`）を受けたとき、縦軸の上限（`IMPS-1469`）で止めた値がいまの `zoomY` と等しければ、`GRS` は `zoomY` を書き換えないこと。'
const ZE_4_NO_UNSAVED_EDIT = '`ZE-2` と `ZE-3` で `zoomY` を書き換えないとき、`GRS` は未保存の編集を立てないこと。'
const ZE_5_THE_MESSAGE = '`ZE-2` と `ZE-3` のとき、`GRS` は `FR-039` の 表 T-260 のメッセージを出すこと。'
const ZE_5_ITS_TEXT =
  '`GRS` は、メッセージの中身を、`zoomY` に 100 を掛けて小数点以下を四捨五入した数に `%` を付け、`ZE-2` では最小であることを示す語を、`ZE-3` では最大であることを示す語を添えたものにすること（例: `176%（最大）`）。'
const ZE_5_ONE_MESSAGE =
  '`GRS` は、`ZE-5` のメッセージと表示の倍率を示すメッセージを、1 つのメッセージとして扱うこと。'
const T_262_NOT_FOR_MK_2 = '`GRS` は、表 T-262 の規則を `MK-2`（両軸のズーム）に当てないこと。'
const UN_8_ZOOM_IS_NO_STEP = '⚠️ `ZE-4` —— 縦軸のズームは、もともと取り消しの対象外である（表 T-027 の `UN-8`）。'
const FR_031_SHRINK_TWO_WRITES = '縦軸を縮める入力が 1 回あったとき、`GRS` は、縮める側の端で倍率を書き換えないとき（`IMPS-223`）を除き、入力を 2 つの書き込みに分け、① 倍率を置く書き込み（表 T-108 の `CM-65`、表 T-027 の `UN-8` により段を積まない）の後に、② `temporarilyExpanded` のタスクグループをすべて `auto` へ戻す書き込み（表 T-108 の `CM-85`、表 T-027 の `UN-14` により段を 1 つ積む）を行うこと。'
const FR_031_AT_THE_END_ONLY_THE_TREE = '縮める側の端で倍率を書き換えないとき（`FR-016` の 表 T-262 の `ZE-2`）、`GRS` は、`IMPS-222` の ① を書かず、② だけを書くこと。'
// Spec: IMPS-778
const FR_018_ONLY_T_328 = '⭐ `GRS` は、`treeState` の値を書き換える入口と先の値を、段 0 の折りたたみ（`_assets/tbl-settings.md` の 表 T-203 の `S-418`）を含めて、`_assets/tbl-state-machines.md` の 表 T-328 に従わせること。`GRS` は、表 T-328 に無い操作で `treeState` の値を書き換えないこと。'

describe('CR-423 -- the manuscript these cases are driven by', () => {
  it.each([
    ['FR-016 (MUST) -- an end is handled by table T-262', FR_016_BY_T_262],
    ['ZE-1 (MUST) -- the lower end is (1) and (2) together', ZE_1_THE_LOWER_END],
    ['ZE-2 (MUST NOT) -- no zoomY write at the lower end', ZE_2_NO_WRITE_AT_THE_END],
    ['ZE-2 (MUST) -- entering writes the S-53 step', ZE_2_ENTERING_WRITES_THE_STEP],
    ['ZE-3 (MUST NOT) -- no zoomY write at the ceiling', ZE_3_NO_WRITE_AT_THE_CEILING],
    ['ZE-4 (MUST NOT) -- no unsaved edit', ZE_4_NO_UNSAVED_EDIT],
    ['ZE-5 (MUST) -- the message of table T-260', ZE_5_THE_MESSAGE],
    ['ZE-5 (MUST) -- rounded percentage and the end word', ZE_5_ITS_TEXT],
    ['ZE-5 (MUST) -- one message with the display scale message', ZE_5_ONE_MESSAGE],
    ['T-262 -- not applied to MK-2', T_262_NOT_FOR_MK_2],
    ['ZE-4 -- the vertical zoom is no undo step (UN-8)', UN_8_ZOOM_IS_NO_STEP],
    ['FR-031 (MUST) -- a shrink is two writes', FR_031_SHRINK_TWO_WRITES],
    ['FR-031 -- at the ZE-2 end only the tree write', FR_031_AT_THE_END_ONLY_THE_TREE],
    ['FR-018 (MUST NOT) -- only table T-328 writes a tree value', FR_018_ONLY_T_328],
  ])('still says it, word for word: %s', (_name, clause) => {
    expect(REQUIREMENTS).toContain(clause)
  })

  // Why: ZE-6 (CR-577) is the widening past the floor; this file holds the shrinking end only.
  it('table T-262 holds ZE-1 .. ZE-5 ahead of ZE-6', () => {
    expect(specTable('T-262').rows.map((row) => row.id)).toEqual(['ZE-1', 'ZE-2', 'ZE-3', 'ZE-4', 'ZE-5', 'ZE-6'])
  })
})

const rowOf = (table: string, id: string) => {
  const found = specTable(table).rows.find((one) => one.id === id)
  if (found === undefined) throw new Error(`table ${table} has no row ${id}`)
  return found
}

const numberIn = (cell: string): number => {
  const found = /-?\d+(?:\.\d+)?/.exec(bare(cell).replace(/`/g, ''))
  const value = Number(found?.[0] ?? '')
  if (!Number.isFinite(value)) throw new Error(`no number in ${JSON.stringify(cell)}`)
  return value
}

const settingIn = (table: string, id: string, column: string): number => numberIn(rowOf(table, id).by[column] ?? '')

// Spec: T-201
const S_4 = settingIn('T-201', 'S-4', '既定値')
const S_5 = settingIn('T-201', 'S-5', '既定値')
const S_6 = settingIn('T-201', 'S-6', '既定値')
const S_7 = settingIn('T-201', 'S-7', '既定値')
const S_13 = settingIn('T-201', 'S-13', '既定値')
const S_36 = settingIn('T-201', 'S-36', '既定値')
const S_38 = settingIn('T-201', 'S-38', '既定値')
const S_53 = settingIn('T-201', 'S-53', '既定値')
const S_54 = settingIn('T-201', 'S-54', '既定値')
// Spec: T-205
const S_87 = settingIn('T-205', 'S-87', '既定')
const S_88 = settingIn('T-205', 'S-88', '既定')
// Spec: T-206
const S_244 = settingIn('T-206', 'S-244', '既定')

// Spec: ZE-1, FR-094
const PLAN_FLOOR_LETS_GO_AT = S_6 / S_5 / S_4

// Spec: FR-018
const thresholdOf = (depth: number): number => S_87 * S_88 ** (depth - 2)

// Spec: FR-016
const TEXT_SIDE_CEILING = (S_36 * S_38) / (S_4 * S_13 * S_5 * S_7)

interface ScaleEcho {
  readonly end: string
  readonly text: Readonly<Record<'ja' | 'en', string>>
}

const SCALE_ECHO: readonly ScaleEcho[] = (
  JSON.parse(readRepoFile(join(process.cwd(), 'docs', 'spec', '_source', 'display-words.json'), 'utf8')) as {
    scaleEcho: ScaleEcho[]
  }
).scaleEcho

const endWord = (end: 'min' | 'max'): string => {
  const found = SCALE_ECHO.find((one) => one.end === end)
  if (found === undefined) throw new Error(`the dictionary holds no scaleEcho word for ${end}`)
  return found.text.ja
}

const MIN_WORD = endWord('min')
const MAX_WORD = endWord('max')

// Spec: ZE-5
const endMessage = (zoomY: number, word: string): string => `${Math.round(zoomY * 100)}%${word}`

// Spec: T-036
function keyOfRow(id: string): KeyInput {
  const spans = [...(rowOf('T-036', id).by['割当'] ?? '').matchAll(/`([^`]+)`/g)].map((one) => one[1]!)
  if (spans.length === 0) throw new Error(`table T-036 ${id} states no key`)
  const held = new Set(spans.slice(0, -1))
  return {
    kind: 'key',
    key: spans[spans.length - 1]!,
    modifiers: { ctrl: held.has('Ctrl'), shift: held.has('Shift'), alt: held.has('Alt'), meta: false },
  }
}

describe('CR-423 -- the premises read from the manuscript', () => {
  it('(1) lets go at (S-6 / S-5) / S-4, the 0.999875 of the paragraph after table T-262', () => {
    expect(PLAN_FLOOR_LETS_GO_AT).toBeCloseTo(0.999875, 6)
    expect(REQUIREMENTS).toContain('① は `zoomY` ≦ 16 ÷ 0.5715 ÷ 28 ＝ 0.999875… で成り立つ')
  })

  it('the depth-2 threshold is S-87 (0.32) and depth 3 is 0.48', () => {
    expect(thresholdOf(2)).toBeCloseTo(0.32, 12)
    expect(thresholdOf(3)).toBeCloseTo(0.48, 12)
  })

  it('the text side of the ceiling rounds to the example of ZE-5', () => {
    const example = /（例: `([^`]+)`）/.exec(rowOf('T-262', 'ZE-5').cells.join(' '))?.[1]
    expect(example).toBeDefined()
    expect(endMessage(TEXT_SIDE_CEILING, MAX_WORD)).toBe(example)
  })

  it('reads SK-16a, SK-16c and SK-22 as Alt + plus, Alt + minus and Ctrl + Shift + plus', () => {
    expect(keyOfRow('SK-16a')).toEqual({ kind: 'key', key: '+', modifiers: { ctrl: false, shift: false, alt: true, meta: false } })
    expect(keyOfRow('SK-16c')).toEqual({ kind: 'key', key: '-', modifiers: { ctrl: false, shift: false, alt: true, meta: false } })
    expect(keyOfRow('SK-22').modifiers).toEqual({ ctrl: true, shift: true, alt: false, meta: false })
  })
})

const TEMPLATE = JSON.parse(
  readRepoFile(join(process.cwd(), 'src', 'framework', 'single-html-shell', 'startup-template.json'), 'utf8'),
) as Record<string, any>

interface RowSpec {
  readonly id: string
  readonly parentId: string | null
  readonly treeState?: 'auto' | 'collapsed' | 'expanded' | 'temporarilyExpanded' | 'hidden'
}

const A = 'bbbbbbbb-0000-4000-8000-000000000001'
const B = 'bbbbbbbb-0000-4000-8000-000000000002'
const C = 'bbbbbbbb-0000-4000-8000-000000000003'
const Z = 'bbbbbbbb-0000-4000-8000-000000000004'

const DEEP: readonly RowSpec[] = [
  { id: A, parentId: null },
  { id: B, parentId: A },
  { id: C, parentId: B },
  { id: Z, parentId: null },
]

const FLAT: readonly RowSpec[] = [
  { id: A, parentId: null },
  { id: Z, parentId: null },
]

const OPENED_BY = (treeState: NonNullable<RowSpec['treeState']>): readonly RowSpec[] => [
  { id: A, parentId: null },
  { id: B, parentId: A, treeState },
  { id: C, parentId: B },
  { id: Z, parentId: null },
]
const EXPANDED = OPENED_BY('expanded')
const TEMPORARILY_EXPANDED = OPENED_BY('temporarilyExpanded')

// Why: the alpha tree state of G spoke about G's children; the beta show mode speaks about each group itself
// (MAPPING TaskGroup/treeState, JDG-3662/3663): expanded and temporarilyExpanded on G show each child of G.
const showModeOf = (rows: readonly RowSpec[], row: RowSpec): 'shown' | undefined => {
  const parent = rows.find((one) => one.id === row.parentId)
  return parent?.treeState === 'expanded' || parent?.treeState === 'temporarilyExpanded' ? 'shown' : undefined
}

// Spec: ZE-1, FR-094, FR-018, FR-016
// Why: the alpha zoomY is the beta verticalZoom.ratio; a beta ratio is at least 1, so an alpha zoomY below 1
// (the group level of detail) is ratio 1 with the depth left to GRS (MAPPING zoomY, JDG-3293, JDG-3697).
function documentOf(rows: readonly RowSpec[], zoomY: number): Document {
  const task = (uid: number, taskGroupId: string) => ({
    uid,
    name: `Task${uid}`,
    start: '2026-04-01T08:00:00',
    finish: '2026-04-10T17:00:00',
    milestone: false,
    percentComplete: 0,
    siblingIndex: uid - 1,
    grs: { style: blankTaskStyle(false), taskGroupId },
  })
  const { statusDate: _statusDate, ...project } = structuredClone(TEMPLATE.scheduleData.project)
  return {
    '$schema': TEMPLATE['$schema'],
    schemaVersionUtc: TEMPLATE.schemaVersionUtc,
    documentStamp: structuredClone(TEMPLATE.documentStamp),
    documentSettings: {
      ...structuredClone(TEMPLATE.documentSettings),
      displayScaleRatio: DEFAULT_DISPLAY_SCALE,
      scrollPosition: {
        type: 'fixed',
        leftEdgeDay: '2026-04-01',
        leftEdgeDayOffsetPercent: 0,
        topEdgeTaskGroupId: A,
        topEdgeTaskGroupOffsetPercent: 0,
      },
      dayWidthPx: DAY_WIDTH_AT_ZOOM_ONE,
      verticalZoom: { ratio: Math.max(zoomY, 1) },
    },
    scheduleData: {
      scheduleDataTimeZone: structuredClone(TEMPLATE.scheduleData.scheduleDataTimeZone),
      highestIssuedUid: 100,
      project,
      calendars: structuredClone(TEMPLATE.scheduleData.calendars),
      tasks: rows.map((one, index) => task(index + 1, one.id)),
      taskGroups: rows.map((one, index) => {
        const showMode = one.treeState === 'hidden' ? 'hidden' : showModeOf(rows, one)
        return {
          id: one.id,
          name: `Row${index + 1}`,
          ...(one.parentId === null ? {} : { parentTaskGroupId: one.parentId }),
          siblingIndex: rows.filter((other, at) => at < index && other.parentId === one.parentId).length,
          style: { color: { type: 'theme' } },
          ...(showMode === undefined ? {} : { showMode }),
        }
      }),
    },
  } as unknown as Document
}

const SCREEN: FrameEnvironment = { width: 1400, height: 800, appHeaderHeight: 56, scrollbarThickness: 8 }
const THEME: ScreenTheme = { preference: 'light', hue: 214 }

const realRaf = (globalThis as Record<string, unknown>)['requestAnimationFrame']

beforeEach(() => {
  vi.useFakeTimers({
    toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Date', 'performance'],
    now: Date.UTC(2026, 8, 18, 3, 0, 0),
  })
})

afterEach(() => {
  vi.useRealTimers()
  if (realRaf === undefined) delete (globalThis as Record<string, unknown>)['requestAnimationFrame']
  else (globalThis as Record<string, unknown>)['requestAnimationFrame'] = realRaf
})

const MODS = (part: Partial<InputModifiers> = {}): InputModifiers => ({
  ctrl: false,
  shift: false,
  alt: false,
  meta: false,
  ...part,
})

const SK_16A = keyOfRow('SK-16a')
const SK_16C = keyOfRow('SK-16c')
const SK_22 = keyOfRow('SK-22')
const SK_6 = keyOfRow('SK-6')
const ESC = keyOfRow('SK-8')

const pointer = (phase: 'down' | 'up'): PointerInput => ({
  kind: 'pointer',
  phase,
  button: 'left',
  x: 500,
  y: 20,
  modifiers: MODS(),
  clickCount: 1,
})

const isShown = (one: FakeElement): boolean =>
  one.getAttribute('hidden') === null &&
  !/display\s*:\s*none/.test(one.getAttribute('style') ?? '') &&
  one.textContent.trim() !== ''

interface Bench {
  readonly loop: FrameLoop
  send(input: HumanInput): void
  pressEntrance(icon: string): void
  wheel(part: Partial<InputModifiers>, notches: number): void
  wait(ms: number): void
  messages(): readonly string[]
  notices(): number
  zoomX(): number
  zoomY(): number
  drawnTaskGroups(): readonly string[]
}

function bench(document: Document): Bench {
  const waiting: ((time: number) => void)[] = []
  ;(globalThis as Record<string, unknown>)['requestAnimationFrame'] = (callback: (time: number) => void): number =>
    waiting.push(callback)
  const drain = (): void => {
    for (let turn = 0; turn < 8 && waiting.length > 0; turn += 1) {
      for (const callback of waiting.splice(0, waiting.length)) callback(performance.now())
    }
  }
  const browser = fakeBrowser({ 'App Header': 37 })
  const real = domScreenSurface({ ...wiringOf(browser, THEME), readClockMs: () => Date.now() })
  const views: ScreenView[] = []
  let part: ScreenPart | null = null
  const surface: ScreenSurface = {
    showScreenView: (view) => {
      views.push(view)
      real.showScreenView(view)
    },
    readFieldCommit: () => real.readFieldCommit(),
    readScreenPartAt: () => part,
  }
  const loop = frameLoop({ showSvg: () => undefined } as never, document, SCREEN, { surface, language: 'ja' })
  drain()
  const send = (input: HumanInput): void => {
    loop.receiveInput(input)
    drain()
  }
  return {
    loop,
    send,
    pressEntrance: (icon) => {
      part = { part: 'App Header', entry: icon, format: null, taskGroupId: null, resourceUid: null, dividerPanel: null, noticeDismissKey: null } as ScreenPart
      loop.receiveInput(pointer('down'))
      loop.receiveInput(pointer('up'))
      part = null
      drain()
    },
    wheel: (modifiers, notches) => {
      const area = loop.current()?.regions.taskGroupArea
      if (area === undefined) throw new Error('the loop has drawn no frame')
      const input: WheelInput = {
        kind: 'wheel',
        x: area.x + area.width / 2,
        y: area.y + area.height / 2,
        modifiers: MODS(modifiers),
        notches,
        scrollPx: { x: 0, y: notches * 100 },
      }
      send(input)
    },
    wait: (ms) => {
      vi.advanceTimersByTime(ms)
      drain()
    },
    messages: () =>
      selfAndDescendants(browser.mount)
        .filter((one) => one.getAttribute('data-scale-message') !== null && isShown(one))
        .map((one) => one.textContent.trim()),
    notices: () => views[views.length - 1]?.notices.length ?? 0,
    // Why: the alpha zoomX is the beta dayWidthPx over the S-75 day of zoomX 1 (JDG-3292).
    zoomX: () => (loop.document().documentSettings?.dayWidthPx ?? DAY_WIDTH_AT_ZOOM_ONE) / DAY_WIDTH_AT_ZOOM_ONE,
    zoomY: () => loop.document().documentSettings?.verticalZoom?.ratio as number,
    drawnTaskGroups: () => (loop.current()?.layout.taskGroups ?? []).map((one) => one.taskGroupId),
  }
}

// Why: MK-4's notch sign is not in the manuscript; a control case below proves +1 lowers zoomY off the end.
const OUT = 1
const IN = -1

type VerticalZoomInput = readonly [string, (built: Bench) => void]

const ZOOM_OUT_INPUTS: readonly VerticalZoomInput[] = [
  ['MK-4 (Alt + wheel, lowering)', (built) => built.wheel({ alt: true }, OUT)],
  ['SK-16c', (built) => built.send(SK_16C)],
  ['IC-14', (built) => built.pressEntrance('IC-14')],
]

const ZOOM_IN_INPUTS: readonly VerticalZoomInput[] = [
  ['MK-4 (Alt + wheel, raising)', (built) => built.wheel({ alt: true }, IN)],
  ['SK-16a', (built) => built.send(SK_16A)],
  ['IC-15', (built) => built.pressEntrance('IC-15')],
]

const AT_THE_LOWER_END = 0.3

describe('ZE-1 -- the scenes stand where the manuscript puts the ends', () => {
  it('a depth-2 task group document at zoomY 0.3 draws what it draws at S-54, and its plan height stands on the floor', () => {
    expect(AT_THE_LOWER_END * S_4, 'ZE-1 (1)').toBeLessThanOrEqual(S_6 / S_5)
    const here = bench(documentOf(DEEP, AT_THE_LOWER_END))
    const lowest = bench(documentOf(DEEP, S_54))
    expect(here.drawnTaskGroups(), 'ZE-1 (2)').toEqual(lowest.drawnTaskGroups())
    expect(here.drawnTaskGroups(), 'premise: FR-018 drops the depth-2 task group').not.toContain(B)
  })

  it('the same document at 0.33 still draws its depth-2 task group, so it is not at the end', () => {
    const built = bench(documentOf(DEEP, 0.33))
    expect(built.drawnTaskGroups()).toContain(B)
  })

  it('control: off the end, each zoom-out input writes zoomY / S-53', () => {
    for (const [name, press] of ZOOM_OUT_INPUTS) {
      const built = bench(documentOf(DEEP, 0.5))
      press(built)
      expect(built.zoomY(), `${name} lowers zoomY by one S-53 step`).toBeCloseTo(0.5 / S_53, 12)
    }
  })
})

describe('ZE-2 / ZE-4 -- at the lower end a zoom-out input writes nothing', () => {
  it.each(ZOOM_OUT_INPUTS)(
    '端にあるときに縮める入力（表 T-023 の `MK-4` の縮める向き、`_assets/tbl-glossary.md` の 表 T-109 の `IC-14`、表 T-036 の `SK-16c`）を受けたら、`zoomY` を書き換えてはならない（MUST NOT） -- %s at zoomY 0.3 with a depth-2 task group',
    (_name, press) => {
      const built = bench(documentOf(DEEP, AT_THE_LOWER_END))
      expect(built.loop.hasUnsavedEdits(), 'premise: a document just opened has no unsaved edit').toBe(false)
      press(built)
      expect(built.zoomY(), `${FR_016_BY_T_262} -- ${ZE_2_NO_WRITE_AT_THE_END}`).toBe(AT_THE_LOWER_END)
      expect(built.loop.hasUnsavedEdits(), ZE_4_NO_UNSAVED_EDIT).toBe(false)
    },
  )

  it.each(ZOOM_OUT_INPUTS)(
    '`ZE-2` と `ZE-3` で書き換えないときは、未保存の編集を立ててはならない（MUST NOT） -- %s pressed five times, then undo takes nothing back',
    (_name, press) => {
      const built = bench(documentOf(DEEP, AT_THE_LOWER_END))
      const before = JSON.stringify(built.loop.document().documentSettings)
      for (let turn = 0; turn < 5; turn += 1) press(built)
      expect(built.loop.hasUnsavedEdits(), ZE_4_NO_UNSAVED_EDIT).toBe(false)
      built.send(SK_6)
      expect(JSON.stringify(built.loop.document().documentSettings), UN_8_ZOOM_IS_NO_STEP).toBe(before)
      expect(built.loop.hasUnsavedEdits(), ZE_4_NO_UNSAVED_EDIT).toBe(false)
    },
  )

  it.each(ZOOM_OUT_INPUTS)(
    '⭐ 端の外から縮める入力で端の中へ入るときは、`S-53` で刻んだ値（`S-76` の下限で止める）を書くこと（MUST） -- %s from 0.33 writes 0.33 / S-53, not the 0.32 edge, and the next input writes nothing',
    (_name, press) => {
      const built = bench(documentOf(DEEP, 0.33))
      press(built)
      const entered = 0.33 / S_53
      expect(built.zoomY(), ZE_2_ENTERING_WRITES_THE_STEP).toBeCloseTo(entered, 12)
      expect(built.zoomY(), 'ZE-2: the value is not moved onto the S-87 threshold').not.toBeCloseTo(thresholdOf(2), 6)
      expect(built.drawnTaskGroups(), 'FR-018: the depth-2 task group is no longer drawn').not.toContain(B)
      const written = built.zoomY()
      press(built)
      expect(built.zoomY(), ZE_2_NO_WRITE_AT_THE_END).toBe(written)
    },
  )
})

describe('ZE-1 -- a document with no depth-2 task group the threshold drops', () => {
  it('⭐ いまの `zoomY` が次の ① と ② をともに満たすとき、縦軸は縮める側の端にあるとすること（MUST） -- depth-1 task groups only, zoomY 0.9: SK-16c writes nothing', () => {
    expect(0.9, 'premise: (1) holds at 0.9').toBeLessThanOrEqual(PLAN_FLOOR_LETS_GO_AT)
    const built = bench(documentOf(FLAT, 0.9))
    built.send(SK_16C)
    expect(built.zoomY(), ZE_1_THE_LOWER_END).toBe(0.9)
    expect(built.loop.hasUnsavedEdits(), ZE_4_NO_UNSAVED_EDIT).toBe(false)
  })

  it('from 1.2 it lowers by S-53 until the first step under the plan floor, and stops there', () => {
    let expected = 1.2
    const steps: number[] = []
    while (expected > PLAN_FLOOR_LETS_GO_AT) {
      expected /= S_53
      steps.push(expected)
    }
    expect(steps.length, 'premise: 1.2 is off the end').toBeGreaterThan(0)
    const built = bench(documentOf(FLAT, 1.2))
    for (const step of steps) {
      built.send(SK_16C)
      expect(built.zoomY(), ZE_2_ENTERING_WRITES_THE_STEP).toBeCloseTo(step, 12)
    }
    built.send(SK_16C)
    expect(built.zoomY(), ZE_1_THE_LOWER_END).toBeCloseTo(expected, 12)
  })

  it('a depth-2 task group expanded by hand (table T-328) at zoomY 0.5: a zoom-out writes nothing', () => {
    const kept = bench(documentOf(EXPANDED, 0.5))
    const lowest = bench(documentOf(EXPANDED, S_54))
    expect(kept.drawnTaskGroups(), 'premise: ZE-1 (2), TD-6 / TD-7 draw the same task groups at S-54').toEqual(lowest.drawnTaskGroups())
    kept.send(SK_16C)
    expect(kept.zoomY(), ZE_1_THE_LOWER_END).toBe(0.5)
    expect(kept.loop.hasUnsavedEdits(), ZE_4_NO_UNSAVED_EDIT).toBe(false)
    expect(treeStateOf(kept, B), 'T-328: a shrink leaves expanded alone').toBe('expanded')
  })

  it(`${FR_031_AT_THE_END_ONLY_THE_TREE} -- a temporarilyExpanded task group at the end: the zoom stays, the task group returns to auto, and one undo gives it back`, () => {
    const opened = bench(documentOf(TEMPORARILY_EXPANDED, 0.5))
    const lowest = bench(documentOf(TEMPORARILY_EXPANDED, S_54))
    expect(opened.drawnTaskGroups(), 'premise: ZE-1 (2) holds with the value as it stands').toEqual(lowest.drawnTaskGroups())
    opened.send(SK_16C)
    expect(opened.zoomY(), ZE_2_NO_WRITE_AT_THE_END).toBe(0.5)
    expect(treeStateOf(opened, B), FR_031_SHRINK_TWO_WRITES).toBe('auto')
    expect(opened.loop.hasUnsavedEdits(), 'ZE-4: the tree write is outside ZE-4 and is an unsaved edit').toBe(true)
    opened.send(SK_6)
    expect(treeStateOf(opened, B), 'UN-14: the tree write is one step').toBe('temporarilyExpanded')
    expect(opened.zoomY()).toBe(0.5)
  })

  it(`${FR_031_SHRINK_TWO_WRITES} -- off the end, the zoom is written, the task group returns to auto, and one undo gives back the task group only`, () => {
    const opened = bench(documentOf(TEMPORARILY_EXPANDED, 1.2))
    opened.send(SK_16C)
    const shrunk = opened.zoomY()
    expect(shrunk).toBeCloseTo(1.2 / S_53, 12)
    expect(treeStateOf(opened, B)).toBe('auto')
    opened.send(SK_6)
    expect(treeStateOf(opened, B), 'UN-14').toBe('temporarilyExpanded')
    expect(opened.zoomY(), UN_8_ZOOM_IS_NO_STEP).toBe(shrunk)
  })

  it('with no temporarilyExpanded task group, a shrink writes no tree value and an enlarge never does', () => {
    const plain = bench(documentOf(EXPANDED, 1.2))
    const before = JSON.stringify(plain.loop.document().scheduleData.taskGroups)
    plain.send(SK_16C)
    plain.send(SK_16A)
    expect(JSON.stringify(plain.loop.document().scheduleData.taskGroups), FR_018_ONLY_T_328).toBe(before)
    const opened = bench(documentOf(TEMPORARILY_EXPANDED, 0.8))
    opened.send(SK_16A)
    expect(treeStateOf(opened, B), FR_018_ONLY_T_328).toBe('temporarilyExpanded')
  })

  it('control: the same task groups without the mark at 0.5 are off the end, and SK-16c writes', () => {
    const plain = bench(documentOf(DEEP, 0.5))
    plain.send(SK_16C)
    expect(plain.zoomY()).toBeCloseTo(0.5 / S_53, 12)
  })
})

function treeStateOf(built: Bench, id: string): unknown {
  return (built.loop.document().scheduleData.taskGroups ?? []).find((one) => one.id === id)?.showMode
}

// Spec: FR-016, ZE-3
function ceilingReachedBySk16a(): number {
  const built = bench(documentOf(FLAT, 1.5))
  let last = built.zoomY()
  for (let press = 0; press < 30; press += 1) {
    built.send(SK_16A)
    const now = built.zoomY()
    if (now === last) return now
    last = now
  }
  throw new Error('SK-16a had not stopped after 30 presses')
}

describe('ZE-3 / ZE-4 -- at the ceiling a zoom-in input writes nothing', () => {
  it('premise: the raise stops at the text side of the FR-016 ceiling in this window', () => {
    expect(ceilingReachedBySk16a()).toBeCloseTo(TEXT_SIDE_CEILING, 6)
  })

  it.each(ZOOM_IN_INPUTS)(
    '拡げる入力（`MK-4` の拡げる向き、`IC-15`、`SK-16a`）で、本要求の上限で止めた値がいまの `zoomY` と等しいときは、`zoomY` を書き換えてはならない（MUST NOT） -- %s',
    (_name, press) => {
      const ceiling = ceilingReachedBySk16a()
      const built = bench(documentOf(FLAT, ceiling))
      press(built)
      expect(built.zoomY(), ZE_3_NO_WRITE_AT_THE_CEILING).toBe(ceiling)
      expect(built.loop.hasUnsavedEdits(), ZE_4_NO_UNSAVED_EDIT).toBe(false)
    },
  )
})

describe('ZE-5 -- the end message', () => {
  it.each(ZOOM_OUT_INPUTS)(
    '`ZE-2` と `ZE-3` のときは、`FR-039` の 表 T-260 のメッセージを出すこと（MUST） -- %s at 0.3 shows one message with the minimum word',
    (_name, press) => {
      const built = bench(documentOf(DEEP, AT_THE_LOWER_END))
      expect(built.messages(), 'premise: no message before a press').toEqual([])
      press(built)
      expect(built.messages(), `${ZE_5_THE_MESSAGE} -- ${ZE_5_ITS_TEXT}`).toEqual([endMessage(AT_THE_LOWER_END, MIN_WORD)])
    },
  )

  it('中身は、`zoomY` に 100 を掛けて小数点以下を四捨五入した数に `%` を付け、`ZE-2` では最小であることを示す語を、`ZE-3` では最大であることを示す語を添えたものとすること（MUST） -- 30% and 176% with the dictionary words', () => {
    const low = bench(documentOf(DEEP, AT_THE_LOWER_END))
    low.send(SK_16C)
    expect(low.messages(), ZE_5_ITS_TEXT).toEqual([`30%${MIN_WORD}`])
    const ceiling = ceilingReachedBySk16a()
    const high = bench(documentOf(FLAT, ceiling))
    high.send(SK_16A)
    expect(high.messages(), ZE_5_ITS_TEXT).toEqual([endMessage(ceiling, MAX_WORD)])
    expect(high.messages(), `${ZE_5_ITS_TEXT} -- the text side ${TEXT_SIDE_CEILING}`).toEqual([`176%${MAX_WORD}`])
  })

  it.each(ZOOM_IN_INPUTS)('%s at the ceiling shows one message with the maximum word', (_name, press) => {
    const ceiling = ceilingReachedBySk16a()
    const built = bench(documentOf(FLAT, ceiling))
    press(built)
    expect(built.messages(), `${ZE_5_THE_MESSAGE} -- ${ZE_5_ITS_TEXT}`).toEqual([endMessage(ceiling, MAX_WORD)])
  })

  it('shows no end message where the vertical axis is off the end and the press wrote zoomY', () => {
    const built = bench(documentOf(DEEP, 0.5))
    built.send(SK_16C)
    expect(built.messages().filter((one) => one.includes(MIN_WORD) || one.includes(MAX_WORD))).toEqual([])
  })
})

const nextStep = (scale: number): number => DISPLAY_SCALE_STEPS[DISPLAY_SCALE_STEPS.indexOf(scale) + 1]!
// Why: the S-234 steps are ratios now (RN-025); the display scale message names the step as a percent.
const percentOf = (ratio: number): number => Math.round(ratio * 100)

describe('ZE-5 / SE-3 / SE-4 -- one message shared with the display scale message', () => {
  it('⭐ 消えるとき・続けて押したとき・通知との違いは同表の `SE-3`〜`SE-5` のとおりとし、表示の倍率を示すメッセージと同じ 1 つのメッセージとして扱うこと（MUST） -- a display scale press while the end message stands rewrites the one message', () => {
    const built = bench(documentOf(DEEP, AT_THE_LOWER_END))
    built.send(SK_16C)
    expect(built.messages(), 'premise: the end message stands').toEqual([endMessage(AT_THE_LOWER_END, MIN_WORD)])
    built.send(SK_22)
    expect(built.messages(), ZE_5_ONE_MESSAGE).toEqual([`${percentOf(nextStep(DEFAULT_DISPLAY_SCALE))}%`])
  })

  it('an end press while the display scale message stands rewrites it to the end message', () => {
    const built = bench(documentOf(DEEP, AT_THE_LOWER_END))
    built.send(SK_22)
    expect(built.messages(), 'premise: the display scale message stands').toEqual([`${percentOf(nextStep(DEFAULT_DISPLAY_SCALE))}%`])
    built.send(SK_16C)
    expect(built.messages(), ZE_5_ONE_MESSAGE).toEqual([endMessage(AT_THE_LOWER_END, MIN_WORD)])
  })

  it('SE-3: the end message goes by itself after S-244', () => {
    const built = bench(documentOf(DEEP, AT_THE_LOWER_END))
    built.send(SK_16C)
    built.wait(S_244 - 1)
    expect(built.messages(), ZE_5_ONE_MESSAGE).toHaveLength(1)
    built.wait(1)
    expect(built.messages(), ZE_5_ONE_MESSAGE).toEqual([])
  })

  it('SE-4: presses at the end keep one message and count S-244 from the last press', () => {
    const built = bench(documentOf(DEEP, AT_THE_LOWER_END))
    const half = Math.floor(S_244 / 2)
    built.send(SK_16C)
    built.wait(half)
    built.send(SK_16C)
    built.wait(half)
    built.send(SK_16C)
    expect(built.messages(), ZE_5_ONE_MESSAGE).toEqual([endMessage(AT_THE_LOWER_END, MIN_WORD)])
    built.wait(S_244 - 1)
    expect(built.messages(), ZE_5_ONE_MESSAGE).toHaveLength(1)
    built.wait(1)
    expect(built.messages(), ZE_5_ONE_MESSAGE).toEqual([])
  })
})

describe('ZE-5 / SE-5 -- the end message is not a notice', () => {
  it('adds nothing to the notices the screen view carries', () => {
    const built = bench(documentOf(DEEP, AT_THE_LOWER_END))
    const before = built.notices()
    built.send(SK_16C)
    expect(built.messages(), 'premise: the message stands').toHaveLength(1)
    expect(built.notices(), ZE_5_ONE_MESSAGE).toBe(before)
  })

  it('is not taken away by Esc', () => {
    const built = bench(documentOf(DEEP, AT_THE_LOWER_END))
    built.send(SK_16C)
    built.send(ESC)
    expect(built.messages(), ZE_5_ONE_MESSAGE).toEqual([endMessage(AT_THE_LOWER_END, MIN_WORD)])
  })

  it('lets Esc dismiss a standing notice and leaves the end message', () => {
    const built = bench(documentOf(DEEP, AT_THE_LOWER_END))
    built.loop.raiseStartupNotice('RS-25')
    built.wait(0)
    expect(built.notices(), 'premise: one notice stands').toBe(1)
    built.send(SK_16C)
    built.send(ESC)
    expect(built.notices(), 'Esc takes the notice (SK-19 / IN-4)').toBe(0)
    expect(built.messages(), ZE_5_ONE_MESSAGE).toEqual([endMessage(AT_THE_LOWER_END, MIN_WORD)])
  })
})

describe('T-262 is not applied to MK-2', () => {
  it('⚠️ 本表は `MK-2`（両軸のズーム）に当てない -- Ctrl + wheel at the vertical-axis lower end still writes zoomX, by the same factor as zoomY, and shows no message', () => {
    const built = bench(documentOf(DEEP, AT_THE_LOWER_END))
    built.wheel({ ctrl: true }, OUT)
    expect(built.zoomX(), T_262_NOT_FOR_MK_2).not.toBe(1)
    expect(built.zoomY() / AT_THE_LOWER_END, 'MK-2: both axes by the same factor').toBeCloseTo(built.zoomX(), 10)
    expect(built.messages(), T_262_NOT_FOR_MK_2).toEqual([])
  })
})

describe('CR-423 section 9 -- returned questions', () => {
  it.skip('the zoomY a fit-all writes when it picks depth 1 -- PND-204 was ruled by JDG-300, but no clause of the manuscript states the value yet (CR-423 question 1)', () => {})
  // Why: the raise seam (noticeRaised) is held by tests/unit/dfc-3446-fr-029-an-end-zoom-entrance-raises-no-reason.test.ts; this case holds what the screen shows.
  it('T-260 SE-5 (MUST NOT) -- an IC-14 / IC-15 pressed at an end stands the end message and no FR-029 reason notice beside it (JDG-300 Q9, CR-423 question 2)', () => {
    const SE_5_NO_REASON =
      '⭐ 端の段で押して倍率が変わらなかった入口（`SE-1` の後段と、縦軸のズームの 表 T-262 の `ZE-2` / `ZE-3`）には、`FR-029` の行えない理由の通知を出してはならない（MUST NOT）'
    expect(REQUIREMENTS).toContain(SE_5_NO_REASON)
    const low = bench(documentOf(DEEP, AT_THE_LOWER_END))
    const lowBefore = low.notices()
    low.pressEntrance('IC-14')
    expect(low.messages(), ZE_5_THE_MESSAGE).toEqual([endMessage(AT_THE_LOWER_END, MIN_WORD)])
    expect(low.notices(), SE_5_NO_REASON).toBe(lowBefore)
    const ceiling = ceilingReachedBySk16a()
    const high = bench(documentOf(FLAT, ceiling))
    const highBefore = high.notices()
    high.pressEntrance('IC-15')
    expect(high.messages(), ZE_5_THE_MESSAGE).toEqual([endMessage(ceiling, MAX_WORD)])
    expect(high.notices(), SE_5_NO_REASON).toBe(highBefore)
  })
  it.skip('a zoom-in from above the vertical-axis ceiling -- open: DFC-641 item 1 (CR-423 question 3)', () => {})
  it.skip('whether a vertical-axis press that did change zoomY shows a message -- open: CR-423 question 4', () => {})
})
