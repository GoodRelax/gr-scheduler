// File: SingleHtmlShell frame loop: holds the places of the tool windows of table T-335 (help, search panel, delay diagnostics report, resource list, holiday settings), reads them with their display machines (T-280), and moves them with presses, grabs, column widths, typed words, closing and the Esc rungs.
// @unit      UF-227  (docs/spec/05-07-design.md, table T-075)
// @component SingleHtmlShell, layer Framework (table T-062)
// @purity    non-pure

import type { LastDiagnosis } from '../../entity/document-model/schedule/schedule'
import type { EscapeTarget } from '../../entity/document-model/screen-state/screen-state'
import {
  emptySearchWindowSession,
  type ScreenSession,
  type SearchWindowSession,
  type TableView,
  type TableViewChanges,
  type TableViewsHeld,
} from '../../use-case/advance-screen-session/advance-screen-session'
import type { HumanInput, PointerPress } from '../../adapter/input-command-translator/input-command-translator'
import {
  DEFAULT_WINDOW_PLACE,
  DELAY_DIAGNOSIS_REPORT_SURFACE,
  DISPLAYED_WINDOWS,
  DISPLAY_OF,
  HOLIDAY_SETTINGS_SURFACE,
  OPENED_DELAY_DIAGNOSIS_REPORT,
  OPENED_RESOURCE_LIST,
  RESOURCE_LIST_SURFACE,
  SEARCH_WINDOW_SURFACE,
  delayDiagnosisReportWithInput,
  displayEventsBetween,
  grabbedShown,
  grabbedWindowBox,
  placeOf,
  placesOf,
  rememberedOf,
  resourceListAfterFilterChange,
  searchWindowAfterFilterChange,
  shownOf,
  windowPlacesAfterClosing,
  windowPlacesAfterColumnDrag,
  windowPlacesAfterEscape,
  windowPlacesAfterGrab,
  windowPlacesAtPress,
  windowsNow,
  withFrontTableWindowSettled,
  withHolidaySettings,
  withTableWindowRaised,
  withTableWindows,
  type DelayDiagnosisReportWindow,
  type Handed,
  type HeldPlaces,
  type HolidaySettingsWindowState,
  type ScreenPart,
  type ScreenSurface,
  type ToolWindow,
  type WindowPlaces,
} from '../../adapter/screen-renderer/screen-renderer'
import {
  delayFixTablesKeeper,
  withoutDelayFixes,
  type DelayFixTables,
} from './delay-diagnosis-report-window'
import { tableWindowReopened, type ResourceListWindow } from './resource-list-window'
import type { ShownTasksHold } from './shown-tasks-hold'
import { proposalsNotIssuedSinceRun, type FixLogSource, type HeldDelayDiagnosis } from './delay-diagnosis-hold'
import { SEARCH_FILTER_ENTRY } from './shell-answers-on-entry-release'
import type { ScreenLink, ScreenWiring } from './frame-loop'

export type WindowGrab = NonNullable<ScreenPart['windowGrab']>

// Why: read while the module loads, so kept beside their reader; in ScreenRenderer a sibling still loading would read them unset.
export const TABLE_WINDOW_OF_SURFACE: { readonly [surface: string]: ToolWindow | undefined } = {
  [SEARCH_WINDOW_SURFACE]: 'searchWindow',
  [DELAY_DIAGNOSIS_REPORT_SURFACE]: 'delayDiagnosisReportWindow',
  [RESOURCE_LIST_SURFACE]: 'resourceListWindow',
  [HOLIDAY_SETTINGS_SURFACE]: 'holidaySettings',
}

