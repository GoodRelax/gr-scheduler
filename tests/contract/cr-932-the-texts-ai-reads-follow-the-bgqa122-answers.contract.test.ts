// File: cr-932-the-texts-ai-reads-follow-the-bgqa122-answers.contract.test: CR-932 (BGQA122 Q8, Q11) and CR-930 4.1: the values and the texts the AI reads from importDocument and setTaskProgressStatus.

import { afterEach, describe, expect, it, vi } from 'vitest'

import { agentApiMembers, type AgentApiWiring } from '../../src/adapter/agent-api-endpoint/agent-api-members'
import { installAgentApi } from '../../src/adapter/agent-api-endpoint/agent-api-endpoint'
import type { Document } from '../../src/entity/document-model/document/document'
import { convertedDateTimeOf, type Task } from '../../src/entity/document-model/schedule/schedule'
import { emptySelection } from '../../src/entity/document-model/selection/selection'
import { SETTINGS_CONSTANTS } from '../../src/entity/document-model/document-settings/document-settings'
import { commandFromFieldCommit, type InputContext } from '../../src/adapter/input-command-translator/input-command-translator'
import type { FieldCommit } from '../../src/adapter/screen-renderer/screen-renderer'
import { rulerSvg } from '../../src/adapter/svg-renderer/schedule-grid'
import { dataRegionOf } from '../../src/adapter/svg-renderer/svg-renderer'
import { emptyScreenSession } from '../../src/use-case/advance-screen-session/advance-screen-session'
import { editDocument, type SettingsLimits } from '../../src/use-case/edit-document/edit-document'
import type * as ValidateModule from '../../src/use-case/validate-imported-document/validate-imported-document'
import {
  HERE_TASK_GROUP,
  OPEN_CHOOSER,
  TEMPLATE_TEXT,
  jsonBytes,
  oneTaskGroupDocument,
  settle,
  shellStage,
  there,
  type ShellStage,
} from './cr-610-file-flow-stage'
import { pointAnswering, scanGrabAreas } from '../unit/cr-430-bench'
import { actualBox, dayUnder, drawnTask, frameOf, planBox, xOfDay } from '../unit/cr-430-stage'
import { asDocument, restoreAnimationFrames, stage, taskRow, type Stage } from '../unit/cr-646-stage'

const standIn = vi.hoisted(() => ({ breaksBeforeQuestion: false, breaks: 0 }))

vi.mock('../../src/use-case/validate-imported-document/validate-imported-document', async (importOriginal) => {
  const actual = await importOriginal<typeof ValidateModule>()
  return {
    ...actual,
    validateImportedDocument: (...args: Parameters<typeof actual.validateImportedDocument>) => {
      if (standIn.breaksBeforeQuestion) {
        standIn.breaks += 1
        throw new Error('the stand-in of CR-932 broke the take-in before the question')
      }
      return actual.validateImportedDocument(...args)
    },
  }
})

afterEach(() => {
  restoreAnimationFrames()
  standIn.breaksBeforeQuestion = false
  standIn.breaks = 0
})

const SCHEMA_VERSION = (JSON.parse(TEMPLATE_TEXT) as { grsJsonVersion: string }).grsJsonVersion

// Why: the words of AV-4 and OP-20 the AI reads (CR-932 section 1.4, BGQA122 Q8).
// Spec: AV-4, OP-20
const BROKE_MESSAGE =
  'GRS did not apply the import: the import broke partway for an unexpected reason, and the import changed nothing in the document'
// Why: the canceled words stay apart from the broke ones (CR-930 section 4.2).
// Spec: AV-4
const NOT_TAKEN_MESSAGE = 'GRS did not apply the import: the person canceled the import, an open was in progress, or GRS held the import'

type Refused = { readonly reason: string; readonly message: string; readonly cause?: string; readonly documentFaults?: readonly unknown[] }
type AgentAnswer = {
  readonly isAccepted: boolean
  readonly pendingQuestion?: string
  readonly stamp?: unknown
  readonly refusal?: Refused
}

/** @purity non-pure */
function agentOn(built: ShellStage) {
  const api = installAgentApi({ ...built.loop.agentApiSeams(), writerName: 'cr-932-agent', schemaVersion: SCHEMA_VERSION } as never)
  const handOver = async (): Promise<AgentAnswer> => {
    const asked = api.importDocument({ grsJsonText: new TextDecoder().decode(jsonBytes(there())) } as never)
    await settle()
    return (await asked) as AgentAnswer
  }
  return { api, handOver }
}

