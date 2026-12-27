// File: t-332-search-hit-jump.test: UF-228 spec-only tests: the search-hit jump of table T-332 -- landing view writes, the jump from a cell, the AM-16 landing.

import { describe, expect, it } from 'vitest'

import type { InputAction, TranslatedInput } from '../../src/adapter/input-command-translator/input-command-translator'
import type { DelayDiagnosisReportWindow } from '../../src/adapter/screen-renderer/screen-renderer'
import type { Document } from '../../src/entity/document-model/document/document'
import { emptySelection, selectionWith } from '../../src/entity/document-model/selection/selection'
import { geometryFromLayout } from '../../src/entity/layout-engine/schedule-geometry/schedule-geometry'
import { layoutFromSchedule, taskPlacement } from '../../src/entity/layout-engine/schedule-layout/schedule-layout'
import { regionsFromScreen } from '../../src/entity/layout-engine/screen-regions/screen-regions'
import type { DocumentCommand } from '../../src/use-case/apply-document-change/apply-document-change'
import { editAnnotation } from '../../src/use-case/edit-document/edit-annotation'
import type { FrameLoopHands, FrameValues } from '../../src/framework/single-html-shell/frame-loop'
import { actionWithJumpViews, jumpToSearchHit, landingAgentHolder } from '../../src/framework/single-html-shell/search-hit-jump'
import {
  emptySelectionValues,
  stepSelectionValues,
  type SelectionValues,
  type SelectionValuesEvent,
} from '../../src/use-case/advance-screen-session/selection-values'
import { sceneOf, scheduleOf, taskOf, type Loose, type SceneSpec } from './cr-631-scene'

type Settings = Parameters<typeof layoutFromSchedule>[1]
type Environment = Parameters<typeof regionsFromScreen>[0]
type Cell = NonNullable<Parameters<typeof jumpToSearchHit>[1]>
type ShownTasks = NonNullable<Parameters<typeof landingAgentHolder>[0]>

const ENVIRONMENT = { width: 1600, height: 700, appHeaderHeight: 56, scrollbarThickness: 8, propertiesPanelWidthPx: 0 }

const DRAWN_UID = 1
const DEEP_UID = 2
const SIDE_UID = 3
const NOTE_ID = 'note-1'

// Why: 'low' sits two deep under 'top'; 'side' is a sibling of 'mid', so SJ-2 has an ancestor and a sibling to leave alone.
const SPEC: SceneSpec = {
  groups: [
    ['top', null],
    ['mid', 'top'],
    ['low', 'mid'],
    ['side', 'top'],
  ],
  tasks: [
    [taskOf(DRAWN_UID, 0, 5, null), 'top'],
    [taskOf(DEEP_UID, 6, 9, null), 'low'],
    [taskOf(SIDE_UID, 2, 4, null), 'side'],
  ],
}

interface Built {
  readonly document: Document
  readonly frame: FrameValues
}

const NOTE_PLACE = { type: 'freePoint', dateTime: '2026-02-05T00:00:00', taskGroupId: 'side', taskGroupTopOffsetPercent: 50 } as const

const built = (showModes: Readonly<Record<string, string>> = {}): Built => {
  const scene = sceneOf(null, emptySelection(), false, SPEC)
  const settings = scene.settings
  const base = scheduleOf(SPEC) as unknown as Loose
  const taskGroups = (base['taskGroups'] as readonly Loose[]).map((group) => {
    const mode = showModes[group['id'] as string]
    return mode === undefined ? group : { ...group, showMode: mode }
  })
  const bare = { ...(scene.context.document as unknown as Loose), scheduleData: { ...base, taskGroups } } as unknown as Document
  const noted = editAnnotation(bare, { type: 'createCommentBox', commentBoxId: NOTE_ID, leaderTarget: NOTE_PLACE })
  if (!noted.ok) throw new Error(`comment box refused: ${JSON.stringify(noted.refusals)}`)
  const document = noted.document
  const schedule = document.scheduleData as unknown as Parameters<typeof layoutFromSchedule>[0]
  const regions = regionsFromScreen(ENVIRONMENT as unknown as Environment, settings as unknown as Settings, 0)
  const layout = layoutFromSchedule(schedule, settings as unknown as Settings, regions)
  const geometry = geometryFromLayout(schedule, settings as unknown as Settings, layout, regions, emptySelection(), null)
  const frame = {
    regions,
    layout,
    geometry,
    settingsMeasuredWith: settings,
    isPictureAtStoredZoom: true,
    unstoredZoom: null,
  } as unknown as FrameValues
  return { document, frame }
}

