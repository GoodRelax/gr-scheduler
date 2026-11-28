// see CR-404, CR-570, T-328, T-329, AT-153, FR-018, FR-016, HF-13

import { readRepoFile } from '../spec-files'
import { join } from 'node:path'

import { afterEach, describe, expect, it } from 'vitest'

import { documentFromJson, jsonFromDocument } from '../../src/adapter/document-codec/json-codec'
import { mspdiFromDocument } from '../../src/adapter/document-codec/mspdi-codec'
import { taskGroupBandCeilingOf } from '../../src/adapter/input-command-translator/input-command-translator'
import { emptySelection } from '../../src/entity/document-model/selection/selection'
import { blankTaskStyle } from '../../src/entity/document-model/schedule/schedule'
import { geometryFromLayout } from '../../src/entity/layout-engine/schedule-geometry/schedule-geometry'
import { layoutFromSchedule } from '../../src/entity/layout-engine/schedule-layout/schedule-layout'
import { regionsFromScreen } from '../../src/entity/layout-engine/screen-regions/screen-regions'
import { frameLoop } from '../../src/framework/single-html-shell/frame-loop'
import { emptyScreenSession } from '../../src/use-case/advance-screen-session/advance-screen-session'
import { editTaskGroup } from '../../src/use-case/edit-document/edit-task-group'
import { bare, bareAll, specTable, unbroken } from '../contract/spec-table'
import { validateDocument, validateEntity } from '../fixtures/grs-document'
import { SETTINGS_CONSTANTS } from '../../src/entity/document-model/document-settings/document-settings'

const LAST_SAVED_AT = '2026-10-03T09:00:00'

const REQUIREMENTS = unbroken(
  readRepoFile(join(process.cwd(), 'docs', 'spec', '01-04-requirements.md'), 'utf8'),
)
const TASK_GROUP_TREE_SECTION = unbroken(
  readRepoFile(join(process.cwd(), 'docs', 'spec', '_assets', 'tbl-state-machines.md'), 'utf8'),
).split('## タスクグループの木（`taskGroupTree`）')[1] ?? ''

const FR_018_BY_T_329 = '⭐ `GRS` は、タスクグループの木の状態（`_assets/fig-erd-detail.md` の `AT-153`、`TaskGroup.treeState`）によって、本要求の対象から外すタスクグループを 表 T-329 に従って決めること。'
// Spec: IMPS-778
const FR_018_ONLY_T_328 = '⭐ `GRS` は、`treeState` の値を書き換える入口と先の値を、段 0 の折りたたみ（`_assets/tbl-settings.md` の 表 T-203 の `S-418`）を含めて、`_assets/tbl-state-machines.md` の 表 T-328 に従わせること。`GRS` は、表 T-328 に無い操作で `treeState` の値を書き換えないこと。'
const T_329_HOW_TO_READ = '⭐ `GRS` は、表 T-329 の種類が「すべて要る」の行がすべて成り立ち、「どれか 1 つ」の行が 1 つでも成り立つときだけ、タスクグループを描くこと。'
const FR_016_TALLEST_AMONG_DRAWN = '`GRS` は、いちばん高いタスクグループを、調べる倍率で `FR-018` が描くタスクグループから選ぶこと。'
const HF_13_BY_T_328 = '`Expand One Level Button` を押したとき、`GRS` は、押したタスクグループと格納した直下の子が取る値を 表 T-328 の `oneLevelOpenPressed` の行に従わせること。'
const HF_13_OPENABLE_CHILDREN = '`GRS` は、展開できる直下の子を、`FR-018` の 表 T-329 で描かれていない子と、`temporarilyExpanded` のタスクグループがあるから描かれているだけの子とすること。'
const HF_13_WEIGHT_AGREES = '`GRS` は、`Expand One Level Button` を描いた濃さと、押して起きることを食い違わせないこと。'
const HF_3_BY_T_328 = '`Retract Into Parent Button` を押したとき、`GRS` は、タスクグループが取る値を `_assets/tbl-state-machines.md` の 表 T-328 の `hidePressed` の行に従わせること。'
const HF_11_BY_T_328 = '`Collapse Below Button` を押したとき、`GRS` は、タスクグループが取る値を 表 T-328 の `allBelowFoldPressed` の行に従わせること。'
const HF_8_BY_T_328 = '人が全体表示（`FR-055`）を求めたとき、`GRS` は、タスクグループと段 0 の値を `_assets/tbl-state-machines.md` の 表 T-328 の `fitPressed` の行と根の升に従って戻すこと。'
const UN_14_ONE_PRESS_ONE_STEP = '1 回の押下がタスクグループの木の状態を書き換えたとき、`GRS` は、書き換えたタスクグループがいくつでも、1 つの段に入れること。'
const UN_14_LEVEL_ZERO_SAME_STEP = '`GRS` は、段 0 の折りたたみ（`_assets/tbl-settings.md` の 表 T-203 の `S-418`）を、見せ方の群の鍵であっても、1 回の押下が書くタスクグループの木の状態と同じ段に入れること。'

const rowOf = (table: string, id: string) => {
  const found = specTable(table).rows.find((one) => one.id === id)
  if (found === undefined) throw new Error(`table ${table} has no row ${id}`)
  return found
}

const TASK_GROUP_PANEL = bare(rowOf('T-103', 'U-22').by['確定名（英）'] ?? '')
const T_109_ON_THE_PANEL = specTable('T-109').rows.filter((one) =>
  bareAll(one.by['面'] ?? '').includes(TASK_GROUP_PANEL),
)

function entranceFor(rule: string): string {
  const found = T_109_ON_THE_PANEL.filter((one) =>
    new RegExp(`(^|[^0-9A-Za-z-])${rule}([^0-9-]|$)`).test(one.by['正'] ?? ''),
  )
  if (found.length !== 1) throw new Error(`table T-109 gives ${rule} ${found.length} entrances`)
  return found[0]!.id
}

const OPEN_ONE_LEVEL = entranceFor('HF-13')
const OPEN_ALL_BELOW = entranceFor('HF-2')
const HEAD_OPEN_EVERY_TASK_GROUP = entranceFor('HF-10')
const HIDE = entranceFor('HF-3')
const FOLD_BELOW = entranceFor('HF-11')
const HEAD_FOLD_EVERY_TASK_GROUP = entranceFor('HF-12')
const HEAD_OPEN_ONE_LEVEL = entranceFor('HF-16')

interface ReasonWords {
  readonly specTableRowId: string
  readonly text: Readonly<Record<'ja' | 'en', string>>
}
const REASON_WORDS: readonly ReasonWords[] = (
  JSON.parse(
    readRepoFile(join(process.cwd(), 'docs', 'spec', '_source', 'display-words.json'), 'utf8'),
  ) as { reasons: ReasonWords[] }
).reasons
const wordsOf = (specTableRowId: string): string => {
  const found = REASON_WORDS.find((one) => one.specTableRowId === specTableRowId)
  if (found === undefined) throw new Error(`no words for ${specTableRowId}`)
  return found.text.ja
}

