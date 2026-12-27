// File: press-a3-cursors.test: Press (prebeta 2026-12): A3 ledger rows on the pointer shape and the guide cursors, pressed on the shipped build. Spec-only.
import { expect, test, type Page } from '@playwright/test'
import { specTable } from '../../contract/spec-table'
import { shownCursorAt, watchPointerCapture } from '../live-app'
import { VIEWPORT, answerConfirmation, enableAgentApi, figureBox, launch, press, readDocument, settle, type Box } from '../../use-case/uc-harness'

test.describe.configure({ mode: 'default' })

type Point = { x: number; y: number }
type Outcome = { isAccepted: boolean; refusal?: { reason: string }; createdUids?: number[] }

const LOWER = 'a3c00000-0000-4000-8000-000000000002'
const THIRD = 'a3c00000-0000-4000-8000-000000000003'
const BOX = 'a3c00000-0000-4000-8000-0000000000b1'

// Spec: S-373
const S_373 = Number(/(\d+)\s*px/.exec(specTable('T-206').rows.find((one) => one.id === 'S-373')?.cells.join(' ') ?? '')?.[1] ?? 'NaN')

let page: Page
let first = 0
let second = 0

const apply = (commands: unknown[]): Promise<Outcome> =>
  page.evaluate((commands) => {
    const api = (window as any).grSchedulerAgentApi
    return api.applyCommands({ expectedStamp: api.readStamp(), commands })
  }, commands)

const applied = async (commands: unknown[], what: string): Promise<Outcome> => {
  const outcome = await apply(commands)
  expect(outcome.isAccepted, `premise: ${what} (${JSON.stringify(outcome.refusal ?? null)})`).toBe(true)
  await settle(page)
  return outcome
}

const frame = (): Promise<void> => page.evaluate(() => new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))))

const cursorAt = async (at: Point): Promise<string> => {
  await page.mouse.move(at.x, at.y)
  await frame()
  return shownCursorAt(page, at)
}

const boxOf = async (figure: string): Promise<Box> => {
  const box = await figureBox(page, figure)
  expect(box, `premise: ${figure} is drawn`).not.toBeNull()
  return box!
}

// Why: an earlier case pans the view (DFC-3854); each case that reads the drawn tasks brings them back first.
const refocus = async (): Promise<void> => {
  await page.evaluate((uid) => (window as any).grSchedulerAgentApi.focusTask(uid), first)
  await settle(page)
}
const isArmed = async (id: string): Promise<boolean> => (await page.getAttribute(`[data-icon="${id}"]`, 'data-armed')) === 'true'
const arm = async (id: string): Promise<void> => {
  if (!(await isArmed(id))) await press(page, id)
  expect(await isArmed(id), `premise: ${id} is armed`).toBe(true)
}
const disarm = async (): Promise<void> => {
  await page.mouse.move(VIEWPORT.width / 2, VIEWPORT.height / 2)
  await page.keyboard.press('Escape')
  await settle(page)
}

// Why: a point of the Task Group Lanes where only the band of a task group lies -- no figure, no palette.
const emptyLanePoint = (): Promise<Point> =>
  page.evaluate(() => {
    const isBand = (x: number, y: number): boolean => {
      const top = document.elementFromPoint(x, y)
      if (top === null || top.closest('[data-role="Schedule Canvas"]') === null) return false
      const figure = top.closest('[data-figure]')?.getAttribute('data-figure') ?? ''
      return figure === '' || /^task-group-.*-band$/.test(figure)
    }
    for (let y = 700; y > 150; y -= 15) for (let x = 500; x < 1100; x += 15) if (isBand(x, y) && isBand(x + 8, y + 8) && isBand(x - 8, y - 8)) return { x, y }
    throw new Error('no empty point of the Task Group Lanes')
  })

