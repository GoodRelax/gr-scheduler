// CR-555, CR-596: a click on the continuation mark sends the view to the far end (T-303 EL-10 .. EL-12).

import { readRepoFile } from '../spec-files'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import {
  type InputContext,
  type PointerInput,
  type PointerPress,
  type TranslatedInput,
} from '../../src/adapter/input-command-translator/input-command-translator'
import { commandFromGrab } from '../../src/adapter/input-command-translator/item-grab'
import { blankTaskStyle } from '../../src/entity/document-model/schedule/schedule'
import { emptySelection } from '../../src/entity/document-model/selection/selection'
import { grabSizesOf, itemAtPointer } from '../../src/entity/layout-engine/item-hit-area/item-hit-area'
import { geometryFromLayout } from '../../src/entity/layout-engine/schedule-geometry/schedule-geometry'
import { layoutFromSchedule } from '../../src/entity/layout-engine/schedule-layout/schedule-layout'
import { regionsFromScreen } from '../../src/entity/layout-engine/screen-regions/screen-regions'
import { emptyScreenSession } from '../../src/use-case/advance-screen-session/advance-screen-session'
import { specTable } from '../contract/spec-table'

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

const EL_10 = cellOf('T-303', 'EL-10', '規則')
const EL_11 = cellOf('T-303', 'EL-11', '規則')
const EL_12 = cellOf('T-303', 'EL-12', '規則')
const MK_13 = cellOf('T-023', 'MK-13', cellColumnOfMk13())
const PE_12 = specTable('T-270').rows.find((one) => one.id === 'PE-12')?.cells.join(' | ') ?? ''
const UN_8 = specTable('T-027').rows.find((one) => one.id === 'UN-8')?.cells.join(' | ') ?? ''

function cellColumnOfMk13(): string {
  const row = specTable('T-023').rows.find((one) => one.id === 'MK-13')
  if (row === undefined) throw new Error('table T-023 has no row MK-13')
  const column = Object.keys(row.by).find((key) => (row.by[key] ?? '').includes('依存線の続きマーク'))
  if (column === undefined) throw new Error('table T-023 MK-13 no longer names 依存線の続きマーク')
  return column
}

const EL_10_DEPTH =
  '続きマークを押して離したとき、印の先の端が `EL-2` の端なら、`GRS` は、縦の倍率を、先の端のタスクグループの深さを描く最小の倍率（`FR-018` のしきい値、表 T-205 の `S-87` ／ `S-88`）にすること。'
const EL_10_ZOOM_X = '続きマークを押して離したとき、`GRS` は、横の倍率を変えないこと。'
const EL_10_UN_8 = '`GRS` は、`EL-10` の倍率の変更を、取り消しの対象にしないこと（表 T-027 の `UN-8`）。'
const EL_11_SEND =
  '続きマークを押して離したとき、印の先の端の予定の形が `Task Group Lanes` の横の範囲に入っていなければ、`GRS` は、倍率を変えずに、予定の形の横の中点が `Task Group Lanes` の横の中点に来るよう、表示位置を横に送ること（入っていれば横に送らない）。'
const EL_11_STAY = '（入っていれば横に送らない）'
const EL_12_SEND =
  '続きマークを押して離したとき、印の先の端が `EL-1` の縦の範囲（端のタスクグループを描く場所）に入っていないか、`EL-10` で縦の倍率を変えたか、`EL-21` でタスクグループを展開したなら、`GRS` は、端のタスクグループが帯の下の残りの上端に来るよう、表示位置を縦に送ること（入っているときは縦に送らない） —— `_assets/tbl-settings.md` の 表 T-203 の `S-78` を端のタスクグループに、`S-176` を 0 にする（`Agent API` の `focusTask`、`_assets/tbl-agent-api-members.md` の 表 T-107 の `AM-16` と同じ置き方）'
