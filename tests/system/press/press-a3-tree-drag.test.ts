// File: press-a3-tree-drag.test: Press (prebeta 2026-12): A3 ledger rows on carrying task groups in the Task Group Panel, pressed on the shipped build. Spec-only.
import { expect, test, type Page } from '@playwright/test'
import { specTable } from '../../contract/spec-table'
import { VIEWPORT, answerConfirmation, enableAgentApi, launch, press, pressRowControl, readDocument, settle } from '../../use-case/uc-harness'

test.describe.configure({ mode: 'default' })

type Point = { x: number; y: number }
type Rect = { x: number; y: number; w: number; h: number }

// Spec: S-599, S-620
const S_599 = Number(/(\d+)\s*px/.exec(specTable('T-206').rows.find((one) => one.id === 'S-599')?.cells.join(' ') ?? '')?.[1] ?? 'NaN')

const TREE = '[data-role="Task Group Title Tree"]'
const id = (n: number): string => `a3e00000-0000-4000-8000-${String(n).padStart(12, '0')}`
const A = id(1)
const A1 = id(2)
const A2 = id(3)
const B = id(4)
const C = id(5)
const C1 = id(6)
const D = id(7)

let page: Page

const frame = (): Promise<void> => page.evaluate(() => new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))))
const rectOf = (selector: string): Promise<Rect | null> =>
  page.evaluate((s) => {
    const r = document.querySelector(s)?.getBoundingClientRect()
    return r === undefined || r.width === 0 ? null : { x: r.x, y: r.y, w: r.width, h: r.height }
  }, selector)
const rowSel = (g: string): string => `${TREE} [data-group-id="${g}"]`
const nameRect = async (g: string): Promise<Rect> => {
  const r = await rectOf(`${rowSel(g)} > span`)
  expect(r, `premise: row ${g.slice(-2)} is drawn`).not.toBeNull()
  return r!
}
const grabOf = async (g: string): Promise<Point> => {
  const r = await rectOf(`${rowSel(g)} [data-task-group-grab]`)
  expect(r, `premise: row ${g.slice(-2)} shows its grab strip`).not.toBeNull()
  return { x: r!.x + r!.w / 2, y: r!.y + Math.min(r!.h, 20) / 2 }
}
type Group = { id: string; parent: string | null; order: number; showMode: string }
const groups = async (): Promise<Group[]> =>
  ((await readDocument(page)).scheduleData.taskGroups as Array<Record<string, any>>).map((g) => ({ id: String(g['id']), parent: (g['parentTaskGroupId'] as string | undefined) ?? null, order: Number(g['siblingIndex'] ?? 0), showMode: String(g['showMode'] ?? 'automatic') }))
const childrenOf = (all: Group[], parent: string): Group[] => all.filter((g) => g.parent === parent).sort((a, b) => a.order - b.order)

const look = (): Promise<{ copy: Rect | null; copyOnTop: boolean; line: Rect | null; lineOnTop: boolean; ring: Rect | null; controls: number; frames: number }> =>
  page.evaluate(() => {
    const tree = document.querySelector('[data-role="Task Group Title Tree"]')!
    const box = (e: Element | null): { x: number; y: number; w: number; h: number } | null => {
      const r = e?.getBoundingClientRect()
      return r === undefined || r.width === 0 ? null : { x: r.x, y: r.y, w: r.width, h: r.height }
    }
    // Why: the cues take no point (pointer-events none), so for this reading only they are made hit-testable to ask
    // what is painted in front at their middle.
    const onTop = (e: Element | null): boolean => {
      const r = box(e)
      if (e === null || r === null) return false
      const style = (e as HTMLElement).style
      const kept = style.pointerEvents
      style.pointerEvents = 'auto'
      const top = document.elementFromPoint(r.x + r.w / 2, r.y + r.h / 2)
      style.pointerEvents = kept
      return top !== null && (top === e || e.contains(top))
    }
    const copy = document.querySelector('[data-role="Drag Copy"]')
    const line = document.querySelector('[data-role="Drop Line"]')
    const controls = [...tree.querySelectorAll('[data-role="Task Group Buttons"] [data-icon], [data-role="Pin Button"]')].filter((one) => getComputedStyle(one).visibility === 'visible' && one.getBoundingClientRect().width > 0).length
    const frames = [...tree.querySelectorAll('[data-group-id]')].filter((one) => {
      const style = getComputedStyle(one)
      return style.outlineStyle !== 'none' && parseFloat(style.outlineWidth) > 0
    }).length
    return { copy: box(copy), copyOnTop: onTop(copy), line: box(line), lineOnTop: onTop(line), ring: box(document.querySelector('[data-drop-ring]')), controls, frames }
  })

