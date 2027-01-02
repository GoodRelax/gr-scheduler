// File: w3-t5-fr-039-the-panel-floor-compared-unrounded.test: W3 spec-only tester 5: FR-039's unrounded floor comparison for the Task Group Panel width saved by a boundary drag.

// Why: the clause is about pointer travel in screen px, which only a real browser delivers.

import { expect, test, type Page } from '@playwright/test'
import { readRepoFile } from '../spec-files'
import { join } from 'node:path'

import { bare, specTable, unbroken } from '../contract/spec-table'
import { answerConfirmation, enableAgentApi, readDocument, settle } from '../use-case/uc-harness'
import { grsJsonFileOf, heldDocumentOf } from '../fixtures/grs-json-file-document'
import { afterPaint } from './after-paint'

const SPEC = join(process.cwd(), 'docs', 'spec')
const REQUIREMENTS = unbroken(readRepoFile(join(SPEC, '01-04-requirements.md'), 'utf8'))

// Spec: FR-039
const FR_039_UNROUNDED =
  '`GRS` は、`IMPS-1247` の幅と床の 2 つを、丸めずにそのまま比べること。'
const FR_039_SAVED =
  '人が境界のドラッグ（`FR-052`）でタスクグループパネルの幅を決め、離した時点で描いた幅が床と等しいとき（`FR-052` が床で止めて描いているときを含む）、`GRS` は、保存する `S-79` を、いま保存している `S-79` と、床を `S-234` で割った値の小さい方とすること。'

const VIEWPORT = { width: 1920, height: 1080 }
test.use({ viewport: VIEWPORT, locale: 'en-US' })
test.setTimeout(120_000)