const numberIn = (cell: string): number => {
  const found = /-?\d+(?:\.\d+)?/.exec(bare(cell).replace(/`/g, ''))
  const value = Number(found?.[0] ?? '')
  if (!Number.isFinite(value)) throw new Error(`no number in ${JSON.stringify(cell)}`)
  return value
}
const S_54 = numberIn(rowOf('T-201', 'S-54').by['既定値'] ?? '')
const S_55 = numberIn(rowOf('T-201', 'S-55').by['既定値'] ?? '')
const S_53 = numberIn(rowOf('T-201', 'S-53').by['既定値'] ?? '')
// Spec: T-203, S-76, S-629
const S_76_FLOOR = numberIn(rowOf('T-203', 'S-76').by['下限'] ?? '')
const S_629_FLOOR = numberIn(rowOf('T-203', 'S-629').by['下限'] ?? '')

const TEMPLATE = JSON.parse(
  readRepoFile(
    join(process.cwd(), 'src', 'framework', 'single-html-shell', 'startup-template.json'),
    'utf8',
  ),
) as Record<string, any>

// Spec: AT-153
// Why: the beta TaskGroup.showMode (JDG-3662/3663) speaks about the task group itself; absent reads automatic.
const SHOW_MODES = ['shown', 'hidden', 'automatic', 'hiddenUntilZoomIn'] as const
type ShowMode = (typeof SHOW_MODES)[number]

const withoutShowMode = (group: Record<string, any>): Record<string, any> => {
  const { showMode: _dropped, ...rest } = group
  return rest
}

// Why: S-87 and S-88 are constants since CR-572; the document no longer carries them.
const thresholdOf = (depth: number): number =>
  SETTINGS_CONSTANTS.groupLevelOfDetailBase * SETTINGS_CONSTANTS.groupLevelOfDetailRatio ** (depth - 2)

describe('CR-404 / CR-570 -- the manuscript these cases are driven by', () => {
  it.each([
    FR_018_BY_T_329,
    FR_018_ONLY_T_328,
    T_329_HOW_TO_READ,
    FR_016_TALLEST_AMONG_DRAWN,
    HF_13_BY_T_328,
    HF_13_OPENABLE_CHILDREN,
    HF_13_WEIGHT_AGREES,
    HF_3_BY_T_328,
    HF_11_BY_T_328,
    HF_8_BY_T_328,
    UN_14_ONE_PRESS_ONE_STEP,
    UN_14_LEVEL_ZERO_SAME_STEP,
  ])('%s', (clause) => {
    expect(REQUIREMENTS).toContain(clause)
  })

  // Why: the beta showModeStateMachine (JDG-3663) names its events by what they do; the head buttons press the root.
  it('table T-328 names the entrances this file presses as the sources of its events', () => {
    const eventLines = TASK_GROUP_TREE_SECTION.split('\n').filter((one) => one.startsWith('| `taskGroupTree/') && one.includes('| 入力'))
    const sourceOf = (event: string): string => {
      const line = eventLines.find((one) => one.startsWith(`| \`taskGroupTree/${event}\` | 入力`))
      if (line === undefined) throw new Error(`table T-328 has no event ${event}`)
      return line
    }
    expect(sourceOf('expandOneLevelPressed')).toContain('HF-13')
    expect(sourceOf('expandBelowPressed')).toContain('HF-2')
    expect(sourceOf('expandBelowPressed')).toContain('HF-10')
    expect(sourceOf('retractIntoParentPressed')).toContain('HF-3')
    expect(sourceOf('collapseBelowPressed')).toContain('HF-11')
    expect(sourceOf('collapseBelowPressed')).toContain('HF-12')
    expect(sourceOf('expandOneLevelPressed')).toContain('HF-16')
    expect(sourceOf('fitPressed')).toContain('FR-055')
    // Why: JDG-3663: a vertical zoom-out writes no show mode, so SK-16c sources no event; only the zoom-in does.
    expect(sourceOf('verticalZoomInRequested')).toContain('SK-16a')
    expect(eventLines.filter((one) => one.includes('SK-16c'))).toEqual([])
    expect(new Set([OPEN_ONE_LEVEL, OPEN_ALL_BELOW, HEAD_OPEN_EVERY_TASK_GROUP, HIDE, FOLD_BELOW, HEAD_FOLD_EVERY_TASK_GROUP, HEAD_OPEN_ONE_LEVEL]).size).toBe(7)
  })

  // Why: JDG-3662/3663: AT-153 is TaskGroup.showMode, four values, absent reads automatic; JDG-3664: the root holds no value.
  it('AT-153 is TaskGroup.showMode: four values, optional, default automatic; no level zero value is stored', () => {
    const erd = JSON.parse(
      readRepoFile(join(process.cwd(), 'docs', 'spec', '_source', 'erd.json'), 'utf8'),
    )
    expect(JSON.stringify(erd)).toContain('"seat":153,"name":"showMode"')
    const schema = JSON.parse(
      readRepoFile(join(process.cwd(), 'docs', 'spec', '_source', 'grs-document.schema.json'), 'utf8'),
    )
    const taskGroup = schema.$defs.TaskGroup
    expect(taskGroup.required).not.toContain('showMode')
    expect(taskGroup.properties.showMode).toMatchObject({ enum: [...SHOW_MODES], default: 'automatic' })
    expect(JSON.stringify(schema)).not.toContain('"levelZeroTreeState"')
  })

  it('the ladder premises: depth 3 at 0.48, depth 4 at 0.72, depth 2 at 0.32 (S-87 / S-88)', () => {
    expect(thresholdOf(2)).toBeCloseTo(0.32, 9)
    expect(thresholdOf(3)).toBeCloseTo(0.48, 9)
    expect(thresholdOf(4)).toBeCloseTo(0.72, 9)
  })
})

