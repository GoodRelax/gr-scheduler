// File: cr-768-t-024-holds-the-media-type-and-the-offered-column.contract.test: CR-768 spec-only cases: table T-024 holds the media type handed to the save chooser, the offered-on-IC-2 column and row IO-8; FR-096 and RW-7 read them.

import { describe, expect, it } from 'vitest'

import {
  DIRECTION_HEADING,
  EXTENSION_HEADING,
  MEDIA_TYPE_HEADING,
  NOT_OFFERED_WORD,
  OFFERED_HEADING,
  OFFERED_WORD,
  REQUIREMENTS,
  extensionOf,
  fileRows,
  formatRows,
  mediaTypeOf,
  offeredRows,
  requirementText,
  rowOf,
} from './cr-768-table-t-024'
import { specTable } from './spec-table'

const FR_096_MEDIA_TYPE_FROM_TABLE =
  '宿主に「選んだ行の拡張子の形式である」ことを伝える手立てがある場合、`GRS` は、表 T-024 の「保存の選択面に渡す媒体の型」の欄の値で伝えること。'
const FR_096_NO_COPY_OF_MEDIA_TYPE = '⚠️ 媒体の型は本要求と子の要求（`FR-362`・`FR-363`）に書き写さない —— 拡張子と同じく、正は 表 T-024 ただ 1 か所である。'
const FR_096_MEDIA_TYPE_IS_OURS =
  '⭐ 媒体の型は `GRS` が決める値である —— 宿主がよく知る型を渡すと、宿主はその型に結び付いたほかの拡張子まで選択面に並べる（利用者が `.html` だけと定めた）ので、`.svg`・`.html`・`.md` には `GRS` の `x-` の型を渡す。'
// Spec: IMPS-1033
const FR_096_CHOOSES_BY_THE_COLUMN =
  '作成者がエクスポートを選んだとき、`GRS` は、表 T-024 の「`IC-2` に出す」の欄が「出す」の形式から作成者に形式を選ばせること。'
const FR_096_NO_CLIPBOARD =
  '`GRS` は、`IO-6`（クリップボード）を、エクスポートの選択面に出さないこと。'
const FR_096_OLD_BAN = '媒体型を、本書のどの表にも持たせてはならない'
const FR_096_OLD_PLACE = '持ち場は `05-07-design.md` の Framework 層とすること（MUST）'
const FR_096_OLD_CHOICE = '表 T-024 のうちエクスポートの方向を持ち、ファイルとして出る形式'

const T_024_MEDIA_NOTE = '⭐ **媒体の型の欄も、ファイルとして出る行がすべて持つ** —— `FR-096` が保存の選択面に渡す値の正が本表である。'
const T_024_OFFERED_NOTE = '⭐ **「`IC-2` に出す」の欄は、`FR-096` の選択面に並ぶ行を決める**'
// Why: CR-827 added this note when IO-10 came to share .json with IO-2.
const T_024_SHARED_EXTENSION_NOTE = '`GRS` は、表 T-024 で拡張子を分け合う行に、同じ媒体の型を持たせること。'

const RW_7_EXTENSION_FROM_IO_8 = '`GRS` は、提案する名を、文書名を `FR-096` の 表 T-352 で整えた名 ＋ 「_」 ＋ `delay-diagnostics` ＋ 「_」 ＋ 基準日（yyyy-mm-dd）＋ 表 T-024 の `IO-8` の拡張子とすること。'
const RW_7_ENDS_AND_MEDIA_TYPE =
  '`GRS` は、書いた名前が 表 T-024 の `IO-8` の拡張子で終わることを保証すること。`GRS` は、保存の選択面に、表 T-024 の `IO-8` の行の媒体の型を渡すこと（`FR-096` の拡張子と媒体の型の定めと同じ）。'
const SX_2_BY_THE_COLUMN = '表 T-024 のうち「`IC-2` に出す」の欄が「出す」の、`IO-2` 以外の形式（`IC-2` で選んで書いたとき）'

const MEDIA_TYPE_SHAPE = /^[a-z]+\/[a-z0-9.+-]+$/
const PRODUCT_OWN_TYPE = /^[a-z]+\/x-[-a-z0-9]+$/

