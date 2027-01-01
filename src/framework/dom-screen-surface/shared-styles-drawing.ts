// File: DomScreenSurface: the looks the sibling painters share: the colors (table T-236, FR-041), the entrance sizes and looks (FR-029, table T-237), the style tables and the stacking order, set on the DOM elements.
// @unit      UF-268   (docs/spec/05-07-design.md, table T-075)
// @component DomScreenSurface, layer Framework (table T-062)
// @purity    non-pure

import {
  MARK_COLOR_ROWS,
  achromatic,
  colorOf,
  isScheduleColorRow,
  markColorVariableOf,
} from '../../adapter/screen-renderer/screen-renderer'
import { headerCommandsCss } from './app-header-drawing'
import {
  chromeScaledPx,
  NOT_STORED_ICON_SIZES,
  NOT_STORED_SEARCH_WINDOW_SIZES,
  made,
  fillEntry,
  SCREEN_COLORS,
  UNIT_ROW,
  stateGround,
  TASK_GROUP_CONTROL_SHOWN_CSS,
  PALETTE_FAINT_CSS,
  POINTER_SHAPE_CSS,
  ROLE,
  POINTER_SHAPE_ATTRIBUTE,
} from './dom-screen-surface'

// Why: members that share a row stay apart; each follows its own rule and may be recolored alone.
const PAINT_ROW = {
  ground: 'S-146',
  ink: 'S-147',
  quiet: 'S-148',
  rule: 'S-149',
  notificationGround: 'S-641',
  notificationRule: 'S-642',
  notificationQuiet: 'S-643',
  panel: 'S-150',
  grabStrip: 'S-231',
  shadow: 'S-170',
  armed: 'S-183',
  pressed: 'S-183',
  pinned: 'S-151',
  hoveredEntrance: 'S-147',
  pinnedTaskGroup: 'S-151',
  grabAxisPosition: 'S-151',
  grabAxisDepth: 'S-152',
  heldTaskGroup: 'S-151',
  caution: 'S-153',
  brandingRim: 'S-464',
  brandingDivider: 'S-493',
  groupGridLine: 'S-165',
  link: 'S-503',
  filteredHeading: 'S-183',
  scheduleFilter: 'S-543',
  scheduleFilterGlyph: 'S-544',
  dropCue: 'S-151',
  jumpLanding: 'S-587',
  refusal: 'S-154',
} as const

/** @purity pure */
function painted(name: keyof typeof PAINT_ROW): string {
  return `var(--gr-${name})`
}

export const PAINT = {
  ground: painted('ground'),
  ink: painted('ink'),
  quiet: painted('quiet'),
  rule: painted('rule'),
  notificationGround: painted('notificationGround'),
  notificationRule: painted('notificationRule'),
  notificationQuiet: painted('notificationQuiet'),
  panel: painted('panel'),
  grabStrip: painted('grabStrip'),
  shadow: painted('shadow'),
  armed: painted('armed'),
  pressed: painted('pressed'),
  pinned: painted('pinned'),
  hoveredEntrance: painted('hoveredEntrance'),
  pinnedTaskGroup: painted('pinnedTaskGroup'),
  grabAxisPosition: painted('grabAxisPosition'),
  grabAxisDepth: painted('grabAxisDepth'),
  heldTaskGroup: painted('heldTaskGroup'),
  caution: painted('caution'),
  brandingRim: painted('brandingRim'),
  brandingDivider: painted('brandingDivider'),
  groupGridLine: painted('groupGridLine'),
  link: painted('link'),
  filteredHeading: painted('filteredHeading'),
  scheduleFilter: painted('scheduleFilter'),
  scheduleFilterGlyph: painted('scheduleFilterGlyph'),
  dropCue: painted('dropCue'),
  jumpLanding: painted('jumpLanding'),
  refusal: painted('refusal'),
} as const

// Trap: S-243 on the Task Group Panel and S-141 on every other surface; the box and frame line never differ.
type EntranceGapTaskGroup = 'S-141' | 'S-243'

