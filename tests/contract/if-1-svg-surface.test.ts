// File: if-1-svg-surface.test: Contract tests: the IF-1 SvgSurface seam puts the picture beneath, as keyed pieces and a shift, on the screen.

import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import type { BeneathPicture, PicturePiece, PictureShift } from '../../src/adapter/svg-renderer/svg-renderer'
import { domSvgSurface } from '../../src/framework/dom-svg-surface/dom-svg-surface'
import { FakeElement } from './fake-element'
import { specTable, unbroken } from './spec-table'

// Why: IF-1 is transcribed, not parsed: seams.contract.test.ts already walks
// every row, so a failure here names IF-1 alone.
const IF_1 = {
  id: 'IF-1',
  seam: 'SvgSurface',
  declaredBy: 'SvgRenderer',
  declaredIn: join('src', 'adapter', 'svg-renderer'),
  implementedBy: 'DomSvgSurface',
  implementedIn: join('src', 'framework', 'dom-svg-surface'),
  supplies: '作った SVG を画面に載せる',
} as const

const DECLARATION = join(IF_1.declaredIn, 'svg-surface.ts')
const DECLARING_ENTRY = join(IF_1.declaredIn, 'svg-renderer.ts')
const IMPLEMENTING_ENTRY = join(IF_1.implementedIn, 'dom-svg-surface.ts')

const read = (path: string): string => {
  expect(existsSync(path), `${IF_1.id}: ${path} does not exist`).toBe(true)
  return readFileSync(path, 'utf8')
}

// Summary: `code()` shall blank the comments of a source, so a scan reads only what the source declares.
const code = (source: string): string =>
  source.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/(^|[^:])\/\/.*$/gm, '$1')

const importsOf = (source: string): string[] =>
  [...code(source).matchAll(/from\s+'([^']+)'/g)].map((m) => m[1] as string)

