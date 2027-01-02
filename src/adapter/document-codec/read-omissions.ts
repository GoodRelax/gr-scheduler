// File: DocumentCodec: Filters imported MSPDI children by entity, path and row scope.
// @unit      UF-325  (docs/spec/05-07-design.md, table T-075)
// @component DocumentCodec, layer Adapter (table T-062)
// @purity    pure

import type { ScheduleData } from '../../entity/document-model/schedule/schedule'
import readOmissions from './mspdi-read-omissions.json'
import { integerColumn, TASKS_ELEMENT, textColumn } from './mspdi-codec'
import type { XmlElement } from './mspdi-xml'

const COST_FIELD_KIND = 0

const OMISSION_SCOPES: ReadonlyMap<string, string> = new Map(
  readOmissions.omittedElements.map(({ entity, elementPath, rowScope }) => [`${entity}/${elementPath}`, rowScope]),
)

const PATHS_KEPT_FOR_NON_WORK_RESOURCE: ReadonlySet<string> = new Set(readOmissions.omittedElements
  .filter((rule) => 'isKeptForNonWorkResource' in rule)
  .map(({ entity, elementPath }) => `${entity}/${elementPath}`))

const GUID_NAME = /guid$/i

const KEPT_GUID_PARENT_PATHS = readOmissions.keptGuidParents.map(({ entity, elementPath }) => `${entity}/${elementPath}`)

// Spec: IMPS-2451
// Why: MS Project writes elements that the xsd does not name, so a GUID is known by its name and not by a list of paths.
/** @purity pure */
function isDroppedGuid(parentPath: string, name: string): boolean {
  if (!GUID_NAME.test(name)) return false
  return OMISSION_SCOPES.get(`${parentPath}/${name}`) === 'everyRow'
    || !KEPT_GUID_PARENT_PATHS.some((kept) => parentPath === kept || parentPath.startsWith(`${kept}/`))
}

/** @purity pure */
function omissionParentPathsOf(paths: Iterable<string>): ReadonlySet<string> {
  const parents = new Set<string>()
  for (const path of paths) {
    let separator = path.indexOf('/')
    while (separator !== -1) {
      parents.add(path.slice(0, separator))
      separator = path.indexOf('/', separator + 1)
    }
  }
  return parents
}

const OMISSION_PARENT_PATHS = omissionParentPathsOf(OMISSION_SCOPES.keys())

const PROJECT_COST_DEFINITION_PATHS = readOmissions.omittedElements
  .filter(({ entity, rowScope }) => entity === 'Project' && rowScope === 'costFieldOnly')
  .map(({ elementPath }) => elementPath.split('/').slice(0, -1))

export interface CostFieldTests {
  readonly isCostDefinition: (element: XmlElement) => boolean
  readonly isCostFieldValue: (element: XmlElement) => boolean
}

/** @purity pure */
export function costDefinitionsFromRoot(root: XmlElement): readonly XmlElement[] {
  return PROJECT_COST_DEFINITION_PATHS.flatMap((path) =>
    path.reduce<readonly XmlElement[]>(
      (parents, name) => parents.flatMap((parent) => parent.children.filter((child) => child.name === name)),
      [root],
    ))
}

// Spec: IMPS-878, EX-41
/** @purity pure */
export function isOmittedRow(entity: string, integerOf: (elementName: string) => number | null): boolean {
  return readOmissions.omittedRows.some((row) => row.entity === entity && integerOf(row.elementPath) === row.value)
}

interface OmissionContext {
  readonly isHeldRow: boolean
  readonly isNonWorkResource: boolean
  readonly isCostOmitted: (parent: XmlElement, child: XmlElement) => boolean
}

