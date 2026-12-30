// File: dfc-294-t-019-the-carried-original-is-dropped-only-by-an-actual-edit.test: MSPDI actual duration follows the task's actual dates.

import { readRepoFile } from '../spec-files'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import {
  documentFromMspdi,
  mspdiFromDocument,
  MSPDI_NAMESPACE,
} from '../../src/adapter/document-codec/mspdi-codec'
import type { Document } from '../../src/entity/document-model/document/document'
import { MINUTES_PER_CALENDAR_DAY } from '../../src/entity/document-model/schedule/schedule'
import { editTask, type TaskCommand } from '../../src/use-case/edit-document/edit-task'
import { bare, specTable, type SpecTable, unbroken } from './spec-table'

const LAST_SAVED_AT = '2026-10-03T09:00:00'

const DEFAULT_TASK_GROUP_NAME_FIXTURE = 'fixture default task group name'

const REQUIREMENTS = unbroken(readRepoFile(
  join(process.cwd(), 'docs', 'spec', '01-04-requirements.md'),
  'utf8',
))

// Spec: IMPS-393, IMPS-394
const IMPORTED_DURATION_EXCLUSION =
  '`GRS` は、MSPDI から読んだ `ActualDuration` の原値をエクスポート用に保存しないこと。'

const EXPORTED_DURATION_CALCULATION =
  '`GRS` は、MSPDI に書く `ActualDuration` を表 T-764 の `EX-32` に従って算出すること。'

const T_108: SpecTable = specTable('T-108')
const T_059: SpecTable = specTable('T-059')

const rowIdOf = (caseKey: string): string => caseKey.split('/')[0] ?? caseKey

function commandNameOf(caseKey: string): string {
  const specTableRowId = rowIdOf(caseKey)
  const found = T_108.rows.find((one) => one.id === specTableRowId)
  if (found === undefined) throw new Error(`table T-108 has no row ${specTableRowId}`)
  const name = bare(found.by['確定名'] ?? '')
  if (name === '') throw new Error(`table T-108 row ${specTableRowId} names no 確定名`)
  return name
}

function meaningOf(specTableRowId: string): string {
  const found = T_108.rows.find((one) => one.id === specTableRowId)
  if (found === undefined) throw new Error(`table T-108 has no row ${specTableRowId}`)
  return found.cells.join(' ')
}

const ACTUAL_EDITS = ['CM-13', 'CM-14', 'CM-15'] as const
const PLAN_EDITS = ['CM-105/name', 'CM-105/planDates'] as const

const WEEK_DAYS = [1, 2, 3, 4, 5, 6, 7]
  .map(
    (dayType) =>
      `<WeekDay><DayType>${dayType}</DayType><DayWorking>${
        dayType === 1 || dayType === 7 ? 0 : 1
      }</DayWorking></WeekDay>`,
  )
  .join('')

const CALENDAR_XML = `  <Calendars>
    <Calendar>
      <UID>1</UID>
      <Name>Standard</Name>
      <IsBaseCalendar>1</IsBaseCalendar>
      <BaseCalendarUID>-1</BaseCalendarUID>
      <WeekDays>${WEEK_DAYS}</WeekDays>
    </Calendar>
  </Calendars>`

const TASK_UID = 1

const CARRIED_ACTUAL_DURATION = 'PT37H0M0S'
const SUSPENDED_ACTUAL_DURATION = 'PT40H0M0S'
const UNSTARTED_ACTUAL_DURATION = 'PT0H0M0S'

const SUSPENDED_TASK_XML = `    <Task>
      <UID>${TASK_UID}</UID>
      <ID>1</ID>
      <Name>Carried</Name>
      <OutlineNumber>1</OutlineNumber>
      <OutlineLevel>1</OutlineLevel>
      <Start>2026-04-06T08:00:00</Start>
      <Finish>2026-04-24T17:00:00</Finish>
      <Milestone>0</Milestone>
      <Summary>0</Summary>
      <ActualStart>2026-04-06T08:00:00</ActualStart>
      <ActualDuration>${CARRIED_ACTUAL_DURATION}</ActualDuration>
      <Stop>2026-04-10T17:00:00</Stop>
      <Resume>2026-05-11T08:00:00</Resume>
      <ResumeValid>1</ResumeValid>
    </Task>`

