// File: uf-188-agent-api-relay-wiring.test: UF-188 wireAgentApiRelayLink: how the page boots the Agent API and its relay link (AG-12, AG-14, PR 74 verification m2).

import { describe, expect, it } from 'vitest'

import {
  RELAY_LINK_CLOSE_ASKED,
  RELAY_LINK_OPEN_ASKED,
  RELAY_LINK_OPEN_ASKED_BY_DIALOG,
  agentApiRelayLinkOf,
  wireAgentApiRelayLink,
  type AgentApiOfCaller,
  type RelayLinkEvent,
} from '../../src/framework/single-html-shell/agent-api-relay-link'

const KEY = 'A'.repeat(43)
const PASTED = `http://127.0.0.1:52011/#${KEY}`

interface Booted {
  readonly calls: string[]
  readonly linkEvents: RelayLinkEvent[]
  readonly published: unknown[]
  readonly aims: unknown[]
  enable(isEnabled: boolean, isPressed: boolean): void
  paste(text: string): boolean
}

// Why: a fake frame loop that records each call; the relay link is the real one over a page address.
/** @purity non-pure */
function bootOn(hash: string): Booted {
  const calls: string[] = []
  const linkEvents: RelayLinkEvent[] = []
  const published: unknown[] = []
  const aims: unknown[] = []
  let enablingWatch: (isEnabled: boolean, isPressed: boolean) => void = () => undefined
  let pastedWatch: (text: string) => boolean = () => false
  const sendRelayLinkEvent = (event: RelayLinkEvent): void => void linkEvents.push(event)
  const link = agentApiRelayLinkOf({ host: '127.0.0.1:52011', hash }, () => ({}) as WebSocket, sendRelayLinkEvent, () => undefined, null)
  const relayLink = {
    aimAt: (apiOf: AgentApiOfCaller | null) => (aims.push(apiOf), link.aimAt(apiOf)),
    aimAtPasted: (text: string) => link.aimAtPasted(text),
  }
  const api = { name: 'agent-api' }
  wireAgentApiRelayLink(
    {
      sendRelayLinkEvent,
      watchAgentApiEnabling: (watch) => void (enablingWatch = watch),
      watchPastedRelayAddress: (watch) => void (pastedWatch = watch),
      raiseRelayConnectionDialog: () => void calls.push('raiseRelayConnectionDialog'),
      withdrawRelayConnection: () => void calls.push('withdrawRelayConnection'),
      expectStartupRelayAdmission: () => void calls.push('expectStartupRelayAdmission'),
    },
    relayLink,
    { apiOfNow: () => (() => api) as never, publish: (one) => void published.push(one) },
  )
  return {
    calls,
    linkEvents,
    published,
    aims,
    enable: (isEnabled, isPressed) => enablingWatch(isEnabled, isPressed),
    paste: (text) => pastedWatch(text),
  }
}

// Spec: AG-12, AG-14, T-077
describe('wireAgentApiRelayLink', () => {
  it('a page opened with a key connects at once and raises no dialog; the startup try waits to tell RS-107 (CR-916)', () => {
    const booted = bootOn(`#${KEY}`)
    booted.enable(true, false)
    expect(booted.linkEvents).toEqual([RELAY_LINK_CLOSE_ASKED, RELAY_LINK_OPEN_ASKED])
    expect(booted.calls).toEqual(['expectStartupRelayAdmission'])
    expect(booted.published).toEqual([{ name: 'agent-api' }])
  })

  // Spec: AG-12, RS-107
  it('a press that turns the Agent API on connects at once and does not wait to tell RS-107', () => {
    const booted = bootOn(`#${KEY}`)
    booted.enable(true, true)
    expect(booted.linkEvents).toEqual([RELAY_LINK_CLOSE_ASKED, RELAY_LINK_OPEN_ASKED])
    expect(booted.calls).toEqual([])
  })

  it('a page without a key raises the dialog on a press', () => {
    const booted = bootOn('')
    booted.enable(true, true)
    expect(booted.linkEvents).toEqual([RELAY_LINK_CLOSE_ASKED])
    expect(booted.calls).toEqual(['raiseRelayConnectionDialog'])
    expect(booted.published).toEqual([{ name: 'agent-api' }])
  })

  it('a page without a key raises no dialog for the startup enabling from the browser memory (AG-14 (1))', () => {
    const booted = bootOn('')
    booted.enable(true, false)
    expect(booted.calls).toEqual([])
  })

  it('disabling takes the global away, drops the aim, and withdraws the dialog', () => {
    const booted = bootOn(`#${KEY}`)
    booted.enable(true, true)
    booted.enable(false, true)
    expect(booted.published.at(-1)).toBeNull()
    expect(booted.aims.at(-1)).toBeNull()
    expect(booted.calls).toEqual(['withdrawRelayConnection'])
    expect(booted.linkEvents.at(-1)).toEqual(RELAY_LINK_CLOSE_ASKED)
  })

  it('a pasted address that matches sends close and then open by the dialog', () => {
    const booted = bootOn('')
    booted.enable(true, true)
    expect(booted.paste(PASTED)).toBe(true)
    expect(booted.linkEvents.slice(-2)).toEqual([RELAY_LINK_CLOSE_ASKED, RELAY_LINK_OPEN_ASKED_BY_DIALOG])
  })

  it.each([
    ['a text that is not a relay address', 'not an address', true],
    ['a matching address while the Agent API is disabled', PASTED, false],
  ] as const)('%s sends nothing and answers false', (_, text, isEnabled) => {
    const booted = bootOn('')
    if (isEnabled) booted.enable(true, true)
    const before = booted.linkEvents.length
    expect(booted.paste(text)).toBe(false)
    expect(booted.linkEvents.length).toBe(before)
  })
})
