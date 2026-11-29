// File: ScheduleLayout: the time axis: a day to x and back, and the ruler tier (FR-017).
// @unit      UF-132  (docs/spec/05-07-design.md, table T-075)
// @component ScheduleLayout, layer layoutEngine (table T-062)
// @purity    pure

import {
  SETTINGS_CONSTANTS,
  dayWidthPxOf,
  isTimeOfDayVisibleOf,
  storedViewPlaceOf,
  type DocumentSettings,
  type DrawnSettings,
} from '../../document-model/document-settings/document-settings'
import {
  calendarDaysBetween,
  dayOf,
  MINUTES_PER_CALENDAR_DAY,
  type CalendarDay,
} from '../../document-model/schedule/schedule'
import { drawnSettingsOf, rulerFontSizePxOf, type ScreenRegions } from '../screen-regions/screen-regions'
import type { RulerTier, ScheduleLayout } from './schedule-layout'

const MS_PER_DAY = 86400000

/** @purity pure */
export function serialOf(day: CalendarDay): number {
  return Math.floor(Date.UTC(day.year, day.month - 1, day.day) / MS_PER_DAY)
}

// Spec: FR-017, S-8, T-205, IMPS-706
/** @purity pure */
export function thresholdPxPerDayOf(pxPerDay: number, settings: DrawnSettings): number {
  return pxPerDay / (rulerFontSizePxOf(settings) / SETTINGS_CONSTANTS.fontMin)
}

// Spec: LC-3, FR-017, T-252, DS-1, DS-4, S-8, TM-5, S-577, IMPS-701, IMPS-702, IMPS-704, IMPS-705, IMPS-1211
// Trap: STORED settings with a DRAWN pxPerDay; the ruler font is scaled here, the S-8 divisor is not.
/** @purity pure */
export function rulerTierOf(pxPerDay: number, storedSettings: DocumentSettings): RulerTier {
  const settings = drawnSettingsOf(storedSettings)
  const scaled = thresholdPxPerDayOf(pxPerDay, settings)
  if (isTimeOfDayVisibleOf(settings) && scaled >= SETTINGS_CONSTANTS.rulerTierPxPerDayHour) return 'dayHour'
  if (scaled >= SETTINGS_CONSTANTS.rulerTierPxPerDayDay) return 'yearMonthDayWeekday'
  if (scaled >= SETTINGS_CONSTANTS.rulerTierPxPerDayWeek) return 'yearMonthWeek'
  if (scaled >= SETTINGS_CONSTANTS.rulerTierPxPerDayMonth) return 'yearMonth'
  return 'year'
}

const DAYS_PER_WEEK = 7

const SNAP_MINUTES = { 'SG-2': 15 } as const

// Spec: T-378, SG-1, SG-2, FR-103
/** @purity pure */
export function snapMinutesOf(pxPerDay: number, storedSettings: DocumentSettings): number {
  const settings = drawnSettingsOf(storedSettings)
  if (!isTimeOfDayVisibleOf(settings)) return MINUTES_PER_CALENDAR_DAY
  const scaled = thresholdPxPerDayOf(pxPerDay, settings)
  if (scaled >= SETTINGS_CONSTANTS.rulerTierPxPerDayHour) return SNAP_MINUTES['SG-2']
  return MINUTES_PER_CALENDAR_DAY
}

// Spec: LF-1, IMPS-703
/** @purity pure */
export function tickStrideOf(layout: ScheduleLayout, _settings: DocumentSettings): number {
  return layout.tier === 'yearMonthWeek' ? DAYS_PER_WEEK : 1
}

export type TimeAxis = Pick<ScheduleLayout, 'pxPerDay' | 'originDay' | 'originX'>

