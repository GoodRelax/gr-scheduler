// File: AdvanceScreenSession: AgentApiValues: the Agent API region of the session and its transitions.
// @unit      UF-125  (docs/spec/05-07-design.md, table T-075)
// @component AdvanceScreenSession, layer UseCase (table T-062)
// @purity    pure
// Generated region below the carried-value and effect types: docs/spec/_source/state-machines.json. Do not edit by hand; npm run gen.

import { NO_EFFECTS, unchanged, type Step } from '../step-by-table/step-by-table'

export interface AgentApiValuesStateCarried {
  readonly triesMade: number
  readonly isAimedByDialog: boolean
}

export interface AgentApiValuesEventCarried {
  readonly isRememberedEnabled: boolean
  readonly isRefusedByRelay: boolean
  readonly isAimedByDialog: boolean
  readonly isRefusedForVersion: boolean
  readonly isRefusedForPageVersion: boolean
}

export type AgentApiValuesEffect =
  | { readonly type: Exclude<AgentApiValuesEffectName, 'raiseNotice' | 'startRelayRetryTimer'> }
  | { readonly type: 'raiseNotice'; readonly reason: 'RS-20' | 'RS-90' | 'RS-100' | 'RS-104' | 'RS-105' | 'RS-106' }
  | { readonly type: 'startRelayRetryTimer'; readonly delayMs: number }

// <generated -- do not edit by hand>
// From docs/spec/_source/state-machines.json, region agentApi (table T-296).
// Rebuild: npm run gen (tools/generate_state_machine_types.py).

export type AgentApiValuesKey =
  | 'agentApi'
  | 'agentApiEnablingStateMachine.disabled'
  | 'agentApiEnablingStateMachine.enabled'
  | 'agentApiRelayLinkStateMachine.unlinked'
  | 'agentApiRelayLinkStateMachine.opening'
  | 'agentApiRelayLinkStateMachine.linked'
  | 'agentApiRelayLinkStateMachine.waitingToRetry'
  | 'agentApiRelayLinkStateMachine.retrying'
  | 'agentApiRelayLinkStateMachine.relinked'
  | 'agentApiRelayLinkStateMachine.admitted'

export type AgentApiEnablingState =
  | { readonly kind: 'disabled' }
  | { readonly kind: 'enabled' }

export type AgentApiRelayLinkState =
  | { readonly kind: 'unlinked' }
  | { readonly kind: 'opening'; readonly isAimedByDialog: AgentApiValuesStateCarried['isAimedByDialog'] }
  | { readonly kind: 'linked' }
  | { readonly kind: 'waitingToRetry'; readonly triesMade: AgentApiValuesStateCarried['triesMade'] }
  | { readonly kind: 'retrying'; readonly triesMade: AgentApiValuesStateCarried['triesMade'] }
  | { readonly kind: 'relinked'; readonly triesMade: AgentApiValuesStateCarried['triesMade'] }
  | { readonly kind: 'admitted' }

export interface AgentApiValues {
  readonly currentAgentApiEnablingState: AgentApiEnablingState
  readonly currentAgentApiRelayLinkState: AgentApiRelayLinkState
}

export type AgentApiValuesAxes = Omit<AgentApiValues, never>

export type AgentApiValuesEvent =
  | { readonly type: 'agentApiEntryPressed' }
  | { readonly type: 'rememberedEnablingLoaded'; readonly isRememberedEnabled: AgentApiValuesEventCarried['isRememberedEnabled'] }
  | { readonly type: 'relayLinkOpenAsked'; readonly isAimedByDialog: AgentApiValuesEventCarried['isAimedByDialog'] }
  | { readonly type: 'relayLinkCloseAsked' }
  | { readonly type: 'relayLinkOpened' }
  | { readonly type: 'relayLinkAdmitted' }
  | { readonly type: 'relayLinkClosed'; readonly isRefusedByRelay: AgentApiValuesEventCarried['isRefusedByRelay']; readonly isRefusedForVersion: AgentApiValuesEventCarried['isRefusedForVersion']; readonly isRefusedForPageVersion: AgentApiValuesEventCarried['isRefusedForPageVersion'] }
  | { readonly type: 'relayRetryDelayPassed' }

export type AgentApiValuesEffectName =
  | 'storeAgentApiEnabling'
  | 'raiseNotice'
  | 'openRelaySocket'
  | 'raiseRelayVersionQuestion'
  | 'raisePageVersionQuestion'
  | 'startRelayRetryTimer'
  | 'closeRelayLink'

export type AgentApiValuesGuardName =
  | 'isRememberedEnabled'
  | 'isRefusedByRelay'
  | 'hasRetryLeft'
  | 'isTryAimedByDialog'
  | 'isRefusedForVersion'
  | 'isRefusedForPageVersion'

const agentApiEnablingStateMachine: { readonly initial: AgentApiEnablingState } = {
  initial: { kind: 'disabled' },
}

const agentApiRelayLinkStateMachine: { readonly initial: AgentApiRelayLinkState } = {
  initial: { kind: 'unlinked' },
}

const AGENT_API_VALUES_INITIAL_AXES: AgentApiValuesAxes = {
  currentAgentApiEnablingState: agentApiEnablingStateMachine.initial,
  currentAgentApiRelayLinkState: agentApiRelayLinkStateMachine.initial,
}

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
// </generated>

type AgentApiStep = Step<AgentApiValues, AgentApiValuesEffect>

type EventOf<T extends AgentApiValuesEvent['type']> = Extract<AgentApiValuesEvent, { readonly type: T }>

const ENABLED: AgentApiEnablingState = { kind: 'enabled' }

export const emptyAgentApiValues: AgentApiValues = { ...AGENT_API_VALUES_INITIAL_AXES }

// Why: the root cell stores the value after the press (S-99b); only turning it off tells RS-20 (FR-065).
/** @purity pure */
// Spec: FR-365
function onAgentApiEntryPressed(values: AgentApiValues): AgentApiStep {
  if (values.currentAgentApiEnablingState.kind === 'disabled') {
    return { state: { ...values, currentAgentApiEnablingState: ENABLED }, effects: [{ type: 'storeAgentApiEnabling' }] }
  }
  return {
    state: { ...values, currentAgentApiEnablingState: AGENT_API_VALUES_INITIAL_AXES.currentAgentApiEnablingState },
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

const UNLINKED: AgentApiRelayLinkState = AGENT_API_VALUES_INITIAL_AXES.currentAgentApiRelayLinkState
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

// Spec: SF-2, SF-8, T-296
/** @purity pure */
export function stepAgentApiValues(values: AgentApiValues, event: AgentApiValuesEvent): AgentApiStep {
  const handler = HANDLERS[event.type] as (values: AgentApiValues, event: AgentApiValuesEvent) => AgentApiStep
  return handler(values, event)
}

