// File: t-394-the-lag-and-the-kind-of-a-dependency.contract.test: T-394: the lag of a dependency (kinds, empty lags, other formats, unit lengths, dates) and where the kind comes from.

import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import { documentFromJson, jsonFromDocument } from '../../src/adapter/document-codec/document-codec'
import { documentFromMspdi, mspdiFromDocument } from '../../src/adapter/document-codec/mspdi-codec'
import type { Document } from '../../src/entity/document-model/document/document'
import { diagnoseDelay, workingCalendarOf } from '../../src/entity/document-model/schedule/schedule'
import type { ItemRef } from '../../src/entity/document-model/selection/selection'
import { editDependency } from '../../src/use-case/edit-document/edit-dependency'
import { readRepoFile } from '../spec-files'
import { documentOf, fieldOf, panelOf, taskOf } from './cr-606-stage'
import { documentOf as stagedDocumentOf } from '../unit/t-394-stage'
import { bare, specTable } from './spec-table'

const TENTHS = 10
// Spec: AT-48
const FORMAT = { m: 3, em: 4, h: 5, eh: 6, d: 7, ed: 8, w: 9, ew: 10, mo: 11, wEstimated: 41 } as const

const withProject = (document: Document, part: Record<string, unknown>): Document =>
  ({ ...document, scheduleData: { ...document.scheduleData, project: { ...(document.scheduleData.project as object), ...part } } }) as Document

const lineDocument = (links: readonly Record<string, unknown>[], project: Record<string, unknown> = {}): Document =>
  withProject(documentOf({ tasks: [taskOf(1), taskOf(2, { predecessorLinks: links })] }), project)

const LINE: ItemRef = { kind: 'dependency', successorUid: 2, ordinal: 0 }
const shownLag = (document: Document): string => fieldOf(panelOf(document, LINE), 'PR-42').text

const reread = (document: Document): Document => {
  const read = documentFromJson(jsonFromDocument(document))
  if (!read.ok) throw new Error(`the written GRS JSON does not read back: ${JSON.stringify(read.faults)}`)
  return read.document
}

const linksOf = (document: Document): readonly Record<string, any>[] =>
  (document.scheduleData.tasks ?? []).flatMap((one) => (one.predecessorLinks ?? []) as readonly Record<string, any>[])

