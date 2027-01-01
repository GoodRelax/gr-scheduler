// File: DomScreenSurface: the App Header contents: document title, file name, saved time and size, entries.
// @unit      UF-104  (docs/spec/05-07-design.md, table T-075)
// @component DomScreenSurface, layer Framework (table T-062)
// @purity    non-pure

import { isControlOrCommandPressed } from '../../adapter/input-command-translator/input-command-translator'
import type { AppHeaderItems, DisplayLanguage } from '../../adapter/screen-renderer/screen-renderer'
import {
  NOT_STORED_DOCUMENT_TITLE_SIZES,
  NOT_STORED_HELP_SIZES,
  ROLE,
  STYLE,
  anchoredEntry,
  chromeScaledPx,
  NOT_STORED_ICON_SIZES,
  entranceOuterWidthPx,
  made,
  markAgentApiLink,
  part,
} from './dom-screen-surface'
import { linkElement } from './notifications-drawing'
import { wheelLinePx } from './properties-panel-drawing'
import { atNextPaint } from './window-frame-drawing'

const DISPLAY_LANGUAGE_ENTRY = 'IC-21'

const STROKE_SIDES = 2

// Spec: EP-1, FR-051, BR-7
// Why: one row for the left inset and both sides of the divider, so the mark's two margins stay equal.
/** @purity pure */
const appHeaderInsetPx = (): number => chromeScaledPx(NOT_STORED_DOCUMENT_TITLE_SIZES['S-226'])

/** @purity pure */
export function appHeaderStyle(): string {
  return `${STYLE.appHeader}padding-left:${appHeaderInsetPx()}px;`
}

// Spec: HS-9, HS-10
/** @purity pure */
const appHeaderGapPx = (): number => chromeScaledPx(NOT_STORED_DOCUMENT_TITLE_SIZES['S-491'])

// Spec: EP-1, FR-051, FR-039, IMPS-1219, IMPS-1776
/** @purity pure */
function documentTitleStyle(): string {
  const size = chromeScaledPx(NOT_STORED_DOCUMENT_TITLE_SIZES['S-225'])
  return `${STYLE.documentTitle}font-size:${size}px;font-weight:${NOT_STORED_DOCUMENT_TITLE_SIZES['S-463']};`
}

// Spec: U-35, BR-1, BR-2, BR-3, BR-4
/** @purity non-pure */
function brandingElement(host: Document, text: string, seatPx: number): HTMLElement {
  const glyph = chromeScaledPx(NOT_STORED_DOCUMENT_TITLE_SIZES['S-490'])
  const rim = glyph * NOT_STORED_DOCUMENT_TITLE_SIZES['S-461']
  const seat = made(host, 'span', `${STYLE.brandingSeat}width:${seatPx}px;`)
  const link = linkElement(host, NOT_STORED_HELP_SIZES['S-459'], text)
  link.setAttribute('data-role', ROLE.branding)
  link.setAttribute('style', `${STYLE.branding}font-size:${glyph}px;-webkit-text-stroke-width:${STROKE_SIDES * rim}px;padding-left:${rim}px;`)
  seat.append(link)
  return seat
}

// Spec: HS-2, FR-101, IMPS-992
/** @purity semi-pure-mutable */
function readableStamp(utc: string): string {
  const foundAt = new Date(utc)
  if (Number.isNaN(foundAt.getTime())) return utc
  const padded = (part: number, width: number): string => String(part).padStart(width, '0')
  const year = padded(foundAt.getFullYear(), 4)
  const month = padded(foundAt.getMonth() + 1, 2)
  const day = padded(foundAt.getDate(), 2)
  const hour = padded(foundAt.getHours(), 2)
  const minute = padded(foundAt.getMinutes(), 2)
  const second = padded(foundAt.getSeconds(), 2)
  return `${year}/${month}/${day} ${hour}:${minute}:${second}`
}

const BYTES_PER_TENTH_OF_KB = 100

const TENTHS_PER_KB = 10

// Spec: HS-3
// Why: whole tenths in integers, so the half-up rounding never meets a binary fraction.
/** @purity pure */
export function spelledFileSize(byteLength: number): string {
  const tenths = Math.floor((byteLength + BYTES_PER_TENTH_OF_KB / 2) / BYTES_PER_TENTH_OF_KB)
  return `${Math.floor(tenths / TENTHS_PER_KB)}.${tenths % TENTHS_PER_KB}[kB]`
}

