// S3 commit 1 only: the hand-written steps of the four draft machines before the table took them.

import type { EventOf, ScreenStep, ScreenValues, ScreenValuesEffect } from '../../../src/use-case/advance-screen-session/screen-values'
import { calendarDraftRefusalsOf } from '../../../src/use-case/advance-screen-session/calendar-draft'
import { NO_EFFECTS, unchanged } from '../../../src/use-case/step-by-table/step-by-table'

export type LegacyEventType =
  | 'baseTimeZoneChosen' | 'baseChangeEntryPressed' | 'baseChangeCancelPressed'
  | 'timeShiftAmountSettled' | 'timeShiftEntryPressed' | 'timeShiftLanded'
  | 'wholeScheduleShiftDateSettled' | 'wholeScheduleShiftEntryPressed' | 'wholeScheduleShiftLanded'
  | 'calendarDraftEdited' | 'calendarApplyEntryPressed'
  | 'documentSettingsLeft' | 'holidaySettingsWindowClosed' | 'documentReplacedByOpenOrNew'

export type LegacyEvent = EventOf<LegacyEventType>

type DraftAxes = Pick<ScreenValues, 'currentBaseTimeZoneDraftState' | 'currentTimeShiftDraftState' | 'currentWholeScheduleShiftDraftState' | 'currentCalendarDraftState'>

/** @purity pure */
function moved(values: ScreenValues, patch: Partial<ScreenValues>, effects: readonly ScreenValuesEffect[] = NO_EFFECTS): ScreenStep {
  return { state: { ...values, ...patch }, effects }
}

/** @purity pure */
function stayed(values: ScreenValues, effects: readonly ScreenValuesEffect[]): ScreenStep {
  return { state: values, effects }
}

// Why: copies of the guards the hand-written steps read (screen-values.ts SCREEN_VALUES_GUARDS).
const SCREEN_VALUES_GUARDS = {
  /** @purity pure */
  isOtherThanShownBase: (event: EventOf<'baseTimeZoneChosen'>): boolean => event.isOtherThanShownBase,
  /** @purity pure */
  isShiftZero: (event: EventOf<'timeShiftAmountSettled'>): boolean => event.shiftMinutes === 0,
  /** @purity pure */
  isNewStartDateEmpty: (event: EventOf<'wholeScheduleShiftDateSettled'>): boolean => event.newStartDate === '',
  /** @purity pure */
  hasCalendarDraftRefusal: (values: ScreenValues): boolean =>
    values.currentCalendarDraftState.kind === 'drafted' && calendarDraftRefusalsOf(values.currentCalendarDraftState.calendarDraft).length > 0,
}

/** @purity pure */
function settingsDraftsDropped(values: ScreenValues): Partial<DraftAxes> {
  return {
    ...(values.currentBaseTimeZoneDraftState.kind === 'untouched' ? {} : { currentBaseTimeZoneDraftState: { kind: 'untouched' } }),
    ...(values.currentTimeShiftDraftState.kind === 'empty' ? {} : { currentTimeShiftDraftState: { kind: 'empty' } }),
    ...(values.currentWholeScheduleShiftDraftState.kind === 'empty' ? {} : { currentWholeScheduleShiftDraftState: { kind: 'empty' } }),
  }
}

/** @purity pure */
function calendarDraftDropped(values: ScreenValues): Partial<DraftAxes> {
  return values.currentCalendarDraftState.kind === 'untouched' ? {} : { currentCalendarDraftState: { kind: 'untouched' } }
}

