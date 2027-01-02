// File: use-case.test: Unit tests for the UseCase units of wave W3.

import { describe, expect, it } from 'vitest'

import type { Document } from '../../src/entity/document-model/document/document'
import type { EditHistory } from '../../src/entity/document-model/edit-history/edit-history'
import {
  applyDocumentChange,
  replaceDocument,
  type ChangeAudience,
  type ChangeStep,
  type DocumentCommand,
  type DocumentHolder,
  type HeldDocument,
  type SettingsLimits,
  type WriteReadiness,
} from '../../src/use-case/apply-document-change/apply-document-change'
import { planDocumentChange } from '../../src/use-case/apply-document-change/document-change-plan'
import { editDocumentSettings, editProject } from '../../src/use-case/edit-document/edit-document'
// Why: RD-1 puts UndoEdit in WS-3's position, so one press of undo is
// undoEdit over the held pair. The pair-of-writes case below needs it.
import { undoEdit } from '../../src/use-case/undo-edit/undo-edit'
import { SETTINGS_CONSTANTS, SETTINGS_DEFAULTS } from '../../src/entity/document-model/document-settings/document-settings'
import { DEFAULT_DISPLAY_RATIO } from '../fixtures/display-scale'
import { specTable } from '../contract/spec-table'
import {
  installAgentApi,
  type AgentApi,
  type WriteOutcome as AgentWriteOutcome,
} from '../../src/adapter/agent-api-endpoint/agent-api-endpoint'
import { drawnSettingsOf, drawnTaskGroupPanelWidthOf, rulerFontSizePxOf, rulerHeightPxOf } from '../../src/entity/layout-engine/screen-regions/screen-regions'
import { unwatchChanges } from '../../src/use-case/notify-change-watchers/notify-change-watchers'
import { taskGroupDocument, shell, TEMPLATE } from './cr-541-stage'

// Spec: S-3, T-201
const RULER_FONT_FACTOR = ((): number => {
  const cell = specTable('T-201').rows.find((one) => one.id === 'S-3')?.by['既定値'] ?? ''
  const found = /`fontSizeStepSizesPx\[fontSizeStep\]`\s*×\s*(\d+(?:\.\d+)?)/.exec(cell)
  if (found === null) throw new Error(`S-3 states no factor on the text size: ${cell}`)
  return Number(found[1])
})()

const DEFAULT_TASK_GROUP_NAME_FIXTURE = 'fixture default task group name'

// Why: read from SETTINGS_DEFAULTS, not a hand-typed list -- a hand-typed
// list once missed a new key (CR-200) and could not catch the break it caused.
const DEFAULT_SETTINGS: Record<string, unknown> = (() => {
  const out: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(SETTINGS_DEFAULTS)) {
    const dot = key.indexOf('.')
    if (dot < 0) {
      out[key] = value
      continue
    }
    const head = key.slice(0, dot)
    const nest = { ...((out[head] as Record<string, unknown>) ?? {}) }
    nest[key.slice(dot + 1)] = value
    out[head] = nest
  }
  return out
})()

// Why: a whole Document is far more than these cases read, so they carry
// only the keys the aggregates touch.
const documentOf = (part: Record<string, unknown> = {}): Document =>
  ({
    grsJsonVersion: '2026-11-29T06:07:34Z',
    scheduleData: {
      project: { title: 'A' },
      // Why: not an empty array -- table T-050 requires at least one
      // TaskGroup, and an empty fixture is not a document the spec admits.
      taskGroups: [{ id: 'g0', name: 'task group 1', siblingIndex: 0 }],
      ...((part.scheduleData as Record<string, unknown>) ?? {}),
    },
    documentSettings: {
      ...DEFAULT_SETTINGS,
      ...((part.documentSettings as Record<string, unknown>) ?? {}),
    },
    documentStamp: {
      scheduleDataUpdatedAt: '2026-08-17T00:00:00Z',
      lastEditedBy: { type: 'user' },
      documentUpdatedAt: '2026-08-17T00:00:00Z',
    },
  }) as unknown as Document

// Why: taskGroupLanesWidthWithoutTaskGroupPanel is what the caller reads off the frame's
// ScreenRegions (CS-1) and hands over; the arithmetic is layoutEngine's.
const COLLAPSED_G1 = [
  { id: 'g1', showMode: 'automatic' },
  { id: 'g1a', parentTaskGroupId: 'g1', showMode: 'hiddenUntilZoomIn' },
]

const LIMITS: SettingsLimits = { zoomMin: 0.02, zoomMax: 64, taskGroupLanesWidthWithoutTaskGroupPanel: 982 }
const CALM: WriteReadiness = { isGestureInFlight: false, isEditingInPlace: false, isQuestionAsked: false, isDeliveringNotices: false }
const HISTORY_LIMITS = { maxSteps: 50, maxTotalSizeBytes: 64 * 1024 * 1024 }
const EMPTY_HISTORY: EditHistory<ChangeStep> = { done: [], undone: [] }

const planOf = (
  document: Document,
  commands: readonly DocumentCommand[],
  part: Record<string, unknown> = {},
) =>
  planDocumentChange({
    defaultTaskGroupName: DEFAULT_TASK_GROUP_NAME_FIXTURE,
    newTaskGroupId: '00000000-0000-4000-8000-0000000000f1',
    document,
    expectedStamp: document.documentStamp,
    commands,
    moment: CALM,
    history: EMPTY_HISTORY,
    historyLimits: HISTORY_LIMITS,
    settingsLimits: LIMITS,
    editedBy: 'user',
    updatedAt: '2026-08-17T01:00:00Z',
    ...part,
  })

