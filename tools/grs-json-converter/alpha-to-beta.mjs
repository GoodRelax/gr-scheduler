// @ts-check
// Converts an alpha GRS JSON document (schemaVersion 2026-10-19T00:35:37Z) into the
// beta shape frozen in studies/76-grs-json-beta-shape/terms/grs-json-beta.schema.json
// (CR-851 section 4.1, rulings JDG-3306 and JDG-3307).
//
// Pure: no DOM, no I/O, no clock, no randomness. The same input gives the same output.
// The rule of every alpha key is in MAPPING.md next to this file; the comments below name
// the rows by their alpha path. build_converter_html.py inlines this file into
// docs/download/grs-json-alpha-to-beta-converter.html, so it must stay one plain module
// with no imports.

/** The only alpha shape this converter reads (both alpha releases share it). */
export const ALPHA_SCHEMA_VERSION = '2026-10-19T00:35:37Z'

/**
 * schemaVersionUtc written into every beta document: the version of the last
 * x-grsChanges element of the frozen beta schema. The test compares the two.
 */
export const BETA_SCHEMA_VERSION_UTC = '2026-11-25T00:00:00Z'

/** $schema of every GRS document, alpha and beta alike (S-540). */
export const SCHEMA_ADDRESS = 'https://goodrelax.github.io/gr-scheduler/spec/_source/grs-document.schema.json'

const MAX_UID = 2147483647

/**
 * @typedef {{ ok: true, beta: Record<string, unknown>, notes: string[] }} Converted
 * @typedef {{ ok: false, reason: 'notAnObject' | 'notAlphaDocument' | 'invalidAlphaDocument' | 'unconvertibleValue', message: string }} Refused
 * @typedef {Record<string, any>} Obj
 */

class Refusal extends Error {
  /**
   * @param {Refused['reason']} reason
   * @param {string} message
   */
  constructor(reason, message) {
    super(message)
    this.reason = reason
  }
}

/**
 * Converts one alpha document.
 * @param {unknown} alpha the parsed JSON of the alpha file
 * @returns {Converted | Refused}
 */
export function convertAlphaToBeta(alpha) {
  try {
    const notes = new Notes()
    const beta = convertDocument(alpha, notes)
    return { ok: true, beta, notes: notes.list() }
  } catch (error) {
    if (error instanceof Refusal) return { ok: false, reason: error.reason, message: error.message }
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
 * A free string with the beta's length bounds (code points, as JSON Schema counts).
 * @param {unknown} value @param {number} maxLength @param {string} where
 * @returns {string | undefined}
 */
function text(value, maxLength, where) {
  if (typeof value !== 'string' || value === '') return undefined
  if ([...value].length > maxLength) {
    throw new Refusal('unconvertibleValue', `${where} is longer than ${maxLength} characters, which the beta shape does not allow. Shorten it in the alpha GRS and convert again.`)
  }
  return value
}

const DATE_TIME = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})/
const TIME = /^(\d{2}):(\d{2}):(\d{2})/

/**
 * R3: a schedule date-time to YYYY-MM-DDTHH:MM:SS; fraction and zone are cut, never applied.
 * @param {unknown} value @param {string} where @returns {string | undefined}
 */
function dateTime(value, where) {
  if (value === null || value === undefined) return undefined
  if (typeof value === 'string' && DATE_TIME.test(value)) return value.slice(0, 19)
  throw new Refusal('unconvertibleValue', `${where} holds the date-time ${JSON.stringify(value)}, which the beta shape cannot hold (it needs YYYY-MM-DDTHH:MM:SS with a four-digit year).`)
}

/** @param {unknown} value @param {string} where @returns {string | undefined} */
function timeOfDay(value, where) {
  if (value === null || value === undefined) return undefined
  if (typeof value === 'string' && TIME.test(value)) return value.slice(0, 8)
  throw new Refusal('unconvertibleValue', `${where} holds the time ${JSON.stringify(value)}, which the beta shape cannot hold (it needs HH:MM:SS).`)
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
  throw new Refusal('unconvertibleValue', `${where} holds the UTC time ${JSON.stringify(value)}, which the beta shape cannot hold.`)
}

/** @param {string} day YYYY-MM-DD @param {number} delta @returns {string} */
function shiftDay(day, delta) {
  const [y, m, d] = day.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d + delta)).toISOString().slice(0, 10)
}

/**
 * R6: the inclusive last day of an alpha range that ends at the instant finish.
 * @param {string} start YYYY-MM-DDTHH:MM:SS @param {string} finish YYYY-MM-DDTHH:MM:SS
 */
