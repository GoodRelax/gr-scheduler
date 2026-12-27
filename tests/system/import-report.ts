// File: import-report: The Import Report Dialog (U-62) that reading a file can raise, put away as a person would before going on.

import { expect, type Page } from '@playwright/test'

const IMPORT_REPORT_DISMISS = '[data-role="Import Report Dialog"] [data-import-report-dismiss="true"]'

// Spec: U-62, T-337, UZ-13
// Why: T-337 draws the open surfaces in front of the tool windows (BGQA54), so an Import Report Dialog left
// standing covers the window a case opens next; a person reads it and presses its OK first.
/** @purity non-pure */
export async function dismissImportReport(page: Page): Promise<void> {
  const dismiss = page.locator(IMPORT_REPORT_DISMISS)
  if ((await dismiss.count()) === 0) return
  await dismiss.click()
  await expect(dismiss, 'OK closes the Import Report Dialog (U-62)').toHaveCount(0)
}
