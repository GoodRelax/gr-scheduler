// File: cr-718-a-paste-onto-two-task-groups-carries-rs-27.test: CR-718 spec-only cases: a paste while two or more task groups are chosen leaves the document alone, carries RS-27, and stands no notification (FR-033, FR-076).

import { afterEach, describe, expect, it, vi } from 'vitest'

import { bare } from './spec-table'
import { DISPLAY_WORDS, keyOf, REQUIREMENTS, taskGroupDocument, rowOf, shell, taskOf, type ShellBench } from '../unit/cr-541-stage'

// Why: RS-27 shows nothing, so the raise is only visible on the seam the shell sends every event through (notifications/notificationRaised, T-290).
const seen = vi.hoisted(() => ({ raised: [] as string[] }))

vi.mock('../../src/use-case/advance-screen-session/advance-screen-session', async (importOriginal) => {
  const real = await importOriginal<typeof import('../../src/use-case/advance-screen-session/advance-screen-session')>()
  return {
    ...real,
    advanceScreenSession: (session: never, event: { type: string; reason?: string }) => {
      if (event.type === 'notificationRaised' && typeof event.reason === 'string') seen.raised.push(event.reason)
      return (real.advanceScreenSession as (a: never, b: unknown) => unknown)(session, event)
    },
  }
})

const SEVERAL_TASK_GROUPS_ARE_REFUSED =
  'もし貼り付け先の選択にタスクグループが 2 つ以上ある場合、`GRS` は、貼り付けを受け付けないこと。'
const THE_REASON_IS_RS_27 = 'もし貼り付け先の選択にタスクグループが 2 つ以上ある場合、`GRS` は、行えない理由を、`FR-029` のとおり、`FR-029` の落ち先の `RS-27` として通知の仕組みへ運ぶこと。'
const A_REASON_IS_A_T_233_ROW = '`GRS` は、通知が運ぶ理由を 表 T-233 の行とすること。'
// Spec: IMPS-1132
const A_HIDDEN_REASON_STANDS_NO_CARD =
  '表示の仕方が「出さない」の理由が上がったとき、`GRS` は通知の欄に 1 枚を立てないこと。`GRS` は、`Agent API` の拒否の値（表 T-035 の `AG-9a`）に、「出さない」の理由の行を運ぶこと。'
const SAME_TASK_GROUP = '`Task` を単独で（タスクグループごとではなく）貼り付けたとき、`GRS` は、複製した各 `Task` を、複製元と同じタスクグループに載せること。複製元のタスクグループが `allowedEditorGroupName` を名乗っている間、`Task` を貼り付けたとき、`GRS` は、`IMPS-286` に代えて `IMPS-287` に従うこと。'

describe('FR-033 / FR-076 -- the clauses this file is driven by still stand', () => {
  it.each([SEVERAL_TASK_GROUPS_ARE_REFUSED, THE_REASON_IS_RS_27, A_REASON_IS_A_T_233_ROW, A_HIDDEN_REASON_STANDS_NO_CARD, SAME_TASK_GROUP])('%s', (clause) => {
    expect(REQUIREMENTS).toContain(clause)
  })
})

const COPY = keyOf('C', { isCtrlPressed: true })
const PASTE = keyOf('V', { isCtrlPressed: true })
const TASK_GROUP_PANEL = bare(rowOf('T-103', 'U-22').by['確定名（英）'] ?? '')

/** @purity pure */
function wordsOf(specTableRowId: string): { readonly ja: string; readonly en: string } {
  const found = (DISPLAY_WORDS.reasons as { specTableRowId: string; text: { ja: string; en: string } }[]).find((one) => one.specTableRowId === specTableRowId)
  if (found === undefined) throw new Error(`the dictionary holds no ${specTableRowId}`)
  return found.text
}

// Why: one Task per task group, all at the WBS top, so the paste has nothing to infer a parent from.
/** @purity pure */
function threeTaskGroups(): Record<string, any> {
  const document = taskGroupDocument([
    { id: 'task-group-1', parentId: null },
    { id: 'task-group-2', parentId: null },
    { id: 'task-group-3', parentId: null },
  ])
  document.scheduleData.tasks = [1, 2, 3].map((uid) => taskOf(uid, { name: `T${uid}`, grs: { taskGroupId: `task-group-${uid}` } }))
  return document
}

const benches: ShellBench[] = []
afterEach(() => {
  for (const one of benches.splice(0)) one.restore()
  seen.raised.length = 0
})

