// Use-case test for UC-008 (tell by annotations), table T-334 row VT-1.
import { expect, test, type Page } from '@playwright/test'
import { DROP_STEPS, VIEWPORT, bandAt, dayAxis, dayNumber, drag, enableAgentApi, figureBox, launch, press, pressRowControl, readDocument, settle } from './uc-harness'
import { grabSizesOf } from '../../src/entity/layout-engine/item-hit-area/item-hit-area'
import { bare, specTable } from '../contract/spec-table'

test.use({ viewport: VIEWPORT, locale: 'en-US' })

const ANCHOR_NEAR = { x: 1300, y: 300 }
const RANGE_FROM_NEAR = { x: 1400, y: 500 }
const RANGE_TO = { x: 1600, y: 650 }
const OFFSET = { dx: 60, dy: -40 }

// Why: AR-5 and AR-6 act only where the press hits nothing; on a drawn bar the existing item wins
// (T-023b), so a fixed point breaks whenever the sample moves a bar under it (DFC-2132).
// Trap: a grab area reaches up to 12 px past a bar (S-250 and kin), so the band must also lie under every point that far away (CR-873).
const GRAB_REACH = Math.max(...Object.values(grabSizesOf())) + 1
// Why: SCN-29 drags the body S-600 up-right of the anchor by OFFSET (CM-46); placing it opens an S-604 wide panel, moving the palette left.
const S_600 = Number(/\d+/.exec(bare(specTable('T-217').rows.find((row) => row.id === 'S-600')?.cells[2] ?? ''))?.[0])
const S_604 = Number(/\d+/.exec(bare(specTable('T-206').rows.find((row) => row.id === 'S-604')?.cells[1] ?? ''))?.[0])
const BODY_AT = { dx: S_600 + OFFSET.dx, dy: -S_600 + OFFSET.dy }
if (!Number.isFinite(S_600) || !Number.isFinite(S_604)) throw new Error('table T-217 row S-600 or table T-206 row S-604 holds no number')
const bareSpotNear = (page: Page, near: { x: number; y: number }, landing: { dx: number; dy: number } | null = null): Promise<{ x: number; y: number }> =>
  page.evaluate(({ x, y, reach, landing, shift }) => {
    const isBand = (px: number, py: number): boolean =>
      /^task-group-.*-band$/.test(document.elementFromPoint(px, py)?.getAttribute('data-figure') ?? '')
    const palette = document.querySelector('[data-role="Command Palette"]')?.getBoundingClientRect() ?? null
    const margin = 2 * reach
    const isClearOfPalette = (px: number, py: number): boolean =>
      landing === null || palette === null || palette.width === 0 ||
      px + landing.dx + margin < palette.left - shift || px + landing.dx - margin > palette.right ||
      py + landing.dy + margin < palette.top || py + landing.dy - margin > palette.bottom
    const isBare = (px: number, py: number): boolean =>
      isClearOfPalette(px, py) && [-reach, 0, reach].every((ox) => [-reach, 0, reach].every((oy) => isBand(px + ox, py + oy)))
    // Why: the task group under the point is tried first; a bar can fill a whole task group, so nearby task groups follow.
    for (let row = 0; row < 30; row++) {
      for (const dy of [row * 10, -row * 10]) {
        for (let step = 0; step < 60; step++) {
          for (const dx of [step * 10, -step * 10]) {
            if (isBare(x + dx, y + dy)) return { x: x + dx, y: y + dy }
          }
        }
      }
    }
    throw new Error('no bare spot near ' + x + ',' + y)
  }, { ...near, reach: GRAB_REACH, landing, shift: S_604 })

