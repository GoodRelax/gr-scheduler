// File: h4-several-copied-tasks-paste-back.test: H4 spec-only cases: several selected Tasks are copied and pasted back (FR-033, CM-8, Q16).

import { readRepoFile } from '../spec-files'
import { join } from 'node:path'

import { afterEach, describe, expect, it } from 'vitest'

import { copiedForPasteOf } from '../../src/framework/single-html-shell/frame-loop'
import {
  emptySelectionValues,
  stepSelectionValues,
  type SelectionValues,
} from '../../src/use-case/advance-screen-session/selection-values'
import type { ItemRef, Selection } from '../../src/entity/document-model/selection/selection'
import { bare, unbroken } from '../contract/spec-table'
import {
  DISPLAY_WORDS,
  keyOf,
  REQUIREMENTS,
  taskGroupDocument,
  rowOf,
  shell,
  taskOf,
  type ShellBench,
} from './cr-541-stage'

const MANY_TASKS_ALL_COPIED =
  '選択に `Task` が 2 つ以上ある間、コピーし貼り付けたとき、`GRS` は、選ばれた `Task` をすべて複製すること。'
// Why: CR-706 moved both rules into T-223 DU-1: only the chosen Tasks are copied, each once; CR-714 made a copy's
// parent task its source parent's copy when that parent is copied too, else the parent read off the landing task group.
const ONLY_CHOSEN_COPIED =
  '`GRS` は、選ばれていない `Task` を複製するかどうかと、コピーの親タスクを、表 T-223 の `DU-1` に従わせること。'
// Spec: DU-1
const PARENT_FROM_THE_TASK_GROUP =
  'コピー元に親がないか作成者が親を複製しないとき、`GRS` はコピーの所属先から根へたどって最初に導出元を持つタスクグループの導出元をコピーの親にすること（表 T-015a の `HM-12`）。もし所属先の導出元がコピーかコピー元である場合、`GRS` は所属先の親のタスクグループからたどること。もし導出元がコピーの配下のタスクである場合、`GRS` は該当するタスクグループを飛ばすこと。もし親の候補がない場合、`GRS` はコピーを根に置くこと。'
const SAME_TASK_GROUP = '`Task` を単独で（タスクグループごとではなく）貼り付けたとき、`GRS` は、複製した各 `Task` を、複製元と同じタスクグループに載せること。複製元のタスクグループが `allowedEditorGroupName` を名乗っている間、`Task` を貼り付けたとき、`GRS` は、`IMPS-286` に代えて `IMPS-287` に従うこと。'
const NO_SAME_UID = '`GRS` は、複製した `Task` に、複製元と同じ `UID` を使わないこと。'
// Spec: CM-8
const CM_8_DOES = '選んだ `Task` を複製する —— 運ばない配下のタスクはコピーしない（`01-04-requirements.md` の 表 T-223 の `DU-1`）。'
const CM_8_SOURCES = '`sourceTaskUids`: 鍵の並び（`Task.uid`、`AT-24`） —— 複製元の `Task`（1 つ以上）'
const COPY_TAKEN_ROW =
  '| `selection/copyTaken` | 入力（コピーできる選び方のときだけ呼び手が送る。コピーできないときは `RS-27` で断り、出来事を作らない。例外として、別の文書への置き換え（`IMPS-2376`）を反映したとき、呼び手は `copiedForPaste` を「無い」にして送る（`IMPS-2378`））: `SK-4` ・ `FR-033` | `copiedForPaste` | 根 |'
const CR_541_ROW_8 = '| 8 | Q16 で行と `Task` が両方選ばれたとき | いまの振る舞い（行を写す）のまま。何も書かない | そのまま |'

const readText = (...parts: string[]): string =>
  readRepoFile(join(process.cwd(), ...parts), 'utf8').replace(/\r\n/g, '\n')
const DOCUMENT_COMMANDS = unbroken(readText('docs', 'spec', '_assets', 'tbl-document-commands.md'))
const STATE_MACHINES = unbroken(readText('docs', 'spec', '_assets', 'tbl-state-machines.md'))
const CR_541 = readText('change-request', 'CR-541-land-the-2026-09-22-rulings-in-the-specification.md')

