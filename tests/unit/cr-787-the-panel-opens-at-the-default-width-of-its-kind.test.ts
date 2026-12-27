// File: cr-787-the-panel-opens-at-the-default-width-of-its-kind.test: Unit tests: the property panel opens at the default width of the kind it shows.

import { readRepoFile } from '../spec-files'
import { join } from 'node:path'

import { afterEach, describe, expect, it } from 'vitest'

import type { HumanInput, InputModifiers } from '../../src/adapter/input-command-translator/input-command-translator'
import { panelFaceOf, type ScreenPart, type ScreenSurface, type ScreenView } from '../../src/adapter/screen-renderer/screen-renderer'
import type { Selection } from '../../src/entity/document-model/selection/selection'
import { grabSizesOf, itemAtPointer } from '../../src/entity/layout-engine/item-hit-area/item-hit-area'
import { frameLoop, type FrameLoop } from '../../src/framework/single-html-shell/frame-loop'
import { bare, specTable, unbroken } from '../contract/spec-table'
import { SCREEN, TEMPLATE, taskGroupDocument, taskOf } from './cr-541-stage'

const REQUIREMENTS = unbroken(readRepoFile(join(process.cwd(), 'docs', 'spec', '01-04-requirements.md'), 'utf8'))

// Spec: FR-052
const FR_052_STARTS =
  '`GRS` は、プロパティパネルの幅を、出している中身の種の既定の幅から始めること'
const FR_052_ROWS =
  '文書設定の面は `S-171`、表 T-016 の `適用先` が `Task`・`TaskGroup`・`CommentBox`・`HighlightBox`・`Dependency` の物は `S-602`〜`S-606`（`Task` から `Dependency` まで、挙げた順）。'
// Spec: IMPS-1789
const IMPS_1789_SETTINGS = 'プロパティパネルが文書設定を出している間、`GRS` は、幅を決める中身の種を文書設定の面とすること。'
const IMPS_1789_ONE_OBJECT =
  'プロパティパネルが選択を出している間、`GRS` は、幅を決める中身の種を、`FR-006` の `IMPS-2021` が欄を描く 1 つの物の種（`IMPS-1788` の種）とすること。'
const IMPS_1789_NOT_THE_SET = '`GRS` は、選んでいる物の種の集まりで、プロパティパネルの幅を決めないこと。'
const IMPS_1789_LAST_DECIDED =
  'プロパティパネルがどの物の欄も描いていない間（`IMPS-2021` が欄を描く物を持たないとき、または欄を描く物が `IMPS-1788` の種のどれにも当たらないとき）、`GRS` は、幅を決める中身の種を、最後に決まった中身の種のままとすること。'
const IMPS_1789_FIRST_IS_TASK = '`GRS` が起動してから幅を決める中身の種が 1 度も決まっていない間、`GRS` は、幅を決める中身の種を `Task` とすること。'
// Spec: IMPS-1790
const IMPS_1790_JUDGED_BY_1789 = '`GRS` は、出す中身の種が変わったかを、`IMPS-1789` の「幅を決める中身の種」で判じること。'
// Spec: IMPS-2021
const IMPS_2021_AT_MOST_ONE = 'プロパティパネルが選択を出している間、`GRS` は、欄を描く物を 1 つまでとすること。'
const IMPS_2021_ONLY_ONE = '物を 1 つだけ選んでいるとき、`GRS` は、選んでいる物の欄を描くこと。'
const IMPS_2021_LAST_PICKED =
  '物をいくつも選び、選択が選んだ順（表 T-023c の `SL-7b`）を持つとき、`GRS` は、最後に選んだ物の欄だけを描くこと。'
const IMPS_2021_NO_ORDER = '物をいくつも選び、選択が選んだ順を持たないとき（`SL-7b`）、`GRS` は、どの物の欄も描かないこと。'
const IMPS_2021_TASK_GROUP =
  'プロパティパネルがタスクグループを出している間（`IMPS-25`）、`GRS` は、タスクグループパネルで選んだタスクグループが 1 つだけのときにだけ、そのタスクグループの欄を描くこと。'
