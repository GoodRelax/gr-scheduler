// File: cr-996-a-merge-overwrites-only-what-every-sign-points-to.contract.test: whose numbers a file without a Project UID speaks, and which tasks the merge then proposes.

import { describe, expect, it } from 'vitest'

import { documentFromMspdi, mspdiFromDocument } from '../../src/adapter/document-codec/document-codec'
import type { Document } from '../../src/entity/document-model/document/document'
import { accepted, ALL_DIFFERENT, ALL_SAME, documentHolding, FORMATS, merge, tasksOf } from './merge-again-stage'

type Format = typeof FORMATS[number]
type Row = ReturnType<typeof tasksOf>[number]
const NAMES = ['Plan', 'Design', 'Build', 'Test', 'Ship']
const ALL_FIVE = [1, 2, 3, 4, 5]
const DAY_MS = 86_400_000
const WEEK = 7

/** @purity pure */
function daysLater(text: string, days: number): string {
  return new Date(Date.parse(`${text}Z`) + days * DAY_MS).toISOString().slice(0, 'YYYY-MM-DDTHH:mm:ss'.length)
}

/** @purity pure */
function withTasksOf(document: Document, change: (task: Row, at: number) => Row | null): Document {
  const tasks = tasksOf(document).map(change).filter((task): task is Row => task !== null)
  return { ...document, scheduleData: { ...document.scheduleData, tasks } }
}

/** @purity pure */
function moved(document: Document, days: number): Document {
  return withTasksOf(document, (task) => ({ ...task, start: daysLater(task.start!, days), finish: daysLater(task.finish!, days) }))
}

/** @purity pure */
function changed(document: Document, uid: number, parts: Partial<Row> | null): Document {
  return withTasksOf(document, (task) => task.uid !== uid ? task : parts === null ? null : { ...task, ...parts })
}

/** @purity pure */
function planOf(days: number, by?: string): Document {
  const plan = documentHolding({ tasks: Object.fromEntries(NAMES.map((name, at) => [at + 1, { name, ...(by === undefined ? {} : { by }) }])) })
  const spread = withTasksOf(plan, (task, at) => ({ ...task, start: daysLater('2027-01-04T08:00:00', 3 * at), finish: daysLater('2027-01-05T17:00:00', 3 * at) }))
  return moved({ ...spread, scheduleData: { ...spread.scheduleData, highestIssuedUid: 80 } }, days)
}

/** @purity pure */
function withNewTask(document: Document, uid: number, parts: Partial<Row>): Document {
  const { importOrigin: _origin, ...grs } = tasksOf(document)[0]!.grs
  const tasks = [...tasksOf(document), { ...tasksOf(document)[0]!, grs, uid, siblingIndex: uid, ...parts }]
  return { ...document, scheduleData: { ...document.scheduleData, tasks } }
}

/** @purity pure */
function exportedCopyOf(document: Document, format: Format): Document {
  if (format === 'grsJson') return document
  const read = documentFromMspdi(mspdiFromDocument(document, '2027-01-01T09:00:00').text, document)
  if (!read.ok) throw new Error(JSON.stringify(read))
  return read.document
}

/** @purity pure */
function pairsAskedOf(current: Document, file: Document, format: Format): (readonly [number, number])[] {
  const outcome = merge(current, file, format, null)
  if (outcome.ok) return []
  if (outcome.refusal.reason !== 'mappingNotChosen') throw new Error(outcome.refusal.reason)
  return outcome.refusal.candidates.map((one) => [one.incomingTaskUid, one.currentTaskUid] as const).sort(([a], [b]) => a - b)
}

/** @purity pure */
function uidsOf(document: Document): number[] {
  return tasksOf(document).map((task) => task.uid).sort((a, b) => a - b)
}

/** @purity non-pure */
function expectAllAdded(current: Document, file: Document, format: Format): void {
  expect(pairsAskedOf(current, file, format)).toEqual([])
  const { document, report } = accepted(merge(current, file, format, ALL_SAME))
  const heldUids = new Set(uidsOf(current))
  expect(tasksOf(document).filter((task) => heldUids.has(task.uid))).toEqual(tasksOf(current))
  expect([report.addedTaskUids.length, report.unidentifiedTaskCount]).toEqual([tasksOf(file).length, tasksOf(file).length])
}

