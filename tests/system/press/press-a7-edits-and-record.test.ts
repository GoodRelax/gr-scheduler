// File: press-a7-edits-and-record.test: Press (prebeta 2026-12): A7 ledger rows on moving and copying task groups and on the frame record, pressed on the shipped build. Spec-only.
import { expect, test, type Page } from '@playwright/test'
import { specTable } from '../../contract/spec-table'
import { rowOf } from '../sws-case'
import { VIEWPORT, enableAgentApi, launch, nextPaint, openByDrop, readDocument, settle, type GrsDocument } from '../../use-case/uc-harness'
import { grsJsonFileOf } from '../../fixtures/grs-json-file-document'

test.describe.configure({ mode: 'serial' })

const CANVAS_SVG = '[data-role="Schedule Canvas"] svg'
const TREE = '[data-role="Task Group Title Tree"]'
const RECORD = rowOf(specTable('T-109'), 'IC-76').id

// Spec: S-37
const settingNumber = (table: string, id: string): number =>
  Number.parseFloat(rowOf(specTable(table), id).cells.find((one, i) => i > 0 && /^[\d.]+(\s*\S+)?$/.test(one.trim()) && Number.isFinite(Number.parseFloat(one))) ?? '')

type Box = { x: number; y: number; right: number; bottom: number; width: number; height: number }

let page: Page
let template: GrsDocument

const boxOf = (selector: string): Promise<Box | null> =>
  page.evaluate((s) => {
    const r = document.querySelector(s)?.getBoundingClientRect()
    return r === undefined ? null : { x: r.x, y: r.y, right: r.right, bottom: r.bottom, width: r.width, height: r.height }
  }, selector)

const documentWith = (taskGroups: Record<string, unknown>[], tasks: Record<string, unknown>[], settings: Record<string, unknown> = {}): string => {
  const { resources: _r, assignments: _a, ...scheduleData } = template.scheduleData
  const { scrollPosition: _s, ...documentSettings } = template.documentSettings as Record<string, unknown>
  return JSON.stringify(grsJsonFileOf({
    grsJsonVersion: (template as unknown as { grsJsonVersion: string }).grsJsonVersion,
    documentStamp: template.documentStamp,
    documentSettings: { ...documentSettings, ...settings },
    scheduleData: { ...scheduleData, highestIssuedUid: 5000, tasks, taskGroups },
  }))
}
const STYLE = (): Record<string, unknown> => (template.scheduleData.tasks[0]?.['grs'] as { style: Record<string, unknown> }).style
const groupId = (n: number): string => `5c7a7000-0000-4000-8000-${String(n).padStart(12, '0')}`
const theme = { color: { type: 'theme' } }
const taskOn = (uid: number, taskGroupId: string, week: number, name = `Task ${uid}`): Record<string, unknown> => ({
  uid,
  name,
  start: `2026-03-${String(2 + (week % 4) * 7).padStart(2, '0')}T08:00:00`,
  finish: `2026-03-${String(4 + (week % 4) * 7).padStart(2, '0')}T17:00:00`,
  milestone: false,
  siblingIndex: uid,
  grs: { style: STYLE(), taskGroupId },
})

// Spec: GR-20, HF-15
// Why: a drag of the grab strip; S-208 is passed on the first step, then the pointer walks to the end point.
const dragStrip = async (id: string, dx: number, dy: number): Promise<void> => {
  const strip = await boxOf(`${TREE} [data-group-id="${id}"] [data-task-group-grab]`)
  if (strip === null) throw new Error(`task group ${id} shows no grab strip`)
  const from = { x: strip.x + strip.width / 2, y: strip.y + Math.min(strip.height, 20) / 2 }
  await page.mouse.move(from.x, from.y)
  await page.mouse.down()
  for (let i = 1; i <= 10; i += 1) await page.mouse.move(from.x + (dx * i) / 10, from.y + (dy * i) / 10)
  await page.mouse.up()
  await settle(page)
}

