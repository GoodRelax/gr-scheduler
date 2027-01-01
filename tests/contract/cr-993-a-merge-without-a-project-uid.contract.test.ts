// File: cr-993-a-merge-without-a-project-uid.contract.test: which task a repeated merge proposes, and what the merge leaves behind.

import { describe, expect, it } from 'vitest'

import { documentFromJson, documentFromMspdi, jsonFromDocument, mspdiFromDocument } from '../../src/adapter/document-codec/document-codec'
import type { Document } from '../../src/entity/document-model/document/document'
import { withoutBaseline } from '../../src/use-case/import-document/import-document'
import { taskGroupDocument, taskOf } from '../unit/cr-541-stage'
import {
  accepted, ALL_DIFFERENT, ALL_SAME, FORMATS, LATER, merge, tasksOf,
} from './merge-again-stage'

type Format = typeof FORMATS[number]
const GROUP_ID = 'aaaaaaaa-0000-4000-8000-000000000001'
const DESIGN = planOf('Design')
const OTHER_DESIGN = planOf('Design', LATER)
const SAVED_AT = '2027-01-01T09:00:00'
const LATER_START = '2027-01-05T08:00:00'
const THIRD_FINISH = '2027-01-22T17:00:00'

/** @purity pure */
function planOf(name: string, finish = '2027-01-08T17:00:00'): Document {
  const tasks = [taskOf(1, { name, start: '2027-01-04T08:00:00', finish, grs: { taskGroupId: GROUP_ID } })]
  return taskGroupDocument([{ id: GROUP_ID, parentId: null }], {}, { tasks }) as Document
}

/** @purity pure */
function exportedCopyOf(document: Document, format: Format): Document {
  const read = format === 'mspdi'
    ? documentFromMspdi(mspdiFromDocument(document, SAVED_AT).text, document)
    : documentFromJson(jsonFromDocument(document))
  if (!read.ok) throw new Error(JSON.stringify(read))
  return read.document
}

/** @purity pure */
function candidateUidsOf(current: Document, incoming: Document, format: Format): number[] {
  const outcome = merge(current, incoming, format, null)
  if (outcome.ok || outcome.refusal.reason !== 'mappingNotChosen') throw new Error('Expected difference review')
  return outcome.refusal.candidates.map((candidate) => candidate.currentTaskUid)
}

/** @purity pure */
function withSecondTask(document: Document, parts: Partial<ReturnType<typeof tasksOf>[number]> = {}): Document {
  const { name: _name, ...task } = tasksOf(DESIGN)[0]!
  const tasks = [...tasksOf(document), { ...task, uid: 2, siblingIndex: 1, ...parts }]
  return { ...document, scheduleData: { ...document.scheduleData, tasks } }
}

/** @purity pure */
function withDesign(document: Document, parts: Partial<ReturnType<typeof tasksOf>[number]>): Document {
  const tasks = tasksOf(document).map((task) => task.uid === 1 ? { ...task, ...parts } : task)
  return { ...document, scheduleData: { ...document.scheduleData, tasks } }
}

/** @purity pure */
function withAssignee(document: Document, name: string): Document {
  const lists = { resources: [{ uid: 51, name }], assignments: [{ uid: 71, taskUid: 1, resourceUid: 51 }] }
  return { ...document, scheduleData: { ...document.scheduleData, ...lists } }
}

/** @purity pure */
function withBaseline(document: Document, finish: string): Document {
  const baselineTasks = [{ uid: 1, name: 'Design', start: '2027-01-04T08:00:00', finish }]
  return { ...document, scheduleData: { ...document.scheduleData, baselineTasks } }
}

// Why: an MSPDI export writes the actual days of a started task as Start and Finish, so the copy comes back with other planned days.
/** @purity pure */
function withDesignStartedLate(document: Document): Document {
  const progress = { actualStart: '2027-01-06T08:00:00', actualStop: '2027-01-12T17:00:00' }
  const tasks = tasksOf(document).map((task) => task.name === 'Design' ? { ...task, ...progress } : task)
  return { ...document, scheduleData: { ...document.scheduleData, tasks } }
}

