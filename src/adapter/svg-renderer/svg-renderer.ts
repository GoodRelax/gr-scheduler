// File: SvgRenderer: turns the schedule geometry into one SVG string.
// @unit      UF-32   (docs/spec/05-07-design.md, table T-075)
// @component SvgRenderer, layer Adapter (table T-062)
// @purity    pure
// @publishes table T-064 row PI-19

import {
  SETTINGS_CONSTANTS,
  SETTINGS_DEFAULTS,
  type DocumentSettings,
} from '../../entity/document-model/document-settings/document-settings'
import {
  DEFAULT_CALENDAR_VALUES,
  PRINTED_TIME_ZONE,
  customColorForThemeOf,
  hslOf,
  standardTimeZoneKeyOf,
  type Color,
  type ScheduleData,
} from '../../entity/document-model/schedule/schedule'
import type { ItemRef, Selection } from '../../entity/document-model/selection/selection'
import type { Hit } from '../../entity/layout-engine/item-hit-area/item-hit-area'
import {
  selectedLinksOf,
  type Path,
  type Point,
  type DrawnGeometry,
} from '../../entity/layout-engine/schedule-geometry/schedule-geometry'
import type { LayoutInView } from '../../entity/layout-engine/schedule-layout/schedule-layout'
import {
  drawnSettingsOf,
  type ScreenRect,
  type ScreenRegions,
} from '../../entity/layout-engine/screen-regions/screen-regions'
import { bandWidthOf, gridParts, rulerMarksShownAt, rulerPlanOf, type GridInput, type PictureReach } from './schedule-grid'
import { placedOfLayout, pulledFiguresOf } from './pulled-labels'
import themeHueRoster from './theme-hue-roster.json'
import {
  guideCursorPointOf,
  jumpLandingRingParts,
  overlayParts,
  tentativeAndWatermarkOf,
  parentTaskParts,
  type ViewerValues,
} from './schedule-overlays'
import {
  baselineOutlineParts,
  dependencyLinkParts,
  landingLinkOf,
  pointerOnDummyTaskUidOf,
  pointerOnMarkerTaskUidOf,
  taskFigureParts,
} from './schedule-task-figures'

export type { SvgSurface } from './svg-surface'
export { beneathPictureFromSchedule, beneathPictureShiftOf } from './beneath-picture-pieces'
export type { BeneathPicture, PicturePiece, PieceCoordinateSpace, PictureShift } from './beneath-picture-pieces'

export { markerGlyphSvg } from './schedule-task-figures'

export type SchedulePicture = 'screen' | 'export'

export type { ViewerValues }
export { screenPulledGeometryOf } from './pulled-labels'

export { jumpLandingRingOf } from './schedule-overlays'

export { rulerClockRowsOf } from './schedule-grid'
export type { RulerClockRow } from './schedule-grid'

export interface DualCursorFollow {
  readonly side: 'cursorA' | 'cursorB'
  readonly x: number | null
}

export interface Watermark {
  readonly openedBy: string
  readonly stampedAt: string
}

export interface BeneathPointerReading {
  readonly guideCursorPoint: Point | null
  readonly pointerOnDummyTaskUid: number | null
  readonly pointerOnMarkerTaskUid: number | null
}

// Spec: PI-19, CE-5, ZO-2, ZO-3, ZO-8
// Why: svgFromSchedule draws with this answer and the shell keys its held picture on it, so the two cannot part.
/** @purity pure */
export function beneathPointerReadingOf(
  regions: ScreenRegions,
  viewer: Pick<ViewerValues, 'guideCursorMode'>,
  pointer: Point | null,
  hovered: Hit | null,
): BeneathPointerReading {
  return {
    guideCursorPoint: guideCursorPointOf(regions, viewer.guideCursorMode, pointer),
    pointerOnDummyTaskUid: pointerOnDummyTaskUidOf(hovered),
    pointerOnMarkerTaskUid: pointerOnMarkerTaskUidOf(hovered),
  }
}

const OFF_SCREEN_SIDE_MARGIN = 0.25

// Why: the chart's own surface, not a stopped default: MK-12 leaves the browser its defaults, and PE-0 takes out the one of them that starts a text selection.
// Trap: the prefixed spelling first, so a viewer that reads only that one still obeys PE-0.
const NO_TEXT_SELECTION_STYLE = '-webkit-user-select:none;user-select:none'

