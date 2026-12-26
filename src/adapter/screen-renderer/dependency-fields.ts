// File: ScreenRenderer: the Properties Panel's fields of a dependency: its predecessor and successor ends, its kind, and the lag as text and as typed (FR-009).
// @unit      UF-263   (docs/spec/05-07-design.md, table T-075)
// @component ScreenRenderer, layer Adapter (table T-062)
// @purity    pure

import {
  lagWorkingDaysOf,
  minutesPerWorkingDayOf,
  TENTHS_OF_A_MINUTE,
  type InstantOnSide,
  type PredecessorLink,
  type Project,
  type ScheduleData,
  type Task,
} from '../../entity/document-model/schedule/schedule'
import { lengthTextOf } from '../../entity/layout-engine/schedule-layout/schedule-layout'
import type { DisplayLanguage, PropertyField, PropertyBadge, PropertyFieldKey } from './screen-renderer'
import dependencyKinds from './dependency-kinds.json'
import {
  type LinkedEnd,
  PROPERTY_FIELD_WORDS,
  LAG_FORMAT_UNITS,
  TYPED_LAG_FORMATS,
  dependencyEndText,
  projectOf,
  textOfValue,
  panelValueOf,
  DEPENDENCY_ITEMS,
  READ_ONLY_ROWS,
  controlOf,
  itemName,
  controlInTime,
} from './properties-panel'

const DEPENDENCY_KINDS = dependencyKinds.dependencyKinds

/** @purity pure */
function dependencyKindOf(dependency: PredecessorLink): (typeof DEPENDENCY_KINDS)[number] | undefined {
  return DEPENDENCY_KINDS.find((one) => one.linkType === dependency.type)
}

const PREDECESSORS_COLUMN = 'predecessors'

export const DEPENDENCIES_KEY_COLUMN = 'dependencies'

const ABBREVIATION_SLOT = '{abbreviation}'

const LAG_SLOT = '{lag}'

const LINK_HINT_PART_PREFIX = 'linkHint'

/** @purity pure */
export function linkedEndsOf(schedule: ScheduleData, task: Task, column: string): readonly LinkedEnd[] {
  const ends =
    column === PREDECESSORS_COLUMN
      ? (task.predecessorLinks ?? []).map((dependency) => ({ uid: dependency.predecessorUid, dependency }))
      : (schedule.tasks ?? []).flatMap((one) =>
          (one.predecessorLinks ?? []).filter((link) => link.predecessorUid === task.uid).map((dependency) => ({ uid: one.uid, dependency })),
        )
  return [...ends].sort((a, b) => a.uid - b.uid)
}

// Spec: IMPS-317
// Why: FS carries no badge, so a document of FS links shows names only and a rarer kind stands out.
/** @purity pure */
export function badgeOf(dependency: PredecessorLink, language: DisplayLanguage): PropertyBadge | null {
  const kind = dependencyKindOf(dependency)
  if (kind === undefined || kind.specTableRowId === FINISH_TO_START_ROW) return null
  const hint = PROPERTY_FIELD_WORDS.get(`${LINK_HINT_PART_PREFIX}${kind.abbreviation}`)?.[language] ?? ''
  return { text: kind.abbreviation, hint: hint.replace(ABBREVIATION_SLOT, () => kind.abbreviation) }
}

const FINISH_TO_START_ROW = 'DP-1'

const PLUS_SIGN = '+'

// Spec: IMPS-350
// Why: read in working days whatever unit it was taken in; a lag no day count settles is read through the day's minutes.
/** @purity pure */
export function lagWordOf(project: Project, dependency: PredecessorLink, language: DisplayLanguage, inTime: InstantOnSide | null): string {
  if (dependency.linkLag === undefined || dependency.linkLag === 0) return ''
  const typed = typedLagTextOf(project, dependency, inTime)
  if (typed !== null) return `${dependency.linkLag > 0 ? PLUS_SIGN : ''}${typed}`
  const minutesPerDay = minutesPerWorkingDayOf(project)
  const days = lagWorkingDaysOf(dependency, minutesPerDay) ?? dependency.linkLag / TENTHS_OF_A_MINUTE / minutesPerDay
  const signed = `${days > 0 ? PLUS_SIGN : ''}${shownLagNumber(days)}`
  return (PROPERTY_FIELD_WORDS.get('lagDays')?.[language] ?? '').replace(LAG_SLOT, () => signed)
}

export type LagUnitLength = number | 'workingDay' | 'workingWeek' | 'workingMonth' | null

// Why: mspdi_pj12.xsd:2203 numbers the estimated forms ("?") 32 above their plain ones.
const ESTIMATED_LAG_FORMAT_OFFSET = 32

const ESTIMATED_MARK = '?'

const MINUTE_SYMBOL = 'm'

const SHOWN_LAG_SCALE = 100

