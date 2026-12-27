// File: ScreenRenderer: moves the places and the display of the tool windows of table T-335 with presses, grabs, column widths, closing, the Esc rungs and presses outside, and names the surfaces of the tool windows and panels.
// @unit      UF-285  (docs/spec/05-07-design.md, table T-075)
// @component ScreenRenderer, layer Adapter (table T-062)
// @purity    pure

import type { ScreenRect } from '../../entity/layout-engine/screen-regions/screen-regions'
import type {
  EscapeTarget,
  isToolWindowOpenIn,
  ScreenSession,
  ScreenValues,
  ScreenValuesEvent,
  SearchWindowSession,
  TableViewsHeld,
  VisibilityTable,
  WindowName,
} from '../../use-case/advance-screen-session/advance-screen-session'
import iconRoster from './icon-roster.json'
import {
  delayDiagnosisReportWithColumnWidth,
  delayDiagnosisReportWithFilterClosed,
  type DelayDiagnosisReportWindow,
} from './delay-diagnosis-report'
import type { HolidaySettingsWindowState } from './holiday-settings'
import { resourceListWithColumnWidth, resourceListWithFilterClosed } from './resource-list'
import type { IconId } from './screen-renderer'
import type { ScreenPart, WindowGrab } from './screen-surface'
import { searchWindowWithColumnWidth, searchWindowWithFilterClosed } from './search-window'
import type { TableWindowState } from './table-window'
import { DEFAULT_WINDOW_PLACE, windowBoxAfterGrab, windowPlaceOf, type WindowPlace, type WindowSizeMode } from './window-box'

export const DELAY_DIAGNOSIS_REPORT_SURFACE = 'Delay Diagnosis Report'

export const RESOURCE_LIST_SURFACE = iconRoster.uiPartNames['U-49']

export const PROPERTIES_PANEL_SURFACE = 'Properties Panel'

export const SEARCH_WINDOW_SURFACE = 'Search Window'

type DisplayKey = Parameters<typeof isToolWindowOpenIn>[1]

/** @purity pure */
function windowDisplayKeyOf(window: WindowName): DisplayKey | null {
  if (window === 'searchWindow') return 'currentSearchWindowDisplayState'
  return window === 'helpWindow' ? 'currentHelpDisplayState' : null
}

/** @purity pure */
function windowSizeModeIn(session: ScreenSession, window: WindowName): WindowSizeMode | null {
  const display = windowDisplayKeyOf(window)
  const shown = display === null ? null : session.screen[display]
  return shown === null || shown.kind === 'hidden' ? null : shown.child.kind
}

// Spec: WB-8, WB-9, GR-24, GR-25, GR-28, SV-18
// Why: a maximized window neither moves nor resizes, and a minimized one only moves; its restore box moves with it.
/** @purity pure */
export function grabbedWindowBox(grab: WindowGrab, shown: WindowSizeMode | null, travel: { readonly dx: number; readonly dy: number }): ScreenRect | null {
  if (grab.region === 'columnBorder' || shown === null || shown === 'maximized') return null
  if (grab.region !== 'titleBand' && shown !== 'normal') return null
  return windowBoxAfterGrab(grab.region, grab.windowBox, travel, grab.range, grab.floor)
}

// Why: the windows that share the layer UZ-6: the three table windows by their tables, and Holiday Settings (WC-11).
export type ToolWindow = VisibilityTable | 'holidaySettings'

// Why: the three windows read with their machines (S-451, S-545, S-639): a window its machine hides reads null.
export interface WindowPlaces {
  readonly searchWindow: SearchWindowSession
  readonly helpWindow: WindowPlace
  readonly delayDiagnosisReport: DelayDiagnosisReportWindow | null
  readonly resourceList: TableWindowState | null
  readonly holidaySettings: HolidaySettingsWindowState | null
  readonly closeOnlyTitledSurface: { readonly x: number; readonly y: number } | null
  readonly tableWindowsBackToFront: readonly ToolWindow[]
}

type DisplayedWindow = 'delayDiagnosisReport' | 'resourceList' | 'holidaySettings'

type Placed<W> = Omit<W, 'shown'>

// Why: what the shell holds: each window's place, kept while it is hidden for its reopening (WB-6); never its display.
export type HeldPlaces = Omit<WindowPlaces, DisplayedWindow> & {
  readonly delayDiagnosisReport: Placed<DelayDiagnosisReportWindow>
  readonly resourceList: Placed<TableWindowState>
  readonly holidaySettings: Placed<HolidaySettingsWindowState>
}

/** @purity pure */
export function placeOf<W extends { readonly shown: WindowSizeMode }>(window: W): Placed<W> {
  const { shown: _shown, ...place } = window
  return place
}

