// File: cr-984-rows-in-tree-order.test: rowsInTreeOrder keeps every row when two rows share a key (IMPS-2390, EX-61).

import { expect, it } from 'vitest'

import { rowsInTreeOrder } from '../../src/entity/document-model/schedule/schedule'

interface Row {
  readonly id: string
  readonly parent?: string
  readonly rank?: number
}

/** @purity pure */
function orderedRows(rows: readonly Row[]): readonly Row[] {
  return rowsInTreeOrder(rows, (row) => row.id, (row) => row.parent, (row) => row.rank)
}

// Spec: IMPS-2390, EX-61
it('should visit ranked siblings and their descendants once, even with repeated parents and rows', () => {
  const first = { id: 'root', rank: 1 }
  const second = { id: 'root', rank: 2 }
  const child = { id: 'leaf', parent: 'root' }
  const branch = { id: 'branch', parent: 'root', rank: 1 }
  const grandchild = { id: 'tip', parent: 'branch' }
  const orphan = { id: 'orphan', parent: 'missing' }
  const rows = Object.freeze([child, second, orphan, first, grandchild, branch, child])
  expect(orderedRows(rows)).toEqual([first, branch, grandchild, child, child, second, orphan])
})

// Spec: IMPS-2390, EX-61
it('should terminate a cycle reachable through a duplicate key and append disconnected rows in input order', () => {
  const root = { id: 'a' }
  const child = { id: 'b', parent: 'a' }
  const repeated = { id: 'a', parent: 'b' }
  const ring = { id: 'c', parent: 'd' }
  const other = { id: 'd', parent: 'c' }
  const stranded = { id: 'a', parent: 'd' }
  expect(orderedRows([ring, repeated, stranded, other, child, root])).toEqual([root, child, repeated, ring, stranded, other])
})
