// File: DocumentCodec, MSPDI half: holds the children GRS does not read as passthrough, and places written children in the partner schema's order.
// @unit      UF-154  (docs/spec/05-07-design.md, table T-075)
// @component DocumentCodec, layer Adapter (table T-062)
// @purity    pure

import type { MspdiElement, MspdiValue, Passthrough } from '../../entity/document-model/schedule/schedule'
import childOrder from './mspdi-child-order.json'
import type { XmlElement } from './mspdi-xml'

interface ParentOrder {
  readonly isAll: boolean
  readonly ranks: ReadonlyMap<string, number>
  readonly pj15Only: ReadonlySet<string>
  readonly repeating: ReadonlySet<string>
}

export const PARENT_ORDERS: ReadonlyMap<string, ParentOrder> = new Map(
  Object.entries(childOrder.parents).map(([path, row]) => [path, {
    isAll: row.all,
    ranks: new Map(row.children.map((name, rank) => [name, rank])),
    pj15Only: new Set(row.pj15Only),
    repeating: new Set(row.repeating),
  }]),
)

export type ParentPath = keyof typeof childOrder.parents

export type HeldValues = Readonly<Record<string, MspdiValue>>

const GRS_NOTE_MARK = '#'

// Spec: EX-17, T-748, GK-1, GK-2, GK-3
export const GRS_NOTE_KEYS = {
  importedNamespace: '#xmlns',
  stopCountedFrom: '#StopCountedFrom',
  importedOutlineNumber: '#ImportedOutlineNumber',
} as const

// Spec: EX-17, EX-18
/** @purity pure */
export function isGrsNoteKey(name: string): boolean {
  return name.startsWith(GRS_NOTE_MARK)
}

const NCNAME =
  /^[A-Z_a-z\u00C0-\u00D6\u00D8-\u00F6\u00F8-\u02FF\u0370-\u037D\u037F-\u1FFF\u200C-\u200D\u2070-\u218F\u2C00-\u2FEF\u3001-\uD7FF\uF900-\uFDCF\uFDF0-\uFFFD\u{10000}-\u{EFFFF}][-.0-9\u00B7\u0300-\u036F\u203F-\u2040A-Z_a-z\u00C0-\u00D6\u00D8-\u00F6\u00F8-\u02FF\u0370-\u037D\u037F-\u1FFF\u200C-\u200D\u2070-\u218F\u2C00-\u2FEF\u3001-\uD7FF\uF900-\uFDCF\uFDF0-\uFFFD\u{10000}-\u{EFFFF}]*$/u

/** @purity pure */
export function isXmlElementName(name: string): boolean {
  return NCNAME.test(name)
}

// Spec: EX-18, RS-15
/** @purity pure */
export function unwritableKeysOf(held: HeldValues, path: string): readonly string[] {
  const found: string[] = []
  for (const [name, value] of Object.entries(held)) {
    if (isGrsNoteKey(name)) continue
    if (!isXmlElementName(name)) {
      found.push(`${path}/${name}`)
      continue
    }
    for (const item of heldItemsOf(value)) found.push(...unwritableKeysOf(item, `${path}/${name}`))
  }
  return found
}

const NOTHING_CONSUMED: ReadonlySet<string> = new Set()

/** @purity pure */
function valueOfChild(child: XmlElement, path: string): MspdiValue {
  return child.children.length === 0 ? child.text : heldOfElement(child, path, NOTHING_CONSUMED)
}

// Spec: MR-3, AT-22
// Why: a leaf the schema does not repeat keeps its first copy (RS-60 counts the rest); an element is never lost.
/** @purity pure */
function heldOfElement(element: XmlElement, path: string, consumed: ReadonlySet<string>): Record<string, MspdiValue> {
  const repeating = PARENT_ORDERS.get(path)?.repeating
  const groups = new Map<string, MspdiValue[]>()
  for (const child of element.children) {
    if (consumed.has(child.name)) continue
    const values = groups.get(child.name) ?? []
    values.push(valueOfChild(child, `${path}/${child.name}`))
    groups.set(child.name, values)
  }
  const held: Record<string, MspdiValue> = {}
  for (const [name, values] of groups) {
    const first = values[0]
    if (first === undefined) continue
    const isArray = repeating?.has(name) === true || (values.length > 1 && typeof first !== 'string')
    held[name] = isArray ? values : first
  }
  return held
}

