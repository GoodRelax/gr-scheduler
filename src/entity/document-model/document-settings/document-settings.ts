// File: DocumentSettings: the presentation group, with its defaults and bounds.
// @unit      UF-2   (docs/spec/05-07-design.md, table T-075)
// @component DocumentSettings, layer documentModel (table T-062)
// @purity    pure
// @publishes table T-064 row PI-2

export {}

// <generated -- do not edit by hand>
// Single source of truth:
//   docs/spec/_source/settings.json
//   docs/spec/_source/erd.json
//   docs/spec/_source/grs-document.schema.json (itself generated from the two above)
// Rebuild: npm run gen   ||   npm run gen:check fails on drift.
// Spec: DR-3, FR-063
export interface DocumentSettings {
  readonly displayScaleRatio?: 0.5 | 0.67 | 0.75 | 0.9 | 1 | 1.1 | 1.25 | 1.5 | 1.75 | 2
  readonly fontSizePreset?: 'small' | 'medium' | 'large'
  readonly isThemeMonochrome?: boolean
  readonly themeHue?:
    | 'blue'
    | 'blueGreen'
    | 'green'
    | 'yellowGreen'
    | 'yellow'
    | 'orange'
    | 'red'
    | 'redPurple'
    | 'purple'
    | 'indigo'
  readonly viewTimeZone?:
    | {
        readonly type: 'sameAsScheduleData'
      }
    | {
        readonly type: 'fixed'
        readonly utcOffset: StandardUtcOffset
      }
  readonly additionalTimeZones?: ReadonlyArray<
    | {
        readonly utcOffset:
          | '-12:00'
          | '-11:00'
          | '-10:00'
          | '-09:00'
          | '-08:00'
          | '-07:00'
          | '-06:00'
          | '-05:00'
          | '-04:00'
          | '-03:00'
          | '-02:00'
          | '-01:00'
          | '+00:00'
          | '+01:00'
          | '+02:00'
          | '+03:00'
          | '+04:00'
          | '+05:00'
          | '+05:30'
          | '+06:00'
          | '+07:00'
          | '+08:00'
          | '+09:00'
          | '+10:00'
          | '+11:00'
          | '+12:00'
          | '+13:00'
        readonly zoneNameType: 'standard'
      }
    | {
        readonly utcOffset:
          | '-08:00'
          | '-07:00'
          | '-06:00'
          | '-05:00'
          | '-04:00'
          | '-03:00'
          | '+00:00'
          | '+01:00'
          | '+02:00'
          | '+03:00'
          | '+11:00'
          | '+13:00'
        readonly zoneNameType: 'daylight'
      }
  >
  readonly isTimeOfDayVisible?: boolean
  readonly dayWidthPx?: number
  readonly fitDayRange?:
    | {
        readonly type: 'fixed'
        readonly firstDay: Day
        readonly lastDay: Day
      }
    | {
        readonly type: 'automatic'
      }
  readonly verticalZoom?: {
    readonly ratio?: number
    readonly automaticallyShownDepth?: number
  }
  readonly taskGroupPanelWidthPx?: number
  readonly isTaskGroupPanelWidthFixed?: boolean
  readonly pinnedTaskGroupIds?: readonly Uuid[]
  readonly taskPlacementDirection?: 'bottomToTop' | 'topToBottom'
  readonly scrollPosition?:
    | {
        readonly type: 'automatic'
      }
    | {
        readonly type: 'fixed'
        readonly leftEdgeDay: Day
        readonly leftEdgeDayOffsetPercent: number
        readonly topEdgeTaskGroupId: Uuid
        readonly topEdgeTaskGroupOffsetPercent: number
      }
  readonly scheduleCanvasElements?: {
    readonly isPlanBarVisible?: boolean
    readonly isActualBarVisible?: boolean
    readonly isBaselineOutlineVisible?: boolean
    readonly isAssigneeLabelVisible?: boolean
    readonly isActualToPlannedDurationLabelVisible?: boolean
    readonly isProgressStatusMarkVisible?: boolean
    readonly isPlanDatesVisible?: boolean
    readonly isDependencyLineVisible?: boolean
    readonly isProgressLineVisible?: boolean
    readonly isDateGridLinesVisible?: boolean
    readonly isTaskGroupGridLinesVisible?: boolean
  }
  readonly delayDiagnosisSettings?: {
    readonly parentChildTaskProgressGapTolerance?: {
      readonly workingDays: number
      readonly minutes: number
    }
  }
  readonly tableWindows?: {
    readonly searchWindow?: TaskTableWindow
    readonly delayDiagnosisReportWindow?: TaskTableWindow
    readonly resourceListWindow?: ResourceTableWindow
  }
}

