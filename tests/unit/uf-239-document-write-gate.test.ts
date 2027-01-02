// File: uf-239-document-write-gate.test: UF-239 spec-only tests: document writes and whole replacements are carried through the write gate (WS-2, WS-6, WS-7, table T-230), the gate's refusal is told (table T-233), the view place write (OP-10) goes through the same gate, the choice is fitted to the document after a write, and the change reaches the watchers (HS-12).

import { describe, expect, it, vi } from 'vitest'

// Trap: frame-loop.ts is evaluated before document-write-gate.ts; the other order leaves cycle constants undefined.
import '../../src/framework/single-html-shell/frame-loop'
import type { FrameLoopParts, FrameValues } from '../../src/framework/single-html-shell/frame-loop'
import {
  HISTORY_LIMITS,
  documentHolderOf,
  pruneChoiceTo,
  keptParentTasksHoldOf,
  refusedMergeItemsHoldOf,
  refusedSlopeLimitHoldOf,
  replaceHeldDocument,
  replaceHeldDocumentAt,
  settingsLimitsOf,
  writeDocument,
} from '../../src/framework/single-html-shell/document-write-gate'
import type { Document } from '../../src/entity/document-model/document/document'
import { emptySelection, selectionWith, type Selection } from '../../src/entity/document-model/selection/selection'
import type { DocumentCommand, DocumentHolder, ReplacementCall } from '../../src/use-case/apply-document-change/apply-document-change'
import {
  emptyScreenSession,
  type ScreenSession,
  type SessionEvent,
} from '../../src/use-case/advance-screen-session/advance-screen-session'
import { G, R, sceneOf, taskOf, type Loose, type Scene } from './cr-631-scene'

const SCENE: Scene = sceneOf(null)
const ALPHA = 11

// Why: one resource, so a replacement that drops it has an assignee choice to prune.
const DOCUMENT = {
  ...SCENE.context.document,
  scheduleData: { ...SCENE.context.document.scheduleData, resources: [{ uid: ALPHA, name: 'Alpha' }] },
} as unknown as Document

// Why: a document with neither task G, task group 'top' nor resource ALPHA, so every choice on DOCUMENT falls out of it.
const OTHER: Document = sceneOf(null, emptySelection(), false, {
  groups: [['other', null]],
  tasks: [[taskOf(R, 0, 5, null), 'other']],
}).context.document

const FRAME = {
  regions: SCENE.context.regions,
  layout: SCENE.context.layout,
  geometry: SCENE.geometry,
  settingsMeasuredWith: SCENE.settings,
  isPictureAtStoredZoom: true,
  unstoredZoom: null,
} as unknown as FrameValues

const SELECTED: Selection = selectionWith(emptySelection(), { kind: 'task', uid: G })

const RENAME = { type: 'editTask', taskUid: G, set: { name: 'renamed' } } as unknown as DocumentCommand
const RENAME_MISSING = { type: 'editTask', taskUid: 999, set: { name: 'renamed' } } as unknown as DocumentCommand

interface Standing {
  readonly selection?: boolean
  readonly chosenTaskGroups?: readonly string[]
  readonly chosenResources?: readonly number[]
  readonly gesture?: boolean
  readonly editingField?: boolean
  readonly question?: boolean
  readonly delivering?: boolean
}

