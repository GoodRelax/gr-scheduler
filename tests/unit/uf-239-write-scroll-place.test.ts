// File: uf-239-write-scroll-place.test: UF-239 writeScrollPlace: the scroll place is written as one write through the gate, never adds an undo step, never moves the stamp, and carries an unstored zoom only as a CM-120 half (OP-10, CM-111, CM-120, ZE-12, UN-8).

import { describe, expect, it } from 'vitest'

// Trap: frame-loop.ts is evaluated before document-write-gate.ts; the other order leaves cycle constants undefined.
import '../../src/framework/single-html-shell/frame-loop'
import type { FrameValues } from '../../src/framework/single-html-shell/frame-loop'
import { writeScrollPlace } from '../../src/framework/single-html-shell/document-write-gate'
import type { Document } from '../../src/entity/document-model/document/document'
import type { EditHistory } from '../../src/entity/document-model/edit-history/edit-history'
import type { ScrollPlace } from '../../src/framework/single-html-shell/view-place'
import type { ChangeStep, DocumentCommand, SettingsLimits } from '../../src/use-case/apply-document-change/apply-document-change'
import { planDocumentChange } from '../../src/use-case/apply-document-change/document-change-plan'
import { taskGroupDocument } from './cr-541-stage'

const G1 = '00000000-0000-4000-8000-000000000001'
const LIMITS: SettingsLimits = { zoomMin: 0.02, zoomMax: 64, taskGroupLanesWidthWithoutTaskGroupPanel: 982 }
const PLACE: ScrollPlace = { type: 'fixed', leftEdgeDay: '2026-04-02', leftEdgeDayOffsetPercent: 25, topEdgeTaskGroupId: G1, topEdgeTaskGroupOffsetPercent: 40 }

interface Written {
  readonly commands: readonly DocumentCommand[]
  readonly frame: FrameValues
}

/** @purity non-pure */
function writtenAt(unstoredZoom: unknown, place: ScrollPlace = PLACE): { readonly calls: Written[]; readonly frame: FrameValues } {
  const calls: Written[] = []
  const frame = { unstoredZoom } as unknown as FrameValues
  writeScrollPlace({ writeDocument: (commands, given) => { calls.push({ commands, frame: given }); return null } }, place, frame)
  return { calls, frame }
}

const MOMENT = { isGestureInFlight: false, isEditingInPlace: false, isQuestionAsked: false, isDeliveringNotices: false }
const SHOWN_DEPTH = 2

/** @purity non-pure */
function planned(commands: readonly DocumentCommand[], history: EditHistory<ChangeStep>) {
  const document = taskGroupDocument([{ id: G1, parentId: null }], { verticalZoom: { ratio: 1, automaticallyShownDepth: SHOWN_DEPTH } }) as unknown as Document
  const plan = planDocumentChange({
    defaultTaskGroupName: 'x',
    newTaskGroupId: '00000000-0000-4000-8000-0000000000f1',
    document,
    expectedStamp: document.documentStamp,
    commands,
    moment: MOMENT,
    history,
    historyLimits: { maxSteps: 50, maxTotalSizeBytes: 64 * 1024 * 1024 },
    settingsLimits: LIMITS,
    editedBy: 'uf-239 test',
    updatedAt: '2026-12-26T01:00:00Z',
  })
  return { document, plan }
}

const ONE_STEP_HELD: EditHistory<ChangeStep> = {
  done: [{ step: { document: { scheduleData: {} } as unknown as Document, commands: ['editTask'], editedBy: 'user' }, sizeBytes: 10 }],
  undone: [],
}

// Spec: OP-10, CM-111
describe('writeScrollPlace at the stored zoom: one write that holds only the place', () => {
  it('hands the gate one write with exactly one command, the place, and no zoom value', () => {
    const { calls } = writtenAt(null)

    expect(calls).toHaveLength(1)
    expect(calls[0]?.commands).toEqual([{ type: 'editDocumentSettings', set: { scrollPosition: PLACE } }])
    expect(JSON.stringify(calls[0]?.commands)).not.toContain('dayWidthPx')
    expect(JSON.stringify(calls[0]?.commands)).not.toContain('verticalZoom')
  })

  it('hands the gate the frame it was given, the very same value', () => {
    const { calls, frame } = writtenAt(null)

    expect(calls[0]?.frame).toBe(frame)
  })

  it('writes the place as it was given, offsets and top edge task group included', () => {
    const { calls } = writtenAt(null)
    const command = calls[0]?.commands[0] as Extract<DocumentCommand, { type: 'editDocumentSettings' }>

    expect(command.set?.scrollPosition).toBe(PLACE)
  })
})

// Spec: HF-15, HF-17, CM-111, CM-120, ZE-12
describe('writeScrollPlace at an unstored zoom: the day width rides with the place and the vertical half rides in CM-120', () => {
  const ZOOM = { dayWidthPx: 30, verticalZoom: { ratio: 1.5 } }

  it('hands the gate one write of two commands in that order: the place with the day width, then the vertical zoom', () => {
    const { calls } = writtenAt(ZOOM)

    expect(calls).toHaveLength(1)
    expect(calls[0]?.commands).toEqual([
      { type: 'editDocumentSettings', set: { dayWidthPx: 30, scrollPosition: PLACE } },
      { type: 'editVerticalZoom', set: { verticalZoom: { ratio: 1.5 } } },
    ])
  })

  it('never writes the vertical zoom inside the settings command, which CM-111 keeps off the vertical zoom', () => {
    const { calls } = writtenAt(ZOOM)
    const settings = calls[0]?.commands[0] as Extract<DocumentCommand, { type: 'editDocumentSettings' }>

    expect(Object.keys(settings.set ?? {}).sort()).toEqual(['dayWidthPx', 'scrollPosition'])
  })

  it('hands the gate the frame it was given, the very same value', () => {
    const { calls, frame } = writtenAt(ZOOM)

    expect(calls[0]?.frame).toBe(frame)
  })
})

// Spec: UN-8, ZE-12
describe('what writeScrollPlace sends, planned by the gate, adds no undo step and moves no stamp', () => {
  it.each([
    ['at the stored zoom', null],
    ['at an unstored zoom', { dayWidthPx: 30, verticalZoom: { ratio: 1.5 } }],
  ])('%s: the history the write found is the history it leaves, step for step', (_name, zoom) => {
    const { calls } = writtenAt(zoom)
    const { document, plan } = planned(calls[0]?.commands ?? [], ONE_STEP_HELD)

    expect(plan.ok).toBe(true)
    if (!plan.ok) return
    expect(plan.history).toBe(ONE_STEP_HELD)
    expect(plan.history.done).toHaveLength(1)
    expect(plan.document.documentStamp).toBe(document.documentStamp)
  })

  it('the place lands in the document, and the stored depth stays when the zoom rides along', () => {
    const { calls } = writtenAt({ dayWidthPx: 30, verticalZoom: { ratio: 1.5 } })
    const { plan } = planned(calls[0]?.commands ?? [], ONE_STEP_HELD)

    expect(plan.ok).toBe(true)
    if (!plan.ok) return
    expect(plan.document.documentSettings?.scrollPosition).toEqual(PLACE)
    expect(plan.document.documentSettings?.dayWidthPx).toBe(30)
    expect(plan.document.documentSettings?.verticalZoom).toEqual({ ratio: 1.5, automaticallyShownDepth: SHOWN_DEPTH })
  })
})
