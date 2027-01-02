// File: cr-967-a-number-alone-pairs-no-task-of-the-same-master.contract.test: BGQA160: a master merged again pairs a task with an own task only when the number and the name agree (MG-3, IMPS-903).

import { describe, expect, it } from 'vitest'

import type { Document } from '../../src/entity/document-model/document/document'
import {
  accepted, ALL_DIFFERENT, ALL_SAME, documentHolding, finishesOf, FORMATS, LATER, merge, mergedInTurn, namesOf,
  pairsAskedOf, tasksOf, withTasks, type GivenFile,
} from './merge-again-stage'

const OWN: GivenFile = { tasks: { 1: { name: 'Own plan' }, 7: { name: 'Own briefing' } } }
const OWN_NAMES = ['Own plan', 'Own briefing']
const START = documentHolding(OWN)
const SITE: GivenFile = { projectUid: 'SITE-01', tasks: { 1: { name: 'Site' }, 2: { name: 'Site build', parent: 1 } } }

const linksOf = (document: Document, name: string) => {
  const nameOf = (uid: number | undefined) => tasksOf(document).find((task) => task.uid === uid)?.name
  const task = tasksOf(document).find((one) => one.name === name)
  return {
    parent: nameOf(task?.parentTaskUid),
    after: (task?.predecessorLinks ?? []).map((link) => nameOf(link.predecessorUid)),
    by: (document.scheduleData.assignments ?? []).filter((one) => one.taskUid === task?.uid)
      .map((one) => document.scheduleData.resources?.find((person) => person.uid === one.resourceUid)?.name),
  }
}