function lastDayOf(start, finish) {
  const day = finish.slice(0, 10)
  return finish.slice(11, 16) === '00:00' && day > start.slice(0, 10) ? shiftDay(day, -1) : day
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/

/** R5. @param {unknown} value @param {string} where @returns {string | undefined} */
function uuid(value, where) {
  if (value === null || value === undefined) return undefined
  const lower = typeof value === 'string' ? value.toLowerCase() : ''
  if (UUID.test(lower)) return lower
  throw new Refusal('invalidAlphaDocument', `${where} holds ${JSON.stringify(value)}, which is not a UUID.`)
}

/** @param {string} offsetKey such as "UTC+09:00" or "UTC-04:00 DST" */
function utcOffsetOf(offsetKey) {
  const match = /^UTC([+-]\d{2}:\d{2})( DST)?$/.exec(offsetKey)
  if (match === null) throw new Refusal('invalidAlphaDocument', `The time zone ${JSON.stringify(offsetKey)} is not an alpha time zone key.`)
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
 */
function addElements(out, elements, notes, where) {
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
    if (Object.hasOwn(out, name)) {
      const before = Array.isArray(out[name]) ? out[name] : [out[name]]
      out[name] = [...before, ...values]
      if (notes !== undefined) notes.add(`A passthrough value and a passthrough element had the same MSPDI name and were joined into one array (${where})`, name)
    } else {
      out[name] = many ? values : values[0]
    }
  }
}

/**
 * The grs.passthrough of one entity from its alpha carry and carryElements.
 * @param {Obj} alpha the alpha entity
 * @param {Notes} notes @param {string} where
 * @param {Obj} [extra] MSPDI values the converter adds (out-of-range references)
 * @param {string[]} [lifted] carry keys that the beta entity holds as its own keys
 * @returns {Obj | undefined}
 */
function passthroughOf(alpha, notes, where, extra, lifted = []) {
  /** @type {Obj} */
  const out = {}
  for (const [key, value] of Object.entries(isObject(alpha.carry) ? alpha.carry : {})) {
    if (!lifted.includes(key)) out[key] = String(value)
  }
  for (const [key, value] of Object.entries(extra ?? {})) out[key] = value
  addElements(out, arrayOf(alpha.carryElements), notes, where)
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

/** @param {unknown} alpha @param {Notes} notes @returns {Obj} */
function convertDocument(alpha, notes) {
  if (!isObject(alpha)) throw new Refusal('notAnObject', 'The file is not a GRS JSON document: its top level is not a JSON object.')
  if ('schemaVersionUtc' in alpha) {
    throw new Refusal('notAlphaDocument', 'The file is already a beta GRS JSON document (it has schemaVersionUtc). Open it in GRS as it is.')
  }
  if (alpha.schemaVersion !== ALPHA_SCHEMA_VERSION) {
    const found = alpha.schemaVersion === undefined ? 'no schemaVersion' : `schemaVersion ${JSON.stringify(alpha.schemaVersion)}`
    throw new Refusal('notAlphaDocument', `The file is not an alpha GRS JSON document: it has ${found}, and this converter reads only schemaVersion ${ALPHA_SCHEMA_VERSION}.`)
  }
  const schedule = alpha.schedule
  const settings = alpha.documentSettings
  if (!isObject(schedule) || !isObject(settings) || !isObject(schedule.project)) {
    throw new Refusal('invalidAlphaDocument', 'The file says it is an alpha GRS JSON document but has no schedule, schedule.project or documentSettings object.')
  }
  for (const key of ['calendars', 'tasks', 'resources', 'assignments', 'taskGroups', 'taskGroupMembers', 'taskVisuals']) {
    if (!Array.isArray(schedule[key])) throw new Refusal('invalidAlphaDocument', `The file says it is an alpha GRS JSON document but schedule.${key} is not an array.`)
  }

  const groups = convertTaskGroups(schedule, settings, notes)
  const scheduleData = convertScheduleData(schedule, groups, notes)
  const beta = /** @type {Obj} */ ({})
  beta.$schema = SCHEMA_ADDRESS
  beta.schemaVersionUtc = BETA_SCHEMA_VERSION_UTC
  put(beta, 'documentStamp', convertStamp(alpha.documentStamp))
  beta.documentSettings = convertSettings(settings, schedule, scheduleData, groups, notes)
  beta.scheduleData = scheduleData
  put(beta, 'changeLogEntries', convertChangeLog(alpha.changeLog))
  return beta
}

// --- documentStamp and changeLog ---------------------------------------------

/** @param {unknown} name @returns {Obj} */
function editorOf(name) {
  if (name === 'user') return { type: 'user' }
  if (name === 'template') return { type: 'template' }
  const named = text(name, 512, 'documentStamp.lastEditedBy')
  return named === undefined ? { type: 'user' } : { type: 'agent', name: named }
}

/** @param {unknown} stamp @returns {Obj | undefined} */
function convertStamp(stamp) {
  if (!isObject(stamp)) return undefined
  /** @type {Obj} */
  const out = {}
  put(out, 'scheduleDataUpdatedAt', utcInstant(stamp.scheduleUpdatedAt, 'documentStamp.scheduleUpdatedAt'))
  put(out, 'documentUpdatedAt', utcInstant(stamp.settingsUpdatedAt, 'documentStamp.settingsUpdatedAt'))
  put(out, 'fileSavedAt', utcInstant(stamp.fileSavedAt, 'documentStamp.fileSavedAt'))
  out.lastEditedBy = editorOf(stamp.lastEditedBy)
  return out
}

/** @param {unknown} changeLog @returns {Obj[]} */
function convertChangeLog(changeLog) {
  const rows = arrayOf(changeLog).map((row, index) => ({ row, index }))
  rows.sort((a, b) => (a.row.ordinal ?? 0) - (b.row.ordinal ?? 0) || a.index - b.index)
  return rows.map(({ row }) => {
    /** @type {Obj} */
    const out = {}
    const changedAt = utcInstant(row.changedAt, 'changeLog.changedAt')
    if (changedAt === undefined) throw new Refusal('invalidAlphaDocument', 'A changeLog entry has no changedAt.')
    out.changedAt = changedAt
    if (row.editedBy === 'user') out.changedBy = { editorType: 'user' }
    else {
      const name = text(row.editedBy, 512, 'changeLog.editedBy')
      if (name !== undefined) out.changedBy = { editorType: 'agent', name }
    }
    put(out, 'changeDescription', text(row.explanation, 65535, 'changeLog.explanation'))
    return out
  })
}

// --- task groups --------------------------------------------------------------

/**
 * @typedef {{ list: Obj[], ids: Set<string>, nameOf: Map<string, string> }} Groups
 */

/**
 * /schedule/taskGroups, /$defs/TaskGroup/*, and levelZeroTreeState (by the treeState rule).
 * @param {Obj} schedule @param {Obj} settings @param {Notes} notes @returns {Groups}
 */
function convertTaskGroups(schedule, settings, notes) {
  const alphaGroups = arrayOf(schedule.taskGroups)
  const ids = new Set(alphaGroups.map((group) => uuid(group.id, 'A task group id')))
  /** @type {Map<string, Obj>} */
  const alphaById = new Map()
  for (const group of alphaGroups) alphaById.set(/** @type {string} */ (uuid(group.id, 'A task group id')), group)
  /** @type {Map<string | null, Obj[]>} */
  const children = new Map()
  alphaGroups.forEach((group, index) => {
    const parent = uuid(group.parentId, `The parentId of task group ${group.id}`) ?? null
    if (parent !== null && !ids.has(parent)) {
      throw new Refusal('invalidAlphaDocument', `Task group ${group.id} names the parent task group ${group.parentId}, which the document does not hold.`)
    }
    const list = children.get(parent) ?? []
    list.push({ group, index })
    children.set(parent, list)
  })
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
    if (group.treeState === 'temporarilyExpanded') notes.add('A temporarily expanded task group is written as a group whose children have showMode shown; the beta has no temporary value', group.id)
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
  return { list, ids, nameOf }
}

/**
 * @param {Obj} group @param {string} id @param {string | null} parentId @param {number} siblingIndex
 * @param {string | undefined} handed the showMode the parent's alpha value hands down
 * @param {Map<unknown, unknown>} taskNames @param {Map<string, string>} nameOf @param {Notes} notes
 */
function convertTaskGroup(group, id, parentId, siblingIndex, handed, taskNames, nameOf, notes) {
  /** @type {Obj} */
  const out = { id }
  let name = text(group.name, 512, `The name of task group ${id}`)
  if (group.name === null || group.name === undefined) {
    const derived = text(taskNames.get(group.derivedFromTaskUid), 512, `The name of task ${group.derivedFromTaskUid}`)
    if (derived !== undefined) {
      name = derived
      notes.add('A task group without a name of its own is written with the task name that alpha showed for it; the beta does not follow later changes of the task name', id)
    }
  }
  put(out, 'name', name)
  if (name !== undefined) nameOf.set(id, name)
  put(out, 'parentTaskGroupId', parentId ?? undefined)
  out.siblingIndex = siblingIndex
  let color = colorOf(group.color, notes, `task group ${id}`)
  if (color !== 'transparent' && color.name === 'black') {
    notes.add('A task group band cannot be black in the beta; the theme color is written', id)
    color = { type: 'theme' }
  }
  if (color !== 'transparent') out.style = { color }
  if (isInteger(group.minHeightPx)) {
    if (group.minHeightPx >= 1) out.minHeightPx = group.minHeightPx
    else notes.add('A task group minimum height below 1 px was dropped', id)
  }
  if (group.derivedFromTaskUid !== null && group.derivedFromTaskUid !== undefined) {
    if (isUid(group.derivedFromTaskUid)) out.representativeTaskUid = group.derivedFromTaskUid
    else notes.add('A task group named a task uid outside 1..2147483647 as its source; the reference was dropped', id)
  }
  const showMode = group.treeState === 'hidden' ? 'hidden' : handed
  put(out, 'showMode', showMode)
  put(out, 'allowedEditorGroupName', text(group.editPermission, 512, `The edit permission of task group ${id}`))
  return out
}

// --- scheduleData -------------------------------------------------------------

/**
 * @param {Obj} schedule @param {Groups} groups @param {Notes} notes @returns {Obj}
 */
function convertScheduleData(schedule, groups, notes) {
  const project = schedule.project
  /** @type {Obj} */
  const out = {}
  out.scheduleDataTimeZone = { utcOffset: utcOffsetOf(String(project.scheduleDataTimeZone)).utcOffset }
  const format = { grs: 'grs', pj12: 'mspdi12', pj15: 'mspdi15' }[/** @type {string} */ (project.sourceFormat)]
  put(out, 'sourceFormat', format)
  if (isInteger(project.outlineBase) && project.outlineBase >= 0) out.importedTopTaskOutlineLevel = project.outlineBase
  if (isInteger(project.importSequence) && project.importSequence >= 0) out.mspdiImportCount = project.importSequence
  if (isInteger(project.uidHighWaterMark)) out.highestIssuedUid = clamp(project.uidHighWaterMark, 0, MAX_UID)

  const listElements = arrayOf(project.carryElements)
  /** @param {string} name */
  const carriedOf = (name) => listElements.filter((element) => element.name === name)
  const projectElements = listElements.filter((element) => !['Calendar', 'Task', 'Resource', 'Assignment'].includes(element.name))

  out.project = convertProject(project, projectElements, notes)

  // Calendars.
  const calendarRows = arrayOf(schedule.calendars).map((row, index) => ({ row, index }))
  calendarRows.sort((a, b) => (a.row.ordinal ?? 0) - (b.row.ordinal ?? 0) || a.index - b.index)
  const calendars = calendarRows.map(({ row }) => convertCalendar(row, notes))
  put(out, 'calendars', calendars)
  put(out, 'passthroughCalendars', passthroughList(calendars.map((one) => ({ uid: one.uid })), carriedOf('Calendar'), 'precedingCalendarUid'))

  // Tasks.
  const tasks = convertTasks(schedule, groups, notes)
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
      put(assignment, 'grs', grsOf(passthroughOf(row, notes, `assignment ${row.uid}`)))
      assignments.push(assignment)
      writtenAssignments.push({ uid: row.uid })
    } else {
      notes.add('An assignment whose uid, taskUid or resourceUid is outside 1..2147483647 (MSPDI -65535 = no resource) is kept whole in passthroughAssignments', row.uid)
      writtenAssignments.push({ element: mspdiElementOf([['UID', row.uid], ['TaskUID', row.taskUid], ['ResourceUID', row.resourceUid]], row) })
    }
  }
  put(out, 'assignments', assignments)
  put(out, 'passthroughAssignments', passthroughList(writtenAssignments, carriedOf('Assignment'), 'precedingAssignmentUid'))

  put(out, 'taskGroups', groups.list)
  put(out, 'baselineTasks', convertBaselineTasks(schedule.baselineTasks, notes))
  const highlightBoxes = convertHighlightBoxes(schedule.highlightBoxes, groups, notes)
  put(out, 'highlightBoxes', highlightBoxes)
  put(out, 'commentBoxes', convertCommentBoxes(schedule.commentBoxes, groups, new Map(tasks.list.map((task) => [task.uid, task])), notes))
  return out
}