// Spec: T-372
export interface TaskTableWindow {
  readonly isScheduleFilteredByChecks?: boolean
  readonly checkedTaskUids?: readonly Uid[]
  readonly columnFilters?: readonly ColumnFilter[]
  readonly columnSort?: ColumnSort
}

// Spec: T-372
export type ColumnFilter =
  | {
      readonly type: 'values'
      readonly column:
        | 'progressStatus'
        | 'actualToPlannedDurationPercent'
        | 'taskType'
        | 'taskName'
        | 'resourceNames'
        | 'start'
        | 'finish'
        | 'actualStart'
        | 'actualFinish'
        | 'taskGroupPath'
        | 'text'
        | 'taskGroupName'
        | 'leaderTargetDay'
        | 'diagnosisStatus'
        | 'planDates'
        | 'actualDates'
        | 'estimatedFinish'
        | 'diagnosisReason'
        | 'resourceSelectionStatus'
        | 'resourceName'
        | 'assignedTaskCount'
        | 'assignedTaskNames'
      readonly hiddenValues?: readonly string[]
      readonly isBlankHidden: boolean
    }
  | {
      readonly type: 'dateRange'
      readonly column:
        | 'progressStatus'
        | 'actualToPlannedDurationPercent'
        | 'taskType'
        | 'taskName'
        | 'resourceNames'
        | 'start'
        | 'finish'
        | 'actualStart'
        | 'actualFinish'
        | 'taskGroupPath'
        | 'text'
        | 'taskGroupName'
        | 'leaderTargetDay'
        | 'diagnosisStatus'
        | 'planDates'
        | 'actualDates'
        | 'estimatedFinish'
        | 'diagnosisReason'
        | 'resourceSelectionStatus'
        | 'resourceName'
        | 'assignedTaskCount'
        | 'assignedTaskNames'
      readonly firstDay?: Day
      readonly lastDay?: Day
    }

// Spec: T-372
export interface ColumnSort {
  readonly column: ColumnFilter['column']
  readonly direction: 'ascending' | 'descending'
}

// Spec: T-372
export interface ResourceTableWindow {
  readonly isScheduleFilteredByChecks?: boolean
  readonly isUnassignedChecked?: boolean
  readonly checkedResourceUids?: readonly Uid[]
  readonly columnFilters?: readonly ColumnFilter[]
  readonly columnSort?: ColumnSort
}

// Why: the same $defs rows Schedule prints, printed here again;
// a scalar is not imported across components.
/** ET-26 of table T-056. */
type Day = string

/** ET-30 of table T-056. */
type StandardUtcOffset =
  | '-12:00'
  | '-11:00'
  | '-10:00'
  | '-09:00'
  | '-08:00'
  | '-07:00'
  | '-06:00'
  | '-05:00'
  | '-04:00'
  | '-03:00'
  | '-02:00'
  | '-01:00'
  | '+00:00'
  | '+01:00'
  | '+02:00'
  | '+03:00'
  | '+04:00'
  | '+05:00'
  | '+05:30'
  | '+06:00'
  | '+07:00'
  | '+08:00'
  | '+09:00'
  | '+10:00'
  | '+11:00'
  | '+12:00'
  | '+13:00'

/** ET-24 of table T-056. */
type Uid = number

/** ET-25 of table T-056. */
type Uuid = string