describe('T-394 -- the lag', () => {
  // Spec: IMPS-348
  it('each of the four kinds holds its own lag, typed and read back', () => {
    const kinds = [0, 1, 2, 3]
    let document = stagedDocumentOf([
      { uid: 1, part: {} },
      ...kinds.map((kind, index) => ({ uid: 10 + index, part: { predecessorLinks: [{ predecessorUid: 1, type: kind, linkLag: 0, lagFormat: 7 }] } })),
    ])
    kinds.forEach((_kind, index) => {
      const result = editDependency(document, {
        type: 'setDependencyLag',
        predecessorUid: 1,
        successorUid: 10 + index,
        lag: { type: 'workingDays', workingDays: index + 1 },
      })
      if (!result.ok) throw new Error(`refused: ${JSON.stringify(result.refusals)}`)
      document = result.document
    })
    const back = reread(document)
    kinds.forEach((kind, index) => {
      const held = (back.scheduleData.tasks ?? []).find((one) => one.uid === 10 + index)?.predecessorLinks?.[0]
      expect(held?.type).toBe(kind)
      expect(held?.linkLag, `kind ${kind}`).toBe((index + 1) * 480 * TENTHS)
    })
  })

  // Spec: IMPS-360
  it('an empty lag is a lag of 0 days whatever its format: a successor starting before its predecessor ends contradicts it (VC-15)', () => {
    const contradictions = (lag: Record<string, unknown>): readonly string[] => {
      const document = stagedDocumentOf([
        { uid: 1, part: { start: '2026-04-06T08:00:00', finish: '2026-04-07T17:00:00' } },
        { uid: 2, part: { start: '2026-04-07T08:00:00', finish: '2026-04-10T17:00:00', predecessorLinks: [{ predecessorUid: 1, type: 1, ...lag }] } },
      ], {}, (draft) => {
        draft['scheduleData'].project.statusDate = '2026-04-03T17:00:00'
      })
      return diagnoseDelay(document, workingCalendarOf(document.scheduleData)).findings
        .filter((one) => one.findingReason === 'planDatesViolateDependency' && one.taskUid === 2)
        .map((one) => one.findingReason)
    }
    expect(contradictions({ linkLag: 0, lagFormat: FORMAT.d }), 'premise: a zero lag is judged').toEqual(['planDatesViolateDependency'])
    for (const lagFormat of [FORMAT.d, FORMAT.h, FORMAT.ed, 19]) {
      expect(contradictions({ lagFormat }), `empty, format ${lagFormat}`).toEqual(['planDatesViolateDependency'])
      expect(contradictions({ linkLag: 0, lagFormat }), `zero, format ${lagFormat}`).toEqual(['planDatesViolateDependency'])
    }
    expect(contradictions({}), 'empty, no format').toEqual(['planDatesViolateDependency'])
  })

  // Spec: IMPS-363
  it('the unit lengths: elapsed minute, elapsed hour, elapsed week, week by minutesPerWeek, month by daysPerMonth, an estimate as its unit', () => {
    const project = { minutesPerDay: 480, minutesPerWeek: 2400, daysPerMonth: 20 }
    const shown = (minutes: number, lagFormat: number): string =>
      shownLag(lineDocument([{ predecessorUid: 1, type: 1, linkLag: minutes * TENTHS, lagFormat }], project))
    expect(shown(30, FORMAT.em)).toBe('30em')
    expect(shown(120, FORMAT.eh)).toBe('2eh')
    expect(shown(2 * 10080, FORMAT.ew)).toBe('2ew')
    expect(shown(2 * 2400, FORMAT.w)).toBe('2w')
    expect(shown(20 * 480, FORMAT.mo)).toBe('1mo')
    expect(shown(2400, FORMAT.wEstimated)).toBe('1w?')
  })

  // Spec: IMPS-362
  it('a lag in another format keeps its value and format through GRS JSON and through MSPDI', () => {
    const links = [
      { predecessorUid: 1, type: 1, linkLag: 2 * 1440 * TENTHS, lagFormat: FORMAT.ed },
      { predecessorUid: 3, type: 0, linkLag: 2400 * TENTHS, lagFormat: FORMAT.wEstimated },
    ]
    const document = stagedDocumentOf([{ uid: 1, part: {} }, { uid: 3, part: {} }, { uid: 2, part: { predecessorLinks: links } }], {}, (draft) => {
      draft['scheduleData'].project = { ...draft['scheduleData'].project, minutesPerDay: 480, minutesPerWeek: 2400 }
    })
    const pick = (one: Document) => linksOf(one).map((l) => ({ from: l['predecessorUid'], linkLag: l['linkLag'], lagFormat: l['lagFormat'] }))
    const expected = links.map((l) => ({ from: l.predecessorUid, linkLag: l.linkLag, lagFormat: l.lagFormat }))
    expect(pick(reread(document))).toEqual(expected)
    const written = mspdiFromDocument(document, '2026-04-01T09:00:00').text
    const read = documentFromMspdi(written, document)
    if (!read.ok) throw new Error(`the written MSPDI does not read back: ${JSON.stringify(read.faults)}`)
    expect(pick(read.document)).toEqual(expected)
  })

  // Spec: IMPS-370
  it('setting a lag of five working days moves no date of either task', () => {
    const document = lineDocument([{ predecessorUid: 1, type: 1, linkLag: 0, lagFormat: FORMAT.d }])
    const result = editDependency(document, { type: 'setDependencyLag', predecessorUid: 1, successorUid: 2, lag: { type: 'workingDays', workingDays: 5 } })
    if (!result.ok) throw new Error(`refused: ${JSON.stringify(result.refusals)}`)
    expect(linksOf(result.document)[0]?.['linkLag'], 'premise: the lag is written').toBe(5 * 480 * TENTHS)
    const dates = (one: Document) =>
      (one.scheduleData.tasks ?? []).map((task) => [task.uid, task.start, task.finish, task.actualStart ?? null, task.actualFinish ?? null])
    expect(dates(result.document)).toEqual(dates(document))
  })
})

const MSPDI_DAYS = [1, 2, 3, 4, 5, 6, 7]
  .map((dayType) =>
    dayType === 1 || dayType === 7
      ? `<WeekDay><DayType>${dayType}</DayType><DayWorking>0</DayWorking></WeekDay>`
      : `<WeekDay><DayType>${dayType}</DayType><DayWorking>1</DayWorking><WorkingTimes><WorkingTime><FromTime>08:00:00</FromTime><ToTime>17:00:00</ToTime></WorkingTime></WorkingTimes></WeekDay>`,
  )
  .join('')

const milestoneXml = (uid: number, at: string, link = ''): string =>
  `<Task><UID>${uid}</UID><ID>${uid}</ID><Name>Milestone ${uid}</Name><OutlineNumber>${uid}</OutlineNumber><OutlineLevel>1</OutlineLevel>` +
  `<Start>${at}</Start><Finish>${at}</Finish><Duration>PT0H0M0S</Duration><DurationFormat>7</DurationFormat><Milestone>1</Milestone><Summary>0</Summary>${link}</Task>`