const UNSTARTED_TASK_XML = `    <Task>
      <UID>${TASK_UID}</UID>
      <ID>1</ID>
      <Name>Carried</Name>
      <OutlineNumber>1</OutlineNumber>
      <OutlineLevel>1</OutlineLevel>
      <Start>2026-04-06T08:00:00</Start>
      <Finish>2026-04-24T17:00:00</Finish>
      <Milestone>0</Milestone>
      <Summary>0</Summary>
    </Task>`

const fileOf = (taskXml: string): string => `<?xml version="1.0" encoding="UTF-8"?>
<Project xmlns="${MSPDI_NAMESPACE}">
  <Name>Carry fixture</Name>
  <CalendarUID>1</CalendarUID>
${CALENDAR_XML}
  <Tasks>
${taskXml}
  </Tasks>
</Project>
`

const SUSPENDED_FILE = fileOf(SUSPENDED_TASK_XML)
const UNSTARTED_FILE = fileOf(UNSTARTED_TASK_XML)

// Why: only CM-14 runs on the unstarted task, because FR-043 refuses it once the actual has begun;
// every other command runs on the suspended task, where both candidate answers are a real day.
const fileFor = (specTableRowId: string): string => (specTableRowId === 'CM-14' ? UNSTARTED_FILE : SUSPENDED_FILE)

const TEMPLATE = JSON.parse(
  readRepoFile(
    join(process.cwd(), 'src', 'framework', 'single-html-shell', 'startup-template.json'),
    'utf8',
  ),
) as Document

// Summary: `current()` shall be the document documentFromMspdi starts from for everything MSPDI does not carry.
const current = (): Document => structuredClone(TEMPLATE)

function imported(file: string = SUSPENDED_FILE): Document {
  const reading = documentFromMspdi(file, current())
  if (!reading.ok) {
    throw new Error(
      `the fixture is not a readable MSPDI: ${reading.faults
        .map((fault) => `${fault.at} ${fault.what}`)
        .join('; ')}`,
    )
  }
  // Spec: IMPS-393
  const importedTasks = reading.document.scheduleData.tasks ?? []
  expect(importedTasks).toHaveLength(1)
  for (const task of importedTasks) {
    expect(task.grs.passthrough ?? {}, `task ${task.uid}`).not.toHaveProperty('ActualDuration')
  }
  return reading.document
}

function exportedActualDuration(document: Document): string | null {
  const { text } = mspdiFromDocument(document, LAST_SAVED_AT)
  const found = /<ActualDuration>([^<]*)<\/ActualDuration>/.exec(text)
  return found === null ? null : (found[1] ?? null)
}

function edited(document: Document, command: TaskCommand): Document {
  const result = editTask(document, command, DEFAULT_TASK_GROUP_NAME_FIXTURE)
  if (!result.ok) {
    throw new Error(
      `the fixture could not take ${command.type}: ${result.refusals
        .map((one) => `${one.command} ${one.rule} ${one.what}`)
        .join('; ')}`,
    )
  }
  return result.document
}

// Why: the kind is the T-108 cell, so a renamed command reaches this file; the arguments are this
// file's own, because T-108 has no argument column.
function commandFor(specTableRowId: string): TaskCommand {
  const type = commandNameOf(specTableRowId)
  switch (specTableRowId) {
    case 'CM-13':
      return {
        type,
        taskUid: TASK_UID,
        progressStatus: 'suspendedWithoutResumeDate',
        actualStart: '2026-04-06T08:00:00',
        actualStop: '2026-04-08T17:00:00',
      } as unknown as TaskCommand
    case 'CM-14':
      return {
        type,
        taskUid: TASK_UID,
        grabbedPoint: 'barDummyStart',
        releasedPlace: { start: '2026-04-07', finish: '2026-04-07' },
        snapMinutes: MINUTES_PER_CALENDAR_DAY,
      } as unknown as TaskCommand
    case 'CM-15':
      return { type, taskUid: TASK_UID } as unknown as TaskCommand
    case 'CM-105/name':
      return { type, taskUid: TASK_UID, set: { name: 'RenamedAndNothingElse' } } as unknown as TaskCommand
    case 'CM-105/planDates':
      return {
        type,
        taskUid: TASK_UID,
        set: { start: '2026-04-13T00:00:00', finish: '2026-05-01T00:00:00' },
      } as unknown as TaskCommand
    default:
      throw new Error(`this file states no arguments for table T-108 row ${specTableRowId}`)
  }
}