/** @purity pure */
export function escaped(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

// Spec: NS-3
/** @purity pure */
export function rounded(value: number): string {
  return (Math.round(value * 100) / 100).toString()
}

// Trap: key by the document's id, never an array index: a delete or a sideways scroll moves an index.
/** @purity pure */
export function figureKey(key: string): string {
  return ` data-figure="${escaped(key)}"`
}

/** @purity pure */
export function pointsOf(path: Path): string {
  return path.map((one) => `${rounded(one.x)},${rounded(one.y)}`).join(' ')
}

/** @purity pure */
export function boxOfPoints(path: Path): ScreenRect | null {
  const first = path[0]
  if (first === undefined) return null
  let left = first.x
  let right = first.x
  let top = first.y
  let bottom = first.y
  for (const one of path) {
    left = Math.min(left, one.x)
    right = Math.max(right, one.x)
    top = Math.min(top, one.y)
    bottom = Math.max(bottom, one.y)
  }
  return { x: left, y: top, width: right - left, height: bottom - top }
}

// Spec: SL-8
/** @purity pure */
export function selectionFrameSvg(box: ScreenRect, color: string, key: string): string {
  const stroke = NOT_STORED_SELECTION_SIZES['S-174']
  const [on, off] = NOT_STORED_SELECTION_SIZES['S-175']
  const width = Math.max(box.width, stroke)
  const height = Math.max(box.height, stroke)
  return (
    `<rect x="${rounded(box.x - (width - box.width) / 2)}"` +
    ` y="${rounded(box.y - (height - box.height) / 2)}"` +
    ` width="${rounded(width)}" height="${rounded(height)}"` +
    ` fill="none" stroke="${color}" stroke-width="${rounded(stroke)}"` +
    ` stroke-dasharray="${rounded(on)} ${rounded(off)}"${figureKey(key)}/>`
  )
}

// Spec: SL-8, EL-16
/** @purity pure */
export function emphasizedWidthOf(own: number): number {
  return own + NOT_STORED_DEPENDENCY_EMPHASIS_SIZES['S-447']
}

// Spec: DC-8
/** @purity pure */
export function selectedLineWidth(own: number, isSelected: boolean): number {
  return isSelected ? own * NOT_STORED_SELECTION_SIZES['S-178'] : own
}

// Spec: EP-1, ZO-5
/** @purity pure */
export function bandBaselineYOf(band: ScreenRect, fontPx: number): number {
  return band.y + band.height / 2 + fontPx * SETTINGS_CONSTANTS.labelTextBaselineShift
}

// Spec: CF-1
/** @purity pure */
export function isScheduleColorRow(specTableRowId: string): boolean {
  return SCHEDULE_COLORS[specTableRowId] !== undefined
}

// Spec: FR-041, IMPS-168
/** @purity pure */
export function achromatic(color: string): string {
  const asHsl = /^hsla?\(\s*[\d.]+\s*[, ]\s*[\d.]+%\s*[, ]\s*([\d.]+)%/.exec(color.trim())
  if (asHsl !== null) return `hsl(0 0% ${asHsl[1] as string}%)`
  const asHex = /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.exec(color.trim())
  if (asHex === null) return color
  const digits = asHex[1] as string
  const wide = digits.length === 3 ? digits.replace(/./g, (one) => one + one) : digits
  const channels = [0, 2, 4].map((at) => parseInt(wide.slice(at, at + 2), 16) / 255)
  const lightness = (Math.max(...channels) + Math.min(...channels)) / 2
  return `hsl(0 0% ${rounded(lightness * 100)}%)`
}

// Spec: T-236, FR-041, CF-1, IMPS-129, IMPS-137, IMPS-138, IMPS-139, IMPS-140, IMPS-146, IMPS-160, IMPS-169, IMPS-141, IMPS-142, IMPS-143
// Why: a row whose cell names another row (S-527, S-528) is drawn as that row, so it shifts with it (T-366).
/** @purity pure */
export function colorOf(specTableRowId: string, hue: number, isDarkTheme: boolean, isMonochrome: boolean): string {
  const named = SCHEDULE_COLORS_SOURCES[specTableRowId]?.[isDarkTheme ? 'dark' : 'light']
  const resolvedColorRowId = named !== undefined && SCHEDULE_COLORS[named] !== undefined ? named : specTableRowId
  const row = SCHEDULE_COLORS[resolvedColorRowId]
  if (row === undefined) throw new Error(`table T-236 does not reach this unit with ${specTableRowId}`)
  const written = solvedCellOf(resolvedColorRowId, isDarkTheme ? row.dark : row.light, themeSolveOf(hue, isDarkTheme, isMonochrome), isDarkTheme)
  const colored = row.isFollowingHue ? written.replace(/\bH\b/g, rounded(hue)) : written
  return isMonochrome ? achromatic(colored) : colored
}

interface ThemeSolve {
  readonly shift: number
  readonly groundSaturation: number | null
}

const SHIFT_RATIO_ROW_OF: Readonly<Record<string, 'S-522' | 'S-523' | 'S-524' | 'S-525'>> = {
  'S-155': 'S-522',
  'S-156': 'S-523',
  'S-157': 'S-524',
  'S-151': 'S-525',
}

const GROUND_ROW = 'S-146'

const CT_FLOOR = { 'CT-3': 3, 'CT-4': 3, 'CT-5': 1.3 } as const

const TEXT_ON_GROUND_FLOOR = 4.5
const TEXT_ROWS_ON_GROUND = ['S-147', 'S-148', 'S-503'] as const
const LINE_ROWS_ON_GROUND = ['S-159', 'S-160', 'S-163', 'S-195', 'S-312', 'S-364'] as const

// Why: white is the ground's own color (S-314), so CV-8 leaves it out; transparent has no string cell.
const PALETTE_ROWS_OFF_THE_GROUND: readonly string[] = ['S-314']

const TENTHS = 10

const HUES_IN_A_TURN = 360

/** @purity pure */
function tenthOf(value: number): number {
  return Math.round(value * TENTHS) / TENTHS
}

/** @purity pure */
function shiftedCellOf(written: string, delta: number): string {
  const cell = HSL_CELL.exec(written)
  if (cell === null) return written
  return `hsl(H ${cell[1] as string}% ${rounded(tenthOf(clampedPercent(Number(cell[2]) + delta)))}%)`
}

/** @purity pure */
function shiftDeltaOf(specTableRowId: string, shift: number, isDarkTheme: boolean): number | null {
  const ratioRow = SHIFT_RATIO_ROW_OF[specTableRowId]
  if (ratioRow === undefined) return null
  return (isDarkTheme ? 1 : -1) * shift * NOT_STORED_THEME_SOLVE[ratioRow]
}

// Spec: CF-2, CF-4, IMPS-147
/** @purity pure */
function solvedCellOf(specTableRowId: string, written: string, solve: ThemeSolve, isDarkTheme: boolean): string {
  const delta = shiftDeltaOf(specTableRowId, solve.shift, isDarkTheme)
  if (delta !== null) return delta === 0 ? written : shiftedCellOf(written, delta)
  if (specTableRowId === GROUND_ROW && solve.groundSaturation !== null) return withSaturation(written, solve.groundSaturation)
  return written
}

/** @purity pure */
function withSaturation(written: string, saturation: number): string {
  const cell = HSL_CELL.exec(written)
  const lightness = cell === null ? hexToHsl(written).l : Number(cell[2])
  return `hsl(H ${rounded(saturation)}% ${rounded(lightness)}%)`
}

// Spec: CF-6, CV-7
/** @purity pure */
function measuredCellOf(written: string, hue: number, isMonochrome: boolean): readonly [number, number, number] {
  const cell = HSL_CELL.exec(written)
  const rgb = cell === null ? hexChannelsOf(written) : hslToRgbChannels(hue, Number(cell[1]), Number(cell[2]))
  return isMonochrome ? grayChannelsOf(rgb) : rgb
}

/** @purity pure */
function hexChannelsOf(hex: string): readonly [number, number, number] {
  const [red = 0, green = 0, blue = 0] = [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16))
  return [red, green, blue]
}

/** @purity pure */
function themeCellOf(specTableRowId: string, isDarkTheme: boolean): string {
  const row = SCHEDULE_COLORS[specTableRowId]
  if (row === undefined) throw new Error(`table T-236 does not reach this unit with ${specTableRowId}`)
  return isDarkTheme ? row.dark : row.light
}

/** @purity pure */
function shiftedThemeCellOf(specTableRowId: string, shift: number, isDarkTheme: boolean): string {
  return solvedCellOf(specTableRowId, themeCellOf(specTableRowId, isDarkTheme), { shift, groundSaturation: null }, isDarkTheme)
}

// Spec: CF-3, CT-3, CT-4, CT-5, IMPS-1267, IMPS-130
/** @purity pure */
function meetsShiftFloors(hue: number, isDarkTheme: boolean, isMonochrome: boolean, shift: number): boolean {
  const ground = measuredCellOf(withSaturation(themeCellOf(GROUND_ROW, isDarkTheme), 0), hue, isMonochrome)
  const measured = (specTableRowId: string): readonly [number, number, number] =>
    measuredCellOf(shiftedThemeCellOf(specTableRowId, shift, isDarkTheme), hue, isMonochrome)
  const plan = measured('S-155')
  return (
    contrastRatioOf(measured('S-157'), plan) >= CT_FLOOR['CT-3'] &&
    contrastRatioOf(measured('S-156'), ground) >= CT_FLOOR['CT-4'] &&
    contrastRatioOf(plan, ground) >= CT_FLOOR['CT-5']
  )
}

// Spec: IMPS-130, IMPS-147
/** @purity pure */
function shiftOf(hue: number, isDarkTheme: boolean, isMonochrome: boolean): number {
  const cap = NOT_STORED_THEME_SOLVE['S-521']
  for (let shift = 0; shift <= cap; shift += NOT_STORED_THEME_SOLVE['S-520']) {
    if (meetsShiftFloors(hue, isDarkTheme, isMonochrome, shift)) return shift
  }
  return cap
}

// Spec: CF-5, CV-8, T-294
/** @purity pure */
function shiftedGroundPairsOf(hue: number, isDarkTheme: boolean, shift: number): readonly GroundPair[] {
  const pairs: readonly (readonly [string, number])[] = [
    [shiftedThemeCellOf('S-156', shift, isDarkTheme), CT_FLOOR['CT-4']],
    [shiftedThemeCellOf('S-155', shift, isDarkTheme), CT_FLOOR['CT-5']],
    [shiftedThemeCellOf('S-151', shift, isDarkTheme), CT_FLOOR['CT-4']],
  ]
  return pairs.map(([cell, floor]) => [relativeLuminance(measuredCellOf(cell, hue, false)), floor] as const)
}

// Spec: CF-5, CV-8, T-294, NFR-007
// Why: these inks do not follow the hue, so they are measured once per light/dark, not once per hue.
/** @purity pure */
function fixedGroundPairsOf(isDarkTheme: boolean): readonly GroundPair[] {
  const pairs: (readonly [string, number])[] = [
    ...TEXT_ROWS_ON_GROUND.map((specTableRowId) => [themeCellOf(specTableRowId, isDarkTheme), TEXT_ON_GROUND_FLOOR] as const),
    ...LINE_ROWS_ON_GROUND.map((specTableRowId) => [themeCellOf(specTableRowId, isDarkTheme), CT_FLOOR['CT-4']] as const),
  ]
  for (const named of Object.values(COLOR_NAME_VALUES)) {
    if (PALETTE_ROWS_OFF_THE_GROUND.includes(named.specTableRowId)) continue
    const forms = isDarkTheme ? named.dark : named.light
    if (typeof forms.outline === 'string') pairs.push([forms.outline, CT_FLOOR['CT-4']])
    if (typeof forms.fill === 'string') pairs.push([forms.fill, CT_FLOOR['CT-5']])
  }
  return pairs.map(([cell, floor]) => [relativeLuminance(hexChannelsOf(cell)), floor] as const)
}

type GroundPair = readonly [number, number]

/** @purity pure */
function groundPasses(hue: number, isDarkTheme: boolean, pairs: readonly GroundPair[], saturation: number): boolean {
  const ground = measuredCellOf(withSaturation(themeCellOf(GROUND_ROW, isDarkTheme), saturation), hue, false)
  const groundLuminance = relativeLuminance(ground)
  return pairs.every(([ink, floor]) =>
    (Math.max(ink, groundLuminance) + LUMINANCE_OFFSET) / (Math.min(ink, groundLuminance) + LUMINANCE_OFFSET) >= floor)
}

// Spec: CF-4, S-526, IMPS-130, IMPS-147
/** @purity pure */
function groundSaturationOf(hue: number, isDarkTheme: boolean, shift: number, fixed: readonly GroundPair[]): number | null {
  const pairs = [...shiftedGroundPairsOf(hue, isDarkTheme, shift), ...fixed]
  const written = HSL_CELL.exec(themeCellOf(GROUND_ROW, isDarkTheme))
  const top = written === null ? hexToHsl(themeCellOf(GROUND_ROW, isDarkTheme)).s : Number(written[1])
  if (groundPasses(hue, isDarkTheme, pairs, top)) return null
  let low = 0
  let high = top
  for (let halving = 0; halving < NOT_STORED_THEME_SOLVE['S-526']; halving += 1) {
    const middle = (low + high) / 2
    if (groundPasses(hue, isDarkTheme, pairs, middle)) low = middle
    else high = middle
  }
  const found = Math.floor(low * TENTHS) / TENTHS
  return found >= top ? null : found
}

// Spec: IMPS-146
// Why: monochrome draws S-146 gray whatever its saturation, so CF-4's 0 is the table's own cell grayed.
/** @purity pure */
function solvedThemeOf(hue: number, isDarkTheme: boolean, isMonochrome: boolean, fixed: readonly GroundPair[]): ThemeSolve {
  const shift = shiftOf(hue, isDarkTheme, isMonochrome)
  return { shift, groundSaturation: isMonochrome ? null : groundSaturationOf(hue, isDarkTheme, shift, fixed) }
}

/** @purity pure */
function themeVariantOf(isDarkTheme: boolean, isMonochrome: boolean): number {
  return (isDarkTheme ? 2 : 0) + (isMonochrome ? 1 : 0)
}

// Why: every hue the document can hold (0..359) reads the table solved at load; any other number is solved here.
/** @purity pure */
function themeSolveOf(hue: number, isDarkTheme: boolean, isMonochrome: boolean): ThemeSolve {
  if (!Number.isFinite(hue)) return { shift: 0, groundSaturation: null }
  const solved = Number.isInteger(hue) ? SOLVED_THEMES[themeVariantOf(isDarkTheme, isMonochrome)]?.[hue] : undefined
  return solved ?? solvedThemeOf(hue, isDarkTheme, isMonochrome, fixedGroundPairsOf(isDarkTheme))
}

/** @purity pure */
function solvedThemeTableOf(): readonly (readonly ThemeSolve[])[] {
  return [false, true].flatMap(/** @purity semi-pure-immutable */ (dark) => {
    const fixed = fixedGroundPairsOf(dark)
    return [false, true].map((isMonochrome) =>
      Array.from({ length: HUES_IN_A_TURN }, (_, hue) => solvedThemeOf(hue, dark, isMonochrome, fixed)),
    )
  })
}

// Spec: T-236, FR-041, CV-9
// Why: one reader of the theme rows for the drawing and the panel's swatches, so the two cannot drift.
/** @purity pure */
function themedColors(hue: number, isDarkTheme: boolean, isMonochrome: boolean): (specTableRowId: string) => string {
  return (specTableRowId) => colorOf(specTableRowId, hue, isDarkTheme, isMonochrome)
}

export type ColorForm = keyof PaletteForms

export type ChosenColor = (stored: Color | undefined, form: ColorForm) => string | null

const NOT_DRAWN = 'none'

// Spec: CV-1, CV-3, AT-233
/** @purity pure */
export function colorTextOf(color: Color | undefined, isDarkTheme: boolean): string | null {
  if (color === undefined) return TRANSPARENT_SPELLING
  if (color.type === 'theme') return null
  if (color.type === 'palette') return color.name
  return customColorForThemeOf(color, isDarkTheme)
}

const TRANSPARENT_SPELLING = 'transparent'

const CUSTOM_SIDE = /^#[0-9a-f]{6}$/

const HSL_CELL = /^hsl\(\s*\S+\s+([\d.]+)%\s+([\d.]+)%\s*\)$/

// Spec: CV-6, S-155, S-157
/** @purity pure */
function planToActualShift(isDarkTheme: boolean): { readonly s: number; readonly l: number } {
  /** @purity pure */
  const cellOf = (specTableRowId: string): string => {
    const row = SCHEDULE_COLORS[specTableRowId]
    return (isDarkTheme ? row?.dark : row?.light) ?? ''
  }
  const plan = HSL_CELL.exec(cellOf('S-155'))
  const actual = HSL_CELL.exec(cellOf('S-157'))
  if (plan === null || actual === null) throw new Error('table T-236 S-155 / S-157 is not an hsl() cell')
  return {
    s: Number(actual[1]) - Number(plan[1]),
    l: Number(actual[2]) - Number(plan[2]),
  }
}

/** @purity pure */
function clampedPercent(value: number): number {
  return Math.min(100, Math.max(0, value))
}

interface Hsl {
  readonly h: number
  readonly s: number
  readonly l: number
}

// Spec: CV-10
/** @purity pure */
function hexToHsl(hex: string): Hsl {
  const read = hslOf(hex)
  return { h: read.hue, s: read.saturation * 100, l: read.lightness * 100 }
}

/** @purity pure */
function hslToRgbChannels(hue: number, saturation: number, lightness: number): readonly [number, number, number] {
  const s = saturation / 100
  const l = lightness / 100
  const k = (n: number): number => (n + hue / 30) % 12
  const a = s * Math.min(l, 1 - l)
  const f = (n: number): number => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)))
  return [f(0), f(8), f(4)].map((v) => Math.round(v * 255)) as [number, number, number]
}

