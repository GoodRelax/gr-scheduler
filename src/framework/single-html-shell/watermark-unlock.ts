// File: SingleHtmlShell frame loop: the watermark unlock gate: the answer's SHA-256 against the stored or default digest.
// @unit      UF-166  (docs/spec/05-07-design.md, table T-075)
// @component SingleHtmlShell, layer Framework (table T-062)
// @purity    non-pure

import { readBrowserStored } from './browser-stored-values'
import { isWatermarkUnlockMatched } from '../../use-case/show-confidential-schedule/show-confidential-schedule'
import type { NoticeReason } from '../../use-case/advance-screen-session/advance-screen-session'
import type { FrameLoopHands } from './frame-loop'
import { openSurfaceNameIn } from './screen-session-queries'

export const WATERMARK_UNLOCK_ROW = 'U-60'

const HEX_DIGIT_BITS = 4
const HEX_DIGIT_MASK = 0xf
const HEX_DIGITS = '0123456789abcdef'

/** @purity pure */
function hexOfByte(value: number): string {
  const high = HEX_DIGITS[(value >> HEX_DIGIT_BITS) & HEX_DIGIT_MASK] ?? ''
  const low = HEX_DIGITS[value & HEX_DIGIT_MASK] ?? ''
  return high + low
}

// Spec: WM-6
/** @purity semi-pure-mutable */
async function sha256HexOf(text: string): Promise<string | null> {
  const digester = globalThis.crypto?.subtle
  if (digester === undefined) return null
  try {
    const digest = await digester.digest('SHA-256', new TextEncoder().encode(text))
    let spelled = ''
    for (const byte of new Uint8Array(digest)) spelled += hexOfByte(byte)
    return spelled
  } catch {
    return null
  }
}

export type WatermarkUnlockHands = Pick<FrameLoopHands, 'readSession' | 'readValues' | 'sendToSession' | 'ask' | 'raiseNotice'>

// Why: a host that cannot digest has no row of table T-233 of its own, so it falls to RS-15, never RS-41 (DFC-559).
export const WATERMARK_DIGEST_UNAVAILABLE_REASON: NoticeReason = 'RS-15'

// Spec: FR-020, U-60
/** @purity non-pure */
export function answerWatermarkUnlock(hands: WatermarkUnlockHands, isProceeding: boolean): boolean {
  if (openSurfaceNameIn(hands.readSession()) !== WATERMARK_UNLOCK_ROW) return false
  hands.sendToSession({ type: 'watermarkUnlockAnswered', isProceeding }, hands.readValues())
  if (!isProceeding) hands.ask()
  return true
}

// Spec: FR-020, RS-41, RS-15, IMPS-869, IMPS-1126, WM-8
/** @purity non-pure */
export async function matchWatermarkUnlock(hands: WatermarkUnlockHands, answer: string): Promise<void> {
  const given = await sha256HexOf(answer)
  // Trap: the surface stays open as on a mismatch; only the reason differs, and only while U-60 is still open.
  if (given === null) {
    if (openSurfaceNameIn(hands.readSession()) === WATERMARK_UNLOCK_ROW) hands.raiseNotice(WATERMARK_DIGEST_UNAVAILABLE_REASON, null)
    return
  }
  if (!isWatermarkUnlockMatched(given, readBrowserStored('S-99c'), WATERMARK_UNLOCK_DIGEST['S-101'])) {
    hands.sendToSession({ type: 'watermarkUnlockMismatched' }, null)
    return
  }
  hands.sendToSession({ type: 'watermarkUnlockMatched' }, null)
  hands.ask()
}

// <generated -- do not edit by hand>
// Single source of truth:
//   docs/spec/_source/settings.json (table T-207)
// Rebuild: npm run gen   ||   npm run gen:check fails on drift.
// Spec: T-207, FR-020
export const WATERMARK_UNLOCK_DIGEST: {
  readonly 'S-101': string
} = {
  'S-101': 'e2b7f98dfe8145444b33263989fe5e47f9150fe1ef6460713268af974e6df134',
}
// </generated>
