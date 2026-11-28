// see CR-541, CR-570, HF-2, HF-10, HF-4

import { afterEach, describe, expect, it } from 'vitest'

import type { TaskGroupTitle, TaskGroupPanel, ScreenView } from '../../src/adapter/screen-renderer/screen-renderer'
import { domScreenSurface, type ScreenTheme } from '../../src/framework/dom-screen-surface/dom-screen-surface'
import { bare, bareAll, specTable } from '../contract/spec-table'
import { selfAndDescendants, stage, styleMap, wiringOf, type FakeElement } from '../fixtures/fake-browser'
import { REQUIREMENTS, taskGroupDocument, rowOf, shell, type TaskGroupSeed, type ShellBench } from './cr-541-stage'

const Q02 = '`Expand Below Button` を押したとき、`GRS` は、タスクグループが取る値を `_assets/tbl-state-machines.md` の 表 T-328 の `allBelowOpenPressed` の行に従わせること。'
const Q03 = '`GRS` は、`Expand Below Button` を、押しても何も変わらないときだけ `FR-029` に従って薄く描くこと。'
const Q04 = '`GRS` は、並びのいちばん右のボタンの外形と、タスクグループパネルの右端とのあいだを、`_assets/tbl-settings.md` の 表 T-206 の `S-313` とすること。'
const Q05 = '`HF-10` のボタンを押したとき、`GRS` は、タスクグループと段 0 が取る値を 表 T-328 の `everyTaskGroupOpenPressed` の行と根の升に従わせること。'
const Q06 = '`GRS` は、描かれていないタスクグループ（`FR-018` の 表 T-329）が 1 つも無いときだけ、`HF-10` のボタンを `FR-029` に従って薄く描くこと。'
// Spec: IMPS-778
const FR_018_ONLY_T_328 = '⭐ `GRS` は、`treeState` の値を書き換える入口と先の値を、段 0 の折りたたみ（`_assets/tbl-settings.md` の 表 T-203 の `S-418`）を含めて、`_assets/tbl-state-machines.md` の 表 T-328 に従わせること。`GRS` は、表 T-328 に無い操作で `treeState` の値を書き換えないこと。'

const TASK_GROUP_PANEL = bare(rowOf('T-103', 'U-22').by['確定名（英）'] ?? '')
const ON_THE_PANEL = specTable('T-109').rows.filter((one) =>
  bareAll(one.by['面'] ?? '').includes(TASK_GROUP_PANEL),
)
function entranceFor(rule: string): string {
  const found = ON_THE_PANEL.filter((one) =>
    new RegExp(`(^|[^0-9A-Za-z-])${rule}([^0-9-]|$)`).test(one.by['正'] ?? ''),
  )
  if (found.length !== 1) throw new Error(`table T-109 gives ${rule} ${found.length} entrances`)
  return found[0]!.id
}
const OPEN_ALL_BELOW = entranceFor('HF-2')
const HEAD_OPEN_EVERY_TASK_GROUP = entranceFor('HF-10')

const A = 'aaaaaaaa-0000-4000-8000-000000000001'
const B = 'aaaaaaaa-0000-4000-8000-000000000002'
const C1 = 'aaaaaaaa-0000-4000-8000-000000000003'
const G1 = 'aaaaaaaa-0000-4000-8000-000000000004'
const C2 = 'aaaaaaaa-0000-4000-8000-000000000005'
const Z = 'aaaaaaaa-0000-4000-8000-000000000006'
const Z1 = 'aaaaaaaa-0000-4000-8000-000000000007'
const TREE: readonly TaskGroupSeed[] = [
  { id: A, parentId: null },
  { id: B, parentId: A },
  { id: C1, parentId: B },
  { id: G1, parentId: C1 },
  { id: C2, parentId: B },
  { id: Z, parentId: null },
  { id: Z1, parentId: Z },
]
const below = (id: string): string[] =>
  TREE.filter((one) => one.parentId === id).flatMap((one) => [one.id, ...below(one.id)])

// Why: beta keeps each task group's own showMode (AT-153, JDG-3662..3664); the alpha tree states of the
// fixtures are written in their beta form by MAPPING.md (TaskGroup/treeState, levelZeroTreeState).
type ShowMode = NonNullable<TaskGroupSeed['showMode']>
const withModes = (modes: Record<string, ShowMode>): TaskGroupSeed[] =>
  TREE.map((one) => {
    const mode = modes[one.id]
    return mode === undefined ? one : { ...one, showMode: mode }
  })