// Why: a new document with two tasks of one task group joined finish-to-start, and a highlight box in a second task group; 30 px a day.
test.beforeAll(async ({ browser }) => {
  test.setTimeout(180_000)
  page = await browser.newPage({ viewport: VIEWPORT })
  await launch(page)
  await enableAgentApi(page)
  await press(page, 'IC-98')
  if ((await page.locator('[data-role="Confirmation Message"]').count()) > 0) await answerConfirmation(page, 'proceed')
  let group = String((await readDocument(page)).scheduleData.taskGroups[0]?.['id'] ?? '')
  if (group === '') {
    group = 'a3c00000-0000-4000-8000-000000000001'
    await applied([{ type: 'createTaskGroup', id: group, name: 'Lane', siblingIndex: 0 }], 'a task group')
  }
  await applied([{ type: 'createTaskGroup', id: LOWER, name: 'Lower', siblingIndex: 1 }, { type: 'createTaskGroup', id: THIRD, name: 'Third', siblingIndex: 2 }], 'two more task groups')
  await applied([{ type: 'editDocumentSettings', set: { dayWidthPx: 30, scrollPosition: { type: 'fixed', leftEdgeDay: '2026-11-30', leftEdgeDayOffsetPercent: 0, topEdgeTaskGroupId: group, topEdgeTaskGroupOffsetPercent: 0 } } }], 'a day is 30 px wide')
  first = (await applied([{ type: 'createTask', taskShape: 'rectangle', start: '2026-12-07T08:00:00', finish: '2026-12-11T17:00:00', taskGroupId: group }], 'task one')).createdUids![0]!
  second = (await applied([{ type: 'createTask', taskShape: 'rectangle', start: '2026-12-16T08:00:00', finish: '2026-12-22T17:00:00', taskGroupId: LOWER }], 'task two')).createdUids![0]!
  await applied([{ type: 'editTask', taskUid: first, set: { name: 'First' } }, { type: 'editTask', taskUid: second, set: { name: 'Second' } }], 'the tasks are named')
  await applied([{ type: 'createDependency', predecessorUid: first, predecessorSide: 'finish', successorUid: second, successorSide: 'start' }], 'a finish-to-start dependency')
  await applied([{ type: 'createHighlightBox', highlightBoxId: BOX, firstDay: '2026-12-08', lastDay: '2026-12-17', firstTaskGroupId: THIRD, lastTaskGroupId: THIRD }], 'a highlight box')
  await page.evaluate((uid) => (window as any).grSchedulerAgentApi.focusTask(uid), first)
  await settle(page)
})
test.afterAll(async () => {
  await page.close()
})

// Spec: IN-2, AR-2, AR-4
test('DFC-556: with the dependency line armed, an empty point of the Row Area shows the drawing signal, the same shape as with a shape armed', async () => {
  const at = await emptyLanePoint()
  const unarmed = await cursorAt(at)
  await arm('IC-61')
  const dependency = await cursorAt(at)
  await disarm()
  await arm('IC-23')
  const shape = await cursorAt(at)
  await disarm()
  test.info().annotations.push({ type: 'measured', description: `empty lane point (${at.x}, ${at.y}): unarmed ${unarmed}; IC-61 armed ${dependency}; IC-23 armed ${shape}` })
  expect(dependency, 'IN-2: armed, the empty point shows the drawing signal').toBe('crosshair')
  expect(dependency, 'the same shape as with a shape armed').toBe(shape)
})

// Spec: IN-2, PK-16
test('DFC-872: the drawing signal is crosshair, not the copy shape PK-16, for a shape, comment box or highlight box armed', async () => {
  const at = await emptyLanePoint()
  const seen: Record<string, string> = {}
  for (const id of ['IC-23', 'IC-27', 'IC-35', 'IC-36']) {
    await arm(id)
    seen[id] = await cursorAt(at)
    await disarm()
  }
  test.info().annotations.push({ type: 'measured', description: `empty lane point (${at.x}, ${at.y}): ${Object.entries(seen).map(([k, v]) => `${k} ${v}`).join(', ')}` })
  for (const [id, shape] of Object.entries(seen)) expect(shape, `${id} armed`).toBe('crosshair')
})

