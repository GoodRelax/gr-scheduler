// File: cr-915-ex-17-19-a-note-key-never-reaches-mspdi.test: CR-915 (BGQA84 Q6): a key that starts with # is a note GRS keeps for itself; it rides every road and never reaches MSPDI (EX-17 to EX-19, table T-748).

import { readdirSync } from 'node:fs'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import { agentApiMembers, type AgentApiWiring } from '../../src/adapter/agent-api-endpoint/agent-api-members'
import type { AgentSnapshot } from '../../src/adapter/agent-api-endpoint/snapshot-source'
import { documentFromJson, jsonFromDocument } from '../../src/adapter/document-codec/json-codec'
import { GRS_NOTE_KEYS } from '../../src/adapter/document-codec/mspdi-child-placement'
import { documentFromMspdi, mspdiFromDocument } from '../../src/adapter/document-codec/mspdi-codec'
import { readXml, type XmlElement } from '../../src/adapter/document-codec/mspdi-xml'
import { DEFAULT_TASK_GROUP_NAME } from '../../src/adapter/screen-renderer/screen-renderer'
import type { Document } from '../../src/entity/document-model/document/document'
import { NOT_STORED_LIMITS, type EditHistory } from '../../src/entity/document-model/edit-history/edit-history'
import type { Passthrough, Task } from '../../src/entity/document-model/schedule/schedule'
import { emptySelection } from '../../src/entity/document-model/selection/selection'
import type { ChangeStep } from '../../src/use-case/apply-document-change/apply-document-change'
import { emptyChangeWatchers } from '../../src/use-case/notify-change-watchers/notify-change-watchers'
import { readRepoFile } from '../spec-files'
import { specTable } from './spec-table'

const TEMPLATE_TEXT = readRepoFile(join(process.cwd(), 'src', 'framework', 'single-html-shell', 'startup-template.json'), 'utf8')
const KNOWN_VERSION = String((JSON.parse(TEMPLATE_TEXT) as Record<string, unknown>)['grsJsonVersion'])
const SAMPLES = join(process.cwd(), 'sample-schedule')
const SAMPLE = 'sample-small-website-renewal.en.xml'
const PARTNER_NAMESPACE = 'http://schemas.microsoft.com/project'
const LAST_SAVED = '2026-12-25T10:00:00'
const NOTE_KEYS: readonly string[] = Object.values(GRS_NOTE_KEYS)

const opened = (text: string): Document => {
  const read = documentFromJson(text, KNOWN_VERSION)
  if (!read.ok) throw new Error(`premise: the document opens, was ${JSON.stringify(read.faults).slice(0, 300)}`)
  return read.document
}

const imported = (file: string = SAMPLE): Document => {
  const read = documentFromMspdi(readRepoFile(join(SAMPLES, file), 'utf8'), opened(TEMPLATE_TEXT))
  if (!read.ok) throw new Error(`premise: ${file} imports, was ${read.reason}`)
  return read.document
}

const saved = (document: Document): string => jsonFromDocument(document, { grsJsonVersion: KNOWN_VERSION })

const tasksOf = (document: Document): readonly Task[] => document.scheduleData.tasks ?? []

const taskByOutline = (document: Document, outline: string): Task => {
  const found = tasksOf(document).find((one) => one.grs.passthrough?.[GRS_NOTE_KEYS.importedOutlineNumber] === outline)
  if (found === undefined) throw new Error(`premise: a task was imported at ${outline}`)
  return found
}

const notesOf = (document: Document): unknown => ({
  project: document.scheduleData.project?.grs?.passthrough?.[GRS_NOTE_KEYS.importedNamespace],
  tasks: tasksOf(document).map((task) => [
    task.uid,
    task.grs.passthrough?.[GRS_NOTE_KEYS.importedOutlineNumber],
    task.grs.passthrough?.[GRS_NOTE_KEYS.stopCountedFrom],
  ]),
})

// Spec: EX-18
// Why: read by the tag text itself, independent of the codec's reader: every element name must be an NCName.
const TAG_NAME = /<\/?([^\s>/!?]+)/g
const NCNAME_OF_ASCII = /^[A-Za-z_][-.0-9A-Za-z_\u00B7\u00C0-\uFFFD]*$/u

const elementNamesOf = (xml: string): readonly string[] => [...xml.matchAll(TAG_NAME)].map((found) => found[1] ?? '')

