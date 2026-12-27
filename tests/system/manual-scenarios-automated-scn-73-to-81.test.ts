// File: manual-scenarios-automated-scn-73-to-81.test: The @manual scenarios SCN-73..SCN-81 of docs/spec/08-10-test.md section 8.1 pressed on the shipped build (rule 04 section 7.3).

import { expect, test } from '@playwright/test'

import { figureBox, press, readDocument, savedFiles, settle, VIEWPORT } from '../use-case/uc-harness'
import { taskBodyPoint } from './live-app'
import { BASIC_DESIGN, PANEL, REPORT, apply, cursorAt, documentWithTask, frame, freeBandPoint, isDiagnosePressed, leaderTipNear, marks, middle, opened, placeCommentBox, pressAt, pull, selectedIds } from './manual-scenarios-stage'

// Why: T-025 names msedge; scrollbars are drawn so a side scroll bar is measured as a person sees it.
test.use({ viewport: VIEWPORT, locale: 'ja-JP', channel: 'msedge', launchOptions: { ignoreDefaultArgs: ['--hide-scrollbars'] } })
test.describe.configure({ timeout: 180_000 })

// Spec: UC-008, FR-019
test('SCN-73 UC-008 a leader tip released near a corner of the task snaps there, follows the task, and one Ctrl+Z takes both back @UC-008.OK', async ({ page }) => {
  await opened(page)
  const uid = await documentWithTask(page, BASIC_DESIGN)
  const plan = (await figureBox(page, `task-${String(uid)}-plan`))!
  const id = await placeCommentBox(page, { x: plan.x - 220, y: plan.y + plan.h / 2 }, 'Note')
  const body = (await figureBox(page, `comment-${id}`))!
  expect(body.x + body.w, 'premise: the body stands left of the task').toBeLessThan(plan.x)
  await pressAt(page, { x: body.x + 5, y: body.y + 5 })
  const handle = (await figureBox(page, `comment-${id}-handle`))!
  await pull(page, middle(handle), { x: plan.x + 4, y: plan.y + 3 })
  const snapped = (await readDocument(page)).scheduleData.commentBoxes!.find((one) => one['id'] === id)!
  expect([snapped['leaderTarget']?.['type'], snapped['leaderTarget']?.['taskUid'], snapped['leaderTarget']?.['snapPoint']], 'the tip snaps to the corner').toEqual(['task', uid, 'topLeftCorner'])
  expect(await leaderTipNear(page, id, { x: plan.x, y: plan.y }), 'the tip is drawn on the corner').toBeLessThanOrEqual(2)
  const bodyBefore = (await figureBox(page, `comment-${id}`))!
  const startBefore = String((await readDocument(page)).scheduleData.tasks.find((one) => one['uid'] === uid)!['start'])
  await page.keyboard.press('Escape')
  await settle(page)
  const grip = (await taskBodyPoint(page))!
  await pull(page, grip, { x: grip.x + 90, y: grip.y })
  const moved = (await figureBox(page, `task-${String(uid)}-plan`))!
  expect(String((await readDocument(page)).scheduleData.tasks.find((one) => one['uid'] === uid)!['start']), 'premise: the task moved').not.toBe(startBefore)
  expect(await leaderTipNear(page, id, { x: moved.x, y: moved.y }), 'the tip follows the corner').toBeLessThanOrEqual(2)
  const bodyMoved = (await figureBox(page, `comment-${id}`))!
  expect(Math.abs(bodyMoved.x - bodyBefore.x - (moved.x - plan.x)), 'the body follows the task').toBeLessThanOrEqual(1.5)
  await page.keyboard.press('Control+z')
  await settle(page)
  const back = (await figureBox(page, `task-${String(uid)}-plan`))!
  expect(String((await readDocument(page)).scheduleData.tasks.find((one) => one['uid'] === uid)!['start']), 'one Ctrl+Z takes the task back').toBe(startBefore)
  expect(Math.abs(back.x - plan.x), 'the task is drawn where it was').toBeLessThanOrEqual(1)
  expect(await leaderTipNear(page, id, { x: back.x, y: back.y }), 'the same Ctrl+Z takes the tip back to the corner').toBeLessThanOrEqual(2)
  expect(Math.abs((await figureBox(page, `comment-${id}`))!.x - bodyBefore.x), 'and the body back').toBeLessThanOrEqual(1.5)
})

