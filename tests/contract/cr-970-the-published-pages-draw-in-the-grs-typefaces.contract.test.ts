// File: cr-970-the-published-pages-draw-in-the-grs-typefaces.contract.test: CR-970: the published pages draw their text in the S-246 typeface list, as the GRS screen does.

import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

import { specTable } from './spec-table'

const row = specTable('T-206').rows.find((one) => one.id === 'S-246')
const TYPEFACES = (row?.by['既定'] ?? '').replace(/`/g, '')

const familiesOf = (page: string): string[] =>
  [...readFileSync(join(process.cwd(), page), 'utf8').matchAll(/font-family:\s*([^;}]+)[;}]/g)].map((one) => (one[1] ?? '').trim())

describe('CR-970 -- Japanese text is drawn in a Japanese typeface', () => {
  // Spec: S-246
  it('S-246 names the five added faces just before sans-serif', () => {
    expect(TYPEFACES).toMatch(/"BIZ UDPGothic", "Hiragino Sans", "Noto Sans JP", "Noto Sans CJK JP", "IPAexGothic", "IPAGothic", sans-serif$/)
  })

  // Spec: S-246
  it.each(['docs/about/index.html', 'docs/download/index.html', 'docs/grs-json-converter/index.html'])('%s draws its body in the S-246 list', (page) => {
    expect(familiesOf(page)[0]).toBe(TYPEFACES)
  })

  // Spec: S-246
  // Why: the code samples of the download page hold Japanese comments, which the monospace faces do not draw.
  it('the code samples of the download page fall back to the S-246 list', () => {
    expect(familiesOf('docs/download/index.html').find((one) => one.startsWith('ui-monospace'))).toMatch(new RegExp(`monospace, ${TYPEFACES}$`))
  })
})
