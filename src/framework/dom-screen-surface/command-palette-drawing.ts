// File: DomScreenSurface: the Command Palette: its grab band, minimize entry, groups and rules.
// @unit      UF-108  (docs/spec/05-07-design.md, table T-075)
// @component DomScreenSurface, layer Framework (table T-062)
// @purity    non-pure

import type { CommandPalette } from '../../adapter/screen-renderer/screen-renderer'
import {
  NOT_STORED_ARMED_LABEL_SIZES,
  NOT_STORED_PALETTE_GROUP_RULE_SIZES,
  NOT_STORED_PALETTE_ROW_CAP,
  PAINT,
  ROLE,
  STYLE,
  anchorKey,
  anchoredEntry,
  chromeScaledPx,
  commandEntry,
  entranceBorderPx,
  entranceOuterHeightPx,
  fillEntry,
  made,
  part,
} from './dom-screen-surface'
import { atNextPaint } from './window-frame-drawing'

export const PALETTE_GRAB_BAND_ENTRY = 'IC-53'

// Spec: FR-053, IMPS-1826
/** @purity pure */
export function paletteGroupRuleStyle(clearancePx: number = NOT_STORED_PALETTE_GROUP_RULE_SIZES['S-143'][1]): string {
  const [thickness] = NOT_STORED_PALETTE_GROUP_RULE_SIZES['S-143']
  return (
    `height:${thickness}px;margin:${clearancePx}px;` +
    `background:${PAINT.rule};pointer-events:none;`
  )
}

// Spec: FR-053, S-488, IMPS-1848, IMPS-1849
/** @purity pure */
export function paletteColumnsOf(entranceCount: number, perRowCap: number): number {
  if (entranceCount <= 0) return 0
  const rows = Math.ceil(entranceCount / perRowCap)
  return Math.ceil(entranceCount / rows)
}

// Spec: IMPS-1848, IMPS-1103, IMPS-1104, IMPS-1852
// Trap: rows of the outer height with both frame lines, ceiled as painted (DFC-160); the band and title bars keep theirs (DFC-3862).
/** @purity pure */
export function paletteColumnsStyle(entranceCount: number): string {
  const columns = paletteColumnsOf(entranceCount, NOT_STORED_PALETTE_ROW_CAP['S-488'])
  return `grid-template-columns:repeat(${columns},auto);grid-auto-rows:${entranceOuterHeightPx() + Math.ceil(entranceBorderPx()) * 2}px;`
}

// Spec: IMPS-1853, IMPS-1854
// Why: screen px on purpose (FR-053, IC-54, S-489); S-235 would take it below FR-077's S-8.
/** @purity pure */
export function armedLabelStyle(): string {
  return `font-size:${NOT_STORED_ARMED_LABEL_SIZES['S-489']}px;`
}

// Spec: SC-6
/** @purity pure */
function cornerStyle(at: { readonly x: number; readonly y: number }): string {
  return `position:absolute;left:${at.x}px;top:${at.y}px;`
}

// Spec: GR-19, FR-053, IMPS-1820, IMPS-1821, IMPS-1823, IMPS-1836, IMPS-1838, IMPS-1839, IMPS-1852
/** @purity non-pure */
function grabBandElement(
  host: Document,
  palette: CommandPalette,
  anchors: Map<string, HTMLElement>,
): HTMLElement {
  const { grabBandHeight: heightPx, minimize, isMinimized } = palette
  const band = made(host, 'div', STYLE.paletteGrabBand + `height:${chromeScaledPx(heightPx)}px;`)
  band.setAttribute('data-icon', PALETTE_GRAB_BAND_ENTRY)
  fillEntry(host, band, PALETTE_GRAB_BAND_ENTRY)
  const record = palette.bandRecord ?? null
  if (record !== null) band.prepend(anchoredEntry(host, record, anchors))

  const toggle = commandEntry(host, minimize)
  toggle.setAttribute('style', toggle.getAttribute('style') + STYLE.paletteMinimize)
  toggle.setAttribute('aria-pressed', String(isMinimized))
  anchors.set(anchorKey({ kind: 'icon', icon: minimize.icon }), toggle)
  band.append(toggle)
  return band
}

