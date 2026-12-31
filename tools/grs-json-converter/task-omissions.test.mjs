import { deepStrictEqual, doesNotMatch, strictEqual } from 'node:assert'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

import {
  checkVersionTable,
  convertBetween,
  detectVersion,
  newestIndex,
  targetIndexes,
} from './grs-json-versions.mjs'

const versions = checkVersionTable(JSON.parse(readFileSync(new URL('./grs-json-versions.json', import.meta.url), 'utf8')))
const taskGroupId = '11111111-1111-4111-8111-111111111111'
const summaryElement = { UID: '0', Name: 'Summary', CalendarUID: '1' }
const blankElement = { UID: '9', IsNull: '1', CalendarUID: '-1' }
const columnNote = 'DATA LOSS: The converter dropped Task.calendarUid'
const elementNote = 'DATA LOSS: The converter dropped Task.grs.passthrough.CalendarUID'
const retiredKeyNote = 'DATA LOSS: The converter dropped Task.grs.passthrough.#StopCountedFrom'

/** @purity pure */
function alphaDocumentOf(taskFields) {
  const tasks = taskFields.map((fields, index) => ({
    uid: index + 2,
    start: '2026-12-01T08:00:00',
    finish: '2026-12-01T17:00:00',
    ...fields,
  }))
  return {
    schemaVersion: versions.versions[0].value,
    documentSettings: {},
    schedule: {
      project: {
        calendarUid: 1,
        scheduleDataTimeZone: 'UTC+00:00',
        carryElements: [summaryElement, blankElement].map((fields, ordinal) => ({ name: 'Task', fields, ordinal })),
      },
      calendars: [{ uid: 1, isBaseCalendar: true }],
      tasks,
      resources: [{ uid: 8, calendarUid: 1 }],
      assignments: [],
      taskGroups: [{ id: taskGroupId }],
      taskGroupMembers: tasks.map(({ uid }) => ({ taskUid: uid, taskGroupId })),
      taskVisuals: [],
    },
  }
}

test('alpha drops task calendar values and retired notes before repair and reports each omission once', () => {
  const alpha = alphaDocumentOf([
    {
      calendarUid: 1,
      carry: { CalendarUID: '1', '#StopCountedFrom': 'PT1H', '#FutureNote': 'keep' },
      carryElements: [{ name: 'CalendarUID', fields: { value: '2' } }],
    },
    { calendarUid: -1 },
    { calendarUid: 100 },
    { calendarUid: null },
    {},
  ])
  const before = structuredClone(alpha)
  const result = convertBetween(versions, alpha, 0, newestIndex(versions))
  strictEqual(result.ok, true, result.message)

  const schedule = result.doc.scheduleData
  deepStrictEqual(schedule.tasks.map((task) => Object.hasOwn(task, 'calendarUid')), [false, false, false, false, false])
  deepStrictEqual(schedule.tasks[0].grs.passthrough, { '#FutureNote': 'keep' })
  strictEqual(schedule.project.calendarUid, 1)
  strictEqual(schedule.resources[0].calendarUid, 1)
  deepStrictEqual(schedule.passthroughTasks.map(({ mspdiElement }) => mspdiElement), [summaryElement, blankElement])
  deepStrictEqual(result.notes.filter((note) => note.startsWith('DATA LOSS: The converter dropped Task.')), [
    `${columnNote} (3 times; 2, 3, 4)`,
    `${elementNote} (2)`,
    `${retiredKeyNote} (2)`,
  ])
  doesNotMatch(result.notes.join('\n'), /A task named a calendar|A task calendar uid|joined into one array/)
  deepStrictEqual(alpha, before)
})

for (const [key, value] of [
  ['schemaVersionUtc', versions.versions[1].value],
  ['grsJsonVersion', '1.1.0'],
]) {
  test(`${key} ${value} drops task values and preserves whole carried rows`, () => {
    const document = {
      [key]: value,
      scheduleData: {
        project: { calendarUid: 1 },
        resources: [{ uid: 8, calendarUid: 1 }],
        calendars: [{ uid: 1 }],
        passthroughCalendars: [{ mspdiElement: { UID: '10' } }],
        passthroughTasks: [{ mspdiElement: summaryElement }, { precedingTaskUid: 2, mspdiElement: blankElement }],
        tasks: [
          { uid: 2, calendarUid: 1, grs: { taskGroupId, passthrough: { CalendarUID: '1', '#StopCountedFrom': 'PT1H' } } },
          { uid: 3, grs: { taskGroupId, passthrough: { CalendarUID: '-1', '#FutureNote': 'keep' } } },
        ],
      },
    }
    const before = structuredClone(document)
    const source = detectVersion(versions, document)
    strictEqual(source.kind, 'version')
    const result = convertBetween(versions, document, source.index, newestIndex(versions))
    strictEqual(result.ok, true, result.message)
    deepStrictEqual(result.doc.scheduleData, {
      ...before.scheduleData,
      tasks: [
        { uid: 2, grs: { taskGroupId } },
        { uid: 3, grs: { taskGroupId, passthrough: { '#FutureNote': 'keep' } } },
      ],
    })
    deepStrictEqual(result.notes, [`${columnNote} (2)`, `${elementNote} (2 times; 2, 3)`, `${retiredKeyNote} (2)`])
    deepStrictEqual(document, before)
  })
}

test('a same-major file with a retired column has no conversion target', () => {
  const document = { grsJsonVersion: '2.1.0', scheduleData: { tasks: [{ uid: 2, calendarUid: 1 }] } }
  const source = detectVersion(versions, document)
  strictEqual(source.kind, 'version')
  strictEqual(source.index, newestIndex(versions))
  deepStrictEqual(targetIndexes(versions, source.index), [])
})
