// File: cr-571-search-jump.contract.test: Contract test: FR-151 table T-332 (SJ-2, SJ-6 to SJ-8) against searchJumpWrites (PI-9), and the RS-66 row it tells with.

import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import type { Document } from '../../src/entity/document-model/document/document'
import {
  searchJumpWrites,
  type SearchJumpPlan,
  type SearchJumpTarget,
} from '../../src/use-case/search-tasks/search-tasks'
import { specTable, unbroken, type SpecRow } from './spec-table'

function rowOf(table: string, id: string): SpecRow {
  const found = specTable(table).rows.find((one) => one.id === id)
  if (found === undefined) throw new Error(`table ${table} has no row ${id}`)
  return found
}

const cellOf = (table: string, id: string, heading: string): string => unbroken(rowOf(table, id).by[heading] ?? '')

const SJ_2_OPENS =
  '`GRS` は、飛ぶ先のタスクグループ（タスクは `AT-61`、コメントボックスは `AT-114`）の `showMode` を `shown` にすること。`GRS` は、飛ぶ先のタスクグループの祖先のうち `showMode` が `hidden` か `hiddenUntilZoomIn` のものを `automatic` にすること。`GRS` は、祖先の `automatic` と `shown` と、兄弟の `showMode` を書き換えないこと。`GRS` は、今の `showMode` の値が `hidden` でも、確かめを問わずに書き換えること。'
const SJ_2_NOTHING_CHANGED = '`GRS` は、`SJ-2` の書き込みのうち `showMode` の値を 1 つも変えないものを、「元に戻す」の段に積まないこと。'
// Spec: SJ-6
const SJ_6_NO_ZOOM = '`GRS` は、飛ぶときに倍率を保つこと。'
const SJ_6_NO_DATE = 'もし飛ぶ先の日付が空の場合、`GRS` は、横の位置を保つこと。'
const SJ_6_WIDE =
  '飛ぶ先に日付があり、予定の形が `Task Group Lanes` の幅から `S-428` の 2 つ分を引いた幅より広いとき、`GRS` は、横の基準を表示の左端から `S-428` だけ内側に置くこと。' +
  '`GRS` は、タスクの横の基準を、予定開始日と表 T-038 の占有の左端（担当と予実期間比のラベル `OC-2` を含む）のうち左の位置とすること。' +
  '`GRS` は、コメントボックスの横の基準を線先の日時とすること。'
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
  pxPerDay: 10, leftReachPx: 0, placedTaskGroups: [] as readonly { taskGroupId: string; isPinned?: boolean }[], areaWidth: 800, landing: null,
}
// Spec: SJ-6
// Why: a shape wider than the area less two S-428 insets, so SJ-6 keeps its start in sight instead of centering it.
const WIDE: SearchJumpReach = {
  ...NO_REACH,
  landing: { shapeFromDatePx: 0, shapeWidthPx: 2000, shapeMiddleY: 300, roomTop: 0, roomHeight: 600, scrollingTaskGroups: [] },
}
const IN_BAND = (row: string): typeof NO_REACH => ({ ...NO_REACH, placedTaskGroups: [{ taskGroupId: row, isPinned: true }] })
const RS_66_SCENE = '**ピン止めしたタスクグループが多く、検索ウィンドウから飛ぶ先を画面に出せない**'

const TEMPLATE = JSON.parse(
  readFileSync(join(process.cwd(), 'src', 'framework', 'single-html-shell', 'startup-template.json'), 'utf8'),
) as Record<string, unknown> & { readonly scheduleData: Record<string, unknown>; readonly documentSettings: Record<string, unknown> }
type Loose = Record<string, unknown>
const templateTasks = TEMPLATE.scheduleData['tasks'] as readonly Loose[]
const templateGroups = TEMPLATE.scheduleData['taskGroups'] as readonly Loose[]