// Why: alpha zoomY 1.2 drew every level, 0.25 dropped the deep ones (T-329); beta carries that in
// verticalZoom.automaticallyShownDepth (JDG-3669): 5 draws all of TREE, 2 drops C1, C2 and G1.
interface VerticalZoom {
  readonly ratio: number
  readonly automaticallyShownDepth: number
}
const EVERY_LEVEL: VerticalZoom = { ratio: 1.2, automaticallyShownDepth: 5 }
const DEEP_LEVELS_DROPPED: VerticalZoom = { ratio: 1, automaticallyShownDepth: 2 }

const opened: ShellBench[] = []
const bench = (rows: readonly TaskGroupSeed[], verticalZoom: VerticalZoom = EVERY_LEVEL): ShellBench => {
  const built = shell(taskGroupDocument(rows, { verticalZoom }))
  opened.push(built)
  return built
}
afterEach(() => {
  for (const one of opened.splice(0)) one.restore()
})

const statesOf = (built: ShellBench): Record<string, unknown> =>
  Object.fromEntries(built.groups().map((one: any) => [one.id, one.showMode ?? 'automatic']))

const titleOf = (built: ShellBench, id: string): TaskGroupTitle | undefined => {
  const panel = built.last().taskGroupPanel
  return [...panel.pinnedTitles, ...panel.titles].find((one) => one.taskGroupId === id)
}

describe('CR-541 / CR-570 -- the clauses still stand in the manuscript', () => {
  it.each([Q02, Q03, Q04, Q05, Q06, FR_018_ONLY_T_328])('%s', (clause) => {
    expect(REQUIREMENTS).toContain(clause)
  })
})

describe('HF-2 [vv] on one task group (T-328 allBelowOpenPressed)', () => {
  it(Q02, () => {
    // Why: alpha C1 collapsed, G1 hidden, C2 expanded (no children) is G1 hidden; the expected row is T-328 expandBelowPressed.
    const built = bench(withModes({ [G1]: 'hidden' }))
    built.press(TASK_GROUP_PANEL, OPEN_ALL_BELOW, B)
    expect(statesOf(built)).toEqual({
      [A]: 'automatic',
      [B]: 'automatic',
      [C1]: 'shown',
      [G1]: 'shown',
      [C2]: 'shown',
      [Z]: 'automatic',
      [Z1]: 'automatic',
    })
  })

  it(`${Q03} -- drawn faint exactly when the press changes nothing`, () => {
    const fixtures: { readonly rows: TaskGroupSeed[]; readonly zoom: VerticalZoom }[] = [
      { rows: withModes({}), zoom: EVERY_LEVEL },
      { rows: withModes({ [C1]: 'shown', [C2]: 'shown' }), zoom: EVERY_LEVEL },
      { rows: withModes({ [G1]: 'hiddenUntilZoomIn' }), zoom: EVERY_LEVEL },
      { rows: withModes({ [G1]: 'hidden' }), zoom: EVERY_LEVEL },
      { rows: withModes({}), zoom: EVERY_LEVEL },
      { rows: withModes({}), zoom: DEEP_LEVELS_DROPPED },
      { rows: withModes({ [G1]: 'shown' }), zoom: DEEP_LEVELS_DROPPED },
    ]
    const disagree: string[] = []
    for (const fixture of fixtures) {
      const probe = bench(fixture.rows, fixture.zoom)
      const drawn = [...probe.last().taskGroupPanel.titles, ...probe.last().taskGroupPanel.pinnedTitles]
      for (const title of drawn) {
        const armed = title.expander.canOpen
        const built = bench(fixture.rows, fixture.zoom)
        const before = JSON.stringify(built.groups())
        built.press(TASK_GROUP_PANEL, OPEN_ALL_BELOW, title.taskGroupId)
        const acted = JSON.stringify(built.groups()) !== before
        if (armed !== acted) disagree.push(`depth ${fixture.zoom.automaticallyShownDepth} task group ${title.taskGroupId}: drawn armed=${armed}, press changed=${acted}`)
      }
    }
    expect(disagree).toEqual([])
  })

  it(`${Q03} -- a task group whose descendants are all drawn is faint`, () => {
    const built = bench(withModes({}), EVERY_LEVEL)
    const title = titleOf(built, Z)
    expect(title, 'premise: Z is drawn').toBeDefined()
    expect(titleOf(built, Z1), 'premise: its child is drawn').toBeDefined()
    expect(title!.expander.canOpen).toBe(false)
  })
})

