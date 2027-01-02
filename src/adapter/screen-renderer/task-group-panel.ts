// File: ScreenRenderer: Describes the Task Group Panel and the Task Group Title Tree inside it.
// @unit      UF-63   (docs/spec/05-07-design.md, table T-075)
// @component ScreenRenderer, layer Adapter (table T-062)
// @purity    pure

import type {
  DocumentSettings,
  DrawnSettings,
} from '../../entity/document-model/document-settings/document-settings'
import {
  PRINTED_TIME_ZONE,
  scheduleViolations,
  standardTimeZoneKeyOf,
  taskGroupDepthOf,
  taskGroupNameOf,
  type ScheduleData,
  type TaskGroup,
} from '../../entity/document-model/schedule/schedule'
import type { Selection } from '../../entity/document-model/selection/selection'
import {
  drawnSettingsOf,
  rulerFontSizePxOf,
  type ScreenRect,
  type ScreenRegions,
} from '../../entity/layout-engine/screen-regions/screen-regions'
import {
  allOneLevelPressOf,
  drawnTaskGroupDepthLimit,
  isDroppedByShowMode,
  keptInViewByShowMode,
  labelWidth,
  rulerTierOf,
  timeAxisOf,
  type LayoutInView,
} from '../../entity/layout-engine/schedule-layout/schedule-layout'
import type { ScreenSession } from '../../use-case/advance-screen-session/advance-screen-session'
import { GROUP_GRID_LINE_WIDTH_PX, rulerClockRowsOf } from '../svg-renderer/svg-renderer'
import { timeZoneAbbreviationOf } from './notifications'
import type {
  DisplayLanguage,
  IconId,
  RulerAbbreviation,
  TaskGroupButtons,
  TaskGroupTitle,
  TaskGroupPanel,
  ScreenViewReadings,
} from './screen-renderer'
import { displayLanguageOf, isCanvasElementShown, settingDefaultOf } from './screen-renderer'
import { iconLabel } from './tooltips'

interface PanelIndex extends OpenArming {
  readonly groupsById: ReadonlyMap<string, TaskGroup>
  readonly boxByTaskGroupId: ReadonlyMap<string, ScreenRect>
  readonly foldedTaskGroupCountByTaskGroupId: ReadonlyMap<string, number>
  readonly foldedTaskGroupCountAtLevelZero: number
  readonly taskGroupIdsHoldingAPersonsHide: ReadonlySet<string>
  readonly rootGroups: readonly TaskGroup[]
  readonly schedule: ScheduleData
  readonly panelWidthPx?: number | undefined
  // Spec: IV-25
  readonly runningLinkGroupIds?: ReadonlySet<string>
}

type IndexCore = Omit<PanelIndex, keyof OpenArming>

export interface TaskGroupDropCue {
  readonly lineY: number
  readonly lineIndentPx: number
  readonly isPastDepthCap?: boolean
}

export interface TaskGroupGrabCopy {
  readonly x: number
  readonly y: number
  readonly name: string
}

// Trap: optional so literals compile; an entry left out is named by its row ID.
export interface TaskGroupPanelEntryNames {
  readonly entryNames?: Readonly<Partial<Record<IconId, string>>>
}

const HEAD_ENTRIES: readonly IconId[] = ['IC-78', 'IC-92', 'IC-74', 'IC-173', 'IC-172', 'IC-93', 'IC-106']

const TASK_GROUP_ENTRIES: readonly IconId[] = ['IC-58', 'IC-59', 'IC-77', 'IC-90', 'IC-82', 'IC-91', 'IC-60']

// Spec: FR-038, T-109, HF-4, HF-10
/** @purity pure */
function entryNamesOf(language: DisplayLanguage): NonNullable<TaskGroupPanelEntryNames['entryNames']> {
  return Object.fromEntries([...HEAD_ENTRIES, ...TASK_GROUP_ENTRIES].map((icon) => [icon, iconLabel(icon, language)]))
}

