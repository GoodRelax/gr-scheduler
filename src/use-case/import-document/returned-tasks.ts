// File: ImportDocument: which tasks of the document a file without a Project UID brings back (MG-3).
// @unit      UF-326  (docs/spec/05-07-design.md, table T-075)
// @component ImportDocument, layer UseCase (table T-062)
// @purity    pure

import { coveredDayReaderOf, daySerialOf, isSameDay, type Task } from '../../entity/document-model/schedule/schedule'
import { canonicalText, heldValue, NO_ROWS, type CurrentIndex, type ImportFormat, type MergeLists } from './import-document'

export type IncomingPlan =
  | { readonly kind: 'carried'; readonly currentTaskUid: number }
  | { readonly kind: 'candidate'; readonly currentTaskUid: number; readonly isFromExport?: true }
  | { readonly kind: 'fresh'; readonly isUnidentified?: true }

const UNIDENTIFIED_TASK: IncomingPlan = { kind: 'fresh', isUnidentified: true }

type TasksBySourceUid = ReadonlyMap<number, Task>

/** @purity pure */
export function isRenumbered(task: Task): boolean {
  return task.grs.importOrigin !== undefined && task.grs.importOrigin.sourceTaskUid !== task.uid
}

/** @purity pure */
function renumberedUidsOf(tasks: TasksBySourceUid): readonly number[] {
  return [...tasks.values()].filter(isRenumbered).map(({ uid }) => uid)
}

/** @purity pure */
function highestOf(values: readonly number[]): number {
  return values.reduce((highest, value) => Math.max(highest, value), 0)
}

/** @purity pure */
function mergeCountOf(task: Task): number {
  return task.grs.importOrigin?.documentMergeCountWhenLastIncluded ?? 0
}

// Why: an export that returns puts the tasks of several files under one count; a number seen twice starts the next file.
/** @purity pure */
export function earlierImportsNewestFirst(tasks: readonly Task[]): readonly TasksBySourceUid[] {
  const setsByCount = new Map<number, Map<number, Task>[]>()
  const ownFirst = [...tasks].sort(/** @purity pure */ (a, b) => Number(isRenumbered(a)) - Number(isRenumbered(b)) || a.uid - b.uid)
  for (const task of ownFirst) {
    const origin = task.grs.importOrigin
    if (origin === undefined) continue
    const sets = setsByCount.get(origin.documentMergeCountWhenLastIncluded) ?? []
    setsByCount.set(origin.documentMergeCountWhenLastIncluded, sets)
    if (sets[0] === undefined || sets[0].has(origin.sourceTaskUid)) sets.unshift(new Map())
    sets[0]!.set(origin.sourceTaskUid, task)
  }
  return [...setsByCount].sort(/** @purity pure */ ([a], [b]) => b - a).flatMap(/** @purity pure */ ([, sets]) => sets).reduce(withSetOfSameMerge, [])
}

// Why: a file that returns without a task leaves it under the older count, though one merge numbered all of them in a row.
/** @purity pure */
function withSetOfSameMerge(sets: readonly TasksBySourceUid[], older: TasksBySourceUid): readonly TasksBySourceUid[] {
  const given = renumberedUidsOf(older)
  const at = given.length === 0 ? -1 : sets.findIndex(/** @purity pure */ (one) => {
    const uids = renumberedUidsOf(one)
    const [highest, lowest] = [highestOf(uids), uids.reduce((low, uid) => Math.min(low, uid), Infinity)]
    return given.some((uid) => uid > lowest && uid < highest) && ![...older.keys()].some((uid) => one.has(uid))
  })
  return at < 0 ? [...sets, older] : sets.map((one, place) => place === at ? new Map([...one, ...older]) : one)
}

/** @purity pure */
function isSameNumberAndName(task: Task, held: TasksBySourceUid): boolean {
  const name = heldValue(task.name)
  return name !== undefined && held.get(task.uid)?.name === name
}

// Why: a task just drawn has no name; were two such tasks unlike, each return of a file would add them again.
/** @purity pure */
export function isNamedAlike(one: Pick<Task, 'name'>, other: Pick<Task, 'name'>): boolean {
  return heldValue(one.name) === heldValue(other.name)
}

