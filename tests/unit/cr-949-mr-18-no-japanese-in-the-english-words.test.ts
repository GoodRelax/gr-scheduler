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

  // Spec: MR-18
  it('premise: the checks read the dictionary and would see a Japanese character in an English column', () => {
    expect(DICTIONARIES).toContain('display-words.json')
    expect(englishWithJapanese({ reasons: [{ text: { ja: '設計', en: 'Design（設計）' } }] }, 'x')).toEqual(['x/reasons/0/text/en'])
  })
})