interface OpenArming {
  readonly collapsedIds: ReadonlySet<string>
  readonly taskGroupIdsWithACollapsedTaskGroupBelow: ReadonlySet<string>
  readonly taskGroupIdsWithAChildToOpen: ReadonlySet<string>
  readonly taskGroupIdsWithATaskGroupToCollapseBelow: ReadonlySet<string>
  readonly hasATaskGroupToCollapse: boolean
  readonly hasACollapsedTaskGroup: boolean
  readonly hasACollapsedTopTaskGroup: boolean
  readonly canExpandAllOneLevel: boolean
  readonly canCollapseAllOneLevel: boolean
}

const TRUNCATION_MARK = '\u2026'

// Spec: IMPS-1964, IMPS-1966, IMPS-1252
/** @purity pure */
function availableLabelWidthPx(depth: number, settings: DrawnSettings, panelWidthPx: number | undefined): number {
  const roomForControlsPx = NOT_STORED_TASK_GROUP_CONTROL_SIZES['S-140']
  const roomForGrabStripPx =
    NOT_STORED_TASK_GROUP_GRAB_ROOM_SIZES['S-138'] * NOT_STORED_CHROME_SCALE['S-235'] +
    NOT_STORED_TASK_GROUP_GRAB_ROOM_SIZES['S-218']
  const available =
    (panelWidthPx ?? settings.taskGroupPanelWidthPx ?? settingDefaultOf<number>('taskGroupPanelWidthPx')) -
    depth * settings.taskGroupTitleIndentPx -
    roomForControlsPx -
    roomForGrabStripPx
  return Math.max(0, available)
}

// Spec: HF-5, FR-016, PI-37, T-252, DS-1, S-36, IMPS-1478
/** @purity pure */
export function taskGroupTitleFontPxOf(depth: number, settings: DocumentSettings): number {
  const drawn = drawnSettingsOf(settings)
  return depth === 1 ? drawn.taskGroupTitleFontPx * drawn.taskGroupTitleTopScale : drawn.taskGroupTitleFontPx
}

// Spec: IMPS-1967, FR-093, S-652, S-653
/** @purity pure */
function taskGroupNameWidth(text: string, fontSizePx: number): number {
  return labelWidth(
    text,
    fontSizePx,
    { halfWidthCharWidthOfFont: NOT_STORED_TASK_GROUP_NAME_SIZES['S-652'] },
    NOT_STORED_TASK_GROUP_NAME_SIZES['S-653'],
  )
}

// Spec: IMPS-1962, IMPS-1967, IMPS-1970, FR-093
/** @purity pure */
function labelCutToFit(text: string, availableWidthPx: number, fontSizePx: number): string {
  if (taskGroupNameWidth(text, fontSizePx) <= availableWidthPx) return text

  const widthForKeptPx = availableWidthPx - taskGroupNameWidth(TRUNCATION_MARK, fontSizePx)
  let keptWidthPx = 0
  let kept = ''
  for (const character of text) {
    const grown = keptWidthPx + taskGroupNameWidth(character, fontSizePx)
    if (grown > widthForKeptPx) break
    keptWidthPx = grown
    kept += character
  }
  return kept + TRUNCATION_MARK
}

// Trap: the maxGroupDepth cap is the only thing that ends this climb on a parentId ring.
/** @purity pure */
function taskGroupDepth(
  group: TaskGroup,
  groupsById: ReadonlyMap<string, TaskGroup>,
  settings: DrawnSettings,
): number {
  let depth = 1
  let parentId = group.parentTaskGroupId
  while (parentId !== undefined && depth < settings.maxGroupDepth) {
    const parent = groupsById.get(parentId)
    if (parent === undefined) return depth
    depth += 1
    parentId = parent.parentTaskGroupId
  }
  return depth
}

// Spec: HF-2, RS-28, IMPS-1979, IMPS-1981
// Trap: task-group-tree-entrances.ts arms IC-58 by this same test (isOpenAllBelowArmed); change both together.
/** @purity pure */
function isOpenAllBelowOn(group: TaskGroup, index: PanelIndex): boolean {
  return !index.collapsedIds.has(group.id) && index.taskGroupIdsWithACollapsedTaskGroupBelow.has(group.id)
}