const sessionOf = (on: Standing): ScreenSession => {
  const empty = emptyScreenSession as unknown as Loose & {
    selection: Loose; fileFlow: Loose; fieldEntry: Loose; gesture: Loose; notifications: Loose
  }
  const selection = {
    ...empty.selection,
    ...(on.selection === true ? { currentSelectionState: { kind: 'objectsSelected', selectedObjects: SELECTED } } : {}),
    chosenTaskGroups: on.chosenTaskGroups ?? [],
    chosenResources: on.chosenResources ?? [],
  }
  const gesture = on.gesture === true ? { ...empty.gesture, currentPointerPressState: { kind: 'changingDocument' } } : empty.gesture
  const fieldEntry = on.editingField === true ? { ...empty.fieldEntry, currentFieldEditState: { kind: 'editingField', fieldRow: 'PR-1' } } : empty.fieldEntry
  const fileFlow = on.question === true
    ? { ...empty.fileFlow, currentConfirmationState: { kind: 'questionAsked', question: { id: 'QN-1' }, owedAction: null } }
    : empty.fileFlow
  const notifications = on.delivering === true ? { ...empty.notifications, currentChangeDeliveryState: { kind: 'delivering' } } : empty.notifications
  return { ...empty, selection, gesture, fieldEntry, fileFlow, notifications } as unknown as ScreenSession
}

interface RigOptions {
  readonly sizeSettled?: boolean
  readonly saved?: Document
}

interface Rig {
  readonly parts: FrameLoopParts
  readonly holder: DocumentHolder
  readonly sent: SessionEvent[]
  readonly notifications: string[]
  readonly order: string[]
  readonly delivered: { document: Document; isScheduleDataUpdated: boolean }[]
  readonly stampWatermark: ReturnType<typeof vi.fn>
  readonly holdCreatedTasks: ReturnType<typeof vi.fn>
  readonly ask: ReturnType<typeof vi.fn>
}

// Why: the real holder (documentHolderOf) stands behind the gate, so the order of a replacement is the shipped one.
const rigOf = (on: Standing = {}, options: RigOptions = {}, first: Document = DOCUMENT): Rig => {
  const session = sessionOf(on)
  const sent: SessionEvent[] = []
  const notifications: string[] = []
  const order: string[] = []
  const delivered: { document: Document; isScheduleDataUpdated: boolean }[] = []
  const ask = vi.fn(() => { order.push('ask') })
  const holdCreatedTasks = vi.fn()
  let holder: DocumentHolder | null = null
  const heldIsNew = (): string => (holder?.read().document === first ? 'old' : 'new')
  const stampWatermark = vi.fn(() => { order.push(`watermark(held ${heldIsNew()})`) })
  const parts = {
    screen: undefined,
    readSession: () => session,
    readValues: () => FRAME,
    sendToSession: (event: SessionEvent) => {
      sent.push(event)
      order.push(`${event.type}(held ${heldIsNew()})`)
    },
    readHeld: () => (holder as DocumentHolder).read(),
    readSavedDocument: () => options.saved ?? first,
    raiseNotification: (reason: string) => { notifications.push(reason) },
    refusedSlopeLimit: refusedSlopeLimitHoldOf(),
    refusedMergeItems: refusedMergeItemsHoldOf(),
    keptParentTasks: keptParentTasksHoldOf(),
    isSizeSettled: () => options.sizeSettled ?? true,
    ask,
    pointerPress: { forgetPreview: () => { order.push('forgetPreview') } },
    shownTasks: {
      holdCreatedTasks,
      noteDocumentReplaced: () => { order.push('noteDocumentReplaced') },
    },
    heldViewPlace: {
      leaveStartupTemplate: () => { order.push('leaveStartupTemplate') },
      forgetFitForNoPlace: () => { order.push('forgetFitForNoPlace') },
    },
    frameValues: { noteDocumentReplaced: () => { order.push('frameValues.noteDocumentReplaced') } },
    documentFileFlow: {
      forgetOpenedFile: () => { order.push('forgetOpenedFile') },
      forgetUndoneFixTelling: () => { order.push('forgetUndoneFixTelling') },
    },
    // Spec: OP-18, IMPS-2401
    delayDiagnosis: { forgetDiagnosis: () => { order.push('forgetDiagnosis') } },
    changeAudience: {
      deliver: (document: Document, isScheduleDataUpdated: boolean) => {
        order.push(`deliver(held ${heldIsNew()})`)
        delivered.push({ document, isScheduleDataUpdated })
      },
    },
  } as unknown as Loose
  holder = documentHolderOf(first, () => parts as unknown as FrameLoopParts, stampWatermark)
  parts['documentHolder'] = holder
  return {
    parts: parts as unknown as FrameLoopParts,
    holder, sent, notifications, order, delivered, stampWatermark, holdCreatedTasks, ask,
  }
}