// Spec: IN-2, AR-4, IMPS-1644
test('DFC-2129: with the dependency line armed, the grab areas of a task show the default arrow and an empty point the drawing signal', async () => {
  const plan = await boxOf(`task-${first}-plan`)
  // Why: the ends are pressed in their outside margins (S-250, S-253), clear of the body.
  const points = { body: { x: plan.x + plan.w / 2, y: plan.y + plan.h / 2 }, end: { x: plan.x + plan.w + 4, y: plan.y + plan.h * 0.25 }, start: { x: plan.x - 4, y: plan.y + plan.h / 2 } }
  const unarmed = { body: await cursorAt(points.body), end: await cursorAt(points.end) }
  await arm('IC-61')
  const armed = { body: await cursorAt(points.body), end: await cursorAt(points.end), start: await cursorAt(points.start), empty: await cursorAt(await emptyLanePoint()) }
  await disarm()
  test.info().annotations.push({ type: 'measured', description: `unarmed: body ${unarmed.body.slice(0, 40)}, end ${unarmed.end.slice(0, 40)}; IC-61 armed: body ${armed.body}, plan end ${armed.end}, plan start ${armed.start}, empty ${armed.empty}` })
  expect(unarmed.end, 'premise: unarmed, the plan end shows its own T-269 shape').not.toBe('default')
  expect(armed.body).toBe('default')
  expect(armed.end).toBe('default')
  expect(armed.start).toBe('default')
  expect(armed.empty).toBe('crosshair')
})