// Spec: HF-1, HF-11, RS-29, IMPS-1979
/** @purity pure */
function taskGroupButtonsOf(group: TaskGroup, index: PanelIndex): TaskGroupButtons {
  return {
    canOpen: isOpenAllBelowOn(group, index),
    canClose: index.boxByTaskGroupId.has(group.id),
    canCloseBelow: !index.collapsedIds.has(group.id) && index.taskGroupIdsWithATaskGroupToCollapseBelow.has(group.id),
  }
}

type GrabbedTaskGroup = NonNullable<ScreenViewReadings['taskGroupGrabbedAt']>

// Spec: HF-15
// Why: the grabbed task group and every drawn one below it take the ground; they move as one (X-h of CR-772).
/** @purity pure */
function heldTaskGroupIdsOf(grabbed: GrabbedTaskGroup | null, groupsById: ReadonlyMap<string, TaskGroup>): ReadonlySet<string> {
  const held = new Set<string>()
  if (grabbed === null) return held
  for (const group of groupsById.values()) {
    const climbed = new Set<string>()
    for (let at: string | undefined = group.id; at !== undefined && !climbed.has(at); at = groupsById.get(at)?.parentTaskGroupId) {
      climbed.add(at)
      if (at === grabbed.taskGroupId) held.add(group.id)
    }
  }
  return held
}

// Spec: HF-15, S-599
/** @purity pure */
function grabCuesOf(
  grabbed: GrabbedTaskGroup | null,
  pointer: ScreenViewReadings['pointer'],
  schedule: ScheduleData,
): Pick<TaskGroupPanel, 'dropCue' | 'grabCopy'> {
  if (grabbed === null) return { dropCue: null, grabCopy: null }
  const placement = grabbed.placement
  const cue = placement === null ? null : { lineY: placement.gapY, lineIndentPx: placement.lineIndentPx }
  return {
    dropCue: cue === null || placement?.isPastDepthCap !== true ? cue : { ...cue, isPastDepthCap: true },
    grabCopy: pointer === null ? null : { x: pointer.x, y: pointer.y, name: taskGroupNameOf(schedule, grabbed.taskGroupId) },
  }
}

// Spec: IMPS-1954
/** @purity pure */
function taskGroupTitleOf(
  group: TaskGroup,
  box: ScreenRect,
  isPinned: boolean,
  index: PanelIndex,
  settings: DrawnSettings,
  chosenTaskGroupIds: ReadonlySet<string>,
  isHeld: boolean,
): TaskGroupTitle {
  const depth = taskGroupDepth(group, index.groupsById, settings)
  const fontSizePx = taskGroupTitleFontPxOf(depth, settings)
  const name = taskGroupNameOf(index.schedule, group.id)
  const wholeLabel = name === '' ? null : name
  const shownLabel =
    wholeLabel === null
      ? null
      : labelCutToFit(wholeLabel, availableLabelWidthPx(depth, settings, index.panelWidthPx), fontSizePx)

  return {
    taskGroupId: group.id,
    depth,
    box,
    indentPx: depth * settings.taskGroupTitleIndentPx,
    fontPx: fontSizePx,
    label: shownLabel,
    wholeLabel,
    isLabelTruncated: shownLabel !== null && shownLabel !== wholeLabel,
    taskGroupButtons: taskGroupButtonsOf(group, index),
    canOpenOneLevel: index.taskGroupIdsWithAChildToOpen.has(group.id),
    canAddChildTaskGroup: depth < settings.maxGroupDepth,
    isPinned,
    isSelected: chosenTaskGroupIds.has(group.id),
    foldedTaskGroupCount: index.foldedTaskGroupCountByTaskGroupId.get(group.id) ?? 0,
    hasPersonHiddenTaskGroupBelow: index.taskGroupIdsHoldingAPersonsHide.has(group.id),
    isHeld,
    ...hyperlinkPartOf(group, index.runningLinkGroupIds),
  }
}