interface Recorded {
  readonly hands: FrameLoopHands
  readonly sent: Loose[]
  readonly written: (readonly DocumentCommand[])[]
  readonly notifications: [string, number | null][]
}

const recordingHands = (document: Document): Recorded => {
  const sent: Loose[] = []
  const written: (readonly DocumentCommand[])[] = []
  const notifications: [string, number | null][] = []
  const hands = {
    sendToSession: (event: Loose) => void sent.push(event),
    readHeld: () => ({ document, history: {} }),
    writeDocument: (commands: readonly DocumentCommand[]) => void written.push(commands),
    raiseNotification: (reason: string, affected: number | null) => void notifications.push([reason, affected]),
  } as unknown as FrameLoopHands
  return { hands, sent, written, notifications }
}

interface ReportSpy {
  readonly report: Parameters<typeof jumpToSearchHit>[3]
  readonly viewAsks: number[]
  readonly entries: [string, string | null][]
  readonly owed: [Cell, boolean][]
  readonly opened: string[]
}

const VIEW_WRITE = { type: 'editDocumentSettings', set: { tableWindows: {} } } as unknown as DocumentCommand

const reportSpy = (shown: 'normal' | 'maximized' | null, views: readonly DocumentCommand[] = []): ReportSpy => {
  const viewAsks: number[] = []
  const entries: [string, string | null][] = []
  const owed: [Cell, boolean][] = []
  const opened: string[] = []
  const window = shown === null ? null : ({ shown } as unknown as DelayDiagnosisReportWindow)
  const report = {
    windows: { report: () => window },
    jumpViewWrites: (uid: number) => (viewAsks.push(uid), views),
    answerReportEntry: (entry: string, filterColumn: string | null) => (entries.push([entry, filterColumn]), true),
    oweLanding: (target: Cell, isPlacedAgain: boolean) => void owed.push([target, isPlacedAgain]),
    openPropertyRow: (row: string) => void opened.push(row),
  } as unknown as Parameters<typeof jumpToSearchHit>[3]
  return { report, viewAsks, entries, owed, opened }
}

const showModeWritesIn = (commands: readonly DocumentCommand[]): Loose[] =>
  (commands as unknown as Loose[]).filter((one) => one['type'] === 'setTaskGroupShowMode')

const taskCell = (taskUid: number, propertyRowToOpen?: string | null): Cell =>
  (propertyRowToOpen === undefined ? { kind: 'task', taskUid } : { kind: 'task', taskUid, propertyRowToOpen }) as Cell

