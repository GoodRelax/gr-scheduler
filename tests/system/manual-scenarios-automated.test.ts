// File: manual-scenarios-automated.test: The @manual scenarios SCN-64..SCN-72 of docs/spec/08-10-test.md section 8.1 pressed on the shipped build (rule 04 section 7.3).

import { expect, test } from '@playwright/test'

import { answerConfirmation, figureBox, press, readDocument, settle, VIEWPORT, waitPastDoubleClick } from '../use-case/uc-harness'
import { taskBodyPoint } from './live-app'
import { BASIC_DESIGN, PANEL, SUZUKI, TREE, applied, documentWithTask, entryWidths, frame, isArmed, markerShapes, newDocument, opened, panelLook, pressAt, pull } from './manual-scenarios-stage'

// Why: T-025 names msedge; scrollbars are drawn so a side scroll bar is measured as a person sees it.
test.use({ viewport: VIEWPORT, locale: 'ja-JP', channel: 'msedge', launchOptions: { ignoreDefaultArgs: ['--hide-scrollbars'] } })
test.describe.configure({ timeout: 180_000 })

test.describe('the scenarios drawn at the checklist screen', () => {
  test.use({ viewport: { width: 1454, height: 709 } })

  // Spec: UC-001, FR-001, FR-103
  test('SCN-64 UC-001 a task pulled at the hour tier from 9:10 to 11:40 is made 9:15 to 11:45, drawn there, either way @UC-001.OK', async ({ page }) => {
    await opened(page)
    await newDocument(page)
    await press(page, 'IC-17')
    await page.click(`${PANEL} input[data-field-row="K-146"]`)
    await settle(page)
    await page.click(`${PANEL} [data-icon="IC-52"]`)
    await settle(page)
    expect((await readDocument(page)).documentSettings['isTimeOfDayVisible'], 'premise: the time of day is shown').toBe(true)
    const fresh = await readDocument(page)
    const place = {
      type: 'fixed',
      leftEdgeDay: String(fresh.scheduleData.project['creationDate']).slice(0, 10),
      leftEdgeDayOffsetPercent: 0,
      topEdgeTaskGroupId: fresh.scheduleData.taskGroups[0]!['id'],
      topEdgeTaskGroupOffsetPercent: 0,
    }
    // Why: SCN-64 asks for the one-hour ticks. IMPS-712 needs 16.88 px an hour at S-8 type (0.62 since CR-909); step 49 held 14, so 51 holds 14 x 1.21 = 16.94.
    await applied(page, [{ type: 'editDocumentSettings', set: { dayWidthPx: 3.75 * 1.1 ** 51, scrollPosition: place } }], 'the ruler is widened')
    const ticks = await page.evaluate(() =>
      [...document.querySelectorAll('[data-figure^="ruler-hour-tick-"]')]
        .map((e) => ({ minute: Number((e.getAttribute('data-figure') ?? '').split('-tick-')[1]), x: e.getBoundingClientRect().x }))
        .sort((a, b) => a.minute - b.minute),
    )
    expect(ticks[1]!.minute - ticks[0]!.minute, 'premise: the ruler shows the one-hour tier').toBe(60)
    const perMinute = (ticks[ticks.length - 1]!.x - ticks[0]!.x) / (ticks[ticks.length - 1]!.minute - ticks[0]!.minute)
    const xOf = (minute: number): number => ticks[0]!.x + (minute - ticks[0]!.minute) * perMinute
    const nine = Math.ceil(ticks[0]!.minute / 1440) * 1440 + 1440 + 9 * 60
    const at = (minute: number): string => new Date(minute * 60000).toISOString().slice(0, 19)
    const make = async (fromMinute: number, toMinute: number, y: number): Promise<{ made: string; drawn: Array<[number, number]> }> => {
      if (!(await isArmed(page, 'IC-23'))) await press(page, 'IC-23')
      await page.mouse.move(xOf(fromMinute), y)
      await page.mouse.down()
      for (let i = 1; i <= 8; i += 1) await page.mouse.move(xOf(fromMinute) + ((xOf(toMinute) - xOf(fromMinute)) * i) / 8, y)
      await frame(page)
      const drawn = await page.evaluate(() =>
        [...document.querySelectorAll('[data-figure$="-plan"]')].map((e): [number, number] => {
          const r = e.getBoundingClientRect()
          return [Math.round(r.x), Math.round(r.right)]
        }),
      )
      await page.mouse.up()
      await settle(page)
      await page.keyboard.press('Enter')
      await page.keyboard.press('Escape')
      await settle(page)
      const tasks = (await readDocument(page)).scheduleData.tasks
      const last = tasks[tasks.length - 1]!
      return { made: `${String(last['start']).slice(0, 19)}..${String(last['finish']).slice(0, 19)}`, drawn }
    }
    const rightward = await make(nine + 10, nine + 160, 200)
    expect(rightward.made, '9:10 to 11:40 makes 9:15 to 11:45').toBe(`${at(nine + 15)}..${at(nine + 165)}`)
    expect(rightward.drawn, 'the picture while pulling stands where the task is made').toEqual([[Math.round(xOf(nine + 15)), Math.round(xOf(nine + 165))]])
    const leftward = await make(nine + 160, nine + 10, 320)
    expect(leftward.made, 'right to left swaps start and end and makes the same task').toBe(`${at(nine + 15)}..${at(nine + 165)}`)
  })

  // Spec: UC-005, FR-043
  test('SCN-71 UC-005 the marker of a not-started task pulled sideways writes the actual to the release, drawn every frame @UC-005.OK', async ({ page }) => {
    await opened(page)
    await newDocument(page)
    await press(page, 'IC-23')
    await pull(page, { x: 655, y: 88 }, { x: 768, y: 88 })
    await page.keyboard.type('Alpha')
    await page.keyboard.press('Enter')
    await settle(page)
    const tasks = (await readDocument(page)).scheduleData.tasks
    expect(tasks, 'premise: one not-started task').toHaveLength(1)
    const uid = tasks[0]!['uid'] as number
    expect(tasks[0]!['actualStart'], 'premise: the task is not started').toBeUndefined()
    const marker = await figureBox(page, `task-${String(uid)}-marker`)
    expect(marker, 'premise: the progress status mark is shown').not.toBeNull()
    const days = await page.evaluate(() =>
      [...document.querySelectorAll('[data-figure*="-tick-"]')]
        .map((e) => ({ day: Number((e.getAttribute('data-figure') ?? '').split('-tick-')[1]), x: e.getBoundingClientRect().x }))
        .filter((one) => Number.isFinite(one.day))
        .sort((a, b) => a.day - b.day),
    )
    const dayOf = (x: number): number => days[0]!.day + ((x - days[0]!.x) * (days[days.length - 1]!.day - days[0]!.day)) / (days[days.length - 1]!.x - days[0]!.x)
    const from = { x: marker!.x + marker!.w * 0.75, y: marker!.y + marker!.h / 2 }
    const travel = 120
    await page.mouse.move(from.x, from.y)
    await page.mouse.down()
    const rights: number[] = []
    for (let step = 1; step <= travel; step += 1) {
      await page.mouse.move(from.x + step, from.y)
      await frame(page)
      if (step <= 6) continue
      const actual = await figureBox(page, `task-${String(uid)}-actual`)
      rights.push(actual === null ? Number.NaN : Math.round(actual.x + actual.w))
    }
    await page.mouse.up()
    await settle(page)
    expect(rights.filter((one) => Number.isNaN(one)).length, 'the pulled actual is drawn in every frame past the drag distance').toBe(0)
    expect(rights.every((one, i) => i === 0 || one >= rights[i - 1]!), 'the drawn actual never steps back while pulled right').toBe(true)
    const task = (await readDocument(page)).scheduleData.tasks.find((one) => one['uid'] === uid)!
    expect(String(task['actualStart']).slice(0, 10), 'GO-9: the actual starts at the plan start').toBe(String(task['start']).slice(0, 10))
    const lastDay = String(task['actualFinish'] ?? task['actualStop'] ?? '')
    expect(lastDay, 'GO-9: the last day of the actual is written').not.toBe('')
    const released = Math.round(Date.parse(lastDay.slice(0, 10) + 'T00:00:00Z') / 86400000)
    expect(Math.abs(released - dayOf(from.x + travel)), 'GO-9: the actual reaches the day released on').toBeLessThanOrEqual(1)
  })
})

