// File: SingleHtmlShell frame loop: holds the state of the tool windows of table T-335 (help, search panel, delay diagnostics report, resource list, holiday settings) and moves it with presses, grabs, column widths, typed words, closing and the Esc rungs.
// @unit      UF-227  (docs/spec/05-07-design.md, table T-075)
// @component SingleHtmlShell, layer Framework (table T-062)
// @purity    non-pure

import type { EscapeTarget, WindowName } from '../../entity/document-model/screen-state/screen-state'
import type { ScreenRect } from '../../entity/layout-engine/screen-regions/screen-regions'
import {
  emptySearchPanelSession,
  type isWindowStandingIn,
  type ScreenSession,
  type SearchPanelSession,
  type TableView,
  type VisibilityTable,
} from '../../use-case/advance-screen-session/advance-screen-session'
import type { HumanInput, PointerPress } from '../../adapter/input-command-translator/input-command-translator'
import {
  DEFAULT_WINDOW_PLACE,
  HOLIDAY_SETTINGS_SURFACE,
  OPENED_DELAY_DIAGNOSTICS_REPORT,
  OPENED_RESOURCE_LIST,
  delayDiagnosticsReportWithColumnWidth,
  delayDiagnosticsReportWithFilterClosed,
  delayDiagnosticsReportWithInput,
  resourceListAfterFilterChange,
  resourceListWithColumnWidth,
  resourceListWithFilterClosed,
  searchPanelAfterFilterChange,
  searchPanelWithColumnWidth,
  searchPanelWithFilterClosed,
  windowBoxAfterGrab,
  windowPlaceOf,
  type DelayDiagnosticsReportWindow,
  type HolidaySettingsWindowState,
  type ScreenPart,
  type ScreenSurface,
  type TableWindowState,
  type WindowPlace,
  type WindowShown,
} from '../../adapter/screen-renderer/screen-renderer'
import {
  delayFixTablesKeeper,
  withoutDelayFixes,
  type DelayFixTables,
} from './delay-diagnostics-report-window'
import { tableWindowReopened, type ResourceListWindow } from './resource-list-window'
import { DELAY_DIAGNOSTICS_REPORT_SURFACE, RESOURCE_LIST_SURFACE, SEARCH_PANEL_SURFACE } from './screen-session-queries'
import type { ShownTasksHold, TableViewChanges, TableViewsHeld } from './shown-tasks-hold'
import { proposalsNotIssuedSinceRun, type FixLogSource, type HeldDelayDiagnostics } from './delay-diagnostics-hold'
import { SEARCH_FILTER_ENTRY } from './shell-answers-on-entry-release'
import type { ScreenWiring } from './frame-loop'

export type WindowGrab = NonNullable<ScreenPart['windowGrab']>

// Why: only the search panel and the help have a display machine; the report and resource list windows have none (RW-1, RO-1).
/** @purity pure */
function windowDisplayKeyOf(window: WindowName): Parameters<typeof isWindowStandingIn>[1] | null {
  if (window === 'searchPanel') return 'currentSearchPanelDisplayState'
  return window === 'helpModal' ? 'currentHelpDisplayState' : null
}

/** @purity pure */
function windowShownIn(session: ScreenSession, window: WindowName): WindowShown | null {
  const display = windowDisplayKeyOf(window)
  const shown = display === null ? null : session.screen[display]
  return shown === null || shown.kind === 'hidden' ? null : shown.child.kind
}

// Spec: WB-8, WB-9, GR-24, GR-25, GR-28, SV-18
// Why: a maximized window neither moves nor resizes, and a minimized one only moves; its restore box moves with it.
/** @purity pure */
function grabbedWindowBox(grab: WindowGrab, shown: WindowShown | null, travel: { readonly dx: number; readonly dy: number }): ScreenRect | null {
  if (grab.region === 'columnBorder' || shown === null || shown === 'maximized') return null
  if (grab.region !== 'titleBand' && shown !== 'normal') return null
  return windowBoxAfterGrab(grab.region, grab.windowBox, travel, grab.range, grab.floor)
}