// Why: a new document with A (children A1, A2), B, C (child C1) and D at the top level, each holding one task.
const fresh = async (): Promise<void> => {
  await page.keyboard.press('Escape')
  await press(page, 'IC-98')
  if ((await page.locator('[data-role="Confirmation Message"]').count()) > 0) await answerConfirmation(page, 'proceed')
  const existing = (await readDocument(page)).scheduleData.taskGroups.map((g) => String(g['id']))
  const commands: unknown[] = existing.map((one) => ({ type: 'deleteTaskGroup', taskGroupId: one }))
  commands.push(
    { type: 'createTaskGroup', id: A, name: 'Alpha', siblingIndex: 0, showMode: 'shown' },
    { type: 'createTaskGroup', id: A1, name: 'Alpha one', parentTaskGroupId: A, siblingIndex: 0, showMode: 'shown' },
    { type: 'createTaskGroup', id: A2, name: 'Alpha two', parentTaskGroupId: A, siblingIndex: 1, showMode: 'shown' },
    { type: 'createTaskGroup', id: B, name: 'Bravo', siblingIndex: 1, showMode: 'shown' },
    { type: 'createTaskGroup', id: C, name: 'Charlie', siblingIndex: 2, showMode: 'shown' },
    { type: 'createTaskGroup', id: C1, name: 'Charlie one', parentTaskGroupId: C, siblingIndex: 0, showMode: 'shown' },
    { type: 'createTaskGroup', id: D, name: 'Delta', siblingIndex: 3, showMode: 'shown' },
  )
  const outcome = await page.evaluate((commands) => {
    const api = (window as any).grSchedulerAgentApi
    return api.applyCommands({ expectedStamp: api.readStamp(), commands })
  }, commands)
  expect(outcome.isAccepted, `premise: the task groups are made (${JSON.stringify(outcome.refusal ?? null)})`).toBe(true)
  await settle(page)
}

test.beforeAll(async ({ browser }) => {
  test.setTimeout(120_000)
  page = await browser.newPage({ viewport: VIEWPORT })
  await launch(page)
  await enableAgentApi(page)
})
test.afterAll(async () => {
  await page.close()
})