describe('ApplyDocumentChange -- how big one undo step is (FR-031)', () => {
  // Why: FR-031 measures a step's size in UTF-8 bytes, not characters, and
  // S-95 is in megabytes, so counting characters would run the bound loose.
  it('measures the stored form in bytes, not characters', () => {
    // Why: the step measures the document BEFORE the edit, so the two
    // documents differ in their starting title -- both five characters.
    const ascii = 'abcde'
    const japanese = '日程表の名'
    expect([...ascii]).toHaveLength([...japanese].length)

    const sizeOf = (title: string): number => {
      const document = documentOf({
        scheduleData: { project: { title }, taskGroups: [] },
      })
      const plan = planOf(document, [{ type: 'editProject', set: { title: 'zz' } }])
      expect(plan.ok).toBe(true)
      if (!plan.ok) throw new Error('the plan was refused')
      expect(plan.history.done).toHaveLength(1)
      return plan.history.done[0]!.sizeBytes
    }

    // Why: each of the five characters is three bytes where a letter is one.
    expect(sizeOf(japanese) - sizeOf(ascii)).toBe([...japanese].length * 2)
  })
})

describe('EditDocument (PI-9) -- the Project aggregate', () => {
  // Spec: IMPS-312
  it('FR-035 refuses an empty document name but accepts null', () => {
    const document = documentOf()
    const empty = editProject(document, { type: 'editProject', set: { title: '' } })
    expect(empty.ok).toBe(false)
    if (!empty.ok) expect(empty.refusals[0]!.rule).toBe('FR-035')
    // Why: null is a legitimate state -- FR-035 gives it the tab heading Untitled.
    const cleared = editProject(document, { type: 'editProject', clear: ['/title'] })
    expect(cleared.ok).toBe(true)
  })

  // Spec: IMPS-1017, IMPS-1018, IMPS-1097
  it('T-224 writes the eight editable columns and cannot reach the document name', () => {
    const result = editProject(documentOf(), {
      type: 'editProject',
      set: { author: 'yamada', company: 'acme', revision: 7, startDate: '2026-01-01T00:00:00' },
    })
    expect(result.ok).toBe(true)
    if (!result.ok) return
    const project = result.document.scheduleData.project!
    expect([project.author, project.company, project.revision]).toEqual(['yamada', 'acme', 7])
    // Why: PF-9 and title are absent from the field type, so setProjectProfile
    // leaves the document name where FR-035 put it.
    expect(project.title).toBe('A')
  })

  it('PF-8 refuses a startDate that is not a date', () => {
    const result = editProject(documentOf(), {
      type: 'editProject',
      set: { startDate: 'soon' },
    })
    expect(result.ok).toBe(false)
  })

  it('FR-046 makes erasing the status line a null, with no separate flag', () => {
    const set = editProject(documentOf(), { type: 'editProject', set: { statusDate: '2026-06-01T00:00:00' } })
    expect(set.ok && set.document.scheduleData.project?.statusDate).toBe('2026-06-01T00:00:00')
    const cleared = editProject(documentOf(), { type: 'editProject', clear: ['/statusDate'] })
    expect(cleared.ok && cleared.document.scheduleData.project?.statusDate).toBeUndefined()
  })

  it('S-73 holds the theme hue to 0..359', () => {
    expect(editDocumentSettings(documentOf(), { type: 'editDocumentSettings', set: { themeHue: 360 as never } }, LIMITS).ok).toBe(false)
    expect(editDocumentSettings(documentOf(), { type: 'editDocumentSettings', set: { themeHue: 'red' } }, LIMITS).ok).toBe(true)
  })
})

