// File: nfr-004-file-scheme-sweep.sws.test: System tests: NFR-004 judged over the population the clause names, from file:// beside http://.

import { expect, test } from '@playwright/test'
import type { Browser, Page } from '@playwright/test'
import { createServer, type Server } from 'node:http'
import type { Socket } from 'node:net'
import { readRepoFile } from '../spec-files'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { specTable } from '../contract/spec-table'
import { launchReferenceBrowser, nextPaint } from './live-app'
import { AGENT_API_ENTRANCE_ROW, cancelRelayConnectionDialog } from './relay-connection-dialog'
import { taskGroupsDocument } from './w3-t1-stage'
import { expectDeclarationsUsable, swsRegistry } from './sws-case'

const registry = swsRegistry()

// Why: not index.html and not the dev server -- CN-1 of table T-003 makes the
// Why: deliverable one file, and NFR-004 is a statement about that file.
const DELIVERABLE = join(process.cwd(), 'dist', 'index.html')

// Why: readings are compared in pairs rather than trusted after one delay --
// Why: see settled.
const QUIET_MS = 250

// Why: a wait for the IO-6 seam, not a pass mark -- a row that never reaches it still reads moved=false.
const IO_6_REACH_MS = 10_000

const SWEEP_MS = 2_400_000

// Spec: S-439
// Why: EZ-6 puts a task's explanation up S-439 after the pointer stops; the allowance covers the drawing.
const TASK_HINT_MS = Number(/\d+/.exec(specTable('T-212').rows.find((row) => row.id === 'S-439')?.by['\u5024'] ?? '')?.[0] ?? '')
const HINT_ALLOWANCE_MS = 1_500

// Why: an export answers through the host (a written file, a chooser, the clipboard) or a notification, so the
// Why: count of those is what a wait for its answer watches. A function, not a string: CN-8 refuses eval.
// Trap: the count is returned only above `was`, so one page function serves both the reading and the wait.
const outwardAbove = (was: number): number => {
  const host = window as unknown as { __grsSaved?: unknown[]; __grsAsked?: unknown[]; __grsClipboard?: number }
  const told = [...document.querySelectorAll('[data-role="Notification Area"]')].filter((e) => (e.textContent ?? '').trim() !== '').length
  const count = (host.__grsSaved ?? []).length + (host.__grsAsked ?? []).length + (host.__grsClipboard ?? 0) + told
  return count > was ? count : 0
}

async function outwardCount(page: Page): Promise<number> {
  return page.evaluate(outwardAbove, -1)
}

// Why: a row that never answers still reads moved=false once IO_6_REACH_MS has passed.
async function untilOutwardMoves(page: Page, before: number): Promise<void> {
  await page.waitForFunction(outwardAbove, before, { timeout: IO_6_REACH_MS }).catch(() => undefined)
}

// Spec: NFR-004

// Why: not fixed at 2 letters -- prefixes run 1-3 letters (tbl-row-id-prefixes.md);
// PTD (DFC-468 rename) needs 3, and a 2-letter-only pattern missed T-023a's rows.
const ROW_ID = /^[A-Z]{1,3}-\d+[a-z]?$/

function rowsOf(tableId: string): readonly string[] {
  const rows = specTable(tableId).rows.map((row) => row.id).filter((id) => ROW_ID.test(id))
  if (rows.length === 0) throw new Error(`table ${tableId} yielded no row IDs`)
  return rows
}

// Why: NFR-004 names only the export formats of T-024, so the direction column selects, the same
// reading the exchange formats file is generated on.
function outwardFormatsOfT024(): readonly string[] {
  return specTable('T-024')
    .rows.filter((row) => ROW_ID.test(row.id) && (row.by['方向'] ?? '').includes('エクスポート'))
    .map((row) => row.id)
}

// Why: the two entries are the whole of LM-14's exclusion (overwrite save and the localStorage rows of
// T-206); IO-5 is that store's row, and SK-11 is the key FR-060's overwrite stands behind.
const EXCLUDED_BY_LM_14: Readonly<Record<string, string>> = {
  'SK-11': 'LM-14: 上書き保存 (FR-060) is outside NFR-004 judgment under file://',
  'IO-5': 'LM-14: localStorage is the 別枠 store of table T-206',
}

// Why: canvas and page are hashed separately -- watching only canvas would
// Why: have called IC-14, IC-15 and IC-21 dead (FR-053 / EN-1 of table T-237).
interface Reading {
  readonly roles: readonly string[]
  readonly canvas: number
  readonly page: number
  // Spec: IMPS-2053
  readonly drawnMarkup: number
  readonly drawnPlaces: readonly number[]
  // Why: the page apart from the canvas, so a re-cut of the same picture is not read as a change of the page.
  readonly beside: number
  readonly notifications: readonly string[]
  // Spec: SL-8
  readonly dashed: number
  readonly shapes: number
  readonly saved: readonly string[]
  readonly asked: readonly string[]
  // Spec: MK-10, MK-12
  readonly prevented: readonly string[]
  readonly notPrevented: readonly string[]
  // Spec: IO-6
  readonly clipboardWrites: number
}

interface Outcome {
  readonly moved: boolean
  readonly newRoles: readonly string[]
  readonly goneRoles: readonly string[]
  readonly notificationCount: number
  readonly wroteFiles: number
  readonly askedNames: readonly string[]
  readonly clipboardDelta: number
  readonly dashedDelta: number
  readonly shapesDelta: number
  readonly beforeCanvas: number
  readonly heldCanvas: number | null
  readonly failure: string | null
}

// Why: a driven browser cannot answer a host chooser, so it is stubbed and an export row shows only what
// follows once a handle is in hand; whether file:// opens the chooser at all is LM-14's open question.
const HOST_STUB = `
  window.__grsSaved = []
  window.__grsAsked = []
  window.__grsKeys = []
  window.__grsClipboard = 0
  window.addEventListener('keydown', (event) => { window.__grsKeys.push(event) }, false)
  // IO-6 of table T-024 leaves NO MARK ON THE SCREEN when it works -- the
  // picture goes to the host and the drawing does not move -- so the one thing
  // that says whether the row answered is that the seam was reached.
  // BOTH MEMBERS ARE WRAPPED: browser-clipboard.ts:154 takes the seam as
  // writeText and nothing else, but a later build may reach for write, and a
  // counter that watched only one of them would read a working row as dead.
  const board = globalThis.navigator && globalThis.navigator.clipboard
  for (const member of ['write', 'writeText']) {
    if (!board || typeof board[member] !== 'function') continue
    const inner = board[member].bind(board)
    board[member] = async (...args) => {
      window.__grsClipboard += 1
      // ⚠️ A driven browser refuses the host clipboard without a real gesture,
      // and a throw here would be the harness's answer rather than the tool's.
      try { return await inner(...args) } catch (thrown) { return undefined }
    }
  }
  // Why: the handle reads back what was last written through it, as a real file does; GRS compares that
  // content before writing the opened file again (IMPS-2140).
  const handle = (name, text = '') => {
    let content = text
    return {
      kind: 'file',
      name,
      async createWritable() {
        const parts = []
        return {
          async write(part) { parts.push(part && part.type === 'write' ? part.data : part) },
          async close() {
            content = await new Blob(parts).text()
            window.__grsSaved.push(name)
          },
        }
      },
      async queryPermission() { return 'granted' },
      async requestPermission() { return 'granted' },
      async getFile() { return new File([content], name) },
    }
  }
  window.showSaveFilePicker = async (options) => {
    const name = (options && options.suggestedName) || 'unnamed'
    window.__grsAsked.push(name)
    return handle(name)
  }
  // Why: the shell binds this picker once at boot, so a probe that hands a
  // file of its own (GR-27) fills this slot rather than replacing the picker.
  window.__grsNextOpen = null
  window.showOpenFilePicker = async () => [
    window.__grsNextOpen ? handle(window.__grsNextOpen.name, window.__grsNextOpen.text) : handle('handed.json'),
  ]
`

const READ_SCRIPT = `(() => {
  const hash = (text) => {
    let h = 0
    for (let i = 0; i < text.length; i += 1) h = (h * 31 + text.charCodeAt(i)) | 0
    return h
  }
  // Why: the whole canvas, not its first svg: IF-1 draws the held marquee (SL-3) on an overlay beside the picture (CR-736).
  const canvas = document.querySelector('[data-role="Schedule Canvas"]')
  const drawing = canvas ? canvas.innerHTML : ''
  const keys = window.__grsKeys || []
  // Why: IMPS-2053 shows one picture either moved by a translate or re-cut at the view place, so a shape is read
  // by its box and points on the page; a definition (a cut, a marker) is not moved, so it is read as written.
  const GEOMETRY = /^(?:points|d|x|y|x1|x2|y1|y2|cx|cy|r|width|height|transform)$/
  const elements = canvas ? [...canvas.querySelectorAll('*')] : []
  const isDefinition = (e) => e.closest('clipPath, mask, marker, pattern') !== null
  const markup = elements.map((e) => e.tagName + ' ' + [...e.attributes].filter((a) => isDefinition(e) || !GEOMETRY.test(a.name))
    .map((a) => a.name + '=' + a.value).join(' ') + (e.childElementCount === 0 ? '|' + (e.textContent || '') : '')).join('\\n')
  const PATH_SAMPLES = 8
  const placesOf = (e) => {
    const box = e.getBoundingClientRect()
    const places = [box.left, box.top, box.width, box.height]
    const m = typeof e.getScreenCTM === 'function' && !isDefinition(e) ? e.getScreenCTM() : null
    if (m === null) return places
    const at = (x, y) => places.push(x * m.a + y * m.c + m.e, x * m.b + y * m.d + m.f)
    if (e.points) for (const p of e.points) at(p.x, p.y)
    else if (e.tagName === 'path' && typeof e.getTotalLength === 'function') {
      // Trap: an empty path has no length and throws on getPointAtLength; its box already reads it.
      const length = e.getTotalLength()
      places.push(length)
      for (let k = 0; length > 0 && k <= PATH_SAMPLES; k += 1) {
        const p = e.getPointAtLength((length * k) / PATH_SAMPLES)
        at(p.x, p.y)
      }
    } else if (e.tagName === 'line') {
      at(e.x1.baseVal.value, e.y1.baseVal.value)
      at(e.x2.baseVal.value, e.y2.baseVal.value)
    }
    return places
  }
  return {
    roles: [...new Set([...document.querySelectorAll('[data-role]')]
      .map((e) => e.getAttribute('data-role')))].sort(),
    canvas: hash(drawing),
    page: hash(document.body.innerHTML),
    drawnMarkup: hash(markup),
    drawnPlaces: elements.flatMap(placesOf),
    beside: hash(drawing === '' ? document.body.innerHTML : document.body.innerHTML.split(drawing).join('')),
    notifications: [...document.querySelectorAll('[data-role="Notification Area"]')]
      .map((e) => (e.textContent || '').trim()).filter(Boolean),
    dashed: canvas ? canvas.querySelectorAll('[stroke-dasharray]').length : 0,
    shapes: canvas ? canvas.querySelectorAll('polygon').length : 0,
    saved: (window.__grsSaved || []).slice(),
    asked: (window.__grsAsked || []).slice(),
    prevented: keys.filter((e) => e.defaultPrevented).map((e) => e.key),
    notPrevented: keys.filter((e) => !e.defaultPrevented).map((e) => e.key),
    clipboardWrites: window.__grsClipboard || 0,
  }
})()`

async function read(page: Page): Promise<Reading> {
  return (await page.evaluate(READ_SCRIPT)) as Reading
}

// Why: a fixed delay is what tests/system/live-app.ts already refuses -- the
// Why: shell may draw twice on the way up, so agreement is the condition.
async function settled(page: Page): Promise<Reading> {
  const deadline = Date.now() + 20_000
  let previous = await read(page)
  while (Date.now() < deadline) {
    // Why: QUIET_MS is the span two equal readings must cover -- this loop is the wait on a condition, not a guess.
    await page.waitForTimeout(QUIET_MS)
    const current = await read(page)
    if (current.canvas === previous.canvas && current.page === previous.page) return current
    previous = current
  }
  return previous
}

// Spec: IMPS-2053
// Why: the moved and the re-cut picture agree within 0.01 px after the two roundings; 0.05 px leaves room for the float sums.
const SAME_PLACE_PX = 0.05

/** @purity pure */
function isSamePicture(before: Reading, after: Reading): boolean {
  if (before.drawnMarkup !== after.drawnMarkup || before.drawnPlaces.length !== after.drawnPlaces.length) return false
  return before.drawnPlaces.every((value, at) => Math.abs(value - (after.drawnPlaces[at] ?? Number.NaN)) <= SAME_PLACE_PX)
}

function outcomeOf(before: Reading, after: Reading, held: number | null): Outcome {
  return {
    moved:
      !isSamePicture(before, after) ||
      before.beside !== after.beside ||
      before.saved.length !== after.saved.length ||
      before.notifications.length !== after.notifications.length ||
      before.clipboardWrites !== after.clipboardWrites,
    newRoles: after.roles.filter((r) => !before.roles.includes(r)),
    goneRoles: before.roles.filter((r) => !after.roles.includes(r)),
    notificationCount: after.notifications.length,
    wroteFiles: after.saved.length - before.saved.length,
    askedNames: after.asked.slice(before.asked.length),
    clipboardDelta: after.clipboardWrites - before.clipboardWrites,
    dashedDelta: after.dashed - before.dashed,
    shapesDelta: after.shapes - before.shapes,
    beforeCanvas: before.canvas,
    heldCanvas: held,
    failure: null,
  }
}

// Why: the SVG carries no data-uid and no id on a bar, so table T-023d's grab
// Why: regions can only be reached by coordinate (see tests/system/live-app.ts).

