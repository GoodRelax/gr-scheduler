// File: press-b7-handed-over.test: Press batch B7 on the shipped dist/index.html (plan 224): the 13 rows handed over from the other press seat.

// Why: expectations come from docs/spec only (the Spec lines name the rows) and the rulings quoted in the ledger rows.

import { expect, test, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import {
  APP_URL,
  HOST_STUB,
  VIEWPORT,
  answerConfirmation,
  dayAxis,
  acceptExportLimitations,
  enableAgentApi,
  icon,
  openByDrop,
  passImportLimitations,
  press,
  proceedThroughQuestions,
  readSample,
  savedFiles,
  settle,
  taskGroupSelector,
  type GrsDocument,
} from '../../use-case/uc-harness'
import { heldDocumentOf } from '../../fixtures/grs-json-file-document'

const SETTINGS_MD = readFileSync(resolve('docs/spec/_assets/tbl-settings.md'), 'utf8')
type Words = { specTableRowId?: string; part?: string; text: { ja: string; en: string }; nextStep?: { ja: string; en: string } }
const WORDS = JSON.parse(readFileSync(resolve('docs/spec/_source/display-words.json'), 'utf8')) as Record<string, Words[]>

// Spec: T-201, T-206
// Why: the default of one settings row, read as a number from its first number-bearing cell after the name.
const setting = (id: string): number => {
  const row = SETTINGS_MD.split('\n').find((line) => line.startsWith('| ' + id + ' |'))
  if (row === undefined) throw new Error('tbl-settings.md has no row ' + id)
  for (const cell of row.split('|').slice(2)) {
    const found = /^\s*`?(-?\d+(?:\.\d+)?)/.exec(cell.replace(/`/g, ''))
    if (found !== null) return Number(found[1])
  }
  throw new Error('no number in ' + id)
}
const wordOf = (group: string, part: string): { ja: string; en: string } => {
  const found = (WORDS[group] ?? []).find((one) => one.part === part)
  if (found === undefined) throw new Error('display-words.json has no ' + group + '.' + part)
  return found.text
}
// Spec: T-233, IMPS-1134
const reasonWords = (group: 'reasons' | 'invariants', id: string): Words => {
  const found = (WORDS[group] ?? []).find((one) => one.specTableRowId === id)
  if (found === undefined) throw new Error('display-words.json has no ' + group + ' ' + id)
  return found
}

const S_81 = { width: 1920, height: 1080 }
const ERP = 'sample-large-erp-program.ja.xml'
const NOTIFICATIONS = '[data-role="Notification Area"]'
const IMPORT_REPORT = '[data-role="Import Report Dialog"]'
const OPEN_AS = '[data-role="Open As Dialog"]'
const CONFIRM = '[data-role="Confirmation Message"] [data-confirmation-answer="proceed"]'
const PALETTE = '[data-role="Command Palette"]'

// Why: HOST_STUB keeps written text only; a picture needs its bytes, the chooser's types are part of RW-7, and the
// clipboard of a driven browser cannot be read back.
const PRESS_STUB = `(() => {
  const toB64 = (u8) => { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s) }
  window.__pressPickerOptions = []
  window.showSaveFilePicker = async (options) => {
    const name = (options && options.suggestedName) || 'saved'
    window.__pressPickerOptions.push(JSON.parse(JSON.stringify(options || {})))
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
      const u8 = new Uint8Array(await blob.arrayBuffer())
      clip.push({ type, b64: toB64(u8), text: type.startsWith('text/') ? new TextDecoder().decode(u8) : undefined })
    }
  }
  board.writeText = async (text) => { clip.push({ type: 'text/plain', text: String(text) }) }
})()`

// Why: IO-6 on a host without the asynchronous clipboard (DFC-3860 item 2).
const NO_CLIPBOARD_STUB = `(() => {
  try { Object.defineProperty(navigator, 'clipboard', { configurable: true, get: () => undefined }) } catch (e) {}
})()`

type Saved = { name: string; text: string; b64: string }
type Clip = { type: string; b64?: string; text?: string }
type Outcome = { isAccepted: boolean; createdUids?: number[]; refusal?: Record<string, unknown> & { reason?: string } }

async function openApp(page: Page, extra: string[] = [PRESS_STUB]): Promise<void> {
  await page.addInitScript(HOST_STUB)
  for (const one of extra) await page.addInitScript(one)
  await page.goto(APP_URL)
  await page.waitForSelector('[data-role="Schedule Canvas"]')
  await settle(page)
}

const call = (page: Page, member: string, ...args: unknown[]): Promise<any> =>
  page.evaluate(
    async ({ member, args }) => {
      const api = (window as any).grSchedulerAgentApi
      const value = api[member]
      return typeof value === 'function' ? await value.apply(api, args) : value
    },
    { member, args },
  )
const readDoc = async (page: Page): Promise<GrsDocument> => heldDocumentOf((await call(page, 'readDocument')) as object)
const readStamp = (page: Page): Promise<Record<string, unknown>> => call(page, 'readStamp')
async function apply(page: Page, commands: unknown[]): Promise<Outcome> {
  const answer = (await page.evaluate((given) => {
    const api = (window as any).grSchedulerAgentApi
    return api.applyCommands({ expectedStamp: api.readStamp(), commands: given })
  }, commands)) as Outcome
  await settle(page)
  return answer
}

// Spec: IC-2, FR-096, T-024
async function writeOut(page: Page, format: string, timeout = 30_000): Promise<Saved> {
  const before = (await savedFiles(page)).length
  await press(page, 'IC-2')
  await page.click('[data-role="Save As Dialog"] [data-format="' + format + '"]')
  if (format === 'IO-1') await acceptExportLimitations(page)
  await expect.poll(async () => (await savedFiles(page)).length, { message: 'the ' + format + ' file is written', timeout }).toBe(before + 1)
  await settle(page)
  return (await savedFiles(page))[before] as unknown as Saved
}

const clipLength = (page: Page): Promise<number> => page.evaluate(() => (window as any).__pressClip.length as number)
const clipFrom = (page: Page, from: number): Promise<Clip[]> => page.evaluate((from) => (window as any).__pressClip.slice(from), from)

// Spec: IC-3, IO-6
async function copyPicture(page: Page): Promise<Clip[]> {
  const before = await clipLength(page)
  await press(page, 'IC-3')
  await expect.poll(() => clipLength(page), { message: 'IC-3 sends the picture', timeout: 30_000 }).toBeGreaterThan(before)
  await settle(page)
  return clipFrom(page, before)
}

