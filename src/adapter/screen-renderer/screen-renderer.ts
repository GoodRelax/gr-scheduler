// File: ScreenRenderer: describes the UI parts outside the schedule for the screen surface.
// @unit      UF-60   (docs/spec/05-07-design.md, table T-075)
// @component ScreenRenderer, layer Adapter (table T-062)
// @purity    pure
// @publishes table T-064 row PI-37

import displayWords from './display-words.json'
import iconRoster from './icon-roster.json'
import { SETTINGS_DEFAULTS, type DocumentSettings } from '../../entity/document-model/document-settings/document-settings'
import { standardTimeZoneKeyOf, type DelayDiagnosisReport, type ScheduleData } from '../../entity/document-model/schedule/schedule'
import type { Selection } from '../../entity/document-model/selection/selection'
import type { ScreenRect, ScreenRegions } from '../../entity/layout-engine/screen-regions/screen-regions'
import type { TaskGroupPlacement } from '../../entity/layout-engine/schedule-layout/schedule-layout'
import {
  emptySearchWindowSession,
  tableViewOf,
  type FileFlowQuestion,
  type ScreenSession,
  type SearchWindowSession,
  type VisibilityTable,
} from '../../use-case/advance-screen-session/advance-screen-session'
import { appHeaderItemsFromDocument, displayScaleMessageText } from './app-header-items'
import { commandPaletteFromSession } from './command-palette'
import { confirmationFromSession, dismissKeyOf, notificationsFromSession, type HeadMarked, type ImportReferenceReadings, type InsertedValues, type NotificationSlotValues } from './notifications'
export { converterAddress, downloadPageAddress, raisedNotificationsOf, shiftAmountText, timeShiftQuestionItems, wholeScheduleShiftQuestionItems } from './notifications'
export type { DatePlace, DatePlaceEntity, InsertedValues, OffsetDateValueTold, ProfileItemsTold, TimeShiftPreview, WholeScheduleShiftPreview } from './notifications'
import { holidaySettingsOf, type HolidaySettings, type HolidaySettingsFieldColumn, type HolidaySettingsWindowState } from './holiday-settings'
export type {
  HolidayExceptionLine,
  HolidaySettings,
  HolidaySettingsBody,
  HolidaySettingsCell,
  HolidaySettingsEntry,
  HolidaySettingsFieldColumn,
  HolidaySettingsWindowState,
  HolidayWorkingTimeLine,
} from './holiday-settings'
export { HOLIDAY_SETTINGS_SURFACE, OPENED_HOLIDAY_SETTINGS, holidaySettingsAfterEntry } from './holiday-settings'

// Trap: the shell must use this key, not rebuild it, or the two spellings drift apart.
export { dismissKeyOf }

// Why: the en cell, not the display language; the task group label is document data (FR-038).
const DEFAULT_TASK_GROUP_NAME_ENTRY = displayWords.defaultNames.find((one) => one.use === 'taskGroup')
export const DEFAULT_TASK_GROUP_NAME: string =
  DEFAULT_TASK_GROUP_NAME_ENTRY === undefined ? '' : DEFAULT_TASK_GROUP_NAME_ENTRY.text.en

export const UI_PART_NAMES = iconRoster.uiPartNames

// Why: FX-7's copy entrance commits this; no date reads this way, so the span row's commits never meet it.
export const FIT_SPAN_COPY_TEXT = 'copyCurrent'

export const DISPLAY_TIME_ZONE_SLOT_SEPARATOR = '|'