// Spec: HS-1, HS-5, IMPS-991, IMPS-997
/** @purity semi-pure-mutable */
function fileSavedLine(items: AppHeaderItems): string {
  if (items.fileSavedAt === null) return items.fileNeverSavedText
  const stamp = readableStamp(items.fileSavedAt)
  return items.fileSavedByteLength === null ? stamp : `${stamp}  ${spelledFileSize(items.fileSavedByteLength)}`
}

// Spec: HS-7, FR-051, IMPS-996, IMPS-1776
/** @purity pure */
function fileStatusLineStyle(base: string, lineRow: 'S-210' | 'S-449'): string {
  return `${base}font-size:${chromeScaledPx(NOT_STORED_FILE_STATUS_SIZES[lineRow])}em;`
}

// Spec: FR-038, IC-21, IC-128, IMPS-1187
/** @purity non-pure */
export function drawLanguageReading(host: Document, entry: HTMLElement, language: DisplayLanguage): void {
  entry.setAttribute('data-language', language)
  const code = made(host, 'span', STYLE.languageCode)
  code.textContent = language
  entry.append(code)
}

// Spec: U-31, FR-101, BR-7, HS-9, HS-10, HS-8, IMPS-990, IMPS-997, IMPS-998, IMPS-1779, IMPS-1778, IMPS-2090, IMPS-2091
/** @purity non-pure */
export function fillAppHeader(
  host: Document,
  header: HTMLElement,
  items: AppHeaderItems,
  anchors: Map<string, HTMLElement>,
): HTMLElement {
  const title = part(host, 'span', ROLE.documentTitle, documentTitleStyle())
  title.textContent = items.documentTitle
  const dividerStyle = `${STYLE.brandingDivider}width:${NOT_STORED_DOCUMENT_TITLE_SIZES['S-492']}px;margin-inline:${appHeaderInsetPx()}px;`
  const divider = part(host, 'span', ROLE.brandingDivider, dividerStyle)
  const groundStyle = `${STYLE.documentTitleGround}padding-right:${appHeaderGapPx()}px;`
  const titleGround = part(host, 'span', ROLE.documentTitleGround, groundStyle)
  titleGround.append(title)

  const fileStatus = part(host, 'span', ROLE.fileStatus, STYLE.fileStatus)
  const fileName = part(host, 'span', ROLE.openedFileName, fileStatusLineStyle(STYLE.openedFileName, 'S-449'))
  fileName.textContent = items.openedFileName
  const savedAt = part(host, 'span', ROLE.fileSavedAt, fileStatusLineStyle(STYLE.fileSavedAt, 'S-210'))
  savedAt.textContent = fileSavedLine(items)
  fileStatus.append(fileName, savedAt)
  const strip = part(host, 'span', ROLE.titleAndFileStrip, STYLE.titleAndFileStrip + titleStripWidthStyle(items.brandingSeatPx ?? 0))
  strip.append(titleGround, fileStatus)

  const commands = headerCommandsOf(host, header)
  commands.setAttribute('style', `${STYLE.headerCommands}margin-left:${appHeaderGapPx()}px;min-width:${widestEntranceCss()};`)
  const entries: HTMLElement[] = []
  for (const item of items.commands) {
    const entry = anchoredEntry(host, item, anchors)
    // Trap: after anchoredEntry, never before: fillEntry replaces the body and drops the code.
    if (item.icon === DISPLAY_LANGUAGE_ENTRY) {
      drawLanguageReading(host, entry, items.language)
    }
    if (item.agentApiLink !== undefined) markAgentApiLink(host, entry, item.agentApiLink)
    entries.push(entry)
  }
  commands.replaceChildren(...entries)

  // Trap: inset, seat, two divider gaps and the divider add up to documentTitleLeftPx, the export's title x (BR-2).
  for (const one of [...header.childNodes]) if (one !== commands) header.removeChild(one)
  if (commands.parentNode !== header) header.append(commands)
  for (const one of [brandingElement(host, items.brandingText ?? '', items.brandingSeatPx ?? 0), divider, strip]) header.insertBefore(one, commands)
  atNextPaint(/** @purity semi-pure-mutable */ () => scrolledCommandsMark(commands))
  return title
}