// Spec: MG-3, MG-1, IMPS-903, FR-022
describe.each(FORMATS)('BGQA160 -- a %s file with a Project UID merged again', (format) => {
  const added = mergedInTurn(START, [[SITE, ALL_DIFFERENT]], format)
  const handover = withTasks(SITE, { 7: { name: 'Site handover', parent: 1 } })

  it('SCN-710 Given an own task on number 7, When the file brings a new task of another name on number 7, Then nothing is asked, the new task is added and the own task stays @UC-014.OK', () => {
    expect(pairsAskedOf(added, handover, format)).toEqual([])
    const { document, report } = accepted(merge(added, handover, format, null))
    expect(namesOf(document)).toEqual([...OWN_NAMES, 'Site', 'Site build', 'Site handover'])
    expect(tasksOf(document).find((task) => task.uid === 7)).toEqual(tasksOf(added).find((task) => task.uid === 7))
    expect(report.addedTaskUids).toHaveLength(1)
    const uids = tasksOf(document).map((task) => task.uid)
    expect(new Set(uids).size).toBe(uids.length)
  })

  it('updates the added task by its record when the file comes a third time', () => {
    const third = withTasks(handover, { 7: { name: 'Site handover', parent: 1, finish: LATER } })
    const document = mergedInTurn(added, [[handover, ALL_SAME], [third, ALL_SAME]], format)
    expect(namesOf(document)).toEqual([...OWN_NAMES, 'Site', 'Site build', 'Site handover'])
    expect(finishesOf(document, 'Site handover')).toEqual([LATER])
  })

  it('SCN-711 Given an own task on number 7, When the file brings a task of the same number and name, Then it is asked against the own task @UC-014.OK', () => {
    const returned = withTasks(SITE, { 7: { name: 'Own briefing', parent: 1, finish: LATER } })
    expect(pairsAskedOf(added, returned, format)).toEqual([['Own briefing', 'Own briefing']])
    expect(finishesOf(accepted(merge(added, returned, format, ALL_SAME)).document, 'Own briefing')).toEqual([LATER])
  })

  it('SCN-713 Given an own task without a name, When the same number comes back without a name, Then it is asked against the own task @UC-014.OK', () => {
    const current = mergedInTurn(documentHolding({ tasks: { ...OWN.tasks, 7: { name: '' } } }), [[SITE, ALL_DIFFERENT]], format)
    const file = withTasks(SITE, { 7: { name: '', parent: 1, finish: LATER } })
    expect(pairsAskedOf(current, file, format)).toHaveLength(1)
    const { document } = accepted(merge(current, file, format, ALL_SAME))
    expect(tasksOf(document)).toHaveLength(tasksOf(current).length)
    expect(tasksOf(document).find((task) => task.uid === 7)?.finish).toBe(LATER)
  })

  it('keeps the number of tasks when a file holding own tasks without a name comes back again and again', () => {
    const unnamed = tasksOf(documentHolding({ tasks: { 31: { name: '' }, 32: { name: '' } } }))
    const plan: GivenFile = { projectUid: 'OWN-01', tasks: { 1: { name: 'Own plan' } } }
    const returned = mergedInTurn(documentHolding(plan), [[plan, ALL_SAME]], format)
    let current: Document = { ...returned, scheduleData: { ...returned.scheduleData, tasks: [...tasksOf(returned), ...unnamed] } }
    const count = tasksOf(current).length
    for (let time = 0; time < 3; time += 1) {
      const back = { projectUid: 'OWN-01', tasks: Object.fromEntries(tasksOf(current).map((task) => [task.uid, { name: task.name ?? '' }])) }
      current = accepted(merge(current, back, format, ALL_SAME)).document
      expect(tasksOf(current)).toHaveLength(count)
    }
  })

  it.each([['the own task', '', 'Site handover'], ['the incoming task', 'Own briefing', '']])('adds the task without asking when only %s has no name', (_which, own, incoming) => {
    const current = mergedInTurn(documentHolding({ tasks: { ...OWN.tasks, 7: { name: own } } }), [[SITE, ALL_DIFFERENT]], format)
    const file = withTasks(SITE, { 7: { name: incoming, parent: 1, finish: LATER } })
    expect(pairsAskedOf(current, file, format)).toEqual([])
    const { document } = accepted(merge(current, file, format, null))
    expect(tasksOf(document)).toHaveLength(tasksOf(current).length + 1)
    expect(tasksOf(document).find((task) => task.uid === 7)).toEqual(tasksOf(current).find((task) => task.uid === 7))
  })

  it('gives the added task its parent, its dependency and its resource, and leaves those of the own task', () => {
    const current = mergedInTurn(documentHolding(withTasks(OWN, { 7: { name: 'Own briefing', parent: 1, after: 1, by: 'Aoki' } })), [[SITE, ALL_DIFFERENT]], format)
    const file = withTasks(SITE, { 7: { name: 'Site handover', parent: 1, after: 2, by: 'Baba' }, 9: { name: 'Site closing', parent: 1, after: 7 } })
    const { document } = accepted(merge(current, file, format, null))
    expect(linksOf(document, 'Site handover')).toEqual({ parent: 'Site', after: ['Site build'], by: ['Baba'] })
    expect(linksOf(document, 'Site closing')).toEqual({ parent: 'Site', after: ['Site handover'], by: [] })
    expect(linksOf(document, 'Own briefing')).toEqual({ parent: 'Own plan', after: ['Own plan'], by: ['Aoki'] })
  })

  it('SCN-712 Given a task was added from number 1, When the file also brings a task of another name on the number the added task holds, Then the added task is updated and the other is added @UC-014.OK', () => {
    const single: GivenFile = { projectUid: 'SITE-01', tasks: { 1: { name: 'Site' } } }
    const current = mergedInTurn(START, [[single, ALL_DIFFERENT]], format)
    const held = tasksOf(current).find((task) => task.name === 'Site')!.uid
    const file = withTasks(single, { 1: { name: 'Site', finish: LATER }, [held]: { name: 'Site opening' } })
    expect(pairsAskedOf(current, file, format)).toEqual([])
    const { document } = accepted(merge(current, file, format, null))
    expect(namesOf(document)).toEqual([...OWN_NAMES, 'Site', 'Site opening'])
    expect(tasksOf(document).find((task) => task.uid === held)).toMatchObject({ name: 'Site', finish: LATER })
  })

  it('still asks a file of another master by the numbers alone', () => {
    const other: GivenFile = { projectUid: 'OTHER-01', tasks: { 7: { name: 'Other work' } } }
    expect(pairsAskedOf(added, other, format)).toEqual([['Other work', 'Own briefing']])
  })
})
