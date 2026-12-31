// File: cr-958-a-typed-finish-day-is-that-day-as-ms-project-writes-it.contract.test: CR-958 (BGQA124 question 11, BGQA148): SCN-570 .. SCN-589 and SCN-610 .. SCN-635, the typed finish day, the day shown, the marks, the finish edge let go and the refusal of a task of no length, as MS Project does them.

import { afterEach, describe, expect, it, vi } from 'vitest'

import { alignWrites, commandFromFieldCommit, type InputContext } from '../../src/adapter/input-command-translator/input-command-translator'
import { statusLineWrites } from '../../src/adapter/input-command-translator/zoom-and-fit'
import { documentFromJson } from '../../src/adapter/document-codec/json-codec'
import { jsonFromDocument } from '../../src/adapter/document-codec/document-codec'
import { documentFromMspdi } from '../../src/adapter/document-codec/mspdi-codec'
import { delayReportTableRows } from '../../src/adapter/screen-renderer/delay-diagnosis-report'
import displayWords from '../../src/adapter/screen-renderer/display-words.json'
import { statusDateField, wholeScheduleShiftField } from '../../src/adapter/screen-renderer/document-settings-fields'
import type { FieldCommit } from '../../src/adapter/screen-renderer/screen-renderer'
import { filteredSearchRows } from '../../src/adapter/screen-renderer/search-table-filters'
import { dateTimeText, shownDateTimesOf } from '../../src/adapter/screen-renderer/table-window'
import { taskFields } from '../../src/adapter/screen-renderer/task-fields'
import { tooltipsFromScreenView } from '../../src/adapter/screen-renderer/tooltips'
import type { Document } from '../../src/entity/document-model/document/document'
import { SETTINGS_CONSTANTS, SETTINGS_DEFAULTS, type DocumentSettings } from '../../src/entity/document-model/document-settings/document-settings'
import {
  coveredDayReaderOf, diagnoseDelay, instantOnSide, isDelayed, minutesPerWorkingDayOf, plannedLengthMinutesOf, projectOf, searchRowsOf, workingCalendarOf, type Task,
} from '../../src/entity/document-model/schedule/schedule'
import { delayFixCommands, proposeDelayFixes, type FixProposalRow } from '../../src/entity/document-model/schedule/delay-fixes'
import { emptySelection } from '../../src/entity/document-model/selection/selection'
import { readInstantOfWrite } from '../../src/framework/single-html-shell/clock-readers'
import { validateImportedDocument } from '../../src/use-case/validate-imported-document/validate-imported-document'
import { emptyScreenSession } from '../../src/use-case/advance-screen-session/advance-screen-session'
import { notificationReasonOfRefusals } from '../../src/use-case/advance-screen-session/outcome-notification-reasons'
import { editDocument, wholeScheduleShiftPreviewOf, type DocumentCommand, type EditResult, type SettingsLimits } from '../../src/use-case/edit-document/edit-document'
import { pointAnswering, scanGrabAreas } from '../unit/cr-430-bench'
import { actualBox, drawnTask, frameOf, planBox, xOfDay } from '../unit/cr-430-stage'
import { taskPlacement } from '../../src/entity/layout-engine/schedule-layout/schedule-layout'
import { asDocument, mspdiTask, mspdiText, restoreAnimationFrames, stage, taskRow, type Stage } from '../unit/cr-646-stage'
import {
  HOUR_TIER, SOURCE, hitAt, planBox as sceneBoxOf, pointer, stage as sceneStage, taskOf,
} from '../unit/cr-850-stage'
import { benchOver, pressEntry, proposalsShown } from './cr-731-shell'
import { UTF8, benchWithOpenedPlan, notificationsOf, outsideFile, planDocument, type Loose } from './cr-947-stage'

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

const EIGHT_TO_MIDNIGHT: Hours = { startTime: '08:00:00', finishTime: '00:00:00' }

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
    isSurfaceStanding: false, dualCursorFollowing: null, today: `${TYPED}T00:00:00`, instantNow: `${TYPED}T01:37:42Z`,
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

/** @purity pure */
function tooltipText(document: Document, uid: number): string {
  const readings = {
    pointer: { x: 1, y: 1 }, pointerRestedMs: SETTINGS_CONSTANTS.taskHintDelayMs, hintTargetDwellMs: SETTINGS_CONSTANTS.taskHintDelayMs,
    hintHolderUnderPointer: { kind: 'task', taskUid: uid }, taskGroupBoxes: [], scrollExtent: { contentWidth: 0, contentHeight: 0, visibleHeight: 0 },
  } as unknown as Parameters<typeof tooltipsFromScreenView>[3]
  const shown = { frame: { scrollbars: [] } } as unknown as Parameters<typeof tooltipsFromScreenView>[0]
  const settings = { ...SETTINGS_DEFAULTS, isTimeOfDayVisible: false } as DocumentSettings
  const tip = tooltipsFromScreenView(shown, settings, emptyScreenSession, readings, document.scheduleData).find((one) => one.anchor.kind === 'task')
  if (tip === undefined) throw new Error('no task tooltip was raised')
  return tip.text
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
function planBoxOfMilestone(built: Stage): { readonly left: number; readonly y: number } {
  const figure = drawnTask(built.loop, MILESTONE).milestoneFigure
  if (figure === null || !('points' in figure)) throw new Error('premise: the diamond is drawn')
  const ys = figure.points.map((one) => one.y)
  return { left: Math.min(...figure.points.map((one) => one.x)), y: (Math.min(...ys) + Math.max(...ys)) / 2 }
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

  // Spec: SCN-576, IMPS-515
  // Why: the instant is 01-08 01:37:42 in UTC, so the clock of the schedule data's zone and the clock of the machine give two texts.
  it.each([[MIDNIGHT, '+09:00', '10:37:00'], [SEVENTEEN, '+09:00', '10:37:00'], [SEVENTEEN, '+05:30', '07:07:00']] as const)(
    'SCN-576: at the unit of 15 minutes the command writes the time now on the clock of the schedule data (%o, %s), cut to the minute', (hours, utcOffset, time) => {
      vi.useFakeTimers({ toFake: ['Date'] })
      vi.setSystemTime(new Date(`${TYPED}T01:37:42.250Z`))
      const built = sceneStage({ ...HOUR_TIER, statusDate: null })
      const held = built.loop.document()
      const project = { ...held.scheduleData.project, defaultStartTime: hours.startTime, defaultFinishTime: hours.finishTime }
      const document = { ...held, scheduleData: { ...held.scheduleData, scheduleDataTimeZone: { utcOffset }, project } } as Document
      const after = applied(document, statusLineWrites(contextOf(built, { document, instantNow: readInstantOfWrite() })))
      expect(after.scheduleData.project?.statusDate).toBe(`${TYPED}T${time}`)
    })

  // Spec: SCN-621, IMPS-520
  it.each([[MIDNIGHT, `${DAY_AFTER}T00:00:00`], [SEVENTEEN, `${TYPED}T17:00:00`]] as const)('SCN-621: at the unit of a day the Status Line let go on 01-08 is the end of 01-08 (%o)', (hours, written) => {
    const built = stage(documentOf(hours, [taskRow(DESIGN, { start: `2027-01-20T${hours.startTime}`, finish: '2027-01-22T17:00:00' })], { project: { statusDate: '2027-01-05T12:00:00' } }))
    const line = frameOf(built.loop).geometry.statusLine
    if (line === null) throw new Error('premise: the Status Line is drawn')
    const box = planBox(built.loop, DESIGN)
    const y = (box.y0 + box.y1) / 2
    built.drag(line.x, y, xOfDay(built.loop, TYPED), y)
    expect(built.loop.document().scheduleData.project?.statusDate).toBe(written)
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
    expect(tooltipText(document, uid)).toContain('2027/01/06 (Wed) - 2027/01/09 (Sat)')
    const built = stage(document)
    expect(taskPlacement(contextOf(built).layout, uid)?.labelDates).toMatch(/1\/0?6 ?- ?1\/0?9/)
    const box = planBox(built.loop, uid)
    expect((box.x1 - box.x0) / frameOf(built.loop).pxPerDay).toBeCloseTo(3, 3)
    const bench = await benchWithOpenedPlan(UTF8.encode(jsonFromDocument(document)))
    const answered = (bench.api.readTasks as () => unknown)()
    expect(JSON.stringify(answered)).toContain(`${DAY_AFTER}T00:00:00`)
  })
})