// Spec: UC-014, FR-056, FR-022, MG-3
describe.each(FORMATS)('Merging %s into a document that holds two plans of one template', (format) => {
  const read = (document: Document): Document => exportedCopyOf(document, format)
  const original = read(planOf(0))
  const other = read(planOf(WEEK))
  const both = accepted(merge(original, other, format, ALL_DIFFERENT)).document
  const otherUids = uidsOf(both).slice(ALL_FIVE.length)
  const roundTrip = accepted(merge(both, read(both), format, ALL_SAME)).document
  const toOther = ALL_FIVE.map((uid, at) => [uid, otherUids[at]])
  const toItself = (document: Document): (readonly [number, number])[] => uidsOf(document).map((uid) => [uid, uid] as const)

  it('SCN-966 Given the other plan starts a week later, when the export returns moved by a week, then each task is proposed under its own number @UC-014.OK', () => {
    const file = read(moved(both, WEEK))
    expect(pairsAskedOf(both, file, format)).toEqual(toItself(both))
    const { document, report } = accepted(merge(both, file, format, ALL_SAME))
    expect(report.addedTaskUids).toEqual([])
    expect(tasksOf(document).map((task) => [task.uid, task.finish])).toEqual(tasksOf(moved(both, WEEK)).map((task) => [task.uid, task.finish]))
  })

  it('SCN-967 Given a task deleted before the other plan was added, when the original returns, then both plans stay and its tasks are added @UC-014.OK', () => {
    const current = accepted(merge(changed(original, 3, null), other, format, ALL_DIFFERENT)).document
    expect(uidsOf(current).slice(0, 4)).toEqual([1, 2, 4, 5])
    expect(uidsOf(current).filter((uid) => uid === 3)).toEqual([])
    expectAllAdded(current, original, format)
  })

  // Why: a document merged before CR-996 may hold a task of the other plan on the number the original left free.
  it('Given the other plan holds the number the original left free, when the original returns, then the other plan stays', () => {
    const current = changed(changed(both, 3, null), otherUids[2]!, { uid: 3 })
    expectAllAdded(current, original, format)
  })

  it('SCN-968 Given the export returned, when the other plan returns with one finish changed, then its own tasks are proposed @UC-014.OK', () => {
    const file = read(changed(planOf(WEEK), 2, { finish: '2027-02-12T17:00:00' }))
    expect(pairsAskedOf(roundTrip, file, format)).toEqual(toOther)
    expect(tasksOf(accepted(merge(roundTrip, file, format, ALL_SAME)).document).slice(0, 5)).toEqual(tasksOf(roundTrip).slice(0, 5))
  })

  it('SCN-968 Given the export returned, when the other plan returns with every finish changed, then both plans stay and its tasks are added @UC-014.OK', () => {
    expectAllAdded(roundTrip, read(moved(planOf(WEEK), 3)), format)
  })

  it('SCN-969 Given the export with one task renamed outside, when it returns, then the renamed task is proposed and nothing is added @UC-014.OK', () => {
    const file = read(changed(both, otherUids[1]!, { name: 'Basic design' }))
    expect(pairsAskedOf(both, file, format)).toEqual(toItself(both))
    expect(accepted(merge(both, file, format, ALL_SAME)).report.addedTaskUids).toEqual([])
  })

  it('SCN-969 Given one source and a copy short of a task merged, when a copy with another task renamed returns, then nothing is added @UC-014.OK', () => {
    const current = accepted(merge(original, read(changed(planOf(0), 5, null)), format, ALL_SAME)).document
    const file = read(changed(planOf(0), 2, { name: 'Basic design' }))
    expect(pairsAskedOf(current, file, format)).toEqual(toItself(original))
    expect(accepted(merge(current, file, format, ALL_SAME)).report.addedTaskUids).toEqual([])
  })

  it('Given one source and a copy short of a task merged, when the missing task returns renamed, then it is proposed', () => {
    const shorter = read(changed(planOf(0), 5, null))
    const renamed = read(changed(planOf(0), 5, { name: 'Release' }))
    const once = accepted(merge(original, shorter, format, ALL_SAME)).document
    const twice = accepted(merge(accepted(merge(original, original, format, ALL_SAME)).document, shorter, format, ALL_SAME)).document
    for (const current of [once, twice]) expect(pairsAskedOf(current, renamed, format)).toEqual(toItself(original))
  })

  it('Given a later file on a number of its own, when the first file returns with another task of the same days there, then the task is added', () => {
    const first = read(changed(changed(planOf(0), 4, null), 5, null))
    const second = read(withTasksOf(planOf(0), (task) => task.uid < 4 ? null : { ...task, name: `Site ${task.name}` }))
    const current = accepted(merge(accepted(merge(first, first, format, ALL_SAME)).document, second, format, ALL_DIFFERENT)).document
    expect(uidsOf(current)).toEqual(ALL_FIVE)
    const grown = read(changed(planOf(0), 5, null))
    expect(pairsAskedOf(current, grown, format)).toEqual([[1, 1], [2, 2], [3, 3]])
    expect(accepted(merge(current, grown, format, ALL_SAME)).report.unidentifiedTaskCount).toBe(1)
  })

  // Spec: MG-3, MG-20
  it('Given an export older than a third plan, when it returns moved onto the days of the third plan, then its own tasks are proposed', () => {
    const third = read(planOf(2 * WEEK))
    const current = accepted(merge(both, third, format, ALL_DIFFERENT)).document
    expect(pairsAskedOf(current, read(moved(both, 2 * WEEK)), format)).toEqual(toItself(both))
  })

  // Why: a document copied as the template of the next one brings the numbers of the first one along.
  it('Given a copy of the merged document added as another file, when either returns, then only its own tasks are proposed', () => {
    const copy = read(moved(both, 30))
    const current = accepted(merge(both, copy, format, ALL_DIFFERENT)).document
    const copied = tasksOf(current).slice(uidsOf(both).length).sort((a, b) => a.grs.importOrigin!.sourceTaskUid - b.grs.importOrigin!.sourceTaskUid).map((task) => task.uid)
    expect(pairsAskedOf(current, read(both), format)).toEqual(toItself(both))
    expect(pairsAskedOf(current, copy, format)).toEqual(uidsOf(both).map((uid, at) => [uid, copied[at]]))
    expectAllAdded(current, read(moved(both, 45)), format)
  })

  // Why: the copied phase takes the next numbers, where the document holds the other plan under the same names.
  it('Given the original with its own copy of every task on the numbers of the other plan, when it returns, then the other plan stays', () => {
    const grown = ALL_FIVE.reduce((file, uid, at) =>
      withNewTask(file, otherUids[at]!, { name: NAMES[uid - 1]!, start: '2027-03-01T08:00:00', finish: daysLater('2027-03-02T17:00:00', at) }), planOf(0))
    const { document, report } = accepted(merge(both, read(grown), format, ALL_SAME))
    expect(tasksOf(document).slice(5, 10)).toEqual(tasksOf(both).slice(5))
    expect(report.addedTaskUids).toHaveLength(5)
  })

  it('Given the other plan with its own copy of every task on its numbers in the document, when it returns, then the original stays', () => {
    const grown = ALL_FIVE.reduce((file, uid, at) =>
      withNewTask(file, otherUids[at]!, { name: NAMES[uid - 1]!, start: '2027-03-01T08:00:00', finish: daysLater('2027-03-02T17:00:00', at) }), planOf(WEEK))
    const { document } = accepted(merge(both, read(grown), format, ALL_SAME))
    expect(tasksOf(document).slice(0, 5)).toEqual(tasksOf(both).slice(0, 5))
  })

  it('Given the other plan returned once without a middle task, when it returns with every name but that one, then its own tasks are proposed', () => {
    const shorter = accepted(merge(both, read(changed(planOf(WEEK), 3, null)), format, ALL_SAME)).document
    expect(pairsAskedOf(shorter, read(changed(planOf(WEEK), 2, { name: 'Basic design' })), format)).toEqual(toOther)
  })

  // Spec: MG-3
  it('Given a day of the original agrees too, when most days point to the other plan, then both plans stay and the tasks are added', () => {
    const file = read(withTasksOf(planOf(0), (task, at) => at === 0 ? task : { ...task, start: daysLater(task.start!, WEEK), finish: daysLater(task.finish!, WEEK) }))
    expectAllAdded(both, file, format)
  })

  // Spec: MG-3
  // Why: the numbers and names of the other plan stand under numbers the file does not hold, so no set but the original can be meant.
  it('Given a document that lost where its tasks came from, when the other plan returns with every day changed, then both plans stay', () => {
    const forgotten = withTasksOf(both, (task) => {
      const { importOrigin: _origin, ...grs } = task.grs
      const importOrigin = { sourceTaskUid: task.uid, importSessionId: 'aaaaaaaa-1111-4222-8333-444444444444', documentMergeCountWhenLastIncluded: 1 }
      return { ...task, grs: { ...grs, importOrigin } }
    })
    expectAllAdded(forgotten, read(moved(planOf(WEEK), 3)), format)
  })

  it('Given the export returned, when the original returns with one task renamed, then its own tasks are proposed', () => {
    const file = read(changed(planOf(0), 2, { name: 'Basic design' }))
    expect(pairsAskedOf(roundTrip, file, format)).toEqual(toItself(original))
  })

  it('Given the export returned without a task, when the next export has that task renamed, then the task is proposed', () => {
    const last = otherUids.at(-1)!
    const current = accepted(merge(both, read(changed(both, last, null)), format, ALL_SAME)).document
    expect(pairsAskedOf(current, read(changed(current, last, { name: 'Release' })), format)).toEqual(toItself(both))
  })

  // Why: the numbers of the other plan were given by the document, and the original took the same ones for tasks of its own.
  it('Given a second plan of other names, when the original returns with two tasks of those names on the numbers of that plan, then that plan stays', () => {
    const site = read(withTasksOf(planOf(WEEK), (task) => ({ ...task, name: `Site ${task.name}` })))
    const current = accepted(merge(original, site, format, ALL_DIFFERENT)).document
    const grown = uidsOf(current).slice(5, 7).reduce((file, uid, at) =>
      withNewTask(file, uid, { name: `Site ${NAMES[at]}`, start: '2027-03-01T08:00:00', finish: daysLater('2027-03-02T17:00:00', at) }), planOf(0))
    const { document, report } = accepted(merge(current, read(grown), format, ALL_SAME))
    expect(tasksOf(document).slice(5, 10)).toEqual(tasksOf(current).slice(5))
    expect(report.addedTaskUids).toHaveLength(2)
  })

  // Why: an MSPDI holds no origin, so the numbers and names of the export speak against the days of the other plan, and neither is certain.
  it('Given the export with its first plan moved onto the days of the other one, when it returns, then no task is proposed for another', () => {
    const file = read(withTasksOf(both, (task, at) => ({ ...task, start: daysLater(task.start!, at < 5 ? WEEK : at), finish: daysLater(task.finish!, at < 5 ? WEEK : at) })))
    if (format === 'grsJson') expect(pairsAskedOf(both, file, format)).toEqual(toItself(both))
    else expectAllAdded(both, file, format)
  })

  it('Given a task of the original alone, when the other plan returns with an equal task of its own, then its other tasks are proposed', () => {
    const review = { name: 'Review', start: '2027-02-01T08:00:00', finish: '2027-02-02T17:00:00' }
    const current = accepted(merge(read(changed(withNewTask(planOf(0), 6, review), 1, { name: 'Draft' })), other, format, ALL_DIFFERENT)).document
    const file = read(withNewTask(changed(planOf(WEEK), 2, { finish: '2027-02-12T17:00:00' }), 6, review))
    expect(pairsAskedOf(current, file, format)).toEqual(uidsOf(current).slice(6).map((uid, at) => [at + 1, uid]))
  })

  // Why: the original agrees by one day more, so the equal notes of the other plan do not settle it.
  it('Given more days agree with the original and more notes with the other plan, when a file returns, then both plans stay and its tasks are added', () => {
    const review = { name: 'Review', start: '2027-02-01T08:00:00', finish: '2027-02-02T17:00:00' }
    const noted = (plan: Document, notes: string): Document => withTasksOf(plan, (task) => ({ ...task, notes }))
    const start = read(changed(withNewTask(noted(planOf(0), 'Ask Ann'), 6, review), 1, { name: 'Draft' }))
    const current = accepted(merge(start, read(noted(planOf(0), 'Ask Bob')), format, ALL_DIFFERENT)).document
    const file = read(changed(withNewTask(noted(planOf(0), 'Ask Bob'), 6, review), 1, { finish: '2027-02-12T17:00:00' }))
    expectAllAdded(current, file, format)
  })

  it('Given a task without a name on one number of both plans, when the other plan returns with its days changed, then that task is added and told', () => {
    const unnamed = (plan: Document): Document => read(changed(plan, 5, { name: undefined } as never))
    const current = accepted(merge(unnamed(planOf(0)), unnamed(planOf(WEEK)), format, ALL_DIFFERENT)).document
    const file = unnamed(changed(planOf(WEEK), 5, { finish: '2027-02-12T17:00:00' }))
    expect(pairsAskedOf(current, file, format)).toEqual(toOther.slice(0, 4))
    expect(accepted(merge(current, file, format, ALL_SAME)).report.unidentifiedTaskCount).toBe(1)
  })

  // Spec: MG-3, RS-148
  it('Given a task deleted and the other plan short of another one, when the original returns, then the deleted task is added and told', () => {
    const current = accepted(merge(changed(original, 3, null), read(changed(planOf(WEEK), 2, null)), format, ALL_DIFFERENT)).document
    expect(pairsAskedOf(current, original, format)).toEqual([[1, 1], [2, 2], [4, 4], [5, 5]])
    const { report } = accepted(merge(current, original, format, ALL_SAME))
    expect([report.addedTaskUids.length, report.unidentifiedTaskCount]).toEqual([1, 1])
  })

  // Spec: MG-3, RS-148
  it('Given a third file with other names that holds a task of the same number and name, when the other plan returns with that task, then it is added untold', () => {
    const third = read(withNewTask(withTasksOf(planOf(60), (task) => ({ ...task, name: `Site ${task.name}` })), 6, { name: 'Review', start: '2027-04-01T08:00:00', finish: '2027-04-02T17:00:00' }))
    const current = accepted(merge(both, third, format, ALL_DIFFERENT)).document
    const grown = read(withNewTask(planOf(WEEK), 6, { name: 'Review', start: '2027-02-01T08:00:00', finish: '2027-02-02T17:00:00' }))
    expect(pairsAskedOf(current, grown, format)).toEqual(toOther)
    const { report } = accepted(merge(current, grown, format, ALL_SAME))
    expect([report.addedTaskUids.length, report.unidentifiedTaskCount]).toEqual([1, 0])
  })

  // Spec: MG-3, MG-11
  it('Given the export returned, when the next export lacks a task of the other plan, then that task is told missing', () => {
    const last = otherUids.at(-1)!
    const { report } = accepted(merge(roundTrip, read(changed(roundTrip, last, null)), format, ALL_SAME))
    expect(report.taskUidsMissingSinceLastImport).toEqual([last])
  })

  // Spec: MG-3, AT-107
  it('Given the export returned, when the tasks are read, then each keeps the number of the file it first came from', () => {
    expect(tasksOf(roundTrip).map((task) => task.grs.importOrigin?.sourceTaskUid)).toEqual([...ALL_FIVE, ...ALL_FIVE])
  })

  // Spec: MG-3, IMPS-903
  it('Given a task of the original deleted after its copy was merged, when the copy returns, then the task is added and told', () => {
    const current = accepted(merge(original, original, format, ALL_SAME)).document
    const apart = accepted(merge(current, other, format, ALL_DIFFERENT)).document
    const moreNames = withNewTask(planOf(0), 6, { name: 'Review' })
    const { report } = accepted(merge(changed(accepted(merge(apart, read(moreNames), format, ALL_SAME)).document, 3, null), read(moreNames), format, ALL_SAME))
    expect(report.addedTaskUids.length).toBe(report.unidentifiedTaskCount)
  })
})

