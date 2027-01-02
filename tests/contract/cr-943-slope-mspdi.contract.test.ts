// File: cr-943-slope-mspdi.contract.test: CR-943 spec-only cases: slope minutes go through MSPDI and back, and frames a former GRS wrote in days are read as minutes (SCN-200).

import { describe, expect, it } from 'vitest'

import { documentFromMspdi, jsonFromDocument, mspdiFromDocument } from '../../src/adapter/document-codec/document-codec'
import type { Document } from '../../src/entity/document-model/document/document'
import { validateDocument } from '../fixtures/grs-document'
import { asDocument, mspdiTask, mspdiText, taskOf, taskRow } from '../unit/cr-646-stage'
import { OPEN_CHOOSER, UTF8, shellStage } from './cr-610-file-flow-stage'

const UID = 1
const START = '2026-12-07T08:00:00'
const FINISH = '2026-12-10T07:00:00'
const SAVED_AT = '2026-12-28T09:00:00'
const START_FRAME = 188743767
const FINISH_FRAME = 188743768
const HOST = asDocument({ tasks: [taskRow(UID, { start: START, finish: FINISH })] })

const definition = (fieldId: number, alias: string): string =>
  `<ExtendedAttribute><FieldID>${fieldId}</FieldID><ElemType>20</ElemType><CFType>5</CFType><Alias>${alias}</Alias></ExtendedAttribute>`
const value = (fieldId: number, held: number): string =>
  `<ExtendedAttribute><FieldID>${fieldId}</FieldID><Value>${held}</Value></ExtendedAttribute>`

const dayFile = (startDays: number, finishDays: number, definitions?: string, values?: string): string =>
  mspdiText({
    tasks: mspdiTask(UID, START, FINISH, values ?? value(START_FRAME, startDays) + value(FINISH_FRAME, finishDays)),
  }).replace(
    '<Calendars>',
    `<ExtendedAttributes>${definitions ?? definition(START_FRAME, 'startSlopeCalendarDays') + definition(FINISH_FRAME, 'finishSlopeCalendarDays')}</ExtendedAttributes><Calendars>`,
  )

const read = (text: string) => {
  const found = documentFromMspdi(text, HOST)
  if (!found.ok) throw new Error(`premise: ${JSON.stringify(found)}`)
  return found
}

const slopesOf = (document: Document) => {
  const { grs } = taskOf(document, UID)
  return [grs.startSlopeElapsedMinutes, grs.finishSlopeElapsedMinutes]
}

const written = (document: Document): string => mspdiFromDocument(document, SAVED_AT).text

const framesOf = (xml: string) => {
  const blocks = [...xml.matchAll(/<ExtendedAttribute>([\s\S]*?)<\/ExtendedAttribute>/g)].map((one) => one[1] ?? '')
  const leaf = (block: string, name: string) => new RegExp(`<${name}>([^<]*)</${name}>`).exec(block)?.[1]
  return {
    aliases: blocks.filter((one) => leaf(one, 'Alias') !== undefined).map((one) => [leaf(one, 'FieldID'), leaf(one, 'Alias')]),
    values: blocks.filter((one) => leaf(one, 'Value') !== undefined).map((one) => [leaf(one, 'FieldID'), leaf(one, 'Value')]),
  }
}

const MINUTE_ALIASES = [
  [String(START_FRAME), 'startSlopeElapsedMinutes'],
  [String(FINISH_FRAME), 'finishSlopeElapsedMinutes'],
]

