// Unit test: a write that changes nothing answers the same document (DFC-378).

import { describe, expect, it } from 'vitest'

import type { Document } from '../../src/entity/document-model/document/document'
import {
  SETTINGS_BOUNDS,
  SETTINGS_CONSTANTS,
  SETTINGS_DEFAULTS,
  SETTINGS_DERIVED,
} from '../../src/entity/document-model/document-settings/document-settings'
import type { EditHistory } from '../../src/entity/document-model/edit-history/edit-history'
import type {
  ChangeStep,
  DocumentCommand,
  SettingsLimits,
  WriteMoment,
} from '../../src/use-case/apply-document-change/apply-document-change'
import { planDocumentChange } from '../../src/use-case/apply-document-change/document-change-plan'
import {
  editDocumentSettings,
  editProject,
  type DocumentSettingsCommand,
  type ProjectCommand,
} from '../../src/use-case/edit-document/edit-document'

// Spec: S-75
// Why: zoomX 1 was the S-1 x S-236 day (3.75 px); dayWidthPx holds 3.75 x zoomX (JDG-3292).
const DAY_WIDTH_AT_ZOOM_ONE = SETTINGS_DEFAULTS['dayWidthPx'] as number

const DEFAULT_TASK_GROUP_NAME_FIXTURE = 'fixture default task group name'

// Spec: S-3
const RULER_FONT_FACTOR = SETTINGS_DERIVED.rulerFontSizePx.times
const SIZE_M = SETTINGS_CONSTANTS.fontSizeStepSizes.M
// Spec: T-206
const DAY_WIDTH_MAX = Number(SETTINGS_BOUNDS['dayWidthPx']?.max)

const documentOf = (part: Record<string, unknown> = {}): Document =>
  ({
    schemaVersionUtc: '1',
    scheduleData: {
      scheduleDataTimeZone: { utcOffset: '+00:00' },
      highestIssuedUid: 9,
      project: {
        title: 'Three-Year Product Plan',
        statusDate: '2026-03-02T00:00:00',
        name: 'a name',
        revision: 1,
        weekStartDay: 1,
      },
      taskGroups: [{ id: 'g1' }, { id: 'g2' }],
      ...((part.scheduleData as Record<string, unknown>) ?? {}),
    },
    documentSettings: {
      themeHue: 'blue',
      taskPlacementDirection: 'bottomToTop',
      fontSizePreset: 'medium',
      taskGroupPanelWidthPx: 170,
      dayWidthPx: DAY_WIDTH_AT_ZOOM_ONE,
      verticalZoom: { ratio: 1 },
      scrollPosition: { type: 'automatic' },
      isThemeMonochrome: false,
      scheduleCanvasElements: { isDependencyLineVisible: true },
      ...((part.documentSettings as Record<string, unknown>) ?? {}),
    },
    documentStamp: {
      scheduleDataUpdatedAt: '2026-08-17T00:00:00Z',
      documentUpdatedAt: '2026-08-17T00:00:00Z',
      lastEditedBy: { type: 'template' },
    },
  }) as unknown as Document

const LIMITS: SettingsLimits = { zoomMin: 0.02, zoomMax: 64, taskGroupAreaWidthWithoutPanels: 982 }
const CALM: WriteMoment = { gestureInFlight: false, editingInPlace: false, questionAsked: false, deliveringNotices: false }
const HISTORY_LIMITS = { maxSteps: 50, maxTotalSizeBytes: 64 * 1024 * 1024 }
const EMPTY_HISTORY: EditHistory<ChangeStep> = { done: [], undone: [] }

const planOf = (document: Document, commands: readonly DocumentCommand[]) =>
  planDocumentChange({
    defaultTaskGroupName: DEFAULT_TASK_GROUP_NAME_FIXTURE,
    document,
    expectedStamp: document.documentStamp,
    commands,
    moment: CALM,
    history: EMPTY_HISTORY,
    historyLimits: HISTORY_LIMITS,
    settingsLimits: LIMITS,
    editedBy: 'agent',
    updatedAt: '2026-08-17T01:00:00Z',
  })

const bothWays = (
  run: (document: Document, command: never) => { ok: boolean; document?: Document },
  standing: unknown,
  moving: unknown,
  document: Document = documentOf(),
): void => {
  const same = run(document, standing as never)
  expect(same.ok).toBe(true)
  expect(same.document).toBe(document)
  const moved = run(document, moving as never)
  expect(moved.ok).toBe(true)
  expect(moved.document).not.toBe(document)
}

const project = (document: Document, command: ProjectCommand) => editProject(document, command)
const settings = (document: Document, command: DocumentSettingsCommand) =>
  editDocumentSettings(document, command, LIMITS)

