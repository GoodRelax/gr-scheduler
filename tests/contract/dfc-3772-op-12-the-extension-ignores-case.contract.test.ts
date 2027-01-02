// File: dfc-3772-op-12-the-extension-ignores-case.contract.test: DFC-3772 spec-only tests: OP-12 compares the extension without regard to case, and still needs the whole T-024 pair.

import { describe, expect, it } from 'vitest'

import { formatFromFile } from '../../src/adapter/document-codec/document-codec'

const JSON_TEXT = '{ "schemaVersion": "1" }'
const XML_TEXT = '<?xml version="1.0" encoding="UTF-8"?><Project/>'
const HTML_TEXT = '<!doctype html><html><head></head><body></body></html>'

// Spec: OP-12, T-024, IO-1, IO-2, IO-7
describe('OP-12 the extension is compared without regard to upper and lower case', () => {
  it('OP-12 / IO-2: plan.JSON with a leading { is read as the same format as plan.json', () => {
    const lower = formatFromFile('plan.json', JSON_TEXT)
    const upper = formatFromFile('plan.JSON', JSON_TEXT)
    expect(lower.ok, 'precondition: plan.json is not read').toBe(true)
    expect(upper.ok, 'OP-12: plan.JSON is refused for the case of its extension').toBe(true)
    if (lower.ok && upper.ok) expect(upper.format).toBe(lower.format)
  })

  it('OP-12 / IO-2: plan.Json (mixed case) with a leading { is read as the same format as plan.json', () => {
    const lower = formatFromFile('plan.json', JSON_TEXT)
    const mixed = formatFromFile('plan.Json', JSON_TEXT)
    expect(mixed.ok, 'OP-12: plan.Json is refused for the case of its extension').toBe(true)
    if (lower.ok && mixed.ok) expect(mixed.format).toBe(lower.format)
  })

  it('OP-12 / IO-2: a BOM before { is dropped first, so plan.JSON with a BOM is still read', () => {
    const lower = formatFromFile('plan.json', JSON_TEXT)
    const reading = formatFromFile('plan.JSON', '\uFEFF' + JSON_TEXT)
    expect(reading.ok, 'OP-12: the BOM was not dropped before the first character was looked at').toBe(true)
    if (lower.ok && reading.ok) expect(reading.format).toBe(lower.format)
  })

  it('OP-12 / IO-1: plan.XML with a leading <?xml is read as MSPDI', () => {
    const lower = formatFromFile('plan.xml', XML_TEXT)
    const upper = formatFromFile('plan.XML', XML_TEXT)
    expect(upper.ok, 'OP-12: plan.XML is refused for the case of its extension').toBe(true)
    if (upper.ok) expect(upper.format).toBe('mspdi')
    if (lower.ok && upper.ok) expect(upper.format).toBe(lower.format)
  })

  it('OP-12 / IO-7: plan.HTML with a leading <!doctype is read, and not as MSPDI', () => {
    const lower = formatFromFile('plan.html', HTML_TEXT)
    const upper = formatFromFile('plan.HTML', HTML_TEXT)
    expect(upper.ok, 'OP-12: plan.HTML is refused for the case of its extension').toBe(true)
    if (upper.ok) expect(upper.format).not.toBe('mspdi')
    if (lower.ok && upper.ok) expect(upper.format).toBe(lower.format)
  })

  it('OP-12: plan.JSON starting with < is still refused -- ignoring case does not loosen the pair rule', () => {
    const reading = formatFromFile('plan.JSON', XML_TEXT)
    expect(reading.ok, 'OP-12: a .JSON whose first character is < was read').toBe(false)
  })

  it('OP-12: plan.XML starting with { is still refused -- both halves of the pair must match one T-024 row', () => {
    const reading = formatFromFile('plan.XML', JSON_TEXT)
    expect(reading.ok, 'OP-12: a .XML whose first character is { was read').toBe(false)
  })
})
