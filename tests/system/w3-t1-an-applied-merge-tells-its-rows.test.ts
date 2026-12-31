// File: w3-t1-an-applied-merge-tells-its-rows.test: W3 spec-only cases on the shipped build: FR-022 table MG-14 -- a landed merge tells what it overwrote (RS-71), kept (RS-72) and missed (RS-73).

import { expect, test, type Page } from '@playwright/test'
import { readRepoFile } from '../spec-files'
import { join } from 'node:path'
import { unbroken } from '../contract/spec-table'
import { reasonWords } from './cr-570-tree-state-stage'
import { VIEWPORT, enableAgentApi, icon, launch, openByDrop, openThroughIc1, settle } from '../use-case/uc-harness'
import { taskGroupsDocument } from './w3-t1-stage'

test.use({ viewport: VIEWPORT, locale: 'en-US' })

const REQUIREMENTS = unbroken(readRepoFile(join(process.cwd(), 'docs', 'spec', '01-04-requirements.md'), 'utf8'))

// Why: the constant ends exactly at its marker, cut from the manuscript as check 39 reads it.
const MG_14 = '| MG-14 | 合流を文書に反映した | `GRS` が合流を文書に反映したとき、`GRS` は、上書きしたもの・残したもの・届かなかったものを、表 T-233 の行で告げること'

const REVIEW = '[data-role="Difference Review Dialog"]'
const NOTIFICATIONS = '[data-role="Notification Area"]'
const IMPORT_REPORT = '[data-role="Import Report Dialog"]'

// Why: a dropped GRS JSON opens as a replace (OP-19), so a merge opens through IC-1.
/** @purity non-pure */
async function mergeThroughIc1(page: Page, name: string, text: string): Promise<void> {
  await openThroughIc1(page, name, text, 'IC-72')
}

// Why: MG-11 names a missing task only when the file says which project it came from.
/** @purity pure */
function identified(text: string): string {
  const document = JSON.parse(text)
  document.scheduleData.project.uid = 'W3-T1'
  return JSON.stringify(document)
}

/** @purity semi-pure-mutable */
async function toldText(page: Page): Promise<string> {
  return page.evaluate(
    (selectors: readonly string[]) => selectors.map((one) => document.querySelector(one)?.textContent ?? '').join(' | '),
    [NOTIFICATIONS, IMPORT_REPORT],
  )
}

/** @purity pure */
function tells(said: string, specTableRowId: string): boolean {
  return reasonWords(specTableRowId).some((words) => said.includes(words))
}

test.describe('W3-T1 the manuscript this case is driven by', () => {
  test('MG-14 still reads this way', () => {
    expect(REQUIREMENTS).toContain(MG_14)
  })
})

test.describe(`MG-14 (MUST): ${MG_14.slice(-40)}`, () => {
  test.setTimeout(180_000)

  // Spec: IMPS-902
  test('SCN-53 a GRS JSON merge that overwrites task 2 and lacks task 3 tells RS-71 and RS-72 @UC-014.OK', async ({ page }) => {
    await launch(page)
    await enableAgentApi(page)
    await openByDrop(page, 'w3-t1-current.json', taskGroupsDocument({ rows: 3 }))
    const renamed = await page.evaluate(() => {
      const api = (window as any).grSchedulerAgentApi
      return api.applyCommands({ expectedStamp: api.readStamp(), commands: [{ type: 'editTask', taskUid: 2, set: { name: 'Changed here' } }] }).isAccepted
    })
    expect(renamed, 'premise: task 2 differs from the incoming file').toBe(true)
    await mergeThroughIc1(page, 'w3-t1-incoming.json', taskGroupsDocument({ rows: 2 }))
    await expect(page.locator(REVIEW), 'premise: the Difference Review Dialog asks about task 2').toHaveCount(1)
    await page.click(icon('IC-95', REVIEW))
    await settle(page)
    const said = await toldText(page)
    expect(tells(said, 'RS-71'), `RS-71 (overwritten) is told; said: ${said}`).toBe(true)
    expect(tells(said, 'RS-72'), `RS-72 (kept, not in the file) is told; said: ${said}`).toBe(true)
  })

  test('SCN-57 a second merge that no longer carries task 3 tells RS-73 with its name @UC-014.OK', async ({ page }) => {
    await launch(page)
    await enableAgentApi(page)
    await openByDrop(page, 'w3-t1-current.json', taskGroupsDocument({ rows: 3 }))
    await mergeThroughIc1(page, 'w3-t1-first.json', identified(taskGroupsDocument({ rows: 3 })))
    if (await page.locator(REVIEW).count()) {
      await page.click(icon('IC-95', REVIEW))
      await settle(page)
    }
    await page.keyboard.press('Escape')
    await settle(page)
    await mergeThroughIc1(page, 'w3-t1-second.json', identified(taskGroupsDocument({ rows: 2 })))
    if (await page.locator(REVIEW).count()) {
      await page.click(icon('IC-95', REVIEW))
      await settle(page)
    }
    const said = await toldText(page)
    expect(tells(said, 'RS-73'), `RS-73 (came last time, not this time) is told; said: ${said}`).toBe(true)
    expect(said, 'the missing task is named').toContain('Task 03')
  })
})