export const SETTINGS_DEFAULTS: Readonly<Record<string, unknown>> = {
  'dayWidthPx': 3.75,
  'delayDiagnosisSettings.parentChildTaskProgressGapTolerance.minutes': 0,
  'delayDiagnosisSettings.parentChildTaskProgressGapTolerance.workingDays': 1,
  'displayScaleRatio': 1,
  'fontSizePreset': 'medium',
  'isTaskGroupPanelWidthFixed': false,
  'isThemeMonochrome': false,
  'isTimeOfDayVisible': false,
  'scheduleCanvasElements.isActualBarVisible': true,
  'scheduleCanvasElements.isActualToPlannedDurationLabelVisible': false,
  'scheduleCanvasElements.isAssigneeLabelVisible': false,
  'scheduleCanvasElements.isBaselineOutlineVisible': false,
  'scheduleCanvasElements.isDateGridLinesVisible': false,
  'scheduleCanvasElements.isDependencyLineVisible': true,
  'scheduleCanvasElements.isPlanBarVisible': true,
  'scheduleCanvasElements.isPlanDatesVisible': false,
  'scheduleCanvasElements.isProgressLineVisible': false,
  'scheduleCanvasElements.isProgressStatusMarkVisible': true,
  'scheduleCanvasElements.isTaskGroupGridLinesVisible': true,
  'taskGroupPanelWidthPx': 188,
  'taskPlacementDirection': 'bottomToTop',
  'themeHue': 'blue',
  'verticalZoom.ratio': 1,
  // Trap: no default is generated for these keys, since settings.json
  // states none as a machine value; reading one gives undefined:
  //   additionalTimeZones
  //   fitDayRange.firstDay
  //   fitDayRange.lastDay
  //   fitDayRange.type
  //   pinnedTaskGroupIds
  //   scrollPosition.leftEdgeDay
  //   scrollPosition.leftEdgeDayOffsetPercent
  //   scrollPosition.topEdgeTaskGroupId
  //   scrollPosition.topEdgeTaskGroupOffsetPercent
  //   scrollPosition.type
  //   tableWindows.delayDiagnosisReportWindow
  //   tableWindows.resourceListWindow
  //   tableWindows.searchWindow
  //   verticalZoom.automaticallyShownDepth
  //   viewTimeZone.type
  //   viewTimeZone.utcOffset
}

// Trap: the tokens are in postfix order.
export type SettingsBoundToken =
  | { readonly key: string }
  | { readonly num: number }
  | { readonly op: '+' | '-' | '*' | '/' }

export interface SettingsBound {
  readonly min?: number
  readonly max?: number
  readonly exclusiveMin?: number
  readonly exclusiveMax?: number
  readonly minExpression?: readonly SettingsBoundToken[]
  readonly maxExpression?: readonly SettingsBoundToken[]
}

// Spec: IV-16
export const SETTINGS_BOUNDS: Readonly<Record<string, SettingsBound>> = {
  'dayWidthPx': { min: 0.075, max: 1440 },
  'verticalZoom.ratio': { min: 1, max: 240 },
  'verticalZoom.automaticallyShownDepth': { min: 1, maxExpression: [{ num: 5 }] },
  'taskGroupPanelWidthPx': { min: 50 },
  'pinnedTaskGroupIds': { maxExpression: [{ num: 5 }] },
  'scrollPosition.leftEdgeDayOffsetPercent': { min: 0, exclusiveMax: 100 },
  'scrollPosition.topEdgeTaskGroupOffsetPercent': { min: 0, exclusiveMax: 100 },
  'delayDiagnosisSettings.parentChildTaskProgressGapTolerance.workingDays': { min: 0 },
  'delayDiagnosisSettings.parentChildTaskProgressGapTolerance.minutes': { min: 0 },
}

// Spec: FR-039
// Trap: SETTINGS_DEFAULTS holds these keys worked out at the defaults only;
// once a key they read is edited, work them out again from this rule.
// Trap: the value is from * times + plus + plusFrom * plusTimes, and
// plusFrom is null when the rule names no second key.
// Trap: a rule with index instead of from is index[by] * times.
export const SETTINGS_DERIVED = {
  'rulerFontSizePx': { index: 'fontSizeStepSizesPx', by: 'fontSizeStep', times: 1.5 },
  'rulerHeightPx': { from: 'rulerFontSizePx', times: 3, plus: 0, plusFrom: 'rulerLabelPadPx', plusTimes: 3 },
} as const

