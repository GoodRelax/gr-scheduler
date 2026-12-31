// @ts-check
// Converts an alpha GRS JSON document (schemaVersion 2026-10-19T00:35:37Z) into the
// beta shape frozen in studies/76-grs-json-beta-shape/terms/grs-json-beta.schema.json
// (CR-851 section 4.1, rulings JDG-3306 and JDG-3307).
//
// Pure: no DOM, no I/O, no clock, no randomness. The same input gives the same output.
import {
  OMITTED_TASK_COLUMNS,
  fieldOmissionOf,
  isOmittedMspdiRow,
  isWholeMspdiElementOmitted,
  isWholeTaskPassthroughKeyOmitted,
  scheduleWithMspdiOmissions,
  taskOmissionNoteOf,
} from './mspdi-omissions.mjs'
import { scheduleImportOmissionOf } from './schedule-import-omission.mjs'

/** The only alpha shape this converter reads (both alpha releases share it). */
export const ALPHA_SCHEMA_VERSION = '2026-10-19T00:35:37Z'

/** $schema of every GRS document, alpha and beta alike (S-540). */
export const SCHEMA_ADDRESS = 'https://goodrelax.github.io/gr-scheduler/spec/_source/grs-document.schema.json'

const MAX_UID = 2147483647
/** S-125: how deep task groups may nest (IV-5); the alpha and the beta share it. */
const MAX_TASK_GROUP_DEPTH = 5
const UTC_INSTANT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/

/**
 * @typedef {{ ok: true, beta: Record<string, unknown>, notes: string[] }} Converted
 * @typedef {{ jsonPointer: string, message: string }} ConversionFault where the refused value stands in the alpha file, told without the value
 * @typedef {{ ok: false, reason: 'notAnObject' | 'notAlphaDocument' | 'invalidAlphaDocument' | 'unconvertibleValue', message: string, fault: ConversionFault }} Refused
 * @typedef {Record<string, any>} Obj
 * @typedef {'start' | 'finish' | 'dateDay' | 'dayEnd'} Side how a date-time is written (sideTextOf)
 */

class Refusal extends Error {
  /**
   * @param {Refused['reason']} reason
   * @param {string} message
   * @param {string} [valueFreeMessage] the message without any value of the document; left out when the message holds none
   */
  constructor(reason, message, valueFreeMessage = message) {
    super(message)
    this.reason = reason
    this.fault = { jsonPointer: '', message: valueFreeMessage }
  }
}

/**
 * Puts the place in the alpha file in front of the pointer of a refusal that the conversion throws.
 * @template T @param {string} pointer @param {() => T} convert @returns {T}
 */
function within(pointer, convert) {
  try {
    return convert()
  } catch (error) {
    if (error instanceof Refusal) error.fault = { ...error.fault, jsonPointer: `${pointer}${error.fault.jsonPointer}` }
    throw error
  }
}

/**
 * The place of each row in its list of the alpha file as read; mending drops rows, so a later index can name another row.
 * @type {WeakMap<object, number>}
 */
const originalIndexOfRow = new WeakMap()

/** @param {Obj} alpha */
function keepOriginalIndexes(alpha) {
  for (const rows of [...Object.values(alpha.schedule), alpha.changeLog]) {
    arrayOf(rows).forEach((row, index) => {
      if (isObject(row)) originalIndexOfRow.set(row, index)
    })
  }
}

/** @param {string} list @param {unknown} row @param {number} index @returns {string} the JSON Pointer of a row in the alpha file as read */
function pointerOfRow(list, row, index) {
  return `${list}/${(isObject(row) ? originalIndexOfRow.get(row) : undefined) ?? index}`
}

/**
 * Names a uid of the alpha file; a uid that is no integer is free text, so only its lack is told.
 * @param {unknown} uid @returns {string}
 */
function uidName(uid) {
  return isInteger(uid) ? String(uid) : 'without an integer uid'
}

/**
 * Converts one alpha document.
 * @param {unknown} alpha the parsed JSON of the alpha file
 * @param {string} betaSchemaVersionUtc the schemaVersionUtc to write: the value that recognizes an early beta file
 *   (JCV-2), the grsJsonVersion of the one x-grsChanges row in the UTC instant form of the generated
 *   docs/spec/_source/grs-document.schema.json. The module holds no copy of it: build_converter_page.py copies it
 *   into grs-json-versions.json, and the test reads the same file. Step JCS-2 (early-beta-to-semver.mjs) then
 *   writes GRS JSON 1.0.0 from the result, and step JCS-3 (semver-1-to-2.mjs) GRS JSON 2.0.0.
 * @returns {Converted | Refused}
 * @purity pure
 */
export function convertAlphaToBeta(alpha, betaSchemaVersionUtc) {
  if (typeof betaSchemaVersionUtc !== 'string' || !UTC_INSTANT.test(betaSchemaVersionUtc)) {
    throw new TypeError('convertAlphaToBeta needs the beta schemaVersionUtc (YYYY-MM-DDTHH:MM:SSZ) as its second argument')
  }
  try {
    const notes = new Notes()
    const beta = convertDocument(alpha, betaSchemaVersionUtc, notes)
    return { ok: true, beta, notes: notes.list() }
  } catch (error) {
    if (error instanceof Refusal) return { ok: false, reason: error.reason, message: error.message, fault: error.fault }
    throw error
  }
}

// ---------------------------------------------------------------------------
// Notes: one line per kind of change, with a count and a few example ids.
// ---------------------------------------------------------------------------

class Notes {
  constructor() {
    /** @type {Map<string, { count: number, examples: string[] }>} */
    this.kinds = new Map()
  }

  /**
   * @param {string} text a sentence that reads right for any count
   * @param {string | number} [example] an id that shows where
   */
  add(text, example) {
    const kind = this.kinds.get(text) ?? { count: 0, examples: [] }
    kind.count += 1
    if (example !== undefined && kind.examples.length < 5) kind.examples.push(String(example))
    this.kinds.set(text, kind)
  }

  /** @returns {string[]} */
  list() {
    return [...this.kinds].map(([text, { count, examples }]) => {
      const where = examples.length > 0 ? `${count > examples.length ? 'for example ' : ''}${examples.join(', ')}` : ''
      const times = count > 1 ? `${count} times` : ''
      const tail = [times, where].filter((one) => one !== '').join('; ')
      return tail === '' ? text : `${text} (${tail})`
    })
  }
}

// ---------------------------------------------------------------------------
// Small value helpers.
// ---------------------------------------------------------------------------

/** @param {unknown} value @returns {value is Obj} */
function isObject(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** @param {unknown} value @returns {any[]} */
function arrayOf(value) {
  return Array.isArray(value) ? value : []
}

/**
 * Sets key on target unless the value is "no value" (R1): undefined, null, '', [] or {}.
 * @param {Obj} target @param {string} key @param {unknown} value
 */
function put(target, key, value) {
  if (value === undefined || value === null || value === '') return
  if (Array.isArray(value) && value.length === 0) return
  if (isObject(value) && Object.keys(value).length === 0) return
  target[key] = value
}

/** @param {unknown} value @returns {value is number} */
function isUid(value) {
  return Number.isInteger(value) && /** @type {number} */ (value) >= 1 && /** @type {number} */ (value) <= MAX_UID
}

/** @param {unknown} value @returns {value is number} */
function isInteger(value) {
  return Number.isInteger(value)
}

/** @param {number} value @param {number} low @param {number} high */
function clamp(value, low, high) {
  return Math.min(Math.max(value, low), high)
}

/** Rounds away float noise such as 3.75 x 33.327 = 124.97716985947517. @param {number} value */
function tidy(value) {
  return Math.round(value * 1e9) / 1e9
}

/**
 * R11: a free string within the beta's length bound. A longer one (alpha strings had no bound) is cut to the
 * bound, counted in code points as JSON Schema counts, and notes[] keeps the full text.
 * @param {unknown} value @param {number} maxLength @param {string} where @param {Notes} notes
 * @returns {string | undefined}
 */
function text(value, maxLength, where, notes) {
  if (typeof value !== 'string' || value === '') return undefined
  const characters = [...value]
  if (characters.length <= maxLength) return value
  notes.add(`${where} had ${characters.length} characters, more than GRS JSON 2.0.0 allows, and was cut to the first ${maxLength}; the full text was: ${value}`)
  return characters.slice(0, maxLength).join('')
}

/** @param {unknown} value @param {number} maxLength */
function isLongerThan(value, maxLength) {
  return typeof value === 'string' && [...value].length > maxLength
}

const TIME = /^(\d{2}):(\d{2}):(\d{2})/

// The alpha GRS read a date-time lexically (calendar-day.ts, FR-054): spaces around it are trimmed, the date is
// YYYY-MM-DD, then "T" or a space and a time HH:MM, with optional :SS, fraction and zone, which are not applied.
const ALPHA_DATE_TIME = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2})(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})?)?$/

/**
 * A date-time as the alpha GRS read it, or null where the alpha GRS read none.
 * @param {unknown} value @returns {{ day: string, time: string | undefined } | null}
 */
function alphaDateTimeOf(value) {
  if (typeof value !== 'string') return null
  const hit = ALPHA_DATE_TIME.exec(value.trim())
  if (hit === null) return null
  const [year, month, day] = [Number(hit[1]), Number(hit[2]), Number(hit[3])]
  const round = new Date(Date.UTC(year, month - 1, day))
  if (round.getUTCFullYear() !== year || round.getUTCMonth() !== month - 1 || round.getUTCDate() !== day) return null
  if (hit[4] === undefined) return { day: `${hit[1]}-${hit[2]}-${hit[3]}`, time: undefined }
  const [hour, minute, second] = [Number(hit[4]), Number(hit[5]), Number(hit[6] ?? 0)]
  if (hour >= 24 || minute >= 60 || second >= 60) return null
  return { day: `${hit[1]}-${hit[2]}-${hit[3]}`, time: `${hit[4]}:${hit[5]}:${hit[6] ?? '00'}` }
}

// The finish time the GRS writes when a document holds none (S-483, IMPS-909).
const DEFAULT_FINISH_TIME = '17:00:00'

/**
 * The time a finish is written at (IMPS-909): project.defaultFinishTime, else S-483.
 * @param {Obj | undefined} project @returns {string}
 */
function finishTimeOf(project) {
  const held = project?.defaultFinishTime
  return typeof held === 'string' && TIME.test(held) ? held.slice(0, 8) : DEFAULT_FINISH_TIME
}

/** @param {string} day @param {number} days @returns {string} */
function dayShiftedBy(day, days) {
  const at = new Date(`${day}T00:00:00Z`)
  at.setUTCDate(at.getUTCDate() + days)
  return at.toISOString().slice(0, 10)
}

// The last day the GRS accepts (table T-214).
const LAST_DAY = '2149-12-31'

/**
 * The end of day D as the GRS writes it (IMPS-909): at the finish time, or 00:00:00 of the day after D when the
 * finish time is 00:00:00, which is 24:00 of D (IMPS-766). The GRS leaves out a task with a date after table T-214,
 * so 24:00 of its last day is written one minute early (DFC-4152).
 * @param {string} day @param {string} finishTime @returns {string}
 */
function finishSideTextOf(day, finishTime) {
  if (!finishTime.startsWith('00:00:')) return `${day}T${finishTime}`
  return day === LAST_DAY ? `${LAST_DAY}T23:59:00` : `${dayShiftedBy(day, 1)}T00:00:00`
}

/**
 * The beta text of a read alpha date-time on its side (CR-940, MAPPING.md R3), so that every length stays in a
 * document whose finish time is 00:00:00. A start side takes 00:00:00 for a date alone. 'finish' is a column the
 * alpha GRS read on the finish side (a task's finish, actualFinish and stop): a date alone is that day, 00:00:00
 * the end of the day before (IMPS-766). 'dateDay' is a finish-side column the alpha GRS read by its date part (dayOf): the status
 * date, a deadline and a milestone's dates; a date alone and 00:00:00 are both that day. Either is written as the
 * end of that day, except a 'dateDay' 00:00:00 where the finish time is 00:00:00: it keeps its text, because the
 * day after would show one day late (CR-955 decision 18). An exception toDate ('dayEnd') keeps 23:59:00
 * (textOfDayEnd, JDG-3342).
 * @param {{ day: string, time: string | undefined }} read @param {Side} side
 * @param {string} finishTime @returns {string}
 */
function sideTextOf(read, side, finishTime) {
  if (side === 'start') return `${read.day}T${read.time ?? '00:00:00'}`
  if (side === 'dayEnd') return `${read.day}T${read.time ?? '23:59:00'}`
  if (read.time === undefined) return finishSideTextOf(read.day, finishTime)
  if (!read.time.startsWith('00:00:')) return `${read.day}T${read.time}`
  if (side === 'dateDay' && finishTime.startsWith('00:00:')) return `${read.day}T00:00:00`
  return finishSideTextOf(side === 'dateDay' ? read.day : dayShiftedBy(read.day, -1), finishTime)
}

/**
 * An end that closes its day at 00:00:00 of the day after (pairInOrder); an end with another time keeps the time.
 * @param {{ day: string, time: string | undefined }} read @param {Side} side @returns {string}
 */
function closedDayTextOf(read, side) {
  const isDateDay = side === 'dateDay' && read.time !== undefined && read.time.startsWith('00:00:')
  return isDateDay ? finishSideTextOf(read.day, '00:00:00') : sideTextOf(read, side, '00:00:00')
}

/**
 * R3: a schedule date-time to YYYY-MM-DDTHH:MM:SS, read as the alpha GRS read it; fraction and zone are cut, never
 * applied; the side decides the time a date alone takes and how a finish at 00:00:00 is written (sideTextOf).
 * @param {unknown} value @param {string} where @param {Side} [side]
 * @param {string} [finishTime] @returns {string | undefined}
 */
function dateTime(value, where, side = 'start', finishTime = DEFAULT_FINISH_TIME) {
  if (value === null || value === undefined) return undefined
  const read = alphaDateTimeOf(value)
  if (read !== null) return sideTextOf(read, side, finishTime)
  throw new Refusal('unconvertibleValue', `${where} holds the date-time ${JSON.stringify(value)}, which the GRS JSON 2.0.0 shape cannot hold (the GRS JSON 2.0.0 shape needs YYYY-MM-DDTHH:MM:SS with a four-digit year).`,
    `${where} holds no date-time that the GRS JSON 2.0.0 shape can hold (YYYY-MM-DDTHH:MM:SS with a four-digit year).`)
}

/**
 * A milestone's dates are finish-side (WT-5, CR-940), and the alpha GRS drew a milestone on the date part of its
 * start (dayOf), so its plan and actual dates, its stop and its resume are 'dateDay'; a task keeps the side given.
 * @param {Obj} task @param {'start' | 'finish'} side @returns {Side}
 */
function sideOfAlpha(task, side) {
  return task.milestone === true ? 'dateDay' : side
}

/**
 * A date-time of a task. The alpha open deleted a task whose date it could not read, with its WBS subtree
 * (document-file-flow.ts, taskUidsWithAnUnusableDate), and opened the rest. The converter keeps the task and
 * drops only the value it cannot read, with a DATA LOSS note (DFC-4029); a missing planned end is then filled
 * as F2 fills it.
 * @param {unknown} value @param {string} where @param {Notes} notes @param {Side} [side]
 * @param {string} [finishTime] @returns {string | undefined}
 */
function taskDateTime(value, where, notes, side = 'start', finishTime = DEFAULT_FINISH_TIME) {
  if (value === null || value === undefined) return undefined
  const read = alphaDateTimeOf(value)
  if (read !== null) return sideTextOf(read, side, finishTime)
  notes.add(`DATA LOSS: ${where} held ${JSON.stringify(value)}, which is not a date-time; the value was dropped (the alpha GRS dropped the whole task and the tasks under the task)`)
  return undefined
}

/**
 * The start and an end of one pair of dates, kept in order. Each is written on its own side, so an end written at
 * the finish time, or a milestone's start, can pass the other date although the alpha GRS opened the pair in order;
 * the GRS refuses a reversed pair (IV-10, IV-21). The end then closes its day at 00:00:00 of the day after, and a
 * milestone's start whose time was filled takes the end; both keep the day the alpha GRS showed. A pair the
 * file itself held reversed, over hours no one works, keeps its two instants.
 * @param {string | undefined} start @param {string | undefined} end
 * @param {{ start: unknown, end: unknown, endSide: Side }} held the values of the file
 * @returns {{ start: string | undefined, end: string | undefined }}
 * @purity pure
 */
