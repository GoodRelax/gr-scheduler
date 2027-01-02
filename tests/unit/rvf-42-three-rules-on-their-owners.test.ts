// File: rvf-42-three-rules-on-their-owners.test: RVF-42 spec-only tests: the three rules moved out of the Framework shell answer on their owners' surfaces -- chosenResourcePruningOf (CP-32), savedDocumentAfter (IMPS-979), hasNoWorkingWeekday (FR-088, IV-17).

import { readRepoFile } from '../spec-files'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import type { Document } from '../../src/entity/document-model/document/document'
import { DEFAULT_CALENDAR_VALUES, type Calendar, type ScheduleData, type WeekDay } from '../../src/entity/document-model/schedule/schedule'
import {
  chosenResourcePruningOf,
  emptyScreenSession,
  savedDocumentAfter,
  type ScreenSession,
  type SessionEvent,
} from '../../src/use-case/advance-screen-session/advance-screen-session'
import { hasNoWorkingWeekday } from '../../src/use-case/validate-imported-document/validate-imported-document'
import { sceneOf } from './cr-631-scene'

const SPEC = join(process.cwd(), 'docs', 'spec')
const REQUIREMENTS = readRepoFile(join(SPEC, '01-04-requirements.md'), 'utf8')
const DESIGN = readRepoFile(join(SPEC, '05-07-design.md'), 'utf8')
const STATE_MACHINES = readRepoFile(join(SPEC, '_assets', 'tbl-state-machines.md'), 'utf8')

// Spec: CP-32, FR-081
const CP_32_WITHIN_DOCUMENT = '文書に無くなった対象を指さない（`FR-081` の結び）'
// Spec: IMPS-979
const IMPS_979_BACK_TO_SAVED =
  '「元に戻す」・やり直しで、未保存の編集が無くなった時点（保存・置き換えて開く・新しく始める・起動）に持っていた文書そのものへ戻ったとき、`GRS` は、未保存の編集を無いものとすること。'
// Spec: IV-17
const IV_17_ONE_WORKING_WEEKDAY = '`01-04-requirements.md` の 表 T-606 の `IMPS-762` が選んだプロジェクトカレンダーが、稼働する曜日を 1 つ以上持つこと。'
const IV_17_UNRESOLVED_EXEMPT = '数え上げに使わないカレンダーは、稼働する曜日を 1 つも持たなくてよい'
// Spec: IMPS-723
const IMPS_723_NOT_THE_CALENDAR = '`GRS` は、稼働する曜日を 1 つも持たないカレンダーを、プロジェクトカレンダー（`FR-054`）にしないこと。'

const ALPHA = 11
const BRAVO = 12
const CHARLIE = 13

const scheduleWithResources = (uids: readonly number[]): ScheduleData =>
  ({ ...sceneOf(null).schedule, resources: uids.map((uid) => ({ uid, name: `resource ${uid}` })) }) as unknown as ScheduleData

const sessionChoosing = (chosenResources: readonly number[]): ScreenSession =>
  ({ ...emptyScreenSession, selection: { ...emptyScreenSession.selection, chosenResources } }) as ScreenSession

// Spec: CP-32, FR-081, PI-32
describe('chosenResourcePruningOf: the chosen resources stay within the document (CP-32)', () => {
  it('the clause: a choice does not point at what the document no longer holds', () => {
    expect(DESIGN).toContain(CP_32_WITHIN_DOCUMENT)
  })

  it('every chosen resource still in the document: nothing is sent', () => {
    expect(chosenResourcePruningOf(sessionChoosing([ALPHA, BRAVO]), scheduleWithResources([ALPHA, BRAVO, CHARLIE]))).toEqual([])
  })

  it('nothing chosen: nothing is sent, whatever the document holds', () => {
    expect(chosenResourcePruningOf(sessionChoosing([]), scheduleWithResources([]))).toEqual([])
    expect(chosenResourcePruningOf(sessionChoosing([]), scheduleWithResources([ALPHA]))).toEqual([])
  })

  it('one chosen resource gone: one event keeps the others, in the order they were chosen', () => {
    const events = chosenResourcePruningOf(sessionChoosing([CHARLIE, ALPHA, BRAVO]), scheduleWithResources([BRAVO, CHARLIE]))
    expect(events).toEqual([{ type: 'resourcesPicked', chosenResources: [CHARLIE, BRAVO] }])
  })

  it('a document with no resource list at all drops every chosen resource', () => {
    const schedule = { ...sceneOf(null).schedule } as unknown as Record<string, unknown>
    delete schedule['resources']
    expect(chosenResourcePruningOf(sessionChoosing([ALPHA]), schedule as unknown as ScheduleData)).toEqual([
      { type: 'resourcesPicked', chosenResources: [] },
    ])
  })
})

const HELD = { name: 'the document held after the event' }
const KEPT = { name: 'the document kept as saved before it' }