const FR_052_KIND_CHANGE = '出す中身の種が変わったとき、`GRS` は、プロパティパネルの幅を、新しい種の既定の幅へ戻すこと。'
const FR_052_SAME_KIND = '同じ種の別の物を出したときと、パネルを閉じて同じ種で開き直したとき、`GRS` は、人が境界で決めた幅を保つこと。'
const FR_052_WRITES_NOTHING = '`GRS` は、プロパティパネルの幅を、文書にもブラウザーの保管庫にも書かないこと。'
// Spec: FR-072
const FR_072_FOLLOWS = 'プロパティパネルを出している間、選択が動いたとき、`GRS` は、中身を動いた先の選択へ移すこと（STATEMENT の「最後の操作」）。'

const settingOf = (id: string): number => {
  const row = specTable('T-206').rows.find((one) => one.id === id)
  if (row === undefined) throw new Error(`table T-206 has no row ${id}`)
  return Number(/-?\d+(?:\.\d+)?/.exec(bare(row.by['既定'] ?? ''))?.[0] ?? Number.NaN)
}

// Spec: T-206
const S_171 = settingOf('S-171')
const S_602 = settingOf('S-602')
const S_604 = settingOf('S-604')
const S_605 = settingOf('S-605')
const S_606 = settingOf('S-606')
const S_248 = settingOf('S-248')

// Spec: T-109, FR-072
const IC_17 = specTable('T-109').rows.find((one) => bare(one.by['正'] ?? '') === 'FR-072')?.id ?? 'IC-17'

describe('CR-787 -- the manuscript these cases are driven by', () => {
  it.each([
    ['FR-052 (MUST) -- the width starts at the default of the kind shown', FR_052_STARTS],
    ['FR-052 -- the kinds and their rows', FR_052_ROWS],
    ['FR-052 (MUST) -- a kind change goes back to the new default', FR_052_KIND_CHANGE],
    ['FR-052 -- the same kind and a reopen keep the dragged width', FR_052_SAME_KIND],
    ['FR-052 (MUST NOT) -- the width is written nowhere', FR_052_WRITES_NOTHING],
    ['FR-072 -- while shown, the content follows the selection', FR_072_FOLLOWS],
    ['IMPS-1789 -- the settings face decides the kind', IMPS_1789_SETTINGS],
    ['IMPS-1789 -- the kind is that of the one object whose fields are drawn', IMPS_1789_ONE_OBJECT],
    ['IMPS-1789 -- the set of selected kinds decides nothing', IMPS_1789_NOT_THE_SET],
    ['IMPS-1789 -- with no object drawn the last decided kind stays', IMPS_1789_LAST_DECIDED],
    ['IMPS-1789 -- before any decision the kind is Task', IMPS_1789_FIRST_IS_TASK],
    ['IMPS-1790 -- a change of kind is judged by the IMPS-1789 kind', IMPS_1790_JUDGED_BY_1789],
    ['IMPS-2021 -- at most one object has its fields drawn', IMPS_2021_AT_MOST_ONE],
    ['IMPS-2021 -- the only selected object', IMPS_2021_ONLY_ONE],
    ['IMPS-2021 -- with a pick order, the last picked', IMPS_2021_LAST_PICKED],
    ['IMPS-2021 -- with no pick order, none', IMPS_2021_NO_ORDER],
    ['IMPS-2021 -- a task group only when exactly one is chosen', IMPS_2021_TASK_GROUP],
  ])('still says it, word for word: %s', (_name, clause) => {
    expect(REQUIREMENTS).toContain(clause)
  })

  it('T-206: every default width is a number at or above S-248, and the dependency default is the narrowest kind', () => {
    for (const width of [S_171, S_602, S_604, S_605, S_606]) {
      expect(Number.isFinite(width)).toBe(true)
      expect(width).toBeGreaterThanOrEqual(S_248)
    }
    expect(S_606, 'premise: a Task and a dependency line have different defaults, so the widest is visible').toBeLessThan(S_602)
    expect(S_602, 'premise: the settings face and a Task have different defaults').not.toBe(S_171)
  })
})

