// File: SvgRenderer: the progress status mark and the resume mark of each task -- colors, dot, symbol, glyph.
// @unit      UF-283  (docs/spec/05-07-design.md, table T-075)
// @component SvgRenderer, layer Adapter (table T-062)
// @purity    pure

import { type DrawnSettings, SETTINGS_CONSTANTS } from '../../entity/document-model/document-settings/document-settings'
import type { DrawnGeometry, MarkerGeometry } from '../../entity/layout-engine/schedule-geometry/schedule-geometry'
import { figureKey, NOT_STORED_DELAY_MARK_SIZES, pointsOf, rounded } from './svg-renderer'
import type { MarkerStrokePx } from './schedule-task-figures'

// Spec: IMPS-493, IMPS-494, IMPS-495, IMPS-505, IMPS-614
/** @purity pure */
function markColorsOf(
  symbol: MarkerGeometry['symbol'],
  themed: (specTableRowId: string) => string,
): { readonly ground: string; readonly ink: string } {
  switch (symbol) {
    case 'PM-4':
      return { ground: themed('S-326'), ink: themed('S-327') }
    case 'DG-1':
      return { ground: themed('S-389'), ink: themed('S-390') }
    case 'DG-2':
      return { ground: themed('S-387'), ink: themed('S-388') }
    case 'DG-3':
      return { ground: themed('S-385'), ink: themed('S-386') }
    default:
      return { ground: themed('S-162'), ink: themed('S-161') }
  }
}

// Spec: IMPS-498
/** @purity pure */
function markDotSvg(x: number, marker: MarkerGeometry, ink: string, named: string): string {
  const r = marker.radius * NOT_STORED_DELAY_MARK_SIZES['S-341']
  return (
    `<circle cx="${rounded(x)}" cy="${rounded(marker.center.y + r * NOT_STORED_DELAY_MARK_SIZES['S-330'])}"` +
    ` r="${rounded(marker.radius * NOT_STORED_DELAY_MARK_SIZES['S-331'])}" fill="${ink}"${named}/>`
  )
}

// Spec: IMPS-497, IMPS-498
/** @purity pure */
function bangSvg(x: number, marker: MarkerGeometry, ink: string, settings: MarkerStrokePx, named: string): string {
  const r = marker.radius * NOT_STORED_DELAY_MARK_SIZES['S-341']
  return (
    `<line x1="${rounded(x)}" y1="${rounded(marker.center.y - r)}` +
    `" x2="${rounded(x)}" y2="${rounded(marker.center.y + r * NOT_STORED_DELAY_MARK_SIZES['S-329'])}"` +
    ` stroke="${ink}" stroke-width="${rounded(settings.markerStrokePx * NOT_STORED_DELAY_MARK_SIZES['S-328'])}"${named}/>` +
    markDotSvg(x, marker, ink, named)
  )
}

/** @purity pure */
function questionSvg(marker: MarkerGeometry, ink: string, settings: MarkerStrokePx, named: string): string {
  const { center, radius } = marker
  const top = center.y - radius
  const hookY = top + radius * 2 * NOT_STORED_DELAY_MARK_SIZES['S-392']
  const hook = radius * 2 * NOT_STORED_DELAY_MARK_SIZES['S-393']
  const stemBottom = top + radius * 2 * NOT_STORED_DELAY_MARK_SIZES['S-394']
  return (
    `<path d="M${rounded(center.x - hook)} ${rounded(hookY)}` +
    ` A${rounded(hook)} ${rounded(hook)} 0 1 1 ${rounded(center.x)} ${rounded(hookY + hook)}` +
    ` L${rounded(center.x)} ${rounded(stemBottom)}"` +
    ` fill="none" stroke="${ink}" stroke-width="${rounded(settings.markerStrokePx * NOT_STORED_DELAY_MARK_SIZES['S-328'])}"${named}/>` +
    markDotSvg(center.x, marker, ink, named)
  )
}

/** @purity pure */
function flameSvg(marker: MarkerGeometry, ink: string, named: string): string {
  const side = marker.radius * 2 * NOT_STORED_DELAY_MARK_SIZES['S-396']
  return (
    `<path d="${NOT_STORED_DELAY_MARK_SIZES['S-395']}"` +
    ` transform="translate(${rounded(marker.center.x - side / 2)} ${rounded(marker.center.y - side / 2)})` +
    ` scale(${rounded(side)})" fill="${ink}"${named}/>`
  )
}

// Spec: PM-1, FR-013, S-341, S-601, IMPS-500, IMPS-501
// Why: PM-3's bar, with two head strokes from its right end that run back at 45 degrees.
/** @purity pure */
function arrowSvg(marker: MarkerGeometry, ink: string, settings: MarkerStrokePx, named: string): string {
  const { center, radius } = marker
  const half = radius * NOT_STORED_DELAY_MARK_SIZES['S-341']
  const head = half * NOT_STORED_DELAY_MARK_SIZES['S-601']
  const tip = center.x + half
  return (
    `<path d="M ${rounded(center.x - half)} ${rounded(center.y)} H ${rounded(tip)}` +
    ` M ${rounded(tip - head)} ${rounded(center.y - head)} L ${rounded(tip)} ${rounded(center.y)}` +
    ` L ${rounded(tip - head)} ${rounded(center.y + head)}" fill="none"` +
    ` stroke="${ink}" stroke-width="${rounded(settings.markerStrokePx * NOT_STORED_DELAY_MARK_SIZES['S-328'])}"${named}/>`
  )
}

