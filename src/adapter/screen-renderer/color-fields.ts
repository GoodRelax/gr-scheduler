// File: ScreenRenderer: the Properties Panel's color fields (CV-9 of table T-017b, FR-041): the palette colors, the colors that follow the theme hue, the custom color entrance and the words of the color names.
// @unit      UF-267   (docs/spec/05-07-design.md, table T-075)
// @component ScreenRenderer, layer Adapter (table T-062)
// @purity    pure

import { COLUMN_SHAPES, isTaskGroupColor } from '../../entity/document-model/schedule/schedule'
import { colorOf, inkOn, swatchOf } from '../svg-renderer/svg-renderer'
import type {
  ColorEntrance,
  DisplayLanguage,
  PropertyControl,
  PropertyField,
  PropertyFieldKey,
} from './screen-renderer'
import displayWords from './display-words.json'
import {
  betaPlaceOf,
  TRANSPARENT,
  type PanelEntity,
  TYPED_LENGTH_COLUMNS,
  ACTUAL_LENGTH_ITEM,
  PROPERTY_FIELD_WORDS,
  dateEntryWidthOf,
} from './properties-panel'

const COLOR_FORM_OF_COLUMN: Readonly<Partial<Record<string, ColorForm>>> = {
  'grs.style.fill.color': 'fill',
  'style.fill.color': 'fill',
  'grs.style.stroke.color': 'outline',
  'style.stroke.color': 'outline',
  'style.font.color': 'outline',
  'style.color': 'band',
}

// Spec: CV-9, AT-58, FR-019
/** @purity pure */
function colorChoicesOf(key: PropertyFieldKey): readonly string[] | null {
  const entity = COLOR_HOLDER_ENTITIES[key.holder]
  if (entity === undefined) return null
  const place = betaPlaceOf(entity, key.column)
  if (place.isColor !== true) return null
  const names = place.isTaskGroupColor === true ? TASK_GROUP_PALETTE_NAMES : PALETTE_NAMES
  return place.offersTransparent === true ? [...names, TRANSPARENT] : names
}

const COLOR_HOLDER_ENTITIES: Readonly<Partial<Record<PropertyFieldKey['holder'], PanelEntity>>> = {
  taskVisual: 'TaskVisual',
  taskGroup: 'TaskGroup',
  commentBox: 'CommentBox',
  highlightBox: 'HighlightBox',
}

const PALETTE_NAMES: readonly string[] = (COLUMN_SHAPES.Color['name']?.choices ?? []).map(String)

// Spec: CV-9, AT-242
// Why: the beta TaskGroupColor is Color less black; the entity's isTaskGroupColor holds that one list (no copy here).
const TASK_GROUP_PALETTE_NAMES: readonly string[] = PALETTE_NAMES.filter((name) =>
  isTaskGroupColor({ type: 'palette', name }),
)

const HEX_PAINT = /^#[0-9a-f]{6}$/

// Trap: table T-294's generated spellings are lower case (dimgray); the beta palette names are camel case (dimGray).
/** @purity pure */
function paletteNameOf(spelling: string): string {
  return PALETTE_NAMES.find((name) => name.toLowerCase() === spelling) ?? spelling
}

// Spec: CV-9, T-294
const PALETTE_ORDER: readonly string[] = displayWords.colorNames.map((entry) => paletteNameOf(entry.spelling))

const COLOR_NAME_WORDS = new Map(displayWords.colorNames.map((entry) => [paletteNameOf(entry.spelling), entry.text]))

const COLOR_FIELD_WORDS = new Map(displayWords.colorField.map((entry) => [entry.part, entry.text]))

interface ColorLook {
  readonly hue: number
  readonly isDarkTheme: boolean
  readonly isMonochrome: boolean
  readonly language: DisplayLanguage
}

type ColorForm = Parameters<typeof swatchOf>[1]

// Why: the T-236 row each field's null draws; its hue column names the null theme or default.
const NULL_ROW_OF_FIELD: Readonly<Record<string, string>> = {
  'taskVisual.grs.style.fill.color': 'S-155',
  'taskVisual.grs.style.stroke.color': 'S-156',
  'taskGroup.style.color': 'S-164',
  'commentBox.style.stroke.color': 'S-312',
  'commentBox.style.fill.color': 'S-146',
  'commentBox.style.font.color': 'S-147',
  'highlightBox.style.stroke.color': 'S-312',
  'highlightBox.style.fill.color': 'S-155',
}

const TRANSPARENT_WORD_OF_COLUMN: Readonly<Partial<Record<string, string>>> = {
  'grs.style.fill.color': 'noFill',
  'style.fill.color': 'noFill',
  'style.color': 'noFill',
  'grs.style.stroke.color': 'noLine',
  'style.stroke.color': 'noLine',
}

// Why: a row follows the theme hue (its hue column is a circle) exactly when its color moves with
// the hue; read through colorOf, the one published reading of table T-236.
const HUES_APART: readonly [number, number] = [0, 180]

/** @purity pure */
function followsThemeHue(specTableRowId: string): boolean {
  const [one, other] = HUES_APART
  return [false, true].some((dark) => colorOf(specTableRowId, one, dark, false) !== colorOf(specTableRowId, other, dark, false))
}

/** @purity pure */
function colorWord(part: string, language: DisplayLanguage): string {
  return COLOR_FIELD_WORDS.get(part)?.[language] ?? ''
}

const VALUE_SLOT = '{value}'