describe('EditDocument (PI-9) -- the presentation aggregate', () => {
  const settingsOf = (document: Document) => document.documentSettings!

  it('FR-016 clamps the zoom into what S-75 and S-76 allow rather than refusing', () => {
    const result = editDocumentSettings(documentOf(), { type: 'editDocumentSettings', set: { dayWidthPx: 1000 * 3.75 } }, LIMITS)
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(settingsOf(result.document).dayWidthPx).toBe(1440)
    const vertical = editDocumentSettings(result.document, { type: 'editVerticalZoom', set: { verticalZoom: { ratio: 0.0001 } } }, LIMITS)
    expect(vertical.ok).toBe(true)
    if (!vertical.ok) return
    expect(settingsOf(vertical.document).dayWidthPx).toBe(1440)
    expect(settingsOf(vertical.document).verticalZoom?.ratio).toBe(1)
    const tall = editDocumentSettings(result.document, { type: 'editVerticalZoom', set: { verticalZoom: { ratio: 1000 } } }, LIMITS)
    expect(tall.ok && settingsOf(tall.document).verticalZoom?.ratio).toBe(240)
  })

  // Spec: IMPS-1781
  it('FR-052 refuses a task group panel width that leaves the Task Group Lanes at or below zero', () => {
    const ok = editDocumentSettings(
      documentOf(),
      { type: 'editDocumentSettings', set: { taskGroupPanelWidthPx: 170 } },
      LIMITS,
    )
    expect(ok.ok).toBe(true)
    // Why: setTaskGroupPanelWidthPx writes the task group panel width alone; 982 drawn px wide leaves the Task Group Lanes at zero.
    const tooWide = editDocumentSettings(
      documentOf(),
      { type: 'editDocumentSettings', set: { taskGroupPanelWidthPx: 982 / DEFAULT_DISPLAY_RATIO } },
      LIMITS,
    )
    expect(tooWide.ok).toBe(false)
    if (!tooWide.ok) expect(tooWide.refusals[0]!.rule).toBe('FR-052')
  })

  // Spec: IMPS-1253, IMPS-1780, IMPS-1781
  // Why: DFC-1058 -- a narrow stored width is drawn at the larger of the two floors (S-79 and the head run), so CM-111 judges that drawn width.
  it('FR-052 judges a narrow width at the floor it is drawn at: one above, exactly, and one below', () => {
    const base = documentOf()
    const count = (base.scheduleData.taskGroups ?? []).length
    const narrow = 1
    const floor = drawnTaskGroupPanelWidthOf({ ...base.documentSettings, taskGroupPanelWidthPx: narrow }, count)
    expect(floor, 'premise: the floor is above the stored width').toBeGreaterThan(narrow * DEFAULT_DISPLAY_RATIO)
    const tried = (lanesAtFloor: number) =>
      editDocumentSettings(
        documentOf(),
        { type: 'editDocumentSettings', set: { taskGroupPanelWidthPx: narrow } },
        { ...LIMITS, taskGroupLanesWidthWithoutTaskGroupPanel: floor + lanesAtFloor },
      )
    expect(tried(1).ok, 'a Task Group Lanes band of 1 px is taken').toBe(true)
    const exactlyZero = tried(0)
    expect(exactlyZero.ok, 'a band of exactly 0 is refused').toBe(false)
    if (!exactlyZero.ok) expect(exactlyZero.refusals[0]!.rule).toBe('FR-052')
    expect(tried(-1).ok, 'a band below 0 is refused').toBe(false)
  })

  // Spec: IMPS-1253, IMPS-1780
  it('FR-052 judges a width at the head run floor, not only at the S-79 floor', () => {
    const groups = Array.from({ length: 30 }, (_, index) => ({ id: `h${index}`, showMode: 'automatic' }))
    const many = documentOf({ scheduleData: { taskGroups: groups } })
    const count = (many.scheduleData.taskGroups ?? []).length
    const headRun = drawnTaskGroupPanelWidthOf({ ...many.documentSettings, taskGroupPanelWidthPx: 1 }, count)
    const floorOnly = drawnSettingsOf({ ...many.documentSettings, taskGroupPanelWidthPx: 1 }).taskGroupPanelWidthPx ?? 0
    expect(headRun, 'premise: the head run needs more than the S-79 floor').toBeGreaterThan(floorOnly)
    const tried = (sum: number) =>
      editDocumentSettings(many, { type: 'editDocumentSettings', set: { taskGroupPanelWidthPx: 1 } }, { ...LIMITS, taskGroupLanesWidthWithoutTaskGroupPanel: sum })
    expect(tried(headRun + 1).ok).toBe(true)
    expect(tried(headRun).ok).toBe(false)
    expect(tried(floorOnly + 1).ok, 'a sum that clears the S-79 floor but not the head run is refused').toBe(false)
  })

  // Spec: IMPS-1783
  it('FR-052 refuses a task group panel of zero, which SC-3 forbids', () => {
    // Why: width 0 breaks SC-3's "showing at every zoom" (MUST NOT), so it
    // is refused even though the Task Group Lanes would be at its widest.
    const flat = editDocumentSettings(
      documentOf(),
      { type: 'editDocumentSettings', set: { taskGroupPanelWidthPx: 0 } },
      LIMITS,
    )
    expect(flat.ok).toBe(false)
    if (!flat.ok) expect(flat.refusals[0]!.rule).toBe('FR-052')
  })

  // Spec: IMPS-794, FR-307
  it('FR-098 refuses a pin at the cap and leaves the ones already placed alone', () => {
    // Why: S-127 is a constant (CR-572); the document holds as many pins as it allows.
    const held = Array.from({ length: SETTINGS_CONSTANTS.pinnedTaskGroupMax }, (_, at) => `g${at}`)
    const full = documentOf({ documentSettings: { pinnedTaskGroupIds: held } })
    const result = editDocumentSettings(full, { type: 'pinTaskGroup', taskGroupId: 'f' }, LIMITS)
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.refusals[0]!.rule).toBe('FR-098')
    // Why: the oldest pin is NOT pushed out to make room (MUST NOT).
    expect(settingsOf(full).pinnedTaskGroupIds).toEqual(held)
  })

  it('FR-039 drags the ruler type and band along with the font scale', () => {
    // Why: FR-039 (S-2, S-3) has the font scale carry ruler type and band
    // height with it; only the two 3s are literal, every size is read.
    // Why: CR-418 section 7.2 -- S-3 is fontSizeStepSizesPx[fontSizeStep] x the T-201 factor, so L writes 10 x 1.5.
    // Why: S-121..S-123 and S-136 are constants (CR-572); a document can no longer move them.
    const sizeL = SETTINGS_CONSTANTS.fontSizeStepSizesPx.L * RULER_FONT_FACTOR
    const pad = SETTINGS_CONSTANTS.rulerLabelPadPx
    const result = editDocumentSettings(documentOf(), { type: 'editDocumentSettings', set: { fontSizePreset: 'large' } }, LIMITS)
    expect(result.ok).toBe(true)
    if (!result.ok) return
    const drawn = drawnSettingsOf(settingsOf(result.document))
    expect(rulerFontSizePxOf(drawn)).toBe(sizeL * DEFAULT_DISPLAY_RATIO)
    expect(rulerHeightPxOf(drawn)).toBe((sizeL * 3 + pad * 3) * DEFAULT_DISPLAY_RATIO)
  })
})

