// AdvanceScreenSession -- the steps of the six window machines (search, help, delay diagnosis, its report, resource list, holiday settings).
//
// @unit      UF-299   (docs/spec/05-07-design.md, table T-075)
// @component AdvanceScreenSession, layer UseCase (table T-062)
// @purity    pure

import type { DelayDiagnosisDisplayState, EventOf, HelpDisplayShownState, ScreenFileTools, ScreenStep, ScreenStepsByEvent, ScreenValues, ScreenValuesEffect, ScreenValuesEvent, ScreenValuesTableParts, SearchPanelDisplayShownState, ToggleableWindowKey } from './screen-values'
import { type TablePartsFor, unchanged } from '../step-by-table/step-by-table'

type WindowShownKind = SearchPanelDisplayShownState['kind'] & HelpDisplayShownState['kind']

const FOCUS_SEARCH_WORD: readonly ScreenValuesEffect[] = [{ type: 'focusSearchWord' }]

const MINIMIZE_TOGGLED_TO: { readonly [K in WindowShownKind]: WindowShownKind } = {
  normal: 'minimized',
  minimized: 'normal',
  maximized: 'minimized',
}

const MAXIMIZE_TOGGLED_TO: { readonly [K in WindowShownKind]: WindowShownKind } = {
  normal: 'maximized',
  minimized: 'maximized',
  maximized: 'normal',
}

// Why: the events this file moves onto the shared step; screen-values.ts sends only these to stepByTable (empty until the file's PR).
export const SCREEN_WINDOWS_TABLE_EVENTS = [] as const satisfies readonly ScreenValuesEvent['type'][]

export type ScreenWindowsTableEvent = EventOf<(typeof SCREEN_WINDOWS_TABLE_EVENTS)[number]>

// Why: what the table cannot say for those events; the type lists exactly the parts the generated ScreenValuesTableParts needs for them.
// The parts are built from the tools (guards, shared steps), because this file reads no value of screen-values.ts.
/** @purity pure */
export function screenWindowsPartsOf(_tools: ScreenFileTools): TablePartsFor<ScreenValuesTableParts, ScreenWindowsTableEvent> {
  return { carried: {}, effects: {}, root: {} }
}

