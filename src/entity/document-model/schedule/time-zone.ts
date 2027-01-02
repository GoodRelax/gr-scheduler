// File: Schedule: the time zones of table T-376: which keys a document may name, and a zone's fixed-offset clock.
// @unit      UF-202  (docs/spec/05-07-design.md, table T-075)
// @component Schedule, layer documentModel (table T-062)
// @purity    pure

import { convertedDateTimeOf } from './calendar-day'
import type { StandardUtcOffset } from './schedule-entities'
import timeZoneRoster from './time-zone-roster.json' with { type: 'json' }

// Why: abbreviation is null on the one row nobody uses as a clock (UTC-12:00); the screen then prints offsetName.
export interface TimeZoneRow {
  readonly specTableRowId: string
  readonly key: string
  readonly offsetMinutes: number
  readonly isDaylight: boolean
  readonly abbreviation: string | null
}

// Why: generated from the table (tools/generate_time_zone_roster.py), in the order the choosers offer it.
export const TIME_ZONE_ROWS: readonly TimeZoneRow[] = timeZoneRoster

// Why: the 27 standard-time keys are the table's spelling of the generated offsets; one list, never a second one.
export type StandardTimeZoneKey = `UTC${StandardUtcOffset}`

// Why: the roster keys a zone 'UTC+09:00' or 'UTC+09:00 DST'; the document stores the offset and the name kind apart.
const KEY_PREFIX = 'UTC'
const DAYLIGHT_KEY_SUFFIX = ' DST'

// Spec: T-376, AT-176
/** @purity pure */
export function standardTimeZoneKeyOf(utcOffset: StandardUtcOffset): StandardTimeZoneKey {
  return `${KEY_PREFIX}${utcOffset}`
}

// Spec: T-376, S-575
/** @purity pure */
export function timeZoneKeyOf(zone: { readonly utcOffset: string; readonly zoneNameType: 'standard' | 'daylight' }): string {
  return `${KEY_PREFIX}${zone.utcOffset}${zone.zoneNameType === 'daylight' ? DAYLIGHT_KEY_SUFFIX : ''}`
}

// Spec: T-376, AT-176
// Why: null for a key that is no standard-time row: the stored offset carries no daylight zone.
/** @purity pure */
export function utcOffsetOfKey(key: string): StandardUtcOffset | null {
  return isNonDaylightTimeZoneKey(key) ? (key.slice(KEY_PREFIX.length) as StandardUtcOffset) : null
}

// Why: the zone a printed document carries (BK-4), and the clock an unknown key falls to.
export const PRINTED_TIME_ZONE: StandardTimeZoneKey = 'UTC+00:00'

const ROW_OF_KEY: ReadonlyMap<string, TimeZoneRow> = new Map(TIME_ZONE_ROWS.map((row) => [row.key, row]))

// Spec: FR-156, T-376, ZN-29, ZN-30, ZN-31, ZN-32, ZN-33, ZN-34, ZN-35, ZN-36, ZN-37, ZN-38, ZN-39, ZN-40, ZN-41, ZN-42, ZN-43, ZN-44, ZN-45, ZN-46, ZN-48, ZN-49, ZN-50, ZN-51, ZN-52, ZN-53, ZN-54, ZN-55, ZN-56, ZN-57, ZN-58, ZN-59, ZN-60, ZN-61, ZN-62, ZN-63, ZN-64, ZN-65, ZN-66, ZN-67
/** @purity pure */
export function timeZoneRowOf(key: unknown): TimeZoneRow | null {
  return typeof key === 'string' ? (ROW_OF_KEY.get(key) ?? null) : null
}

// Spec: FR-156, T-376, S-575
/** @purity pure */
export function isTimeZoneKey(value: unknown): value is string {
  return timeZoneRowOf(value) !== null
}

// Spec: FR-156, T-376, AT-157, S-574
// Why: the base time zone may be a standard-time row only; a daylight-time row is a display zone (S-575).
/** @purity pure */
export function isNonDaylightTimeZoneKey(value: unknown): value is StandardTimeZoneKey {
  const row = timeZoneRowOf(value)
  return row !== null && !row.isDaylight
}