// Why: a road the test drives, through the seams of the shell, so only the take-in differs.
/** @purity non-pure */
function apiWithRoad(built: ShellStage, takeInDocument: AgentApiWiring['takeInDocument']) {
  const seams = built.loop.agentApiSeams() as unknown as AgentApiWiring
  return agentApiMembers({ ...seams, takeInDocument, writerName: 'cr-932-agent', schemaVersion: SCHEMA_VERSION } as AgentApiWiring)
}

describe('Scenario: importDocument names the Open As Dialog question by openAsQuestion (AV-15, BGQA122 Q11)', () => {
  it('GRS answers { isAccepted: true, pendingQuestion: "openAsQuestion", stamp } without waiting for the person', async () => {
    const built = await shellStage()
    const { api, handOver } = agentOn(built)
    const stampBefore = api.readStamp()
    const answer = await handOver()
    await built.repaint()
    expect((built.last().openModal as { surface?: string } | null)?.surface, 'premise: the Open As Dialog stands').toBe(OPEN_CHOOSER())
    expect(answer).toEqual({ isAccepted: true, pendingQuestion: 'openAsQuestion', stamp: stampBefore })
    expect(JSON.stringify(answer), 'no answer of importDocument holds the value "U-61"').not.toContain('U-61')
  })
})

describe('Scenario: an import that breaks before GRS asks the person tells the AI so (AV-4, OP-20, BGQA122 Q8)', () => {
  it('GRS answers a refusal with reason "importNotApplied", no cause, and the broke message', async () => {
    const built = await shellStage()
    const before = built.loop.document()
    const { handOver } = agentOn(built)
    standIn.breaksBeforeQuestion = true
    const answer = await handOver()
    expect(standIn.breaks, 'premise: the stand-in broke the take-in').toBe(1)
    expect(answer.isAccepted).toBe(false)
    expect(answer.pendingQuestion).toBeUndefined()
    expect(answer.refusal?.reason).toBe('importNotApplied')
    expect(answer.refusal?.cause).toBeUndefined()
    expect(answer.refusal?.message).toBe(BROKE_MESSAGE)
    expect(built.loop.document(), 'the import changed nothing in the document').toBe(before)
  })
})

describe('Scenario: a canceled import keeps the other message (AV-4, BGQA122 Q8)', () => {
  it('the person cancels before GRS answers the AI: reason "importNotApplied", no cause, the canceled message', async () => {
    const built = await shellStage()
    const api = apiWithRoad(built, async () => false)
    const answer = (await api.importDocument({ grsJsonText: new TextDecoder().decode(jsonBytes(there())) } as never)) as AgentAnswer
    expect(answer.isAccepted).toBe(false)
    expect(answer.refusal?.reason).toBe('importNotApplied')
    expect(answer.refusal?.cause).toBeUndefined()
    expect(answer.refusal?.message).toBe(NOT_TAKEN_MESSAGE)
  })

  it('an open in progress turns the handed document away with the same canceled message', async () => {
    const built = await shellStage()
    await built.open(built.file('theirs.json', jsonBytes(there())))
    expect((built.last().openModal as { surface?: string } | null)?.surface, 'premise: an open is in progress').toBe(OPEN_CHOOSER())
    const { handOver } = agentOn(built)
    const answer = await handOver()
    expect(answer.isAccepted).toBe(false)
    expect(answer.refusal?.reason).toBe('importNotApplied')
    expect(answer.refusal?.cause).toBeUndefined()
    expect(answer.refusal?.message).toBe(NOT_TAKEN_MESSAGE)
  })
})

describe('the import check refusing the document keeps its own reason and words (AV-4)', () => {
  it('a road that refuses with check findings answers documentInvalid, never importNotApplied', async () => {
    const built = await shellStage()
    const finding = { rule: 'IV-14', what: 'a stand-in finding' }
    const api = apiWithRoad(built, async () => ({ applied: false, refusals: [finding as never] }))
    const answer = (await api.importDocument({ grsJsonText: new TextDecoder().decode(jsonBytes(there())) } as never)) as AgentAnswer
    expect(answer.isAccepted).toBe(false)
    expect(answer.refusal?.reason).toBe('documentInvalid')
    expect(answer.refusal?.message).toBe('the import check refused the document')
    expect(answer.refusal?.documentFaults).toHaveLength(1)
  })
})

