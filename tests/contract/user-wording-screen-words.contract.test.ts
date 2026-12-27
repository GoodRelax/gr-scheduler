// File: user-wording-screen-words.contract.test: Rule-driven contract: no screen word holds a bare avoid word of a user-wording row that applies to screen-words, checked by its stem.

import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { describe, expect, it } from 'vitest'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
const readJson = (relative: string): unknown => JSON.parse(readFileSync(join(ROOT, relative), 'utf8'))

type WordingRow = { id: string; avoidJa: string[]; avoidEn: string[]; appliesTo: string[] }
const WORDING = readJson('docs/development-rules/user-wording.json') as { rows: WordingRow[] }
const SCREEN_ROWS = WORDING.rows.filter((row) => row.appliesTo.includes('screen-words'))

const textsIn = (node: unknown, language: 'ja' | 'en', found: string[] = []): string[] => {
  if (Array.isArray(node)) {
    for (const one of node) textsIn(one, language, found)
  } else if (node !== null && typeof node === 'object') {
    for (const [key, value] of Object.entries(node)) {
      if (key === language && typeof value === 'string') found.push(value)
      else textsIn(value, language, found)
    }
  }
  return found
}
const WORDS = readJson('docs/spec/_source/display-words.json')
const JA_TEXTS = textsIn(WORDS, 'ja')
const EN_TEXTS = textsIn(WORDS, 'en')

const isBare = (word: string): boolean => !/[（(]/.test(word)
const jaStem = (word: string): string => word.replace(/[ぁ-ん]$/, '')

describe('user wording rows that apply to screen-words keep their avoided words off the screen', () => {
  it('at least the drag and drop rows apply to screen-words', () => {
    expect(SCREEN_ROWS.map((row) => row.id)).toEqual(expect.arrayContaining(['UW-19', 'UW-20']))
    expect(JA_TEXTS.length).toBeGreaterThan(100)
  })

  for (const row of SCREEN_ROWS) {
    for (const word of row.avoidJa.filter(isBare)) {
      it(`${row.id}: no Japanese screen word contains ${word}`, () => {
        expect(JA_TEXTS.filter((text) => text.includes(jaStem(word)))).toEqual([])
      })
    }
    for (const word of row.avoidEn.filter(isBare)) {
      it(`${row.id}: no English screen word contains ${word}`, () => {
        const pattern = new RegExp(`\\b${word}`, 'i')
        expect(EN_TEXTS.filter((text) => pattern.test(text))).toEqual([])
      })
    }
  }
})

// Spec: UW-19, UW-20
