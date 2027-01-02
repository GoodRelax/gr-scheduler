// File: cr-896-scene: CR-896 / SCN-124: the documents and the view places the dependency-line record was made at, before the shapes left the view.

import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'

import type { Document } from '../../src/entity/document-model/document/document'
import type { DocumentSettings } from '../../src/entity/document-model/document-settings/document-settings'
import type { ScheduleData, TaskGroup } from '../../src/entity/document-model/schedule/schedule'
import { regionsFromScreen, type ScreenRegions } from '../../src/entity/layout-engine/screen-regions/screen-regions'
import { documentLayoutOf } from '../../src/entity/layout-engine/schedule-layout/schedule-layout'
import { heldDocumentOf } from '../fixtures/grs-json-file-document'

const MEASURING = heldDocumentOf(JSON.parse(readFileSync('tests/fixtures/measuring-document.json', 'utf8'))) as Document
export const FULL_HD = { width: 1920, height: 1080, appHeaderHeight: 56, scrollbarThickness: 17, propertiesPanelWidthPx: 0 }

const groupIdAt = (at: number): string => MEASURING.scheduleData.taskGroups?.[at]?.id ?? ''

// Why: Phase Gates ends 48 lines that cross task groups and Chart Panel 9, so both bands hold lines into the scroll.
const PINNED = [groupIdAt(2), groupIdAt(54)]
const BASE_DAY = '2026-04-01'

export interface Scene {
  readonly name: string
  readonly schedule: ScheduleData
  readonly settings: DocumentSettings
  readonly shownTaskUids: ReadonlySet<number> | null
}

export interface ViewPlace {
  readonly name: string
  readonly settings: DocumentSettings
  readonly regions: ScreenRegions
}

// Why: Content API hides two children (EL-20 ends with a drawn ancestor), Mobile Client folds below (hiddenUntilZoomIn).
const withShowModes = (groups: readonly TaskGroup[]): readonly TaskGroup[] =>
  groups.map((group) => {
    if (group.id === groupIdAt(39)) return { ...group, showMode: 'hidden' }
    if (group.id === groupIdAt(3)) return { ...group, showMode: 'hiddenUntilZoomIn' }
    return group
  })

const pinnedSettings: DocumentSettings = { ...MEASURING.documentSettings, pinnedTaskGroupIds: PINNED }

export const SCENES: readonly Scene[] = [
  { name: 'pinned', schedule: MEASURING.scheduleData, settings: pinnedSettings, shownTaskUids: null },
  {
    name: 'pinned-folded-filtered',
    schedule: { ...MEASURING.scheduleData, taskGroups: withShowModes(MEASURING.scheduleData.taskGroups ?? []) },
    settings: pinnedSettings,
    shownTaskUids: new Set((MEASURING.scheduleData.tasks ?? []).map((task) => task.uid).filter((uid) => uid % 7 !== 0)),
  },
]

const placedAt = (scene: Scene, leftEdgeDay: string, topEdgeTaskGroupId: string, percent: number): DocumentSettings => ({
  ...scene.settings,
  scrollPosition: { type: 'fixed', leftEdgeDay, leftEdgeDayOffsetPercent: 0, topEdgeTaskGroupId, topEdgeTaskGroupOffsetPercent: percent },
})

const dayAfter = (day: string, days: number): string => {
  const at = new Date(`${day}T00:00:00Z`)
  at.setUTCDate(at.getUTCDate() + days)
  return at.toISOString().slice(0, 10)
}

// Why: SCN-124 -- down by one step (half a task group) until three band heights, across by half the lanes three times.
export function viewPlacesOf(scene: Scene): readonly ViewPlace[] {
  const start = placedAt(scene, BASE_DAY, '', 0)
  const regions = regionsFromScreen(FULL_HD, start, 0)
  const laid = documentLayoutOf(scene.schedule, start, regions, undefined, undefined, scene.shownTaskUids)
  const bandHeight = laid.laidOut.pinnedBandHeight ?? 0
  const scrolling = laid.laidOut.taskGroups.filter((group) => group.isPinned !== true)
  const first = scrolling[0]?.y ?? 0
  const halfDays = Math.round(regions.taskGroupLanes.width / 2 / laid.laidOut.pxPerDay)
  const places: ViewPlace[] = []
  for (let across = 0; across < 3; across += 1) {
    const leftEdgeDay = dayAfter(BASE_DAY, across * halfDays)
    for (const group of scrolling) {
      if (group.y - first > bandHeight * 3) break
      for (const percent of [0, 50]) {
        const settings = placedAt(scene, leftEdgeDay, group.taskGroupId, percent)
        places.push({ name: `${leftEdgeDay}/${group.taskGroupId.slice(0, 8)}/${percent}`, settings, regions: regionsFromScreen(FULL_HD, settings, 0) })
      }
    }
  }
  return places
}

interface RecordedPoint {
  readonly x: number
  readonly y: number
}

export interface RecordedLine {
  readonly predecessorUid: number
  readonly successorUid: number
  readonly elision: string
  readonly points: readonly RecordedPoint[]
  readonly drawnPoints: readonly RecordedPoint[]
  readonly head?: readonly RecordedPoint[]
  readonly wholeRouteHead?: readonly RecordedPoint[]
  readonly continuation: {
    readonly dots: readonly RecordedPoint[]
    readonly radius: number
    readonly farUid: number
    readonly far: {
      readonly isAcrossInTaskGroupLanes: boolean
      readonly isDownInTaskGroupPlace: boolean
      readonly taskGroupId: string
      readonly middleX: number
      readonly unplacedTaskGroupDepth: number | null
      readonly foldedRowId: string | null
    }
  } | null
}

// Why: the SVG prints every coordinate to 0.01 px (rounded in SvgRenderer), so a record to 0.01 px is the drawn picture.
const px = (value: number): string => (Math.round(value * 100) / 100).toString()
const pathText = (points: readonly RecordedPoint[] | undefined): string => (points ?? []).map((one) => `${px(one.x)},${px(one.y)}`).join(' ')

const digestOf = (text: string): string => createHash('sha256').update(text).digest('hex').slice(0, 16)

// Spec: SCN-124, EL-3, EL-4, EL-5, EL-9, EL-11, EL-12
export function lineDigestOf(lines: readonly RecordedLine[]): string {
  return digestOf(lines.map((line) => {
    const mark = line.continuation
    const far = mark === null ? '' : [
      pathText(mark.dots), px(mark.radius), mark.farUid, mark.far.isAcrossInTaskGroupLanes, mark.far.isDownInTaskGroupPlace,
      mark.far.taskGroupId, px(mark.far.middleX), mark.far.unplacedTaskGroupDepth, mark.far.foldedRowId,
    ].join('|')
    return `${line.predecessorUid}>${line.successorUid} ${line.elision} [${pathText(line.drawnPoints)}] [${pathText(line.head)}] ${far}`
  }).join('\n'))
}

// Spec: SCN-124, EL-19
export function routeDigestOf(lines: readonly RecordedLine[]): string {
  return digestOf(lines.map((line) => `${line.predecessorUid}>${line.successorUid} [${pathText(line.points)}] [${pathText(line.wholeRouteHead)}]`).join('\n'))
}
