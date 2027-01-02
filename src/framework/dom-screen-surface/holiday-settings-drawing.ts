// File: DomScreenSurface: the Holiday Settings tool window (U-65): its frame, its fixed parts and the one list that scrolls.
// @unit      UF-205  (docs/spec/05-07-design.md, table T-075)
// @component DomScreenSurface, layer Framework (table T-062)
// @purity    non-pure

import { isControlOrCommandPressed } from '../../adapter/input-command-translator/input-command-translator'
import {
  HOLIDAY_SETTINGS_SURFACE,
  windowBoxOf,
  windowNormalBoxOf,
  type HolidayExceptionLine,
  type HolidaySettings,
  type HolidaySettingsBody,
  type HolidaySettingsCell,
  type HolidaySettingsEntry,
  type ScreenPart,
} from '../../adapter/screen-renderer/screen-renderer'
import type { ScreenRect } from '../../entity/layout-engine/screen-regions/screen-regions'
import {
  NOT_STORED_HOLIDAY_SETTINGS_LIST_SIZES,
  NOT_STORED_WHEEL_UNITS,
  PAINT,
  STYLE,
  anchoredEntry,
  entranceBorderPx,
  entranceOuterHeightPx,
  made,
  part,
} from './dom-screen-surface'
import type { FieldMarks } from './field-editing'
import { surfaceFieldElement } from './properties-panel-drawing'
import {
  placedWindowBoxStyle,
  windowPartAt,
  windowPartOf,
  windowTitleRowElement,
  type PlacedWindow,
  type PointAsked,
} from './window-frame-drawing'

interface HolidayDrawing {
  readonly host: Document
  readonly body: HolidaySettingsBody
  readonly anchors: Map<string, HTMLElement>
  readonly marks: FieldMarks
}

export const HOLIDAY_SETTINGS_TARGET_ATTRIBUTE = 'data-holiday-target'

const HOLIDAY_LIST_ATTRIBUTE = 'data-holiday-list'

// Spec: RR-2, RR-6, WB-7
// Why: a column of the title row over the body; the title row and IC-52 never scroll away.
/** @purity pure */
function holidayFrameStyle(): string {
  return (
    `${STYLE.modal}display:flex;flex-direction:column;overflow:hidden;padding:0;transform:none;max-width:none;max-height:none;` +
    `font-size:${NOT_STORED_HOLIDAY_SETTINGS_LIST_SIZES['S-240']}em;`
  )
}

/** @purity pure */
function holidayBodyStyle(): string {
  return 'flex:1 1 auto;min-height:0;display:flex;flex-direction:column;padding:1em;'
}

// Spec: RR-5
// Why: screen px with no scale at all (S-234, S-235, S-240): a 1px line scaled down misses the screen's pixels.
/** @purity pure */
function listRuleStyle(): string {
  return `${NOT_STORED_HOLIDAY_SETTINGS_LIST_SIZES['S-241']}px solid ${PAINT.rule}`
}

/** @purity pure */
function listBoxStyle(): string {
  return `flex:1 1 auto;min-height:0;overflow:auto;border-top:${listRuleStyle()};border-left:${listRuleStyle()};`
}

/** @purity pure */
function listGridStyle(columnCount: number): string {
  return `display:grid;grid-template-columns:repeat(${columnCount},max-content);width:max-content;`
}

// Spec: RR-2, RR-4, RR-5
// Why: sticky, so the heading row stays over the rows and the name column stays left while the rest passes under it.
/** @purity pure */
function listCellStyle(isHeading: boolean, isNameColumn: boolean): string {
  const sticky =
    (isHeading ? 'position:sticky;top:0;' : '') +
    (isNameColumn ? 'position:sticky;left:0;' : '') +
    `z-index:${(isHeading ? 2 : 0) + (isNameColumn ? 1 : 0)};`
  const ground = isHeading || isNameColumn ? `background:${PAINT.ground};` : ''
  const word = isHeading ? `color:${PAINT.quiet};` : ''
  return (
    `${sticky}${ground}${word}box-sizing:border-box;padding:0.125em 0.25em;display:flex;align-items:center;gap:0.25em;` +
    `border-right:${listRuleStyle()};border-bottom:${listRuleStyle()};`
  )
}

