// CR-892 perf trial (FR-016, FR-018, ST-7, CA-1, SQ-6): the shortcuts answer exactly what the full work answers.
import { readFileSync } from 'node:fs'

import { describe, expect, it } from 'vitest'

import type { Document } from '../../src/entity/document-model/document/document'
import type { DocumentSettings } from '../../src/entity/document-model/document-settings/document-settings'
import {
  commandFromInput,
  isBrowserDefaultStoppedFor,
  type InputContext,
  type WheelInput,
} from '../../src/adapter/input-command-translator/input-command-translator'
import { searchRowsOf } from '../../src/entity/document-model/schedule/schedule-search'
import { emptySelection } from '../../src/entity/document-model/selection/selection'
import {
  taskGroupIdsAtZoomY,
  taskGroupPlacesAtZoomY,
} from '../../src/entity/layout-engine/schedule-layout/schedule-layout'
import { emptyScreenSession } from '../../src/use-case/advance-screen-session/advance-screen-session'
import { regionsFromScreen } from '../../src/entity/layout-engine/screen-regions/screen-regions'
import {
  drawnPictureHoldOf,
  isSameDocumentLayoutInputs,
  type PictureInputs,
} from '../../src/framework/single-html-shell/drawn-picture-hold'

const MEASURING = JSON.parse(readFileSync('tests/fixtures/measuring-document.json', 'utf8')) as Document
const SCHEDULE = MEASURING.scheduleData
const STORED = MEASURING.documentSettings ?? ({} as DocumentSettings)
const FULL_HD = { width: 1920, height: 1080, appHeaderHeight: 56, scrollbarThickness: 17, propertyPanelWidth: 0 }
const REGIONS = regionsFromScreen(FULL_HD, STORED)

const atDepth = (settings: DocumentSettings, depth: number | undefined): DocumentSettings => ({
  ...settings,
  verticalZoom: { ...settings.verticalZoom, ...(depth === undefined ? {} : { automaticallyShownDepth: depth }) },
})

describe('R1 -- the task group ids without stacking a task', () => {
  const depths = [undefined, 1, 2, 3, 4, 5]
  const ratios = [0.2, 0.5, 1, 1.5, 3, 8]
  const cases = depths.flatMap((depth) => ratios.map((ratio) => ({ depth, ratio })))

  it.each(cases)('depth $depth, ratio $ratio: the same ids as the full layout', ({ depth, ratio }) => {
    const settings = atDepth(STORED, depth)
    const quick = taskGroupIdsAtZoomY(SCHEDULE, settings, ratio)
    const full = taskGroupPlacesAtZoomY(SCHEDULE, settings, REGIONS, ratio).map((one) => one.taskGroupId)
    expect(quick).not.toBeNull()
    expect(quick).toEqual(full)
  })

  it('answers null while a task group is pinned (the band may drop a row)', () => {
    const first = SCHEDULE.taskGroups?.[0]?.id ?? ''
    const pinned = { ...STORED, pinnedTaskGroupIds: [first] } as DocumentSettings
    expect(taskGroupIdsAtZoomY(SCHEDULE, pinned, 1)).toBeNull()
  })

  it('answers null while one task group holds more tasks than the stack safety cap (ST-7)', () => {
    const tasks = SCHEDULE.tasks ?? []
    const group = tasks[0]?.grs.taskGroupId ?? ''
    const crowded = {
      ...SCHEDULE,
      tasks: tasks.map((one) => ({ ...one, grs: { ...one.grs, taskGroupId: group } })),
    }
    expect(taskGroupIdsAtZoomY(crowded, STORED, 1)).toBeNull()
  })
})

