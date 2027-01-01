// File: DomScreenSurface: reads the drawn table of a table window: where on the table a point is, the column edges, the changes of a column filter and of the typed word, and the range to draw again.
// @unit      UF-276   (docs/spec/05-07-design.md, table T-075)
// @component DomScreenSurface, layer Framework (table T-062)
// @purity    non-pure

import {
  UNASSIGNED_ROW_KEY,
  type ScreenPart,
  type SearchFilterChange,
  type VisibilityKey,
  type WindowName,
} from '../../adapter/screen-renderer/screen-renderer'
import type { ScreenRect } from '../../entity/layout-engine/screen-regions/screen-regions'
import { NOT_STORED_SEARCH_WINDOW_SIZES, boxStyle } from './dom-screen-surface'
import { leaveDateOnPressOutside, windowFocusOf, windowPartAt, windowPartOf, type PlacedWindow, type PointAsked } from './window-frame-drawing'
import { HOST_ESCAPE_KEY, HOST_TAB_KEY, isChorded, isDateEntry, isPlainEnter } from './field-editing'
import type { RowsShown } from './table-row-window'
import {
  ENTRY_ICON_ATTRIBUTE,
  FILTER_ENTRY,
  SEARCH_FILTER_BOUND_ATTRIBUTE,
  SEARCH_FILTER_COLUMN_ATTRIBUTE,
  SEARCH_FILTER_SEARCH_ATTRIBUTE,
  SEARCH_FILTER_VALUE_ATTRIBUTE,
  filterColumnAbove,
  filterMenuPlacedAfterDraw,
  type FilterMenuPlace,
} from './table-filter-menu-drawing'
import {
  DELAY_FIX_KEY_ATTRIBUTE,
  DELAY_FIX_PART_ATTRIBUTE,
  FIX_CHECK_COLUMN,
  fixPickOf,
  refuseTick,
  unchosenListOfTick,
} from './delay-fix-cells-drawing'
import {
  type PanelDraw,
  type TableWindowView,
  searchWindowPlaceOf,
  searchWindowBoxOf,
  tableBoxIn,
  NO_BORDER_ATTRIBUTE,
  COLUMN_ATTRIBUTE,
  SHOWN_ALL_ATTRIBUTE,
  VISIBILITY_KEY_ATTRIBUTE,
  SEARCH_JUMP_TASK_ATTRIBUTE,
  SEARCH_JUMP_COMMENT_BOX_ATTRIBUTE,
  SEARCH_JUMP_RELATED_ATTRIBUTE,
  SEARCH_JUMP_PROPERTY_ROW_ATTRIBUTE,
  UID_JOIN,
  type DrawnTable,
  type ColumnSizing,
  windowStyle,
  tableRowsKeeper,
  FIXED_COLUMN_ATTRIBUTE,
  TABLE_PANE_ATTRIBUTE,
  TABLE_PANES,
  filterMenuPlaceIn,
} from './search-window-drawing'
import { columnWidthPx, searchTableElement, widthOf, visibilityKeyOfRow } from './table-window-grid-drawing'

export const SEARCH_WORD_FIELD_ATTRIBUTE = 'data-search-word'

// Spec: RW-19
/** @purity non-pure */
export function drawnWithRowRevealed(draw: PanelDraw, reveal: (at: number) => void): PanelDraw {
  let revealedCount: number | null = null
  return /** @purity non-pure */ (panel, isChanged, anchorsOf) => {
    draw(panel, isChanged, anchorsOf)
    const revealed = panel?.rowRevealed ?? null
    if (revealed === null || revealed.count === revealedCount || panel?.shown === 'minimized') return
    revealedCount = revealed.count
    reveal(revealed.at)
  }
}