const parsedRoot = (xml: string): XmlElement => {
  const reading = readXml(xml)
  if (!reading.ok) throw new Error(`the written MSPDI is no XML: ${JSON.stringify(reading.fault)}`)
  return reading.root
}

const childOf = (element: XmlElement, name: string): XmlElement | undefined => element.children.find((one) => one.name === name)

const writtenTask = (xml: string, uid: number): XmlElement => {
  const found = childOf(parsedRoot(xml), 'Tasks')?.children.find((task) => childOf(task, 'UID')?.text === String(uid))
  if (found === undefined) throw new Error(`task ${String(uid)} was not written`)
  return found
}

const expectNoNoteElement = (xml: string, road: string): void => {
  const names = elementNamesOf(xml)
  expect(names.length, `${road}: premise, the file holds elements`).toBeGreaterThan(0)
  expect(names.filter((name) => name.startsWith('#')), `${road}: EX-18, no element named with #`).toEqual([])
  expect(names.filter((name) => !NCNAME_OF_ASCII.test(name)), `${road}: EX-18, every element name is an NCName`).toEqual([])
  expect(() => parsedRoot(xml), `${road}: the file reads as XML`).not.toThrow()
  expect(xml, `${road}: EX-15, the root keeps the imported namespace URI`).toContain(`<Project xmlns="${PARTNER_NAMESPACE}"`)
}

const withTaskPassthrough = (document: Document, uid: number, carried: Passthrough): Document => ({
  ...document,
  scheduleData: {
    ...document.scheduleData,
    tasks: tasksOf(document).map((task) => (task.uid === uid ? { ...task, grs: { ...task.grs, passthrough: carried } } : task)),
  },
})