// Spec: CV-10, CV-7
/** @purity pure */
function grayChannelsOf(rgb: readonly [number, number, number]): readonly [number, number, number] {
  const gray = Math.round(((Math.max(...rgb) + Math.min(...rgb)) / 2 / 255) * 255)
  return [gray, gray, gray]
}

// Spec: CV-10
/** @purity pure */
function measuredRgbOf(hsl: Hsl, isMonochrome: boolean): readonly [number, number, number] {
  const rgb = hslToRgbChannels(hsl.h, hsl.s, hsl.l)
  return isMonochrome ? grayChannelsOf(rgb) : rgb
}

const LUMINANCE_THRESHOLD = 0.03928
const LUMINANCE_OFFSET = 0.05
const LUMINANCE_WEIGHTS: readonly [number, number, number] = [0.2126, 0.7152, 0.0722]

// Spec: CV-10
/** @purity pure */
function relativeLuminance(rgb: readonly [number, number, number]): number {
  /** @purity pure */
  const channel = (value: number): number => {
    const v = value / 255
    return v <= LUMINANCE_THRESHOLD ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
  }
  return LUMINANCE_WEIGHTS.reduce((sum, weight, index) => sum + weight * channel(rgb[index] as number), 0)
}

// Spec: CV-10
/** @purity pure */
function contrastRatioOf(a: readonly [number, number, number], b: readonly [number, number, number]): number {
  const lumA = relativeLuminance(a)
  const lumB = relativeLuminance(b)
  return (Math.max(lumA, lumB) + LUMINANCE_OFFSET) / (Math.min(lumA, lumB) + LUMINANCE_OFFSET)
}