const TREE: readonly { readonly id: string; readonly parentId: string | null }[] = [
  { id: 'aaaaaaaa-0000-4000-8000-000000000001', parentId: null },
  { id: 'aaaaaaaa-0000-4000-8000-000000000002', parentId: 'aaaaaaaa-0000-4000-8000-000000000001' },
  { id: 'aaaaaaaa-0000-4000-8000-000000000003', parentId: 'aaaaaaaa-0000-4000-8000-000000000002' },
  { id: 'aaaaaaaa-0000-4000-8000-000000000004', parentId: 'aaaaaaaa-0000-4000-8000-000000000003' },
  { id: 'aaaaaaaa-0000-4000-8000-000000000005', parentId: 'aaaaaaaa-0000-4000-8000-000000000004' },
  { id: 'aaaaaaaa-0000-4000-8000-000000000006', parentId: 'aaaaaaaa-0000-4000-8000-000000000003' },
  { id: 'aaaaaaaa-0000-4000-8000-000000000007', parentId: 'aaaaaaaa-0000-4000-8000-000000000002' },
  { id: 'aaaaaaaa-0000-4000-8000-000000000008', parentId: 'aaaaaaaa-0000-4000-8000-000000000007' },
  { id: 'aaaaaaaa-0000-4000-8000-000000000009', parentId: 'aaaaaaaa-0000-4000-8000-000000000001' },
  { id: 'aaaaaaaa-0000-4000-8000-00000000000a', parentId: 'aaaaaaaa-0000-4000-8000-000000000009' },
  { id: 'aaaaaaaa-0000-4000-8000-00000000000b', parentId: null },
  { id: 'aaaaaaaa-0000-4000-8000-00000000000c', parentId: 'aaaaaaaa-0000-4000-8000-00000000000b' },
]
const [A, B, R, C1, G1, C2, S, S1, B2, B2a, Z, Z1] = TREE.map((one) => one.id) as [
  string, string, string, string, string, string, string, string, string, string, string, string,
]
const NAMES: Record<string, string> = { [A]: 'A', [B]: 'B', [R]: 'R', [C1]: 'C1', [G1]: 'G1', [C2]: 'C2', [S]: 'S', [S1]: 'S1', [B2]: 'B2', [B2a]: 'B2a', [Z]: 'Z', [Z1]: 'Z1' }
const named = (ids: readonly string[]): string[] => ids.map((id) => NAMES[id] ?? id)
const ALL = TREE.map((one) => one.id)
const subtreeOf = (id: string): string[] => [id, ...TREE.filter((one) => one.parentId === id).flatMap((one) => subtreeOf(one.id))]

// Why: the alpha zoomY below 1 was a depth ladder; beta stores the depth itself (CR-851 5.1, JDG-3666): alpha 1.2 is
// depth 5, 0.8 depth 4, 0.6 depth 3, 0.4 depth 2, 0.25 depth 1. Alpha expanded G is beta shown on each child of G.
interface Fixture {
  readonly depth: number
  readonly ratio?: number
  readonly shown?: readonly string[]
  readonly hidden?: readonly string[]
  readonly hiddenUntilZoomIn?: readonly string[]
}

const modeIn = (part: Fixture, id: string): ShowMode => {
  if ((part.hidden ?? []).includes(id)) return 'hidden'
  if ((part.hiddenUntilZoomIn ?? []).includes(id)) return 'hiddenUntilZoomIn'
  if ((part.shown ?? []).includes(id)) return 'shown'
  return 'automatic'
}

function smallDocument(part: Fixture): Record<string, any> {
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
      scrollPosition: {
        type: 'fixed',
        leftEdgeDay: '2026-04-01',
        leftEdgeDayOffsetPercent: 0,
        topEdgeTaskGroupId: A,
        topEdgeTaskGroupOffsetPercent: 0,
      },
      verticalZoom: { ratio: part.ratio ?? S_76_FLOOR, automaticallyShownDepth: part.depth },
    },
    scheduleData: {
      scheduleDataTimeZone: structuredClone(TEMPLATE.scheduleData.scheduleDataTimeZone),
      highestIssuedUid: 100,
      project,
      calendars: structuredClone(TEMPLATE.scheduleData.calendars),
      tasks: TREE.map((one, index) => task(index + 1, one.id)),
      taskGroups: TREE.map((one, index) => {
        const showMode = modeIn(part, one.id)
        return {
          id: one.id,
          name: NAMES[one.id],
          ...(one.parentId === null ? {} : { parentTaskGroupId: one.parentId }),
          siblingIndex: TREE.filter((other, at) => at < index && other.parentId === one.parentId).length,
          style: { color: { type: 'theme' } },
          ...(showMode === 'automatic' ? {} : { showMode }),
        }
      }),
    },
  }
}

const SCREEN = { width: 1400, height: 800, appHeaderHeight: 56, scrollbarThickness: 8 }
const realRaf = (globalThis as any).requestAnimationFrame
afterEach(() => {
  if (realRaf === undefined) delete (globalThis as any).requestAnimationFrame
  else (globalThis as any).requestAnimationFrame = realRaf
})

const NO_MODS = { ctrl: false, shift: false, alt: false, meta: false }
const pointer = (phase: 'down' | 'up') => ({
  kind: 'pointer',
  phase,
  button: 'left',
  x: 80,
  y: 120,
  modifiers: { ...NO_MODS },
  clickCount: 1,
})
const key = (k: string, mods: Partial<typeof NO_MODS> = {}) => ({ kind: 'key', key: k, modifiers: { ...NO_MODS, ...mods } })

interface VerticalZoom {
  readonly ratio?: number
  readonly automaticallyShownDepth?: number
}

interface Stage {
  readonly loop: any
  press(entry: string, taskGroupId: string | null): void
  key(k: string, mods?: Partial<typeof NO_MODS>): void
  undo(): void
  drawn(): string[]
  notices(): string[]
  title(taskGroupId: string): any
  groups(): any[]
  modeOf(taskGroupId: string): unknown
  modes(): Record<string, unknown>
  withMode(showMode: ShowMode): string[]
  zoom(): VerticalZoom
  depth(): number | undefined
}

const modeOfGroup = (group: any): unknown => (group === undefined ? undefined : group.showMode ?? 'automatic')
const modesOf = (groups: readonly any[]): Record<string, unknown> =>
  Object.fromEntries(groups.map((one) => [NAMES[one.id] ?? one.id, modeOfGroup(one)]))

function stage(document: Record<string, any>): Stage {
  const waiting: ((time: number) => void)[] = []
  ;(globalThis as any).requestAnimationFrame = (callback: (time: number) => void): number => {
    waiting.push(callback)
    return waiting.length
  }
  const run = (): void => {
    for (let turn = 0; turn < 8 && waiting.length > 0; turn += 1) {
      for (const callback of waiting.splice(0, waiting.length)) callback(turn)
    }
  }
  const views: any[] = []
  let part: any = null
  const surface = {
    showScreenView: (view: any) => {
      views.push(view)
    },
    readFieldCommit: () => null,
    readScreenPartAt: () => part,
  }
  const loop: any = frameLoop({ showSvg: () => undefined } as any, document as any, SCREEN, {
    surface: surface as any,
    language: 'ja',
  })
  run()
  const send = (input: any): void => {
    loop.receiveInput(input)
    run()
  }
  const last = (): any => {
    const view = views[views.length - 1]
    if (view === undefined) throw new Error('the surface was given no description')
    return view
  }
  const groups = (): any[] => loop.document().scheduleData.taskGroups ?? []
  const zoom = (): VerticalZoom => loop.document().documentSettings?.verticalZoom ?? {}
  return {
    loop,
    press: (entry, taskGroupId) => {
      part = {
        part: TASK_GROUP_PANEL,
        entry,
        format: null,
        taskGroupId: taskGroupId,
        resourceUid: null,
        dividerPanel: null,
        noticeDismissKey: null,
      }
      send(pointer('down'))
      send(pointer('up'))
    },
    key: (k, mods = {}) => send(key(k, mods)),
    undo: () => send(key('Z', { ctrl: true })),
    drawn: () => (loop.current()?.layout.taskGroups ?? []).map((one: any) => one.taskGroupId),
    notices: () => last().notices.map((one: any) => one.text),
    title: (taskGroupId) => {
      const panel = last().taskGroupPanel
      const found = [...panel.pinnedTitles, ...panel.titles].find((one: any) => one.taskGroupId === taskGroupId)
      if (found === undefined) throw new Error(`the panel drew no title for ${NAMES[taskGroupId] ?? taskGroupId}`)
      return found
    },
    groups,
    modeOf: (taskGroupId) => modeOfGroup(groups().find((one) => one.id === taskGroupId)),
    modes: () => modesOf(groups()),
    withMode: (showMode) => groups().filter((one) => modeOfGroup(one) === showMode).map((one) => one.id),
    zoom,
    depth: () => zoom().automaticallyShownDepth,
  }
}

