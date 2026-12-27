// File: uf-165-tell-unlisted.test: UF-165 tellUnlisted: the notices an MSPDI codec words for a reader are told as RS-15, with the count only when there are several (IMPS-1126).

import { describe, expect, it } from 'vitest'

import { tellUnlisted, UNLISTED_REASON } from '../../src/framework/single-html-shell/document-file-flow'

type Raised = readonly [reason: string, count: number | null]

/** @purity non-pure */
function toldFor(count: number): readonly Raised[] {
  const raised: Raised[] = []
  tellUnlisted({ raiseNotification: (reason: string, affected: number | null) => void raised.push([reason, affected]) } as never, count)
  return raised
}

// Spec: IMPS-1126
describe('an unlisted codec notification is told once as RS-15', () => {
  it('the reason is RS-15', () => {
    expect(UNLISTED_REASON).toBe('RS-15')
  })

  it('no unlisted notification tells nothing', () => {
    expect(toldFor(0)).toEqual([])
  })

  it('one unlisted notification is told with no count', () => {
    expect(toldFor(1)).toEqual([['RS-15', null]])
  })

  it('several unlisted notifications are told once, with the count', () => {
    expect(toldFor(4)).toEqual([['RS-15', 4]])
  })
})
