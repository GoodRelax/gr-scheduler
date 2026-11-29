// Contract test: FR-151 table T-332 (SJ-2, SJ-6 to SJ-8) against searchJumpWrites (PI-9), and the RS-66 row it tells with.

import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import type { Document } from '../../src/entity/document-model/document/document'
import {
  searchJumpWrites,
  type SearchJumpPlan,
  type SearchJumpTarget,
} from '../../src/use-case/edit-document/edit-document'
import { specTable, unbroken, type SpecRow } from './spec-table'

function rowOf(table: string, id: string): SpecRow {
  const found = specTable(table).rows.find((one) => one.id === id)
  if (found === undefined) throw new Error(`table ${table} has no row ${id}`)
  return found
}

const cellOf = (table: string, id: string, heading: string): string => unbroken(rowOf(table, id).by[heading] ?? '')

const SJ_2_OPENS =
  '`GRS` は、飛ぶ先のタスクグループ（タスクは `AT-61`、コメントボックスは `AT-114`）と、飛ぶ先のタスクグループの祖先のすべての `treeState` を `expanded` にすること。`GRS` は、今の `treeState` の値が `hidden` でも、確かめを問わずに `expanded` にすること。'
const SJ_2_LEVEL_ZERO = '段 0 が折りたたんだ状態の間、飛ぶとき、`GRS` は、段 0 を展開すること。'
const SJ_2_NOTHING_CHANGED = '`GRS` は、`SJ-2` の書き込みのうち `treeState` の値を 1 つも変えないものを、取り消しの段に積まないこと。'
const SJ_6_NO_ZOOM = '`GRS` は、飛ぶときに倍率を変えないこと。'
const SJ_6_NO_DATE = 'もし飛ぶ先の日付が空の場合、`GRS` は、横の位置を動かさないこと。'
const SJ_6_WIDE = '飛ぶ先の予定の形の幅が `Task Group Lanes` の幅から `S-428` の 2 つ分を引いた幅より広いとき、`GRS` は、飛ぶ先の日付（タスクは `AT-28`、コメントボックスは `SQ-9` と同じ線先が立つ日時）が表示の左端から `S-428` だけ内側に来るよう置くこと。'
const SJ_7_PINNED =
  '飛ぶ先のタスクグループがピン止めのタスクグループ（`S-126`）で、ピン止めの帯（`FR-098`）に描いてある間、`GRS` は、`SJ-5` を行わずに `SJ-6` だけを行うこと。'
const SJ_8_NO_ROOM =
  'もし飛ぶ先のタスクグループを画面に出せない場合、`GRS` は、`SJ-5` と `SJ-6` を行わないこと。もし飛ぶ先のタスクグループを画面に出せない場合、`GRS` は、表 T-233 の `RS-66` を告げること。'
const SJ_8_STILL = 'もし飛ぶ先のタスクグループを画面に出せない場合も、`GRS` は、`SJ-2` と `SJ-4` を行うこと。'
// Spec: SJ-6
// Why: a day is ten pixels wide, and nothing of the task reaches left of its date unless a case says so.
// No task group stands in the pinned band unless a case says so (SJ-7), and no picture is read (landing null).
type SearchJumpReach = Parameters<typeof searchJumpWrites>[3]
const NO_REACH: SearchJumpReach = {
  pxPerDay: 10, leftReachPx: 0, drawnTaskGroups: [] as readonly { taskGroupId: string; isPinned?: boolean }[], areaWidth: 800, landing: null,
}
// Spec: SJ-6
// Why: a shape wider than the area less two S-428 insets, so SJ-6 keeps its start in sight instead of centering it.
const WIDE: SearchJumpReach = {
  ...NO_REACH,
  landing: { shapeFromDatePx: 0, shapeWidthPx: 2000, shapeMiddleY: 300, roomTop: 0, roomHeight: 600, scrollingTaskGroups: [] },
}
const IN_BAND = (row: string): typeof NO_REACH => ({ ...NO_REACH, drawnTaskGroups: [{ taskGroupId: row, isPinned: true }] })
const RS_66_SCENE = '**ピン止めしたタスクグループが多く、検索ウィンドウから飛ぶ先を画面に出せない**'