/** @purity pure */
function numberIn(cell: string, what: string): number {
  const found = /-?\d+(?:\.\d+)?/.exec(cell.replace(/`/g, ''))
  if (found === null) throw new Error(`${what} states no number: ${JSON.stringify(cell)}`)
  return Number(found[0])
}

/** @purity pure */
function cellOf(table: string, id: string, column: string): string {
  const row = specTable(table).rows.find((one) => one.id === id)
  if (row === undefined) throw new Error(`table ${table} has no row ${id}`)
  return row.by[column] ?? ''
}

const S_37 = numberIn(cellOf('T-201', 'S-37', '既定値'), 'S-37')
const S_125 = numberIn(cellOf('T-211', 'S-125', '値'), 'S-125')
const S_138 = numberIn(cellOf('T-206', 'S-138', '既定'), 'S-138')
const S_235 = numberIn(cellOf('T-206', 'S-235', '既定'), 'S-235')
const S_243 = numberIn(cellOf('T-206', 'S-243', '既定'), 'S-243')
const S_237 = numberIn(cellOf('T-206', 'S-237', '既定'), 'S-237')
const S_313 = numberIn(cellOf('T-206', 'S-313', '既定'), 'S-313')
const S_652 = numberIn(cellOf('T-206', 'S-652', '既定'), 'S-652')
const S_653 = numberIn(cellOf('T-206', 'S-653', '既定'), 'S-653')
const PANEL_WIDTH_KEY = bare(cellOf('T-203', 'S-79', 'キー'))
const DISPLAY_SCALE_KEY = bare(cellOf('T-202', 'S-234', 'キー'))

// Spec: FR-029
const ENTRANCE_OUTER_WIDTH = S_138 + S_243 * 2 + S_237 * 2

// Spec: HF-10
const HEAD_RUN_ENTRANCES = (() => {
  const run = /左から\s*(.+?)の順に/.exec(unbroken(cellOf('T-051', 'HF-10', '規則')))
  if (run?.[1] === undefined) throw new Error('HF-10 names no head run order')
  return run[1].split('・').length
})()

// Spec: IMPS-1253
const HEAD_COUNT_FONT_PX = S_138 * 0.75

// Spec: IMPS-1253, IMPS-1967
/** @purity pure */
function foldedCountWidth(taskGroupCount: number): number {
  let width = 0
  for (const character of `\u25be ${taskGroupCount}`) width += HEAD_COUNT_FONT_PX * (character.charCodeAt(0) < 0x100 ? S_652 : S_653)
  return width
}

// Spec: IMPS-1253, HF-4, HF-10, FR-029
/** @purity pure */
function entranceFloorAt(ratio: number): number {
  return S_37 * ratio * S_125 + S_138 * S_235 + 4 * ENTRANCE_OUTER_WIDTH * S_235
}

// Spec: IMPS-1253
/** @purity pure */
function headRunFloor(taskGroupCount: number): number {
  return HEAD_RUN_ENTRANCES * ENTRANCE_OUTER_WIDTH * S_235 + S_313 + foldedCountWidth(taskGroupCount)
}

// Spec: IMPS-1253
/** @purity pure */
function floorAt(ratio: number, taskGroupCount: number): number {
  return Math.max(entranceFloorAt(ratio), headRunFloor(taskGroupCount))
}

const TEMPLATE_TEXT = readRepoFile(join(process.cwd(), 'src', 'framework', 'single-html-shell', 'startup-template.json'), 'utf8')
const TEMPLATE_TASK_GROUPS = ((JSON.parse(TEMPLATE_TEXT) as { scheduleData: { taskGroups?: unknown[] } }).scheduleData.taskGroups ?? []).length

// Why: a headless browser has no file handles; a dropped file is handed over as one.
const HOST_STUB = `(() => {
  const original = DataTransferItem.prototype.getAsFileSystemHandle
  DataTransferItem.prototype.getAsFileSystemHandle = async function () {
    const file = this.getAsFile()
    if (!file) return original ? original.call(this) : null
    const text = await file.text()
    return { kind: 'file', name: file.name, getFile: async () => new File([text], file.name),
      queryPermission: async () => 'granted', requestPermission: async () => 'granted',
      isSameEntry: async (other) => Boolean(other) && other.name === file.name }
  }
})()`

/** @purity non-pure */
async function launch(page: Page): Promise<void> {
  await page.addInitScript(HOST_STUB)
  await page.goto('/')
  await page.waitForSelector('[data-role="Schedule Canvas"]')
  await settle(page)
}

/** @purity non-pure */
async function openByDrop(page: Page, text: string): Promise<void> {
  await page.evaluate((text) => {
    const transfer = new DataTransfer()
    transfer.items.add(new File([text], 'w3-t5-panel.json'))
    const target = document.querySelector('[data-role="Schedule Canvas"]') as Element
    for (const type of ['dragenter', 'dragover', 'drop']) target.dispatchEvent(new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer: transfer }))
  }, text)
  // Why: a dropped GRS JSON opens as a replace without U-56 (OP-19); a question over unsaved edits may stand, read once it holds.
  await settle(page, () => page.locator('[data-role="Confirmation Message"]').count())
  if (await page.locator('[data-role="Confirmation Message"] [data-confirmation-answer="proceed"]').count()) await answerConfirmation(page, 'proceed')
  await settle(page)
}

/** @purity non-pure */
async function pressMoveRelease(page: Page, from: { x: number; y: number }, dx: number): Promise<void> {
  await page.mouse.move(from.x, from.y)
  await page.mouse.down()
  const steps = Math.max(1, Math.min(8, Math.abs(dx)))
  for (let i = 1; i <= steps; i += 1) await page.mouse.move(from.x + (dx * i) / steps, from.y)
  // Why: the frame that reads the last move must run before the release, or the release reads an older position.
  await afterPaint(page)
  await page.mouse.up()
  await settle(page)
}



test.describe('W3-T5 -- the manuscript these cases are driven by', () => {
  test('01-04 still says each clause, word for word', () => {
    for (const clause of [FR_039_UNROUNDED, FR_039_SAVED]) expect(REQUIREMENTS, clause).toContain(clause)
  })
})

// Why: at 125 the head run is the wider half of the floor, at 175 the entrance floor; at both, a release a fraction
// of a px over the floor reads "wider" unrounded but "equal" when both are rounded.
const CASES = [
  { displayScale: 125, governs: 'head run' },
  { displayScale: 175, governs: 'entrance floor' },
] as const

for (const { displayScale, governs } of CASES) {
  // Spec: IMPS-1245, IMPS-1246, IMPS-1248, IMPS-1249, IMPS-1250, IMPS-1253
  test(`FR-039 at display scale ${displayScale} (${governs}): "${FR_039_UNROUNDED}"`, async ({ browser }) => {
    const ratio = displayScale / 100
    // Why: beta stores the panel width as drawn at scale 100 (alpha 300 x 5/8, MAPPING taskGroupPanelWidthPx), so only the display scale multiplies it.
    const STORED = 300 * (5 / 8)
    const storedRatio = displayScale / 100
    const drawnAtPress = STORED * storedRatio
    const floor = floorAt(ratio, TEMPLATE_TASK_GROUPS)
    const isHeadRunWider = headRunFloor(TEMPLATE_TASK_GROUPS) > entranceFloorAt(ratio)
    expect(isHeadRunWider ? 'head run' : 'entrance floor', 'premise: the half of the floor this case drives').toBe(governs)
    // Why: each release starts in a fresh browser context, so no earlier drag, open or remembered switch carries over.
    const release = async (dx: number): Promise<number> => {
      const context = await browser.newContext({ viewport: VIEWPORT, locale: 'en-US' })
      const page = await context.newPage()
      await launch(page)
      await enableAgentApi(page)
      const root = heldDocumentOf(JSON.parse(TEMPLATE_TEXT)) as Record<string, any>
      root['documentSettings'][PANEL_WIDTH_KEY] = STORED
      root['documentSettings'][DISPLAY_SCALE_KEY] = storedRatio
      await openByDrop(page, JSON.stringify(grsJsonFileOf(root)))
      const panel = await page.locator('[data-role="Task Group Panel"]').boundingBox()
      expect(panel?.width ?? 0, 'premise: the panel is drawn at S-79 times the drawn ratio').toBeCloseTo(drawnAtPress, 2)
      const start = { x: Math.round((panel?.x ?? 0) + (panel?.width ?? 0)), y: Math.round((panel?.y ?? 0) + 300) }
      await pressMoveRelease(page, start, dx)
      const saved = Number((await readDocument(page)).documentSettings[PANEL_WIDTH_KEY])
      await context.close()
      return saved
    }

    const overDx = Math.ceil(floor - drawnAtPress)
    const over = drawnAtPress + overDx
    expect(over, 'premise: the release width is over the floor').toBeGreaterThan(floor)
    expect(Math.round(over), 'premise: rounded, the release width equals the rounded floor').toBe(Math.round(floor))
    expect(await release(overDx), `${FR_039_UNROUNDED} / ${FR_039_SAVED}`).toBeCloseTo(over / storedRatio, 2)

    expect(await release(overDx - 1), `premise: under the floor, ${FR_039_SAVED}`).toBeCloseTo(Math.min(STORED, floor / storedRatio), 2)
  })
}