interface DisplayEvents {
  readonly opened: ScreenValuesEvent
  readonly minimizeToggled: ScreenValuesEvent
  readonly maximizeToggled: ScreenValuesEvent
  readonly closed: ScreenValuesEvent
}

export const DISPLAY_OF: { readonly [W in DisplayedWindow]: { readonly key: DisplayKey; readonly events: DisplayEvents } } = {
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

export const DISPLAYED_WINDOWS: readonly DisplayedWindow[] = ['delayDiagnosisReport', 'resourceList', 'holidaySettings']

/** @purity pure */
export function shownOf(screen: ScreenValues, key: DisplayKey): WindowSizeMode | null {
  const display = screen[key]
  return display.kind === 'hidden' ? null : display.child.kind
}

// Spec: T-280, WB-2, WB-3, WB-5, IC-52
// Why: the events that take the machine from the display it is in to the one asked for; a toggle reaches every pair.
/** @purity pure */
export function displayEventsBetween(now: WindowSizeMode | null, wanted: WindowSizeMode | null, events: DisplayEvents): readonly ScreenValuesEvent[] {
  if (now === wanted) return []
  if (wanted === null) return [events.closed]
  if (now === null) return [events.opened, ...displayEventsBetween('normal', wanted, events)]
  if (wanted !== 'normal') return [wanted === 'minimized' ? events.minimizeToggled : events.maximizeToggled]
  return [now === 'minimized' ? events.minimizeToggled : events.maximizeToggled]
}

export interface Handed {
  readonly from: HeldPlaces
  readonly now: WindowPlaces
}

// Why: the window handed out last is handed again while its place and display stand, so the drawing keeps its identity.
/** @purity pure */
function windowNow<W extends { readonly shown: WindowSizeMode }>(place: Placed<W>, shown: WindowSizeMode | null, handed: W | null | undefined, handedPlace: Placed<W> | undefined): W | null {
  if (shown === null) return null
  return handed != null && handed.shown === shown && handedPlace === place ? handed : ({ ...place, shown } as W)
}

// Spec: S-451, S-545, S-639, T-280
/** @purity pure */
export function windowsNow(held: HeldPlaces, screen: ScreenValues, handed: Handed | null): WindowPlaces {
  const shown = (window: DisplayedWindow): WindowSizeMode | null => shownOf(screen, DISPLAY_OF[window].key)
  return {
    ...held,
    delayDiagnosisReport: windowNow(held.delayDiagnosisReport, shown('delayDiagnosisReport'), handed?.now.delayDiagnosisReport, handed?.from.delayDiagnosisReport),
    resourceList: windowNow(held.resourceList, shown('resourceList'), handed?.now.resourceList, handed?.from.resourceList),
    holidaySettings: windowNow(held.holidaySettings, shown('holidaySettings'), handed?.now.holidaySettings, handed?.from.holidaySettings),
  }
}

/** @purity pure */
function placeKept<W extends { readonly shown: WindowSizeMode }>(held: Placed<W>, window: W | null, handed: W | null | undefined, handedPlace: Placed<W> | undefined): Placed<W> {
  if (window === null) return held
  return window === handed && handedPlace !== undefined ? handedPlace : placeOf(window)
}

// Spec: WB-6, S-451, S-545, S-639
// Why: a window closed keeps its place for its reopening (WB-6); its display goes to its machine as events.
/** @purity pure */
export function placesOf(held: HeldPlaces, next: WindowPlaces, handed: Handed | null): HeldPlaces {
  return {
    ...next,
    delayDiagnosisReport: placeKept(held.delayDiagnosisReport, next.delayDiagnosisReport, handed?.now.delayDiagnosisReport, handed?.from.delayDiagnosisReport),
    resourceList: placeKept(held.resourceList, next.resourceList, handed?.now.resourceList, handed?.from.resourceList),
    holidaySettings: placeKept(held.holidaySettings, next.holidaySettings, handed?.now.holidaySettings, handed?.from.holidaySettings),
  }
}

// Spec: WB-6, RO-1, RW-1, WC-11
/** @purity pure */
export function rememberedOf<W extends { readonly shown: WindowSizeMode }>(place: Placed<W>): W {
  return { ...place, shown: 'normal' } as W
}

// Spec: RO-1, RW-1, WB-6, WB-11
// Why: the window opened or raised goes in front; a window closed keeps its place in the held places.
/** @purity pure */
export function withTableWindows(
  held: WindowPlaces,
  report: DelayDiagnosisReportWindow | null,
  resourceList: TableWindowState | null,
): WindowPlaces {
  const before = held.delayDiagnosisReport
  const list = held.resourceList
  const placed = { ...held, delayDiagnosisReport: report, resourceList }
  if (resourceList?.isInFront === true && list?.isInFront !== true) return withTableWindowRaised(placed, 'resourceListWindow')
  if (report?.isInFront === true && before?.isInFront !== true) return withTableWindowRaised(placed, 'delayDiagnosisReportWindow')
  return placed
}

// Spec: IMPS-726, WC-11, WB-6, WB-11
/** @purity pure */
export function withHolidaySettings(held: WindowPlaces, holidaySettings: HolidaySettingsWindowState | null): WindowPlaces {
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
  const delayDiagnosisReport = withFrontFlag(held.delayDiagnosisReport, front === 'delayDiagnosisReportWindow')
  const resourceList = withFrontFlag(held.resourceList, front === 'resourceListWindow')
  const holidaySettings = withFrontFlag(held.holidaySettings, front === 'holidaySettings')
  const isKept = delayDiagnosisReport === held.delayDiagnosisReport && resourceList === held.resourceList && holidaySettings === held.holidaySettings
  return isKept ? held : { ...held, delayDiagnosisReport: delayDiagnosisReport, resourceList, holidaySettings }
}

// Spec: WB-11, UZ-6
// Why: the search panel carries no flag; it is in front when none of the other windows is.
/** @purity pure */
export function withTableWindowRaised(held: WindowPlaces, raised: ToolWindow): WindowPlaces {
  const order = held.tableWindowsBackToFront
  const raisedOrder = order[order.length - 1] === raised ? order : [...order.filter((one) => one !== raised), raised]
  const flagged = withFrontTableWindow(held, raised)
  return raisedOrder === order ? flagged : { ...flagged, tableWindowsBackToFront: raisedOrder }
}

// Spec: WB-11, UZ-6, RW-5, RO-6
// Why: a front window closed leaves its flag to the one raised before it, which Esc then closes first (RG-16).
/** @purity pure */
export function withFrontTableWindowSettled(held: WindowPlaces, isSearchWindowShownBefore: boolean, isSearchWindowShown: boolean): WindowPlaces {
  const opened = isSearchWindowShown && !isSearchWindowShownBefore ? withTableWindowRaised(held, 'searchWindow') : held
  const isOut: { readonly [W in ToolWindow]: boolean } = {
    searchWindow: isSearchWindowShown,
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
export function windowPlacesAtPress(
  session: ScreenSession,
  held: WindowPlaces,
  on: ScreenPart | null,
  views: TableViewsHeld,
  fromShell: { readonly searchFilterEntry: IconId; readonly toolWindowOfSurface: { readonly [surface: string]: ToolWindow | undefined } },
): { readonly held: WindowPlaces; readonly atPress: WindowPlaces | null } {
  const { searchFilterEntry } = fromShell
  const pressed = on === null ? undefined : fromShell.toolWindowOfSurface[on.part]
  const raised = pressed === undefined ? held : withTableWindowRaised(held, pressed)
  const closed = windowPlacesAfterOutsidePress(session, raised, on, views, searchFilterEntry)
  return { held: closed, atPress: on?.windowGrab === undefined ? null : closed }
}

// Spec: WB-8, WB-9, GR-24, GR-25
/** @purity pure */
export function windowPlacesAfterGrab(held: WindowPlaces, grab: WindowGrab, box: ScreenRect): WindowPlaces {
  const place = windowPlaceOf(box)
  const report = held.delayDiagnosisReport
  const list = held.resourceList
  if (grab.window === 'closeOnlyTitledSurface') return { ...held, closeOnlyTitledSurface: { x: box.x, y: box.y } }
  if (grab.window === 'searchWindow') return { ...held, searchWindow: { ...held.searchWindow, ...place } }
  if (grab.window === 'resourceList') return list === null ? held : { ...held, resourceList: { ...list, panel: { ...list.panel, ...place } } }
  if (grab.window === 'holidaySettings') return held.holidaySettings === null ? held : { ...held, holidaySettings: { ...held.holidaySettings, place } }
  if (grab.window !== 'delayDiagnosisReport') return { ...held, [grab.window]: place }
  return report === null ? held : { ...held, delayDiagnosisReport: { ...report, panel: { ...report.panel, ...place } } }
}

// Spec: SV-18, RW-9, GR-28
/** @purity pure */
export function windowPlacesAfterColumnDrag(held: WindowPlaces, grab: Extract<WindowGrab, { region: 'columnBorder' }>, dx: number): WindowPlaces {
  const width = Math.min(Math.max(grab.widthAtPress + dx, grab.widthFloor), grab.widthCeiling)
  const report = held.delayDiagnosisReport
  if (grab.window === 'searchWindow') return { ...held, searchWindow: searchWindowWithColumnWidth(held.searchWindow, grab.column, width) }
  const list = held.resourceList
  if (grab.window === 'resourceList') return list === null ? held : { ...held, resourceList: resourceListWithColumnWidth(list, grab.column, width) }
  if (grab.window !== 'delayDiagnosisReport' || report === null) return held
  return { ...held, delayDiagnosisReport: delayDiagnosisReportWithColumnWidth(report, grab.column, width) }
}

// Spec: WB-6, WB-10
/** @purity pure */
export function windowPlacesAfterClosing(held: WindowPlaces, session: ScreenSession): WindowPlaces {
  const isHelpHidden = session.screen.currentHelpDisplayState.kind === 'hidden'
  const isSurfaceClosed = session.screen.currentDialogDisplayState.kind === 'closed'
  if (!isHelpHidden && !isSurfaceClosed) return held
  return {
    ...held,
    helpWindow: isHelpHidden ? DEFAULT_WINDOW_PLACE : held.helpWindow,
    closeOnlyTitledSurface: isSurfaceClosed ? null : held.closeOnlyTitledSurface,
  }
}

/** @purity pure */
export function grabbedShown(session: ScreenSession, held: WindowPlaces, window: WindowGrab['window']): WindowSizeMode | null {
  if (window === 'closeOnlyTitledSurface') return 'normal'
  if (window === 'delayDiagnosisReport') return held.delayDiagnosisReport?.shown ?? null
  if (window === 'resourceList') return held.resourceList?.shown ?? null
  if (window === 'holidaySettings') return held.holidaySettings?.shown ?? null
  return windowSizeModeIn(session, window)
}

// Spec: IN-4, SV-14, RG-16, RW-1, RO-1
// Why: an open column filter alone is the windows'; with none open, the rung event closes the window in its machine.
/** @purity pure */
export function windowPlacesAfterEscape(session: ScreenSession, held: WindowPlaces, level: EscapeTarget | null, views: TableViewsHeld): WindowPlaces | null {
  const report = held.delayDiagnosisReport
  if (level === 'searchWindow') {
    const closed = searchWindowWithFilterClosed(session, held.searchWindow, views.searchWindow)
    return closed === null ? null : { ...held, searchWindow: closed }
  }
  const list = held.resourceList
  if (level === 'resourceList' && list !== null) {
    const closed = resourceListWithFilterClosed(list, views.resourceListWindow)
    return closed === null ? null : { ...held, resourceList: closed }
  }
  const closed = level === 'delayDiagnosisReport' && report !== null ? delayDiagnosisReportWithFilterClosed(report, views.delayDiagnosisReportWindow) : null
  return closed === null ? null : { ...held, delayDiagnosisReport: closed }
}

// Why: the open filter's own IC-122 is not outside: its press closes the filter by itself on release.
/** @purity pure */
function isFilterPressedOutside(on: ScreenPart | null, surface: string, open: string | null, searchFilterEntry: IconId): boolean {
  if (open === null) return false
  if (on?.part !== surface) return true
  return on.isInFilterMenu !== true && !(on.entry === searchFilterEntry && on.searchFilterColumn === open)
}

/** @purity pure */
function windowPlacesAfterOutsidePress(session: ScreenSession, held: WindowPlaces, on: ScreenPart | null, views: TableViewsHeld, searchFilterEntry: IconId): WindowPlaces {
  const panel = held.searchWindow
  const searchWindow = isFilterPressedOutside(on, SEARCH_WINDOW_SURFACE, panel.filters.open, searchFilterEntry)
    ? (searchWindowWithFilterClosed(session, panel, views.searchWindow) ?? panel)
    : panel
  const report = held.delayDiagnosisReport
  const isReportClosing = report !== null && isFilterPressedOutside(on, DELAY_DIAGNOSIS_REPORT_SURFACE, report.panel.filters.open, searchFilterEntry)
  const delayDiagnosisReport = isReportClosing ? (delayDiagnosisReportWithFilterClosed(report, views.delayDiagnosisReportWindow) ?? report) : report
  const list = held.resourceList
  const isListClosing = list !== null && isFilterPressedOutside(on, RESOURCE_LIST_SURFACE, list.panel.filters.open, searchFilterEntry)
  const resourceList = isListClosing ? (resourceListWithFilterClosed(list, views.resourceListWindow) ?? list) : list
  if (searchWindow === panel && delayDiagnosisReport === report && resourceList === list) return held
  return { ...held, searchWindow, delayDiagnosisReport: delayDiagnosisReport, resourceList }
}
