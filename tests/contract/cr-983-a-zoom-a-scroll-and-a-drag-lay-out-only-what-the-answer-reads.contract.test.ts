// File: cr-983-a-zoom-a-scroll-and-a-drag-lay-out-only-what-the-answer-reads.contract.test: CR-983, FR-016, FR-055, IV-21: a large schedule answers a zoom, a first scroll and a drag of many Tasks without laying out or indexing every Task again and again, and answers the same.

import { beforeEach, describe, expect, it, vi } from 'vitest'

const laid = vi.hoisted(() => ({ tasks: 0 }))

vi.mock('../../src/entity/layout-engine/schedule-layout/name-label', async (importOriginal) => {
  const real = await importOriginal<typeof import('../../src/entity/layout-engine/schedule-layout/name-label')>()
  return {
    ...real,
    /** @purity non-pure */
    nameLabelOf: (...args: Parameters<typeof real.nameLabelOf>) => {
      laid.tasks += 1
      return real.nameLabelOf(...args)
    },
  }
})

import type { InputContext } from '../../src/adapter/input-command-translator/input-command-translator'
import { zoomEntranceEndsOf } from '../../src/adapter/input-command-translator/zoom-and-fit'
import type { Document } from '../../src/entity/document-model/document/document'
import type { DocumentSettings } from '../../src/entity/document-model/document-settings/document-settings'
import { fitZoom, layoutFromSchedule, taskGroupIdsAtZoomY, taskGroupPlacesAtZoomY } from '../../src/entity/layout-engine/schedule-layout/schedule-layout'
import { regionsFromScreen } from '../../src/entity/layout-engine/screen-regions/screen-regions'
import { planDocumentChange } from '../../src/use-case/apply-document-change/document-change-plan'
import type { DocumentCommand } from '../../src/use-case/edit-document/edit-document'
import { measuringDocument, measuringDocumentTimesTen } from '../fixtures/delay-diagnosis-documents'

const LARGE = measuringDocumentTimesTen(measuringDocument()) as unknown as Document
const SMALL = measuringDocument() as unknown as Document
const TASK_COUNT = LARGE.scheduleData.tasks?.length ?? 0
const STORED = SMALL.documentSettings ?? ({} as DocumentSettings)
const FULL_HD = { width: 1920, height: 1080, appHeaderHeight: 56, scrollbarThickness: 17, propertiesPanelWidthPx: 0 }
const REGIONS = regionsFromScreen(FULL_HD, STORED, 0)
const ZOOM = { zoomStep: 1.1, zoomMin: 0.02, zoomMax: 384 }

/** @purity non-pure */
const planned = (document: Document, commands: readonly unknown[]): ReturnType<typeof planDocumentChange> =>
  planDocumentChange({
    document,
    expectedStamp: document.documentStamp,
    commands: commands as readonly DocumentCommand[],
    moment: { isGestureInFlight: false, isEditingInPlace: false, isQuestionAsked: false, isDeliveringNotices: false },
    history: { done: [], undone: [] },
    historyLimits: { maxSteps: 100, maxTotalSizeBytes: 50_000_000 },
    settingsLimits: { zoomMin: 0.02, zoomMax: 64, taskGroupLanesWidthWithoutTaskGroupPanel: 982 },
    defaultTaskGroupName: 'Row',
    newTaskGroupId: '00000000-0000-4000-8000-0000000000f1',
    editedBy: 'user',
    updatedAt: '2027-01-01T00:00:00Z',
  })

beforeEach(() => {
  laid.tasks = 0
})

// Why: the work is counted, not timed, so a busy machine cannot turn it red.
// Spec: FR-016, BC-2, IC-14, IC-15
describe('Scenario: asking whether a vertical zoom entrance is at its end lays out no task group too short to matter', () => {
  it('Given 10,000 Tasks in short task groups, When the ends are asked, Then no Task is laid out', () => {
    // Why: only past the deepest depth does a zoom-in ask how tall the bands are.
    const documentSettings = { ...STORED, verticalZoom: { ratio: 1, automaticallyShownDepth: 5 } }
    const context = { document: { ...LARGE, documentSettings }, regions: REGIONS, isPictureAtStoredZoom: true, ...ZOOM } as unknown as InputContext
    expect(zoomEntranceEndsOf(context)).toEqual({ isTimeOutAtEnd: false, isTimeInAtEnd: false, isVerticalOutAtEnd: false, isVerticalInAtEnd: false })
    expect(laid.tasks).toBe(0)
  })
})

// Spec: FR-055, FR-098
describe('Scenario: the fit lays out no depth that holds more task groups than fit on the screen', () => {
  it('Given 10,000 Tasks in 1,000 task groups, When the fit is solved, Then every Task is laid out once and the rest stays below that', () => {
    fitZoom(LARGE.scheduleData, STORED, REGIONS, { step: ZOOM.zoomStep, min: ZOOM.zoomMin, max: ZOOM.zoomMax })
    expect(laid.tasks).toBeGreaterThanOrEqual(TASK_COUNT)
    expect(laid.tasks).toBeLessThan(TASK_COUNT * 2)
  })
})

