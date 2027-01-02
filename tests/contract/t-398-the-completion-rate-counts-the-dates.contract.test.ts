// File: t-398-the-completion-rate-counts-the-dates.contract.test: Contract cases for table T-398: the completion rate counts the actual length from the dates, and a reversed input is refused.

import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { describe, expect, it } from 'vitest'

import { documentFromJson } from '../../src/adapter/document-codec/json-codec'
import { taskGroupDocument, taskOf } from '../unit/cr-541-stage'
import { percentOfUid } from '../fixtures/actual-to-planned-duration-percent'
import { grsJsonFileOf } from '../fixtures/grs-json-file-document'

type Loose = Record<string, unknown>

const GROUP = '00000001-0000-4000-8000-000000000000'
const SCHEMA = JSON.parse(readFileSync(resolve('docs/spec/_source/grs-document.schema.json'), 'utf8')) as { $defs: Record<string, { properties?: Loose }> }

function decodedOf(task: Loose): ReturnType<typeof documentFromJson> {
  const raw = taskGroupDocument([{ id: GROUP, parentId: null }])
  raw.scheduleData.highestIssuedUid = 1000
  raw.scheduleData.tasks = [{ ...task, grs: { ...(task['grs'] as Loose), taskGroupId: GROUP } }]
  return documentFromJson(JSON.stringify(grsJsonFileOf(raw)))
}

describe('T-398 IMPS-462 -- the actualDuration of the formula is the length FR-011 counts from the dates', () => {
  // Spec: IMPS-462
  it('a Task holds no actualDuration column, so nothing but the dates can feed the numerator', () => {
    expect(Object.keys(SCHEMA.$defs['Task']!.properties ?? {})).not.toContain('actualDuration')
  })

  // Spec: IMPS-462
  it('Thursday to the next Tuesday over a weekend counts four working days of ten, so the percent reads 40 from the dates', () => {
    const decoded = decodedOf(
      taskOf(1, {
        start: '2027-05-03T08:00:00',
        finish: '2027-05-14T17:00:00',
        actualStart: '2027-05-06T08:00:00',
        actualStop: '2027-05-11T17:00:00',
      }),
    )
    if (!decoded.ok) throw new Error(JSON.stringify(decoded.faults))
    expect(percentOfUid(decoded.document, 1)).toBe(40)
  })
})

describe('T-398 IMPS-484 -- a finish before the start is not rounded to finish = start', () => {
  // Why: the refusal itself is IMPS-483 (FR-023, at the open); the codec only must not move the finish onto the start.
  // Spec: IMPS-484
  it('a GRS JSON task whose finish is a day before its start is never read with the finish moved onto the start', () => {
    const decoded = decodedOf(taskOf(1, { start: '2027-05-10T08:00:00', finish: '2027-05-07T17:00:00' }))
    const read = decoded.ok ? decoded.document.scheduleData.tasks![0]! : null
    expect(read?.finish ?? 'refused').not.toBe('2027-05-10T08:00:00')
    expect(read === null || read.finish === '2027-05-07T17:00:00').toBe(true)
  })

  // Spec: IMPS-484
  it('the same task with its finish after its start is read as written (the premise of the case above)', () => {
    const decoded = decodedOf(taskOf(1, { start: '2027-05-07T08:00:00', finish: '2027-05-10T17:00:00' }))
    expect(decoded.ok).toBe(true)
    if (decoded.ok) expect(decoded.document.scheduleData.tasks![0]!.finish).toBe('2027-05-10T17:00:00')
  })
})
