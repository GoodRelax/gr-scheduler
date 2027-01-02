// File: w3-t5-the-grs-json-schema-is-generated-from-the-manuscripts.contract.test: W3 spec-only tester 5: 05-07 section 6 -- the GRS JSON schema is a product generated from erd.json and settings.json.

import { spawnSync } from 'node:child_process'
import { readRepoFile } from '../spec-files'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import { unbroken } from './spec-table'

const SOURCE = join(process.cwd(), 'docs', 'spec', '_source')
const DESIGN = unbroken(readRepoFile(join(process.cwd(), 'docs', 'spec', '05-07-design.md'), 'utf8'))

const SCHEMA_IS_GENERATED = '`GRS JSON` のスキーマは、原稿から起こす生成物とすること。'
const TWO_MANUSCRIPTS = '`GRS JSON` のスキーマを起こす原稿は、スケジュールデータの群の `_source/erd.json` と、見せ方の群の `_source/settings.json` の 2 つとすること。'

interface ErdEntity {
  readonly name: string
  readonly root?: boolean
  readonly inline?: boolean
  readonly columns?: readonly { readonly name: string; readonly object?: string; readonly onlyIn?: string }[]
}

interface SchemaObject {
  readonly properties?: Readonly<Record<string, SchemaObject>>
}

interface PublishedSchema extends SchemaObject {
  readonly $defs: Readonly<Record<string, SchemaObject>>
}

const ERD = JSON.parse(readRepoFile(join(SOURCE, 'erd.json'), 'utf8')) as { readonly entities: readonly ErdEntity[] }
const SCHEMA = JSON.parse(readRepoFile(join(SOURCE, 'grs-document.schema.json'), 'utf8')) as PublishedSchema

const ROOT_ENTITY = ERD.entities.find((entity) => entity.root === true)

const definitionOf = (entity: ErdEntity): SchemaObject | undefined => {
  if (entity.root === true) return SCHEMA
  if (entity.inline === true) {
    const holder = (ROOT_ENTITY?.columns ?? []).find((column) => column.object === entity.name)
    return holder === undefined ? undefined : SCHEMA.properties?.[holder.name]
  }
  return SCHEMA.$defs[entity.name]
}

describe('W3-T5 -- the manuscript these cases are driven by', () => {
  it.each([SCHEMA_IS_GENERATED, TWO_MANUSCRIPTS])('05-07 still says: %s', (clause) => {
    expect(DESIGN).toContain(clause)
  })
})

describe(`05-07 "${SCHEMA_IS_GENERATED}"`, () => {
  // Spec: IMPS-1365, IMPS-1391, IMPS-1344
  it('the published schema is byte for byte what its generator raises from the manuscripts', () => {
    const run = spawnSync('python', [join(SOURCE, 'erd_json_to_schema.py'), '--check'], {
      cwd: process.cwd(),
      encoding: 'utf8',
      env: { ...process.env, PYTHONIOENCODING: 'utf-8' },
    })
    expect(run.error, 'python could not be started').toBeUndefined()
    expect({ status: run.status, out: `${run.stdout}${run.stderr}`.trim() }, SCHEMA_IS_GENERATED).toMatchObject({ status: 0 })
  })

  // Spec: IMPS-1361, IMPS-1393, IMPS-1345
  it.each(ERD.entities.map((entity) => [entity.name, entity] as const))(
    'the schema holds %s with exactly the columns erd.json gives its file, and no column of its own',
    (name, entity) => {
      const definition = definitionOf(entity)
      expect(definition, `the schema has no definition for ${name}`).toBeDefined()
      expect(new Set(Object.keys(definition?.properties ?? {})), TWO_MANUSCRIPTS).toEqual(
        // Why: IMPS-2435, IMPS-2436; a column whose onlyIn is memory stands in no file, so the schema leaves it out.
        new Set((entity.columns ?? []).filter((one) => one.onlyIn !== 'memory').map((one) => one.name)),
      )
    },
  )
})
