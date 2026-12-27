// Unit tests: S2 commit 1 only -- the table steps the open surface, the watermark and the properties panel as the hand-written steps did.

import { describe, expect, it } from 'vitest'

import {
  emptyScreenValues,
  stepScreenValues,
  type HelpDisplayState,
  type OpenSurfaceState,
  type PropertiesPanelContentState,
  type PropertiesSubject,
  type ScreenValues,
  type WatermarkDisplayState,
} from '../../src/use-case/advance-screen-session/screen-values'
import { NO_EFFECTS } from '../../src/use-case/step-by-table/session-step'
import { legacyStepSurfaceValues, type LegacyEvent } from './s2-legacy/screen-surface-steps'

const SURFACE_NAMES = ['U-54', 'U-56', 'U-60', 'U-61', 'U-62', 'U-69'] as const

const SUBJECT_A: PropertiesSubject = { selection: { items: [{ kind: 'task', uid: 1 }], isOrdered: true }, taskGroupIds: [] } as unknown as PropertiesSubject
const SUBJECT_B: PropertiesSubject = { selection: { items: [], isOrdered: true }, taskGroupIds: ['group1'] }
const NO_CHOICE: PropertiesSubject = { selection: { items: [], isOrdered: true }, taskGroupIds: [] }

const SURFACES: readonly OpenSurfaceState[] = [
  { kind: 'closed' },
  ...SURFACE_NAMES.map((surfaceName) => ({ kind: 'open', surfaceName }) as const),
]
const WATERMARKS: readonly WatermarkDisplayState[] = [{ kind: 'hidden' }, { kind: 'shown' }]
const PANELS: readonly PropertiesPanelContentState[] = [
  { kind: 'hidden' },
  { kind: 'selectionDisplayed', subject: SUBJECT_A },
  { kind: 'documentSettingsDisplayed' },
]
const HELPS: readonly HelpDisplayState[] = [
  { kind: 'hidden' },
  { kind: 'shown', child: { kind: 'normal' } },
  { kind: 'shown', child: { kind: 'minimized' } },
  { kind: 'shown', child: { kind: 'maximized' } },
]
const DRAFTS: readonly Partial<ScreenValues>[] = [
  {},
  {
    currentBaseTimeZoneDraftState: { kind: 'drafted', chosenRegion: 'Asia/Tokyo' },
    currentTimeShiftDraftState: { kind: 'amountHeld', shiftMinutes: 30 },
    currentWholeScheduleShiftDraftState: { kind: 'dateHeld', newStartDate: '2026-12-01' },
  } as Partial<ScreenValues>,
]

const STATES: readonly ScreenValues[] = SURFACES.flatMap((surface) =>
  WATERMARKS.flatMap((watermark) =>
    PANELS.flatMap((panel) =>
      HELPS.flatMap((help) =>
        DRAFTS.map((drafts) => ({
          ...emptyScreenValues,
          ...drafts,
          currentOpenSurfaceState: surface,
          currentWatermarkDisplayState: watermark,
          currentPropertiesPanelContentState: panel,
          currentHelpDisplayState: help,
        })),
      ),
    ),
  ),
)

const EVENTS: readonly LegacyEvent[] = [
  ...SURFACE_NAMES.flatMap((surfaceName) => [
    { type: 'surfaceEntryPressed', surfaceName },
    { type: 'surfaceRaisedByFlow', surfaceName },
  ] as const),
  { type: 'flowSurfaceAnswered', surfaceName: 'U-56' },
  { type: 'surfaceCloseAsked', target: 'surface' },
  { type: 'surfaceCloseAsked', target: 'panel' },
  { type: 'surfaceCloseAsked', target: 'helpModal' },
  { type: 'settingsEntryPressed' },
  { type: 'propertiesOfChoiceAsked', subject: SUBJECT_A },
  { type: 'propertiesOfChoiceAsked', subject: SUBJECT_B },
  { type: 'selectionMoved', subject: SUBJECT_A },
  { type: 'selectionMoved', subject: SUBJECT_B },
  { type: 'selectionMoved', subject: NO_CHOICE },
  { type: 'createdNameSettled' },
  ...[false, true].flatMap((hasSurfaceOrConfirmation) =>
    [false, true].map((hasUnsettledEntry) => ({ type: 'settleKeyPressed', hasSurfaceOrConfirmation, hasUnsettledEntry }) as const),
  ),
  { type: 'watermarkEntryPressed' },
  { type: 'watermarkUnlockAnswered', isProceeding: true },
  { type: 'watermarkUnlockAnswered', isProceeding: false },
  { type: 'watermarkUnlockMatched' },
  { type: 'watermarkUnlockMismatched' },
  { type: 'relayConnectionAsked' },
  { type: 'relayConnectionAnswered', isProceeding: true },
  { type: 'relayConnectionAnswered', isProceeding: false },
  { type: 'relayAddressMatched' },
  { type: 'relayAddressMismatched' },
  { type: 'relayConnectionWithdrawn' },
]

const FIELDS = Object.keys(emptyScreenValues) as readonly (keyof ScreenValues)[]

// Spec: SF-12, SF-13, SF-15, SF-16, SF-17, SF-18, T-280
describe('table-driven surface and panel step equals the hand-written step on every state x event', () => {
  it.each(EVENTS.map((event, at) => [at, event.type, event] as const))('event %i (%s) on every state', (_at, _type, event) => {
    expect(STATES.length).toBe(336)
    for (const values of STATES) {
      const legacy = legacyStepSurfaceValues(values, event)
      const table = stepScreenValues(values, event)
      expect(table.state).toEqual(legacy.state)
      expect(table.effects).toEqual(legacy.effects)
      if (legacy.state === values) expect(table.state).toBe(values)
      if (legacy.effects === NO_EFFECTS) expect(table.effects).toBe(NO_EFFECTS)
      for (const field of FIELDS) {
        if (legacy.state[field] === values[field]) expect(table.state[field]).toBe(values[field])
      }
    }
  })
})
