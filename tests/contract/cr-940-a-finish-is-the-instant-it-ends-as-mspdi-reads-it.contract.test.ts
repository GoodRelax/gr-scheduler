// File: cr-940-a-finish-is-the-instant-it-ends-as-mspdi-reads-it.contract.test: CR-940 (BGQA124, MSPDI): a finish is the instant it ends; 00:00:00 is 24:00 of the day before; CR-958 (BGQA124 question 11, BGQA148): a typed day D and the day shown are the literal day of the text (IMPS-766, IMPS-909, IMPS-2360, IMPS-522, IMPS-1601).

import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative } from 'node:path'

import { afterEach, describe, expect, it } from 'vitest'

import { commandFromFieldCommit, type InputContext } from '../../src/adapter/input-command-translator/input-command-translator'
import { alignWrites } from '../../src/adapter/input-command-translator/input-command-translator'
import { statusLineWrites } from '../../src/adapter/input-command-translator/zoom-and-fit'
import { statusDateField } from '../../src/adapter/screen-renderer/document-settings-fields'
import type { FieldCommit, ScreenView, ScreenViewReadings } from '../../src/adapter/screen-renderer/screen-renderer'
import { dateTimeText, shownDateTimesOf } from '../../src/adapter/screen-renderer/table-window'
import { taskFields } from '../../src/adapter/screen-renderer/task-fields'
import { tooltipsFromScreenView } from '../../src/adapter/screen-renderer/tooltips'
import { delayDiagnosisReportFileNameOf, delayReportTableRows } from '../../src/adapter/screen-renderer/delay-diagnosis-report'
import type { Document } from '../../src/entity/document-model/document/document'
import { SETTINGS_CONSTANTS, SETTINGS_DEFAULTS, type DocumentSettings } from '../../src/entity/document-model/document-settings/document-settings'
import { dateTextOf, dayOf, finishSideDayOf, shownDayOf } from '../../src/entity/document-model/schedule/calendar-day'
import { diagnoseDelay, isDelayed, progressPointDayOf, proposeDelayFixes, searchRowsOf, workingCalendarOf, type ScheduleData, type Task } from '../../src/entity/document-model/schedule/schedule'
import { itemAtPointer } from '../../src/entity/layout-engine/item-hit-area/item-hit-area'
import { actualLastDay } from '../../src/entity/document-model/schedule/working-calendar'
import { estimatedFinishesOf } from '../../src/entity/document-model/schedule/delay-diagnosis'
import { emptySelection } from '../../src/entity/document-model/selection/selection'
import { emptyScreenSession } from '../../src/use-case/advance-screen-session/advance-screen-session'
import { lateWorkingDaysOf } from '../../src/use-case/find-delays/find-delays'
import { editDocument, type DocumentCommand, type SettingsLimits } from '../../src/use-case/edit-document/edit-document'
import { pointAnswering, scanGrabAreas, sizesOrSeam } from '../unit/cr-430-bench'
import { actualBox, dayUnder, drawnTask, frameOf, planBox, xOfDay } from '../unit/cr-430-stage'
import { asDocument, documentObject, restoreAnimationFrames, rowIdOf, stage, taskRow, type Stage } from '../unit/cr-646-stage'

afterEach(() => restoreAnimationFrames())

const LIMITS: SettingsLimits = { zoomMin: 0.02, zoomMax: 64, taskGroupLanesWidthWithoutTaskGroupPanel: 982 }
const JANUARY_SCROLL = {
  type: 'fixed', leftEdgeDay: '2027-01-01', leftEdgeDayOffsetPercent: 0,
  topEdgeTaskGroupId: '64600000-0000-4000-8000-000000000001', topEdgeTaskGroupOffsetPercent: 0,
} as const
const ENTERED = '2027-01-08'
const DAY = 1440
const DESIGN = 1
const BUILD = 2
const SHIP = 3
const KICKOFF = 5

const DAY_BEFORE = '2027-01-07'
const DAY_AFTER = '2027-01-09'

// Why: the three documents of the Examples table: a normal one, and two that hold the day's end as 00:00:00.
interface Kind {
  readonly name: string
  readonly startTime: string
  readonly finishTime: string
  // Why: the day's end, for a finish let go on a day (IMPS-2361, TC-6); 00:00:00 of the next day in a midnight document.
  readonly written: string
  // Why: the day typed, a milestone's day and the Status Line command: the day at the default finish time (IMPS-909, WT-2, WT-4, WT-5, IMPS-515).
  readonly typed: string
}
const NORMAL: Kind = { name: 'start 08:00:00, finish 17:00:00', startTime: '08:00:00', finishTime: '17:00:00', written: '2027-01-08T17:00:00', typed: '2027-01-08T17:00:00' }
const MIDNIGHT: Kind = { name: 'start 00:00:00, finish 00:00:00', startTime: '00:00:00', finishTime: '00:00:00', written: '2027-01-09T00:00:00', typed: '2027-01-08T00:00:00' }
const MIDNIGHT_8: Kind = { name: 'start 08:00:00, finish 00:00:00', startTime: '08:00:00', finishTime: '00:00:00', written: '2027-01-09T00:00:00', typed: '2027-01-08T00:00:00' }
const KINDS = [NORMAL, MIDNIGHT, MIDNIGHT_8] as const

/** @purity pure */
function nextDay(day: string): string {
  const parsed = new Date(`${day}T00:00:00Z`)
  parsed.setUTCDate(parsed.getUTCDate() + 1)
  return parsed.toISOString().slice(0, 10)
}

// Why: the finish side of day D as the kind holds it: D at the finish time, or the day after D at 00:00:00 (IMPS-909).
/** @purity pure */
function endOf(kind: Kind, day: string): string {
  return kind.finishTime === '00:00:00' ? `${nextDay(day)}T00:00:00` : `${day}T${kind.finishTime}`
}

// Why: the day the end of day D is shown as (IMPS-766): the literal day of its text, the day after D in a midnight document.
/** @purity pure */
function shownEndOf(kind: Kind, day: string): string {
  return endOf(kind, day).slice(0, 10)
}

// Why: the one day a milestone holds, as a typed day (WT-5): D at the default finish time.
/** @purity pure */
function typedOf(kind: Kind, day: string): string {
  return `${day}T${kind.finishTime}`
}

/** @purity pure */
function isMidnightKind(kind: Kind): boolean {
  return kind.finishTime === '00:00:00'
}

/** @purity pure */
function documentOf(kind: Kind): Document {
  return asDocument({
    tasks: [
      taskRow(DESIGN, { name: 'Design', start: `2027-01-04T${kind.startTime}`, finish: endOf(kind, '2027-01-06') }),
      taskRow(BUILD, {
        name: 'Build', start: `2027-01-04T${kind.startTime}`, finish: endOf(kind, '2027-01-12'),
        actualStart: `2027-01-04T${kind.startTime}`, actualStop: endOf(kind, '2027-01-05'),
      }),
      taskRow(SHIP, { name: 'Ship', start: typedOf(kind, '2027-01-05'), finish: typedOf(kind, '2027-01-05'), milestone: true }),
    ],
    project: {
      startDate: `2027-01-01T${kind.startTime}`, defaultStartTime: kind.startTime, defaultFinishTime: kind.finishTime,
      statusDate: endOf(kind, '2027-01-05'),
    },
    scheduleData: { scheduleDataTimeZone: { utcOffset: '+09:00' } },
    settings: { isTimeOfDayVisible: false, scrollPosition: JANUARY_SCROLL },
  })
}

