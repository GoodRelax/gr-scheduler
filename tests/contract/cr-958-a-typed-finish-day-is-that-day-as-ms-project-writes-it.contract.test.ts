// File: cr-958-a-typed-finish-day-is-that-day-as-ms-project-writes-it.contract.test: CR-958 (BGQA124 question 11, BGQA148): SCN-570 .. SCN-587, the typed finish day, the day shown, the marks, the finish edge let go and the refusal of a task of no length, as MS Project does them.

import { afterEach, describe, expect, it, vi } from 'vitest'

import { commandFromFieldCommit, type InputContext } from '../../src/adapter/input-command-translator/input-command-translator'
import { statusLineWrites } from '../../src/adapter/input-command-translator/zoom-and-fit'
import { documentFromJson } from '../../src/adapter/document-codec/json-codec'
import { jsonFromDocument } from '../../src/adapter/document-codec/document-codec'
import { documentFromMspdi } from '../../src/adapter/document-codec/mspdi-codec'
import { delayReportTableRows } from '../../src/adapter/screen-renderer/delay-diagnosis-report'
import displayWords from '../../src/adapter/screen-renderer/display-words.json'
import { statusDateField } from '../../src/adapter/screen-renderer/document-settings-fields'
import type { FieldCommit } from '../../src/adapter/screen-renderer/screen-renderer'
import { dateTimeText, shownDateTimesOf } from '../../src/adapter/screen-renderer/table-window'
import { taskFields } from '../../src/adapter/screen-renderer/task-fields'
import type { Document } from '../../src/entity/document-model/document/document'
import { SETTINGS_DEFAULTS, type DocumentSettings } from '../../src/entity/document-model/document-settings/document-settings'
import {
  diagnoseDelay, instantOnSide, minutesPerWorkingDayOf, plannedLengthMinutesOf, projectOf, searchRowsOf, workingCalendarOf, type Task,
} from '../../src/entity/document-model/schedule/schedule'
import { emptySelection } from '../../src/entity/document-model/selection/selection'
import { readLocalNow } from '../../src/framework/single-html-shell/clock-readers'
import { emptyScreenSession } from '../../src/use-case/advance-screen-session/advance-screen-session'
import { notificationReasonOfRefusals } from '../../src/use-case/advance-screen-session/outcome-notification-reasons'
import { editDocument, type DocumentCommand, type EditResult, type SettingsLimits } from '../../src/use-case/edit-document/edit-document'
import { pointAnswering, scanGrabAreas } from '../unit/cr-430-bench'
import { drawnTask, frameOf, planBox, xOfDay } from '../unit/cr-430-stage'
import { taskPlacement } from '../../src/entity/layout-engine/schedule-layout/schedule-layout'
import { asDocument, mspdiTask, mspdiText, restoreAnimationFrames, stage, taskRow, type Stage } from '../unit/cr-646-stage'
import {
  HOUR_TIER, SOURCE, hitAt, planBox as sceneBoxOf, pointer, stage as sceneStage, taskOf,
} from '../unit/cr-850-stage'
import { UTF8, benchWithOpenedPlan, planDocument, type Loose } from './cr-947-stage'

afterEach(() => {
  restoreAnimationFrames()
  vi.useRealTimers()
})

const LIMITS: SettingsLimits = { zoomMin: 0.02, zoomMax: 64, taskGroupLanesWidthWithoutTaskGroupPanel: 982 }
// Why: the document on the screen a file is opened over.
const HOST = asDocument()
const DESIGN = 1
const MILESTONE = 2
const TYPED = '2027-01-08'
const DAY_AFTER = '2027-01-09'
const JANUARY = {
  type: 'fixed', leftEdgeDay: '2027-01-01', leftEdgeDayOffsetPercent: 0,
  topEdgeTaskGroupId: '64600000-0000-4000-8000-000000000001', topEdgeTaskGroupOffsetPercent: 0,
} as const

interface Hours { readonly startTime: string; readonly finishTime: string }
// Why: "the 0:00 document" and "the 17:00 document" of the scenarios, by the default times of the project (IMPS-909).
const MIDNIGHT: Hours = { startTime: '00:00:00', finishTime: '00:00:00' }
const SEVENTEEN: Hours = { startTime: '08:00:00', finishTime: '17:00:00' }

