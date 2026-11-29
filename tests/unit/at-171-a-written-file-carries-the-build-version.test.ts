// AT-171 spec-only tests: the page head carries the build version, and a written GRS JSON carries it as buildVersionUtc.

import { readRepoFile } from '../spec-files'
import { join } from 'node:path'

import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { documentFromJson, jsonFromDocument } from '../../src/adapter/document-codec/document-codec'
import type { Document } from '../../src/entity/document-model/document/document'
import { readBuildVersionUtc } from '../../src/framework/single-html-shell/document-file-flow'

const BUILD_VERSION = '2026-11-29T08:36:18Z'
const META_SELECTOR = 'meta[name="grs-build-version"]'

const TEMPLATE_TEXT = readRepoFile(
  join(process.cwd(), 'src', 'framework', 'single-html-shell', 'startup-template.json'),
  'utf8',
)

function templateDocument(): Document {
  const read = documentFromJson(TEMPLATE_TEXT)
  if (!read.ok) throw new Error('precondition: the startup template is not GRS JSON')
  return read.document
}

function templateSchemaVersion(): string {
  const root = JSON.parse(TEMPLATE_TEXT) as Record<string, unknown>
  const version = root['schemaVersionUtc'] ?? root['schemaVersion']
  if (typeof version !== 'string') throw new Error('precondition: the startup template carries no format version')
  return version
}

const holder = globalThis as { document?: unknown }
let savedDocument: unknown
let hadDocument = false

// Why: the page head is stubbed with the one meta the build writes; any other selector finds nothing.
function pageHeadWith(content: string | null): void {
  holder.document = {
    querySelector: (selector: string) =>
      selector === META_SELECTOR && content !== null ? { getAttribute: (name: string) => (name === 'content' ? content : null) } : null,
  }
}

beforeEach(() => {
  hadDocument = 'document' in holder
  savedDocument = holder.document
})

afterEach(() => {
  if (hadDocument) holder.document = savedDocument
  else delete holder.document
})

// Spec: AT-171, DR-4
describe('AT-171 the build version is read from the page head', () => {
  it('AT-171 / DR-4: a meta grs-build-version holding a UTC second gives that value', () => {
    pageHeadWith(BUILD_VERSION)
    expect(readBuildVersionUtc()).toBe(BUILD_VERSION)
  })

  it('AT-171: a page head without the meta gives no build version (the key is optional)', () => {
    pageHeadWith(null)
    expect(readBuildVersionUtc()).toBeNull()
  })

  it('AT-171: no page at all (no globalThis.document) gives no build version', () => {
    delete holder.document
    expect(readBuildVersionUtc()).toBeNull()
  })

  it('AT-171: content that is not a UTC second gives no build version', () => {
    for (const malformed of ['', 'dev', '2026-11-29', '2026-11-29T08:36:18', '2026-11-29T08:36:18+09:00', '2026-11-29 08:36:18Z']) {
      pageHeadWith(malformed)
      expect(readBuildVersionUtc(), `content ${JSON.stringify(malformed)}`).toBeNull()
    }
  })
})

// Spec: AT-171, DR-4
describe('DR-4 a written GRS JSON carries buildVersionUtc at its root', () => {
  it('DR-4 / AT-171: writing with a build version puts buildVersionUtc at the root with that value', () => {
    const text = jsonFromDocument(templateDocument(), { schemaVersionUtc: templateSchemaVersion(), buildVersionUtc: BUILD_VERSION })
    const root = JSON.parse(text) as Record<string, unknown>
    expect(root['buildVersionUtc']).toBe(BUILD_VERSION)
  })

  it('DR-4: $schema stays the first key when buildVersionUtc is written', () => {
    const text = jsonFromDocument(templateDocument(), { schemaVersionUtc: templateSchemaVersion(), buildVersionUtc: BUILD_VERSION })
    expect(Object.keys(JSON.parse(text) as Record<string, unknown>)[0]).toBe('$schema')
  })

  it('AT-171: writing without a build version writes no buildVersionUtc key', () => {
    const text = jsonFromDocument(templateDocument(), { schemaVersionUtc: templateSchemaVersion() })
    expect(Object.keys(JSON.parse(text) as Record<string, unknown>)).not.toContain('buildVersionUtc')
  })

  it('AT-171: the build version is only for debugging -- a file carrying it is still read', () => {
    const text = jsonFromDocument(templateDocument(), { schemaVersionUtc: templateSchemaVersion(), buildVersionUtc: BUILD_VERSION })
    expect(documentFromJson(text).ok).toBe(true)
  })
})
