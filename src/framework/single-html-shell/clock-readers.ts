// File: SingleHtmlShell frame loop: reads the host clocks the frame loop's cycle reads (today, the instant of a write, the local moment, the standard time offset, monotonic ms).
// @unit      UF-224  (docs/spec/05-07-design.md, table T-075)
// @component SingleHtmlShell, layer Framework (table T-062)
// @purity    semi-pure-mutable

import {
  instantOf,
  standardTimeZoneKeyForSystem,
  textOfDay,
  textOfInstant,
  type CalendarDay,
  type StandardTimeZoneKey,
} from '../../entity/document-model/schedule/schedule'

// Spec: IMPS-523, IMPS-524
// Trap: toISOString here would move the zoneless statusDate by the UTC offset.
/** @purity semi-pure-mutable */
export function readToday(): string {
  const now = new Date()
  const day: CalendarDay = {
    year: now.getFullYear(),
    month: now.getMonth() + 1,
    day: now.getDate(),
  }
  return textOfDay(day)
}

// Spec: IMPS-515, IMPS-523
// Why: the seconds are cut, as a stored date-time holds whole minutes (FR-054); the wall clock, never UTC.
/** @purity semi-pure-mutable */
export function readLocalNow(): string {
  const now = new Date()
  const minuteOfDay = now.getHours() * MINUTES_PER_HOUR + now.getMinutes()
  const midnight = instantOf(readToday()) ?? 0
  return textOfInstant(midnight + minuteOfDay)
}

const MINUTES_PER_HOUR = 60

// Why: noon, so no date of the year lands on a daylight-saving switch hour; month 0 is January, 6 July (FR-156).
const PC_OFFSET_HOUR = 12

const JANUARY = 0

const JULY = 6

// Spec: FR-156, BK-4, T-376, IMPS-745
/** @purity semi-pure-mutable */
export function readSystemStandardTimeZone(): StandardTimeZoneKey {
  const year = new Date().getFullYear()
  const offsetOn = (month: number): number => -new Date(year, month, 1, PC_OFFSET_HOUR).getTimezoneOffset()
  return standardTimeZoneKeyForSystem({ januaryOffsetMinutes: offsetOn(JANUARY), julyOffsetMinutes: offsetOn(JULY) })
}

// Spec: FR-063, IMPS-1061, IMPS-870, WM-5
/** @purity semi-pure-mutable */
export function readInstantOfWrite(): string {
  return new Date().toISOString().replace(/\.\d+Z$/, 'Z')
}

// Spec: WT-9, DV-12
/** @purity semi-pure-mutable */
export function readLocalMoment(): string {
  const now = new Date()
  const parts = [now.getFullYear(), now.getMonth() + 1, now.getDate(), now.getHours(), now.getMinutes(), now.getSeconds()]
  const [year, month, date, hours, minutes, seconds] = parts.map((part, at) => String(part).padStart(at === 0 ? 4 : 2, '0'))
  return `${year}-${month}-${date}T${hours}:${minutes}:${seconds}`
}

/** @purity semi-pure-mutable */
export function readMonotonicMs(): number {
  return performance.now()
}