// Spec: SV-9, SV-12, SV-13
/** @purity pure */
export function panelPlacedOf(panel: TableWindowView, window: WindowName): PlacedWindow {
  const ratio = { width: NOT_STORED_SEARCH_WINDOW_SIZES['S-421'], height: NOT_STORED_SEARCH_WINDOW_SIZES['S-422'] }
  const place = searchWindowPlaceOf(panel, ratio)
  return { window, shown: panel.shown, place, box: searchWindowBoxOf(panel, ratio), range: panel.canvas }
}

// Spec: SV-18
/** @purity semi-pure-mutable */
function shownRightOf(tableBox: Element): number {
  const shown = tableBox.getBoundingClientRect()
  const inner = tableBox as Partial<HTMLElement>
  if (typeof inner.clientWidth !== 'number' || inner.clientWidth <= 0) return shown.right
  return Math.min(shown.right, shown.left + (inner.clientLeft ?? 0) + inner.clientWidth)
}

// Spec: GR-28, SV-18, RW-9, IMPS-689
// Why: on the heading row only, within S-465 of a column's right border; an entrance and GR-24 / GR-25 answer first.
/** @purity semi-pure-mutable */
function columnBorderAt(window: Element, placed: PlacedWindow, asked: PointAsked, widthFloor: number): NonNullable<ScreenPart['windowGrab']> | null {
  const head = window.querySelector('thead')
  const tableBox = tableBoxIn(window)
  if (head === null || tableBox === null || typeof head.getBoundingClientRect !== 'function') return null
  const row = head.getBoundingClientRect()
  if (asked.y < row.top || asked.y > row.bottom) return null
  const reach = NOT_STORED_SEARCH_WINDOW_SIZES['S-465']
  const shownRight = shownRightOf(tableBox)
  for (const cell of window.querySelectorAll('thead th')) {
    if (cell.getAttribute(NO_BORDER_ATTRIBUTE) !== null) continue
    const drawn = cell.getBoundingClientRect()
    if (Math.abs(asked.x - drawn.right) > reach || drawn.right > shownRight + reach || asked.x > shownRight) continue
    const column = cell.getAttribute(COLUMN_ATTRIBUTE) ?? ''
    const widthAtPress = Number(cell.getAttribute('data-width'))
    const widthCeiling = Math.max(shownRight - drawn.left, widthFloor)
    return { window: placed.window, region: 'columnBorder', column, widthAtPress, widthFloor, widthCeiling }
  }
  return null
}

// Spec: SV-7, IF-9
/** @purity semi-pure-mutable */
function headingColumnOf(start: Element, window: Element): string | null {
  for (let node: Element | null = start; node !== null && node !== window; node = node.parentElement) {
    if (node.tagName === 'TH') return node.getAttribute(COLUMN_ATTRIBUTE)
  }
  return null
}

// Spec: IF-9, GR-24, GR-25, GR-28, SJ-1, SV-7, T-023d
// Why: the heading word of a column answers as that column's IC-122 (SV-7), below the border band.
/** @purity semi-pure-mutable */
export function tableWindowPartAt(
  window: Element | null,
  placed: PlacedWindow | null,
  asked: PointAsked,
  role: string,
  widthFloor: number,
): ScreenPart | null {
  const answer = windowPartAt(window, placed, asked, windowPartOf(role))
  const first = asked.first
  if (window === null || placed === null || answer === null || answer.entry !== null || first === null || !window.contains(first)) return answer
  if (answer.windowGrab !== undefined) return answer
  const border = columnBorderAt(window, placed, asked, widthFloor)
  if (border !== null) return { ...answer, windowGrab: border }
  if (first.getAttribute(SHOWN_ALL_ATTRIBUTE) !== null || first.getAttribute(VISIBILITY_KEY_ATTRIBUTE) !== null) return answer
  const column = headingColumnOf(first, window)
  if (column !== null) return { ...answer, entry: FILTER_ENTRY, searchFilterColumn: column }
  return { ...answer, searchJumpTarget: searchJumpFrom(first, window) }
}

type SearchJumpCell = NonNullable<ScreenPart['searchJumpTarget']>