/** @purity non-pure */
function contextOf(built: Stage, today = '2027-01-02T00:00:00', selected: readonly number[] = []): InputContext {
  const values = built.loop.current()
  if (values === null) throw new Error('the loop has run no frame')
  const selection = { ...emptySelection(), items: selected.map((uid) => ({ kind: 'task', uid })) }
  return {
    document: built.loop.document(), layout: values.layout, geometry: values.geometry, regions: values.regions,
    screen: emptyScreenSession.screen, selection, zoomStep: 3, pressed: null, isTextEntryUnsettled: false,
    isSurfaceStanding: false, dualCursorFollowing: null, today,
    newTaskGroupId: 'task-group-minted-outside', newCommentBoxId: 'comment-box-minted-outside', newHighlightBoxId: 'highlight-box-minted-outside',
  } as unknown as InputContext
}

/** @purity pure */
function applied(document: Document, commands: readonly DocumentCommand[]): Document {
  return commands.reduce<Document>((held, command) => {
    const result = editDocument(held, command, LIMITS, 'Task group')
    if (!result.ok) throw new Error(`refused: ${JSON.stringify(result.refusals)}`)
    return result.document
  }, document)
}

/** @purity non-pure */
function typedInto(document: Document, holder: 'task' | 'project', uid: number, column: string): Document {
  const built = stage(document)
  const commit = { row: 'cr-940', key: { holder, uid, column }, text: ENTERED } as unknown as FieldCommit
  const commands = commandFromFieldCommit(commit, contextOf(built))
  expect(commands.length, 'premise: the typed day became a command').toBeGreaterThan(0)
  return applied(built.loop.document(), commands)
}

/** @purity non-pure */
function grabbedTo(document: Document, uid: number, grabArea: string): Stage {
  const built = stage(document)
  const frame = frameOf(built.loop)
  const from = pointAnswering(scanGrabAreas(frame.geometry, uid, frame.taskGroupLanes), grabArea)
  // Why: the second half of the column, where the finish edge writes the day's end (IMPS-2361).
  built.drag(from.x, from.y, xOfDay(built.loop, ENTERED) + frame.pxPerDay / 4, from.y)
  return built
}

const taskIn = (document: Document, uid: number): Task => {
  const found = document.scheduleData.tasks?.find((one) => one.uid === uid)
  if (found === undefined) throw new Error(`no task ${uid}`)
  return found
}

type HeldText = string | null | undefined

/** @purity pure */
function dayTextBy(text: HeldText, read: (text: HeldText) => ReturnType<typeof dayOf>): string | null {
  const day = read(text)
  return day === null ? null : dateTextOf(day)
}

// Why: every text of these documents holds its time, so the default finish time is never asked for.
const coveredBy = (text: HeldText): ReturnType<typeof dayOf> => finishSideDayOf(text, {})

/** @purity pure */
function coveredDay(text: HeldText): string | null {
  return dayTextBy(text, coveredBy)
}

/** @purity pure */
function shownDay(text: HeldText): string | null {
  return dayTextBy(text, shownDayOf)
}

/** @purity non-pure */
function lastDrawnDay(built: Stage, box: { readonly x1: number }): string {
  return dayUnder(built.loop, box.x1 - 0.5)
}

/** @purity non-pure */
function firstDrawnDay(built: Stage, box: { readonly x0: number }): string {
  return dayUnder(built.loop, box.x0 + 0.5)
}

/** @purity non-pure */
function daysAround(built: Stage, x: number): readonly [string, string] {
  return [dayUnder(built.loop, x - 0.5), dayUnder(built.loop, x + 0.5)]
}

const LEFT_EDGE_OF_ENTERED = [DAY_BEFORE, ENTERED] as const
const RIGHT_EDGE_OF_ENTERED = [ENTERED, DAY_AFTER] as const

// Why: a mark at the default finish time stands on the right line of its day, one at 00:00 on the left line (IMPS-2360, IMPS-522).
/** @purity pure */
function edgeOfTyped(kind: Kind): readonly [string, string] {
  return isMidnightKind(kind) ? LEFT_EDGE_OF_ENTERED : RIGHT_EDGE_OF_ENTERED
}

/** @purity pure */
function markerX(built: Stage, uid: number): number {
  const figure = drawnTask(built.loop, uid).milestoneFigure
  const x = figure !== null && 'points' in figure ? figure.points[0]?.x : undefined
  if (x === undefined) throw new Error('premise: the milestone marker is drawn')
  return x
}

/** @purity pure */
function statusLineX(built: Stage): number {
  const line = frameOf(built.loop).geometry.statusLine
  if (line === null) throw new Error('premise: the Status Line is drawn')
  return line.x
}

// Why: the text of the Properties Panel field whose control holds the column (FR-006, the time of day hidden).
/** @purity pure */
function panelText(document: Document, uid: number, column: string): string {
  const task = taskIn(document, uid)
  const field = taskFields(document.scheduleData, task, 1, 'en', null)
    .find((one) => one.controls.some((control) => control.key.column === column))
  const control = field?.controls.find((one) => one.key.column === column)
  if (control === undefined) throw new Error(`the Properties Panel shows no ${column}`)
  return control.text
}

/** @purity pure */
function panelStatusDate(document: Document): string {
  return statusDateField(document.scheduleData.project?.statusDate, 'en', null).text
}