// Spec: FR-017, DC-3, IMPS-700
// Why: the axis alone, without laying out a task group, for readers that only turn a pointer into a day.
/** @purity pure */
export function timeAxisOf(storedSettings: DocumentSettings, regions: ScreenRegions): TimeAxis {
  const settings = drawnSettingsOf(storedSettings)
  // Why: the drawn day width is the stored CSS px at the display scale (drawnSettingsOf, S-75).
  const pxPerDay = dayWidthPxOf(settings)
  const place = storedViewPlaceOf(settings)
  const originDay = dayOf(place.leftEdgeDay)
  const dayOffset = Number.isFinite(place.leftEdgeDayFraction) ? place.leftEdgeDayFraction : 0
  const originX = regions.taskGroupArea.x - (originDay === null ? 0 : dayOffset * pxPerDay)
  return { pxPerDay, originDay, originX }
}

// Spec: FR-017, T-252, DS-4
// Trap: a quotient within an ulp of a whole day IS that day; floor alone answers the day before.
/** @purity pure */
export function dateAtX(layout: TimeAxis, x: number): CalendarDay | null {
  if (layout.originDay === null || layout.pxPerDay <= 0) return null
  const span = (x - layout.originX) / layout.pxPerDay
  const whole = Math.round(span)
  const days = Math.abs(span - whole) < 1e-9 ? whole : Math.floor(span)
  const foundAt = new Date((serialOf(layout.originDay) + days) * MS_PER_DAY)
  return { year: foundAt.getUTCFullYear(), month: foundAt.getUTCMonth() + 1, day: foundAt.getUTCDate() }
}

// Spec: FX-1, FX-2, S-532, S-518, S-519
// Why: the one reading of whether the span reaches the screen: fixed, both ends dated, the finish not before the start.
/** @purity pure */
export function fixedFitSpanOf(
  settings: Pick<DocumentSettings, 'fitDayRange'>,
): { readonly start: CalendarDay; readonly finish: CalendarDay; readonly days: number } | null {
  const range = settings.fitDayRange
  if (range === undefined || range.type !== 'fixed') return null
  const start = dayOf(range.firstDay)
  const finish = dayOf(range.lastDay)
  if (start === null || finish === null) return null
  const days = calendarDaysBetween(start, finish) + 1
  return days < 1 ? null : { start, finish, days }
}

// Spec: FX-6, FX-7
// Why: the right end is read 1 px short of the edge; the edge itself is the next day's column.
/** @purity pure */
export function shownSpanOf(
  axis: TimeAxis,
  taskGroupArea: ScreenRegions['taskGroupArea'],
): { readonly start: CalendarDay; readonly finish: CalendarDay } | null {
  const start = dateAtX(axis, taskGroupArea.x)
  const finish = dateAtX(axis, taskGroupArea.x + Math.max(0, taskGroupArea.width - 1))
  return start === null || finish === null ? null : { start, finish }
}

/** @purity pure */
export function xOnTimeAxis(originSerial: number, pxPerDay: number, originX: number,
                            day: CalendarDay): number {
  return originX + (serialOf(day) - originSerial) * pxPerDay
}

/** @purity pure */
export function xFromDay(layout: ScheduleLayout, day: CalendarDay): number {
  const origin = layout.originDay
  if (origin === null) return layout.originX
  return xOnTimeAxis(serialOf(origin), layout.pxPerDay, layout.originX, day)
}

// Spec: RV-1, RV-6, FR-158, FR-054
/** @purity pure */
export function xOfInstant(layout: TimeAxis, instant: number): number {
  if (layout.originDay === null) return layout.originX
  return layout.originX + (instant / MINUTES_PER_CALENDAR_DAY - serialOf(layout.originDay)) * layout.pxPerDay
}

// Spec: FR-103, T-378, IMPS-1600
/** @purity pure */
export function snappedInstantAtX(layout: TimeAxis, x: number, snapMinutes: number): number | null {
  if (layout.originDay === null || layout.pxPerDay <= 0) return null
  const minutes = (serialOf(layout.originDay) + (x - layout.originX) / layout.pxPerDay) * MINUTES_PER_CALENDAR_DAY
  return Math.round(minutes / snapMinutes) * snapMinutes
}