describe('ApplyDocumentChange (PI-8) -- the seven steps of table T-067', () => {
  it('WS-1 turns away a writer that read a stamp that is not this one', () => {
    // Why: AG-2 requires a mismatch to refuse the write and return the current document.
    const document = documentOf()
    const plan = planOf(document, [{ type: 'editProject', clear: ['/statusDate'] }], {
      expectedStamp: { ...document.documentStamp!, scheduleDataUpdatedAt: '2026-08-17T00:00:02Z' },
    })
    expect(plan.ok).toBe(false)
    if (!plan.ok) expect(plan.refusal).toEqual({ step: 'WS-1', reason: 'staleStamp' })
  })

  it('WS-1 refuses on any ONE of the three differing, EARLIER stamps included', () => {
    // Why: AG-2 checks all three stamp fields for equality, and FR-063 (MUST
    // NOT) forbids reading them as an order, so an earlier stamp is a mismatch too.
    const document = documentOf()
    for (const differing of [
      { scheduleDataUpdatedAt: '2020-01-01T00:00:00Z' },
      { lastEditedBy: { type: 'agent', name: 'someone else' } },
      { documentUpdatedAt: '2020-01-01T00:00:00Z' },
      { documentUpdatedAt: '2030-01-01T00:00:00Z' },
    ] as const) {
      const plan = planOf(document, [{ type: 'editProject', clear: ['/statusDate'] }], {
        expectedStamp: { ...document.documentStamp!, ...differing },
      })
      expect(plan.ok, JSON.stringify(differing)).toBe(false)
    }
  })

  it('WS-2 refuses mid-gesture, mid-edit and while notifications are going out', () => {
    const document = documentOf()
    for (const [key, reason] of [
      ['isGestureInFlight', 'dragInProgress'],
      ['isEditingInPlace', 'inPlaceEditInProgress'],
      ['isDeliveringNotices', 'noticeDeliveryInProgress'],
    ] as const) {
      const plan = planOf(document, [{ type: 'editProject', clear: ['/statusDate'] }], {
        moment: { ...CALM, [key]: true },
      })
      expect(plan.ok).toBe(false)
      if (!plan.ok) expect(plan.refusal).toEqual({ step: 'WS-2', reason })
    }
  })

  it('WS-3 throws the whole bundle away when one command is refused', () => {
    const document = documentOf()
    const plan = planOf(document, [
      { type: 'editProject', set: { title: 'B' } },
      { type: 'editDocumentSettings', set: { themeHue: 999 as never } },
    ])
    expect(plan.ok).toBe(false)
    // Why: AG-3 has nothing replaced, so the accepted first command is gone too.
    expect(document.scheduleData.project?.title).toBe('A')
  })

  it('WS-4 records a step for an undoable command and none for UN-7 or UN-16', () => {
    const document = documentOf()
    const undoable = planOf(document, [{ type: 'editProject', set: { title: 'B' } }])
    expect(undoable.ok && undoable.history.done).toHaveLength(1)

    for (const command of [
      { type: 'editDocumentSettings', set: { scheduleCanvasElements: { isDependencyLineVisible: false } } },
      { type: 'editDocumentSettings', set: { taskGroupPanelWidthPx: 210 } },
      { type: 'editDocumentSettings', set: { dayWidthPx: 2 * 3.75 } },
      { type: 'editVerticalZoom', set: { verticalZoom: { ratio: 2 } } },
    ] as const) {
      const plan = planOf(document, [command as DocumentCommand])
      expect(plan.ok && plan.history.done).toHaveLength(0)
    }
  })

  it('WS-5 moves the schedule instant for the schedule group and not for the presentation group', () => {
    const document = documentOf()
    const schedule = planOf(document, [{ type: 'editProject', set: { title: 'B' } }])
    expect(schedule.ok && schedule.isScheduleDataUpdated).toBe(true)
    expect(schedule.ok && schedule.document.documentStamp?.scheduleDataUpdatedAt).toBe(
      '2026-08-17T01:00:00Z',
    )

    const presentation = planOf(document, [{ type: 'editDocumentSettings', set: { taskPlacementDirection: 'topToBottom' } }])
    expect(presentation.ok && presentation.isScheduleDataUpdated).toBe(false)
    // Why: FR-063 (MUST NOT) forbids a presentation-only update from moving
    // the schedule-data group's instant.
    expect(presentation.ok && presentation.document.documentStamp?.scheduleDataUpdatedAt).toBe(
      document.documentStamp?.scheduleDataUpdatedAt,
    )
    // Why: FR-063 (MUST) replaces who wrote last and whichever group's
    // instant moved, either way.
    expect(presentation.ok && presentation.document.documentStamp?.documentUpdatedAt).toBe(
      '2026-08-17T01:00:00Z',
    )
  })

  // Why: FR-031 splits one fit press into two ordered writes -- place
  // zoom/scroll (fitScheduleToScreen, no step), then expand all (CM-72, one step).

  it('CM-111 over a document with a collapsed task group places zoom and scroll only, pushing no step (UN-8) and leaving the schedule instant (FR-063)', () => {
    // Why: fitScheduleToScreen places the whole-view zoom and scroll only -- the collapse
    // half of the press is CM-72's, so a collapsed task group stays collapsed here.
    const document = documentOf({
      scheduleData: { taskGroups: COLLAPSED_G1 },
    })
    const plan = planOf(document, [
      {
        type: 'editDocumentSettings',
        set: {
          dayWidthPx: 2 * 3.75,
          scrollPosition: {
            type: 'fixed',
            leftEdgeDay: '2026-03-01',
            leftEdgeDayOffsetPercent: 0,
            topEdgeTaskGroupId: 'g1',
            topEdgeTaskGroupOffsetPercent: 0,
          },
        },
      },
      // Spec: CM-120
      { type: 'editVerticalZoom', set: { verticalZoom: { ratio: 2 } } },
    ])
    expect(plan.ok).toBe(true)
    if (!plan.ok) return

    expect(plan.document.documentSettings?.dayWidthPx).toBe(2 * 3.75)
    expect(plan.document.documentSettings?.verticalZoom?.ratio).toBe(2)
    const place = plan.document.documentSettings?.scrollPosition
    expect(place?.type === 'fixed' && place.leftEdgeDay).toBe('2026-03-01')
    expect(place?.type === 'fixed' && place.topEdgeTaskGroupId).toBe('g1')
    expect(plan.document.scheduleData.taskGroups?.map((one) => one.showMode)).toEqual(['automatic', 'hiddenUntilZoomIn'])

    // Why: UN-8 files zoom/scroll/pan as out of scope, so WS-4 (MUST NOT)
    // must not push an undo step for it.
    expect(plan.history.done).toHaveLength(0)

    // Why: FR-063 (MUST NOT) forbids a presentation-only update from moving
    // the schedule-data instant, and fitScheduleToScreen touches nothing else.
    expect(plan.isScheduleDataUpdated).toBe(false)
    expect(plan.document.documentStamp?.scheduleDataUpdatedAt).toBe(
      document.documentStamp?.scheduleDataUpdatedAt,
    )
    // Why: FR-063 (MUST NOT, CR-807): a write of T-027's excluded rows alone
    // moves neither the other instant nor who wrote last.
    expect(plan.document.documentStamp?.documentUpdatedAt).toBe(document.documentStamp?.documentUpdatedAt)
    expect(plan.document.documentStamp?.lastEditedBy).toBe(document.documentStamp?.lastEditedBy)
  })

  it('CM-72 over two collapsed task groups opens both in ONE step (UN-17) and moves the document instant alone, leaving the hidden state alone (HF-8)', () => {
    const document = documentOf({
      scheduleData: {
        taskGroups: [
          { id: 'g1', showMode: 'automatic' },
          { id: 'g2', showMode: 'hidden' },
          { id: 'g3', showMode: 'automatic' },
          { id: 'g1a', parentTaskGroupId: 'g1', showMode: 'hiddenUntilZoomIn' },
        ],
      },
    })
    const plan = planOf(document, [{ type: 'setTaskGroupShowModesToAutomaticExceptHidden' }])
    expect(plan.ok).toBe(true)
    if (!plan.ok) return

    // Why: the reset never leaves a task group collapsed (FR-024).
    for (const group of plan.document.scheduleData.taskGroups ?? []) {
      expect(group.showMode).not.toBe('hiddenUntilZoomIn')
    }
    // Why: HF-8 discards the collapse only -- the hidden state stays.
    expect(plan.document.scheduleData.taskGroups?.[1]!.showMode).toBe('hidden')

    // Why: FR-031 folds one whole-view-display press into one step, so
    // opening two task groups must not cost two steps.
    expect(plan.history.done).toHaveLength(1)

    // Spec: IMPS-2437
    // Why: showMode is how a viewer sees the row, so the schedule-data instant stays and the document instant moves.
    expect(plan.isScheduleDataUpdated).toBe(false)
    expect(plan.document.documentStamp?.scheduleDataUpdatedAt).toBe(document.documentStamp?.scheduleDataUpdatedAt)
    expect(plan.document.documentStamp?.documentUpdatedAt).toBe('2026-08-17T01:00:00Z')
  })

  it('one press written CM-111 then CM-72 and undone once brings the collapse back while the new zoom stays (FR-031, UN-8 + UN-17)', () => {
    // Why: WS-4 pushes the document as it stood BEFORE the second write, so
    // undoing after both restores only the collapse, never the older zoom.
    const start = documentOf({
      scheduleData: { taskGroups: COLLAPSED_G1 },
    })

    // Step: fitScheduleToScreen -- place zoom and scroll (UN-8: no step)
    const first = planOf(start, [
      {
        type: 'editDocumentSettings',
        set: { dayWidthPx: 4 * 3.75, scrollPosition: { type: 'automatic' } },
      },
      // Spec: CM-120
      { type: 'editVerticalZoom', set: { verticalZoom: { ratio: 4 } } },
    ])
    expect(first.ok).toBe(true)
    if (!first.ok) return
    expect(first.history.done).toHaveLength(0)

    // Step: CM-72 -- expand all, as a second write against what step 1 left
    const second = planOf(first.document, [{ type: 'setTaskGroupShowModesToAutomaticExceptHidden' }], {
      history: first.history,
      updatedAt: '2026-08-17T02:00:00Z',
    })
    expect(second.ok).toBe(true)
    if (!second.ok) return

    expect(second.history.done).toHaveLength(1)
    // Why: the pushed step carries the NEW zoom, not the old one -- the
    // assertion the MUST NOT on the write order lives or dies by.
    expect(second.history.done[0]!.step.document.documentSettings?.dayWidthPx).toBe(4 * 3.75)

    // Step: undo once
    const undone = undoEdit({ document: second.document, history: second.history })
    expect(undone.undone).toBe(true)
    expect(undone.next.document.scheduleData.taskGroups?.map((one) => one.showMode)).toEqual(['automatic', 'hiddenUntilZoomIn'])
    // Why: UN-17 files the collapse as in scope but zoom/scroll stay out of
    // scope (UN-8), so the zoom stays where step 1 put it.
    expect(undone.next.document.documentSettings?.dayWidthPx).toBe(4 * 3.75)
    expect(undone.next.document.documentSettings?.verticalZoom?.ratio).toBe(4)
    expect(undone.next.history.done).toHaveLength(0)
  })

  it('WS-7 hands out the notification AFTER the swap, never before', () => {
    const document = documentOf()
    const seen: string[] = []
    let held = { document, history: EMPTY_HISTORY }
    const holder: DocumentHolder = {
      read: () => held,
      replace: (next) => {
        seen.push('replace')
        held = next
      },
    }
    const audience: ChangeAudience = {
      deliver: (given: Document, isScheduleDataUpdated: boolean) => {
        seen.push('deliver')
        // Why: the subscriber must read the NEW document -- the whole
        // reason table T-067 fixes this order.
        expect(given.scheduleData.project?.title).toBe('B')
        expect(held.document).toBe(given)
        // Why: AG-6 selects a live watcher by WS-5's judgment, and R2.7
        // carries that judgment to the audience rather than re-derive it.
        expect(isScheduleDataUpdated).toBe(true)
      },
    }
    const outcome = applyDocumentChange(
      {
        defaultTaskGroupName: DEFAULT_TASK_GROUP_NAME_FIXTURE,
        newTaskGroupId: '00000000-0000-4000-8000-0000000000f1',
        expectedStamp: document.documentStamp,
        commands: [{ type: 'editProject', set: { title: 'B' } }],
        moment: CALM,
        historyLimits: HISTORY_LIMITS,
        settingsLimits: LIMITS,
        editedBy: 'user',
        updatedAt: '2026-08-17T01:00:00Z',
      },
      holder,
      audience,
    )
    expect(outcome.ok).toBe(true)
    expect(seen).toEqual(['replace', 'deliver'])
  })

  it('neither swaps nor tells when the plan refused', () => {
    const document = documentOf()
    const seen: string[] = []
    const holder: DocumentHolder = {
      read: () => ({ document, history: EMPTY_HISTORY }),
      replace: () => seen.push('replace'),
    }
    const outcome = applyDocumentChange(
      {
        defaultTaskGroupName: DEFAULT_TASK_GROUP_NAME_FIXTURE,
        newTaskGroupId: '00000000-0000-4000-8000-0000000000f1',
        expectedStamp: { ...document.documentStamp!, scheduleDataUpdatedAt: '2020-01-01T00:00:00Z' },
        commands: [{ type: 'editProject', set: { title: 'B' } }],
        moment: CALM,
        historyLimits: HISTORY_LIMITS,
        settingsLimits: LIMITS,
        editedBy: 'user',
        updatedAt: '2026-08-17T01:00:00Z',
      },
      holder,
      { deliver: () => seen.push('deliver') },
    )
    expect(outcome.ok).toBe(false)
    expect(seen).toEqual([])
  })

  it('WS-2 refuses a write made from inside the delivery, and swaps only once -- through the shell', () => {
    // Why: the window is changeDeliveryStateMachine.delivering (CR-440 section
    // 5); the UseCase alone cannot show it, so the write goes through the shell.
    const built = shell(taskGroupDocument([{ id: 'task-group-1', parentId: null }]))
    const apiFor = (writerName: string): AgentApi =>
      installAgentApi({
        ...built.loop.agentApiSeams(),
        writerName,
        '$schema': TEMPLATE['$schema'],
        schemaVersion: TEMPLATE.grsJsonVersion,
      } as never)
    const outside = apiFor('use-case WS-2 writer')
    const inside = apiFor('use-case WS-2 subscriber')
    const nested: AgentWriteOutcome[] = []
    try {
      inside.watchChanges(() => {
        if (nested.length > 0) return
        nested.push(
          inside.applyCommands({
            expectedStamp: inside.readStamp(),
            commands: [{ type: 'editProject', set: { title: 'C' } }],
          }),
        )
      })

      const outcome = outside.applyCommands({
        expectedStamp: outside.readStamp(),
        commands: [{ type: 'editProject', set: { title: 'B' } }],
      })

      expect(outcome.isAccepted, JSON.stringify(outcome)).toBe(true)
      expect(nested, 'premise: the subscriber was told and wrote back').toHaveLength(1)
      const inner = nested[0] as AgentWriteOutcome
      expect(inner.isAccepted).toBe(false)
      if (!inner.isAccepted) expect(inner.refusal.reason).toBe('noticeDeliveryInProgress')
      // Why: the nested write reached neither WS-6 nor WS-7, so the document
      // held is the outer write's.
      expect(built.loop.document().scheduleData.project?.title).toBe('B')

      // Why: the window closes when the delivery ends (table T-286), so one
      // refusal does not wedge the path shut.
      const after = inside.applyCommands({
        expectedStamp: inside.readStamp(),
        commands: [{ type: 'editProject', set: { title: 'D' } }],
      })
      expect(after.isAccepted, JSON.stringify(after)).toBe(true)
      expect(built.loop.document().scheduleData.project?.title).toBe('D')
    } finally {
      unwatchChanges(built.loop.agentApiSeams().changeWatchers, 'use-case WS-2 subscriber')
      built.restore()
    }
  })

  it('opens the window for the delivery only, and closes it when a subscriber throws', () => {
    let held: HeldDocument = { document: documentOf(), history: EMPTY_HISTORY }
    const holder: DocumentHolder = {
      read: () => held,
      replace: (next) => {
        held = next
      },
    }
    const writeOf = (title: string, audience: ChangeAudience) =>
      applyDocumentChange(
        {
          defaultTaskGroupName: DEFAULT_TASK_GROUP_NAME_FIXTURE,
          newTaskGroupId: '00000000-0000-4000-8000-0000000000f1',
          expectedStamp: held.document.documentStamp,
          commands: [{ type: 'editProject', set: { title } }],
          moment: CALM,
          historyLimits: HISTORY_LIMITS,
          settingsLimits: LIMITS,
          editedBy: 'user',
          updatedAt: '2026-08-17T01:00:00Z',
        },
        holder,
        audience,
      )

    expect(() =>
      writeOf('B', {
        deliver: () => {
          throw new Error('subscriber')
        },
      }),
    ).toThrow('subscriber')
    // Why: that delivery ended, badly but it ended -- Chapter 5.5 refuses
    // writes during a delivery, not for the rest of the run.
    expect(writeOf('C', { deliver: () => undefined }).ok).toBe(true)
  })
})