// Spec: MG-3, T-764
// Why: an MSPDI export writes the actual days of a started task as its Start and Finish.
/** @purity pure */
function hasSameDays(one: Task, other: Task): boolean {
  return (isSameDay(one.start, other.start) && isSameDay(one.finish, other.finish)) || isProgressAlike(one, other)
}

/** @purity pure */
function isCopyOfCurrent(tasks: readonly Task[], current: ReadonlyMap<number, Task>): boolean {
  return tasks.length === current.size && tasks.every(/** @purity pure */ (task) => {
    const other = current.get(task.uid)
    return other !== undefined && isNamedAlike(task, other) && hasSameDays(task, other)
  })
}

// Why: an import holding another name under a number of the file came from another file.
/** @purity pure */
function isWithoutOtherName(incoming: MergeLists, held: TasksBySourceUid): boolean {
  return incoming.tasks.every(/** @purity pure */ (task) => {
    const one = held.get(task.uid)
    return one === undefined || isNamedAlike(one, task)
  })
}

/** @purity pure */
function resourceNamesByTaskUid({ assignments, resources }: MergeLists): ReadonlyMap<number, ReadonlySet<string>> {
  const nameOf = new Map(resources.map(/** @purity pure */ ({ uid, name }) => [uid, name ?? `#${uid}`]))
  const names = new Map<number, Set<string>>()
  for (const { taskUid, resourceUid } of assignments) {
    if (taskUid === undefined || resourceUid === undefined) continue
    names.set(taskUid, (names.get(taskUid) ?? new Set()).add(nameOf.get(resourceUid) ?? `#${resourceUid}`))
  }
  return names
}

// Spec: MG-3, MG-8
/** @purity pure */
function overwrittenContentOf(
  task: Task, format: ImportFormat, names: ReadonlySet<string> | undefined, uidInFileOf: (uid: number) => number | undefined,
): string {
  const { uid: _uid, name, parentTaskUid, predecessorLinks, grs, ...columns } = task
  const { importOrigin: _origin, style, taskGroupId, aiUsageNote, ...others } = grs
  const links = (predecessorLinks ?? NO_ROWS).map(/** @purity pure */ (link) => canonicalText({ ...link, predecessorUid: uidInFileOf(link.predecessorUid) }))
  const parent = parentTaskUid === undefined ? null : uidInFileOf(parentTaskUid)
  const look = format === 'grsJson' ? [style, taskGroupId, aiUsageNote] : NO_ROWS
  return canonicalText([columns, heldValue(name), others, look, parent, links.sort(), [...names ?? NO_ROWS].sort()])
}

interface Comparison {
  readonly markOf: (task: Task, side: 'file' | 'document') => string
  readonly signsAlike: (task: Task, held: Task) => readonly string[]
  readonly hasSameContent: (task: Task, held: Task, fileUidOfHeld: ReadonlyMap<number, number>) => boolean
}

/** @purity pure */
function isProgressAlike(one: Task, other: Task): boolean {
  if (one.actualStart === undefined || other.actualStart === undefined) return false
  return isSameDay(one.actualStart, other.actualStart) &&
    isSameDay(one.actualStop, other.actualStop) && isSameDay(one.actualFinish, other.actualFinish)
}

// Trap: the baseline is no part of the content; QN-22 is answered after the candidates are shown, and a No takes it out of the file.
/** @purity pure */
function comparisonOf(incoming: MergeLists, current: MergeLists, format: ImportFormat): Comparison {
  const [namesInFile, namesHeld] = [resourceNamesByTaskUid(incoming), resourceNamesByTaskUid(current)]
  /** @purity pure */
  const signsAlike: Comparison['signsAlike'] = (task, held) => {
    const [people, heldPeople] = [namesInFile.get(task.uid), namesHeld.get(held.uid)]
    return [
      ...(hasSameDays(task, held) ? [`${task.uid} days`] : []),
      ...(isProgressAlike(task, held) ? [`${task.uid} progress`] : []),
      ...(heldValue(task.notes) !== undefined && task.notes === held.notes ? [`${task.uid} notes`] : []),
      ...(people !== undefined && canonicalText([...people].sort()) === canonicalText([...heldPeople ?? NO_ROWS].sort()) ? [`${task.uid} people`] : []),
    ]
  }
  return {
    signsAlike,
    markOf: /** @purity pure */ (task, side) => canonicalText(
      [heldValue(task.name), heldValue(task.notes), [...(side === 'file' ? namesInFile : namesHeld).get(task.uid) ?? NO_ROWS].sort()]),
    hasSameContent: /** @purity pure */ (task, held, fileUidOfHeld) =>
      isNamedAlike(task, held) && hasSameDays(task, held) &&
      overwrittenContentOf(task, format, namesInFile.get(task.uid), (uid) => uid) ===
        overwrittenContentOf(held, format, namesHeld.get(held.uid), (uid) => fileUidOfHeld.get(uid)),
  }
}

