// Unit tests: A3 commit 1 only -- the table-driven stepAgentApiValues answers every case as the hand-written step it replaced.

import { describe, expect, it } from 'vitest'

import {
  emptyAgentApiValues,
  stepAgentApiValues,
  type AgentApiEnablingState,
  type AgentApiRelayLinkState,
  type AgentApiValues,
  type AgentApiValuesEffect,
  type AgentApiValuesEvent,
} from '../../src/use-case/advance-screen-session/agent-api-values'
import { NO_EFFECTS, unchanged, type Step } from '../../src/use-case/advance-screen-session/session-step'


const AGENT_API_VALUES_GUARDS = {
  isRememberedEnabled: (event: Extract<AgentApiValuesEvent, { readonly type: 'rememberedEnablingLoaded' }>): boolean =>
    event.isRememberedEnabled,
  isRefusedByRelay: (event: Extract<AgentApiValuesEvent, { readonly type: 'relayLinkClosed' }>): boolean =>
    event.isRefusedByRelay,
  hasRetryLeft: (values: AgentApiValues): boolean => {
    const agentApiRelayLinkTriesMade =
      values.currentAgentApiRelayLinkState.kind === 'waitingToRetry' ? values.currentAgentApiRelayLinkState.triesMade
      : values.currentAgentApiRelayLinkState.kind === 'retrying' ? values.currentAgentApiRelayLinkState.triesMade
      : values.currentAgentApiRelayLinkState.kind === 'relinked' ? values.currentAgentApiRelayLinkState.triesMade
      : null
    return relayRetryDelayAfter(agentApiRelayLinkTriesMade) != null
  },
  isTryAimedByDialog: (values: AgentApiValues): boolean => {
    const agentApiRelayLinkIsAimedByDialog =
      values.currentAgentApiRelayLinkState.kind === 'opening' ? values.currentAgentApiRelayLinkState.isAimedByDialog
      : null
    return agentApiRelayLinkIsAimedByDialog === true
  },
  isRefusedForVersion: (event: Extract<AgentApiValuesEvent, { readonly type: 'relayLinkClosed' }>): boolean =>
    event.isRefusedForVersion,
  isRefusedForPageVersion: (event: Extract<AgentApiValuesEvent, { readonly type: 'relayLinkClosed' }>): boolean =>
    event.isRefusedForPageVersion,
}

type AgentApiStep = Step<AgentApiValues, AgentApiValuesEffect>

type EventOf<T extends AgentApiValuesEvent['type']> = Extract<AgentApiValuesEvent, { readonly type: T }>

const ENABLED: AgentApiEnablingState = { kind: 'enabled' }


// Why: the root cell stores the value after the press (S-99b); only turning it off tells RS-20 (FR-065).
/** @purity pure */
// Spec: FR-365
function onAgentApiEntryPressed(values: AgentApiValues): AgentApiStep {
  if (values.currentAgentApiEnablingState.kind === 'disabled') {
    return { state: { ...values, currentAgentApiEnablingState: ENABLED }, effects: [{ type: 'storeAgentApiEnabling' }] }
  }
  return {
    state: { ...values, currentAgentApiEnablingState: emptyAgentApiValues.currentAgentApiEnablingState },
    effects: [{ type: 'storeAgentApiEnabling' }, { type: 'raiseNotice', reason: 'RS-20' }],
  }
}

// Why: the startup read of S-99b comes back as an event; it does not store, and an enabling the person did not press tells RS-105.
/** @purity pure */
function onRememberedEnablingLoaded(values: AgentApiValues, event: EventOf<'rememberedEnablingLoaded'>): AgentApiStep {
  if (values.currentAgentApiEnablingState.kind !== 'disabled' || !AGENT_API_VALUES_GUARDS.isRememberedEnabled(event)) {
    return unchanged(values)
  }
  return { state: { ...values, currentAgentApiEnablingState: ENABLED }, effects: [REMEMBERED_ENABLING_TOLD] }
}

const REMEMBERED_ENABLING_TOLD: AgentApiValuesEffect = { type: 'raiseNotice', reason: 'RS-105' }

// Why: four tries 15 s apart decide within a minute whether the page reconnected (BGQA83 Q5); hasRetryLeft reads the length.
const RELAY_RETRY_DELAYS_MS = [15_000, 15_000, 15_000, 15_000] as const

/** @purity pure */
function relayRetryDelayAfter(triesMade: number | null): number | null {
  return triesMade === null ? null : ((RELAY_RETRY_DELAYS_MS as readonly number[])[triesMade] ?? null)
}

