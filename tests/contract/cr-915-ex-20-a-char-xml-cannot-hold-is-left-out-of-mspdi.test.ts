// File: cr-915-ex-20-a-char-xml-cannot-hold-is-left-out-of-mspdi.test: CR-915 (PR 174, finding 4): a char XML 1.0 cannot hold is left out of the MSPDI file and counted; the document keeps it (EX-20).

import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import { documentFromJson, jsonFromDocument } from '../../src/adapter/document-codec/json-codec'
import { GRS_NOTE_KEYS } from '../../src/adapter/document-codec/mspdi-child-placement'
import { documentFromMspdi, mspdiFromDocument, type MspdiEncoding } from '../../src/adapter/document-codec/mspdi-codec'
import { readXml } from '../../src/adapter/document-codec/mspdi-xml'
import type { Document } from '../../src/entity/document-model/document/document'
import type { Passthrough, Task } from '../../src/entity/document-model/schedule/schedule'
import { readRepoFile } from '../spec-files'
import { here, shellStage } from './cr-610-file-flow-stage'

const TEMPLATE_TEXT = readRepoFile(join(process.cwd(), 'src', 'framework', 'single-html-shell', 'startup-template.json'), 'utf8')
const KNOWN_VERSION = String((JSON.parse(TEMPLATE_TEXT) as Record<string, unknown>)['grsJsonVersion'])
const SAMPLE = join(process.cwd(), 'sample-schedule', 'sample-small-website-renewal.en.xml')
const LAST_SAVED = '2026-12-25T10:00:00'

