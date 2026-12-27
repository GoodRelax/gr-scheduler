// File: ScreenRegions: the rectangles the screen is divided into.
// @unit      UF-58   (docs/spec/05-07-design.md, table T-075)
// @component ScreenRegions, layer layoutEngine (table T-062)
// @purity    pure
// @publishes table T-064 row PI-35

import {
  SETTINGS_CONSTANTS,
  SETTINGS_DERIVED,
  dayWidthPxOf,
  displayScaleRatioOf,
  isTimeOfDayVisibleOf,
  taskGroupPanelWidthPxOf,
  type DisplayScaleRatio,
  type DocumentSettings,
  type DrawnSettings,
} from '../../document-model/document-settings/document-settings'
import { timeZoneKeyOf } from '../../document-model/schedule/schedule'

export interface ScreenRect {
  readonly x: number
  readonly y: number
  readonly width: number
  readonly height: number
}

export interface ScreenEnvironment {
  readonly width: number
  readonly height: number
  readonly appHeaderHeight: number
  readonly scrollbarThickness: number
  readonly propertiesPanelWidthPx: number
  readonly topBandHeight?: number
}

export interface ScreenRegions {
  readonly appHeader: ScreenRect
  readonly scheduleCanvas: ScreenRect
  readonly taskGroupPanel: ScreenRect
  readonly timeRuler: ScreenRect
  readonly propertiesPanel: ScreenRect
  readonly taskGroupLanes: ScreenRect
}

export type RegionName = keyof ScreenRegions | null

const INNER_FIRST = [
  'taskGroupLanes',
  'timeRuler',
  'taskGroupPanel',
  'propertiesPanel',
  'appHeader',
  'scheduleCanvas',
] as const

/** @purity pure */
function rect(x: number, y: number, width: number, height: number): ScreenRect {
  return { x, y, width, height }
}

/** @purity pure */
export function rectHoldsPoint(area: ScreenRect, x: number, y: number): boolean {
  return x >= area.x && x < area.x + area.width && y >= area.y && y < area.y + area.height
}

// Spec: FR-039, T-252, IMPS-1223, IMPS-1228, IMPS-1202
// Trap: never answer a non-finite ratio. Callers multiply with it directly, and a NaN
// would travel silently -- as a refused panel drag, or as a shape drawn nowhere.
// Temporary: the T-206 constants keep the S-236 base, stored px (CSS px at ratio 1) take displayScaleFractionOf.
// Until: the constants are folded by 0.625 and S-236 leaves table T-206 (JDG-3277).
/** @purity pure */
export function displayRatioOf(settings: Pick<DocumentSettings, 'displayScaleRatio'>): number {
  return displayScaleFractionOf(settings) * NOT_STORED_DISPLAY_SCALE_BASE['S-236']
}

// Why: S-234 alone, never S-236: a DS-13 value is screen px already, as the author typed it.
/** @purity pure */
export function displayScaleFractionOf(settings: Pick<DocumentSettings, 'displayScaleRatio'>): number {
  return displayScaleRatioOf(settings)
}

// Trap: DS-1, DS-3, DS-4 and DS-9 only; S-56 (DS-5), S-11 (DS-10) and every ratio row keep out.
const SCALED_BY_THE_DISPLAY: readonly (keyof DrawnSettings)[] = [
  'pxPerDayAt1x', 'rulerLabelGapPx', 'rulerLabelPadPx',
  'rulerLabelBottomPadPx', 'basePlanHeightPx', 'actualMinPx', 'fontMinPx', 'actualGapPx',
  'taskGroupGapPx', 'dependencyWidthPx', 'dependencyArrowLengthPx', 'dependencyLeadOutPx',
  'dependencyLeadInPx', 'dependencyArrowWidthPx', 'markerSizePx',
  'markerStrokePx', 'resumeDashOnPx', 'resumeDashOffPx', 'resumeDashWidthPx', 'labelPadPx', 'labelGapPx',
  'milestoneNameMarkerGapPx', 'assigneeLabelGapPx', 'progressMarkerEdgeGapPx',
  'taskGroupTitleFontPx', 'taskGroupTitleIndentPx', 'planStrokePx', 'thinStrokeWidthPx',
  'thinArrowHeadLengthPx', 'thinArrowHeadHeightPx', 'spanDotSizePx',
  'minShapeWidthPx', 'progressLineWidthPx', 'progressLineOverhangPx', 'commentBoxPadPx',
]