describe('R4 -- a settings record remade with the same values', () => {
  const inputsOf = (settings: DocumentSettings): PictureInputs => ({
    schedule: SCHEDULE,
    settings,
    regions: REGIONS,
    taskGroupControlsHeightPx: undefined,
    selection: emptySelection(),
    dualCursor: null,
    delayDiagnostics: undefined,
    parentTaskFamilies: null,
    shownTaskUids: null,
  })
  const settings = atDepth(STORED, 4)

  it('keeps the laid-out document and the shapes', () => {
    const hold = drawnPictureHoldOf()
    const first = hold(inputsOf(settings))
    const again = hold(inputsOf({ ...settings, verticalZoom: { ...settings.verticalZoom } }))
    expect(again.documentLayout).toBe(first.documentLayout)
    expect(again.scheduleGeometry).toBe(first.scheduleGeometry)
  })

  it('lays out again when a value inside the record changes', () => {
    const changed = atDepth(settings, 3)
    expect(isSameDocumentLayoutInputs(inputsOf(settings), inputsOf(changed))).toBe(false)
    const hold = drawnPictureHoldOf()
    const first = hold(inputsOf(settings))
    expect(hold(inputsOf(changed)).documentLayout).not.toBe(first.documentLayout)
  })
})

describe('R5 -- the task group paths of the search rows', () => {
  const byId = new Map((SCHEDULE.taskGroups ?? []).map((one) => [one.id, one]))
  const climbed = (id: string): string[] => {
    const out: string[] = []
    for (let at = byId.get(id); at !== undefined && out.length <= byId.size; at = at.parentTaskGroupId === undefined ? undefined : byId.get(at.parentTaskGroupId)) {
      out.push(at.name ?? '')
    }
    return out.reverse()
  }

  it('every row path is the climb from its own task group', () => {
    const rows = searchRowsOf(SCHEDULE, '').taskRows
    expect(rows.length).toBe((SCHEDULE.tasks ?? []).length)
    for (const row of rows) {
      expect(row.rowPath).toEqual(row.taskGroupId === null ? [] : climbed(row.taskGroupId))
    }
  })
})

describe('R1 -- MK-10 read for a wheel without solving its zoom', () => {
  const settings = atDepth(STORED, 4)
  const picture = drawnPictureHoldOf()({
    schedule: SCHEDULE, settings, regions: REGIONS, taskGroupControlsHeightPx: undefined, selection: emptySelection(),
    dualCursor: null, delayDiagnostics: undefined, parentTaskFamilies: null, shownTaskUids: null,
  })
  const contextOf = (pressed: unknown, isSurfaceStanding: boolean): InputContext => ({
    document: { ...MEASURING, documentSettings: settings }, layout: picture.layout, geometry: picture.geometry, regions: REGIONS,
    screen: emptyScreenSession.screen, selection: emptySelection(), zoomStep: 1.1, zoomMin: 0.05, zoomMax: 20,
    isPictureAtStoredZoom: true, pressed, isTextEntryUnsettled: false, isSurfaceStanding, dualCursorFollowing: null,
    today: '2026-03-01T00:00:00', newTaskGroupId: 'g', newCommentBoxId: 'c', newHighlightBoxId: 'h',
  }) as unknown as InputContext
  const area = REGIONS.taskGroupArea
  const points = [[area.x + area.width / 2, area.y + area.height / 2], [area.x + 5, area.y + 5], [10, 10], [-5, -5]] as const
  const keys = [0, 1, 2, 3, 4, 5, 6, 7, 8].map((bits) => ({
    isCtrlPressed: (bits & 1) !== 0, isShiftPressed: (bits & 2) !== 0, isAltPressed: (bits & 4) !== 0, isMetaPressed: bits === 8,
  }))
  const cases = points.flatMap(([x, y]) => keys.flatMap((modifiers) => [0, 90, -90].flatMap((dy) => [-1, 1].flatMap((notches) =>
    [false, true].flatMap((standing) => [null, { on: null }].map((pressed) => ({ x, y, modifiers, dy, notches, standing, pressed })))))))

  it('answers as commandFromInput does, for every key, point, distance and press', () => {
    for (const one of cases) {
      const input: WheelInput = { kind: 'wheel', x: one.x, y: one.y, modifiers: one.modifiers, notches: one.notches, scrollPx: { x: 0, y: one.dy } }
      const context = contextOf(one.pressed, one.standing)
      expect(isBrowserDefaultStoppedFor(input, context), JSON.stringify(one)).toBe(commandFromInput(input, context).isBrowserDefaultStopped)
    }
  })
})