const EL_12_STAY = '（入っているときは縦に送らない）'
const EL_12_PINNED = 'ピン止めしたタスクグループの端は、いつも縦の範囲に入っている'
const MK_13_MARK =
  '`GRS` は、依存線の続きマークのダブルクリックに宛先を持たせないこと。'
const PE_12_MARK_SENDS =
  '続きマークを押して離したとき、`GRS` は、線を選ばず、選択を空にしたうえで `FR-009` の 表 T-303 の `EL-10` 〜 `EL-12` に従って印の先へ送り'
const FR_018_DEPTH_ONE = '`FR-018` は深さ 1 を倍率で落とさない'

const REQUIREMENTS = readRepoFile(join(process.cwd(), 'docs', 'spec', '01-04-requirements.md'), 'utf8')

const S_53 = numberIn(cellOf('T-201', 'S-53', '既定値'))
const S_54 = numberIn(cellOf('T-201', 'S-54', '既定値'))
const S_55 = numberIn(cellOf('T-201', 'S-55', '既定値'))

// Why: setZoom and setScrollPosition are folded into editDocumentSettings (commands-map.md,
// JDG-3267/JDG-3268): a zoom write sets dayWidthPx and verticalZoom, a scroll write sets scrollPosition.
const SET_ZOOM = 'zoom'
const SET_SCROLL = 'scroll'

type Loose = Record<string, unknown>
type Settings = Parameters<typeof layoutFromSchedule>[1]
type Schedule = Parameters<typeof layoutFromSchedule>[0]
type Environment = Parameters<typeof regionsFromScreen>[0]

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
  readonly y: number
  readonly planHeight: number
}

interface Line {
  readonly predecessorUid: number
  readonly successorUid: number
  readonly elision?: string
  readonly continuation?: { readonly dots: readonly Pt[]; readonly farUid: number } | null
}

const ENVIRONMENT = { width: 1600, height: 700, appHeaderHeight: 56, scrollbarThickness: 8, propertyPanelWidth: 0 }

const TEMPLATE = JSON.parse(
  readRepoFile(join(process.cwd(), 'src', 'framework', 'single-html-shell', 'startup-template.json'), 'utf8'),
) as Record<string, any>

const iso = (day: number): string => new Date(Date.UTC(2026, 1, 2) + day * 86400000).toISOString().slice(0, 10)
const HOME = iso(-7)
const FAR = 400

// Why: the beta Task (CR-851) holds no null and no empty list; its group and style sit in grs (set by scheduleOf).
const taskOf = (uid: number, start: number, days: number, links: readonly number[] = []): Loose => ({
  uid,
  name: `t${uid}`,
  start: iso(start),
  finish: iso(start + days),
  ...(links.length === 0 ? {} : { predecessorLinks: links.map((predecessorUid) => ({ predecessorUid, type: 1 })) }),
})

type GroupSpec = readonly [string, string | null]

interface SceneSpec {
  readonly groups: readonly GroupSpec[]
  readonly tasks: readonly (readonly [Loose, string])[]
  readonly settings?: Loose
}

interface Scene {
  readonly spec: SceneSpec
  readonly settings: Loose
  readonly taskGroupArea: Rect
  readonly placements: readonly Placement[]
  readonly lines: readonly Line[]
  readonly context: InputContext
}

const scheduleOf = (spec: SceneSpec): Schedule =>
  ({
    scheduleDataTimeZone: structuredClone(TEMPLATE.scheduleData.scheduleDataTimeZone),
    project: projectWithout(['calendarUid', 'statusDate', 'title']),
    tasks: spec.tasks.map(([task, taskGroupId], siblingIndex) => ({
      ...task,
      siblingIndex,
      grs: { style: blankTaskStyle(false), taskGroupId },
    })),
    taskGroups: spec.groups.map(([id, parentId], siblingIndex) => ({
      id,
      ...(parentId === null ? {} : { parentTaskGroupId: parentId }),
      siblingIndex,
      name: id,
      showMode: 'automatic',
    })),
  }) as unknown as Schedule