// Spec: U-26, FR-053, IMPS-1822, IMPS-1824, IMPS-1825, IMPS-1838, IMPS-1845, IMPS-1850, IMPS-1846
/** @purity non-pure */
export function paletteElement(
  host: Document,
  palette: CommandPalette,
  anchors: Map<string, HTMLElement>,
): HTMLElement {
  const drawn = part(
    host,
    'div',
    ROLE.commandPalette,
    cornerStyle(palette.at) + STYLE.commandPalette,
  )
  const laid: HTMLElement[] = []
  for (const group of palette.groups) {
    if (laid.length > 0) laid.push(made(host, 'div', paletteGroupRuleStyle(chromeScaledPx(NOT_STORED_PALETTE_GROUP_RULE_SIZES['S-143'][1]))))
    const box = part(host, 'div', ROLE.paletteGroups, STYLE.paletteGroup)
    const columns = paletteColumnsStyle(group.commands.length)
    const commands = part(host, 'div', ROLE.paletteCommands, STYLE.paletteCommands + columns)
    for (const item of group.commands) {
      commands.append(anchoredEntry(host, item, anchors))
    }
    box.append(commands)
    laid.push(box)
  }
  const armed =
    palette.armedText === null ? null : made(host, 'div', STYLE.armedText + armedLabelStyle())
  if (armed !== null) armed.textContent = palette.armedText

  // Trap: the band is a child of the palette part, never a sibling: PALETTE_FAINT_CSS's :hover would not keep matching it.
  const band = grabBandElement(host, palette, anchors)
  anchors.set(anchorKey({ kind: 'icon', icon: PALETTE_GRAB_BAND_ENTRY }), band)

  if (palette.isMinimized) {
    drawn.replaceChildren(band)
    return drawn
  }
  const contents = made(host, 'div', STYLE.paletteContents)
  contents.replaceChildren(...laid, ...(armed === null ? [] : [armed]))

  drawn.replaceChildren(band, contents)
  return drawn
}

/** @purity non-pure */
export function fillCommandPalette(host: Document, layer: Element, palette: CommandPalette | null, anchors: Map<string, HTMLElement>): HTMLElement | null {
  const paletteDrawn = palette === null ? null : paletteElement(host, palette, anchors)
  layer.replaceChildren(...(paletteDrawn === null ? [] : [paletteDrawn]))
  return paletteDrawn
}

export interface PaletteBandPx {
  readonly width: number
  readonly height: number
}

// Spec: IMPS-2085, IMPS-2055, NC-11, FT-3
/** @purity non-pure */
export function paletteBandWatch(onBand: (bandPx: PaletteBandPx) => void): (palette: HTMLElement | null, anchors: Map<string, HTMLElement>) => void {
  let bandPx: PaletteBandPx = { width: 0, height: 0 }
  let watched: readonly HTMLElement[] = []

  /** @purity non-pure */
  function settleBand(width: number, height: number): void {
    if (width === bandPx.width && height === bandPx.height) return
    bandPx = { width, height }
    onBand(bandPx)
  }

  /** @purity non-pure */
  function readCornerToGripEnd(): (() => void) | void {
    const [corner, gripEnd] = watched.map((one) => one.getBoundingClientRect())
    if (corner === undefined || gripEnd === undefined) return
    return () => settleBand(gripEnd.right - corner.left, gripEnd.bottom - corner.top)
  }

  const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => atNextPaint(readCornerToGripEnd))
  /** @purity non-pure */
  function rewatchPaletteBand(palette: HTMLElement | null, anchors: Map<string, HTMLElement>): void {
    observer?.disconnect()
    const grip = anchors.get(anchorKey({ kind: 'icon', icon: PALETTE_GRAB_BAND_ENTRY }))
    watched = palette === null || grip === undefined ? [] : [palette, grip]
    for (const one of watched) observer?.observe(one, { box: 'border-box' })
    if (watched.length === 0) settleBand(0, 0)
  }
  return rewatchPaletteBand
}
