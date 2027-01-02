// File: InputCommandTranslator: a grabbed task group carried by HF-15 and landed as one parent-and-order write.
// @unit      UF-97   (docs/spec/05-07-design.md, table T-075)
// @component InputCommandTranslator, layer Adapter (table T-062)
// @purity    pure

import { SETTINGS_CONSTANTS } from '../../entity/document-model/document-settings/document-settings'
import { bySiblingIndex, taskGroupDepthOf, type TaskGroup } from '../../entity/document-model/schedule/schedule'
import { showModeWritesFor, type DocumentCommand } from '../../use-case/edit-document/edit-document'
import { displayRatioOf, type ScreenRect } from '../../entity/layout-engine/screen-regions/screen-regions'
import type { PointerInput, WheelInput } from './input-source'
import {
  CONSUMED_ELSEWHERE,
  NOT_STORED_TASK_GROUP_GRAB_SIZES,
  UNASSIGNED,
  acted,
  changed,
  hasDraggedPastThreshold,
  isCombo,
  parentIdOf,
  scrollAreaTopOf,
  type InputContext,
  type PointerPress,
  type TaskGroupGrabPlacement,
  type TranslatedInput,
  settingsOf,
  taskGroupsById,
  scheduleDataOf,
} from './input-command-translator'
import { taskGroupTurnedTo } from './wheel-input'

export type { TaskGroupGrabPlacement } from './input-command-translator'

interface TaskGroupGrabTree {
  readonly byId: ReadonlyMap<string, TaskGroup>
  readonly childrenOf: ReadonlyMap<string | null, readonly TaskGroup[]>
  readonly heldId: string
}

interface TaskGroupGrabRow {
  readonly taskGroup: TaskGroup
  readonly depth: number
  readonly box: Pick<ScreenRect, 'y' | 'height'>
}

/** @purity pure */
function taskGroupGrabTreeOf(taskGroups: readonly TaskGroup[], heldId: string): TaskGroupGrabTree {
  const byId = taskGroupsById(taskGroups)
  const childrenOf = new Map<string | null, TaskGroup[]>()
  for (const one of taskGroups) {
    const siblings = childrenOf.get(parentIdOf(one)) ?? []
    siblings.push(one)
    childrenOf.set(parentIdOf(one), siblings)
  }
  for (const siblings of childrenOf.values()) siblings.sort(bySiblingIndex)
  return { byId, childrenOf, heldId }
}

// Trap: CM-73 reads a rank among the siblings with the held one taken out, not the `siblingIndex` column.
/** @purity pure */
function siblingsWithoutHeld(tree: TaskGroupGrabTree, parentId: string | null): readonly TaskGroup[] {
  return (tree.childrenOf.get(parentId) ?? []).filter((one) => one.id !== tree.heldId)
}

/** @purity pure */
function heldSubtreeOf(tree: TaskGroupGrabTree): { readonly ids: ReadonlySet<string>; readonly height: number } {
  const ids = new Set<string>()
  let level: readonly string[] = [tree.heldId]
  let height = 0
  while (level.length > 0) {
    height += 1
    for (const id of level) ids.add(id)
    level = level.flatMap((id) => (tree.childrenOf.get(id) ?? []).map((one) => one.id)).filter((id) => !ids.has(id))
  }
  return { ids, height }
}

// Spec: HF-15, HR-6, FR-018, FR-098
// Trap: count a row scrolled out, or the gap over the first row shown is the tree's head; a pinned row is out of its place.
/** @purity pure */
function taskGroupGrabRowsOf(context: InputContext, tree: TaskGroupGrabTree, held: ReadonlySet<string>): readonly TaskGroupGrabRow[] {
  const pinned = new Set(settingsOf(context.document).pinnedTaskGroupIds ?? [])
  const rows: TaskGroupGrabRow[] = []
  const shownBoxOf = new Map((context.onScreenTaskGroupBoxes ?? []).map((one) => [one.taskGroupId, one.box]))
  for (const placed of context.layout.taskGroups) {
    const taskGroup = tree.byId.get(placed.taskGroupId)
    if (taskGroup === undefined || held.has(taskGroup.id) || pinned.has(taskGroup.id)) continue
    rows.push({ taskGroup, depth: taskGroupDepthOf(tree.byId, taskGroup), box: shownBoxOf.get(taskGroup.id) ?? placed })
  }
  return rows
}

