// @ts-check
// Converts a GRS JSON 1.x document into GRS JSON 2.0.0. It is step JCS-3 of the GRS JSON Version
// Converter (spec/grs-json-converter-spec-ja.md, JCR-32 to JCR-34, CR-943; JCR-35, CR-951;
// JCR-36 to JCR-43, CR-955).
//
// GRS JSON 2.0.0 holds the slopes of a task in elapsed minutes: startSlopeCalendarDays becomes
// startSlopeElapsedMinutes and finishSlopeCalendarDays becomes finishSlopeElapsedMinutes, 1440 minutes for each
// day, in the same place. The Alias of the two MSPDI frames that carry the slopes follows.
//
// GRS JSON 2.0.0 asks every started task for its Actual Stop or Actual Finish and stores no percentage. The six
// progress keys of a 1.x task become the five of table T-019, and a missing actual date is filled by table 7
// (JCR-37). The setting and the table column of the percentage take their new names (JCR-39).
//
// The 1.x GRS read a finish date without a time as the end of the working time of its day; the GRS of 2.0.0 reads the
// default finish time in it. Where the two differ, the instant the 1.x GRS read is written, so every length stays (JCR-42).
//
// A text longer than GRS JSON 2.0.0 allows is cut at its end, and a hyperlink URL is left out, each with a note
// holding the full text (JCR-35).
//
// Spec: IMPS-2121, IMPS-2290, IMPS-2291, IMPS-2292

import {
  OMITTED_TASK_COLUMNS,
  fieldOmissionOf,
  scheduleWithMspdiOmissions,
  taskOmissionNoteOf,
} from './mspdi-omissions.mjs'
import { scheduleImportOmissionOf } from './schedule-import-omission.mjs'

/** The root key of the semver versions (JCV-3, JCV-4). */
const VERSION_KEY = 'grsJsonVersion'
const MINUTES_PER_DAY = 1440
const MS_PER_MINUTE = 60000
/** @type {Readonly<Record<string, string>>} */
const NEW_KEY_OF = { startSlopeCalendarDays: 'startSlopeElapsedMinutes', finishSlopeCalendarDays: 'finishSlopeElapsedMinutes' }
/** The FieldID values of the MSPDI frames Number1 and Number2, which carry the slopes (JCR-34). */
const SLOPE_FIELD_IDS = ['188743767', '188743768']
/** The texts GRS reads as a date-time (IMPS-764): the date, then a time with an offset or fractional seconds, or an offset alone. */
const READ_DATE_TIME = /^(\d{4}-\d{2}-\d{2})(?:[T ](\d{2}:\d{2})(?:(:\d{2})(?:\.\d+)?(Z|[+-]\d{2}:?\d{2})?)?|Z|[+-]\d{2}:?\d{2})?$/
const UTC_OFFSET = /([+-])(\d{2}):?(\d{2})$/
const GREATEST_OFFSET_MINUTES = 14 * 60
/** The time zones GRS JSON 2.0.0 accepts for the schedule data (JCR-41); semver-1-to-2-progress.test.ts holds the list to the schema. */
const SCHEDULE_DATA_UTC_OFFSETS = [
  '-12:00', '-11:00', '-10:00', '-09:00', '-08:00', '-07:00', '-06:00', '-05:00', '-04:00', '-03:00', '-02:00', '-01:00', '+00:00', '+01:00',
  '+02:00', '+03:00', '+04:00', '+05:00', '+05:30', '+06:00', '+07:00', '+08:00', '+09:00', '+10:00', '+11:00', '+12:00', '+13:00',
]
const LOCAL_DATE_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::[0-5]\d)?$/
const CUT_NOTE = 'The converter shortened the slopes of a task, because the start slope plus the finish slope was longer than the time from the start to the finish of the task. The converter kept as much of the start slope as fits, and then as much of the finish slope as fits'
/**
 * The notes N1 to N6 of JCR-40, in the order they are listed.
 * Why: the owner approved these sentences word for word (JDG-5046).
 */
const PROGRESS_NOTES = {
  startFilled: 'A task had progress but no Actual Start. The converter set the Actual Start to the Planned Start. For a milestone without a duration, or if the Planned Start was later than the Actual Finish (or than the Actual Stop, if the task had no Actual Finish), the converter set the Actual Start to the Actual Finish or the Actual Stop',
  stopFilled: 'A started task had no Actual Stop. The converter calculated the Actual Stop from the % Complete. If the % Complete was missing or 0, or if the converter could not calculate the Actual Stop from the % Complete, the converter set the Actual Stop to the Actual Start',
  percentRemoved: 'DATA LOSS: A task had a % Complete but no actual dates, and the converter could not calculate dates from the % Complete, because the task is a milestone without a duration or the % Complete is over 100. The converter removed the % Complete and kept the task as not started',
  resumeRemoved: 'DATA LOSS: The converter removed the Resume Date of a task, because only a suspended task with a confirmed Resume Date can have a Planned Resume',
  stopRemoved: 'DATA LOSS: The converter removed the Actual Stop of a finished task, because a finished task has only an Actual Start and an Actual Finish',
  percentChanged: 'DATA LOSS: The converter removed the % Complete of a started task, because the % Complete was different from the Actual to Planned Duration. GRS calculates the Actual to Planned Duration from the dates of the task',
}
/**
 * The notes N7 and N8 of JCR-40, listed after N6. N8 names no uid.
 * Why: the owner approved these sentences word for word (BGQA152 question 3).
 */
const FINISH_TIME_NOTE = 'The finish or another end date of a task, or a date of a milestone, had no time. The converter wrote the time when the published beta ended the day, so the length of the task stays the same. If the written time is 00:00 of the next day, GRS shows the next day as the date'
const STATUS_DATE_TIME_NOTE = 'The status date had no time. The converter wrote the time when the published beta ended the day. If the written time is 00:00 of the next day, GRS shows the next day as the date'
const EXAMPLES_SHOWN = 5

/** The progress keys of a GRS JSON 1.x task, replaced together (JCR-36). */
const OLD_PROGRESS_KEYS = ['actualStart', 'stop', 'resume', 'resumeValid', 'actualFinish', 'percentComplete']
/**
 * The names two of them take in GRS JSON 2.0.0 (JCR-36).
 * @type {Readonly<Record<string, string>>}
 */