// Spec: FR-029, IMPS-1103, IMPS-1106
/** @purity pure */
export function entranceGapPx(gapTaskGroup: EntranceGapTaskGroup = 'S-141'): number {
  return chromeScaledPx(NOT_STORED_ICON_SIZES[gapTaskGroup])
}

// Spec: FR-029, IMPS-1104
/** @purity pure */
export function entranceBorderPx(): number {
  return chromeScaledPx(NOT_STORED_ICON_SIZES['S-237'])
}

// Spec: FR-029, IMPS-1104
/** @purity pure */
export function entranceOuterWidthPx(gapTaskGroup: EntranceGapTaskGroup = 'S-141'): number {
  return chromeScaledPx(
    NOT_STORED_ICON_SIZES['S-138'] +
      (NOT_STORED_ICON_SIZES[gapTaskGroup] + NOT_STORED_ICON_SIZES['S-237']) * 2,
  )
}

// Spec: FR-029, LF-16, HF-19
/** @purity pure */
export function entranceOuterHeightPx(gapTaskGroup: EntranceGapTaskGroup = 'S-141'): number {
  return chromeScaledPx(
    NOT_STORED_ICON_SIZES['S-138'] + NOT_STORED_ICON_SIZES[gapTaskGroup] * 2,
  )
}

// Spec: IMPS-1103
/** @purity pure */
function entryGlyphRoom(gapTaskGroup: EntranceGapTaskGroup = 'S-141'): string {
  return (
    'display:inline-flex;align-items:center;justify-content:center;' +
    'box-sizing:border-box;' +
    `min-width:${entranceOuterWidthPx(gapTaskGroup)}px;` +
    `padding:0 ${entranceGapPx(gapTaskGroup)}px;` +
    `min-height:${entranceOuterHeightPx(gapTaskGroup)}px;`
  )
}

const GLYPH_TOKEN = /\{(IC-\d+[a-z]?)\}/

// Spec: FR-036, EZ-2, IMPS-1180
/** @purity non-pure */
export function appendAssignment(
  host: Document,
  target: HTMLElement,
  written: string,
  isWordWrapped: boolean,
): void {
  const pieces = written.split(GLYPH_TOKEN)
  pieces.forEach(/** @purity non-pure */ (piece, at) => {
    if (at % 2 === 0) {
      if (piece === '') return
      if (!isWordWrapped) {
        target.append(piece)
        return
      }
      const words = made(host, 'span', '')
      words.textContent = piece
      target.append(words)
      return
    }
    const glyph = made(host, 'span', STYLE.helpGlyph)
    fillEntry(host, glyph, piece)
    target.append(glyph)
  })
}

/** @purity pure */
export function entryStyle(gapTaskGroup: EntranceGapTaskGroup = 'S-141'): string {
  return (
    `font:inherit;background:${PAINT.panel};color:${PAINT.ink};` +
    `border:${entranceBorderPx()}px solid ${PAINT.rule};` +
    'border-radius:0.25em;cursor:pointer;' +
    entryGlyphRoom(gapTaskGroup)
  )
}

// Spec: IMPS-1110
/** @purity pure */
export function entryFaintStyle(gapTaskGroup: EntranceGapTaskGroup = 'S-141'): string {
  return (
    `font:inherit;background:${PAINT.panel};color:${PAINT.rule};` +
    `border:${entranceBorderPx()}px solid ${PAINT.rule};` +
    'border-radius:0.25em;cursor:default;' +
    entryGlyphRoom(gapTaskGroup)
  )
}

const ENTRANCE_STATE_FILL = [
  ['EN-8', PAINT.scheduleFilter, PAINT.scheduleFilterGlyph],
  ['EN-1', PAINT.armed, PAINT.ground],
  ['EN-2', PAINT.pressed, PAINT.ground],
  ['EN-3', PAINT.pinned, PAINT.ground],
  ['EN-4', PAINT.pressed, PAINT.ground],
  ['EN-6', PAINT.pressed, PAINT.ground],
  ['EN-9', PAINT.pressed, PAINT.ground],
] as const

export type EntranceStateRow = (typeof ENTRANCE_STATE_FILL)[number][0]

