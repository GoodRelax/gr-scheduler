// File: Schedule: the document invariants, judged row by row of table T-220.
// @unit      UF-131  (docs/spec/05-07-design.md, table T-075)
// @component Schedule, layer documentModel (table T-062)
// @purity    pure

import {
  SETTINGS_BOUNDS,
  SETTINGS_CONSTANTS,
  pinnedTaskGroupIdsOf,
  type DocumentSettings,
  type SettingsBoundToken,
} from '../document-settings/document-settings'
import { compareDays, dayOf, instantOf, type CalendarDay } from './calendar-day'
import {
  DATE_COLUMNS,
  ENTITY_ROWS,
  type EntityRows,
  type ScheduleData,
  type Task,
  type TaskGroup,
} from './schedule-entities'
import {
  isPlanReversed,
  projectOf,
  reversedActualMinutesOf,
  workingCalendarOf,
  workingTimesBreach,
} from './working-calendar'
import { slopeRoomMinutesOf } from './slope-length'

export type InvariantKind =
  | 'unique'
  | 'reference'
  | 'structure'
  | 'combination'
  | 'range'

export interface ScheduleViolation {
  readonly row: string
  readonly kind: InvariantKind
  readonly at: string
  readonly what: string
  readonly taskGroupId?: string
}

// Why: two groups, not a ScheduleDocument, whose component imports this one and would close a cycle.
interface DocumentUnderTest {
  readonly schedule: ScheduleData
  readonly settings: DocumentSettings
}

// Why: every list of the schedule data may be left out; a reader reads an absent one as empty.
const NO_ROWS: readonly never[] = []

/** @purity pure */
function tasksOf(schedule: ScheduleData): readonly Task[] {
  return schedule.tasks ?? NO_ROWS
}

/** @purity pure */
function highlightBoxesOf(schedule: ScheduleData): NonNullable<ScheduleData['highlightBoxes']> {
  return schedule.highlightBoxes ?? NO_ROWS
}

/** @purity pure */
function calendarsOf(schedule: ScheduleData): NonNullable<ScheduleData['calendars']> {
  return schedule.calendars ?? NO_ROWS
}

/** @purity pure */
function grsRowOf(task: Task): Readonly<Record<string, unknown>> | null {
  return rowOf(Reflect.get(task, 'grs'))
}

/** @purity pure */
function taskGroupsOf(schedule: ScheduleData): readonly TaskGroup[] {
  return schedule.taskGroups ?? NO_ROWS
}

interface Breach {
  readonly at: string
  readonly what: string
  // Why: the words of IV-29 name the task group.
  readonly taskGroupId?: string
}

const NONE: readonly Breach[] = []

interface Invariant {
  readonly row: string
  readonly kind: InvariantKind
  readonly find: (subject: DocumentUnderTest) => readonly Breach[]
}

interface AcceptedDays {
  readonly min: CalendarDay
  readonly max: CalendarDay
}

interface Nesting<TKey> {
  readonly depthByKey: ReadonlyMap<TKey, number>
  readonly rings: readonly (readonly TKey[])[]
}

// Why: the rows that judge each Task on its own share this walk; a breach is placed at the Task's index.
/** @purity pure */
function taskBreaches(schedule: ScheduleData, breachOf: (task: Task, index: number) => Breach | null): readonly Breach[] {
  const found: Breach[] = []
  for (const [index, task] of tasksOf(schedule).entries()) {
    const breach = breachOf(task, index)
    if (breach !== null) found.push(breach)
  }
  return found
}

// Spec: IV-6, IV-23, AT-61, AT-209, IMPS-916
// Why: each Task holds its one task group and its one style under grs, so the count is one unless the key is
// missing from a document nobody validated yet.
/** @purity pure */
function tasksLackingGrsKey(schedule: ScheduleData, key: 'taskGroupId' | 'style'): readonly Breach[] {
  return taskBreaches(schedule, /** @purity pure */ (task, index) => {
    const grs = grsRowOf(task)
    if (grs !== null && grs[key] !== undefined) return null
    return { at: `/scheduleData/tasks/${index}`, what: `Task uid ${task.uid} holds no grs.${key}` }
  })
}

interface ParentChainInputs<TKey, TRow> {
  readonly keyOf: (row: TRow) => TKey
  readonly parentOf: (row: TRow) => TKey | null
  readonly byKey: ReadonlyMap<TKey, TRow>
  readonly depthByKey: ReadonlyMap<TKey, number>
  readonly unsettled: ReadonlySet<TKey>
}