/** @purity non-pure */
function pickTaskGroup(bench: ShellBench, taskGroupId: string, modifier: 'isCtrlPressed' | 'isShiftPressed' | 'isMetaPressed' | null): void {
  bench.aim({ part: TASK_GROUP_PANEL, entry: null, format: null, taskGroupId: taskGroupId, resourceUid: null, dividerPanel: null, notificationDismissKey: null } as never)
  bench.click(60, 120, modifier === null ? {} : { [modifier]: true })
  bench.aim(null)
}

const pickedTaskGroups = (bench: ShellBench): readonly string[] =>
  bench.last().taskGroupPanel.titles.filter((one: any) => one.isSelected).map((one: any) => one.taskGroupId)

/** @purity non-pure */
function copiedTask(bench: ShellBench, uid: number): void {
  const drawn = (bench.loop.current()?.geometry.tasks as any[] | undefined)?.find((one) => one.taskUid === uid)
  if (drawn?.plan?.form !== 'outline') throw new Error(`premise: Task ${uid} has no bar body to press`)
  const xs = drawn.plan.points.map((one: any) => one.x)
  const ys = drawn.plan.points.map((one: any) => one.y)
  bench.click((Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2)
  bench.send(COPY)
}

// Why: no row names the modifier that adds a task group to the chosen task groups, so each is tried on a fresh shell until two task groups stand chosen.
/** @purity non-pure */
function copiedThenTaskGroupsChosen(rows: readonly string[]): ShellBench {
  for (const modifier of ['isCtrlPressed', 'isShiftPressed', 'isMetaPressed'] as const) {
    const bench = shell(threeTaskGroups())
    benches.push(bench)
    copiedTask(bench, 1)
    rows.forEach((taskGroupId, index) => pickTaskGroup(bench, taskGroupId, index === 0 ? null : modifier))
    if (pickedTaskGroups(bench).length === rows.length) {
      seen.raised.length = 0
      return bench
    }
  }
  throw new Error(`premise: some modifier chooses ${rows.length} task groups (FR-085)`)
}

describe('FR-033 -- a paste while two task groups are chosen is refused, carries RS-27, and stands no notification', () => {
  it(`${SEVERAL_TASK_GROUPS_ARE_REFUSED} -- the document does not change`, () => {
    const bench = copiedThenTaskGroupsChosen(['task-group-2', 'task-group-3'])
    const before = JSON.stringify(bench.loop.document())
    const unsavedBefore = bench.loop.hasUnsavedEdits()
    bench.send(PASTE)
    expect(JSON.stringify(bench.loop.document())).toBe(before)
    expect(bench.loop.hasUnsavedEdits(), 'the paste adds no unsaved edit').toBe(unsavedBefore)
  })

  // Spec: IMPS-303
  it(`${THE_REASON_IS_RS_27} -- RS-27 is carried`, () => {
    const bench = copiedThenTaskGroupsChosen(['task-group-2', 'task-group-3'])
    bench.send(PASTE)
    expect(seen.raised, `RS-27 is raised (raised: ${JSON.stringify(seen.raised)})`).toContain('RS-27')
    expect(seen.raised, 'no other row of T-233 is raised for this refusal').toEqual(expect.not.arrayContaining(['RS-10', 'RS-15']))
  })

  it(`${A_HIDDEN_REASON_STANDS_NO_CARD} -- no notification stands`, () => {
    const bench = copiedThenTaskGroupsChosen(['task-group-2', 'task-group-3'])
    bench.send(PASTE)
    expect(seen.raised, 'premise: RS-27 was raised').toContain('RS-27')
    expect(bench.notifications()).toEqual([])
    const said = bench.notifications().join(' | ')
    for (const language of ['ja', 'en'] as const) {
      expect(said.includes(wordsOf('RS-27')[language]), `RS-27 words (${language}) are not on the screen`).toBe(false)
    }
  })
})

describe('controls -- one task group chosen, the paste goes through and raises no RS-27', () => {
  it(`${SAME_TASK_GROUP} -- one chosen task group`, () => {
    const bench = copiedThenTaskGroupsChosen(['task-group-2'])
    const before = (bench.loop.document() as any).scheduleData.tasks.length
    bench.send(PASTE)
    expect((bench.loop.document() as any).scheduleData.tasks.length, 'one copy was made').toBe(before + 1)
    expect(seen.raised).not.toContain('RS-27')
    expect(bench.notifications()).toEqual([])
  })
})
