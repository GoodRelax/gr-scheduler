// File: DomSvgSurface: implements SvgSurface (table T-065 IF-1) in the page.
// @unit      UF-49   (docs/spec/05-07-design.md, table T-075)
// @component DomSvgSurface, layer Framework (table T-062)
// @purity    non-pure
// @publishes table T-064 row PI-26

import type { BeneathPicture, PicturePiece, PictureShift, SvgSurface } from '../../adapter/svg-renderer/svg-renderer'

// Why: on the host's top-left over the picture beneath; it takes no point, so IF-9's answer is the same with or without it.
const MARQUEE_OVERLAY_PLACEMENT = 'position:absolute;left:0;top:0;pointer-events:none'

const SVG_NAMESPACE = 'http://www.w3.org/2000/svg'

// Why: one holder per run of pieces of one layer, cut and space; inner takes the pieces and the move.
interface Holder {
  readonly signature: string
  readonly outer: Element
  readonly inner: Element
  readonly space: PicturePiece['space']
}

interface ShownPiece {
  readonly svg: string
  readonly node: Element
}

/** @purity pure */
function holderSignatureOf(piece: PicturePiece): string {
  return `${piece.layer}|${piece.clip}|${piece.space}`
}

/** @purity pure */
function runsOf(pieces: readonly PicturePiece[]): readonly (readonly PicturePiece[])[] {
  const runs: PicturePiece[][] = []
  let last = ''
  for (const piece of pieces) {
    const signature = holderSignatureOf(piece)
    const run = runs[runs.length - 1]
    if (run !== undefined && signature === last) run.push(piece)
    else runs.push([piece])
    last = signature
  }
  return runs
}

// Spec: IF-1, IMPS-2053
/** @purity pure */
function moveOf(space: PicturePiece['space'], shift: PictureShift): string | null {
  if (space === 'screen') return null
  const y = space === 'document' ? shift.y : 0
  if (shift.x === 0 && y === 0) return null
  return `translate(${Math.round(shift.x * 100) / 100} ${Math.round(y * 100) / 100})`
}

/** @purity non-pure */
function element(document: Document, attributes: Readonly<Record<string, string>>): Element {
  const made = document.createElementNS(SVG_NAMESPACE, 'g')
  for (const [name, value] of Object.entries(attributes)) made.setAttribute(name, value)
  return made
}

// Spec: IF-1, IMPS-1739
// Why: a row of table T-020 is cut to the lanes' ground and named as before; the rest below the band takes its own cut.
/** @purity non-pure */
function holderOf(document: Document, picture: BeneathPicture, run: readonly PicturePiece[], layers: Map<string, Element>, root: Element): Holder {
  const first = run[0] as PicturePiece
  let layer = layers.get(first.layer)
  if (layer === undefined) {
    const isRow = first.layer.startsWith('ZO-')
    const cut = element(document, isRow ? { 'clip-path': `url(#${picture.groundClipId})` } : { 'data-picture': first.layer })
    layer = isRow ? cut.appendChild(element(document, { 'data-zo': first.layer })) : cut
    root.appendChild(cut)
    layers.set(first.layer, layer)
  }
  const outer = first.clip === 'belowBand' && picture.scrollClipId !== null
    ? element(document, { 'clip-path': `url(#${picture.scrollClipId})` })
    : null
  const inner = element(document, {})
  if (outer !== null) outer.appendChild(inner)
  layer.appendChild(outer ?? inner)
  return { signature: holderSignatureOf(first), outer: outer ?? inner, inner, space: first.space }
}

// Spec: IF-1, IMPS-2054
// Why: a piece whose string is unchanged keeps its element; the new ones are parsed in one go and put in order.
/** @purity non-pure */
function placePieces(
  document: Document, holder: Element, run: readonly PicturePiece[], held: ReadonlyMap<string, ShownPiece>, shown: Map<string, ShownPiece>,
): void {
  const nodes: (Element | undefined)[] = run.map(/** @purity non-pure */ (piece) => {
    const kept = held.get(piece.key)
    return kept !== undefined && kept.svg === piece.svg ? kept.node : undefined
  })
  const fresh = run.flatMap(/** @purity pure */ (_piece, at) => (nodes[at] === undefined ? [at] : []))
  if (fresh.length > 0) {
    const parsed = element(document, {})
    // Trap: innerHTML is safe only for the escaped output of beneathPictureFromSchedule; other markup is not validated (FR-023).
    parsed.innerHTML = fresh.map(/** @purity pure */ (at) => run[at]?.svg ?? '').join('')
    const made = Array.from(parsed.children)
    for (const [index, at] of fresh.entries()) nodes[at] = made[index]
  }
  let cursor = holder.firstElementChild
  for (const [at, node] of nodes.entries()) {
    const piece = run[at]
    if (node === undefined || piece === undefined) continue
    shown.set(piece.key, { svg: piece.svg, node })
    if (node === cursor) cursor = cursor.nextElementSibling
    else holder.insertBefore(node, cursor)
  }
  while (cursor !== null) {
    const next = cursor.nextElementSibling
    cursor.remove()
    cursor = next
  }
}

