// File: e24-paste-refused-while-several-task-groups-are-chosen.test: E-24 (CR-541) spec-only cases: a copied Task pasted while two or more task groups are chosen is refused (FR-033).

import { afterEach, describe, expect, it } from 'vitest'

import { bare, specTable } from './spec-table'
import {
  DISPLAY_WORDS,
  keyOf,
  REQUIREMENTS,
  taskGroupDocument,
  rowOf,
  shell,
  taskOf,
  type ShellBench,
} from '../unit/cr-541-stage'

// Why: E-24 names no kind of copy, so it binds every paste FR-033 makes, a Task paste included.
const SEVERAL_TARGET_TASK_GROUPS_REFUSED =
  'もし貼り付け先の選択にタスクグループが 2 つ以上ある場合、`GRS` は、貼り付けを受け付けないこと。'
const TARGET_IS_THE_CHOSEN_TASK_GROUP = '`GRS` は、貼り付け先を、選んでいるタスクグループの子にすること。'
const SAME_TASK_GROUP = '`Task` を単独で（タスクグループごとではなく）貼り付けたとき、`GRS` は、複製した各 `Task` を、複製元と同じタスクグループに載せること。複製元のタスクグループが `allowedEditorGroupName` を名乗っている間、`Task` を貼り付けたとき、`GRS` は、`IMPS-286` に代えて `IMPS-287` に従うこと。'
const EDIT_PERMISSION_FOLLOWS_THE_CHOSEN_TASK_GROUP =
  '複製元のタスクグループが `allowedEditorGroupName` を名乗っている間、`Task` を貼り付けたとき、`GRS` は、複製した `Task` を、複製元のタスクグループに代えて、選んでいる自分のタスクグループに載せること（`IMPS-286` のただ 1 つの例外）。'
const MANY_TASKS_ALL_COPIED =
  '選択に `Task` が 2 つ以上ある間、コピーし貼り付けたとき、`GRS` は、選ばれた `Task` をすべて複製すること。'
// Why: CR-714 (JDG-1736) replaced "the copy keeps its source's parent" with a parent inferred from the landing task group.
// Spec: DU-1
const PARENT_FROM_THE_TASK_GROUP =
  'コピー元に親がないか作成者が親を複製しないとき、`GRS` はコピーの所属先から根へたどって最初に導出元を持つタスクグループの導出元をコピーの親にすること（表 T-015a の `HM-12`）。もし所属先の導出元がコピーかコピー元である場合、`GRS` は所属先の親のタスクグループからたどること。もし導出元がコピーの配下のタスクである場合、`GRS` は該当するタスクグループを飛ばすこと。もし親の候補がない場合、`GRS` はコピーを根に置くこと。'
const NO_SAME_UID = '`GRS` は、複製した `Task` に、複製元と同じ `UID` を使わないこと。'
const REASON_IS_A_T233_ROW = '`GRS` は、通知が運ぶ理由を 表 T-233 の行とすること。'

describe('FR-033 / T-233 -- the clauses this file is driven by still stand', () => {
  it.each([
    SEVERAL_TARGET_TASK_GROUPS_REFUSED,
    TARGET_IS_THE_CHOSEN_TASK_GROUP,
    SAME_TASK_GROUP,
    EDIT_PERMISSION_FOLLOWS_THE_CHOSEN_TASK_GROUP,
    MANY_TASKS_ALL_COPIED,
    PARENT_FROM_THE_TASK_GROUP,
    NO_SAME_UID,
    REASON_IS_A_T233_ROW,
  ])('%s', (clause) => {
    expect(REQUIREMENTS).toContain(clause)
  })
})

const COPY = keyOf('C', { isCtrlPressed: true })
const PASTE = keyOf('V', { isCtrlPressed: true })
const TASK_GROUP_PANEL = bare(rowOf('T-103', 'U-22').by['確定名（英）'] ?? '')
const EDIT_PERMISSION_NAME = 'fixture edit permission'

// Why: no T-233 row names the E-24 refusal, so the case asks only what REASON_IS_A_T233_ROW
// asks: the words told are the words of some T-233 row.
const T233_IDS = new Set(specTable('T-233').rows.map((one) => one.id))
const T233_WORDS: readonly string[] = (DISPLAY_WORDS.reasons as { specTableRowId: string; text: { ja: string } }[])
  .filter((one) => T233_IDS.has(one.specTableRowId))
  .map((one) => one.text.ja)

