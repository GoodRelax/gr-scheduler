// File: ScreenRenderer: Describes the Task Group Panel and the Task Group Title Tree inside it.
// @unit      UF-63   (docs/spec/05-07-design.md, table T-075)
// @component ScreenRenderer, layer Adapter (table T-062)
// @purity    pure

import type {
  DocumentSettings,
  DrawnSettings,
} from '../../entity/document-model/document-settings/document-settings'
import { PRINTED_TIME_ZONE, scheduleViolations, standardTimeZoneKeyOf, taskGroupNameOf, type ScheduleData, type TaskGroup } from '../../entity/document-model/schedule/schedule'
import type { Selection } from '../../entity/document-model/selection/selection'
import {
  drawnSettingsOf,
  rulerFontSizePxOf,
  type ScreenRect,
  type ScreenRegions,
} from '../../entity/layout-engine/screen-regions/screen-regions'
import {
  charUnits,
  groupDepthLimit,
  keptInViewByShowMode,
  labelWidth,
  rulerTierOf,
  timeAxisOf,
  type ScheduleLayout,
} from '../../entity/layout-engine/schedule-layout/schedule-layout'
import type { ScreenSession } from '../../use-case/advance-screen-session/advance-screen-session'
import { GROUP_GRID_LINE_WIDTH_PX, rulerClockRowsOf } from '../svg-renderer/svg-renderer'
import { timeZoneAbbreviationOf } from './notices'
import type {
  DisplayLanguage,
  RulerAbbreviation,
  TaskGroupExpander,
  TaskGroupTitle,
  TaskGroupPanel,
  ScreenViewReadings,
} from './screen-renderer'
import { isCanvasElementShown, settingDefaultOf } from './screen-renderer'

interface PanelIndex extends OpenArming {
  readonly groupsById: ReadonlyMap<string, TaskGroup>
  readonly taskGroupIdsWithPlacedChildren: ReadonlySet<string>
  readonly placedTaskGroupIds: ReadonlySet<string>
  readonly boxByTaskGroupId: ReadonlyMap<string, ScreenRect>
  readonly foldedTaskGroupCountByTaskGroupId: ReadonlyMap<string, number>
  readonly foldedTaskGroupCountAtLevelZero: number
  readonly taskGroupIdsHoldingAPersonsHide: ReadonlySet<string>
  readonly rootGroups: readonly TaskGroup[]
  readonly schedule: ScheduleData
  // Spec: IV-25
  readonly runningLinkGroupIds?: ReadonlySet<string>
}

type IndexCore = Omit<PanelIndex, keyof OpenArming>

interface OpenArming {
  readonly taskGroupIdsWithAnUnplacedTaskGroupBelow: ReadonlySet<string>
  readonly taskGroupIdsWithAChildToOpen: ReadonlySet<string>
  readonly isAnyTaskGroupUnplaced: boolean
  readonly isATopTaskGroupUnplaced: boolean
}

const TRUNCATION_MARK = '\u2026'

// Spec: IMPS-1964, IMPS-1966
/** @purity pure */
function availableLabelWidthPx(depth: number, settings: DrawnSettings): number {
  const roomForControlsPx = NOT_STORED_TASK_GROUP_CONTROL_SIZES['S-140']
  const roomForGrabStripPx =
    NOT_STORED_TASK_GROUP_GRAB_ROOM_SIZES['S-138'] * NOT_STORED_CHROME_SCALE['S-235'] +
    NOT_STORED_TASK_GROUP_GRAB_ROOM_SIZES['S-218']
  const available =
    (settings.taskGroupPanelWidthPx ?? settingDefaultOf<number>('taskGroupPanelWidthPx')) -
    depth * settings.taskGroupTitleIndent -
    roomForControlsPx -
    roomForGrabStripPx
  return Math.max(0, available)
}

// Spec: HF-5, FR-016, PI-37, T-252, DS-1, S-36, IMPS-1478
/** @purity pure */
export function taskGroupTitleFontPxOf(depth: number, settings: DocumentSettings): number {
  const drawn = drawnSettingsOf(settings)
  return depth === 1 ? drawn.taskGroupTitleFont * drawn.taskGroupTitleTopScale : drawn.taskGroupTitleFont
}