// see FR-063, table T-064 PI-2
// Trap: never read one of these from a document; a file does not carry them.
export const SETTINGS_CONSTANTS: {
  readonly actualGapPx: number
  readonly actualInitialWorkingDays: number
  readonly actualMinPx: number
  readonly actualOfPlan: number
  readonly appHeaderMaxHeightPx: number
  readonly arrowHeadOfSpan: number
  readonly assigneeLabelGapPx: number
  readonly basePlanHeightPx: number
  readonly canvasPaddingPx: number
  readonly chevronNotchOfHeight: number
  readonly chevronNotchOfWidth: number
  readonly commentBoxPadPx: number
  readonly commentBoxWrapWidthInHalfWidthChars: number
  readonly dependencyArrowLengthPx: number
  readonly dependencyArrowWidthPx: number
  readonly dependencyLagDefault: number
  readonly dependencyLeadInPx: number
  readonly dependencyLeadOutPx: number
  readonly dependencyWidthPx: number
  readonly dummyOpacity: number
  readonly exportCanvasHeightCapPx: number
  readonly exportCanvasSizePx: {
    readonly width: number
    readonly height: number
  }
  readonly fontMinPx: number
  readonly fontOfActual: number
  readonly fontSizeStepSizesPx: {
    readonly S: number
    readonly M: number
    readonly L: number
  }
  readonly groupLevelOfDetailBase: number
  readonly groupLevelOfDetailRatio: number
  readonly halfHourGridDashPx: {
    readonly on: number
    readonly off: number
  }
  readonly halfHourGridPxPerDay: number
  readonly halfWidthCharWidthOfFont: number
  readonly iconHintDelayMs: number
  readonly importMaxBytes: number
  readonly importMaxDate: string
  readonly importMaxDepth: number
  readonly importMaxItems: number
  readonly importMinDate: string
  readonly keptUnknownElementMaxDepth: number
  readonly labelGapPx: number
  readonly labelHaloOfFont: number
  readonly labelPadPx: number
  readonly labelTextBaselineShift: number
  readonly markerSizePx: number
  readonly markerStrokePx: number
  readonly maxGroupDepth: number
  readonly milestoneActualWorkingDays: number
  readonly milestoneNameMarkerGapPx: number
  readonly milestoneNameStartOfWidth: number
  readonly minShapeWidthPx: number
  readonly pinnedTaskGroupMax: number
  readonly planActualGuidePattern: {
    readonly on: number
    readonly off: number
  }
  readonly planActualGuideWeight: number
  readonly planStrokePx: number
  readonly progressLineOverhangPx: number
  readonly progressLineWidthPx: number
  readonly progressMarkerEdgeGapPx: number
  readonly pxPerDayAt1x: number
  readonly resumeArmOfMarker: number
  readonly resumeDashOffPx: number
  readonly resumeDashOnPx: number
  readonly resumeDashWidthPx: number
  readonly resumeHeadOfMarker: number
  readonly resumeOpacityUndecided: number
  readonly resumeScaleUndecided: number
  readonly rulerLabelBottomPadPx: number
  readonly rulerLabelGapPx: number
  readonly rulerLabelPadPx: number
  readonly rulerTierPxPerDayDay: number
  readonly rulerTierPxPerDayHour: number
  readonly rulerTierPxPerDayMonth: number
  readonly rulerTierPxPerDayWeek: number
  readonly shapeHeightOf: {
    readonly rectangle: number
    readonly chevron: number
    readonly arrow: number
    readonly dumbbell: number
    readonly milestone: number
  }
  readonly slopeHandleHalfPx: number
  readonly slopeHandleStrokePx: number
  readonly spanDotSizePx: number
  readonly stackGapPx: number
  readonly stackSafetyCap: number
  readonly starInnerOfOuter: number
  readonly taskGroupGapPx: number
  readonly taskGroupTitleFontPx: number
  readonly taskGroupTitleIndentPx: number
  readonly taskGroupTitleTopScale: number
  readonly taskHintDelayMs: number
  readonly thinArrowHeadHeightPx: number
  readonly thinArrowHeadLengthPx: number
  readonly thinFontScale: number
  readonly thinStrokeWidthPx: number
  readonly truncateWidthInHalfWidthChars: number
  readonly watermarkOpacity: number
  readonly workingTimesPerDayMax: number
  readonly zoomMax: number
  readonly zoomMin: number
  readonly zoomStep: number
} = {
  actualGapPx: 1.25,
  actualInitialWorkingDays: 1,
  actualMinPx: 10,
  actualOfPlan: 0.5715,
  appHeaderMaxHeightPx: 56,
  arrowHeadOfSpan: 0.4,
  assigneeLabelGapPx: 9,
  basePlanHeightPx: 17.5,
  canvasPaddingPx: 10,
  chevronNotchOfHeight: 0.45,
  chevronNotchOfWidth: 0.35,
  commentBoxPadPx: 1.875,
  commentBoxWrapWidthInHalfWidthChars: 128,
  dependencyArrowLengthPx: 4,
  dependencyArrowWidthPx: 4,
  dependencyLagDefault: 0,
  dependencyLeadInPx: 6,
  dependencyLeadOutPx: 3,
  dependencyWidthPx: 1.5,
  dummyOpacity: 0.20,
  exportCanvasHeightCapPx: 4096,
  exportCanvasSizePx: {
    width: 1920,
    height: 1080,
  },
  fontMinPx: 7.5,
  fontOfActual: 0.90,
  fontSizeStepSizesPx: {
    S: 7.5,
    M: 8.75,
    L: 10,
  },
  groupLevelOfDetailBase: 0.32,
  groupLevelOfDetailRatio: 1.5,
  halfHourGridDashPx: {
    on: 2,
    off: 3,
  },
  halfHourGridPxPerDay: 360,
  halfWidthCharWidthOfFont: 0.62,
  iconHintDelayMs: 300,
  importMaxBytes: 32,
  importMaxDate: '2149-12-31',
  importMaxDepth: 64,
  importMaxItems: 20000,
  importMinDate: '1984-01-01',
  keptUnknownElementMaxDepth: 16,
  labelGapPx: 6,
  labelHaloOfFont: 0.3,
  labelPadPx: 6,
  labelTextBaselineShift: 0.35,
  markerSizePx: 14,
  markerStrokePx: 0.8125,
  maxGroupDepth: 5,
  milestoneActualWorkingDays: 0,
  milestoneNameMarkerGapPx: 6,
  milestoneNameStartOfWidth: 0.25,
  minShapeWidthPx: 4,
  pinnedTaskGroupMax: 5,
  planActualGuidePattern: {
    on: 2,
    off: 2,
  },
  planActualGuideWeight: 1,
  planStrokePx: 1,
  progressLineOverhangPx: 3.75,
  progressLineWidthPx: 1.25,
  progressMarkerEdgeGapPx: 5,
  pxPerDayAt1x: 3.75,
  resumeArmOfMarker: 0.62,
  resumeDashOffPx: 1.25,
  resumeDashOnPx: 1.875,
  resumeDashWidthPx: 1.2,
  resumeHeadOfMarker: 0.22,
  resumeOpacityUndecided: 0.55,
  resumeScaleUndecided: 0.7,
  rulerLabelBottomPadPx: 1.875,
  rulerLabelGapPx: 1.25,
  rulerLabelPadPx: 1.25,
  rulerTierPxPerDayDay: 10.9375,
  rulerTierPxPerDayHour: 180,
  rulerTierPxPerDayMonth: 0.376785714285714375,
  rulerTierPxPerDayWeek: 1.5071428571428575,
  shapeHeightOf: {
    rectangle: 1.0,
    chevron: 1.0,
    arrow: 0.5,
    dumbbell: 0.5,
    milestone: 1.0,
  },
  slopeHandleHalfPx: 2.5,
  slopeHandleStrokePx: 1.0,
  spanDotSizePx: 4,
  stackGapPx: 1,
  stackSafetyCap: 255,
  starInnerOfOuter: 0.45,
  taskGroupGapPx: 0,
  taskGroupTitleFontPx: 12.1875,
  taskGroupTitleIndentPx: 10,
  taskGroupTitleTopScale: 1.3,
  taskHintDelayMs: 500,
  thinArrowHeadHeightPx: 3.5,
  thinArrowHeadLengthPx: 3.5,
  thinFontScale: 0.85,
  thinStrokeWidthPx: 1.75,
  truncateWidthInHalfWidthChars: 48,
  watermarkOpacity: 0.05,
  workingTimesPerDayMax: 5,
  zoomMax: 384,
  zoomMin: 0.02,
  zoomStep: 1.1,
  // Trap: these keys state no machine value, so none is generated:
  //   rulerFontSizePx (S-3)
  //   rulerHeightPx (S-2)
  //   planActualGuideColor (S-105)
}