// Spec: FR-029, T-237, EN-1, EN-2, EN-3, EN-4, EN-5, EN-7, EN-9, IMPS-1118, IMPS-1119, IMPS-88
/** @purity pure */
export function entranceStateFill(standing: readonly EntranceStateRow[]): string {
  for (const [specTableRowId, color, glyph] of ENTRANCE_STATE_FILL) {
    if (standing.includes(specTableRowId)) return `background:${color};color:${glyph};`
  }
  return ''
}

const STOPPING_BOX =
  'position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);' +
  'box-sizing:border-box;max-width:92%;max-height:92%;overflow:auto;padding:1em;' +
  `background:${PAINT.ground};color:${PAINT.ink};border:1px solid ${PAINT.rule};` +
  `box-shadow:0 0.5em 1.5em ${PAINT.shadow};pointer-events:auto;`

const APP_HEADER_BLOCK_PADDING = '0.375em'

// Spec: IMPS-1221, IMPS-1222
export const STYLE = {
  root:
    'position:fixed;left:0;top:0;right:0;bottom:0;pointer-events:none;' +
    `visibility:hidden;font:inherit;color:${PAINT.ink};`,
  rootShown:
    'position:fixed;left:0;top:0;right:0;bottom:0;pointer-events:none;' +
    `font:inherit;color:${PAINT.ink};`,
  layer: 'position:absolute;left:0;top:0;right:0;bottom:0;pointer-events:none;',
  // Trap: isolate the Task Group Title Tree, so a hovered task group's raise stays inside it; unisolated it
  // lifts the task group over every later layer, the divider band and the modals included.
  treeIsolation: 'isolation:isolate;',
  appHeader:
    'position:absolute;left:0;top:0;right:0;box-sizing:border-box;display:flex;' +
    `align-items:center;padding:${APP_HEADER_BLOCK_PADDING} 0.75em;line-height:1.5;` +
    `overflow:hidden;white-space:nowrap;background:${PAINT.ground};color:${PAINT.ink};` +
    `border-bottom:1px solid ${PAINT.rule};pointer-events:auto;`,
  // Trap: every text here keeps S-529's normal weight, h2 included; only S-245 (OC-1), S-463 (Project Title) and NT-7's initial are bold.
  documentTitle: 'min-width:0;overflow:hidden;text-overflow:ellipsis;line-height:1.2;',
  brandingSeat: 'display:inline-flex;align-items:center;flex-shrink:0;',
  brandingDivider: `flex-shrink:0;align-self:stretch;margin-block:-${APP_HEADER_BLOCK_PADDING};background:${PAINT.brandingDivider};`,
  // Why: x-only clip lets file lines hang into the padding the title's border-block grounds; contain:inline-size: name adds no width.
  titleAndFileStrip: 'display:flex;align-items:center;flex:1 1 0;align-self:stretch;overflow-x:clip;overflow-y:visible;',
  documentTitleGround:
    'position:relative;z-index:1;display:flex;align-items:center;flex:0 1 auto;min-width:0;' +
    `background:${PAINT.ground};border-block:${APP_HEADER_BLOCK_PADDING} solid ${PAINT.ground};` +
    `margin-block:-${APP_HEADER_BLOCK_PADDING};`,
  branding:
    `font-weight:normal;color:${PAINT.ink};line-height:1.2;text-decoration:none;` +
    `-webkit-text-stroke-color:${PAINT.brandingRim};paint-order:stroke fill;`,
  documentTitleEntry:
    'box-sizing:border-box;width:100%;min-width:0;font:inherit;color:inherit;' +
    'background:transparent;border:0;padding:0;margin:0;',
  // Why: height 0, its lines hanging evenly about the header's middle, so the box never sets the header's height.
  fileStatus:
    `flex:1 0 auto;color:${PAINT.quiet};display:flex;height:0;` +
    `flex-direction:column;justify-content:center;align-items:flex-end;line-height:1.2;`,
  openedFileName: 'align-self:stretch;contain:inline-size;display:flex;justify-content:flex-end;',
  fileSavedAt: 'flex-shrink:0;white-space:pre;',
  headerCommands: 'display:flex;align-items:center;gap:0.25em;flex:0 1 auto;overflow-x:auto;overflow-y:hidden;',
  languageCode:
    'display:inline-block;vertical-align:middle;margin-left:0.25em;' +
    'font-size:0.8em;line-height:1;pointer-events:none;',
  dividerBand: 'cursor:col-resize;pointer-events:auto;',
  dividerLine: `background:${PAINT.rule};pointer-events:none;`,
  groupGridLine: `background:${PAINT.groupGridLine};pointer-events:none;`,
  scrollbarTrack: `background:${PAINT.panel};pointer-events:auto;`,
  scrollbarThumb: `position:absolute;background:${PAINT.quiet};border-radius:0.25em;`,
  taskGroupPanel: `position:absolute;background:${PAINT.panel};`,
  panelCornerEntry: 'position:absolute;top:0;right:0;pointer-events:auto;',
  // Why: clip across only; the controls' lattice may hang below a task group shorter than it.
  taskGroupTitle:
    'box-sizing:border-box;display:flex;align-items:flex-start;' +
    'overflow-x:clip;overflow-y:visible;white-space:nowrap;' +
    `background:${PAINT.panel};color:${PAINT.ink};` +
    'pointer-events:auto;',
  taskGroupLabel: 'flex:1;overflow:hidden;',
  // Trap: in the flex flow a control takes room from the name; the ellipsis then cuts it with no tooltip (FR-085).
  taskGroupControl:
    `position:absolute;font:inherit;background:transparent;color:${PAINT.ink};` +
    'border:none;cursor:pointer;pointer-events:auto;',
  taskGroupControlFaintInk: `color:${PAINT.rule};cursor:default;`,
  propertiesPanel:
    'position:absolute;box-sizing:border-box;overflow-y:auto;' +
    `background:${PAINT.panel};color:${PAINT.ink};border-left:1px solid ${PAINT.rule};` +
    'pointer-events:auto;',
  heading: 'font-weight:normal;margin:0 0 0.5em 0;',
  field: 'display:flex;gap:0.5em;line-height:1.6;',
  pressableRow: 'cursor:pointer;user-select:none;',
  fieldName: `color:${PAINT.quiet};min-width:9em;`,
  // Why: the band stays clamped in command-palette-place.ts (paletteCornerInWindow); a palette wider or
  // taller than the window is otherwise left alone, since content decides its size (S-135a note).
  commandPalette:
    `box-sizing:border-box;background:${PAINT.panel};color:${PAINT.ink};` +
    `border:1px solid ${PAINT.rule};border-radius:0.25em;` +
    `box-shadow:0 0.5em 1.5em ${PAINT.shadow};pointer-events:auto;`,
  paletteGrabBand:
    'display:flex;align-items:center;justify-content:flex-end;' +
    'cursor:grab;pointer-events:auto;position:relative;',
  paletteMinimize:
    'position:relative;display:flex;align-items:center;' +
    'cursor:pointer;pointer-events:auto;',
  paletteContents: 'padding:0.5em;',
  paletteGroup: '',
  // Why: start keeps auto columns from stretching to a wider sibling group (FR-053, S-488).
  paletteCommands: 'display:grid;justify-content:start;gap:0.25em;',
  armedText: `color:${PAINT.ink};`,
  modal: STOPPING_BOX,
  differenceReview: STOPPING_BOX +
    'width:max-content;transform:translateY(-50%);overflow-wrap:anywhere;' +
    'display:flex;flex-direction:column;overflow:hidden;',
  reviewIntroduction: 'flex:none;',
  reviewButtons: 'display:flex;flex-wrap:wrap;gap:0.5em;margin:0.75em 0;',
  reviewButton: 'flex:none;white-space:nowrap;gap:0.5em;',
  reviewList: 'flex:0 1 auto;min-height:0;overflow:auto;line-height:1.6;line-height:round(up,1.6em,1px);',
  // Trap: `max-content` here takes the whole width of a note that spans the three columns, and pushes the names off the list.
  reviewColumns: 'display:grid;grid-template-columns:min-content auto auto;column-gap:0.5em;align-content:start;',
  reviewRow: 'display:grid;grid-column:1/-1;grid-template-columns:subgrid;',
  reviewHeadings: `position:sticky;top:0;background:${PAINT.ground};font-weight:bold;`,
  reviewUid: `color:${PAINT.quiet};white-space:nowrap;`,
  surfaceHeader: 'display:flex;align-items:center;gap:0.75em;margin-bottom:0.5em;',
  helpEntry: 'display:flex;flex-wrap:wrap;align-items:baseline;break-inside:avoid;line-height:1.35;',
  helpText: 'min-width:0;',
  helpKeys: 'flex:0 0 auto;opacity:0.75;white-space:nowrap;',
  helpGlyph: 'flex:0 0 auto;display:inline-flex;align-items:center;',
  helpColumn: 'min-width:0;',
  helpBlock: '',
  helpHeading: '',
  helpBlockNote: 'margin-top:0.5em;',
  helpLegend: 'display:inline-flex;align-items:center;gap:0.5em;margin-left:auto;',
  helpLegal: '',
  helpLegalSummary: 'cursor:pointer;',
  helpLegalText: 'white-space:pre-wrap;margin:0.5em 0 0;',
  helpLink: `color:${PAINT.link};text-decoration:underline;`,
  formatChoices: 'display:grid;grid-template-columns:max-content;grid-auto-rows:1fr;',
  // Trap: `left:50%` with a transform, or a `max-width`, shrinks or wraps the telling (NT-9).
  notifications:
    'position:absolute;left:0;right:0;pointer-events:none;' +
    'display:flex;flex-direction:column;align-items:center;',
  // Spec: NT-9, NT-10, S-641, S-642, S-643
  notification:
    `box-sizing:border-box;margin:0.25em 0;padding:0.5em 0.75em;background:${PAINT.notificationGround};` +
    `color:${PAINT.ink};border:1px solid ${PAINT.notificationRule};pointer-events:auto;` +
    'display:flex;flex-wrap:wrap;align-items:center;gap:0.5em;overflow-wrap:anywhere;',
  notificationWithStackedLines: 'display:grid;grid-template-columns:auto auto 1fr;justify-items:start;',
  notificationDismiss: 'flex:none;',
  // Why: numbered steps (RS-65, RS-100) and task group names (RS-147) stand on their own lines under the words; a wrapping row would make the box as wide as both together.
  notificationNextStep: `color:${PAINT.notificationQuiet};white-space:pre-line;`,
  notificationNextStepBelow: 'grid-column:1/-1;',
  // Why: Import Report Dialog and Difference Review Dialog are not notification boxes, so NT-10 leaves their text on S-148.
  reportNextStep: `color:${PAINT.quiet};`,
  notificationLink: `color:${PAINT.ink};text-decoration:underline;`,
  confirmation: STOPPING_BOX + 'display:flex;flex-direction:column;overflow:hidden;',
  confirmationHeader:
    'flex:none;display:flex;flex-wrap:wrap;align-items:center;gap:0.5em;',
  confirmationHeaderAnswers: 'flex:none;display:flex;align-items:center;gap:0.5em;',
  confirmationNames: 'flex:1 1 auto;min-height:0;overflow:auto;',
  confirmationItem: 'display:block;line-height:1.6;',
  reportCountLine: 'display:flex;flex-wrap:wrap;gap:0.5em;line-height:1.6;',
  confirmationMark: 'margin-left:0.5em;',
  confirmationAnswers:
    'flex:0 0 auto;display:flex;align-items:center;gap:0.5em;margin-top:0.5em;',
  confirmationAnswer: 'flex:none;',
  importReportBox: 'display:flex;flex-direction:column;',
  confirmationAnswerInitial: 'font-weight:bold;',
  watermarkUnlockEntry:
    `display:block;box-sizing:border-box;width:100%;margin:0.5em 0;font:inherit;` +
    `background:${PAINT.ground};color:${PAINT.ink};border:1px solid ${PAINT.rule};`,
  // Trap: none, or the box takes the press meant for the entrance under it (IN-3, UZ-2).
  tooltip:
    'position:absolute;width:max-content;white-space:normal;' +
    `padding:0.25em 0.5em;background:${PAINT.ground};` +
    `color:${PAINT.ink};border:1px solid ${PAINT.rule};pointer-events:none;`,
  hidden: 'display:none;position:absolute;',
} as const

