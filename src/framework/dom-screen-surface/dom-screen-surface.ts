// File: DomScreenSurface: public entry of this folder.
// @unit      UF-71   (docs/spec/05-07-design.md, table T-075)
// @component DomScreenSurface, layer Framework (table T-062)
// @purity    non-pure
// @publishes table T-064 row PI-38

import type {
  CommandItem,
  ScreenFrame,
  ScreenPart,
  ScreenSurface,
  ScreenView,
  TooltipAnchor,
} from '../../adapter/screen-renderer/screen-renderer'
import { UI_PART_NAMES, type WindowName } from '../../adapter/screen-renderer/screen-renderer'
export { TABBED_BUTTON_HANDS } from './assignee-choice-drawing'
import { WINDOW_GRAB_ATTRIBUTE, differenceReviewSpaceOf, drawnKeepingTabbedButton, openModalContentOf, placeOpenModal, tableWindowCanvasOf, takeOverReviewBox, windowReadersOf, type PointAsked, type WindowReaders } from './window-frame-drawing'
export type { WindowReaders } from './window-frame-drawing'
import type { ScreenRect } from '../../entity/layout-engine/screen-regions/screen-regions'
import iconGlyphs from './icon-glyphs.json'
import {
  fillCappedAppHeader,
  fillScreenFrame,
  horizontalScrollbar,
  panelEdge,
  startupAppHeaderHeightPx,
  watchAppHeaderHeight,
} from './screen-frame-drawing'
import { appHeaderStyle, markSurfaceStanding } from './app-header-drawing'
import { confirmationElement, notificationElement } from './notifications-drawing'
import { fillCommandPalette, paletteBandWatch, type PaletteOpeningJudge } from './command-palette-drawing'
import { fieldEditingOf, fieldMarksOf } from './field-editing'
import type { TextLimitHands } from './text-limit-guard'
import {
  hyperlinkMarkPartOf,
  keepTooltipsInside,
  tableCellTooltips,
  tooltipAnchorTable,
  tooltipElement,
  tooltipMarksOf,
} from './tooltips-drawing'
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
  headEntriesInRunOrder,
  headEntryElements,
  headFoldedTaskGroupCountPlace,
  markFoldedTaskGroupCount,
  markHeadEntries,
  taskGroupControlsHeightWatch, watchTaskGroupLinkDrags,
  taskGroupGrabCuesOf, taskGroupTitleTreeHoldsOf,
  taskGroupRowsOf,
  taskGroupsTopPx,
} from './task-group-panel-drawing'
import { ROW_ENTRY_ATTRIBUTE, helpWindowPainter, modalElement } from './open-modals-drawing'
import { HOLIDAY_SETTINGS_TARGET_ATTRIBUTE, holidaySettingsWindowPainter } from './holiday-settings-drawing'
import { SEARCH_WORD_ROW, pinningHeldWhile, searchWindowPainter, type TableWindowIdentity, type TableWindowView } from './search-window-drawing'
import {
  glyphStyle,
  entryStyle,
  entryFaintStyle,
  type EntranceStateRow,
  entranceStateFill,
  STATE_FILLED_ATTRIBUTE,
  entranceBorderPx,
  PAINT,
  type ScreenTheme,
  hoverCss,
  STYLE,
  markZOrder,
  zIndexStyle,
  TASK_GROUP_GRAB_STRIP_MARK,
  SCROLLBAR_AXIS_ATTRIBUTE,
  themeStyle,
  SCALE_MESSAGE_STYLE,
} from './shared-styles-drawing'
export {
  PAINT, entranceGapPx, entranceBorderPx, entranceOuterWidthPx, entranceOuterHeightPx, appendAssignment, entryStyle,
  entryFaintStyle, entranceStateFill, STYLE, themeStyle, pageGroundStyle, TASK_GROUP_GRAB_STRIP_MARK,
  SCROLLBAR_AXIS_ATTRIBUTE, SCREEN_Z_ORDER_ATTRIBUTE, SCREEN_Z_ORDER, STATE_FILLED_ATTRIBUTE, showPointerShapeOver,
} from './shared-styles-drawing'
export type { ScreenTheme } from './shared-styles-drawing'
import {
  showUnpressableWords,
  showDropCue,
  showJumpRipple,
  rippleClipStyle,
  JUMP_RIPPLE_ROLE,
  REDUCED_MOTION_QUERY,
} from './transient-cues-drawing'

export const UNIT_ROW = 'UF-71'