interface ParentChain<TKey> {
  readonly chain: readonly TKey[]
  readonly base: number
  readonly ring: readonly TKey[] | null
  readonly isUnderRing: boolean
}

// Spec: IV-4, IV-5, IV-18
/** @purity pure */
function parentChainOf<TKey, TRow>(row: TRow, walk: ParentChainInputs<TKey, TRow>): ParentChain<TKey> {
  const chain: TKey[] = []
  const positionOnChain = new Map<TKey, number>()
  let at: TRow | undefined = row
  while (at !== undefined) {
    const key = walk.keyOf(at)
    if (walk.unsettled.has(key)) return { chain, base: 0, ring: null, isUnderRing: true }
    const repeated = positionOnChain.get(key)
    if (repeated !== undefined) return { chain, base: 0, ring: chain.slice(repeated), isUnderRing: false }
    const settled = walk.depthByKey.get(key)
    if (settled !== undefined) return { chain, base: settled, ring: null, isUnderRing: false }
    positionOnChain.set(key, chain.length)
    chain.push(key)
    const parent = walk.parentOf(at)
    at = parent === null ? undefined : walk.byKey.get(parent)
  }
  return { chain, base: 0, ring: null, isUnderRing: false }
}

// Spec: IV-4, IV-5, IV-18
/** @purity pure */
function nestingOf<TKey, TRow>(
  rows: readonly TRow[],
  keyOf: (row: TRow) => TKey,
  parentOf: (row: TRow) => TKey | null,
): Nesting<TKey> {
  const byKey = new Map<TKey, TRow>()
  for (const row of rows) byKey.set(keyOf(row), row)

  const depthByKey = new Map<TKey, number>()
  const unsettled = new Set<TKey>()
  const rings: (readonly TKey[])[] = []
  const walk: ParentChainInputs<TKey, TRow> = { keyOf, parentOf, byKey, depthByKey, unsettled }

  for (const row of rows) {
    const from = keyOf(row)
    if (depthByKey.has(from) || unsettled.has(from)) continue

    const { chain, base, ring, isUnderRing } = parentChainOf(row, walk)
    if (ring !== null) {
      rings.push(ring)
      for (const key of chain) unsettled.add(key)
    } else if (isUnderRing) {
      for (const key of chain) unsettled.add(key)
    } else {
      let depth = base + chain.length
      for (const key of chain) {
        depthByKey.set(key, depth)
        depth -= 1
      }
    }
  }

  return { depthByKey, rings }
}

// Spec: IV-4, IMPS-931
// Why: the WBS tree of the Tasks, read once for the invariant and for the import's depth bound.
/** @purity pure */
export function wbsNestingOf(tasks: readonly Task[]): Nesting<number> {
  return nestingOf(tasks, (task) => task.uid, (task) => task.parentTaskUid ?? null)
}

// Why: not the picture's task group walk, which skips hidden and folded task groups; an invariant must not depend on the screen.
// Spec: IV-19, SV-8
/** @purity pure */
export function taskGroupRankById(groups: readonly TaskGroup[]): ReadonlyMap<string, number> {
  const childrenOf = new Map<string | null, TaskGroup[]>()
  const holds = new Set(groups.map((group) => group.id))
  for (const group of groups) {
    const parentId = group.parentTaskGroupId
    const parent = parentId !== undefined && holds.has(parentId) ? parentId : null
    const siblings = childrenOf.get(parent)
    if (siblings === undefined) childrenOf.set(parent, [group])
    else siblings.push(group)
  }
  for (const siblings of childrenOf.values()) siblings.sort(bySiblingIndex)

  const rankById = new Map<string, number>()
  /** @purity pure */
  const walk = (parent: string | null): void => {
    for (const group of childrenOf.get(parent) ?? []) {
      if (rankById.has(group.id)) continue
      rankById.set(group.id, rankById.size)
      walk(group.id)
    }
  }
  walk(null)
  for (const group of groups) if (!rankById.has(group.id)) rankById.set(group.id, rankById.size)
  return rankById
}

/** @purity pure */
function childrenByParent<Row, Key>(
  rows: readonly Row[],
  keyOf: (row: Row) => Key,
  parentOf: (row: Row) => Key | undefined,
): Map<Key | undefined, Row[]> {
  const known = new Set(rows.map(keyOf))
  const family = new Map<Key | undefined, Row[]>()
  for (const row of rows) {
    const parentKey = parentOf(row)
    const parent = parentKey !== undefined && known.has(parentKey) ? parentKey : undefined
    const kin = family.get(parent)
    if (kin === undefined) family.set(parent, [row])
    else kin.push(row)
  }
  return family
}