/** @purity pure */
export function screenWindowHandlersOf(tools: ScreenFileTools) {
  const { SCREEN_VALUES_INITIAL_CHILDREN, moved, stayed, windowHidden } = tools

  // Spec: T-280, SV-2
  /** @purity pure */
  function onSearchEntryPressed(values: ScreenValues): ScreenStep {
    const panel = values.currentSearchPanelDisplayState
    if (panel.kind === 'shown' && panel.child.kind !== 'minimized') return stayed(values, FOCUS_SEARCH_WORD)
    const child = SCREEN_VALUES_INITIAL_CHILDREN['searchPanelDisplayStateMachine.shown']
    return moved(values, { currentSearchPanelDisplayState: { kind: 'shown', child } }, FOCUS_SEARCH_WORD)
  }

  /** @purity pure */
  function windowDisplayToggled(
    values: ScreenValues,
    key: ToggleableWindowKey,
    toggledTo: { readonly [K in WindowShownKind]: WindowShownKind },
  ): ScreenStep {
    const display = values[key]
    if (display.kind === 'hidden') return unchanged(values)
    const child = { kind: toggledTo[display.child.kind] }
    return moved(values, { [key]: { kind: 'shown', child } } as Partial<ScreenValues>)
  }

  // Spec: T-280, SJ-3
  /** @purity pure */
  function onSearchHitJumped(values: ScreenValues): ScreenStep {
    const panel = values.currentSearchPanelDisplayState
    if (panel.kind === 'hidden' || panel.child.kind !== 'maximized') return unchanged(values)
    const child = SCREEN_VALUES_INITIAL_CHILDREN['searchPanelDisplayStateMachine.shown']
    return moved(values, { currentSearchPanelDisplayState: { kind: 'shown', child } })
  }

  // Spec: T-280, FR-036, FR-038, WB-1, IMPS-1189, HN-5
  /** @purity pure */
  function onHelpEntryPressed(values: ScreenValues): ScreenStep {
    const help = values.currentHelpDisplayState
    const child = SCREEN_VALUES_INITIAL_CHILDREN['helpDisplayStateMachine.shown']
    if (help.kind === 'hidden') {
      const seeded = { currentHelpDisplayState: { kind: 'shown', child }, helpLanguage: values.screenLanguage } as const
      return moved(values, seeded, [{ type: 'seedHelpLanguage' }])
    }
    if (help.child.kind !== 'minimized') return unchanged(values)
    return moved(values, { currentHelpDisplayState: { kind: 'shown', child } })
  }

  // Spec: T-280, RW-1, RO-1, IC-62, WC-11, IC-132, WB-5
  /** @purity pure */
  function windowOpened(values: ScreenValues, key: ToggleableWindowKey): ScreenStep {
    const display = values[key]
    if (display.kind === 'shown' && display.child.kind !== 'minimized') return unchanged(values)
    return moved(values, { [key]: { kind: 'shown', child: { kind: 'normal' } } } as Partial<ScreenValues>)
  }

  // Spec: T-280, S-445, FR-130, IMPS-612, IMPS-554, IMPS-557
  /** @purity pure */
  function delayDiagnosisShownAs(values: ScreenValues, kind: DelayDiagnosisDisplayState['kind']): ScreenStep {
    if (values.currentDelayDiagnosisDisplayState.kind === kind) return unchanged(values)
    return moved(values, { currentDelayDiagnosisDisplayState: { kind } })
  }

  return {
    searchEntryPressed: onSearchEntryPressed,
    searchPanelMinimizeToggled: (values) => windowDisplayToggled(values, 'currentSearchPanelDisplayState', MINIMIZE_TOGGLED_TO),
    searchPanelMaximizeToggled: (values) => windowDisplayToggled(values, 'currentSearchPanelDisplayState', MAXIMIZE_TOGGLED_TO),
    searchPanelClosePressed: (values) => windowHidden(values, 'currentSearchPanelDisplayState'),
    searchHitJumped: onSearchHitJumped,
    helpEntryPressed: onHelpEntryPressed,
    helpMinimizeToggled: (values) => windowDisplayToggled(values, 'currentHelpDisplayState', MINIMIZE_TOGGLED_TO),
    helpMaximizeToggled: (values) => windowDisplayToggled(values, 'currentHelpDisplayState', MAXIMIZE_TOGGLED_TO),
    delayDiagnosisRunAsked: (values) => delayDiagnosisShownAs(values, 'shown'),
    delayDiagnosisEnded: (values) => delayDiagnosisShownAs(values, 'hidden'),
    delayDiagnosisReportWindowOpened: (values) => windowOpened(values, 'currentDelayDiagnosisReportWindowDisplayState'),
    delayDiagnosisReportWindowMinimizeToggled: (values) => windowDisplayToggled(values, 'currentDelayDiagnosisReportWindowDisplayState', MINIMIZE_TOGGLED_TO),
    delayDiagnosisReportWindowMaximizeToggled: (values) => windowDisplayToggled(values, 'currentDelayDiagnosisReportWindowDisplayState', MAXIMIZE_TOGGLED_TO),
    delayDiagnosisReportWindowClosed: (values) => windowHidden(values, 'currentDelayDiagnosisReportWindowDisplayState'),
    resourceListWindowOpened: (values) => windowOpened(values, 'currentResourceListWindowDisplayState'),
    resourceListWindowMinimizeToggled: (values) => windowDisplayToggled(values, 'currentResourceListWindowDisplayState', MINIMIZE_TOGGLED_TO),
    resourceListWindowMaximizeToggled: (values) => windowDisplayToggled(values, 'currentResourceListWindowDisplayState', MAXIMIZE_TOGGLED_TO),
    resourceListWindowClosed: (values) => windowHidden(values, 'currentResourceListWindowDisplayState'),
    holidaySettingsWindowOpened: (values) => windowOpened(values, 'currentHolidaySettingsWindowDisplayState'),
    holidaySettingsWindowMinimizeToggled: (values) => windowDisplayToggled(values, 'currentHolidaySettingsWindowDisplayState', MINIMIZE_TOGGLED_TO),
    holidaySettingsWindowMaximizeToggled: (values) => windowDisplayToggled(values, 'currentHolidaySettingsWindowDisplayState', MAXIMIZE_TOGGLED_TO),
  } satisfies Partial<ScreenStepsByEvent>
}
