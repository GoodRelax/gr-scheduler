// File: cr-913-scn-168-172-the-head-expands-and-collapses-every-task-group-one-level.test: CR-913 Feature (SCN-168 to SCN-172): the head's Expand All One Level (IC-172) and Collapse All One Level (IC-173) move every branch one level (HR-9, HR-10, HF-22, HF-23).

import { afterEach, describe, expect, it } from 'vitest'

import { COLLAPSE_ALL_ONE_LEVEL_CHOOSES_LEVEL_ZERO } from '../../src/entity/layout-engine/schedule-layout/group-level-of-detail'
import { REQUIREMENTS, shell, taskGroupDocument, type ShellBench, type TaskGroupSeed } from '../unit/cr-541-stage'

const PANEL = 'Task Group Panel'
const EXPAND_ALL_ONE_LEVEL = 'IC-172'
const COLLAPSE_ALL_ONE_LEVEL = 'IC-173'
const UNDO = 'IC-5'

const HR_9_CHOOSES =
  'すべてを 1 階層展開を押したとき、`GRS` は、段 0 と木で描くタスクグループのうち、子を 1 つ以上持ち、木で描く子を 1 つも持たない物を選び、選んだ物のそれぞれに `HR-7` を行うこと'
const HR_9_NO_PIN =
  '`GRS` は、「木で描くタスクグループ」を、`FR-018` の 表 T-329 の `TD-1` 〜 `TD-7` を、どのタスクグループもピン止めしていないものとして当てたときに描くタスクグループとすること。'
const HR_10_CHOOSES =
  'すべてを 1 階層折りたたみを押したとき、`GRS` は、段 0 と木で描くタスクグループ（`HR-9` の定め）のうち、木で描く子を 1 つ以上持ち、木で描く子のどれも木で描く子を持たない物を選び、選んだ物のそれぞれに `HR-4` を行うこと'
const HR_10_LEVEL_ZERO = '選んだ物が段 0 のとき、`GRS` は、`HR-2` と同じく最上位のタスクグループも折りたたむこと'
const HF_22_ONE_UNDO = '`GRS` は、`HF-22` の 1 回の押しの書き込みを、選んだ物の数によらず「元に戻す」の 1 段とすること（表 T-027 の `UN-14`）。'
const HF_22_STILL = '`HF-22` のボタンを押したとき、`GRS` は、倍率も表示位置も動かさないこと。'
const HF_22_FAINT_WRITES_NOTHING = '`HF-22` のボタンが薄い間にボタンを押したとき、`GRS` は、タスクグループの値を書き換えないこと。'
const HF_22_FAINT_BY_PINS =
  '`HR-9` が選ぶどの物も、子がみなピン止めのタスクグループで、ピン止めでもう描いているとき（表 T-329 の `TD-2`・`TD-3`）である。'

// Why: deeper than any tree here, so only a person's fold, a retract or a pin decides what is drawn.
const EVERY_LEVEL_DEEP = { verticalZoom: { ratio: 1, automaticallyShownDepth: 5 } }
const ONE_LEVEL_DEEP = { verticalZoom: { ratio: 1, automaticallyShownDepth: 1 } }

type ShowMode = NonNullable<TaskGroupSeed['showMode']>

interface Row {
  readonly name: string
  readonly parent: string | null
  readonly showMode?: ShowMode
}

const benches: ShellBench[] = []
afterEach(() => {
  for (const bench of benches.splice(0, benches.length)) bench.restore()
})

// Why: the name stands for the id too, so a scene reads as the tree figure of BGQA82 reads.
function benchOf(rows: readonly Row[], settings: Record<string, unknown> = EVERY_LEVEL_DEEP): ShellBench {
  const seeds = rows.map((row): TaskGroupSeed => ({
    id: row.name,
    parentId: row.parent,
    ...(row.showMode === undefined ? {} : { showMode: row.showMode }),
  }))
  const document = taskGroupDocument(seeds, settings)
  for (const taskGroup of document.scheduleData.taskGroups) taskGroup.name = taskGroup.id
  const bench = shell(document)
  benches.push(bench)
  return bench
}

const drawnNames = (bench: ShellBench): readonly string[] =>
  bench.last().taskGroupPanel.titles.map((title) => title.wholeLabel ?? '')
const showModes = (bench: ShellBench): Record<string, string> =>
  Object.fromEntries(bench.groups().map((taskGroup: any) => [taskGroup.id, taskGroup.showMode ?? 'automatic']))