// Spec: IV-25
// Why: the task group ids whose address runs in the page, as the document invariant reads them.
/** @purity pure */
function runningLinkGroupsOf(schedule: ScheduleData): ReadonlySet<string> {
  const groups = schedule.taskGroups ?? []
  const found = new Set<string>()
  for (const one of scheduleViolations(schedule, {}, ['IV-25'])) {
    const index = /^\/scheduleData\/taskGroups\/(\d+)\//.exec(one.at)?.[1]
    const group = index === undefined ? undefined : groups[Number(index)]
    if (group !== undefined) found.add(group.id)
  }
  return found
}

// Spec: HF-21
/** @purity pure */
function hyperlinkPartOf(group: TaskGroup, running: ReadonlySet<string> | undefined): Pick<TaskGroupTitle, 'hyperlink'> {
  const address = group.hyperlinkAddress?.trim() ?? ''
  if (address === '' || running?.has(group.id) === true) return {}
  const title = group.hyperlink?.trim() ?? ''
  return { hyperlink: { address, title: title === '' ? null : title } }
}

// Why: the task groups the picture places, off-screen ones included: a task group only scrolled away is drawn
// (decision 15 of CR-570). Without the reading, the on-screen boxes stand in for it.
/** @purity pure */
function placedRowIdsOf(readings: ScreenViewReadings): ReadonlySet<string> {
  const placed = readings.placedTaskGroupIds ?? readings.taskGroupBoxes.map((one) => one.taskGroupId)
  return new Set(placed)
}

// Spec: IMPS-1979, T-329, TD-1, TD-2, TD-3, TD-4, TD-5, TD-6, TD-7, FR-018
// Why: collapsed is what rows TD-1 to TD-7 do not draw -- a person's folds and retracts, the vertical zoom and
// the pins (BGQA17 5-3); a task group the schedule filter (TD-8) leaves out, or only scrolled away, does not.
// Why: a placed task group is drawn, so it is never collapsed; TD-7 reads the task groups TD-2 / TD-3 let through.
// Why: the depth is uncapped, as the layout reads it; the capped taskGroupDepth would call a too-deep one drawn.
/** @purity pure */
function collapsedIdsOf(
  taskGroups: readonly TaskGroup[],
  groupsById: ReadonlyMap<string, TaskGroup>,
  placed: ReadonlySet<string>,
  settings: DrawnSettings,
): ReadonlySet<string> {
  const pinned = new Set(settings.pinnedTaskGroupIds ?? [])
  const unhidden = taskGroups.filter(/** @purity pure */ (group) => !isDroppedByShowMode(group, groupsById, pinned))
  const unhiddenIds = new Set(unhidden.map((group) => group.id))
  const keptByShown = keptInViewByShowMode(unhidden)
  const depthLimit = drawnTaskGroupDepthLimit(settings)
  const collapsed = new Set<string>()
  for (const group of taskGroups) {
    if (placed.has(group.id)) continue
    const isPlacedByTheTree =
      unhiddenIds.has(group.id) &&
      (taskGroupDepthOf(groupsById, group) <= depthLimit || pinned.has(group.id) || keptByShown.has(group.id))
    if (!isPlacedByTheTree) collapsed.add(group.id)
  }
  return collapsed
}

// Trap: climbed guards a parentId ring; without it the climb never returns.
/** @purity pure */
function ancestorIdsOf(groups: readonly TaskGroup[], groupsById: ReadonlyMap<string, TaskGroup>): ReadonlySet<string> {
  const ancestorIds = new Set<string>()
  for (const group of groups) {
    const climbed = new Set<string>()
    for (let at = group.parentTaskGroupId; at !== undefined && !climbed.has(at);) {
      climbed.add(at)
      ancestorIds.add(at)
      at = groupsById.get(at)?.parentTaskGroupId
    }
  }
  return ancestorIds
}

// Spec: HF-22, HF-23, HR-9, HR-10, IMPS-1979, IMPS-1980
/** @purity pure */
function isAllOneLevelArmedIn(
  taskGroups: readonly TaskGroup[],
  collapsedIds: ReadonlySet<string>,
  settings: DrawnSettings,
  press: Parameters<typeof allOneLevelPressOf>[4],
): boolean {
  const pinned = new Set(settings.pinnedTaskGroupIds ?? [])
  return allOneLevelPressOf(taskGroups, drawnTaskGroupDepthLimit(settings), collapsedIds, pinned, press).isArmed
}

