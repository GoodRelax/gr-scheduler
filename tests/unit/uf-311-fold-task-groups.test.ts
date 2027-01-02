// File: uf-311-fold-task-groups.test: Unit test: UF-311 fold-task-groups (UC-024, CP-66, PI-66).

import { describe, expect, it } from 'vitest'

import type { Document } from '../../src/entity/document-model/document/document'
import type { ShowModeEvent } from '../../src/use-case/edit-document/edit-document'
import { taskGroupTreeWrites } from '../../src/use-case/fold-task-groups/fold-task-groups'

type ShowMode = 'shown' | 'hidden' | 'automatic' | 'hiddenUntilZoomIn'

const taskGroupOf = (id: string, parent: string | null, showMode: ShowMode, siblingIndex: number) => ({
  id,
  name: id,
  siblingIndex,
  showMode,
  ...(parent === null ? {} : { parentTaskGroupId: parent }),
})

// Why: g1 > g2 > g3 is the pressed branch; g4 is a root of its own that no press on g1 may write.
/** @purity pure */
function treeOf(modes: Partial<Record<'g2' | 'g3' | 'g4', ShowMode>> = {}): Document {
  return {
    scheduleData: {
      taskGroups: [
        taskGroupOf('g1', null, 'automatic', 0),
        taskGroupOf('g2', 'g1', modes.g2 ?? 'automatic', 0),
        taskGroupOf('g3', 'g2', modes.g3 ?? 'automatic', 0),
        taskGroupOf('g4', null, modes.g4 ?? 'automatic', 1),
      ],
    },
  } as unknown as Document
}

const ON_G1 = { type: 'taskGroup', taskGroupId: 'g1' } as const
const pressed = (type: 'collapseBelowPressed' | 'expandBelowPressed' | 'expandOneLevelPressed'): ShowModeEvent => ({ type, pressedTarget: ON_G1 })
const write = (taskGroupId: string, showMode: ShowMode) => ({ type: 'setTaskGroupShowMode', taskGroupId, showMode })

// Spec: CP-66, T-328, FR-018
describe('UF-311 -- the task group tree writes of one press, read from the document (table T-328)', () => {
  it('Collapse Below hides every task group below the pressed one until a zoom in, and writes nothing outside it', () => {
    expect(taskGroupTreeWrites(treeOf(), pressed('collapseBelowPressed'))).toEqual([write('g2', 'hiddenUntilZoomIn'), write('g3', 'hiddenUntilZoomIn')])
  })

  it('Expand Below shows every task group below the pressed one, and leaves a hidden root elsewhere hidden', () => {
    const hidden = treeOf({ g2: 'hidden', g3: 'hidden', g4: 'hidden' })
    expect(taskGroupTreeWrites(hidden, pressed('expandBelowPressed'))).toEqual([write('g2', 'shown'), write('g3', 'shown')])
  })

  it('Expand One Level shows the children only', () => {
    const hidden = treeOf({ g2: 'hidden', g3: 'hidden' })
    expect(taskGroupTreeWrites(hidden, pressed('expandOneLevelPressed'))).toEqual([write('g2', 'shown')])
  })

  it('a reveal opens the path to the target and shows the target', () => {
    const hidden = treeOf({ g2: 'hidden', g3: 'hidden' })
    expect(taskGroupTreeWrites(hidden, { type: 'taskGroupRevealAsked', revealTargetId: 'g3' })).toEqual([write('g2', 'automatic'), write('g3', 'shown')])
  })
})