// Spec: AT-22, FR-021, DF-2, IMPS-878
/** @purity pure */
export function passthroughOf(element: XmlElement, path: string, consumed: readonly string[]): Passthrough | undefined {
  const held = heldOfElement(element, path, new Set(consumed))
  return Object.keys(held).length === 0 ? undefined : held
}

/** @purity pure */
export function mspdiElementOf(element: XmlElement, path: string): MspdiElement | undefined {
  return passthroughOf(element, path, [])
}

/** @purity pure */
function heldItemsOf(value: MspdiValue): readonly HeldValues[] {
  return (Array.isArray(value) ? value : [value]).filter(isHeldValues)
}

// Spec: AT-143, EX-1
/** @purity pure */
export function holdsPj15Only(held: HeldValues, path: string): boolean {
  const marks = PARENT_ORDERS.get(path)?.pj15Only
  for (const [name, value] of Object.entries(held)) {
    if (marks?.has(name) === true) return true
    if (heldItemsOf(value).some((item) => holdsPj15Only(item, `${path}/${name}`))) return true
  }
  return false
}

/** @purity pure */
export function isHeldValues(value: MspdiValue | undefined): value is HeldValues {
  return typeof value === 'object' && !Array.isArray(value)
}

/** @purity pure */
function elementsOfValue(name: string, value: MspdiValue, path: string): XmlElement[] {
  if (typeof value === 'string') return [{ name, text: value, children: [] }]
  if (!isHeldValues(value)) return value.flatMap((item: MspdiValue) => elementsOfValue(name, item, path))
  const at = `${path}/${name}`
  return [{ name, text: '', children: placedChildren(at, elementsOfHeld(value, at), [], 'siblings') }]
}

const ORIGINAL_WORK_AND_COST: ReadonlySet<string> = new Set([
  'Work', 'RegularWork', 'OvertimeWork', 'ActualWork', 'ActualOvertimeWork',
  'ActualWorkProtected', 'ActualOvertimeWorkProtected', 'RemainingWork',
  'RemainingOvertimeWork', 'WorkVariance', 'BudgetWork',
  'Cost', 'OvertimeCost', 'ActualCost', 'ActualOvertimeCost', 'RemainingCost',
  'RemainingOvertimeCost', 'FixedCost', 'FixedCostAccrual', 'CostVariance',
  'BudgetCost', 'ACWP', 'BCWS', 'BCWP', 'CV', 'SV', 'VAC',
  'StandardRate', 'OvertimeRate', 'CostPerUse', 'Rates', 'TimephasedData',
])

const WORK_AND_COST_PARENTS: ReadonlySet<string> = new Set([
  'Project/Tasks/Task',
  'Project/Tasks/Task/Baseline',
  'Project/Resources/Resource',
  'Project/Resources/Resource/Baseline',
  'Project/Assignments/Assignment',
  'Project/Assignments/Assignment/Baseline',
])

// Spec: IMPS-878, EX-3, EX-35, EX-37, EX-40, EX-42, EX-43, EX-52
/** @purity pure */
function canCarryChild(path: string, name: string): boolean {
  if (isGrsNoteKey(name) || !isXmlElementName(name)) return false
  if (!WORK_AND_COST_PARENTS.has(path)) return true
  return !ORIGINAL_WORK_AND_COST.has(name)
}

/** @purity pure */
function elementsOfHeld(held: HeldValues, path: string): XmlElement[] {
  return Object.entries(held)
    .filter(([name]) => canCarryChild(path, name))
    .flatMap(([name, value]) => elementsOfValue(name, value, path))
}

// Spec: EX-10
/** @purity pure */
export function writtenMspdiElement(name: string, element: MspdiElement, path: string): XmlElement {
  return { name, text: '', children: placedChildren(path, elementsOfHeld(element, path), [], 'siblings') }
}