const R1 = '00000000-0000-4000-8000-000000000010'
const R11 = '00000000-0000-4000-8000-000000000011'
const R12 = '00000000-0000-4000-8000-000000000012'
const R2 = '00000000-0000-4000-8000-000000000020'
const TASK_GROUPS: readonly (readonly [string, string | null, number])[] = [
  [R1, null, 0],
  [R11, R1, 0],
  [R12, R1, 1],
  [R2, null, 1],
]

const {
  parentTaskUid: _parentTaskUid,
  actualStart: _actualStart,
  actualStop: _stop,
  actualFinish: _actualFinish,
  plannedResume: _resume,
  isSuspended: _isSuspended,
  predecessorLinks: _predecessorLinks,
  ...TEMPLATE_TASK
} = templateTasks[0] as Loose

const task = (uid: number, start: string, taskGroupId: string): Loose => ({
  ...TEMPLATE_TASK,
  uid,
  siblingIndex: uid,
  name: `task ${uid}`,
  start,
  finish: start,
  milestone: false,
  grs: { ...(TEMPLATE_TASK['grs'] as Loose), taskGroupId },
})

// Trap: the beta schema requires a freePoint dateTime, so the undated box is not a valid beta box; it is kept
// (the document is never decoded here) because SJ-6 still speaks of a jump target with no date.
const BOX_STYLE = {
  fill: { color: { type: 'theme' }, opacityPercent: 100 },
  stroke: { color: { type: 'theme' }, widthPx: 1 },
  font: { color: { type: 'theme' }, sizePx: 10 },
}
const commentBox = (id: string, anchorTaskGroupId: string, leaderTargetDay: string | null): Loose => ({
  id,
  text: id,
  style: BOX_STYLE,
  leaderTarget: {
    type: 'freePoint',
    ...(leaderTargetDay === null ? {} : { dateTime: leaderTargetDay }),
    taskGroupId: anchorTaskGroupId,
    taskGroupTopOffsetPercent: 50,
  },
  bodyOffsetPx: { dx: 0, dy: 0 },
})

// Why: the view starts somewhere else (R2, both offsets off zero) so a write to it shows.
const START_SCROLL = {
  type: 'fixed',
  leftEdgeDay: '2026-03-02',
  leftEdgeDayOffsetPercent: 25,
  topEdgeTaskGroupId: R2,
  topEdgeTaskGroupOffsetPercent: 50,
} as const

interface Arranged {
  readonly showModes?: Readonly<Record<string, string>>
  readonly pinned?: readonly string[]
}

function documentOf(arranged: Arranged = {}): Document {
  const { showMode: _showMode, ...templateGroup } = templateGroups[0] as Loose
  const taskGroups = TASK_GROUPS.map(([id, parentId, order]) => {
    const showMode = arranged.showModes?.[id]
    return {
      ...templateGroup,
      id,
      ...(parentId === null ? {} : { parentTaskGroupId: parentId }),
      siblingIndex: order,
      name: id,
      ...(showMode === undefined ? {} : { showMode }),
    }
  })
  const scheduleData = {
    ...TEMPLATE.scheduleData,
    tasks: [task(201, '2026-05-01T00:00:00', R11)],
    taskGroups,
    commentBoxes: [commentBox('c-dated', R12, '2026-04-20T00:00:00'), commentBox('c-undated', R12, null)],
    resources: [],
    assignments: [],
    highlightBoxes: [],
    baselineTasks: [],
  }
  const { pinnedTaskGroupIds: _pinned, ...settings } = TEMPLATE.documentSettings
  const documentSettings = {
    ...settings,
    scrollPosition: START_SCROLL,
    ...(arranged.pinned === undefined ? {} : { pinnedTaskGroupIds: arranged.pinned }),
  }
  return { ...TEMPLATE, scheduleData, documentSettings } as unknown as Document
}

const TO_TASK: SearchJumpTarget = { kind: 'task', taskUid: 201 }
const TO_UNDATED_BOX: SearchJumpTarget = { kind: 'commentBox', commentBoxId: 'c-undated' }
const TO_DATED_BOX: SearchJumpTarget = { kind: 'commentBox', commentBoxId: 'c-dated' }