// Spec: FR-055, S-629, S-631
describe('Scenario: the fit picks the deepest depth that fits to the pixel, and sets the picture where the document stands', () => {
  const [group] = SMALL.scheduleData.taskGroups ?? []
  const [task] = SMALL.scheduleData.tasks ?? []
  const taskGroups = ['top', 'first', 'second', 'third'].map((id, at) => ({ ...group, id, siblingIndex: at, ...(at === 0 ? {} : { parentTaskGroupId: 'top' }) }))
  const tasks = [{ ...task, name: 'a', start: '2027-01-04T08:00:00', finish: '2027-01-29T17:00:00', actualStart: undefined, actualStop: undefined, grs: { ...task?.grs, taskGroupId: 'top' } }]
  const schedule = { ...SMALL.scheduleData, taskGroups, tasks, assignments: [] } as unknown as Document['scheduleData']
  const placed = { type: 'fixed', leftEdgeDay: '2026-06-10', leftEdgeDayOffsetPercent: 25, topEdgeTaskGroupId: 'second', topEdgeTaskGroupOffsetPercent: 50 }
  const fitted = { type: 'fixed', leftEdgeDay: '2027-01-03', leftEdgeDayOffsetPercent: expect.closeTo(31.578947, 5), topEdgeTaskGroupId: 'top', topEdgeTaskGroupOffsetPercent: 0 }
  const exactHeight = Math.ceil(layoutFromSchedule(schedule, STORED, REGIONS, 2).contentHeight)
  const automatic = { type: 'automatic' }
  const cases = [
    { place: 'no view place', stored: automatic, room: 'just enough room', height: exactHeight, depth: 2, scrollPosition: automatic },
    { place: 'no view place', stored: automatic, room: 'one pixel too little', height: exactHeight - 1, depth: 1, scrollPosition: automatic },
    { place: 'a stored view place', stored: placed, room: 'just enough room', height: exactHeight, depth: 2, scrollPosition: fitted },
    { place: 'a stored view place', stored: placed, room: 'one pixel too little', height: exactHeight - 1, depth: 1, scrollPosition: fitted },
  ]

  it.each(cases)('Given $place and $room for depth 2, When the fit is solved, Then it answers depth $depth', ({ stored, height, depth, scrollPosition }) => {
    const settings = { ...STORED, scrollPosition: stored } as DocumentSettings
    const regions = { ...REGIONS, taskGroupLanes: { ...REGIONS.taskGroupLanes, height } }
    expect(fitZoom(schedule, settings, regions, { step: ZOOM.zoomStep, min: ZOOM.zoomMin, max: ZOOM.zoomMax })).toEqual({
      dayWidthPx: expect.closeTo(62.298077, 5),
      verticalZoomRatio: 1,
      automaticallyShownDepth: depth,
      scrollPosition,
      floorVerticalZoomRatio: expect.closeTo(0.999875, 5),
    })
  })
})

// Spec: FR-016, BC-2, IMPS-1476, FR-098, ST-7
describe('Scenario: the task groups at least a height tall are the same as when every task group is laid out', () => {
  const groups = SMALL.scheduleData.taskGroups ?? []
  const tasks = SMALL.scheduleData.tasks ?? []
  const firstId = groups[0]?.id ?? ''
  const crowded = tasks.map((one) => ({ ...one, start: tasks[0]?.start, finish: tasks[0]?.finish, grs: { ...one.grs, taskGroupId: firstId } }))
  const outlined = tasks.map((one, at) => ({ ...one, grs: { ...one.grs, style: { ...one.grs.style, stroke: { color: 'blue', widthPx: 1 + (at % 20) } } } }))
  const cases = [
    { name: 'as measured', schedule: SMALL.scheduleData, settings: STORED },
    { name: 'wide outlines', schedule: { ...SMALL.scheduleData, tasks: outlined }, settings: STORED },
    { name: 'typed minimum heights', schedule: { ...SMALL.scheduleData, taskGroups: groups.map((one, at) => ({ ...one, minHeightPx: at * 15 })) }, settings: STORED },
    { name: 'pinned task groups', schedule: SMALL.scheduleData, settings: { ...STORED, pinnedTaskGroupIds: groups.slice(0, 40).map((one) => one.id) } },
    { name: 'a task group over the stack safety cap', schedule: { ...SMALL.scheduleData, tasks: crowded }, settings: STORED },
  ] as unknown as readonly { name: string; schedule: Document['scheduleData']; settings: DocumentSettings }[]

  it.each(cases)('Given $name, When each ratio and height is asked, Then the answers agree', ({ schedule, settings }) => {
    for (const ratio of [1, 2, 4, 9]) {
      const full = taskGroupPlacesAtZoomY(schedule, settings, REGIONS, ratio)
      const heights = [REGIONS.taskGroupLanes.height, ...full.slice(0, 6).map((one) => one.height)]
      for (const height of heights) {
        const tall = (places: typeof full) => places.filter((one) => one.height >= height).map((one) => [one.taskGroupId, one.height])
        expect(tall(taskGroupPlacesAtZoomY(schedule, settings, REGIONS, ratio, undefined, height)), `${ratio} ${height}`).toEqual(tall(full))
      }
    }
  })
})

