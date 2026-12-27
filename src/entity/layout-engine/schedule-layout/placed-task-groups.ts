// File: ScheduleLayout: the task groups to draw: hidden task groups and those below one dropped, pins kept, the rest in tree order (LC-1).
// @unit      UF-138  (docs/spec/05-07-design.md, table T-075)
// @component ScheduleLayout, layer layoutEngine (table T-062)
// @purity    pure

import { SETTINGS_CONSTANTS } from '../../document-model/document-settings/document-settings'
import { bySiblingIndex, type ScheduleData, type TaskGroup } from '../../document-model/schedule/schedule'
import { allOneLevelTargetsOf, isAllOneLevelArmed, keptInViewByShowMode } from './group-level-of-detail'
import type { AllOneLevelPress, AllOneLevelTarget } from './group-level-of-detail'

const NO_ROWS: readonly never[] = []
const NO_PINS: ReadonlySet<string> = new Set()

// Spec: TD-8, TV-1, AT-61
// Why: a task group is kept when it or a descendant carries a shown task; its ancestors then stand as headings.
/** @purity pure */
function taskGroupsCarryingShown(schedule: ScheduleData, shown: ReadonlySet<number>, byId: ReadonlyMap<string, TaskGroup>): ReadonlySet<string> {
  const kept = new Set<string>()
  for (const task of schedule.tasks ?? NO_ROWS) {
    if (!shown.has(task.uid)) continue
    let foundAt: string | null = task.grs.taskGroupId
    for (let guard = 0; foundAt !== null && !kept.has(foundAt) && guard <= SETTINGS_CONSTANTS.maxGroupDepth; guard++) {
      kept.add(foundAt)
      foundAt = byId.get(foundAt)?.parentTaskGroupId ?? null
    }
  }
  return kept
}

// Spec: LC-1, HR-2, T-329, TD-8
// Trap: TD-8 never writes showMode: the shown set only drops task groups from this answer (MUST NOT of TD-8).
/** @purity pure */
export function placedTaskGroupsOf(
  schedule: ScheduleData,
  shownTaskUids: ReadonlySet<number> | null = null,
  pinnedIds: ReadonlySet<string> = NO_PINS,
): readonly (TaskGroup & { depth: number })[] {
  const taskGroups = schedule.taskGroups ?? NO_ROWS
  const byId = new Map(taskGroups.map((glyph) => [glyph.id, glyph]))
  const placedTaskGroups: (TaskGroup & { depth: number })[] = []
  const carrying = shownTaskUids === null ? null : taskGroupsCarryingShown(schedule, shownTaskUids, byId)

  for (const group of taskGroups) {
    const dropped = isDroppedByShowMode(group, byId, pinnedIds) || (carrying !== null && !carrying.has(group.id))
    if (!dropped) placedTaskGroups.push({ ...group, depth: depthOf(group, byId) })
  }
  return inTreeOrder(placedTaskGroups, byId)
}

// Why: nearest first, stopping at a missing parent or past the deepest level, so a broken chain cannot loop.
/** @purity pure */
function ancestorsOf(group: TaskGroup, byId: ReadonlyMap<string, TaskGroup>): readonly TaskGroup[] {
  const out: TaskGroup[] = []
  for (let foundAt = group.parentTaskGroupId, guard = 0; foundAt !== undefined && guard <= SETTINGS_CONSTANTS.maxGroupDepth; guard++) {
    const parent = byId.get(foundAt)
    if (parent === undefined) break
    out.push(parent)
    foundAt = parent.parentTaskGroupId
  }
  return out
}

/** @purity pure */
function depthOf(group: TaskGroup, byId: ReadonlyMap<string, TaskGroup>): number {
  return 1 + ancestorsOf(group, byId).length
}

// Spec: AT-153
const HIDING_SHOW_MODES: ReadonlySet<TaskGroup['showMode']> = new Set(['hidden', 'hiddenUntilZoomIn'])

