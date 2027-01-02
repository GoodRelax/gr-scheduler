// File: press-a3-panel-divider.test: Press (prebeta 2026-12): A3 ledger rows on the Panel Divider and the start-up screen, pressed on the shipped build. Spec-only.
import { expect, test, type Page } from '@playwright/test'
import { specTable } from '../../contract/spec-table'
import { VIEWPORT, enableAgentApi, figureBox, launch, press, readDocument, settle } from '../../use-case/uc-harness'

test.describe.configure({ mode: 'default' })


// Spec: S-134, S-268, S-248
const settingPx = (id: string): number => Number(/(\d+(?:\.\d+)?)\s*px/.exec(specTable('T-206').rows.find((one) => one.id === id)?.cells.join(' ') ?? '')?.[1] ?? 'NaN')
const S_134 = settingPx('S-134')
const S_268 = settingPx('S-268')
const S_248 = settingPx('S-248')

const TASK_GROUP_PANEL = '[data-role="Task Group Panel"]'
const PROPERTIES_PANEL = '[data-role="Properties Panel"]'

let page: Page

const frame = (): Promise<void> => page.evaluate(() => new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))))

const rectOf = (selector: string): Promise<{ left: number; right: number; top: number; bottom: number; width: number } | null> =>
  page.evaluate((s) => {
    const r = document.querySelector(s)?.getBoundingClientRect()
    return r === undefined || r.width === 0 ? null : { left: r.left, right: r.right, top: r.top, bottom: r.bottom, width: r.width }
  }, selector)

// Why: the Panel Divider band whose middle is nearest the given edge.
const dividerAt = (edge: number): Promise<{ x: number; y: number; left: number; right: number } | null> =>
  page.evaluate((edge) => {
    let best: { x: number; y: number; left: number; right: number; off: number } | null = null
    for (const one of Array.from(document.querySelectorAll('[data-role="Panel Divider"]'))) {
      const r = one.getBoundingClientRect()
      if (r.width <= 0 || r.height <= 0) continue
      const off = Math.abs(r.left + r.width / 2 - edge)
      if (best === null || off < best.off) best = { x: r.left + r.width / 2, y: r.top + r.height / 2, left: r.left, right: r.right, off }
    }
    return best === null || best.off > 12 ? null : best
  }, edge)

const taskGroupPanelWidth = async (): Promise<number> => (await rectOf(TASK_GROUP_PANEL))?.width ?? NaN
const savedTaskGroupPanelWidth = async (): Promise<number> => Number((await readDocument(page)).documentSettings['taskGroupPanelWidthPx'])

