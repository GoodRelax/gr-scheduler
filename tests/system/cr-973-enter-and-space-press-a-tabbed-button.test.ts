// File: cr-973-enter-and-space-press-a-tabbed-button.test: CR-973: Enter and Space press the button the Tab key moved the focus to, once, and leave every other Enter and Space as they were (IMPS-2370, IMPS-2371, IMPS-2372, IMPS-2373, IMPS-2374, SK-19).

import { expect, test, type Page } from '@playwright/test'

import { icon, launch, openByDrop, openThroughIc1, press, settle } from '../use-case/uc-harness'
import { scenarioDocument } from '../use-case/uc-scenario-document'
import { taskGroupsDocument } from './w3-t1-stage'

const OPEN_AS = '[data-role="Open As Dialog"]'
const SAVE_AS = '[data-role="Save As Dialog"]'
const HELP = '[data-role="Help Window"]'
const PANEL = '[data-role="Properties Panel"]'
const NOTICE = '[data-role="Notification Area"] button'
const CONFIRMATION = '[data-role="Confirmation Message"]'
const PALETTE = '[data-role="Command Palette"]'
const DATE_GRID_LINES = 'IC-42'
const TAB_LIMIT = 250

const isFocused = (page: Page, selector: string): Promise<boolean> =>
  page.evaluate((one) => document.activeElement !== null && document.activeElement === document.querySelector(one), selector)

const tabTo = async (page: Page, selector: string): Promise<void> => {
  for (let at = 0; at < TAB_LIMIT; at++) {
    await page.keyboard.press('Tab')
    if (await isFocused(page, selector)) return
  }
  throw new Error(`Tab never reached ${selector}`)
}
const isPressed = (page: Page, id: string): Promise<string | null> => page.locator(icon(id, PALETTE)).getAttribute('data-pressed')
const start = async (page: Page): Promise<void> => {
  await launch(page)
  await openByDrop(page, 'plan.json', taskGroupsDocument({ rows: 3, title: 'Plan' }))
}

// Spec: SCN-730, IMPS-2370
for (const key of ['Enter', 'Space'] as const) {
  test.describe(`Scenario: SCN-730 ${key} presses the button the Tab key moved the focus to`, () => {
    test('a Command Palette button turns the date grid lines over, and the button keeps the focus for the next press', async ({ page }) => {
      await start(page)
      const before = await isPressed(page, DATE_GRID_LINES)
      await tabTo(page, icon(DATE_GRID_LINES, PALETTE))
      await page.keyboard.press(key)
      await settle(page)
      expect(await isPressed(page, DATE_GRID_LINES)).not.toBe(before)
      expect(await isFocused(page, icon(DATE_GRID_LINES, PALETTE)), 'IMPS-2374').toBe(true)
      await page.keyboard.press(key)
      await settle(page)
      expect(await isPressed(page, DATE_GRID_LINES)).toBe(before)
    })

    test('the Open As Dialog replaces the document, and the Save As Dialog and the Help Window close', async ({ page }) => {
      await start(page)
      await openThroughIc1(page, 'other.json', taskGroupsDocument({ rows: 1, title: 'Other' }), null)
      await tabTo(page, icon('IC-71', OPEN_AS))
      await page.keyboard.press(key)
      await settle(page)
      await expect(page.locator(OPEN_AS)).toHaveCount(0)
      await expect(page.locator('[data-role="Project Title"]')).toContainText('Other')
      for (const [entry, surface] of [['IC-2', SAVE_AS], ['IC-22', HELP]] as const) {
        await press(page, entry)
        await tabTo(page, icon('IC-52', surface))
        await page.keyboard.press(key)
        await settle(page)
        await expect(page.locator(surface)).toHaveCount(0)
      }
    })

    test('No answers the Confirmation Message', async ({ page }) => {
      await start(page)
      await press(page, 'IC-93')
      await page.keyboard.press('Enter')
      await press(page, 'IC-98')
      await expect(page.locator(CONFIRMATION)).toHaveCount(1)
      await tabTo(page, `${CONFIRMATION} [data-confirmation-answer="cancel"]`)
      await page.keyboard.press(key)
      await settle(page)
      await expect(page.locator(CONFIRMATION)).toHaveCount(0)
      await expect(page.locator('[data-role="Project Title"]')).toContainText('Plan')
    })
  })
}