const spans = (...pairs: readonly (readonly [string, string])[]) => pairs.map(([fromTime, toTime]) => ({ fromTime, toTime }))
const AROUND_THE_CLOCK = [1, 2, 3, 4, 5, 6, 7].map((dayType) => ({ dayType, dayWorking: true, workingTimes: spans(['00:00:00', '00:00:00']) }))
const OFFICE_HOURS = [1, 2, 3, 4, 5, 6, 7].map((dayType) =>
  dayType === 1 || dayType === 7 ? { dayType, dayWorking: false } : { dayType, dayWorking: true, workingTimes: spans(['08:00:00', '12:00:00'], ['13:00:00', '17:00:00']) })
// Why: SCN-572 needs a last span that ends after the default finish time.
const LONG_HOURS = OFFICE_HOURS.map((day) => (day.dayWorking ? { ...day, workingTimes: spans(['08:00:00', '12:00:00'], ['13:00:00', '18:00:00']) } : day))

/** @purity pure */
function documentOf(hours: Hours, tasks: readonly Record<string, unknown>[], part: {
  readonly project?: Record<string, unknown>
  readonly weekDays?: readonly unknown[]
  readonly settings?: Record<string, unknown>
} = {}): Document {
  const built = asDocument({
    tasks,
    project: {
      startDate: `2027-01-01T${hours.startTime}`, defaultStartTime: hours.startTime, defaultFinishTime: hours.finishTime,
      minutesPerDay: hours === MIDNIGHT ? 1440 : 480, ...part.project,
    },
    scheduleData: { scheduleDataTimeZone: { utcOffset: '+09:00' } },
    settings: { isTimeOfDayVisible: false, scrollPosition: JANUARY, ...part.settings },
  }) as unknown as { scheduleData: Record<string, unknown> }
  built.scheduleData['calendars'] = [{ uid: 1, name: 'Standard', isBaseCalendar: true, weekDays: part.weekDays ?? (hours === MIDNIGHT ? AROUND_THE_CLOCK : OFFICE_HOURS) }]
  return built as unknown as Document
}

/** @purity non-pure */
function contextOf(built: Pick<Stage, 'loop'>, part: Partial<InputContext> = {}): InputContext {
  const values = built.loop.current()
  if (values === null) throw new Error('the loop has run no frame')
  return {
    document: built.loop.document(), layout: values.layout, geometry: values.geometry, regions: values.regions,
    screen: emptyScreenSession.screen, selection: emptySelection(), zoomStep: 3, pressed: null, isTextEntryUnsettled: false,
    isSurfaceStanding: false, dualCursorFollowing: null, today: `${TYPED}T00:00:00`, localNow: `${TYPED}T10:37:00`,
    newTaskGroupId: 'task-group-minted-outside', newCommentBoxId: 'comment-box-minted-outside', newHighlightBoxId: 'highlight-box-minted-outside',
    ...part,
  } as unknown as InputContext
}

/** @purity pure */
function edited(document: Document, command: DocumentCommand): EditResult {
  return editDocument(document, command, LIMITS, 'Task group')
}

/** @purity pure */
function applied(document: Document, commands: readonly DocumentCommand[]): Document {
  return commands.reduce<Document>((held, command) => {
    const result = edited(held, command)
    if (!result.ok) throw new Error(`refused: ${JSON.stringify(result.refusals)}`)
    return result.document
  }, document)
}

/** @purity non-pure */
function commandsTyped(document: Document, holder: 'task' | 'project', uid: number, column: string, text: string): readonly DocumentCommand[] {
  const commit = { row: 'cr-958', key: { holder, uid, column }, text } as unknown as FieldCommit
  const commands = commandFromFieldCommit(commit, contextOf(stage(document)))
  expect(commands.length, `premise: ${column} typed as ${text} became a command`).toBeGreaterThan(0)
  return commands
}

/** @purity non-pure */
function typed(document: Document, holder: 'task' | 'project', uid: number, column: string, text: string = TYPED): Document {
  return applied(document, commandsTyped(document, holder, uid, column, text))
}

/** @purity pure */
function taskIn(document: Document, uid: number): Task {
  const found = document.scheduleData.tasks?.find((one) => one.uid === uid)
  if (found === undefined) throw new Error(`no task ${uid}`)
  return found
}