// Spec: FR-017, S-3, S-70, IMPS-1209, IMPS-1210
const PRESET_STEP: Readonly<Record<NonNullable<DocumentSettings['fontSizePreset']>, keyof typeof SETTINGS_CONSTANTS.fontSizeStepSizesPx>> = {
  small: 'S',
  medium: 'M',
  large: 'L',
}

const RULER_FONT_KEY = 'rulerFontSizePx'
const RULER_HEIGHT_KEY = 'rulerHeightPx'

/** @purity pure */
function storedRulerFontSizePxOf(settings: Pick<DocumentSettings, 'fontSizePreset'>): number {
  const rule = SETTINGS_DERIVED.rulerFontSizePx
  return SETTINGS_CONSTANTS.fontSizeStepSizesPx[PRESET_STEP[settings.fontSizePreset ?? 'medium']] * rule.times
}

/** @purity pure */
function storedRulerHeightPxOf(settings: Pick<DocumentSettings, 'fontSizePreset'>): number {
  const rule = SETTINGS_DERIVED.rulerHeightPx
  return storedRulerFontSizePxOf(settings) * rule.times + rule.plus + SETTINGS_CONSTANTS.rulerLabelPadPx * rule.plusTimes
}

/** @purity pure */
function drawnNumberOf(drawn: DrawnSettings, key: string, stored: () => number): number {
  const held: unknown = Reflect.get(drawn, key)
  return typeof held === 'number' ? held : stored() * displayRatioOf(drawn)
}

/** @purity pure */
export function rulerFontSizePxOf(drawn: DrawnSettings): number {
  return drawnNumberOf(drawn, RULER_FONT_KEY, () => storedRulerFontSizePxOf(drawn))
}

/** @purity pure */
export function rulerHeightPxOf(drawn: DrawnSettings): number {
  return drawnNumberOf(drawn, RULER_HEIGHT_KEY, () => storedRulerHeightPxOf(drawn))
}

// Trap: S-243, not S-141: every entrance composed here sits on the Task Group Panel.
/** @purity pure */
function entranceOuterHeightPx(): number {
  return NOT_STORED_ENTRANCE_SIZES['S-138'] + NOT_STORED_ENTRANCE_SIZES['S-243'] * 2
}

/** @purity pure */
function entranceOuterWidthPx(): number {
  return entranceOuterHeightPx() + NOT_STORED_ENTRANCE_SIZES['S-237'] * 2
}

const ROW_CONTROL_COLUMNS = 4

const TASK_GROUP_CONTROL_LATTICE_RANKS = 2

// Spec: LF-16, HF-19, FR-029
/** @purity pure */
export function taskGroupControlLatticeHeightPx(): number {
  return entranceOuterHeightPx() * NOT_STORED_CHROME_SCALE['S-235'] * TASK_GROUP_CONTROL_LATTICE_RANKS
}

/** @purity pure */
function drawnTaskGroupPanelWidthPx(settings: DocumentSettings, ratio: number): number {
  const indents = SETTINGS_CONSTANTS.taskGroupTitleIndentPx * ratio * SETTINGS_CONSTANTS.maxGroupDepth
  const grabStrip = NOT_STORED_ENTRANCE_SIZES['S-138'] * NOT_STORED_CHROME_SCALE['S-235']
  const taskGroupControls =
    ROW_CONTROL_COLUMNS * entranceOuterWidthPx() * NOT_STORED_CHROME_SCALE['S-235']
  const stored = taskGroupPanelWidthPxOf(settings) * displayScaleFractionOf(settings)
  return Math.max(stored, indents + grabStrip + taskGroupControls)
}

// Spec: HF-10, HF-12, IMPS-1253
const HEAD_RUN_ENTRANCES = 7

const HEAD_COUNT_FONT_RATIO = 0.75

const FOLD_COUNT_MARK = '\u25be\u0020'

