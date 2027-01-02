// File: cr-570-tree-state-paste.test: CR-570 on the shipped build: a pasted task group subtree is shown at its root and keeps every show mode below (DU-2, FR-033, JDG-3683).

import { expect, test, type Browser } from '@playwright/test'
import { specTable } from '../contract/spec-table'
import { CLEARING_UP_MS, launchReferenceBrowser } from './live-app'
import {
  DEEP_VERTICAL_ZOOM,
  REQUIREMENTS,
  chooseTaskGroup,
  documentOf,
  openDocument,
  openStage,
  pressKey,
  readTree,
  type ShowMode,
} from './cr-570-tree-state-stage'

const DU_2_TREE_STATE =
  '複製したタスクグループのうち写しの根の `showMode`（`FR-018` の 表 T-329、`_assets/tbl-state-machines.md` の 表 T-328）を `shown` にすること。`GRS` は、写しの配下のタスクグループの `showMode` に、複製元の値をそのまま写すこと'

const TREE: readonly { readonly id: string; readonly parentId: string | null }[] = [
  { id: 'S', parentId: null },
  { id: 'E', parentId: 'S' },
  { id: 'E1', parentId: 'E' },
  { id: 'X', parentId: 'S' },
  { id: 'X1', parentId: 'X' },
  { id: 'H', parentId: 'S' },
  { id: 'H1', parentId: 'H' },
  { id: 'T', parentId: null },
]
const SOURCE_SHOW_MODES: Readonly<Record<string, ShowMode>> = {
  E: 'shown',
  X: 'hiddenUntilZoomIn',
  H: 'hidden',
  H1: 'hiddenUntilZoomIn',
}

// Spec: JDG-3683
/** @purity pure */
function copiedValue(source: ShowMode, isCopyRoot: boolean): ShowMode {
  return isCopyRoot ? 'shown' : source
}

let browser: Browser | null = null

test.beforeAll(async () => {
  browser = await launchReferenceBrowser()
})

test.afterAll(async () => {
  test.setTimeout(CLEARING_UP_MS)
  await browser?.close()
})

test('the manuscript: DU-2 of table T-223 rules the tree state of a copied task group', () => {
  expect(REQUIREMENTS).toContain(DU_2_TREE_STATE)
  expect(specTable('T-223').rows.find((row) => row.id === 'DU-2')?.cells.join(' ')).toContain('showMode')
})

// Why: red if the copy of S is not shown, a copy below it does not carry its source's show mode, or the
// paste rewrites a source task group.
test('DU-2: the copy of a subtree is shown at its root and keeps every show mode below', async () => {
  test.setTimeout(240_000)
  if (browser === null) throw new Error('the reference browser was not opened')
  const stage = await openStage(browser)
  try {
    const { page } = stage
    await openDocument(page, 'arranged.json', documentOf({ verticalZoom: DEEP_VERTICAL_ZOOM, tree: TREE, showModes: SOURCE_SHOW_MODES }))
    const before = await readTree(page)
    expect(before.rows.map((row) => row.showMode), 'premise: all four values are held').toEqual(
      expect.arrayContaining(['automatic', 'shown', 'hiddenUntilZoomIn', 'hidden']),
    )
    await chooseTaskGroup(page, 'S')
    await pressKey(page, 'SK-4')
    await pressKey(page, 'SK-5')
    const after = await readTree(page)
    const sources = new Set(TREE.map((row) => row.id))
    const copies = after.rows.filter((row) => !sources.has(row.id))
    expect(copies.map((row) => row.label).sort(), 'FR-033: the whole subtree of S was copied').toEqual(
      TREE.filter((row) => row.id !== 'T').map((row) => `Row ${row.id}`).sort(),
    )
    for (const copy of copies) {
      const source = before.rows.find((row) => row.label === copy.label)
      if (source === undefined) throw new Error(`no source task group for the copy ${copy.label}`)
      expect(copy.showMode, `JDG-3683: the copy of ${copy.label}`).toBe(copiedValue(source.showMode, source.id === 'S'))
    }
    for (const source of before.rows) {
      expect(after.rows.find((row) => row.id === source.id)?.showMode, `the source ${source.label} is unchanged`).toBe(source.showMode)
    }
  } finally {
    await stage.close()
  }
})
