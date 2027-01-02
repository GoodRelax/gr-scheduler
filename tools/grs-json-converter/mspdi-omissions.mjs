// File: MSPDI omissions: Applies the shared omission rules to legacy GRS JSON.
import { KEPT_GUID_PARENTS, OMITTED_ELEMENTS, OMITTED_ROWS, RETIRED_NOTE_KEYS } from './mspdi-read-omissions.mjs'

/** @typedef {Record<string, unknown>} Fields */

const COST_FIELD_KIND = 0
const MATERIAL_RESOURCE = 0
// Why: the MSPDI reader keeps an element that the drop empties, as the text of an empty element.
const EMPTY_ELEMENT = ''
const ROW_LISTS = /** @type {const} */ ([
  ['Task', 'tasks', 'passthroughTasks'],
  ['Resource', 'resources', 'passthroughResources'],
  ['Assignment', 'assignments', 'passthroughAssignments'],
])

const GUID_NAME = /guid$/i
const KEPT_GUID_PARENT_PATHS = Object.freeze(KEPT_GUID_PARENTS.map(({ entity, elementPath }) => `${entity}/${elementPath}`))

/** @param {{ readonly elementPath: string, readonly rowScope: string }} rule */
/** @purity pure */
function isGuidRule({ elementPath, rowScope }) {
  return rowScope === 'everyRow' && GUID_NAME.test(elementPath)
}

const DROPPED_GUID_PATHS = new Set(OMITTED_ELEMENTS.filter(isGuidRule).map(({ entity, elementPath }) => `${entity}/${elementPath}`))

// Spec: IMPS-2451
// Why: MS Project writes elements that the xsd does not name, so a GUID is known by its name and not by a list of paths.
/** @param {string} parentPath @param {string} name */
/** @purity pure */
function isDroppedGuid(parentPath, name) {
  if (!GUID_NAME.test(name)) return false
  return DROPPED_GUID_PATHS.has(`${parentPath}/${name}`)
    || !KEPT_GUID_PARENT_PATHS.some((kept) => parentPath === kept || parentPath.startsWith(`${kept}/`))
}

/** @param {string} entity */
 /** @purity pure */
function omissionsFor(entity) {
  // Why: scheduleWithoutMsProjectGuids drops the GUIDs, because a GUID goes without a note (JCR-60).
  return Object.freeze(OMITTED_ELEMENTS.filter((rule) => rule.entity === entity && !isGuidRule(rule)).map((rule) => Object.freeze({
    ...rule,
    path: Object.freeze(rule.elementPath.split('/')),
  })))
}

const omissionsByEntity = Object.freeze({
  Project: omissionsFor('Project'),
  Task: omissionsFor('Task'),
  Resource: omissionsFor('Resource'),
  Assignment: omissionsFor('Assignment'),
})

export const OMITTED_TASK_COLUMNS = Object.freeze(omissionsByEntity.Task
  .map((rule) => 'formerColumn' in rule ? rule.formerColumn : undefined)
  .filter((column) => typeof column === 'string'))

const retiredTaskKeys = Object.freeze(RETIRED_NOTE_KEYS.filter(({ entity }) => entity === 'Task').map(({ key }) => key))
const projectCostRule = omissionsByEntity.Project.find(({ rowScope }) => rowScope === 'costFieldOnly')

/** @param {keyof typeof omissionsByEntity} entity @param {string} name @param {boolean} isHeldRow @param {boolean} isNonWorkResource */
/** @purity pure */
export function isWholeMspdiElementOmitted(entity, name, isHeldRow, isNonWorkResource = false) {
  return omissionsByEntity[entity].some(({ elementPath, rowScope, ...rule }) =>
    elementPath === name && !(isNonWorkResource && 'isKeptForNonWorkResource' in rule) && (rowScope === 'everyRow' || (rowScope === 'heldRow' && isHeldRow)))
}

/** @param {string} name */
/** @purity pure */
export function isWholeTaskPassthroughKeyOmitted(name) {
  return retiredTaskKeys.includes(name) || isWholeMspdiElementOmitted('Task', name, true)
}

/** @param {Fields} fields @param {readonly string[]} candidateKeys */
/** @purity pure */
export function fieldOmissionOf(fields, candidateKeys) {
  const omittedKeys = candidateKeys.filter((key) => Object.hasOwn(fields, key))
  if (omittedKeys.length === 0) return { keptFields: fields, omittedKeys }
  const keptFields = { ...fields }
  for (const key of omittedKeys) delete keptFields[key]
  return { keptFields, omittedKeys }
}