export const ASSIGNEE_LIST_SEPARATOR = ','
import { differenceReviewBoundsOf, helpWindowFromSession, openModalFromSession, type DifferenceReviewModal, type LimitationsModal, type RelayDialogModal, type WatermarkUnlockModal } from './open-modals'
import { propertiesPanelFromSelection } from './properties-panel'
import { panelWithTextLimits, type TextLimit } from './text-limits'
export { dateEntryWidthOf, panelFaceOf } from './properties-panel'
export type { PanelFace } from './properties-panel'
import { onScreenTaskGroupBoxesOf, rulerAbbreviationsOf, taskGroupPanelFromSchedule, taskGroupTitleFontPxOf, type TaskGroupDropCue, type TaskGroupGrabCopy, type TaskGroupPanelEntryNames } from './task-group-panel'
export type { TaskGroupDropCue, TaskGroupGrabCopy } from './task-group-panel'
import { searchWindowFromSession, type SearchWindowView } from './search-window'
import {
  delayDiagnosisReportFromWindow,
  type DelayDiagnosisReportView,
  type DelayDiagnosisReportWindow,
} from './delay-diagnosis-report'
import type { DelayFixTables } from './delay-fix-tables'
import { resourceListFromWindow, type ResourceListView } from './resource-list'
import {
  scheduleFilterBarIn,
  shownDateTimesOf,
  type ScheduleFilterBarView,
  type TableWindowState,
} from './table-window'
import { DEFAULT_WINDOW_PLACE, type WindowPlace } from './window-box'
export {
  nextSearchWindowTextSizeStep,
  searchWindowAfterFilterChange,
  searchWindowAfterFilterEntry,
  searchWindowFromSession,
  searchWindowWithColumnWidth,
  searchWindowWithFilterClosed,
  searchWindowWithFilterOpened,
  searchWindowWithTableViewsCleared,
} from './search-window'
export { DEFAULT_WINDOW_PLACE, windowBoxAfterGrab, windowBoxOf, windowEdgeAt, windowNormalBoxOf, windowPlaceOf } from './window-box'
export type { WindowPlace, WindowSizeMode } from './window-box'
export { delayFixBackupFileNameOf, delayFixLogFileNameOf, exportFileNameOf, UNTITLED_DOCUMENT_TITLE } from './open-modals'
export type { SearchFilterChange, SearchWindowShown, SearchWindowView } from './search-window'
export { filteredSearchRows, storedColumnOf, taskSearchColumnHeadings } from './search-table-filters'
export type { SearchColumnHeading, TableRowCells } from './search-table-filters'
export {
  MARK_COLOR_ROWS,
  UNASSIGNED_ROW_KEY,
  isFilterValueListed,
  markColorVariableOf,
  scheduleFilterBarOf,
  statusGlyphSvg,
  tableAfterVisibilityChange,
  tableViewsOnTheirColumns,
  tableWithScheduleFilterOff,
  tableWithScheduleFilterToggled,
} from './table-window'
export type { MarkGlyph, ScheduleFilterBarView, TableWindowState, VisibilityKey, WindowStep } from './table-window'
export {
  OPENED_RESOURCE_LIST,
  resourceListAfterEntry,
  resourceListAfterFilterChange,
  resourceListColumnHeadings,
  resourceListFromWindow,
  resourceListListedUidsOf,
  resourceListTableRows,
  resourceListWithColumnWidth,
  resourceListWithFilterClosed,
} from './resource-list'
export type { ResourceListRowView, ResourceListView } from './resource-list'
export {
  DELAY_DIAGNOSIS_REPORT_EXTENSION,
  DELAY_FIX_LOG_EXTENSION,
  OPENED_DELAY_DIAGNOSIS_REPORT,
  delayDiagnosisReportAfterEntry,
  delayDiagnosisReportAfterFilterChange,
  delayDiagnosisReportFileNameOf,
  delayDiagnosisReportMarkdownOf,
  delayFixLogTsvOf,
  delayDiagnosisReportShowingRow,
  delayDiagnosisReportWithColumnWidth,
  delayDiagnosisReportWithFilterClosed,
  delayDiagnosisReportWithInput,
  delayFixColumnHeadings,
  delayFixLogTsvWhole,
  delayFixTableRows,
  delayReportColumnHeadings,
  delayReportTableRows,
} from './delay-diagnosis-report'
export type { DelayDiagnosisReportView, DelayDiagnosisReportWindow } from './delay-diagnosis-report'
export type { DelayFixTelling } from './delay-fix-tables'

export { onScreenTaskGroupBoxesOf, taskGroupTitleFontPxOf }
import { screenFrameFromRegions } from './screen-frame'
export { horizontalScrollExtentOf, scrollExtentOf, verticalScrollExtentOf } from './screen-frame'
export type { HorizontalScrollExtent, VerticalScrollExtent } from './screen-frame'
export { achromatic, colorOf, isScheduleColorRow } from '../svg-renderer/svg-renderer'
import { dualCursorReadoutOf, guideCursorLabelOf, primaryModifierOf, tooltipsFromScreenView, type KeyNameReadings } from './tooltips'
export type { PrimaryModifier } from './tooltips'
export { DELAY_DIAGNOSIS_REPORT_SURFACE, DISPLAYED_WINDOWS, DISPLAY_OF, PROPERTIES_PANEL_SURFACE, RESOURCE_LIST_SURFACE, SEARCH_WINDOW_SURFACE, displayEventsBetween, grabbedShown, grabbedWindowBox,
 placeOf, placesOf, rememberedOf, shownOf, windowPlacesAfterClosing, windowPlacesAfterColumnDrag, windowPlacesAfterEscape, windowPlacesAfterGrab, windowPlacesAtPress, windowsNow,
 withFrontTableWindowSettled, withHolidaySettings, withTableWindowRaised, withTableWindows } from './tool-window-arrangement'
export type { Handed, HeldPlaces, ToolWindow, WindowPlaces } from './tool-window-arrangement'

export type { FieldCommit, FieldEditPhaseChange, ScreenPart, ScreenSurface } from './screen-surface'
export type { WindowName } from '../../use-case/advance-screen-session/advance-screen-session'

export type IconId = string

export type ExportFormatId = string

export type DisplayLanguage = 'ja' | 'en'

export interface CommandItem {
  readonly icon: IconId
  readonly isEnabled: boolean
  readonly isPressed: boolean
  // Why: not isPressed, which writes aria-pressed and would announce an arm as a pressed button.
  readonly isArmed: boolean
  // Why: not isPressed: a chosen exclusive entry is EN-6 of T-237, not a toggle that is on (EN-2).
  readonly isChosen: boolean
  readonly label: string
  // Why: IC-20 alone: pressed there is EN-9 (the page is linked to GoodRelax Scheduler Relay); on but unlinked is IMPS-1068's dot.
  readonly agentApiLink?: 'linked' | 'unlinked' | 'off'
  readonly isScheduleFilterApplied?: boolean
  readonly isLabelShown?: boolean
  readonly isLabelBold?: boolean
}

export interface ScreenFrame {
  readonly isFullScreen: boolean
  // Why: the panel's own rectangle; a fixed width lays no divider, so the panel never hangs on one (DFC-3857).
  readonly taskGroupPanel: ScreenRect
  readonly dividers: readonly PanelDivider[]
  readonly scrollbars: readonly Scrollbar[]
}

