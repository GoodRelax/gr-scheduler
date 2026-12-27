// File: ix-18-the-exported-picture-names-the-build.test: IX-18 spec-only tests: the exported PNG (tEXt) and SVG (<metadata>) carry the page's build time as grs-built-at.

import { crc32, deflateSync, inflateSync } from 'node:zlib'

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { exportPng, exportSvg, type ExportScene, type Rastering, type Rasterizer } from '../../src/adapter/image-exporter/image-exporter'
import { formatFromFile } from '../../src/adapter/document-codec/document-codec'
import type { ScreenSurface, ScreenView } from '../../src/adapter/screen-renderer/screen-renderer'
import type { FrameEnvironment } from '../../src/framework/single-html-shell/frame-loop'
import { day, documentOf } from './t-394-stage'
import { restoreAnimationFrame, watermarkUnlockAnswer } from '../contract/cr-740-stage'
import { shownAsSvg } from '../beneath-picture-svg'

// Spec: IX-18, AT-171
const BUILT_AT = '2026-12-20T19:06:32Z'
const FIELD = 'grs-built-at'
const META_SELECTOR = `meta[name="${FIELD}"]`


interface Chunk {
  readonly type: string
  readonly data: Uint8Array
  readonly bytes: Uint8Array
  readonly crcHolds: boolean
}

const PNG_SIGNATURE = Uint8Array.of(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)

const word = (value: number): Uint8Array => {
  const bytes = new Uint8Array(4)
  new DataView(bytes.buffer).setUint32(0, value >>> 0)
  return bytes
}

const joined = (parts: readonly Uint8Array[]): Uint8Array => {
  const whole = new Uint8Array(parts.reduce((sum, part) => sum + part.length, 0))
  let at = 0
  for (const part of parts) {
    whole.set(part, at)
    at += part.length
  }
  return whole
}

const chunkBytes = (type: string, data: Uint8Array): Uint8Array => {
  const typed = joined([new TextEncoder().encode(type), data])
  return joined([word(data.length), typed, word(crc32(typed))])
}

// Why: 3 x 2 RGBA pixels, filter 0 on each row, so the decoded pixels can be compared byte for byte.
const PIXELS = Uint8Array.from([
  0, 255, 0, 0, 255, 0, 255, 0, 255, 255, 0, 0, 255, 255, 255, 255, 0, 255,
  0, 0, 0, 255, 128, 128, 128, 255, 255, 255, 255, 255, 10, 20, 30, 255, 40, 50,
])
const WIDTH = 3
const HEIGHT = 2

const realPng = (): Uint8Array => {
  const header = joined([word(WIDTH), word(HEIGHT), Uint8Array.of(8, 6, 0, 0, 0)])
  return joined([
    PNG_SIGNATURE,
    chunkBytes('IHDR', header),
    chunkBytes('IDAT', new Uint8Array(deflateSync(PIXELS))),
    chunkBytes('IEND', new Uint8Array(0)),
  ])
}

const chunksOf = (png: Uint8Array): Chunk[] => {
  expect([...png.subarray(0, 8)], 'the bytes do not open with the PNG signature').toEqual([...PNG_SIGNATURE])
  const view = new DataView(png.buffer, png.byteOffset, png.byteLength)
  const chunks: Chunk[] = []
  let at = 8
  while (at < png.length) {
    const length = view.getUint32(at)
    const typed = png.subarray(at + 4, at + 8 + length)
    const type = String.fromCharCode(...typed.subarray(0, 4))
    const storedCrc = view.getUint32(at + 8 + length)
    chunks.push({ type, data: typed.subarray(4), bytes: png.subarray(at, at + 12 + length), crcHolds: crc32(typed) === storedCrc })
    at += 12 + length
  }
  expect(at, 'the last chunk runs past the end of the bytes').toBe(png.length)
  return chunks
}

// Spec: IX-18
// Why: a tEXt reader splits the data at its first NUL: the keyword before, the Latin-1 text after.
const textFieldsOf = (png: Uint8Array): { key: string; value: string }[] =>
  chunksOf(png)
    .filter((chunk) => chunk.type === 'tEXt')
    .map((chunk) => {
      const nul = chunk.data.indexOf(0)
      const latin1 = (bytes: Uint8Array): string => String.fromCharCode(...bytes)
      return { key: latin1(chunk.data.subarray(0, nul)), value: latin1(chunk.data.subarray(nul + 1)) }
    })

const pixelsOf = (png: Uint8Array): Uint8Array =>
  new Uint8Array(inflateSync(joined(chunksOf(png).filter((chunk) => chunk.type === 'IDAT').map((chunk) => chunk.data))))

const answering = (rastering: Rastering): Rasterizer => ({ rasterizePng: () => Promise.resolve(rastering) })