describe('Scenario Outline: A day typed is that day at the default finish time, and a finish let go on a day is the end of that day (IMPS-909, IMPS-766, WT-2, WT-4, WT-5, IMPS-2361)', () => {
  for (const kind of KINDS) {
    describe(`a document whose defaultStartTime and defaultFinishTime are ${kind.name}, the time of day hidden`, () => {
      it(`the finish of a task through the Properties Panel field (W1): Task.finish ${kind.typed}, the Plan Bar covers up to ${isMidnightKind(kind) ? DAY_BEFORE : ENTERED}`, () => {
        const after = typedInto(documentOf(kind), 'task', DESIGN, 'finish')
        const finish = taskIn(after, DESIGN).finish
        expect(finish).toBe(kind.typed)
        expect(shownDay(finish)).toBe(ENTERED)
        const drawn = stage(after)
        expect(lastDrawnDay(drawn, planBox(drawn.loop, DESIGN))).toBe(isMidnightKind(kind) ? DAY_BEFORE : ENTERED)
        expect(panelText(after, DESIGN, 'finish')).toBe(ENTERED)
      })

      it(`the finish of a new task by a pull with IC-23 from 2027-01-07 (W2): Task.finish ${kind.written}, the Plan Bar ends on 2027-01-08`, () => {
        // Why: the 17:00 diamond of "Ship" stands on the right line of 01-05 (IMPS-2360), so its progress marker (GA-18) and its name label
        // would cover the start of the pull; neither is drawn here.
        const held = documentOf(kind)
        const settings = held.documentSettings as DocumentSettings
        const tasks = (held.scheduleData.tasks ?? []).map((task) => (task.uid === SHIP ? { ...task, name: '' } : task))
        const built = stage({
          ...held, scheduleData: { ...held.scheduleData, tasks },
          documentSettings: { ...settings, scheduleCanvasElements: { ...settings.scheduleCanvasElements, isProgressStatusMarkVisible: false } },
        } as Document)
        const lane = planBox(built.loop, SHIP)
        const y = (lane.y0 + lane.y1) / 2
        built.pressEntry('Command Palette', 'IC-23')
        built.drag(xOfDay(built.loop, '2027-01-07'), y, xOfDay(built.loop, ENTERED), y)
        const made = (built.loop.document().scheduleData.tasks ?? []).filter((one) => (one.uid ?? 0) > SHIP)
        expect(made.map((one) => one.finish)).toEqual([kind.written])
        const uid = made[0]?.uid ?? 0
        expect(coveredDay(made[0]?.finish)).toBe(ENTERED)
        expect(lastDrawnDay(built, planBox(built.loop, uid))).toBe(ENTERED)
        expect(panelText(built.loop.document(), uid, 'finish')).toBe(shownEndOf(kind, ENTERED))
      })

      it(`the finish of a task by the finish edge let go (GO-2, W3): Task.finish ${kind.written}, the Plan Bar ends on 2027-01-08`, () => {
        const built = grabbedTo(documentOf(kind), DESIGN, 'GA-2')
        const finish = taskIn(built.loop.document(), DESIGN).finish
        expect(finish).toBe(kind.written)
        expect(coveredDay(finish)).toBe(ENTERED)
        expect(lastDrawnDay(built, planBox(built.loop, DESIGN))).toBe(ENTERED)
        expect(panelText(built.loop.document(), DESIGN, 'finish')).toBe(shownEndOf(kind, ENTERED))
      })

      it(`the actual finish through the Properties Panel field (W1): Task.actualFinish ${kind.typed}, the Actual Bar covers up to ${isMidnightKind(kind) ? DAY_BEFORE : ENTERED}`, () => {
        const after = typedInto(documentOf(kind), 'task', BUILD, 'actualFinish')
        const actualFinish = taskIn(after, BUILD).actualFinish
        expect(actualFinish).toBe(kind.typed)
        expect(shownDay(actualFinish)).toBe(ENTERED)
        const drawn = stage(after)
        expect(lastDrawnDay(drawn, actualBox(drawn.loop, BUILD))).toBe(isMidnightKind(kind) ? DAY_BEFORE : ENTERED)
        expect(panelText(after, BUILD, 'actualFinish')).toBe(ENTERED)
      })

      it(`the dummy actual end let go (GA-6, W6): Task.actualStop ${kind.written}, the Actual Bar ends on 2027-01-08`, () => {
        const built = grabbedTo(documentOf(kind), DESIGN, 'GA-6')
        const stop = taskIn(built.loop.document(), DESIGN).actualStop
        expect(stop).toBe(kind.written)
        expect(coveredDay(stop)).toBe(ENTERED)
        expect(lastDrawnDay(built, actualBox(built.loop, DESIGN))).toBe(ENTERED)
      })

      it(`the dummy actual start let go (GA-5, W6): Task.actualStop ${kind.written}, the Actual Bar starts and ends on 2027-01-08`, () => {
        const built = grabbedTo(documentOf(kind), DESIGN, 'GA-5')
        const task = taskIn(built.loop.document(), DESIGN)
        expect([task.actualStart, task.actualStop]).toEqual([`${ENTERED}T${kind.startTime}`, kind.written])
        expect(coveredDay(task.actualStop)).toBe(ENTERED)
        const box = actualBox(built.loop, DESIGN)
        expect([firstDrawnDay(built, box), lastDrawnDay(built, box)]).toEqual([ENTERED, ENTERED])
      })

      it(`a milestone through the Properties Panel field (W1): Task.start and Task.finish ${kind.typed}, the marker stands at the ${isMidnightKind(kind) ? 'left' : 'right'} edge of 2027-01-08`, () => {
        const after = typedInto(documentOf(kind), 'task', SHIP, 'start')
        const ship = taskIn(after, SHIP)
        expect([ship.start, ship.finish]).toEqual([kind.typed, kind.typed])
        expect(shownDay(ship.finish)).toBe(ENTERED)
        const drawn = stage(after)
        expect(daysAround(drawn, markerX(drawn, SHIP))).toEqual(edgeOfTyped(kind))
        expect(panelText(after, SHIP, 'start')).toBe(ENTERED)
      })

      it(`the status date through the Properties Panel field (W1): Project.statusDate ${kind.typed}, the Status Line stands at the ${isMidnightKind(kind) ? 'left' : 'right'} edge of 2027-01-08`, () => {
        const after = typedInto(documentOf(kind), 'project', 0, 'statusDate')
        const statusDate = after.scheduleData.project?.statusDate
        expect(statusDate).toBe(kind.typed)
        expect(shownDay(statusDate)).toBe(ENTERED)
        const drawn = stage(after)
        expect(daysAround(drawn, statusLineX(drawn))).toEqual(edgeOfTyped(kind))
        expect(panelStatusDate(after)).toBe(ENTERED)
      })

      it(`the status date by the Status Line command on 2027-01-08 (IMPS-515, W9): Project.statusDate ${kind.typed}, the Status Line stands at the ${isMidnightKind(kind) ? 'left' : 'right'} edge of 2027-01-08`, () => {
        const cleared = applied(documentOf(kind), [{ type: 'editProject', clear: ['/statusDate'] }])
        const after = applied(cleared, statusLineWrites(contextOf(stage(cleared), `${ENTERED}T00:00:00`)))
        const statusDate = after.scheduleData.project?.statusDate
        expect(statusDate).toBe(kind.typed)
        expect(shownDay(statusDate)).toBe(ENTERED)
        const drawn = stage(after)
        expect(daysAround(drawn, statusLineX(drawn))).toEqual(edgeOfTyped(kind))
        expect(panelStatusDate(after)).toBe(ENTERED)
      })
    })
  }
})

// Why: a file MS Project wrote, or GRS JSON an AI wrote, may hold a finish as 00:00:00 of the next day (MSPDI).
/** @purity pure */
function heldMidnightDocument(): Document {
  return asDocument({
    tasks: [
      taskRow(DESIGN, { name: 'Design', start: '2027-01-04T00:00:00', finish: '2027-01-09T00:00:00' }),
      taskRow(BUILD, { name: 'Build', start: '2027-01-04T00:00:00', finish: '2027-01-12T00:00:00', actualStart: '2027-01-04T00:00:00', actualFinish: '2027-01-09T00:00:00' }),
      taskRow(KICKOFF, { name: 'Kickoff', start: '2027-01-08T08:00:00', finish: '2027-01-08T17:00:00' }),
    ],
    project: { startDate: '2027-01-01T00:00:00', defaultStartTime: '08:00:00', defaultFinishTime: '17:00:00', statusDate: '2027-01-09T00:00:00' },
    scheduleData: { scheduleDataTimeZone: { utcOffset: '+09:00' } },
    settings: { isTimeOfDayVisible: false, scrollPosition: JANUARY_SCROLL },
  })
}

const TOOLTIP_SETTINGS: DocumentSettings = { ...SETTINGS_DEFAULTS, isTimeOfDayVisible: false } as DocumentSettings

/** @purity pure */
function tooltipText(schedule: ScheduleData, uid: number): string {
  const readings = {
    openedFileName: null, fileSavedAt: null, fileSavedByteLength: null, isAgentApiEnabled: false,
    pointer: { x: 500, y: 300 }, pointerRestedMs: SETTINGS_CONSTANTS.taskHintDelayMs, hintTargetDwellMs: SETTINGS_CONSTANTS.taskHintDelayMs,
    hintHolderUnderPointer: { kind: 'task', taskUid: uid }, commandPaletteAt: { x: 0, y: 0 }, iconUnderPointer: null,
    themePreference: 'light', themeHue: 214, selectedTaskGroupIds: [], selectedResourceUids: [], notifications: [], confirmation: null,
    taskGroupBoxes: [], scrollExtent: { contentWidth: 0, contentHeight: 0, visibleHeight: 0 },
  } as unknown as ScreenViewReadings
  const shown = { frame: { scrollbars: [] } } as unknown as Omit<ScreenView, 'tooltips'>
  const tip = tooltipsFromScreenView(shown, TOOLTIP_SETTINGS, emptyScreenSession, readings, schedule).find((one) => one.anchor.kind === 'task')
  if (tip === undefined) throw new Error('no task tooltip was raised')
  return tip.text
}

