// File: DocumentCodec, MSPDI half: converts between XML text and the element tree.
// @unit      UF-153  (docs/spec/05-07-design.md, table T-075)
// @component DocumentCodec, layer Adapter (table T-062)
// @purity    pure

export interface MspdiFault {
  readonly at: string
  readonly what: string
}

// Spec: IMPS-2022, IMPS-2108, MR-4
// Why: a file not closed as XML or whose root is not Project is told by RS-96, a value no schedule can be computed from by RS-109;
// strayProjectSummary refuses a row of a readable file (MR-4), which has no row of its own in table T-233.
export type MspdiRefusalReason =
  | 'notConformingToSchema'
  | 'strayProjectSummary'
  | 'unusableScheduleValue'
  | 'duplicateTaskUid'
  | 'missingParentTask'
  | 'predecessorCycle'

// Why: element is the last two steps of the path, as RS-109 names it; value is the text as the file holds it.
export interface UnusableMspdiValue {
  readonly element: string
  readonly value: string
}

const WHOLE_NUMBER = /^[+-]?\d+$/

/** @purity pure */
function wholeWithin(...bands: readonly (readonly [number, number])[]): (text: string) => boolean {
  return (text) => WHOLE_NUMBER.test(text.trim()) && bands.some(([low, high]) => Number(text) >= low && Number(text) <= high)
}

/** @purity pure */
function isTruthText(text: string): boolean {
  return ['0', '1', 'true', 'false'].includes(text.trim())
}

const EXCEPTION_TYPE = 'Exception/Type'
const EXCEPTION_PERIOD = 'Exception/Period'
const DAILY_EXCEPTION = 1

// Spec: IMPS-2108, AT-46, AT-48, AT-73, AT-74, AT-81, AT-82, AT-204
// Why: the sets are those of mspdi_pj12.xsd, so DayType 0 and LagFormat 53, which no column takes, are carried and not refused.
const SCHEDULE_VALUES: ReadonlyMap<string, (text: string) => boolean> = new Map([
  ['PredecessorLink/Type', wholeWithin([0, 3])],
  ['PredecessorLink/LagFormat', wholeWithin([3, 12], [19, 20], [35, 44], [51, 53])],
  ['WeekDay/DayType', wholeWithin([0, 7])],
  ['WeekDay/DayWorking', isTruthText],
  ['Exception/DayWorking', isTruthText],
  [EXCEPTION_TYPE, wholeWithin([1, 9])],
  [EXCEPTION_PERIOD, wholeWithin([-Infinity, Infinity])],
])

/** @purity pure */
function stepOf(parent: XmlElement, child: XmlElement): string {
  return `${parent.name}/${child.name}`
}

// Spec: IMPS-2108, AT-82
// Why: only a daily exception reads its period, to tell a single run from a repeated one.
/** @purity pure */
function isPeriodOfDailyBelowOne(exception: XmlElement, step: string, text: string): boolean {
  if (step !== EXCEPTION_PERIOD || Number(text) >= 1) return false
  const type = exception.children.find((one) => stepOf(exception, one) === EXCEPTION_TYPE)
  return type !== undefined && Number(type.text) === DAILY_EXCEPTION
}

// Why: only the first child of a name is judged, since the reader takes that one (MR-3 drops the rest); an empty one reads as an absent one.
/** @purity pure */
function unusableChildOf(element: XmlElement): UnusableMspdiValue | null {
  const seen = new Set<string>()
  for (const child of element.children) {
    const step = stepOf(element, child)
    const isSound = SCHEDULE_VALUES.get(step)
    if (isSound === undefined || seen.has(step) || child.children.length > 0) continue
    seen.add(step)
    if (child.text.trim() === '') continue
    if (!isSound(child.text) || isPeriodOfDailyBelowOne(element, step, child.text)) return { element: step, value: child.text }
  }
  return null
}

export interface PlacedElement {
  readonly element: XmlElement
  readonly path: string
}

