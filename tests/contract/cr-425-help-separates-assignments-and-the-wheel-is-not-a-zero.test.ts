// File: cr-425-help-separates-assignments-and-the-wheel-is-not-a-zero.test: CR-425, CR-770: the generated help roster carries the keys alone, the screen spells a chord Ctrl+A and joins two assignments with the dictionary's word, and IC-102 is drawn as figure F-019.

import { readRepoFile } from '../spec-files'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import { assignmentWords, keysWords } from '../../src/adapter/screen-renderer/tooltips'
import { specTable, unbroken } from './spec-table'

const ROOT = process.cwd()
const REQUIREMENTS = unbroken(readRepoFile(join(ROOT, 'docs', 'spec', '01-04-requirements.md'), 'utf8'))

const FR_036_THE_SEPARATOR =
  '1 つの項目に割当が 2 つ以上あるとき、`GRS` は、割当と割当のあいだに、辞書（`FR-038`）の `keyNotation` の `alternative` の語を置いて並べること'
// Spec: IMPS-1174
const FR_036_THE_CELL_SEPARATOR =
  '表 T-036 と 表 T-255 の `割当` の欄は、1 つの欄に 2 つ以上の割当を持つとき、欄の中では `／`（全角の斜線）の前後に半角の空白を 1 つずつ置いて並べる。`GRS` は、画面では、1 つの欄の 2 つ以上の割当を `alternative` の語で並べること'
const FR_036_THE_KEY_SPELLING =
  '表 T-036 と 表 T-255 の `割当` の欄は、キーを 1 つずつコードの印で囲み、＋ で繋ぐ形（例: `Ctrl` ＋ `Shift` ＋ `0`）にそろえている'
const FR_036_THE_SCREEN_CHORD =
  '`GRS` は、画面（ヘルプとツールチップ）では、1 つの割当のキーを半角の `+` で、前後に空白を置かずに繋ぐこと（例: `Ctrl+Shift+0`）'
const FR_036_THE_PLUS_KEY =
  'キーそのものが `+` のとき、`GRS` は `+` のキーを辞書の `keyNotation` の `plusKey` の語で書くこと'
const FR_036_THE_PRESS_CHORD = '`GRS` は、マウス操作の語の中のキーも、同じ綴り（例: `Ctrl+ドラッグ`）とすること'
const FR_036_THE_WHEEL_IS_NOT_A_LETTER = '`GRS` は、`IC-102` の図形を、数字や英字と読み違える形にしないこと'

describe('CR-425, CR-770 -- the manuscript these cases are driven by', () => {
  it.each([
    FR_036_THE_SEPARATOR,
    FR_036_THE_CELL_SEPARATOR,
    FR_036_THE_KEY_SPELLING,
    FR_036_THE_SCREEN_CHORD,
    FR_036_THE_PLUS_KEY,
    FR_036_THE_PRESS_CHORD,
    FR_036_THE_WHEEL_IS_NOT_A_LETTER,
  ])('still says it, word for word: %s', (clause) => {
    expect(REQUIREMENTS).toContain(clause)
  })
})

const H_KEYS = String.fromCodePoint(0x5272, 0x5f53)
const H_ENTRANCE = String.fromCodePoint(0x5165, 0x53e3)
const SLASH = '／'
const FULL_WIDTH_PLUS = '＋'