// Spec: UC-002, FR-004, FR-005
test('SCN-65 UC-002 a task group five deep carried under another top group asks QN-16, lifts the deepest, and one undo takes both back @UC-002.OK', async ({ page }) => {
  await opened(page)
  await newDocument(page)
  const top = (await readDocument(page)).scheduleData.taskGroups.filter((one) => !one['parentTaskGroupId']).length
  const id = (n: number): string => `5c0e0000-0000-4000-8000-0000000000${String(10 + n)}`
  const upper = id(0)
  const chain = [1, 2, 3, 4, 5].map(id)
  await applied(
    page,
    [
      { type: 'createTaskGroup', id: upper, name: 'Upper', siblingIndex: top, showMode: 'shown' },
      ...chain.map((one, i) => ({ type: 'createTaskGroup', id: one, name: i === 0 ? 'A' : `A${String(i + 1)}`, siblingIndex: i === 0 ? top + 1 : 0, showMode: 'shown', ...(i === 0 ? {} : { parentTaskGroupId: chain[i - 1] }) })),
    ],
    'Upper and A, five deep with A itself',
  )
  const parents = async (): Promise<Record<string, string | null>> =>
    Object.fromEntries((await readDocument(page)).scheduleData.taskGroups.map((one) => [one['id'] as string, (one['parentTaskGroupId'] as string | undefined) ?? null]))
  const order = async (): Promise<Record<string, number>> => Object.fromEntries((await readDocument(page)).scheduleData.taskGroups.map((one) => [one['id'] as string, (one['siblingIndex'] as number) ?? 0]))
  const grab = (await page.locator(`${TREE} [data-group-id="${chain[0]!}"] [data-task-group-grab]`).first().boundingBox())!
  const start = { x: grab.x + grab.width / 2, y: grab.y + grab.height / 2 }
  const look = (): Promise<{ lineX: number | null; dashed: boolean; html: string }> =>
    page.evaluate(() => {
      const line = document.querySelector('[data-role="Drop Line"]')
      if (!line) return { lineX: null, dashed: false, html: '' }
      const parts = [line, ...line.querySelectorAll('*')].filter((one) => !one.closest('[data-drop-ring]'))
      const dashed = parts.some((one) => {
        const style = getComputedStyle(one)
        return (
          [style.borderTopStyle, style.borderBottomStyle, style.outlineStyle].includes('dashed') ||
          (style.strokeDasharray !== '' && style.strokeDasharray !== 'none') ||
          /repeating/.test(style.backgroundImage)
        )
      })
      return { lineX: Math.round(line.getBoundingClientRect().x), dashed, html: line.outerHTML.slice(0, 600) }
    })
  await page.mouse.move(start.x, start.y)
  await page.mouse.down()
  await page.mouse.move(start.x + 2, start.y + 8)
  await page.mouse.move(start.x, start.y + 4)
  await frame(page)
  const level = await look()
  let deeper = level
  for (let dx = 4; dx <= 160 && !deeper.dashed; dx += 4) {
    await page.mouse.move(start.x + dx, start.y + 4)
    await frame(page)
    deeper = await look()
  }
  expect(level.dashed, `premise: at A's own depth the drop line is solid (${level.html})`).toBe(false)
  expect(deeper.dashed, `while the deepest would pass the limit the drop line is dashed (${deeper.html})`).toBe(true)
  expect(deeper.lineX!, 'the dashed line stands one indent deeper').toBeGreaterThan(level.lineX!)
  await page.mouse.up()
  await settle(page)
  const question = page.locator('[data-role="Confirmation Message"]')
  await expect(question, 'QN-16 asks before anything is written').toHaveCount(1)
  expect((await parents())[chain[0]!], 'nothing is written while QN-16 stands').toBeNull()
  await answerConfirmation(page, 'proceed')
  const after = await parents()
  expect([after[chain[0]!], after[chain[1]!], after[chain[2]!], after[chain[3]!]], 'Yes puts A under Upper with its chain').toEqual([upper, chain[0], chain[1], chain[2]])
  expect(after[chain[4]!], 'the deepest is lifted one level, under the ancestor at limit - 1').toBe(chain[2])
  const placed = await order()
  expect(placed[chain[4]!]!, 'the lifted task group follows its old parent').toBeGreaterThan(placed[chain[3]!]!)
  await page.mouse.click(VIEWPORT.width / 2, 14)
  await page.keyboard.press('Control+z')
  await settle(page)
  const undone = await parents()
  expect([undone[chain[0]!], undone[chain[4]!]], 'one undo takes the move and the lift back').toEqual([null, chain[3]])
})