describe('EditProject (UF-17) -- CM-1 to CM-5 answer the same document when nothing moves', () => {
  it('CM-1 setProjectTitle -- the row DFC-378 was measured on', () => {
    bothWays(
      project as never,
      { type: 'editProject', set: { title: 'Three-Year Product Plan' } },
      { type: 'editProject', set: { title: 'Another Plan' } },
    )
  })

  it('CM-1 still REFUSES the empty string, which is a different answer again', () => {
    // Trap: a write path that checked the value before the refusal would
    // answer ok: true here instead of failing FR-035's MUST NOT.
    const result = editProject(documentOf(), { type: 'editProject', set: { title: '' } })
    expect(result.ok).toBe(false)
  })

  it('CM-2 setProjectProfile -- a bundle of columns that all say what they said', () => {
    bothWays(
      project as never,
      { type: 'editProject', set: { name: 'a name', revision: 1 } },
      { type: 'editProject', set: { name: 'a name', revision: 2 } },
    )
  })

  it('CM-2 writes only the columns that moved, and leaves the rest as they stand', () => {
    // Trap: an arm that gave up after the first equal field would leave
    // revision at 1 instead of writing the one field that moved.
    const document = documentOf()
    const result = editProject(document, {
      type: 'editProject',
      set: { name: 'a name', revision: 2 },
    })
    expect(result.ok).toBe(true)
    if (!result.ok) return
    const after = result.document.scheduleData.project as unknown as Record<string, unknown>
    expect(after.revision).toBe(2)
    expect(after.name).toBe('a name')
    expect(after.title).toBe('Three-Year Product Plan')
  })

  it('CM-3 setStatusDate -- the day the line already stands on', () => {
    bothWays(
      project as never,
      { type: 'editProject', set: { statusDate: '2026-03-02T00:00:00' } },
      { type: 'editProject', set: { statusDate: '2026-03-03T00:00:00' } },
    )
  })

  it('CM-4 clearStatusDate -- erasing a line that is not there', () => {
    // Why: the two documents are swapped here -- the state where this command
    // already had its way is the one with no line, not the default fixture.
    const empty = documentOf({ scheduleData: { project: {} } })
    const cleared = editProject(empty, { type: 'editProject', clear: ['/statusDate'] })
    expect(cleared.ok && cleared.document === empty).toBe(true)
    const standing = documentOf()
    const erased = editProject(standing, { type: 'editProject', clear: ['/statusDate'] })
    expect(erased.ok).toBe(true)
    if (!erased.ok) return
    expect(erased.document).not.toBe(standing)
    expect(erased.document.scheduleData.project?.statusDate).toBeUndefined()
  })

  it('CM-5 setThemeHue -- the hue the document already carries', () => {
    // Why: the theme hue is a named hue of the presentation group now (CM-111, S-73), no longer a project degree.
    bothWays(
      settings as never,
      { type: 'editDocumentSettings', set: { themeHue: 'blue' } },
      { type: 'editDocumentSettings', set: { themeHue: 'blueGreen' } },
    )
  })
})

