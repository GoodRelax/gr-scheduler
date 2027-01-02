// File: DomScreenSurface: the tooltips, placed under what they point at.
// @unit      UF-112  (docs/spec/05-07-design.md, table T-075)
// @component DomScreenSurface, layer Framework (table T-062)
// @purity    non-pure

import {
  UI_PART_NAMES,
  type ScreenPart,
  type Tooltip,
  type TooltipAnchor,
} from '../../adapter/screen-renderer/screen-renderer'
import {
  NOT_STORED_HELP_SIZES,
  PAINT,
  STYLE,
  anchorKey,
  appendAssignment,
  made,
} from './dom-screen-surface'
import { ENTRY_ICON_ATTRIBUTE } from './table-filter-menu-drawing'

type Point = { readonly x: number; readonly y: number }

type Size = { readonly width: number; readonly height: number }

const WINDOW_SIDES = 2

const LINE_BREAK = '\n'

const LABEL_GAP = ' '

const LABEL_STYLE = 'display:inline-block;text-align:right;white-space:pre;'

const PART_STYLE = 'display:inline-block;white-space:pre;'

export interface TooltipMarks {
  readonly anchorRights: WeakMap<Element, number>
  readonly points: WeakMap<Element, { readonly at: Point; readonly ink: string }>
  readonly columns: WeakMap<Element, readonly (readonly HTMLElement[])[]>
  readonly shownPointTips: WeakMap<Element, string>
}

/** @purity pure */
export function tooltipMarksOf(): TooltipMarks {
  return { anchorRights: new WeakMap(), points: new WeakMap(), columns: new WeakMap(), shownPointTips: new WeakMap() }
}

// Spec: EZ-2, IN-7
// Why: border-box, so the cap holds the padding and the border too; content-box let a capped tip end past S-339 (DFC-1476).
/** @purity pure */
function tooltipStyle(): string {
  return (
    `${STYLE.tooltip}font-size:${NOT_STORED_HELP_SIZES['S-204']}em;box-sizing:border-box;` +
    `max-width:calc(100vw - ${WINDOW_SIDES * NOT_STORED_HELP_SIZES['S-339']}px);`
  )
}

// Spec: IN-3, EZ-2, UZ-2
/** @purity non-pure */
export function tooltipElement(
  host: Document,
  tip: Tooltip,
  anchorFor: (key: string, anchor: TooltipAnchor) => HTMLElement | undefined,
  marks: TooltipMarks,
): HTMLElement {
  const key = anchorKey(tip.anchor)
  const drawn = made(host, 'div', tooltipStyle())
  drawn.setAttribute('role', 'tooltip')
  drawn.setAttribute('data-anchor', key)
  if (tip.rows === undefined) appendTextLines(host, drawn, tip.assignment ? `${tip.text} ` : tip.text)
  else marks.columns.set(drawn, appendTooltipRows(host, drawn, tip.rows))
  if (tip.assignment) appendAssignment(host, drawn, tip.assignment, true)

  if (tip.at !== undefined) {
    const placed = { at: tip.at, ink: tipInkOf(tip.anchor) }
    drawn.setAttribute('style', pointTipStyle(tip.at.x, tip.at.y + NOT_STORED_HELP_SIZES['S-460'], placed.ink))
    marks.points.set(drawn, placed)
    return drawn
  }

  const anchored = anchorFor(key, tip.anchor)
  if (anchored === undefined) {
    drawn.setAttribute('style', tooltipStyle() + 'left:0;top:0;')
    return drawn
  }
  const foundAt = anchored.getBoundingClientRect()
  drawn.setAttribute('style', tooltipStyle() + `left:${foundAt.left}px;top:${foundAt.bottom}px;`)
  marks.anchorRights.set(drawn, foundAt.right)
  return drawn
}

// Spec: EZ-6, IN-7
/** @purity non-pure */
function appendTextLines(host: Document, drawn: HTMLElement, text: string): void {
  const lines = text.split(LINE_BREAK)
  if (lines.length === 1) {
    const words = made(host, 'span', '')
    words.textContent = text
    drawn.append(words)
    return
  }
  for (const line of lines) {
    const row = made(host, 'div', '')
    row.textContent = line
    drawn.append(row)
  }
}