/** @purity pure */
function plannedDays(document: Document, uid: number): number {
  return plannedLengthMinutesOf(workingCalendarOf(document.scheduleData), taskIn(document, uid)) as number / minutesPerWorkingDayOf(projectOf(document.scheduleData))
}

/** @purity pure */
function panelText(document: Document, uid: number, column: string): string | undefined {
  return taskFields(document.scheduleData, taskIn(document, uid), 1, 'en', null)
    .flatMap((one) => one.controls).find((one) => one.key.column === column)?.text
}

/** @purity pure */
function tableText(document: Document, text: string | null | undefined): string {
  return dateTimeText(text, shownDateTimesOf(document.scheduleData, { isTimeOfDayVisible: false } as DocumentSettings), 'finish')
}

// Why: a place on the day columns, counted in columns from the left line of a day, so 0 is its left line and 1 its right line.
/** @purity non-pure */
function columnsFrom(built: Stage, day: string, x: number): number {
  const { pxPerDay } = frameOf(built.loop)
  return (x - leftLineOf(built, day)) / pxPerDay
}

/** @purity non-pure */
function leftLineOf(built: Stage, day: string): number {
  const { pxPerDay, taskGroupLanes } = frameOf(built.loop)
  const daysFromEdge = (Date.parse(`${day}T00:00:00Z`) - Date.parse('2027-01-01T00:00:00Z')) / 86_400_000
  return taskGroupLanes.x0 + daysFromEdge * pxPerDay
}

/** @purity pure */
function markerX(built: Stage, uid: number): number {
  const figure = drawnTask(built.loop, uid).milestoneFigure
  const xs = figure !== null && 'points' in figure ? figure.points.map((one) => one.x) : []
  if (xs.length === 0) throw new Error('premise: the diamond is drawn')
  return (Math.min(...xs) + Math.max(...xs)) / 2
}

/** @purity non-pure */
function draggedTo(document: Document, uid: number, grabArea: string, toX: (built: Stage) => number): Stage {
  const built = stage(document)
  const frame = frameOf(built.loop)
  const from = pointAnswering(scanGrabAreas(frame.geometry, uid, frame.taskGroupLanes), grabArea)
  built.drag(from.x, from.y, toX(built), from.y)
  return built
}

