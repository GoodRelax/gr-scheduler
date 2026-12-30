// File: fr-068-the-guide-prompt-examples-open-in-grs.contract.test: FR-068: each guide prompt in docs/guides/schedule-to-grs-json/ is the in-app prompt with its file names, and its worked example opens in GRS.

import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import { documentFromJson } from '../../src/adapter/document-codec/document-codec'
import { validateImportedDocument } from '../../src/use-case/validate-imported-document/validate-imported-document'

const GUIDE = join(process.cwd(), 'docs', 'guides', 'schedule-to-grs-json')
const SCHEMA = join(process.cwd(), 'docs', 'spec', '_source', 'grs-document.schema.json')
const IN_APP_PROMPT = join(process.cwd(), 'src', 'use-case', 'import-schedule-from-image', 'image-to-grs-json-prompt.json')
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
  readonly $ref?: string
  readonly $defs?: Readonly<Record<string, SchemaNode>>
}

const schemaRoot = (): SchemaNode => JSON.parse(textOf(SCHEMA)) as SchemaNode

// Why: a dotted key path is walked through the schema's properties, so a renamed or removed key is not found.
function isSchemaKeyPath(path: string): boolean {
  const root = schemaRoot()
  const resolved = (node: SchemaNode | undefined): SchemaNode | undefined =>
    node?.$ref?.startsWith('#/$defs/') === true ? root.$defs?.[node.$ref.slice('#/$defs/'.length)] : node
  let node: SchemaNode | undefined = root
  for (const key of path.split('.')) node = resolved(resolved(node)?.properties?.[key])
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
  const verdict = validateImportedDocument({ document: decoded.document, byteLength: Buffer.byteLength(text), emptyRowTaskUids: [], fileFormat: 'grsJson' })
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
    const exampleTasks = exampleOf(language)['tasks'] as readonly Record<string, unknown>[]
    for (const task of exampleTasks) expect(task).not.toHaveProperty('percentComplete')
    expect((decoded.document.scheduleData.tasks ?? []).length).toBe(exampleTasks.length)
    expect(decoded.clampedCount).toBe(0)
    expect(decoded.recountedCount).toBe(0)
  })
})

// Why: the guide copies the in-app prompt by hand (DFC-1796); only these lines differ, where the guide names the attached
// grs-skeleton.json and the in-app prompt names the json block it appends. Each pair is [in-app text, guide text].
const GUIDE_FILE_NAMES: Readonly<Record<(typeof LANGUAGES)[number], readonly (readonly [string, string])[]>> = {
  ja: [
    [
      "- 形の正（JSON Schema 2020-12）: このプロンプトと一緒に渡したファイル grs-document.schema.json。スキーマに厳密に従う\n- 土台の文書: 本文の後ろの `json` の囲み",
      "- grs-skeleton.json: 空の GRS 文書。grs-skeleton.json を土台にする\n- grs-document.schema.json: 形の正（JSON Schema 2020-12）。添付があればスキーマに厳密に従う",
    ],
    [
      "書かなければ土台のプロジェクトカレンダー（",
      "書かなければ grs-skeleton.json のプロジェクトカレンダー（",
    ],
    [
      "1. 土台の文書を丸ごとコピーし、次の所だけを書き換える。それ以外の値（calendars・grsJsonVersion など）は変えない。",
      "1. grs-skeleton.json を丸ごとコピーし、次の所だけを書き換える。それ以外の値（\"$schema\"・calendars・grsJsonVersion など）は変えず、\"$schema\" を GRS が書く先頭の鍵のまま残す。",
    ],
  ],
  en: [
    [
      "- The authority on the shape (JSON Schema 2020-12): the file grs-document.schema.json attached with this prompt. Follow the schema strictly\n- The base document: the `json` block after this text",
      "- grs-skeleton.json: an empty GRS document. Use grs-skeleton.json as the base\n- grs-document.schema.json: the authority on the shape (JSON Schema 2020-12). If attached, follow the schema strictly",
    ],
    [
      "keep the base document's project calendar",
      "keep grs-skeleton.json's project calendar",
    ],
    [
      "1. Copy the base document whole and change only the following. Leave every other value (calendars, grsJsonVersion and so on) unchanged.",
      "1. Copy grs-skeleton.json whole and change only the following. Leave every other value (\"$schema\", calendars, grsJsonVersion and so on) unchanged, and keep \"$schema\" as the first key, where GRS writes \"$schema\".",
    ],
  ],
}

function guidePromptOf(language: (typeof LANGUAGES)[number]): string {
  const guide = textOf(join(GUIDE, `prompt-${language}.md`))
  const fence = /````text\n([\s\S]*?)\n````/.exec(guide)
  if (fence?.[1] === undefined) throw new Error(`prompt-${language}.md holds no prompt block`)
  return fence[1]
}

// Why: the generated prompt is read, not the manuscript, so the settings values the manuscript names ({{S-482}}) are printed.
function inAppPromptOf(language: (typeof LANGUAGES)[number]): string {
  const generated = JSON.parse(textOf(IN_APP_PROMPT)) as Readonly<Record<string, unknown>>
  const prompt = generated[language]
  if (typeof prompt !== 'string') throw new Error(`image-to-grs-json-prompt.json holds no ${language} prompt`)
  return prompt
}

// Spec: CP-64
describe('FR-068 (MUST): the guide prompt is the in-app prompt with the guide file names', () => {
  it.each(LANGUAGES)('each %s line the guide swaps stands once in the in-app prompt', (language) => {
    const inApp = inAppPromptOf(language)
    expect(GUIDE_FILE_NAMES[language].filter(([from]) => inApp.split(from).length !== 2).map(([from]) => from)).toEqual([])
  })

  it.each(LANGUAGES)('the %s guide prompt equals the in-app prompt after the swaps', (language) => {
    const swapped = GUIDE_FILE_NAMES[language].reduce((text, [from, to]) => text.replace(from, to), inAppPromptOf(language))
    expect(guidePromptOf(language)).toBe(swapped)
  })
})