export interface PanelDivider {
  readonly panel: 'taskGroupPanel' | 'propertiesPanel'
  readonly band: ScreenRect
  readonly line: ScreenRect
}

export interface Scrollbar {
  readonly axis: 'horizontal' | 'vertical'
  readonly track: ScreenRect
  readonly thumb: ScreenRect
}

export interface ScrollExtent {
  readonly contentWidth: number
  readonly contentHeight: number
  readonly visibleHeight: number
  readonly offsetX?: number
  readonly offsetY?: number
}

export interface AppHeaderItems {
  readonly brandingText?: string
  readonly brandingSeatPx?: number
  readonly appHeaderMaxHeightPx?: number
  readonly documentTitleLeftPx?: number
  readonly documentTitle: string | null
  readonly documentTitleLimit?: TextLimit
  readonly openedFileName: string | null
  readonly fileSavedAt: string | null
  readonly fileSavedByteLength: number | null
  readonly fileNeverSavedText: string
  readonly commands: readonly CommandItem[]
  readonly language: DisplayLanguage
}

export interface TaskGroupPanel extends TaskGroupPanelEntryNames {
  readonly pinnedTitles: readonly TaskGroupTitle[]
  readonly titles: readonly TaskGroupTitle[]
  // Trap: optional so literals compile; a builder that forgets it leaves the entrance drawn usable, silently.
  readonly canOpenEveryTaskGroup?: boolean
  readonly canCloseEveryTaskGroup?: boolean
  readonly canOpenLevelZero?: boolean
  readonly canExpandAllOneLevel?: boolean
  readonly canCollapseAllOneLevel?: boolean
  readonly foldedTaskGroupCount?: number
  readonly groupGridLines?: readonly ScreenRect[]
  // Trap: optional so literals compile; absent prints no abbreviation (FR-017, FR-156).
  readonly rulerAbbreviations?: readonly RulerAbbreviation[]
  readonly dropCue?: TaskGroupDropCue | null
  readonly grabCopy?: TaskGroupGrabCopy | null
}

export interface RulerAbbreviation {
  readonly text: string
  readonly box: ScreenRect
  readonly baseline: number
  readonly fontPx: number
}

export interface TaskGroupTitle {
  readonly taskGroupId: string
  readonly depth: number
  readonly box: ScreenRect
  readonly indentPx: number
  readonly fontPx: number
  readonly label: string | null
  readonly wholeLabel: string | null
  readonly isLabelTruncated: boolean
  readonly taskGroupButtons: TaskGroupButtons
  readonly canOpenOneLevel?: boolean
  readonly canAddChildTaskGroup?: boolean
  // Why: every task group below that is not drawn, whatever keeps it out (HF-18, JDG-3692).
  readonly foldedTaskGroupCount?: number
  // Why: a task group below is not drawn because a person hid it or a task group on the way down (HF-18, JDG-3692).
  readonly hasPersonHiddenTaskGroupBelow?: boolean
  readonly isHeld?: boolean
  readonly isPinned: boolean
  readonly isSelected: boolean
  readonly hyperlink?: { readonly address: string; readonly title: string | null }
}

export interface TaskGroupButtons {
  readonly canOpen: boolean
  readonly canClose: boolean
  readonly canCloseBelow: boolean
}

export interface PropertiesPanel {
  readonly showing: 'selection' | 'documentSettings'
  readonly isSubjectGone: boolean
  readonly fields: readonly PropertyField[]
  readonly commands: readonly CommandItem[]
  readonly headEntry?: CommandItem
  // Spec: IMPS-2009, FO-18
  // Why: the first fieldCount fields form the document information group, drawn under its heading below headEntry.
  readonly documentInfoGroup?: { readonly heading: string; readonly fieldCount: number }
  readonly readOnlyHeading?: string
}

export interface PropertyField {
  readonly row: string
  readonly name: string
  readonly text: string
  readonly isEditable: boolean
  readonly controls: readonly PropertyControl[]
  readonly unit?: string
  readonly readout?: string
  readonly isSettledAsOne?: true
  readonly nameBreakSegments?: readonly string[]
  readonly readOnlyGroup?: PropertyFieldGroup
}

export interface PropertyFieldGroup {
  readonly key: string
  readonly name: string
  readonly section?: string
}

export type PropertyControlKind =
  | 'text'
  | 'multiline'
  | 'date'
  | 'number'
  | 'boolean'
  | 'choice'
  | 'color'
  | 'taskReference'

// Why: swatches run beside choiceValues; the custom entrance commits one #rrggbb (CV-4).
export interface ColorField {
  readonly swatches: readonly string[]
  readonly inks: readonly string[]
  readonly customWord: string
  readonly customValue: string
  // Why: optional, so a description written before it still draws; absent, only the offered names show.
  readonly names?: readonly ColorName[]
  readonly theme: ColorEntrance
  readonly custom: ColorEntrance
  readonly transparentWord?: string
  readonly transparentName: string
}

export interface ColorEntrance {
  readonly glyph: string
  readonly hint: string
  readonly paint: string | null
  readonly ink: string
}

export interface PropertyBadge {
  readonly text: string
  readonly hint: string
}

export interface AssigneeCombo {
  readonly people: readonly { readonly name: string; readonly uid: number; readonly word: string }[]
  readonly addWord: string
  readonly sortEntries: readonly CommandItem[]
  readonly checkEntries: readonly CommandItem[]
  readonly seated: readonly number[]
  readonly fieldWord: string
  readonly candidatesOf: (typed: string, isDescending: boolean) => readonly AssigneeCandidate[]
}