// Spec: SJ-1
/** @purity semi-pure-mutable */
function searchJumpFrom(start: Element, layer: Element): SearchJumpCell | null {
  for (let node: Element | null = start; node !== null && node !== layer; node = node.parentElement) {
    const task = node.getAttribute(SEARCH_JUMP_TASK_ATTRIBUTE)
    if (task !== null) return { kind: 'task', taskUid: Number(task), ...fixLandingFrom(node) }
    const box = node.getAttribute(SEARCH_JUMP_COMMENT_BOX_ATTRIBUTE)
    if (box !== null) return { kind: 'commentBox', commentBoxId: box }
  }
  return null
}

/** @purity semi-pure-mutable */
function fixLandingFrom(node: Element): { readonly relatedTaskUids?: readonly number[]; readonly propertyRowToOpen?: string } {
  const related = node.getAttribute(SEARCH_JUMP_RELATED_ATTRIBUTE)
  const field = node.getAttribute(SEARCH_JUMP_PROPERTY_ROW_ATTRIBUTE)
  return {
    ...(related === null || related === '' ? {} : { relatedTaskUids: related.split(UID_JOIN).map(Number) }),
    ...(field === null ? {} : { propertyRowToOpen: field }),
  }
}

// Spec: SV-5, SV-10, SV-11, SV-18, IMPS-2062
// Why: the same rows in the same order keep the drawn table (widths alone are written); other rows build it again.
/** @purity non-pure */
export function redrawInPlace(
  host: Document,
  drawnPanel: HTMLElement,
  panel: DrawnTable,
  box: ScreenRect,
  table: { readonly fontPx: number; readonly sizing: ColumnSizing; readonly isKept: boolean; readonly rows: TableRowsKeeper },
): void {
  drawnPanel.setAttribute('style', boxStyle(box) + windowStyle())
  const drawnTable = tableBoxIn(drawnPanel)
  if (drawnTable === null) return
  if (table.isKept) {
    columnWidthsRewrittenInPlace(drawnTable, panel.columns.map((column) => columnWidthPx(column, table.sizing)))
    table.rows.keepSizing(table.sizing)
    return
  }
  const shown = table.rows.shownFor(panel, table.fontPx, box.height)
  const redrawn = searchTableElement(host, panel, table.fontPx, table.sizing, shown)
  drawnTable.replaceWith(redrawn)
  table.rows.hold(redrawn, { table: panel, fontPx: table.fontPx, sizing: table.sizing, shown })
}

// Spec: SV-18, SV-6, MC-8, IMPS-2060
// Why: a width moves no row; each pane takes the widths of its own columns, and the heading cells keep theirs.
/** @purity non-pure */
function columnWidthsRewrittenInPlace(tableBox: Element, widths: readonly number[]): void {
  const headings = [...tableBox.querySelectorAll('thead th')]
  const changed = widths.flatMap((width, at) => (Number(headings[at]?.getAttribute('data-width')) === width ? [] : [at]))
  if (changed.length === 0 || headings.length !== widths.length) return
  for (const at of changed) headings[at]?.setAttribute('data-width', String(widths[at]))
  const fixedCount = headings.filter((cell) => cell.hasAttribute(FIXED_COLUMN_ATTRIBUTE)).length
  for (const pane of tableBox.querySelectorAll<HTMLElement>(`[${TABLE_PANE_ATTRIBUTE}]`)) {
    const name = pane.getAttribute(TABLE_PANE_ATTRIBUTE)
    if (name === TABLE_PANES.heading || name === TABLE_PANES.rows) continue
    const isFixed = name === TABLE_PANES.corner || name === TABLE_PANES.fixedRows
    const own = isFixed ? widths.slice(0, fixedCount) : widths.slice(fixedCount)
    const table = pane.querySelector<HTMLElement>('table')
    pane.style.width = `${widthOf(own)}px`
    if (table === null) continue
    table.style.width = `${widthOf(own)}px`
    const columns = table.querySelectorAll('col')
    own.forEach(/** @purity non-pure */ (width, at) => columns[at]?.setAttribute('style', `width:${width}px;`))
  }
}