interface TaskSetMatch {
  readonly tasks: TasksBySourceUid
  readonly fileUidOfHeld: ReadonlyMap<number, number>
  readonly named: readonly Task[]
  readonly signs: ReadonlySet<string>
  readonly sameDaysCount: number
  readonly sameContentCount: number
}

/** @purity pure */
function matchOf(incoming: MergeLists, tasks: TasksBySourceUid, { signsAlike }: Comparison): TaskSetMatch {
  const named = incoming.tasks.filter(/** @purity pure */ (task) => isSameNumberAndName(task, tasks))
  const fileUidOfHeld = new Map(incoming.tasks.flatMap(/** @purity pure */ ({ uid }) => {
    const held = tasks.get(uid)
    return held === undefined ? [] : [[held.uid, uid] as const]
  }))
  const signs = named.flatMap(/** @purity pure */ (task) => signsAlike(task, tasks.get(task.uid) as Task))
  const sameDaysCount = signs.filter((sign) => sign.endsWith(' days')).length
  return { tasks, fileUidOfHeld, named, signs: new Set(signs), sameDaysCount, sameContentCount: 0 }
}

// Why: the content is the slow part to compare, and where one set alone shares days with the file, its days decide already.
/** @purity pure */
function matchesOf(incoming: MergeLists, taskSets: readonly TasksBySourceUid[], comparison: Comparison): readonly TaskSetMatch[] {
  const matches = taskSets.map((tasks) => matchOf(incoming, tasks, comparison)).filter((one) => one.named.length > 0)
  if (matches.filter((one) => one.sameDaysCount > 0).length < 2) return matches
  return matches.map(/** @purity pure */ (one) => ({
    ...one, sameContentCount: one.named.filter(/** @purity pure */ (task) => comparison.hasSameContent(task, one.tasks.get(task.uid) as Task, one.fileUidOfHeld)).length,
  }))
}

/** @purity pure */
function isAnyWithSameDays(tasks: readonly Task[], held: TasksBySourceUid): boolean {
  return tasks.some(/** @purity pure */ (task) => isSameNumberAndName(task, held) && hasSameDays(task, held.get(task.uid) as Task))
}

/** @purity pure */
function daysMovedOf(task: Task, held: Task | undefined): number | null {
  const readDay = coveredDayReaderOf()
  const [day, heldDay] = [readDay(task.start, 'start'), readDay(held?.start, 'start')]
  return day === null || heldDay === null ? null : daySerialOf(day) - daySerialOf(heldDay)
}

// Why: with no day alike under the numbers of this document, another file that took the same numbers looks like a moved export.
/** @purity pure */
function isMovedAsWhole(incoming: MergeLists, claimed: readonly Task[], held: TasksBySourceUid, imports: readonly TasksBySourceUid[]): boolean {
  if (isAnyWithSameDays(claimed, held)) return false
  if (new Set(claimed.map((task) => daysMovedOf(task, held.get(task.uid)))).size === 1) return true
  return !imports.some((one) => isAnyWithSameDays(incoming.tasks, one))
}

