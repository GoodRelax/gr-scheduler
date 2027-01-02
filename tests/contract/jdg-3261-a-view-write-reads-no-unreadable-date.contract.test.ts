// File: jdg-3261-a-view-write-reads-no-unreadable-date.contract.test: JDG-3261, IV-14, WS-3: a write that changes no schedule walks no schedule; one that does counts from the held document.

import { beforeEach, describe, expect, it, vi } from 'vitest'

const walks = { count: 0 }

vi.mock('../../src/entity/document-model/schedule/schedule', async (importOriginal) => {
  const real = await importOriginal<typeof import('../../src/entity/document-model/schedule/schedule')>()
  return {
    ...real,
    /** @purity non-pure */
    scheduleViolations: (...args: Parameters<typeof real.scheduleViolations>) => {
      walks.count += 1
      return real.scheduleViolations(...args)
    },
  }
})

import type { Document } from '../../src/entity/document-model/document/document'
import { planDocumentChange } from '../../src/use-case/apply-document-change/document-change-plan'
import type { DocumentCommand, SettingsLimits, WriteReadiness } from '../../src/use-case/apply-document-change/apply-document-change'
import { commandRefusalOf, type Refusal } from '../../src/use-case/edit-document/edit-document'
import { measuringDocument } from '../fixtures/delay-diagnosis-documents'
import { asDocument, rowIdOf, taskRow } from '../unit/cr-646-stage'

const LIMITS: SettingsLimits = { zoomMin: 0.02, zoomMax: 64, taskGroupLanesWidthWithoutTaskGroupPanel: 982 }
const CALM: WriteReadiness = { isGestureInFlight: false, isEditingInPlace: false, isQuestionAsked: false, isDeliveringNotices: false }
const UID = 1
const GROUP = rowIdOf(0)
const HELD_UNREADABLE = '2026-12-20Tgarbage'
const CENTURIES = 300 * 366 * 24 * 60

interface Written {
  readonly isAccepted: boolean
  readonly reasons: readonly string[]
  readonly commandIndexes: readonly number[]
}

/** @purity pure */
function written(commands: readonly unknown[], held: Document): Written {
  const plan = planDocumentChange({
    defaultTaskGroupName: 'Row',
    newTaskGroupId: '00000000-0000-4000-8000-0000000000f1',
    document: held,
    expectedStamp: held.documentStamp,
    commands: commands as readonly DocumentCommand[],
    moment: CALM,
    history: { done: [], undone: [] },
    historyLimits: { maxSteps: 50, maxTotalSizeBytes: 64 * 1024 * 1024 },
    settingsLimits: LIMITS,
    editedBy: 'tester',
    updatedAt: '2026-12-26T00:00:00Z',
  })
  if (plan.ok) return { isAccepted: true, reasons: [], commandIndexes: [] }
  const refusals = plan.refusal.step === 'WS-3' && plan.refusal.reason === 'refused' ? plan.refusal.refusals : []
  const reasons = refusals.map((one) => commandRefusalOf(one as Refusal, one.commandIndex, String((commands[one.commandIndex] as { type?: unknown })?.type)).reason)
  return { isAccepted: false, reasons, commandIndexes: [...new Set(refusals.map((one) => one.commandIndex))] }
}

/** @purity pure */
function scrolled(document: Document, offsetPercent = 0): unknown {
  const top = document.scheduleData.taskGroups?.[0]?.id ?? GROUP
  return {
    type: 'editDocumentSettings',
    set: { scrollPosition: { type: 'fixed', leftEdgeDay: '2026-12-07', leftEdgeDayOffsetPercent: offsetPercent, topEdgeTaskGroupId: top, topEdgeTaskGroupOffsetPercent: 0 } },
  }
}

/** @purity pure */
function heldDocument(deadline?: string): Document {
  const second = deadline === undefined ? [] : [taskRow(UID + 1, { start: '2026-12-07T08:00:00', finish: '2026-12-18T17:00:00', deadline })]
  const document = asDocument({ tasks: [taskRow(UID, { start: '2026-12-07T08:00:00', finish: '2026-12-18T17:00:00' }), ...second] })
  return { ...document, scheduleData: { ...document.scheduleData, highestIssuedUid: 100 } } as Document
}

const pastedOut = { type: 'pasteTasks', sourceTaskUids: [UID], placement: { shiftElapsedMinutes: CENTURIES, taskGroupIdBySourceTaskUid: { [String(UID)]: GROUP } } }
const renamed = { type: 'editTask', taskUid: UID, set: { name: 'renamed' } }

beforeEach(() => {
  walks.count = 0
})

// Why: a scroll writes scrollPosition on every frame (HF-15); a walk of the whole schedule there slowed the scroll and
// the pan of a large document (PR 197). The walk count is what tells the next slowdown apart.
describe('a write that changes no schedule walks no schedule for unreadable dates', () => {
  it('a scroll write on the 1,000-task measuring document walks the schedule 0 times', () => {
    const large = measuringDocument() as unknown as Document
    for (const percent of [0, 25, 50, 75]) expect(written([scrolled(large, percent)], large).isAccepted).toBe(true)
    expect(walks.count).toBe(0)
  })

  it('a pointer-zoom notch (dayWidthPx, scrollPosition and the vertical zoom ratio) walks the schedule 0 times', () => {
    const large = measuringDocument() as unknown as Document
    const notch = { type: 'editDocumentSettings', set: { ...(scrolled(large) as { set: object }).set, dayWidthPx: 24 } }
    const outcome = written([notch, { type: 'editVerticalZoom', set: { verticalZoom: { ratio: 1 } } }], large)
    expect(outcome.isAccepted, outcome.reasons.join(', ')).toBe(true)
    expect(walks.count).toBe(0)
  })
})

describe('a write that changes the schedule counts the held unreadable dates from the document before the command', () => {
  it('one schedule command walks twice: the rows it wrote once, the written document once', () => {
    expect(written([renamed], heldDocument()).isAccepted).toBe(true)
    expect(walks.count).toBe(2)
  })

  it('two schedule commands walk three times: the rows each wrote, then the written document once', () => {
    expect(written([renamed, { type: 'editTask', taskUid: UID, set: { name: 'again' } }], heldDocument()).isAccepted).toBe(true)
    expect(walks.count).toBe(3)
  })

  it('a new unreadable date after a scroll write in the same batch is refused as unusableDate', () => {
    const held = heldDocument()
    const outcome = written([scrolled(held), pastedOut], held)
    expect(outcome.isAccepted).toBe(false)
    expect(outcome.reasons).toContain('unusableDate')
  })

  it('a date the held document already held is not the write\'s, after a scroll write too', () => {
    const held = heldDocument(HELD_UNREADABLE)
    const outcome = written([scrolled(held), renamed], held)
    expect(outcome.isAccepted, outcome.reasons.join(', ')).toBe(true)
  })

  it('a held breach does not let a new one through, after a scroll write too', () => {
    const held = heldDocument(HELD_UNREADABLE)
    const outcome = written([scrolled(held), pastedOut], held)
    expect(outcome.isAccepted).toBe(false)
    expect(outcome.reasons).toContain('unusableDate')
  })

  it('a refused command leaves the held count as it was, so the next command is judged against the same document', () => {
    const held = heldDocument(HELD_UNREADABLE)
    const outcome = written([pastedOut, renamed], held)
    expect(outcome.isAccepted).toBe(false)
    expect(outcome.commandIndexes).toEqual([0])
    expect(new Set(outcome.reasons)).toEqual(new Set(['unusableDate']))
  })
})