const paintedOf = async (scene: ExportScene, rastering: Rastering = { ok: true, pngBytes: realPng() }): Promise<Rastering> => {
  const painted = await exportPng(answering(rastering), scene)
  if (!painted.ok) throw new Error('premise: the scene fits under the height cap')
  return painted.png
}

const pngBytesOf = async (scene: ExportScene): Promise<Uint8Array> => {
  const png = await paintedOf(scene)
  if (!png.ok) throw new Error('premise: the rasterizer answered with bytes')
  return png.pngBytes
}

const svgOf = (scene: ExportScene): string => {
  const picture = exportSvg(scene)
  if (!picture.ok) throw new Error('premise: the scene fits under the height cap')
  return picture.svg
}


const SCREEN: FrameEnvironment = { width: 1200, height: 700, appHeaderHeight: 0, scrollbarThickness: 0 }

const holder = globalThis as { document?: unknown }
let savedDocument: unknown
let hadDocument = false

// Why: the page head is stubbed with the one meta the build writes (vite.config.ts); any other selector finds nothing.
const pageHeadWith = (content: string | null): void => {
  holder.document = {
    querySelector: (selector: string) =>
      selector === META_SELECTOR && content !== null ? { getAttribute: (name: string) => (name === 'content' ? content : null) } : null,
  }
}

beforeEach(() => {
  hadDocument = 'document' in holder
  savedDocument = holder.document
})

afterEach(() => {
  if (hadDocument) holder.document = savedDocument
  else delete holder.document
  restoreAnimationFrame()
  vi.resetModules()
})

// Trap: the page reads its head once, when document-file-flow.ts loads; the modules are loaded afresh after the head is set.
const sceneFromPageWith = async (head: string | null): Promise<ExportScene> => {
  pageHeadWith(head)
  vi.resetModules()
  const { frameLoop } = await import('../../src/framework/single-html-shell/frame-loop')
  const waiting: ((time: number) => void)[] = []
  ;(globalThis as Record<string, unknown>)['requestAnimationFrame'] = (callback: (time: number) => void): number => waiting.push(callback)
  const surface: ScreenSurface = {
    showScreenView: (_view: ScreenView) => undefined,
    readFieldCommit: () => null,
    readScreenPartAt: () => null,
  }
  const document = documentOf([{ uid: 1, part: { name: 'Basic design', start: day(6), finish: day(10) } }])
  const loop = frameLoop(
    { showBeneathPicture: shownAsSvg(() => undefined), showMarqueeOverlaySvg: () => undefined } as never,
    document,
    SCREEN,
    { surface, language: 'en', readWatermarkUnlockAnswer: watermarkUnlockAnswer },
  )
  for (let turn = 0; turn < 8 && waiting.length > 0; turn += 1) for (const callback of waiting.splice(0, waiting.length)) callback(turn)
  const scene = loop.exportScene()
  if (scene === null) throw new Error('premise: the loop gives an export scene once it has drawn')
  return scene
}

const sceneWithout = (scene: ExportScene): ExportScene => {
  const { builtAt: _builtAt, ...rest } = scene
  return rest
}


// Spec: IX-18, AT-171, DR-4
describe('IX-18 the picture road carries the build time of the page it was drawn on', () => {
  it('IX-18: a built page (head meta grs-built-at) gives its export scene that build time', async () => {
    expect((await sceneFromPageWith(BUILT_AT)).builtAt).toBe(BUILT_AT)
  })

  it('IX-18: a page without the meta (not built) gives its export scene no build time', async () => {
    expect((await sceneFromPageWith(null)).builtAt ?? null).toBeNull()
  })
})

// Spec: IX-18, IO-3
// Why: a <meta> inside the svg closes the svg when the SVG text is pasted into HTML (BGQA114 question 4), so the field is an attribute.
const STAMP = /<metadata data-grs-built-at="[^"]*"\/>/