// Spec: IMPS-1102
/** @purity pure */
export function glyphStyle(): string {
  const side = chromeScaledPx(NOT_STORED_ICON_SIZES['S-138'])
  return (
    'display:inline-block;vertical-align:middle;' +
    `width:${side}px;height:${side}px;pointer-events:none;`
  )
}

export interface ScreenTheme {
  readonly preference: 'light' | 'dark'
  readonly hue: number
  // Why: optional, so a theme read before monochrome reached the screen still paints in color.
  readonly isMonochrome?: boolean
}

// Spec: FR-041, S-74, CF-1, IMPS-138, IMPS-168, IMPS-169
// Trap: every H, not the first (DFC-754); SvgRenderer's graying and, for a picture row, its solved value (T-366).
/** @purity pure */
function hued(specTableRowId: string, written: string, isFollowingHue: boolean, theme: ScreenTheme): string {
  if (isScheduleColorRow(specTableRowId)) {
    return colorOf(specTableRowId, theme.hue, theme.preference === 'dark', theme.isMonochrome === true)
  }
  const colored = isFollowingHue ? written.replace(/\bH\b/g, String(theme.hue)) : written
  return theme.isMonochrome === true ? achromatic(colored) : colored
}

// Spec: FR-041, IMPS-137, IMPS-150
/** @purity pure */
export function themeStyle(theme: ScreenTheme): string {
  let written = `color-scheme:${theme.preference};`
  for (const [name, specTableRowId] of Object.entries(PAINT_ROW)) {
    const row = SCREEN_COLORS[specTableRowId]
    if (row === undefined) continue
    const chosen = theme.preference === 'dark' ? row.dark : row.light
    written += `--gr-${name}:${hued(specTableRowId, chosen, row.isFollowingHue, theme)};`
  }
  written += `--report-mark-stroke:${NOT_STORED_SEARCH_WINDOW_SIZES['S-660']};`
  for (const specTableRowId of MARK_COLOR_ROWS) {
    const row = SCREEN_COLORS[specTableRowId]
    if (row === undefined) continue
    const chosen = theme.preference === 'dark' ? row.dark : row.light
    written += `${markColorVariableOf(specTableRowId)}:${hued(specTableRowId, chosen, row.isFollowingHue, theme)};`
  }
  return written
}

