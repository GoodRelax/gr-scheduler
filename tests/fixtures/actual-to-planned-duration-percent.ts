// File: actual-to-planned-duration-percent: the actual to planned duration percent of one task of a document, counted as the screen counts it.
// @purity pure

import type { Document } from '../../src/entity/document-model/document/document'
import { workingCalendarOf } from '../../src/entity/document-model/schedule/schedule'
import { actualToPlannedDurationPercent } from '../../src/use-case/edit-document/actual-to-planned-duration-percent'

// Spec: UF-75, FR-012, IMPS-459
// Why: GRS JSON holds no percent (CR-949); a test reads the percent through the one unit that counts it, over the document's calendar.
/** @purity pure */
export function percentOfUid(document: Document, uid: number): number | undefined {
  const task = (document.scheduleData.tasks ?? []).find((one) => one.uid === uid)
  return task === undefined ? undefined : actualToPlannedDurationPercent(workingCalendarOf(document.scheduleData), task)
}
