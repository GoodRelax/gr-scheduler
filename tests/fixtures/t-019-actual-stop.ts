// File: t-019-actual-stop: gives a test task written as started and unfinished the actual stop that table T-019 asks of it.
// @purity pure

// Spec: T-019 (PA-2, PA-3, PA-4), IMPS-388, RS-120
// Why: before CR-949 a started task could omit its stop; T-019 now refuses that combination, so a test that writes a started
// task without a stop means the shortest actual GRS draws, which ends on the day it began (FR-011 counts that day as one).
// Trap: a date-only actualStart keeps a date-only stop, which the finish side reads as the end of the same day (WT-5).
/** @purity pure */
export function withT019ActualStop<T extends Readonly<Record<string, unknown>>>(task: T): T {
  const actualStart = task['actualStart']
  if (typeof actualStart !== 'string' || task['actualFinish'] !== undefined || task['actualStop'] !== undefined) return task
  const day = actualStart.slice(0, 10)
  return { ...task, actualStop: actualStart.length <= 10 ? day : `${day}T17:00:00` }
}
