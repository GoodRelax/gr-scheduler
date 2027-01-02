// File: dfc-1230-the-continuation-send-moves-an-unplaced-view.contract.test: DFC-1230: one still click on the continuation mark sends a view whose document stores no place (T-303 EL-11 / EL-12 / EL-16, T-270 PE-12, T-024a OP-10).

import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import {
  type InputContext,
  type PointerInput,
  type PointerPress,
  type TranslatedInput,
} from '../../src/adapter/input-command-translator/input-command-translator'
import { commandFromGrab } from '../../src/adapter/input-command-translator/item-grab'
import type { Document } from '../../src/entity/document-model/document/document'
import {
  SETTINGS_DEFAULTS,
  type DocumentSettings,
} from '../../src/entity/document-model/document-settings/document-settings'
import { emptySelection } from '../../src/entity/document-model/selection/selection'
import { grabSizesOf, itemAtPointer } from '../../src/entity/layout-engine/item-hit-area/item-hit-area'
import { geometryFromLayout } from '../../src/entity/layout-engine/schedule-geometry/schedule-geometry'
import { dateAtX, layoutFromSchedule, timeAxisOf } from '../../src/entity/layout-engine/schedule-layout/schedule-layout'
import { regionsFromScreen } from '../../src/entity/layout-engine/screen-regions/screen-regions'
import type { FrameEnvironment } from '../../src/framework/single-html-shell/frame-loop'
import { heldViewPlaceOf } from '../../src/framework/single-html-shell/view-place'
import { emptyScreenSession } from '../../src/use-case/advance-screen-session/advance-screen-session'
import { bare, specTable } from './spec-table'
import { settingNumber } from '../fixtures/setting-number'

const rowCells = (table: string, id: string): string => {
  const row = specTable(table).rows.find((one) => one.id === id)
  if (row === undefined) throw new Error(`table ${table} has no row ${id}`)
  return row.cells.join(' | ')
}

const cellOf = (table: string, id: string, column: string): string => {
  const row = specTable(table).rows.find((one) => one.id === id)
  if (row === undefined) throw new Error(`table ${table} has no row ${id}`)
  const cell = row.by[column]
  if (cell === undefined) throw new Error(`table ${table} row ${id} has no column ${column}`)
  return cell
}

