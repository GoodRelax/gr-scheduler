// File: cr-570-tree-state-stage: CR-570 on the shipped build: the stage the tree-state cases press (open, read, press, save).

import { expect, type Browser, type Page } from '@playwright/test'
import { existsSync } from 'node:fs'
import { readRepoFile } from '../spec-files'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { bare, specTable, unbroken } from '../contract/spec-table'
import { validateDocument } from '../fixtures/grs-document'
import { grsJsonFileOf, heldDocumentOf } from '../fixtures/grs-json-file-document'
import { nextPaint, readDrawnSvg, readSettledDrawnSvg, screenOf } from './live-app'
import { rowOf } from './sws-case'
import { passImportLimitations } from '../use-case/uc-harness'
import { AGENT_API_ENTRANCE_ROW, cancelRelayDialog } from './relay-dialog'

export const SHIPPED_BUILD = join(process.cwd(), 'dist', 'index.html')
// Spec: T-025, MC-6
export const BASE_SCREEN = screenOf(rowOf(specTable('T-025'), 'MC-6'))
export const REQUIREMENTS = unbroken(readRepoFile(join(process.cwd(), 'docs', 'spec', '01-04-requirements.md'), 'utf8'))
export const ERP_SAMPLE = readRepoFile(join(process.cwd(), 'sample-schedule', 'sample-large-erp-program.ja.xml'), 'utf8')
export const ERP_PROGRAM_TASK_GROUP = '1. \u30d7\u30ed\u30b0\u30e9\u30e0\u7ba1\u7406'

// Spec: JDG-3662, JDG-3663
export type ShowMode = 'automatic' | 'shown' | 'hiddenUntilZoomIn' | 'hidden'

const SHORT_ID_PREFIX = '5c570000-0000-4000-8000-'

/** @purity pure */
export function taskGroupIdOf(short: string): string {
  if (short.length > 6) throw new Error(`a short task group id has at most 6 characters: ${short}`)
  return SHORT_ID_PREFIX + [...short].map((one) => one.charCodeAt(0).toString(16).padStart(2, '0')).join('').padStart(12, '0')
}

// Why: the panel marks a row by the full id; a short fixture word is turned back into it, a UUID passes.
/** @purity pure */
export function domIdOf(id: string): string {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(id) ? id : taskGroupIdOf(id)
}

/** @purity pure */
export function shortIdOf(id: string): string {
  if (!id.startsWith(SHORT_ID_PREFIX)) return id
  const hex = id.slice(SHORT_ID_PREFIX.length).replace(/^(00)+/, '')
  return (hex.match(/../g) ?? []).map((one) => String.fromCharCode(parseInt(one, 16))).join('')
}

// Spec: T-109
/** @purity pure */
export function entranceRuledBy(rule: string): string {
  const wanted = new RegExp(`${rule}(?![0-9a-z])`)
  const found = specTable('T-109').rows.filter((row) => wanted.test(row.cells.join(' ')))
  if (found.length !== 1) throw new Error(`table T-109 has ${found.length} entrances ruled by ${rule}`)
  return found[0]?.id ?? ''
}

export const TASK_GROUP_OPEN_ONE_LEVEL = entranceRuledBy('HF-13')
export const TASK_GROUP_OPEN_ALL_BELOW = entranceRuledBy('HF-2')
export const TASK_GROUP_HIDE = entranceRuledBy('HF-3')
export const TASK_GROUP_FOLD_ALL_BELOW = entranceRuledBy('HF-11')
export const HEAD_OPEN_EVERY_TASK_GROUP = entranceRuledBy('HF-10')
export const HEAD_FOLD_EVERY_TASK_GROUP = entranceRuledBy('HF-12')
export const HEAD_OPEN_TOP_LEVEL = entranceRuledBy('HF-16')
export const FIT = rowOf(specTable('T-109'), 'IC-10').id
export const VERTICAL_ZOOM_SHRINK = rowOf(specTable('T-109'), 'IC-14').id
export const VERTICAL_ZOOM_ENLARGE = rowOf(specTable('T-109'), 'IC-15').id
export const DATE_ZOOM_OUT = rowOf(specTable('T-109'), 'IC-12').id
export const DATE_ZOOM_IN = rowOf(specTable('T-109'), 'IC-13').id
export const UNDO = rowOf(specTable('T-109'), 'IC-5').id
const OPEN = rowOf(specTable('T-109'), 'IC-1').id
const REPLACE = rowOf(specTable('T-109'), 'IC-71').id
const AGENT_API = rowOf(specTable('T-109'), 'IC-20').id
const CONFIRMATION = `[data-role="${bare(rowOf(specTable('T-103'), 'U-55').cells[0] ?? '')}"]`
const NOTIFICATION_AREA = `[data-role="${bare(rowOf(specTable('T-103'), 'U-57').cells[0] ?? '')}"]`
const ROW = '[data-depth]'