// Spec: UC-002, FR-004
test('SCN-66 UC-002 the top task group carried by its grab shows its copy, no controls, no frame, and lands folded as the last child @UC-002.OK', async ({ page }) => {
  await opened(page)
  const groups = async (): Promise<Array<Record<string, any>>> => (await readDocument(page)).scheduleData.taskGroups
  const all = await groups()
  const rowSelector = (id: string): string => `${TREE} [data-group-id="${id}"]`
  const top = all.find((one) => !one['parentTaskGroupId'] && (one['siblingIndex'] ?? 0) === 0)!
  const folded = all.find((one) => one['name'] === 'Phone Sign In')!
  const row = page.locator(rowSelector(folded['id']))
  await row.locator(':scope > span').first().hover()
  const entry = await row.evaluate((element) => {
    const found = [...element.querySelectorAll('[data-icon="IC-77"]')].find((one) => one.closest('[data-group-id]') === element)!
    const r = found.getBoundingClientRect()
    return { x: r.x + r.width / 2, y: r.y + r.height / 2 }
  })
  await pressAt(page, entry)
  const childModes = async (): Promise<string[]> => (await groups()).filter((one) => one['parentTaskGroupId'] === folded['id']).map((one) => String(one['showMode']))
  expect((await childModes()).every((one) => one === 'hiddenUntilZoomIn'), 'premise: Phone Sign In is folded').toBe(true)
  const look = (): Promise<{ copy: boolean; controls: number; frames: number; ring: number | null; lineX: number | null }> =>
    page.evaluate((tree) => {
      const panel = document.querySelector(tree)!
      const controls = [...panel.querySelectorAll('[data-role="Task Group Buttons"], [data-role="Pin Button"], [data-icon]')].filter(
        (one) => getComputedStyle(one).visibility === 'visible' && one.getBoundingClientRect().width > 0,
      ).length
      const frames = [...panel.querySelectorAll('[data-group-id]')].filter((one) => {
        const style = getComputedStyle(one)
        return style.outlineStyle !== 'none' && parseFloat(style.outlineWidth) > 0
      }).length
      const ring = document.querySelector('[data-drop-ring]')
      const line = document.querySelector('[data-role="Drop Line"]')
      return {
        copy: document.querySelector('[data-role="Drag Copy"]') !== null,
        controls,
        frames,
        ring: ring ? Math.round(ring.getBoundingClientRect().x) : null,
        lineX: line ? Math.round(line.getBoundingClientRect().x) : null,
      }
    }, TREE)
  const target = (await row.boundingBox())!
  const grab = (await page.locator(`${rowSelector(top['id'])} [data-task-group-grab]`).first().boundingBox())!
  const start = { x: grab.x + grab.width / 2, y: grab.y + grab.height / 2 }
  const boundary = target.y + target.height + 1
  await page.mouse.move(start.x, start.y)
  await page.mouse.down()
  const missing = { copy: 0, controls: 0, frames: 0 }
  for (let y = start.y + 3; y <= boundary; y += 6) {
    await page.mouse.move(start.x + 10, y)
    await frame(page)
    const seen = await look()
    if (!seen.copy) missing.copy += 1
    if (seen.controls > 0) missing.controls += 1
    if (seen.frames > 0) missing.frames += 1
  }
  await page.mouse.move(start.x, boundary)
  await frame(page)
  const shallow = await look()
  await page.mouse.move(start.x + 400, boundary)
  await frame(page)
  const deep = await look()
  expect(missing, 'the copy is shown all the way and no row shows its controls or a frame').toEqual({ copy: 0, controls: 0, frames: 0 })
  expect([deep.copy, deep.controls, deep.frames], 'at the drop the copy stays and no control or frame shows').toEqual([true, 0, 0])
  expect(deep.lineX! > shallow.lineX! && deep.ring! > shallow.ring!, 'the ring at the left end of the line moves with the depth').toBe(true)
  await page.mouse.up()
  await settle(page)
  const after = await groups()
  const children = after.filter((one) => one['parentTaskGroupId'] === folded['id']).sort((a, b) => (a['siblingIndex'] ?? 0) - (b['siblingIndex'] ?? 0))
  expect(children[children.length - 1]!['id'], 'the carried task group is the last child of the folded one').toBe(top['id'])
  expect((await childModes()).every((one) => one === 'hiddenUntilZoomIn'), 'the folded task group stays folded').toBe(true)
})

