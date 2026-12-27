// File: cr-608-an-added-task-group-opens-until-the-view-shrinks.test: CR-608 tests 1-5 and 8: a task group added with IC-91 stands shown, and a vertical shrink writes no task group value (JDG-3663).

import { readRepoFile } from '../spec-files'
import { join } from 'node:path'

import { afterEach, describe, expect, it } from 'vitest'

import { documentFromJson, jsonFromDocument } from '../../src/adapter/document-codec/json-codec'
import { frameLoop, type FrameLoop } from '../../src/framework/single-html-shell/frame-loop'
import { taskGroupDocument, SCREEN } from '../unit/cr-541-stage'
import { bare, bareAll, specTable, unbroken } from './spec-table'

// Trap: the alpha tree states the cases assert are retired for beta showMode (JDG-3662 .. 3664);
// the task groups they build carry the showMode the converter gives each state.
type TreeState = string

interface TreeSeed {
  readonly id: string
  readonly parentId: string | null
  readonly treeState?: TreeState
}

const showModeOf = (seed: TreeSeed, seeds: readonly TreeSeed[]): 'shown' | 'hidden' | 'automatic' | 'hiddenUntilZoomIn' => {
  if (seed.treeState === 'hidden') return 'hidden'
  const parent = seeds.find((one) => one.id === seed.parentId)?.treeState
  if (parent === 'collapsed') return 'hiddenUntilZoomIn'
  if (parent === 'expanded' || parent === 'temporarilyExpanded') return 'shown'
  return 'automatic'
}

const betaSeeds = (seeds: readonly TreeSeed[]) =>
  seeds.map((one) => ({ id: one.id, parentId: one.parentId, showMode: showModeOf(one, seeds) }))

const REQUIREMENTS = unbroken(readRepoFile(join(process.cwd(), 'docs', 'spec', '01-04-requirements.md'), 'utf8'))

const rowOf = (table: string, id: string) => {
  const found = specTable(table).rows.find((one) => one.id === id)
  if (found === undefined) throw new Error(`table ${table} has no row ${id}`)
  return found
}

const HF_14_STANDS =
  '`GRS` は、立てたタスクグループを `_assets/fig-erd-detail.md` の `AT-153` の `shown` で立て、押した親から根までの道を `_assets/tbl-state-machines.md` の 表 T-328 の `childTaskGroupAddPressed` の行に従わせること。'
const HF_14_DRAWS = '⇒ `FR-018` の 表 T-329 の `TD-6`・`TD-7` が、いまの倍率のまま、立てたタスクグループとその祖先を描く。'
const HF_14_NO_ZOOM = '`GRS` は、立てたタスクグループを見せるために、縦の倍率を書き換えないこと。'
const HF_14_TEMPORARY = '縦を縮める入力をしたとき、`GRS` は、立てたタスクグループと押した親の値を書き換えないこと（表 T-328 に縦を縮める行は無い）。'
const HF_14_ONE_PARENT = '`GRS` は、`shown` で立てるタスクグループを、立てたタスクグループ 1 つだけとすること。'
const HF_14_NO_ANCESTOR = '`GRS` は、押した親と祖先を、表 T-328 の `childTaskGroupAddPressed` の行のほかで書き換えないこと —— 行が書くのは道の `hidden` と `hiddenUntilZoomIn` だけである。'
const UN_14_ONE_STEP = '1 回の押下がタスクグループの木の状態を書き換えたとき、`GRS` は、書き換えたタスクグループがいくつでも、1 つの段に入れること。'
const FR_018_ADDED = '足したタスクグループは `shown` で立ち、足した先の親と道は、隠れているときだけ `automatic` へ戻る（`AT-153`、表 T-328 の `childTaskGroupAddPressed`、表 T-051 の `HF-14`）'

const TASK_GROUP_PANEL = bare(rowOf('T-103', 'U-22').by['確定名（英）'] ?? '')

function entranceFor(rule: string): string {
  const found = specTable('T-109').rows.filter(
    (one) =>
      bareAll(one.by['面'] ?? '').includes(TASK_GROUP_PANEL) &&
      new RegExp(`(^|[^0-9A-Za-z-])${rule}([^0-9-]|$)`).test(one.by['正'] ?? ''),
  )
  if (found.length !== 1 || found[0] === undefined) throw new Error(`table T-109 gives ${rule} ${found.length} entrances`)
  return found[0].id
}

const ADD_CHILD_TASK_GROUP = entranceFor('HF-14')
const VERTICAL_ZOOM_SHRINK = rowOf('T-109', 'IC-14').id
const UNDO = rowOf('T-109', 'IC-5').id
const APP_HEADER = bare(rowOf('T-109', 'IC-5').cells[0] ?? '')