// see table T-064 PI-2, PI-35
// Trap: only drawnSettingsOf builds one; nothing else joins the two.
export type DrawnSettings = DocumentSettings & typeof SETTINGS_CONSTANTS
// </generated>

// Trap: the order is table T-202's own type column, and FR-039 (MUST NOT) forbids either
// end wrapping round, so the ends are read from this list rather than counted modulo it.
export const DISPLAY_SCALE_STEPS: readonly DisplayScaleRatio[] = [
  0.5, 0.67, 0.75, 0.9, 1, 1.1, 1.25, 1.5, 1.75, 2,
]

export type DisplayScaleRatio = NonNullable<DocumentSettings['displayScaleRatio']>

// Why: the views of the three tables, one key each; the table names everywhere are this type's keys.
export type TableWindows = NonNullable<DocumentSettings['tableWindows']>

type ThemeHue = NonNullable<DocumentSettings['themeHue']>

// Why: themeHue is a name of table T-305 now (CR-851); a Record over the type, so a new name fails to compile here.
const THEME_HUES: Readonly<Record<ThemeHue, true>> = {
  blue: true,
  blueGreen: true,
  green: true,
  yellowGreen: true,
  yellow: true,
  orange: true,
  red: true,
  redPurple: true,
  purple: true,
  indigo: true,
}

