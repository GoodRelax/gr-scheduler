// File: ix-18-the-saved-picture-names-the-build.test: IX-18 spec-only system tests on the built dist/index.html: the saved PNG and SVG, read back, name the page's build time.
import { expect, test, type Page } from '@playwright/test'
import { crc32 } from 'node:zlib'
import { resolve } from 'node:path'
import { readRepoFile } from '../spec-files'
import { APP_URL, HOST_STUB, VIEWPORT, enableAgentApi, launch, press, settle } from '../use-case/uc-harness'

test.use({ viewport: VIEWPORT, locale: 'en-US' })

const DIST = readRepoFile(resolve('dist/index.html'), 'utf8')
const PAGE_BUILT_AT = /<meta name="grs-built-at" content="([^"]+)">/.exec(DIST)?.[1] ?? null

// Why: the shared host stub reads every write back as text, which breaks PNG bytes; this one keeps the bytes.
const BYTE_KEEPING_SAVE = `(() => {
  window.__ix18Saved = []
  window.showSaveFilePicker = async (options) => {
    const name = (options && options.suggestedName) || 'saved'
    // Why: the handle reads back what was last written through it, as a real file does; GRS compares that content before writing the opened file again (IMPS-2140).
    let content = new Uint8Array(0)
    return {
      kind: 'file', name,
      queryPermission: async () => 'granted', requestPermission: async () => 'granted',
      isSameEntry: async (other) => Boolean(other) && other.name === name,
      getFile: async () => new File([content], name),
      createWritable: async () => {
        const parts = []
        return {
          write: async (chunk) => { parts.push(chunk && chunk.type === 'write' ? chunk.data : chunk) },
          close: async () => {
            const bytes = new Uint8Array(await new Blob(parts).arrayBuffer())
            content = bytes
            let latin1 = ''
            for (const byte of bytes) latin1 += String.fromCharCode(byte)
            window.__ix18Saved.push({ name, base64: btoa(latin1) })
          },
          abort: async () => {},
        }
      },
    }
  }
})()`

// Trap: after the shared stub and before the page loads; the page takes its save picker when it starts.
const launchKeepingBytes = async (page: Page): Promise<void> => {
  await page.addInitScript(HOST_STUB)
  await page.addInitScript(BYTE_KEEPING_SAVE)
  await page.goto(APP_URL)
  await page.waitForSelector('[data-role="Schedule Canvas"]')
  await settle(page)
}

// Spec: IC-2, T-024
const saveAs = async (page: Page, format: 'IO-3' | 'IO-4'): Promise<Uint8Array> => {
  const count = (): Promise<number> => page.evaluate(() => (window as any).__ix18Saved.length as number)
  const before = await count()
  await press(page, 'IC-2')
  await page.click('[data-role="Save As Dialog"] [data-format="' + format + '"]')
  await expect.poll(count).toBe(before + 1)
  await settle(page)
  const base64 = await page.evaluate((at) => (window as any).__ix18Saved[at].base64 as string, before)
  return new Uint8Array(Buffer.from(base64, 'base64'))
}

interface Chunk {
  readonly type: string
  readonly data: Uint8Array
  readonly bytes: Uint8Array
  readonly crcHolds: boolean
}

const chunksOf = (png: Uint8Array): Chunk[] => {
  const view = new DataView(png.buffer, png.byteOffset, png.byteLength)
  const chunks: Chunk[] = []
  for (let at = 8; at < png.length; ) {
    const length = view.getUint32(at)
    const typed = png.subarray(at + 4, at + 8 + length)
    chunks.push({
      type: String.fromCharCode(...typed.subarray(0, 4)),
      data: typed.subarray(4),
      bytes: png.subarray(at, at + 12 + length),
      crcHolds: crc32(typed) === view.getUint32(at + 8 + length),
    })
    at += 12 + length
  }
  return chunks
}

const textFieldsOf = (png: Uint8Array): [string, string][] =>
  chunksOf(png)
    .filter((chunk) => chunk.type === 'tEXt')
    .map((chunk) => {
      const nul = chunk.data.indexOf(0)
      return [String.fromCharCode(...chunk.data.subarray(0, nul)), String.fromCharCode(...chunk.data.subarray(nul + 1))]
    })

const withoutTextChunks = (png: Uint8Array): Uint8Array =>
  new Uint8Array(Buffer.concat([png.subarray(0, 8), ...chunksOf(png).filter((chunk) => chunk.type !== 'tEXt').map((chunk) => chunk.bytes)]))

// Spec: IX-18
// Why: the browser decodes both images and the RGBA bytes are compared, so a field that moved a pixel shows.
// Trap: on a blank page; the built page's content security policy refuses blob: images.
const samePixels = async (page: Page, first: { bytes: Uint8Array; type: string }, second: { bytes: Uint8Array; type: string }): Promise<boolean> =>
  (await page.context().newPage()).evaluate(
    async ({ a, b }) => {
      const pixelsOf = async (base64: string, type: string): Promise<Uint8ClampedArray> => {
        const raw = Uint8Array.from(atob(base64), (character) => character.charCodeAt(0))
        const image = new Image()
        image.src = URL.createObjectURL(new Blob([raw], { type }))
        await image.decode()
        const canvas = document.createElement('canvas')
        canvas.width = image.naturalWidth
        canvas.height = image.naturalHeight
        const context = canvas.getContext('2d') as CanvasRenderingContext2D
        context.drawImage(image, 0, 0)
        return context.getImageData(0, 0, canvas.width, canvas.height).data
      }
      const one = await pixelsOf(a.base64, a.type)
      const two = await pixelsOf(b.base64, b.type)
      return one.length > 0 && one.length === two.length && one.every((value, index) => value === two[index])
    },
    { a: { base64: Buffer.from(first.bytes).toString('base64'), type: first.type }, b: { base64: Buffer.from(second.bytes).toString('base64'), type: second.type } },
  )