const projectWithout = (keys: readonly string[]): Loose =>
  Object.fromEntries(Object.entries(structuredClone(TEMPLATE.scheduleData.project) as Loose).filter(([key]) => !keys.includes(key)))

// Why: a beta scroll position names a day and a task group both or neither (S-630, S-631); a scene that stored a
// day alone stores it with the first unpinned task group at offset 0, the group already at the top of the picture.
const placeAt = (leftEdgeDay: string, topEdgeTaskGroupId: string): Loose => ({
  type: 'fixed',
  leftEdgeDay,
  leftEdgeDayOffsetPercent: 0,
  topEdgeTaskGroupId,
  topEdgeTaskGroupOffsetPercent: 0,
})

const firstUnpinnedOf = (spec: SceneSpec): string => {
  const pinned = (spec.settings?.['pinnedTaskGroupIds'] ?? []) as readonly string[]
  return spec.groups.map(([id]) => id).find((id) => !pinned.includes(id)) ?? spec.groups[0]![0]
}

const sceneOf = (spec: SceneSpec, override: Loose = {}): Scene => {
  const settings: Loose = {
    ...structuredClone(TEMPLATE.documentSettings),
    scrollPosition: placeAt(HOME, firstUnpinnedOf(spec)),
    ...spec.settings,
    ...override,
  }
  const regions = regionsFromScreen(ENVIRONMENT as unknown as Environment, settings as unknown as Settings)
  const schedule = scheduleOf(spec)
  const layout = layoutFromSchedule(schedule, settings as unknown as Settings, regions)
  const geometry = geometryFromLayout(schedule, settings as unknown as Settings, layout, regions, emptySelection(), null)
  const document = {
    '$schema': TEMPLATE['$schema'],
    schemaVersionUtc: TEMPLATE['schemaVersionUtc'],
    documentStamp: structuredClone(TEMPLATE.documentStamp),
    documentSettings: settings,
    scheduleData: schedule,
  }
  const context = {
    document,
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
    spec,
    settings,
    taskGroupArea: (regions as unknown as { readonly taskGroupArea: Rect }).taskGroupArea,
    placements: (layout as unknown as { readonly placements: readonly Placement[] }).placements,
    lines: geometry.dependencies as unknown as readonly Line[],
    context,
  }
}

const lineOf = (scene: Scene, predecessorUid: number, successorUid: number): Line => {
  const found = scene.lines.find((one) => one.predecessorUid === predecessorUid && one.successorUid === successorUid)
  if (found === undefined) throw new Error(`geometry.dependencies holds no line ${predecessorUid} -> ${successorUid}`)
  return found
}

const placementOf = (scene: Scene, uid: number): Placement | undefined =>
  scene.placements.find((one) => one.taskUid === uid)

const markOf = (scene: Scene, predecessorUid: number, successorUid: number): Pt => {
  const dots = lineOf(scene, predecessorUid, successorUid).continuation?.dots ?? []
  if (dots.length !== 3) throw new Error(`premise: line ${predecessorUid} -> ${successorUid} carries no mark (EL-9)`)
  return dots[1]!
}

// Why: the same day written with a time of day is the same view; only the day and its offset place it.
const dayOf = (value: unknown): unknown => (typeof value === 'string' ? value.slice(0, 10) : value)

const within = (low: number, high: number, from: number, to: number): boolean => low >= from && high <= to

const pointer = (phase: 'down' | 'up', at: Pt, clickCount: number): PointerInput =>
  ({
    kind: 'pointer',
    phase,
    button: 'left',
    x: at.x,
    y: at.y,
    modifiers: { ctrl: false, shift: false, alt: false, meta: false },
    clickCount,
  }) as unknown as PointerInput