// Why: one Task per task group, all at the WBS top, so PARENT_FROM_THE_TASK_GROUP and "nothing chosen -> top"
// agree on where a copy root goes.
const threeTaskGroups = (editPermissionOnTaskGroupOne: boolean): Record<string, any> => {
  const document = taskGroupDocument([
    { id: 'task-group-1', parentId: null },
    { id: 'task-group-2', parentId: null },
    { id: 'task-group-3', parentId: null },
  ])
  const taskName = (uid: number): Record<string, unknown> => ({ name: `T${uid}`, grs: { taskGroupId: `task-group-${uid}` } })
  document.scheduleData.tasks = [taskOf(1, taskName(1)), taskOf(2, taskName(2)), taskOf(3, taskName(3))]
  if (editPermissionOnTaskGroupOne) document.scheduleData.taskGroups[0].allowedEditorGroupName = EDIT_PERMISSION_NAME
  return document
}

const benches: ShellBench[] = []
afterEach(() => {
  for (const one of benches.splice(0)) one.restore()
})

interface Stage {
  readonly bench: ShellBench
  copyTasks(uids: readonly number[]): void
  pickTaskGroup(taskGroupId: string, adding: boolean): void
  pickedTaskGroups(): readonly string[]
  tasks(): any[]
  taskGroupOfTask(uid: number): string | undefined
}

function stageOf(document: Record<string, any>, modifier: 'isCtrlPressed' | 'isShiftPressed' | 'isMetaPressed'): Stage {
  const bench = shell(document)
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
    copyTasks: (uids) => {
      uids.forEach((uid, index) => {
        const at = middleOf(uid)
        bench.click(at.x, at.y, index === 0 ? {} : { isShiftPressed: true })
      })
      bench.send(COPY)
    },
    pickTaskGroup: (taskGroupId, adding) => {
      bench.aim({ part: TASK_GROUP_PANEL, entry: null, format: null, taskGroupId: taskGroupId, resourceUid: null, dividerPanel: null, notificationDismissKey: null } as never)
      bench.click(60, 120, adding ? { [modifier]: true } : {})
      bench.aim(null)
    },
    pickedTaskGroups: () => bench.last().taskGroupPanel.titles.filter((one) => one.isSelected).map((one) => one.taskGroupId),
    tasks: () => schedule().tasks,
    taskGroupOfTask: (uid) => schedule().tasks.find((one: any) => one.uid === uid)?.grs?.taskGroupId,
  }
}

const copyTasks = (stage: Stage, uids: readonly number[]): void => stage.copyTasks(uids)

// Why: no row names the modifier that adds a task group to the picked task groups (as in the cr-541 Q15
// case), so each is tried on a fresh shell; the premise fails only when none picks two.
function copiedThenTwoTaskGroupsPicked(document: () => Record<string, any>, uids: readonly number[]): Stage {
  for (const modifier of ['isCtrlPressed', 'isShiftPressed', 'isMetaPressed'] as const) {
    const stage = stageOf(document(), modifier)
    copyTasks(stage, uids)
    stage.pickTaskGroup('task-group-2', false)
    stage.pickTaskGroup('task-group-3', true)
    if (stage.pickedTaskGroups().length === 2) return stage
  }
  throw new Error('premise: some modifier picks two task groups (FR-085)')
}

const toldAT233Reason = (notifications: readonly string[]): boolean =>
  notifications.some((text) => T233_WORDS.some((words) => text.includes(words)))

function expectRefused(stage: Stage): void {
  const before = JSON.stringify(stage.bench.loop.document())
  const toldBefore = stage.bench.notifications().length
  stage.bench.send(PASTE)
  expect(JSON.stringify(stage.bench.loop.document()), 'the paste is not accepted: the document is unchanged').toBe(before)
  const told = stage.bench.notifications()
  const raised = told.slice(toldBefore)
  expect(raised.every((text) => toldAT233Reason([text])), `FR-076 (CR-712): a reason shown is a T-233 row, and RS-27 is not shown (told: ${JSON.stringify(told)})`).toBe(true)
}

