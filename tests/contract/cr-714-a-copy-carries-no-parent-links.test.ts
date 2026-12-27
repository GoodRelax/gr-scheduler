// File: cr-714-a-copy-carries-no-parent-links.test: CR-714 (JDG-1736, DFC-2270): a copy carries no parent task link -- T-223 DU-1 and DU-2, at the use-case seam.

import { readRepoFile } from '../spec-files'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import { documentFromJson } from '../../src/adapter/document-codec/document-codec'
import type { Document } from '../../src/entity/document-model/document/document'
import type { Task, TaskGroup } from '../../src/entity/document-model/schedule/schedule'
import { editTaskGroup, type TaskGroupCommand } from '../../src/use-case/edit-document/edit-document'
import { editTask } from '../../src/use-case/edit-document/edit-task'

const PAIRED =
  'コピー元の親もコピーするとき、`GRS` は、コピーの親タスクを、コピー元の親のコピーにすること。'
const INFERRED =
  'コピー元の親をコピーしないとき（コピー元が親を持たないときを含む）、`GRS` は、コピーの親タスクを、コピーを載せたタスクグループから推定すること'
const OWN_TASK_GROUP =
  'もしコピーを載せたタスクグループの導出元がコピー自身かコピー元である場合、`GRS` は、`DU-1` のたどりを、コピーを載せたタスクグループの親のタスクグループから始めること。'
const DERIVED_TASK_GROUP =
  '代表のタスク（`representativeTaskUid`）を持つタスクグループを代表の `Task` と一緒にコピーしたとき、`GRS` は、コピーのタスクグループの代表のタスクを、代表の `Task` のコピーにすること。'

const REQUIREMENTS = readRepoFile(join(process.cwd(), 'docs', 'spec', '01-04-requirements.md'), 'utf8')
const TEMPLATE_TEXT = readRepoFile(
  join(process.cwd(), 'src', 'framework', 'single-html-shell', 'startup-template.json'),
  'utf8',
)
const DEFAULT_TASK_GROUP_NAME = 'Row'

// Spec: T-223, DU-1, DU-2
describe('T-223 DU-1 / DU-2 -- the clauses this file is driven by still stand', () => {
  it.each([
    PAIRED,
    INFERRED,
    OWN_TASK_GROUP,
    DERIVED_TASK_GROUP,
    '`GRS` は、コピーのタスクグループ名を、複製元の名前のまま写すこと（名前の無いタスクグループは名前の無いまま、表 T-389 の `IMPS-237`・`IMPS-241` と同じ作法）。',
    '代表のタスクを持つタスクグループを、代表の `Task` をコピーせずにコピーしたとき、`GRS` は、コピーのタスクグループの `representativeTaskUid` を書かないこと。',
  ])('%s', (clause) => {
    expect(REQUIREMENTS).toContain(clause)
  })
})

// Why: Q holds P, P holds C (C is a leaf, so it rides on P's task group, FR-058); X holds Y; D derives task group G_D but
// rides on X's task group; M is a hand-made task group. Q, P and X ride on the task groups they derive.
const Q = 1
const P = 2
const C = 3
const X = 4
const Y = 5
const D = 6
const G_Q = 'task-group-q'
const G_P = 'task-group-p'
const G_X = 'task-group-x'
const G_D = 'task-group-d'
const G_M = 'task-group-m'

