// File: relay-connection-dialog: The GRS Relay Connection Dialog (U-69) that a press of IC-20 raises on a page without a relay key (AG-14 (1)).

import { expect, type Page } from '@playwright/test'

export const AGENT_API_ENTRANCE_ROW = 'IC-20'

const RELAY_CONNECTION_CANCEL = '[data-role="GRS Relay Connection Dialog"] [data-confirmation-answer="cancel"]'

// Spec: AG-14, U-69
// Why: the pages these cases open have no relay key, so turning the Agent API on raises U-69 too; Cancel,
// as a person would answer, keeps the Agent API on and connects nothing.
/** @purity non-pure */
export async function cancelRelayConnectionDialog(page: Page): Promise<void> {
  await page.evaluate(() => new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))))
  const cancel = page.locator(RELAY_CONNECTION_CANCEL)
  if ((await cancel.count()) === 0) return
  await cancel.click()
  await expect(cancel, 'Cancel closes the GRS Relay Connection Dialog (AG-14)').toHaveCount(0)
}