const typesOf = (rig: Rig): string[] => rig.sent.map((event) => event.type)

const taskNameIn = (document: Document, uid: number): unknown =>
  (document.scheduleData.tasks as unknown as readonly Loose[]).find((task) => task['uid'] === uid)?.['name']

// Spec: UF-239, IMPS-1780, S-54, S-55, S-97, S-98, FR-052
describe('settingsLimitsOf: the limits the gate checks settings against', () => {
  it('S-97: the zoom bounds are the not-stored S-54 / S-55 values', () => {
    const limits = settingsLimitsOf(null)
    expect(limits.zoomMin).toBe(0.02)
    expect(limits.zoomMax).toBe(384)
  })

  it('IMPS-1780: the width the task group panel may take is the task group area and that panel; the open properties panel stays out', () => {
    const frame = {
      ...FRAME,
      regions: {
        ...SCENE.context.regions,
        taskGroupLanes: { ...SCENE.context.regions.taskGroupLanes, width: 900 },
        taskGroupPanel: { ...SCENE.context.regions.taskGroupPanel, width: 200 },
        propertiesPanel: { ...SCENE.context.regions.propertiesPanel, width: 300 },
      },
    } as unknown as FrameValues
    expect(settingsLimitsOf(frame).taskGroupLanesWidthWithoutTaskGroupPanel).toBe(1100)
  })

  it('UF-239: with no frame measured yet, the width without the task group panel is 0', () => {
    expect(settingsLimitsOf(null).taskGroupLanesWidthWithoutTaskGroupPanel).toBe(0)
  })
})

// Spec: UF-239, IMPS-1958, T-293, IN-5a
describe('pruneChoiceTo: the choice is fitted to what the document still holds', () => {
  it('IMPS-1958: a choice that lost objects or task groups is pruned, and the choice is told it moved', () => {
    const rig = rigOf({ selection: true, chosenTaskGroups: ['top'] })
    const remaining = emptySelection()
    pruneChoiceTo(rig.parts, remaining, [])
    expect(rig.sent).toEqual([
      { type: 'selectionPruned', remainingObjects: remaining, chosenTaskGroups: [] },
      { type: 'choiceMoved' },
      { type: 'fieldFocusWithdrawn' },
    ])
  })

  it('IMPS-1958: a choice that lost nothing sends nothing and returns the selected objects as they stand', () => {
    const rig = rigOf({ selection: true, chosenTaskGroups: ['top'] })
    const chosen = (rig.parts.readSession() as unknown as { selection: { chosenTaskGroups: readonly string[] } }).selection.chosenTaskGroups
    expect(pruneChoiceTo(rig.parts, SELECTED, chosen)).toBe(SELECTED)
    expect(rig.sent).toEqual([])
  })

  it('IMPS-1958: with no task groups named, the chosen task groups are kept as they stand', () => {
    const rig = rigOf({ selection: true, chosenTaskGroups: ['top'] })
    pruneChoiceTo(rig.parts, SELECTED)
    expect(rig.sent).toEqual([])
  })
})

