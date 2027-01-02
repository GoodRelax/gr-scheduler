// File: dfc-2950-fr-073-a-shape-change-raises-the-format-version.contract.test: DFC-2950 / JDG-2446: a change to the document shape raises the format version (FR-073, DR-4 of table T-052, Chapter 6.2).

import { createHash } from 'node:crypto'
import { readRepoFile } from '../spec-files'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import { validateDocument } from '../fixtures/grs-document'
import { specTable, unbroken } from './spec-table'

const READ = (...parts: string[]): string => readRepoFile(join(process.cwd(), ...parts), 'utf8').replace(/\r\n/g, '\n')

const REQUIREMENTS = unbroken(READ('docs', 'spec', '01-04-requirements.md'))
const DESIGN = unbroken(READ('docs', 'spec', '05-07-design.md'))
// Why: CR-822 (JDG-2985) moved when and how often the version is raised to the version table; FR-073 keeps the promise.
const VERSION_TABLE = unbroken(READ('docs', 'development-rules', '10-versions.md'))

// Why: each clause is cut from the manuscript as check 39 reads it, ending right before its (MUST) marker.
const IMPS_1014_RAISE_ONE_PART =
  '文書の形（`_assets/fig-erd-detail.md` の 表 T-058 の列と、表 T-052 の鍵）か、刊行するスキーマの説明が変わったとき、`GRS` は、`IMPS-1013` の 3 つの数のうち当たる最も上の数を 1 つ上げ、上げた数より下の数を 0 にすること'
const IMPS_1014_RAISE_ONE_PART_WITH_MARKER = `${IMPS_1014_RAISE_ONE_PART}。`
const IMPS_1012_FORM =
  '`GRS` は、形式のバージョン（`grsJsonVersion`）を semver の `MAJOR.MINOR.PATCH`（3 つの 10 進の整数をピリオドで区切り、0 のほかは頭に 0 を付けず、pre-release とビルドの印を付けない）で書くこと'
const IMPS_1012_NUMBER_ORDER = '`GRS` は、2 つのバージョンを、メジャー・マイナー・パッチの順に整数として比べること'
const IMPS_1012_NO_STRING_ORDER = '`GRS` は、バージョンを文字列の大小で比べないこと'
const TABLE_RAISE_AT_THE_CHANGE = '1 節の 3 つの数 —— 文書の形（表 T-058 の列と 表 T-052 の鍵）か、刊行するスキーマの説明を変える変更'
const TABLE_ONE_RAISE_PER_PUBLICATION =
  '互換を判じる版は `main` へ公開するときだけ変える。直前に公開した `main` と公開する内容を比べ、版ごとに当たる最も上の数を 1 回だけ上げ、下の数を 0 にする。差が無ければ公開済みの版を保つ。開発中のコミットや変更要求ごとには上げない。'
const FR_073_NO_LEDGER_ROW_BEFORE_USE = '⚠️ `S-541` が `null` の間も、変更の台帳の原稿（`05-07-design.md` の Chapter 6.2 の 表 T-738 の `IMPS-1387`）は、CR-851 が足した 1 行（α の文書を文書ごと拒む `refused` の行）から始まり、CR-851 の後に文書の形を変える変更が、変えた鍵 1 つにつき 1 行を足す'
const CH_6_2_VERSION_CONST =
  '起こしたスキーマで、`grsJsonVersion` は、バージョンを `const` で縛らず、semver の書式（`spec-ch4-15.md` の 表 T-660 の `IMPS-1012`）の `pattern` と例を持つ文字列とすること'
const CH_6_2_NEWEST_IS_LAST = '変更の台帳の最新のバージョンは、値の大小ではなく、最後の要素のバージョン（各要素の `grsJsonVersion`）とすること'
const CH_6_2_LEDGER_EMPTY_BEFORE_USE = '公式運用の前（`S-541` が `null`）の間も、変更の台帳の原稿（表 T-738 の `IMPS-1387`）は CR-851 の 1 行（α の文書を文書ごと拒む `refused` の行）から始め、CR-851 の後に文書の形を変える変更が、変えた鍵 1 つにつき 1 行を足すこと'

const SCHEMA = JSON.parse(READ('docs', 'spec', '_source', 'grs-document.schema.json')) as Record<string, any>
const ERD = JSON.parse(READ('docs', 'spec', '_source', 'erd.json')) as Record<string, any>

