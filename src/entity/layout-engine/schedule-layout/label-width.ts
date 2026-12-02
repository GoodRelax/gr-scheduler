// File: ScheduleLayout: the width of a label, estimated from its character units (FR-093).
// @unit      UF-133  (docs/spec/05-07-design.md, table T-075)
// @component ScheduleLayout, layer layoutEngine (table T-062)
// @purity    pure

import type { DrawnSettings } from '../../document-model/document-settings/document-settings'

// Spec: LC-5, IMPS-1939
// Why: U+0100 is the one boundary every label width estimate uses (ScheduleLayout, ScheduleGeometry, ScreenRenderer).
/** @purity pure */
export function charUnits(ch: string): number {
  return ch.charCodeAt(0) < 0x100 ? 1 : 2
}

// Spec: FR-093, IMPS-1939
/** @purity pure */
export function labelUnits(text: string): number {
  let units = 0
  for (const character of text) units += charUnits(character)
  return units
}

// Spec: LC-5, FR-093, IMPS-1939, IMPS-1940
/** @purity pure */
export function labelWidth(text: string, fontSize: number, settings: DrawnSettings): number {
  return labelUnits(text) * fontSize * settings.labelCoef
}
