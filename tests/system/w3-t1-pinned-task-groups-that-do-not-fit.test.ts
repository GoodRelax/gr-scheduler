// File: w3-t1-pinned-task-groups-that-do-not-fit.test: W3 spec-only case on the shipped build: FR-098 -- pinned task groups that do not fit on the screen are not drawn, and none is drawn cut.

import { expect, test, type Browser } from '@playwright/test'
import { readRepoFile } from '../spec-files'
import { join } from 'node:path'
import { unbroken } from '../contract/spec-table'
import { CLEARING_UP_MS, launchReferenceBrowser } from './live-app'
import { openDocument, openStage } from './cr-570-tree-state-stage'
import { rowIdOf, taskGroupsDocument } from './w3-t1-stage'

const REQUIREMENTS = unbroken(readRepoFile(join(process.cwd(), 'docs', 'spec', '01-04-requirements.md'), 'utf8'))

// Spec: IMPS-792
// Why: the constant ends exactly at its marker, cut from the manuscript as check 39 reads it.
const FR_098_NOT_DRAWN =
  '`GRS` は、ピン止めしたタスクグループを描かない場合を、`FR-018` の 表 T-329 の種類「すべて要る」の行のどれかが成り立たないときと、帯が `Task Group Lanes` に収まらず入りきらないときに限ること'
const FR_098_RULE = 'ピン止めしたタスクグループが画面に収まらないとき、`GRS` は、入りきらないタスクグループを描かないこと'

const PINNED = [0, 1, 2, 3, 4].map(rowIdOf)

let browser: Browser | null = null

test.beforeAll(async () => {
  browser = await launchReferenceBrowser()
})

test.afterAll(async () => {
  test.setTimeout(CLEARING_UP_MS)
  await browser?.close()
})

test.describe('W3-T1 the manuscript this case is driven by', () => {
  test('FR-098 still reads this way', () => {
    for (const clause of [FR_098_NOT_DRAWN, FR_098_RULE]) expect(REQUIREMENTS, clause).toContain(clause)
  })
})

test.describe(`FR-098 (MUST): ${FR_098_NOT_DRAWN.slice(-30)}`, () => {
  test.setTimeout(120_000)

  test('five pinned task groups twenty times as tall as at zoom 1: the ones that fit are drawn whole, the rest not at all', async () => {
    if (browser === null) throw new Error('no browser')
    const opened = await openStage(browser)
    try {
      await openDocument(opened.page, 'w3-t1-pins.json', taskGroupsDocument({ rows: 10, settings: { verticalZoom: { ratio: 20 }, pinnedTaskGroupIds: PINNED } }))
      const drawn = await opened.page.evaluate((ids: readonly string[]) => {
        const svg = document.querySelector('[data-role="Schedule Canvas"] svg')
        const area = svg?.getBoundingClientRect()
        return ids.map((id) => {
          const band = svg?.querySelector(`[data-figure="task-group-${id}-band"]`)?.getBoundingClientRect() ?? null
          return { id, band: band === null ? null : { top: band.top, bottom: band.bottom }, areaBottom: area?.bottom ?? NaN }
        })
      }, PINNED)
      const shown = drawn.filter((one) => one.band !== null)
      expect(shown.length, 'premise: at least one pinned task group fits').toBeGreaterThan(0)
      expect(shown.length, 'premise: five task groups this tall cannot all fit').toBeLessThan(PINNED.length)
      expect(
        shown.map((one) => one.id),
        'the task groups drawn are the first ones in pin order',
      ).toEqual(PINNED.slice(0, shown.length))
      for (const one of shown) {
        expect(one.band?.bottom ?? Infinity, `${one.id} is drawn whole, inside the canvas`).toBeLessThanOrEqual(one.areaBottom + 0.5)
      }
    } finally {
      await opened.close()
    }
  })
})