const modeAmong = (groups: readonly any[], id: string): unknown => modeOfGroup(groups.find((one) => one.id === id))

function layoutOf(doc: Record<string, any>, env = SCREEN): string[] {
  const regions = regionsFromScreen({ ...(env as any), propertyPanelWidth: 0 }, doc.documentSettings)
  return layoutFromSchedule(doc.scheduleData, doc.documentSettings, regions).taskGroups.map((one) => one.taskGroupId)
}

describe('CR-404 -- premises of the fixture', () => {
  it('the small fixture is a valid GRS JSON document under the schema in docs/spec', () => {
    const report = validateDocument(smallDocument({ depth: 5, shown: [C1, C2, G1], hiddenUntilZoomIn: [B2a], hidden: [S1] }))
    expect(report.errors).toEqual([])
  })

  // Spec: IMPS-776
  it('with every task group automatic, the depth rule of FR-018 alone decides what is drawn (depth 3: depth <= 3)', () => {
    const layout = layoutOf(smallDocument({ depth: 3 }))
    expect(named(layout)).toEqual(named([A, B, R, S, B2, B2a, Z, Z1]))
  })
})

describe('FR-018 table T-329 -- a task group shown by hand, the path to it, and nothing below it by depth', () => {
  it('TD-6 / TD-7: at depth 3, the children of R shown by hand (C1, C2) are drawn but not the grandchild G1', () => {
    const fixture: Fixture = { depth: 3, shown: [C1, C2] }
    expect(fixture.depth, 'premise: C1 and C2 lie at depth 4, below the drawn depth').toBeLessThan(4)
    expect(fixture.depth, 'premise: R itself lies at depth 3').toBeGreaterThanOrEqual(3)
    const drawn = layoutOf(smallDocument(fixture))
    expect(named(drawn)).toContain('C1')
    expect(named(drawn)).toContain('C2')
    expect(named(drawn)).not.toContain('G1')
    expect(named(drawn)).not.toContain('S1')
  })

  it('TD-7: at depth 1, R, its ancestors A and B, and the shown C1 / C2 are drawn; automatic branches fall', () => {
    const fixture: Fixture = { depth: S_629_FLOOR, shown: [C1, C2] }
    expect(fixture.depth, 'premise: depth 1 draws only the top level by depth').toBe(1)
    const drawn = named(layoutOf(smallDocument(fixture)))
    for (const one of ['A', 'B', 'R', 'C1', 'C2']) expect(drawn, one).toContain(one)
    for (const one of ['G1', 'S', 'S1', 'B2', 'B2a', 'Z1']) expect(drawn, one).not.toContain(one)
    expect(drawn).toContain('Z')
  })

  // Why: retired by JDG-3663 (CR-851): beta has no temporarilyExpanded; [v] and [vv] both write shown, so no second value to compare.

  it('TD-1 .. TD-3 beat TD-6 .. TD-7: an ancestor hidden until zoom-in, a hidden ancestor and a hidden top level win', () => {
    const depth = 4
    const underFold = named(layoutOf(smallDocument({ depth, shown: [C1, C2], hiddenUntilZoomIn: [R, S] })))
    expect(underFold).not.toContain('R')
    expect(underFold).not.toContain('C1')
    const underHidden = named(layoutOf(smallDocument({ depth, shown: [G1], hidden: [R] })))
    expect(underHidden).not.toContain('R')
    expect(underHidden).not.toContain('C1')
    expect(underHidden).not.toContain('G1')
    const rFolded = named(layoutOf(smallDocument({ depth, shown: [G1], hiddenUntilZoomIn: [C1, C2] })))
    expect(rFolded).not.toContain('C1')
    expect(rFolded).not.toContain('G1')
    // Why: JDG-3664: no level zero; the head [^^] carries it by hiding every top-level task group until zoom-in.
    expect(layoutOf(smallDocument({ depth, shown: [C1, C2], hiddenUntilZoomIn: [A, Z] }))).toEqual([])
  })

  // Spec: IMPS-771
  it('with the values fixed, lowering the depth never draws more task groups (monotonic)', () => {
    const depths = [5, 4, 3, 2, 1]
    for (const fixture of [
      { shown: [C1, C2] },
      { shown: [G1] },
      { shown: [B2a, C1, C2] },
      { shown: [Z1] },
      { shown: [C1, C2, G1] },
      { shown: [B2a, G1] },
    ]) {
      let before = Number.POSITIVE_INFINITY
      for (const depth of depths) {
        const count = layoutOf(smallDocument({ depth, ...fixture })).length
        expect(count, `${JSON.stringify(fixture)} at depth ${depth}`).toBeLessThanOrEqual(before)
        before = count
      }
    }
  })

  it('TD-6 (distinguishing half): a shown G1 is drawn at depth 1, which no depth rule does', () => {
    const drawn = named(layoutOf(smallDocument({ depth: 1, shown: [G1] })))
    for (const one of ['A', 'B', 'R', 'C1', 'G1']) expect(drawn, one).toContain(one)
    expect(drawn).not.toContain('C2')
  })

  it('FR-055 lower bound: at ratio 1 (S-76 floor) and depth 1 (S-629 floor) the shown task groups are still drawn', () => {
    const drawn = named(layoutOf(smallDocument({ depth: S_629_FLOOR, ratio: S_76_FLOOR, shown: [C1, C2] })))
    for (const one of ['A', 'B', 'R', 'C1', 'C2']) expect(drawn, one).toContain(one)
    expect(drawn).not.toContain('B2')
  })
})

