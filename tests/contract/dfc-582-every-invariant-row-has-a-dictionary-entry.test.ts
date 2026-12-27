// File: dfc-582-every-invariant-row-has-a-dictionary-entry.test: DFC-582: every IV- row of table T-220 has an entry in the dictionary section invariants.

import { readRepoFile } from '../spec-files'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import { specTable } from './spec-table'

const ROOT = process.cwd()
const MANUSCRIPT_PATH = join(ROOT, 'docs', 'spec', '_source', 'display-words.json')
const GENERATED_PATH = join(ROOT, 'src', 'adapter', 'screen-renderer', 'display-words.json')

interface Entry {
  readonly specTableRowId?: unknown
  readonly text?: { readonly ja?: unknown; readonly en?: unknown }
  readonly nextStep?: { readonly ja?: unknown; readonly en?: unknown }
}

const invariantsOf = (path: string): readonly Entry[] => {
  const raw = JSON.parse(readRepoFile(path, 'utf8')) as Record<string, unknown>
  const section = raw['invariants']
  return Array.isArray(section) ? (section as Entry[]) : []
}

const IV_ROWS: readonly string[] = specTable('T-220')
  .rows.map((one) => one.id)
  .filter((id) => id.startsWith('IV-'))

const SHARING: Readonly<Record<string, string>> = (
  JSON.parse(readRepoFile(join(ROOT, 'docs', 'spec', '_source', 'notification-reasons.json'), 'utf8')) as {
    readonly invariantRefusals: { readonly wordsOf?: Record<string, string> }
  }
).invariantRefusals.wordsOf ?? {}

const IV_ROWS_WITH_OWN_WORDS: readonly string[] = IV_ROWS.filter((id) => !(id in SHARING))

// Spec: T-220, IV-21
describe('DFC-582 premise -- table T-220 is read', () => {
  it('table T-220 has IV- rows, including IV-21', () => {
    expect(IV_ROWS.length).toBeGreaterThan(0)
    expect(IV_ROWS).toContain('IV-21')
    expect(new Set(IV_ROWS).size).toBe(IV_ROWS.length)
  })
})

// Spec: T-220, FR-076
describe.each([
  { which: 'the manuscript', path: MANUSCRIPT_PATH },
  { which: 'the generated copy the screen reads', path: GENERATED_PATH },
])('DFC-582 / T-233 closing -- $which holds one invariants entry per T-220 row', ({ path }) => {
  it('has exactly the IV- rows of table T-220 that share no reason words (FR-076, CR-712), each once', () => {
    const ids = invariantsOf(path).map((one) => one.specTableRowId)
    expect([...ids].sort()).toEqual([...IV_ROWS_WITH_OWN_WORDS].sort())
    expect(SHARING['IV-17']).toBe('RS-21')
  })

  it('gives every entry words and a next step in ja and en, possibly empty', () => {
    const entries = invariantsOf(path)
    expect(entries.length).toBe(IV_ROWS_WITH_OWN_WORDS.length)
    for (const one of entries) {
      for (const part of [one.text, one.nextStep]) {
        expect(typeof part?.ja, JSON.stringify(one)).toBe('string')
        expect(typeof part?.en, JSON.stringify(one)).toBe('string')
      }
    }
  })
})