const JAPAN_MINUTES = 9 * 60

/** @purity pure */
function japanWithTimeShown(): Document {
  const base = oneTaskGroupDocument('Japan plan', HERE_TASK_GROUP, 1)
  const held = (base.scheduleData.tasks ?? [])[0] as Task
  const { actualStart: _a, actualFinish: _f, actualStop: _s, plannedResume: _r, ...plan } = held as Task & Record<string, unknown>
  const task = { ...plan, uid: 1, name: 'Fix', start: '2027-01-04T08:00:00', finish: '2027-01-08T17:00:00' } as Task
  return {
    ...base,
    documentSettings: { ...base.documentSettings, isTimeOfDayVisible: true },
    scheduleData: { ...base.scheduleData, scheduleDataTimeZone: { utcOffset: '+09:00' }, tasks: [task] },
  } as Document
}

type Applied = { readonly isAccepted: boolean; readonly refusal?: { readonly reason: string } }

/** @purity non-pure */
async function begun(start: string, finish: string): Promise<{ readonly answer: Applied; readonly task: Task | undefined }> {
  const built = await shellStage({ document: japanWithTimeShown() })
  const api = installAgentApi({ ...built.loop.agentApiSeams(), writerName: 'cr-932-agent', schemaVersion: SCHEMA_VERSION } as never)
  const answer = api.applyCommands({
    expectedStamp: api.readStamp(),
    commands: [{ type: 'setTaskProgressStatus', taskUid: 1, progressStatus: 'inProgress', actualStart: start, actualStop: finish }],
  } as never) as unknown as Applied
  await settle()
  return { answer, task: built.loop.document().scheduleData.tasks?.find((one) => one.uid === 1) }
}

// Why: CR-949 took beginTaskActual and its releasedPlace off the AI's commands (SCN-330); setTaskProgressStatus carries the dates now.
describe('Scenario: an offset on a setTaskProgressStatus date is converted to the time zone of the document (CR-930 4.1, IMPS-764, IV-14)', () => {
  it('actualStart "2027-01-04T09:00:00+05:30" and actualStop "2027-01-05T09:00:00.500Z" give actualStart "2027-01-04T12:30:00"', async () => {
    const { answer, task } = await begun('2027-01-04T09:00:00+05:30', '2027-01-05T09:00:00.500Z')
    expect(answer.refusal?.reason, 'the answer is not refused with unusableDate').not.toBe('unusableDate')
    expect(answer.isAccepted).toBe(true)
    expect(task?.actualStart).toBe('2027-01-04T12:30:00')
  })

  it.each([
    ['an offset', '2027-01-04T09:00:00+05:30'],
    ['Z', '2027-01-04T01:30:00Z'],
    ['fractional seconds', '2027-01-04T10:30:00.500'],
  ])('actualStart with %s (%s) lands where convertedDateTimeOf puts it', async (_what, start) => {
    const { answer, task } = await begun(start, start)
    expect(answer.isAccepted).toBe(true)
    expect(task?.actualStart).toBe(convertedDateTimeOf(start, JAPAN_MINUTES, JAPAN_MINUTES).text)
  })
})

const NO_FINISH_TIME = '00:00:00'
const JANUARY_SCROLL = {
  type: 'fixed', leftEdgeDay: '2027-01-01', leftEdgeDayOffsetPercent: 0, topEdgeTaskGroupId: '64600000-0000-4000-8000-000000000001', topEdgeTaskGroupOffsetPercent: 0,
} as const
const DESIGN = 1

/** @purity pure */
function januaryDocument(parts: { readonly project?: Record<string, unknown>; readonly settings?: Record<string, unknown>; readonly zone?: string; readonly start: string; readonly finish: string }): Document {
  return asDocument({
    tasks: [taskRow(DESIGN, { name: 'Design', start: parts.start, finish: parts.finish })],
    project: { startDate: '2027-01-01T08:00:00', ...parts.project },
    scheduleData: { scheduleDataTimeZone: { utcOffset: parts.zone ?? '+09:00' } },
    settings: {
      isTimeOfDayVisible: false,
      scrollPosition: JANUARY_SCROLL,
      ...parts.settings,
    },
  })
}