describe("the user's failure (JDG-145) -- the startup template, zoomed down, [v] on a depth-3 task group", () => {
  const TEMPLATE_GROUPS: any[] = TEMPLATE.scheduleData.taskGroups
  const byId = new Map<string, any>(TEMPLATE_GROUPS.map((one: any) => [one.id, one]))
  const depthOf = (one: any): number => (one.parentTaskGroupId === undefined ? 1 : 1 + depthOf(byId.get(one.parentTaskGroupId)))
  const childrenOf = (id: string): any[] => TEMPLATE_GROUPS.filter((one: any) => one.parentTaskGroupId === id)
  const target = TEMPLATE_GROUPS.find(
    (one: any) => depthOf(one) === 3 && childrenOf(one.id).some((kid: any) => childrenOf(kid.id).length > 0),
  )
  const ancestorsOf = (id: string): string[] => {
    const taskGroup = byId.get(id)
    return taskGroup.parentTaskGroupId === undefined ? [] : [taskGroup.parentTaskGroupId, ...ancestorsOf(taskGroup.parentTaskGroupId)]
  }

  function templateDocument(): Record<string, any> {
    const doc = structuredClone(TEMPLATE)
    doc.scheduleData.taskGroups = doc.scheduleData.taskGroups.map(withoutShowMode)
    doc.documentSettings = {
      ...doc.documentSettings,
      scrollPosition: {
        type: 'fixed',
        leftEdgeDay: '2026-01-05',
        leftEdgeDayOffsetPercent: 0,
        topEdgeTaskGroupId: target.id,
        topEdgeTaskGroupOffsetPercent: 0,
      },
    }
    return doc
  }

  it('the template holds a depth-3 task group whose child has children (premise)', () => {
    expect(target).toBeDefined()
  })

  it('[v] draws the children, answers no RS-30, saves shown through JSON, keeps them while zooming down, and [^^] gives the depth rule back', () => {
    const built = stage(templateDocument())
    for (let step = 0; step < 60 && (built.depth() ?? 5) >= 4; step++) built.key('-', { alt: true })
    const kids = childrenOf(target.id).map((one: any) => one.id)
    const grandKids = kids.flatMap((id: string) => childrenOf(id).map((one: any) => one.id))
    expect(built.depth(), 'premise: the depth-3 task group itself is drawn, its depth-4 children are not').toBe(3)
    expect(built.drawn(), 'premise: the depth-3 task group is drawn').toContain(target.id)
    for (const kid of kids) expect(built.drawn(), 'premise: its children vanished').not.toContain(kid)
    expect(built.title(target.id).canOpenOneLevel, HF_13_OPENABLE_CHILDREN).toBe(true)

    built.press(OPEN_ONE_LEVEL, target.id)
    expect(built.notices(), HF_13_WEIGHT_AGREES).not.toContain(wordsOf('RS-30'))
    expect(built.notices()).toEqual([])
    for (const kid of kids) expect(built.drawn(), 'TD-6: the children are drawn').toContain(kid)
    for (const grand of grandKids) expect(built.drawn(), 'grandchildren stay under zoom').not.toContain(grand)
    for (const kid of kids) expect(built.modeOf(kid), HF_13_BY_T_328).toBe('shown')
    expect(built.title(target.id).canOpenOneLevel, 'HF-13: nothing is left to open, so [v] is thin').toBe(false)

    const decoded = documentFromJson(jsonFromDocument(built.loop.document()))
    expect(decoded.ok, 'the saved document reads back').toBe(true)
    if (decoded.ok) for (const kid of kids) expect(modeAmong((decoded.document.scheduleData as any).taskGroups, kid)).toBe('shown')

    for (let step = 0; step < 60 && (built.depth() ?? 5) >= 2; step++) built.key('-', { alt: true })
    expect(built.depth(), 'premise: down to depth 1').toBe(S_629_FLOOR)
    for (const kid of kids) expect(built.modeOf(kid), 'T-328: a vertical-zoom shrink leaves shown alone').toBe('shown')
    for (const id of [target.id, ...ancestorsOf(target.id), ...kids]) {
      expect(built.drawn(), `TD-6 / TD-7 keep ${byId.get(id).name}`).toContain(id)
    }

    built.press(FOLD_BELOW, target.id)
    for (const kid of kids) expect(built.modeOf(kid), HF_11_BY_T_328).toBe('hiddenUntilZoomIn')
    expect(built.drawn(), 'the depth rule drops the depth-3 task group again').not.toContain(target.id)
    for (const kid of kids) expect(built.drawn()).not.toContain(kid)

    built.undo()
    for (const kid of kids) expect(built.modeOf(kid)).toBe('shown')
    for (const grand of grandKids) expect(built.modeOf(grand)).toBe('automatic')
    for (const kid of kids) expect(built.drawn()).toContain(kid)
  })

  it('[^] (HF-3) on the task group whose children were shown by [v] makes it hidden', () => {
    const built = stage(templateDocument())
    for (let step = 0; step < 60 && (built.depth() ?? 5) >= 4; step++) built.key('-', { alt: true })
    built.press(OPEN_ONE_LEVEL, target.id)
    for (const kid of childrenOf(target.id)) expect(built.modeOf(kid.id)).toBe('shown')
    built.press(HIDE, target.id)
    expect(built.modeOf(target.id), HF_3_BY_T_328).toBe('hidden')
  })
})

describe('HF-13 -- [v] is drawn armed exactly when pressing it does something', () => {
  it('a task group whose children fell to zoom is armed; the press writes shown in one step, draws them, and Ctrl+Z undoes it', () => {
    const built = stage(smallDocument({ depth: 3 }))
    expect(built.drawn()).not.toContain(C1)
    expect(built.title(R).canOpenOneLevel).toBe(true)
    built.press(OPEN_ONE_LEVEL, R)
    expect(built.notices()).toEqual([])
    expect(named(built.drawn())).toEqual(expect.arrayContaining(['C1', 'C2']))
    expect(named(built.withMode('shown')).sort()).toEqual(['C1', 'C2'])
    built.undo()
    expect(built.withMode('shown'), UN_14_ONE_PRESS_ONE_STEP).toEqual([])
    expect(built.drawn()).not.toContain(C1)
  })

  // Why: retired by JDG-3663 (CR-851): no temporarilyExpanded, and a vertical zoom-out writes no show mode to compare against.

  it('all direct children drawn by the depth rule and none hidden -> thin, RS-30 carried unseen (CR-712), no write', () => {
    const built = stage(smallDocument({ depth: 5 }))
    expect(built.drawn()).toEqual(expect.arrayContaining([C1, C2]))
    expect(built.title(R).canOpenOneLevel).toBe(false)
    const before = JSON.stringify(built.groups())
    built.press(OPEN_ONE_LEVEL, R)
    expect(built.notices()).toEqual([])
    expect(JSON.stringify(built.groups())).toBe(before)
    expect(built.modeOf(R)).toBe('automatic')
  })

  it(`${HF_13_WEIGHT_AGREES} -- swept: every drawn title arms [v] exactly when its press writes, and a spent press carries RS-30 unseen (CR-712)`, () => {
    const disagree: string[] = []
    for (const fixture of [
      { depth: 5 },
      { depth: 4 },
      { depth: 2 },
      { depth: 1, shown: [C1, C2] },
      { depth: 4, hiddenUntilZoomIn: [B2a] },
      { depth: 4, hidden: [C1] },
      { depth: 3, shown: [C1, C2] },
      { depth: 3, shown: [R, S] },
      { depth: 3, shown: [G1] },
    ] as Fixture[]) {
      const probe = stage(smallDocument(fixture))
      for (const id of probe.drawn()) {
        const armed = probe.title(id).canOpenOneLevel === true
        const built = stage(smallDocument(fixture))
        const before = JSON.stringify(built.groups())
        built.press(OPEN_ONE_LEVEL, id)
        const acted = JSON.stringify(built.groups()) !== before
        const told = built.notices().includes(wordsOf('RS-30'))
        if (armed !== acted || told) {
          disagree.push(`${JSON.stringify(fixture)} ${NAMES[id]}: armed=${armed} acted=${acted} RS-30=${told}`)
        }
      }
    }
    expect(disagree, HF_13_WEIGHT_AGREES).toEqual([])
  })
})