// Spec: SV-7, IF-9
/** @purity semi-pure-mutable */
function filterChangeOf(control: HTMLInputElement | null, layer: Element, visibilityColumn: string, listedOf: () => ListedRows | null): SearchFilterChange | null {
  if (control === null || typeof control.getAttribute !== 'function') return null
  const pick = fixPickOf(control)
  if (pick !== null) return pick
  const shown = shownChangeOf(control, layer, visibilityColumn, listedOf)
  if (shown !== null) return shown
  const column = filterColumnAbove(control.parentElement, layer, false)
  if (column === null) return null
  const value = control.getAttribute(SEARCH_FILTER_VALUE_ATTRIBUTE)
  if (value !== null) return { kind: 'value', column, value, isShown: control.checked }
  const bound = control.getAttribute(SEARCH_FILTER_BOUND_ATTRIBUTE)
  if (bound !== 'since' && bound !== 'until') return null
  return { kind: 'bound', column, bound, day: control.value === '' ? null : control.value }
}

/** @purity pure */
function visibilityKeyFrom(written: string): VisibilityKey {
  return written === UNASSIGNED_ROW_KEY ? UNASSIGNED_ROW_KEY : Number(written)
}

// Spec: SQ-10, DT-8, RQ-1, TV-2, IMPS-2059
// Why: the heading's box names every listed row, so a check leaves the rows not listed; its clear takes every row (SQ-10).
// The listed rows come from the drawn table's rows, drawn or not; the boxes in the window are only the drawn ones.
/** @purity semi-pure-mutable */
function shownChangeOf(control: HTMLInputElement, layer: Element, column: string, listedOf: () => ListedRows | null): SearchFilterChange | null {
  const one = control.getAttribute(VISIBILITY_KEY_ATTRIBUTE)
  if (one !== null) return { kind: 'shown', column, keys: [visibilityKeyFrom(one)], isShown: control.checked }
  if (control.getAttribute(SHOWN_ALL_ATTRIBUTE) === null) return null
  const known = listedOf()
  const listed = known?.keys ?? [...layer.querySelectorAll(`[${VISIBILITY_KEY_ATTRIBUTE}]`)].map((box) => visibilityKeyFrom(box.getAttribute(VISIBILITY_KEY_ATTRIBUTE) ?? ''))
  const fixKeys = known?.fixKeys ?? [...layer.querySelectorAll(`[${DELAY_FIX_PART_ATTRIBUTE}="check"]`)].map((box) => box.getAttribute(DELAY_FIX_KEY_ATTRIBUTE) ?? '')
  return { kind: 'shown', column, keys: listed, isShown: control.checked, isHeading: true, fixKeys }
}

export interface ListedRows {
  readonly keys: readonly VisibilityKey[]
  readonly fixKeys: readonly string[]
}

// Spec: SQ-10, DT-8, RQ-1, FM-1, IMPS-2059
// Why: the rows that would carry a Visibility box or a fix check if every row were drawn (fillBodyCell's choice).
/** @purity pure */
export function listedRowsOf(table: DrawnTable): ListedRows {
  const showAt = table.showAt ?? null
  const hasCheck = table.columns.some((column) => column.column === FIX_CHECK_COLUMN)
  const unfixed = showAt === null ? [] : table.rows.filter((row) => (row.fix ?? null) === null)
  const keys = unfixed.flatMap((row) => visibilityKeyOfRow(row) ?? [])
  const fixKeys = hasCheck ? table.rows.flatMap((row) => (row.fix === null || row.fix === undefined || row.fix.check === 'none' ? [] : [row.fix.key])) : []
  return { keys, fixKeys }
}

