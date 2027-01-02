// File: AdvanceScreenSession: AgentApiValues: the Agent API region of the session and its transitions.
// @unit      UF-125  (docs/spec/05-07-design.md, table T-075)
// @component AdvanceScreenSession, layer UseCase (table T-062)
// @purity    pure
// Generated region below the carried-value and effect types: docs/spec/_source/state-machines.json. Do not edit by hand; npm run gen.

import { regionTable, stepByTable, type EffectBuilders, type Step } from '../step-by-table/step-by-table'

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
  | { readonly type: Exclude<AgentApiValuesEffectName, 'raiseNotification' | 'startRelayRetryTimer'> }
  | { readonly type: 'raiseNotification'; readonly reason: 'RS-20' | 'RS-90' | 'RS-100' | 'RS-104' | 'RS-105' | 'RS-106' }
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
  | 'raiseNotification'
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

const REGION_TABLE = regionTable<AgentApiValues, AgentApiValuesEvent, AgentApiValuesEffect, AgentApiValuesGuardName, AgentApiValuesTableParts>({
  machines: [
    {
      name: 'agentApiEnablingStateMachine',
      holder: 'currentAgentApiEnablingState',
      states: {
        disabled: {},
        enabled: {},
      },
      cells: {
        agentApiEntryPressed: {
          disabled: [
            { to: 'enabled' },
          ],
          enabled: [
            { to: 'disabled', effect: { type: 'raiseNotification', reason: 'RS-20' } },
          ],
        },
        rememberedEnablingLoaded: {
          disabled: [
            { guard: [{ name: 'isRememberedEnabled' }], to: 'enabled', effect: { type: 'raiseNotification', reason: 'RS-105' } },
          ],
        },
      },
    },
    {
      name: 'agentApiRelayLinkStateMachine',
      holder: 'currentAgentApiRelayLinkState',
      states: {
        unlinked: {},
        opening: { carries: ['isAimedByDialog'], entry: { effect: 'openRelaySocket' } },
        linked: {},
        waitingToRetry: { carries: ['triesMade'], entry: { effect: 'startRelayRetryTimer' } },
        retrying: { carries: ['triesMade'], entry: { effect: 'openRelaySocket' } },
        relinked: { carries: ['triesMade'] },
        admitted: {},
      },
      cells: {
        relayLinkOpenAsked: {
          unlinked: [
            { to: 'opening' },
          ],
        },
        relayLinkOpened: {
          opening: [
            { to: 'linked' },
          ],
          retrying: [
            { to: 'relinked' },
          ],
        },
        relayLinkClosed: {
          opening: [
            { guard: [{ name: 'isTryAimedByDialog' }, { name: 'isRefusedForVersion', not: true }], to: 'unlinked', effect: { type: 'raiseNotification', reason: 'RS-100' } },
            { guard: [{ name: 'isTryAimedByDialog', not: true }, { name: 'isRefusedForVersion', not: true }], to: 'unlinked' },
            { guard: [{ name: 'isRefusedForVersion' }, { name: 'isRefusedForPageVersion', not: true }], to: 'unlinked', effect: 'raiseRelayVersionQuestion' },
            { guard: [{ name: 'isRefusedForVersion' }, { name: 'isRefusedForPageVersion' }], to: 'unlinked', effect: 'raisePageVersionQuestion' },
          ],
          linked: [
            { guard: [{ name: 'isRefusedForVersion' }, { name: 'isRefusedForPageVersion', not: true }], to: 'unlinked', effect: 'raiseRelayVersionQuestion' },
            { guard: [{ name: 'isRefusedForVersion' }, { name: 'isRefusedForPageVersion' }], to: 'unlinked', effect: 'raisePageVersionQuestion' },
            { guard: [{ name: 'isRefusedForVersion', not: true }, { name: 'isRefusedByRelay', not: true }], to: 'waitingToRetry' },
            { guard: [{ name: 'isRefusedForVersion', not: true }, { name: 'isRefusedByRelay' }], to: 'unlinked', effect: { type: 'raiseNotification', reason: 'RS-104' } },
          ],
          retrying: [
            { guard: [{ name: 'isRefusedForVersion' }, { name: 'isRefusedForPageVersion', not: true }], to: 'unlinked', effect: 'raiseRelayVersionQuestion' },
            { guard: [{ name: 'isRefusedForVersion' }, { name: 'isRefusedForPageVersion' }], to: 'unlinked', effect: 'raisePageVersionQuestion' },
            { guard: [{ name: 'isRefusedForVersion', not: true }, { name: 'hasRetryLeft' }], to: 'waitingToRetry' },
            { guard: [{ name: 'isRefusedForVersion', not: true }, { name: 'hasRetryLeft', not: true }], to: 'unlinked', effect: { type: 'raiseNotification', reason: 'RS-90' } },
          ],
          relinked: [
            { guard: [{ name: 'isRefusedForVersion' }, { name: 'isRefusedForPageVersion', not: true }], to: 'unlinked', effect: 'raiseRelayVersionQuestion' },
            { guard: [{ name: 'isRefusedForVersion' }, { name: 'isRefusedForPageVersion' }], to: 'unlinked', effect: 'raisePageVersionQuestion' },
            { guard: [{ name: 'isRefusedForVersion', not: true }, { name: 'hasRetryLeft' }], to: 'waitingToRetry' },
            { guard: [{ name: 'isRefusedForVersion', not: true }, { name: 'hasRetryLeft', not: true }], to: 'unlinked', effect: { type: 'raiseNotification', reason: 'RS-90' } },
          ],
          admitted: [
            { to: 'waitingToRetry' },
          ],
        },
        relayRetryDelayPassed: {
          waitingToRetry: [
            { to: 'retrying' },
          ],
        },
        relayLinkAdmitted: {
          linked: [
            { to: 'admitted' },
          ],
          relinked: [
            { to: 'admitted', effect: { type: 'raiseNotification', reason: 'RS-106' } },
          ],
        },
        relayLinkCloseAsked: {
          opening: [
            { to: 'unlinked', effect: 'closeRelayLink' },
          ],
          linked: [
            { to: 'unlinked', effect: 'closeRelayLink' },
          ],
          waitingToRetry: [
            { to: 'unlinked', effect: 'closeRelayLink' },
          ],
          retrying: [
            { to: 'unlinked', effect: 'closeRelayLink' },
          ],
          relinked: [
            { to: 'unlinked', effect: 'closeRelayLink' },
          ],
          admitted: [
            { to: 'unlinked', effect: 'closeRelayLink' },
          ],
        },
      },
    },
  ],
  root: {
    agentApiEntryPressed: [
      { effect: 'storeAgentApiEnabling' },
    ],
  },
  guards: {
    isRememberedEnabled: (_values, event) => AGENT_API_VALUES_GUARDS.isRememberedEnabled(event as Extract<AgentApiValuesEvent, { readonly type: 'rememberedEnablingLoaded' }>),
    isRefusedByRelay: (_values, event) => AGENT_API_VALUES_GUARDS.isRefusedByRelay(event as Extract<AgentApiValuesEvent, { readonly type: 'relayLinkClosed' }>),
    hasRetryLeft: (values, _event) => AGENT_API_VALUES_GUARDS.hasRetryLeft(values),
    isTryAimedByDialog: (values, _event) => AGENT_API_VALUES_GUARDS.isTryAimedByDialog(values),
    isRefusedForVersion: (_values, event) => AGENT_API_VALUES_GUARDS.isRefusedForVersion(event as Extract<AgentApiValuesEvent, { readonly type: 'relayLinkClosed' }>),
    isRefusedForPageVersion: (_values, event) => AGENT_API_VALUES_GUARDS.isRefusedForPageVersion(event as Extract<AgentApiValuesEvent, { readonly type: 'relayLinkClosed' }>),
  },
})

