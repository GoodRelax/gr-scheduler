// File: EditDocument: the Dependency commands of table T-108.
// @unit      UF-13  (docs/spec/05-07-design.md, table T-075)
// @component EditDocument, layer UseCase (table T-062)
// @purity    pure

import type { Document } from '../../entity/document-model/document/document'
import { SETTINGS_CONSTANTS } from '../../entity/document-model/document-settings/document-settings'
import type { PredecessorLink, ScheduleData, Task } from '../../entity/document-model/schedule/schedule'
import {
  lagOfWorkingDays,
  minutesPerWorkingDayOf,
  projectOf,
  taskByUid,
  TENTHS_OF_A_MINUTE,
  withoutDependencyAt,
  withPredecessorLinks,
  WORKING_DAY_LAG_FORMAT,
} from '../../entity/document-model/schedule/schedule'
import type { EditResult, Refusal } from './edit-document'
import { acceptedEdit, refusedEdit, reject } from './edit-document'
import { withTask } from './edit-task'

export type DependencyEdge = 'start' | 'finish'

// <generated -- do not edit by hand>
// From docs/spec/_source/document-commands.json (table T-108, DependencyCommand).
// Spec: T-108
export type Lag =
  | { readonly type: 'workingDays'; readonly workingDays: number }
  | { readonly type: 'duration'; readonly minutes: number; readonly displayUnit: 'day' | 'hour' | 'minute' }

// Spec: T-108
export type DependencyCommand =
  | {
      readonly type: 'createDependency'
      readonly predecessorUid: NonNullable<PredecessorLink['predecessorUid']>
      readonly successorUid: NonNullable<Task['uid']>
      readonly predecessorSide: 'start' | 'finish'
      readonly successorSide: 'start' | 'finish'
    }
  | {
      readonly type: 'deleteDependency'
      readonly predecessorUid: NonNullable<PredecessorLink['predecessorUid']>
      readonly successorUid: NonNullable<Task['uid']>
    }
  | {
      readonly type: 'deleteDependencyAt'
      readonly predecessorUid: NonNullable<PredecessorLink['predecessorUid']>
      readonly successorUid: NonNullable<Task['uid']>
      readonly index: number
    }
  | {
      readonly type: 'setDependencyLag'
      readonly predecessorUid: NonNullable<PredecessorLink['predecessorUid']>
      readonly successorUid: NonNullable<Task['uid']>
      readonly lag: Lag
    }
// </generated>

type DependencyCommandOf<K extends DependencyCommand['type']> = Extract<DependencyCommand, { readonly type: K }>

type LagFormat = NonNullable<PredecessorLink['lagFormat']>

// Why: the codes are mspdi_pj12.xsd's LagFormat: 7 working days, 5 hours, 3 minutes.
const LAG_FORMAT_OF_UNIT: Readonly<Record<Extract<Lag, { readonly type: 'duration' }>['displayUnit'], LagFormat>> = {
  day: WORKING_DAY_LAG_FORMAT,
  hour: 5,
  minute: 3,
}

// Spec: IMPS-341
/** @purity pure */
function minutesPerDayIn(data: ScheduleData): number {
  return minutesPerWorkingDayOf(projectOf(data))
}

/** @purity pure */
function linkTypeOf(from: DependencyEdge, into: DependencyEdge): PredecessorLink['type'] {
  if (from === 'finish') return into === 'start' ? 1 : 0
  return into === 'finish' ? 2 : 3
}

const NO_LINKS: readonly PredecessorLink[] = []

/** @purity pure */
function linksOf(task: Task): readonly PredecessorLink[] {
  return task.predecessorLinks ?? NO_LINKS
}

// Spec: CM-36, FR-009
/** @purity pure */
function creationRefusals(command: DependencyCommandOf<'createDependency'>, predecessor: Task | null,
                          successor: Task | null): readonly Refusal[] {
  const refusals: Refusal[] = []
  if (command.predecessorUid === command.successorUid) {
    refusals.push(reject('CM-36', 'FR-009', `one task may not be both ends: UID ${command.predecessorUid}`,
                         'bothEndsAreOneTask'))
  }
  if (successor !== null && linksOf(successor).some((one) => one.predecessorUid === command.predecessorUid)) {
    refusals.push(reject('CM-36', 'FR-009',
                         `a dependency from ${command.predecessorUid} to ${command.successorUid} already exists`, 'alreadyExists'))
  }
  if (predecessor === null) {
    refusals.push(reject('CM-36', 'FR-009', `no task holds the predecessor UID ${command.predecessorUid}`))
  }
  if (successor === null) {
    refusals.push(reject('CM-36', 'FR-009', `no task holds the successor UID ${command.successorUid}`))
  }
  return refusals
}

