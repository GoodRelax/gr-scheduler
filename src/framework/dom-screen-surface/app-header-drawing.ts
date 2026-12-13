// File: DomScreenSurface: the App Header contents: document title, file name, saved time and size, entries.
// @unit      UF-104  (docs/spec/05-07-design.md, table T-075)
// @component DomScreenSurface, layer Framework (table T-062)
// @purity    non-pure

import type { AppHeaderItems, DisplayLanguage } from '../../adapter/screen-renderer/screen-renderer'
import {
  NOT_STORED_DOCUMENT_TITLE_SIZES,
  NOT_STORED_HELP_SIZES,
  ROLE,
  STYLE,
  anchoredEntry,
  chromeScaledPx,
  made,
  markAgentApiLink,
  part,
} from './dom-screen-surface'
import { linkElement } from './notices-drawing'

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

// Spec: U-31, FR-101, BR-7, HS-9, HS-10, HS-8, IMPS-990, IMPS-997, IMPS-998, IMPS-1779, IMPS-1778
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
  const strip = part(host, 'span', ROLE.titleAndFileStrip, STYLE.titleAndFileStrip)
  strip.append(titleGround, fileStatus)

  const commands = part(host, 'span', ROLE.headerCommands, `${STYLE.headerCommands}margin-left:${appHeaderGapPx()}px;`)
  for (const item of items.commands) {
    const entry = anchoredEntry(host, item, anchors)
    // Trap: after anchoredEntry, never before: fillEntry replaces the body and drops the code.
    if (item.icon === DISPLAY_LANGUAGE_ENTRY) {
      drawLanguageReading(host, entry, items.language)
    }
    if (item.agentApiLink !== undefined) markAgentApiLink(host, entry, item.agentApiLink)
    commands.append(entry)
  }

  // Trap: inset, seat, two divider gaps and the divider add up to documentTitleLeftPx, the export's title x (BR-2).
  header.replaceChildren(brandingElement(host, items.brandingText ?? '', items.brandingSeatPx ?? 0), divider, strip, commands)
  return title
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
// </generated>