/** @purity pure */
function taskGroupGrabPlaceOf(
  tree: TaskGroupGrabTree,
  above: TaskGroupGrabRow | null,
  depth: number,
  placedIds: ReadonlySet<string>,
): Pick<TaskGroupGrabPlacement, 'parentId' | 'order' | 'isIntoFoldedParent'> {
  if (above === null) return { parentId: null, order: 0, isIntoFoldedParent: false }
  if (depth === above.depth + 1) {
    // Why: into a folded task group as its last child, behind the children out of view; an open one takes it first.
    const isFolded = isFoldedIn(tree, above.taskGroup.id, placedIds)
    const order = isFolded ? siblingsWithoutHeld(tree, above.taskGroup.id).length : 0
    return { parentId: above.taskGroup.id, order, isIntoFoldedParent: isFolded }
  }
  let branch = above.taskGroup
  for (let at = above.depth; at > depth; at--) {
    const branchParentId = parentIdOf(branch)
    const parent = branchParentId === null ? undefined : tree.byId.get(branchParentId)
    if (parent === undefined) break
    branch = parent
  }
  const rank = siblingsWithoutHeld(tree, parentIdOf(branch)).findIndex((one) => one.id === branch.id)
  return { parentId: parentIdOf(branch), order: rank + 1, isIntoFoldedParent: false }
}

// Why: folded is "no child is drawn", whatever hides them (a person's value or the depth); the picture is read.
/** @purity pure */
function isFoldedIn(tree: TaskGroupGrabTree, taskGroupId: string, placedIds: ReadonlySet<string>): boolean {
  const children = siblingsWithoutHeld(tree, taskGroupId)
  return children.length > 0 && children.every((one) => !placedIds.has(one.id))
}

// Why: a task group dropped under another parent is shown there unless that parent is folded (HF-15); siblings keep their values.
/** @purity pure */
function droppedShowModeWrites(context: InputContext, heldTaskGroupId: string, placement: TaskGroupGrabPlacement): readonly DocumentCommand[] {
  const data = scheduleDataOf(context)
  const held = (data.taskGroups ?? []).find((one) => one.id === heldTaskGroupId)
  const isReparent = held !== undefined && parentIdOf(held) !== placement.parentId
  const { isIntoFoldedParent } = placement
  return showModeWritesFor(data, { type: 'taskGroupDropped', taskGroupId: heldTaskGroupId, isReparent, isIntoFoldedParent })
}

// Trap: the DRAWN S-37 (DS-1), or the line falls behind the hand by the display ratio.
/** @purity pure */
function drawnTaskGroupIndentOf(context: InputContext): number {
  return SETTINGS_CONSTANTS.taskGroupTitleIndentPx * displayRatioOf(settingsOf(context.document))
}

