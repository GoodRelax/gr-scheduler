// File: DomScreenSurface: public entry of this folder.
// @unit      UF-71   (docs/spec/05-07-design.md, table T-075)
// @component DomScreenSurface, layer Framework (table T-062)
// @purity    non-pure
// @publishes table T-064 row PI-38

import {
  MARK_COLOR_ROWS,
  achromatic,
  colorOf,
  isScheduleColorRow,
  markColorVariableOf,
  type AppHeaderItems,
  type CommandItem,
  type ScreenFrame,
  type ScreenPart,
  type ScreenSurface,
  type ScreenView,
  type TooltipAnchor,
} from '../../adapter/screen-renderer/screen-renderer'
import { UI_PART_NAMES, type WindowName } from '../../adapter/screen-renderer/screen-renderer'
import { windowReadersOf, type WindowReaders } from './window-frame-drawing'

export type { WindowReaders } from './window-frame-drawing'
import type { ScreenRect } from '../../entity/layout-engine/screen-regions/screen-regions'
import { SETTINGS_CONSTANTS } from '../../entity/document-model/document-settings/document-settings'
import iconGlyphs from './icon-glyphs.json'
import { fillScreenFrame, horizontalScrollbar, panelEdge } from './screen-frame-drawing'
import { appHeaderStyle, fillAppHeader } from './app-header-drawing'
import { confirmationElement, noticeElement } from './notices-drawing'
import { PALETTE_GRAB_BAND_ENTRY, paletteElement } from './command-palette-drawing'
import { fieldEditingOf } from './field-editing'
import { hyperlinkMarkPartOf, keepTooltipsInside, showPointTip, tooltipAnchorTable, tooltipElement } from './tooltips-drawing'
import {
  fillPropertiesPanel,
  fitPanelFields,
  markPropertiesPanel,
  propertiesPanelKeyOf,
  propertiesPanelStyle,
  rewritePanelReadouts,
  withPropertyLinkJump,
} from './properties-panel-drawing'
import {
  ADD_CHILD_ROW_ENTRY,
  DELETE_ROW_ENTRY,
  TASK_GROUP_CONTROL_GROUND_MARK,
  fillTaskGroupGrabCues,
  fillTaskGroupTitleTree,
  foldedTaskGroupCountElement,
  headEntryElements,
  headFoldedTaskGroupCountRight,
  markFoldedTaskGroupCount,
  markHeadEntries,
  taskGroupControlsHeightReporter, watchTaskGroupLinkDrags,
  taskGroupControlsMeasureKey,
  taskGroupGrabCuesOf,
  taskGroupRowsOf,
  taskGroupsTopPx,
} from './task-group-panel-drawing'
import { helpWindowPainter, modalElement } from './open-modals-drawing'
import { HOLIDAY_SETTINGS_TARGET_ATTRIBUTE, holidaySettingsWindowPainter } from './holiday-settings-drawing'
import { SEARCH_WORD_ROW, searchPanelPainter, type TableWindowIdentity, type TableWindowView } from './search-panel-drawing'
import { WINDOW_GRAB_ATTRIBUTE, type PointAsked } from './window-frame-drawing'

const UNIT_ROW = 'UF-71'

const HELP_MODAL_SURFACE = 'Help Window'

const SEARCH_PANEL_SURFACE = 'Search Window'

const REPORT_IDENTITY: TableWindowIdentity = { window: 'delayDiagnosisReport', role: 'Delay Diagnosis Report', visibilityColumn: 'DT-8' }

const RESOURCE_LIST_IDENTITY: TableWindowIdentity = { window: 'resourceList', role: UI_PART_NAMES['U-49'], visibilityColumn: 'RQ-1' }

export const ROLE = {
  appHeader: 'App Header',
  branding: 'Branding',
  brandingDivider: 'Branding Divider',
  titleAndFileStrip: 'Title And File Strip',
  documentTitleGround: 'Project Title Ground',
  documentTitle: 'Project Title',
  fileStatus: 'File Status',
  openedFileName: 'Opened File Name',
  fileSavedAt: 'File Saved At',
  headerCommands: 'Header Commands',
  panelDivider: 'Panel Divider',
  scrollbars: 'Scrollbars',
  taskGroupPanel: 'Task Group Panel',
  taskGroupTitleTree: 'Task Group Title Tree',
  pinnedTaskGroup: 'Pinned Task Group',
  taskGroupExpander: 'Task Group Buttons',
  taskGroupPin: 'Pin Button',
  propertiesPanel: 'Properties Panel',
  commandPalette: UI_PART_NAMES['U-26'],
  paletteGroups: 'Palette Groups',
  paletteCommands: 'Palette Commands',
  notices: 'Notification Area',
  confirmation: 'Confirmation',
  tooltips: 'Tooltip',
  dropCue: 'Drop Cue',
  taskGroupDropLine: 'Drop Line',
  taskGroupGrabCopy: 'Drag Copy',
  taskGroupGrabCues: 'Interaction Cues',
} as const

export const HOST_ENTER = 'Enter'

export const NOTICE_DISMISS_KEY_ATTRIBUTE = 'data-notice'

export const CONFIRMATION_ANSWER_ATTRIBUTE = 'data-confirmation-answer'

export const IMPORT_REPORT_DISMISS_ATTRIBUTE = 'data-import-report-dismiss'

export const REPORT_REASON_ATTRIBUTE = 'data-report-reason'

export const SEPARATE_NOTE_ATTRIBUTE = 'data-separate-note'

export const ORIGIN_MATCH_NOTE_ATTRIBUTE = 'data-origin-match-note'

export const NOTICE_BOX_ATTRIBUTE = 'data-notice-box'

export const NOTICE_BOX_REASON_SEPARATOR = ' '

// Spec: IF-9, WC-2, WC-4, WC-8
/** @purity semi-pure-mutable */
function holidaySettingsTargetOf(first: Element | null): Pick<ScreenPart, 'holidaySettingsTarget'> {
  const target = first?.closest(`[${HOLIDAY_SETTINGS_TARGET_ATTRIBUTE}]`)?.getAttribute(HOLIDAY_SETTINGS_TARGET_ATTRIBUTE)
  return target === undefined || target === null ? {} : { holidaySettingsTarget: target }
}

// Spec: NT-2, IF-9
/** @purity semi-pure-mutable */
function noticeBoxOf(first: Element | null): Pick<ScreenPart, 'noticeBoxReasons'> {
  const box = first?.closest(`[${NOTICE_BOX_ATTRIBUTE}]`)?.getAttribute(NOTICE_BOX_ATTRIBUTE)
  return box === undefined || box === null ? {} : { noticeBoxReasons: box.split(NOTICE_BOX_REASON_SEPARATOR) }
}

