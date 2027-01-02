// File: cr-765-the-clauses-that-point-at-t-107.contract.test: CR-765 spec-only tests: the clauses and pointers that name table T-107 follow it to tbl-agent-api-members.md.

import { readdirSync, statSync } from 'node:fs'
import { readRepoFile } from '../spec-files'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import { printedMembers, printedValueTypes } from './cr-765-printed-tables'
import { specTable, unbroken } from './spec-table'

const SPEC = join(process.cwd(), 'docs', 'spec')

const { members } = printedMembers()
const { values } = printedValueTypes()

const REQUIREMENTS = unbroken(readRepoFile(join(SPEC, '01-04-requirements.md'), 'utf8'))
const PUBLISHED = unbroken(readRepoFile(join(SPEC, '_assets', 'tbl-published-entries.md'), 'utf8'))

// Spec: OP-16, AM-8
const OP_16_NO_FILE_NO_NAME = '`AM-8` がファイルを伴わずに文書を渡したとき、`GRS` は、ファイルの段を省くこと。'
const PI_17_NOT_COPIED = ' `SnapshotSource`（表 T-065）。　　⚠️ 外へ公開する 34 メンバの名前は `_assets/tbl-agent-api-members.md` の 表 T-107 が持つ。　　本表に書き写さない（MUST NOT）'

const markdownUnder = (folder: string): string[] =>
  readdirSync(folder).flatMap((name) => {
    const path = join(folder, name)
    if (statSync(path).isDirectory()) return name === 'output' ? [] : markdownUnder(path)
    return name.endsWith('.md') ? [path] : []
  })

// Spec: OP-16, AM-8, T-107, AV-7
describe('OP-16 (MUST): a document handed over without a file shows no file row, and AM-8 is the member that hands it', () => {
  it('OP-16: a document from AM-8 without a file omits the file row', () => {
    expect(REQUIREMENTS).toContain(OP_16_NO_FILE_NO_NAME)
    expect(specTable('T-024a').rows.find((row) => row.id === 'OP-16')?.by['規則']).toContain(OP_16_NO_FILE_NO_NAME)
    const memberTable = specTable('T-107')
    expect(memberTable.file).toBe(join('_assets', 'tbl-agent-api-members.md'))
    expect(memberTable.rows.find((row) => row.id === 'AM-8')?.by['確定名']).toBe('`importDocument`')
  })

  it('AM-8 is importDocument, and the source it takes (AV-7) is a document, a wrapped document or a text -- never a file name', () => {
    const importer = members.find((one) => one.id === 'AM-8')
    expect(importer?.name).toBe('importDocument')
    expect(importer?.arguments.map((argument) => argument.typeText)).toEqual(['ImportSource'])
    const source = values.find((one) => one.id === 'AV-7')
    expect(source?.fieldsCell).toContain('`ScheduleDocument`')
    expect(source?.fieldsCell).toContain('`document`: `ScheduleDocument`')
    expect(source?.fieldsCell).toContain('`grsJsonText`: `string`')
    expect(source?.fieldsCell.toLowerCase()).not.toContain('filename')
    expect(source?.fieldsCell).not.toContain('ファイルの名前')
  })
})

// Spec: PI-17, T-064, T-107
describe('PI-17 (MUST NOT): table T-064 does not copy the 27 member names that table T-107 holds', () => {
  it('the row still says the names are table T-107\'s, in the file that holds it', () => {
    expect(PUBLISHED).toContain(PI_17_NOT_COPIED)
  })

  it('no member name of table T-107 is written in the row of the Agent API entry', () => {
    const row = specTable('T-064').rows.find((one) => one.id === 'PI-17')
    const text = row?.cells.join(' ') ?? ''
    expect(text).toContain('`installAgentApi`')
    for (const member of members) expect(text, member.name).not.toContain('`' + member.name + '`')
  })
})

// Spec: T-107, T-400
describe('no pointer in the specification still sends a reader to the glossary for table T-107 or T-400', () => {
  const files = markdownUnder(SPEC).map((path) => [path.slice(SPEC.length + 1), unbroken(readRepoFile(path, 'utf8'))] as const)

  it('the specification holds many files and each is read', () => {
    expect(files.length).toBeGreaterThan(10)
  })

  it.each(['T-107', 'T-400'])('%s: the file named before the table is tbl-agent-api-members.md', (table) => {
    const stale = new RegExp('tbl-glossary\\.md`? の 表 ' + table)
    const found = files.filter(([, text]) => stale.test(text)).map(([name]) => name)
    expect(found).toEqual([])
  })

  it('the pointers that do name the new file are many, so the scan above is not empty-handed', () => {
    const fresh = /tbl-agent-api-members\.md`? の 表 T-107/
    expect(files.filter(([, text]) => fresh.test(text)).length).toBeGreaterThanOrEqual(3)
  })
})