// Spec: FR-036, T-036, T-255
const assignmentsIn = (cell: string): readonly (readonly string[])[] =>
  cell
    .split(SLASH)
    .map((one) => [...one.matchAll(/`([^`]+)`/g)].map((span) => {
      const key = span[1] ?? ''
      return key === 'Ctrl' ? '{primaryModifier}' : key === 'Alt' ? '{alternateModifier}' : key
    }))
    .filter((keys) => keys.length > 0)

interface RosterEntry {
  readonly kind: string
  readonly table: string
  readonly row: string
  readonly keys: readonly (readonly string[])[] | null
  readonly press: string | null
  readonly glyphs: readonly string[]
}

const ROSTER = JSON.parse(
  readRepoFile(join(ROOT, 'src', 'adapter', 'screen-renderer', 'help-roster.json'), 'utf8'),
) as { readonly entries: readonly RosterEntry[] }

interface Words {
  readonly ja: string
  readonly en: string
}

const DICTIONARY = JSON.parse(
  readRepoFile(join(ROOT, 'src', 'adapter', 'screen-renderer', 'display-words.json'), 'utf8'),
) as {
  readonly keyNotation: readonly { readonly part: string; readonly text: Words }[]
  readonly assignments: readonly { readonly specTableRowId: string; readonly press: Words }[]
}

const notation = (part: string): Words => {
  const found = DICTIONARY.keyNotation.find((one) => one.part === part)
  if (found === undefined) throw new Error(`display-words.json holds no keyNotation ${part}`)
  return found.text
}

const T_036 = specTable('T-036')
const T_255 = specTable('T-255')

const keyCellsOfTable = (table: typeof T_036): readonly { readonly row: string; readonly entrance: string; readonly cell: string }[] =>
  table.rows
    .map((row) => ({ row: row.id, entrance: row.by[H_ENTRANCE] ?? '', cell: row.by[H_KEYS] ?? '' }))
    .filter((one) => assignmentsIn(one.cell).length > 0)

describe(`FR-036 (MUST) -- the roster carries each key cell's keys and no join: ${FR_036_THE_KEY_SPELLING}`, () => {
  // Spec: IMPS-1177
  it.each(keyCellsOfTable(T_036).map((one) => [one.row, one] as const))('T-036 %s', (_row, one) => {
    const byTableRow = ROSTER.entries.find((entry) => entry.kind === 'item' && entry.table === 'T-036' && entry.row === one.row)
    const icon = /IC-\d+/.exec(one.entrance)?.[0]
    const byIcon =
      icon === undefined ? undefined : ROSTER.entries.find((entry) => entry.kind === 'item' && entry.row === icon && entry.keys !== null)
    const entry = byTableRow ?? byIcon
    if (entry === undefined) return
    expect(entry.keys, `${one.row}: ${FR_036_THE_CELL_SEPARATOR}`).toEqual(assignmentsIn(one.cell))
  })

  it.each(keyCellsOfTable(T_255).map((one) => [one.row, one] as const))('T-255 %s', (_row, one) => {
    const entry = ROSTER.entries.find((found) => found.kind === 'item' && found.table === 'T-255' && found.row === one.row)
    expect(entry, `premise: the roster lists ${one.row}`).toBeDefined()
    expect(entry!.keys, `${one.row}: ${FR_036_THE_CELL_SEPARATOR}`).toEqual(assignmentsIn(one.cell))
  })

  it('leaves no join inside a roster key: every key is one key name', () => {
    const joined = ROSTER.entries
      .flatMap((entry) => (entry.keys ?? []).flat().map((key) => `${entry.row}: ${key}`))
      .filter((one) => one.includes(FULL_WIDTH_PLUS) || one.includes(SLASH) || /\S \S/.test(one.split(': ')[1] ?? ''))
    expect(joined, FR_036_THE_SCREEN_CHORD).toEqual([])
  })
})

describe(`FR-036 (MUST) -- the screen spells a chord Ctrl+A and joins with the dictionary's word: ${FR_036_THE_SCREEN_CHORD}`, () => {
  const IC_6 = ROSTER.entries.find((found) => found.kind === 'item' && found.row === 'IC-6')

  it.each(['ja', 'en'] as const)(`joins the two assignments of SK-7 on IC-6 with the %s word: ${FR_036_THE_SEPARATOR}`, (language) => {
    expect(IC_6, 'premise: the roster lists IC-6').toBeDefined()
    expect(keysWords(IC_6!.keys, language, 'Control'), FR_036_THE_SEPARATOR).toBe(
      `Ctrl+Y${notation('alternative')[language]}Ctrl+Shift+Z`,
    )
  })

  it('spells the alternative join as the user ruled it: a spaced full-width slash in ja, "or" in en (JDG-2248)', () => {
    expect(notation('alternative')).toEqual({ ja: ` ${SLASH} `, en: ' or ' })
  })

  // Spec: IMPS-1179
  it.each(['ja', 'en'] as const)(`writes the plus key with the %s word: ${FR_036_THE_PLUS_KEY}`, (language) => {
    const plus = ROSTER.entries.find((found) => found.kind === 'item' && (found.keys ?? []).some((chord) => chord.includes('+')))
    expect(plus, 'premise: a roster item holds the plus key').toBeDefined()
    const written = keysWords(plus!.keys, language, 'Control') ?? ''
    expect(written, FR_036_THE_PLUS_KEY).toContain(`+${notation('plusKey')[language]}`)
    expect(written, FR_036_THE_PLUS_KEY).not.toMatch(/\+\+/)
  })

  it.each(['ja', 'en'] as const)('joins the keys and the pointer press with the same %s word (EZ-2)', (language) => {
    expect(assignmentWords('Ctrl+S', 'Ctrl+{IC-102}', language)).toBe(`Ctrl+S${notation('alternative')[language]}Ctrl+{IC-102}`)
    expect(assignmentWords(null, null, language)).toBeNull()
  })

  it(`spells every chord inside a pointer press the same way: ${FR_036_THE_PRESS_CHORD}`, () => {
    const spaced = DICTIONARY.assignments
      .flatMap((one) => [`${one.specTableRowId} ja: ${one.press.ja}`, `${one.specTableRowId} en: ${one.press.en}`])
      .filter((one) => one.includes(FULL_WIDTH_PLUS) || / \+ /.test(one))
    expect(spaced, FR_036_THE_PRESS_CHORD).toEqual([])
  })
})

