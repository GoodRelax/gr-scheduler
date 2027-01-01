// File: cr-976-forget-replaced-document.test: CR-976 unit tests of forgetReplacedDocument (UF-239): nothing that names an object of the replaced document by its UID or id stays (SCN-744 to SCN-747, SCN-749, SCN-750).

import { describe, expect, it } from 'vitest'

// Trap: frame-loop.ts is evaluated before document-write-gate.ts; the other order leaves cycle constants undefined.
import '../../src/framework/single-html-shell/frame-loop'
import { emptySelection, selectionWith, type ItemRef, type Selection } from '../../src/entity/document-model/selection/selection'
import { pasteWhatWasCopied, type CopyAndPasteHands } from '../../src/framework/single-html-shell/copy-and-paste'
import { forgetReplacedDocument } from '../../src/framework/single-html-shell/document-write-gate'
import type { FrameValues } from '../../src/framework/single-html-shell/frame-loop'
import {
  advanceScreenSession,
  emptyScreenSession,
  selectedObjectsIn,
  type ScreenSession,
  type SessionEvent,
} from '../../src/use-case/advance-screen-session/advance-screen-session'

const TASK: Selection = selectionWith(emptySelection(), { kind: 'task', uid: 11 })
const PANEL_ON_TASK: SessionEvent = { type: 'propertiesOfChoiceAsked', subject: { selection: TASK, taskGroupIds: [] } }
const TASK_PICKED: SessionEvent = { type: 'objectsPicked', pickedObjects: TASK }

// Why: the events run through the real session, so each case reads the state the screen would be drawn from.
function afterReplacing(...before: readonly SessionEvent[]): { readonly stood: ScreenSession; readonly left: ScreenSession } {
  let session: ScreenSession = emptyScreenSession
  const send = (event: SessionEvent): void => void (session = advanceScreenSession(session, event).state)
  for (const event of before) send(event)
  const stood = session
  forgetReplacedDocument({ readSession: () => session, sendToSession: send })
  return { stood, left: session }
}

const KINDS: readonly ItemRef[] = [
  { kind: 'task', uid: 11 },
  { kind: 'dependency', successorUid: 11, ordinal: 0 },
  { kind: 'parentTaskLink', childUid: 11 },
  { kind: 'highlightBox', id: 'box-1' },
  { kind: 'commentBox', id: 'comment-1' },
  { kind: 'statusLine' },
]

// Spec: IMPS-2375, SL-1, FR-085, FR-099
describe('SCN-744: no kind of selection is left', () => {
  it.each(KINDS)('IMPS-2375: a selected $kind is no longer selected', (item) => {
    const { stood, left } = afterReplacing({ type: 'objectsPicked', pickedObjects: selectionWith(emptySelection(), item) })
    expect(selectedObjectsIn(stood).items, 'premise: the object is selected').toEqual([item])
    expect(selectedObjectsIn(left).items).toEqual([])
  })

  it('IMPS-2375: the selected task groups are no longer selected', () => {
    const { stood, left } = afterReplacing({ type: 'taskGroupsPicked', chosenTaskGroups: ['group-1'] })
    expect(stood.selection.chosenTaskGroups, 'premise: the task group is selected').toEqual(['group-1'])
    expect(left.selection.chosenTaskGroups).toEqual([])
  })

  it('IMPS-2375: the selected assignees are no longer selected', () => {
    const { stood, left } = afterReplacing({ type: 'resourcesPicked', chosenResources: [7] })
    expect(stood.selection.chosenResources, 'premise: the assignee is selected').toEqual([7])
    expect(left.selection.chosenResources).toEqual([])
  })
})

// Spec: IMPS-2377, IMPS-81
describe('SCN-745, SCN-746: the properties panel', () => {
  const contentOf = (session: ScreenSession): string => session.screen.currentPropertiesPanelContentState.kind

  it('IMPS-2377: a panel showing the selected task closes', () => {
    const { stood, left } = afterReplacing(TASK_PICKED, PANEL_ON_TASK)
    expect(contentOf(stood), 'premise: the panel shows the selection').toBe('selectionDisplayed')
    expect(contentOf(left)).toBe('hidden')
  })

  it('IMPS-2377: a panel still showing a task that is no longer selected closes', () => {
    const { stood, left } = afterReplacing(TASK_PICKED, PANEL_ON_TASK, { type: 'emptyAreaClicked' })
    expect(selectedObjectsIn(stood).items, 'premise: nothing is selected').toEqual([])
    expect(contentOf(stood), 'premise: the panel keeps what it showed (IMPS-81)').toBe('selectionDisplayed')
    expect(contentOf(left)).toBe('hidden')
  })

  it('IMPS-2377: a panel showing the document settings stays', () => {
    const { stood, left } = afterReplacing(TASK_PICKED, { type: 'settingsEntryPressed' })
    expect(contentOf(stood), 'premise: the panel shows the settings').toBe('documentSettingsDisplayed')
    expect(contentOf(left)).toBe('documentSettingsDisplayed')
  })
})

// Spec: IMPS-2378, RS-27
describe('SCN-747: what was copied', () => {
  it.each([
    { kind: 'task', uids: [11] },
    { kind: 'taskGroup', taskGroupId: 'group-1' },
  ] as const)('IMPS-2378: after a copied $kind, a paste writes nothing and tells RS-27', (copiedForPaste) => {
    const { stood, left } = afterReplacing({ type: 'copyTaken', copiedForPaste })
    expect(stood.selection.copiedForPaste, 'premise: the copy is held').toEqual(copiedForPaste)
    expect(left.selection.copiedForPaste).toBeNull()
    const told: string[] = []
    const written: unknown[] = []
    pasteWhatWasCopied({
      readSession: () => left,
      raiseNotification: (reason: string) => void told.push(reason),
      writeDocument: (commands: unknown) => void written.push(commands),
    } as unknown as CopyAndPasteHands, {} as FrameValues)
    expect(told).toEqual(['RS-27'])
    expect(written).toEqual([])
  })
})

// Spec: EL-17
describe('SCN-749: the landing mark', () => {
  it('EL-17: the mark of a search jump is gone', () => {
    const { stood, left } = afterReplacing({ type: 'searchJumpLanded', landedTarget: { kind: 'task', taskUid: 11 }, landedRelatedTasks: [] })
    expect(stood.screen.currentLandingMarkDisplayState.kind, 'premise: the mark is shown').toBe('shown')
    expect(left.screen.currentLandingMarkDisplayState.kind).toBe('hidden')
  })
})

// Spec: IMPS-2379, IMPS-1667
describe('SCN-750: the remembered actuals', () => {
  it('IMPS-2379: every actual remembered by a UID is forgotten', () => {
    const rememberedActual = { actualStart: '2026-10-06T08:00:00', actualStop: '2026-10-08T17:00:00' }
    const { stood, left } = afterReplacing({ type: 'progressMarkerPressed', taskUid: 11, rememberedActual, writes: [] })
    expect(stood.screen.rememberedActuals, 'premise: the actual is remembered').toEqual({ 11: rememberedActual })
    expect(left.screen.rememberedActuals).toEqual({})
  })
})

it('IMPS-2375: with nothing of the replaced document held, the session stays as it is', () => {
  const { stood, left } = afterReplacing()
  expect(left).toBe(stood)
})