const DEPTH_TWO = 2
const BETA_ADDED_SHOWN = 'JDG-3664 item 2: the added task group gets showMode shown'
const BETA_OTHERS_UNTOUCHED = 'JDG-3664 item 2: the press writes no other task group'

const realRaf = (globalThis as Record<string, unknown>)['requestAnimationFrame']
afterEach(() => {
  if (realRaf === undefined) delete (globalThis as Record<string, unknown>)['requestAnimationFrame']
  else (globalThis as Record<string, unknown>)['requestAnimationFrame'] = realRaf
})

const NO_MODS = { isCtrlPressed: false, isShiftPressed: false, isAltPressed: false, isMetaPressed: false }
const pointer = (phase: 'down' | 'up') => ({
  kind: 'pointer',
  phase,
  button: 'left',
  x: 80,
  y: 120,
  modifiers: { ...NO_MODS },
  clickCount: 1,
})

interface Group {
  readonly id: string
  readonly parentId: string | null
  readonly treeState: TreeState
}

interface Stage {
  readonly loop: FrameLoop
  press(surface: string, entry: string, taskGroupId: string | null): void
  drawn(): string[]
  groups(): Group[]
  stateOf(id: string): TreeState | undefined
  zoomY(): number
  drawnZoomY(): number | undefined
  shownDepth(): number | undefined
  drawnShownDepth(): number | undefined
}

function stage(document: Record<string, unknown>): Stage {
  const waiting: ((time: number) => void)[] = []
  ;(globalThis as Record<string, unknown>)['requestAnimationFrame'] = (callback: (time: number) => void): number => {
    waiting.push(callback)
    return waiting.length
  }
  const run = (): void => {
    for (let turn = 0; turn < 8 && waiting.length > 0; turn += 1) {
      for (const callback of waiting.splice(0, waiting.length)) callback(turn)
    }
  }
  let part: unknown = null
  const surface = {
    showScreenView: () => undefined,
    readFieldCommit: () => null,
    readScreenPartAt: () => part,
  }
  const loop = frameLoop({ showBeneathPicture: () => undefined } as never, document as never, SCREEN, {
    surface: surface as never,
    language: 'ja',
  })
  run()
  const send = (input: unknown): void => {
    loop.receiveInput(input as never)
    run()
  }
  const groups = (): Group[] =>
    (loop.document().scheduleData.taskGroups ?? []).map((one) => ({
      id: one.id,
      parentId: one.parentTaskGroupId ?? null,
      treeState: one.showMode ?? 'automatic',
    }))
  return {
    loop,
    press: (surfaceName, entry, taskGroupId) => {
      part = {
        part: surfaceName,
        entry,
        format: null,
        taskGroupId: taskGroupId,
        resourceUid: null,
        dividerPanel: null,
        notificationDismissKey: null,
      }
      send(pointer('down'))
      send(pointer('up'))
      part = null
    },
    drawn: () => (loop.current()?.layout.taskGroups ?? []).map((one) => one.taskGroupId),
    groups,
    stateOf: (id) => groups().find((one) => one.id === id)?.treeState,
    zoomY: () => loop.document().documentSettings?.verticalZoom?.ratio as number,
    drawnZoomY: () => loop.current()?.settingsMeasuredWith.verticalZoom?.ratio,
    shownDepth: () => loop.document().documentSettings?.verticalZoom?.automaticallyShownDepth,
    drawnShownDepth: () => loop.current()?.settingsMeasuredWith.verticalZoom?.automaticallyShownDepth,
  }
}

function addedTaskGroupOf(before: readonly Group[], after: readonly Group[]): string {
  const known = new Set(before.map((one) => one.id))
  const added = after.filter((one) => !known.has(one.id))
  if (added.length !== 1 || added[0] === undefined) throw new Error(`the press added ${added.length} task groups, not one`)
  return added[0].id
}

const R = 'a6080000-0000-4000-8000-000000000001'
const P = 'a6080000-0000-4000-8000-000000000002'
const K1 = 'a6080000-0000-4000-8000-000000000003'
const K2 = 'a6080000-0000-4000-8000-000000000004'
const Q = 'a6080000-0000-4000-8000-000000000005'
const QK = 'a6080000-0000-4000-8000-000000000006'

function droppedTierDocument(pressedParent: TreeState = 'auto'): Record<string, unknown> {
  const rows: TreeSeed[] = [
    { id: R, parentId: null },
    { id: P, parentId: R, treeState: pressedParent },
    { id: K1, parentId: P },
    { id: K2, parentId: P },
    { id: Q, parentId: R },
    { id: QK, parentId: Q },
  ]
  // Why: taskGroupDocument scrolls to its first task group, R.
  return taskGroupDocument(betaSeeds(rows), { verticalZoom: { ratio: 1, automaticallyShownDepth: DEPTH_TWO } })
}