/** @purity pure */
function refusedOutlineStyle(isRefused: boolean): string {
  return isRefused ? `outline:${entranceBorderPx()}px solid ${PAINT.refusal};` : ''
}

// Spec: T-016, WC-3, WC-4, WC-8, IN-6
// Why: the panel's own field, so the surface's fields settle the way the panel's do (SK-19).
/** @purity non-pure */
function cellControlElement(drawing: HolidayDrawing, cell: HolidaySettingsCell): HTMLElement {
  const drawn = surfaceFieldElement(drawing.host, cell.row, cell.control, drawing.marks)
  drawn.setAttribute('style', `${drawn.getAttribute('style') ?? ''}${refusedOutlineStyle(cell.isRefused)}`)
  drawn.setAttribute('data-refused', String(cell.isRefused))
  if (cell.control.kind === 'date') drawn.setAttribute(SHOWN_DAY_ATTRIBUTE, cell.control.text)
  return drawn
}

const SHOWN_DAY_ATTRIBUTE = 'data-shown-day'

/** @purity semi-pure-mutable */
function heldFieldOf(host: Document, fields: HeldSurfaceField): Element | null {
  return fields.isFieldHeld() ? ((host as Partial<Document>).activeElement ?? null) : null
}

// Spec: WC-4, RS-87, CE-22
// Why: a refused day leaves the draft as it was, so CE-22 rebuilds nothing; the field goes back to the day the draft holds.
/** @purity non-pure */
function takeBackRefusedDays(host: Document, layer: Element, fields: HeldSurfaceField): void {
  const typing = fields.isHeldTextUntouched() ? null : heldFieldOf(host, fields)
  for (const field of layer.querySelectorAll<HTMLInputElement>(`[${SHOWN_DAY_ATTRIBUTE}]`)) {
    const shown = field.getAttribute(SHOWN_DAY_ATTRIBUTE) ?? ''
    if (field !== typing && field.value !== shown) field.value = shown
  }
}

// Spec: WC-2, WC-4, IC-133, IC-137
/** @purity non-pure */
function entryElement(host: Document, entry: HolidaySettingsEntry, anchors: Map<string, HTMLElement>): HTMLElement {
  const drawn = anchoredEntry(host, entry.item, anchors)
  if (entry.word !== null) drawn.replaceChildren(entry.word)
  if (entry.target !== null) drawn.setAttribute(HOLIDAY_SETTINGS_TARGET_ATTRIBUTE, entry.target)
  return drawn
}

/** @purity non-pure */
function lineOf(host: Document, children: readonly (HTMLElement | string)[]): HTMLElement {
  const line = made(host, 'div', `${STYLE.field}align-items:center;flex-wrap:wrap;`)
  line.append(...children)
  return line
}

/** @purity non-pure */
function headingOf(host: Document, text: string): HTMLElement {
  const heading = made(host, 'div', `color:${PAINT.quiet};`)
  heading.textContent = text
  return heading
}

// Spec: WC-10
/** @purity non-pure */
function refusalLines(host: Document, refusals: readonly string[]): readonly HTMLElement[] {
  return refusals.map(/** @purity non-pure */ (said) => {
    const line = made(host, 'div', `color:${PAINT.refusal};`)
    line.setAttribute('data-refusal', 'true')
    line.textContent = said
    return line
  })
}

/** @purity non-pure */
function workingHoursElement(drawing: HolidayDrawing): HTMLElement {
  const { host, body, anchors } = drawing
  const table = made(host, 'div', `display:grid;grid-template-columns:repeat(${body.workingHoursColumns.length + 1},max-content);gap:0.25em;align-items:center;`)
  table.append(...body.workingHoursColumns.map((column) => headingOf(host, column)), made(host, 'span', ''))
  for (const line of body.workingTimes) {
    table.append(cellControlElement(drawing, line.from), cellControlElement(drawing, line.to), entryElement(host, line.remove, anchors))
  }
  return table
}