interface Spot {
  readonly x: number
  readonly y: number
}

interface RawGeometry {
  readonly barBody: Spot | null
  readonly barStart: Spot | null
  readonly barFinish: Spot | null
  readonly otherBar: Spot | null
  readonly empty: Spot | null
  readonly paletteBand: Spot | null
  readonly taskGroupGrab: Spot | null
  readonly statusLine: Spot | null
  readonly dependency: Spot | null
  readonly dependencyLines: number
}

interface Geometry {
  // Spec: GA-9, MK-8, PTD-3, SL-1
  readonly barBody: Spot
  // Spec: GA-1
  readonly barStart: Spot
  // Spec: GA-2
  readonly barFinish: Spot
  // Spec: SL-2, SL-4
  readonly otherBar: Spot | null
  // Spec: PTD-4, PTD-5, MK-6, MK-11
  readonly empty: Spot | null
  // Spec: GR-19
  readonly paletteBand: Spot | null
  // Spec: GR-20
  readonly taskGroupGrab: Spot | null
  // Spec: GR-16
  readonly statusLine: Spot | null
  // Spec: GA-19
  readonly dependency: Spot | null
  // Why: null with lines drawn means no place to press; null with none drawn
  // Why: means RT-4a left the link out at this zoom -- GA-19 names which.
  readonly dependencyLines: number
}

const GEOMETRY_SCRIPT = `(() => {
  const canvas = document.querySelector('[data-role="Schedule Canvas"]')
  const svg = canvas ? canvas.querySelector('svg') : null
  if (!svg) return null
  const area = canvas.getBoundingClientRect()
  // ⛔ A BAR WIDER THAN THE SCREEN HAS NO CENTER TO PRESS. Measured on the
  // startup document: the widest shape drawn is 6348px across, so its middle
  // lands 1556px outside the window and every gesture aimed there is dispatched
  // into nothing. SL-3 states the same fact from the specification's side --
  // 「横に長いバーが並ぶので、触れたものを取ると画面外まで伸びたバーが
  // 巻き込まれる」. What is taken is therefore the widest bar lying WHOLLY inside
  // the schedule area.
  // ⛔ ONLY THE PLAN BOX IS GRABBABLE. item-hit-area.ts states it in as many
  // words -- the actual bar's BODY is deliberately not a grab area, and only its
  // ENDS are (GA-3 / GA-4 / GA-16). Before this filter the widest qualifying
  // polygons after the sweep's zooms were -actual ones, so SL-7b pressed twice
  // on ground that selects nothing and then read SL-7b's own MUST NOT -- the one
  // about a range selection and a select-all making no order -- as a defect.
  // Measured 2026-09-07: with the
  // filter the same 22 preceding probes leave the dashed count 11 -> 11 -> 12 and
  // IC-37 enabled.
  //
  // WARNING: A KEY NAMES A CONTIGUOUS RUN, NOT ONE ELEMENT. DFC-316 lets one bar
  // take more than one SVG element under the same data-figure key -- a thin bar
  // is a line, a head polygon and its dot marks, all sharing one key -- and a
  // run's elements sit next to each other in document order, never apart.
  // Selecting polygon elements alone and matching the key on each therefore
  // either drops the line/dots half of a run or, where a run happens to place
  // two polygons back to back, counts one figure as two boxes. The assumption a
  // reader here must make -- and the one this makes -- is that a key's elements
  // are ALWAYS the run starting at its first occurrence and ending at the last
  // element still carrying it, so grouping by that run gives one box per figure
  // regardless of how many elements it was drawn with.
  const runs = []
  {
    const all = [...svg.querySelectorAll('[data-figure]')]
    let index = 0
    while (index < all.length) {
      const key = all[index].getAttribute('data-figure') || ''
      let end = index + 1
      while (end < all.length && (all[end].getAttribute('data-figure') || '') === key) end += 1
      runs.push({ key, elements: all.slice(index, end) })
      index = end
    }
  }
  const unionOf = (elements) => {
    const rects = elements.map((e) => e.getBoundingClientRect())
    const left = Math.min.apply(null, rects.map((r) => r.left))
    const top = Math.min.apply(null, rects.map((r) => r.top))
    const right = Math.max.apply(null, rects.map((r) => r.right))
    const bottom = Math.max.apply(null, rects.map((r) => r.bottom))
    return { left, top, right, bottom, width: right - left, height: bottom - top }
  }
  const boxes = runs
    // WARNING: A RUN QUALIFIES ONLY IF IT HAS A POLYGON IN IT, the same
    // restriction this selector always had (it read svg.querySelectorAll of
    // polygon before). A milestone WITH marks folds its bar and its marks into
    // one path element (SvgRenderer's barSvg), never a polygon, and dropping
    // that restriction would let this file start pressing milestones nothing
    // here asked it to -- measured: SK-19 stopped answering once a plain
    // data-figure selector let such a path compete for the widest box.
    .filter((run) => run.key.endsWith('-plan') && run.elements.some((e) => e.tagName === 'polygon'))
    .map((run) => Object.assign(unionOf(run.elements), { task: run.key.slice(0, -'-plan'.length) }))
    .filter((r) => r.width >= 40 && r.width <= 600 && r.height >= 8 &&
      r.top > area.top + 120 && r.bottom < area.bottom - 40 &&
      r.left > area.left + 220 && r.right < area.right - 80)
    .sort((a, b) => b.width - a.width)
  const overlay = (selector) => {
    const e = document.querySelector(selector)
    return e ? e.getBoundingClientRect() : null
  }
  const blockers = ['[data-role="App Header"]', '[data-role="Task Group Panel"]',
    '[data-role="Command Palette"]', '[data-role="Properties Panel"]',
    '[data-role="Scrollbars"]', '[data-role="Dialogue Field"]']
    .map(overlay).filter(Boolean)
  const uncovered = (x, y) => {
    for (const r of blockers) if (x >= r.left - 8 && x <= r.right + 8 && y >= r.top - 8 && y <= r.bottom + 8) return false
    return true
  }
  const clear = (x, y) => {
    if (!uncovered(x, y)) return false
    for (const r of boxes) if (x >= r.left - 20 && x <= r.right + 20 && y >= r.top - 12 && y <= r.bottom + 12) return false
    return true
  }
  let empty = null
  for (let y = Math.round(area.bottom) - 60; y > area.top + 140 && !empty; y -= 14) {
    for (let x = Math.round(area.right) - 60; x > area.left + 200; x -= 24) {
      if (clear(x, y)) { empty = { x, y }; break }
    }
  }
  // ⛔⛔ A BAR UNDER THE COMMAND PALETTE IS NOT A BAR THIS SWEEP CAN PRESS, and
  // that is measured rather than careful: GR-19 of table T-023d says the palette
  // floats over the schedule and that the band wins over whatever is drawn
  // beneath it. Until 2026-09-07 the three press points were taken from the
  // widest bar with no such check, and a zoom that changed WHICH bar was widest
  // could hand back one lying under the palette. Measured on the shipped build:
  // after SK-16 the point came back at (505, 236) with the palette's own
  // commands on top of it, and every gesture from there -- SK-19's double-click
  // included -- went into the palette, so the row was reported as not answering
  // while nothing was wrong with it. ⭐ The three points are checked rather than
  // the whole rectangle: a long bar may legitimately run under the palette at
  // one end while the places this sweep touches are in the open.
  // ⭐ TWO POOLS, because the two bars are touched in different places. The
  // second bar is only ever CLICKED IN ITS MIDDLE (SL-2, SL-4, SL-7b), so its
  // middle is the whole of what has to be in the open; the first is also dragged
  // from both of its ends (GA-1, GA-2), so all three points have to be.
  const middleClear = boxes.filter((r) => uncovered(r.left + r.width / 2, r.top + r.height / 2))
  const pressable = middleClear.filter((r) =>
    uncovered(r.left + 2, r.top + r.height / 2) &&
    uncovered(r.right - 2, r.top + r.height / 2))
  // see PE-1, PE-8, PE-13, HT-3, S-253, S-257, S-260
  // Why: only the plan body selects (PE-1); HT-3 puts the marker (PE-8 cycles the state), the resume icon
  // and the ends first. Measured 2026-10-04: after CR-667 a middle press suspended task 158 (SL-2).
  const END_REACH = 12
  const MARK_REACH = 16
  const bodyX = (r) => {
    const keepOut = [[r.left - END_REACH, r.left + END_REACH], [r.right - END_REACH, r.right + END_REACH]]
    for (const e of svg.querySelectorAll('[data-figure]')) {
      const key = e.getAttribute('data-figure') || ''
      const b = e.getBoundingClientRect()
      if (key === r.task + '-marker' || key === r.task + '-resume') keepOut.push([b.left - MARK_REACH, b.right + MARK_REACH])
      if (key === r.task + '-actual' || key === r.task + '-dummies') {
        keepOut.push([b.left - END_REACH, b.left + END_REACH], [b.right - END_REACH, b.right + END_REACH])
      }
    }
    const y = r.top + r.height / 2
    for (let d = 0; d <= r.width / 2; d += 1) {
      for (const x of [r.left + r.width / 2 - d, r.left + r.width / 2 + d]) {
        if (keepOut.some((span) => x >= span[0] && x <= span[1])) continue
        if (uncovered(x, y)) return x
      }
    }
    return null
  }
  const first = pressable[0]
  const second = first
    ? (middleClear.find((r) => r !== first && Math.abs(r.top - first.top) > 20 && bodyX(r) !== null) || null)
    : null
  const band = (() => {
    const grip = document.querySelector('[data-icon="IC-53"]')
    if (!grip) return null
    const r = grip.getBoundingClientRect()
    return { x: Math.round(r.left - 40), y: Math.round(r.top + r.height / 2) }
  })()
  const taskGroupGrab = (() => {
    const panel = document.querySelector('[data-role="Task Group Title Tree"]')
    if (!panel) return null
    const mark = [...panel.querySelectorAll('*')].find((e) => (e.textContent || '').trim() === '\\u22ee\\u22ee')
    if (!mark) return null
    const r = mark.getBoundingClientRect()
    if (r.width === 0) return null
    return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) }
  })()
  const statusLine = (() => {
    const lines = [...svg.querySelectorAll('line')]
      .filter((e) => Math.abs(Number(e.getAttribute('x1')) - Number(e.getAttribute('x2'))) < 1)
      .map((e) => e.getBoundingClientRect())
      .filter((r) => r.height > area.height * 0.4)
    const r = lines[lines.length - 1]
    return r ? { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) } : null
  })()
  // ⛔⛔ A DEPENDENCY IS PRESSED ON ITS OWN INK, AND ITS KEY IS WHAT FINDS IT.
  // What stood here took the CENTER OF THE BOUNDING RECTANGLE of the first
  // <polyline> in document order that was not tiny and was clear of every bar,
  // and both halves of that were wrong. Measured 2026-09-09 on this build,
  // with the point that chooser returned then clicked:
  //
  //   fresh page          -> task-48-guide  (845, 773)  canvas unchanged
  //   after MK-1..MK-5    -> task-9-guide  (1540, -227) canvas unchanged
  //   after 'f'           -> task-713-guide (774, 890)  canvas changed
  //
  // ⛔ SO IT NEVER REACHED A DEPENDENCY AT ALL. 'polyline' is the tag the
  // renderer also draws a task's guide line, a marker and the progress line
  // with, the guides come first in document order, and their rectangles are
  // 42x0 / 53x0 -- which the old width-AND-height test let through. The third
  // reading is the worse one: a guide DID move the drawing, so on another day
  // the same chooser would have reported GA-19 green for pressing something
  // that is not a dependency.
  // ⛔ AND A BOUNDING RECTANGLE'S CENTER IS NOT ON THE LINE. A dependency is
  // drawn as an orthogonal Z (measured: '1454,1563 1461,1563 1461,979
  // 1437,979 1437,388 1451,388'), so its rectangle's middle sits in the open
  // space the Z encloses, and one of those middles was 227px ABOVE the window.
  //
  // ⭐ WHAT IS TAKEN INSTEAD: the renderer names each link 'dep-<pred>-<succ>'
  // (svg-renderer.ts, 'figureKey('dep-...')'), so the key selects them; each
  // segment of the drawn path is walked, mapped into client space through the
  // element's own screen CTM, and a point is taken ALONG the segment -- never
  // its rectangle -- inside the schedule area and clear of every bar. The ends
  // are avoided because MK-9a gives the bar's own task group the press there.
  // Measured with this chooser: the click lands on 'dep-9-281' / 'dep-290-291'
  // and the canvas is redrawn in all three states above.
  const dependencyLines = [...svg.querySelectorAll('polyline[data-figure]')]
    .filter((e) => (e.getAttribute('data-figure') || '').indexOf('dep-') === 0)
  const dependency = (() => {
    let best = null
    for (const e of dependencyLines) {
      const ctm = e.getScreenCTM()
      if (ctm === null) continue
      const numbers = (e.getAttribute('points') || '').trim().split(/[\\s,]+/).map(Number)
      const corners = []
      for (let i = 0; i + 1 < numbers.length; i += 2) {
        const p = svg.createSVGPoint()
        p.x = numbers[i]
        p.y = numbers[i + 1]
        const q = p.matrixTransform(ctm)
        corners.push({ x: q.x, y: q.y })
      }
      for (let i = 0; i + 1 < corners.length; i += 1) {
        const from = corners[i]
        const to = corners[i + 1]
        const length = Math.hypot(to.x - from.x, to.y - from.y)
        // ⚠️ A 24px run is the shortest this file will aim at: shorter than
        // that and every point on it is within the bar task group's own reach.
        if (length < 24) continue
        for (const along of [0.5, 0.35, 0.65, 0.2, 0.8]) {
          const x = Math.round(from.x + (to.x - from.x) * along)
          const y = Math.round(from.y + (to.y - from.y) * along)
          // ⛔ A SEGMENT MAY RUN THOUSANDS OF PIXELS PAST THE WINDOW (measured:
          // one is 5810px long), so the POINT, not the segment, has to be in
          // the schedule area -- a press outside it is dispatched into nothing.
          if (x < area.left + 8 || x > area.right - 8) continue
          if (y < area.top + 8 || y > area.bottom - 8) continue
          if (!clear(x, y)) continue
          if (best === null || length > best.length) best = { x, y, length }
          break
        }
      }
    }
    return best === null ? null : { x: best.x, y: best.y }
  })()
  const spot = (r, at) => ({ x: Math.round(r.left + at), y: Math.round(r.top + r.height / 2) })
  return {
    barBody: first ? spot(first, first.width / 2) : null,
    barStart: first ? spot(first, 2) : null,
    barFinish: first ? spot(first, first.width - 2) : null,
    otherBar: second ? spot(second, bodyX(second) - second.left) : null,
    empty,
    paletteBand: band,
    taskGroupGrab,
    statusLine,
    dependency,
    dependencyLines: dependencyLines.length,
  }
})()`

