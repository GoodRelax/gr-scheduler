// S2 commit 1 only: the hand-written steps of the open surface, the watermark and the properties panel before the table took them.

import {
  stepScreenValues,
  type EventOf,
  type ScreenStep,
  type ScreenValues,
  type ScreenValuesEffect,
} from '../../../src/use-case/advance-screen-session/screen-values'
import { NO_EFFECTS, unchanged } from '../../../src/use-case/step-by-table/session-step'

type LegacyEventType =
  | 'surfaceEntryPressed' | 'surfaceRaisedByFlow' | 'flowSurfaceAnswered' | 'surfaceCloseAsked'
  | 'settingsEntryPressed' | 'propertiesOfChoiceAsked' | 'selectionMoved' | 'createdNameSettled' | 'settleKeyPressed'
  | 'watermarkEntryPressed' | 'watermarkUnlockAnswered' | 'watermarkUnlockMatched' | 'watermarkUnlockMismatched'
  | 'relayConnectionAsked' | 'relayConnectionAnswered' | 'relayAddressMatched' | 'relayAddressMismatched'
  | 'relayConnectionWithdrawn'

export type LegacyEvent = EventOf<LegacyEventType>

/** @purity pure */
const openName = (values: ScreenValues): string | null =>
  values.currentOpenSurfaceState.kind === 'open' ? values.currentOpenSurfaceState.surfaceName : null

const GUARDS = {
  /** @purity pure */
  isAnotherSurface: (values: ScreenValues, event: { readonly surfaceName: string }): boolean =>
    values.currentOpenSurfaceState.kind === 'open' && openName(values) !== event.surfaceName,
  /** @purity pure */
  isFlowAwaitingAnswer: (values: ScreenValues): boolean => (['U-56', 'U-61'] as readonly unknown[]).includes(openName(values)),
  /** @purity pure */
  isWatermarkUnlockSurface: (values: ScreenValues): boolean => openName(values) === 'U-60',
  /** @purity pure */
  isRelayConnectionSurface: (values: ScreenValues): boolean => openName(values) === 'U-69',
}

/** @purity pure */
function moved(values: ScreenValues, patch: Partial<ScreenValues>, effects: readonly ScreenValuesEffect[] = NO_EFFECTS): ScreenStep {
  return { state: { ...values, ...patch }, effects }
}

/** @purity pure */
function stayed(values: ScreenValues, effects: readonly ScreenValuesEffect[]): ScreenStep {
  return { state: values, effects }
}

/** @purity pure */
function surfaceOpenedOver(values: ScreenValues, surfaceName: string, isPressed: boolean, isAnother: boolean): ScreenStep {
  const surface = values.currentOpenSurfaceState
  if (surface.kind === 'closed') return moved(values, { currentOpenSurfaceState: { kind: 'open', surfaceName } })
  if (!isAnother) return unchanged(values)
  if (GUARDS.isFlowAwaitingAnswer(values)) {
    return isPressed ? stayed(values, [{ type: 'raiseNotice', reason: 'RS-27' }]) : unchanged(values)
  }
  return moved(values, { currentOpenSurfaceState: { kind: 'open', surfaceName } }, [
    { type: 'tellFlowSurfaceClosed', surfaceName: surface.surfaceName },
  ])
}

/** @purity pure */
function surfaceClosed(values: ScreenValues): ScreenStep {
  const surface = values.currentOpenSurfaceState
  if (surface.kind === 'closed') return unchanged(values)
  return moved(values, { currentOpenSurfaceState: { kind: 'closed' } }, [
    { type: 'tellFlowSurfaceClosed', surfaceName: surface.surfaceName },
  ])
}

/** @purity pure */
function propertiesPutAway(values: ScreenValues): ScreenStep {
  if (values.currentPropertiesPanelContentState.kind === 'hidden') return unchanged(values)
  return moved(values, { currentPropertiesPanelContentState: { kind: 'hidden' } })
}

const CLOSED: Partial<ScreenValues> = { currentOpenSurfaceState: { kind: 'closed' } }

/** @purity pure */
const closeRelayConnectionSurface = (values: ScreenValues): ScreenStep =>
  GUARDS.isRelayConnectionSurface(values) ? moved(values, CLOSED) : unchanged(values)