// Spec: CM-36, FR-009, AT-47
// Why: a line with a milestone at either end is drawn finish-to-start whatever ends were named (CR-806).
/** @purity pure */
function withLineCreated(document: Document, command: DependencyCommandOf<'createDependency'>): EditResult {
  const data = document.scheduleData
  const predecessor = taskByUid(data, command.predecessorUid)
  const successor = taskByUid(data, command.successorUid)
  const refusals = creationRefusals(command, predecessor, successor)
  if (refusals.length > 0 || predecessor === null || successor === null) return refusedEdit(refusals)
  const milestoneEnd = predecessor.milestone === true || successor.milestone === true
  const link: PredecessorLink = {
    predecessorUid: command.predecessorUid,
    type: milestoneEnd ? 1 : linkTypeOf(command.predecessorSide, command.successorSide),
    linkLag: lagOfWorkingDays(SETTINGS_CONSTANTS.dependencyLagDefault, minutesPerDayIn(data)),
    lagFormat: WORKING_DAY_LAG_FORMAT,
  }
  return acceptedEdit(withTask(document, withPredecessorLinks(successor, [...linksOf(successor), link])))
}

// Spec: CM-37, FR-032
/** @purity pure */
function withLinesDeleted(document: Document, command: DependencyCommandOf<'deleteDependency'>): EditResult {
  const successor = taskByUid(document.scheduleData, command.successorUid)
  if (successor === null) return acceptedEdit(document)
  const held = linksOf(successor)
  const kept = held.filter((one) => one.predecessorUid !== command.predecessorUid)
  if (kept.length === held.length) return acceptedEdit(document)
  return acceptedEdit(withTask(document, withPredecessorLinks(successor, kept)))
}

// Spec: CM-37, CM-93, CM-38, FR-009, AT-47, IMPS-337, IMPS-343, IMPS-347, IMPS-358, CD-3
/** @purity pure */
export function editDependency(document: Document, command: DependencyCommand): EditResult {
  switch (command.type) {
    case 'createDependency':
      return withLineCreated(document, command)
    case 'deleteDependency':
      return withLinesDeleted(document, command)
    case 'deleteDependencyAt':
      return withOneLineDeleted(document, command)
    case 'setDependencyLag':
      return withLagSet(document, command)
  }
}

// Spec: CM-93, FR-155, FA-3
// Why: a missing line is refused, not passed over, so a bundle built on another document deletes no unnamed line.
/** @purity pure */
function withOneLineDeleted(document: Document, command: DependencyCommandOf<'deleteDependencyAt'>): EditResult {
  const successor = taskByUid(document.scheduleData, command.successorUid)
  const kept = successor === null ? null : withoutDependencyAt(successor, command.predecessorUid, command.index)
  if (kept === null) {
    return refusedEdit([
      reject('CM-93', 'FR-155',
             `no dependency number ${command.index} runs from ${command.predecessorUid} to ${command.successorUid}`),
    ])
  }
  return acceptedEdit(withTask(document, kept))
}

// Spec: IMPS-348, IMPS-349, IMPS-370
/** @purity pure */
function withLagSet(document: Document, command: DependencyCommandOf<'setDependencyLag'>): EditResult {
  const data = document.scheduleData
  const successor = taskByUid(data, command.successorUid)
  const held = successor === null
    ? undefined
    : linksOf(successor).find((one) => one.predecessorUid === command.predecessorUid)
  if (successor === null || held === undefined) {
    return refusedEdit([
      reject('CM-38', 'FR-009',
             `no dependency runs from ${command.predecessorUid} to ${command.successorUid}`),
    ])
  }
  const written = writtenLagOf(command.lag, minutesPerDayIn(data))
  if (typeof written === 'string') return refusedEdit([reject('CM-38', 'FR-009', written)])
  if (held.linkLag === written.linkLag && held.lagFormat === written.lagFormat) {
    return acceptedEdit(document)
  }
  const links = linksOf(successor).map((one) =>
    one.predecessorUid === command.predecessorUid ? { ...one, ...written } : one,
  )
  return acceptedEdit(withTask(document, withPredecessorLinks(successor, links)))
}

interface WrittenLag {
  readonly linkLag: number
  readonly lagFormat: LagFormat
}

// Spec: IMPS-351, IMPS-354, IMPS-355
// Why: a string is the refusal's reason; the lag is held in tenths of a minute whatever unit it is shown in.
/** @purity pure */
function writtenLagOf(lag: Lag, minutesPerDay: number): WrittenLag | string {
  if (lag.type === 'duration') {
    const lagFormat = LAG_FORMAT_OF_UNIT[lag.displayUnit] as LagFormat | undefined
    if (lagFormat === undefined) return `lag unit must be day, hour or minute: ${String(lag.displayUnit)}`
    if (!Number.isInteger(lag.minutes)) return `lag must be whole minutes: ${lag.minutes}`
    return { linkLag: lag.minutes * TENTHS_OF_A_MINUTE, lagFormat }
  }
  if (!Number.isInteger(lag.workingDays)) return `lag must be whole working days: ${lag.workingDays}`
  return { linkLag: lagOfWorkingDays(lag.workingDays, minutesPerDay), lagFormat: WORKING_DAY_LAG_FORMAT }
}