export interface AssigneeCandidate {
  readonly pick: 'candidate' | 'add'
  readonly value: string
  readonly word: string
}

export interface ColorName {
  readonly name: string
  readonly isOffered: boolean
}

export interface PropertyControl {
  readonly key: PropertyFieldKey
  readonly kind: PropertyControlKind
  readonly text: string
  readonly choices: readonly string[] | null
  readonly choiceValues?: readonly string[]
  readonly choiceLines?: readonly (readonly [string, string])[]
  readonly color?: ColorField
  // Why: bare swatches beside choiceValues; ColorField brings entrances FR-041's hue field must not have.
  readonly swatches?: readonly string[]
  readonly assignee?: AssigneeCombo
  readonly min: number | null
  readonly max: number | null
  readonly widthInFontSizes: number
  readonly isFocusTarget?: true
  readonly isDisabled?: true
  readonly isSizedAsDate?: true
  readonly isDateTime?: true
  readonly hint?: string
  // Why: a word entrance committing `text` when pressed; it holds no value of its own.
  readonly press?: string
  // Why: words with no entry, and a control on a line of its own: the base change answers (FO-14, FR-156).
  readonly words?: string
  readonly isOwnLine?: true
  readonly link?: PropertyLink
  readonly badge?: PropertyBadge
  readonly lag?: string
  readonly textLimit?: TextLimit
}

export interface PropertyLink {
  readonly taskUid: number
  readonly canUnlink: boolean
}

// Spec: T-016, FR-006
// Why: the panel's name for a field as table T-016 spells it, not a stored key; field-commit maps it.
export type PropertyFieldColumn = string

export type PropertyFieldKey =
  | {
      readonly holder: 'task'
      readonly uid: number
      readonly column: PropertyFieldColumn
    }
  | {
      readonly holder: 'taskStyle'
      readonly uid: number
      readonly column: PropertyFieldColumn
    }
  | {
      readonly holder: 'taskGroup'
      readonly taskGroupId: string
      readonly column: PropertyFieldColumn
    }
  | {
      readonly holder: 'dependency'
      readonly successorUid: number
      readonly ordinal: number
      readonly column: PropertyFieldColumn
    }
  | {
      readonly holder: 'project'
      readonly column: PropertyFieldColumn
    }
  | {
      readonly holder: 'commentBox'
      readonly id: string
      readonly column: PropertyFieldColumn
    }
  | {
      readonly holder: 'highlightBox'
      readonly id: string
      readonly column: PropertyFieldColumn
    }
  | {
      readonly holder: 'assignment'
      readonly taskUid: number
      readonly resourceUid: number | null
      readonly column: 'resourceUid'
    }
  | {
      readonly holder: 'documentSettings'
      readonly column: PropertyFieldColumn
    }
  | {
      readonly holder: 'timeShift'
      readonly column: 'minutes' | 'entry'
    }
  | {
      readonly holder: 'wholeScheduleShift'
      readonly column: 'newStartDate' | 'entry'
    }
  | {
      readonly holder: 'scheduleDataTimeZoneDraft'
      readonly column: 'chosenRegion' | 'keepGlobalTime' | 'keepLocalTime' | 'cancel'
    }
  | {
      readonly holder: 'calendarDraft'
      readonly column: HolidaySettingsFieldColumn
      readonly index: number
    }

export interface CommandPalette {
  readonly at: { readonly x: number; readonly y: number }
  // Trap: the surface must draw the band inside the palette part, or the palette fades while grabbed.
  readonly grabBandHeight: number
  readonly minimize: CommandItem
  readonly bandRecord?: CommandItem | null
  readonly isMinimized: boolean
  readonly groups: readonly PaletteGroup[]
  readonly armedText: string | null
}

export interface PaletteGroup {
  readonly name: string
  readonly commands: readonly CommandItem[]
}

export interface OpenSurface {
  readonly heading: string
  readonly commands: readonly CommandItem[]
}

export interface HelpWindow extends OpenSurface {
  readonly surface: 'Help Window'
  readonly entries: readonly HelpEntry[]
  readonly legend: IconId
  readonly helpLanguage: DisplayLanguage
  readonly windowState: 'normal' | 'minimized' | 'maximized'
  readonly licenseText: string
  readonly copyrightNotice: string
  readonly attributions: readonly string[]
  readonly downloadLink: HelpLink
  readonly aboutLink: HelpLink
  readonly helpLegal: { readonly licensedUnder: string; readonly fullText: string; readonly buildVersion?: string; readonly schemaVersion?: string }
  readonly blockNotes: readonly { readonly block: string; readonly text: string }[]
  readonly area: HelpWindowArea
  readonly place?: WindowPlace
}

export interface HelpWindowArea {
  readonly belowAppHeader: ScreenRect
}

export interface OpenChoiceLine {
  readonly entry: CommandItem
  readonly hint: string
}

export interface OpenChooser extends OpenSurface {
  readonly surface: 'Open As Dialog'
  readonly incomingFile: { readonly fileName: string | null; readonly byteLength: number; readonly documentTitle: string } | null
  readonly choices: readonly OpenChoiceLine[]
  readonly fileWord: string
  readonly documentTitleWord: string
  readonly cancelWord: string
}