// Why: a second click is read with the double-click reading (the TRAP on PointerPress.hit).
const clickOn = (scene: Scene, at: Pt, clickCount: number): { readonly press: PointerPress; readonly out: TranslatedInput } => {
  const hit = itemAtPointer(scene.context.geometry, at.x, at.y, grabSizesOf(), clickCount >= 2 ? 'doubleClick' : 'press')
  const press = { at: pointer('down', at, clickCount), hit, on: null, pressRow: 'PTD-3' } as unknown as PointerPress
  const context = { ...scene.context, pressed: press } as InputContext
  return { press, out: commandFromGrab(pointer('up', at, clickCount), press, context) }
}

const clickOnce = (scene: Scene, at: Pt) => clickOn(scene, at, 1)

const writesOf = (out: TranslatedInput): readonly Loose[] => {
  const action = out.action as unknown as { readonly kind?: string; readonly writes?: readonly (readonly Loose[])[] } | null
  if (action === null || action.kind !== 'changeDocument') return []
  return (action.writes ?? []).flat()
}

// Why: the alpha setZoom / setScrollPosition a write stands for, read off the keys its editDocumentSettings sets.
const kindOf = (write: Loose): unknown => {
  if (write['type'] !== 'editDocumentSettings') return write['type']
  const set = (write['set'] ?? {}) as Loose
  if ('scrollPosition' in set) return SET_SCROLL
  if ('dayWidthPx' in set || 'verticalZoom' in set) return SET_ZOOM
  return write['type']
}

const onlyOf = (writes: readonly Loose[], kind: string): Loose | undefined => {
  const found = writes.filter((one) => kindOf(one) === kind)
  expect(found.length, `at most one ${kind} is written`).toBeLessThanOrEqual(1)
  const set = found[0]?.['set'] as Loose | undefined
  return set === undefined ? undefined : viewOf(set)
}

// Why: the alpha names the cases read (zoomX, zoomY, scrollDate, scrollDateFraction, scrollTaskGroupId,
// scrollTaskGroupFraction), read off the beta settings (dayWidthPx, verticalZoom, scrollPosition; renames.tsv).
const viewOf = (settings: Loose): Loose => {
  const zoom = (settings['verticalZoom'] ?? {}) as Loose
  const place = (settings['scrollPosition'] ?? {}) as Loose
  const fixed = place['type'] === 'fixed'
  return {
    zoomX: settings['dayWidthPx'],
    zoomY: zoom['ratio'],
    shownDepth: zoom['automaticallyShownDepth'],
    scrollDate: fixed ? place['leftEdgeDay'] : null,
    scrollDateFraction: fixed ? (place['leftEdgeDayOffsetPercent'] as number) / 100 : 0,
    scrollTaskGroupId: fixed ? place['topEdgeTaskGroupId'] : null,
    scrollTaskGroupFraction: fixed ? (place['topEdgeTaskGroupOffsetPercent'] as number) / 100 : 0,
  }
}

const heldOf = (scene: Scene): Loose => viewOf(scene.settings)

// Why: the settings the view would hold after the writes, laid out again to see where the far end lands.
const sceneAfter = (scene: Scene, writes: readonly Loose[]): Scene => {
  const next: Loose = {}
  for (const write of writes) Object.assign(next, (write['set'] ?? {}) as Loose)
  return sceneOf(scene.spec, { ...scene.settings, ...next })
}

interface Row {
  readonly taskGroupId: string
  readonly y: number
  readonly height: number
  readonly isPinned?: boolean
}

const rowsOf = (scene: Scene): readonly Row[] =>
  (scene.context.layout as unknown as { readonly taskGroups: readonly Row[] }).taskGroups

// Why: the task group the view is drawn from -- the one crossing the top of the scroll area (under the pinned band),
// with the fraction of it scrolled past (S-176, 0 or more and under 1 per OP-10a).
const topTaskGroupOf = (scene: Scene): { readonly taskGroupId: string; readonly offset: number } | undefined => {
  const band = (scene.context.layout as unknown as { readonly pinnedBandHeight?: number }).pinnedBandHeight ?? 0
  const edge = scene.taskGroupArea.y + band
  const row = rowsOf(scene).find((one) => one.isPinned !== true && one.y <= edge && edge < one.y + one.height)
  return row === undefined ? undefined : { taskGroupId: row.taskGroupId, offset: (edge - row.y) / row.height }
}

