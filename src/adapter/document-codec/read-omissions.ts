// File: DocumentCodec: Filters imported MSPDI children by entity, path and row scope.
// @unit      UF-325  (docs/spec/05-07-design.md, table T-075)
// @component DocumentCodec, layer Adapter (table T-062)
// @purity    pure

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
    if (scope === 'everyRow' || (scope === 'heldRow' && context.isHeldRow)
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
