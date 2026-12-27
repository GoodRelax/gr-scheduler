// AdvanceScreenSession -- the four draft machines (base time zone, time shift, whole-schedule shift, calendar): the parts their table steps need.
//
// @unit      UF-301   (docs/spec/05-07-design.md, table T-075)
// @component AdvanceScreenSession, layer UseCase (table T-062)
// @purity    pure

import type { EventOf, ScreenFileTools, ScreenStepsByEvent, ScreenValuesEvent, ScreenValuesTableParts } from './screen-values'
import type { TablePartsFor } from '../../../src/use-case/step-by-table/step-by-table'

// Spec: T-280, FR-072, FR-088, FR-156, FR-157, FR-159, FO-14, FO-16, FO-17, WC-7, WC-10, WC-11, IMPS-727, IMPS-743, IMPS-747, S-639
// Why: the events this file moves onto the shared step; the draft cells drop a draft when the settings panel is left (documentSettingsLeft) or a document replaces it.
export const SCREEN_DRAFTS_TABLE_EVENTS = [
  'baseTimeZoneChosen', 'baseChangeEntryPressed', 'baseChangeCancelPressed',
  'timeShiftAmountSettled', 'timeShiftEntryPressed', 'timeShiftLanded',
  'wholeScheduleShiftDateSettled', 'wholeScheduleShiftEntryPressed', 'wholeScheduleShiftLanded',
  'calendarDraftEdited', 'calendarApplyEntryPressed',
  'documentSettingsLeft', 'holidaySettingsWindowClosed', 'documentReplacedByOpenOrNew',
] as const satisfies readonly ScreenValuesEvent['type'][]

export type ScreenDraftsTableEvent = EventOf<(typeof SCREEN_DRAFTS_TABLE_EVENTS)[number]>

// Why: each effect leaves a cell whose source state is the held one, so the other kind never reaches here.
// A row that adds an effect here must have a held source state.
/** @purity pure */
function heldAs<S extends { readonly kind: string }, K extends S['kind']>(draft: S, kind: K): Extract<S, { readonly kind: K }> {
  if (draft.kind !== kind) throw new Error(`draft is ${draft.kind}, not ${kind}`)
  return draft as Extract<S, { readonly kind: K }>
}

/** @purity pure */
export function screenDraftsPartsOf(_tools: ScreenFileTools): TablePartsFor<ScreenValuesTableParts, ScreenDraftsTableEvent> {
  return {
    carried: {},
    effects: {
      /** @purity pure */
      issueBaseChangeCommand: (before, event) => ({ type: 'issueBaseChangeCommand', chosenRegion: heldAs(before.currentBaseTimeZoneDraftState, 'drafted').chosenRegion, chosenWay: event.chosenWay }),
      /** @purity pure */
      raiseTimeShiftQuestion: (before) => ({ type: 'raiseTimeShiftQuestion', shiftMinutes: heldAs(before.currentTimeShiftDraftState, 'amountHeld').shiftMinutes }),
      /** @purity pure */
      raiseWholeScheduleShiftQuestion: (before) => ({ type: 'raiseWholeScheduleShiftQuestion', newStartDate: heldAs(before.currentWholeScheduleShiftDraftState, 'dateHeld').newStartDate }),
      /** @purity pure */
      issueCalendarCommand: (before) => ({ type: 'issueCalendarCommand', calendarDraft: heldAs(before.currentCalendarDraftState, 'drafted').calendarDraft }),
    },
    root: {},
  }
}

/** @purity pure */
export function screenDraftHandlersOf(_tools: ScreenFileTools) {
  return {} satisfies Partial<Omit<ScreenStepsByEvent, (typeof SCREEN_DRAFTS_TABLE_EVENTS)[number]>>
}
