// File: cr-1004-a-merge-swaps-the-ends-of-an-inverted-highlight-box.contract.test: CR-1004 cut C: a Highlight Box whose first task group lies below its last one after the merge is added with the two swapped (MG-25, IV-19, SCN-1033).
import { describe, expect, it } from 'vitest'

import { jsonFromDocument } from '../../src/adapter/document-codec/json-codec'
import type { Document } from '../../src/entity/document-model/document/document'
import type { HighlightBox, TaskGroup } from '../../src/entity/document-model/schedule/schedule'
import { importDocument } from '../../src/use-case/import-document/import-document'
import { betaOpenRefusals } from '../unit/grs-json-converter/beta-opens'
import { closeImportReport, here, jsonBytes, OPEN_CHOOSER, partName, replaceWith, shellStage } from './cr-610-file-flow-stage'

const ID = (digit: string): string => `cccccccc-0000-4000-8000-00000000000${digit}`
const [SCREENS, SERVER, FORMS] = [ID('a'), ID('b'), ID('c')]
const [BOX, OTHER_BOX] = [ID('1'), ID('2')]

type GroupRow = Partial<TaskGroup> & { readonly id: string }

/** @purity pure */
function boxOf(firstTaskGroupId: string, lastTaskGroupId: string, id = BOX): HighlightBox {
  return { id, style: { fill: { color: { type: 'theme' }, opacityPercent: 20 } }, firstDay: '2026-04-06', lastDay: '2026-04-10', firstTaskGroupId, lastTaskGroupId } as HighlightBox
}

/** @purity pure */
function planOf(groups: readonly GroupRow[], highlightBoxes: readonly HighlightBox[] = []): Document {
  const base = here()
  const task = base.scheduleData.tasks![0]!
  return { ...base, scheduleData: {
    ...base.scheduleData,
    tasks: [{ ...task, grs: { ...task.grs, taskGroupId: groups[0]!.id } }],
    taskGroups: groups.map((group, index) => ({ siblingIndex: index, ...group })),
    ...(highlightBoxes.length === 0 ? {} : { highlightBoxes }),
  } }
}

/** @purity pure */
function mergedOf(current: Document, incoming: Document, kind: 'allSame' | 'allDifferent' = 'allSame'): Document {
  const outcome = importDocument({
    current, incoming, choice: 'merge', format: 'grsJson', merge: { mapping: { kind } },
    isValidationPassed: true, isAnotherOpenInProgress: false, isUnsavedEditsDiscardConfirmed: true, defaultSettings: {},
    importSessionId: 'dddddddd-1111-4222-8333-444444444444',
  })
  if (!outcome.ok) throw new Error(JSON.stringify(outcome.refusal))
  expect(betaOpenRefusals(JSON.parse(jsonFromDocument(outcome.document))), 'the saved file opens again').toEqual([])
  return outcome.document
}

const endsOf = (document: Document): readonly (readonly [string | undefined, string | undefined])[] => {
  const nameOf = (id: string): string | undefined => document.scheduleData.taskGroups!.find((group) => group.id === id)?.name
  return (document.scheduleData.highlightBoxes ?? []).map((box) => [nameOf(box.firstTaskGroupId), nameOf(box.lastTaskGroupId)])
}

const CURRENT = planOf([{ id: SCREENS, name: 'Screens' }, { id: SERVER, name: 'Server' }])

// Spec: MG-25, IV-19, FR-056
describe('SCN-1033: a Highlight Box of a file with another order of task groups is added with its ends swapped', () => {
  const copy = planOf([{ id: SERVER, name: 'Server' }, { id: SCREENS, name: 'Screens' }], [boxOf(SERVER, SCREENS)])

  it('merges the copy on the page, and the box runs from Screens to Server', async () => {
    const built = await shellStage()
    await replaceWith(built, built.file('plan.json', jsonBytes(CURRENT)))
    await built.open(built.file('copy.json', jsonBytes(copy)))
    await built.press(OPEN_CHOOSER(), 'IC-72')
    await built.press(partName('U-61'), 'IC-95')
    await closeImportReport(built)
    expect(built.loop.document().scheduleData.documentMergeCount, 'the merge landed').toBe(1)
    expect(endsOf(built.loop.document())).toEqual([['Screens', 'Server']])
    expect(built.last().notifications).toEqual([])
  })

  it('changes nothing of the box but the two ends', () => {
    expect(mergedOf(CURRENT, copy).scheduleData.highlightBoxes).toEqual([boxOf(SCREENS, SERVER)])
  })
})

// Spec: MG-25, MG-22
describe('MG-25: the order is judged after the ids and the places of the added task groups are settled', () => {
  it('swaps the ends by the new ids when the merge gives the task groups new ids', () => {
    const current = planOf([{ id: SCREENS, name: 'Screens' }, { id: SERVER, name: 'Server' }])
    const other = planOf([{ id: FORMS, name: 'Server' }, { id: SCREENS, name: 'Stock' }], [boxOf(FORMS, SCREENS)])
    const later = { ...other, scheduleData: { ...other.scheduleData, taskGroups: other.scheduleData.taskGroups!.map((group) => ({ ...group, siblingIndex: group.id === FORMS ? 5 : 4 })) } }
    const merged = mergedOf(current, later, 'allDifferent')
    expect(endsOf(merged)).toEqual([['Stock', 'Server']])
    expect(merged.scheduleData.highlightBoxes![0]!.firstTaskGroupId).not.toBe(SCREENS)
  })

  it('judges by the tree, so a child task group of a later parent lies below', () => {
    const current = planOf([{ id: SCREENS, name: 'Screens' }, { id: SERVER, name: 'Server' }, { id: FORMS, name: 'Tables', parentTaskGroupId: SERVER, siblingIndex: 0 }])
    const copy = planOf([{ id: SERVER, name: 'Server' }, { id: FORMS, name: 'Tables', parentTaskGroupId: SERVER, siblingIndex: 0 }, { id: SCREENS, name: 'Screens' }], [boxOf(FORMS, SCREENS)])
    expect(endsOf(mergedOf(current, copy))).toEqual([['Screens', 'Tables']])
  })

  it('leaves a box as it is when its ends already run from top to bottom or name one task group', () => {
    const copy = planOf([{ id: SCREENS, name: 'Screens' }, { id: SERVER, name: 'Server' }], [boxOf(SCREENS, SERVER), boxOf(SERVER, SERVER, OTHER_BOX)])
    expect(mergedOf(CURRENT, copy).scheduleData.highlightBoxes).toEqual([boxOf(SCREENS, SERVER), boxOf(SERVER, SERVER, OTHER_BOX)])
  })
})