describe('IX-18 the SVG holds one <metadata data-grs-built-at="..."/>', () => {
  it('IX-18: the written SVG, read back, names the build time once, as the data-grs-built-at of one empty <metadata>', async () => {
    const svg = svgOf(await sceneFromPageWith(BUILT_AT))
    const metadata = [...svg.matchAll(/<metadata\b([^>]*?)(\/?)>/g)]
    expect(metadata, 'the SVG holds not exactly one <metadata>').toHaveLength(1)
    expect(metadata[0]?.[2], 'the <metadata> is not self-closing').toBe('/')
    const attributes = [...(metadata[0]?.[1] ?? '').matchAll(/\s([\w-]+)="([^"]*)"/g)]
    expect(attributes.map((one) => [one[1], one[2]])).toEqual([[`data-${FIELD}`, BUILT_AT]])
    expect(svg, 'the SVG holds a <meta> element').not.toMatch(/<meta[\s/>]/)
    expect(svg.match(/grs-built-at/g), 'the key is written somewhere besides the one <metadata>').toHaveLength(1)
  })

  it('IX-18: the <metadata> sits directly inside the root <svg>, before anything drawn', async () => {
    const svg = svgOf(await sceneFromPageWith(BUILT_AT))
    expect(svg).toMatch(/^<svg [^>]*><metadata data-grs-built-at="2026-12-20T19:06:32Z"\/><defs>/)
  })

  it('IX-18: a page without a build time writes no <metadata> and the same SVG as a scene without the field', async () => {
    const scene = await sceneFromPageWith(null)
    const svg = svgOf(scene)
    expect(svg).not.toContain('<metadata')
    expect(svg).not.toContain(FIELD)
    expect(svg).toBe(svgOf(sceneWithout(scene)))
  })

  it('IX-18: taking the <metadata> out leaves the SVG of the same scene without a build time, byte for byte (the picture is unchanged)', async () => {
    const scene = await sceneFromPageWith(BUILT_AT)
    const stamped = svgOf(scene)
    expect(stamped.replace(STAMP, '')).toBe(svgOf(sceneWithout(scene)))
    expect(stamped.replace(STAMP, '')).toBe(svgOf({ ...scene, builtAt: null }))
  })
})

// Spec: IX-18, IO-4, IO-6
describe('IX-18 the PNG holds one tEXt chunk keyed grs-built-at, before IEND', () => {
  it('IX-18: the written PNG, read back chunk by chunk, holds one tEXt grs-built-at with the build time', async () => {
    const png = await pngBytesOf(await sceneFromPageWith(BUILT_AT))
    expect(textFieldsOf(png)).toEqual([{ key: FIELD, value: BUILT_AT }])
  })

  it('IX-18: every chunk CRC holds, the tEXt is the last chunk before IEND, and IEND closes the file', async () => {
    const chunks = chunksOf(await pngBytesOf(await sceneFromPageWith(BUILT_AT)))
    expect(chunks.every((chunk) => chunk.crcHolds), 'a chunk CRC does not match its bytes').toBe(true)
    expect(chunks.map((chunk) => chunk.type)).toEqual(['IHDR', 'IDAT', 'tEXt', 'IEND'])
  })

  it('IX-18: the chunks the rasterizer wrote keep their bytes and order, so the decoded pixels are the same', async () => {
    const original = realPng()
    const stamped = await pngBytesOf(await sceneFromPageWith(BUILT_AT))
    const kept = chunksOf(stamped).filter((chunk) => chunk.type !== 'tEXt').map((chunk) => [...chunk.bytes])
    expect(kept).toEqual(chunksOf(original).map((chunk) => [...chunk.bytes]))
    expect([...pixelsOf(stamped)]).toEqual([...PIXELS])
  })

  it('IX-18: a page without a build time writes the rasterizer\'s bytes unchanged (no tEXt)', async () => {
    const original = realPng()
    const png = await paintedOf(await sceneFromPageWith(null), { ok: true, pngBytes: original })
    expect(png.ok && [...png.pngBytes]).toEqual([...original])
    expect(png.ok && textFieldsOf(png.pngBytes)).toEqual([])
  })

  it('IX-18: bytes that do not end in an IEND chunk come back as the rasterizer gave them', async () => {
    const truncated = realPng().subarray(0, realPng().length - 12)
    const png = await paintedOf(await sceneFromPageWith(BUILT_AT), { ok: true, pngBytes: truncated })
    expect(png.ok && [...png.pngBytes]).toEqual([...truncated])
  })

  it('IX-18 / FR-028: a raster fault is handed on as it came, with no field added', async () => {
    const fault: Rastering = { ok: false, fault: { reason: 'rasterFailed', what: 'test' } }
    expect(await paintedOf(await sceneFromPageWith(BUILT_AT), fault)).toEqual(fault)
  })
})

// Spec: IX-18, OP-12, T-024
// Why: table T-024 lists IO-3 and IO-4 as export only, so the open road refuses both pictures; the field must not change that answer.
describe('IX-18 the open road answers the stamped pictures as it answers the unstamped ones', () => {
  it('OP-12: a stamped SVG is refused as an unstamped one is', async () => {
    const scene = await sceneFromPageWith(BUILT_AT)
    const stamped = formatFromFile('schedule.svg', svgOf(scene))
    expect(stamped.ok).toBe(false)
    expect(stamped).toEqual(formatFromFile('schedule.svg', svgOf(sceneWithout(scene))))
  })

  it('OP-12: a stamped PNG is refused as an unstamped one is', async () => {
    const latin1 = (bytes: Uint8Array): string => String.fromCharCode(...bytes)
    const stamped = formatFromFile('schedule.png', latin1(await pngBytesOf(await sceneFromPageWith(BUILT_AT))))
    expect(stamped.ok).toBe(false)
    expect(stamped).toEqual(formatFromFile('schedule.png', latin1(realPng())))
  })
})