// Spec: IMPS-2390, EX-61
// Why: a walk, not a flat sort, so a child follows its parent; a row on a ring is appended, not dropped.
/** @purity pure */
export function rowsInTreeOrder<Row, Key>(
  rows: readonly Row[],
  keyOf: (row: Row) => Key,
  parentOf: (row: Row) => Key | undefined,
  rankOf: (row: Row) => number | undefined,
): readonly Row[] {
  if (rows.length < 2) return rows
  const family = childrenByParent(rows, keyOf, parentOf)
  const rank = (row: Row): number => rankOf(row) ?? Number.MAX_SAFE_INTEGER
  for (const kin of family.values()) kin.sort((a, b) => rank(a) - rank(b))
  const out: Row[] = []
  const stack: Row[] = [...(family.get(undefined) ?? [])].reverse()
  family.delete(undefined)
  for (let row = stack.pop(); row !== undefined; row = stack.pop()) {
    out.push(row)
    const key = keyOf(row)
    const children = family.get(key)
    if (children === undefined) continue
    family.delete(key)
    for (const child of children.reverse()) stack.push(child)
  }
  if (family.size === 0) return out
  return [...out, ...rows.filter((row) => family.has(parentOf(row)))]
}

/** @purity pure */
export function tasksInTreeOrder(tasks: readonly Task[]): readonly Task[] {
  return rowsInTreeOrder(tasks, (task) => task.uid, (task) => task.parentTaskUid, (task) => task.siblingIndex)
}

// Spec: AT-55, LC-9
// Why: siblings stand by siblingIndex; a group without one comes after those with one, in array order (the sort
// is stable).
/** @purity pure */
export function bySiblingIndex(a: Pick<TaskGroup, 'siblingIndex'>, b: Pick<TaskGroup, 'siblingIndex'>): number {
  const left = a.siblingIndex ?? Number.MAX_SAFE_INTEGER
  const right = b.siblingIndex ?? Number.MAX_SAFE_INTEGER
  return left - right
}

// Spec: IV-14
/** @purity pure */
function dateBreaches<TRow extends object>(
  row: TRow,
  columns: readonly (keyof TRow & string)[],
  at: string,
  accepted: AcceptedDays | null,
): readonly Breach[] {
  let found: Breach[] | null = null
  for (const column of columns) {
    const value: unknown = row[column]
    if (typeof value !== 'string') continue
    const day = dayOf(value)
    if (day === null || instantOf(value) === null) {
      found ??= []
      found.push({ at: `${at}/${column}`, what: `${JSON.stringify(value)} names no instant` })
      continue
    }
    if (accepted === null) continue
    if (compareDays(day, accepted.min) < 0) {
      found ??= []
      found.push({ at: `${at}/${column}`, what: `${value} is before importMinDate` })
    } else if (compareDays(day, accepted.max) > 0) {
      found ??= []
      found.push({ at: `${at}/${column}`, what: `${value} is after importMaxDate` })
    }
  }
  return found ?? NONE
}

interface DocumentRow {
  readonly entity: string
  readonly at: string
  readonly held: Readonly<Record<string, unknown>>
}

interface RowArray {
  readonly entity: string
  readonly at: string
  readonly rows: readonly DocumentRow[]
}

interface DocumentRows {
  readonly arrays: readonly RowArray[]
  readonly all: readonly DocumentRow[]
}

const ROWS_OF_ENTITY: ReadonlyMap<string, EntityRows> =
  new Map(ENTITY_ROWS.map((one) => [one.entity, one]))

// Spec: IV-23
// Why: a Task holding no style is the breach of IV-23, named there; reading it elsewhere would throw first.
/** @purity pure */
function heldStyleOf(task: Task): Task['grs']['style'] | undefined {
  return grsRowOf(task)?.['style'] as Task['grs']['style'] | undefined
}

/** @purity pure */
function rowOf(held: unknown): Readonly<Record<string, unknown>> | null {
  if (held === null || typeof held !== 'object' || Array.isArray(held)) return null
  return held as Readonly<Record<string, unknown>>
}

// Why: a column of ENTITY_ROWS may name a key inside an object (grs.taskGroupId, grs.importOrigin).
/** @purity pure */
function reachColumn(held: Readonly<Record<string, unknown>>, column: string): unknown {
  let at: unknown = held
  for (const step of column.split('.')) {
    const bag = rowOf(at)
    if (bag === null) return undefined
    at = bag[step]
  }
  return at
}