const HOST_ENTER_KEY = 'Enter'
const HOST_CALENDAR_KEYS: ReadonlySet<string> = new Set([' ', 'F4'])
const HOST_PRESS_ENDS: ReadonlySet<string> = new Set(['pointerup', 'pointercancel'])
const HOST_AFTER_PRESS: readonly string[] = [...HOST_PRESS_ENDS, 'pointermove', 'keyup']

// Why: isTyping tells a digit from a day picked in the calendar, which opens by a press or by one of its own keys.
type KeyedDateState = { readonly kind: 'idle' } | { readonly kind: 'keyed'; readonly control: HTMLInputElement; readonly valueAtStart: string; readonly isTyping: boolean }

type HeldDrawState = { readonly kind: 'free' } | { readonly kind: 'pressing' | 'released'; readonly control: Element }

/** @purity semi-pure-mutable */
function isListOrCalendarOpen(control: Element): boolean {
  try {
    return control.isConnected && control.matches(':open')
  } catch {
    return false
  }
}

// Spec: IN-6, IN-1, IMPS-2055
// Why: a redraw under a press takes the pressed box, list or button away, so the drawing waits; the settled day does not.
/** @purity non-pure */
function heldDrawOf(host: Document | undefined, ask: () => void) {
  let state: HeldDrawState = { kind: 'free' }
  /** @purity non-pure */
  const follow = (event: Event): void => {
    if (state.kind === 'pressing' && HOST_PRESS_ENDS.has(event.type)) state = { kind: 'released', control: state.control }
    if (state.kind === 'released' && !isListOrCalendarOpen(state.control)) ask()
  }
  return {
    /** @purity non-pure */
    begin: (control: Element): void => {
      if (state.kind === 'free') HOST_AFTER_PRESS.forEach((type) => host?.addEventListener?.(type, follow, true))
      state = { kind: 'pressing', control }
    },
    /** @purity non-pure */
    isHeld: (): boolean => {
      if (state.kind === 'free') return false
      if (state.kind === 'pressing' || isListOrCalendarOpen(state.control)) return true
      state = { kind: 'free' }
      HOST_AFTER_PRESS.forEach((type) => host?.removeEventListener?.(type, follow, true))
      return false
    },
  }
}

// Spec: IN-6, IN-5a, SV-7, FM-8
// Why: the one place that settles a keyed day or puts it back; each digit changes the host's value (year 2 is 0002).
/** @purity non-pure */
function keyedDateHoldOf(layer: HTMLElement, settled: (control: HTMLInputElement) => void, isEnterTaken: () => boolean) {
  let state: KeyedDateState = { kind: 'idle' }
  /** @purity non-pure */
  const settle = (): void => {
    const held = state
    state = { kind: 'idle' }
    if (held.kind === 'idle') return
    if (held.control.validity?.valid === false) held.control.value = held.valueAtStart
    else if (held.control.value !== held.valueAtStart) settled(held.control)
  }
  const isEmptied = (control: HTMLInputElement): boolean => control.value === '' && control.validity?.badInput !== true
  layer.addEventListener('keydown', /** @purity non-pure */ (event: KeyboardEvent) => {
    const control = event.target as HTMLInputElement | null
    if (control === null || !isDateEntry(control)) return
    if (isPlainEnter(event)) return isEnterTaken() ? undefined : settle()
    const isTyping = ![HOST_TAB_KEY, HOST_ESCAPE_KEY, HOST_ENTER_KEY].includes(event.key) && !HOST_CALENDAR_KEYS.has(event.key) && !isChorded(event)
    if (state.kind === 'keyed' && state.control === control) state = { ...state, isTyping }
    else if (isTyping) {
      settle()
      state = { kind: 'keyed', control, valueAtStart: control.value, isTyping }
    }
  })
  // Why: the host raises input for the first part deleted only, so the key going up tells that the last part is gone (IN-6).
  layer.addEventListener('keyup', /** @purity non-pure */ () => {
    if (state.kind === 'keyed' && state.isTyping && isEmptied(state.control)) settle()
  })
  layer.addEventListener('focusout', settle)
  return {
    settle,
    isKeyed: (): boolean => state.kind === 'keyed',
    /** @purity non-pure */
    isAnswered: (control: HTMLInputElement | null): boolean => {
      if (state.kind === 'idle' || control !== state.control) return false
      if (!state.isTyping || isEmptied(state.control)) settle()
      return true
    },
    /** @purity non-pure */
    isPressOutside: (pressed: Element | null): boolean => {
      if (state.kind === 'idle') return false
      if (pressed !== state.control) return true
      state = { ...state, isTyping: false }
      return false
    },
  }
}