// Spec: HF-14, UN-14, FR-018, IC-91, IC-14, IC-5
describe('CR-608 -- the manuscript still says what these cases read', () => {
  it.each([HF_14_STANDS, HF_14_DRAWS, HF_14_NO_ZOOM, HF_14_TEMPORARY, HF_14_ONE_PARENT, HF_14_NO_ANCESTOR])(
    'HF-14: %s',
    (clause) => {
      expect(REQUIREMENTS).toContain(clause)
    },
  )

  it('UN-14 and FR-018 still say it', () => {
    expect(REQUIREMENTS).toContain(UN_14_ONE_STEP)
    expect(REQUIREMENTS).toContain(FR_018_ADDED)
  })

  it('the entrances this file presses are IC-91, IC-14 and IC-5', () => {
    expect(ADD_CHILD_TASK_GROUP).toBe('IC-91')
    expect(VERTICAL_ZOOM_SHRINK).toBe('IC-14')
    expect(UNDO).toBe('IC-5')
    expect(APP_HEADER).toBe('App Header')
  })

  it('premise: at the fixture zoom the drawn tier stops at depth 2', () => {
    const built = stage(droppedTierDocument())
    expect(built.drawnShownDepth(), 'the picture is drawn at the stored depth').toBe(DEPTH_TWO)
    expect(built.drawn().sort()).toEqual([P, Q, R].sort())
  })
})

// Spec: T-109
describe(`CR-608 test 1 -- ${HF_14_DRAWS}`, () => {
  it('the added task group is shown and drawn, the zoom does not change, and the press writes no other task group', () => {
    const built = stage(droppedTierDocument('auto'))
    const before = built.groups()
    const zoomBefore = built.zoomY()
    const depthBefore = built.shownDepth()

    built.press(TASK_GROUP_PANEL, ADD_CHILD_TASK_GROUP, P)

    const added = addedTaskGroupOf(before, built.groups())
    expect(built.groups().find((one) => one.id === added)?.parentId, 'the added task group is a child of P').toBe(P)
    expect(built.stateOf(added), BETA_ADDED_SHOWN).toBe('shown')
    for (const one of before) expect(built.stateOf(one.id), `${BETA_OTHERS_UNTOUCHED} (${one.id})`).toBe(one.treeState)
    expect(built.zoomY(), HF_14_NO_ZOOM).toBe(zoomBefore)
    expect(built.drawnZoomY(), HF_14_NO_ZOOM).toBe(zoomBefore)
    expect(built.shownDepth(), HF_14_NO_ZOOM).toBe(depthBefore)
    expect(built.drawnShownDepth(), HF_14_NO_ZOOM).toBe(depthBefore)
    expect(built.drawn(), 'the added task group and its ancestors are drawn').toEqual(expect.arrayContaining([R, P, added, Q]))
    expect(built.drawn(), `${BETA_OTHERS_UNTOUCHED}: the siblings keep the tier picture`).not.toContain(K1)
    expect(built.drawn(), `${BETA_OTHERS_UNTOUCHED}: the siblings keep the tier picture`).not.toContain(K2)
    expect(built.drawn(), 'the unrelated branch keeps the tier picture').not.toContain(QK)
  })
})

// Spec: T-109
describe(`CR-608 tests 2 and 3 -- ${HF_14_ONE_PARENT}`, () => {
  const A = 'a6080000-0000-4000-8000-000000000011'
  const B = 'a6080000-0000-4000-8000-000000000012'
  const PP = 'a6080000-0000-4000-8000-000000000013'
  const PK = 'a6080000-0000-4000-8000-000000000014'
  const X = 'a6080000-0000-4000-8000-000000000015'
  const XK = 'a6080000-0000-4000-8000-000000000016'

  const documentWith = (pressed: TreeState) =>
    taskGroupDocument(
      betaSeeds([
        { id: A, parentId: null, treeState: 'expanded' },
        { id: B, parentId: A, treeState: 'temporarilyExpanded' },
        { id: PP, parentId: B, treeState: pressed },
        { id: PK, parentId: PP },
        { id: X, parentId: null, treeState: 'collapsed' },
        { id: XK, parentId: X },
      ]),
      { verticalZoom: { ratio: 1 } },
    )

  const cases: readonly TreeState[] = ['collapsed', 'auto', 'expanded', 'temporarilyExpanded']

  it.each(cases)('the pressed parent %s keeps its value; the ancestors and the folded task group elsewhere keep theirs', (from) => {
    const built = stage(documentWith(from))
    const before = built.groups()
    expect(built.drawn(), 'premise: the pressed task group is drawn').toContain(PP)

    built.press(TASK_GROUP_PANEL, ADD_CHILD_TASK_GROUP, PP)

    const added = addedTaskGroupOf(before, built.groups())
    expect(built.stateOf(PP), `${BETA_OTHERS_UNTOUCHED}: ${from}`).toBe(before.find((one) => one.id === PP)?.treeState)
    expect(built.stateOf(added), BETA_ADDED_SHOWN).toBe('shown')
    for (const id of [A, B, PK, X, XK]) {
      expect(built.stateOf(id), `${HF_14_NO_ANCESTOR} (${id})`).toBe(before.find((one) => one.id === id)?.treeState)
    }
    expect(built.drawn(), 'the added task group is drawn').toContain(added)
    expect(built.drawn(), 'the folded task group elsewhere still hides its child').not.toContain(XK)
  })
})