const ACTUAL_TO_PICK_CONTRAST_TARGET = 3

// Spec: CV-10
/** @purity pure */
function meetsContrastTarget(candidate: Hsl, pick: Hsl, isMonochrome: boolean): boolean {
  const ratio = contrastRatioOf(measuredRgbOf(candidate, isMonochrome), measuredRgbOf(pick, isMonochrome))
  return ratio >= ACTUAL_TO_PICK_CONTRAST_TARGET
}

// Spec: CV-10
/** @purity pure */
function saturationOfActual(pick: Hsl, shift: { readonly s: number }): number {
  return pick.s === 0 ? 0 : clampedPercent(pick.s + shift.s)
}

// Spec: CV-10
/** @purity pure */
function lightnessCandidateOf(pick: Hsl, delta: number): number {
  const bounds = NOT_STORED_CUSTOM_ACTUAL_LIGHTNESS
  return Math.min(bounds['S-416'], Math.max(bounds['S-415'], pick.l + delta))
}

// Spec: CV-10, IMPS-133
/** @purity pure */
function lightnessOfActual(
  pick: Hsl,
  saturation: number,
  shift: { readonly l: number },
  isMonochrome: boolean,
): number {
  const bounds = NOT_STORED_CUSTOM_ACTUAL_LIGHTNESS
  const forward: Hsl = { h: pick.h, s: saturation, l: lightnessCandidateOf(pick, shift.l) }
  if (meetsContrastTarget(forward, pick, isMonochrome)) return forward.l
  const backward: Hsl = { h: pick.h, s: saturation, l: lightnessCandidateOf(pick, -shift.l) }
  if (meetsContrastTarget(backward, pick, isMonochrome)) return backward.l
  const floor: Hsl = { h: pick.h, s: saturation, l: bounds['S-415'] }
  const ceiling: Hsl = { h: pick.h, s: saturation, l: bounds['S-416'] }
  const floorRatio = contrastRatioOf(measuredRgbOf(floor, isMonochrome), measuredRgbOf(pick, isMonochrome))
  const ceilingRatio = contrastRatioOf(measuredRgbOf(ceiling, isMonochrome), measuredRgbOf(pick, isMonochrome))
  return floorRatio >= ceilingRatio ? floor.l : ceiling.l
}

// Spec: CV-6, CV-10, IMPS-132, IMPS-134
/** @purity pure */
export function actualOfCustom(hex: string, isDarkTheme: boolean, isMonochrome: boolean): string {
  const pick = hexToHsl(hex)
  const shift = planToActualShift(isDarkTheme)
  const s = saturationOfActual(pick, shift)
  const l = lightnessOfActual(pick, s, shift, isMonochrome)
  return `hsl(${rounded(pick.h)} ${rounded(s)}% ${rounded(l)}%)`
}

// Spec: CV-6, CV-3, T-294, IMPS-122, IMPS-127, IMPS-128
/** @purity pure */
function drawnChoice(
  stored: string,
  form: ColorForm,
  isDarkTheme: boolean,
  isMonochrome: boolean,
  themed: (specTableRowId: string) => string,
): string | null {
  // Why: the generator keys the palette by the stored beta name (dimGray), so the name is looked up as it is.
  // Trap: only a custom side is folded to lower case; folding a name too would also draw a spelling the schema refuses.
  const named = COLOR_NAME_VALUES[stored]
  const spelling = stored.toLowerCase()
  if (named !== undefined) {
    const cell = (isDarkTheme ? named.dark : named.light)[form]
    if (cell === null) return NOT_DRAWN
    if (cell === false) return null
    return typeof cell === 'string' ? cell : themed(cell.sameAs)
  }
  if (!CUSTOM_SIDE.test(spelling)) return null
  return form === 'actual' ? actualOfCustom(spelling, isDarkTheme, isMonochrome) : spelling
}

// Spec: CV-6, CV-7, FR-041, IMPS-126
// Why: null keeps the theme's color: nothing chosen, or a form the chosen name offers no value for.
/** @purity pure */
function chosenColorOf(
  stored: string | null,
  form: ColorForm,
  isDarkTheme: boolean,
  isMonochrome: boolean,
  themed: (specTableRowId: string) => string,
): string | null {
  if (stored === null) return null
  const drawn = drawnChoice(stored, form, isDarkTheme, isMonochrome, themed)
  if (drawn === null) return null
  return isMonochrome ? achromatic(drawn) : drawn
}

const THEME_ROW_OF_FORM: Readonly<Record<ColorForm, string>> = {
  fill: 'S-155',
  outline: 'S-156',
  actual: 'S-157',
  band: 'S-164',
}

const GRAY_LIGHTNESS = /([\d.]+)%\)$/

const INK_ON_LIGHT = '#000000'
const INK_ON_DARK = '#ffffff'
const INK_TURNS_AT_LIGHTNESS = 50

/** @purity pure */
export function inkOn(paint: string): string {
  const lightness = GRAY_LIGHTNESS.exec(achromatic(paint))
  if (lightness === null) return ''
  return Number(lightness[1]) < INK_TURNS_AT_LIGHTNESS ? INK_ON_DARK : INK_ON_LIGHT
}

// Spec: CV-9, CV-7, S-74
/** @purity pure */
export function swatchOf(
  stored: string | null,
  form: ColorForm,
  hue: number,
  isDarkTheme: boolean,
  isMonochrome: boolean,
): { readonly paint: string; readonly ink: string } {
  const themed = themedColors(hue, isDarkTheme, isMonochrome)
  const paint = chosenColorOf(stored, form, isDarkTheme, isMonochrome, themed) ?? themed(THEME_ROW_OF_FORM[form])
  return { paint, ink: inkOn(paint) }
}

export const GROUP_GRID_LINE_WIDTH_PX = 1

// Spec: FR-039, S-246, IMPS-1215, IMPS-1216
/** @purity pure */
export function typefaceAttribute(): string {
  return ` font-family="${escaped(NOT_STORED_TYPEFACES['S-246'])}"`
}

// Spec: NS-4
// Trap: SVG ids are document-wide; an id not unique to the picture collides when an export is drawn into the screen's document.
/** @purity pure */
export function pictureId(seed: string): string {
  let hash = 0x811c9dc5
  for (const ch of seed) {
    hash ^= ch.charCodeAt(0)
    hash = Math.imul(hash, 0x01000193)
  }
  return (hash >>> 0).toString(36)
}

// Spec: NS-4, IMPS-2077
// Why: the id counts every line of the document, not the lines this frame draws, so a scroll keeps it.
/** @purity pure */
function lineCountOf(geometry: DrawnGeometry): number {
  return (geometry.everyDependency ?? geometry.dependencies).length
}

// Spec: IMPS-1739, IMPS-399
// Trap: one group per row of table T-020, pinned half first: the seam reads the order off this string.
/** @purity pure */
function zoLayer(row: string, drawn: readonly string[]): readonly string[] {
  const inner = drawn.join('')
  if (inner === '') return []
  return [`<g data-zo="${row}">${inner}</g>`]
}

// Spec: FR-051, EP-5, IMPS-1772, IMPS-1774, IMPS-1746
// Why: drawn only on the ground the task group bands paint (no scrollbar band, no canvasPaddingPx under task groups).
// Trap: one clip per layer; one group around them all, halo mask inside, paints 3-4x slower (DFC-1132).
/** @purity pure */
export function groundClipped(
  input: Pick<GridInput, 'area' | 'settings'>,
  layers: readonly string[],
  idPrefix = 'grs-ground-clip-',
): readonly string[] {
  const inner = layers.join('')
  if (inner === '') return []
  const { area } = input
  const box =
    `x="${rounded(area.x)}" y="${rounded(area.y)}"` +
    ` width="${rounded(bandWidthOf(input))}" height="${rounded(area.height)}"`
  const id = `${idPrefix}${pictureId(box)}`
  return [
    `<clipPath id="${id}"><rect ${box}/></clipPath>`,
    ...layers.map((layer) => `<g clip-path="url(#${id})">${layer}</g>`),
  ]
}

