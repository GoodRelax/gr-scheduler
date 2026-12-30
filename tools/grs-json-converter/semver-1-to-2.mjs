// @ts-check
// Converts a GRS JSON 1.x document into GRS JSON 2.0.0. It is step JCS-3 of the GRS JSON Version
// Converter (spec/grs-json-converter-spec-ja.md, JCR-32 to JCR-34, CR-943; JCR-36 to JCR-40, CR-955).
//
// GRS JSON 2.0.0 holds the slopes of a task in elapsed minutes: startSlopeCalendarDays becomes
// startSlopeElapsedMinutes and finishSlopeCalendarDays becomes finishSlopeElapsedMinutes, 1440 minutes for each
// day, in the same place. The Alias of the two MSPDI frames that carry the slopes follows.
//
// GRS JSON 2.0.0 asks every started task for its Actual Stop or Actual Finish and stores no percentage. The six
// progress keys of a 1.x task become the five of table T-019, and a missing actual date is filled by table 7
// (JCR-37). The setting and the table column of the percentage take their new names (JCR-39). Every other key
// keeps its name, value and place.
//
// Spec: IMPS-2290, IMPS-2291
// Pure: no DOM, no I/O, no clock. grs-json-versions.mjs calls it, generate_startup_template.py runs it,
// and build_converter_page.py inlines it into docs/grs-json-converter/index.html, so it must stay one
// plain module with no imports.

/** The root key of the semver versions (JCV-3, JCV-4). */
const VERSION_KEY = 'grsJsonVersion'
const MINUTES_PER_DAY = 1440
const MS_PER_MINUTE = 60000
/** @type {Readonly<Record<string, string>>} */
const NEW_KEY_OF = { startSlopeCalendarDays: 'startSlopeElapsedMinutes', finishSlopeCalendarDays: 'finishSlopeElapsedMinutes' }
/** The FieldID values of the MSPDI frames Number1 and Number2, which carry the slopes (JCR-34). */
const SLOPE_FIELD_IDS = ['188743767', '188743768']
const LOCAL_DATE_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2})?$/
const CUT_NOTE = 'The converter shortened the slopes of a task, because the start slope plus the finish slope was longer than the time from the start to the finish of the task. The converter kept as much of the start slope as fits, and then as much of the finish slope as fits'
const NOT_COMPARED_NOTE = 'The converter did not compare the slopes of a task with the time from the start to the finish of the task, because the start or the finish of the task holds a time zone offset or fractional seconds. If the slopes are longer than the time from the start to the finish, GRS refuses the file: shorten the slopes in the file'
/**
 * The notes N1 to N5 of JCR-40, in the order they are listed.
 * Why: the owner has yet to approve the sentences (BGQA144 question 2), so they stand here alone.
 */
const PROGRESS_NOTES = {
  startFilled: 'A task had progress but no Actual Start. The converter set the Actual Start to the Planned Start. For a milestone, or if the Planned Start was later than the Actual Finish (or than the Actual Stop, if the task had no Actual Finish), the converter set the Actual Start to the Actual Finish or the Actual Stop',
  stopFilled: 'A started task had no Actual Stop. The converter calculated the Actual Stop from the % Complete. If the % Complete was missing, 0 or not usable, the converter set the Actual Stop to the Actual Start',
  percentRemoved: 'DATA LOSS: A task had a % Complete but no actual dates, and the converter could not calculate dates from the % Complete, because the task is a milestone or the % Complete is over 100. The converter removed the % Complete and kept the task as not started',
  resumeRemoved: 'DATA LOSS: The converter removed the Resume Date of a task, because only a suspended task with a confirmed Resume Date can have a Planned Resume',
  stopRemoved: 'DATA LOSS: The converter removed the Actual Stop of a finished task, because a finished task has only an Actual Start and an Actual Finish',
}
const EXAMPLES_SHOWN = 5

/** The progress keys of a GRS JSON 1.x task, replaced together (JCR-36). */
const OLD_PROGRESS_KEYS = ['actualStart', 'stop', 'resume', 'resumeValid', 'actualFinish', 'percentComplete']
const OLD_LABEL_SETTING = 'isPercentCompleteLabelVisible'
const NEW_LABEL_SETTING = 'isActualToPlannedDurationLabelVisible'
const OLD_PERCENT_COLUMN = 'percentComplete'
const NEW_PERCENT_COLUMN = 'actualToPlannedDurationPercent'

