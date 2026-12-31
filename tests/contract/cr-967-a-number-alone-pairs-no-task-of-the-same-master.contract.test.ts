// File: cr-967-a-number-alone-pairs-no-task-of-the-same-master.contract.test: BGQA160: a master merged again pairs a task with an own task only when the number and the name agree (MG-3, IMPS-903).

import { describe, expect, it } from 'vitest'

import {
  accepted, ALL_DIFFERENT, ALL_SAME, documentHolding, finishesOf, FORMATS, LATER, merge, mergedInTurn, namesOf,
  pairsAskedOf, tasksOf, withTasks, type GivenFile,
} from './merge-again-stage'

const OWN: GivenFile = { tasks: { 1: { name: 'Own plan' }, 7: { name: 'Own briefing' } } }
const OWN_NAMES = ['Own plan', 'Own briefing']
const START = documentHolding(OWN)
const SITE: GivenFile = { projectUid: 'SITE-01', tasks: { 1: { name: 'Site' }, 2: { name: 'Site build', parent: 1 } } }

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

  it('adds a task without a name and leaves the own task of its number, which has no name either', () => {
    const unnamed = documentHolding({ tasks: { ...OWN.tasks, 7: { name: '' } } })
    const current = mergedInTurn(unnamed, [[SITE, ALL_DIFFERENT]], format)
    const file = withTasks(SITE, { 7: { name: '', parent: 1, finish: LATER } })
    expect(pairsAskedOf(current, file, format)).toEqual([])
    const { document } = accepted(merge(current, file, format, null))
    expect(tasksOf(document)).toHaveLength(tasksOf(current).length + 1)
    expect(tasksOf(document).find((task) => task.uid === 7)?.finish).toBe('2027-01-08T17:00:00')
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
