// File: press-a3-boxes.test: Press (prebeta 2026-12): A3 ledger rows on dragging highlight boxes and comment boxes, pressed on the shipped build. Spec-only.
import { expect, test, type Page } from '@playwright/test'
import { specTable } from '../../contract/spec-table'
import { shownCursorAt } from '../live-app'
import { VIEWPORT, answerConfirmation, enableAgentApi, figureBox, launch, press, readDocument, settle, type Box } from '../../use-case/uc-harness'

test.describe.configure({ mode: 'default' })

type Point = { x: number; y: number }
type Outcome = { isAccepted: boolean; refusal?: { reason: string }; createdUids?: number[] }

// Spec: S-292, S-600
const S_292 = Number(/(\d+)\s*px/.exec(specTable('T-206').rows.find((one) => one.id === 'S-292')?.cells.join(' ') ?? '')?.[1] ?? 'NaN')
const S_600 = Number(/`(\d+)`/.exec(specTable('T-217').rows.find((one) => one.id === 'S-600')?.cells.join(' ') ?? '')?.[1] ?? 'NaN')

const LOWER = 'a3b00000-0000-4000-8000-000000000002'
const BOX = 'a3b00000-0000-4000-8000-0000000000b1'
const NOTE = 'a3b00000-0000-4000-8000-0000000000c1'

let page: Page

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
const boxOf = async (figure: string): Promise<Box> => {
  const box = await figureBox(page, figure)
  expect(box, `premise: ${figure} is drawn`).not.toBeNull()
  return box!
}
const pull = async (from: Point, to: Point, steps = 8): Promise<void> => {
  await page.mouse.move(from.x, from.y)
  await page.mouse.down()
  for (let i = 1; i <= steps; i += 1) await page.mouse.move(from.x + ((to.x - from.x) * i) / steps, from.y + ((to.y - from.y) * i) / steps)
  await frame()
  await page.mouse.up()
  await settle(page)
}
const cursorAt = async (at: Point): Promise<string> => {
  await page.mouse.move(at.x, at.y)
  await frame()
  return shownCursorAt(page, at)
}
const wouldWarn = (): Promise<boolean> =>
  page.evaluate(() => {
    const asking = new Event('beforeunload', { cancelable: true })
    window.dispatchEvent(asking)
    return asking.defaultPrevented
  })
const noteOf = async (): Promise<Record<string, any>> => ((await readDocument(page)).scheduleData.commentBoxes ?? []).find((c) => c['id'] === NOTE) ?? {}
const boxRecord = async (): Promise<Record<string, any>> => ((await readDocument(page)).scheduleData.highlightBoxes ?? []).find((b) => b['id'] === BOX) ?? {}
const taskOf = async (uid: number): Promise<Record<string, any>> => (await readDocument(page)).scheduleData.tasks.find((t) => t['uid'] === uid) ?? {}

// Why: the leader runs from the tip to the body; the tip is the leader end farther from the body.
const tipOf = async (): Promise<Point> => {
  const leader = await boxOf(`comment-${NOTE}-leader`)
  const body = await boxOf(`comment-${NOTE}`)
  const ends = [{ x: leader.x, y: leader.y }, { x: leader.x + leader.w, y: leader.y }, { x: leader.x, y: leader.y + leader.h }, { x: leader.x + leader.w, y: leader.y + leader.h }]
  const centre = { x: body.x + body.w / 2, y: body.y + body.h / 2 }
  return ends.reduce((far, one) => (Math.hypot(one.x - centre.x, one.y - centre.y) > Math.hypot(far.x - centre.x, far.y - centre.y) ? one : far))
}

// Why: a new document, one task Dec 7..18 on the first task group, a second task group, 30 px a day.
const fresh = async (): Promise<{ group: string; uid: number }> => {
  await page.keyboard.press('Escape')
  await press(page, 'IC-98')
  if ((await page.locator('[data-role="Confirmation Message"]').count()) > 0) await answerConfirmation(page, 'proceed')
  let group = String((await readDocument(page)).scheduleData.taskGroups[0]?.['id'] ?? '')
  if (group === '') {
    group = 'a3b00000-0000-4000-8000-000000000001'
    await applied([{ type: 'createTaskGroup', id: group, name: 'Lane', siblingIndex: 0 }], 'a task group')
  }
  await applied([{ type: 'createTaskGroup', id: LOWER, name: 'Lower', siblingIndex: 1 }, { type: 'editDocumentSettings', set: { dayWidthPx: 30, scrollPosition: { type: 'fixed', leftEdgeDay: '2026-11-30', leftEdgeDayOffsetPercent: 0, topEdgeTaskGroupId: group, topEdgeTaskGroupOffsetPercent: 0 } } }], 'a second task group, 30 px a day')
  const uid = (await applied([{ type: 'createTask', taskShape: 'rectangle', start: '2026-12-07T08:00:00', finish: '2026-12-18T17:00:00', taskGroupId: group }], 'a task')).createdUids![0]!
  await applied([{ type: 'editTask', taskUid: uid, set: { name: 'Basic design' } }], 'the task is named')
  await page.evaluate((uid) => (window as any).grSchedulerAgentApi.focusTask(uid), uid)
  await settle(page)
  return { group, uid }
}