/** The first and last day GRS accepts (table T-214). */
const FIRST_DAY = '1984-01-01'
const LAST_DAY = '2149-12-31'
/** The working times of a working day that states none, and the calendar of a document without one (table T-209). */
const DEFAULT_WORKING_TIMES = [{ fromTime: '08:00:00', toTime: '12:00:00' }, { fromTime: '13:00:00', toTime: '17:00:00' }]
const DEFAULT_WEEK_DAYS = [1, 2, 3, 4, 5, 6, 7].map((dayType) => ({ dayType, dayWorking: dayType >= 2 && dayType <= 6 }))
const DEFAULT_WEEK_START_DAY = 1
const CLOCK_TIME = /^(\d{2}):(\d{2})(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})?$/

/**
 * @typedef {{ ok: true, doc: Record<string, unknown>, notes: string[] }} Semver2Converted
 * @typedef {{ ok: false, message: string }} Semver2Refused
 * @typedef {Record<'cut' | 'notCompared' | keyof typeof PROGRESS_NOTES, string[]>} NotedUids the uids each note names
 * @typedef {{ readonly from: number, readonly to: number }} Span minutes of one day
 * @typedef {{ readonly spansOn: (daySerial: number) => readonly Span[], readonly usualSpans: readonly Span[] }} ProjectCalendar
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
 * The elapsed minutes from start to finish, 0 where the finish stands before the start, or null where one of them is not a local date-time.
 * @param {Record<string, unknown>} task
 * @purity pure
 */
function planMinutesOf(task) {
  const start = minutesOfDateTime(task['start'])
  const finish = minutesOfDateTime(task['finish'])
  return start === null || finish === null ? null : Math.max(finish - start, 0)
}

/** @param {unknown} days @purity pure */
function inMinutes(days) {
  return typeof days === 'number' ? days * MINUTES_PER_DAY : days
}

/**
 * @param {Record<string, unknown>} task
 * @param {NotedUids} noted
 * @purity non-pure
 */