describe('EditDocumentSettings -- the presentation arms answer the same document too', () => {
  it('CM-56 setStackDirection', () => {
    bothWays(
      settings as never,
      { type: 'editDocumentSettings', set: { taskPlacementDirection: 'bottomToTop' } },
      { type: 'editDocumentSettings', set: { taskPlacementDirection: 'topToBottom' } },
    )
  })

  it('CM-58 setVisibilitySetting -- the key the command names, and no other', () => {
    bothWays(
      settings as never,
      { type: 'editDocumentSettings', set: { scheduleCanvasElements: { isDependencyLineVisible: true } } },
      { type: 'editDocumentSettings', set: { scheduleCanvasElements: { isDependencyLineVisible: false } } },
    )
  })

  it('CM-62 setFontSizeStep -- the three keys it writes are judged together', () => {
    // Why: fontSizeStep drives rulerFontSizePx and rulerHeightPx too (FR-039), so a
    // drifted derived pair must be repaired -- tested as a whole, not one key.
    bothWays(
      settings as never,
      { type: 'editDocumentSettings', set: { fontSizePreset: 'medium' } },
      { type: 'editDocumentSettings', set: { fontSizePreset: 'large' } },
    )
  })

  it('CM-62 still repairs a document whose derived pair drifted from the scale it names', () => {
    // Trap: an arm comparing fontSizeStep alone would answer this document
    // untouched and leave rulerFontSizePx at 99.
    const drifted = documentOf({ documentSettings: { fontSizeStep: 'M', rulerFontSizePx: 99 } })
    const result = editDocumentSettings(drifted, { kind: 'setFontSizeStep', fontSizeStep: 'M' }, LIMITS)
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.document).not.toBe(drifted)
    expect(result.document.documentSettings.rulerFontSizePx, 'S-3: fontSizeStepSizes[fontSizeStep] x its factor').toBe(
      SIZE_M * RULER_FONT_FACTOR,
    )
  })

  it('CM-64 setThemeMonochrome', () => {
    bothWays(
      settings as never,
      { type: 'editDocumentSettings', set: { isThemeMonochrome: false } },
      { type: 'editDocumentSettings', set: { isThemeMonochrome: true } },
    )
  })

  it('CM-65 setZoom -- compared AFTER the clamp, because the clamp is what is written', () => {
    bothWays(
      settings as never,
      { type: 'editDocumentSettings', set: { dayWidthPx: DAY_WIDTH_AT_ZOOM_ONE, verticalZoom: { ratio: 1 } } },
      { type: 'editDocumentSettings', set: { dayWidthPx: 2 * DAY_WIDTH_AT_ZOOM_ONE, verticalZoom: { ratio: 1 } } },
    )
    // Trap: an arm comparing the value it was handed, not the clamped result,
    // would answer a new document even though the clamp writes nothing.
    // Why: the clamp is table T-206's bound of dayWidthPx (S-75), so the document stands at that bound.
    const document = documentOf({ documentSettings: { dayWidthPx: DAY_WIDTH_MAX, verticalZoom: { ratio: 1 } } })
    const result = editDocumentSettings(
      document,
      { type: 'editDocumentSettings', set: { dayWidthPx: DAY_WIDTH_MAX * 2, verticalZoom: { ratio: 1 } } },
      LIMITS,
    )
    expect(result.ok && result.document === document).toBe(true)
  })

  it('CM-66 setScrollPosition -- the anchor pair and its two fractions', () => {
    bothWays(
      settings as never,
      { type: 'editDocumentSettings', set: { scrollPosition: { type: 'automatic' } } },
      {
        type: 'editDocumentSettings',
        set: {
          scrollPosition: {
            type: 'fixed',
            leftEdgeDay: '2026-03-02',
            leftEdgeDayOffsetPercent: 0,
            topEdgeTaskGroupId: 'g1',
            topEdgeTaskGroupOffsetPercent: 0,
          },
        },
      },
    )
  })

  it('CM-67 setTaskGroupPanelWidthPx -- the width the document already stands at', () => {
    bothWays(
      settings as never,
      { type: 'editDocumentSettings', set: { taskGroupPanelWidthPx: 170 } },
      { type: 'editDocumentSettings', set: { taskGroupPanelWidthPx: 171 } },
    )
  })

  it('CM-67 still REFUSES a width of zero', () => {
    // Why: the refusal check runs before the no-op rule, so FR-052's MUST NOT
    // still applies no matter what the document already holds.
    const result = editDocumentSettings(
      documentOf(),
      { type: 'editDocumentSettings', set: { taskGroupPanelWidthPx: 0 } },
      LIMITS,
    )
    expect(result.ok).toBe(false)
  })

  it('CM-71 fitScheduleToScreen -- a fit onto the view the document already describes', () => {
    bothWays(
      settings as never,
      {
        type: 'editDocumentSettings',
        set: { dayWidthPx: DAY_WIDTH_AT_ZOOM_ONE, verticalZoom: { ratio: 1 }, scrollPosition: { type: 'automatic' } },
      },
      {
        type: 'editDocumentSettings',
        set: { dayWidthPx: 3 * DAY_WIDTH_AT_ZOOM_ONE, verticalZoom: { ratio: 1 }, scrollPosition: { type: 'automatic' } },
      },
    )
  })
})

describe('FR-063 -- what the write path reads off the reference the arms keep', () => {
  it('a no-op CM-1 moves neither hasUpdatedSchedule nor the schedule instant', () => {
    // Trap: the case below (a write that DOES move the title) must stay
    // green, or an arm that always answers the same document would pass this too.
    const document = documentOf()
    const plan = planOf(document, [
      { type: 'editProject', set: { title: 'Three-Year Product Plan' } } as DocumentCommand,
    ])
    expect(plan.ok).toBe(true)
    if (!plan.ok) return
    expect(plan.hasUpdatedSchedule).toBe(false)
    expect(plan.document.documentStamp?.scheduleDataUpdatedAt).toBe('2026-08-17T00:00:00Z')
  })

  it('a CM-1 that DOES move the title still moves both', () => {
    const plan = planOf(documentOf(), [
      { type: 'editProject', set: { title: 'Another Plan' } } as DocumentCommand,
    ])
    expect(plan.ok).toBe(true)
    if (!plan.ok) return
    expect(plan.hasUpdatedSchedule).toBe(true)
    expect(plan.document.documentStamp?.scheduleDataUpdatedAt).toBe('2026-08-17T01:00:00Z')
  })

  it('a no-op on the presentation group leaves the schedule instant alone either way', () => {
    // Why: hasUpdatedSchedule is already false for this arm; what this case
    // adds is the DOCUMENT reference, which is what FR-020's trail reads.
    const document = documentOf()
    const plan = planOf(document, [
      { type: 'editDocumentSettings', set: { isThemeMonochrome: false } } as DocumentCommand,
    ])
    expect(plan.ok).toBe(true)
    if (!plan.ok) return
    expect(plan.hasUpdatedSchedule).toBe(false)
    expect(plan.document.scheduleData).toBe(document.scheduleData)
    expect(plan.document.documentSettings).toBe(document.documentSettings)
  })
})
