// File: Schedule: the stored shape of a chosen color: the theme, a palette name or a light/dark custom pair.
// @unit      UF-130  (docs/spec/05-07-design.md, table T-075)
// @component Schedule, layer documentModel (table T-062)
// @purity    pure

import { COLUMN_SHAPES, type Color, type ColorSide, type TaskGroupColor } from './schedule-entities'

export type CustomColor = Extract<Color, { readonly type: 'custom' }>

// Spec: AT-233, AT-234
export type PaletteColor = Extract<Color, { readonly type: 'palette' }>

// Spec: AT-233
// Why: the color nobody chose: the place draws its own theme color.
export const THEME_COLOR: Color = { type: 'theme' }

const SIDE_HEX = /^#[0-9a-fA-F]{6}$/

const PALETTE_NAMES: readonly unknown[] = COLUMN_SHAPES.Color['name']?.choices ?? []

// Spec: CV-3, AT-235, AT-236, IMPS-122
/** @purity pure */
export function customColorForThemeOf(color: CustomColor, isDarkTheme: boolean): string {
  const drawn = isDarkTheme ? color.dark : color.light
  return drawn?.hexColor.toLowerCase() ?? ''
}

const HEX_RADIX = 16

const CHANNEL_MAX = 255

const HUE_TURN_DEGREES = 360

const HUE_SECTOR_DEGREES = 60

const HUE_SECTORS = 6

const HEX_CHANNEL_DIGITS = 2

interface Hsl {
  readonly hue: number
  readonly saturation: number
  readonly lightness: number
}

/** @purity pure */
function hueSectorOf(red: number, green: number, blue: number, high: number, chroma: number): number {
  if (chroma === 0) return 0
  if (high === red) return ((green - blue) / chroma) % HUE_SECTORS
  if (high === green) return (blue - red) / chroma + 2
  return (red - green) / chroma + 4
}

/** @purity pure */
export function hslOf(hex: string): Hsl {
  const [red = 0, green = 0, blue = 0] = [1, 3, 5].map((at) => parseInt(hex.slice(at, at + HEX_CHANNEL_DIGITS), HEX_RADIX) / CHANNEL_MAX)
  const high = Math.max(red, green, blue)
  const low = Math.min(red, green, blue)
  const lightness = (high + low) / 2
  const chroma = high - low
  const saturation = chroma === 0 ? 0 : chroma / (1 - Math.abs(2 * lightness - 1))
  const hue = (hueSectorOf(red, green, blue, high, chroma) * HUE_SECTOR_DEGREES + HUE_TURN_DEGREES) % HUE_TURN_DEGREES
  return { hue, saturation, lightness }
}

/** @purity pure */
function hexOf(hsl: Hsl): string {
  const reach = hsl.saturation * Math.min(hsl.lightness, 1 - hsl.lightness)
  /** @purity pure */
  const channel = (offset: number): string => {
    const k = (offset + hsl.hue / (HUE_SECTOR_DEGREES / 2)) % 12
    const value = hsl.lightness - reach * Math.max(-1, Math.min(k - 3, 9 - k, 1))
    return Math.round(value * CHANNEL_MAX).toString(HEX_RADIX).padStart(HEX_CHANNEL_DIGITS, '0')
  }
  return `#${channel(0)}${channel(8)}${channel(4)}`
}

// Spec: CV-3, JDG-3183
/** @purity pure */
export function oppositeSideHexOf(hex: string): string {
  const hsl = hslOf(hex)
  return hexOf({ ...hsl, lightness: 1 - hsl.lightness })
}

/** @purity pure */
function calculatedSideFrom(side: ColorSide): ColorSide {
  return { hexColor: oppositeSideHexOf(side.hexColor), isCalculatedFromOppositeColorScheme: true }
}

/** @purity pure */
export function completedCustomColor(color: CustomColor): CustomColor {
  if (color.light !== undefined && color.dark !== undefined) return color
  if (color.light !== undefined) return { type: 'custom', light: color.light, dark: calculatedSideFrom(color.light) }
  if (color.dark !== undefined) return { type: 'custom', light: calculatedSideFrom(color.dark), dark: color.dark }
  return color
}