/** @purity pure */
function withoutOmissionsAt(element: XmlElement, path: string, context: OmissionContext): XmlElement {
  if (!OMISSION_PARENT_PATHS.has(path)) return element
  const children: XmlElement[] = []
  let isChanged = false
  for (const child of element.children) {
    const childPath = `${path}/${child.name}`
    const isKept = context.isNonWorkResource && PATHS_KEPT_FOR_NON_WORK_RESOURCE.has(childPath)
    const scope = isKept ? undefined : OMISSION_SCOPES.get(childPath)
    if (isDroppedGuid(path, child.name) || scope === 'everyRow' || (scope === 'heldRow' && context.isHeldRow)
      || (scope === 'costFieldOnly' && context.isCostOmitted(element, child))) {
      isChanged = true
      continue
    }
    const kept = withoutOmissionsAt(child, childPath, context)
    if (kept !== child) isChanged = true
    children.push(kept)
  }
  if (!isChanged) return element
  // Why: the indentation around the dropped children is no value of the element.
  return { ...element, children, text: children.length === 0 ? '' : element.text }
}

// Spec: IMPS-878
/** @purity pure */
export function withoutOmittedElements(
  element: XmlElement,
  isHeldRow: boolean,
  costFields: CostFieldTests,
  isNonWorkResource = false,
): XmlElement {
  const isCostOmitted: OmissionContext['isCostOmitted'] = element.name === 'Project'
    ? (parent) => costFields.isCostDefinition(parent)
    : (_parent, child) => costFields.isCostFieldValue(child)
  return withoutOmissionsAt(element, element.name, { isHeldRow, isNonWorkResource, isCostOmitted })
}

// Spec: IMPS-878, EX-52
/** @purity pure */
export function costFieldsOf(definitions: readonly XmlElement[]): CostFieldTests {
  const costFieldIds = new Set<string>()
  const costDefinitions = new Set<XmlElement>()
  for (const definition of definitions) {
    if (integerColumn(definition, 'CFType') !== COST_FIELD_KIND) continue
    costDefinitions.add(definition)
    const fieldId = textColumn(definition, 'FieldID')
    if (fieldId !== null && fieldId.trim().length > 0) costFieldIds.add(fieldId)
  }
  /** @purity pure */
  const isCostFieldValue = (element: XmlElement): boolean => {
    const fieldId = textColumn(element, 'FieldID')
    return fieldId !== null && costFieldIds.has(fieldId)
  }
  return { isCostDefinition: (element) => costDefinitions.has(element), isCostFieldValue }
}

type Elements = CarriedRow['mspdiElement']
type HeldRow = Partial<Pick<NonNullable<ScheduleData['tasks']>[number], 'grs'>>
type CarriedRow = NonNullable<ScheduleData['passthroughTasks']>[number]

const HELD_ENTITY_OF_LIST: ReadonlyMap<string, string> = new Map(
  [['calendars', 'Calendar'], ['tasks', 'Task'], ['resources', 'Resource'], ['assignments', 'Assignment']],
)
const CARRIED_ENTITY_OF_LIST: ReadonlyMap<string, string> = new Map(
  [['passthroughCalendars', 'Calendar'], ['passthroughTasks', 'Task'], ['passthroughResources', 'Resource'], ['passthroughAssignments', 'Assignment']],
)

// Why: an element that the drop empties stays as the text of an empty element, as the MSPDI reader holds it.
/** @purity pure */
function withoutGuidsAt(value: unknown, path: string): unknown {
  if (Array.isArray(value)) return value.map((item) => withoutGuidsAt(item, path))
  if (typeof value !== 'object' || value === null) return value
  const children = Object.entries(value)
  const kept = children.flatMap(/** @purity pure */ ([name, child]): [string, unknown][] => {
    if (isDroppedGuid(path, name)) return []
    return [[name, typeof child === 'object' ? withoutGuidsAt(child, `${path}/${name}`) : child]]
  })
  return kept.length === 0 && children.length > 0 ? '' : Object.fromEntries(kept)
}

/** @purity pure */
function withoutGuidsOf(path: string, elements: Elements): Elements | undefined {
  const kept = withoutGuidsAt(elements, path)
  return kept === '' ? undefined : kept as Elements
}