/** @purity pure */
export function titleStripWidthStyle(brandingSeatPx: number): string {
  const kept = chromeScaledPx(NOT_STORED_TITLE_STRIP_SIZES['S-648'])
  const dividerPx = NOT_STORED_DOCUMENT_TITLE_SIZES['S-492'] + appHeaderInsetPx() * 2
  const othersPx = brandingSeatPx + dividerPx + appHeaderGapPx()
  return `width:max(0px,min(${kept}px,calc(100% - ${othersPx}px - ${widestEntranceCss()})));`
}

export const WIDEST_ENTRANCE_VAR = '--grs-widest-entrance'

// Why: IMPS-2091 keeps the widest entrance, which only a read knows; until the first read, one plain entrance stands in.
/** @purity pure */
const widestEntranceCss = (): string => `var(${WIDEST_ENTRANCE_VAR},${entranceOuterWidthPx()}px)`

// Why: the header holds its commands row (RVF-51): fillAppHeader keeps it and removes every other child.
/** @purity semi-pure-mutable */
function heldHeaderCommandsOf(header: HTMLElement): HTMLElement | undefined {
  const held = Array.from(header.childNodes).find((one) => (one as Partial<Element>).getAttribute?.('data-role') === ROLE.headerCommands)
  return held as HTMLElement | undefined
}

/** @purity non-pure */
function headerCommandsOf(host: Document, header: HTMLElement): HTMLElement {
  const held = heldHeaderCommandsOf(header)
  if (held !== undefined) return held
  const commands = part(host, 'span', ROLE.headerCommands, STYLE.headerCommands)
  followHeaderCommands(commands)
  return commands
}

const WHEEL_MAY_STOP_DEFAULT: AddEventListenerOptions = { passive: false }

/** @purity non-pure */
function followHeaderCommands(commands: HTMLElement): void {
  if (typeof commands.addEventListener !== 'function') return
  commands.addEventListener('wheel', /** @purity non-pure */ (event) => turnHeaderCommands(commands, event as WheelEvent), WHEEL_MAY_STOP_DEFAULT)
  commands.addEventListener('focusin', /** @purity non-pure */ (event) => showFocusedEntrance(event.target))
  commands.addEventListener('scroll', /** @purity non-pure */ () => atNextPaint(/** @purity semi-pure-mutable */ () => scrolledCommandsMark(commands)))
}

/** @purity non-pure */
export function remarkHeaderCommands(header: HTMLElement): void {
  const commands = heldHeaderCommandsOf(header)
  if (commands !== undefined) atNextPaint(/** @purity semi-pure-mutable */ () => scrolledCommandsMark(commands))
}

/** @purity non-pure */
function showFocusedEntrance(target: EventTarget | null): void {
  const entrance = target as Partial<Element> | null
  entrance?.scrollIntoView?.({ inline: 'nearest', block: 'nearest' })
}

/** @purity semi-pure-mutable */
function commandsScrollRangePx(commands: HTMLElement): number {
  return Math.max(0, (commands.scrollWidth || 0) - (commands.clientWidth || 0))
}

export const SURFACE_STANDING_MARK = 'data-surface-standing'

/** @purity non-pure */
export function markSurfaceStanding(header: HTMLElement, isStanding: boolean): void {
  markSide(header, SURFACE_STANDING_MARK, isStanding)
}

// Spec: IMPS-2087, IMPS-2088, IMPS-2093, IMPS-2002, MK-1, MK-5, IMPS-1515
/** @purity non-pure */
export function turnHeaderCommands(commands: HTMLElement, wheel: WheelEvent): void {
  const isPrimaryPressed = isControlOrCommandPressed(wheel.ctrlKey, wheel.metaKey)
  const isPlain = !isPrimaryPressed && !wheel.shiftKey
  const isPrimaryShift = isPrimaryPressed && wheel.shiftKey
  if (wheel.altKey || !(isPlain || isPrimaryShift)) return
  const range = commandsScrollRangePx(commands)
  if (range === 0 || (commands.parentNode as Partial<Element> | null)?.hasAttribute?.(SURFACE_STANDING_MARK) === true) return
  wheel.preventDefault()
  wheel.stopPropagation()
  const turned = Math.abs(wheel.deltaX) > Math.abs(wheel.deltaY) ? wheel.deltaX : wheel.deltaY
  const unitPx = wheel.deltaMode === wheel.DOM_DELTA_PAGE ? commands.clientWidth : wheelLinePx(wheel, commands)
  const stepPx = turned * unitPx
  if (stepPx === 0) return
  const widestPx = widestEntrancePx(commands)
  const slackPx = (commands.clientWidth || 0) - widestPx
  const leftPx = commands.scrollLeft || 0
  const cappedPx = Math.min(Math.max(stepPx, 1 - slackPx), slackPx - 1)
  const toPx = slackPx < widestPx / 2 ? nextEntranceLeftPx(commands, stepPx > 0, range) : leftPx + cappedPx
  commands.scrollLeft = Math.min(Math.max(toPx, 0), range)
}

