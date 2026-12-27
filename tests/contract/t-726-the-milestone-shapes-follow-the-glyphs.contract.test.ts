// File: t-726-the-milestone-shapes-follow-the-glyphs.contract.test: Table T-726 (FR-078): figure F-044 may differ from the F-019 glyphs only as LF-18 allows -- a shape drawn otherwise is refused.

import { join } from 'node:path'

import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { copyTree, type TreeCopy } from './t-735-tree-copy'

const SHAPES_FIGURE = join('docs', 'spec', '_assets', 'fig-milestone-shapes.svg')
const GENERATOR = join('tools', 'generate_milestone_shapes.py')
// Trap: a literal path holds text like the row ID form (check 44), so the path is built from its points.
const hexagonPath = (x: number): string =>
  'd="M' + [[0, -1], [x, -0.5], [x, 0.5], [0, 1], [-x, 0.5], [-x, -0.5]].map(([a, b]) => `${a} ${b}`).join(' L') + ' Z"'
const HEXAGON = hexagonPath(0.866)
// Why: narrower on both sides, so it stays centered in the unit square (LF-10) and differs from the glyph only.
const NARROW_HEXAGON = hexagonPath(0.7)

let copy: TreeCopy | null = null
beforeAll(() => {
  copy = copyTree()
}, 120_000)
afterAll(() => copy?.remove())

describe('T-726 -- the chart shapes and the palette glyphs', () => {
  // Spec: IMPS-1324
  it('IMPS-1324: F-044 as written passes against F-019, and a hexagon that is not the glyph hexagon is refused', () => {
    if (copy === null) throw new Error('the tree copy was not made')
    const first = copy.check(GENERATOR)
    expect(first.status, 'premise: F-044 differs from F-019 only as LF-18 allows ' + first.said).toBe(0)
    const figure = copy.read(SHAPES_FIGURE)
    expect(figure, 'premise: the hexagon is drawn as read').toContain(HEXAGON)
    copy.write(SHAPES_FIGURE, figure.replace(HEXAGON, NARROW_HEXAGON))
    const run = copy.check(GENERATOR)
    copy.write(SHAPES_FIGURE, figure)
    expect(run.status).not.toBe(0)
    expect(run.said).toContain('hexagon')
  }, 120_000)
})
