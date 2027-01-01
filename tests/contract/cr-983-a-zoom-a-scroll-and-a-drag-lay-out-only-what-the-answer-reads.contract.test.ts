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
import { fitZoom, taskGroupPlacesAtZoomY } from '../../src/entity/layout-engine/schedule-layout/schedule-layout'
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

// Spec: IV-21, PTD-7
describe('Scenario: a drag of many Tasks builds no index of every Task per Task moved', () => {
  it('Given 1,000 Tasks, When 50 of them are written in one batch, Then fewer than 50 maps of every Task are built', () => {
    const tasks = SMALL.scheduleData.tasks ?? []
    const commands = tasks.slice(100, 150).map((one) => ({ type: 'editTask', taskUid: one.uid, set: { start: one.start, finish: one.finish, name: 'moved' } }))
    const RealMap = globalThis.Map
    let mapsOfEveryTask = 0
    vi.stubGlobal('Map', class<K, V> extends RealMap<K, V> {
      constructor(entries?: Iterable<readonly [K, V]> | null) {
        super(entries ?? [])
        if (this.size >= tasks.length) mapsOfEveryTask += 1
      }
    })
    const plan = planDocumentChange({
      document: SMALL,
      expectedStamp: SMALL.documentStamp,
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
    vi.unstubAllGlobals()
    expect(plan.ok).toBe(true)
    expect(mapsOfEveryTask).toBeLessThan(50)
  })
})