// Spec: IF-1
/** @purity non-pure */
function headAttributesOnto(document: Document, head: string, root: Element): void {
  const parsed = document.createElementNS(SVG_NAMESPACE, 'g')
  parsed.innerHTML = `${head}</svg>`
  const made = parsed.firstElementChild
  if (made === null) return
  for (const name of root.getAttributeNames()) if (!made.hasAttribute(name)) root.removeAttribute(name)
  for (const name of made.getAttributeNames()) root.setAttribute(name, made.getAttribute(name) ?? '')
}

/** @purity non-pure */
export function domSvgSurface(host: Element): SvgSurface {
  const document = host.ownerDocument
  let head = ''
  let shownCutIds = ''
  let shownPicture: BeneathPicture | null = null
  let shownShift: PictureShift = { x: 0, y: 0 }
  let root: Element | null = null
  let holders: Holder[] = []
  let held = new Map<string, ShownPiece>()
  let moves = new Map<Holder, string | null>()
  let lastOverlay = ''
  let overlay: Element | null = null
  return {
    // Spec: IF-1, IMPS-2053, IMPS-2054
    /** @purity non-pure */
    showBeneathPicture(picture: BeneathPicture, shift: PictureShift): void {
      if (picture === shownPicture && shift.x === shownShift.x && shift.y === shownShift.y) return
      shownPicture = picture
      shownShift = shift
      if (root === null) {
        host.innerHTML = `${picture.head}</svg>`
        root = host.firstElementChild
        if (overlay !== null) host.append(overlay)
      } else if (picture.head !== head) {
        // Trap: the pieces shown stay; only the root's size and name change (IF-1: no refill of the host).
        headAttributesOnto(document, picture.head, root)
      }
      head = picture.head
      // Why: the layers' cuts name the clip ids; a build that changes an id makes the holders anew, the pieces kept.
      const cutIds = `${picture.groundClipId}|${picture.scrollClipId ?? ''}`
      if (cutIds !== shownCutIds) holders = []
      shownCutIds = cutIds
      if (root === null) return
      const runs = runsOf(picture.pieces)
      const isSameHolders = runs.length === holders.length &&
        runs.every(/** @purity pure */ (run, at) => holderSignatureOf(run[0] as PicturePiece) === holders[at]?.signature)
      if (!isSameHolders) {
        const layers = new Map<string, Element>()
        const old = Array.from(root.children)
        holders = runs.map(/** @purity non-pure */ (run) => holderOf(document, picture, run, layers, root as Element))
        moves = new Map()
        const shown = new Map<string, ShownPiece>()
        for (const [at, run] of runs.entries()) placePieces(document, (holders[at] as Holder).inner, run, held, shown)
        for (const one of old) one.remove()
        held = shown
      } else {
        const shown = new Map<string, ShownPiece>()
        for (const [at, run] of runs.entries()) placePieces(document, (holders[at] as Holder).inner, run, held, shown)
        held = shown
      }
      for (const holder of holders) {
        const move = moveOf(holder.space, shift)
        if (moves.has(holder) && moves.get(holder) === move) continue
        moves.set(holder, move)
        if (move === null) holder.inner.removeAttribute('transform')
        else holder.inner.setAttribute('transform', move)
      }
    },
    /** @purity non-pure */
    showMarqueeOverlaySvg(svg: string): void {
      if (svg === lastOverlay) return
      lastOverlay = svg
      overlay?.remove()
      overlay = null
      if (svg === '') return
      host.insertAdjacentHTML('beforeend', svg)
      overlay = host.lastElementChild
      overlay?.setAttribute('style', `${overlay.getAttribute('style') ?? ''};${MARQUEE_OVERLAY_PLACEMENT}`)
    },
  }
}