// Spec: TL-14, S-621, S-622
/** @purity pure */
function noteStyle(): string {
  return (
    `white-space:pre-wrap;overflow-wrap:anywhere;max-width:${NOT_STORED_HELP_SIZES['S-621']}em;` +
    `display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:${NOT_STORED_HELP_SIZES['S-622']};overflow:hidden;`
  )
}

// Spec: TL-13
// Why: one box per line, so every reader (innerText too) keeps a line whole; the label boxes are widened to one width after layout.
/** @purity non-pure */
function appendTooltipRows(
  host: Document,
  drawn: HTMLElement,
  rows: NonNullable<Tooltip['rows']>,
): readonly (readonly HTMLElement[])[] {
  const columns: HTMLElement[][] = [[]]
  for (const row of rows) {
    const line = made(host, 'div', row.kind === 'note' ? noteStyle() : '')
    if (row.kind === 'labeled') {
      const label = made(host, 'span', LABEL_STYLE)
      label.textContent = `${row.label}${LABEL_GAP}`
      line.append(label, valueOf(host, row, columns))
      columns[0]?.push(label)
    } else {
      line.textContent = row.text
    }
    drawn.append(line)
  }
  return columns
}

// Spec: TL-13
/** @purity non-pure */
function valueOf(host: Document, row: { readonly value: string; readonly parts?: readonly string[] }, columns: HTMLElement[][]): HTMLElement {
  const value = made(host, 'span', '')
  if (row.parts === undefined) {
    value.textContent = row.value
    return value
  }
  row.parts.forEach(/** @purity non-pure */ (part, at) => {
    const cell = made(host, 'span', PART_STYLE)
    cell.textContent = part
    value.append(cell)
    const column = columns[at + 1] ?? []
    column.push(cell)
    columns[at + 1] = column
  })
  return value
}

// Why: measured, not guessed from a character count: in a proportional face only the widest label's own width lines the colons up.
/** @purity non-pure */
function alignLabels(drawn: Element, marks: TooltipMarks): void {
  const columns = marks.columns.get(drawn) ?? []
  columns.forEach(/** @purity non-pure */ (cells, at) => {
    if (cells.length === 0) return
    const widest = Math.max(...cells.map((cell) => cell.getBoundingClientRect().width))
    const style = at === 0 ? LABEL_STYLE : PART_STYLE
    for (const cell of cells) cell.setAttribute('style', `${style}width:${widest}px;`)
  })
}

/** @purity pure */
function tipInkOf(anchor: TooltipAnchor): string {
  return anchor.kind === 'baseline' ? `color:${PAINT.quiet};` : ''
}

/** @purity pure */
function pointTipStyle(left: number, top: number, ink: string): string {
  return tooltipStyle() + `${ink}left:${left}px;top:${top}px;`
}

// Spec: IN-7, S-460
// Why: one placing for every tip at the pointer's point (EZ-6, DC-3, CU-3); S-460 is never scaled.
/** @purity pure */
export function pointTipPlace(point: Point, size: Size, room: Size): { readonly left: number; readonly top: number } {
  const offset = NOT_STORED_HELP_SIZES['S-460']
  const margin = NOT_STORED_HELP_SIZES['S-339']
  const rightTurned = point.x + size.width > room.width - margin ? point.x - size.width : point.x
  const left = Math.max(margin, rightTurned)
  const below = point.y + offset
  const above = point.y - offset - size.height
  const isTurnedUp = below + size.height > room.height - margin && above >= margin
  return { left, top: isTurnedUp ? above : below }
}

type Box = { readonly left: number; readonly top: number; readonly right: number; readonly bottom: number }

// Spec: EZ-6, DC-3, IN-7
// Why: right below the DC-3 readout, never over it (CR-870); turned back as IN-7 turns a point tip.
/** @purity pure */
export function belowReadoutPlace(readout: Box, size: Size, room: Size): { readonly left: number; readonly top: number } {
  const margin = NOT_STORED_HELP_SIZES['S-339']
  const rightTurned = readout.left + size.width > room.width - margin ? readout.right - size.width : readout.left
  const left = Math.max(margin, rightTurned)
  const below = readout.bottom
  const above = readout.top - size.height
  const isTurnedUp = below + size.height > room.height - margin && above >= margin
  return { left, top: isTurnedUp ? above : below }
}

