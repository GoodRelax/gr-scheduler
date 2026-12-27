// File: jdg-4817-the-rename-tool-reuses-a-former-name-only-once-no-risk-remains.contract.test: JDG-4817: tools/apply_glossary_renames.py record takes a former name as a new name only once no risk of collision or confusion remains.

import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'

import { afterEach, describe, expect, it, vi } from 'vitest'

const TOOL_RUN_TIMEOUT_MS = 20_000
vi.setConfig({ testTimeout: TOOL_RUN_TIMEOUT_MS })

const GLOSSARY = 'docs/spec/_source/glossary.json'
const SPEC_NOTE = 'docs/spec/notes.md'
const ROWS = 'rows.tsv'
const FORMER = '円'
const ROW_HEADER = 'key\tlanguage\tnew\tbasis\treasonEn\treasonJa'
const REUSE_ROW = `milestoneShape\tja\t${FORMER}\tJDG-4826\tThe pointer shape no longer uses the name.\tポインターの形が名を使わなくなった。`

interface Ran {
  readonly status: number | null
  readonly out: string
}

interface Rename {
  readonly from: string
  readonly xLanguage: string
  readonly xAppliedToSpec?: boolean
  readonly reason?: { readonly en: string; readonly ja: string }
}

interface Term {
  readonly key: string
  readonly label: { readonly en: string; readonly ja: string }
  readonly xUses: readonly string[]
  readonly renames?: readonly Rename[]
}

// Spec: JDG-4826
const pointerShape = (applied: boolean): Term => ({
  key: 'pointerShape',
  label: { en: 'Hollow Circle', ja: '白抜きの円' },
  xUses: ['spec'],
  renames: [{ from: FORMER, xLanguage: 'ja', ...(applied ? {} : { xAppliedToSpec: false }) }],
})

const MILESTONE: Term = { key: 'milestoneShape', label: { en: 'Milestone Shape', ja: '丸' }, xUses: ['spec'] }

const trees: string[] = []

// Summary: The helper shall build a temporary tree holding the given terms, files and record rows.
const treeWith = (terms: readonly Term[], files: Readonly<Record<string, string>>, row: string = REUSE_ROW): string => {
  const root = mkdtempSync(join(tmpdir(), 'jdg-4817-reuse-'))
  trees.push(root)
  const all: Record<string, string> = {
    ...files,
    [GLOSSARY]: `${JSON.stringify({ terms }, null, 1)}\n`,
    [ROWS]: `${ROW_HEADER}\n${row}\n`,
  }
  for (const [path, text] of Object.entries(all)) {
    mkdirSync(dirname(join(root, path)), { recursive: true })
    writeFileSync(join(root, path), text, 'utf8')
  }
  return root
}

// Summary: The helper shall run record of the rename tool on the tree and return its exit status and output.
const record = (root: string): Ran => {
  const body = [
    'import sys',
    "sys.path.insert(0, 'tools')",
    'import apply_glossary_renames as tool',
    'tool.set_root(sys.argv[1])',
    'sys.exit(tool.main(["record", sys.argv[2]]))',
  ].join('\n')
  const ran = spawnSync('python', ['-c', body, root, join(root, ROWS)], {
    cwd: process.cwd(),
    encoding: 'utf8',
    env: { ...process.env, PYTHONIOENCODING: 'utf-8' },
  })
  expect(ran.error, 'python could not be started').toBeUndefined()
  return { status: ran.status, out: `${ran.stdout}${ran.stderr}` }
}

// Summary: The helper shall return the term of the tree's glossary with the given key.
const termOf = (root: string, key: string): Term | undefined =>
  (JSON.parse(readFileSync(join(root, GLOSSARY), 'utf8')) as { readonly terms: readonly Term[] }).terms.find((t) => t.key === key)

afterEach(() => {
  for (const root of trees.splice(0)) rmSync(root, { recursive: true, force: true })
})

describe('JDG-4817: a former name is not reused for another term until no risk of collision or confusion remains', () => {
  it('Given the old meaning is applied away and written nowhere, When the reuse is recorded with its reason, Then record takes it', () => {
    const root = treeWith([pointerShape(true), MILESTONE], { [SPEC_NOTE]: '| PK-5 | 白抜きの円 |\n' })
    const ran = record(root)
    expect(ran.status, ran.out).toBe(0)
    const milestone = termOf(root, 'milestoneShape')
    expect(milestone?.label.ja).toBe(FORMER)
    expect(milestone?.renames?.[0]?.reason?.ja, 'the reuse reason is written in the rename record').toBe('ポインターの形が名を使わなくなった。')
  })

  it('Given the old meaning still stands delimited in the specification, When the reuse is recorded, Then record refuses it', () => {
    const root = treeWith([pointerShape(true), MILESTONE], { [SPEC_NOTE]: `| PK-5 | ${FORMER} |\n` })
    const ran = record(root)
    expect(ran.status, ran.out).toBe(1)
    expect(ran.out).toContain('1 delimited place(s) still write it')
    expect(termOf(root, 'milestoneShape')?.label.ja, 'nothing is written on a refusal').toBe('丸')
  })

  it('Given the old meaning still stands in the outward texts and the frozen contracts, When the reuse is recorded, Then record refuses it', () => {
    const quoted = `the shape \`${FORMER}\``
    const root = treeWith([pointerShape(true), MILESTONE], {
      'docs/spec/_source/agent-api-members.json': `${JSON.stringify({ note: quoted })}\n`,
      'docs/spec/_source/grs-document.schema.json': `${JSON.stringify({ description: quoted })}\n`,
      'README.md': `${quoted}\n`,
      'docs/about/index.html': `<p>${quoted}</p>\n`,
      'docs/guides/schedule-to-grs-json/prompt-ja.md': `${quoted}\n`,
      'docs/release-notes/Beta-1.md': `${quoted}\n`,
    })
    const ran = record(root)
    expect(ran.status, ran.out).toBe(1)
    // Why: a published release note keeps the name it shipped with, so 5 places count and the note does not.
    expect(ran.out).toContain('5 delimited place(s) still write it')
  })

  it('Given the rename away from the former name is still pending, When the reuse is recorded, Then record refuses it', () => {
    const ran = record(treeWith([pointerShape(false), MILESTONE], {}))
    expect(ran.status, ran.out).toBe(1)
    expect(ran.out).toContain('the rename away from it is still pending (pointerShape)')
  })

  it('Given the row gives no reason for the reuse, When the reuse is recorded, Then record refuses it', () => {
    const ran = record(treeWith([pointerShape(true), MILESTONE], {}, `milestoneShape\tja\t${FORMER}\tJDG-4826\t\t`))
    expect(ran.status, ran.out).toBe(1)
    expect(ran.out).toContain('no reason for the reuse')
  })
})