const HELP_WINDOW_SURFACE = 'Help Window'

const SEARCH_WINDOW_SURFACE = 'Search Window'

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
  taskGroupButtons: 'Task Group Buttons',
  pinButton: 'Pin Button',
  propertiesPanel: 'Properties Panel',
  commandPalette: UI_PART_NAMES['U-26'],
  paletteGroups: 'Palette Groups',
  paletteCommands: 'Palette Commands',
  notifications: 'Notification Area',
  confirmation: 'Confirmation Message',
  tooltips: 'Tooltip',
  dropCue: 'Drop Cue',
  taskGroupDropLine: 'Drop Line',
  taskGroupGrabCopy: 'Drag Copy',
  taskGroupGrabCues: 'Interaction Cues',
} as const

export const HOST_ENTER = 'Enter'

export const NOTIFICATION_DISMISS_KEY_ATTRIBUTE = 'data-notification'

export const CONFIRMATION_ANSWER_ATTRIBUTE = 'data-confirmation-answer'

export const IMPORT_REPORT_DISMISS_ATTRIBUTE = 'data-import-report-dismiss'

export const REPORT_REASON_ATTRIBUTE = 'data-report-reason'

export const SEPARATE_NOTE_ATTRIBUTE = 'data-separate-note'

export const ORIGIN_MATCH_NOTE_ATTRIBUTE = 'data-origin-match-note'

export const NOTIFICATION_BOX_ATTRIBUTE = 'data-notification-box'

export const NOTIFICATION_BOX_REASON_SEPARATOR = ' '

// Spec: IF-9, WC-2, WC-4, WC-8
/** @purity semi-pure-mutable */
function holidaySettingsTargetOf(first: Element | null): Pick<ScreenPart, 'holidaySettingsTarget'> {
  const target = first?.closest(`[${HOLIDAY_SETTINGS_TARGET_ATTRIBUTE}]`)?.getAttribute(HOLIDAY_SETTINGS_TARGET_ATTRIBUTE)
  return target === undefined || target === null ? {} : { holidaySettingsTarget: target }
}

// Spec: NT-2, IF-9
/** @purity semi-pure-mutable */
function notificationBoxOf(first: Element | null): Pick<ScreenPart, 'notificationBoxReasons'> {
  const box = first?.closest(`[${NOTIFICATION_BOX_ATTRIBUTE}]`)?.getAttribute(NOTIFICATION_BOX_ATTRIBUTE)
  return box === undefined || box === null ? {} : { notificationBoxReasons: box.split(NOTIFICATION_BOX_REASON_SEPARATOR) }
}

/** @purity pure */
export function stateGround(paint: string, depthTaskGroup: 'S-214' | 'S-215'): string {
  // Why: color-mix, not opacity, which would slope the task group's name and controls with the ground.
  return `color-mix(in srgb, ${paint} ${NOT_STORED_STATE_GROUND_PERCENTS[depthTaskGroup]}%, transparent)`
}

// Spec: FR-029, FR-051, FR-053, IMPS-1105, DS-6, IMPS-1775, IMPS-1776, IMPS-1851, IMPS-1852
/** @purity pure */
export function chromeScaledPx(px: number): number {
  return px * NOT_STORED_CHROME_SCALE['S-235']
}

// Spec: IMPS-1215, IMPS-1216
/** @purity pure */
export function typefaceStyle(): string {
  return `font-family:${NOT_STORED_TYPEFACES['S-246']};`
}

// Trap: here, not in the drawing file (HF-15): the hover sheet reads it at load, where the import cycle sees undefined.
export const TASK_GROUP_CARRIED_MARK = 'data-task-group-carried'

const TASK_GROUP_TREE_NOT_CARRIED = `[data-unit="${UNIT_ROW}"] [${TASK_GROUP_CARRIED_MARK}="false"]`