// Spec: IMPS-1962, IMPS-1967, IMPS-1970
/** @purity pure */
function labelCutToFit(
  text: string,
  availableWidthPx: number,
  fontSizePx: number,
  settings: DrawnSettings,
): string {
  if (labelWidth(text, fontSizePx, settings) <= availableWidthPx) return text

  const unitWidthPx = fontSizePx * settings.labelCoef
  const widthForKeptPx = availableWidthPx - labelWidth(TRUNCATION_MARK, fontSizePx, settings)
  let units = 0
  let kept = ''
  for (const character of text) {
    const grown = units + charUnits(character)
    if (grown * unitWidthPx > widthForKeptPx) break
    units = grown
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

// Spec: HF-2, RS-28, T-329
// Trap: task-group-tree-entrances.ts arms IC-58 by this same test (isOpenAllBelowArmed); change both together.
/** @purity pure */
function isOpenAllBelowOn(group: TaskGroup, index: PanelIndex): boolean {
  return index.taskGroupIdsWithAnUnplacedTaskGroupBelow.has(group.id)
}

// Spec: HF-1
/** @purity pure */
function expanderOf(group: TaskGroup, index: PanelIndex): TaskGroupExpander {
  return {
    canOpen: isOpenAllBelowOn(group, index),
    canClose: index.boxByTaskGroupId.has(group.id),
    canCloseBelow: index.taskGroupIdsWithPlacedChildren.has(group.id),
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
  const landing = grabbed.landing
  const cue = landing === null ? null : { lineY: landing.gapY, lineIndentPx: landing.lineIndentPx }
  return {
    dropCue: cue === null || landing?.isPastDepthCap !== true ? cue : { ...cue, isPastDepthCap: true },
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
      : labelCutToFit(wholeLabel, availableLabelWidthPx(depth, settings), fontSizePx, settings)

  return {
    taskGroupId: group.id,
    depth,
    box,
    indentPx: depth * settings.taskGroupTitleIndent,
    fontPx: fontSizePx,
    label: shownLabel,
    wholeLabel,
    isLabelTruncated: shownLabel !== null && shownLabel !== wholeLabel,
    expander: expanderOf(group, index),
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

// Spec: HF-2, HF-10, HF-13, RS-28, RS-30, RS-31, T-329
// Trap: task-group-tree-entrances.ts arms IC-58, IC-74, IC-90 and IC-92 by these same tests (isOpenAllBelowArmed,
// isEveryTaskGroupOpenArmed, isOpenOneLevelArmed, commandFromRowExpanderOpenLevelZero); change both together.
// Why: a child counts for the one-level open unless it is drawn by the depth, a pin or a shown task group's path
// (decision 5 of CR-570). Every task group TD-6 / TD-7 keeps is placed, so the placed task groups are enough.
/** @purity pure */
function openArmingOf(
  schedule: ScheduleData,
  settings: DrawnSettings,
  readings: ScreenViewReadings,
): OpenArming {
  const placed = placedRowIdsOf(readings)
  const { taskGroups, groupsById } = taskGroupsIndexedOf(schedule)
  const taskGroupIdsWithAnUnplacedTaskGroupBelow = new Set<string>()
  for (const group of taskGroups) {
    if (placed.has(group.id)) continue
    // Trap: climbed guards a parentId ring; without it the climb never returns.
    const climbed = new Set<string>()
    for (let at = group.parentTaskGroupId; at !== undefined && !climbed.has(at);) {
      climbed.add(at)
      taskGroupIdsWithAnUnplacedTaskGroupBelow.add(at)
      at = groupsById.get(at)?.parentTaskGroupId
    }
  }

  const depthLimit = groupDepthLimit(settings)
  const pinned = new Set(settings.pinnedTaskGroupIds ?? [])
  const placedGroups = [...placed].flatMap((id) => groupsById.get(id) ?? [])
  const keptByExpanded = keptInViewByShowMode(placedGroups)
  const taskGroupIdsWithAChildToOpen = new Set<string>()
  for (const child of taskGroups) {
    if (child.parentTaskGroupId === undefined) continue
    const isDrawnWithoutTemporary =
      placed.has(child.id) &&
      (taskGroupDepth(child, groupsById, settings) <= depthLimit ||
        pinned.has(child.id) ||
        keptByExpanded.has(child.id))
    if (!isDrawnWithoutTemporary) taskGroupIdsWithAChildToOpen.add(child.parentTaskGroupId)
  }

  return {
    taskGroupIdsWithAnUnplacedTaskGroupBelow,
    taskGroupIdsWithAChildToOpen,
    isAnyTaskGroupUnplaced: taskGroups.some((group) => !placed.has(group.id)),
    isATopTaskGroupUnplaced: taskGroups.some((group) => group.parentTaskGroupId === undefined && !placed.has(group.id)),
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

  // Why: placed, not on the screen: a task group only scrolled away is drawn (IMPS-1981, DFC-3856).
  const taskGroupIdsWithPlacedChildren = new Set<string>()
  for (const group of taskGroups) {
    if (group.parentTaskGroupId === undefined) continue
    if (!placed.has(group.id)) continue
    taskGroupIdsWithPlacedChildren.add(group.parentTaskGroupId)
  }

  const rootGroups = childrenByParentId.get(undefined) ?? []
  return {
    groupsById,
    taskGroupIdsWithPlacedChildren,
    placedTaskGroupIds: placed,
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
  _session: ScreenSession,
  readings: ScreenViewReadings,
): TaskGroupPanel {
  const settings = drawnSettingsOf(storedSettings)
  const index = panelIndexWithArmingOf(schedule, settings, readings)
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

  // Why: a head Collapse Below leaves every top-level task group folded and none drawn; the head still answers.
  if (pinnedTitles.length === 0 && titles.length === 0 && !index.rootGroups.some(isFoldedChild)) {
    return { pinnedTitles, titles }
  }

  return {
    pinnedTitles,
    titles,
    groupGridLines: groupGridLinesOf([...pinnedTitles, ...titles], index, settings),
    canOpenEveryTaskGroup: index.isAnyTaskGroupUnplaced,
    canCloseEveryTaskGroup: canCloseEveryTaskGroupIn(index),
    canOpenLevelZero: index.isATopTaskGroupUnplaced,
    foldedTaskGroupCount: index.foldedTaskGroupCountAtLevelZero,
    ...grabCuesOf(grabbed, readings.pointer, schedule),
  }
}

// Spec: HF-12, IMPS-1108, IMPS-1112, IMPS-1981, T-328
// Why: a pin draws a top-level task group whose own value already hides it (CR-862), so a drawn top level alone
// does not mean the press writes; the head's Collapse Below writes only to a shown or automatic task group.
/** @purity pure */
function canCloseEveryTaskGroupIn(index: PanelIndex): boolean {
  if (!index.rootGroups.some((taskGroup) => index.placedTaskGroupIds.has(taskGroup.id))) return false
  return [...index.groupsById.values()].some(/** @purity pure */ (taskGroup) => {
    const showMode = taskGroup.showMode ?? 'automatic'
    return showMode === 'shown' || showMode === 'automatic'
  })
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
const NOT_STORED_CHROME_SCALE: {
  readonly 'S-235': number
} = {
  'S-235': 0.6667,
}
// </generated>

// Spec: SC-1, FR-098, IMPS-784
/** @purity pure */
export function drawnTaskGroupBoxesOf(
  layout: ScheduleLayout,
  regions: ScreenRegions,
): readonly { readonly taskGroupId: string; readonly box: ScreenRect }[] {
  const scrollTop = layout.scrollAreaY ?? regions.taskGroupArea.y
  return layout.taskGroups.flatMap(/** @purity pure */ (taskGroup) => {
    const top = Math.max(taskGroup.y, taskGroup.isPinned === true ? regions.taskGroupArea.y : scrollTop)
    const bottom = Math.min(taskGroup.y + taskGroup.height, regions.taskGroupArea.y + regions.taskGroupArea.height)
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