describe('HF-10 [vv] at the head of the panel (T-328 everyTaskGroupOpenPressed)', () => {
  it(Q05, () => {
    // Why: alpha B expanded, C1 collapsed, G1 hidden, Z collapsed; the root press is T-328 expandBelowPressed on the root.
    const built = bench(withModes({ [C1]: 'shown', [C2]: 'shown', [G1]: 'hidden', [Z1]: 'hiddenUntilZoomIn' }))
    built.press(TASK_GROUP_PANEL, HEAD_OPEN_EVERY_TASK_GROUP, null)
    expect(statesOf(built)).toEqual({
      [A]: 'shown',
      [B]: 'shown',
      [C1]: 'shown',
      [G1]: 'shown',
      [C2]: 'shown',
      [Z]: 'shown',
      [Z1]: 'shown',
    })
  })

  it(`${Q05} -- a folded level zero is opened by the same press`, () => {
    const built = bench(withModes({ [A]: 'hiddenUntilZoomIn', [Z]: 'hiddenUntilZoomIn' }), EVERY_LEVEL)
    built.press(TASK_GROUP_PANEL, HEAD_OPEN_EVERY_TASK_GROUP, null)
    expect([statesOf(built)[A], statesOf(built)[Z]]).toEqual(['shown', 'shown'])
  })

  it.each([
    ['nothing folded, hidden or dropped', {}, EVERY_LEVEL, false],
    ['one expanded task group only', { [C1]: 'shown', [C2]: 'shown' }, EVERY_LEVEL, false],
    ['one fold', { [G1]: 'hiddenUntilZoomIn' }, EVERY_LEVEL, true],
    ['one hide', { [G1]: 'hidden' }, EVERY_LEVEL, true],
    ['task groups dropped by the zoom', {}, DEEP_LEVELS_DROPPED, true],
    ['level zero folded', { [A]: 'hiddenUntilZoomIn', [Z]: 'hiddenUntilZoomIn' }, EVERY_LEVEL, true],
  ] as const)(`${Q06} -- %s`, (_name, modes, zoom, armed) => {
    const built = bench(withModes(modes as Record<string, ShowMode>), zoom)
    expect(built.last().taskGroupPanel.canOpenEveryTaskGroup).toBe(armed)
  })
})

const S_313 = numberOfPx(rowOf('T-206', 'S-313').cells.join(' '))
function numberOfPx(cell: string): number {
  const found = /(\d+(?:\.\d+)?)\s*px/.exec(cell)
  if (found === null) throw new Error(`no px value in ${cell}`)
  return Number(found[1])
}

const THEME: ScreenTheme = { preference: 'light', hue: 214 }
const PANEL_TITLE: TaskGroupTitle = {
  taskGroupId: 'g-one',
  depth: 0,
  box: { x: 0, y: 40, width: 170, height: 30 },
  indentPx: 0,
  fontPx: 14,
  label: 'task group one',
  wholeLabel: 'task group one',
  isLabelTruncated: false,
  expander: { canOpen: true, canClose: true, canCloseBelow: true },
  canOpenOneLevel: true,
  canAddChildTaskGroup: true,
  isPinned: true,
  isSelected: false,
}
function viewWith(panel: TaskGroupPanel): ScreenView {
  return {
    language: 'ja',
    frame: { isFullScreen: false, dividers: [], scrollbars: [] },
    appHeaderItems: { documentTitle: null, openedFileName: null, fileSavedAt: null, fileSavedByteLength: null, fileNeverSavedText: '', commands: [], language: 'ja' },
    taskGroupPanel: panel,
    propertiesPanel: null,
    commandPalette: null,
    openModal: null,
    notices: [],
    confirmation: null,
    tooltips: [],
  }
}

describe('HF-4 -- the rightmost task group control stands S-313 from the panel edge', () => {
  it(Q04, () => {
    expect(S_313).toBe(4)
    const built = stage({ 'App Header': 37 })
    domScreenSurface(wiringOf(built, THEME)).showScreenView(viewWith({ pinnedTitles: [PANEL_TITLE], titles: [] }))
    const row = selfAndDescendants(built.root()).find((one) => one.getAttribute('data-group-id') === 'g-one')
    expect(row, 'premise: the task group is drawn').toBeDefined()
    const controls = selfAndDescendants(row as FakeElement).filter(
      (one) => one.getAttribute('data-icon') !== null && Number.isFinite(Number.parseFloat(styleMap(one).get('right') ?? 'NaN')),
    )
    expect(controls.length, 'premise: the task group controls are placed from the right edge').toBeGreaterThan(0)
    const rightmost = Math.min(...controls.map((one) => Number.parseFloat(styleMap(one).get('right') ?? 'NaN')))
    expect(rightmost).toBe(S_313)
  })
})