export interface PlacedChild {
  readonly element: XmlElement
}

const PROJECT_PATH = 'Project'

// Spec: DF-2, DF-3, FR-021, IMPS-878
// Why: a list the project consumes is read as rows, so a child of it that is no row is carried by the project (DF-3).
/** @purity pure */
export function projectPassthroughOf(root: XmlElement, consumed: readonly string[]): Passthrough | undefined {
  const strays: Record<string, Passthrough> = {}
  for (const name of consumed) {
    const path = `${PROJECT_PATH}/${name}`
    const rows = [...PARENT_ORDERS.get(path)?.ranks.keys() ?? []]
    const list = root.children.find((child) => child.name === name)
    const held = list === undefined || rows.length !== 1 ? undefined : passthroughOf(list, path, rows)
    if (held !== undefined) strays[name] = held
  }
  const carried = passthroughOf(root, PROJECT_PATH, consumed)
  return Object.keys(strays).length === 0 ? carried : { ...carried, ...strays }
}

export interface WrittenLists {
  readonly collections: readonly PlacedChild[]
  readonly rest: Passthrough | undefined
}

// Spec: DF-2, DF-3, EX-10, FR-021
// Why: a stray has no row to follow, so it goes after the rows; NR-6 leaves the order of different names open.
/** @purity pure */
export function writtenLists(
  lists: readonly (readonly [string, readonly XmlElement[]])[],
  carried: Passthrough | undefined,
): WrittenLists {
  const kept = carried ?? {}
  const collections: PlacedChild[] = []
  for (const [name, rows] of lists) {
    const strays = kept[name]
    const children = isHeldValues(strays)
      ? writtenChildren(`${PROJECT_PATH}/${name}`, rows.map((element) => ({ element })), strays)
      : rows
    if (children.length > 0) collections.push({ element: { name, text: '', children } })
  }
  const rest = Object.fromEntries(Object.entries(kept)
    .filter(([name, value]) => !(lists.some(([list]) => list === name) && isHeldValues(value))))
  return { collections, rest: Object.keys(rest).length === 0 ? undefined : rest }
}

// Why: a row GRS holds keeps no place between a carried leaf, a carried element and the children it writes, so
// under such a row an undeclared child is placed among the carried siblings of its own kind (EX-10).
type ChildAnchors = 'kind' | 'siblings'

// Spec: EX-10, IMPS-878, MR-3, FR-021
/** @purity pure */
export function writtenChildren(
  path: string,
  named: readonly PlacedChild[],
  passthrough: Passthrough | undefined,
): readonly XmlElement[] {
  const repeating = PARENT_ORDERS.get(path)?.repeating
  const single = new Set(named.map((one) => one.element.name).filter((name) => repeating?.has(name) !== true))
  const held = passthrough === undefined ? [] : elementsOfHeld(passthrough, path)
  // Why: the reader takes the first of two of a name, so one stands; a written element keeps the carried one's other children.
  const takenIn = (one: XmlElement, carried = passthrough?.[one.name]): XmlElement =>
    (one.children.length === 0 || !single.has(one.name) || !isHeldValues(carried)
      ? one
      : { ...one, children: writtenChildren(`${path}/${one.name}`, one.children.map((element) => ({ element })), carried) })
  const kept = held.filter((one) => !single.has(one.name))
  return placedChildren(path, kept, named.map((one) => takenIn(one.element)), 'kind')
}

// Spec: EX-10
/** @purity pure */
function placedChildren(
  path: string,
  held: readonly XmlElement[],
  written: readonly XmlElement[],
  anchors: ChildAnchors,
): readonly XmlElement[] {
  const order = PARENT_ORDERS.get(path)
  // Why: an xsd:all parent takes any order and a parent the table lacks names none: both keep arrival order.
  if (order === undefined || order.isAll) return [...held, ...written]
  return inSchemaOrder(order.ranks, held, written, anchors)
}

interface RankedChild {
  readonly element: XmlElement
  readonly rank: number
  readonly isWritten: boolean
  readonly arrival: number
}

