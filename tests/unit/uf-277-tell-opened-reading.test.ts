// File: uf-277-tell-opened-reading.test: UF-277 tellOpenedReading: what an opening tells of the reading it landed -- RS-63 for a newer format, RS-110 for the Leader Lines it removed -- and what it keeps quiet (IMPS-1000, IMPS-1003, IMPS-1008, IMPS-2109, RS-63, RS-110).

import { describe, expect, it } from 'vitest'

import { NOT_NEWER, tellOpenedReading, type OpenedReading } from '../../src/framework/single-html-shell/document-open-flow'
import type { OpenChoice } from '../../src/use-case/import-document/import-document'

type Raised = readonly [reason: string, count: number | null]

/** @purity non-pure */
function toldFor(reading: OpenedReading, openChoice: OpenChoice): readonly Raised[] {
  const raised: Raised[] = []
  tellOpenedReading({ raiseNotification: (reason: string, count: number | null) => void raised.push([reason, count]) } as never, reading, openChoice)
  return raised
}

const CHOICES: readonly OpenChoice[] = ['replace', 'merge', 'baseline']
const NOT_BASELINE: readonly OpenChoice[] = ['replace', 'merge']

// Spec: IMPS-1000, IMPS-1003, IMPS-1008, RS-63
describe('a document of a newer format is not opened silently (RS-63)', () => {
  it.each(CHOICES)('opened as %s: RS-63 is told once, with no count', (choice) => {
    expect(toldFor({ isNewerFormat: true }, choice)).toEqual([['RS-63', null]])
  })

  it.each(CHOICES)('opened as %s: a reading of the current format tells nothing', (choice) => {
    expect(toldFor({ isNewerFormat: false }, choice)).toEqual([])
    expect(toldFor(NOT_NEWER, choice)).toEqual([])
  })

  it('NOT_NEWER is a reading of the current format that removed nothing', () => {
    expect(NOT_NEWER).toEqual({ isNewerFormat: false })
  })
})

// Spec: IMPS-2109, RS-110
describe('a Leader Line removed on the way in is told with its count (RS-110)', () => {
  it.each(NOT_BASELINE)('opened as %s: the count of removed Leader Lines is told, as the count', (choice) => {
    expect(toldFor({ isNewerFormat: false, removedLeaderLines: 3 }, choice)).toEqual([['RS-110', 3]])
  })

  it.each(NOT_BASELINE)('opened as %s: one removed Leader Line is told as 1, not as no count', (choice) => {
    expect(toldFor({ isNewerFormat: false, removedLeaderLines: 1 }, choice)).toEqual([['RS-110', 1]])
  })

  it.each(NOT_BASELINE)('opened as %s: nothing removed tells nothing, with the count absent or 0', (choice) => {
    expect(toldFor({ isNewerFormat: false }, choice)).toEqual([])
    expect(toldFor({ isNewerFormat: false, removedLeaderLines: 0 }, choice)).toEqual([])
  })

  it('laid over as the baseline: no Comment Box is taken in, so no removal is told however many were counted', () => {
    expect(toldFor({ isNewerFormat: false, removedLeaderLines: 3 }, 'baseline')).toEqual([])
    expect(toldFor({ isNewerFormat: false, removedLeaderLines: 1 }, 'baseline')).toEqual([])
  })
})

// Spec: IMPS-1008, IMPS-2109, RS-63, RS-110
describe('a newer format that also lost Leader Lines tells both, the format first', () => {
  it.each(NOT_BASELINE)('opened as %s: RS-63 and then RS-110', (choice) => {
    expect(toldFor({ isNewerFormat: true, removedLeaderLines: 2 }, choice)).toEqual([['RS-63', null], ['RS-110', 2]])
  })

  it('laid over as the baseline: only RS-63 is told', () => {
    expect(toldFor({ isNewerFormat: true, removedLeaderLines: 2 }, 'baseline')).toEqual([['RS-63', null]])
  })
})