// Why: the windows that share the layer UZ-6: the three table windows by their tables, and Holiday Settings (WC-11).
type ToolWindow = VisibilityTable | 'holidaySettings'

export const TABLE_WINDOW_OF_SURFACE: { readonly [surface: string]: ToolWindow | undefined } = {
  [SEARCH_PANEL_SURFACE]: 'searchWindow',
  [DELAY_DIAGNOSTICS_REPORT_SURFACE]: 'delayDiagnosisReportWindow',
  [RESOURCE_LIST_SURFACE]: 'resourceListWindow',
  [HOLIDAY_SETTINGS_SURFACE]: 'holidaySettings',
}

interface WindowPlaces {
  readonly searchPanel: SearchPanelSession
  readonly helpModal: WindowPlace
  readonly delayDiagnosisReport: DelayDiagnosticsReportWindow | null
  readonly resourceList: ResourceListWindow | null
  readonly holidaySettings: HolidaySettingsWindowState | null
  readonly closedReport: DelayDiagnosticsReportWindow | null
  readonly closedResourceList: ResourceListWindow | null
  readonly closedHolidaySettings: HolidaySettingsWindowState | null
  readonly closeOnlyTitledSurface: { readonly x: number; readonly y: number } | null
  readonly tableWindowsBackToFront: readonly ToolWindow[]
}

const STARTING_WINDOW_PLACES: WindowPlaces = {
  searchPanel: emptySearchPanelSession,
  helpModal: DEFAULT_WINDOW_PLACE,
  delayDiagnosisReport: null,
  resourceList: null,
  holidaySettings: null,
  closedReport: null,
  closedResourceList: null,
  closedHolidaySettings: null,
  closeOnlyTitledSurface: null,
  tableWindowsBackToFront: ['searchWindow', 'resourceListWindow', 'delayDiagnosisReportWindow', 'holidaySettings'],
}

type ResourceListInput = ReturnType<NonNullable<ScreenWiring['readResourceListInput']>>

// Spec: RO-1, RW-1, WB-6, WB-11
// Why: a closed window is remembered for its reopening; the window opened or raised goes in front.
/** @purity pure */
function withTableWindows(
  held: WindowPlaces,
  report: DelayDiagnosticsReportWindow | null,
  resourceList: ResourceListWindow | null,
): WindowPlaces {
  const before = held.delayDiagnosisReport
  const list = held.resourceList
  const placed = {
    ...held,
    delayDiagnosisReport: report,
    resourceList,
    closedReport: report === null && before !== null ? before : held.closedReport,
    closedResourceList: resourceList === null && list !== null ? list : held.closedResourceList,
  }
  if (resourceList?.isInFront === true && list?.isInFront !== true) return withTableWindowRaised(placed, 'resourceListWindow')
  if (report?.isInFront === true && before?.isInFront !== true) return withTableWindowRaised(placed, 'delayDiagnosisReportWindow')
  return placed
}

// Spec: IMPS-726, WC-11, WB-6, WB-11
// Why: a closed window is remembered for its reopening (WB-6); the window opened or raised goes in front.
/** @purity pure */
function withHolidaySettings(held: WindowPlaces, holidaySettings: HolidaySettingsWindowState | null): WindowPlaces {
  const before = held.holidaySettings
  const closedHolidaySettings = holidaySettings === null && before !== null ? before : held.closedHolidaySettings
  const placed = { ...held, holidaySettings, closedHolidaySettings }
  return holidaySettings?.isInFront === true && before?.isInFront !== true ? withTableWindowRaised(placed, 'holidaySettings') : placed
}

/** @purity pure */
function withFrontFlag<W extends Pick<TableWindowState, 'isInFront'>>(window: W | null, isInFront: boolean): W | null {
  return window === null || window.isInFront === isInFront ? window : { ...window, isInFront }
}