// Spec: IMPS-393, IMPS-394, EX-32, DV-11
describe('T-019 -- the manuscript this file is driven by', () => {
  it('IMPS-393: the imported duration is excluded and IMPS-394 requires a calculated export', () => {
    expect(REQUIREMENTS).toContain(IMPORTED_DURATION_EXCLUSION)
    expect(REQUIREMENTS).toContain(EXPORTED_DURATION_CALCULATION)
    expect(REQUIREMENTS).toContain('`GRS` は、着手前のタスクに 0 分を書くこと。')
    expect(REQUIREMENTS).toContain('`GRS` は、着手済みのタスクに、`actualStart` から `actualStop`（完了後は `actualFinish`）までの 1 区間のプロジェクトカレンダーの稼働時間を、中断中の稼働時間を含めて書くこと（着手直後は 0 分）。')
  })

  it('DV-11: Task/ActualDuration is computed from the actual dates', () => {
    const row = T_059.rows.find((one) => one.id === 'DV-11')
    expect(row, 'table T-059 no longer holds DV-11').not.toBeUndefined()
    expect(row?.cells.join(' ')).toContain('Task/ActualDuration')
    expect(row?.cells.join(' ')).toContain('`mspdiActualDurationMinutes`')
    expect(row?.cells.join(' ')).toContain('GRS は表 T-764 の `EX-32` に従い、`actualStart` から実績の終わりまでの稼働時間を、非稼働日の端の日を数えずに書く —— `IMPS-412` の実績の長さとは違う（`LM-22`）。')
  })

  it('CM-13: T-108 distinguishes progress status edits, starting actuals and switching status from plan edits', () => {
    // Spec: CM-13, CM-14, CM-15
    expect(meaningOf('CM-13')).toContain('GRS は表 T-019 に従って指定の状態に必要な日時を置き、不要な日時を消す。')
    expect(meaningOf('CM-13')).toContain('GRS は中断の 2 状態でだけ `isSuspended` に true を書き、ほかの状態ではキーを省く。')
    expect(meaningOf('CM-14')).toContain('実績を置き始める')
    expect(commandNameOf('CM-15')).toBe('switchTaskToNextProgressStatus')
    expect(meaningOf('CM-15')).toContain('GRS は画面内で表 T-021a の次の状態に切り替える。')
    expect(meaningOf('CM-15')).toContain('画面は `PV-1`・`PV-5` で実績を戻すときに `actualToRestore` を渡す。')
    // Why: the two controls must not be about the actuals; if either cell came to mention them, the
    // control cases below would stop being controls.
    expect(meaningOf('CM-105')).toContain('タスクの名')
    expect(meaningOf('CM-105')).toContain('予定の日時')
  })

  // Spec: MR-7, EX-32
  it('EX-32: the suspended task exports its calculated duration despite a conflicting input duration', () => {
    expect(SUSPENDED_FILE).toContain(`<ActualDuration>${CARRIED_ACTUAL_DURATION}</ActualDuration>`)
    expect(CARRIED_ACTUAL_DURATION).not.toBe(SUSPENDED_ACTUAL_DURATION)
    const untouched = exportedActualDuration(imported())
    expect(untouched, 'the untouched export wrote no ActualDuration at all').not.toBeNull()
    expect(untouched).toBe(SUSPENDED_ACTUAL_DURATION)
  })

  it('⛔ FR-043 really does refuse CM-14 on a task whose actual has begun', () => {
    // Why: measured rather than assumed, because it is the whole reason CM-14 runs on a second fixture.
    const refused = editTask(imported(SUSPENDED_FILE), commandFor('CM-14'), DEFAULT_TASK_GROUP_NAME_FIXTURE)

    expect(refused.ok, 'CM-14 was accepted on a started task, so this file has a fixture too many').toBe(
      false,
    )
  })
})

