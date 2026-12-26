// CR-807 spec-only cases, use-case level: looking around (T-027 outside-history writes) moves no stamp.

import { describe, expect, it } from 'vitest'

import { documentFromJson } from '../../src/adapter/document-codec/document-codec'
import type { Document } from '../../src/entity/document-model/document/document'
import type { EditHistory } from '../../src/entity/document-model/edit-history/edit-history'
import type {
  ChangeStep,
  DocumentCommand,
  SettingsLimits,
  WriteMoment,
} from '../../src/use-case/apply-document-change/apply-document-change'
import { planDocumentChange } from '../../src/use-case/apply-document-change/document-change-plan'
import startupTemplate from '../../src/framework/single-html-shell/startup-template.json'
import { bare, specTable } from './spec-table'

// Spec: T-108
function kindOf(row: string): DocumentCommand['type'] {
  const found = specTable('T-108').rows.find((one) => one.id === row)
  const name = bare(found?.by['確定名'] ?? '')
  if (name === '') throw new Error(`table T-108 has no ${row}`)
  return name as DocumentCommand['type']
}

const BUILT_VERSION: string = (startupTemplate as { grsJsonVersion: string }).grsJsonVersion

function documentOf(): Document {
  const read = documentFromJson(JSON.stringify(startupTemplate), BUILT_VERSION)
  if (!read.ok) throw new Error(`the startup template is not GRS JSON: ${JSON.stringify(read.faults)}`)
  return read.document
}

const DOCUMENT = documentOf()
const STAMP = DOCUMENT.documentStamp!
const SETTINGS = DOCUMENT.documentSettings!
const FIRST_TASK_GROUP = DOCUMENT.scheduleData.taskGroups?.[0]?.id ?? null
const FIRST_TASK = DOCUMENT.scheduleData.tasks?.[0]

const LIMITS: SettingsLimits = { zoomMin: 0.02, zoomMax: 64, taskGroupLanesWidthWithoutTaskGroupPanel: 982 }
const HISTORY_LIMITS = { maxSteps: 50, maxTotalSizeBytes: 64 * 1024 * 1024 }
const EMPTY_HISTORY: EditHistory<ChangeStep> = { done: [], undone: [] }
const CALM: WriteMoment = { isGestureInFlight: false, isEditingInPlace: false, isQuestionAsked: false, isDeliveringNotices: false }

const WRITER = 'cr-807-tester'
// Why: a writer name other than the person's signs the stamp as an agent (AT-224, ED-2).
const WRITER_EDITOR = { type: 'agent', name: WRITER }
const WRITE_TIME = '2031-01-02T03:04:05Z'

const cmd = (value: Record<string, unknown>): DocumentCommand => value as unknown as DocumentCommand

function planOf(document: Document, commands: readonly DocumentCommand[], expectedStamp = document.documentStamp) {
  return planDocumentChange({
    defaultTaskGroupName: 'cr-807 default task group name',
    newTaskGroupId: '00000000-0000-4000-8000-0000000000f1',
    document,
    expectedStamp,
    commands,
    moment: CALM,
    history: EMPTY_HISTORY,
    historyLimits: HISTORY_LIMITS,
    settingsLimits: LIMITS,
    editedBy: WRITER,
    updatedAt: WRITE_TIME,
  })
}

// Spec: CM-111, UN-8
const SCROLL = cmd({
  type: kindOf('CM-111'),
  set: {
    scrollPosition: {
      type: 'fixed',
      leftEdgeDay: '2026-03-09',
      leftEdgeDayOffsetPercent: 25,
      topEdgeTaskGroupId: FIRST_TASK_GROUP,
      topEdgeTaskGroupOffsetPercent: 50,
    },
  },
})
// Spec: CM-111, UN-8
const ZOOM = cmd({ type: kindOf('CM-111'), set: { dayWidthPx: (SETTINGS.dayWidthPx ?? 0) * 1.5 } })
// Spec: CM-120, UN-8
// Why: the screen writes the vertical zoom with CM-120, not CM-111 (CR-919).
const VERTICAL_ZOOM = cmd({ type: kindOf('CM-120'), set: { verticalZoom: { ratio: (SETTINGS.verticalZoom?.ratio ?? 1) * 1.5 } } })
// Spec: CM-111, UN-7
const TOGGLE = cmd({
  type: kindOf('CM-111'),
  set: { scheduleCanvasElements: { isBaselineOutlineVisible: SETTINGS.scheduleCanvasElements?.isBaselineOutlineVisible !== true } },
})
// Spec: CM-111, UN-16
const PANEL_WIDTH = cmd({ type: kindOf('CM-111'), set: { taskGroupPanelWidthPx: (SETTINGS.taskGroupPanelWidthPx ?? 0) + 20 } })
// Spec: CM-111, UN-13
const FONT_STEP = cmd({ type: kindOf('CM-111'), set: { fontSizePreset: SETTINGS.fontSizePreset === 'large' ? 'small' : 'large' } })
// Spec: CM-105, UN-3
const RENAME = cmd({ type: kindOf('CM-105'), taskUid: FIRST_TASK?.uid, set: { name: 'cr-807 renamed task' } })

describe('premises', () => {
  it('the writer and time differ from what the stamp holds; the template has a task', () => {
    expect(STAMP.lastEditedBy).not.toEqual(WRITER_EDITOR)
    expect(STAMP.scheduleDataUpdatedAt).not.toBe(WRITE_TIME)
    expect(STAMP.documentUpdatedAt).not.toBe(WRITE_TIME)
    expect(FIRST_TASK).toBeDefined()
  })
})

