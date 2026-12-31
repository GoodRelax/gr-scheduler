// File: cr-947-the-reopen-checks.test: CR-947 unit tests: the checks the Agent API reopen road makes before it replaces (OP-22, OP-23).

import { describe, expect, it } from 'vitest'

import type { Document } from '../../src/entity/document-model/document/document'
import {
  heldBackNotificationsOf,
  keepViewValues,
  refusalBeforeReplacing,
  refusalOfDecoding,
  reopenRefused,
  type ReopenCheckRoad,
} from '../../src/framework/single-html-shell/document-file-flow'
import { reopenOpenedFileForAgent, type ReopenRoad } from '../../src/framework/single-html-shell/document-open-flow'
import { planDocument, type Loose } from '../contract/cr-947-stage'

const BUSY_NONE = {
  gesture: { currentPointerPressState: { kind: 'notPressed' } },
  fieldEntry: { currentFieldEditState: { kind: 'notEditing' } },
  fileFlow: { currentConfirmationState: { kind: 'notAsked' }, currentFileOperationState: { kind: 'idle' } },
}

const PERMIT_NOTHING = { canDiscardUnsavedEdits: false, expectedStamp: null, appliesMspdiBaseline: null, removesMissingReferences: null }

interface CheckBench {
  readonly road: ReopenCheckRoad
  readonly noted: Document[]
  hold(document: Document): void
}

/** @purity non-pure */
function checkBench(saved: Document, session: Loose = BUSY_NONE): CheckBench {
  let held = saved
  let refused: Document | null = null
  const noted: Document[] = []
  const road = {
    hands: { readSession: () => session, readHeld: () => ({ document: held }) },
    flow: {
      readUnsavedEditsRefusal: () => refused,
      noteUnsavedEditsRefusal: (document: Document) => {
        refused = document
        noted.push(document)
      },
    },
    readSavedDocument: () => saved,
  } as unknown as ReopenCheckRoad
  return { road, noted, hold: (document) => void (held = document) }
}

/** @purity pure */
const renamed = (document: Document, name: string): Document =>
  ({ ...document, scheduleData: { ...document.scheduleData, tasks: (document.scheduleData.tasks ?? []).map((task) => ({ ...task, name })) } }) as Document

/** @purity pure */
const withSettings = (document: Document, set: Loose): Document => ({ ...document, documentSettings: { ...document.documentSettings, ...set } }) as Document

// Spec: OP-22, AV-44
describe('reopenRefused -- the refusal the page hands the Agent API', () => {
  it('carries the reason and the words, and the import check refusals only when given', () => {
    expect(reopenRefused('noOpenedFile', 'none')).toEqual({ isReplaced: false, reason: 'noOpenedFile', what: 'none' })
    expect(reopenRefused('documentInvalid', 'bad', [])).toEqual({ isReplaced: false, reason: 'documentInvalid', what: 'bad', refusals: [] })
  })
})

// Spec: OP-22, FR-382, MR-4, RS-64, RS-91, RS-25, RS-96, RS-109
describe('refusalOfDecoding -- what a decoded file is refused as', () => {
  it.each([
    [{ refusal: 'RS-64' }, 'grsJsonVersionTooNew'],
    [{ refusal: 'RS-91' }, 'grsJsonVersionTooOld'],
    [{ refusal: 'RS-25' }, 'schemaViolation'],
    [{ refusal: 'RS-96' }, 'schemaViolation'],
    [{ refusal: 'RS-96', isNotParsed: true }, 'openedFileUnreadable'],
    [{ refusal: 'RS-67' }, 'openedFileUnreadable'],
    [{ refusal: 'RS-109' }, 'documentInvalid'],
    [{ unlistedFaultCount: 2, structureRefusals: [] }, 'openedFileUnreadable'],
    [{ unlistedFaultCount: 0, structureRefusals: [{ rule: 'IV-2', at: '/Project/Tasks/Task[2]', what: 'no parent' }] }, 'documentInvalid'],
    [{ repaired: {} }, 'openedFileUnreadable'],
  ])('%j is refused as %s', (decoded, reason) => {
    expect(refusalOfDecoding(decoded as never)?.reason).toBe(reason)
  })

  it('a decoded document is no refusal', () => {
    expect(refusalOfDecoding({ document: planDocument('2027-01-08T17:00:00') } as never)).toBeNull()
  })
})