describe('FR-033 / CM-8 / T-293 -- the clauses this file is driven by still stand', () => {
  it.each([MANY_TASKS_ALL_COPIED, ONLY_CHOSEN_COPIED, PARENT_FROM_THE_TASK_GROUP, SAME_TASK_GROUP, NO_SAME_UID])(
    'FR-033: %s',
    (clause) => {
      expect(REQUIREMENTS).toContain(clause)
    },
  )
  it('CM-8 carries one or more source Tasks', () => {
    const row = DOCUMENT_COMMANDS.split('\n').find((one) => one.startsWith('| CM-8 |')) ?? ''
    expect(row).toContain('`pasteTasks`')
    expect(row).toContain(CM_8_DOES)
    expect(row).toContain(CM_8_SOURCES)
  })
  it('selection/copyTaken: an uncopyable choice is refused with RS-27 and makes no event', () => {
    expect(STATE_MACHINES).toContain(COPY_TAKEN_ROW)
  })
  it('CR-541 section 11 row 8 keeps its landed text; JDG-4639 overturned it (IMPS-2044, CR-889)', () => {
    expect(CR_541).toContain(CR_541_ROW_8)
  })
})

const task = (uid: number): ItemRef => ({ kind: 'task', uid })
const picked = (...items: ItemRef[]): Selection => ({ items, isOrdered: true })
const NOTHING: Selection = { items: [], isOrdered: true }

const uidsOf = (copied: ReturnType<typeof copiedForPasteOf>): readonly number[] => {
  if (copied === null || copied.kind !== 'task') throw new Error(`not a task copy: ${JSON.stringify(copied)}`)
  return (copied as unknown as { uids: readonly number[] }).uids
}

describe('copiedForPasteOf -- the seam the copy key goes through', () => {
  it('FR-033 MANY_TASKS_ALL_COPIED: two Tasks and no task group -> a task copy carrying both', () => {
    const copied = copiedForPasteOf([], picked(task(7), task(3)))
    expect(copied?.kind).toBe('task')
    expect([...uidsOf(copied)].sort((a, b) => a - b)).toEqual([3, 7])
  })

  it('FR-033 MANY_TASKS_ALL_COPIED: three Tasks -> all three, none twice', () => {
    const uids = uidsOf(copiedForPasteOf([], picked(task(5), task(9), task(2))))
    expect([...uids].sort((a, b) => a - b)).toEqual([2, 5, 9])
  })

  it('control: one Task and no task group -> a task copy of that one', () => {
    expect(uidsOf(copiedForPasteOf([], picked(task(4))))).toEqual([4])
  })

  it('CM-8 (one or more Tasks): only the Task items are carried; other selected kinds are not Tasks', () => {
    const copied = copiedForPasteOf(
      [],
      picked(task(8), { kind: 'dependency', successorUid: 8, ordinal: 0 }, { kind: 'commentBox', id: 'c-1' }, task(6)),
    )
    expect([...uidsOf(copied)].sort((a, b) => a - b)).toEqual([6, 8])
  })

  it('CM-8 (one or more Tasks) / copyTaken: nothing chosen -> nothing to copy (null)', () => {
    expect(copiedForPasteOf([], NOTHING)).toBeNull()
  })

  it('CM-8 (one or more Tasks) / copyTaken: only non-Task items chosen -> null', () => {
    expect(copiedForPasteOf([], picked({ kind: 'highlightBox', id: 'h-1' }))).toBeNull()
  })

  // Why: JDG-4639 overturned CR-541 section 11 row 8; IMPS-2044 keeps the two selections apart, so the seam never
  // sees a task group and Tasks together: picking the Tasks empties the task-group choice the copy reads.
  it('IMPS-2044: a task group chosen, then two Tasks picked -> the choice is emptied and the two Tasks are copied', () => {
    const chosen: SelectionValues = { ...emptySelectionValues, chosenTaskGroups: ['task-group-a'] }
    const after = stepSelectionValues(chosen, { type: 'objectsPicked', pickedObjects: picked(task(1), task(2)) }).state
    expect(after.chosenTaskGroups).toEqual([])
    const current = after.currentSelectionState
    expect(current.kind).toBe('objectsSelected')
    const selected = current.kind === 'objectsSelected' ? current.selectedObjects : NOTHING
    expect([...uidsOf(copiedForPasteOf(after.chosenTaskGroups, selected))].sort((a, b) => a - b)).toEqual([1, 2])
  })

  it('FR-033 (task group half) control: one task group and no Task -> the task group is copied', () => {
    expect(copiedForPasteOf(['task-group-b'], NOTHING)).toEqual({ kind: 'taskGroup', taskGroupId: 'task-group-b' })
  })
})

// Why: these two are the parent brief's seam contract; no clause of docs/spec decides them
// (PND-449 records them as the old behavior). Kept apart so a spec reader can drop them.
describe('copiedForPasteOf -- the brief contract, NOT a spec clause', () => {
  it('brief: the task copy lists the Tasks in pick order (SL-7b keeps that order)', () => {
    expect(uidsOf(copiedForPasteOf([], picked(task(7), task(3), task(5))))).toEqual([7, 3, 5])
  })

  it('brief: two task groups chosen at copy time -> null, whatever Tasks are chosen', () => {
    expect(copiedForPasteOf(['task-group-a', 'task-group-b'], NOTHING)).toBeNull()
    expect(copiedForPasteOf(['task-group-a', 'task-group-b'], picked(task(1)))).toBeNull()
  })
})