/** @purity pure */
function pictureSizeOf(regions: ScreenRegions): { readonly width: number; readonly height: number } {
  return {
    width: Math.max(1, regions.scheduleCanvas.x + regions.scheduleCanvas.width),
    height: Math.max(1, regions.scheduleCanvas.y + regions.scheduleCanvas.height),
  }
}

type ThemeHueName = NonNullable<DocumentSettings['themeHue']>

/** @purity pure */
function storedPaintsOf(schedule: ScheduleData): Pick<GridInput, 'colorOfGroup'> & {
  readonly visualOf: ReadonlyMap<number, NonNullable<ScheduleData['tasks']>[number]['grs']['style']>
  readonly strokeOfBox: ReadonlyMap<string, Color | undefined>
} {
  return {
    visualOf: new Map((schedule.tasks ?? []).map((one) => [one.uid, one.grs.style])),
    strokeOfBox: new Map((schedule.highlightBoxes ?? []).map((one) => [one.id, one.style.stroke?.color])),
    colorOfGroup: new Map((schedule.taskGroups ?? []).map((one) => [one.id, one.style?.color])),
  }
}

// Spec: S-73, T-305, JF-3
// Why: the roster sits with its owner here; the property panel reads it through this name.
export const THEME_HUE_ROSTER: typeof themeHueRoster = themeHueRoster

// Spec: S-73, T-305
/** @purity pure */
export function themeHueDegreesOf(settings: Pick<DocumentSettings, 'themeHue'>): number {
  const name = settings.themeHue ?? (SETTINGS_DEFAULTS['themeHue'] as ThemeHueName)
  return themeHueRoster.find((one) => one.name === name)?.hue ?? themeHueRoster[0]?.hue ?? 0
}

// Trap: read through ?.: views built from a partial schedule carry no time zone.
/** @purity pure */
export function dataRegionOf(schedule: ScheduleData): string {
  const offset = schedule.scheduleDataTimeZone?.utcOffset
  return offset === undefined ? PRINTED_TIME_ZONE : standardTimeZoneKeyOf(offset)
}

// Spec: DA-7, IMPS-2053
/** @purity pure */
export function drawnBoundsOf(area: ScreenRect, picture: SchedulePicture, reach: PictureReach = { x: 0, y: 0 }) {
  const sideMargin = area.width * OFF_SCREEN_SIDE_MARGIN
  return {
    isOffScreenSkipped: picture === 'screen',
    drawnFrom: area.y - area.height - reach.y,
    drawnTo: area.y + area.height + area.height + reach.y,
    drawnLeftOf: area.x - sideMargin - reach.x,
    drawnRightOf: area.x + area.width + sideMargin + reach.x,
  }
}

export type SvgInputs = Parameters<typeof svgFromSchedule>

// Spec: IMPS-1739, IMPS-399, T-020
// Why: the parts beneath by source; both pictures (strings and pieces) lay them in the one order below.
export type PictureSource =
  | 'grid' | 'fills' | 'planPinned' | 'plan' | 'guidePinned' | 'guide' | 'actualPinned' | 'actual'
  | 'baselinePinned' | 'baseline' | 'linkPinned' | 'link' | 'parentTask' | 'deadlinePinned' | 'deadline'
  | 'overlayLines' | 'ringPinned' | 'ring' | 'markerPinned' | 'resumePinned' | 'marker' | 'resume'
  | 'markPinned' | 'labelPinned' | 'mark' | 'label' | 'progressLine' | 'annotations'
  | 'selectedLinkPinned' | 'selectedLink' | 'endOutline' | 'taskSelection' | 'overlaySelection' | 'handle'
  | 'tentative' | 'watermark'

interface LayerOrder {
  readonly row: string
  readonly first: readonly PictureSource[]
  readonly scrolling: readonly PictureSource[] // Why: cut below the pinned band (FR-098)
  readonly after: readonly PictureSource[]
}

// Spec: T-020, IMPS-1739, IMPS-399
const BENEATH_LAYERS: readonly LayerOrder[] = [
  { row: 'ZO-7', first: ['grid'], scrolling: [], after: [] },
  { row: 'ZO-14', first: ['fills'], scrolling: [], after: [] },
  { row: 'ZO-1', first: ['planPinned'], scrolling: ['plan'], after: [] },
  { row: 'ZO-1a', first: ['guidePinned'], scrolling: ['guide'], after: [] },
  { row: 'ZO-2', first: ['actualPinned'], scrolling: ['actual'], after: [] },
  { row: 'ZO-15', first: ['baselinePinned'], scrolling: ['baseline'], after: [] },
  { row: 'ZO-4', first: ['linkPinned'], scrolling: ['link'], after: ['parentTask'] },
  { row: 'ZO-13', first: ['deadlinePinned'], scrolling: ['deadline'], after: [] },
  { row: 'ZO-8', first: ['overlayLines', 'ringPinned'], scrolling: ['ring'], after: [] },
  { row: 'ZO-3', first: ['markerPinned', 'resumePinned'], scrolling: ['marker', 'resume'], after: [] },
  { row: 'ZO-5', first: ['markPinned', 'labelPinned'], scrolling: ['mark', 'label'], after: [] },
  { row: 'ZO-16', first: ['progressLine'], scrolling: [], after: [] },
  { row: 'ZO-9', first: ['annotations'], scrolling: [], after: [] },
  {
    row: 'ZO-10', first: ['selectedLinkPinned'], scrolling: ['selectedLink'],
    after: ['endOutline', 'taskSelection', 'overlaySelection', 'handle'],
  },
  { row: 'ZO-11', first: ['tentative'], scrolling: [], after: [] },
  { row: 'ZO-12', first: ['watermark'], scrolling: [], after: [] },
]

export interface BeneathLayer<T> {
  readonly row: string
  readonly first: readonly T[]
  readonly scrolling: readonly T[]
  readonly after: readonly T[]
}

// Spec: T-020, IMPS-1739, IMPS-2054
/** @purity pure */
export function beneathLayersOf<T>(sources: Readonly<Partial<Record<PictureSource, readonly T[]>>>): readonly BeneathLayer<T>[] {
  const of = /** @purity pure */ (names: readonly PictureSource[]): readonly T[] => names.flatMap((name) => sources[name] ?? [])
  return BENEATH_LAYERS.map(/** @purity pure */ (one) => ({ row: one.row, first: of(one.first), scrolling: of(one.scrolling), after: of(one.after) }))
}

