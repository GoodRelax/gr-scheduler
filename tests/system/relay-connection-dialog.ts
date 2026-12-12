// The GRS Relay Connection Dialog (U-69) that a press of IC-20 raises on a page without a relay key (AG-14 (1)).

import { expect, type Page } from '@playwright/test'

export const AGENT_API_ENTRANCE_ROW = 'IC-20'

const RELAY_CONNECTION_DIALOG = '[data-role="GRS Relay Connection Dialog"]'
const RELAY_CONNECTION_CANCEL = `${RELAY_CONNECTION_DIALOG} [data-confirmation-answer="cancel"]`

// Why: Esc spends one level per press (IN-4), and the levels above "the open surface" are a shown notice
// and an unconfirmed in-place edit; three presses reach U-69 from any of them.
const ESC_PRESSES_TO_REACH_THE_SURFACE = 3

// Spec: AG-14, U-69, T-337, IN-4
// Why: the pages these cases open have no relay key, so turning the Agent API on raises U-69 too; Cancel,
// as a person would answer, keeps the Agent API on and connects nothing.
// Table T-337 draws the tool windows (UZ-6) in front of the open surfaces (UZ-13), so an open
// Delay Diagnosis Report or Search Window can cover Cancel. A person who cannot reach Cancel answers
// with Esc instead (AG-14 (4)); the click is never forced through the covering window.
/** @purity non-pure */
export async function cancelRelayConnectionDialog(page: Page): Promise<void> {
  await page.evaluate(() => new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))))
  const cancel = page.locator(RELAY_CONNECTION_CANCEL)
  if ((await cancel.count()) === 0) return
  if (await isCancelReachable(page)) {
    await cancel.click()
  } else {
    for (let press = 0; press < ESC_PRESSES_TO_REACH_THE_SURFACE && (await cancel.count()) > 0; press += 1) {
      await page.keyboard.press('Escape')
      await page.evaluate(() => new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))))
    }
  }
  await expect(cancel, 'Cancel closes the GRS Relay Connection Dialog (AG-14)').toHaveCount(0)
}

// Why: answers whether the topmost element at the middle of Cancel belongs to U-69, as a pointer would.
/** @purity non-pure */
async function isCancelReachable(page: Page): Promise<boolean> {
  return page.evaluate(
    ({ cancelSelector, dialogSelector }) => {
      const cancel = document.querySelector(cancelSelector)
      if (cancel === null) return false
      const box = cancel.getBoundingClientRect()
      const top = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2)
      return top !== null && top.closest(dialogSelector) !== null
    },
    { cancelSelector: RELAY_CONNECTION_CANCEL, dialogSelector: RELAY_CONNECTION_DIALOG },
  )
}