const NEW_PROGRESS_KEY_OF = { stop: 'actualStop', resume: 'plannedResume' }
/**
 * Every column JCR-42 writes a time in (table T-350): of a Task or a BaselineTask, of one that is a milestone (WT-5), and of the Project.
 * Why: a milestone, a deadline and the status date have no length to keep, but a task that ends on the same day moves, and they stay in order with it (CR-955 decision 17, BGQA152 question 2).
 */
const FINISH_SIDE_KEYS = ['finish', 'stop', 'actualFinish', 'deadline']
const MILESTONE_FINISH_SIDE_KEYS = [...FINISH_SIDE_KEYS, 'start', 'actualStart', 'resume']
const PROJECT_FINISH_SIDE_KEYS = ['statusDate']
const OLD_LABEL_SETTING = 'isPercentCompleteLabelVisible'
const NEW_LABEL_SETTING = 'isActualToPlannedDurationLabelVisible'
const OLD_PERCENT_COLUMN = 'percentComplete'
const NEW_PERCENT_COLUMN = 'actualToPlannedDurationPercent'

/** The first and last day GRS accepts (table T-214). */
const FIRST_DAY = '1984-01-01'
const LAST_DAY = '2149-12-31'
const LAST_MINUTE = `${LAST_DAY}T23:59:00`
/** The working times of a working day that states none, and the calendar of a document without one (table T-209). */
const DEFAULT_WORKING_TIMES = [{ fromTime: '08:00:00', toTime: '12:00:00' }, { fromTime: '13:00:00', toTime: '17:00:00' }]
const DEFAULT_WEEK_DAYS = [1, 2, 3, 4, 5, 6, 7].map((dayType) => ({ dayType, dayWorking: dayType >= 2 && dayType <= 6 }))
const DEFAULT_WEEK_START_DAY = 1
const DEFAULT_FINISH_MINUTE = 17 * 60
const CLOCK_TIME = /^(\d{2}):(\d{2})(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})?$/

/**
 * @typedef {{ ok: true, doc: Record<string, unknown>, notes: string[] }} Semver2Converted
 * @typedef {{ ok: false, message: string }} Semver2Refused
 * @typedef {{ readonly place: string, readonly maxLength: number, readonly isUrl: boolean }} TextColumn
 *   place: a JSON Pointer with `*` for each element of an array (grs-json-versions.json, read from the schema)
 * @typedef {Record<'cut' | 'finishTimeWritten' | keyof typeof PROGRESS_NOTES, string[]>} NotedUids the uids each note names
 * @typedef {'start' | 'finish'} DateSide which end of its day a date without a time stands for (table T-350)
 * @typedef {{ readonly from: number, readonly to: number }} Span minutes of one day
 * @typedef {{ readonly spansOn: (daySerial: number) => readonly Span[], readonly usualSpans: readonly Span[], readonly utcOffsetMinutes: number | null, readonly defaultFinishMinute: number }} ProjectCalendar
 *   utcOffsetMinutes: of the time zone of the schedule data, or null where it is missing or GRS JSON 2.0.0 does not accept it
 *   defaultFinishMinute: of project.defaultFinishTime, else of S-483 (IMPS-909)
 * @typedef {{ readonly actualStart?: unknown, readonly actualStop?: unknown, readonly actualFinish?: unknown }} ActualDates
 *
 * The progress of a 1.x task; a key it does not hold, or holds as null, is undefined.
 * @typedef {object} OldProgress
 * @property {unknown} actualStart
 * @property {unknown} stop
 * @property {unknown} resume
 * @property {unknown} resumeValid
 * @property {unknown} actualFinish
 * @property {unknown} percentComplete
 * @property {unknown} start the planned start
 * @property {boolean} isPercentUsable
 * @property {(end: unknown) => boolean} isStartedByPlan whether the planned start can stand before this end of the actual
 * @property {(actualStart: unknown) => unknown} calculatedStop
 * @property {unknown} startAsEnd the Actual Start as the end of an actual of no length
 * @property {(end: unknown) => unknown} endAsStart an end of the actual as the start of an actual of no length
 */

