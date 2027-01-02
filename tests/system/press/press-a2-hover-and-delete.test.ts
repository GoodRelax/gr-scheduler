// File: press-a2-hover-and-delete.test: Press (prebeta 2026-12): ledger rows at jissoku-machi pressed on the shipped build dist/index.html. Spec-only.
import { expect, test, type Page } from '@playwright/test'
import { bare, specTable } from '../../contract/spec-table'
import { VIEWPORT, launch, nextPaint, openByDrop, pressRowControl, press, readSample, settle } from '../../use-case/uc-harness'
import { rowOf } from '../sws-case'
import { cancelRelayDialog } from '../relay-dialog'
import { grsJsonFileOf, heldDocumentOf } from '../../fixtures/grs-json-file-document'

test.describe.configure({ mode: 'serial', timeout: 180_000 })

const numberIn = (cell: string): number => Number(/-?\d+(?:\.\d+)?/.exec(cell.replace(/`/g, ''))?.[0] ?? 'NaN')
const s206 = (id: string): number => numberIn(rowOf(specTable('T-206'), id).by['\u65e2\u5b9a'] ?? '')

const G = (n: number): string => `a2000000-0000-4000-8000-0000000002${String(n).padStart(2, '0')}`
const style = (shape: string): Record<string, unknown> => ({ taskShape: shape, fill: { color: { type: 'theme' }, opacityPercent: 100 }, stroke: { color: { type: 'theme' }, opacityPercent: 100, widthPx: 1 } })
type Task = Record<string, unknown> & { uid: number; group: number; shape?: string }
const documentOf = (groups: number[], tasks: Task[], settings: Record<string, unknown> = {}): string => {
  const d = heldDocumentOf(JSON.parse(readSample('Three-Year Product Plan.json'))) as { scheduleData: Record<string, any>; documentSettings: Record<string, any> }
  d.scheduleData['taskGroups'] = groups.map((n, i) => ({ id: G(n), name: `Lane ${n}`, siblingIndex: i, style: { color: { type: 'theme' } } }))
  d.scheduleData['tasks'] = tasks.map(({ group, shape, ...rest }, i) => ({ milestone: false, siblingIndex: i, name: `Task ${rest.uid}`, ...rest, grs: { taskGroupId: G(group), style: style(shape ?? 'rectangle') } }))
  delete d.scheduleData['resources']
  delete d.scheduleData['assignments']
  d.scheduleData['highestIssuedUid'] = 900
  d.scheduleData['project'] = { ...d.scheduleData['project'], statusDate: '2026-04-03T17:00:00' }
  d.documentSettings = { ...d.documentSettings, dayWidthPx: 30, scrollPosition: { type: 'fixed', leftEdgeDay: '2026-04-01', leftEdgeDayOffsetPercent: 0, topEdgeTaskGroupId: G(groups[0] ?? 1), topEdgeTaskGroupOffsetPercent: 0 }, ...settings }
  return JSON.stringify(grsJsonFileOf(d))
}

let page: Page
let opened = 0
const open = async (groups: number[], tasks: Task[], settings: Record<string, unknown> = {}): Promise<void> => {
  opened += 1
  await openByDrop(page, `press-a2-misc-${opened}.json`, documentOf(groups, tasks, settings))
}
type Box = { x: number; y: number; w: number; h: number }
const boxOf = (selector: string): Promise<Box | null> =>
  page.evaluate((s: string) => {
    const e = document.querySelector(s)
    if (!e || e.getClientRects().length === 0) return null
    const r = e.getBoundingClientRect()
    return { x: r.x, y: r.y, w: r.width, h: r.height }
  }, selector)
// Why: "drawn darker" is read as any change of the painted fill, stroke or opacity of the figure and its parts.
const paintOf = (figure: string): Promise<string> =>
  page.evaluate((f: string) => {
    const all = [...document.querySelectorAll(`[data-figure="${f}"]`)].filter((one) => one.closest('defs') === null)
    if (all.length === 0) return 'missing'
    return all.flatMap((e) => [e, ...e.querySelectorAll('*')]).map((one) => {
      const s = getComputedStyle(one)
      return [s.fill, s.stroke, s.opacity, s.fillOpacity, s.strokeOpacity, s.strokeWidth].join(',')
    }).join('|')
  }, figure)

test.beforeAll(async ({ browser }) => {
  page = await browser.newPage({ viewport: VIEWPORT, locale: 'en-US' })
  await launch(page)
})
test.afterAll(async () => {
  await page.close()
})

// Spec: IMPS-1660, IMPS-1672, T-267, GA-18, GA-21, AR-4
test('DFC-3850: hovering darkens only the grab area that answers, and the dependency tool starts a line from the progress label', async () => {
  await open([1, 2, 3, 4], [
    { uid: 1, group: 1, start: '2026-04-06T08:00:00', finish: '2026-04-17T17:00:00', shape: 'rectangle' },
    { uid: 2, group: 2, start: '2026-04-06T08:00:00', finish: '2026-04-17T17:00:00', shape: 'arrow' },
    { uid: 3, group: 3, start: '2026-04-21T08:00:00', finish: '2026-04-30T17:00:00', shape: 'rectangle' },
    // Why: an in-progress task holds actualStop (T-019), or the document is refused (RS-120).
    { uid: 4, group: 4, start: '2026-04-06T08:00:00', finish: '2026-04-17T17:00:00', actualStart: '2026-04-06T08:00:00', actualStop: '2026-04-09T17:00:00', shape: 'rectangle' },
  ])
  const lines: string[] = []
  const marker = await boxOf('[data-figure="task-1-marker"]')
  expect(marker, 'premise: the not-started bar has its mark').not.toBeNull()
  const calm = { marker: await paintOf('task-1-marker'), dummy: await paintOf('task-1-dummies') }
  await page.mouse.move(marker!.x + marker!.w / 2, marker!.y + marker!.h / 2)
  await settle(page)
  const onMark = { marker: await paintOf('task-1-marker'), dummy: await paintOf('task-1-dummies') }
  lines.push(`pointer on the mark of task 1: mark changed ${onMark.marker !== calm.marker}, dummy changed ${onMark.dummy !== calm.dummy}`)
  await page.mouse.move(VIEWPORT.width / 2, 14)
  await settle(page)
  const dummy = await boxOf('[data-figure="task-2-dummies"]')
  expect(dummy, 'premise: the not-started arrow has its dummy').not.toBeNull()
  const arrowCalm = await paintOf('task-2-dummies')
  await page.mouse.move(dummy!.x + 1, dummy!.y + dummy!.h * 0.75)
  await settle(page)
  const onStart = await paintOf('task-2-dummies')
  lines.push(`pointer on the dummy start of arrow task 2: dummy changed ${onStart !== arrowCalm}`)
  await page.mouse.move(VIEWPORT.width / 2, 14)
  await settle(page)
  expect(onMark.marker, 'IMPS-1660: the mark that answers is drawn darker').not.toBe(calm.marker)
  expect(onMark.dummy, 'IMPS-1660: the dummy does not answer there, so it is not darker').toBe(calm.dummy)
  expect(onStart, 'IMPS-1660: the dummy start answers (GA-21), so the dummy is darker').not.toBe(arrowCalm)

  await press(page, 'IC-80')
  await press(page, 'IC-20')
  await cancelRelayDialog(page)
  const label = await page.evaluate(() => {
    const e = [...document.querySelectorAll('[data-figure^="task-4-"]')].find((one) => /label$/.test(one.getAttribute('data-figure') ?? '') && one.getAttribute('data-figure') !== 'task-4-label')
    if (!e) return null
    const r = e.getBoundingClientRect()
    return { name: e.getAttribute('data-figure'), x: r.x + r.width / 2, y: r.y + r.height / 2 }
  })
  const target = await boxOf('[data-figure="task-3-plan"]')
  expect(label, 'premise: the progress label of task 4 is drawn').not.toBeNull()
  expect(target, 'premise: task 3 is drawn').not.toBeNull()
  await press(page, 'IC-61')
  await page.mouse.move(label!.x, label!.y)
  await page.mouse.down()
  for (let i = 1; i <= 8; i++) await page.mouse.move(label!.x + ((target!.x + target!.w / 2 - label!.x) * i) / 8, label!.y + ((target!.y + target!.h / 2 - label!.y) * i) / 8)
  await page.mouse.up()
  await settle(page)
  await page.keyboard.press('Escape')
  await settle(page)
  const links = await page.evaluate(() => ((window as unknown as { grSchedulerAgentApi: { readDocument(): { scheduleData: { tasks: { uid: number; predecessorLinks?: { predecessorUid: number }[] }[] } } } }).grSchedulerAgentApi.readDocument().scheduleData.tasks.find((t) => t.uid === 3)?.predecessorLinks ?? []).map((l) => l.predecessorUid))
  lines.push(`dependency tool dragged from ${label?.name} to task 3: task 3 predecessors ${JSON.stringify(links)}`)
  await press(page, 'IC-80')
  test.info().annotations.push({ type: 'measured', description: lines.join('; ') })
  expect(links, 'IMPS-1672: the line starts from the progress label box').toContain(4)
})

// Spec: IMPS-262, IMPS-260, IMPS-261, IMPS-1117, S-214, S-147
test('DFC-3846: deleting a parent task marks its child shown on another task group as the task group delete does; an armed entrance under the pointer gets the S-147 underlay', async () => {
  await open([1, 2], [
    { uid: 1, group: 1, start: '2026-04-06T08:00:00', finish: '2026-04-24T17:00:00' },
    { uid: 2, group: 2, parentTaskUid: 1, start: '2026-04-08T08:00:00', finish: '2026-04-15T17:00:00' },
  ])
  const childRow = async (): Promise<string> =>
    page.evaluate(() => {
      const box = document.querySelector('[data-role="Confirmation Message"]')
      if (!box) return 'no confirmation'
      const rows = [...box.querySelectorAll('li, tr, p, div')].filter((one) => one.children.length === 0 || one.tagName === 'LI' || one.tagName === 'TR')
      return rows.map((one) => (one.textContent ?? '').trim()).filter((t) => t.includes('Task 2')).join(' / ') || (box.textContent ?? '').trim()
    })
  await pressRowControl(page, G(1), 'IC-82')
  const byGroup = await childRow()
  await page.keyboard.press('Escape')
  await settle(page)
  const plan = await boxOf('[data-figure="task-1-plan"]')
  expect(plan, 'premise: the parent task is drawn').not.toBeNull()
  await page.mouse.click(plan!.x + plan!.w / 2, plan!.y + plan!.h / 2)
  await settle(page)
  await page.keyboard.press('Delete')
  await settle(page)
  const byTask = await childRow()
  await page.keyboard.press('Escape')
  await settle(page)
  const lane2 = 'Lane 2'

  await page.mouse.move(VIEWPORT.width / 2, 14)
  await press(page, 'IC-27')
  const entrance = await boxOf('[data-icon="IC-27"]')
  await page.mouse.move(entrance!.x + entrance!.w / 2, entrance!.y + entrance!.h / 2)
  await settle(page)
  await nextPaint(page)
  // Why: the underlay may be painted as a background or as an inset shadow of the entrance; both are read as rgba.
  const underlay = await page.evaluate(() => {
    const e = document.querySelector('[data-icon="IC-27"]') as Element
    const s = getComputedStyle(e)
    const found: string[] = []
    const srgb = /color\(srgb ([\d.]+) ([\d.]+) ([\d.]+)(?: \/ ([\d.]+))?\)/.exec(s.boxShadow)
    if (srgb) found.push(`rgba(${[1, 2, 3].map((i) => Math.round(Number(srgb[i]) * 255)).join(', ')}, ${Number(srgb[4] ?? 1)})`)
    const rgba = /rgba?\(([^)]+)\)/.exec(s.boxShadow)
    if (rgba) found.push(`rgba(${(rgba[1] ?? '').split(',').map((v) => v.trim()).concat(['1']).slice(0, 4).join(', ')})`)
    found.push(s.backgroundColor)
    return { found, shadow: s.boxShadow }
  })
  await page.mouse.move(VIEWPORT.width / 2, VIEWPORT.height / 2)
  await settle(page)
  const away = await page.evaluate(() => getComputedStyle(document.querySelector('[data-icon="IC-27"]') as Element).boxShadow)
  await page.keyboard.press('Escape')
  await settle(page)
  const ink = bare(rowOf(specTable('T-236'), 'S-147').by['\u660e\u308b\u3044\u30c6\u30fc\u30de'] ?? '')
  const want = await page.evaluate(({ css, alpha }: { css: string; alpha: number }) => {
    const probe = document.createElement('div')
    probe.style.color = css
    document.body.append(probe)
    const [r, g, b] = (getComputedStyle(probe).color.match(/\d+/g) ?? []).map(Number)
    probe.remove()
    return `rgba(${r}, ${g}, ${b}, ${alpha})`
  }, { css: ink, alpha: s206('S-214') / 100 })
  const markOf = (text: string): string => text.slice(text.lastIndexOf('Task 2') + 'Task 2'.length).trim()
  test.info().annotations.push({ type: 'measured', description: `confirmation when deleting Lane 1: "${byGroup}"; when deleting parent task 1: "${byTask}" (child mark "${markOf(byGroup)}" / "${markOf(byTask)}"; neither names ${lane2}); armed IC-27 under the pointer: shadow ${underlay.shadow}, read ${JSON.stringify(underlay.found)} (want ${want}); pointer away: ${away}` })
  expect(markOf(byGroup), 'premise: the task group delete marks the child shown on another task group').not.toBe('')
  expect(markOf(byTask), 'IMPS-262: the task delete marks the child the same way').toBe(markOf(byGroup))
  expect(underlay.found, 'IMPS-1117: S-147 at S-214 under the armed entrance').toContain(want)
  expect(away, 'IMPS-1117: the underlay leaves with the pointer').toBe('none')
})

// Spec: FR-039, S-529, TV-11
test('DFC-2117: the letters of the Filtered by Checks Bar are drawn at the S-529 weight', async () => {
  await launch(page)
  await page.mouse.move(VIEWPORT.width / 2, VIEWPORT.height / 2)
  await page.keyboard.press('Control+f')
  await settle(page)
  const panel = '[data-role="Search Window"]'
  await page.click(`${panel} [data-search-shown-all]`)
  await settle(page)
  await page.click(`${panel} [data-icon="IC-143"]`)
  await settle(page)
  const band = `[data-role="${bare(rowOf(specTable('T-103'), 'U-67').by['\u78ba\u5b9a\u540d\uff08\u82f1\uff09'] ?? '')}"]`
  const weights = await page.evaluate((s: string) => {
    const e = document.querySelector(s)
    if (!e) return null
    return [e, ...e.querySelectorAll('*')].filter((one) => [...one.childNodes].some((n) => n.nodeType === 3 && (n.textContent ?? '').trim() !== '')).map((one) => `${(one.textContent ?? '').trim().slice(0, 30)}=${getComputedStyle(one).fontWeight}`)
  }, band)
  test.info().annotations.push({ type: 'measured', description: `band ${band}: ${JSON.stringify(weights)}; S-529 ${s206('S-529')}` })
  expect(weights, 'premise: the band is shown').not.toBeNull()
  expect((weights ?? []).length).toBeGreaterThan(0)
  for (const w of weights ?? []) expect(w.split('=').pop(), `FR-039: ${w}`).toBe(String(s206('S-529')))
})

// Spec: IV-22, G-1, ND-1
test('DFC-1065: a document whose drawn shape disagrees with Task.milestone is not drawn against Task.milestone', async () => {
  await launch(page)
  const before = await page.evaluate(() => document.querySelectorAll('[data-role="Schedule Canvas"] svg [data-figure$="-plan"]').length)
  const d = JSON.parse(documentOf([1], [{ uid: 1, group: 1, start: '2026-04-06T08:00:00', finish: '2026-04-10T17:00:00' }])) as { scheduleData: { tasks: Record<string, any>[] } }
  const task = d.scheduleData.tasks[0]!
  task['grs']['style'] = { milestoneShape: 'diamond', fill: { color: { type: 'theme' }, opacityPercent: 100 }, stroke: { color: { type: 'theme' }, opacityPercent: 100, widthPx: 1 } }
  opened += 1
  await openByDrop(page, `press-a2-misc-${opened}.json`, JSON.stringify(grsJsonFileOf(d)))
  const after = await page.evaluate(() => {
    const plans = document.querySelectorAll('[data-role="Schedule Canvas"] svg [data-figure$="-plan"]').length
    const plan = document.querySelector('[data-figure="task-1-plan"]')
    const label = document.querySelector('[data-figure="task-1-label"]')?.textContent ?? ''
    return { plans, opened: plans === 1 && label.startsWith('Task 1'), plan: plan ? plan.getBoundingClientRect().width : null, notification: (document.querySelector('[data-role="Notification Area"]')?.textContent ?? '').trim().slice(0, 200) }
  })
  test.info().annotations.push({ type: 'measured', description: `dropped a task with milestone=false and a milestone shape: plan figures before ${before}, after ${after.plans}; opened ${after.opened}; plan width ${after.plan}; notification "${after.notification}"` })
  if (after.opened) {
    expect(after.plan, 'IV-22/G-1: drawn as the bar Task.milestone says').toBeGreaterThan(20)
  } else {
    expect(after.plans, 'IV-22: the refused document leaves the open one as it was').toBe(before)
    expect(after.notification.length, 'IV-22: the refusal is told').toBeGreaterThan(0)
  }
})