// Why: a held drag of the Task Group Panel's divider; the width is read while held after each step, and after the release.
const dragTaskGroupDivider = async (dx: number, steps = 8): Promise<{ held: number[]; after: number; pressedOn: string }> => {
  const edge = (await rectOf(TASK_GROUP_PANEL))!.right
  const divider = await dividerAt(edge)
  expect(divider, 'premise: a Panel Divider stands at the Task Group Panel edge').not.toBeNull()
  const from = { x: divider!.x, y: divider!.y }
  const pressedOn = await page.evaluate((p) => document.elementFromPoint(p.x, p.y)?.closest('[data-role]')?.getAttribute('data-role') ?? '', from)
  await page.mouse.move(from.x, from.y)
  await page.mouse.down()
  const held: number[] = []
  for (let i = 1; i <= steps; i += 1) {
    await page.mouse.move(from.x + (dx * i) / steps, from.y)
    await frame()
    held.push(await taskGroupPanelWidth())
  }
  await page.mouse.up()
  await settle(page)
  return { held, after: await taskGroupPanelWidth(), pressedOn }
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

// Spec: OP-10, FR-053, S-534, S-535, GR-19, GR-22
test('DFC-2220: on the start-up screen task 1 starts S-534 right of the Row Area, the palette stands at the Row Area top right, and the start fade point answers its own press', async () => {
  const panel = (await rectOf(TASK_GROUP_PANEL))!
  const plan = await figureBox(page, 'task-1-plan')
  expect(plan, 'premise: task 1 is drawn on the start-up screen').not.toBeNull()
  const palette = await rectOf('[data-role="Command Palette"]')
  const lanes = await page.evaluate(() => {
    const bars = [...document.querySelectorAll('[data-role="Scrollbars"]')].map((one) => one.getBoundingClientRect()).filter((r) => r.width > 0 && r.height > r.width)
    const ground = document.querySelector('[data-figure="ruler-ground"]')?.getBoundingClientRect()
    return { right: Math.min(...bars.map((r) => r.left)), top: ground === undefined ? NaN : ground.bottom }
  })
  const margin = S_134 / 2 + S_268 / 2
  // Why: the bar runs far past the window; a point where the plan itself is topmost chooses it (MK-13).
  const onPlan = await page.evaluate(() => {
    for (let x = 230; x < 1800; x += 4) for (let y = 70; y < 95; y += 1) if (document.elementFromPoint(x, y)?.getAttribute('data-figure') === 'task-1-plan') return { x, y }
    return null
  })
  expect(onPlan, 'premise: a point of task 1 plan is on the screen').not.toBeNull()
  await page.mouse.click(onPlan!.x, onPlan!.y)
  await settle(page)
  const handles = await page.evaluate(() =>
    [...document.querySelectorAll('[data-figure="task-1-slope-handle"]')].map((one) => {
      const r = one.getBoundingClientRect()
      const x = r.x + r.width / 2
      const y = r.y + r.height / 2
      const top = document.elementFromPoint(x, y)
      return { x, y, top: top?.closest('[data-role]')?.getAttribute('data-role') ?? top?.tagName ?? '' }
    }),
  )
  // Why: GA-7 stands on the top edge of the plan (the start side), GA-8 on the bottom edge.
  const startHandle = handles.reduce<(typeof handles)[number] | null>((high, one) => (high === null || one.y < high.y ? one : high), null)
  const slopeOf = async (): Promise<unknown> => (await readDocument(page)).scheduleData.tasks.find((t) => t['uid'] === 1)?.['grs']?.['startSlopeElapsedMinutes']
  const slopeBefore = await slopeOf()
  if (startHandle !== null) {
    await page.mouse.move(startHandle.x, startHandle.y)
    await page.mouse.down()
    for (let i = 1; i <= 8; i += 1) await page.mouse.move(startHandle.x + i * 8, startHandle.y)
    await page.mouse.up()
    await settle(page)
  }
  const slopeAfter = await slopeOf()
  if (slopeAfter !== slopeBefore) {
    await page.keyboard.press('Control+z')
    await settle(page)
  }
  test.info().annotations.push({
    type: 'measured',
    description: `panel right ${panel.right.toFixed(2)}, task-1-plan left ${plan!.x.toFixed(2)} (gap ${(plan!.x - panel.right).toFixed(2)}, S-534 ${margin}); palette ${palette === null ? 'not shown' : `left ${palette.left.toFixed(1)} right ${palette.right.toFixed(1)} top ${palette.top.toFixed(1)}`}, lanes right ${lanes.right.toFixed(1)} top ${lanes.top.toFixed(1)}; fade points ${handles.map((h) => `(${h.x.toFixed(1)}, ${h.y.toFixed(1)}) topmost ${h.top}`).join(', ')}; start fade point pulled 64 px right: startSlopeElapsedMinutes ${String(slopeBefore)} -> ${String(slopeAfter)}`,
  })
  expect(Math.abs(plan!.x - panel.right - margin), 'OP-10: the first day starts S-534 right of the Row Area left edge').toBeLessThan(1.5)
  expect(palette, 'premise: the palette is shown').not.toBeNull()
  expect(Math.abs(palette!.top - lanes.top), 'S-535: the palette top is the Row Area top').toBeLessThan(2)
  expect(palette!.right, 'S-535: the palette stands at the right of the Row Area').toBeGreaterThan(lanes.right - 60)
  expect(startHandle, 'premise: the chosen task 1 shows its start slope point').not.toBeNull()
  expect(startHandle!.top, 'neither the Panel Divider nor the Command Palette covers the start fade point').toBe('Schedule Canvas')
  expect(slopeAfter, 'the press on the start slope point takes it').not.toBe(slopeBefore)
  await page.keyboard.press('Escape')
  await settle(page)
})

// Spec: FR-052, FR-039, T-252, ZE-4
test('DFC-639: while held, the drawn width is the width the release at that point leaves -- left of the floor, at it and right of it -- and a release that keeps the value marks nothing unsaved', async () => {
  test.setTimeout(240_000)
  const seen: string[] = []
  // Why: right of the floor first, then onto it, so each step starts from a width the last one left.
  for (const dx of [50, -20, -500]) {
    const before = await taskGroupPanelWidth()
    const pulled = await dragTaskGroupDivider(dx, 8)
    const lastHeld = pulled.held[pulled.held.length - 1]!
    seen.push(`dx ${dx}: ${before.toFixed(2)} -> held ${lastHeld.toFixed(2)}, after ${pulled.after.toFixed(2)}`)
    test.info().annotations.push({ type: 'measured', description: seen.join('; ') })
    if (dx > -100) expect(Math.abs(pulled.after - before - dx), `premise: dx ${dx} moves the divider by the pull`).toBeLessThan(1.5)
    expect(Math.abs(lastHeld - pulled.after), `dx ${dx}: the release leaves the width drawn while held`).toBeLessThan(0.5)
  }
  const saved = await savedTaskGroupPanelWidth()
  const unsavedStatus = await page.evaluate(() => {
    const asking = new Event('beforeunload', { cancelable: true })
    window.dispatchEvent(asking)
    return asking.defaultPrevented
  })
  await page.keyboard.press('Control+s')
  await expect.poll(() => page.evaluate(() => ((window as any).__grsSaved as unknown[]).length)).toBeGreaterThan(0)
  await settle(page)
  await dragTaskGroupDivider(-80, 8)
  const savedAgain = await savedTaskGroupPanelWidth()
  const unsavedAfterSameValue = await page.evaluate(() => {
    const asking = new Event('beforeunload', { cancelable: true })
    window.dispatchEvent(asking)
    return asking.defaultPrevented
  })
  seen.push(`at the floor saved ${saved} (unsaved before saving ${unsavedStatus}); saved with Ctrl+S, pulled 80 px left at the floor: saved ${savedAgain}, unsaved ${unsavedAfterSameValue}`)
  test.info().annotations.push({ type: 'measured', description: seen.join('; ') })
  expect(savedAgain, 'premise: the release at the floor keeps the saved value').toBe(saved)
  expect(unsavedAfterSameValue, 'T-252: a release that keeps the value is no edit of the document').toBe(false)
})

// Spec: GR-22, FR-052, S-134, S-171, S-248
test('DFC-644: the whole S-134 band of the Properties Panel edge grabs it, and the panel width follows the pointer from the drawn width, both ways, down to S-248', async () => {
  test.setTimeout(180_000)
  await press(page, 'IC-17')
  const panel = await rectOf(PROPERTIES_PANEL)
  expect(panel, 'premise: IC-17 shows the Properties Panel').not.toBeNull()
  const divider = await dividerAt(panel!.left)
  expect(divider, 'premise: a Panel Divider stands at the Properties Panel edge').not.toBeNull()
  const y = panel!.top + 200
  const band = await page.evaluate(
    ({ left, right, y }) => {
      const out: string[] = []
      for (let x = left + 0.5; x < right; x += 1) {
        const top = document.elementFromPoint(x, y)
        out.push(top?.closest('[data-role]')?.getAttribute('data-role') ?? top?.tagName ?? 'none')
      }
      return out
    },
    { left: divider!.x - S_134 / 2, right: divider!.x + S_134 / 2, y },
  )
  const pull = async (from: number, dx: number): Promise<{ held: number; after: number }> => {
    await page.mouse.move(from, y)
    await page.mouse.down()
    for (let i = 1; i <= 8; i += 1) await page.mouse.move(from + (dx * i) / 8, y)
    await frame()
    const held = (await rectOf(PROPERTIES_PANEL))?.width ?? NaN
    await page.mouse.up()
    await settle(page)
    return { held, after: (await rectOf(PROPERTIES_PANEL))?.width ?? NaN }
  }
  const w0 = panel!.width
  // Why: pressed near the band's left end, then near its right end, so both halves are pressed.
  const narrower = await pull(divider!.x - S_134 / 2 + 1, 40)
  const edge1 = (await dividerAt((await rectOf(PROPERTIES_PANEL))!.left))!
  const wider = await pull(edge1.x + S_134 / 2 - 1, -40)
  const edge2 = (await dividerAt((await rectOf(PROPERTIES_PANEL))!.left))!
  const floor = await pull(edge2.x, 900)
  test.info().annotations.push({
    type: 'measured',
    description: `panel width ${w0.toFixed(2)}; band ${S_134} px answers ${band.join('/')}; 40 px right: held ${narrower.held.toFixed(2)} after ${narrower.after.toFixed(2)}; 40 px left: held ${wider.held.toFixed(2)} after ${wider.after.toFixed(2)}; 900 px right: held ${floor.held.toFixed(2)} after ${floor.after.toFixed(2)} (S-248 ${S_248})`,
  })
  expect(band.every((one) => one === 'Panel Divider'), 'GR-22: every pixel of the band is the Panel Divider').toBe(true)
  expect(Math.abs(narrower.held - (w0 - 40)), 'FR-052: held, the width is the drawn width less the travel').toBeLessThan(1.5)
  expect(Math.abs(narrower.after - (w0 - 40)), 'the right pull leaves the narrower width').toBeLessThan(1.5)
  expect(Math.abs(wider.after - w0), 'the left pull widens it back').toBeLessThan(1.5)
  expect(Math.abs(floor.after - S_248), 'the pull stops at S-248').toBeLessThan(1.5)
})

// Spec: FR-052, FR-039, IMPS-1245, JDG-133
test('DFC-620: held, the Task Group Panel stops at its floor; the release does not grow the saved width; afterwards three pulls of 40 px right widen it each time and follow the pointer', async () => {
  test.setTimeout(240_000)
  const seen: string[] = []
  for (const ratio of [1, 0.5]) {
    const outcome = await page.evaluate((ratio) => {
      const api = (window as any).grSchedulerAgentApi
      return api.applyCommands({ expectedStamp: api.readStamp(), commands: [{ type: 'editDocumentSettings', set: { displayScaleRatio: ratio, taskGroupPanelWidthPx: 300 } }] })
    }, ratio)
    expect(outcome.isAccepted, `premise: display scale ${ratio}`).toBe(true)
    await settle(page)
    const controlBefore = await taskGroupPanelWidth()
    const control = await dragTaskGroupDivider(40, 8)
    const savedBefore = await savedTaskGroupPanelWidth()
    const toFloor = await dragTaskGroupDivider(-400, 10)
    const floor = toFloor.after
    const savedAtFloor = await savedTaskGroupPanelWidth()
    const awayFromFloor = await dragTaskGroupDivider(-60, 6)
    const savedAway = await savedTaskGroupPanelWidth()
    const pulls: { held: number[]; after: number; before: number; pressedOn: string }[] = []
    for (let i = 0; i < 3; i += 1) {
      const before = await taskGroupPanelWidth()
      pulls.push({ ...(await dragTaskGroupDivider(40, 8)), before })
    }
    seen.push(
      `scale ${ratio}: control pull of 40 px right before the floor ${controlBefore.toFixed(2)} -> ${control.after.toFixed(2)}; saved ${savedBefore}; held to -400 px: last held widths ${toFloor.held.slice(-3).map((w) => w.toFixed(2)).join('/')}, after ${floor.toFixed(2)}, saved ${savedAtFloor}; pulled 60 px left at the floor: after ${awayFromFloor.after.toFixed(2)}, saved ${savedAway}; three 40 px right pulls: ${pulls.map((p) => `${p.before.toFixed(2)}->${p.after.toFixed(2)} (held ${p.held.map((w) => w.toFixed(1)).join(',')}, pressed on ${p.pressedOn})`).join('; ')}`,
    )
    test.info().annotations.push({ type: 'measured', description: seen.join(' || ') })
    expect(control.after - controlBefore, `premise at scale ${ratio}: before the floor a 40 px pull widens the panel`).toBeGreaterThan(38.5)
    expect(Math.abs(toFloor.held[toFloor.held.length - 1]! - toFloor.held[toFloor.held.length - 2]!), `scale ${ratio}: held past the floor, the panel stays at the floor`).toBeLessThan(0.5)
    expect(savedAtFloor, `scale ${ratio}: JDG-133 -- the release at the floor does not grow the saved width`).toBeLessThanOrEqual(savedBefore)
    expect(savedAway, `scale ${ratio}: pulling left at the floor does not grow the saved width`).toBeLessThanOrEqual(savedAtFloor)
    for (const [i, p] of pulls.entries()) {
      expect(p.after - p.before, `scale ${ratio}: pull ${i + 1} widens the panel by the 40 px pulled`).toBeGreaterThan(38.5)
      expect(Math.abs(p.held[p.held.length - 1]! - (p.before + 40)), `scale ${ratio}: pull ${i + 1} is drawn at the pointer while held (FR-052)`).toBeLessThan(1.5)
    }
  }
  test.info().annotations.push({ type: 'measured', description: seen.join(' || ') })
})