/** @param {string} taskFieldPath */
/** @purity pure */
export function taskOmissionNoteOf(taskFieldPath) {
  return `DATA LOSS: The converter dropped Task.${taskFieldPath}`
}

/** @param {unknown} value @returns {value is Fields} */
/** @purity pure */
function isFields(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

/** @param {unknown} value */
/** @purity pure */
function itemsOf(value) {
  return Array.isArray(value) ? value : [value]
}

/** @param {unknown} value */
/** @purity pure */
function integerOf(value) {
  if (typeof value !== 'string' || !/^[+-]?\d+$/.test(value.trim())) return undefined
  const integer = Number(value)
  return Number.isSafeInteger(integer) ? integer : undefined
}

// Spec: IMPS-878, EX-41
/** @param {string} entity @param {unknown} mspdiElement */
/** @purity pure */
export function isOmittedMspdiRow(entity, mspdiElement) {
  return isFields(mspdiElement) && OMITTED_ROWS.some((row) =>
    row.entity === entity && integerOf(mspdiElement[row.elementPath]) === row.value)
}

/** @param {unknown} value */
/** @purity pure */
function isCostDefinition(value) {
  return isFields(value) && integerOf(itemsOf(value.CFType)[0]) === COST_FIELD_KIND
}

/** @param {unknown} value @param {readonly string[]} path @returns {unknown[]} */
/** @purity pure */
function valuesAt(value, path) {
  const [name, ...rest] = path
  if (name === undefined) return itemsOf(value)
  return itemsOf(value).flatMap((item) => isFields(item) ? valuesAt(item[name], rest) : [])
}

/** @param {unknown} value @param {readonly string[]} path @param {(value: unknown, parent: Fields) => unknown} keptValueOf @returns {unknown} */
/** @purity pure */
function withElementOmitted(value, path, keptValueOf) {
  if (Array.isArray(value)) {
    const kept = value.map((item) => withElementOmitted(item, path, keptValueOf) ?? EMPTY_ELEMENT)
    return kept.every((item, index) => item === value[index]) ? value : kept
  }

  const [name, ...descendants] = path
  if (name === undefined || !isFields(value) || !Object.hasOwn(value, name)) return value
  const child = value[name]
  const kept = descendants.length === 0
    ? keptValueOf(child, value)
    : withElementOmitted(child, descendants, keptValueOf) ?? EMPTY_ELEMENT
  if (kept === child) return value
  const remaining = { ...value }
  if (kept === undefined) delete remaining[name]
  else remaining[name] = kept
  return Object.keys(remaining).length === 0 ? undefined : remaining
}

/**
 * @param {unknown} passthrough
 * @param {keyof typeof omissionsByEntity} entity
 * @param {boolean} isHeldRow
 * @param {ReadonlySet<unknown>} costFieldIds
 * @param {boolean} isNonWorkResource
 */
/** @purity pure */
function passthroughWithOmissions(passthrough, entity, isHeldRow, costFieldIds, isNonWorkResource = false) {
  let kept = passthrough
  for (const { path, rowScope, ...rule } of omissionsByEntity[entity]) {
    if (isNonWorkResource && 'isKeptForNonWorkResource' in rule) continue
    if (rowScope === 'everyRow' || (rowScope === 'heldRow' && isHeldRow)) {
      kept = withElementOmitted(kept, path, () => undefined)
    }
    if (rowScope === 'costFieldOnly') {
      kept = withElementOmitted(kept, path, /** @purity pure */ (value, parent) => {
        if (entity === 'Project') return isCostDefinition(parent) ? undefined : value
        const entries = itemsOf(value)
        const retained = entries.filter((entry) => !isFields(entry) || !costFieldIds.has(itemsOf(entry.FieldID)[0]))
        if (retained.length === entries.length) return value
        return retained.length === 0 ? undefined : retained
      })
    }
  }
  return kept
}

/** @param {Fields} row @param {unknown} passthrough */
/** @purity pure */
function rowWithPassthrough(row, passthrough) {
  const grs = isFields(row.grs) ? row.grs : {}
  if (passthrough === grs.passthrough) return row
  const keptGrs = { ...grs }
  if (passthrough === undefined) delete keptGrs.passthrough
  else keptGrs.passthrough = passthrough
  const kept = { ...row }
  if (Object.keys(keptGrs).length === 0) delete kept.grs
  else kept.grs = keptGrs
  return kept
}

// Spec: EX-19, GK-1
/** @param {unknown} passthrough */
/** @purity pure */
function passthroughWithNamespaceNote(passthrough) {
  if (!isFields(passthrough) || !Object.hasOwn(passthrough, 'xmlns')) return passthrough
  const { xmlns, ...kept } = passthrough
  return Object.hasOwn(kept, '#xmlns') ? kept : { ...kept, '#xmlns': xmlns }
}

// Spec: IMPS-878, AT-87, AT-88
/** @param {unknown} resource @returns {resource is Fields} */
/** @purity pure */
function isNonWorkResource(resource) {
  return isFields(resource) && (resource.type === MATERIAL_RESOURCE || resource.isCostResource === true)
}

// Why: the export can send every other assignment back as it came, so such a row keeps its own dates and units.
/** @param {Fields} schedule */
/** @purity pure */
function heldAssignmentsOf(schedule) {
  const taskUids = new Set(itemsOf(schedule.tasks).filter(isFields).map(({ uid }) => uid))
  const resourceUids = new Set(itemsOf(schedule.resources).filter(isFields).map(({ uid }) => uid))
  return new Set(itemsOf(schedule.assignments).filter(isFields).filter(({ taskUid, resourceUid }) =>
    taskUid !== undefined && taskUids.has(taskUid) && resourceUid !== undefined && resourceUids.has(resourceUid)))
}

/** @param {string} entity @param {number} count */
/** @purity pure */
function passthroughOmissionNoteOf(entity, count) {
  return `DATA LOSS: The converter dropped ${entity} MSPDI passthrough values (${count} ${count === 1 ? 'row' : 'rows'})`
}

/** @param {unknown} value @param {string} path @returns {unknown} */
/** @purity pure */
function withoutGuidsAt(value, path) {
  if (Array.isArray(value)) return value.map((item) => withoutGuidsAt(item, path))
  if (!isFields(value)) return value
  const children = Object.entries(value)
  const kept = children.filter(([name]) => !isDroppedGuid(path, name))
  if (kept.length === 0 && children.length > 0) return EMPTY_ELEMENT
  return Object.fromEntries(kept.map(([name, child]) => [name, withoutGuidsAt(child, `${path}/${name}`)]))
}

/** @param {string} path @param {Fields} elements @returns {unknown} */
/** @purity pure */
function withoutGuidsOf(path, elements) {
  const kept = withoutGuidsAt(elements, path)
  return kept === EMPTY_ELEMENT ? undefined : kept
}

// Why: a week day, an exception and a predecessor link stand in a list of their row and hold a passthrough of their own.
/** @param {string} path @param {unknown} row @returns {unknown} */
/** @purity pure */
function heldRowWithoutGuids(path, row) {
  if (!isFields(row)) return row
  const columns = Object.fromEntries(Object.entries(row).map(([name, value]) =>
    [name, Array.isArray(value) ? value.map((item) => heldRowWithoutGuids(`${path}/${name}`, item)) : value]))
  const passthrough = isFields(row.grs) ? row.grs.passthrough : undefined
  return isFields(passthrough) ? rowWithPassthrough(columns, withoutGuidsOf(path, passthrough)) : columns
}

// Why: GRS JSON holds no carried row without a child, so a row that held GUIDs alone goes with the GUIDs.
/** @param {string} entity @param {unknown} row */
/** @purity pure */
function carriedRowsWithoutGuids(entity, row) {
  if (!isFields(row) || !isFields(row.mspdiElement)) return [row]
  const mspdiElement = withoutGuidsOf(entity, row.mspdiElement)
  return mspdiElement === undefined ? [] : [{ ...row, mspdiElement }]
}

// Spec: JCR-60, IMPS-2451
// Why: a GUID can hold the MAC address of the computer that made the file. A person has nothing to do about it, so no note tells it.
/** @param {Fields} schedule */
/** @purity pure */
export function scheduleWithoutMsProjectGuids(schedule) {
  const kept = { ...schedule }
  if (Object.hasOwn(kept, 'project')) kept.project = heldRowWithoutGuids('Project', kept.project)
  for (const [entity, heldListKey, carriedListKey] of [...ROW_LISTS, ['Calendar', 'calendars', 'passthroughCalendars']]) {
    const heldRows = kept[heldListKey]
    if (Array.isArray(heldRows)) kept[heldListKey] = heldRows.map((row) => heldRowWithoutGuids(entity, row))
    const carriedRows = kept[carriedListKey]
    if (!Array.isArray(carriedRows) || carriedRows.length === 0) continue
    const keptRows = carriedRows.flatMap((row) => carriedRowsWithoutGuids(entity, row))
    // Why: GRS JSON holds no empty list.
    if (keptRows.length === 0) delete kept[carriedListKey]
    else kept[carriedListKey] = keptRows
  }
  return kept
}

// Spec: JCR-32, JCR-60, IMPS-878, IMPS-2451
/** @param {Fields} givenSchedule */
/** @purity pure */
export function scheduleWithMspdiOmissions(givenSchedule) {
  const schedule = scheduleWithoutMsProjectGuids(givenSchedule)
  const kept = { ...schedule }
  const notes = []
  const retiredTaskNoteOmissions = []
  if (isFields(schedule.project)) {
    const project = schedule.project
    const passthrough = isFields(project.grs) ? project.grs.passthrough : undefined
    const omitted = passthroughWithOmissions(passthrough, 'Project', true, new Set())
    kept.project = rowWithPassthrough(project, passthroughWithNamespaceNote(omitted))
    if (omitted !== passthrough) notes.push(passthroughOmissionNoteOf('Project', 1))
  }

  const projectGrs = isFields(schedule.project) ? schedule.project.grs : undefined
  const projectPassthrough = isFields(projectGrs) ? projectGrs.passthrough : undefined
  const costFieldIds = new Set(projectCostRule === undefined ? [] :
    valuesAt(projectPassthrough, projectCostRule.path.slice(0, -1))
      .filter(isFields)
      .filter(isCostDefinition)
      .map((definition) => itemsOf(definition.FieldID)[0])
      .filter((id) => typeof id === 'string' && id.trim().length > 0))

  const heldAssignments = heldAssignmentsOf(schedule)
  const nonWorkResourceUids = new Set(itemsOf(schedule.resources).filter(isNonWorkResource).map(({ uid }) => uid))
  for (const [entity, heldListKey, carriedListKey] of ROW_LISTS) {
    let count = 0
    for (const listKey of [heldListKey, carriedListKey]) {
      const rows = schedule[listKey]
      if (!Array.isArray(rows)) continue
      const isCarriedList = listKey === carriedListKey
      const retainedRows = []
      for (const row of rows) {
        if (!isFields(row)) {
          retainedRows.push(row)
          continue
        }
        if (isCarriedList && isOmittedMspdiRow(entity, row.mspdiElement)) {
          count += 1
          continue
        }
        const passthrough = isCarriedList ? row.mspdiElement : isFields(row.grs) ? row.grs.passthrough : undefined
        const isHeldRow = !isCarriedList && (entity !== 'Assignment' || heldAssignments.has(row))
        const isNonWork = entity === 'Assignment' && isHeldRow && nonWorkResourceUids.has(row.resourceUid)
        const retained = passthroughWithOmissions(passthrough, entity, isHeldRow, costFieldIds, isNonWork)
        if (isCarriedList && retained === undefined) {
          retainedRows.push(row)
          continue
        }
        if (retained !== passthrough) count += 1
        if (isCarriedList) {
          retainedRows.push(retained === passthrough ? row : { ...row, mspdiElement: retained })
          continue
        }
        let keptPassthrough = retained
        if (entity === 'Task' && isFields(retained)) {
          const { keptFields, omittedKeys } = fieldOmissionOf(retained, retiredTaskKeys)
          if (omittedKeys.length > 0) {
            for (const key of omittedKeys) retiredTaskNoteOmissions.push({ key, taskUid: row.uid })
            keptPassthrough = Object.keys(keptFields).length === 0 ? undefined : keptFields
          }
        }
        retainedRows.push(rowWithPassthrough(row, keptPassthrough))
      }
      // Why: GRS JSON holds no empty list.
      if (retainedRows.length === 0 && rows.length > 0) delete kept[listKey]
      else kept[listKey] = retainedRows
    }
    if (count > 0) notes.push(passthroughOmissionNoteOf(entity, count))
  }
  return { schedule: kept, notes, retiredTaskNoteOmissions }
}