/** @purity non-pure */
function placePointTipsBelowReadout(layer: HTMLElement, readoutLayer: HTMLElement, marks: TooltipMarks): void {
  const readout = readoutLayer.firstElementChild
  if (readout === null) return
  const tips = Array.from(layer.children).filter((drawn) => marks.points.has(drawn))
  if (tips.length === 0) return
  const room = layer.getBoundingClientRect()
  const shown = readout.getBoundingClientRect()
  const box = { left: shown.left - room.left, top: shown.top - room.top, right: shown.right - room.left, bottom: shown.bottom - room.top }
  for (const drawn of tips) {
    const point = marks.points.get(drawn)
    if (point === undefined) continue
    const placed = belowReadoutPlace(box, drawn.getBoundingClientRect(), room)
    const style = pointTipStyle(placed.left, placed.top, point.ink)
    if (drawn.getAttribute('style') !== style) drawn.setAttribute('style', style)
  }
}

// Spec: EZ-2, IN-7
// Why: measured once, when shown: the surface places again only for a changed set, never for a resize (IN-7, JDG-728).
/** @purity non-pure */
export function keepTooltipsInside(layer: HTMLElement, marks: TooltipMarks): void {
  const tooltips = Array.from(layer.children)
  if (!tooltips.some((drawn) => marks.anchorRights.has(drawn) || marks.points.has(drawn))) return
  const room = layer.getBoundingClientRect()
  const margin = NOT_STORED_HELP_SIZES['S-339']
  for (const drawn of tooltips) {
    alignLabels(drawn, marks)
    const point = marks.points.get(drawn)
    if (point !== undefined) {
      const placed = pointTipPlace(point.at, drawn.getBoundingClientRect(), room)
      drawn.setAttribute('style', pointTipStyle(placed.left, placed.top, point.ink))
      continue
    }
    const anchorRight = marks.anchorRights.get(drawn)
    if (anchorRight === undefined) continue
    const size = drawn.getBoundingClientRect()
    const fitsRight = size.right <= room.right - margin
    if (fitsRight && size.left >= room.left + margin) continue
    const left = Math.max(room.left + margin, fitsRight ? size.left : anchorRight - size.width)
    drawn.setAttribute('style', tooltipStyle() + `left:${left}px;top:${size.top}px;`)
  }
}

/** @purity non-pure */
export function tooltipAnchorTable(root: HTMLElement) {
  // Why: one map per part, not one for the screen: a single map keeps detached nodes of rebuilt
  // parts, which measure to nothing and put a tooltip in the top-left corner.
  const anchorsByPart = new Map<string, Map<string, HTMLElement>>()

  /** @purity non-pure */
  function anchorsOf(name: string): Map<string, HTMLElement> {
    const held = anchorsByPart.get(name) ?? new Map<string, HTMLElement>()
    held.clear()
    anchorsByPart.set(name, held)
    return held
  }

  /** @purity semi-pure-mutable */
  function anchorFor(key: string, anchor: TooltipAnchor): HTMLElement | undefined {
    for (const held of anchorsByPart.values()) {
      const found = held.get(key)
      if (found !== undefined) return found
    }
    if (anchor.kind !== 'icon' || anchor.taskGroupId !== undefined) return undefined
    if (anchor.hyperlinkFigure !== undefined) return hyperlinkMarkOf(root.ownerDocument, anchor.hyperlinkFigure)
    return root.querySelector<HTMLElement>(`[data-icon="${anchor.icon}"]`) ?? undefined
  }

  return { anchorsOf, anchorFor }
}

// Spec: DC-3, CU-3, IN-7, EZ-6
/** @purity non-pure */
export function showPointTip(
  host: Document,
  layer: HTMLElement,
  tip: { readonly lines: readonly string[]; readonly at: Point } | undefined,
  marks: TooltipMarks,
  tipsLayer?: HTMLElement,
): void {
  drawPointTip(host, layer, tip, marks)
  if (tipsLayer !== undefined) placePointTipsBelowReadout(tipsLayer, layer, marks)
}