function baseDocument(): Document {
  const read = documentFromJson(TEMPLATE_TEXT)
  if (!read.ok) throw new Error('the bundled template is not a GRS JSON document')
  const sample = read.document.scheduleData.tasks?.[0] as Task
  const ridesOn = new Map<number, string>([[Q, G_Q], [P, G_P], [C, G_P], [X, G_X], [Y, G_X], [D, G_X]])
  // Why: a figure task holds no record and no links; the template's first task holds both.
  const { actualStart: _a, stop: _s, actualFinish: _f, resume: _r, resumeValid: _v, predecessorLinks: _l, parentTaskUid: _p, ...bare } =
    sample
  const task = (uid: number, parentTaskUid: number | null, name: string): Task => ({
    ...bare,
    uid,
    ...(parentTaskUid === null ? {} : { parentTaskUid }),
    siblingIndex: uid,
    name,
    percentComplete: 0,
    grs: { style: sample.grs.style, taskGroupId: ridesOn.get(uid) as string },
  })
  const sampleTaskGroup = read.document.scheduleData.taskGroups?.[0] as TaskGroup
  const NAMES = new Map<number, string>([[Q, 'Design'], [P, 'Screens'], [X, 'Build'], [D, 'Database']])
  const row = (id: string, parentId: string | null, derivedFromTaskUid: number | null, order: number): TaskGroup => {
    const { name: _name, parentTaskGroupId: _parent, representativeTaskUid: _represented, ...kept } = sampleTaskGroup
    return {
      ...kept,
      id,
      ...(parentId === null ? {} : { parentTaskGroupId: parentId }),
      ...(derivedFromTaskUid === null
        ? { name: 'Phase 2' }
        : { name: NAMES.get(derivedFromTaskUid) as string, representativeTaskUid: derivedFromTaskUid }),
      siblingIndex: order,
    }
  }
  const { assignments: _noAssignments, ...scheduleData } = read.document.scheduleData
  return {
    ...read.document,
    scheduleData: {
      ...scheduleData,
      highestIssuedUid: 100,
      tasks: [task(Q, null, 'Design'), task(P, Q, 'Screens'), task(C, P, 'Login screen'), task(X, null, 'Build'),
        task(Y, X, 'Backend'), task(D, X, 'Database')],
      taskGroups: [row(G_Q, null, Q, 0), row(G_P, G_Q, P, 0), row(G_X, null, X, 1), row(G_D, null, D, 2),
        row(G_M, null, null, 3)],
    },
  }
}

function pasted(document: Document, sourceUids: number[], taskGroupIdOf: Record<number, string> = {}): Document {
  const placement = { shiftMinutes: 0, taskGroupIdBySourceTaskUid: taskGroupIdOf }
  const result = editTask(document, { type: 'pasteTasks', sourceTaskUids: sourceUids, placement }, DEFAULT_TASK_GROUP_NAME)
  if (!result.ok) throw new Error(`the paste was refused: ${JSON.stringify(result.refusals)}`)
  return result.document
}

function grouped(document: Document, command: TaskGroupCommand): Document {
  const result = editTaskGroup(document, command, DEFAULT_TASK_GROUP_NAME)
  if (!result.ok) throw new Error(`the task group edit was refused: ${JSON.stringify(result.refusals)}`)
  return result.document
}

const parentOf = (document: Document, uid: number): number | null | undefined =>
  document.scheduleData.tasks?.find((one) => one.uid === uid)?.parentTaskUid
const madeIn = (before: Document, after: Document): Task[] =>
  (after.scheduleData.tasks ?? []).filter((one) => !(before.scheduleData.tasks ?? []).some((old) => old.uid === one.uid))
const copyNamed = (before: Document, after: Document, name: string): Task => {
  const found = madeIn(before, after).find((one) => one.name === name)
  if (found === undefined) throw new Error(`no copy of ${name}`)
  return found
}
const taskGroupNamed = (document: Document, id: string): TaskGroup => {
  const found = document.scheduleData.taskGroups?.find((one) => one.id === id)
  if (found === undefined) throw new Error(`no task group ${id}`)
  return found
}

// Spec: DU-1
describe('DU-1 PAIRED: a parent copied with its child pairs up with the child copy', () => {
  it('Ctrl+C on P and C, Ctrl+V -> the copy of C sits under the copy of P', () => {
    const before = baseDocument()
    const after = pasted(before, [P, C])
    expect(copyNamed(before, after, 'Login screen').parentTaskUid).toBe(copyNamed(before, after, 'Screens').uid)
  })
})

