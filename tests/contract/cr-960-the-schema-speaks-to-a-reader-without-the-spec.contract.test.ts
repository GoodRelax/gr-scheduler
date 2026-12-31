// File: cr-960-the-schema-speaks-to-a-reader-without-the-spec.contract.test: CR-960 contract: the published GRS JSON schema and the texts the AI reads give the newest version as the example, the schema says its ledger rules in words, and tells how GRS keeps an assignment that names no task or no resource.

import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { documentFromJson, jsonFromDocument } from '../../src/adapter/document-codec/json-codec'
import { mspdiFromDocument } from '../../src/adapter/document-codec/mspdi-codec'
import { requestedVersionReading } from '../../src/adapter/mcp-tool-translator/relay-page-admission'
import { assigneeLabelsOf } from '../../src/entity/layout-engine/schedule-layout/assignee-label'
import { TEMPLATE } from '../unit/cr-541-stage'
import { copyTree, type TreeCopy } from './t-735-tree-copy'

const SOURCE = 'docs/spec/_source'
const SCHEMA_PATH = `${SOURCE}/grs-document.schema.json`
const LEDGER_PATH = `${SOURCE}/grs-json-changes.json`
const SPEC_ID = /\b[A-Z]{1,5}-\d+[a-z]?\b/
const SCHEMA = JSON.parse(readFileSync(join(process.cwd(), SCHEMA_PATH), 'utf8'))

let copy: TreeCopy | null = null
beforeAll(() => {
  copy = copyTree()
}, 120_000)
afterAll(() => copy?.remove())

function descriptionsOf(node: unknown): string[] {
  if (Array.isArray(node)) return node.flatMap(descriptionsOf)
  if (node === null || typeof node !== 'object') return []
  return Object.entries(node).flatMap(([key, value]) => (key === 'description' && typeof value === 'string' ? [value] : descriptionsOf(value)))
}

describe('SCN-660 -- the example of grsJsonVersion follows the change ledger', () => {
  // Spec: FR-024, SCN-660, IMPS-1381
  it('a schema printed from a ledger that ends at 9.8.7 gives 9.8.7 as its only example, and the description names no version', () => {
    if (copy === null) throw new Error('the tree copy was not made')
    const ledger = JSON.parse(copy.read(LEDGER_PATH))
    ledger.changes.push({ ...ledger.changes.at(-1), grsJsonVersion: '9.8.7' })
    copy.write(LEDGER_PATH, JSON.stringify(ledger, null, 1))
    const run = spawnSync('python', [`${SOURCE}/erd_json_to_schema.py`], { cwd: copy.root, encoding: 'utf8', env: { ...process.env, PYTHONIOENCODING: 'utf-8' } })
    expect(run.status, run.stderr).toBe(0)
    const key = JSON.parse(copy.read(SCHEMA_PATH)).properties.grsJsonVersion
    expect(key.examples).toEqual(['9.8.7'])
    expect(key.description).not.toMatch(/\d+\.\d+\.\d+/)
  }, 120_000)
})

describe('SCN-661 -- a reader who holds only the schema understands the ledger', () => {
  // Spec: FR-024, FR-073, SCN-661, IMPS-1387, IMPS-1372
  it('every converted row says its rule in words, and no rule and no description holds a specification ID', () => {
    const rules = (SCHEMA['x-grsChanges'] as { kind: string; rule?: string }[]).filter((one) => one.kind === 'converted').map((one) => one.rule ?? '')
    expect(rules.length, 'premise: the ledger holds converted rows').toBeGreaterThan(0)
    for (const rule of rules) expect(rule).toMatch(/^\S+( \S+)+$/)
    // Why: ISO names a standard, not a row of the specification.
    expect([...rules, ...descriptionsOf(SCHEMA)].filter((text) => SPEC_ID.test(text.replace(/\bISO-\d+/g, '')))).toEqual([])
  })
})

describe('SCN-661 -- the ledger is applied from the first element to the last', () => {
  // Spec: FR-073, SCN-661, IMPS-1387, IMPS-2290
  it('the renamed keys stand before the two rules that use the new names, and percentComplete stands before resumeValid', () => {
    const ledger = SCHEMA['x-grsChanges'] as { entity: string; column: string; rule?: string }[]
    const at = (column: string): number => ledger.findIndex((one) => one.entity === 'Task' && one.column === column)
    const places = ['stop', 'resume', 'percentComplete', 'resumeValid'].map(at)
    expect(places).not.toContain(-1)
    expect([...places].sort((left, right) => left - right)).toEqual(places)
    for (const column of ['percentComplete', 'resumeValid']) expect(ledger[at(column)]?.rule).not.toMatch(/\b(stop|resume)\b/)
  })
})

