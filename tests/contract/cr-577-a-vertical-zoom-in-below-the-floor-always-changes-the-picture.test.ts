// CR-577 spec-only cases: a vertical-axis zoom-in below the FR-094 floor always changes the picture (T-262 ZE-6).

import { readRepoFile } from '../spec-files'
import { join } from 'node:path'

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { documentFromJson } from '../../src/adapter/document-codec/document-codec'
import { documentFromMspdi } from '../../src/adapter/document-codec/mspdi-codec'
import type {
  HumanInput,
  InputModifiers,
  KeyInput,
  PointerInput,
  WheelInput,
} from '../../src/adapter/input-command-translator/input-command-translator'
import type { ScreenPart, ScreenSurface } from '../../src/adapter/screen-renderer/screen-renderer'
import type { Document } from '../../src/entity/document-model/document/document'
import { blankTaskStyle } from '../../src/entity/document-model/schedule/schedule'
import { domScreenSurface, type ScreenTheme } from '../../src/framework/dom-screen-surface/dom-screen-surface'
import { frameLoop, type FrameEnvironment, type FrameLoop } from '../../src/framework/single-html-shell/frame-loop'
import { DEFAULT_DISPLAY_SCALE } from '../fixtures/display-scale'
import { selfAndDescendants, stage as fakeBrowser, wiringOf, type FakeElement } from '../fixtures/fake-browser'
import { specTable, unbroken } from './spec-table'

const REQUIREMENTS = unbroken(readRepoFile(join(process.cwd(), 'docs', 'spec', '01-04-requirements.md'), 'utf8'))

const ZE_6_RULE =
  'いまの `zoomY` で `ZE-1` の ① が成り立つ間、拡げる入力（表 T-023 の `MK-4` の拡げる向き、`_assets/tbl-glossary.md` の 表 T-109 の `IC-15`、表 T-036 の `SK-16a`）を受けたとき、`GRS` は、次の ① と ② のうち小さいほうを目標とし、`S-53` で刻んだ値と目標のうち大きいほうを書くこと。'
const ZE_6_ONE =
  '① いまの `zoomY` より大きい、`FR-018` のしきい値（`_assets/tbl-settings.md` の 表 T-205 の `S-87` × `S-88`^(深さ − 2)）のうち、`FR-018` が描くタスクグループがいまと変わる最小のもの —— 描くタスクグループが変わらないしきい値は数えない。'
const ZE_6_TWO = '② `ZE-1` の ① が成り立たなくなる境目の倍率（表 T-201 の `S-6` ÷ `S-5` ÷ `S-4`）に `S-53` を掛けた値。'
const ZE_6_CLAMP = '`GRS` は、`ZE-6` で書く値を縦軸の上限（`IMPS-1469`）で止めること。'
const ZE_6_EQUAL = '止めた値がいまの `zoomY` と等しいとき、`GRS` は `ZE-3` に従うこと。'
const ZE_6_NOT_MK_2 = '`GRS` は、表 T-262 の規則を `MK-2`（両軸のズーム）に当てないこと。'
const ZE_1_ONE =
  '① 形状の比を掛ける前の予定の縦幅が `FR-094` の床で止まっている —— `_assets/tbl-settings.md` の 表 T-201 の `S-4` × `zoomY` が、表 T-201 の `S-4` の下限（`S-6` ÷ `S-5`）以下である。'
const ZE_3_NO_WRITE =
  '拡げる入力（`MK-4` の拡げる向き、`IC-15`、`SK-16a`）を受けたとき、縦軸の上限（`IMPS-1469`）で止めた値がいまの `zoomY` と等しければ、`GRS` は `zoomY` を書き換えないこと。'
const ZE_4_NO_UNSAVED = '`ZE-2` と `ZE-3` で `zoomY` を書き換えないとき、`GRS` は未保存の編集を立てないこと。'
const ZE_5_MESSAGE = '`ZE-2` と `ZE-3` のとき、`GRS` は `FR-039` の 表 T-260 のメッセージを出すこと。'
const ZE_5_TEXT =
  '`GRS` は、メッセージの中身を、`zoomY` に 100 を掛けて小数点以下を四捨五入した数に `%` を付け、`ZE-2` では最小であることを示す語を、`ZE-3` では最大であることを示す語を添えたものにすること（例: `176%（最大）`）。'
const ZE_2_NO_WRITE =
  '縦軸が縮める側の端にある間、縮める入力（表 T-023 の `MK-4` の縮める向き、`_assets/tbl-glossary.md` の 表 T-109 の `IC-14`、表 T-036 の `SK-16c`）を受けたとき、`GRS` は `zoomY` を書き換えないこと。'
const FR_016_ZE_6 = '`IMPS-1459` —— 縦軸の床より下で拡げるときに書く値は、表 T-262 の `ZE-6` が決める。'
const FR_016_ONE_NOTCH = '`GRS` は、1 ノッチで動く倍率を表 T-201 の `S-53` に従わせること（縦軸の床より下で拡げるときは表 T-262 の `ZE-6` に従う）。'
const FR_016_CEILING_START_FREE = '`GRS` は、縦軸の上限を、拡大を始めた倍率によらず同じ倍率にすること。'
const FR_018_REPEAT =
  '入口を押し続けたとき、`GRS` は、`_assets/tbl-settings.md` の 表 T-206 の `S-172` が定める待ち時間ののち、表 T-206 の `S-173` が定める間隔で倍率を刻み続けること。'
