// CR-909 / FR-383, SCN-158 .. SCN-162 (stage 2): on the shipped build, each name's drawn glyph box crosses no other task.

import { expect, test, type Browser, type Page } from '@playwright/test'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { ScheduleData } from '../../src/entity/document-model/schedule/schedule'
import { dayText, DEFAULT_DAY_WIDTH, scheduleOf, SHOWN, SWEEP_SCENES, SWEEP_VIEWS, ZOOMS, type SceneTask, type SweepScene } from '../contract/cr-909-scenes'
import { scenarioDocument } from '../use-case/uc-scenario-document'
import { enableAgentApi, figureBox, launch, openByDrop, press, VIEWPORT } from '../use-case/uc-harness'
import { applied, PINNED_NOW } from './manual-scenarios-stage'
import { CLEARING_UP_MS, DRAWN_SVG, launchReferenceBrowser } from './live-app'

const SHIPPED_BUILD = join(process.cwd(), 'dist', 'index.html')
const OWNER_CASE = readFileSync(join(process.cwd(), 'tests', 'fixtures', 'cr-909-owner-case.json'), 'utf8')
// Why: a run on another font checks the mechanics only; IMPS-2098 promises nothing there, so it never stands for the pass.
const IS_ANY_FONT = process.env['GRS_CR909_ANY_FONT'] === '1'
// Spec: IMPS-2098, S-246
const MEASURED_FONTS = ['Yu Gothic UI', 'Yu Gothic'] as const
// Why: the crossings CR-910 is to clear, as the shipped build draws them today; set both to [] when its code lands.
const KNOWN_PULLED: readonly string[] = [
  "pulled name | left edge inside, scene 2 at 15px/day: task 7's name over task 2's label",
  "pulled name | left edge inside, scene 2 at 15px/day: task 2's name over task 7's marker",
  "pulled name | left edge inside, scene 2 at 15px/day: task 2's name over task 7's label",
]
const KNOWN_LOWERED: readonly string[] = [
  "lowered actual | the default toggles, scene 97 at 15px/day: task 4's name over task 5's actual",
  "lowered actual | the default toggles, scene 392 at 15px/day: task 5's name over task 2's actual",
  "lowered actual | random toggles, scene 392 at 15px/day: task 5's name over task 2's actual",
  "lowered actual | left edge inside, scene 392 at 15px/day: task 5's name over task 2's actual",
]
const SWEEP_BATCH = 25
const SWEEP_MS = 15 * 60_000
const DROP_FRAMES = 120
// Spec: IC-3, IO-6
const COPY_PICTURE = 'IC-3'
// Why: the copy paints a PNG first; a fresh page's first paint has taken past the 5 s default (measured on f479cc08).
const COPY_MS = 15_000
const OWNER_ZOOMS = Array.from({ length: 29 }, (_, at) => Math.round(DEFAULT_DAY_WIDTH * 1.1 ** (at - 14) * 1000) / 1000)

type Kind = 'plain' | 'lowered actual' | 'pulled name'

interface Hit {
  readonly nameUid: number
  readonly otherUid: number
  readonly part: string
  readonly kind: Kind
}

interface Sheet {
  readonly what: string
  readonly text: string
  readonly lowered: readonly number[]
}