describe('a file whose dates carry no time, or carry every time (IMPS-767, IV-10)', () => {
  // Spec: TL-8, PM-4, IMPS-766, IMPS-767
  it.each([[MIDNIGHT], [EIGHT_TO_MIDNIGHT]])('the tooltip names a task late when its marker does, for a finish of "2027-01-08" only (%o)', (hours) => {
    const late = displayWords.delayReportStatuses.find((one) => one.specTableRowId === 'DG-4')?.text ?? { ja: '', en: '' }
    const running = { start: '2027-01-05', finish: TYPED, actualStart: '2027-01-05', actualStop: '2027-01-07' }
    for (const [statusDate, isLate] of [[`${TYPED}T12:00:00`, true], [`${TYPED}T00:00:00`, false]] as const) {
      const document = documentOf(hours, [taskRow(DESIGN, running)], { project: { statusDate } })
      expect(drawnTask(stage(document).loop, DESIGN).marker?.symbol === 'PM-4').toBe(isLate)
      expect(Object.values(late).some((word) => tooltipText(document, DESIGN).includes(`(${word})`))).toBe(isLate)
    }
  })

  /** @purity pure */
  const readBack = (written: Document): ReturnType<typeof documentFromJson> => documentFromJson(jsonFromDocument(written))
  /** @purity pure */
  const opened = (written: Document): Document => {
    const read = readBack(written)
    if (!read.ok) throw new Error(JSON.stringify(read.faults))
    return read.document
  }

  // Spec: SCN-588, IMPS-767, WT-4
  it('SCN-588: a GRS JSON actualStop of "2027-01-08" only is 01-08T00:00:00 in a 0:00 document, its actual bar up to 01-07', () => {
    const document = opened(documentOf(MIDNIGHT, [taskRow(DESIGN, { start: '2027-01-06T00:00:00', finish: '2027-01-12T00:00:00', actualStart: '2027-01-06T00:00:00', actualStop: TYPED })]))
    const within = workingCalendarOf(document.scheduleData)
    expect(instantOnSide(within, taskIn(document, DESIGN).actualStop, 'finish')).toBe(instantOnSide(within, `${TYPED}T00:00:00`, 'finish'))
    const built = stage(document)
    expect(columnsFrom(built, '2027-01-07', actualBox(built.loop, DESIGN).x1)).toBeCloseTo(1, 3)
  })

  // Spec: SCN-623, IMPS-767
  it('SCN-623: in a 17:00 document a date-only finish is 17:00 on a day whose work ends at 12:00 and on a day whose work ends at 18:00', () => {
    const weekDays = OFFICE_HOURS.map((day) => {
      if (day.dayType === 5) return { ...day, workingTimes: spans(['08:00:00', '12:00:00']) }
      return day.dayType === 6 ? { ...day, workingTimes: spans(['08:00:00', '12:00:00'], ['13:00:00', '18:00:00']) } : day
    })
    const document = opened(documentOf(SEVENTEEN, [
      taskRow(DESIGN, { start: '2027-01-06T08:00:00', finish: '2027-01-07' }), taskRow(MILESTONE, { start: '2027-01-06T08:00:00', finish: TYPED }),
    ], { weekDays }))
    const within = workingCalendarOf(document.scheduleData)
    for (const [uid, day] of [[DESIGN, '2027-01-07'], [MILESTONE, TYPED]] as const) {
      expect(instantOnSide(within, taskIn(document, uid).finish, 'finish')).toBe(instantOnSide(within, `${day}T17:00:00`, 'finish'))
    }
  })

  // Spec: SCN-624, IV-10, IMPS-2364
  it('SCN-624: a start and a finish of the same date only are a task of no length when the day works from 0:00, and end before they start when it works from 8:00', async () => {
    const task = taskRow(DESIGN, { start: TYPED, finish: TYPED })
    const document = opened(documentOf(MIDNIGHT, [task]))
    expect(plannedDays(document, DESIGN)).toBe(0)
    const verdictOf = (one: Document) => validateImportedDocument({ document: one, byteLength: 1 } as Parameters<typeof validateImportedDocument>[0])
    const rowsOf = (one: Document): string => JSON.stringify(verdictOf(one))
    expect(rowsOf(document)).not.toContain('IV-10')
    const reversed = documentOf(MIDNIGHT, [task], { weekDays: OFFICE_HOURS })
    expect(rowsOf(opened(reversed))).toContain('IV-10')
    const { built } = await benchWithOpenedPlan()
    const held = built.loop.document()
    await built.open(outsideFile('reversed.json', UTF8.encode(jsonFromDocument(reversed))))
    expect(built.loop.document()).toBe(held)
    expect(notificationsOf(built).join()).toContain(displayWords.invariants.find((one) => one.specTableRowId === 'IV-10')?.text.ja)
  })

  // Spec: SCN-625, FR-054
  it('SCN-625: a 17:00 document opened and saved keeps every date-time it holds', () => {
    const written = documentOf(SEVENTEEN, [
      taskRow(DESIGN, { start: '2027-01-06T09:15:00', finish: '2027-01-08T00:00:00', actualStart: '2027-01-06T10:00:00', actualStop: '2027-01-07T12:00:00', deadline: '2027-01-09T00:00:00' }),
      taskRow(MILESTONE, { start: `${TYPED}T00:00:00`, finish: `${TYPED}T00:00:00`, milestone: true }),
    ], { project: { statusDate: '2027-01-07T00:00:00' } }) as unknown as { scheduleData: Record<string, unknown> }
    written.scheduleData['baselineTasks'] = [{ uid: DESIGN, start: '2027-01-05T08:30:00', finish: '2027-01-07T00:00:00', milestone: false }]
    const document = opened(written as unknown as Document)
    const saved = opened(document)
    const datesOf = (one: Document) => [one.scheduleData.project, one.scheduleData.tasks, one.scheduleData.baselineTasks]
    expect(datesOf(saved)).toEqual(datesOf(document))
    const texts = jsonFromDocument(document).match(/"2027-01-\d\dT[\d:]+"/g)
    for (const text of ['06T09:15:00', '08T00:00:00', '06T10:00:00', '07T12:00:00', '09T00:00:00', '07T00:00:00', '05T08:30:00']) expect(texts).toContain(`"2027-01-${text}"`)
  })

  // Spec: SCN-622, SV-7, IMPS-766
  it('SCN-622: the filter of the planned finish keeps the row whose finish is shown as 01-09, at 00:00 of 01-09, and drops the one of 01-08T17:00', () => {
    const document = documentOf(SEVENTEEN, [
      taskRow(DESIGN, { start: '2027-01-06T08:00:00', finish: `${DAY_AFTER}T00:00:00` }), taskRow(MILESTONE, { start: '2027-01-06T08:00:00', finish: `${TYPED}T17:00:00` }),
    ])
    const look = { columnFilters: [{ type: 'dateRange', column: 'finish', firstDay: DAY_AFTER, lastDay: DAY_AFTER }] } as unknown as Parameters<typeof filteredSearchRows>[1]
    expect(filteredSearchRows(searchRowsOf(document.scheduleData, ''), look).taskRows.map((one) => one.taskUid)).toEqual([DESIGN])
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

  // Spec: SCN-614, IMPS-2360, RV-6
  it('SCN-614: a one-day task of 08:00 to the next 00:00 fills its day column in a document of 8:00 to 0:00', () => {
    const built = stage(documentOf({ startTime: '08:00:00', finishTime: '00:00:00' }, [taskRow(DESIGN, { start: `${TYPED}T08:00:00`, finish: `${DAY_AFTER}T00:00:00` })]))
    const box = planBox(built.loop, DESIGN)
    expect([columnsFrom(built, TYPED, box.x0), columnsFrom(built, TYPED, box.x1)].map((one) => Math.round(one * 1000) / 1000)).toEqual([0, 1])
  })
})

describe('the deadline, the bar ends and the Progress Line stand by the one rule (IMPS-2360, DA-4, PL-5)', () => {
  // Spec: SCN-620, IMPS-2360
  it.each([[MIDNIGHT, '00:00:00', 0], [MIDNIGHT, '12:00:00', 1], [SEVENTEEN, '12:00:00', 0.5], [SEVENTEEN, '17:00:00', 1]] as const)(
    'SCN-620: with the time hidden in the document of %o, the marks of 01-08T%s stand %d of a column from the left line of 01-08', (hours, time, columns) => {
      const at = `${TYPED}T${time}`
      const start = `2027-01-06T${hours.startTime}`
      const built = stage(documentOf(hours, [
        taskRow(DESIGN, { start, finish: at, deadline: at }), taskRow(MILESTONE, { start, finish: '2027-01-14T17:00:00', actualStart: start, actualStop: at }),
      ], { project: { statusDate: '2027-01-12T17:00:00' }, settings: { scheduleCanvasElements: { ...(HOST.documentSettings as DocumentSettings).scheduleCanvasElements, isProgressLineVisible: true } } }))
      const tip = drawnTask(built.loop, DESIGN).deadline?.outline.reduce((low, one) => (one.y > low.y ? one : low))
      if (tip === undefined) throw new Error('premise: the deadline mark is drawn')
      const actual = actualBox(built.loop, MILESTONE)
      const vertex = frameOf(built.loop).geometry.progressLine.find((one) => Math.abs(one.x - actual.x1) < 0.01)
      expect(vertex, 'the Progress Line passes the end of the actual bar').toBeDefined()
      for (const x of [tip.x, planBox(built.loop, DESIGN).x1, actual.x1]) expect(columnsFrom(built, TYPED, x)).toBeCloseTo(columns, 3)
    })

  // Spec: IMPS-1730, IMPS-766
  it.each([[MIDNIGHT, '00:00:00', TYPED], [MIDNIGHT, '12:00:00', DAY_AFTER], [SEVENTEEN, '12:00:00', DAY_AFTER], [SEVENTEEN, '17:00:00', DAY_AFTER]] as const)(
    'the resume mark of an undecided day stands on the day after the last day an actualStop covers (%o, 01-08T%s: %s)', (hours, time, day) => {
      const start = `2027-01-06T${hours.startTime}`
      const built = stage(documentOf(hours, [taskRow(DESIGN, { start, finish: '2027-01-14T17:00:00', actualStart: start, actualStop: `${TYPED}T${time}`, isSuspended: true })]))
      const mark = drawnTask(built.loop, DESIGN).resume
      if (mark === null || mark === undefined) throw new Error('premise: the resume mark is drawn')
      expect(columnsFrom(built, day, mark.box.x)).toBeCloseTo(0, 3)
    })
})

describe('what a drag writes at the unit of a day (IMPS-1601, IMPS-2361)', () => {
  /** @purity non-pure */
  const planOf = (built: Stage, uid: number) => [taskIn(built.loop.document(), uid).start, taskIn(built.loop.document(), uid).finish]

  // Spec: SCN-612, TC-6, IMPS-909
  it.each([[MIDNIGHT, `${DAY_AFTER}T00:00:00`], [SEVENTEEN, `${TYPED}T17:00:00`]] as const)('SCN-612: a bar pulled from 01-06 to 01-08 finishes at the end of 01-08 (%o)', (hours, finish) => {
    const built = stage(documentOf(hours, [taskRow(DESIGN, { name: '', start: `2027-01-20T${hours.startTime}`, finish: '2027-01-22T17:00:00' })]))
    const lane = planBox(built.loop, DESIGN)
    const y = (lane.y0 + lane.y1) / 2
    built.pressEntry('Command Palette', 'IC-23')
    built.drag(xOfDay(built.loop, '2027-01-06'), y, xOfDay(built.loop, TYPED), y)
    const made = built.loop.document().scheduleData.tasks?.find((one) => one.uid > DESIGN)
    expect([made?.start, made?.finish]).toEqual([`2027-01-06T${hours.startTime}`, finish])
    expect(columnsFrom(built, TYPED, planBox(built.loop, made?.uid as number).x1)).toBeCloseTo(1, 3)
  })

  // Spec: SCN-589, IMPS-1603, PE-6
  it('SCN-589: a 0:00 diamond of 01-08 grabbed on its left half and let go on 01-10 is 01-10, and let go in the pressed column stays', () => {
    const at = `${TYPED}T00:00:00`
    const document = documentOf(MIDNIGHT, [taskRow(MILESTONE, { start: at, finish: at, milestone: true })])
    for (const [day, written] of [['2027-01-10', '2027-01-10T00:00:00'], ['2027-01-07', at]] as const) {
      const built = stage(document)
      const box = planBoxOfMilestone(built)
      built.drag(box.left + 2, box.y, leftLineOf(built, day) + 0.3 * frameOf(built.loop).pxPerDay, box.y)
      expect(columnsFrom(built, TYPED, box.left + 2), 'premise: the left half stands on the column of 01-07').toBeLessThan(0)
      expect(planOf(built, MILESTONE)).toEqual([written, written])
    }
  })

  // Spec: IMPS-909, WT-5, GO-6, PV-1
  it.each([MIDNIGHT, SEVENTEEN])('a milestone begun by its status switch is achieved on the day it is shown as (%o)', (hours) => {
    const at = `${TYPED}T${hours.finishTime}`
    const after = applied(documentOf(hours, [taskRow(MILESTONE, { start: at, finish: at, milestone: true })]), [{ type: 'switchTaskToNextProgressStatus', taskUid: MILESTONE } as DocumentCommand])
    expect([taskIn(after, MILESTONE).actualStart, taskIn(after, MILESTONE).actualFinish ?? taskIn(after, MILESTONE).actualStop]).toEqual([at, at])
  })

  // Spec: GO-10, PE-13
  it.each([[MIDNIGHT, '2027-01-07T12:00:00'], [SEVENTEEN, '2027-01-07T12:00:00']] as const)('a resume mark pulled to 01-13 leaves the actualStop as it was (%o)', (hours, actualStop) => {
    const start = `2027-01-06T${hours.startTime}`
    const document = documentOf(hours, [taskRow(DESIGN, { start, finish: '2027-01-20T17:00:00', actualStart: start, actualStop, isSuspended: true, plannedResume: `2027-01-11T${hours.startTime}` })])
    const built = draggedTo(document, DESIGN, 'GA-20', (one) => leftLineOf(one, '2027-01-13') + 0.5 * frameOf(one.loop).pxPerDay)
    const task = taskIn(built.loop.document(), DESIGN)
    expect([task.actualStop, task.plannedResume]).toEqual([actualStop, `2027-01-13T${hours.startTime}`])
  })

  // Spec: SCN-619, IMPS-2362
  it('SCN-619: a finish let go where the task would have no length stops one day off the start', () => {
    const document = documentOf(MIDNIGHT, [taskRow(DESIGN, { start: `${TYPED}T00:00:00`, finish: '2027-01-10T00:00:00' })])
    const built = draggedTo(document, DESIGN, 'GA-2', (one) => leftLineOf(one, '2027-01-07') + 0.75 * frameOf(one.loop).pxPerDay)
    expect(planOf(built, DESIGN)).toEqual([`${TYPED}T00:00:00`, `${DAY_AFTER}T00:00:00`])
  })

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
    { hours: MIDNIGHT, place: 0.5, finish: '2027-01-07T12:00:00', days: 1.5 },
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

  // Spec: SCN-615, IMPS-2361
  // Why: BGQA148 question 6 keeps a release in a non-working column as it was: the end of that day on either half.
  it.each([MIDNIGHT, SEVENTEEN].flatMap((hours) => [0.25, 0.75].map((place) => ({ hours, place }))))(
    'SCN-615: the finish let go $place into the column of 01-09, which does not work, is the end of 01-09 ($hours.finishTime)', ({ hours, place }) => {
      const weekDays = (hours === MIDNIGHT ? AROUND_THE_CLOCK : OFFICE_HOURS).map((day) => (day.dayType === 7 ? { dayType: 7, dayWorking: false } : day))
      const document = documentOf(hours, [taskRow(DESIGN, { start: `2027-01-06T${hours.startTime}`, finish: '2027-01-14T12:00:00' })], { weekDays })
      const built = draggedTo(document, DESIGN, 'GA-2', (one) => leftLineOf(one, DAY_AFTER) + place * frameOf(one.loop).pxPerDay)
      expect(taskIn(built.loop.document(), DESIGN).finish).toBe(hours === MIDNIGHT ? '2027-01-10T00:00:00' : `${DAY_AFTER}T17:00:00`)
    })
})

describe('a finish let go on a day that does not work, with the time shown (IMPS-1602, IMPS-2361)', () => {
  // Why: BGQA148 question 6 leaves this as it was: the end of the day the nearest day boundary closes.
  it.each([[MIDNIGHT, 0.25, `${DAY_AFTER}T00:00:00`], [MIDNIGHT, 0.75, '2027-01-10T00:00:00'], [SEVENTEEN, 0.25, `${TYPED}T17:00:00`], [SEVENTEEN, 0.75, `${DAY_AFTER}T17:00:00`]] as const)(
    'SCN-615: in the document of %o a finish let go %d into the column of 01-09 is %s', (hours, place, finish) => {
      const weekDays = (hours === MIDNIGHT ? AROUND_THE_CLOCK : OFFICE_HOURS).map((day) => (day.dayType === 7 ? { dayType: 7, dayWorking: false } : day))
      const document = documentOf(hours, [taskRow(DESIGN, { start: `2027-01-06T${hours.startTime}`, finish: '2027-01-14T12:00:00' })], { weekDays, settings: { isTimeOfDayVisible: true } })
      const built = draggedTo(document, DESIGN, 'GA-2', (one) => leftLineOf(one, DAY_AFTER) + place * frameOf(one.loop).pxPerDay)
      expect(taskIn(built.loop.document(), DESIGN).finish).toBe(finish)
    })
})

describe('a task that is not a milestone has a length (IMPS-2363, IMPS-2362, IMPS-2364)', () => {
  const ONE_DAY = taskRow(DESIGN, { name: 'Design', start: `${TYPED}T00:00:00`, finish: `${DAY_AFTER}T00:00:00` })
  const NO_LENGTH = taskRow(DESIGN, { name: 'Check', start: `${TYPED}T00:00:00`, finish: `${TYPED}T00:00:00` })

  // Spec: SCN-584, SCN-617, IMPS-2363, RS-144
  it.each([['finish', TYPED], ['start', DAY_AFTER]])('SCN-584, SCN-617: %s typed as %s leaves the task no length, so GRS refuses it and says so', (column, text) => {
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

  // Spec: SCN-585, IMPS-2363, AV-4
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
      const { isAccepted, refusal } = send(command) as { readonly isAccepted: boolean; readonly refusal: { readonly commandRefusals: readonly Loose[] } }
      expect([isAccepted, refusal.commandRefusals.map((one) => one['reason'])], command.type).toEqual([false, ['zeroLengthTask']])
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

  // Spec: SCN-616, IMPS-2363, IMPS-2364, PE-1
  it('SCN-616: a task of no length moves by its body and by an editTask, and keeps having no length', () => {
    const built = stage(documentOf(MIDNIGHT, [NO_LENGTH]))
    const frame = frameOf(built.loop)
    const scan = scanGrabAreas(frame.geometry, DESIGN, frame.taskGroupLanes)
    const from = pointAnswering(scan, 'GA-9')
    built.drag(from.x, from.y, from.x + frame.pxPerDay, from.y)
    const pulled = built.loop.document()
    expect([taskIn(pulled, DESIGN).start, taskIn(pulled, DESIGN).finish]).toEqual([`${DAY_AFTER}T00:00:00`, `${DAY_AFTER}T00:00:00`])
    const at = '2027-01-11T00:00:00'
    const after = applied(pulled, [{ type: 'editTask', taskUid: DESIGN, set: { start: at, finish: at } }])
    expect([taskIn(after, DESIGN).start, taskIn(after, DESIGN).finish]).toEqual([at, at])
  })

  // Spec: SCN-587, SCN-618, IMPS-2362, SG-2
  it.each([['GA-2', ['09:00:00', '09:15:00']], ['GA-1', ['11:45:00', '12:00:00']]] as const)(
    'SCN-587, SCN-618: at the unit of 15 minutes the end grabbed by %s and let go on the other end stops one unit off it', (grabArea, ends) => {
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

describe('an actual that would have no length ends with its floor day while the time is hidden (IMPS-402, CR-958 decision 13)', () => {
  const RUNNING = taskRow(DESIGN, {
    start: '2027-01-06T00:00:00', finish: '2027-01-12T00:00:00', actualStart: `${TYPED}T00:00:00`, actualStop: '2027-01-11T00:00:00',
  })
  /** @purity pure */
  const finishedBy = (actualStart: string, actualFinish: string): DocumentCommand =>
    ({ type: 'setTaskProgressStatus', taskUid: DESIGN, progressStatus: 'finished', actualStart, actualFinish }) as DocumentCommand

  // Spec: SCN-633, IMPS-402, IMPS-909
  it('SCN-633: the day of actualStart typed as the actual finish in a 0:00 document is the end of that day, shown as 01-09', () => {
    const after = typed(documentOf(MIDNIGHT, [RUNNING]), 'task', DESIGN, 'actualFinish')
    expect([taskIn(after, DESIGN).actualStart, taskIn(after, DESIGN).actualFinish]).toEqual([`${TYPED}T00:00:00`, `${DAY_AFTER}T00:00:00`])
    expect(tableText(after, taskIn(after, DESIGN).actualFinish)).toBe('2027/01/09')
  })

  // Spec: SCN-633, IMPS-402, CM-13
  it('SCN-633: the command of the Agent API that ends the actual at its start writes the end of the floor day', () => {
    const after = applied(documentOf(MIDNIGHT, [RUNNING]), [finishedBy(`${TYPED}T00:00:00`, `${TYPED}T00:00:00`)])
    expect(taskIn(after, DESIGN).actualFinish).toBe(`${DAY_AFTER}T00:00:00`)
  })

  // Spec: IMPS-402, GO-7
  it('the dummy finish let go on the instant the plan starts writes the end of the floor day', () => {
    const unbegun = documentOf(MIDNIGHT, [taskRow(DESIGN, { start: `${TYPED}T00:00:00`, finish: '2027-01-12T00:00:00' })])
    const released = { start: `${TYPED}T00:00:00`, finish: `${TYPED}T00:00:00` }
    const after = applied(unbegun, [{ type: 'beginTaskActual', taskUid: DESIGN, grabbedPoint: 'barDummyFinish', releasedPlace: released, snapMinutes: 1440 } as DocumentCommand])
    expect([taskIn(after, DESIGN).actualStart, taskIn(after, DESIGN).actualStop]).toEqual([`${TYPED}T00:00:00`, `${DAY_AFTER}T00:00:00`])
  })

  // Spec: IMPS-403, IV-21
  it('an actual finish typed as the day before actualStart is still refused', () => {
    const document = documentOf(MIDNIGHT, [RUNNING])
    const results = commandsTyped(document, 'task', DESIGN, 'actualFinish', '2027-01-07').map((command) => edited(document, command))
    expect(results.flatMap((one) => (one.ok ? [] : one.refusals.map((refusal) => refusal.rule)))).toEqual(['IV-21'])
  })

  // Spec: SCN-635, IMPS-403, IMPS-909, IV-21, RS-88
  // Why: 8:00 to 0:00 -- the day typed is its 00:00, eight hours before the start, so there is no equal instant to raise.
  it('SCN-635: in a document of 8:00 to 0:00 the day of actualStart typed as the actual finish is refused', () => {
    const started = `${TYPED}T08:00:00`
    const document = documentOf(EIGHT_TO_MIDNIGHT, [{ ...RUNNING, actualStart: started, actualStop: undefined }])
    const results = commandsTyped(document, 'task', DESIGN, 'actualFinish', TYPED).map((command) => edited(document, command))
    expect(results.map((one) => (one.ok ? null : notificationReasonOfRefusals(one.refusals)))).toEqual(['RS-88'])
    expect(edited(document, finishedBy(started, `${TYPED}T00:00:00`)).ok).toBe(false)
  })

  // Spec: IMPS-401, IMPS-402
  it('with the time shown the floor stays one minute', () => {
    const document = documentOf(MIDNIGHT, [RUNNING], { settings: { isTimeOfDayVisible: true } })
    expect(taskIn(applied(document, [finishedBy(`${TYPED}T00:00:00`, `${TYPED}T00:00:00`)]), DESIGN).actualFinish).toBe(`${TYPED}T00:01:00`)
  })
})

// Why: a calendar whose Saturday and Sunday do not work.
const FIVE_DAYS = AROUND_THE_CLOCK.map((day) => (day.dayType === 1 || day.dayType === 7 ? { dayType: day.dayType, dayWorking: false } : day))

const FRIDAY = `${TYPED}T00:00:00`
const SATURDAY = `${DAY_AFTER}T00:00:00`
const linkTo = (predecessorUid: number, type: number) => [{ predecessorUid, type, linkLag: 0, lagFormat: 7 }]
/** @purity pure */
const reasonsIn = (document: Document) => diagnoseDelay(document, workingCalendarOf(document.scheduleData)).findings.map((finding) => finding.findingReason)

describe('a task moved to the day of another, and the whole schedule moved (IMPS-310, WH-1, WH-6, WH-11)', () => {
  /** @purity non-pure */
  const aligned = (document: Document, uids: readonly number[], isAlignedByStart: boolean): Document => {
    const selection = { ...emptySelection(), items: uids.map((uid) => ({ kind: 'task', uid })) } as unknown as InputContext['selection']
    return applied(document, alignWrites(contextOf(stage(document), { document, selection }), isAlignedByStart))
  }
  const planIn = (document: Document, uid: number) => [taskIn(document, uid).start, taskIn(document, uid).finish]
  const milestoneAt = (at: string) => taskRow(MILESTONE, { start: at, finish: at, milestone: true })

  // Spec: SCN-611, IMPS-310
  it('SCN-611: a 0:00 milestone aligned to a task takes the day its start is shown as, and the instant it finishes', () => {
    const document = documentOf(MIDNIGHT, [taskRow(DESIGN, { start: `${TYPED}T00:00:00`, finish: '2027-01-10T00:00:00' }), milestoneAt('2027-01-06T00:00:00')])
    expect(planIn(aligned(document, [MILESTONE, DESIGN], true), MILESTONE)).toEqual([`${TYPED}T00:00:00`, `${TYPED}T00:00:00`])
    expect(planIn(aligned(document, [MILESTONE, DESIGN], false), MILESTONE)).toEqual(['2027-01-10T00:00:00', '2027-01-10T00:00:00'])
  })

  // Spec: IMPS-310, IMPS-766
  it('a task aligned to a 0:00 milestone of 01-08 starts on 01-08, and finishes at its instant', () => {
    const document = documentOf(MIDNIGHT, [taskRow(DESIGN, { start: '2027-01-02T00:00:00', finish: '2027-01-04T00:00:00' }), milestoneAt(`${TYPED}T00:00:00`)])
    expect(planIn(aligned(document, [DESIGN, MILESTONE], true), DESIGN)).toEqual([`${TYPED}T00:00:00`, '2027-01-10T00:00:00'])
    expect(planIn(aligned(document, [DESIGN, MILESTONE], false), DESIGN)).toEqual(['2027-01-06T00:00:00', `${TYPED}T00:00:00`])
  })

  // Spec: IMPS-310
  it.each([true, false])('an aligned task keeps the times of its start and finish, so its length (by start: %s)', (isAlignedByStart) => {
    const document = documentOf(SEVENTEEN, [taskRow(DESIGN, { start: '2027-01-05T10:00:00', finish: '2027-01-05T12:00:00' }), taskRow(MILESTONE, { start: `${TYPED}T08:00:00`, finish: `${TYPED}T17:00:00` })])
    expect(planIn(aligned(document, [DESIGN, MILESTONE], isAlignedByStart), DESIGN)).toEqual([`${TYPED}T10:00:00`, `${TYPED}T12:00:00`])
  })

  // Spec: SCN-628, IMPS-310
  it('SCN-628: a task of 10:00 to 12:00 aligned by its start to a task of 01-08T08:00 is 10:00 to 12:00 of 01-08', () => {
    const document = documentOf(SEVENTEEN, [taskRow(DESIGN, { start: `${TYPED}T08:00:00`, finish: '2027-01-11T17:00:00' }), taskRow(MILESTONE, { start: '2027-01-06T10:00:00', finish: '2027-01-06T12:00:00' })])
    expect(planIn(aligned(document, [MILESTONE, DESIGN], true), MILESTONE)).toEqual([`${TYPED}T10:00:00`, `${TYPED}T12:00:00`])
  })

  // Spec: IMPS-2364
  it.each([true, false])('a task of no length keeps having no length when it is aligned (by start: %s)', (isAlignedByStart) => {
    const at = '2027-01-05T10:00:00'
    const document = documentOf(SEVENTEEN, [taskRow(DESIGN, { start: at, finish: at }), taskRow(MILESTONE, { start: `${TYPED}T08:00:00`, finish: `${TYPED}T17:00:00` })])
    expect(planIn(aligned(document, [DESIGN, MILESTONE], isAlignedByStart), DESIGN)).toEqual([`${TYPED}T10:00:00`, `${TYPED}T10:00:00`])
  })

  // Spec: SCN-610, WH-1, WH-6, IMPS-766
  it('SCN-610: a schedule opened by a 0:00 milestone of 01-08 shows 01-08 as its start, and moved to 01-10 puts the milestone on 01-10', () => {
    const document = documentOf(MIDNIGHT, [milestoneAt(`${TYPED}T00:00:00`), taskRow(DESIGN, { start: `${TYPED}T00:00:00`, finish: '2027-01-11T00:00:00' })])
    expect(JSON.stringify(wholeScheduleShiftField(document.scheduleData, emptyScreenSession.screen, 'en'))).toContain('2027/01/08')
    expect(wholeScheduleShiftPreviewOf(document, '2027-01-10')).toMatchObject({ currentStart: TYPED, example: { before: TYPED, after: '2027-01-10' } })
    const after = applied(document, [{ type: 'shiftScheduleToStartDay', newStartDay: '2027-01-10' }])
    expect([planIn(after, MILESTONE), planIn(after, DESIGN)]).toEqual([['2027-01-10T00:00:00', '2027-01-10T00:00:00'], ['2027-01-10T00:00:00', '2027-01-13T00:00:00']])
  })

  // Spec: SCN-610, WH-6, WH-1
  it('SCN-610: a first milestone of Friday 01-08 moved to Monday 01-11 stands on Monday, not on the Saturday after the last day it covers', () => {
    const document = documentOf(MIDNIGHT, [milestoneAt(`${TYPED}T00:00:00`)], { weekDays: FIVE_DAYS })
    const after = applied(document, [{ type: 'shiftScheduleToStartDay', newStartDay: '2027-01-11' }])
    expect(planIn(after, MILESTONE)).toEqual(['2027-01-11T00:00:00', '2027-01-11T00:00:00'])
  })

  // Spec: SCN-630, WH-6
  it('SCN-630: a milestone at the instant the first task finishes stays at that instant after one working day from Friday', () => {
    const document = documentOf(MIDNIGHT, [taskRow(DESIGN, { start: '2027-01-07T00:00:00', finish: FRIDAY }), milestoneAt(FRIDAY)], { weekDays: FIVE_DAYS })
    const after = applied(document, [{ type: 'shiftScheduleToStartDay', newStartDay: TYPED }])
    expect([planIn(after, DESIGN), planIn(after, MILESTONE)]).toEqual([[FRIDAY, SATURDAY], [SATURDAY, SATURDAY]])
  })

  // Spec: SCN-631, WH-6, IMPS-2364
  it('SCN-631: a task of no length and the milestone after it keep one instant, and the deadline goes with them', () => {
    const NO_LENGTH = 9
    const document = documentOf(MIDNIGHT, [taskRow(DESIGN, { start: '2027-01-07T00:00:00', finish: FRIDAY }), taskRow(NO_LENGTH, { start: FRIDAY, finish: FRIDAY, deadline: FRIDAY }),
      { ...milestoneAt(FRIDAY), predecessorLinks: linkTo(NO_LENGTH, 1) }], { weekDays: FIVE_DAYS })
    const after = applied(document, [{ type: 'shiftScheduleToStartDay', newStartDay: TYPED }])
    expect([planIn(after, NO_LENGTH), planIn(after, MILESTONE), taskIn(after, NO_LENGTH).deadline]).toEqual([[SATURDAY, SATURDAY], [SATURDAY, SATURDAY], SATURDAY])
  })

  // Spec: SCN-632, WH-6, DL-1, VS-5
  it('SCN-632: the shift makes no new delay and no actual after the status date', () => {
    const document = documentOf(MIDNIGHT, [
      taskRow(DESIGN, { start: '2027-01-07T00:00:00', finish: FRIDAY, actualStart: '2027-01-07T00:00:00', actualStop: FRIDAY }),
      { ...milestoneAt(FRIDAY), actualStart: FRIDAY, actualFinish: FRIDAY },
    ], { weekDays: FIVE_DAYS, project: { statusDate: FRIDAY } })
    const after = applied(document, [{ type: 'shiftScheduleToStartDay', newStartDay: TYPED }])
    const milestone = taskIn(after, MILESTONE)
    expect([taskIn(after, DESIGN).finish, after.scheduleData.project?.statusDate]).toEqual([SATURDAY, SATURDAY])
    expect([planIn(after, MILESTONE), milestone.actualStart, milestone.actualFinish]).toEqual([[SATURDAY, SATURDAY], SATURDAY, SATURDAY])
    for (const one of [document, after]) {
      const dayAt = coveredDayReaderOf(one.scheduleData.project)
      expect(isDelayed(taskIn(one, DESIGN), dayAt(one.scheduleData.project?.statusDate, 'finish'), dayAt)).toBe(false)
      expect(reasonsIn(one)).not.toContain('actualDateAfterStatusDate')
    }
  })

  // Spec: SCN-634, WH-6, VC-11
  it('SCN-634: a parent and the milestone that ends it do not part: the shift raises no finding of a plan unlike the children', () => {
    const PARENT = 9
    const document = documentOf(MIDNIGHT, [taskRow(PARENT, { start: '2027-01-07T00:00:00', finish: FRIDAY }), taskRow(DESIGN, { start: '2027-01-07T00:00:00', finish: FRIDAY, parentTaskUid: PARENT }),
      { ...milestoneAt(FRIDAY), parentTaskUid: PARENT }], { weekDays: FIVE_DAYS, project: { statusDate: '2027-01-05T00:00:00' } })
    const after = applied(document, [{ type: 'shiftScheduleToStartDay', newStartDay: TYPED }])
    expect([taskIn(after, PARENT).finish, planIn(after, MILESTONE)]).toEqual([SATURDAY, [SATURDAY, SATURDAY]])
    for (const one of [document, after]) expect(reasonsIn(one)).not.toContain('parentPlanDatesDifferFromChildren')
  })

  // Spec: WH-6, VC-15
  it('a milestone that binds the finish of a task (FF) keeps the link satisfied', () => {
    const document = documentOf(MIDNIGHT, [milestoneAt(FRIDAY), taskRow(DESIGN, { start: '2027-01-07T00:00:00', finish: FRIDAY, predecessorLinks: linkTo(MILESTONE, 0) })],
      { weekDays: FIVE_DAYS, project: { statusDate: '2027-01-05T00:00:00' } })
    const after = applied(document, [{ type: 'shiftScheduleToStartDay', newStartDay: TYPED }])
    expect([taskIn(after, MILESTONE).finish, taskIn(after, DESIGN).finish]).toEqual([SATURDAY, SATURDAY])
    for (const one of [document, after]) expect(reasonsIn(one)).not.toContain('planDatesViolateDependency')
  })

  // Spec: WH-6, WH-11
  // Why: the task before ends with Friday 01-08, so both stand at 0:00 of Tuesday 01-12 after one working day.
  it('a milestone at the instant the task before it finishes stays at that instant across a weekend, and the question names the day it lands on', () => {
    const document = documentOf(MIDNIGHT, [milestoneAt(`${DAY_AFTER}T00:00:00`), taskRow(DESIGN, { start: `${TYPED}T00:00:00`, finish: `${DAY_AFTER}T00:00:00` })], { weekDays: FIVE_DAYS })
    const after = applied(document, [{ type: 'shiftScheduleToStartDay', newStartDay: '2027-01-11' }])
    expect([planIn(after, MILESTONE)[0], planIn(after, DESIGN)[1]]).toEqual(['2027-01-12T00:00:00', '2027-01-12T00:00:00'])
    expect(wholeScheduleShiftPreviewOf(document, '2027-01-11')?.example).toMatchObject({ before: DAY_AFTER, after: '2027-01-12' })
  })
})

describe('a fix writes a date the author picks as typed, and a day it works out as the last day covered (IMPS-680, FM-8)', () => {
  /** @purity pure */
  const rowsOf = (document: Document, checks: Parameters<typeof proposeDelayFixes>[2] = []): readonly FixProposalRow[] =>
    proposeDelayFixes(document as never, diagnoseDelay(document, workingCalendarOf(document.scheduleData)), checks)
  /** @purity pure */
  const rowIn = (document: Document, isWanted: (row: FixProposalRow) => boolean, date: string | null = null): FixProposalRow => {
    const found = rowsOf(document).find(isWanted)
    if (found === undefined) throw new Error('premise: GRS proposes the fix')
    if (date === null) return found
    return rowsOf(document, [{ key: found.key, checked: true, choice: null, date }]).find((one) => one.key === found.key) as FixProposalRow
  }
  const isFinishDate = (row: FixProposalRow): boolean => row.fixType === 'suggestedDate' && row.propertyField === 'actualFinishField'
  const isStartDate = (row: FixProposalRow): boolean => row.fixType === 'suggestedDate' && row.propertyField === 'actualStartField'

  // Why: the task after began on 01-08 and is done, the task before is not, so GRS suggests that it finished on 01-08.
  /** @purity pure */
  const lateStartIn = (hours: Hours, before: Record<string, unknown>) => documentOf(hours, [
    taskRow(DESIGN, before),
    taskRow(MILESTONE, { start: `${TYPED}T${hours.startTime}`, finish: '2027-01-12T00:00:00', actualStart: `${TYPED}T${hours.startTime}`, actualFinish: '2027-01-12T00:00:00', predecessorLinks: [{ predecessorUid: DESIGN, type: 1, linkLag: 0, lagFormat: 7 }] }),
  ], { project: { statusDate: '2027-01-20T00:00:00' } })
  const midnightRow = { start: '2027-01-06T00:00:00', finish: '2027-01-07T00:00:00', actualStart: '2027-01-06T00:00:00', actualStop: '2027-01-07T00:00:00' }

  // Spec: SCN-626, IMPS-664, IMPS-680, IMPS-766, FM-8
  it.each([[null, TYPED], [TYPED, TYPED], [DAY_AFTER, DAY_AFTER]])('SCN-626: in a 0:00 document the candidate 01-08 replaced with %s is written as %s at 0:00, and shown as that day', (date, day) => {
    const document = lateStartIn(MIDNIGHT, midnightRow)
    expect(rowIn(document, isFinishDate).suggestedDay?.slice(0, 10)).toBe(TYPED)
    const { after } = rowIn(document, isFinishDate, date)
    expect(after).toEqual({ type: 'dateTime', dateTime: `${day}T00:00:00` })
    expect(tableText(document, after?.type === 'dateTime' ? after.dateTime : null)).toBe(day.replaceAll('-', '/'))
  })

  // Spec: IMPS-680, IMPS-400, IMPS-401, IMPS-402
  it.each([[false, `${DAY_AFTER}T00:00:00`], [true, `${TYPED}T00:01:00`]])('a candidate at the instant the actual began is raised to the floor, shown and written alike (time shown %s)', (isTimeOfDayVisible, finish) => {
    const held = lateStartIn(MIDNIGHT, { ...midnightRow, finish: '2027-01-12T00:00:00', actualStart: `${TYPED}T00:00:00`, actualStop: `${DAY_AFTER}T00:00:00` })
    const document = { ...held, documentSettings: { ...held.documentSettings, isTimeOfDayVisible } } as Document
    const { key, after } = rowIn(document, isFinishDate, TYPED)
    expect(after).toEqual({ type: 'dateTime', dateTime: finish })
    const row = rowsOf(document, [{ key, checked: true, choice: null, date: TYPED }]).find((one) => one.key === key)
    expect(taskIn(applied(document, (row?.commands ?? []) as readonly DocumentCommand[]), DESIGN).actualFinish).toBe(finish)
  })

  // Spec: IMPS-680, IMPS-400, IMPS-403
  it('a candidate that falls before the actual began is raised to the floor day, so the fix is not refused', () => {
    const start = `${TYPED}T08:00:00`
    const document = lateStartIn(EIGHT_TO_MIDNIGHT, { start: '2027-01-06T08:00:00', finish: '2027-01-12T00:00:00', actualStart: start, actualStop: `${DAY_AFTER}T00:00:00` })
    const row = rowIn(document, isFinishDate, TYPED)
    expect(row.after).toEqual({ type: 'dateTime', dateTime: `${DAY_AFTER}T00:00:00` })
    expect(taskIn(applied(document, row.commands as readonly DocumentCommand[]), DESIGN).actualFinish).toBe(`${DAY_AFTER}T00:00:00`)
  })

  // Spec: FA-13, FA-24, IMPS-680
  it.each([[MIDNIGHT, '00:00:00'], [EIGHT_TO_MIDNIGHT, '08:00:00'], [SEVENTEEN, '08:00:00']] as const)('a predecessor with no actual start, planned from the candidate day, starts on that day (%o)', (hours, time) => {
    const start = `${TYPED}T${time}`
    const row = rowIn(lateStartIn(hours, { start, finish: '2027-01-12T00:00:00' }), isFinishDate)
    const actualFinish = hours === SEVENTEEN ? `${TYPED}T17:00:00` : `${DAY_AFTER}T00:00:00`
    expect(row.commands).toEqual([{ type: 'setTaskProgressStatus', taskUid: DESIGN, progressStatus: 'finished', actualStart: start, actualFinish }])
  })

  // Spec: FA-13, FA-24, IMPS-680, WT-5
  it('a milestone predecessor planned after the candidate day starts and finishes at one instant of that day', () => {
    const at = '2027-01-10T00:00:00'
    const document = lateStartIn(MIDNIGHT, { start: at, finish: at, milestone: true })
    const row = rowIn(document, isFinishDate)
    const task = taskIn(applied(document, row.commands as readonly DocumentCommand[]), DESIGN)
    expect([task.actualStart, task.actualFinish]).toEqual([`${TYPED}T00:00:00`, `${TYPED}T00:00:00`])
  })

  // Spec: FA-11, VC-11, IMPS-2363, IV-10
  it.each([
    [MIDNIGHT, ['2027-01-06T00:00:00', FRIDAY], [FRIDAY, '2027-01-11T00:00:00']],
    [MIDNIGHT, ['2027-01-06T00:00:00', FRIDAY], [SATURDAY, '2027-01-11T00:00:00']],
    [EIGHT_TO_MIDNIGHT, ['2027-01-06T08:00:00', FRIDAY], [`${TYPED}T08:00:00`, '2027-01-12T00:00:00']],
    [SEVENTEEN, ['2027-01-05T08:00:00', '2027-01-06T17:00:00'], [`${TYPED}T08:00:00`, '2027-01-11T17:00:00']],
    [SEVENTEEN, [`${TYPED}T08:00:00`, '2027-01-11T17:00:00'], ['2027-01-05T08:00:00', '2027-01-06T17:00:00']],
    [SEVENTEEN, ['2027-01-05T08:00:00', '2027-01-11T17:00:00'], ['2027-01-06T08:00:00', `${TYPED}T17:00:00`]],
  ] as const)('the two rows that move a parent to its children pass through no reversed plan and no plan of no length (%o, %o to %o)', (hours, held, children) => {
    const PARENT = 9
    const document = documentOf(hours, [taskRow(PARENT, { start: held[0], finish: held[1] }), taskRow(DESIGN, { start: children[0], finish: children[1], parentTaskUid: PARENT })],
      { project: { statusDate: '2027-01-04T12:00:00' } })
    const rows = rowsOf(document).filter((row) => row.findingReason === 'parentPlanDatesDifferFromChildren')
    expect(rows.map((row) => row.isChecked)).toEqual([true, true])
    const after = taskIn(applied(document, delayFixCommands(rows) as readonly DocumentCommand[]), PARENT)
    expect([after.start, after.finish]).toEqual(children)
  })

  // Spec: SCN-636, FA-11, IMPS-2363, RS-144
  it.each([
    [{ start: FRIDAY, finish: FRIDAY, milestone: true }, FRIDAY],
    [{ start: FRIDAY, finish: '2027-01-11T00:00:00' }, '2027-01-11T00:00:00'],
  ])('SCN-636: the fix takes the plan of a parent from its only child %o, though the plan has no length at the end or on the way', async (child, finish) => {
    const PARENT = 9
    const document = documentOf(MIDNIGHT, [taskRow(PARENT, { start: '2027-01-06T00:00:00', finish: FRIDAY }), taskRow(DESIGN, { ...child, parentTaskUid: PARENT })],
      { project: { statusDate: '2027-01-04T12:00:00' } })
    expect(reasonsIn(document)).toContain('parentPlanDatesDifferFromChildren')
    const { built } = await benchOver(document, { withTarget: false })
    await proposalsShown({ built, target: null })
    built.browser.toSave.push(built.file('chosen.json', new Uint8Array(0)))
    await pressEntry(built, 'IC-157')
    expect([taskIn(built.loop.document(), PARENT).start, taskIn(built.loop.document(), PARENT).finish]).toEqual([FRIDAY, finish])
    expect(notificationsOf(built).join()).not.toContain('RS-144')
  })

  // Spec: FA-11, IMPS-2363, IMPS-650, AM-32, RS-144, AV-4
  it.each([[MIDNIGHT, '2027-01-05T00:00:00', FRIDAY], [SEVENTEEN, '2027-01-05T08:00:00', `${TYPED}T17:00:00`]] as const)(
    'a parent whose only child is a milestone is set on it by the fix of the window and of the Agent API; the same dates typed or sent alone are refused (%o)', async (hours, start, at) => {
      const PARENT = 9
      const document = documentOf(hours, [taskRow(PARENT, { start, finish: `2027-01-12T${hours.finishTime}` }), taskRow(MILESTONE, { start: at, finish: at, milestone: true, parentTaskUid: PARENT })],
        { project: { statusDate: '2027-01-04T12:00:00' } })
      const datesOf = (held: Document) => [taskIn(held, PARENT).start, taskIn(held, PARENT).finish]

      const window = await benchOver(document, { withTarget: false })
      await proposalsShown(window)
      window.built.browser.toSave.push(window.built.file('chosen.json', new Uint8Array(0)))
      await pressEntry(window.built, 'IC-157')
      expect(datesOf(window.built.loop.document()), 'the window').toEqual([at, at])

      const { api, built } = await benchWithOpenedPlan(UTF8.encode(jsonFromDocument(document)))
      const before = built.loop.document()
      const sent = api.applyCommands({ expectedStamp: api.readStamp(), commands: [{ type: 'editTask', taskUid: PARENT, set: { start: at, finish: at } }] } as never) as unknown as { readonly isAccepted: boolean; readonly refusal: { readonly commandRefusals: readonly Loose[] } }
      expect([sent.isAccepted, sent.refusal.commandRefusals.map((one) => one['reason'])]).toEqual([false, ['zeroLengthTask']])
      expect(built.loop.document()).toBe(before)
      const keys = rowsOf(before).filter((row) => row.findingReason === 'parentPlanDatesDifferFromChildren').map((row) => row.key)
      expect((api.applyFixProposals(api.readStamp(), keys) as unknown as Loose)['isAccepted']).toBe(true)
      expect(datesOf(built.loop.document()), 'the Agent API').toEqual([at, at])

      const startSet = applied(document, [{ type: 'editTask', taskUid: PARENT, set: { start: at } }])
      const typedAlone = commandsTyped(startSet, 'task', PARENT, 'finish', TYPED).map((command) => edited(startSet, command))
      const refused = typedAlone.find((one) => !one.ok)
      expect(refused !== undefined && !refused.ok ? notificationReasonOfRefusals(refused.refusals) : null).toBe('RS-144')
    })

  // Spec: FA-11, IMPS-2363
  it('a task without a child gets no length from no route, the delay fix included', () => {
    const document = documentOf(MIDNIGHT, [taskRow(DESIGN, { start: '2027-01-07T00:00:00', finish: FRIDAY })])
    const result = editDocument(document, { type: 'editTask', taskUid: DESIGN, set: { start: FRIDAY } }, LIMITS, 'Task group', undefined, undefined, true)
    expect(result.ok ? null : notificationReasonOfRefusals(result.refusals)).toBe('RS-144')
  })

  // Spec: IMPS-680, WT-3, WT-4
  it('in a 17:00 document a candidate date is written at the default times, whatever the times of the plan', () => {
    const plan = { start: '2027-01-06T10:00:00', finish: '2027-01-07T12:00:00' }
    expect(rowIn(lateStartIn(SEVENTEEN, { ...plan, actualStart: '2027-01-06T10:00:00', actualStop: '2027-01-07T12:00:00' }), isFinishDate).after).toEqual({ type: 'dateTime', dateTime: `${TYPED}T17:00:00` })
    const unbegun = documentOf(SEVENTEEN, [taskRow(DESIGN, plan)], { project: { statusDate: '2027-01-20T17:00:00' } })
    expect(rowIn(unbegun, isStartDate).after).toEqual({ type: 'dateTime', dateTime: '2027-01-06T08:00:00' })
  })

  // Spec: SCN-627, FA-4, IMPS-680
  it.each([[MIDNIGHT, '00:00:00', '00:00:00'], [SEVENTEEN, '17:00:00', '17:00:00'], [SEVENTEEN, '12:00:00', '17:00:00']] as const)(
    'SCN-627: a milestone of 01-08 and 01-10 set to 01-08 starts and finishes on 01-08 at the default finish time (%o, held at %s)', (hours, held, written) => {
      const document = documentOf(hours, [taskRow(MILESTONE, { start: `${TYPED}T${held}`, finish: `2027-01-10T${held}`, milestone: true })], { project: { statusDate: '2027-01-20T00:00:00' } })
      const choice = rowIn(document, (row) => row.propertyField === 'plannedDateField').choices.find((one) => one.key === 'start')
      expect(choice?.after).toEqual({ type: 'dateTimes', dateTimes: [`${TYPED}T${written}`, `${TYPED}T${written}`] })
      expect(choice?.dateTime?.slice(0, 10)).toBe(TYPED)
    })

  // Spec: SCN-613, FA-20, IMPS-680, IMPS-766
  it.each([
    [MIDNIGHT, '2027-01-07', `${DAY_AFTER}T00:00:00`, '2027/01/09'],
    [MIDNIGHT, '2027-01-07T00:00:00', `${DAY_AFTER}T00:00:00`, '2027/01/09'],
    [SEVENTEEN, '2027-01-06', `${TYPED}T17:00:00`, '2027/01/08'],
    [SEVENTEEN, '2027-01-06T12:00:00', `${TYPED}T12:00:00`, '2027/01/08'],
  ] as const)('SCN-613: in the document of %o the status date %s moved to the actual that covers 01-08 is %s, shown as %s', (hours, held, written, shown) => {
    const actualStop = hours === MIDNIGHT ? `${DAY_AFTER}T00:00:00` : `${TYPED}T17:00:00`
    const document = documentOf(hours, [taskRow(DESIGN, { start: `2027-01-06T${hours.startTime}`, finish: '2027-01-12T00:00:00', actualStart: `2027-01-06T${hours.startTime}`, actualStop })], { project: { statusDate: held } })
    const choice = rowsOf(document).flatMap((row) => row.choices).find((one) => one.action === 'moveStatusDateToActual')
    expect(choice?.after).toEqual({ type: 'dateTime', dateTime: written })
    expect(tableText(document, written)).toBe(shown)
  })
})

// Why: xOfDay reads the drawn day under the pointer, so the columns this file counts are the columns GRS drew.
it('premise: the columns counted here are the day columns GRS reads under the pointer', () => {
  const built = stage(documentOf(SEVENTEEN, [taskRow(DESIGN, { start: '2027-01-06T08:00:00', finish: '2027-01-12T17:00:00' })]))
  expect(columnsFrom(built, TYPED, xOfDay(built.loop, TYPED))).toBeCloseTo(0.5, 1)
})