// Spec: WB-8, WB-9, GR-28
/** @purity pure */
function drawnPanelAtPlaceOf(drawn: TableWindowView, asked: TableWindowView): TableWindowView {
  const widths = new Map(asked.columns.map((column) => [column.column, column.width]))
  const columns = drawn.columns.map((column) => ({ ...column, width: widths.get(column.column) ?? column.width }))
  return { ...drawn, at: asked.at, size: asked.size, canvas: asked.canvas, columns }
}

// Spec: IN-6, WB-8
// Why: a declined drawing is owed, so the next frame draws it; a window that closes is never kept on the screen.
// Meanwhile the drawn window still follows the pointer that moves it: its place and widths rebuild no control.
/** @purity non-pure */
export function drawnUnlessHeld(draw: PanelDraw, isDrawHeld: () => boolean): PanelDraw {
  let isOwed = false
  let drawn: TableWindowView | null = null
  return /** @purity non-pure */ (panel, isChanged, anchorsOf) => {
    isOwed = isOwed || isChanged
    if (!isOwed) return
    if (panel !== null && panel !== undefined && isDrawHeld()) {
      if (isChanged && drawn !== null) draw(drawnPanelAtPlaceOf(drawn, panel), true, anchorsOf)
      return
    }
    isOwed = false
    drawn = panel ?? null
    draw(panel, true, anchorsOf)
  }
}

// Why: input, the one event T-078 lets this layer hear; a check mark or a whole date is settled (IF-9, SV-7).
/** @purity non-pure */
export function filterChangeWatch(
  layer: HTMLElement,
  onChanged: () => void,
  visibilityColumn: string,
  listedOf: () => ListedRows | null = () => null,
  hands: { readonly host?: Document; readonly isEnterTaken?: () => boolean } = {},
): { readonly takeFilterChanges: () => readonly SearchFilterChange[]; readonly settleOnPressOutside: (event: Event) => void; readonly isDrawHeld: () => boolean } {
  let changes: readonly SearchFilterChange[] = []
  /** @purity non-pure */
  const noteChange = (control: HTMLInputElement | null): void => {
    const change = filterChangeOf(control, layer, visibilityColumn, listedOf)
    if (change === null) return
    changes = [...changes, change]
    // Why: an emptied fix date means the proposed day again (IMPS-664); with no tick to take off, no redraw puts it back.
    if (control !== null && change.kind === 'fixPick' && change.part === 'date' && change.value === '') control.value = control.getAttribute('value') ?? ''
    onChanged()
  }
  const keyedDate = keyedDateHoldOf(layer, noteChange, hands.isEnterTaken ?? (() => false))
  const heldDraw = heldDrawOf(hands.host, onChanged)
  layer.addEventListener('input', /** @purity non-pure */ (event: Event) => {
    const control = event.target as HTMLInputElement | null
    if (keyedDate.isAnswered(control)) return
    const unchosen = unchosenListOfTick(control, layer)
    if (unchosen !== null) return refuseTick(event.target as HTMLInputElement, unchosen)
    noteChange(control)
  })
  /** @purity non-pure */
  const settleOnPressOutside = (event: Event): void => {
    const pressed = event.target as Element | null
    // Trap: note the press first; the focus leaving the field settles the day too, and the drawing would not wait.
    if (keyedDate.isPressOutside(pressed)) {
      if (pressed !== null && layer.contains(pressed)) heldDraw.begin(pressed)
      keyedDate.settle()
    }
    if (hands.host !== undefined) leaveDateOnPressOutside(hands.host, layer, pressed)
  }
  /** @purity non-pure */
  const takeFilterChanges = (): readonly SearchFilterChange[] => {
    const taken = changes
    changes = []
    return taken
  }
  return { takeFilterChanges, settleOnPressOutside, isDrawHeld: () => keyedDate.isKeyed() || heldDraw.isHeld() }
}