test.beforeAll(async ({ browser }) => {
  page = await browser.newPage({ viewport: VIEWPORT })
  await launch(page)
  await enableAgentApi(page)
  template = await readDocument(page)
})
test.afterAll(async () => {
  await page.close()
})

// Spec: FR-005, HM-1, HM-12, HF-15, S-37
test('DFC-1011: moving a derived task group one level in under another derived one makes the first one\'s Task a WBS child of the other\'s Task', async () => {
  test.setTimeout(180_000)
  const a = groupId(1)
  const b = groupId(2)
  const groups = [
    { id: a, representativeTaskUid: 1, siblingIndex: 0, style: theme },
    { id: b, representativeTaskUid: 2, siblingIndex: 1, style: theme },
    { id: groupId(3), name: 'Plain', siblingIndex: 2, style: theme },
  ]
  await openByDrop(page, 'press-a7-1011.json', documentWith(groups, [taskOn(1, a, 0, 'Design work'), taskOn(2, b, 1, 'Build work'), taskOn(3, groupId(3), 2)]))
  const ratio = Number((await readDocument(page)).documentSettings['displayScaleRatio'] ?? 1)
  const indent = settingNumber('T-201', 'S-37') * ratio
  await dragStrip(b, indent + 1, 0)
  const doc = await readDocument(page)
  const movedGroup = doc.scheduleData.taskGroups.find((g) => g['id'] === b)
  const movedTask = doc.scheduleData.tasks.find((t) => t['uid'] === 2)
  test.info().annotations.push({
    type: 'measured',
    description: `dragged the grab strip of the task group of task 2 right by ${(indent + 1).toFixed(2)}px: its parent task group ${String(movedGroup?.['parentTaskGroupId']).slice(-4)} (task group of task 1 ends ${a.slice(-4)}); task 2 parentTaskUid ${String(movedTask?.['parentTaskUid'])}. The MSPDI OutlineLevel of the export is not pressed here (press-b)`,
  })
  expect(Number.isFinite(indent), 'premise: S-37 states a number').toBe(true)
  expect(movedGroup?.['parentTaskGroupId'], 'premise: the drag put the task group one level in under the other').toBe(a)
  expect(movedTask?.['parentTaskUid'], 'HM-12: the moved Task hangs under the new parent\'s Task').toBe(1)
})

// Spec: FR-033, DU-2, AT-54
test('DFC-2270: a copied task group without its representative Task carries no representativeTaskUid, copies no Task, and leaves the original Task without a parent', async () => {
  test.setTimeout(180_000)
  const derived = groupId(11)
  const holder = groupId(12)
  const target = groupId(13)
  const groups = [
    { id: derived, representativeTaskUid: 21, siblingIndex: 0, style: theme },
    { id: holder, name: 'Holder', siblingIndex: 1, style: theme },
    { id: target, representativeTaskUid: 22, siblingIndex: 2, style: theme },
  ]
  await openByDrop(page, 'press-a7-2270.json', documentWith(groups, [taskOn(21, holder, 0, 'Original work'), taskOn(22, target, 1, 'Target work')]))
  const strip = await boxOf(`${TREE} [data-group-id="${derived}"] [data-task-group-grab]`)
  if (strip === null) throw new Error('no grab strip')
  await page.mouse.click(strip.x + strip.width / 2, strip.y + Math.min(strip.height, 20) / 2)
  await settle(page)
  await page.keyboard.press('Control+c')
  await nextPaint(page)
  await page.keyboard.press('Control+v')
  await settle(page)
  const doc = await readDocument(page)
  const copy = doc.scheduleData.taskGroups.find((g) => !groups.some((one) => one.id === g['id']))
  const original = doc.scheduleData.tasks.find((t) => t['uid'] === 21)
  const copyName = copy === undefined ? '' : await page.evaluate(({ tree, id }) => document.querySelector(`${tree} [data-group-id="${id}"] > span`)?.textContent ?? '', { tree: TREE, id: String(copy['id']) })
  test.info().annotations.push({
    type: 'measured',
    description: `copy ${copy === undefined ? 'not made' : `made: representativeTaskUid ${String(copy['representativeTaskUid'])}, name ${JSON.stringify(copy['name'])}, drawn name "${copyName}"`}; task groups ${doc.scheduleData.taskGroups.length}, tasks ${doc.scheduleData.tasks.length}; original Task parentTaskUid ${String(original?.['parentTaskUid'])}`,
  })
  expect(copy, 'premise: Ctrl+C and Ctrl+V made a copy of the task group').toBeDefined()
  expect(copy?.['representativeTaskUid'], 'DU-2: the copy writes no representativeTaskUid').toBeUndefined()
  expect(doc.scheduleData.tasks.length, 'DU-2: a Task not on the copied task group is not copied').toBe(2)
  expect(original?.['parentTaskUid'], 'the original Task keeps having no parent').toBeUndefined()
})