const FR_018_ZE_6_HELD = '⚠️ 表 T-262 の `ZE-6` は 1 回押しにも押し続けにも同じく当たる'
const T_262_NOT_MK_2 = '`GRS` は、表 T-262 の規則を `MK-2`（両軸のズーム）に当てないこと。'

describe('CR-577 -- the manuscript these cases are driven by', () => {
  it.each([
    ['ZE-6 (MUST) -- the rule', ZE_6_RULE],
    ['ZE-6 -- target (1)', ZE_6_ONE],
    ['ZE-6 -- target (2)', ZE_6_TWO],
    ['ZE-6 (MUST) -- clamped to the ceiling', ZE_6_CLAMP],
    ['ZE-6 -- an unchanged clamp falls to ZE-3', ZE_6_EQUAL],
    ['ZE-6 (MUST NOT) -- not MK-2', ZE_6_NOT_MK_2],
    ['ZE-1 (1)', ZE_1_ONE],
    ['ZE-3 (MUST NOT)', ZE_3_NO_WRITE],
    ['ZE-4 (MUST NOT)', ZE_4_NO_UNSAVED],
    ['ZE-5 (MUST)', ZE_5_MESSAGE],
    ['ZE-5 (MUST) -- text', ZE_5_TEXT],
    ['ZE-2 (MUST NOT)', ZE_2_NO_WRITE],
    ['FR-016 -- ZE-6 decides below the floor', FR_016_ZE_6],
    ['FR-016 -- one notch is S-53', FR_016_ONE_NOTCH],
    ['FR-016 (MUST) -- the ceiling does not depend on the start', FR_016_CEILING_START_FREE],
    ['FR-018 (MUST) -- the hold repeats', FR_018_REPEAT],
    ['FR-018 -- ZE-6 applies to a hold too', FR_018_ZE_6_HELD],
    ['T-262 note -- not MK-2', T_262_NOT_MK_2],
  ])('still says it, word for word: %s', (_name, clause) => {
    expect(REQUIREMENTS).toContain(clause)
  })

  it('table T-262 holds ZE-6', () => {
    expect(specTable('T-262').rows.map((row) => row.id)).toContain('ZE-6')
  })
})

interface SettingRow {
  readonly id: string
  readonly default?: { readonly num?: string }
  readonly value?: { readonly num?: string }
}

const SETTING_ROWS: readonly SettingRow[] = (
  JSON.parse(readRepoFile(join(process.cwd(), 'docs', 'spec', '_source', 'settings.json'), 'utf8')) as {
    blocks: { rows?: SettingRow[] }[]
  }
).blocks.flatMap((block) => block.rows ?? [])

function setting(id: string): number {
  const row = SETTING_ROWS.find((one) => one.id === id)
  const value = Number(row?.default?.num ?? row?.value?.num ?? Number.NaN)
  if (!Number.isFinite(value)) throw new Error(`settings.json holds no number for ${id}`)
  return value
}

const S_4 = setting('S-4')
const S_5 = setting('S-5')
const S_6 = setting('S-6')
const S_53 = setting('S-53')
const S_125 = setting('S-125')
const S_172 = setting('S-172')
const S_173 = setting('S-173')

// Spec: ZE-1, FR-094
const isOnTheFloor = (zoomY: number): boolean => S_4 * zoomY <= S_6 / S_5
// Why: CR-851 :130 (CR-853 section 0.3 item 2): verticalZoom.ratio runs from 1, so an alpha zoomY below 1 is
// the depth its S-87 / S-88 thresholds drew (0.32 -> 2, 0.48 -> 3, 0.72 -> 4), held at ratio 1.
const RATIO_FLOOR = 1

interface RowSpec {
  readonly id: string
  readonly parentId: string | null
  readonly treeState?: 'auto' | 'collapsed' | 'expanded' | 'temporarilyExpanded' | 'hidden'
}

const OPEN_STATES = new Set(['expanded', 'temporarilyExpanded'])

// Spec: FR-018, T-329
function drawnTaskGroupsAt(rows: readonly RowSpec[], drawDepth: number): readonly string[] {
  const byId = new Map(rows.map((one) => [one.id, one]))
  const stateOf = (one: RowSpec): string => one.treeState ?? 'auto'
  const ancestorsOf = (one: RowSpec): RowSpec[] => {
    const out: RowSpec[] = []
    for (let up = one.parentId === null ? undefined : byId.get(one.parentId); up !== undefined; ) {
      out.push(up)
      up = up.parentId === null ? undefined : byId.get(up.parentId)
    }
    return out
  }
  const allowed = (one: RowSpec): boolean =>
    stateOf(one) !== 'hidden' && ancestorsOf(one).every((up) => stateOf(up) !== 'collapsed' && stateOf(up) !== 'hidden')
  const depthOf = (one: RowSpec): number => ancestorsOf(one).length + 1
  const descendantsOf = (one: RowSpec): RowSpec[] => rows.filter((other) => ancestorsOf(other).includes(one))
  return rows
    .filter((one) => {
      if (!allowed(one)) return false
      const byDepth = Math.min(depthOf(one), S_125) <= drawDepth
      const parent = one.parentId === null ? undefined : byId.get(one.parentId)
      const byOpenParent = parent !== undefined && OPEN_STATES.has(stateOf(parent))
      const byOpenBelow = [one, ...descendantsOf(one)].some((each) => allowed(each) && OPEN_STATES.has(stateOf(each)))
      return byDepth || byOpenParent || byOpenBelow
    })
    .map((one) => one.id)
    .sort()
}

