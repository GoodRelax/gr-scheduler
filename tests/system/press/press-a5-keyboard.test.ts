// File: PressA5Keyboard: presses ledger rows waiting for a hand check on the shipped dist/index.html, spec-only
import { expect, test, type Page } from '@playwright/test'
import { VIEWPORT, enableAgentApi, launch, nextPaint, readDocument, settle } from '../../use-case/uc-harness'

const PANEL = '[data-role="Properties Panel"]'
const TREE = '[data-role="Task Group Title Tree"]'
const CONFIRMATION = '[data-role="Confirmation"]'

const isShown = (page: Page, selector: string): Promise<boolean> =>
  page.evaluate((wanted) => {
    const found = document.querySelector(wanted)
    if (found === null) return false
    const r = found.getBoundingClientRect()
    return r.width > 0 && r.height > 0
  }, selector)

const selectionSize = (page: Page): Promise<number> =>
  page.evaluate(() => {
    const read = (window as any).grSchedulerAgentApi.readSelection()
    const items = Array.isArray(read) ? read : (read?.items ?? read?.selection?.items ?? [])
    return Array.isArray(items) ? items.length : -1
  })

// Why: the listener sits on window, after the page's own listeners, so it reads what GRS decided for the key.
const watchKeys = (page: Page): Promise<void> =>
  page.evaluate(() => {
    const w = window as unknown as { __pressKeys?: Array<{ key: string; stopped: boolean }> }
    if (w.__pressKeys !== undefined) return
    w.__pressKeys = []
    window.addEventListener('keydown', (event) => w.__pressKeys!.push({ key: event.key, stopped: event.defaultPrevented }))
  })
const lastKeyStopped = (page: Page): Promise<boolean | null> =>
  page.evaluate(() => (window as unknown as { __pressKeys: Array<{ stopped: boolean }> }).__pressKeys.at(-1)?.stopped ?? null)

const key = async (page: Page, name: string): Promise<void> => {
  await page.keyboard.press(name)
  await nextPaint(page)
  await settle(page)
}

// Why: Esc until nothing is left, so every case starts from no panel, no selection and no question.
const clearAll = async (page: Page): Promise<void> => {
  for (let i = 0; i < 6; i++) {
    await key(page, 'Escape')
    if ((await lastKeyStopped(page)) === false) return
  }
}

const leafTask = (page: Page): Promise<number> =>
  page.evaluate(() => {
    const schedule = (window as any).grSchedulerAgentApi.readDocument().scheduleData
    const leaf = schedule.tasks.find((one: any) => !one.milestone && !schedule.tasks.some((child: any) => child.parentTaskUid === one.uid))
    ;(window as any).grSchedulerAgentApi.focusTask(leaf.uid)
    return leaf.uid as number
  })

const planBox = async (page: Page, uid: number) => (await page.locator(`[data-figure="task-${String(uid)}-plan"]`).boundingBox())!

const taskDates = async (page: Page, uid: number): Promise<string> => {
  return JSON.stringify((await readDocument(page)).scheduleData.tasks.find((one) => one['uid'] === uid))
}

test.describe.configure({ mode: 'serial' })
let page: Page
test.beforeAll(async ({ browser }) => {
  page = await browser.newPage({ viewport: VIEWPORT })
  await launch(page)
  await enableAgentApi(page)
  await watchKeys(page)
})
test.afterAll(async () => {
  await page.close()
})