/** @purity non-pure */
function drawnDays(document: Document): { readonly first: string; readonly last: string; readonly after: string } {
  const built = stage(document)
  const box = planBox(built.loop, DESIGN)
  return { first: dayUnder(built.loop, box.x0 + 0.5), last: dayUnder(built.loop, box.x1 - 0.5), after: dayUnder(built.loop, box.x1 + 0.5) }
}

describe('Scenario: a task finish the AI writes as next-day 00:00:00 ends at the end of the last day (IMPS-909, IMPS-766, BGQA122 Q7 #1)', () => {
  it('the Plan Bar of "Design" from 2027-01-04T00:00:00 to 2027-01-09T00:00:00 ends at the end of 2027-01-08', () => {
    const days = drawnDays(januaryDocument({
      project: { defaultStartTime: NO_FINISH_TIME, defaultFinishTime: NO_FINISH_TIME },
      start: '2027-01-04T00:00:00',
      finish: '2027-01-09T00:00:00',
    }))
    expect(days).toEqual({ first: '2027-01-04', last: '2027-01-08', after: '2027-01-09' })
  })
})

// Why: the entries CR-932 section 5 #4 names: the field commit, the placing pull, the milestone grab and the dummy actual grab.
// Why: CR-958 (BGQA124 question 11 = a, MS Project): a typed day is that day at 00:00:00 (IMPS-909); only a finish let go on a day is the
// day's end, the next day's 00:00:00.
const ENTERED_DAY = '2027-01-08'
const DESIGN_UID = 1
const BUILD_UID = 2
const SHIP_UID = 3
const LIMITS: SettingsLimits = { zoomMin: 0.02, zoomMax: 64, taskGroupLanesWidthWithoutTaskGroupPanel: 982 }

/** @purity pure */
function midnightDocument(): Document {
  return asDocument({
    tasks: [
      taskRow(DESIGN_UID, { name: 'Design', start: '2027-01-04T00:00:00', finish: '2027-01-06T00:00:00' }),
      taskRow(BUILD_UID, { name: 'Build', start: '2027-01-04T00:00:00', finish: '2027-01-12T00:00:00', actualStart: '2027-01-04T00:00:00', actualStop: '2027-01-05T00:00:00' }),
      taskRow(SHIP_UID, { name: 'Ship', start: '2027-01-05T00:00:00', finish: '2027-01-05T00:00:00', milestone: true }),
    ],
    project: { startDate: '2027-01-01T00:00:00', defaultStartTime: NO_FINISH_TIME, defaultFinishTime: NO_FINISH_TIME, statusDate: '2027-01-05T00:00:00' },
    scheduleData: { scheduleDataTimeZone: { utcOffset: '+09:00' } },
    settings: { isTimeOfDayVisible: false, scrollPosition: JANUARY_SCROLL },
  })
}

/** @purity non-pure */
function typedInto(holder: 'task' | 'project', uid: number, column: string): Document {
  const built = stage(midnightDocument())
  const values = built.loop.current()
  if (values === null) throw new Error('the loop has run no frame')
  const context = {
    document: built.loop.document(), layout: values.layout, geometry: values.geometry, regions: values.regions,
    screen: emptyScreenSession.screen, selection: emptySelection(), zoomStep: 3, pressed: null, isTextEntryUnsettled: false,
    isSurfaceStanding: false, dualCursorFollowing: null, today: '2027-01-02T00:00:00',
    newTaskGroupId: 'task-group-minted-outside', newCommentBoxId: 'comment-box-minted-outside', newHighlightBoxId: 'highlight-box-minted-outside',
  } as unknown as InputContext
  const commit = { row: 'cr-932', key: { holder, uid, column }, text: ENTERED_DAY } as unknown as FieldCommit
  const commands = commandFromFieldCommit(commit, context)
  expect(commands.length, 'premise: the typed day became a command').toBeGreaterThan(0)
  return commands.reduce<Document>((document, command) => {
    const result = editDocument(document, command, LIMITS, 'Task group')
    if (!result.ok) throw new Error(`the typed day was refused: ${JSON.stringify(result.refusals)}`)
    return result.document
  }, built.loop.document())
}

/** @purity non-pure */
function grabbedTo(uid: number, grabArea: string): Stage {
  const built = stage(midnightDocument())
  const frame = frameOf(built.loop)
  const from = pointAnswering(scanGrabAreas(frame.geometry, uid, frame.taskGroupLanes), grabArea)
  // Why: the second half of the column, where the finish edge writes the day's end (IMPS-2361).
  built.drag(from.x, from.y, xOfDay(built.loop, ENTERED_DAY) + frame.pxPerDay / 4, from.y)
  return built
}