// Spec: UC-003, FR-072
test('SCN-67 UC-003 the document settings panel opens about 360 px wide with no side scroll bar, in Japanese and in English @UC-003.OK', async ({ page }) => {
  await opened(page)
  expect(await page.evaluate(() => document.documentElement.lang), 'premise: the screen is in Japanese').toBe('ja')
  await press(page, 'IC-17')
  const ja = await panelLook(page)
  expect(ja.showing, 'premise: the panel shows the document settings').toBe('documentSettings')
  expect(Math.abs(ja.width - 360), `the panel is about 360 px wide (${String(ja.width)})`).toBeLessThanOrEqual(2)
  expect(ja.sideScrolls, 'Japanese: no side scroll bar').toBe(0)
  await press(page, 'IC-21')
  expect(await page.evaluate(() => document.documentElement.lang), 'premise: the screen is in English').toBe('en')
  if ((await panelLook(page)).showing !== 'documentSettings') await press(page, 'IC-17')
  const en = await panelLook(page)
  expect(en.showing, 'premise: the panel shows the document settings').toBe('documentSettings')
  expect(en.sideScrolls, 'English: no side scroll bar').toBe(0)
})

// Spec: UC-003, FR-008
test('SCN-68 UC-003 an unknown name typed in the assignee filter is added and made primary of a task with two assignees @UC-003.OK', async ({ page }) => {
  await opened(page)
  const uid = await documentWithTask(page, BASIC_DESIGN)
  const people = await applied(page, [{ type: 'createResource', name: 'Analyst A' }, { type: 'createResource', name: 'Writer B' }], 'two people are on the list')
  const [first, second] = people.createdUids!
  await applied(page, [{ type: 'createAssignment', taskUid: uid, resourceUid: first }, { type: 'createAssignment', taskUid: uid, resourceUid: second }], 'both are seated')
  await press(page, 'IC-79')
  const namesOf = async (): Promise<string[]> => {
    const data = (await readDocument(page)).scheduleData
    const named = new Map((data.resources ?? []).map((one) => [one['uid'], one['name']]))
    return (data.assignments ?? []).filter((one) => one['taskUid'] === uid).map((one) => String(named.get(one['resourceUid']) ?? '?'))
  }
  expect(await namesOf(), 'premise: two assignees').toEqual(['Analyst A', 'Writer B'])
  const bodyPoint = (await taskBodyPoint(page))!
  await page.mouse.dblclick(bodyPoint.x, bodyPoint.y)
  await settle(page)
  const field = '[data-assignee-field="PR-16"]'
  const list = '[data-assignee-list="PR-16"]'
  await page.locator(`${field} > button[data-field-kind="choice"]`).click()
  await settle(page)
  await page.click(`${list} input[data-assignee-filter]`)
  const settingsBefore = (await readDocument(page)).documentSettings
  // Why: an IME sends key 229 for each romaji key and then composes; the filter must take the composed word.
  const cdp = await page.context().newCDPSession(page)
  const kana = ['\u3059', '\u3059\u305a', '\u3059\u305a\u304d']
  for (const [i, key] of ['S', 'U', 'Z', 'U', 'K', 'I'].entries()) {
    await cdp.send('Input.dispatchKeyEvent', { type: 'rawKeyDown', key: 'Process', code: `Key${key}`, windowsVirtualKeyCode: 229 })
    const text = kana[Math.min(kana.length - 1, Math.floor(i / 2))]!
    await cdp.send('Input.imeSetComposition', { text, selectionStart: text.length, selectionEnd: text.length })
    await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', key: key.toLowerCase(), code: `Key${key}`, windowsVirtualKeyCode: key.charCodeAt(0) })
  }
  await cdp.send('Input.insertText', { text: SUZUKI })
  await settle(page)
  await expect(page.locator(`${list} input[data-assignee-filter]`), 'the typed word stays in the filter').toHaveValue(SUZUKI)
  expect(await namesOf(), 'typing in the filter changes no assignment').toEqual(['Analyst A', 'Writer B'])
  expect((await readDocument(page)).documentSettings, 'typing in the filter changes no document setting').toEqual(settingsBefore)
  const pressIn = async (selector: string, count: number): Promise<void> => {
    const at = (await page.locator(selector).boundingBox())!
    await pressAt(page, { x: at.x + at.width / 2, y: at.y + at.height / 2 })
    await expect.poll(async () => (await namesOf()).length, { timeout: 10_000 }).toBe(count)
  }
  await pressIn(`${list} [data-assignee-add]`, 3)
  await page.click(`${list} input[data-assignee-filter]`)
  await page.keyboard.press('Control+a')
  await page.keyboard.press('Backspace')
  await settle(page)
  await pressIn(`${list} [data-assignee-person="${String(first)}"]`, 2)
  await pressIn(`${list} [data-assignee-person="${String(second)}"]`, 1)
  await pressIn(`${list} [data-assignee-person="${String(first)}"]`, 2)
  await pressIn(`${list} [data-assignee-person="${String(second)}"]`, 3)
  expect(await namesOf(), `${SUZUKI} is made, seated and first`).toEqual([SUZUKI, 'Analyst A', 'Writer B'])
  await expect(page.locator(`${field} > button[data-field-kind="choice"]`), 'the field shows the primary and the mark').toContainText(`${SUZUKI}, \u2026`)
  await page.keyboard.press('Escape')
  await settle(page)
  await expect(page.locator(`[data-figure="task-${String(uid)}-oc2-label"]`), 'the assignee label shows the primary and the mark').toHaveText(`${SUZUKI}, \u2026`)
})