const WORDS = JSON.parse(readRepoFile(join(process.cwd(), 'docs', 'spec', '_source', 'display-words.json'), 'utf8')) as {
  readonly confirmation: readonly { readonly answer: string; readonly text: { readonly en: string } }[]
  readonly reasons: readonly { readonly specTableRowId: string; readonly text: { readonly ja: string; readonly en: string } }[]
}
const PROCEED_WORD = WORDS.confirmation.find((one) => one.answer === 'proceed')?.text.en ?? ''

/** @purity pure */
export function reasonWords(specTableRowId: string): readonly string[] {
  const found = WORDS.reasons.find((one) => one.specTableRowId === specTableRowId)
  if (found === undefined) throw new Error(`the dictionary holds no ${specTableRowId}`)
  return [found.text.ja, found.text.en]
}

// Spec: SK-11, SK-6, SK-16c
/** @purity pure */
export function keyOf(id: string): string {
  // Why: the raw cell -- bare() refuses a cell of several code spans (DFC-343), and this one is a chord.
  const said = (rowOf(specTable('T-036'), id).cells[1] ?? '').replace(/`|\*/g, '').trim()
  return said
    .split(/\s*\uff0b\s*/)
    .map((part) => (part === 'Ctrl' ? 'Control' : part.length === 1 ? part.toLowerCase() : part))
    .join('+')
}

export interface Stage {
  readonly page: Page
  close(): Promise<void>
}

// Why: a driven browser cannot answer the host's file pickers; stand-ins with the same shape hand
// over the next document to open and keep every body the save wrote (as measured-sweep does).
/** @purity non-pure */
export async function openStage(browser: Browser, locale?: string): Promise<Stage> {
  if (!existsSync(SHIPPED_BUILD)) throw new Error('run `npm run build` first (dist/index.html)')
  const context = await browser.newContext({ viewport: BASE_SCREEN, ...(locale === undefined ? {} : { locale }) })
  await context.addInitScript(() => {
    const held = { next: { name: '', text: '' }, written: [] as string[] }
    ;(window as unknown as Record<string, unknown>)['grsCr570'] = held
    // Why: a real file handle reads back what was last written to it; GRS compares that content before the next
    // save (IMPS-2140), so a handle that kept the first content would look changed outside the page and be asked about.
    const handleNamed = (name: string, file: File): unknown => {
      let current = file
      return {
        kind: 'file',
        name,
        getFile: async () => current,
        queryPermission: async () => 'granted',
        requestPermission: async () => 'granted',
        isSameEntry: async () => false,
        async createWritable() {
          const parts: unknown[] = []
          return {
            async write(part: unknown) {
              parts.push(part)
            },
            async close() {
              let text = ''
              for (const part of parts) {
                if (typeof part === 'string') text += part
                else if (part instanceof Blob) text += await part.text()
                else if (part instanceof Uint8Array) text += new TextDecoder().decode(part)
                else if (part instanceof ArrayBuffer) text += new TextDecoder().decode(new Uint8Array(part))
              }
              held.written.push(text)
              current = new File([text], name)
            },
            async abort() {},
          }
        },
      }
    }
    ;(window as unknown as Record<string, unknown>)['showOpenFilePicker'] = async () => [
      handleNamed(held.next.name, new File([held.next.text], held.next.name)),
    ]
    ;(window as unknown as Record<string, unknown>)['showSaveFilePicker'] = async () => handleNamed('saved.json', new File([''], 'saved.json'))
  })
  const page = await context.newPage()
  await page.goto(pathToFileURL(SHIPPED_BUILD).href)
  await readSettledDrawnSvg(page)
  expect(await pressEntrance(page, AGENT_API), 'FR-065: the Agent API entrance is on the screen').toBe(true)
  return {
    page,
    /** @purity non-pure */
    async close(): Promise<void> {
      await context.close()
    },
  }
}

/** @purity non-pure */
export async function settle(page: Page): Promise<void> {
  await nextPaint(page)
  await readSettledDrawnSvg(page)
}

/** @purity non-pure */
async function pressAt(page: Page, at: { x: number; y: number }): Promise<void> {
  await page.mouse.move(at.x, at.y)
  await page.mouse.down()
  await page.mouse.up()
}

/** @purity non-pure */
export async function pressEntrance(page: Page, icon: string): Promise<boolean> {
  const pressed = await pressEntranceAlone(page, icon)
  if (icon === AGENT_API_ENTRANCE_ROW) await cancelRelayDialog(page)
  return pressed
}

/** @purity non-pure */
async function pressEntranceAlone(page: Page, icon: string): Promise<boolean> {
  const at = await page.evaluate((wanted: string) => {
    const box = document.querySelector(`[data-icon="${wanted}"]`)?.getBoundingClientRect()
    return box === undefined ? null : { x: box.x + box.width / 2, y: box.y + box.height / 2 }
  }, icon)
  if (at === null) return false
  await pressAt(page, at)
  await settle(page)
  return true
}

// Spec: OP-3, IC-1, IC-71
/** @purity non-pure */
export async function openDocument(page: Page, name: string, text: string): Promise<void> {
  await page.evaluate((next: { name: string; text: string }) => {
    ;((window as unknown as Record<string, { next: unknown }>)['grsCr570'] as { next: unknown }).next = next
  }, { name, text })
  const drawnBefore = await readDrawnSvg(page)
  expect(await pressEntrance(page, OPEN), 'IC-1 is on the screen').toBe(true)
  await passImportLimitations(page)
  await page.waitForSelector(`[data-icon="${REPLACE}"]`, { state: 'visible' })
  expect(await pressEntrance(page, REPLACE), 'IC-71 is on the screen').toBe(true)
  const asking = `${CONFIRMATION} button:has-text(${JSON.stringify(PROCEED_WORD)})`
  await expect
    .poll(async () => (await page.$(asking)) !== null || (await readDrawnSvg(page)) !== drawnBefore, { timeout: 10_000 })
    .toBe(true)
  const proceed = await page.$(asking)
  if (proceed !== null) await proceed.click({ timeout: 3_000 })
  await expect.poll(() => readDrawnSvg(page), { message: `${name} was opened and drawn`, timeout: 10_000 }).not.toBe(drawnBefore)
  await settle(page)
}

export interface TreeTaskGroup {
  readonly id: string
  readonly parentId: string | null
  readonly label: string
  readonly showMode: ShowMode
}

export interface VerticalZoom {
  readonly ratio: number
  readonly automaticallyShownDepth?: number
}

export interface TreeReading {
  readonly verticalZoom: VerticalZoom
  readonly rows: readonly TreeTaskGroup[]
}

// Spec: AM-3
/** @purity semi-pure-mutable */
export async function readTree(page: Page): Promise<TreeReading> {
  const held = heldDocumentOf(await page.evaluate(() => {
    const api = (window as unknown as { grSchedulerAgentApi?: { readDocument(): object } }).grSchedulerAgentApi
    if (api === undefined) throw new Error('the Agent API is not open')
    return api.readDocument()
  })) as {
    scheduleData: {
      taskGroups?: { id: string; parentTaskGroupId?: string; name?: string; representativeTaskUid?: number; showMode?: ShowMode }[]
      tasks?: { uid: number; name?: string }[]
    }
    documentSettings: { verticalZoom?: VerticalZoom }
  }
  const nameOf = (uid: number | undefined): string => (held.scheduleData.tasks ?? []).find((task) => task.uid === uid)?.name ?? ''
  return {
    verticalZoom: held.documentSettings.verticalZoom ?? { ratio: 1 },
    rows: (held.scheduleData.taskGroups ?? []).map((row) => ({
      id: shortIdOf(row.id),
      parentId: row.parentTaskGroupId === undefined ? null : shortIdOf(row.parentTaskGroupId),
      label: row.name ?? nameOf(row.representativeTaskUid),
      showMode: row.showMode ?? 'automatic',
    })),
  }
}

/** @purity pure */
export function showModeOf(reading: TreeReading, id: string): ShowMode {
  const found = reading.rows.find((row) => row.id === id)
  if (found === undefined) throw new Error(`the document holds no task group ${id}`)
  return found.showMode
}

/** @purity pure */
export function taskGroupNamed(reading: TreeReading, label: string): TreeTaskGroup {
  const found = reading.rows.find((row) => row.label === label)
  if (found === undefined) throw new Error(`no task group named ${label}; the first task groups are ${reading.rows.slice(0, 5).map((row) => row.label).join(' / ')}`)
  return found
}

/** @purity pure */
export function childrenOf(reading: TreeReading, id: string): readonly TreeTaskGroup[] {
  return reading.rows.filter((row) => row.parentId === id)
}

/** @purity pure */
export function isLeaf(reading: TreeReading, id: string): boolean {
  return childrenOf(reading, id).length === 0
}

/** @purity pure */
export function descendantsOf(reading: TreeReading, id: string): readonly TreeTaskGroup[] {
  return childrenOf(reading, id).flatMap((child) => [child, ...descendantsOf(reading, child.id)])
}

// Why: the panel marks the task groups it draws; FR-055 fits the whole picture on one screen, so after a
// fit this list is every drawn task group, and elsewhere it is the drawn task groups the window shows.
/** @purity semi-pure-mutable */
export async function drawnRowIds(page: Page): Promise<string[]> {
  const ids = await page.evaluate(
    (row: string) => Array.from(document.querySelectorAll(row)).map((one) => one.getAttribute('data-group-id') ?? ''),
    ROW,
  )
  return ids.map(shortIdOf)
}

// Spec: FR-029, EN-2
/** @purity semi-pure-mutable */
export async function isArmed(page: Page, icon: string): Promise<boolean> {
  const said = await page.evaluate((wanted: string) => {
    const entry = document.querySelector(`[data-icon="${wanted}"]`)
    if (entry === null) return null
    return entry.getAttribute('aria-disabled') === 'true' || entry.getAttribute('data-enabled') === 'false'
  }, icon)
  if (said === null) throw new Error(`the entrance ${icon} is not on the screen`)
  return !said
}

// Why: a task group's controls are drawn only while the pointer is on its name (HF-6), so the pointer goes
// to the left end of the name first and the entrance is read and pressed from there.
/** @purity non-pure */
async function showTaskGroupControls(page: Page, id: string): Promise<void> {
  const spot = await page.evaluate(
    (asked: { id: string; row: string }) => {
      const row = Array.from(document.querySelectorAll(asked.row)).find((one) => one.getAttribute('data-group-id') === asked.id)
      const name = row?.querySelector('span')
      if (name === null || name === undefined) return null
      const box = name.getBoundingClientRect()
      for (let y = Math.max(box.y, 0) + 1; y < Math.min(box.bottom, window.innerHeight); y += 1) {
        for (let x = Math.ceil(box.x) + 1; x < box.x + 40; x += 2) {
          if (document.elementFromPoint(x, y) === name) return { x, y }
        }
      }
      return null
    },
    { id: domIdOf(id), row: ROW },
  )
  if (spot === null) throw new Error(`the name of task group ${id} is not on the screen`)
  await page.mouse.move(spot.x, spot.y)
  await nextPaint(page)
}

/** @purity non-pure */
export async function isTaskGroupEntranceArmed(page: Page, id: string, icon: string): Promise<boolean> {
  await showTaskGroupControls(page, id)
  const said = await page.evaluate(
    (asked: { id: string; icon: string; row: string }) => {
      const entry = Array.from(document.querySelectorAll(asked.row))
        .find((one) => one.getAttribute('data-group-id') === asked.id)
        ?.querySelector(`[data-icon="${asked.icon}"]`)
      if (entry === null || entry === undefined) return null
      return entry.getAttribute('aria-disabled') === 'true' || entry.getAttribute('data-enabled') === 'false'
    },
    { id: domIdOf(id), icon, row: ROW },
  )
  if (said === null) throw new Error(`task group ${id} draws no ${icon}`)
  return !said
}

/** @purity non-pure */
export async function pressRowEntrance(page: Page, id: string, icon: string): Promise<void> {
  await showTaskGroupControls(page, id)
  const at = await page.evaluate(
    (asked: { id: string; icon: string; row: string }) => {
      const box = Array.from(document.querySelectorAll(asked.row))
        .find((one) => one.getAttribute('data-group-id') === asked.id)
        ?.querySelector(`[data-icon="${asked.icon}"]`)
        ?.getBoundingClientRect()
      return box === undefined ? null : { x: box.x + box.width / 2, y: box.y + box.height / 2 }
    },
    { id: domIdOf(id), icon, row: ROW },
  )
  if (at === null) throw new Error(`task group ${id} draws no ${icon}`)
  await page.mouse.move(at.x, at.y, { steps: 4 })
  await pressAt(page, at)
  await settle(page)
}

/** @purity non-pure */
export async function pressKey(page: Page, id: string): Promise<void> {
  await page.keyboard.press(keyOf(id))
  await settle(page)
}

// Spec: FR-100
/** @purity semi-pure-mutable */
export async function wouldWarn(page: Page): Promise<boolean> {
  return page.evaluate(() => {
    const asking = new Event('beforeunload', { cancelable: true })
    window.dispatchEvent(asking)
    return asking.defaultPrevented
  })
}

// Spec: SK-11
/** @purity non-pure */
export async function saveDocument(page: Page): Promise<string> {
  const before = await page.evaluate(() => ((window as unknown as Record<string, { written: string[] }>)['grsCr570'] as { written: string[] }).written.length)
  await pressKey(page, 'SK-11')
  const readWritten = (): Promise<string[]> =>
    page.evaluate(() => ((window as unknown as Record<string, { written: string[] }>)['grsCr570'] as { written: string[] }).written)
  await expect.poll(async () => (await readWritten()).length, { message: 'SK-11 wrote through the save picker', timeout: 10_000 }).toBeGreaterThan(before)
  const written = await readWritten()
  return written[written.length - 1] ?? ''
}

// Spec: FR-029, T-233
/** @purity semi-pure-mutable */
export async function toldReason(page: Page, specTableRowId: string): Promise<boolean> {
  const said = await page.evaluate(
    (area: string) => Array.from(document.querySelectorAll(area)).map((one) => one.textContent ?? '').join(' | '),
    NOTIFICATION_AREA,
  )
  return reasonWords(specTableRowId).some((words) => said.includes(words))
}

/** @purity non-pure */
export async function shrinkToTheEnd(page: Page): Promise<VerticalZoom> {
  let last = (await readTree(page)).verticalZoom
  for (let step = 0; step < 80; step += 1) {
    await pressEntrance(page, VERTICAL_ZOOM_SHRINK)
    const now = (await readTree(page)).verticalZoom
    if (JSON.stringify(now) === JSON.stringify(last)) return now
    last = now
  }
  throw new Error('IC-14 never reached the shrinking end (ZE-1)')
}

const TEMPLATE = heldDocumentOf(JSON.parse(
  readRepoFile(join(process.cwd(), 'src', 'framework', 'single-html-shell', 'startup-template.json'), 'utf8'),
)) as { scheduleData: Record<string, unknown>; documentSettings: Record<string, unknown> }

// Why: beta has no zoom below 1 (schema verticalZoom.ratio minimum 1); the depth GRS opens by itself is
// verticalZoom.automaticallyShownDepth, so depth 1 is the shallow view and 5 opens every depth of this tree.
export const SHALLOW_VERTICAL_ZOOM: VerticalZoom = { ratio: 1, automaticallyShownDepth: 1 }
export const DEEP_VERTICAL_ZOOM: VerticalZoom = { ratio: 1, automaticallyShownDepth: 5 }

const TREE: readonly { readonly id: string; readonly parentId: string | null }[] = [
  { id: 'T1', parentId: null },
  { id: 'T1a', parentId: 'T1' },
  { id: 'T1a1', parentId: 'T1a' },
  { id: 'T1a1x', parentId: 'T1a1' },
  { id: 'T1b', parentId: 'T1' },
  { id: 'T2', parentId: null },
  { id: 'T2a', parentId: 'T2' },
  { id: 'T3', parentId: null },
]

export interface Arrangement {
  readonly tree?: readonly { readonly id: string; readonly parentId: string | null }[]
  readonly verticalZoom: VerticalZoom
  readonly showModes?: Readonly<Record<string, ShowMode>>
  readonly pinned?: readonly string[]
}

/** @purity pure */
export function documentOf(arranged: Arrangement): string {
  const rows = arranged.tree ?? TREE
  const taskGroups = rows.map((row) => {
    const showMode = arranged.showModes?.[row.id]
    return {
      id: taskGroupIdOf(row.id),
      name: `Row ${row.id}`,
      ...(row.parentId === null ? {} : { parentTaskGroupId: taskGroupIdOf(row.parentId) }),
      siblingIndex: rows.filter((other) => other.parentId === row.parentId).indexOf(row),
      style: { color: { type: 'theme' } },
      ...(showMode === undefined || showMode === 'automatic' ? {} : { showMode }),
    }
  })
  const { tasks: _tasks, resources: _resources, assignments: _assignments, ...scheduleData } = TEMPLATE.scheduleData
  const built = {
    ...TEMPLATE,
    documentSettings: {
      ...TEMPLATE.documentSettings,
      verticalZoom: arranged.verticalZoom,
      ...(arranged.pinned === undefined || arranged.pinned.length === 0 ? {} : { pinnedTaskGroupIds: arranged.pinned.map(taskGroupIdOf) }),
      scrollPosition: { type: 'fixed', leftEdgeDay: '2026-01-01', leftEdgeDayOffsetPercent: 0, topEdgeTaskGroupId: taskGroupIdOf(rows[0]?.id ?? 'T1'), topEdgeTaskGroupOffsetPercent: 0 },
    },
    scheduleData: { ...scheduleData, taskGroups },
  }
  const checked = validateDocument(grsJsonFileOf(built))
  expect(checked.errors, 'the fixture is a document the schema accepts').toEqual([])
  return JSON.stringify(grsJsonFileOf(built))
}

/** @purity non-pure */
export async function chooseTaskGroup(page: Page, id: string): Promise<void> {
  await showTaskGroupControls(page, id)
  const at = await page.evaluate(
    (asked: { id: string; row: string }) => {
      const row = Array.from(document.querySelectorAll(asked.row)).find((one) => one.getAttribute('data-group-id') === asked.id)
      if (row === undefined) return null
      const box = row.getBoundingClientRect()
      for (let x = Math.round(box.x) + 2; x < box.right - 2; x += 3) {
        for (const y of [Math.round(box.y) + 4, Math.round(box.y + box.height / 2)]) {
          const node = document.elementFromPoint(x, y)
          if (node === null || node.closest('[data-icon]') !== null || node.closest('[data-task-group-grab]') !== null) continue
          if (node.closest('[data-group-id]') !== row) continue
          return { x, y }
        }
      }
      return null
    },
    { id: domIdOf(id), row: ROW },
  )
  if (at === null) throw new Error(`every point of task group ${id} is covered by its own controls`)
  await pressAt(page, at)
  await settle(page)
}