/** @purity pure */
function withUnnamedTasks(format: Format, ...uids: number[]): Document {
  const current = accepted(merge(DESIGN, exportedCopyOf(DESIGN, format), format, ALL_SAME)).document
  const unnamed = uids.map(/** @purity pure */ (uid) => {
    const { name: _name, ...task } = tasksOf(DESIGN)[0]!
    return { ...task, uid, siblingIndex: uid - 1 }
  })
  const tasks = [...tasksOf(current), ...unnamed]
  return { ...current, scheduleData: { ...current.scheduleData, tasks } }
}

// Spec: MG-3, MG-14
/** @purity non-pure */
function expectAllAdded(current: Document, file: Document, format: Format): void {
  const { document, report } = accepted(merge(current, file, format, null))
  const held = tasksOf(current).length
  expect([report.candidates, report.overwrittenTaskUids]).toEqual([[], []])
  expect([report.addedTaskUids.length, report.unidentifiedTaskCount]).toEqual([tasksOf(file).length, tasksOf(file).length])
  expect(tasksOf(document).slice(0, held)).toEqual(tasksOf(current))
  expect(tasksOf(document).slice(held).map((task) => [task.name, task.finish])).toEqual(tasksOf(file).map((task) => [task.name, task.finish]))
}

/** @purity pure */
function withTasksOf(document: Document, change: (tasks: ReturnType<typeof tasksOf>) => ReturnType<typeof tasksOf>): Document {
  return { ...document, scheduleData: { ...document.scheduleData, tasks: change(tasksOf(document)) } }
}

// Why: a real file issues the next uid after its last task, so an added plan takes the numbers the original issues next.
/** @purity pure */
function numberedTightly(document: Document): Document {
  return { ...document, scheduleData: { ...document.scheduleData, highestIssuedUid: Math.max(...tasksOf(document).map((task) => task.uid)) } }
}

