// AdvanceScreenSession -- the steps of the six window machines (search, help, delay diagnosis, its report, resource list, holiday settings).
//
// @unit      UF-299   (docs/spec/05-07-design.md, table T-075)
// @component AdvanceScreenSession, layer UseCase (table T-062)
// @purity    pure

import type { EventOf, ScreenFileTools, ScreenValues, ScreenStepsByEvent, ScreenValuesEvent, ScreenValuesTableParts } from './screen-values'
import type { TablePartsFor } from '../step-by-table/step-by-table'

// Why: the events this file moves onto the shared step; screen-values.ts sends only these to stepByTable.
export const SCREEN_WINDOWS_TABLE_EVENTS = [
  'searchEntryPressed',
  'searchPanelMinimizeToggled',
  'searchPanelMaximizeToggled',
  'searchPanelClosePressed',
  'searchHitJumped',
  'helpEntryPressed',
  'helpMinimizeToggled',
  'helpMaximizeToggled',
  'delayDiagnosisRunAsked',
  'delayDiagnosisEnded',
  'delayDiagnosisReportWindowOpened',
  'delayDiagnosisReportWindowMinimizeToggled',
  'delayDiagnosisReportWindowMaximizeToggled',
  'delayDiagnosisReportWindowClosed',
  'resourceListWindowOpened',
  'resourceListWindowMinimizeToggled',
  'resourceListWindowMaximizeToggled',
  'resourceListWindowClosed',
  'holidaySettingsWindowOpened',
  'holidaySettingsWindowMinimizeToggled',
  'holidaySettingsWindowMaximizeToggled',
] as const satisfies readonly ScreenValuesEvent['type'][]

export type ScreenWindowsTableEvent = EventOf<(typeof SCREEN_WINDOWS_TABLE_EVENTS)[number]>

// Why: the table says every window cell; only the root cell of helpEntryPressed needs a part, which copies the screen language into the help language (S-434).
export const SCREEN_WINDOWS_PARTS: TablePartsFor<ScreenValuesTableParts, ScreenWindowsTableEvent> = {
  carried: {},
  effects: {},
  root: { helpEntryPressed: (_branch: unknown, before: ScreenValues) => ({ helpLanguage: before.screenLanguage }) },
}

/** @purity pure */
export function screenWindowHandlersOf(_tools: ScreenFileTools) {
  return {} satisfies Partial<ScreenStepsByEvent>
}