export const TASK_GROUP_CONTROL_SHOWN_CSS =
  `[data-unit="${UNIT_ROW}"] [data-role="${ROLE.taskGroupButtons}"],` +
  `[data-unit="${UNIT_ROW}"] [data-role="${ROLE.pinButton}"],` +
  `[data-unit="${UNIT_ROW}"] [${TASK_GROUP_CONTROL_GROUND_MARK}],` +
  `[data-unit="${UNIT_ROW}"] [data-icon="${ADD_CHILD_ROW_ENTRY}"],` +
  `[data-unit="${UNIT_ROW}"] [data-icon="${DELETE_ROW_ENTRY}"]` +
  '{visibility:hidden;}' +
  `${TASK_GROUP_TREE_NOT_CARRIED} [data-group-id]:hover [data-role="${ROLE.taskGroupButtons}"],` +
  `${TASK_GROUP_TREE_NOT_CARRIED} [data-group-id]:hover [data-role="${ROLE.pinButton}"],` +
  `${TASK_GROUP_TREE_NOT_CARRIED} [data-group-id]:hover [${TASK_GROUP_CONTROL_GROUND_MARK}],` +
  `${TASK_GROUP_TREE_NOT_CARRIED} [data-group-id]:hover [data-icon="${ADD_CHILD_ROW_ENTRY}"],` +
  `${TASK_GROUP_TREE_NOT_CARRIED} [data-group-id]:hover [data-icon="${DELETE_ROW_ENTRY}"]` +
  '{visibility:visible;}' +
  // Why: task groups paint in tree order, so a later task group covers a hanging group and takes its pointer.
  `${TASK_GROUP_TREE_NOT_CARRIED} > [data-group-id]:hover` +
  '{z-index:1;}'

const PALETTE_FAINTNESS = '0.6'

export const PALETTE_FAINT_CSS =
  `[data-unit="${UNIT_ROW}"] [data-role="${ROLE.commandPalette}"]:not(:hover)` +
  `{opacity:${PALETTE_FAINTNESS};}`

export const POINTER_SHAPE_ATTRIBUTE = 'data-pointer-shape-shown'

export const POINTER_SHAPE_CSS = `[${POINTER_SHAPE_ATTRIBUTE}] [data-unit="${UNIT_ROW}"] *{cursor:inherit !important;}`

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
function helpKeysOf(helpWindow: ScreenView['openModal']): { readonly helpWindow: string; readonly helpPlace: string } {
  if (helpWindow === null) return { helpWindow: described(null), helpPlace: described(null) }
  const place = 'place' in helpWindow ? helpWindow.place : null
  return { helpWindow: described({ ...helpWindow, place: undefined }), helpPlace: described(place) }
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
  readonly onAppHeaderHeightMeasured: (heightPx: number) => void
  readonly appHeaderMaxHeightPx?: number
  // Spec: RW-21, S-124
  readonly iconHintDelayMs?: number
  readonly onTaskGroupControlsHeightMeasured?: (heightPx: number) => void
  readonly onCommandPaletteBandMeasured?: (bandPx: { readonly width: number; readonly height: number }) => void
  readonly judgePaletteOpening?: PaletteOpeningJudge
  readonly holdFocusPropertyField?: (focus: (row: string) => boolean) => void
  readonly holdReadWatermarkUnlockAnswer?: (read: () => string) => void
  readonly onSearchWordTyped?: () => void
  // Spec: IMPS-2055, IMPS-2059
  readonly onTableRowsMoved?: () => void
  readonly isPressDraggedPast?: (at: { readonly x: number; readonly y: number }) => boolean
  // Spec: GR-28, SV-20
  readonly isColumnBorderHeld?: () => boolean
  // Why: on the wiring, not the seam: the focus and the settled filter changes are no member IF-9 lists.
  readonly holdWindowReaders?: (readers: WindowReaders) => void
  readonly readTheme: () => ScreenTheme
  // Spec: IMPS-2222
  readonly textLimits?: TextLimitHands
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
    searchWindowLayer: made(host, 'div', STYLE.layer),
    resourceListLayer: made(host, 'div', STYLE.layer),
    reportLayer: made(host, 'div', STYLE.layer),
    holidaySettingsLayer: made(host, 'div', STYLE.layer),
    scheduleFilterBarLayer: made(host, 'div', STYLE.layer),
    appHeader: part(host, 'div', ROLE.appHeader, appHeaderStyle()),
    // Why: (T-337) every open surface but Help, which JDG-666 gives its own layer (helpLayer, UZ-7).
    modalLayer: made(host, 'div', STYLE.layer),
    helpLayer: made(host, 'div', STYLE.layer),
    notificationLayer: part(host, 'div', ROLE.notifications, STYLE.layer),
    confirmationLayer: made(host, 'div', STYLE.layer),
    cellTooltipLayer: made(host, 'div', STYLE.layer),
    tooltipLayer: part(host, 'div', ROLE.tooltips, STYLE.layer),
  }
  const rows: readonly (readonly [HTMLElement, string])[] = [
    [layers.tooltipLayer, 'UZ-2'],
    [layers.cellTooltipLayer, 'UZ-2'],
    [layers.confirmationLayer, 'UZ-3'],
    [layers.notificationLayer, 'UZ-4'],
    [layers.paletteLayer, 'UZ-5'],
    [layers.searchWindowLayer, 'UZ-6'],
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
    searchWindow: described(view.searchWindow),
    delayDiagnosisReport: described(view.delayDiagnosisReport ?? null),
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
  if (view.delayDiagnosisReport?.isInFront === true) return 2
  const isOtherOut = (view.delayDiagnosisReport ?? view.resourceList ?? view.holidaySettings ?? null) !== null
  return isOtherOut && view.searchWindow !== null && view.searchWindow !== undefined ? 0 : null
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
  let onImportReportDismiss = false, onGrabStrip = false, isBesideEntry = false
  while (node !== null && node !== root) {
    entry = entry ?? node.getAttribute('data-icon')
    if (entry === null && node.getAttribute(ROW_ENTRY_ATTRIBUTE) !== null) [entry, isBesideEntry] = [node.getAttribute(ROW_ENTRY_ATTRIBUTE), true]
    format = format ?? node.getAttribute('data-format')
    group = group ?? node.getAttribute('data-group-id')
    uid = uid ?? node.getAttribute('data-uid')
    panel = panel ?? node.getAttribute('data-panel')
    dismissKey = dismissKey ?? node.getAttribute(NOTIFICATION_DISMISS_KEY_ATTRIBUTE)
    answer = answer ?? node.getAttribute(CONFIRMATION_ANSWER_ATTRIBUTE)
    if (node.getAttribute(TASK_GROUP_GRAB_STRIP_MARK) !== null) onGrabStrip = true
    axis = axis ?? node.getAttribute(SCROLLBAR_AXIS_ATTRIBUTE)
    if (node.getAttribute(IMPORT_REPORT_DISMISS_ATTRIBUTE) !== null) onImportReportDismiss = true
    part = outerPartOf(part, node.getAttribute('data-role'))
    node = node.parentElement
  }
  return { isRootReached: node === root, part, entry, format, group, uid, panel, dismissKey, answer, onGrabStrip, axis, onImportReportDismiss, isBesideEntry }
}