// Spec: FR-383
// Why: runs in the page; a stroke keeps half its width each side, a text is its glyph box; pulled on either side (IMPS-2102).
/** @purity semi-pure-mutable */
function hitsOnPage(given: { readonly svg: string | null; readonly selector: string; readonly lowered: readonly number[] }): Hit[] {
  const SLACK_PX = 0.5
  const PARTS = new Set(['label', 'oc2-label', 'plan', 'actual', 'dummies', 'marker', 'deadline'])
  const holder = given.svg === null ? null : document.createElement('div')
  if (holder !== null) {
    holder.style.cssText = 'position:absolute;left:0;top:0;'
    holder.innerHTML = given.svg ?? ''
    document.body.appendChild(holder)
  }
  const root = holder === null ? document.querySelector(given.selector) : holder.firstElementChild
  if (root === null) throw new Error(`no picture at ${given.selector}`)
  const pulled = new Set<number>()
  const boxes: { uid: number; part: string; x0: number; x1: number; y0: number; y1: number }[] = []
  for (const figure of Array.from(root.querySelectorAll('[data-figure^="task-"]'))) {
    const key = /^task-(\d+)-(.+)$/.exec(figure.getAttribute('data-figure') ?? '')
    if (key === null) continue
    const [, uidText, part = ''] = key
    if (part === 'pulled-mark') pulled.add(Number(uidText))
    if (!PARTS.has(part) || figure.closest('defs,mask,clipPath') !== null) continue
    const leaves = figure.tagName === 'g' ? Array.from(figure.querySelectorAll('*')).filter((one) => !['g', 'title', 'tspan'].includes(one.tagName)) : [figure]
    for (const leaf of leaves) {
      const style = getComputedStyle(leaf)
      const rect = leaf.getBoundingClientRect()
      if (style.visibility === 'hidden' || style.display === 'none' || (rect.width === 0 && rect.height === 0)) continue
      const local = (leaf as SVGGraphicsElement).getBBox().width
      const scale = rect.width > 0 && local > 0 ? rect.width / local : 1
      const half = leaf.tagName === 'text' || style.stroke === 'none' ? 0 : (parseFloat(style.strokeWidth) * scale) / 2
      boxes.push({ uid: Number(uidText), part, x0: rect.left - half, x1: rect.right + half, y0: rect.top - half, y1: rect.bottom + half })
    }
  }
  holder?.remove()
  const hits: Hit[] = []
  for (const name of boxes.filter((one) => one.part === 'label')) {
    for (const other of boxes) {
      if (other.uid === name.uid) continue
      if (Math.min(name.x1, other.x1) - Math.max(name.x0, other.x0) <= SLACK_PX || Math.min(name.y1, other.y1) - Math.max(name.y0, other.y0) <= SLACK_PX) continue
      const isPulled = pulled.has(name.uid) || (pulled.has(other.uid) && ['label', 'oc2-label', 'marker'].includes(other.part))
      const kind = isPulled ? 'pulled name' : other.part === 'actual' && given.lowered.includes(other.uid) ? 'lowered actual' : 'plain'
      if (!hits.some((one) => one.nameUid === name.uid && one.otherUid === other.uid && one.part === other.part)) hits.push({ nameUid: name.uid, otherUid: other.uid, part: other.part, kind })
    }
  }
  return hits
}

// Spec: IMPS-2098, S-246
// Why: a font the machine lacks falls back, so a width equal over two different fallbacks means the font itself drew.
/** @purity semi-pure-mutable */
function firstMeasuredFontOnPage(fonts: readonly string[]): string | null {
  const pen = document.createElement('canvas').getContext('2d') as CanvasRenderingContext2D
  const widthIn = (family: string): number => {
    pen.font = `16px ${family}`
    return pen.measureText('テストと準備 Change Communication').width
  }
  for (const font of fonts) {
    const overMono = widthIn(`"${font}", monospace`)
    const overSerif = widthIn(`"${font}", serif`)
    if (overMono === overSerif && (overMono !== widthIn('monospace') || overSerif !== widthIn('serif'))) return font
  }
  return null
}

