// File: uf-306-open-document.test: Unit test: UF-306 open-document (UC-018, CP-60, PI-60).

import { describe, expect, it } from 'vitest'

import type { Document } from '../../src/entity/document-model/document/document'
import { documentWithIdsRenewed } from '../../src/use-case/open-document/open-document'

/** @purity pure */
function template(): Document {
  return {
    documentSettings: {
      pinnedTaskGroupIds: ['g1', 'g-kept'],
      scrollPosition: { type: 'fixed', leftEdgeDay: '2027-01-04', leftEdgeDayOffsetPercent: 0, topEdgeTaskGroupId: 'g2', topEdgeTaskGroupOffsetPercent: 0 },
    },
    scheduleData: {
      tasks: [{ uid: 1, grs: { taskGroupId: 'g2' } }],
      taskGroups: [{ id: 'g1' }, { id: 'g2', parentTaskGroupId: 'g1' }],
      highlightBoxes: [{ id: 'h1', firstTaskGroupId: 'g1', lastTaskGroupId: 'g2' }],
      commentBoxes: [
        { id: 'c1', leaderTarget: { type: 'highlightBox', highlightBoxId: 'h1' } },
        { id: 'c2', leaderTarget: { type: 'freePoint', taskGroupId: 'g2' } },
        { id: 'c3', leaderTarget: { type: 'task', taskUid: 1 } },
      ],
    },
  } as unknown as Document
}

const RENEWED: ReadonlyMap<string, string> = new Map([
  ['g1', 'n1'],
  ['g2', 'n2'],
  ['h1', 'nh'],
  ['c1', 'nc1'],
])

type Loose = Record<string, any>

// Spec: CP-60, IMPS-2107, FR-027, FR-023
describe('UF-306 -- the startup template takes new ids, and every value that names one takes the same new id', () => {
  it('renews the ids of the task groups, the highlight boxes and the comment boxes', () => {
    const data = documentWithIdsRenewed(template(), RENEWED).scheduleData as unknown as Loose
    expect(data['taskGroups'].map((one: Loose) => one['id'])).toEqual(['n1', 'n2'])
    expect(data['highlightBoxes'][0]['id']).toBe('nh')
    expect(data['commentBoxes'].map((one: Loose) => one['id'])).toEqual(['nc1', 'c2', 'c3'])
  })

  it('points the parent, the task, the highlight box ends and the leader targets at the new ids', () => {
    const data = documentWithIdsRenewed(template(), RENEWED).scheduleData as unknown as Loose
    expect(data['taskGroups'][1]['parentTaskGroupId']).toBe('n1')
    expect(data['tasks'][0]['grs']['taskGroupId']).toBe('n2')
    expect([data['highlightBoxes'][0]['firstTaskGroupId'], data['highlightBoxes'][0]['lastTaskGroupId']]).toEqual(['n1', 'n2'])
    expect(data['commentBoxes'].map((one: Loose) => one['leaderTarget'])).toEqual([
      { type: 'highlightBox', highlightBoxId: 'nh' },
      { type: 'freePoint', taskGroupId: 'n2' },
      { type: 'task', taskUid: 1 },
    ])
  })

  it('points the pinned task groups and the fixed view place at the new ids, keeping an id the map does not hold', () => {
    const settings = documentWithIdsRenewed(template(), RENEWED).documentSettings as unknown as Loose
    expect(settings['pinnedTaskGroupIds']).toEqual(['n1', 'g-kept'])
    expect(settings['scrollPosition']['topEdgeTaskGroupId']).toBe('n2')
  })

  it('leaves the template it reads as it was', () => {
    const shipped = template()
    documentWithIdsRenewed(shipped, RENEWED)
    expect(shipped).toEqual(template())
  })
})
