// AdvanceScreenSession -- the steps of the open surface, the watermark and the properties panel, with Esc and the surface close.
//
// @unit      UF-300   (docs/spec/05-07-design.md, table T-075)
// @component AdvanceScreenSession, layer UseCase (table T-062)
// @purity    pure

import type { EventOf, ScreenFileTools, ScreenStep, ScreenStepsByEvent, ScreenValues, ScreenValuesEffect, ScreenValuesEvent, ScreenValuesTableParts } from './screen-values'
import { type TablePartsFor, unchanged } from '../step-by-table/step-by-table'

// Why: the events this file moves onto the shared step; screen-values.ts sends only these to stepByTable (empty until the file's PR).
export const SCREEN_SURFACES_TABLE_EVENTS = [] as const satisfies readonly ScreenValuesEvent['type'][]

export type ScreenSurfacesTableEvent = EventOf<(typeof SCREEN_SURFACES_TABLE_EVENTS)[number]>

// Why: what the table cannot say for those events; the type lists exactly the parts the generated ScreenValuesTableParts needs for them.
// The parts are built from the tools (guards, shared steps), because this file reads no value of screen-values.ts.
/** @purity pure */
export function screenSurfacesPartsOf(_tools: ScreenFileTools): TablePartsFor<ScreenValuesTableParts, ScreenSurfacesTableEvent> {
  return { carried: {}, effects: {}, root: {} }
}