const offRight = (): Scene =>
  sceneOf({
    groups: [['a', null], ['b', null]],
    tasks: [
      [taskOf(1, 0, 5), 'a'],
      [taskOf(2, FAR, 5, [1]), 'b'],
    ],
  })

const offLeft = (): Scene =>
  sceneOf({
    groups: [['a', null], ['b', null]],
    tasks: [
      [taskOf(1, 0, 5), 'a'],
      [taskOf(2, 110, 5, [1]), 'b'],
    ],
    settings: { scrollPosition: placeAt(iso(100), 'a') },
  })

const FILLERS = Array.from({ length: 60 }, (_one, at) => `f${at}`)
const below = (): Scene =>
  sceneOf({
    groups: [['a', null], ...FILLERS.map((id): GroupSpec => [id, null]), ['z', null]],
    tasks: [
      [taskOf(1, 0, 5), 'a'],
      ...FILLERS.map((id, at): readonly [Loose, string] => [taskOf(100 + at, 20, 3), id]),
      [taskOf(2, 8, 5, [1]), 'z'],
    ],
  })

// Why: Task 2 stands clear of the mark across: its shape, hidden under the band, would otherwise lie under the dots.
const underTheBand = (): Scene =>
  sceneOf({
    groups: [['P', null], ['a', null], ['b', null], ['c', null]],
    tasks: [
      [taskOf(1, 0, 5), 'P'],
      [taskOf(2, 40, 5, [1]), 'a'],
    ],
    settings: { pinnedTaskGroupIds: ['P'], scrollPosition: placeAt(HOME, 'b') },
  })

const DEEP_DEPTH = 3
const deep = (): Scene =>
  sceneOf({
    groups: [['a', null], ['a1', 'a'], ['a11', 'a1'], ['b', null]],
    tasks: [
      [taskOf(1, 0, 5), 'a'],
      [taskOf(2, 20, 5, [1]), 'a11'],
    ],
    // Why: beta ratio floor 1 (CR-851); the shown depth 1 is what the alpha ratio 0.4 meant here (only top-level groups drawn).
    settings: { verticalZoom: { ratio: 1, automaticallyShownDepth: 1 } },
  })

const pinnedOffRight = (): Scene =>
  sceneOf({
    groups: [['P', null], ['a', null]],
    tasks: [
      [taskOf(1, 0, 5), 'a'],
      [taskOf(2, FAR, 5, [1]), 'P'],
    ],
    settings: { pinnedTaskGroupIds: ['P'] },
  })

describe('CR-555 -- the manuscript these cases are driven by', () => {
  it('T-303 EL-10 .. EL-12 still hold the words these cases quote', () => {
    for (const [cell, clause] of [
      [EL_10, EL_10_DEPTH],
      [EL_10, EL_10_ZOOM_X],
      [EL_10, EL_10_UN_8],
      [EL_11, EL_11_SEND],
      [EL_11, EL_11_STAY],
      [EL_12, EL_12_SEND],
      [EL_12, EL_12_STAY],
      [EL_12, EL_12_PINNED],
    ] as const) {
      expect(cell.replace(/<br\s*\/?>/g, '\n').replace(/\s*\n\s*/g, ''), clause).toContain(clause.replace(/\s*\n\s*/g, ''))
    }
  })

  it('T-023 MK-13 gives the mark no destination; T-270 PE-12 sends on one press and release', () => {
    const flat = MK_13.replace(/<br\s*\/?>/g, '')
    expect(flat).toContain(MK_13_MARK)
    expect(PE_12, 'T-270 PE-12 is the dependency line, mark included').toContain('続きマークを含む')
    expect(PE_12.replace(/<br\s*\/?>/g, '')).toContain(PE_12_MARK_SENDS)
  })

  it('T-027 UN-8 keeps zoom and scroll outside the history', () => {
    expect(UN_8).toContain('対象外')
    expect(UN_8).toContain('ズーム・スクロール・パン')
  })

  it('FR-018 counts the shallowest level as depth 1, so a depth-3 task group appears at threshold(3)', () => {
    expect(REQUIREMENTS).toContain(FR_018_DEPTH_ONE)
  })
})

