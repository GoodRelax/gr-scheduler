// File: cr-924-what-a-merge-takes.test: CR-924 unit: what a merge takes -- one calendar per content (MG-5), and no annotation whose reference finds no place (MG-4).

import { describe, expect, it } from 'vitest'

import { annotationIdsDroppedByMerge, calendarContentKey } from '../../src/use-case/import-document/import-document'

const plant = { uid: 7, name: 'Plant', exceptions: [{ fromDate: '2027-01-11', toDate: '2027-01-11' }] } as never

describe('calendarContentKey (MG-5)', () => {
  it('two calendars that differ only by UID share one key', () => {
    expect(calendarContentKey({ ...(plant as object), uid: 8 } as never)).toBe(calendarContentKey(plant))
  })

  it('a calendar with another exception day has another key', () => {
    const other = { ...(plant as object), exceptions: [{ fromDate: '2027-01-12', toDate: '2027-01-12' }] } as never
    expect(calendarContentKey(other)).not.toBe(calendarContentKey(plant))
  })
})

describe('annotationIdsDroppedByMerge (MG-4, IV-2)', () => {
  const group = { id: 'aaaaaaaa-0000-4000-8000-000000000001', name: 'Here' }
  const box = (id: string, leaderTarget: Record<string, unknown>): Record<string, unknown> => ({ id, text: 'Waiting', leaderTarget })
  const current = { tasks: [], taskGroups: [group] } as never

  it('names a comment box whose task is in neither document and a highlight box whose task group is in neither, and nothing else', () => {
    const incoming = {
      tasks: [{ uid: 5, name: 'Probe' }],
      taskGroups: [],
      commentBoxes: [
        box('kept-free', { type: 'freePoint', taskGroupId: group.id, dateTime: '2027-01-12T09:00:00' }),
        box('kept-task', { type: 'task', taskUid: 5 }),
        box('lost-task', { type: 'task', taskUid: 404 }),
      ],
      highlightBoxes: [{ id: 'lost-band', firstTaskGroupId: group.id, lastTaskGroupId: 'bbbbbbbb-0000-4000-8000-000000000404' }],
    } as never
    expect([...annotationIdsDroppedByMerge(current, incoming)].sort()).toEqual(['lost-band', 'lost-task'])
  })
})