// Spec: DC-3, CU-3, IN-7
// Why: placed after it is in the layer, since only then does it have a size to turn back by.
// Trap: the layer carries no data-role, so readScreenPartAt never answers it and a press reaches the chart.
/** @purity non-pure */
function drawPointTip(
  host: Document,
  layer: HTMLElement,
  tip: { readonly lines: readonly string[]; readonly at: Point } | undefined,
  marks: TooltipMarks,
): void {
  const key = tip === undefined ? '' : JSON.stringify(tip)
  if (marks.shownPointTips.get(layer) === key) return
  marks.shownPointTips.set(layer, key)
  if (tip === undefined) {
    if (layer.firstElementChild !== null) layer.replaceChildren()
    return
  }
  const box = made(host, 'div', readoutStyle(tip.at.x, tip.at.y))
  for (const line of tip.lines) {
    const drawn = made(host, 'div', '')
    drawn.textContent = line
    box.append(drawn)
  }
  layer.replaceChildren(box)
  const placed = pointTipPlace(tip.at, box.getBoundingClientRect(), layer.getBoundingClientRect())
  box.setAttribute('style', readoutStyle(placed.left, placed.top))
}

/** @purity pure */
function readoutStyle(x: number, y: number): string {
  const size = `max(${NOT_STORED_HELP_SIZES['S-340']}px, ${NOT_STORED_HELP_SIZES['S-334']}em)`
  return (
    `${STYLE.tooltip}font-size:${size};` +
    `pointer-events:none;white-space:nowrap;max-width:none;left:${x}px;top:${y}px;`
  )
}

// Spec: IMPS-2031, EZ-2
// Why: the mark SvgRenderer draws on the Schedule Canvas, which lies outside the surface's own tree.
const HYPERLINK_MARK = '[data-grs-hyperlink="icon"]'
const HYPERLINK_ICON = 'IC-171'

/** @purity semi-pure-mutable */
function hyperlinkMarkOf(host: Document, figure: string): HTMLElement | undefined {
  for (const mark of host.querySelectorAll<HTMLElement>(HYPERLINK_MARK)) {
    if (mark.getAttribute('data-figure') === figure) return mark
  }
  return undefined
}

// Spec: IMPS-2031, EZ-2, U-32
// Why: answered as the icon IC-171 on the Schedule Canvas, so EZ-2 shows its hint as for every other icon;
// the figure key tells one task's or comment box's mark from another's.
/** @purity semi-pure-mutable */
export function hyperlinkMarkPartOf(first: Element | null): ScreenPart | null {
  const figure = first?.closest(HYPERLINK_MARK)?.getAttribute('data-figure') ?? null
  if (figure === null) return null
  return {
    part: UI_PART_NAMES['U-32'], entry: HYPERLINK_ICON, format: null, taskGroupId: null, resourceUid: null,
    dividerPanel: null, notificationDismissKey: null, hyperlinkFigure: figure,
  }
}

type CellTooltipState = 'hidden' | 'waiting' | 'hovered' | 'focused' | 'dismissed'
type CellTooltipEvent = 'PointerEntered' | 'FocusEntered' | 'PointerLeft' | 'FocusLeft' | 'DelayElapsed' | 'EscapePressed' | 'Cleared' | 'OtherEntered'

type CellTooltipTransitions = Readonly<Record<CellTooltipState, CellTooltipState | 'ignore'>>