/** @param {Obj} project @param {Obj[]} elements @param {Notes} notes */
function convertProject(project, elements, notes) {
  /** @type {Obj} */
  const out = {}
  put(out, 'uid', text(project.id, 16, 'project.id'))
  put(out, 'name', text(project.name, 255, 'project.name'))
  for (const key of ['title', 'subject', 'category', 'company', 'manager', 'author']) put(out, key, text(project[key], 512, `project.${key}`))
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
  put(out, 'statusDate', dateTime(project.statusDate, 'project.statusDate'))
  put(out, 'grs', grsOf(passthroughOf({ carry: project.carry, carryElements: elements }, notes, 'project', extra)))
  return out
}

/** @param {Obj} row @param {Notes} notes */
function convertCalendar(row, notes) {
  if (!isUid(row.uid)) throw new Refusal('unconvertibleValue', `Calendar uid ${JSON.stringify(row.uid)} is outside 1..2147483647, which the beta shape does not allow.`)
  /** @type {Obj} */
  const out = { uid: row.uid }
  put(out, 'name', text(row.name, 512, `The name of calendar ${row.uid}`))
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
    notes.add('A week day without a day type is kept whole in its calendar grs.passthrough.WeekDays', row.uid)
    extra.WeekDays = { WeekDay: unreadDays.map((day) => mspdiElementOf([['DayType', day.dayType], ['DayWorking', mspdiBoolean(day.dayWorking)]], day)) }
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
  put(out, 'workingTimes', convertWorkingTimes(day.workingTimes, `calendar ${calendarUid} week day ${day.dayType}`, notes))
  return out
}

