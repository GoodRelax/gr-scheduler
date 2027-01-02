// File: dfc-557-mspdi-notices-are-told.contract.test: DFC-557 (spec-only): what the MSPDI codec reports is told as a notice (RS-15, or RS-96 since CR-870), never dropped.

import { describe, expect, it } from 'vitest'

import { documentFromJson, documentFromMspdi, jsonFromDocument } from '../../src/adapter/document-codec/document-codec'
import type { ScreenView } from '../../src/adapter/screen-renderer/screen-renderer'
import type { Document } from '../../src/entity/document-model/document/document'
import {
  OPEN_CHOOSER,
  UTF8,
  closeImportReport,
  here,
  reasonWords,
  shellStage,
  type ShellStage,
} from './cr-610-file-flow-stage'

const NAMESPACE = 'http://schemas.microsoft.com/project/2007'
const BENCH_PROJECT = here().scheduleData.project ?? {}

function mspdi(tasks: string, extra = ''): string {
  return [
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',
    `<Project xmlns="${NAMESPACE}">`,
    '<SaveVersion>12</SaveVersion>',
    `<Name>${BENCH_PROJECT.name ?? ''}</Name>`,
    `<StartDate>${BENCH_PROJECT.startDate ?? ''}</StartDate>`,
    '<MinutesPerDay>480</MinutesPerDay>',
    // Why: the open path judges every row of table T-220 (FR-023), and IV-7 asks for one calendar.
    '<Calendars><Calendar><UID>1</UID><Name>Standard</Name><IsBaseCalendar>1</IsBaseCalendar><WeekDays><WeekDay><DayType>1</DayType><DayWorking>0</DayWorking></WeekDay><WeekDay><DayType>2</DayType><DayWorking>1</DayWorking></WeekDay><WeekDay><DayType>3</DayType><DayWorking>1</DayWorking></WeekDay><WeekDay><DayType>4</DayType><DayWorking>1</DayWorking></WeekDay><WeekDay><DayType>5</DayType><DayWorking>1</DayWorking></WeekDay><WeekDay><DayType>6</DayType><DayWorking>1</DayWorking></WeekDay><WeekDay><DayType>7</DayType><DayWorking>0</DayWorking></WeekDay></WeekDays></Calendar></Calendars>',
    extra,
    `<Tasks>${tasks}</Tasks>`,
    '</Project>',
  ].join('\n')
}

const GOOD_TASK =
  '<Task><UID>51</UID><ID>1</ID><Name>From the file</Name><OutlineNumber>1</OutlineNumber><OutlineLevel>1</OutlineLevel>' +
  '<Start>2026-04-06T08:00:00</Start><Finish>2026-04-10T17:00:00</Finish><Duration>PT40H0M0S</Duration><DurationFormat>7</DurationFormat>' +
  '<Milestone>0</Milestone><Summary>0</Summary></Task>'
const NO_UID_TASK = GOOD_TASK.replace('<UID>51</UID>', '').replace('From the file', 'No uid')

function frameDefinition(fieldId: number, name: string, alias: string): string {
  return (
    `<ExtendedAttribute><FieldID>${fieldId}</FieldID><FieldName>${name}</FieldName>` +
    `<ElemType>20</ElemType><CFType>5</CFType><Alias>${alias}</Alias></ExtendedAttribute>`
  )
}

async function openBy(built: ShellStage, name: string, text: string, entry: string): Promise<void> {
  await built.open(built.file(name, UTF8.encode(text)))
  if (built.last().openModal === null) return
  await built.press(OPEN_CHOOSER(), entry)
  if (built.last().confirmation !== null) await built.answer('proceed')
}

function raised(view: ScreenView): readonly { reason: string; affectedCount: number | null }[] {
  return view.notifications.flatMap((one) => one.raisedNotifications.map((two) => ({ reason: two.reason, affectedCount: two.affectedCount })))
}


function withSlope(source: Document, startSlopeDays: number): Document {
  const draft = JSON.parse(jsonFromDocument(source)) as { scheduleData: { tasks: { grs: Record<string, unknown> }[] } }
  const first = draft.scheduleData.tasks[0]
  if (first === undefined) throw new Error('premise: no task')
  first.grs['startSlopeElapsedMinutes'] = startSlopeDays * 24 * 60
  const read = documentFromJson(JSON.stringify(draft))
  if (!read.ok) throw new Error(`premise: ${JSON.stringify(read.faults)}`)
  return read.document
}