// Spec: HF-15, S-37, FR-004, HM-3a, IMPS-1973, AT-55
// Why: returns the parent and the order of taskGroupGrabPlaceOf, with the depth and the line position added.
/** @purity pure */
export function taskGroupGrabPlacementAt(
  context: InputContext,
  heldGroupId: string,
  at: { readonly x: number; readonly y: number },
  press: PointerPress,
): TaskGroupGrabPlacement | null {
  const tree = taskGroupGrabTreeOf((scheduleDataOf(context).taskGroups ?? []), heldGroupId)
  const held = tree.byId.get(heldGroupId)
  if (held === undefined) return null
  const subtree = heldSubtreeOf(tree)
  const rows = taskGroupGrabRowsOf(context, tree, subtree.ids)
  const areaTop = scrollAreaTopOf(context)
  const areaBottom = context.regions.taskGroupLanes.y + context.regions.taskGroupLanes.height
  const handY = Math.max(areaTop, Math.min(areaBottom, at.y))
  const gap = rows.filter((row) => row.box.y + row.box.height / 2 < handY).length
  const above = rows[gap - 1] ?? null
  const below = rows[gap] ?? null
  const lowest = below === null ? 1 : below.depth
  // Why: only the held task group itself stays within S-125; a subtree reaching past it is asked on release (QN-16).
  const highest = Math.min(above === null ? 1 : above.depth + 1, SETTINGS_CONSTANTS.maxGroupDepth)
  if (highest < lowest) return null
  const indent = drawnTaskGroupIndentOf(context)
  const steps = indent > 0 ? Math.round((at.x - press.at.x) / indent) : 0
  const depth = Math.max(lowest, Math.min(highest, taskGroupDepthOf(tree.byId, held) + steps))
  const gapY = Math.max(areaTop, above !== null ? above.box.y + above.box.height : (below?.box.y ?? at.y))
  const isPastDepthCap = depth + subtree.height - 1 > SETTINGS_CONSTANTS.maxGroupDepth
  const placedIds = new Set(context.layout.taskGroups.map((one) => one.taskGroupId))
  return { ...taskGroupGrabPlaceOf(tree, above, depth, placedIds), depth, gapY, lineIndentPx: depth * indent, isPastDepthCap }
}

type TaskGroupMove = Extract<DocumentCommand, { readonly type: 'moveTaskGroup' }>

// Why: a top landing stores no parent (CR-851); the folder's own landing names it null.
/** @purity pure */
function moveOf(taskGroupId: string, parentId: string | null, order: number): TaskGroupMove {
  return parentId === null
    ? { type: 'moveTaskGroup', taskGroupId, siblingIndex: order }
    : { type: 'moveTaskGroup', taskGroupId, parentTaskGroupId: parentId, siblingIndex: order }
}

/** @purity pure */
function parentOfMove(move: TaskGroupMove): string | null {
  return move.parentTaskGroupId ?? null
}

interface TaskGroupLift {
  readonly taskGroupId: string
  readonly parentId: string | null
  readonly afterId: string
}

// Spec: HF-15, QN-16
/** @purity pure */
function taskGroupLiftsOf(tree: TaskGroupGrabTree, placement: Pick<TaskGroupGrabPlacement, 'parentId' | 'depth'>): readonly TaskGroupLift[] {
  const cap = SETTINGS_CONSTANTS.maxGroupDepth
  const lifts: TaskGroupLift[] = []
  const chain: (string | null)[] = []
  chain[placement.depth - 1] = placement.parentId
  /** @purity pure */
  const walk = (id: string, depth: number): void => {
    chain[depth] = id
    const parentId = chain[cap - 1]
    const afterId = chain[cap]
    if (depth > cap && parentId !== undefined && afterId !== undefined && afterId !== null) lifts.push({ taskGroupId: id, parentId, afterId })
    for (const child of tree.childrenOf.get(id) ?? []) walk(child.id, depth + 1)
  }
  walk(tree.heldId, placement.depth)
  return lifts
}

// Spec: HF-15, CM-73
/** @purity pure */
function childIdsOf(tree: TaskGroupGrabTree): Map<string | null, string[]> {
  return new Map([...tree.childrenOf].map(([parentId, children]) => [parentId, children.map((one) => one.id)]))
}

// Spec: HF-15, CM-73
/** @purity pure */
function withChildPlaced(childIds: Map<string | null, string[]>, id: string, from: string | null, to: string | null, at: number): void {
  childIds.set(from, (childIds.get(from) ?? []).filter((one) => one !== id))
  const siblings = childIds.get(to) ?? []
  childIds.set(to, [...siblings.slice(0, at), id, ...siblings.slice(at)])
}

