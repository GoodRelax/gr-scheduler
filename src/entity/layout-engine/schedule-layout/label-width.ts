// File: ScheduleLayout: the width of a label, estimated from its half-width and full-width characters (FR-093).
// @unit      UF-133  (docs/spec/05-07-design.md, table T-075)
// @component ScheduleLayout, layer layoutEngine (table T-062)
// @purity    pure

import type { DrawnSettings } from '../../document-model/document-settings/document-settings'
import { NOT_STORED_LABEL_SIZES } from './schedule-layout'

// Spec: LC-5, IMPS-1939, IMPS-2103
// Why: U+0100 is the one boundary every label width estimate uses (ScheduleLayout, ScheduleGeometry, ScreenRenderer).
/** @purity pure */
export function charUnits(ch: string): number {
  return ch.charCodeAt(0) < 0x100 ? 1 : 2
}

// Spec: IMPS-2103, IMPS-1939
// Why: the units count the caps of truncation (S-35) and wrapping (S-182); only widths take the two coefficients.
/** @purity pure */
export function labelUnits(text: string): number {
  let units = 0
  for (const character of text) units += charUnits(character)
  return units
}

// Spec: LC-5, FR-093, IMPS-1939, IMPS-1940, IMPS-2103, IMPS-2098, IMPS-51, IMPS-1967, S-650
// Why: reads halfWidthCharWidthOfFont alone, so the properties panel can hand its own (IMPS-51) at a font size of 1.
// Why: the full-width coefficient defaults to S-650; only the Task Group Panel hands its own (IMPS-1967, S-653).
// Trap: never take the full-width width as twice halfWidthCharWidthOfFont: S-650 stands apart (FR-093).
/** @purity pure */
export function labelWidth(
  text: string,
  fontSize: number,
  settings: Pick<DrawnSettings, 'halfWidthCharWidthOfFont'>,
  fullWidthCoef: number = NOT_STORED_LABEL_SIZES['S-650'],
): number {
  let halfWidth = 0
  let fullWidth = 0
  for (const character of text) {
    if (charUnits(character) === 1) halfWidth += 1
    else fullWidth += 1
  }
  return halfWidth * fontSize * settings.halfWidthCharWidthOfFont + fullWidth * fontSize * fullWidthCoef
}