/** @purity pure */
function withFrontTableWindow(held: WindowPlaces, front: ToolWindow | null): WindowPlaces {
  const delayDiagnosticsReport = withFrontFlag(held.delayDiagnosisReport, front === 'delayDiagnosisReportWindow')
  const resourceList = withFrontFlag(held.resourceList, front === 'resourceListWindow')
  const holidaySettings = withFrontFlag(held.holidaySettings, front === 'holidaySettings')
  const isKept = delayDiagnosticsReport === held.delayDiagnosisReport && resourceList === held.resourceList && holidaySettings === held.holidaySettings
  return isKept ? held : { ...held, delayDiagnosisReport: delayDiagnosticsReport, resourceList, holidaySettings }
}

// Spec: WB-11, UZ-6
// Why: the search panel carries no flag; it is in front when none of the other windows is.
/** @purity pure */
function withTableWindowRaised(held: WindowPlaces, raised: ToolWindow): WindowPlaces {
  const order = held.tableWindowsBackToFront
  const raisedOrder = order[order.length - 1] === raised ? order : [...order.filter((one) => one !== raised), raised]
  const flagged = withFrontTableWindow(held, raised)
  return raisedOrder === order ? flagged : { ...flagged, tableWindowsBackToFront: raisedOrder }
}

// Spec: WB-11, UZ-6, RW-5, RO-6
// Why: a front window closed leaves its flag to the one raised before it, which Esc then closes first (RG-16).
/** @purity pure */
function withFrontTableWindowSettled(held: WindowPlaces, isSearchPanelShownBefore: boolean, isSearchPanelShown: boolean): WindowPlaces {
  const opened = isSearchPanelShown && !isSearchPanelShownBefore ? withTableWindowRaised(held, 'searchWindow') : held
  const isOut: { readonly [W in ToolWindow]: boolean } = {
    searchWindow: isSearchPanelShown,
    delayDiagnosisReportWindow: opened.delayDiagnosisReport !== null,
    resourceListWindow: opened.resourceList !== null,
    holidaySettings: opened.holidaySettings !== null,
  }
  const front = [...opened.tableWindowsBackToFront].reverse().find((one) => isOut[one]) ?? null
  return withFrontTableWindow(opened, front)
}

// Spec: WB-11, SV-7, IN-1
// Why: raised before the places are kept, so an interrupted grab still leaves the pressed window in front.
/** @purity pure */
function windowPlacesAtPress(
  session: ScreenSession,
  held: WindowPlaces,
  on: ScreenPart | null,
  views: TableViewsHeld,
): { readonly held: WindowPlaces; readonly atPress: WindowPlaces | null } {
  const pressed = on === null ? undefined : TABLE_WINDOW_OF_SURFACE[on.part]
  const raised = pressed === undefined ? held : withTableWindowRaised(held, pressed)
  const closed = windowPlacesAfterOutsidePress(session, raised, on, views)
  return { held: closed, atPress: on?.windowGrab === undefined ? null : closed }
}

type ReportInput = ReturnType<NonNullable<ScreenWiring['readDelayDiagnosticsReportInput']>>

// Spec: WB-8, WB-9, GR-24, GR-25
/** @purity pure */
function windowPlacesAfterGrab(held: WindowPlaces, grab: WindowGrab, box: ScreenRect): WindowPlaces {
  const place = windowPlaceOf(box)
  const report = held.delayDiagnosisReport
  const list = held.resourceList
  if (grab.window === 'closeOnlyTitledSurface') return { ...held, closeOnlyTitledSurface: { x: box.x, y: box.y } }
  if (grab.window === 'searchPanel') return { ...held, searchPanel: { ...held.searchPanel, ...place } }
  if (grab.window === 'resourceList') return list === null ? held : { ...held, resourceList: { ...list, panel: { ...list.panel, ...place } } }
  if (grab.window === 'holidaySettings') return held.holidaySettings === null ? held : { ...held, holidaySettings: { ...held.holidaySettings, place } }
  if (grab.window !== 'delayDiagnosisReport') return { ...held, [grab.window]: place }
  return report === null ? held : { ...held, delayDiagnosisReport: { ...report, panel: { ...report.panel, ...place } } }
}