async function geometryOf(page: Page): Promise<Geometry> {
  const found = (await page.evaluate(GEOMETRY_SCRIPT)) as RawGeometry | null
  if (found === null) throw new Error('the page put out no Schedule Canvas to measure')
  const { barBody, barStart, barFinish } = found
  if (barBody === null || barStart === null || barFinish === null) {
    throw new Error('the schedule drawing put out no bar this sweep could take hold of')
  }
  return { ...found, barBody, barStart, barFinish }
}

// Spec: T-051, HF-6
async function reveal(page: Page, at: Spot): Promise<void> {
  await page.mouse.move(at.x, at.y)
  await nextPaint(page)
}

// Why: the reading is taken while the button is held, because ZO-6 draws the rubber band of SL-3 only
// while held, so a before/after pair is blind to it; PTD-1 and GR-19 follow the pointer while held too.
async function dragFrom(page: Page, from: Spot, dx: number, dy: number): Promise<number> {
  await reveal(page, from)
  await page.mouse.down()
  await page.mouse.move(from.x + dx / 2, from.y + dy / 2, { steps: 6 })
  await nextPaint(page)
  const mid = await read(page)
  await page.mouse.move(from.x + dx, from.y + dy, { steps: 6 })
  await nextPaint(page)
  await page.mouse.up()
  return mid.canvas
}

async function wheelAt(page: Page, at: Spot, keys: readonly string[], dy: number): Promise<void> {
  await page.mouse.move(at.x, at.y)
  for (const key of keys) await page.keyboard.down(key)
  await page.mouse.wheel(0, dy)
  for (const key of keys) await page.keyboard.up(key)
}

// Spec: GR-21
interface Lane {
  readonly grip: Spot
  readonly gripLength: number
  readonly trackLength: number
}

// Why: the lane is read off data-axis because T-103 gives both lanes the one name Scrollbars; its two
// lengths come back too, since a grip as long as its lane (GR-21) means nothing to scroll.
/** @purity non-pure */
async function laneOf(page: Page, axis: 'horizontal' | 'vertical'): Promise<Lane> {
  const found = (await page.evaluate((wanted: string) => {
    const lane = document.querySelector(`[data-role="Scrollbars"][data-axis="${wanted}"]`)
    const grip = lane === null ? null : lane.firstElementChild
    if (lane === null || grip === null) return null
    const track = lane.getBoundingClientRect()
    const box = grip.getBoundingClientRect()
    if (box.width < 1 || box.height < 1) return null
    const along = wanted === 'horizontal'
    return {
      grip: { x: box.x + box.width / 2, y: box.y + box.height / 2 },
      gripLength: along ? box.width : box.height,
      trackLength: along ? track.width : track.height,
    }
  }, axis)) as Lane | null
  if (found === null) {
    throw new Error(`GR-21: the ${axis} lane of U-21 put out no grip this sweep could take hold of`)
  }
  return found
}

// Why: Reading.canvas hashes a shell-generated id that changes on every
// Why: redraw; GR-21 redraws without moving, so those ids are stripped first.
/** @purity non-pure */
async function drawingOf(page: Page): Promise<string> {
  return (await page.evaluate(`(() => {
    const canvas = document.querySelector('[data-role="Schedule Canvas"] svg')
    if (canvas === null) return ''
    return canvas.outerHTML.replace(/grs-[a-z-]+-[a-z0-9]{4,}/g, 'grs-id')
  })()`)) as string
}

interface AxisSpans {
  readonly timeSpans: Readonly<Record<string, number>>
  readonly taskGroupSpans: Readonly<Record<string, number>>
}

// Why: a plan run's width is days times the day width, and a task group band's height
// Why: is the vertical axis; both are keyed so one reading is compared id by id.
/** @purity non-pure */
async function axisSpansOf(page: Page): Promise<AxisSpans> {
  return (await page.evaluate(`(() => {
    const timeSpans = {}
    const svg = document.querySelector('[data-role="Schedule Canvas"] svg')
    if (svg !== null) {
      const boxes = {}
      for (const e of svg.querySelectorAll('[data-figure]')) {
        const key = e.getAttribute('data-figure') || ''
        if (!key.endsWith('-plan')) continue
        const r = e.getBoundingClientRect()
        const had = boxes[key]
        boxes[key] = had === undefined
          ? { left: r.left, right: r.right }
          : { left: Math.min(had.left, r.left), right: Math.max(had.right, r.right) }
      }
      for (const key of Object.keys(boxes)) {
        const width = boxes[key].right - boxes[key].left
        if (width >= 2) timeSpans[key] = width
      }
    }
    const taskGroupSpans = {}
    for (const row of document.querySelectorAll('[data-group-id][data-depth]')) {
      const height = row.getBoundingClientRect().height
      if (height >= 1) taskGroupSpans[row.getAttribute('data-group-id') || ''] = height
    }
    return { timeSpans, taskGroupSpans }
  })()`)) as AxisSpans
}

/** @purity pure */
function medianRatio(
  before: Readonly<Record<string, number>>,
  after: Readonly<Record<string, number>>,
): number | null {
  const ratios = Object.keys(before)
    .filter((key) => after[key] !== undefined)
    .map((key) => (after[key] ?? 0) / (before[key] ?? 1))
    .sort((a, b) => a - b)
  if (ratios.length === 0) return null
  return ratios[Math.floor(ratios.length / 2)] ?? null
}

// Why: moved alone is vacuous for a zoom key (any redraw moves the hashes), so
// Why: the act throws unless the named axis stepped the named way and only it.
// Spec: FR-016, T-036
/** @purity non-pure */
async function zoomStroke(
  page: Page,
  keys: string,
  axis: 'time' | 'row',
  direction: 'in' | 'out',
): Promise<null> {
  const before = await axisSpansOf(page)
  await page.keyboard.press(keys)
  await settled(page)
  const after = await axisSpansOf(page)
  const time = medianRatio(before.timeSpans, after.timeSpans)
  const row = medianRatio(before.taskGroupSpans, after.taskGroupSpans)
  const moving = axis === 'time' ? time : row
  const still = axis === 'time' ? row : time
  const told = `${keys}: time axis x${String(time)}, vertical axis x${String(row)}`
  if (moving === null || still === null) {
    throw new Error(`${told} -- no id was drawn both before and after the key to compare`)
  }
  const tolerance = 0.005
  const stepped = direction === 'in' ? moving > 1 + tolerance : moving < 1 - tolerance
  if (!stepped) {
    throw new Error(`${told} -- the ${axis} axis was to zoom ${direction} and did not`)
  }
  if (Math.abs(still - 1) > tolerance) {
    throw new Error(`${told} -- the key names the ${axis} axis only, and the other axis moved`)
  }
  return null
}

// Spec: FR-039, S-234, T-260, SE-2, SE-4
const DISPLAY_SCALE_STEPS: readonly number[] = (() => {
  const row = specTable('T-202').rows.find((one) => one.id === 'S-234')
  // Why: beta S-234 lists ratios (displayScaleRatio, 1 = 100%); the T-260 message shows percent.
  const steps = (row?.cells[1] ?? '').match(/\d+(?:\.\d+)?/g)?.map((ratio) => Math.round(Number(ratio) * 100)) ?? []
  if (steps.length < 2) throw new Error('table T-202 row S-234 lists no display scale steps to read')
  return steps
})()

const SCALE_UP = 'Control+Shift+='
const SCALE_DOWN = 'Control+Shift+-'
const SCALE_MESSAGE_WAIT_MS = 4_000

let scaleShownBeforeAct: number | null = null

/** @purity non-pure */
async function scaleShown(page: Page, keys: string, unlike: number | null): Promise<number> {
  let last: string | null = null
  let shown: number | null = null
  await expect
    .poll(
      async () => {
        last = await page.evaluate(() => document.querySelector('[data-scale-message]')?.textContent ?? null)
        const found = last === null ? null : /(\d+)\s*%/.exec(last)
        shown = found !== null && Number(found[1]) !== unlike ? Number(found[1]) : null
        return shown !== null
      },
      { timeout: SCALE_MESSAGE_WAIT_MS },
    )
    .toBe(true)
    .catch(() => undefined)
  if (shown !== null) return shown
  throw new Error(
    `${keys}: no message of table T-260 showing a percentage other than ${String(unlike)} ` +
      `appeared within ${String(SCALE_MESSAGE_WAIT_MS)}ms (last read ${JSON.stringify(last)})`,
  )
}

// Why: the opposite step first, so the act starts one step off the end it moves towards
// Why: and the sweep leaves the display scale where it found it.
/** @purity non-pure */
async function scaleStepSetUp(page: Page, at: Geometry, opposite: string): Promise<void> {
  await selectBar(page, at)
  scaleShownBeforeAct = null
  await page.keyboard.press(opposite)
  scaleShownBeforeAct = await scaleShown(page, opposite, null)
}

// Why: moved alone is vacuous here too, so the act throws unless T-260's message
// Why: names the next S-234 step and the drawn day width followed it.
// Spec: FR-039, SK-22, SK-23, SE-1, SE-2, DS-4
/** @purity non-pure */
async function scaleStroke(page: Page, keys: string, towards: 1 | -1): Promise<null> {
  const from = scaleShownBeforeAct
  if (from === null) throw new Error(`${keys}: the set-up read no display scale to step from`)
  const at = DISPLAY_SCALE_STEPS.indexOf(from)
  const wanted = DISPLAY_SCALE_STEPS[at + towards]
  if (at < 0 || wanted === undefined) {
    throw new Error(`${keys}: ${String(from)}% is not a step of S-234 with a step beyond it`)
  }
  const before = await axisSpansOf(page)
  await page.keyboard.press(keys)
  const shown = await scaleShown(page, keys, from)
  await settled(page)
  const time = medianRatio(before.timeSpans, (await axisSpansOf(page)).timeSpans)
  const told = `${keys}: the message went from ${String(from)}% to ${String(shown)}%, time axis x${String(time)}`
  if (shown !== wanted) {
    throw new Error(`${told} -- S-234 puts ${String(wanted)}% one step that way`)
  }
  if (time === null) throw new Error(`${told} -- no id was drawn both before and after the key`)
  const tolerance = 0.005
  if (towards === 1 ? time <= 1 + tolerance : time >= 1 - tolerance) {
    throw new Error(`${told} -- DS-4 scales the day width, and it did not follow the step`)
  }
  return null
}

// Spec: GR-24, GR-25, SV-10, SV-11
async function searchWindowPlaces(page: Page): Promise<{ box: Box4; band: Spot | null } | null> {
  return page.evaluate(() => {
    const panel = document.querySelector('[data-role="Search Window"]')
    const field = panel?.querySelector('[data-field-row="SV-2"]')
    if (panel === null || panel === undefined || field === null || field === undefined) return null
    const outer = panel.getBoundingClientRect()
    const box = { x: outer.x, y: outer.y, width: outer.width, height: outer.height }
    const y = (outer.top + field.getBoundingClientRect().top) / 2
    for (let x = outer.left + outer.width / 2; x > outer.left + 2; x -= 4) {
      const top = document.elementFromPoint(x, y)
      if (top !== null && panel.contains(top) && top.closest('[data-icon]') === null) return { box, band: { x, y } }
    }
    return { box, band: null }
  })
}

// Spec: GR-28, SV-18
// Why: SV-18 gives the Show column (SQ-10, the first column) no GR-28 border, so it is passed over.
async function searchColumnBorder(page: Page): Promise<{ border: Spot; width: number } | null> {
  return page.evaluate(() => {
    const cell = document.querySelector('[data-role="Search Window"] thead th:not([data-column="SQ-10"])')
    if (cell === null) return null
    const r = cell.getBoundingClientRect()
    if (r.width < 1 || r.height < 1) return null
    return { border: { x: Math.round(r.right - 1), y: Math.round(r.top + r.height / 2) }, width: r.width }
  })
}

// Why: the Agent API (FR-065) is the one road that sets a value or reads the
// Why: document without pressing a row of the population, so the two setUps
// Why: of GR-26 and GR-27 below take it rather than a probed gesture.
// Spec: FR-065, IC-20
async function openAgentApi(page: Page): Promise<void> {
  const isOpen = await page.evaluate(() => (window as unknown as { grSchedulerAgentApi?: unknown }).grSchedulerAgentApi !== undefined)
  if (isOpen) return
  await press(page, AGENT_API_ENTRANCE_ROW)
  await page.waitForFunction(() => (window as unknown as { grSchedulerAgentApi?: unknown }).grSchedulerAgentApi !== undefined)
  await cancelRelayConnectionDialog(page)
}