// Why: a zone is one fixed offset all year -- daylight saving is never applied by season (FR-156, MUST NOT).
// Why: a wall minute is the reading instantOf gives a stored text; a UTC minute counts from 1970-01-01T00:00Z.
export interface ZoneClock {
  readonly key: string
  readonly offsetMinutes: number
  wallOf(utcMinute: number): number
  utcOf(wallMinute: number): number
}

// Spec: FR-156, RS-25, CM-94, CM-111, IMPS-736
// Why: a read (FR-156, RS-25) and an edit (CM-94, CM-111) refuse a value outside T-376; the fallback only keeps an
// unchecked screen draft from reading a clock of no offset at all.
/** @purity pure */
export function zoneClockOf(key: string): ZoneClock {
  const offsetMinutes = timeZoneRowOf(key)?.offsetMinutes ?? 0
  return {
    key,
    offsetMinutes,
    wallOf: (utcMinute) => utcMinute + offsetMinutes,
    utcOf: (wallMinute) => wallMinute - offsetMinutes,
  }
}

// Spec: IMPS-515, IMPS-2165, AT-157
// Why: the host's clock reading as the text a stored date-time holds: the zone's own clock, cut to the minute (FR-054).
/** @purity pure */
export function wallTextInZone(readAt: string, key: string): string {
  const { offsetMinutes } = zoneClockOf(key)
  return convertedDateTimeOf(readAt, offsetMinutes, offsetMinutes).text ?? readAt
}

// Spec: FR-156, S-574
// Why: the view's clock and the schedule data's clock in one: the same key needs no conversion at all.
/** @purity pure */
export function viewWallOfDataWall(data: ZoneClock, view: ZoneClock, dataWallMinute: number): number {
  if (data.key === view.key) return dataWallMinute
  return view.wallOf(data.utcOf(dataWallMinute))
}

// Spec: FR-156, S-574
/** @purity pure */
export function dataWallOfViewWall(data: ZoneClock, view: ZoneClock, viewWallMinute: number): number {
  if (data.key === view.key) return viewWallMinute
  return data.wallOf(view.utcOf(viewWallMinute))
}

// Spec: FR-156, S-574, AT-157, OP-6, IMPS-734, IMPS-738
// Why: sameAsScheduleData, none, or an offset that is no standard-time row (OP-6) is the schedule data's own zone,
// so the two readers never disagree on it.
/** @purity pure */
export function viewTimeZoneInEffectOf(scheduleDataTimeZone: string, viewTimeZone: unknown): string {
  if (viewTimeZone === null || typeof viewTimeZone !== 'object') return scheduleDataTimeZone
  const view = viewTimeZone as { readonly type?: unknown; readonly utcOffset?: unknown }
  if (view.type !== 'fixed' || typeof view.utcOffset !== 'string') return scheduleDataTimeZone
  const key = `${KEY_PREFIX}${view.utcOffset}`
  return isNonDaylightTimeZoneKey(key) ? key : scheduleDataTimeZone
}

// Why: two readings of the system offset, on January 1 and July 1: daylight saving only ever adds to the offset,
// so the smaller of the two is the standard time on either hemisphere.
export interface SystemTimeZone {
  readonly januaryOffsetMinutes: number
  readonly julyOffsetMinutes: number
}

// Spec: FR-156, T-376, BK-4, ZN-47, IMPS-745
// Why: the system standard offset falls to the standard-time row of the same offset; with none, the nearest offset
// (the earlier row on a tie) -- the table has no row for every offset the world uses (UTC+05:45 -> UTC+05:30).
/** @purity pure */
export function standardTimeZoneKeyForSystem(system: SystemTimeZone): StandardTimeZoneKey {
  const standardOffset = Math.min(system.januaryOffsetMinutes, system.julyOffsetMinutes)
  let best: StandardTimeZoneKey = PRINTED_TIME_ZONE
  let bestGap = Number.POSITIVE_INFINITY
  for (const row of TIME_ZONE_ROWS) {
    if (!isNonDaylightTimeZoneKey(row.key)) continue
    const gap = Math.abs(row.offsetMinutes - standardOffset)
    if (gap < bestGap) {
      best = row.key
      bestGap = gap
    }
  }
  return best
}