/** @purity pure */
export function pictureDrawingOf(inputs: SvgInputs, reach?: PictureReach) {
  const [schedule, storedSettings, layout, geometry, regions, selection, picture, viewer, follow, , pointer, hovered] = inputs
  const settings = drawnSettingsOf(storedSettings)
  const isMonochrome = settings.isThemeMonochrome === true
  const dark = viewer.themePreference === 'dark'
  const themed = themedColors(themeHueDegreesOf(settings), dark, isMonochrome)
  const chosen: ChosenColor = (stored, form) => chosenColorOf(colorTextOf(stored, dark), form, dark, isMonochrome, themed)
  // Trap: gate every operation mark on isOperationStateDrawn, or it leaks into an export (EP-12, DC-8).
  const isOperationStateDrawn = picture === 'screen'
  const marks: readonly ItemRef[] = isOperationStateDrawn ? selection.items : []
  const reading = beneathPointerReadingOf(
    regions, viewer, isOperationStateDrawn ? pointer ?? null : null, isOperationStateDrawn ? hovered ?? null : null,
  )
  const area = regions.taskGroupLanes
  const scrollTop = layout.scrollAreaY ?? area.y
  const { width, height } = pictureSizeOf(regions)
  const drawing = {
    schedule, layout, geometry, regions, area, areaBottom: area.y + area.height, scrollTop, settings,
    guideCursorMode: viewer.guideCursorMode, picture, isOperationStateDrawn, isMonochrome, themed, chosen,
    ...storedPaintsOf(schedule),
    placedOf: placedOfLayout(layout),
    selected: new Set(marks.filter((one) => one.kind === 'task').map((one) => one.uid)),
    selectedBoxes: new Set(marks.filter((one) => one.kind === 'highlightBox').map((one) => one.id)),
    selectedComments: new Set(marks.filter((one) => one.kind === 'commentBox').map((one) => one.id)),
    isStatusLineSelected: marks.some((one) => one.kind === 'statusLine'),
    selectedLinks: isOperationStateDrawn ? selectedLinksOf(schedule, selection) : new Set<string>(),
    landingLink: isOperationStateDrawn ? landingLinkOf(viewer) : null,
    following: isOperationStateDrawn ? follow ?? null : null,
    ...reading,
    ...drawnBoundsOf(area, picture, reach),
    ...(reach === undefined ? {} : { reach: { x: reach.x + area.width * OFF_SCREEN_SIDE_MARGIN, y: reach.y + area.height } }),
  }
  const scrollClipBox = `x="${rounded(area.x)}" y="${rounded(scrollTop)}" width="${rounded(area.width)}" height="${rounded(drawing.areaBottom - scrollTop)}"`
  const scrollClipId = `grs-scroll-clip-${pictureId(
    `${rounded(area.x)}x${rounded(scrollTop)}|${rounded(area.width)}x${rounded(drawing.areaBottom - scrollTop)}`,
  )}`
  return {
    drawing, dark, width, height, scrollClipId,
    hasPinnedTaskGroups: geometry.pinnedBand !== undefined,
    scrollClip: geometry.pinnedBand === undefined ? [] : [`<clipPath id="${scrollClipId}"><rect ${scrollClipBox}/></clipPath>`],
    arrowId: `grs-dependency-arrow-${pictureId(
      `${rounded(width)}x${rounded(height)}|${geometry.tasks.length}` +
        `|${lineCountOf(geometry)}|${drawing.selected.size}|${schedule.project?.title ?? ''}`,
    )}`,
    haloMaskIdOf: /** @purity pure */ (cuts: number): string => `grs-dependency-halo-mask-${pictureId(`${rounded(width)}x${rounded(height)}|${cuts}`)}`,
  }
}

export type PictureDrawing = ReturnType<typeof pictureDrawingOf>

// Spec: FR-015, BL-3
/** @purity pure */
export function baselinePartsOf(input: Parameters<typeof baselineOutlineParts>[0]): ReturnType<typeof baselineOutlineParts> {
  return baselineOutlineParts(input, NOT_STORED_BASELINE_OUTLINE_SIZES['S-444'])
}

// Spec: FR-017, IMPS-1745
/** @purity pure */
export function rulerPlanFor(inputs: SvgInputs, drawn: PictureDrawing): ReturnType<typeof rulerPlanOf> {
  const { drawing } = drawn
  const { schedule, layout, settings, themed, regions } = drawing
  return rulerPlanOf(
    layout, settings, regions.timeRuler, schedule.project?.weekStartDay ?? DEFAULT_CALENDAR_VALUES['S-108'],
    themed('S-146'), themed('S-147'), themed('S-149'), inputs[9] ?? [], dataRegionOf(schedule), drawing.reach?.x ?? 0,
  )
}

/** @purity pure */
export function pictureHeadOf(inputs: SvgInputs, drawn: PictureDrawing): string {
  const { width, height, drawing } = drawn
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${rounded(width)}"` +
    ` height="${rounded(height)}" viewBox="0 0 ${rounded(width)} ${rounded(height)}"` +
    (drawing.isOperationStateDrawn ? ` style="${NO_TEXT_SELECTION_STYLE}"` : '') +
    ` role="img" aria-label="${escaped(inputs[0].project?.title ?? '')}">`
  )
}

// Spec: FR-080, T-020, T-076, FR-105, BL-3, IMPS-1450, IMPS-1412, IMPS-1622, IMPS-1623, IMPS-1739, IMPS-1740, IMPS-1741, IMPS-1743, IMPS-1744, ZO-1, ZO-11, ZO-12, ZO-1a, ZO-4, ZO-7, EP-6, GD-7, IMPS-1446, IMPS-2101
// Trap: snapshot-source.ts reads Parameters<typeof svgFromSchedule>[3] and [4] by position; insert no parameter ahead of regions.
/** @purity pure */
export function svgFromSchedule(
  schedule: ScheduleData,
  storedSettings: DocumentSettings,
  layout: LayoutInView,
  geometry: DrawnGeometry,
  regions: ScreenRegions,
  selection: Selection,
  // Trap: no default: a forgotten export would draw FR-043's dummies into a reader's file (EP-14).
  picture: SchedulePicture,
  viewer: ViewerValues,
  follow: DualCursorFollow | null = null,
  weekdayWords: readonly string[] = [],
  pointer: Point | null = null,
  hovered: Hit | null = null,
  watermark: Watermark | null = null,
  tentativeLink: DrawnGeometry['dependencies'][number] | null = null,
): string {
  const inputs: SvgInputs = [schedule, storedSettings, layout, geometry, regions, selection, picture, viewer, follow, weekdayWords,
    pointer, hovered, watermark, tentativeLink]
  const drawn = pictureDrawingOf(inputs)
  const { drawing } = drawn
  const grid = gridParts(drawing)
  // Why: the screen's and the exported picture's own Task Group Lanes edge alike (IMPS-2034, IMPS-2041).
  const pulled = pulledFiguresOf({ ...drawing, pullEdge: drawing.area.x })
  const figures = taskFigureParts({ ...drawing, geometry: pulled.geometry })
  const baselines = baselinePartsOf(drawing)
  const links = dependencyLinkParts({
    ...drawing, haloCuts: figures.haloCuts, arrowId: drawn.arrowId, dependencyHaloMaskId: drawn.haloMaskIdOf(figures.haloCuts.length),
    width: drawn.width, height: drawn.height,
  })
  const overlays = overlayParts({ ...drawing, geometry: pulled.geometry })
  const ring = jumpLandingRingParts(viewer, drawing)
  const { tentative, watermark: watermarkLayer } = tentativeAndWatermarkOf(inputs, drawn)
  const layers = beneathLayersOf<string>({
    grid: grid.bandParts, fills: overlays.fillParts,
    planPinned: figures.planPartsPinned, plan: figures.planParts, guidePinned: figures.guidePartsPinned, guide: figures.guideParts,
    actualPinned: figures.actualPartsPinned, actual: figures.actualParts,
    baselinePinned: baselines.baselinePartsPinned, baseline: baselines.baselineParts,
    linkPinned: links.pinnedLinkParts, link: links.linkParts,
    parentTask: parentTaskParts(geometry, drawing.settings, drawing.themed, drawing.isOperationStateDrawn),
    deadlinePinned: figures.deadlinePartsPinned, deadline: figures.deadlineParts,
    overlayLines: overlays.linkParts, ringPinned: ring.pinned, ring: ring.scrolling,
    markerPinned: figures.markerPartsPinned, resumePinned: pulled.resumePartsPinned, marker: figures.markerParts, resume: pulled.resumeParts,
    markPinned: pulled.markPartsPinned, labelPinned: figures.labelPartsPinned, mark: pulled.markParts, label: figures.labelParts,
    progressLine: overlays.progressLineParts, annotations: overlays.annotationParts,
    selectedLinkPinned: links.pinnedSelectedLinkParts, selectedLink: links.selectedLinkParts, endOutline: figures.endOutlineParts,
    taskSelection: figures.selectionParts, overlaySelection: overlays.selectionParts, handle: figures.handleParts,
    tentative: tentative.layerParts, watermark: watermarkLayer.layerParts,
  })
  /** @purity pure */
  const scrolling = (drawnParts: readonly string[]): string => {
    const inner = drawnParts.join('')
    if (inner === '' || !drawn.hasPinnedTaskGroups) return inner
    return `<g clip-path="url(#${drawn.scrollClipId})">${inner}</g>`
  }
  const parts = [
    ...drawn.scrollClip, ...links.defsParts, ...watermarkLayer.defsParts, ...tentative.defsParts,
    ...groundClipped(drawing, layers.flatMap((one) => zoLayer(one.row, [...one.first, scrolling(one.scrolling), ...one.after]))),
    // Why: the ruler draws in its own band, so table T-020 holds no row for it (the table's closing note).
    ...rulerMarksShownAt(rulerPlanFor(inputs, drawn), 0).map((mark) => mark.svg),
  ]
  return pictureHeadOf(inputs, drawn) + parts.join('') + '</svg>'
}