export interface HelpLink {
  readonly words: string
  readonly address: string
}

export interface HelpEntry {
  readonly table: string
  readonly row: string
  readonly text: string
  readonly press: string | null
  readonly keys: string | null
  readonly assignment: string | null
  readonly icon: IconId | null
  readonly kind: string
  readonly column: string
  readonly block: string
  readonly segment: string | null
  readonly glyphs: readonly IconId[]
  readonly link: HelpLink | null
}

export interface ExportFormatChoice {
  readonly row: ExportFormatId
  readonly name: string
  readonly extension: string
}

export interface ExportChooser extends OpenSurface {
  readonly surface: 'Save As Dialog'
  readonly formats: readonly ExportFormatChoice[]
  readonly fitSpanLine: string | null
}

// Provisional: OPQ-2
export type OpenModal =
  | HelpWindow
  | ExportChooser
  | OpenChooser
  | WatermarkUnlockModal
  | RelayDialogModal | LimitationsModal
  | DifferenceReviewModal
  | (OpenSurface & HeadMarked & {
      readonly surface: 'Import Report Dialog'
      readonly droppedTaskNames: readonly (string | null)[]
      readonly text: string
      readonly nextStep: string
      readonly dismissText: string
      readonly missingTaskNames: readonly (string | null)[]
      readonly missingText: string
      readonly missingNextStep: string
      readonly reportLines: readonly ImportReportLine[]
    })
  // Trap: this string member never narrows and lets a misspelled name compile; narrow by a carried member.
  | (OpenSurface & { readonly surface: string })

export interface ImportReportLine extends HeadMarked {
  readonly reason: string
  readonly text: string
  readonly nextStep: string
  readonly count: number | null
  readonly names: readonly (string | null)[]
}

export interface MergeCandidateLine {
  readonly currentUid: number
  readonly incomingUid: number
  readonly currentName: string | null
  readonly incomingName: string | null
  // Why: present only when another incoming task lands on the same current task by origin (MG-3).
  readonly originMatchedName?: string | null
}

export interface DifferenceReviewLine extends MergeCandidateLine {
  // Why: the words that name the last import source; present only beside an origin match (MG-3).
  readonly originMatchNote?: string
}

export interface RaisedNotification extends NotificationSlotValues {
  readonly manner: string
  readonly reason: string
  readonly affectedCount: number | null
}

export interface LinkedWords {
  readonly before: string
  readonly address: string
  readonly after: string
}

export interface Notification extends HeadMarked {
  readonly manner: string
  readonly mannerText: string
  readonly text: string
  readonly nextSteps: readonly string[]
  readonly nextStepLinks?: readonly (LinkedWords | null)[]
  readonly affectedCount: number | null
  readonly dismissText: string
  readonly dismissKey: string
  readonly raisedNotifications: readonly RaisedNotification[]
}

export interface RaisedConfirmation {
  readonly manner: string
  readonly question: string
  readonly items: readonly ConfirmationItem[]
}

export interface Confirmation extends RaisedConfirmation, HeadMarked {
  readonly mannerText: string
  readonly text: string
  readonly answers: readonly ConfirmationAnswer[]
  readonly shownOnAnotherTaskGroupMark: string
  readonly at?: { readonly x: number; readonly y: number }
}

export interface ParentTaskChoice {
  readonly at: { readonly x: number; readonly y: number }
  readonly isArmed: boolean
}

export type ConfirmationItem = FileFlowQuestion['items'][number]

export interface ConfirmationAnswer {
  readonly answer: string
  readonly text: string
  readonly isKeyAnswered: boolean
}

export interface Tooltip {
  readonly anchor: TooltipAnchor
  readonly text: string
  readonly assignment: string | null
  readonly at?: { readonly x: number; readonly y: number }
  readonly rows?: readonly TooltipRow[]
}

export type TooltipRow =
  | { readonly kind: 'whole'; readonly text: string }
  | { readonly kind: 'labeled'; readonly label: string; readonly value: string; readonly parts?: readonly string[] }
  | { readonly kind: 'note'; readonly text: string }

export type TooltipAnchor =
  | { readonly kind: 'icon'; readonly icon: IconId; readonly surface?: string; readonly taskGroupId?: string; readonly hyperlinkFigure?: string }
  | { readonly kind: 'task'; readonly taskUid: number }
  | { readonly kind: 'deadline'; readonly taskUid: number }
  | { readonly kind: 'baseline'; readonly taskUid: number }
  | { readonly kind: 'taskGroupTitle'; readonly taskGroupId: string }
  | { readonly kind: 'scrollbar'; readonly axis: 'horizontal' | 'vertical' }

export interface ScreenView {
  readonly language: DisplayLanguage
  readonly frame: ScreenFrame
  readonly appHeaderItems: AppHeaderItems
  readonly taskGroupPanel: TaskGroupPanel
  readonly propertiesPanel: PropertiesPanel | null
  readonly commandPalette: CommandPalette | null
  readonly openModal: OpenModal | null
  readonly openModalAt?: { readonly x: number; readonly y: number } | null
  readonly helpWindow?: HelpWindow | null
  readonly notifications: readonly Notification[]
  readonly confirmation: Confirmation | null
  readonly tooltips: readonly Tooltip[]
  // Trap: optional so literals compile; absent draws no panel (FR-151), the same as null.
  readonly searchWindow?: SearchWindowView | null
  readonly delayDiagnosisReport?: DelayDiagnosisReportView | null
  readonly resourceList?: ResourceListView | null
  readonly holidaySettings?: HolidaySettings | null
  readonly scheduleFilterBar?: ScheduleFilterBarView | null
  // Trap: kept out of notifications, so the notification count and the Esc / Enter levels never see it;
  // absent while no message stands.
  readonly scaleMessage?: string
  // Trap: never a Tooltip: it neither waits for S-124 nor sits in the tooltip count the shell reads.
  readonly dualCursorReadout?: DualCursorReadout
  readonly guideCursorLabel?: GuideCursorLabel
  readonly dropCue?: DropCue
  readonly jumpRipple?: JumpRipple
}