// Spec: UC-005, FR-043
test('SCN-70 UC-005 the actual length entry is as wide as the date and time entries beside it, and as the date entries with the time hidden @UC-005.OK', async ({ page }) => {
  await opened(page)
  const look = async (isTimeShown: boolean): Promise<Record<string, { width: number; type: string }>> => {
    await press(page, 'IC-17')
    const box = page.locator(`${PANEL} input[type="checkbox"][data-field-row="K-146"]`)
    if ((await box.isChecked()) !== isTimeShown) await box.click()
    await settle(page)
    await page.click(`${PANEL} [data-icon="IC-52"]`)
    await settle(page)
    const at = (await taskBodyPoint(page))!
    await page.mouse.dblclick(at.x, at.y)
    await settle(page)
    const widths = await entryWidths(page)
    await page.keyboard.press('Escape')
    await settle(page)
    return widths
  }
  const shown = await look(true)
  expect([shown['PR-4']?.type, shown['PR-6']?.type], 'premise: with the time shown the dates are date and time entries').toEqual(['datetime-local', 'datetime-local'])
  expect(Math.abs(shown['PR-5']!.width - shown['PR-4']!.width), 'time shown: PR-5 is as wide as PR-4').toBeLessThanOrEqual(1)
  expect(Math.abs(shown['PR-5']!.width - shown['PR-6']!.width), 'time shown: PR-5 is as wide as PR-6').toBeLessThanOrEqual(1)
  const hidden = await look(false)
  expect([hidden['PR-4']?.type, hidden['PR-6']?.type], 'premise: with the time hidden the dates are date entries').toEqual(['date', 'date'])
  expect(Math.abs(hidden['PR-5']!.width - hidden['PR-4']!.width), 'time hidden: PR-5 is as wide as PR-4').toBeLessThanOrEqual(1)
  expect(Math.abs(hidden['PR-5']!.width - hidden['PR-6']!.width), 'time hidden: PR-5 is as wide as PR-6').toBeLessThanOrEqual(1)
})