// Spec: SCN-730, IMPS-2370, IF-9
test('Scenario: SCN-730 the first Enter after Tab leaves a text field for a button presses the button', async ({ page }) => {
  await startPlan(page)
  await openTaskPanel(page)
  await page.evaluate(() => {
    document.addEventListener('click', (event) => document.body.setAttribute('data-clicked', String((event.target as Element).tagName)), true)
  })
  await page.locator(`${PANEL} textarea:visible, ${PANEL} input[type="text"]:visible`).last().focus()
  await settle(page)
  for (let at = 0; at < TAB_LIMIT && !(await focusedIcon(page)).startsWith('BUTTON'); at++) await page.keyboard.press('Tab')
  await page.keyboard.press('Enter')
  await settle(page)
  await expect(page.locator('body')).toHaveAttribute('data-clicked', 'BUTTON')
  await expect(page.locator(PANEL)).toBeVisible()
})

// Spec: SCN-731, IMPS-2370, SK-19
test('Scenario: SCN-731 after a mouse press, Space presses no button and Enter closes the Properties Panel as before', async ({ page }) => {
  await start(page)
  await tabTo(page, icon(DATE_GRID_LINES, PALETTE))
  await press(page, 'IC-17')
  await expect(page.locator(PANEL)).toBeVisible()
  await press(page, DATE_GRID_LINES, PALETTE)
  const before = await isPressed(page, DATE_GRID_LINES)
  await page.locator(icon(DATE_GRID_LINES, PALETTE)).focus()
  await page.keyboard.press('Space')
  await settle(page)
  expect(await isPressed(page, DATE_GRID_LINES)).toBe(before)
  await expect(page.locator(PANEL)).toBeVisible()
  await page.keyboard.press('Enter')
  await settle(page)
  await expect(page.locator(PANEL)).toBeHidden()
  expect(await isPressed(page, DATE_GRID_LINES)).toBe(before)
})

// Spec: SCN-731, IMPS-2370, SK-19
// Why: a press on the assignee list never reaches the input source's own pointerdown and leaves the focus where Tab put it.
for (const key of ['Enter', 'Space'] as const) {
  const PEOPLE = `${PANEL} [data-assignee-list] input[type="checkbox"]`
  const checks = (page: Page): Promise<boolean[]> =>
    page.locator(PEOPLE).evaluateAll((all) => all.map((one) => (one as HTMLInputElement).checked))
  const shownNames = (page: Page): Promise<string | null> => page.locator(`${PANEL} [data-assignee-field] button`).first().textContent()
  const openAssigneeList = async (page: Page): Promise<void> => {
    await startPlan(page)
    await openTaskPanel(page)
    await page.locator(`${PANEL} [data-assignee-field] button:visible`).first().click()
    await settle(page)
  }
  const expectPanelAfter = async (page: Page): Promise<void> => {
    if (key === 'Enter') await expect(page.locator(PANEL)).toBeHidden()
    else await expect(page.locator(PANEL)).toBeVisible()
  }

  test(`Scenario: SCN-731 Tab onto IC-126, a person chosen with the mouse, then ${key}: the person stays assigned`, async ({ page }) => {
    await openAssigneeList(page)
    await tabTo(page, icon('IC-126', PANEL))
    const person = (await page.locator(PEOPLE).nth(1).boundingBox())!
    await page.mouse.click(person.x + 40, person.y + person.height / 2)
    await settle(page)
    expect(await checks(page)).toEqual([false, true, false])
    await pressKey(page, key)
    await expectPanelAfter(page)
    if (key === 'Enter') await openTaskPanel(page)
    await expect(page.locator(PANEL)).toContainText('Bob')
    if (key === 'Space') expect(await checks(page)).toEqual([false, true, false])
  })

  test(`Scenario: SCN-731 Tab onto IC-125, IC-126 pressed with the mouse, then ${key}: no one is assigned`, async ({ page }) => {
    await openAssigneeList(page)
    await tabTo(page, icon('IC-125', PANEL))
    await page.locator(icon('IC-126', PANEL)).click()
    await settle(page)
    const before = await shownNames(page)
    await pressKey(page, key)
    await expectPanelAfter(page)
    if (key === 'Enter') await openTaskPanel(page)
    expect(await shownNames(page)).toBe(before)
    if (key === 'Space') expect(await checks(page)).toEqual([false, false, false])
  })
}

// Spec: SCN-731, IMPS-2370
test('Scenario: SCN-731 a mouse press on the folded text of the Help Window counts as a press too', async ({ page }) => {
  await start(page)
  await press(page, 'IC-22')
  await tabTo(page, icon(DATE_GRID_LINES, PALETTE))
  const before = await isPressed(page, DATE_GRID_LINES)
  await page.locator(`${HELP} summary`).first().click()
  await settle(page)
  for (const key of ['Enter', 'Space']) {
    await page.locator(icon(DATE_GRID_LINES, PALETTE)).focus()
    await pressKey(page, key)
    expect(await isPressed(page, DATE_GRID_LINES), key).toBe(before)
  }
})