const HANDLERS: { readonly [T in LegacyEventType]: (values: ScreenValues, event: EventOf<T>) => ScreenStep } = {
  surfaceEntryPressed: (values, event) => surfaceOpenedOver(values, event.surfaceName, true, GUARDS.isAnotherSurface(values, event)),
  surfaceRaisedByFlow: (values, event) => surfaceOpenedOver(values, event.surfaceName, false, GUARDS.isAnotherSurface(values, event)),
  flowSurfaceAnswered: (values) =>
    values.currentOpenSurfaceState.kind === 'closed' ? unchanged(values) : moved(values, { currentOpenSurfaceState: { kind: 'closed' } }),
  surfaceCloseAsked: (values, event) => {
    if (event.target === 'helpModal') {
      return values.currentHelpDisplayState.kind === 'hidden' ? unchanged(values) : moved(values, { currentHelpDisplayState: { kind: 'hidden' } })
    }
    if (event.target === 'surface') return surfaceClosed(values)
    if (event.target === 'panel') return propertiesPutAway(values)
    return unchanged(values)
  },
  settingsEntryPressed: (values) =>
    values.currentPropertiesPanelContentState.kind === 'documentSettingsDisplayed'
      ? moved(values, { currentPropertiesPanelContentState: { kind: 'hidden' } })
      : moved(values, { currentPropertiesPanelContentState: { kind: 'documentSettingsDisplayed' } }),
  propertiesOfChoiceAsked: (values, event) =>
    moved(values, { currentPropertiesPanelContentState: { kind: 'selectionDisplayed', subject: event.subject } }),
  selectionMoved: (values, event) => {
    if (values.currentPropertiesPanelContentState.kind === 'hidden') return unchanged(values)
    const hasChoice = (event.subject?.selection?.items?.length ?? NaN) > 0 || (event.subject?.taskGroupIds?.length ?? NaN) > 0
    if (!hasChoice) return unchanged(values)
    return moved(values, { currentPropertiesPanelContentState: { kind: 'selectionDisplayed', subject: event.subject } })
  },
  createdNameSettled: (values) => {
    const effects: readonly ScreenValuesEffect[] = [{ type: 'clearSelection' }]
    if (values.currentPropertiesPanelContentState.kind === 'hidden') return stayed(values, effects)
    return moved(values, { currentPropertiesPanelContentState: { kind: 'hidden' } }, effects)
  },
  settleKeyPressed: (values, event) => {
    if (values.currentPropertiesPanelContentState.kind === 'hidden') return unchanged(values)
    if (event.hasSurfaceOrConfirmation || event.hasUnsettledEntry) return unchanged(values)
    return propertiesPutAway(values)
  },
  watermarkEntryPressed: (values) => {
    if (values.currentWatermarkDisplayState.kind === 'hidden') return moved(values, { currentWatermarkDisplayState: { kind: 'shown' } })
    return surfaceOpenedOver(values, 'U-60', true, !GUARDS.isWatermarkUnlockSurface(values))
  },
  watermarkUnlockAnswered: (values, event) => {
    if (!GUARDS.isWatermarkUnlockSurface(values)) return unchanged(values)
    return event.isProceeding ? stayed(values, [{ type: 'matchWatermarkUnlock' }]) : moved(values, CLOSED)
  },
  watermarkUnlockMatched: (values) => {
    if (values.currentWatermarkDisplayState.kind === 'hidden' || !GUARDS.isWatermarkUnlockSurface(values)) return unchanged(values)
    return moved(values, { ...CLOSED, currentWatermarkDisplayState: { kind: 'hidden' } })
  },
  watermarkUnlockMismatched: (values) =>
    GUARDS.isWatermarkUnlockSurface(values) ? stayed(values, [{ type: 'raiseNotice', reason: 'RS-41' }]) : unchanged(values),
  relayConnectionAsked: (values) => surfaceOpenedOver(values, 'U-69', true, !GUARDS.isRelayConnectionSurface(values)),
  relayConnectionAnswered: (values, event) => {
    if (!GUARDS.isRelayConnectionSurface(values)) return unchanged(values)
    return event.isProceeding ? stayed(values, [{ type: 'checkRelayAddress' }]) : moved(values, CLOSED)
  },
  relayAddressMatched: closeRelayConnectionSurface,
  relayAddressMismatched: (values) =>
    GUARDS.isRelayConnectionSurface(values) ? stayed(values, [{ type: 'raiseNotice', reason: 'RS-99' }]) : unchanged(values),
  relayConnectionWithdrawn: closeRelayConnectionSurface,
}

// Why: the old stepScreenValues wrapped every step in withDocumentSettingsLeft; documentSettingsLeft is still hand-written in commit 1.
/** @purity pure */
export function legacyStepSurfaceValues(values: ScreenValues, event: LegacyEvent): ScreenStep {
  const handler = HANDLERS[event.type] as (values: ScreenValues, event: LegacyEvent) => ScreenStep
  const step = handler(values, event)
  const isLeft = values.currentPropertiesPanelContentState.kind === 'documentSettingsDisplayed'
    && step.state.currentPropertiesPanelContentState.kind !== 'documentSettingsDisplayed'
  if (!isLeft) return step
  const left = stepScreenValues(step.state, { type: 'documentSettingsLeft' })
  if (left.state === step.state) return step
  return { state: left.state, effects: left.effects.length === 0 ? step.effects : [...step.effects, ...left.effects] }
}