// Spec: WC-2, WC-3, WC-8, WC-9, WC-10, RR-2
/** @purity non-pure */
function upperPartElement(drawing: HolidayDrawing): HTMLElement {
  const { host, body, anchors } = drawing
  const upper = made(host, 'div', 'flex:none;')
  const weekdays = body.weekdays.map((one) => entryElement(host, one, anchors))
  const otherHours = body.otherHoursLine === null ? [] : [lineOf(host, [body.otherHoursLine])]
  upper.append(
    headingOf(host, body.weekdaysHeading),
    lineOf(host, weekdays),
    lineOf(host, [headingOf(host, body.weekStartName), cellControlElement(drawing, body.weekStart)]),
    headingOf(host, body.workingHoursHeading),
    workingHoursElement(drawing),
    lineOf(host, [entryElement(host, body.addWorkingTime, anchors)]),
    ...otherHours,
    ...refusalLines(host, body.upperRefusals),
    headingOf(host, body.exceptionsHeading),
  )
  return upper
}

/** @purity non-pure */
function exceptionCells(drawing: HolidayDrawing, line: HolidayExceptionLine): readonly HTMLElement[] {
  const { host, anchors } = drawing
  const name = cellControlElement(drawing, line.name)
  if (line.from === null || line.to === null || line.kind === null) {
    const word = made(host, 'span', `color:${PAINT.quiet};`)
    word.textContent = line.repeatingText ?? ''
    return [name, word, made(host, 'span', ''), made(host, 'span', ''), entryElement(host, line.remove, anchors)]
  }
  return [
    name,
    cellControlElement(drawing, line.from),
    cellControlElement(drawing, line.to),
    entryElement(host, line.kind, anchors),
    entryElement(host, line.remove, anchors),
  ]
}

/** @purity non-pure */
function listCell(host: Document, child: HTMLElement | string, isHeading: boolean, isNameColumn: boolean): HTMLElement {
  const cell = made(host, 'div', listCellStyle(isHeading, isNameColumn))
  cell.append(child)
  return cell
}

// Spec: RR-2, RR-3, RR-4, RR-5, WC-4, WC-5
/** @purity non-pure */
function exceptionListElement(drawing: HolidayDrawing): HTMLElement {
  const { host, body } = drawing
  const box = made(host, 'div', listBoxStyle())
  box.setAttribute(HOLIDAY_LIST_ATTRIBUTE, 'true')
  const columnCount = body.exceptionColumns.length
  const grid = made(host, 'div', listGridStyle(columnCount))
  grid.append(...body.exceptionColumns.map((column, at) => listCell(host, column, true, at === 0)))
  for (const line of body.exceptions) {
    const cells = exceptionCells(drawing, line).slice(0, columnCount)
    grid.append(...cells.map((cell, at) => listCell(host, cell, false, at === 0)))
  }
  box.append(grid)
  scrollSidewaysOnTheList(box)
  return box
}

/** @purity non-pure */
function lowerPartElement(drawing: HolidayDrawing): HTMLElement {
  const { host, body, anchors } = drawing
  const lower = made(host, 'div', 'flex:none;')
  lower.append(
    ...refusalLines(host, body.lowerRefusals),
    lineOf(host, [entryElement(host, body.addException, anchors)]),
    lineOf(host, [entryElement(host, body.apply, anchors)]),
  )
  return lower
}

// Spec: U-65, T-344, RR-2
/** @purity non-pure */
function holidaySettingsBodyElement(drawing: HolidayDrawing): HTMLElement {
  const body = made(drawing.host, 'div', holidayBodyStyle())
  body.append(upperPartElement(drawing), exceptionListElement(drawing), lowerPartElement(drawing))
  return body
}

// Spec: WC-1, WC-11, WB-2, WB-7, RR-6
// Why: WB-2 draws the title row only; the title row holds the entries of WC-1 and nothing else.
/** @purity non-pure */
function holidayWindowElement(host: Document, view: HolidaySettings, anchors: Map<string, HTMLElement>, marks: FieldMarks): HTMLElement {
  const drawn = part(host, 'div', HOLIDAY_SETTINGS_SURFACE, holidayFrameStyle())
  const entries = { before: [], titled: view.titleEntries }
  const titleRow = windowTitleRowElement(host, view.heading, entries, anchors, HOLIDAY_SETTINGS_SURFACE)
  drawn.replaceChildren(titleRow, ...(view.shown === 'minimized' ? [] : [holidaySettingsBodyElement({ host, body: view.holidaySettings, anchors, marks })]))
  return drawn
}