// Spec: IN-4, IN-1, RG-14
test('DFC-570: with a drag in flight and the properties panel open, the first Esc stops the drag and leaves the panel; the next Esc closes the panel', async () => {
  await clearAll(page)
  const uid = await leafTask(page)
  await settle(page)
  const plan = await planBox(page, uid)
  const at = { x: plan.x + plan.width / 2, y: plan.y + plan.height / 2 }
  await page.mouse.dblclick(at.x, at.y)
  await settle(page)
  const panelOpen = await isShown(page, PANEL)
  const before = await taskDates(page, uid)
  await page.mouse.move(at.x, at.y)
  await page.mouse.down()
  for (let i = 1; i <= 6; i++) await page.mouse.move(at.x + i * 12, at.y)
  await page.keyboard.press('Escape')
  await nextPaint(page)
  const panelAfterFirst = await isShown(page, PANEL)
  await page.mouse.move(at.x + 90, at.y)
  await page.mouse.up()
  await settle(page)
  const after = await taskDates(page, uid)
  const panelAfterRelease = await isShown(page, PANEL)
  await key(page, 'Escape')
  const panelAfterSecond = await isShown(page, PANEL)
  test.info().annotations.push({ type: 'measured', description: `panel open ${panelOpen}; drag 72px then Esc: panel ${panelAfterFirst}; released at +90px: dates changed ${before !== after}, panel ${panelAfterRelease}; second Esc: panel ${panelAfterSecond}` })
  expect(panelOpen).toBe(true)
  expect(panelAfterFirst, 'the first Esc spends the drag rung, not the panel').toBe(true)
  expect(after, 'the stopped drag writes nothing').toBe(before)
  expect(panelAfterRelease).toBe(true)
  expect(panelAfterSecond, 'the next Esc closes the panel').toBe(false)
})

const rowState = (page: Page, id: string): Promise<string | null> =>
  page.evaluate(({ tree, id }) => document.querySelector(`${tree} [data-group-id="${id}"]`)?.getAttribute('data-selected') ?? null, { tree: TREE, id })

// Spec: IN-4, IN-4a, SK-19, RG-6, RG-12, MK-10
test('DFC-695: a chosen row is let go by Esc after the panel (one rung a press) and by Enter; an Esc or Enter with nothing left reaches the browser', async () => {
  await clearAll(page)
  const id = (await page.evaluate((tree) => document.querySelector(`${tree} [data-group-id][data-depth="1"]`)?.getAttribute('data-group-id') ?? null, TREE))!
  const name = page.locator(`${TREE} [data-group-id="${id}"] > span`).first()
  await name.click()
  await settle(page)
  const steps: string[] = []
  const chosen = await rowState(page, id)
  const panel = await isShown(page, PANEL)
  steps.push(`row click: selected ${chosen}, panel ${panel}`)
  await key(page, 'Escape')
  const afterEsc1 = { row: await rowState(page, id), panel: await isShown(page, PANEL), stopped: await lastKeyStopped(page) }
  await key(page, 'Escape')
  const afterEsc2 = { row: await rowState(page, id), panel: await isShown(page, PANEL), stopped: await lastKeyStopped(page) }
  await key(page, 'Escape')
  const afterEsc3 = { stopped: await lastKeyStopped(page) }
  steps.push(`Esc1 ${JSON.stringify(afterEsc1)}; Esc2 ${JSON.stringify(afterEsc2)}; Esc3 ${JSON.stringify(afterEsc3)}`)
  await name.click()
  await settle(page)
  if (await isShown(page, PANEL)) await key(page, 'Escape')
  const beforeEnter = await rowState(page, id)
  await key(page, 'Enter')
  const afterEnter = { row: await rowState(page, id), stopped: await lastKeyStopped(page) }
  await key(page, 'Enter')
  const emptyEnter = { stopped: await lastKeyStopped(page) }
  steps.push(`row chosen again ${beforeEnter}; Enter ${JSON.stringify(afterEnter)}; Enter with nothing ${JSON.stringify(emptyEnter)}`)
  test.info().annotations.push({ type: 'measured', description: steps.join('; ') })
  expect(chosen).toBe('true')
  expect(panel, 'choosing a row shows the properties panel').toBe(true)
  expect(afterEsc1).toEqual({ row: 'true', panel: false, stopped: true })
  expect(afterEsc2).toEqual({ row: 'false', panel: false, stopped: true })
  expect(afterEsc3.stopped, 'IN-4a: nothing left, the Esc reaches the browser').toBe(false)
  expect(beforeEnter).toBe('true')
  expect(afterEnter.row, 'SK-19: Enter lets the row go').toBe('false')
  expect(emptyEnter.stopped, 'MK-10: Enter with nothing chosen is not stopped').toBe(false)
})