// Spec: IMPS-365
/** @purity pure */
function shownLagNumber(value: number): string {
  return String(Math.round(value * SHOWN_LAG_SCALE) / SHOWN_LAG_SCALE)
}

// Spec: IMPS-363
/** @purity pure */
function positiveOrNull(value: number | undefined): number | null {
  return value !== undefined && value > 0 ? value : null
}

/** @purity pure */
function minutesOfUnit(project: Project, length: LagUnitLength): number | null {
  const minutesPerDay = minutesPerWorkingDayOf(project)
  switch (length) {
    case 'workingDay': return minutesPerDay
    case 'workingWeek': return positiveOrNull(project.minutesPerWeek)
    case 'workingMonth': return positiveOrNull(project.daysPerMonth === undefined ? undefined : project.daysPerMonth * minutesPerDay)
    default: return length
  }
}

// Spec: IMPS-350, IMPS-359, IMPS-361, IMPS-364
/** @purity pure */
function lagText(project: Project, dependency: PredecessorLink, inTime: InstantOnSide | null): string {
  if (dependency.linkLag === undefined) return ''
  const spelled = typedLagTextOf(project, dependency, inTime)
  if (spelled !== null) return spelled
  const workingDays = lagWorkingDaysOf(dependency, minutesPerWorkingDayOf(project))
  if (workingDays !== null) return shownLagNumber(workingDays)
  const minutes = dependency.linkLag / TENTHS_OF_A_MINUTE
  const format = dependency.lagFormat ?? 0
  const isEstimated = format > ESTIMATED_LAG_FORMAT_OFFSET
  const unit = LAG_FORMAT_UNITS.get(isEstimated ? format - ESTIMATED_LAG_FORMAT_OFFSET : format)
  const unitMinutes = unit === undefined ? null : minutesOfUnit(project, unit.length)
  if (unit === undefined || unitMinutes === null) return `${shownLagNumber(minutes)}${MINUTE_SYMBOL}`
  return `${shownLagNumber(minutes / unitMinutes)}${unit.symbol}${isEstimated ? ESTIMATED_MARK : ''}`
}

// Spec: FR-009, TX-3, TX-10, AT-48, IMPS-352
// Why: null is no time of day, or a format not typed in d / h / m; that lag keeps the spelling of FR-009.
/** @purity pure */
function typedLagTextOf(project: Project, dependency: PredecessorLink, inTime: InstantOnSide | null): string | null {
  const lag = dependency.linkLag ?? 0
  if (inTime === null) return null
  if (lag !== 0 && !TYPED_LAG_FORMATS.includes(dependency.lagFormat ?? 0)) return null
  return lengthTextOf(lag / TENTHS_OF_A_MINUTE, minutesPerWorkingDayOf(project))
}

const DEPENDENCY_KIND_COLUMN = 'type'

// Spec: IMPS-317, IMPS-318, IMPS-368
/** @purity pure */
function dependencyText(
  schedule: ScheduleData,
  dependency: PredecessorLink,
  successorUid: number,
  column: string,
  language: DisplayLanguage,
  inTime: InstantOnSide | null,
): string {
  if (column === 'predecessorUid') return dependencyEndText(schedule, dependency.predecessorUid, language)
  if (column === 'successorUid') return dependencyEndText(schedule, successorUid, language)
  if (column === 'linkLag') return lagText(projectOf(schedule), dependency, inTime)
  if (column !== DEPENDENCY_KIND_COLUMN) return textOfValue(panelValueOf('PredecessorLink', column, dependency))
  const kind = dependencyKindOf(dependency)
  return kind === undefined ? textOfValue(dependency.type) : kind.abbreviation
}

// Spec: IMPS-349, IMPS-366, IMPS-367, IMPS-350, IMPS-361, TX-3
// Why: only the lag is editable (CM-38); kind and both ends are read-only rows of table T-016.
// Why: a host number entry shows nothing for a lag spelled with a unit (3h, 30m), so that lag is a text entry.
/** @purity pure */
export function dependencyFields(
  schedule: ScheduleData,
  dependency: PredecessorLink,
  successorUid: number,
  ordinal: number,
  labelCoef: number,
  language: DisplayLanguage,
  inTime: InstantOnSide | null,
): readonly PropertyField[] {
  return DEPENDENCY_ITEMS.map(/** @purity semi-pure-immutable */ (item) => {
    const column = item.columns[0] ?? ''
    const isEditable = !READ_ONLY_ROWS.includes(item.row)
    const key: PropertyFieldKey = { holder: 'dependency', successorUid, ordinal, column }
    const text = dependencyText(schedule, dependency, successorUid, column, language, inTime)
    const control = controlOf(key, 'PredecessorLink', column, text, labelCoef)
    const isSpelledLength = inTime !== null || !Number.isFinite(Number(text))
    return {
      row: item.row,
      name: itemName(item.row, language),
      text,
      isEditable,
      controls: isEditable ? [isSpelledLength ? controlInTime(control, column) : control] : [],
    }
  })
}