// Spec: HF-2, HF-10, HF-11, HF-12, HF-13, HF-16, HF-22, HF-23, RS-28, RS-29, RS-30, RS-31, IMPS-1979, IMPS-1981
// Trap: task-group-tree-entrances.ts arms IC-58, IC-74, IC-77, IC-90 and IC-92 by these same tests (isOpenAllBelowArmed,
// isEveryTaskGroupOpenArmed, hasATaskGroupToCollapseBelow, isOpenOneLevelArmed, commandFromRowExpanderOpenLevelZero); change both together.
/** @purity pure */
function openArmingOf(
  schedule: ScheduleData,
  settings: DrawnSettings,
  readings: ScreenViewReadings,
): OpenArming {
  const { taskGroups, groupsById } = taskGroupsIndexedOf(schedule)
  const collapsedIds = collapsedIdsOf(taskGroups, groupsById, placedRowIdsOf(readings), settings)
  const pinned = new Set(settings.pinnedTaskGroupIds ?? [])
  // Why: a press collapses one more only through an unpinned task group not collapsed yet (IMPS-1980).
  /** @purity pure */
  const isToCollapse = (group: TaskGroup): boolean => !collapsedIds.has(group.id) && !pinned.has(group.id)
  const taskGroupIdsWithACollapsedTaskGroupBelow = ancestorIdsOf(taskGroups.filter((group) => collapsedIds.has(group.id)), groupsById)
  const taskGroupIdsWithATaskGroupToCollapseBelow = ancestorIdsOf(taskGroups.filter(isToCollapse), groupsById)

  const taskGroupIdsWithAChildToOpen = new Set<string>()
  for (const child of taskGroups) {
    if (child.parentTaskGroupId !== undefined && collapsedIds.has(child.id)) taskGroupIdsWithAChildToOpen.add(child.parentTaskGroupId)
  }

  return {
    collapsedIds,
    taskGroupIdsWithACollapsedTaskGroupBelow,
    taskGroupIdsWithAChildToOpen,
    taskGroupIdsWithATaskGroupToCollapseBelow,
    hasATaskGroupToCollapse: taskGroups.some(isToCollapse),
    hasACollapsedTaskGroup: collapsedIds.size > 0,
    hasACollapsedTopTaskGroup: taskGroups.some((group) => group.parentTaskGroupId === undefined && collapsedIds.has(group.id)),
    canExpandAllOneLevel: isAllOneLevelArmedIn(taskGroups, collapsedIds, settings, 'expandAllOneLevel'),
    canCollapseAllOneLevel: isAllOneLevelArmedIn(taskGroups, collapsedIds, settings, 'collapseAllOneLevel'),
  }
}

/** @purity pure */
function panelIndexWithArmingOf(
  schedule: ScheduleData,
  settings: DrawnSettings,
  readings: ScreenViewReadings,
): PanelIndex {
  return {
    ...panelIndexOf(schedule, readings, placedRowIdsOf(readings)),
    ...openArmingOf(schedule, settings, readings),
    runningLinkGroupIds: runningLinkGroupsOf(schedule),
  }
}

// Trap: visited guards a parentId ring; without it the walk never returns.
/** @purity pure */
function deepestFirstOf(childrenByParentId: ReadonlyMap<string | undefined, readonly TaskGroup[]>): readonly TaskGroup[] {
  const orderedDeepestFirst: TaskGroup[] = []
  const visited = new Set<string>()
  /** @purity pure */
  const walkDeepestFirst = (parentId: string | undefined): void => {
    for (const child of childrenByParentId.get(parentId) ?? []) {
      if (visited.has(child.id)) continue
      visited.add(child.id)
      walkDeepestFirst(child.id)
      orderedDeepestFirst.push(child)
    }
  }
  walkDeepestFirst(undefined)
  return orderedDeepestFirst
}