// Spec: HF-15, UC-002, HM-3a
test('DFC-2900: one drag of the grab strip both places and nests a task group: Delta carried to below Alpha one at its depth becomes Alpha\'s second child', async () => {
  await fresh()
  const from = await grabOf(D)
  const a1 = await nameRect(A1)
  const target = { x: a1.x + 4, y: a1.y + a1.h + 1 }
  await page.mouse.move(from.x, from.y)
  await page.mouse.down()
  for (let i = 1; i <= 12; i += 1) {
    await page.mouse.move(from.x + ((target.x - from.x) * i) / 12, from.y + ((target.y - from.y) * i) / 12)
    await frame()
  }
  // Why: at the boundary the horizontal place picks the depth; between two children of Alpha the shallowest drop is a child of Alpha.
  const depths: Array<{ x: number; left: number }> = []
  for (let x = 10; x <= 180; x += 10) {
    await page.mouse.move(x, target.y)
    await frame()
    const line = (await look()).line
    if (line !== null) depths.push({ x, left: Math.round(line.x) })
  }
  const lefts = [...new Set(depths.map((d) => d.left))].sort((p, q) => p - q)
  const childX = depths.find((d) => d.left === lefts[0])?.x ?? target.x
  await page.mouse.move(childX, target.y)
  await frame()
  const cue = await look()
  await page.mouse.up()
  await settle(page)
  const all = await groups()
  const delta = all.find((g) => g.id === D)!
  const order = childrenOf(all, A).map((g) => g.id)
  test.info().annotations.push({ type: 'measured', description: `carried to the boundary under Alpha one (y ${target.y.toFixed(0)}), drop line lefts by x ${depths.map((d) => `${d.x}:${d.left}`).join(' ')}, released at x ${childX}: drop line ${JSON.stringify(cue.line)} before the release; Delta parent ${delta.parent === A ? 'Alpha' : String(delta.parent)}, Alpha children ${order.map((g) => g.slice(-2)).join(',')}` })
  expect(cue.line, 'the drop is shown before the release').not.toBeNull()
  expect(delta.parent, 'one drag nested Delta under Alpha').toBe(A)
  expect(order, 'between Alpha one and Alpha two').toEqual([A1, D, A2])
})

// Spec: HF-15, HF-6, S-599, JDG-2460
test('DFC-2960: while a task group is carried, the name copy and the drop line are in front of every row, the copy stands S-599 right and below the pointer, no control shows and the rows are not rebuilt', async () => {
  await fresh()
  const from = await grabOf(D)
  await page.evaluate(() => {
    ;(window as any).pressA3Rebuilds = 0
    new MutationObserver((records) => {
      if (records.some((one) => one.addedNodes.length > 0)) (window as any).pressA3Rebuilds += 1
    }).observe(document.querySelector('[data-role="Task Group Title Tree"]')!, { childList: true, subtree: true })
  })
  await page.mouse.move(from.x, from.y)
  await page.mouse.down()
  const miss = { copy: 0, copyBehind: 0, lineBehind: 0, offset: 0, controls: 0 }
  let frames = 0
  const offsets: string[] = []
  for (let y = from.y - 4; y > 120; y -= 6) {
    const at = { x: from.x + 30, y }
    await page.mouse.move(at.x, at.y)
    await frame()
    const seen = await look()
    frames += 1
    if (seen.copy === null) miss.copy += 1
    else {
      if (!seen.copyOnTop) miss.copyBehind += 1
      if (Math.abs(seen.copy.x - at.x - S_599) > 1.5 || Math.abs(seen.copy.y - at.y - S_599) > 1.5) {
        miss.offset += 1
        if (offsets.length < 3) offsets.push(`(${(seen.copy.x - at.x).toFixed(1)}, ${(seen.copy.y - at.y).toFixed(1)})`)
      }
    }
    if (seen.line !== null && !seen.lineOnTop) miss.lineBehind += 1
    if (seen.controls > 0) miss.controls += 1
  }
  const rebuilds = await page.evaluate(() => (window as any).pressA3Rebuilds as number)
  await page.keyboard.press('Escape')
  await page.mouse.up()
  await settle(page)
  test.info().annotations.push({ type: 'measured', description: `${frames} carried frames: ${JSON.stringify(miss)}; copy offsets off S-599 ${S_599}: ${offsets.join(' ') || 'none'}; tree rebuilds ${rebuilds}` })
  expect(miss).toEqual({ copy: 0, copyBehind: 0, lineBehind: 0, offset: 0, controls: 0 })
  expect(rebuilds, 'the rows are not rebuilt while carrying').toBeLessThanOrEqual(1)
})