type Written = { readonly kind: string; readonly id: string; readonly to: string }

/** @purity pure */
function treeWritesOf(plan: SearchJumpPlan): readonly Written[] {
  return plan.showModeWrites
    .map((command: unknown) => {
      const loose = command as Loose
      const kind = String(loose['type'])
      if (kind === 'setTaskGroupShowMode') return { kind, id: String(loose['taskGroupId']), to: String(loose['showMode']) }
      return { kind, id: '?', to: '?' }
    })
    .sort((a: Written, b: Written) => a.id.localeCompare(b.id))
}

const scrollOf = (plan: SearchJumpPlan): Loose | null => plan.scrollWrite as unknown as Loose | null

// Why: the scroll write is an editDocumentSettings that sets scrollPosition (CM-111).
const positionOf = (write: Loose): Loose => ((write['set'] as Loose | undefined)?.['scrollPosition'] ?? {}) as Loose

const everyWrite = (plan: SearchJumpPlan): readonly Loose[] =>
  [...plan.showModeWrites, ...(plan.scrollWrite === null ? [] : [plan.scrollWrite])] as unknown as readonly Loose[]

describe('table T-332 and RS-66 -- the clauses these cases are driven by', () => {
  it('SJ-2, SJ-6 to SJ-8 still read this way', () => {
    expect(cellOf('T-332', 'SJ-2', '定め')).toContain(SJ_2_OPENS)
    // Why: retired by JDG-3664 (CR-851): level 0 holds no show value, so SJ-2 lost its level-zero sentence.
    expect(cellOf('T-332', 'SJ-2', '定め')).toContain(SJ_2_NOTHING_CHANGED)
    expect(cellOf('T-332', 'SJ-6', '定め')).toContain('`GRS` は、飛ぶ先の日付として、タスクでは `AT-28`、コメントボックスでは `SQ-9` の線先の日時を使うこと。')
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

// Spec: CP-63
describe(`T-332 SJ-2 -- ${SJ_2_OPENS}`, () => {
  // Spec: IMPS-1855, IMPS-1859
  it('opens the task\'s task group and its ancestor, a hidden one without asking, and level 0 when it is folded', () => {
    const plan = searchJumpWrites(
      documentOf({ showModes: { [R1]: 'hiddenUntilZoomIn', [R11]: 'hidden', [R12]: 'hiddenUntilZoomIn', [R2]: 'hiddenUntilZoomIn' } }),
      TO_TASK,
      true, NO_REACH,
    )
    expect(treeWritesOf(plan)).toEqual([
      { kind: 'setTaskGroupShowMode', id: R1, to: 'automatic' },
      { kind: 'setTaskGroupShowMode', id: R11, to: 'shown' },
    ])
  })

  it('opens the AT-114 task group of a comment box and its ancestor', () => {
    const plan = searchJumpWrites(documentOf({ showModes: { [R1]: 'hiddenUntilZoomIn', [R12]: 'hidden' } }), TO_DATED_BOX, true, NO_REACH)
    expect(treeWritesOf(plan)).toEqual([
      { kind: 'setTaskGroupShowMode', id: R1, to: 'automatic' },
      { kind: 'setTaskGroupShowMode', id: R12, to: 'shown' },
    ])
  })

  it(`writes nothing to the tree when nothing would change -- ${SJ_2_NOTHING_CHANGED}`, () => {
    const plan = searchJumpWrites(documentOf({ showModes: { [R11]: 'shown', [R12]: 'shown' } }), TO_TASK, true, NO_REACH)
    expect(plan.showModeWrites).toEqual([])
  })
})

// Why: CR-728 retired the SJ-5 case (the task group at the top); the spec-only tests of CR-728 hold the new SJ-5.
describe(`T-332 SJ-6 -- ${SJ_6_NO_ZOOM}`, () => {
  it(`SJ-6: ${SJ_6_WIDE} what the task reaches left of its date moves the view left by that much (CR-629)`, () => {
    const atDate = positionOf(scrollOf(searchJumpWrites(documentOf(), TO_TASK, true, WIDE)) as Loose)
    const reached = positionOf(scrollOf(searchJumpWrites(documentOf(), TO_TASK, true, { ...WIDE, leftReachPx: 25 })) as Loose)
    const daysBack =
      (Date.parse(String(atDate['leftEdgeDay'])) - Date.parse(String(reached['leftEdgeDay']))) / 86_400_000
      + (Number(atDate['leftEdgeDayOffsetPercent']) - Number(reached['leftEdgeDayOffsetPercent'])) / 100
    expect(daysBack).toBeCloseTo(2.5, 9)
  })

  it(`a comment box with no date does not move the view sideways -- SJ-6: ${SJ_6_NO_DATE}`, () => {
    const plan = searchJumpWrites(documentOf(), TO_UNDATED_BOX, true, NO_REACH)
    expect(scrollOf(plan)).toMatchObject({
      type: 'editDocumentSettings',
      set: {
        scrollPosition: {
          leftEdgeDay: START_SCROLL.leftEdgeDay,
          leftEdgeDayOffsetPercent: START_SCROLL.leftEdgeDayOffsetPercent,
        },
      },
    })
  })

  it(`SJ-6: ${SJ_6_NO_ZOOM} -- no write of the plan touches the zoom`, () => {
    for (const target of [TO_TASK, TO_DATED_BOX, TO_UNDATED_BOX]) {
      const folded = documentOf({ showModes: { [R1]: 'hiddenUntilZoomIn', [R2]: 'hiddenUntilZoomIn' } })
      for (const write of everyWrite(searchJumpWrites(folded, target, true, NO_REACH))) {
        expect(['setTaskGroupShowMode', 'editDocumentSettings'], JSON.stringify(target)).toContain(write['type'])
        if (write['type'] === 'editDocumentSettings') {
          expect(Object.keys(write['set'] as Loose), JSON.stringify(target)).toEqual(['scrollPosition'])
        }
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
      type: 'editDocumentSettings',
      set: {
        scrollPosition: {
          topEdgeTaskGroupId: START_SCROLL.topEdgeTaskGroupId,
          topEdgeTaskGroupOffsetPercent: START_SCROLL.topEdgeTaskGroupOffsetPercent,
        },
      },
    })
  })

  it('an undated comment box on a pinned task group moves nothing at all', () => {
    const scroll = scrollOf(searchJumpWrites(documentOf({ pinned: [R12] }), TO_UNDATED_BOX, true, IN_BAND(R12)))
    if (scroll !== null) expect(scroll).toMatchObject({ type: 'editDocumentSettings', set: { scrollPosition: START_SCROLL } })
  })
})

describe(`T-332 SJ-8 -- ${SJ_8_NO_ROOM}`, () => {
  it(`no room below the pinned task groups: no scroll, the plan says it was blocked, and ${SJ_8_STILL}`, () => {
    const plan = searchJumpWrites(
      documentOf({
        pinned: [R2],
        showModes: { [R1]: 'hiddenUntilZoomIn', [R11]: 'hiddenUntilZoomIn', [R12]: 'hiddenUntilZoomIn', [R2]: 'hiddenUntilZoomIn' },
      }),
      TO_TASK,
      false, NO_REACH,
    )
    expect(plan.isBlockedByPinnedTaskGroups).toBe(true)
    expect(plan.scrollWrite).toBeNull()
    expect(treeWritesOf(plan)).toEqual([
      { kind: 'setTaskGroupShowMode', id: R1, to: 'automatic' },
      { kind: 'setTaskGroupShowMode', id: R11, to: 'shown' },
    ])
  })

  it('with room below the pinned task groups it is not blocked', () => {
    expect(searchJumpWrites(documentOf({ pinned: [R2] }), TO_TASK, true, NO_REACH).isBlockedByPinnedTaskGroups).toBe(false)
  })
})
