// File: t-258-the-name-list-confirmation-on-the-shipped-build.test: Tables T-258, T-681 and T-389 on the shipped build: a question that lists names is built as T-258 says, and lists in words only.

import { expect, test, type Page } from '@playwright/test'

import { bare, specTable } from '../contract/spec-table'
import { launch, openByDrop, settle, VIEWPORT } from '../use-case/uc-harness'
import { documentOf, groupId, pressRowEntrance } from './t-258-stage'

test.use({ viewport: VIEWPORT })

const CONFIRMATION = '[data-role="Confirmation Message"]'
// Spec: S-242
const RULE_PX = Number(/\d+(?:\.\d+)?/.exec(bare(specTable('T-206').rows.find((one) => one.id === 'S-242')?.cells[1] ?? ''))?.[0] ?? NaN)
// Spec: IC-82
const TASK_GROUP_DELETE = 'IC-82'

const DOCUMENT = documentOf(
  [{ n: 1, name: 'Row A' }, { n: 2, name: 'Row B' }, { n: 3, name: 'Empty row' }],
  [{ uid: 1, name: 'Basic design', group: 1 }, { uid: 2, name: 'Detail design', group: 2, parent: 1 }],
)

type Box = { x: number; y: number; width: number; height: number }
const boxOf = async (page: Page, selector: string): Promise<Box | null> => {
  const found = page.locator(selector)
  return (await found.count()) === 0 ? null : found.first().boundingBox()
}
const partOf = (part: string): string => `${CONFIRMATION} [data-confirmation-part="${part}"]`

const askDeleting = async (page: Page, group: number): Promise<void> => {
  await pressRowEntrance(page, groupId(group), TASK_GROUP_DELETE)
  await settle(page)
  await expect(page.locator(CONFIRMATION), 'premise: the question stands').toHaveCount(1)
}

test.describe('T-258 -- a confirmation that lists names', () => {
  // Spec: IMPS-1138, CQ-2
  test('IMPS-1138 / CQ-2: QN-1 is built as T-258 -- the head, then a rule of S-242 across the whole surface, then the names', async ({ page }) => {
    test.setTimeout(120_000)
    expect(RULE_PX, 'premise: S-242 reads').toBeGreaterThan(0)
    await launch(page)
    await openByDrop(page, 'names.json', DOCUMENT)
    await askDeleting(page, 1)
    const surface = await boxOf(page, CONFIRMATION)
    const head = await boxOf(page, partOf('header'))
    const rule = await boxOf(page, partOf('rule'))
    const list = await boxOf(page, partOf('list'))
    expect(surface && head && rule && list, 'IMPS-1138: the head, the rule and the list are all drawn').toBeTruthy()
    if (surface === null || head === null || rule === null || list === null) return
    expect(head.y + head.height, 'the head comes first').toBeLessThanOrEqual(rule.y + 0.5)
    expect(rule.y + rule.height, 'the list comes after the rule').toBeLessThanOrEqual(list.y + 0.5)
    expect(rule.height, 'CQ-2: S-242').toBeCloseTo(RULE_PX, 1)
    expect(rule.x, 'CQ-2: from the left edge of the surface').toBeLessThanOrEqual(surface.x + 1.5)
    expect(rule.x + rule.width, 'CQ-2: to the right edge of the surface').toBeGreaterThanOrEqual(surface.x + surface.width - 1.5)
    await expect(page.locator(partOf('list'))).toContainText('Basic design')
    await expect(page.locator(partOf('list'))).toContainText('Detail design')
  })

  // Spec: CQ-4
  test('CQ-4: with no name to list, neither the rule nor the list is drawn', async ({ page }) => {
    test.setTimeout(120_000)
    await launch(page)
    await openByDrop(page, 'names.json', DOCUMENT)
    await askDeleting(page, 3)
    await expect(page.locator(partOf('header')), 'premise: the question is drawn').toHaveCount(1)
    await expect(page.locator(partOf('rule'))).toHaveCount(0)
    await expect(page.locator(partOf('list'))).toHaveCount(0)
    const drawn = await page.locator(CONFIRMATION).evaluate((surface) =>
      [...surface.querySelectorAll('*')].filter((one) => {
        const box = one.getBoundingClientRect()
        return box.height > 0 && box.height <= 2 && box.width > surface.getBoundingClientRect().width / 2
      }).length,
    )
    expect(drawn, 'no thin line across the surface').toBe(0)
  })
})

test.describe('T-389 -- the shown-elsewhere mark', () => {
  // Spec: IMPS-264
  test('IMPS-264: the mark beside a Task shown on another task group is words, with no figure', async ({ page }) => {
    test.setTimeout(120_000)
    await launch(page)
    await openByDrop(page, 'names.json', DOCUMENT)
    await askDeleting(page, 1)
    const marked = page.locator(`${partOf('list')} [data-shown-on-another-task-group="true"]`)
    await expect(marked, 'premise: Detail design sits on Row B').toHaveCount(1)
    const plain = await page.locator(`${partOf('list')} [data-shown-on-another-task-group="false"]`).first().innerText()
    expect((await marked.innerText()).length, 'the mark adds words').toBeGreaterThan(plain.length)
    await expect(page.locator(`${partOf('list')} svg, ${partOf('list')} img, ${partOf('list')} [data-icon], ${partOf('list')} canvas`)).toHaveCount(0)
  })
})