// Spec: IMPS-1628, PK-1, GA-2
test('DFC-652: a held plan end keeps the shape it had at the press while the pointer leaves the grab area', async () => {
  await watchPointerCapture(page)
  const plan = await boxOf(`task-${first}-plan`)
  const end = { x: plan.x + plan.w + 4, y: plan.y + plan.h * 0.25 }
  const atPress = await cursorAt(end)
  await page.mouse.down()
  const seen: string[] = []
  for (const dy of [0, 20, 45, 70]) {
    const at = { x: end.x + 40, y: end.y + dy }
    await page.mouse.move(at.x, at.y)
    await frame()
    seen.push(await shownCursorAt(page, at))
  }
  await page.keyboard.press('Escape')
  await page.mouse.up()
  await settle(page)
  test.info().annotations.push({ type: 'measured', description: `at the press on the plan end: ${atPress.slice(0, 60)}...; while held, moved 40 px right and 0/20/45/70 px down: ${seen.map((one) => (one === atPress ? 'same' : one.slice(0, 40))).join(', ')}` })
  expect(atPress, 'T-269 PK-1: the plan end shows the drawn box arrow image').toMatch(/^url\(/)
  for (const one of seen) expect(one, 'the shape held from the press').toBe(atPress)
})

// Spec: IN-2, IMPS-1270, IMPS-1628
test('DFC-3854: during a Ctrl drag pan the element holding the pointer shows the grabbing hand after the pointer moves', async () => {
  await watchPointerCapture(page)
  const at = await emptyLanePoint()
  await page.mouse.move(at.x, at.y)
  await page.keyboard.down('Control')
  await page.mouse.down()
  const seen: string[] = []
  for (let step = 1; step <= 3; step += 1) {
    const now = { x: at.x - step * 30, y: at.y - step * 10 }
    await page.mouse.move(now.x, now.y)
    await frame()
    seen.push(await shownCursorAt(page, now))
  }
  const holder = await page.evaluate(() => {
    const held = (window as unknown as { grsPointerCaptureHolder?: Element | null }).grsPointerCaptureHolder ?? null
    return held === null ? null : held.tagName
  })
  await page.mouse.up()
  await page.keyboard.up('Control')
  await settle(page)
  test.info().annotations.push({ type: 'measured', description: `Ctrl press at (${at.x}, ${at.y}), capture holder ${holder}; shape after 3 moves: ${seen.join(', ')}` })
  expect(holder, 'the press holds the pointer capture').not.toBeNull()
  for (const one of seen) expect(one).toBe('grabbing')
})

// Spec: IMPS-1637, HB-8, HB-9, HB-10, HB-11, HB-12, PK-11, PK-12, PK-13, PK-14, PK-15
test('DFC-866: the highlight box frame, sides and corners show move, ew/ns-resize and nwse/nesw-resize', async () => {
  await refocus()
  const box = await boxOf(`box-${BOX}`)
  await page.mouse.click(box.x, box.y + box.h / 2)
  await settle(page)
  const frameShape = await cursorAt({ x: box.x + box.w * 0.3, y: box.y })
  const shapes = {
    topLeft: await cursorAt({ x: box.x, y: box.y }),
    bottomRight: await cursorAt({ x: box.x + box.w, y: box.y + box.h }),
    topRight: await cursorAt({ x: box.x + box.w, y: box.y }),
    bottomLeft: await cursorAt({ x: box.x, y: box.y + box.h }),
    left: await cursorAt({ x: box.x, y: box.y + box.h / 2 }),
    right: await cursorAt({ x: box.x + box.w, y: box.y + box.h / 2 }),
    top: await cursorAt({ x: box.x + box.w / 2, y: box.y }),
    bottom: await cursorAt({ x: box.x + box.w / 2, y: box.y + box.h }),
  }
  const squares = await page.evaluate((id) => [...document.querySelectorAll(`[data-figure^="box-${id}-grab"]`)].length, BOX)
  await page.keyboard.press('Escape')
  await settle(page)
  test.info().annotations.push({ type: 'measured', description: `box ${box.w.toFixed(0)}x${box.h.toFixed(0)} with ${squares} grab points: frame ${frameShape}; ${Object.entries(shapes).map(([k, v]) => `${k} ${v}`).join(', ')}` })
  expect(frameShape, 'HB-12: PK-11').toBe('move')
  expect(shapes.topLeft, 'HB-8: PK-14').toBe('nwse-resize')
  expect(shapes.bottomRight, 'HB-8: PK-14').toBe('nwse-resize')
  expect(shapes.topRight, 'HB-9: PK-15').toBe('nesw-resize')
  expect(shapes.bottomLeft, 'HB-9: PK-15').toBe('nesw-resize')
  // Why: HB-10 / HB-11 keep a middle point only on a side at least S-373 long; the box is checked on the sides it draws.
  if (box.h >= S_373) {
    expect(shapes.left, 'HB-10: PK-12').toBe('ew-resize')
    expect(shapes.right, 'HB-10: PK-12').toBe('ew-resize')
  }
  if (box.w >= S_373) {
    expect(shapes.top, 'HB-11: PK-13').toBe('ns-resize')
    expect(shapes.bottom, 'HB-11: PK-13').toBe('ns-resize')
  }
})

// Why: the drawn line is the last of the figures of that name (a white halo is drawn under it); its points attribute is
// mapped onto its screen box, and each segment is walked in 1 px steps.
const linePointsOf = (figure: string): Promise<{ points: Point[]; width: number } | null> =>
  page.evaluate((figure) => {
    const all = [...document.querySelectorAll(`[data-figure="${figure}"]`)].filter((one) => one.hasAttribute('points') && (one.getAttribute('stroke') ?? '').toLowerCase() !== '#ffffff')
    const line = all[all.length - 1]
    if (line === undefined) return null
    const raw = (line.getAttribute('points') ?? '').trim().split(/[\s,]+/).map(Number)
    const local: { x: number; y: number }[] = []
    for (let i = 0; i + 1 < raw.length; i += 2) local.push({ x: raw[i]!, y: raw[i + 1]! })
    if (local.length < 2) return null
    const r = line.getBoundingClientRect()
    const minX = Math.min(...local.map((p) => p.x))
    const maxX = Math.max(...local.map((p) => p.x))
    const minY = Math.min(...local.map((p) => p.y))
    const maxY = Math.max(...local.map((p) => p.y))
    const sx = maxX > minX ? r.width / (maxX - minX) : 1
    const sy = maxY > minY ? r.height / (maxY - minY) : sx
    const screen = local.map((p) => ({ x: r.x + (p.x - minX) * sx, y: r.y + (p.y - minY) * sy }))
    const points: { x: number; y: number }[] = []
    for (let i = 0; i + 1 < screen.length; i += 1) {
      const a = screen[i]!
      const b = screen[i + 1]!
      const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y)))
      for (let k = 0; k <= n; k += 1) points.push({ x: a.x + ((b.x - a.x) * k) / n, y: a.y + ((b.y - a.y) * k) / n })
    }
    return { points, width: Number(line.getAttribute('stroke-width') ?? '1') * sx }
  }, figure)