/** @purity pure */
function markerTipX(built: Stage, uid: number): number | undefined {
  const figure = drawnTask(built.loop, uid).milestoneFigure
  return figure !== null && 'points' in figure ? figure.points[0]?.x : undefined
}

const taskIn = (document: Document, uid: number): Task | undefined => document.scheduleData.tasks?.find((one) => one.uid === uid)

/** @purity pure */
function daysOfBox(built: Stage, box: { readonly x0: number; readonly x1: number }): readonly string[] {
  return [dayUnder(built.loop, box.x0 + 0.5), dayUnder(built.loop, box.x1 - 0.5)]
}

// Spec: IMPS-909, IMPS-766, WT-2, WT-4, WT-5, IMPS-1603
describe('Scenario Outline: a day typed is that day at 00:00:00 and a finish let go on a day is the end of the day, in a document whose default finish time is 00:00:00 (IMPS-909, CR-958)', () => {
  it('the finish of a task typed in the Properties Panel: Task.finish "2027-01-08T00:00:00", the Plan Bar ends on 2027-01-07', () => {
    const after = typedInto('task', DESIGN_UID, 'finish')
    expect(taskIn(after, DESIGN_UID)?.finish).toBe('2027-01-08T00:00:00')
    const drawn = stage(after)
    expect(daysOfBox(drawn, planBox(drawn.loop, DESIGN_UID))).toEqual(['2027-01-04', '2027-01-07'])
  })

  it('the status date typed in the Properties Panel: Project.statusDate "2027-01-08T00:00:00", the Status Line stands at the left edge of 2027-01-08', () => {
    const after = typedInto('project', 0, 'statusDate')
    expect(after.scheduleData.project?.statusDate).toBe('2027-01-08T00:00:00')
    const drawn = stage(after)
    const line = frameOf(drawn.loop).geometry.statusLine
    if (line === null) throw new Error('premise: the Status Line is drawn')
    expect([dayUnder(drawn.loop, line.x - 0.5), dayUnder(drawn.loop, line.x + 0.5)]).toEqual(['2027-01-07', '2027-01-08'])
  })

  it('the actual finish typed in the Properties Panel: Task.actualFinish "2027-01-08T00:00:00", the Actual Bar ends on 2027-01-07', () => {
    const after = typedInto('task', BUILD_UID, 'actualFinish')
    expect(taskIn(after, BUILD_UID)?.actualFinish).toBe('2027-01-08T00:00:00')
    const drawn = stage(after)
    expect(daysOfBox(drawn, actualBox(drawn.loop, BUILD_UID))).toEqual(['2027-01-04', '2027-01-07'])
  })

  it('a milestone day typed in the Properties Panel: Task.start and Task.finish "2027-01-08T00:00:00", the marker stands at the left edge of 2027-01-08', () => {
    const after = typedInto('task', SHIP_UID, 'start')
    expect([taskIn(after, SHIP_UID)?.start, taskIn(after, SHIP_UID)?.finish]).toEqual(['2027-01-08T00:00:00', '2027-01-08T00:00:00'])
    const drawn = stage(after)
    const tip = markerTipX(drawn, SHIP_UID)
    if (tip === undefined) throw new Error('premise: the milestone marker is drawn')
    expect([dayUnder(drawn.loop, tip - 0.5), dayUnder(drawn.loop, tip + 0.5)]).toEqual(['2027-01-07', '2027-01-08'])
  })

  it('a task placed by a pull from 2027-01-07 to 2027-01-08 (place-task): Task.finish "2027-01-09T00:00:00", the Plan Bar ends on 2027-01-08', () => {
    const built = stage(midnightDocument())
    const lane = planBox(built.loop, DESIGN_UID)
    const y = (lane.y0 + lane.y1) / 2
    built.pressEntry('Command Palette', 'IC-23')
    built.drag(xOfDay(built.loop, '2027-01-07'), y, xOfDay(built.loop, ENTERED_DAY), y)
    const made = (built.loop.document().scheduleData.tasks ?? []).filter((one) => (one.uid ?? 0) > SHIP_UID)
    expect(made.map((one) => [one.start, one.finish])).toEqual([['2027-01-07T00:00:00', '2027-01-09T00:00:00']])
    expect(daysOfBox(built, planBox(built.loop, made[0]?.uid ?? 0))).toEqual(['2027-01-07', '2027-01-08'])
  })

  it('the dummy actual end let go on 2027-01-08 (GA-6): stop "2027-01-09T00:00:00", the Actual Bar ends on 2027-01-08', () => {
    const built = grabbedTo(DESIGN_UID, 'GA-6')
    expect(taskIn(built.loop.document(), DESIGN_UID)?.actualStop).toBe('2027-01-09T00:00:00')
    expect(daysOfBox(built, actualBox(built.loop, DESIGN_UID))).toEqual(['2027-01-04', '2027-01-08'])
  })

  it('the dummy actual start let go on 2027-01-08 (GA-5, task-plan-actual): actualStart "2027-01-08T00:00:00" and stop "2027-01-09T00:00:00", the Actual Bar stands on 2027-01-08 alone', () => {
    const built = grabbedTo(DESIGN_UID, 'GA-5')
    const task = taskIn(built.loop.document(), DESIGN_UID)
    expect([task?.actualStart, task?.actualStop]).toEqual(['2027-01-08T00:00:00', '2027-01-09T00:00:00'])
    expect(daysOfBox(built, actualBox(built.loop, DESIGN_UID))).toEqual(['2027-01-08', '2027-01-08'])
  })

  it('a milestone let go on the column of 2027-01-08 (GA-15, item-grab, IMPS-1601): Task.start "2027-01-08T00:00:00", the marker stands at the left edge of 2027-01-08', () => {
    const built = grabbedTo(SHIP_UID, 'GA-15')
    const tip = markerTipX(built, SHIP_UID)
    if (tip === undefined) throw new Error('premise: the milestone marker is drawn')
    expect([dayUnder(built.loop, tip - 0.5), dayUnder(built.loop, tip + 0.5)]).toEqual(['2027-01-07', '2027-01-08'])
    expect(taskIn(built.loop.document(), SHIP_UID)?.start).toBe('2027-01-08T00:00:00')
  })
})