const TEMPLATE = JSON.parse(
  readFileSync(join(process.cwd(), 'src', 'framework', 'single-html-shell', 'startup-template.json'), 'utf8'),
) as Record<string, unknown> & { readonly schedule: Record<string, unknown>; readonly documentSettings: Record<string, unknown> }
type Loose = Record<string, unknown>
const templateTasks = TEMPLATE.schedule['tasks'] as readonly Loose[]
const templateGroups = TEMPLATE.schedule['taskGroups'] as readonly Loose[]

const R1 = 'task-group-1'
const R11 = 'task-group-1-1'
const R12 = 'task-group-1-2'
const R2 = 'task-group-2'
const TASK_GROUPS: readonly (readonly [string, string | null, number])[] = [
  [R1, null, 0],
  [R11, R1, 0],
  [R12, R1, 1],
  [R2, null, 1],
]

const task = (uid: number, start: string): Loose => ({
  ...(templateTasks[0] as Loose),
  uid,
  parentTaskUid: null,
  wbsOrder: uid,
  name: `task ${uid}`,
  start,
  finish: start,
  milestone: false,
  actualStart: null,
  stop: null,
  actualFinish: null,
  resume: null,
  resumeValid: null,
  percentComplete: null,
  dependencies: [],
})

const commentBox = (id: string, anchorTaskGroupId: string, anchorDate: string | null): Loose => ({
  id,
  leaderShapeKind: null,
  text: id,
  anchorDate,
  anchorTaskGroupId,
  bodyOffsetPx: null,
  strokeColor: null,
  strokeWidthPx: null,
  fillColor: null,
  fillTransparencyPercent: null,
  textColor: null,
})

// Why: the view starts somewhere else (R2, both fractions off zero) so a write to it shows.
const START_SCROLL = { scrollDate: '2026-03-02', scrollTaskGroupId: R2, scrollDateFraction: 0.25, scrollTaskGroupFraction: 0.5 }

interface Arranged {
  readonly treeStates?: Readonly<Record<string, string>>
  readonly levelZero?: 'auto' | 'collapsed'
  readonly pinned?: readonly string[]
}

function documentOf(arranged: Arranged = {}): Document {
  const taskGroups = TASK_GROUPS.map(([id, parentId, order]) => ({
    ...(templateGroups[0] as Loose),
    id,
    parentId,
    order,
    name: id,
    derivedFromTaskUid: null,
    treeState: arranged.treeStates?.[id] ?? 'auto',
  }))
  const schedule = {
    ...TEMPLATE.schedule,
    tasks: [task(201, '2026-05-01T00:00:00')],
    taskGroups,
    taskGroupMembers: [{ taskUid: 201, taskGroupId: R11 }],
    commentBoxes: [commentBox('c-dated', R12, '2026-04-20T00:00:00'), commentBox('c-undated', R12, null)],
    resources: [],
    assignments: [],
    taskVisuals: [],
    highlightBoxes: [],
    taskOrigins: [],
    baselineTasks: [],
  }
  const documentSettings = {
    ...TEMPLATE.documentSettings,
    ...START_SCROLL,
    levelZeroTreeState: arranged.levelZero ?? 'auto',
    pinnedTaskGroupIds: arranged.pinned ?? [],
  }
  return { ...TEMPLATE, schedule, documentSettings } as unknown as Document
}

const TO_TASK: SearchJumpTarget = { kind: 'task', taskUid: 201 }
const TO_UNDATED_BOX: SearchJumpTarget = { kind: 'commentBox', commentBoxId: 'c-undated' }
const TO_DATED_BOX: SearchJumpTarget = { kind: 'commentBox', commentBoxId: 'c-dated' }

type Written = { readonly kind: string; readonly id: string; readonly to: string }

/** @purity pure */
function treeWritesOf(plan: SearchJumpPlan): readonly Written[] {
  return plan.treeStateWrites
    .map((command) => {
      const loose = command as unknown as Loose
      const kind = String(loose['kind'])
      if (kind === 'setTaskGroupTreeState') return { kind, id: String(loose['taskGroupId']), to: String(loose['treeState']) }
      if (kind === 'setLevelZeroTreeState') return { kind, id: 'level 0', to: String(loose['levelZeroTreeState']) }
      return { kind, id: '?', to: '?' }
    })
    .sort((a, b) => a.id.localeCompare(b.id))
}