describe('T-394 -- the kind of an imported dependency', () => {
  // Spec: IMPS-345
  it('a start-to-start and a finish-to-finish between imported milestones keep their kinds', () => {
    const link = (from: number, type: number) =>
      `<PredecessorLink><PredecessorUID>${from}</PredecessorUID><Type>${type}</Type><LinkLag>0</LinkLag><LagFormat>7</LagFormat></PredecessorLink>`
    const text = [
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',
      '<Project xmlns="http://schemas.microsoft.com/project">',
      '<SaveVersion>14</SaveVersion><Name>Milestones</Name><StartDate>2026-04-06T08:00:00</StartDate><CalendarUID>1</CalendarUID>',
      '<MinutesPerDay>480</MinutesPerDay><WeekStartDay>1</WeekStartDay>',
      `<Calendars><Calendar><UID>1</UID><Name>Standard</Name><IsBaseCalendar>1</IsBaseCalendar><BaseCalendarUID>-1</BaseCalendarUID><WeekDays>${MSPDI_DAYS}</WeekDays></Calendar></Calendars>`,
      '<Tasks>',
      milestoneXml(1, '2026-04-07T17:00:00'),
      milestoneXml(2, '2026-04-09T17:00:00', link(1, 3)),
      milestoneXml(3, '2026-04-14T17:00:00', link(2, 0)),
      '</Tasks></Project>',
    ].join('\n')
    const read = documentFromMspdi(text, documentOf({ tasks: [taskOf(1)] }))
    if (!read.ok) throw new Error(`the MSPDI does not read: ${JSON.stringify(read.faults)}`)
    const tasks = read.document.scheduleData.tasks ?? []
    expect(tasks.filter((one) => one.milestone === true), 'premise: three milestones').toHaveLength(3)
    const kindInto = (uid: number) => tasks.find((one) => one.uid === uid)?.predecessorLinks?.[0]?.type
    expect(kindInto(2)).toBe(3)
    expect(kindInto(3)).toBe(0)
  })
})

const ROOT = process.cwd()
const T_018 = specTable('T-018').rows.map((row) => ({
  id: row.id,
  linkType: Number(bare(row.by['`linkType`'] ?? row.by['linkType'] ?? '')),
  abbreviation: bare(row.by['名'] ?? '').split('（')[0]!.trim(),
}))

const stringsIn = (node: unknown): string[] =>
  typeof node === 'string' ? [node] : node !== null && typeof node === 'object' ? Object.values(node as object).flatMap(stringsIn) : []

describe('T-394 -- the abbreviations of the kinds', () => {
  // Spec: IMPS-319
  it('the kind words are made from table T-018 and none of them is a word of the FR-038 dictionary', () => {
    expect(T_018.map((one) => one.abbreviation), 'premise: table T-018 names four abbreviations').toEqual(['FS', 'SF', 'FF', 'SS'])
    const generated = JSON.parse(readRepoFile(join(ROOT, 'src', 'adapter', 'screen-renderer', 'dependency-kinds.json'), 'utf8')) as {
      dependencyKinds: { specTableRowId: string; linkType: number; abbreviation: string }[]
    }
    expect(generated.dependencyKinds.map(({ specTableRowId, linkType, abbreviation }) => ({ id: specTableRowId, linkType, abbreviation }))).toEqual(T_018)
    for (const dictionary of [
      join(ROOT, 'docs', 'spec', '_source', 'display-words.json'),
      join(ROOT, 'src', 'adapter', 'screen-renderer', 'display-words.json'),
    ]) {
      const words = new Set(stringsIn(JSON.parse(readRepoFile(dictionary, 'utf8'))).map((one) => one.trim()))
      for (const one of T_018) expect(words.has(one.abbreviation), `${one.abbreviation} in ${dictionary}`).toBe(false)
    }
  })
})

describe('T-394 -- no separate way to choose the kind', () => {
  // Spec: IMPS-342
  it('one palette entry arms the dependency line, the command that makes one takes the two sides and no kind, and no command changes a kind', () => {
    const arming = specTable('T-109').rows.filter((one) => (one.by['構えている図形'] ?? '').includes('AR-4'))
    expect(arming).toHaveLength(1)
    const schema = JSON.parse(readRepoFile(join(ROOT, 'docs', 'spec', '_source', 'grs-commands.schema.json'), 'utf8')) as Record<string, any>
    const defs = schema['$defs'] as Record<string, any>
    const create = defs['createDependency']
    expect(Object.keys(create['properties']).sort()).toEqual(['predecessorSide', 'predecessorUid', 'successorSide', 'successorUid', 'type'])
    expect(create['properties']['type']).toEqual({ const: 'createDependency' })
    const touchingDependencies = Object.keys(defs).filter((name) => /dependency/i.test(name))
    expect(touchingDependencies.sort()).toEqual(['createDependency', 'deleteDependency', 'deleteDependencyAt', 'setDependencyLag'])
    const panelKind = fieldOf(panelOf(lineDocument([{ predecessorUid: 1, type: 1, linkLag: 0, lagFormat: 7 }]), LINE), 'PR-41')
    expect(panelKind.controls).toEqual([])
  })
})