// Spec: FR-102, IR-4, IMPS-823
test('DFC-2710: the frame record counts SVG element names that hold capitals, such as clipPath', async () => {
  test.setTimeout(180_000)
  await openByDrop(page, 'press-a7-2710.json', documentWith([{ id: groupId(31), name: 'Lane', siblingIndex: 0, style: theme }], [taskOn(41, groupId(31), 0, 'Recorded work')]))
  const inSvg = await page.evaluate((svg) => {
    const names = new Set(Array.from(document.querySelectorAll(`${svg} *`)).map((e) => e.tagName).filter((n) => /[A-Z]/.test(n) && n !== n.toUpperCase()))
    return [...names]
  }, CANVAS_SVG)
  await page.evaluate(() => {
    const held = window as unknown as { pressA7Record: string[] }
    held.pressA7Record = []
    const keep = async (text: string): Promise<void> => {
      held.pressA7Record.push(text)
    }
    try {
      Object.defineProperty(navigator.clipboard, 'writeText', { value: keep, configurable: true })
    } catch {
      // Why: a host without navigator.clipboard leaves the copy event as the only way.
    }
    document.addEventListener('copy', (event) => {
      const text = event.clipboardData?.getData('text/plain') ?? ''
      if (text !== '') held.pressA7Record.push(text)
    }, true)
  })
  const press = async (): Promise<void> => {
    await page.mouse.move(VIEWPORT.width / 2, 14)
    await nextPaint(page)
    const at = await boxOf(`[data-icon="${RECORD}"]`)
    if (at === null) throw new Error(`${RECORD} is not on the screen`)
    await page.mouse.click(at.x + at.width / 2, at.y + at.height / 2)
    await settle(page)
  }
  await press()
  const bar = await boxOf(`${CANVAS_SVG} [data-figure="task-41-plan"]`)
  if (bar !== null) {
    await page.mouse.move(bar.x + bar.width / 2, bar.y + bar.height / 2, { steps: 4 })
    await page.mouse.move(bar.x + bar.width / 2 + 60, bar.y + bar.height / 2 + 30, { steps: 4 })
  }
  await settle(page)
  await press()
  await expect.poll(() => page.evaluate(() => (window as unknown as { pressA7Record: string[] }).pressA7Record.length), { message: 'the stopped record is handed over', timeout: 10_000 }).toBeGreaterThan(0)
  const record = await page.evaluate(() => (window as unknown as { pressA7Record: string[] }).pressA7Record.join('\n'))
  const counted = inSvg.filter((name) => new RegExp(`\\b${name}\\b`).test(record))
  const sample = record.split('\n').find((line) => /\bsvg\b/.test(line)) ?? record.split('\n')[1] ?? ''
  test.info().annotations.push({
    type: 'measured',
    description: `drawn SVG element names with capitals: ${inSvg.join(', ') || 'none'}; named in the record: ${counted.join(', ') || 'none'}; record ${record.length} chars, ${record.split('\n').length} lines; a frame line: ${sample.slice(0, 220)}`,
  })
  expect(inSvg.length, 'premise: the drawing holds an element whose name has capitals').toBeGreaterThan(0)
  expect(counted, 'IR-4: every element name is counted, capitals included').toEqual(inSvg)
})