// Why: runs in the page. One drop per sheet -- the shipped open road (OP-19) -- then two frames, then the measure.
/** @purity semi-pure-mutable */
async function sheetsOnPage(given: { readonly batch: readonly Sheet[]; readonly selector: string; readonly picture: 'screen' | 'export'; readonly frames: number }) {
  const api = (window as any).grSchedulerAgentApi
  const measure = (window as any).__grsHitsOnPage as typeof hitsOnPage
  const frame = (): Promise<void> => new Promise<void>((done) => requestAnimationFrame(() => done()))
  const out: { what: string; isOpened: boolean; hits: Hit[] }[] = []
  for (const sheet of given.batch) {
    const transfer = new DataTransfer()
    transfer.items.add(new File([sheet.text], 'sheet.json'))
    const target = document.querySelector('[data-role="Schedule Canvas"]') as Element
    for (const type of ['dragenter', 'dragover', 'drop']) target.dispatchEvent(new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer: transfer }))
    let isOpened = false
    for (let wait = 0; wait < given.frames && !isOpened; wait += 1) {
      await frame()
      ;(document.querySelector('[data-role="Confirmation"] [data-confirmation-answer="proceed"]') as HTMLElement | null)?.click()
      isOpened = api.readDocument().scheduleData.project.title === sheet.what
    }
    await frame()
    await frame()
    const svg = given.picture === 'screen' ? null : (api.exportSvg() as { value?: string }).value ?? ''
    out.push({ what: sheet.what, isOpened, hits: measure({ svg, selector: given.selector, lowered: sheet.lowered }) })
  }
  return out
}

const told = (what: string, hit: Hit): string => `${hit.kind} | ${what}: task ${hit.nameUid}'s name over task ${hit.otherUid}'s ${hit.part}`
const plainOf = (found: readonly string[]): readonly string[] => found.filter((one) => one.startsWith('plain'))
const kindOf = (found: readonly string[], kind: Kind): readonly string[] => found.filter((one) => one.startsWith(kind))

let browser: Browser | null = null
let page: Page | null = null
let drawnFont: string | null = null

test.beforeAll(async () => {
  if (!existsSync(SHIPPED_BUILD)) throw new Error('the shipped build this file measures is not there; run `npm run build` first (dist/index.html)')
  browser = await launchReferenceBrowser()
  page = await browser.newPage({ viewport: VIEWPORT })
  await page.clock.setFixedTime(PINNED_NOW)
  await launch(page)
  await enableAgentApi(page)
  drawnFont = await page.evaluate(firstMeasuredFontOnPage, MEASURED_FONTS)
  await page.evaluate(`window.__grsHitsOnPage = ${hitsOnPage.toString()}`)
})

test.afterAll(async () => {
  test.setTimeout(CLEARING_UP_MS)
  await browser?.close()
})

test.beforeEach(() => {
  // Spec: IMPS-2098
  test.skip(drawnFont === null && !IS_ANY_FONT, 'neither Yu Gothic UI nor Yu Gothic is on this machine: IMPS-2098 holds only there, so this case was not run')
  test.info().annotations.push({ type: 'font', description: drawnFont ?? 'GRS_CR909_ANY_FONT=1: another font, the mechanics only' })
})

const live = (): Page => {
  if (page === null) throw new Error('the page of this file was not opened')
  return page
}

// Why: a beta day runs from its 08:00 (JDG-3342), so the scene's midnights move there; the title names the sheet.
const textOf = (what: string, schedule: ScheduleData, over: Readonly<Record<string, unknown>>, leftEdgeDay: string): string => {
  const canvas: Record<string, boolean> = {}
  for (const [key, value] of Object.entries(over)) if (key.startsWith(SHOWN)) canvas[key.slice(SHOWN.length)] = value as boolean
  const tasks = JSON.parse(JSON.stringify(schedule.tasks).replace(/T00:00:00/g, 'T08:00:00')) as Record<string, any>[]
  return scenarioDocument({
    groups: ['g'],
    tasks: [],
    leftEdgeDay,
    dayWidthPx: (over['dayWidthPx'] as number | undefined) ?? DEFAULT_DAY_WIDTH,
    canvas,
    extra: (scheduleData, groupIdOf) => {
      scheduleData['project'] = { ...scheduleData['project'], title: what }
      scheduleData['tasks'] = tasks.map((task, at) => ({ ...task, siblingIndex: at, grs: { ...task['grs'], taskGroupId: groupIdOf('g') } }))
    },
  })
}