type ContentSize = Pick<ScreenRect, 'width' | 'height'>

// Spec: WC-11
// Why: the content sets the default size, capped to the Schedule Canvas; the box stands at the canvas's centre.
/** @purity pure */
function defaultHolidayBox(canvas: ScreenRect, content: ContentSize): ScreenRect {
  const width = Math.min(content.width, canvas.width)
  const height = Math.min(content.height, canvas.height)
  return { x: canvas.x + (canvas.width - width) / 2, y: canvas.y + (canvas.height - height) / 2, width, height }
}

// Spec: WC-11, WB-1, WB-2, WB-3, SV-9, SV-10, SV-11, SV-13
/** @purity pure */
function holidayPlacedOf(view: HolidaySettings, content: ContentSize): PlacedWindow {
  const range = view.canvas
  const place = windowNormalBoxOf(view.place, defaultHolidayBox(range, content), range)
  const box = windowBoxOf(view.shown, place, range, entranceOuterHeightPx())
  return { window: 'holidaySettings', shown: view.shown, place, box, range }
}

// Trap: a host with no layout measures 0; the window then takes the whole canvas, the cap of WC-11.
/** @purity non-pure */
function measuredContentOf(drawn: HTMLElement, canvas: ScreenRect): ContentSize {
  const natural = `left:${canvas.x}px;top:${canvas.y}px;width:max-content;height:max-content;`
  drawn.setAttribute('style', `${holidayFrameStyle()}${natural}max-width:${canvas.width}px;max-height:${canvas.height}px;`)
  const measured = typeof drawn.getBoundingClientRect === 'function' ? drawn.getBoundingClientRect() : null
  if (measured === null || measured.width <= 0 || measured.height <= 0) return { width: canvas.width, height: canvas.height }
  return { width: Math.ceil(measured.width), height: Math.ceil(measured.height) }
}

const SURFACE_FIELD_SELECTOR = '[data-field-row]'

/** @purity semi-pure-mutable */
function surfaceFieldPlaceOf(layer: Element, focused: Element | null): number {
  return focused === null ? -1 : [...layer.querySelectorAll(SURFACE_FIELD_SELECTOR)].indexOf(focused)
}

/** @purity non-pure */
function focusSurfaceFieldAt(layer: Element, place: number): void {
  if (place < 0) return
  const field = layer.querySelectorAll(SURFACE_FIELD_SELECTOR)[place] as Partial<HTMLElement> | undefined
  if (typeof field?.focus === 'function') field.focus()
}

interface HeldSurfaceField {
  readonly marks: FieldMarks
  readonly isFieldHeld: () => boolean
  readonly isHeldTextUntouched: () => boolean
  readonly watchSurfaceFields: (drawn: HTMLElement) => void
}

// Why: the key of what the window draws inside; a move or a resize only restyles the drawn window.
/** @purity pure */
function holidayContentKeyOf(view: HolidaySettings): string {
  return JSON.stringify({ ...view, place: null, canvas: null })
}