// Spec: SV-18, RW-9, GR-28
/** @purity pure */
function windowPlacesAfterColumnDrag(held: WindowPlaces, grab: Extract<WindowGrab, { region: 'columnBorder' }>, dx: number): WindowPlaces {
  const width = Math.min(Math.max(grab.widthAtPress + dx, grab.widthFloor), grab.widthCeiling)
  const report = held.delayDiagnosisReport
  if (grab.window === 'searchPanel') return { ...held, searchPanel: searchPanelWithColumnWidth(held.searchPanel, grab.column, width) }
  const list = held.resourceList
  if (grab.window === 'resourceList') return list === null ? held : { ...held, resourceList: resourceListWithColumnWidth(list, grab.column, width) }
  if (grab.window !== 'delayDiagnosisReport' || report === null) return held
  return { ...held, delayDiagnosisReport: delayDiagnosticsReportWithColumnWidth(report, grab.column, width) }
}

interface TypedTable<W> {
  readonly window: W | null
  readonly view: TableView
}

// Spec: RW-3, RW-8, SV-7, UN-20
/** @purity pure */
function reportWithInput(
  window: DelayDiagnosticsReportWindow | null,
  view: TableView,
  input: ReportInput | undefined,
  fixTables?: DelayFixTables,
): TypedTable<DelayDiagnosticsReportWindow> {
  return delayDiagnosticsReportWithInput(window, view, input, fixTables)
}

// Spec: RO-3, SV-7, RQ-1, UN-20
/** @purity pure */
function resourceListWithInput(window: ResourceListWindow | null, view: TableView, input: ResourceListInput | undefined): TypedTable<ResourceListWindow> {
  if (window === null || input === undefined) return { window, view }
  const typed = input.word === null ? window : { ...window, panel: { ...window.panel, word: input.word } }
  return { window: typed, view: input.changes.reduce((held, change) => resourceListAfterFilterChange(typed, held, change), view) }
}

// Spec: SV-2, SV-7, RW-3, IF-9, UN-20
// Why: the words stay on the screen; the Visibility and filter changes come back as views for editTableWindow (CM-112).
/** @purity semi-pure-mutable */
function windowPlacesAfterTyping(
  held: WindowPlaces,
  session: ScreenSession,
  screen: ScreenWiring | undefined,
  views: TableViewsHeld,
  fixTablesOf: () => DelayFixTables | undefined = () => undefined,
): { readonly places: WindowPlaces; readonly views: TableViewChanges } {
  const searchPanel = searchPanelWithTypedWord(held.searchPanel, screen?.surface)
  const reportInput = screen?.readDelayDiagnosticsReportInput?.()
  const isHeadingPressed = reportInput?.changes.some((change) => change.kind === 'shown' && change.isHeading === true) === true
  const report = reportWithInput(held.delayDiagnosisReport, views.delayDiagnosisReportWindow, reportInput, isHeadingPressed ? fixTablesOf() : undefined)
  const list = resourceListWithInput(held.resourceList, views.resourceListWindow, screen?.readResourceListInput?.())
  return {
    places: { ...held, searchPanel, delayDiagnosisReport: report.window, resourceList: list.window },
    views: { searchWindow: searchViewWithFilterChanges(searchPanel, views.searchWindow, session, screen), delayDiagnosisReportWindow: report.view, resourceListWindow: list.view },
  }
}

// Spec: WB-6, RW-1, S-451, SQ-5
/** @purity pure */
function windowReadingsOf(held: WindowPlaces, diagnostics: Pick<HeldDelayDiagnostics, 'of' | 'report' | 'drawing'> | null, drawnTaskUids: ReadonlySet<number> | null, fixTablesOf: () => DelayFixTables | undefined) {
  const window = held.delayDiagnosisReport
  const report = diagnostics?.report ?? null
  return {
    searchPanel: held.searchPanel,
    resourceList: held.resourceList,
    holidaySettings: held.holidaySettings,
    drawnTaskUids,
    windowPlaces: { helpModal: held.helpModal, closeOnlyTitledSurface: held.closeOnlyTitledSurface },
    delayDiagnosticsReport: window === null || report === null ? null : { window, report, fixTables: fixTablesOf() },
    diagnosedMarkers: diagnostics?.drawing.symbolByUid,
  }
}