/** @purity semi-pure-mutable */
function widestEntrancePx(commands: HTMLElement): number {
  const widths = Array.from(commands.children ?? [], /** @purity semi-pure-mutable */ (entrance) => (entrance as HTMLElement).offsetWidth || 0)
  return widths.reduce(/** @purity pure */ (widest, width) => Math.max(widest, width), 0)
}

// Why: IMPS-2093 -- a row about one entrance wide steps one entrance at a time, its left edge on the row's; 1 px keeps a rounded stop inside.
/** @purity semi-pure-mutable */
function nextEntranceLeftPx(commands: HTMLElement, isForward: boolean, range: number): number {
  const atPx = commands.scrollLeft || 0
  const rowLeftPx = commands.getBoundingClientRect?.().left ?? 0
  const lefts = Array.from(commands.children ?? [], /** @purity semi-pure-mutable */ (entrance) => entrance.getBoundingClientRect().left - rowLeftPx + atPx)
  const ahead = lefts.filter(/** @purity pure */ (left) => (isForward ? left > atPx + 1 : left < atPx - 1))
  if (ahead.length === 0) return isForward ? range : 0
  return isForward ? Math.min(...ahead) : Math.max(...ahead)
}

export const HIDDEN_BEFORE_MARK = 'data-hidden-before'

export const HIDDEN_AFTER_MARK = 'data-hidden-after'

// Spec: IMPS-2089, IMPS-2090, IMPS-2091, IMPS-2055
/** @purity non-pure */
export function scrolledCommandsMark(commands: HTMLElement): () => void {
  const range = commandsScrollRangePx(commands)
  const left = commands.scrollLeft || 0
  const kept = Math.min(Math.max(left, 0), range)
  const widestPx = widestEntrancePx(commands)
  return /** @purity non-pure */ () => {
    if (kept !== left) commands.scrollLeft = kept
    if (widestPx > 0) (commands.parentNode as HTMLElement | null)?.style?.setProperty?.(WIDEST_ENTRANCE_VAR, `${widestPx}px`)
    markSide(commands, HIDDEN_BEFORE_MARK, kept > 0)
    markSide(commands, HIDDEN_AFTER_MARK, kept < range)
  }
}

/** @purity non-pure */
function markSide(commands: HTMLElement, mark: string, isHidden: boolean): void {
  if (isHidden) commands.setAttribute(mark, '')
  else commands.removeAttribute(mark)
}

/** @purity pure */
export function headerCommandsCss(role: string): string {
  const slopePx = chromeScaledPx(NOT_STORED_ICON_SIZES['S-138'])
  const at = `[data-role="${role}"]`
  const fade = (gradient: string): string => `-webkit-mask-image:${gradient};mask-image:${gradient};`
  return (
    `${at}{scrollbar-width:none;}${at}::-webkit-scrollbar{display:none;}` +
    `${at}[${HIDDEN_BEFORE_MARK}]{${fade(`linear-gradient(to right,transparent,#000 ${slopePx}px)`)}}` +
    `${at}[${HIDDEN_AFTER_MARK}]{${fade(`linear-gradient(to left,transparent,#000 ${slopePx}px)`)}}` +
    `${at}[${HIDDEN_BEFORE_MARK}][${HIDDEN_AFTER_MARK}]{${fade(`linear-gradient(to right,transparent,#000 ${slopePx}px,#000 calc(100% - ${slopePx}px),transparent)`)}}`
  )
}

// <generated -- do not edit by hand>
// Single source of truth:
//   docs/spec/_source/settings.json (table T-206)
// Rebuild: npm run gen   ||   npm run gen:check fails on drift.
// Spec: T-206
const NOT_STORED_FILE_STATUS_SIZES: {
  readonly 'S-210': number
  readonly 'S-449': number
} = {
  'S-210': 0.9375,
  'S-449': 1.125,
}

// Spec: T-206
const NOT_STORED_TITLE_STRIP_SIZES: {
  readonly 'S-648': number
} = {
  'S-648': 180,
}
// </generated>
