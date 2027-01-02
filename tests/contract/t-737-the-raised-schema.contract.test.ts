// File: t-737-the-raised-schema.contract.test: Tables T-736, T-737 and T-738 (FR-024, FR-073): the GRS JSON schema raised from erd.json and settings.json, read from docs/spec only.

import { execFileSync } from 'node:child_process'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { copyTree, type TreeCopy } from './t-735-tree-copy'

const SOURCE = join('docs', 'spec', '_source')
const read = (name: string): any => JSON.parse(readFileSync(join(process.cwd(), SOURCE, name), 'utf8'))
const SCHEMA = read('grs-document.schema.json')
const ERD = read('erd.json')
const SETTINGS = read('settings.json')
const LEDGER = read('grs-json-changes.json')
const SCHEMA_TEXT = readFileSync(join(process.cwd(), SOURCE, 'grs-document.schema.json'), 'utf8')
const GENERATOR = join(SOURCE, 'erd_json_to_schema.py')
const LEDGER_PATH = 'docs/spec/_source/grs-json-changes.json'

let copy: TreeCopy | null = null
beforeAll(() => {
  copy = copyTree()
}, 120_000)
afterAll(() => copy?.remove())
const tree = (): TreeCopy => {
  if (copy === null) throw new Error('the tree copy was not made')
  return copy
}