// Spec: WB-6, WB-10
/** @purity pure */
function windowPlacesAfterClosing(held: WindowPlaces, session: ScreenSession): WindowPlaces {
  const isHelpHidden = session.screen.currentHelpDisplayState.kind === 'hidden'
  const isSurfaceClosed = session.screen.currentOpenSurfaceState.kind === 'closed'
  if (!isHelpHidden && !isSurfaceClosed) return held
  return {
    ...held,
    helpModal: isHelpHidden ? DEFAULT_WINDOW_PLACE : held.helpModal,
    closeOnlyTitledSurface: isSurfaceClosed ? null : held.closeOnlyTitledSurface,
  }
}

/** @purity pure */
function grabbedShown(session: ScreenSession, held: WindowPlaces, window: WindowGrab['window']): WindowShown | null {
  if (window === 'closeOnlyTitledSurface') return 'normal'
  if (window === 'delayDiagnosisReport') return held.delayDiagnosisReport?.shown ?? null
  if (window === 'resourceList') return held.resourceList?.shown ?? null
  if (window === 'holidaySettings') return held.holidaySettings?.shown ?? null
  return windowShownIn(session, window)
}

// Spec: IN-4, SV-14, RG-16, RW-1
/** @purity pure */
function windowPlacesAfterEscape(session: ScreenSession, held: WindowPlaces, level: EscapeTarget | null, views: TableViewsHeld): WindowPlaces | null {
  const report = held.delayDiagnosisReport
  if (level === 'searchPanel') {
    const closed = searchPanelWithFilterClosed(session, held.searchPanel, views.searchWindow)
    return closed === null ? null : { ...held, searchPanel: closed }
  }
  const list = held.resourceList
  if (level === 'resourceList' && list !== null) return withTableWindows(held, report, resourceListWithFilterClosed(list, views.resourceListWindow))
  if (level !== 'delayDiagnosisReport' || report === null) return null
  return withTableWindows(held, delayDiagnosticsReportWithFilterClosed(report, views.delayDiagnosisReportWindow), list)
}

// Spec: SV-7
// Why: the open filter's own IC-122 is not outside: its press closes the filter by itself on release.
/** @purity pure */
function isFilterPressedOutside(on: ScreenPart | null, surface: string, open: string | null): boolean {
  if (open === null) return false
  if (on?.part !== surface) return true
  return on.isInFilterMenu !== true && !(on.entry === SEARCH_FILTER_ENTRY && on.searchFilterColumn === open)
}

// Spec: SV-7, RW-1
/** @purity pure */
function windowPlacesAfterOutsidePress(session: ScreenSession, held: WindowPlaces, on: ScreenPart | null, views: TableViewsHeld): WindowPlaces {
  const panel = held.searchPanel
  const searchPanel = isFilterPressedOutside(on, SEARCH_PANEL_SURFACE, panel.filters.open)
    ? (searchPanelWithFilterClosed(session, panel, views.searchWindow) ?? panel)
    : panel
  const report = held.delayDiagnosisReport
  const isReportClosing = report !== null && isFilterPressedOutside(on, DELAY_DIAGNOSTICS_REPORT_SURFACE, report.panel.filters.open)
  const delayDiagnosticsReport = isReportClosing ? (delayDiagnosticsReportWithFilterClosed(report, views.delayDiagnosisReportWindow) ?? report) : report
  const list = held.resourceList
  const isListClosing = list !== null && isFilterPressedOutside(on, RESOURCE_LIST_SURFACE, list.panel.filters.open)
  const resourceList = isListClosing ? (resourceListWithFilterClosed(list, views.resourceListWindow) ?? list) : list
  if (searchPanel === panel && delayDiagnosticsReport === report && resourceList === list) return held
  return { ...held, searchPanel, delayDiagnosisReport: delayDiagnosticsReport, resourceList }
}