// Why: a stack, not recursion, so a deeply nested file cannot overflow; the last child is pushed first to keep the order of the file.
/** @purity pure */
export function* parentsInFileOrder(root: XmlElement): Generator<PlacedElement> {
  const pending: PlacedElement[] = [{ element: root, path: root.name }]
  for (let one = pending.pop(); one !== undefined; one = pending.pop()) {
    yield one
    const nested = one.element.children.filter((child) => child.children.length > 0)
    for (const child of nested.reverse()) pending.push({ element: child, path: `${one.path}/${child.name}` })
  }
}

// Spec: IMPS-2108
/** @purity pure */
export function firstUnusableScheduleValue(root: XmlElement): UnusableMspdiValue | null {
  for (const { element } of parentsInFileOrder(root)) {
    const found = unusableChildOf(element)
    if (found !== null) return found
  }
  return null
}

export interface XmlElement {
  readonly name: string
  // Trap: meaningful only when children is empty; whitespace between child elements is layout.
  readonly text: string
  readonly children: readonly XmlElement[]
}

interface OpenElement {
  readonly name: string
  readonly texts: string[]
  readonly children: XmlElement[]
}

// Why: rootNamespace is the URI the root's own start tag binds to the root's prefix; null when it binds none (EX-15).
type XmlReading =
  | { readonly ok: true; readonly root: XmlElement; readonly rootNamespace: string | null }
  | { readonly ok: false; readonly fault: MspdiFault }

const NAME_START = /[A-Za-z_:]/
const NAME_REST = /[A-Za-z0-9._:\-]/

/** @purity pure */
export function mspdiFault(at: string, what: string): MspdiFault {
  return { at, what }
}

const NAMED_REFERENCES: Readonly<Record<string, string>> = {
  lt: '<', gt: '>', amp: '&', quot: '"', apos: "'",
}

/** @purity pure */
function decodedText(raw: string): string | null {
  if (!raw.includes('&')) return raw
  let out = ''
  let foundAt = 0
  while (foundAt < raw.length) {
    const amp = raw.indexOf('&', foundAt)
    if (amp < 0) {
      out += raw.slice(foundAt)
      break
    }
    out += raw.slice(foundAt, amp)
    const end = raw.indexOf(';', amp)
    if (end < 0) return null
    const body = raw.slice(amp + 1, end)
    if (body.startsWith('#x') || body.startsWith('#X')) {
      const code = Number.parseInt(body.slice(2), 16)
      if (!Number.isFinite(code) || body.length < 3) return null
      out += String.fromCodePoint(code)
    } else if (body.startsWith('#')) {
      const code = Number.parseInt(body.slice(1), 10)
      if (!Number.isFinite(code) || body.length < 2) return null
      out += String.fromCodePoint(code)
    } else {
      const named = NAMED_REFERENCES[body]
      if (named === undefined) return null
      out += named
    }
    foundAt = end + 1
  }
  return out
}

// Why: an explicit stack, since nothing bounds nesting before validation and recursion would overflow.
// Spec: FR-023, IMPS-929, MR-2
/** @purity pure */
export function readXml(text: string): XmlReading {
  const stack: OpenElement[] = []
  let root: XmlElement | null = null
  let rootNamespace: string | null = null
  let foundAt = 0
  const where = (): string => pathOf(stack, stack.length)

  while (foundAt < text.length) {
    const open = text.indexOf('<', foundAt)
    if (open < 0) {
      if (text.slice(foundAt).trim() !== '') {
        return { ok: false, fault: mspdiFault(where(), 'character data outside the root element') }
      }
      break
    }
    if (open > foundAt) {
      const between = readTextBetween(text.slice(foundAt, open), stack)
      if (!between.ok) return { ok: false, fault: between.fault }
      if (between.text !== null) stack[stack.length - 1]?.texts.push(between.text)
    }
    foundAt = open

    const skipped = readNonElementMarkup(text, foundAt, stack)
    if (skipped !== null) {
      if (!skipped.ok) return { ok: false, fault: skipped.fault }
      if (skipped.cdata !== null) stack[stack.length - 1]?.texts.push(skipped.cdata)
      foundAt = skipped.after
      continue
    }
    let built: XmlElement | null = null
    if (text.startsWith('</', foundAt)) {
      const closed = readEndTag(text, foundAt, stack)
      if (!closed.ok) return { ok: false, fault: closed.fault }
      stack.pop()
      built = closed.built
      foundAt = closed.after
    } else {
      const started = readStartTag(text, foundAt, where())
      if (!started.ok) return { ok: false, fault: started.fault }
      if (root !== null && stack.length === 0) return { ok: false, fault: mspdiFault('', 'a second root element') }
      if (stack.length === 0) rootNamespace = started.namespace
      if (started.isEmpty) built = { name: started.name, text: '', children: [] }
      else stack.push({ name: started.name, texts: [], children: [] })
      foundAt = started.after
    }
    if (built === null) continue
    const parent = stack[stack.length - 1]
    if (parent === undefined) root = built
    else parent.children.push(built)
  }

  if (stack.length > 0) return { ok: false, fault: mspdiFault(where(), 'an element that was never closed') }
  if (root === null) return { ok: false, fault: mspdiFault('', 'no element at all') }
  return { ok: true, root, rootNamespace }
}