// Spec: IF-1, ZO-6, SL-3, FR-105, IMPS-1741, IMPS-1747
// Why: the size, viewBox and clip box of the picture beneath, under its own clip id (one document); never exported (FR-080).
/** @purity pure */
export function marqueeOverlaySvg(
  _schedule: ScheduleData,
  storedSettings: DocumentSettings,
  regions: ScreenRegions,
  viewer: ViewerValues,
  marquee: ScreenRect | null,
): string {
  if (marquee === null) return ''
  const settings = drawnSettingsOf(storedSettings)
  const dark = viewer.themePreference === 'dark'
  const themed = themedColors(themeHueDegreesOf(settings), dark, settings.isThemeMonochrome === true)
  const { width, height } = pictureSizeOf(regions)
  const frame = zoLayer('ZO-6', [selectionFrameSvg(marquee, themed('S-151'), 'marquee')])
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${rounded(width)}"` +
    ` height="${rounded(height)}" viewBox="0 0 ${rounded(width)} ${rounded(height)}"` +
    ` style="${NO_TEXT_SELECTION_STYLE}" aria-hidden="true">` +
    groundClipped({ area: regions.taskGroupLanes, settings }, frame, 'grs-marquee-clip-').join('') +
    '</svg>'
  )
}

// <generated -- do not edit by hand>
// Single source of truth:
//   docs/spec/_source/settings.json (tables T-206, T-207, T-236 and T-294)
//   docs/spec/_source/grs-document.schema.json (Color.name, the stored palette names)
// Rebuild: npm run gen   ||   npm run gen:check fails on drift.
// Spec: T-206
export const NOT_STORED_SELECTION_SIZES: {
  readonly 'S-174': number
  readonly 'S-175': readonly [number, number]
  readonly 'S-178': number
  readonly 'S-372': number
  readonly 'S-376': number
} = {
  'S-174': 1,
  'S-175': [2, 1],
  'S-178': 2,
  'S-372': 6,
  'S-376': 8,
}

// Spec: T-206
export const NOT_STORED_DEPENDENCY_SIZES: {
  readonly 'S-224': number
  readonly 'S-360': number
  readonly 'S-361': number
  readonly 'S-362': number
} = {
  'S-224': 3,
  'S-360': 6,
  'S-361': 12,
  'S-362': 2,
}

// Spec: T-206
const NOT_STORED_DEPENDENCY_EMPHASIS_SIZES: {
  readonly 'S-447': number
} = {
  'S-447': 2,
}

// Spec: T-206
export const NOT_STORED_DUAL_CURSOR_SIZES: {
  readonly 'S-194': number
  readonly 'S-333': number
  readonly 'S-438': number
} = {
  'S-194': 1,
  'S-333': 2,
  'S-438': 4,
}

// Spec: T-206
export const NOT_STORED_JUMP_LANDING_RING_SIZES: {
  readonly 'S-555': number
  readonly 'S-556': number
  readonly 'S-588': number
} = {
  'S-555': 0,
  'S-556': 3,
  'S-588': 2,
}

// Spec: T-206
export const NOT_STORED_DELAY_MARK_SIZES: {
  readonly 'S-328': number
  readonly 'S-329': number
  readonly 'S-330': number
  readonly 'S-331': number
  readonly 'S-341': number
  readonly 'S-391': number
  readonly 'S-392': number
  readonly 'S-393': number
  readonly 'S-394': number
  readonly 'S-395': string
  readonly 'S-396': number
  readonly 'S-399': number
  readonly 'S-601': number
} = {
  'S-328': 1.7,
  'S-329': 0.15,
  'S-330': 0.8,
  'S-331': 0.14,
  'S-341': 0.5,
  'S-391': 0.30,
  'S-392': 0.36,
  'S-393': 0.18,
  'S-394': 0.62,
  'S-395': 'M0.5 0.05 C0.62 0.28 0.86 0.42 0.86 0.66 C0.86 0.86 0.7 1 0.5 1 C0.3 1 0.14 0.86 0.14 0.66 C0.14 0.5 0.26 0.38 0.34 0.3 C0.36 0.44 0.42 0.52 0.5 0.54 C0.46 0.36 0.46 0.2 0.5 0.05 Z',
  'S-396': 0.70,
  'S-399': 700,
  'S-601': 0.5,
}

// Spec: T-206
const NOT_STORED_BASELINE_OUTLINE_SIZES: {
  readonly 'S-444': readonly [number, number]
} = {
  'S-444': [4, 2],
}

// Spec: T-206
export const NOT_STORED_RULER_WEEKDAY_SIZES: {
  readonly 'S-219': number
} = {
  'S-219': 0.6,
}

// Spec: T-206
const NOT_STORED_CUSTOM_ACTUAL_LIGHTNESS: {
  readonly 'S-415': number
  readonly 'S-416': number
} = {
  'S-415': 15,
  'S-416': 85,
}

// Spec: T-206
const NOT_STORED_THEME_SOLVE: {
  readonly 'S-520': number
  readonly 'S-521': number
  readonly 'S-522': number
  readonly 'S-523': number
  readonly 'S-524': number
  readonly 'S-525': number
  readonly 'S-526': number
} = {
  'S-520': 2,
  'S-521': 44,
  'S-522': 0.4,
  'S-523': 1,
  'S-524': 0.6,
  'S-525': 1,
  'S-526': 9,
}

// Spec: T-206
const NOT_STORED_TYPEFACES: {
  readonly 'S-246': string
} = {
  'S-246': '"Yu Gothic UI", "Yu Gothic", YuGothic, "BIZ UDPGothic", "Hiragino Sans", "Noto Sans JP", "Noto Sans CJK JP", "IPAexGothic", "IPAGothic", sans-serif',
}

// Spec: T-206
export const NOT_STORED_NAME_LABEL_WEIGHT: {
  readonly 'S-245': number
} = {
  'S-245': 600,
}