describe('a day typed on the finish side is that day at the default finish time (IMPS-909, WT-2, WT-4)', () => {
  const design = (hours: Hours, finish: string, part: Record<string, unknown> = {}) =>
    taskRow(DESIGN, { name: 'Design', start: `2027-01-06T${hours.startTime}`, finish, ...part })

  // Spec: SCN-570, IMPS-909, IMPS-766, WT-2
  it('SCN-570: in a 0:00 document a finish typed as 2027-01-08 is 01-08T00:00:00, shown as 01-08, 2 days long, and its bar covers 01-06 and 01-07', () => {
    const after = typed(documentOf(MIDNIGHT, [design(MIDNIGHT, '2027-01-07T00:00:00')]), 'task', DESIGN, 'finish')
    const { finish } = taskIn(after, DESIGN)
    expect(finish).toBe(`${TYPED}T00:00:00`)
    expect(tableText(after, finish)).toBe('2027/01/08')
    expect(panelText(after, DESIGN, 'finish')).toBe(TYPED)
    expect(plannedDays(after, DESIGN)).toBe(2)
    const drawn = stage(after)
    const box = planBox(drawn.loop, DESIGN)
    expect([columnsFrom(drawn, '2027-01-06', box.x0), columnsFrom(drawn, '2027-01-07', box.x1)].map((one) => Math.round(one * 1000) / 1000)).toEqual([0, 1])
  })

  // Spec: SCN-571, WT-4
  it.each([
    ['actualFinish', 'task'], ['deadline', 'task'], ['statusDate', 'project'],
  ] as const)('SCN-571: in a 0:00 document %s typed as 2027-01-08 is 01-08T00:00:00 and is shown as 01-08', (column, holder) => {
    const document = documentOf(MIDNIGHT, [design(MIDNIGHT, '2027-01-12T00:00:00', { actualStart: '2027-01-06T00:00:00', actualStop: '2027-01-07T00:00:00' })])
    const after = typed(document, holder, holder === 'task' ? DESIGN : 0, column)
    const held = holder === 'task' ? (taskIn(after, DESIGN) as unknown as Record<string, string>)[column] : after.scheduleData.project?.statusDate
    expect(held).toBe(`${TYPED}T00:00:00`)
    expect(tableText(after, held)).toBe('2027/01/08')
    expect(holder === 'task' ? panelText(after, DESIGN, column) : statusDateField(held, 'en', null).text).toBe(TYPED)
  })

  // Spec: SCN-571, IMPS-767, WT-4
  // Why: no field takes the day of an actualStop, so the stop a file or the Agent API gives as a date only stands for the typed one.
  it('SCN-571: in a 0:00 document an actualStop given as the date 2027-01-08 only is the instant 01-08T00:00:00', () => {
    const within = workingCalendarOf(documentOf(MIDNIGHT, [design(MIDNIGHT, '2027-01-12T00:00:00')]).scheduleData)
    expect(instantOnSide(within, TYPED, 'finish')).toBe(instantOnSide(within, `${TYPED}T00:00:00`, 'finish'))
  })

  // Spec: SCN-572
  it.each([
    ['finish', 'task'], ['actualFinish', 'task'], ['deadline', 'task'], ['statusDate', 'project'],
  ] as const)('SCN-572: in a 17:00 document whose 01-08 works until 18:00, %s typed as 2027-01-08 is 01-08T17:00:00', (column, holder) => {
    const document = documentOf(SEVENTEEN, [design(SEVENTEEN, '2027-01-12T17:00:00', { actualStart: '2027-01-06T08:00:00', actualStop: '2027-01-07T17:00:00' })], { weekDays: LONG_HOURS })
    const after = typed(document, holder, holder === 'task' ? DESIGN : 0, column)
    expect(holder === 'task' ? (taskIn(after, DESIGN) as unknown as Record<string, string>)[column] : after.scheduleData.project?.statusDate).toBe(`${TYPED}T17:00:00`)
  })

  // Spec: SCN-573, WT-5
  it.each([[MIDNIGHT, '00:00:00'], [SEVENTEEN, '17:00:00']] as const)('SCN-573: a milestone typed as 2027-01-08 starts and finishes at the default finish time (%o)', (hours, time) => {
    const at = `2027-01-05T${hours.finishTime}`
    const after = typed(documentOf(hours, [design(hours, '2027-01-12T17:00:00'), taskRow(MILESTONE, { name: 'Designed', start: at, finish: at, milestone: true })]), 'task', MILESTONE, 'start')
    expect([taskIn(after, MILESTONE).start, taskIn(after, MILESTONE).finish]).toEqual([`${TYPED}T${time}`, `${TYPED}T${time}`])
  })

  // Spec: SCN-574, WT-1, WT-3
  it.each([
    ['start', {}],
    ['actualStart', {}],
    ['plannedResume', { actualStart: '2027-01-06T08:00:00', actualStop: '2027-01-07T17:00:00', isSuspended: true }],
  ])('SCN-574: in a 17:00 document %s typed as 2027-01-08 is 01-08T08:00:00', (column, part) => {
    const after = typed(documentOf(SEVENTEEN, [design(SEVENTEEN, '2027-01-14T17:00:00', part)]), 'task', DESIGN, column)
    expect((taskIn(after, DESIGN) as unknown as Record<string, string>)[column]).toBe(`${TYPED}T08:00:00`)
  })
})

