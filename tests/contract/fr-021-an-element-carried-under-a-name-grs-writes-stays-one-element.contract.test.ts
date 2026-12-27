// File: fr-021-an-element-carried-under-a-name-grs-writes-stays-one-element.contract.test: FR-021 and MR-3 contract: a carried element that holds children never stands beside the element GRS writes under its name.

import { describe, expect, it } from 'vitest'

import { documentFromMspdi, mspdiFromDocument } from '../../src/adapter/document-codec/document-codec'
import { readXml, type XmlElement } from '../../src/adapter/document-codec/mspdi-xml'
import type { Document } from '../../src/entity/document-model/document/document'
import type { Exception } from '../../src/entity/document-model/schedule/schedule'
import { editCalendar } from '../../src/use-case/edit-document/edit-calendar'
import { editProject } from '../../src/use-case/edit-document/edit-project'
import { editResource } from '../../src/use-case/edit-document/edit-resource'
import { editTask } from '../../src/use-case/edit-document/edit-task'
import { asDocument, mspdiTask, mspdiText } from '../unit/cr-646-stage'

const START = '2026-04-06T08:00:00'
const FINISH = '2026-04-10T17:00:00'
const LAST_SAVED = '2026-04-30T09:00:00'
const EXCEPTION = 'Project/Calendars/Calendar/Exceptions/Exception'
const PERIOD = `${EXCEPTION}/TimePeriod`
const TASK = 'Project/Tasks/Task'

type Edited = { readonly ok: true; readonly document: Document } | { readonly ok: false }

/** @purity pure */
function read(text: string): Document {
  const decoded = documentFromMspdi(text, asDocument())
  if (!decoded.ok) throw new Error(`the file was refused: ${JSON.stringify(decoded)}`)
  return decoded.document
}

/** @purity pure */
function written(document: Document): string {
  return mspdiFromDocument(document, LAST_SAVED).text
}

/** @purity pure */
function rootOf(text: string): XmlElement {
  const reading = readXml(text)
  if (!reading.ok) throw new Error(`the written file is no XML: ${JSON.stringify(reading.fault)}`)
  return reading.root
}

/** @purity pure */
function placed(element: XmlElement, path = element.name): readonly { readonly element: XmlElement; readonly path: string }[] {
  return [{ element, path }, ...element.children.flatMap((child) => placed(child, `${path}/${child.name}`))]
}

// Why: the writer indents the file, so an element that holds children is compared by its children, not its whitespace.
/** @purity pure */
function shapeOf(element: XmlElement): XmlElement {
  return element.children.length === 0 ? element : { name: element.name, text: '', children: element.children.map(shapeOf) }
}

/** @purity pure */
function elementsAt(text: string, wanted: string): readonly XmlElement[] {
  return placed(rootOf(text)).filter(({ path }) => path === wanted).map(({ element }) => shapeOf(element))
}

/** @purity pure */
function childTexts(element: XmlElement | undefined): Readonly<Record<string, string>> {
  return Object.fromEntries((element?.children ?? []).map((child) => [child.name, child.text]))
}

/** @purity pure */
function exceptionsOf(document: Document): readonly Exception[] {
  return document.scheduleData.calendars?.[0]?.exceptions ?? []
}

/** @purity pure */
function fileWithException(inside: string, task = ''): string {
  return mspdiText({ projectLeaves: '', tasks: mspdiTask(1, START, FINISH, task) })
    .replace('</WeekDays>', `</WeekDays><Exceptions><Exception>${inside}<Type>1</Type><DayWorking>0</DayWorking></Exception></Exceptions>`)
}

const dayMoved = (day: string) => (document: Document): Edited => editCalendar(document, {
  type: 'replaceCalendarRules',
  exceptions: exceptionsOf(document).map((one) => ({ ...one, fromDate: day, toDate: day })),
})

const STRAY = '<Stray>x</Stray>'
const period = (from: string, to: string, stray = STRAY): string => `<TimePeriod><FromDate>${from}</FromDate><ToDate>${to}</ToDate>${stray}</TimePeriod>`