type TextReading =
  | { readonly ok: true; readonly text: string | null }
  | { readonly ok: false; readonly fault: MspdiFault }

// Why: outside the root element only white space may stand between tags; inside it the text is decoded for the open
// element (null: nothing to keep).
// Spec: FR-023
/** @purity pure */
function readTextBetween(raw: string, stack: readonly OpenElement[]): TextReading {
  if (stack[stack.length - 1] === undefined) {
    return raw.trim() === '' ? { ok: true, text: null } : { ok: false, fault: mspdiFault('', 'character data outside the root element') }
  }
  const decoded = decodedText(raw)
  if (decoded === null) return { ok: false, fault: mspdiFault(pathOf(stack, stack.length), 'an entity reference this reader does not define') }
  return { ok: true, text: decoded }
}

type MarkupReading =
  | { readonly ok: true; readonly after: number; readonly cdata: string | null }
  | { readonly ok: false; readonly fault: MspdiFault }

// Why: a comment, a CDATA section, a DOCTYPE or a processing instruction builds no element; null for a tag.
// Spec: FR-023
/** @purity pure */
function readNonElementMarkup(text: string, from: number, stack: readonly OpenElement[]): MarkupReading | null {
  if (text.startsWith('<!--', from)) {
    const end = text.indexOf('-->', from + 4)
    if (end < 0) return { ok: false, fault: mspdiFault(pathOf(stack, stack.length), 'an unterminated comment') }
    return { ok: true, after: end + 3, cdata: null }
  }
  if (text.startsWith('<![CDATA[', from)) {
    const end = text.indexOf(']]>', from + 9)
    if (end < 0) return { ok: false, fault: mspdiFault(pathOf(stack, stack.length), 'an unterminated CDATA section') }
    if (stack[stack.length - 1] === undefined) {
      return { ok: false, fault: mspdiFault('', 'a CDATA section outside the root element') }
    }
    return { ok: true, after: end + 3, cdata: text.slice(from + 9, end) }
  }
  if (text.startsWith('<!DOCTYPE', from)) {
    return {
      ok: false,
      fault: mspdiFault('', 'a DOCTYPE declaration (FR-023 disables external entities, MUST)'),
    }
  }
  if (text.startsWith('<?', from)) {
    const end = text.indexOf('?>', from + 2)
    if (end < 0) return { ok: false, fault: mspdiFault(pathOf(stack, stack.length), 'an unterminated processing instruction') }
    return { ok: true, after: end + 2, cdata: null }
  }
  return null
}

/** @purity pure */
function pathOf(stack: readonly OpenElement[], depth: number): string {
  return depth <= 0 ? '' : '/' + stack.slice(0, depth).map((frame) => frame.name).join('/')
}

type EndTagReading =
  | { readonly ok: true; readonly built: XmlElement; readonly after: number }
  | { readonly ok: false; readonly fault: MspdiFault }