// Spec: OC-6
// Why: a lowered actual is told apart only where it runs past its plan end, the crossing OC-6 leaves; any other is plain.
const loweredOf = (schedule: ScheduleData): number[] =>
  (schedule.tasks ?? [])
    .filter((task: any) => ['arrow', 'dumbbell'].includes(task.grs.style.taskShape) && (task.stop ?? task.actualFinish ?? '') > task.finish)
    .map((task) => task.uid)

const sweepSheets = (view: (scene: SweepScene) => Readonly<Record<string, unknown>>, zooms: readonly number[], viewName: string, leftEdgeDay = dayText(-5)): Sheet[] =>
  SWEEP_SCENES.flatMap((scene) =>
    zooms.map((dayWidthPx) => {
      const what = `${viewName}, scene ${scene.number} at ${dayWidthPx}px/day`
      return { what, text: textOf(what, scene.schedule, { ...view(scene), dayWidthPx }, leftEdgeDay), lowered: loweredOf(scene.schedule) }
    }),
  )

const ownerSheet = (dayWidthPx: number): Sheet => {
  const what = `the owner's document at ${dayWidthPx}px/day`
  const document = JSON.parse(OWNER_CASE) as { documentSettings: Record<string, unknown>; scheduleData: { project: Record<string, unknown>; taskGroups: { id: string }[] } }
  document.documentSettings['dayWidthPx'] = dayWidthPx
  document.documentSettings['scrollPosition'] = {
    type: 'fixed',
    leftEdgeDay: '2027-02-01',
    leftEdgeDayOffsetPercent: 0,
    topEdgeTaskGroupId: document.scheduleData.taskGroups[0]?.id,
    topEdgeTaskGroupOffsetPercent: 0,
  }
  document.scheduleData.project['title'] = what
  return { what, text: JSON.stringify(document), lowered: [] }
}

/** @purity non-pure */
async function sweptHits(sheets: readonly Sheet[], picture: 'screen' | 'export'): Promise<string[]> {
  const found: string[] = []
  for (let from = 0; from < sheets.length; from += SWEEP_BATCH) {
    const batch = sheets.slice(from, from + SWEEP_BATCH)
    const answers = await live().evaluate(sheetsOnPage, { batch, selector: DRAWN_SVG, picture, frames: DROP_FRAMES })
    for (const answer of answers) {
      expect(answer.isOpened, `premise: ${answer.what} opened within ${DROP_FRAMES} frames`).toBe(true)
      found.push(...answer.hits.map((hit) => told(answer.what, hit)))
    }
  }
  return found
}

const memo = new Map<string, Promise<string[]>>()
const sweptOnce = (key: string, sheets: () => readonly Sheet[], picture: 'screen' | 'export'): Promise<string[]> => {
  const known = memo.get(key)
  if (known !== undefined) return known
  const started = sweptHits(sheets(), picture)
  memo.set(key, started)
  return started
}

/** @purity non-pure */
async function screenHits(what: string, lowered: readonly number[] = []): Promise<string[]> {
  const hits = await live().evaluate(hitsOnPage, { svg: null, selector: DRAWN_SVG, lowered })
  return hits.map((hit) => told(what, hit))
}

/** @purity non-pure */
async function exportedSvg(): Promise<string> {
  const outcome = await live().evaluate(() => (window as any).grSchedulerAgentApi.exportSvg() as { isAccepted: boolean; value?: string })
  if (!outcome.isAccepted || outcome.value === undefined) throw new Error('exportSvg was refused')
  return outcome.value
}

