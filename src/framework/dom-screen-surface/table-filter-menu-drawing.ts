// File: DomScreenSurface: the column filter menu of a table window: its value list or date fields, its search field and where it stands.
// @unit      UF-250  (docs/spec/05-07-design.md, table T-075)
// @component DomScreenSurface, layer Framework (table T-062)
// @purity    non-pure

import {
  dateEntryWidthOf,
  isFilterValueListed,
  type CommandItem,
  type ScreenPart,
} from '../../adapter/screen-renderer/screen-renderer'
import { PAINT, anchoredEntry, made, typefaceStyle } from './dom-screen-surface'
import { atNextPaint } from './window-frame-drawing'
import {
  rowPxGuessOf,
  rowWindowOf,
  rowsShownAtOpen,
  rowsShownOf,
  unreadRowsOf,
  type RowsShown,
} from './table-row-window'
import {
  COLUMN_ATTRIBUTE,
  ENTRY_ICON_ATTRIBUTE,
  FIELD_ROW_ATTRIBUTE,
  FIXED_COLUMN_ATTRIBUTE,
  SEARCH_FILTER_BOUND_ATTRIBUTE,
  SEARCH_FILTER_COLUMN_ATTRIBUTE,
  SEARCH_FILTER_ROW,
  SEARCH_FILTER_SEARCH_ATTRIBUTE,
  SEARCH_FILTER_VALUE_ATTRIBUTE,
  tableBoxIn,
  type SearchFilterMenuView,
  type SearchFilterValueView,
  type TableWindowView,
} from './search-panel-drawing'

const FILTER_LABEL_ATTRIBUTE = 'data-search-filter-label'

const FILTER_LIST_ATTRIBUTE = 'data-search-filter-list'

export const FILTER_MENU_ATTRIBUTE = 'data-search-filter-menu'

export const FILTER_ENTRY = 'IC-122'

const LISTED_ENTRIES: readonly string[] = ['IC-125', 'IC-126']

// Spec: SV-7
/** @purity pure */
function filterMenuStyle(): string {
  return (
    'position:absolute;z-index:4;box-sizing:border-box;overflow:hidden;display:flex;flex-direction:column;' +
    `background:${PAINT.ground};border:1px solid ${PAINT.rule};box-shadow:0 0.25em 0.75em ${PAINT.shadow};`
  )
}

const FILTER_LINE_STYLE = 'display:flex;align-items:center;white-space:nowrap;'

const FILTER_CONTROLS_STYLE = 'flex:none;display:flex;flex-direction:column;'

const FILTER_LIST_STYLE = 'flex:1 1 auto;min-height:0;overflow:auto;'

const FILTER_SEARCH_STYLE = 'box-sizing:border-box;width:100%;'

const FILTER_BOUND_WORD_STYLE = 'margin-right:0.25em;'

/** @purity non-pure */
function filterControl(host: Document, type: string, fontPx: number): HTMLInputElement {
  const control = made(host, 'input', `font-size:${fontPx}px;`) as HTMLInputElement
  control.setAttribute('type', type)
  control.setAttribute(FIELD_ROW_ATTRIBUTE, SEARCH_FILTER_ROW)
  return control
}

// Spec: SV-7
/** @purity non-pure */
function filterValueLine(host: Document, shown: SearchFilterValueView, fontPx: number): HTMLElement {
  const line = made(host, 'label', FILTER_LINE_STYLE + `font-size:${fontPx}px;`)
  line.setAttribute(FILTER_LABEL_ATTRIBUTE, shown.label)
  const mark = filterControl(host, 'checkbox', fontPx)
  mark.setAttribute(SEARCH_FILTER_VALUE_ATTRIBUTE, shown.value)
  mark.checked = shown.isShown
  if (shown.isShown) mark.setAttribute('checked', '')
  const label = made(host, 'span', '')
  label.textContent = shown.label
  line.replaceChildren(mark, label)
  return line
}

