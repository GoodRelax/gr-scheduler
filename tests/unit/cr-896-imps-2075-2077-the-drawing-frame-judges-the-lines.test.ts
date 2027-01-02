// File: cr-896-imps-2075-2077-the-drawing-frame-judges-the-lines.test: CR-896 / IMPS-2075 .. IMPS-2077, SCN-125, SCN-126: the drawing frame routes the band lines and judges only the lines in view.

import { readFileSync } from 'node:fs'

import { describe, expect, it } from 'vitest'

import type { Document } from '../../src/entity/document-model/document/document'
import type { ScheduleData, Task, TaskGroup } from '../../src/entity/document-model/schedule/schedule'
import { emptySelection } from '../../src/entity/document-model/selection/selection'
import { grabSizesOf, itemAtPointer } from '../../src/entity/layout-engine/item-hit-area/item-hit-area'
import { placedEndOf } from '../../src/entity/layout-engine/schedule-geometry/dependency-route'
import { geometryFromLayout, type DrawnDependency } from '../../src/entity/layout-engine/schedule-geometry/schedule-geometry'
import { drawnSettingsOf } from '../../src/entity/layout-engine/screen-regions/screen-regions'
import { drawnPictureHoldOf, type DrawnPicture, type PictureInputs } from '../../src/framework/single-html-shell/drawn-picture-hold'
import { heldDocumentOf } from '../fixtures/grs-json-file-document'
import { SCENES, viewPlacesOf, type Scene, type ViewPlace } from './cr-896-scene'

const NOTHING_CHOSEN = emptySelection()
const PINNED = SCENES[0]!

const inputsAt = (scene: Scene, place: ViewPlace): PictureInputs => ({
  schedule: scene.schedule,
  settings: place.settings,
  regions: place.regions,
  taskGroupControlsHeightPx: undefined,
  selection: NOTHING_CHOSEN,
  dualCursor: null,
  delayDiagnosis: undefined,
  parentTaskFamilies: null,
  shownTaskUids: scene.shownTaskUids,
  landedLink: null,
})

const framesOf = (scene: Scene, places: readonly ViewPlace[]): readonly DrawnPicture[] => {
  const drawnPictureAt = drawnPictureHoldOf()
  return places.map((place) => drawnPictureAt(inputsAt(scene, place)))
}

const pinnedUidsOf = (scene: Scene): ReadonlySet<number> => {
  const pinned = new Set(scene.settings.pinnedTaskGroupIds ?? [])
  return new Set((scene.schedule.tasks ?? []).filter((task) => pinned.has(task.grs.taskGroupId)).map((task) => task.uid))
}

const lineIn = (picture: DrawnPicture, predecessorUid: number, successorUid: number): DrawnDependency | undefined =>
  picture.geometry.dependencies.find((one) => one.predecessorUid === predecessorUid && one.successorUid === successorUid)

const placedIn = (picture: DrawnPicture, uid: number) => {
  const placed = [...picture.layout.placements].reverse().find((one) => one.taskUid === uid)
  if (placed === undefined) throw new Error(`premise: task ${uid} is placed`)
  return placedEndOf(placed, drawnSettingsOf(picture.inputs.settings))
}