/** @purity pure */
function rowsIn(held: unknown, entity: string, at: string): readonly DocumentRow[] | null {
  if (!Array.isArray(held)) return null
  const rows: DocumentRow[] = []
  for (const [index, one] of (held as readonly unknown[]).entries()) {
    const bag = rowOf(one)
    if (bag !== null) rows.push({ entity, at: `${at}/${index}`, held: bag })
  }
  return rows
}

/** @purity pure */
function documentRowsOf(schedule: ScheduleData): DocumentRows {
  const arrays: RowArray[] = []
  const all: DocumentRow[] = []
  const group: Readonly<Record<string, unknown>> = { ...schedule }

  for (const entry of ENTITY_ROWS) {
    if (entry.scheduleKey === null) continue
    const at = `/scheduleData/${entry.scheduleKey}`
    if (entry.hasManyRows) {
      const rows = rowsIn(group[entry.scheduleKey], entry.entity, at)
      if (rows === null) continue
      arrays.push({ entity: entry.entity, at, rows })
      // Trap: push one row at a time; all.push(...rows) exceeds the argument limit on a long array.
      for (const row of rows) all.push(row)
      continue
    }
    const bag = rowOf(group[entry.scheduleKey])
    if (bag !== null) all.push({ entity: entry.entity, at, held: bag })
  }

  for (let cursor = 0; cursor < all.length; cursor += 1) {
    const row = all[cursor]
    if (row === undefined) continue
    for (const nest of ROWS_OF_ENTITY.get(row.entity)?.nested ?? []) {
      const at = `${row.at}/${nest.column.split('.').join('/')}`
      const held = reachColumn(row.held, nest.column)
      // Why: a nest holds one row or a list of rows, never both, so at most one of bag and rows is found.
      const bag = nest.hasManyRows ? null : rowOf(held)
      if (bag !== null) all.push({ entity: nest.entity, at, held: bag })
      const rows = nest.hasManyRows ? rowsIn(held, nest.entity, at) : null
      if (rows === null) continue
      arrays.push({ entity: nest.entity, at, rows })
      for (const one of rows) all.push(one)
    }
  }
  return { arrays, all }
}

// Trap: a list counts as its length; tools/generate_startup_template.py must read it the same way.
/** @purity pure */
function settingNumberOf(settings: DocumentSettings, key: string): number | null {
  let at: unknown = settings
  for (const step of key.split('.')) {
    const bag = rowOf(at)
    if (bag === null) return null
    at = bag[step]
  }
  if (Array.isArray(at)) return (at as readonly unknown[]).length
  return typeof at === 'number' && Number.isFinite(at) ? at : null
}

/** @purity pure */
function boundValueOf(
  expression: readonly SettingsBoundToken[],
  settings: DocumentSettings,
): number | null {
  const stack: number[] = []
  for (const token of expression) {
    if ('key' in token) {
      const held = settingNumberOf(settings, token.key)
      if (held === null) return null
      stack.push(held)
      continue
    }
    if ('num' in token) {
      stack.push(token.num)
      continue
    }
    const right = stack.pop()
    const left = stack.pop()
    if (left === undefined || right === undefined) return null
    stack.push(token.op === '+' ? left + right
      : token.op === '-' ? left - right
        : token.op === '*' ? left * right
          : left / right)
  }
  const answer = stack.length === 1 ? stack[0] : undefined
  return answer === undefined || !Number.isFinite(answer) ? null : answer
}

// Spec: IV-25, JDG-3085, JDG-3185, JDG-3314
// Why: the schemes that run inside the page; a document handed on would run them on one press.
const RUNNING_HYPERLINK_SCHEMES: readonly string[] = ['javascript:', 'vbscript:', 'data:']

/** @purity pure */
function isBlankChar(char: string | undefined): boolean {
  return char !== undefined && char.charCodeAt(0) <= 0x20
}

// Spec: IV-25, AV-4, JDG-3185
// Why: read as the browser reads it (no outer blanks or controls, no inner tabs or line breaks, any case).
/** @purity pure */
function isRunningHyperlinkAddress(address: string): boolean {
  const kept = [...address].filter((char) => char !== '\t' && char !== '\n' && char !== '\r')
  while (isBlankChar(kept[0])) kept.shift()
  while (isBlankChar(kept[kept.length - 1])) kept.pop()
  const read = kept.join('').toLowerCase()
  return RUNNING_HYPERLINK_SCHEMES.some((scheme) => read.startsWith(scheme))
}