// Spec: IMPS-393, IMPS-394, EX-32, EX-9
describe('EX-32 -- export calculates the duration before any actual edit', () => {
  it('EX-32: an untouched import writes the length DV-11 computes from the actual dates', () => {
    const document = imported()
    expect(exportedActualDuration(document)).toBe(SUSPENDED_ACTUAL_DURATION)
  })

  // Spec: PA-1, MR-5, EX-32
  it('PA-1: a task imported without ActualDuration or actual dates exports zero minutes', () => {
    expect(UNSTARTED_FILE).not.toContain('<ActualDuration>')
    const document = imported(UNSTARTED_FILE)
    const task = document.scheduleData.tasks?.[0]
    expect(task).toBeDefined()
    expect(task).not.toHaveProperty('actualStart')
    expect(task).not.toHaveProperty('actualStop')
    expect(exportedActualDuration(document)).toBe(UNSTARTED_ACTUAL_DURATION)
  })

  // Spec: MR-5, MR-7, IMPS-393, IMPS-394, EX-32, EX-9
  it('MR-5: a positive duration without actual dates starts the task at its planned start', () => {
    const positiveDurationFile = UNSTARTED_FILE.replace('</Task>', '<ActualDuration>PT37H</ActualDuration></Task>')
    expect(positiveDurationFile).toContain('<ActualDuration>PT37H</ActualDuration>')
    const document = imported(positiveDurationFile)
    const task = document.scheduleData.tasks?.[0]
    expect(task?.actualStart).toBe('2026-04-06T08:00:00')
    expect(task?.actualStop).toBe('2026-04-10T14:00:00')
    expect(exportedActualDuration(document)).toBe(CARRIED_ACTUAL_DURATION)
  })

  for (const specTableRowId of PLAN_EDITS) {
    it(`${rowIdOf(specTableRowId)}: ${commandNameOf(specTableRowId)} leaves the calculated actual duration unchanged (${specTableRowId})`, () => {
      const after = edited(imported(), commandFor(specTableRowId))

      expect(exportedActualDuration(after)).toBe(SUSPENDED_ACTUAL_DURATION)
      expect(exportedActualDuration(after)).not.toBe(CARRIED_ACTUAL_DURATION)
    })
  }

  it('CM-13: an actual edit changes the exported duration while a name edit preserves it', () => {
    const kept = exportedActualDuration(edited(imported(), commandFor('CM-105/name')))
    const released = exportedActualDuration(edited(imported(), commandFor('CM-13')))

    expect(kept).toBe(SUSPENDED_ACTUAL_DURATION)
    expect(released).toBe('PT24H0M0S')
    expect(
      released,
      'the plan-side edit and the actual-side edit wrote the same ActualDuration, so nothing here is measured',
    ).not.toBe(kept)
  })
})

// Spec: EX-32, CM-13, CM-14, CM-15, PV-4
describe('T-019 -- an edit of the actuals changes the computed value', () => {
  const expectedDurations = {
    'CM-13': 'PT24H0M0S',
    'CM-14': 'PT8H0M0S',
    'CM-15': UNSTARTED_ACTUAL_DURATION,
  } as const
  for (const specTableRowId of ACTUAL_EDITS) {
    // Spec: IMPS-394
    it(`${specTableRowId}: ${commandNameOf(specTableRowId)} exports the duration of the resulting actual`, () => {
      const after = edited(imported(fileFor(specTableRowId)), commandFor(specTableRowId))

      expect(exportedActualDuration(after)).toBe(expectedDurations[specTableRowId])
      expect(exportedActualDuration(after)).not.toBe(CARRIED_ACTUAL_DURATION)
    })
  }

  it('⭐ the control: the reading itself still finds an ActualDuration when one is written', () => {
    const after = edited(imported(), commandFor('CM-13'))

    expect(
      exportedActualDuration(after),
      'DV-11 owes an ActualDuration for a started task after CM-13',
    ).not.toBeNull()
  })
})