const clearPointOf = (page: Page, figure: string, body: { x: number; y: number; w: number; h: number }): Promise<{ x: number; y: number }> =>
  page.evaluate(({ figure, body }) => {
    const points: { x: number; y: number }[] = []
    for (let i = 1; i < 8; i++) for (let j = 1; j < 8; j++) points.push({ x: body.x + (body.w * i) / 8, y: body.y + (body.h * j) / 8 })
    points.sort((a, b) => Math.hypot(a.x - body.x - body.w / 2, a.y - body.y - body.h / 2) - Math.hypot(b.x - body.x - body.w / 2, b.y - body.y - body.h / 2))
    const found = points.find((at) => document.elementFromPoint(at.x, at.y)?.getAttribute('data-figure') === figure)
    if (found === undefined) throw new Error(`no point of ${figure} is on top: something covers the whole body`)
    return found
  }, { figure, body })

const cornerRadius = async (page: Page, id: string): Promise<number> => Number(await page.locator('[data-figure="box-' + id + '"]').getAttribute('rx'))

// Spec: IMPS-1025, IMPS-1026
test('SCN-29 SCN-30 SCN-31 SCN-33 UC-008 tell by annotations (FR-019, T-023b AR-5 AR-6, FR-097 PR-21, T-217, FR-016) @UC-008.OK', async ({ page }) => {
  await launch(page)
  await enableAgentApi(page)
  let commentId = ''
  const ANCHOR = await bareSpotNear(page, ANCHOR_NEAR, BODY_AT)
  const RANGE_FROM = await bareSpotNear(page, RANGE_FROM_NEAR)
  let anchorTaskGroup: string | null = null

  await test.step('SCN-29 UC-008.OK: place a comment box and decide what it points at (IC-35, AR-5)', async () => {
    anchorTaskGroup = await bandAt(page, ANCHOR.y)
    expect(anchorTaskGroup).not.toBeNull()
    const axis = await dayAxis(page)
    await press(page, 'IC-35')
    await page.mouse.click(ANCHOR.x, ANCHOR.y)
    await settle(page)
    await page.keyboard.press('Escape')
    await settle(page)
    const boxes = (await readDocument(page)).scheduleData.commentBoxes ?? []
    expect(boxes).toHaveLength(1)
    commentId = boxes[0]!.id
    expect(Math.abs(dayNumber(boxes[0]!.leaderTarget.dateTime) - axis.dayOf(ANCHOR.x))).toBeLessThanOrEqual(1)
  })

  await test.step('SCN-29 UC-008.OK: the anchor is a date and a row id, only the body offset is in screen pixels, and a drag of the body moves the body alone (FR-019, T-023d, JDG-2400)', async () => {
    const before = (await readDocument(page)).scheduleData.commentBoxes?.[0]!
    const body = (await figureBox(page, 'comment-' + commentId))!
    await drag(page, { x: body.x + body.w / 2, y: body.y + body.h / 2 }, { x: body.x + body.w / 2 + OFFSET.dx, y: body.y + body.h / 2 + OFFSET.dy }, [], DROP_STEPS)
    const box = (await readDocument(page)).scheduleData.commentBoxes?.[0]!
    const moved = (await figureBox(page, 'comment-' + commentId))!
    expect(Math.abs(moved.x - body.x - OFFSET.dx)).toBeLessThanOrEqual(1)
    expect(Math.abs(moved.y - body.y - OFFSET.dy)).toBeLessThanOrEqual(1)
    expect(box.leaderTarget.dateTime).toBe(before.leaderTarget.dateTime)
    expect(box.leaderTarget.taskGroupId).toBe(before.leaderTarget.taskGroupId)
    expect(Number.isFinite(box.bodyOffsetPx.dx) && Number.isFinite(box.bodyOffsetPx.dy)).toBe(true)
    await press(page, 'IC-13')
    expect((await readDocument(page)).scheduleData.commentBoxes?.[0]!.bodyOffsetPx).toEqual(box.bodyOffsetPx)
    await press(page, 'IC-12')
    anchorTaskGroup = box.leaderTarget.taskGroupId
  })

  await test.step('SCN-30 UC-008.OK: the body text is typed and drawn inside the box (FR-097, MK-13, PR-21)', async () => {
    const body = (await figureBox(page, 'comment-' + commentId))!
    const press = await clearPointOf(page, 'comment-' + commentId, body)
    await page.mouse.dblclick(press.x, press.y)
    await settle(page)
    await expect(page.locator('[data-role="Properties Panel"] textarea[data-field-row="PR-21"]')).toBeFocused()
    await page.keyboard.type('Check with vendor')
    await page.keyboard.press('Enter')
    await settle(page)
    expect((await readDocument(page)).scheduleData.commentBoxes?.[0]!.text).toBe('Check with vendor')
    await expect(page.locator('[data-figure="comment-' + commentId + '-line-0"]')).toHaveText('Check with vendor')
    const frame = (await figureBox(page, 'comment-' + commentId))!
    const text = (await figureBox(page, 'comment-' + commentId + '-line-0'))!
    expect(text.x).toBeGreaterThanOrEqual(frame.x)
    expect(text.x + text.w).toBeLessThanOrEqual(frame.x + frame.w)
    await page.keyboard.press('Escape')
  })

  let highlightId = ''
  let rows: Array<string | null> = []
  await test.step('SCN-29 UC-008.OK: surround the range to stress with a rounded rectangle (IC-36, AR-6)', async () => {
    rows = [await bandAt(page, RANGE_FROM.y), await bandAt(page, RANGE_TO.y)]
    await press(page, 'IC-36')
    await drag(page, RANGE_FROM, RANGE_TO, [], DROP_STEPS)
    await page.keyboard.press('Escape')
    const boxes = (await readDocument(page)).scheduleData.highlightBoxes ?? []
    expect(boxes).toHaveLength(1)
    highlightId = boxes[0]!.id
  })

  await test.step('SCN-29 UC-008.OK: the range is kept as dates and task groups, and the corner radius does not follow the zoom (FR-019, T-217)', async () => {
    const axis = await dayAxis(page)
    const box = (await readDocument(page)).scheduleData.highlightBoxes?.[0]!
    expect(Math.abs(dayNumber(box.firstDay) - axis.dayOf(RANGE_FROM.x))).toBeLessThanOrEqual(1)
    expect(Math.abs(dayNumber(box.lastDay) - axis.dayOf(RANGE_TO.x))).toBeLessThanOrEqual(1)
    expect([box.firstTaskGroupId, box.lastTaskGroupId]).toEqual(rows)
    expect(await cornerRadius(page, highlightId)).toBe(box.style.cornerRadiusPx ?? 0)
  })

  // Why: measured while the box is drawn; extension 2a later hides the pointed task group, which in the
  // template is an ancestor of the range task groups, so the box is no longer drawn after it (DFC-2132).
  await test.step('SCN-29 UC-008.OK over zoom: the corner radius stays the same when the zoom changes (T-217)', async () => {
    const radius = (await readDocument(page)).scheduleData.highlightBoxes?.[0]!.style.cornerRadiusPx ?? 0
    await press(page, 'IC-13')
    await press(page, 'IC-15')
    await expect(page.locator('[data-figure="box-' + highlightId + '"]')).toHaveCount(1)
    expect(await cornerRadius(page, highlightId)).toBe(radius)
    await press(page, 'IC-14')
    await press(page, 'IC-12')
  })

  await test.step('SCN-33 UC-008.OK: when a task group inside the range is hidden, only the task groups still shown are surrounded (FR-019)', async () => {
    const box = (await readDocument(page)).scheduleData.highlightBoxes?.[0]!
    const before = (await figureBox(page, 'box-' + highlightId))!
    await pressRowControl(page, box.lastTaskGroupId, 'IC-59')
    const after = (await figureBox(page, 'box-' + highlightId))!
    expect.soft(after.h).toBeLessThan(before.h)
  })

  await test.step('SCN-31 UC-008.OK: when the pointed task group is hidden, the comment box is hidden with it (FR-019)', async () => {
    await expect(page.locator('[data-figure="comment-' + commentId + '"]')).toHaveCount(1)
    await pressRowControl(page, anchorTaskGroup!, 'IC-59')
    await expect(page.locator('[data-figure="comment-' + commentId + '"]')).toHaveCount(0)
  })
})