// Spec: UF-239, WS-2, WS-6, WS-7, AG-6, FR-100, IMPS-871, IMPS-465
describe('writeDocument: an accepted write replaces the held document, then tells the watchers', () => {
  it('WS-6: an accepted write replaces the held document and lands as an edit', () => {
    const rig = rigOf()
    writeDocument(rig.parts, [RENAME], FRAME)
    expect(taskNameIn(rig.holder.read().document, G)).toBe('renamed')
    expect(rig.sent).toContainEqual({ type: 'documentEditApplied', isBackToSavedDocument: false })
    expect(rig.notifications).toEqual([])
  })

  it('WS-7: the change is delivered after the replacement, carrying the new document', () => {
    const rig = rigOf()
    writeDocument(rig.parts, [RENAME], FRAME)
    expect(rig.order.indexOf('watermark(held old)')).toBeLessThan(rig.order.indexOf('deliver(held new)'))
    expect(rig.delivered).toHaveLength(1)
    expect(rig.delivered[0]?.document).toBe(rig.holder.read().document)
  })

  it('FR-031: an accepted write stacks one step on the undo history', () => {
    const rig = rigOf()
    writeDocument(rig.parts, [RENAME], FRAME)
    expect(rig.holder.read().history.done).toHaveLength(1)
  })

  it('IMPS-871: an accepted write that changed the document stamps the watermark once', () => {
    const rig = rigOf()
    writeDocument(rig.parts, [RENAME], FRAME)
    expect(rig.stampWatermark).toHaveBeenCalledTimes(1)
  })

  it('UF-239: the shell is handed the schedules before and after the write to hold the tasks it created', () => {
    const rig = rigOf()
    writeDocument(rig.parts, [RENAME], FRAME)
    expect(rig.holdCreatedTasks).toHaveBeenCalledWith(DOCUMENT.scheduleData, rig.holder.read().document.scheduleData)
  })

  it('S-94: the history limits are S-94 steps and S-95 megabytes counted as 1024 x 1024 bytes', () => {
    expect(HISTORY_LIMITS).toEqual({ maxSteps: 50, maxTotalSizeBytes: 64 * 1024 * 1024 })
  })
})

// Spec: UF-239, WS-2, T-233, RS-7, RS-8, RS-9, RS-27, RS-74, NT-7, IMPS-871
describe('writeDocument: the gate refuses a write at the wrong moment and the refusal is told', () => {
  it('RS-7: a write during a gesture is refused with RS-7 and the held document stays', () => {
    const rig = rigOf({ gesture: true })
    writeDocument(rig.parts, [RENAME], FRAME)
    expect(rig.notifications).toEqual(['RS-7'])
    expect(rig.holder.read().document).toBe(DOCUMENT)
    expect(rig.delivered).toEqual([])
  })

  it('RS-8: a write while an in-place edit is unsettled is refused with RS-8', () => {
    const rig = rigOf({ editingField: true })
    writeDocument(rig.parts, [RENAME], FRAME)
    expect(rig.notifications).toEqual(['RS-8'])
    expect(rig.holder.read().document).toBe(DOCUMENT)
  })

  it('NT-7: a screen write while a question stands is refused and dropped as RS-27', () => {
    const rig = rigOf({ question: true })
    writeDocument(rig.parts, [RENAME], FRAME)
    expect(rig.notifications).toEqual(['RS-27'])
    expect(rig.holder.read().document).toBe(DOCUMENT)
  })

  it('RS-9: a write while the change is being delivered is refused with RS-9', () => {
    const rig = rigOf({ delivering: true })
    writeDocument(rig.parts, [RENAME], FRAME)
    expect(rig.notifications).toEqual(['RS-9'])
    expect(rig.holder.read().document).toBe(DOCUMENT)
  })

  it('WS-2: with several moments true, the reason is the first in the order gesture, edit, question, delivery', () => {
    const rig = rigOf({ gesture: true, editingField: true, question: true, delivering: true })
    writeDocument(rig.parts, [RENAME], FRAME)
    expect(rig.notifications).toEqual(['RS-7'])
    const later = rigOf({ editingField: true, question: true, delivering: true })
    writeDocument(later.parts, [RENAME], FRAME)
    expect(later.notifications).toEqual(['RS-8'])
  })

  it('WS-2: the write that settles the field commit itself is not refused as an unsettled edit', () => {
    const rig = rigOf({ editingField: true })
    writeDocument(rig.parts, [RENAME], FRAME, true)
    expect(rig.notifications).toEqual([])
    expect(taskNameIn(rig.holder.read().document, G)).toBe('renamed')
  })

  it('IMPS-871: a refused write does not stamp the watermark and lands no edit', () => {
    const rig = rigOf({ gesture: true })
    writeDocument(rig.parts, [RENAME], FRAME)
    expect(rig.stampWatermark).not.toHaveBeenCalled()
    expect(typesOf(rig)).not.toContain('documentEditApplied')
  })

  it('WS-3: a write the gate refuses by its content is told by a T-233 reason and replaces nothing', () => {
    const rig = rigOf()
    writeDocument(rig.parts, [RENAME, RENAME_MISSING], FRAME)
    expect(rig.notifications).toHaveLength(1)
    expect(rig.notifications[0]).toMatch(/^RS-\d+$/)
    expect(rig.holder.read().document).toBe(DOCUMENT)
    expect(rig.delivered).toEqual([])
  })
})