// Spec: EL-21, SJ-0, SJ-2, UN-20
describe('actionWithJumpViews: the view writes of a continuation-mark landing (EL-21, SJ-0, UN-20)', () => {
  const landing = { predecessorUid: 1, successorUid: 2, landedTaskUid: 2 }
  const reveal = { type: 'setTaskGroupShowMode', taskGroupId: 'low', showMode: 'shown' } as unknown as DocumentCommand
  const later = { type: 'editDocumentSettings', set: {} } as unknown as DocumentCommand

  it('EL-21: a release that lands on no task keeps its action and asks for no view writes', () => {
    const action = { kind: 'changeDocument', writes: [[reveal]] } as unknown as InputAction
    const asked: number[] = []
    const out = actionWithJumpViews({ action, isBrowserDefaultStopped: false }, (uid) => (asked.push(uid), [VIEW_WRITE]))
    expect(out).toBe(action)
    expect(asked).toEqual([])
  })

  it('SJ-0: a landing on a task already drawn (no view writes) keeps its action', () => {
    const action = { kind: 'changeDocument', writes: [[reveal]] } as unknown as InputAction
    const out = actionWithJumpViews({ action, isBrowserDefaultStopped: false, landingMarked: landing }, () => [])
    expect(out).toBe(action)
  })

  it('SJ-0: the view writes are asked for the task the landing reached', () => {
    const asked: number[] = []
    actionWithJumpViews({ action: null, isBrowserDefaultStopped: false, landingMarked: landing }, (uid) => (asked.push(uid), []))
    expect(asked).toEqual([landing.landedTaskUid])
  })

  it('SJ-0: a landing that writes nothing else becomes one document change of the view writes alone', () => {
    const out = actionWithJumpViews({ action: null, isBrowserDefaultStopped: false, landingMarked: landing }, () => [VIEW_WRITE])
    expect(out).toEqual({ kind: 'changeDocument', writes: [[VIEW_WRITE]] })
  })

  it('UN-20: the view writes go first into the same step as the SJ-2 reveal, and later steps stay as they were', () => {
    const action = { kind: 'changeDocument', writes: [[reveal], [later]] } as unknown as InputAction
    const out = actionWithJumpViews({ action, isBrowserDefaultStopped: false, landingMarked: landing }, () => [VIEW_WRITE])
    expect(out).toEqual({ kind: 'changeDocument', writes: [[VIEW_WRITE, reveal], [later]] })
  })

  it('UN-20: a document change with no steps gets the view writes as its one step', () => {
    const action = { kind: 'changeDocument', writes: [] } as unknown as InputAction
    const out = actionWithJumpViews({ action, isBrowserDefaultStopped: false, landingMarked: landing }, () => [VIEW_WRITE])
    expect(out).toEqual({ kind: 'changeDocument', writes: [[VIEW_WRITE]] })
  })

  it('EL-21: a landing whose action is not a document change keeps that action untouched', () => {
    const action: InputAction = { kind: 'copyImageToJsonPrompt' }
    const translated: TranslatedInput = { action, isBrowserDefaultStopped: false, landingMarked: landing }
    expect(actionWithJumpViews(translated, () => [VIEW_WRITE])).toBe(action)
  })
})