// Why: reads the end tag against the open element on top without popping it; the caller pops.
/** @purity pure */
function readEndTag(text: string, from: number, stack: readonly OpenElement[]): EndTagReading {
  const end = text.indexOf('>', from + 2)
  if (end < 0) return { ok: false, fault: mspdiFault(pathOf(stack, stack.length), 'an unterminated end tag') }
  const name = text.slice(from + 2, end).trim()
  const frame = stack[stack.length - 1]
  if (frame === undefined) {
    return { ok: false, fault: mspdiFault('', `an end tag </${name}> with no start tag`) }
  }
  if (localName(name) !== frame.name) {
    const above = pathOf(stack, stack.length - 1)
    return { ok: false, fault: mspdiFault(above, `an end tag </${name}> closing <${frame.name}>`) }
  }
  return { ok: true, built: { name: frame.name, text: frame.texts.join(''), children: frame.children }, after: end + 1 }
}

type StartTagReading =
  | {
      readonly ok: true
      readonly name: string
      readonly isEmpty: boolean
      readonly after: number
      // Why: only the declarations on this tag, which is all the root has (EX-15).
      readonly namespace: string | null
    }
  | { readonly ok: false; readonly fault: MspdiFault }

type AttributeReading =
  | { readonly ok: true; readonly name: string; readonly value: string; readonly after: number }
  | { readonly ok: false; readonly fault: MspdiFault }

/** @purity pure */
function readStartTag(text: string, from: number, path: string): StartTagReading {
  let foundAt = from + 1
  const first = text[foundAt]
  if (first === undefined || !NAME_START.test(first)) {
    return { ok: false, fault: mspdiFault(path, 'a `<` that does not start an element name') }
  }
  let end = foundAt + 1
  while (end < text.length) {
    const character = text[end]
    if (character === undefined || !NAME_REST.test(character)) break
    end += 1
  }
  const qualified = text.slice(foundAt, end)
  const name = localName(qualified)
  const declared = new Map<string, string>()
  const namespace = (): string | null => declared.get(prefixOf(qualified)) ?? null
  foundAt = end

  for (;;) {
    foundAt = afterSpace(text, foundAt)
    if (text.startsWith('/>', foundAt)) return { ok: true, name, isEmpty: true, after: foundAt + 2, namespace: namespace() }
    if (text.startsWith('>', foundAt)) return { ok: true, name, isEmpty: false, after: foundAt + 1, namespace: namespace() }
    const attribute = readAttribute(text, foundAt, path, name)
    if (!attribute.ok) return attribute
    declared.set(attribute.name === 'xmlns' ? '' : attribute.name.slice('xmlns:'.length), attribute.value)
    foundAt = attribute.after
  }
}

// Why: only namespace declarations are read; any other attribute is refused, since the XSD declares no
// attribute and carry has no room for one; it would vanish on write.
/** @purity pure */
function readAttribute(text: string, from: number, path: string, element: string): AttributeReading {
  let foundAt = from
  while (foundAt < text.length && NAME_REST.test(text[foundAt] ?? '')) foundAt += 1
  const attributeName = text.slice(from, foundAt)
  if (attributeName === '') {
    return { ok: false, fault: mspdiFault(path, `an unterminated start tag <${element}>`) }
  }
  foundAt = afterSpace(text, foundAt)
  if (text[foundAt] !== '=') {
    return { ok: false, fault: mspdiFault(path, `an attribute ${attributeName} with no value`) }
  }
  foundAt += 1
  foundAt = afterSpace(text, foundAt)
  const quote = text[foundAt]
  if (quote !== '"' && quote !== "'") {
    return { ok: false, fault: mspdiFault(path, `an unquoted attribute ${attributeName}`) }
  }
  const close = text.indexOf(quote, foundAt + 1)
  if (close < 0) {
    return { ok: false, fault: mspdiFault(path, `an unterminated attribute ${attributeName}`) }
  }
  if (attributeName !== 'xmlns' && !attributeName.startsWith('xmlns:')) {
    return {
      ok: false,
      fault: mspdiFault(path, `the attribute ${attributeName}, which the official schema does not declare`),
    }
  }
  const raw = text.slice(foundAt + 1, close)
  return { ok: true, name: attributeName, value: decodedText(raw) ?? raw, after: close + 1 }
}

