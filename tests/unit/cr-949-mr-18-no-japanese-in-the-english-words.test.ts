// File: cr-949-mr-18-no-japanese-in-the-english-words.test: MR-18, SCN-526: the English column of every screen dictionary holds no Japanese character, so an English screen shows no Japanese word of GRS (BGQA143 Q1).

import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

const SCREEN_RENDERER = join(__dirname, '..', '..', 'src', 'adapter', 'screen-renderer')

// Why: hiragana, katakana, CJK ideographs, CJK punctuation and the full-width forms; Latin text uses none of them.
const JAPANESE = /[\u3000-\u30ff\u3400-\u9fff\uf900-\ufaff\uff00-\uffef]/u

// Why: labelBreakSegments holds where a Japanese label may break; it has no English column to check.
const NOT_WORDS = new Set(['labelBreakSegments'])

/** @purity pure */
function englishWithJapanese(held: unknown, at: string): readonly string[] {
  if (Array.isArray(held)) return held.flatMap(/** @purity pure */ (one, index) => englishWithJapanese(one, `${at}/${index}`))
  if (held === null || typeof held !== 'object') return []
  const fields = held as Record<string, unknown>
  const own = 'en' in fields && JAPANESE.test(JSON.stringify(fields['en'])) ? [`${at}/en`] : []
  const inner = Object.entries(fields)
    .filter(/** @purity pure */ ([key]) => !NOT_WORDS.has(key))
    .flatMap(/** @purity pure */ ([key, value]) => englishWithJapanese(value, `${at}/${key}`))
  return [...own, ...inner]
}

const DICTIONARIES = readdirSync(SCREEN_RENDERER).filter((name) => name.endsWith('.json'))

describe('MR-18 -- the English words of GRS hold no Japanese', () => {
  // Spec: MR-18, FR-038, SCN-526
  it.each(DICTIONARIES)('%s: no English column holds a Japanese character', (name) => {
    const held: unknown = JSON.parse(readFileSync(join(SCREEN_RENDERER, name), 'utf8'))
    expect(englishWithJapanese(held, name)).toEqual([])
  })

  // Spec: MR-18, RS-140, RS-142, QN-30, IV-4, SCN-529, SCN-531, SCN-537
  // Why: BGQA143 Q7-2 a holds with the condition that the words GRS adds, as (parent row missing), carry no Japanese; these rows are read by name.
  it('the words of RS-140, RS-142, QN-30 and IV-4 that an English screen adds are read by name and hold no Japanese', () => {
    const words = JSON.parse(readFileSync(join(SCREEN_RENDERER, 'display-words.json'), 'utf8')) as Record<string, readonly Record<string, unknown>[]>
    const named = [...(words['reasons'] ?? []), ...(words['questions'] ?? []), ...(words['invariants'] ?? [])].filter(/** @purity pure */ (entry) => ['RS-140', 'RS-142', 'QN-30', 'IV-4'].includes(String(entry['specTableRowId'])))
    expect(named.map(/** @purity pure */ (entry) => entry['specTableRowId']).sort()).toEqual(['IV-4', 'QN-30', 'RS-140', 'RS-142'])
    const english = named.flatMap(/** @purity pure */ (entry) => Object.values(entry).flatMap(/** @purity pure */ (field) => (typeof field === 'object' && field !== null && 'en' in field ? [String((field as { en: unknown }).en)] : [])))
    expect(english).toEqual(expect.arrayContaining(['{childName} (parent row missing)', '• {taskName}']))
    for (const one of english) expect(one).not.toMatch(JAPANESE)
  })

  // Spec: MR-18
  it('premise: the checks read the dictionary and would see a Japanese character in an English column', () => {
    expect(DICTIONARIES).toContain('display-words.json')
    expect(englishWithJapanese({ reasons: [{ text: { ja: '設計', en: 'Design（設計）' } }] }, 'x')).toEqual(['x/reasons/0/text/en'])
  })
})
