// File: cr-439-task-group-panel-controls-and-pins.test: Pins what the spec asks of the Task Group Panel the DOM surface draws (CR-439).

import { readRepoFile } from '../spec-files'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import type {
  TaskGroupTitle,
  TaskGroupPanel,
  ScreenView,
} from '../../src/adapter/screen-renderer/screen-renderer'
import {
  domScreenSurface,
  type ScreenTheme,
} from '../../src/framework/dom-screen-surface/dom-screen-surface'
import {
  byRole,
  descendants,
  FakeElement,
  iconEntry,
  oneByRole,
  paintedColor,
  selfAndDescendants,
  stage,
  styleMap,
  wiringOf,
  type Stage,
} from '../fixtures/fake-browser'
import { bare, specTable, unbroken } from '../contract/spec-table'

const REQUIREMENTS = unbroken(
  readRepoFile(join(process.cwd(), 'docs', 'spec', '01-04-requirements.md'), 'utf8'),
)

function rowOf(table: string, id: string) {
  const found = specTable(table).rows.find((one) => one.id === id)
  if (found === undefined) throw new Error(`table ${table} has no row ${id}`)
  return found
}

const rowText = (table: string, id: string): string => unbroken(rowOf(table, id).cells.join(' '))
const englishName = (id: string): string => bare(rowOf('T-103', id).by['確定名（英）'] ?? '')

const HF_10_ORDER =
  '`GRS` は、頭の並びを、左から すべて折りたたむ・1 階層展開する・すべて展開する・すべてを 1 階層折りたたむ・すべてを 1 階層展開する・足す・すべて消すの順に、1 行に並べること。'
const HF_10_NOT_TWO_TIERS =
  '2 段に積まないのは、パネルの頭の高さが 2 段に足りない倍率で、下の段のボタンが隠れて押せなくなるからである。'
const HF_20_LAST = '並びの最後、`HF-17`（最も浅い段へ足す）の右隣である。'
const HF_12_COUNT = '描かれるタスクグループが 0 になったとき、`GRS` は、頭にいまいくつのタスクグループを折りたたみ込んでいるかを示すこと。'
const HF_18_COUNT = '配下に折りたたみ込んでいるタスクグループがあるとき、`GRS` は、折りたたみ込んでいるタスクグループの数をタスクグループに示すこと。'
const HF_2_FAINT = '`GRS` は、`Expand Below Button` を、押しても何も変わらないときだけ `FR-029` に従って薄く描くこと。'
const HF_2_ARMED = '押したタスクグループの配下に、折りたたまれているタスクグループ（`IMPS-1979`）が 1 つでもあるとき、`GRS` は、`Expand Below Button` の押しが何かを変えると判ずること'
const HF_6_KEEP_PLACE = '`GRS` は、ボタンを描かないあいだも、確保する場所を変えないこと（規則と理由は `FR-085` が持つ）。'
const HF_6_PIN = 'タスクグループをピン止めしている間、`GRS` は、ピン止めしているタスクグループの `IC-60` を、ポインターが乗っていなくても描くこと（`HF-6` の唯一の例外）。'
const HF_15_MARK = '`GRS` は、掴み代の印を、縦に並べた 2 本の三点リーダ（`⋮⋮` U+22EE を 2 つ）とすること。'
const FR_098_ONCE = '`GRS` は、ピン止めしたタスクグループを本来の縦位置にも描かないこと'
const FR_029_NOT_DISABLED = '`GRS` は、薄く描いた入口を、宿主の意味で無効にしないこと。'

const TASK_GROUP_PANEL = englishName('U-22')
const TASK_GROUP_EXPANDER = englishName('U-47')
const TASK_GROUP_PIN = englishName('U-48')

// Spec: T-109, HF-20
// Why: IC-106 shares its authority column (FR-032) with IC-82; only its entrance column names HF-20.
function iconFor(hfRow: string): string {
  const onPanel = specTable('T-109').rows.filter((one) => (one.by['面'] ?? '').includes('Task Group Panel'))
  const byAuthority = onPanel.filter((one) => (one.by['正'] ?? '').includes(`\`${hfRow}\``))
  const found =
    byAuthority.length > 0
      ? byAuthority
      : onPanel.filter((one) => (one.by['何の入口か'] ?? '').includes(`\`${hfRow}\``))
  if (found.length !== 1) {
    throw new Error(`table T-109 has ${found.length} Task Group Panel entrances for ${hfRow}, not one`)
  }
  return (found[0] as { id: string }).id
}

const HEAD_RULES = ['HF-12', 'HF-16', 'HF-10', 'HF-23', 'HF-22', 'HF-17', 'HF-20'] as const

const headEntrances = (built: Stage, icons: readonly string[]): FakeElement[] =>
  descendants(oneByRole(built.root(), TASK_GROUP_PANEL)).filter((one) =>
    icons.includes(one.getAttribute('data-icon') ?? ''),
  )

