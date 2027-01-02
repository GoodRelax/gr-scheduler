// File: cr-918-w2-a-saved-document-opens-after-the-settings-names-change.contract.test: CR-918 W2: the settings panel names changed outside the frozen GRS JSON contract (JDG-4827), so a document saved before the change opens with every value it saved.

import { readRepoFile } from '../spec-files'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import { documentFromJson, jsonFromDocument } from '../../src/adapter/document-codec/document-codec'

type Loose = Record<string, unknown>

const read = (...path: readonly string[]): string => readRepoFile(join(process.cwd(), ...path), 'utf8')

// Why: a document saved by GRS JSON 1.0.0, before CR-918, is the saved document the change must keep opening.
const SAVED = JSON.parse(read('tests', 'fixtures', 'dfc-2410-progress-2026-10-10c.beta.json')) as Loose
const SCHEMA = JSON.parse(read('docs', 'spec', '_source', 'grs-document.schema.json')) as Loose
const GLOSSARY = JSON.parse(read('docs', 'spec', '_source', 'glossary.json')) as { readonly terms: readonly Loose[] }

const settingsOf = (document: Loose): Loose => document['documentSettings'] as Loose
const firstTaskGroupId = ((SAVED['scheduleData'] as Loose)['taskGroups'] as readonly Loose[])[0]?.['id'] as string

// Spec: K-67, K-110, K-141, K-142, K-144, K-145
const TOP_VALUES: Loose = {
  dayWidthPx: 12.5,
  pinnedTaskGroupIds: [firstTaskGroupId],
  fitDayRange: { type: 'fixed', firstDay: '2026-10-01', lastDay: '2026-12-31' },
  viewTimeZone: { type: 'fixed', utcOffset: '+09:00' },
  additionalTimeZones: [{ utcOffset: '-05:00', zoneNameType: 'standard' }],
}
// Spec: K-77, K-83, K-84, K-122, K-123
const ELEMENT_VALUES: Loose = {
  isPlanBarVisible: false,
  isActualBarVisible: false,
  isBaselineOutlineVisible: true,
  isDependencyLineVisible: false,
  isTaskGroupGridLinesVisible: false,
}

// Why: every value differs from its default, so a value the read path dropped would show.
const savedText = (): string => {
  const settings = settingsOf(SAVED)
  const elements = settings['scheduleCanvasElements'] as Loose
  return JSON.stringify({
    ...SAVED,
    documentSettings: { ...settings, ...TOP_VALUES, scheduleCanvasElements: { ...elements, ...ELEMENT_VALUES } },
  })
}

describe('CR-918 W2 -- the renamed settings keep their frozen keys', () => {
  const properties = ((SCHEMA['properties'] as Loose)['documentSettings'] as Loose)['properties'] as Loose
  const elements = (properties['scheduleCanvasElements'] as Loose)['properties'] as Loose

  it.each(Object.keys(TOP_VALUES))('documentSettings.%s is still a key of the GRS JSON schema', (key) => {
    expect(properties).toHaveProperty(key)
  })

  it.each(Object.keys(ELEMENT_VALUES))('scheduleCanvasElements.%s is still a key of the GRS JSON schema', (key) => {
    expect(elements).toHaveProperty(key)
  })

  it.each([...Object.keys(TOP_VALUES), ...Object.keys(ELEMENT_VALUES)])(
    'the glossary term %s keeps its key and records each changed name as a former name of CR-918',
    (key) => {
      const term = GLOSSARY.terms.find((one) => one['key'] === key)
      expect(term, `glossary term ${key}`).toBeDefined()
      const renames = (term?.['renames'] ?? []) as readonly Loose[]
      const cr918 = renames.filter((one) => one['version'] === 'CR-918')
      for (const one of cr918) {
        expect(one['xLanguage']).toMatch(/^(ja|en)$/)
        expect((term?.['label'] as Loose)[one['xLanguage'] as string]).not.toBe(one['from'])
      }
    },
  )
})

describe('CR-918 W2 -- a document saved before the change still opens', () => {
  it('GIVEN a GRS JSON 1.0.0 document that sets every renamed setting WHEN GRS reads it THEN GRS opens it without a refusal', () => {
    const decoded = documentFromJson(savedText())
    expect(decoded.ok, decoded.ok ? '' : JSON.stringify(decoded)).toBe(true)
  })

  it('GIVEN the opened document WHEN GRS writes it again THEN every renamed setting keeps the value and the key it was saved with', () => {
    const decoded = documentFromJson(savedText())
    if (!decoded.ok) throw new Error('premise: the saved document opens')
    const written = settingsOf(JSON.parse(jsonFromDocument(decoded.document)) as Loose)
    for (const [key, value] of Object.entries(TOP_VALUES)) expect(written[key], key).toEqual(value)
    const writtenElements = written['scheduleCanvasElements'] as Loose
    for (const [key, value] of Object.entries(ELEMENT_VALUES)) expect(writtenElements[key], key).toEqual(value)
  })
})
