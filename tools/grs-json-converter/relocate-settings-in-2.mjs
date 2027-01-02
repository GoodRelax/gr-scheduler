// @ts-check
// Moves the task group tree, the row display settings and the Delay Diagnosis settings of a GRS JSON 2.x document
// to the places GRS JSON 2.0.0 was published with. It is step JCS-4 of the GRS JSON Version Converter
// (spec/grs-json-converter-spec-ja.md, JCR-54 to JCR-58; CR-1003). It follows step JCS-3, and it alone converts a
// file that a GRS wrote as 2.0.0 before the release.
//
// Spec: IMPS-2434

import { scheduleImportOmissionOf } from './schedule-import-omission.mjs'

/** S-125: how deep task groups may nest (IV-5). */
const MAX_TASK_GROUP_DEPTH = 5
const SHOW_MODES = ['shown', 'hidden', 'automatic', 'hiddenUntilZoomIn']
/** The showMode that says the same as no showMode (JCR-57). */
const DEFAULT_SHOW_MODE = 'automatic'
const MOVED_TASK_GROUP_KEYS = ['parentTaskGroupId', 'siblingIndex', 'minHeightPx', 'showMode']
/**
 * The keys GRS JSON 2.0.0 writes after each key this step adds (JCR-54: the order of the schema is the order GRS writes).
 */
const KEYS_AFTER_DELAY_DIAGNOSIS = [
  'project', 'calendars', 'passthroughCalendars', 'tasks', 'passthroughTasks', 'resources', 'passthroughResources', 'assignments',
  'passthroughAssignments', 'taskGroupTree', 'taskGroups', 'baselineTasks', 'highlightBoxes', 'commentBoxes',
]
const KEYS_AFTER_DISPLAY_SETTINGS = ['taskPlacementDirection', 'scrollPosition', 'scheduleCanvasElements', 'tableWindows']
const OLD_TOLERANCE_KEY = 'parentTaskProgressToleranceWorkingDays'
const TOLERANCE_KEY = 'parentChildTaskProgressGapTolerance'

/**
 * @typedef {Record<string, unknown>} Fields
 * @typedef {{ ok: true, doc: Fields, notes: string[] }} Relocated
 * @typedef {{ ok: false, message: string, fault?: { jsonPointer: string, message: string } }} RelocationRefused
 *   fault: where the refused value stands and what is wrong, told without a value of the file
 * @typedef {{ taskGroupId: string, children?: TreeNode[] }} TreeNode
 */