const NOTHING_UNSAVED: ScreenSession = emptyScreenSession
const EDITS_UNSAVED: ScreenSession = {
  ...emptyScreenSession,
  fileFlow: { ...emptyScreenSession.fileFlow, currentUnsavedEditsState: { kind: 'editsUnsaved' } },
} as unknown as ScreenSession

const eventOf = (type: string): SessionEvent => ({ type }) as unknown as SessionEvent

// Why: the four moments IMPS-979 names -- a save, an open that replaces, a new start, the start-up -- as T-290 names their events.
const MARK_DROPPING = [
  { moment: 'a save', type: 'documentFileSaved' },
  { moment: 'an open that replaces', type: 'documentOpenApplied' },
  { moment: 'a new start', type: 'newDocumentApplied' },
  { moment: 'the start-up', type: 'startupDocumentHeld' },
]

// Spec: IMPS-979, FR-100, T-290
describe('savedDocumentAfter: the document held when the unsaved edits end is the saved one (IMPS-979)', () => {
  it('the clause, and table T-290 names the four events', () => {
    expect(REQUIREMENTS).toContain(IMPS_979_BACK_TO_SAVED)
    for (const { type } of MARK_DROPPING) expect(STATE_MACHINES).toContain(`\`fileFlow/${type}\``)
  })

  it.each(MARK_DROPPING)('after $moment ($type) with nothing unsaved, the held document counts as saved', ({ type }) => {
    expect(savedDocumentAfter(eventOf(type), NOTHING_UNSAVED, HELD, KEPT)).toBe(HELD)
  })

  it.each(MARK_DROPPING)('after $moment ($type) with edits still unsaved, the kept document stays the saved one', ({ type }) => {
    expect(savedDocumentAfter(eventOf(type), EDITS_UNSAVED, HELD, KEPT)).toBe(KEPT)
  })

  it.each(['documentEditApplied', 'notificationRaised', 'objectsPicked'])(
    'after %s, an event that drops no unsaved mark, the kept document stays even with nothing unsaved',
    (type) => {
      expect(savedDocumentAfter(eventOf(type), NOTHING_UNSAVED, HELD, KEPT)).toBe(KEPT)
      expect(savedDocumentAfter(eventOf(type), EDITS_UNSAVED, HELD, KEPT)).toBe(KEPT)
    },
  )
})

const CALENDAR_UID = 1
const OTHER_CALENDAR_UID = 2

const weekDaysWorking = (working: (at: number) => boolean): readonly WeekDay[] =>
  DEFAULT_CALENDAR_VALUES['S-106'].map((dayType, at) => ({ dayType: dayType as WeekDay['dayType'], dayWorking: working(at) }))

const calendarOf = (uid: number, weekDays: readonly WeekDay[]): Calendar => ({ uid, isBaseCalendar: true, weekDays }) as Calendar

const documentWith = (calendars: readonly Calendar[], calendarUid: number | null): Document => {
  const document = sceneOf(null).context.document
  const project = { ...document.scheduleData.project, ...(calendarUid === null ? {} : { calendarUid }) }
  return { ...document, scheduleData: { ...document.scheduleData, project, calendars } } as unknown as Document
}

// Spec: FR-088, IV-17, IMPS-723, FR-054
describe('hasNoWorkingWeekday: a document whose resolved calendar works no weekday is told apart (FR-088, IV-17)', () => {
  it('the clauses: the resolved calendar works at least one weekday; an unresolved one need not', () => {
    expect(DESIGN).toContain(IV_17_ONE_WORKING_WEEKDAY)
    expect(DESIGN).toContain(IV_17_UNRESOLVED_EXEMPT)
    expect(REQUIREMENTS).toContain(IMPS_723_NOT_THE_CALENDAR)
  })

  it('the resolved calendar with every weekday switched off has no working weekday', () => {
    expect(hasNoWorkingWeekday(documentWith([calendarOf(CALENDAR_UID, weekDaysWorking(() => false))], CALENDAR_UID))).toBe(true)
  })

  it('the resolved calendar working exactly one weekday has one', () => {
    expect(hasNoWorkingWeekday(documentWith([calendarOf(CALENDAR_UID, weekDaysWorking((at) => at === 0))], CALENDAR_UID))).toBe(false)
  })

  it('the resolved calendar working every weekday has one', () => {
    expect(hasNoWorkingWeekday(documentWith([calendarOf(CALENDAR_UID, weekDaysWorking(() => true))], CALENDAR_UID))).toBe(false)
  })

  it('a calendar the document does not resolve may work no weekday', () => {
    const document = documentWith(
      [calendarOf(CALENDAR_UID, weekDaysWorking(() => true)), calendarOf(OTHER_CALENDAR_UID, weekDaysWorking(() => false))],
      CALENDAR_UID,
    )
    expect(hasNoWorkingWeekday(document)).toBe(false)
  })

  it('no calendar named and none carried: the default calendar FR-054 resolves works its weekdays', () => {
    expect(hasNoWorkingWeekday(documentWith([], null))).toBe(false)
  })
})