const viewSettings = (bench: ShellBench): string => {
  const settings = bench.loop.document().documentSettings as Record<string, unknown>
  return JSON.stringify([settings['verticalZoom'], settings['timeZoom'], settings['scrollPosition']])
}
const press = (bench: ShellBench, entry: string): void => bench.press(PANEL, entry, null)

// Why: a person's fold of X writes hiddenUntilZoomIn on everything below X (HR-4, HR-1a).
const FOLDED: ShowMode = 'hiddenUntilZoomIn'

// Spec: SCN-168, SCN-169, SCN-170, SCN-171, SCN-172, HR-9, HR-10, HF-22, HF-23, IC-172, IC-173
describe('CR-913 -- the manuscript these cases are driven by', () => {
  it('HR-9, HR-10, HF-22 still say what the press chooses, that pins are not counted, and one undo step', () => {
    const clauses = [HR_9_CHOOSES, HR_9_NO_PIN, HR_10_CHOOSES, HR_10_LEVEL_ZERO, HF_22_ONE_UNDO, HF_22_STILL]
    for (const clause of [...clauses, HF_22_FAINT_WRITES_NOTHING, HF_22_FAINT_BY_PINS]) {
      expect(REQUIREMENTS).toContain(clause)
    }
  })
})

describe('Scenario: SCN-168 every task group one level open, one level folded, and one undo back', () => {
  const rows: readonly Row[] = [
    { name: '企画', parent: null },
    { name: '企画書', parent: '企画', showMode: FOLDED },
    { name: '設計', parent: null },
    { name: '画面', parent: '設計' },
    { name: '一覧画面', parent: '画面', showMode: FOLDED },
    { name: '運用', parent: null },
  ]

  it('Given 企画 and 画面 folded, When HF-22 is pressed, Then all six are drawn and the zoom and the scroll stay', () => {
    const bench = benchOf(rows)
    expect(drawnNames(bench), 'precondition').toEqual(['企画', '設計', '画面', '運用'])
    const before = viewSettings(bench)
    press(bench, EXPAND_ALL_ONE_LEVEL)
    expect(drawnNames(bench)).toEqual(['企画', '企画書', '設計', '画面', '一覧画面', '運用'])
    expect(viewSettings(bench)).toBe(before)
  })

  it('When HF-23 is pressed next, Then 企画書 and 一覧画面 are hidden; When undo is pressed once, Then all six are back', () => {
    const bench = benchOf(rows)
    press(bench, EXPAND_ALL_ONE_LEVEL)
    press(bench, COLLAPSE_ALL_ONE_LEVEL)
    expect(drawnNames(bench)).toEqual(['企画', '設計', '画面', '運用'])
    press(bench, UNDO)
    expect(drawnNames(bench)).toEqual(['企画', '企画書', '設計', '画面', '一覧画面', '運用'])
  })

  it('HF-22 / UN-14: one undo takes back the whole press though it opened two task groups', () => {
    const bench = benchOf(rows)
    const before = showModes(bench)
    press(bench, EXPAND_ALL_ONE_LEVEL)
    press(bench, UNDO)
    expect(showModes(bench)).toEqual(before)
  })
})

describe('Scenario: SCN-169 branches of different depth under one task group', () => {
  const rows: readonly Row[] = [
    { name: '開発', parent: null },
    { name: '機能 A', parent: '開発' },
    { name: '作業 A1', parent: '機能 A' },
    { name: '機能 B', parent: '開発' },
    { name: '作業 B1', parent: '機能 B', showMode: FOLDED },
  ]

  it('When HF-23 is pressed, Then only the deepest drawn level goes; When HF-22 is pressed, Then both leaves are drawn', () => {
    const bench = benchOf(rows)
    expect(drawnNames(bench), 'precondition').toEqual(['開発', '機能 A', '作業 A1', '機能 B'])
    press(bench, COLLAPSE_ALL_ONE_LEVEL)
    expect(drawnNames(bench)).toEqual(['開発', '機能 A', '機能 B'])
    press(bench, EXPAND_ALL_ONE_LEVEL)
    expect(drawnNames(bench)).toEqual(['開発', '機能 A', '作業 A1', '機能 B', '作業 B1'])
  })
})

