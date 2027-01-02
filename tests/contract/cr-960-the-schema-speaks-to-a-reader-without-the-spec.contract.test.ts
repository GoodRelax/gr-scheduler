// File: cr-960-the-schema-speaks-to-a-reader-without-the-spec.contract.test: CR-960 contract: the published GRS JSON schema holds the newest version as a value and the texts the AI reads name the newest version, the schema lists its changes in short words and points to the converter page, and tells how GRS keeps an assignment that names no task or no resource.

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

describe('SCN-660 -- the schema holds the newest version as a value, from the change ledger', () => {
  // Spec: FR-024, SCN-660, IMPS-1381
  it('a schema printed from a ledger that ends at 9.8.7 holds 9.8.7 as the example and in the last change row, and the description holds no version', () => {
    if (copy === null) throw new Error('the tree copy was not made')
    const ledger = JSON.parse(copy.read(LEDGER_PATH))
    ledger.changes.push({ ...ledger.changes.at(-1), grsJsonVersion: '9.8.7' })
    copy.write(LEDGER_PATH, JSON.stringify(ledger, null, 1))
    const run = spawnSync('python', [`${SOURCE}/erd_json_to_schema.py`], { cwd: copy.root, encoding: 'utf8', env: { ...process.env, PYTHONIOENCODING: 'utf-8' } })
    expect(run.status, run.stderr).toBe(0)
    const printed = JSON.parse(copy.read(SCHEMA_PATH))
    const key = printed.properties.grsJsonVersion
    expect(key.examples).toEqual(['9.8.7'])
    expect(printed['x-grsChanges'].at(-1).grsJsonVersion).toBe('9.8.7')
    expect(key.description).toContain('MAJOR.MINOR.PATCH')
    expect(key.description).not.toMatch(/\d+\.\d+/)
  }, 120_000)
})

describe('SCN-661 -- a reader who holds only the schema reads the changes in short words', () => {
  const rows = SCHEMA['x-grsChanges'] as { grsJsonVersion: string; description: string }[]

  // Spec: FR-024, FR-073, SCN-661, IMPS-1387
  it('each version has one row of its version and one short sentence per change, joined from the ledger in order', () => {
    const changes = JSON.parse(readFileSync(join(process.cwd(), LEDGER_PATH), 'utf8')).changes as { grsJsonVersion: string; summary: string }[]
    const versions = [...new Set(changes.map((one) => one.grsJsonVersion))]
    expect(rows).toEqual(versions.map((version) => ({
      grsJsonVersion: version,
      description: changes.filter((one) => one.grsJsonVersion === version).map((one) => one.summary).join(' '),
    })))
    for (const one of changes) expect(one.summary).toMatch(/^(Added|Removed|Renamed|Replaced) \S.*\.$/)
  })

  // Spec: FR-073, IMPS-1387
  it('should list the 1.x converter changes and then the AI Usage Note, the allowed editors and the new file shape under 2.0.0, the last version', /** @purity non-pure */ () => {
    const converterSummaries = [
      'Removed Task.calendarUid.',
      'Removed scheduleData.lastMspdiImport.',
      'Renamed scheduleData.mspdiImportCount to documentMergeCount.',
      'Renamed Task.grs.importOrigin.mspdiImportCountWhenLastIncluded to documentMergeCountWhenLastIncluded.',
      'Removed Task.grs.passthrough.#StopCountedFrom.',
      'Removed the passthrough values that GRS never writes back to MSPDI.',
      'Added Task.grs.aiUsageNote.',
      'Removed taskGroups[].allowedEditorGroupName, and added the optional list taskGroups[].allowedEditorIds: the IDs of the users and groups that are allowed to edit the task group. A group name is not an ID, so GRS does not convert the old value.',
      'Replaced taskGroups[].parentTaskGroupId with the new required list scheduleData.taskGroupTree, which holds the nesting of the task groups.',
      'Removed taskGroups[].siblingIndex: the order written in scheduleData.taskGroupTree is the order of the rows from top to bottom.',
      'Replaced taskGroups[].minHeightPx with minHeightPx in the new list documentSettings.taskGroupDisplaySettings.',
      'Replaced taskGroups[].showMode with showMode in documentSettings.taskGroupDisplaySettings, without the value "automatic": an absent showMode has the same meaning.',
      'Removed tasks[].siblingIndex: tasks with the same parent task follow the order written in the tasks list.',
      'Removed repeated ids from documentSettings.pinnedTaskGroupIds: GRS refuses a repeated id.',
      'Replaced documentSettings.delayDiagnosisSettings with scheduleData.delayDiagnosisSettings.',
    ]
    expect(rows.find((row) => row.grsJsonVersion === '2.0.0')?.description.endsWith(converterSummaries.join(' '))).toBe(true)
    expect(rows.at(-1)?.grsJsonVersion).toBe('2.0.0')
  })

  // Spec: FR-024, SCN-661, IMPS-1372, IMPS-1387
  it('no description holds a specification ID, and the address of the converter page stands in one place, the head comment', () => {
    // Why: ISO names a standard, not a row of the specification.
    expect(descriptionsOf(SCHEMA).filter((text) => SPEC_ID.test(text.replace(/\bISO-\d+/g, '')))).toEqual([])
    const address = 'https://goodrelax.github.io/gr-scheduler/grs-json-converter/'
    expect(SCHEMA.$comment).toContain(address)
    expect(JSON.stringify(SCHEMA).split(address)).toHaveLength(2)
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