describe('CR-915 table T-748: the code holds its notes in one roster, and the roster is the table', () => {
  // Spec: EX-17, T-748
  it('① the roster and the keys of table T-748 are the same set, and every key starts with #', () => {
    const keys = specTable('T-748').rows.map((row) => (row.by['鍵'] ?? '').replace(/`/g, ''))
    expect([...NOTE_KEYS].sort()).toEqual([...keys].sort())
    expect(NOTE_KEYS.filter((key) => !key.startsWith('#')), 'EX-17: no note without #').toEqual([])
  })

  // Spec: EX-17, T-748
  it('② every first-level passthrough key of every sample MSPDI is a child element of the source or a key of T-748', () => {
    const files = readdirSync(SAMPLES).filter((name) => name.endsWith('.xml'))
    expect(files.length, 'premise: sample-schedule/ holds MSPDI files').toBeGreaterThan(0)
    for (const file of files) {
      const source = parsedRoot(readRepoFile(join(SAMPLES, file), 'utf8'))
      const document = imported(file)
      const allowed = (element: XmlElement): ReadonlySet<string> => new Set([...element.children.map((one) => one.name), ...NOTE_KEYS])
      const projectKeys = Object.keys(document.scheduleData.project?.grs?.passthrough ?? {})
      const projectAllowed = allowed(source)
      expect(projectKeys.filter((key) => !projectAllowed.has(key)), `${file}: Project`).toEqual([])
      for (const task of tasksOf(document)) {
        const element = childOf(source, 'Tasks')?.children.find((one) => childOf(one, 'UID')?.text === String(task.uid))
        if (element === undefined) throw new Error(`${file}: task ${String(task.uid)} has no source element`)
        const taskAllowed = allowed(element)
        expect(Object.keys(task.grs.passthrough ?? {}).filter((key) => !taskAllowed.has(key)), `${file}: Task ${String(task.uid)}`).toEqual([])
      }
    }
  })

  // Spec: EX-18, RS-108
  it('③ notes and the keys #x, a b and a:b are left out, the file reads as XML, and the two unwritable keys are told', () => {
    const document = imported()
    const task = taskByOutline(document, '1.1')
    const carried: Passthrough = {
      ...task.grs.passthrough,
      '#x': 'a note of a newer GRS',
      'a b': 'not a name',
      'a:b': 'an undeclared prefix',
      ExtendedAttribute: [{ FieldID: '188743731', Value: 'kept', '#nested': 'a nested note' }],
    }
    const written = mspdiFromDocument(withTaskPassthrough(document, task.uid, carried), LAST_SAVED)
    expectNoNoteElement(written.text, 'export')
    const told = written.leftOut.map((one) => one.at)
    expect(written.notices, 'RS-108, not RS-15: nothing failed').toEqual([])
    expect(told.filter((at) => at.endsWith('/a b') || at.endsWith('/a:b')), 'EX-18: each unwritable key is told once').toHaveLength(2)
    expect(told.filter((at) => at.includes('#')), 'EX-18: a note is left out silently').toEqual([])
    const element = writtenTask(written.text, task.uid)
    expect(childOf(element, 'ExtendedAttribute')?.children.map((one) => one.name), 'the element around a nested note is kept').toContain('Value')
  })
})

describe('CR-915 EX-17 to EX-19: the notes ride every road unchanged and never reach MSPDI', () => {
  // Spec: EX-15, EX-17, EX-18, GK-1, GK-2, GK-3
  it('an import gives the namespace and outline notes, and no longer makes #StopCountedFrom (GK-2)', () => {
    const document = imported()
    expect(document.scheduleData.project?.grs?.passthrough?.[GRS_NOTE_KEYS.importedNamespace]).toBe(PARTNER_NAMESPACE)
    expect(Object.hasOwn(document.scheduleData.project?.grs?.passthrough ?? {}, 'xmlns'), 'EX-17: no key without #').toBe(false)
    expect(taskByOutline(document, '1.1').grs.passthrough?.[GRS_NOTE_KEYS.importedOutlineNumber]).toBe('1.1')
    // Why: since CR-949 GK-2 only reads the key from an earlier document; an import never makes it.
    expect(tasksOf(document).some((task) => task.grs.passthrough?.[GRS_NOTE_KEYS.stopCountedFrom] !== undefined), 'GK-2').toBe(false)
  })

  // Spec: EX-17, EX-18
  it('saving to GRS JSON and opening it again keeps every note, and the reopened document writes no note to MSPDI', () => {
    const first = imported()
    const reopened = opened(saved(first))
    expect(notesOf(reopened)).toEqual(notesOf(first))
    expect(notesOf(opened(saved(reopened))), 'a second save and open keeps them too').toEqual(notesOf(first))
    expectNoNoteElement(mspdiFromDocument(reopened, LAST_SAVED).text, 'reopened export')
  })

  // Spec: EX-18
  it('a direct export of the imported document writes no note', () => {
    expectNoNoteElement(mspdiFromDocument(imported(), LAST_SAVED).text, 'export')
  })

  // Spec: EX-17
  it('a note that T-748 does not hold (written by a newer GRS) is kept in GRS JSON and left out of MSPDI', () => {
    const document = imported()
    const task = taskByOutline(document, '1.2')
    const newer = withTaskPassthrough(document, task.uid, { ...task.grs.passthrough, '#FromANewerGrs': 'kept' })
    const reopened = opened(saved(newer))
    expect(tasksOf(reopened).find((one) => one.uid === task.uid)?.grs.passthrough?.['#FromANewerGrs']).toBe('kept')
    expectNoNoteElement(mspdiFromDocument(reopened, LAST_SAVED).text, 'export with a newer note')
  })
})

describe('CR-915 EX-15: the imported namespace URI is written as a well-formed attribute (PR 174, finding 3)', () => {
  const ROOT_TAG = /<Project xmlns="([^"<]*)">/

  // Spec: EX-15, CN-5
  it.each([
    ['a double quote and a less-than sign', 'urn:a"b<c'],
    ['an ampersand and an apostrophe', "urn:a&b'c"],
    ['a tab and a line break, which a parser would normalize', 'urn:a\tb\nc'],
  ])('writes a URI holding %s so the root reads back to the same URI', (_what, uri) => {
    const document = imported()
    const project = document.scheduleData.project
    const carried = { ...(project?.grs?.passthrough ?? {}), [GRS_NOTE_KEYS.importedNamespace]: uri }
    const written = mspdiFromDocument({
      ...document,
      scheduleData: { ...document.scheduleData, project: { ...project, grs: { ...project?.grs, passthrough: carried } } },
    }, LAST_SAVED).text
    expect(written, 'the start tag of the root closes its attribute once').toMatch(ROOT_TAG)
    expect(written.match(ROOT_TAG)?.[1], 'no raw white space a parser would turn into a space').not.toMatch(/[\t\n\r]/)
    const read = documentFromMspdi(written, opened(TEMPLATE_TEXT))
    if (!read.ok) throw new Error(`the written MSPDI does not import: ${read.reason}`)
    expect(read.document.scheduleData.project?.grs?.passthrough?.[GRS_NOTE_KEYS.importedNamespace]).toBe(uri)
  })
})

// Why: since CR-943 a 1.0.0 document arrives through the converter page, which copies xmlns as it is, so the
// documents here are of the current version and still hold the key (EX-19).
describe('CR-915 EX-19: the xmlns of a document saved before the # rule is read as #xmlns on every road', () => {
  const beforeTheRule = (extra: Passthrough = {}): string => {
    const root = JSON.parse(saved(imported())) as Record<string, any>
    const project = root['scheduleData']['project']
    const { [GRS_NOTE_KEYS.importedNamespace]: namespace, ...rest } = project.grs.passthrough as Passthrough
    project.grs.passthrough = { ...rest, xmlns: namespace, ...extra }
    return JSON.stringify(root)
  }

  // Spec: EX-19, EX-15
  it('opens a document with xmlns, writes its URI as the root namespace, and saves #xmlns without xmlns', () => {
    const document = opened(beforeTheRule())
    const carried = document.scheduleData.project?.grs?.passthrough ?? {}
    expect(carried[GRS_NOTE_KEYS.importedNamespace]).toBe(PARTNER_NAMESPACE)
    expect(Object.hasOwn(carried, 'xmlns'), 'EX-19: the document is held without xmlns').toBe(false)
    expectNoNoteElement(mspdiFromDocument(document, LAST_SAVED).text, 'xmlns export')
    const project = (JSON.parse(saved(document)) as Record<string, any>)['scheduleData']['project']
    expect(Object.keys(project.grs.passthrough)).toContain(GRS_NOTE_KEYS.importedNamespace)
    expect(Object.keys(project.grs.passthrough)).not.toContain('xmlns')
  })

  // Spec: EX-19
  it('takes #xmlns and drops xmlns when a document holds both', () => {
    const both = beforeTheRule({ [GRS_NOTE_KEYS.importedNamespace]: PARTNER_NAMESPACE })
    const withOther = both.replace(`"xmlns":"${PARTNER_NAMESPACE}"`, '"xmlns":"urn:another"')
    expect(withOther, 'premise: the two keys hold different URIs').toContain('urn:another')
    const carried = opened(withOther).scheduleData.project?.grs?.passthrough ?? {}
    expect(carried[GRS_NOTE_KEYS.importedNamespace]).toBe(PARTNER_NAMESPACE)
    expect(Object.hasOwn(carried, 'xmlns')).toBe(false)
  })
})

describe('CR-915 EX-17 to EX-19 through the Agent API', () => {
  const SETTINGS_LIMITS = { zoomMin: 0.02, zoomMax: 64, taskGroupLanesWidthWithoutTaskGroupPanel: 982 }
  type TakeIn = AgentApiWiring['takeInDocument']

  const wiringOf = (start: Document, takeInDocument?: TakeIn): AgentApiWiring => {
    const state = { document: start, history: { done: [], undone: [] } as EditHistory<ChangeStep> }
    const readSnapshot = (): AgentSnapshot => ({
      defaultTaskGroupName: DEFAULT_TASK_GROUP_NAME,
      document: state.document,
      documentAsWritten: state.document,
      selection: emptySelection(),
      frame: null,
      exportScene: null,
      isGestureInFlight: false,
      isEditingInPlace: false,
      isQuestionAsked: false,
      isDeliveringNotices: false,
      historyLimits: { maxSteps: NOT_STORED_LIMITS['S-94'], maxTotalSizeBytes: NOT_STORED_LIMITS['S-95'] * 1024 * 1024 },
      settingsLimits: SETTINGS_LIMITS,
      readAt: '2026-12-25T10:00:00Z',
      localReadAt: LAST_SAVED,
    })
    return {
      changeWatchers: emptyChangeWatchers(),
      source: { readSnapshot },
      holder: {
        read: () => ({ document: state.document, history: state.history }),
        replace: (next) => {
          state.document = next.document
          state.history = next.history
        },
      },
      audience: { deliver: () => undefined },
      rasterizer: undefined,
      takeInDocument,
      shownTasks: undefined,
      readNewTaskGroupId: () => crypto.randomUUID(),
      appShell: undefined,
      writerName: 'cr-915 note tester',
      schemaVersion: KNOWN_VERSION,
    } as AgentApiWiring
  }

  // Spec: EX-17, EX-18, AG-3
  it('reads the notes, renames another task with applyCommands, and keeps every note in exportJson and none in exportMspdi', () => {
    const start = opened(saved(imported()))
    const api = agentApiMembers(wiringOf(start))
    const read = api.readDocument(true, [], []) as unknown as Document
    expect(notesOf(read)).toEqual(notesOf(start))
    const other = taskByOutline(start, '2')
    const outcome = api.applyCommands({
      expectedStamp: api.readStamp(),
      commands: [{ type: 'editTask', taskUid: other.uid, set: { name: 'renamed by an AI' } }],
    } as never)
    expect(outcome.isAccepted, JSON.stringify(outcome).slice(0, 300)).toBe(true)
    const json = api.exportJson()
    const mspdi = api.exportMspdi()
    if (!json.isAccepted || !mspdi.isAccepted) throw new Error('premise: both exports are accepted')
    const after = opened(json.exportedContent)
    expect(tasksOf(after).find((one) => one.uid === other.uid)?.name).toBe('renamed by an AI')
    expect(notesOf(after)).toEqual(notesOf(start))
    expectNoNoteElement(mspdi.exportedContent, 'exportMspdi')
  })

  // Spec: EX-19, EX-17
  it('importDocument hands on a document with xmlns holding #xmlns only, with every task note kept', async () => {
    let handed: Document | null = null
    const road = ((incoming: Document) => {
      handed = incoming
      return Promise.resolve(false)
    }) as unknown as TakeIn
    const api = agentApiMembers(wiringOf(opened(TEMPLATE_TEXT), road))
    const source = JSON.parse(saved(imported())) as Record<string, any>
    const project = source['scheduleData']['project']
    const { [GRS_NOTE_KEYS.importedNamespace]: namespace, ...rest } = project.grs.passthrough as Passthrough
    project.grs.passthrough = { ...rest, xmlns: namespace }
    await api.importDocument({ grsJsonText: JSON.stringify(source) })
    if (handed === null) throw new Error('premise: the road was handed the document')
    const carried = (handed as Document).scheduleData.project?.grs?.passthrough ?? {}
    expect(carried[GRS_NOTE_KEYS.importedNamespace]).toBe(PARTNER_NAMESPACE)
    expect(Object.hasOwn(carried, 'xmlns')).toBe(false)
    expect(notesOf(handed as Document)).toEqual(notesOf(imported()))
  })
})

describe('CR-915 EX-2: only a task whose path moved gets a new WBS (BGQA83 Q2)', () => {
  // Spec: EX-2, DV-16, DV-17
  it('moving a task under another rebuilds its WBS and WBSLevel and keeps the WBS of a task that did not move', () => {
    const document = imported()
    const moved = taskByOutline(document, '1.1')
    const target = taskByOutline(document, '2')
    const kept = taskByOutline(document, '3')
    const lastChild = Math.max(...tasksOf(document).filter((one) => one.parentTaskUid === target.uid).map((one) => one.siblingIndex ?? 0))
    const tasks = tasksOf(document).map((task) => {
      if (task.uid === moved.uid) return { ...task, parentTaskUid: target.uid, siblingIndex: lastChild + 1 }
      if (task.uid === kept.uid) return { ...task, grs: { ...task.grs, passthrough: { ...task.grs.passthrough, WBS: 'PRJ-3' } } }
      return task
    })
    const xml = mspdiFromDocument({ ...document, scheduleData: { ...document.scheduleData, tasks } }, LAST_SAVED).text
    const movedElement = writtenTask(xml, moved.uid)
    const outline = childOf(movedElement, 'OutlineNumber')?.text
    expect(outline, 'premise: the move gave a new path under task 2').toMatch(/^2\.\d+$/)
    expect(childOf(movedElement, 'WBS')?.text, 'DV-16: the WBS of a moved task is its new path').toBe(outline)
    expect(childOf(movedElement, 'WBSLevel')?.text, 'DV-17: the WBSLevel of a moved task is its OutlineLevel').toBe(childOf(movedElement, 'OutlineLevel')?.text)
    expect(childOf(writtenTask(xml, kept.uid), 'WBS')?.text, 'DV-16: a task that did not move keeps its carried WBS').toBe('PRJ-3')
  })
})