const sameTaskGroups = (a: readonly string[], b: readonly string[]): boolean => JSON.stringify(a) === JSON.stringify(b)

// Why: the vertical place documentSettings.verticalZoom holds: the ratio and the automatically shown depth (JDG-3666).
interface Place {
  readonly ratio: number
  readonly depth: number
}

// Spec: T-328
// Why: a zoom-in first turns every hiddenUntilZoomIn to automatic, which a collapsed parent of this file stands for.
const zoomedInRows = (rows: readonly RowSpec[]): readonly RowSpec[] =>
  rows.map((one) => (one.treeState === 'collapsed' ? { ...one, treeState: 'auto' as const } : one))

// Spec: FR-016, FR-018, S-53
// Why: CR-851 :130 (CR-853 section 0.3 item 4): a zoom-in steps to the next deeper depth that changes the drawn
// task groups, passing over every depth that does not; with none left the ratio takes one S-53 step to the ceiling.
function stepInOf(rows: readonly RowSpec[], from: Place, ceiling: number): Place {
  const opened = zoomedInRows(rows)
  const now = drawnTaskGroupsAt(opened, from.depth)
  for (let depth = from.depth + 1; depth <= S_125; depth += 1) {
    if (!sameTaskGroups(drawnTaskGroupsAt(opened, depth), now)) return { ratio: from.ratio, depth }
  }
  return { ratio: Math.min(from.ratio * S_53, ceiling), depth: from.depth }
}

// Spec: FR-016, FR-018, S-53, ZE-2
// Why: CR-851 :130: a zoom-out above ratio 1 shrinks the ratio toward 1; at 1 the next shallower depth that changes
// the drawn task groups is drawn; with none left nothing is written (null).
function stepOutOf(rows: readonly RowSpec[], from: Place): Place | null {
  if (from.ratio > RATIO_FLOOR) return { ratio: Math.max(from.ratio / S_53, RATIO_FLOOR), depth: from.depth }
  const now = drawnTaskGroupsAt(rows, from.depth)
  for (let depth = from.depth - 1; depth >= 1; depth -= 1) {
    if (!sameTaskGroups(drawnTaskGroupsAt(rows, depth), now)) return { ratio: from.ratio, depth }
  }
  return null
}

const TEMPLATE_TEXT = readRepoFile(join(process.cwd(), 'src', 'framework', 'single-html-shell', 'startup-template.json'), 'utf8')
const TEMPLATE = JSON.parse(TEMPLATE_TEXT) as Record<string, any>

const idOf = (n: number): string => `cccccccc-0000-4000-8000-${String(n).padStart(12, '0')}`
const A = idOf(1)
const B = idOf(2)
const C = idOf(3)
const D = idOf(4)
const E = idOf(5)
const Z = idOf(9)

const SHALLOW: readonly RowSpec[] = [
  { id: A, parentId: null },
  { id: Z, parentId: null },
]
const DEEP_3: readonly RowSpec[] = [
  { id: A, parentId: null },
  { id: B, parentId: A },
  { id: C, parentId: B },
  { id: Z, parentId: null },
]
const LADDER: readonly RowSpec[] = [
  { id: A, parentId: null },
  { id: B, parentId: A },
  { id: C, parentId: B },
  { id: D, parentId: C },
  { id: E, parentId: D },
  { id: Z, parentId: null },
]
const DEPTH_3_UNDER = (treeState: NonNullable<RowSpec['treeState']>): readonly RowSpec[] => [
  { id: A, parentId: null },
  { id: B, parentId: A, treeState },
  { id: C, parentId: B },
  { id: Z, parentId: null },
]

// Why: CR-851 leaves an absent value out, where alpha wrote null.
function taskOf(uid: number, taskGroupId: string): Record<string, unknown> {
  return {
    uid,
    siblingIndex: uid,
    name: `Task${uid}`,
    start: '2026-04-01T08:00:00',
    finish: '2026-04-10T17:00:00',
    milestone: false,
    percentComplete: 0,
    grs: { style: blankTaskStyle(false), taskGroupId },
  }
}

// Spec: FR-018
// Why: a case names its arrangement by alpha tree states, converted per MAPPING.md /$defs/TaskGroup/treeState: a collapsed
// parent's child is hiddenUntilZoomIn, an expanded one's shown, hidden stays hidden, auto writes nothing (automatic).
function showModeOf(rows: readonly RowSpec[], one: RowSpec): string | undefined {
  if (one.treeState === 'hidden') return 'hidden'
  const parentState = rows.find((other) => other.id === one.parentId)?.treeState
  if (parentState === 'collapsed') return 'hiddenUntilZoomIn'
  if (parentState === 'expanded' || parentState === 'temporarilyExpanded') return 'shown'
  return undefined
}

