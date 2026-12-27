// File: cr-874-esc-in-three-fields-on-the-built-page.test: system cases of Esc in three entry fields on the built page
// Spec: IN-4, IF-9, WM-9, T-283 -- CR-874 on the built page: the three fields no other case presses Esc in.

import { expect, test, type Page } from '@playwright/test'
import { readRepoFile } from '../spec-files'
import { join } from 'node:path'

import { bare, specTable, unbroken } from '../contract/spec-table'
import { VIEWPORT, enableAgentApi, launch, press, readDocument, settle } from '../use-case/uc-harness'
import { taskBodyPoint } from './live-app'

test.use({ viewport: VIEWPORT, locale: 'en-US' })

const REQUIREMENTS = unbroken(readRepoFile(join(process.cwd(), 'docs', 'spec', '01-04-requirements.md'), 'utf8'))
const IN_4_FOCUS_RUNG = '焦点が文字入力を受ける欄の中にある間、`GRS` は、本段を立てること'
const IN_4_RESTORE = '`Esc` でその場の編集を取り消したとき、`GRS` は、編集を始める前の値へ戻すこと。'
const IN_4_LEAVE = '`Esc` でその場の編集を取り消したとき、`GRS` は、外した焦点を、その欄を持つ入れ物（プロパティパネル・面・ウィンドウ）に置くこと'

const roleOf = (id: string): string => {
  const row = specTable('T-103').rows.find((one) => one.id === id)
  if (row === undefined) throw new Error(`table T-103 has no row ${id}`)
  return `[data-role="${bare(row.cells[0] ?? '')}"]`
}

// Spec: T-103
const WATERMARK_UNLOCK = roleOf('U-60')
const DOCUMENT_TITLE = roleOf('U-27')
const PROPERTIES_PANEL = roleOf('U-25')
const APP_HEADER = '[data-role="App Header"]'

test.describe('the manuscript these cases stand on', () => {
  test('01-04 still says the three clauses quoted here', () => {
    for (const clause of [IN_4_FOCUS_RUNG, IN_4_RESTORE, IN_4_LEAVE]) expect(REQUIREMENTS, clause).toContain(clause)
  })
})

interface Focus {
  readonly isInside: boolean
  readonly isEntry: boolean
  readonly isHeader: boolean
  readonly isPage: boolean
}