// Spec: IV-25, AT-207, AT-214, AT-221
/** @purity pure */
function runningHyperlinkBreaches(schedule: ScheduleData): readonly Breach[] {
  const found: Breach[] = []
  const lists = [
    { key: 'tasks', rows: schedule.tasks ?? NO_ROWS },
    { key: 'taskGroups', rows: schedule.taskGroups ?? NO_ROWS },
    { key: 'commentBoxes', rows: schedule.commentBoxes ?? NO_ROWS },
  ] as const
  for (const { key, rows } of lists) {
    for (const [index, row] of (rows as readonly { readonly hyperlinkAddress?: string }[]).entries()) {
      const address = row.hyperlinkAddress
      if (typeof address !== 'string' || !isRunningHyperlinkAddress(address)) continue
      found.push({
        at: `/scheduleData/${key}/${index}/hyperlinkAddress`,
        what: `the hyperlink address may not start with ${RUNNING_HYPERLINK_SCHEMES.join(', ')}: ${address}`,
      })
    }
  }
  return found
}

const INVARIANTS: readonly Invariant[] = [
  {
    row: 'IV-1',
    kind: 'unique',
    /** @purity pure */
    find: ({ schedule }) => {
      const found: Breach[] = []
      for (const array of documentRowsOf(schedule).arrays) {
        const columns = ROWS_OF_ENTITY.get(array.entity)?.primaryKey ?? []
        if (columns.length === 0) continue
        const seen = new Set<string>()
        for (const row of array.rows) {
          const stamp = JSON.stringify(columns.map((column) => row.held[column] ?? null))
          if (seen.has(stamp)) {
            found.push({
              at: row.at,
              what: `${array.entity} repeats the key ${stamp} inside ${array.at}`,
            })
          }
          seen.add(stamp)
        }
      }
      return found
    },
  },
  {
    row: 'IV-2',
    kind: 'reference',
    /** @purity pure */
    find: ({ schedule }) => {
      const rows = documentRowsOf(schedule)
      const targetColumnsByChild = new Map<string, string[]>()
      const targetValuesByColumn = new Map<string, Set<unknown>>()
      for (const entry of ENTITY_ROWS) {
        for (const key of entry.foreignKeys) {
          const columns = targetColumnsByChild.get(key.child) ?? []
          if (!columns.includes(key.toColumn)) columns.push(key.toColumn)
          targetColumnsByChild.set(key.child, columns)
          targetValuesByColumn.set(`${key.child}/${key.toColumn}`, new Set())
        }
      }
      for (const row of rows.all) {
        for (const column of targetColumnsByChild.get(row.entity) ?? []) {
          targetValuesByColumn.get(`${row.entity}/${column}`)?.add(reachColumn(row.held, column))
        }
      }

      const found: Breach[] = []
      for (const row of rows.all) {
        for (const key of ROWS_OF_ENTITY.get(row.entity)?.foreignKeys ?? []) {
          const value = reachColumn(row.held, key.fromColumn)
          if (value === null || value === undefined) continue
          if (targetValuesByColumn.get(`${key.child}/${key.toColumn}`)?.has(value) === true) continue
          found.push({
            at: `${row.at}/${key.fromColumn.split('.').join('/')}`,
            what: `no ${key.child} of this document holds ${key.toColumn} `
              + `${JSON.stringify(value)}`,
          })
        }
      }
      return found
    },
  },
  {
    row: 'IV-3',
    kind: 'reference',
    /** @purity pure */
    find: ({ schedule, settings }) => {
      const rows = new Set(taskGroupsOf(schedule).map((one) => one.id))
      const found: Breach[] = []
      for (const [index, id] of pinnedTaskGroupIdsOf(settings).entries()) {
        if (!rows.has(id)) {
          found.push({
            at: `/documentSettings/pinnedTaskGroupIds/${index}`,
            what: `no TaskGroup is here with id ${id}`,
          })
        }
      }
      return found
    },
  },
  {
    row: 'IV-29',
    kind: 'unique',
    /** @purity pure */
    find: ({ settings }) => {
      const pinned = pinnedTaskGroupIdsOf(settings)
      return [...pinned.entries()]
        .filter(([index, id]) => pinned.indexOf(id) !== index)
        .map(([index, taskGroupId]) => ({
          at: `/documentSettings/pinnedTaskGroupIds/${index}`,
          what: `pinnedTaskGroupIds holds the task group ${taskGroupId} twice`,
          taskGroupId,
        }))
    },
  },
  {
    row: 'IV-4',
    kind: 'structure',
    /** @purity pure */
    find: ({ schedule }) => {
      return wbsNestingOf(tasksOf(schedule)).rings.map((ring) => ({
        at: '/scheduleData/tasks',
        what: `parentTaskUid closes a ring over Task uids ${ring.join(', ')}`,
      }))
    },
  },
  {
    row: 'IV-5',
    kind: 'structure',
    /** @purity pure */
    find: ({ schedule }) => {
      const nesting = nestingOf(
        taskGroupsOf(schedule),
        (group) => group.id,
        (group) => group.parentTaskGroupId ?? null,
      )
      const found: Breach[] = []
      for (const [index, group] of taskGroupsOf(schedule).entries()) {
        const depth = nesting.depthByKey.get(group.id)
        if (depth !== undefined && depth > SETTINGS_CONSTANTS.maxGroupDepth) {
          found.push({
            at: `/scheduleData/taskGroups/${index}`,
            what: `task group ${group.id} sits at depth ${depth}, past maxGroupDepth `
              + `(${SETTINGS_CONSTANTS.maxGroupDepth})`,
          })
        }
      }
      return found
    },
  },
  {
    row: 'IV-6',
    kind: 'structure',
    /** @purity pure */
    find: ({ schedule }) => tasksLackingGrsKey(schedule, 'taskGroupId'),
  },
  {
    row: 'IV-23',
    kind: 'structure',
    /** @purity pure */
    find: ({ schedule }) => tasksLackingGrsKey(schedule, 'style'),
  },
  {
    row: 'IV-7',
    kind: 'structure',
    /** @purity pure */
    find: ({ schedule }) => {
      if (calendarsOf(schedule).length > 0) return NONE
      return [{ at: '/scheduleData/calendars', what: 'the document holds no Calendar' }]
    },
  },
  {
    row: 'IV-20',
    kind: 'structure',
    /** @purity pure */
    find: ({ schedule }) => {
      if (taskGroupsOf(schedule).length > 0) return NONE
      return [{ at: '/scheduleData/taskGroups', what: 'the document holds no TaskGroup' }]
    },
  },
  {
    row: 'IV-17',
    kind: 'structure',
    /** @purity pure */
    find: ({ schedule }) => {
      const within = workingCalendarOf(schedule)
      if (within.weekDays.some((one) => one.dayWorking === true)) return NONE
      return [{
        at: '/scheduleData/calendars',
        what: `the resolved calendar ${within.calendar.uid} works no weekday`,
      }]
    },
  },
  {
    row: 'IV-9',
    kind: 'combination',
    /** @purity pure */
    find: ({ schedule }) => {
      // Why: a task style draws no fill or line when the key is absent (AT-102, AT-103).
      const found = [...taskBreaches(schedule, /** @purity pure */ (task, index) => {
        const style = heldStyleOf(task)
        if (style === undefined || style.fill !== undefined || style.stroke !== undefined) return null
        return { at: `/scheduleData/tasks/${index}/grs/style`, what: `Task uid ${task.uid} is drawn with nothing at all` }
      })]
      // Why: a highlight box is held to the same pair since its outline may be left out (FR-019); its fill always
      // holds a color, so an unseen fill is one of opacity 0 (AT-146, AT-151).
      for (const [index, box] of highlightBoxesOf(schedule).entries()) {
        if (box.style.fill.opacityPercent === 0 && box.style.stroke === undefined) {
          found.push({
            at: `/scheduleData/highlightBoxes/${index}/style`,
            what: `highlight box ${box.id} is drawn with nothing at all`,
          })
        }
      }
      return found
    },
  },
  {
    row: 'IV-10',
    kind: 'combination',
    /** @purity pure */
    find: ({ schedule }) => {
      const within = workingCalendarOf(schedule)
      return taskBreaches(schedule, /** @purity pure */ (task, index) => {
        if (!isPlanReversed(within, task)) return null
        return { at: `/scheduleData/tasks/${index}`, what: `Task uid ${task.uid} finishes before it starts` }
      })
    },
  },
  {
    row: 'IV-11',
    kind: 'combination',
    /** @purity pure */
    find: ({ schedule }) => taskBreaches(schedule, /** @purity pure */ (task, index) => {
      const sloped = task.grs.startSlopeElapsedMinutes !== undefined || task.grs.finishSlopeElapsedMinutes !== undefined
      // Why: finish is required (AT-29); the row still judges a document nobody validated yet.
      if (!sloped || typeof task.finish === 'string') return null
      return { at: `/scheduleData/tasks/${index}`, what: `Task uid ${task.uid} has a slope but no finish` }
    }),
  },
  {
    row: 'IV-12',
    kind: 'combination',
    /** @purity pure */
    find: ({ schedule }) => taskBreaches(schedule, /** @purity pure */ (task, index) => {
      const { startSlopeElapsedMinutes, finishSlopeElapsedMinutes } = task.grs
      if (startSlopeElapsedMinutes === undefined && finishSlopeElapsedMinutes === undefined) return null
      const slopeMinutes = (startSlopeElapsedMinutes ?? 0) + (finishSlopeElapsedMinutes ?? 0)
      const span = slopeRoomMinutesOf(workingCalendarOf(schedule), task)
      if (span !== null && slopeMinutes > span) {
        return {
          at: `/scheduleData/tasks/${index}`,
          what: `Task uid ${task.uid}: startSlopeElapsedMinutes plus finishSlopeElapsedMinutes is ${slopeMinutes} minutes, longer than the ${span} minutes from start to finish`,
        }
      }
      return null
    }),
  },
  {
    row: 'IV-14',
    kind: 'range',
    /** @purity pure */
    find: ({ schedule }) => {
      const min = dayOf(SETTINGS_CONSTANTS.importMinDate)
      const max = dayOf(SETTINGS_CONSTANTS.importMaxDate)
      const accepted: AcceptedDays | null =
        min !== null && max !== null ? { min, max } : null

      const found: Breach[] = []

      found.push(...dateBreaches(
        projectOf(schedule), DATE_COLUMNS.Project, '/scheduleData/project', accepted))
      for (const [index, task] of tasksOf(schedule).entries()) {
        found.push(...dateBreaches(
          task, DATE_COLUMNS.Task, `/scheduleData/tasks/${index}`, accepted))
      }
      for (const [calendarIndex, calendar] of calendarsOf(schedule).entries()) {
        for (const [index, exception] of (calendar.exceptions ?? NO_ROWS).entries()) {
          found.push(...dateBreaches(
            exception,
            DATE_COLUMNS.Exception,
            `/scheduleData/calendars/${calendarIndex}/exceptions/${index}`,
            accepted,
          ))
        }
      }
      for (const [index, box] of (schedule.commentBoxes ?? NO_ROWS).entries()) {
        found.push(...dateBreaches(
          box.leaderTarget as Readonly<Record<string, unknown>>, DATE_COLUMNS.LeaderTarget,
          `/scheduleData/commentBoxes/${index}/leaderTarget`, accepted))
      }
      for (const [index, box] of highlightBoxesOf(schedule).entries()) {
        found.push(...dateBreaches(
          box, DATE_COLUMNS.HighlightBox, `/scheduleData/highlightBoxes/${index}`, accepted))
      }
      for (const [index, baseline] of (schedule.baselineTasks ?? NO_ROWS).entries()) {
        found.push(...dateBreaches(
          baseline, DATE_COLUMNS.BaselineTask, `/scheduleData/baselineTasks/${index}`, accepted))
      }
      return found
    },
  },
  {
    row: 'IV-15',
    kind: 'range',
    /** @purity pure */
    find: ({ schedule }) => {
      const ceiling = schedule.documentMergeCount ?? 0
      return taskBreaches(schedule, /** @purity pure */ (task, index) => {
        const origin = task.grs.importOrigin
        if (origin !== undefined && origin.documentMergeCountWhenLastIncluded > ceiling) {
          return {
            at: `/scheduleData/tasks/${index}/grs/importOrigin`,
            what: `Task uid ${task.uid} was last included at import `
              + `${origin.documentMergeCountWhenLastIncluded}, past the document's ${ceiling}`,
          }
        }
        return null
      })
    },
  },
  {
    row: 'IV-16',
    kind: 'range',
    /** @purity pure */
    find: ({ settings }) => {
      const found: Breach[] = []
      for (const key of Object.keys(SETTINGS_BOUNDS)) {
        const bound = SETTINGS_BOUNDS[key]
        if (bound === undefined) continue
        const value = settingNumberOf(settings, key)
        if (value === null) continue
        const at = `/documentSettings/${key.split('.').join('/')}`
        const floor = bound.minExpression === undefined
          ? null : boundValueOf(bound.minExpression, settings)
        if (floor !== null && value < floor) {
          found.push({ at, what: `${key} is ${value}, under the floor its own row states (${floor})` })
        }
        const ceiling = bound.maxExpression === undefined
          ? null : boundValueOf(bound.maxExpression, settings)
        if (ceiling !== null && value > ceiling) {
          found.push({ at, what: `${key} is ${value}, over the ceiling its own row states (${ceiling})` })
        }
      }
      return found
    },
  },
  {
    row: 'IV-19',
    kind: 'combination',
    /** @purity pure */
    find: ({ schedule }) => {
      const found: Breach[] = []
      const rankById = taskGroupRankById(taskGroupsOf(schedule))
      for (const [index, box] of highlightBoxesOf(schedule).entries()) {
        const at = `/scheduleData/highlightBoxes/${index}`
        const from = dayOf(box.firstDay)
        const to = dayOf(box.lastDay)
        if (from !== null && to !== null && compareDays(to, from) < 0) {
          found.push({ at, what: `HighlightBox ${box.id} ends before it starts` })
        }
        const top = rankById.get(box.firstTaskGroupId)
        const bottom = rankById.get(box.lastTaskGroupId)
        if (top !== undefined && bottom !== undefined && top > bottom) {
          found.push({ at, what: `HighlightBox ${box.id} has its first task group below its last task group` })
        }
      }
      return found
    },
  },
  {
    row: 'IV-18',
    kind: 'structure',
    /** @purity pure */
    find: ({ schedule }) => {
      const nesting = nestingOf(
        taskGroupsOf(schedule),
        (group) => group.id,
        (group) => group.parentTaskGroupId ?? null,
      )
      return nesting.rings.map((ring) => ({
        at: '/scheduleData/taskGroups',
        what: `parentTaskGroupId closes a ring over TaskGroup ids ${ring.join(', ')}`,
      }))
    },
  },
  {
    row: 'IV-21',
    kind: 'combination',
    /** @purity pure */
    find: ({ schedule }) => {
      const within = workingCalendarOf(schedule)
      return taskBreaches(schedule, /** @purity pure */ (task, index) => {
        const length = reversedActualMinutesOf(within, task)
        if (length !== null && length < 0) {
          return {
            at: `/scheduleData/tasks/${index}`,
            what: `Task uid ${task.uid} has an actual of ${length} worked minutes, ending before it starts`,
          }
        }
        return null
      })
    },
  },
  {
    row: 'IV-22',
    kind: 'combination',
    /** @purity pure */
    find: ({ schedule }) => {
      // Why: a milestone takes a milestone shape and no task shape, any other Task the reverse (AT-100, AT-101).
      return taskBreaches(schedule, /** @purity pure */ (task, index) => {
        const milestone = task.milestone === true
        const style = heldStyleOf(task)
        const wrong = milestone ? style?.taskShape : style?.milestoneShape
        if (wrong === undefined) return null
        return {
          at: `/scheduleData/tasks/${index}/grs/style`,
          what: `Task uid ${task.uid} is drawn as ${wrong} while its milestone is ${milestone}`,
        }
      })
    },
  },
  {
    row: 'IV-24',
    kind: 'combination',
    /** @purity pure */
    find: ({ schedule }) => {
      const found: Breach[] = []
      for (const [calendarIndex, calendar] of calendarsOf(schedule).entries()) {
        const at = `/scheduleData/calendars/${calendarIndex}`
        const days = [
          ...(calendar.weekDays ?? NO_ROWS).map((one, index) => ({
            at: `${at}/weekDays/${index}`, times: one.workingTimes ?? NO_ROWS,
          })),
          ...(calendar.exceptions ?? NO_ROWS).map((one, index) => ({
            at: `${at}/exceptions/${index}`, times: one.workingTimes ?? NO_ROWS,
          })),
        ]
        for (const day of days) {
          const what = workingTimesBreach(day.times, SETTINGS_CONSTANTS.workingTimesPerDayMax)
          if (what !== null) found.push({ at: `${day.at}/workingTimes`, what })
        }
      }
      return found
    },
  },
  {
    row: 'IV-25',
    kind: 'range',
    /** @purity pure */
    find: ({ schedule }) => runningHyperlinkBreaches(schedule),
  },
]

// Spec: T-220, IMPS-1300, IV-11, IV-15, IV-20, IV-3, IV-7, IMPS-841, IMPS-723
// Why: `rows` lets a caller that refuses one row judge only it, without walking rows that count working days.
/** @purity pure */
export function scheduleViolations(
  schedule: ScheduleData,
  settings: DocumentSettings,
  rows?: readonly string[],
): readonly ScheduleViolation[] {
  const subject: DocumentUnderTest = { schedule, settings }
  const found: ScheduleViolation[] = []
  for (const invariant of INVARIANTS) {
    if (rows !== undefined && !rows.includes(invariant.row)) continue
    for (const breach of invariant.find(subject)) {
      found.push({ row: invariant.row, kind: invariant.kind, ...breach })
    }
  }
  return found
}