// Spec: FR-052, IMPS-1789, IMPS-2021
describe('FR-052 -- panelFaceOf names the kind of the one object whose fields the panel draws', () => {
  const selectionOf = (items: Selection['items'], isOrdered = true): Selection => ({ items, isOrdered })
  const shown = (selection: Selection, taskGroupIds: readonly string[] = []) =>
    panelFaceOf({ kind: 'selectionDisplayed', subject: { selection, taskGroupIds } } as never, selection, taskGroupIds)
  const TASK = { kind: 'task', uid: 1 } as const
  const DEPENDENCY = { kind: 'dependency', successorUid: 2, ordinal: 0 } as const

  it('FR-052: a hidden panel draws no object', () => {
    expect(panelFaceOf({ kind: 'hidden' } as never, selectionOf([]), [])).toBeNull()
  })

  it('FR-052 (MUST): the settings face is its own kind (S-171)', () => {
    expect(panelFaceOf({ kind: 'documentSettingsDisplayed' } as never, selectionOf([TASK]), [])).toBe('documentSettings')
  })

  it('FR-052 (MUST): each T-016 kind alone is its own face', () => {
    expect(shown(selectionOf([TASK]))).toBe('task')
    expect(shown(selectionOf([{ kind: 'commentBox', id: 'c1' }]))).toBe('commentBox')
    expect(shown(selectionOf([{ kind: 'highlightBox', id: 'h1' }]))).toBe('highlightBox')
    expect(shown(selectionOf([DEPENDENCY]))).toBe('dependency')
  })

  it('IMPS-2021: several items with a pick order draw the last picked one, so its kind decides', () => {
    expect(shown(selectionOf([TASK, DEPENDENCY]))).toBe('dependency')
    expect(shown(selectionOf([DEPENDENCY, TASK]))).toBe('task')
    expect(shown(selectionOf([DEPENDENCY, { kind: 'highlightBox', id: 'h1' }, { kind: 'commentBox', id: 'c1' }]))).toBe('commentBox')
  })

  it('IMPS-2021: several items without a pick order draw no object', () => {
    expect(shown(selectionOf([TASK, DEPENDENCY], false))).toBeNull()
    expect(shown(selectionOf([TASK, { kind: 'task', uid: 2 }], false))).toBeNull()
  })

  it('IMPS-1789: an item that is none of the IMPS-1788 kinds draws no object', () => {
    expect(shown(selectionOf([{ kind: 'statusLine' }]))).toBeNull()
    expect(shown(selectionOf([{ kind: 'parentTaskLink', childUid: 1 }]))).toBeNull()
  })

  it('IMPS-2021: exactly one task group with no item is the task group face', () => {
    expect(shown(selectionOf([]), ['g1'])).toBe('taskGroup')
  })

  it('IMPS-2021: two task groups draw no object', () => {
    expect(shown(selectionOf([]), ['g1', 'g2'])).toBeNull()
  })
})

const GLOBAL = globalThis as unknown as Record<string, unknown>
const realRaf = GLOBAL['requestAnimationFrame']
afterEach(() => {
  if (realRaf === undefined) delete GLOBAL['requestAnimationFrame']
  else GLOBAL['requestAnimationFrame'] = realRaf
})

const TASK_GROUPS = [
  { id: 'g1', parentId: null },
  { id: 'g2', parentId: null },
  { id: 'g3', parentId: null },
  { id: 'g4', parentId: null },
  { id: 'g5', parentId: null },
  { id: 'g6', parentId: null },
]
const HIGHLIGHT = {
  id: 'h1', firstDay: '2026-04-02', lastDay: '2026-04-28', firstTaskGroupId: 'g4', lastTaskGroupId: 'g5',
  style: { fill: { color: { type: 'theme' }, opacityPercent: 50 }, stroke: { color: { type: 'theme' }, opacityPercent: 100, widthPx: 1 } },
}
const COMMENT = {
  id: 'c1', text: 'a body',
  style: {
    fill: { color: { type: 'theme' }, opacityPercent: 100 },
    stroke: { color: { type: 'theme' }, opacityPercent: 100, widthPx: 1 },
    font: { color: { type: 'theme' }, sizePx: 10 },
  },
  leaderTarget: { type: 'freePoint', dateTime: '2026-04-20T00:00:00', taskGroupId: 'g6', taskGroupTopOffsetPercent: 50 },
  bodyOffsetPx: { dx: 0, dy: 0 },
}
const LINK = { predecessorUid: 1, type: 1 }