// Spec: DU-1
describe('DU-1 INFERRED: a copy whose parent is not copied takes its parent from where it lands', () => {
  it('a leaf pasted in place rides on P\'s task group -> P, the same parent as before', () => {
    const before = baseDocument()
    expect(copyNamed(before, pasted(before, [C]), 'Login screen').parentTaskUid).toBe(P)
  })

  it('OWN_TASK_GROUP: P pasted in place rides on the task group P derives -> the walk starts above it, so Q', () => {
    const before = baseDocument()
    expect(copyNamed(before, pasted(before, [P]), 'Screens').parentTaskUid).toBe(Q)
  })

  it('a Ctrl+drag that drops C on X\'s task group -> X', () => {
    const before = baseDocument()
    expect(copyNamed(before, pasted(before, [C], { [C]: G_X }), 'Login screen').parentTaskUid).toBe(X)
  })

  it('dropped on a hand-made task group at the top -> no derived task group on the way up, so the root', () => {
    const before = baseDocument()
    expect(copyNamed(before, pasted(before, [C], { [C]: G_M }), 'Login screen').parentTaskUid).toBeUndefined()
  })

  it('a root Task (no parent at all) dropped on P\'s task group -> P', () => {
    const before = baseDocument()
    expect(copyNamed(before, pasted(before, [X], { [X]: G_P }), 'Build').parentTaskUid).toBe(P)
  })

  it('no original Task changes its parent', () => {
    const before = baseDocument()
    const after = pasted(before, [C, X], { [C]: G_X, [X]: G_P })
    for (const one of before.scheduleData.tasks ?? []) expect(parentOf(after, one.uid), `Task ${one.uid}`).toBe(one.parentTaskUid)
  })
})

// Spec: DU-2
describe('DU-2 DERIVED_TASK_GROUP: a copied derived task group follows its Task\'s copy, or settles its name', () => {
  const NEW_P = 'task-group-p-copy'
  const NEW_D = 'task-group-d-copy'

  it('task group P copied under X: the copy task group derives from the copy of P, whose parent is inferred as X', () => {
    const before = baseDocument()
    const after = grouped(before, { type: 'pasteTaskGroupSubtree', sourceTaskGroupId: G_P, parentTaskGroupId: G_X, newTaskGroupIdBySourceTaskGroupId: { [G_P]: NEW_P } })
    const copyOfP = copyNamed(before, after, 'Screens')
    expect(taskGroupNamed(after, NEW_P).representativeTaskUid).toBe(copyOfP.uid)
    expect(copyOfP.parentTaskUid, 'inferred from X\'s task group, above the copy\'s own task group').toBe(X)
    expect(copyNamed(before, after, 'Login screen').parentTaskUid, 'PAIRED inside the copied task group').toBe(copyOfP.uid)
  })

  it('task group D copied without D (D rides on X\'s task group) -> the copy keeps the name and derives from nothing', () => {
    const before = baseDocument()
    const after = grouped(before, { type: 'pasteTaskGroupSubtree', sourceTaskGroupId: G_D, newTaskGroupIdBySourceTaskGroupId: { [G_D]: NEW_D } })
    expect(taskGroupNamed(after, NEW_D).representativeTaskUid).toBeUndefined()
    expect(taskGroupNamed(after, NEW_D).name).toBe('Database')
  })

  it('DFC-2270: moving either copy task group never changes an original Task\'s parent', () => {
    const before = baseDocument()
    let after = grouped(before, { type: 'pasteTaskGroupSubtree', sourceTaskGroupId: G_P, parentTaskGroupId: G_X, newTaskGroupIdBySourceTaskGroupId: { [G_P]: NEW_P } })
    after = grouped(after, { type: 'pasteTaskGroupSubtree', sourceTaskGroupId: G_D, newTaskGroupIdBySourceTaskGroupId: { [G_D]: NEW_D } })
    after = grouped(after, { type: 'moveTaskGroup', taskGroupId: NEW_P, parentTaskGroupId: G_M, siblingIndex: 0 })
    after = grouped(after, { type: 'moveTaskGroup', taskGroupId: NEW_D, parentTaskGroupId: G_P, siblingIndex: 0 })
    for (const one of before.scheduleData.tasks ?? []) expect(parentOf(after, one.uid), `Task ${one.uid}`).toBe(one.parentTaskUid)
    expect(copyNamed(before, after, 'Screens').parentTaskUid, 'the copy of P followed its task group to the top').toBeUndefined()
  })
})