/** @purity pure */
export function screenSurfaceHandlersOf(tools: ScreenFileTools) {
  const { SCREEN_VALUES_GUARDS, moved, stayed, surfaceOpenedOver, windowHidden, windowRungConsumed, disarmed, dualCursorCleared, tooltipDismissed } = tools

  /** @purity pure */
  function onSurfaceOpened(
    values: ScreenValues,
    event: EventOf<'surfaceEntryPressed'> | EventOf<'surfaceRaisedByFlow'>,
  ): ScreenStep {
    const isAnother = SCREEN_VALUES_GUARDS.isAnotherSurface(values, event)
    return surfaceOpenedOver(values, event.surfaceName, event.type === 'surfaceEntryPressed', isAnother)
  }

  // Why: no tellFlowSurfaceClosed; the answer already reached the file-flow region (OP-3, FR-022).
  /** @purity pure */
  function onFlowSurfaceAnswered(values: ScreenValues): ScreenStep {
    if (values.currentOpenSurfaceState.kind === 'closed') return unchanged(values)
    return moved(values, { currentOpenSurfaceState: { kind: 'closed' } })
  }

  /** @purity pure */
  function surfaceClosed(values: ScreenValues): ScreenStep {
    const surface = values.currentOpenSurfaceState
    if (surface.kind === 'closed') return unchanged(values)
    return moved(values, { currentOpenSurfaceState: { kind: 'closed' } }, [
      { type: 'tellFlowSurfaceClosed', surfaceName: surface.surfaceName },
    ])
  }

  // Spec: IMPS-97
  /** @purity pure */
  function propertiesPutAway(values: ScreenValues): ScreenStep {
    if (values.currentPropertiesPanelContentState.kind === 'hidden') return unchanged(values)
    return moved(values, { currentPropertiesPanelContentState: { kind: 'hidden' } })
  }

  /** @purity pure */
  function onSurfaceCloseAsked(values: ScreenValues, event: EventOf<'surfaceCloseAsked'>): ScreenStep {
    if (SCREEN_VALUES_GUARDS.isHelpTarget(event)) return windowHidden(values, 'currentHelpDisplayState')
    if (SCREEN_VALUES_GUARDS.isSurfaceTarget(event)) return surfaceClosed(values)
    if (SCREEN_VALUES_GUARDS.isPanelTarget(event)) return propertiesPutAway(values)
    return unchanged(values)
  }

  // Spec: T-280, IN-4, RG-16, IMPS-1498, IMPS-1867
  /** @purity pure */
  function onEscapePressed(values: ScreenValues, event: EventOf<'escapePressed'>): ScreenStep {
    if (SCREEN_VALUES_GUARDS.isRungSearchPanel(event)) return windowRungConsumed(values, 'currentSearchPanelDisplayState')
    if (SCREEN_VALUES_GUARDS.isRungSurface(event)) return surfaceClosed(values)
    if (SCREEN_VALUES_GUARDS.isRungPropertiesPanel(event)) return propertiesPutAway(values)
    if (SCREEN_VALUES_GUARDS.isRungHelp(event)) return windowRungConsumed(values, 'currentHelpDisplayState')
    if (SCREEN_VALUES_GUARDS.isRungDelayDiagnosisReport(event)) return windowRungConsumed(values, 'currentDelayDiagnosisReportWindowDisplayState')
    if (SCREEN_VALUES_GUARDS.isRungResourceList(event)) return windowRungConsumed(values, 'currentResourceListWindowDisplayState')
    if (SCREEN_VALUES_GUARDS.isRungArmed(event)) return disarmed(values)
    if (SCREEN_VALUES_GUARDS.isRungDualCursor(event)) return dualCursorCleared(values)
    if (SCREEN_VALUES_GUARDS.isRungTooltip(event)) return tooltipDismissed(values)
    return unchanged(values)
  }

  // Spec: IMPS-82, IMPS-83, IMPS-84, IMPS-85
  /** @purity pure */
  function onSettingsEntryPressed(values: ScreenValues): ScreenStep {
    const properties = values.currentPropertiesPanelContentState
    if (properties.kind === 'documentSettingsDisplayed') {
      return moved(values, { currentPropertiesPanelContentState: { kind: 'hidden' } })
    }
    return moved(values, { currentPropertiesPanelContentState: { kind: 'documentSettingsDisplayed' } })
  }

  // Spec: IMPS-94
  /** @purity pure */
  function onPropertiesOfChoiceAsked(
    values: ScreenValues,
    event: EventOf<'propertiesOfChoiceAsked'>,
  ): ScreenStep {
    return moved(values, { currentPropertiesPanelContentState: { kind: 'selectionDisplayed', subject: event.subject } })
  }

  // Spec: IMPS-96, IMPS-86, IMPS-93, IMPS-95
  /** @purity pure */
  function onSelectionMoved(values: ScreenValues, event: EventOf<'selectionMoved'>): ScreenStep {
    if (values.currentPropertiesPanelContentState.kind === 'hidden') return unchanged(values)
    if (!SCREEN_VALUES_GUARDS.hasChoice(event)) return unchanged(values)
    return moved(values, { currentPropertiesPanelContentState: { kind: 'selectionDisplayed', subject: event.subject } })
  }

  // Spec: IMPS-1910, IMPS-1911
  /** @purity pure */
  function onCreatedNameSettled(values: ScreenValues): ScreenStep {
    const effects: readonly ScreenValuesEffect[] = [{ type: 'clearSelection' }]
    if (values.currentPropertiesPanelContentState.kind === 'hidden') return stayed(values, effects)
    return moved(values, { currentPropertiesPanelContentState: { kind: 'hidden' } }, effects)
  }

  // Spec: IMPS-1877
  /** @purity pure */
  function onSettleKeyPressed(values: ScreenValues, event: EventOf<'settleKeyPressed'>): ScreenStep {
    if (values.currentPropertiesPanelContentState.kind === 'hidden') return unchanged(values)
    if (SCREEN_VALUES_GUARDS.hasSurfaceOrConfirmation(event) || SCREEN_VALUES_GUARDS.hasUnsettledEntry(event)) {
      return unchanged(values)
    }
    return propertiesPutAway(values)
  }

  return {
    surfaceEntryPressed: onSurfaceOpened,
    surfaceRaisedByFlow: onSurfaceOpened,
    flowSurfaceAnswered: onFlowSurfaceAnswered,
    surfaceCloseAsked: onSurfaceCloseAsked,
    escapePressed: onEscapePressed,
    settingsEntryPressed: onSettingsEntryPressed,
    propertiesOfChoiceAsked: onPropertiesOfChoiceAsked,
    selectionMoved: onSelectionMoved,
    createdNameSettled: onCreatedNameSettled,
    settleKeyPressed: onSettleKeyPressed,
  } satisfies Partial<ScreenStepsByEvent>
}