/** @purity semi-pure-mutable */
async function focusIn(page: Page, container: string): Promise<Focus> {
  return page.evaluate(
    ({ inside, header }: { inside: string; header: string }) => {
      const active = document.activeElement as HTMLElement | null
      const box = document.querySelector(inside)
      const head = document.querySelector(header)
      return {
        isInside: active !== null && box !== null && box.contains(active),
        isEntry: active !== null && (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA'),
        isHeader: active !== null && head !== null && head.contains(active),
        isPage: active === null || active === document.body || active === document.documentElement,
      }
    },
    { inside: container, header: APP_HEADER },
  )
}

test.describe('IN-4 -- Esc takes an entry back to its value at focus and the focus goes to the entry holder', () => {
  test('the watermark unlock answer goes back to "abc", not empty; the surface stays and the next Esc closes it', async ({ page }) => {
    await launch(page)
    await press(page, 'IC-41')
    await expect(page.locator(WATERMARK_UNLOCK), 'premise: IC-41 raises the unlock surface').toHaveCount(1)
    const answer = page.locator(WATERMARK_UNLOCK + ' input[type="password"]')
    await test.step('Given the unlock surface stands and the answer held "abc" in an earlier focus, and the field was pressed again', async () => {
      await answer.fill('abc')
      // Why: a press outside settles the field; pressing it again starts a new edit whose value at focus is "abc".
      await page.locator(WATERMARK_UNLOCK).click({ position: { x: 4, y: 4 } })
      await answer.click()
      await settle(page)
      expect((await focusIn(page, WATERMARK_UNLOCK)).isEntry, 'premise: the answer field has the focus').toBe(true)
      await answer.pressSequentially('zz')
    })
    await test.step('When the person presses Esc once', async () => {
      await page.keyboard.press('Escape')
      await settle(page)
    })
    await test.step('Then the answer is "abc" again, the focus is inside the surface, and the surface stands', async () => {
      await expect(answer, 'IN-4: back to the value at focus, not empty').toHaveValue('abc')
      const after = await focusIn(page, WATERMARK_UNLOCK)
      expect(after.isEntry, 'the focus is out of the answer field').toBe(false)
      expect(after.isInside, 'the focus is inside the unlock surface').toBe(true)
      await expect(page.locator(WATERMARK_UNLOCK)).toHaveCount(1)
    })
    await test.step('When the person presses Esc once more, Then the surface closes', async () => {
      await page.keyboard.press('Escape')
      await settle(page)
      await expect(page.locator(WATERMARK_UNLOCK)).toHaveCount(0)
    })
  })

  test('the Project Title field: one Esc returns the title and puts the focus on the page', async ({ page }) => {
    await launch(page)
    const before = (await page.locator(DOCUMENT_TITLE).innerText()).trim()
    await test.step('Given the person opened the Project Title field and typed a new name', async () => {
      const box = await page.locator(DOCUMENT_TITLE).boundingBox()
      if (box === null) throw new Error('the page draws no Project Title')
      await page.mouse.dblclick(box.x + box.width / 2, box.y + box.height / 2)
      await settle(page)
      const field = page.locator(APP_HEADER + ' input, ' + APP_HEADER + ' textarea').first()
      await expect(field, 'premise: a double-click opens the title field').toHaveCount(1)
      await field.fill('A name that Esc must take back')
    })
    await test.step('When the person presses Esc once', async () => {
      await page.keyboard.press('Escape')
      await settle(page)
    })
    await test.step('Then the focus is on the page, not in the header, and the title is what it was at focus', async () => {
      const after = await focusIn(page, APP_HEADER)
      expect(after.isHeader, 'the focus is out of the header').toBe(false)
      expect(after.isPage, 'the focus is on the page').toBe(true)
      await expect(page.locator(APP_HEADER + ' input, ' + APP_HEADER + ' textarea'), 'the title field is closed').toHaveCount(0)
      expect((await page.locator(DOCUMENT_TITLE).innerText()).trim()).toBe(before)
    })
  })

  test('the Properties Panel field: the first Esc keeps the panel and its focus, the second Esc closes it', async ({ page }) => {
    await launch(page)
    await enableAgentApi(page)
    const entry = page.locator(PROPERTIES_PANEL + ' input[data-field-row], ' + PROPERTIES_PANEL + ' textarea[data-field-row]').first()
    let startedWith = ''
    await test.step('Given a task Properties Panel stands and the person typed into its first field', async () => {
      const at = await taskBodyPoint(page)
      expect(at, 'premise: a task body can be double-clicked').not.toBeNull()
      if (at === null) return
      await page.mouse.dblclick(at.x, at.y)
      await page.waitForSelector(`${PROPERTIES_PANEL}[data-showing="selection"]`)
      await settle(page)
      startedWith = await entry.inputValue()
      await entry.click()
      await entry.pressSequentially('XYZ')
      expect(await entry.inputValue(), 'premise: the field holds typed text').not.toBe(startedWith)
    })
    await test.step('When the person presses Esc once', async () => {
      await page.keyboard.press('Escape')
      await settle(page)
    })
    await test.step('Then the field holds its value at focus, the focus is inside the panel, and the panel stands', async () => {
      expect(await entry.inputValue()).toBe(startedWith)
      const mid = await focusIn(page, PROPERTIES_PANEL)
      expect(mid.isEntry, 'the focus is out of the field').toBe(false)
      expect(mid.isInside, 'the focus is inside the panel').toBe(true)
      await expect(page.locator(PROPERTIES_PANEL)).toBeVisible()
    })
    await test.step('When the person presses Esc a second time, Then the panel is closed', async () => {
      await page.keyboard.press('Escape')
      await settle(page)
      await expect(page.locator(PROPERTIES_PANEL), 'the panel stays in the page but is no longer shown').toBeHidden()
      expect(JSON.stringify(await readDocument(page)), 'the typed text never reached the document').not.toContain('XYZ')
    })
  })
})