// Spec: UC-005, FR-013
test('SCN-72 UC-005 the marker of an unfinished task with an actual is an arrow, then a check, then a bar, on the canvas and in the search window @UC-005.OK', async ({ page }) => {
  await opened(page)
  const tasks = (await readDocument(page)).scheduleData.tasks
  const leaves = tasks.filter((one) => one['actualStart'] && !one['actualFinish'] && !one['plannedResume'] && !tasks.some((child) => child['parentTaskUid'] === one['uid']))
  let found: Record<string, any> | null = null
  for (const one of leaves) {
    if ((await markerShapes(page, `[data-figure="task-${String(one['uid'])}-marker"]`)).includes('arrow')) {
      found = one
      break
    }
  }
  expect(found, 'premise: an unfinished task with an actual is drawn').not.toBeNull()
  const uid = found!['uid'] as number
  const name = String(found!['name'])
  const searched = async (): Promise<string[]> => {
    await press(page, 'IC-117')
    const input = page.locator('[data-role="Search Window"] input').first()
    await input.fill(name)
    await settle(page)
    const rows = page.locator('[data-role="Search Window"] tr', { hasText: name })
    await expect(rows.first(), 'premise: the search window lists the task').toBeVisible()
    const shapes = await rows.first().evaluate((row) =>
      [...row.querySelectorAll('svg path, svg polyline, svg line')].map((e) => {
        if (e.tagName === 'line') return e.getAttribute('y1') === e.getAttribute('y2') ? 'bar' : 'stroke'
        if (e.tagName === 'path') return /^M [\d.]+ [\d.]+ H [\d.]+ M .* L .* L /.test(e.getAttribute('d') ?? '') ? 'arrow' : 'path'
        return (e.getAttribute('points') ?? '').trim().split(/\s+/).length === 3 ? 'check' : 'polyline'
      }),
    )
    await page.keyboard.press('Escape')
    await settle(page)
    return shapes
  }
  const pressMarker = async (): Promise<void> => {
    await waitPastDoubleClick(page)
    const marker = (await figureBox(page, `task-${String(uid)}-marker`))!
    await pressAt(page, { x: marker.x + marker.w * 0.8, y: marker.y + marker.h / 2 })
  }
  expect(await searched(), 'in progress: the search status column draws the arrow').toContain('arrow')
  await pressMarker()
  expect(await markerShapes(page, `[data-figure="task-${String(uid)}-marker"]`), 'done is drawn as a check').toContain('check')
  expect(await searched(), 'done: the search status column draws the check').toContain('check')
  await pressMarker()
  const interrupted = await markerShapes(page, `[data-figure="task-${String(uid)}-marker"]`)
  expect([interrupted.includes('bar'), interrupted.includes('arrow')], 'interrupted is a bar with no arrowhead').toEqual([true, false])
  const listed = await searched()
  expect([listed.includes('bar'), listed.includes('arrow')], 'interrupted: the search status column draws the bar with no arrowhead').toEqual([true, false])
})
