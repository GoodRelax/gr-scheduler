// File: DomScreenSurface: the frame every window of table T-335 shares: its title row, the title band and edge grabs, its focus, and the readers the shell holds.
// @unit      UF-191  (docs/spec/05-07-design.md, table T-075)
// @component DomScreenSurface, layer Framework (table T-062)
// @purity    non-pure

import {
  windowEdgeAt,
  type CommandItem,
  type OpenModal,
  type ScreenPart,
  type ScreenView,
  type WindowSizeMode,
} from '../../adapter/screen-renderer/screen-renderer'
import type { SearchFilterChange, WindowName } from '../../adapter/screen-renderer/screen-renderer'
import type { ScreenRect } from '../../entity/layout-engine/screen-regions/screen-regions'
import {
  NOT_STORED_HELP_SIZES,
  PAINT,
  SCREEN_Z_ORDER,
  SCREEN_Z_ORDER_ATTRIBUTE,
  anchoredEntry,
  boxStyle,
  entranceOuterHeightPx,
  made,
} from './dom-screen-surface'
import type { ReportTooltipReaders } from './tooltips-drawing'

export const WINDOW_GRAB_ATTRIBUTE = 'data-window-grab'

const HEADING_STYLE = 'padding:0 0.5em;white-space:nowrap;'

const TITLE_GAP_STYLE = 'flex:1;'

type WindowGrab = NonNullable<ScreenPart['windowGrab']>

export interface PlacedWindow {
  readonly window: WindowName
  readonly shown: WindowSizeMode
  readonly place: ScreenRect
  readonly box: ScreenRect
  readonly range: ScreenRect
}

export interface PointAsked {
  readonly x: number
  readonly y: number
  readonly first: Element | null
  readonly walked: ScreenPart | null
}

// Spec: WB-1, WB-2, WB-3
// Why: WB-2 shrinks the title row to its content, so only the restore box's bottom-right corner is placed.
/** @purity pure */
export function placedWindowBoxStyle(placed: PlacedWindow): string {
  if (placed.shown !== 'minimized') return boxStyle(placed.box)
  const { range, place } = placed
  const right = range.x + range.width - (place.x + place.width)
  const bottom = range.y + range.height - (place.y + place.height)
  return `left:auto;top:auto;right:${right}px;bottom:${bottom}px;width:max-content;height:auto;`
}

/** @purity pure */
function titleRowStyle(): string {
  return `display:flex;align-items:center;flex:none;background:${PAINT.panel};height:${entranceOuterHeightPx()}px;`
}

// Spec: WB-7, SV-1, SV-16, GR-24
/** @purity non-pure */
export function windowTitleRowElement(
  host: Document,
  heading: string,
  entries: { readonly before: readonly CommandItem[]; readonly titled: readonly CommandItem[] },
  anchors: Map<string, HTMLElement>,
  surface: string,
  headingFontPx?: number,
): HTMLElement {
  const row = made(host, 'div', titleRowStyle())
  row.setAttribute(WINDOW_GRAB_ATTRIBUTE, 'true')
  const title = made(host, 'span', HEADING_STYLE + (headingFontPx === undefined ? '' : `font-size:${headingFontPx}px;`))
  title.textContent = heading
  const before = entries.before.map((item) => anchoredEntry(host, item, anchors, surface))
  const titled = entries.titled.map((item) => anchoredEntry(host, item, anchors, surface))
  row.replaceChildren(title, ...before, made(host, 'span', TITLE_GAP_STYLE), ...titled)
  return row
}

/** @purity semi-pure-mutable */
function zCarrierOf(node: Element): Element | null {
  let carrier: Element | null = node
  while (carrier !== null && carrier.getAttribute(SCREEN_Z_ORDER_ATTRIBUTE) === null) carrier = carrier.parentElement
  return carrier
}

/** @purity semi-pure-mutable */
function zOrderAt(node: Element): number {
  return SCREEN_Z_ORDER.indexOf(zCarrierOf(node)?.getAttribute(SCREEN_Z_ORDER_ATTRIBUTE) ?? '')
}