// Why: the figure key is `task-<uid>-...` (svg-renderer.ts), so the uid of the
// Why: bar under a point is read off whatever part of it the point lands on.
// Why: every layer under the point is read, not the top one alone -- a link or label drawn
// Why: over a bar after MK-16 moved it would otherwise hide the bar the geometry measured.
async function taskUidAt(page: Page, at: Spot): Promise<number> {
  const found = await page.evaluate((point: Spot) => {
    const keys = document.elementsFromPoint(point.x, point.y)
      .map((e) => e.closest('[data-figure]')?.getAttribute('data-figure') ?? '')
      .filter((key) => key !== '')
    for (const key of keys) {
      const task = /^task-(\d+)-/.exec(key)
      if (task !== null) return { uid: Number(task[1]), keys }
    }
    return { uid: null, keys }
  }, at)
  if (found.uid === null) {
    throw new Error(`no task figure lies under (${String(at.x)}, ${String(at.y)}); drawn there: ${found.keys.join(' ') || 'nothing'}`)
  }
  return found.uid
}

// Why: the renderer keys each drawn task group's ground `task-group-<taskGroupId>-band`, so the task group a
// Why: point lies in is read off the drawing rather than off a fixed task group height.
const TASK_GROUP_BANDS_SCRIPT = `(() => [...document.querySelectorAll('[data-role="Schedule Canvas"] svg [data-figure^="task-group-"][data-figure$="-band"]')]
  .map((e) => {
    const r = e.getBoundingClientRect()
    return { row: e.getAttribute('data-figure') || '', top: r.top, bottom: r.bottom }
  })
  .filter((one) => one.bottom > one.top)
  .sort((a, b) => a.top - b.top))()`

interface TaskGroupBand {
  readonly row: string
  readonly top: number
  readonly bottom: number
}

// Why: the same clearance GEOMETRY_SCRIPT keeps above the canvas foot, and a reach into the task group's top.
const CANVAS_FOOT_CLEARANCE = 40
const REACH_INTO_TASK_GROUP = 12

// Spec: MK-16, T-270
async function nextTaskGroupY(page: Page, at: Spot): Promise<number> {
  const bands = (await page.evaluate(TASK_GROUP_BANDS_SCRIPT)) as readonly TaskGroupBand[]
  const lowest = await page.evaluate(() => {
    const canvas = document.querySelector('[data-role="Schedule Canvas"]')
    return canvas === null ? 0 : canvas.getBoundingClientRect().bottom
  }) - CANVAS_FOOT_CLEARANCE
  const index = bands.findIndex((one) => at.y >= one.top && at.y < one.bottom)
  const below = bands[index + 1]
  const above = bands[index - 1]
  const into = below !== undefined && below.top + REACH_INTO_TASK_GROUP < lowest ? below : above
  if (index < 0 || into === undefined) throw new Error(`MK-16: no drawn task group lies next to the one under (${String(at.x)}, ${String(at.y)})`)
  return Math.round(into.top + Math.min((into.bottom - into.top) / 2, REACH_INTO_TASK_GROUP))
}

// Spec: MK-16, T-270
async function planTaskGroupOf(page: Page, uid: number): Promise<{ readonly row: string; readonly left: number }> {
  const box = await page.evaluate((key: string) => {
    const drawn = document.querySelector(`[data-figure="${key}"]`)
    if (drawn === null) return null
    const r = drawn.getBoundingClientRect()
    return { left: r.left, y: r.top + r.height / 2 }
  }, `task-${String(uid)}-plan`)
  if (box === null) throw new Error(`MK-16: task ${String(uid)} has no plan bar drawn`)
  const bands = (await page.evaluate(TASK_GROUP_BANDS_SCRIPT)) as readonly TaskGroupBand[]
  const band = bands.find((one) => box.y >= one.top && box.y < one.bottom)
  return { row: band === undefined ? 'none' : band.row, left: Math.round(box.left) }
}

const DAY_MS = 86_400_000

// Why: the tooltip's words are what TL-2 / TL-3 of table T-348 change, so a
// Why: hover is judged by them and not by a role that is always in the page.
// Spec: EZ-6, T-348
async function tooltipWordsAfterResting(page: Page, at: Spot, away: Spot | null): Promise<{ before: string; after: string }> {
  const words = async (): Promise<string> =>
    page.evaluate(() => (document.querySelector('[data-role="Tooltip"]')?.textContent ?? '').trim())
  if (away !== null) await page.mouse.move(away.x, away.y)
  await nextPaint(page)
  const before = await words()
  await page.mouse.move(at.x, at.y)
  // Why: EZ-6 (an explanation stands S-439 after the pointer stops) -- a new explanation ends the wait, and a
  // Why: place that puts none up is read once S-439 and its allowance have passed.
  await page
    .waitForFunction(
      (was: string) => {
        const now = (document.querySelector('[data-role="Tooltip"]')?.textContent ?? '').trim()
        return now !== '' && now !== was
      },
      before,
      { timeout: TASK_HINT_MS + HINT_ALLOWANCE_MS },
    )
    .catch(() => undefined)
  return { before, after: await words() }
}

interface Box4 {
  readonly x: number
  readonly y: number
  readonly width: number
  readonly height: number
}

interface Probe {
  readonly rows: readonly string[]
  // Why: answersWhileHeld is SL-3/PTD-1/GR-19's while-held answer; placesNothing
  // Why: is PTD-4a/MK-12/SK-1's "no shape placed"; answersSilently is SK-4's own.
  readonly expect: 'answers' | 'answersWhileHeld' | 'placesNothing' | 'answersSilently'
  // Why: runs before the baseline reading -- otherwise a row needing something
  // Why: armed first reads the setting-up itself as the answer (measured, SK-4).
  readonly setUp?: (page: Page, at: Geometry) => Promise<void>
  readonly act: (page: Page, at: Geometry) => Promise<number | null>
}

async function calm(page: Page): Promise<void> {
  // Why: NT-7's answers are word buttons spelled Yes / No in every language,
  // Why: with no row of T-109; No puts a question down without changing the document.
  // Spec: NT-7, U-55, W-4, FR-038
  for (const selector of [
    '[data-notification]',
    `[data-role="Confirmation Message"] button:text-is("No")`,
    '[data-icon="IC-52"]',
  ]) {
    for (let guard = 0; guard < 4; guard += 1) {
      const control = await page.$(selector)
      if (control === null) break
      const clicked = await control.click({ timeout: 2_000 }).then(() => true, () => false)
      if (!clicked) break
      await nextPaint(page)
    }
  }
  await page.keyboard.press('Escape')
  await nextPaint(page)
  await page.keyboard.press('Escape')
  await nextPaint(page)
  await page.evaluate(() =>
    document.fullscreenElement === null ? undefined : document.exitFullscreen().catch(() => undefined),
  )
  // Why: SK-14 toggles the palette and later probes press its entrances, so
  // Why: it is put back here through IC-7, the same route SK-14 itself uses.
  if ((await page.$('[data-role="Command Palette"]')) === null) {
    const toggle = await page.$('[data-icon="IC-7"]')
    if (toggle !== null) {
      await toggle.click({ timeout: 3_000 }).catch(() => undefined)
      await page.waitForSelector('[data-role="Command Palette"]', { timeout: 3_000 }).catch(() => undefined)
    }
  }
}

// Why: page.click reports the same "Timeout 8000ms exceeded" whichever of
// Why: four causes applies, so they are read apart here for couldNotBePressed.
/** @purity non-pure */
async function press(page: Page, icon: string): Promise<null> {
  const selector = `[data-icon="${icon}"]`
  try {
    await page.click(selector, { timeout: 8_000 })
  } catch (thrown) {
    const seen = await page.evaluate((wanted: string) => {
      const entry = document.querySelector(wanted)
      if (entry === null) return 'not in the page'
      const box = entry.getBoundingClientRect()
      if (box.width < 1 || box.height < 1) return `drawn with no size (${box.width}x${box.height})`
      const middle = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2)
      if (middle === null) return `at (${Math.round(box.x)}, ${Math.round(box.y)}), outside the window`
      if (middle !== entry && !entry.contains(middle)) {
        const over = middle.closest('[data-role]')
        return `covered by ${over === null ? middle.tagName : String(over.getAttribute('data-role'))}`
      }
      // Spec: FR-029
      if (entry.getAttribute('aria-disabled') === 'true' || entry.getAttribute('data-enabled') === 'false') {
        return 'reachable but turned off by the tool (aria-disabled), so its rule was not met'
      }
      return 'reachable and not turned off, and the press still failed'
    }, selector)
    throw new Error(
      `${icon} could not be pressed: ${seen} -- ${
        thrown instanceof Error ? thrown.message.split('\n')[0] ?? '' : String(thrown)
      }`,
    )
  }
  return null
}

async function selectBar(page: Page, at: Geometry): Promise<void> {
  await page.mouse.click(at.barBody.x, at.barBody.y)
  // Why: MK-13 (a second press on the same bar inside the host's double-click interval is a double-click, and the
  // Why: acts press that bar again) -- elapsed time is what this case tests.
  await page.waitForTimeout(250)
}

// Why: selectBar alone is not enough -- FR-085 (MUST) keeps the panel's task group
// Why: selection separate from the schedule area's, so SK-4 needs one task group here.
/** @purity non-pure */
async function selectOneTaskGroup(page: Page): Promise<void> {
  const rows = page.locator('[data-depth]')
  const drawn = await rows.count()
  if (drawn === 0) throw new Error('SK-4 needs a task group of the Task Group Panel to take a copy of')
  // Spec: FR-018
  await rows.nth(drawn > 1 ? 1 : 0).click({ timeout: 5_000 })
  await nextPaint(page)
}

async function stroke(page: Page, keys: string): Promise<null> {
  await page.keyboard.press(keys)
  return null
}

// Spec: FR-071, SK-15
async function fullScreenStroke(page: Page): Promise<null> {
  await page.keyboard.press('F11')
  // Why: FR-071 answers F11 by entering full screen or by telling RS-59; either ends the wait, and the checks below
  // Why: name what was missing.
  await page
    .waitForFunction(() => document.fullscreenElement !== null || document.querySelectorAll('[data-notification]').length > 0, undefined, { timeout: 5_000 })
    .catch(() => undefined)
  await nextPaint(page)
  const seen = await page.evaluate(() => {
    const keys = ((window as unknown as { __grsKeys?: KeyboardEvent[] }).__grsKeys ?? []).filter(
      (one) => one.key === 'F11',
    )
    const entry = document.querySelector('[data-icon="IC-11"]')
    return {
      prevented: keys.length > 0 && keys.every((one) => one.defaultPrevented),
      entered: document.fullscreenElement === document.documentElement,
      held: document.fullscreenElement !== null,
      pressed: entry !== null && entry.getAttribute('aria-pressed') === 'true',
      told: document.querySelectorAll('[data-notification]').length > 0,
    }
  })
  if (!seen.prevented) {
    throw new Error('SK-15: the F11 keydown kept its browser default -- FR-071 (MUST) has it stopped')
  }
  if (!seen.entered && !seen.told) {
    throw new Error('SK-15: F11 neither put document.documentElement in full screen nor told RS-59 -- FR-071 (MUST)')
  }
  if (seen.pressed !== seen.held) {
    throw new Error(
      `SK-15: IC-11 drawn pressed=${String(seen.pressed)} while document.fullscreenElement is ` +
        `${seen.held ? 'set' : 'null'} -- FR-071 (MUST NOT) does not let the ask alone move S-99f`,
    )
  }
  return null
}

// Why: order is part of the reading -- SL-2's replacement can only be seen
// Why: after SL-1 has made a selection, so probes run in the table's order.
// Spec: SK-16, T-036
const TIME_ZOOM_IN = 'Shift+='

// Spec: FR-039, T-252, DS-4, S-1
const TIME_ZOOM_STEPS = 12

// Why: the one place the GR-14 probe put a comment box, for its act to grab.
let placedCommentBoxTip: Spot | null = null

function fixableDocumentText(): string {
  const base = JSON.parse(taskGroupsDocument({ rows: 2, parentTaskOf: {} })) as {
    scheduleData: { project: { statusDate: string | null }; tasks: Record<string, unknown>[] }
  }
  base.scheduleData.project.statusDate = '2027-05-31T17:00:00'
  const dates: Record<number, readonly [string, string, string?]> = {
    1: ['2027-05-10', '2027-05-14'],
    2: ['2027-05-17', '2027-05-21', '2027-05-28'],
  }
  for (const task of base.scheduleData.tasks) {
    const given = dates[task['uid'] as number]
    if (given === undefined) continue
    task['start'] = `${given[0]}T08:00:00`
    task['finish'] = `${given[1]}T17:00:00`
    if (given[2] !== undefined) {
      task['actualStart'] = `${given[2]}T08:00:00`
      task['actualStop'] = `${given[2]}T17:00:00`
    }
    if (task['uid'] === 2) task['predecessorLinks'] = [{ predecessorUid: 1, type: 1 }]
  }
  return JSON.stringify(base)
}