describe('HF-13 / UN-14 -- [v] writes every value of the press in one step', () => {
  it('children of R hidden until zoom-in become shown after one press; one Ctrl+Z gives hiddenUntilZoomIn back', () => {
    const built = stage(smallDocument({ depth: 5, hiddenUntilZoomIn: [C1, C2] }))
    built.press(OPEN_ONE_LEVEL, R)
    expect(built.modeOf(C1)).toBe('shown')
    expect(built.modeOf(C2)).toBe('shown')
    built.undo()
    expect(built.modeOf(C1)).toBe('hiddenUntilZoomIn')
    expect(built.modeOf(C2)).toBe('hiddenUntilZoomIn')
  })

  it(`${HF_13_BY_T_328} -- a hidden direct child becomes shown with its sibling, and one Ctrl+Z restores both`, () => {
    const built = stage(smallDocument({ depth: 5, hidden: [C1] }))
    const before = built.modes()
    built.press(OPEN_ONE_LEVEL, R)
    expect(built.modeOf(C1)).toBe('shown')
    expect(built.modeOf(C2), 'T-328: every direct child of the pressed task group is written shown').toBe('shown')
    expect(built.modeOf(G1), 'a grandchild is not written').toBe('automatic')
    expect(built.modeOf(R), 'the pressed task group is not written').toBe('automatic')
    built.undo()
    expect(built.modes(), UN_14_ONE_PRESS_ONE_STEP).toEqual(before)
  })
})

describe('HF-2 / HF-10 -- [vv] writes shown below the pressed target', () => {
  it('HF-2 on R whose children are hidden until zoom-in: every task group below R becomes shown, R and task groups elsewhere untouched', () => {
    const fixture: Fixture = { depth: 5, hiddenUntilZoomIn: [C1, C2, S1], shown: [B, B2], hidden: [G1] }
    const built = stage(smallDocument(fixture))
    const before = built.modes()
    built.press(OPEN_ALL_BELOW, R)
    expect(built.notices()).toEqual([])
    expect(built.modes()).toEqual({
      ...before,
      C1: 'shown',
      G1: 'shown',
      C2: 'shown',
    })
    expect(built.modeOf(S1), 'a task group hidden until zoom-in outside the subtree stays').toBe('hiddenUntilZoomIn')
    built.undo()
    expect(built.modes(), UN_14_ONE_PRESS_ONE_STEP).toEqual(before)
  })

  it('HF-10 at the head: every task group becomes shown, hidden and hidden until zoom-in included', () => {
    const built = stage(smallDocument({ depth: 5, hiddenUntilZoomIn: [B2a], shown: [C1, C2], hidden: [G1] }))
    const before = built.modes()
    built.press(HEAD_OPEN_EVERY_TASK_GROUP, null)
    expect(built.notices()).toEqual([])
    expect(built.modes()).toEqual({
      A: 'shown',
      B: 'shown',
      R: 'shown',
      C1: 'shown',
      G1: 'shown',
      C2: 'shown',
      S: 'shown',
      S1: 'shown',
      B2: 'shown',
      B2a: 'shown',
      Z: 'shown',
      Z1: 'shown',
    })
    built.undo()
    expect(built.modes(), UN_14_ONE_PRESS_ONE_STEP).toEqual(before)
  })

  // Why: retired by JDG-3664 (CR-851): the root holds no value, so there is no folded level zero for head [vv] to open.

  // Why: retired by JDG-3663 (CR-851): no temporarilyExpanded; [vv] writes shown, which a vertical zoom-out leaves alone.
})

describe('HF-3 / HF-11 / HF-12 -- [^], [^^] and head [^^] fold what is below', () => {
  const OPENED: Fixture = { depth: 1, shown: [B, B2, R, S, C1, C2, Z1, G1], hidden: [S1] }

  it(`${HF_3_BY_T_328} -- [^] on R: R and every task group below hidden, the ancestors keep theirs`, () => {
    const built = stage(smallDocument(OPENED))
    built.press(HIDE, R)
    expect(built.modes()).toMatchObject({ A: 'automatic', B: 'shown', R: 'hidden', C1: 'hidden', G1: 'hidden', C2: 'hidden', Z: 'automatic', S1: 'hidden' })
  })

  it(`${HF_11_BY_T_328} -- [^^] on R: every task group below hidden until zoom-in, R and the ancestors keep theirs`, () => {
    const built = stage(smallDocument(OPENED))
    built.press(FOLD_BELOW, R)
    expect(built.modes()).toMatchObject({ A: 'automatic', B: 'shown', R: 'shown', C1: 'hiddenUntilZoomIn', G1: 'hiddenUntilZoomIn', C2: 'hiddenUntilZoomIn', Z: 'automatic' })
  })

  it.each([
    ['[^]', HIDE, 'hidden', 'hidden'],
    ['[^^]', FOLD_BELOW, 'automatic', 'hiddenUntilZoomIn'],
  ])('%s on the ancestor A folds everything under it, keeps a hidden task group hidden, and leaves Z', (_name, entry, pressed, below) => {
    const built = stage(smallDocument(OPENED))
    built.press(entry, A)
    const modes = built.modes()
    expect(modes['A']).toBe(pressed)
    for (const id of subtreeOf(A).slice(1)) {
      expect(modes[NAMES[id]!], NAMES[id]).toBe(id === S1 ? 'hidden' : below)
    }
    expect(modes['Z']).toBe('automatic')
    expect(modes['Z1']).toBe('shown')
  })

  it('[^^] on a descendant C1 leaves the children of R shown', () => {
    const built = stage(smallDocument({ depth: 1, shown: [C1, C2, G1] }))
    built.press(FOLD_BELOW, C1)
    expect(built.modeOf(C1)).toBe('shown')
    expect(built.modeOf(C2)).toBe('shown')
    expect(built.modeOf(G1)).toBe('hiddenUntilZoomIn')
  })

  // Why: JDG-3664: no level zero; head [^^] presses the root, so the top level is folded with the rest in the one step.
  it(`${UN_14_ONE_PRESS_ONE_STEP} -- head [^^] folds every task group but hidden, the top level included, in one step`, () => {
    const built = stage(smallDocument(OPENED))
    const before = built.modes()
    built.press(HEAD_FOLD_EVERY_TASK_GROUP, null)
    for (const [name, value] of Object.entries(built.modes())) {
      expect(value, name).toBe(name === 'S1' ? 'hidden' : 'hiddenUntilZoomIn')
    }
    expect(built.drawn()).toEqual([])
    built.undo()
    expect(built.modes()).toEqual(before)
    expect(built.drawn().length).toBeGreaterThan(0)
  })
})

