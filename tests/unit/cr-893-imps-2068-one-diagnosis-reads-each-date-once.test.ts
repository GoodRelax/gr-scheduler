// File: cr-893-imps-2068-one-diagnosis-reads-each-date-once.test: CR-893 / IMPS-2068: one Delay Diagnosis reads each date text once on each side, however many rules ask for it.

import { describe, expect, it, vi } from 'vitest'

import { diagnoseDelay, workingCalendarOf } from '../../src/entity/document-model/schedule/schedule'
import { measuringDocument, measuringDocumentTimesTen } from '../fixtures/delay-diagnosis-documents'

const reads = vi.hoisted(() => ({ isCounting: false, byText: new Map<string, number>() }))

// Why: every reading of a date text from outside calendar-day goes through these five, so their calls count the readings.
vi.mock('../../src/entity/document-model/schedule/calendar-day', async (importOriginal) => {
  const original = await importOriginal<typeof import('../../src/entity/document-model/schedule/calendar-day')>()
  const counted = <T extends (text: never, held: never) => unknown>(read: T): T => ((text: never, held: never) => {
    if (reads.isCounting && typeof text === 'string') reads.byText.set(text, (reads.byText.get(text) ?? 0) + 1)
    return read(text, held)
  }) as T
  return {
    ...original,
    dayOf: counted(original.dayOf),
    finishSideDayOf: counted(original.finishSideDayOf),
    instantOf: counted(original.instantOf),
    instantOrDayInstantOf: counted(original.instantOrDayInstantOf),
    isDateWithoutTime: counted(original.isDateWithoutTime),
  }
})

// Why: the day on the start side (1), the day on the finish side (1), and the instant on each side (1 each) are the
// most one text costs.
const MOST_READINGS_OF_ONE_TEXT = 4

const readingsOf = (document: ReturnType<typeof measuringDocument>): ReadonlyMap<string, number> => {
  const calendar = workingCalendarOf(document.scheduleData)
  reads.byText.clear()
  reads.isCounting = true
  diagnoseDelay(document, calendar)
  reads.isCounting = false
  return new Map(reads.byText)
}

// Spec: IMPS-2068, IMPS-2071, NFR-016
describe('IMPS-2068 -- one Delay Diagnosis reads each date text once on each side', () => {
  const measuring = measuringDocument()

  it('Given the measuring document (MC-10) When the delay is diagnosed Then no date text is read more often than one reading of each side takes', () => {
    const readings = readingsOf(measuring)
    expect(readings.size).toBeGreaterThan(100)
    expect(Math.max(...readings.values())).toBeLessThanOrEqual(MOST_READINGS_OF_ONE_TEXT)
  })

  it('Given the measuring document laid down ten times When the delay is diagnosed Then each date text is read as often as in the one document', () => {
    const one = readingsOf(measuring)
    const ten = readingsOf(measuringDocumentTimesTen(measuring))
    expect([...ten].filter(([text, count]) => count > (one.get(text) ?? MOST_READINGS_OF_ONE_TEXT))).toEqual([])
  })
})
