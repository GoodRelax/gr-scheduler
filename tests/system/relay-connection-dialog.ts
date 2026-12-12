// The GRS Relay Connection Dialog (U-69) that a press of IC-20 raises on a page without a relay key (AG-14 (1)).

import { expect, type Page } from '@playwright/test'

export const AGENT_API_ENTRANCE_ROW = 'IC-20'

const RELAY_CONNECTION_CANCEL = '[data-role="GRS Relay Connection Dialog"] [data-confirmation-answer="cancel"]'

// Why: 150 ms is the span two equal readings must cover, as settle() in uc-harness.ts; 40 readings bound the wait.
const STEADY_READING_MS = 150
const STEADY_READING_TRIES = 40

// Spec: AG-14, U-69
// Why: the pages these cases open have no relay key, so turning the Agent API on raises U-69 too; Cancel,
// as a person would answer, keeps the Agent API on and connects nothing.
// Trap: U-69 can come frames after the press; a dialog left open covers the tool windows (T-337, BGQA54).
/** @purity non-pure */
export async function cancelRelayConnectionDialog(page: Page): Promise<void> {
  const isAgentApiOn = await settledAgentApiState(page)
  const cancel = page.locator(RELAY_CONNECTION_CANCEL)
  if (!isAgentApiOn && (await cancel.count()) === 0) return
  await expect(cancel, 'AG-14 (1): the Agent API turned on from a page without a relay key raises U-69').toHaveCount(1)
  await cancel.click()
  await expect(cancel, 'Cancel closes the GRS Relay Connection Dialog (AG-14)').toHaveCount(0)
}

// Why: reads whether the Agent API is on and whether U-69 stands until two readings agree, so a press the
// page has not yet handled is not read as its outcome.
/** @purity non-pure */
async function settledAgentApiState(page: Page): Promise<boolean> {
  const read = (): Promise<string> =>
    page.evaluate((cancelSelector: string) => {
      const isOn = typeof (window as unknown as { grSchedulerAgentApi?: unknown }).grSchedulerAgentApi === 'object'
      return `${String(isOn)}:${String(document.querySelectorAll(cancelSelector).length)}`
    }, RELAY_CONNECTION_CANCEL)
  await page.evaluate(() => new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))))
  let last = await read()
  for (let tries = 0; tries < STEADY_READING_TRIES; tries += 1) {
    await page.waitForTimeout(STEADY_READING_MS)
    const now = await read()
    if (now === last) break
    last = now
  }
  return last.startsWith('true')
}