// Why: a {{S-n}} token in a note is printed with the value of settings row S-n (CR-644), so it stands for any text there.
const printedFrom = (note: string): RegExp =>
  new RegExp('^' + note.split(/\{\{S-\d+[a-z]?\}\}/).map((part) => part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('.+?') + '$')
const unticked =(cell: string): string => cell.replace(/`/g, '').trim()
const SHAPE_BLOCKS = (SETTINGS.blocks as any[]).filter((one) => one.shapes !== undefined)
const SETTING_ROWS = (SETTINGS.blocks as any[]).flatMap((one) => (one.rows ?? []) as any[])

describe('T-736 -- the shapes of the table views are held once', () => {
  // Spec: IMPS-1363
  it('IMPS-1363: table T-372 holds each shape once, and $defs carries each shape as the manuscript writes it', () => {
    expect(SHAPE_BLOCKS.map((one) => one.id)).toEqual(['T-372'])
    const block = SHAPE_BLOCKS[0]
    const shapes = Object.keys(block.shapes)
    expect(shapes.length, 'premise').toBeGreaterThan(1)
    for (const shape of shapes) {
      const fields = (block.fields as any[]).filter((one) => unticked(one.shape) === shape)
      const raised = SCHEMA.$defs[shape]
      expect(raised, `$defs.${shape}`).toBeDefined()
      expect(Object.keys(raised.properties).sort(), `${shape}: the keys`).toEqual(fields.map((one) => unticked(one.name)).sort())
      expect((raised.required ?? []).sort(), `${shape}: the required keys`).toEqual(fields.filter((one) => one.required === true).map((one) => unticked(one.name)).sort())
      for (const [key, value] of Object.entries(block.shapes[shape].schema)) expect(raised[key], `${shape}.${key}`).toEqual(value)
      for (const field of fields) {
        const { description: _description, ...rest } = raised.properties[unticked(field.name)]
        expect(rest, `${shape}.${unticked(field.name)}`).toEqual(field.schema)
      }
    }
  })
})

describe('T-737 -- the raised schema belongs to no language', () => {
  // Spec: IMPS-1367
  it('IMPS-1367: the schema holds no Japanese, and there is one document schema, not one per language', () => {
    expect(SCHEMA_TEXT.match(/[\u3040-\u30ff\u3400-\u9fff\uff00-\uffef]/g) ?? []).toEqual([])
    expect(JSON.stringify(SCHEMA).match(/[\u3040-\u30ff\u3400-\u9fff\uff00-\uffef]/g) ?? []).toEqual([])
    const tracked = execFileSync('git', ['ls-files'], { encoding: 'utf8' }).split('\n')
    expect(tracked.filter((path) => /(^|\/)grs-document[^/]*\.schema\.json$/.test(path))).toEqual(['docs/spec/_source/grs-document.schema.json'])
    expect(readdirSync(join(process.cwd(), SOURCE)).filter((name) => name.startsWith('grs-document'))).toEqual(['grs-document.schema.json'])
  })

  // Spec: IMPS-1368
  it('IMPS-1368: a column description is the en of its schemaNote in erd.json and its fileRule, a documentSettings key description the en of its settings row', () => {
    let compared = 0
    for (const entity of ERD.entities as any[]) {
      const home = entity.name === 'ScheduleDocument' ? SCHEMA : SCHEMA.$defs[entity.name]
      for (const column of (entity.columns ?? []) as any[]) {
        if (column.schemaNote?.en === undefined || home?.properties?.[column.name] === undefined) continue
        // Why: the document schema prints a fileRule after the en (CR-974).
        const told = [column.schemaNote.en, column.schemaNote.fileRule].filter((one) => one !== undefined).join(' ')
        expect(home.properties[column.name].description, `${entity.name}.${column.name}`).toMatch(printedFrom(told))
        compared += 1
      }
    }
    expect(compared, 'premise: erd.json columns were compared').toBeGreaterThan(30)
    let settingsCompared = 0
    for (const id of SETTINGS.documentSettings.keys as string[]) {
      const row = SETTING_ROWS.find((one) => one.id === id)
      if (row?.schemaNote?.en === undefined) continue
      // Why: IMPS-2439; a row whose onlyIn is memory stands in scheduleData of the file.
      let at = row.onlyIn === 'memory' ? SCHEMA.properties.scheduleData : SCHEMA.properties.documentSettings
      for (const part of unticked(row.key).split('.')) at = at?.properties?.[part]
      expect(at?.description, `documentSettings ${unticked(row.key)}`).toMatch(printedFrom(row.schemaNote.en))
      settingsCompared += 1
    }
    expect(settingsCompared, 'premise: settings rows were compared').toBeGreaterThan(5)
  })
})

describe('T-738 -- the change ledger', () => {
  // Spec: IMPS-1387
  it('IMPS-1387: x-grsChanges holds one row per version of grs-json-changes.json, oldest first, and a grown ledger no longer matches the schema', () => {
    const printed = (SCHEMA['x-grsChanges'] as { grsJsonVersion: string }[]).map((one) => one.grsJsonVersion)
    expect(printed).toEqual([...new Set((LEDGER.changes as { grsJsonVersion: string }[]).map((one) => one.grsJsonVersion))])
    // Why: IMPS-1387; the newest is the last row, not the greatest value: the CR-851 instant comes before 1.0.0.
    const versions = (LEDGER.changes as { grsJsonVersion: string }[]).map((one) => one.grsJsonVersion)
    const instants = versions.filter((one) => /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/.test(one))
    expect(versions.slice(0, instants.length), 'the pre-release instants first').toEqual(instants)
    const semver = versions.slice(instants.length).map((one) => one.split('.').map(Number))
    for (let at = 1; at < semver.length; at++) {
      const [a = [], b = []] = [semver[at - 1], semver[at]]
      expect((a[0]! - b[0]!) || (a[1]! - b[1]!) || (a[2]! - b[2]!), 'oldest first').toBeLessThanOrEqual(0)
    }
    expect(tree().check(GENERATOR).status, 'premise: the untouched copy passes').toBe(0)
    const manuscript = tree().read(LEDGER_PATH)
    const grown = JSON.parse(manuscript)
    grown.changes.push({ ...grown.changes[0], column: 'writerBuiltAt' })
    tree().write(LEDGER_PATH, JSON.stringify(grown, null, 2))
    const run = tree().check(GENERATOR)
    tree().write(LEDGER_PATH, manuscript)
    expect(run.status, 'the schema on disk no longer matches a grown ledger').not.toBe(0)
  }, 120_000)
})