function pairInOrder(start, end, held) {
  if (start === undefined || end === undefined || end >= start) return { start, end }
  const [readStart, readEnd] = [alphaDateTimeOf(held.start), alphaDateTimeOf(held.end)]
  const closed = readEnd === null ? end : closedDayTextOf(readEnd, held.endSide)
  if (closed >= start || readStart === null) return { start, end: closed }
  const startHeld = sideTextOf(readStart, 'start', '00:00:00')
  const isReversedInFile = readStart.time !== undefined && startHeld > closed
  return { start: startHeld === start || isReversedInFile ? startHeld : closed, end: closed }
}

/**
 * A date-time of documentSettings. The alpha GRS put the default in place of a value it could not read (OP-6),
 * so such a value is dropped, with a note, instead of refusing the file (DFC-4029).
 * @param {unknown} value @param {string} where @param {Notes} notes @returns {string | undefined}
 */
function settingDateTime(value, where, notes) {
  if (value === null || value === undefined) return undefined
  const read = alphaDateTimeOf(value)
  if (read !== null) return `${read.day}T${read.time ?? '00:00:00'}`
  notes.add(`${where} held ${JSON.stringify(value)}, which the alpha GRS could not read and replaced with the default value; the value was dropped`)
  return undefined
}

/** @param {unknown} value @param {string} where @returns {string | undefined} */
function timeOfDay(value, where) {
  if (value === null || value === undefined) return undefined
  if (typeof value === 'string' && TIME.test(value)) return value.slice(0, 8)
  throw new Refusal('unconvertibleValue', `${where} holds the time ${JSON.stringify(value)}, which the GRS JSON 2.0.0 shape cannot hold (the GRS JSON 2.0.0 shape needs HH:MM:SS).`,
    `${where} holds no time that the GRS JSON 2.0.0 shape can hold (HH:MM:SS).`)
}

/**
 * R4: a UTC time to YYYY-MM-DDTHH:MM:SSZ.
 * @param {unknown} value @param {string} where @returns {string | undefined}
 */
function utcInstant(value, where) {
  if (value === null || value === undefined) return undefined
  if (typeof value === 'string') {
    const zoned = /(Z|[+-]\d{2}:\d{2})$/i.test(value) ? value : `${value}Z`
    const ms = Date.parse(zoned)
    if (!Number.isNaN(ms)) {
      const iso = new Date(ms).toISOString()
      if (/^\d{4}-/.test(iso)) return `${iso.slice(0, 19)}Z`
    }
  }
  throw new Refusal('unconvertibleValue', `${where} holds the UTC time ${JSON.stringify(value)}, which the GRS JSON 2.0.0 shape cannot hold.`,
    `${where} holds no UTC time that the GRS JSON 2.0.0 shape can hold.`)
}

/** @param {string} day YYYY-MM-DD @param {number} delta @returns {string} */
function shiftDay(day, delta) {
  const [y, m, d] = day.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d + delta)).toISOString().slice(0, 10)
}

/**
 * R6: the day of an alpha date-time, read as alpha read it (dayOf: the date part, the time of day ignored).
 * @param {string} value YYYY-MM-DDTHH:MM:SS
 */