// Spec: EX-6, EX-8, EX-16
describe('SCN-200 -- slope minutes through MSPDI', () => {
  it('SCN-200: an export carries 2160 and 45 in minutes, and opening it reads them again', () => {
    const source = asDocument({
      tasks: [taskRow(UID, { start: START, finish: FINISH, grs: { startSlopeElapsedMinutes: 2160, finishSlopeElapsedMinutes: 45 } })],
    })
    const text = written(source)
    expect(framesOf(text)).toEqual({ aliases: MINUTE_ALIASES, values: [[String(START_FRAME), '2160'], [String(FINISH_FRAME), '45']] })
    const back = read(text)
    expect(slopesOf(back.document)).toEqual([2160, 45])
    expect(back.shortenedSlopeTasks).toBe(0)
  })

  it('SCN-200: day frames of 1 and 2 are read as 1440 and 2820, one task counted as shortened, and written back in minutes', () => {
    const found = read(dayFile(1, 2))
    expect(slopesOf(found.document)).toEqual([1440, 2820])
    expect(found.shortenedSlopeTasks).toBe(1)
    const text = written(found.document)
    expect(framesOf(text)).toEqual({ aliases: MINUTE_ALIASES, values: [[String(START_FRAME), '1440'], [String(FINISH_FRAME), '2820']] })
    const again = read(text)
    expect(slopesOf(again.document)).toEqual([1440, 2820])
    expect(again.shortenedSlopeTasks).toBe(0)
  })

  it('SCN-200: day frames that fit are multiplied by 1440 and none is counted', () => {
    const found = read(dayFile(1, 1))
    expect(slopesOf(found.document)).toEqual([1440, 1440])
    expect(found.shortenedSlopeTasks).toBe(0)
  })

  it('SCN-200: a start slope longer than the span takes the whole span and leaves the finish 0', () => {
    const found = read(dayFile(5, 2))
    expect(slopesOf(found.document)).toEqual([4260, 0])
    expect(found.shortenedSlopeTasks).toBe(1)
  })

  const minuteDefinitions = definition(START_FRAME, 'startSlopeElapsedMinutes') + definition(FINISH_FRAME, 'finishSlopeElapsedMinutes')

  it.each([
    [2160, 2100, [2160, 2100], 0],
    [2160, 2101, [2160, 2100], 1],
    [4261, 45, [4260, 0], 1],
  ])('SCN-200: minute frames of %i and %i on a span of 4260 are read as %j, %i task counted as shortened', (start, finish, slopes, count) => {
    const found = read(dayFile(0, 0, minuteDefinitions, value(START_FRAME, start) + value(FINISH_FRAME, finish)))
    expect(slopesOf(found.document)).toEqual(slopes)
    expect(found.shortenedSlopeTasks).toBe(count)
  })

  it('SCN-200: a day frame is not read where a frame of the same end holds the minute alias', () => {
    const definitions = definition(START_FRAME, 'startSlopeCalendarDays') + definition(FINISH_FRAME, 'startSlopeElapsedMinutes')
    const found = read(dayFile(0, 0, definitions, value(START_FRAME, 2) + value(FINISH_FRAME, 90)))
    expect(slopesOf(found.document)).toEqual([90, undefined])
    expect(found.shortenedSlopeTasks).toBe(0)
  })

  // Spec: EX-6
  it.each([
    ['no slope frames', mspdiText({ tasks: '' })],
    ['minute frames', dayFile(0, 0, minuteDefinitions).replace(/<Tasks>.*<\/Tasks>/, '<Tasks></Tasks>')],
    ['day frames', dayFile(0, 0).replace(/<Tasks>.*<\/Tasks>/, '<Tasks></Tasks>')],
  ])('SCN-200: a file without tasks and with %s holds no tasks key, and its GRS JSON fits the schema', async (_frames, text) => {
    expect(text).toContain('<Tasks></Tasks>')
    const found = read(text)
    expect(found.document.scheduleData).not.toHaveProperty('tasks')
    expect(found.shortenedSlopeTasks).toBe(0)
    // Why: GRS gives a file without tasks its one task group when GRS opens the file (T-050), and the schema asks for one (CR-974).
    const built = await shellStage()
    await built.open(built.file('empty.xml', UTF8.encode(text)))
    await built.press(OPEN_CHOOSER(), 'IC-71')
    if (built.last().confirmation !== null) await built.answer('proceed')
    const opened = built.loop.document()
    expect(opened.scheduleData.tasks ?? [], 'premise: the MSPDI file opened').toHaveLength(0)
    expect(validateDocument(JSON.parse(jsonFromDocument(opened))).errors).toEqual([])
  })

  it.each([
    ['day', dayFile(1, 2)],
    ['minute', dayFile(0, 0, minuteDefinitions, value(START_FRAME, 2160) + value(FINISH_FRAME, 2101))],
  ])('SCN-200: opening the %s file through the shell tells RS-116 for 1 task', async (_unit, text) => {
    const built = await shellStage()
    await built.open(built.file('old.xml', UTF8.encode(text)))
    if (built.last().openModal !== null) {
      await built.press(OPEN_CHOOSER(), 'IC-53')
      if (built.last().confirmation !== null) await built.answer('proceed')
    }
    expect(built.last().notifications.flatMap((one) => one.raisedNotifications).map((one) => one.reason)).not.toContain('RS-86')
    const notices = built.last().notifications.flatMap((one) => one.raisedNotifications).filter((one) => one.reason === 'RS-116')
    expect(notices.map((one) => one.affectedCount)).toEqual([1])
  })
})

// Spec: EX-6
describe('EX-6 -- a slope frame another alias holds is told on export', () => {
  const withStartSlope = (document: Document): Document => ({
    ...document,
    scheduleData: {
      ...document.scheduleData,
      tasks: (document.scheduleData.tasks ?? []).map((task) => ({ ...task, grs: { ...task.grs, startSlopeElapsedMinutes: 60 } })),
    },
  })

  it.each([
    ['the preferred frame', definition(START_FRAME, 'costNote'), 'startSlopeElapsedMinutes was written to pjCustomTaskNumber2 because pjCustomTaskNumber1 is already spoken for'],
    ['every frame', definition(START_FRAME, 'costNote') + definition(FINISH_FRAME, 'riskNote'), 'startSlopeElapsedMinutes was not written: every frame of the roster is spoken for (EX-6)'],
  ])('a start slope written where another alias holds %s tells "%s"', (_held, definitions, what) => {
    const source = withStartSlope(read(dayFile(0, 0, definitions, '')).document)
    expect(mspdiFromDocument(source, SAVED_AT).notices).toEqual([{ at: '/Project/ExtendedAttributes', what }])
  })
})