/** @purity pure */
function handlersOf() {
  // Spec: T-280, FR-156, FO-14
  // Why: choosing the shown base again drops the draft -- the answers show only for another time zone (X-j).
  /** @purity pure */
  function onBaseTimeZoneChosen(values: ScreenValues, event: EventOf<'baseTimeZoneChosen'>): ScreenStep {
    const held = values.currentBaseTimeZoneDraftState
    if (!SCREEN_VALUES_GUARDS.isOtherThanShownBase(event)) {
      return held.kind === 'untouched' ? unchanged(values) : moved(values, { currentBaseTimeZoneDraftState: { kind: 'untouched' } })
    }
    if (held.kind === 'drafted' && held.chosenRegion === event.chosenRegion) return unchanged(values)
    return moved(values, { currentBaseTimeZoneDraftState: { kind: 'drafted', chosenRegion: event.chosenRegion } })
  }

  // Spec: T-280, FR-156, FO-14, CM-94, CM-111, IMPS-743
  /** @purity pure */
  function onBaseChangeEntryPressed(values: ScreenValues, event: EventOf<'baseChangeEntryPressed'>): ScreenStep {
    const held = values.currentBaseTimeZoneDraftState
    if (held.kind === 'untouched') return unchanged(values)
    return moved(values, { currentBaseTimeZoneDraftState: { kind: 'untouched' } }, [
      { type: 'issueBaseChangeCommand', chosenRegion: held.chosenRegion, chosenWay: event.chosenWay },
    ])
  }

  // Spec: T-280, FR-156, FO-14
  /** @purity pure */
  function onBaseChangeCancelPressed(values: ScreenValues): ScreenStep {
    if (values.currentBaseTimeZoneDraftState.kind === 'untouched') return unchanged(values)
    return moved(values, { currentBaseTimeZoneDraftState: { kind: 'untouched' } })
  }

  // Spec: T-280, FR-157, FO-16
  /** @purity pure */
  function onTimeShiftAmountSettled(values: ScreenValues, event: EventOf<'timeShiftAmountSettled'>): ScreenStep {
    const held = values.currentTimeShiftDraftState
    if (SCREEN_VALUES_GUARDS.isShiftZero(event)) return held.kind === 'empty' ? unchanged(values) : moved(values, { currentTimeShiftDraftState: { kind: 'empty' } })
    if (held.kind === 'amountHeld' && held.shiftMinutes === event.shiftMinutes) return unchanged(values)
    return moved(values, { currentTimeShiftDraftState: { kind: 'amountHeld', shiftMinutes: event.shiftMinutes } })
  }

  // Spec: IMPS-747
  /** @purity pure */
  function onTimeShiftEntryPressed(values: ScreenValues): ScreenStep {
    const held = values.currentTimeShiftDraftState
    if (held.kind === 'empty') return unchanged(values)
    return stayed(values, [{ type: 'raiseTimeShiftQuestion', shiftMinutes: held.shiftMinutes }])
  }

  /** @purity pure */
  function onTimeShiftLanded(values: ScreenValues): ScreenStep {
    if (values.currentTimeShiftDraftState.kind === 'empty') return unchanged(values)
    return moved(values, { currentTimeShiftDraftState: { kind: 'empty' } })
  }

  // Spec: T-280, FR-159, FO-17
  /** @purity pure */
  function onWholeScheduleShiftDateSettled(values: ScreenValues, event: EventOf<'wholeScheduleShiftDateSettled'>): ScreenStep {
    const held = values.currentWholeScheduleShiftDraftState
    if (SCREEN_VALUES_GUARDS.isNewStartDateEmpty(event)) return held.kind === 'empty' ? unchanged(values) : moved(values, { currentWholeScheduleShiftDraftState: { kind: 'empty' } })
    if (held.kind === 'dateHeld' && held.newStartDate === event.newStartDate) return unchanged(values)
    return moved(values, { currentWholeScheduleShiftDraftState: { kind: 'dateHeld', newStartDate: event.newStartDate } })
  }

  // Spec: T-280, FR-159, WH-12, QN-15
  /** @purity pure */
  function onWholeScheduleShiftEntryPressed(values: ScreenValues): ScreenStep {
    const held = values.currentWholeScheduleShiftDraftState
    if (held.kind === 'empty') return unchanged(values)
    return stayed(values, [{ type: 'raiseWholeScheduleShiftQuestion', newStartDate: held.newStartDate }])
  }

  /** @purity pure */
  function onWholeScheduleShiftLanded(values: ScreenValues): ScreenStep {
    if (values.currentWholeScheduleShiftDraftState.kind === 'empty') return unchanged(values)
    return moved(values, { currentWholeScheduleShiftDraftState: { kind: 'empty' } })
  }

  // Spec: IMPS-727
  /** @purity pure */
  function onCalendarDraftEdited(values: ScreenValues, event: EventOf<'calendarDraftEdited'>): ScreenStep {
    const held = values.currentCalendarDraftState
    if (held.kind === 'drafted' && held.calendarDraft === event.calendarDraft) return unchanged(values)
    return moved(values, { currentCalendarDraftState: { kind: 'drafted', calendarDraft: event.calendarDraft } })
  }

  // Spec: T-280, FR-088, IC-138, WC-7, WC-10, CM-39, IMPS-727
  /** @purity pure */
  function onCalendarApplyEntryPressed(values: ScreenValues): ScreenStep {
    const held = values.currentCalendarDraftState
    if (held.kind === 'untouched' || SCREEN_VALUES_GUARDS.hasCalendarDraftRefusal(values)) return unchanged(values)
    return moved(values, { currentCalendarDraftState: { kind: 'untouched' } }, [
      { type: 'issueCalendarCommand', calendarDraft: held.calendarDraft },
    ])
  }

  // Spec: T-280, FR-072, FR-156
  /** @purity pure */
  function onDocumentSettingsLeft(values: ScreenValues): ScreenStep {
    const patch = settingsDraftsDropped(values)
    return Object.keys(patch).length === 0 ? unchanged(values) : moved(values, patch)
  }

  // Spec: IMPS-727, WC-11, S-639
  // Why: only the window's close drops the draft; another surface or a minimize keeps it.
  /** @purity pure */
  function onHolidaySettingsWindowClosed(values: ScreenValues): ScreenStep {
    const window = values.currentHolidaySettingsWindowDisplayState.kind === 'hidden' ? {} : { currentHolidaySettingsWindowDisplayState: { kind: 'hidden' } as const }
    const patch = { ...window, ...calendarDraftDropped(values) }
    return Object.keys(patch).length === 0 ? unchanged(values) : moved(values, patch)
  }

  /** @purity pure */
  function onDocumentReplacedByOpenOrNew(values: ScreenValues): ScreenStep {
    const patch = { ...settingsDraftsDropped(values), ...calendarDraftDropped(values) }
    return Object.keys(patch).length === 0 ? unchanged(values) : moved(values, patch)
  }

  return {
    baseTimeZoneChosen: onBaseTimeZoneChosen,
    baseChangeEntryPressed: onBaseChangeEntryPressed,
    baseChangeCancelPressed: onBaseChangeCancelPressed,
    timeShiftAmountSettled: onTimeShiftAmountSettled,
    timeShiftEntryPressed: onTimeShiftEntryPressed,
    timeShiftLanded: onTimeShiftLanded,
    wholeScheduleShiftDateSettled: onWholeScheduleShiftDateSettled,
    wholeScheduleShiftEntryPressed: onWholeScheduleShiftEntryPressed,
    wholeScheduleShiftLanded: onWholeScheduleShiftLanded,
    calendarDraftEdited: onCalendarDraftEdited,
    calendarApplyEntryPressed: onCalendarApplyEntryPressed,
    documentSettingsLeft: onDocumentSettingsLeft,
    holidaySettingsWindowClosed: onHolidaySettingsWindowClosed,
    documentReplacedByOpenOrNew: onDocumentReplacedByOpenOrNew,
  }
}

const HANDLERS = handlersOf()

/** @purity pure */
export function legacyStepDraftValues(values: ScreenValues, event: LegacyEvent): ScreenStep {
  return (HANDLERS[event.type] as (values: ScreenValues, event: LegacyEvent) => ScreenStep)(values, event)
}