function withSlopesInMinutes(task, noted) {
  if (!isFields(task['grs'])) return task
  const grs = mapped(task['grs'], /** @purity pure */ (key, value) => {
    const renamed = Object.hasOwn(NEW_KEY_OF, key) ? NEW_KEY_OF[key] : undefined
    return renamed === undefined ? [key, value] : [renamed, inMinutes(value)]
  })
  const startSlope = typeof grs['startSlopeElapsedMinutes'] === 'number' ? grs['startSlopeElapsedMinutes'] : 0
  const finishSlope = typeof grs['finishSlopeElapsedMinutes'] === 'number' ? grs['finishSlopeElapsedMinutes'] : 0
  const plan = planMinutesOf(task)
  if (plan === null && startSlope + finishSlope > 0) noted.notCompared.push(String(task['uid']))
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
  return {
    spansOn: /** @purity pure */ (daySerial) => {
      const exception = exceptions.find((one) => daySerial >= one.from && daySerial <= one.toInclusive)
      // Why: day 0, 1970-01-01, was a Thursday, dayType 5.
      return exception?.spans ?? spansOfDayType[(daySerial + 4) % 7] ?? []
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
 * The working minutes from one instant to a later one, or null where GRS would not count them.
 * @param {ProjectCalendar} calendar
 * @param {number} from
 * @param {number} to
 * @purity pure
 */
function workingMinutesBetween(calendar, from, to) {
  const firstDay = Math.floor(from / MINUTES_PER_DAY)
  const lastDay = Math.ceil(to / MINUTES_PER_DAY) - 1
  if (to < from || lastDay - firstDay > DAYS_WALKED_AT_MOST) return null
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
 * The Actual Stop a percentage gives: that share of the planned working time after the Actual Start, or the Actual Start where it cannot be counted (JCR-38).
 * @param {Record<string, unknown>} task
 * @param {unknown} actualStart
 * @param {number} percent
 * @param {ProjectCalendar} calendar
 * @purity pure
 */
function calculatedStopOf(task, actualStart, percent, calendar) {
  const [start, finish, from] = [task['start'], task['finish'], actualStart].map(minutesOfDateTime)
  if (typeof start !== 'number' || typeof finish !== 'number' || typeof from !== 'number') return actualStart
  const planned = workingMinutesBetween(calendar, start, finish)
  const worked = planned === null ? 0 : Math.round(planned * percent / 100)
  const stop = worked === 0 ? null : instantAfterWorkingMinutes(calendar, from, worked)
  if (stop === null) return actualStart
  const text = dateTimeOfMinutes(stop)
  return text.slice(0, 10) >= FIRST_DAY && text.slice(0, 10) <= LAST_DAY ? text : actualStart
}

// ---- the progress of a task (JCR-36, JCR-37, JCR-40)

/**
 * Table 7 (JCR-37): the first row that fits a task gives the actual dates it is written with. Not started where none fits (JCA-10).
 *
 * Why: the MSPDI import leaves out four shapes of task that these rows keep, and the owner has yet to confirm that
 * (BGQA144 question 1). A planned start after the end of the actual: JCA-6, JCA-8. A milestone with a percentage alone: JCA-10. A started milestone
 * without an Actual Finish: JCA-2, JCA-4, JCA-8. An actual that ends before it starts: JCA-1, JCA-2.
 * To treat the four another way, put their row above JCA-1.
 * @type {readonly { readonly fits: (held: OldProgress) => boolean, readonly dates: (held: OldProgress) => ActualDates }[]}
 */
const FILL_ROWS = [
  { fits: (held) => has(held.actualStart) && has(held.actualFinish), dates: (held) => ({ actualStart: held.actualStart, actualFinish: held.actualFinish }) }, // JCA-1
  { fits: (held) => has(held.actualStart) && has(held.stop), dates: (held) => ({ actualStart: held.actualStart, actualStop: held.stop }) }, // JCA-2
  { fits: (held) => has(held.actualStart) && held.isPercentUsable, dates: (held) => ({ actualStart: held.actualStart, actualStop: held.calculatedStop(held.actualStart) }) }, // JCA-3
  { fits: (held) => has(held.actualStart), dates: (held) => ({ actualStart: held.actualStart, actualStop: held.actualStart }) }, // JCA-4
  { fits: (held) => has(held.actualFinish) && held.isStartedByPlan(held.actualFinish), dates: (held) => ({ actualStart: held.start, actualFinish: held.actualFinish }) }, // JCA-5
  { fits: (held) => has(held.actualFinish), dates: (held) => ({ actualStart: held.actualFinish, actualFinish: held.actualFinish }) }, // JCA-6
  { fits: (held) => has(held.stop) && held.isStartedByPlan(held.stop), dates: (held) => ({ actualStart: held.start, actualStop: held.stop }) }, // JCA-7
  { fits: (held) => has(held.stop), dates: (held) => ({ actualStart: held.stop, actualStop: held.stop }) }, // JCA-8
  { fits: (held) => held.isPercentUsable, dates: (held) => ({ actualStart: held.start, actualStop: held.calculatedStop(held.start) }) }, // JCA-9
]

/** @param {unknown} value @purity pure */
function has(value) {
  return value !== undefined
}

/**
 * A milestone table 7 treats as one: a milestone whose Planned Finish is later than its Planned Start, both with a time, has a
 * duration and is filled as any other task (JCR-37), as the MSPDI import reads it (MR-14).
 * @param {Record<string, unknown>} task
 * @purity pure
 */
function isMilestoneOfNoDuration(task) {
  const [start, finish] = [minutesOfDateTime(task['start']), minutesOfDateTime(task['finish'])]
  return task['milestone'] === true && !(start !== null && finish !== null && finish > start)
}

/**
 * @param {Record<string, unknown>} task
 * @param {() => ProjectCalendar} calendar
 * @returns {OldProgress}
 * @purity pure
 */
function oldProgressOf(task, calendar) {
  const isMilestone = isMilestoneOfNoDuration(task)
  const percent = task['percentComplete'] ?? undefined
  const isPercentUsable = !isMilestone && Number.isInteger(percent) && Number(percent) >= 1 && Number(percent) <= 100
  return {
    actualStart: task['actualStart'] ?? undefined,
    stop: task['stop'] ?? undefined,
    resume: task['resume'] ?? undefined,
    resumeValid: task['resumeValid'] ?? undefined,
    actualFinish: task['actualFinish'] ?? undefined,
    percentComplete: percent,
    start: task['start'],
    isPercentUsable,
    isStartedByPlan: /** @purity pure */ (end) => {
      const [startMinutes, endMinutes] = [minutesOfDateTime(task['start']), minutesOfDateTime(end)]
      return !isMilestone && startMinutes !== null && endMinutes !== null && startMinutes <= endMinutes
    },
    calculatedStop: (actualStart) => calculatedStopOf(task, actualStart, Number(percent), calendar()),
  }
}

/**
 * @param {Record<string, unknown>} task
 * @param {() => ProjectCalendar} calendar
 * @param {NotedUids} noted
 * @purity non-pure
 */
function withNewProgressKeys(task, calendar, noted) {
  const place = Object.keys(task).find((key) => OLD_PROGRESS_KEYS.includes(key))
  if (place === undefined) return task
  const held = oldProgressOf(task, calendar)
  const { actualStart, actualStop, actualFinish } = FILL_ROWS.find((one) => one.fits(held))?.dates(held) ?? {}
  const isSuspended = has(actualStop) && (held.resumeValid === false || has(held.resume))
  const plannedResume = isSuspended && held.resumeValid !== false ? held.resume : undefined

  const uid = String(task['uid'])
  if (has(actualStart) && !has(held.actualStart)) noted.startFilled.push(uid)
  if (has(actualStop) && !has(held.stop)) noted.stopFilled.push(uid)
  if (!has(actualStart) && Number(held.percentComplete) > 0) noted.percentRemoved.push(uid)
  if (has(held.resume) && !has(plannedResume)) noted.resumeRemoved.push(uid)
  if (has(held.stop) && has(actualFinish) && held.stop !== actualFinish) noted.stopRemoved.push(uid)

  const progress = Object.entries({ actualStart, actualStop, isSuspended: isSuspended ? true : undefined, plannedResume, actualFinish })
    .filter(([, value]) => has(value))
  return Object.fromEntries(Object.entries(task).flatMap(([key, value]) =>
    (key === place ? progress : OLD_PROGRESS_KEYS.includes(key) ? [] : [[key, value]])))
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
  return changedAt(labelRenamed, ['documentSettings', 'tableWindows'], (windows) =>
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

/** @param {string} what @param {readonly string[]} uids @purity pure */
function noteOf(what, uids) {
  if (uids.length === 0) return []
  const where = `${uids.length > EXAMPLES_SHOWN ? 'for example ' : ''}${uids.slice(0, EXAMPLES_SHOWN).join(', ')}`
  return [`${what} (${uids.length > 1 ? `${uids.length} times; ` : ''}${where})`]
}

/**
 * Converts one GRS JSON 1.x document (JCR-32 to JCR-34, JCR-36 to JCR-40).
 * @param {unknown} document the parsed JSON of the GRS JSON 1.x file
 * @param {string} grsJsonVersion the grsJsonVersion to write (the JCV-4 value)
 * @returns {Semver2Converted | Semver2Refused}
 * @purity pure
 */
export function convertSemver1ToSemver2(document, grsJsonVersion) {
  if (typeof grsJsonVersion !== 'string' || grsJsonVersion === '') {
    throw new TypeError('convertSemver1ToSemver2 needs the grsJsonVersion to write as its second argument')
  }
  const found = isFields(document) ? document[VERSION_KEY] : undefined
  if (!isFields(document) || typeof found !== 'string' || !found.startsWith('1.')) {
    return { ok: false, message: 'The file is not a GRS JSON 1.x file: the major version of grsJsonVersion is not 1.' }
  }
  /** @type {NotedUids} */
  const noted = { cut: [], notCompared: [], startFilled: [], stopFilled: [], percentRemoved: [], resumeRemoved: [], stopRemoved: [] }
  /** @type {ProjectCalendar | undefined} */
  let read
  const calendar = () => (read ??= projectCalendarOf(document['scheduleData']))
  const tasksConverted = changedAt(withPercentNamesRenamed(document), ['scheduleData', 'tasks'], (tasks) =>
    Array.isArray(tasks) ? tasks.map((task) => (isFields(task) ? withNewProgressKeys(withSlopesInMinutes(task, noted), calendar, noted) : task)) : tasks)
  const framesNamed = changedAt(
    tasksConverted,
    ['scheduleData', 'project', 'grs', 'passthrough', 'ExtendedAttributes', 'ExtendedAttribute'],
    (held) => (Array.isArray(held) ? held.map(convertedDefinition) : convertedDefinition(held)),
  )
  const doc = /** @type {Record<string, unknown>} */ (changedAt(framesNamed, [VERSION_KEY], () => grsJsonVersion))
  const progressNotes = /** @type {(keyof typeof PROGRESS_NOTES)[]} */ (Object.keys(PROGRESS_NOTES)).flatMap((kind) => noteOf(PROGRESS_NOTES[kind], noted[kind]))
  return { ok: true, doc, notes: [...noteOf(CUT_NOTE, noted.cut), ...noteOf(NOT_COMPARED_NOTE, noted.notCompared), ...progressNotes] }
}