const UNLINKED: AgentApiRelayLinkState = emptyAgentApiValues.currentAgentApiRelayLinkState
const LINKED: AgentApiRelayLinkState = { kind: 'linked' }
const ADMITTED: AgentApiRelayLinkState = { kind: 'admitted' }
const RELAY_LOST: AgentApiValuesEffect = { type: 'raiseNotice', reason: 'RS-90' }
const RELAY_NOT_REACHED: AgentApiValuesEffect = { type: 'raiseNotice', reason: 'RS-100' }
const RELAY_REFUSED_FIRST_LINK: AgentApiValuesEffect = { type: 'raiseNotice', reason: 'RS-104' }
const RELAY_RELINKED: AgentApiValuesEffect = { type: 'raiseNotice', reason: 'RS-106' }
const RELAY_OF_OLDER_VERSION: AgentApiValuesEffect = { type: 'raiseRelayVersionQuestion' }
const PAGE_OF_OLDER_VERSION: AgentApiValuesEffect = { type: 'raisePageVersionQuestion' }

/** @purity pure */
function relayLinkStep(values: AgentApiValues, next: AgentApiRelayLinkState, effects: readonly AgentApiValuesEffect[]): AgentApiStep {
  return { state: { ...values, currentAgentApiRelayLinkState: next }, effects }
}

/** @purity pure */
function waitingToRetryStep(values: AgentApiValues, triesMade: number, delayMs: number): AgentApiStep {
  return relayLinkStep(values, { kind: 'waitingToRetry', triesMade }, [{ type: 'startRelayRetryTimer', delayMs }])
}

/** @purity pure */
function freshRetryStep(values: AgentApiValues): AgentApiStep {
  return waitingToRetryStep(values, 0, RELAY_RETRY_DELAYS_MS[0])
}

/** @purity pure */
function retryOrGiveUp(values: AgentApiValues, triesMade: number): AgentApiStep {
  const delayMs = relayRetryDelayAfter(triesMade)
  if (!AGENT_API_VALUES_GUARDS.hasRetryLeft(values) || delayMs === null) return relayLinkStep(values, UNLINKED, [RELAY_LOST])
  return waitingToRetryStep(values, triesMade, delayMs)
}

/** @purity pure */
function onRelayLinkOpenAsked(values: AgentApiValues, event: EventOf<'relayLinkOpenAsked'>): AgentApiStep {
  if (values.currentAgentApiRelayLinkState.kind !== 'unlinked') return unchanged(values)
  return relayLinkStep(values, { kind: 'opening', isAimedByDialog: event.isAimedByDialog }, [{ type: 'openRelaySocket' }])
}

/** @purity pure */
function onRelayLinkCloseAsked(values: AgentApiValues): AgentApiStep {
  if (values.currentAgentApiRelayLinkState.kind === 'unlinked') return unchanged(values)
  return relayLinkStep(values, UNLINKED, [{ type: 'closeRelayLink' }])
}

/** @purity pure */
function onRelayLinkOpened(values: AgentApiValues): AgentApiStep {
  const link = values.currentAgentApiRelayLinkState
  if (link.kind === 'opening') return relayLinkStep(values, LINKED, NO_EFFECTS)
  if (link.kind === 'retrying') return relayLinkStep(values, { kind: 'relinked', triesMade: link.triesMade }, NO_EFFECTS)
  return unchanged(values)
}

// Spec: AG-12, IMPS-1068, RS-106
// Why: only admission counts as connected: a close before it is a failed try, and after it the relay refuses nothing (CR-890).
/** @purity pure */
function onRelayLinkAdmitted(values: AgentApiValues): AgentApiStep {
  const { kind } = values.currentAgentApiRelayLinkState
  if (kind !== 'linked' && kind !== 'relinked') return unchanged(values)
  return relayLinkStep(values, ADMITTED, kind === 'relinked' ? [RELAY_RELINKED] : NO_EFFECTS)
}

// Spec: AG-12, AG-14
// Why: a standby wake drops the link while the relay runs (CR-808); a version refusal refuses every try alike (QN-18, QN-19).
/** @purity pure */
function onRelayLinkClosed(values: AgentApiValues, event: EventOf<'relayLinkClosed'>): AgentApiStep {
  const link = values.currentAgentApiRelayLinkState
  const isRefused = AGENT_API_VALUES_GUARDS.isRefusedByRelay(event)
  if (link.kind === 'admitted') return freshRetryStep(values)
  if (link.kind !== 'unlinked' && link.kind !== 'waitingToRetry' && AGENT_API_VALUES_GUARDS.isRefusedForVersion(event)) {
    const asked = AGENT_API_VALUES_GUARDS.isRefusedForPageVersion(event) ? PAGE_OF_OLDER_VERSION : RELAY_OF_OLDER_VERSION
    return relayLinkStep(values, UNLINKED, [asked])
  }
  switch (link.kind) {
    case 'opening':
      return relayLinkStep(values, UNLINKED, AGENT_API_VALUES_GUARDS.isTryAimedByDialog(values) ? [RELAY_NOT_REACHED] : NO_EFFECTS)
    case 'linked':
      return isRefused ? relayLinkStep(values, UNLINKED, [RELAY_REFUSED_FIRST_LINK]) : freshRetryStep(values)
    case 'retrying':
    case 'relinked':
      return retryOrGiveUp(values, link.triesMade)
    case 'unlinked':
    case 'waitingToRetry':
      return unchanged(values)
  }
}