const scrollOf = (plan: SearchJumpPlan): Loose | null => plan.scrollWrite as unknown as Loose | null

const everyWrite = (plan: SearchJumpPlan): readonly Loose[] =>
  [...plan.treeStateWrites, ...(plan.scrollWrite === null ? [] : [plan.scrollWrite])] as unknown as readonly Loose[]

describe('table T-332 and RS-66 -- the clauses these cases are driven by', () => {
  it('SJ-2, SJ-6 to SJ-8 still read this way', () => {
    expect(cellOf('T-332', 'SJ-2', '定め')).toContain(SJ_2_OPENS)
    expect(cellOf('T-332', 'SJ-2', '定め')).toContain(SJ_2_LEVEL_ZERO)
    expect(cellOf('T-332', 'SJ-2', '定め')).toContain(SJ_2_NOTHING_CHANGED)
    expect(cellOf('T-332', 'SJ-6', '定め')).toContain(SJ_6_WIDE)
    expect(cellOf('T-332', 'SJ-6', '定め')).toContain(SJ_6_NO_ZOOM)
    expect(cellOf('T-332', 'SJ-6', '定め')).toContain(SJ_6_NO_DATE)
    expect(cellOf('T-332', 'SJ-7', '定め')).toContain(SJ_7_PINNED)
    expect(cellOf('T-332', 'SJ-8', '定め')).toContain(SJ_8_NO_ROOM)
    expect(cellOf('T-332', 'SJ-8', '定め')).toContain(SJ_8_STILL)
  })

  it('table T-233 holds RS-66, told with NT-3a, owned by SJ-8', () => {
    const rs66 = rowOf('T-233', 'RS-66')
    expect(rs66.cells[0]).toBe(RS_66_SCENE)
    expect(rs66.cells).toContain('`NT-3a`')
    expect(unbroken(rs66.cells.join(' '))).toContain('`SJ-8`')
  })
})

describe(`T-332 SJ-2 -- ${SJ_2_OPENS}`, () => {
  // Spec: IMPS-1855, IMPS-1859
  it('opens the task\'s task group and its ancestor, a hidden one without asking, and level 0 when it is folded', () => {
    const plan = searchJumpWrites(
      documentOf({ treeStates: { [R1]: 'collapsed', [R11]: 'hidden', [R2]: 'collapsed' }, levelZero: 'collapsed' }),
      TO_TASK,
      true, NO_REACH,
    )
    expect(treeWritesOf(plan)).toEqual([
      { kind: 'setLevelZeroTreeState', id: 'level 0', to: 'auto' },
      { kind: 'setTaskGroupTreeState', id: R1, to: 'expanded' },
      { kind: 'setTaskGroupTreeState', id: R11, to: 'expanded' },
    ])
  })

  it('opens the AT-114 task group of a comment box and its ancestor', () => {
    const plan = searchJumpWrites(documentOf({ treeStates: { [R1]: 'temporarilyExpanded', [R12]: 'collapsed' } }), TO_DATED_BOX, true, NO_REACH)
    expect(treeWritesOf(plan)).toEqual([
      { kind: 'setTaskGroupTreeState', id: R1, to: 'expanded' },
      { kind: 'setTaskGroupTreeState', id: R12, to: 'expanded' },
    ])
  })

  it(`writes nothing to the tree when nothing would change -- ${SJ_2_NOTHING_CHANGED}`, () => {
    const plan = searchJumpWrites(documentOf({ treeStates: { [R1]: 'expanded', [R11]: 'expanded' } }), TO_TASK, true, NO_REACH)
    expect(plan.treeStateWrites).toEqual([])
  })
})

