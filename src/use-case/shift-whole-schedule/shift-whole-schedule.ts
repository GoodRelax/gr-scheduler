// File: ShiftWholeSchedule: tells whether a bundle of writes is the whole schedule shift of use case UC-020.
// @unit      UF-308  (docs/spec/05-07-design.md, table T-075)
// @component ShiftWholeSchedule, layer UseCase (table T-062)
// @purity    pure
// @publishes table T-064 row PI-62

import type { DocumentCommand } from '../edit-document/edit-document'

// Spec: CP-62, FR-159
/** @purity pure */
export function isWholeScheduleShiftWrite(writes: readonly (readonly DocumentCommand[])[]): boolean {
  return writes.some((bundle) => bundle.some((command) => command.type === 'shiftScheduleToStartDay'))
}
