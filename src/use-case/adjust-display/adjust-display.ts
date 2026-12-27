// File: AdjustDisplay: turns the answer of a color field of use case UC-016 into the command that writes the color or makes it transparent.
// @unit      UF-304  (docs/spec/05-07-design.md, table T-075)
// @component AdjustDisplay, layer UseCase (table T-062)
// @purity    pure
// @publishes table T-064 row PI-58

import {
  THEME_COLOR,
  customColorChosen,
  isStoredColor,
  type Color,
} from '../../entity/document-model/schedule/schedule'
import type { DocumentCommand } from '../edit-document/edit-document'

// Spec: CV-4, CV-5, ET-34
// Why: the color field commits a palette name, an empty text (back to the theme) or one #rrggbb
// from its custom entrance; only the last is folded into the side of the theme being drawn.
/** @purity pure */
function settledColor(held: string | null, previous: Color | undefined, isDarkTheme: boolean): Color | undefined {
  if (held === null) return THEME_COLOR
  const custom = customColorChosen(previous, held, isDarkTheme)
  if (custom !== null) return custom
  const palette = { type: 'palette', name: held }
  return isStoredColor(palette) ? palette : undefined
}

const TRANSPARENT_NAME = 'transparent'

// Spec: CP-58, CV-5, CV-9, IV-9, FR-023, JDG-3276
// Why: beta stores no transparent color (CR-851): a fill or line leaves its key out, a box fill sets opacity 0;
// a field that offers transparent hands that command here, one that does not (null) reads the text as a color.
// Trap: the text comes settled (trimmed, an empty one as null); the caller settles it as it settles every field.
/** @purity pure */
export function colorCommandsOf(
  settled: string | null,
  previous: Color | undefined,
  isDarkTheme: boolean,
  written: (color: Color) => DocumentCommand,
  madeTransparent: DocumentCommand | null,
): readonly DocumentCommand[] {
  if (madeTransparent !== null && settled === TRANSPARENT_NAME) return [madeTransparent]
  const color = settledColor(settled, previous, isDarkTheme)
  return color === undefined ? [] : [written(color)]
}
