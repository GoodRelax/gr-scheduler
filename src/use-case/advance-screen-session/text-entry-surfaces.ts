// AdvanceScreenSession -- what the table cannot say about the two surfaces whose typed text the shell checks (U-60, U-69).
//
// @unit      UF-246   (docs/spec/05-07-design.md, table T-075)
// @component AdvanceScreenSession, layer UseCase (table T-062)
// @purity    pure

import type { ScreenValuesEvent } from './screen-values'

// Spec: WM-3, WM-6, WM-8, WM-9, WM-10, AG-14, RS-99, S-99g
// Why: the table steps these nine events (SF-12); the shell's check of the typed text answers with the next one.
export const TEXT_ENTRY_EVENT_TYPES = [
  'watermarkEntryPressed', 'watermarkUnlockAnswered', 'watermarkUnlockMatched', 'watermarkUnlockMismatched',
  'relayConnectionAsked', 'relayConnectionAnswered', 'relayAddressMatched', 'relayAddressMismatched',
  'relayConnectionWithdrawn',
] as const satisfies readonly ScreenValuesEvent['type'][]

// Spec: AG-14
// Why: the two entrances carry no surface name, so the surface each opens is the one value the table cannot copy.
export const SURFACE_OPENED_BY: { readonly [T in ScreenValuesEvent['type']]?: string } = {
  watermarkEntryPressed: 'U-60',
  relayConnectionAsked: 'U-69',
}

// Why: the parts of a screen file that moves no event onto the shared step; the five files read this one value.
export const NO_TABLE_PARTS = { carried: {}, effects: {}, root: {} } as const
