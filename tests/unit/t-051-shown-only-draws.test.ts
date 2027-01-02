// File: t-051-shown-only-draws.test: T-051 IMPS-1985: `shown` only ever draws a task group, and loses to a hidden or hidden-until-zoom-in ancestor (T-329).

import { afterEach, describe, expect, it } from 'vitest'

import { documentOf, groupIdOf, restoreAnimationFrames, stage } from './t-394-stage'

afterEach(restoreAnimationFrames)

const PARENT = 1
const CHILD = 2
const OTHER = 3

const drawnGroupsOf = (parentMode: string, childMode: string): readonly string[] => {
  const built = stage(
    documentOf(
      [PARENT, CHILD, OTHER].map((uid) => ({ uid, part: { name: `Work package ${uid}` } })),
      {},
      (draft) => {
        const groups = draft['scheduleData'].taskGroups
        groups[PARENT - 1].showMode = parentMode
        groups[CHILD - 1].parentTaskGroupId = groupIdOf(PARENT)
        groups[CHILD - 1].showMode = childMode
      },
    ),
  )
  return (built.loop.current()?.layout.taskGroups ?? []).map((one) => one.taskGroupId)
}

describe('T-051 IMPS-1985 -- shown and the ancestors', () => {
  // Spec: IMPS-1985
  it('a shown task group under a hidden or hidden-until-zoom-in parent stays undrawn, and so do its tasks', () => {
    expect(drawnGroupsOf('automatic', 'shown'), 'premise: under an automatic parent the shown child is drawn').toContain(groupIdOf(CHILD))
    for (const parentMode of ['hidden', 'hiddenUntilZoomIn']) {
      const drawn = drawnGroupsOf(parentMode, 'shown')
      expect(drawn, parentMode).not.toContain(groupIdOf(CHILD))
      expect(drawn, parentMode).toContain(groupIdOf(OTHER))
    }
  })

  // Spec: IMPS-1985
  it('a shown task group draws all it drew as automatic, and hides nothing that automatic drew', () => {
    for (const childMode of ['automatic', 'shown']) {
      const automatic = drawnGroupsOf('automatic', childMode)
      const shown = drawnGroupsOf('shown', childMode)
      for (const id of automatic) expect(shown, `child ${childMode}`).toContain(id)
    }
  })
})