// Spec: TD-1, TD-2, TD-3, LC-1, EL-20, AT-153, FR-098, IMPS-779, HR-1a, IMPS-1983, IMPS-1986, IMPS-1991
// Why: the one reading of a person's hide: the drawn task groups and the dependency ends both ask it (DFC-1221).
// Why: a pin beats its own hide and every hide above it (CR-862), so one deep task group stays in view;
// the pin draws only that task group, never its ancestors or children.
// Why: else an ancestor's hide wins over the task group's own value, kept as written; the root holds no value.
/** @purity pure */
export function isDroppedByShowMode(group: TaskGroup, byId: ReadonlyMap<string, TaskGroup>, pinnedIds: ReadonlySet<string> = NO_PINS): boolean {
  if (pinnedIds.has(group.id)) return false
  if (HIDING_SHOW_MODES.has(group.showMode)) return true
  return ancestorsOf(group, byId).some((parent) => HIDING_SHOW_MODES.has(parent.showMode))
}

// Spec: LC-9, AT-55, EL-20
// Why: exported so the geometry places an EL-20 end with no drawn ancestor by this same order, not a second walk.
/** @purity pure */
export function inTreeOrder<T extends TaskGroup>(
  rows: readonly T[], byId: ReadonlyMap<string, TaskGroup>,
): readonly T[] {
  const childrenOf = new Map<string | null, T[]>()
  for (const row of rows) {
    const parentId = row.parentTaskGroupId
    const parent = parentId !== undefined && byId.has(parentId) ? parentId : null
    const siblings = childrenOf.get(parent)
    if (siblings === undefined) childrenOf.set(parent, [row])
    else siblings.push(row)
  }
  for (const siblings of childrenOf.values()) siblings.sort(bySiblingIndex)

  const ordered: T[] = []
  const seen = new Set<string>()
  /** @purity pure */
  const walk = (parent: string | null): void => {
    for (const row of childrenOf.get(parent) ?? []) {
      if (seen.has(row.id)) continue
      seen.add(row.id)
      ordered.push(row)
      walk(row.id)
    }
  }
  walk(null)
  for (const row of rows) if (!seen.has(row.id)) ordered.push(row)
  return ordered
}

// Spec: HR-9, T-329, TD-1, TD-2, TD-3, TD-4, TD-6, TD-7, FR-018
// Why: no pin (HR-9): a pin keeps one row in view, so counting it would call every ancestor of a pinned deep row
// open; the schedule filter (TD-8) and the scroll are not read, as IMPS-1979 does not read them.
/** @purity pure */
function treePlacedTaskGroupIdsOf(taskGroups: readonly TaskGroup[], depthLimit: number): ReadonlySet<string> {
  const byId = new Map(taskGroups.map((taskGroup) => [taskGroup.id, taskGroup]))
  const unhidden = taskGroups.filter(/** @purity pure */ (taskGroup) => !isDroppedByShowMode(taskGroup, byId))
  const keptByShown = keptInViewByShowMode(unhidden)
  const placed = unhidden.filter((taskGroup) => depthOf(taskGroup, byId) <= depthLimit || keptByShown.has(taskGroup.id))
  return new Set(placed.map((taskGroup) => taskGroup.id))
}

// Spec: HR-9, HR-10, HF-22, HF-23, IMPS-1980
// Why: one reading for the press and both armings (the panel and the translator), so the shade never says otherwise.
/** @purity pure */
export function allOneLevelPressOf(
  taskGroups: readonly TaskGroup[],
  depthLimit: number,
  collapsedIds: ReadonlySet<string>,
  pinnedIds: ReadonlySet<string>,
  press: AllOneLevelPress,
): { readonly targets: readonly AllOneLevelTarget[]; readonly isArmed: boolean } {
  const targets = allOneLevelTargetsOf(taskGroups, treePlacedTaskGroupIdsOf(taskGroups, depthLimit), press)
  return { targets, isArmed: isAllOneLevelArmed(taskGroups, targets, collapsedIds, pinnedIds, press) }
}
