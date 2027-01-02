// File: press-b4-picture-and-file-exports.test: Press batch B4 on the shipped build: PNG / SVG / clipboard pictures, single HTML, fix-log TSV, the chooser and the build version.

// Why: expectations come from docs/spec (T-024, T-076, T-241, T-352, T-341, S-81, S-146, S-225, S-235, S-33, S-36, S-38,
// FR-096, FR-155, IMPS-2011) and the ledger rulings; the pages are dist/index.html and docs/about/index.html.

import { expect, test, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { APP_URL, HOST_STUB, VIEWPORT, answerConfirmation, dayAxis, acceptExportLimitations, enableAgentApi, press, savedFiles, settle, type GrsDocument } from '../../use-case/uc-harness'
import { heldDocumentOf } from '../../fixtures/grs-json-file-document'

const DIST = readFileSync(resolve('dist/index.html'), 'utf8')
const SETTINGS_MD = readFileSync(resolve('docs/spec/_assets/tbl-settings.md'), 'utf8')
const WORDS = JSON.parse(readFileSync(resolve('docs/spec/_source/display-words.json'), 'utf8')) as Record<string, Array<{ part?: string; text: { ja: string; en: string } }>>
const ABOUT = pathToFileURL(resolve('docs/about/index.html')).href

// Spec: T-201, T-204, T-206, T-236
// Why: one cell of a row of the settings tables, read as a number (the value column differs per table).
const settingNumber = (id: string, cell: number): number => {
  const row = SETTINGS_MD.split('\n').find((line) => line.startsWith('| ' + id + ' |'))
  if (row === undefined) throw new Error('tbl-settings.md has no row ' + id)
  return Number.parseFloat((row.split('|')[cell + 1] ?? '').replace(/[^0-9.]/g, ''))
}
const S_81 = { width: 1920, height: 1080 }
const wordOf = (group: string, part: string): { ja: string; en: string } => {
  const found = (WORDS[group] ?? []).find((one) => one.part === part)
  if (found === undefined) throw new Error('display-words.json has no ' + group + '.' + part)
  return found.text
}

// Why: HOST_STUB keeps written text only; a picture needs its bytes, and IC-3 writes to a clipboard a driven browser cannot read.
const PRESS_STUB = `(() => {
  const toB64 = (u8) => { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s) }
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
            const u8 = new Uint8Array(await new Blob(parts).arrayBuffer())
            content = u8
            window.__grsSaved.push({ name, text: new TextDecoder().decode(u8), b64: toB64(u8) })
          },
          abort: async () => {},
        }
      },
    }
  }
  const clip = []
  window.__pressClip = clip
  const board = navigator.clipboard || {}
  try { Object.defineProperty(navigator, 'clipboard', { configurable: true, value: board }) } catch (e) {}
  board.write = async (items) => {
    for (const item of items) for (const type of item.types) {
      const blob = await item.getType(type)
      clip.push({ type, b64: toB64(new Uint8Array(await blob.arrayBuffer())) })
    }
  }
  board.writeText = async (text) => { clip.push({ type: 'text/plain', text }) }
})()`

type Saved = { name: string; text: string; b64: string }
type Raster = { width: number; height: number; transparent: number; hash: number; corners: number[][] }

async function openApp(page: Page): Promise<void> {
  await page.addInitScript(HOST_STUB)
  await page.addInitScript(PRESS_STUB)
  await page.goto(APP_URL)
  await page.waitForSelector('[data-role="Schedule Canvas"]')
  await settle(page)
}

// Spec: T-337, UZ-6, UZ-13, GR-25, S-426
// Why: an open window (UZ-6) lies above the Save As Dialog (UZ-13) and its edge band (GR-25) reaches S-426 outside it,
// so the format button is pressed at a point that is visible and outside that band, not at its centre.
async function pressFormatVisibly(page: Page, format: string, windowSelector: string): Promise<void> {
  const button = '[data-role="Save As Dialog"] [data-format="' + format + '"]'
  await page.locator(button).waitFor({ state: 'visible' })
  const band = settingNumber('S-426', 2)
  expect(band, 'premise: tbl-settings.md gives S-426 as a number').toBeGreaterThan(0)
  const point = await page.evaluate(
    ({ button, windowSelector, band }) => {
      const b = document.querySelector(button)!.getBoundingClientRect()
      const w = document.querySelector(windowSelector)?.getBoundingClientRect()
      if (w === undefined) return { x: b.left + b.width / 2, y: b.top + b.height / 2, found: true }
      const out = { left: w.left - band, right: w.right + band, top: w.top - band, bottom: w.bottom + band }
      let best: { x: number; y: number; score: number } | undefined
      for (let x = Math.ceil(b.left) + 1; x <= Math.floor(b.right) - 1; x += 1) {
        for (let y = Math.ceil(b.top) + 1; y <= Math.floor(b.bottom) - 1; y += 1) {
          const outside = x < out.left || x > out.right || y < out.top || y > out.bottom
          if (!outside) continue
          const fromEdge = Math.min(x - b.left, b.right - x, y - b.top, b.bottom - y)
          const fromBand = Math.max(out.left - x, x - out.right, out.top - y, y - out.bottom)
          const score = Math.min(fromEdge, fromBand)
          if (best === undefined || score > best.score) best = { x, y, score }
        }
      }
      return best === undefined ? { x: 0, y: 0, found: false } : { x: best.x, y: best.y, found: true }
    },
    { button, windowSelector, band },
  )
  expect(point.found, 'T-337: some part of ' + format + ' is visible outside the open window and its GR-25 edge band').toBe(true)
  const hit = await page.evaluate(({ button, x, y }) => {
    const target = document.elementFromPoint(x, y)
    return target !== null && document.querySelector(button)!.contains(target)
  }, { button, x: point.x, y: point.y })
  expect(hit, 'premise: the point (' + point.x + ', ' + point.y + ') shows the ' + format + ' button').toBe(true)
  await page.mouse.click(point.x, point.y)
}

// Spec: IC-2, FR-096, T-024
async function writeOut(page: Page, format: string, besideWindow?: string): Promise<Saved> {
  const before = (await savedFiles(page)).length
  await press(page, 'IC-2')
  if (besideWindow === undefined) await page.click('[data-role="Save As Dialog"] [data-format="' + format + '"]')
  else await pressFormatVisibly(page, format, besideWindow)
  if (format === 'IO-1') await acceptExportLimitations(page)
  await expect.poll(async () => (await savedFiles(page)).length, { message: 'the ' + format + ' file is written', timeout: 30_000 }).toBe(before + 1)
  await settle(page)
  return (await savedFiles(page))[before] as unknown as Saved
}

// Spec: IC-3, IO-6, IMPS-962, IMPS-963
async function copyPicture(page: Page): Promise<Array<{ type: string; b64?: string; text?: string }>> {
  const before = await page.evaluate(() => (window as any).__pressClip.length as number)
  await press(page, 'IC-3')
  await expect.poll(() => page.evaluate(() => (window as any).__pressClip.length as number), { message: 'IC-3 sends the picture', timeout: 30_000 }).toBeGreaterThan(before)
  await settle(page)
  return page.evaluate((from) => (window as any).__pressClip.slice(from), before)
}

// Spec: IMPS-953
// Why: a PNG is judged by its decoded pixels; an SVG is rasterized by the browser the same way.
// Trap: the shipped page's CSP refuses blob: images, so the decoding runs on a blank page of the same context.
const scratchOf = new WeakMap<Page, Page>()
async function rasterOf(page: Page, b64: string, type: 'image/png' | 'image/svg+xml'): Promise<Raster> {
  let scratch = scratchOf.get(page)
  if (scratch === undefined) {
    scratch = await page.context().browser()!.newPage()
    scratchOf.set(page, scratch)
  }
  return scratch.evaluate(
    async ({ b64, type }) => {
      const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))
      const url = URL.createObjectURL(new Blob([bytes], { type }))
      const image = new Image()
      image.src = url
      await image.decode()
      const canvas = document.createElement('canvas')
      canvas.width = image.naturalWidth
      canvas.height = image.naturalHeight
      const g = canvas.getContext('2d')!
      g.drawImage(image, 0, 0)
      const d = g.getImageData(0, 0, canvas.width, canvas.height).data
      let transparent = 0
      let hash = 0
      for (let i = 0; i < d.length; i += 4) {
        if (d[i + 3]! < 255) transparent += 1
        hash = (hash * 31 + d[i]! * 7 + d[i + 1]! * 13 + d[i + 2]! * 17 + d[i + 3]!) % 4294967291
      }
      const px = (x: number, y: number): number[] => {
        const i = (y * canvas.width + x) * 4
        return [d[i]!, d[i + 1]!, d[i + 2]!, d[i + 3]!]
      }
      URL.revokeObjectURL(url)
      const w = canvas.width - 1
      const h = canvas.height - 1
      return { width: canvas.width, height: canvas.height, transparent, hash, corners: [px(0, 0), px(w, 0), px(0, h), px(w, h)] }
    },
    { b64, type },
  )
}