// Spec: S-73, DR-5
/** @purity pure */
export function isThemeHue(value: unknown): value is ThemeHue {
  return typeof value === 'string' && Object.hasOwn(THEME_HUES, value)
}

/** @purity pure */
export function withVerticalZoomRatio<T extends Pick<DocumentSettings, 'verticalZoom'>>(settings: T, ratio: number): T {
  return { ...settings, verticalZoom: { ...settings.verticalZoom, ratio } }
}

/** @purity pure */
export function withDayWidthPx<T extends Pick<DocumentSettings, 'dayWidthPx'>>(settings: T, dayWidthPx: number): T {
  return { ...settings, dayWidthPx }
}

// Why: every stored key may be left out; an absent one reads the table T-209 default, never one of the reader's own.
/** @purity pure */
function storedNumberOf(held: number | undefined, key: string): number {
  if (typeof held === 'number' && Number.isFinite(held)) return held
  const fallback = SETTINGS_DEFAULTS[key]
  return typeof fallback === 'number' ? fallback : 0
}

/** @purity pure */
export function displayScaleRatioOf(settings: Pick<DocumentSettings, 'displayScaleRatio'>): number {
  return storedNumberOf(settings.displayScaleRatio, 'displayScaleRatio')
}

/** @purity pure */
export function dayWidthPxOf(settings: Pick<DocumentSettings, 'dayWidthPx'>): number {
  return storedNumberOf(settings.dayWidthPx, 'dayWidthPx')
}

/** @purity pure */
export function verticalZoomRatioOf(settings: Pick<DocumentSettings, 'verticalZoom'>): number {
  return storedNumberOf(settings.verticalZoom?.ratio, 'verticalZoom.ratio')
}

/** @purity pure */
export function automaticallyShownDepthOf(settings: Pick<DocumentSettings, 'verticalZoom'>): number | null {
  const held = settings.verticalZoom?.automaticallyShownDepth
  return typeof held === 'number' && Number.isFinite(held) ? held : null
}

/** @purity pure */
export function taskGroupPanelWidthPxOf(settings: Pick<DocumentSettings, 'taskGroupPanelWidthPx'>): number {
  return storedNumberOf(settings.taskGroupPanelWidthPx, 'taskGroupPanelWidthPx')
}