// Spec: ZO-3, T-021, T-315, FR-013, IMPS-605, IMPS-606, IMPS-614, IMPS-499, IMPS-511, IMPS-512, PM-1a, PM-2, PM-3, FR-030, NFR-006
/** @purity pure */
function markSymbolSvg(marker: MarkerGeometry, ink: string, settings: MarkerStrokePx, named: string): string {
  const { center, radius } = marker
  const stroke = rounded(settings.markerStrokePx)
  const r = radius * NOT_STORED_DELAY_MARK_SIZES['S-341']
  switch (marker.symbol) {
    case 'PM-1':
      return arrowSvg(marker, ink, settings, named)
    case 'PM-1a':
      return `<circle cx="${rounded(center.x)}" cy="${rounded(center.y)}" r="${rounded(radius * 0.18)}" fill="${ink}"${named}/>`
    case 'PM-2':
      return (
        `<polyline points="${rounded(center.x - r)},${rounded(center.y)}` +
        ` ${rounded(center.x - r * 0.2)},${rounded(center.y + r * 0.7)}` +
        ` ${rounded(center.x + r)},${rounded(center.y - r * 0.7)}"` +
        ` fill="none" stroke="${ink}" stroke-width="${stroke}"${named}/>`
      )
    case 'PM-3':
      return (
        `<line x1="${rounded(center.x - r)}" y1="${rounded(center.y)}` +
        `" x2="${rounded(center.x + r)}" y2="${rounded(center.y)}"` +
        ` stroke="${ink}" stroke-width="${rounded(settings.markerStrokePx * NOT_STORED_DELAY_MARK_SIZES['S-328'])}"${named}/>`
      )
    case 'PM-4':
      return bangSvg(center.x, marker, ink, settings, named)
    case 'DG-1':
      return questionSvg(marker, ink, settings, named)
    case 'DG-2':
      return flameSvg(marker, ink, named)
    case 'DG-3': {
      const half = radius * NOT_STORED_DELAY_MARK_SIZES['S-391']
      return bangSvg(center.x - half, marker, ink, settings, named) + bangSvg(center.x + half, marker, ink, settings, named)
    }
  }
}

// Spec: ZO-3, T-021, FR-013, IMPS-491, IMPS-496, IMPS-502, IMPS-503, IMPS-506
/** @purity pure */
export function markerSvg(
  marker: MarkerGeometry,
  themed: (specTableRowId: string) => string,
  faintness: number,
  settings: MarkerStrokePx,
  key: string,
): string {
  const { center, radius } = marker
  const named = figureKey(key)
  const { ground, ink } = markColorsOf(marker.symbol, themed)
  const disc =
    `<circle cx="${rounded(center.x)}" cy="${rounded(center.y)}" r="${rounded(radius)}"` +
    ` fill="${ground}" stroke="${ink}" stroke-width="${rounded(settings.markerStrokePx)}"${named}/>`
  const drawn = disc + markSymbolSvg(marker, ink, settings, named)
  // Trap: one group opacity, not one per shape: overlapping translucent shapes darken the symbol past S-131.
  if (marker.symbol !== 'PM-1a') return drawn
  return `<g opacity="${rounded(faintness)}"${named}>${drawn}</g>`
}

// Spec: FR-133, T-021, T-315, SQ-5, DT-1, RW-4
/** @purity pure */
export function markerGlyphSvg(symbol: MarkerGeometry['symbol'], themed: (specTableRowId: string) => string): string {
  const side = SETTINGS_CONSTANTS.markerSizePx
  const stroke = SETTINGS_CONSTANTS.markerStrokePx
  const marker = { symbol, center: { x: side / 2, y: side / 2 }, radius: (side - stroke) / 2 }
  const drawn = markerSvg(marker, themed, SETTINGS_CONSTANTS.dummyOpacity, { markerStrokePx: stroke }, `glyph-${symbol}`)
  return `<svg viewBox="0 0 ${rounded(side)} ${rounded(side)}" width="1em" height="1em" aria-hidden="true">${drawn}</svg>`
}

// Spec: FR-044, LF-13, S-308, S-310, IMPS-456, IMPS-458
// Why: faint on the same condition the geometry shrinks it by S-25 (LF-13), so size and faintness never part.
/** @purity pure */
export function resumeSvg(
  resume: NonNullable<DrawnGeometry['tasks'][number]['resume']>, ink: string, settings: DrawnSettings, key: string,
): string {
  const named = figureKey(key)
  const drawn =
    `<polyline points="${pointsOf(resume.arm)}" fill="none" stroke="${ink}"` +
    ` stroke-width="${rounded(settings.markerStrokePx)}"` +
    ` stroke-dasharray="${rounded(settings.resumeDashOnPx)} ${rounded(settings.resumeDashOffPx)}"` +
    `${named}/>` +
    `<polygon points="${pointsOf(resume.head)}" fill="${ink}"${named}/>`
  // Trap: one group opacity, not one per shape: the arrow head overlaps the arm and would darken where they meet.
  if (resume.isValid && !resume.isUndecided) return drawn
  return `<g opacity="${rounded(settings.resumeOpacityUndecided)}"${named}>${drawn}</g>`
}
