// File: t-671-the-legal-row-rule.contract.test: T-671 spec-only case: the Help draws a rule of S-437 px in the S-149 colour between the body and the row of the three legal items (with the version line of IMPS-2011, the rule goes above that line)

import { describe, expect, it } from 'vitest'

import { REPOSITORY_ADDRESS, anchorsTo, drawnHelp, viewOf } from './dfc-3000-help-stage'
import { bare, specTable } from './spec-table'
import { oneByRole, resolved, styleMap, surfaceOf, wire, type FakeElement, type Stage } from '../fixtures/fake-browser'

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

// Why: a built page puts the version line (IMPS-2011) between the body and the row of three, so the rule moves up to it.
function drawnHelpWithVersions(preference: 'light' | 'dark'): { readonly built: Stage; readonly help: FakeElement } {
  const view = viewOf('ja', 'ja', true)
  const modal = view.helpWindow
  if (modal === undefined || modal === null) throw new Error('premise: the help is open')
  const helpLegal = { ...modal.helpLegal, buildVersion: 'GRS 2026-12-12T09:29:01Z', schemaVersion: 'GRS JSON 2026-11-29T06:07:34Z' }
  const built = wire({ preference, hue: 214 }, { 'App Header': 56 })
  surfaceOf(built).showScreenView({ ...view, helpWindow: { ...modal, helpLegal } })
  return { built, help: oneByRole(built.root(), 'Help Window') }
}

describe('IMPS-1087 -- on a built page the rule stands above the version line', () => {
  // Spec: IMPS-1087, IMPS-2011
  it.each([
    ['light', LIGHT_HEADING],
    ['dark', DARK_HEADING],
  ] as const)('%s: the version line is ruled on top with S-437 px of S-149, and the row of three below it is not', (preference, column) => {
    const { built, help } = drawnHelpWithVersions(preference)
    const row = legalRowOf(help)
    const siblings = row.parentNode?.children ?? []
    const line = siblings[siblings.indexOf(row) - 1]
    expect(line?.textContent, 'premise: the version line stands right above the row of three').toContain('2026-12-12T09:29:01Z')
    const [width, kind, ...color] = (styleMap(line!).get('border-top') ?? '').trim().split(/\s+/)
    expect(width).toBe(`${S_437}px`)
    expect(kind).toBe('solid')
    expect(resolved(built, color.join(' '))).toBe(colorOf(S_149?.by[column]))
    expect(styleMap(row).get('border-top') ?? '', 'one rule only, between the body and the top row').toBe('')
    expect(siblings.indexOf(line!), 'the body area stands above the version line').toBeGreaterThan(0)
  })
})