function dayPartOf(value) {
  return value.slice(0, 10)
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/

/** R5. @param {unknown} value @param {string} where @returns {string | undefined} */
function uuid(value, where) {
  if (value === null || value === undefined) return undefined
  const lower = typeof value === 'string' ? value.toLowerCase() : ''
  if (UUID.test(lower)) return lower
  throw new Refusal('invalidAlphaDocument', `${where} holds ${JSON.stringify(value)}, which is not a UUID.`, `${where} holds no UUID.`)
}

// ---------------------------------------------------------------------------
// A UUID derived from a text (R12): SHA-256 of its UTF-8 bytes, the first 16 bytes laid out as a
// version-4 UUID (version nibble 4, variant bits 10). Pure: the same text gives the same UUID.
// ---------------------------------------------------------------------------

/** @param {number} x @param {number} n */
function rotateRight(x, n) {
  return (x >>> n) | (x << (32 - n))
}

/** The first 32 bits of the fractional part. @param {number} x */
function fractionBits(x) {
  return Math.floor((x - Math.floor(x)) * 4294967296) >>> 0
}

/** The SHA-256 round constants and initial hash, from the first 64 primes (FIPS 180-4 section 4.2.2, 5.3.3). */
const SHA256 = (() => {
  /** @type {number[]} */
  const primes = []
  for (let n = 2; primes.length < 64; n += 1) if (primes.every((p) => n % p !== 0)) primes.push(n)
  return { k: primes.map((p) => fractionBits(Math.cbrt(p))), h: primes.slice(0, 8).map((p) => fractionBits(Math.sqrt(p))) }
})()

/** @param {Uint8Array} bytes @returns {Uint8Array} the 32-byte digest */
function sha256(bytes) {
  const padded = new Uint8Array(Math.ceil((bytes.length + 9) / 64) * 64)
  padded.set(bytes)
  padded[bytes.length] = 0x80
  const view = new DataView(padded.buffer)
  view.setUint32(padded.length - 8, Math.floor(bytes.length / 0x20000000))
  view.setUint32(padded.length - 4, (bytes.length * 8) >>> 0)
  const hash = [...SHA256.h]
  const w = new Uint32Array(64)
  for (let offset = 0; offset < padded.length; offset += 64) {
    for (let i = 0; i < 16; i += 1) w[i] = view.getUint32(offset + i * 4)
    for (let i = 16; i < 64; i += 1) {
      const s0 = rotateRight(w[i - 15], 7) ^ rotateRight(w[i - 15], 18) ^ (w[i - 15] >>> 3)
      const s1 = rotateRight(w[i - 2], 17) ^ rotateRight(w[i - 2], 19) ^ (w[i - 2] >>> 10)
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0
    }
    let [a, b, c, d, e, f, g, h] = hash
    for (let i = 0; i < 64; i += 1) {
      const t1 = (h + (rotateRight(e, 6) ^ rotateRight(e, 11) ^ rotateRight(e, 25)) + ((e & f) ^ (~e & g)) + SHA256.k[i] + w[i]) >>> 0
      const t2 = ((rotateRight(a, 2) ^ rotateRight(a, 13) ^ rotateRight(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) >>> 0
      h = g
      g = f
      f = e
      e = (d + t1) >>> 0
      d = c
      c = b
      b = a
      a = (t1 + t2) >>> 0
    }
    ;[a, b, c, d, e, f, g, h].forEach((value, i) => { hash[i] = (hash[i] + value) >>> 0 })
  }
  const out = new Uint8Array(32)
  const outView = new DataView(out.buffer)
  hash.forEach((value, i) => outView.setUint32(i * 4, value))
  return out
}

/** @param {string} source @returns {string} a lower-case UUID in the version-4 layout */
function uuidDerivedFrom(source) {
  const bytes = sha256(new TextEncoder().encode(source)).slice(0, 16)
  bytes[6] = (bytes[6] & 0x0f) | 0x40
  bytes[8] = (bytes[8] & 0x3f) | 0x80
  const hex = [...bytes].map((byte) => byte.toString(16).padStart(2, '0')).join('')
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`
}

/**
 * A time zone of documentSettings. The alpha GRS put the default in place of a value it could not read (OP-6), so
 * such a value is dropped with a note instead of refusing the file (DFC-4029).
 * @param {unknown} value @param {string} where @param {Notes} notes
 * @returns {{ utcOffset: string, daylight: boolean } | undefined}
 */
function settingZoneOf(value, where, notes) {
  if (value === null || value === undefined) return undefined
  if (typeof value === 'string' && /^UTC[+-]\d{2}:\d{2}( DST)?$/.test(value)) return utcOffsetOf(value)
  notes.add(`${where} held ${JSON.stringify(value)}, which the alpha GRS could not read and replaced with the default value; the value was dropped`)
  return undefined
}

/** @param {string} offsetKey such as "UTC+09:00" or "UTC-04:00 DST" */
function utcOffsetOf(offsetKey) {
  const match = /^UTC([+-]\d{2}:\d{2})( DST)?$/.exec(offsetKey)
  if (match === null) {
    throw new Refusal('invalidAlphaDocument', `The time zone ${JSON.stringify(offsetKey)} is not an alpha time zone key.`,
      'The time zone is not an alpha time zone key, such as UTC+09:00.')
  }
  return { utcOffset: match[1], daylight: match[2] !== undefined }
}

// ---------------------------------------------------------------------------
// Colors (R7).
// ---------------------------------------------------------------------------

/** @type {Record<string, string>} */
const PALETTE = {
  white: 'white', black: 'black', dimgray: 'dimGray', lightgray: 'lightGray', red: 'red',
  blue: 'blue', yellow: 'yellow', green: 'green', orange: 'orange', purple: 'purple',
}
const CUSTOM = /^(#[0-9a-fA-F]{6})?\/(#[0-9a-fA-F]{6})?$/

/**
 * @param {unknown} value an alpha color string or null
 * @param {Notes} notes @param {string} where
 * @returns {Obj | 'transparent'}
 */
function colorOf(value, notes, where) {
  if (value === null || value === undefined) return { type: 'theme' }
  if (value === 'transparent') return 'transparent'
  if (typeof value === 'string') {
    const name = PALETTE[value]
    if (name !== undefined) return { type: 'palette', name }
    const custom = CUSTOM.exec(value)
    if (custom !== null && (custom[1] !== undefined || custom[2] !== undefined)) {
      /** @type {Obj} */
      const color = { type: 'custom' }
      if (custom[1] !== undefined) color.light = { hexColor: custom[1].toLowerCase() }
      if (custom[2] !== undefined) color.dark = { hexColor: custom[2].toLowerCase() }
      return color
    }
  }
  notes.add(`A color that is not an alpha color was read as the theme color (${where})`, JSON.stringify(value))
  return { type: 'theme' }
}

// ---------------------------------------------------------------------------
// Passthrough (R9).
// ---------------------------------------------------------------------------

/** MSPDI elements that may repeat (maxOccurs above 1 in the pj15 XSD; names only). */
const REPEATABLE = new Set([
  'Assignment', 'AvailabilityPeriod', 'Baseline', 'Calendar', 'Exception', 'ExtendedAttribute', 'Mask',
  'OutlineCode', 'PredecessorLink', 'Rate', 'Resource', 'Task', 'TimephasedData', 'Value', 'WBSMask',
  'WeekDay', 'WorkWeek', 'WorkingTime',
])

/** @param {Obj} element an alpha CarryElement @returns {Obj} an MspdiValue object */
function mspdiValueOf(element) {
  /** @type {Obj} */
  const out = {}
  for (const [key, value] of Object.entries(isObject(element.fields) ? element.fields : {})) out[key] = String(value)
  addElements(out, arrayOf(element.children))
  return out
}

/**
 * Adds alpha CarryElements to an MspdiValue object, grouped by name (R9).
 * @param {Obj} out @param {Obj[]} elements @param {Notes} [notes] @param {string} [where]
 * @param {(name: string) => boolean} [isOmitted]
 */
/** @purity non-pure */
function addElements(out, elements, notes, where, isOmitted) {
  /** @type {Map<string, Obj[]>} */
  const byName = new Map()
  const ordered = [...elements].sort((a, b) => (a.ordinal ?? 0) - (b.ordinal ?? 0))
  for (const element of ordered) {
    const list = byName.get(element.name) ?? []
    list.push(mspdiValueOf(element))
    byName.set(element.name, list)
  }
  for (const [name, values] of byName) {
    const many = REPEATABLE.has(name) || values.length > 1
    if (Object.hasOwn(out, name)) joinValues(out, name, values, isOmitted?.(name) ? undefined : notes, where)
    else out[name] = many ? values : values[0]
  }
}

/**
 * R9: appends MSPDI values to a passthrough name that already holds a value, as one array.
 * @param {Obj} out @param {string} name @param {Obj[]} values @param {Notes} [notes] @param {string} [where]
 */
function joinValues(out, name, values, notes, where) {
  if (!Object.hasOwn(out, name)) {
    out[name] = values
    return
  }
  const before = Array.isArray(out[name]) ? out[name] : [out[name]]
  out[name] = [...before, ...values]
  if (notes !== undefined) notes.add(`A passthrough value and a passthrough element had the same MSPDI name and were joined into one array (${where})`, name)
}

/**
 * The grs.passthrough of one entity from its alpha carry and carryElements.
 * @param {Obj} alpha the alpha entity
 * @param {Notes} notes @param {string} where
 * @param {Obj} [extra] MSPDI values the converter adds (out-of-range references)
 * @param {string[]} [lifted] carry keys that the beta entity holds as its own keys
 * @param {(name: string) => boolean} [isOmitted]
 * @returns {Obj | undefined}
 */
/** @purity non-pure */
function passthroughOf(alpha, notes, where, extra, lifted = [], isOmitted) {
  /** @type {Obj} */
  const out = {}
  for (const [key, value] of Object.entries(isObject(alpha.carry) ? alpha.carry : {})) {
    if (!lifted.includes(key)) out[key] = String(value)
  }
  for (const [key, value] of Object.entries(extra ?? {})) out[key] = value
  addElements(out, arrayOf(alpha.carryElements), notes, where, isOmitted)
  return Object.keys(out).length > 0 ? out : undefined
}

/** @param {Obj | undefined} passthrough @returns {Obj | undefined} */
function grsOf(passthrough) {
  return passthrough === undefined ? undefined : { passthrough }
}

/** The MSPDI string of a boolean. @param {unknown} value */
function mspdiBoolean(value) {
  return value === true ? '1' : value === false ? '0' : undefined
}

/**
 * A whole MSPDI element built from known columns, then the carry (for an entity the beta cannot hold).
 * @param {[string, unknown][]} columns @param {Obj} alpha
 */
function mspdiElementOf(columns, alpha) {
  /** @type {Obj} */
  const out = {}
  for (const [name, value] of columns) {
    if (value !== null && value !== undefined) out[name] = String(value)
  }
  for (const [key, value] of Object.entries(isObject(alpha.carry) ? alpha.carry : {})) out[key] = String(value)
  addElements(out, arrayOf(alpha.carryElements))
  return out
}

/**
 * Puts the carried list elements back among the written entities as the alpha MSPDI writer did
 * (splicedCarriedRows: each at its ordinal, smallest first), and returns the beta passthrough list.
 * @param {({ uid: number } | { element: Obj })[]} written the entities in the alpha write order
 * @param {Obj[]} carried alpha CarryElements of this list kind
 * @param {string} precedingKey
 */
function passthroughList(written, carried, precedingKey) {
  const out = [...written]
  const rows = [...carried].sort((a, b) => (a.ordinal ?? 0) - (b.ordinal ?? 0))
  for (const row of rows) {
    const at = clamp(Number.isInteger(row.ordinal) ? row.ordinal : out.length, 0, out.length)
    out.splice(at, 0, { element: mspdiValueOf(row) })
  }
  /** @type {Obj[]} */
  const list = []
  /** @type {number | undefined} */
  let last
  for (const one of out) {
    if ('uid' in one) {
      last = one.uid
      continue
    }
    /** @type {Obj} */
    const item = {}
    put(item, precedingKey, last)
    if (Object.keys(one.element).length === 0) continue
    item.mspdiElement = one.element
    list.push(item)
  }
  return list
}

// ---------------------------------------------------------------------------
// The document.
// ---------------------------------------------------------------------------

/** @param {Obj} task @param {Notes} notes */
/** @purity non-pure */
function recordAndDropFormerTaskColumns(task, notes) {
  const columns = fieldOmissionOf(task, OMITTED_TASK_COLUMNS)
  for (const column of columns.omittedKeys) {
    if (task[column] !== null && task[column] !== undefined) notes.add(taskOmissionNoteOf(column), uidName(task.uid))
  }
  return columns.keptFields
}

/** @param {unknown} alpha @param {string} betaSchemaVersionUtc @param {Notes} notes @returns {Obj} @purity non-pure */
function convertDocument(alpha, betaSchemaVersionUtc, notes) {
  const checked = checkedAlphaDocument(alpha)
  const importOmissionNote = scheduleImportOmissionOf(checked.schedule).notes[0]
    ?? scheduleImportOmissionOf(checked.scheduleData).notes[0]
  if (importOmissionNote !== undefined) notes.add(importOmissionNote)
  const sessionIdOf = importSessionIdDeriver(checked)
  const tasks = checked.schedule.tasks.map(
    /** @purity non-pure */ (/** @type {unknown} */ task) => isObject(task) ? recordAndDropFormerTaskColumns(task, notes) : task,
  )
  const read = withAlphaFaultsMended(withUidsInRange({ ...checked, schedule: { ...checked.schedule, tasks } }, notes), notes)
  const groups = convertTaskGroups(read.schedule, read.documentSettings, notes)
  const omissions = scheduleWithMspdiOmissions(convertScheduleData(read.schedule, groups, sessionIdOf, notes))
  for (const { key, taskUid } of omissions.retiredTaskNoteOmissions) {
    notes.add(taskOmissionNoteOf(`grs.passthrough.${key}`), uidName(taskUid))
  }
  for (const note of omissions.notes) notes.add(note)
  const scheduleData = omissions.schedule
  const beta = /** @type {Obj} */ ({})
  beta.$schema = SCHEMA_ADDRESS
  beta.schemaVersionUtc = betaSchemaVersionUtc
  put(beta, 'documentStamp', convertStamp(read.documentStamp, notes))
  beta.documentSettings = convertSettings(read.documentSettings, read.schedule, scheduleData, groups, notes)
  beta.scheduleData = scheduleData
  put(beta, 'changeLogEntries', convertChangeLog(read.changeLog, notes))
  return beta
}

/**
 * R12: the importSessionId of an import origin that has none. One id per source project id within one file:
 * the UUID derived (uuidDerivedFrom) from "grs-alpha-to-beta importSessionId", the sourceProjectId (or
 * nothing) and the JSON text of the whole alpha document as read, each on its own line. So all origins of
 * one import share it, another file gets another id, and converting the same file again gives the same id.
 * @param {Obj} alpha @returns {(sourceProjectId: unknown) => string}
 */
function importSessionIdDeriver(alpha) {
  /** @type {Map<string, string>} */
  const made = new Map()
  /** @type {string | undefined} */
  let content
  return (sourceProjectId) => {
    const key = typeof sourceProjectId === 'string' ? sourceProjectId : ''
    const known = made.get(key)
    if (known !== undefined) return known
    content ??= JSON.stringify(alpha)
    const id = uuidDerivedFrom(`grs-alpha-to-beta importSessionId\n${key}\n${content}`)
    made.set(key, id)
    return id
  }
}

/** @param {unknown} alpha @returns {Obj} */
function checkedAlphaDocument(alpha) {
  if (!isObject(alpha)) throw new Refusal('notAnObject', 'The file is not a GRS JSON document: the top level of the file is not a JSON object.')
  if ('schemaVersionUtc' in alpha) {
    throw new Refusal('notAlphaDocument', 'The file is not an alpha GRS JSON document: the file has schemaVersionUtc.')
  }
  if (alpha.schemaVersion !== ALPHA_SCHEMA_VERSION) {
    const found = alpha.schemaVersion === undefined ? 'no schemaVersion' : `schemaVersion ${JSON.stringify(alpha.schemaVersion)}`
    throw new Refusal('notAlphaDocument', `The file is not an alpha GRS JSON document: the file has ${found}, and the converter reads only schemaVersion ${ALPHA_SCHEMA_VERSION}.`,
      `The file is not an alpha GRS JSON document: the converter reads only schemaVersion ${ALPHA_SCHEMA_VERSION}.`)
  }
  const schedule = alpha.schedule
  const settings = alpha.documentSettings
  if (!isObject(schedule) || !isObject(settings) || !isObject(schedule.project)) {
    throw new Refusal('invalidAlphaDocument', 'The file claims to be an alpha GRS JSON document but has no schedule, schedule.project or documentSettings object.')
  }
  for (const key of ['calendars', 'tasks', 'resources', 'assignments', 'taskGroups', 'taskGroupMembers', 'taskVisuals']) {
    if (!Array.isArray(schedule[key])) throw new Refusal('invalidAlphaDocument', `The file claims to be an alpha GRS JSON document but schedule.${key} is not an array.`)
  }
  return alpha
}

// --- what the alpha GRS opened but the beta GRS refuses (DFC-4029) --------------------------

/**
 * R13: the alpha GRS checked keys and references only in part (its IV-1 and IV-2 walk missed the nested rows and
 * most lists), so it opened, drew and saved documents that the beta GRS refuses under IV-1, IV-2, IV-6, IV-7 and
 * IV-18. Each such fault is mended here, on a copy, the way the alpha GRS read it, before any other rule runs.
 * A value that the beta has no place for is dropped with a "DATA LOSS" note. Returns the copy.
 * The table of every fault and its mend is in MAPPING.md, section "Faults the alpha GRS opened".
 * @param {Obj} alpha @param {Notes} notes @returns {Obj}
 */
function withAlphaFaultsMended(alpha, notes) {
  const copy = JSON.parse(JSON.stringify(alpha))
  const schedule = copy.schedule
  keepOriginalIndexes(copy)
  const issuer = uidIssuer(copy)
  mendIdsThatAreNotUuids(copy, notes)
  mendRepeatedKeys(schedule, issuer, notes)
  mendCalendars(schedule, issuer, notes)
  mendTaskGroupTree(schedule, notes)
  mendTaskParents(schedule, notes)
  mendTaskGroupMembers(schedule, notes)
  mendDanglingReferences(schedule, notes)
  mendImportCounts(schedule, notes)
  if (issuer.isRaised()) copy.schedule.project.uidHighWaterMark = issuer.last()
  return copy
}

// Why: The alpha reader accepted origin counts that the current format rejects.
/** @param {Obj} schedule @param {Notes} notes */
/** @purity non-pure */
function mendImportCounts(schedule, notes) {
  const origins = arrayOf(schedule.taskOrigins).filter(isObject)
  if (origins.length === 0) return
  const project = schedule.project
  if (!isInteger(project.importSequence) || project.importSequence < 1) {
    notes.add(`The document held task import origins but a document merge count of ${JSON.stringify(project.importSequence ?? null)}; the count is written as 1, the first import`)
    project.importSequence = 1
  }
  for (const origin of origins) {
    if (!isInteger(origin.lastSeenImportSequence) || origin.lastSeenImportSequence <= project.importSequence) continue
    notes.add(`A task import origin was last included in an import later than the document merge count (${project.importSequence}); the import origin is written as included in the latest import`, origin.taskUid)
    origin.lastSeenImportSequence = project.importSequence
  }
}

/**
 * Fresh uids above every uid in use (the four lists that highestIssuedUid counts, and uidHighWaterMark).
 * @param {Obj} alpha
 */
function uidIssuer(alpha) {
  const schedule = alpha.schedule
  const lists = [schedule.tasks, schedule.calendars, schedule.resources, schedule.assignments]
  let last = lists.flat().reduce((high, row) => (isObject(row) && isUid(row.uid) && row.uid > high ? row.uid : high), 0)
  if (isUid(schedule.project.uidHighWaterMark)) last = Math.max(last, schedule.project.uidHighWaterMark)
  let raised = false
  return {
    /** @param {string} what @returns {number} */
    next(what) {
      if (last >= MAX_UID) throw new Refusal('unconvertibleValue', `A ${what} needs a fresh uid, and no free uid is left in 1..2147483647.`)
      last += 1
      raised = true
      return last
    },
    last: () => last,
    isRaised: () => raised,
  }
}

/** @param {unknown} id */
function idKey(id) {
  return typeof id === 'string' ? id.toLowerCase() : id
}

/**
 * R5. The alpha GRS opened a task group, highlight box or comment box whose id is not a UUID. Such an id is
 * replaced by a UUID derived from it, and every reference that names the same text is rewritten, as the alpha
 * GRS matched ids by their text.
 * @param {Obj} alpha @param {Notes} notes
 */
function mendIdsThatAreNotUuids(alpha, notes) {
  const schedule = alpha.schedule
  const settings = alpha.documentSettings
  for (const [key, what, references] of /** @type {[string, string, [unknown, string][]][]} */ ([
    ['taskGroups', 'task group', [
      [schedule.taskGroups, 'parentId'], [schedule.taskGroupMembers, 'taskGroupId'], [schedule.highlightBoxes, 'topTaskGroupId'],
      [schedule.highlightBoxes, 'bottomTaskGroupId'], [schedule.commentBoxes, 'anchorTaskGroupId'], [[settings], 'scrollTaskGroupId'],
    ]],
    ['highlightBoxes', 'highlight box', [[schedule.commentBoxes, 'anchorHighlightBoxId']]],
    ['commentBoxes', 'comment box', []],
  ])) {
    /** @type {Map<string, string>} */
    const renamed = new Map()
    for (const row of arrayOf(schedule[key])) {
      if (!isObject(row) || typeof row.id !== 'string' || UUID.test(row.id.toLowerCase())) continue
      const fresh = renamed.get(row.id) ?? uuidDerivedFrom(`grs-alpha-to-beta id that is not a UUID\n${key}\n${row.id}`)
      renamed.set(row.id, fresh)
      notes.add(`A ${what} id was not a UUID; the id was replaced by a UUID derived from the id, and every reference to the id was rewritten`, `${JSON.stringify(row.id)} -> ${fresh}`)
      row.id = fresh
    }
    if (renamed.size === 0) continue
    for (const [rows, column] of references) {
      for (const row of arrayOf(rows)) if (isObject(row) && renamed.has(row[column])) row[column] = renamed.get(row[column])
    }
    if (key === 'taskGroups' && Array.isArray(settings.pinnedTaskGroupIds)) {
      settings.pinnedTaskGroupIds = settings.pinnedTaskGroupIds.map((/** @type {unknown} */ id) => (typeof id === 'string' && renamed.has(id) ? renamed.get(id) : id))
    }
  }
}

/**
 * IV-1. A second task, calendar, resource or assignment with a uid already held gets a fresh uid; every
 * reference keeps pointing at the first, as the alpha GRS found the first. A second task group, highlight box or
 * comment box with an id already held gets an id derived from the file. A second baseline row for one task is
 * dropped. A uid outside the beta range is left to R8.
 * @param {Obj} schedule @param {ReturnType<typeof uidIssuer>} issuer @param {Notes} notes
 */
function mendRepeatedKeys(schedule, issuer, notes) {
  for (const [key, what] of /** @type {[string, string][]} */ ([['tasks', 'task'], ['calendars', 'calendar'], ['resources', 'resource'], ['assignments', 'assignment']])) {
    const seen = new Set()
    for (const row of arrayOf(schedule[key])) {
      if (!isObject(row) || !isUid(row.uid)) continue
      if (!seen.has(row.uid)) {
        seen.add(row.uid)
        continue
      }
      const fresh = issuer.next(what)
      notes.add(`A ${what} held a uid that an earlier ${what} already held; the later ${what} was given a fresh uid, and every reference to the uid still points at the earlier ${what}`, `${row.uid} -> ${fresh}`)
      row.uid = fresh
    }
  }
  for (const [key, what] of /** @type {[string, string][]} */ ([['taskGroups', 'task group'], ['highlightBoxes', 'highlight box'], ['commentBoxes', 'comment box']])) {
    const seen = new Set()
    arrayOf(schedule[key]).forEach((row, index) => {
      if (!isObject(row) || typeof row.id !== 'string') return
      if (!seen.has(idKey(row.id))) {
        seen.add(idKey(row.id))
        return
      }
      const fresh = uuidDerivedFrom(`grs-alpha-to-beta repeated id\n${key}\n${index}\n${row.id}`)
      notes.add(`A ${what} held an id that an earlier ${what} already held; the later ${what} was given a new id, and every reference to the id still points at the earlier ${what}`, `${row.id} -> ${fresh}`)
      row.id = fresh
      seen.add(fresh)
    })
  }
  if (Array.isArray(schedule.baselineTasks)) {
    const seen = new Set()
    schedule.baselineTasks = schedule.baselineTasks.filter((/** @type {unknown} */ row) => {
      if (!isObject(row) || !seen.has(row.uid)) {
        if (isObject(row)) seen.add(row.uid)
        return true
      }
      notes.add('DATA LOSS: a second baseline row for one task was dropped; the first row is kept', row.uid)
      return false
    })
  }
}

/**
 * IV-7 and IV-2 on calendars. The alpha GRS counted days by the project calendar, else the base calendar of the
 * lowest ordinal, else a built-in Monday-to-Friday calendar (working-calendar.ts, FR-054). A document without a
 * calendar gets that built-in calendar; a project calendar uid that names no calendar is pointed at the
 * calendar the alpha GRS used. A resource or base calendar uid that names no calendar is dropped.
 * @param {Obj} schedule @param {ReturnType<typeof uidIssuer>} issuer @param {Notes} notes
 * @purity non-pure
 */
function mendCalendars(schedule, issuer, notes) {
  const calendars = schedule.calendars
  const held = () => new Set(calendars.filter(isObject).map((/** @type {Obj} */ row) => row.uid))
  const builtIn = () => {
    const uid = issuer.next('calendar')
    calendars.push({
      uid, name: null, isBaseCalendar: true, baseCalendarUid: null, ordinal: 0, carry: {}, carryElements: [],
      weekDays: [1, 2, 3, 4, 5, 6, 7].map((dayType, ordinal) => ({
        ordinal, dayType, dayWorking: dayType >= 2 && dayType <= 6, workingTimes: [], carry: {}, carryElements: [],
      })),
      exceptions: [],
    })
    return uid
  }
  const project = schedule.project
  if (calendars.length === 0) {
    const uid = builtIn()
    notes.add(`The document had no calendar; the calendar that the alpha GRS counted days by instead (Monday to Friday working) is written as calendar ${uid}, and the project uses calendar ${uid}`)
    project.calendarUid = uid
  } else if (isUid(project.calendarUid) && !held().has(project.calendarUid)) {
    const base = calendars.filter((/** @type {unknown} */ row) => isObject(row) && row.isBaseCalendar === true)
      .reduce((/** @type {Obj | undefined} */ best, /** @type {Obj} */ row) => (best === undefined || (row.ordinal ?? 0) < (best.ordinal ?? 0) ? row : best), undefined)
    const uid = base === undefined ? builtIn() : base.uid
    notes.add(`project.calendarUid named calendar ${project.calendarUid}, which the document does not hold; project.calendarUid now names calendar ${uid}, the calendar that the alpha GRS counted days by instead`)
    project.calendarUid = uid
  }
  const uids = held()
  for (const resource of arrayOf(schedule.resources)) {
    if (!isObject(resource) || !isUid(resource.calendarUid) || uids.has(resource.calendarUid)) continue
    notes.add('A resource named a calendar the document does not hold; the reference was dropped', `${resource.uid} -> ${resource.calendarUid}`)
    resource.calendarUid = null
  }
  for (const row of calendars) {
    if (!isObject(row) || !isUid(row.baseCalendarUid) || uids.has(row.baseCalendarUid)) continue
    notes.add('A calendar named a base calendar the document does not hold; the reference was dropped', `${row.uid} -> ${row.baseCalendarUid}`)
    row.baseCalendarUid = null
  }
}

/**
 * IV-2 and IV-18 on task groups. The alpha GRS drew a task group whose parent is not in the document at the top
 * level (inTreeOrder in placed-task-groups.ts); so does the beta now. A loop of task groups is cut at its first
 * group in array order, which then stands at the top level. A group deeper than S-125 moves up (IV-5).
 * @param {Obj} schedule @param {Notes} notes
 */
function mendTaskGroupTree(schedule, notes) {
  const groups = arrayOf(schedule.taskGroups).filter(isObject)
  const ids = new Set(groups.map((group) => idKey(group.id)))
  for (const group of groups) {
    if (group.parentId === null || group.parentId === undefined || ids.has(idKey(group.parentId))) continue
    notes.add('A task group named a parent task group the document does not hold; the task group stands at the top level, where the alpha GRS drew the task group', group.id)
    group.parentId = null
  }
  for (;;) {
    const reached = new Set()
    /** @type {Map<unknown, Obj[]>} */
    const children = new Map()
    for (const group of groups) {
      const parent = group.parentId === null || group.parentId === undefined ? null : idKey(group.parentId)
      children.set(parent, [...(children.get(parent) ?? []), group])
    }
    const walk = (/** @type {unknown} */ parent) => {
      for (const child of children.get(parent) ?? []) {
        if (reached.has(idKey(child.id))) continue
        reached.add(idKey(child.id))
        walk(idKey(child.id))
      }
    }
    walk(null)
    const cut = groups.find((group) => !reached.has(idKey(group.id)))
    if (cut === undefined) break
    notes.add('A loop of task groups (each the parent of the next) was cut: the first task group of the loop in the file stands at the top level', cut.id)
    cut.parentId = null
  }
  // IV-5: S-125 allows task groups 5 deep. The alpha GRS drew deeper ones; a group deeper than that moves up to
  // the deepest level allowed, under its ancestor there, keeping its place in the tree order.
  const byId = new Map(groups.map((group) => [idKey(group.id), group]))
  /** @param {Obj} group @returns {Obj[]} the ancestors, nearest first */
  const ancestorsOf = (group) => {
    const out = []
    for (let at = byId.get(idKey(group.parentId)); at !== undefined; at = byId.get(idKey(at.parentId))) out.push(at)
    return out
  }
  for (const group of groups) {
    const ancestors = ancestorsOf(group)
    if (ancestors.length < MAX_TASK_GROUP_DEPTH) continue
    const keeper = /** @type {Obj} */ (ancestors[ancestors.length - (MAX_TASK_GROUP_DEPTH - 1)])
    notes.add(`A task group was nested deeper than the ${MAX_TASK_GROUP_DEPTH} levels GRS JSON 2.0.0 allows; the task group moved up to level ${MAX_TASK_GROUP_DEPTH}, under the task group's ancestor at level ${MAX_TASK_GROUP_DEPTH}`, `${group.id} -> under ${keeper.id}`)
    group.parentId = keeper.id
  }
}

/**
 * IV-2 on Task.parentTaskUid. A task whose parent task is not in the document stands at the top level of the WBS.
 * (A loop of parent tasks is refused: the alpha GRS refused it too, IV-4.)
 * @param {Obj} schedule @param {Notes} notes
 */
function mendTaskParents(schedule, notes) {
  const uids = new Set(schedule.tasks.filter(isObject).map((/** @type {Obj} */ task) => task.uid))
  for (const task of schedule.tasks) {
    if (!isObject(task) || task.parentTaskUid === null || task.parentTaskUid === undefined || uids.has(task.parentTaskUid)) continue
    notes.add('A task named a parent task the document does not hold; the task stands at the top level of the WBS', `${task.uid} -> ${task.parentTaskUid}`)
    task.parentTaskUid = null
  }
}

/**
 * IV-6. The alpha GRS drew a task only through its task group member row; a task without one, or whose row names
 * a task group that is not in the document, was not drawn but was kept, searched and saved. The beta needs a task
 * group for every task: such a task goes into the task group of its nearest parent task that has one, else into
 * the first top-level task group. A document without a task group (IV-20) gets one task group without a name,
 * which then holds every task.
 * @param {Obj} schedule @param {Notes} notes
 */
function mendTaskGroupMembers(schedule, notes) {
  const tasks = schedule.tasks.filter(isObject)
  if (arrayOf(schedule.taskGroups).filter(isObject).length === 0) {
    const id = uuidDerivedFrom(`grs-alpha-to-beta task group for tasks without one\n${JSON.stringify(tasks.map((/** @type {Obj} */ task) => task.uid))}`)
    schedule.taskGroups = [{ id, parentId: null, name: null, derivedFromTaskUid: null, order: 0, treeState: 'auto', editPermission: null, color: null, minHeightPx: null }]
    notes.add(`The document had no task group (so the alpha GRS drew no task), which GRS JSON 2.0.0 needs at least one of; one task group without a name is written, and holds every task, ${id}`)
  }
  const groups = arrayOf(schedule.taskGroups).filter(isObject)
  const ids = new Set(groups.map((group) => idKey(group.id)))
  const uids = new Set(tasks.map((/** @type {Obj} */ task) => task.uid))
  /** @type {Map<unknown, unknown>} */
  const groupOf = new Map()
  schedule.taskGroupMembers = schedule.taskGroupMembers.filter((/** @type {unknown} */ member) => {
    if (!isObject(member) || !uids.has(member.taskUid) || groupOf.has(member.taskUid)) return true
    if (!ids.has(idKey(member.taskGroupId))) {
      notes.add('A task group member row named a task group the document does not hold and was dropped', `${member.taskUid} -> ${member.taskGroupId}`)
      return false
    }
    groupOf.set(member.taskUid, member.taskGroupId)
    return true
  })
  const top = groups.filter((group) => group.parentId === null || group.parentId === undefined)
    .map((group, index) => ({ group, index }))
    .sort((a, b) => (a.group.order ?? 0) - (b.group.order ?? 0) || a.index - b.index)[0]?.group ?? groups[0]
  const parentOf = new Map(tasks.map((/** @type {Obj} */ task) => [task.uid, task.parentTaskUid]))
  for (const task of tasks) {
    if (groupOf.has(task.uid)) continue
    let found
    const seen = new Set([task.uid])
    for (let at = parentOf.get(task.uid); at !== null && at !== undefined && !seen.has(at); at = parentOf.get(at)) {
      seen.add(at)
      if (groupOf.has(at)) {
        found = groupOf.get(at)
        break
      }
    }
    const groupId = found ?? top.id
    notes.add(`A task was in no task group that the alpha GRS could draw (so the alpha GRS did not draw the task); the task is put in the task group of the nearest parent task of the task, else in the first top-level task group, and is drawn now`, `${task.uid} -> ${groupId}`)
    schedule.taskGroupMembers.push({ taskUid: task.uid, taskGroupId: groupId })
  }
}

/**
 * IV-2 on the rows that only point: a dependency on a task, an assignment of a task or a resource, and the task
 * a task group was derived from. The alpha GRS drew nothing for a pointer at nothing. A dependency or an
 * assignment that points at nothing has no place in the beta and is dropped (DATA LOSS note with what it held);
 * a derived-from task uid that points at nothing is dropped. A uid outside the beta range is left to R8.
 * @param {Obj} schedule @param {Notes} notes
 */
function mendDanglingReferences(schedule, notes) {
  const taskUids = new Set(schedule.tasks.filter(isObject).map((/** @type {Obj} */ task) => task.uid))
  const resourceUids = new Set(arrayOf(schedule.resources).filter(isObject).map((/** @type {Obj} */ row) => row.uid))
  for (const task of schedule.tasks) {
    if (!isObject(task) || !Array.isArray(task.dependencies)) continue
    task.dependencies = task.dependencies.filter((/** @type {unknown} */ link) => {
      if (!isObject(link) || !isUid(link.predecessorUid) || taskUids.has(link.predecessorUid)) return true
      notes.add('DATA LOSS: a dependency on a task the document does not hold was dropped (the alpha GRS drew no line for the dependency); successor <- predecessor', `${task.uid} <- ${link.predecessorUid}`)
      return false
    })
  }
  if (Array.isArray(schedule.assignments)) {
    schedule.assignments = schedule.assignments.filter((/** @type {unknown} */ row) => {
      if (!isObject(row)) return true
      const lostTask = isUid(row.taskUid) && !taskUids.has(row.taskUid)
      const lostResource = isUid(row.resourceUid) && !resourceUids.has(row.resourceUid)
      if (!lostTask && !lostResource) return true
      notes.add('DATA LOSS: an assignment of a task or a resource the document does not hold was dropped; assignment (task, resource)', `${row.uid} (${row.taskUid}, ${row.resourceUid})`)
      return false
    })
  }
  for (const group of arrayOf(schedule.taskGroups)) {
    if (!isObject(group) || !isUid(group.derivedFromTaskUid) || taskUids.has(group.derivedFromTaskUid)) continue
    notes.add('A task group named the task that the task group was derived from, which the document does not hold; the reference was dropped', `${group.id} -> ${group.derivedFromTaskUid}`)
    group.derivedFromTaskUid = null
  }
}

// --- uids outside the beta range (F10) -------------------------------------------

/**
 * R8: a task or a calendar whose uid is outside 1..2147483647 gets a fresh uid above every uid in use (the
 * four lists that highestIssuedUid counts, and uidHighWaterMark), and every reference to the old uid is
 * rewritten. Returns the input itself when nothing is renumbered, else a renumbered copy.
 * @param {Obj} alpha @param {Notes} notes @returns {Obj}
 */
function withUidsInRange(alpha, notes) {
  const schedule = alpha.schedule
  if (schedule.tasks.every((/** @type {Obj} */ task) => isUid(task.uid)) && schedule.calendars.every((/** @type {Obj} */ calendar) => isUid(calendar.uid))) return alpha
  const copy = JSON.parse(JSON.stringify(alpha))
  const lists = [copy.schedule.tasks, copy.schedule.calendars, copy.schedule.resources, copy.schedule.assignments]
  let last = lists.flat().reduce((high, row) => (isUid(row.uid) && row.uid > high ? row.uid : high), 0)
  if (isUid(copy.schedule.project.uidHighWaterMark)) last = Math.max(last, copy.schedule.project.uidHighWaterMark)
  /** @param {Obj[]} rows @param {string} what @returns {Map<unknown, number>} */
  const renumber = (rows, what) => {
    /** @type {Map<unknown, number>} */
    const map = new Map()
    for (const row of rows) {
      if (isUid(row.uid)) continue
      if (last >= MAX_UID) throw new Refusal('unconvertibleValue', `The ${what} uid ${JSON.stringify(row.uid)} is outside 1..2147483647, and no free uid is left to give the ${what}.`,
        `A ${what} uid is outside 1..2147483647, and no free uid is left to give the ${what}.`)
      last += 1
      if (!map.has(row.uid)) map.set(row.uid, last)
      notes.add(`A ${what} uid outside 1..2147483647 was renumbered to a fresh uid above every uid in use, and every reference to the uid was rewritten`, `${row.uid} -> ${last}`)
      row.uid = last
    }
    return map
  }
  rewriteTaskReferences(copy, renumber(copy.schedule.tasks, 'task'))
  rewriteCalendarReferences(copy, renumber(copy.schedule.calendars, 'calendar'))
  copy.schedule.project.uidHighWaterMark = last
  return copy
}

/**
 * @param {Obj} row @param {string} key @param {Map<unknown, number>} map
 */
function remapKey(row, key, map) {
  if (isObject(row) && map.has(row[key])) row[key] = map.get(row[key])
}

/** @param {Obj} alpha @param {Map<unknown, number>} map */
function rewriteTaskReferences(alpha, map) {
  if (map.size === 0) return
  const schedule = alpha.schedule
  for (const task of schedule.tasks) {
    remapKey(task, 'parentTaskUid', map)
    for (const link of arrayOf(task.dependencies)) remapKey(link, 'predecessorUid', map)
  }
  for (const [list, key] of /** @type {[unknown, string][]} */ ([
    [schedule.assignments, 'taskUid'], [schedule.taskGroupMembers, 'taskUid'], [schedule.taskVisuals, 'taskUid'],
    [schedule.taskOrigins, 'taskUid'], [schedule.taskGroups, 'derivedFromTaskUid'], [schedule.commentBoxes, 'anchorTaskUid'],
    [schedule.baselineTasks, 'uid'],
  ])) for (const row of arrayOf(list)) remapKey(row, key, map)
  const views = isObject(alpha.documentSettings.tableViews) ? alpha.documentSettings.tableViews : {}
  for (const view of [views.searchPanel, views.delayDiagnosticsReport]) {
    if (isObject(view) && Array.isArray(view.shownTaskUids)) view.shownTaskUids = view.shownTaskUids.map((uid) => map.get(uid) ?? uid)
  }
}

/** @param {Obj} alpha @param {Map<unknown, number>} map @purity non-pure */
function rewriteCalendarReferences(alpha, map) {
  map.delete(-1)
  if (map.size === 0) return
  const schedule = alpha.schedule
  remapKey(schedule.project, 'calendarUid', map)
  for (const resource of arrayOf(schedule.resources)) remapKey(resource, 'calendarUid', map)
  for (const calendar of arrayOf(schedule.calendars)) remapKey(calendar, 'baseCalendarUid', map)
}

// --- documentStamp and changeLog ---------------------------------------------

/** @param {unknown} name @param {Notes} notes @returns {Obj} */
function editorOf(name, notes) {
  if (name === 'user') return { type: 'user' }
  if (name === 'template') return { type: 'template' }
  const named = text(name, 512, 'documentStamp.lastEditedBy', notes)
  return named === undefined ? { type: 'user' } : { type: 'agent', name: named }
}

/** @param {unknown} stamp @param {Notes} notes @returns {Obj | undefined} */
function convertStamp(stamp, notes) {
  if (!isObject(stamp)) return undefined
  /** @type {Obj} */
  const out = {}
  within('/documentStamp', () => {
    put(out, 'scheduleDataUpdatedAt', utcInstant(stamp.scheduleUpdatedAt, 'documentStamp.scheduleUpdatedAt'))
    put(out, 'documentUpdatedAt', utcInstant(stamp.settingsUpdatedAt, 'documentStamp.settingsUpdatedAt'))
    put(out, 'fileSavedAt', utcInstant(stamp.fileSavedAt, 'documentStamp.fileSavedAt'))
  })
  out.lastEditedBy = editorOf(stamp.lastEditedBy, notes)
  return out
}

/** @param {unknown} changeLog @param {Notes} notes @returns {Obj[]} */
function convertChangeLog(changeLog, notes) {
  const rows = arrayOf(changeLog).map((row, index) => ({ row, index }))
  rows.sort((a, b) => (a.row.ordinal ?? 0) - (b.row.ordinal ?? 0) || a.index - b.index)
  return rows.map(({ row, index }) => within(pointerOfRow('/changeLog', row, index), () => {
    /** @type {Obj} */
    const out = {}
    const changedAt = utcInstant(row.changedAt, 'changeLog.changedAt')
    if (changedAt === undefined) throw new Refusal('invalidAlphaDocument', 'A changeLog entry has no changedAt.')
    out.changedAt = changedAt
    if (row.editedBy === 'user') out.changedBy = { editorType: 'user' }
    else {
      const name = text(row.editedBy, 512, 'changeLog.editedBy', notes)
      if (name !== undefined) out.changedBy = { editorType: 'agent', name }
    }
    put(out, 'changeDescription', text(row.explanation, 65535, 'changeLog.explanation', notes))
    return out
  }))
}

// --- task groups --------------------------------------------------------------

/**
 * @typedef {{ list: Obj[], ids: Set<string>, nameOf: Map<string, string>, rank: Map<string, number> }} Groups
 */

/**
 * /schedule/taskGroups, /$defs/TaskGroup/*, and levelZeroTreeState (by the treeState rule).
 * @param {Obj} schedule @param {Obj} settings @param {Notes} notes @returns {Groups}
 */
function convertTaskGroups(schedule, settings, notes) {
  const alphaGroups = arrayOf(schedule.taskGroups)
  const ids = new Set(alphaGroups.map((group, index) => /** @type {string} */ (within(pointerOfRow('/schedule/taskGroups', group, index), () => uuid(group.id, 'A task group id')))))
  /** @type {Map<string, Obj>} */
  const alphaById = new Map()
  for (const group of alphaGroups) alphaById.set(/** @type {string} */ (uuid(group.id, 'A task group id')), group)
  /** @type {Map<string | null, Obj[]>} */
  const children = new Map()
  alphaGroups.forEach((group, index) => within(pointerOfRow('/schedule/taskGroups', group, index), () => {
    const parent = uuid(group.parentId, `The parentId of task group ${group.id}`) ?? null
    if (parent !== null && !ids.has(parent)) {
      throw new Refusal('invalidAlphaDocument', `Task group ${group.id} names the parent task group ${group.parentId}, which the document does not hold.`)
    }
    const list = children.get(parent) ?? []
    list.push({ group, index })
    children.set(parent, list)
  }))
  for (const list of children.values()) {
    list.sort((a, b) => (a.group.order ?? 0) - (b.group.order ?? 0) || a.index - b.index)
  }

  // treeState -> showMode: the alpha value of G speaks about G's children, the beta value about the group.
  /** @type {Map<string, string>} */
  const fromParent = new Map()
  /** @param {string | null} parentId @param {unknown} state */
  const handDown = (parentId, state) => {
    const value = state === 'collapsed' ? 'hiddenUntilZoomIn'
      : state === 'expanded' || state === 'temporarilyExpanded' ? 'shown' : undefined
    if (value === undefined) return
    for (const { group } of children.get(parentId) ?? []) fromParent.set(/** @type {string} */ (uuid(group.id, 'id')), value)
  }
  const rootState = settings.levelZeroTreeState ?? 'auto'
  handDown(null, rootState)
  if (rootState === 'collapsed') notes.add('Level 0 was collapsed: every top-level task group is written with showMode hiddenUntilZoomIn, so the first picture again shows no task group')
  for (const group of alphaGroups) handDown(/** @type {string} */ (uuid(group.id, 'id')), group.treeState)
  for (const group of alphaGroups) {
    if (group.treeState === 'temporarilyExpanded') notes.add('A temporarily expanded task group is written as a group whose children have showMode shown; GRS JSON 2.0.0 has no temporary value', group.id)
  }

  const taskNames = new Map(arrayOf(schedule.tasks).map((task) => [task.uid, task.name]))
  /** @type {Obj[]} */
  const list = []
  /** @type {Map<string, string>} */
  const nameOf = new Map()
  const seen = new Set()
  /** @param {string | null} parentId */
  const walk = (parentId) => {
    ;(children.get(parentId) ?? []).forEach(({ group }, siblingIndex) => {
      const id = /** @type {string} */ (uuid(group.id, 'id'))
      if (seen.has(id)) return
      seen.add(id)
      list.push(convertTaskGroup(group, id, parentId, siblingIndex, fromParent.get(id), taskNames, nameOf, notes))
      walk(id)
    })
  }
  walk(null)
  if (seen.size !== alphaById.size) {
    throw new Refusal('invalidAlphaDocument', 'The task group tree has a cycle: some task groups cannot be reached from the top level.')
  }
  const rank = new Map(list.map((group, index) => [/** @type {string} */ (group.id), index]))
  return { list, ids, nameOf, rank }
}

/**
 * @param {Obj} group @param {string} id @param {string | null} parentId @param {number} siblingIndex
 * @param {string | undefined} handed the showMode the parent's alpha value hands down
 * @param {Map<unknown, unknown>} taskNames @param {Map<string, string>} nameOf @param {Notes} notes
 */
function convertTaskGroup(group, id, parentId, siblingIndex, handed, taskNames, nameOf, notes) {
  /** @type {Obj} */
  const out = { id }
  let name = text(group.name, 512, `The name of task group ${id}`, notes)
  if (group.name === null || group.name === undefined) {
    const derived = text(taskNames.get(group.derivedFromTaskUid), 512, `The name of task group ${id} (the name of task ${group.derivedFromTaskUid})`, notes)
    if (derived !== undefined) {
      name = derived
      notes.add('A task group without a stored name is written with the task name that alpha showed for the task group; GRS JSON 2.0.0 does not follow later changes of the task name', id)
    }
  }
  put(out, 'name', name)
  if (name !== undefined) nameOf.set(id, name)
  put(out, 'parentTaskGroupId', parentId ?? undefined)
  out.siblingIndex = siblingIndex
  let color = colorOf(group.color, notes, `task group ${id}`)
  if (color !== 'transparent' && color.name === 'black') {
    notes.add('A task group band cannot be black in GRS JSON 2.0.0; the theme color is written', id)
    color = { type: 'theme' }
  }
  if (color !== 'transparent') out.style = { color }
  if (isInteger(group.minHeightPx)) {
    if (group.minHeightPx >= 1) out.minHeightPx = group.minHeightPx
    else notes.add('A task group minimum height below 1 px was dropped', id)
  }
  if (group.derivedFromTaskUid !== null && group.derivedFromTaskUid !== undefined) {
    if (isUid(group.derivedFromTaskUid)) out.representativeTaskUid = group.derivedFromTaskUid
    else notes.add('A task group named a task uid outside 1..2147483647 as the source of the task group; the reference was dropped', id)
  }
  const showMode = group.treeState === 'hidden' ? 'hidden' : handed
  put(out, 'showMode', showMode)
  put(out, 'allowedEditorGroupName', text(group.editPermission, 512, `The edit permission of task group ${id}`, notes))
  return out
}

// --- scheduleData -------------------------------------------------------------

/**
 * @param {Obj} schedule @param {Groups} groups @param {(sourceProjectId: unknown) => string} sessionIdOf
 * @param {Notes} notes @returns {Obj}
 */
/** @purity non-pure */
function convertScheduleData(schedule, groups, sessionIdOf, notes) {
  const project = schedule.project
  /** @type {Obj} */
  const out = {}
  out.scheduleDataTimeZone = { utcOffset: within('/schedule/project/scheduleDataTimeZone', () => utcOffsetOf(String(project.scheduleDataTimeZone))).utcOffset }
  const format = { grs: 'grs', pj12: 'mspdi12', pj15: 'mspdi15' }[/** @type {string} */ (project.sourceFormat)]
  put(out, 'sourceFormat', format)
  if (isInteger(project.outlineBase) && project.outlineBase >= 0) out.importedTopTaskOutlineLevel = project.outlineBase
  if (isInteger(project.importSequence) && project.importSequence >= 0) out.mspdiImportCount = project.importSequence
  if (isInteger(project.uidHighWaterMark)) out.highestIssuedUid = clamp(project.uidHighWaterMark, 0, MAX_UID)

  const listElements = arrayOf(project.carryElements)
  /** @param {string} name */
  const carriedOf = (name) => listElements.filter((element) => element.name === name)
  const projectElements = listElements.filter((element) => !['Calendar', 'Task', 'Resource', 'Assignment'].includes(element.name))

  out.project = within('/schedule/project', () => convertProject(project, projectElements, notes))

  // Calendars.
  const calendarRows = arrayOf(schedule.calendars).map((row, index) => ({ row, index }))
  calendarRows.sort((a, b) => (a.row.ordinal ?? 0) - (b.row.ordinal ?? 0) || a.index - b.index)
  const calendars = calendarRows.map(({ row, index }) => within(pointerOfRow('/schedule/calendars', row, index), () => convertCalendar(row, notes)))
  put(out, 'calendars', calendars)
  put(out, 'passthroughCalendars', passthroughList(calendars.map((one) => ({ uid: one.uid })), carriedOf('Calendar'), 'precedingCalendarUid'))

  // Tasks.
  const tasks = convertTasks(schedule, groups, sessionIdOf, notes)
  put(out, 'tasks', tasks.list)
  put(out, 'passthroughTasks', passthroughList(tasks.writeOrder.map((uid) => ({ uid })), carriedOf('Task'), 'precedingTaskUid'))

  // Resources.
  /** @type {({ uid: number } | { element: Obj })[]} */
  const writtenResources = []
  /** @type {Obj[]} */
  const resources = []
  for (const row of arrayOf(schedule.resources)) {
    if (isUid(row.uid)) {
      const resource = convertResource(row, notes)
      resources.push(resource)
      writtenResources.push({ uid: resource.uid })
    } else {
      notes.add('A resource whose uid is outside 1..2147483647 is kept whole in passthroughResources', row.uid)
      writtenResources.push({ element: mspdiElementOf([
        ['UID', row.uid], ['Name', row.name], ['Type', row.resourceKind], ['IsCostResource', mspdiBoolean(row.isCostResource)], ['CalendarUID', row.calendarUid],
      ], row) })
    }
  }
  put(out, 'resources', resources)
  put(out, 'passthroughResources', passthroughList(writtenResources, carriedOf('Resource'), 'precedingResourceUid'))

  // Assignments.
  // Why: an assignment of a material or cost resource keeps its amount (IMPS-878).
  const nonWorkResourceUids = new Set(arrayOf(schedule.resources)
    .filter((row) => row.resourceKind === 0 || row.isCostResource === true).map((row) => row.uid))
  /** @type {({ uid: number } | { element: Obj })[]} */
  const writtenAssignments = []
  /** @type {Obj[]} */
  const assignments = []
  for (const row of arrayOf(schedule.assignments)) {
    const outside = !isUid(row.uid) || (row.taskUid !== null && !isUid(row.taskUid)) || (row.resourceUid !== null && !isUid(row.resourceUid))
    if (!outside) {
      /** @type {Obj} */
      const assignment = { uid: row.uid }
      put(assignment, 'taskUid', row.taskUid)
      put(assignment, 'resourceUid', row.resourceUid)
      put(assignment, 'grs', grsOf(passthroughOf(row, notes, `assignment ${row.uid}`, undefined, [],
        (name) => isWholeMspdiElementOmitted('Assignment', name, false, nonWorkResourceUids.has(row.resourceUid)))))
      assignments.push(assignment)
      writtenAssignments.push({ uid: row.uid })
    } else {
      const element = mspdiElementOf([['UID', row.uid], ['TaskUID', row.taskUid], ['ResourceUID', row.resourceUid]], row)
      if (!isOmittedMspdiRow('Assignment', element)) {
        notes.add('An assignment whose uid, taskUid or resourceUid is outside 1..2147483647 is kept whole in passthroughAssignments', row.uid)
      }
      writtenAssignments.push({ element })
    }
  }
  put(out, 'assignments', assignments)
  put(out, 'passthroughAssignments', passthroughList(writtenAssignments, carriedOf('Assignment'), 'precedingAssignmentUid'))

  put(out, 'taskGroups', groups.list)
  put(out, 'baselineTasks', convertBaselineTasks(schedule.baselineTasks, notes, finishTimeOf(schedule.project)))
  const highlightBoxes = convertHighlightBoxes(schedule.highlightBoxes, groups, notes)
  put(out, 'highlightBoxes', highlightBoxes)
  const targets = { tasks: new Map(tasks.list.map((task) => [task.uid, task])), highlightBoxIds: new Set(highlightBoxes.map((box) => box.id)) }
  put(out, 'commentBoxes', convertCommentBoxes(schedule.commentBoxes, groups, targets, notes))
  return out
}

/** @param {Obj} project @param {Obj[]} elements @param {Notes} notes */
/** @purity non-pure */
function convertProject(project, elements, notes) {
  /** @type {Obj} */
  const out = {}
  put(out, 'uid', text(project.id, 16, 'project.id', notes))
  put(out, 'name', text(project.name, 255, 'project.name', notes))
  for (const key of ['title', 'subject', 'category', 'company', 'manager', 'author']) put(out, key, text(project[key], 512, `project.${key}`, notes))
  put(out, 'creationDate', dateTime(project.creationDate, 'project.creationDate'))
  if (isInteger(project.revision)) out.revision = project.revision
  put(out, 'startDate', dateTime(project.startDate, 'project.startDate'))
  /** @type {Obj} */
  const extra = {}
  if (project.calendarUid !== null && project.calendarUid !== undefined) {
    if (isUid(project.calendarUid)) out.calendarUid = project.calendarUid
    else {
      extra.CalendarUID = String(project.calendarUid)
      notes.add('project.calendarUid is outside 1..2147483647 and is kept in project.grs.passthrough.CalendarUID', project.calendarUid)
    }
  }
  put(out, 'defaultStartTime', timeOfDay(project.defaultStartTime, 'project.defaultStartTime'))
  put(out, 'defaultFinishTime', timeOfDay(project.defaultFinishTime, 'project.defaultFinishTime'))
  for (const key of ['minutesPerDay', 'minutesPerWeek', 'daysPerMonth']) if (isInteger(project[key])) out[key] = project[key]
  if (isInteger(project.weekStartDay)) out.weekStartDay = project.weekStartDay
  put(out, 'statusDate', dateTime(project.statusDate, 'project.statusDate', 'dateDay', finishTimeOf(project)))
  put(out, 'grs', grsOf(passthroughOf({ carry: project.carry, carryElements: elements }, notes, 'project', extra, [],
    (name) => isWholeMspdiElementOmitted('Project', name, true))))
  return out
}

/** @param {Obj} day a week day without a day type @param {string} where @param {Notes} notes @returns {Obj} @purity non-pure */
function mspdiWeekDayOf(day, where, notes) {
  const times = convertWorkingTimes(day.workingTimes, where, notes).map((time) => mspdiElementOf([['FromTime', time.fromTime], ['ToTime', time.toTime]], {}))
  const element = mspdiElementOf([['DayType', day.dayType], ['DayWorking', mspdiBoolean(day.dayWorking)]], day)
  return times.length === 0 ? element : { ...element, WorkingTimes: { WorkingTime: times } }
}

/** @param {Obj} row @param {Notes} notes */
function convertCalendar(row, notes) {
  /** @type {Obj} */
  const out = { uid: row.uid }
  put(out, 'name', text(row.name, 512, `The name of calendar ${row.uid}`, notes))
  if (typeof row.isBaseCalendar === 'boolean') out.isBaseCalendar = row.isBaseCalendar
  if (row.baseCalendarUid !== null && row.baseCalendarUid !== undefined) {
    if (isUid(row.baseCalendarUid)) out.baseCalendarUid = row.baseCalendarUid
    else if (row.baseCalendarUid !== -1) notes.add('A calendar named a base calendar uid outside 1..2147483647; the reference was dropped', row.uid)
  }
  /** @type {Obj[]} */
  const unreadDays = []
  /** @type {Obj[]} */
  const weekDays = []
  for (const day of byOrdinal(row.weekDays)) {
    if (isInteger(day.dayType) && day.dayType >= 1 && day.dayType <= 7) weekDays.push(convertWeekDay(day, row.uid, notes))
    else unreadDays.push(day)
  }
  /** @type {Obj} */
  const extra = {}
  if (unreadDays.length > 0) {
    notes.add('A week day without a day type is kept whole in the grs.passthrough.WeekDays of the calendar', row.uid)
    extra.WeekDays = { WeekDay: unreadDays.map((day) => mspdiWeekDayOf(day, `calendar ${uidName(row.uid)} week day`, notes)) }
  }
  put(out, 'grs', grsOf(passthroughOf(row, notes, `calendar ${row.uid}`, extra)))
  put(out, 'weekDays', weekDays)
  put(out, 'exceptions', byOrdinal(row.exceptions).map((one) => convertException(one, row.uid, notes)))
  return out
}

/** @param {unknown} rows @returns {Obj[]} */
function byOrdinal(rows) {
  return arrayOf(rows).map((row, index) => ({ row, index }))
    .sort((a, b) => (a.row.ordinal ?? 0) - (b.row.ordinal ?? 0) || a.index - b.index)
    .map(({ row }) => row)
}

/** @param {unknown} rows @param {string} where @param {Notes} notes */
function convertWorkingTimes(rows, where, notes) {
  /** @type {Obj[]} */
  const out = []
  for (const row of byOrdinal(rows)) {
    /** @type {Obj} */
    const time = {}
    put(time, 'fromTime', timeOfDay(row.fromTime, `${where} fromTime`))
    put(time, 'toTime', timeOfDay(row.toTime, `${where} toTime`))
    if (Object.keys(time).length > 0) out.push(time)
    else notes.add('A working time without fromTime and toTime was dropped', where)
  }
  return out
}

/** @param {Obj} day @param {number} calendarUid @param {Notes} notes */
function convertWeekDay(day, calendarUid, notes) {
  /** @type {Obj} */
  const out = { dayType: day.dayType }
  if (typeof day.dayWorking === 'boolean') out.dayWorking = day.dayWorking
  put(out, 'grs', grsOf(passthroughOf(day, notes, `calendar ${calendarUid} week day`)))
  put(out, 'workingTimes', convertWorkingTimes(day.workingTimes, `calendar ${uidName(calendarUid)} week day ${day.dayType}`, notes))
  return out
}

/** @param {Obj} row @param {number} calendarUid @param {Notes} notes */
function convertException(row, calendarUid, notes) {
  const where = `calendar ${uidName(calendarUid)} exception`
  /** @type {Obj} */
  const out = {}
  put(out, 'name', text(row.name, 512, `${where} name`, notes))
  put(out, 'fromDate', dateTime(row.fromDate, `${where} fromDate`))
  put(out, 'toDate', dateTime(row.toDate, `${where} toDate`, 'dayEnd'))
  if (typeof row.dayWorking === 'boolean') out.dayWorking = row.dayWorking
  if (isInteger(row.recurrenceKind) && row.recurrenceKind >= 1 && row.recurrenceKind <= 9) out.type = row.recurrenceKind
  const carry = isObject(row.carry) ? row.carry : {}
  const period = typeof carry.Period === 'string' && /^\d+$/.test(carry.Period) ? Number(carry.Period) : NaN
  const lifted = period >= 1 ? ['Period'] : []
  if (period >= 1) out.period = period
  put(out, 'grs', grsOf(passthroughOf(row, notes, where, undefined, lifted)))
  put(out, 'workingTimes', convertWorkingTimes(row.workingTimes, where, notes))
  return out
}

/** @param {Obj} row @param {Notes} notes */
/** @purity non-pure */
function convertResource(row, notes) {
  /** @type {Obj} */
  const out = { uid: row.uid }
  put(out, 'name', text(row.name, 512, `The name of resource ${row.uid}`, notes))
  /** @type {Obj} */
  const extra = {}
  if (row.resourceKind === 0 || row.resourceKind === 1) out.type = row.resourceKind
  else if (row.resourceKind !== null && row.resourceKind !== undefined) {
    extra.Type = String(row.resourceKind)
    notes.add('A resource type code other than 0 and 1 is kept in grs.passthrough.Type', row.uid)
  }
  if (typeof row.isCostResource === 'boolean') out.isCostResource = row.isCostResource
  if (row.calendarUid !== null && row.calendarUid !== undefined) {
    if (isUid(row.calendarUid)) out.calendarUid = row.calendarUid
    else notes.add('A resource calendar uid outside 1..2147483647 (MSPDI -1 = none) was dropped', row.uid)
  }
  put(out, 'grs', grsOf(passthroughOf(row, notes, `resource ${row.uid}`, extra, [],
    (name) => isWholeMspdiElementOmitted('Resource', name, true))))
  return out
}

// --- tasks --------------------------------------------------------------------

/** MSPDI lag formats the beta schema lists. */
const LAG_FORMATS = new Set([3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 19, 20, 35, 36, 37, 38, 39, 40, 41, 42, 43, 44, 51, 52])

/** @type {Record<string, string>} */
const TASK_SHAPES = { rectangle: 'rectangle', chevron: 'chevron', arrow: 'arrow', endpointSpan: 'dumbbell' }
/** @type {Record<string, string>} */
const GLYPHS = { person: 'meetingPeople', smile: 'smilingFace' }

/**
 * @param {Obj} schedule @param {Groups} groups @param {(sourceProjectId: unknown) => string} sessionIdOf
 * @param {Notes} notes
 * @returns {{ list: Obj[], writeOrder: number[] }}
 */
function convertTasks(schedule, groups, sessionIdOf, notes) {
  const alphaTasks = arrayOf(schedule.tasks)
  const uids = new Set(alphaTasks.map((task) => task.uid))

  /** @type {Map<number, string>} */
  const memberOf = new Map()
  for (const [index, member] of arrayOf(schedule.taskGroupMembers).entries()) {
    if (!uids.has(member.taskUid)) {
      notes.add('A task group member row for a task the document does not hold was dropped', member.taskUid)
      continue
    }
    if (memberOf.has(member.taskUid)) {
      notes.add('A second task group member row for one task was dropped; GRS JSON 2.0.0 puts each task in exactly one task group', member.taskUid)
      continue
    }
    const groupId = within(pointerOfRow('/schedule/taskGroupMembers', member, index), () => {
      const id = /** @type {string} */ (uuid(member.taskGroupId, `The task group of task ${uidName(member.taskUid)}`))
      if (!groups.ids.has(id)) throw new Refusal('invalidAlphaDocument', `Task ${uidName(member.taskUid)} is in task group ${id}, which the document does not hold.`)
      return id
    })
    memberOf.set(member.taskUid, groupId)
  }
  /** @type {Map<number, Obj>} */
  const visualOf = new Map()
  for (const visual of arrayOf(schedule.taskVisuals)) {
    if (!uids.has(visual.taskUid) || visualOf.has(visual.taskUid)) {
      notes.add('A task visual row for a task the document does not hold, or a second row for one task, was dropped', visual.taskUid)
      continue
    }
    visualOf.set(visual.taskUid, visual)
  }
  /** @type {Map<number, Obj>} */
  const originOf = new Map()
  for (const origin of arrayOf(schedule.taskOrigins)) {
    if (!uids.has(origin.taskUid) || originOf.has(origin.taskUid)) {
      notes.add('A task origin row for a task the document does not hold, or a second row for one task, was dropped', origin.taskUid)
      continue
    }
    originOf.set(origin.taskUid, origin)
  }

  // siblingIndex and the alpha MSPDI write order (WBS depth first, wbsOrder then array order).
  /** @type {Map<number | null, { task: Obj, index: number }[]>} */
  const children = new Map()
  alphaTasks.forEach((task, index) => {
    const parent = uids.has(task.parentTaskUid) ? task.parentTaskUid : null
    if (task.parentTaskUid !== null && task.parentTaskUid !== undefined && parent === null) {
      const message = `Task ${uidName(task.uid)} names the parent task ${uidName(task.parentTaskUid)}, which the document does not hold.`
      within(pointerOfRow('/schedule/tasks', task, index), () => { throw new Refusal('invalidAlphaDocument', message) })
    }
    const list = children.get(parent) ?? []
    list.push({ task, index })
    children.set(parent, list)
  })
  /** @param {Obj} task */
  const rank = (task) => (isInteger(task.wbsOrder) ? task.wbsOrder : Number.MAX_SAFE_INTEGER)
  /** @type {Map<number, number>} */
  const siblingIndexOf = new Map()
  for (const list of children.values()) {
    list.sort((a, b) => rank(a.task) - rank(b.task) || a.index - b.index)
    list.forEach(({ task }, position) => siblingIndexOf.set(task.uid, position))
  }
  /** @type {number[]} */
  const writeOrder = []
  const visited = new Set()
  /** @param {number | null} parent */
  const walk = (parent) => {
    for (const { task } of children.get(parent) ?? []) {
      if (visited.has(task.uid)) continue
      visited.add(task.uid)
      writeOrder.push(task.uid)
      walk(task.uid)
    }
  }
  walk(null)
  if (visited.size !== uids.size) throw new Refusal('invalidAlphaDocument', 'The WBS has a cycle: some tasks cannot be reached from the top level.')

  const plans = plannedDatesOf(alphaTasks, schedule.project, notes)
  const list = alphaTasks.map((task, index) => within(pointerOfRow('/schedule/tasks', task, index), () => convertTask(task, {
    groupId: memberOf.get(task.uid),
    visual: visualOf.get(task.uid) ?? {},
    origin: originOf.get(task.uid),
    siblingIndex: /** @type {number} */ (siblingIndexOf.get(task.uid)),
    plan: /** @type {{ start: string, finish: string }} */ (plans.get(task.uid)),
    sessionIdOf,
    finishTime: finishTimeOf(schedule.project),
  }, notes)))
  return { list, writeOrder }
}

/**
 * The beta start and finish of every task (both required). A task without one end takes the other end (a
 * milestone keeps start = finish); a task without both takes project.startDate, else the earliest date of any
 * task end, as a zero-length task (a milestone stays a milestone). Every filled uid is listed in notes[].
 * @param {Obj[]} tasks @param {Obj} project @param {Notes} notes
 * @returns {Map<unknown, { start: string, finish: string }>}
 */
function plannedDatesOf(tasks, project, notes) {
  /** @type {Map<unknown, { start: string, finish: string }>} */
  const out = new Map()
  /** @type {unknown[]} */
  const copied = []
  /** @type {unknown[]} */
  const placed = []
  const finishTime = finishTimeOf(project)
  const ends = tasks.map((task) => {
    const { start, end } = pairInOrder(
      taskDateTime(task.start, `The start of task ${task.uid}`, notes, sideOfAlpha(task, 'start'), finishTime),
      taskDateTime(task.finish, `The finish of task ${task.uid}`, notes, sideOfAlpha(task, 'finish'), finishTime),
      { start: task.start, end: task.finish, endSide: sideOfAlpha(task, 'finish') })
    return { task, start, finish: end }
  })
  /** @type {{ value: string, source: string } | undefined} */
  let fallback
  for (const { task, start, finish } of ends) {
    if (start !== undefined && finish !== undefined) out.set(task.uid, { start, finish })
    else if (start !== undefined || finish !== undefined) {
      const day = /** @type {string} */ (start ?? finish)
      out.set(task.uid, { start: day, finish: day })
      copied.push(task.uid)
    } else {
      fallback ??= planFallbackOf(ends, project, task.uid)
      out.set(task.uid, { start: fallback.value, finish: fallback.value })
      placed.push(task.uid)
    }
  }
  if (copied.length > 0) {
    notes.add(`${copied.length} task(s) had only one of the planned start and finish, which GRS JSON 2.0.0 needs both of; the missing end was set to the other end, so the task is drawn with zero length (a milestone at the date of the end that the task had). Uids: ${copied.join(', ')}`)
  }
  if (placed.length > 0 && fallback !== undefined) {
    notes.add(`${placed.length} task(s) had no planned start or finish (alpha drew no plan bar for the tasks), which GRS JSON 2.0.0 needs; both were set to ${fallback.source} ${fallback.value}, so the task is drawn there with zero length. Uids: ${placed.join(', ')}`)
  }
  return out
}

/**
 * @param {{ start: string | undefined, finish: string | undefined }[]} ends @param {Obj} project @param {unknown} uid
 * @returns {{ value: string, source: string }}
 */
function planFallbackOf(ends, project, uid) {
  const startDate = within('/schedule/project', () => dateTime(project.startDate, 'project.startDate'))
  if (startDate !== undefined) return { value: startDate, source: 'the project start date' }
  const dated = ends.flatMap(({ start, finish }) => [start, finish]).filter((one) => one !== undefined).sort()
  if (dated.length > 0) return { value: /** @type {string} */ (dated[0]), source: 'the earliest planned date of any task' }
  throw new Refusal('unconvertibleValue', `Task ${uidName(uid)} has no planned start or finish, and the document has no date to put in place of the missing dates (no project start date and no task with a planned date); the GRS JSON 2.0.0 shape needs both. Give the task dates or the project a start date in the alpha GRS and convert again.`)
}

/**
 * @typedef {{
 *   groupId: string | undefined, visual: Obj, origin: Obj | undefined, siblingIndex: number,
 *   plan: { start: string, finish: string }, sessionIdOf: (sourceProjectId: unknown) => string, finishTime: string,
 * }} TaskJoin
 */

const RUNNING_HYPERLINK_SCHEMES = ['javascript:', 'vbscript:', 'data:']
const SHOWN_ADDRESS_LENGTH = 80

/**
 * A long data: address (an image, say) would fill the report; its head is enough to find it.
 * @param {string} address @returns {string}
 */
function shownAddress(address) {
  const characters = [...address]
  return characters.length <= SHOWN_ADDRESS_LENGTH ? address : `${characters.slice(0, SHOWN_ADDRESS_LENGTH).join('')}...`
}

/**
 * IV-25 (JDG-3185): an address that runs in the page, read as the browser reads it -- no outer blanks or
 * controls, no inner tabs or line breaks, any case -- the same reading as schedule-invariants.ts.
 * @param {string} address @returns {boolean}
 */
function isRunningHyperlinkAddress(address) {
  const read = [...address].filter((char) => char !== '\t' && char !== '\n' && char !== '\r').join('')
    .replace(/^[\u0000-\u0020]+|[\u0000-\u0020]+$/g, '').toLowerCase()
  return RUNNING_HYPERLINK_SCHEMES.some((scheme) => read.startsWith(scheme))
}

/**
 * The actual dates of a task, all on its sides and in order (pairInOrder). The alpha GRS read the last day of an actual
 * from the Actual Finish, else from the stop (actualLastDay), so the stop takes the side of the Actual Finish.
 * @param {Obj} task @param {string} where @param {Notes} notes @param {string} finishTime
 * @returns {{ actualStart: string | undefined, stop: string | undefined, actualFinish: string | undefined }}
 * @purity non-pure
 */
function actualDatesOf(task, where, notes, finishTime) {
  const endSide = sideOfAlpha(task, 'finish')
  const start = taskDateTime(task.actualStart, `The actual start of ${where}`, notes, sideOfAlpha(task, 'start'), finishTime)
  const finished = pairInOrder(start, taskDateTime(task.actualFinish, `The actual finish of ${where}`, notes, endSide, finishTime),
    { start: task.actualStart, end: task.actualFinish, endSide })
  const stopped = pairInOrder(start, taskDateTime(task.stop, `The stop of ${where}`, notes, endSide, finishTime),
    { start: task.actualStart, end: task.stop, endSide })
  return { actualStart: finished.end === undefined ? stopped.start : finished.start, stop: stopped.end, actualFinish: finished.end }
}

/** @param {Obj} task @param {TaskJoin} joined @param {Notes} notes @purity non-pure */
function convertTask(task, joined, notes) {
  const where = `task ${task.uid}`
  if (joined.groupId === undefined) {
    throw new Refusal('invalidAlphaDocument', `Task ${uidName(task.uid)} is in no task group; the GRS JSON 2.0.0 shape needs one for every task.`)
  }
  const carry = isObject(task.carry) ? task.carry : {}
  const isRunning = typeof carry.HyperlinkAddress === 'string' && isRunningHyperlinkAddress(carry.HyperlinkAddress)
  if (isRunning) {
    notes.add(`DATA LOSS: ${where} held a hyperlink that starts with javascript:, vbscript: or data: (${JSON.stringify(shownAddress(carry.HyperlinkAddress))}); the address and the hyperlink title were dropped`)
  }
  const hyperlink = !isRunning && typeof carry.Hyperlink === 'string' && carry.Hyperlink !== '' && [...carry.Hyperlink].length <= 512 ? carry.Hyperlink : undefined
  const hyperlinkAddress = !isRunning && typeof carry.HyperlinkAddress === 'string' && carry.HyperlinkAddress !== '' && [...carry.HyperlinkAddress].length <= 512 ? carry.HyperlinkAddress : undefined

  /** @type {Obj} */
  const out = { uid: task.uid }
  put(out, 'name', text(task.name, 512, `The name of ${where}`, notes))
  out.start = joined.plan.start
  out.finish = joined.plan.finish
  const { finishTime } = joined
  const actual = actualDatesOf(task, where, notes, finishTime)
  put(out, 'stop', actual.stop)
  put(out, 'resume', taskDateTime(task.resume, `The resume of ${where}`, notes, sideOfAlpha(task, 'start'), finishTime))
  if (typeof task.resumeValid === 'boolean') out.resumeValid = task.resumeValid
  if (typeof task.milestone === 'boolean') out.milestone = task.milestone
  if (isInteger(task.percentComplete) && task.percentComplete >= 0) out.percentComplete = task.percentComplete
  put(out, 'actualStart', actual.actualStart)
  put(out, 'actualFinish', actual.actualFinish)
  put(out, 'deadline', taskDateTime(task.deadline, `The deadline of ${where}`, notes, 'dateDay', finishTime))
  put(out, 'hyperlink', hyperlink)
  put(out, 'hyperlinkAddress', hyperlinkAddress)
  put(out, 'notes', text(notesWithFullName(task), 65535, `The notes of ${where}`, notes))
  put(out, 'parentTaskUid', task.parentTaskUid ?? undefined)
  out.siblingIndex = joined.siblingIndex

  /** @type {Obj} */
  const grs = {}
  if (isInteger(task.fadeInDays) && task.fadeInDays >= 0) grs.startSlopeCalendarDays = task.fadeInDays
  if (isInteger(task.fadeOutDays) && task.fadeOutDays >= 0) grs.finishSlopeCalendarDays = task.fadeOutDays
  grs.style = convertTaskStyle(task, joined.visual, notes)
  grs.taskGroupId = joined.groupId
  put(grs, 'importOrigin', convertOrigin(joined.origin, task.uid, joined.sessionIdOf, notes))
  /** @type {Obj[]} */
  const carriedLinks = []
  /** @type {Obj[]} */
  const links = []
  for (const link of arrayOf(task.dependencies)) {
    const converted = convertLink(link, task.uid, notes)
    if ('mspdi' in converted) carriedLinks.push(converted.mspdi)
    else links.push(converted.link)
  }
  const lifted = isRunning
    ? ['Hyperlink', 'HyperlinkAddress']
    : [hyperlink === undefined ? '' : 'Hyperlink', hyperlinkAddress === undefined ? '' : 'HyperlinkAddress']
  const passthrough = passthroughOf(task, notes, where, undefined, lifted, isWholeTaskPassthroughKeyOmitted) ?? {}
  if (carriedLinks.length > 0) joinValues(passthrough, 'PredecessorLink', carriedLinks, notes, where)
  put(grs, 'passthrough', passthrough)
  out.grs = grs
  put(out, 'predecessorLinks', links)
  return out
}

/**
 * R11: a task name over the beta bound is cut; its full text is also appended to the task notes when the
 * notes stay within their bound.
 * @param {Obj} task @returns {unknown} the notes to write
 */
function notesWithFullName(task) {
  if (!isLongerThan(task.name, 512)) return task.notes
  const before = typeof task.notes === 'string' ? task.notes : ''
  const line = `Full task name (cut to 512 characters by the alpha-to-beta converter): ${task.name}`
  const after = before === '' ? line : `${before}

${line}`
  return [...after].length <= 65535 ? after : task.notes
}

/**
 * @param {Obj} link @param {number} taskUid @param {Notes} notes
 * @returns {{ link: Obj } | { mspdi: Obj }}
 */
function convertLink(link, taskUid, notes) {
  if (!isUid(link.predecessorUid) || !isInteger(link.linkType) || link.linkType < 0 || link.linkType > 3) {
    notes.add('A dependency whose predecessor uid is outside 1..2147483647, or whose type is not 0..3, is kept whole in the task grs.passthrough.PredecessorLink', taskUid)
    return { mspdi: mspdiElementOf([['PredecessorUID', link.predecessorUid], ['Type', link.linkType], ['LinkLag', link.linkLag], ['LagFormat', link.lagFormat]], link) }
  }
  /** @type {Obj} */
  const out = { predecessorUid: link.predecessorUid, type: link.linkType }
  if (isInteger(link.linkLag)) out.linkLag = link.linkLag
  /** @type {Obj} */
  const extra = {}
  if (isInteger(link.lagFormat) && LAG_FORMATS.has(link.lagFormat)) out.lagFormat = link.lagFormat
  else if (link.lagFormat !== null && link.lagFormat !== undefined) {
    extra.LagFormat = String(link.lagFormat)
    notes.add('A lag format code that GRS JSON 2.0.0 does not list is kept in the link grs.passthrough.LagFormat', taskUid)
  }
  put(out, 'grs', grsOf(passthroughOf(link, notes, `a dependency of task ${taskUid}`, extra)))
  return { link: out }
}

/** @param {Obj} task @param {Obj} visual @param {Notes} notes */
function convertTaskStyle(task, visual, notes) {
  /** @type {Obj} */
  const style = {}
  if (task.milestone === true) {
    if (visual.shapeKind !== null && visual.shapeKind !== undefined && visual.shapeKind !== 'milestone') {
      notes.add('A milestone drawn with a bar shape keeps only the milestone shape (GRS JSON 2.0.0 draws a milestone with milestoneShape)', task.uid)
    }
    const glyph = typeof visual.milestoneGlyph === 'string' ? visual.milestoneGlyph : 'diamond'
    style.milestoneShape = GLYPHS[glyph] ?? glyph
  } else {
    if (visual.shapeKind === 'milestone') notes.add('A task that is not a milestone but was drawn as one is written as a rectangle', task.uid)
    style.taskShape = TASK_SHAPES[/** @type {string} */ (visual.shapeKind)] ?? 'rectangle'
  }
  const fill = colorOf(visual.fillColor, notes, `task ${task.uid} fill`)
  if (fill !== 'transparent') style.fill = { color: fill, opacityPercent: 100 }
  const stroke = colorOf(visual.strokeColor, notes, `task ${task.uid} outline`)
  if (stroke !== 'transparent') {
    const width = isInteger(visual.strokeWidthPx) ? Math.max(1, Math.round(visual.strokeWidthPx * 0.625)) : 1
    style.stroke = { color: stroke, opacityPercent: 100, widthPx: clamp(width, 1, 10) }
  }
  if (style.fill === undefined && style.stroke === undefined) {
    // IV-9: the beta draws no task with neither fill nor line; the alpha GRS opened and drew it unseen (DFC-4029).
    style.stroke = { color: { type: 'theme' }, opacityPercent: 100, widthPx: 1 }
    notes.add('A task drawn with a transparent fill and a transparent outline (unseen in the alpha GRS) gets the theme outline, since GRS JSON 2.0.0 draws no task with neither', task.uid)
  }
  return style
}

/**
 * @param {Obj | undefined} origin @param {number} taskUid @param {(sourceProjectId: unknown) => string} sessionIdOf
 * @param {Notes} notes
 */
function convertOrigin(origin, taskUid, sessionIdOf, notes) {
  if (origin === undefined) return undefined
  if (!isInteger(origin.sourceUid) || origin.sourceUid < 0 || origin.sourceUid > MAX_UID) {
    notes.add('DATA LOSS: a task import origin with a source uid outside 0..2147483647 was dropped; importing the same MSPDI file again may add a copy of the task instead of updating the task', taskUid)
    return undefined
  }
  /** @type {Obj} */
  const out = {}
  if (typeof origin.sourceProjectId === 'string' && origin.sourceProjectId !== '') {
    if ([...origin.sourceProjectId].length <= 16) out.sourceProjectUid = origin.sourceProjectId
    else notes.add('A source project id longer than 16 characters was dropped from a task import origin; the import session id stands in for the source project id', taskUid)
  }
  out.sourceTaskUid = origin.sourceUid
  let session = typeof origin.importSessionId === 'string' ? origin.importSessionId.toLowerCase() : ''
  if (!UUID.test(session)) {
    session = sessionIdOf(origin.sourceProjectId)
    notes.add('A task import origin without an import session UUID got an import session UUID derived from the source project id of the origin and the file (SHA-256, in the UUID version-4 layout); the origins of one source project share the UUID', taskUid)
  }
  out.importSessionId = session
  let lastSeen = origin.lastSeenImportSequence
  if (!isInteger(lastSeen) || lastSeen < 1) {
    lastSeen = 1
    notes.add('A task import origin with a last seen import below 1 is written with 1, the lowest value GRS JSON 2.0.0 holds; with a document merge count of 2 or more the origin still reads as left out of the latest import', taskUid)
  }
  out.mspdiImportCountWhenLastIncluded = lastSeen
  return out
}

/** @param {unknown} rows @param {Notes} notes @param {string} finishTime */
function convertBaselineTasks(rows, notes, finishTime) {
  /** @type {Obj[]} */
  const out = []
  for (const [index, row] of arrayOf(rows).entries()) {
    const { start, end: finish } = within(pointerOfRow('/schedule/baselineTasks', row, index), () => pairInOrder(
      dateTime(row.start, `The baseline start of task ${uidName(row.uid)}`, sideOfAlpha(row, 'start'), finishTime),
      dateTime(row.finish, `The baseline finish of task ${uidName(row.uid)}`, sideOfAlpha(row, 'finish'), finishTime),
      { start: row.start, end: row.finish, endSide: sideOfAlpha(row, 'finish') },
    ))
    if (!isUid(row.uid) || start === undefined || finish === undefined) {
      notes.add('DATA LOSS: a baseline task with a uid outside 1..2147483647 or without start or finish was dropped', row.uid)
      continue
    }
    /** @type {Obj} */
    const one = { uid: row.uid }
    put(one, 'name', text(row.name, 512, `The baseline name of task ${row.uid}`, notes))
    one.start = start
    one.finish = finish
    if (typeof row.milestone === 'boolean') one.milestone = row.milestone
    out.push(one)
  }
  return out
}

// --- annotations --------------------------------------------------------------

/**
 * A box fill: alpha null -> theme; transparent -> theme at opacity 0 (a box fill always has a color).
 * @param {unknown} color @param {unknown} transparency @param {number} defaultTransparency
 * @param {Notes} notes @param {string} where
 */
function boxFill(color, transparency, defaultTransparency, notes, where) {
  const read = colorOf(color, notes, where)
  const opacity = read === 'transparent' ? 0
    : 100 - clamp(isInteger(transparency) ? transparency : defaultTransparency, 0, 100)
  return { color: read === 'transparent' ? { type: 'theme' } : read, opacityPercent: opacity }
}

/** @param {unknown} width */
function boxStrokeWidth(width) {
  return isInteger(width) ? clamp(width, 1, 10) : 1
}

/** @param {unknown} rows @param {Groups} groups @param {Notes} notes */
function convertHighlightBoxes(rows, groups, notes) {
  /** @type {Obj[]} */
  const out = []
  for (const [index, row] of arrayOf(rows).entries()) {
    const { id, start, finish, top, bottom } = within(pointerOfRow('/schedule/highlightBoxes', row, index), () => {
      const id = /** @type {string} */ (uuid(row.id, 'A highlight box id'))
      return {
        id,
        start: dateTime(row.start, `The start of highlight box ${id}`),
        finish: dateTime(row.finish, `The finish of highlight box ${id}`),
        top: uuid(row.topTaskGroupId, `The top task group of highlight box ${id}`),
        bottom: uuid(row.bottomTaskGroupId, `The bottom task group of highlight box ${id}`),
      }
    })
    if (start === undefined || finish === undefined || top === undefined || bottom === undefined) {
      notes.add('DATA LOSS: a highlight box without start, finish, top or bottom task group was dropped', id)
      continue
    }
    if (!groups.ids.has(top) || !groups.ids.has(bottom)) {
      notes.add('A highlight box whose top or bottom task group the document does not hold was dropped (alpha drew no such box)', id)
      continue
    }
    /** @type {Obj} */
    const style = {}
    // null: alpha drew no rounding (highlight-box.ts keeps null, the renderer rounds only above 0); the beta default is 0.
    if (typeof row.cornerRadiusPx === 'number') style.cornerRadiusPx = clamp(row.cornerRadiusPx, 0, 24)
    style.fill = boxFill(row.fillColor, row.fillTransparencyPercent, 50, notes, `highlight box ${id} fill`)
    const stroke = colorOf(row.strokeColor, notes, `highlight box ${id} frame`)
    if (stroke !== 'transparent') style.stroke = { color: stroke, opacityPercent: 100, widthPx: boxStrokeWidth(row.strokeWidthPx) }
    if (style.fill.opacityPercent === 0 && style.stroke === undefined) {
      // IV-9: the beta draws no highlight box with neither a seen fill nor a frame; the alpha GRS drew it unseen (DFC-4029).
      style.stroke = { color: { type: 'theme' }, opacityPercent: 100, widthPx: boxStrokeWidth(row.strokeWidthPx) }
      notes.add('A highlight box with a transparent fill and a transparent frame (unseen in the alpha GRS) gets the theme frame, since GRS JSON 2.0.0 draws no box with neither', id)
    }
    // R6: alpha drew from the day of the earlier end through the whole day of the later end (highlight-box.ts).
    const [firstDay, lastDay] = [dayPartOf(start), dayPartOf(finish)].sort()
    // IV-19: alpha drew between the two task groups in either order; the beta needs the upper one first.
    const [first, last] = (groups.rank.get(top) ?? 0) <= (groups.rank.get(bottom) ?? 0) ? [top, bottom] : [bottom, top]
    if (first !== top) notes.add('A highlight box whose top task group was below the bottom task group of the box has the two task groups swapped, as the alpha GRS drew the box between the two task groups', id)
    out.push({ id, style, firstDay, lastDay, firstTaskGroupId: first, lastTaskGroupId: last })
  }
  return out
}

/** @type {Record<string, string>} */
const SNAP_PARTS = { plannedBar: 'planBar', actualBar: 'actualBar', milestone: 'milestoneMark' }

/**
 * @typedef {{ tasks: Map<number, Obj>, highlightBoxIds: Set<string> }} SnapTargets the written tasks and highlight boxes
 */

/**
 * @param {unknown} rows @param {Groups} groups @param {SnapTargets} targets @param {Notes} notes
 */
function convertCommentBoxes(rows, groups, targets, notes) {
  /** @type {Obj[]} */
  const out = []
  for (const [index, row] of arrayOf(rows).entries()) {
    const { id, target } = within(pointerOfRow('/schedule/commentBoxes', row, index), () => {
      const id = /** @type {string} */ (uuid(row.id, 'A comment box id'))
      return { id, target: leaderTargetOf(row, id, groups, targets, notes) }
    })
    if (target === undefined) continue
    if (row.leaderShapeKind !== null && row.leaderShapeKind !== undefined) {
      notes.add('The comment box leader shape kind is gone from GRS JSON 2.0.0 and was dropped', id)
    }
    /** @type {Obj} */
    const box = { id }
    put(box, 'text', text(row.text, 65535, `The text of comment box ${id}`, notes))
    /** @type {Obj} */
    const style = {}
    style.fill = boxFill(row.fillColor, row.fillTransparencyPercent, 0, notes, `comment box ${id} fill`)
    const stroke = colorOf(row.strokeColor, notes, `comment box ${id} line`)
    if (stroke !== 'transparent') style.stroke = { color: stroke, opacityPercent: 100, widthPx: boxStrokeWidth(row.strokeWidthPx) }
    const fontColor = colorOf(row.textColor, notes, `comment box ${id} text`)
    style.font = {
      color: fontColor === 'transparent' ? { type: 'theme' } : fontColor,
      sizePx: clamp(isInteger(row.fontSizePx) ? row.fontSizePx : 10, 8, 24),
    }
    box.style = style
    box.leaderTarget = target
    const offset = isObject(row.bodyOffsetPx) ? row.bodyOffsetPx : { dx: 0, dy: 0 }
    box.bodyOffsetPx = { dx: typeof offset.dx === 'number' ? offset.dx : 0, dy: typeof offset.dy === 'number' ? offset.dy : 0 }
    out.push(box)
  }
  return out
}

/**
 * A snap to a task or a highlight box that the beta document holds stays a snap; any other snap falls back to
 * the alpha fallback point, as alpha does when the target is deleted (AT-113, JDG-3547).
 * @param {Obj} row @param {string} id @param {Groups} groups @param {SnapTargets} targets @param {Notes} notes
 * @returns {Obj | undefined}
 */
function leaderTargetOf(row, id, groups, targets, notes) {
  const hasTask = row.anchorTaskUid !== null && row.anchorTaskUid !== undefined
  const highlightBoxId = uuid(row.anchorHighlightBoxId, `The highlight box of comment box ${id}`)
  if (hasTask || highlightBoxId !== undefined) {
    const snapped = snapTargetOf(row, id, highlightBoxId, targets, notes)
    if (snapped !== undefined) {
      notes.add('A snapped comment box loses the alpha fallback point (anchorDate and anchorTaskGroupId); GRS JSON 2.0.0 keeps only the snap target', id)
      return snapped
    }
    notes.add('A comment box snapped to a task or a highlight box that the GRS JSON 2.0.0 document does not hold is written at the alpha fallback point (anchorDate and anchorTaskGroupId), as alpha does when the target is deleted', id)
  }
  return freePointOf(row, id, groups, notes)
}

/**
 * @param {Obj} row @param {string} id @param {string | undefined} highlightBoxId @param {SnapTargets} targets
 * @param {Notes} notes @returns {Obj | undefined}
 */
function snapTargetOf(row, id, highlightBoxId, targets, notes) {
  const task = targets.tasks.get(row.anchorTaskUid)
  const box = highlightBoxId !== undefined && targets.highlightBoxIds.has(highlightBoxId) ? highlightBoxId : undefined
  if (task === undefined && box === undefined) return undefined
  if (task !== undefined && highlightBoxId !== undefined) notes.add('A comment box snapped to both a task and a highlight box keeps the task', id)
  let snapPoint = row.anchorSnapPoint
  if (typeof snapPoint !== 'string') {
    snapPoint = 'topLeftCorner'
    notes.add('A snapped comment box without a snap point is written at the top left corner', id)
  }
  if (task === undefined) return { type: 'highlightBox', highlightBoxId: box, snapPoint }
  let snapPart = SNAP_PARTS[/** @type {string} */ (row.anchorTaskFigure)]
  if (snapPart === undefined) {
    snapPart = task.milestone === true ? 'milestoneMark' : 'planBar'
    notes.add('A comment box snapped to a task without a task figure is written on the plan bar or the milestone mark', id)
  }
  return { type: 'task', taskUid: task.uid, snapPart, snapPoint }
}

/** @param {Obj} row @param {string} id @param {Groups} groups @param {Notes} notes @returns {Obj | undefined} */
function freePointOf(row, id, groups, notes) {
  const dateTimeValue = dateTime(row.anchorDate, `The anchor date of comment box ${id}`)
  const taskGroupId = uuid(row.anchorTaskGroupId, `The task group of comment box ${id}`)
  if (dateTimeValue === undefined || taskGroupId === undefined || !groups.ids.has(taskGroupId)) {
    notes.add('DATA LOSS: a comment box whose free point has no date or no task group of the document was dropped', id)
    return undefined
  }
  const fraction = typeof row.anchorBandFraction === 'number' ? row.anchorBandFraction : 0.5
  return { type: 'freePoint', dateTime: dateTimeValue, taskGroupId, taskGroupTopOffsetPercent: tidy(clamp(fraction, 0, 1) * 100) }
}

// --- documentSettings -----------------------------------------------------------

/** Table T-305: the hue angle of each theme hue name. */
const THEME_HUES = [
  ['blue', 214], ['blueGreen', 190], ['green', 140], ['yellowGreen', 95], ['yellow', 50],
  ['orange', 28], ['red', 6], ['redPurple', 330], ['purple', 285], ['indigo', 250],
]

/** @param {unknown} hue @param {Notes} notes */
function themeHueOf(hue, notes) {
  const angle = isInteger(hue) ? ((hue % 360) + 360) % 360 : 214
  let best = THEME_HUES[0]
  let bestDistance = 361
  for (const one of THEME_HUES) {
    const raw = Math.abs(/** @type {number} */ (one[1]) - angle)
    const distance = Math.min(raw, 360 - raw)
    if (distance < bestDistance) {
      best = one
      bestDistance = distance
    }
  }
  if (bestDistance !== 0) notes.add(`The theme hue ${angle} is not one of the ten theme colors; the nearest, ${best[0]} (${best[1]}), is written`)
  return /** @type {string} */ (best[0])
}

/** @type {Record<string, number>} */
const DISPLAY_SCALES = { 50: 0.5, 67: 0.67, 75: 0.75, 90: 0.9, 100: 1, 110: 1.1, 125: 1.25, 150: 1.5, 175: 1.75, 200: 2 }

/**
 * @param {Obj} settings @param {Obj} schedule @param {Obj} scheduleData @param {Groups} groups @param {Notes} notes
 */
function convertSettings(settings, schedule, scheduleData, groups, notes) {
  /** @type {Obj} */
  const out = {}
  const displayScale = settings.displayScale ?? 100
  out.displayScaleRatio = DISPLAY_SCALES[displayScale] ?? 1
  if (DISPLAY_SCALES[displayScale] === undefined) notes.add(`The display scale ${displayScale} is not an alpha step; 1 is written`)
  out.fontSizePreset = { S: 'small', M: 'medium', L: 'large' }[/** @type {string} */ (settings.fontSizeStep)] ?? 'medium'
  out.isThemeMonochrome = settings.isThemeMonochrome === true
  out.themeHue = themeHueOf(schedule.project.themeHue, notes)
  const viewZone = settingZoneOf(settings.viewTimeZone, 'documentSettings.viewTimeZone', notes)
  out.viewTimeZone = viewZone === undefined ? { type: 'sameAsScheduleData' } : { type: 'fixed', utcOffset: viewZone.utcOffset }
  put(out, 'additionalTimeZones', arrayOf(settings.displayTimeZones).slice(0, 4)
    .map((key) => settingZoneOf(key, 'A time zone of documentSettings.displayTimeZones', notes))
    .filter((zone) => zone !== undefined)
    .map(({ utcOffset, daylight }) => ({ utcOffset, zoneNameType: daylight ? 'daylight' : 'standard' })))
  out.isTimeOfDayVisible = settings.isTimeOfDayVisible === true
  out.dayWidthPx = clamp(tidy(3.75 * (typeof settings.zoomX === 'number' ? settings.zoomX : 1)), 0.075, 900)
  out.fitDayRange = fitDayRangeOf(settings, notes)
  const zoomY = typeof settings.zoomY === 'number' ? settings.zoomY : 1
  if (zoomY < 1) notes.add('The alpha vertical zoom below 1 (which folded deep task groups) becomes ratio 1; GRS chooses the shown depth as Zoom to Fit does')
  out.verticalZoom = { ratio: clamp(Math.max(1, zoomY), 1, 240) }
  const panel = typeof settings.taskGroupPanelWidthPx === 'number' ? settings.taskGroupPanelWidthPx : 300
  out.taskGroupPanelWidthPx = Math.max(50, Math.round(panel * 0.625))
  out.isTaskGroupPanelWidthFixed = settings.isTaskGroupPanelWidthFixed === true
  put(out, 'pinnedTaskGroupIds', pinnedOf(settings.pinnedTaskGroupIds, groups, notes))
  out.taskPlacementDirection = settings.stackDirection === 'down' ? 'topToBottom' : 'bottomToTop'
  out.scrollPosition = scrollPositionOf(settings, groups, notes)
  out.scheduleCanvasElements = {
    isPlanBarVisible: settings.isPlanVisible !== false,
    isActualBarVisible: settings.isActualVisible !== false,
    isBaselineOutlineVisible: settings.isBaselineVisible === true,
    isAssigneeLabelVisible: settings.isAssigneeVisible === true,
    isPercentCompleteLabelVisible: settings.isPercentCompleteVisible === true,
    isProgressStatusMarkVisible: settings.isProgressMarkerVisible !== false,
    isPlanDatesVisible: settings.isPlanDatesVisible === true,
    isDependencyLineVisible: settings.isDependencyVisible !== false,
    isProgressLineVisible: settings.isProgressLineVisible === true,
    isDateGridLinesVisible: settings.isDateGridLinesVisible === true,
    isTaskGroupGridLinesVisible: settings.isGroupGridLinesVisible !== false,
  }
  const tolerance = schedule.project.parentTaskProgressToleranceDays
  out.delayDiagnosisSettings = { parentTaskProgressToleranceWorkingDays: isInteger(tolerance) && tolerance >= 0 ? tolerance : 1 }
  out.tableWindows = tableWindowsOf(settings.tableViews, scheduleData, notes)

  if (typeof settings.rulerFontSizePx === 'number' && settings.rulerFontSizePx !== 21) {
    notes.add(`The time ruler font size ${settings.rulerFontSizePx} px was dropped; GRS JSON 2.0.0 derives the font size from the font size preset`)
  }
  if (typeof settings.rulerHeightPx === 'number' && settings.rulerHeightPx !== 69) {
    notes.add(`The time ruler height ${settings.rulerHeightPx} px was dropped; GRS JSON 2.0.0 derives the height from the font size preset`)
  }
  if (displayScale !== 100 && (arrayOf(schedule.commentBoxes).length > 0 || arrayOf(schedule.highlightBoxes).length > 0)) {
    notes.add('Comment box and highlight box sizes now follow the display scale; at a display scale other than 100 GRS draws the boxes larger or smaller than in alpha')
  }
  return out
}

/** @param {Obj} settings @param {Notes} notes */
function fitDayRangeOf(settings, notes) {
  if (settings.isFitSpanFixed !== true) return { type: 'automatic' }
  const start = settingDateTime(settings.fitSpanStart, 'documentSettings.fitSpanStart', notes)
  const finish = settingDateTime(settings.fitSpanFinish, 'documentSettings.fitSpanFinish', notes)
  // As alpha read it (FX-1, json-codec pairedFitSpan): days only; one dated end is copied to the other,
  // a reversed finish is pulled to the start, and no dated end reads unfixed.
  const firstDay = start === undefined ? (finish === undefined ? undefined : dayPartOf(finish)) : dayPartOf(start)
  const lastDay = finish === undefined ? firstDay : dayPartOf(finish)
  if (firstDay === undefined || lastDay === undefined) {
    notes.add('The fit span was fixed but had no start and no finish; the fit span is written as automatic, as alpha read the fit span')
    return { type: 'automatic' }
  }
  if (start === undefined || finish === undefined) notes.add('The fixed fit span had only one of a start and a finish; the other end takes the same day, as alpha read the fit span')
  if (lastDay < firstDay) {
    notes.add('The fixed fit span ended before the fit span started; the last day is pulled to the first day, as alpha read the fit span')
    return { type: 'fixed', firstDay, lastDay: firstDay }
  }
  return { type: 'fixed', firstDay, lastDay }
}

/** @param {unknown} ids @param {Groups} groups @param {Notes} notes */
function pinnedOf(ids, groups, notes) {
  /** @type {string[]} */
  const out = []
  for (const id of arrayOf(ids)) {
    const lower = typeof id === 'string' ? id.toLowerCase() : ''
    if (!groups.ids.has(lower) || out.includes(lower)) {
      notes.add('A pinned task group id that names no task group, or a repeated one, was dropped', String(id))
      continue
    }
    out.push(lower)
  }
  if (out.length > 5) notes.add(`${out.length} task groups were pinned; GRS JSON 2.0.0 pins at most 5 and keeps the first 5`)
  return out.slice(0, 5)
}

/** @param {Obj} settings @param {Groups} groups @param {Notes} notes */
function scrollPositionOf(settings, groups, notes) {
  const date = settingDateTime(settings.scrollDate, 'documentSettings.scrollDate', notes)
  const groupId = typeof settings.scrollTaskGroupId === 'string' ? settings.scrollTaskGroupId.toLowerCase() : undefined
  const known = groupId !== undefined && groups.ids.has(groupId)
  if (date === undefined || !known) {
    if (date !== undefined || groupId !== undefined) notes.add('The scroll position had only one of a day and a task group (or a task group the document does not hold); the scroll position is written as automatic')
    return { type: 'automatic' }
  }
  // As alpha drew it (time-axis.ts timeAxisOf): the day of scrollDate, its time of day ignored, plus
  // scrollDateFraction days; a whole day of the fraction moves the left edge day.
  const fraction = Number.isFinite(settings.scrollDateFraction) ? settings.scrollDateFraction : 0
  const whole = Math.floor(fraction)
  const day = shiftDay(dayPartOf(date), whole)
  const percent = (fraction - whole) * 100
  const top = typeof settings.scrollTaskGroupFraction === 'number' ? settings.scrollTaskGroupFraction : 0
  return {
    type: 'fixed',
    leftEdgeDay: day,
    leftEdgeDayOffsetPercent: below100(tidy(percent)),
    topEdgeTaskGroupId: groupId,
    topEdgeTaskGroupOffsetPercent: below100(tidy(clamp(top, 0, 1) * 100)),
  }
}

/** exclusiveMaximum 100. @param {number} value */
function below100(value) {
  return value >= 100 ? 99.999 : Math.max(0, value)
}

/** Table T-331, T-347, T-371: alpha column row id -> beta column name. @type {Record<string, Record<string, string>>} */
const COLUMNS = {
  searchWindow: {
    'SQ-1': 'taskName', 'SQ-2': 'resourceNames', 'SQ-3': 'start', 'SQ-4': 'finish', 'SQ-5': 'progressStatus',
    'SQ-6': 'taskGroupPath', 'SQ-7': 'text', 'SQ-8': 'taskGroupName', 'SQ-9': 'leaderTargetDay',
    'SQ-11': 'percentComplete', 'SQ-12': 'actualStart', 'SQ-13': 'actualFinish', 'SQ-14': 'taskType',
  },
  delayDiagnosisReportWindow: {
    'DT-1': 'diagnosisStatus', 'DT-2': 'resourceNames', 'DT-3': 'percentComplete', 'DT-4': 'taskName',
    'DT-5': 'planDates', 'DT-6': 'actualDates', 'DT-7': 'diagnosisReason', 'DT-9': 'taskType',
  },
  resourceListWindow: {
    'RQ-2': 'resourceName', 'RQ-3': 'resourceSelectionStatus', 'RQ-4': 'assignedTaskCount', 'RQ-5': 'assignedTaskNames',
  },
}

/** The beta keys of the status columns (ColumnFilter.hiddenValues description). @type {Record<string, string[]>} */
const STATUS_KEYS = {
  progressStatus: ['notStarted', 'inProgress', 'suspendedWithResumeDate', 'suspendedWithoutResumeDate', 'finished', 'delay', 'unreliable', 'bottleneck', 'bottleneckPath'],
  diagnosisStatus: ['unreliable', 'suspicion', 'omission', 'bottleneck', 'bottleneckPath', 'delay', 'finishedDelayContribution'],
  taskType: ['task', 'milestone'],
  resourceSelectionStatus: ['selected', 'notSelected'],
}

/** @param {unknown} views @param {Obj} scheduleData @param {Notes} notes */
function tableWindowsOf(views, scheduleData, notes) {
  const all = isObject(views) ? views : {}
  const taskUids = new Set(arrayOf(scheduleData.tasks).map((task) => task.uid))
  const resourceUids = new Set(arrayOf(scheduleData.resources).map((resource) => resource.uid))
  /** @param {unknown} uids @param {Set<unknown>} known @param {string} what */
  const kept = (uids, known, what) => arrayOf(uids).filter((uid) => {
    if (known.has(uid)) return true
    notes.add(`A checked ${what} uid that names no ${what} of the GRS JSON 2.0.0 document was dropped`, String(uid))
    return false
  })
  /** @param {Obj} view @param {string} window */
  const common = (view, window) => {
    /** @type {Obj} */
    const out = {}
    put(out, 'columnFilters', columnFiltersOf(view.columnFilters, window, notes))
    put(out, 'columnSort', columnSortOf(view.sort, window, notes))
    return out
  }
  const search = isObject(all.searchPanel) ? all.searchPanel : {}
  const report = isObject(all.delayDiagnosticsReport) ? all.delayDiagnosticsReport : {}
  const resource = isObject(all.resourceList) ? all.resourceList : {}
  /** @type {Obj} */
  const searchWindow = { isScheduleFilteredByChecks: search.isScheduleFilterApplied === true }
  put(searchWindow, 'checkedTaskUids', kept(search.shownTaskUids, taskUids, 'task'))
  Object.assign(searchWindow, common(search, 'searchWindow'))
  /** @type {Obj} */
  const reportWindow = { isScheduleFilteredByChecks: report.isScheduleFilterApplied === true }
  put(reportWindow, 'checkedTaskUids', kept(report.shownTaskUids, taskUids, 'task'))
  Object.assign(reportWindow, common(report, 'delayDiagnosisReportWindow'))
  /** @type {Obj} */
  const resourceWindow = {
    isScheduleFilteredByChecks: resource.isScheduleFilterApplied === true,
    isUnassignedChecked: resource.isUnassignedShown === true,
  }
  put(resourceWindow, 'checkedResourceUids', kept(resource.shownResourceUids, resourceUids, 'resource'))
  Object.assign(resourceWindow, common(resource, 'resourceListWindow'))
  return { searchWindow, delayDiagnosisReportWindow: reportWindow, resourceListWindow: resourceWindow }
}

/** @param {unknown} filters @param {string} window @param {Notes} notes */
function columnFiltersOf(filters, window, notes) {
  /** @type {Obj[]} */
  const out = []
  const used = new Set()
  for (const filter of arrayOf(filters)) {
    const column = COLUMNS[window][filter.column]
    if (column === undefined) {
      notes.add(`A column filter on ${filter.column}, which the GRS JSON 2.0.0 ${window} has no column for, was dropped`)
      continue
    }
    if (used.has(column)) {
      notes.add(`A second column filter on one column of the ${window} was dropped`, column)
      continue
    }
    const fromDate = settingDateTime(filter.fromDate, `A column filter of the ${window}`, notes)
    const toDate = settingDateTime(filter.toDate, `A column filter of the ${window}`, notes)
    if (fromDate !== undefined || toDate !== undefined) {
      /** @type {Obj} */
      const range = { type: 'dateRange', column }
      put(range, 'firstDay', fromDate?.slice(0, 10))
      put(range, 'lastDay', toDate?.slice(0, 10))
      out.push(range)
      used.add(column)
      continue
    }
    const values = arrayOf(filter.hiddenValues).filter((value) => typeof value === 'string')
    const isBlankHidden = values.includes('')
    let hidden = values.filter((value) => value !== '')
    const statusKeys = STATUS_KEYS[column]
    if (statusKeys !== undefined) {
      const known = hidden.filter((value) => statusKeys.includes(value))
      if (known.length !== hidden.length) notes.add(`Hidden values of the ${column} filter that are screen words, not GRS JSON 2.0.0 status keys, were dropped; set the ${column} filter again in GRS`, window)
      hidden = known
    }
    if (hidden.length === 0 && !isBlankHidden) continue
    /** @type {Obj} */
    const one = { type: 'values', column }
    put(one, 'hiddenValues', [...new Set(hidden)])
    one.isBlankHidden = isBlankHidden
    out.push(one)
    used.add(column)
  }
  return out
}

/** @param {unknown} sort @param {string} window @param {Notes} notes */
function columnSortOf(sort, window, notes) {
  if (!isObject(sort)) return undefined
  const column = COLUMNS[window][sort.column]
  if (column === undefined) {
    notes.add(`A sort on ${sort.column}, which the GRS JSON 2.0.0 ${window} has no column for, was dropped`)
    return undefined
  }
  return { column, direction: sort.direction === 'descending' ? 'descending' : 'ascending' }
}