const decodedCursorSvg = (cursor: string): string => {
  const found = /url\("?data:image\/svg\+xml(;[^,]*)?,([^")]*)"?\)/.exec(cursor)
  if (found === null) return ''
  const body = found[2] ?? ''
  return (found[1] ?? '').includes('base64') ? Buffer.from(body, 'base64').toString('utf8') : decodeURIComponent(body)
}

// Spec: PK-4, IMPS-1629
test('DFC-1875: the line arrow over a dependency line has an arrowhead a quarter of the side wide (6 on a 24 grid)', async () => {
  await refocus()
  const line = await linePointsOf(`dep-${first}-${second}`)
  // Why: the middle of the longest horizontal run of the line, clear of both ends' grab margins.
  const runs: Point[][] = []
  for (const p of line?.points ?? []) {
    const last = runs[runs.length - 1]
    if (last !== undefined && Math.abs(last[0]!.y - p.y) < 0.5) last.push(p)
    else runs.push([p])
  }
  const longest = runs.reduce<Point[]>((best, one) => (one.length > best.length ? one : best), [])
  const on = longest.length < 10 ? null : longest[Math.floor(longest.length / 2)]!
  const drawn = await page.evaluate((figure) => [...document.querySelectorAll(`[data-figure="${figure}"]`)].map((one) => one.outerHTML.slice(0, 160)).join(' | '), `dep-${first}-${second}`)
  expect(on, `premise: the dependency line has a straight run (${JSON.stringify(line?.points.slice(0, 3))}; drawn: ${drawn})`).not.toBeNull()
  const cursor = await cursorAt(on!)
  const svg = decodedCursorSvg(cursor)
  const viewBox = (/viewBox=["']([^"']*)["']/.exec(svg)?.[1] ?? '').split(/[\s,]+/).map(Number)
  const side = viewBox[3] ?? NaN
  const paths = [...svg.matchAll(/\sd=["']([^"']*)["']/g)].map((one) => one[1] ?? '')
  // Why: the arrow points along x, so the arrowhead's width across the shaft is the y extent of the outline's points;
  // the outline is walked command by command (M, L take x y; H takes x; V takes y; all absolute here).
  const heads = paths.map((d) => {
    const ys: number[] = []
    let y = 0
    for (const [, command, args] of d.matchAll(/([MLHVZ])([^MLHVZ]*)/gi)) {
      const values = [...(args ?? '').matchAll(/-?[\d.]+/g)].map((one) => Number(one[0]))
      if (command === 'M' || command === 'L') for (let i = 1; i < values.length; i += 2) ys.push((y = values[i]!))
      else if (command === 'V') for (const v of values) ys.push((y = v))
      else if (command === 'H') ys.push(y)
    }
    return { d, width: ys.length === 0 ? NaN : Math.max(...ys) - Math.min(...ys) }
  })
  test.info().annotations.push({ type: 'measured', description: `cursor over dep-${first}-${second} at (${on!.x.toFixed(1)}, ${on!.y.toFixed(1)}): cursor ${cursor.slice(0, 60)}; viewBox ${viewBox.join(' ')}; paths ${heads.map((h) => `"${h.d}" y-extent ${h.width}`).join('; ')}` })
  expect(svg, 'premise: the line arrow is an image the app draws').not.toBe('')
  const head = heads.find((h) => /z/i.test(h.d) && h.width > 0)
  expect(head, 'premise: the line arrow has a closed arrowhead').toBeDefined()
  expect((head!.width / side) * 24, 'PK-4: the arrowhead is 6 wide on a 24 grid').toBeCloseTo(6, 1)
})