describe('SCN-662 -- an assignment that names no resource or no task', () => {
  // Spec: FR-008, SCN-662, IMPS-878
  it('opens, names no assignee, and is written to GRS JSON and MSPDI without the missing key', () => {
    const root = structuredClone(TEMPLATE) as any
    const taskUid = root.scheduleData.tasks[0].uid
    const assignments = [{ uid: 91001, taskUid }, { uid: 91002, resourceUid: 90001 }]
    root.scheduleData.resources = [{ uid: 90001, name: 'Sato', type: 1 }]
    root.scheduleData.assignments = assignments
    const read = documentFromJson(JSON.stringify(root)) as any
    expect(read.ok).toBe(true)
    expect(assigneeLabelsOf(read.document.scheduleData).size).toBe(0)
    expect(JSON.parse(jsonFromDocument(read.document)).scheduleData.assignments).toEqual(assignments)
    const written = JSON.stringify(mspdiFromDocument(read.document, '2026-12-31T00:00:00'))
    const elements = written.match(/<Assignment>.*?<\/Assignment>/g) ?? []
    expect(elements).toHaveLength(2)
    expect(elements[0]).toContain('<UID>91001</UID>')
    expect(elements[0]).not.toContain('ResourceUID')
    expect(elements[1]).toContain('<UID>91002</UID>')
    expect(elements[1]).not.toContain('TaskUID')
  })
})

describe('SCN-663 -- the version examples the AI reads follow the change ledger', () => {
  // Spec: FR-064, SCN-663, AM-1, AM-2, AM-30
  it('the tool descriptions printed from a ledger that ends at 9.8.7 give 9.8.7 and the Agent API version of today, and no other version', () => {
    if (copy === null) throw new Error('the tree copy was not made')
    const ledger = JSON.parse(copy.read(LEDGER_PATH))
    if (ledger.changes.at(-1).grsJsonVersion !== '9.8.7') ledger.changes.push({ ...ledger.changes.at(-1), grsJsonVersion: '9.8.7' })
    copy.write(LEDGER_PATH, JSON.stringify(ledger, null, 1))
    const run = spawnSync('python', ['tools/generate_mcp_tool_descriptions.py'], { cwd: copy.root, encoding: 'utf8', env: { ...process.env, PYTHONIOENCODING: 'utf-8' } })
    expect(run.status, `${run.stdout}${run.stderr}`).toBe(0)
    const printed = copy.read('src/adapter/mcp-tool-translator/mcp-tool-descriptions.json')
    const agentApiVersion = JSON.parse(copy.read(`${SOURCE}/agent-api-members.json`)).version
    const examples = [...printed.matchAll(/for example (\d+\.\d+\.\d+)/g)].map((one) => one[1])
    expect([...examples].sort()).toEqual([agentApiVersion, '9.8.7', '9.8.7'].sort())
    expect(printed).not.toContain('{{')
  }, 120_000)
})

describe('SCN-664 -- a refusal of a malformed version shows an example that is accepted', () => {
  const newest = SCHEMA['x-grsChanges'].at(-1).grsJsonVersion as string

  // Spec: FR-064, SCN-664, AM-30
  it('readSchema names the version of its schema, and that version is read', () => {
    const refused = requestedVersionReading(newest, '2') as any
    expect(refused.kind).toBe('refused')
    expect(JSON.stringify(refused.result)).toContain(`such as ${newest}`)
    expect(requestedVersionReading(newest, newest)).toEqual({ kind: 'read', note: null })
  })

  // Spec: FR-073, SCN-664, IMPS-2096
  it('a document whose version is malformed is refused with the newest version as the example', () => {
    const refused = documentFromJson(JSON.stringify({ ...structuredClone(TEMPLATE), grsJsonVersion: '2' }), newest)
    expect(refused.ok).toBe(false)
    expect(JSON.stringify(refused)).toContain(`such as ${newest}`)
  })
})