// Spec: FR-025, IO-4, IO-6, IMPS-2101
// Why: runs in the page; the PNG against the SVG painted at its size, pixel by pixel; the copy caught at clipboard.write.
/** @purity semi-pure-mutable */
async function picturesOnPage(svg: string): Promise<{ readonly pngSize: string; readonly differingPixels: number; readonly isCopySame: boolean }> {
  const api = (window as any).grSchedulerAgentApi
  const png = (await api.exportPng()) as { isAccepted: boolean; value?: Uint8Array }
  if (!png.isAccepted || png.value === undefined) throw new Error('exportPng was refused')
  const bytes = png.value
  const decoded = await createImageBitmap(new Blob([new Uint8Array(bytes)], { type: 'image/png' }))
  const paint = (source: CanvasImageSource): Uint8ClampedArray => {
    const canvas = document.createElement('canvas')
    canvas.width = decoded.width
    canvas.height = decoded.height
    const pen = canvas.getContext('2d') as CanvasRenderingContext2D
    pen.drawImage(source, 0, 0, decoded.width, decoded.height)
    return pen.getImageData(0, 0, decoded.width, decoded.height).data
  }
  const image = new Image()
  image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
  await image.decode()
  const fromPng = paint(decoded)
  const fromSvg = paint(image)
  let differingPixels = 0
  for (let at = 0; at < fromPng.length; at += 4) {
    if (fromPng[at] !== fromSvg[at] || fromPng[at + 1] !== fromSvg[at + 1] || fromPng[at + 2] !== fromSvg[at + 2] || fromPng[at + 3] !== fromSvg[at + 3]) differingPixels += 1
  }
  const copied = (window as any).__grsCopied as Uint8Array | undefined
  const isCopySame = copied !== undefined && copied.length === bytes.length && copied.every((one, at) => one === bytes[at])
  return { pngSize: `${decoded.width}x${decoded.height}`, differingPixels, isCopySame }
}

/** @purity non-pure */
async function copiedPicture(): Promise<void> {
  await live().evaluate(() => {
    const board = navigator.clipboard as unknown as { write: (items: ClipboardItem[]) => Promise<void> }
    ;(window as any).__grsCopied = undefined
    board.write = async (items) => {
      const blob = await items[0]?.getType('image/png')
      ;(window as any).__grsCopied = blob === undefined ? undefined : new Uint8Array(await blob.arrayBuffer())
    }
  })
  await press(live(), COPY_PICTURE)
  await expect.poll(() => live().evaluate(() => (window as any).__grsCopied !== undefined), { message: 'premise: IC-3 wrote a picture to the clipboard', timeout: COPY_MS }).toBe(true)
}

test.describe('SCN-158 (stage 2) -- seven tasks in one Task Group, drawn by the shipped build', () => {
  // Spec: FR-383, IMPS-2098, IMPS-2099, IMPS-2100
  for (const [viewName, view, zooms] of SWEEP_VIEWS) {
    test(`FR-383 / IMPS-2099: ${viewName} -- no drawn name crosses another task's name, label, shape, marker, dummy or deadline`, async () => {
      test.setTimeout(SWEEP_MS)
      const found = await sweptOnce(viewName, () => sweepSheets(view, zooms, viewName), 'screen')
      test.info().annotations.push({ type: 'known (CR-910)', description: `${kindOf(found, 'lowered actual').length} over a lowered actual` })
      expect(plainOf(found)).toEqual([])
    })
  }

  const edgeSheets = (): Sheet[] => sweepSheets((scene) => scene.toggles, [DEFAULT_DAY_WIDTH * 4], 'left edge inside', dayText(12))

  // Spec: IMPS-2101, FR-383, FR-080
  test('IMPS-2101: with the left edge inside the scenes, no name of the exported picture crosses, the pulled ones aside', async () => {
    test.setTimeout(SWEEP_MS)
    expect(plainOf(await sweptOnce('edge', edgeSheets, 'export'))).toEqual([])
  })

  const screenSweeps = async (): Promise<string[]> => {
    const found: string[] = []
    for (const [viewName, view, zooms] of SWEEP_VIEWS) found.push(...(await sweptOnce(viewName, () => sweepSheets(view, zooms, viewName), 'screen')))
    return found
  }

  // Why: the pulled names IMPS-2039 leaves over a task that runs past the edge, as stage 1 finds them. CR-910 empties the list.
  // Spec: IMPS-2102, IMPS-2039, FR-383
  test('IMPS-2102: the names pulled to the left edge cross only what CR-910 is to clear', async () => {
    test.setTimeout(SWEEP_MS)
    expect(kindOf(await sweptOnce('edge', edgeSheets, 'export'), 'pulled name')).toEqual(KNOWN_PULLED)
  })

  // Why: OC-6 counts a lowered actual across not at all, so one past its plan end lies under the next name. CR-910 empties it.
  // Spec: FR-383, OC-6
  test('FR-383 / OC-6: the drawn names cross only the lowered actuals CR-910 is to clear', async () => {
    test.setTimeout(SWEEP_MS)
    const found = [...(await screenSweeps()), ...(await sweptOnce('edge', edgeSheets, 'export'))]
    expect(kindOf(found, 'lowered actual')).toEqual(KNOWN_LOWERED)
  })
})