describe('Scenario: A finish held as next-day 00:00:00 is shown as its literal day and counts up to the day before (IMPS-766)', () => {
  it('the Plan Bar of "Design" from 2027-01-04T00:00:00 to 2027-01-09T00:00:00 ends on the column of 2027-01-08', () => {
    const built = stage(heldMidnightDocument())
    expect(lastDrawnDay(built, planBox(built.loop, DESIGN))).toBe(ENTERED)
  })

  it('the Properties Panel, the Table Window, the Search Window and the tooltip show 2027-01-09 as the finish of "Design", as MS Project does', () => {
    const document = heldMidnightDocument()
    const finish = taskIn(document, DESIGN).finish
    expect(panelText(document, DESIGN, 'finish')).toBe(DAY_AFTER)
    // Why: the Table Window and the Search Window print each date cell through dateTimeText (TX-4).
    expect(dateTimeText(finish, shownDateTimesOf(document.scheduleData, TOOLTIP_SETTINGS), 'finish')).toBe('2027/01/09')
    const tip = tooltipText(document.scheduleData, DESIGN)
    expect(tip).toContain('2027/01/09')
    expect(tip).not.toContain('2027/01/08')
  })

  it('the actual length of "Build" counts 2027-01-04 to 2027-01-08, and the panel shows 2027-01-09', () => {
    const last = actualLastDay(taskIn(heldMidnightDocument(), BUILD), heldMidnightDocument().scheduleData.project ?? {})
    expect(last === null ? null : dateTextOf(last)).toBe(ENTERED)
    expect(panelText(heldMidnightDocument(), BUILD, 'actualFinish')).toBe(DAY_AFTER)
  })

  it('the Status Line stands at the left edge of 2027-01-09 (IMPS-522), and the Properties Panel shows 2027-01-09', () => {
    const built = stage(heldMidnightDocument())
    expect(daysAround(built, statusLineX(built))).toEqual(RIGHT_EDGE_OF_ENTERED)
    expect(panelStatusDate(heldMidnightDocument())).toBe(DAY_AFTER)
  })

  // Why: "Build" is finished with no finding, so the report holds no row of "Build"; the row of "Design" shows the same reading.
  it('the delay diagnosis report shows 2027-01-09 as the status date and as the last day of "Design"; the Search Window shows 2027-01-09 as the actual finish of "Build"', () => {
    const document = heldMidnightDocument()
    const report = diagnoseDelay(document, workingCalendarOf(document.scheduleData))
    expect(delayDiagnosisReportFileNameOf('plan', report.statusDate)).toContain(DAY_AFTER)
    const rows = delayReportTableRows(report, document.scheduleData, document.documentSettings as DocumentSettings, { word: '', isAsShown: false, language: 'en' })
    const design = rows.find((one) => one.key === DESIGN)
    if (design === undefined) throw new Error('premise: the report holds a row of "Design"')
    const texts = design.cells.map((one) => one.text).join(' ')
    expect(texts).toContain('2027/01/04 - 2027/01/09')
    expect(texts).not.toContain('2027/01/08')
    const build = searchRowsOf(document.scheduleData, '').taskRows.find((one) => one.taskUid === BUILD)
    expect(dateTimeText(build?.actualFinish, shownDateTimesOf(document.scheduleData, TOOLTIP_SETTINGS), 'finish')).toBe('2027/01/09')
  })

  it('the delay search reads the status date as 2027-01-08: "Kickoff", which starts on 2027-01-08, is not late', () => {
    const kickoff = searchRowsOf(heldMidnightDocument().scheduleData, '').taskRows.find((one) => one.taskUid === KICKOFF)
    const document = heldMidnightDocument()
    const report = diagnoseDelay(document, workingCalendarOf(document.scheduleData))
    expect(report.delays.some((task) => task.taskUid === KICKOFF)).toBe(false)
    expect(kickoff?.progressStatus).toBe('notStarted')
    expect(kickoff?.diagnosisStatus).toBeNull()
  })

  it('IV-12 measures the elapsed minutes of "Design": 6300 from 08:00 to 17:00, 7200 from 00:00 to the next 00:00', () => {
    const slopes = (start: number, finish: number): DocumentCommand =>
      ({ type: 'editTask', taskUid: DESIGN, set: { grs: { startSlopeElapsedMinutes: start, finishSlopeElapsedMinutes: finish } } }) as DocumentCommand
    const normal = applied(heldMidnightDocument(), [{ type: 'editTask', taskUid: DESIGN, set: { start: '2027-01-04T08:00:00', finish: '2027-01-08T17:00:00' } } as DocumentCommand])
    const workedHours = 4 * DAY + 9 * 60
    const toMidnight = 5 * DAY
    expect(editDocument(normal, slopes(3 * DAY, workedHours - 3 * DAY), LIMITS, 'Task group').ok, 'premise: the whole span on 08:00 to 17:00 is accepted').toBe(true)
    expect(editDocument(normal, slopes(3 * DAY, workedHours - 3 * DAY + 1), LIMITS, 'Task group').ok, 'premise: one minute more is refused').toBe(false)
    const refused = editDocument(heldMidnightDocument(), slopes(3 * DAY, toMidnight - 3 * DAY + 1), LIMITS, 'Task group')
    expect(refused.ok).toBe(false)
    expect(JSON.stringify(refused)).toContain('IV-12')
    expect(JSON.stringify(refused)).toContain(`the ${toMidnight} minutes`)
    expect(editDocument(heldMidnightDocument(), slopes(3 * DAY, toMidnight - 3 * DAY), LIMITS, 'Task group').ok).toBe(true)
  })

  it('the person drags the body of "Design" by 2 days: "Design" ends on the column of 2027-01-10 and keeps 5 days', () => {
    const built = stage(heldMidnightDocument())
    const box = planBox(built.loop, DESIGN)
    const y = (box.y0 + box.y1) / 2
    const x = (box.x0 + box.x1) / 2
    built.drag(x, y, x + (xOfDay(built.loop, '2027-01-03') - xOfDay(built.loop, '2027-01-01')), y)
    const moved = planBox(built.loop, DESIGN)
    expect([firstDrawnDay(built, moved), lastDrawnDay(built, moved)]).toEqual(['2027-01-06', '2027-01-10'])
    expect(coveredDay(taskIn(built.loop.document(), DESIGN).finish)).toBe('2027-01-10')
  })
})

// Why: a milestone's day is the literal day of its text (IMPS-766, WT-5), so a milestone held as 00:00:00 of D in a 00:00:00 document
// is shown on D, stands on the left line of D and moves from D (IMPS-2360, IMPS-1603), as MS Project does.
const GATE = 3
const TEST = 4

/** @purity pure */
function gateDocument(isGateHidden = false): Document {
  const held = documentObject({
    tasks: [
      taskRow(BUILD, { name: 'Build', start: '2027-01-04T00:00:00', finish: '2027-01-07T00:00:00' }),
      taskRow(GATE, { name: 'Gate', start: '2027-01-08T00:00:00', finish: '2027-01-08T00:00:00', milestone: true }),
      taskRow(TEST, { name: 'Test', start: '2027-01-11T00:00:00', finish: '2027-01-13T00:00:00', predecessorLinks: [{ predecessorUid: GATE, type: 1 }] }),
    ],
    project: { startDate: '2027-01-01T00:00:00', defaultStartTime: '00:00:00', defaultFinishTime: '00:00:00' },
    scheduleData: { scheduleDataTimeZone: { utcOffset: '+09:00' } },
    settings: { isTimeOfDayVisible: false, scrollPosition: { ...JANUARY_SCROLL, topEdgeTaskGroupId: rowIdOf(0) } },
  })
  // Why: the task group of "Gate" under the one of "Build", hidden, so the line from "Gate" ends at its far end (EL-20).
  if (isGateHidden) held['scheduleData'].taskGroups[1] = { ...held['scheduleData'].taskGroups[1], parentTaskGroupId: rowIdOf(0), siblingIndex: 0, showMode: 'hidden' }
  return held as unknown as Document
}

