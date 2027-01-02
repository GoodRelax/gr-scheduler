// File: DomScreenSurface: the Panel Divider bands and lines and the Scrollbars, drawn from the frame, and the App Header height above it.
// @unit      UF-103  (docs/spec/05-07-design.md, table T-075)
// @component DomScreenSurface, layer Framework (table T-062)
// @purity    non-pure

import type { AppHeaderItems, ScreenFrame } from '../../adapter/screen-renderer/screen-renderer'
import type { ScreenRect } from '../../entity/layout-engine/screen-regions/screen-regions'
import {
  ROLE,
  SCROLLBAR_AXIS_ATTRIBUTE,
  STYLE,
  anchorKey,
  boxStyle,
  made,
  part,
} from './dom-screen-surface'
import { fillAppHeader, remarkHeaderCommands } from './app-header-drawing'

/** @purity pure */
function boxStyleWithin(box: ScreenRect, container: ScreenRect): string {
  return boxStyle({
    x: box.x - container.x,
    y: box.y - container.y,
    width: box.width,
    height: box.height,
  })
}

/** @purity pure */
export function panelEdge(
  frame: ScreenFrame,
  panel: 'taskGroupPanel' | 'propertiesPanel',
): ScreenRect | null {
  const divider = frame.dividers.find((one) => one.panel === panel)
  return divider === undefined ? null : divider.line
}

/** @purity pure */
export function horizontalScrollbar(frame: ScreenFrame): ScreenFrame['scrollbars'][number] | undefined {
  return frame.scrollbars.find((one) => one.axis === 'horizontal')
}

// Spec: U-21, U-24, SC-4, GR-22
/** @purity non-pure */
export function fillScreenFrame(
  host: Document,
  layer: HTMLElement,
  bandLayer: HTMLElement,
  frame: ScreenFrame,
  anchors: Map<string, HTMLElement>,
): void {
  const drawn: HTMLElement[] = []
  const bands: HTMLElement[] = []
  for (const divider of frame.dividers) {
    const band = part(host, 'div', ROLE.panelDivider, boxStyle(divider.band) + STYLE.dividerBand)
    band.setAttribute('data-panel', divider.panel)
    bands.push(band)
    drawn.push(made(host, 'div', boxStyle(divider.line) + STYLE.dividerLine))
  }
  bandLayer.replaceChildren(...bands)
  for (const bar of frame.scrollbars) {
    const track = part(host, 'div', ROLE.scrollbars, boxStyle(bar.track) + STYLE.scrollbarTrack)
    track.setAttribute(SCROLLBAR_AXIS_ATTRIBUTE, bar.axis)
    // Trap: the thumb stays inside the track: readScreenPartAt reads data-axis off ancestors.
    track.append(
      made(host, 'div', boxStyleWithin(bar.thumb, bar.track) + STYLE.scrollbarThumb),
    )
    anchors.set(anchorKey({ kind: 'scrollbar', axis: bar.axis }), track)
    drawn.push(track)
  }
  layer.replaceChildren(...drawn)
}

// Spec: IMPS-1759, BO-1
// Why: BO-1 precedes BO-2, so no document's entries are known; one entry and the Branding set the row's height.
export const STARTUP_APP_HEADER_ITEMS: AppHeaderItems = {
  brandingText: '\u00a0',
  documentTitle: null,
  openedFileName: null,
  fileSavedAt: null,
  fileSavedByteLength: null,
  fileNeverSavedText: '',
  commands: [{ icon: 'IC-21', isEnabled: true, isPressed: false, isArmed: false, isChosen: false, label: '' }],
  language: 'en',
}

// Spec: IMPS-1759, IMPS-1777, IMPS-2055, FT-3
// Trap: the notification's borderBoxSize, never a read of the header: another notification in the same paint may have written the page.
/** @purity non-pure */
export function watchAppHeaderHeight(header: HTMLElement, onHeight: (heightPx: number) => void): void {
  const Observer = (globalThis as { readonly ResizeObserver?: typeof ResizeObserver }).ResizeObserver
  if (Observer === undefined) return
  new Observer(/** @purity non-pure */ (entries) => {
    const box = entries[entries.length - 1]?.borderBoxSize?.[0]
    remarkHeaderCommands(header)
    if (box !== undefined) onHeight(box.blockSize)
  }).observe(header, { box: 'border-box' })
}

// Spec: IMPS-1758
// Why: the cap sits on the box itself, so the box and its region keep one height; past it the centred row spends the padding first.
/** @purity non-pure */
export function fillCappedAppHeader(host: Document, header: HTMLElement, items: AppHeaderItems, anchors: Map<string, HTMLElement>): HTMLElement {
  header.style.maxHeight = items.appHeaderMaxHeightPx === undefined ? '' : `${items.appHeaderMaxHeightPx}px`
  return fillAppHeader(host, header, items, anchors)
}

// Spec: IMPS-1759, IMPS-1758, BO-1
// Why: the one read before the first frame, of a box filled and capped as the first view fills it.
/** @purity non-pure */
export function startupAppHeaderHeightPx(host: Document, header: HTMLElement, maxHeightPx: number | undefined): number {
  const capped = maxHeightPx === undefined ? STARTUP_APP_HEADER_ITEMS : { ...STARTUP_APP_HEADER_ITEMS, appHeaderMaxHeightPx: maxHeightPx }
  fillCappedAppHeader(host, header, capped, new Map())
  return header.getBoundingClientRect().height
}