const svgSize = (svg: string): { width: number; height: number } => {
  const head = /<svg\b[^>]*>/.exec(svg)?.[0] ?? ''
  return { width: Number(/\swidth="([\d.]+)"/.exec(head)?.[1]), height: Number(/\sheight="([\d.]+)"/.exec(head)?.[1]) }
}
const tagsWithFigure = (svg: string, figure: RegExp): string[] => [...svg.matchAll(/<[a-z]+\b[^>]*data-figure="([^"]+)"[^>]*>/g)].filter((m) => figure.test(m[1]!)).map((m) => m[0])
const numberAttr = (tag: string, name: string): number => Number.parseFloat(new RegExp('\\s' + name + '="([^"]*)"').exec(tag)?.[1] ?? 'NaN')
// Why: the watermark carries the clock and clip paths carry a fresh id per drawing; neither is the picture.
const sameness = (svg: string): string => svg.replace(/\d{4}-\d\d-\d\dT\d\d[:]\d\d([:]\d\d)?Z?/g, 'T').replace(/(grs-[a-z-]+?)-[0-9a-z]{4,}(?=[")])/g, '$1')

// Spec: T-352, FN-1, FN-2, FN-3, FN-4, FN-5
const suggestedBody = (title: string): string => {
  const replaced = title.replace(/[\s\u3000\\/:*?"<>|\u0000-\u001f\u007f]/g, '_')
  const ascii = replaced.replace(/[^\u0000-\u007f]/g, '')
  const body = ascii.replace(/_+/g, '_').replace(/^[_.\s]+|[_.\s]+$/g, '')
  return body === '' ? 'schedule' : body
}

async function readDoc(page: Page): Promise<GrsDocument> {
  return heldDocumentOf(await page.evaluate(() => (window as any).grSchedulerAgentApi.readDocument() as object))
}

async function apply(page: Page, commands: unknown[]): Promise<{ isAccepted: boolean }> {
  const answer = await page.evaluate((given) => {
    const api = (window as any).grSchedulerAgentApi
    return api.applyCommands({ expectedStamp: api.readStamp(), commands: given })
  }, commands)
  await settle(page)
  return answer
}

async function chooserFormatBoxes(page: Page): Promise<Array<{ left: number; right: number; top: number; bottom: number }>> {
  return page.evaluate(() =>
    [...document.querySelectorAll('[data-role="Save As Dialog"] [data-format]')].map((one) => {
      const r = one.getBoundingClientRect()
      return { left: r.left, right: r.right, top: r.top, bottom: r.bottom }
    }),
  )
}

// Why: default, not serial -- a red row must not skip the rows after it; each row is a separate ledger claim.
test.describe.configure({ mode: 'default' })

test.describe('B4 -- pictures and the chooser on the startup document', () => {
  let page: Page

  test.beforeAll(async ({ browser }) => {
    page = await browser.newPage({ viewport: VIEWPORT, locale: 'en-US', colorScheme: 'light' })
    // Why: the watermark writes the clock into every picture; a fixed clock lets two pictures be compared pixel for pixel.
    await page.clock.setFixedTime(new Date('2026-12-04T01:00:00Z'))
    await openApp(page)
    await enableAgentApi(page)
  })

  test.afterAll(async () => {
    await page.close()
  })

  // Spec: FR-080, IX-1, IX-4, IX-10, S-81
  test('DFC-860: a picture of a document taller than the screen is the screen alone: 1080 px high and no task group added', async () => {
    test.setTimeout(120_000)
    const onScreen = await page.evaluate(() => [...document.querySelectorAll('[data-role="Schedule Canvas"] [data-figure^="task-group-"][data-figure$="-band"]')].length)
    const total = (await readDoc(page)).scheduleData.taskGroups.length
    expect(total, 'premise: more task groups than the screen holds').toBeGreaterThan(onScreen)
    const svg = (await writeOut(page, 'IO-3')).text
    const png = await rasterOf(page, (await writeOut(page, 'IO-4')).b64, 'image/png')
    const want = Math.max(S_81.height, Math.ceil(Math.round(((VIEWPORT.height * S_81.width) / VIEWPORT.width) * 100) / 100))
    expect({ svg: svgSize(svg).height, png: png.height }, 'IX-4: the height is the screen shrunk by S-81 width / screen width').toEqual({ svg: want, png: want })
    expect(tagsWithFigure(svg, /^task-group-.+-band$/).length, 'IX-10 (MUST NOT): no task group off the screen is added').toBe(onScreen)
  })

  // Spec: S-81, IX-1, IO-3, IO-4, IO-6, IMPS-963
  test('DFC-1146: the PNG, the SVG and the clipboard picture are all 1920 x 1080', async () => {
    test.setTimeout(120_000)
    const svg = (await writeOut(page, 'IO-3')).text
    const png = await rasterOf(page, (await writeOut(page, 'IO-4')).b64, 'image/png')
    const clip = await copyPicture(page)
    expect(clip.map((one) => one.type), 'IMPS-963: the clipboard holds one PNG and no SVG text').toEqual(['image/png'])
    const copied = await rasterOf(page, clip[0]!.b64!, 'image/png')
    expect({ svg: svgSize(svg), png: [png.width, png.height], clipboard: [copied.width, copied.height] }).toEqual({
      svg: S_81,
      png: [S_81.width, S_81.height],
      clipboard: [S_81.width, S_81.height],
    })
  })

  // Spec: IX-10, S-146
  test('DFC-1145: the PNG and the SVG have no transparent pixel; the corners are the ground colour S-146', async () => {
    test.setTimeout(120_000)
    const ground = (/`(#[0-9a-f]{6})`/.exec(SETTINGS_MD.split('\n').find((line) => line.startsWith('| S-146 |')) ?? '')?.[1] ?? '').toLowerCase()
    const rgb = [1, 3, 5].map((i) => Number.parseInt(ground.slice(i, i + 2), 16)).concat(255)
    const png = await rasterOf(page, (await writeOut(page, 'IO-4')).b64, 'image/png')
    const svg = await rasterOf(page, (await writeOut(page, 'IO-3')).b64, 'image/svg+xml')
    expect({ png: png.transparent, svg: svg.transparent }, 'IX-10 (MUST): the blank is painted, nothing left transparent').toEqual({ png: 0, svg: 0 })
    // Why: the lower-right corner is the undrawn scrollbar place, a blank IX-10 paints with S-146.
    expect(png.corners[3], 'IX-10: the lower-right corner is the ground colour').toEqual(rgb)
  })

  // Spec: EP-1, S-225, S-235, S-33
  test('DFC-1144: the exported Project Title is not cut at the top and has the screen font size, baseline at band middle + size x S-33', async () => {
    test.setTimeout(120_000)
    const screen = await page.evaluate(() => {
      const title = document.querySelector('[data-role="Project Title"]') as HTMLElement
      const header = (document.querySelector('[data-role="App Header"]') as HTMLElement).getBoundingClientRect()
      return { text: (title.textContent ?? '').trim(), fontSize: Number.parseFloat(getComputedStyle(title).fontSize), middle: header.top + header.height / 2 }
    })
    const size = settingNumber('S-225', 2) * settingNumber('S-235', 2)
    const svg = (await writeOut(page, 'IO-3')).text
    const tag = [...svg.matchAll(/<text\b([^>]*)>([^<]*)<\/text>/g)].find((m) => m[2]!.trim() === screen.text)
    expect(tag, 'the picture draws the Project Title').toBeDefined()
    const y = numberAttr(tag![1]!, 'y')
    const drawn = numberAttr(tag![1]!, 'font-size')
    const ratio = S_81.width / VIEWPORT.width
    expect({ fontSize: Math.round(drawn * 100) / 100, screenFontSize: Math.round(screen.fontSize * ratio * 100) / 100 }, 'EP-1: S-225 x S-235, the same as the screen').toEqual({
      fontSize: Math.round(size * ratio * 100) / 100,
      screenFontSize: Math.round(size * ratio * 100) / 100,
    })
    expect(Math.abs(y - (screen.middle + drawn * settingNumber('S-33', 4)) * ratio), 'EP-1: baseline = band middle + size x S-33').toBeLessThanOrEqual(0.5)
    expect(y - drawn, 'EP-1: the title stands inside the picture (not cut at the top)').toBeGreaterThanOrEqual(0)
    const png = await writeOut(page, 'IO-4')
    expect((await rasterOf(page, png.b64, 'image/png')).width, 'premise: the PNG is the same picture size').toBe(S_81.width)
  })

  // Spec: EP-3, S-36, S-38, FR-085
  test('DFC-1172: each exported task group name sits one font size below the top of its title box, in the screen font size', async () => {
    test.setTimeout(120_000)
    const rows = await page.evaluate(() =>
      [...document.querySelectorAll('[data-role="Task Group Title Tree"] [data-group-id]')]
        .map((row) => {
          const label = row.querySelector(':scope > span') as HTMLElement | null
          const box = row.getBoundingClientRect()
          return label === null ? null : { name: (label.textContent ?? '').trim(), top: box.top, fontSize: Number.parseFloat(getComputedStyle(label).fontSize), textTop: label.getBoundingClientRect().top }
        })
        .filter((one): one is { name: string; top: number; fontSize: number; textTop: number } => one !== null && one.name !== '' && one.top >= 0 && one.top < innerHeight),
    )
    expect(rows.length, 'premise: task group names are on the screen').toBeGreaterThan(2)
    const svg = (await writeOut(page, 'IO-3')).text
    const texts = [...svg.matchAll(/<text\b([^>]*)>([^<]*)<\/text>/g)].map((m) => ({ name: m[2]!.trim(), y: numberAttr(m[1]!, 'y'), size: numberAttr(m[1]!, 'font-size') }))
    const ratio = S_81.width / VIEWPORT.width
    const off: string[] = []
    const measured: string[] = []
    for (const row of rows) {
      const drawn = texts.find((one) => one.name === row.name && Math.abs(one.y - (row.top + one.size) * ratio) < 40)
      if (drawn === undefined) {
        off.push(row.name + ': not drawn')
        continue
      }
      measured.push(row.name + ' baseline-top ' + (drawn.y - row.top * ratio).toFixed(2) + ' size ' + drawn.size + ' screen text top ' + (row.textTop - row.top).toFixed(2))
      if (Math.abs(drawn.y - (row.top + drawn.size) * ratio) > 0.5) off.push(row.name + ': baseline ' + drawn.y + ' box top ' + row.top + ' size ' + drawn.size)
      if (Math.abs(drawn.size - row.fontSize * ratio) > 0.05) off.push(row.name + ': size ' + drawn.size + ' screen ' + row.fontSize)
    }
    test.info().annotations.push({ type: 'measured', description: measured.slice(0, 6).join(' | ') })
    expect(off, 'EP-3: baseline = title box top + name font size').toEqual([])
  })

  // Spec: FR-067, FR-027
  test('DFC-1349: a single .html written through IO-7 holds the embedded document and no template container', async () => {
    const template = /<script type="application\/json" id="([^"]+)"/.exec(DIST.replace(/<script type="module">[\s\S]*?<\/script>/g, ''))?.[1] ?? null
    expect(template, 'FR-027: the shipped page carries the template in its own container').not.toBeNull()
    const written = (await writeOut(page, 'IO-7')).text
    expect(written.split('id="embedded-document"').length - 1, 'FR-067: one embedded document').toBe(1)
    expect(written.includes('id="' + template + '"'), 'FR-067 (MUST NOT): no template container').toBe(false)
  })

  // Spec: FR-096, IMPS-1036, T-352, FN-1, FN-2, FN-3, FN-4, FN-5
  test('DFC-1858: every suggested export name is the T-352 cleaned document name plus the T-024 extension', async () => {
    test.setTimeout(120_000)
    const title = 'New "Plan" v2: \u65b0\u88fd\u54c1\u306e\u65e5\u7a0b / Q1 *draft*'
    expect((await apply(page, [{ type: 'editProject', set: { title } }])).isAccepted, 'premise: the title is set').toBe(true)
    const body = suggestedBody(title)
    expect(body, 'premise: FN-1..FN-4 give this body').toBe('New_Plan_v2_Q1_draft')
    const names: Record<string, string> = {}
    for (const format of ['IO-3', 'IO-4', 'IO-7', 'IO-1', 'IO-2']) names[format] = (await writeOut(page, format)).name
    expect(names).toEqual({ 'IO-3': body + '.svg', 'IO-4': body + '.png', 'IO-7': body + '.html', 'IO-1': body + '.xml', 'IO-2': body + '.json' })
    expect((await apply(page, [{ type: 'editProject', set: { title: '\u65b0\u88fd\u54c1\u306e\u65e5\u7a0b' } }])).isAccepted).toBe(true)
    expect((await writeOut(page, 'IO-2')).name, 'FN-5: an empty body suggests schedule').toBe('schedule.json')
  })

  // Spec: FR-096, IMPS-1045, FX-8, CM-111
  test('DFC-2181: the Save As Dialog shows the fit span line with year-full dates "yyyy/mm/dd - yyyy/mm/dd"', async () => {
    expect((await apply(page, [{ type: 'editDocumentSettings', set: { fitDayRange: { type: 'fixed', firstDay: '2026-10-01', lastDay: '2026-10-31' } } }])).isAccepted, 'premise: the span is fixed').toBe(true)
    await press(page, 'IC-2')
    const said = await page.locator('[data-role="Save As Dialog"]').innerText()
    const word = wordOf('exportChooser', 'fitSpan')
    const lines = [word.ja, word.en].map((one) => one.replace('{start}', '2026/10/01').replace('{finish}', '2026/10/31'))
    expect(lines.some((line) => said.includes(line)), 'FX-8: the line reads one of ' + JSON.stringify(lines) + ' in: ' + said.replace(/\s+/g, ' ')).toBe(true)
    await page.keyboard.press('Escape')
    await settle(page)
  })

  // Spec: IX-12, IX-13, IX-14, IX-16, FX-2, IMPS-953
  test('DFC-2101: with a fixed span the PNG and SVG are the same picture at two window sizes, holding every task group', async () => {
    test.setTimeout(240_000)
    // Why: all 100 task groups of the startup document stack past S-217 and are refused (IX-5, RS-43); two levels stay under it.
    await apply(page, [{ type: 'collapseBelow', pressedTarget: { type: 'root' } }, { type: 'expandOneLevel', pressedTarget: { type: 'root' } }])
    // Why: the span of DFC-2181 is set again so this row stands on its own; an unchanged value may be answered either way.
    await apply(page, [{ type: 'editDocumentSettings', set: { fitDayRange: { type: 'fixed', firstDay: '2026-10-01', lastDay: '2026-10-31' } } }])
    const first = { svg: (await writeOut(page, 'IO-3')).text, png: await rasterOf(page, (await writeOut(page, 'IO-4')).b64, 'image/png') }
    await page.setViewportSize({ width: 1366, height: 768 })
    await settle(page)
    const second = { svg: (await writeOut(page, 'IO-3')).text, png: await rasterOf(page, (await writeOut(page, 'IO-4')).b64, 'image/png') }
    await page.setViewportSize(VIEWPORT)
    await settle(page)
    expect(sameness(second.svg) === sameness(first.svg), 'IX-12: the SVG does not change with the window').toBe(true)
    expect({ width: second.png.width, height: second.png.height, hash: second.png.hash }, 'IX-12: the PNG pixels do not change with the window').toEqual({
      width: first.png.width,
      height: first.png.height,
      hash: first.png.hash,
    })
    const onScreen = await page.evaluate(() => [...document.querySelectorAll('[data-role="Schedule Canvas"] [data-figure^="task-group-"][data-figure$="-band"]')].length)
    expect(tagsWithFigure(first.svg, /^task-group-.+-band$/).length, 'IX-14: every drawn task group is stacked in the picture').toBeGreaterThanOrEqual(onScreen)
  })

  // Spec: IX-15, IX-4, IMPS-953
  test('DFC-2205: with a fixed span the picture ends at the last task group band: SVG height = PNG height = max(ceil(bottom), 1080)', async () => {
    test.setTimeout(120_000)
    // Why: all 100 task groups of the startup document stack past S-217 and are refused (IX-5, RS-43); two levels stay under it.
    await apply(page, [{ type: 'collapseBelow', pressedTarget: { type: 'root' } }, { type: 'expandOneLevel', pressedTarget: { type: 'root' } }])
    // Why: the top level alone stacks under S-81; opening each top-level task group one level stacks between S-81 and S-217.
    const tops = (await readDoc(page)).scheduleData.taskGroups.filter((one) => one['parentTaskGroupId'] === undefined || one['parentTaskGroupId'] === null)
    await apply(page, tops.map((one) => ({ type: 'expandOneLevel', pressedTarget: { type: 'taskGroup', taskGroupId: one['id'] } })))
    // Why: the span of DFC-2181 is set again so this row stands on its own; an unchanged value may be answered either way.
    await apply(page, [{ type: 'editDocumentSettings', set: { fitDayRange: { type: 'fixed', firstDay: '2026-10-01', lastDay: '2026-10-31' } } }])
    const svg = (await writeOut(page, 'IO-3')).text
    const png = await rasterOf(page, (await writeOut(page, 'IO-4')).b64, 'image/png')
    const bands = tagsWithFigure(svg, /^task-group-.+-band$/)
    const stacked = Math.max(...bands.map((tag) => numberAttr(tag, 'y') + numberAttr(tag, 'height')))
    expect(stacked, 'premise: the stack is taller than S-81').toBeGreaterThan(S_81.height)
    const want = Math.max(Math.ceil(Math.round(stacked * 100) / 100), S_81.height)
    expect({ svg: svgSize(svg).height, png: png.height }).toEqual({ svg: want, png: want })
    expect((await apply(page, [{ type: 'editDocumentSettings', set: { fitDayRange: { type: 'automatic' } } }])).isAccepted, 'the span is released').toBe(true)
  })

  // Spec: FR-096, IMPS-1040, IMPS-1041, IMPS-1043
  test('DFC-2225: on a 600 px window the Save As Dialog stands the formats one a row, all of one size and inside the window', async () => {
    await page.setViewportSize({ width: 600, height: 900 })
    await settle(page)
    await press(page, 'IC-2')
    const boxes = await chooserFormatBoxes(page)
    await page.keyboard.press('Escape')
    await page.setViewportSize(VIEWPORT)
    await settle(page)
    expect(boxes.length, 'premise: the chooser offers the T-024 formats').toBeGreaterThan(3)
    const lefts = boxes.map((one) => one.left)
    const widths = boxes.map((one) => Math.round(one.right - one.left))
    expect(Math.max(...lefts) - Math.min(...lefts), 'IMPS-1040: one column').toBeLessThanOrEqual(1)
    expect(new Set(widths).size, 'IMPS-1041: one width').toBe(1)
    expect(boxes.filter((one) => one.left < 0 || one.right > 600).length, 'every format inside the 600 px window').toBe(0)
    for (let i = 1; i < boxes.length; i += 1) expect(boxes[i]!.top).toBeGreaterThanOrEqual(boxes[i - 1]!.bottom - 1)
  })

  // Spec: S-85, FR-080, FR-017, MC-6
  test('DFC-1170: zooming in one step at a time on 1920 x 1080, the first step that draws the weekday tier shows 61 days or more, and the picture the same', async () => {
    test.setTimeout(180_000)
    expect((await apply(page, [{ type: 'editDocumentSettings', set: { dayWidthPx: 3 } }])).isAccepted, 'premise: start below the day tier').toBe(true)
    const weekdays = new Set((WORDS['weekdays'] ?? []).flatMap((one) => [one.text.ja, one.text.en]))
    const weekdayLabels = (): Promise<number> =>
      page.evaluate((names) => [...document.querySelectorAll('[data-role="Schedule Canvas"] svg text')].filter((t) => names.includes((t.textContent ?? '').trim())).length, [...weekdays])
    expect(await weekdayLabels(), 'premise: no weekday tier at the start').toBe(0)
    const lanes = (await page.locator('[data-role="Scrollbars"][data-axis="horizontal"]').boundingBox())!
    let steps = 0
    while ((await weekdayLabels()) === 0 && steps < 60) {
      await page.mouse.move(lanes.x + lanes.width / 2, VIEWPORT.height / 2)
      await page.keyboard.down('Control')
      await page.mouse.wheel(0, -100)
      await page.keyboard.up('Control')
      await settle(page)
      steps += 1
    }
    expect(await weekdayLabels(), 'the weekday tier appears within 60 steps').toBeGreaterThan(0)
    const axis = await dayAxis(page)
    const perDay = axis.xOf(1) - axis.xOf(0)
    const days = lanes.width / perDay
    test.info().annotations.push({ type: 'measured', description: 'steps ' + steps + ', px/day ' + perDay.toFixed(2) + ', days in the Row Area ' + days.toFixed(1) })
    expect(days, 'S-85: two months (61 days) in one screen width at the first day-tier step').toBeGreaterThanOrEqual(61)
    const svg = (await writeOut(page, 'IO-3')).text
    const ticks = tagsWithFigure(svg, /-tick-\d+$/)
      .map((tag) => ({ day: Number(/data-figure="[^"]*-tick-(\d+)"/.exec(tag)?.[1]), x: numberAttr(tag, 'x1') }))
      .filter((one) => Number.isFinite(one.x) && Number.isFinite(one.day))
      .sort((a, b) => a.day - b.day)
    expect(ticks.length, 'premise: the picture draws ruler ticks').toBeGreaterThan(1)
    const pictured = (ticks[ticks.length - 1]!.x - ticks[0]!.x) / (ticks[ticks.length - 1]!.day - ticks[0]!.day)
    expect(Math.abs(pictured - perDay * (S_81.width / VIEWPORT.width)), 'FR-080: the picture holds the days the screen shows').toBeLessThanOrEqual(0.05)
  })

  // Spec: IX-11, EP-24, U-67
  test('DFC-2328: a picture made while filtered by checks carries no band words, leaves no band space, and stays filtered', async () => {
    test.setTimeout(180_000)
    const unfiltered = (await writeOut(page, 'IO-3')).text
    await page.mouse.move(VIEWPORT.width / 2, VIEWPORT.height / 2)
    await page.keyboard.press('Control+f')
    await settle(page)
    const panel = '[data-role="Search Window"]'
    await expect(page.locator(panel + ' tbody tr').first()).toBeVisible()
    await page.locator(panel + ' tbody tr:first-child input[type="checkbox"]').first().click()
    await settle(page)
    await page.locator(panel + ' [data-icon="IC-143"]').first().click()
    await settle(page)
    await expect(page.locator('[data-role="Filtered by Checks Bar"]'), 'premise: the band is on the screen').toBeVisible()
    // Why: the window is minimized (IC-129) before the export -- the filter stays; Save As with the window
    // open and not minimized is ledger row DFC-3932, pressed apart from this row.
    await page.locator(panel + ' [data-icon="IC-129"]').first().click()
    await settle(page)
    await expect(page.locator('[data-role="Filtered by Checks Bar"]'), 'premise: the filter stays while the window is minimized').toBeVisible()
    const filtered = (await writeOut(page, 'IO-3')).text
    const png = await rasterOf(page, (await writeOut(page, 'IO-4')).b64, 'image/png')
    const clip = await copyPicture(page)
    const bar = wordOf('searchWindow', 'scheduleFilterBar')
    const off = wordOf('searchWindow', 'scheduleFilterOff')
    const bandWords = [bar.ja, bar.en].flatMap((one) => one.split(/\{[^}]*\}/).map((part) => part.trim())).concat(off.ja, off.en).filter((one) => one.length >= 4)
    expect(bandWords.filter((one) => filtered.includes(one)), 'IX-11 (MUST NOT): no band words in the picture').toEqual([])
    const rulerTop = (svg: string): string => {
      const tag = tagsWithFigure(svg, /^ruler-ground$/)[0] ?? ''
      return numberAttr(tag, 'y') + '|' + numberAttr(tag, 'height')
    }
    expect(rulerTop(filtered), 'EP-24: the schedule starts where it starts without the band').toBe(rulerTop(unfiltered))
    expect(tagsWithFigure(filtered, /^task-group-.+-band$/).length, 'IX-11: the picture is filtered as the screen').toBeLessThan(tagsWithFigure(unfiltered, /^task-group-.+-band$/).length)
    const copied = await rasterOf(page, clip[0]!.b64!, 'image/png')
    expect([copied.width, copied.height], 'the clipboard picture is the PNG picture').toEqual([png.width, png.height])
  })

  // Spec: T-337, UZ-6, UZ-13, GR-25, S-426, IO-3, IO-4
  test('DFC-3932: with the Search Window open and not minimized, Save As still writes SVG and PNG when the format button is pressed where it shows', async () => {
    test.setTimeout(180_000)
    // Why: the window above the dialog hides part of it (UZ-6) and its edge band covers the button centre (GR-25); a visible point outside the band still writes.
    const panel = '[data-role="Search Window"]'
    // Trap: the row before leaves the window minimized (WB-2), which Esc does not close (SV-14); IC-52 closes it so Ctrl+F opens it in WB-1.
    if (await page.locator(panel).isVisible()) {
      await page.locator(panel + ' [data-icon="IC-52"]').first().click()
      await settle(page)
    }
    await page.mouse.move(VIEWPORT.width / 2, VIEWPORT.height / 2)
    await page.keyboard.press('Control+f')
    await settle(page)
    await expect(page.locator(panel + ' tbody tr').first(), 'premise: the Search Window is open with its body (not minimized, WB-1)').toBeVisible()
    const svg = (await writeOut(page, 'IO-3', panel)).text
    const png = (await writeOut(page, 'IO-4', panel)).b64
    expect(svg, 'IO-3: the written file is an SVG').toContain('<svg')
    expect(png.startsWith('iVBORw0KGgo'), 'IO-4: the written file starts with the PNG signature').toBe(true)
    await expect(page.locator(panel + ' tbody tr').first(), 'premise: the Search Window stayed open while writing').toBeVisible()
    await page.keyboard.press('Escape')
    await settle(page)
    await expect(page.locator(panel), 'SV-14: Esc closes the Search Window, leaving no window behind').toBeHidden()
  })
})

test.describe('B4 -- the saved stamp, the fix-log TSV and the build version', () => {
  let page: Page

  test.beforeAll(async ({ browser }) => {
    page = await browser.newPage({ viewport: VIEWPORT, locale: 'en-US' })
    await openApp(page)
    await enableAgentApi(page)
  })

  test.afterAll(async () => {
    await page.close()
  })

  // Spec: HS-11, HS-12, HS-1, AT-140, SK-11, SK-12
  test('DFC-1701: a .html written right after a save embeds the header save time as fileSavedAt; a second save moves readStamp to its time', async () => {
    test.setTimeout(120_000)
    const lowerLineUtc = async (): Promise<number> => {
      const lower = (await page.locator('[data-role="File Saved At"]').innerText()).trim()
      const m = /^(\d{4})\/(\d{2})\/(\d{2}) (\d{2}):(\d{2}):(\d{2})/.exec(lower)
      expect(m, 'HS-1: the lower line reads yyyy/mm/dd hh:mm:ss: ' + lower).not.toBeNull()
      return page.evaluate((p) => new Date(p[0]!, p[1]! - 1, p[2]!, p[3]!, p[4]!, p[5]!).getTime(), m!.slice(1).map(Number))
    }
    const toSecond = (iso: unknown): number => Math.floor(Date.parse(String(iso)) / 1000) * 1000
    const save = async (): Promise<void> => {
      const before = (await savedFiles(page)).length
      await page.mouse.move(VIEWPORT.width / 2, VIEWPORT.height / 2)
      await page.keyboard.press('Control+s')
      await expect.poll(async () => (await savedFiles(page)).length, { message: 'SK-11 writes' }).toBe(before + 1)
      await settle(page)
    }
    await save()
    const first = await lowerLineUtc()
    const before = (await savedFiles(page)).length
    await page.keyboard.press('Control+Shift+E')
    await page.click('[data-role="Save As Dialog"] [data-format="IO-7"]')
    await expect.poll(async () => (await savedFiles(page)).length).toBe(before + 1)
    const html = (await savedFiles(page))[before]!.text
    const embedded = /<script[^>]*id="embedded-document"[^>]*>([\s\S]*?)<\/script>/.exec(html)?.[1] ?? ''
    const stamp = (JSON.parse(embedded) as GrsDocument).documentStamp
    expect(toSecond(stamp['fileSavedAt']), 'HS-11: the embedded AT-140 is the time the lower line shows').toBe(first)
    await page.waitForTimeout(1_100)
    await save()
    const second = await lowerLineUtc()
    expect(second, 'premise: the second save is later').toBeGreaterThan(first)
    const read = await page.evaluate(() => (window as any).grSchedulerAgentApi.readStamp())
    expect(toSecond(read['fileSavedAt']), 'HS-12: readStamp hands the time of the second save').toBe(second)
  })

  // Spec: RW-20, IC-169, IO-9, FR-155, RW-15
  test('DFC-3355: the fix log ".tsv" button writes the shown rows tab-separated, with BOM, CRLF and the three UID columns', async () => {
    test.setTimeout(180_000)
    await page.mouse.move(VIEWPORT.width / 2, VIEWPORT.height / 2)
    await page.keyboard.press('n')
    await settle(page)
    if (await page.locator('[data-role="Confirmation Message"] [data-confirmation-answer="proceed"]').count()) await answerConfirmation(page, 'proceed')
    const group = (await readDoc(page)).scheduleData.taskGroups[0]!['id']
    const made = await apply(page, [
      { type: 'createTask', taskShape: 'rectangle', start: '2027-05-10T08:00:00', finish: '2027-05-14T17:00:00', taskGroupId: group },
      { type: 'createTask', taskShape: 'rectangle', start: '2027-05-17T08:00:00', finish: '2027-05-21T17:00:00', taskGroupId: group },
      { type: 'editProject', set: { title: 'Fix log plan', statusDate: '2027-05-31T17:00:00' } },
    ])
    expect(made.isAccepted, 'premise: the plan is made').toBe(true)
    const json = JSON.parse((await writeOut(page, 'IO-2')).text) as GrsDocument
    const [one, two] = json.scheduleData.tasks
    two!['actualStart'] = '2027-05-28T08:00:00'
    two!['actualStop'] = '2027-05-28T17:00:00'
    two!['predecessorLinks'] = [{ predecessorUid: one!['uid'], type: 1 }]
    await page.evaluate((text) => {
      ;(window as any).__grsNextOpen = { name: 'fix-log-plan.json', text }
    }, JSON.stringify(json))
    await press(page, 'IC-1')
    await page.waitForSelector('[data-role="Open As Dialog"]')
    await page.click('[data-role="Open As Dialog"] [data-icon="IC-71"]')
    await settle(page)
    if (await page.locator('[data-role="Confirmation Message"] [data-confirmation-answer="proceed"]').count()) await answerConfirmation(page, 'proceed')
    await press(page, (await page.$('[data-icon="IC-168"]')) === null ? 'IC-107' : 'IC-168')
    await page.waitForSelector('[data-icon="IC-155"]', { timeout: 8_000 })
    await press(page, 'IC-155')
    // Why: CR-892 (IMPS-2060) draws a row as one line in each pane; the check box and the date stand in the two lines of one data-row-at.
    const dateLine = '[data-role="Delay Fix Proposals"] tr:has(input[type="date"])'
    await page.waitForSelector(dateLine, { timeout: 8_000 })
    const dateRowBox = `[data-role="Delay Fix Proposals"] tr[data-row-at="${(await page.getAttribute(dateLine, 'data-row-at')) ?? ''}"] input[type="checkbox"]:not([data-search-shown-all])`
    await page.waitForSelector(dateRowBox, { timeout: 8_000 })
    await page.click(dateRowBox)
    await settle(page)
    await press(page, 'IC-157')
    await page.waitForSelector('[data-icon="IC-156"]', { timeout: 8_000 })
    await press(page, 'IC-156')
    await page.waitForSelector('[data-icon="IC-169"]', { timeout: 8_000 })
    const shown = await page.evaluate(() => {
      const button = document.querySelector('[data-icon="IC-169"]')!
      let scope: Element | null = button.parentElement
      while (scope !== null && scope.querySelector('table') === null) scope = scope.parentElement
      const table = scope!.querySelector('[data-table-box]') ?? scope!.querySelector('table')!
      const cells = (lines: Element[]): string[] => lines.flatMap((line) => [...line.querySelectorAll('th, td')]).map((cell) => (cell.textContent ?? '').replace(/\s+/g, ' ').trim())
      const lines = [...table.querySelectorAll('tbody tr')]
      const rows = [...new Set(lines.map((one) => one.getAttribute('data-row-at')))].map((rowAt) => lines.filter((one) => one.getAttribute('data-row-at') === rowAt))
      return { head: cells([...table.querySelectorAll('thead tr')]), rows: rows.map(cells) }
    })
    const before = (await savedFiles(page)).length
    await press(page, 'IC-169')
    await expect.poll(async () => (await savedFiles(page)).length, { message: 'IC-169 writes the .tsv' }).toBe(before + 1)
    const tsv = (await savedFiles(page))[before] as unknown as Saved
    const bytes = Buffer.from(tsv.b64, 'base64')
    expect([...bytes.subarray(0, 3)], 'RW-20: the file starts with the UTF-8 BOM').toEqual([0xef, 0xbb, 0xbf])
    const text = bytes.subarray(3).toString('utf8')
    expect(tsv.name, 'RW-20 / RW-15: <name>_fix-log_<yyyy-mm-dd-hhmm>.tsv').toMatch(/^Fix_log_plan_fix-log_\d{4}-\d{2}-\d{2}-\d{4}\.tsv$/)
    expect(text.split('\n').every((line, i, all) => i === all.length - 1 || line.endsWith('\r')), 'RW-20: rows end with CRLF').toBe(true)
    const lines = text.split('\r\n').filter((line) => line !== '')
    const header = lines[0]!.split('\t')
    const uidWords = ['tsvTaskUid', 'tsvBeforeUid', 'tsvAfterUid'].map((part) => wordOf('delayFixes', part))
    expect([uidWords.map((w) => w.ja), uidWords.map((w) => w.en)].map((w) => w.join('\t')), 'RW-20: the header ends with the three UID words').toContain(header.slice(-3).join('\t'))
    expect(lines.length - 1, 'RW-20: one line per shown row').toBe(shown.rows.length)
    const firstRow = lines[1]!.split('\t')
    expect(firstRow.length, 'RW-20: the table columns then three UIDs').toBe(header.length)
    const shownCells = shown.rows[0]!.filter((cell) => cell !== '')
    expect(shownCells.every((cell) => firstRow.some((written) => written.replace(/\s+/g, ' ').trim() === cell)), 'RW-20: the row is written as shown: ' + JSON.stringify(shownCells) + ' vs ' + JSON.stringify(firstRow)).toBe(true)
  })

  // Spec: IMPS-2011, AT-171, FR-069, SCN-112
  test('DFC-3737, CR-884: the shipped page carries its build version, the help names it and the GRS JSON shape version, and a saved GRS JSON writes it as writerBuiltAt', async () => {
    const version = /<meta name="grs-built-at" content="([^"]+)"/.exec(DIST)?.[1]
    expect(version, 'the shipped dist/index.html carries the build version').toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/)
    await press(page, 'IC-22')
    const word = wordOf('helpLegal', 'buildVersion')
    const body = await page.evaluate(() => document.body.innerText)
    expect([word.ja, word.en].some((one) => body.includes(one.replace('{version}', version!))), 'IMPS-2011: the help shows ' + word.en.replace('{version}', version!)).toBe(true)
    const schemaWord = wordOf('helpLegal', 'schemaVersion')
    const known = (JSON.parse(readFileSync(resolve('src/framework/single-html-shell/startup-template-manifest.json'), 'utf8')) as { grsJsonVersion?: string }).grsJsonVersion
    expect(known, 'premise: the manifest names the GRS JSON shape version the GRS knows (GREATEST_KNOWN_SCHEMA_VERSION)').toMatch(/^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/)
    expect([schemaWord.ja, schemaWord.en].some((one) => body.includes(one.replace('{version}', known!))), 'IMPS-2011 / CR-884: the help shows ' + schemaWord.en.replace('{version}', known!)).toBe(true)
    await page.keyboard.press('Escape')
    await settle(page)
    const saved = await writeOut(page, 'IO-2')
    expect((JSON.parse(saved.text) as Record<string, unknown>)['writerBuiltAt'], 'AT-171: the written file names the build').toBe(version)
  })
})

test.describe('B4 -- the overview page', () => {
  // Spec: JDG-2515, JDG-2516, JDG-2518, S-583
  test('DFC-3008: the overview cover holds [Download GRS.html] right of the OSS line, it opens /download/ in a new tab, and the cover fits one screen', async ({ browser }) => {
    test.setTimeout(120_000)
    const context = await browser.newContext({ viewport: { width: 1280, height: 720 } })
    await context.route(/^https?:\/\//, (route) => route.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><title>stub</title>' }))
    const page = await context.newPage()
    const seenAll: Record<string, unknown> = {}
    for (const viewport of [{ width: 1280, height: 720 }, { width: 1920, height: 1080 }]) {
      await page.setViewportSize(viewport)
      for (const language of ['ja', 'en'] as const) {
        for (const colorScheme of ['light', 'dark'] as const) {
          await page.emulateMedia({ colorScheme })
          await page.goto(ABOUT + '?lang=' + language)
          seenAll[viewport.width + ' ' + language + ' ' + colorScheme] = await page.evaluate(() => {
            const button = [...document.querySelectorAll('a')].find((a) => /\/download\/$/.test(a.getAttribute('href') ?? ''))
            if (button === undefined) return 'no download button'
            const oss = button.previousElementSibling
            const b = button.getBoundingClientRect()
            const o = oss?.getBoundingClientRect()
            return {
              text: (button.textContent ?? '').trim(),
              target: button.getAttribute('target'),
              rightOfOss: o !== undefined && b.left > o.right && Math.abs((b.top + b.bottom) / 2 - (o.top + o.bottom) / 2) < 12 && (oss?.textContent ?? '').includes('Apache License 2.0'),
              fits: document.documentElement.scrollHeight <= innerHeight && document.documentElement.scrollWidth <= innerWidth,
            }
          })
        }
      }
    }
    const want = (language: 'ja' | 'en') => ({ text: language === 'ja' ? 'GRS.html\u3092\u30c0\u30a6\u30f3\u30ed\u30fc\u30c9' : 'Download GRS.html', target: '_blank', rightOfOss: true, fits: true })
    expect(seenAll).toEqual(Object.fromEntries(Object.keys(seenAll).map((key) => [key, want(key.includes(' ja ') ? 'ja' : 'en')])))
    await page.goto(ABOUT + '?lang=en')
    const [popup] = await Promise.all([context.waitForEvent('page'), page.locator('a[href$="/download/"]').first().click()])
    await popup.waitForURL(/\/download\/$/, { waitUntil: 'commit' }).catch(() => undefined)
    expect(popup.url(), 'the button opens the download page in a new tab').toMatch(/\/download\/$/)
    await context.close()
  })
})