// Why: a week day, an exception and a predecessor link stand in a list of their row and hold a passthrough of their own.
/** @purity pure */
function columnWithoutGuids(path: string, value: unknown): unknown {
  if (!Array.isArray(value)) return value
  return value.map((item: unknown) => typeof item === 'object' && item !== null ? heldWithoutGuids(path, item) : item)
}

// Why: the schema keeps no empty passthrough and no empty grs, so each goes once a GUID was all it held.
/** @purity pure */
function heldWithoutGuids(path: string, row: HeldRow): HeldRow {
  const { grs, ...others } = row
  const columns = Object.fromEntries(Object.entries(others).map(([name, value]) => [name, columnWithoutGuids(`${path}/${name}`, value)]))
  if (grs?.passthrough === undefined) return grs === undefined ? columns : { ...columns, grs }
  const { passthrough, ...settings } = grs
  const kept = withoutGuidsOf(path, passthrough)
  if (kept !== undefined) return { ...columns, grs: { ...settings, passthrough: kept } }
  return Object.keys(settings).length > 0 ? { ...columns, grs: settings } : columns
}

// Why: GRS JSON holds no carried row without a child, so a row that held GUIDs alone goes with the GUIDs.
/** @purity pure */
function carriedWithoutGuids(entity: string, row: CarriedRow): CarriedRow[] {
  const mspdiElement = withoutGuidsOf(entity, row.mspdiElement)
  return mspdiElement === undefined ? [] : [{ ...row, mspdiElement }]
}

// Spec: IMPS-2451, EX-62
// Why: a GUID can hold the MAC address of the computer that made the file, so both roads in and the road out to MSPDI pass here.
// Trap: the GUIDs that tie a custom field to its choices point at each other, so the manuscript names the parents of those GUIDs as kept.
/** @purity pure */
export function withoutMsProjectGuids(scheduleData: ScheduleData): ScheduleData {
  const entries = Object.entries(scheduleData).flatMap(/** @purity pure */ ([key, value]): [string, unknown][] => {
    if (value === undefined) return []
    if (key === 'project') return [[key, heldWithoutGuids('Project', value as HeldRow)]]
    const heldEntity = HELD_ENTITY_OF_LIST.get(key)
    if (heldEntity !== undefined) return [[key, (value as readonly HeldRow[]).map((row) => heldWithoutGuids(heldEntity, row))]]
    const carriedEntity = CARRIED_ENTITY_OF_LIST.get(key)
    if (carriedEntity === undefined) return [[key, value]]
    const rows = (value as readonly CarriedRow[]).flatMap((row) => carriedWithoutGuids(carriedEntity, row))
    return rows.length === 0 ? [] : [[key, rows]]
  })
  return Object.fromEntries(entries) as unknown as ScheduleData
}

// Spec: EX-52
/** @purity pure */
export function withoutCostFieldValues(elements: readonly XmlElement[]): readonly XmlElement[] {
  const definitions = elements.flatMap((element) => element.name === 'ExtendedAttributes'
    ? element.children.filter((child) => child.name === 'ExtendedAttribute')
    : [])
  const { isCostDefinition, isCostFieldValue } = costFieldsOf(definitions)
  if (!definitions.some(isCostDefinition)) return elements
  return elements.map(
    /** @purity pure */
    (element) => {
      if (element.name === 'ExtendedAttributes') {
        const children = element.children.map((definition) => isCostDefinition(definition)
          ? { ...definition, children: definition.children.filter((child) => child.name !== 'ValueList') }
          : definition)
        return { ...element, children }
      }
      if (![TASKS_ELEMENT, 'Resources', 'Assignments'].includes(element.name)) return element
      const children = element.children.map((row) => ['Task', 'Resource', 'Assignment'].includes(row.name)
        ? { ...row, children: row.children.filter((child) => child.name !== 'ExtendedAttribute' || !isCostFieldValue(child)) }
        : row)
      return { ...element, children }
    },
  )
}