/** @purity pure */
function screenViewKeysOf(
  view: ScreenView, surfaceModal: ScreenView['openModal'], helpWindow: ScreenView['openModal'], propertiesPanel: string,
): Record<string, string> {
  return {
    ...frameKeysOf(view.frame),
    appHeaderItems: described(view.appHeaderItems),
    taskGroupPanel: described(taskGroupRowsOf(view.taskGroupPanel)),
    taskGroupGrabCues: described(taskGroupGrabCuesOf(view.taskGroupPanel)),
    propertiesPanel,
    commandPalette: described(view.commandPalette),
    openModal: described(openModalContentOf(surfaceModal)),
    differenceReviewSpace: described(differenceReviewSpaceOf(surfaceModal)),
    openModalAt: described(view.openModalAt),
    ...helpKeysOf(helpWindow),
    notifications: described(view.notifications),
    confirmation: described(view.confirmation),
    ...toolWindowKeysOf(view),
    scheduleFilterBar: described([view.scheduleFilterBar ?? null, view.searchWindow?.canvas, view.delayDiagnosisReport?.canvas, view.resourceList?.canvas]),
    tooltips: described(view.tooltips),
  }
}

// Spec: FR-051, HF-19
// Why: a hanging group may cross canvasPaddingPx but not the horizontal Scrollbars band; no band
// lies under the Task Group Panel, so the tree stops where the chart's band starts.
/** @purity non-pure */
function markFrame(root: HTMLElement, taskGroupTitleTree: HTMLElement, grabCueLayer: HTMLElement, frame: ScreenFrame): void {
  root.setAttribute('data-full-screen', String(frame.isFullScreen))
  const band = horizontalScrollbar(frame)
  const clip = band === undefined ? '' : `clip-path:inset(0 0 calc(100% - ${band.track.y}px) 0);`
  taskGroupTitleTree.setAttribute('style', STYLE.layer + STYLE.treeIsolation + clip + zIndexStyle('UZ-11'))
  grabCueLayer.setAttribute('style', STYLE.layer + clip + zIndexStyle('UZ-11'))
}

