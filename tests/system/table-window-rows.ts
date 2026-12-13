// The rows of a table window, read through its table box: CR-892 draws only the rows near the view (IMPS-2059).

import type { Page } from '@playwright/test'

export interface TableBoxScroll {
  readonly top: number
  readonly view: number
  readonly height: number
}

/** @purity semi-pure-mutable */
export async function tableBoxScroll(page: Page, window: string): Promise<TableBoxScroll> {
  return page.evaluate((asked: string) => {
    const box = document.querySelector(`${asked} [data-table-box]`)
    return { top: box?.scrollTop ?? 0, view: box?.clientHeight ?? 0, height: box?.scrollHeight ?? 0 }
  }, window)
}

// Spec: IMPS-2059, IMPS-2055
// Why: the rows a scroll brings in are drawn by the scroll event; two paints later they are laid out and read.
/** @purity non-pure */
export async function scrollTableBox(page: Page, window: string, top: number): Promise<void> {
  await page.evaluate(
    async (asked: { window: string; top: number }) => {
      const box = document.querySelector(`${asked.window} [data-table-box]`)
      if (box !== null) box.scrollTop = asked.top
      await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))
    },
    { window, top },
  )
}

// Spec: IMPS-2059
/** @purity non-pure */
export async function throughTableBox<T>(page: Page, window: string, read: () => Promise<readonly T[]>): Promise<T[]> {
  const before = await tableBoxScroll(page, window)
  const seen: T[] = []
  for (let top = 0; top === 0 || top < before.height; top += Math.max(1, before.view)) {
    await scrollTableBox(page, window, top)
    seen.push(...(await read()))
  }
  await scrollTableBox(page, window, before.top)
  return seen
}