function importedWith(definitions: string): Document {
  const read = documentFromMspdi(mspdi(GOOD_TASK, `<ExtendedAttributes>${definitions}</ExtendedAttributes>`), here())
  if (!read.ok) throw new Error(`premise: ${JSON.stringify(read.faults)}`)
  return read.document
}

const FRAME_ONE = frameDefinition(188743767, 'Number1', 'theirOne')
const FRAME_TWO = frameDefinition(188743768, 'Number2', 'theirTwo')
const RS_15 = 'RS-15'
const RS_96 = 'RS-96'

// Spec: FR-102, T-233
function told(view: ScreenView, reason: string): readonly { reason: string; affectedCount: number | null }[] {
  return raised(view).filter((one) => one.reason === reason)
}

// Spec: FR-102, T-233
function toldRs15(view: ScreenView): readonly { reason: string; affectedCount: number | null }[] {
  return told(view, RS_15)
}

// Spec: T-233, FR-038
function spoken(view: ScreenView, reason: string): boolean {
  return view.notifications.some((one) => one.text === reasonWords(reason).text.ja)
}

async function exportMspdi(document: Document): Promise<{ built: ShellStage; text: string }> {
  const built = await shellStage({ document })
  const target = built.file('out.xml', new Uint8Array(0))
  await built.exportAs('IO-1', target)
  expect(built.written, 'precondition: IC-2 wrote no MSPDI').toEqual(['out.xml'])
  return { built, text: new TextDecoder().decode(target.bytes()) }
}

// Spec: IMPS-2022, RS-96, SCN-38, SCN-76
// Why: CR-870 (BGQA21 Q3 = a) moved these files from the fallback RS-15 to RS-96, told once and with no count.
describe('T-233 RS-96 / IMPS-2022 -- opening an MSPDI that does not conform to the schema tells RS-96, not RS-15', () => {
  it('a file that is not well-formed XML raises RS-96 once, and the document stays as it was', async () => {
    const built = await shellStage()
    await openBy(built, 'broken.xml', '<Project><Tasks><Task></Project>', 'IC-71')
    expect(told(built.last(), RS_96), 'IMPS-2022: RS-96 was not raised once').toEqual([{ reason: RS_96, affectedCount: null }])
    expect(spoken(built.last(), RS_96), 'FR-038: the notification does not say the words of RS-96').toBe(true)
    expect(toldRs15(built.last()), 'IMPS-1126: the fallback RS-15 was raised').toEqual([])
    expect((built.loop.document().scheduleData.tasks ?? []).map((one) => one.uid), 'the unreadable file changed the document').toEqual([1])
  })

  it('a file whose root element is not <Project> raises RS-96 once with no count, and no RS-15', async () => {
    const built = await shellStage()
    await openBy(built, 'other.xml', '<?xml version="1.0"?><Other/>', 'IC-71')
    expect(told(built.last(), RS_96), 'IMPS-2022: RS-96 was not raised once, or carried a count').toEqual([{ reason: RS_96, affectedCount: null }])
    expect(toldRs15(built.last()), 'SCN-76: RS-15 was raised').toEqual([])
    expect((built.loop.document().scheduleData.tasks ?? []).map((one) => one.uid)).toEqual([1])
  })

  it('an unreadable file read to merge (IC-72) raises RS-96 too', async () => {
    const built = await shellStage()
    await openBy(built, 'other.xml', '<?xml version="1.0"?><Other/>', 'IC-72')
    expect(told(built.last(), RS_96), 'IMPS-2022: RS-96 was not raised').toHaveLength(1)
    expect(toldRs15(built.last())).toEqual([])
  })

  it('a readable file refused for a stray UID 0 task (MR-4) still falls to RS-15, not RS-96', async () => {
    const built = await shellStage()
    await openBy(built, 'stray.xml', mspdi(GOOD_TASK + GOOD_TASK.replace('<UID>51</UID>', '<UID>0</UID>')), 'IC-71')
    expect(toldRs15(built.last()), 'IMPS-1126: MR-4 has no row of its own and falls to RS-15').toHaveLength(1)
    expect(told(built.last(), RS_96), 'RS-96 is for a file that does not conform to the schema').toEqual([])
  })
})