// Spec: IF-9, PI-38
/** @purity non-pure */
export function domScreenSurface(wiring: ScreenSurfaceWiring): ScreenSurface {
  const { host, onAppHeaderHeightMeasured, readTheme } = wiring

  const root = made(host, 'div', STYLE.root + typefaceStyle() + themeStyle(readTheme()))
  root.setAttribute('data-unit', UNIT_ROW)
  const layers = screenLayersOf(host)
  const { frameLayer, taskGroupPanel, taskGroupTitleTree, propertiesPanel, dividerBandLayer, paletteLayer, searchWindowLayer } = layers
  const { appHeader, modalLayer, helpLayer, notificationLayer, confirmationLayer, tooltipLayer, reportLayer, resourceListLayer, holidaySettingsLayer } = layers

  const headEntries = headEntryElements(host)
  const headFoldedTaskGroups = foldedTaskGroupCountElement(host, 0, headFoldedTaskGroupCountPlace())
  const head = headEntriesInRunOrder(headEntries)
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
  let langShown = '' // Spec: CE-27
  let headerHeightPx: number | null = null
  let headerPlacedPx: number | null = null
  const { anchorsOf, anchorFor } = tooltipAnchorTable(root)
  // Why: made before the painters, so the panel, the Holiday Settings window and fieldEditing share this surface's marks.
  const fieldMarks = fieldMarksOf()
  const tooltipMarks = tooltipMarksOf()
  const titleTreeHolds = taskGroupTitleTreeHoldsOf()

  /** @purity non-pure */
  function settleHeaderHeight(heightPx: number): void {
    if (heightPx === headerHeightPx) return
    headerHeightPx = heightPx
    onAppHeaderHeightMeasured(heightPx)
  }

  /** @purity non-pure */
  function headerTopPx(): number {
    return headerHeightPx ?? 0
  }
  // Why: the drawn boxes are the truth, since content decides the palette's width (S-135a note).
  const rewatchPaletteBand = paletteBandWatch((bandPx) => wiring.onCommandPaletteBandMeasured?.(bandPx), paletteLayer, wiring.judgePaletteOpening)
  const rewatchTaskGroupControls = taskGroupControlsHeightWatch(taskGroupTitleTree, wiring)
  watchTaskGroupLinkDrags(wiring)

  const help = helpWindowPainter(host, helpLayer)

  const isEnterTaken = (): boolean => fieldEditing.isEnterTakenByNotification()
  const searchWindow = searchWindowPainter(host, searchWindowLayer, () => wiring.onSearchWordTyped?.(), undefined, () => wiring.onTableRowsMoved?.(), isEnterTaken)
  const cellTips = tableCellTooltips({ host, windows: [reportLayer, searchWindowLayer], layer: layers.cellTooltipLayer }, wiring.iconHintDelayMs)
  const report = searchWindowPainter(host, reportLayer, () => wiring.onSearchWordTyped?.(), REPORT_IDENTITY, () => wiring.onTableRowsMoved?.(), isEnterTaken)
  const resourceList = searchWindowPainter(host, resourceListLayer, () => wiring.onSearchWordTyped?.(), RESOURCE_LIST_IDENTITY, () => wiring.onTableRowsMoved?.(), isEnterTaken)
  // Why: read through closures, since fieldEditing is made after the painters.
  const holidaySettings = holidaySettingsWindowPainter(host, holidaySettingsLayer, {
    marks: fieldMarks,
    isFieldHeld: () => fieldEditing.isFieldHeld(),
    isHeldTextUntouched: () => fieldEditing.isHeldTextUntouched(),
    watchSurfaceFields: (drawn) => fieldEditing.watchSurfaceFields(drawn),
  })

  const drawnWithPinningHeld = pinningHeldWhile(wiring.isColumnBorderHeld, [searchWindow, report])
  const tableWindows = toolWindowsInOrder(
    [searchWindowLayer, searchWindow],
    [resourceListLayer, resourceList],
    [reportLayer, report],
    [holidaySettingsLayer, holidaySettings],
  )

  // Why: a window that declines to redraw for a held field keeps its last key (drawnKeys), so it is drawn next frame.
  /** @purity non-pure */
  function drawTableWindows(view: ScreenView, changed: (name: string) => boolean, drawnKeys: Record<string, string>): void {
    const isSearchChanged = changed('searchWindow')
    drawnKeyedBySurface(() => anchorsOf('searchWindow'), SEARCH_WINDOW_SURFACE, (anchors) => searchWindow.draw(view.searchWindow, isSearchChanged, anchors))
    const isReportChanged = changed('delayDiagnosisReport')
    if (isReportChanged || isSearchChanged) cellTips.clear()
    report.draw(view.delayDiagnosisReport, isReportChanged, () => anchorsOf('delayDiagnosisReport'))
    resourceList.draw(resourceListDrawnOf(view.resourceList ?? null), changed('resourceList'), () => anchorsOf('resourceList'))
    const isHolidayDrawn = holidaySettings.draw(view.holidaySettings ?? null, changed('holidaySettings'), () => anchorsOf('holidaySettings'))
    if (!isHolidayDrawn) drawnKeys.holidaySettings = lastKeys.holidaySettings ?? ''
    if (changed('scheduleFilterBar')) layers.scheduleFilterBarLayer.replaceChildren(...scheduleFilterBarElements(host, view))
    tableWindows.order(view)
  }

  /** @purity non-pure */
  function redrawOpenModal(surfaceModal: ScreenView['openModal'], isReviewSpaceKept: boolean): void {
    const drawnModal = surfaceModal === null ? null : modalElement(host, surfaceModal, anchorsOf('openModal'))
    if (isReviewSpaceKept && drawnModal !== null) takeOverReviewBox(modalLayer.firstElementChild, drawnModal.element)
    modalLayer.replaceChildren(...(drawnModal === null ? [] : [drawnModal.element]))
    fieldEditing.holdWatermarkUnlock(drawnModal)
  }

  /** @purity non-pure */
  function drawHelp(helpWindow: ScreenView['openModal'], isContentChanged: boolean): void {
    drawnKeyedBySurface(() => anchorsOf('helpWindow'), HELP_WINDOW_SURFACE, (anchors) => help.draw(helpWindow, isContentChanged, anchors))
  }

  /** @purity non-pure */
  function drawTaskGroupGrabCues(panel: ScreenView['taskGroupPanel'], isChanged: boolean): void {
    if (isChanged) fillTaskGroupGrabCues(host, layers.taskGroupGrabCueLayer, taskGroupTitleTree, panel)
  }

  /** @purity non-pure */
  function showScreenView(view: ScreenView): void {
    fieldEditing.holdNotificationShowing(view.notifications.length > 0)
    // Why: (T-337, JDG-666) Help has its own layer, also when it arrives as the open surface.
    const isHelpOpenModal = view.openModal !== null && view.openModal.surface === HELP_WINDOW_SURFACE
    const surfaceModal = isHelpOpenModal ? null : view.openModal
    const helpWindow = view.helpWindow ?? (isHelpOpenModal ? view.openModal : null)
    markSurfaceStanding(appHeader, view.openModal !== null || helpWindow !== null || view.confirmation !== null)
    const propertiesPanelKey = fieldEditing.panelKeyAfterCommits(propertiesPanelKeyOf(view.propertiesPanel))
    const keys = screenViewKeysOf(view, surfaceModal, helpWindow, propertiesPanelKey)
    const changed = (name: string): boolean => keys[name] !== lastKeys[name]
    // Trap: record what was drawn, not keys: a part that declined to redraw would see no change
    // next frame and keep the old description after its control is let go.
    const drawnKeys: Record<string, string> = { ...keys }

    if (view.language !== langShown) {
      langShown = view.language
      root.setAttribute('lang', view.language)
    }

    const isHeaderMoved = headerHeightPx !== headerPlacedPx
    headerPlacedPx = headerHeightPx
    if (changed('appHeaderItems')) {
      if (fieldEditing.isDocumentTitleOpen()) {
        drawnKeys.appHeaderItems = lastKeys.appHeaderItems ?? ''
      } else {
        fieldEditing.holdDocumentTitle(
          fillCappedAppHeader(host, appHeader, view.appHeaderItems, anchorsOf('appHeaderItems')),
          view.appHeaderItems.documentTitle ?? '',
          view.appHeaderItems.documentTitleLimit,
        )
      }
    }
    if (changed('frame')) {
      fillScreenFrame(host, frameLayer, dividerBandLayer, view.frame, anchorsOf('frame'))
      markFrame(root, taskGroupTitleTree, layers.taskGroupGrabCueLayer, view.frame)
    }
    drawTaskGroupGrabCues(view.taskGroupPanel, changed('taskGroupGrabCues'))
    if (changed('taskGroupPanel')) {
      fillTaskGroupTitleTree(host, taskGroupTitleTree, view.taskGroupPanel, anchorsOf('taskGroupPanel'), titleTreeHolds)
      rewatchTaskGroupControls()
      const taskGroupsTop = taskGroupsTopPx(view.taskGroupPanel)
      for (const corner of head) {
        if (taskGroupsTop === null) corner.removeAttribute('data-corner-band')
        else corner.setAttribute('data-corner-band', String(taskGroupsTop - scheduleCanvasTopPx(view, headerTopPx())))
      }
      markHeadEntries(headEntries, view.taskGroupPanel)
      markFoldedTaskGroupCount(
        headFoldedTaskGroups,
        view.taskGroupPanel.foldedTaskGroupCount ?? 0,
        headFoldedTaskGroupCountPlace(),
      )
    }
    if (changed('propertiesPanel') && view.propertiesPanel !== null) {
      markPropertiesPanel(propertiesPanel, view.propertiesPanel)
      // Trap: a held control: no redraw (loses the caret), no anchorsOf (empties the map).
      if (fieldEditing.isFieldHeld()) {
        drawnKeys.propertiesPanel = lastKeys.propertiesPanel ?? ''
      } else {
        fillPropertiesPanel(host, propertiesPanel, view.propertiesPanel, anchorsOf('propertiesPanel'), fieldEditing.typedControlsByTaskGroup, fieldMarks)
      }
    }
    if (view.propertiesPanel !== null) rewritePanelReadouts(propertiesPanel, view.propertiesPanel)
    if (changed('commandPalette')) {
      const anchors = anchorsOf('commandPalette')
      rewatchPaletteBand(fillCommandPalette(host, paletteLayer, view.commandPalette, anchors), anchors, view.commandPalette?.isMinimized)
    }
    if (changed('openModal')) redrawOpenModal(surfaceModal, differenceReviewSpaceOf(surfaceModal) !== null && !changed('differenceReviewSpace'))
    placeOpenModal(modalLayer, view, changed)
    if (changed('helpWindow') || changed('helpPlace')) drawHelp(helpWindow, changed('helpWindow'))
    drawnWithPinningHeld(() => drawTableWindows(view, changed, drawnKeys))
    if (changed('notifications')) {
      notificationLayer.replaceChildren(...view.notifications.map((one) => notificationElement(host, one)))
    }
    if (changed('confirmation')) {
      const asked = view.confirmation
      confirmationLayer.replaceChildren(
        ...(asked === null ? [] : [confirmationElement(host, asked)]),
      )
    }

    if (isHeaderMoved || changed('frame') || changed('propertiesPanel')) placePanels(view, panels, scheduleCanvasTopPx(view, headerTopPx()))
    if (isHeaderMoved || changed('notifications')) {
      notificationLayer.setAttribute('style', STYLE.notifications + `top:${headerTopPx()}px;` + zIndexStyle('UZ-4'))
    }

    if (changed('tooltips')) {
      tooltipLayer.replaceChildren(...view.tooltips.map((one) => tooltipElement(host, one, anchorFor, tooltipMarks)))
      keepTooltipsInside(tooltipLayer, tooltipMarks)
    }

    lastKeys = drawnKeys
    showUnpressableWords(host, scaleMessageLayer, { readout: readoutLayer, tips: tooltipLayer, marks: tooltipMarks }, view)
    showDropCue(host, dropCueLayer, view.dropCue)
    showJumpRipple(host, jumpRippleLayer, view.jumpRipple, readTheme().isMonochrome === true)
    // Trap: shown synchronously, never inside a frame callback: a first paint that waits for one leaves a white screen until an input arrives.
    root.setAttribute('style', STYLE.rootShown + typefaceStyle() + themeStyle(readTheme()))
  }

  const fieldEditing = fieldEditingOf(host, propertiesPanel, fieldMarks, wiring.textLimits, (event) => [searchWindow, report, resourceList].forEach((one) => one.settleOnPressOutside(event)))

  // Spec: IF-9, GR-20, GR-21, IMPS-1750
  /** @purity semi-pure-mutable */
  function readScreenPartAt(x: number, y: number): ScreenPart | null {
    const ask = (host as Partial<Document>).elementFromPoint
    if (typeof ask !== 'function') return null

    const first: Element | null = ask.call(host, x, y)
    const { isRootReached, part, entry, format, group, uid, panel, dismissKey, answer, onGrabStrip, axis, onImportReportDismiss, isBesideEntry } =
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
      notificationDismissKey: dismissKey,
      ...(answer === null ? {} : { confirmationAnswer: answer }),
      ...(onImportReportDismiss ? { isImportReportDismiss: true } : {}),
      ...(isBesideEntry ? { isBesideEntry: true } : {}),
      ...notificationBoxOf(first), ...holidaySettingsTargetOf(first),
    }) })
  }

  /** @purity semi-pure-mutable */
  const windowsAnswerAt = (asked: PointAsked): ScreenPart | null => {
    const answered = tableWindows.answerAt(asked)
    return withPropertyLinkJump(help.answerAt({ ...asked, walked: answered }), asked.first)
  }

  // Trap: onAppHeaderHeightMeasured fires here, before this factory returns: the callback may not reach for the surface, and BO-1's regions must wait for it.
  settleHeaderHeight(startupAppHeaderHeightPx(host, appHeader, wiring.appHeaderMaxHeightPx))
  watchAppHeaderHeight(appHeader, settleHeaderHeight)

  wiring.holdFocusPropertyField?.((row) =>
    row === SEARCH_WORD_ROW ? searchWindow.focusWord() : fieldEditing.focusPropertyField(row),
  )

  wiring.holdReadWatermarkUnlockAnswer?.(fieldEditing.readWatermarkUnlockAnswer)
  // Spec: IN-4, RG-16
  // Why: keyed by WindowName, so the focused window the Esc rung closes first is a name screen-state knows.
  const windowLayers: Readonly<Record<WindowName, Element>> = {
    searchWindow: searchWindowLayer, delayDiagnosisReport: reportLayer, resourceList: resourceListLayer,
    holidaySettings: holidaySettingsLayer, helpWindow: helpLayer,
  }
  wiring.holdWindowReaders?.(windowReadersOf(host, windowLayers, propertiesPanel, { search: searchWindow, report, resourceList, fields: fieldEditing, cellTips }))

  // Why: focusPropertyField travels on the wiring: the IF-9 cell of table T-065 names exactly these.
  return {
    showScreenView: /** @purity non-pure */ (view) => drawnKeepingTabbedButton(root, () => showScreenView(view)),
    readFieldCommit: fieldEditing.readFieldCommit,
    readScreenPartAt,
    readFieldEditPhaseChanges: fieldEditing.readFieldEditPhaseChanges,
    takeSearchWord: searchWindow.takeWord,
  }
}

