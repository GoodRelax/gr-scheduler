// File: cr-919-the-names-read-back-as-their-rows.contract.test: CR-919 (JDG-3285): the Agent API names each finding, mark, blocker and field; the screen still words them by row.

import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import {
  findingReasonsInRowOrder,
  blockerRowOf,
  findingReasonRowOf,
  markerRowOf,
  type DiagnosisBlockerCause,
  type DiagnosisMark,
  type FindingReason,
} from '../../src/entity/document-model/schedule/delay-diagnosis'
import { propertyRowOf, type DelayFixPropertyField } from '../../src/entity/document-model/schedule/delay-fix-methods'
import { readRepoFile } from '../spec-files'

interface Field {
  readonly name: string
  readonly type: string
  readonly meaning: { readonly ja: string }
}

interface Shape {
  readonly id: string
  readonly fields?: readonly Field[]
}

const MEMBERS = JSON.parse(readRepoFile(join('docs', 'spec', '_source', 'agent-api-members.json'), 'utf8')) as unknown

/** @purity pure */
function shapeOf(id: string): Shape {
  const found: Shape[] = []
  const visit = (node: unknown): void => {
    if (node === null || typeof node !== 'object') return
    if (!Array.isArray(node) && (node as { id?: unknown }).id === id && Array.isArray((node as Shape).fields)) found.push(node as Shape)
    for (const one of Object.values(node)) visit(one)
  }
  visit(MEMBERS)
  if (found.length !== 1) throw new Error(`table T-400 holds ${String(found.length)} shapes named ${id}`)
  return found[0] as Shape
}

/** @purity pure */
function fieldOf(id: string, name: string): Field {
  const field = shapeOf(id).fields?.find((one) => one.name === name)
  if (field === undefined) throw new Error(`${id} has no field ${name}`)
  return field
}

// Why: a name is quoted in backticks and starts with a small letter; a row id is two capitals, a dash and a number.
const namesIn = (text: string): readonly string[] => [...text.matchAll(/`([a-z][A-Za-z]+)`/g)].map((one) => one[1] as string)
const rowsIn = (text: string): readonly string[] => [...text.matchAll(/`([A-Z]{2}-\d+)`/g)].map((one) => one[1] as string)
const quotedIn = (type: string): readonly string[] => [...type.matchAll(/'([A-Za-z]+)'/g)].map((one) => one[1] as string)

/** @purity pure */
function rowsBetween(first: string, last: string): readonly string[] {
  const [, table, from] = /^([A-Z]{2})-(\d+)$/.exec(first) ?? []
  const to = Number(/-(\d+)$/.exec(last)?.[1])
  return Array.from({ length: to - Number(from) + 1 }, (_, at) => `${table}-${String(Number(from) + at)}`)
}

// Spec: AV-34, T-016
describe('AV-34 propertyField -- each field name reads back as its T-016 row, in the order AV-34 lists them', () => {
  const meaning = fieldOf('AV-34', 'propertyField').meaning.ja
  const names = namesIn(meaning)
  const rows = rowsIn(meaning)

  it('the meaning lists as many rows as names', () => {
    expect(names.length, 'premise: AV-34 names the fields').toBeGreaterThan(0)
    expect(rows).toHaveLength(names.length)
  })

  it.each(names.map((name, at) => [name, rows[at]]))('%s is %s', (name, row) => {
    expect(propertyRowOf(name as DelayFixPropertyField)).toBe(row)
  })
})

// Spec: AV-25, T-310, T-311, T-312, JDG-4786, VC-5, VC-6, VC-7, VO-2
describe('AV-25 findingReason -- each name reads back as its row; the retired rows are struck out and VC-13 has two names', () => {
  const meaning = fieldOf('AV-25', 'findingReason').meaning.ja
  const names = namesIn(meaning)
  // Why: AV-25 groups the names by table and names each group's rows as single rows and first-to-last runs; since CR-949
  // the runs skip the retired VC-5 .. VC-8 and VO-2 (VC-1 to VC-4 and VC-9 to VC-15; VO-1 and VO-3 to VO-5).
  const listed = [...meaning.matchAll(/`([A-Z]{2}-\d+)`(?:〜`([A-Z]{2}-\d+)`)?/g)].flatMap((one) =>
    one[2] === undefined ? [one[1] as string] : rowsBetween(one[1] as string, one[2] as string),
  )
  const groups = ['VC', 'VS', 'VO'].map((table) => listed.filter((row) => row.startsWith(`${table}-`)))
  const rows = listed.flatMap((row) => (row === 'VC-13' ? [row, row] : [row]))

  it('the names of AV-25 are the finding reasons of the code, one row each', () => {
    expect(groups.map((one) => one.length), 'premise: T-310, T-311 and T-312').toEqual([11, 6, 4])
    expect(rows).toHaveLength(names.length)
    expect([...findingReasonsInRowOrder()].sort()).toEqual([...names].sort())
  })

  it.each(names.map((name, at) => [name, rows[at]]))('%s is %s', (name, row) => {
    expect(findingReasonRowOf(name as FindingReason)).toBe(row)
  })
})

// Spec: AV-31, T-315
describe('AV-31 diagnosisStatus includes the four marker values', () => {
  const marks = ['unreliable', 'bottleneck', 'bottleneckPath', 'delay']

  it.each(marks.map((mark, at) => [mark, `DG-${String(at + 1)}`]))('%s is %s', (mark, row) => {
    expect(fieldOf('AV-31', 'diagnosisStatus').type).toBe('DiagnosisStatus')
    expect(marks).toHaveLength(4)
    expect(markerRowOf(mark as DiagnosisMark)).toBe(row)
  })
})

// Spec: AV-30, T-316
describe('AV-30 causeType -- the three causes are DW-1 to DW-3 in the order the type lists them', () => {
  const causes = quotedIn(fieldOf('AV-30', 'causeType').type)

  it.each(causes.map((cause, at) => [cause, `DW-${String(at + 1)}`]))('%s is %s', (cause, row) => {
    expect(causes, 'premise: three causes').toHaveLength(3)
    expect(blockerRowOf(cause as DiagnosisBlockerCause)).toBe(row)
  })
})