/** @purity pure */
export function pinnedTaskGroupIdsOf(settings: Pick<DocumentSettings, 'pinnedTaskGroupIds'>): readonly string[] {
  return settings.pinnedTaskGroupIds ?? []
}

/** @purity pure */
export function taskPlacementDirectionOf(
  settings: Pick<DocumentSettings, 'taskPlacementDirection'>,
): NonNullable<DocumentSettings['taskPlacementDirection']> {
  return settings.taskPlacementDirection ?? (SETTINGS_DEFAULTS['taskPlacementDirection'] === 'topToBottom' ? 'topToBottom' : 'bottomToTop')
}

export type CanvasElementKey = keyof NonNullable<DocumentSettings['scheduleCanvasElements']>

/** @purity pure */
export function isCanvasElementVisible(
  settings: Pick<DocumentSettings, 'scheduleCanvasElements'>,
  key: CanvasElementKey,
): boolean {
  return settings.scheduleCanvasElements?.[key] ?? SETTINGS_DEFAULTS[`scheduleCanvasElements.${key}`] === true
}

/** @purity pure */
export function isTimeOfDayVisibleOf(settings: Pick<DocumentSettings, 'isTimeOfDayVisible'>): boolean {
  return settings.isTimeOfDayVisible ?? SETTINGS_DEFAULTS['isTimeOfDayVisible'] === true
}

export interface StoredViewPlace {
  readonly leftEdgeDay: string | null
  readonly leftEdgeDayFraction: number
  readonly topEdgeTaskGroupId: string | null
  readonly topEdgeTaskGroupFraction: number
}

const PERCENT = 100

// Spec: S-630, S-77, S-177, S-78, S-176, OP-10
/** @purity pure */
export function storedViewPlaceOf(settings: Pick<DocumentSettings, 'scrollPosition'>): StoredViewPlace {
  const place = settings.scrollPosition
  if (place === undefined || place.type !== 'fixed') {
    return { leftEdgeDay: null, leftEdgeDayFraction: 0, topEdgeTaskGroupId: null, topEdgeTaskGroupFraction: 0 }
  }
  return {
    leftEdgeDay: place.leftEdgeDay,
    leftEdgeDayFraction: place.leftEdgeDayOffsetPercent / PERCENT,
    topEdgeTaskGroupId: place.topEdgeTaskGroupId,
    topEdgeTaskGroupFraction: place.topEdgeTaskGroupOffsetPercent / PERCENT,
  }
}

// Spec: S-630, S-631
/** @purity pure */
export function scrollPositionOf(place: StoredViewPlace): NonNullable<DocumentSettings['scrollPosition']> {
  const top = storedTopEdgeOf(place)
  if (place.leftEdgeDay === null || top === null) return { type: 'automatic' }
  return { type: 'fixed', leftEdgeDay: place.leftEdgeDay, leftEdgeDayOffsetPercent: place.leftEdgeDayFraction * PERCENT, ...top }
}

export type StoredTopEdge = Pick<
  Extract<NonNullable<DocumentSettings['scrollPosition']>, { readonly type: 'fixed' }>,
  'topEdgeTaskGroupId' | 'topEdgeTaskGroupOffsetPercent'
>

// Spec: S-631
// Why: the top edge alone, for a scroll that turns only the task groups (HF-15); no task group names no top edge.
/** @purity pure */
export function storedTopEdgeOf(place: Pick<StoredViewPlace, 'topEdgeTaskGroupId' | 'topEdgeTaskGroupFraction'>): StoredTopEdge | null {
  if (place.topEdgeTaskGroupId === null) return null
  return { topEdgeTaskGroupId: place.topEdgeTaskGroupId, topEdgeTaskGroupOffsetPercent: place.topEdgeTaskGroupFraction * PERCENT }
}

export interface ClampedValue {
  readonly key: string
  readonly was: number
  readonly now: number
}

export interface ClampResult {
  readonly settings: DocumentSettings
  readonly clamped: readonly ClampedValue[]
}