const numberIn = (cell: string): number => {
  const found = cell.replace(/`/g, '').match(/-?\d+(?:\.\d+)?/)
  if (found === null) throw new Error(`no number in ${cell}`)
  return Number(found[0])
}

const flat = (cell: string): string => cell.replace(/<br\s*\/?>/g, '').replace(/\*\*/g, '').replace(/\s*\n\s*/g, '')

const EL_11 = rowCells('T-303', 'EL-11')
const EL_12 = rowCells('T-303', 'EL-12')
const EL_16 = rowCells('T-303', 'EL-16')
const PE_12 = rowCells('T-270', 'PE-12')
const OP_10 = rowCells('T-024a', 'OP-10')
const S_77 = rowCells('T-203', 'S-77')
const S_78 = rowCells('T-203', 'S-78')
const S_176 = rowCells('T-203', 'S-176')

const EL_11_STAY = '印の先の端の予定の形が `Task Group Lanes` の横の範囲に入っていない続きマークを押して離したとき、`GRS` は、倍率を変えずに、予定の形の横の中点が `Task Group Lanes` の横の中点に来るよう、表示位置を横に送ること。印の先の端の予定の形が `Task Group Lanes` の横の範囲に入っている続きマークを押して離したとき、`GRS` は、表示位置を横に送らないこと。'
const EL_12_SEND =
  '続きマークを押して離し、印の先の端が `EL-1` の縦の範囲（端のタスクグループを描く場所）に入っていないか、`EL-10` で自動で出す深さを変えたか、`EL-21` でタスクグループを展開したとき、`GRS` は、端のタスクグループが帯の下の残りの上端に来るよう、表示位置を縦に送ること —— `_assets/tbl-settings.md` の 表 T-203 の `S-78` を端のタスクグループに、`S-176` を 0 にする（`Agent API` の `focusTask`、`_assets/tbl-agent-api-members.md` の 表 T-107 の `AM-16` と同じ置き方） —— ピン止めしたタスクグループの端は、いつも縦の範囲に入っている。続きマークを押して離し、印の先の端が `EL-1` の縦の範囲に入っており、`EL-10` で自動で出す深さを変えず、`EL-21` でタスクグループを展開しなかったとき、`GRS` は、表示位置を縦に送らないこと。'
const EL_12_HOW = '`_assets/tbl-settings.md` の 表 T-203 の `S-78` を端のタスクグループに、`S-176` を 0 にする'
const EL_16_MARK = '続きマークを押して離したとき、`GRS` は、印の先の端の `Task` と、押した印の依存線（`EL-13` が応えた線）に、送った先の印を付けること。'
const PE_12_SEND = '続きマークを押して離したとき、`GRS` は、選択を空にすること —— 選べば、印が消えても選んだ線の太さと両端の囲み（表 T-023c の `SL-8`）が残り、印を消す操作（`EL-17`）で元に戻らない。続きマークを押して離したとき、`GRS` は、`FR-009` の 表 T-303 の `EL-10` 〜 `EL-12` に従って印の先へ送ること'
const OP_10_CHOICE = '人が倍率か表示位置を選んだとき、`GRS` は、それを表示位置とすること'
const OP_10_NOT_REDONE = '選んだ時点で「人がまだ場所を決めていない」ではなくなるので、本行の条件は成り立たなくなり、全体表示はやり直されない。'
const OP_10_TEMPLATE_HAS_NO_PLACE = '同梱のテンプレートは誰も一度も開いたことがないので必ず表示位置を持たず'
const OP_10_TEMPLATE_PLACE = 'そのとき、`GRS` は、その文書が覆う最初の日と、タスクグループの木の先頭から描くこと'
const OP_10_FIRST_DAY = '「その文書が覆う最初の日」とは、その文書の `Task` が持つ `start` と `actualStart` のうち最も早い日のことである'
const S_77_NULL = "`type`（`S-631`）の `'automatic'` は「人がまだ場所を決めていない」を表す"

const S_53 = numberIn(cellOf('T-201', 'S-53', '既定値'))
const S_54 = numberIn(cellOf('T-201', 'S-54', '既定値'))
const S_55 = numberIn(cellOf('T-201', 'S-55', '既定値'))

const commandKindOf = (commandRow: string): string => {
  const named = bare(cellOf('T-108', commandRow, '確定名'))
  if (named === '') throw new Error(`table T-108 row ${commandRow} names no command`)
  return named
}
const EDIT_SETTINGS = commandKindOf('CM-111')
const SET_ZOOM: readonly string[] = ['dayWidthPx', 'verticalZoom']
const SET_SCROLL: readonly string[] = ['scrollPosition']

type Loose = Record<string, unknown>
type Settings = Parameters<typeof layoutFromSchedule>[1]
type Schedule = Parameters<typeof layoutFromSchedule>[0]
type Environment = Parameters<typeof regionsFromScreen>[0]
type Regions = ReturnType<typeof regionsFromScreen>

interface Pt {
  readonly x: number
  readonly y: number
}

interface Rect {
  readonly x: number
  readonly y: number
  readonly width: number
  readonly height: number
}

interface Placement {
  readonly taskUid: number
  readonly x: number
  readonly width: number
}

interface Line {
  readonly predecessorUid: number
  readonly successorUid: number
  readonly continuation?: { readonly dots: readonly Pt[]; readonly farUid: number } | null
}

const ENVIRONMENT = { width: 1600, height: 700, appHeaderHeight: 56, scrollbarThickness: 8, propertiesPanelWidthPx: 0 }
const FRAME_ENVIRONMENT: FrameEnvironment = {
  width: ENVIRONMENT.width,
  height: ENVIRONMENT.height,
  appHeaderHeight: ENVIRONMENT.appHeaderHeight,
  scrollbarThickness: ENVIRONMENT.scrollbarThickness,
}

const TEMPLATE = JSON.parse(
  readFileSync(join(process.cwd(), 'src', 'framework', 'single-html-shell', 'startup-template.json'), 'utf8'),
) as Record<string, any>

// Why: the startup template's own settings -- the case DFC-1230 reports -- over the defaults.
const TEMPLATE_SETTINGS: Loose = { ...SETTINGS_DEFAULTS, ...TEMPLATE.documentSettings }

const iso = (day: number): string => new Date(Date.UTC(2026, 1, 2) + day * 86400000).toISOString().slice(0, 10)

const RECTANGLE_STYLE = {
  taskShape: 'rectangle',
  fill: { color: { type: 'theme' }, opacityPercent: 100 },
  stroke: { color: { type: 'theme' }, opacityPercent: 100, widthPx: 1 },
}

const taskOf = (uid: number, start: number, days: number, links: readonly number[] = []): Loose => ({
  uid,
  name: `t${uid}`,
  start: `${iso(start)}T00:00:00`,
  finish: `${iso(start + days)}T00:00:00`,
  ...(links.length === 0 ? {} : { predecessorLinks: links.map((predecessorUid) => ({ predecessorUid, type: 1 })) }),
})

// Why: Task 1 on the head task group starts the first day covered (OP-10); Task 2 lies below 60 task groups, inside across.
const FILLERS = Array.from({ length: 60 }, (_one, at) => `f${at}`)
const GROUPS: readonly string[] = ['a', ...FILLERS, 'z']
const TASKS: readonly (readonly [Loose, string])[] = [
  [taskOf(1, 0, 5), 'a'],
  ...FILLERS.map((id, at): readonly [Loose, string] => [taskOf(100 + at, 20, 3), id]),
  [taskOf(2, 8, 5, [1]), 'z'],
]
const HEAD_TASK_GROUP = 'a'
const FAR_TASK_GROUP = 'z'
const FIRST_DAY = iso(0)

const { calendarUid: _calendarUid, statusDate: _statusDate, title: _title, ...TEMPLATE_PROJECT } = structuredClone(TEMPLATE.scheduleData.project) as Loose

const SCHEDULE = {
  scheduleDataTimeZone: structuredClone(TEMPLATE.scheduleData.scheduleDataTimeZone),
  project: TEMPLATE_PROJECT,
  tasks: TASKS.map(([task, taskGroupId], siblingIndex) => ({
    ...task,
    siblingIndex,
    grs: { style: structuredClone(RECTANGLE_STYLE), taskGroupId },
  })),
  taskGroups: GROUPS.map((id, siblingIndex) => ({ id, name: id, siblingIndex, style: { color: { type: 'theme' } } })),
} as unknown as Schedule

const documentOf = (settings: Loose): Document =>
  ({
    '$schema': TEMPLATE['$schema'],
    grsJsonVersion: TEMPLATE.grsJsonVersion,
    documentStamp: structuredClone(TEMPLATE.documentStamp),
    documentSettings: settings,
    scheduleData: SCHEDULE,
  }) as unknown as Document

const REGIONS: Regions = regionsFromScreen(ENVIRONMENT as unknown as Environment, TEMPLATE_SETTINGS as unknown as Settings, 0)

interface Scene {
  readonly stored: Loose
  readonly drawn: Loose
  readonly taskGroupLanes: Rect
  readonly placements: readonly Placement[]
  readonly lines: readonly Line[]
  readonly context: InputContext
}

// Why: the picture is laid out at the place the view is drawn from (`drawn`), while the document the
// translator reads holds what is stored (`stored`) -- for the template, no place at all.
const sceneOf = (stored: Loose, drawn: Loose): Scene => {
  const regions = regionsFromScreen(ENVIRONMENT as unknown as Environment, drawn as unknown as Settings, 0)
  const layout = layoutFromSchedule(SCHEDULE, drawn as unknown as Settings, regions)
  const geometry = geometryFromLayout(SCHEDULE, drawn as unknown as Settings, layout, regions, emptySelection(), null)
  const context = {
    document: documentOf(stored),
    layout,
    geometry,
    regions,
    screen: emptyScreenSession.screen,
    selection: emptySelection(),
    zoomStep: S_53,
    zoomMin: S_54,
    zoomMax: S_55,
    isPictureAtStoredZoom: true,
    pressed: null,
    isTextEntryUnsettled: false,
    isSurfaceStanding: false,
    dualCursorFollowing: null,
    today: '2026-03-01T00:00:00',
    newTaskGroupId: 'task-group-minted-outside',
    newCommentBoxId: 'comment-box-minted-outside',
    newHighlightBoxId: 'highlight-box-minted-outside',
  } as unknown as InputContext
  return {
    stored,
    drawn,
    taskGroupLanes: (regions as unknown as { readonly taskGroupLanes: Rect }).taskGroupLanes,
    placements: (layout as unknown as { readonly placements: readonly Placement[] }).placements,
    lines: geometry.dependencies as unknown as readonly Line[],
    context,
  }
}

// Spec: OP-10
const TEMPLATE_PLACE: Loose = {
  scrollPosition: {
    type: 'fixed',
    leftEdgeDay: FIRST_DAY,
    leftEdgeDayOffsetPercent: 0,
    topEdgeTaskGroupId: HEAD_TASK_GROUP,
    topEdgeTaskGroupOffsetPercent: 0,
  },
}

const placeIn = (settings: Loose): Loose => (settings['scrollPosition'] ?? {}) as Loose

// Why: the template stores nothing, yet its picture is drawn at OP-10's place.
const unplaced = (): Scene => sceneOf(TEMPLATE_SETTINGS, { ...TEMPLATE_SETTINGS, ...TEMPLATE_PLACE })
// Why: the control is the same view with the place stored.
const placed = (): Scene => {
  const stored = { ...TEMPLATE_SETTINGS, ...TEMPLATE_PLACE }
  return sceneOf(stored, stored)
}

const lineOf = (scene: Scene): Line => {
  const found = scene.lines.find((one) => one.predecessorUid === 1 && one.successorUid === 2)
  if (found === undefined) throw new Error('geometry.dependencies holds no line 1 -> 2')
  return found
}

const markOf = (scene: Scene): Pt => {
  const dots = lineOf(scene).continuation?.dots ?? []
  if (dots.length !== 3) throw new Error('premise: line 1 -> 2 carries no mark (EL-9)')
  return dots[1]!
}

const dayOf = (value: unknown): unknown => (typeof value === 'string' ? value.slice(0, 10) : value)

const pointer = (phase: 'down' | 'up', at: Pt, clickCount: number): PointerInput =>
  ({
    kind: 'pointer',
    phase,
    button: 'left',
    x: at.x,
    y: at.y,
    modifiers: { isCtrlPressed: false, isShiftPressed: false, isAltPressed: false, isMetaPressed: false },
    clickCount,
  }) as unknown as PointerInput

// Why: PE-12 sends on one still press and release (clickCount 1), read with the press reading
// (the TRAP on PointerPress.hit); MK-13 gives the mark no double-click destination.
const stillClickOn = (scene: Scene): { readonly press: PointerPress; readonly out: TranslatedInput } => {
  const at = markOf(scene)
  const hit = itemAtPointer(scene.context.geometry, at.x, at.y, grabSizesOf(), 'press')
  const press = { at: pointer('down', at, 1), hit, on: null, pressRow: 'PTD-3' } as unknown as PointerPress
  const context = { ...scene.context, pressed: press } as InputContext
  return { press, out: commandFromGrab(pointer('up', at, 1), press, context) }
}

const writesOf = (out: TranslatedInput): readonly Loose[] => {
  const action = out.action as unknown as { readonly kind?: string; readonly writes?: readonly (readonly Loose[])[] } | null
  if (action === null || action.kind !== 'changeDocument') return []
  return (action.writes ?? []).flat()
}

const setOf = (write: Loose): Loose => (write['set'] ?? {}) as Loose

const onlyOf = (writes: readonly Loose[], setKeys: readonly string[]): Loose | undefined => {
  const found = writes.filter((one) => one['type'] === EDIT_SETTINGS && setKeys.some((key) => key in setOf(one)))
  expect(found.length, `at most one ${EDIT_SETTINGS} of ${setKeys.join(' / ')} is written`).toBeLessThanOrEqual(1)
  return found[0]
}

// Why: the place a scroll write stores (CM-111 set.scrollPosition).
const placeWritten = (write: Loose): Loose => placeIn(setOf(write))

// Why: the stored settings after the writes land in the document.
const storedAfter = (stored: Loose, writes: readonly Loose[]): Loose => {
  const next: Loose = { ...stored }
  for (const write of writes) Object.assign(next, setOf(write))
  return next
}

describe('DFC-1230 -- the manuscript these cases are driven by', () => {
  it('T-303 EL-11 / EL-12 / EL-16, T-270 PE-12, T-024a OP-10 and T-203 S-77 / S-78 / S-176 still hold the words quoted', () => {
    for (const [cell, clause] of [
      [EL_11, EL_11_STAY],
      [EL_12, EL_12_SEND],
      [EL_12, EL_12_HOW],
      [EL_16, EL_16_MARK],
      [PE_12, PE_12_SEND],
      [OP_10, OP_10_CHOICE],
      [OP_10, OP_10_NOT_REDONE],
      [OP_10, OP_10_TEMPLATE_HAS_NO_PLACE],
      [OP_10, OP_10_TEMPLATE_PLACE],
      [OP_10, OP_10_FIRST_DAY],
      [S_77, S_77_NULL],
    ] as const) {
      expect(flat(cell), clause).toContain(flat(clause))
    }
    expect(S_77).toContain('`scrollPosition.leftEdgeDay`')
    expect(S_78).toContain('`scrollPosition.topEdgeTaskGroupId`')
    expect(S_176).toContain('`scrollPosition.topEdgeTaskGroupOffsetPercent`')
  })

  it(`the startup template stores no place: ${OP_10_TEMPLATE_HAS_NO_PLACE}`, () => {
    expect(placeIn(TEMPLATE_SETTINGS)['leftEdgeDay'], OP_10_TEMPLATE_HAS_NO_PLACE).toBeUndefined()
    expect(placeIn(TEMPLATE_SETTINGS)['topEdgeTaskGroupId'], OP_10_TEMPLATE_HAS_NO_PLACE).toBeUndefined()
  })
})

describe(`(a) translator -- EL-12: ${EL_12_SEND}`, () => {
  for (const [name, make] of [
    ['template, no place stored', unplaced],
    ['control, the place stored', placed],
  ] as const) {
    it(`${name}: premise -- the mark leads to Task 2, whose task group lies below and whose shape lies inside across`, () => {
      const scene = make()
      expect(lineOf(scene).continuation?.farUid, 'premise: the mark leads to Task 2').toBe(2)
      const far = scene.placements.find((one) => one.taskUid === 2)
      expect(far, 'premise: Task 2 is laid out (depth 1, not hidden by the LOD)').toBeDefined()
      expect(
        far!.x >= scene.taskGroupLanes.x && far!.x + far!.width <= scene.taskGroupLanes.x + scene.taskGroupLanes.width,
        'premise: Task 2 lies inside the Task Group Lanes across',
      ).toBe(true)
      const { press } = stillClickOn(scene)
      expect(press.hit?.grab, `premise: the still press lands on GA-24 (${PE_12_SEND})`).toBe('GA-24')
    })

    it(`${name}: ${EL_12_HOW}`, () => {
      const scene = make()
      const writes = writesOf(stillClickOn(scene).out)
      expect(onlyOf(writes, SET_ZOOM), 'the far end is drawn, so EL-10 does not apply').toBeUndefined()
      const scroll = onlyOf(writes, SET_SCROLL)
      expect(scroll, EL_12_SEND).toBeDefined()
      expect(placeWritten(scroll!)['topEdgeTaskGroupId'], `${EL_12_HOW} (S-78)`).toBe(FAR_TASK_GROUP)
      expect(placeWritten(scroll!)['topEdgeTaskGroupOffsetPercent'], `${EL_12_HOW} (S-176)`).toBe(0)
    })

    it(`${name}: the write names a whole place, not a null day -- ${OP_10_CHOICE}`, () => {
      const scroll = onlyOf(writesOf(stillClickOn(make()).out), SET_SCROLL)
      expect(scroll, EL_12_SEND).toBeDefined()
      expect(placeWritten(scroll!)['leftEdgeDay'], `${OP_10_CHOICE} / ${S_77_NULL}`).not.toBeNull()
      expect(placeWritten(scroll!)['leftEdgeDay'], OP_10_CHOICE).toBeDefined()
    })

    it(`${name}: the far end is inside across, so the view keeps the day it is drawn from (${EL_11_STAY})`, () => {
      const scene = make()
      const scroll = onlyOf(writesOf(stillClickOn(scene).out), SET_SCROLL)
      expect(scroll, 'premise: EL-12 sent the view down').toBeDefined()
      expect(dayOf(placeWritten(scroll!)['leftEdgeDay']), `${EL_11_STAY}; drawn from ${OP_10_TEMPLATE_PLACE}`).toBe(
        dayOf(placeIn(scene.drawn)['leftEdgeDay']),
      )
      expect(placeWritten(scroll!)['leftEdgeDayOffsetPercent'], EL_11_STAY).toBe(placeIn(scene.drawn)['leftEdgeDayOffsetPercent'])
    })
  }
})

describe(`(b) shell view place -- ${OP_10_CHOICE}`, () => {
  const bootShell = () => heldViewPlaceOf({ readEnvironment: () => FRAME_ENVIRONMENT }, true)

  it(`premise: the template, opened, is drawn from the first day covered and the head task group (${OP_10_TEMPLATE_PLACE})`, () => {
    const shell = bootShell()
    const view = shell.viewSettingsOnce(documentOf(TEMPLATE_SETTINGS), TEMPLATE_SETTINGS as unknown as DocumentSettings, REGIONS)
    const margin = settingNumber('S-134') / 2 + settingNumber('S-268') / 2
    const drawnFirst = dateAtX(timeAxisOf(view.settings, REGIONS), REGIONS.taskGroupLanes.x + margin)
    const drawnText = drawnFirst === null ? null : new Date(Date.UTC(drawnFirst.year, drawnFirst.month - 1, drawnFirst.day)).toISOString()
    expect(dayOf(drawnText), OP_10_FIRST_DAY).toBe(FIRST_DAY)
    expect(placeIn(view.settings as unknown as Loose)['topEdgeTaskGroupId'], OP_10_TEMPLATE_PLACE).toBe(HEAD_TASK_GROUP)
  })

  for (const [name, make] of [
    ['template, no place stored', unplaced],
    ['control, the place stored', placed],
  ] as const) {
    it(`${name}: after the still click, the view's top task group is the far task group (${EL_12_HOW}), not discarded`, () => {
      const scene = make()
      const shell = bootShell()
      shell.viewSettingsOnce(documentOf(scene.stored), scene.stored as unknown as DocumentSettings, REGIONS)
      const stored = storedAfter(scene.stored, writesOf(stillClickOn(scene).out))
      const view = shell.viewSettingsOnce(documentOf(stored), stored as unknown as DocumentSettings, REGIONS)
      expect(placeIn(view.settings as unknown as Loose)['topEdgeTaskGroupId'], `${OP_10_CHOICE}; ${EL_12_HOW} (S-78)`).toBe(FAR_TASK_GROUP)
      expect(placeIn(view.settings as unknown as Loose)['topEdgeTaskGroupOffsetPercent'], `${EL_12_HOW} (S-176)`).toBe(0)
      expect(dayOf(placeIn(view.settings as unknown as Loose)['leftEdgeDay']), `${EL_11_STAY}`).toBe(dayOf(placeIn(scene.drawn)['leftEdgeDay']))
    })

    it(`${name}: the next frame, with nothing pressed, keeps it (${OP_10_NOT_REDONE})`, () => {
      const scene = make()
      const shell = bootShell()
      shell.viewSettingsOnce(documentOf(scene.stored), scene.stored as unknown as DocumentSettings, REGIONS)
      const stored = storedAfter(scene.stored, writesOf(stillClickOn(scene).out))
      shell.viewSettingsOnce(documentOf(stored), stored as unknown as DocumentSettings, REGIONS)
      const again = shell.viewSettingsOnce(documentOf(stored), stored as unknown as DocumentSettings, REGIONS)
      expect(placeIn(again.settings as unknown as Loose)['topEdgeTaskGroupId'], OP_10_NOT_REDONE).toBe(FAR_TASK_GROUP)
    })
  }
})