const IF_1_TEXT = unbroken(specTable('T-065').rows.find((row) => row.id === 'IF-1')?.cells.join(' ') ?? '').replace(/`/g, '')

const NO_SHIFT: PictureShift = { x: 0, y: 0 }
const HEAD = '<svg xmlns="http://www.w3.org/2000/svg" width="100" height="50" viewBox="0 0 100 50">'

const piece = (key: string, space: PicturePiece['space'], svg: string, layer = 'ZO-1', clip: PicturePiece['clip'] = 'lanes'): PicturePiece =>
  ({ key, layer, space, clip, svg })

const PIECES: readonly PicturePiece[] = [
  piece('defs|ground', 'screen', '<clipPath id="ground"><rect x="0" y="0" width="100" height="50"/></clipPath>', 'defs', 'none'),
  piece('ZO-7|watermark', 'screen', '<rect id="still-ground"/>', 'ZO-7'),
  piece('ZO-1|pinned', 'band', '<rect id="pinned-bar"/>'),
  piece('ZO-1|scrolling', 'document', '<rect id="scrolling-bar"/>', 'ZO-1', 'belowBand'),
  piece('ruler|tick', 'band', '<line id="tick"/>', 'ruler', 'none'),
]

// Summary: `pictureOf()` shall make the picture a renderer would hand IF-1, from pieces only.
const pictureOf = (pieces: readonly PicturePiece[], head = HEAD): BeneathPicture =>
  ({ head, groundClipId: 'ground', scrollClipId: 'below-band', pieces } as unknown as BeneathPicture)

// Summary: `mounted()` shall give a host with no browser that counts how often the host's whole content is written.
const mounted = (): { readonly host: FakeElement; readonly writes: () => number } => {
  let writes = 0
  const host = new FakeElement('div')
  const setter = Object.getOwnPropertyDescriptor(FakeElement.prototype, 'innerHTML')
  Object.defineProperty(host, 'innerHTML', {
    get: () => setter?.get?.call(host) as string,
    set: (html: string) => {
      writes += 1
      setter?.set?.call(host, html)
    },
  })
  return { host, writes: () => writes }
}

const surfaceOn = (host: FakeElement): ReturnType<typeof domSvgSurface> => domSvgSurface(host as unknown as Element)

const all = (node: FakeElement): FakeElement[] => [node, ...node.children.flatMap(all)]
const byId = (host: FakeElement, id: string): FakeElement => {
  const found = all(host).find((one) => one.getAttribute('id') === id)
  if (found === undefined) throw new Error(`nothing shown has the id ${id}`)
  return found
}
const holderOf = (host: FakeElement, id: string): FakeElement => byId(host, id).parent as FakeElement
const shownIds = (host: FakeElement): string[] => all(host).flatMap((one) => one.getAttribute('id') ?? [])

// Spec: IF-1, T-065
describe(`${IF_1.id} ${IF_1.seam} -- the seam reaches across the layer boundary`, () => {
  it(`is declared in a file of its own inside ${IF_1.declaredBy}`, () => {
    expect(code(read(DECLARATION))).toMatch(/export interface SvgSurface\b/)
  })

  it(`leaves through the public entry of ${IF_1.declaredBy} (Chapter 5.3, MUST)`, () => {
    expect(code(read(DECLARING_ENTRY))).toMatch(
      /export type \{[^}]*\bSvgSurface\b[^}]*\} from '\.\/svg-surface'/,
    )
  })

  it(`${IF_1.implementedBy} takes it from that entry and reads no other file of the folder`, () => {
    const reaching = importsOf(read(IMPLEMENTING_ENTRY)).filter((p) =>
      p.includes('adapter/svg-renderer'),
    )
    expect(reaching.length, `${IF_1.id}: nothing imports the seam`).toBeGreaterThan(0)
    for (const path of reaching) {
      expect(path, `${IF_1.id}: reaches past the public entry of ${IF_1.declaredBy}`).toMatch(
        /adapter\/svg-renderer\/svg-renderer$/,
      )
    }
  })
})

// Spec: IF-1, CP-19, CP-26, IMPS-2053, IMPS-2054
describe(`${IF_1.id} ${IF_1.seam} -- ${IF_1.supplies}`, () => {
  it.each([
    '下の絵は、鍵を持つ断片の並び',
    '実装は、帯の座標の断片に横の数だけを当て、画面の座標の断片に当てないこと（MUST）',
    '実装は、平行移動を切り抜きの内側に当てること（MUST）',
    '実装は、並びから消えた断片を画面から外し、並びに加わった断片を、この順を保つ位置に置くこと（MUST）',
    '実装は、渡された断片の文字列が前に載せたものと同じなら、その断片を書き換えないこと（MUST）',
    '前に載せた断片があるとき、実装は、宿主の中身を下の絵の全体で入れ直してはならない（MUST NOT）',
    '平行移動の量だけが変わったとき、実装は、断片に触れず、平行移動だけを当てること（MUST）',
  ])('T-065 IF-1 holds %s', (clause) => {
    expect(IF_1_TEXT).toContain(clause)
  })

  it('puts every piece on the host, in the order it is given, under one picture', () => {
    const { host } = mounted()
    surfaceOn(host).showBeneathPicture(pictureOf(PIECES), NO_SHIFT)
    expect(host.childElementCount).toBe(1)
    expect(host.firstElementChild?.tagName).toBe('svg')
    expect(shownIds(host)).toEqual(['ground', 'still-ground', 'pinned-bar', 'scrolling-bar', 'tick'])
  })

  it('moves a document piece by the whole shift, a band piece across only, and a screen piece not at all', () => {
    const { host } = mounted()
    surfaceOn(host).showBeneathPicture(pictureOf(PIECES), { x: -12.346, y: 30 })
    expect(holderOf(host, 'scrolling-bar').getAttribute('transform')).toBe('translate(-12.35 30)')
    expect(holderOf(host, 'pinned-bar').getAttribute('transform')).toBe('translate(-12.35 0)')
    expect(holderOf(host, 'tick').getAttribute('transform')).toBe('translate(-12.35 0)')
    expect(holderOf(host, 'still-ground').getAttribute('transform')).toBeNull()
  })

  it('cuts in screen space and moves inside the cut: the cut holds no transform', () => {
    const { host } = mounted()
    surfaceOn(host).showBeneathPicture(pictureOf(PIECES), { x: 5, y: 5 })
    const moved = holderOf(host, 'scrolling-bar')
    const belowBand = moved.parent as FakeElement
    expect(belowBand.getAttribute('clip-path')).toBe('url(#below-band)')
    expect(belowBand.getAttribute('transform')).toBeNull()
    const lanes = (belowBand.parent as FakeElement).parent as FakeElement
    expect(lanes.getAttribute('clip-path')).toBe('url(#ground)')
    expect(lanes.getAttribute('transform')).toBeNull()
  })

  it('a shift alone touches no piece and writes the host no more', () => {
    const { host, writes } = mounted()
    const surface = surfaceOn(host)
    surface.showBeneathPicture(pictureOf(PIECES), NO_SHIFT)
    const before = all(host).filter((one) => one.getAttribute('id') !== null)
    surface.showBeneathPicture(pictureOf(PIECES), { x: 40, y: -20 })
    expect(all(host).filter((one) => one.getAttribute('id') !== null)).toEqual(before)
    for (const [at, node] of all(host).filter((one) => one.getAttribute('id') !== null).entries()) expect(node).toBe(before[at])
    expect(writes()).toBe(1)
  })

  it('keeps a piece whose string is unchanged, drops a piece that left and puts a new one in its place in the order', () => {
    const { host, writes } = mounted()
    const surface = surfaceOn(host)
    surface.showBeneathPicture(pictureOf(PIECES), NO_SHIFT)
    const kept = byId(host, 'pinned-bar')
    const next = [...PIECES.filter((one) => one.key !== 'ZO-1|scrolling'), piece('ZO-1|later', 'band', '<rect id="later-bar"/>')]
    next.splice(3, 0, next.pop() as PicturePiece)
    surface.showBeneathPicture(pictureOf(next), NO_SHIFT)
    expect(shownIds(host)).toEqual(['ground', 'still-ground', 'pinned-bar', 'later-bar', 'tick'])
    expect(byId(host, 'pinned-bar')).toBe(kept)
    expect(writes()).toBe(1)
  })

  it('a piece whose string changed under the same key is put anew', () => {
    const { host } = mounted()
    const surface = surfaceOn(host)
    surface.showBeneathPicture(pictureOf(PIECES), NO_SHIFT)
    const changed = PIECES.map((one) => (one.key === 'ZO-1|pinned' ? { ...one, svg: '<rect id="pinned-bar" fill="red"/>' } : one))
    surface.showBeneathPicture(pictureOf(changed), NO_SHIFT)
    expect(byId(host, 'pinned-bar').getAttribute('fill')).toBe('red')
  })

  it('a new size changes the picture root and keeps the pieces', () => {
    const { host, writes } = mounted()
    const surface = surfaceOn(host)
    surface.showBeneathPicture(pictureOf(PIECES), NO_SHIFT)
    const kept = byId(host, 'scrolling-bar')
    surface.showBeneathPicture(pictureOf(PIECES, HEAD.replace(/100/g, '120')), NO_SHIFT)
    expect(host.firstElementChild?.getAttribute('width')).toBe('120')
    expect(byId(host, 'scrolling-bar')).toBe(kept)
    expect(writes()).toBe(1)
  })

  // Spec: BO-1, BO-5, NFR-011, T-078
  it('touches nothing until it is told to show something', () => {
    const { host, writes } = mounted()
    surfaceOn(host)
    expect(writes()).toBe(0)
    expect(host.childElementCount).toBe(0)
  })

  it('remembers per surface, not across surfaces', () => {
    // Why: a module-level cache would leave a second host blank, which NFR-011 forbids for its first picture.
    const first = mounted()
    const second = mounted()
    surfaceOn(first.host).showBeneathPicture(pictureOf(PIECES), NO_SHIFT)
    surfaceOn(second.host).showBeneathPicture(pictureOf(PIECES), NO_SHIFT)
    expect(shownIds(second.host)).toEqual(shownIds(first.host))
  })
})

// Spec: LR-6
describe(`${IF_1.id} ${IF_1.seam} -- only a value crosses it (LR-6)`, () => {
  it('declares the pieces and the shift as values and no browser type', () => {
    const declaration = code(read(DECLARATION))
    expect(declaration).toMatch(/showBeneathPicture\s*\(\s*picture\s*:\s*BeneathPicture\s*,\s*shift\s*:\s*PictureShift\s*\)\s*:\s*void/)
    expect(importsOf(read(DECLARATION))).toEqual(['./beneath-picture-pieces'])
    // Why: Entity and UseCase see only this declaration through SvgRenderer's entry,
    // so it is the file that must name no browser type.
    const browserTypes =
      /\b(Element|Node|HTMLElement|SVGElement|SVGSVGElement|DocumentFragment|Window|window|document)\b/
    expect(declaration).not.toMatch(browserTypes)
  })

  it('gives back nothing but the members the seam declares', () => {
    const { host } = mounted()
    const surface = surfaceOn(host)
    expect(Object.keys(surface)).toEqual(['showBeneathPicture', 'showMarqueeOverlaySvg'])
    expect(surface.showBeneathPicture(pictureOf(PIECES), NO_SHIFT)).toBeUndefined()
  })
})