type Region = { x0: number; y0: number; x1: number; y1: number }
// Spec: IMPS-953
// Why: a picture is judged by its decoded pixels; the shipped page's CSP refuses blob: images, so the decoding runs on a
// blank page of the same browser. It answers the size and the number of distinct colours inside a region.
const scratchOf = new WeakMap<Page, Page>()
async function rasterOf(page: Page, b64: string, type: 'image/png' | 'image/svg+xml', region: Region): Promise<{ width: number; height: number; colours: string[] }> {
  let scratch = scratchOf.get(page)
  if (scratch === undefined) {
    scratch = await page.context().browser()!.newPage()
    scratchOf.set(page, scratch)
  }
  return scratch.evaluate(
    async ({ b64, type, region }) => {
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
      const seen = new Set<string>()
      for (let y = region.y0; y <= region.y1; y++) {
        for (let x = region.x0; x <= region.x1; x++) {
          const i = (y * canvas.width + x) * 4
          seen.add(d[i] + ',' + d[i + 1] + ',' + d[i + 2] + ',' + d[i + 3])
        }
      }
      URL.revokeObjectURL(url)
      return { width: canvas.width, height: canvas.height, colours: [...seen].slice(0, 8) }
    },
    { b64, type, region },
  )
}

const svgTexts = (svg: string): Array<{ attrs: string; text: string }> =>
  [...svg.matchAll(/<text\b([^>]*)>([\s\S]*?)<\/text>/g)].map((m) => ({ attrs: m[1]!, text: m[2]!.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').trim() }))
const numberAttr = (attrs: string, name: string): number => Number.parseFloat(new RegExp('\\s' + name + '="([^"]*)"').exec(attrs)?.[1] ?? 'NaN')
const weightOf = (attrs: string): string | null => /font-weight[=:]\s*"?\s*([a-z0-9]+)/i.exec(attrs)?.[1] ?? null
const tagsWithFigure = (svg: string, figure: RegExp): string[] => [...svg.matchAll(/<[a-z]+\b[^>]*data-figure="([^"]+)"[^>]*>/g)].filter((m) => figure.test(m[1]!)).map((m) => m[0])

// Spec: T-352, FN-1, FN-2, FN-3, FN-4
// Why: the cleaned document name before FN-5 -- an empty answer is left empty here, each caller applies its own rule.
const cleanedName = (title: string): string => {
  const replaced = title.replace(/[\s　\\/:*?"<>|\u0000-\u001f\u007f]/g, '_')
  const ascii = replaced.replace(/[^\u0000-\u007f]/g, '')
  return ascii.replace(/_+/g, '_').replace(/^[_.\s]+|[_.\s]+$/g, '')
}

const drawnRowIds = (page: Page): Promise<string[]> =>
  page.evaluate(() => [...document.querySelectorAll('[data-role="Task Group Title Tree"] [data-group-id]')].map((r) => r.getAttribute('data-group-id') ?? ''))

const id = (n: number): string => '0b7e0000-0000-4000-8000-' + String(n).padStart(12, '0')

// Why: default, not serial -- a red row must not skip the rows after it; each row is a separate ledger claim.
test.describe.configure({ mode: 'default' })

test.describe('B7 -- Agent API commands and pictures on the startup document', () => {
  let page: Page

  test.beforeAll(async ({ browser }) => {
    test.setTimeout(120_000)
    page = await browser.newPage({ viewport: VIEWPORT, locale: 'en-US', colorScheme: 'light' })
    await openApp(page)
    await enableAgentApi(page)
  })

  test.afterAll(async () => {
    await scratchOf.get(page)?.close()
    await page.close()
  })

  // Spec: CM-85, AT-51, AT-153, T-108, FR-004, AG-9a
  test('DFC-999: setTaskGroupShowMode takes the task group key spelled taskGroupId, as every other task group command does, and hides the row', async () => {
    test.setTimeout(90_000)
    const drawn = await drawnRowIds(page)
    expect(drawn.length, 'premise: task group rows are drawn').toBeGreaterThan(2)
    const target = drawn[1]!
    const before = (await readDoc(page)).scheduleData.taskGroups.find((g) => g['id'] === target)!
    const stamp = await readStamp(page)
    const misspelled = await apply(page, [{ type: 'setTaskGroupShowMode', groupId: target, showMode: 'hidden' }])
    expect(misspelled.isAccepted, 'T-108: the key is taskGroupId; groupId is not a key of CM-85').toBe(false)
    expect(await readStamp(page), 'nothing of the refused command stays').toEqual(stamp)
    const outcome = await apply(page, [{ type: 'setTaskGroupShowMode', taskGroupId: target, showMode: 'hidden' }])
    expect(outcome.isAccepted, 'CM-85 with taskGroupId is taken: ' + JSON.stringify(outcome.refusal ?? null)).toBe(true)
    expect((await readDoc(page)).scheduleData.taskGroups.find((g) => g['id'] === target)!['showMode'], 'AT-153 is written').toBe('hidden')
    expect(await drawnRowIds(page), 'the hidden row is no longer drawn').not.toContain(target)
    const back = await apply(page, [{ type: 'setTaskGroupShowMode', taskGroupId: target, showMode: before['showMode'] ?? 'automatic' }])
    expect(back.isAccepted, 'the row is put back').toBe(true)
  })

  // Spec: CM-52, CM-46, CM-109, CM-110, IV-14, T-214, S-119, S-120, AV-4, AG-3, AG-5
  test('DFC-1056: a highlight box or comment box date outside 1984-01-01..2149-12-31 is refused at the edit (AV-4 unusableDate), so no file breaks IV-14', async () => {
    test.setTimeout(120_000)
    expect([setting('S-119'), setting('S-120')], 'premise: T-214 is read from the settings table').toEqual([1984, 2149])
    const group = (await drawnRowIds(page))[0]!
    const made = await apply(page, [
      { type: 'createHighlightBox', highlightBoxId: id(101), firstDay: '2026-03-02', lastDay: '2026-03-06', firstTaskGroupId: group, lastTaskGroupId: group },
      { type: 'createCommentBox', commentBoxId: id(102), leaderTarget: { type: 'freePoint', dateTime: '2026-03-04T08:00:00', taskGroupId: group, taskGroupTopOffsetPercent: 50 } },
    ])
    expect(made.isAccepted, 'premise: in-range boxes are taken: ' + JSON.stringify(made.refusal ?? null)).toBe(true)
    const outside: Array<[string, unknown]> = [
      ['createHighlightBox lastDay 2150-01-01', { type: 'createHighlightBox', highlightBoxId: id(103), firstDay: '2026-03-02', lastDay: '2150-01-01', firstTaskGroupId: group, lastTaskGroupId: group }],
      ['createHighlightBox firstDay 1983-12-31', { type: 'createHighlightBox', highlightBoxId: id(104), firstDay: '1983-12-31', lastDay: '2026-03-06', firstTaskGroupId: group, lastTaskGroupId: group }],
      ['createHighlightBox 2300-01-01', { type: 'createHighlightBox', highlightBoxId: id(105), firstDay: '2300-01-01', lastDay: '2300-01-01', firstTaskGroupId: group, lastTaskGroupId: group }],
      ['createCommentBox 2150-01-01', { type: 'createCommentBox', commentBoxId: id(106), leaderTarget: { type: 'freePoint', dateTime: '2150-01-01T08:00:00', taskGroupId: group, taskGroupTopOffsetPercent: 50 } }],
      ['editHighlightBox lastDay 2150-01-01', { type: 'editHighlightBox', highlightBoxId: id(101), set: { lastDay: '2150-01-01' } }],
      ['editCommentBox leaderTarget 1983-12-31', { type: 'editCommentBox', commentBoxId: id(102), set: { leaderTarget: { type: 'freePoint', dateTime: '1983-12-31T08:00:00', taskGroupId: group, taskGroupTopOffsetPercent: 50 } } }],
    ]
    const measured: Record<string, string> = {}
    for (const [name, command] of outside) {
      const stamp = await readStamp(page)
      const outcome = await apply(page, [command])
      const said = JSON.stringify(outcome.refusal ?? null)
      measured[name] = outcome.isAccepted ? 'accepted' : 'refused' + (said.includes('"unusableDate"') ? ' unusableDate' : '') + ' ' + said.slice(-160)
      expect(await readStamp(page), name + ': the document is untouched').toEqual(outcome.isAccepted ? await readStamp(page) : stamp)
    }
    test.info().annotations.push({ type: 'measured', description: JSON.stringify(measured) })
    expect(
      Object.entries(measured).filter(([, said]) => !said.startsWith('refused unusableDate')),
      'IV-14 / AV-4: every out-of-range annotation date is refused at the edit with the reason unusableDate',
    ).toEqual([])
    const doc = await readDoc(page)
    const days = [...(doc.scheduleData.highlightBoxes ?? []).flatMap((b) => [b['firstDay'], b['lastDay']]), ...(doc.scheduleData.commentBoxes ?? []).map((c) => c['leaderTarget']?.['dateTime'])]
      .filter((one): one is string => typeof one === 'string')
      .map((one) => one.slice(0, 10))
    expect(days.filter((day) => day < '1984-01-01' || day > '2149-12-31'), 'no annotation date outside T-214 stays in the document').toEqual([])
    await apply(page, [
      { type: 'deleteHighlightBox', highlightBoxId: id(101) },
      { type: 'deleteCommentBox', commentBoxId: id(102) },
    ])
  })

  // Spec: FR-039, S-463, IMPS-1219, IMPS-1220, EP-1
  test('DFC-1353: the Project Title in the exported SVG picture is drawn in the weight S-463 (700), as on the screen', async () => {
    test.setTimeout(90_000)
    const screen = await page.evaluate(() => {
      const title = document.querySelector('[data-role="Project Title"]') as HTMLElement
      return { text: (title.textContent ?? '').trim(), weight: getComputedStyle(title).fontWeight }
    })
    expect(screen.text.length, 'premise: the startup document has a title').toBeGreaterThan(0)
    const svg = (await writeOut(page, 'IO-3')).text
    const drawn = svgTexts(svg).find((one) => one.text === screen.text)
    expect(drawn, 'EP-1: the picture draws the Project Title').toBeDefined()
    expect({ picture: weightOf(drawn!.attrs), screen: screen.weight }, 'IMPS-1220: the exported title weight is S-463 = ' + setting('S-463')).toEqual({ picture: String(setting('S-463')), screen: String(setting('S-463')) })
  })

  // Spec: BR-6, BR-1, BR-7, EP-1, IO-3, IO-4, IO-6, JDG-882
  test('DFC-1352: the exported SVG, PNG and clipboard pictures carry no GRS Branding nor its rule; the seat stays blank band', async () => {
    test.setTimeout(150_000)
    const logo = wordOf('branding', 'logo')
    const screen = await page.evaluate(() => {
      const title = (document.querySelector('[data-role="Project Title"]') as HTMLElement).getBoundingClientRect()
      const band = (document.querySelector('[data-role="App Header"]') as HTMLElement).getBoundingClientRect()
      return { titleLeft: title.left, bandTop: band.top, bandBottom: band.bottom, header: (document.querySelector('[data-role="App Header"]') as HTMLElement).innerText }
    })
    expect(screen.header, 'premise: the screen shows the Branding ' + logo.en).toContain(logo.en)
    const svg = (await writeOut(page, 'IO-3')).text
    const png = (await writeOut(page, 'IO-4')).b64
    const clip = await copyPicture(page)
    expect(svgTexts(svg).filter((one) => one.text === logo.en || one.text === logo.ja).length, 'BR-6: no Branding text in the SVG').toBe(0)
    const ratio = S_81.width / VIEWPORT.width
    const region: Region = { x0: 1, y0: Math.ceil(screen.bandTop * ratio) + 2, x1: Math.floor(screen.titleLeft * ratio) - 3, y1: Math.floor(screen.bandBottom * ratio) - 3 }
    const seat: Record<string, string[]> = {}
    seat['svg'] = (await rasterOf(page, Buffer.from(svg, 'utf8').toString('base64'), 'image/svg+xml', region)).colours
    seat['png'] = (await rasterOf(page, png, 'image/png', region)).colours
    seat['clipboard'] = (await rasterOf(page, clip.find((one) => one.type === 'image/png')!.b64!, 'image/png', region)).colours
    expect(
      Object.fromEntries(Object.entries(seat).map(([k, v]) => [k, v.length])),
      'BR-6: left of the title the band is one colour (no letters, no rule): ' + JSON.stringify(seat),
    ).toEqual({ svg: 1, png: 1, clipboard: 1 })
  })

  // Spec: BR-2, BR-7, EP-1, S-226, S-490, S-462, S-235, S-492
  test('DFC-1786: the screen and the exported SVG put the Project Title left edge at the one BR-2 value (3 x S-226 + S-490 x S-462) x S-235 + S-492', async () => {
    test.setTimeout(90_000)
    const want = (3 * setting('S-226') + setting('S-490') * setting('S-462')) * setting('S-235') + setting('S-492')
    const screen = await page.evaluate(() => {
      const title = document.querySelector('[data-role="Project Title"]') as HTMLElement
      const band = (document.querySelector('[data-role="App Header"]') as HTMLElement).getBoundingClientRect()
      const range = document.createRange()
      range.selectNodeContents(title)
      return { text: (title.textContent ?? '').trim(), left: title.getBoundingClientRect().left - band.left, glyphLeft: range.getBoundingClientRect().left - band.left }
    })
    const svg = (await writeOut(page, 'IO-3')).text
    const drawn = svgTexts(svg).find((one) => one.text === screen.text)
    expect(drawn, 'EP-1: the picture draws the Project Title').toBeDefined()
    const ratio = S_81.width / VIEWPORT.width
    const pictured = numberAttr(drawn!.attrs, 'x') / ratio
    test.info().annotations.push({ type: 'measured', description: 'BR-2 ' + want.toFixed(2) + ', screen box ' + screen.left.toFixed(2) + ', screen glyph ' + screen.glyphLeft.toFixed(2) + ', picture ' + pictured.toFixed(2) })
    expect(Math.abs(screen.left - want), 'BR-2: the screen title left is ' + want.toFixed(2) + ', measured ' + screen.left.toFixed(2)).toBeLessThanOrEqual(1)
    expect(Math.abs(pictured - want), 'EP-1: the picture title left is ' + want.toFixed(2) + ', measured ' + pictured.toFixed(2)).toBeLessThanOrEqual(1)
  })

  // Spec: CM-73, AT-55, CM-35, CM-26, AG-3
  test('DFC-2908: two moveTaskGroup commands in one batch count siblingIndex in the AT-55 order of the siblings, not in the array order', async () => {
    test.setTimeout(90_000)
    const [p, a, b, c, x, y] = [11, 12, 13, 14, 15, 16].map(id) as [string, string, string, string, string, string]
    const built = await apply(page, [
      { type: 'createTaskGroup', id: p, siblingIndex: 900, name: 'Press P' },
      { type: 'createTaskGroup', id: a, parentTaskGroupId: p, siblingIndex: 0, name: 'Press A' },
      { type: 'createTaskGroup', id: b, parentTaskGroupId: p, siblingIndex: 1, name: 'Press B' },
      { type: 'createTaskGroup', id: c, parentTaskGroupId: p, siblingIndex: 2, name: 'Press C' },
      { type: 'createTaskGroup', id: x, siblingIndex: 901, name: 'Press X' },
      { type: 'createTaskGroup', id: y, siblingIndex: 902, name: 'Press Y' },
    ])
    expect(built.isAccepted, 'premise: the task groups are built ' + JSON.stringify(built.refusal ?? null)).toBe(true)
    const reordered = await apply(page, [{ type: 'reorderTaskGroupSiblings', parentTaskGroupId: p, orderedTaskGroupIds: [c, b, a] }])
    expect(reordered.isAccepted, 'premise: the children of P stand C, B, A ' + JSON.stringify(reordered.refusal ?? null)).toBe(true)
    const childrenOf = async (): Promise<{ tree: string[]; array: string[] }> => {
      const groups = (await readDoc(page)).scheduleData.taskGroups.filter((g) => g['parentTaskGroupId'] === p)
      const array = groups.map((g) => String(g['name']))
      const indexed = groups.map((g, i) => ({ name: String(g['name']), at: typeof g['siblingIndex'] === 'number' ? (g['siblingIndex'] as number) : Number.MAX_SAFE_INTEGER, i }))
      indexed.sort((l, r) => l.at - r.at || l.i - r.i)
      return { tree: indexed.map((one) => one.name), array }
    }
    const before = await childrenOf()
    expect(before.tree, 'premise: AT-55 order C, B, A').toEqual(['Press C', 'Press B', 'Press A'])
    const moved = await apply(page, [
      { type: 'moveTaskGroup', taskGroupId: x, parentTaskGroupId: p, siblingIndex: 1 },
      { type: 'moveTaskGroup', taskGroupId: y, parentTaskGroupId: p, siblingIndex: 3 },
    ])
    expect(moved.isAccepted, 'the batch is taken ' + JSON.stringify(moved.refusal ?? null)).toBe(true)
    const after = await childrenOf()
    test.info().annotations.push({ type: 'measured', description: 'array before ' + before.array.join(',') + ' | tree after ' + after.tree.join(',') + ' | array after ' + after.array.join(',') })
    expect(after.tree, 'AT-55: X at 1 and then Y at 3, counted in sibling order').toEqual(['Press C', 'Press X', 'Press B', 'Press Y', 'Press A'])
    await apply(page, [{ type: 'deleteTaskGroup', taskGroupId: p }])
  })

  // Spec: AM-26, AM-27, AV-8, TV-1, TV-8, U-67, IX-11, EP-24, FR-080, FR-151
  test('DFC-2077: showOnlyTasks filters the drawing to the given tasks and readDrawnTasks answers them; the IX-11 picture is filtered with no band words', async () => {
    test.setTimeout(180_000)
    const unfiltered = (await writeOut(page, 'IO-3')).text
    const onScreen = await page.evaluate(() =>
      [...document.querySelectorAll('[data-role="Schedule Canvas"] [data-figure^="task-"][data-figure$="-plan"]')]
        .map((e) => Number((e.getAttribute('data-figure') ?? '').slice(5, -5)))
        .filter((n) => Number.isInteger(n)),
    )
    expect(onScreen.length, 'premise: tasks are drawn').toBeGreaterThan(3)
    const chosen = [onScreen[0]!, onScreen[1]!].sort((l, r) => l - r)
    const before = await call(page, 'readDrawnTasks')
    expect(before.filteringTableWindows, 'premise: no table filters the schedule').toEqual([])
    const on = (await call(page, 'showOnlyTasks', chosen)) as Outcome
    await settle(page)
    expect(on.isAccepted, 'AM-27 is taken ' + JSON.stringify(on.refusal ?? null)).toBe(true)
    const drawn = await call(page, 'readDrawnTasks')
    expect({ uids: [...(drawn.drawnTaskUids ?? [])].sort((l: number, r: number) => l - r), tables: drawn.filteringTableWindows }, 'AM-26 / AV-8: the drawn tasks are the given ones').toEqual({
      uids: chosen,
      tables: ['searchWindow'],
    })
    await expect(page.locator('[data-role="Search Window"]'), 'AM-27: the Search Window stands (minimized) while it filters').toHaveCount(1)
    await expect(page.locator('[data-role="Filtered by Checks Bar"]'), 'AM-27: the band U-67 shows').toBeVisible()
    const drawnNow = await page.evaluate(() =>
      [...document.querySelectorAll('[data-role="Schedule Canvas"] [data-figure^="task-"][data-figure$="-plan"]')].map((e) => Number((e.getAttribute('data-figure') ?? '').slice(5, -5))),
    )
    expect([...new Set(drawnNow)].sort((l, r) => l - r), 'TV-1: only the given tasks are drawn').toEqual(chosen)
    try {
      // Why: DFC-3932 -- with the Search Window open Save As may write nothing; the wait is bounded so the row reports it.
      const filtered = (await writeOut(page, 'IO-3', 15_000)).text
      const bar = wordOf('searchWindow', 'scheduleFilterBar')
      const off = wordOf('searchWindow', 'scheduleFilterOff')
      const bandWords = [bar.ja, bar.en].flatMap((one) => one.split(/\{[^}]*\}/).map((part) => part.trim())).concat(off.ja, off.en).filter((one) => one.length >= 4)
      expect(bandWords.filter((one) => filtered.includes(one)), 'IX-11 (MUST NOT): no band words in the picture').toEqual([])
      const rulerTop = (svg: string): string => {
        const tag = tagsWithFigure(svg, /^ruler-ground$/)[0] ?? ''
        return numberAttr(tag, 'y') + '|' + numberAttr(tag, 'height')
      }
      expect(rulerTop(filtered), 'IX-11 / EP-24: the schedule starts where it starts without the band').toBe(rulerTop(unfiltered))
      const pictured = [...new Set(tagsWithFigure(filtered, /^task-\d+-plan$/).map((tag) => Number(/data-figure="task-(\d+)-plan"/.exec(tag)![1])))].sort((l, r) => l - r)
      expect(pictured, 'IX-11: the picture is filtered as the screen').toEqual(chosen)
    } finally {
      const off = (await call(page, 'showOnlyTasks', [])) as Outcome
      await settle(page)
      expect(off.isAccepted, 'AM-27: an empty list clears the filter').toBe(true)
      expect((await call(page, 'readDrawnTasks')).filteringTableWindows).toEqual([])
    }
  })
})

test.describe('B7 -- the large sample as it opens', () => {
  let page: Page

  test.beforeAll(async ({ browser }) => {
    test.setTimeout(120_000)
    page = await browser.newPage({ viewport: VIEWPORT, locale: 'en-US' })
    await openApp(page)
    await enableAgentApi(page)
  })

  test.afterAll(async () => {
    await page.close()
  })

  // Spec: SJ-9, SJ-5, SJ-6, SJ-10, OP-10, AM-16, S-554, S-428
  test('DFC-2412: focusTask(208) right after the large sample opens lands the bar mid across and S-554 down, rings it and keeps the zoom', async () => {
    test.setTimeout(120_000)
    await openByDrop(page, ERP, readSample(ERP))
    const perDayBefore = await (async () => {
      const axis = await dayAxis(page)
      return axis.xOf(1) - axis.xOf(0)
    })()
    await page.evaluate(() => {
      const life = { born: false }
      ;(window as any).__pressRipple = life
      new MutationObserver(() => {
        if (document.querySelector('[data-role="Jump Ripple"]') !== null) life.born = true
      }).observe(document, { childList: true, subtree: true })
    })
    const answer = await call(page, 'focusTask', 208)
    await settle(page)
    const read = await page.evaluate(() => {
      const svg = document.querySelector('[data-role="Schedule Canvas"] svg')!
      const ruler = svg.querySelector('[data-figure="ruler-ground"]')!
      const rulerBox = ruler.getBoundingClientRect()
      const clip = svg.querySelector('clipPath rect')!
      const scale = rulerBox.width / Number(ruler.getAttribute('width'))
      const plan = svg.querySelector('[data-figure="task-208-plan"]')?.getBoundingClientRect()
      const rings = svg.querySelectorAll('[data-role="Jump Landing Ring"]')
      return {
        plan: plan === undefined ? null : { x: plan.x, right: plan.right, y: plan.y, bottom: plan.bottom },
        ringCount: rings.length,
        areaLeft: rulerBox.x,
        areaWidth: rulerBox.width,
        areaTop: rulerBox.bottom,
        areaHeight: Number(clip.getAttribute('height')) * scale,
      }
    })
    const perDayAfter = await (async () => {
      const axis = await dayAxis(page)
      return axis.xOf(1) - axis.xOf(0)
    })()
    test.info().annotations.push({ type: 'measured', description: JSON.stringify({ answer, read, perDayBefore, perDayAfter }) })
    expect(read.plan, 'task 208 is drawn after the jump').not.toBeNull()
    const plan = read.plan!
    const wantedY = read.areaTop + read.areaHeight * setting('S-554')
    const isWide = plan.right - plan.x > read.areaWidth - 2 * setting('S-428')
    const across = isWide ? { at: plan.x, want: read.areaLeft + setting('S-428') } : { at: (plan.x + plan.right) / 2, want: read.areaLeft + read.areaWidth / 2 }
    expect(Math.abs(across.at - across.want), 'SJ-6: across ' + across.at.toFixed(1) + ' against ' + across.want.toFixed(1) + (isWide ? ' (wide)' : '')).toBeLessThanOrEqual(1)
    expect(Math.abs((plan.y + plan.bottom) / 2 - wantedY), 'SJ-5: down ' + ((plan.y + plan.bottom) / 2).toFixed(1) + ' against ' + wantedY.toFixed(1)).toBeLessThanOrEqual(1)
    expect(read.ringCount, 'SJ-10: one ring').toBe(1)
    expect(await page.evaluate(() => (window as any).__pressRipple.born), 'SJ-10: a ripple starts').toBe(true)
    expect(Math.abs(perDayAfter - perDayBefore), 'SJ-6 / OP-10: the zoom stays ' + perDayBefore.toFixed(3) + ' px a day, measured ' + perDayAfter.toFixed(3)).toBeLessThanOrEqual(0.001)
  })

  // Spec: FR-005, HM-1, HM-12, HF-15, DV-5, IO-1
  test('DFC-1011: a derived row moved under the row above by its grab band deepens its task one OutlineLevel in the MSPDI export, under that row', async () => {
    test.setTimeout(150_000)
    const PROGRAM_PLANNING = '00000000-0000-4000-8000-000000000010'
    const TECHNICAL_BASE = '00000000-0000-4000-8000-00000000001c'
    await openByDrop(page, ERP, readSample(ERP))
    await press(page, 'IC-10')
    const groups = (await readDoc(page)).scheduleData.taskGroups
    const movedUid = Number(groups.find((g) => g['id'] === TECHNICAL_BASE)!['representativeTaskUid'])
    const parentUid = Number(groups.find((g) => g['id'] === PROGRAM_PLANNING)!['representativeTaskUid'])
    const grip = (await page.locator(taskGroupSelector(TECHNICAL_BASE) + ' [data-task-group-grab]').boundingBox())!
    const from = { x: grip.x + grip.width / 2, y: grip.y + grip.height / 2 }
    await page.mouse.move(from.x, from.y)
    await page.mouse.down()
    for (let i = 1; i <= 10; i++) await page.mouse.move(from.x + (25 * i) / 10, from.y)
    await page.mouse.up()
    await settle(page)
    if (await page.locator(CONFIRM).count()) await answerConfirmation(page, 'proceed')
    expect((await readDoc(page)).scheduleData.taskGroups.find((g) => g['id'] === TECHNICAL_BASE)!['parentTaskGroupId'], 'premise: the row now sits under the row above').toBe(PROGRAM_PLANNING)
    const xml = (await writeOut(page, 'IO-1')).text
    const outline = (uid: number): { level: number; number: string } | null => {
      for (const block of xml.split('<Task>').slice(1)) {
        if (Number(/<UID>(\d+)<\/UID>/.exec(block)?.[1]) !== uid) continue
        return { level: Number(/<OutlineLevel>(\d+)<\/OutlineLevel>/.exec(block)?.[1]), number: /<OutlineNumber>([^<]*)<\/OutlineNumber>/.exec(block)?.[1] ?? '' }
      }
      return null
    }
    const moved = outline(movedUid)
    const parent = outline(parentUid)
    test.info().annotations.push({ type: 'measured', description: JSON.stringify({ movedUid, moved, parentUid, parent }) })
    expect(moved !== null && parent !== null, 'both tasks are written').toBe(true)
    expect(moved!.level, 'HM-1 / DV-5: the moved task is one OutlineLevel below the task of the row above').toBe(parent!.level + 1)
    expect(moved!.number.startsWith(parent!.number + '.'), 'HM-1: the moved task stands under that task (' + moved!.number + ' under ' + parent!.number + ')').toBe(true)
  })

  // Spec: FR-134, RW-6, RW-7, IC-108, IC-140, IO-8, T-352, FN-5, DX-2
  test('DFC-1481: IC-108 copies and IC-140 writes the same Markdown, named <name>_delay-diagnostics_<status date>.md with the IO-8 media type', async () => {
    test.setTimeout(120_000)
    await openByDrop(page, ERP, readSample(ERP))
    const project = (await readDoc(page)).scheduleData.project
    await press(page, 'IC-107')
    await page.waitForSelector(icon('IC-108'), { timeout: 15_000 })
    const before = await clipLength(page)
    await press(page, 'IC-108')
    await expect.poll(() => clipLength(page), { message: 'IC-108 copies', timeout: 15_000 }).toBeGreaterThan(before)
    const copied = (await clipFrom(page, before)).map((one) => one.text ?? '').join('')
    const saved = (await savedFiles(page)).length
    await press(page, 'IC-140')
    await expect.poll(async () => (await savedFiles(page)).length, { message: 'IC-140 writes', timeout: 15_000 }).toBe(saved + 1)
    const written = (await savedFiles(page))[saved]!
    const options = await page.evaluate(() => (window as any).__pressPickerOptions.at(-1))
    // Why: RW-6 writes the time the text was made; copy and file are made seconds apart, so only clock digits may differ.
    const unclocked = (text: string): string => text.replace(/\r\n/g, '\n').replace(/\d{1,2}:\d{2}(:\d{2})?/g, 'T')
    expect(copied.length, 'premise: IC-108 copied text').toBeGreaterThan(20)
    expect(unclocked(written.text), 'RW-6: the file holds the copied Markdown string').toBe(unclocked(copied))
    const body = cleanedName(String(project['title'] ?? ''))
    const status = String(project['statusDate'] ?? '').slice(0, 10)
    expect(status, 'premise: the sample has a status date').toMatch(/^\d{4}-\d{2}-\d{2}$/)
    expect(written.name, 'RW-7: the suggested name').toBe((body === '' ? '' : body + '_') + 'delay-diagnostics_' + status + '.md')
    expect(JSON.stringify(options?.types ?? null), 'RW-7: the chooser is handed the IO-8 media type').toContain('text/x-grs-markdown')
  })
})

test.describe('B7 -- opening files and the new-document question', () => {
  let page: Page
  let base: GrsDocument

  const shownNow = (): Promise<string> =>
    page.evaluate((selectors: string[]) => selectors.map((one) => document.querySelector(one)?.textContent ?? '').join(' | '), [NOTIFICATIONS, IMPORT_REPORT])
  const dismissAll = async (): Promise<void> => {
    for (let i = 0; i < 12; i++) {
      const buttons = page.locator(`${NOTIFICATIONS} button[data-notification], ${IMPORT_REPORT} button`)
      if ((await buttons.count()) === 0) break
      await buttons.first().click()
      await settle(page)
    }
  }
  // Spec: IC-1, OP-3, OP-4
  const openFile = async (name: string, text: string): Promise<void> => {
    await page.evaluate((given) => void ((window as any).__grsNextOpen = given), { name, text })
    await press(page, 'IC-1')
    // Why: an MSPDI open shows U-72 before U-56 (OP-24), and QN-22 may come before QN-5 (OP-4).
    await passImportLimitations(page)
    await page.waitForSelector(OPEN_AS, { timeout: 1_500 }).catch(() => undefined)
    if (await page.locator(OPEN_AS).count()) {
      await page.click(icon('IC-71', OPEN_AS))
      await page.waitForFunction((s) => document.querySelector(s.open) === null || document.querySelector(s.confirm) !== null, { open: OPEN_AS, confirm: CONFIRM })
    }
    await proceedThroughQuestions(page)
    await settle(page)
  }
  const newDocument = async (): Promise<void> => {
    await page.mouse.move(VIEWPORT.width / 2, VIEWPORT.height / 2)
    await page.keyboard.press('n')
    await settle(page)
    if (await page.locator(CONFIRM).count()) await answerConfirmation(page, 'proceed')
  }

  test.beforeAll(async ({ browser }) => {
    test.setTimeout(120_000)
    page = await browser.newPage({ viewport: VIEWPORT, locale: 'en-US' })
    await openApp(page)
    await enableAgentApi(page)
    // Why: the empty document (SK-25) gives a small conforming GRS JSON to build the cases on.
    await newDocument()
    base = JSON.parse((await writeOut(page, 'IO-2')).text) as GrsDocument
  })

  test.afterAll(async () => {
    await page.close()
  })

  // Spec: FR-076, T-233, RS-51, U-62, OP-6, IV-10, FR-023, FR-095, QN-5, SK-25, SK-11
  test('DFC-2166: items 3-5 -- clamped settings give one RS-51 count line in the Import Report Dialog, a finish-before-start file is refused with IV-10 and its next step, N asks only after an edit', async () => {
    test.setTimeout(150_000)
    const group = String(base.scheduleData.taskGroups[0]!['id'])
    const style = { taskShape: 'rectangle', fill: { color: { type: 'theme' } }, stroke: { color: { type: 'theme' }, widthPx: 1 } }
    const taskOf = (start: string, finish: string): Record<string, unknown> => ({ uid: 1, name: 'Press task', start, finish, grs: { style, taskGroupId: group } })
    const failures: string[] = []

    await dismissAll()
    const clamped = structuredClone(base) as any
    clamped.scheduleData.tasks = [taskOf('2026-04-06T08:00:00', '2026-04-10T17:00:00')]
    clamped.scheduleData.highestIssuedUid = 10
    clamped.documentSettings.dayWidthPx = 5000
    clamped.documentSettings.taskGroupPanelWidthPx = 10
    clamped.scheduleData.project.title = 'Press clamped settings'
    await openFile('press-b7-clamped.json', JSON.stringify(clamped))
    expect((await readDoc(page)).scheduleData.project['title'], 'premise: the file is opened').toBe('Press clamped settings')
    const rs51 = reasonWords('reasons', 'RS-51').text
    const report = await page.evaluate(
      (given: { selector: string; words: string[] }) => {
        const root = document.querySelector(given.selector)
        if (root === null) return { lines: [] as string[], all: '' }
        const lines = [...root.querySelectorAll('*')]
          .filter((e) => given.words.some((w) => (e.textContent ?? '').includes(w)) && ![...e.children].some((child) => given.words.some((w) => (child.textContent ?? '').includes(w))))
          // Why: since the head marks (CR-915) the words sit in a mark-and-words holder; the count stands beside it in the line.
          .map((e) => ((e.closest('[data-report-reason]') ?? e.parentElement)?.textContent ?? '').replace(/\s+/g, ' ').trim())
        return { lines, all: (root.textContent ?? '').replace(/\s+/g, ' ') }
      },
      { selector: IMPORT_REPORT, words: [rs51.en, rs51.ja] },
    )
    const notifications = await page.evaluate((s) => document.querySelector(s)?.textContent ?? '', NOTIFICATIONS)
    test.info().annotations.push({ type: 'measured item 3', description: JSON.stringify({ report, notifications: notifications.slice(0, 300) }) })
    if (report.lines.length !== 1) failures.push('item 3: U-62 holds ' + report.lines.length + ' RS-51 lines, want 1: ' + report.all.slice(0, 300))
    else if (!/(^|\D)2(\D|$)/.test(report.lines[0]!)) failures.push('item 3: the RS-51 line carries no count 2: ' + report.lines[0])
    if (notifications.includes(rs51.en) || notifications.includes(rs51.ja)) failures.push('item 3: RS-51 stands in the Notification Area')
    await dismissAll()

    const backwards = structuredClone(base) as any
    backwards.scheduleData.tasks = [taskOf('2026-04-10T08:00:00', '2026-04-06T17:00:00')]
    backwards.scheduleData.highestIssuedUid = 10
    backwards.scheduleData.project.title = 'Press backwards task'
    await openFile('press-b7-backwards.json', JSON.stringify(backwards))
    const iv10 = reasonWords('invariants', 'IV-10')
    let told = ''
    await expect
      .poll(async () => (told = await shownNow()), { timeout: 5_000 })
      .toContain(iv10.text.en)
      .catch(() => undefined)
    test.info().annotations.push({ type: 'measured item 4', description: told.slice(0, 300) })
    if ((await readDoc(page)).scheduleData.project['title'] === 'Press backwards task') failures.push('item 4: the finish-before-start file was opened')
    if (!told.includes(iv10.text.en)) failures.push('item 4: IV-10 is not told; shown: ' + told.slice(0, 200))
    if (!told.includes(iv10.nextStep!.en)) failures.push('item 4: the IV-10 next step is not told')
    await dismissAll()

    await page.mouse.move(VIEWPORT.width / 2, VIEWPORT.height / 2)
    const writtenBefore = (await savedFiles(page)).length
    await page.keyboard.press('Control+s')
    await settle(page)
    if (await page.locator('[data-role="Save As Dialog"]').count()) {
      await page.click('[data-role="Save As Dialog"] [data-format="IO-2"]')
      await settle(page)
    }
    expect((await savedFiles(page)).length, 'premise: Ctrl+S wrote the file').toBeGreaterThan(writtenBefore)
    await page.mouse.move(VIEWPORT.width / 2, VIEWPORT.height / 2)
    await page.keyboard.press('n')
    await settle(page)
    const askedAfterSave = (await page.locator('[data-role="Confirmation Message"]').count()) > 0
    if (askedAfterSave) {
      failures.push('item 5: N right after a save asks QN-5')
      await answerConfirmation(page, 'proceed')
    }
    if ((await readDoc(page)).scheduleData.project['title'] === 'Press clamped settings') failures.push('item 5: N right after a save did not start a new document')
    const edited = await apply(page, [{ type: 'editProject', set: { title: 'Press unsaved edit' } }])
    expect(edited.isAccepted, 'premise: an edit is made').toBe(true)
    await page.mouse.move(VIEWPORT.width / 2, VIEWPORT.height / 2)
    await page.keyboard.press('n')
    await settle(page)
    const askedAfterEdit = (await page.locator('[data-role="Confirmation Message"]').count()) > 0
    if (!askedAfterEdit) failures.push('item 5: N after an edit does not ask QN-5')
    else await answerConfirmation(page, 'cancel')
    if ((await readDoc(page)).scheduleData.project['title'] !== 'Press unsaved edit') failures.push('item 5: the edited document did not stay after cancel')
    expect(failures, 'FR-076 / U-62 / IV-10 / QN-5').toEqual([])
  })

  // Spec: IMPS-420, IMPS-421, FR-011, FR-054, JDG-1979
  test('DFC-2454: an MSPDI task with ActualDuration and no Stop gets stop at the earliest instant -- 4 h from 08:00 is 12:00, 8 h is 17:00 the same day', async () => {
    test.setTimeout(90_000)
    const mspdi = (actualDuration: string): string =>
      [
        '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',
        '<Project xmlns="http://schemas.microsoft.com/project">',
        '<SaveVersion>12</SaveVersion>',
        '<Name>Press stop</Name>',
        '<StartDate>2026-01-05T08:00:00</StartDate>',
        '<MinutesPerDay>480</MinutesPerDay>',
        '<CalendarUID>1</CalendarUID>',
        '<Calendars><Calendar><UID>1</UID><Name>Standard</Name><IsBaseCalendar>1</IsBaseCalendar><WeekDays>' +
          [1, 2, 3, 4, 5, 6, 7]
            .map((day) =>
              day === 1 || day === 7
                ? `<WeekDay><DayType>${day}</DayType><DayWorking>0</DayWorking></WeekDay>`
                : `<WeekDay><DayType>${day}</DayType><DayWorking>1</DayWorking><WorkingTimes><WorkingTime><FromTime>08:00:00</FromTime><ToTime>12:00:00</ToTime></WorkingTime><WorkingTime><FromTime>13:00:00</FromTime><ToTime>17:00:00</ToTime></WorkingTime></WorkingTimes></WeekDay>`,
            )
            .join('') +
          '</WeekDays></Calendar></Calendars>',
        '<Tasks><Task><UID>1</UID><ID>1</ID><Name>Stop task</Name><OutlineNumber>1</OutlineNumber><OutlineLevel>1</OutlineLevel>' +
          '<Start>2026-01-05T08:00:00</Start><Finish>2026-01-16T17:00:00</Finish><Duration>PT80H0M0S</Duration><DurationFormat>7</DurationFormat>' +
          `<ActualStart>2026-01-07T08:00:00</ActualStart><ActualDuration>${actualDuration}</ActualDuration><PercentComplete>50</PercentComplete>` +
          '<Milestone>0</Milestone><Summary>0</Summary></Task></Tasks>',
        '</Project>',
      ].join('\n')
    const stops: Record<string, unknown> = {}
    for (const [duration, label] of [
      ['PT4H0M0S', '240'],
      ['PT8H0M0S', '480'],
    ] as const) {
      await openFile('press-b7-stop-' + label + '.xml', mspdi(duration))
      const task = (await readDoc(page)).scheduleData.tasks.find((one) => one['uid'] === 1)
      stops[label] = task?.['actualStop'] ?? null
      await dismissAll()
    }
    expect(stops, 'IMPS-421: the earliest instant -- 12:00 (not 13:00) and 17:00 (not the next day 08:00)').toEqual({ '240': '2026-01-07T12:00:00', '480': '2026-01-07T17:00:00' })
  })
})

test.describe('B7 -- the palette toggles and the picture copy without a clipboard', () => {
  // Spec: T-036, IC-50, IC-75, IC-76, IO-6, RS-3, T-233, LM-14
  test('DFC-3860: IC-50, IC-75 and IC-76 each turn on and back off on one entrance; without a clipboard IC-3 tells RS-3', async ({ browser }) => {
    test.setTimeout(150_000)
    const failures: string[] = []
    const page = await browser.newPage({ viewport: VIEWPORT, locale: 'en-US' })
    await openApp(page)
    const paletteState = (): Promise<{ icons: number; height: number }> =>
      page.evaluate((selector) => {
        const palette = document.querySelector(selector)
        return { icons: palette === null ? -1 : palette.querySelectorAll('[data-icon]').length, height: palette === null ? -1 : Math.round(palette.getBoundingClientRect().height) }
      }, PALETTE)
    const start = await paletteState()
    expect(start.icons, 'premise: the Command Palette is shown').toBeGreaterThan(0)
    const toggles: Record<string, unknown> = {}
    for (const entry of ['IC-50', 'IC-76', 'IC-75']) {
      const before = await paletteState()
      const clipBefore = await clipLength(page)
      await press(page, entry)
      const turned = await paletteState()
      const pressedOn = await page.evaluate((selector) => {
        const e = document.querySelector(selector)
        return e === null ? null : (e.getAttribute('aria-pressed') ?? e.getAttribute('data-pressed') ?? e.closest('[aria-pressed]')?.getAttribute('aria-pressed') ?? null)
      }, icon(entry))
      // Why: IC-75 minimizes the palette; its restoring entrance stays at the grip (IC-75 is drawn there).
      await press(page, entry)
      const back = await paletteState()
      const copied = (await clipLength(page)) > clipBefore
      toggles[entry] = { before, turned, pressedOn, back, copied }
      const changed = entry === 'IC-75' ? turned.height !== before.height : entry === 'IC-50' ? turned.icons !== before.icons : pressedOn === 'true' || copied
      if (!changed) failures.push(entry + ': the first press changed nothing on the screen')
      if (back.icons !== before.icons || back.height !== before.height) failures.push(entry + ': the second press did not turn it back')
      if (entry === 'IC-76' && !copied) failures.push('IC-76: stopping the record handed nothing to the clipboard (CHN-9)')
    }
    test.info().annotations.push({ type: 'measured toggles', description: JSON.stringify(toggles) })
    await page.close()

    const bare = await browser.newPage({ viewport: VIEWPORT, locale: 'en-US' })
    await openApp(bare, [NO_CLIPBOARD_STUB])
    expect(await bare.evaluate(() => typeof navigator.clipboard), 'premise: no clipboard on this host').toBe('undefined')
    await press(bare, 'IC-3')
    const rs3 = reasonWords('reasons', 'RS-3')
    let told = ''
    await expect
      .poll(async () => (told = (await bare.evaluate((s) => document.querySelector(s)?.textContent ?? '', NOTIFICATIONS)) ?? ''), { timeout: 10_000 })
      .toContain(rs3.text.en)
      .catch(() => undefined)
    test.info().annotations.push({ type: 'measured IO-6', description: told.slice(0, 300) })
    if (!told.includes(rs3.text.en)) failures.push('IO-6: no RS-3 told without a clipboard; shown: ' + told.slice(0, 200))
    await bare.close()
    expect(failures, 'T-036 / IO-6 / RS-3').toEqual([])
  })
})