/** @purity pure */
function weekLabelX(marks: readonly string[], text: string): number {
  const found = marks.find((one) => one.includes('data-figure="ruler-week-label-') && one.includes(`>${text}</text>`))
  const x = found?.match(/ x="([^"]+)"/)?.[1]
  if (x === undefined) throw new Error(`the date ruler names no week starting on day ${text}`)
  return Number(x)
}

/** @purity non-pure */
function rulerAndBar(isTimeOfDayVisible: boolean) {
  const built = stage(januaryDocument({
    settings: { isTimeOfDayVisible, viewTimeZone: { type: 'fixed', utcOffset: '-08:00' } },
    start: '2027-01-04T08:00:00',
    finish: '2027-01-08T17:00:00',
  }))
  const values = built.loop.current()
  if (values === null) throw new Error('the loop has run no frame')
  const document = built.loop.document()
  const marks = rulerSvg(
    values.layout, { ...SETTINGS_CONSTANTS, ...document.documentSettings } as never, values.regions.timeRuler, 1,
    '#ffffff', '#000000', '#888888', ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'], dataRegionOf(document.scheduleData),
  )
  const monday = weekLabelX(marks, '4')
  const dayWidth = (weekLabelX(marks, '11') - monday) / 7
  return { bar: planBox(built.loop, DESIGN), monday, dayWidth }
}

describe('Scenario: the day columns follow the schedule data time zone while the time of day is hidden (IMPS-734, BGQA122 Q7 #5)', () => {
  it('the Plan Bar fills the columns of 2027-01-04 to 2027-01-08 that the date ruler names in UTC+09:00, under a UTC-08:00 display base', () => {
    const { bar, monday, dayWidth } = rulerAndBar(false)
    expect(bar.x0, 'the ruler names 2027-01-04 at the start of the Plan Bar').toBeCloseTo(monday, 3)
    expect(bar.x1, 'the Plan Bar ends where the ruler starts 2027-01-09').toBeCloseTo(monday + 5 * dayWidth, 3)
  })

  it('with the time of day shown, the ruler names the days of the UTC-08:00 display base instead, so neither edge meets a named day', () => {
    const { bar, monday, dayWidth } = rulerAndBar(true)
    expect(Math.abs(bar.x0 - monday)).toBeGreaterThan(1)
    expect(Math.abs(bar.x1 - (monday + 5 * dayWidth))).toBeGreaterThan(1)
  })
})