/** @purity non-pure */
function lineFromGate(built: Stage) {
  const line = frameOf(built.loop).geometry.dependencies.find((one) => one.predecessorUid === GATE && one.successorUid === TEST)
  if (line === undefined) throw new Error('premise: the line from "Gate" to "Test" is drawn')
  return line
}

describe('Scenario: A milestone held as 00:00:00 of its day stands on that day everywhere (IMPS-766, IMPS-2360, WT-5)', () => {
  it('the diamond of "Gate" stands at the left edge of 2027-01-08', () => {
    const built = stage(gateDocument())
    expect(daysAround(built, markerX(built, GATE))).toEqual(LEFT_EDGE_OF_ENTERED)
  })

  // Why: the panel holds one date entrance for a milestone, on its start column (CR-606); the finish is the same instant.
  it('the Properties Panel shows 2027-01-08 as the day of "Gate", which is its start and its finish', () => {
    expect(panelText(gateDocument(), GATE, 'start')).toBe(ENTERED)
    expect(shownDay(taskIn(gateDocument(), GATE).finish)).toBe(ENTERED)
  })

  it('the dependency line from "Gate" leaves at the day of 2027-01-08', () => {
    const built = stage(gateDocument())
    const leaving = lineFromGate(built).points[0]
    if (leaving === undefined) throw new Error('premise: the line has points')
    expect(dayUnder(built.loop, leaving.x)).toBe(ENTERED)
  })

  it('the dependency line from "Gate" ends at the day of 2027-01-08 also while the task group of "Gate" is hidden under its parent (EL-20)', () => {
    const built = stage(gateDocument(true))
    const far = lineFromGate(built).continuation?.far
    if (far === undefined) throw new Error('premise: the line from the hidden "Gate" has a far end')
    expect(dayUnder(built.loop, far.middleX)).toBe(ENTERED)
  })

  it('the person aligns "Build" to "Gate" by start: "Build" starts on 2027-01-08 (SL-7b)', () => {
    const built = stage(gateDocument())
    const after = applied(built.loop.document(), alignWrites(contextOf(built, undefined, [BUILD, GATE]), true))
    const build = taskIn(after, BUILD)
    expect(build.start).toBe('2027-01-08T00:00:00')
    expect(coveredDay(build.finish)).toBe('2027-01-10')
  })

  it('the person aligns "Build" to "Gate" by finish: "Build" is shown to finish on 2027-01-08, at the instant of "Gate" (SL-7b)', () => {
    const built = stage(gateDocument())
    const after = applied(built.loop.document(), alignWrites(contextOf(built, undefined, [BUILD, GATE]), false))
    const build = taskIn(after, BUILD)
    expect([build.start, build.finish]).toEqual(['2027-01-05T00:00:00', '2027-01-08T00:00:00'])
  })

  it('the person drags the body of "Gate" by 2 days with the time of day shown: "Gate" lands on 2027-01-10 (IMPS-1653)', () => {
    const shown = gateDocument() as unknown as { documentSettings: Record<string, unknown> }
    shown.documentSettings = { ...shown.documentSettings, isTimeOfDayVisible: true }
    const built = stage(shown as unknown as Document)
    const grab = grabPointOnHalf(built, GATE, 'right')
    built.drag(grab.x, grab.y, grab.x + 2 * frameOf(built.loop).pxPerDay, grab.y)
    const gate = taskIn(built.loop.document(), GATE)
    expect([gate.start, gate.finish]).toEqual(['2027-01-10T00:00:00', '2027-01-10T00:00:00'])
  })
})

// Why: the body grab (GA-15) of a milestone, on the left or the right half of its diamond, middlemost on that half.
/** @purity non-pure */
function grabPointOnHalf(built: Stage, uid: number, half: 'left' | 'right'): { readonly x: number; readonly y: number } {
  const center = markerX(built, uid)
  const geometry = frameOf(built.loop).geometry
  const figure = drawnTask(built.loop, uid).milestoneFigure
  const ys = figure !== null && 'points' in figure ? figure.points.map((one) => one.y) : []
  const middleY = (Math.min(...ys) + Math.max(...ys)) / 2
  const hits: { x: number; y: number }[] = []
  for (let y = Math.min(...ys); y <= Math.max(...ys); y += 0.5) {
    for (let x = center - 20; x <= center + 20; x += 0.5) {
      if ((half === 'left' ? x >= center : x <= center)) continue
      const hit = itemAtPointer(geometry, x, y, sizesOrSeam())
      if (hit !== null && hit.grab === 'GA-15' && hit.item.kind === 'task' && hit.item.taskUid === uid) hits.push({ x, y })
    }
  }
  if (hits.length === 0) throw new Error(`premise: the ${half} half of the diamond answers with GA-15`)
  const mx = hits.reduce((sum, one) => sum + one.x, 0) / hits.length
  return hits.reduce((best, one) => ((one.x - mx) ** 2 + (one.y - middleY) ** 2 < (best.x - mx) ** 2 + (best.y - middleY) ** 2 ? one : best))
}

// Why: the lines that read a day by its date text (dayOf, dateText); a finish-side column (WT-2, WT-4, WT-5) reads its side,
// so only a value on neither side, as below, may read the date text.
interface AllowedReader {
  readonly file: string
  readonly line: string
  readonly why: string
}

const WHOLE_DAY = 'a whole-day range (WT-6 to WT-8): its last day is the day itself, never 24:00'
const PRESENCE = 'checks only that a date is there'
const DAY_KEY = 'a day key GRS made with textOfDay, not a held column'
const TYPED_DAY = 'a day the person typed as a day, not a held column'
const PROJECT_START = 'the project start date, a start-side column that is never a milestone'
const DATE_FORM = 'checks only the date form and the accepted days of the status date (CR-940 section 5)'
const REASONS = [WHOLE_DAY, PRESENCE, DAY_KEY, TYPED_DAY, PROJECT_START, DATE_FORM]