// Spec: RW-21, IN-4
// Why: after Esc only another cell or entry ends the dismissal; blank room, a scroll or a redraw does not.
export const cellTooltipStateMachine: Readonly<Record<CellTooltipEvent, CellTooltipTransitions>> = {
  PointerEntered: { hidden: 'waiting', waiting: 'waiting', hovered: 'waiting', focused: 'waiting', dismissed: 'ignore' },
  FocusEntered: { hidden: 'focused', waiting: 'focused', hovered: 'focused', focused: 'focused', dismissed: 'ignore' },
  PointerLeft: { hidden: 'ignore', waiting: 'hidden', hovered: 'hidden', focused: 'ignore', dismissed: 'ignore' },
  FocusLeft: { hidden: 'ignore', waiting: 'ignore', hovered: 'ignore', focused: 'hidden', dismissed: 'ignore' },
  DelayElapsed: { hidden: 'ignore', waiting: 'hovered', hovered: 'ignore', focused: 'ignore', dismissed: 'ignore' },
  EscapePressed: { hidden: 'ignore', waiting: 'ignore', hovered: 'dismissed', focused: 'dismissed', dismissed: 'ignore' },
  Cleared: { hidden: 'ignore', waiting: 'hidden', hovered: 'hidden', focused: 'hidden', dismissed: 'ignore' },
  OtherEntered: { hidden: 'ignore', waiting: 'ignore', hovered: 'ignore', focused: 'ignore', dismissed: 'hidden' },
}

// Spec: RW-21, IN-7
/** @purity pure */
export function cellTooltipPlace(cell: Box, size: Size, room: Size): { readonly left: number; readonly top: number } {
  const margin = NOT_STORED_HELP_SIZES['S-339']
  const rightLimit = room.width - margin
  const aligned = cell.left + size.width <= rightLimit ? cell.left : cell.right - size.width
  const left = Math.max(margin, Math.min(aligned, rightLimit - size.width))
  return { left, top: cell.bottom + size.height <= room.height ? cell.bottom : Math.max(0, cell.top - size.height) }
}

/** @purity semi-pure-mutable */
function readTableCell(target: EventTarget | null): HTMLElement | null {
  return (target as HTMLElement | null)?.closest?.<HTMLElement>('[data-table-cell]') ?? null
}

/** @purity semi-pure-mutable */
function readTableEntry(target: EventTarget | null): HTMLElement | null {
  return readTableCell(target) ?? (target as HTMLElement | null)?.closest?.<HTMLElement>(`[${ENTRY_ICON_ATTRIBUTE}]`) ?? null
}

/** @purity semi-pure-mutable */
function readTableRow(target: EventTarget | null): string | null {
  return readTableCell(target)?.closest('[data-row-at]')?.getAttribute('data-row-at') ?? null
}

/** @purity semi-pure-mutable */
function readTablePlace(target: EventTarget | null): string {
  return `${readTableRow(target)} ${readTableCell(target)?.getAttribute('data-table-cell')}`
}

// Why: a list's own text is all its choices and a date field has none, so each gives the value it shows.
/** @purity semi-pure-mutable */
function readTableCellText(cell: HTMLElement): string {
  const list = cell.querySelector<HTMLSelectElement>('select')
  if (list !== null) return list.selectedOptions[0]?.textContent ?? ''
  const field = cell.querySelector<HTMLInputElement>('input[type="date"]')
  return `${field?.value.replaceAll('-', '/') ?? ''}${cell.textContent}`.trim()
}

// Spec: RW-21, FM-8
// Why: a list clips its own text and its cell never overflows, so the width the chosen text asks for is read from a list that holds it alone.
/** @purity non-pure */
function isChosenTextClipped(host: Document, list: HTMLSelectElement): boolean {
  const probe = made(host, 'select', 'position:absolute;visibility:hidden;width:max-content;max-width:none;margin:0;font:inherit;')
  const option = host.createElement('option')
  option.textContent = list.selectedOptions[0]?.textContent ?? ''
  probe.append(option)
  list.parentElement?.append(probe)
  const askedPx = probe.getBoundingClientRect().width
  probe.remove()
  return askedPx > list.getBoundingClientRect().width + SUBPIXEL
}

/** @purity non-pure */
function isTableCellClipped(host: Document, cell: HTMLElement): boolean {
  if (cell.scrollWidth > cell.clientWidth) return true
  const list = cell.querySelector<HTMLSelectElement>('select')
  return list !== null && isChosenTextClipped(host, list)
}

