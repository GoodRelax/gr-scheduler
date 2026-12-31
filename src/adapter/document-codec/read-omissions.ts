// File: DocumentCodec: Filters omitted MSPDI children by entity.
// @unit      UF-325  (docs/spec/05-07-design.md, table T-075)
// @component DocumentCodec, layer Adapter (table T-062)
// @purity    pure

import readOmissions from './mspdi-read-omissions.json'
import type { XmlElement } from './mspdi-xml'

const omittedElements = Object.freeze(
  readOmissions.omittedElements.map((row) => Object.freeze({ ...row })),
)

// Spec: IMPS-878
/** @purity pure */
export function withoutOmittedElements(element: XmlElement): XmlElement {
  const omittedElementNames = omittedElements
    .filter(({ entity }) => entity === element.name)
    .map(({ elementName }) => elementName)
  if (omittedElementNames.length === 0) return element
  const children = element.children.filter((child) => !omittedElementNames.includes(child.name))
  return children.length === element.children.length ? element : { ...element, children }
}