// Spec: OP-22, OP-23, AG-9
describe('refusalBeforeReplacing -- the person busy, and the unsaved edits', () => {
  it.each([
    ['dragInProgress', { ...BUSY_NONE, gesture: { currentPointerPressState: { kind: 'changingDocument' } } }],
    ['inPlaceEditInProgress', { ...BUSY_NONE, fieldEntry: { currentFieldEditState: { kind: 'editingField' } } }],
    ['questionInProgress', { ...BUSY_NONE, fileFlow: { ...BUSY_NONE.fileFlow, currentConfirmationState: { kind: 'questionAsked' } } }],
  ])('a busy page is refused as %s', (reason, session) => {
    const bench = checkBench(planDocument('2027-01-08T17:00:00'), session)
    expect(refusalBeforeReplacing(bench.road, PERMIT_NOTHING)?.reason).toBe(reason)
  })

  it('the saved document, or one that differs in the view values only, is no refusal', () => {
    const saved = planDocument('2027-01-08T17:00:00')
    const bench = checkBench(saved)
    expect(refusalBeforeReplacing(bench.road, PERMIT_NOTHING)).toBeNull()
    bench.hold(withSettings(saved, { dayWidthPx: 31, isTimeOfDayVisible: true }))
    expect(refusalBeforeReplacing(bench.road, PERMIT_NOTHING)).toBeNull()
  })

  it('an edit is refused as unsavedEditsExist and remembered; the stamp of that refusal agrees to discard it, and nothing else does', () => {
    const saved = planDocument('2027-01-08T17:00:00')
    const bench = checkBench(saved)
    const edited = renamed(saved, 'Task 1 b')
    bench.hold(edited)
    expect(refusalBeforeReplacing(bench.road, PERMIT_NOTHING)?.reason).toBe('unsavedEditsExist')
    expect(bench.noted).toEqual([edited])
    const other = { ...edited.documentStamp, documentUpdatedAt: '2001-01-01T00:00:00Z' }
    expect(refusalBeforeReplacing(bench.road, { canDiscardUnsavedEdits: true, expectedStamp: other as never })?.reason).toBe('unsavedEditsExist')
    bench.hold(edited)
    expect(refusalBeforeReplacing(bench.road, { canDiscardUnsavedEdits: true, expectedStamp: edited.documentStamp as never })).toBeNull()
  })

  it('an edit added after the refusal is refused again, though the stamp is the refusal\'s', () => {
    const saved = planDocument('2027-01-08T17:00:00')
    const bench = checkBench(saved)
    const edited = renamed(saved, 'Task 1 b')
    bench.hold(edited)
    refusalBeforeReplacing(bench.road, PERMIT_NOTHING)
    bench.hold(renamed(saved, 'Task 1 c'))
    expect(refusalBeforeReplacing(bench.road, { canDiscardUnsavedEdits: true, expectedStamp: edited.documentStamp as never })?.reason).toBe('unsavedEditsExist')
  })
})

// Spec: OP-23, OP-10
describe('keepViewValues -- the view values written after the replace', () => {
  /** @purity non-pure */
  function written(read: Document, changed: Loose): readonly Loose[] {
    let sent: readonly Loose[] = []
    const hands = { readValues: () => ({}), readHeld: () => ({ document: read }), writeDocument: (commands: readonly Loose[]) => void (sent = commands) }
    keepViewValues(hands as never, changed as never)
    return sent
  }

  it('writes the changed settings and the vertical zoom apart, and nothing the read document already holds', () => {
    const read = withSettings(planDocument('2027-01-11T17:00:00'), { dayWidthPx: 20 })
    expect(written(read, { settings: { dayWidthPx: 31, isTimeOfDayVisible: (read.documentSettings as Loose)['isTimeOfDayVisible'] }, verticalZoom: { ratio: 1.5 } })).toEqual([
      { type: 'editDocumentSettings', set: { dayWidthPx: 31 } },
      { type: 'editVerticalZoom', set: { verticalZoom: { ratio: 1.5 } } },
    ])
  })

  it('writes nothing when nothing was changed', () => {
    expect(written(planDocument('2027-01-11T17:00:00'), { settings: {}, verticalZoom: {} })).toEqual([])
  })

  it('drops a kept place whose task group the read document does not hold (OP-10)', () => {
    const place = { type: 'fixed', leftEdgeDay: '2027-01-04', leftEdgeDayOffsetPercent: 0, topEdgeTaskGroupId: 'ffffffff-0000-4000-8000-00000000000f', topEdgeTaskGroupOffsetPercent: 0 }
    expect(written(planDocument('2027-01-11T17:00:00'), { settings: { scrollPosition: place }, verticalZoom: {} })).toEqual([])
  })
})

// Spec: OP-22
describe('heldBackNotificationsOf -- nothing shown until the replace', () => {
  it('holds every notification and tells them in order on release', () => {
    const told: unknown[] = []
    const outer = { raiseNotification: (reason: unknown, count: unknown) => void told.push([reason, count]) } as unknown as Parameters<typeof heldBackNotificationsOf>[0]
    const waiting = heldBackNotificationsOf(outer)
    waiting.hands.raiseNotification('RS-63' as never, null)
    waiting.hands.raiseNotification('RS-110' as never, 2)
    expect(told).toEqual([])
    waiting.release()
    expect(told).toEqual([['RS-63', null], ['RS-110', 2]])
  })
})

// Spec: AM-38, OP-22
describe('reopenOpenedFileForAgent -- the checks before any read', () => {
  it('a page with no file store is refused as noOpenedFile', async () => {
    const road = { hands: { files: undefined }, flow: {}, readSavedDocument: () => planDocument('2027-01-08T17:00:00') } as unknown as ReopenRoad
    expect((await reopenOpenedFileForAgent(road, PERMIT_NOTHING)).isReplaced).toBe(false)
    expect(await reopenOpenedFileForAgent(road, PERMIT_NOTHING)).toMatchObject({ reason: 'noOpenedFile' })
  })

  it('a page where another open or save runs is refused as importNotApplied', async () => {
    const road = {
      hands: {
        files: { readOpenedFileState: () => Promise.resolve({ kind: 'writable', fileName: 'plan.json' }) },
        readSession: () => ({ ...BUSY_NONE, fileFlow: { ...BUSY_NONE.fileFlow, currentFileOperationState: { kind: 'writingDocumentFile' } } }),
      },
      flow: {},
      readSavedDocument: () => planDocument('2027-01-08T17:00:00'),
    } as unknown as ReopenRoad
    expect(await reopenOpenedFileForAgent(road, PERMIT_NOTHING)).toMatchObject({ isReplaced: false, reason: 'importNotApplied' })
  })
})