describe('the Status Line put out by its command, and where it stands (IMPS-515, IMPS-522)', () => {
  // Spec: SCN-575, IMPS-515, WT-4
  it.each([[MIDNIGHT, '00:00:00'], [SEVENTEEN, '17:00:00']] as const)('SCN-575: at the unit of a day the command writes what today typed would write (%o)', (hours, time) => {
    const document = documentOf(hours, [taskRow(DESIGN, { start: `2027-01-06T${hours.startTime}`, finish: '2027-01-12T17:00:00' })])
    const written = applied(document, statusLineWrites(contextOf(stage(document)))).scheduleData.project?.statusDate
    expect(written).toBe(`${TYPED}T${time}`)
    expect(written).toBe(typed(document, 'project', 0, 'statusDate').scheduleData.project?.statusDate)
  })

  // Spec: SCN-576, IMPS-515, IMPS-523
  it('SCN-576: at the unit of 15 minutes the command writes the time now, cut to the minute', () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(2027, 0, 8, 10, 37, 42))
    expect(readLocalNow()).toBe(`${TYPED}T10:37:00`)
    const built = sceneStage({ ...HOUR_TIER, statusDate: null })
    const document = built.loop.document()
    const after = applied(document, statusLineWrites(contextOf(built, { document, localNow: readLocalNow() })))
    expect(after.scheduleData.project?.statusDate).toBe(`${TYPED}T10:37:00`)
  })

  // Spec: SCN-581, IMPS-522
  it.each([['00:00:00', 0], ['08:00:00', 1], ['12:00:00', 1], ['17:00:00', 1]] as const)('SCN-581: with the time hidden a status date of 01-08T%s stands %d column from the left line of 01-08', (time, columns) => {
    const built = stage(documentOf(SEVENTEEN, [taskRow(DESIGN, { start: '2027-01-06T08:00:00', finish: '2027-01-12T17:00:00' })], { project: { statusDate: `${TYPED}T${time}` } }))
    const line = frameOf(built.loop).geometry.statusLine
    if (line === null) throw new Error('premise: the Status Line is drawn')
    expect(columnsFrom(built, TYPED, line.x)).toBeCloseTo(columns, 3)
  })
})

describe('a file read as the author would have typed it, and shown on one day everywhere (IMPS-767, IMPS-766)', () => {
  // Spec: SCN-577, IMPS-767
  it('SCN-577: a GRS JSON finish of "2027-01-08" only is 01-08T00:00:00 in a 0:00 document, shown as 01-08, its bar up to 01-07', () => {
    const written = documentOf(MIDNIGHT, [taskRow(DESIGN, { name: 'Design', start: '2027-01-06', finish: TYPED })])
    const read = documentFromJson(jsonFromDocument(written))
    if (!read.ok) throw new Error(JSON.stringify(read.faults))
    const { finish } = taskIn(read.document, DESIGN)
    const within = workingCalendarOf(read.document.scheduleData)
    expect(instantOnSide(within, finish, 'finish')).toBe(instantOnSide(within, `${TYPED}T00:00:00`, 'finish'))
    expect(tableText(read.document, finish)).toBe('2027/01/08')
    const drawn = stage(read.document)
    expect(columnsFrom(drawn, '2027-01-07', planBox(drawn.loop, DESIGN).x1)).toBeCloseTo(1, 3)
  })

  // Spec: SCN-578, IMPS-766
  it('SCN-578: an MSPDI finish of 01-09T00:00:00 is shown as 01-09 by every reader, is 3 days long and its bar ends with 01-08', async () => {
    const read = documentFromMspdi(mspdiText({
      projectLeaves: '<DefaultStartTime>00:00:00</DefaultStartTime><DefaultFinishTime>00:00:00</DefaultFinishTime><StatusDate>2027-01-20T00:00:00</StatusDate>',
      tasks: mspdiTask(DESIGN, '2027-01-06T00:00:00', `${DAY_AFTER}T00:00:00`),
    }), HOST)
    if (!read.ok) throw new Error(JSON.stringify(read.faults))
    const settings = {
      ...SETTINGS_DEFAULTS, isTimeOfDayVisible: false, scrollPosition: { type: 'automatic' },
      scheduleCanvasElements: { ...(read.document.documentSettings as DocumentSettings).scheduleCanvasElements, isPlanDatesVisible: true },
    }
    const document = { ...read.document, documentSettings: { ...(read.document.documentSettings as object), ...settings } } as unknown as Document
    const uid = document.scheduleData.tasks?.find((one) => one.name === `M${DESIGN}`)?.uid as number
    expect(panelText(document, uid, 'finish')).toBe(DAY_AFTER)
    const row = searchRowsOf(document.scheduleData, '').taskRows.find((one) => one.taskUid === uid)
    expect(tableText(document, row?.plannedFinish)).toBe('2027/01/09')
    const report = diagnoseDelay(document, workingCalendarOf(document.scheduleData))
    const cells = delayReportTableRows(report, document.scheduleData, settings as unknown as DocumentSettings, { word: '', isAsShown: false, language: 'en' })
      .find((one) => one.key === uid)?.cells.map((one) => one.text).join(' ')
    expect(cells).toContain('2027/01/06 - 2027/01/09')
    const built = stage(document)
    expect(taskPlacement(contextOf(built).layout, uid)?.labelDates).toMatch(/1\/0?6 ?- ?1\/0?9/)
    const box = planBox(built.loop, uid)
    expect((box.x1 - box.x0) / frameOf(built.loop).pxPerDay).toBeCloseTo(3, 3)
    const bench = await benchWithOpenedPlan(UTF8.encode(jsonFromDocument(document)))
    const answered = (bench.api.readTasks as () => unknown)()
    expect(JSON.stringify(answered)).toContain(`${DAY_AFTER}T00:00:00`)
  })
})