// Spec: UC-014, FR-056, FR-022, MG-3
describe.each(FORMATS)('Merging %s without a project UID', (format) => {
  const original = exportedCopyOf(DESIGN, format)
  const other = exportedCopyOf(OTHER_DESIGN, format)
  const both = accepted(merge(original, other, format, ALL_DIFFERENT)).document
  const [first, second] = tasksOf(both)

  it('SCN-910 Given two plans from one template, when the original returns, then the added plan stays unchanged @UC-014.OK', () => {
    expect(candidateUidsOf(both, original, format)).toEqual([first!.uid])
    const { document, report } = accepted(merge(both, original, format, ALL_SAME))
    expect(report.addedTaskUids).toEqual([])
    expect(tasksOf(document)[1]).toEqual(second)
  })

  it('SCN-911 Given two plans from one template, when the added plan returns, then the original stays unchanged @UC-014.OK', () => {
    expect(candidateUidsOf(both, other, format)).toEqual([second!.uid])
    const { document } = accepted(merge(both, other, format, ALL_SAME))
    expect(tasksOf(document)[0]).toEqual(first)
  })

  it('SCN-912 Given two imports differing only in start, when the older returns, then the older task is proposed @UC-014.OK', () => {
    const own = planOf('Planning')
    const earlier = accepted(merge(own, original, format, ALL_DIFFERENT)).document
    const tasks = tasksOf(DESIGN).map((task) => ({ ...task, start: LATER_START }))
    const later = exportedCopyOf({ ...DESIGN, scheduleData: { ...DESIGN.scheduleData, tasks } }, format)
    const current = accepted(merge(earlier, later, format, ALL_DIFFERENT)).document
    expect(candidateUidsOf(current, original, format)).toEqual([tasksOf(earlier)[1]!.uid])
  })

  it('SCN-913 Given two plans alike but for an unnamed task, when one returns, then both survive and its tasks are added @UC-014.OK', () => {
    const mine = exportedCopyOf(withSecondTask(DESIGN), format)
    const theirs = exportedCopyOf(withSecondTask(DESIGN, { finish: LATER }), format)
    const current = accepted(merge(mine, theirs, format, ALL_DIFFERENT)).document
    const { document, report } = accepted(merge(current, mine, format, ALL_SAME))
    expect(report.addedTaskUids).toHaveLength(2)
    expect(tasksOf(document).slice(0, 4)).toEqual(tasksOf(current))
  })

  it('Given competing tasks, when neither finish matches, then both survive and the new plan is added', () => {
    const file = exportedCopyOf(planOf('Design', THIRD_FINISH), format)
    const { document, report } = accepted(merge(both, file, format, ALL_SAME))
    expect(report.addedTaskUids).toHaveLength(1)
    expect(tasksOf(document)).toEqual([first, second, expect.objectContaining({ finish: THIRD_FINISH })])
  })

  it('Given two started plans from one template, when the export of one returns, then the other stays unchanged', () => {
    const started = withDesignStartedLate(original)
    const current = accepted(merge(started, other, format, ALL_DIFFERENT)).document
    const copy = exportedCopyOf(started, format)
    expect(candidateUidsOf(current, copy, format)).toEqual([1])
    expect(tasksOf(accepted(merge(current, copy, format, ALL_SAME)).document)[1]).toEqual(tasksOf(current)[1])
  })

  it.each([
    ['actualStop', '2027-01-06T17:00:00', '2027-01-07T17:00:00'],
    ['actualFinish', '2027-01-12T17:00:00', '2027-01-13T17:00:00'],
  ] as const)('Given two started plans whose %s alone tells them apart, when the export of one returns, then that one is proposed', (column, mine, theirs) => {
    const own = withDesign(original, { actualStart: '2027-01-05T08:00:00', [column]: mine })
    const added = withDesign(other, { actualStart: '2027-01-05T08:00:00', [column]: theirs })
    const current = accepted(merge(own, exportedCopyOf(added, format), format, ALL_DIFFERENT)).document
    expect(candidateUidsOf(current, exportedCopyOf(own, format), format)).toEqual([1])
  })

  it('Given the days of one plan written without a time, when the file returns, then the same plan is proposed', () => {
    const tasks = tasksOf(original).map((task) => ({ ...task, start: '2027-01-04', finish: '2027-01-08' }))
    const file = { ...original, scheduleData: { ...original.scheduleData, tasks } }
    expect(candidateUidsOf(both, file, format)).toEqual([first!.uid])
  })

  it('SCN-55 Given a plan kept apart from its equal, when the same file returns, then the kept plan is proposed and nothing is added @UC-014.OK', () => {
    const copies = accepted(merge(original, original, format, ALL_DIFFERENT)).document
    expect(candidateUidsOf(copies, original, format)).toEqual([tasksOf(copies)[1]!.uid])
    const { document, report } = accepted(merge(copies, original, format, ALL_SAME))
    expect(report.addedTaskUids).toEqual([])
    expect(tasksOf(document)[0]).toEqual(tasksOf(copies)[0])
  })

  // Why: an MSPDI export of a plan drawn in GRS comes back with carried columns the drawn task lacks.
  it('SCN-55 Given a plan drawn in GRS, when its export is kept apart and returns, then the kept plan is proposed and nothing is added', () => {
    const copies = accepted(merge(DESIGN, original, format, ALL_DIFFERENT)).document
    expect(candidateUidsOf(copies, original, format)).toEqual([tasksOf(copies)[1]!.uid])
    expect(accepted(merge(copies, original, format, ALL_SAME)).document.scheduleData.tasks).toHaveLength(2)
  })

  it('Given a parent and its child kept apart from their equals, when the same file returns, then nothing is added', () => {
    const family = withSecondTask(DESIGN, { name: 'Build', parentTaskUid: 1, predecessorLinks: [{ predecessorUid: 1, type: 1, linkLag: 0, lagFormat: 7 }], siblingIndex: 0 })
    const file = exportedCopyOf(family, format)
    const copies = accepted(merge(file, file, format, ALL_DIFFERENT)).document
    expect(accepted(merge(copies, file, format, ALL_SAME)).report.addedTaskUids).toEqual([])
  })

  it.each([
    ['progress', (plan: Document) => withDesign(plan, { actualStart: '2027-01-04T08:00:00', actualStop: '2027-01-06T17:00:00' })],
    ['notes', (plan: Document) => withDesign(plan, { notes: 'Ask the client' })],
    ['assignee', (plan: Document) => withAssignee(plan, 'Ann')],
  ])('Given two plans of equal days that differ in %s, when either returns, then that plan is proposed and the other stays', (_column, changed) => {
    const added = exportedCopyOf(changed(DESIGN), format)
    const plans = accepted(merge(original, added, format, ALL_DIFFERENT)).document
    for (const [file, own, rival] of [[original, 0, 1], [added, 1, 0]] as const) {
      expect(candidateUidsOf(plans, file, format)).toEqual([tasksOf(plans)[own]!.uid])
      const { document, report } = accepted(merge(plans, file, format, ALL_SAME))
      expect([report.addedTaskUids, report.unidentifiedTaskCount]).toEqual([[], 0])
      expect(tasksOf(document)[rival]).toEqual(tasksOf(plans)[rival])
      expect(document.scheduleData.assignments ?? []).toEqual(plans.scheduleData.assignments ?? [])
    }
  })

  // Spec: MG-3
  // Why: with the days alike and no task of either plan equal to the file, nothing tells which plan the file updates.
  it('Given two plans of equal days that differ in notes, when a file with other notes returns, then both survive and its task is added', () => {
    const added = exportedCopyOf(withDesign(DESIGN, { notes: 'Ask the client' }), format)
    const plans = accepted(merge(original, added, format, ALL_DIFFERENT)).document
    expectAllAdded(plans, exportedCopyOf(withDesign(DESIGN, { notes: 'Ask the supplier' }), format), format)
  })

  // Spec: MG-3
  it.each([['notes', { notes: 'Ask the client' }], ['finish', { finish: LATER }]] as const)('Given a plan kept apart from its equal and its %s then changed in the document, when the same file returns, then nothing is added and the change stays', (_, change) => {
    const copies = accepted(merge(original, original, format, ALL_DIFFERENT)).document
    const tasks = tasksOf(copies).map((task, at) => at === 1 ? { ...task, ...change } : task)
    const { document, report } = accepted(merge({ ...copies, scheduleData: { ...copies.scheduleData, tasks } }, original, format, ALL_SAME))
    expect(report.addedTaskUids).toEqual([])
    expect(tasksOf(document)[1]).toEqual(tasks[1])
  })

  // Why: the author answers about the baseline of the file after the review, so the baseline may not decide the candidates.
  it('Given two plans that differ only in their baseline, when the original returns with and without it, then the same plan is proposed and a No keeps every baseline', () => {
    const [early, late] = ['2027-01-08T17:00:00', LATER].map((finish) => exportedCopyOf(withBaseline(DESIGN, finish), format))
    const plans = accepted(merge(early!, late!, format, ALL_DIFFERENT)).document
    const declined = withoutBaseline(early!)
    expect(candidateUidsOf(plans, declined, format)).toEqual([tasksOf(plans)[1]!.uid])
    expect(candidateUidsOf(plans, early!, format)).toEqual(candidateUidsOf(plans, declined, format))
    const { document } = accepted(merge(plans, declined, format, ALL_SAME))
    expect(document.scheduleData.baselineTasks).toEqual(plans.scheduleData.baselineTasks)
  })

  it('Given a plan kept apart from its equal, when the file returns with another finish, then both survive and the new plan is added', () => {
    const copies = accepted(merge(original, original, format, ALL_DIFFERENT)).document
    const { document, report } = accepted(merge(copies, other, format, ALL_SAME))
    expect(report.addedTaskUids).toHaveLength(1)
    expect(tasksOf(document).slice(0, 2)).toEqual(tasksOf(copies))
  })

  it('SCN-914 Given an unnamed task drawn after a merge, when the export returns, then the same task is proposed @UC-014.OK', () => {
    const current = withUnnamedTasks(format, 2)
    const copy = exportedCopyOf(current, format)
    expect(candidateUidsOf(current, copy, format)).toEqual([1, 2])
    const { document } = accepted(merge(current, copy, format, ALL_SAME))
    expect(tasksOf(document).map((task) => task.uid)).toEqual([1, 2])
  })

  it('SCN-915 Given a started task and two unnamed tasks, when exports return repeatedly, then no merge adds a task @UC-014.OK', () => {
    let current = withDesignStartedLate(withUnnamedTasks(format, 2, 3))
    for (let round = 0; round < 3; round += 1) {
      const result = accepted(merge(current, exportedCopyOf(current, format), format, ALL_SAME))
      expect(result.report.addedTaskUids).toEqual([])
      current = result.document
      expect(tasksOf(current).filter((task) => !task.name).map((task) => task.uid)).toEqual([2, 3])
    }
  })

  it.each([
    ['finish', { finish: LATER }],
    ['start', { start: LATER_START }],
  ] as const)('SCN-916 Given an unnamed task, when its %s day differs, then the two tasks stay separate @UC-014.OK', (_, dates) => {
    const current = withUnnamedTasks(format, 2)
    const tasks = tasksOf(current).map((task) => task.uid === 2 ? { ...task, ...dates } : task)
    const file = exportedCopyOf({ ...current, scheduleData: { ...current.scheduleData, tasks } }, format)
    expect(candidateUidsOf(current, file, format)).toEqual([1])
    const { document } = accepted(merge(current, file, format, ALL_SAME))
    expect(tasksOf(document)[1]).toEqual(tasksOf(current)[1])
    expect(tasksOf(document)[2]).toMatchObject(dates)
  })

  it('SCN-917 Given one import with more names and one with more days alike, when a file returns, then both its tasks are added without a review @UC-014.OK', () => {
    const wider = exportedCopyOf(withSecondTask(DESIGN, { name: 'Test' }), format)
    const before = accepted(merge(planOf('Planning'), wider, format, ALL_DIFFERENT)).document
    expect(candidateUidsOf(before, other, format)).toEqual([tasksOf(before)[1]!.uid])
    const current = accepted(merge(before, other, format, ALL_DIFFERENT)).document
    expectAllAdded(current, exportedCopyOf(withSecondTask(OTHER_DESIGN, { name: 'Test', finish: THIRD_FINISH }), format), format)
  })

  it('SCN-918 Given two unnamed tasks, when only one returns, then a matching date alone does not identify the file @UC-014.OK', () => {
    const current = withUnnamedTasks(format, 2, 3)
    const file = exportedCopyOf(withUnnamedTasks(format, 2), format)
    expect(candidateUidsOf(current, file, format)).toEqual([1])
    expect(accepted(merge(current, file, format, ALL_SAME)).report.addedTaskUids).toHaveLength(1)
  })
})