function documentOf(): Record<string, any> {
  const document = taskGroupDocument(TASK_GROUPS, {
    scheduleCanvasElements: { ...TEMPLATE.documentSettings.scheduleCanvasElements, isProgressStatusMarkVisible: false },
  }, {
    highlightBoxes: [HIGHLIGHT],
    commentBoxes: [COMMENT],
  })
  document.scheduleData.tasks = [
    taskOf(1, { start: '2026-04-06T08:00:00', finish: '2026-04-10T17:00:00', grs: { taskGroupId: 'g1' } }),
    taskOf(2, { start: '2026-04-20T08:00:00', finish: '2026-04-24T17:00:00', predecessorLinks: [LINK], grs: { taskGroupId: 'g2' } }),
    taskOf(3, { start: '2026-04-06T08:00:00', finish: '2026-04-24T17:00:00', grs: { taskGroupId: 'g3' } }),
  ]
  return document
}

const NO_MODIFIERS: InputModifiers = { isCtrlPressed: false, isShiftPressed: false, isAltPressed: false, isMetaPressed: false }

interface Point {
  readonly x: number
  readonly y: number
}

interface Bench {
  readonly loop: FrameLoop
  click(at: Point, modifiers?: Partial<InputModifiers>): void
  doubleClick(at: Point): void
  key(which: string): void
  pressIc17(): void
  dragBoundaryBy(dx: number): void
  dragFromTo(from: Point, to: Point): void
  view(): ScreenView
  width(): number
  isWidthStored(): boolean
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
        dividerPanel: divider.panel, notificationDismissKey: null,
      } as unknown as ScreenPart
    },
  }
  // Why: the range select of SCN-93 draws its rectangle through showMarqueeOverlaySvg; the bench does not paint it.
  const loop = frameLoop({ showBeneathPicture: () => undefined, showMarqueeOverlaySvg: () => undefined } as never, documentOf() as never, SCREEN, {
    surface,
    language: 'ja',
    // Why: stands in for the host that focuses the field MK-13 names; this bench does not draw the DOM.
    focusPropertyField: () => true,
  })
  drain()
  const send = (input: HumanInput): void => {
    loop.receiveInput(input)
    drain()
  }
  const pointer = (phase: 'down' | 'move' | 'up', at: Point, clickCount = 1, modifiers: Partial<InputModifiers> = {}): HumanInput =>
    ({ kind: 'pointer', phase, button: 'left', x: at.x, y: at.y, modifiers: { ...NO_MODIFIERS, ...modifiers }, clickCount }) as HumanInput
  const view = (): ScreenView => {
    const last = views[views.length - 1]
    if (last === undefined) throw new Error('the surface was given no description')
    return last
  }
  return {
    loop,
    click: (at, modifiers = {}) => {
      send(pointer('down', at, 1, modifiers))
      send(pointer('up', at, 1, modifiers))
    },
    doubleClick: (at) => {
      send(pointer('down', at))
      send(pointer('up', at))
      send(pointer('down', at, 2))
      send(pointer('up', at, 2))
    },
    key: (which) => send({ kind: 'key', key: which, modifiers: NO_MODIFIERS }),
    pressIc17: () => {
      aimed = { part: 'App Header', entry: IC_17, format: null, taskGroupId: null, resourceUid: null, dividerPanel: null, notificationDismissKey: null } as unknown as ScreenPart
      send(pointer('down', { x: 700, y: 20 }))
      send(pointer('up', { x: 700, y: 20 }))
      aimed = null
    },
    dragBoundaryBy: (dx) => {
      const band = view().frame.dividers.find((one) => one.panel === 'propertiesPanel')?.band
      if (band === undefined) throw new Error('no Panel Divider band is drawn for the property panel')
      const at = { x: band.x + band.width / 2, y: band.y + band.height / 2 }
      send(pointer('down', at))
      send(pointer('move', { x: at.x + dx / 2, y: at.y }))
      send(pointer('move', { x: at.x + dx, y: at.y }))
      send(pointer('up', { x: at.x + dx, y: at.y }))
    },
    dragFromTo: (from, to) => {
      send(pointer('down', from))
      send(pointer('move', { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 }))
      send(pointer('move', to))
      send(pointer('up', to))
    },
    view,
    width: () => loop.current()?.regions.propertiesPanel.width ?? Number.NaN,
    isWidthStored: () => Object.prototype.hasOwnProperty.call(loop.document().documentSettings, 'propertiesPanelWidthPx'),
  }
}

const geometryOf = (built: Bench) => {
  const found = built.loop.current()?.geometry
  if (found === undefined) throw new Error('the loop drew no frame')
  return found
}