const ALLOWED_READERS: readonly AllowedReader[] = [
  { file: 'src/adapter/agent-api-endpoint/task-rows-answer.ts', line: 'if (isDelayedOnly !== true || dayOf(document.scheduleData.project?.statusDate ?? null) !== null) return null', why: PRESENCE },
  { file: 'src/adapter/input-command-translator/annotation-grab.ts', line: 'const end = dayOf(box.lastDay)', why: WHOLE_DAY },
  { file: 'src/adapter/input-command-translator/annotation-grab.ts', line: 'const end = dayOf(box === undefined ? null : box.lastDay)', why: WHOLE_DAY },
  { file: 'src/adapter/input-command-translator/field-commit.ts', line: "const start = dayOf(settledText(fitSpanTextOf(commit, 'fitSpanStart', settings)))", why: WHOLE_DAY },
  { file: 'src/adapter/input-command-translator/field-commit.ts', line: "const finish = dayOf(settledText(fitSpanTextOf(commit, 'fitSpanFinish', settings)))", why: WHOLE_DAY },
  { file: 'src/adapter/input-command-translator/item-grab.ts', line: 'if (dayOf(task.start) === null || dayOf(task.finish) === null) return CONSUMED_ELSEWHERE', why: PRESENCE },
  { file: 'src/adapter/input-command-translator/item-grab.ts', line: 'if (task === null || dayOf(task.start) === null) return CONSUMED_ELSEWHERE', why: PRESENCE },
  { file: 'src/adapter/screen-renderer/document-settings-fields.ts', line: '.replace(SPAN_SLOTS.start, dateText(shown.start))', why: WHOLE_DAY },
  { file: 'src/adapter/screen-renderer/document-settings-fields.ts', line: '.replace(SPAN_SLOTS.finish, dateText(shown.finish))', why: WHOLE_DAY },
  { file: 'src/adapter/screen-renderer/notifications.ts', line: "own('startLine', { before: dateText(preview.currentStart), after: dateText(preview.typedStart) }),", why: DAY_KEY },
  { file: 'src/adapter/screen-renderer/notifications.ts', line: "...(preview.isNewStartNonWorking ? [own('holidayStartLine', { typed: dateText(preview.typedStart), start: dateText(preview.newStart) })] : []),", why: DAY_KEY },
  { file: 'src/adapter/screen-renderer/open-modals.ts', line: ".replace('{finish}', dateText(range.lastDay))", why: WHOLE_DAY },
  { file: 'src/entity/document-model/schedule/schedule-invariants.ts', line: 'const to = dayOf(box.lastDay)', why: WHOLE_DAY },
  { file: 'src/entity/document-model/schedule/schedule-search.ts', line: 'const finishDay = dayOf(highlight?.lastDay ?? null)', why: WHOLE_DAY },
  { file: 'src/entity/layout-engine/schedule-geometry/comment-box.ts', line: 'const day = dayOf(around.schedule.project?.startDate) ?? around.layout.firstLaidDay ?? null', why: PROJECT_START },
  { file: 'src/entity/layout-engine/schedule-geometry/highlight-box.ts', line: 'const toDay = dayOf(box.lastDay)', why: WHOLE_DAY },
  { file: 'src/entity/layout-engine/schedule-layout/time-axis.ts', line: 'const finish = dayOf(range.lastDay)', why: WHOLE_DAY },
  { file: 'src/framework/single-html-shell/document-open-flow.ts', line: 'const isUndiagnosable = report?.isScheduleFilteredByChecks === true && dayOf(document.scheduleData.project?.statusDate ?? null) === null', why: PRESENCE },
  { file: 'src/use-case/edit-document/edit-annotation.ts', line: 'const [first, last] = [dayOf(box.firstDay), dayOf(box.lastDay)]', why: WHOLE_DAY },
  { file: 'src/use-case/edit-document/edit-annotation.ts', line: 'if (data.project?.startDate !== undefined) return dayOf(data.project.startDate)', why: PROJECT_START },
  { file: 'src/use-case/edit-document/edit-project.ts', line: 'const statusDay = isCommandDateTime(project.statusDate) ? dayOf(project.statusDate) : null', why: DATE_FORM },
  { file: 'src/use-case/edit-document/whole-schedule-shift.ts', line: 'const newStart = isCommandDay(newStartDay) ? dayOf(newStartDay) : null', why: TYPED_DAY },
]

const SOURCE_ROOT = join(process.cwd(), 'src')
const READER_CALL = /\b(dayOf|dateText)\(([^()]|\(([^()]|\([^()]*\))*\))*\)/g
const SIDED_COLUMN = /finish|Finish|stop|statusDate|deadline|lastDay|start|Start|resume|Resume/

/** @purity non-pure */
function sourceFiles(directory: string): readonly string[] {
  return readdirSync(directory).flatMap((name) => {
    const path = join(directory, name)
    if (statSync(path).isDirectory()) return sourceFiles(path)
    return path.endsWith('.ts') ? [path] : []
  })
}

/** @purity non-pure */
function readersInSource(): readonly { readonly file: string; readonly line: string }[] {
  return sourceFiles(SOURCE_ROOT).flatMap((path) => {
    const file = relative(process.cwd(), path).replace(/\\/g, '/')
    return readFileSync(path, 'utf8').split('\n').flatMap((text) => {
      const trimmed = text.trim()
      if (trimmed.startsWith('//') || trimmed.startsWith('*') || trimmed.startsWith('export function')) return []
      const calls = [...trimmed.matchAll(READER_CALL)].map((hit) => hit[0])
      return calls.some((call) => SIDED_COLUMN.test(call.slice(call.indexOf('(')))) ? [{ file, line: trimmed }] : []
    })
  })
}

describe('Scenario: No source line reads the day of a finish-side column by its date text (IMPS-766, WT-5)', () => {
  const found = readersInSource()

  it('every hit is on the allowed list: the whole-day ranges, the checks that a value is present, the day keys, the typed days and the project start date', () => {
    const unlisted = found.filter((hit) => !ALLOWED_READERS.some((one) => one.file === hit.file && one.line === hit.line))
    expect(unlisted).toEqual([])
  })

  it('every line on the allowed list is still in the source, so the list cannot hold a stale pass', () => {
    const stale = ALLOWED_READERS.filter((one) => !found.some((hit) => hit.file === one.file && hit.line === one.line))
    expect(stale).toEqual([])
    expect(ALLOWED_READERS.filter((one) => !REASONS.includes(one.why))).toEqual([])
  })

  it('a new reader outside the list turns the test red', () => {
    const planted = 'const finish = dayOf(task.finish)'
    const hits = [...planted.matchAll(READER_CALL)].map((hit) => hit[0])
    expect(hits.some((call) => SIDED_COLUMN.test(call))).toBe(true)
    expect(ALLOWED_READERS.some((one) => one.line === planted)).toBe(false)
  })
})

// Why: the two halves of the diamond lie over two day columns; GRS counts the move from the milestone's own day.
describe('Scenario Outline: A milestone dragged into a day column lands on that day, whichever half of the diamond the person grabs (IMPS-1603)', () => {
  for (const kind of [NORMAL, MIDNIGHT]) {
    for (const half of ['left', 'right'] as const) {
      it(`defaultFinishTime ${kind.finishTime}, the ${half} half grabbed, let go in the column of 2027-01-08: the milestone's day is 2027-01-08`, () => {
        const built = stage(documentOf(kind))
        const grab = grabPointOnHalf(built, SHIP, half)
        built.drag(grab.x, grab.y, xOfDay(built.loop, ENTERED), grab.y)
        const ship = taskIn(built.loop.document(), SHIP)
        expect([ship.start, ship.finish]).toEqual([kind.typed, kind.typed])
        expect(shownDay(ship.start)).toBe(ENTERED)
        expect(daysAround(built, markerX(built, SHIP))).toEqual(edgeOfTyped(kind))
      })
    }
  }
})

// Why: R28: the delay diagnosis reads the status date on the finish side, as the hint and the search do (UC-006, FR-130).
const POUR = 6
const LATER = 7

/** @purity pure */
function diagnosedDocumentOf(kind: Kind): Document {
  return asDocument({
    tasks: [
      taskRow(DESIGN, { name: 'Design', start: `2027-01-04T${kind.startTime}`, finish: endOf(kind, '2027-01-06') }),
      taskRow(POUR, { name: 'Pour', start: `2027-01-04T${kind.startTime}`, finish: endOf(kind, '2027-01-07'), actualStart: `2027-01-04T${kind.startTime}` }),
      taskRow(LATER, { name: 'Later', start: `2027-01-11T${kind.startTime}`, finish: endOf(kind, '2027-01-13') }),
      taskRow(BUILD, { name: 'Build', start: `2027-01-04T${kind.startTime}`, finish: endOf(kind, '2027-01-14'), actualStart: `2027-01-04T${kind.startTime}` }),
    ],
    project: {
      startDate: `2027-01-01T${kind.startTime}`, defaultStartTime: kind.startTime, defaultFinishTime: kind.finishTime,
      statusDate: endOf(kind, ENTERED),
    },
    scheduleData: { scheduleDataTimeZone: { utcOffset: '+09:00' } },
    settings: { isTimeOfDayVisible: false, scrollPosition: JANUARY_SCROLL },
  })
}

