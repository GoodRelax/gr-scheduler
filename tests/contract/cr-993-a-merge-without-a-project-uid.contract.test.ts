// File: cr-993-a-merge-without-a-project-uid.contract.test: which task a repeated merge proposes, and what the merge leaves behind.

import { describe, expect, it } from 'vitest'

import { documentFromJson, documentFromMspdi, jsonFromDocument, mspdiFromDocument } from '../../src/adapter/document-codec/document-codec'
import type { Document } from '../../src/entity/document-model/document/document'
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
function withSecondTask(document: Document, parts: { readonly name?: string; readonly finish?: string } = {}): Document {
  const { name: _name, ...task } = tasksOf(DESIGN)[0]!
  const tasks = [...tasksOf(document), { ...task, uid: 2, siblingIndex: 1, ...parts }]
  return { ...document, scheduleData: { ...document.scheduleData, tasks } }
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

  it('Given the days of one plan written without a time, when the file returns, then the same plan is proposed', () => {
    const tasks = tasksOf(original).map((task) => ({ ...task, start: '2027-01-04', finish: '2027-01-08' }))
    const file = { ...original, scheduleData: { ...original.scheduleData, tasks } }
    expect(candidateUidsOf(both, file, format)).toEqual([first!.uid])
  })

  it('Given two identical plans kept separate, when both dates match, then neither task is overwritten', () => {
    const copies = accepted(merge(original, original, format, ALL_DIFFERENT)).document
    const { document, report } = accepted(merge(copies, original, format, null))
    expect(report.addedTaskUids).toHaveLength(1)
    expect(tasksOf(document)).toEqual([...tasksOf(copies), expect.objectContaining({ name: 'Design' })])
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

  it('SCN-917 Given one import with more names and one with more days alike, when a file returns, then the one with more names is proposed @UC-014.OK', () => {
    const wider = exportedCopyOf(withSecondTask(DESIGN, { name: 'Test' }), format)
    const before = accepted(merge(planOf('Planning'), wider, format, ALL_DIFFERENT)).document
    const current = accepted(merge(before, other, format, ALL_DIFFERENT)).document
    const file = exportedCopyOf(withSecondTask(OTHER_DESIGN, { name: 'Test', finish: THIRD_FINISH }), format)
    expect(candidateUidsOf(current, file, format)).toEqual(tasksOf(before).slice(1).map((task) => task.uid))
  })

  it('SCN-918 Given two unnamed tasks, when only one returns, then a matching date alone does not identify the file @UC-014.OK', () => {
    const current = withUnnamedTasks(format, 2, 3)
    const file = exportedCopyOf(withUnnamedTasks(format, 2), format)
    expect(candidateUidsOf(current, file, format)).toEqual([1])
    expect(accepted(merge(current, file, format, ALL_SAME)).report.addedTaskUids).toHaveLength(1)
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