const PROBES: readonly Probe[] = [
  { rows: ['MK-1'], expect: 'answers', act: async (p, g) => { await wheelAt(p, g.barBody, [], 400); return null } },
  { rows: ['MK-2'], expect: 'answers', act: async (p, g) => { await wheelAt(p, g.barBody, ['Control'], -300); return null } },
  { rows: ['MK-3'], expect: 'answers', act: async (p, g) => { await wheelAt(p, g.barBody, ['Shift'], -300); return null } },
  { rows: ['MK-4'], expect: 'answers', act: async (p, g) => { await wheelAt(p, g.barBody, ['Alt'], -300); return null } },
  { rows: ['MK-5'], expect: 'answers', act: async (p, g) => { await wheelAt(p, g.barBody, ['Control', 'Shift'], 400); return null } },
  {
    // Spec: ZO-6
    rows: ['MK-6', 'PTD-5', 'SL-3'],
    expect: 'answersWhileHeld',
    act: async (p, g) => {
      if (g.empty === null) throw new Error('PTD-5 needs a place in the schedule area with nothing drawn under it')
      return dragFrom(p, g.empty, -260, -90)
    },
  },
  {
    rows: ['MK-7', 'PTD-1'],
    expect: 'answers',
    act: async (p, g) => {
      await p.keyboard.down('Control')
      const held = await dragFrom(p, g.barBody, 180, 60)
      await p.keyboard.up('Control')
      return held
    },
  },
  { rows: ['MK-8', 'PTD-3', 'GA-9', 'SL-7'], expect: 'answers', act: async (p, g) => dragFrom(p, g.barBody, 140, 0) },
  { rows: ['MK-9'], expect: 'answers', act: async (p) => press(p, 'IC-12') },
  {
    // Spec: GR-19
    rows: ['MK-9a', 'GR-19'],
    expect: 'answers',
    act: async (p, g) => {
      if (g.paletteBand === null) throw new Error('GR-19 needs the palette grab band (IC-53 marks it)')
      return dragFrom(p, g.paletteBand, -140, 90)
    },
  },
  {
    rows: ['MK-10'],
    expect: 'answers',
    setUp: selectBar,
    act: async (p) => stroke(p, 'Control+s'),
  },
  {
    rows: ['MK-11', 'SL-6'],
    expect: 'answers',
    setUp: selectBar,
    act: async (p, g) => {
      if (g.empty === null) throw new Error('MK-11 needs an empty place to click')
      await p.mouse.click(g.empty.x, g.empty.y)
      return null
    },
  },
  {
    // Why: the row forbids writing that nothing happens, so what is judged is that the combination places
    // no shape; the host's own default is left to the host.
    rows: ['MK-12'],
    expect: 'placesNothing',
    act: async (p, g) => {
      if (g.empty === null) throw new Error('MK-12 needs an empty place to drag from')
      await p.keyboard.down('Alt')
      const held = await dragFrom(p, g.empty, 120, 40)
      await p.keyboard.up('Alt')
      return held
    },
  },
  {
    rows: ['MK-13', 'GR-10'],
    expect: 'answers',
    act: async (p, g) => {
      await p.mouse.dblclick(g.barBody.x, g.barBody.y)
      await nextPaint(p)
      return null
    },
  },

  {
    rows: ['AR-2', 'PTD-4'],
    expect: 'answers',
    setUp: async (p) => { await press(p, 'IC-23') },
    act: async (p, g) => {
      if (g.empty === null) throw new Error('PTD-4 needs an empty place to draw a task in')
      return dragFrom(p, g.empty, 220, 0)
    },
  },
  {
    rows: ['AR-3'],
    expect: 'answers',
    // Why: IC-50 opens the milestone shapes; IC-27..IC-34 are not drawn until it has.
    setUp: async (p) => {
      await press(p, 'IC-50')
      await p.waitForSelector('[data-icon="IC-27"]', { state: 'visible', timeout: 5_000 }).catch(() => undefined)
    },
    act: async (p) => press(p, 'IC-27'),
  },
  {
    // Why: the arm is taken in setUp, because arming marks the palette and that marking is a screen
    // change of its own.
    rows: ['AR-4', 'PTD-4a'],
    expect: 'placesNothing',
    setUp: async (p) => { await press(p, 'IC-61') },
    act: async (p, g) => {
      if (g.empty === null) throw new Error('PTD-4a needs an empty place to drag in')
      return dragFrom(p, g.empty, 200, 0)
    },
  },
  { rows: ['AR-5'], expect: 'answers', act: async (p) => press(p, 'IC-35') },
  { rows: ['AR-6'], expect: 'answers', act: async (p) => press(p, 'IC-36') },
  {
    // Why: AR-7 armed by IC-142 selects a bar released without a drag; the arm
    // Why: is taken in setUp, as for AR-4, since arming changes the screen itself.
    rows: ['AR-7'],
    expect: 'answers',
    setUp: async (p) => { await press(p, 'IC-142'); await nextPaint(p) },
    act: async (p, g) => { await p.mouse.click(g.barBody.x, g.barBody.y); return null },
  },
  {
    // Why: something has to be armed for the release to show.
    rows: ['AR-1'],
    expect: 'answers',
    setUp: async (p) => { await press(p, 'IC-23'); await nextPaint(p) },
    act: async (p) => { await p.keyboard.press('Escape'); return null },
  },

  {
    rows: ['SL-1', 'SL-8'],
    expect: 'answers',
    act: async (p, g) => { await p.mouse.click(g.barBody.x, g.barBody.y); return null },
  },
  {
    rows: ['SL-2'],
    expect: 'answers',
    setUp: selectBar,
    act: async (p, g) => {
      if (g.otherBar === null) throw new Error('SL-2 needs a second bar to replace the selection with')
      await p.mouse.click(g.otherBar.x, g.otherBar.y)
      return null
    },
  },
  {
    rows: ['SL-4'],
    expect: 'answers',
    setUp: selectBar,
    act: async (p, g) => {
      if (g.otherBar === null) throw new Error('SL-4 needs a second target to widen the selection onto')
      await p.keyboard.down('Shift')
      await p.mouse.click(g.otherBar.x, g.otherBar.y)
      await p.keyboard.up('Shift')
      return null
    },
  },
  { rows: ['SL-5', 'SK-2'], expect: 'answers', setUp: selectBar, act: async (p) => stroke(p, 'Control+a') },
  {
    rows: ['SL-7a', 'GA-2'],
    expect: 'answers',
    setUp: selectBar,
    act: async (p, g) => dragFrom(p, g.barFinish, 90, 0),
  },
  { rows: ['GA-1'], expect: 'answers', setUp: selectBar, act: async (p, g) => dragFrom(p, g.barStart, -90, 0) },
  {
    // Spec: FR-034
    rows: ['SL-7b'],
    expect: 'answers',
    setUp: async (p, g) => {
      if (g.otherBar === null) {
        throw new Error('SL-7b needs a second target: an order is what FR-034 reads')
      }
      // Why: the mark count alone says nothing (dashed elements exist before any
      // Why: selection), so it is read three times and the steps between judged.
      const marks = async (): Promise<number> =>
        p.evaluate(() => {
          const svg = document.querySelector('[data-role="Schedule Canvas"] svg')
          return svg === null ? -1 : svg.querySelectorAll('[stroke-dasharray]').length
        })
      const atFirst = await marks()
      await p.mouse.click(g.barBody.x, g.barBody.y)
      await nextPaint(p)
      const afterOne = await marks()
      await p.keyboard.down('Shift')
      await p.mouse.click(g.otherBar.x, g.otherBar.y)
      await p.keyboard.up('Shift')
      // Why: the entrance turns on once the selection has an order; the check below names a press that did not take.
      await p
        .waitForFunction(() => document.querySelector('[data-icon="IC-37"]')?.getAttribute('data-enabled') === 'true', undefined, { timeout: 5_000 })
        .catch(() => undefined)
      // Why: the entrance is turned off until the selection has an order --
      // Why: read here so a setting-up that did not take is named, not timed out.
      const armed = await p.evaluate(() => {
        const entry = document.querySelector('[data-icon="IC-37"]')
        const svg = document.querySelector('[data-role="Schedule Canvas"] svg')
        return {
          enabled: entry === null ? 'no entry' : String(entry.getAttribute('data-enabled')),
          marked: svg === null ? -1 : svg.querySelectorAll('[stroke-dasharray]').length,
        }
      })
      if (armed.enabled !== 'true') {
        throw new Error(
          `two presses left the alignment entrance turned off (data-enabled=${armed.enabled}); ` +
            `dashed elements went ${String(atFirst)} -> ${String(afterOne)} -> ` +
            `${String(armed.marked)} across the plain press at (${String(g.barBody.x)}, ` +
            `${String(g.barBody.y)}) and the Shift press at (${String(g.otherBar.x)}, ` +
            `${String(g.otherBar.y)}) -- a step of one each time is a press that took`,
        )
      }
    },
    act: async (p) => press(p, 'IC-37'),
  },

  {
    // Why: IC-45 is the Dual Cursor entrance, taken in setUp so that what is read is the press and not
    // the entering.
    rows: ['PTD-2'],
    expect: 'answers',
    setUp: async (p) => { await press(p, 'IC-45'); await nextPaint(p) },
    act: async (p, g) => {
      await p.mouse.click(g.barBody.x, g.barBody.y)
      await nextPaint(p)
      await p.keyboard.press('Escape')
      return null
    },
  },

  {
    rows: ['GR-20'],
    expect: 'answers',
    act: async (p, g) => {
      if (g.taskGroupGrab === null) throw new Error('GR-20 needs the task group grab mark in the Task Group Panel')
      return dragFrom(p, g.taskGroupGrab, 0, 120)
    },
  },
  {
    // Why: GR-22's band wins over what lies under it, and FR-052 moves the panel edge with it.
    rows: ['GR-22'],
    expect: 'answers',
    act: async (p) => {
      const bandAt = async (): Promise<{ x: number; y: number; hit: boolean } | null> =>
        p.evaluate(() => {
          const band = document.querySelector('[data-role="Panel Divider"]')
          if (band === null) return null
          const r = band.getBoundingClientRect()
          if (r.width < 1 || r.height < 1) return null
          const x = Math.round(r.left + r.width / 2)
          const palette = document.querySelector('[data-role="Command Palette"]')
          // Why: table T-337 draws the Command Palette (UZ-5) in front of this
          // Why: band (UZ-10), and its first corner sits on the Task Group Lanes's edge,
          // Why: so a stretch it covers is passed over rather than read as GR-22's.
          for (let y = Math.round(r.top + Math.min(r.height / 2, 200)); y < r.bottom - 4; y += 40) {
            const top = document.elementFromPoint(x, y)
            if (top !== null && palette !== null && palette.contains(top)) continue
            return { x, y, hit: top === band }
          }
          return null
        })
      const before = await bandAt()
      if (before === null) throw new Error('GR-22 needs a Panel Divider band (U-24) on the screen')
      if (!before.hit) {
        throw new Error(`GR-22: the middle of the Panel Divider band (${String(before.x)}, ${String(before.y)}) does not reach the band`)
      }
      const held = await dragFrom(p, { x: before.x, y: before.y }, 80, 0)
      await settled(p)
      const after = await bandAt()
      if (after === null || Math.abs(after.x - before.x) < 10) {
        throw new Error(
          `GR-22: the Panel Divider band was dragged 80px and stayed at x=${String(before.x)} -> ` +
            `${after === null ? 'gone' : String(after.x)} (FR-052)`,
        )
      }
      return held
    },
  },
  {
    rows: ['GR-16', 'SK-20'],
    expect: 'answers',
    act: async (p, g) => {
      await press(p, 'IC-44')
      await settled(p)
      const found = await geometryOf(p)
      const line = found.statusLine ?? g.statusLine
      if (line === null) throw new Error('GR-16 needs the status date line IC-44 puts out')
      return dragFrom(p, line, 120, 0)
    },
  },
  {
    // Why: HF-6 puts a task group's controls out on hover, and moved folds the body's
    // Why: hash in -- so the pointer is revealed in setUp, before the baseline,
    // Why: leaving the click in the act as the only new thing the baseline lacks.
    rows: ['GA-19'],
    expect: 'answers',
    setUp: async (p, g) => {
      if (g.dependency !== null) await reveal(p, g.dependency)
    },
    act: async (p, g) => {
      if (g.dependency === null) {
        throw new Error(
          g.dependencyLines === 0
            ? 'GA-19 could not be pressed: the drawing put out no dependency line at this zoom'
            : `GA-19 could not be pressed: ${String(g.dependencyLines)} dependency lines are drawn ` +
              'and no point on one of them is in the schedule area and clear of every bar',
        )
      }
      await p.mouse.click(g.dependency.x, g.dependency.y)
      return null
    },
  },
  {
    // Spec: FR-013
    rows: ['GA-18'],
    expect: 'answers',
    setUp: selectBar,
    act: async (p, g) => {
      const at = { x: g.barFinish.x + 14, y: g.barFinish.y }
      await reveal(p, at)
      await p.mouse.click(at.x, at.y)
      return null
    },
  },
  {
    // Spec: FR-044
    rows: ['GA-20'],
    expect: 'answers',
    setUp: selectBar,
    act: async (p, g) => {
      const at = { x: g.barFinish.x + 30, y: g.barFinish.y }
      await reveal(p, at)
      await p.mouse.click(at.x, at.y)
      return null
    },
  },
  {
    // Spec: AS-1
    rows: ['GR-11'],
    expect: 'answers',
    setUp: selectBar,
    act: async (p, g) => {
      const at = { x: g.barFinish.x + 46, y: g.barFinish.y }
      await reveal(p, at)
      await p.mouse.dblclick(at.x, at.y)
      return null
    },
  },
  { rows: ['GA-3'], expect: 'answers', setUp: selectBar, act: async (p, g) => dragFrom(p, { x: g.barStart.x + 4, y: g.barStart.y + 9 }, -70, 0) },
  { rows: ['GA-4'], expect: 'answers', setUp: selectBar, act: async (p, g) => dragFrom(p, { x: g.barFinish.x - 4, y: g.barFinish.y + 9 }, 70, 0) },
  { rows: ['GA-5'], expect: 'answers', setUp: selectBar, act: async (p, g) => dragFrom(p, { x: g.barStart.x + 10, y: g.barStart.y + 9 }, 30, 0) },
  { rows: ['GA-6'], expect: 'answers', setUp: selectBar, act: async (p, g) => dragFrom(p, { x: g.barStart.x + 26, y: g.barStart.y + 9 }, 40, 0) },
  { rows: ['GA-7'], expect: 'answers', setUp: selectBar, act: async (p, g) => dragFrom(p, { x: g.barStart.x + 2, y: g.barStart.y - 8 }, 60, 0) },
  { rows: ['GA-8'], expect: 'answers', setUp: selectBar, act: async (p, g) => dragFrom(p, { x: g.barFinish.x - 2, y: g.barFinish.y + 8 }, -60, 0) },
  {
    // Spec: AR-5, PTD-4
    // Why: a placed comment box is selected and takes the text at once, so the first Escape leaves
    // Why: the text field and only the second one puts the entrance down; the box is then grabbed by its tip
    // Why: where it was placed, because the empty place measured after the placing is another one.
    rows: ['GR-14'],
    expect: 'answers',
    setUp: async (p, g) => {
      await press(p, 'IC-35')
      if (g.empty === null) return
      placedCommentBoxTip = g.empty
      await p.mouse.click(g.empty.x, g.empty.y)
      await nextPaint(p)
      await p.keyboard.press('Escape')
      await nextPaint(p)
      await p.keyboard.press('Escape')
      await nextPaint(p)
    },
    act: async (p) => {
      if (placedCommentBoxTip === null) throw new Error('GR-14 needs an empty place to put a comment box in')
      return dragFrom(p, placedCommentBoxTip, 90, 40)
    },
  },
  { rows: ['GA-16'], expect: 'answers', setUp: selectBar, act: async (p, g) => dragFrom(p, { x: g.barBody.x, y: g.barBody.y + 9 }, 60, 0) },
  { rows: ['GA-17'], expect: 'answers', setUp: selectBar, act: async (p, g) => dragFrom(p, { x: g.barBody.x + 12, y: g.barBody.y + 9 }, 40, 0) },
  {
    rows: ['GR-23'],
    expect: 'answers',
    setUp: async (p, g) => {
      await p.keyboard.press('Escape')
      await nextPaint(p)
      if (g.empty !== null) await p.mouse.click(g.empty.x, g.empty.y)
      await nextPaint(p)
    },
    act: async (p, g) => {
      await p.mouse.click(g.barBody.x, g.barBody.y)
      return null
    },
  },

  {
    rows: ['SK-3'],
    expect: 'answers',
    setUp: selectBar,
    act: async (p) => {
      await p.keyboard.press('Delete')
      await nextPaint(p)
      // Why: a question is owed only where T-234 has a row, so its absence is
      // Why: not a failure; an answered question that still stands is.
      // Spec: NT-7, U-55, T-234
      const asked = '[data-role="Confirmation Message"]'
      const yes = await p.$(`${asked} button:text-is("Yes")`)
      if (yes !== null) {
        await yes.click({ timeout: 3_000 })
        await p.waitForSelector(asked, { state: 'detached', timeout: 5_000 }).catch(() => undefined)
        if ((await p.$(asked)) !== null) {
          throw new Error('SK-3: Yes was pressed on the NT-7 question and the question still stands')
        }
      }
      return null
    },
  },
  {
    // Why: FR-033 (MUST) keeps a copy inside the application and writes, draws
    // Why: and changes nothing, so silence is the answer and a notification the refusal.
    rows: ['SK-4'],
    expect: 'answersSilently',
    setUp: async (p) => selectOneTaskGroup(p),
    act: async (p) => stroke(p, 'Control+c'),
  },
  {
    rows: ['SK-5'],
    expect: 'answers',
    setUp: async (p, g) => {
      await selectBar(p, g)
      await p.keyboard.press('Control+c')
      await nextPaint(p)
    },
    act: async (p) => stroke(p, 'Control+v'),
  },
  { rows: ['SK-6'], expect: 'answers', setUp: selectBar, act: async (p) => stroke(p, 'Control+z') },
  { rows: ['SK-7'], expect: 'answers', setUp: selectBar, act: async (p) => stroke(p, 'Control+y') },
  {
    // Spec: T-028, IN-4
    rows: ['SK-8'],
    expect: 'answers',
    setUp: async (p) => { await press(p, 'IC-22'); await nextPaint(p) },
    act: async (p) => stroke(p, 'Escape'),
  },
  { rows: ['SK-9'], expect: 'answers', setUp: selectBar, act: async (p) => stroke(p, 'F2') },
  { rows: ['SK-10', 'IO-2'], expect: 'answers', setUp: selectBar, act: async (p) => stroke(p, 'Control+o') },
  { rows: ['SK-12'], expect: 'answers', setUp: selectBar, act: async (p) => stroke(p, 'Control+Shift+E') },
  { rows: ['SK-13'], expect: 'answers', setUp: selectBar, act: async (p) => stroke(p, 'F1') },
  { rows: ['SK-14'], expect: 'answers', setUp: selectBar, act: async (p) => stroke(p, 'p') },
  { rows: ['SK-15'], expect: 'answers', setUp: selectBar, act: async (p) => fullScreenStroke(p) },
  { rows: ['SK-16'], expect: 'answers', setUp: selectBar, act: async (p) => zoomStroke(p, 'Shift+=', 'time', 'in') },
  { rows: ['SK-16b'], expect: 'answers', setUp: selectBar, act: async (p) => zoomStroke(p, 'Shift+-', 'time', 'out') },
  {
    // Why: MK-4's three notches leave the vertical axis at its FR-016 ceiling, where
    // Why: Alt+= has nothing left to take; one notch out in setUp leaves it room,
    // Why: and SK-16c still starts from where it started before.
    // Spec: FR-016, SK-16a, SK-16c, MK-4
    rows: ['SK-16a'],
    expect: 'answers',
    setUp: async (p) => {
      await p.keyboard.press('Alt+-')
      await settled(p)
      await selectBar(p, await geometryOf(p))
    },
    act: async (p) => zoomStroke(p, 'Alt+=', 'row', 'in'),
  },
  { rows: ['SK-16c'], expect: 'answers', setUp: selectBar, act: async (p) => zoomStroke(p, 'Alt+-', 'row', 'out') },
  {
    rows: ['SK-22'],
    expect: 'answers',
    setUp: async (p, g) => scaleStepSetUp(p, g, SCALE_DOWN),
    act: async (p) => scaleStroke(p, SCALE_UP, 1),
  },
  {
    rows: ['SK-23'],
    expect: 'answers',
    setUp: async (p, g) => scaleStepSetUp(p, g, SCALE_UP),
    act: async (p) => scaleStroke(p, SCALE_DOWN, -1),
  },
  { rows: ['SK-18'], expect: 'answers', setUp: selectBar, act: async (p) => stroke(p, 'f') },
  {
    // Why: SK-19's second stage needs the panel up and nothing held; the panel is put up through IC-17 in
    // the App Header, since after SK-18's fit a double-click no longer lands on a Task's bar (MK-13).
    rows: ['SK-19'],
    expect: 'answers',
    setUp: async (p, g) => {
      await selectBar(p, g)
      await press(p, 'IC-17')
      await settled(p)
      // Why: a notification left standing would eat the press below, and the reading would be NT-8's put-away
      // rather than the panel's.
      const telling = await p.$('[data-notification]')
      if (telling !== null) await telling.click({ timeout: 2_000 }).catch(() => undefined)
    },
    act: async (p) => stroke(p, 'Enter'),
  },
  { rows: ['SK-21'], expect: 'answers', setUp: selectBar, act: async (p) => stroke(p, 'Control+r') },
  // Why: calm answers the FR-095 question with No, so nothing is discarded.
  { rows: ['SK-25'], expect: 'answers', setUp: selectBar, act: async (p) => stroke(p, 'n') },
  { rows: ['SK-24'], expect: 'answers', act: async (p) => stroke(p, 'Control+f') },
  {
    // Why: the act judges for itself, as GR-22's does -- a redraw alone would read as moved.
    rows: ['GR-24'],
    expect: 'answers',
    setUp: async (p) => {
      await p.keyboard.press('Control+f')
      await p.waitForSelector('[data-role="Search Window"]', { state: 'visible', timeout: 5_000 }).catch(() => undefined)
    },
    act: async (p) => {
      const before = await searchWindowPlaces(p)
      if (before === null || before.band === null) throw new Error('GR-24 needs the Search Window heading row (SK-24 opens it)')
      const held = await dragFrom(p, before.band, 60, -120)
      await settled(p)
      const after = await searchWindowPlaces(p)
      if (after === null || (after.box.x === before.box.x && after.box.y === before.box.y)) {
        throw new Error('GR-24: the Search Window heading row was dragged and the panel stayed (SV-10)')
      }
      return held
    },
  },
  {
    rows: ['GR-25'],
    expect: 'answers',
    setUp: async (p) => {
      await p.keyboard.press('Control+f')
      await p.waitForSelector('[data-role="Search Window"]', { state: 'visible', timeout: 5_000 }).catch(() => undefined)
    },
    act: async (p) => {
      const before = await searchWindowPlaces(p)
      if (before === null) throw new Error('GR-25 needs the Search Window (SK-24 opens it)')
      const edge = { x: before.box.x + before.box.width - 1, y: before.box.y + before.box.height / 2 }
      const held = await dragFrom(p, edge, 80, 0)
      await settled(p)
      const after = await searchWindowPlaces(p)
      if (after === null || after.box.width === before.box.width) {
        throw new Error('GR-25: the right edge of the Search Window was dragged and its width stayed (SV-11; DFC-1286: S-426 has no value)')
      }
      return held
    },
  },
  {
    // Why: the act judges for itself, as GR-24's does -- a redraw alone would read as moved.
    rows: ['GR-28'],
    expect: 'answers',
    setUp: async (p) => {
      await p.keyboard.press('Control+f')
      await p.waitForSelector('[data-role="Search Window"]', { state: 'visible', timeout: 5_000 }).catch(() => undefined)
    },
    act: async (p) => {
      const before = await searchColumnBorder(p)
      if (before === null) throw new Error('GR-28 needs the Search Window heading row (SK-24 opens it)')
      const held = await dragFrom(p, before.border, 60, 0)
      await settled(p)
      const after = await searchColumnBorder(p)
      if (after === null || after.width === before.width) {
        throw new Error('GR-28: the first column border of the Search Window was dragged and the column kept its width (SV-18)')
      }
      return held
    },
  },
  {
    // Why: pressed rather than passed over: the sweep arms a shape first, then presses every key that
    // could plausibly place one.
    rows: ['SK-1', 'SK-1a'],
    expect: 'placesNothing',
    // Why: the pointer sits over PTD-4's empty place, and Enter also closes
    // Why: SK-19's panel -- a widen-on-close would move the shape count too.
    setUp: async (p, g) => {
      await p.keyboard.press('Escape')
      await nextPaint(p)
      await press(p, 'IC-23')
      if (g.empty !== null) await p.mouse.move(g.empty.x, g.empty.y)
      await nextPaint(p)
    },
    // Why: arrow keys are not pressed -- MK-10 (MUST NOT) leaves them to the
    // Why: host, so they would scroll the page instead of testing placement.
    act: async (p) => {
      for (const one of ['Enter', 'Space']) {
        await p.keyboard.press(one)
        await nextPaint(p)
      }
      await p.keyboard.press('Escape')
      return null
    },
  },

  ...(['IO-1', 'IO-2', 'IO-3', 'IO-4', 'IO-7'] as const).map(
    (format): Probe => ({
      rows: [format],
      expect: 'answers',
      act: async (p) => {
        await press(p, 'IC-2')
        await p.waitForSelector(`[data-format="${format}"]`, { timeout: 8_000 })
        const before = await outwardCount(p)
        await p.click(`[data-format="${format}"]`)
        await untilOutwardMoves(p, before)
        return null
      },
    }),
  ),
  {
    // Spec: IO-8, FR-134, RW-7
    rows: ['IO-8'],
    expect: 'answers',
    setUp: async (p) => {
      await press(p, 'IC-107')
      await p.waitForSelector('[data-icon="IC-140"]', { timeout: 8_000 })
    },
    act: async (p) => {
      const before = await outwardCount(p)
      await press(p, 'IC-140')
      await untilOutwardMoves(p, before)
      return null
    },
  },
  {
    rows: ['IO-6'],
    expect: 'answers',
    act: async (p) => {
      const before = await outwardCount(p)
      await press(p, 'IC-3')
      // Why: the picture reaches the seam about 350 ms after the press (500 ms loaded), past
      // Why: one QUIET_MS pair, and leaves the drawing unchanged, so settled() read it before it came.
      await untilOutwardMoves(p, before)
      return null
    },
  },
  {
    // Spec: IO-10, FR-068
    // Why: IC-115 hands the schema to the download and writes the prompt to the clipboard in one press.
    rows: ['IO-10'],
    expect: 'answers',
    act: async (p) => {
      const before = await outwardCount(p)
      await press(p, 'IC-115')
      await untilOutwardMoves(p, before)
      return null
    },
  },

  {
    // Why: late in the list -- the copy is a new bar, and the widest-bar
    // Why: geometry of the probes before it should not have to step round it.
    // Spec: FR-033, T-308
    rows: ['MK-15', 'PTD-7'],
    expect: 'answers',
    setUp: selectBar,
    act: async (p, g) => {
      await p.keyboard.down('Control')
      const held = await dragFrom(p, g.barBody, 120, 60)
      await p.keyboard.up('Control')
      return held
    },
  },
  {
    // Why: T-270 moves by the drawn task group tops crossed and a task group can be taller than any fixed reach
    // Why: (DFC-2300), so the release is aimed into the next drawn task group and the act judges for itself.
    rows: ['MK-16'],
    expect: 'answers',
    setUp: selectBar,
    act: async (p, g) => {
      const uid = await taskUidAt(p, g.barBody)
      const before = await planTaskGroupOf(p, uid)
      const intoY = await nextTaskGroupY(p, g.barBody)
      await p.keyboard.down('Shift')
      const held = await dragFrom(p, g.barBody, 120, intoY - g.barBody.y)
      await p.keyboard.up('Shift')
      await settled(p)
      const after = await planTaskGroupOf(p, uid)
      if (after.row === before.row || Math.abs(after.left - before.left) >= 1) {
        throw new Error(
          `MK-16: task ${String(uid)} dragged with Shift into the next task group went from task group ${before.row} ` +
            `x ${String(before.left)} to task group ${after.row} x ${String(after.left)} (T-270: task groups move, dates do not)`,
        )
      }
      return held
    },
  },
  {
    // Why: GR-26 answers a resting pointer only (EZ-6), so the act judges the tooltip's
    // Why: words; the deadline sits a little past the bar's finish, where nothing else is drawn.
    rows: ['GR-26'],
    expect: 'answers',
    setUp: async (p, g) => {
      await openAgentApi(p)
      const uid = await taskUidAt(p, g.barBody)
      const pxPerDay = await p.evaluate(
        (asked: { uid: number; width: number; dayMs: number }) => {
          const api = (window as unknown as { grSchedulerAgentApi: { readDocument(): { scheduleData: { tasks: { uid: number; start: string; finish: string }[] } } } }).grSchedulerAgentApi
          const task = api.readDocument().scheduleData.tasks.find((one) => one.uid === asked.uid)
          if (task === undefined) return null
          const days = (Date.parse(`${task.finish}Z`) - Date.parse(`${task.start}Z`)) / asked.dayMs
          return days > 0 ? asked.width / days : null
        },
        { uid, width: g.barFinish.x - g.barStart.x, dayMs: DAY_MS },
      )
      if (pxPerDay === null) throw new Error(`GR-26: task ${String(uid)} has no plan span to set a deadline past`)
      const pastFinishDays = Math.max(1, Math.ceil(30 / pxPerDay))
      const accepted = await p.evaluate(
        async (asked: { uid: number; days: number; dayMs: number }) => {
          const api = (window as unknown as {
            grSchedulerAgentApi: {
              readDocument(): { scheduleData: { tasks: { uid: number; finish: string }[] } }
              readStamp(): unknown
              applyCommands(request: unknown): Promise<{ isAccepted: boolean }>
            }
          }).grSchedulerAgentApi
          const task = api.readDocument().scheduleData.tasks.find((one) => one.uid === asked.uid)
          if (task === undefined) return false
          const deadline = new Date(Date.parse(`${task.finish}Z`) + asked.days * asked.dayMs).toISOString().slice(0, 19)
          const answer = await api.applyCommands({ expectedStamp: api.readStamp(), commands: [{ type: 'editTask', taskUid: asked.uid, set: { deadline } }] })
          return answer.isAccepted
        },
        { uid, days: pastFinishDays, dayMs: DAY_MS },
      )
      if (!accepted) throw new Error(`GR-26: the Agent API refused a deadline on task ${String(uid)}`)
    },
    act: async (p, g) => {
      const uid = await taskUidAt(p, g.barBody)
      const mark = await p.evaluate((wanted: string) => {
        const drawn = document.querySelector(`[data-figure="${wanted}"]`)
        if (drawn === null) return null
        const r = drawn.getBoundingClientRect()
        return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) }
      }, `task-${String(uid)}-deadline`)
      if (mark === null) throw new Error(`GR-26: no deadline mark was drawn for task ${String(uid)} (FR-045)`)
      const words = await tooltipWordsAfterResting(p, mark, g.empty)
      if (words.after === '' || words.after === words.before) {
        throw new Error(`GR-26: resting on the deadline mark of task ${String(uid)} put up no new explanation (EZ-6, TL-2)`)
      }
      return null
    },
  },
  {
    // Why: the overlay is the document with every task moved back half its span, so half
    // Why: of each outline lies clear of its own bar (GR-27 yields to GR-23 where they overlap).
    rows: ['GR-27'],
    expect: 'answers',
    setUp: async (p) => {
      await openAgentApi(p)
      const movedBack = await p.evaluate((dayMs: number) => {
        const api = (window as unknown as { grSchedulerAgentApi: { exportJson(): unknown } }).grSchedulerAgentApi
        const exported = api.exportJson() as { exportedContent?: unknown } | string
        const text = typeof exported === 'string' ? exported : String(exported.exportedContent ?? '')
        const exportedDocument = JSON.parse(text) as { scheduleData: { tasks: { start: string | null; finish: string | null }[] } }
        let count = 0
        for (const task of exportedDocument.scheduleData.tasks) {
          if (task.start === null || task.finish === null) continue
          const start = Date.parse(`${task.start}Z`)
          const finish = Date.parse(`${task.finish}Z`)
          if (!(finish > start)) continue
          const back = Math.ceil((finish - start) / dayMs / 2) * dayMs
          task.start = new Date(start - back).toISOString().slice(0, 19)
          task.finish = new Date(finish - back).toISOString().slice(0, 19)
          count += 1
        }
        ;(window as unknown as { __grsNextOpen: unknown }).__grsNextOpen = {
          name: 'baseline.grs.json',
          text: JSON.stringify(exportedDocument),
        }
        return count
      }, DAY_MS)
      if (movedBack === 0) throw new Error('GR-27: the Agent API exported no task with a plan span to move back')
      try {
        await press(p, 'IC-4')
        // Why: the act below names it when no outline was drawn.
        await p
          .waitForFunction(() => document.querySelector('[data-role="Schedule Canvas"] [data-figure$="-baseline"]') !== null, undefined, { timeout: 8_000 })
          .catch(() => undefined)
      } finally {
        await p.evaluate(() => {
          ;(window as unknown as { __grsNextOpen: unknown }).__grsNextOpen = null
        })
      }
    },
    act: async (p, g) => {
      // Why: any drawn outline of a bar will do (a milestone's diamond leaves its
      // Why: box corners empty); up to a few are rested on, each clear of panels and bars.
      const found = await p.evaluate(() => {
        const canvas = document.querySelector('[data-role="Schedule Canvas"]')
        if (canvas === null) return { drawn: 0, spots: [] }
        const area = canvas.getBoundingClientRect()
        const outlines = [...canvas.querySelectorAll('[data-figure$="-baseline"]')]
        const spots: { key: string; x: number; y: number }[] = []
        for (const outline of outlines) {
          const key = outline.getAttribute('data-figure') ?? ''
          const plan = canvas.querySelector(`polygon[data-figure="${key.replace(/-baseline$/, '-plan')}"]`)
          if (plan === null) continue
          const o = outline.getBoundingClientRect()
          const right = Math.min(o.right, plan.getBoundingClientRect().left)
          if (right - o.left < 4 || o.height < 4) continue
          const x = Math.round((o.left + right) / 2)
          const y = Math.round(o.top + o.height / 2)
          if (x < area.left + 8 || x > area.right - 8 || y < area.top + 8 || y > area.bottom - 8) continue
          const top = document.elementFromPoint(x, y)
          if (top === null || !canvas.contains(top)) continue
          const over = top.closest('[data-figure]')?.getAttribute('data-figure') ?? ''
          if (/^task-\d+-(?:plan|actual|label|deadline)/.test(over)) continue
          spots.push({ key, x, y })
          if (spots.length === 4) break
        }
        return { drawn: outlines.length, spots }
      })
      if (found.spots.length === 0) {
        throw new Error(`GR-27: of ${String(found.drawn)} outlines drawn, none has a clear half in the open schedule area (FR-015, BL-2)`)
      }
      const tried: string[] = []
      for (const spot of found.spots) {
        const words = await tooltipWordsAfterResting(p, spot, g.empty)
        if (words.after !== '' && words.after !== words.before) return null
        tried.push(`${spot.key} at (${String(spot.x)}, ${String(spot.y)}): ${JSON.stringify(words.before)} -> ${JSON.stringify(words.after)}`)
      }
      throw new Error(`GR-27: resting on an outline put up no new explanation (EZ-6, TL-3): ${tried.join('; ')}`)
    },
  },

  // Why: GR-21 moves the display position, and geometryOf takes the widest
  // Why: bar wherever it now is -- nothing may follow this probe.
  {
    rows: ['GR-21'],
    expect: 'answers',
    // Why: after SK-18's fit the vertical grip is as long as its lane, so the view is put into a stated
    // place first; Escape first, because f typed into a field is a letter and not a shortcut.
    setUp: async (p) => {
      await p.keyboard.press('Escape')
      await nextPaint(p)
      await p.keyboard.press('f')
      await settled(p)
    },
    // Why: the horizontal lane, because after the fit only sideways still has something to scroll; answers,
    // not answersWhileHeld, since following the grip while held is not a question of the file:// scheme.
    // Why: answers alone would be vacuous, as any redraw moves the markup hashes; so the act judges the
    // display position itself and throws, which couldNotBePressed reports.
    act: async (p) => {
      let lane = await laneOf(p, 'horizontal')
      // Spec: FR-039, T-252, DS-4, S-1, SK-16
      // Why: DS-4 scales the day width too, so at the default display scale the
      // Why: fitted schedule sits inside its lane and GR-21 has nothing to move.
      for (let step = 0; step < TIME_ZOOM_STEPS; step += 1) {
        if (lane.gripLength < lane.trackLength - 1) break
        await p.keyboard.press(TIME_ZOOM_IN)
        await settled(p)
        lane = await laneOf(p, 'horizontal')
      }
      // Why: named rather than swallowed -- a grip as long as its lane says
      // Why: something about the document, not about GR-21.
      if (lane.gripLength >= lane.trackLength - 1) {
        throw new Error(
          `GR-21: the horizontal grip fills its lane (${String(Math.round(lane.gripLength))} of ` +
            `${String(Math.round(lane.trackLength))}px) after ${String(TIME_ZOOM_STEPS)} steps of ` +
            `${TIME_ZOOM_IN}, so nothing is left to scroll and the row cannot be pressed here`,
        )
      }
      const before = await drawingOf(p)
      const held = await dragFrom(p, lane.grip, 200, 0)
      await settled(p)
      if ((await drawingOf(p)) === before) {
        throw new Error(
          'GR-21: the horizontal lane grip was dragged 200px and the drawing did not move -- ' +
            'FR-051 has the display position follow the grip',
        )
      }
      return held
    },
  },
  {
    // Why: MK-17 is pressed only while the time of day is shown (FR-158), which the Agent API turns on;
    // Why: last in the list, as S-576 then stays on for whatever probe would come after it.
    // Spec: MK-17, SG-4, S-576
    rows: ['MK-17'],
    expect: 'answers',
    setUp: async (p) => {
      await openAgentApi(p)
      const accepted = await p.evaluate(async () => {
        const api = (window as unknown as {
          grSchedulerAgentApi: { readStamp(): unknown; applyCommands(request: unknown): Promise<{ isAccepted: boolean }> }
        }).grSchedulerAgentApi
        const answer = await api.applyCommands({ expectedStamp: api.readStamp(), commands: [{ type: 'editDocumentSettings', set: { isTimeOfDayVisible: true } }] })
        return answer.isAccepted
      })
      if (!accepted) throw new Error('MK-17: the Agent API refused to show the time of day (CM-111)')
      await settled(p)
      await selectBar(p, await geometryOf(p))
    },
    act: async (p, g) => {
      const uid = await taskUidAt(p, g.barBody)
      const finishOf = (): Promise<string | null> =>
        p.evaluate((wanted: number) => {
          const api = (window as unknown as {
            grSchedulerAgentApi: { readDocument(): { scheduleData: { tasks: { uid: number; finish: string | null }[] } } }
          }).grSchedulerAgentApi
          return api.readDocument().scheduleData.tasks.find((one) => one.uid === wanted)?.finish ?? null
        }, uid)
      const before = await finishOf()
      await p.keyboard.down('Alt')
      const held = await dragFrom(p, g.barFinish, 37, 0)
      await p.keyboard.up('Alt')
      await settled(p)
      const after = await finishOf()
      if (after === before) {
        throw new Error(`MK-17: the finish handle of task ${String(uid)} dragged with Alt left its finish at ${String(before)} (SG-4)`)
      }
      return held
    },
  },
  {
    // Spec: IO-9, FR-155, RW-20
    rows: ['IO-9'],
    expect: 'answers',
    setUp: async (p) => {
      let stage = 'hand the file over'
      try {
        await p.evaluate((text: string) => {
          ;(window as unknown as { __grsNextOpen: unknown }).__grsNextOpen = { name: 'fix-log.grs.json', text }
        }, fixableDocumentText())
        try {
          await press(p, 'IC-1')
          await p.waitForSelector('[data-icon="IC-71"]', { timeout: 8_000 })
          await press(p, 'IC-71')
          const proceed = await p
            .waitForSelector('[data-role="Confirmation Message"] [data-confirmation-answer="proceed"]', { timeout: 4_000 })
            .catch(() => null)
          if (proceed !== null) await proceed.click({ timeout: 3_000 })
          await p.waitForFunction(() => document.title.startsWith('Span plan'), undefined, { timeout: 8_000 })
        } finally {
          await p.evaluate(() => {
            ;(window as unknown as { __grsNextOpen: unknown }).__grsNextOpen = null
          })
        }
        stage = 'diagnose'
        await press(p, (await p.$('[data-icon="IC-168"]')) === null ? 'IC-107' : 'IC-168')
        await p.waitForSelector('[data-icon="IC-155"]', { timeout: 8_000 })
        await press(p, 'IC-155')
        stage = 'check the date row'
        // Why: CR-892 (IMPS-2060) draws a row as one line in each pane; the check box and the date stand in the two lines of one data-row-at.
        const dateLine = '[data-role="Delay Fix Proposals"] tr:has(input[type="date"])'
        await p.waitForSelector(dateLine, { timeout: 8_000 })
        const dateRowBox = `[data-role="Delay Fix Proposals"] tr[data-row-at="${(await p.getAttribute(dateLine, 'data-row-at')) ?? ''}"] input[type="checkbox"]:not([data-search-shown-all])`
        await p.waitForSelector(dateRowBox, { timeout: 8_000 })
        await p.click(dateRowBox, { timeout: 8_000 })
        await nextPaint(p)
        stage = 'fix'
        await press(p, 'IC-157')
        await p.waitForSelector('[data-icon="IC-156"]', { timeout: 8_000 })
        stage = 'show the log'
        await press(p, 'IC-156')
        await p.waitForSelector('[data-icon="IC-169"]', { timeout: 8_000 })
      } catch (thrown) {
        const onScreen = await p.evaluate(() =>
          JSON.stringify({
            title: document.title,
            dateInputs: document.querySelectorAll('[data-role="Delay Fix Proposals"] input[type="date"]').length,
            rows: document.querySelectorAll('[data-role="Delay Fix Proposals"] tr').length,
            roles: [...new Set([...document.querySelectorAll('[data-role]')].map((one) => one.getAttribute('data-role')))].filter((role) => /Confirm|Chooser|Delay|Report/.test(String(role))),
            notifications: [...document.querySelectorAll('[data-role="Notification Area"],[data-role="Confirmation Message"]')].map((one) => (one.textContent ?? '').slice(0, 80)),
          }),
        )
        throw new Error(`stage "${stage}" ${onScreen} -- ${String(thrown).replace(/\s+/g, ' ').slice(0, 60)}`)
      }
    },
    act: async (p) => {
      const before = await outwardCount(p)
      await press(p, 'IC-169')
      await untilOutwardMoves(p, before)
      return null
    },
  },
]