const P = 1
const A = 2
const A1 = 3
const B = 4
const COPY = keyOf('C', { isCtrlPressed: true })
const PASTE = keyOf('V', { isCtrlPressed: true })
const TASK_GROUP_PANEL = bare(rowOf('T-103', 'U-22').by['確定名（英）'] ?? '')
const RS_27_WORDS: string = (DISPLAY_WORDS.reasons as { specTableRowId: string; text: { ja: string } }[]).find(
  (one) => one.specTableRowId === 'RS-27',
)!.text.ja

// Why: P on task-group-1 holds A (task-group-2), A holds A1 (task-group-3); B is a root on task-group-1. Dates differ
// so no two bars overlap and every bar has its own body to press.
const wbsDocument = (): Record<string, unknown> =>
  taskGroupDocument(
    [
      { id: 'task-group-1', parentId: null },
      { id: 'task-group-2', parentId: null },
      { id: 'task-group-3', parentId: null },
    ],
    {},
    {
      tasks: [
        taskOf(P, { name: 'P', start: '2026-04-06T08:00:00', finish: '2026-04-10T17:00:00', grs: { taskGroupId: 'task-group-1' } }),
        taskOf(A, {
          name: 'A',
          parentTaskUid: P,
          start: '2026-04-13T08:00:00',
          finish: '2026-04-17T17:00:00',
          grs: { taskGroupId: 'task-group-2' },
        }),
        taskOf(A1, {
          name: 'A1',
          parentTaskUid: A,
          start: '2026-04-20T08:00:00',
          finish: '2026-04-24T17:00:00',
          grs: { taskGroupId: 'task-group-3' },
        }),
        taskOf(B, { name: 'B', start: '2026-04-27T08:00:00', finish: '2026-05-01T17:00:00', grs: { taskGroupId: 'task-group-1' } }),
      ],
    },
  )

const benches: ShellBench[] = []
afterEach(() => {
  for (const one of benches.splice(0)) one.restore()
})

interface Staged {
  readonly bench: ShellBench
  pickTasks(uids: readonly number[]): void
  tasks(): any[]
  taskGroupOfTask(uid: number): string | undefined
}

function staged(): Staged {
  const bench = shell(wbsDocument())
  benches.push(bench)
  const middleOf = (uid: number): { x: number; y: number } => {
    const drawn = (bench.loop.current()?.geometry.tasks as any[] | undefined)?.find((one) => one.taskUid === uid)
    if (drawn?.plan?.form !== 'outline') throw new Error(`premise: Task ${uid} has no bar body to press`)
    const xs = drawn.plan.points.map((one: any) => one.x)
    const ys = drawn.plan.points.map((one: any) => one.y)
    return { x: (Math.min(...xs) + Math.max(...xs)) / 2, y: (Math.min(...ys) + Math.max(...ys)) / 2 }
  }
  const schedule = (): any => (bench.loop.document() as any).scheduleData
  return {
    bench,
    // Spec: SL-2, SL-4
    pickTasks: (uids) => {
      uids.forEach((uid, index) => {
        const at = middleOf(uid)
        bench.click(at.x, at.y, index === 0 ? {} : { isShiftPressed: true })
      })
    },
    tasks: () => schedule().tasks,
    taskGroupOfTask: (uid) => schedule().tasks.find((one: any) => one.uid === uid)?.grs?.taskGroupId,
  }
}

const copyThenPaste = (uids: readonly number[]) => {
  const stage = staged()
  const before = new Set<number>(stage.tasks().map((one) => one.uid))
  stage.pickTasks(uids)
  stage.bench.send(COPY)
  stage.bench.send(PASTE)
  const made = stage.tasks().filter((one) => !before.has(one.uid))
  return { stage, made, byName: new Map<string, any>(made.map((one) => [one.name, one])) }
}