describe('where a mark stands in its day column with the time hidden (IMPS-2360)', () => {
  /** @purity non-pure */
  const placeOf = (hours: Hours, time: string): number => {
    const at = `${TYPED}T${time}`
    const built = stage(documentOf(hours, [taskRow(MILESTONE, { start: at, finish: at, milestone: true })]))
    return columnsFrom(built, TYPED, markerX(built, MILESTONE))
  }

  // Spec: SCN-579, IMPS-2360
  it.each([
    ['07:00:00', 0], ['08:00:00', 0], ['10:00:00', 10 / 24], ['12:00:00', 0.5], ['17:00:00', 1], ['23:59:00', 1],
  ])('SCN-579: in a 17:00 document the diamond of 01-08T%s stands %d of a column from the left line', (time, columns) => {
    expect(placeOf(SEVENTEEN, time)).toBeCloseTo(columns, 3)
  })

  // Spec: SCN-580, IMPS-2360
  it.each([['00:00:00', 0], ['00:01:00', 1], ['12:00:00', 1], ['23:59:00', 1]])('SCN-580: in a 0:00 document the diamond of 01-08T%s stands %d column from the left line', (time, columns) => {
    expect(placeOf(MIDNIGHT, time)).toBeCloseTo(columns, 3)
  })

  // Spec: IMPS-2360, RV-1
  it('a one-day task of 08:00 to the next 00:00 fills its day column in a document of 8:00 to 0:00', () => {
    const built = stage(documentOf({ startTime: '08:00:00', finishTime: '00:00:00' }, [taskRow(DESIGN, { start: `${TYPED}T08:00:00`, finish: `${DAY_AFTER}T00:00:00` })]))
    const box = planBox(built.loop, DESIGN)
    expect([columnsFrom(built, TYPED, box.x0), columnsFrom(built, TYPED, box.x1)].map((one) => Math.round(one * 1000) / 1000)).toEqual([0, 1])
  })
})

describe('what a drag writes at the unit of a day (IMPS-1601, IMPS-2361)', () => {
  // Spec: SCN-582, IMPS-1601, IMPS-1603
  it.each([MIDNIGHT, SEVENTEEN].flatMap((hours) => [false, true].flatMap((isTimeShown) => [0.25, 0.5, 0.75].map((place) => ({ hours, isTimeShown, place })))))(
    'SCN-582: a diamond let go $place into the column of 01-08 is 01-08 at the default finish time ($hours.finishTime, time shown $isTimeShown)', ({ hours, isTimeShown, place }) => {
      const at = `2027-01-05T${hours.finishTime}`
      const document = documentOf(hours, [taskRow(MILESTONE, { start: at, finish: at, milestone: true })], { settings: { isTimeOfDayVisible: isTimeShown } })
      const built = draggedTo(document, MILESTONE, 'GA-15', (one) => leftLineOf(one, TYPED) + place * frameOf(one.loop).pxPerDay)
      const moved = taskIn(built.loop.document(), MILESTONE)
      expect([moved.start, moved.finish]).toEqual([`${TYPED}T${hours.finishTime}`, `${TYPED}T${hours.finishTime}`])
    })

  // Spec: SCN-583, GO-2, IMPS-2361
  it.each([
    { hours: MIDNIGHT, place: 0.25, finish: '2027-01-07T12:00:00', days: 1.5 },
    { hours: MIDNIGHT, place: 0.75, finish: '2027-01-08T00:00:00', days: 2 },
    { hours: SEVENTEEN, place: 0.25, finish: '2027-01-07T12:00:00', days: 1.5 },
    { hours: SEVENTEEN, place: 0.5, finish: '2027-01-07T12:00:00', days: 1.5 },
    { hours: SEVENTEEN, place: 0.75, finish: '2027-01-07T17:00:00', days: 2 },
  ])('SCN-583: the finish let go $place into the column of 01-07 is $finish, $days days ($hours.finishTime)', ({ hours, place, finish, days }) => {
    for (const isTimeOfDayVisible of [false, true]) {
      const document = documentOf(hours, [taskRow(DESIGN, { start: `2027-01-06T${hours.startTime}`, finish: '2027-01-14T12:00:00' })], { settings: { isTimeOfDayVisible } })
      const built = draggedTo(document, DESIGN, 'GA-2', (one) => leftLineOf(one, '2027-01-07') + place * frameOf(one.loop).pxPerDay)
      expect(taskIn(built.loop.document(), DESIGN).finish, `time shown ${isTimeOfDayVisible}`).toBe(finish)
      expect(plannedDays(built.loop.document(), DESIGN)).toBe(days)
    }
  })

  // Spec: IMPS-2361
  // Why: BGQA148 question 6 keeps a release in a non-working column as it was: the end of that day on either half.
  it.each([0.25, 0.75])('the finish let go %d into the column of Saturday 01-09, which does not work, is the end of 01-09', (place) => {
    const document = documentOf(SEVENTEEN, [taskRow(DESIGN, { start: '2027-01-06T08:00:00', finish: '2027-01-14T17:00:00' })])
    const built = draggedTo(document, DESIGN, 'GA-2', (one) => leftLineOf(one, DAY_AFTER) + place * frameOf(one.loop).pxPerDay)
    expect(taskIn(built.loop.document(), DESIGN).finish).toBe(`${DAY_AFTER}T17:00:00`)
  })
})