const THEME: ScreenTheme ={ preference: 'light', hue: 214 }
const S_149_LIGHT = bare(rowOf('T-236', 'S-149').by['明るいテーマ'] ?? '')
  .replace('H', String(THEME.hue))
  .replace(/\s+/g, '')
  .toLowerCase()

const rect = (x: number, y: number, width: number, height: number) => ({ x, y, width, height })

function title(taskGroupId: string, top: number, over: Partial<TaskGroupTitle> = {}): TaskGroupTitle {
  return {
    taskGroupId,
    depth: 0,
    box: rect(0, top, 170, 30),
    indentPx: 0,
    fontPx: 14,
    label: `task group ${taskGroupId}`,
    wholeLabel: `task group ${taskGroupId}`,
    isLabelTruncated: false,
    taskGroupButtons: { canOpen: true, canClose: true, canCloseBelow: true },
    canOpenOneLevel: true,
    canAddChildTaskGroup: true,
    isPinned: false,
    isSelected: false,
    ...over,
  }
}

function viewWith(panel: TaskGroupPanel): ScreenView {
  return {
    language: 'ja',
    frame: { isFullScreen: false, taskGroupPanel: { x: 0, y: 0, width: 0, height: 0 }, dividers: [], scrollbars: [] },
    appHeaderItems: {
      documentTitle: null,
      openedFileName: null,
      fileSavedAt: null,
      fileSavedByteLength: null,
      fileNeverSavedText: '',
      commands: [],
      language: 'ja',
    },
    taskGroupPanel: panel,
    propertiesPanel: null,
    commandPalette: null,
    openModal: null,
    notifications: [],
    confirmation: null,
    tooltips: [],
  }
}

function drawn(panel: TaskGroupPanel): Stage {
  const built = stage({ 'App Header': 37 })
  const surface = domScreenSurface(wiringOf(built, THEME))
  surface.showScreenView(viewWith(panel))
  return built
}

const taskGroupNode = (built: Stage, taskGroupId: string): FakeElement[] =>
  selfAndDescendants(built.root()).filter((one) => one.getAttribute('data-group-id') === taskGroupId)

const PINNED = title('g-pinned', 40, { isPinned: true, foldedTaskGroupCount: 4 })
const PLAIN = title('g-plain', 70, {
  taskGroupButtons: { canOpen: false, canClose: true, canCloseBelow: true },
})

describe('CR-439 Task Group Panel -- the clauses still stand', () => {
  it('T-051, FR-098 and FR-029 still say what these cases test', () => {
    expect(rowText('T-051', 'HF-10')).toContain(HF_10_ORDER)
    expect(rowText('T-051', 'HF-10')).toContain(HF_10_NOT_TWO_TIERS)
    expect(rowText('T-051', 'HF-20')).toContain(HF_20_LAST)
    expect(rowText('T-051', 'HF-12')).toContain(HF_12_COUNT)
    expect(rowText('T-051', 'HF-18')).toContain(HF_18_COUNT)
    expect(rowText('T-051', 'HF-2')).toContain(HF_2_FAINT)
    expect(rowText('T-051', 'HF-2')).toContain(HF_2_ARMED)
    expect(rowText('T-051', 'HF-6')).toContain(HF_6_KEEP_PLACE)
    expect(rowText('T-051', 'HF-6')).toContain(HF_6_PIN)
    expect(rowText('T-051', 'HF-15')).toContain(HF_15_MARK)
    expect(REQUIREMENTS).toContain(FR_098_ONCE)
    expect(REQUIREMENTS).toContain(FR_029_NOT_DISABLED)
  })
})

describe('the head of the panel (HF-10, HF-12)', () => {
  it('HF-10 左から すべて折りたたむ・1 階層展開する・すべて展開する・すべてを 1 階層折りたたむ・すべてを 1 階層展開する・足す・すべて消すの順 -- the seven head entrances stand in that order', () => {
    const built = drawn({ pinnedTitles: [], titles: [PLAIN] })
    const wanted = HEAD_RULES.map(iconFor)
    const head = headEntrances(built, wanted)
    expect(head.map((one) => one.getAttribute('data-icon')).sort(), HF_10_ORDER).toEqual([...wanted].sort())
    const leftToRight = [...head].sort((a, b) => {
      const ra = Number.parseFloat(styleMap(a).get('right') ?? 'NaN')
      const rb = Number.parseFloat(styleMap(b).get('right') ?? 'NaN')
      if (Number.isNaN(ra) || Number.isNaN(rb)) return head.indexOf(a) - head.indexOf(b)
      return rb - ra
    })
    expect(leftToRight.map((one) => one.getAttribute('data-icon')), HF_10_ORDER).toEqual(wanted)
    expect(leftToRight.at(-1)?.getAttribute('data-icon'), HF_20_LAST).toBe(iconFor('HF-20'))
  })

  it.each([
    ['with a task group drawn', [PLAIN]],
    ['with no task group drawn', []],
  ] as const)('HF-10 1 行に並べること -- the seven head entrances share one top, %s', (_name, titles) => {
    const built = drawn({ pinnedTitles: [], titles: [...titles], foldedTaskGroupCount: 3 })
    const head = headEntrances(built, HEAD_RULES.map(iconFor))
    expect(head, `premise: ${HF_10_ORDER}`).toHaveLength(HEAD_RULES.length)
    expect(new Set(head.map((one) => one.parentNode)).size, `premise, one box holds the run: ${HF_10_ORDER}`).toBe(1)
    const tops = head.map((one) => `top:${styleMap(one).get('top') ?? '(none)'} bottom:${styleMap(one).get('bottom') ?? '(none)'}`)
    expect(new Set(tops).size, `${HF_10_ORDER} / ${HF_10_NOT_TWO_TIERS} -- ${tops.join(', ')}`).toBe(1)
  })

  it('HF-12 頭にいまいくつのタスクグループを折りたたみ込んでいるかを示すこと -- the head shows the folded count even with no task group drawn', () => {
    const built = drawn({ pinnedTitles: [], titles: [], foldedTaskGroupCount: 7 })
    const panel = oneByRole(built.root(), TASK_GROUP_PANEL)
    expect(panel.textContent).toMatch(/(^|\D)7(\D|$)/)
  })
})