// Spec: EX-10
/** @purity pure */
function inSchemaOrder(
  ranks: ReadonlyMap<string, number>,
  held: readonly XmlElement[],
  written: readonly XmlElement[],
  anchors: ChildAnchors,
): readonly XmlElement[] {
  const declared: RankedChild[] = []
  const rankOf = (element: XmlElement): number => ranks.get(element.name) ?? ranks.size
  held.forEach(/** @purity non-pure */ (element, arrival) => {
    if (ranks.has(element.name)) declared.push({ element, rank: rankOf(element), isWritten: false, arrival })
  })
  written.forEach(/** @purity non-pure */ (element, arrival) => {
    declared.push({ element, rank: rankOf(element), isWritten: true, arrival })
  })
  // Why: at one rank the carried come first (MR-4: a held summary-task dependency before GRS's own;
  // a written slope value follows the carried ones of its name).
  declared.sort((a, b) => a.rank - b.rank
    || Number(a.isWritten) - Number(b.isWritten) || a.arrival - b.arrival)
  const undeclared = undeclaredByNeighbor(ranks, held, anchors)
  const ordered: XmlElement[] = []
  for (const one of declared) {
    ordered.push(...undeclared.before.get(one.element) ?? [], one.element)
    ordered.push(...undeclared.after.get(one.element) ?? [])
  }
  return [...ordered, ...undeclared.unanchored]
}

interface UndeclaredPlaces {
  readonly after: ReadonlyMap<XmlElement, readonly XmlElement[]>
  readonly before: ReadonlyMap<XmlElement, readonly XmlElement[]>
  readonly unanchored: readonly XmlElement[]
}

// Spec: EX-10
/** @purity pure */
function undeclaredByNeighbor(
  ranks: ReadonlyMap<string, number>,
  held: readonly XmlElement[],
  anchors: ChildAnchors,
): UndeclaredPlaces {
  if (anchors === 'siblings') return placesByNeighbor(ranks, held)
  const isLeaf = (element: XmlElement): boolean => element.children.length === 0
  const byLeaves = placesByNeighbor(ranks, held.filter(isLeaf))
  const byElements = placesByNeighbor(ranks, held.filter((element) => !isLeaf(element)))
  return mergedInArrival(held, [byLeaves, byElements])
}

/** @purity pure */
function mergedInArrival(held: readonly XmlElement[], places: readonly UndeclaredPlaces[]): UndeclaredPlaces {
  const arrival = new Map(held.map((element, at) => [element, at]))
  const inArrival = (list: readonly XmlElement[]): readonly XmlElement[] =>
    [...list].sort((a, b) => (arrival.get(a) ?? 0) - (arrival.get(b) ?? 0))
  /** @purity pure */
  const joined = (side: 'after' | 'before'): ReadonlyMap<XmlElement, readonly XmlElement[]> => {
    const lists = new Map<XmlElement, XmlElement[]>()
    for (const one of places) {
      for (const [anchor, list] of one[side]) lists.set(anchor, [...lists.get(anchor) ?? [], ...list])
    }
    return new Map([...lists].map(([anchor, list]): [XmlElement, readonly XmlElement[]] => [anchor, inArrival(list)]))
  }
  const unanchored = inArrival(places.flatMap((one) => one.unanchored))
  return { after: joined('after'), before: joined('before'), unanchored }
}

// Why: a child neither schema declares has no rank, so it rides with the declared child before it, or
// with the one after it when it came first; with no declared neighbor at all it goes last.
/** @purity pure */
function placesByNeighbor(
  ranks: ReadonlyMap<string, number>,
  held: readonly XmlElement[],
): UndeclaredPlaces {
  const after = new Map<XmlElement, XmlElement[]>()
  const before = new Map<XmlElement, XmlElement[]>()
  let leading: XmlElement[] = []
  let anchor: XmlElement | null = null
  for (const element of held) {
    if (ranks.has(element.name)) {
      if (anchor === null && leading.length > 0) before.set(element, leading)
      leading = []
      anchor = element
    } else if (anchor === null) {
      leading.push(element)
    } else {
      after.set(anchor, [...after.get(anchor) ?? [], element])
    }
  }
  return { after, before, unanchored: leading }
}