const hitAt = (built: Bench, at: Point) => itemAtPointer(geometryOf(built), at.x, at.y, grabSizesOf())?.item ?? null

function onTask(built: Bench, uid: number): Point {
  const placement = built.loop.current()?.layout.placements.find((one) => one.taskUid === uid)
  if (placement === undefined) throw new Error(`Task ${String(uid)} is not placed`)
  return { x: placement.x + placement.width / 2, y: placement.y + placement.height / 2 }
}

// Spec: GR-14
// Why: a comment box is grabbed on its body.
function onComment(built: Bench): Point {
  const body = geometryOf(built).commentBoxes.find((one) => one.id === COMMENT.id)?.body
  if (body === undefined) throw new Error('the comment box is not drawn')
  return { x: body.x + body.width / 2, y: body.y + body.height / 2 }
}

// Spec: GR-14
// Why: a highlight box is grabbed on its frame; the press lands on the middle of its top edge.
function onHighlight(built: Bench): Point {
  const box = geometryOf(built).highlightBoxes.find((one) => one.id === HIGHLIGHT.id)?.box
  if (box === undefined) throw new Error('the highlight box is not drawn')
  return { x: box.x + box.width / 2, y: box.y }
}

// Why: walk the drawn path of the one line until the hit test answers the line, so the press lands on it.
function onDependency(built: Bench): Point {
  const line = geometryOf(built).dependencies.find((one) => one.successorUid === 2)
  if (line === undefined) throw new Error('the dependency line is not drawn')
  const points = (line.drawnPoints.length > 1 ? line.drawnPoints : line.points) as readonly Point[]
  for (let i = 1; i < points.length; i += 1) {
    const a = points[i - 1] as Point
    const b = points[i] as Point
    for (const t of [0.5, 0.25, 0.75, 0.1, 0.9]) {
      const at = { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }
      if (hitAt(built, at)?.kind === 'dependency') return at
    }
  }
  throw new Error('no point of the dependency line answers the hit test')
}

describe('CR-787 -- the premises of the bench', () => {
  it('the aimed points take the Task, the comment box, the highlight box and the dependency line', () => {
    const built = bench()
    expect(hitAt(built, onTask(built, 1))).toMatchObject({ kind: 'task', taskUid: 1 })
    expect(hitAt(built, onComment(built))).toMatchObject({ kind: 'commentBox', id: COMMENT.id })
    expect(hitAt(built, onHighlight(built))).toMatchObject({ kind: 'highlightBox', id: HIGHLIGHT.id })
    expect(hitAt(built, onDependency(built))).toMatchObject({ kind: 'dependency', successorUid: 2 })
    expect(built.view().propertiesPanel, 'the panel starts hidden (S-99h)').toBeNull()
  })
})

describe(`FR-052 -- ${FR_052_STARTS}`, () => {
  it('FR-052 (MUST): IC-17 opens the settings face at S-171', () => {
    const built = bench()
    built.pressIc17()
    expect(built.view().propertiesPanel?.showing).toBe('documentSettings')
    expect(built.width()).toBeCloseTo(S_171, 6)
  })

  it('FR-052 (MUST): MK-13 on a Task opens the panel at S-602', () => {
    const built = bench()
    built.doubleClick(onTask(built, 1))
    expect(built.width()).toBeCloseTo(S_602, 6)
  })

  it('FR-052 (MUST): MK-13 on a comment box opens the panel at S-604', () => {
    const built = bench()
    built.doubleClick(onComment(built))
    expect(built.view().propertiesPanel, 'premise: MK-13 put the panel up').not.toBeNull()
    expect(built.width()).toBeCloseTo(S_604, 6)
  })

  it('FR-052 (MUST): MK-13 on a highlight box opens the panel at S-605', () => {
    const built = bench()
    built.doubleClick(onHighlight(built))
    expect(built.view().propertiesPanel, 'premise: MK-13 put the panel up').not.toBeNull()
    expect(built.width()).toBeCloseTo(S_605, 6)
  })

  it('FR-052 (MUST): a dependency line chosen while the panel shows a Task is shown at S-606', () => {
    const built = bench()
    built.doubleClick(onTask(built, 1))
    built.click(onDependency(built))
    expect(built.width()).toBeCloseTo(S_606, 6)
  })

  // Spec: IMPS-1789
  it('IMPS-1789: a dependency line added by Shift to a shown Task opens at S-606, the last picked kind, not the wider S-602', () => {
    const built = bench()
    built.doubleClick(onTask(built, 1))
    expect(built.width(), 'premise: the Task alone is S-602').toBeCloseTo(S_602, 6)
    built.click(onDependency(built), { isShiftPressed: true })
    expect(S_606, 'premise: the two defaults differ').not.toBe(S_602)
    expect(built.width()).toBeCloseTo(S_606, 6)
  })

  // Spec: IMPS-1789, IMPS-1790
  it('IMPS-1789: a Task added by Shift after a dependency line goes to S-602, because the last picked kind changed', () => {
    const built = bench()
    built.doubleClick(onTask(built, 1))
    built.click(onDependency(built), { isShiftPressed: true })
    expect(built.width(), 'premise: the last picked is the dependency line, S-606').toBeCloseTo(S_606, 6)
    built.click(onTask(built, 3), { isShiftPressed: true })
    expect(built.width()).toBeCloseTo(S_602, 6)
  })

  it('FR-052 (MUST NOT): moving between kinds writes no width to the document and makes no edit', () => {
    const built = bench()
    built.doubleClick(onTask(built, 1))
    built.click(onDependency(built))
    built.doubleClick(onComment(built))
    expect(built.isWidthStored(), FR_052_WRITES_NOTHING).toBe(false)
    expect(built.loop.hasUnsavedEdits(), `${FR_052_WRITES_NOTHING} -- FR-100`).toBe(false)
  })
})