/** @purity pure */
function reach(value: unknown, path: readonly string[]): unknown {
  return path.reduce<unknown>(
    (at, key) => (at !== null && typeof at === 'object' ? (at as Record<string, unknown>)[key] : undefined),
    value,
  )
}

/** @purity pure */
function replace(value: unknown, path: readonly string[], put: number): unknown {
  const [head, ...rest] = path
  if (head === undefined) return put
  const held = value !== null && typeof value === 'object' ? (value as Record<string, unknown>) : {}
  return { ...held, [head]: rest.length === 0 ? put : replace(held[head], rest, put) }
}

// Trap: repeats boundValueOf of schedule-invariants.ts (IV-16); change both together.
/** @purity pure */
function expressionValueOf(expression: readonly SettingsBoundToken[], held: unknown): number | null {
  const stack: number[] = []
  for (const token of expression) {
    if ('key' in token) {
      const value = reach(held, token.key.split('.'))
      if (typeof value !== 'number' || !Number.isFinite(value)) return null
      stack.push(value)
      continue
    }
    if ('num' in token) {
      stack.push(token.num)
      continue
    }
    const right = stack.pop()
    const left = stack.pop()
    if (left === undefined || right === undefined) return null
    stack.push(token.op === '+' ? left + right
      : token.op === '-' ? left - right
        : token.op === '*' ? left * right
          : left / right)
  }
  const answer = stack.length === 1 ? stack[0] : undefined
  return answer === undefined || !Number.isFinite(answer) ? null : answer
}

// Spec: RS-51, IV-16
/** @purity pure */
function boundedValueOf(bound: SettingsBound, value: number, held: unknown): number {
  let now = value
  const ceiling = bound.maxExpression === undefined ? null : expressionValueOf(bound.maxExpression, held)
  if (ceiling !== null && now > ceiling) now = ceiling
  const floor = bound.minExpression === undefined ? null : expressionValueOf(bound.minExpression, held)
  if (floor !== null && now < floor) now = floor
  // Why: the fixed bounds last, so a floor read from another key never lifts a value past its own maximum.
  if (bound.min !== undefined && now < bound.min) now = bound.min
  if (bound.max !== undefined && now > bound.max) now = bound.max
  return now
}

// Spec: RS-51, IV-16
/** @purity pure */
export function clampedSettings(settings: DocumentSettings): ClampResult {
  let held: unknown = settings
  const wasByKey = new Map<string, number>()
  const keys = Object.keys(SETTINGS_BOUNDS)

  // Why: a floor or ceiling naming another key reads that key after its own clamp; a chain
  // (fontOfActual -> actualMinPx -> basePlanHeightPx) settles within one pass per key at most.
  for (let pass = 0; pass <= keys.length; pass++) {
    let moved = false
    for (const key of keys) {
      const bound = SETTINGS_BOUNDS[key]
      if (bound === undefined) continue
      const path = key.split('.')
      const value = reach(held, path)
      if (typeof value !== 'number' || !Number.isFinite(value)) continue

      const now = boundedValueOf(bound, value, held)
      if (now === value) continue
      if (!wasByKey.has(key)) wasByKey.set(key, value)
      held = replace(held, path, now)
      moved = true
    }
    if (!moved) break
  }

  const clamped: ClampedValue[] = []
  for (const [key, was] of wasByKey) {
    const now = reach(held, key.split('.')) as number
    if (now !== was) clamped.push({ key, was, now })
  }
  return { settings: held as DocumentSettings, clamped }
}

// Spec: OP-6
/** @purity pure */
function defaultDocumentSettings(): DocumentSettings {
  const built: Record<string, unknown> = {}
  for (const [dotted, value] of Object.entries(SETTINGS_DEFAULTS)) {
    const path = dotted.split('.')
    const leaf = path.pop()
    if (leaf === undefined) continue
    let foundAt = built
    for (const step of path) {
      const standing = foundAt[step]
      const group =
        typeof standing === 'object' && standing !== null
          ? (standing as Record<string, unknown>)
          : {}
      foundAt[step] = group
      foundAt = group
    }
    foundAt[leaf] = value
  }
  return built as DocumentSettings
}

export const DEFAULT_DOCUMENT_SETTINGS: DocumentSettings = defaultDocumentSettings()