// Spec: T-236, S-73
const SCHEDULE_COLORS: {
  readonly [specTableRowId: string]: {
    readonly light: string
    readonly dark: string
    readonly isFollowingHue: boolean
  }
} = {
  'S-146': { light: '#ffffff', dark: 'hsl(H 12% 9%)', isFollowingHue: true },
  'S-147': { light: '#16181d', dark: '#e8eaee', isFollowingHue: false },
  'S-148': { light: '#5b6068', dark: '#9aa1ab', isFollowingHue: false },
  'S-149': { light: 'hsl(H 14% 87%)', dark: 'hsl(H 12% 23%)', isFollowingHue: true },
  'S-150': { light: 'hsl(H 20% 97%)', dark: 'hsl(H 14% 13%)', isFollowingHue: true },
  'S-151': { light: 'hsl(H 59% 32%)', dark: 'hsl(H 62% 68%)', isFollowingHue: true },
  'S-155': { light: 'hsl(H 46% 80%)', dark: 'hsl(H 32% 26%)', isFollowingHue: true },
  'S-156': { light: 'hsl(H 44% 46%)', dark: 'hsl(H 46% 66%)', isFollowingHue: true },
  'S-157': { light: 'hsl(H 62% 34%)', dark: 'hsl(H 62% 64%)', isFollowingHue: true },
  'S-158': { light: 'hsl(H 66% 22%)', dark: 'hsl(H 70% 80%)', isFollowingHue: true },
  'S-159': { light: '#6f472a', dark: '#b38461', isFollowingHue: false },
  'S-160': { light: '#d66400', dark: '#ff9933', isFollowingHue: false },
  'S-312': { light: '#b45309', dark: '#df670c', isFollowingHue: false },
  'S-161': { light: '#16181d', dark: '#e8eaee', isFollowingHue: false },
  'S-162': { light: '#ffffff', dark: 'hsl(H 12% 9%)', isFollowingHue: true },
  'S-163': { light: '#008a7c', dark: '#47d1bf', isFollowingHue: false },
  'S-164': { light: 'hsl(H 42% 96%)', dark: 'hsl(H 18% 20%)', isFollowingHue: true },
  'S-165': { light: 'hsl(H 34% 88%)', dark: 'hsl(H 16% 28%)', isFollowingHue: true },
  'S-166': { light: 'hsl(H 40% 97%)', dark: 'hsl(H 20% 17%)', isFollowingHue: true },
  'S-167': { light: 'hsl(H 20% 99%)', dark: 'hsl(H 14% 11%)', isFollowingHue: true },
  'S-168': { light: '#000000', dark: '#ffffff', isFollowingHue: false },
  'S-169': { light: '#ffffff', dark: 'hsl(H 12% 9%)', isFollowingHue: true },
  'S-195': { light: '#f500f5', dark: '#ff40ff', isFollowingHue: false },
  'S-223': { light: '#5b6068', dark: '#9aa1ab', isFollowingHue: false },
  'S-326': { light: '#ffd400', dark: '#e6c229', isFollowingHue: false },
  'S-327': { light: '#16181d', dark: '#16181d', isFollowingHue: false },
  'S-385': { light: '#feda76', dark: '#e6d947', isFollowingHue: false },
  'S-386': { light: '#16181d', dark: '#16181d', isFollowingHue: false },
  'S-387': { light: '#ff8f8f', dark: '#f34949', isFollowingHue: false },
  'S-388': { light: '#16181d', dark: '#16181d', isFollowingHue: false },
  'S-389': { light: '#9673d3', dark: '#b697ed', isFollowingHue: false },
  'S-390': { light: '#16181d', dark: '#16181d', isFollowingHue: false },
  'S-398': { light: '#d32f2f', dark: '#ff5c5c', isFollowingHue: false },
  'S-364': { light: '#1f7a3d', dark: '#6fc98d', isFollowingHue: false },
  'S-443': { light: '#5b6068', dark: '#9aa1ab', isFollowingHue: false },
  'S-450': { light: 'rgba(0,0,0,0.06)', dark: 'rgba(0,0,0,0.25)', isFollowingHue: false },
  'S-503': { light: '#214b82', dark: '#7ba7e0', isFollowingHue: false },
  'S-527': { light: '#ffffff', dark: 'hsl(H 12% 9%)', isFollowingHue: true },
  'S-528': { light: 'hsl(H 44% 46%)', dark: 'hsl(H 46% 66%)', isFollowingHue: true },
  'S-573': { light: '#07695a', dark: '#4fd1b5', isFollowingHue: false },
  'S-587': { light: '#b31959', dark: '#f283b1', isFollowingHue: false },
}

// Spec: T-236, T-366
const SCHEDULE_COLORS_SOURCES: {
  readonly [specTableRowId: string]: { readonly light: string; readonly dark: string }
} = {
  'S-162': { light: 'S-146', dark: 'S-146' },
  'S-169': { light: 'S-146', dark: 'S-146' },
  'S-223': { light: 'S-148', dark: 'S-148' },
  'S-386': { light: 'S-327', dark: 'S-327' },
  'S-388': { light: 'S-327', dark: 'S-327' },
  'S-390': { light: 'S-327', dark: 'S-327' },
  'S-443': { light: 'S-148', dark: 'S-148' },
  'S-527': { light: 'S-146', dark: 'S-146' },
  'S-528': { light: 'S-156', dark: 'S-156' },
}

// Spec: T-294, T-017b
type PaletteCell = string | null | false | { readonly sameAs: string }
interface PaletteForms {
  readonly fill: PaletteCell
  readonly outline: PaletteCell
  readonly actual: PaletteCell
  readonly band: PaletteCell
}
const COLOR_NAME_VALUES: {
  readonly [spelling: string]: {
    readonly specTableRowId: string
    readonly light: PaletteForms
    readonly dark: PaletteForms
  }
} = {
  white: {
    specTableRowId: 'S-314',
    light: { fill: '#ffffff', outline: '#ffffff', actual: { sameAs: 'S-157' }, band: { sameAs: 'S-146' } },
    dark: { fill: '#14161a', outline: '#14161a', actual: { sameAs: 'S-157' }, band: { sameAs: 'S-146' } },
  },
  black: {
    specTableRowId: 'S-315',
    light: { fill: '#000000', outline: '#000000', actual: { sameAs: 'S-157' }, band: false },
    dark: { fill: '#ffffff', outline: '#ffffff', actual: { sameAs: 'S-157' }, band: false },
  },
  dimGray: {
    specTableRowId: 'S-316',
    light: { fill: '#575757', outline: '#383838', actual: { sameAs: 'S-157' }, band: '#e0e0e0' },
    dark: { fill: '#a3a3a3', outline: '#cccccc', actual: { sameAs: 'S-157' }, band: '#474747' },
  },
  lightGray: {
    specTableRowId: 'S-317',
    light: { fill: '#cccccc', outline: '#757575', actual: '#575757', band: '#f5f5f5' },
    dark: { fill: '#424242', outline: '#a8a8a8', actual: '#a3a3a3', band: '#333333' },
  },
  red: {
    specTableRowId: 'S-318',
    light: { fill: '#e3b9b5', outline: '#a94c42', actual: '#8c2c21', band: '#f9f1f1' },
    dark: { fill: '#58312d', outline: '#d08880', actual: '#dc766a', band: '#3c2c2a' },
  },
  blue: {
    specTableRowId: 'S-319',
    light: { fill: '#b5c9e3', outline: '#426ea9', actual: '#21508c', band: '#f1f4f9' },
    dark: { fill: '#2d3f58', outline: '#80a3d0', actual: '#6a9cdc', band: '#2a323c' },
  },
  yellow: {
    specTableRowId: 'S-320',
    light: { fill: '#dfd6a9', outline: '#8c7d36', actual: '#79691c', band: '#f9f8f1' },
    dark: { fill: '#58502d', outline: '#d0c380', actual: '#dcc96a', band: '#3c392a' },
  },
  green: {
    specTableRowId: 'S-321',
    light: { fill: '#afe1bf', outline: '#3c9a5b', actual: '#1f8340', band: '#f1f9f3' },
    dark: { fill: '#2d583b', outline: '#80d09b', actual: '#6adc90', band: '#2a3c30' },
  },
  orange: {
    specTableRowId: 'S-322',
    light: { fill: '#e3cab5', outline: '#a97242', actual: '#8c5321', band: '#f9f5f1' },
    dark: { fill: '#58412d', outline: '#d0a680', actual: '#dc9f6a', band: '#3c322a' },
  },
  purple: {
    specTableRowId: 'S-323',
    light: { fill: '#d8b5e3', outline: '#8f42a9', actual: '#72218c', band: '#f7f1f9' },
    dark: { fill: '#4d2d58', outline: '#bc80d0', actual: '#c06adc', band: '#382a3c' },
  },
  transparent: {
    specTableRowId: 'S-324',
    light: { fill: null, outline: null, actual: null, band: null },
    dark: { fill: null, outline: null, actual: null, band: null },
  },
}

// Spec: T-207, FR-020
export const WATERMARK_MARKS: {
  readonly 'S-220': string
  readonly 'S-221': string
  readonly 'S-222': string
  readonly 'S-102': string
  readonly 'S-640': string
} = {
  'S-220': '-30',
  'S-221': '0.0135',
  'S-222': '14.44',
  'S-102': '0.05',
  'S-640': '0.06',
}
// </generated>

// Why: solved once per hue, light/dark and monochrome when the module loads, never per frame; colorOf reads it.
const SOLVED_THEMES = solvedThemeTableOf()
