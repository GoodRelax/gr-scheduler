// File: DomScreenSurface: the cues shown for a moment: the display scale message (SE-4, SE-5), the words of an entrance that cannot be pressed, the Drop Cue and the ripple where a jump lands.
// @unit      UF-269   (docs/spec/05-07-design.md, table T-075)
// @component DomScreenSurface, layer Framework (table T-062)
// @purity    non-pure

import type { ScreenView } from '../../adapter/screen-renderer/screen-renderer'
import type { ScreenRect } from '../../entity/layout-engine/screen-regions/screen-regions'
import { showPointTip, type TooltipMarks } from './tooltips-drawing'
import { made, part, ROLE, dropCueStyle, startJumpRipple, rippleStyle } from './dom-screen-surface'
import { SCALE_MESSAGE_STYLE, DROP_CUE_WORDS_STYLE } from './shared-styles-drawing'

const SCALE_MESSAGE_MARK = 'data-scale-message'

// Spec: FR-039, SE-4, SE-5
// Trap: no data-role and pointer-events:none, so readScreenPartAt never answers it and a
// press lands on what lies under it; one element, rewritten in place, never stacked (SE-4).
/** @purity non-pure */
function showScaleMessage(host: Document, layer: HTMLElement, text: string | undefined): void {
  if (text === undefined) {
    if (layer.firstElementChild !== null) layer.replaceChildren()
    return
  }
  const shown = layer.firstElementChild
  if (shown !== null) {
    if (shown.textContent !== text) shown.textContent = text
    return
  }
  const box = made(host, 'div', SCALE_MESSAGE_STYLE.box)
  box.setAttribute(SCALE_MESSAGE_MARK, '')
  box.textContent = text
  layer.append(box)
}

// Spec: SE-5, DC-3, CU-3, DC-9, EZ-6
/** @purity non-pure */
export function showUnpressableWords(
  host: Document,
  scaleMessageLayer: HTMLElement,
  pointLayers: { readonly readout: HTMLElement; readonly tips: HTMLElement; readonly marks: TooltipMarks },
  view: ScreenView,
): void {
  showScaleMessage(host, scaleMessageLayer, view.scaleMessage)
  const label = view.guideCursorLabel
  showPointTip(host, pointLayers.readout, view.dualCursorReadout ?? (label === undefined ? undefined : { lines: [label.text], at: label.at }), pointLayers.marks, pointLayers.tips)
}

// Spec: OP-17, U-68, UZ-1
// Trap: pointer-events:none on every part, so a drop still lands on the window (OP-2) and no press is taken.
/** @purity non-pure */
export function showDropCue(host: Document, layer: HTMLElement, cue: ScreenView['dropCue']): void {
  if (cue === undefined) {
    if (layer.firstElementChild !== null) layer.replaceChildren()
    return
  }
  const box = layer.firstElementChild ?? layer.appendChild(part(host, 'div', ROLE.dropCue, ''))
  const style = dropCueStyle(cue.area)
  if (box.getAttribute('style') !== style) box.setAttribute('style', style)
  const words = box.firstElementChild ?? box.appendChild(made(host, 'span', DROP_CUE_WORDS_STYLE))
  if (words.textContent !== cue.text) words.textContent = cue.text
}

export const JUMP_RIPPLE_ROLE = 'Jump Ripple'

const LANDING_ATTRIBUTE = 'data-landing'

export const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)'

// Spec: SJ-10, U-50
/** @purity pure */
export function rippleClipStyle(within: ScreenRect): string {
  return (
    'position:absolute;overflow:hidden;pointer-events:none;' +
    `left:${within.x}px;top:${within.y}px;width:${within.width}px;height:${within.height}px;`
  )
}

// Spec: SJ-10, EL-17, UZ-12
/** @purity non-pure */
export function showJumpRipple(host: Document, layer: HTMLElement, ripple: ScreenView['jumpRipple'], isMonochrome: boolean): void {
  if (ripple === undefined) {
    if (layer.hasAttribute(LANDING_ATTRIBUTE)) layer.replaceChildren()
    layer.removeAttribute(LANDING_ATTRIBUTE)
    return
  }
  const landing = String(ripple.landing)
  if (layer.getAttribute(LANDING_ATTRIBUTE) !== landing) {
    layer.setAttribute(LANDING_ATTRIBUTE, landing)
    layer.replaceChildren()
    startJumpRipple(host, layer, ripple, isMonochrome)
    return
  }
  const clip = layer.firstElementChild
  const clipStyle = rippleClipStyle(ripple.within)
  if (clip !== null && clip.getAttribute('style') !== clipStyle) clip.setAttribute('style', clipStyle)
  const ring = clip?.firstElementChild ?? null
  const ringStyle = rippleStyle(ripple, isMonochrome)
  if (ring !== null && ring.getAttribute('style') !== ringStyle) ring.setAttribute('style', ringStyle)
}