// Spec: UC-008, FR-019, FR-097
test('SCN-74 UC-008 a placed comment box stands upper right of its tip, is selected, and takes the typed text; its body and leader show the palm @UC-008.OK', async ({ page }) => {
  await opened(page)
  const at = (await freeBandPoint(page, { x: 600, y: 500 }, { x: 160, y: 10 }))!
  await press(page, 'IC-35')
  await pressAt(page, at)
  await page.keyboard.type('Memo')
  await settle(page)
  const boxes = (await readDocument(page)).scheduleData.commentBoxes ?? []
  expect(boxes, 'premise: one comment box is placed').toHaveLength(1)
  const id = boxes[0]!['id'] as string
  expect(await selectedIds(page), 'the placed box is selected').toEqual([id])
  const body = (await figureBox(page, `comment-${id}`))!
  expect(body.x, 'the body stands right of the tip').toBeGreaterThanOrEqual(at.x - 1)
  expect(body.y + body.h, 'the body stands above the tip').toBeLessThanOrEqual(at.y + 1)
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur())
  await page.keyboard.press('Escape')
  await page.keyboard.press('Escape')
  await settle(page)
  expect((await readDocument(page)).scheduleData.commentBoxes![0]!['text'], 'the typed text is the body text').toBe('Memo')
  expect(await cursorAt(page, middle(body)), 'PK-8 over the body').toBe('grab')
  const leader = (await figureBox(page, `comment-${id}-leader`))!
  expect(await cursorAt(page, middle(leader)), 'PK-8 over the leader').toBe('grab')
})

// Spec: UC-008, FR-019
test('SCN-75 UC-008 the back one of two overlapping comment boxes brought to the front is drawn in front and takes the press @UC-008.OK', async ({ page }) => {
  await opened(page)
  const first = await placeCommentBox(page, { x: 700, y: 600 }, 'AAAAAAAAAA')
  const second = await placeCommentBox(page, { x: 720, y: 606 }, 'BBBBBBBBBB')
  const a = (await figureBox(page, `comment-${first}`))!
  const b = (await figureBox(page, `comment-${second}`))!
  const overlap = { x: (Math.max(a.x, b.x) + Math.min(a.x + a.w, b.x + b.w)) / 2, y: (Math.max(a.y, b.y) + Math.min(a.y + a.h, b.y + b.h)) / 2 }
  const paintOrder = (): Promise<string[]> =>
    page.evaluate(() => [...document.querySelectorAll('[data-figure^="comment-"]')].map((e) => e.getAttribute('data-figure') ?? '').filter((name) => /^comment-[0-9a-f-]+$/.test(name)))
  expect(await paintOrder(), 'premise: the later box is in front').toEqual([`comment-${first}`, `comment-${second}`])
  await page.mouse.dblclick(a.x + 3, a.y + 3)
  await settle(page)
  expect(await selectedIds(page), 'premise: the back box is selected').toEqual([first])
  await page.click(`${PANEL} [data-field-row="PR-48"]`)
  await settle(page)
  expect(await paintOrder(), 'the brought box is drawn in front').toEqual([`comment-${second}`, `comment-${first}`])
  await page.keyboard.press('Escape')
  await page.keyboard.press('Escape')
  await settle(page)
  await pressAt(page, overlap)
  expect(await selectedIds(page), 'a press on the overlap takes the brought box').toEqual([first])
})

// Spec: UC-018, FR-095
test('SCN-77 UC-018 a leader tip pulled and released where it was leaves no unsaved edit, so New asks nothing @UC-018.OK', async ({ page }) => {
  await opened(page)
  const id = await placeCommentBox(page, { x: 700, y: 600 }, 'Note')
  const saved = (await savedFiles(page)).length
  await press(page, 'IC-2')
  await page.click('[data-role="Save As Dialog"] [data-format="IO-2"]')
  await expect.poll(async () => (await savedFiles(page)).length, { message: 'premise: the document is saved' }).toBe(saved + 1)
  await settle(page)
  const body = (await figureBox(page, `comment-${id}`))!
  await pressAt(page, { x: body.x + 5, y: body.y + 5 })
  const tip = middle((await figureBox(page, `comment-${id}-handle`))!)
  await page.mouse.move(tip.x, tip.y)
  await page.mouse.down()
  for (let i = 1; i <= 6; i += 1) await page.mouse.move(tip.x + 10 * i, tip.y + 5 * i)
  await frame(page)
  const carried = middle((await figureBox(page, `comment-${id}-handle`))!)
  expect(Math.hypot(carried.x - tip.x, carried.y - tip.y), 'premise: the tip is carried while held').toBeGreaterThan(30)
  for (let i = 5; i >= 0; i -= 1) await page.mouse.move(tip.x + 10 * i, tip.y + 5 * i)
  await page.mouse.up()
  await settle(page)
  await page.keyboard.press('Escape')
  await settle(page)
  await press(page, 'IC-98')
  await expect(page.locator('[data-role="Confirmation Message"]'), 'no question whether to close the document').toHaveCount(0)
  expect((await readDocument(page)).scheduleData.commentBoxes ?? [], 'the new document is shown').toHaveLength(0)
})