// Spec: T-332, SJ-0, SJ-1, SJ-2, SJ-3, SJ-4, SJ-5, SJ-8, RW-13
describe('jumpToSearchHit: the jump from a released search cell (T-332)', () => {
  it('SJ-1: no cell (the release was not on the pressed jump cell) jumps nowhere and writes nothing', () => {
    const { document, frame } = built()
    const rec = recordingHands(document)
    const spy = reportSpy('maximized', [VIEW_WRITE])
    jumpToSearchHit(rec.hands, null, frame, spy.report)
    expect([rec.sent, rec.written, rec.notifications, spy.viewAsks, spy.entries, spy.owed]).toEqual([[], [], [], [], [], []])
  })

  it('SJ-0: a task jump asks for the view writes of its task and writes them first, in the one write of the jump', () => {
    const { document, frame } = built({ mid: 'hidden', low: 'hidden' })
    const rec = recordingHands(document)
    const spy = reportSpy(null, [VIEW_WRITE])
    jumpToSearchHit(rec.hands, taskCell(DEEP_UID), frame, spy.report)
    expect(spy.viewAsks).toEqual([DEEP_UID])
    expect(rec.written).toHaveLength(1)
    expect(rec.written[0]![0]).toBe(VIEW_WRITE)
    expect(showModeWritesIn(rec.written[0]!).length).toBeGreaterThan(0)
  })

  it('SJ-2: the target task group becomes shown, its hidden ancestors automatic, and the sibling and shown root are not written', () => {
    const { document, frame } = built({ mid: 'hidden', low: 'hiddenUntilZoomIn', side: 'hidden' })
    const rec = recordingHands(document)
    jumpToSearchHit(rec.hands, taskCell(DEEP_UID), frame, reportSpy(null).report)
    const writes = showModeWritesIn(rec.written.flat())
    const byId = Object.fromEntries(writes.map((one) => [one['taskGroupId'], one['showMode']]))
    expect(byId).toEqual({ low: 'shown', mid: 'automatic' })
  })

  it('SJ-3: a maximized report is put back (IC-131) before the jump; a normal one is left alone', () => {
    const { document, frame } = built()
    const maximized = reportSpy('maximized')
    jumpToSearchHit(recordingHands(document).hands, taskCell(DRAWN_UID), frame, maximized.report)
    expect(maximized.entries).toEqual([['IC-131', null]])
    const normal = reportSpy('normal')
    jumpToSearchHit(recordingHands(document).hands, taskCell(DRAWN_UID), frame, normal.report)
    expect(normal.entries).toEqual([])
  })

  it('SJ-4: the jump tells the session it jumped, then picks the target task alone, then moves the choice', () => {
    const { document, frame } = built()
    const rec = recordingHands(document)
    jumpToSearchHit(rec.hands, taskCell(DRAWN_UID), frame, reportSpy(null).report)
    const types = rec.sent.map((one) => one['type'])
    expect(types[0]).toBe('searchHitJumped')
    const picked = rec.sent.find((one) => one['type'] === 'objectsPicked')
    expect(picked?.['pickedObjects']).toEqual(selectionWith(emptySelection(), { kind: 'task', uid: DRAWN_UID }))
    expect(types.indexOf('choiceMoved')).toBeGreaterThan(types.indexOf('objectsPicked'))
  })

  it('IMPS-2044: the pick a jump sends empties a task group chosen before the jump', () => {
    const { document, frame } = built()
    const rec = recordingHands(document)
    jumpToSearchHit(rec.hands, taskCell(DRAWN_UID), frame, reportSpy(null).report)
    const picked = rec.sent.find((one) => one['type'] === 'objectsPicked') as SelectionValuesEvent | undefined
    expect(picked, 'premise: the jump picks').toBeDefined()
    const chosen: SelectionValues = { ...emptySelectionValues, chosenTaskGroups: ['group-before-the-jump'] }
    expect(stepSelectionValues(chosen, picked as SelectionValuesEvent).state.chosenTaskGroups).toEqual([])
  })

  it('SJ-4: a comment box jump picks the comment box and asks for no task view writes (SJ-0 is for tasks)', () => {
    const { document, frame } = built()
    const rec = recordingHands(document)
    const spy = reportSpy(null, [VIEW_WRITE])
    jumpToSearchHit(rec.hands, { kind: 'commentBox', commentBoxId: NOTE_ID } as Cell, frame, spy.report)
    expect(spy.viewAsks).toEqual([])
    const picked = rec.sent.find((one) => one['type'] === 'objectsPicked')
    expect(picked?.['pickedObjects']).toEqual(selectionWith(emptySelection(), { kind: 'commentBox', id: NOTE_ID }))
    expect(rec.written.flat()).not.toContain(VIEW_WRITE)
  })

  it('SJ-4: a fix row that names a field to open (RW-13) opens that field; a row without one opens none', () => {
    const { document, frame } = built()
    const withField = reportSpy(null)
    jumpToSearchHit(recordingHands(document).hands, taskCell(DRAWN_UID, 'PR-7'), frame, withField.report)
    expect(withField.opened).toEqual(['PR-7'])
    const without = reportSpy(null)
    jumpToSearchHit(recordingHands(document).hands, taskCell(DRAWN_UID, null), frame, without.report)
    expect(without.opened).toEqual([])
  })

  it('SJ-5: a jump to a drawn task owes its landing without placing it again', () => {
    const { document, frame } = built()
    expect(taskPlacement(frame.layout, DRAWN_UID)).not.toBeNull()
    const spy = reportSpy(null)
    const rec = recordingHands(document)
    jumpToSearchHit(rec.hands, taskCell(DRAWN_UID), frame, spy.report)
    expect(spy.owed).toEqual([[taskCell(DRAWN_UID), false]])
    expect(rec.notifications).toEqual([])
  })

  it('SJ-5: a jump to a task this picture does not draw owes its landing to be placed again on the next picture', () => {
    const { document, frame } = built({ mid: 'hidden', low: 'hidden' })
    expect(taskPlacement(frame.layout, DEEP_UID)).toBeNull()
    const spy = reportSpy(null)
    jumpToSearchHit(recordingHands(document).hands, taskCell(DEEP_UID), frame, spy.report)
    expect(spy.owed).toEqual([[taskCell(DEEP_UID), true]])
  })

  it('SJ-8: when the pinned band leaves no room, RS-66 is told, no landing is owed, and SJ-2 and SJ-4 still happen', () => {
    const { document, frame } = built({ mid: 'hidden', low: 'hidden' })
    const blocked = { ...frame, layout: { ...frame.layout, pinnedBandHeight: frame.regions.taskGroupLanes.height } } as FrameValues
    const rec = recordingHands(document)
    const spy = reportSpy(null)
    jumpToSearchHit(rec.hands, taskCell(DEEP_UID), blocked, spy.report)
    expect(rec.notifications).toEqual([['RS-66', null]])
    expect(spy.owed).toEqual([])
    const writes = rec.written.flat() as unknown as Loose[]
    expect(showModeWritesIn(writes as unknown as DocumentCommand[]).length).toBeGreaterThan(0)
    expect(writes.some((one) => one['type'] === 'editDocumentSettings')).toBe(false)
    expect(rec.sent.some((one) => one['type'] === 'objectsPicked')).toBe(true)
  })

  it('SJ-2: a jump with nothing to write (no view writes, no place to reach) sends no empty write', () => {
    const { document, frame } = built()
    const rec = recordingHands(document)
    jumpToSearchHit(rec.hands, taskCell(999), frame, reportSpy(null).report)
    expect(rec.written).toEqual([])
  })
})