// Spec: HF-15, S-213, S-620, JDG-2461
test('DFC-2961: at a row boundary only the ringed line shows: no parent frame, the line on the boundary, the ring at its left end moving with the depth', async () => {
  await fresh()
  const from = await grabOf(D)
  const a1 = await rectOf(rowSel(A1))
  expect(a1, 'premise: Alpha one is drawn').not.toBeNull()
  const boundary = a1!.y + a1!.h
  await page.mouse.move(from.x, from.y)
  await page.mouse.down()
  for (let i = 1; i <= 10; i += 1) {
    await page.mouse.move(from.x + 20, from.y + ((boundary + 1 - from.y) * i) / 10)
    await frame()
  }
  const readings: Array<Awaited<ReturnType<typeof look>> & { x: number }> = []
  for (const x of [20, 60, 100, 140]) {
    await page.mouse.move(x, boundary + 1)
    await frame()
    readings.push({ ...(await look()), x })
  }
  await page.keyboard.press('Escape')
  await page.mouse.up()
  await settle(page)
  const rings = new Set(readings.map((r) => (r.ring === null ? 'none' : r.ring.x.toFixed(0))))
  test.info().annotations.push({ type: 'measured', description: `boundary under Alpha one at y ${boundary.toFixed(1)}: ${readings.map((r) => `x ${r.x}: line ${r.line === null ? 'none' : `y ${(r.line.y + r.line.h / 2).toFixed(1)} left ${r.line.x.toFixed(1)}`}, ring ${r.ring === null ? 'none' : `${r.ring.w.toFixed(1)} at x ${(r.ring.x + r.ring.w / 2).toFixed(1)}`}, frames ${r.frames}`).join('; ')}` })
  for (const r of readings) {
    expect(r.frames, `x ${r.x}: no parent frame`).toBe(0)
    expect(r.line, `x ${r.x}: the drop line shows`).not.toBeNull()
    expect(r.ring, `x ${r.x}: the ring shows`).not.toBeNull()
    expect(Math.abs(r.line!.y + r.line!.h / 2 - boundary), `x ${r.x}: the line lies on the row boundary`).toBeLessThan(3)
    expect(Math.abs(r.ring!.x + r.ring!.w / 2 - r.line!.x), `x ${r.x}: the ring stands at the line's left end`).toBeLessThan(3)
  }
  expect(rings.size, 'the ring moves with the depth').toBeGreaterThan(1)
})

// Spec: HF-15, HM-6, JDG-4210
test('DFC-3723: a task group carried as the last child of a folded task group leaves the parent folded', async () => {
  await fresh()
  await pressRowControl(page, C, 'IC-77')
  const folded = childrenOf(await groups(), C).map((g) => g.showMode)
  const c = await nameRect(C)
  const from = await grabOf(B)
  const target = { x: c.x + 40, y: c.y + c.h + 1 }
  await page.mouse.move(from.x, from.y)
  await page.mouse.down()
  for (let i = 1; i <= 12; i += 1) {
    await page.mouse.move(from.x + ((target.x - from.x) * i) / 12, from.y + ((target.y - from.y) * i) / 12)
    await frame()
  }
  await page.mouse.up()
  await settle(page)
  const after = await groups()
  const kids = childrenOf(after, C)
  test.info().annotations.push({ type: 'measured', description: `Charlie folded (children ${folded.join(',')}); Bravo carried to (${target.x.toFixed(0)}, ${target.y.toFixed(0)}): Charlie children ${kids.map((g) => `${g.id === B ? 'Bravo' : g.id.slice(-2)}:${g.showMode}`).join(', ')}` })
  expect(folded.every((m) => m === 'hiddenUntilZoomIn'), 'premise: IC-77 folded Charlie').toBe(true)
  expect(kids[kids.length - 1]?.id, 'Bravo is the last child of Charlie').toBe(B)
  expect(kids.every((g) => g.showMode === 'hiddenUntilZoomIn'), 'HF-15: Charlie stays folded').toBe(true)
})