// Spec: SV-7, IMPS-48
// Why: one line per bound, the word on its left, so which input starts the range reads at a glance.
/** @purity non-pure */
function filterDateFields(host: Document, menu: Extract<SearchFilterMenuView, { kind: 'dates' }>, fontPx: number): HTMLElement {
  const lines = made(host, 'div', '')
  const bounds = [
    ['since', menu.from, menu.fromWord],
    ['until', menu.to, menu.toWord],
  ] as const
  lines.replaceChildren(
    ...bounds.map(/** @purity non-pure */ ([bound, day, word]) => {
      const line = made(host, 'label', FILTER_LINE_STYLE + `font-size:${fontPx}px;`)
      const label = made(host, 'span', FILTER_BOUND_WORD_STYLE)
      label.textContent = word
      const field = filterControl(host, 'date', fontPx)
      field.style.minWidth = `${dateEntryWidthOf(false)}em`
      field.setAttribute(SEARCH_FILTER_BOUND_ATTRIBUTE, bound)
      field.value = day ?? ''
      line.replaceChildren(label, field)
      return line
    }),
  )
  return lines
}

const FILTER_LINES_ATTRIBUTE = 'data-search-filter-lines'

const FILTER_SPACER_ATTRIBUTE = 'data-search-filter-spacer'

// Why: the host's check box (13 px) and its margins (4 px left, 3 px right).
const FILTER_BOX_GAP_PX = 20

// Spec: SV-7, IMPS-2064
// Why: spacers keep the height of the lines not drawn; a hidden line of the longest label keeps the menu's width.
/** @purity non-pure */
function filterLinesElements(host: Document, listed: readonly SearchFilterValueView[], fontPx: number, shown: RowsShown, widest: string): readonly HTMLElement[] {
  const above = made(host, 'div', `height:${shown.topPx}px;`)
  const below = made(host, 'div', `height:${Math.max(0, shown.wholePx - shown.endPx)}px;`)
  above.setAttribute(FILTER_SPACER_ATTRIBUTE, 'above')
  below.setAttribute(FILTER_SPACER_ATTRIBUTE, 'below')
  const lines = listed.slice(shown.first, shown.last).map(/** @purity non-pure */ (one, at) => {
    const line = filterValueLine(host, one, fontPx)
    const readPx = shown.heights[at] ?? 0
    if (readPx > 0) line.style.minHeight = `${readPx}px`
    return line
  })
  return [above, ...lines, below, widestFilterLine(host, widest, fontPx)]
}

/** @purity non-pure */
function widestFilterLine(host: Document, widest: string, fontPx: number): HTMLElement {
  const line = made(host, 'div', FILTER_LINE_STYLE + `font-size:${fontPx}px;height:0;overflow:hidden;visibility:hidden;`)
  line.setAttribute(FILTER_SPACER_ATTRIBUTE, 'widest')
  const label = made(host, 'span', `padding-left:${FILTER_BOX_GAP_PX}px;`)
  label.textContent = widest
  line.append(label)
  return line
}

// Spec: SV-7, IMPS-2064
/** @purity non-pure */
export function searchFilterMenuElement(
  host: Document,
  menu: SearchFilterMenuView,
  fontPx: number,
  anchors: Map<string, HTMLElement>,
  viewPx: number = Number.POSITIVE_INFINITY,
): HTMLElement {
  const box = made(host, 'div', filterMenuStyle())
  box.setAttribute(SEARCH_FILTER_COLUMN_ATTRIBUTE, menu.column)
  box.setAttribute(FILTER_MENU_ATTRIBUTE, 'true')
  const entries = made(host, 'div', FILTER_LINE_STYLE)
  entries.replaceChildren(...menu.entries.map((item: CommandItem) => anchoredEntry(host, item, anchors)))
  const controls = made(host, 'div', FILTER_CONTROLS_STYLE)
  const list = made(host, 'div', FILTER_LIST_STYLE)
  list.setAttribute(FILTER_LIST_ATTRIBUTE, 'true')
  if (menu.kind === 'dates') {
    controls.replaceChildren(entries)
    list.replaceChildren(filterDateFields(host, menu, fontPx))
  } else {
    controls.replaceChildren(filterSearchField(host, menu.searchHint, fontPx), entries)
    const shown = rowsShownAtOpen(menu.values.length, viewPx, rowPxGuessOf(fontPx))
    const lines = made(host, 'div', '')
    lines.setAttribute(FILTER_LINES_ATTRIBUTE, 'true')
    lines.replaceChildren(...filterLinesElements(host, menu.values, fontPx, shown, widestLabelOf(menu.values, labelWidthsOf(host, fontPx))))
    list.replaceChildren(lines)
  }
  box.replaceChildren(controls, list)
  return box
}