// Spec: UC-014, FR-056, FR-022, MG-3
// Why: the plans name different people, hold different notes or stand at different progress, and the days of one file fall on the other plan.
describe.each(FORMATS.flatMap((format) => ['people', 'notes', 'progress'].map((sign) => [format, sign] as const)))('Merging %s plans told apart by their %s', (format, sign) => {
  const planWith = (days: number, who: string): Document => {
    const plan = planOf(days, sign === 'people' ? who : undefined)
    if (sign === 'notes') return withTasksOf(plan, (task) => ({ ...task, notes: `Ask ${who}` }))
    if (sign === 'people') return plan
    return withTasksOf(plan, (task) => ({ ...task, actualStart: '2027-01-04T08:00:00', actualStop: who === 'Ann' ? '2027-01-05T17:00:00' : '2027-01-06T17:00:00' }))
  }
  const original = exportedCopyOf(planWith(0, 'Ann'), format)
  const other = exportedCopyOf(planWith(WEEK, 'Bob'), format)
  const both = accepted(merge(original, other, format, ALL_DIFFERENT)).document

  it('Given the other plan starts a week later, when the original returns moved by a week, then the other plan stays', () => {
    const file = exportedCopyOf(moved(planWith(0, 'Ann'), WEEK), format)
    const { document } = accepted(merge(both, file, format, ALL_SAME))
    expect(tasksOf(document).slice(5, 10)).toEqual(tasksOf(both).slice(5))
    expect(document.scheduleData.assignments?.slice(0, both.scheduleData.assignments?.length)).toEqual(both.scheduleData.assignments)
  })

  it('Given equal days and a task of the original renamed in the document, when the original returns, then the other plan stays', () => {
    const alike = exportedCopyOf(planWith(0, 'Bob'), format)
    const current = changed(accepted(merge(original, alike, format, ALL_DIFFERENT)).document, 1, { name: 'Draft' })
    const { document } = accepted(merge(current, original, format, ALL_SAME))
    expect(tasksOf(document).slice(5, 10)).toEqual(tasksOf(current).slice(5))
  })
})