const DESIGN_AND_TEST = withSecondTask(DESIGN, { name: 'Test' })
const LATER_DESIGN_AND_TEST = withSecondTask(OTHER_DESIGN, { name: 'Test', finish: LATER })
const PLAN_PAIRS = [['one task', DESIGN, OTHER_DESIGN], ['two tasks', DESIGN_AND_TEST, LATER_DESIGN_AND_TEST]] as const

// Spec: UC-014, FR-056, FR-022, MG-3
// Why: both files hold the same uids and names, and the finish alone differs; the merges are made out here, so a broken premise stops the file.
describe.each(FORMATS.flatMap((format) => PLAN_PAIRS.map(([size, mine, theirs]) => [format, size, mine, theirs] as const)))('Merging %s plans of %s into a document changed since the last merge', (format, _size, mine, theirs) => {
  const original = numberedTightly(exportedCopyOf(numberedTightly(mine), format))
  const other = numberedTightly(exportedCopyOf(numberedTightly(theirs), format))
  const both = accepted(merge(original, other, format, ALL_DIFFERENT)).document
  const count = tasksOf(original).length

  it('SCN-936 Given one task of the original renamed in the document, when the original returns, then both plans stay and its tasks are added @UC-014.OK', () => {
    expectAllAdded(withDesign(both, { name: 'Design review' }), original, format)
  })

  it('SCN-937 Given one task of the original deleted in the document, when the original returns, then both plans stay and its tasks are added @UC-014.OK', () => {
    expectAllAdded(withTasksOf(both, (tasks) => tasks.slice(1)), original, format)
  })

  it('SCN-938 Given a new task on the number of an added task, when the original returns, then only its own tasks are proposed and the new one is added @UC-014.OK', () => {
    const added = tasksOf(both)[count]!
    const name = count === 1 ? added.name! : 'Training'
    const training = { ...tasksOf(original)[0]!, uid: added.uid, siblingIndex: count, name, finish: THIRD_FINISH }
    expect(added.uid).toBe(count + 1)
    const grown = exportedCopyOf(numberedTightly(withTasksOf(original, (tasks) => [...tasks, training])), format)
    expect(candidateUidsOf(both, grown, format)).toEqual(tasksOf(original).map((task) => task.uid))
    const { document, report } = accepted(merge(both, grown, format, ALL_SAME))
    expect(tasksOf(document).slice(count, 2 * count)).toEqual(tasksOf(both).slice(count))
    expect([report.addedTaskUids.length, report.unidentifiedTaskCount]).toEqual([1, 1])
    expect(tasksOf(document).slice(2 * count)).toEqual([expect.objectContaining({ uid: 2 * count + 1, name, finish: THIRD_FINISH })])
  })
})

