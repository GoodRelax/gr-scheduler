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
  readonly propertyPanelWidth: number
  readonly topBandHeight?: number
}

export interface ScreenRegions {
  readonly appHeader: ScreenRect
  readonly scheduleCanvas: ScreenRect
  readonly taskGroupPanel: ScreenRect
  readonly timeRuler: ScreenRect
  readonly propertiesPanel: ScreenRect
  readonly taskGroupArea: ScreenRect
}

export type RegionName = keyof ScreenRegions | null

const INNER_FIRST = [
  'taskGroupArea',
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
function rectHoldsPoint(area: ScreenRect, x: number, y: number): boolean {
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
  'pxPerDayAt1x', 'rulerLabelGap', 'rulerLabelPad',
  'rulerLabelBottomPad', 'basePlanHeight', 'actualMin', 'fontMin', 'actualGap',
  'taskGroupGap', 'dependencyWidth', 'dependencyArrowLength', 'dependencyLeadOut',
  'dependencyLeadIn', 'dependencyArrowWidth', 'markerSize',
  'markerStroke', 'resumeDashOn', 'resumeDashOff', 'resumeDashWidth', 'labelPad', 'labelGap',
  'milestoneNameMarkerGap', 'assigneeLabelGap', 'progressMarkerEdgeGap',
  'taskGroupTitleFont', 'taskGroupTitleIndent', 'planStroke', 'thinStrokeWidth',
  'thinArrowHeadLength', 'thinArrowHeadHeight', 'spanDotSize',
  'minShapeWidth', 'progressLineWidth', 'progressLineOverhang', 'commentBoxPad',
]

// Spec: FR-017, S-3, S-70, IMPS-1209, IMPS-1210
const PRESET_STEP: Readonly<Record<NonNullable<DocumentSettings['fontSizePreset']>, keyof typeof SETTINGS_CONSTANTS.fontSizeStepSizes>> = {
  small: 'S',
  medium: 'M',
  large: 'L',
}

const RULER_FONT_KEY = 'rulerFontSizePx'
const RULER_HEIGHT_KEY = 'rulerHeightPx'

/** @purity pure */
function storedRulerFontSizePxOf(settings: Pick<DocumentSettings, 'fontSizePreset'>): number {
  const rule = SETTINGS_DERIVED.rulerFontSizePx
  return SETTINGS_CONSTANTS.fontSizeStepSizes[PRESET_STEP[settings.fontSizePreset ?? 'medium']] * rule.times
}

/** @purity pure */
function storedRulerHeightPxOf(settings: Pick<DocumentSettings, 'fontSizePreset'>): number {
  const rule = SETTINGS_DERIVED.rulerHeightPx
  return storedRulerFontSizePxOf(settings) * rule.times + rule.plus + SETTINGS_CONSTANTS.rulerLabelPad * rule.plusTimes
}

/** @purity pure */
function drawnNumberOf(drawn: DrawnSettings, key: string, stored: () => number): number {
  const held = (drawn as unknown as Readonly<Record<string, unknown>>)[key]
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
  const indents = SETTINGS_CONSTANTS.taskGroupTitleIndent * ratio * SETTINGS_CONSTANTS.maxGroupDepth
  const grabStrip = NOT_STORED_ENTRANCE_SIZES['S-138'] * NOT_STORED_CHROME_SCALE['S-235']
  const taskGroupControls =
    ROW_CONTROL_COLUMNS * entranceOuterWidthPx() * NOT_STORED_CHROME_SCALE['S-235']
  const stored = taskGroupPanelWidthPxOf(settings) * displayScaleFractionOf(settings)
  return Math.max(stored, indents + grabStrip + taskGroupControls)
}

const DRAWN_AT_RATIO = '__drawnAtDisplayRatio'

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

// Spec: UZ-11, IMPS-1254, IMPS-1757, IMPS-1758, IMPS-1761, IMPS-1770, IMPS-1774, SC-3
/** @purity pure */
export function regionsFromScreen(
  env: ScreenEnvironment,
  settings: DocumentSettings,
): ScreenRegions {
  const drawn = drawnSettingsOf(settings)
  const headerHeight = Math.min(env.appHeaderHeight, drawn.appHeaderMaxHeight)

  const appHeader = rect(0, 0, env.width, headerHeight)
  const canvasTop = headerHeight + (env.topBandHeight ?? 0)
  const canvas = rect(0, canvasTop, env.width, env.height - canvasTop)

  const titleWidth = taskGroupPanelWidthPxOf(drawn)
  const propsWidth = env.propertyPanelWidth
  const bandHeight = rulerBandHeightOf(drawn)
  const bar = env.scrollbarThickness

  const taskGroupPanel = rect(canvas.x, canvas.y, titleWidth, canvas.height)
  const propertiesPanel = rect(
    canvas.x + canvas.width - propsWidth,
    canvas.y,
    propsWidth,
    canvas.height,
  )

  const taskGroupAreaX = canvas.x + titleWidth
  const taskGroupAreaY = canvas.y + bandHeight
  const taskGroupAreaWidth = canvas.width - drawn.canvasPadding - titleWidth - propsWidth - bar
  const taskGroupAreaHeight = canvas.height - bandHeight - drawn.canvasPadding - bar

  return {
    appHeader,
    scheduleCanvas: canvas,
    taskGroupPanel,
    timeRuler: rect(taskGroupAreaX, canvas.y, taskGroupAreaWidth, bandHeight),
    propertiesPanel,
    taskGroupArea: rect(taskGroupAreaX, taskGroupAreaY, taskGroupAreaWidth, taskGroupAreaHeight),
  }
}

// Spec: FR-039, T-252, DS-1
/** @purity pure */
export function regionsAtDisplayScale(
  regions: ScreenRegions,
  settings: DocumentSettings,
  displayScaleRatio: DisplayScaleRatio,
): ScreenRegions {
  const canvas = regions.scheduleCanvas
  const drawn = drawnSettingsOf(settings)
  const env: ScreenEnvironment = {
    width: regions.appHeader.width,
    height: canvas.y + canvas.height,
    appHeaderHeight: regions.appHeader.height,
    scrollbarThickness:
      canvas.height - rulerBandHeightOf(drawn) - drawn.canvasPadding - regions.taskGroupArea.height,
    propertyPanelWidth: regions.propertiesPanel.width,
    topBandHeight: canvas.y - regions.appHeader.height,
  }
  return regionsFromScreen(env, { ...settings, displayScaleRatio })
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
// </generated>