// Why: the `stacked` extra tasks share the first task group's dates, so FR-003 stacks them into one tall band;
// that band is how a case gets an FR-016 ceiling below the ZE-6 target without typing a ceiling.
function documentOf(rows: readonly RowSpec[], place: Place, stacked = 0): Document {
  const extra = Array.from({ length: stacked }, (_unused, index) => rows.length + index + 1)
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
        topEdgeTaskGroupId: rows[0]!.id,
        topEdgeTaskGroupOffsetPercent: 0,
      },
      dayWidthPx: 1,
      verticalZoom: { ratio: place.ratio, automaticallyShownDepth: place.depth },
    },
    scheduleData: {
      scheduleDataTimeZone: structuredClone(TEMPLATE.scheduleData.scheduleDataTimeZone),
      highestIssuedUid: 1000,
      project,
      calendars: structuredClone(TEMPLATE.scheduleData.calendars),
      tasks: [
        ...rows.map((one, index) => taskOf(index + 1, one.id)),
        ...extra.map((uid) => taskOf(uid, rows[0]!.id)),
      ],
      taskGroups: rows.map((one, index) => {
        const showMode = showModeOf(rows, one)
        return {
          id: one.id,
          ...(one.parentId === null ? {} : { parentTaskGroupId: one.parentId }),
          name: `Row${index + 1}`,
          siblingIndex: index,
          ...(showMode === undefined ? {} : { showMode }),
        }
      }),
    },
  } as unknown as Document
}

const ERP_TEXT = readRepoFile(join(process.cwd(), 'sample-schedule', 'sample-large-erp-program.ja.xml'), 'utf8')

// Why: null leaves the sample as imported, so OP-10 opens it at the FR-055 fit (T1); a place also
// places the view on the first task group, since a null place would refit and drop the zoom given.
function erpDocument(place: Place | null): Document {
  const current = documentFromJson(TEMPLATE_TEXT)
  if (!current.ok) throw new Error('the bundled template is not a GRS JSON document')
  const read = documentFromMspdi(ERP_TEXT, current.document)
  if (!read.ok) throw new Error(`the ERP sample was refused: ${JSON.stringify(read.faults)}`)
  const document = read.document as unknown as Record<string, any>
  // Why: the startup template stores its own depth (TP-9), and the import keeps the template's
  // settings, so the stored depth is dropped to open the sample at the FR-055 fit as alpha did.
  if (place === null) {
    const { automaticallyShownDepth: _stored, ...verticalZoom } = document.documentSettings.verticalZoom ?? {}
    return { ...document, documentSettings: { ...document.documentSettings, verticalZoom } } as unknown as Document
  }
  const tasks = document.scheduleData.tasks as readonly { start?: string }[]
  const first = tasks.map((one) => one.start ?? '').filter((one) => one !== '').sort()[0] ?? '2026-04-01'
  const scrollPosition = {
    type: 'fixed',
    leftEdgeDay: first.slice(0, 10),
    leftEdgeDayOffsetPercent: 0,
    topEdgeTaskGroupId: document.scheduleData.taskGroups[0].id,
    topEdgeTaskGroupOffsetPercent: 0,
  }
  return {
    ...document,
    documentSettings: {
      ...document.documentSettings,
      scrollPosition,
      verticalZoom: { ratio: place.ratio, automaticallyShownDepth: place.depth },
    },
  } as unknown as Document
}

// Why: the read-back side of showModeOf: an MSPDI import writes no show mode, so a read row is auto unless hidden.
const rowsOf = (document: Document): readonly RowSpec[] =>
  (document.scheduleData.taskGroups ?? []).map((one) => ({
    id: one.id,
    parentId: one.parentTaskGroupId ?? null,
    treeState: one.showMode === 'hidden' ? 'hidden' : 'auto',
  }))

const SCREEN: FrameEnvironment = { width: 1400, height: 800, appHeaderHeight: 56, scrollbarThickness: 8 }
const THEME: ScreenTheme = { preference: 'light', hue: 214 }

const realRaf = (globalThis as Record<string, unknown>)['requestAnimationFrame']

beforeEach(() => {
  vi.useFakeTimers({
    toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Date', 'performance'],
    now: Date.UTC(2026, 8, 27, 3, 0, 0),
  })
})

afterEach(() => {
  waiting.splice(0, waiting.length)
  vi.useRealTimers()
  if (realRaf === undefined) delete (globalThis as Record<string, unknown>)['requestAnimationFrame']
  else (globalThis as Record<string, unknown>)['requestAnimationFrame'] = realRaf
})

const MODS = (part: Partial<InputModifiers> = {}): InputModifiers => ({ ctrl: false, shift: false, alt: false, meta: false, ...part })