// Section: Table cell tooltips
/** @purity non-pure */
function drawCellTooltip(host: Document, layer: HTMLElement, window: HTMLElement, cell: HTMLElement): void {
  const room = layer.getBoundingClientRect()
  const anchor = cell.getBoundingClientRect()
  const widthPx = window.firstElementChild?.getBoundingClientRect().width ?? room.width
  const tip = made(host, 'div', tooltipStyle() + `max-width:min(${widthPx}px,calc(100vw - ${WINDOW_SIDES * NOT_STORED_HELP_SIZES['S-339']}px));overflow-wrap:anywhere;`)
  tip.setAttribute('role', 'tooltip')
  tip.textContent = readTableCellText(cell)
  layer.replaceChildren(tip)
  const place = cellTooltipPlace(anchor, tip.getBoundingClientRect(), room)
  tip.style.left = `${place.left}px`
  tip.style.top = `${place.top}px`
}

/** @purity non-pure */
function delayTimerOf(delayMs: number | undefined, onElapsed: () => void) {
  let timer: ReturnType<typeof setTimeout> | undefined
  return {
    stop: (): void => clearTimeout(timer),
    /** @purity non-pure */
    restart(): void {
      clearTimeout(timer)
      timer = setTimeout(onElapsed, delayMs)
    },
  }
}

interface CellTooltipTarget {
  readonly cell: HTMLElement | null
  // Why: the place and the text, not the node: a redraw makes the node anew under a still pointer.
  readonly key: string
}

// Why: two widths of one list differ by a part of a pixel under a browser zoom.
const SUBPIXEL = 0.5

const NO_CELL_TARGET: CellTooltipTarget = { cell: null, key: '' }

interface CellTooltipPlace {
  readonly host: Document
  readonly windows: readonly HTMLElement[]
  readonly layer: HTMLElement
}

// Spec: RW-21
/** @purity non-pure */
function cellTooltipHoldOf({ host, windows, layer }: CellTooltipPlace, delayMs: number | undefined) {
  let currentCellTooltipState: CellTooltipState = 'hidden'
  let held = NO_CELL_TARGET
  const delay = delayTimerOf(delayMs, () => dispatch('DelayElapsed'))

  /** @purity non-pure */
  function dispatch(event: CellTooltipEvent, entered = held): void {
    const target = cellTooltipStateMachine[event][currentCellTooltipState]
    if (target === 'ignore') return
    currentCellTooltipState = target
    held = target === 'hidden' ? NO_CELL_TARGET : entered
    delay.stop()
    layer.replaceChildren()
    if (target === 'waiting') delay.restart()
    if (target !== 'hovered' && target !== 'focused') return
    if (!drawHeld()) dispatch('Cleared')
  }

  // Why: a cell a redraw took off its window has no place to stand at.
  /** @purity non-pure */
  function drawHeld(): boolean {
    const { cell } = held
    const window = cell === null ? undefined : windows.find((one) => one.contains(cell))
    if (cell === null || window === undefined) return false
    drawCellTooltip(host, layer, window, cell)
    return true
  }

  /** @purity non-pure */
  function enterCell(event: 'PointerEntered' | 'FocusEntered', cell: HTMLElement | null, entry: HTMLElement | null): void {
    const text = cell === null ? '' : readTableCellText(cell)
    const entered = { cell, key: `${readTablePlace(entry)} ${text}` }
    if (entry !== null && entered.key !== held.key) dispatch('OtherEntered')
    if (cell !== null && text !== '' && isTableCellClipped(host, cell)) dispatch(event, entered)
  }

  return {
    dispatch,
    enterCell,
    /** @purity non-pure */
    drawAgain: (): void => void drawHeld(),
    /** @purity semi-pure-mutable */
    isFocused: (): boolean => currentCellTooltipState === 'focused',
    /** @purity semi-pure-mutable */
    isStanding: (): boolean => currentCellTooltipState === 'focused' || currentCellTooltipState === 'hovered',
  }
}

type CellTooltipHold = ReturnType<typeof cellTooltipHoldOf>