describe(`EL-11 -- ${EL_11_SEND}`, () => {
  for (const [name, make, far, pair] of [
    ['(i) successor off to the right', offRight, 2, [1, 2]],
    ["(i') predecessor off to the left", offLeft, 1, [1, 2]],
  ] as const) {
    it(`${name}: the far end's plan midpoint is sent to the Task Group Lanes midpoint, zoom untouched`, () => {
      const scene = make()
      const line = lineOf(scene, pair[0], pair[1])
      expect(line.continuation?.farUid, 'premise: the mark leads to the far end').toBe(far)
      const before = placementOf(scene, far)!
      expect(
        before.x + before.width <= scene.taskGroupArea.x || before.x >= scene.taskGroupArea.x + scene.taskGroupArea.width,
        'premise: the far end lies wholly outside the Task Group Lanes across',
      ).toBe(true)
      const { press, out } = clickOnce(scene, markOf(scene, pair[0], pair[1]))
      expect(press.hit?.grab, 'premise: the press lands on GA-24').toBe('GA-24')
      const writes = writesOf(out)
      expect(onlyOf(writes, SET_ZOOM), `${EL_11_SEND} (倍率を変えずに)`).toBeUndefined()
      const scroll = onlyOf(writes, SET_SCROLL)
      expect(scroll, EL_11_SEND).toBeDefined()
      const after = sceneAfter(scene, writes)
      const moved = placementOf(after, far)
      expect(moved, 'the far end is laid out after the send').toBeDefined()
      const mid = moved!.x + moved!.width / 2
      expect(mid, EL_11_SEND).toBeCloseTo(after.taskGroupArea.x + after.taskGroupArea.width / 2, 2)
    })

    // Why: the scene stores no task group (S-78 null), so "not sent down" is read off the picture, not off the stored
    // value: the write names the task group and offset already at the top of the scroll area, and every task group stays put.
    it(`${name}: the far end's task group is inside the vertical range, so the view is not sent down (${EL_12_STAY})`, () => {
      const scene = make()
      const top = topTaskGroupOf(scene)
      expect(top, 'premise: a task group stands at the top of the scroll area').toBeDefined()
      const writes = writesOf(clickOnce(scene, markOf(scene, pair[0], pair[1])).out)
      const scroll = onlyOf(writes, SET_SCROLL)
      expect(scroll, 'premise: EL-11 sent the view across').toBeDefined()
      expect(scroll!['scrollTaskGroupId'], `${EL_12_STAY} (S-78 names the task group already at the top)`).toBe(top!.taskGroupId)
      expect(scroll!['scrollTaskGroupFraction'], `${EL_12_STAY} (S-176 keeps the offset already at the top)`).toBeCloseTo(
        top!.offset,
        6,
      )
      const after = sceneAfter(scene, writes)
      const taskGroupsAfter = new Map(rowsOf(after).map((one) => [one.taskGroupId, one.y]))
      for (const row of rowsOf(scene)) {
        expect(taskGroupsAfter.get(row.taskGroupId), `${EL_12_STAY} (task group ${row.taskGroupId} stays where it was drawn)`).toBeCloseTo(row.y, 6)
      }
    })
  }

  it(`(iv) pinned far end off to the right: sent across only -- ${EL_12_PINNED}`, () => {
    const scene = pinnedOffRight()
    expect(lineOf(scene, 1, 2).continuation?.farUid, 'premise: the mark leads to Task 2').toBe(2)
    // Why: FR-098 cuts the mark of a scrolling end at the top of the area below the band, so only a dot left
    // below that top is drawn and pressed (DFC-1222); the middle dot of this mark stands in the band.
    const scrollTop = (scene.context as unknown as { readonly layout: { readonly scrollAreaY: number } }).layout.scrollAreaY
    const drawnDot = lineOf(scene, 1, 2).continuation?.dots.find((one) => one.y >= scrollTop)
    expect(drawnDot, 'premise: one dot of the mark is drawn below the band').toBeDefined()
    const writes = writesOf(clickOnce(scene, drawnDot!).out)
    const scroll = onlyOf(writes, SET_SCROLL)
    expect(scroll, EL_11_SEND).toBeDefined()
    expect(scroll!['scrollTaskGroupId'], EL_12_PINNED).toBe(heldOf(scene)['scrollTaskGroupId'])
    expect(scroll!['scrollTaskGroupFraction'], EL_12_PINNED).toBe(heldOf(scene)['scrollTaskGroupFraction'])
    const moved = placementOf(sceneAfter(scene, writes), 2)!
    expect(moved.x + moved.width / 2, EL_11_SEND).toBeCloseTo(scene.taskGroupArea.x + scene.taskGroupArea.width / 2, 2)
  })
})