// Spec: UC-012, FR-028, FR-064
test('SCN-78 UC-012 a command batch with a misspelled field is refused malformedRequest and the document is untouched @UC-012.RJ1', async ({ page }) => {
  await opened(page)
  const before = await readDocument(page)
  const uid = before.scheduleData.tasks[0]!['uid'] as number
  const outcome = await apply(page, [
    { type: 'editTask', taskUid: uid, set: { name: 'Renamed' } },
    { type: 'editTask', taskUid: uid, sett: { name: 'Misspelled' } },
  ])
  expect([outcome.isAccepted, outcome.refusal?.reason], 'the batch is refused malformedRequest').toEqual([false, 'malformedRequest'])
  expect(await readDocument(page), 'the document is untouched, the well-formed command included').toEqual(before)
})

// Spec: UC-015, FR-130, FR-134
test('SCN-79 UC-015 IC-107 opens the window and the marks pressed, and a second press closes the window alone, not pressed @UC-015.OK', async ({ page }) => {
  await opened(page)
  const plain = await marks(page)
  await press(page, 'IC-107')
  await expect(page.locator(REPORT), 'the first press opens the window').toHaveCount(1)
  const diagnosed = await marks(page)
  expect(diagnosed, 'the first press puts the marks').not.toBe(plain)
  expect(await isDiagnosePressed(page), 'IC-107 is drawn pressed').toBe(true)
  await press(page, 'IC-107')
  await expect(page.locator(REPORT), 'the second press closes the window').toHaveCount(0)
  expect(await marks(page), 'the marks stay').toBe(diagnosed)
  expect(await isDiagnosePressed(page), 'IC-107 is drawn not pressed').toBe(false)
})

// Spec: UC-015, FR-134
test('SCN-80 UC-015 IC-107 pressed while the window is minimized closes it and the marks stay @UC-015.OK', async ({ page }) => {
  await opened(page)
  await press(page, 'IC-107')
  await expect(page.locator(REPORT), 'premise: the window is shown').toHaveCount(1)
  const diagnosed = await marks(page)
  await press(page, 'IC-129', REPORT)
  await press(page, 'IC-107')
  await expect(page.locator(REPORT), 'the window is closed').toHaveCount(0)
  expect(await marks(page), 'the marks stay').toBe(diagnosed)
})

// Spec: UC-008, FR-019
test('SCN-81 UC-008 a highlight box pulled about 120 px and released moves or tells RS-44, never dropped in silence @UC-008.OK', async ({ page }) => {
  await opened(page)
  const free = (await freeBandPoint(page, { x: 400, y: 300 }, { x: 120, y: 60 }))!
  await press(page, 'IC-36')
  await pull(page, free, { x: free.x + 120, y: free.y + 60 }, 2)
  await page.keyboard.press('Escape')
  await settle(page)
  const box = (await readDocument(page)).scheduleData.highlightBoxes![0]!
  const away = (await freeBandPoint(page, { x: free.x + 200, y: free.y }, { x: 160, y: 10 }))!
  await placeCommentBox(page, away, 'Note')
  expect([(await readDocument(page)).scheduleData.highlightBoxes!.length, (await readDocument(page)).scheduleData.commentBoxes!.length], 'premise: one of each').toEqual([1, 1])
  const frameBox = (await figureBox(page, `box-${box['id'] as string}`))!
  await pull(page, { x: frameBox.x + 1, y: frameBox.y + frameBox.h / 2 }, { x: frameBox.x + 121, y: frameBox.y + frameBox.h / 2 })
  const after = (await readDocument(page)).scheduleData.highlightBoxes![0]!
  const isMoved = after['firstDay'] !== box['firstDay']
  const isTold = (await page.locator('[data-notification-box~="RS-44"]').count()) > 0
  expect(isMoved || isTold, `the release moves the box or tells RS-44 (firstDay ${String(box['firstDay'])} -> ${String(after['firstDay'])})`).toBe(true)
})