const STARTING_PLACES: HeldPlaces = {
  searchWindow: emptySearchWindowSession,
  helpWindow: DEFAULT_WINDOW_PLACE,
  delayDiagnosisReport: placeOf(OPENED_DELAY_DIAGNOSIS_REPORT),
  resourceList: placeOf(OPENED_RESOURCE_LIST),
  holidaySettings: { isInFront: true, place: DEFAULT_WINDOW_PLACE },
  closeOnlyTitledSurface: null,
  tableWindowsBackToFront: ['searchWindow', 'resourceListWindow', 'delayDiagnosisReportWindow', 'holidaySettings'],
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

type ResourceListInput = ReturnType<NonNullable<ScreenWiring['takeResourceListInput']>>

type ReportInput = ReturnType<NonNullable<ScreenWiring['takeDelayDiagnosisReportInput']>>

interface TypedTable<W> {
  readonly window: W | null
  readonly view: TableView
}

// Spec: RW-3, RW-8, SV-7, UN-20
/** @purity pure */
function reportWithInput(
  window: DelayDiagnosisReportWindow | null,
  view: TableView,
  input: ReportInput | undefined,
  fixTables?: DelayFixTables,
): TypedTable<DelayDiagnosisReportWindow> {
  return delayDiagnosisReportWithInput(window, view, input, fixTables)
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
/** @purity non-pure */
function windowPlacesAfterTyping(
  held: WindowPlaces,
  session: ScreenSession,
  screen: ScreenWiring | undefined,
  views: TableViewsHeld,
  fixTablesOf: () => DelayFixTables | undefined = () => undefined,
): { readonly places: WindowPlaces; readonly views: TableViewChanges } {
  const searchWindow = searchWindowWithTypedWord(held.searchWindow, screen?.surface)
  const reportInput = screen?.takeDelayDiagnosisReportInput?.()
  const isHeadingPressed = reportInput?.changes.some((change) => change.kind === 'shown' && change.isHeading === true) === true
  const report = reportWithInput(held.delayDiagnosisReport, views.delayDiagnosisReportWindow, reportInput, isHeadingPressed ? fixTablesOf() : undefined)
  const list = resourceListWithInput(held.resourceList, views.resourceListWindow, screen?.takeResourceListInput?.())
  return {
    places: { ...held, searchWindow, delayDiagnosisReport: report.window, resourceList: list.window },
    views: { searchWindow: searchViewWithFilterChanges(searchWindow, views.searchWindow, session, screen), delayDiagnosisReportWindow: report.view, resourceListWindow: list.view },
  }
}

// Spec: WB-6, RW-1, S-451, SQ-5
/** @purity pure */
function windowReadingsOf(held: WindowPlaces, diagnostics: Pick<HeldDelayDiagnosis, 'toldReport' | 'drawing'> | null, drawnTaskUids: ReadonlySet<number> | null, fixTablesOf: () => DelayFixTables | undefined) {
  const window = held.delayDiagnosisReport
  const report = diagnostics?.toldReport ?? null
  return {
    searchWindow: held.searchWindow,
    resourceList: held.resourceList,
    holidaySettings: held.holidaySettings,
    drawnTaskUids,
    windowPlaces: { helpWindow: held.helpWindow, closeOnlyTitledSurface: held.closeOnlyTitledSurface },
    delayDiagnosisReport: window === null || report === null ? null : { window, report, fixTables: fixTablesOf() },
    diagnosedMarkers: diagnostics?.drawing.symbolByUid,
  }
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
    fixTablesNow(diagnostics: Pick<HeldDelayDiagnosis, 'of' | 'report' | 'fixLogAtRun'> | null, fixLog: FixLogSource): DelayFixTables | undefined {
      const window = read().delayDiagnosisReport
      if (diagnostics === null || window === null) return undefined
      const log = fixLog.readDelayFixLog?.() ?? []
      const tables = fixTables(diagnostics, window, log)
      return { ...tables, proposals: proposalsNotIssuedSinceRun(tables.proposals, log, diagnostics.fixLogAtRun), telling: fixLog.readDelayFixTelling?.() ?? null }
    },
    searchWindow: (): SearchWindowSession => read().searchWindow,
    holdSearchWindow: (panel: SearchWindowSession): void => write({ ...read(), searchWindow: panel }),
    report: (): DelayDiagnosisReportWindow | null => read().delayDiagnosisReport,
    holdReport: (report: DelayDiagnosisReportWindow | null): void => write(withTableWindows(read(), report, read().resourceList)),
    reopenedReport: (): DelayDiagnosisReportWindow =>
      read().delayDiagnosisReport ?? { ...withoutDelayFixes(tableWindowReopened(null, rememberedOf(held.places().delayDiagnosisReport), OPENED_DELAY_DIAGNOSIS_REPORT)), markedRow: null },
    // Spec: RW-1, RW-19, FR-130
    // Why: the diagnosis goes on, so the fix picks and the marked row come back with the window (RW-16).
    shownReport: (): DelayDiagnosisReportWindow =>
      tableWindowReopened(read().delayDiagnosisReport, rememberedOf(held.places().delayDiagnosisReport), OPENED_DELAY_DIAGNOSIS_REPORT),
    /** @purity non-pure */
    keepMarkWithin<D extends Pick<HeldDelayDiagnosis, 'reportTaskUids'>>(diagnostics: D): D {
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
    raiseSearchWindow: (): void => write(withTableWindowRaised(read(), 'searchWindow')),
  }
}

// Spec: T-335, WB-6, WB-8, WB-9, SV-14, SV-18, S-419, S-451, S-455, S-545, S-639
/** @purity non-pure */
export function heldWindowsOf(shownTasks: () => Pick<ShownTasksHold, 'views'>, screen: ScreenLink) {
  const held = placesHeldWith(screen)
  const { read, write } = held
  let atPress: WindowPlaces | null = null
  let isSearchWindowShownBefore = false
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
    readings(session: ScreenSession, diagnostics: Pick<HeldDelayDiagnosis, 'of' | 'report' | 'toldReport' | 'drawing' | 'fixLogAtRun'> | null, drawn: ReadonlySet<number> | null,
             fixLog: FixLogSource = {}, readLastDiagnosis?: () => LastDiagnosis | null) {
      const isSearchWindowShown = session.screen.currentSearchWindowDisplayState.kind !== 'hidden'
      const lastDiagnosis = isSearchWindowShown ? readLastDiagnosis?.() ?? null : null
      write(withFrontTableWindowSettled(read(), isSearchWindowShownBefore, isSearchWindowShown))
      isSearchWindowShownBefore = isSearchWindowShown
      return { ...windowReadingsOf(read(), diagnostics, drawn, () => windowsHeld.fixTablesNow(diagnostics, fixLog)), lastDiagnosis }
    },
    /** @purity non-pure */
    notePress(session: ScreenSession, on: ScreenPart | null): void {
      const pressed = windowPlacesAtPress(session, read(), on, shownTasks().views(), { searchFilterEntry: SEARCH_FILTER_ENTRY, toolWindowOfSurface: TABLE_WINDOW_OF_SURFACE })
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
/** @purity non-pure */
function searchViewWithFilterChanges(
  panel: SearchWindowSession,
  view: TableView,
  session: ScreenSession,
  screen: ScreenWiring | undefined,
): TableView {
  const changes = screen?.takeSearchFilterChanges?.() ?? []
  return changes.reduce((held, change) => searchWindowAfterFilterChange(session, panel, held, change) ?? held, view)
}

// Spec: SV-2, SV-5
/** @purity non-pure */
function searchWindowWithTypedWord(held: SearchWindowSession, surface: ScreenSurface | undefined): SearchWindowSession {
  const typed = surface?.takeSearchWord?.() ?? null
  return typed === null ? held : { ...held, word: typed }
}