// Spec: FR-041, IMPS-148, IMPS-149, IMPS-150
/** @purity pure */
export function pageGroundStyle(theme: ScreenTheme): string {
  const ground = SCREEN_COLORS[PAINT_ROW.ground]
  if (ground === undefined) {
    throw new Error(`table T-236 has no ${PAINT_ROW.ground}: rebuild with npm run gen`)
  }
  const chosen = theme.preference === 'dark' ? ground.dark : ground.light
  return (
    `color-scheme:${theme.preference};` +
    `background:${hued(PAINT_ROW.ground, chosen, ground.isFollowingHue, theme)};`
  )
}

export const TASK_GROUP_GRAB_STRIP_MARK = 'data-task-group-grab'

export const SCROLLBAR_AXIS_ATTRIBUTE = 'data-axis'

export const SCREEN_Z_ORDER_ATTRIBUTE = 'data-uz'

// Why: front to back, exactly the table's row ids; z-index comes only from a row's place here (R2 / DRY).
export const SCREEN_Z_ORDER: readonly string[] = [
  'UZ-1',
  'UZ-2',
  'UZ-3',
  'UZ-4',
  'UZ-5',
  'UZ-13',
  'UZ-6',
  'UZ-7',
  'UZ-8',
  'UZ-10',
  'UZ-11',
  'UZ-12',
]