// Spec: T-337, UZ-6, WB-11
// Why: windows sharing one row of T-337 stand in tree order, so the later layer is the one in front.
/** @purity semi-pure-mutable */
function isInFrontOf(node: Element, window: Element): boolean {
  const front = zOrderAt(node)
  const own = zOrderAt(window)
  if (front < 0 || front > own) return false
  const carrier = zCarrierOf(node)
  const ownCarrier = zCarrierOf(window)
  if (front < own || carrier === null || ownCarrier === null || carrier === ownCarrier) return front < own
  return (ownCarrier.compareDocumentPosition(carrier) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0
}

/** @purity semi-pure-mutable */
function isOnTitleBand(start: Element, window: Element): boolean {
  for (let node: Element | null = start; node !== null && node !== window; node = node.parentElement) {
    if (node.getAttribute(WINDOW_GRAB_ATTRIBUTE) !== null) return true
  }
  return false
}

// Spec: IF-9, GR-24, GR-25, WB-8, WB-9, IMPS-1639
// Why: only a normal window has an edge (GR-25), and it answers before the title band (GR-24).
/** @purity semi-pure-mutable */
function windowGrabAt(window: Element, placed: PlacedWindow, asked: PointAsked): WindowGrab | null {
  const { x, y, first } = asked
  if (placed.shown === 'maximized') return null
  const floor = { width: NOT_STORED_HELP_SIZES['S-423'], height: NOT_STORED_HELP_SIZES['S-424'] }
  const grabbed = { window: placed.window, windowBox: placed.place, range: placed.range, floor }
  const edge = placed.shown === 'normal' ? windowEdgeAt(x, y, placed.box, NOT_STORED_HELP_SIZES['S-426']) : null
  if (edge !== null) return { ...grabbed, region: edge }
  if (first !== null && window.contains(first) && isOnTitleBand(first, window)) return { ...grabbed, region: 'titleBand' }
  return null
}

// Spec: IF-9, GR-24, GR-25, T-023d
// Why: an entrance, and anything drawn in front of the window, answers alone; GR-24 is where no entrance sits.
/** @purity semi-pure-mutable */
export function windowPartAt(
  window: Element | null,
  placed: PlacedWindow | null,
  asked: PointAsked,
  partOfWindow: ScreenPart,
): ScreenPart | null {
  const { first, walked } = asked
  if (window === null || placed === null || (walked !== null && walked.entry !== null)) return walked
  const isInWindow = first !== null && window.contains(first)
  if (!isInWindow && first !== null && isInFrontOf(first, window)) return walked
  const grab = windowGrabAt(window, placed, asked)
  if (!isInWindow && grab === null) return walked
  const base = isInWindow && walked !== null ? walked : partOfWindow
  return grab === null ? base : { ...base, windowGrab: grab }
}

/** @purity pure */
export function windowPartOf(part: string): ScreenPart {
  return { part, entry: null, format: null, taskGroupId: null, resourceUid: null, dividerPanel: null, notificationDismissKey: null }
}

type FocusMark = readonly (readonly [string, string | null])[]

// Why: the window itself holds the focus after an Esc has left its text field (IN-4, CR-874).
const WINDOW_FOCUS_MARK: FocusMark = [['window', 'true']]

const TEXT_ENTRY_TYPES: ReadonlySet<string> = new Set(['', 'text', 'search', 'date'])

/** @purity semi-pure-mutable */
function isInside(layer: Element, node: Element | null): boolean {
  return node !== null && layer.contains(node)
}

/** @purity pure */
function isSameFocusMark(one: FocusMark, other: FocusMark | null): boolean {
  return other !== null && one.length === other.length && one.every(([name, value], at) => other[at]?.[0] === name && other[at]?.[1] === value)
}

// Spec: IN-4
// Why: the window root takes the focus without a ring; it is no control, only the holder of the field (CR-874).
/** @purity non-pure */
function focusWindowRoot(layer: Element): void {
  const root = layer.firstElementChild as HTMLElement | null
  if (root === null || typeof root.focus !== 'function') return
  root.tabIndex = -1
  root.style.outline = 'none'
  root.focus({ preventScroll: true })
}

// Spec: IN-4, IF-9
/** @purity semi-pure-mutable */
function textEntryIn(host: Document, layer: Element): HTMLInputElement | HTMLTextAreaElement | null {
  const active = (host as Partial<Document>).activeElement ?? null
  if (active === null || !isInside(layer, active) || typeof active.getAttribute !== 'function') return null
  if (active.tagName === 'TEXTAREA') return active as HTMLTextAreaElement
  if (active.tagName !== 'INPUT') return null
  return TEXT_ENTRY_TYPES.has((active.getAttribute('type') ?? '').toLowerCase()) ? (active as HTMLInputElement) : null
}

// Why: a press moves no focus by itself, and a date left focused goes on taking Delete and n from the schedule (IN-6, IN-5a).
/** @purity non-pure */
export function leaveDate(host: Document, layer: Element, pressed: Element | null): boolean {
  const field = textEntryIn(host, layer)
  if (field === null || field === pressed || field.getAttribute('type') !== 'date') return false
  if (isInside(layer, pressed)) focusWindowRoot(layer)
  else field.blur()
  return true
}

/** @purity semi-pure-mutable */
function focusMarkAmong(host: Document, layer: Element, marks: readonly string[]): FocusMark | null {
  const active = (host as Partial<Document>).activeElement ?? null
  if (active === null || !isInside(layer, active)) return null
  if (active === layer.firstElementChild) return WINDOW_FOCUS_MARK
  return marks.map((name) => [name, active.getAttribute(name)] as const)
}

/** @purity semi-pure-mutable */
function twinAmong(layer: Element, mark: FocusMark): HTMLElement | undefined {
  const controls = [...layer.querySelectorAll<HTMLElement>('input, button, select')]
  return controls.find((node) => mark.every(([name, value]) => node.getAttribute(name) === value))
}

/** @purity non-pure */
function focusTwinAmong(layer: Element, mark: FocusMark, wordFieldAttribute: string): void {
  if (mark === WINDOW_FOCUS_MARK) return focusWindowRoot(layer)
  const target = twinAmong(layer, mark) ?? layer.querySelector<HTMLElement>(`[${wordFieldAttribute}]`)
  target?.focus({ preventScroll: true })
}

// Why: rows written again by a scroll take the focused entry with them; a row no longer drawn leaves the focus nowhere.
/** @purity non-pure */
function rowsWrittenKeepingFocus(host: Document, box: Element, marks: readonly string[], writeRows: () => void): void {
  const mark = focusMarkAmong(host, box, marks)
  writeRows()
  if (mark === null || isInside(box, host.activeElement)) return
  twinAmong(box, mark)?.focus({ preventScroll: true })
}

// Spec: IN-4, SV-14
/** @purity pure */
export function windowFocusOf(marks: readonly string[], wordFieldAttribute: string) {
  /** @purity semi-pure-mutable */
  const focusMarkIn = (host: Document, layer: Element): FocusMark | null => focusMarkAmong(host, layer, marks)
  /** @purity non-pure */
  const focusTwinIn = (layer: Element, mark: FocusMark): void => focusTwinAmong(layer, mark, wordFieldAttribute)
  return {
    // Why: a redraw drops the focused control; focus goes back inside, so IN-4 still reads the panel (JDG-633); with a tabbed button gone, on the window itself (IMPS-2374).
    /** @purity non-pure */
    drawnKeepingFocus(host: Document, layer: Element, drawIt: () => void): void {
      const mark = (layer.firstElementChild ?? null) === null ? null : focusMarkIn(host, layer)
      const active = mark === null ? null : host.activeElement
      const putBack = isTabbedButton(active) ? tabbedButtonPutBack(layer, active as HTMLElement) : null
      drawIt()
      if (mark === null || isInside(layer, (host as Partial<Document>).activeElement ?? null)) return
      if (putBack !== null) return putBack() ? undefined : focusWindowRoot(layer)
      focusTwinIn(layer, mark)
    },

    /** @purity non-pure */
    rowsKeepingFocus: (host: Document, box: Element, writeRows: () => void): void => rowsWrittenKeepingFocus(host, box, marks, writeRows),

    // Spec: IN-4, IF-9, SV-2, SV-7
    // Trap: no focus listener (T-078); the shell asks on every input before the key lands, so the first ask after
    // the focus came in reads the value the IN-4 field rung takes the field back to (CR-874).
    /** @purity non-pure */
    textEntryKeeper(host: Document, layer: HTMLElement) {
      let held: { readonly mark: FocusMark; readonly value: string } | null = null
      return {
        /** @purity non-pure */
        noteTextEntryFocus(): boolean {
          const field = textEntryIn(host, layer)
          const mark = field === null ? null : focusMarkIn(host, layer)
          if (field === null || mark === null) held = null
          else if (held === null || !isSameFocusMark(held.mark, mark)) held = { mark, value: field.value }
          return field !== null
        },
        /** @purity non-pure */
        takeBackTextEntry(): boolean {
          const field = textEntryIn(host, layer)
          if (field === null) return false
          const before = held !== null && isSameFocusMark(held.mark, focusMarkIn(host, layer)) ? held.value : field.value
          held = null
          if (field.value !== before) {
            field.value = before
            // Why: the watchers hear the taken-back word as typed, so the table is built again for it (SV-5).
            field.dispatchEvent(new Event('input', { bubbles: true }))
          }
          focusWindowRoot(layer)
          return true
        },
      }
    },
  }
}

// Why: (IMPS-2374) a press turns one icon or word into another on the same button (IC-130, IC-67, IC-21), so words count only with no mark.
const TURNED_ICONS: Readonly<Record<string, string>> = { 'IC-131': 'IC-130', 'IC-68': 'IC-67' }

const BUTTON_MARKS: readonly string[] = [
  'data-field-row', 'data-color-choice', 'data-color-theme-entry', 'data-color-custom-entry', 'data-format',
  'data-confirmation-answer', 'data-notification', 'data-search-filter-column',
]

/** @purity semi-pure-mutable */
function buttonKeyOf(button: Element): string {
  const icon = button.getAttribute('data-icon')
  const marks = [icon === null ? null : (TURNED_ICONS[icon] ?? icon), ...BUTTON_MARKS.map((one) => button.getAttribute(one))]
  const words = marks.every((one) => one === null) ? (button.getAttribute('aria-label') ?? button.textContent) : null
  const holders = ['data-role', 'data-group-id', 'data-uid'].map((one) => button.closest(`[${one}]`)?.getAttribute(one) ?? null)
  return JSON.stringify([marks, words, holders])
}

/** @purity semi-pure-mutable */
function buttonsKeyed(layer: Element, key: string): readonly HTMLElement[] {
  return [...layer.querySelectorAll<HTMLElement>('button')].filter((one) => buttonKeyOf(one) === key)
}

let hasTabbed = false

// Why: (IMPS-2374) told by the input source; the browser draws its focus ring on a button the mouse pressed too, once a key goes down.
/** @purity non-pure */
export function noteTabbed(isTabbed: boolean): void {
  hasTabbed = isTabbed
}

/** @purity semi-pure-mutable */
export function isTabbedButton(node: unknown): boolean {
  const button = node as Partial<Element> | null
  return hasTabbed && button?.tagName === 'BUTTON' && typeof button.matches === 'function' && button.matches(':focus-visible')
}

/** @purity semi-pure-mutable */
function tabbedButtonPutBack(layer: Element, tabbed: HTMLElement): () => boolean {
  const key = buttonKeyOf(tabbed)
  const before = buttonsKeyed(layer, key)
  return /** @purity non-pure */ () => {
    const after = buttonsKeyed(layer, key)
    // Trap: rows of a list read alike; with one row gone, the same place holds the next row's button.
    const same = after.length === before.length ? after[before.indexOf(tabbed)] : undefined
    same?.focus({ preventScroll: true, focusVisible: true } as FocusOptions)
    return same !== undefined
  }
}

// Spec: IMPS-2374, NFR-008
// Why: a redraw drops the pressed button, and the next Enter would then fall to the later rungs of SK-19.
/** @purity non-pure */
export function drawnKeepingTabbedButton(root: Element, drawIt: () => void): void {
  const tabbed = hasTabbed ? root.querySelector<HTMLElement>('button:focus-visible') : null
  const layer = tabbed === null ? undefined : [...root.children].find((one) => one.contains(tabbed))
  if (tabbed === null || layer === undefined) return drawIt()
  const putBack = tabbedButtonPutBack(layer, tabbed)
  drawIt()
  if (!tabbed.isConnected && root.querySelector(':focus') === null) putBack()
}

export type PaintRead = () => (() => void) | void

// Why: module-wide (RVF-51): one batch per frame clock, which every surface shares; a paint runs the reads, then their writes.
const paintReadsOf = new WeakMap<object, PaintRead[]>()

// Spec: IMPS-2055, IMPS-2061
/** @purity non-pure */
export function atNextPaint(read: PaintRead): void {
  const raf = globalThis.requestAnimationFrame
  if (typeof raf !== 'function') return void read()?.()
  const asked = paintReadsOf.get(raf)
  if (asked !== undefined) return void asked.push(read)
  const reads = [read]
  paintReadsOf.set(raf, reads)
  raf(/** @purity non-pure */ () => {
    paintReadsOf.delete(raf)
    for (const write of reads.map((one) => one())) write?.()
  })
}

type TableWindowTyped = { readonly word: string | null; readonly changes: readonly SearchFilterChange[] }

export interface WindowReaders extends ReportTooltipReaders {
  readonly readFocusedWindow: () => WindowName | null
  readonly isFocusInPropertiesPanel: () => boolean
  readonly takeFilterChanges: () => readonly SearchFilterChange[]
  readonly takeReportInput: () => TableWindowTyped
  readonly takeResourceListInput: () => TableWindowTyped
  // Spec: IN-4, IF-9
  // Why: asked on every input; it also notes a window field's value the first time the focus is found in it.
  readonly noteTextEntryFocus: () => boolean
  readonly takeBackTextEntry: () => boolean
  readonly readPastedRelayAddress: () => string
  readonly atNextPaint: (read: PaintRead) => void
}

interface TableWindowInput {
  readonly takeWord: () => string | null
  readonly takeFilterChanges: () => readonly SearchFilterChange[]
  readonly noteTextEntryFocus: () => boolean
  readonly takeBackTextEntry: () => boolean
}

/** @purity pure */
export function windowReadersOf(
  host: Document,
  windows: Partial<Readonly<Record<WindowName, Element>>>,
  propertiesPanel: Element,
  painters: {
    readonly search: TableWindowInput; readonly report: TableWindowInput; readonly resourceList: TableWindowInput
    readonly reportTips: ReportTooltipReaders
    readonly fields: Pick<TableWindowInput, 'takeBackTextEntry'> & { readonly isTextEntryFocused: () => boolean; readonly readPastedRelayAddress: () => string }
  },
): WindowReaders {
  /** @purity semi-pure-mutable */
  const focused = (): Element | null => (host as Partial<Document>).activeElement ?? null
  /** @purity semi-pure-mutable */
  const readFocusedWindow = (): WindowName | null => {
    const at = focused()
    const held = Object.entries(windows).find(([, layer]) => at !== null && layer.contains(at))
    return held === undefined ? null : (held[0] as WindowName)
  }
  /** @purity semi-pure-mutable */
  const isFocusInPropertiesPanel = (): boolean => {
    const at = focused()
    return at !== null && propertiesPanel.contains(at)
  }
  /** @purity non-pure */
  const takeReportInput = (): TableWindowTyped => ({ word: painters.report.takeWord(), changes: painters.report.takeFilterChanges() })
  /** @purity non-pure */
  const takeResourceListInput = (): TableWindowTyped => ({ word: painters.resourceList.takeWord(), changes: painters.resourceList.takeFilterChanges() })
  const tableWindows = [painters.search, painters.report, painters.resourceList]
  // Trap: every window notes, not only the first focused one; a window the focus has left forgets its value.
  /** @purity non-pure */
  const noteTextEntryFocus = (): boolean =>
    tableWindows.map((one) => one.noteTextEntryFocus()).includes(true) || painters.fields.isTextEntryFocused()
  /** @purity non-pure */
  const takeBackTextEntry = (): boolean => tableWindows.some((one) => one.takeBackTextEntry()) || painters.fields.takeBackTextEntry()
  return {
    readFocusedWindow, isFocusInPropertiesPanel, takeFilterChanges: painters.search.takeFilterChanges, takeReportInput, takeResourceListInput,
    noteTextEntryFocus, takeBackTextEntry, readPastedRelayAddress: painters.fields.readPastedRelayAddress, atNextPaint,
    isReportTooltipStanding: painters.reportTips.isReportTooltipStanding, dismissReportTooltip: painters.reportTips.dismissReportTooltip,
  }
}

type DifferenceReview = Extract<OpenModal, { readonly surface: 'Difference Review Dialog' }>

export const REVIEW_LIST_ATTRIBUTE = 'data-review-list'

export const REVIEW_COLUMN_HEADINGS_ATTRIBUTE = 'data-review-column-headings'

/** @purity pure */
function differenceReviewIn(modal: OpenModal | null): DifferenceReview | null {
  return modal !== null && 'candidates' in modal ? modal : null
}

// Why: the bounds move with the palette, which redraws nothing and places nothing (IMPS-2383).
/** @purity pure */
export function openModalContentOf(modal: OpenModal | null): unknown {
  return differenceReviewIn(modal) === null ? modal : { ...modal, bounds: undefined }
}

// Spec: IMPS-2383
/** @purity pure */
export function differenceReviewSpaceOf(modal: OpenModal | null): readonly number[] | null {
  const bounds = differenceReviewIn(modal)?.bounds
  return bounds === undefined ? null : [bounds.windowWidthPx, bounds.windowHeightPx, bounds.propertiesPanelWidthPx]
}

// Spec: IMPS-2382, S-672
/** @purity pure */
function isReviewListRoomEnough(listPx: number, columnHeadingsPx: number, rowPx: number): boolean {
  return listPx - columnHeadingsPx >= NOT_STORED_DIFFERENCE_REVIEW_ROW_FLOOR['S-672'] * rowPx
}

// Why: the used value keeps the fraction clientHeight rounds away, and a transformed box adds rounding to its client rect.
/** @purity semi-pure-mutable */
function readUsedPx(element: HTMLElement, property: 'height' | 'lineHeight'): number {
  return Number.parseFloat(element.ownerDocument.defaultView?.getComputedStyle(element)[property] ?? '')
}

/** @purity non-pure */
function scrollReviewBy(modal: HTMLElement, list: HTMLElement, columnHeadings: HTMLElement | null, scrolled: 'list' | 'wholeContent'): void {
  const isListScrolled = scrolled === 'list'
  modal.style.overflow = isListScrolled ? 'hidden' : 'auto'
  list.style.overflow = isListScrolled ? 'auto' : 'visible'
  list.style.flexShrink = isListScrolled ? '1' : '0'
  if (columnHeadings !== null) columnHeadings.style.position = isListScrolled ? 'sticky' : 'static'
}

/** @purity semi-pure-mutable */
function readScrolledPart(list: HTMLElement, columnHeadings: HTMLElement | null): 'nothing' | 'list' | 'wholeContent' {
  const isOverflowing = list.scrollHeight > list.clientHeight
  if (!isOverflowing) return 'nothing'
  const columnHeadingsPx = columnHeadings === null ? 0 : readUsedPx(columnHeadings, 'height')
  return isReviewListRoomEnough(readUsedPx(list, 'height'), columnHeadingsPx, readUsedPx(list, 'lineHeight')) ? 'list' : 'wholeContent'
}

// Spec: IMPS-2382
/** @purity non-pure */
function fitReviewList(modal: HTMLElement): void {
  const list = modal.querySelector<HTMLElement>(`[${REVIEW_LIST_ATTRIBUTE}]`)
  if (list === null) return
  const columnHeadings = list.querySelector<HTMLElement>(`[${REVIEW_COLUMN_HEADINGS_ATTRIBUTE}]`)
  scrollReviewBy(modal, list, columnHeadings, 'list')
  const scrolledPart = readScrolledPart(list, columnHeadings)
  if (scrolledPart === 'wholeContent') scrollReviewBy(modal, list, columnHeadings, 'wholeContent')
  if (scrolledPart === 'list') list.setAttribute('tabindex', '0')
  else list.removeAttribute('tabindex')
}

// Spec: IMPS-2383
/** @purity non-pure */
function placeDifferenceReview(modal: HTMLElement, bounds: DifferenceReview['bounds']): void {
  const { windowWidthPx, minWidthPx, maxWidthPx, maxHeightPx, minLeftPx, maxRightPx } = bounds
  modal.style.width = 'max-content'
  modal.style.height = 'auto'
  modal.style.minWidth = `${minWidthPx}px`
  modal.style.maxWidth = `${maxWidthPx}px`
  modal.style.maxHeight = `${maxHeightPx}px`
  fitReviewList(modal)
  const widthPx = modal.getBoundingClientRect().width
  modal.style.left = `${Math.max(minLeftPx, Math.min((windowWidthPx - widthPx) / 2, maxRightPx - widthPx))}px`
}

// Spec: IMPS-2383
// Why: a redraw (a language change) replaces the element; the box stays as it was decided.
/** @purity non-pure */
export function takeOverReviewBox(before: Element | null, redrawn: HTMLElement): void {
  if (before === null) return
  const { left, width, height } = before.getBoundingClientRect()
  redrawn.style.left = `${left}px`
  redrawn.style.width = `${width}px`
  redrawn.style.height = `${height}px`
  redrawn.style.maxWidth = 'none'
  redrawn.style.maxHeight = 'none'
}

/** @purity non-pure */
export function placeOpenModal(modalLayer: Element, view: ScreenView, changed: (name: string) => boolean): void {
  const modal = modalLayer.firstElementChild as HTMLElement | null
  if (modal === null) return
  const review = differenceReviewIn(view.openModal)
  if (review !== null) {
    if (changed('differenceReviewSpace')) placeDifferenceReview(modal, review.bounds)
    else if (changed('openModal')) fitReviewList(modal)
    return
  }
  const at = view.openModalAt ?? null
  if (!(changed('openModal') || changed('openModalAt')) || at === null) return
  modal.style.left = `${at.x}px`
  modal.style.top = `${at.y}px`
  modal.style.transform = 'none'
}

// Spec: TV-11, U-32
/** @purity pure */
export function tableWindowCanvasOf(view: ScreenView): ScreenRect | undefined {
  return (view.searchWindow ?? view.delayDiagnosisReport ?? view.resourceList)?.canvas
}

// <generated -- do not edit by hand>
// Single source of truth:
//   docs/spec/_source/settings.json (table T-206)
// Rebuild: npm run gen   ||   npm run gen:check fails on drift.
// Spec: T-206
const NOT_STORED_DIFFERENCE_REVIEW_ROW_FLOOR: {
  readonly 'S-672': number
} = {
  'S-672': 3,
}
// </generated>