type FoldedCounts = Pick<
  IndexCore,
  'foldedTaskGroupCountByTaskGroupId' | 'foldedTaskGroupCountAtLevelZero' | 'taskGroupIdsHoldingAPersonsHide'
>

// Spec: HF-12, HF-13, HF-18, FR-098
// Why: the count is every task group below not drawn, by a person's hide or by the depth (JDG-3692); a drawn pin adds
// none (CR-862). The caution band: one below is not drawn, and it or one on its way down is hidden by a person.
/** @purity pure */
function foldedCountsOf(
  childrenByParentId: ReadonlyMap<string | undefined, readonly TaskGroup[]>,
  placed: ReadonlySet<string>,
): FoldedCounts {
  const foldedTaskGroupCountByTaskGroupId = new Map<string, number>()
  const taskGroupIdsHoldingAPersonsHide = new Set<string>()
  /** @purity pure */
  const unplacedAtOrBelow = (child: TaskGroup): number =>
    (placed.has(child.id) ? 0 : 1) + (foldedTaskGroupCountByTaskGroupId.get(child.id) ?? 0)
  /** @purity pure */
  const holdsAPersonsHide = (child: TaskGroup): boolean =>
    (isFoldedChild(child) && unplacedAtOrBelow(child) > 0) || taskGroupIdsHoldingAPersonsHide.has(child.id)
  /** @purity pure */
  const unplacedBelow = (children: readonly TaskGroup[]): number =>
    children.reduce((count, child) => count + unplacedAtOrBelow(child), 0)
  for (const group of deepestFirstOf(childrenByParentId)) {
    const children = childrenByParentId.get(group.id) ?? []
    foldedTaskGroupCountByTaskGroupId.set(group.id, unplacedBelow(children))
    if (children.some(holdsAPersonsHide)) taskGroupIdsHoldingAPersonsHide.add(group.id)
  }
  const foldedTaskGroupCountAtLevelZero = unplacedBelow(childrenByParentId.get(undefined) ?? [])
  return { foldedTaskGroupCountByTaskGroupId, foldedTaskGroupCountAtLevelZero, taskGroupIdsHoldingAPersonsHide }
}

// Spec: HF-12, HF-13, HF-18
/** @purity pure */
function childrenByParentIdOf(taskGroups: readonly TaskGroup[]): ReadonlyMap<string | undefined, readonly TaskGroup[]> {
  const childrenByParentId = new Map<string | undefined, TaskGroup[]>()
  for (const group of taskGroups) {
    const siblings = childrenByParentId.get(group.parentTaskGroupId)
    if (siblings === undefined) childrenByParentId.set(group.parentTaskGroupId, [group])
    else siblings.push(group)
  }
  return childrenByParentId
}

// Spec: HF-18, AT-153
// Why: a person's hide (Retract Into Parent) or fold (Collapse Below) of the child; the root is no task group and
// holds no value.
/** @purity pure */
function isFoldedChild(child: TaskGroup): boolean {
  return child.showMode === 'hiddenUntilZoomIn' || child.showMode === 'hidden'
}

// Spec: HF-12, HF-13, HF-18
/** @purity pure */
function taskGroupsIndexedOf(schedule: ScheduleData): {
  readonly taskGroups: readonly TaskGroup[]
  readonly groupsById: ReadonlyMap<string, TaskGroup>
} {
  const taskGroups = schedule.taskGroups ?? []
  return { taskGroups, groupsById: new Map(taskGroups.map((group) => [group.id, group])) }
}

/** @purity pure */
function panelIndexOf(
  schedule: ScheduleData,
  readings: ScreenViewReadings,
  placed: ReadonlySet<string>,
): IndexCore {
  const { taskGroups, groupsById } = taskGroupsIndexedOf(schedule)
  const childrenByParentId = childrenByParentIdOf(taskGroups)

  const boxByTaskGroupId = new Map<string, ScreenRect>()
  for (const placed of readings.taskGroupBoxes) {
    if (boxByTaskGroupId.has(placed.taskGroupId)) continue
    boxByTaskGroupId.set(placed.taskGroupId, placed.box)
  }

  const rootGroups = childrenByParentId.get(undefined) ?? []
  return {
    groupsById,
    boxByTaskGroupId,
    ...foldedCountsOf(childrenByParentId, placed),
    rootGroups,
    schedule,
  }
}