// Spec: HF-15, QN-16, CM-73, HM-3a, HM-12, AT-55
// Why: read after the held move, in tree order; each order is CM-73's rank among the new siblings.
/** @purity pure */
export function taskGroupLiftMovesAfter(
  taskGroups: readonly TaskGroup[],
  heldGroupId: string,
  placement: Pick<TaskGroupGrabPlacement, 'parentId' | 'order' | 'depth'>,
): readonly TaskGroupMove[] {
  const tree = taskGroupGrabTreeOf(taskGroups, heldGroupId)
  const heldGroup = tree.byId.get(heldGroupId)
  if (heldGroup === undefined) return []
  const heldParentId = parentIdOf(heldGroup)
  const childIds = childIdsOf(tree)
  withChildPlaced(childIds, heldGroupId, heldParentId, placement.parentId, placement.order)
  const lastPlacedAfter = new Map<string, string>()
  const commands: TaskGroupMove[] = []
  for (const lift of taskGroupLiftsOf(tree, placement)) {
    const liftedGroup = tree.byId.get(lift.taskGroupId)
    const from = liftedGroup === undefined ? null : parentIdOf(liftedGroup)
    const siblings = (childIds.get(lift.parentId) ?? []).filter((id) => id !== lift.taskGroupId)
    const order = siblings.indexOf(lastPlacedAfter.get(lift.afterId) ?? lift.afterId) + 1
    withChildPlaced(childIds, lift.taskGroupId, from, lift.parentId, order)
    lastPlacedAfter.set(lift.afterId, lift.taskGroupId)
    commands.push(moveOf(lift.taskGroupId, lift.parentId, order))
  }
  return commands
}

// Spec: HF-15, QN-16, CM-73, HM-3a
// Why: lifts first and the held move last, so no command passes S-125 when it lands (JDG-2414); each
// order ranks the final tree of taskGroupLiftMovesAfter among the siblings standing at that moment.
/** @purity pure */
function liftsThenMoveOf(
  tree: TaskGroupGrabTree,
  lifts: readonly TaskGroupMove[],
  placement: Pick<TaskGroupGrabPlacement, 'parentId' | 'order'>,
): readonly TaskGroupMove[] {
  const heldId = tree.heldId
  const parentsNow = (): Map<string, string | null> => new Map([...tree.byId.values()].map((one) => [one.id, parentIdOf(one)]))
  const final = childIdsOf(tree)
  const parentNow = parentsNow()
  withChildPlaced(final, heldId, parentNow.get(heldId) ?? null, placement.parentId, placement.order)
  for (const lift of lifts) {
    withChildPlaced(final, lift.taskGroupId, parentNow.get(lift.taskGroupId) ?? null, parentOfMove(lift), lift.siblingIndex)
    parentNow.set(lift.taskGroupId, parentOfMove(lift))
  }
  const standing = childIdsOf(tree)
  const parentAt = parentsNow()
  /** @purity pure */
  const placedMoveOf = (taskGroupId: string, parentId: string | null): TaskGroupMove => {
    const finalSiblings = final.get(parentId) ?? []
    const present = new Set((standing.get(parentId) ?? []).filter((id) => id !== taskGroupId))
    const order = finalSiblings.slice(0, finalSiblings.indexOf(taskGroupId)).filter((id) => present.has(id)).length
    withChildPlaced(standing, taskGroupId, parentAt.get(taskGroupId) ?? null, parentId, order)
    parentAt.set(taskGroupId, parentId)
    return moveOf(taskGroupId, parentId, order)
  }
  return [...lifts.map((lift) => placedMoveOf(lift.taskGroupId, parentOfMove(lift))), placedMoveOf(heldId, placement.parentId)]
}

// Spec: HF-15, S-597, S-598
/** @purity pure */
export function taskGroupGrabScrollSpeedAt(pointerY: number, panelTop: number, panelBottom: number): number {
  const band = NOT_STORED_TASK_GROUP_GRAB_SIZES['S-597']
  const fastest = NOT_STORED_TASK_GROUP_GRAB_SIZES['S-598']
  if (!(band > 0)) return 0
  const fromTop = pointerY - panelTop
  if (fromTop < band) return -fastest * Math.min(1, (band - fromTop) / band)
  const fromBottom = panelBottom - pointerY
  if (fromBottom < band) return fastest * Math.min(1, (band - fromBottom) / band)
  return 0
}