export interface JumpRipple {
  readonly inner: ScreenRect
  readonly lineWidth: number
  readonly within: ScreenRect
  readonly landing: number
}

export interface DropCue {
  readonly text: string
  readonly area: ScreenRect
}

export interface DualCursorReadout {
  readonly lines: readonly string[]
  readonly at: { readonly x: number; readonly y: number }
}

export interface GuideCursorLabel {
  readonly text: string
  readonly at: { readonly x: number; readonly y: number }
}

// Spec: FR-382, IMPS-2014
export type OverLongTextReading = Extract<ScreenSession['fileFlow']['currentFileOperationState'], { kind: 'awaitingBrokenSpotsAnswer' }>['cutTexts'][number]

// Spec: HM-13, RS-150
// Why: the names as they stood at the move; the last one is the task moved last, and a null parentTask is a task without a parent.
export interface KeptParentTaskTold {
  readonly taskUid: number
  readonly taskName: string | null
  readonly taskGroupName: string | null
  readonly parentTask: { readonly name: string | null } | null
}

export interface ScreenViewReadings extends ImportReferenceReadings, KeyNameReadings {
  readonly openedFileName: string | null
  // Why: the page's build version (grs-built-at, null on a page that was not built) and the newest GRS JSON shape the GRS knows.
  readonly pageVersions?: { readonly builtAt: string | null; readonly newestKnownGrsJsonVersion: string | null }
  readonly fileSavedAt: string | null
  readonly jumpRipple?: JumpRipple | undefined
  readonly fileSavedByteLength: number | null
  readonly isAgentApiEnabled: boolean
  readonly relayAddressHeld?: string
  readonly relayPageAddress?: string | null
  readonly unusableMspdiValue?: { readonly element: string; readonly value: string } | null | undefined
  // Why: keyed by the row of table T-220 the notification tells.
  readonly refusedTaskGroupIds?: ReadonlyMap<string, string> | undefined
  readonly refusedSlopeLimit?: string | null | undefined
  readonly refusedMergeItems?: readonly { readonly kind: 'taskGroup' | 'task'; readonly taskName?: string | null; readonly taskGroupName: string | null }[] | null | undefined
  readonly keptParentTasks?: readonly KeptParentTaskTold[] | undefined
  readonly pointer: { readonly x: number; readonly y: number } | null
  readonly pointerRestedMs: number
  readonly hintTargetDwellMs: number
  readonly iconUnderPointer: IconId | null
  readonly isPointerOnHelp?: boolean
  readonly isPointerOnSearchWindow?: boolean
  readonly tableWindowUnderPointer?: VisibilityTable | null
  readonly hintHolderUnderPointer?: Extract<TooltipAnchor, { readonly taskUid: number }> | null
  readonly iconRowUnderPointer?: string | null
  readonly commandPaletteAt: { readonly x: number; readonly y: number }
  readonly isCommandPaletteAtDefaultCorner: boolean
  readonly themePreference: 'light' | 'dark'
  readonly themeHue: number
  readonly isRecordingInteractions?: boolean
  readonly taskGroupGrabbedAt?: {
    readonly taskGroupId: string
    readonly placement: {
      readonly gapY: number
      readonly lineIndentPx: number
      readonly parentId: string | null
      readonly isPastDepthCap?: boolean
    } | null
  } | null
  readonly selectedTaskGroupIds: readonly string[]
  readonly selectedResourceUids: readonly number[]
  readonly mergeCandidates?: readonly MergeCandidateLine[]
  readonly unreadColumns?: readonly string[]
  readonly leftOutTaskNames?: readonly (string | null)[] | null
  readonly cutTexts?: readonly OverLongTextReading[]
  readonly leftOutHyperlinkUrls?: readonly OverLongTextReading[]
  readonly droppedTaskNames?: readonly (string | null)[]
  readonly missingTaskNames?: readonly (string | null)[]
  // Spec: RS-114
  readonly exceptionDaysWithUnreadTimes?: readonly { readonly fromDate: string; readonly name: string | null }[]
  readonly reportedCounts?: readonly { readonly reason: string; readonly count: number; readonly insertedValues?: InsertedValues }[]
  readonly notifications: readonly RaisedNotification[]
  readonly confirmation: RaisedConfirmation | null
  readonly taskGroupBoxes: readonly { readonly taskGroupId: string; readonly box: ScreenRect }[]
  readonly placedTaskGroupIds?: readonly string[]
  readonly placedTaskGroups?: readonly TaskGroupPlacement[]
  // Why: screen values the settings panel reads out; absent, the read-outs stay empty.
  readonly shownSpan?: { readonly start: string; readonly finish: string } | null
  readonly taskGroupPanelDrawnWidth?: number
  // Trap: not on ScreenState: a per-frame change there fails the loop's identity test and redraws every frame.
  readonly scrollExtent: ScrollExtent
  readonly canUndo?: boolean
  readonly canRedo?: boolean
  readonly zoomEntranceEnds?: {
    readonly isTimeOutAtEnd: boolean
    readonly isTimeInAtEnd: boolean
    readonly isVerticalOutAtEnd: boolean
    readonly isVerticalInAtEnd: boolean
  }
  // Why: held by the frame loop, never saved (S-419, S-420, S-429); absent reads as the initial values.
  readonly searchWindow?: SearchWindowSession
  readonly windowPlaces?: {
    readonly helpWindow: WindowPlace
    readonly closeOnlyTitledSurface?: { readonly x: number; readonly y: number } | null
  }
  readonly isDelayDiagnosisShown?: boolean
  readonly isDelayDiagnosisReportOpen?: boolean
  readonly isParentTaskLinksShown?: boolean
  readonly parentTaskChoice?: ParentTaskChoice | null
  readonly delayDiagnosisReport?: {
    readonly window: DelayDiagnosisReportWindow
    readonly report: DelayDiagnosisReport
    readonly fixTables?: DelayFixTables
  } | null
  readonly lastDiagnosis?: Parameters<typeof searchWindowFromSession>[5]
  readonly diagnosedMarkers?: ReadonlyMap<number, 'DG-1' | 'DG-2' | 'DG-3'>
  readonly resourceList?: TableWindowState | null
  readonly holidaySettings?: HolidaySettingsWindowState | null
  // Why: the tasks the product draws (null while no Schedule Filter is on); the band counts them.
  readonly drawnTaskUids?: ReadonlySet<number> | null
}