const LATIN_ONE_END = 0x100

/** @purity pure */
function foldedCountWidthPx(taskGroupCount: number): number {
  const fontPx = NOT_STORED_ENTRANCE_SIZES['S-138'] * HEAD_COUNT_FONT_RATIO
  let width = 0
  for (const character of FOLD_COUNT_MARK + String(taskGroupCount)) {
    const isHalfWidth = character.charCodeAt(0) < LATIN_ONE_END
    width += fontPx * NOT_STORED_PANEL_HEAD_RUN_SIZES[isHalfWidth ? 'S-652' : 'S-653']
  }
  return width
}

// Spec: IMPS-1252, IMPS-1253, IMPS-1967, HF-10
// Trap: drawnSettingsOf holds the width before this floor; the count is estimated, never measured (CR-916).
/** @purity pure */
function headRunFloorPx(drawnWidthPx: number, taskGroupCount: number): number {
  const entrances = HEAD_RUN_ENTRANCES * entranceOuterWidthPx() * NOT_STORED_CHROME_SCALE['S-235']
  const headRun = entrances + NOT_STORED_PANEL_HEAD_RUN_SIZES['S-313'] + foldedCountWidthPx(taskGroupCount)
  return Math.max(drawnWidthPx, headRun)
}

const DRAWN_AT_RATIO = '__drawnAtDisplayRatio'

/** @purity pure */
export function drawnTaskGroupPanelWidthOf(settings: DocumentSettings, taskGroupCount: number): number {
  return headRunFloorPx(taskGroupPanelWidthPxOf(drawnSettingsOf(settings)), taskGroupCount)
}

// Spec: VG-3, IMPS-802, DS-5, IMPS-1224, IMPS-1225, IMPS-1226, IMPS-1227, IMPS-1252, IMPS-1253
// Trap: the stored values are never rewritten (FR-039 MUST NOT). Each drawing side
// multiplies the STORED settings once on its way in; none of them scales a scaled value.
/** @purity pure */
export function drawnSettingsOf(settings: DocumentSettings): DrawnSettings {
  if (Object.prototype.hasOwnProperty.call(settings, DRAWN_AT_RATIO)) return settings as DrawnSettings
  const ratio = displayRatioOf(settings)
  // Why: constants last, so a same-named key the input carries never outvotes them.
  const merged: Record<string, unknown> = { ...settings, ...SETTINGS_CONSTANTS }
  if (ratio > 0) {
    if (ratio !== 1) {
      for (const key of SCALED_BY_THE_DISPLAY) {
        const value = merged[key]
        if (typeof value === 'number') merged[key] = value * ratio
      }
    }
    merged['taskGroupPanelWidthPx'] = drawnTaskGroupPanelWidthPx(settings, ratio)
    merged['dayWidthPx'] = dayWidthPxOf(settings) * displayScaleFractionOf(settings)
    merged[RULER_FONT_KEY] = storedRulerFontSizePxOf(settings) * ratio
    merged[RULER_HEIGHT_KEY] = storedRulerHeightPxOf(settings) * ratio
  }
  Object.defineProperty(merged, DRAWN_AT_RATIO, { value: ratio, enumerable: false })
  return merged as unknown as DrawnSettings
}

const RULER_BAND_ROWS = 3

/** @purity pure */
export function rulerZoneRowsOf(settings: Pick<DocumentSettings, 'isTimeOfDayVisible' | 'additionalTimeZones'>): readonly string[] {
  return isTimeOfDayVisibleOf(settings) ? (settings.additionalTimeZones ?? []).map(timeZoneKeyOf) : []
}

/** @purity pure */
export function rulerZoneRowHeightOf(drawn: DrawnSettings): number {
  return rulerHeightPxOf(drawn) / RULER_BAND_ROWS
}

// Spec: IMPS-716
/** @purity pure */
export function rulerBandHeightOf(drawn: DrawnSettings): number {
  return rulerHeightPxOf(drawn) + rulerZoneRowsOf(drawn).length * rulerZoneRowHeightOf(drawn)
}