// Why: members that share a row stay apart; each follows its own rule and may be recolored alone.
const PAINT_ROW = {
  ground: 'S-146',
  ink: 'S-147',
  quiet: 'S-148',
  rule: 'S-149',
  noticeGround: 'S-641',
  noticeRule: 'S-642',
  noticeQuiet: 'S-643',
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
  noticeGround: painted('noticeGround'),
  noticeRule: painted('noticeRule'),
  noticeQuiet: painted('noticeQuiet'),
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

/** @purity pure */
export function stateGround(paint: string, depthTaskGroup: 'S-214' | 'S-215'): string {
  // Why: color-mix, not opacity, which would fade the task group's name and controls with the ground.
  return `color-mix(in srgb, ${paint} ${NOT_STORED_STATE_GROUND_PERCENTS[depthTaskGroup]}%, transparent)`
}

// Spec: FR-029, FR-051, FR-053, IMPS-1105, DS-6, IMPS-1775, IMPS-1776, IMPS-1851, IMPS-1852
/** @purity pure */
export function chromeScaledPx(px: number): number {
  return px * NOT_STORED_CHROME_SCALE['S-235']
}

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
// Trap: the dictionary embeds a glyph as {IC-nn}; printing the token as text shows the row id.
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

type EntranceStateRow = (typeof ENTRANCE_STATE_FILL)[number][0]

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

// Spec: IMPS-1221, IMPS-1222, IMPS-1758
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
    `border-bottom:1px solid ${PAINT.rule};pointer-events:auto;max-height:${SETTINGS_CONSTANTS.appHeaderMaxHeight}px;`,
  // Trap: every text here stays at S-529's normal weight, the h2 heading included; the bold are S-245 (OC-1 labels),
  // S-463 (the Project Title, documentTitleStyle in app-header-drawing.ts) and NT-7's answer initial.
  documentTitle: 'min-width:0;overflow:hidden;text-overflow:ellipsis;line-height:1.2;',
  brandingSeat: 'display:inline-flex;align-items:center;flex-shrink:0;',
  brandingDivider:
    `flex-shrink:0;align-self:stretch;margin-block:-${APP_HEADER_BLOCK_PADDING};background:${PAINT.brandingDivider};`,
  // Why: x-only clip lets file lines hang into the padding the title's border-block grounds; contain:inline-size: name adds no width.
  titleAndFileStrip:
    'display:flex;align-items:center;flex:1 1 0;min-width:0;align-self:stretch;overflow-x:clip;overflow-y:visible;',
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
  headerCommands: 'display:flex;align-items:center;gap:0.25em;',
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
  // Trap: in the flex flow each control would take room from the name, so the browser's
  // ellipsis cuts it while isLabelTruncated stays false and no tooltip is raised (FR-085).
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
  notices:
    'position:absolute;left:0;right:0;pointer-events:none;' +
    'display:flex;flex-direction:column;align-items:center;',
  // Spec: NT-10, S-641, S-642, S-643
  notice:
    `box-sizing:border-box;margin:0.25em 0;padding:0.5em 0.75em;background:${PAINT.noticeGround};` +
    `color:${PAINT.ink};border:1px solid ${PAINT.noticeRule};pointer-events:auto;` +
    'display:flex;flex-wrap:wrap;align-items:center;gap:0.5em;',
  noticeDismiss: 'flex:none;',
  // Why: a next step may hold numbered steps on their own lines (RS-100); pre-line draws the line breaks.
  noticeNextStep: `color:${PAINT.noticeQuiet};white-space:pre-line;`,
  // Why: Import Report and Difference Review are not notification boxes, so NT-10 leaves their text on S-148.
  reportNextStep: `color:${PAINT.quiet};`,
  noticeLink: `color:${PAINT.ink};text-decoration:underline;`,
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
function glyphStyle(): string {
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
// Trap: every H, not the first (DFC-754); and the one graying of SvgRenderer, so screen and export agree.
// Why: a row the schedule picture also paints takes the picture's solved value (T-366), never its own cell.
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
  for (const specTableRowId of MARK_COLOR_ROWS) {
    const row = SCREEN_COLORS[specTableRowId]
    if (row === undefined) continue
    const chosen = theme.preference === 'dark' ? row.dark : row.light
    written += `${markColorVariableOf(specTableRowId)}:${hued(specTableRowId, chosen, row.isFollowingHue, theme)};`
  }
  return written
}

// Spec: IMPS-1215, IMPS-1216
/** @purity pure */
export function typefaceStyle(): string {
  return `font-family:${NOT_STORED_TYPEFACES['S-246']};`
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

// Trap: here, not in the drawing file (HF-15): the hover sheet reads it at load, where the import cycle sees undefined.
export const TASK_GROUP_CARRIED_MARK = 'data-task-group-carried'

export const SCROLLBAR_AXIS_ATTRIBUTE = 'data-axis'

export const SCREEN_Z_ORDER_ATTRIBUTE = 'data-uz'

// Why: front to back, exactly the table's row ids; z-index comes only from a row's place here (R2.7).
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
function zIndexStyle(specTableRowId: string): string {
  return `z-index:${zIndexOf(specTableRowId)};`
}

/** @purity non-pure */
function markZOrder(element: HTMLElement, specTableRowId: string): void {
  element.setAttribute(SCREEN_Z_ORDER_ATTRIBUTE, specTableRowId)
  element.style.zIndex = String(zIndexOf(specTableRowId))
}

const TASK_GROUP_TREE_NOT_CARRIED = `[data-unit="${UNIT_ROW}"] [${TASK_GROUP_CARRIED_MARK}="false"]`

const TASK_GROUP_CONTROL_SHOWN_CSS =
  `[data-unit="${UNIT_ROW}"] [data-role="${ROLE.taskGroupExpander}"],` +
  `[data-unit="${UNIT_ROW}"] [data-role="${ROLE.taskGroupPin}"],` +
  `[data-unit="${UNIT_ROW}"] [${TASK_GROUP_CONTROL_GROUND_MARK}],` +
  `[data-unit="${UNIT_ROW}"] [data-icon="${ADD_CHILD_ROW_ENTRY}"],` +
  `[data-unit="${UNIT_ROW}"] [data-icon="${DELETE_ROW_ENTRY}"]` +
  '{visibility:hidden;}' +
  `${TASK_GROUP_TREE_NOT_CARRIED} [data-group-id]:hover [data-role="${ROLE.taskGroupExpander}"],` +
  `${TASK_GROUP_TREE_NOT_CARRIED} [data-group-id]:hover [data-role="${ROLE.taskGroupPin}"],` +
  `${TASK_GROUP_TREE_NOT_CARRIED} [data-group-id]:hover [${TASK_GROUP_CONTROL_GROUND_MARK}],` +
  `${TASK_GROUP_TREE_NOT_CARRIED} [data-group-id]:hover [data-icon="${ADD_CHILD_ROW_ENTRY}"],` +
  `${TASK_GROUP_TREE_NOT_CARRIED} [data-group-id]:hover [data-icon="${DELETE_ROW_ENTRY}"]` +
  '{visibility:visible;}' +
  // Why: task groups paint in tree order, so a later task group covers a hanging group and takes its pointer.
  `${TASK_GROUP_TREE_NOT_CARRIED} > [data-group-id]:hover` +
  '{z-index:1;}'

const PALETTE_FAINTNESS = '0.6'

const PALETTE_FAINT_CSS =
  `[data-unit="${UNIT_ROW}"] [data-role="${ROLE.commandPalette}"]:not(:hover)` +
  `{opacity:${PALETTE_FAINTNESS};}`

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

// Spec: IMPS-1804, IMPS-1847
/** @purity pure */
function hoverCss(): string {
  return TASK_GROUP_CONTROL_SHOWN_CSS + PALETTE_FAINT_CSS + entranceHoverGroundCss() + POINTER_SHAPE_CSS
}

const POINTER_SHAPE_ATTRIBUTE = 'data-pointer-shape-shown'

const POINTER_SHAPE_CSS = `[${POINTER_SHAPE_ATTRIBUTE}] [data-unit="${UNIT_ROW}"] *{cursor:inherit !important;}`

/** @purity non-pure */
export function showPointerShapeOver(mount: HTMLElement, spelling: string): string {
  mount.style.cursor = spelling
  mount.toggleAttribute(POINTER_SHAPE_ATTRIBUTE, spelling !== '')
  return spelling
}

// Spec: FR-051, HF-19
// Why: a hanging group may cross canvasPadding but not the horizontal Scrollbars band; no band
// lies under the Task Group Panel, so the tree stops where the chart's band starts.
/** @purity non-pure */
function markFrame(root: HTMLElement, taskGroupTitleTree: HTMLElement, grabCueLayer: HTMLElement, frame: ScreenFrame): void {
  root.setAttribute('data-full-screen', String(frame.isFullScreen))
  const band = horizontalScrollbar(frame)
  const clip = band === undefined ? '' : `clip-path:inset(0 0 calc(100% - ${band.track.y}px) 0);`
  taskGroupTitleTree.setAttribute('style', STYLE.layer + STYLE.treeIsolation + clip + zIndexStyle('UZ-11'))
  grabCueLayer.setAttribute('style', STYLE.layer + clip + zIndexStyle('UZ-11'))
}

const SVG_NAMESPACE = 'http://www.w3.org/2000/svg'

const GLYPH_BY_ROW = new Map(iconGlyphs.glyphs.map((one) => [one.specTableRowId, one.elements]))

/** @purity pure */
export function boxStyle(box: ScreenRect): string {
  return (
    `position:absolute;left:${box.x}px;top:${box.y}px;` +
    `width:${box.width}px;height:${box.height}px;`
  )
}

// Spec: IN-3, EZ-6
/** @purity pure */
export function anchorKey(anchor: TooltipAnchor): string {
  if (anchor.kind === 'icon') {
    return [anchor.kind, anchor.surface, anchor.icon, anchor.taskGroupId, anchor.hyperlinkFigure].filter((one) => one !== undefined).join(' ')
  }
  if (anchor.kind === 'taskGroupTitle') return `taskGroupTitle ${anchor.taskGroupId}`
  if (anchor.kind === 'scrollbar') return `scrollbar ${anchor.axis}`
  return `${anchor.kind} ${anchor.taskUid}`
}

// Spec: GR-24, WB-10, IF-9, IMPS-1164
// Why: the range keeps the band inside the browser window; the body may hang below it (WB-10).
/** @purity semi-pure-mutable */
function closeOnlyTitledGrabOf(modalLayer: Element, first: Element | null, walked: ScreenPart | null): ScreenPart | null {
  const band = first?.closest(`[${WINDOW_GRAB_ATTRIBUTE}]`) ?? null
  const modal = modalLayer.firstElementChild
  if (walked === null || walked.entry !== null || band === null || modal === null || !modal.contains(band)) return walked
  const { x, y, width, height } = modal.getBoundingClientRect()
  const view = modalLayer.getBoundingClientRect()
  const range = { x: view.x, y: view.y, width: view.width, height: view.height - band.getBoundingClientRect().height + height }
  const windowBox = { x, y, width, height }
  return { ...walked, windowGrab: { window: 'closeOnlyTitledSurface', region: 'titleBand', windowBox, range, floor: { width, height } } }
}

/** @purity non-pure */
function placeOpenModal(modalLayer: Element, view: ScreenView, changed: (name: string) => boolean): void {
  const modal = modalLayer.firstElementChild as HTMLElement | null
  const at = view.openModalAt ?? null
  if (!(changed('openModal') || changed('openModalAt')) || at === null || modal === null) return
  modal.style.left = `${at.x}px`
  modal.style.top = `${at.y}px`
  modal.style.transform = 'none'
}

/** @purity pure */
function outerPartOf(inner: string | null, role: string | null): string | null {
  return role === null || inner === ROLE.documentTitle ? inner : role
}

/** @purity pure */
function described(part: unknown): string {
  return JSON.stringify(part) ?? ''
}

// Why: a pan or a zoom moves only the scroll thumbs, which never move the palette, so its band is not measured again.
/** @purity pure */
function frameKeysOf(frame: ScreenView['frame']): { readonly frame: string; readonly framePlace: string } {
  const tracks = frame.scrollbars.map((one) => ({ axis: one.axis, track: one.track }))
  return { frame: described(frame), framePlace: described({ ...frame, scrollbars: tracks }) }
}

/** @purity pure */
function helpKeysOf(helpModal: ScreenView['openModal']): { readonly helpModal: string; readonly helpPlace: string } {
  if (helpModal === null) return { helpModal: described(null), helpPlace: described(null) }
  const place = 'place' in helpModal ? helpModal.place : null
  return { helpModal: described({ ...helpModal, place: undefined }), helpPlace: described(place) }
}

/** @purity non-pure */
export function made(host: Document, tag: string, style: string): HTMLElement {
  const node = host.createElement(tag)
  node.setAttribute('style', style)
  return node
}

/** @purity non-pure */
export function part(host: Document, tag: string, role: string, style: string): HTMLElement {
  const node = made(host, tag, style)
  node.setAttribute('data-role', role)
  return node
}

/** @purity non-pure */
function shapeNode(host: Document, tag: string): Element {
  if (typeof (host as Partial<Document>).createElementNS !== 'function') {
    return host.createElement(tag)
  }
  return host.createElementNS(SVG_NAMESPACE, tag)
}

// Spec: FR-029, F-019, IMPS-1101
/** @purity non-pure */
export function fillEntry(
  host: Document,
  entry: HTMLElement,
  icon: string,
  aroundTheShape = '',
): void {
  const drawn = GLYPH_BY_ROW.get(icon)
  // Why: IconId is a bare string, and an entry with no body collapses to zero height.
  if (drawn === undefined) {
    entry.replaceChildren(icon)
    return
  }
  const shape = shapeNode(host, 'svg')
  shape.setAttribute('viewBox', iconGlyphs.viewBox)
  shape.setAttribute('style', glyphStyle() + aroundTheShape)
  shape.setAttribute('aria-hidden', 'true')
  shape.setAttribute('focusable', 'false')
  for (const element of drawn) {
    const node = shapeNode(host, element.tag)
    for (const attribute of element.attributes) {
      node.setAttribute(attribute.name, attribute.value)
    }
    shape.append(node)
  }
  entry.replaceChildren(shape)
}

// Spec: FR-029, T-109, T-237, EN-1, EN-9, IMPS-1108, IMPS-1111, IMPS-1116, IMPS-1119, IMPS-1805, IMPS-1806, IMPS-1807
/** @purity non-pure */
export function commandEntry(host: Document, item: CommandItem): HTMLElement {
  const base = item.isEnabled ? entryStyle() : entryFaintStyle()
  const standing: EntranceStateRow[] = []
  if (item.isEnabled && item.isScheduleFilterApplied === true) standing.push('EN-8')
  if (item.isEnabled && item.isArmed) standing.push('EN-1')
  if (item.isEnabled && item.isPressed) standing.push(item.agentApiLink === 'linked' ? 'EN-9' : 'EN-2')
  if (item.isEnabled && item.isChosen) standing.push('EN-6')
  const entry = made(host, 'button', base + entranceStateFill(standing))
  if (standing.includes('EN-6') || standing.includes('EN-8')) entry.setAttribute(STATE_FILLED_ATTRIBUTE, 'true')
  entry.setAttribute('type', 'button')
  entry.setAttribute('data-icon', item.icon)
  entry.setAttribute('data-enabled', String(item.isEnabled))
  entry.setAttribute('data-pressed', String(item.isPressed))
  // Why: on every entry, so an unarmed entry is told from one the description never reached.
  entry.setAttribute('data-armed', String(item.isArmed))
  if (!item.isEnabled) entry.setAttribute('aria-disabled', 'true')
  // Why: only when on: aria-pressed=false on every entry would announce each as a toggle.
  if (item.isPressed) entry.setAttribute('aria-pressed', 'true')
  entry.setAttribute('aria-label', item.label === '' ? item.icon : item.label)
  fillEntry(host, entry, item.icon)
  return entry
}

// Spec: IMPS-1068, IMPS-1105, AG-12, S-647, S-153
/** @purity non-pure */
export function markAgentApiLink(host: Document, entry: HTMLElement, link: NonNullable<CommandItem['agentApiLink']>): void {
  // Why: on but unlinked tells false, as off does; the dot alone shows it (BGQA65 a).
  const pressed = link === 'linked' ? 'true' : 'false'
  entry.setAttribute('aria-pressed', pressed)
  entry.setAttribute('data-pressed', pressed)
  if (link !== 'unlinked') return
  const across = chromeScaledPx(NOT_STORED_AGENT_API_DOT_SIZES['S-647'])
  const at = `position:absolute;top:${-entranceBorderPx()}px;right:${-entranceBorderPx()}px;width:${across}px;height:${across}px;`
  const dot = made(host, 'span', `${at}border-radius:50%;background:${PAINT.caution};pointer-events:none;`)
  dot.setAttribute('data-agent-api-unlinked-dot', 'true')
  dot.setAttribute('aria-hidden', 'true')
  entry.style.position = 'relative'
  entry.append(dot)
}

/** @purity non-pure */
export function anchoredEntry(
  host: Document,
  item: CommandItem,
  anchors: Map<string, HTMLElement>,
  surface?: string,
): HTMLElement {
  const entry = commandEntry(host, item)
  anchors.set(anchorKey({ kind: 'icon', icon: item.icon }), entry)
  if (surface !== undefined) anchors.set(anchorKey({ kind: 'icon', icon: item.icon, surface }), entry)
  return entry
}

// Spec: IN-3
// Why: the renderer names the help's and the search panel's surface; a plain key would catch other parts.
/** @purity non-pure */
function keyedBySurfaceOnly(anchors: Map<string, HTMLElement>, surface: string): void {
  for (const [key, entry] of [...anchors]) {
    const icon = entry.getAttribute('data-icon')
    if (icon === null || key !== anchorKey({ kind: 'icon', icon })) continue
    anchors.delete(key)
    anchors.set(anchorKey({ kind: 'icon', icon, surface }), entry)
  }
}

/** @purity non-pure */
function drawnKeyedBySurface(
  anchorsOfPart: () => Map<string, HTMLElement>,
  surface: string,
  drawIt: (anchorsOf: () => Map<string, HTMLElement>) => void,
): void {
  const drawn: { anchors?: Map<string, HTMLElement> } = {}
  drawIt(() => (drawn.anchors = anchorsOfPart()))
  if (drawn.anchors !== undefined) keyedBySurfaceOnly(drawn.anchors, surface)
}

export interface ScreenSurfaceWiring {
  readonly host: Document
  readonly mount: Element
  readonly readClockMs: () => number
  readonly onAppHeaderHeightMeasured: (heightPx: number) => void
  // Spec: IMPS-1759, BO-1
  readonly startupAppHeaderItems?: AppHeaderItems
  readonly onTaskGroupControlsHeightMeasured?: (heightPx: number) => void
  readonly onCommandPaletteBandMeasured?: (bandPx: { readonly width: number; readonly height: number }) => void
  readonly holdFocusPropertyField?: (focus: (row: string) => boolean) => void
  readonly holdReadWatermarkUnlockAnswer?: (read: () => string) => void
  readonly onSearchWordTyped?: () => void
  // Spec: IMPS-2055, IMPS-2059
  readonly onTableRowsMoved?: () => void
  readonly isPressDraggedPast?: (at: { readonly x: number; readonly y: number }) => boolean
  // Why: on the wiring, not the seam: the focus and the settled filter changes are no member IF-9 lists.
  readonly holdWindowReaders?: (readers: WindowReaders) => void
  readonly readTheme: () => ScreenTheme
}

// Why: stacking comes from each element's z-index (markZOrder), not the order of the tree.
/** @purity non-pure */
// Spec: IMPS-1751, IMPS-1753
function screenLayersOf(host: Document) {
  const hoverSheet = host.createElement('style')
  hoverSheet.textContent = hoverCss()
  const layers = {
    hoverSheet,
    frameLayer: made(host, 'div', STYLE.layer),
    taskGroupPanel: part(host, 'div', ROLE.taskGroupPanel, STYLE.hidden),
    taskGroupTitleTree: part(host, 'div', ROLE.taskGroupTitleTree, STYLE.layer + STYLE.treeIsolation),
    taskGroupGrabCueLayer: part(host, 'div', ROLE.taskGroupGrabCues, STYLE.layer),
    propertiesPanel: part(host, 'div', ROLE.propertiesPanel, STYLE.hidden),
    dividerBandLayer: made(host, 'div', STYLE.layer),
    paletteLayer: made(host, 'div', STYLE.layer),
    searchPanelLayer: made(host, 'div', STYLE.layer),
    resourceListLayer: made(host, 'div', STYLE.layer),
    reportLayer: made(host, 'div', STYLE.layer),
    holidaySettingsLayer: made(host, 'div', STYLE.layer),
    scheduleFilterBarLayer: made(host, 'div', STYLE.layer),
    appHeader: part(host, 'div', ROLE.appHeader, appHeaderStyle()),
    // Why: (T-337) every open surface but Help, which JDG-666 gives its own layer (helpLayer, UZ-7).
    modalLayer: made(host, 'div', STYLE.layer),
    helpLayer: made(host, 'div', STYLE.layer),
    noticeLayer: part(host, 'div', ROLE.notices, STYLE.layer),
    confirmationLayer: made(host, 'div', STYLE.layer),
    tooltipLayer: part(host, 'div', ROLE.tooltips, STYLE.layer),
  }
  const rows: readonly (readonly [HTMLElement, string])[] = [
    [layers.tooltipLayer, 'UZ-2'],
    [layers.confirmationLayer, 'UZ-3'],
    [layers.noticeLayer, 'UZ-4'],
    [layers.paletteLayer, 'UZ-5'],
    [layers.searchPanelLayer, 'UZ-6'],
    [layers.resourceListLayer, 'UZ-6'],
    [layers.reportLayer, 'UZ-6'],
    [layers.holidaySettingsLayer, 'UZ-6'],
    [layers.modalLayer, 'UZ-13'],
    [layers.helpLayer, 'UZ-7'],
    [layers.appHeader, 'UZ-8'],
    [layers.scheduleFilterBarLayer, 'UZ-8'],
    [layers.dividerBandLayer, 'UZ-10'],
    [layers.taskGroupPanel, 'UZ-11'],
    [layers.taskGroupTitleTree, 'UZ-11'],
    [layers.taskGroupGrabCueLayer, 'UZ-11'],
    [layers.propertiesPanel, 'UZ-11'],
    [layers.frameLayer, 'UZ-12'],
  ]
  for (const [layer, row] of rows) markZOrder(layer, row)
  return layers
}

export const SCHEDULE_FILTER_BAR_ROLE = 'Filtered by Checks Bar'

const SCHEDULE_FILTER_ENTRY = 'IC-143'

// Spec: TV-11, U-32
// Why: the Schedule Canvas range the regions laid out, read off the table windows that carry it; undefined while
// no table window is out, and then no filter stands either.
/** @purity pure */
function tableWindowCanvasOf(view: ScreenView): ScreenRect | undefined {
  return (view.searchPanel ?? view.delayDiagnosticsReport ?? view.resourceList)?.canvas
}

// Spec: TV-11, U-32, U-67
// Why: under the band, the Schedule Canvas starts at the band's lower edge, so the panels start there too;
// placed at the header's lower edge, the band covers the panels' top edge and the head controls (DFC-3853).
/** @purity pure */
function scheduleCanvasTopPx(view: ScreenView, headerTopPx: number): number {
  const canvas = tableWindowCanvasOf(view)
  if ((view.scheduleFilterBar ?? null) === null || canvas === undefined) return headerTopPx
  return canvas.y
}

// Spec: TV-11, U-32, S-533, T-368
// Why: the Task Group Panel takes the frame's own rectangle, not its divider: a fixed width lays none (DFC-3857);
// the properties panel starts where the Schedule Canvas starts (scheduleCanvasTopPx), below the band while it stands.
/** @purity non-pure */
function placePanels(view: ScreenView, panels: { readonly taskGroupPanel: HTMLElement; readonly propertiesPanel: HTMLElement }, top: number): void {
  const { taskGroupPanel, propertiesPanel } = panels
  const titleBox = view.frame.taskGroupPanel
  taskGroupPanel.setAttribute(
    'style',
    (titleBox.width <= 0
      ? STYLE.hidden
      : STYLE.taskGroupPanel +
          `left:${titleBox.x}px;top:${titleBox.y}px;width:${titleBox.width}px;bottom:0;`) + zIndexStyle('UZ-11'),
  )
  if (view.propertiesPanel === null) {
    propertiesPanel.setAttribute('style', STYLE.hidden + zIndexStyle('UZ-11'))
    return
  }
  const propertiesEdge = panelEdge(view.frame, 'propertiesPanel')
  const place =
    propertiesEdge === null
      ? `right:0;top:${top}px;bottom:0;width:max-content;`
      : `left:${propertiesEdge.x}px;top:${top}px;right:0;bottom:0;`
  propertiesPanel.setAttribute('style', propertiesPanelStyle() + place + zIndexStyle('UZ-11'))
  // Why: a new panel width re-wraps the text fields and re-sizes the date entries, so each is fitted again (FR-006).
  fitPanelFields(propertiesPanel)
}

// Spec: TV-11, U-67, S-497, S-498
// Why: in the band the shell takes off the Schedule Canvas (TV-11); a filter stands only while its window is out.
/** @purity non-pure */
function scheduleFilterBarElements(host: Document, view: ScreenView): readonly HTMLElement[] {
  const bar = view.scheduleFilterBar ?? null
  const canvas = tableWindowCanvasOf(view)
  if (bar === null || canvas === undefined) return []
  const height = NOT_STORED_SCHEDULE_FILTER_BAR_SIZES['S-497']
  const band = made(host, 'div',
    `position:absolute;left:${canvas.x}px;top:${canvas.y - height}px;width:${canvas.width}px;height:${height}px;` +
    `box-sizing:border-box;display:flex;align-items:center;gap:1em;padding:0 0.5em;pointer-events:auto;` +
    `font-size:${NOT_STORED_SCHEDULE_FILTER_BAR_SIZES['S-498']}px;font-weight:normal;white-space:nowrap;overflow:hidden;` +
    `background:${PAINT.ground};color:${PAINT.ink};border-bottom:1px solid ${PAINT.rule};`)
  band.setAttribute('data-role', SCHEDULE_FILTER_BAR_ROLE)
  const text = made(host, 'span', '')
  text.textContent = bar.text
  const turnOff = made(host, 'button', `font:inherit;font-weight:normal;`)
  turnOff.setAttribute('type', 'button')
  turnOff.setAttribute('data-icon', SCHEDULE_FILTER_ENTRY)
  turnOff.textContent = bar.scheduleFilterOffLabel
  band.replaceChildren(text, turnOff)
  return [band]
}

/** @purity pure */
function toolWindowKeysOf(view: ScreenView): Readonly<Record<string, string>> {
  return {
    searchPanel: described(view.searchPanel),
    delayDiagnosticsReport: described(view.delayDiagnosticsReport ?? null),
    resourceList: described(view.resourceList ?? null),
    holidaySettings: described(view.holidaySettings ?? null),
  }
}

// Spec: RO-3, T-370, T-371
/** @purity pure */
function resourceListDrawnOf(view: NonNullable<ScreenView['resourceList']> | null): TableWindowView | null {
  return view === null ? null : { ...view, toolEntries: view.choiceEntries, jumpAt: NO_JUMP_COLUMN }
}

const NO_JUMP_COLUMN = -1

interface ToolWindowPainter {
  readonly answerAt: (asked: PointAsked) => ScreenPart | null
}

// Spec: WB-11, UZ-6, WC-11
// Why: the place in toolWindowsInOrder's list; the search panel carries no flag, so it is in front when another window is out and none is.
/** @purity pure */
function frontToolWindowOf(view: ScreenView): number | null {
  if (view.holidaySettings?.isInFront === true) return 3
  if (view.resourceList?.isInFront === true) return 1
  if (view.delayDiagnosticsReport?.isInFront === true) return 2
  const isOtherOut = (view.delayDiagnosticsReport ?? view.resourceList ?? view.holidaySettings ?? null) !== null
  return isOtherOut && view.searchPanel !== null && view.searchPanel !== undefined ? 0 : null
}

// Spec: WB-11, UZ-6, T-337
// Trap: never move the front window itself; a moved node drops the focus its search box took from the press.
/** @purity non-pure */
function toolWindowsInOrder(...windows: readonly (readonly [HTMLElement, ToolWindowPainter])[]) {
  let order = windows
  return {
    /** @purity non-pure */
    order(view: ScreenView): void {
      const front = frontToolWindowOf(view)
      const wanted = front === null ? undefined : windows[front]
      if (wanted === undefined || order[order.length - 1] === wanted) return
      order.slice(order.indexOf(wanted) + 1).forEach(([layer]) => layer.parentNode?.insertBefore(layer, wanted[0]))
      order = [...order.filter((one) => one !== wanted), wanted]
    },
    /** @purity semi-pure-mutable */
    answerAt: (asked: PointAsked): ScreenPart | null =>
      order.reduce<ScreenPart | null>((walked, [, painter]) => painter.answerAt({ ...asked, walked }), asked.walked),
  }
}

// Why: innermost carrier per key, outermost data-role for the part (T-109), but U-27 for MK-13.
/** @purity semi-pure-mutable */
function readScreenPartAttributes(first: Element | null, root: Element) {
  let node = first
  let entry: string | null = null, format: string | null = null, group: string | null = null
  let uid: string | null = null, panel: string | null = null, part: string | null = null
  let dismissKey: string | null = null, answer: string | null = null, axis: string | null = null
  let onImportReportDismiss = false, onGrabStrip = false
  while (node !== null && node !== root) {
    entry = entry ?? node.getAttribute('data-icon')
    format = format ?? node.getAttribute('data-format')
    group = group ?? node.getAttribute('data-group-id')
    uid = uid ?? node.getAttribute('data-uid')
    panel = panel ?? node.getAttribute('data-panel')
    dismissKey = dismissKey ?? node.getAttribute(NOTICE_DISMISS_KEY_ATTRIBUTE)
    answer = answer ?? node.getAttribute(CONFIRMATION_ANSWER_ATTRIBUTE)
    if (node.getAttribute(TASK_GROUP_GRAB_STRIP_MARK) !== null) onGrabStrip = true
    axis = axis ?? node.getAttribute(SCROLLBAR_AXIS_ATTRIBUTE)
    if (node.getAttribute(IMPORT_REPORT_DISMISS_ATTRIBUTE) !== null) onImportReportDismiss = true
    part = outerPartOf(part, node.getAttribute('data-role'))
    node = node.parentElement
  }
  return { isRootReached: node === root, part, entry, format, group, uid, panel, dismissKey, answer, onGrabStrip, axis, onImportReportDismiss }
}

/** @purity pure */
function screenViewKeysOf(
  view: ScreenView, surfaceModal: ScreenView['openModal'], helpModal: ScreenView['openModal'], propertiesPanel: string,
): Record<string, string> {
  return {
    ...frameKeysOf(view.frame),
    appHeaderItems: described(view.appHeaderItems),
    taskGroupPanel: described(taskGroupRowsOf(view.taskGroupPanel)),
    taskGroupGrabCues: described(taskGroupGrabCuesOf(view.taskGroupPanel)),
    propertiesPanel,
    commandPalette: described(view.commandPalette),
    openModal: described(surfaceModal),
    openModalAt: described(view.openModalAt),
    ...helpKeysOf(helpModal),
    notices: described(view.notices),
    confirmation: described(view.confirmation),
    ...toolWindowKeysOf(view),
    scheduleFilterBar: described([view.scheduleFilterBar ?? null, view.searchPanel?.canvas, view.delayDiagnosticsReport?.canvas, view.resourceList?.canvas]),
    tooltips: described(view.tooltips),
  }
}

// Spec: IF-9, PI-38
/** @purity non-pure */
export function domScreenSurface(wiring: ScreenSurfaceWiring): ScreenSurface {
  const { host, readClockMs, onAppHeaderHeightMeasured, readTheme } = wiring

  const root = made(host, 'div', STYLE.root + typefaceStyle() + themeStyle(readTheme()))
  root.setAttribute('data-unit', UNIT_ROW)
  const layers = screenLayersOf(host)
  const { frameLayer, taskGroupPanel, taskGroupTitleTree, propertiesPanel, dividerBandLayer, paletteLayer, searchPanelLayer } = layers
  const { appHeader, modalLayer, helpLayer, noticeLayer, confirmationLayer, tooltipLayer, reportLayer, resourceListLayer, holidaySettingsLayer } = layers

  const { openEveryTaskGroup, collapseEveryTaskGroup, openLevelZero, addTopTaskGroup, deleteEveryTaskGroup } =
    headEntryElements(host)
  const headFoldedTaskGroups = foldedTaskGroupCountElement(host, 0, headFoldedTaskGroupCountRight())
  // Why: the order they are added is the Tab order, so it follows the drawn run from left to right.
  const head = [collapseEveryTaskGroup, openLevelZero, openEveryTaskGroup, addTopTaskGroup, deleteEveryTaskGroup]
  taskGroupPanel.append(...head, headFoldedTaskGroups)
  const panels = { taskGroupPanel, propertiesPanel }

  root.append(...Object.values(layers))
  wiring.mount.append(root)

  const scaleMessageLayer = made(host, 'div', SCALE_MESSAGE_STYLE.layer)
  const readoutLayer = made(host, 'div', STYLE.layer)
  const dropCueLayer = made(host, 'div', STYLE.layer)
  const jumpRippleLayer = made(host, 'div', STYLE.layer)
  markZOrder(scaleMessageLayer, 'UZ-1')
  markZOrder(readoutLayer, 'UZ-1')
  markZOrder(dropCueLayer, 'UZ-1')
  markZOrder(jumpRippleLayer, 'UZ-12')
  root.append(jumpRippleLayer, dropCueLayer, scaleMessageLayer, readoutLayer)

  let lastKeys: Readonly<Record<string, string>> = {}
  let langShown = ''
  let headerHeightPx: number | null = null
  let headerPlacedPx: number | null = null
  let paletteBandPx = { width: 0, height: 0 }
  let paletteElementDrawn: HTMLElement | null = null
  let paletteBandDrawn: HTMLElement | null = null
  const { anchorsOf, anchorFor } = tooltipAnchorTable(root)

  // Spec: IMPS-1759, IMPS-1777, FT-3
  /** @purity non-pure */
  function settleHeaderHeight(heightPx: number): void {
    if (heightPx === headerHeightPx) return
    headerHeightPx = heightPx
    onAppHeaderHeightMeasured(heightPx)
  }

  // Spec: IMPS-1759, BO-1
  /** @purity non-pure */
  function settleStartupHeaderHeight(): void {
    if (wiring.startupAppHeaderItems !== undefined) {
      fillAppHeader(host, appHeader, wiring.startupAppHeaderItems, new Map())
    }
    settleHeaderHeight(appHeader.getBoundingClientRect().height)
  }

  // Spec: IMPS-1759, IMPS-2055, FT-3
  // Why: one watch for every cause (contents, the host's text size, the browser zoom, the window); the browser tells no text-size change.
  // Trap: the notice's borderBoxSize, never a read of the header: another notice in the same paint may already have written the page.
  /** @purity non-pure */
  function watchHeaderBox(): void {
    const Observer = (globalThis as { readonly ResizeObserver?: typeof ResizeObserver }).ResizeObserver
    if (Observer === undefined) return
    new Observer((entries) => {
      const box = entries[entries.length - 1]?.borderBoxSize?.[0]
      if (box !== undefined) settleHeaderHeight(box.blockSize)
    }).observe(appHeader, { box: 'border-box' })
  }

  /** @purity non-pure */
  function headerTopPx(): number {
    return headerHeightPx ?? 0
  }
  // Why: measured on a palette or frame change only, not per frame; the drawn rectangles are the
  // truth, since content decides the palette's width (S-135a note).
  /** @purity non-pure */
  function reportPaletteBand(): void {
    // Trap: from the palette's corner, not the band's own box; the palette's border sits above it.
    const corner = paletteElementDrawn?.getBoundingClientRect()
    const band = paletteBandDrawn?.getBoundingClientRect()
    const width = corner === undefined || band === undefined ? 0 : band.right - corner.left
    const height = corner === undefined || band === undefined ? 0 : band.bottom - corner.top
    if (width === paletteBandPx.width && height === paletteBandPx.height) return
    paletteBandPx = { width, height }
    wiring.onCommandPaletteBandMeasured?.(paletteBandPx)
  }

  const reportRowControlsHeight = taskGroupControlsHeightReporter(taskGroupTitleTree, readClockMs, wiring)
  watchTaskGroupLinkDrags(wiring)

  const help = helpWindowPainter(host, helpLayer)

  const searchPanel = searchPanelPainter(host, searchPanelLayer, () => wiring.onSearchWordTyped?.(), undefined, () => wiring.onTableRowsMoved?.())
  const report = searchPanelPainter(host, reportLayer, () => wiring.onSearchWordTyped?.(), REPORT_IDENTITY, () => wiring.onTableRowsMoved?.())

  const resourceList = searchPanelPainter(host, resourceListLayer, () => wiring.onSearchWordTyped?.(), RESOURCE_LIST_IDENTITY, () => wiring.onTableRowsMoved?.())

  // Why: read through closures, since fieldEditing is made after the painters.
  const holidaySettings = holidaySettingsWindowPainter(host, holidaySettingsLayer, {
    isFieldHeld: () => fieldEditing.isFieldHeld(),
    isHeldTextUntouched: () => fieldEditing.isHeldTextUntouched(),
    watchSurfaceFields: (drawn) => fieldEditing.watchSurfaceFields(drawn),
  })

  const tableWindows = toolWindowsInOrder(
    [searchPanelLayer, searchPanel],
    [resourceListLayer, resourceList],
    [reportLayer, report],
    [holidaySettingsLayer, holidaySettings],
  )

  // Why: a window that declines to redraw for a held field keeps its last key (drawnKeys), so it is drawn next frame.
  /** @purity non-pure */
  function drawTableWindows(view: ScreenView, changed: (name: string) => boolean, drawnKeys: Record<string, string>): void {
    const searchAnchors = (): Map<string, HTMLElement> => anchorsOf('searchPanel')
    drawnKeyedBySurface(searchAnchors, SEARCH_PANEL_SURFACE, (anchors) => searchPanel.draw(view.searchPanel, changed('searchPanel'), anchors))
    report.draw(view.delayDiagnosticsReport, changed('delayDiagnosticsReport'), () => anchorsOf('delayDiagnosticsReport'))
    resourceList.draw(resourceListDrawnOf(view.resourceList ?? null), changed('resourceList'), () => anchorsOf('resourceList'))
    const isHolidayDrawn = holidaySettings.draw(view.holidaySettings ?? null, changed('holidaySettings'), () => anchorsOf('holidaySettings'))
    if (!isHolidayDrawn) drawnKeys.holidaySettings = lastKeys.holidaySettings ?? ''
    if (changed('scheduleFilterBar')) layers.scheduleFilterBarLayer.replaceChildren(...scheduleFilterBarElements(host, view))
    tableWindows.order(view)
  }

  /** @purity non-pure */
  function redrawOpenModal(surfaceModal: ScreenView['openModal']): void {
    const drawnModal = surfaceModal === null ? null : modalElement(host, surfaceModal, anchorsOf('openModal'))
    modalLayer.replaceChildren(...(drawnModal === null ? [] : [drawnModal.element]))
    fieldEditing.holdWatermarkUnlock(drawnModal)
  }

  /** @purity non-pure */
  function drawHelp(helpModal: ScreenView['openModal'], isContentChanged: boolean): void {
    drawnKeyedBySurface(() => anchorsOf('helpModal'), HELP_MODAL_SURFACE, (anchors) => help.draw(helpModal, isContentChanged, anchors))
  }

  /** @purity non-pure */
  function drawTaskGroupGrabCues(panel: ScreenView['taskGroupPanel'], isChanged: boolean): void {
    if (isChanged) fillTaskGroupGrabCues(host, layers.taskGroupGrabCueLayer, taskGroupTitleTree, panel)
  }

  /** @purity non-pure */
  function showScreenView(view: ScreenView): void {
    fieldEditing.holdNoticeShowing(view.notices.length > 0)
    // Why: (T-337, JDG-666) Help has its own layer, also when it arrives as the open surface.
    const isHelpOpenModal = view.openModal !== null && view.openModal.surface === HELP_MODAL_SURFACE
    const surfaceModal = isHelpOpenModal ? null : view.openModal
    const helpModal = view.helpModal ?? (isHelpOpenModal ? view.openModal : null)
    const propertiesPanelKey = fieldEditing.panelKeyAfterCommits(propertiesPanelKeyOf(view.propertiesPanel))
    const keys = screenViewKeysOf(view, surfaceModal, helpModal, propertiesPanelKey)
    const changed = (name: string): boolean => keys[name] !== lastKeys[name]
    // Trap: record what was drawn, not keys: a part that declined to redraw would see no change
    // next frame and keep the old description after its control is let go.
    const drawnKeys: Record<string, string> = { ...keys }

    if (view.language !== langShown) {
      langShown = view.language
      root.setAttribute('lang', view.language)
    }

    // Trap: never read the header's height here; the box watch brings it (IMPS-2055).
    const isHeaderMoved = headerHeightPx !== headerPlacedPx
    headerPlacedPx = headerHeightPx
    if (changed('appHeaderItems')) {
      if (fieldEditing.isDocumentTitleOpen()) {
        drawnKeys.appHeaderItems = lastKeys.appHeaderItems ?? ''
      } else {
        fieldEditing.holdDocumentTitle(
          fillAppHeader(host, appHeader, view.appHeaderItems, anchorsOf('appHeaderItems')),
          view.appHeaderItems.documentTitle ?? '',
        )
      }
    }
    if (changed('frame')) {
      fillScreenFrame(host, frameLayer, dividerBandLayer, view.frame, anchorsOf('frame'))
      markFrame(root, taskGroupTitleTree, layers.taskGroupGrabCueLayer, view.frame)
    }
    drawTaskGroupGrabCues(view.taskGroupPanel, changed('taskGroupGrabCues'))
    if (changed('taskGroupPanel')) {
      fillTaskGroupTitleTree(host, taskGroupTitleTree, view.taskGroupPanel, anchorsOf('taskGroupPanel'))
      reportRowControlsHeight(taskGroupControlsMeasureKey(view, readTheme(), headerTopPx()))
      const taskGroupsTop = taskGroupsTopPx(view.taskGroupPanel)
      for (const corner of head) {
        if (taskGroupsTop === null) corner.removeAttribute('data-corner-band')
        else corner.setAttribute('data-corner-band', String(taskGroupsTop - scheduleCanvasTopPx(view, headerTopPx())))
      }
      markHeadEntries(
        { openEveryTaskGroup, collapseEveryTaskGroup, openLevelZero, addTopTaskGroup, deleteEveryTaskGroup },
        view.taskGroupPanel,
      )
      markFoldedTaskGroupCount(
        headFoldedTaskGroups,
        view.taskGroupPanel.foldedTaskGroupCount ?? 0,
        headFoldedTaskGroupCountRight(),
      )
    }
    if (changed('propertiesPanel') && view.propertiesPanel !== null) {
      markPropertiesPanel(propertiesPanel, view.propertiesPanel)
      // Trap: a held control: no redraw (loses the caret), no anchorsOf (empties the map).
      if (fieldEditing.isFieldHeld()) {
        drawnKeys.propertiesPanel = lastKeys.propertiesPanel ?? ''
      } else {
        fillPropertiesPanel(
          host,
          propertiesPanel,
          view.propertiesPanel,
          anchorsOf('propertiesPanel'),
          fieldEditing.typedControlsByTaskGroup,
        )
      }
    }
    if (view.propertiesPanel !== null) rewritePanelReadouts(propertiesPanel, view.propertiesPanel)
    if (changed('commandPalette')) {
      const palette = view.commandPalette
      const anchors = anchorsOf('commandPalette')
      paletteElementDrawn = palette === null ? null : paletteElement(host, palette, anchors)
      paletteBandDrawn =
        palette === null ? null : (anchors.get(anchorKey({ kind: 'icon', icon: PALETTE_GRAB_BAND_ENTRY })) ?? null)
      paletteLayer.replaceChildren(...(paletteElementDrawn === null ? [] : [paletteElementDrawn]))
    }
    if (changed('openModal')) redrawOpenModal(surfaceModal)
    placeOpenModal(modalLayer, view, changed)
    if (changed('helpModal') || changed('helpPlace')) drawHelp(helpModal, changed('helpModal'))
    drawTableWindows(view, changed, drawnKeys)
    if (changed('notices')) {
      noticeLayer.replaceChildren(...view.notices.map((one) => noticeElement(host, one)))
    }
    if (changed('confirmation')) {
      const asked = view.confirmation
      confirmationLayer.replaceChildren(
        ...(asked === null ? [] : [confirmationElement(host, asked)]),
      )
    }

    if (changed('framePlace') || changed('commandPalette')) reportPaletteBand()
    if (isHeaderMoved || changed('frame') || changed('propertiesPanel')) placePanels(view, panels, scheduleCanvasTopPx(view, headerTopPx()))
    if (isHeaderMoved || changed('notices')) {
      noticeLayer.setAttribute('style', STYLE.notices + `top:${headerTopPx()}px;` + zIndexStyle('UZ-4'))
    }

    if (changed('tooltips')) {
      tooltipLayer.replaceChildren(...view.tooltips.map((one) => tooltipElement(host, one, anchorFor)))
      keepTooltipsInside(tooltipLayer)
    }

    lastKeys = drawnKeys
    showUnpressableWords(host, scaleMessageLayer, { readout: readoutLayer, tips: tooltipLayer }, view)
    showDropCue(host, dropCueLayer, view.dropCue)
    showJumpRipple(host, jumpRippleLayer, view.jumpRipple, readTheme().isMonochrome === true)
    // Trap: shown synchronously, never inside a frame callback: a first paint that waits for one leaves a white screen until an input arrives.
    root.setAttribute('style', STYLE.rootShown + typefaceStyle() + themeStyle(readTheme()))
  }

  const fieldEditing = fieldEditingOf(host, propertiesPanel)

  // Spec: IF-9, GR-20, GR-21, IMPS-1750
  /** @purity semi-pure-mutable */
  function readScreenPartAt(x: number, y: number): ScreenPart | null {
    const ask = (host as Partial<Document>).elementFromPoint
    if (typeof ask !== 'function') return null

    const first: Element | null = ask.call(host, x, y)
    const { isRootReached, part, entry, format, group, uid, panel, dismissKey, answer, onGrabStrip, axis, onImportReportDismiss } =
      readScreenPartAttributes(first, root)
    if (!isRootReached || part === null) return windowsAnswerAt({ x, y, first, walked: hyperlinkMarkPartOf(first) })
    return windowsAnswerAt({ x, y, first, walked: closeOnlyTitledGrabOf(modalLayer, first, {
      part: part === ROLE.taskGroupTitleTree ? ROLE.taskGroupPanel : part,
      entry,
      format,
      taskGroupId: group,
      resourceUid: uid === null ? null : Number(uid),
      dividerPanel: panel === null ? null : (panel as ScreenPart['dividerPanel']),
      ...(onGrabStrip ? { isTaskGroupGrabStrip: true } : {}),
      ...(axis === null ? {} : { scrollbarAxis: axis as NonNullable<ScreenPart['scrollbarAxis']> }),
      noticeDismissKey: dismissKey,
      ...(answer === null ? {} : { confirmationAnswer: answer }),
      ...(onImportReportDismiss ? { isImportReportDismiss: true } : {}),
      ...noticeBoxOf(first), ...holidaySettingsTargetOf(first),
    }) })
  }

  /** @purity semi-pure-mutable */
  const windowsAnswerAt = (asked: PointAsked): ScreenPart | null => {
    const answered = tableWindows.answerAt(asked)
    return withPropertyLinkJump(help.answerAt({ ...asked, walked: answered }), asked.first)
  }

  // Trap: onAppHeaderHeightMeasured fires here, before this factory returns: the callback may not reach for the surface, and BO-1's regions must wait for it.
  settleStartupHeaderHeight()
  watchHeaderBox()

  wiring.holdFocusPropertyField?.((row) =>
    row === SEARCH_WORD_ROW ? searchPanel.focusWord() : fieldEditing.focusPropertyField(row),
  )

  wiring.holdReadWatermarkUnlockAnswer?.(fieldEditing.readWatermarkUnlockAnswer)
  // Spec: IN-4, RG-16
  // Why: keyed by WindowName, so the focused window the Esc rung closes first is a name screen-state knows.
  const windowLayers: Readonly<Record<WindowName, Element>> = {
    searchPanel: searchPanelLayer, delayDiagnosisReport: reportLayer, resourceList: resourceListLayer,
    holidaySettings: holidaySettingsLayer, helpModal: helpLayer,
  }
  wiring.holdWindowReaders?.(windowReadersOf(host, windowLayers, propertiesPanel, { search: searchPanel, report, resourceList, fields: fieldEditing }))

  // Why: focusPropertyField travels on the wiring: the IF-9 cell of table T-065 names exactly these.
  return {
    showScreenView,
    readFieldCommit: fieldEditing.readFieldCommit,
    readScreenPartAt,
    readFieldEditNotices: fieldEditing.readFieldEditNotices,
    takeSearchWord: searchPanel.takeWord,
  }
}

const SCALE_MESSAGE_MARK = 'data-scale-message'

// Spec: FR-039, SE-4, SE-5
// Trap: no data-role and pointer-events:none, so readScreenPartAt never answers it and a
// press lands on what lies under it; one element, rewritten in place, never stacked (SE-4).
/** @purity non-pure */
function showScaleMessage(host: Document, layer: HTMLElement, text: string | undefined): void {
  if (text === undefined) {
    if (layer.firstElementChild !== null) layer.replaceChildren()
    return
  }
  const shown = layer.firstElementChild
  if (shown !== null) {
    if (shown.textContent !== text) shown.textContent = text
    return
  }
  const box = made(host, 'div', SCALE_MESSAGE_STYLE.box)
  box.setAttribute(SCALE_MESSAGE_MARK, '')
  box.textContent = text
  layer.append(box)
}

// Spec: SE-5, DC-3, CU-3, DC-9, EZ-6
/** @purity non-pure */
function showUnpressableWords(
  host: Document,
  scaleMessageLayer: HTMLElement,
  pointLayers: { readonly readout: HTMLElement; readonly tips: HTMLElement },
  view: ScreenView,
): void {
  showScaleMessage(host, scaleMessageLayer, view.scaleMessage)
  const label = view.guideCursorLabel
  showPointTip(host, pointLayers.readout, view.dualCursorReadout ?? (label === undefined ? undefined : { lines: [label.text], at: label.at }), pointLayers.tips)
}

// Spec: OP-17, U-68, S-214, S-553
/** @purity pure */
function dropCueStyle(area: ScreenRect): string {
  return (
    'position:absolute;box-sizing:border-box;pointer-events:none;' +
    'display:flex;align-items:center;justify-content:center;' +
    `left:${area.x}px;top:${area.y}px;width:${area.width}px;height:${area.height}px;` +
    `background:${stateGround(PAINT.dropCue, 'S-214')};` +
    `border:${NOT_STORED_DROP_CUE_SIZES['S-553']}px solid ${PAINT.dropCue};`
  )
}

const DROP_CUE_WORDS_STYLE =
  `padding:0.5em 0.75em;background:${PAINT.ground};color:${PAINT.ink};` +
  `border:1px solid ${PAINT.rule};pointer-events:none;`

// Spec: OP-17, U-68, UZ-1
// Trap: pointer-events:none on every part, so a drop still lands on the window (OP-2) and no press is taken.
/** @purity non-pure */
function showDropCue(host: Document, layer: HTMLElement, cue: ScreenView['dropCue']): void {
  if (cue === undefined) {
    if (layer.firstElementChild !== null) layer.replaceChildren()
    return
  }
  const box = layer.firstElementChild ?? layer.appendChild(part(host, 'div', ROLE.dropCue, ''))
  const style = dropCueStyle(cue.area)
  if (box.getAttribute('style') !== style) box.setAttribute('style', style)
  const words = box.firstElementChild ?? box.appendChild(made(host, 'span', DROP_CUE_WORDS_STYLE))
  if (words.textContent !== cue.text) words.textContent = cue.text
}

const JUMP_RIPPLE_ROLE = 'Jump Ripple'

const LANDING_ATTRIBUTE = 'data-landing'

const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)'

// Spec: SJ-10, U-50
/** @purity pure */
function rippleClipStyle(within: ScreenRect): string {
  return (
    'position:absolute;overflow:hidden;pointer-events:none;' +
    `left:${within.x}px;top:${within.y}px;width:${within.width}px;height:${within.height}px;`
  )
}

// Spec: SJ-10, S-556, S-588, FR-041
// Why: an outline from the ring's inner edge (corner S-588 less half a line), so the offset alone spreads it;
// in monochrome a double outline of S-556's width is the ring's two lines, the outer and inner thirds.
/** @purity pure */
function rippleStyle(ripple: NonNullable<ScreenView['jumpRipple']>, isMonochrome: boolean): string {
  const { inner, within } = ripple
  const corner = Math.max(0, NOT_STORED_JUMP_LANDING_RIPPLE['S-588'] - ripple.lineWidth / 2)
  return (
    'position:absolute;box-sizing:border-box;pointer-events:none;' +
    `left:${inner.x - within.x}px;top:${inner.y - within.y}px;width:${inner.width}px;height:${inner.height}px;` +
    `border-radius:${corner}px;` +
    `outline:${ripple.lineWidth}px ${isMonochrome ? 'double' : 'solid'} ${PAINT.jumpLanding};`
  )
}

// Spec: SJ-10, S-557, S-558, S-559
// Trap: the host animates it and it is dropped when done: no frame is asked, and the SVG rebuilt each frame never restarts it.
/** @purity non-pure */
function startJumpRipple(
  host: Document, layer: HTMLElement, ripple: NonNullable<ScreenView['jumpRipple']>, isMonochrome: boolean,
): void {
  const clip = made(host, 'div', rippleClipStyle(ripple.within))
  const ring = part(host, 'div', JUMP_RIPPLE_ROLE, rippleStyle(ripple, isMonochrome))
  if (host.defaultView?.matchMedia?.(REDUCED_MOTION_QUERY).matches === true || typeof ring.animate !== 'function') return
  clip.append(ring)
  layer.append(clip)
  const run = ring.animate(
    [{ outlineOffset: '0px', opacity: 1 }, { outlineOffset: `${NOT_STORED_JUMP_LANDING_RIPPLE['S-559']}px`, opacity: 0 }],
    { duration: NOT_STORED_JUMP_LANDING_RIPPLE['S-558'], iterations: NOT_STORED_JUMP_LANDING_RIPPLE['S-557'] },
  )
  run.onfinish = () => clip.remove()
}

// Spec: SJ-10, EL-17, UZ-12
/** @purity non-pure */
function showJumpRipple(host: Document, layer: HTMLElement, ripple: ScreenView['jumpRipple'], isMonochrome: boolean): void {
  if (ripple === undefined) {
    if (layer.hasAttribute(LANDING_ATTRIBUTE)) layer.replaceChildren()
    layer.removeAttribute(LANDING_ATTRIBUTE)
    return
  }
  const landing = String(ripple.landing)
  if (layer.getAttribute(LANDING_ATTRIBUTE) !== landing) {
    layer.setAttribute(LANDING_ATTRIBUTE, landing)
    layer.replaceChildren()
    startJumpRipple(host, layer, ripple, isMonochrome)
    return
  }
  const clip = layer.firstElementChild
  const clipStyle = rippleClipStyle(ripple.within)
  if (clip !== null && clip.getAttribute('style') !== clipStyle) clip.setAttribute('style', clipStyle)
  const ring = clip?.firstElementChild ?? null
  const ringStyle = rippleStyle(ripple, isMonochrome)
  if (ring !== null && ring.getAttribute('style') !== ringStyle) ring.setAttribute('style', ringStyle)
}

// Why: T-260 leaves the place and the look open; this follows CR-411 question 3's recommendation,
// an upper-middle box that takes no press.
const SCALE_MESSAGE_STYLE = {
  layer:
    'position:absolute;left:0;right:0;top:33%;pointer-events:none;' +
    'display:flex;justify-content:center;',
  box:
    `padding:0.25em 0.75em;background:${PAINT.ground};color:${PAINT.ink};` +
    `border:1px solid ${PAINT.rule};box-shadow:0 2px 8px ${PAINT.shadow};` +
    'font-size:1.5em;pointer-events:none;',
} as const

// <generated -- do not edit by hand>
// Single source of truth:
//   docs/spec/_source/settings.json (tables T-206 and T-236)
// Rebuild: npm run gen   ||   npm run gen:check fails on drift.
// Spec: T-206
export const NOT_STORED_ICON_SIZES: {
  readonly 'S-138': number
  readonly 'S-141': number
  readonly 'S-237': number
  readonly 'S-243': number
} = {
  'S-138': 16,
  'S-141': 4,
  'S-237': 1,
  'S-243': 1,
}

// Spec: T-206
const NOT_STORED_AGENT_API_DOT_SIZES: {
  readonly 'S-647': number
} = {
  'S-647': 6,
}

// Spec: T-206
export const NOT_STORED_TASK_GROUP_GRAB_STRIP_SIZES: {
  readonly 'S-218': number
} = {
  'S-218': 4,
}

// Spec: T-206
export const NOT_STORED_TASK_GROUP_BAND_SIZES: {
  readonly 'S-213': number
} = {
  'S-213': 3,
}

// Spec: T-206
export const NOT_STORED_TASK_GROUP_GRAB_COPY_SIZES: {
  readonly 'S-599': number
} = {
  'S-599': 8,
}

// Spec: T-206
export const NOT_STORED_TASK_GROUP_DROP_RING_SIZES: {
  readonly 'S-620': number
} = {
  'S-620': 12,
}

// Spec: T-206
export const NOT_STORED_TASK_GROUP_CONTROL_EDGE_SIZES: {
  readonly 'S-313': number
} = {
  'S-313': 4,
}

// Spec: T-206
const NOT_STORED_STATE_GROUND_PERCENTS: {
  readonly 'S-214': number
  readonly 'S-215': number
} = {
  'S-214': 9,
  'S-215': 12,
}

// Spec: T-206
export const NOT_STORED_HELP_SIZES: {
  readonly 'S-201': number
  readonly 'S-202': number
  readonly 'S-203': number
  readonly 'S-204': number
  readonly 'S-334': number
  readonly 'S-339': number
  readonly 'S-340': number
  readonly 'S-436': number
  readonly 'S-437': number
  readonly 'S-457': number
  readonly 'S-458': number
  readonly 'S-460': number
  readonly 'S-423': number
  readonly 'S-424': number
  readonly 'S-426': number
  readonly 'S-459': string
  readonly 'S-621': number
  readonly 'S-622': number
} = {
  'S-201': 0.95,
  'S-202': 4,
  'S-203': 0.75,
  'S-204': 0.875,
  'S-334': 0.4375,
  'S-339': 8,
  'S-340': 10,
  'S-436': 1.0,
  'S-437': 1,
  'S-457': 0.5,
  'S-458': 18,
  'S-460': 24,
  'S-423': 360,
  'S-424': 160,
  'S-426': 6,
  'S-459': 'https://github.com/GoodRelax/gr-scheduler',
  'S-621': 40,
  'S-622': 10,
}

// Spec: T-206
export const NOT_STORED_HOLIDAY_SETTINGS_LIST_SIZES: {
  readonly 'S-240': number
  readonly 'S-241': number
} = {
  'S-240': 0.75,
  'S-241': 1,
}

// Spec: T-206
export const NOT_STORED_WHEEL_UNITS: {
  readonly 'S-514': number
  readonly 'S-515': number
  readonly 'S-516': number
} = {
  'S-514': 40,
  'S-515': 100,
  'S-516': 3,
}

// Spec: T-206
export const NOT_STORED_EXPORT_CHOOSER_SIZES: {
  readonly 'S-517': number
} = {
  'S-517': 1.75,
}

// Spec: T-206
const NOT_STORED_DROP_CUE_SIZES: {
  readonly 'S-553': number
} = {
  'S-553': 3,
}

// Spec: T-206
const NOT_STORED_JUMP_LANDING_RIPPLE: {
  readonly 'S-557': number
  readonly 'S-558': number
  readonly 'S-559': number
  readonly 'S-588': number
} = {
  'S-557': 2,
  'S-558': 600,
  'S-559': 16,
  'S-588': 2,
}

// Spec: T-206
export const NOT_STORED_SEARCH_PANEL_SIZES: {
  readonly 'S-421': number
  readonly 'S-422': number
  readonly 'S-465': number
  readonly 'S-466': number
  readonly 'S-467': number
  readonly 'S-471': number
  readonly 'S-472': number
  readonly 'S-473': number
  readonly 'S-496': number
  readonly 'S-476': number
  readonly 'S-478': number
  readonly 'S-481': number
  readonly 'S-549': number
  readonly 'S-552': number
} = {
  'S-421': 0.5,
  'S-422': 0.5,
  'S-465': 6,
  'S-466': 250,
  'S-467': 190,
  'S-471': 380,
  'S-472': 300,
  'S-473': 240,
  'S-496': 28,
  'S-476': 190,
  'S-478': 250,
  'S-481': 380,
  'S-549': 190,
  'S-552': 380,
}

// Spec: T-206
export const NOT_STORED_RE_DIAGNOSE_WEIGHT: {
  readonly 'S-623': number
} = {
  'S-623': 700,
}

// Spec: SV-18, RW-9, T-206
export const SEARCH_COLUMN_WIDTH_ROWS: {
  readonly [column: string]: keyof typeof NOT_STORED_SEARCH_PANEL_SIZES
} = {
  'SQ-1': 'S-466',
  'SQ-2': 'S-467',
  'SQ-6': 'S-471',
  'SQ-7': 'S-472',
  'SQ-8': 'S-473',
  'SQ-10': 'S-496',
  'DT-8': 'S-496',
  'RQ-1': 'S-496',
  'DT-2': 'S-476',
  'DT-4': 'S-478',
  'DT-7': 'S-481',
  'RQ-2': 'S-549',
  'RQ-5': 'S-552',
}

// Spec: T-333, FR-151
export const NOT_STORED_SEARCH_PANEL_FONT_SIZES: {
  readonly 'S-430': number
  readonly 'S-431': number
  readonly 'S-432': number
} = {
  'S-430': 9,
  'S-431': 10,
  'S-432': 12,
}

// Spec: T-206
const NOT_STORED_SCHEDULE_FILTER_BAR_SIZES: {
  readonly 'S-497': number
  readonly 'S-498': number
} = {
  'S-497': 24,
  'S-498': 12,
}

// Spec: T-206
export const NOT_STORED_PALETTE_GROUP_RULE_SIZES: {
  readonly 'S-143': readonly [number, number]
} = {
  'S-143': [1, 6],
}

// Spec: T-206
export const NOT_STORED_PALETTE_ROW_CAP: {
  readonly 'S-488': number
} = {
  'S-488': 11,
}

// Spec: T-206
export const NOT_STORED_ARMED_LABEL_SIZES: {
  readonly 'S-489': number
} = {
  'S-489': 12,
}

// Spec: T-206
export const NOT_STORED_PROPERTY_FIELD_SIZES: {
  readonly 'S-186': number
  readonly 'S-187': number
  readonly 'S-188': readonly [number, number]
  readonly 'S-189': number
  readonly 'S-190': number
  readonly 'S-191': number
  readonly 'S-192': readonly [number, number]
  readonly 'S-193': number
  readonly 'S-197': number
  readonly 'S-198': number
  readonly 'S-335': number
  readonly 'S-338': number
  readonly 'S-368': number
  readonly 'S-530': number
  readonly 'S-531': number
  readonly 'S-607': number
} = {
  'S-186': 17,
  'S-187': 16,
  'S-188': [14, 3],
  'S-189': 42,
  'S-190': 6,
  'S-191': 2,
  'S-192': [6, 8],
  'S-193': 2,
  'S-197': 0.56,
  'S-198': 0.90,
  'S-335': 2,
  'S-338': 5,
  'S-368': 5,
  'S-530': 2,
  'S-531': 1,
  'S-607': 8,
}

// Spec: T-206
export const NOT_STORED_CONFIRMATION_RULE_SIZES: {
  readonly 'S-242': number
} = {
  'S-242': 1,
}

// Spec: T-206
export const NOT_STORED_DOCUMENT_TITLE_SIZES: {
  readonly 'S-225': number
  readonly 'S-226': number
  readonly 'S-461': number
  readonly 'S-462': number
  readonly 'S-463': number
  readonly 'S-490': number
  readonly 'S-491': number
  readonly 'S-492': number
} = {
  'S-225': 20,
  'S-226': 12,
  'S-461': 0.05,
  'S-462': 1.92,
  'S-463': 700,
  'S-490': 16.5,
  'S-491': 18,
  'S-492': 1,
}

// Spec: T-206
const NOT_STORED_CHROME_SCALE: {
  readonly 'S-235': number
} = {
  'S-235': 0.6667,
}

// Spec: T-206
const NOT_STORED_TYPEFACES: {
  readonly 'S-246': string
} = {
  'S-246': '"Yu Gothic UI", "Yu Gothic", YuGothic, "BIZ UDPGothic", sans-serif',
}

// Spec: T-236, S-73
export const SCREEN_COLORS: {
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
  'S-231': { light: 'hsl(H 14% 82%)', dark: 'hsl(H 12% 28%)', isFollowingHue: true },
  'S-151': { light: 'hsl(H 59% 32%)', dark: 'hsl(H 62% 68%)', isFollowingHue: true },
  'S-152': { light: '#1f7a3d', dark: '#6fc98d', isFollowingHue: false },
  'S-183': { light: '#1f7a3d', dark: '#6fc98d', isFollowingHue: false },
  'S-153': { light: '#a8600f', dark: '#e0a353', isFollowingHue: false },
  'S-154': { light: '#a02b2b', dark: '#e07a7a', isFollowingHue: false },
  'S-170': { light: 'rgba(0,0,0,0.28)', dark: 'rgba(0,0,0,0.6)', isFollowingHue: false },
  'S-336': { light: '#ffffff', dark: '#ffffff', isFollowingHue: false },
  'S-337': { light: '#c0c0c0', dark: '#c0c0c0', isFollowingHue: false },
  'S-464': { light: '#5b6068', dark: '#9aa1ab', isFollowingHue: false },
  'S-493': { light: 'hsl(H 14% 87%)', dark: 'hsl(H 12% 23%)', isFollowingHue: true },
  'S-165': { light: 'hsl(H 34% 88%)', dark: 'hsl(H 16% 28%)', isFollowingHue: true },
  'S-503': { light: '#214b82', dark: '#7ba7e0', isFollowingHue: false },
  'S-161': { light: '#16181d', dark: '#e8eaee', isFollowingHue: false },
  'S-162': { light: '#ffffff', dark: 'hsl(H 12% 9%)', isFollowingHue: true },
  'S-326': { light: '#ffd400', dark: '#e6c229', isFollowingHue: false },
  'S-327': { light: '#16181d', dark: '#16181d', isFollowingHue: false },
  'S-385': { light: '#feda76', dark: '#e6d947', isFollowingHue: false },
  'S-386': { light: '#16181d', dark: '#16181d', isFollowingHue: false },
  'S-387': { light: '#ff8f8f', dark: '#f34949', isFollowingHue: false },
  'S-388': { light: '#16181d', dark: '#16181d', isFollowingHue: false },
  'S-389': { light: '#9673d3', dark: '#b697ed', isFollowingHue: false },
  'S-390': { light: '#16181d', dark: '#16181d', isFollowingHue: false },
  'S-543': { light: '#a02b2b', dark: '#e07a7a', isFollowingHue: false },
  'S-544': { light: '#ffffff', dark: '#ffffff', isFollowingHue: false },
  'S-573': { light: '#07695a', dark: '#4fd1b5', isFollowingHue: false },
  'S-587': { light: '#b31959', dark: '#f283b1', isFollowingHue: false },
  'S-641': { light: '#fff8c5', dark: '#4a3b00', isFollowingHue: false },
  'S-642': { light: '#d4a72c', dark: '#8a6d00', isFollowingHue: false },
  'S-643': { light: '#5b6068', dark: '#d9c98a', isFollowingHue: false },
}
// </generated>