/** @purity pure */
function onRelayRetryDelayPassed(values: AgentApiValues): AgentApiStep {
  const link = values.currentAgentApiRelayLinkState
  if (link.kind !== 'waitingToRetry') return unchanged(values)
  return relayLinkStep(values, { kind: 'retrying', triesMade: link.triesMade + 1 }, [{ type: 'openRelaySocket' }])
}

const HANDLERS: {
  readonly [T in AgentApiValuesEvent['type']]: (values: AgentApiValues, event: EventOf<T>) => AgentApiStep
} = {
  agentApiEntryPressed: onAgentApiEntryPressed,
  rememberedEnablingLoaded: onRememberedEnablingLoaded,
  relayLinkOpenAsked: onRelayLinkOpenAsked,
  relayLinkCloseAsked: onRelayLinkCloseAsked,
  relayLinkOpened: onRelayLinkOpened,
  relayLinkAdmitted: onRelayLinkAdmitted,
  relayLinkClosed: onRelayLinkClosed,
  relayRetryDelayPassed: onRelayRetryDelayPassed,
}

/** @purity pure */
function legacyStepAgentApiValues(values: AgentApiValues, event: AgentApiValuesEvent): AgentApiStep {
  const handler = HANDLERS[event.type] as (values: AgentApiValues, event: AgentApiValuesEvent) => AgentApiStep
  return handler(values, event)
}



const ENABLINGS: readonly AgentApiEnablingState[] = [{ kind: 'disabled' }, { kind: 'enabled' }]
const TRIES = [0, 1, 2, 3, 4, 5] as const
const LINKS: readonly AgentApiRelayLinkState[] = [
  { kind: 'unlinked' },
  { kind: 'opening', isAimedByDialog: true },
  { kind: 'opening', isAimedByDialog: false },
  { kind: 'linked' },
  ...TRIES.map((triesMade) => ({ kind: 'waitingToRetry', triesMade }) as const),
  ...TRIES.map((triesMade) => ({ kind: 'retrying', triesMade }) as const),
  ...TRIES.map((triesMade) => ({ kind: 'relinked', triesMade }) as const),
  { kind: 'admitted' },
]
const BOOLS = [true, false] as const
const EVENTS: readonly AgentApiValuesEvent[] = [
  { type: 'agentApiEntryPressed' },
  ...BOOLS.map((isRememberedEnabled) => ({ type: 'rememberedEnablingLoaded', isRememberedEnabled }) as const),
  ...BOOLS.map((isAimedByDialog) => ({ type: 'relayLinkOpenAsked', isAimedByDialog }) as const),
  { type: 'relayLinkCloseAsked' },
  { type: 'relayLinkOpened' },
  { type: 'relayLinkAdmitted' },
  ...BOOLS.flatMap((isRefusedByRelay) =>
    BOOLS.flatMap((isRefusedForVersion) =>
      BOOLS.map((isRefusedForPageVersion) => ({ type: 'relayLinkClosed', isRefusedByRelay, isRefusedForVersion, isRefusedForPageVersion }) as const),
    ),
  ),
  { type: 'relayRetryDelayPassed' },
]

// Spec: SF-12, SF-16, SF-18, T-296
describe('table-driven agent API step equals the hand-written step on every state x event', () => {
  const cases = ENABLINGS.flatMap((e) =>
    LINKS.flatMap((l) => EVENTS.map((ev) => [{ currentAgentApiEnablingState: e, currentAgentApiRelayLinkState: l }, ev] as const)),
  )
  it.each(cases.map((c, at) => [at, c[0], c[1]] as const))('case %i', (_at, values: AgentApiValues, event: AgentApiValuesEvent) => {
    const legacy = legacyStepAgentApiValues(values, event)
    const table = stepAgentApiValues(values, event)
    expect(table.state).toEqual(legacy.state)
    expect(table.effects).toEqual(legacy.effects)
    if (legacy.state === values) expect(table.state).toBe(values)
    if (legacy.effects === NO_EFFECTS) expect(table.effects).toBe(NO_EFFECTS)
    for (const field of ['currentAgentApiEnablingState', 'currentAgentApiRelayLinkState'] as const) {
      if (legacy.state[field] === values[field]) expect(table.state[field]).toBe(values[field])
    }
  })
})