// Spec: UC-014, FR-056, FR-022, MG-3
describe.each(FORMATS)('Returning a whole document as %s after work outside', (format) => {
  const read = (document: Document): Document => exportedCopyOf(document, format)
  const mergedWith = (start: Document, other: Document): Document => accepted(merge(read(start), read(other), format, ALL_DIFFERENT)).document
  const toItself = (document: Document): (readonly [number, number])[] => uidsOf(document).map((uid) => [uid, uid] as const)
  const finishOf = (document: Document): ReadonlyMap<number, unknown> => new Map(tasksOf(document).map((task) => [task.uid, task.finish]))
  const SITE = withTasksOf(planOf(WEEK), (task) => ({ ...task, name: `Site ${task.name}` }))
  const NOTED = withTasksOf(planOf(WEEK), (task) => ({ ...task, notes: 'Ask Bob' }))
  const ONE_TASK = withTasksOf(planOf(WEEK, 'Bob'), (task, at) => at === 0 ? task : null)
  // Why: a move by five working days over a weekend is seven days for one task and fewer for the next.
  const MOVES = [['one day', () => 1], ['an uneven number of days', (at: number) => 1 + 2 * (at % 2)]] as const
  const PLANS = [
    ['another person', planOf(0, 'Ann'), planOf(WEEK, 'Bob')], ['other notes', planOf(0), NOTED], ['other names', planOf(0), SITE], ['one task of another person', planOf(0, 'Ann'), ONE_TASK],
  ] as const
  const CASES = PLANS.flatMap(([mark, first, second]) => MOVES.flatMap(([size, by]) => [5, 3].map((from) => [mark, size, from, first, second, by] as const)))

  it.each(CASES)('SCN-970 Given an added plan of %s, when its tasks return moved by %s from task %i on, then each task is proposed under its own number @UC-014.OK', (_mark, _size, from, first, second, by) => {
    const current = mergedWith(first, second)
    const file = read(withTasksOf(current, (task, at) => at < from ? task : { ...task, start: daysLater(task.start!, by(at)), finish: daysLater(task.finish!, by(at)) }))
    expect(pairsAskedOf(current, file, format)).toEqual(toItself(current))
    const { document, report } = accepted(merge(current, file, format, ALL_SAME))
    expect(report.addedTaskUids).toEqual([])
    expect(finishOf(document)).toEqual(finishOf(file))
  })

  // Why: the original grown by a copy of its own tasks is the same MSPDI to the byte, so neither reading is certain (BGQA171).
  it('SCN-971 Given two plans alike in all but the days, when the added one returns moved, then an MSPDI adds its tasks and a GRS JSON moves them @UC-014.OK', () => {
    const current = mergedWith(planOf(0), planOf(WEEK))
    const file = read(withTasksOf(current, (task, at) => at < 5 ? task : { ...task, start: daysLater(task.start!, 1), finish: daysLater(task.finish!, 1) }))
    const { document, report } = accepted(merge(current, file, format, ALL_SAME))
    const isMspdi = format === 'mspdi'
    expect([report.addedTaskUids.length, report.unidentifiedTaskCount]).toEqual(isMspdi ? [5, 5] : [0, 0])
    expect(tasksOf(document).slice(5, 10).map((task) => task.finish)).toEqual(tasksOf(isMspdi ? current : file).slice(5, 10).map((task) => task.finish))
  })

  it.each([['its own person', 'Ann', 'Ann'], ['a third person', 'Bob', 'Cy']] as const)('Given two plans, when the original returns with a copy of its tasks for %s on the numbers of the other plan, then the other plan stays', (_who, owner, copyFor) => {
    const current = mergedWith(planOf(0, 'Ann'), planOf(WEEK, owner))
    const start = planOf(0, 'Ann')
    const copies = uidsOf(current).slice(5)
    const grown = copies.reduce((file, uid, at) => withNewTask(file, uid, { name: NAMES[at]!, start: '2027-03-01T08:00:00', finish: daysLater('2027-03-02T17:00:00', at) }), start)
    const assigned = copies.map((taskUid, at) => ({ uid: 300 + at, taskUid, resourceUid: copyFor === 'Ann' ? start.scheduleData.resources![0]!.uid : 99 }))
    const resources = [...start.scheduleData.resources!, { uid: 99, name: 'Cy' }]
    const file = { ...grown, scheduleData: { ...grown.scheduleData, resources, assignments: [...start.scheduleData.assignments!, ...assigned] } } as Document
    expect(tasksOf(accepted(merge(current, read(file), format, ALL_SAME)).document).slice(5, 10)).toEqual(tasksOf(current).slice(5))
  })

  it('Given an added plan of one task with a name of its own, when the original returns with a task of that name on its number, then the added task stays', () => {
    const current = mergedWith(planOf(0), withTasksOf(planOf(WEEK), (task, at) => at === 0 ? { ...task, name: 'Review' } : null))
    const file = read(withNewTask(planOf(0), uidsOf(current).at(-1)!, { name: 'Review', start: '2027-03-01T08:00:00', finish: '2027-03-02T17:00:00' }))
    expect(tasksOf(accepted(merge(current, file, format, ALL_SAME)).document)[5]).toEqual(tasksOf(current)[5])
  })

  it('Given the export with a task of the original renamed and moved outside, when it returns, then the task is proposed under its own number', () => {
    const current = mergedWith(planOf(0), planOf(WEEK))
    expect(pairsAskedOf(current, read(changed(current, 2, { name: 'Basic design', finish: '2027-02-12T17:00:00' })), format)).toEqual(toItself(current))
  })

  it('Given the export returned and a task of the original deleted, when the original returns with that task on a day of the other plan, then its tasks are added', () => {
    const both = mergedWith(planOf(0), planOf(WEEK))
    const current = changed(accepted(merge(both, read(both), format, ALL_SAME)).document, 3, null)
    const { start, finish } = tasksOf(planOf(WEEK))[2]!
    expectAllAdded(current, read(changed(planOf(0), 3, { start, finish } as Partial<Row>)), format)
  })

  // Why: no export returned here, so nothing tells whether a name is missing because of a rename or because the file is the other one.
  it('Given the original returned renamed and the document moved by a week, when the other plan returns, then no task of the original is proposed', () => {
    const both = mergedWith(planOf(0), planOf(WEEK))
    const renamed = accepted(merge(both, read(changed(planOf(0), 2, { name: 'Basic design' })), format, ALL_SAME)).document
    expectAllAdded(moved(renamed, WEEK), read(planOf(WEEK)), format)
  })

  const FIRST_EDITS = [['renamed', { name: 'Draft' }], ['deleted', null]] as const
  it.each(FIRST_EDITS)('SCN-972 Given the export returned and a task of the original %s, when the original returns, then its tasks are proposed and not doubled @UC-014.OK', (_edit, parts) => {
    const both = mergedWith(planOf(0), planOf(WEEK))
    const current = changed(accepted(merge(both, read(both), format, ALL_SAME)).document, 3, parts)
    const file = read(changed(planOf(0), 2, { finish: '2027-02-12T17:00:00' }))
    const kept = parts === null ? [1, 2, 4, 5] : ALL_FIVE
    expect(pairsAskedOf(current, file, format)).toEqual(kept.map((uid) => [uid, uid]))
    const { document } = accepted(merge(current, file, format, ALL_SAME))
    expect(tasksOf(document).filter((task) => uidsOf(both).slice(5).includes(task.uid))).toEqual(tasksOf(current).slice(-5))
  })

  // Why: the other plan returned under those numbers as often as the original lost a task, so a set of renumbered tasks gets no such credit.
  it('Given the export returned and a task of the other plan deleted, when the original returns moved by a week, then no value of the other plan changes', () => {
    const both = mergedWith(planOf(0), planOf(WEEK))
    const current = changed(accepted(merge(both, read(both), format, ALL_SAME)).document, uidsOf(both).at(-1)!, null)
    expect(pairsAskedOf(current, read(moved(planOf(0), WEEK)), format)).toEqual([])
  })

  // Why: equal days to the other plan read as the other plan returned unchanged, and overwriting it then changes none of its columns.
  it('Given the export returned, when the original returns moved onto the days of the other plan, then no task changes its days', () => {
    const both = mergedWith(planOf(0), planOf(WEEK))
    const current = accepted(merge(both, read(both), format, ALL_SAME)).document
    const { document } = accepted(merge(current, read(moved(planOf(0), WEEK)), format, ALL_SAME))
    expect(tasksOf(document).map((task) => [task.uid, task.name, task.start, task.finish])).toEqual(tasksOf(current).map((task) => [task.uid, task.name, task.start, task.finish]))
  })

  // Why: both sides gave the next free number to a task of their own after the export.
  it('Given the export returned and a task added to the document, when the next export returns with another task on that number, then the task of the document stays', () => {
    const both = mergedWith(planOf(0), planOf(WEEK))
    const roundTrip = accepted(merge(both, read(both), format, ALL_SAME)).document
    const next = Math.max(...uidsOf(roundTrip)) + 1
    const current = withNewTask(roundTrip, next, { name: 'Review' })
    const file = read(withNewTask(roundTrip, next, { name: 'Training', finish: '2027-03-02T17:00:00' }))
    const { document, report } = accepted(merge(current, file, format, ALL_SAME))
    expect(tasksOf(document).find((task) => task.uid === next)).toEqual(tasksOf(current).at(-1))
    expect([report.addedTaskUids.length, report.unidentifiedTaskCount]).toEqual([1, 1])
  })
})