describe('each task group (HF-18, HF-2, HF-6, HF-15, FR-098)', () => {
  it('HF-18 そのタスクグループ数をタスクグループに示すこと -- a task group holding folded task groups shows how many', () => {
    const built = drawn({ pinnedTitles: [PINNED], titles: [PLAIN] })
    const [row] = taskGroupNode(built, 'g-pinned')
    expect(row?.textContent ?? '').toMatch(/(^|\D)4(\D|$)/)
  })

  it('HF-2 薄く描くこと / FR-029 -- the open-all control of a task group with no descendant collapsed (IMPS-1979) is faint, yet not host-disabled', () => {
    const built = drawn({ pinnedTitles: [], titles: [PLAIN, title('g-live', 100)] })
    const openAll = iconFor('HF-2')
    const faint = iconEntry(taskGroupNode(built, 'g-plain')[0] as FakeElement, openAll)
    const live = iconEntry(taskGroupNode(built, 'g-live')[0] as FakeElement, openAll)
    expect(paintedColor(built, faint)).toBe(S_149_LIGHT)
    expect(paintedColor(built, live)).not.toBe(S_149_LIGHT)
    expect(faint.hasAttribute('disabled')).toBe(false)
  })

  it('HF-6 描かないあいだも、確保する場所を変えてはならない -- no task group control is taken out of the layout', () => {
    const built = drawn({ pinnedTitles: [PINNED], titles: [PLAIN] })
    const controls = [...byRole(built.root(), TASK_GROUP_EXPANDER), ...byRole(built.root(), TASK_GROUP_PIN)]
    expect(controls.length).toBeGreaterThan(0)
    for (const one of controls) expect(styleMap(one).get('display')).not.toBe('none')
  })

  // Spec: FR-306
  it('HF-6 ピン止めしているタスクグループの IC-60 だけは、ポインターが乗っていなくても描くこと', () => {
    const built = drawn({ pinnedTitles: [PINNED], titles: [PLAIN] })
    const pinOf = (taskGroupId: string): FakeElement =>
      byRole(taskGroupNode(built, taskGroupId)[0] as FakeElement, TASK_GROUP_PIN)[0] as FakeElement
    expect(pinOf('g-pinned').getAttribute('data-icon')).toBe('IC-60')
    expect(styleMap(pinOf('g-pinned')).get('visibility')).toBe('visible')
    expect(styleMap(pinOf('g-plain')).get('visibility')).not.toBe('visible')
  })

  it('HF-15 印は縦に並べた 2 本の三点リーダ -- an unpinned task group carries the ⋮⋮ grab mark as text, not a button', () => {
    const built = drawn({ pinnedTitles: [], titles: [PLAIN] })
    const row = taskGroupNode(built, 'g-plain')[0] as FakeElement
    const marks = selfAndDescendants(row).filter((one) =>
      one.childNodes.some((child) => !(child instanceof FakeElement) && child.data.includes('⋮⋮')),
    )
    expect(marks.length).toBeGreaterThan(0)
    for (const mark of marks) expect(mark.tagName).not.toBe('BUTTON')
  })

  it('FR-098 同じタスクグループを本来の縦位置にも描いてはならない -- a pinned task group is drawn once', () => {
    const built = drawn({ pinnedTitles: [PINNED], titles: [PLAIN] })
    expect(taskGroupNode(built, 'g-pinned')).toHaveLength(1)
    expect(taskGroupNode(built, 'g-plain')).toHaveLength(1)
    expect(taskGroupNode(built, 'g-pinned')[0]?.textContent).toContain('task group g-pinned')
  })
})