describe(`EL-12 -- ${EL_12_SEND}`, () => {
  for (const [name, make, row] of [
    ['(ii) successor task group below the scroll area', below, 'z'],
    ["(ii') successor task group scrolled under the pinned band", underTheBand, 'a'],
  ] as const) {
    it(`${name}: S-78 becomes that task group and S-176 becomes 0`, () => {
      const scene = make()
      expect(lineOf(scene, 1, 2).continuation?.farUid, 'premise: the mark leads to Task 2').toBe(2)
      const { press, out } = clickOnce(scene, markOf(scene, 1, 2))
      expect(press.hit?.grab, 'premise: the press lands on GA-24').toBe('GA-24')
      const writes = writesOf(out)
      expect(onlyOf(writes, SET_ZOOM), 'the far end is drawn, so EL-10 does not apply').toBeUndefined()
      const scroll = onlyOf(writes, SET_SCROLL)
      expect(scroll, EL_12_SEND).toBeDefined()
      expect(scroll!['scrollTaskGroupId'], `${EL_12_SEND} (S-78)`).toBe(row)
      expect(scroll!['scrollTaskGroupFraction'], `${EL_12_SEND} (S-176)`).toBe(0)
    })

    it(`${name}: the far end is inside the Task Group Lanes across, so the view is not sent across (${EL_11_STAY})`, () => {
      const scene = make()
      const far = placementOf(scene, 2)!
      expect(
        within(far.x, far.x + far.width, scene.taskGroupArea.x, scene.taskGroupArea.x + scene.taskGroupArea.width),
        'premise: Task 2 lies inside the Task Group Lanes across',
      ).toBe(true)
      const scroll = onlyOf(writesOf(clickOnce(scene, markOf(scene, 1, 2)).out), SET_SCROLL)
      expect(scroll, 'premise: EL-12 sent the view down').toBeDefined()
      expect(dayOf(scroll!['scrollDate']), EL_11_STAY).toBe(dayOf(heldOf(scene)['scrollDate']))
      expect(scroll!['scrollDateFraction'], EL_11_STAY).toBe(heldOf(scene)['scrollDateFraction'])
    })
  }
})