// Spec: IN-4, QN-10, HF-10
test('DFC-1651: an Esc that answers the delete-all question closes only the question; the selection goes with a later Esc', async () => {
  await clearAll(page)
  await page.mouse.move(VIEWPORT.width / 2, VIEWPORT.height / 2)
  await key(page, 'Control+a')
  const chosen = await selectionSize(page)
  await page.click('[data-role="Task Group Panel"] [data-icon="IC-106"]')
  await settle(page)
  const asked = await isShown(page, CONFIRMATION)
  await key(page, 'Escape')
  const afterFirst = { asked: await isShown(page, CONFIRMATION), chosen: await selectionSize(page) }
  const doc = (await readDocument(page)).scheduleData.taskGroups.length
  let more = 0
  while ((await selectionSize(page)) > 0 && more < 4) {
    await key(page, 'Escape')
    more++
  }
  const afterMore = await selectionSize(page)
  test.info().annotations.push({ type: 'measured', description: `Ctrl+A chose ${chosen}; IC-106 asked ${asked}; first Esc: question ${afterFirst.asked}, chosen ${afterFirst.chosen}, task groups ${doc}; ${more} more Esc to clear the choice -> ${afterMore}` })
  expect(chosen).toBeGreaterThan(0)
  expect(asked).toBe(true)
  expect(afterFirst).toEqual({ asked: false, chosen })
  expect(doc, 'the question answered no deletes nothing').toBeGreaterThan(0)
  expect(afterMore).toBe(0)
})

// Spec: IN-5a, SK-16, SK-16b
test('DFC-3102: + and _ typed with Shift into an entry go into it and the time axis does not zoom', async () => {
  await clearAll(page)
  const uid = await leafTask(page)
  await settle(page)
  const plan = await planBox(page, uid)
  await page.mouse.dblclick(plan.x + plan.width / 2, plan.y + plan.height / 2)
  await settle(page)
  const seen: Record<string, string> = {}
  const typeInto = async (selector: string, row: string): Promise<void> => {
    const entry = page.locator(selector).first()
    await entry.click()
    await entry.evaluate((element) => {
      const field = element as HTMLInputElement
      field.value = 'A'
      field.dispatchEvent(new Event('input', { bubbles: true }))
      field.setSelectionRange(1, 1)
    })
    const zoom = (await readDocument(page)).documentSettings['dayWidthPx']
    await page.keyboard.press('Shift+Equal')
    await page.keyboard.press('Shift+Minus')
    await nextPaint(page)
    seen[row] = `${await entry.inputValue()} zoom ${String(zoom === (await readDocument(page)).documentSettings['dayWidthPx'])}`
  }
  await typeInto(`${PANEL} textarea[data-field-row="PR-1"]`, 'PR-1')
  await typeInto(`${PANEL} textarea[data-field-row="PR-2"]`, 'PR-2')
  await page.keyboard.press('Escape')
  await clearAll(page)
  await page.mouse.move(VIEWPORT.width / 2, VIEWPORT.height / 2)
  await key(page, 'F2')
  await typeInto('input[data-field-row="U-27"]', 'U-27')
  await page.keyboard.press('Escape')
  test.info().annotations.push({ type: 'measured', description: `US keys Shift+Equal, Shift+Minus after "A": ${JSON.stringify(seen)} (a JIS keyboard is a hand check)` })
  expect(seen).toEqual({ 'PR-1': 'A+_ zoom true', 'PR-2': 'A+_ zoom true', 'U-27': 'A+_ zoom true' })
})