const withNote = async (group: string, at = '2026-12-21T12:00:00'): Promise<void> => {
  await applied([{ type: 'createCommentBox', commentBoxId: NOTE, leaderTarget: { type: 'freePoint', dateTime: at, taskGroupId: group, taskGroupTopOffsetPercent: 50 } }], 'a comment box')
  await applied([{ type: 'editCommentBox', commentBoxId: NOTE, set: { bodyOffsetPx: { dx: 40, dy: 40 } } }], 'the body stands off the tip')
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

// Spec: GR-14, HT-1, HB-12, S-293
test('DFC-868: over a task bar the highlight box frame answers on its drawn line, and a press beside the line takes the bar', async () => {
  const { group, uid } = await fresh()
  await applied([{ type: 'createHighlightBox', highlightBoxId: BOX, firstDay: '2026-12-10', lastDay: '2026-12-12', firstTaskGroupId: group, lastTaskGroupId: group }], 'a highlight box across the bar')
  const plan = await boxOf(`task-${uid}-plan`)
  const line = await page.evaluate((id) => {
    const one = document.querySelector(`[data-figure="box-${id}"]`)!
    const r = one.getBoundingClientRect()
    return { x: r.x, y: r.y, w: r.width, h: r.height, stroke: Number((one.getAttribute('stroke-width') ?? getComputedStyle(one).strokeWidth).toString().replace('px', '')) }
  }, BOX)
  // Why: the box of an SVG shape leaves its stroke out, so its left edge is the centre of the drawn line.
  const lineX = line.x
  const y = plan.y + plan.h / 2
  expect(lineX > plan.x + 4 && lineX < plan.x + plan.w - 4, 'premise: the left frame line crosses the bar').toBe(true)
  const startBox = JSON.stringify(await boxRecord())
  const startTask = JSON.stringify(await taskOf(uid))
  await pull({ x: lineX, y }, { x: lineX + 60, y })
  const onLine = { box: JSON.stringify(await boxRecord()) !== startBox, task: JSON.stringify(await taskOf(uid)) !== startTask }
  await page.keyboard.press('Control+z')
  await settle(page)
  const beside = lineX + line.stroke / 2 + 2.5
  await pull({ x: beside, y }, { x: beside + 60, y })
  const besideLine = { box: JSON.stringify(await boxRecord()) !== startBox, task: JSON.stringify(await taskOf(uid)) !== startTask }
  await page.keyboard.press('Control+z')
  await settle(page)
  test.info().annotations.push({ type: 'measured', description: `frame line x ${lineX.toFixed(2)} (stroke ${line.stroke}) over the bar ${plan.x.toFixed(1)}..${(plan.x + plan.w).toFixed(1)}; drag from the line: box moved ${onLine.box}, task moved ${onLine.task}; drag from 2.5 px beside the line: box moved ${besideLine.box}, task moved ${besideLine.task}` })
  expect(onLine, 'on the drawn line the frame answers').toEqual({ box: true, task: false })
  expect(besideLine, 'beside the line, on the bar, the bar answers').toEqual({ box: false, task: true })
})

// Spec: GR-14, S-291, JDG-2400
test('DFC-2910: dragging the body or the leader of a comment box moves only the body; dragging the tip moves only the tip', async () => {
  const { group } = await fresh()
  await withNote(group)
  const start = await noteOf()
  const body = await boxOf(`comment-${NOTE}`)
  await pull({ x: body.x + body.w / 2, y: body.y + body.h / 2 }, { x: body.x + body.w / 2 + 60, y: body.y + body.h / 2 - 30 })
  const afterBody = await noteOf()
  const leader = await boxOf(`comment-${NOTE}-leader`)
  const tip = await tipOf()
  const mid = { x: leader.x + leader.w / 2, y: leader.y + leader.h / 2 }
  const leaderPoint = { x: (mid.x + tip.x) / 2 + (mid.x - tip.x) * 0.2, y: (mid.y + tip.y) / 2 + (mid.y - tip.y) * 0.2 }
  await pull(leaderPoint, { x: leaderPoint.x + 30, y: leaderPoint.y + 20 })
  const afterLeader = await noteOf()
  const bodyBeforeTip = await boxOf(`comment-${NOTE}`)
  const tipNow = await tipOf()
  await pull(tipNow, { x: tipNow.x + 90, y: tipNow.y })
  const afterTip = await noteOf()
  const bodyAfterTip = await boxOf(`comment-${NOTE}`)
  const target = (one: Record<string, any>): string => JSON.stringify(one['leaderTarget'])
  test.info().annotations.push({ type: 'measured', description: `start target ${target(start)} offset ${JSON.stringify(start['bodyOffsetPx'])}; body dragged (+60, -30): target ${target(afterBody) === target(start) ? 'same' : target(afterBody)}, offset ${JSON.stringify(afterBody['bodyOffsetPx'])}; leader dragged (+30, +20): target ${target(afterLeader) === target(start) ? 'same' : target(afterLeader)}, offset ${JSON.stringify(afterLeader['bodyOffsetPx'])}; tip dragged +90: target ${target(afterTip)}, body moved on screen ${(bodyAfterTip.x - bodyBeforeTip.x).toFixed(1)} px` })
  expect(target(afterBody), 'the body drag keeps the tip').toBe(target(start))
  expect(afterBody['bodyOffsetPx'], 'the body drag adds the travel to the offset').toEqual({ dx: start['bodyOffsetPx'].dx + 60, dy: start['bodyOffsetPx'].dy - 30 })
  expect(target(afterLeader), 'the leader drag keeps the tip').toBe(target(start))
  expect(afterLeader['bodyOffsetPx'], 'the leader drag adds the travel to the offset').toEqual({ dx: afterBody['bodyOffsetPx'].dx + 30, dy: afterBody['bodyOffsetPx'].dy + 20 })
  expect(target(afterTip), 'the tip drag moves the tip').not.toBe(target(afterLeader))
  expect(Math.abs(bodyAfterTip.x - bodyBeforeTip.x) + Math.abs(bodyAfterTip.y - bodyBeforeTip.y), 'the tip drag leaves the body where it stands on the screen').toBeLessThan(1)
})

// Spec: FR-019, LF-15, LF-17, S-292, JDG-2401
test('DFC-2911: a tip released within S-292 of a bar corner snaps to it and follows the task; released elsewhere it stands at the released point; with the task gone it stands free', async () => {
  test.setTimeout(120_000)
  const { group, uid } = await fresh()
  await withNote(group)
  const plan = await boxOf(`task-${uid}-plan`)
  const corner = { x: plan.x + plan.w, y: plan.y }
  const tip = await tipOf()
  await pull(tip, { x: corner.x + S_292 / 2, y: corner.y - S_292 / 3 })
  const snapped = await noteOf()
  await applied([{ type: 'editTask', taskUid: uid, set: { finish: '2026-12-22T17:00:00' } }], 'the task gets longer')
  const followedTarget = await noteOf()
  const planAfter = await boxOf(`task-${uid}-plan`)
  const tipAfter = await tipOf()
  await applied([{ type: 'deleteTask', taskUid: uid }], 'the task is deleted')
  const orphaned = await noteOf()
  const freeTip = await tipOf()
  const free = { x: freeTip.x + 75, y: (await boxOf(`task-group-${LOWER}-band`)).y + 10 }
  await pull(freeTip, free)
  const freed = await noteOf()
  const tipFree = await tipOf()
  test.info().annotations.push({ type: 'measured', description: `bar corner (${corner.x.toFixed(1)}, ${corner.y.toFixed(1)}), released ${S_292 / 2} px right and ${(S_292 / 3).toFixed(1)} px up: target ${JSON.stringify(snapped['leaderTarget'])}; task finish moved: target ${JSON.stringify(followedTarget['leaderTarget']) === JSON.stringify(snapped['leaderTarget']) ? 'unwritten' : 'rewritten'}, tip drawn at (${tipAfter.x.toFixed(1)}, ${tipAfter.y.toFixed(1)}) vs new corner (${(planAfter.x + planAfter.w).toFixed(1)}, ${planAfter.y.toFixed(1)}); task deleted: target ${JSON.stringify(orphaned['leaderTarget'])}; released on free ground (${free.x.toFixed(1)}, ${free.y.toFixed(1)}): target ${JSON.stringify(freed['leaderTarget'])}, tip drawn (${tipFree.x.toFixed(1)}, ${tipFree.y.toFixed(1)})` })
  expect(snapped['leaderTarget']?.['type'], 'snapped to the task').toBe('task')
  expect(snapped['leaderTarget']?.['taskUid']).toBe(uid)
  expect(snapped['leaderTarget']?.['snapPoint']).toBe('topRightCorner')
  expect(JSON.stringify(followedTarget['leaderTarget']), 'moving the task writes nothing on the comment box').toBe(JSON.stringify(snapped['leaderTarget']))
  expect(Math.hypot(tipAfter.x - (planAfter.x + planAfter.w), tipAfter.y - planAfter.y), 'the tip follows to the new corner').toBeLessThan(1.5)
  expect(orphaned['leaderTarget']?.['type'], 'with the task gone the tip stands free').toBe('freePoint')
  expect(freed['leaderTarget']?.['type'], 'off any point the tip stands free').toBe('freePoint')
  expect(Math.hypot(tipFree.x - free.x, tipFree.y - free.y), 'at the released point').toBeLessThan(2)
})

// Spec: GR-14, RS-44, FR-100, JDG-2421
test('DFC-2912: a highlight box dragged within its task group by less than half a day, and a comment tip released where it was, change nothing and leave nothing unsaved', async () => {
  const { group } = await fresh()
  await applied([{ type: 'createHighlightBox', highlightBoxId: BOX, firstDay: '2026-12-21', lastDay: '2026-12-23', firstTaskGroupId: LOWER, lastTaskGroupId: LOWER }], 'a highlight box')
  await withNote(group, '2026-12-25T12:00:00')
  await page.keyboard.press('Control+s')
  await expect.poll(() => page.evaluate(() => ((window as any).__grsSaved as unknown[]).length)).toBeGreaterThan(0)
  await settle(page)
  const saved = await wouldWarn()
  const start = JSON.stringify((await readDocument(page)).scheduleData)
  const frameBox = await boxOf(`box-${BOX}`)
  await pull({ x: frameBox.x, y: frameBox.y + frameBox.h / 2 }, { x: frameBox.x + 10, y: frameBox.y + frameBox.h / 2 + Math.min(frameBox.h / 3, 15) })
  const afterBox = JSON.stringify((await readDocument(page)).scheduleData)
  const unsavedAfterBox = await wouldWarn()
  const tip = await tipOf()
  await page.mouse.move(tip.x, tip.y)
  await page.mouse.down()
  for (const dx of [10, 20, 10, 0]) await page.mouse.move(tip.x + dx, tip.y)
  await frame()
  await page.mouse.up()
  await settle(page)
  const afterTip = JSON.stringify((await readDocument(page)).scheduleData)
  const unsavedAfterTip = await wouldWarn()
  const told = await page.evaluate(() => Array.from(document.querySelectorAll('[data-role="Notification Area"]')).map((one) => (one.textContent ?? '').trim()).join(' | '))
  test.info().annotations.push({ type: 'measured', description: `saved: unsaved ${saved}; box frame dragged 10 px right and a little down: scheduleData ${afterBox === start ? 'unchanged' : 'changed'}, unsaved ${unsavedAfterBox}; tip dragged out and back: ${afterTip === start ? 'unchanged' : 'changed'}, unsaved ${unsavedAfterTip}; notifications "${told}"` })
  expect(saved, 'premise: nothing unsaved after saving').toBe(false)
  expect(afterBox, 'the unmoved box writes nothing').toBe(start)
  expect(unsavedAfterBox, 'FR-100: nothing is unsaved').toBe(false)
  expect(afterTip, 'the tip released where it was writes nothing').toBe(start)
  expect(unsavedAfterTip, 'FR-100: nothing is unsaved').toBe(false)
})

// Spec: FR-019, S-600, PR-21, PK-8, PK-11, IMPS-1631, IMPS-1632
test('DFC-2951: a placed comment box stands S-600 off its tip with a leader, is chosen with the focus in PR-21, and shows the palm over the body and move over the tip', async () => {
  const { group } = await fresh()
  const band = await boxOf(`task-group-${LOWER}-band`)
  const at = await page.evaluate((band) => {
    const isBand = (x: number, y: number): boolean => {
      const top = document.elementFromPoint(x, y)
      if (top === null || top.closest('[data-role="Schedule Canvas"]') === null) return false
      const figure = top.closest('[data-figure]')?.getAttribute('data-figure') ?? ''
      return figure === '' || /^task-group-.*-(band|rule)$/.test(figure)
    }
    for (let x = 1100; x > 400; x -= 10) if (isBand(x, band.y + band.h / 2) && isBand(x + 30, band.y + band.h / 2) && isBand(x - 10, band.y + band.h / 2)) return { x, y: band.y + band.h / 2 }
    return null
  }, band)
  expect(at, 'premise: free ground').not.toBeNull()
  const known = new Set(((await readDocument(page)).scheduleData.commentBoxes ?? []).map((c) => c['id']))
  await press(page, 'IC-35')
  await page.mouse.click(at!.x, at!.y)
  await settle(page)
  const focused = await page.evaluate(() => (document.activeElement as HTMLElement | null)?.getAttribute('data-field-row') ?? document.activeElement?.tagName ?? '')
  await page.keyboard.type('Placed')
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur())
  await page.keyboard.press('Escape')
  await settle(page)
  const made = ((await readDocument(page)).scheduleData.commentBoxes ?? []).find((c) => !known.has(c['id']))
  expect(made, 'premise: a comment box is placed').toBeDefined()
  const id = String(made!['id'])
  const leader = await figureBox(page, `comment-${id}-leader`)
  const body = await boxOf(`comment-${id}`)
  const palm = await cursorAt({ x: body.x + body.w / 2, y: body.y + body.h / 2 })
  const tipShape = await cursorAt(at!)
  test.info().annotations.push({ type: 'measured', description: `placed at (${at!.x}, ${at!.y}) in ${group === '' ? '' : 'the second row'}: bodyOffsetPx ${JSON.stringify(made!['bodyOffsetPx'])} (S-600 ${S_600}), leader ${leader === null ? 'none' : `${leader.w.toFixed(1)}x${leader.h.toFixed(1)}`}, focus right after placing ${focused}, text ${JSON.stringify(made!['text'] ?? made!['bodyText'] ?? null)}; cursor over the body ${palm}, over the tip ${tipShape}` })
  expect(made!['bodyOffsetPx'], 'S-600: the body stands S-600 right and up of the tip').toEqual({ dx: S_600, dy: -S_600 })
  expect(leader, 'LF-17: a leader is drawn').not.toBeNull()
  expect(focused, 'PR-21 has the focus at once').toBe('PR-21')
  expect(palm, 'PK-8 over the body').toBe('grab')
  expect(tipShape, 'PK-11 over the tip').toBe('move')
})