// Spec: RW-21
/** @purity non-pure */
function watchPointerOnTable(window: HTMLElement, tips: CellTooltipHold): void {
  let moved: { readonly x: number; readonly y: number } | null = null
  window.addEventListener('pointermove', /** @purity non-pure */ (event) => void (moved = { x: event.clientX, y: event.clientY }), { passive: true })
  window.addEventListener('pointerover',
    /** @purity non-pure */
    (event) => {
      // Trap: a scroll under a still pointer raises pointerover too; only a pointer that moved takes the text from the focus.
      if (tips.isFocused() && moved !== null && moved.x === event.clientX && moved.y === event.clientY) return
      const entry = readTableEntry(event.target)
      if (entry !== readTableEntry(event.relatedTarget)) tips.enterCell('PointerEntered', readTableCell(event.target), entry)
    },
  )
  window.addEventListener('pointerout',
    /** @purity non-pure */
    (event) => {
      if (readTableCell(event.target) !== readTableCell(event.relatedTarget)) tips.dispatch('PointerLeft')
    },
  )
}

// Spec: SV-19, RW-21
const COLUMN_TOLD_ON_FOCUS: Readonly<Record<string, string>> = { 'SQ-10': 'SQ-1', 'DT-8': 'DT-7' }

// Spec: SV-19, RW-21
/** @purity non-pure */
function watchFocusOnTable(window: HTMLElement, tips: CellTooltipHold): void {
  // Trap: a date field matches :focus-visible even when a press focuses it, and a redraw focuses it again as a new node;
  // the pressed place is held, not the node, so only the keyboard raises the text (RW-21).
  let quietPlaces: readonly string[] = []
  let focusedPlace = ''
  // Why: the focus scrolls its own entry into view, and that scroll moves the text; one by the person's hand hides it.
  let isScrollOfFocus = false
  /** @purity non-pure */
  const noteHand = (places: readonly string[]): void => {
    quietPlaces = places
    isScrollOfFocus = false
  }
  window.addEventListener('focusin',
    /** @purity non-pure */
    (event) => {
      const entry = event.target as HTMLElement
      focusedPlace = readTablePlace(entry)
      if (quietPlaces.includes(focusedPlace) || entry.matches?.(':focus-visible') === false) return
      noteHand([])
      isScrollOfFocus = true
      const row = readTableRow(entry)
      const column = COLUMN_TOLD_ON_FOCUS[readTableCell(entry)?.getAttribute('data-table-cell') ?? ''] ?? 'FM-4'
      const cell = row === null ? null : window.querySelector<HTMLElement>(`[data-row-at="${row}"] [data-table-cell="${column}"]`)
      tips.enterCell('FocusEntered', cell, entry)
    },
  )
  window.addEventListener('focusout',
    /** @purity non-pure */
    (event) => {
      if (readTableRow(event.target) !== readTableRow(event.relatedTarget)) tips.dispatch('FocusLeft')
    },
  )
  window.addEventListener('pointerdown',
    /** @purity non-pure */
    (event) => {
      noteHand([readTablePlace(event.target), focusedPlace])
      tips.dispatch('Cleared')
    },
  )
  window.addEventListener('wheel', /** @purity non-pure */ () => noteHand([focusedPlace]), { passive: true })
  window.addEventListener('keydown', /** @purity non-pure */ () => noteHand([]), true)
  window.addEventListener('scroll', /** @purity non-pure */ () => (isScrollOfFocus && tips.isFocused() ? tips.drawAgain() : tips.dispatch('Cleared')), true)
}

export interface CellTooltipReaders {
  readonly isCellTooltipStanding: () => boolean
  readonly dismissCellTooltip: () => void
}

// Spec: SV-19, RW-21
/** @purity non-pure */
export function tableCellTooltips(place: CellTooltipPlace, delayMs: number | undefined): CellTooltipReaders & { readonly clear: () => void } {
  const tips = cellTooltipHoldOf(place, delayMs)
  for (const window of place.windows) {
    watchPointerOnTable(window, tips)
    watchFocusOnTable(window, tips)
  }
  return {
    /** @purity non-pure */
    clear: (): void => tips.dispatch('Cleared'),
    isCellTooltipStanding: tips.isStanding,
    /** @purity non-pure */
    dismissCellTooltip: (): void => tips.dispatch('EscapePressed'),
  }
}