// Spec: SCN-125, IMPS-2074, IMPS-2075, RT-6
describe('SCN-125 -- a line from the pinned band stays on its ends while the view scrolls', () => {
  const places = viewPlacesOf(PINNED).slice(0, 4)
  const frames = framesOf(PINNED, places)
  const pinned = pinnedUidsOf(PINNED)
  const band = frames[0]!.geometry.dependencies.filter((line) =>
    line.linkType === 1 && pinned.has(line.predecessorUid) && !pinned.has(line.successorUid) &&
    frames.every((frame) => lineIn(frame, line.predecessorUid, line.successorUid)?.elision === 'EL-3'))

  it('premise: an FS line from the band to the scroll is drawn whole at the start and after three steps down', () => {
    expect(band.length).toBeGreaterThan(0)
    expect(frames[3]!.layout.taskGroups.find((one) => one.isPinned !== true)?.y).not.toBe(frames[0]!.layout.taskGroups.find((one) => one.isPinned !== true)?.y)
  })

  it('at every frame the exit sits on the predecessor right edge middle and the entry on the successor left edge middle', () => {
    for (const frame of frames) {
      for (const { predecessorUid, successorUid } of band) {
        const line = lineIn(frame, predecessorUid, successorUid)!
        const from = placedIn(frame, predecessorUid)
        const to = placedIn(frame, successorUid)
        const exit = line.drawnPoints[0]!
        const entry = line.drawnPoints[line.drawnPoints.length - 1]!
        expect([exit.x, exit.y]).toEqual([from.x + from.width, from.middle])
        expect([entry.x, entry.y]).toEqual([to.x, to.middle])
      }
    }
  })

  it('but the frame does not walk every line: it holds only the lines with an end in view', () => {
    for (const frame of frames) {
      expect(frame.geometry.dependencies.length).toBeLessThan(frame.scheduleGeometry.dependencies.length / 3)
    }
  })
})

// Why: the measuring document copied as make10k.py copies it: new uids, new task group ids, links kept inside each copy.
const timesOf = (schedule: ScheduleData, times: number): ScheduleData => {
  const step = (schedule.highestIssuedUid ?? 0) + 1
  const tasks: Task[] = []
  const taskGroups: TaskGroup[] = []
  const tops = (schedule.taskGroups ?? []).filter((group) => group.parentTaskGroupId === undefined).length
  for (let copy = 0; copy < times; copy += 1) {
    const idOf = (id: string): string => (copy === 0 ? id : `${id.slice(0, -4)}${String(copy).padStart(4, '0')}`)
    for (const task of schedule.tasks ?? []) {
      tasks.push({
        ...task,
        uid: task.uid + copy * step,
        ...(task.parentTaskUid === undefined ? {} : { parentTaskUid: task.parentTaskUid + copy * step }),
        grs: { ...task.grs, taskGroupId: idOf(task.grs.taskGroupId) },
        predecessorLinks: (task.predecessorLinks ?? []).map((link) => ({ ...link, predecessorUid: link.predecessorUid + copy * step })),
      } as Task)
    }
    for (const group of schedule.taskGroups ?? []) {
      taskGroups.push(group.parentTaskGroupId === undefined
        ? { ...group, id: idOf(group.id), siblingIndex: (group.siblingIndex ?? 0) + copy * tops }
        : { ...group, id: idOf(group.id), parentTaskGroupId: idOf(group.parentTaskGroupId) })
    }
  }
  return { ...schedule, tasks, taskGroups, assignments: [], highestIssuedUid: step * times }
}