// Why: a file may repeat its own tasks on the numbers of this document; a repeated task shares its name, people and notes with one beside it.
/** @purity pure */
function isToldFromCopy(incoming: MergeLists, returned: readonly Task[], uids: ReadonlySet<number>, held: TasksBySourceUid, { markOf, signsAlike }: Comparison): boolean {
  const marksBeside = new Set(incoming.tasks.filter((task) => !uids.has(task.uid)).map((task) => markOf(task, 'file')))
  const own = returned.filter(/** @purity pure */ (task) => {
    const mark = markOf(task, 'file')
    return mark === markOf(held.get(task.uid) as Task, 'document') && !marksBeside.has(mark)
  })
  return own.length * 2 > uids.size && (own.length > 1 || own.some(/** @purity pure */ (task) =>
    signsAlike(task, held.get(task.uid) as Task).some((sign) => sign.endsWith(' people') || sign.endsWith(' notes'))))
}

// Spec: MG-3, AT-107
// Why: an export carries the numbers this document issued; a GRS JSON tells them by the origin it writes, an MSPDI writes none.
/** @purity pure */
function exportEvidenceOf(
  incoming: MergeLists, held: TasksBySourceUid, imports: readonly TasksBySourceUid[], format: ImportFormat, comparison: Comparison,
): { readonly highestUid: number; readonly isDoubtful: boolean } {
  const claimed = incoming.tasks.filter(/** @purity pure */ (task) => isSameNumberAndName(task, held))
  const isMoved = format === 'mspdi' && isMovedAsWhole(incoming, claimed, held, imports)
  let [highestUid, isDoubtful] = [0, false]
  for (const one of imports) {
    const uids = new Set(renumberedUidsOf(one))
    const returned = claimed.filter(/** @purity pure */ (task) => uids.has(task.uid) &&
      (format === 'mspdi' || task.grs.importOrigin?.sourceTaskUid === held.get(task.uid)?.grs.importOrigin?.sourceTaskUid))
    const isMost = returned.length * 2 > uids.size
    const isSettled = format === 'grsJson' ? returned.length > 0
      : isAnyWithSameDays(returned, held) || (isMost && returned.length > 1 && isMoved) || isToldFromCopy(incoming, returned, uids, held, comparison)
    if (isSettled) highestUid = highestOf([highestUid, ...uids])
    else if (isMost) isDoubtful = true
  }
  return { highestUid, isDoubtful }
}

// Why: a task of such an import may sit on a free number of the other file, so its number tells nothing of where it came from.
/** @purity pure */
function isTwinOfHeld(one: TasksBySourceUid, held: TasksBySourceUid): boolean {
  return [...one].some(/** @purity pure */ ([uid, task]) => isRenumbered(task) && isSameNumberAndName({ ...task, uid }, held))
}

// Why: an import overwritten in place is held under its round and under the present numbers, and is no rival of itself.
/** @purity pure */
function isHeldWithin(one: TaskSetMatch, other: TaskSetMatch): boolean {
  return one.named.every(/** @purity pure */ ({ uid }) => one.tasks.get(uid)?.uid === other.tasks.get(uid)?.uid)
}

// Why: where no day of the other set agrees, a person or a note of few tasks may have been changed in the document.
/** @purity pure */
function isSpokenAgainst(one: TaskSetMatch, other: TaskSetMatch): boolean {
  const uids = new Set([...other.signs].filter((sign) => !one.signs.has(sign)).map(/** @purity pure */ (sign) => Number(sign.split(' ')[0]))
    .filter((uid) => one.tasks.has(uid)))
  return other.sameDaysCount > 0 ? uids.size > 0 : uids.size * 2 > one.named.length
}

// Why: an export that returned holds both sets under one count, so a task missing from the set of the opened file was renamed or deleted since.
/** @purity pure */
function isShortOfNamesAfterExport(one: TaskSetMatch, other: TaskSetMatch): boolean {
  const [count, otherCount] = [one, other].map(({ tasks }) => highestOf([...tasks.values()].map(mergeCountOf)))
  return one.sameDaysCount > 0 && other.sameDaysCount === 0 && count === otherCount && renumberedUidsOf(one.tasks).length === 0
}

/** @purity pure */
function isCloser(one: TaskSetMatch, other: TaskSetMatch): boolean {
  return (one.named.length >= other.named.length || isShortOfNamesAfterExport(one, other)) && one.sameDaysCount >= other.sameDaysCount && !isSpokenAgainst(one, other) &&
    one.sameDaysCount + one.sameContentCount > other.sameDaysCount + other.sameContentCount
}