describe('T-233 RS-15 / FR-102 -- opening a readable MSPDI whose reading carried notifications tells them', () => {
  it('one <Task> with no <UID> raises RS-15 once, and the other task is still taken', async () => {
    const built = await shellStage()
    await openBy(built, 'nouid.xml', mspdi(GOOD_TASK + NO_UID_TASK), 'IC-71')
    await closeImportReport(built)
    const told = toldRs15(built.last())
    expect(told, 'T-233: RS-15 was not raised for the task without a UID').toHaveLength(1)
    expect([null, 1], 'T-233: the count of one notification is 1 or none').toContain(told[0]?.affectedCount)
    expect((built.loop.document().scheduleData.tasks ?? []).some((one) => one.uid === 51), 'premise: the readable task was taken').toBe(true)
  })

  it('three <Task> without <UID> raise ONE RS-15 notification that carries the count 3', async () => {
    const built = await shellStage()
    await openBy(built, 'nouid3.xml', mspdi(GOOD_TASK + NO_UID_TASK + NO_UID_TASK + NO_UID_TASK), 'IC-71')
    await closeImportReport(built)
    const told = toldRs15(built.last())
    expect(told, 'T-233: the notifications were not collapsed into one notification').toHaveLength(1)
    expect(told[0]?.affectedCount, 'T-233: RS-15 does not carry the number of notifications').toBe(3)
  })

  it('a clean MSPDI opens and raises no RS-15', async () => {
    const built = await shellStage()
    await openBy(built, 'clean.xml', mspdi(GOOD_TASK), 'IC-71')
    await closeImportReport(built)
    expect((built.loop.document().scheduleData.tasks ?? []).some((one) => one.uid === 51), 'premise: the file was taken').toBe(true)
    expect(toldRs15(built.last()), 'a clean open told RS-15').toEqual([])
  })
})

describe('T-233 RS-15 / EX-6 -- exporting MSPDI tells slope-day frames that could not be written as asked', () => {
  it('both frames held by the import source: the file is written and RS-15 is raised after it', async () => {
    const { built, text } = await exportMspdi(withSlope(importedWith(FRAME_ONE + FRAME_TWO), 2))
    expect(toldRs15(built.last()), 'EX-6: no free frame, yet RS-15 was not raised').toHaveLength(1)
    expect(text, 'EX-6: the import source frame was overwritten').toContain('theirOne')
    expect(text, 'EX-6: the import source frame was overwritten').toContain('theirTwo')
    expect(text, 'EX-6: no free frame, yet the slope was written under its own name').not.toContain('startSlopeElapsedMinutes')
  })

  it('the preferred frame held by the import source: the slope moves to the free frame and RS-15 is raised', async () => {
    const { built, text } = await exportMspdi(withSlope(importedWith(FRAME_ONE), 2))
    expect(toldRs15(built.last()), 'EX-6: a moved frame was not told').toHaveLength(1)
    expect(text, 'EX-6: the import source frame was overwritten').toContain('theirOne')
    expect(text, 'EX-6: the slope did not move to the free frame').toContain('startSlopeElapsedMinutes')
  })

  it('no frame is taken: the slope is written where it is preferred and RS-15 is not raised', async () => {
    const { built, text } = await exportMspdi(withSlope(importedWith(''), 2))
    expect(text, 'premise: the slope was written').toContain('startSlopeElapsedMinutes')
    expect(toldRs15(built.last()), 'EX-6: a clean export told RS-15').toEqual([])
  })

  it('a clean document with no slope exports without RS-15', async () => {
    const { built } = await exportMspdi(here())
    expect(toldRs15(built.last()), 'a clean export told RS-15').toEqual([])
  })

  it('a document with no free frame and no slope value exports without RS-15 (nothing was asked of the frames)', async () => {
    const { built } = await exportMspdi(importedWith(FRAME_ONE + FRAME_TWO))
    expect(toldRs15(built.last()), 'no slope to write, yet RS-15 was raised').toEqual([])
  })
})