// Spec: SV-7
/** @purity non-pure */
function filterSearchField(host: Document, hint: string, fontPx: number): HTMLElement {
  const field = made(host, 'input', FILTER_SEARCH_STYLE + `font-size:${fontPx}px;`) as HTMLInputElement
  field.setAttribute('type', 'search')
  field.setAttribute('placeholder', hint)
  field.setAttribute(SEARCH_FILTER_SEARCH_ATTRIBUTE, 'true')
  field.setAttribute(FIELD_ROW_ATTRIBUTE, SEARCH_FILTER_ROW)
  return field
}

interface HeldFilterLines {
  readonly lines: HTMLElement
  readonly list: HTMLElement
  readonly values: readonly SearchFilterValueView[]
  readonly fontPx: number
  readonly typed: string
  readonly listed: readonly SearchFilterValueView[]
  readonly widest: string
  readonly widthOf: ((label: string) => number) | null
}

// Spec: SV-7, IMPS-2064
// Why: each label's drawn width, off a canvas (no layout), once per label; with no canvas a wide letter counts two.
/** @purity non-pure */
function labelWidthsOf(host: Document, fontPx: number): (label: string) => number {
  const canvas = host.createElement('canvas') as Partial<HTMLCanvasElement>
  const context = canvas.getContext?.('2d') ?? null
  if (context !== null) context.font = `${fontPx}px ${typefaceStyle().replace(/^font-family:|;$/g, '')}`
  const widths = new Map<string, number>()
  return /** @purity semi-pure-mutable */ (label) => {
    const width = widths.get(label) ?? (context === null ? [...label].reduce((sum, letter) => sum + ((letter.codePointAt(0) ?? 0) >= WIDE_LETTERS_FROM_CJK_RADICALS ? 2 : 1), 0) : context.measureText(label).width)
    widths.set(label, width)
    return width
  }
}

const WIDE_LETTERS_FROM_CJK_RADICALS = 0x2e80

/** @purity pure */
function widestLabelOf(listed: readonly SearchFilterValueView[], widthOf: (label: string) => number): string {
  return listed.reduce((widest, one) => (widthOf(one.label) > widthOf(widest) ? one.label : widest), '')
}

// Spec: SV-7, IMPS-2064
/** @purity non-pure */
function heldFilterLinesIn(window: Element, menu: TableWindowView['filterMenu'], fontPx: number): HeldFilterLines | null {
  const lines = window.querySelector<HTMLElement>(`[${FILTER_LINES_ATTRIBUTE}]`)
  const list = window.querySelector<HTMLElement>(`[${FILTER_LIST_ATTRIBUTE}]`)
  if (menu === null || menu.kind !== 'values' || lines === null || list === null) return null
  const widest = lines.querySelector(`[${FILTER_SPACER_ATTRIBUTE}="widest"]`)?.textContent ?? ''
  return { lines, list, values: menu.values, fontPx, typed: '', listed: menu.values, widest, widthOf: null }
}

// Spec: SV-7, IMPS-2064, IC-125, IC-126
// Why: the filter's values as rows of their own; the typed word narrows the values held here.
/** @purity non-pure */
export function filterLinesKeeper(host: Document) {
  let held: HeldFilterLines | null = null
  const lines = rowWindowOf({
    /** @purity non-pure */
    write: (shown) => {
      if (held !== null) held.lines.replaceChildren(...filterLinesElements(host, held.listed, held.fontPx, shown, held.widest))
    },
    keepsRows: false,
    /** @purity non-pure */
    rowsReadIn: (list, shown) => new Map([...list.querySelectorAll<HTMLElement>(`[${FILTER_LABEL_ATTRIBUTE}]`)].map((line, at) => [shown.first + at, Math.ceil(line.getBoundingClientRect().height)])),
    abovePxIn: () => 0,
    unreadViewPx: Number.POSITIVE_INFINITY,
    onMoved: () => undefined,
  })
  return {
    /** @purity non-pure */
    hold(window: Element, menu: TableWindowView['filterMenu'], fontPx: number): void {
      held = heldFilterLinesIn(window, menu, fontPx)
      if (held === null) lines.forget()
      else lines.hold(held.list, held.values.length, rowsShownOf(unreadRowsOf(held.values.length, rowPxGuessOf(fontPx)), 0, held.lines.querySelectorAll(`[${FILTER_LABEL_ATTRIBUTE}]`).length))
    },
    /** @purity non-pure */
    narrow(typed: string): void {
      if (held === null || held.typed === typed) return
      const listed = held.values.filter((one) => isFilterValueListed(one.label, typed))
      const widthOf = held.widthOf ?? labelWidthsOf(host, held.fontPx)
      held = { ...held, typed, listed, widthOf, widest: widestLabelOf(listed, widthOf) }
      lines.recount(held.listed.length, Number(held.list.scrollTop) || 0)
    },
    // Spec: IC-125, IC-126
    /** @purity semi-pure-mutable */
    listed: (): readonly string[] | null => (held === null || held.typed === '' ? null : held.listed.map((one) => one.value)),
    /** @purity non-pure */
    forget(): void {
      held = null
      lines.forget()
    },
  }
}