const metaContentsOf = (page: Page, svg: string): Promise<string[]> =>
  page.evaluate((text) => {
    const read = new DOMParser().parseFromString(text, 'image/svg+xml')
    if (read.querySelector('parsererror') !== null) return ['the SVG does not parse']
    return [...read.documentElement.querySelectorAll(':scope > metadata[data-grs-built-at]')].map((one) => one.getAttribute('data-grs-built-at') ?? '')
  }, svg)

const STAMP = /<metadata data-grs-built-at="[^"]*"\/>/

// Why: the HTML parser reads the SVG text as a person who pastes it into a web page would; an element it puts outside the svg is cut from the picture.
const pastedIntoHtml = (page: Page, svg: string): Promise<{ topLevel: string[]; drawn: number; drawnInsideSvg: number }> =>
  page.evaluate((text) => {
    const host = document.createElement('div')
    host.innerHTML = text
    const drawn = (root: ParentNode | null): number =>
      root === null ? 0 : root.querySelectorAll('rect, path, line, polyline, polygon, circle, ellipse, text, image').length
    return { topLevel: [...host.children].map((one) => one.localName), drawn: drawn(host), drawnInsideSvg: drawn(host.querySelector(':scope > svg')) }
  }, svg)

test('premise: the built page carries a build time in its head', () => {
  expect(PAGE_BUILT_AT).toMatch(/^\d{4}-\d\d-\d\dT(\d\d[:]){2}\d\dZ$/)
})

// Spec: IX-18, IO-4
test('IX-18: the PNG saved through IC-2, read back, holds one tEXt grs-built-at with the page build time, and its pixels are those without it', async ({ page }) => {
  await launchKeepingBytes(page)
  const png = await saveAs(page, 'IO-4')
  const chunks = chunksOf(png)
  expect(chunks.every((chunk) => chunk.crcHolds), 'a chunk CRC does not match its bytes').toBe(true)
  expect(chunks.map((chunk) => chunk.type).slice(-2)).toEqual(['tEXt', 'IEND'])
  expect(textFieldsOf(png)).toEqual([['grs-built-at', PAGE_BUILT_AT]])
  expect(await samePixels(page, { bytes: png, type: 'image/png' }, { bytes: withoutTextChunks(png), type: 'image/png' })).toBe(true)
})

// Spec: IX-18, IO-3
test('IX-18: the SVG saved through IC-2, read back as XML, holds one <metadata data-grs-built-at="..."/>, and it draws as the SVG without it', async ({ page }) => {
  await launchKeepingBytes(page)
  const svg = new TextDecoder().decode(await saveAs(page, 'IO-3'))
  expect(await metaContentsOf(page, svg)).toEqual([PAGE_BUILT_AT])
  const bare = svg.replace(STAMP, '')
  expect(bare).not.toContain('grs-built-at')
  const encode = (text: string): Uint8Array => new TextEncoder().encode(text)
  expect(await samePixels(page, { bytes: encode(svg), type: 'image/svg+xml' }, { bytes: encode(bare), type: 'image/svg+xml' })).toBe(true)
})

// Spec: IX-18, IO-3, FR-025
test('IX-18: the SVG saved through IC-2, put into a div by innerHTML, keeps every drawn element inside the svg', async ({ page }) => {
  await launchKeepingBytes(page)
  const svg = new TextDecoder().decode(await saveAs(page, 'IO-3'))
  expect(svg, 'premise: the saved SVG carries the build time').toContain('grs-built-at')
  const pasted = await pastedIntoHtml(page, svg)
  expect(pasted.topLevel, 'the pasted text does not stand as one svg').toEqual(['svg'])
  expect(pasted.drawn, 'premise: the SVG draws something').toBeGreaterThan(0)
  expect(pasted.drawnInsideSvg, 'a drawn element landed outside the svg').toBe(pasted.drawn)
})

// Spec: IX-18, IO-3, IO-4
test('IX-18: the Agent API pictures (exportSvg, exportPng) carry the same field', async ({ page }) => {
  await launch(page)
  await enableAgentApi(page)
  const made = await page.evaluate(async () => {
    const api = (window as any).grSchedulerAgentApi
    const valueOf = (answer: Record<string, unknown>): unknown => answer['exportedContent']
    const svg = valueOf(await api.exportSvg()) as string
    const png = valueOf(await api.exportPng()) as Uint8Array
    let latin1 = ''
    for (const byte of png) latin1 += String.fromCharCode(byte)
    return { svg, png: btoa(latin1) }
  })
  expect(await metaContentsOf(page, made.svg)).toEqual([PAGE_BUILT_AT])
  expect(textFieldsOf(new Uint8Array(Buffer.from(made.png, 'base64')))).toEqual([['grs-built-at', PAGE_BUILT_AT]])
})