/** @purity pure */
function afterSpace(text: string, from: number): number {
  let foundAt = from
  while (foundAt < text.length && /\s/.test(text[foundAt] ?? '')) foundAt += 1
  return foundAt
}

/** @purity pure */
function prefixOf(qualified: string): string {
  const colon = qualified.lastIndexOf(':')
  return colon < 0 ? '' : qualified.slice(0, colon)
}

/** @purity pure */
function localName(qualified: string): string {
  const colon = qualified.lastIndexOf(':')
  return colon < 0 ? qualified : qualified.slice(colon + 1)
}

/** @purity pure */
function escapedText(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

// Why: a parser turns raw tab and line breaks in an attribute into spaces, so they are written as references.
/** @purity pure */
function escapedAttribute(value: string): string {
  return escapedText(value).replace(/"/g, '&quot;').replace(/\t/g, '&#9;').replace(/\n/g, '&#10;').replace(/\r/g, '&#13;')
}

// Spec: EX-20
// Why: the XML 1.0 Char production; with the u flag a lone surrogate is one code point outside it, a pair one inside.
const NOT_XML_CHARS = /[^\t\n\r\u0020-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/gu

/** @purity pure */
function xmlCharsOf(value: string): string {
  return value.replace(NOT_XML_CHARS, '')
}

export interface WrittenXml {
  readonly text: string
  readonly strippedAt: readonly string[]
}

// Why: a name repeated among its siblings carries its 1-based place, as the import notices write it; one pass per parent.
/** @purity pure */
function childStepsOf(children: readonly XmlElement[]): readonly string[] {
  const counts = new Map<string, number>()
  for (const child of children) counts.set(child.name, (counts.get(child.name) ?? 0) + 1)
  const seen = new Map<string, number>()
  return children.map(/** @purity semi-pure-mutable */ (child) => {
    const place = (seen.get(child.name) ?? 0) + 1
    seen.set(child.name, place)
    return (counts.get(child.name) ?? 0) < 2 ? child.name : `${child.name}[${place}]`
  })
}

// Spec: CN-5, EX-20
// Why: a char XML cannot hold is left out of the file and its field reported by path, so the file always parses.
/** @purity pure */
export function writtenXml(root: XmlElement, namespace: string): WrittenXml {
  const parts: string[] = ['<?xml version="1.0" encoding="UTF-8"?>\n']
  const rootNamespace = xmlCharsOf(namespace)
  const strippedAt: string[] = rootNamespace === namespace ? [] : [`/${root.name}/@xmlns`]
  type Step = { readonly element: XmlElement; readonly depth: number; readonly isClose: boolean; readonly path: string }
  const steps: Step[] = [{ element: root, depth: 0, isClose: false, path: `/${root.name}` }]
  while (steps.length > 0) {
    const step = steps.pop()
    if (step === undefined) break
    const pad = '  '.repeat(step.depth)
    if (step.isClose) {
      parts.push(`${pad}</${step.element.name}>\n`)
      continue
    }
    const attributes = step.depth === 0 ? ` xmlns="${escapedAttribute(rootNamespace)}"` : ''
    if (step.element.children.length === 0) {
      const text = xmlCharsOf(step.element.text)
      if (text !== step.element.text) strippedAt.push(step.path)
      parts.push(`${pad}<${step.element.name}${attributes}>`)
      parts.push(escapedText(text))
      parts.push(`</${step.element.name}>\n`)
      continue
    }
    parts.push(`${pad}<${step.element.name}${attributes}>\n`)
    steps.push({ ...step, isClose: true })
    const children = step.element.children
    const childSteps = childStepsOf(children)
    for (let index = children.length - 1; index >= 0; index -= 1) {
      const child = children[index]
      if (child === undefined) continue
      steps.push({ element: child, depth: step.depth + 1, isClose: false, path: `${step.path}/${childSteps[index] ?? child.name}` })
    }
  }
  return { text: parts.join(''), strippedAt }
}