// Spec: EX-20
// Why: the XML 1.0 Char production, read apart from the codec; with the u flag a lone surrogate is one code point outside it.
const NOT_XML_CHAR = /[^\t\n\r\u0020-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/u

const opened = (text: string): Document => {
  const read = documentFromJson(text, KNOWN_VERSION)
  if (!read.ok) throw new Error('premise: the template opens')
  return read.document
}

const imported = (): Document => {
  const read = documentFromMspdi(readRepoFile(SAMPLE, 'utf8'), opened(TEMPLATE_TEXT))
  if (!read.ok) throw new Error(`premise: the sample imports, was ${read.reason}`)
  return read.document
}

const firstTask = (document: Document): Task => {
  const found = document.scheduleData.tasks?.[0]
  if (found === undefined) throw new Error('premise: the sample holds a task')
  return found
}

const withFirstTask = (document: Document, change: (task: Task) => Task): Document => ({
  ...document,
  scheduleData: {
    ...document.scheduleData,
    tasks: (document.scheduleData.tasks ?? []).map((task, index) => (index === 0 ? change(task) : task)),
  },
})

const namesOf = (xml: string): readonly string[] => [...xml.matchAll(/<Name>([^<]*)<\/Name>/g)].map((found) => found[1] ?? '')

const leftOutPlaces = (written: MspdiEncoding): readonly string[] =>
  written.leftOut.map((one) => one.at)

const expectReadable = (written: MspdiEncoding): void => {
  expect(written.text, 'every char of the file is an XML 1.0 Char').not.toMatch(NOT_XML_CHAR)
  expect(readXml(written.text).ok, 'the file reads as XML').toBe(true)
}

describe('CR-915 EX-20: a task name with a control char is written without it and counted once', () => {
  // Spec: EX-20, RS-108
  it('writes Name ab for a\\u0001b, counts one left-out place, and keeps the name in the document and in GRS JSON', () => {
    const document = withFirstTask(imported(), (task) => ({ ...task, name: 'a\u0001b' }))
    const written = mspdiFromDocument(document, LAST_SAVED)
    expectReadable(written)
    expect(namesOf(written.text)).toContain('ab')
    expect(leftOutPlaces(written)).toHaveLength(1)
    expect(leftOutPlaces(written)[0]).toMatch(/\/Project\/Tasks\/Task\[\d+\]\/Name$/)
    expect(firstTask(document).name, 'the document value is not changed').toBe('a\u0001b')
    const reopened = opened(jsonFromDocument(document, { grsJsonVersion: KNOWN_VERSION }))
    expect(firstTask(reopened).name, 'GRS JSON keeps the char').toBe('a\u0001b')
  })

  // Spec: EX-20
  it.each([
    ['U+0000 and U+0008', 'x\u0000y\u0008z', 'xyz'],
    ['U+000B, U+000C and U+001F', 'x\u000By\u000Cz\u001F', 'xyz'],
    ['U+FFFE and U+FFFF', 'x\uFFFEy\uFFFFz', 'xyz'],
    ['a lone high and a lone low surrogate', 'x\uD800y\uDC00z', 'xyz'],
  ])('leaves out %s and counts the field once', (_what, name, expected) => {
    const written = mspdiFromDocument(withFirstTask(imported(), (task) => ({ ...task, name })), LAST_SAVED)
    expectReadable(written)
    expect(namesOf(written.text)).toContain(expected)
    expect(leftOutPlaces(written)).toHaveLength(1)
  })

  // Spec: EX-20
  it('keeps a tab, a line break, a paired surrogate and U+FFFD, and counts nothing', () => {
    const name = 'a\tb\nc \u{1F600} \uFFFD'
    const written = mspdiFromDocument(withFirstTask(imported(), (task) => ({ ...task, name })), LAST_SAVED)
    expectReadable(written)
    expect(namesOf(written.text)).toContain(name)
    expect(leftOutPlaces(written)).toEqual([])
  })
})

describe('CR-915 EX-20: carried MSPDI children and the root namespace are cleaned on the same road', () => {
  // Spec: EX-20, RS-108
  it('leaves the char out of a carried child text and counts it under the element path', () => {
    const document = withFirstTask(imported(), (task) => ({
      ...task, grs: { ...task.grs, passthrough: { ...(task.grs.passthrough ?? {}), Hyperlink: 'see\u0007this' } },
    }))
    const written = mspdiFromDocument(document, LAST_SAVED)
    expectReadable(written)
    expect(written.text).toContain('<Hyperlink>seethis</Hyperlink>')
    expect(leftOutPlaces(written)).toEqual([expect.stringMatching(/\/Project\/Tasks\/Task\[\d+\]\/Hyperlink$/)])
  })

  // Spec: EX-20, EX-15
  it('leaves the char out of the imported namespace URI and counts the root attribute', () => {
    const document = imported()
    const project = document.scheduleData.project
    const carried = { ...(project?.grs?.passthrough ?? {}), [GRS_NOTE_KEYS.importedNamespace]: 'urn:a\u0002b' }
    const written = mspdiFromDocument({
      ...document,
      scheduleData: { ...document.scheduleData, project: { ...project, grs: { ...project?.grs, passthrough: carried } } },
    }, LAST_SAVED)
    expectReadable(written)
    expect(written.text).toContain('<Project xmlns="urn:ab">')
    expect(leftOutPlaces(written)).toEqual(['/Project/@xmlns'])
  })
})

interface Told {
  readonly reason: string
  readonly affectedCount: number | null
}

const exportedFromTheScreen = async (document: Document): Promise<readonly Told[]> => {
  const built = await shellStage({ document })
  const target = built.file('out.xml', new Uint8Array(0))
  await built.exportAs('IO-1', target)
  expect(built.written, 'premise: the MSPDI file was written').toEqual(['out.xml'])
  expect(new TextDecoder().decode(target.bytes()), 'the written file holds no char XML cannot hold').not.toMatch(NOT_XML_CHAR)
  return built.last().notifications.flatMap((one) => one.raisedNotifications.map((two) => ({ reason: two.reason, affectedCount: two.affectedCount })))
}

describe('CR-915 RS-108: the places EX-18 and EX-20 leave out are told on one notification, never as RS-15 (CR-915 13.9)', () => {
  // Spec: RS-108, EX-18, EX-20, NT-5
  it('a name with a control char and an unwritable key raise one RS-108 counting 2 places, and no RS-15', async () => {
    const carried: Passthrough = { 'a b': 'not a name' }
    const document = withFirstTask(here(), (task) => ({
      ...task, name: 'x\u0001y', grs: { ...task.grs, passthrough: { ...(task.grs.passthrough ?? {}), ...carried } },
    }))
    const told = await exportedFromTheScreen(document)
    expect(told.filter((one) => one.reason === 'RS-108')).toEqual([{ reason: 'RS-108', affectedCount: 2 }])
    expect(told.filter((one) => one.reason === 'RS-15'), 'RS-15 says the work did not end, but the file was written').toEqual([])
  })

  // Spec: RS-108, EX-20
  it('one place left out still carries its count of 1', async () => {
    const told = await exportedFromTheScreen(withFirstTask(here(), (task) => ({ ...task, name: 'x\u0001y' })))
    expect(told.filter((one) => one.reason === 'RS-108')).toEqual([{ reason: 'RS-108', affectedCount: 1 }])
  })

  // Spec: RS-108
  it('a clean export raises no RS-108', async () => {
    expect((await exportedFromTheScreen(here())).filter((one) => one.reason === 'RS-108')).toEqual([])
  })
})