// Spec: T-036
function keyOfRow(id: string): KeyInput {
  const row = specTable('T-036').rows.find((one) => one.id === id)
  const spans = [...(row?.by['割当'] ?? '').matchAll(/`([^`]+)`/g)].map((one) => one[1]!)
  if (spans.length === 0) throw new Error(`table T-036 ${id} states no key`)
  const held = new Set(spans.slice(0, -1))
  return {
    kind: 'key',
    key: spans[spans.length - 1]!,
    modifiers: { ctrl: held.has('Ctrl'), shift: held.has('Shift'), alt: held.has('Alt'), meta: false },
  }
}

const SK_16A = keyOfRow('SK-16a')
const SK_16C = keyOfRow('SK-16c')

interface ScaleEcho {
  readonly end: string
  readonly text: Readonly<Record<'ja' | 'en', string>>
}

const SCALE_ECHO: readonly ScaleEcho[] = (
  JSON.parse(readRepoFile(join(process.cwd(), 'docs', 'spec', '_source', 'display-words.json'), 'utf8')) as {
    scaleEcho: ScaleEcho[]
  }
).scaleEcho
const MAX_WORD = SCALE_ECHO.find((one) => one.end === 'max')?.text.ja ?? 'no scaleEcho max word'
// Spec: ZE-5
const endMessage = (zoomY: number, word: string): string => `${Math.round(zoomY * 100)}%${word}`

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
  one.getAttribute('hidden') === null && !/display\s*:\s*none/.test(one.getAttribute('style') ?? '') && one.textContent.trim() !== ''

interface Bench {
  readonly loop: FrameLoop
  send(input: HumanInput): void
  pressEntrance(icon: string): void
  holdEntrance(icon: string): () => void
  wheel(part: Partial<InputModifiers>, notches: number): void
  wait(ms: number): void
  messages(): readonly string[]
  zoomX(): number
  zoomY(): number
  zoomYDrawn(): number
  place(): Place
  drawnTaskGroups(): readonly string[]
  picture(): string
  tallestBand(): number
  taskGroupAreaHeight(): number
}

// Why: one queue for every bench of a case; a queue per bench loses the frames of an earlier bench
// once a later one (a ceiling probe) replaces requestAnimationFrame.
const waiting: ((time: number) => void)[] = []

function bench(document: Document): Bench {
  ;(globalThis as Record<string, unknown>)['requestAnimationFrame'] = (callback: (time: number) => void): number =>
    waiting.push(callback)
  const drain = (): void => {
    for (let turn = 0; turn < 8 && waiting.length > 0; turn += 1) {
      for (const callback of waiting.splice(0, waiting.length)) callback(performance.now())
    }
  }
  const browser = fakeBrowser({ 'App Header': 37 })
  const real = domScreenSurface({ ...wiringOf(browser, THEME), readClockMs: () => Date.now() })
  let part: ScreenPart | null = null
  const surface: ScreenSurface = {
    showScreenView: (view) => real.showScreenView(view),
    readFieldCommit: () => real.readFieldCommit(),
    readScreenPartAt: () => part,
  }
  const loop = frameLoop({ showSvg: () => undefined } as never, document, SCREEN, { surface, language: 'ja' })
  drain()
  const send = (input: HumanInput): void => {
    loop.receiveInput(input)
    drain()
  }
  const aimAt = (icon: string): void => {
    part = { part: 'App Header', entry: icon, format: null, taskGroupId: null, resourceUid: null, dividerPanel: null, noticeDismissKey: null } as ScreenPart
  }
  const frame = () => {
    const now = loop.current()
    if (now === null) throw new Error('the loop has drawn no frame')
    return now
  }
  const drawnTaskGroups = (): readonly string[] => [...new Set(frame().layout.taskGroups.map((one) => one.taskGroupId))].sort()
  const planHeights = (): readonly string[] =>
    [
      ...new Set(
        frame().geometry.tasks.flatMap((one) => {
          if (one.plan === null || one.plan.form !== 'outline') return []
          const ys = one.plan.points.map((point) => point.y)
          return [(Math.max(...ys) - Math.min(...ys)).toFixed(6)]
        }),
      ),
    ].sort()
  return {
    loop,
    send,
    pressEntrance: (icon) => {
      aimAt(icon)
      loop.receiveInput(pointer('down'))
      loop.receiveInput(pointer('up'))
      part = null
      drain()
    },
    holdEntrance: (icon) => {
      aimAt(icon)
      loop.receiveInput(pointer('down'))
      drain()
      return () => {
        loop.receiveInput(pointer('up'))
        part = null
        drain()
      }
    },
    wheel: (modifiers, notches) => {
      const area = frame().regions.taskGroupArea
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
    zoomX: () => loop.document().documentSettings?.dayWidthPx as number,
    zoomY: () => loop.document().documentSettings?.verticalZoom?.ratio as number,
    zoomYDrawn: () => frame().settingsMeasuredWith.verticalZoom?.ratio as number,
    place: () => ({
      ratio: loop.document().documentSettings?.verticalZoom?.ratio as number,
      depth: loop.document().documentSettings?.verticalZoom?.automaticallyShownDepth as number,
    }),
    drawnTaskGroups,
    picture: () =>
      JSON.stringify({ rows: drawnTaskGroups(), plans: planHeights(), bands: frame().layout.taskGroups.map((one) => one.height.toFixed(6)) }),
    tallestBand: () => Math.max(...frame().layout.taskGroups.map((one) => one.height)),
    taskGroupAreaHeight: () => frame().regions.taskGroupArea.height,
  }
}

// Why: the notch sign of MK-4 / MK-2 is not in the manuscript; the T7 cases prove -1 raises zoomY
// off the floor, so a wrong sign reads red there first.
const IN = -1
const OUT = 1

type Press = readonly [string, (built: Bench) => void]

const ZOOM_IN: readonly Press[] = [
  ['IC-15', (built) => built.pressEntrance('IC-15')],
  ['SK-16a', (built) => built.send(SK_16A)],
  ['MK-4 (Alt + wheel, raising)', (built) => built.wheel({ alt: true }, IN)],
]

const ZOOM_OUT: readonly Press[] = [
  ['IC-14', (built) => built.pressEntrance('IC-14')],
  ['SK-16c', (built) => built.send(SK_16C)],
  ['MK-4 (Alt + wheel, lowering)', (built) => built.wheel({ alt: true }, OUT)],
]

// Why: alpha's zoomY 1.2 drew every depth (above the S-87 / S-88 threshold of depth S-125).
const ABOVE_THE_FLOOR: Place = { ratio: 1.2, depth: S_125 }
const AT_THE_FLOOR = (depth: number): Place => ({ ratio: RATIO_FLOOR, depth })

// Spec: FR-016, ZE-3
function ceilingFrom(document: Document): number {
  const built = bench(document)
  let last = built.zoomY()
  for (let press = 0; press < 60; press += 1) {
    built.send(SK_16A)
    const now = built.zoomY()
    if (now === last) return now
    last = now
  }
  throw new Error('SK-16a had not stopped after 60 presses')
}

const ceilings = new Map<string, number>()
const ceilingOf = (name: string, make: (place: Place) => Document): number => {
  const known = ceilings.get(name)
  if (known !== undefined) return known
  const found = ceilingFrom(make(ABOVE_THE_FLOOR))
  ceilings.set(name, found)
  return found
}

interface Scene {
  readonly name: string
  readonly make: (place: Place) => Document
}

const SCENES: readonly Scene[] = [
  { name: 'depth 1 only', make: (place) => documentOf(SHALLOW, place) },
  { name: 'depth 1 .. 3', make: (place) => documentOf(DEEP_3, place) },
  { name: 'depth 1 .. S-125', make: (place) => documentOf(LADDER, place) },
  { name: 'sample-large-erp-program.ja.xml', make: erpDocument },
]
const sceneNamed = (name: string): Scene => SCENES.find((one) => one.name === name)!

function expectedAfterOnePress(scene: Scene, from: Place): Place {
  return stepInOf(rowsOf(scene.make(from)), from, ceilingOf(scene.name, scene.make))
}

// Why: the ratio is a product of S-53 steps, so it is compared to 12 places; the depth is a whole number.
function expectPlace(built: Bench, expected: Place, label: string): void {
  const now = built.place()
  expect(now.ratio, `${label} -- ratio`).toBeCloseTo(expected.ratio, 12)
  expect(now.depth, `${label} -- depth`).toBe(expected.depth)
}

describe('the scenes stand where the manuscript puts them', () => {
  // Why: retired by CR-851 :130 (CR-851): the depth-2 threshold on the floor is gone; the ratio stops at 1.
  it('premise: ratio 1, the floor of verticalZoom.ratio, is off the FR-094 floor, and one S-53 step from it is below the ceiling', () => {
    expect(isOnTheFloor(RATIO_FLOOR)).toBe(false)
    expect(RATIO_FLOOR * S_53).toBeLessThan(ceilingOf('depth 1 only', sceneNamed('depth 1 only').make))
  })

  it.each(SCENES.map((one) => [one.name, one] as const))(
    'premise: %s -- the drawn task groups at depth 1 (alpha zoomY 0.3) are the ones table T-329 names',
    (_name, scene) => {
      const document = scene.make(AT_THE_FLOOR(1))
      const built = bench(document)
      expect(built.drawnTaskGroups()).toEqual(drawnTaskGroupsAt(rowsOf(document), 1))
    },
  )
})

// Why: DFC-1024 -- the default timeout reds these cases on a loaded machine though they pass
// alone; an explicit ceiling, not a retry (JDG-642).
const LOADED_MACHINE_TIMEOUT_MS = 60_000

describe('T1 / T2 -- sample-large-erp-program.ja.xml opened at the FR-055 fit', { timeout: LOADED_MACHINE_TIMEOUT_MS }, () => {
  const erp = sceneNamed('sample-large-erp-program.ja.xml')
  // Why: the fit OP-10 opens at is not in the stored place; IC-10 is the same FR-055 fit and writes it,
  // so the case knows the place the press starts from.
  const fitOf = (): Place => {
    const probe = bench(erpDocument(null))
    probe.pressEntrance('IC-10')
    return probe.place()
  }

  it(`${ZE_6_RULE} -- T1: one IC-15 press from the fit draws the next depth that changes the task groups`, () => {
    const fit = fitOf()
    const expected = stepInOf(rowsOf(erpDocument(null)), fit, ceilingOf(erp.name, erp.make))
    expect(expected.depth, 'premise: a deeper depth changes the task groups of the fit').toBeGreaterThan(fit.depth)
    const built = bench(erpDocument(null))
    const before = built.drawnTaskGroups()
    built.pressEntrance('IC-15')
    expectPlace(built, expected, ZE_6_RULE)
    expect(built.drawnTaskGroups().length, 'deeper task groups appear').toBeGreaterThan(before.length)
  })

  it(`${ZE_6_ONE} -- T2: the second press goes to the next depth that changes the task groups, or one S-53 step`, () => {
    const built = bench(erpDocument(null))
    built.pressEntrance('IC-15')
    const second = built.place()
    const expected = stepInOf(rowsOf(erpDocument(null)), second, ceilingOf(erp.name, erp.make))
    const before = built.picture()
    built.pressEntrance('IC-15')
    expectPlace(built, expected, `${ZE_6_ONE} ${ZE_6_TWO}`)
    expect(built.picture(), 'the picture changed').not.toBe(before)
  })
})

describe('T3 -- a document of depth-1 task groups at ratio 1 (alpha zoomY 0.3)', () => {
  it.each(ZOOM_IN)(`${ZE_6_TWO} -- %s passes over every depth, none changes the picture, and writes 1 x S-53`, (_name, press) => {
    const built = bench(documentOf(SHALLOW, AT_THE_FLOOR(1)))
    const before = built.picture()
    press(built)
    expectPlace(built, { ratio: RATIO_FLOOR * S_53, depth: 1 }, ZE_6_RULE)
    expect(isOnTheFloor(built.zoomY()), ZE_1_ONE).toBe(false)
    expect(built.picture(), 'the plan height grew').not.toBe(before)
  })
})

// Why: retired by CR-851 :130 (CR-851): alpha's starts S-54 .. 0.3 meant depth 1 and the depth-4 threshold and 0.9
// meant depth 4, so each depth starts once; a depth that draws what the one above it draws means no depth and goes.
const T4_DEPTHS: readonly number[] = [1, 2, 3, 4]
const meansADepth = (scene: Scene, depth: number): boolean => {
  const rows = rowsOf(scene.make(AT_THE_FLOOR(depth)))
  return depth === 1 || !sameTaskGroups(drawnTaskGroupsAt(rows, depth), drawnTaskGroupsAt(rows, depth - 1))
}

describe('T4 -- every press at ratio 1 changes the picture', { timeout: LOADED_MACHINE_TIMEOUT_MS }, () => {
  const cases = SCENES.flatMap((scene) =>
    T4_DEPTHS.filter((depth) => meansADepth(scene, depth)).map((depth) => [scene.name, depth, scene] as const),
  )
  it.each(cases)(`${FR_016_ZE_6} -- %s from depth %d, IC-15 until the ratio leaves 1`, (_name, depth, scene) => {
    const built = bench(scene.make(AT_THE_FLOOR(depth)))
    for (let press = 0; press < 12 && built.zoomY() === RATIO_FLOOR; press += 1) {
      const from = built.place()
      const before = built.picture()
      built.pressEntrance('IC-15')
      expectPlace(built, expectedAfterOnePress(scene, from), `${ZE_6_RULE} -- from ${JSON.stringify(from)}`)
      expect(built.picture(), `the picture did not change on the press from ${JSON.stringify(from)}`).not.toBe(before)
    }
    expect(built.zoomY(), 'the ratio left 1 within 12 presses').toBeGreaterThan(RATIO_FLOOR)
  })
})

describe('T5 -- a depth that changes no drawn task group is passed over', () => {
  // Why: alpha's START 0.35 drew depth 2; a collapsed parent's child is hiddenUntilZoomIn, which the press turns
  // automatic first (T-328), so depth 3 draws it there as under an automatic parent.
  const START = AT_THE_FLOOR(2)

  it.each([
    ['collapsed', AT_THE_FLOOR(3)],
    ['expanded', { ratio: RATIO_FLOOR * S_53, depth: 2 }],
    ['auto', AT_THE_FLOOR(3)],
  ] as const)(`${ZE_6_ONE} -- the depth-3 task group under a %s parent`, (state, expected) => {
    const rows = DEPTH_3_UNDER(state)
    const built = bench(documentOf(rows, START))
    expect(built.drawnTaskGroups(), 'premise: T-329').toEqual(drawnTaskGroupsAt(rows, START.depth))
    const before = built.picture()
    built.pressEntrance('IC-15')
    expectPlace(built, expected, ZE_6_ONE)
    expect(built.picture()).not.toBe(before)
  })
})

describe('T6 -- the FR-016 ceiling below one S-53 step from ratio 1', { timeout: LOADED_MACHINE_TIMEOUT_MS }, () => {
  const stackedBelowTarget = (): { readonly stacked: number; readonly ceiling: number } => {
    for (let stacked = 0; stacked <= 60; stacked += 1) {
      const probe = bench(documentOf(SHALLOW, AT_THE_FLOOR(1), stacked))
      probe.send(SK_16A)
      const moved = probe.zoomY()
      if (moved <= RATIO_FLOOR) continue
      probe.send(SK_16A)
      if (probe.zoomY() === moved && moved < RATIO_FLOOR * S_53) return { stacked, ceiling: moved }
    }
    throw new Error('no stacked band put the ceiling between 1 and 1 x S-53')
  }

  const stackedAtTheFloor = (): number => {
    for (let stacked = 0; stacked <= 80; stacked += 1) {
      const probe = bench(documentOf(SHALLOW, AT_THE_FLOOR(1), stacked))
      if (probe.tallestBand() >= probe.taskGroupAreaHeight()) return stacked
    }
    throw new Error('no stacked band reached the task group area at ratio 1')
  }

  // Why: retired by CR-851 :130 (CR-851): alpha's starts 0.3 and 0.5 differ only by a ratio below 1; one start stays.
  it(`${ZE_6_CLAMP} -- from ratio 1 the write is the ceiling, not 1 x S-53`, () => {
    const { stacked, ceiling } = stackedBelowTarget()
    const built = bench(documentOf(SHALLOW, AT_THE_FLOOR(1), stacked))
    built.pressEntrance('IC-15')
    expect(built.zoomY(), `${ZE_6_CLAMP} ${FR_016_CEILING_START_FREE}`).toBeCloseTo(ceiling, 12)
  })

  it(`${ZE_6_EQUAL} -- the press after the clamped write is the ZE-3 press`, () => {
    const { stacked } = stackedBelowTarget()
    const built = bench(documentOf(SHALLOW, AT_THE_FLOOR(1), stacked))
    built.pressEntrance('IC-15')
    const clamped = built.zoomY()
    built.pressEntrance('IC-15')
    expect(built.zoomY(), ZE_3_NO_WRITE).toBe(clamped)
    expect(built.messages(), ZE_5_TEXT).toEqual([endMessage(clamped, MAX_WORD)])
  })

  // Why: alpha's S-54 start is ratio 1 here, the floor of the beta ratio (CR-851 :130).
  it.each(ZOOM_IN)(`${ZE_6_EQUAL} -- %s at ratio 1 where the band already fills the task group area`, (_name, press) => {
    const built = bench(documentOf(SHALLOW, AT_THE_FLOOR(1), stackedAtTheFloor()))
    press(built)
    expect(built.zoomY(), ZE_3_NO_WRITE).toBe(RATIO_FLOOR)
    expect(built.loop.hasUnsavedEdits(), ZE_4_NO_UNSAVED).toBe(false)
    expect(built.messages(), `${ZE_5_MESSAGE} ${ZE_5_TEXT}`).toEqual([endMessage(RATIO_FLOOR, MAX_WORD)])
  })
})

describe('T7 -- above ratio 1 at the deepest depth one press is one S-53 step', () => {
  it.each(ZOOM_IN)(`${FR_016_ONE_NOTCH} -- %s at ratio 1.2 writes one S-53 step`, (_name, press) => {
    expect(isOnTheFloor(ABOVE_THE_FLOOR.ratio), 'premise: off the floor').toBe(false)
    const built = bench(documentOf(DEEP_3, ABOVE_THE_FLOOR))
    press(built)
    expect(built.zoomY()).toBeCloseTo(ABOVE_THE_FLOOR.ratio * S_53, 12)
  })
})

describe('T8 -- MK-2 at ratio 1', () => {
  it(`${ZE_6_NOT_MK_2} -- Ctrl + wheel at ratio 1 steps both axes by S-53`, () => {
    const built = bench(documentOf(SHALLOW, AT_THE_FLOOR(1)))
    built.wheel({ ctrl: true }, IN)
    expect(built.zoomY(), `${ZE_6_NOT_MK_2} ${FR_016_ONE_NOTCH}`).toBeCloseTo(RATIO_FLOOR * S_53, 12)
    expect(built.zoomX(), T_262_NOT_MK_2).toBeCloseTo(S_53, 12)
  })
})

describe('T9 -- the shrinking inputs at ratio 1', () => {
  // Why: alpha's zoomY 0.5 drew depth 3; at ratio 1 a shrink draws the next shallower depth (CR-851 :130).
  it.each(ZOOM_OUT)(`${FR_016_ONE_NOTCH} -- %s off the ZE-1 end draws one depth less`, (_name, press) => {
    const from = AT_THE_FLOOR(3)
    const built = bench(documentOf(DEEP_3, from))
    const before = built.picture()
    press(built)
    expectPlace(built, stepOutOf(DEEP_3, from) ?? from, FR_016_ONE_NOTCH)
    expect(built.place().depth).toBe(2)
    expect(built.picture()).not.toBe(before)
  })

  it.each(ZOOM_OUT)(`${ZE_2_NO_WRITE} -- %s at the end`, (_name, press) => {
    const from = AT_THE_FLOOR(1)
    expect(stepOutOf(SHALLOW, from), 'premise: ratio 1 at depth 1 is the end').toBeNull()
    const built = bench(documentOf(SHALLOW, from))
    press(built)
    expect(built.place()).toEqual(from)
  })
})

describe('T10 -- holding IC-15', () => {
  it(`${FR_018_ZE_6_HELD} -- each repeat after S-172, then every S-173, goes to the next place`, () => {
    const scene = sceneNamed('depth 1 .. S-125')
    const start = AT_THE_FLOOR(1)
    const built = bench(scene.make(start))
    const release = built.holdEntrance('IC-15')
    let previous = built.place()
    expect([start, expectedAfterOnePress(scene, start)], 'the press itself steps at most once').toContainEqual(previous)
    const seen: Place[] = []
    for (let tick = 0; tick < 5; tick += 1) {
      const expected = expectedAfterOnePress(scene, previous)
      built.wait(tick === 0 ? S_172 : S_173)
      expectPlace(built, expected, `${FR_018_REPEAT} -- repeat ${tick + 1} from ${JSON.stringify(previous)}`)
      previous = built.place()
      seen.push(previous)
    }
    release()
    expect(seen.some((one) => one.ratio > RATIO_FLOOR), 'premise: the hold went past the deepest depth').toBe(true)
    expect(seen.filter((one) => one.depth === 3), 'the hold stood on depth 3 once').toHaveLength(1)
  })
})
