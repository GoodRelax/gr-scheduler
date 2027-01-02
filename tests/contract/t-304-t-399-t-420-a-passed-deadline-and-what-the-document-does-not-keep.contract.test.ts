// File: t-304-t-399-t-420-a-passed-deadline-and-what-the-document-does-not-keep.contract.test: Contract cases for T-304 IMPS-513, T-399 IMPS-494 and T-420 IMPS-525: a passed deadline is not a delay; no marker colour or line flag is kept.

import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { describe, expect, it } from 'vitest'

import { documentFromJson } from '../../src/adapter/document-codec/json-codec'
import { dayOf, progressMarkerOf, type CalendarDay } from '../../src/entity/document-model/schedule/schedule'
import type { Task } from '../../src/entity/document-model/schedule/schedule-entities'
import { taskGroupDocument, taskOf } from '../unit/cr-541-stage'
import { grsJsonFileOf } from '../fixtures/grs-json-file-document'

type Loose = Record<string, unknown>

const GROUP = '00000001-0000-4000-8000-000000000000'
const SCHEMA = JSON.parse(readFileSync(resolve('docs/spec/_source/grs-document.schema.json'), 'utf8')) as unknown

function taskFrom(part: Loose): Task {
  const raw = taskGroupDocument([{ id: GROUP, parentId: null }])
  raw.scheduleData.highestIssuedUid = 1000
  raw.scheduleData.tasks = [{ ...taskOf(1, part), grs: { ...((taskOf(1, part)['grs'] as Loose) ?? {}), taskGroupId: GROUP } }]
  const decoded = documentFromJson(JSON.stringify(grsJsonFileOf(raw)))
  if (!decoded.ok) throw new Error(JSON.stringify(decoded.faults))
  return decoded.document.scheduleData.tasks![0]!
}

const STATUS = dayOf('2027-05-21T17:00:00') as CalendarDay
const PASSED_DEADLINE = '2027-05-12T17:00:00'

describe('T-304 IMPS-513 -- a passed deadline alone does not make a task late (PM-4)', () => {
  // Spec: IMPS-513
  it.each([
    ['in progress, finish still ahead', { start: '2027-05-10T08:00:00', finish: '2027-05-28T17:00:00', actualStart: '2027-05-10T08:00:00', actualStop: '2027-05-21T17:00:00' }, 'PM-1'],
    ['not started, start still ahead', { start: '2027-05-24T08:00:00', finish: '2027-05-28T17:00:00' }, 'PM-1a'],
    ['finished after the deadline', { start: '2027-05-10T08:00:00', finish: '2027-05-14T17:00:00', actualStart: '2027-05-10T08:00:00', actualFinish: '2027-05-18T17:00:00' }, 'PM-2'],
  ] as const)('%s, with a deadline passed before the status date: %s, not PM-4', (_name, part, expected) => {
    const withDeadline = taskFrom({ ...part, deadline: PASSED_DEADLINE })
    expect(withDeadline.deadline, 'premise: the deadline is kept').toBe(PASSED_DEADLINE)
    expect(progressMarkerOf(withDeadline, STATUS)).toBe(expected)
    expect(progressMarkerOf(taskFrom(part), STATUS)).toBe(expected)
  })
})

// Why: every property name the GRS JSON schema allows anywhere, so "is not kept" reads as "has no column".
function propertyNames(node: unknown, into: Set<string> = new Set()): Set<string> {
  if (Array.isArray(node)) node.forEach((one) => propertyNames(one, into))
  else if (node !== null && typeof node === 'object') {
    const entry = node as Record<string, unknown>
    const properties = entry['properties']
    if (properties !== null && typeof properties === 'object') Object.keys(properties).forEach((name) => into.add(name))
    Object.values(entry).forEach((one) => propertyNames(one, into))
  }
  return into
}

describe('T-399 IMPS-494 -- no colour of the progress status mark of its own is saved', () => {
  // Spec: IMPS-494
  it('no column of the GRS JSON pairs a mark or marker with a colour, and the task style holds only shape, fill and stroke', () => {
    const names = [...propertyNames(SCHEMA)]
    expect(names.filter((name) => /mark/i.test(name) && /colou?r/i.test(name))).toEqual([])
    const taskStyle = (SCHEMA as { $defs: Record<string, { properties?: Loose }> }).$defs['TaskStyle']!
    expect(Object.keys(taskStyle.properties ?? {}).sort()).toEqual(['fill', 'milestoneShape', 'stroke', 'taskShape'])
  })
})

describe('T-420 IMPS-525 -- the shown state of the status date line is not kept apart from statusDate', () => {
  // Spec: IMPS-525
  it('statusDate is the only column of the GRS JSON whose name speaks of the status date or its line', () => {
    expect([...propertyNames(SCHEMA)].filter((name) => /status(date|day|line)/i.test(name))).toEqual(['statusDate'])
  })
})