// Spec: TV-8, UN-20
// Why: a window closed lets its table's Schedule Filter go as an edit, whichever entry or key closed it (TV-8).
/** @purity pure */
function closedTablesOf(before: WindowPlaces, after: WindowPlaces): readonly VisibilityTable[] {
  const isReportClosed = before.delayDiagnosisReport !== null && after.delayDiagnosisReport === null
  const isListClosed = before.resourceList !== null && after.resourceList === null
  return [...(isReportClosed ? ['delayDiagnosisReportWindow' as const] : []), ...(isListClosed ? ['resourceListWindow' as const] : [])]
}

// Spec: TV-8, UN-20
/** @purity non-pure */
function closingHoldOf(read: () => WindowPlaces, write: (next: WindowPlaces) => void, letGo: (table: VisibilityTable) => void) {
  return /** @purity non-pure */ (next: WindowPlaces): void => {
    closedTablesOf(read(), next).forEach(letGo)
    write(next)
  }
}

// Spec: T-335, RO-1, RW-1, TV-8, WB-6
/** @purity non-pure */
function tableWindowsHeldIn(read: () => WindowPlaces, write: (next: WindowPlaces) => void) {
  const fixTables = delayFixTablesKeeper()
  return {
    // Spec: DX-11, DX-12, RW-16
    /** @purity non-pure */
    fixTablesNow(diagnostics: Pick<HeldDelayDiagnostics, 'of' | 'report' | 'fixLogAtRun'> | null, fixLog: FixLogSource): DelayFixTables | undefined {
      const window = read().delayDiagnosisReport
      if (diagnostics === null || window === null) return undefined
      const log = fixLog.readDelayFixLog?.() ?? []
      const tables = fixTables(diagnostics, window, log)
      return { ...tables, proposals: proposalsNotIssuedSinceRun(tables.proposals, log, diagnostics.fixLogAtRun), telling: fixLog.readDelayFixTelling?.() ?? null }
    },
    searchPanel: (): SearchPanelSession => read().searchPanel,
    holdSearchPanel: (panel: SearchPanelSession): void => write({ ...read(), searchPanel: panel }),
    report: (): DelayDiagnosticsReportWindow | null => read().delayDiagnosisReport,
    holdReport: (report: DelayDiagnosticsReportWindow | null): void => write(withTableWindows(read(), report, read().resourceList)),
    reopenedReport: (): DelayDiagnosticsReportWindow =>
      read().delayDiagnosisReport ?? { ...withoutDelayFixes(tableWindowReopened(null, read().closedReport, OPENED_DELAY_DIAGNOSTICS_REPORT)), markedRow: null },
    // Spec: RW-1, RW-19, FR-130
    // Why: the diagnosis goes on, so the fix picks and the marked row come back with the window (RW-16).
    shownReport: (): DelayDiagnosticsReportWindow => tableWindowReopened(read().delayDiagnosisReport, read().closedReport, OPENED_DELAY_DIAGNOSTICS_REPORT),
    /** @purity non-pure */
    keepMarkWithin<D extends Pick<HeldDelayDiagnostics, 'reportTaskUids'>>(diagnostics: D): D {
      const report = read().delayDiagnosisReport
      const uid = report?.markedRow?.taskUid
      if (report != null && uid !== undefined && !diagnostics.reportTaskUids.has(uid)) write(withTableWindows(read(), { ...report, markedRow: null }, read().resourceList))
      return diagnostics
    },
    resourceList: (): ResourceListWindow | null => read().resourceList,
    reopenedResourceList: (): ResourceListWindow => tableWindowReopened(read().resourceList, read().closedResourceList, OPENED_RESOURCE_LIST),
    holdResourceList: (list: ResourceListWindow | null): void => write(withTableWindows(read(), read().delayDiagnosisReport, list)),
    holidaySettings: (): HolidaySettingsWindowState | null => read().holidaySettings,
    closedHolidaySettings: (): HolidaySettingsWindowState | null => read().closedHolidaySettings,
    holdHolidaySettings: (window: HolidaySettingsWindowState | null): void => write(withHolidaySettings(read(), window)),
    raiseSearchPanel: (): void => write(withTableWindowRaised(read(), 'searchWindow')),
  }
}