// Spec: IMPS-2076
describe('IMPS-2076 -- with ten thousand lines a frame judges only the ends in view', () => {
  const measuring = heldDocumentOf(JSON.parse(readFileSync('tests/fixtures/measuring-document.json', 'utf8'))) as Document
  const scene: Scene = { ...PINNED, schedule: timesOf(measuring.scheduleData, 20) }
  const places = viewPlacesOf(scene).filter((_place, at) => at % 8 === 0)
  const frames = framesOf(scene, places)

  it('premise: the document holds ten thousand lines and the frames scroll over them', () => {
    expect(frames[0]!.scheduleGeometry.dependencies.length).toBeGreaterThanOrEqual(10000)
    expect(places.length).toBeGreaterThan(3)
  })

  it('each frame takes exactly the lines with a placed end over the view, and the judgement matches a full one', { timeout: 120_000 }, () => {
    for (const [at, frame] of frames.entries()) {
      const area = frame.inputs.regions.taskGroupLanes
      const settings = drawnSettingsOf(frame.inputs.settings)
      const placedByUid = new Map(frame.layout.placements.map((one) => [one.taskUid, one]))
      const isOver = (uid: number): boolean => {
        const placed = placedByUid.get(uid)
        if (placed === undefined) return false
        const end = placedEndOf(placed, settings)
        return end.x < area.x + area.width + 1 && end.x + end.width > area.x - 1 && end.top < area.y + area.height + 1 && end.bottom > area.y - 1
      }
      const over = frame.scheduleGeometry.dependencies.filter((line) =>
        (line.predecessor.place.kind === 'placed' && isOver(line.predecessorUid)) || (line.successor.place.kind === 'placed' && isOver(line.successorUid)))
      expect(frame.geometry.dependencies.length, places[at]!.name).toBe(over.length)
      expect(frame.geometry.dependencies.length, places[at]!.name).toBeLessThan(frame.scheduleGeometry.dependencies.length / 20)
      const full = geometryFromLayout(scene.schedule, frame.inputs.settings, frame.layout, frame.inputs.regions, NOTHING_CHOSEN, null)
      const drawn = (lines: readonly DrawnDependency[]) => lines.filter((line) => line.elision !== 'EL-6').map((line) => `${line.predecessorUid}>${line.successorUid} ${line.elision}`)
      expect(drawn(frame.geometry.dependencies), places[at]!.name).toEqual(drawn(full.dependencies))
    }
  })
})

// Spec: SCN-126, IMPS-2077, EL-10, EL-11, EL-12
describe('SCN-126 -- a continuation mark the scroll brought out answers the press as drawn', () => {
  const places = viewPlacesOf(PINNED)
  const frames = framesOf(PINNED, places)
  // Why: a mark over the pinned band is cut there (IMPS-787), so the press is taken below the band, inside the lanes.
  const isOpen = (frame: DrawnPicture, line: DrawnDependency): boolean => {
    const dot = line.continuation?.dots[1]
    const area = frame.inputs.regions.taskGroupLanes
    const floor = frame.geometry.pinnedBand?.scrollTop ?? area.y
    return dot !== undefined && dot.y > floor + 10 && dot.y < area.y + area.height - 10 && dot.x > area.x + 10 && dot.x < area.x + area.width - 10
  }
  const found = frames.flatMap((frame, at) => frame.geometry.dependencies
    .filter((line) => line.elision === 'EL-4' && isOpen(frame, line) && frames.some((other) => lineIn(other, line.predecessorUid, line.successorUid)?.elision === 'EL-3'))
    .map((line) => ({ frame, at, line })))[0]

  it('premise: a line drawn whole at one place lost its successor at another and draws a continuation mark', () => {
    expect(found).toBeDefined()
    expect(found!.line.continuation?.dots.length).toBe(3)
  })

  it('the press on the drawn mark names that line, and the far end it sends to is the one a full judgement gives', () => {
    const { frame, line } = found!
    const dot = line.continuation!.dots[1]!
    const hit = itemAtPointer(frame.geometry, dot.x, dot.y, grabSizesOf(), 'press')
    expect(hit?.item).toMatchObject({ kind: 'dependency', predecessorUid: line.predecessorUid, successorUid: line.successorUid })
    const full = geometryFromLayout(PINNED.schedule, frame.inputs.settings, frame.layout, frame.inputs.regions, NOTHING_CHOSEN, null)
    const fullLine = full.dependencies.find((one) => one.predecessorUid === line.predecessorUid && one.successorUid === line.successorUid)
    const rounded = (mark: DrawnDependency['continuation'] | undefined) =>
      mark === null || mark === undefined ? mark : { ...mark, dots: mark.dots.map((one) => [Math.round(one.x * 100), Math.round(one.y * 100)]) }
    expect(rounded(line.continuation)).toEqual(rounded(fullLine?.continuation))
    expect(line.continuation!.far.isDownInTaskGroupPlace && line.continuation!.far.isAcrossInTaskGroupLanes).toBe(false)
  })
})