describe('FR-033 through the shell -- Ctrl+C then Ctrl+V on several picked Tasks', () => {
  // Spec: IMPS-293
  it('FR-033 MANY_TASKS_ALL_COPIED: two leaf Tasks picked -> two copies, each on its source task group', () => {
    const { stage, made, byName } = copyThenPaste([A1, B])
    expect(made.map((one) => one.name).sort()).toEqual(['A1', 'B'])
    expect(stage.taskGroupOfTask(byName.get('A1').uid), 'SAME_TASK_GROUP for A1').toBe('task-group-3')
    expect(stage.taskGroupOfTask(byName.get('B').uid), 'SAME_TASK_GROUP for B').toBe('task-group-1')
  })

  it('FR-033 PARENT_FROM_THE_TASK_GROUP: no task group here derives from a Task, so each copy whose parent is not copied is a root', () => {
    const { byName } = copyThenPaste([A1, B])
    expect(Object.hasOwn(byName.get('A1'), 'parentTaskUid'), 'A1 copy does not carry the link to A').toBe(false)
    expect(Object.hasOwn(byName.get('B'), 'parentTaskUid'), 'B copy is at the top').toBe(false)
  })

  it('FR-033 NO_SAME_UID: no copy wears a source UID', () => {
    const { stage, made } = copyThenPaste([A1, B])
    expect(made, 'premise: both copies were made').toHaveLength(2)
    expect(stage.tasks().map((one) => one.uid).sort((a, b) => a - b), 'the four sources keep their UIDs').toEqual(
      expect.arrayContaining([P, A, A1, B]),
    )
    for (const one of made) expect([P, A, A1, B]).not.toContain(one.uid)
  })

  // Spec: IMPS-294
  it('FR-033 ONLY_CHOSEN_COPIED: descendant picked FIRST, then its ancestor -> the subtree once', () => {
    const { made, byName } = copyThenPaste([A1, A])
    expect(made.map((one) => one.name).sort()).toEqual(['A', 'A1'])
    expect(Object.hasOwn(byName.get('A'), 'parentTaskUid'), 'P is not copied and task-group-2 derives from no Task: the root').toBe(false)
    expect(byName.get('A1')?.parentTaskUid, 'inside the subtree the parent is the copy').toBe(byName.get('A')?.uid)
  })

  it('FR-033 MANY_TASKS_ALL_COPIED + ONLY_CHOSEN_COPIED: A, A1 and B picked -> A, A1, B once each', () => {
    const { made } = copyThenPaste([B, A1, A])
    expect(made.map((one) => one.name).sort()).toEqual(['A', 'A1', 'B'])
  })

  it('control (passes even if only the first Task were kept): ancestor picked first -> the subtree once', () => {
    const { made } = copyThenPaste([A, A1])
    expect(made.map((one) => one.name).sort()).toEqual(['A', 'A1'])
  })

  it('control: one leaf Task picked -> exactly one copy', () => {
    const { made } = copyThenPaste([B])
    expect(made.map((one) => one.name)).toEqual(['B'])
  })
})

// Why: brief contract only (see the seam block above); the RS-27 fall-through itself is
// T-293 copyTaken, but no clause says two chosen task groups are an uncopyable choice.
describe('two task groups chosen at copy time -- the brief contract, NOT a spec clause', () => {
  it('brief + copyTaken RS-27: Ctrl+C with two task groups chosen is told RS-27 and holds nothing to paste', () => {
    let built: ShellBench | null = null
    let pickTaskGroup: ((taskGroupId: string, adding: boolean) => void) | null = null
    for (const modifier of ['isCtrlPressed', 'isShiftPressed', 'isMetaPressed'] as const) {
      const trial = shell(wbsDocument())
      benches.push(trial)
      const pick = (taskGroupId: string, adding: boolean): void => {
        trial.aim({ part: TASK_GROUP_PANEL, entry: null, format: null, taskGroupId: taskGroupId, resourceUid: null, dividerPanel: null, notificationDismissKey: null } as never)
        trial.click(60, 120, adding ? { [modifier]: true } : {})
        trial.aim(null)
      }
      pick('task-group-1', false)
      pick('task-group-2', true)
      if (trial.last().taskGroupPanel.titles.filter((one) => one.isSelected).length === 2) {
        built = trial
        pickTaskGroup = pick
        break
      }
    }
    expect(built, 'premise: some modifier picks two task groups (FR-085)').not.toBeNull()
    const before = JSON.stringify(built!.loop.document())
    built!.send(COPY)
    expect(built!.notifications(), 'the copy carries RS-27, which is not shown (CR-712)').not.toContain(RS_27_WORDS)
    expect(JSON.stringify(built!.loop.document()), 'a copy is not an edit').toBe(before)
    pickTaskGroup!('task-group-3', false)
    built!.send(PASTE)
    expect(JSON.stringify(built!.loop.document()), 'nothing was held, so the paste adds nothing').toBe(before)
  })

  it('control: Ctrl+C with one task group chosen, then Ctrl+V -> the document changes', () => {
    const trial = shell(wbsDocument())
    benches.push(trial)
    trial.aim({ part: TASK_GROUP_PANEL, entry: null, format: null, taskGroupId: 'task-group-3', resourceUid: null, dividerPanel: null, notificationDismissKey: null } as never)
    trial.click(60, 120)
    trial.aim(null)
    const before = JSON.stringify(trial.loop.document())
    trial.send(COPY)
    trial.send(PASTE)
    expect(JSON.stringify(trial.loop.document())).not.toBe(before)
  })
})