// Spec: OP-17, U-68, S-214, S-553
/** @purity pure */
export function dropCueStyle(area: ScreenRect): string {
  return (
    'position:absolute;box-sizing:border-box;pointer-events:none;' +
    'display:flex;align-items:center;justify-content:center;' +
    `left:${area.x}px;top:${area.y}px;width:${area.width}px;height:${area.height}px;` +
    `background:${stateGround(PAINT.dropCue, 'S-214')};` +
    `border:${NOT_STORED_DROP_CUE_SIZES['S-553']}px solid ${PAINT.dropCue};`
  )
}

// Spec: SJ-10, S-556, S-588, FR-041
// Why: an outline from the ring's inner edge (corner S-588 less half a line), so the offset alone spreads it;
// in monochrome a double outline of S-556's width is the ring's two lines, the outer and inner thirds.
/** @purity pure */
export function rippleStyle(ripple: NonNullable<ScreenView['jumpRipple']>, isMonochrome: boolean): string {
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
export function startJumpRipple(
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
export const NOT_STORED_SEARCH_WINDOW_SIZES: {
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
  readonly 'S-660': number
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
  'S-660': 0.10,
}

// Spec: T-206
export const NOT_STORED_RE_DIAGNOSE_WEIGHT: {
  readonly 'S-623': number
} = {
  'S-623': 700,
}

// Spec: SV-18, RW-9, T-206
export const SEARCH_COLUMN_WIDTH_ROWS: {
  readonly [column: string]: keyof typeof NOT_STORED_SEARCH_WINDOW_SIZES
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
export const NOT_STORED_SEARCH_WINDOW_FONT_SIZES: {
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
  readonly 'S-189a': number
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
  'S-189a': 33,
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
  'S-246': '"Yu Gothic UI", "Yu Gothic", YuGothic, "BIZ UDPGothic", "Hiragino Sans", "Noto Sans JP", "Noto Sans CJK JP", "IPAexGothic", "IPAGothic", sans-serif',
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
  'S-663': { light: '#1f6fe0', dark: '#1f6fe0', isFollowingHue: false },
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