// Why: the shell seats the startup language before the first frame (FR-038); only a root built
// elsewhere, as a picture's, reaches this.
const DEFAULT_DISPLAY_LANGUAGE: DisplayLanguage = 'en'

// Spec: PI-37, T-280
/** @purity pure */
export function displayLanguageOf(session: ScreenSession): DisplayLanguage {
  return session.screen.screenLanguage ?? DEFAULT_DISPLAY_LANGUAGE
}

type CanvasElements = NonNullable<DocumentSettings['scheduleCanvasElements']>

// Spec: T-201, CM-111
export type CanvasElementKey = `scheduleCanvasElements.${keyof CanvasElements & string}`

// Spec: FR-063, DR-3
/** @purity pure */
export function settingDefaultOf<TValue>(dottedKey: string): TValue {
  return SETTINGS_DEFAULTS[dottedKey] as TValue
}

// Spec: FR-063, S-69, S-227, S-228
/** @purity pure */
export function isCanvasElementShown(settings: DocumentSettings, key: CanvasElementKey): boolean {
  const name = key.slice(key.indexOf('.') + 1) as keyof CanvasElements
  return settings.scheduleCanvasElements?.[name] ?? settingDefaultOf<boolean>(key)
}

interface TableWindowSource {
  readonly schedule: ScheduleData
  readonly settings: DocumentSettings
  readonly canvas: ScreenRect
}

// Spec: RW-1, RW-5, S-451, S-636
/** @purity pure */
function delayDiagnosisReportOf(session: ScreenSession, readings: ScreenViewReadings, source: TableWindowSource): DelayDiagnosisReportView | null {
  const held = readings.delayDiagnosisReport ?? null
  const textSizeStep = (readings.searchWindow ?? emptySearchWindowSession).textSizeStep
  const view = tableViewOf(source.settings, 'delayDiagnosisReportWindow')
  const layout = { canvas: source.canvas, textSizeStep }
  return delayDiagnosisReportFromWindow(
    session, primaryModifierOf(readings), held?.window ?? null, view, held?.report ?? null, source.schedule, layout, held?.fixTables,
    source.settings.isTimeOfDayVisible, source.settings.viewTimeZone,
  )
}

/** @purity pure */
function resourceListOf(session: ScreenSession, readings: ScreenViewReadings, source: TableWindowSource): ResourceListView | null {
  const textSizeStep = (readings.searchWindow ?? emptySearchWindowSession).textSizeStep
  const layout = { canvas: source.canvas, textSizeStep }
  const view = tableViewOf(source.settings, 'resourceListWindow')
  return resourceListFromWindow(session, readings.resourceList ?? null, view, source.schedule, readings.selectedResourceUids, layout)
}

/** @purity pure */
function tableWindowsOf(
  session: ScreenSession,
  readings: ScreenViewReadings,
  source: TableWindowSource,
): Pick<ScreenView, 'searchWindow' | 'delayDiagnosisReport' | 'resourceList' | 'scheduleFilterBar'> {
  const panel = readings.searchWindow ?? emptySearchWindowSession
  const view = tableViewOf(source.settings, 'searchWindow')
  return {
    searchWindow: searchWindowFromSession(session, panel, view, source.schedule, source.canvas,
                                          readings.lastDiagnosis, shownDateTimesOf(source.schedule, source.settings)),
    delayDiagnosisReport: delayDiagnosisReportOf(session, readings, source),
    resourceList: resourceListOf(session, readings, source),
    scheduleFilterBar: scheduleFilterBarIn(source.schedule, source.settings, readings.drawnTaskUids ?? null, displayLanguageOf(session)),
  }
}

// Spec: WB-1, WB-3, WB-8
/** @purity pure */
function helpWindowAreaOf(regions: ScreenRegions): HelpWindowArea {
  const belowAppHeader = regions.scheduleCanvas
  return { belowAppHeader }
}

