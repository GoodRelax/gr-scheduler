// File: cr-924-tell-import-report.test: CR-924 unit: tellImportReport raises the merge reasons of MG-14, RS-115 with its PF rows, and RS-16 for an overlay.

import { describe, expect, it } from 'vitest'

import type { NotificationReason } from '../../src/use-case/advance-screen-session/advance-screen-session'
import type { InsertedValues } from '../../src/adapter/screen-renderer/screen-renderer'
import { tellImportReport } from '../../src/framework/single-html-shell/document-open-flow'
import { emptyReport } from '../../src/use-case/import-document/import-report'
import type { ImportReport } from '../../src/use-case/import-document/import-document'

/** @purity non-pure */
function told(report: ImportReport): { readonly raised: readonly (readonly [NotificationReason, number | null])[]; readonly inserted: readonly (readonly [NotificationReason, InsertedValues])[] } {
  const raised: (readonly [NotificationReason, number | null])[] = []
  const inserted: (readonly [NotificationReason, InsertedValues])[] = []
  const hands = { raiseNotification: (reason: NotificationReason, count: number | null) => void raised.push([reason, count]) } as never
  tellImportReport({ hands, insertValues: (reason, values) => void inserted.push([reason, values]) }, report)
  return { raised, inserted }
}

describe('tellImportReport (MG-14, MG-4, RS-115, OP-15)', () => {
  it('a merge raises RS-71, RS-72 and RS-115, and carries the PF rows of RS-115 as items', () => {
    const report = { ...emptyReport('merge', 1), overwrittenTaskUids: [1, 2], taskUidsOnlyInCurrent: [3], keptProfileRows: ['PF-1', 'PF-8'] }
    expect(told(report)).toEqual({ raised: [['RS-71', 2], ['RS-72', 1], ['RS-115', 2]], inserted: [['RS-115', { items: 'PF-1,PF-8' }]] })
  })

  it('a merge with nothing to tell raises nothing (MG-14 tells no zero count)', () => {
    expect(told(emptyReport('merge', 1))).toEqual({ raised: [], inserted: [] })
  })

  it('an overlay raises RS-16 for the baseline tasks it did not draw, and no merge reason', () => {
    const report = { ...emptyReport('baseline', 1), baselineTaskUidsNotDrawn: [9], keptProfileRows: ['PF-1'] }
    expect(told(report)).toEqual({ raised: [['RS-16', 1]], inserted: [] })
  })

  it('a replacement raises nothing', () => {
    expect(told({ ...emptyReport('replace', 1), overwrittenTaskUids: [1] })).toEqual({ raised: [], inserted: [] })
  })
})