/** @param {unknown} value @returns {value is Record<string, unknown>} @purity pure */
function isFields(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

/**
 * The same fields in the same order, with some keys renamed and some values replaced.
 * @param {Record<string, unknown>} fields
 * @param {(key: string, value: unknown) => readonly [string, unknown]} entryOf
 * @purity pure
 */
function mapped(fields, entryOf) {
  return Object.fromEntries(Object.entries(fields).map(([key, value]) => entryOf(key, value)))
}

/**
 * The minutes since 1970 of a local date-time, or null where the value is not one. The seconds are ignored, as GRS does.
 * @param {unknown} value
 * @purity pure
 */
function minutesOfDateTime(value) {
  if (typeof value !== 'string' || !LOCAL_DATE_TIME.test(value)) return null
  // Why: the stored date-times are wall clock; reading them as UTC counts every day as 1440 minutes.
  const minutes = Math.floor(Date.parse(`${value.slice(0, 16)}Z`) / MS_PER_MINUTE)
  // Trap: Date.parse reads 2026-02-30 as 2026-03-02.
  return Number.isFinite(minutes) && dateTimeOfMinutes(minutes).slice(0, 16) === value.slice(0, 16) ? minutes : null
}

/** @param {number} minutes @purity pure */
function dateTimeOfMinutes(minutes) {
  return new Date(minutes * MS_PER_MINUTE).toISOString().slice(0, 19)
}

/** @param {unknown} value @purity pure */
function daySerialOf(value) {
  const minutes = typeof value === 'string' ? minutesOfDateTime(`${value.trim().slice(0, 10)}T00:00`) : null
  return minutes === null ? null : minutes / MINUTES_PER_DAY
}

/**
 * The elapsed minutes from start to finish as GRS reads the two (JCR-41), 0 where the finish stands before the start, or null where one of them cannot be read.
 * @param {Record<string, unknown>} task
 * @param {ProjectCalendar} calendar
 * @purity pure
 */
function planMinutesOf(task, calendar) {
  const start = instantOnSide(calendar, task['start'], startSideOf(task))
  const finish = instantOnSide(calendar, task['finish'], 'finish')
  return start === null || finish === null ? null : Math.max(finish - start, 0)
}

/** @param {unknown} days @purity pure */
function inMinutes(days) {
  return typeof days === 'number' ? days * MINUTES_PER_DAY : days
}

/**
 * @param {Record<string, unknown>} task
 * @param {ProjectCalendar} calendar
 * @param {NotedUids} noted
 * @purity non-pure
 */
function withSlopesInMinutes(task, calendar, noted) {
  if (!isFields(task['grs'])) return task
  const grs = mapped(task['grs'], /** @purity pure */ (key, value) => {
    const renamed = Object.hasOwn(NEW_KEY_OF, key) ? NEW_KEY_OF[key] : undefined
    return renamed === undefined ? [key, value] : [renamed, inMinutes(value)]
  })
  const startSlope = typeof grs['startSlopeElapsedMinutes'] === 'number' ? grs['startSlopeElapsedMinutes'] : 0
  const finishSlope = typeof grs['finishSlopeElapsedMinutes'] === 'number' ? grs['finishSlopeElapsedMinutes'] : 0
  const plan = planMinutesOf(task, calendar)
  if (plan !== null && startSlope + finishSlope > plan) {
    const kept = Math.min(startSlope, plan)
    if (typeof grs['startSlopeElapsedMinutes'] === 'number') grs['startSlopeElapsedMinutes'] = kept
    if (typeof grs['finishSlopeElapsedMinutes'] === 'number') grs['finishSlopeElapsedMinutes'] = Math.min(finishSlope, plan - kept)
    noted.cut.push(String(task['uid']))
  }
  return mapped(task, (key, value) => [key, key === 'grs' ? grs : value])
}

// ---- the working time of the project calendar (JCR-38). Why: the converter cannot read src/ (JCR-22), so this
// repeats what working-calendar.ts counts; semver-1-to-2-progress.test.ts holds the two to the same answers.

const DAYS_WALKED_AT_MOST = Number(daySerialOf(LAST_DAY)) - Number(daySerialOf(FIRST_DAY))

/** @param {unknown} value @returns {Record<string, unknown>[]} @purity pure */
function rowsOf(value) {
  return Array.isArray(value) ? value.filter(isFields) : []
}

/** @param {unknown} value @param {boolean} isEnd @purity pure */
function minuteOfDay(value, isEnd) {
  const hit = typeof value === 'string' ? CLOCK_TIME.exec(value.trim()) : null
  if (hit === null) return null
  const minute = Number(hit[1]) * 60 + Number(hit[2])
  return isEnd && minute === 0 ? MINUTES_PER_DAY : minute
}

/** @param {unknown} workingTimes @returns {readonly Span[]} @purity pure */
function spansOf(workingTimes) {
  return rowsOf(workingTimes).flatMap(/** @purity pure */ (one) => {
    const from = minuteOfDay(one['fromTime'], false)
    const to = minuteOfDay(one['toTime'], true)
    return from !== null && to !== null && from < to ? [{ from, to }] : []
  }).sort((a, b) => a.from - b.from)
}

/** @param {Record<string, unknown>} day a weekday or an exception @returns {readonly Span[]} @purity pure */
function spansWorked(day) {
  if (day['dayWorking'] !== true) return []
  const own = spansOf(day['workingTimes'])
  return own.length > 0 ? own : spansOf(DEFAULT_WORKING_TIMES)
}

/**
 * The working times most weekdays share, the first in the week where two sets are as common.
 * @param {Record<string, unknown>[]} weekDays
 * @param {unknown} weekStartDay
 * @returns {readonly Span[]}
 * @purity pure
 */
function usualSpansOf(weekDays, weekStartDay) {
  const firstDayType = (typeof weekStartDay === 'number' ? weekStartDay : DEFAULT_WEEK_START_DAY) + 1
  /** @param {Record<string, unknown>} day */
  const placeInWeek = (day) => (Number(day['dayType']) - firstDayType + 7) % 7
  const sets = weekDays.filter((day) => day['dayWorking'] === true).sort((a, b) => placeInWeek(a) - placeInWeek(b))
    .map((day) => spansOf(day['workingTimes'])).filter((spans) => spans.length > 0)
  /** @param {readonly Span[]} spans */
  const daysWith = (spans) => sets.filter((one) => JSON.stringify(one) === JSON.stringify(spans)).length
  const [first, ...others] = sets
  if (first === undefined) return spansOf(DEFAULT_WORKING_TIMES)
  return others.reduce((usual, spans) => (daysWith(spans) > daysWith(usual) ? spans : usual), first)
}

/** @param {Record<string, unknown>} exception @purity pure */
function isOneOff(exception) {
  const type = exception['type'] ?? null
  const period = exception['period'] ?? null
  return type === null || type === 9 || (type === 1 && (period === null || period === 1))
}

/** @param {unknown} scheduleData @returns {ProjectCalendar} @purity pure */
function projectCalendarOf(scheduleData) {
  const data = isFields(scheduleData) ? scheduleData : {}
  const project = isFields(data['project']) ? data['project'] : {}
  const calendars = rowsOf(data['calendars'])
  const named = calendars.find((one) => one['uid'] === project['calendarUid'])
  const calendar = named ?? calendars.find((one) => one['isBaseCalendar'] === true) ?? { weekDays: DEFAULT_WEEK_DAYS }
  const weekDays = rowsOf(calendar['weekDays'])
  const spansOfDayType = [1, 2, 3, 4, 5, 6, 7].map((dayType) => spansWorked(weekDays.find((one) => one['dayType'] === dayType) ?? {}))
  const exceptions = rowsOf(calendar['exceptions']).filter(isOneOff).flatMap(/** @purity pure */ (one) => {
    const from = daySerialOf(one['fromDate'])
    return from === null ? [] : [{ from, toInclusive: daySerialOf(one['toDate']) ?? from, spans: spansWorked(one) }]
  })
  // Why: every task walks the same days; read once, a file of 50,000 tasks converts in seconds.
  /** @type {Map<number, readonly Span[]>} */
  const spansRead = new Map()
  const zone = isFields(data['scheduleDataTimeZone']) ? data['scheduleDataTimeZone']['utcOffset'] : undefined
  return {
    utcOffsetMinutes: typeof zone === 'string' && SCHEDULE_DATA_UTC_OFFSETS.includes(zone) ? utcOffsetMinutesOf(zone) : null,
    defaultFinishMinute: minuteOfDay(project['defaultFinishTime'], false) ?? DEFAULT_FINISH_MINUTE,
    spansOn: /** @purity non-pure */ (daySerial) => {
      const held = spansRead.get(daySerial)
      if (held !== undefined) return held
      const exception = exceptions.find((one) => daySerial >= one.from && daySerial <= one.toInclusive)
      // Why: day 0, 1970-01-01, was a Thursday, dayType 5.
      const spans = exception?.spans ?? spansOfDayType[(daySerial + 4) % 7] ?? []
      spansRead.set(daySerial, spans)
      return spans
    },
    usualSpans: usualSpansOf(weekDays, project['weekStartDay']),
  }
}

/**
 * The spans of one day; a day the work starts or ends on counts as worked although the calendar does not work it.
 * @param {ProjectCalendar} calendar
 * @param {number} daySerial
 * @param {readonly number[]} edgeDays
 * @purity pure
 */
function spansWithEdges(calendar, daySerial, edgeDays) {
  const spans = calendar.spansOn(daySerial)
  return spans.length === 0 && edgeDays.includes(daySerial) ? calendar.usualSpans : spans
}

/**
 * The working minutes from one instant to another, 0 where the other is not later, or null where they are further apart than GRS counts.
 * @param {ProjectCalendar} calendar
 * @param {number} from
 * @param {number} to
 * @purity pure
 */
function workingMinutesBetween(calendar, from, to) {
  const firstDay = Math.floor(from / MINUTES_PER_DAY)
  const lastDay = Math.ceil(to / MINUTES_PER_DAY) - 1
  if (lastDay - firstDay > DAYS_WALKED_AT_MOST) return null
  let minutes = 0
  for (let day = firstDay; day <= lastDay; day += 1) {
    const base = day * MINUTES_PER_DAY
    for (const span of spansWithEdges(calendar, day, [firstDay, lastDay])) {
      minutes += Math.max(0, Math.min(span.to, to - base) - Math.max(span.from, from - base))
    }
  }
  return minutes
}

/**
 * The earliest instant with this many working minutes between it and an earlier one, or null where the calendar never reaches it.
 * @param {ProjectCalendar} calendar
 * @param {number} from
 * @param {number} minutes more than 0
 * @purity pure
 */
function instantAfterWorkingMinutes(calendar, from, minutes) {
  const firstDay = Math.floor(from / MINUTES_PER_DAY)
  let remaining = minutes
  for (let day = firstDay; day <= firstDay + DAYS_WALKED_AT_MOST; day += 1) {
    const base = day * MINUTES_PER_DAY
    for (const span of spansWithEdges(calendar, day, [firstDay])) {
      const startMinute = Math.max(span.from, from - base)
      const worked = Math.max(0, span.to - startMinute)
      if (worked >= remaining) return base + startMinute + remaining
      remaining -= worked
    }
  }
  return null
}

/**
 * The minutes an offset such as +09:00 or Z is ahead of UTC, or null where GRS accepts no such offset.
 * @param {unknown} offset
 * @purity pure
 */
function utcOffsetMinutesOf(offset) {
  if (offset === 'Z') return 0
  const parts = typeof offset === 'string' ? UTC_OFFSET.exec(offset) : null
  if (parts === null || Number(parts[3]) > 59) return null
  const size = Number(parts[2]) * 60 + Number(parts[3])
  if (size > GREATEST_OFFSET_MINUTES) return null
  return parts[1] === '-' ? -size : size
}

/**
 * The local date, or the local minutes since 1970, that GRS reads in a date-time (IMPS-764), or null where it reads none. An
 * offset is converted to the time zone of the schedule data, and fractional seconds and the spaces around the text are ignored.
 * Why: GRS converts the same text when it opens the file, so what the converter counts must be counted from the converted one.
 * Without a time zone of the schedule data, a time with an offset is not read: GRS refuses that document, and a guess would give wrong notes.
 * @param {ProjectCalendar} calendar
 * @param {unknown} value
 * @returns {string | number | null}
 * @purity pure
 */
function dateOrMinutesOf(calendar, value) {
  const hit = typeof value === 'string' ? READ_DATE_TIME.exec(value.trim()) : null
  if (hit === null) return null
  const [whole, date = '', clock, seconds = '', timeOffset] = hit
  const offsetMinutes = clock === undefined ? utcOffsetMinutesOf(whole.slice(date.length) || 'Z') : utcOffsetMinutesOf(timeOffset ?? 'Z')
  if (offsetMinutes === null) return null
  if (clock === undefined) return daySerialOf(date) === null ? null : date
  const minutes = minutesOfDateTime(`${date}T${clock}${seconds}`)
  if (minutes === null || timeOffset === undefined) return minutes
  return calendar.utcOffsetMinutes === null ? null : minutes - offsetMinutes + calendar.utcOffsetMinutes
}

/**
 * The instant GRS reads in a date-time (JCR-41), or null where it reads none. A date without a time is the start of the working
 * time of its day on a start side and the end of it on a finish side.
 * @param {ProjectCalendar} calendar
 * @param {unknown} value
 * @param {DateSide} side
 * @purity pure
 */
function instantOnSide(calendar, value, side) {
  const read = dateOrMinutesOf(calendar, value)
  if (typeof read !== 'string') return read
  const daySerial = daySerialOf(read)
  if (daySerial === null) return null
  const [first, last] = [0, -1].map((place) => spansWithEdges(calendar, daySerial, [daySerial]).at(place))
  const edge = side === 'start' ? first?.from ?? 0 : last?.to ?? MINUTES_PER_DAY
  return daySerial * MINUTES_PER_DAY + edge
}

/**
 * Whether two ends of an actual are the same instant (JCR-40, note N5); the texts are compared where one of them cannot be read.
 * @param {ProjectCalendar} calendar
 * @param {unknown} one
 * @param {unknown} other
 * @purity pure
 */
function isSameEnd(calendar, one, other) {
  const [first, second] = [instantOnSide(calendar, one, 'finish'), instantOnSide(calendar, other, 'finish')]
  return first === null || second === null ? one === other : first === second
}

/**
 * The side of a start: a milestone starts at the end of the working time of its day (WT-5).
 * @param {Record<string, unknown>} task
 * @returns {DateSide}
 * @purity pure
 */
function startSideOf(task) {
  return task['milestone'] === true ? 'finish' : 'start'
}

/**
 * A date for a key of the other side: a date without a time is written as the instant it was read as, because the other side reads another instant in it (JCR-37).
 * @param {ProjectCalendar} calendar
 * @param {unknown} value
 * @param {DateSide} side the side the value was read on
 * @purity pure
 */
function writtenOnOtherSide(calendar, value, side) {
  const instant = typeof dateOrMinutesOf(calendar, value) === 'string' ? instantOnSide(calendar, value, side) : null
  return instant === null ? value : writtenDateTimeOf(instant)
}

/**
 * The text an instant is written as. The end of the last day GRS accepts is written one minute early, because GRS leaves out a task with a date after that day (JCR-43).
 * @param {number} instant
 * @purity pure
 */
function writtenDateTimeOf(instant) {
  return minutesOfDateTime(LAST_MINUTE) === instant - 1 ? LAST_MINUTE : dateTimeOfMinutes(instant)
}

/**
 * A finish-side date without a time as the instant the 1.x GRS read in it (JCR-42), or the value itself where GRS JSON 2.0.0 reads the same instant or the value holds a time.
 * @param {ProjectCalendar} calendar
 * @param {unknown} value
 * @purity pure
 */
function withFinishTime(calendar, value) {
  const read = dateOrMinutesOf(calendar, value)
  const instant = typeof read === 'string' ? instantOnSide(calendar, value, 'finish') : null
  if (instant === null || instant === Number(daySerialOf(read)) * MINUTES_PER_DAY + calendar.defaultFinishMinute) return value
  const text = writtenDateTimeOf(instant)
  // Trap: the day after 9999-12-31 has a year of five digits, a text GRS JSON does not hold.
  return LOCAL_DATE_TIME.test(text) ? text : value
}

/**
 * A row with the times of JCR-42 written in its finish-side columns.
 * @param {Record<string, unknown>} row
 * @param {ProjectCalendar} calendar
 * @param {readonly string[]} [keys] the columns of a Task or a BaselineTask where none are given
 * @purity pure
 */
function withFinishTimes(row, calendar, keys = row['milestone'] === true ? MILESTONE_FINISH_SIDE_KEYS : FINISH_SIDE_KEYS) {
  return mapped(row, (key, value) => [key, keys.includes(key) ? withFinishTime(calendar, value) : value])
}

/**
 * The Actual Stop a percentage gives: that share of the planned working time after the Actual Start, or the instant of the Actual Start where it cannot be counted (JCR-38).
 * @param {Record<string, unknown>} task
 * @param {unknown} actualStart
 * @param {number} percent
 * @param {ProjectCalendar} calendar
 * @purity pure
 */
function calculatedStopOf(task, actualStart, percent, calendar) {
  const side = startSideOf(task)
  const [start, finish, from] = [instantOnSide(calendar, task['start'], side), instantOnSide(calendar, task['finish'], 'finish'), instantOnSide(calendar, actualStart, side)]
  const atStart = writtenOnOtherSide(calendar, actualStart, side)
  if (start === null || finish === null || from === null) return atStart
  const planned = workingMinutesBetween(calendar, start, finish)
  const worked = planned === null ? 0 : Math.round(planned * percent / 100)
  const stop = worked === 0 ? null : instantAfterWorkingMinutes(calendar, from, worked)
  if (stop === null) return atStart
  const text = writtenDateTimeOf(stop)
  return text.slice(0, 10) >= FIRST_DAY && text.slice(0, 10) <= LAST_DAY ? text : atStart
}

/**
 * The Actual to Planned Duration GRS shows for a started task (FR-012): the actual working time in percent of the planned one.
 * @param {Record<string, unknown>} task
 * @param {ActualDates} actual
 * @param {ProjectCalendar} calendar
 * @purity pure
 */
function actualToPlannedDurationPercentOf(task, actual, calendar) {
  const side = startSideOf(task)
  /** @param {unknown} from @param {unknown} to @purity pure */
  const minutesOf = (from, to) => {
    const [start, finish] = [instantOnSide(calendar, from, side), instantOnSide(calendar, to, 'finish')]
    return start === null || finish === null ? null : workingMinutesBetween(calendar, start, finish)
  }
  const planned = minutesOf(task['start'], task['finish'])
  if (planned === null) return 0
  if (planned === 0 || task['milestone'] === true) return has(actual.actualFinish) ? 100 : 0
  return Math.round((minutesOf(actual.actualStart, actual.actualFinish ?? actual.actualStop) ?? 0) * 100 / planned)
}

// ---- the progress of a task (JCR-36, JCR-37, JCR-40)

/**
 * Table 7 (JCR-37): the first row that fits a task gives the actual dates it is written with. Not started where none fits (JCA-10).
 *
 * Why: the MSPDI import leaves out four shapes of task that these rows keep, as the owner decided (JDG-5045). A planned start after the end of the actual: JCA-6, JCA-8. A milestone with a percentage alone: JCA-10. A started milestone
 * without an Actual Finish: JCA-2, JCA-4, JCA-8. An actual that ends before it starts: JCA-1, JCA-2.
 * @type {readonly { readonly fits: (held: OldProgress) => boolean, readonly dates: (held: OldProgress) => ActualDates }[]}
 */
const FILL_ROWS = [
  { fits: (held) => has(held.actualStart) && has(held.actualFinish), dates: (held) => ({ actualStart: held.actualStart, actualFinish: held.actualFinish }) }, // JCA-1
  { fits: (held) => has(held.actualStart) && has(held.stop), dates: (held) => ({ actualStart: held.actualStart, actualStop: held.stop }) }, // JCA-2
  { fits: (held) => has(held.actualStart) && held.isPercentUsable, dates: (held) => ({ actualStart: held.actualStart, actualStop: held.calculatedStop(held.actualStart) }) }, // JCA-3
  { fits: (held) => has(held.actualStart), dates: (held) => ({ actualStart: held.actualStart, actualStop: held.startAsEnd }) }, // JCA-4
  { fits: (held) => has(held.actualFinish) && held.isStartedByPlan(held.actualFinish), dates: (held) => ({ actualStart: held.start, actualFinish: held.actualFinish }) }, // JCA-5
  { fits: (held) => has(held.actualFinish), dates: (held) => ({ actualStart: held.endAsStart(held.actualFinish), actualFinish: held.actualFinish }) }, // JCA-6
  { fits: (held) => has(held.stop) && held.isStartedByPlan(held.stop), dates: (held) => ({ actualStart: held.start, actualStop: held.stop }) }, // JCA-7
  { fits: (held) => has(held.stop), dates: (held) => ({ actualStart: held.endAsStart(held.stop), actualStop: held.stop }) }, // JCA-8
  { fits: (held) => held.isPercentUsable, dates: (held) => ({ actualStart: held.start, actualStop: held.calculatedStop(held.start) }) }, // JCA-9
]

/** @param {unknown} value @purity pure */
function has(value) {
  return value !== undefined
}

/**
 * Whether table 7 treats a task as a milestone. A milestone whose Planned Finish is later than its Planned Start has a duration
 * and is filled as any other task (JCR-37), as the MSPDI import reads it (MR-14).
 * @param {Record<string, unknown>} task
 * @param {ProjectCalendar} calendar
 * @purity pure
 */
function isMilestoneWithoutDuration(task, calendar) {
  if (task['milestone'] !== true) return false
  const [start, finish] = [task['start'], task['finish']].map((one) => instantOnSide(calendar, one, 'finish'))
  return !(typeof start === 'number' && typeof finish === 'number' && finish > start)
}

/**
 * @param {Record<string, unknown>} task
 * @param {ProjectCalendar} calendar
 * @returns {OldProgress}
 * @purity pure
 */
function oldProgressOf(task, calendar) {
  const isMilestone = isMilestoneWithoutDuration(task, calendar)
  const actualStart = task['actualStart'] ?? undefined
  const percent = task['percentComplete'] ?? undefined
  const isPercentUsable = !isMilestone && Number.isInteger(percent) && Number(percent) >= 1 && Number(percent) <= 100
  return {
    actualStart,
    stop: task['stop'] ?? undefined,
    resume: task['resume'] ?? undefined,
    resumeValid: task['resumeValid'] ?? undefined,
    actualFinish: task['actualFinish'] ?? undefined,
    percentComplete: percent,
    start: task['start'],
    isPercentUsable,
    isStartedByPlan: /** @purity pure */ (end) => {
      const [startInstant, endInstant] = [instantOnSide(calendar, task['start'], startSideOf(task)), instantOnSide(calendar, end, 'finish')]
      return !isMilestone && startInstant !== null && endInstant !== null && startInstant <= endInstant
    },
    calculatedStop: (from) => calculatedStopOf(task, from, Number(percent), calendar),
    startAsEnd: writtenOnOtherSide(calendar, actualStart, startSideOf(task)),
    endAsStart: (end) => writtenOnOtherSide(calendar, end, 'finish'),
  }
}

/**
 * @param {Record<string, unknown>} task
 * @param {ProjectCalendar} calendar
 * @param {NotedUids} noted
 * @purity non-pure
 */
function withNewProgressKeys(task, calendar, noted) {
  const place = Object.keys(task).find((key) => OLD_PROGRESS_KEYS.includes(key))
  if (place === undefined) return task
  const held = oldProgressOf(task, calendar)
  const actual = FILL_ROWS.find((one) => one.fits(held))?.dates(held) ?? {}
  const { actualStart, actualStop, actualFinish } = actual
  const isSuspended = has(actualStop) && (held.resumeValid === false || has(held.resume))
  const plannedResume = isSuspended && held.resumeValid !== false ? held.resume : undefined

  const uid = String(task['uid'])
  if (has(actualStart) && !has(held.actualStart)) noted.startFilled.push(uid)
  if (has(actualStop) && !has(held.stop)) noted.stopFilled.push(uid)
  if (!has(actualStart) && Number(held.percentComplete) > 0) noted.percentRemoved.push(uid)
  if (has(held.resume) && !has(plannedResume)) noted.resumeRemoved.push(uid)
  if (has(held.stop) && has(actualFinish) && !isSameEnd(calendar, held.stop, actualFinish)) noted.stopRemoved.push(uid)
  if (has(actualStart) && has(held.percentComplete) && held.percentComplete !== actualToPlannedDurationPercentOf(task, actual, calendar)) noted.percentChanged.push(uid)

  const progress = Object.entries({ actualStart, actualStop, isSuspended: isSuspended ? true : undefined, plannedResume, actualFinish })
    .filter(([, value]) => has(value))
  return Object.fromEntries(Object.entries(task).flatMap(([key, value]) =>
    (key === place ? progress : OLD_PROGRESS_KEYS.includes(key) ? [] : [[key, value]])))
}

/** @param {Map<string, string[]>} uidsByNote @param {string} taskFieldPath @param {string} uid @purity non-pure */
function addTaskOmissionUid(uidsByNote, taskFieldPath, uid) {
  const note = taskOmissionNoteOf(taskFieldPath)
  const uids = uidsByNote.get(note) ?? []
  uids.push(uid)
  uidsByNote.set(note, uids)
}

/** @param {Record<string, unknown>} task @param {Map<string, string[]>} uidsByNote */
/** @purity non-pure */
function recordAndDropFormerTaskColumns(task, uidsByNote) {
  const columns = fieldOmissionOf(task, OMITTED_TASK_COLUMNS)
  const uid = Number.isInteger(task['uid']) ? String(task['uid']) : 'without an integer uid'
  for (const column of columns.omittedKeys) addTaskOmissionUid(uidsByNote, column, uid)
  return columns.keptFields
}

/**
 * One task: the times of JCR-42 first, because the slopes and the progress are counted from the dates that are written.
 * @param {Record<string, unknown>} task
 * @param {ProjectCalendar} calendar
 * @param {NotedUids} noted
 * @purity non-pure
 */
function convertedTask(task, calendar, noted) {
  const timed = withFinishTimes(task, calendar)
  const converted = withNewProgressKeys(withSlopesInMinutes(timed, calendar, noted), calendar, noted)
  // Why: table 7 removes the stop or the resume of some tasks, and no time is written in a removed date.
  const isTimeWritten = Object.keys(timed).some((key) => timed[key] !== task[key] && converted[NEW_PROGRESS_KEY_OF[key] ?? key] === timed[key])
  if (isTimeWritten) noted.finishTimeWritten.push(String(task['uid']))
  return changedAt(converted, ['grs', 'importOrigin'], (origin) =>
    withFieldRenamed(origin, 'mspdiImportCountWhenLastIncluded', 'documentMergeCountWhenLastIncluded'))
}

/**
 * @param {Record<string, unknown>} row
 * @param {ProjectCalendar} calendar
 * @param {NotedUids} noted
 * @purity non-pure
 */
function convertedBaselineTask(row, calendar, noted) {
  const timed = withFinishTimes(row, calendar)
  if (Object.keys(row).some((key) => timed[key] !== row[key])) noted.finishTimeWritten.push(String(row['uid']))
  return timed
}

// ---- the setting and the column of the percentage (JCR-39)

/** @param {unknown} holder a column filter or a column sort @purity pure */
function withColumnRenamed(holder) {
  if (!isFields(holder) || holder['column'] !== OLD_PERCENT_COLUMN) return holder
  return mapped(holder, (key, value) => [key, key === 'column' ? NEW_PERCENT_COLUMN : value])
}

/** @param {unknown} tableWindow @purity pure */
function withColumnsRenamed(tableWindow) {
  const filtersRenamed = changedAt(tableWindow, ['columnFilters'], (filters) => (Array.isArray(filters) ? filters.map(withColumnRenamed) : filters))
  return changedAt(filtersRenamed, ['columnSort'], withColumnRenamed)
}

/** @param {unknown} document @purity pure */
function withPercentNamesRenamed(document) {
  const labelRenamed = changedAt(document, ['documentSettings', 'scheduleCanvasElements'], (elements) =>
    (isFields(elements) ? mapped(elements, (key, value) => [key === OLD_LABEL_SETTING ? NEW_LABEL_SETTING : key, value]) : elements))
  const search = changedAt(labelRenamed, ['documentSettings', 'tableWindows', 'searchWindow', 'columnFilters'], (filters) =>
    Array.isArray(filters) ? filters.filter((filter) => !isFields(filter) || filter['column'] !== 'progressStatus') : filters)
  return changedAt(search, ['documentSettings', 'tableWindows'], (windows) =>
    (isFields(windows) ? mapped(windows, (key, value) => [key, withColumnsRenamed(value)]) : windows))
}

/** @param {unknown} definition @purity pure */
function convertedDefinition(definition) {
  if (!isFields(definition) || !SLOPE_FIELD_IDS.includes(String(definition['FieldID']))) return definition
  const alias = definition['Alias']
  if (typeof alias !== 'string' || !Object.hasOwn(NEW_KEY_OF, alias)) return definition
  return mapped(definition, (key, value) => [key, key === 'Alias' ? NEW_KEY_OF[alias] : value])
}

/**
 * The value at a path of nested fields replaced; left as it is where the path is missing.
 * @param {unknown} value
 * @param {readonly string[]} path
 * @param {(held: unknown) => unknown} change
 * @returns {unknown}
 * @purity pure
 */
function changedAt(value, path, change) {
  const [step, ...rest] = path
  if (step === undefined) return change(value)
  if (!isFields(value) || !Object.hasOwn(value, step)) return value
  return mapped(value, (key, held) => [key, key === step ? changedAt(held, rest, change) : held])
}

/** @param {unknown} fields @param {string} oldKey @param {string} newKey */
/** @purity pure */
function withFieldRenamed(fields, oldKey, newKey) {
  if (!isFields(fields) || !Object.hasOwn(fields, oldKey)) return fields
  if (Object.hasOwn(fields, newKey)) {
    return Object.fromEntries(Object.entries(fields).filter(([key]) => key !== oldKey))
  }
  return mapped(fields, (key, value) => [key === oldKey ? newKey : key, value])
}

const GRAPHEMES = new Intl.Segmenter([], { granularity: 'grapheme' })

/**
 * JCR-35: the first characters of a text, ending on the last grapheme boundary within the limit, or at the code point
 * limit when the first grapheme is longer than the limit (GRS IMPS-2221).
 * @param {string} text @param {number} limit
 * @purity pure
 */
function firstCharactersWithin(text, limit) {
  let keptCount = 0
  let keptEnd = 0
  for (const { segment, index } of GRAPHEMES.segment(text)) {
    const segmentCount = [...segment].length
    if (keptCount + segmentCount > limit) break
    keptCount += segmentCount
    keptEnd = index + segment.length
  }
  return keptEnd === 0 ? [...text].slice(0, limit).join('') : text.slice(0, keptEnd)
}

/**
 * JCR-35: the value with every text at the place within its column, the longer ones cut or, for a URL, left out.
 * @param {unknown} value
 * @param {readonly string[]} steps the place still to walk
 * @param {string} at the JSON Pointer walked so far
 * @param {TextColumn} column
 * @param {string[]} notes
 * @returns {unknown}
 * @purity non-pure
 */
function withTextsWithin(value, steps, at, column, notes) {
  const [step, ...rest] = steps
  if (step === undefined) return value
  if (step === '*') {
    return Array.isArray(value) ? value.map((one, index) => withTextsWithin(one, rest, `${at}/${index}`, column, notes)) : value
  }
  if (!isFields(value) || !Object.hasOwn(value, step)) return value
  const held = value[step]
  const where = `${at}/${step}`
  if (rest.length > 0) return mapped(value, (key, inner) => [key, key === step ? withTextsWithin(inner, rest, where, column, notes) : inner])
  if (typeof held !== 'string') return value
  const count = [...held].length
  if (count <= column.maxLength) return value
  if (column.isUrl) {
    notes.push(`${where} had ${count} characters, more than GRS JSON 2.0.0 allows, and was left out, because a cut URL points to another page; the full URL was: ${held}`)
    return Object.fromEntries(Object.entries(value).filter(([key]) => key !== step))
  }
  const kept = firstCharactersWithin(held, column.maxLength)
  notes.push(`${where} had ${count} characters, more than GRS JSON 2.0.0 allows, and was cut to the first ${[...kept].length}; the full text was: ${held}`)
  return mapped(value, (key, inner) => [key, key === step ? kept : inner])
}

/** @param {string} what @param {readonly string[]} uids @purity pure */
function noteOf(what, uids) {
  if (uids.length === 0) return []
  const where = `${uids.length > EXAMPLES_SHOWN ? 'for example ' : ''}${uids.slice(0, EXAMPLES_SHOWN).join(', ')}`
  return [`${what} (${uids.length > 1 ? `${uids.length} times; ` : ''}${where})`]
}

const GROUP_NAME_KEY = 'allowedEditorGroupName'
const GROUP_NAME_NOTE = 'DATA LOSS: The converter dropped TaskGroup.allowedEditorGroupName. Everyone can edit the task groups that had an allowedEditorGroupName'

// Spec: JCR-51
/** @param {unknown} group @returns {boolean} @purity pure */
function hasEditorGroupName(group) {
  return isFields(group) && Object.hasOwn(group, GROUP_NAME_KEY)
}

// Spec: JCR-51
// Why: a group name is not an ID, so no allowedEditorIds is made from the name.
/**
 * @param {unknown} document
 * @returns {{ readonly document: unknown, readonly notes: readonly string[] }}
 * @purity pure
 */
function editorGroupNamesDropped(document) {
  /** @type {string[]} */
  const notes = []
  const dropped = changedAt(document, ['scheduleData', 'taskGroups'], /** @purity non-pure */ (groups) => {
    if (!Array.isArray(groups) || !groups.some(hasEditorGroupName)) return groups
    notes.push(GROUP_NAME_NOTE)
    return groups.map((group) => (
      hasEditorGroupName(group) ? Object.fromEntries(Object.entries(group).filter(([key]) => key !== GROUP_NAME_KEY)) : group
    ))
  })
  return { document: dropped, notes }
}

// Spec: JCR-32
/**
 * Converts one GRS JSON 1.x document (JCR-32 to JCR-43, JCR-51).
 * @param {unknown} document the parsed JSON of the GRS JSON 1.x file
 * @param {string} grsJsonVersion the grsJsonVersion to write (the JCV-4 value)
 * @param {readonly TextColumn[]} [textColumns] the text columns of scheduleData and their limits (JCR-35)
 * @returns {Semver2Converted | Semver2Refused}
 * @purity pure
 */
export function convertSemver1ToSemver2(document, grsJsonVersion, textColumns = []) {
  if (typeof grsJsonVersion !== 'string' || grsJsonVersion === '') {
    throw new TypeError('convertSemver1ToSemver2 needs the grsJsonVersion to write as its second argument')
  }
  const found = isFields(document) ? document[VERSION_KEY] : undefined
  if (!isFields(document) || typeof found !== 'string' || !found.startsWith('1.')) {
    return { ok: false, message: 'The file is not a GRS JSON 1.x file: the major version of grsJsonVersion is not 1.' }
  }
  /** @type {NotedUids} */
  const noted = { cut: [], finishTimeWritten: [], startFilled: [], stopFilled: [], percentRemoved: [], resumeRemoved: [], stopRemoved: [], percentChanged: [] }
  /** @type {ProjectCalendar | undefined} */
  let read
  const calendar = () => (read ??= projectCalendarOf(document['scheduleData']))
  /** @type {Map<string, string[]>} */
  const omissionUidsByNote = new Map()
  const scheduleOmission = scheduleImportOmissionOf(document['scheduleData'])
  const withScheduleMergeCountRenamed = changedAt(document, ['scheduleData'], () =>
    withFieldRenamed(scheduleOmission.scheduleFields, 'mspdiImportCount', 'documentMergeCount'))
  const withoutEditorGroupNames = editorGroupNamesDropped(withScheduleMergeCountRenamed)
  const tasksConverted = changedAt(withPercentNamesRenamed(withoutEditorGroupNames.document), ['scheduleData', 'tasks'], (tasks) =>
    Array.isArray(tasks) ? tasks.map((task) => (
      isFields(task) ? convertedTask(recordAndDropFormerTaskColumns(task, omissionUidsByNote), calendar(), noted) : task
    )) : tasks)
  const baselinesConverted = changedAt(tasksConverted, ['scheduleData', 'baselineTasks'], (rows) =>
    Array.isArray(rows) ? rows.map((row) => (isFields(row) ? convertedBaselineTask(row, calendar(), noted) : row)) : rows)
  /** @type {string[]} */
  const statusDateNotes = []
  const projectConverted = changedAt(baselinesConverted, ['scheduleData', 'project'], /** @purity non-pure */ (project) => {
    if (!isFields(project)) return project
    const timed = withFinishTimes(project, calendar(), PROJECT_FINISH_SIDE_KEYS)
    if (timed['statusDate'] !== project['statusDate']) statusDateNotes.push(STATUS_DATE_TIME_NOTE)
    return timed
  })
  const framesNamed = changedAt(
    projectConverted,
    ['scheduleData', 'project', 'grs', 'passthrough', 'ExtendedAttributes', 'ExtendedAttribute'],
    (held) => (Array.isArray(held) ? held.map(convertedDefinition) : convertedDefinition(held)),
  )
  /** @type {string[]} */
  const textNotes = []
  const textsWithin = textColumns.reduce(
    (held, column) => withTextsWithin(held, column.place.split('/').slice(1), '', column, textNotes), framesNamed)
  const converted = /** @type {Record<string, unknown>} */ (changedAt(textsWithin, [VERSION_KEY], () => grsJsonVersion))
  const schedule = converted['scheduleData']
  const omissions = isFields(schedule) ? scheduleWithMspdiOmissions(schedule) : undefined
  for (const { key, taskUid } of omissions?.retiredTaskNoteOmissions ?? []) {
    const uid = Number.isInteger(taskUid) ? String(taskUid) : 'without an integer uid'
    addTaskOmissionUid(omissionUidsByNote, `grs.passthrough.${key}`, uid)
  }
  const doc = omissions === undefined ? converted : { ...converted, scheduleData: omissions.schedule }
  const progressNotes = /** @type {(keyof typeof PROGRESS_NOTES)[]} */ (Object.keys(PROGRESS_NOTES)).flatMap((kind) => noteOf(PROGRESS_NOTES[kind], noted[kind]))
  // Why: a task and its BaselineTask share one uid, which the note names once.
  const finishTimeNotes = noteOf(FINISH_TIME_NOTE, [...new Set(noted.finishTimeWritten)])
  const taskOmissionNotes = [...omissionUidsByNote].flatMap(([note, uids]) => noteOf(note, uids))
  return {
    ok: true,
    doc,
    notes: [
      ...noteOf(CUT_NOTE, noted.cut), ...textNotes, ...progressNotes, ...finishTimeNotes,
      ...statusDateNotes, ...taskOmissionNotes, ...(omissions?.notes ?? []), ...scheduleOmission.notes, ...withoutEditorGroupNames.notes,
    ],
  }
}