/** @param {unknown} value @returns {value is Fields} @purity pure */
function isFields(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

/** @param {unknown} value @purity pure */
function has(value) {
  return value !== undefined && value !== null
}

/** @param {unknown} value @returns {value is number} @purity pure */
function isSiblingIndex(value) {
  return Number.isInteger(value) && Number(value) >= 0
}

/** @param {unknown} key @param {string} owner @purity pure */
function droppedNoteOf(key, owner) {
  return `DATA LOSS: The converter dropped ${key} of the ${owner}, because the value was not valid`
}

/** @param {Fields} fields @param {readonly string[]} keys @returns {Fields} @purity pure */
function without(fields, keys) {
  return Object.fromEntries(Object.entries(fields).filter(([key]) => !keys.includes(key)))
}

/**
 * The fields with one key set before the first of nextKeys they hold, or at the end.
 * @param {Fields} fields
 * @param {readonly string[]} nextKeys
 * @param {string} key
 * @param {unknown} value
 * @returns {Fields}
 * @purity pure
 */
function withKeyBefore(fields, nextKeys, key, value) {
  const entries = Object.entries(without(fields, [key]))
  const at = entries.findIndex(([held]) => nextKeys.includes(held))
  return Object.fromEntries(entries.toSpliced(at === -1 ? entries.length : at, 0, [key, value]))
}

/**
 * The rows with a parent first and its children after it; siblings by siblingIndex, the ones without a valid one last, and equal
 * ones in the order of the array. A row whose parent is not among the rows stands at the top, and a row that no walk
 * from the top reaches is left out.
 * @param {readonly Fields[]} rows
 * @param {string} idKey
 * @param {string} parentKey
 * @returns {{ row: Fields, depth: number }[]}
 * @purity pure
 */
function walkedFromTop(rows, idKey, parentKey) {
  const knownIds = new Set(rows.map((row) => row[idKey]).filter(has))
  /** @type {Map<unknown, Fields[]>} */
  const childrenOf = new Map()
  for (const row of rows) {
    const parent = knownIds.has(row[parentKey]) ? row[parentKey] : null
    const siblings = childrenOf.get(parent)
    if (siblings === undefined) childrenOf.set(parent, [row])
    else siblings.push(row)
  }
  /** @param {Fields} row */
  const rank = (row) => (isSiblingIndex(row['siblingIndex']) ? row['siblingIndex'] : Number.MAX_VALUE)
  /** @param {unknown} parent @param {number} depth */
  const nextOf = (parent, depth) => {
    const siblings = childrenOf.get(parent) ?? []
    // Why: two rows can share an id in a broken file, and their children are walked once.
    childrenOf.delete(parent)
    return siblings.sort((a, b) => rank(a) - rank(b)).map((row) => ({ row, depth })).reverse()
  }
  const walked = []
  const stack = nextOf(null, 1)
  for (let at = stack.pop(); at !== undefined; at = stack.pop()) {
    walked.push(at)
    const id = at.row[idKey]
    if (has(id)) for (const child of nextOf(id, at.depth + 1)) stack.push(child)
  }
  return walked
}

// ---- the task group tree (JCR-55)

/**
 * The ids of the groups whose parents lead back to the group itself.
 * @param {ReadonlyMap<unknown, Fields>} groupById
 * @purity pure
 */
function idsOnRings(groupById) {
  const seen = new Set()
  const onRing = new Set()
  for (const start of groupById.keys()) {
    /** @type {unknown[]} */
    const path = []
    let id = start
    while (has(id) && !seen.has(id)) {
      seen.add(id)
      path.push(id)
      id = groupById.get(id)?.['parentTaskGroupId']
    }
    const ringStart = path.indexOf(id)
    if (ringStart >= 0) for (const one of path.slice(ringStart)) onRing.add(one)
  }
  return onRing
}

/**
 * Why the groups make no tree: the reason with the smallest number in JCR-55, for the first group it fits.
 * @param {readonly unknown[]} taskGroups
 * @param {readonly Fields[]} groups the rows of taskGroups that have an id
 * @returns {RelocationRefused | undefined}
 * @purity pure
 */
function treeRefusalOf(taskGroups, groups) {
  /** @param {Fields} group @param {(name: string) => string} sentence @returns {RelocationRefused} */
  const refused = (group, sentence) => ({
    ok: false,
    message: sentence(` ${group['id']}`),
    fault: { jsonPointer: `/scheduleData/taskGroups/${taskGroups.indexOf(group)}`, message: sentence('') },
  })
  /** @type {Map<unknown, number>} */
  const countById = new Map()
  for (const group of groups) countById.set(group['id'], (countById.get(group['id']) ?? 0) + 1)
  const repeated = groups.find((group) => Number(countById.get(group['id'])) > 1)
  if (repeated !== undefined) return refused(repeated, (name) => `Two task groups have the same id${name === '' ? '' : `:${name}`}.`)

  const groupById = new Map(groups.map((group) => [group['id'], group]))
  const orphan = groups.find((group) => has(group['parentTaskGroupId']) && !groupById.has(group['parentTaskGroupId']))
  if (orphan !== undefined) return refused(orphan, (name) => `The parent of the task group${name} does not exist.`)

  const ringIds = idsOnRings(groupById)
  const ringed = groups.find((group) => ringIds.has(group['id']))
  if (ringed !== undefined) return refused(ringed, (name) => `The parents of the task group${name} lead back to the task group${name}.`)

  const firstTooDeep = new Set(walkedFromTop(groups, 'id', 'parentTaskGroupId')
    .filter(({ depth }) => depth === MAX_TASK_GROUP_DEPTH + 1).map(({ row }) => row))
  const deep = groups.find((group) => firstTooDeep.has(group))
  if (deep !== undefined) return refused(deep, (name) => `The task group${name} is deeper than level ${MAX_TASK_GROUP_DEPTH}.`)
  return undefined
}

/** @param {readonly Fields[]} groupsInTreeOrder @returns {TreeNode[]} @purity pure */
function treeOf(groupsInTreeOrder) {
  /** @type {TreeNode[]} */
  const tops = []
  /** @type {Map<unknown, TreeNode>} */
  const nodeById = new Map()
  for (const group of groupsInTreeOrder) {
    /** @type {TreeNode} */
    const node = { taskGroupId: /** @type {string} */ (group['id']) }
    nodeById.set(group['id'], node)
    const parent = nodeById.get(group['parentTaskGroupId'])
    if (parent === undefined) tops.push(node)
    else (parent.children ??= []).push(node)
  }
  return tops
}

// ---- the order of the tasks (JCR-56)

/** @param {readonly unknown[]} tasks @returns {{ tasks: unknown[], notes: string[] }} @purity pure */
function tasksInTreeOrder(tasks) {
  const walked = walkedFromTop(tasks.filter(isFields), 'uid', 'parentTaskUid').map(({ row }) => row)
  const reached = new Set(/** @type {unknown[]} */ (walked))
  const ordered = [...walked, ...tasks.filter((task) => !reached.has(task))]
  return {
    tasks: ordered.map((task) => (isFields(task) ? without(task, ['siblingIndex']) : task)),
    notes: ordered.filter(isFields).filter(({ siblingIndex }) => has(siblingIndex) && !isSiblingIndex(siblingIndex))
      .map(({ uid }) => droppedNoteOf('siblingIndex', `task ${uid}`)),
  }
}

// ---- the row display settings and the pins (JCR-57)

/**
 * @param {readonly Fields[]} groupsInTreeOrder
 * @returns {{ rows: Fields[], notes: string[] }}
 * @purity pure
 */
function displaySettingsOf(groupsInTreeOrder) {
  /** @type {string[]} */
  const notes = []
  const rows = groupsInTreeOrder.flatMap(/** @purity non-pure */ (group) => {
    const { id, siblingIndex, showMode, minHeightPx } = group
    /** @type {Fields} */
    const moved = {}
    /** @param {string} key */
    const drop = (key) => notes.push(droppedNoteOf(key, `task group ${id}`))
    if (has(siblingIndex) && !isSiblingIndex(siblingIndex)) drop('siblingIndex')
    if (has(showMode) && !SHOW_MODES.includes(/** @type {string} */ (showMode))) drop('showMode')
    else if (has(showMode) && showMode !== DEFAULT_SHOW_MODE) moved['showMode'] = showMode
    if (has(minHeightPx) && !(Number.isInteger(minHeightPx) && Number(minHeightPx) >= 1)) drop('minHeightPx')
    else if (has(minHeightPx)) moved['minHeightPx'] = minHeightPx
    return Object.keys(moved).length === 0 ? [] : [{ taskGroupId: id, ...moved }]
  })
  return { rows, notes }
}

/**
 * The settings with the moved rows after the rows the settings already hold; a row already held wins (JCR-57).
 * @param {Fields} settings
 * @param {readonly Fields[]} movedRows
 * @returns {Fields}
 * @purity pure
 */
function relocatedSettings(settings, movedRows) {
  const kept = without(settings, ['delayDiagnosisSettings'])
  const pins = kept['pinnedTaskGroupIds']
  const pinned = Array.isArray(pins) ? { ...kept, pinnedTaskGroupIds: [...new Set(pins)] } : kept
  const heldRows = Array.isArray(kept['taskGroupDisplaySettings']) ? kept['taskGroupDisplaySettings'] : []
  const heldIds = new Set(heldRows.filter(isFields).map((row) => row['taskGroupId']))
  const addedRows = movedRows.filter((row) => !heldIds.has(row['taskGroupId']))
  if (addedRows.length === 0) return pinned
  return withKeyBefore(pinned, KEYS_AFTER_DISPLAY_SETTINGS, 'taskGroupDisplaySettings', [...heldRows, ...addedRows])
}

// ---- the Delay Diagnosis settings (JCR-58)

/** @param {unknown} settings @returns {Fields | undefined} undefined where GRS read the default @purity pure */
function delayDiagnosisSettingsOf(settings) {
  const held = isFields(settings) ? settings['delayDiagnosisSettings'] : undefined
  if (!isFields(held) || !Number.isInteger(held[OLD_TOLERANCE_KEY])) return undefined
  const tolerance = { workingDays: Math.max(0, Number(held[OLD_TOLERANCE_KEY])), minutes: 0 }
  return Object.fromEntries(Object.entries(held).map(([key, value]) => (key === OLD_TOLERANCE_KEY ? [TOLERANCE_KEY, tolerance] : [key, value])))
}

// Spec: JCR-54
/**
 * Whether the schedule data still has the places of a GRS before the release of GRS JSON 2.0.0. It does not look at the version.
 * Trap: a taskGroupTree of null is a broken file of the published places. Converting the file would flatten the task groups.
 * @param {unknown} document
 * @purity pure
 */
export function isBeforeRelocation(document) {
  const schedule = isFields(document) ? document['scheduleData'] : undefined
  return isFields(schedule) && Array.isArray(schedule['taskGroups']) && !Object.hasOwn(schedule, 'taskGroupTree')
}

// Spec: JCR-54
/**
 * Converts one GRS JSON 2.x document (JCR-54 to JCR-58).
 * @param {unknown} document the result of step JCS-3, or a parsed file with the places before the release
 * @returns {Relocated | RelocationRefused}
 * @purity pure
 */
export function relocateSettingsInSemver2(document) {
  const version = isFields(document) ? document['grsJsonVersion'] : undefined
  if (!isFields(document) || typeof version !== 'string' || !version.startsWith('2.')) {
    return { ok: false, message: 'The file is not a GRS JSON 2.x file: the major version of grsJsonVersion is not 2.' }
  }
  const omission = scheduleImportOmissionOf(document['scheduleData'])
  if (!isFields(omission.scheduleFields) || Object.hasOwn(omission.scheduleFields, 'taskGroupTree')) {
    return { ok: true, doc: { ...document, ...(isFields(omission.scheduleFields) ? { scheduleData: omission.scheduleFields } : {}) }, notes: omission.notes }
  }
  /** @type {Fields} */
  let schedule = omission.scheduleFields
  const settings = document['documentSettings']

  const taskGroups = Array.isArray(schedule['taskGroups']) ? schedule['taskGroups'] : []
  const groups = taskGroups.filter(isFields).filter((group) => has(group['id']))
  const refusal = treeRefusalOf(taskGroups, groups)
  if (refusal !== undefined) return refusal
  const groupsInTreeOrder = walkedFromTop(groups, 'id', 'parentTaskGroupId').map(({ row }) => row)
  const display = displaySettingsOf(groupsInTreeOrder)

  if (taskGroups.length > 0) {
    const taskGroupsKept = taskGroups.map((group) => (isFields(group) ? without(group, MOVED_TASK_GROUP_KEYS) : group))
    schedule = { ...withKeyBefore(schedule, ['taskGroups'], 'taskGroupTree', treeOf(groupsInTreeOrder)), taskGroups: taskGroupsKept }
  }
  const order = Array.isArray(schedule['tasks']) ? tasksInTreeOrder(schedule['tasks']) : undefined
  if (order !== undefined) schedule = { ...schedule, tasks: order.tasks }
  const delayDiagnosisSettings = delayDiagnosisSettingsOf(settings)
  if (!has(schedule['delayDiagnosisSettings']) && delayDiagnosisSettings !== undefined) {
    schedule = withKeyBefore(schedule, KEYS_AFTER_DELAY_DIAGNOSIS, 'delayDiagnosisSettings', delayDiagnosisSettings)
  }

  const relocated = { ...document, scheduleData: schedule }
  const notes = [...omission.notes, ...display.notes, ...(order?.notes ?? [])]
  if (isFields(settings)) return { ok: true, doc: { ...relocated, documentSettings: relocatedSettings(settings, display.rows) }, notes }
  if (has(settings) || display.rows.length === 0) return { ok: true, doc: relocated, notes }
  return { ok: true, doc: withKeyBefore(relocated, ['scheduleData'], 'documentSettings', relocatedSettings({}, display.rows)), notes }
}
