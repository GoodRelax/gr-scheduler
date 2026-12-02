// T-671 spec-only case: the Help draws a rule of S-437 px in the S-149 colour between the body and the row of the three legal items

import { describe, expect, it } from 'vitest'

import { REPOSITORY_ADDRESS, anchorsTo, drawnHelp } from './dfc-3000-help-stage'
import { bare, specTable } from './spec-table'
import { resolved, styleMap, type FakeElement } from '../fixtures/fake-browser'

// Why: the table headings, kept ASCII in the source.
const DEFAULT_HEADING = String.fromCodePoint(0x65e2, 0x5b9a)
const LIGHT_HEADING = String.fromCodePoint(0x660e, 0x308b, 0x3044, 0x30c6, 0x30fc, 0x30de)
const DARK_HEADING = String.fromCodePoint(0x6697, 0x3044, 0x30c6, 0x30fc, 0x30de)
// Why: drawnHelp wires the theme hue 214, the H the S-149 cells leave open.
const HUE = '214'
const S_437 = /\d+(?:\.\d+)?/.exec(bare(specTable('T-206').rows.find((one) => one.id === 'S-437')?.by[DEFAULT_HEADING] ?? ''))?.[0]
const S_149 = specTable('T-236').rows.find((one) => one.id === 'S-149')
const colorOf = (cell: string | undefined): string => bare(cell ?? '').replace('H', HUE).replace(/\s+/g, '').toLowerCase()

function legalRowOf(help: FakeElement): FakeElement {
  const anchors = anchorsTo(help, REPOSITORY_ADDRESS)
  expect(anchors, 'premise: one copyright link').toHaveLength(1)
  for (let at: FakeElement | null = anchors[0]!; at !== null && at !== help; at = at.parentNode) {
    if (at.children.length === 3) return at
  }
  throw new Error('no row of three items holds the copyright link')
}

describe('IMPS-1087 -- the rule above the row of three', () => {
  // Spec: IMPS-1087
  it.each([
    ['light', LIGHT_HEADING],
    ['dark', DARK_HEADING],
  ] as const)('%s: the row of three is ruled on top with S-437 px of S-149, and the body stands above it', (preference, column) => {
    const { built, help } = drawnHelp('ja', preference)
    const row = legalRowOf(help)
    const [width, kind, ...color] = (styleMap(row).get('border-top') ?? '').trim().split(/\s+/)
    expect(width).toBe(`${S_437}px`)
    expect(kind).toBe('solid')
    expect(resolved(built, color.join(' '))).toBe(colorOf(S_149?.by[column]))
    const siblings = row.parentNode?.children ?? []
    expect(siblings.indexOf(row), 'the body area stands above the row').toBeGreaterThan(0)
  })
})