// Spec: IMPS-1033, IMPS-1035, IMPS-1037, T-024, RW-7, SX-2
describe('CR-768 -- the manuscript these cases read', () => {
  it('FR-096 chooses by the offered column, tells the host the table media type and forbids copying it', () => {
    for (const clause of [
      FR_096_CHOOSES_BY_THE_COLUMN,
      FR_096_MEDIA_TYPE_FROM_TABLE,
      FR_096_MEDIA_TYPE_IS_OURS,
      FR_096_NO_COPY_OF_MEDIA_TYPE,
      FR_096_NO_CLIPBOARD,
    ]) {
      expect(REQUIREMENTS, clause).toContain(clause)
    }
  })

  it('the old FR-096 ban on a media type in any table, its place in the Framework layer and its old choice are gone', () => {
    const text = requirementText('FR-096')
    for (const gone of [FR_096_OLD_BAN, FR_096_OLD_PLACE, FR_096_OLD_CHOICE]) {
      expect(text, gone).not.toContain(gone)
    }
  })

  it('T-024 says in a note that the media type column and the offered column are the sources', () => {
    expect(REQUIREMENTS).toContain(T_024_MEDIA_NOTE)
    expect(REQUIREMENTS).toContain(T_024_OFFERED_NOTE)
    expect(REQUIREMENTS).toContain(T_024_SHARED_EXTENSION_NOTE)
  })

  it('RW-7 and SX-2 read their extension and their set from table T-024', () => {
    const rw7 = specTable('T-346').rows.find((one) => one.id === 'RW-7')?.cells.join(' ') ?? ''
    expect(rw7).toContain(RW_7_EXTENSION_FROM_IO_8)
    expect(rw7).toContain(RW_7_ENDS_AND_MEDIA_TYPE)
    expect(rw7).not.toContain('「.md」')
    const sx2 = specTable('T-340').rows.find((one) => one.id === 'SX-2')?.cells.join(' ') ?? ''
    expect(sx2).toContain(SX_2_BY_THE_COLUMN)
  })
})

// Spec: T-024, IO-1, IO-10, IO-8, IO-4, IO-9, IO-5
describe('CR-768 -- table T-024 carries the two new columns', () => {
  it('has nine columns, the media type and the offered column after the extension', () => {
    expect(specTable('T-024').headings).toEqual([
      '行 ID',
      '形式',
      '方向',
      EXTENSION_HEADING,
      MEDIA_TYPE_HEADING,
      OFFERED_HEADING,
      '先頭の非空白 1 文字',
      '用途',
      '備考',
      'traces',
    ])
  })

  // Why: CR-827 added IO-10 (the GRS JSON schema) after IO-9 and before IO-5.
  it('holds IO-1 to IO-10 and no other row, IO-8 stands right after IO-4, IO-9 right after IO-8 and IO-10 between IO-9 and IO-5', () => {
    const ids = formatRows().map((one) => one.id)
    expect([...ids].sort()).toEqual(['IO-1', 'IO-10', 'IO-2', 'IO-3', 'IO-4', 'IO-5', 'IO-6', 'IO-7', 'IO-8', 'IO-9'])
    expect(ids.indexOf('IO-8')).toBe(ids.indexOf('IO-4') + 1)
    expect(ids.indexOf('IO-9')).toBe(ids.indexOf('IO-8') + 1)
    expect(ids.indexOf('IO-10')).toBe(ids.indexOf('IO-9') + 1)
    expect(ids.indexOf('IO-5')).toBe(ids.indexOf('IO-10') + 1)
  })

  it('the offered column says 出す or 出さない in every row and nothing else', () => {
    for (const row of formatRows()) {
      expect([OFFERED_WORD, NOT_OFFERED_WORD], row.id).toContain(row.offered)
    }
  })
})

// Spec: IO-8, IC-2, IC-140, T-024
describe('CR-768 -- IO-8, the Markdown row for the Delay Diagnosis Report', () => {
  it('is a Markdown format that only goes out, with the extension .md and the media type text/x-grs-markdown', () => {
    const row = rowOf('IO-8')
    expect(specTable('T-024').rows.find((one) => one.id === 'IO-8')?.by['形式']).toBe('Markdown')
    expect(row.direction).toBe('エクスポートのみ')
    expect(row.extension).toBe('.md')
    expect(row.mediaType).toBe('text/x-grs-markdown')
  })

  it('is not offered on IC-2, because its entrance is IC-140 and it carries a report, not a document', () => {
    expect(rowOf('IO-8').offered).toBe(NOT_OFFERED_WORD)
    const note = specTable('T-024').rows.find((one) => one.id === 'IO-8')?.by['備考'] ?? ''
    expect(note).toContain('`IC-140`')
    expect(note).toContain('`RW-7`')
  })
})

