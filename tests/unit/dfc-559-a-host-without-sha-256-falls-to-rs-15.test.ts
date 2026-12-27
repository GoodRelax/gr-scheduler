// File: dfc-559-a-host-without-sha-256-falls-to-rs-15.test: DFC-559: a host that cannot compute SHA-256 tells RS-15, not RS-41, on the watermark unlock (FR-020, IMPS-1126).

import { afterEach, describe, expect, it, vi } from 'vitest'

import type { NotificationReason } from '../../src/use-case/advance-screen-session/advance-screen-session'
import {
  matchWatermarkUnlock,
  WATERMARK_UNLOCK_ROW,
  type WatermarkUnlockHands,
} from '../../src/framework/single-html-shell/watermark-unlock'

const RS_15 = 'RS-15'

const RS_41_EVENT = 'watermarkUnlockMismatched'

const MATCHED_EVENT = 'watermarkUnlockMatched'

// Why: the default answer whose digest is S-101 is not known to this test, so a wrong answer stands for a mismatch.
const WRONG_ANSWER = 'not-the-password'

interface Recorded {
  readonly hands: WatermarkUnlockHands
  readonly sentTypes: string[]
  readonly raised: NotificationReason[]
  readonly asked: number[]
}

function recordedHands(openSurface: string | null): Recorded {
  const sentTypes: string[] = []
  const raised: NotificationReason[] = []
  const asked: number[] = []
  const session = {
    screen: { currentDialogDisplayState: openSurface === null ? { kind: 'closed' } : { kind: 'open', surfaceName: openSurface } },
  }
  const hands = {
    readSession: () => session,
    readValues: () => null,
    sendToSession: (event: { readonly type: string }) => void sentTypes.push(event.type),
    ask: () => void asked.push(1),
    raiseNotification: (reason: NotificationReason) => void raised.push(reason),
  } as unknown as WatermarkUnlockHands
  return { hands, sentTypes, raised, asked }
}

// Spec: FR-020, RS-15, RS-41
describe('DFC-559: the watermark unlock on a host without SHA-256', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('raises RS-15 and sends no mismatch when crypto.subtle is absent', async () => {
    vi.stubGlobal('crypto', {})
    const recorded = recordedHands(WATERMARK_UNLOCK_ROW)
    await matchWatermarkUnlock(recorded.hands, WRONG_ANSWER)
    expect(recorded.raised).toEqual([RS_15])
    expect(recorded.sentTypes).not.toContain(RS_41_EVENT)
    expect(recorded.sentTypes).not.toContain(MATCHED_EVENT)
  })

  it('raises RS-15 when the digest throws', async () => {
    vi.stubGlobal('crypto', { subtle: { digest: () => Promise.reject(new Error('refused')) } })
    const recorded = recordedHands(WATERMARK_UNLOCK_ROW)
    await matchWatermarkUnlock(recorded.hands, WRONG_ANSWER)
    expect(recorded.raised).toEqual([RS_15])
    expect(recorded.sentTypes).toEqual([])
  })

  it('still sends the mismatch (RS-41 road) when SHA-256 works and the answer is wrong', async () => {
    const recorded = recordedHands(WATERMARK_UNLOCK_ROW)
    await matchWatermarkUnlock(recorded.hands, WRONG_ANSWER)
    expect(recorded.sentTypes).toEqual([RS_41_EVENT])
    expect(recorded.raised).toEqual([])
  })

  it('raises nothing when the surface closed while the digest was pending', async () => {
    vi.stubGlobal('crypto', {})
    const recorded = recordedHands(null)
    await matchWatermarkUnlock(recorded.hands, WRONG_ANSWER)
    expect(recorded.raised).toEqual([])
    expect(recorded.sentTypes).toEqual([])
  })
})