// Spec: UC-014, FR-056, FR-022, MG-3
describe.each(FORMATS)('Merging %s into two plans kept apart', (format) => {
  const original = numberedTightly(exportedCopyOf(numberedTightly(DESIGN_AND_TEST), format))
  const other = exportedCopyOf(LATER_DESIGN_AND_TEST, format)
  const both = accepted(merge(original, other, format, ALL_DIFFERENT)).document
  const afterOriginal = accepted(merge(both, original, format, ALL_SAME)).document

  it('SCN-935 Given the original merged last, when the other plan returns with every finish changed, then both plans stay and its tasks are added @UC-014.OK', () => {
    const moved = withTasksOf(LATER_DESIGN_AND_TEST, (tasks) => tasks.map((task) => ({ ...task, finish: THIRD_FINISH })))
    expectAllAdded(afterOriginal, exportedCopyOf(moved, format), format)
  })

  it('Given every finish of the added plan moved in the document, when its unchanged file returns, then both plans stay and its tasks are added', () => {
    const moved = withTasksOf(afterOriginal, (tasks) => tasks.map((task) => task.finish === LATER ? { ...task, finish: THIRD_FINISH } : task))
    expectAllAdded(moved, other, format)
  })

  // Spec: MG-3
  // Why: an export carries the numbers the merge gave, so its changed tasks are still the tasks of the document.
  it('Given the document exported and one task of each plan changed in the file, when the export returns, then every task is proposed under its own number', () => {
    const edited = withTasksOf(both, (tasks) => tasks.map((task, at) => at % 2 === 0 ? { ...task, finish: THIRD_FINISH } : task))
    const file = exportedCopyOf(edited, format)
    expect(new Set(candidateUidsOf(both, file, format))).toEqual(new Set(tasksOf(both).map((task) => task.uid)))
    const { document, report } = accepted(merge(both, file, format, ALL_SAME))
    expect([report.addedTaskUids, report.unidentifiedTaskCount]).toEqual([[], 0])
    expect(tasksOf(document).map((task) => task.finish)).toEqual(tasksOf(edited).map((task) => task.finish))
  })

  it('Given a plan without a template in common, when every day of its file moves, then its own tasks are still proposed', () => {
    const current = accepted(merge(planOf('Planning'), original, format, ALL_DIFFERENT)).document
    const moved = withTasksOf(DESIGN_AND_TEST, (tasks) => tasks.map((task) => ({ ...task, finish: THIRD_FINISH })))
    expect(candidateUidsOf(current, exportedCopyOf(moved, format), format)).toEqual(tasksOf(current).slice(1).map((task) => task.uid))
  })
})

// Spec: UC-014, FR-056, FR-022, MG-1, MG-3
it('SCN-919 Given a missing name, when project UID and task name are empty strings, then both current numbers are proposed @UC-014.OK', () => {
  const current = withUnnamedTasks('grsJson', 2)
  const project = { ...current.scheduleData.project, uid: '' }
  const tasks = tasksOf(current).map((task) => ({ ...task, name: task.name ?? '' }))
  const file = { ...current, scheduleData: { ...current.scheduleData, project, tasks } }
  expect(candidateUidsOf(current, file, 'grsJson')).toEqual([1, 2])
})