/** @purity pure */
function diagnosedLateDays(document: Document): ReadonlyMap<number, number> {
  const report = diagnoseDelay(document, workingCalendarOf(document.scheduleData))
  if (!('delays' in report)) throw new Error('premise: the delay is diagnosed')
  return new Map(report.delays.map((one) => [one.taskUid, one.delayWorkingDays]))
}

// Spec: FR-130, UC-006, IMPS-766, WT-4
describe('Scenario: The delay diagnosis reads the status date as the tooltip and the delay search read it (R28)', () => {
  for (const kind of [NORMAL, MIDNIGHT_8]) {
    it(`defaultFinishTime ${kind.finishTime}, status date ${endOf(kind, ENTERED)}: the late tasks and their days are those the tooltip and the search give`, () => {
      const document = diagnosedDocumentOf(kind)
      const statusDay = finishSideDayOf(document.scheduleData.project?.statusDate, document.scheduleData.project ?? {})
      expect(statusDay === null ? null : dateTextOf(statusDay), 'premise: the status date is 2027-01-08').toBe(ENTERED)
      const hinted = new Map((document.scheduleData.tasks ?? []).flatMap((task) => {
        const days = lateWorkingDaysOf(task, document.scheduleData, statusDay)
        return days === null ? [] : [[task.uid, days] as const]
      }))
      expect([...hinted.keys()].sort(), 'premise: Design and Pour are late, Later and Build are not').toEqual([DESIGN, POUR])
      expect(diagnosedLateDays(document)).toEqual(hinted)
    })
  }

  it('the 17:00:00 document and the 00:00:00 document of the same day give the same diagnosis', () => {
    const strip = (document: Document): string => JSON.stringify(diagnoseDelay(document, workingCalendarOf(document.scheduleData)),
      (_key, value: unknown) => (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(value) ? 'date' : value))
    expect(strip(diagnosedDocumentOf(MIDNIGHT_8))).toBe(strip(diagnosedDocumentOf(NORMAL)))
  })
})

// Why: VS-5 moves the status date to the last actual day and keeps the held time (IMPS-680); a held 00:00:00 is 24:00,
// so the day moves to the day after (onDay), and the status date reads back as the actual day.
// Spec: VS-5, IMPS-680, IMPS-766
describe('Scenario: A fix that moves a held 00:00:00 status date writes the day after, so the status date reads back as the day asked (VS-5)', () => {
  for (const kind of [NORMAL, MIDNIGHT_8]) {
    it(`defaultFinishTime ${kind.finishTime}: the status date moves to the actual start 2027-01-07 and reads back as 2027-01-07`, () => {
      const document = asDocument({
        tasks: [taskRow(DESIGN, { name: 'Design', start: `2027-01-04T${kind.startTime}`, finish: endOf(kind, '2027-01-12'), actualStart: '2027-01-07T08:00:00' })],
        project: { startDate: `2027-01-01T${kind.startTime}`, defaultStartTime: kind.startTime, defaultFinishTime: kind.finishTime, statusDate: endOf(kind, '2027-01-05') },
        scheduleData: { scheduleDataTimeZone: { utcOffset: '+09:00' } },
      })
      const report = diagnoseDelay(document, workingCalendarOf(document.scheduleData))
      if (!('delays' in report)) throw new Error('premise: the delay is diagnosed')
      const rows = proposeDelayFixes(document as unknown as Parameters<typeof proposeDelayFixes>[0], report, [])
      const moved = [...JSON.stringify(rows).matchAll(/"statusDate":"([^"]+)"/g)].map((hit) => hit[1])
      expect(moved.length, 'premise: VS-5 proposes to move the status date').toBeGreaterThan(0)
      expect(new Set(moved)).toEqual(new Set([endOf(kind, '2027-01-07')]))
      expect(moved.map((one) => coveredDay(one))).toEqual(moved.map(() => '2027-01-07'))
    })
  }
})

// Spec: T-021b, T-022, IMPS-766, WT-5
describe('Scenario: The late check and the progress line read a held 00:00:00 as the day before (isDelayed, progressPointDayOf)', () => {
  const bareTask = (part: Record<string, unknown>): Task => taskRow(9, part) as unknown as Task
  const dayText = (day: ReturnType<typeof dayOf>): string | null => (day === null ? null : dateTextOf(day))
  for (const kind of [NORMAL, MIDNIGHT_8]) {
    it(`defaultFinishTime ${kind.finishTime}: a milestone on 2027-01-05 is late on 2027-01-06; a task in progress ending 2027-01-06 is late on 2027-01-07`, () => {
      const milestone = bareTask({ start: endOf(kind, '2027-01-05'), finish: endOf(kind, '2027-01-05'), milestone: true })
      const running = bareTask({ start: `2027-01-04T${kind.startTime}`, finish: endOf(kind, '2027-01-06'), actualStart: `2027-01-04T${kind.startTime}` })
      const day = (text: string): ReturnType<typeof dayOf> => finishSideDayOf(text, {})
      expect([isDelayed(milestone, day(endOf(kind, '2027-01-05'))), isDelayed(milestone, day(endOf(kind, '2027-01-06')))]).toEqual([false, true])
      expect([isDelayed(running, day(endOf(kind, '2027-01-06'))), isDelayed(running, day(endOf(kind, '2027-01-07')))]).toEqual([false, true])
    })

    it(`defaultFinishTime ${kind.finishTime}: the progress line of a task stopped on 2027-01-05 stands on 2027-01-06; a milestone not started on 2027-01-05 stands on its day`, () => {
      const stopped = bareTask({ start: `2027-01-04T${kind.startTime}`, finish: endOf(kind, '2027-01-12'), actualStart: `2027-01-04T${kind.startTime}`, actualStop: endOf(kind, '2027-01-05') })
      const milestone = bareTask({ start: endOf(kind, '2027-01-05'), finish: endOf(kind, '2027-01-05'), milestone: true })
      const statusDay = finishSideDayOf(endOf(kind, ENTERED), {})
      if (statusDay === null) throw new Error('premise: the status date reads')
      expect(dayText(progressPointDayOf(stopped, statusDay))).toBe('2027-01-06')
      expect(dayText(progressPointDayOf(milestone, statusDay))).toBe('2027-01-05')
    })
  }
})

const PAUSED = 10

/** @purity pure */
function pausedMilestoneDocument(resume: string): Document {
  return asDocument({
    tasks: [taskRow(PAUSED, { name: 'Paused', start: '2027-01-11T17:00:00', finish: '2027-01-11T17:00:00', milestone: true,
      actualStart: '2027-01-05T17:00:00', actualStop: '2027-01-06T17:00:00', plannedResume: resume, isSuspended: true })],
    project: { startDate: '2027-01-01T08:00:00', defaultStartTime: '08:00:00', defaultFinishTime: '17:00:00', statusDate: `${ENTERED}T17:00:00` },
    scheduleData: { scheduleDataTimeZone: { utcOffset: '+09:00' } },
    settings: { isTimeOfDayVisible: false, scrollPosition: JANUARY_SCROLL },
  })
}

