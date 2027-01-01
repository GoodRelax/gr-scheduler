// File: ScreenState: The values the screen uses that the document does not keep.
// @unit      UF-59   (docs/spec/05-07-design.md, table T-075)
// @component ScreenState, layer documentModel (table T-062)
// @purity    pure
// @publishes table T-064 row PI-36


// Why: the actual a step took off a task (switchTaskToNextProgressStatus.actualToRestore); an absent key is a column the task did not hold.
export interface RememberedActual {
  readonly actualStart?: string
  readonly actualFinish?: string
  readonly actualStop?: string
}

// Why: the words of escapePressed.rung that RG-16 names: the three table windows (T-353), the help and Holiday Settings.
// Trap: these are the screen's words (state-machines.json), not the tableWindows keys of the document
// (searchWindow, delayDiagnosisReportWindow, resourceListWindow); the screen words move when that manuscript does.
export type WindowName = 'searchWindow' | 'delayDiagnosisReport' | 'resourceList' | 'holidaySettings' | 'helpWindow'

export type EscapeTarget =
  | 'notification'
  | 'textEntry'
  | 'confirmation'
  | 'surface'
  | 'gesture'
  | WindowName
  | 'propertiesPanel'
  | 'armed'
  | 'selection'
  | 'dualCursorMode'
  | 'reportTooltip'
  | 'tooltip'
  | 'fullScreen'

export type DualCursorSide = 'cursorA' | 'cursorB'

export interface WindowStanding {
  readonly isSearchWindowStanding?: boolean
  readonly isHelpStanding?: boolean
  readonly isDelayDiagnosisReportStanding?: boolean
  readonly isResourceListStanding?: boolean
  readonly isHolidaySettingsStanding?: boolean
  readonly focusedWindow?: WindowName | null
  // Why: RW-5, RO-6, WC-11 -- the three table windows and Holiday Settings share UZ-6; the one opened later is in front.
  readonly isDelayDiagnosisReportInFront?: boolean
  readonly isResourceListInFront?: boolean
  readonly isHolidaySettingsInFront?: boolean
}

// Trap: an optional member's level must be reckoned once, by the holder of that value;
// a second caller that cannot see it answers the next level down and spends two levels.
export interface EscapeContext extends WindowStanding {
  readonly isNotificationStanding?: boolean
  readonly isTextEntryUnsettled: boolean
  readonly isSurfaceOpen: boolean
  readonly isDragInProgress: boolean
  readonly isFocusInPropertiesPanel?: boolean
  readonly isArmed: boolean
  readonly isSelectionStanding?: boolean
  readonly isDualCursorMode: boolean
  readonly isConfirmationStanding?: boolean
  readonly isPropertiesPanelOpen?: boolean
  readonly isReportTooltipStanding?: boolean
  readonly isTooltipStanding?: boolean
  readonly isFullScreen?: boolean
}

// Spec: T-337, RW-5, RO-6, UZ-6, WC-11
// Why: each window says only whether it is in front, so one that is not falls behind the others.
/** @purity pure */
function windowsFrontToBack(standing: WindowStanding): readonly WindowName[] {
  const reportAndSearch: readonly WindowName[] =
    standing.isDelayDiagnosisReportInFront === true
      ? ['delayDiagnosisReport', 'searchWindow']
      : ['searchWindow', 'delayDiagnosisReport']
  const tableWindows: readonly WindowName[] =
    standing.isResourceListInFront === true ? ['resourceList', ...reportAndSearch] : [...reportAndSearch, 'resourceList']
  const sharedLayer: readonly WindowName[] =
    standing.isHolidaySettingsInFront === true ? ['holidaySettings', ...tableWindows] : [...tableWindows, 'holidaySettings']
  return [...sharedLayer, 'helpWindow']
}

/** @purity pure */
function isWindowStanding(standing: WindowStanding, window: WindowName): boolean {
  switch (window) {
    case 'searchWindow':
      return standing.isSearchWindowStanding === true
    case 'helpWindow':
      return standing.isHelpStanding === true
    case 'delayDiagnosisReport':
      return standing.isDelayDiagnosisReportStanding === true
    case 'resourceList':
      return standing.isResourceListStanding === true
    case 'holidaySettings':
      return standing.isHolidaySettingsStanding === true
  }
}

// Spec: IN-4, RG-16, T-337
// Why: one Esc closes one window: the focused one first, otherwise the front-most of table T-337.
/** @purity pure */
export function windowClosedByEscape(standing: WindowStanding): WindowName | null {
  const focused = standing.focusedWindow ?? null
  if (focused !== null && isWindowStanding(standing, focused)) return focused
  return windowsFrontToBack(standing).find((window) => isWindowStanding(standing, window)) ?? null
}

// Spec: IN-4, T-283, SK-8, IMPS-1834, IMPS-1842
/** @purity pure */
export function escapeTarget(context: EscapeContext): EscapeTarget | null {
  if (context.isNotificationStanding === true) return 'notification'
  if (context.isTextEntryUnsettled) return 'textEntry'
  if (context.isConfirmationStanding === true) return 'confirmation'
  if (context.isSurfaceOpen) return 'surface'
  if (context.isDragInProgress) return 'gesture'
  if (context.isReportTooltipStanding) return 'reportTooltip'
  // Why: a focused panel field is nearer to the person than any window, so its rung answers the Esc first (IN-4).
  const window = context.isFocusInPropertiesPanel === true ? null : windowClosedByEscape(context)
  if (window !== null) return window
  if (context.isPropertiesPanelOpen === true) return 'propertiesPanel'
  if (context.isArmed) return 'armed'
  if (context.isSelectionStanding === true) return 'selection'
  if (context.isDualCursorMode) return 'dualCursorMode'
  if (context.isTooltipStanding === true) return 'tooltip'
  // Why: full screen is the outermost state; leaving it while something nearer stands would cancel the wrong thing (IN-4).
  if (context.isFullScreen === true) return 'fullScreen'
  return null
}

// <generated -- do not edit by hand>
// Single source of truth:
//   docs/spec/_source/settings.json (table T-333)
// Rebuild: npm run gen   ||   npm run gen:check fails on drift.
// Spec: T-333, FR-151
export const NOT_STORED_SEARCH_WINDOW_FONT_SIZES: {
  readonly 'S-430': number
  readonly 'S-431': number
  readonly 'S-432': number
} = {
  'S-430': 9,
  'S-431': 10,
  'S-432': 12,
}
// </generated>