/** @purity pure */
function isNoFarther(one: TaskSetMatch, other: TaskSetMatch): boolean {
  return one.named.length >= other.named.length && one.sameDaysCount >= other.sameDaysCount && one.sameContentCount >= other.sameContentCount
}

// Why: a set that agrees by name alone may be left over from a file whose own tasks are gone, renamed or held elsewhere.
/** @purity pure */
function isNamedAloneInDoubt(incoming: MergeLists, match: TaskSetMatch, index: CurrentIndex, taskSets: readonly TasksBySourceUid[]): boolean {
  if (match.sameDaysCount > 0) return false
  const heldCount = new Map<string | undefined, number>()
  for (const { name } of index.taskByUid.values()) heldCount.set(name, (heldCount.get(name) ?? 0) + 1)
  for (const { name } of incoming.tasks) heldCount.set(name, (heldCount.get(name) ?? 0) - 1)
  const isHeldElsewhere = /** @purity pure */ (task: Task): boolean => (heldCount.get(task.name) ?? 0) > 0
  return match.named.filter(isHeldElsewhere).length * 2 > match.named.length || match.named.every(/** @purity pure */ (task) =>
    !index.taskByUid.has(task.uid) || taskSets.some(/** @purity pure */ (one) => {
      const held = one.get(task.uid)
      return held !== undefined && !isNamedAlike(task, held) && hasSameDays(task, held)
    }))
}

// Why: overwriting the set equal to the file changes nothing, and adding the file would copy it again.
/** @purity pure */
function equalImportOf(incoming: MergeLists, matches: readonly TaskSetMatch[], imports: readonly TasksBySourceUid[], { hasSameContent }: Comparison): TaskSetMatch | undefined {
  return matches.find(/** @purity pure */ (one) => imports.includes(one.tasks) &&
    matches.every(/** @purity pure */ (other) => isNoFarther(one, other)) &&
    incoming.tasks.every(/** @purity pure */ (task) => {
      const held = one.tasks.get(task.uid)
      return held === undefined || hasSameContent(task, held, one.fileUidOfHeld)
    }))
}

/** @purity pure */
function candidatePlan(held: Task): IncomingPlan {
  return { kind: 'candidate', currentTaskUid: held.uid }
}

// Spec: MG-3, IMPS-903
// Why: a task that shares the number alone is unrelated, unless the file and the task are known to share one numbering.
/** @purity pure */
function planByCurrentUid(
  task: Task, index: CurrentIndex, imports: readonly TasksBySourceUid[],
  reading: { readonly byNumber: TasksBySourceUid; readonly isExport: boolean; readonly isOriginKept: boolean; readonly named: readonly TasksBySourceUid[] },
): IncomingPlan {
  const held = index.taskByUid.get(task.uid)
  if (held === undefined) return imports.some((one) => isSameNumberAndName(task, one)) ? UNIDENTIFIED_TASK : { kind: 'fresh' }
  const isRead = reading.byNumber.has(held.uid) || (reading.isExport && isRenumbered(held) && hasSameDays(task, held))
  if (!isRead) return UNIDENTIFIED_TASK
  if (reading.isExport && reading.isOriginKept && held.grs.importOrigin === undefined && !isNamedAlike(task, held)) return UNIDENTIFIED_TASK
  if (reading.isExport) return { kind: 'candidate', currentTaskUid: held.uid, isFromExport: true }
  const isOfSameFile = held.grs.importOrigin === undefined || reading.named.some(/** @purity pure */ (one) => one !== reading.byNumber && one.get(task.uid) === held)
  return isOfSameFile || isNamedAlike(task, held) ? candidatePlan(held) : UNIDENTIFIED_TASK
}