// Spec: T-024, FR-096, IO-1, IO-2, IO-3, IO-4, IO-7, IO-8, IO-9, IO-10, IC-2, IO-5, IO-6
describe('CR-768 -- every row of table T-024 against the rules its notes and FR-096 give', () => {
  it('a row that comes out as a file carries a media type of the type/subtype shape; a row that does not carries none', () => {
    for (const row of formatRows()) {
      if (row.extension === null) expect(row.mediaType, `${row.id}: not a file, so no media type`).toBeNull()
      else expect(row.mediaType ?? '', `${row.id}: a file carries a media type`).toMatch(MEDIA_TYPE_SHAPE)
    }
  })

  // Why: CR-827 IO-10 carries the schema as a .json file, so it goes out as a file too.
  it('exactly the rows that go out as a file are IO-1, IO-2, IO-3, IO-4, IO-7, IO-8, IO-9 and IO-10', () => {
    expect(fileRows().map((one) => one.id).sort()).toEqual(['IO-1', 'IO-10', 'IO-2', 'IO-3', 'IO-4', 'IO-7', 'IO-8', 'IO-9'])
  })

  // Why: CR-827 replaced "never share" with the note's MUST: rows sharing an extension carry the same media type.
  it(`"${T_024_SHARED_EXTENSION_NOTE}" -- an extension maps to one media type, and IO-10 shares .json and its type with IO-2`, () => {
    const typesOf = new Map<string | null, Set<string | null>>()
    for (const row of fileRows()) typesOf.set(row.extension, (typesOf.get(row.extension) ?? new Set()).add(row.mediaType))
    for (const [extension, types] of typesOf) expect([...types], `${extension}: one media type`).toHaveLength(1)
    expect(extensionOf('IO-10')).toBe(extensionOf('IO-2'))
    expect(mediaTypeOf('IO-10')).toBe(mediaTypeOf('IO-2'))
  })

  // Why: CR-827 note -- rows taken in still differ in extension, so the extension and first-character pair names one row.
  it('the rows taken in never share an extension; IO-10 is not taken in and is not offered on IC-2', () => {
    const takenIn = fileRows().filter((one) => one.direction.includes('インポート'))
    const extensions = takenIn.map((one) => one.extension)
    expect(new Set(extensions).size).toBe(extensions.length)
    expect(rowOf('IO-10').direction).toBe('エクスポートのみ')
    expect(rowOf('IO-10').offered).toBe(NOT_OFFERED_WORD)
  })

  it('.svg, .html and .md carry the product own x- type; .json, .xml and .png carry a registered one', () => {
    for (const id of ['IO-3', 'IO-7', 'IO-8']) {
      expect(extensionOf(id), id).toMatch(/^\.(svg|html|md)$/)
      expect(mediaTypeOf(id), `${id}: ${FR_096_MEDIA_TYPE_IS_OURS}`).toMatch(PRODUCT_OWN_TYPE)
    }
    for (const id of ['IO-1', 'IO-2', 'IO-4']) {
      expect(mediaTypeOf(id), id).not.toMatch(PRODUCT_OWN_TYPE)
    }
  })

  it('an offered row is a file that goes out: it has an extension and a media type, and its direction includes エクスポート', () => {
    for (const row of offeredRows()) {
      expect(row.extension, row.id).not.toBeNull()
      expect(row.mediaType, row.id).not.toBeNull()
      expect(row.direction, row.id).toContain('エクスポート')
    }
  })

  it('the offered rows are IO-2, IO-1, IO-7, IO-3 and IO-4, in that order', () => {
    expect(offeredRows().map((one) => one.id)).toEqual(['IO-2', 'IO-1', 'IO-7', 'IO-3', 'IO-4'])
  })

  it('IO-5 and IO-6 are never offered, and neither is a file', () => {
    for (const id of ['IO-5', 'IO-6']) {
      const row = rowOf(id)
      expect(row.offered, id).toBe(NOT_OFFERED_WORD)
      expect(row.extension, id).toBeNull()
      expect(row.mediaType, id).toBeNull()
    }
    expect(specTable('T-024').headings).toContain(DIRECTION_HEADING)
  })
})

// Spec: FR-096, T-024
describe('CR-768 (MUST NOT) -- FR-096 does not copy a media type of the table into itself', () => {
  it(`"${FR_096_NO_COPY_OF_MEDIA_TYPE}" -- no media type of table T-024 stands in the text of FR-096`, () => {
    const text = requirementText('FR-096')
    for (const row of fileRows()) {
      expect(text, `${row.id}: ${row.mediaType}`).not.toContain(row.mediaType ?? '')
    }
  })
})