describe(`EL-10 -- ${EL_10_DEPTH}`, () => {
  it('(iii) premise: the group LOD does not draw the successor, and its line carries a mark to it (EL-2)', () => {
    const scene = deep()
    expect(placementOf(scene, 2), 'premise: the LOD hides Task 2').toBeUndefined()
    expect(lineOf(scene, 1, 2).continuation?.farUid).toBe(2)
  })

  // Why: EL-10 writes the far end's depth as one vertical step and keeps the ratio (CR-851 section on the vertical zoom).
  it(`(iii) the shown depth becomes ${DEEP_DEPTH} and the ratio stays, zoomX stays (${EL_10_ZOOM_X})`, () => {
    const scene = deep()
    const { press, out } = clickOnce(scene, markOf(scene, 1, 2))
    expect(press.hit?.grab, 'premise: the press lands on GA-24').toBe('GA-24')
    const zoom = onlyOf(writesOf(out), SET_ZOOM)
    expect(zoom, EL_10_DEPTH).toBeDefined()
    expect(zoom!['shownDepth'], EL_10_DEPTH).toBe(DEEP_DEPTH)
    expect(zoom!['zoomY'], EL_10_DEPTH).toBe(heldOf(scene)['zoomY'])
    expect(zoom!['zoomX'], EL_10_ZOOM_X).toBe(heldOf(scene)['zoomX'])
  })

  it('(iii) at the zoom written, the far end is drawn -- the threshold is reached, not approached', () => {
    const scene = deep()
    const writes = writesOf(clickOnce(scene, markOf(scene, 1, 2)).out)
    expect(onlyOf(writes, SET_ZOOM), 'premise: EL-10 wrote a zoom').toBeDefined()
    expect(placementOf(sceneAfter(scene, writes), 2), EL_10_DEPTH).toBeDefined()
  })

  it(`(iii) the zoom changed, so the far end's task group is sent to the top: ${EL_12_SEND}`, () => {
    const scene = deep()
    const scroll = onlyOf(writesOf(clickOnce(scene, markOf(scene, 1, 2)).out), SET_SCROLL)
    expect(scroll, EL_12_SEND).toBeDefined()
    expect(scroll!['scrollTaskGroupId'], `${EL_12_SEND} (S-78)`).toBe('a11')
    expect(scroll!['scrollTaskGroupFraction'], `${EL_12_SEND} (S-176)`).toBe(0)
  })

  it(`(iii) the far end stands inside the Task Group Lanes across by its dates, so the view is not sent across (${EL_11_STAY})`, () => {
    const scene = deep()
    const scroll = onlyOf(writesOf(clickOnce(scene, markOf(scene, 1, 2)).out), SET_SCROLL)
    expect(scroll, 'premise: EL-12 sent the view down').toBeDefined()
    expect(dayOf(scroll!['scrollDate']), EL_11_STAY).toBe(dayOf(heldOf(scene)['scrollDate']))
    expect(scroll!['scrollDateFraction'], EL_11_STAY).toBe(heldOf(scene)['scrollDateFraction'])
  })
})

describe(`UN-8 / PE-12 -- the click writes the view only (${EL_10_UN_8})`, () => {
  it.each([
    ['(i)', offRight],
    ['(ii)', below],
    ['(iii)', deep],
  ] as const)('%s writes nothing but CM-65 / CM-66', (_name, make) => {
    const scene = make()
    const writes = writesOf(clickOnce(scene, markOf(scene, 1, 2)).out)
    expect(writes.length, MK_13_MARK).toBeGreaterThan(0)
    expect(writes.map(kindOf).filter((kind) => kind !== SET_ZOOM && kind !== SET_SCROLL), EL_10_UN_8).toEqual([])
  })

  it(`the first press and release on the mark already sends -- no second press: ${PE_12_MARK_SENDS}`, () => {
    const scene = offRight()
    const { press, out } = clickOn(scene, markOf(scene, 1, 2), 1)
    expect(press.hit?.grab, 'premise: the first press lands on GA-24').toBe('GA-24')
    const kinds = writesOf(out).map(kindOf)
    expect(kinds, `${MK_13_MARK} / ${PE_12_MARK_SENDS}`).toContain(SET_SCROLL)
  })
})