describe('FR-063 star: a write made only of T-027 outside-history rows moves no stamp field', () => {
  it.each([
    ['UN-8 setScrollPosition', SCROLL, (d: Document) => d.documentSettings?.scrollPosition],
    ['UN-8 setZoom', ZOOM, (d: Document) => d.documentSettings?.dayWidthPx],
    ['UN-8 the vertical zoom (CM-120)', VERTICAL_ZOOM, (d: Document) => d.documentSettings?.verticalZoom?.ratio],
    ['UN-7 setVisibilitySetting', TOGGLE, (d: Document) => d.documentSettings?.scheduleCanvasElements?.isBaselineOutlineVisible],
    ['UN-16 setTaskGroupPanelWidthPx', PANEL_WIDTH, (d: Document) => d.documentSettings?.taskGroupPanelWidthPx],
  ])('%s alone changes the value and keeps all four stamp fields', (_name, command, read) => {
    const planned = planOf(DOCUMENT, [command])
    expect(planned.ok).toBe(true)
    if (!planned.ok) return
    expect(read(planned.document), 'premise: the value moved').not.toEqual(read(DOCUMENT))
    expect(planned.document.documentStamp).toEqual(STAMP)
    expect(planned.isScheduleDataUpdated).toBe(false)
  })

  it('a batch of several outside-history writes keeps the stamp too', () => {
    const planned = planOf(DOCUMENT, [SCROLL, ZOOM, VERTICAL_ZOOM, TOGGLE, PANEL_WIDTH])
    expect(planned.ok).toBe(true)
    if (!planned.ok) return
    expect(planned.document.documentStamp).toEqual(STAMP)
  })
})

describe('AG-2 / WS-1: looking around does not make the next schedule write stale', () => {
  it('a schedule write holding the ORIGINAL stamp passes after a scroll-only write', () => {
    const looked = planOf(DOCUMENT, [SCROLL])
    if (!looked.ok) throw new Error(`premise: scroll accepted; ${JSON.stringify(looked.refusal)}`)
    const edited = planOf(looked.document, [RENAME], STAMP)
    expect(edited.ok ? null : edited.refusal).toBeNull()
    if (!edited.ok) return
    expect(edited.document.documentStamp!.scheduleDataUpdatedAt).toBe(WRITE_TIME)
    expect(edited.document.documentStamp!.lastEditedBy).toEqual(WRITER_EDITOR)
  })
})

describe('WS-5: one undoable write in the batch moves the stamp as before', () => {
  // Spec: IMPS-1064
  it('[setScrollPosition, setTaskName] advances documentUpdatedAt and lastEditedBy', () => {
    const planned = planOf(DOCUMENT, [SCROLL, RENAME])
    expect(planned.ok).toBe(true)
    if (!planned.ok) return
    expect(planned.document.documentStamp!.documentUpdatedAt).toBe(WRITE_TIME)
    expect(planned.document.documentStamp!.lastEditedBy).toEqual(WRITER_EDITOR)
    expect(planned.document.documentStamp!.scheduleDataUpdatedAt).toBe(WRITE_TIME)
  })

  it('[setScrollPosition, setFontSizeStep] (view group, UN-13) advances the settings time and writer', () => {
    const planned = planOf(DOCUMENT, [SCROLL, FONT_STEP])
    expect(planned.ok).toBe(true)
    if (!planned.ok) return
    expect(planned.document.documentStamp!.documentUpdatedAt).toBe(WRITE_TIME)
    expect(planned.document.documentStamp!.lastEditedBy).toEqual(WRITER_EDITOR)
  })
})

describe('control (UN-13): an undoable view-group write still moves the stamp and still fights a stale one', () => {
  // Spec: IMPS-1063
  it('setFontSizeStep alone advances documentUpdatedAt and lastEditedBy, not the schedule time', () => {
    const planned = planOf(DOCUMENT, [FONT_STEP])
    expect(planned.ok).toBe(true)
    if (!planned.ok) return
    expect(planned.document.documentSettings?.fontSizePreset).not.toBe(SETTINGS.fontSizePreset)
    expect(planned.document.documentStamp!.documentUpdatedAt).toBe(WRITE_TIME)
    expect(planned.document.documentStamp!.lastEditedBy).toEqual(WRITER_EDITOR)
    expect(planned.document.documentStamp!.scheduleDataUpdatedAt).toBe(STAMP.scheduleDataUpdatedAt)
  })

  it('a stale expectedStamp is refused with WS-1 staleStamp', () => {
    const stale = { ...STAMP, documentUpdatedAt: '1999-01-01T00:00:00Z' }
    expect(planOf(DOCUMENT, [FONT_STEP], stale)).toEqual({ ok: false, refusal: { step: 'WS-1', reason: 'staleStamp' } })
  })

  it('a stale expectedStamp is refused even for a scroll-only write (WS-1 comes first)', () => {
    const stale = { ...STAMP, lastEditedBy: { type: 'agent', name: 'someone-else' } } as const
    expect(planOf(DOCUMENT, [SCROLL], stale)).toEqual({ ok: false, refusal: { step: 'WS-1', reason: 'staleStamp' } })
  })
})

describe('WS-4: a write outside the history pushes no step', () => {
  it('scroll-only leaves history.done as it was', () => {
    const planned = planOf(DOCUMENT, [SCROLL])
    expect(planned.ok).toBe(true)
    if (!planned.ok) return
    expect(planned.history.done).toHaveLength(EMPTY_HISTORY.done.length)
  })

  it('control: an undoable write pushes one step', () => {
    const planned = planOf(DOCUMENT, [FONT_STEP])
    expect(planned.ok).toBe(true)
    if (!planned.ok) return
    expect(planned.history.done).toHaveLength(1)
  })
})