/** @param {Obj} row @param {number} calendarUid @param {Notes} notes */
function convertException(row, calendarUid, notes) {
  const where = `calendar ${calendarUid} exception`
  /** @type {Obj} */
  const out = {}
  put(out, 'name', text(row.name, 512, `${where} name`))
  put(out, 'fromDate', dateTime(row.fromDate, `${where} fromDate`))
  put(out, 'toDate', dateTime(row.toDate, `${where} toDate`))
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
function convertResource(row, notes) {
  /** @type {Obj} */
  const out = { uid: row.uid }
  put(out, 'name', text(row.name, 512, `The name of resource ${row.uid}`))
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
  put(out, 'grs', grsOf(passthroughOf(row, notes, `resource ${row.uid}`, extra)))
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
 * @param {Obj} schedule @param {Groups} groups @param {Notes} notes
 * @returns {{ list: Obj[], writeOrder: number[] }}
 */
function convertTasks(schedule, groups, notes) {
  const alphaTasks = arrayOf(schedule.tasks)
  for (const task of alphaTasks) {
    if (!isUid(task.uid)) throw new Refusal('unconvertibleValue', `Task uid ${JSON.stringify(task.uid)} is outside 1..2147483647, which the beta shape does not allow.`)
  }
  const uids = new Set(alphaTasks.map((task) => task.uid))

  /** @type {Map<number, string>} */
  const memberOf = new Map()
  for (const member of arrayOf(schedule.taskGroupMembers)) {
    if (!uids.has(member.taskUid)) {
      notes.add('A task group member row for a task the document does not hold was dropped', member.taskUid)
      continue
    }
    if (memberOf.has(member.taskUid)) {
      notes.add('A second task group member row for one task was dropped; the beta puts each task in exactly one task group', member.taskUid)
      continue
    }
    const groupId = /** @type {string} */ (uuid(member.taskGroupId, `The task group of task ${member.taskUid}`))
    if (!groups.ids.has(groupId)) throw new Refusal('invalidAlphaDocument', `Task ${member.taskUid} is in task group ${member.taskGroupId}, which the document does not hold.`)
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
      throw new Refusal('invalidAlphaDocument', `Task ${task.uid} names the parent task ${task.parentTaskUid}, which the document does not hold.`)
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

  const list = alphaTasks.map((task) => convertTask(task, {
    groupId: memberOf.get(task.uid),
    visual: visualOf.get(task.uid) ?? {},
    origin: originOf.get(task.uid),
    siblingIndex: /** @type {number} */ (siblingIndexOf.get(task.uid)),
  }, notes))
  return { list, writeOrder }
}

/**
 * @param {Obj} task
 * @param {{ groupId: string | undefined, visual: Obj, origin: Obj | undefined, siblingIndex: number }} joined
 * @param {Notes} notes
 */
function convertTask(task, joined, notes) {
  const where = `task ${task.uid}`
  if (joined.groupId === undefined) {
    throw new Refusal('invalidAlphaDocument', `Task ${task.uid} is in no task group; the beta shape needs one for every task.`)
  }
  const start = dateTime(task.start, `The start of ${where}`)
  const finish = dateTime(task.finish, `The finish of ${where}`)
  if (start === undefined || finish === undefined) {
    throw new Refusal('unconvertibleValue', `Task ${task.uid} has no planned start or finish; the beta shape needs both. Give it dates in the alpha GRS and convert again.`)
  }
  const carry = isObject(task.carry) ? task.carry : {}
  const hyperlink = typeof carry.Hyperlink === 'string' && carry.Hyperlink !== '' && [...carry.Hyperlink].length <= 512 ? carry.Hyperlink : undefined
  const hyperlinkAddress = typeof carry.HyperlinkAddress === 'string' && carry.HyperlinkAddress !== '' && [...carry.HyperlinkAddress].length <= 512 ? carry.HyperlinkAddress : undefined

  /** @type {Obj} */
  const out = { uid: task.uid }
  put(out, 'name', text(task.name, 512, `The name of ${where}`))
  out.start = start
  out.finish = finish
  put(out, 'stop', dateTime(task.stop, `The stop of ${where}`))
  put(out, 'resume', dateTime(task.resume, `The resume of ${where}`))
  if (typeof task.resumeValid === 'boolean') out.resumeValid = task.resumeValid
  if (typeof task.milestone === 'boolean') out.milestone = task.milestone
  if (isInteger(task.percentComplete) && task.percentComplete >= 0) out.percentComplete = task.percentComplete
  put(out, 'actualStart', dateTime(task.actualStart, `The actual start of ${where}`))
  put(out, 'actualFinish', dateTime(task.actualFinish, `The actual finish of ${where}`))
  if (task.calendarUid !== null && task.calendarUid !== undefined) {
    if (isUid(task.calendarUid)) out.calendarUid = task.calendarUid
    else notes.add('A task calendar uid outside 1..2147483647 (MSPDI -1 = the project calendar) was dropped', task.uid)
  }
  put(out, 'deadline', dateTime(task.deadline, `The deadline of ${where}`))
  put(out, 'hyperlink', hyperlink)
  put(out, 'hyperlinkAddress', hyperlinkAddress)
  put(out, 'notes', text(task.notes, 65535, `The notes of ${where}`))
  put(out, 'parentTaskUid', task.parentTaskUid ?? undefined)
  out.siblingIndex = joined.siblingIndex

  /** @type {Obj} */
  const grs = {}
  if (isInteger(task.fadeInDays) && task.fadeInDays >= 0) grs.startSlopeCalendarDays = task.fadeInDays
  if (isInteger(task.fadeOutDays) && task.fadeOutDays >= 0) grs.finishSlopeCalendarDays = task.fadeOutDays
  grs.style = convertTaskStyle(task, joined.visual, notes)
  grs.taskGroupId = joined.groupId
  put(grs, 'importOrigin', convertOrigin(joined.origin, task.uid, notes))
  /** @type {Obj[]} */
  const carriedLinks = []
  /** @type {Obj[]} */
  const links = []
  for (const link of arrayOf(task.dependencies)) {
    const converted = convertLink(link, task.uid, notes)
    if ('mspdi' in converted) carriedLinks.push(converted.mspdi)
    else links.push(converted.link)
  }
  const lifted = [hyperlink === undefined ? '' : 'Hyperlink', hyperlinkAddress === undefined ? '' : 'HyperlinkAddress']
  const passthrough = passthroughOf(task, notes, where, undefined, lifted) ?? {}
  if (carriedLinks.length > 0) passthrough.PredecessorLink = [...arrayOf(passthrough.PredecessorLink), ...carriedLinks]
  put(grs, 'passthrough', passthrough)
  out.grs = grs
  put(out, 'predecessorLinks', links)
  return out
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
    notes.add('A lag format code that the beta does not list is kept in the link grs.passthrough.LagFormat', taskUid)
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
      notes.add('A milestone drawn with a bar shape keeps only its milestone shape (the beta draws a milestone with milestoneShape)', task.uid)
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
  return style
}

/** @param {Obj | undefined} origin @param {number} taskUid @param {Notes} notes */
function convertOrigin(origin, taskUid, notes) {
  if (origin === undefined) return undefined
  const session = typeof origin.importSessionId === 'string' ? origin.importSessionId.toLowerCase() : ''
  const sourceOk = isInteger(origin.sourceUid) && origin.sourceUid >= 0 && origin.sourceUid <= MAX_UID
  if (!UUID.test(session) || !isInteger(origin.lastSeenImportSequence) || origin.lastSeenImportSequence < 1 || !sourceOk) {
    notes.add('DATA LOSS: a task import origin without an import session UUID, with a last seen import below 1, or with a source uid outside 0..2147483647 was dropped; importing the same MSPDI file again may add a copy of the task instead of updating it', taskUid)
    return undefined
  }
  /** @type {Obj} */
  const out = {}
  if (typeof origin.sourceProjectId === 'string' && origin.sourceProjectId !== '') {
    if ([...origin.sourceProjectId].length <= 16) out.sourceProjectUid = origin.sourceProjectId
    else notes.add('A source project id longer than 16 characters was dropped from a task import origin; the import session id stands in for it', taskUid)
  }
  out.sourceTaskUid = origin.sourceUid
  out.importSessionId = session
  out.mspdiImportCountWhenLastIncluded = origin.lastSeenImportSequence
  return out
}

/** @param {unknown} rows @param {Notes} notes */
function convertBaselineTasks(rows, notes) {
  /** @type {Obj[]} */
  const out = []
  for (const row of arrayOf(rows)) {
    const start = dateTime(row.start, `The baseline start of task ${row.uid}`)
    const finish = dateTime(row.finish, `The baseline finish of task ${row.uid}`)
    if (!isUid(row.uid) || start === undefined || finish === undefined) {
      notes.add('DATA LOSS: a baseline task with a uid outside 1..2147483647 or without start or finish was dropped', row.uid)
      continue
    }
    /** @type {Obj} */
    const one = { uid: row.uid }
    put(one, 'name', text(row.name, 512, `The baseline name of task ${row.uid}`))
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
  for (const row of arrayOf(rows)) {
    const id = /** @type {string} */ (uuid(row.id, 'A highlight box id'))
    const start = dateTime(row.start, `The start of highlight box ${id}`)
    const finish = dateTime(row.finish, `The finish of highlight box ${id}`)
    const top = uuid(row.topTaskGroupId, `The top task group of highlight box ${id}`)
    const bottom = uuid(row.bottomTaskGroupId, `The bottom task group of highlight box ${id}`)
    if (start === undefined || finish === undefined || top === undefined || bottom === undefined) {
      notes.add('DATA LOSS: a highlight box without start, finish, top or bottom task group was dropped', id)
      continue
    }
    /** @type {Obj} */
    const style = {}
    style.cornerRadiusPx = clamp(typeof row.cornerRadiusPx === 'number' ? row.cornerRadiusPx : 4, 0, 24)
    style.fill = boxFill(row.fillColor, row.fillTransparencyPercent, 50, notes, `highlight box ${id} fill`)
    const stroke = colorOf(row.strokeColor, notes, `highlight box ${id} frame`)
    if (stroke !== 'transparent') style.stroke = { color: stroke, opacityPercent: 100, widthPx: boxStrokeWidth(row.strokeWidthPx) }
    if (start.slice(11, 16) !== '00:00' || !['00:00', '23:59'].includes(finish.slice(11, 16))) {
      notes.add('A highlight box that started or ended inside a day now covers whole days', id)
    }
    out.push({ id, style, firstDay: start.slice(0, 10), lastDay: lastDayOf(start, finish), firstTaskGroupId: top, lastTaskGroupId: bottom })
  }
  return out
}

/** @type {Record<string, string>} */
const SNAP_PARTS = { plannedBar: 'planBar', actualBar: 'actualBar', milestone: 'milestoneMark' }

/**
 * @param {unknown} rows @param {Groups} groups @param {Map<number, Obj>} tasks @param {Notes} notes
 */
function convertCommentBoxes(rows, groups, tasks, notes) {
  /** @type {Obj[]} */
  const out = []
  for (const row of arrayOf(rows)) {
    const id = /** @type {string} */ (uuid(row.id, 'A comment box id'))
    const target = leaderTargetOf(row, id, groups, tasks, notes)
    if (target === undefined) continue
    if (row.leaderShapeKind !== null && row.leaderShapeKind !== undefined) {
      notes.add('The comment box leader shape kind is gone from the beta and was dropped', id)
    }
    /** @type {Obj} */
    const box = { id }
    put(box, 'text', text(row.text, 65535, `The text of comment box ${id}`))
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
 * @param {Obj} row @param {string} id @param {Groups} groups @param {Map<number, Obj>} tasks @param {Notes} notes
 * @returns {Obj | undefined}
 */
function leaderTargetOf(row, id, groups, tasks, notes) {
  const hasTask = row.anchorTaskUid !== null && row.anchorTaskUid !== undefined
  const highlightBoxId = uuid(row.anchorHighlightBoxId, `The highlight box of comment box ${id}`)
  if (hasTask || highlightBoxId !== undefined) {
    if (hasTask && highlightBoxId !== undefined) notes.add('A comment box snapped to both a task and a highlight box keeps the task', id)
    notes.add('A snapped comment box loses its alpha fallback point (anchorDate and anchorTaskGroupId); the beta keeps only the snap target', id)
    let snapPoint = row.anchorSnapPoint
    if (typeof snapPoint !== 'string') {
      snapPoint = 'topLeftCorner'
      notes.add('A snapped comment box without a snap point is written at the top left corner', id)
    }
    if (hasTask) {
      if (!isUid(row.anchorTaskUid)) {
        notes.add('DATA LOSS: a comment box snapped to a task uid outside 1..2147483647 was dropped', id)
        return undefined
      }
      let snapPart = SNAP_PARTS[/** @type {string} */ (row.anchorTaskFigure)]
      if (snapPart === undefined) {
        snapPart = tasks.get(row.anchorTaskUid)?.milestone === true ? 'milestoneMark' : 'planBar'
        notes.add('A comment box snapped to a task without a task figure is written on the plan bar or the milestone mark', id)
      }
      return { type: 'task', taskUid: row.anchorTaskUid, snapPart, snapPoint }
    }
    return { type: 'highlightBox', highlightBoxId, snapPoint }
  }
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
  out.viewTimeZone = settings.viewTimeZone === null || settings.viewTimeZone === undefined
    ? { type: 'sameAsScheduleData' }
    : { type: 'fixed', utcOffset: utcOffsetOf(String(settings.viewTimeZone)).utcOffset }
  put(out, 'additionalTimeZones', arrayOf(settings.displayTimeZones).slice(0, 4).map((key) => {
    const { utcOffset, daylight } = utcOffsetOf(String(key))
    return { utcOffset, zoneNameType: daylight ? 'daylight' : 'standard' }
  }))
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
    notes.add(`The time ruler font size ${settings.rulerFontSizePx} px was dropped; the beta derives it from the font size preset`)
  }
  if (typeof settings.rulerHeightPx === 'number' && settings.rulerHeightPx !== 69) {
    notes.add(`The time ruler height ${settings.rulerHeightPx} px was dropped; the beta derives it from the font size preset`)
  }
  if (displayScale !== 100 && (arrayOf(schedule.commentBoxes).length > 0 || arrayOf(schedule.highlightBoxes).length > 0)) {
    notes.add('Comment box and highlight box sizes now follow the display scale (JDG-3291); at a display scale other than 100 they are drawn larger or smaller than in alpha')
  }
  return out
}

/** @param {Obj} settings @param {Notes} notes */
function fitDayRangeOf(settings, notes) {
  if (settings.isFitSpanFixed !== true) return { type: 'automatic' }
  const start = dateTime(settings.fitSpanStart, 'documentSettings.fitSpanStart')
  const finish = dateTime(settings.fitSpanFinish, 'documentSettings.fitSpanFinish')
  if (start === undefined || finish === undefined) {
    notes.add('The fit span was fixed but had no start or finish; it is written as automatic')
    return { type: 'automatic' }
  }
  return { type: 'fixed', firstDay: start.slice(0, 10), lastDay: lastDayOf(start, finish) }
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
  if (out.length > 5) notes.add(`${out.length} task groups were pinned; the beta pins at most 5 and keeps the first 5`)
  return out.slice(0, 5)
}

/** @param {Obj} settings @param {Groups} groups @param {Notes} notes */
function scrollPositionOf(settings, groups, notes) {
  const date = dateTime(settings.scrollDate, 'documentSettings.scrollDate')
  const groupId = typeof settings.scrollTaskGroupId === 'string' ? settings.scrollTaskGroupId.toLowerCase() : undefined
  const known = groupId !== undefined && groups.ids.has(groupId)
  if (date === undefined || !known) {
    if (date !== undefined || groupId !== undefined) notes.add('The scroll position had only one of its day and its task group (or a task group the document does not hold); it is written as automatic')
    return { type: 'automatic' }
  }
  const minutes = Number(date.slice(11, 13)) * 60 + Number(date.slice(14, 16))
  const fraction = typeof settings.scrollDateFraction === 'number' ? settings.scrollDateFraction : 0
  let percent = (minutes / 1440 + Math.max(0, fraction)) * 100
  let day = date.slice(0, 10)
  const whole = Math.floor(percent / 100)
  if (whole > 0) {
    day = shiftDay(day, whole)
    percent -= whole * 100
  }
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
    notes.add(`A checked ${what} uid that names no ${what} of the beta document was dropped`, String(uid))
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
      notes.add(`A column filter on ${filter.column}, which the beta ${window} has no column for, was dropped`)
      continue
    }
    if (used.has(column)) {
      notes.add(`A second column filter on one column of the ${window} was dropped`, column)
      continue
    }
    const fromDate = dateTime(filter.fromDate, `A column filter of the ${window}`)
    const toDate = dateTime(filter.toDate, `A column filter of the ${window}`)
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
      if (known.length !== hidden.length) notes.add(`Hidden values of the ${column} filter that are screen words, not beta status keys, were dropped; set that filter again in GRS`, window)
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
    notes.add(`A sort on ${sort.column}, which the beta ${window} has no column for, was dropped`)
    return undefined
  }
  return { column, direction: sort.direction === 'descending' ? 'descending' : 'ascending' }
}