const UNSTARTED: readonly SceneTask[] = [
  { uid: 1, name: '基本設計レビュー', start: '2026-04-10', finish: '2026-04-14', shape: 'rectangle' },
  { uid: 2, name: '詳細設計', start: '2026-04-17', finish: '2026-04-24', shape: 'rectangle' },
  { uid: 3, name: '結合試験準備', start: '2026-04-27', finish: '2026-04-30', shape: 'rectangle' },
  { uid: 4, name: '受入試験', start: '2026-05-04', finish: '2026-05-07', shape: 'rectangle' },
]
const LONG_ENGLISH: readonly SceneTask[] = [
  { uid: 1, name: 'Change Communication - FY2027 H1', start: '2026-04-11', finish: '2026-04-13', shape: 'rectangle' },
  { uid: 2, name: 'Reconciliation Rules Design', start: '2026-04-23', finish: '2026-04-27', shape: 'rectangle' },
  { uid: 3, name: 'Program Management', start: '2026-04-29', finish: '2026-04-29', shape: 'milestone' },
  { uid: 4, name: 'SEO Keyword Mapping', start: '2026-05-08', finish: '2026-05-09', shape: 'rectangle' },
]

/** @purity non-pure */
async function openScene(what: string, tasks: readonly SceneTask[], dayWidthPx: number): Promise<void> {
  await openByDrop(live(), 'scene.json', textOf(what, scheduleOf(tasks), { dayWidthPx }, '2026-04-08'))
  await expect.poll(() => live().evaluate(() => (window as any).grSchedulerAgentApi.readDocument().scheduleData.project.title), { message: `premise: ${what} opened` }).toBe(what)
}

/** @purity non-pure */
async function actualHidden(): Promise<void> {
  await applied(live(), [{ type: 'editDocumentSettings', set: { scheduleCanvasElements: { isActualBarVisible: false } } }], 'S-228 is switched off')
}