interface SweepResult {
  readonly outcomes: Readonly<Record<string, Outcome>>
  readonly pageErrors: readonly string[]
  readonly refusals: readonly string[]
}

const nameOf = (probe: Probe): string => probe.rows.join('+')

function couldNotBePressed(result: SweepResult): readonly string[] {
  return PROBES.filter((probe) => result.outcomes[nameOf(probe)]?.failure != null).map(
    (probe) => `${nameOf(probe)}: ${result.outcomes[nameOf(probe)]?.failure ?? ''}`,
  )
}

// Why: moved folds five readings into one boolean, so a failing row prints
// Why: which of the five actually changed rather than a bare pass/fail.
/** @purity pure */
function reading(one: Outcome | undefined): string {
  if (one === undefined) return 'no reading'
  return (
    `moved=${String(one.moved)} notifications=${String(one.notificationCount)} ` +
    `shapes${one.shapesDelta >= 0 ? '+' : ''}${String(one.shapesDelta)} ` +
    `dashed${one.dashedDelta >= 0 ? '+' : ''}${String(one.dashedDelta)} ` +
    `files+${String(one.wroteFiles)} clipboard+${String(one.clipboardDelta)} ` +
    `held=${one.heldCanvas === null ? 'none' : String(one.heldCanvas !== one.beforeCanvas)}`
  )
}