// Spec: IMPS-1749, IMPS-1752, UZ-10, UZ-11, UZ-13, UZ-2, UZ-3, UZ-4, UZ-5, UZ-7, UZ-8, IMPS-1162, IMPS-1803
/** @purity pure */
function zIndexOf(specTableRowId: string): number {
  const at = SCREEN_Z_ORDER.indexOf(specTableRowId)
  if (at < 0) throw new Error(`table T-337 has no row ${specTableRowId}`)
  return SCREEN_Z_ORDER.length - at
}

/** @purity pure */
export function zIndexStyle(specTableRowId: string): string {
  return `z-index:${zIndexOf(specTableRowId)};`
}

/** @purity non-pure */
export function markZOrder(element: HTMLElement, specTableRowId: string): void {
  element.setAttribute(SCREEN_Z_ORDER_ATTRIBUTE, specTableRowId)
  element.style.zIndex = String(zIndexOf(specTableRowId))
}

// Why: marks an entrance whose ground is a state fill other than EN-1 / EN-2 (EN-6, EN-8), so the hover keeps that fill.
export const STATE_FILLED_ATTRIBUTE = 'data-state-filled'

// Spec: IMPS-1117, IMPS-1118, EN-6, EN-8
/** @purity pure */
function entranceHoverGroundCss(): string {
  return (
    // Trap: `[data-icon]` without `button` tints the whole grab band, since IC-75 sits inside it.
    `[data-unit="${UNIT_ROW}"] button[data-icon]:not([aria-disabled="true"])` +
    `:not([data-armed="true"]):not([data-pressed="true"]):not([data-pinned="true"]):not([${STATE_FILLED_ATTRIBUTE}])` +
    // Why: `!important` because entrance grounds are inline declarations, which outrank any rule.
    `:hover{background:${stateGround(PAINT.hoveredEntrance, 'S-214')} !important;}` +
    // Trap: replacing a state fill with the faint hover ground leaves the S-146 glyph on a near-white ground (DFC-4033).
    `[data-unit="${UNIT_ROW}"] button[data-armed="true"]:not([aria-disabled="true"]):hover,` +
    `[data-unit="${UNIT_ROW}"] button[${STATE_FILLED_ATTRIBUTE}]:not([aria-disabled="true"]):hover` +
    `{box-shadow:inset 0 0 0 100vmax ${stateGround(PAINT.hoveredEntrance, 'S-214')};}`
  )
}