// Spec: UC-014, MG-3, T-764
it.each(FORMATS)('Given two %s plans with one started task each, when the original returns moved by a week, then the other plan stays', (format) => {
  const startedAt = (plan: Document, actualStart: string): Document => exportedCopyOf(changed(plan, 1, { actualStart, actualStop: daysLater(actualStart, 1) }), format)
  const both = accepted(merge(startedAt(planOf(0), '2027-01-05T08:00:00'), startedAt(planOf(WEEK), '2027-01-14T08:00:00'), format, ALL_DIFFERENT)).document
  const { document } = accepted(merge(both, startedAt(planOf(WEEK), '2027-01-05T08:00:00'), format, ALL_SAME))
  expect(tasksOf(document).slice(5, 10)).toEqual(tasksOf(both).slice(5))
})

// Spec: UC-014, MG-3
it.each(FORMATS)('Given two %s plans with the same people and one task handed over in the document, when its file returns, then its own tasks are proposed', (format) => {
  const other = exportedCopyOf(planOf(WEEK, 'Ann'), format)
  const both = accepted(merge(exportedCopyOf(planOf(0, 'Ann'), format), other, format, ALL_DIFFERENT)).document
  const otherUids = uidsOf(both).slice(5)
  const handedOver = (both.scheduleData.assignments ?? []).map((one) => one.taskUid === otherUids[1] ? { ...one, resourceUid: 99 } : one)
  const current = { ...both, scheduleData: { ...both.scheduleData, highestIssuedUid: 200, resources: [...both.scheduleData.resources ?? [], { uid: 99, name: 'Cy' }], assignments: handedOver } }
  expect(pairsAskedOf(current as Document, other, format)).toEqual(ALL_FIVE.map((uid, at) => [uid, otherUids[at]]))
})