function didNotAnswer(result: SweepResult): readonly string[] {
  return PROBES.filter(
    (probe) =>
      result.outcomes[nameOf(probe)]?.failure == null &&
      !answeredAsPromised(probe, result.outcomes[nameOf(probe)]),
  ).map((probe) => `${nameOf(probe)} (${probe.expect}: ${reading(result.outcomes[nameOf(probe)])})`)
}

// Why: a step that never reads the geometry is not failed for a bar it does not press (SK-4 beside a S-171 panel).
async function geometryWanted(page: Page, step: (page: Page, at: Geometry) => Promise<unknown>): Promise<Geometry> {
  return step.length > 1 ? geometryOf(page) : (undefined as unknown as Geometry)
}

async function sweep(browser: Browser, url: string): Promise<SweepResult> {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } })
  const pageErrors: string[] = []
  const refusals: string[] = []
  page.on('pageerror', (error) => pageErrors.push(error.message))
  page.on('console', (message) => {
    if (message.type() !== 'error') return
    const text = message.text()
    if (/content security policy|refused to (?:load|execute|apply|connect|frame)/i.test(text)) {
      refusals.push(text)
    }
  })
  await page.addInitScript(HOST_STUB)
  await page.goto(url, { waitUntil: 'load' })
  await page.waitForSelector('[data-role="Schedule Canvas"] svg', { state: 'attached', timeout: 30_000 })
  await settled(page)

  const outcomes: Record<string, Outcome> = {}
  for (const probe of PROBES) {
    const before = await settled(page)
    let outcome: Outcome
    try {
      if (probe.setUp !== undefined) {
        await probe.setUp(page, await geometryWanted(page, probe.setUp))
        await settled(page)
      }
      // Why: re-taken after the setting-up, so what is judged is the act.
      const baseline = probe.setUp === undefined ? before : await read(page)
      const held = await probe.act(page, await geometryWanted(page, probe.act))
      const after = await settled(page)
      outcome = outcomeOf(baseline, after, held)
    } catch (thrown) {
      outcome = {
        moved: false,
        newRoles: [],
        goneRoles: [],
        notificationCount: 0,
        wroteFiles: 0,
        askedNames: [],
        clipboardDelta: 0,
        dashedDelta: 0,
        // Why: failure is asserted first, so a thrown probe never passes as
        // Why: placesNothing on this delta alone.
        shapesDelta: -1,
        beforeCanvas: before.canvas,
        heldCanvas: null,
        failure: thrown instanceof Error ? thrown.message.split('\n')[0] ?? 'threw' : String(thrown),
      }
    }
    outcomes[nameOf(probe)] = outcome
    await calm(page)
  }

  await page.close()
  return { outcomes, pageErrors, refusals }
}