// Spec: SV-7, IF-9
/** @purity semi-pure-mutable */
function withListedValues(answer: ScreenPart, listed: () => readonly string[] | null): ScreenPart {
  if (answer.entry === null || !LISTED_ENTRIES.includes(answer.entry)) return answer
  return { ...answer, searchFilterListed: listed() }
}

// Spec: SV-7, IMPS-2061
// Why: where the pressed heading cell, the visible table box and the window stand, relative to the window.
export interface FilterMenuPlace {
  readonly frameLeft: number
  readonly frameTop: number
  readonly shownLeft: number
  readonly shownRight: number
  readonly shownBottom: number
  readonly headingLeft: number
  readonly headingBottom: number
  readonly headingWidth: number
}

// Spec: SV-7, IMPS-2061
// Why: read off the drawn window before the redraw writes; the new table box opens scrolled to its start, so a cell
// that scrolls with the rest stands where it stood plus how far the old box was scrolled.
/** @purity semi-pure-mutable */
export function filterMenuPlaceIn(window: Element | null, column: string): FilterMenuPlace | null {
  const tableBox = window === null ? null : tableBoxIn(window)
  const cell = window?.querySelector(`thead th[${COLUMN_ATTRIBUTE}="${column}"]`) ?? null
  if (window === null || tableBox === null || cell === null || typeof cell.getBoundingClientRect !== 'function') return null
  const frame = window.getBoundingClientRect()
  const shown = tableBox.getBoundingClientRect()
  const heading = cell.getBoundingClientRect()
  const scrolled = cell.hasAttribute(FIXED_COLUMN_ATTRIBUTE) ? 0 : ((tableBox as Partial<HTMLElement>).scrollLeft ?? 0)
  return {
    frameLeft: frame.left,
    frameTop: frame.top,
    shownLeft: shown.left,
    shownRight: shown.right,
    shownBottom: shown.bottom,
    headingLeft: heading.left + scrolled,
    headingBottom: heading.bottom,
    headingWidth: heading.width,
  }
}

// Spec: SV-7
// Why: under the pressed heading cell, at least its width; pushed back inside the visible table box once its own
// width is known (filterMenuPushedBack, at the next paint).
/** @purity non-pure */
function placeFilterMenu(window: HTMLElement, place: FilterMenuPlace | null): void {
  const menu = window.querySelector<HTMLElement>(`[${FILTER_MENU_ATTRIBUTE}]`)
  if (menu === null || place === null) return
  menu.style.minWidth = `${place.headingWidth}px`
  menu.style.maxHeight = `${Math.max(0, place.shownBottom - place.headingBottom)}px`
  menu.style.left = `${Math.max(place.shownLeft, place.headingLeft) - place.frameLeft}px`
  menu.style.top = `${place.headingBottom - place.frameTop}px`
}

// Spec: SV-7, IMPS-2061
// Why: read at the next paint, when the menu is laid out; hidden until then, it keeps that width while its lines change.
/** @purity non-pure */
function filterMenuPushedBack(window: HTMLElement, place: FilterMenuPlace): (() => void) | void {
  const menu = window.querySelector<HTMLElement>(`[${FILTER_MENU_ATTRIBUTE}]`)
  if (menu === null) return
  const width = typeof menu.getBoundingClientRect === 'function' ? menu.getBoundingClientRect().width : 0
  const right = Math.min(place.headingLeft + width, place.shownRight)
  return /** @purity non-pure */ () => {
    menu.style.left = `${Math.max(place.shownLeft, right - width) - place.frameLeft}px`
    menu.style.minWidth = `${Math.max(width, place.headingWidth)}px`
    menu.style.opacity = ''
  }
}