type AgentApiValuesTableParts = {
  readonly carried: {
    readonly 'agentApiRelayLinkStateMachine.waitingToRetry': (values: AgentApiValues, event: Extract<AgentApiValuesEvent, { readonly type: 'relayLinkClosed' }>) => Pick<AgentApiValuesStateCarried, 'triesMade'>
    readonly 'agentApiRelayLinkStateMachine.retrying': (values: AgentApiValues, event: Extract<AgentApiValuesEvent, { readonly type: 'relayRetryDelayPassed' }>) => Pick<AgentApiValuesStateCarried, 'triesMade'>
  }
  readonly effects: EffectBuilders<AgentApiValues, AgentApiValuesEvent, AgentApiValuesEffect, {
    readonly storeAgentApiEnabling: 'agentApiEntryPressed'
    readonly openRelaySocket: 'relayLinkOpenAsked' | 'relayRetryDelayPassed'
    readonly raiseRelayVersionQuestion: 'relayLinkClosed'
    readonly raisePageVersionQuestion: 'relayLinkClosed'
    readonly startRelayRetryTimer: 'relayLinkClosed'
    readonly closeRelayLink: 'relayLinkCloseAsked'
  }>
  readonly root: Record<never, never>
}
// </generated>

type AgentApiStep = Step<AgentApiValues, AgentApiValuesEffect>

export const emptyAgentApiValues: AgentApiValues = { ...AGENT_API_VALUES_INITIAL_AXES }

// Why: four tries 15 s apart decide within a minute whether the page reconnected (BGQA83 Q5); hasRetryLeft reads the length.
const RELAY_RETRY_DELAYS_MS = [15_000, 15_000, 15_000, 15_000] as const

/** @purity pure */
function relayRetryDelayAfter(triesMade: number | null): number | null {
  return triesMade === null ? null : ((RELAY_RETRY_DELAYS_MS as readonly number[])[triesMade] ?? null)
}

/** @purity pure */
// Why: only the three retry states carry a count; every other state starts a fresh count at 0 (CR-890).
function triesMadeOf(link: AgentApiRelayLinkState): number {
  return link.kind === 'waitingToRetry' || link.kind === 'retrying' || link.kind === 'relinked' ? link.triesMade : 0
}

const AGENT_API_PARTS: AgentApiValuesTableParts = {
  carried: {
    'agentApiRelayLinkStateMachine.waitingToRetry': (values) => ({ triesMade: triesMadeOf(values.currentAgentApiRelayLinkState) }),
    'agentApiRelayLinkStateMachine.retrying': (values) => ({ triesMade: triesMadeOf(values.currentAgentApiRelayLinkState) + 1 }),
  },
  effects: {
    // Why: the ?? value is never read, because hasRetryLeft stops a row with no delay left; it only gives the type a number.
    startRelayRetryTimer: (_values, _event, after) => ({
      type: 'startRelayRetryTimer',
      delayMs: relayRetryDelayAfter(triesMadeOf(after.currentAgentApiRelayLinkState)) ?? RELAY_RETRY_DELAYS_MS[0],
    }),
  },
  root: {},
}

// Spec: SF-2, SF-8, SF-12, T-296, FR-365
/** @purity pure */
export function stepAgentApiValues(values: AgentApiValues, event: AgentApiValuesEvent): AgentApiStep {
  return stepByTable(REGION_TABLE, AGENT_API_PARTS, values, event)
}
