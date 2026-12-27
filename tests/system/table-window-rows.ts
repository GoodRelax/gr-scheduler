// File: table-window-rows: The rows of a table window, read through its table box: CR-892 draws only the rows near the view (IMPS-2059).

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

// Spec: IMPS-2059, IMPS-2055, IMPS-2061
// Why: the rows a scroll brings in are drawn at the next paint and their heights read at the one after; read then.
/** @purity non-pure */
export async function scrollTableBox(page: Page, window: string, top: number): Promise<void> {
  await page.evaluate(
    async (asked: { window: string; top: number }) => {
      const box = document.querySelector(`${asked.window} [data-table-box]`)
      if (box !== null) box.scrollTop = asked.top
      await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(done))))
    },
    { window, top },
  )
}

// Spec: IMPS-2059
// Why: the rows listed, counted by the place of the last one (data-row-at), read at the end of the table box.
/** @purity non-pure */
export async function listedRowCount(page: Page, window: string): Promise<number> {
  const before = await tableBoxScroll(page, window)
  await scrollTableBox(page, window, before.height)
  const count = await page.evaluate(
    (asked: string) => Math.max(0, ...Array.from(document.querySelectorAll(`${asked} tbody tr[data-row-at]`)).map((one) => Number(one.getAttribute('data-row-at')) + 1)),
    window,
  )
  await scrollTableBox(page, window, before.top)
  return count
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