// Spec: UF-239, OP-10, WS-2, UN-8, MH-4
describe('writeDocument: the view place write goes through the same gate', () => {
  const PLACE = {
    type: 'fixed',
    leftEdgeDay: '2026-02-10',
    leftEdgeDayOffsetPercent: 0,
    topEdgeTaskGroupId: 'mid',
    topEdgeTaskGroupOffsetPercent: 0,
  }
  const PLACE_WRITE = { type: 'editDocumentSettings', set: { scrollPosition: PLACE } } as unknown as DocumentCommand

  it('OP-10: a view place write lands the place in the held document settings', () => {
    const rig = rigOf()
    writeDocument(rig.parts, [PLACE_WRITE], FRAME)
    expect(rig.holder.read().document.documentSettings?.scrollPosition).toEqual(PLACE)
  })

  it('UN-8: a view place write is not refused while an in-place edit is unsettled', () => {
    const rig = rigOf({ editingField: true })
    writeDocument(rig.parts, [PLACE_WRITE], FRAME)
    expect(rig.notifications).toEqual([])
    expect(rig.holder.read().document.documentSettings?.scrollPosition).toEqual(PLACE)
  })

  it('UN-8: a view place write is not refused while a question stands', () => {
    const rig = rigOf({ question: true })
    writeDocument(rig.parts, [PLACE_WRITE], FRAME)
    expect(rig.notifications).toEqual([])
  })

  it('RS-7: a view place write during a gesture is still refused', () => {
    const rig = rigOf({ gesture: true })
    writeDocument(rig.parts, [PLACE_WRITE], FRAME)
    expect(rig.notifications).toEqual(['RS-7'])
  })
})

// Spec: UF-239, T-230, WS-1, RD-1, RD-6, T-233, AM-9
describe('replaceHeldDocument: a replacement is checked against the held stamp and its refusal is told', () => {
  it('WS-1: the replacement is checked against the held stamp, not the incoming one, so a document with another stamp lands', () => {
    const incoming = { ...OTHER, documentStamp: { ...OTHER.documentStamp, documentUpdatedAt: '2030-01-01T00:00:00Z' } } as unknown as Document
    const rig = rigOf()
    expect(replaceHeldDocument(rig.parts, { row: 'RD-6', document: incoming })).toBe(true)
    expect(rig.holder.read().document).toBe(incoming)
    expect(rig.notifications).toEqual([])
  })

  it('RS-7: a replacement during a gesture is refused, told as RS-7, and returns false', () => {
    const rig = rigOf({ gesture: true })
    expect(replaceHeldDocument(rig.parts, { row: 'RD-6', document: OTHER })).toBe(false)
    expect(rig.notifications).toEqual(['RS-7'])
    expect(rig.holder.read().document).toBe(DOCUMENT)
    expect(rig.delivered).toEqual([])
  })

  it('AM-9: an undo naming a writer with no step done is refused, and the refusal goes back to the caller with no notification', () => {
    const rig = rigOf()
    expect(replaceHeldDocument(rig.parts, { row: 'RD-1', writer: 'agent' })).toBe(false)
    expect(rig.notifications).toEqual([])
    expect(rig.holder.read().document).toBe(DOCUMENT)
  })
})

