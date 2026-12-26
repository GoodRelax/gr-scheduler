// FR-068: the worked example of each guide prompt in docs/guides/schedule-to-grs-json/, merged into its base document, opens in GRS.

import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import { documentFromJson } from '../../src/adapter/document-codec/document-codec'
import { validateImportedDocument } from '../../src/use-case/validate-imported-document/validate-imported-document'

const GUIDE = join(process.cwd(), 'docs', 'guides', 'schedule-to-grs-json')
const SCHEMA = join(process.cwd(), 'docs', 'spec', '_source', 'grs-document.schema.json')
const LANGUAGES = ['ja', 'en'] as const
const EXAMPLE_HEADINGS = { ja: '## 形の例', en: '## A worked example' } as const

interface ScheduleDataRows {
  readonly [key: string]: unknown
}

// Why: the guide says the example replaces these two lists of the base document's scheduleData and nothing else.
const EXAMPLE_KEYS = ['tasks', 'taskGroups'] as const

const textOf = (path: string): string => readFileSync(path, 'utf8').replace(/\r\n/g, '\n')

function exampleOf(language: (typeof LANGUAGES)[number]): ScheduleDataRows {
  const guide = textOf(join(GUIDE, `prompt-${language}.md`))
  const fence = /```json\n([\s\S]*?)\n```/.exec(guide)
  if (fence?.[1] === undefined) throw new Error(`prompt-${language}.md holds no json example`)
  return JSON.parse(fence[1]) as ScheduleDataRows
}

function skeleton(): Record<string, unknown> {
  return JSON.parse(textOf(join(GUIDE, 'grs-skeleton.json'))) as Record<string, unknown>
}

function mergedDocument(language: (typeof LANGUAGES)[number]): string {
  const base = skeleton()
  const example = exampleOf(language)
  const scheduleData = { ...(base['scheduleData'] as Record<string, unknown>) }
  for (const key of EXAMPLE_KEYS) scheduleData[key] = example[key]
  return JSON.stringify({ ...base, scheduleData })
}

interface SchemaNode {
  readonly properties?: Readonly<Record<string, SchemaNode>>
}

const schemaRoot = (): SchemaNode => JSON.parse(textOf(SCHEMA)) as SchemaNode

// Why: a dotted key path is walked through the schema's properties, so a renamed or removed key is not found.
function isSchemaKeyPath(path: string): boolean {
  let node: SchemaNode | undefined = schemaRoot()
  for (const key of path.split('.')) node = node?.properties?.[key]
  return node !== undefined
}

// Why: the key name the example sits under is read from the schema, so a rename of scheduleData's lists is seen here.
function scheduleDataKeys(): readonly string[] {
  return Object.keys(schemaRoot().properties?.['scheduleData']?.properties ?? {})
}

// Why: the prose before the example names keys in backticks (the stale `schedule` sat there); a bare or dotted name is a key path.
function keyPathsNamedBeforeExample(language: (typeof LANGUAGES)[number]): readonly string[] {
  const guide = textOf(join(GUIDE, `prompt-${language}.md`))
  const from = guide.indexOf(EXAMPLE_HEADINGS[language])
  const to = guide.indexOf('```json', from)
  if (from < 0 || to < 0) throw new Error(`prompt-${language}.md has no worked example section`)
  const spans = [...guide.slice(from, to).matchAll(/`([^`]+)`/g)].map((one) => one[1] ?? '')
  return spans.filter((one) => /^[A-Za-z][A-Za-z0-9]*(\.[A-Za-z][A-Za-z0-9]*)*$/.test(one))
}

// Spec: FR-023, OP-5
// Why: the file open runs the codec, then the T-220 checks of FR-023; a document passes only when both say yes.
function opened(text: string): { readonly decoded: ReturnType<typeof documentFromJson>; readonly refusals: readonly unknown[] } {
  const decoded = documentFromJson(text, greatestKnownVersion())
  if (!decoded.ok) return { decoded, refusals: [] }
  const verdict = validateImportedDocument({ document: decoded.document, byteLength: Buffer.byteLength(text), emptyRowTaskUids: [] })
  return { decoded, refusals: verdict.ok ? [] : verdict.refusals }
}

const greatestKnownVersion = (): string => {
  const schema = JSON.parse(textOf(SCHEMA)) as { readonly 'x-grsChanges': readonly { readonly grsJsonVersion: string }[] }
  const versions = schema['x-grsChanges'].map((row) => row.grsJsonVersion).filter((one) => /^\d+\.\d+\.\d+$/.test(one))
  const last = versions[versions.length - 1]
  if (last === undefined) throw new Error('the schema names no semver version')
  return last
}

// Why: check 75 validates the example against the schema alone; the file open adds the T-220 checks, the version rule and the recount.
describe('FR-068 (MUST): the guide prompt example opens in GRS', () => {
  it.each(LANGUAGES)('the %s example holds only the lists the guide says it replaces', (language) => {
    expect(Object.keys(exampleOf(language)).sort()).toEqual([...EXAMPLE_KEYS].sort())
  })

  it.each(LANGUAGES)('every list the %s example names is a key of scheduleData in the schema', (language) => {
    for (const key of Object.keys(exampleOf(language))) expect(scheduleDataKeys()).toContain(key)
  })

  it.each(LANGUAGES)('every key the %s guide names before the example is a key of the schema', (language) => {
    const named = keyPathsNamedBeforeExample(language)
    expect(named).toContain('scheduleData')
    expect(named.filter((path) => !isSchemaKeyPath(path))).toEqual([])
  })

  it('the base document opens without a fault or a refusal', () => {
    const { decoded, refusals } = opened(JSON.stringify(skeleton()))
    expect(decoded.ok ? 'opened' : decoded.faults).toBe('opened')
    expect(refusals).toEqual([])
  })

  it.each(LANGUAGES)('the %s example merged into the base document opens without a fault, a refusal, a clamp or a recount', (language) => {
    const { decoded, refusals } = opened(mergedDocument(language))
    expect(decoded.ok ? 'opened' : decoded.faults).toBe('opened')
    expect(refusals).toEqual([])
    if (!decoded.ok) return
    expect((decoded.document.scheduleData.tasks ?? []).length).toBe((exampleOf(language)['tasks'] as readonly unknown[]).length)
    expect(decoded.clampedCount).toBe(0)
    expect(decoded.recountedCount).toBe(0)
  })
})