describe('Scenario: SCN-170 with only the top task groups drawn, HF-23 folds the top too and the head shows the count', () => {
  const rows: readonly Row[] = [
    { name: '企画', parent: null },
    { name: '企画書', parent: '企画', showMode: FOLDED },
    { name: '設計', parent: null },
    { name: '画面', parent: '設計', showMode: FOLDED },
  ]

  it('the switch is set as HR-10 says (BGQA82 question 1, example 3, answer a)', () => {
    expect(COLLAPSE_ALL_ONE_LEVEL_CHOOSES_LEVEL_ZERO).toBe(true)
  })

  it('When HF-23 is pressed, Then none is drawn, HF-12 counts 4 and HF-23 is faint; When HF-22 is pressed, Then the top comes back alone', () => {
    const bench = benchOf(rows)
    expect(bench.last().taskGroupPanel.canCollapseAllOneLevel, 'precondition: HF-23 is armed').toBe(true)
    press(bench, COLLAPSE_ALL_ONE_LEVEL)
    expect(drawnNames(bench)).toEqual([])
    expect(bench.last().taskGroupPanel.foldedTaskGroupCount).toBe(4)
    expect(bench.last().taskGroupPanel.canCollapseAllOneLevel).toBe(false)
    press(bench, EXPAND_ALL_ONE_LEVEL)
    expect(drawnNames(bench)).toEqual(['企画', '設計'])
  })

  it('HF-23: pressed while faint, it writes no value (the HF-22 rule HF-23 shares)', () => {
    const bench = benchOf(rows)
    press(bench, COLLAPSE_ALL_ONE_LEVEL)
    const folded = showModes(bench)
    press(bench, COLLAPSE_ALL_ONE_LEVEL)
    expect(showModes(bench)).toEqual(folded)
  })
})

describe('Scenario: SCN-171 a retracted child stays retracted while a sibling is drawn', () => {
  it('Given 帳票 retracted into 設計 and 画面 drawn, When the head is read, Then HF-22 is faint; When it is pressed, Then no value is written', () => {
    const bench = benchOf([
      { name: '設計', parent: null },
      { name: '画面', parent: '設計' },
      { name: '帳票', parent: '設計', showMode: 'hidden' },
    ])
    expect(bench.last().taskGroupPanel.canExpandAllOneLevel).toBe(false)
    const before = showModes(bench)
    press(bench, EXPAND_ALL_ONE_LEVEL)
    expect(showModes(bench)).toEqual(before)
    expect(drawnNames(bench)).toEqual(['設計', '画面'])
  })

  it('Given every child of 設計 retracted, When HF-22 is pressed, Then HR-7 brings them back, as 設計 own expand one level does', () => {
    const bench = benchOf([
      { name: '設計', parent: null },
      { name: '画面', parent: '設計', showMode: 'hidden' },
      { name: '帳票', parent: '設計', showMode: 'hidden' },
    ])
    expect(bench.last().taskGroupPanel.canExpandAllOneLevel).toBe(true)
    press(bench, EXPAND_ALL_ONE_LEVEL)
    expect(drawnNames(bench)).toEqual(['設計', '画面', '帳票'])
  })
})

