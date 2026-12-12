// UF-246 text-entry-surfaces: the steps of U-60 and U-69, driven through advanceScreenSession (AG-14, WM-8, WM-9).

import { describe, expect, it } from 'vitest'

import {
  advanceScreenSession,
  emptyScreenSession,
  type ScreenSession,
  type SessionEvent,
} from '../../src/use-case/advance-screen-session/advance-screen-session'
import { textEntrySurfaceHandlersOf } from '../../src/use-case/advance-screen-session/text-entry-surfaces'

/** @purity pure */
function stepped(session: ScreenSession, ...events: readonly SessionEvent[]): { session: ScreenSession; effects: unknown[] } {
  let held = session
  const effects: unknown[] = []
  for (const event of events) {
    const step = advanceScreenSession(held, event)
    held = step.state
    effects.push(...step.effects)
  }
  return { session: held, effects }
}

const surfaceOf = (session: ScreenSession): string | null =>
  session.screen.currentOpenSurfaceState.kind === 'open' ? session.screen.currentOpenSurfaceState.surfaceName : null

const ev = (event: Record<string, unknown>): SessionEvent => event as unknown as SessionEvent

// Spec: AG-14, RS-99
describe('U-69 through textEntrySurfaceHandlersOf', () => {
  it('asked opens U-69; Connect asks checkRelayAddress; a mismatch tells RS-99; a match closes', () => {
    const asked = stepped(emptyScreenSession, ev({ type: 'relayConnectionAsked' }))
    expect(surfaceOf(asked.session)).toBe('U-69')
    const connect = stepped(asked.session, ev({ type: 'relayConnectionAnswered', isProceeding: true }))
    expect(connect.effects).toEqual([{ type: 'checkRelayAddress' }])
    const mismatch = stepped(asked.session, ev({ type: 'relayAddressMismatched' }))
    expect(mismatch.effects).toEqual([{ type: 'raiseNotice', reason: 'RS-99' }])
    expect(surfaceOf(stepped(asked.session, ev({ type: 'relayAddressMatched' })).session)).toBeNull()
    expect(surfaceOf(stepped(asked.session, ev({ type: 'relayConnectionAnswered', isProceeding: false })).session)).toBeNull()
  })

  it('withdrawn (the Agent API turned disabled) closes U-69 and leaves another open surface open', () => {
    const asked = stepped(emptyScreenSession, ev({ type: 'relayConnectionAsked' }))
    expect(surfaceOf(stepped(asked.session, ev({ type: 'relayConnectionWithdrawn' })).session)).toBeNull()
    const watermarkUnlock = stepped(emptyScreenSession, ev({ type: 'watermarkEntryPressed' })).session
    expect(surfaceOf(watermarkUnlock)).not.toBeNull()
    expect(advanceScreenSession(watermarkUnlock, ev({ type: 'relayConnectionWithdrawn' })).state).toBe(watermarkUnlock)
  })

  it('the answers and the check results leave a closed surface as it is', () => {
    for (const type of ['relayAddressMatched', 'relayAddressMismatched', 'relayConnectionWithdrawn']) {
      expect(advanceScreenSession(emptyScreenSession, ev({ type })).state).toBe(emptyScreenSession)
    }
  })
})

// Spec: WM-8, WM-9, WM-10
describe('U-60 through textEntrySurfaceHandlersOf', () => {
  it('the watermark entry opens U-60 while the watermark shows; a match hides the watermark and closes; a mismatch tells RS-41', () => {
    const opened = stepped(emptyScreenSession, ev({ type: 'watermarkEntryPressed' }))
    expect(surfaceOf(opened.session)).toBe('U-60')
    const matched = stepped(opened.session, ev({ type: 'watermarkUnlockMatched' }))
    expect(surfaceOf(matched.session)).toBeNull()
    expect(matched.session.screen.currentWatermarkDisplayState.kind).toBe('hidden')
    expect(stepped(opened.session, ev({ type: 'watermarkUnlockMismatched' })).effects).toEqual([{ type: 'raiseNotice', reason: 'RS-41' }])
    expect(stepped(opened.session, ev({ type: 'watermarkUnlockAnswered', isProceeding: true })).effects).toEqual([{ type: 'matchWatermarkUnlock' }])
  })
})

describe('textEntrySurfaceHandlersOf', () => {
  it('builds one step per text-entry event and reads the guards it is given', () => {
    const seen: string[] = []
    const handlers = textEntrySurfaceHandlersOf({
      guards: {
        isWatermarkUnlockSurface: () => (seen.push('U-60'), false),
        isRelayConnectionSurface: () => (seen.push('U-69'), false),
        isProceeding: () => true,
      },
      moved: (values) => ({ state: values, effects: [] }),
      stayed: (values, effects) => ({ state: values, effects }),
      surfaceOpenedOver: (values) => ({ state: values, effects: [] }),
    })
    expect(Object.keys(handlers).sort()).toEqual([
      'relayAddressMatched', 'relayAddressMismatched', 'relayConnectionAnswered', 'relayConnectionAsked', 'relayConnectionWithdrawn',
      'watermarkEntryPressed', 'watermarkUnlockAnswered', 'watermarkUnlockMatched', 'watermarkUnlockMismatched',
    ])
    const values = emptyScreenSession.screen
    expect(handlers.relayAddressMismatched(values, { type: 'relayAddressMismatched' }).state).toBe(values)
    expect(seen).toEqual(['U-69'])
  })
})
