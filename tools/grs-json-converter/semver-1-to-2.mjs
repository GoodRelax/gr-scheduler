// @ts-check
// Converts a GRS JSON 1.x document into GRS JSON 2.0.0. It is step JCS-3 of the GRS JSON Version
// Converter (spec/grs-json-converter-spec-ja.md, JCR-32 to JCR-34; CR-943).
//
// GRS JSON 2.0.0 holds the slopes of a task in elapsed minutes: startSlopeCalendarDays becomes
// startSlopeElapsedMinutes and finishSlopeCalendarDays becomes finishSlopeElapsedMinutes, 1440 minutes for each
// day, in the same place. Every other key keeps its name, value and place, but for the Alias of the
// two MSPDI frames that carry the slopes.
//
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
const EXAMPLES_SHOWN = 5

/**
 * @typedef {{ ok: true, doc: Record<string, unknown>, notes: string[] }} Semver2Converted
 * @typedef {{ ok: false, message: string }} Semver2Refused
 * @typedef {{ readonly cut: string[], readonly notCompared: string[] }} SlopeNotes
 */

/** @param {unknown} value @returns {value is Record<string, unknown>} */
function isFields(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

/**
 * The same fields in the same order, with some keys renamed and some values replaced.
 * @param {Record<string, unknown>} fields
 * @param {(key: string, value: unknown) => readonly [string, unknown]} entryOf
 */
function mapped(fields, entryOf) {
  return Object.fromEntries(Object.entries(fields).map(([key, value]) => entryOf(key, value)))
}

/**
 * The elapsed minutes from start to finish, 0 where the finish stands before the start, or null where one of them is not a local date-time.
 * @param {Record<string, unknown>} task
 */
function planMinutesOf(task) {
  const { start, finish } = task
  if (typeof start !== 'string' || typeof finish !== 'string') return null
  if (!LOCAL_DATE_TIME.test(start) || !LOCAL_DATE_TIME.test(finish)) return null
  // Why: the stored date-times are wall clock; reading both as UTC counts every day as 1440 minutes.
  const minutes = Math.floor(Date.parse(`${finish.slice(0, 16)}Z`) / MS_PER_MINUTE) - Math.floor(Date.parse(`${start.slice(0, 16)}Z`) / MS_PER_MINUTE)
  return Number.isFinite(minutes) ? Math.max(minutes, 0) : null
}

/** @param {unknown} days */
function inMinutes(days) {
  return typeof days === 'number' ? days * MINUTES_PER_DAY : days
}

/**
 * @param {unknown} task
 * @param {SlopeNotes} noted
 */
function convertedTask(task, noted) {
  if (!isFields(task) || !isFields(task['grs'])) return task
  const grs = mapped(task['grs'], (key, value) => {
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

/** @param {unknown} definition */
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
 */
function changedAt(value, path, change) {
  const [step, ...rest] = path
  if (step === undefined) return change(value)
  if (!isFields(value) || !Object.hasOwn(value, step)) return value
  return mapped(value, (key, held) => [key, key === step ? changedAt(held, rest, change) : held])
}

/** @param {string} what @param {readonly string[]} uids */
function noteOf(what, uids) {
  if (uids.length === 0) return []
  const where = `${uids.length > EXAMPLES_SHOWN ? 'for example ' : ''}${uids.slice(0, EXAMPLES_SHOWN).join(', ')}`
  return [`${what} (${uids.length > 1 ? `${uids.length} times; ` : ''}${where})`]
}

/**
 * Converts one GRS JSON 1.x document (JCR-32 to JCR-34).
 * @param {unknown} document the parsed JSON of the GRS JSON 1.x file
 * @param {string} grsJsonVersion the grsJsonVersion to write (the JCV-4 value)
 * @returns {Semver2Converted | Semver2Refused}
 */
export function convertSemver1ToSemver2(document, grsJsonVersion) {
  if (typeof grsJsonVersion !== 'string' || grsJsonVersion === '') {
    throw new TypeError('convertSemver1ToSemver2 needs the grsJsonVersion to write as its second argument')
  }
  const found = isFields(document) ? document[VERSION_KEY] : undefined
  if (!isFields(document) || typeof found !== 'string' || !found.startsWith('1.')) {
    return { ok: false, message: 'The file is not a GRS JSON 1.x file: the major version of grsJsonVersion is not 1.' }
  }
  /** @type {SlopeNotes} */
  const noted = { cut: [], notCompared: [] }
  const tasksConverted = changedAt(document, ['scheduleData', 'tasks'], (tasks) =>
    Array.isArray(tasks) ? tasks.map((task) => convertedTask(task, noted)) : tasks)
  const framesNamed = changedAt(
    tasksConverted,
    ['scheduleData', 'project', 'grs', 'passthrough', 'ExtendedAttributes', 'ExtendedAttribute'],
    (held) => (Array.isArray(held) ? held.map(convertedDefinition) : convertedDefinition(held)),
  )
  const doc = /** @type {Record<string, unknown>} */ (changedAt(framesNamed, [VERSION_KEY], () => grsJsonVersion))
  return { ok: true, doc, notes: [...noteOf(CUT_NOTE, noted.cut), ...noteOf(NOT_COMPARED_NOTE, noted.notCompared)] }
}