describe(`FR-052 -- ${FR_052_KIND_CHANGE}`, () => {
  // Spec: IMPS-1790
  it('FR-052 (MUST): a dragged Task width goes back to S-604 when a comment box is shown', () => {
    const built = bench()
    built.doubleClick(onTask(built, 1))
    built.dragBoundaryBy(-30)
    expect(built.width(), 'premise: the drag moved the width').toBeCloseTo(S_602 + 30, 6)
    built.doubleClick(onComment(built))
    expect(built.width()).toBeCloseTo(S_604, 6)
  })

  it('FR-052 (MUST): a dragged Task width goes back to S-606 when the selection moves to a dependency line', () => {
    const built = bench()
    built.doubleClick(onTask(built, 1))
    built.dragBoundaryBy(-30)
    built.click(onDependency(built))
    expect(built.width()).toBeCloseTo(S_606, 6)
  })

  it('FR-052 (MUST): a dragged settings-face width goes back to S-602 when a Task is chosen (FR-072 moves the content)', () => {
    const built = bench()
    built.pressIc17()
    built.dragBoundaryBy(-30)
    expect(built.width(), 'premise: the drag moved the width').toBeCloseTo(S_171 + 30, 6)
    built.click(onTask(built, 1))
    expect(built.view().propertiesPanel?.showing, 'premise: the content moved to the selection').toBe('selection')
    expect(built.width()).toBeCloseTo(S_602, 6)
  })

  it('FR-052 (MUST): a dragged Task width goes back to S-171 when IC-17 shows the settings face', () => {
    const built = bench()
    built.doubleClick(onTask(built, 1))
    built.dragBoundaryBy(-30)
    built.pressIc17()
    expect(built.width()).toBeCloseTo(S_171, 6)
  })
})

describe(`FR-052 -- ${FR_052_SAME_KIND}`, () => {
  // Spec: IMPS-1791
  it('FR-052: another Task shown after a drag keeps the dragged width', () => {
    const built = bench()
    built.doubleClick(onTask(built, 1))
    built.dragBoundaryBy(-30)
    built.click(onTask(built, 3))
    expect(hitAt(built, onTask(built, 3)), 'premise: the press took Task 3').toMatchObject({ kind: 'task', taskUid: 3 })
    expect(built.width()).toBeCloseTo(S_602 + 30, 6)
  })

  it('FR-052: closed by Esc and opened again on a Task, the panel keeps the dragged width', () => {
    const built = bench()
    built.doubleClick(onTask(built, 1))
    built.dragBoundaryBy(-30)
    built.key('Esc')
    expect(built.view().propertiesPanel, 'premise: the panel is closed').toBeNull()
    built.doubleClick(onTask(built, 3))
    expect(built.width()).toBeCloseTo(S_602 + 30, 6)
  })

  it('FR-052: closed and opened again on the settings face, the panel keeps the dragged settings width', () => {
    const built = bench()
    built.pressIc17()
    built.dragBoundaryBy(-30)
    built.pressIc17()
    expect(built.view().propertiesPanel, 'premise: a second IC-17 press closed the panel (FR-072)').toBeNull()
    built.pressIc17()
    expect(built.width()).toBeCloseTo(S_171 + 30, 6)
  })
})

