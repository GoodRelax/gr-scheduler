// File: SingleHtmlShell frame loop: holds the places of the tool windows of table T-335 (help, search panel, delay diagnostics report, resource list, holiday settings), reads them with their display machines (T-280), and moves them with presses, grabs, column widths, typed words, closing and the Esc rungs.
// @unit      UF-227  (docs/spec/05-07-design.md, table T-075)
// @component SingleHtmlShell, layer Framework (table T-062)
// @purity    non-pure

import type { EscapeTarget, WindowName } from '../../entity/document-model/screen-state/screen-state'
import type { ScreenRect } from '../../entity/layout-engine/screen-regions/screen-regions'
import {
  emptySearchPanelSession,
  type isWindowStandingIn,
  type ScreenSession,
  type ScreenValues,
  type ScreenValuesEvent,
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
import { DELAY_DIAGNOSTICS_REPORT_SURFACE, RESOURCE_LIST_SURFACE, SEARCH_PANEL_SURFACE, type ScreenLink } from './screen-session-queries'
import type { ShownTasksHold, TableViewChanges, TableViewsHeld } from './shown-tasks-hold'
import { proposalsNotIssuedSinceRun, type FixLogSource, type HeldDelayDiagnostics } from './delay-diagnostics-hold'
import { SEARCH_FILTER_ENTRY } from './shell-answers-on-entry-release'
import type { ScreenWiring } from './frame-loop'

export type WindowGrab = NonNullable<ScreenPart['windowGrab']>

type DisplayKey = Parameters<typeof isWindowStandingIn>[1]

// Why: the search panel and the help are read from their machines here; the three windows below through windowsNow.
/** @purity pure */
function windowDisplayKeyOf(window: WindowName): DisplayKey | null {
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

// Why: the three windows read with their machines (S-451, S-545, S-639): a window its machine hides reads null.
interface WindowPlaces {
  readonly searchPanel: SearchPanelSession
  readonly helpModal: WindowPlace
  readonly delayDiagnosisReport: DelayDiagnosticsReportWindow | null
  readonly resourceList: ResourceListWindow | null
  readonly holidaySettings: HolidaySettingsWindowState | null
  readonly closeOnlyTitledSurface: { readonly x: number; readonly y: number } | null
  readonly tableWindowsBackToFront: readonly ToolWindow[]
}

type DisplayedWindow = 'delayDiagnosisReport' | 'resourceList' | 'holidaySettings'

type Placed<W> = Omit<W, 'shown'>

// Why: what the shell holds: each window's place, kept while it is hidden for its reopening (WB-6); never its display.
type HeldPlaces = Omit<WindowPlaces, DisplayedWindow> & {
  readonly delayDiagnosisReport: Placed<DelayDiagnosticsReportWindow>
  readonly resourceList: Placed<ResourceListWindow>
  readonly holidaySettings: Placed<HolidaySettingsWindowState>
}

/** @purity pure */
function placeOf<W extends { readonly shown: WindowShown }>(window: W): Placed<W> {
  const { shown: _shown, ...place } = window
  return place
}

const STARTING_PLACES: HeldPlaces = {
  searchPanel: emptySearchPanelSession,
  helpModal: DEFAULT_WINDOW_PLACE,
  delayDiagnosisReport: placeOf(OPENED_DELAY_DIAGNOSTICS_REPORT),
  resourceList: placeOf(OPENED_RESOURCE_LIST),
  holidaySettings: { isInFront: true, place: DEFAULT_WINDOW_PLACE },
  closeOnlyTitledSurface: null,
  tableWindowsBackToFront: ['searchWindow', 'resourceListWindow', 'delayDiagnosisReportWindow', 'holidaySettings'],
}

interface DisplayEvents {
  readonly opened: ScreenValuesEvent
  readonly minimizeToggled: ScreenValuesEvent
  readonly maximizeToggled: ScreenValuesEvent
  readonly closed: ScreenValuesEvent
}

const DISPLAY_OF: { readonly [W in DisplayedWindow]: { readonly key: DisplayKey; readonly events: DisplayEvents } } = {
  delayDiagnosisReport: {
    key: 'currentDelayDiagnosisReportWindowDisplayState',
    events: {
      opened: { type: 'delayDiagnosisReportWindowOpened' },
      minimizeToggled: { type: 'delayDiagnosisReportWindowMinimizeToggled' },
      maximizeToggled: { type: 'delayDiagnosisReportWindowMaximizeToggled' },
      closed: { type: 'delayDiagnosisReportWindowClosed' },
    },
  },
  resourceList: {
    key: 'currentResourceListWindowDisplayState',
    events: {
      opened: { type: 'resourceListWindowOpened' },
      minimizeToggled: { type: 'resourceListWindowMinimizeToggled' },
      maximizeToggled: { type: 'resourceListWindowMaximizeToggled' },
      closed: { type: 'resourceListWindowClosed' },
    },
  },
  holidaySettings: {
    key: 'currentHolidaySettingsWindowDisplayState',
    events: {
      opened: { type: 'holidaySettingsWindowOpened' },
      minimizeToggled: { type: 'holidaySettingsWindowMinimizeToggled' },
      maximizeToggled: { type: 'holidaySettingsWindowMaximizeToggled' },
      closed: { type: 'holidaySettingsWindowClosed' },
    },
  },
}

const DISPLAYED_WINDOWS: readonly DisplayedWindow[] = ['delayDiagnosisReport', 'resourceList', 'holidaySettings']

/** @purity pure */
function shownOf(screen: ScreenValues, key: DisplayKey): WindowShown | null {
  const display = screen[key]
  return display.kind === 'hidden' ? null : display.child.kind
}

// Spec: T-280, WB-2, WB-3, WB-5, IC-52
// Why: the events that take the machine from the display it is in to the one asked for; a toggle reaches every pair.
/** @purity pure */
function displayEventsBetween(now: WindowShown | null, wanted: WindowShown | null, events: DisplayEvents): readonly ScreenValuesEvent[] {
  if (now === wanted) return []
  if (wanted === null) return [events.closed]
  if (now === null) return [events.opened, ...displayEventsBetween('normal', wanted, events)]
  if (wanted !== 'normal') return [wanted === 'minimized' ? events.minimizeToggled : events.maximizeToggled]
  return [now === 'minimized' ? events.minimizeToggled : events.maximizeToggled]
}

interface Handed {
  readonly from: HeldPlaces
  readonly now: WindowPlaces
}

// Why: the window handed out last is handed again while its place and display stand, so the drawing keeps its identity.
/** @purity pure */
function windowNow<W extends { readonly shown: WindowShown }>(place: Placed<W>, shown: WindowShown | null, handed: W | null | undefined, handedPlace: Placed<W> | undefined): W | null {
  if (shown === null) return null
  return handed != null && handed.shown === shown && handedPlace === place ? handed : ({ ...place, shown } as W)
}

// Spec: S-451, S-545, S-639, T-280
/** @purity pure */
function windowsNow(held: HeldPlaces, screen: ScreenValues, handed: Handed | null): WindowPlaces {
  const shown = (window: DisplayedWindow): WindowShown | null => shownOf(screen, DISPLAY_OF[window].key)
  return {
    ...held,
    delayDiagnosisReport: windowNow(held.delayDiagnosisReport, shown('delayDiagnosisReport'), handed?.now.delayDiagnosisReport, handed?.from.delayDiagnosisReport),
    resourceList: windowNow(held.resourceList, shown('resourceList'), handed?.now.resourceList, handed?.from.resourceList),
    holidaySettings: windowNow(held.holidaySettings, shown('holidaySettings'), handed?.now.holidaySettings, handed?.from.holidaySettings),
  }
}

/** @purity pure */
function placeKept<W extends { readonly shown: WindowShown }>(held: Placed<W>, window: W | null, handed: W | null | undefined, handedPlace: Placed<W> | undefined): Placed<W> {
  if (window === null) return held
  return window === handed && handedPlace !== undefined ? handedPlace : placeOf(window)
}

// Spec: WB-6, S-451, S-545, S-639
// Why: a window closed keeps its place for its reopening (WB-6); its display goes to its machine as events.
/** @purity pure */
function placesOf(held: HeldPlaces, next: WindowPlaces, handed: Handed | null): HeldPlaces {
  return {
    ...next,
    delayDiagnosisReport: placeKept(held.delayDiagnosisReport, next.delayDiagnosisReport, handed?.now.delayDiagnosisReport, handed?.from.delayDiagnosisReport),
    resourceList: placeKept(held.resourceList, next.resourceList, handed?.now.resourceList, handed?.from.resourceList),
    holidaySettings: placeKept(held.holidaySettings, next.holidaySettings, handed?.now.holidaySettings, handed?.from.holidaySettings),
  }
}

// Spec: WB-6, RO-1, RW-1, WC-11
// Why: the window as remembered for its reopening; tableWindowReopened and IC-132 bring it back normal and in front.
/** @purity pure */
function rememberedOf<W extends { readonly shown: WindowShown }>(place: Placed<W>): W {
  return { ...place, shown: 'normal' } as W
}

// Spec: T-280, S-451, S-545, S-639
/** @purity non-pure */
function placesHeldWith(screen: ScreenLink) {
  let places: HeldPlaces = STARTING_PLACES
  let handed: Handed | null = null
  return {
    /** @purity non-pure */
    read(): WindowPlaces {
      const now = windowsNow(places, screen.read(), handed)
      handed = { from: places, now }
      return now
    },
    /** @purity non-pure */
    write(next: WindowPlaces): void {
      if (next === handed?.now) return
      const before = screen.read()
      places = placesOf(places, next, handed)
      for (const window of DISPLAYED_WINDOWS) {
        const { key, events } = DISPLAY_OF[window]
        displayEventsBetween(shownOf(before, key), next[window]?.shown ?? null, events).forEach(screen.send)
      }
    },
    places: (): HeldPlaces => places,
  }
}

type ResourceListInput = ReturnType<NonNullable<ScreenWiring['readResourceListInput']>>

// Spec: RO-1, RW-1, WB-6, WB-11
// Why: the window opened or raised goes in front; a window closed keeps its place in the held places.
/** @purity pure */
function withTableWindows(
  held: WindowPlaces,
  report: DelayDiagnosticsReportWindow | null,
  resourceList: ResourceListWindow | null,
): WindowPlaces {
  const before = held.delayDiagnosisReport
  const list = held.resourceList
  const placed = { ...held, delayDiagnosisReport: report, resourceList }
  if (resourceList?.isInFront === true && list?.isInFront !== true) return withTableWindowRaised(placed, 'resourceListWindow')
  if (report?.isInFront === true && before?.isInFront !== true) return withTableWindowRaised(placed, 'delayDiagnosisReportWindow')
  return placed
}

// Spec: IMPS-726, WC-11, WB-6, WB-11
// Why: the window opened or raised goes in front; a window closed keeps its place in the held places (WB-6).
/** @purity pure */
function withHolidaySettings(held: WindowPlaces, holidaySettings: HolidaySettingsWindowState | null): WindowPlaces {
  const before = held.holidaySettings
  const placed = { ...held, holidaySettings }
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

// Spec: IN-4, SV-14, RG-16, RW-1, RO-1
// Why: an open column filter alone is the windows'; with none open, the rung event closes the window in its machine.
/** @purity pure */
function windowPlacesAfterEscape(session: ScreenSession, held: WindowPlaces, level: EscapeTarget | null, views: TableViewsHeld): WindowPlaces | null {
  const report = held.delayDiagnosisReport
  if (level === 'searchPanel') {
    const closed = searchPanelWithFilterClosed(session, held.searchPanel, views.searchWindow)
    return closed === null ? null : { ...held, searchPanel: closed }
  }
  const list = held.resourceList
  if (level === 'resourceList' && list !== null) {
    const closed = resourceListWithFilterClosed(list, views.resourceListWindow)
    return closed === null ? null : { ...held, resourceList: closed }
  }
  const closed = level === 'delayDiagnosisReport' && report !== null ? delayDiagnosticsReportWithFilterClosed(report, views.delayDiagnosisReportWindow) : null
  return closed === null ? null : { ...held, delayDiagnosisReport: closed }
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

// Spec: T-335, RO-1, RW-1, TV-8, WB-6
// Why: a window closed lets its Schedule Filter go in its machine's exit (TV-8), whichever entry or key closed it.
/** @purity non-pure */
function tableWindowsHeldIn(held: ReturnType<typeof placesHeldWith>) {
  const { read, write } = held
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
      read().delayDiagnosisReport ?? { ...withoutDelayFixes(tableWindowReopened(null, rememberedOf(held.places().delayDiagnosisReport), OPENED_DELAY_DIAGNOSTICS_REPORT)), markedRow: null },
    // Spec: RW-1, RW-19, FR-130
    // Why: the diagnosis goes on, so the fix picks and the marked row come back with the window (RW-16).
    shownReport: (): DelayDiagnosticsReportWindow =>
      tableWindowReopened(read().delayDiagnosisReport, rememberedOf(held.places().delayDiagnosisReport), OPENED_DELAY_DIAGNOSTICS_REPORT),
    /** @purity non-pure */
    keepMarkWithin<D extends Pick<HeldDelayDiagnostics, 'reportTaskUids'>>(diagnostics: D): D {
      const report = read().delayDiagnosisReport
      const uid = report?.markedRow?.taskUid
      if (report != null && uid !== undefined && !diagnostics.reportTaskUids.has(uid)) write(withTableWindows(read(), { ...report, markedRow: null }, read().resourceList))
      return diagnostics
    },
    resourceList: (): ResourceListWindow | null => read().resourceList,
    reopenedResourceList: (): ResourceListWindow => tableWindowReopened(read().resourceList, rememberedOf(held.places().resourceList), OPENED_RESOURCE_LIST),
    holdResourceList: (list: ResourceListWindow | null): void => write(withTableWindows(read(), read().delayDiagnosisReport, list)),
    holidaySettings: (): HolidaySettingsWindowState | null => read().holidaySettings,
    closedHolidaySettings: (): HolidaySettingsWindowState => rememberedOf(held.places().holidaySettings),
    holdHolidaySettings: (window: HolidaySettingsWindowState | null): void => write(withHolidaySettings(read(), window)),
    raiseSearchPanel: (): void => write(withTableWindowRaised(read(), 'searchWindow')),
  }
}

// Spec: T-335, WB-6, WB-8, WB-9, SV-14, SV-18, S-419, S-451, S-455, S-545, S-639
/** @purity non-pure */
export function heldWindowsOf(shownTasks: () => Pick<ShownTasksHold, 'views'>, screen: ScreenLink) {
  const held = placesHeldWith(screen)
  const { read, write } = held
  let atPress: WindowPlaces | null = null
  let isSearchPanelShownBefore = false
  const windowsHeld = tableWindowsHeldIn(held)
  return {
    ...windowsHeld,
    /** @purity non-pure */
    takeTypedInput(session: ScreenSession, wiring: ScreenWiring | undefined, fixTablesOf?: () => DelayFixTables | undefined): TableViewChanges {
      const typed = windowPlacesAfterTyping(read(), session, wiring, shownTasks().views(), fixTablesOf)
      write(typed.places)
      return typed.views
    },
    /** @purity non-pure */
    readings(session: ScreenSession, diagnostics: Pick<HeldDelayDiagnostics, 'of' | 'report' | 'drawing' | 'fixLogAtRun'> | null, drawn: ReadonlySet<number> | null, fixLog: FixLogSource = {}) {
      const isSearchPanelShown = session.screen.currentSearchPanelDisplayState.kind !== 'hidden'
      write(withFrontTableWindowSettled(read(), isSearchPanelShownBefore, isSearchPanelShown))
      isSearchPanelShownBefore = isSearchPanelShown
      return windowReadingsOf(read(), diagnostics, drawn, () => windowsHeld.fixTablesNow(diagnostics, fixLog))
    },
    /** @purity non-pure */
    notePress(session: ScreenSession, on: ScreenPart | null): void {
      const pressed = windowPlacesAtPress(session, read(), on, shownTasks().views())
      write(pressed.held)
      atPress = pressed.atPress
    },
    /** @purity non-pure */
    endPress(isInterrupted: boolean): void {
      if (isInterrupted && atPress !== null) write(atPress)
      atPress = null
    },
    // Spec: IN-1, WB-6
    /** @purity non-pure */
    followGrab(session: ScreenSession, input: HumanInput, press: PointerPress | null): void {
      write(windowPlacesAfterClosing(read(), session))
      const grab = press?.on?.windowGrab
      if (input.kind !== 'pointer' || input.phase === 'down' || press == null || grab === undefined) return
      const travel = { dx: input.x - press.at.x, dy: input.y - press.at.y }
      if (grab.region === 'columnBorder') return write(windowPlacesAfterColumnDrag(read(), grab, travel.dx))
      const box = grabbedWindowBox(grab, grabbedShown(session, read(), grab.window), travel)
      if (box !== null) write(windowPlacesAfterGrab(read(), grab, box))
    },
    // Spec: IN-4, SV-14, RG-16, WC-11
    /** @purity non-pure */
    letToolWindowsTakeEscape(session: ScreenSession, level: EscapeTarget | null): void {
      const closed = windowPlacesAfterEscape(session, read(), level, shownTasks().views())
      if (closed !== null) write(closed)
    },
    isEscapeSpentByToolWindows:(session: ScreenSession, level: EscapeTarget | null): boolean =>
      windowPlacesAfterEscape(session, read(), level, shownTasks().views()) !== null,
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