// Spec: GA-19, GA-2, S-253, S-285, TY-2
test('DFC-3483: just right of a plan end, near the bar bottom where the line leaves, the plan end answers; the line itself still answers on its drawn line', async () => {
  await refocus()
  test.setTimeout(120_000)
  const plan = await boxOf(`task-${first}-plan`)
  const endRef = { x: plan.x + plan.w + 4, y: plan.y + plan.h * 0.2 }
  const endShape = await cursorAt(endRef)
  const line = await linePointsOf(`dep-${first}-${second}`)
  expect(line, 'premise: the dependency line is drawn').not.toBeNull()
  const distance = (p: Point): number => Math.min(...line!.points.map((q) => Math.hypot(q.x - p.x, q.y - p.y)))
  // Why: a point of the outside grab margin (S-253) of the plan end, in the lower half, at least 2 px off the drawn line.
  let probe: Point | null = null
  for (let dy = plan.h / 2 - 1; dy > 1 && probe === null; dy -= 1) {
    for (let dx = 2; dx <= 10 && probe === null; dx += 1) {
      const p = { x: plan.x + plan.w + dx, y: plan.y + plan.h / 2 + dy }
      if (distance(p) > line!.width / 2 + 2 && distance(p) < line!.width / 2 + 2 + 4) probe = p
    }
  }
  expect(probe, 'premise: a point of the end margin lies within S-285 of the line but off its drawn line').not.toBeNull()
  const marginShape = await cursorAt(probe!)
  const onLine = line!.points.find((p) => p.x > plan.x + plan.w + 15 && Math.abs(p.y - line!.points[0]!.y) < 0.5) ?? line!.points[Math.floor(line!.points.length / 2)]!
  const lineShape = await cursorAt(onLine)
  const before = String((await readDocument(page)).scheduleData.tasks.find((t) => t['uid'] === first)?.['finish'])
  await page.mouse.move(probe!.x, probe!.y)
  await page.mouse.down()
  for (let i = 1; i <= 8; i += 1) await page.mouse.move(probe!.x + (60 * i) / 8, probe!.y)
  await page.mouse.up()
  await settle(page)
  const after = String((await readDocument(page)).scheduleData.tasks.find((t) => t['uid'] === first)?.['finish'])
  await page.keyboard.press('Control+z')
  await settle(page)
  test.info().annotations.push({ type: 'measured', description: `plan end shape ${endShape.slice(0, 50)}; margin point (${probe!.x.toFixed(1)}, ${probe!.y.toFixed(1)}) ${distance(probe!).toFixed(2)} px from the line centre: ${marginShape === endShape ? 'same as the plan end' : marginShape.slice(0, 50)}; on the line: ${lineShape === endShape ? 'same as the plan end' : lineShape.slice(0, 50)}; drag from the margin point 60 px right: finish ${before} -> ${after}` })
  expect(marginShape, 'the plan end answers in its margin off the drawn line').toBe(endShape)
  expect(lineShape, 'the line answers on its drawn line').not.toBe(endShape)
  expect(after, 'the drag moved the plan finish').not.toBe(before)
})

const guideDrawn = (): Promise<number> => page.evaluate(() => document.querySelectorAll('[data-figure^="guide-cursor-"]').length)
const tipLines = (): Promise<string[]> =>
  page.evaluate(() =>
    [...document.querySelectorAll('div')]
      .filter((one) => one.children.length === 0 && /\d{4}\/\d{2}\/\d{2}|^\S+: /.test(one.textContent ?? '') && one.getBoundingClientRect().width > 0)
      .map((one) => one.textContent ?? ''),
  )

// Why: the Row Area ends where the vertical and horizontal Scrollbars start.
const rowAreaEdges = (): Promise<{ right: number; bottom: number; midX: number; midY: number }> =>
  page.evaluate(() => {
    const bars = [...document.querySelectorAll('[data-role="Scrollbars"]')].map((one) => one.getBoundingClientRect()).filter((r) => r.width > 0 && r.height > 0)
    const vertical = bars.filter((r) => r.height > r.width).sort((a, b) => b.height - a.height)[0]
    const horizontal = bars.filter((r) => r.width > r.height).sort((a, b) => b.width - a.width)[0]
    if (vertical === undefined || horizontal === undefined) throw new Error('no Scrollbars')
    return { right: vertical.left, bottom: horizontal.top, midX: (horizontal.left + horizontal.right) / 2, midY: (vertical.top + vertical.bottom) / 2 }
  })