interface GlyphElement {
  readonly tag: string
  readonly attributes: readonly { readonly name: string; readonly value: string }[]
}

const GLYPHS = JSON.parse(
  readRepoFile(join(ROOT, 'src', 'framework', 'dom-screen-surface', 'icon-glyphs.json'), 'utf8'),
) as { readonly glyphs: readonly { readonly specTableRowId: string; readonly elements: readonly GlyphElement[] }[] }

const FIGURE = readRepoFile(join(ROOT, 'docs', 'spec', '_assets', 'fig-icons.svg'), 'utf8')

// Spec: F-019, IC-102
const figureElementsOf = (specTableRowId: string): readonly GlyphElement[] => {
  const label = FIGURE.indexOf(`>${specTableRowId}</text>`)
  if (label < 0) throw new Error(`figure F-019 has no label ${specTableRowId}`)
  const groupOpen = FIGURE.lastIndexOf('<g ', label)
  const groupClose = FIGURE.indexOf('</g>', groupOpen)
  if (groupOpen < 0 || groupClose > label) throw new Error(`figure F-019 has no group before ${specTableRowId}`)
  const body = FIGURE.slice(groupOpen, groupClose)
  return [...body.matchAll(/<(rect|path|circle|line|polyline|polygon|ellipse)\b([^>]*)\/?>/g)].map((match) => ({
    tag: match[1]!,
    attributes: [...(match[2] ?? '').matchAll(/([\w-]+)="([^"]*)"/g)].map((one) => ({ name: one[1]!, value: one[2]! })),
  }))
}

const geometryOf = (element: GlyphElement): string =>
  `${element.tag}(${element.attributes
    .filter((one) => one.name !== 'class' && one.name !== 'style')
    .map((one) => `${one.name}=${one.value}`)
    .join(',')})`

describe(`FR-036 (MUST NOT) -- ${FR_036_THE_WHEEL_IS_NOT_A_LETTER}`, () => {
  const figure = figureElementsOf('IC-102')
  const generated = GLYPHS.glyphs.find((one) => one.specTableRowId === 'IC-102')?.elements ?? []

  it('premise: figure F-019 draws IC-102 as a mouse body, a filled wheel and a two-headed arrow', () => {
    expect(figure.filter((one) => one.tag === 'rect')).toHaveLength(2)
    expect(figure.filter((one) => one.tag === 'path').length).toBeGreaterThanOrEqual(3)
  })

  it(`generates the IC-102 glyph element for element from figure F-019: ${FR_036_THE_WHEEL_IS_NOT_A_LETTER}`, () => {
    expect(generated.map(geometryOf), FR_036_THE_WHEEL_IS_NOT_A_LETTER).toEqual(figure.map(geometryOf))
  })

  it('fills the wheel, so the glyph is not one outline with a stroke in it', () => {
    const filled = generated.filter((one) => {
      const style = one.attributes.find((attribute) => attribute.name === 'style')?.value ?? ''
      return !/fill:\s*none/.test(style)
    })
    expect(filled.length, FR_036_THE_WHEEL_IS_NOT_A_LETTER).toBeGreaterThanOrEqual(1)
  })

  it('stands wider than a single tall outline: the arrow reaches right of the body', () => {
    const xs = generated.flatMap((one) => {
      const x = Number(one.attributes.find((attribute) => attribute.name === 'x')?.value ?? Number.NaN)
      const width = Number(one.attributes.find((attribute) => attribute.name === 'width')?.value ?? Number.NaN)
      const d = one.attributes.find((attribute) => attribute.name === 'd')?.value ?? ''
      const fromPath = [...d.matchAll(/[ML]\s*(-?\d+(?:\.\d+)?)/g)].map((match) => Number(match[1]))
      return [...(Number.isFinite(x) ? [x, x + width] : []), ...fromPath]
    })
    expect(Math.max(...xs) - Math.min(...xs), FR_036_THE_WHEEL_IS_NOT_A_LETTER).toBeGreaterThan(14)
  })
})

describe('CR-425 section 9 -- what the change request leaves open', () => {
  it.skip('the new IC-102 look is compared with the real thing -- open: CR-425 question 1 (T-026 RC-13)', () => {})
})
