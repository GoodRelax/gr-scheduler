// AdvanceScreenSession -- the open surface, the watermark and the properties panel: the parts their table steps need, and the Esc step.
//
// @unit      UF-300   (docs/spec/05-07-design.md, table T-075)
// @component AdvanceScreenSession, layer UseCase (table T-062)
// @purity    pure

import type { EventOf, ScreenFileTools, ScreenStep, ScreenStepsByEvent, ScreenValues, ScreenValuesEvent, ScreenValuesTableParts } from './screen-values'
import { type TablePartsFor, unchanged } from '../../../src/use-case/step-by-table/step-by-table'
import { SURFACE_OPENED_BY, TEXT_ENTRY_EVENT_TYPES } from './text-entry-surfaces'

// Spec: SF-12, T-280, IMPS-82, IMPS-83, IMPS-84, IMPS-85, IMPS-86, IMPS-93, IMPS-94, IMPS-95, IMPS-96, IMPS-1877, IMPS-1910, IMPS-1911
// Why: the events this file moves onto the shared step; escapePressed stays hand-written until S6 (CR-928 5.5).
export const SCREEN_SURFACES_TABLE_EVENTS = [
  'surfaceEntryPressed', 'surfaceRaisedByFlow', 'flowSurfaceAnswered', 'surfaceCloseAsked',
  'settingsEntryPressed', 'propertiesOfChoiceAsked', 'selectionMoved', 'createdNameSettled', 'settleKeyPressed',
  ...TEXT_ENTRY_EVENT_TYPES,
] as const satisfies readonly ScreenValuesEvent['type'][]

export type ScreenSurfacesTableEvent = EventOf<(typeof SCREEN_SURFACES_TABLE_EVENTS)[number]>

// Why: every cell that reads it leaves or stays in `open`, so the closed answer is never used.
/** @purity pure */
function surfaceNameBefore(values: ScreenValues): string {
  const surface = values.currentOpenSurfaceState
  return surface.kind === 'open' ? surface.surfaceName : ''
}

// Spec: IMPS-1162, SF-15, SF-16
// Why: a refused entrance over a surface awaiting its answer keeps the open surface (RS-27); an answer on the open surface keeps it too.
/** @purity pure */
export function screenSurfacesPartsOf(tools: ScreenFileTools): TablePartsFor<ScreenValuesTableParts, ScreenSurfacesTableEvent> {
  const { SCREEN_VALUES_GUARDS } = tools
  return {
    carried: {
      /** @purity pure */
      'openSurfaceStateMachine.open': (values, event) => {
        const asked = SURFACE_OPENED_BY[event.type] ?? ('surfaceName' in event ? event.surfaceName : null)
        // Why: isFlowAwaitingAnswer is the guard of the open -> open rows that raise RS-27 (surfaceEntryPressed, watermarkEntryPressed, relayConnectionAsked).
        const isKept = asked === null || SCREEN_VALUES_GUARDS.isFlowAwaitingAnswer(values)
        return { surfaceName: isKept ? surfaceNameBefore(values) : asked }
      },
    },
    effects: {
      /** @purity pure */
      tellFlowSurfaceClosed: (values) => ({ type: 'tellFlowSurfaceClosed', surfaceName: surfaceNameBefore(values) }),
    },
    root: {},
  }
}

/** @purity pure */
export function screenSurfaceHandlersOf(tools: ScreenFileTools) {
  const { SCREEN_VALUES_GUARDS, moved, windowRungConsumed, disarmed, dualCursorCleared, tooltipDismissed } = tools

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

  return {
    escapePressed: onEscapePressed,
  } satisfies Partial<Omit<ScreenStepsByEvent, (typeof SCREEN_SURFACES_TABLE_EVENTS)[number]>>
}
