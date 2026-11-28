// The drawn ratio of FR-039 and the two thirds of S-235, read from the manuscript.

import { bare, bareAll, specTable } from '../contract/spec-table'

const TYPE_COLUMN = String.fromCharCode(0x578b)
const DEFAULT_COLUMN = String.fromCharCode(0x65e2, 0x5b9a)

const rowOf = (table: string, id: string) => {
  const found = specTable(table).rows.find((one) => one.id === id)
  if (found === undefined) throw new Error(`table ${table} has no row ${id}`)
  return found
}

const numberIn = (cell: string): number => {
  const found = /-?\d+(?:\.\d+)?/.exec(cell.replace(/`/g, ''))
  const value = Number(found?.[0] ?? '')
  if (!Number.isFinite(value)) throw new Error(`no number in ${JSON.stringify(cell)}`)
  return value
}

// Spec: T-206
export const S_236 = numberIn(bare(rowOf('T-206', 'S-236').by[DEFAULT_COLUMN] ?? ''))

// Spec: T-206
export const S_235 = numberIn(bare(rowOf('T-206', 'S-235').by[DEFAULT_COLUMN] ?? ''))

// Spec: T-202
export const DISPLAY_SCALE_STEPS: readonly number[] = bareAll(
  rowOf('T-202', 'S-234').by[TYPE_COLUMN] ?? '',
).map(Number)

// Spec: T-202
export const DEFAULT_DISPLAY_SCALE = numberIn(bare(rowOf('T-202', 'S-234').by[DEFAULT_COLUMN] ?? ''))

// Spec: FR-039
// Why: beta S-234 is the ratio itself (displayScaleRatio, 1 is the plain size), no longer a percent, so it multiplies S-236 as it is.
/** @purity pure */
export function displayRatioAt(displayScaleRatio: number): number {
  return displayScaleRatio * S_236
}

// Spec: FR-039
export const DEFAULT_DISPLAY_RATIO = displayRatioAt(DEFAULT_DISPLAY_SCALE)