// Spec: EZ-6, DC-3, CU-3, DC-9
/** @purity pure */
function pointerWordsOf(
  shown: Omit<ScreenView, 'tooltips'>,
  regions: ScreenRegions,
  schedule: ScheduleData,
  settings: DocumentSettings,
  session: ScreenSession,
  readings: ScreenViewReadings,
): Pick<ScreenView, 'tooltips' | 'dualCursorReadout' | 'guideCursorLabel'> {
  // Trap: read through ?.: views built from a partial schedule carry no project.
  const offset = schedule.scheduleDataTimeZone?.utcOffset
  const dataRegion = offset === undefined ? undefined : standardTimeZoneKeyOf(offset)
  const readout = dualCursorReadoutOf(regions, settings, session, readings, dataRegion)
  const tooltips = tooltipsFromScreenView(shown, settings, session, readings, schedule)
  const label = guideCursorLabelOf(regions, settings, session, readings, tooltips, dataRegion)
  return {
    tooltips,
    ...(readout === null ? {} : { dualCursorReadout: readout }),
    ...(label === null ? {} : { guideCursorLabel: label }),
  }
}

// Spec: WB-10, IMPS-2383
/** @purity pure */
function openModalPlaced(
  session: ScreenSession,
  readings: ScreenViewReadings,
  settings: DocumentSettings,
  regions: ScreenRegions,
): Pick<ScreenView, 'openModal' | 'openModalAt'> {
  const openModal = openModalFromSession(session, readings, settings)
  if (openModal !== null && 'candidates' in openModal) {
    const isPaletteShown = session.screen.currentPaletteDisplayState.kind !== 'hidden'
    return { openModal: { ...openModal, bounds: differenceReviewBoundsOf(regions, readings, isPaletteShown) } }
  }
  return { openModal, openModalAt: readings.windowPlaces?.closeOnlyTitledSurface ?? null }
}

const DROP_CUE_WORDS = displayWords.dropCue.find((one) => one.part === 'dropToOpen')

// Spec: OP-17, U-68, U-32, T-280
/** @purity pure */
function dropCueOf(session: ScreenSession, canvas: ScreenRect, language: DisplayLanguage): Pick<ScreenView, 'dropCue'> {
  if (session.screen.currentDropCueDisplayState.kind === 'hidden' || DROP_CUE_WORDS === undefined) return {}
  return { dropCue: { text: DROP_CUE_WORDS.text[language], area: canvas } }
}

/** @purity pure */
function withRulerAbbreviations(panel: TaskGroupPanel, abbreviations: readonly RulerAbbreviation[]): TaskGroupPanel {
  return abbreviations.length === 0 ? panel : { ...panel, rulerAbbreviations: abbreviations }
}

// Spec: PI-37, SF-5
/** @purity pure */
export function screenViewFromRegions(
  regions: ScreenRegions,
  schedule: ScheduleData,
  settings: DocumentSettings,
  selection: Selection,
  session: ScreenSession,
  readings: ScreenViewReadings,
): ScreenView {
  const language = displayLanguageOf(session)
  const help = helpWindowFromSession(session, primaryModifierOf(readings), helpWindowAreaOf(regions), readings.pageVersions)
  const shown: Omit<ScreenView, 'tooltips'> = {
    language,
    frame: screenFrameFromRegions(regions, settings, session, readings),
    appHeaderItems: appHeaderItemsFromDocument(schedule, settings, session, readings),
    taskGroupPanel: withRulerAbbreviations(
      taskGroupPanelFromSchedule(schedule, settings, selection, session, readings, regions.taskGroupPanel.width),
      rulerAbbreviationsOf(regions, schedule, settings, language),
    ),
    propertiesPanel: panelWithTextLimits(propertiesPanelFromSelection(schedule, settings, selection, session, readings)),
    commandPalette: commandPaletteFromSession(
      session,
      settings,
      selection,
      readings,
      // Trap: never omit schedule, or the palette counts tasks no task group draws.
      schedule,
    ),
    ...openModalPlaced(session, readings, settings, regions),
    helpWindow: help === null ? null : { ...help, place: readings.windowPlaces?.helpWindow ?? DEFAULT_WINDOW_PLACE },
    holidaySettings: holidaySettingsOf(session, schedule, readings.holidaySettings ?? null, regions.scheduleCanvas),
    notifications: notificationsFromSession(session, readings),
    confirmation: confirmationFromSession(session, readings),
    ...tableWindowsOf(session, readings, { schedule, settings, canvas: regions.scheduleCanvas }),
  }

  const echo = session.screen.currentScaleMessageDisplayState
  return {
    ...shown,
    ...pointerWordsOf(shown, regions, schedule, settings, session, readings),
    ...dropCueOf(session, regions.scheduleCanvas, language),
    ...(readings.jumpRipple === undefined ? {} : { jumpRipple: readings.jumpRipple }),
    ...(echo.kind === 'hidden'
      ? {}
      : { scaleMessage: displayScaleMessageText(echo.percent, echo.end, language) }),
  }
}

// Trap: index 0 is Sunday and callers index by weekday number; never rotate by weekStartDay.
// Spec: FR-017, IMPS-707
/** @purity pure */
export function rulerWeekdayWords(language: DisplayLanguage): readonly string[] {
  return displayWords.weekdays.map((one) => one.text[language])
}
