// File: t-683-the-help-roster-blocks.contract.test: Table T-683 (FR-036): how the help roster places assignments, orders the Task Group Panel block and merges the milestone shapes.

import { describe, expect, it } from 'vitest'

import roster from '../../src/adapter/screen-renderer/help-roster.json'
import { bare, specTable } from './spec-table'

type Entry = { kind: string; block: string; table: string; row: string; keys: unknown; press: unknown; glyphs: string[] }
const ENTRIES = roster.entries as unknown as readonly Entry[]
const ITEMS = ENTRIES.filter((one) => one.kind === 'item')
const ON_A_COLUMN = new Set(ITEMS.map((one) => one.row))

// Why: the headings are Japanese; written as escapes to keep this file ASCII.
const ENTRANCE = '\u5165\u53e3'
const ARMING = '\u69cb\u3048\u3066\u3044\u308b\u56f3\u5f62'
const T109 = specTable('T-109')
const T036 = specTable('T-036')
const T023 = specTable('T-023')

// Spec: T-109
/** @purity pure */
function entranceRuledBy(rule: string): string {
  const wanted = new RegExp(`${rule}(?![0-9a-z])`)
  const found = T109.rows.filter((row) => wanted.test(row.cells.join(' ')))
  if (found.length !== 1) throw new Error(`table T-109 has ${found.length} entrances ruled by ${rule}`)
  return found[0]?.id ?? ''
}

const entrancesOf = (cell: string | undefined): readonly string[] => [...(cell ?? '').matchAll(/IC-\d+/g)].map((one) => one[0])

describe('T-683 -- an assignment whose entrance is off the columns', () => {
  // Spec: IMPS-1144
  it('IMPS-1144: it joins the block of the assignments that have no entrance', () => {
    const noEntranceBlocks = new Set(
      T036.rows.filter((row) => entrancesOf(row.by[ENTRANCE]).length === 0).map((row) => ITEMS.find((one) => one.row === row.id)?.block).filter((one) => one !== undefined),
    )
    expect(noEntranceBlocks.size, 'premise: the assignments without an entrance share one block').toBe(1)
    const block = [...noEntranceBlocks][0]
    const moved = [...T036.rows, ...T023.rows].filter((row) => {
      const named = entrancesOf(row.by[ENTRANCE])
      return named.length > 0 && named.every((icon) => !ON_A_COLUMN.has(icon)) && ON_A_COLUMN.has(row.id)
    })
    expect(moved.length, 'premise: an assignment names an entrance that is off the columns').toBeGreaterThan(0)
    for (const row of moved) expect(ITEMS.find((one) => one.row === row.id)?.block, row.id).toBe(block)
  })
})

describe('T-683 -- the order inside the Task Group Panel block', () => {
  // Spec: IMPS-1152
  it('IMPS-1152: the head entrances in the HF-10 order, then each task group entrance in the HF-1 and HF-4 order', () => {
    const head = ['HF-12', 'HF-16', 'HF-10', 'HF-23', 'HF-22', 'HF-17', 'HF-20'].map(entranceRuledBy)
    const grid = ['HF-3', 'HF-13', 'HF-11', 'HF-2'].map(entranceRuledBy)
    // Spec: HF-4, IC-82, IC-91, IC-60
    const besides = ['IC-82', entranceRuledBy('HF-14'), 'IC-60']
    const block = ITEMS.filter((one) => one.block === 'Task Group Panel').map((one) => one.row)
    expect(block).toEqual([...head, ...grid, ...besides])
  })
})

describe('T-683 -- the milestone shapes are one item', () => {
  // Spec: IMPS-1155
  it('IMPS-1155: the AR-3 rows and IC-50 are one item, drawn with the first and the last always-shown shape and the IC-50 figure', () => {
    const armed = T109.rows.filter((row) => bare(row.by[ARMING] ?? '') === 'AR-3').map((row) => row.id)
    expect(armed.length, 'premise').toBeGreaterThan(3)
    // Spec: S-216
    const alwaysShown = Number(/\d+/.exec(bare(specTable('T-206').rows.find((one) => one.id === 'S-216')?.cells[1] ?? ''))?.[0] ?? NaN)
    expect(alwaysShown, 'premise: S-216 reads').toBeGreaterThan(1)
    const carrying = ITEMS.filter((one) => one.row === 'IC-50' || armed.includes(one.row) || one.glyphs.includes('IC-50'))
    expect(carrying).toHaveLength(1)
    expect(carrying[0]?.glyphs).toEqual([armed[0], armed[alwaysShown - 1], 'IC-50'])
  })
})