// Spec: IMPS-181, IMPS-182, IMPS-183, IMPS-184, IMPS-185, IMPS-789, IMPS-1978
// Why: from the placed boxes, not a held task group's moved one: the schedule side's line stays put too.
/** @purity pure */
function groupGridLinesOf(
  described: readonly TaskGroupTitle[],
  index: PanelIndex,
  settings: DrawnSettings,
): readonly ScreenRect[] {
  if (!isCanvasElementShown(settings, 'scheduleCanvasElements.isTaskGroupGridLinesVisible')) return []
  const placedBoxes = described.flatMap((title) => index.boxByTaskGroupId.get(title.taskGroupId) ?? [])
  return placedBoxes.map((box) => ({
    x: box.x,
    y: box.y + box.height - GROUP_GRID_LINE_WIDTH_PX / 2,
    width: box.width,
    height: GROUP_GRID_LINE_WIDTH_PX,
  }))
}

/** @purity pure */
function pinnedIdsOf(settings: DrawnSettings): ReadonlySet<string> {
  return new Set(settings.pinnedTaskGroupIds ?? [])
}

// Spec: FR-085, FR-098
/** @purity pure */
export function taskGroupPanelFromSchedule(
  schedule: ScheduleData,
  storedSettings: DocumentSettings,
  _selection: Selection,
  session: ScreenSession,
  readings: ScreenViewReadings, panelWidthPx?: number,
): TaskGroupPanel {
  const settings = drawnSettingsOf(storedSettings)
  const index = { ...panelIndexWithArmingOf(schedule, settings, readings), panelWidthPx }
  const pinnedTaskGroupIds = pinnedIdsOf(settings)
  const chosenTaskGroupIds: ReadonlySet<string> = new Set(readings.selectedTaskGroupIds)
  const grabbed = readings.taskGroupGrabbedAt ?? null
  const heldIds = heldTaskGroupIdsOf(grabbed, index.groupsById)

  const pinnedTitles: TaskGroupTitle[] = []
  for (const taskGroupId of pinnedTaskGroupIds) {
    const group = index.groupsById.get(taskGroupId)
    const box = index.boxByTaskGroupId.get(taskGroupId)
    if (group === undefined || box === undefined) continue
    pinnedTitles.push(taskGroupTitleOf(group, box, true, index, settings, chosenTaskGroupIds, false))
  }

  const describedTaskGroupIds = new Set(pinnedTaskGroupIds)
  const titles: TaskGroupTitle[] = []
  for (const placed of readings.taskGroupBoxes) {
    if (describedTaskGroupIds.has(placed.taskGroupId)) continue
    const group = index.groupsById.get(placed.taskGroupId)
    if (group === undefined) continue
    describedTaskGroupIds.add(placed.taskGroupId)
    titles.push(taskGroupTitleOf(group, placed.box, false, index, settings, chosenTaskGroupIds, heldIds.has(group.id)))
  }

  const drawn = { pinnedTitles, titles, entryNames: entryNamesOf(displayLanguageOf(session)) }
  // Why: a head Collapse Below leaves every top-level task group folded and none drawn; the head still answers.
  if (pinnedTitles.length === 0 && titles.length === 0 && !index.rootGroups.some(isFoldedChild)) {
    return drawn
  }

  return {
    ...drawn,
    groupGridLines: groupGridLinesOf([...pinnedTitles, ...titles], index, settings),
    canOpenEveryTaskGroup: index.hasACollapsedTaskGroup,
    canCloseEveryTaskGroup: canCloseEveryTaskGroupIn(index),
    canOpenLevelZero: index.hasACollapsedTopTaskGroup,
    canExpandAllOneLevel: index.canExpandAllOneLevel,
    canCollapseAllOneLevel: index.canCollapseAllOneLevel,
    foldedTaskGroupCount: index.foldedTaskGroupCountAtLevelZero,
    ...grabCuesOf(grabbed, readings.pointer, schedule),
  }
}