// Spec: SCN-732, SK-19, NT-8
test('Scenario: SCN-732 Enter dismisses the standing notification first, and the next Enter presses the button', async ({ page }) => {
  await start(page)
  await openByDrop(page, 'broken.json', '{ not json').catch(() => undefined)
  await expect(page.locator(NOTICE)).toHaveCount(1)
  const before = await isPressed(page, DATE_GRID_LINES)
  await tabTo(page, icon(DATE_GRID_LINES, PALETTE))
  await page.keyboard.press('Enter')
  await settle(page)
  await expect(page.locator(NOTICE)).toHaveCount(0)
  expect(await isPressed(page, DATE_GRID_LINES)).toBe(before)
  await page.keyboard.press('Enter')
  await settle(page)
  expect(await isPressed(page, DATE_GRID_LINES)).not.toBe(before)
})

// Spec: SCN-733, IMPS-2372
test('Scenario: SCN-733 a key held down presses the button once', async ({ page }) => {
  await start(page)
  for (const key of ['Enter', 'Space']) {
    const before = await isPressed(page, DATE_GRID_LINES)
    if (!(await isFocused(page, icon(DATE_GRID_LINES, PALETTE)))) await tabTo(page, icon(DATE_GRID_LINES, PALETTE))
    for (let at = 0; at < 4; at++) await page.keyboard.down(key)
    await page.keyboard.up(key)
    await settle(page)
    expect(await isPressed(page, DATE_GRID_LINES), key).not.toBe(before)
  }
})

// Spec: SCN-734, IMPS-2371, IN-5a
test('Scenario: SCN-734 Space typed into a field stays a character, and Enter there settles the field', async ({ page }) => {
  await start(page)
  await tabTo(page, icon(DATE_GRID_LINES, PALETTE))
  const before = await isPressed(page, DATE_GRID_LINES)
  await page.keyboard.press('Control+f')
  await settle(page)
  await page.keyboard.type('a b')
  await page.keyboard.press('Enter')
  await settle(page)
  expect(await page.evaluate(() => (document.activeElement as HTMLInputElement).value)).toBe('a b')
  expect(await isPressed(page, DATE_GRID_LINES)).toBe(before)
})

const HOLIDAYS = '[data-role="Holiday Settings"]'
const RESOURCES = '[data-role="Resource List"]'
const PLAN = scenarioDocument({
  groups: ['A'],
  leftEdgeDay: '2026-11-30',
  dayWidthPx: 20,
  tasks: [{ uid: 1, name: 'Design', group: 'A', start: '2026-12-07', finish: '2026-12-11' }],
  extra: (scheduleData) => {
    scheduleData['resources'] = ['Ann', 'Bob', 'Cid'].map((name, at) => ({ uid: at + 1, name, type: 1 }))
    const calendars = scheduleData['calendars'] as { exceptions: unknown[] }[]
    calendars[0]!.exceptions = [4, 5, 6, 7].map((day) => ({
      name: `Off ${day}`, fromDate: `2027-01-0${day}T00:00:00`, toDate: `2027-01-0${day}T23:59:00`, dayWorking: false, type: 1,
    }))
  },
})
const startPlan = async (page: Page): Promise<void> => {
  await page.setViewportSize({ width: 1920, height: 1080 })
  await launch(page)
  await openByDrop(page, 'plan.json', PLAN)
}
const pressKey = async (page: Page, key: string): Promise<void> => {
  await page.keyboard.press(key)
  await settle(page)
}
// Why: Tab first, so the button under the focus is one the Tab key reached; the place in the list is then chosen.
const tabOnto = async (page: Page, selector: string, at = 0): Promise<void> => {
  await page.keyboard.press('Tab')
  await page.locator(selector).nth(at).evaluate((one) => (one as HTMLElement).focus())
  await settle(page)
}
const openTaskPanel = async (page: Page): Promise<void> => {
  const bar = (await page.locator('[data-figure="task-1-plan"]').first().boundingBox())!
  await page.mouse.dblclick(bar.x + bar.width / 2, bar.y + bar.height / 2)
  await settle(page)
  await expect(page.locator(PANEL)).toBeVisible()
}
const focusedIcon = (page: Page): Promise<string> =>
  page.evaluate(() => `${document.activeElement?.tagName} ${document.activeElement?.getAttribute('data-icon') ?? ''}`)

// Spec: SCN-735, IMPS-2374
for (const key of ['Enter', 'Space'] as const) {
  test(`Scenario: SCN-735 ${key} twice on a holiday's delete button takes that holiday alone`, async ({ page }) => {
    await startPlan(page)
    await press(page, 'IC-132')
    const names = (): Promise<string[]> =>
      page.locator(`${HOLIDAYS} input, ${HOLIDAYS} textarea`).evaluateAll((all) => all.map((one) => (one as HTMLInputElement).value).filter((one) => one.startsWith('Off')))
    expect(await names()).toEqual(['Off 4', 'Off 5', 'Off 6', 'Off 7'])
    await tabOnto(page, icon('IC-136', HOLIDAYS), 1)
    await pressKey(page, key)
    expect(await names()).toEqual(['Off 4', 'Off 6', 'Off 7'])
    expect(await focusedIcon(page)).toBe('BODY ')
    await pressKey(page, key)
    expect(await names()).toEqual(['Off 4', 'Off 6', 'Off 7'])
  })
}

