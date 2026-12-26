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

// Why: what the surface holds of the picture beneath between calls; only DomSvgSurface writes it.
interface ShownBeneath {
  head: string
  cutIds: string
  picture: BeneathPicture | null
  shift: PictureShift
  root: Element | null
  holders: Holder[]
  held: Map<string, ShownPiece>
  moves: Map<Holder, string | null>
}

// Why: the root is written once; a new size or name changes its attributes and keeps the pieces shown.
/** @purity non-pure */
function rootFor(host: Element, shown: ShownBeneath, picture: BeneathPicture, overlay: Element | null): Element | null {
  if (shown.root === null) {
    host.innerHTML = `${picture.head}</svg>`
    shown.root = host.firstElementChild
    if (overlay !== null) host.append(overlay)
  } else if (picture.head !== shown.head) {
    headAttributesOnto(host.ownerDocument, picture.head, shown.root)
  }
  shown.head = picture.head
  // Why: the layers' cuts name the clip ids; a build that changes an id makes the holders anew, the pieces kept.
  const cutIds = `${picture.groundClipId}|${picture.scrollClipId ?? ''}`
  if (cutIds !== shown.cutIds) shown.holders = []
  shown.cutIds = cutIds
  return shown.root
}

// Spec: IF-1, IMPS-2054
/** @purity non-pure */
function piecesShown(document: Document, shown: ShownBeneath, picture: BeneathPicture, root: Element): void {
  const runs = runsOf(picture.pieces)
  const isSameHolders = runs.length === shown.holders.length &&
    runs.every(/** @purity pure */ (run, at) => holderSignatureOf(run[0] as PicturePiece) === shown.holders[at]?.signature)
  const old = isSameHolders ? [] : Array.from(root.children)
  if (!isSameHolders) {
    const layers = new Map<string, Element>()
    shown.holders = runs.map(/** @purity non-pure */ (run) => holderOf(document, picture, run, layers, root))
    shown.moves = new Map()
  }
  const placed = new Map<string, ShownPiece>()
  for (const [at, run] of runs.entries()) placePieces(document, (shown.holders[at] as Holder).inner, run, shown.held, placed)
  for (const one of old) one.remove()
  shown.held = placed
}

// Spec: IF-1, IMPS-2053
/** @purity non-pure */
function holdersMoved(shown: ShownBeneath, shift: PictureShift): void {
  for (const holder of shown.holders) {
    const move = moveOf(holder.space, shift)
    if (shown.moves.has(holder) && shown.moves.get(holder) === move) continue
    shown.moves.set(holder, move)
    if (move === null) holder.inner.removeAttribute('transform')
    else holder.inner.setAttribute('transform', move)
  }
}

/** @purity non-pure */
export function domSvgSurface(host: Element): SvgSurface {
  const document = host.ownerDocument
  const shown: ShownBeneath = {
    head: '', cutIds: '', picture: null, shift: { x: 0, y: 0 }, root: null, holders: [], held: new Map(), moves: new Map(),
  }
  let lastOverlay = ''
  let overlay: Element | null = null
  return {
    // Spec: IF-1, IMPS-2053, IMPS-2054
    /** @purity non-pure */
    showBeneathPicture(picture: BeneathPicture, shift: PictureShift): void {
      if (picture === shown.picture && shift.x === shown.shift.x && shift.y === shown.shift.y) return
      const isSamePicture = picture === shown.picture
      shown.picture = picture
      shown.shift = shift
      const root = rootFor(host, shown, picture, overlay)
      if (root === null) return
      if (!isSamePicture) piecesShown(document, shown, picture, root)
      holdersMoved(shown, shift)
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