// Spec: AM-16, SJ-5, SJ-9, SJ-10
describe('landingAgentHolder: the AM-16 landing owed to the next picture (SJ-9, SJ-10)', () => {
  const holderSpy = () => {
    const held: number[] = []
    const holder: ShownTasks = {
      readShownTasks: () => ({}) as ReturnType<ShownTasks['readShownTasks']>,
      jumpViewWrites: () => [VIEW_WRITE],
      holdJumpTarget: (uid: number) => void held.push(uid),
    }
    return { holder, held }
  }

  it('AM-16: no shown-tasks holder stays no holder', () => {
    expect(landingAgentHolder(undefined, () => undefined, () => null)).toBeUndefined()
  })

  it('SJ-9: the holder keeps reading the drawn tasks and the view writes as before', () => {
    const { holder } = holderSpy()
    const wrapped = landingAgentHolder(holder, () => undefined, () => null)
    expect(wrapped?.readShownTasks).toBe(holder.readShownTasks)
    expect(wrapped?.jumpViewWrites).toBe(holder.jumpViewWrites)
  })

  it('SJ-10: focusTask holds the target and owes a new landing mark on that task', () => {
    const { frame } = built()
    const { holder, held } = holderSpy()
    const owed: [Cell, boolean][] = []
    const wrapped = landingAgentHolder(holder, (target, again) => void owed.push([target, again]), () => frame)
    wrapped?.holdJumpTarget(DRAWN_UID)
    expect(held).toEqual([DRAWN_UID])
    expect(owed).toEqual([[{ kind: 'task', taskUid: DRAWN_UID }, false]])
  })

  it('SJ-5: a task the last picture did not draw is owed to be placed again on the next picture', () => {
    const { frame } = built({ mid: 'hidden', low: 'hidden' })
    const { holder } = holderSpy()
    const owed: [Cell, boolean][] = []
    landingAgentHolder(holder, (target, again) => void owed.push([target, again]), () => frame)?.holdJumpTarget(DEEP_UID)
    expect(owed).toEqual([[{ kind: 'task', taskUid: DEEP_UID }, true]])
  })

  it('SJ-5: before the first picture (no frame yet) the landing is owed to be placed again', () => {
    const { holder } = holderSpy()
    const owed: [Cell, boolean][] = []
    landingAgentHolder(holder, (target, again) => void owed.push([target, again]), () => null)?.holdJumpTarget(SIDE_UID)
    expect(owed).toEqual([[{ kind: 'task', taskUid: SIDE_UID }, true]])
  })
})