// Spec: IMPS-1269
/** @purity pure */
function reviewFocusCss(): string {
  return `[data-unit="${UNIT_ROW}"] [data-review-list]:focus-visible{outline:medium solid ${PAINT.ink};}`
}

// Spec: IMPS-1804, IMPS-1847
/** @purity pure */
export function hoverCss(): string {
  return TASK_GROUP_CONTROL_SHOWN_CSS + PALETTE_FAINT_CSS + entranceHoverGroundCss() +
    reviewFocusCss() + POINTER_SHAPE_CSS + headerCommandsCss(ROLE.headerCommands)
}

/** @purity non-pure */
export function showPointerShapeOver(mount: HTMLElement, spelling: string): string {
  mount.style.cursor = spelling
  mount.toggleAttribute(POINTER_SHAPE_ATTRIBUTE, spelling !== '')
  return spelling
}

export const DROP_CUE_WORDS_STYLE =
  `padding:0.5em 0.75em;background:${PAINT.ground};color:${PAINT.ink};` +
  `border:1px solid ${PAINT.rule};pointer-events:none;`

// Why: T-260 leaves the place and the look open; this follows CR-411 question 3's recommendation,
// an upper-middle box that takes no press.
export const SCALE_MESSAGE_STYLE = {
  layer:
    'position:absolute;left:0;right:0;top:33%;pointer-events:none;' +
    'display:flex;justify-content:center;',
  box:
    `padding:0.25em 0.75em;background:${PAINT.ground};color:${PAINT.ink};` +
    `border:1px solid ${PAINT.rule};box-shadow:0 2px 8px ${PAINT.shadow};` +
    'font-size:1.5em;pointer-events:none;',
} as const