// Spec: IMPS-2260, IMPS-1063, WS-5
describe('IMPS-2260 -- the page writes no update time twice', () => {
  const SECOND = '2026-12-30T10:00:00Z'
  const ONE_LATER = '2026-12-30T10:00:01Z'
  const TWO_LATER = '2026-12-30T10:00:02Z'

  /** @purity pure */
  const stampedAt = (time: string): Document => ({
    ...documentOf(),
    documentStamp: { scheduleDataUpdatedAt: time, documentUpdatedAt: time, lastEditedBy: { type: 'user' } },
  })

  /** @purity semi-pure-mutable */
  const pageOf = (document: Document = documentOf()) => {
    let held: HeldDocument = { document, history: EMPTY_HISTORY }
    const holder: DocumentHolder = {
      read: () => held,
      replace: (next) => {
        held = next
      },
    }
    const audience: ChangeAudience = { deliver: () => {} }
    /** @purity non-pure */
    const write = (command: DocumentCommand, now: string): Document => {
      const outcome = applyDocumentChange(
        {
          defaultTaskGroupName: DEFAULT_TASK_GROUP_NAME_FIXTURE,
          newTaskGroupId: '00000000-0000-4000-8000-0000000000f1',
          expectedStamp: held.document.documentStamp,
          commands: [command],
          moment: CALM,
          historyLimits: HISTORY_LIMITS,
          settingsLimits: LIMITS,
          editedBy: 'user',
          updatedAt: now,
        },
        holder,
        audience,
      )
      expect(outcome.ok, JSON.stringify(outcome)).toBe(true)
      return held.document
    }
    return {
      write,
      document: () => held.document,
      retitle: (title: string, now: string = SECOND): string =>
        write({ type: 'editProject', set: { title } }, now).documentStamp!.documentUpdatedAt!,
      undo: (): void => {
        const outcome = replaceDocument(
          {
            defaultTaskGroupName: DEFAULT_TASK_GROUP_NAME_FIXTURE,
            newTaskGroupId: '00000000-0000-4000-8000-0000000000f1',
            expectedStamp: held.document.documentStamp,
            moment: CALM,
            call: { row: 'RD-1' },
          },
          holder,
          audience,
        )
        expect(outcome.ok, JSON.stringify(outcome)).toBe(true)
      },
    }
  }

  it('IMPS-2260: a second change in the same second gets now + 1 s, a third now + 2 s, on both times', () => {
    const page = pageOf()
    for (const [title, time] of [['B', SECOND], ['C', ONE_LATER], ['D', TWO_LATER]] as const) {
      expect(page.retitle(title)).toBe(time)
      expect(page.document().documentStamp!.scheduleDataUpdatedAt).toBe(time)
    }
  })

  // Spec: IMPS-2126
  it('IMPS-2260: the Change Log entry written with a change carries the same time as the stamp', () => {
    const page = pageOf()
    page.retitle('B')

    const document = page.write({ type: 'createChangeLogEntry', changeDescription: 'a' } as DocumentCommand, SECOND)

    expect(document.documentStamp!.documentUpdatedAt).toBe(ONE_LATER)
    expect(document.changeLogEntries?.[0]?.changedAt).toBe(ONE_LATER)
  })

  it('IMPS-2260: edit, undo, edit in one second -- the third stamp is not the first one again', () => {
    const page = pageOf()
    const first = page.retitle('B')
    page.undo()

    const third = page.retitle('C')

    expect(third).not.toBe(first)
    expect(third).toBe(ONE_LATER)
  })

  it('IMPS-2260: edit, edit, undo, undo, edit in one second -- the last time is after every one written', () => {
    const page = pageOf()
    page.retitle('B')
    page.retitle('C')
    page.undo()
    page.undo()

    expect(page.retitle('D')).toBe(TWO_LATER)
  })

  // Spec: T-027, UN-8
  it('IMPS-2260: a write that only moves the view writes no update time', () => {
    const page = pageOf()
    const before = page.document().documentStamp
    const moved = page.write({ type: 'editDocumentSettings', set: { taskGroupPanelWidthPx: 333 } }, SECOND)
    expect(moved.documentStamp, 'premise: the view write did not advance the stamp').toEqual(before)

    expect(page.retitle('B')).toBe(SECOND)
  })

  it.each([
    ['the same second as now', SECOND, ONE_LATER],
    ['5 s after now', '2026-12-30T10:00:05Z', '2026-12-30T10:00:06Z'],
    ['1 day after now, not more', '2026-12-31T10:00:00Z', '2026-12-31T10:00:01Z'],
    ['1 day and 1 s after now', '2026-12-31T10:00:01Z', SECOND],
    ['years after now', '2030-01-01T00:00:00Z', SECOND],
  ])('IMPS-2260: the open stamp is %s (%s) -- the change writes %s', (_name, held, written) => {
    const page = pageOf(stampedAt(held))

    expect(page.retitle('B')).toBe(written)
  })

  it('IMPS-2260: a stamp more than 1 day ahead -- two changes in one second write now and now + 1 s', () => {
    const page = pageOf(stampedAt('2030-01-01T00:00:00Z'))

    expect(page.retitle('B')).toBe(SECOND)
    expect(page.retitle('C')).toBe(ONE_LATER)
  })

  it('IMPS-2260: a stamp more than 1 day ahead -- edit, undo, edit in one second still differ', () => {
    const page = pageOf(stampedAt('2030-01-01T00:00:00Z'))

    expect(page.retitle('B')).toBe(SECOND)
    page.undo()
    expect(page.retitle('C')).toBe(ONE_LATER)
  })

  it('IMPS-2260: a time too far ahead is not forgotten -- it counts again once the clock is back', () => {
    const page = pageOf()
    const ahead = '2027-01-05T10:00:00Z'
    expect(page.retitle('B', ahead)).toBe(ahead)
    page.undo()
    expect(page.retitle('C', SECOND)).toBe(SECOND)
    page.undo()

    expect(page.retitle('D', ahead)).toBe('2027-01-05T10:00:01Z')
  })

  it('IMPS-2260: the clock goes back after a write -- the update time still moves forward', () => {
    const page = pageOf()
    expect(page.retitle('B', '2026-12-30T10:00:10Z')).toBe('2026-12-30T10:00:10Z')
    expect(page.retitle('C', '2026-12-30T10:00:05Z')).toBe('2026-12-30T10:00:11Z')
    page.undo()
    page.undo()

    expect(page.retitle('D', SECOND)).toBe('2026-12-30T10:00:12Z')
  })

  const TWO_DAYS_AHEAD = '2027-01-01T10:00:00Z'

  it.each([
    ['one edit on each side', false],
    ['an undo between the first edit and the jump', true],
  ])('IMPS-2260: the clock jumps 2 days ahead and back, %s -- the time written before the jump is not written again', (_name, isUndone) => {
    const page = pageOf()
    expect(page.retitle('B')).toBe(SECOND)
    if (isUndone) page.undo()
    expect(page.retitle('C', TWO_DAYS_AHEAD)).toBe(TWO_DAYS_AHEAD)

    expect(page.retitle('D')).toBe(ONE_LATER)
    expect(page.document().documentStamp!.scheduleDataUpdatedAt).toBe(ONE_LATER)
  })

  it.each([
    ['', false],
    [' with an undo on each side', true],
  ])('IMPS-2260: several edits on each side of a 2 day jump%s -- all written times are distinct', (_name, isUndone) => {
    const page = pageOf()
    const written: string[] = []
    for (const [now, titles] of [[SECOND, ['B', 'C', 'D']], [TWO_DAYS_AHEAD, ['E', 'F', 'G']], [SECOND, ['H', 'I', 'J']]] as const) {
      for (const title of titles) written.push(page.retitle(title, now))
      if (isUndone) page.undo()
    }

    expect(new Set(written).size, written.join(' ')).toBe(written.length)
    expect(written.slice(6)).toEqual(['2026-12-30T10:00:03Z', '2026-12-30T10:00:04Z', '2026-12-30T10:00:05Z'])
  })
})