describe('HF-8 / FR-031 / UN-17 -- fit returns every value but hidden to automatic', () => {
  // Why: retired by JDG-3691 (CR-851): CM-72 is a part of the one Fit command, so the alpha two writes with CM-72 / setLevelZeroTreeState are gone.

  // Spec: IMPS-219
  it(`${HF_8_BY_T_328} -- after F every value but hidden is automatic; one Ctrl+Z restores them while the zoom stays new`, () => {
    const built = stage(smallDocument({ depth: 4, shown: [C1, C2, Z1], hiddenUntilZoomIn: [B2a], hidden: [S1] }))
    const before = built.modes()
    built.key('F')
    for (const [name, value] of Object.entries(built.modes())) {
      expect(value, name).toBe(name === 'S1' ? 'hidden' : 'automatic')
    }
    const fittedZoom = JSON.stringify(built.zoom())
    built.undo()
    expect(built.modes(), 'UN-17: the values come back in the same step').toEqual(before)
    expect(JSON.stringify(built.zoom()), 'UN-8: the zoom stays new').toBe(fittedZoom)
  })

  // Why: retired by JDG-3664 (CR-851): the root holds no value, so F has no folded level zero to open.

  // Why: retired by JDG-3691 (CR-851): CM-72 is not offered alone; the Fit case above asserts its values.

  // Why: retired by JDG-3663 (CR-851): the alpha setTaskGroupTreeState payload is gone; the presses above assert each show-mode write.
})

describe('HF-16 -- head [v] shows the top level and writes nothing below it', () => {
  it('head [^^] then head [v] brings the top level back and leaves every task group below hidden until zoom-in', () => {
    const built = stage(smallDocument({ depth: 5 }))
    built.press(HEAD_FOLD_EVERY_TASK_GROUP, null)
    built.press(HEAD_OPEN_ONE_LEVEL, null)
    expect(built.drawn()).toEqual(expect.arrayContaining([A, Z]))
    expect(named(built.withMode('shown')).sort()).toEqual(['A', 'Z'])
    for (const id of ALL.filter((one) => one !== A && one !== Z)) expect(built.modeOf(id), NAMES[id]).toBe('hiddenUntilZoomIn')
  })

  it('head [v] turns a hidden top-level task group into shown (T-328 expandOneLevelPressed on the root)', () => {
    const built = stage(smallDocument({ depth: 5, hidden: [Z], hiddenUntilZoomIn: [A] }))
    built.press(HEAD_OPEN_ONE_LEVEL, null)
    expect(built.modeOf(A)).toBe('shown')
    expect(built.modeOf(Z)).toBe('shown')
    expect(built.drawn()).toContain(Z)
  })
})

describe('FR-029 -- a thin press writes nothing', () => {
  it('HF-2: [vv] over task groups dropped by zoom only is armed now (T-329) and draws them', () => {
    const built = stage(smallDocument({ depth: 4 }))
    expect(built.drawn(), 'premise: G1 fell to zoom').not.toContain(G1)
    built.press(OPEN_ALL_BELOW, R)
    expect(built.notices()).toEqual([])
    expect(built.drawn()).toContain(G1)
    expect(named(built.withMode('shown')).sort()).toEqual(['C1', 'C2', 'G1'])
  })

  it('HF-2: [vv] whose descendants are all drawn is thin, answers RS-28 and writes nothing', () => {
    const built = stage(smallDocument({ depth: 5 }))
    const before = JSON.stringify(built.groups())
    built.press(OPEN_ALL_BELOW, R)
    expect(built.notices()).toEqual([])
    expect(JSON.stringify(built.groups())).toBe(before)
  })

  it('HF-13: a thin [v] on a leaf writes nothing', () => {
    const built = stage(smallDocument({ depth: 5 }))
    built.press(OPEN_ONE_LEVEL, C2)
    expect(built.notices()).toEqual([])
    expect(built.withMode('shown')).toEqual([])
    expect(built.modeOf(C2)).toBe('automatic')
  })
})

describe(`FR-018 -- ${FR_018_ONLY_T_328}`, () => {
  it('a vertical-zoom shrink writes no show mode (JDG-3663): shown stays; Ctrl+Z gives the same values and keeps the new zoom', () => {
    const built = stage(smallDocument({ depth: 4, shown: [C1, C2, Z1, B2a, G1] }))
    const before = built.modes()
    built.key('-', { alt: true })
    const shrunk = JSON.stringify(built.zoom())
    expect(built.depth()).toBeLessThan(4)
    expect(built.modes(), 'T-328: no show-mode event on a shrink').toEqual(before)
    expect(named(built.withMode('shown')).sort()).toEqual(['B2a', 'C1', 'C2', 'G1', 'Z1'])
    built.undo()
    expect(built.modes(), 'UN-14: no tree write to take back').toEqual(before)
    expect(JSON.stringify(built.zoom()), 'UN-8: the zoom is no step').toBe(shrunk)
  })

  it('an enlarge leaves every value alone', () => {
    const built = stage(smallDocument({ depth: 4, shown: [C1, C2, Z1, B2a] }))
    const before = built.modes()
    const zoomBefore = JSON.stringify(built.zoom())
    built.key('+', { alt: true })
    built.key('+', { alt: true })
    expect(JSON.stringify(built.zoom())).not.toBe(zoomBefore)
    expect(built.modes()).toEqual(before)
  })

  // Why: JDG-3684: the command carries the new task group's show mode; absent reads automatic (the screen's HF-14 writes shown).
  it('createTaskGroup with no show mode adds an automatic task group (CM-26, AT-153), and the others keep theirs', () => {
    const doc = smallDocument({ depth: 4, shown: [C1, C2] })
    const fresh = 'bbbbbbbb-0000-4000-8000-000000000001'
    const result = editTaskGroup(
      doc as any,
      { type: 'createTaskGroup', id: fresh, parentTaskGroupId: R, name: 'New', siblingIndex: 99 },
      'Task group',
    )
    expect(result.ok).toBe(true)
    if (!result.ok) return
    const groups = (result.document.scheduleData as any).taskGroups
    expect(modeAmong(groups, fresh)).toBe('automatic')
    expect(groups.filter((one: any) => one.showMode === 'shown').map((one: any) => one.id)).toEqual([C1, C2])
  })

  it('moveTaskGroup keeps the moved task group value and every other', () => {
    const doc = smallDocument({ depth: 4, shown: [C1, C2, G1] })
    const result = editTaskGroup(doc as any, { type: 'moveTaskGroup', taskGroupId: C1, parentTaskGroupId: S, siblingIndex: 99 }, 'Task group')
    expect(result.ok).toBe(true)
    if (!result.ok) return
    const groups = (result.document.scheduleData as any).taskGroups
    expect(named(groups.filter((one: any) => one.showMode === 'shown').map((one: any) => one.id)).sort()).toEqual(['C1', 'C2', 'G1'])
  })

  // Why: only the originals are asserted here; a copy takes the command's root value and its sources' values (JDG-3684).
  it('a pasted subtree leaves the values of the originals alone', () => {
    const doc = smallDocument({ depth: 4, shown: [C1, C2, G1] })
    const newIds: Record<string, string> = {}
    subtreeOf(R).forEach((id, index) => {
      newIds[id] = `cccccccc-0000-4000-8000-00000000000${index}`
    })
    const result = editTaskGroup(
      doc as any,
      { type: 'pasteTaskGroupSubtree', sourceTaskGroupId: R, parentTaskGroupId: B2, newTaskGroupIdBySourceTaskGroupId: newIds },
      'Task group',
    )
    expect(result.ok).toBe(true)
    if (!result.ok) return
    const groups = (result.document.scheduleData as any).taskGroups
    for (const copy of Object.values(newIds)) expect(SHOW_MODES, copy).toContain(modeAmong(groups, copy))
    const originals = groups.filter((one: any) => ALL.includes(one.id))
    expect(modesOf(originals)).toEqual(modesOf(doc.scheduleData.taskGroups))
  })
})