// Why: the heading's IC-122 and the drawn filter both name their column; isEntryWanted tells them apart (SV-7).
/** @purity semi-pure-mutable */
export function filterColumnAbove(start: Element | null, layer: Element, isEntryWanted: boolean): string | null {
  for (let node: Element | null = start; node !== null && node !== layer; node = node.parentElement) {
    const column = node.getAttribute(SEARCH_FILTER_COLUMN_ATTRIBUTE)
    const isEntry = node.getAttribute(ENTRY_ICON_ATTRIBUTE) === FILTER_ENTRY
    if (column !== null && isEntry === isEntryWanted) return column
  }
  return null
}

// Spec: IF-9, SV-7, IC-122, IC-125, IC-126
/** @purity semi-pure-mutable */
export function withPressedWindowFilter(answer: ScreenPart | null, first: Element | null, layer: Element, listedValues: () => readonly string[] | null): ScreenPart | null {
  if (answer === null || first === null || !layer.contains(first)) return answer
  const column = filterColumnAbove(first, layer, true)
  const listed = withListedValues(answer, listedValues)
  const inMenu = filterColumnAbove(first, layer, false) === null ? listed : { ...listed, isInFilterMenu: true }
  return column === null ? inMenu : { ...inMenu, searchFilterColumn: column }
}

// Spec: SV-7, IF-9
/** @purity non-pure */
export function filterSearchKeeper(layer: HTMLElement, narrow: (typed: string) => void): (menu: TableWindowView['filterMenu']) => void {
  let held: { readonly column: string; readonly text: string } | null = null
  layer.addEventListener('input', /** @purity non-pure */ (event: Event) => {
    const field = event.target as HTMLInputElement | null
    if (field === null || typeof field.getAttribute !== 'function' || field.getAttribute(SEARCH_FILTER_SEARCH_ATTRIBUTE) === null) return
    const column = layer.querySelector(`[${FILTER_MENU_ATTRIBUTE}]`)?.getAttribute(SEARCH_FILTER_COLUMN_ATTRIBUTE) ?? null
    held = column === null ? null : { column, text: field.value }
    narrow(field.value)
  })
  return /** @purity non-pure */ (menu) => {
    if (menu === null || menu.kind !== 'values' || held?.column !== menu.column) {
      held = null
      return
    }
    const field = layer.querySelector<HTMLInputElement>(`[${SEARCH_FILTER_SEARCH_ATTRIBUTE}]`)
    if (field !== null) field.value = held.text
    narrow(held.text)
  }
}

// Spec: SV-7, IMPS-2061
// Why: a window drawn with its filter already open has no cell to read before the write; read at the next paint.
/** @purity non-pure */
function placeFilterMenuLate(drawn: HTMLElement, column: string): (() => void) | void {
  if (!drawn.isConnected) return
  const place = filterMenuPlaceIn(drawn, column)
  return /** @purity non-pure */ () => {
    placeFilterMenu(drawn, place)
    const menu = drawn.querySelector<HTMLElement>(`[${FILTER_MENU_ATTRIBUTE}]`)
    if (place !== null) atNextPaint(() => filterMenuPushedBack(drawn, place))
    else if (menu !== null) menu.style.opacity = ''
  }
}

/** @purity non-pure */
export function filterMenuPlacedAfterDraw(drawn: HTMLElement, menu: TableWindowView['filterMenu'], menuPlace: FilterMenuPlace | null): void {
  placeFilterMenu(drawn, menuPlace)
  const drawnMenu = drawn.querySelector<HTMLElement>(`[${FILTER_MENU_ATTRIBUTE}]`)
  if (drawnMenu !== null) drawnMenu.style.opacity = '0'
  if (menuPlace !== null) atNextPaint(() => filterMenuPushedBack(drawn, menuPlace))
  else if (menu !== null) atNextPaint(() => placeFilterMenuLate(drawn, menu?.column ?? ''))
}