// Spec: CU-2, DC-3, T-064
test('DFC-1053: at the right and bottom edges of the Row Area, the guide cursor is drawn exactly where the dual cursor readout is given', async () => {
  test.setTimeout(180_000)
  const edges = await rowAreaEdges()
  const points: Point[] = []
  for (let x = edges.right - 30; x <= edges.right + 3; x += 0.5) points.push({ x, y: edges.midY })
  for (let y = edges.bottom - 30; y <= edges.bottom + 3; y += 0.5) points.push({ x: edges.midX, y })
  const sweep = async (read: () => Promise<boolean>): Promise<boolean[]> => {
    const out: boolean[] = []
    for (const p of points) {
      await page.mouse.move(p.x, p.y)
      await frame()
      await frame()
      out.push(await read())
    }
    return out
  }
  await press(page, 'IC-47')
  const guide = await sweep(async () => (await guideDrawn()) > 0)
  await page.mouse.move(VIEWPORT.width / 2, 14)
  await press(page, 'IC-47')
  await press(page, 'IC-45')
  const lane = await emptyLanePoint()
  await page.mouse.move(lane.x, lane.y)
  await page.mouse.down()
  await page.mouse.up()
  await settle(page)
  const readout = await sweep(async () => (await tipLines()).some((one) => /^\S+: /.test(one)))
  await page.keyboard.press('Escape')
  await disarm()
  const dualLeft = await page.evaluate(() => document.querySelectorAll('[data-figure^="dual-cursor-"]').length)
  if (dualLeft > 0) await press(page, 'IC-45')
  const differ = points.filter((_, i) => guide[i] !== readout[i]).map((p) => `(${p.x}, ${p.y})`)
  const lastTrue = (flags: boolean[], from: number, to: number): string => {
    let found = 'none'
    for (let i = from; i < to; i += 1) if (flags[i]) found = String(i < 67 ? points[i]!.x : points[i]!.y)
    return found
  }
  test.info().annotations.push({ type: 'measured', description: `Scrollbars start at x ${edges.right}, y ${edges.bottom}; guide drawn up to x ${lastTrue(guide, 0, 67)} / y ${lastTrue(guide, 67, points.length)}; readout up to x ${lastTrue(readout, 0, 67)} / y ${lastTrue(readout, 67, points.length)}; points that differ: ${differ.join(' ') || 'none'}` })
  expect(guide[0], 'premise: the guide is drawn inside').toBe(true)
  expect(readout[0], 'premise: the readout is given inside').toBe(true)
  expect(differ).toEqual([])
})

// Spec: CU-3, IN-7
test('DFC-1360: the guide cursor, crosshair and single vertical, shows a yyyy/mm/dd (weekday) label to the lower right of the pointer', async () => {
  const seen: string[] = []
  for (const id of ['IC-47', 'IC-48']) {
    await press(page, id)
    const at = await emptyLanePoint()
    await page.mouse.move(at.x, at.y)
    await settle(page)
    const label = await page.evaluate(() => {
      const one = [...document.querySelectorAll('div')].find((e) => e.children.length === 0 && /^\d{4}\/\d{2}\/\d{2} \(.+\)$/.test((e.textContent ?? '').trim()) && e.getBoundingClientRect().width > 0)
      if (one === undefined) return null
      const r = one.getBoundingClientRect()
      return { text: (one.textContent ?? '').trim(), left: r.left, top: r.top }
    })
    seen.push(`${id} at (${at.x}, ${at.y}): ${label === null ? 'no label' : `"${label.text}" left ${label.left.toFixed(1)} top ${label.top.toFixed(1)}`}`)
    expect(label, `${id}: the date label is shown`).not.toBeNull()
    expect(label!.left, `${id}: the label is right of the pointer`).toBeGreaterThanOrEqual(at.x)
    expect(label!.top, `${id}: the label is below the pointer`).toBeGreaterThanOrEqual(at.y)
    await page.mouse.move(VIEWPORT.width / 2, 14)
    await press(page, id)
  }
  test.info().annotations.push({ type: 'measured', description: seen.join('; ') })
})