const BETA_STAYS_SHOWN = 'JDG-3663: a shrink writes no task group value; the shown task group stays drawn'

// Spec: T-109
describe(`CR-608 test 4 -- ${BETA_STAYS_SHOWN}`, () => {
  it('one shrink keeps the added task group shown and drawn, and the rest of the tier picture follows the depth', () => {
    const built = stage(droppedTierDocument('auto'))
    const before = built.groups()
    built.press(TASK_GROUP_PANEL, ADD_CHILD_TASK_GROUP, P)
    const added = addedTaskGroupOf(before, built.groups())
    expect(built.drawn(), 'premise: the added task group is drawn').toContain(added)
    const values = built.groups()
    const depthBefore = built.shownDepth() as number

    built.press(APP_HEADER, VERTICAL_ZOOM_SHRINK, null)

    expect(built.shownDepth(), 'premise: IC-14 at ratio 1 lowered the depth (CR-851 :130)').toBeLessThan(depthBefore)
    expect(built.groups(), BETA_STAYS_SHOWN).toEqual(values)
    expect(built.stateOf(added), BETA_STAYS_SHOWN).toBe('shown')
    const drawn = built.drawn()
    expect(drawn, BETA_STAYS_SHOWN).toContain(added)
    expect(drawn, 'the path to the shown task group is drawn').toEqual(expect.arrayContaining([R, P]))
    for (const id of [K1, K2, QK]) expect(drawn, 'back to the picture of the depth').not.toContain(id)
    expect(drawn.includes(Q), `depth 2 at depth ${built.shownDepth()} follows the tier`).toBe((built.shownDepth() as number) >= 2)
  })
})

// Spec: T-109
describe(`CR-608 test 5 -- ${UN_14_ONE_STEP}`, () => {
  it.each(['auto', 'collapsed'] as const)('pressed parent %s: one undo removes the added task group and gives the parent its value back', (from) => {
    const built = stage(droppedTierDocument(from))
    const before = built.groups().map((one) => ({ id: one.id, treeState: one.treeState }))
    const zoomBefore = built.zoomY()

    built.press(TASK_GROUP_PANEL, ADD_CHILD_TASK_GROUP, P)
    expect(built.groups().length, 'premise: a task group was added').toBe(before.length + 1)
    expect(built.groups().filter((one) => one.treeState === 'shown').length, 'premise: the added task group is shown').toBeGreaterThan(
      before.filter((one) => one.treeState === 'shown').length,
    )

    built.press(APP_HEADER, UNDO, null)

    expect(built.groups().map((one) => ({ id: one.id, treeState: one.treeState })), UN_14_ONE_STEP).toEqual(before)
    expect(built.zoomY(), HF_14_NO_ZOOM).toBe(zoomBefore)
  })
})

// Spec: T-109
describe('CR-608 test 8 -- the added task group is saved shown, and reopens that way', () => {
  it('a JSON round trip keeps the added task group shown and the pressed parent as it was, and the reopened picture draws them', () => {
    const built = stage(droppedTierDocument('auto'))
    const before = built.groups()
    built.press(TASK_GROUP_PANEL, ADD_CHILD_TASK_GROUP, P)
    const added = addedTaskGroupOf(before, built.groups())

    const reopened = documentFromJson(jsonFromDocument(built.loop.document()))
    expect(reopened.ok).toBe(true)
    if (!reopened.ok) return
    const groups = reopened.document.scheduleData.taskGroups ?? []
    expect(groups.find((one) => one.id === added)?.showMode, BETA_ADDED_SHOWN).toBe('shown')
    expect(groups.find((one) => one.id === P)?.showMode ?? 'automatic', BETA_OTHERS_UNTOUCHED).toBe(before.find((one) => one.id === P)?.treeState)

    const again = stage(reopened.document as unknown as Record<string, unknown>)
    expect(again.drawn(), 'the reopened picture draws the added task group and its ancestors').toEqual(expect.arrayContaining([R, P, added]))
  })
})