describe('a task that is not a milestone has a length (IMPS-2363, IMPS-2362, IMPS-2364)', () => {
  const ONE_DAY = taskRow(DESIGN, { name: 'Design', start: `${TYPED}T00:00:00`, finish: `${DAY_AFTER}T00:00:00` })
  const NO_LENGTH = taskRow(DESIGN, { name: 'Check', start: `${TYPED}T00:00:00`, finish: `${TYPED}T00:00:00` })

  // Spec: SCN-584, IMPS-2363, RS-144
  it.each([['finish', TYPED], ['start', DAY_AFTER]])('SCN-584: %s typed as %s leaves the task no length, so GRS refuses it and says so', (column, text) => {
    const document = documentOf(MIDNIGHT, [ONE_DAY])
    const results = commandsTyped(document, 'task', DESIGN, column, text).map((command) => edited(document, command))
    const refused = results.find((one) => !one.ok)
    if (refused === undefined || refused.ok) throw new Error('the typed day was accepted')
    expect(notificationReasonOfRefusals(refused.refusals)).toBe('RS-144')
    const words = displayWords.reasons.find((one) => one.specTableRowId === 'RS-144')
    expect(JSON.stringify(words)).toContain('長さ0のタスクは設定できません。')
    expect(JSON.stringify(words)).toContain('終了を開始より後にしてください')
    expect([taskIn(document, DESIGN).finish, taskIn(document, DESIGN).milestone]).toEqual([`${DAY_AFTER}T00:00:00`, false])
  })

  // Spec: SCN-585, IMPS-2363
  // Why: the name of the reason the Agent API answers is not settled, so only the refusal and the untouched document are held here.
  it('SCN-585: the Agent API refuses a createTask and an editTask that leave a task no length, and changes nothing', async () => {
    const bench = await benchWithOpenedPlan(UTF8.encode(jsonFromDocument(planDocument('2027-01-08T17:00:00'))))
    const before = bench.built.loop.document()
    const task = before.scheduleData.tasks?.[0] as Task
    const send = (command: Loose): Loose => bench.api.applyCommands({ expectedStamp: bench.api.readStamp(), commands: [command] } as never) as unknown as Loose
    const at = `${TYPED}T00:00:00`
    for (const command of [
      { type: 'createTask', taskShape: 'rectangle', start: at, finish: at, taskGroupId: task.grs.taskGroupId },
      { type: 'editTask', taskUid: task.uid, set: { start: at, finish: at } },
    ]) {
      expect(send(command)['isAccepted'], command.type).toBe(false)
      expect(bench.built.loop.document()).toBe(before)
    }
    expect(send({ type: 'createTask', milestoneShape: 'diamond', start: at, finish: at, taskGroupId: task.grs.taskGroupId })['isAccepted'], 'a milestone has no length to ask').toBe(true)
  })

  // Spec: SCN-586, IMPS-2364
  it('SCN-586: a task of no length in an MSPDI file opens, takes a new name and moves, and keeps its dates and its lack of length', () => {
    const read = documentFromMspdi(mspdiText({
      projectLeaves: '<DefaultStartTime>00:00:00</DefaultStartTime><DefaultFinishTime>00:00:00</DefaultFinishTime>',
      tasks: mspdiTask(DESIGN, `${TYPED}T00:00:00`, `${TYPED}T00:00:00`),
    }), HOST)
    if (!read.ok) throw new Error(JSON.stringify(read.faults))
    const uid = read.document.scheduleData.tasks?.find((one) => one.name === `M${DESIGN}`)?.uid as number
    expect([taskIn(read.document, uid).start, taskIn(read.document, uid).finish, taskIn(read.document, uid).milestone]).toEqual([`${TYPED}T00:00:00`, `${TYPED}T00:00:00`, false])
    const renamed = applied(read.document, [{ type: 'editTask', taskUid: uid, set: { name: 'Last check' } }])
    expect(taskIn(renamed, uid)).toEqual({ ...taskIn(read.document, uid), name: 'Last check' })
  })

  // Spec: IMPS-2364, PE-1
  it('a task of no length dragged by its body keeps having no length', () => {
    const document = documentOf(MIDNIGHT, [NO_LENGTH])
    const after = applied(document, [{ type: 'editTask', taskUid: DESIGN, set: { start: '2027-01-10T00:00:00', finish: '2027-01-10T00:00:00' } }])
    expect([taskIn(after, DESIGN).start, taskIn(after, DESIGN).finish]).toEqual(['2027-01-10T00:00:00', '2027-01-10T00:00:00'])
  })

  // Spec: SCN-587, IMPS-2362, SG-2
  it.each([['GA-2', ['09:00:00', '09:15:00']], ['GA-1', ['11:45:00', '12:00:00']]] as const)(
    'SCN-587: at the unit of 15 minutes the end grabbed by %s and let go on the other end stops one unit off it', (grabArea, ends) => {
      const built = sceneStage(HOUR_TIER)
      const box = sceneBoxOf(built.loop)
      const middle = box.y + box.height / 2
      const steps = Array.from({ length: 17 }, (_, step) => step - 8)
      const from = steps.map((step) => ({ x: (grabArea === 'GA-2' ? box.x + box.width : box.x) + step, y: middle })).find((at) => hitAt(built.loop, at)?.grab === grabArea)
      if (from === undefined) throw new Error(`premise: ${grabArea} is found by the pointer`)
      const to = { x: grabArea === 'GA-2' ? box.x : box.x + box.width, y: middle }
      built.send(pointer('down', from))
      built.send(pointer('move', to))
      built.send(pointer('up', to))
      const task = taskOf(built, SOURCE)
      expect([task.start, task.finish]).toEqual(ends.map((one) => `2026-10-14T${one}`))
    })
})

