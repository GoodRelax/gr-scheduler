// AdvanceScreenSession -- the steps of the two surfaces whose typed text the shell checks (U-60, U-69).
//
// @unit      UF-246   (docs/spec/05-07-design.md, table T-075)
// @component AdvanceScreenSession, layer UseCase (table T-062)
// @purity    pure

import type { EventOf, ScreenStep, ScreenValues, ScreenValuesEffect } from './screen-values'
import { unchanged } from '../step-by-table/step-by-table'

type TextEntryEventType =
  | 'watermarkEntryPressed' | 'watermarkUnlockAnswered' | 'watermarkUnlockMatched' | 'watermarkUnlockMismatched'
  | 'relayConnectionAsked' | 'relayConnectionAnswered' | 'relayAddressMatched' | 'relayAddressMismatched'
  | 'relayConnectionWithdrawn'

// Why: the guards and step makers stay in screen-values.ts beside the generated region they are built from.
export interface TextEntrySurfaceTools {
  readonly guards: {
    readonly isWatermarkUnlockSurface: (values: ScreenValues) => boolean
    readonly isRelayConnectionSurface: (values: ScreenValues) => boolean
    readonly isProceeding: (event: EventOf<'watermarkUnlockAnswered' | 'relayConnectionAnswered'>) => boolean
  }
  readonly moved: (values: ScreenValues, patch: Partial<ScreenValues>, effects?: readonly ScreenValuesEffect[]) => ScreenStep
  readonly stayed: (values: ScreenValues, effects: readonly ScreenValuesEffect[]) => ScreenStep
  readonly surfaceOpenedOver: (values: ScreenValues, surfaceName: string, isPressed: boolean, isAnother: boolean) => ScreenStep
}

export type TextEntrySurfaceHandlers = {
  readonly [T in TextEntryEventType]: (values: ScreenValues, event: EventOf<T>) => ScreenStep
}

// Why: the parts of a screen file that moves no event onto the shared step; the five files read this one value.
export const NO_TABLE_PARTS = { carried: {}, effects: {}, root: {} } as const

const WATERMARK_UNLOCK_SURFACE = 'U-60'

const RELAY_CONNECTION_SURFACE = 'U-69'

const CLOSED: Partial<ScreenValues> = { currentOpenSurfaceState: { kind: 'closed' } }

// Spec: WM-3, WM-6, WM-8, WM-9, WM-10, AG-14, RS-99, S-99g
/** @purity pure */
export function textEntrySurfaceHandlersOf(tools: TextEntrySurfaceTools): TextEntrySurfaceHandlers {
  const { guards, moved, stayed, surfaceOpenedOver } = tools
  /** @purity pure */
  const closeRelayConnectionSurface = (values: ScreenValues): ScreenStep =>
    guards.isRelayConnectionSurface(values) ? moved(values, CLOSED) : unchanged(values)
  return {
    /** @purity pure */
    watermarkEntryPressed: (values) => {
      if (values.currentWatermarkDisplayState.kind === 'hidden') return moved(values, { currentWatermarkDisplayState: { kind: 'shown' } })
      return surfaceOpenedOver(values, WATERMARK_UNLOCK_SURFACE, true, !guards.isWatermarkUnlockSurface(values))
    },
    /** @purity pure */
    watermarkUnlockAnswered: (values, event) => {
      if (!guards.isWatermarkUnlockSurface(values)) return unchanged(values)
      return guards.isProceeding(event) ? stayed(values, [{ type: 'matchWatermarkUnlock' }]) : moved(values, CLOSED)
    },
    /** @purity pure */
    watermarkUnlockMatched: (values) => {
      if (values.currentWatermarkDisplayState.kind === 'hidden' || !guards.isWatermarkUnlockSurface(values)) return unchanged(values)
      return moved(values, { ...CLOSED, currentWatermarkDisplayState: { kind: 'hidden' } })
    },
    /** @purity pure */
    watermarkUnlockMismatched: (values) =>
      guards.isWatermarkUnlockSurface(values) ? stayed(values, [{ type: 'raiseNotice', reason: 'RS-41' }]) : unchanged(values),
    // Why: the shell asks after a press of IC-20 turned the Agent API on, on a page without a relay key, and again
    // after RS-100 (AG-14 (1) (5)).
    relayConnectionAsked: (values) =>
      surfaceOpenedOver(values, RELAY_CONNECTION_SURFACE, true, !guards.isRelayConnectionSurface(values)),
    // Why: Cancel leaves the Agent API enabled and connects nothing; Connect has the shell check the pasted address.
    /** @purity pure */
    relayConnectionAnswered: (values, event) => {
      if (!guards.isRelayConnectionSurface(values)) return unchanged(values)
      return guards.isProceeding(event) ? stayed(values, [{ type: 'checkRelayAddress' }]) : moved(values, CLOSED)
    },
    relayAddressMatched: closeRelayConnectionSurface,
    relayAddressMismatched: (values) =>
      guards.isRelayConnectionSurface(values) ? stayed(values, [{ type: 'raiseNotice', reason: 'RS-99' }]) : unchanged(values),
    // Why: the Agent API turned disabled, so the address the dialog asks for has no use; another surface stays open (AG-14).
    relayConnectionWithdrawn: closeRelayConnectionSurface,
  }
}
