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

// Spec: CV-3, AT-235, AT-236, AT-232, IMPS-122
// Why: the drawn side of a custom color; a side the color lacks reads the other side, as CV-3 says.
// Temporary: the derived dark side of DFC-3394 (hue kept, lightness inverted) is the drawing side's; here a lacking
// side still reads the other side's value. Until: DFC-3394 lands its rule.
/** @purity pure */
export function customSideOf(color: CustomColor, isDarkTheme: boolean): string {
  const drawn = isDarkTheme ? (color.dark ?? color.light) : (color.light ?? color.dark)
  return drawn?.hexColor.toLowerCase() ?? ''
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

// Spec: ET-35, AT-242, CV-9
// Why: the beta schema's TaskGroupColor is Color less black (its allOf "not"); the column table carries Color's
// names only, so the one name a task group refuses is held here.
const NAMES_NO_TASK_GROUP_TAKES: readonly unknown[] = ['black']

// Spec: ET-35, AT-242, CV-9
/** @purity pure */
export function isTaskGroupColor(value: unknown): value is TaskGroupColor {
  return isStoredColor(value) && !(value.type === 'palette' && NAMES_NO_TASK_GROUP_TAKES.includes(value.name))
}

// Spec: CV-4, AT-232, IMPS-121
// Why: null when chosen is not one #rrggbb, i.e. not a pick from the custom entrance. The other side is kept only
// when a person chose it (no isCalculatedFromOppositeColorScheme): a calculated side follows the new pick instead.
/** @purity pure */
export function customColorChosen(previous: Color | undefined, chosen: string, isDarkTheme: boolean): CustomColor | null {
  if (!SIDE_HEX.test(chosen)) return null
  const picked: ColorSide = { hexColor: chosen.toLowerCase() }
  const kept = previous?.type === 'custom' ? (isDarkTheme ? previous.light : previous.dark) : undefined
  const other = kept !== undefined && kept.isCalculatedFromOppositeColorScheme !== true ? kept : undefined
  if (isDarkTheme) return other === undefined ? { type: 'custom', dark: picked } : { type: 'custom', light: other, dark: picked }
  return other === undefined ? { type: 'custom', light: picked } : { type: 'custom', light: picked, dark: other }
}