const LEDGER = SCHEMA['x-grsChanges'] as readonly { readonly grsJsonVersion: string }[]
const SCHEMA_VERSION = String(LEDGER[LEDGER.length - 1]?.grsJsonVersion)
// Why: the versions before 1.0.0 were pre-release instants (CR-851); they stay in the history as they were.
const INSTANT_FORM = /^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}Z$/
const SEMVER_FORM = /^(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)$/

const partsOf = (version: string): readonly [number, number, number] => {
  const found = SEMVER_FORM.exec(version)
  if (found === null) throw new Error(`${version} is not a semver version`)
  return [Number(found[1]), Number(found[2]), Number(found[3])]
}

// Why: IMPS-1014; one step raises the highest part it touches by 1 and sets the lower parts to 0.
const isOneStep = (before: string, after: string): boolean => {
  const [major, minor, patch] = partsOf(before)
  const next = partsOf(after).join('.')
  return [`${major + 1}.0.0`, `${major}.${minor + 1}.0`, `${major}.${minor}.${patch + 1}`].includes(next)
}

// Why: key order of an object carries no meaning, the order of an array does (a column's place, an entity's place).
function canonical(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`
  if (value !== null && typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    return `{${entries.map(([key, one]) => `${JSON.stringify(key)}:${canonical(one)}`).join(',')}}`
  }
  return JSON.stringify(value)
}

// Why: a default only fills a missing key, so a default never changes which documents are valid.
const NOT_SHAPE_JSON_KEYS: readonly string[] = ['default', 'defaultFrom', 'title', 'description', 'examples']

function shapeJson(json: Record<string, unknown> | undefined): Record<string, unknown> {
  return Object.fromEntries(Object.entries(json ?? {}).filter(([key]) => !NOT_SHAPE_JSON_KEYS.includes(key)))
}

function shapeOfColumn(column: Record<string, any>): unknown {
  return {
    name: column['name'],
    key: column['key'],
    required: column['required'],
    json: shapeJson(column['schema']),
    columns: ((column['columns'] ?? []) as Record<string, any>[]).map(shapeOfColumn),
  }
}

// Why: only what decides which documents are valid (table T-058 columns, table T-052 keys) is fingerprinted; prose is left out, and so are the columns that only GRS holds and no file carries (CR-1003).
function shapeOf(erd: Record<string, any>): unknown {
  const boxes: Record<string, any>[] = erd['container']['boxes']
  const rootKeys = boxes.map((box) => ({
    box: box['id'],
    entity: box['entity'] ?? null,
    keys: (box['rows'] ?? []).map((row: unknown[]) => [row[0], row[1]]),
    members: (box['entity_rows'] ?? []).map((row: unknown[]) => [row[0], row[1], row[2]]),
  }))
  const entities = (erd['entities'] as Record<string, any>[]).map((entity) => ({
    name: entity['name'],
    carry: entity['carry'],
    json: shapeJson(entity['schema']),
    columns: ((entity['columns'] ?? []) as Record<string, any>[]).filter((column) => column['onlyIn'] !== 'memory').map(shapeOfColumn),
  }))
  return { rootKeys, entities }
}

function fingerprintOf(erd: Record<string, any>): string {
  return createHash('sha256').update(canonical(shapeOf(erd))).digest('hex')
}

function cloneErd(): Record<string, any> {
  return JSON.parse(JSON.stringify(ERD)) as Record<string, any>
}

// Why: newest last. Raising the version AND changing the shape means adding one pair; the pair of a version published on main is never edited or removed.
const VERSION_FINGERPRINTS: readonly { readonly version: string; readonly fingerprint: string }[] = [
  { version: '2026-10-16T12:35:39Z', fingerprint: '2c273409e5b2234e4d63cdf9a06dcdef8c6e1f28b40b90495fe35409e29795bb' },
  { version: '2026-10-17T15:27:48Z', fingerprint: '81b900632ae4d04a207af1bc827cfefe7709e4961f65700f4a80e0fc56395781' },
  { version: '2026-10-18T23:17:29Z', fingerprint: '8c8e8b47321550afe822dc1ec9a25990df1b078f9a4d0a7db007dbcba07cfe92' },
  { version: '2026-10-19T00:35:37Z', fingerprint: 'd56e134406a60b9bf3b0657558959a0bfcca4612089eacb25b78e62073d00c63' },
  { version: '2026-11-25T00:00:00Z', fingerprint: '10f837491af6963bb3596850d4923556a958d4903a2ccf089a8419253ae9828f' },
  { version: '2026-11-29T06:07:34Z', fingerprint: '10f837491af6963bb3596850d4923556a958d4903a2ccf089a8419253ae9828f' },
  { version: '1.0.0', fingerprint: '188b5782f37d77ec2940b23a384d096fb8836a807d77ef50de9bda13443198a4' },
  // Why: CR-915 adds the # note keys of grs.passthrough (EX-17 .. EX-19); no T-058 column moves, so the shape is the same.
  { version: '1.1.0', fingerprint: '188b5782f37d77ec2940b23a384d096fb8836a807d77ef50de9bda13443198a4' },
  // Why: the version published on main is 1.1.0, so all changes after it are one step, 2.0.0 (10-versions.md section 1).
  // This pair also holds CR-965 (the development version 2.1.0) and CR-974 (calendars, taskGroups, and a fill or a stroke are required) and CR-985 (ET-42, ET-43) and CR-998 (allowedEditorIds) and CR-1003 (taskGroupTree, taskGroupDisplaySettings, delayDiagnosisSettings in scheduleData).
  { version: '2.0.0', fingerprint: '78bf29af5d0980e6bf10a1b592ac1283601999c7f50eea0381bde688d20f89b6' },
]

const NEWEST = VERSION_FINGERPRINTS[VERSION_FINGERPRINTS.length - 1]!

const RAISE_MESSAGE =
  'FR-073 / DR-4: a change to the document shape (the columns of table T-058, the keys of table T-052) must raise the ' +
  'format version. Add a ledger row in docs/spec/_source/grs-json-changes.json whose grsJsonVersion raises one part ' +
  '(IMPS-1014), regenerate (npm run gen), and add one ' +
  '{ version, fingerprint } pair at the end of VERSION_FINGERPRINTS in this file.'

// Why: BK-2 of table T-342 gives the empty document its one task group, with a new id, only when GRS starts it afresh.
function withStartedTaskGroup(parts: readonly string[], document: Record<string, any>): Record<string, any> {
  if (parts[parts.length - 1] !== 'empty-document.json') return document
  expect(document['scheduleData'], 'the empty document holds no task group of its own').not.toHaveProperty('taskGroups')
  const id = '00000000-0000-4000-8000-000000000001'
  return { ...document, scheduleData: { ...document['scheduleData'], taskGroups: [{ id }], taskGroupTree: [{ taskGroupId: id }] } }
}

const CURRENT_DOCUMENTS: readonly (readonly string[])[] = [
  ['src', 'framework', 'single-html-shell', 'startup-template.json'],
  ['src', 'framework', 'single-html-shell', 'empty-document.json'],
  ['sample-schedule', 'Three-Year Product Plan.json'],
  ['docs', 'about', 'samples', 'sample-large-erp-program.en.json'],
  ['docs', 'about', 'samples', 'sample-large-erp-program.ja.json'],
  ['docs', 'guides', 'schedule-to-grs-json', 'grs-skeleton.json'],
  ['tests', 'fixtures', 'measuring-document.json'],
  ['plan', 'gr-scheduler-plan.json'],
  ['plan', 'gr-scheduler-plan-previous.json'],
]

describe('DFC-2950 the clauses these cases hold are the manuscript words', () => {
  it.each([
    IMPS_1014_RAISE_ONE_PART_WITH_MARKER,
    `${IMPS_1012_FORM}。`,
    `${IMPS_1012_NUMBER_ORDER}。`,
    `${IMPS_1012_NO_STRING_ORDER}。`,
    FR_073_NO_LEDGER_ROW_BEFORE_USE,
  ])('01-04 FR-073 still says it: %s', (clause) => {
    expect(REQUIREMENTS).toContain(clause)
  })

  it.each([TABLE_RAISE_AT_THE_CHANGE, TABLE_ONE_RAISE_PER_PUBLICATION])('the version table still says it: %s', (clause) => {
    expect(VERSION_TABLE).toContain(clause)
  })

  it.each([CH_6_2_VERSION_CONST, CH_6_2_NEWEST_IS_LAST, CH_6_2_LEDGER_EMPTY_BEFORE_USE])('05-07 Chapter 6.2 still says it: %s', (clause) => {
    expect(DESIGN).toContain(clause)
  })

  it('FR-073 / DR-4: table T-052 row DR-4 is the one place of the version and names grsJsonVersion', () => {
    const row = specTable('T-052').rows.find((one) => one.id === 'DR-4')
    expect(row, 'table T-052 has row DR-4').toBeDefined()
    expect((row?.cells ?? []).join(' ')).toContain('`grsJsonVersion`')
  })
})

describe(`FR-073 -- ${IMPS_1012_FORM}`, () => {
  it('FR-073 / DR-4: the version of the schema (the last ledger row) is a semver version', () => {
    expect(SCHEMA_VERSION).toMatch(SEMVER_FORM)
  })

  it('FR-073 / IMPS-1387: the ledger starts with the one CR-851 row in the instant form, and every later row is semver', () => {
    const versions = LEDGER.map((row) => row.grsJsonVersion)
    expect(versions.filter((version) => INSTANT_FORM.test(version))).toEqual([versions[0]])
    for (const version of versions.slice(1)) expect(version).toMatch(SEMVER_FORM)
  })

  it('FR-073 / IMPS-1387: the semver rows never go down, so the last row is the newest', () => {
    const semver = LEDGER.map((row) => row.grsJsonVersion).filter((version) => SEMVER_FORM.test(version)).map(partsOf)
    for (let at = 1; at < semver.length; at++) {
      const [a, b] = [semver[at - 1]!, semver[at]!]
      const order = a[0] - b[0] || a[1] - b[1] || a[2] - b[2]
      expect(order, `row ${at} goes down`).toBeLessThanOrEqual(0)
    }
  })

  it.each(CURRENT_DOCUMENTS.map((parts) => [parts.join('/'), parts] as const))(
    'FR-073 / DR-4: %s carries the build version and validates against the schema',
    (_name, parts) => {
      const document = JSON.parse(READ(...parts)) as Record<string, unknown>
      expect(document['grsJsonVersion']).toBe(SCHEMA_VERSION)
      const result = validateDocument(withStartedTaskGroup(parts, document))
      expect(result.errors).toEqual([])
      expect(result.valid).toBe(true)
    },
  )

  it('FR-073 / DR-4: the manifest of the startup template names the same version', () => {
    const manifest = JSON.parse(READ('src', 'framework', 'single-html-shell', 'startup-template-manifest.json')) as Record<
      string,
      unknown
    >
    expect(manifest['grsJsonVersion']).toBe(SCHEMA_VERSION)
  })
})

describe(`FR-073 -- a shape change raises the version (${IMPS_1014_RAISE_ONE_PART_WITH_MARKER})`, () => {
  it('FR-073: the instant pairs come first and ascend, and the pairs from 1.0.0 are semver', () => {
    expect(VERSION_FINGERPRINTS.length).toBeGreaterThan(0)
    const versions = VERSION_FINGERPRINTS.map((pair) => pair.version)
    const instants = versions.filter((version) => INSTANT_FORM.test(version))
    const semver = versions.slice(instants.length)
    expect(versions.slice(0, instants.length)).toEqual(instants)
    expect(instants).toEqual([...instants].sort())
    expect(semver[0]).toBe('1.0.0')
    for (const version of semver) expect(version).toMatch(SEMVER_FORM)
    expect(new Set(versions).size).toBe(versions.length)
  })

  // Spec: IMPS-1014
  it('FR-073 / IMPS-1014: each semver pair after 1.0.0 is one step from the pair before it', () => {
    const semver = VERSION_FINGERPRINTS.map((pair) => pair.version).filter((version) => SEMVER_FORM.test(version))
    for (let at = 1; at < semver.length; at++) {
      expect(isOneStep(semver[at - 1]!, semver[at]!), `${semver[at - 1]} to ${semver[at]} is not one step`).toBe(true)
    }
  })

  it('IMPS-1014: the step rule itself raises one part and zeroes the lower parts', () => {
    expect(isOneStep('1.4.2', '2.0.0')).toBe(true)
    expect(isOneStep('1.4.2', '1.5.0')).toBe(true)
    expect(isOneStep('1.4.2', '1.4.3')).toBe(true)
    expect(isOneStep('1.4.2', '1.5.2')).toBe(false)
    expect(isOneStep('1.4.2', '1.6.0')).toBe(false)
    expect(isOneStep('1.4.2', '2.4.2')).toBe(false)
    expect(isOneStep('1.4.2', '1.4.2')).toBe(false)
  })

  it('FR-073 / DR-4: the version of the schema has its pair, and it is the newest one', () => {
    const own = VERSION_FINGERPRINTS.find((pair) => pair.version === SCHEMA_VERSION)
    expect(
      own,
      `the version ${SCHEMA_VERSION} has no { version, fingerprint } pair. ${RAISE_MESSAGE}`,
    ).toBeDefined()
    expect(NEWEST.version, `the newest pair must be the version of the schema. ${RAISE_MESSAGE}`).toBe(SCHEMA_VERSION)
  })

  // Spec: IMPS-1014
  it('FR-073 / DR-4: while the version equals the newest pair, the shape fingerprint equals its fingerprint', () => {
    // Step: only the case "version unchanged" is judged here; a changed version is the case above.
    if (SCHEMA_VERSION !== NEWEST.version) return
    expect(fingerprintOf(ERD), `the shape changed and the version did not. ${RAISE_MESSAGE}`).toBe(NEWEST.fingerprint)
  })

  describe('control: the fingerprint moves with every part of the shape and with nothing else', () => {
    const base = fingerprintOf(ERD)

    it('FR-073: the same manuscript gives the same fingerprint', () => {
      expect(fingerprintOf(cloneErd())).toBe(base)
    })

    it('FR-073: removing one column changes it', () => {
      const copy = cloneErd()
      copy['entities'][1]['columns'].pop()
      expect(fingerprintOf(copy)).not.toBe(base)
    })

    it('FR-073: renaming a column, swapping two columns or adding an entity changes it', () => {
      const renamed = cloneErd()
      renamed['entities'][0]['columns'][1]['name'] = 'renamedColumn'
      expect(fingerprintOf(renamed)).not.toBe(base)
      const swapped = cloneErd()
      const columns = swapped['entities'][0]['columns']
      ;[columns[1], columns[2]] = [columns[2], columns[1]]
      expect(fingerprintOf(swapped)).not.toBe(base)
      const added = cloneErd()
      added['entities'].push({ ...added['entities'][0], name: 'AddedEntity' })
      expect(fingerprintOf(added)).not.toBe(base)
    })

    it('FR-073: changing a null flag, a kind, an enum value list or a key column of table T-058 changes it', () => {
      const nullFlag = cloneErd()
      nullFlag['entities'][0]['columns'][1]['required'] = !nullFlag['entities'][0]['columns'][1]['required']
      expect(fingerprintOf(nullFlag)).not.toBe(base)
      const kind = cloneErd()
      kind['entities'][0]['columns'][1]['schema']['type'] = 'number'
      expect(fingerprintOf(kind)).not.toBe(base)
      const values = cloneErd()
      const withValues = (values['entities'] as Record<string, any>[])
        .flatMap((entity) => entity['columns'] as Record<string, any>[])
        .find((column) => Array.isArray(column['schema']?.['enum']))
      withValues!['schema']['enum'].push('addedValue')
      expect(fingerprintOf(values)).not.toBe(base)
      const key = cloneErd()
      key['entities'][0]['columns'][1]['key'] = 'PK'
      expect(fingerprintOf(key)).not.toBe(base)
    })

    it('FR-073 / DR-4: adding a root key of table T-052 changes it', () => {
      const copy = cloneErd()
      copy['container']['boxes'][0]['rows'].push(['文字列', 'addedRootKey', { ja: 'x' }])
      expect(fingerprintOf(copy)).not.toBe(base)
    })

    it('FR-073: prose, defaults and seat numbers do not change it', () => {
      const copy = cloneErd()
      copy['entities'][0]['description'] = { ja: 'edited prose' }
      copy['entities'][0]['columns'][1]['meaning'] = { ja: 'edited prose' }
      copy['entities'][0]['columns'][1]['seat'] = 9999
      copy['entities'][0]['columns'][1]['schema']['default'] = 'x'
      expect(fingerprintOf(copy)).toBe(base)
    })

    it('FR-073: the guard goes red on a changed shape under an unchanged version', () => {
      const copy = cloneErd()
      copy['entities'][1]['columns'].pop()
      // Step: the version is the newest pair's, the shape is not its shape: this is the red case.
      expect(fingerprintOf(copy)).not.toBe(NEWEST.fingerprint)
    })
  })
})