// Why: one reader for both schemes, so file:// and http:// cannot be judged
// Why: by two different standards.
function answeredAsPromised(probe: Probe, one: Outcome | undefined): boolean {
  if (one === undefined) return false
  switch (probe.expect) {
    case 'answers':
      return one.moved
    case 'answersWhileHeld':
      return one.heldCanvas !== null && one.heldCanvas !== one.beforeCanvas
    case 'placesNothing':
      return one.shapesDelta === 0
    // Spec: FR-029
    case 'answersSilently':
      return !one.moved
  }
}

function comparable(one: Outcome): unknown {
  return {
    moved: one.moved,
    newRoles: one.newRoles,
    goneRoles: one.goneRoles,
    wroteFiles: one.wroteFiles,
    askedNames: one.askedNames.map((name) => name.replace(/\d{4}-\d{2}-\d{2}-\d{4}/, 'yyyy-mm-dd-hhmm')),
    clipboardDelta: one.clipboardDelta,
    failure: one.failure,
  }
}

let server: Server
const openSockets = new Set<Socket>()
let fileResult: SweepResult
let httpResult: SweepResult

// Why: not serial -- a failure under one scheme must not skip the other's
// Why: sweep, since the difference between the two is what NFR-004 asks.
test.describe.configure({ timeout: SWEEP_MS })

test.beforeAll(async () => {
  test.setTimeout(SWEEP_MS)
  const bytes = readRepoFile(DELIVERABLE)
  server = createServer((_request, response) => {
    response.writeHead(200, { 'content-type': 'text/html; charset=utf-8' })
    response.end(bytes)
  })
  // Why: every socket is held so it can be cut -- Server.close waits for open
  // Why: ones, and a browser leaves a keep-alive behind after its page closes.
  server.on('connection', (socket) => {
    openSockets.add(socket)
    socket.on('close', () => openSockets.delete(socket))
  })
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
  const address = server.address()
  if (address === null || typeof address === 'string') throw new Error('the loopback server took no port')
  const httpUrl = `http://127.0.0.1:${address.port}/`

  // Why: the browser is opened and shut inside this hook, both sweeps run here
  // Why: rather than one per case -- a browser left open past a failed case
  // Why: hung the run until killed, measured.
  const browser: Browser = await launchReferenceBrowser()
  try {
    fileResult = await sweep(browser, pathToFileURL(DELIVERABLE).href)
    httpResult = await sweep(browser, httpUrl)
  } finally {
    await browser.close()
    for (const socket of openSockets) socket.destroy()
    openSockets.clear()
    await new Promise<void>((resolve) => server.close(() => resolve()))
  }
})

test(
  registry.swsCase({
    sws: 'SWS-8',
    level: 'System',
    covers: ['SK-11', 'IO-5'],
    given: 'the six tables NFR-004 names and the outward formats of table T-024',
    when: 'their rows are read out of the specification and LM-14 applied',
    then: 'the sweep presses every row left in the population',
  }),
  async () => {
    const population = [
      ...rowsOf('T-023a').filter((id) => id.startsWith('PTD-')),
      ...rowsOf('T-023b'),
      ...rowsOf('T-023c'),
      ...rowsOf('T-023d'),
      ...rowsOf('T-023'),
      ...rowsOf('T-036'),
      ...outwardFormatsOfT024(),
    ]
    const excluded = Object.keys(EXCLUDED_BY_LM_14)
    const owed = population.filter((id) => !excluded.includes(id))
    const pressed = new Set(PROBES.flatMap((probe) => probe.rows))

    // Why: an exclusion that names nothing is an exclusion that rotted.
    for (const id of excluded) {
      expect(
        population.includes(id) || id === 'IO-5',
        `LM-14 excludes ${id}, but no table NFR-004 names holds that row any more`,
      ).toBe(true)
    }
    // Why: a row the sweep presses that LM-14 excluded would be a false defect.
    for (const id of excluded) {
      expect(pressed.has(id), `${id} is excluded by LM-14 and must not be pressed`).toBe(false)
    }
    expect(
      owed.filter((id) => !pressed.has(id)),
      'these rows are in NFR-004 population and no probe presses them',
    ).toEqual([])
  },
)

test('the declarations this file makes are ones a Chapter 9 generator could use', () => {
  const known = new Set<string>()
  for (const id of ['T-023a', 'T-023b', 'T-023c', 'T-023d', 'T-023', 'T-036', 'T-024']) {
    for (const row of specTable(id).rows) known.add(row.id)
  }
  expectDeclarationsUsable(registry, known)
})

// Why: one case for all three readings, last in the file -- a failing case
// Why: followed by another hangs the run (measured), so this is soft and last.
// Spec: NFR-005
test(
  registry.swsCase({
    sws: 'SWS-8',
    level: 'System',
    covers: ['MK-1', 'MK-13', 'SL-1', 'GR-23', 'SK-2', 'IO-1', 'IO-7'],
    given: 'the built deliverable pressed over its whole NFR-004 population twice',
    when: 'the file:// sweep is set beside the http:// sweep of the same bytes',
    then: 'nothing is answered over http that a directly opened file does not answer',
  }),
  () => {
    expect.soft(fileResult.refusals, 'CN-8: the policy refused something under file://').toEqual([])
    expect.soft(fileResult.pageErrors, 'an uncaught error while sweeping under file://').toEqual([])
    expect.soft(httpResult.pageErrors, 'an uncaught error while sweeping under http://').toEqual([])

    expect
      .soft(couldNotBePressed(fileResult), 'rows the sweep could not reach at all under file://')
      .toEqual([])
    expect
      .soft(didNotAnswer(fileResult), 'rows that did not answer under file://')
      .toEqual([])
    // Why: the same list over http tells the two kinds of defect apart -- a
    // Why: row in both is some other defect, and a row in the file list alone
    // Why: is NFR-004's.
    expect
      .soft(
        didNotAnswer(httpResult),
        'rows that did not answer over http either -- the file scheme is not their reason',
      )
      .toEqual([])

    const onlyOverHttp = PROBES.filter(
      (probe) =>
        answeredAsPromised(probe, httpResult.outcomes[nameOf(probe)]) &&
        !answeredAsPromised(probe, fileResult.outcomes[nameOf(probe)]),
    ).map(nameOf)
    expect
      .soft(
        onlyOverHttp,
        'these rows answer over http but not from a file opened directly -- NFR-004 (MUST)',
      )
      .toEqual([])

    // Why: each differing row carries both readings, so a red names what differed, not only the row.
    const differing = PROBES.filter((probe) => {
      const name = nameOf(probe)
      const underFile = fileResult.outcomes[name]
      const underHttp = httpResult.outcomes[name]
      if (underFile === undefined || underHttp === undefined) return true
      return JSON.stringify(comparable(underFile)) !== JSON.stringify(comparable(underHttp))
    }).map(/** @purity pure */ (probe) => {
      const name = nameOf(probe)
      const underFile = fileResult.outcomes[name]
      const underHttp = httpResult.outcomes[name]
      return `${name} file:// ${underFile === undefined ? 'no reading' : JSON.stringify(comparable(underFile))} http:// ${underHttp === undefined ? 'no reading' : JSON.stringify(comparable(underHttp))}`
    })
    expect
      .soft(
        differing,
        'these rows behave differently when the deliverable is opened directly -- NFR-004 (MUST)',
      )
      .toEqual([])
  },
)
