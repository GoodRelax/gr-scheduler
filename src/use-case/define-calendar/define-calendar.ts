// File: DefineCalendar: makes the commands of use case UC-019 that change the document's time zone from the time zone draft.
// @unit      UF-307  (docs/spec/05-07-design.md, table T-075)
// @component DefineCalendar, layer UseCase (table T-062)
// @purity    pure
// @publishes table T-064 row PI-61

import type { Document } from '../../entity/document-model/document/document'
import { scheduleDataZoneKeyOf, viewTimeZoneInEffectOf } from '../../entity/document-model/schedule/schedule'
import { baseChangeCommandsOf, settingsOf, type DocumentCommand } from '../edit-document/edit-document'

// Spec: CP-61, FR-156, FO-14, CM-94, CM-111, UN-13
/** @purity pure */
export function baseChangeCommandsOfDraft(
  draft: { readonly chosenRegion: string; readonly chosenWay: Parameters<typeof baseChangeCommandsOf>[2] },
  document: Document,
): readonly DocumentCommand[] {
  const scheduleDataTimeZone = scheduleDataZoneKeyOf(document.scheduleData)
  const viewRegion = viewTimeZoneInEffectOf(scheduleDataTimeZone, settingsOf(document).viewTimeZone)
  const held = { scheduleDataTimeZone, viewTimeZone: viewRegion === scheduleDataTimeZone ? null : viewRegion }
  return baseChangeCommandsOf(held, draft.chosenRegion, draft.chosenWay)
}