// Why: CR-728 retired the SJ-5 case (the task group at the top); the spec-only tests of CR-728 hold the new SJ-5.
describe(`T-332 SJ-6 -- ${SJ_6_NO_ZOOM}`, () => {
  it(`SJ-6: ${SJ_6_WIDE} what the task reaches left of its date moves the view left by that much (CR-629)`, () => {
    const atDate = scrollOf(searchJumpWrites(documentOf(), TO_TASK, true, WIDE)) as Loose
    const reached = scrollOf(searchJumpWrites(documentOf(), TO_TASK, true, { ...WIDE, leftReachPx: 25 })) as Loose
    const daysBack =
      (Date.parse(String(atDate['scrollDate'])) - Date.parse(String(reached['scrollDate']))) / 86_400_000
      + Number(atDate['scrollDateFraction']) - Number(reached['scrollDateFraction'])
    expect(daysBack).toBeCloseTo(2.5, 9)
  })

  it(`a comment box with no date does not move the view sideways -- SJ-6: ${SJ_6_NO_DATE}`, () => {
    const plan = searchJumpWrites(documentOf(), TO_UNDATED_BOX, true, NO_REACH)
    expect(scrollOf(plan)).toMatchObject({
      kind: 'setScrollPosition',
      scrollDate: START_SCROLL.scrollDate,
      scrollDateFraction: START_SCROLL.scrollDateFraction,
    })
  })

  it(`SJ-6: ${SJ_6_NO_ZOOM} -- no write of the plan touches the zoom`, () => {
    for (const target of [TO_TASK, TO_DATED_BOX, TO_UNDATED_BOX]) {
      for (const write of everyWrite(searchJumpWrites(documentOf({ levelZero: 'collapsed' }), target, true, NO_REACH))) {
        expect(['setTaskGroupTreeState', 'setLevelZeroTreeState', 'setScrollPosition'], JSON.stringify(target)).toContain(
          write['kind'],
        )
      }
    }
  })
})

describe(`T-332 SJ-7 -- ${SJ_7_PINNED}`, () => {
  it('leaves the task group anchor where it was when the task\'s task group is pinned and drawn in the band, and still writes the SJ-6 move', () => {
    // Why: the view starts two months before the task, so SJ-6 has to write; its date is not
    // asserted because S-428 is still undecided.
    const plan = searchJumpWrites(documentOf({ pinned: [R11] }), TO_TASK, true, IN_BAND(R11))
    expect(plan.isBlockedByPinnedTaskGroups).toBe(false)
    expect(scrollOf(plan)).toMatchObject({
      kind: 'setScrollPosition',
      scrollTaskGroupId: START_SCROLL.scrollTaskGroupId,
      scrollTaskGroupFraction: START_SCROLL.scrollTaskGroupFraction,
    })
  })

  it('an undated comment box on a pinned task group moves nothing at all', () => {
    const scroll = scrollOf(searchJumpWrites(documentOf({ pinned: [R12] }), TO_UNDATED_BOX, true, IN_BAND(R12)))
    if (scroll !== null) expect(scroll).toMatchObject({ kind: 'setScrollPosition', ...START_SCROLL })
  })
})

describe(`T-332 SJ-8 -- ${SJ_8_NO_ROOM}`, () => {
  it(`no room below the pinned task groups: no scroll, the plan says it was blocked, and ${SJ_8_STILL}`, () => {
    const plan = searchJumpWrites(
      documentOf({ pinned: [R2], treeStates: { [R1]: 'collapsed' }, levelZero: 'collapsed' }),
      TO_TASK,
      false, NO_REACH,
    )
    expect(plan.isBlockedByPinnedTaskGroups).toBe(true)
    expect(plan.scrollWrite).toBeNull()
    expect(treeWritesOf(plan)).toEqual([
      { kind: 'setLevelZeroTreeState', id: 'level 0', to: 'auto' },
      { kind: 'setTaskGroupTreeState', id: R1, to: 'expanded' },
      { kind: 'setTaskGroupTreeState', id: R11, to: 'expanded' },
    ])
  })

  it('with room below the pinned task groups it is not blocked', () => {
    expect(searchJumpWrites(documentOf({ pinned: [R2] }), TO_TASK, true, NO_REACH).isBlockedByPinnedTaskGroups).toBe(false)
  })
})