// Spec: IMPS-766, WT-5
// Why: a milestone's day is the day shown, so a 0:00 milestone is the first day of the plan it opens.
it('a schedule opened by a 0:00 milestone of 01-05 and moved to start on 01-08 moves by three days', () => {
  const at = '2027-01-05T00:00:00'
  const document = documentOf(MIDNIGHT, [taskRow(MILESTONE, { start: at, finish: at, milestone: true }), taskRow(DESIGN, { start: at, finish: '2027-01-07T00:00:00' })])
  const after = applied(document, [{ type: 'shiftScheduleToStartDay', newStartDay: TYPED }])
  expect([taskIn(after, MILESTONE).start, taskIn(after, DESIGN).start, taskIn(after, DESIGN).finish]).toEqual([`${TYPED}T00:00:00`, `${TYPED}T00:00:00`, '2027-01-10T00:00:00'])
})

// Why: xOfDay reads the drawn day under the pointer, so the columns this file counts are the columns GRS drew.
it('premise: the columns counted here are the day columns GRS reads under the pointer', () => {
  const built = stage(documentOf(SEVENTEEN, [taskRow(DESIGN, { start: '2027-01-06T08:00:00', finish: '2027-01-12T17:00:00' })]))
  expect(columnsFrom(built, TYPED, xOfDay(built.loop, TYPED))).toBeCloseTo(0.5, 1)
})