// Spec: T-335, WB-6, WB-8, WB-9, SV-14, SV-18, S-419, S-451, S-455
/** @purity non-pure */
export function heldWindowsOf(shownTasks: () => Pick<ShownTasksHold, 'views' | 'letScheduleFilterGo'>) {
  let held: WindowPlaces = STARTING_WINDOW_PLACES
  let atPress: WindowPlaces | null = null
  let isSearchPanelShownBefore = false
  const hold = closingHoldOf(() => held, (next) => void (held = next), (table) => shownTasks().letScheduleFilterGo(table))
  const windowsHeld = tableWindowsHeldIn(() => held, hold)
  return {
    ...windowsHeld,
    /** @purity non-pure */
    takeTypedInput(session: ScreenSession, screen: ScreenWiring | undefined, fixTablesOf?: () => DelayFixTables | undefined): TableViewChanges {
      const typed = windowPlacesAfterTyping(held, session, screen, shownTasks().views(), fixTablesOf)
      held = typed.places
      return typed.views
    },
    /** @purity non-pure */
    readings(session: ScreenSession, diagnostics: Pick<HeldDelayDiagnostics, 'of' | 'report' | 'drawing' | 'fixLogAtRun'> | null, drawn: ReadonlySet<number> | null, fixLog: FixLogSource = {}) {
      const isSearchPanelShown = session.screen.currentSearchPanelDisplayState.kind !== 'hidden'
      held = withFrontTableWindowSettled(held, isSearchPanelShownBefore, isSearchPanelShown)
      isSearchPanelShownBefore = isSearchPanelShown
      return windowReadingsOf(held, diagnostics, drawn, () => windowsHeld.fixTablesNow(diagnostics, fixLog))
    },
    notePress: (session: ScreenSession, on: ScreenPart | null): void =>
      void ({ held, atPress } = windowPlacesAtPress(session, held, on, shownTasks().views())),
    /** @purity non-pure */
    endPress(isInterrupted: boolean): void {
      if (isInterrupted && atPress !== null) held = atPress
      atPress = null
    },
    // Spec: IN-1, WB-6
    /** @purity non-pure */
    followGrab(session: ScreenSession, input: HumanInput, press: PointerPress | null): void {
      held = windowPlacesAfterClosing(held, session)
      const grab = press?.on?.windowGrab
      if (input.kind !== 'pointer' || input.phase === 'down' || press == null || grab === undefined) return
      const travel = { dx: input.x - press.at.x, dy: input.y - press.at.y }
      if (grab.region === 'columnBorder') return void (held = windowPlacesAfterColumnDrag(held, grab, travel.dx))
      const box = grabbedWindowBox(grab, grabbedShown(session, held, grab.window), travel)
      if (box !== null) held = windowPlacesAfterGrab(held, grab, box)
    },
    // Spec: IN-4, SV-14, RG-16, WC-11
    /** @purity non-pure */
    letToolWindowsTakeEscape(session: ScreenSession, level: EscapeTarget | null): void {
      if (level === 'holidaySettings') hold(withHolidaySettings(held, null))
      const closed = windowPlacesAfterEscape(session, held, level, shownTasks().views())
      if (closed !== null) hold(closed)
    },
    isEscapeSpentByToolWindows:(session: ScreenSession, level: EscapeTarget | null): boolean =>
      windowPlacesAfterEscape(session, held, level, shownTasks().views()) !== null,
  }
}

// Spec: SV-7, IF-9
/** @purity semi-pure-mutable */
function searchViewWithFilterChanges(
  panel: SearchPanelSession,
  view: TableView,
  session: ScreenSession,
  screen: ScreenWiring | undefined,
): TableView {
  const changes = screen?.readSearchFilterChanges?.() ?? []
  return changes.reduce((held, change) => searchPanelAfterFilterChange(session, panel, held, change) ?? held, view)
}

// Spec: SV-2, SV-5
/** @purity semi-pure-mutable */
function searchPanelWithTypedWord(held: SearchPanelSession, surface: ScreenSurface | undefined): SearchPanelSession {
  const typed = surface?.readSearchWord?.() ?? null
  return typed === null ? held : { ...held, word: typed }
}