// Spec: SCN-735, IMPS-2374, NT-8
test('Scenario: SCN-735 Space twice on the OK of one of two notifications leaves the other', async ({ page }) => {
  await startPlan(page)
  await openByDrop(page, 'broken.json', '{ not json').catch(() => undefined)
  await openByDrop(page, 'unknown.xyz', 'x').catch(() => undefined)
  await expect(page.locator(NOTICE)).toHaveCount(2)
  await tabOnto(page, NOTICE)
  await pressKey(page, 'Space')
  await expect(page.locator(NOTICE)).toHaveCount(1)
  expect(await focusedIcon(page)).toBe('BODY ')
  await pressKey(page, 'Space')
  await expect(page.locator(NOTICE)).toHaveCount(1)
})

// Spec: SCN-736, IMPS-2374
test('Scenario: SCN-736 Enter twice on IC-21 turns the language over and back, and the panel stays', async ({ page }) => {
  await startPlan(page)
  await press(page, 'IC-17')
  const language = (): Promise<string | null> => page.locator('[data-unit="UF-71"]').getAttribute('lang')
  const before = await language()
  await tabOnto(page, icon('IC-21'))
  await pressKey(page, 'Enter')
  expect(await language()).not.toBe(before)
  expect(await focusedIcon(page)).toBe('BUTTON IC-21')
  await pressKey(page, 'Enter')
  expect(await language()).toBe(before)
  await expect(page.locator(PANEL)).toBeVisible()
})

// Spec: SCN-736, IMPS-2374, CV-9
test('Scenario: SCN-736 a color button of the Properties Panel keeps the focus, and the panel shows the color at once', async ({ page }) => {
  await startPlan(page)
  await openTaskPanel(page)
  const at = 3
  const colors = page.locator(`${PANEL} [data-color-choice]`)
  await tabOnto(page, `${PANEL} [data-color-choice]`, at)
  for (const press of ['first', 'second']) {
    await pressKey(page, 'Enter')
    await expect(page.locator(PANEL), press).toBeVisible()
    await expect(colors.nth(at), press).toHaveAttribute('data-color-chosen', 'true')
    await expect(colors.nth(at), press).toBeFocused()
  }
})

// Spec: SCN-736, IMPS-2374
test('Scenario: SCN-736 a row of the Resource List and the maximize button turn over and back under one focus', async ({ page }) => {
  await startPlan(page)
  await press(page, 'IC-62')
  const chosen = (): Promise<string[]> =>
    page.locator(`${RESOURCES} tbody button`).evaluateAll((all) => all.map((one) => one.getAttribute('data-icon') ?? ''))
  await tabOnto(page, `${RESOURCES} tbody button`, 1)
  await pressKey(page, 'Enter')
  expect(await chosen()).toEqual(['IC-68', 'IC-67', 'IC-68'])
  await pressKey(page, 'Enter')
  expect(await chosen()).toEqual(['IC-68', 'IC-68', 'IC-68'])
  await expect(page.locator(`${RESOURCES} tbody button`).nth(1)).toBeFocused()
  await tabOnto(page, icon('IC-130', RESOURCES))
  await pressKey(page, 'Enter')
  expect(await focusedIcon(page)).toBe('BUTTON IC-131')
  await pressKey(page, 'Enter')
  expect(await focusedIcon(page)).toBe('BUTTON IC-130')
})

// Spec: SCN-736, IMPS-2370, IMPS-2372, IC-125
test('Scenario: SCN-736 Enter on IC-125 of the assignee list checks everyone once, and one undo takes it back', async ({ page }) => {
  await startPlan(page)
  await openTaskPanel(page)
  await page.locator(`${PANEL} [data-assignee-field] button:visible`).first().click()
  const checks = (): Promise<boolean[]> =>
    page.locator(`${PANEL} [data-assignee-list] input[type="checkbox"]`).evaluateAll((all) => all.map((one) => (one as HTMLInputElement).checked))
  const before = await checks()
  await tabOnto(page, icon('IC-125', PANEL))
  await pressKey(page, 'Enter')
  expect((await checks()).filter(Boolean)).toHaveLength(3)
  expect(await focusedIcon(page)).toBe('BUTTON IC-125')
  await pressKey(page, 'Control+z')
  expect(await checks()).toEqual(before)
})
