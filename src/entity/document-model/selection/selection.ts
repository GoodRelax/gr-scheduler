// File: Selection: the selected items and whether their pick order can be relied on.
// @unit      UF-55   (docs/spec/05-07-design.md, table T-075)
// @component Selection, layer documentModel (table T-062)
// @purity    pure
// @publishes table T-064 row PI-32

import { taskByUid, type ScheduleData } from '../schedule/schedule'

// Spec: SL-1
export type SelectableKind =
  | 'task'
  | 'dependency'
  | 'highlightBox'
  | 'commentBox'
  | 'statusLine'
  | 'parentTaskLink'

export type ItemRef =
  | { readonly kind: 'task'; readonly uid: number }
  | { readonly kind: 'dependency'; readonly successorUid: number; readonly ordinal: number }
  | { readonly kind: 'highlightBox'; readonly id: string }
  | { readonly kind: 'commentBox'; readonly id: string }
  | { readonly kind: 'statusLine' }
  | { readonly kind: 'parentTaskLink'; readonly childUid: number }

export interface Selection {
  readonly items: readonly ItemRef[]
  readonly isOrdered: boolean
}

const EMPTY: Selection = { items: [], isOrdered: true }

/** @purity pure */
export function emptySelection(): Selection {
  return EMPTY
}

/** @purity pure */
export function isSameItem(a: ItemRef, b: ItemRef): boolean {
  if (a.kind !== b.kind) return false
  switch (a.kind) {
    case 'task':
      return a.uid === (b as Extract<ItemRef, { kind: 'task' }>).uid
    case 'dependency': {
      const other = b as Extract<ItemRef, { kind: 'dependency' }>
      return a.successorUid === other.successorUid && a.ordinal === other.ordinal
    }
    case 'highlightBox':
    case 'commentBox':
      return a.id === (b as Extract<ItemRef, { kind: 'highlightBox' | 'commentBox' }>).id
    case 'statusLine':
      return true
    case 'parentTaskLink':
      return a.childUid === (b as Extract<ItemRef, { kind: 'parentTaskLink' }>).childUid
  }
}

/** @purity pure */
export function isSelected(selection: Selection, item: ItemRef): boolean {
  return selection.items.some((held) => isSameItem(held, item))
}

/** @purity pure */
export function selectionWith(selection: Selection, item: ItemRef): Selection {
  if (isSelected(selection, item)) return selection
  return { items: [...selection.items, item], isOrdered: selection.isOrdered }
}

/** @purity pure */
export function selectionOfAll(items: readonly ItemRef[]): Selection {
  return { items: [...items], isOrdered: false }
}

/** @purity pure */
export function selectionWithout(selection: Selection, item: ItemRef): Selection {
  const items = selection.items.filter((held) => !isSameItem(held, item))
  if (items.length === selection.items.length) return selection
  return { items, isOrdered: selection.isOrdered }
}

// Spec: SL-1
/** @purity pure */
export function taskUidsIn(selection: Selection): readonly number[] {
  return selection.items.flatMap((one) => (one.kind === 'task' ? [one.uid] : []))
}

// Spec: FR-034, SL-7b
/** @purity pure */
export function lastPicked(selection: Selection): ItemRef | null {
  if (!selection.isOrdered || selection.items.length === 0) return null
  return selection.items[selection.items.length - 1] ?? null
}

// Spec: T-023c
/** @purity pure */
function scheduleHolds(schedule: ScheduleData, item: ItemRef): boolean {
  switch (item.kind) {
    case 'task':
      return taskByUid(schedule, item.uid) !== null
    case 'dependency': {
      const successor = taskByUid(schedule, item.successorUid)
      return successor !== null && item.ordinal < (successor.predecessorLinks ?? []).length
    }
    case 'highlightBox':
      return (schedule.highlightBoxes ?? []).some((box) => box.id === item.id)
    case 'commentBox':
      return (schedule.commentBoxes ?? []).some((box) => box.id === item.id)
    case 'statusLine':
      return schedule.project?.statusDate !== undefined
    case 'parentTaskLink':
      return taskByUid(schedule, item.childUid)?.parentTaskUid !== undefined
  }
}

// Spec: T-023c
/** @purity pure */
export function selectionWithinSchedule(selection: Selection, schedule: ScheduleData): Selection {
  const items = selection.items.filter((item) => scheduleHolds(schedule, item))
  // Trap: the shell compares selections by identity; a fresh object here reopens
  // the Properties Panel on every unrelated edit.
  if (items.length === selection.items.length) return selection
  return selection.isOrdered ? { items, isOrdered: true } : selectionOfAll(items)
}