// Why: the four tree figures of BGQA82 question 1, as drawn there: the rows before, after [>] and after [<].
describe('BGQA82 question 1 -- the tree figures, example by example', () => {
  it('example 1 (the owner case): [>] opens A and B1 at once; [<] next hides A1 and B1a and gives the first picture back', () => {
    const bench = benchOf([
      { name: 'A', parent: null },
      { name: 'A1', parent: 'A', showMode: FOLDED },
      { name: 'B', parent: null },
      { name: 'B1', parent: 'B' },
      { name: 'B1a', parent: 'B1', showMode: FOLDED },
      { name: 'C', parent: null },
    ])
    expect(drawnNames(bench), 'before').toEqual(['A', 'B', 'B1', 'C'])
    press(bench, EXPAND_ALL_ONE_LEVEL)
    expect(drawnNames(bench), 'after [>]').toEqual(['A', 'A1', 'B', 'B1', 'B1a', 'C'])
    press(bench, COLLAPSE_ALL_ONE_LEVEL)
    expect(drawnNames(bench), 'after [<]').toEqual(['A', 'B', 'B1', 'C'])
  })

  const example2: readonly Row[] = [
    { name: '開発', parent: null },
    { name: '機能A', parent: '開発' },
    { name: '部品A1', parent: '機能A' },
    { name: '細目A1a', parent: '部品A1', showMode: FOLDED },
    { name: '機能B', parent: '開発' },
    { name: '部品B1', parent: '機能B', showMode: FOLDED },
  ]

  it('example 2: [>] draws 細目A1a and 部品B1 at once, each branch one below its deepest drawn level', () => {
    const bench = benchOf(example2)
    expect(drawnNames(bench), 'before').toEqual(['開発', '機能A', '部品A1', '機能B'])
    press(bench, EXPAND_ALL_ONE_LEVEL)
    expect(drawnNames(bench)).toEqual(['開発', '機能A', '部品A1', '細目A1a', '機能B', '部品B1'])
  })

  it('example 2 (the owner check of round 2): [>] and then [<] give the first picture back, with 機能A still open', () => {
    const bench = benchOf(example2)
    press(bench, EXPAND_ALL_ONE_LEVEL)
    press(bench, COLLAPSE_ALL_ONE_LEVEL)
    expect(drawnNames(bench)).toEqual(['開発', '機能A', '部品A1', '機能B'])
  })

  it('example 2: [<] from the first picture hides 部品A1 only; 機能B is folded already and stays', () => {
    const bench = benchOf(example2)
    press(bench, COLLAPSE_ALL_ONE_LEVEL)
    expect(drawnNames(bench)).toEqual(['開発', '機能A', '機能B'])
  })

  it('example 3: [<] with only the top drawn folds the top as [^^] does; [>] next brings the top back as [v] does', () => {
    const bench = benchOf([
      { name: '企画', parent: null },
      { name: '企画書', parent: '企画', showMode: FOLDED },
      { name: '設計', parent: null },
      { name: '画面', parent: '設計', showMode: FOLDED },
    ])
    expect(drawnNames(bench), 'before').toEqual(['企画', '設計'])
    press(bench, COLLAPSE_ALL_ONE_LEVEL)
    expect(drawnNames(bench), 'after [<]').toEqual([])
    expect(bench.last().taskGroupPanel.foldedTaskGroupCount).toBe(4)
    press(bench, EXPAND_ALL_ONE_LEVEL)
    expect(drawnNames(bench), 'after [>]').toEqual(['企画', '設計'])
  })

  it('example 4 / SCN-172: [>] leaves 企画 (its child has no child) and opens 設計; [<] next folds both, and one undo comes back', () => {
    const bench = benchOf([
      { name: '企画', parent: null },
      { name: '企画書', parent: '企画' },
      { name: '設計', parent: null },
      { name: '画面', parent: '設計', showMode: FOLDED },
    ])
    expect(drawnNames(bench), 'before').toEqual(['企画', '企画書', '設計'])
    press(bench, EXPAND_ALL_ONE_LEVEL)
    expect(drawnNames(bench), 'after [>]').toEqual(['企画', '企画書', '設計', '画面'])
    press(bench, COLLAPSE_ALL_ONE_LEVEL)
    expect(drawnNames(bench), 'after [<]').toEqual(['企画', '設計'])
    press(bench, UNDO)
    expect(drawnNames(bench), 'one undo').toEqual(['企画', '企画書', '設計', '画面'])
  })
})

describe('HR-9: a pin is not counted when the press chooses its targets', () => {
  const rows: readonly Row[] = [
    { name: 'A', parent: null },
    { name: 'A1', parent: 'A', showMode: FOLDED },
    { name: 'A1a', parent: 'A1', showMode: FOLDED },
    { name: 'B', parent: null },
    { name: 'B1', parent: 'B', showMode: FOLDED },
  ]

  it.each([
    ['HF-22', EXPAND_ALL_ONE_LEVEL],
    ['HF-23', COLLAPSE_ALL_ONE_LEVEL],
  ])('%s writes the same values with the deep row A1a pinned as with no pin', (_, entry) => {
    const plain = benchOf(rows)
    press(plain, entry)
    const pinned = benchOf(rows, { ...EVERY_LEVEL_DEEP, pinnedTaskGroupIds: ['A1a'] })
    press(pinned, entry)
    expect(showModes(pinned)).toEqual(showModes(plain))
  })

  it('the pinned row is still drawn after HF-23 (TD-2, TD-3)', () => {
    const bench = benchOf(rows, { ...EVERY_LEVEL_DEEP, pinnedTaskGroupIds: ['A1a'] })
    press(bench, COLLAPSE_ALL_ONE_LEVEL)
    expect(bench.last().taskGroupPanel.pinnedTitles.map((title) => title.taskGroupId)).toEqual(['A1a'])
  })
})