// Spec: MK-13, ZO-9, PR-21
test('DFC-3411: a double-click where a comment box body lies over a task name label opens the comment box with the focus in PR-21', async () => {
  const { group, uid } = await fresh()
  const label = await boxOf(`task-${uid}-label`)
  await withNote(group)
  const body0 = await boxOf(`comment-${NOTE}`)
  await pull({ x: body0.x + body0.w / 2, y: body0.y + body0.h / 2 }, { x: label.x + label.w / 2, y: label.y + label.h / 2 }, 10)
  const body = await boxOf(`comment-${NOTE}`)
  const overlap = { x: Math.max(body.x, label.x) + 2, y: Math.max(body.y, label.y) + 2 }
  const isOver = overlap.x < Math.min(body.x + body.w, label.x + label.w) && overlap.y < Math.min(body.y + body.h, label.y + label.h)
  await page.keyboard.press('Escape')
  await settle(page)
  await page.mouse.dblclick(overlap.x, overlap.y)
  await settle(page)
  const focused = await page.evaluate(() => (document.activeElement as HTMLElement | null)?.getAttribute('data-field-row') ?? document.activeElement?.tagName ?? '')
  const showing = await page.evaluate(() => document.querySelector('[data-role="Properties Panel"]')?.getAttribute('data-showing') ?? null)
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur())
  await page.keyboard.press('Escape')
  test.info().annotations.push({ type: 'measured', description: `label ${JSON.stringify(label)}, body moved over it ${JSON.stringify(body)}; double-click at (${overlap.x.toFixed(1)}, ${overlap.y.toFixed(1)}): panel showing ${showing}, focus ${focused}` })
  expect(isOver, 'premise: the body lies over the label').toBe(true)
  expect(focused, 'the comment box answers, PR-21 has the focus').toBe('PR-21')
})
