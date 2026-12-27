// File: t-664-a-fixed-span-export-raises-no-notification.contract.test: T-664 spec-only case: an export of a document with a fixed fit span raises no notification that the span is fixed

import { afterEach, describe, expect, it } from 'vitest'

import { documentOf, taskOf } from './cr-606-stage'
import { SMALL_SCREEN, exportStage, restoreAnimationFrames, withSpan } from './w3-t3-frame-stage'

afterEach(restoreAnimationFrames)

const SMALL = documentOf({
  tasks: [taskOf(1), taskOf(2, { start: '2026-05-04T08:00:00', finish: '2026-05-15T17:00:00' })],
})

describe('IMPS-1047 -- no notification of the fixed span at each export', () => {
  // Spec: IMPS-1047
  it('two exports in a row with the span fixed write two pictures and raise no notification', async () => {
    const stage = exportStage(withSpan(SMALL, '2026-04-01', '2026-05-31'), SMALL_SCREEN)
    for (let turn = 1; turn <= 2; turn += 1) {
      await stage.take('IC-2')
      await stage.takeFormat('IO-3')
      expect(stage.written, 'premise: the export wrote a picture').toHaveLength(turn)
      expect(stage.writtenSvg()).toContain('<svg')
      expect(stage.lastView().notifications ?? []).toEqual([])
    }
  })
})