// Spec: ST-7, BC-2, FR-016
describe('Scenario: a task group the stack safety cap takes away is not answered, however tall it would be', () => {
  it('Given 256 Tasks in one period in the first task group and a taller task group after it, When that height is asked, Then no task group is answered', () => {
    const [first, second] = SMALL.scheduleData.taskGroups ?? []
    const [task] = SMALL.scheduleData.tasks ?? []
    const TALL_PX = 1_000_000
    const scheduleOf = (count: number) => ({
      ...SMALL.scheduleData,
      assignments: [],
      taskGroups: [{ ...first, id: 'crowded' }, { ...second, id: 'tall', parentTaskGroupId: undefined, siblingIndex: 1, minHeightPx: TALL_PX }],
      tasks: Array.from({ length: count }, (_, at) => ({ ...task, uid: at + 1, grs: { ...task?.grs, taskGroupId: 'crowded' } })),
    }) as unknown as Document['scheduleData']
    const answered = (count: number) =>
      taskGroupPlacesAtZoomY(scheduleOf(count), STORED, REGIONS, 1, undefined, TALL_PX).map((one) => one.taskGroupId)
    expect(answered(255)).toEqual(['tall'])
    expect(answered(256)).toEqual([])
  })
})

// Spec: FR-016, PI-5
describe('Scenario: the task group ids are asked for every height', () => {
  it('Given a height to ask from, When the ids are asked, Then the type refuses the height', () => {
    // @ts-expect-error -- the ids answer every task group drawn, so no height may narrow them
    const ids = taskGroupIdsAtZoomY(SMALL.scheduleData, STORED, REGIONS, 1, undefined, 1_000_000)
    expect(ids).toEqual(taskGroupIdsAtZoomY(SMALL.scheduleData, STORED, REGIONS, 1))
  })
})

// Spec: IV-21, IV-1
// Why: GRS opens no document with a uid held twice, but an edit can still make one.
describe('Scenario: of two Tasks with one uid, the later one tells whether the actual was already reversed', () => {
  const tasks = SMALL.scheduleData.tasks ?? []
  const plain = tasks.find((one) => one.milestone !== true && one.predecessorLinks === undefined && one.uid > 50)
  const reversedBy60 = '2027-03-10T14:00:00'
  const ordered = '2027-03-10T16:00:00'
  const reversedBy120 = '2027-03-10T13:00:00'
  const cases = [
    { name: 'only the later one reversed by 120 minutes', stops: [ordered, reversedBy120], isAccepted: true },
    { name: 'only the earlier one reversed by 120 minutes', stops: [reversedBy120, ordered], isAccepted: false },
  ]

  it.each(cases)('Given $name, When the actual is written reversed by 60 minutes, Then accepted is $isAccepted', ({ stops, isAccepted }) => {
    const rows = stops.map((actualStop) => ({ ...plain, actualFinish: undefined, start: '2027-03-10T08:00:00', finish: '2027-03-12T17:00:00', actualStart: '2027-03-10T15:00:00', actualStop }))
    const scheduleData = { ...SMALL.scheduleData, tasks: [rows[0], ...tasks.filter((one) => one !== plain), rows[1]] }
    const plan = planned({ ...SMALL, scheduleData } as unknown as Document, [{ type: 'editTask', taskUid: plain?.uid, set: { actualStop: reversedBy60 } }])
    expect(plan.ok).toBe(isAccepted)
    if (!plan.ok) expect(JSON.stringify(plan.refusal)).toContain('"rule":"IV-21"')
  })
})

// Spec: IV-21, PTD-7
describe('Scenario: a drag of many Tasks neither indexes nor maps every Task per Task moved', () => {
  it('Given 1,000 Tasks, When 50 of them are written in one batch, Then every Task is indexed and mapped fewer than 50 times', () => {
    const tasks = SMALL.scheduleData.tasks ?? []
    const commands = tasks.slice(100, 150).map((one) => ({ type: 'editTask', taskUid: one.uid, set: { start: one.start, finish: one.finish, name: 'moved' } }))
    const RealMap = globalThis.Map
    const realArrayMap = Array.prototype.map
    let mapsOfEveryTask = 0
    let passesOverEveryTask = 0
    vi.stubGlobal('Map', class<K, V> extends RealMap<K, V> {
      constructor(entries?: Iterable<readonly [K, V]> | null) {
        super(entries ?? [])
        if (this.size >= tasks.length) mapsOfEveryTask += 1
      }
    })
    const counted = vi.spyOn(Array.prototype, 'map').mockImplementation(function (this: unknown[], ...args: Parameters<typeof realArrayMap>) {
      if (this.length >= tasks.length) passesOverEveryTask += 1
      return realArrayMap.apply(this, args)
    })
    const plan = planned(SMALL, commands)
    counted.mockRestore()
    vi.unstubAllGlobals()
    expect(plan.ok).toBe(true)
    expect(mapsOfEveryTask).toBeLessThan(50)
    expect(passesOverEveryTask).toBeLessThan(50)
  })
})