// Spec: HF-12, IMPS-1108, IMPS-1112, IMPS-1979, IMPS-1980, T-328
// Why: faint while the press collapses none more: every task group is collapsed or a pin draws it (CR-862).
/** @purity pure */
function canCloseEveryTaskGroupIn(index: PanelIndex): boolean {
  return index.hasATaskGroupToCollapse
}

// Spec: FR-017, FR-156, S-313, EP-3, IMPS-715
// Why: each clock row of the ruler gets its zone's abbreviation in the blank over the panel, right-aligned S-313 in
// from the panel's right edge (as the head controls, HF-10); none while time of day is not shown.
/** @purity pure */
export function rulerAbbreviationsOf(
  regions: ScreenRegions,
  schedule: ScheduleData,
  storedSettings: DocumentSettings,
  language: DisplayLanguage,
): readonly RulerAbbreviation[] {
  const settings = drawnSettingsOf(storedSettings)
  if (settings.isTimeOfDayVisible !== true) return []
  const panel = regions.taskGroupPanel
  const tier = rulerTierOf(timeAxisOf(storedSettings, regions).pxPerDay, storedSettings)
  // Trap: read through ?.: views built from a partial schedule carry no project.
  const offset = schedule.scheduleDataTimeZone?.utcOffset
  const dataRegion = offset === undefined ? PRINTED_TIME_ZONE : standardTimeZoneKeyOf(offset)
  const width = Math.max(0, panel.width - NOT_STORED_TASK_GROUP_CONTROL_SIZES['S-313'])
  return rulerClockRowsOf(tier, settings, regions.timeRuler, dataRegion).map((row) => ({
    text: timeZoneAbbreviationOf(row.zoneKey, language),
    box: { x: panel.x, y: row.top, width, height: row.height },
    baseline: row.baseline,
    fontPx: rulerFontSizePxOf(settings),
  }))
}

// <generated -- do not edit by hand>
// Single source of truth:
//   docs/spec/_source/settings.json (table T-206)
// Rebuild: npm run gen   ||   npm run gen:check fails on drift.
// Spec: T-206
const NOT_STORED_TASK_GROUP_CONTROL_SIZES: {
  readonly 'S-140': number
  readonly 'S-313': number
} = {
  'S-140': 0,
  'S-313': 4,
}

// Spec: T-206
const NOT_STORED_TASK_GROUP_GRAB_ROOM_SIZES: {
  readonly 'S-138': number
  readonly 'S-218': number
} = {
  'S-138': 16,
  'S-218': 4,
}

// Spec: T-206
const NOT_STORED_TASK_GROUP_NAME_SIZES: {
  readonly 'S-652': number
  readonly 'S-653': number
} = {
  'S-652': 0.5,
  'S-653': 1,
}

// Spec: T-206
const NOT_STORED_CHROME_SCALE: {
  readonly 'S-235': number
} = {
  'S-235': 0.6667,
}
// </generated>

// Spec: SC-1, FR-098, IMPS-784
/** @purity pure */
export function onScreenTaskGroupBoxesOf(
  layout: LayoutInView,
  regions: ScreenRegions,
): readonly { readonly taskGroupId: string; readonly box: ScreenRect }[] {
  const scrollTop = layout.scrollAreaY ?? regions.taskGroupLanes.y
  return layout.taskGroups.flatMap(/** @purity pure */ (taskGroup) => {
    const top = Math.max(taskGroup.y, taskGroup.isPinned === true ? regions.taskGroupLanes.y : scrollTop)
    const bottom = Math.min(taskGroup.y + taskGroup.height, regions.taskGroupLanes.y + regions.taskGroupLanes.height)
    if (bottom <= top) return []
    return [
      {
        taskGroupId: taskGroup.taskGroupId,
        box: {
          x: regions.taskGroupPanel.x,
          y: top,
          width: regions.taskGroupPanel.width,
          height: bottom - top,
        },
      },
    ]
  })
}