// Spec: FR-021, MR-3, EX-10, IMPS-2116, AT-79, AT-80
// Why: the exchange schema allows one TimePeriod in an Exception (mspdi_pj12.xsd:1342, mspdi_pj15.xsd:1377).
describe('FR-021 -- an Exception holds one TimePeriod, with the dates set in GRS and the child GRS does not read', () => {
  it('AT-79: the dates of a TimePeriod that also holds a child no schema declares are read as the exception day\'s columns', () => {
    const [exception] = exceptionsOf(read(fileWithException(period('2026-05-02T00:00:00', '2026-05-02T23:59:00'))))
    expect(exception?.fromDate).toBe('2026-05-02T00:00:00')
    expect(exception?.toDate).toBe('2026-05-02T23:59:00')
  })

  it('FR-021: a day moved in GRS is written in the one TimePeriod beside the carried child, and stays after the file is opened and written again', () => {
    const edited = dayMoved('2026-05-03')(read(fileWithException(period('2026-05-02T00:00:00', '2026-05-02T23:59:00'))))
    if (!edited.ok) throw new Error(`premise: the edit was refused: ${JSON.stringify(edited)}`)
    const first = written(edited.document)
    const periods = elementsAt(first, PERIOD)
    expect(periods).toHaveLength(1)
    expect(childTexts(periods[0])).toEqual({ FromDate: '2026-05-03T00:00:00', ToDate: '2026-05-03T23:59:00', Stray: 'x' })
    const reopened = read(first)
    expect(exceptionsOf(reopened).map((one) => [one.fromDate, one.toDate])).toEqual([['2026-05-03T00:00:00', '2026-05-03T23:59:00']])
    const second = written(reopened)
    expect(childTexts(elementsAt(second, PERIOD)[0])).toEqual({ FromDate: '2026-05-03T00:00:00', ToDate: '2026-05-03T23:59:00', Stray: 'x' })
    expect(second).toBe(first)
  })

  it('FR-021: a day typed over a TimePeriod GRS could not read is written in one TimePeriod that keeps the carried child', () => {
    const edited = dayMoved('2026-05-03')(read(fileWithException(period('unreadable', '2026-05-02T23:59:00'))))
    if (!edited.ok) throw new Error(`premise: the edit was refused: ${JSON.stringify(edited)}`)
    const first = written(edited.document)
    const periods = elementsAt(first, PERIOD)
    expect(periods).toHaveLength(1)
    expect(childTexts(periods[0])).toEqual({ FromDate: '2026-05-03T00:00:00', ToDate: '2026-05-03T23:59:00', Stray: 'x' })
    expect(exceptionsOf(read(first)).map((one) => one.fromDate)).toEqual(['2026-05-03T00:00:00'])
  })

  it.each([
    ['after the dates', period('2026-05-02T08:00:00', '2026-05-02T17:00:00')],
    ['with two children', period('2026-05-02T08:00:00', '2026-05-02T17:00:00', '<Stray>x</Stray><Other><Deep>y</Deep></Other>')],
  ])('EX-2: a TimePeriod with a child %s comes back as read while nobody sets the day', (_what, inside) => {
    const text = fileWithException(inside)
    const first = written(read(text))
    const periods = elementsAt(first, PERIOD)
    expect(periods).toHaveLength(1)
    expect(periods[0]).toEqual(elementsAt(text, PERIOD)[0])
    expect(written(read(first))).toBe(first)
  })

  it('EX-4: the day of a TimePeriod with a stray child keeps its time when another row is edited', () => {
    const document = read(fileWithException(period('2026-05-02T08:00:00', '2026-05-02T17:00:00')))
    const renamed = editCalendar(document, {
      type: 'replaceCalendarRules',
      exceptions: exceptionsOf(document).map((one) => ({ ...one, name: 'renamed' })),
    })
    if (!renamed.ok) throw new Error('premise: the edit was refused')
    expect(childTexts(elementsAt(written(renamed.document), PERIOD)[0])).toEqual({ FromDate: '2026-05-02T08:00:00', ToDate: '2026-05-02T17:00:00', Stray: 'x' })
  })
})

interface Case {
  readonly what: string
  readonly text: string
  readonly edit: (document: Document) => Edited
  readonly path: string
  readonly expected: string
}

/** @purity pure */
function fileWith(parts: { readonly project?: string; readonly task?: string; readonly resource?: string }): string {
  return mspdiText({ projectLeaves: parts.project ?? '', tasks: mspdiTask(1, START, FINISH, parts.task ?? '') })
    .replace('</Project>', `<Resources><Resource><UID>1</UID>${parts.resource ?? '<Name>r</Name>'}</Resource></Resources></Project>`)
}

const taskSet = (set: Record<string, unknown>) => (document: Document): Edited => editTask(document, { type: 'editTask', taskUid: 1, set }, 'g')

const LEAF_CASES: readonly Case[] = [
  { what: 'Notes', text: fileWith({ task: '<Notes><b>x</b></Notes>' }), edit: taskSet({ notes: 'kept' }), path: `${TASK}/Notes`, expected: 'kept' },
  { what: 'Deadline', text: fileWith({ task: '<Deadline><b>x</b></Deadline>' }), edit: taskSet({ deadline: FINISH }), path: `${TASK}/Deadline`, expected: FINISH },
  { what: 'Hyperlink', text: fileWith({ task: '<Hyperlink><b>x</b></Hyperlink>' }), edit: taskSet({ hyperlink: 'kept' }), path: `${TASK}/Hyperlink`, expected: 'kept' },
  {
    what: 'the project Title',
    text: fileWith({ project: '<Title><b>x</b></Title>' }),
    edit: (document) => editProject(document, { type: 'editProject', set: { title: 'kept' } }),
    path: 'Project/Title',
    expected: 'kept',
  },
  {
    what: 'the resource Name',
    text: fileWith({ resource: '<Name><b>x</b></Name>' }),
    edit: (document) => editResource(document, { type: 'editResource', resourceUid: 1, set: { name: 'kept' } }),
    path: 'Project/Resources/Resource/Name',
    expected: 'kept',
  },
]

// Spec: FR-021, MR-3
describe('FR-021 -- a value set in GRS replaces a carried element of its name that holds children', () => {
  it.each(LEAF_CASES)('MR-3: $what set in GRS is the one element of its name, and stays after the file is opened and written again', ({ text, edit, path, expected }) => {
    const edited = edit(read(text))
    if (!edited.ok) throw new Error(`premise: the edit was refused: ${JSON.stringify(edited)}`)
    const first = written(edited.document)
    expect(elementsAt(first, path).map((one) => one.text)).toEqual([expected])
    const second = written(read(first))
    expect(elementsAt(second, path).map((one) => one.text)).toEqual([expected])
    expect(second).toBe(first)
  })

  it.each(LEAF_CASES)('EX-2: $what holding children comes back as read while nobody sets the value', ({ text, path }) => {
    const first = written(read(text))
    expect(elementsAt(first, path)).toEqual(elementsAt(text, path))
  })
})
