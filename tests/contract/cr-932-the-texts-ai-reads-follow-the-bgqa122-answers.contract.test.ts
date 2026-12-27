// CR-932 (BGQA122 Q8, Q11) and CR-930 4.1: the values and the texts the AI reads from importDocument and beginTaskActual.

import { afterEach, describe, expect, it, vi } from 'vitest'

import { agentApiMembers, type AgentApiWiring } from '../../src/adapter/agent-api-endpoint/agent-api-members'
import { installAgentApi } from '../../src/adapter/agent-api-endpoint/agent-api-endpoint'
import type { Document } from '../../src/entity/document-model/document/document'
import { convertedDateTimeOf, dayOf, type CalendarDay, type Task } from '../../src/entity/document-model/schedule/schedule'
import type { Project } from '../../src/entity/document-model/schedule/schedule'
import { textOfFinishSide, textOfStartSide } from '../../src/entity/document-model/schedule/working-calendar'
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
import { dayUnder, planBox } from '../unit/cr-430-stage'
import { asDocument, restoreAnimationFrames, stage, taskRow } from '../unit/cr-646-stage'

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
  const { actualStart: _a, actualFinish: _f, stop: _s, resume: _r, ...plan } = held as Task & Record<string, unknown>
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
    commands: [{ type: 'beginTaskActual', taskUid: 1, grabbedPoint: 'barDummyStart', releasedPlace: { start, finish }, snapMinutes: 30 }],
  } as never) as unknown as Applied
  await settle()
  return { answer, task: built.loop.document().scheduleData.tasks?.find((one) => one.uid === 1) }
}

describe('Scenario: an offset on releasedPlace is converted to the time zone of the document (CR-930 4.1, IMPS-764, IV-14)', () => {
  it('releasedPlace start "2027-01-04T09:00:00+05:30" and finish "2027-01-05T09:00:00.500Z" give actualStart "2027-01-04T12:30:00"', async () => {
    const { answer, task } = await begun('2027-01-04T09:00:00+05:30', '2027-01-05T09:00:00.500Z')
    expect(answer.refusal?.reason, 'the answer is not refused with unusableDate').not.toBe('unusableDate')
    expect(answer.isAccepted).toBe(true)
    expect(task?.actualStart).toBe('2027-01-04T12:30:00')
  })

  it.each([
    ['an offset', '2027-01-04T09:00:00+05:30'],
    ['Z', '2027-01-04T01:30:00Z'],
    ['fractional seconds', '2027-01-04T10:30:00.500'],
  ])('releasedPlace.start with %s (%s) lands where convertedDateTimeOf puts it', async (_what, start) => {
    const { answer, task } = await begun(start, start)
    expect(answer.isAccepted).toBe(true)
    expect(task?.actualStart).toBe(convertedDateTimeOf(start, JAPAN_MINUTES, JAPAN_MINUTES).text)
  })
})

const NO_FINISH_TIME = '00:00:00'
const DESIGN = 1

/** @purity pure */
function januaryDocument(parts: { readonly project?: Record<string, unknown>; readonly settings?: Record<string, unknown>; readonly zone?: string; readonly start: string; readonly finish: string }): Document {
  return asDocument({
    tasks: [taskRow(DESIGN, { name: 'Design', start: parts.start, finish: parts.finish })],
    project: { startDate: '2027-01-01T08:00:00', ...parts.project },
    scheduleData: { scheduleDataTimeZone: { utcOffset: parts.zone ?? '+09:00' } },
    settings: {
      isTimeOfDayVisible: false,
      scrollPosition: { type: 'fixed', leftEdgeDay: '2027-01-01', leftEdgeDayOffsetPercent: 0, topEdgeTaskGroupId: '64600000-0000-4000-8000-000000000001', topEdgeTaskGroupOffsetPercent: 0 },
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

describe('Scenario Outline: days GRS writes by the day do not move in a document whose default finish time is 00:00:00 (IMPS-909, OPQ-23)', () => {
  // Why: the field commit (status date, finish), the placing pull, the grab of an actual and a milestone all write the day
  // through these two writers (CR-932 section 5 #4); CR-932 changes neither.
  const THE_DAY = dayOf('2027-01-08') as CalendarDay
  const project = { defaultStartTime: '08:00:00', defaultFinishTime: NO_FINISH_TIME } as unknown as Project
  it.each([
    ['the finish of a task (Task.finish)', () => textOfFinishSide(THE_DAY, project)],
    ['the status date (Project.statusDate)', () => textOfFinishSide(THE_DAY, project)],
    ['the actual finish of a task (Task.actualFinish)', () => textOfFinishSide(THE_DAY, project)],
    ['a milestone (Task.start)', () => textOfStartSide(THE_DAY, project, true)],
    ['a milestone (Task.finish)', () => textOfFinishSide(THE_DAY, project)],
  ])('GRS writes %s as "2027-01-08T00:00:00", as before CR-932', (_what, written) => {
    expect(written()).toBe('2027-01-08T00:00:00')
  })
})

describe('Scenario: the day columns follow the schedule data time zone while the time of day is hidden (IMPS-734, BGQA122 Q7 #5)', () => {
  it('the Plan Bar stands from the column of 2027-01-04 to the column of 2027-01-08 under a UTC-08:00 display base', () => {
    const days = drawnDays(januaryDocument({
      settings: { viewTimeZone: { type: 'fixed', utcOffset: '-08:00' } },
      start: '2027-01-04T08:00:00',
      finish: '2027-01-08T17:00:00',
    }))
    expect(days).toEqual({ first: '2027-01-04', last: '2027-01-08', after: '2027-01-09' })
  })
})