// Spec: UF-239, T-230, WS-1, WS-6, WS-7, IMPS-871, IMPS-1958, T-280, HS-12, RD-1, RD-4, RD-6, RD-7
describe('replaceHeldDocumentAt: a replacement lands in order and fits the screen to the new document', () => {
  it('WS-1: a stale expected stamp is refused with the value, tells nothing and replaces nothing', () => {
    const rig = rigOf()
    const stale = { ...DOCUMENT.documentStamp, documentUpdatedAt: '1999-01-01T00:00:00Z' } as unknown as Document['documentStamp']
    const outcome = replaceHeldDocumentAt(rig.parts, { row: 'RD-6', document: OTHER }, stale)
    expect(outcome).toEqual({ ok: false, refusal: { step: 'WS-1', reason: 'staleStamp' } })
    expect(rig.notifications).toEqual([])
    expect(rig.holder.read().document).toBe(DOCUMENT)
    expect(rig.sent).toEqual([])
  })

  it('IMPS-1958: on a replacement the order is watermark, held document, choice pruned, assignee choice pruned, frame asked', () => {
    const rig = rigOf({ selection: true, chosenTaskGroups: ['top'], chosenResources: [ALPHA] })
    replaceHeldDocumentAt(rig.parts, { row: 'RD-6', document: OTHER }, DOCUMENT.documentStamp)
    const head = rig.order.slice(0, rig.order.indexOf('ask') + 1)
    expect(head).toEqual([
      'watermark(held old)',
      'selectionPruned(held new)',
      'choiceMoved(held new)',
      'fieldFocusWithdrawn(held new)',
      'resourcesPicked(held new)',
      'ask',
    ])
    expect(rig.sent).toContainEqual({ type: 'selectionPruned', remainingObjects: emptySelection(), chosenTaskGroups: [] })
    expect(rig.sent).toContainEqual({ type: 'resourcesPicked', chosenResources: [] })
  })

  it('WS-7: the change is delivered after the held document is replaced, carrying the new document', () => {
    const rig = rigOf()
    replaceHeldDocumentAt(rig.parts, { row: 'RD-6', document: OTHER }, DOCUMENT.documentStamp)
    expect(rig.order).toContain('deliver(held new)')
    expect(rig.order).not.toContain('deliver(held old)')
    expect(rig.delivered.map((one) => one.document)).toEqual([OTHER])
  })

  it('RD-6: the startup document is held, the preview forgotten, the fit for no place forgotten and the frame asked', () => {
    const rig = rigOf()
    const outcome = replaceHeldDocumentAt(rig.parts, { row: 'RD-6', document: OTHER }, DOCUMENT.documentStamp)
    expect(outcome.ok).toBe(true)
    expect(typesOf(rig)).toContain('startupDocumentHeld')
    expect(typesOf(rig)).not.toContain('documentReplacedByOpenOrNew')
    expect(rig.order).toContain('forgetPreview')
    expect(rig.order).toContain('forgetFitForNoPlace')
    expect(rig.order).toContain('frameValues.noteDocumentReplaced')
    expect(rig.order).toContain('noteDocumentReplaced')
    expect(rig.order.at(-1)).toBe('ask')
  })

  it('RS-150: a merge (RD-3) keeps the tasks told before it in the count, and another document (RD-4, RD-6, RD-7) does not', () => {
    const told = [{ taskUid: G, taskName: 'g', taskGroupName: 'top', parentTask: null }]
    const written = { editedBy: 'the case at the keyboard', updatedAt: '2027-01-02T00:00:00Z' }
    const importing = {
      incoming: OTHER, format: 'grsJson', isValidationPassed: true, isAnotherOpenInProgress: false,
      isUnsavedEditsDiscardConfirmed: true, defaultSettings: DOCUMENT.documentSettings ?? {}, importSessionId: 'import',
    } as const
    const calls: readonly ReplacementCall[] = [
      { row: 'RD-3', historyLimits: { maxSteps: 100, maxTotalSizeBytes: 100_000_000 }, ...written, importing: { ...importing, choice: 'merge', merge: { mapping: { kind: 'allSame' } } } },
      { row: 'RD-4', importing: { ...importing, choice: 'replace', merge: null } },
      { row: 'RD-6', document: OTHER },
      { row: 'RD-7', document: OTHER, ...written },
    ]
    const counted = calls.map((call) => {
      const rig = rigOf()
      rig.parts.keptParentTasks.note(told)
      const outcome = replaceHeldDocumentAt(rig.parts, call, DOCUMENT.documentStamp)
      expect(outcome).toMatchObject({ ok: true })
      return rig.parts.keptParentTasks.readOfHeldDocument()
    })
    expect(counted).toEqual([told, [], [], []])
  })

  it('T-280: a fresh start (RD-7) drops the screen drafts, leaves the startup template and forgets the opened file', () => {
    const rig = rigOf()
    const outcome = replaceHeldDocumentAt(
      rig.parts,
      { row: 'RD-7', document: OTHER, editedBy: 'user', updatedAt: '2026-03-01T00:00:00Z' },
      DOCUMENT.documentStamp,
    )
    expect(outcome.ok).toBe(true)
    expect(typesOf(rig)).toContain('newDocumentApplied')
    expect(typesOf(rig)).toContain('documentReplacedByOpenOrNew')
    expect(rig.order).toContain('leaveStartupTemplate')
    expect(rig.order).toContain('forgetOpenedFile')
    expect(rig.order).toContain('forgetFitForNoPlace')
  })

  it('RD-7: the history is discarded on a fresh start', () => {
    const rig = rigOf()
    writeDocument(rig.parts, [RENAME], FRAME)
    replaceHeldDocumentAt(
      rig.parts,
      { row: 'RD-7', document: OTHER, editedBy: 'user', updatedAt: '2026-03-01T00:00:00Z' },
      rig.holder.read().document.documentStamp,
    )
    expect(rig.holder.read().history.done).toEqual([])
  })

  it('RD-1: an undo back to the saved document lands as an edit that is back to the saved document', () => {
    const rig = rigOf()
    writeDocument(rig.parts, [RENAME], FRAME)
    rig.sent.length = 0
    const outcome = replaceHeldDocumentAt(rig.parts, { row: 'RD-1' }, rig.holder.read().document.documentStamp)
    expect(outcome.ok).toBe(true)
    expect(taskNameIn(rig.holder.read().document, G)).not.toBe('renamed')
    expect(rig.sent).toContainEqual({ type: 'documentEditApplied', isBackToSavedDocument: true })
    expect(typesOf(rig)).not.toContain('documentReplacedByOpenOrNew')
  })

  it('RD-1: an undo that does not reach the saved document lands as a plain edit', () => {
    const rig = rigOf({}, { saved: OTHER })
    writeDocument(rig.parts, [RENAME], FRAME)
    rig.sent.length = 0
    replaceHeldDocumentAt(rig.parts, { row: 'RD-1' }, rig.holder.read().document.documentStamp)
    expect(rig.sent).toContainEqual({ type: 'documentEditApplied', isBackToSavedDocument: false })
    expect(rig.order).not.toContain('forgetFitForNoPlace')
    expect(rig.order).not.toContain('frameValues.noteDocumentReplaced')
  })

  it('UF-239: before the size is settled, a replacement asks for no frame', () => {
    const rig = rigOf({}, { sizeSettled: false })
    replaceHeldDocumentAt(rig.parts, { row: 'RD-6', document: OTHER }, DOCUMENT.documentStamp)
    expect(rig.ask).not.toHaveBeenCalled()
  })
})