describe('AT-153 -- saved in the document, optional in the schema, not exported', () => {
  // Why: JDG-3684 / the beta schema: showMode may be left out (it reads automatic); a null, an unknown value and an extra column are refused.
  it('the schema takes a TaskGroup with each show mode or none, and rejects a null one, an unknown value and a column it does not define', () => {
    const taskGroup = smallDocument({ depth: 5 }).scheduleData.taskGroups[0]
    expect(validateEntity('TaskGroup', taskGroup).valid).toBe(true)
    for (const value of SHOW_MODES) expect(validateEntity('TaskGroup', { ...taskGroup, showMode: value }).valid, value).toBe(true)
    expect(validateEntity('TaskGroup', withoutShowMode(taskGroup)).valid).toBe(true)
    expect(validateEntity('TaskGroup', { ...taskGroup, showMode: null }).valid).toBe(false)
    expect(validateEntity('TaskGroup', { ...taskGroup, showMode: 'open' }).valid).toBe(false)
    expect(validateEntity('TaskGroup', { ...taskGroup, keptOpen: true }).valid).toBe(false)
  })

  it('a JSON round trip keeps every value, and no level zero value is written (JDG-3664)', () => {
    const doc = smallDocument({ depth: 5, shown: [C1, C2], hiddenUntilZoomIn: [B2a], hidden: [S1] })
    const decoded = documentFromJson(jsonFromDocument(doc as any))
    expect(decoded.ok).toBe(true)
    if (!decoded.ok) return
    expect(modesOf((decoded.document.scheduleData as any).taskGroups)).toEqual(modesOf(doc.scheduleData.taskGroups))
    expect(decoded.document.documentSettings as any).not.toHaveProperty('levelZeroTreeState')
  })

  it('the MSPDI export carries no showMode, and the values do not change its text', () => {
    const plain = mspdiFromDocument(smallDocument({ depth: 5 }) as any, LAST_SAVED_AT).text
    const opened = mspdiFromDocument(smallDocument({ depth: 5, shown: ALL }) as any, LAST_SAVED_AT).text
    expect(opened).not.toMatch(/showMode|hiddenUntilZoomIn|treeState/i)
    expect(opened).toBe(plain)
  })
})

describe(`FR-016 -- ${FR_016_TALLEST_AMONG_DRAWN}`, () => {
  const FULL_HD = { width: 1920, height: 1080, appHeaderHeight: 56, scrollbarThickness: 17 }

  function ceilingOf(doc: Record<string, any>): number {
    const settings = doc.documentSettings
    const regions = regionsFromScreen({ ...FULL_HD, propertyPanelWidth: 0 }, settings)
    const layout = layoutFromSchedule(doc.scheduleData, settings, regions)
    return taskGroupBandCeilingOf({
      document: doc,
      layout,
      geometry: geometryFromLayout(doc.scheduleData, settings, layout, regions, emptySelection(), null),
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
    } as any)
  }

  // Why: alpha's parent state of the dense task group is beta's show mode on it and its siblings (shown on each child, JDG-3663);
  // depth 3 keeps the depth-4 dense task group out of the automatic picture, as the alpha zoom below the depth-4 threshold did.
  function deepDenseDocument(childMode: 'automatic' | 'shown'): Record<string, any> {
    const doc = structuredClone(TEMPLATE)
    const groups = doc.scheduleData.taskGroups
    const byId = new Map<string, any>(groups.map((one: any) => [one.id, one]))
    const depthOf = (one: any): number => (one.parentTaskGroupId === undefined ? 1 : 1 + depthOf(byId.get(one.parentTaskGroupId)))
    const deep = groups.find((one: any) => depthOf(one) === 4)
    doc.scheduleData.taskGroups = groups.map((one: any) => {
      const bare = withoutShowMode(one)
      return one.parentTaskGroupId === deep.parentTaskGroupId && childMode === 'shown' ? { ...bare, showMode: 'shown' } : bare
    })
    doc.scheduleData.tasks = doc.scheduleData.tasks.map((one: any) => ({ ...one, grs: { ...one.grs, taskGroupId: deep.id } }))
    doc.documentSettings = {
      ...doc.documentSettings,
      scrollPosition: {
        type: 'fixed',
        leftEdgeDay: '2026-01-05',
        leftEdgeDayOffsetPercent: 0,
        topEdgeTaskGroupId: groups[0].id,
        topEdgeTaskGroupOffsetPercent: 0,
      },
      verticalZoom: { ratio: S_76_FLOOR, automaticallyShownDepth: 3 },
    }
    return doc
  }

  it('the dense task group drawn because it is shown lowers the ceiling below the automatic one', () => {
    const unopened = ceilingOf(deepDenseDocument('automatic'))
    const opened = ceilingOf(deepDenseDocument('shown'))
    expect(unopened, 'premise: the automatic ceiling is above the lower end').toBeGreaterThan(S_54)
    expect(opened, FR_016_TALLEST_AMONG_DRAWN).toBeLessThan(unopened)
  })
})
