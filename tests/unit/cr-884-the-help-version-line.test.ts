// File: cr-884-the-help-version-line.test: CR-884: the help shows the GRS build version and the GRS JSON shape version on one line above the copyright row (IMPS-2011, SCN-112).

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { DisplayLanguage, HelpWindow, ScreenView } from '../../src/adapter/screen-renderer/screen-renderer'
import startupTemplateManifest from '../../src/framework/single-html-shell/startup-template-manifest.json'
import { REPOSITORY_ADDRESS, anchorsTo, DICTIONARY, viewOf } from '../contract/dfc-3000-help-stage'
import { oneByRole, surfaceOf, wire, type FakeElement } from '../fixtures/fake-browser'

// Spec: SCN-112
const BUILT_AT = '2026-12-12T09:29:01Z'
const KNOWN_SCHEMA: string = startupTemplateManifest.grsJsonVersion
const NEWER_DOCUMENT_SCHEMA = KNOWN_SCHEMA.replace(/^(\d+)\.(\d+)\.\d+$/, (_all, major: string, minor: string) => `${major}.${Number(minor) + 1}.0`)
const META_SELECTOR = 'meta[name="grs-built-at"]'

type VersionPart = 'buildVersion' | 'schemaVersion'

// Spec: FR-038, FR-069, IMPS-2011
function wordOf(part: VersionPart, language: DisplayLanguage, value: string): string {
  const entries = (DICTIONARY as unknown as { readonly helpLegal: readonly { readonly part: string; readonly text: Record<string, string> }[] })
    .helpLegal
  const word = entries.find((one) => one.part === part)?.text[language]
  if (word === undefined) throw new Error(`the dictionary has no helpLegal ${part} in ${language}`)
  return word.split('{version}').join(value)
}

const holder = globalThis as { document?: unknown }
let savedDocument: unknown
let hadDocument = false

beforeEach(() => {
  hadDocument = 'document' in holder
  savedDocument = holder.document
})

afterEach(() => {
  if (hadDocument) holder.document = savedDocument
  else delete holder.document
  vi.resetModules()
})

// Why: the page head is read once, when document-file-flow loads, so the stub stands before the shell is imported.
async function helpOnABuiltPage(): Promise<HelpWindow['helpLegal'] | undefined> {
  holder.document = {
    querySelector: (selector: string) =>
      selector === META_SELECTOR ? { getAttribute: (name: string) => (name === 'content' ? BUILT_AT : null) } : null,
  }
  vi.resetModules()
  const { shell, taskGroupDocument, keyOf } = await import('./cr-541-stage')
  const opened = { ...taskGroupDocument([]), grsJsonVersion: NEWER_DOCUMENT_SCHEMA }
  const bench = shell(opened)
  try {
    bench.send(keyOf('F1'))
    return bench.last().helpWindow?.helpLegal
  } finally {
    bench.restore()
  }
}

// Spec: FR-069, IMPS-2011, SCN-112
describe('IMPS-2011 -- the shell fills the version line from the page stamp and the shape the GRS knows', () => {
  // Why: the opened document carries a newer grsJsonVersion, as after RS-63; the real open path is left to the e2e layer.
  it('the build version and the known GRS JSON shape version, never the opened document version', async () => {
    const legal = await helpOnABuiltPage()
    expect(legal?.buildVersion).toBe(wordOf('buildVersion', 'ja', BUILT_AT))
    expect(legal?.schemaVersion).toBe(wordOf('schemaVersion', 'ja', KNOWN_SCHEMA))
    expect(JSON.stringify(legal), 'the opened document grsJsonVersion stays off the line').not.toContain(NEWER_DOCUMENT_SCHEMA)
  })
})

// Spec: FR-069, IMPS-2011, IMPS-1086
function drawnHelpWith(language: DisplayLanguage, legal: HelpWindow['helpLegal']): FakeElement {
  const view = viewOf(language, language, true)
  const modal = view.helpWindow
  if (modal === undefined || modal === null) throw new Error('premise: the help is open')
  const shown: ScreenView = { ...view, helpWindow: { ...modal, helpLegal: legal } }
  const built = wire({ preference: 'light', hue: 214 }, { 'App Header': 56 })
  surfaceOf(built).showScreenView(shown)
  return oneByRole(built.root(), 'Help Window')
}

function rowOfThree(help: FakeElement): FakeElement {
  const anchors = anchorsTo(help, REPOSITORY_ADDRESS)
  expect(anchors, 'premise: one copyright link').toHaveLength(1)
  for (let at: FakeElement | null = anchors[0]!; at !== null && at !== help; at = at.parentNode) {
    if (at.children.length === 3) return at
  }
  throw new Error('no row of three items holds the copyright link')
}

const legalWith = (language: DisplayLanguage, build: string | null): HelpWindow['helpLegal'] => ({
  licensedUnder: 'LicensedUnderHere',
  fullText: 'FullTextHere',
  buildVersion: build === null ? '' : wordOf('buildVersion', language, build),
  schemaVersion: build === null ? '' : wordOf('schemaVersion', language, KNOWN_SCHEMA),
})

// Spec: FR-069, IMPS-2011, SCN-112
describe('IMPS-2011 -- the version line stands right above the row of three, build first', () => {
  it.each(['ja', 'en'] as const)('%s', (language) => {
    const help = drawnHelpWith(language, legalWith(language, BUILT_AT))
    const row = rowOfThree(help)
    const siblings = row.parentNode?.children ?? []
    const line = siblings[siblings.indexOf(row) - 1]
    expect(line, 'a line stands right above the row of three').toBeDefined()
    expect(line!.children.map((one) => one.textContent)).toEqual([
      wordOf('buildVersion', language, BUILT_AT),
      wordOf('schemaVersion', language, KNOWN_SCHEMA),
    ])
  })

  it('the two values keep their stamped spelling in either help language', () => {
    for (const language of ['ja', 'en'] as const) {
      const help = drawnHelpWith(language, legalWith(language, BUILT_AT))
      expect(help.textContent).toContain(BUILT_AT)
      expect(help.textContent).toContain(KNOWN_SCHEMA)
    }
  })

  it('a page that stamps no version draws no version line', () => {
    const help = drawnHelpWith('en', legalWith('en', null))
    const row = rowOfThree(help)
    const siblings = row.parentNode?.children ?? []
    expect(siblings[siblings.length - 1], 'the row of three is the last row').toBe(row)
    expect(help.textContent).not.toContain(KNOWN_SCHEMA)
  })
})