// Spec: WC-11, WB-8, WB-9, WB-11, IF-9, IN-6
// Trap: a held field is not redrawn (draw answers false), or the typed letters and the caret are lost; an untouched one is refocused.
/** @purity non-pure */
export function holidaySettingsWindowPainter(host: Document, layer: HTMLElement, fields: HeldSurfaceField) {
  let drawn: HTMLElement | null = null
  let drawnKey = ''
  let content: ContentSize | null = null
  let placed: PlacedWindow | null = null

  // Why: measured while no size is held, so the default follows the content; a minimized window keeps the last measure.
  /** @purity non-pure */
  function restyle(view: HolidaySettings): void {
    const isMeasured = drawn !== null && view.shown !== 'minimized' && (view.place.size === null || content === null)
    if (isMeasured && drawn !== null) content = measuredContentOf(drawn, view.canvas)
    placed = holidayPlacedOf(view, content ?? view.canvas)
    drawn?.setAttribute('style', holidayFrameStyle() + placedWindowBoxStyle(placed))
  }

  /** @purity non-pure */
  function rebuild(view: HolidaySettings, anchorsOf: () => Map<string, HTMLElement>): boolean {
    const focused = heldFieldOf(host, fields)
    const isHeldHere = focused !== null && layer.contains(focused)
    if (isHeldHere && !fields.isHeldTextUntouched()) return false
    const fieldPlace = isHeldHere ? surfaceFieldPlaceOf(layer, focused) : -1
    drawn = holidayWindowElement(host, view, anchorsOf(), fields.marks)
    drawnKey = holidayContentKeyOf(view)
    replaceKeepingListScroll(layer, [drawn])
    restyle(view)
    focusSurfaceFieldAt(layer, fieldPlace)
    fields.watchSurfaceFields(drawn)
    return true
  }

  /** @purity non-pure */
  function forget(): void {
    drawn = null
    drawnKey = ''
    content = null
    placed = null
    layer.replaceChildren()
  }

  return {
    /** @purity non-pure */
    draw(view: HolidaySettings | null, isChanged: boolean, anchorsOf: () => Map<string, HTMLElement>): boolean {
      if (view !== null && drawn !== null && (!isChanged || holidayContentKeyOf(view) === drawnKey)) takeBackRefusedDays(host, layer, fields)
      if (!isChanged) return true
      if (view === null) return (forget(), true)
      if (drawn === null || holidayContentKeyOf(view) !== drawnKey) return rebuild(view, anchorsOf)
      restyle(view)
      return true
    },
    answerAt: (asked: PointAsked): ScreenPart | null => windowPartAt(drawn, placed, asked, windowPartOf(HOLIDAY_SETTINGS_SURFACE)),
  }
}

const WHEEL_MAY_STOP_DEFAULT: AddEventListenerOptions = { passive: false }

// Spec: IMPS-1515, IMPS-1518, IMPS-1519
/** @purity semi-pure-mutable */
function wheelPxOf(wheel: WheelEvent, list: HTMLElement): number {
  const turned = wheel.deltaX !== 0 ? wheel.deltaX : wheel.deltaY
  if (wheel.deltaMode === wheel.DOM_DELTA_PAGE) return turned * list.clientWidth
  if (wheel.deltaMode === wheel.DOM_DELTA_LINE) return turned * NOT_STORED_WHEEL_UNITS['S-514']
  return turned
}

// Spec: RR-3, MK-5, T-023
// Why: stopped here, before the window hears it, so the schedule behind never moves (RR-3); the only wheel a surface keeps.
/** @purity non-pure */
export function scrollSidewaysOnTheList(list: HTMLElement): void {
  if (typeof list.addEventListener !== 'function') return
  list.addEventListener(
    'wheel',
    /** @purity non-pure */ (event: Event) => {
      const wheel = event as WheelEvent
      if (!isControlOrCommandPressed(wheel.ctrlKey, wheel.metaKey) || !wheel.shiftKey || wheel.altKey) return
      wheel.preventDefault()
      wheel.stopPropagation()
      list.scrollLeft += wheelPxOf(wheel, list)
    },
    WHEEL_MAY_STOP_DEFAULT,
  )
}

type ListScroll = { readonly top: number; readonly left: number } | null

/** @purity semi-pure-mutable */
function listOf(drawn: Element | null): Element | null {
  return drawn?.querySelector?.(`[${HOLIDAY_LIST_ATTRIBUTE}]`) ?? null
}

/** @purity semi-pure-mutable */
function listScrollOf(drawn: Element | null): ListScroll {
  const list = listOf(drawn)
  return list === null ? null : { top: list.scrollTop, left: list.scrollLeft }
}

/** @purity non-pure */
function keepListScroll(drawn: Element | null, scroll: ListScroll): void {
  const list = listOf(drawn)
  if (list === null || scroll === null) return
  list.scrollTop = scroll.top
  list.scrollLeft = scroll.left
}

// Spec: RR-2, RR-3
// Why: each settled field redraws the surface; the list keeps its scroll, or every edit jumps to the top.
/** @purity non-pure */
function replaceKeepingListScroll(layer: Element, drawn: readonly HTMLElement[]): void {
  const scroll = listScrollOf(layer.firstElementChild)
  layer.replaceChildren(...drawn)
  keepListScroll(layer.firstElementChild, scroll)
}