// Spec: UZ-11, IMPS-1254, IMPS-1757, IMPS-1758, IMPS-1761, IMPS-1770, IMPS-1774, SC-3, IMPS-1253
/** @purity pure */
export function regionsFromScreen(
  env: ScreenEnvironment,
  settings: DocumentSettings,
  taskGroupCount: number,
): ScreenRegions {
  const drawn = drawnSettingsOf(settings)
  const headerHeight = Math.min(env.appHeaderHeight, drawn.appHeaderMaxHeightPx)

  const appHeader = rect(0, 0, env.width, headerHeight)
  const canvasTop = headerHeight + (env.topBandHeight ?? 0)
  const canvas = rect(0, canvasTop, env.width, env.height - canvasTop)

  const titleWidth = drawnTaskGroupPanelWidthOf(settings, taskGroupCount)
  const propsWidth = env.propertiesPanelWidthPx
  const bandHeight = rulerBandHeightOf(drawn)
  const bar = env.scrollbarThickness

  const taskGroupPanel = rect(canvas.x, canvas.y, titleWidth, canvas.height)
  const propertiesPanel = rect(
    canvas.x + canvas.width - propsWidth,
    canvas.y,
    propsWidth,
    canvas.height,
  )

  const taskGroupLanesX = canvas.x + titleWidth
  const taskGroupLanesY = canvas.y + bandHeight
  const taskGroupLanesWidth = canvas.width - drawn.canvasPaddingPx - titleWidth - propsWidth - bar
  const taskGroupLanesHeight = canvas.height - bandHeight - drawn.canvasPaddingPx - bar

  return {
    appHeader,
    scheduleCanvas: canvas,
    taskGroupPanel,
    timeRuler: rect(taskGroupLanesX, canvas.y, taskGroupLanesWidth, bandHeight),
    propertiesPanel,
    taskGroupLanes: rect(taskGroupLanesX, taskGroupLanesY, taskGroupLanesWidth, taskGroupLanesHeight),
  }
}

// Spec: FR-039, T-252, DS-1, IMPS-1253
/** @purity pure */
export function regionsAtDisplayScale(
  regions: ScreenRegions,
  settings: DocumentSettings,
  displayScaleRatio: DisplayScaleRatio,
  taskGroupCount: number,
): ScreenRegions {
  const canvas = regions.scheduleCanvas
  const drawn = drawnSettingsOf(settings)
  const env: ScreenEnvironment = {
    width: regions.appHeader.width,
    height: canvas.y + canvas.height,
    appHeaderHeight: regions.appHeader.height,
    scrollbarThickness:
      canvas.height - rulerBandHeightOf(drawn) - drawn.canvasPaddingPx - regions.taskGroupLanes.height,
    propertiesPanelWidthPx: regions.propertiesPanel.width,
    topBandHeight: canvas.y - regions.appHeader.height,
  }
  return regionsFromScreen(env, { ...settings, displayScaleRatio }, taskGroupCount)
}

/** @purity pure */
export function regionAtPointer(regions: ScreenRegions, x: number, y: number): RegionName {
  for (const name of INNER_FIRST) {
    if (rectHoldsPoint(regions[name], x, y)) return name
  }
  return null
}

// <generated -- do not edit by hand>
// Single source of truth:
//   docs/spec/_source/settings.json (table T-206)
// Rebuild: npm run gen   ||   npm run gen:check fails on drift.
// Spec: T-206
const NOT_STORED_DISPLAY_SCALE_BASE: {
  readonly 'S-236': number
} = {
  'S-236': 0.625,
}

// Spec: T-206
const NOT_STORED_ENTRANCE_SIZES: {
  readonly 'S-138': number
  readonly 'S-237': number
  readonly 'S-243': number
} = {
  'S-138': 16,
  'S-237': 1,
  'S-243': 1,
}

// Spec: T-206
const NOT_STORED_CHROME_SCALE: {
  readonly 'S-235': number
} = {
  'S-235': 0.6667,
}

// Spec: T-206
const NOT_STORED_PANEL_HEAD_RUN_SIZES: {
  readonly 'S-313': number
  readonly 'S-652': number
  readonly 'S-653': number
} = {
  'S-313': 4,
  'S-652': 0.5,
  'S-653': 1,
}
// </generated>