describe('HF-22: faint when every child of every chosen task group is pinned and drawn by the pin', () => {
  it('Given 設計 folded and its only child 画面 pinned, Then HR-9 chooses 設計 but HF-22 is faint, and a press writes nothing', () => {
    const bench = benchOf(
      [
        { name: '設計', parent: null },
        { name: '画面', parent: '設計', showMode: FOLDED },
      ],
      { ...EVERY_LEVEL_DEEP, pinnedTaskGroupIds: ['画面'] },
    )
    expect(bench.last().taskGroupPanel.canExpandAllOneLevel).toBe(false)
    const before = showModes(bench)
    press(bench, EXPAND_ALL_ONE_LEVEL)
    expect(showModes(bench)).toEqual(before)
  })
})

describe('HR-9 / HR-10: a level the vertical zoom leaves out counts as not drawn', () => {
  const rows: readonly Row[] = [
    { name: 'A', parent: null },
    { name: 'A1', parent: 'A' },
    { name: 'A1a', parent: 'A1' },
    { name: 'B', parent: null },
    { name: 'B1', parent: 'B' },
  ]

  it('Given the zoom draws one level, When HF-22 is pressed, Then A1 and B1 are drawn by their own value (TD-6), not by the zoom', () => {
    const bench = benchOf(rows, ONE_LEVEL_DEEP)
    expect(drawnNames(bench), 'precondition').toEqual(['A', 'B'])
    press(bench, EXPAND_ALL_ONE_LEVEL)
    expect(drawnNames(bench)).toEqual(['A', 'A1', 'B', 'B1'])
    expect(showModes(bench)).toMatchObject({ A1: 'shown', B1: 'shown', A1a: 'automatic' })
  })

  it('When HF-23 is pressed next, Then A1 and B1 take hiddenUntilZoomIn, so a vertical zoom in draws them again', () => {
    const bench = benchOf(rows, ONE_LEVEL_DEEP)
    press(bench, EXPAND_ALL_ONE_LEVEL)
    press(bench, COLLAPSE_ALL_ONE_LEVEL)
    expect(drawnNames(bench)).toEqual(['A', 'B'])
    expect(showModes(bench)).toMatchObject({ A1: FOLDED, A1a: FOLDED, B1: FOLDED })
  })
})

describe('HF-22 / HF-23: the drawn shade says whether the press changes anything (IMPS-1980)', () => {
  const SHOW_MODES: readonly ShowMode[] = ['automatic', 'shown', 'hidden', 'hiddenUntilZoomIn']
  // Why: a root with a child and a grandchild beside a second top task group with one child, under every value of
  // the three lower rows, with no pin and with the grandchild pinned.
  const cases = SHOW_MODES.flatMap((a1) =>
    SHOW_MODES.flatMap((a1a) =>
      SHOW_MODES.flatMap((b1) =>
        [[], ['A1a']].map((pins) => ({ a1, a1a, b1, pins }) as const),
      ),
    ),
  )

  it.each([
    ['HF-22', EXPAND_ALL_ONE_LEVEL, 'canExpandAllOneLevel'],
    ['HF-23', COLLAPSE_ALL_ONE_LEVEL, 'canCollapseAllOneLevel'],
  ] as const)('%s is drawn dark exactly when pressing it changes what is drawn', (_, entry, arming) => {
    const mismatches: string[] = []
    for (const one of cases) {
      const bench = benchOf(
        [
          { name: 'A', parent: null },
          { name: 'A1', parent: 'A', showMode: one.a1 },
          { name: 'A1a', parent: 'A1', showMode: one.a1a },
          { name: 'B', parent: null },
          { name: 'B1', parent: 'B', showMode: one.b1 },
        ],
        { ...EVERY_LEVEL_DEEP, pinnedTaskGroupIds: one.pins },
      )
      const panel = bench.last().taskGroupPanel
      const isDark = panel[arming] !== false
      const before = JSON.stringify([...panel.pinnedTitles, ...panel.titles].map((title) => title.taskGroupId).sort())
      press(bench, entry)
      const after = bench.last().taskGroupPanel
      const drawnAfter = JSON.stringify([...after.pinnedTitles, ...after.titles].map((title) => title.taskGroupId).sort())
      if (isDark !== (before !== drawnAfter)) mismatches.push(JSON.stringify(one))
      bench.restore()
    }
    expect(mismatches).toEqual([])
  })
})