/** @purity pure */
function isColorSide(value: unknown): value is ColorSide {
  if (value === null || typeof value !== 'object') return false
  const side = value as Record<string, unknown>
  const keys = Object.keys(side)
  if (!keys.every((key) => key === 'hexColor' || key === 'isCalculatedFromOppositeColorScheme')) return false
  if (typeof side['hexColor'] !== 'string' || !SIDE_HEX.test(side['hexColor'])) return false
  return !('isCalculatedFromOppositeColorScheme' in side) || side['isCalculatedFromOppositeColorScheme'] === true
}

// Spec: CV-1, CV-2, AT-233, IMPS-125
/** @purity pure */
export function isStoredColor(value: unknown): value is Color {
  if (value === null || typeof value !== 'object') return false
  const color = value as Record<string, unknown>
  const keys = Object.keys(color)
  if (color['type'] === 'theme') return keys.length === 1
  if (color['type'] === 'palette') return keys.length === 2 && PALETTE_NAMES.includes(color['name'])
  if (color['type'] !== 'custom') return false
  if (!keys.every((key) => key === 'type' || key === 'light' || key === 'dark')) return false
  if (!('light' in color) && !('dark' in color)) return false
  return (!('light' in color) || isColorSide(color['light'])) && (!('dark' in color) || isColorSide(color['dark']))
}

// Why: the schema's TaskGroupColor is Color less black (allOf "not"); the column table carries Color's names only.
const NAMES_NO_TASK_GROUP_TAKES: readonly unknown[] = ['black']

// Spec: ET-35, AT-242, CV-9
/** @purity pure */
export function isTaskGroupColor(value: unknown): value is TaskGroupColor {
  return isStoredColor(value) && !(value.type === 'palette' && NAMES_NO_TASK_GROUP_TAKES.includes(value.name))
}

// Spec: CV-4, CV-3, AT-232, IMPS-121
/** @purity pure */
export function customColorChosen(previous: Color | undefined, chosen: string, isDarkTheme: boolean): CustomColor | null {
  if (!SIDE_HEX.test(chosen)) return null
  const picked: ColorSide = { hexColor: chosen.toLowerCase() }
  const kept = previous?.type === 'custom' ? (isDarkTheme ? previous.light : previous.dark) : undefined
  const other = kept !== undefined && kept.isCalculatedFromOppositeColorScheme !== true ? kept : calculatedSideFrom(picked)
  return isDarkTheme ? { type: 'custom', light: other, dark: picked } : { type: 'custom', light: picked, dark: other }
}

/** @purity pure */
function isCustomColorLackingSide(value: object): value is CustomColor {
  return (value as { readonly type?: unknown }).type === 'custom'
    && isStoredColor(value)
    && value.type === 'custom'
    && (value.light === undefined || value.dark === undefined)
}

/** @purity pure */
function completedNode(value: unknown, settled: unknown): unknown {
  if (value === settled || value === null || typeof value !== 'object') return value
  if (isCustomColorLackingSide(value)) return completedCustomColor(value)
  const settledNode = settled !== null && typeof settled === 'object' ? (settled as Record<string, unknown>) : undefined
  if (Array.isArray(value)) {
    const items: readonly unknown[] = value
    const settledItems: readonly unknown[] | undefined = Array.isArray(settledNode) ? settledNode : undefined
    let copied: unknown[] | null = null
    for (const [at, item] of items.entries()) {
      const done = completedNode(item, settledItems?.[at])
      if (done === item) continue
      copied ??= [...items]
      copied[at] = done
    }
    return copied ?? value
  }
  let copied: Record<string, unknown> | null = null
  for (const [key, item] of Object.entries(value)) {
    const done = completedNode(item, settledNode?.[key])
    if (done === item) continue
    copied ??= { ...(value as Record<string, unknown>) }
    copied[key] = done
  }
  return copied ?? value
}

// Spec: CV-2, CV-3, AT-232, IMPS-143
/** @purity pure */
export function withCompletedCustomColors<T>(value: T, settled?: T): T {
  return completedNode(value, settled) as T
}