test.describe('SCN-159 .. SCN-161 (stage 2) -- the scenes BGQA78 drew, drawn by the shipped build', () => {
  // Spec: FR-383, FR-003, FR-049, IMPS-2099, OC-1
  for (const dayWidthPx of ZOOMS) {
    test(`SCN-159: at ${dayWidthPx}px/day, switching S-228 off puts the review name right of its plan, clear of the next task`, async () => {
      const what = `the unstarted tasks at ${dayWidthPx}px/day`
      await openScene(what, UNSTARTED, dayWidthPx)
      expect(await screenHits(`${what}, actual shown`)).toEqual([])
      await actualHidden()
      expect(await screenHits(`${what}, S-228 off`)).toEqual([])
      const name = await figureBox(live(), 'task-1-label')
      const plan = await figureBox(live(), 'task-1-plan')
      expect(name !== null && plan !== null && name.x >= plan.x + plan.w, `the review name ${JSON.stringify(name)} stands right of its plan ${JSON.stringify(plan)}`).toBe(true)
    })
  }

  // Spec: FR-383, FR-093, IMPS-2098
  for (const dayWidthPx of ZOOMS) {
    test(`SCN-160: at ${dayWidthPx}px/day, the long English name keeps clear of the next bar and name in its stack`, async () => {
      const what = `the long English name at ${dayWidthPx}px/day`
      await openScene(what, LONG_ENGLISH, dayWidthPx)
      expect(await screenHits(what)).toEqual([])
    })
  }

  // Spec: FR-383, FR-003, OC-1
  // Why: opened as saved, the file holds no scroll position, so the shipped build fits its tasks to the screen.
  test('SCN-161: the owner\'s document opened as it was saved -- the short name crosses nothing', async () => {
    await openByDrop(live(), 'owner-case.json', OWNER_CASE)
    await expect.poll(() => live().evaluate(() => (window as any).grSchedulerAgentApi.readDocument().scheduleData.tasks.length), { message: 'premise: the owner\'s document opened' }).toBe(2)
    expect(await screenHits('the owner\'s document as saved')).toEqual([])
  })

  // Spec: FR-383, FR-003, OC-1, IMPS-2099, IMPS-2100
  test('SCN-161: the owner\'s document at every zoom step around its saved width -- the short name crosses nothing', async () => {
    test.setTimeout(SWEEP_MS)
    expect(await sweptHits(OWNER_ZOOMS.map(ownerSheet), 'screen')).toEqual([])
  })

  // Spec: FR-383, IMPS-2100
  test('SCN-161: at the saved width, the long task takes another stack than the short one', async () => {
    await openByDrop(live(), 'owner-case.json', ownerSheet(DEFAULT_DAY_WIDTH).text)
    const long = await figureBox(live(), 'task-1-plan')
    const short = await figureBox(live(), 'task-2-plan')
    expect(long !== null && short !== null && Math.abs(long.y - short.y) >= Math.min(long.h, short.h), `${JSON.stringify(long)} and ${JSON.stringify(short)} are on two stacks`).toBe(true)
  })
})

test.describe('SCN-162 (stage 2) -- the exported picture, the PNG and the copied picture', () => {
  const documents: readonly (readonly [string, () => Promise<void>])[] = [
    ['the unstarted tasks after S-228 off', async () => {
      await openScene('the unstarted tasks for the export', UNSTARTED, DEFAULT_DAY_WIDTH)
      await actualHidden()
    }],
    ['the long English name', () => openScene('the long English name for the export', LONG_ENGLISH, DEFAULT_DAY_WIDTH)],
    ['the owner\'s document', () => openByDrop(live(), 'owner-case.json', ownerSheet(DEFAULT_DAY_WIDTH).text)],
  ]

  // Spec: FR-383, IMPS-2101, FR-025, IO-3, IO-4, IO-6
  for (const [what, opened] of documents) {
    test(`SCN-162: ${what} -- no name of the SVG crosses; the PNG and the copied picture are that SVG`, async () => {
      await opened()
      const svg = await exportedSvg()
      const hits = await live().evaluate(hitsOnPage, { svg, selector: 'svg', lowered: [] })
      expect(hits.map((hit) => told(`${what}, exported SVG`, hit))).toEqual([])
      await copiedPicture()
      const pictures = await live().evaluate(picturesOnPage, svg)
      expect(pictures.differingPixels, `the PNG (${pictures.pngSize}) is the exported SVG painted`).toBe(0)
      expect(pictures.isCopySame, 'the copied picture is the PNG of IO-4').toBe(true)
    })
  }
})