const FOCUS_MARKS: readonly string[] = [
  SEARCH_WORD_FIELD_ATTRIBUTE,
  SEARCH_FILTER_SEARCH_ATTRIBUTE,
  SEARCH_FILTER_VALUE_ATTRIBUTE,
  SEARCH_FILTER_BOUND_ATTRIBUTE,
  ENTRY_ICON_ATTRIBUTE,
  SEARCH_FILTER_COLUMN_ATTRIBUTE,
  DELAY_FIX_KEY_ATTRIBUTE,
  DELAY_FIX_PART_ATTRIBUTE,
]

export const WINDOW_FOCUS = windowFocusOf(FOCUS_MARKS, SEARCH_WORD_FIELD_ATTRIBUTE)

// Spec: SV-2, SV-5, IF-9
/** @purity non-pure */
export function typedWordWatch(layer: HTMLElement, onWordTyped: () => void): { readonly takeTypedWord: () => string | null } {
  let typed: string | null = null
  let isComposing = false
  /** @purity non-pure */
  const wordFieldOf = (event: Event): HTMLInputElement | null => {
    const field = event.target as HTMLInputElement | null
    if (field === null || typeof field.getAttribute !== 'function' || field.getAttribute(SEARCH_WORD_FIELD_ATTRIBUTE) === null) return null
    return field
  }
  // Why: a letter still being converted is not yet a word; sending it redraws the field and drops the composition (DFC-3302).
  layer.addEventListener('compositionstart', /** @purity non-pure */ (event: Event) => {
    if (wordFieldOf(event) !== null) isComposing = true
  })
  layer.addEventListener('compositionend', /** @purity non-pure */ (event: Event) => {
    const field = wordFieldOf(event)
    if (field === null) return
    isComposing = false
    typed = field.value
    onWordTyped()
  })
  layer.addEventListener('input', /** @purity non-pure */ (event: Event) => {
    const field = wordFieldOf(event)
    if (field === null) return
    if (isComposing || (event as { readonly isComposing?: unknown }).isComposing === true) return
    typed = field.value
    onWordTyped()
  })
  /** @purity non-pure */
  const takeTypedWord = (): string | null => {
    const word = typed
    typed = null
    return word
  }
  return { takeTypedWord }
}

// Spec: SV-7, SV-18
/** @purity pure */
export function tableKeyOf(table: DrawnTable, fontPx: number, filterMenu: unknown): string {
  return JSON.stringify([table.rows, table.columns.map((column) => ({ ...column, width: null })), fontPx, filterMenu])
}

// Spec: SV-6, SV-7, SV-9, IMPS-2061
// Trap: the typed filter word goes back before the filter is placed; it narrows the list the placing measures.
/** @purity non-pure */
export function placeDrawnPanel(
  layer: HTMLElement,
  drawn: HTMLElement,
  panel: TableWindowView,
  keepFilterSearch: (menu: TableWindowView['filterMenu']) => void,
  menuPlace: FilterMenuPlace | null,
): void {
  layer.replaceChildren(drawn)
  keepFilterSearch(panel.filterMenu)
  filterMenuPlacedAfterDraw(drawn, panel.filterMenu, menuPlace, filterMenuPlaceIn)
}

export interface HeldTable {
  readonly table: DrawnTable
  readonly fontPx: number
  readonly sizing: ColumnSizing
  readonly shown: RowsShown
}

export type TableRowsKeeper = ReturnType<typeof tableRowsKeeper>