// Spec: HF-15, MK-1
// Why: WS-2 refuses a write mid-gesture, so the turn is handed to the shell to hold until release.
/** @purity pure */
export function taskGroupGrabWheel(input: WheelInput, context: InputContext): TranslatedInput | null {
  const press = context.pressed
  if (press === null || grabbedTaskGroupId(press) === null) return null
  if (!isCombo(input.modifiers, false, false, false) || input.scrollPx.y === 0) return CONSUMED_ELSEWHERE
  return acted({ kind: 'scrollTaskGroupGrab', to: taskGroupTurnedTo(context, input.scrollPx.y) })
}

/** @purity pure */
export function grabbedTaskGroupId(press: PointerPress): string | null {
  const on = press.on
  // Trap: a pinned task group is refused only because the surface draws no strip on it.
  if (on === null || on.isTaskGroupGrabStrip !== true) return null
  return on.taskGroupId
}

// Why: once carried, a hand brought back within S-208 still carries; it no longer chooses.
/** @purity pure */
function isTaskGroupGrabCarried(press: PointerPress, at: PointerInput): boolean {
  return press.isTaskGroupGrabCarried === true || hasDraggedPastThreshold(press, at)
}

// Spec: HF-15
/** @purity pure */
export function taskGroupGrabFollow(input: PointerInput, context: InputContext): TranslatedInput {
  const press = context.pressed
  if (press === null) return UNASSIGNED
  const taskGroupId = grabbedTaskGroupId(press)
  // Why: a caller that does not record the carry cannot hold it (as `paletteFollow` refuses).
  if (taskGroupId === null || press.isTaskGroupGrabCarried === undefined) return UNASSIGNED
  if (!isTaskGroupGrabCarried(press, input)) return UNASSIGNED
  const area = context.regions.taskGroupLanes
  return acted({
    kind: 'followTaskGroupGrab',
    taskGroupId,
    placement: taskGroupGrabPlacementAt(context, taskGroupId, input, press),
    scrollSpeed: taskGroupGrabScrollSpeedAt(input.y, area.y, area.y + area.height),
  })
}

/** @purity pure */
function isWhereItStands(context: InputContext, heldTaskGroupId: string, placement: TaskGroupGrabPlacement): boolean {
  const taskGroups = (scheduleDataOf(context).taskGroups ?? [])
  const held = taskGroups.find((one) => one.id === heldTaskGroupId)
  if (held === undefined || parentIdOf(held) !== placement.parentId) return false
  const siblings = taskGroups
    .filter((one) => parentIdOf(one) === parentIdOf(held))
    .sort(bySiblingIndex)
  return siblings.findIndex((one) => one.id === heldTaskGroupId) === placement.order
}

const DEPTH_CAP_QUESTION = 'QN-16'

// Spec: HF-15, FR-085, CM-73, QN-16, HM-8, IMPS-1955, AT-55
/** @purity pure */
export function commandFromRowGrab(
  release: PointerInput,
  press: PointerPress,
  context: InputContext,
  heldTaskGroupId: string,
): TranslatedInput {
  if (!isTaskGroupGrabCarried(press, release)) {
    return acted({
      kind: 'chooseTaskGroup',
      taskGroupId: heldTaskGroupId,
      isExtending: press.at.modifiers.isShiftPressed,
    })
  }
  const placement = taskGroupGrabPlacementAt(context, heldTaskGroupId, release, press)
  // Why: not written: an accepted write marks unsaved edits even if nothing moved.
  if (placement === null || isWhereItStands(context, heldTaskGroupId, placement)) return CONSUMED_ELSEWHERE
  const move = moveOf(heldTaskGroupId, placement.parentId, placement.order)
  const shown = droppedShowModeWrites(context, heldTaskGroupId, placement)
  if (!placement.isPastDepthCap) return changed([move, ...shown])
  // Why: one write, so Yes lands it as one undo step; lifts first, so no command passes S-125 (HM-3a, JDG-2414).
  const taskGroups = (scheduleDataOf(context).taskGroups ?? [])
  const lifts = taskGroupLiftMovesAfter(taskGroups, heldTaskGroupId, placement)
  const bundle = liftsThenMoveOf(taskGroupGrabTreeOf(taskGroups, heldTaskGroupId), lifts, placement)
  return acted({ kind: 'changeDocument', writes: [[...bundle, ...shown]], question: DEPTH_CAP_QUESTION })
}
