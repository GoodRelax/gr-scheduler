// File: BeneathPictureSvg: the picture handed to IF-1, read by a bench as text (IMPS-2053, IMPS-2054, IR-4)

import type { BeneathPicture, PicturePiece, PictureShift } from '../src/adapter/svg-renderer/svg-renderer'

// Summary: `joinedSvgOf()` shall join the pieces as IR-4's frame record does, with no holder and no move.
export function joinedSvgOf(picture: BeneathPicture): string {
  return `${picture.head}${picture.pieces.map((one) => one.svg).join('')}</svg>`
}

const moveOf = (space: PicturePiece['space'], shift: PictureShift): string => {
  const y = space === 'document' ? shift.y : 0
  if (space === 'screen' || (shift.x === 0 && y === 0)) return ''
  return ` transform="translate(${Math.round(shift.x * 100) / 100} ${Math.round(y * 100) / 100})"`
}

// Why: the picture as DomSvgSurface holds it -- one holder per run of a layer, cut and space, moved inside its cut.
export function shownSvgOf(picture: BeneathPicture, shift: PictureShift): string {
  const runs: { first: PicturePiece; svg: string }[] = []
  let last = ''
  for (const piece of picture.pieces) {
    const signature = `${piece.layer}|${piece.clip}|${piece.space}`
    const run = runs[runs.length - 1]
    if (run !== undefined && signature === last) run.svg += piece.svg
    else runs.push({ first: piece, svg: piece.svg })
    last = signature
  }
  const layers = new Map<string, string[]>()
  for (const { first, svg } of runs) {
    const inner = `<g${moveOf(first.space, shift)}>${svg}</g>`
    const held = first.clip === 'belowBand' && picture.scrollClipId !== null ? `<g clip-path="url(#${picture.scrollClipId})">${inner}</g>` : inner
    layers.set(first.layer, [...(layers.get(first.layer) ?? []), held])
  }
  const body = [...layers.entries()].map(([layer, held]) => (layer.startsWith('ZO-')
    ? `<g clip-path="url(#${picture.groundClipId})"><g data-zo="${layer}">${held.join('')}</g></g>`
    : `<g data-picture="${layer}">${held.join('')}</g>`))
  return `${picture.head}${body.join('')}</svg>`
}

// Why: a bench that reads the drawn picture as text keeps its reading; the pieces and their move are joined as shown.
export function shownAsSvg<T>(show: (svg: string) => T): (picture: BeneathPicture, shift: PictureShift) => T {
  return (picture, shift) => show(shownSvgOf(picture, shift))
}
