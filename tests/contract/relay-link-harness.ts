// File: relay-link-harness: Test harness: the page's relay link run through the Agent API region of the session (T-296), as the shell wires it.

import {
  emptyAgentApiValues,
  stepAgentApiValues,
  type AgentApiValues,
  type AgentApiValuesEffect,
} from '../../src/use-case/advance-screen-session/agent-api-values'
import {
  RELAY_LINK_CLOSE_ASKED,
  RELAY_LINK_OPEN_ASKED,
  agentApiRelayLinkOf,
  type AgentApiOfCaller,
  type RelayLinkEvent,
  type RelayPlace,
} from '../../src/framework/single-html-shell/agent-api-relay-link'

export interface RelayLinkThroughSession {
  close(): void
}

// Spec: AG-12, RS-90, RS-104, T-296
// Why: the shell sends the close before the open on every turn on (publishAgentApiWhileEnabled), and an
// RS-90 or RS-104 notification effect is what used to be the onLost call; null when the URL gives nothing to open.
export function openRelayLinkThroughSession(
  apiOf: AgentApiOfCaller,
  place: RelayPlace,
  openSocket: (address: string) => WebSocket,
  onLost: () => void = () => undefined,
): RelayLinkThroughSession | null {
  let values: AgentApiValues = emptyAgentApiValues
  const run = (effect: AgentApiValuesEffect): void => {
    if (effect.type === 'openRelaySocket') link.hands.openRelaySocket()
    else if (effect.type === 'startRelayRetryTimer') link.hands.startRelayRetryTimer(effect.delayMs)
    else if (effect.type === 'closeRelayLink') link.hands.closeRelayLink()
    else if (effect.type === 'raiseNotification' && (effect.reason === 'RS-90' || effect.reason === 'RS-104')) onLost()
  }
  const send = (event: RelayLinkEvent): void => {
    const step = stepAgentApiValues(values, event)
    values = step.state
    step.effects.forEach(run)
  }
  const link = agentApiRelayLinkOf(place, openSocket, send, () => undefined, null)
  if (!link.aimAt(apiOf)) return null
  send(RELAY_LINK_CLOSE_ASKED)
  send(RELAY_LINK_OPEN_ASKED)
  return { close: () => send(RELAY_LINK_CLOSE_ASKED) }
}