// Why: where no merge renumbered a task, a task an older merge left on the number with the same days is the one renamed.
/** @purity pure */
function planInImport(
  task: Task, closest: TaskSetMatch, index: CurrentIndex, mayHoldReturned: readonly TasksBySourceUid[], { hasSameContent }: Comparison, renamedBefore: number | null,
): IncomingPlan {
  const held = closest.tasks.get(task.uid)
  if (held !== undefined) {
    const own = index.taskByUid.get(task.uid)
    const isContested = own !== undefined && own.uid !== held.uid && heldValue(task.name) === undefined && isNamedAlike(task, own)
    return isContested && !hasSameContent(task, held, closest.fileUidOfHeld) ? UNIDENTIFIED_TASK : candidatePlan(held)
  }
  const returned = mayHoldReturned.filter((one) => isSameNumberAndName(task, one)).map((one) => one.get(task.uid) as Task)
  const unchanged = returned.find(/** @purity pure */ (one) => hasSameContent(task, one, closest.fileUidOfHeld))
  if (unchanged !== undefined) return candidatePlan(unchanged)
  if (returned.length > 0) return UNIDENTIFIED_TASK
  const own = index.taskByUid.get(task.uid)
  if (renamedBefore === null || own === undefined || isNamedAlike(task, own) || !hasSameDays(task, own)) return { kind: 'fresh' }
  return mergeCountOf(own) < renamedBefore ? candidatePlan(own) : UNIDENTIFIED_TASK
}

// Why: a file added after the export may hold the numbers of the export.
/** @purity pure */
function closestOfExport(matches: readonly TaskSetMatch[], byNumber: TasksBySourceUid): TaskSetMatch | undefined {
  return matches.find(/** @purity pure */ (one) => matches.every(/** @purity pure */ (other) => one === other || isHeldWithin(other, one) ||
    isCloser(one, other) || (one.tasks === byNumber && one.named.length > other.named.length)))
}

// Spec: MG-3, IMPS-903
// Why: an added row is easier to put right than an overwritten one.
/** @purity pure */
export function plansByClosestTaskSet(
  incoming: MergeLists, current: MergeLists, index: CurrentIndex, imports: readonly TasksBySourceUid[], format: ImportFormat,
): Map<number, IncomingPlan> {
  const held = index.taskByUid
  const comparison = comparisonOf(incoming, current, format)
  const isCopy = isCopyOfCurrent(incoming.tasks, held)
  const { highestUid, isDoubtful } = isCopy ? { highestUid: Infinity, isDoubtful: false } : exportEvidenceOf(incoming, held, imports, format, comparison)
  const isExport = highestUid > 0
  const rivals = isExport ? imports.filter(/** @purity pure */ (one) => {
    const uids = renumberedUidsOf(one)
    return uids.length > 0 && uids.every((uid) => uid > highestUid)
  }) : imports
  const apart = new Set(rivals.flatMap(/** @purity pure */ (one) => [...one.values()].filter(isTwinOfHeld(one, held) ? () => true : isRenumbered)))
  const byNumber = new Map([...held].filter(/** @purity pure */ ([, task]) => !apart.has(task)))
  const matches = matchesOf(incoming, [...rivals, byNumber], comparison)
  const closest = isExport ? closestOfExport(matches, byNumber) : matches.find(/** @purity pure */ (one) =>
    !(isDoubtful && one.tasks !== byNumber) && !isNamedAloneInDoubt(incoming, one, index, [held, ...imports]) &&
    matches.every(/** @purity pure */ (other) => isHeldWithin(other, one) || isCloser(one, other)))
    ?? equalImportOf(incoming, matches, imports, comparison)
  if (matches.length === 0 || closest?.tasks === byNumber) {
    const isOriginKept = current.tasks.some((task) => task.grs.importOrigin !== undefined && !isRenumbered(task))
    const reading = { byNumber, isExport, isOriginKept, named: matches.map((one) => one.tasks) }
    return new Map(incoming.tasks.map((task) => [task.uid, planByCurrentUid(task, index, imports, reading)]))
  }
  if (closest === undefined) return new Map(incoming.tasks.map((task) => [task.uid, UNIDENTIFIED_TASK]))
  const mayHoldReturned = imports.filter((one) => one !== closest.tasks && isWithoutOtherName(incoming, one))
  const renamedBefore = current.tasks.some(isRenumbered) ? null : highestOf([...closest.tasks.values()].map(mergeCountOf))
  return new Map(incoming.tasks.map((task) => [task.uid, planInImport(task, closest, index, mayHoldReturned, comparison, renamedBefore)]))
}
