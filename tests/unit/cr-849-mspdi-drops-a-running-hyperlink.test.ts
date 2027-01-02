// File: cr-849-mspdi-drops-a-running-hyperlink.test: CR-849 IMPS-2033: an MSPDI task breaking IV-25 loses its two link columns, counted for RS-98; IV-25 reads as the browser.

import { describe, expect, it } from 'vitest'

import { decodedDocument } from '../../src/adapter/document-codec/document-codec'
import { scheduleViolations, type ScheduleData } from '../../src/entity/document-model/schedule/schedule'
import { asDocument, mspdiTask, mspdiText, taskOf } from './cr-646-stage'

const LINKED = (address: string): string => `<Hyperlink>Spec page</Hyperlink><HyperlinkAddress>${address}</HyperlinkAddress>`

/** @purity pure */
function imported(first: string, second: string) {
  const text = mspdiText({
    tasks:
      mspdiTask(1, '2026-04-06T08:00:00', '2026-04-10T17:00:00', LINKED(first)) +
      mspdiTask(2, '2026-04-13T08:00:00', '2026-04-17T17:00:00', LINKED(second)),
  })
  const result = decodedDocument('mspdi', text, asDocument(), { greatestKnownVersion: '', containerOrder: [] })
  if (!('droppedHyperlinks' in result)) throw new Error(`premise: the MSPDI was refused: ${JSON.stringify(result).slice(0, 400)}`)
  return result
}

// Spec: IMPS-2033, IV-25, RS-98
describe('IMPS-2033: a running hyperlink is dropped from the MSPDI task, and only it', () => {
  it('keeps a sound link and counts nothing', () => {
    const result = imported('https://example.com/a', 'https://example.com/b')
    expect(result.droppedHyperlinks).toBe(0)
    expect(taskOf(result.document, 1).hyperlinkAddress).toBe('https://example.com/a')
  })

  it('drops both link columns of the breaking task, keeps its name and the other task, and counts one', () => {
    const result = imported(' JavaScript:alert(1)', 'https://example.com/b')
    expect(result.droppedHyperlinks).toBe(1)
    const breaking = taskOf(result.document, 1)
    expect(breaking.hyperlinkAddress).toBeUndefined()
    expect(breaking.hyperlink).toBeUndefined()
    expect(breaking.name).toBe('M1')
    expect(taskOf(result.document, 2).hyperlinkAddress).toBe('https://example.com/b')
    expect(scheduleViolations(result.document.scheduleData, {}, ['IV-25'])).toEqual([])
  })
})

// Spec: IV-25, AV-4, JDG-3185
describe('IV-25: the address is read as the browser reads it', () => {
  it.each([
    ['javascript:alert(1)', true],
    ['  VBScript:x', true],
    ['da\tta:text/html,x', true],
    ['\u0001javascript:x', true],
    ['https://example.com/javascript:', false],
    ['mailto:someone@example.com', false],
  ])('%j runs in the page: %s', (address, runs) => {
    const schedule = { commentBoxes: [{ id: 'c', hyperlinkAddress: address }] } as unknown as ScheduleData
    expect(scheduleViolations(schedule, {}, ['IV-25']).length > 0).toBe(runs)
  })
})