// Spec: FR-052, FR-006, IMPS-1789, IMPS-1790, IMPS-2021
// Why: the ScreenView shows which object is drawn only as fields and `showing`; these cases check that
// fields are drawn or not, and the width, never which object the fields belong to.
describe('CR-866 -- the width follows the one object whose fields are drawn', () => {
  it('SCN-91 UC-007 a dependency line added by Shift opens at the width of its kind, not the widest @UC-007.OK', () => {
    const built = bench()
    built.doubleClick(onTask(built, 1))
    expect(built.width(), 'premise: the Task alone is S-602').toBeCloseTo(S_602, 6)
    expect(hitAt(built, onDependency(built)), 'premise: the line is there').toMatchObject({ kind: 'dependency', successorUid: 2 })
    built.click(onDependency(built), { isShiftPressed: true })
    expect(built.view().propertiesPanel?.showing, 'Then the panel shows the selection').toBe('selection')
    expect(built.view().propertiesPanel?.fields.length, 'Then the fields of the one last picked object are drawn').toBeGreaterThan(0)
    expect(built.width(), 'And the width is the default of the dependency line, S-606').toBeCloseTo(S_606, 6)
    expect(built.width(), 'But it is not the widest, S-602').not.toBeCloseTo(S_602, 6)
  })

  it('SCN-92 UC-007 the last picked kind changing sends a dragged width back to the default of the new kind @UC-007.OK', () => {
    const built = bench()
    built.doubleClick(onTask(built, 1))
    built.click(onDependency(built), { isShiftPressed: true })
    built.dragBoundaryBy(-40)
    expect(built.width(), 'premise: the drag widened the panel').toBeCloseTo(S_606 + 40, 6)
    built.click(onTask(built, 3), { isShiftPressed: true })
    expect(built.view().propertiesPanel?.showing, 'Then the panel shows the selection').toBe('selection')
    expect(built.view().propertiesPanel?.fields.length, 'Then the fields of the one last picked object are drawn').toBeGreaterThan(0)
    expect(built.width(), 'And the width goes back to S-602').toBeCloseTo(S_602, 6)
  })

  it('SCN-93 UC-007 a range select draws no object and keeps the width @UC-007.OK', () => {
    const built = bench()
    built.doubleClick(onTask(built, 1))
    built.click(onDependency(built))
    expect(built.width(), 'premise: the line alone is S-606').toBeCloseTo(S_606, 6)
    built.dragBoundaryBy(-40)
    expect(built.width(), 'premise: the drag widened the panel').toBeCloseTo(S_606 + 40, 6)
    const place = (uid: number) => {
      const found = built.loop.current()?.layout.placements.find((one) => one.taskUid === uid)
      if (found === undefined) throw new Error(`Task ${String(uid)} is not placed`)
      return found
    }
    const one = place(1)
    const two = place(2)
    const three = place(3)
    const from = { x: Math.min(one.x, two.x) - 20, y: one.y - 2 }
    const to = { x: Math.max(one.x + one.width, two.x + two.width) + 20, y: two.y + two.height + 2 }
    expect(hitAt(built, to), 'premise: the press (the lower right corner of the range) is on empty ground').toBeNull()
    expect(to.y, 'premise: the drag stops above Task 3').toBeLessThan(three.y)
    // Why: the drag runs from the lower right corner up and left, because a press above the first row is not empty ground.
    built.dragFromTo(to, from)
    expect((built.loop.agentApiSeams().source.readSnapshot().selection as unknown as Selection).items, 'Then the range took Task 1 and Task 2').toEqual(
      expect.arrayContaining([{ kind: 'task', uid: 1 }, { kind: 'task', uid: 2 }]),
    )
    expect(built.view().propertiesPanel?.fields ?? [], 'Then no object has its fields drawn').toHaveLength(0)
    expect(built.width(), 'And the width stays 40 px wider than S-606').toBeCloseTo(S_606 + 40, 6)
    expect(built.width(), 'But it is not S-602').not.toBeCloseTo(S_602, 6)
  })
})
