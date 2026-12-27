// File: dfc-3740-a-refused-browser-store-is-told.test: DFC-3740: a browser that refuses a value kept outside the document is told with RS-92 (IO-5, table T-233).

import { readRepoFile } from '../spec-files'
import { join } from 'node:path'

import { afterEach, describe, expect, it } from 'vitest'

import { writeBrowserStored } from '../../src/framework/single-html-shell/browser-stored-values'
import { bare, specTable, unbroken } from '../contract/spec-table'

const REFUSED_REASON = 'RS-92'

const IO_5_TELLS_THE_REFUSAL = unbroken(
  'ブラウザーが値を置くのを断ったとき、`GRS` は、その値をいま開いている間だけ使い、表 T-233 の `RS-92` で告げること',
)

const REQUIREMENTS = unbroken(readRepoFile(join(process.cwd(), 'docs', 'spec', '01-04-requirements.md'), 'utf8'))

const WORDS = JSON.parse(readRepoFile(join(process.cwd(), 'docs', 'spec', '_source', 'display-words.json'), 'utf8')) as {
  readonly reasons: readonly {
    readonly specTableRowId: string
    readonly text: { readonly ja: string; readonly en: string }
    readonly nextStep?: { readonly ja: string; readonly en: string }
  }[]
}

const SAVED = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')

/** @purity non-pure */
function installStorage(setItem: (key: string, value: string) => void): void {
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { setItem } })
}

afterEach(() => {
  if (SAVED === undefined) Reflect.deleteProperty(globalThis, 'localStorage')
  else Object.defineProperty(globalThis, 'localStorage', SAVED)
})

// Spec: IO-5, RS-92
describe('DFC-3740 -- a refused browser store is told, a kept one is not', () => {
  it('IO-5 says the refusal is told with RS-92', () => {
    expect(REQUIREMENTS).toContain(IO_5_TELLS_THE_REFUSAL)
  })

  it('RS-92 tells it after the work is accepted (NT-5) and leaves by itself', () => {
    const row = specTable('T-233').rows.find((one) => one.id === REFUSED_REASON)
    expect(bare(row?.by['作法'] ?? '')).toBe('NT-5')
    expect(row?.cells.join(' ')).toContain('`IO-5`')
  })

  it('the dictionary holds words and a next step for RS-92 in both languages', () => {
    const words = WORDS.reasons.find((one) => one.specTableRowId === REFUSED_REASON)
    expect(words?.text.ja ?? '').not.toBe('')
    expect(words?.text.en ?? '').not.toBe('')
    expect(words?.nextStep?.ja ?? '').not.toBe('')
    expect(words?.nextStep?.en ?? '').not.toBe('')
  })

  it('a host that throws on the write calls the teller once', () => {
    installStorage(() => {
      throw new DOMException('quota', 'QuotaExceededError')
    })
    let told = 0
    writeBrowserStored('S-99', 'ja', () => {
      told += 1
    })
    expect(told).toBe(1)
  })

  it('a host that keeps the value calls no teller', () => {
    const kept = new Map<string, string>()
    installStorage((key, value) => {
      kept.set(key, value)
    })
    let told = 0
    writeBrowserStored('S-99b', 'true', () => {
      told += 1
    })
    expect(told).toBe(0)
    expect([...kept.values()]).toEqual(['true'])
  })
})
