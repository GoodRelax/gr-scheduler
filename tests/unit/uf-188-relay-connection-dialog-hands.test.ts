// UF-188 answerRelayConnection and relayConnectionOf: the shell side of the GRS Relay Connection Dialog (AG-14, U-69).

import { describe, expect, it } from 'vitest'

import {
  answerRelayConnection,
  relayConnectionOf,
  relayLinkSlotOf,
} from '../../src/framework/single-html-shell/agent-api-relay-link'
import {
  advanceScreenSession,
  emptyScreenSession,
  type ScreenSession,
  type SessionEvent,
} from '../../src/use-case/advance-screen-session/advance-screen-session'

interface Hands {
  readonly sent: SessionEvent[]
  asks: number
  session: ScreenSession
}

/** @purity non-pure */
function handsOver(session: ScreenSession): Hands & Parameters<typeof answerRelayConnection>[0] {
  const held: Hands = { sent: [], asks: 0, session }
  return Object.assign(held, {
    readSession: () => held.session,
    readValues: () => null,
    /** @purity non-pure */
    sendToSession: (event: SessionEvent) => {
      held.sent.push(event)
      held.session = advanceScreenSession(held.session, event).state
    },
    /** @purity non-pure */
    ask: () => void (held.asks += 1),
  })
}

const DIALOG_OPEN = advanceScreenSession(emptyScreenSession, { type: 'relayConnectionAsked' } as SessionEvent).state

// Spec: AG-14, U-69
describe('answerRelayConnection', () => {
  it('answers nothing while U-69 is not open', () => {
    const hands = handsOver(emptyScreenSession)
    expect(answerRelayConnection(hands, true)).toBe(false)
    expect(hands.sent).toEqual([])
  })

  it('Connect sends relayConnectionAnswered(true) and leaves the frame to the check', () => {
    const hands = handsOver(DIALOG_OPEN)
    expect(answerRelayConnection(hands, true)).toBe(true)
    expect(hands.sent).toEqual([{ type: 'relayConnectionAnswered', isProceeding: true }])
    expect(hands.asks).toBe(0)
  })

  it('Cancel sends relayConnectionAnswered(false) and asks for a frame', () => {
    const hands = handsOver(DIALOG_OPEN)
    expect(answerRelayConnection(hands, false)).toBe(true)
    expect(hands.sent).toEqual([{ type: 'relayConnectionAnswered', isProceeding: false }])
    expect(hands.asks).toBe(1)
  })
})

// Spec: AG-14, RS-99
describe('relayConnectionOf', () => {
  /** @purity non-pure */
  const connectionOver = (pasted: string) => {
    const hands = handsOver(DIALOG_OPEN)
    const parts = { screen: { readPastedRelayAddress: () => pasted }, sendToSession: hands.sendToSession, ask: hands.ask }
    return { hands, connection: relayConnectionOf(parts as never, relayLinkSlotOf()) }
  }

  it('checkRelayAddress tells relayAddressMismatched while nothing watches the pasted address', () => {
    const { hands, connection } = connectionOver('http://127.0.0.1:52011/#k')
    connection.checkRelayAddress()
    expect(hands.sent).toEqual([{ type: 'relayAddressMismatched' }])
    expect(hands.asks).toBe(1)
  })

  it('checkRelayAddress hands the pasted text to the watch and tells what the watch answered', () => {
    const { hands, connection } = connectionOver('pasted')
    const seen: string[] = []
    connection.loopMembers.watchPastedRelayAddress((text) => (seen.push(text), true))
    connection.checkRelayAddress()
    expect(seen).toEqual(['pasted'])
    expect(hands.sent).toEqual([{ type: 'relayAddressMatched' }])
  })

  it('raiseRelayConnectionDialog sends relayConnectionAsked and asks for a frame', () => {
    const { hands, connection } = connectionOver('')
    connection.loopMembers.raiseRelayConnectionDialog()
    expect(hands.sent).toEqual([{ type: 'relayConnectionAsked' }])
    expect(hands.asks).toBe(1)
  })

  it('sendRelayLinkEvent sends the event without a frame', () => {
    const { hands, connection } = connectionOver('')
    connection.loopMembers.sendRelayLinkEvent({ type: 'relayLinkCloseAsked' })
    expect(hands.sent).toEqual([{ type: 'relayLinkCloseAsked' }])
  })
})