describe('E-24 -- a copied Task pasted while two task groups are chosen is refused', () => {
  // Spec: IMPS-302
  it(`${SEVERAL_TARGET_TASK_GROUPS_REFUSED} -- one copied Task`, () => {
    expectRefused(copiedThenTwoTaskGroupsPicked(() => threeTaskGroups(false), [1]))
  })

  it(`${SEVERAL_TARGET_TASK_GROUPS_REFUSED} -- two copied Tasks`, () => {
    expectRefused(copiedThenTwoTaskGroupsPicked(() => threeTaskGroups(false), [1, 2]))
  })

  // Why: here EDIT_PERMISSION_FOLLOWS_THE_CHOSEN_TASK_GROUP makes the chosen task group the landing task group, so two
  // chosen task groups leave the landing task group undecided -- the reading of E-24 least open to doubt.
  it(`${SEVERAL_TARGET_TASK_GROUPS_REFUSED} -- one Task copied from an editPermission task group`, () => {
    expectRefused(copiedThenTwoTaskGroupsPicked(() => threeTaskGroups(true), [1]))
  })
})

const newTasks = (stage: Stage, act: () => void): any[] => {
  const before = new Set<number>(stage.tasks().map((one) => one.uid))
  act()
  return stage.tasks().filter((one) => !before.has(one.uid))
}

// Why: these pass today and must keep passing once the refusal is hoisted; a refusal that
// also caught one chosen task group or none would turn them red.
describe('controls -- one task group or no task group chosen, the Task paste goes through', () => {
  it(`${SAME_TASK_GROUP} -- one copied Task, ONE task group chosen: one copy, on its source task group`, () => {
    const stage = stageOf(threeTaskGroups(false), 'isCtrlPressed')
    copyTasks(stage, [1])
    stage.pickTaskGroup('task-group-2', false)
    expect(stage.pickedTaskGroups(), 'premise: one task group is chosen').toEqual(['task-group-2'])
    const made = newTasks(stage, () => stage.bench.send(PASTE))
    expect(made.map((one) => one.name)).toEqual(['T1'])
    expect(stage.taskGroupOfTask(made[0].uid), 'SAME_TASK_GROUP').toBe('task-group-1')
  })

  it(`${MANY_TASKS_ALL_COPIED} -- two copied Tasks, ONE task group chosen: two copies`, () => {
    const stage = stageOf(threeTaskGroups(false), 'isCtrlPressed')
    copyTasks(stage, [1, 2])
    stage.pickTaskGroup('task-group-3', false)
    expect(stage.pickedTaskGroups(), 'premise: one task group is chosen').toEqual(['task-group-3'])
    const made = newTasks(stage, () => stage.bench.send(PASTE))
    expect(made.map((one) => one.name).sort()).toEqual(['T1', 'T2'])
  })

  it(`${PARENT_FROM_THE_TASK_GROUP} / ${NO_SAME_UID} -- one copied Task, NO task group chosen`, () => {
    const stage = stageOf(threeTaskGroups(false), 'isCtrlPressed')
    copyTasks(stage, [1])
    expect(stage.pickedTaskGroups(), 'premise: no task group is chosen').toEqual([])
    const made = newTasks(stage, () => stage.bench.send(PASTE))
    expect(made.map((one) => one.name)).toEqual(['T1'])
    expect(made[0].uid, 'NO_SAME_UID').not.toBe(1)
    expect(made[0].parentTaskUid, 'task-group-1 derives from no Task, so the inferred parent is the root').toBeUndefined()
    expect(stage.taskGroupOfTask(made[0].uid), 'SAME_TASK_GROUP').toBe('task-group-1')
  })
})

// Why: the control of the editPermission refusal case above; it reads the FR-033 exception, not
// E-24, so hoisting the E-24 refusal alone does not turn it green.
describe('FR-033 editPermission exception -- one task group chosen, the copy lands on it', () => {
  // Temporary: spec says a copy from an editPermission task group lands on the chosen task group (FR-033); here it lands on its source task group (DFC-730). Until: DFC-730 is fixed.
  it.fails(`${EDIT_PERMISSION_FOLLOWS_THE_CHOSEN_TASK_GROUP} -- one Task from an editPermission task group, ONE task group chosen`, () => {
    const stage = stageOf(threeTaskGroups(true), 'isCtrlPressed')
    copyTasks(stage, [1])
    stage.pickTaskGroup('task-group-2', false)
    expect(stage.pickedTaskGroups(), 'premise: one task group is chosen').toEqual(['task-group-2'])
    const made = newTasks(stage, () => stage.bench.send(PASTE))
    expect(made.map((one) => one.name)).toEqual(['T1'])
    expect(stage.taskGroupOfTask(made[0].uid), 'the copy lands on the chosen task group').toBe('task-group-2')
  })
})
