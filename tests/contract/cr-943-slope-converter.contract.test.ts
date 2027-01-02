// File: cr-943-slope-converter.contract.test: CR-943 spec-only cases: GRS refuses a 1.x file, and step JCS-3 writes minutes and cuts what does not fit the span (SCN-195).

import { describe, expect, it } from 'vitest'

import { convertSemver1ToSemver2 } from '../../tools/grs-json-converter/semver-1-to-2.mjs'
import { relocateSettingsInSemver2 } from '../../tools/grs-json-converter/relocate-settings-in-2.mjs'
import { asDocument, taskRow } from '../unit/cr-646-stage'
import { betaOpenRefusals } from '../unit/grs-json-converter/beta-opens'
import { UTF8, shellStage } from './cr-610-file-flow-stage'

type Obj = Record<string, any>

const START = '2026-12-07T08:00:00'
const FINISH = '2026-12-10T07:00:00'
const SPAN = 4260
const CUT = 'The converter shortened the slopes of a task, because the start slope plus the finish slope was longer'

const oldDocument = (startDays: number, finishDays: number, start = START, finish = FINISH): Obj => ({
  ...(asDocument({
    tasks: [taskRow(7, { start, finish, grs: { startSlopeCalendarDays: startDays, finishSlopeCalendarDays: finishDays } })],
  }) as unknown as Obj),
  grsJsonVersion: '1.1.0',
})

const converted = (document: Obj) => {
  const result = convertSemver1ToSemver2(document, '2.0.0')
  if (!result.ok) throw new Error(result.message)
  const relocated = relocateSettingsInSemver2(result.doc)
  if (!relocated.ok) throw new Error(relocated.message)
  const doc = relocated.doc as Obj
  const { startSlopeElapsedMinutes, finishSlopeElapsedMinutes } = doc.scheduleData.tasks[0].grs
  return { doc, notes: [...result.notes, ...relocated.notes], slopes: [startSlopeElapsedMinutes, finishSlopeElapsedMinutes] }
}

// Spec: IMPS-2095, IMPS-2121, JCR-32, JCR-33
describe('SCN-195 -- a 1.x document that holds slopes in days', () => {
  it('SCN-195: GRS does not open it, tells RS-91 and shows the converter page', async () => {
    const built = await shellStage()
    const before = built.loop.document()
    await built.open(built.file('plan.json', UTF8.encode(JSON.stringify(oldDocument(1, 2)))))
    const notices = built.last().notifications.filter((one) => one.raisedNotifications.some((two) => two.reason === 'RS-91'))
    expect(notices).toHaveLength(1)
    expect(JSON.stringify(notices[0])).toContain('grs-json-converter')
    expect(built.loop.document()).toBe(before)
  })

  it('SCN-195: the converter writes 2.0.0, 1440 and 2820, notes the cut with the uid, and GRS opens the result', () => {
    const found = converted(oldDocument(1, 2))
    expect(found.doc.grsJsonVersion).toBe('2.0.0')
    expect(found.slopes).toEqual([1440, 2820])
    expect(found.notes).toHaveLength(1)
    expect(found.notes[0]).toContain(CUT)
    expect(found.notes[0]).toContain('(7)')
    expect(betaOpenRefusals(found.doc)).toEqual([])
  })

  it.each([
    ['the start slope alone is past the span', 5, 2, START, FINISH, [SPAN, 0]],
    ['the finish stands before the start, so the span is 0', 1, 1, FINISH, START, [0, 0]],
  ])('SCN-195: %s', (_name, startDays, finishDays, start, finish, slopes) => {
    const found = converted(oldDocument(startDays, finishDays, start, finish))
    expect(found.slopes).toEqual(slopes)
    expect(found.notes[0]).toContain(CUT)
  })

  it('SCN-195: two days that equal the span exactly are not cut', () => {
    const found = converted(oldDocument(1, 1, '2026-12-07T08:00:00', '2026-12-09T08:00:00'))
    expect(found.slopes).toEqual([1440, 1440])
    expect(found.notes).toEqual([])
  })

  // Spec: JCR-41, SCN-594
  it.each([
    ['an offset on the start', '2026-12-07T08:00:00+09:00', FINISH, SPAN],
    ['an offset Z on the finish', START, '2026-12-10T07:00:00Z', SPAN + 540],
    ['fractional seconds', '2026-12-07T08:00:00.500', FINISH, SPAN],
    ['a space after the start', `${START} `, FINISH, SPAN],
    ['dates without a time', '2026-12-07', '2026-12-09', 3420],
  ])('SCN-195: with %s the span is counted as GRS reads it, in a document of UTC+09:00', (_name, start, finish, span) => {
    const document = oldDocument(5, 5, start, finish)
    const found = converted({ ...document, scheduleData: { ...document.scheduleData, scheduleDataTimeZone: { utcOffset: '+09:00' } } })
    expect(found.slopes).toEqual([span, 0])
    expect(found.notes).toHaveLength(1)
    expect(found.notes[0]).toContain(CUT)
    expect(found.notes[0]).toContain('(7)')
  })

  it.each([
    ['the start', '2026-12-07T08:00:00z', FINISH],
    ['the finish', START, '2026-02-30T08:00:00'],
  ])('SCN-195: where %s cannot be read, the slopes are only multiplied and nothing is noted', (_name, start, finish) => {
    const found = converted(oldDocument(5, 5, start, finish))
    expect(found.slopes).toEqual([7200, 7200])
    expect(found.notes).toEqual([])
  })
})