// Spec: CV-9, CV-5, CV-7, IMPS-849
/** @purity pure */
function themeEntranceOf(form: ColorForm, nullRow: string | undefined, look: ColorLook): ColorEntrance {
  const isThemeNull = nullRow === undefined || followsThemeHue(nullRow)
  const paint =
    nullRow === undefined
      ? swatchOf(null, form, look.hue, look.isDarkTheme, look.isMonochrome).paint
      : colorOf(nullRow, look.hue, look.isDarkTheme, look.isMonochrome)
  return {
    glyph: colorWord('themeGlyph', look.language),
    hint: colorWord(isThemeNull ? 'themeHint' : 'defaultColor', look.language),
    paint,
    ink: inkOn(paint),
  }
}

// Spec: CV-9, CV-3, CV-7
// Why: the tooltip names the value drawn now, not the grayed paint, so monochrome still reads the chosen color.
/** @purity pure */
function customEntranceOf(stored: string | null, form: ColorForm, look: ColorLook): ColorEntrance {
  const glyph = colorWord('customGlyph', look.language)
  if (stored === null || !HEX_PAINT.test(stored)) {
    return { glyph, hint: colorWord('custom', look.language), paint: null, ink: '' }
  }
  const paint = swatchOf(stored, form, look.hue, look.isDarkTheme, look.isMonochrome).paint
  const value = swatchOf(stored, form, look.hue, look.isDarkTheme, false).paint.toUpperCase()
  return { glyph, hint: colorWord('customValue', look.language).replace(VALUE_SLOT, () => value), paint, ink: inkOn(paint) }
}

// Spec: CV-9, CV-4, CV-5, CV-7
/** @purity pure */
function withColorField(control: PropertyControl, look: ColorLook): PropertyControl {
  const forms: Readonly<Partial<Record<string, ColorForm>>> = COLOR_FORM_OF_COLUMN
  const form = forms[control.key.column]
  const offered = colorChoicesOf(control.key)
  if (control.kind !== 'color' || form === undefined || offered === null) return control
  const stored = control.text === '' ? null : control.text
  const custom = stored !== null && HEX_PAINT.test(stored) ? stored : null
  const order = PALETTE_ORDER
  const names = order.filter((name) => offered.includes(name))
  const customWord = colorWord('custom', look.language)
  const nullRow = NULL_ROW_OF_FIELD[`${control.key.holder}.${control.key.column}`]
  const transparentPart = TRANSPARENT_WORD_OF_COLUMN[control.key.column]
  const values = ['', ...names, ...(custom === null || stored === null ? [] : [stored])]
  // Why: the color input is seeded with a value to choose, not a swatch, so it keeps
  // the hue while monochrome is on; CV-7 grays only what is painted.
  const drawn = swatchOf(stored, form, look.hue, look.isDarkTheme, false).paint
  const swatches = values.map((value) =>
    swatchOf(value === '' ? null : value, form, look.hue, look.isDarkTheme, look.isMonochrome),
  )
  return {
    ...control,
    choices: values.map((value) =>
      value === stored && custom !== null ? customWord : (COLOR_NAME_WORDS.get(value)?.[look.language] ?? ''),
    ),
    choiceValues: values,
    color: {
      swatches: swatches.map((one) => one.paint),
      inks: swatches.map((one) => one.ink),
      customWord,
      customValue: custom ?? (HEX_PAINT.test(drawn) ? drawn : ''),
      names: order.map((name) => ({ name, isOffered: names.includes(name) })),
      theme: themeEntranceOf(form, nullRow, look),
      custom: customEntranceOf(stored, form, look),
      ...(transparentPart === undefined || !names.includes(TRANSPARENT)
        ? {}
        : { transparentWord: colorWord(transparentPart, look.language) }),
      transparentName: TRANSPARENT,
    },
  }
}

// Spec: CV-9, FR-006
/** @purity pure */
export function withColorFields(fields: readonly PropertyField[], look: ColorLook): readonly PropertyField[] {
  return fields.map((field) => ({ ...field, controls: field.controls.map((one) => withColorField(one, look)) }))
}

// Why: keyed by column, so a box's outline width takes the same unit as a task's (CR-689 decision 11).
const UNIT_PART_OF_COLUMN: Readonly<Record<string, string>> = {
  'grs.style.stroke.widthPx': 'pxUnit',
  'style.stroke.widthPx': 'pxUnit',
  'style.font.sizePx': 'pxUnit',
  actualDuration: 'daysUnit',
}

const HINT_PART_OF_COLUMN: Readonly<Record<string, string>> = { resumeValid: 'resumeValidHint' }

// Spec: IMPS-53, IMPS-54
/** @purity pure */
export function withFieldWords(fields: readonly PropertyField[], language: DisplayLanguage, isTimeOfDayVisible: boolean): readonly PropertyField[] {
  return fields.map(/** @purity semi-pure-immutable */ (field) => {
    const column: string = field.controls[0]?.key.column ?? ''
    const unitPart = isTimeOfDayVisible && TYPED_LENGTH_COLUMNS.includes(column) ? undefined : UNIT_PART_OF_COLUMN[column]
    const hintPart = HINT_PART_OF_COLUMN[column]
    // Why: PR-5 takes the date width even when the time of day drops its unit word (DFC-2870).
    const isActualLength = column === ACTUAL_LENGTH_ITEM
    if (unitPart === undefined && hintPart === undefined && !isActualLength) return field
    const hint = hintPart === undefined ? {} : { hint: PROPERTY_FIELD_WORDS.get(hintPart)?.[language] ?? '' }
    const sized = isActualLength
      ? { isSizedAsDate: true as const, widthInFontSizes: dateEntryWidthOf(isTimeOfDayVisible) }
      : {}
    return {
      ...field,
      ...(unitPart === undefined ? {} : { unit: PROPERTY_FIELD_WORDS.get(unitPart)?.[language] ?? '' }),
      controls: field.controls.map((control) => ({ ...control, ...hint, ...sized })),
    }
  })
}