// Spec: WT-5, IMPS-766, BD-1
describe('Scenario: A paused milestone reads its resume on the finish side (WT-5)', () => {
  const pausedTask = (part: Record<string, unknown>): Task => taskRow(9, { milestone: true, ...part }) as unknown as Task
  for (const kind of [NORMAL, MIDNIGHT_8]) {
    it(`defaultFinishTime ${kind.finishTime}: a milestone paused to resume on 2027-01-07 is late on 2027-01-08, and its progress point stands on 2027-01-07`, () => {
      const paused = pausedTask({ start: endOf(kind, '2027-01-11'), finish: endOf(kind, '2027-01-11'), actualStart: endOf(kind, '2027-01-05'),
        actualStop: endOf(kind, '2027-01-06'), plannedResume: endOf(kind, '2027-01-07'), isSuspended: true })
      const statusDay = finishSideDayOf(endOf(kind, ENTERED), {})
      if (statusDay === null) throw new Error('premise: the status date reads')
      expect(isDelayed(paused, statusDay)).toBe(true)
      const point = progressPointDayOf(paused, statusDay)
      expect(point === null ? null : dateTextOf(point)).toBe('2027-01-07')
    })
  }

  it('the estimated finish of a milestone resumed on 2027-01-12 is the same whether the resume is the day alone or the day at the finish time', () => {
    const estimateOf = (resume: string): string | undefined => {
      const document = pausedMilestoneDocument(resume)
      return estimatedFinishesOf(diagnoseDelay(document, workingCalendarOf(document.scheduleData))).get(PAUSED)
    }
    const atFinishTime = estimateOf('2027-01-12T17:00:00')
    expect(atFinishTime, 'premise: the milestone has an estimate').toBeDefined()
    expect(estimateOf('2027-01-12')).toBe(atFinishTime)
  })

})

const RESUMED_BAR = 11

// Why: resumeOf reads the resume through startColumnDayOf (task-figures.ts); a bar reads it on the start side, and a milestone,
// whose resume is a finish-side column (WT-5), draws no resume icon at all, so no drawing reads its resume on the start side.
// Spec: WT-5, IMPS-766, LF-13
describe('Scenario: The resume icon reads its day on the side of its task (WT-5)', () => {
  for (const kind of [NORMAL, MIDNIGHT]) {
    it(`defaultStartTime ${kind.startTime}: the resume icon of a bar resumed at ${kind.startTime} on 2027-01-07 stands at the left edge of 2027-01-07, and a paused milestone draws no resume icon`, () => {
      const built = stage(asDocument({
        tasks: [
          taskRow(RESUMED_BAR, { name: 'Resumed', start: `2027-01-04T${kind.startTime}`, finish: endOf(kind, '2027-01-12'),
            actualStart: `2027-01-04T${kind.startTime}`, actualStop: endOf(kind, '2027-01-05'), plannedResume: `2027-01-07T${kind.startTime}`, isSuspended: true }),
          taskRow(PAUSED, { name: 'Paused', start: endOf(kind, '2027-01-11'), finish: endOf(kind, '2027-01-11'), milestone: true,
            actualStart: endOf(kind, '2027-01-05'), actualStop: endOf(kind, '2027-01-06'), plannedResume: endOf(kind, '2027-01-07'), isSuspended: true }),
        ],
        project: { startDate: `2027-01-01T${kind.startTime}`, defaultStartTime: kind.startTime, defaultFinishTime: kind.finishTime, statusDate: endOf(kind, ENTERED) },
        scheduleData: { scheduleDataTimeZone: { utcOffset: '+09:00' } },
        settings: { isTimeOfDayVisible: false, scrollPosition: JANUARY_SCROLL },
      }))
      const stem = drawnTask(built.loop, RESUMED_BAR).resume?.arm[0]
      if (stem === undefined) throw new Error('premise: the resume icon of the bar is drawn')
      expect(daysAround(built, stem.x)).toEqual(['2027-01-06', '2027-01-07'])
      expect(drawnTask(built.loop, PAUSED).resume).toBeNull()
    })
  }
})

// Why: a release in the column of the press crosses no day, so the milestone keeps its day on either half (PE-6).
const STRAIGHT_DOWN_PX = 12

describe('Scenario Outline: A milestone dragged straight down keeps its day, whichever half of the diamond the person grabs (IMPS-1603, PE-6)', () => {
  for (const kind of [NORMAL, MIDNIGHT]) {
    for (const half of ['left', 'right'] as const) {
      it(`defaultFinishTime ${kind.finishTime}, the ${half} half grabbed, let go straight below in the same day column: the day stays 2027-01-05`, () => {
        const built = stage(documentOf(kind))
        const before = taskIn(built.loop.document(), SHIP)
        const grab = grabPointOnHalf(built, SHIP, half)
        expect(dayUnder(built.loop, grab.x), 'premise: the halves lie over two day columns')
          .toBe(half === (isMidnightKind(kind) ? 'right' : 'left') ? '2027-01-05' : isMidnightKind(kind) ? '2027-01-04' : '2027-01-06')
        built.drag(grab.x, grab.y, grab.x, grab.y + STRAIGHT_DOWN_PX)
        const ship = taskIn(built.loop.document(), SHIP)
        expect(shownDay(ship.start)).toBe('2027-01-05')
        expect([ship.start, ship.finish], 'GRS writes no new start or finish').toEqual([before.start, before.finish])
      })
    }
  }
})

// Why: in a normal document (finish 17:00:00) the finish-side day and the date text name the same day, so the
// readers answer as before; only the two writers CR-940 section 5 names write another value (BGQA124).
const NORMAL_DOCUMENT_BEFORE_AND_AFTER: readonly { readonly entry: string; readonly before: string; readonly after: string }[] = [
  { entry: 'W1 the finish of a task through the Properties Panel', before: '2027-01-08T17:00:00', after: '2027-01-08T17:00:00' },
  { entry: 'W2 a new task by a pull with IC-23', before: '2027-01-08T17:00:00', after: '2027-01-08T17:00:00' },
  { entry: 'W3 the finish edge let go', before: '2027-01-08T17:00:00', after: '2027-01-08T17:00:00' },
  { entry: 'W1 the actual finish through the Properties Panel', before: '2027-01-08T17:00:00', after: '2027-01-08T17:00:00' },
  { entry: 'W6 the dummy actual end let go', before: '2027-01-08T17:00:00', after: '2027-01-08T17:00:00' },
  { entry: 'W6 the dummy actual start let go', before: '2027-01-08T17:00:00', after: '2027-01-08T17:00:00' },
  { entry: 'W1 a milestone through the Properties Panel', before: '2027-01-08T17:00:00', after: '2027-01-08T17:00:00' },
  { entry: 'W1 the status date through the Properties Panel', before: '2027-01-08T17:00:00', after: '2027-01-08T17:00:00' },
  { entry: 'W9 the Status Line command', before: '2027-01-08T00:00:00', after: '2027-01-08T17:00:00' },
  { entry: 'W4 the left half of a milestone let go in 2027-01-08', before: '2027-01-09T17:00:00', after: '2027-01-08T17:00:00' },
  { entry: 'W4 the right half of a milestone let go in 2027-01-08', before: '2027-01-08T17:00:00', after: '2027-01-08T17:00:00' },
]

describe('Scenario: In a normal document only the Status Line command and the milestone grab write another day (CR-940 section 3)', () => {
  it('the values measured before CR-940 (BGQA124 probe) differ from the values after in exactly two entries', () => {
    const moved = NORMAL_DOCUMENT_BEFORE_AND_AFTER.filter((one) => one.before !== one.after).map((one) => one.entry)
    expect(moved).toEqual(['W9 the Status Line command', 'W4 the left half of a milestone let go in 2027-01-08'])
    expect(NORMAL_DOCUMENT_BEFORE_AND_AFTER.every((one) => one.after === NORMAL.written)).toBe(true)
  })

  it('every date-time the normal document holds reads the same day on the finish side and by its date text', () => {
    const tasks = documentOf(NORMAL).scheduleData.tasks ?? []
    const texts = tasks.flatMap((task) => [task.start, task.finish, task.actualStart, task.actualStop, task.actualFinish])
      .filter((text): text is string => typeof text === 'string')
    expect(texts.length).toBeGreaterThan(5)
    for (const text of texts) expect(coveredDay(text)).toBe(shownDay(text))
  })
})
