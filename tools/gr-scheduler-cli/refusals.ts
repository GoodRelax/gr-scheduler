// File: refusals: Decides the side, the reason and the answer of every refusal that GoodRelax Scheduler Command Line Interface makes itself.

import type { Refusal } from '../../src/adapter/agent-api-endpoint/agent-api-members'

// Spec: IMPS-2269
const REFUSAL_OF_CAUSE = Object.freeze({
  scheduleUnreadable: { refusedBy: 'page', reason: 'openedFileUnreadable' },
  scheduleSchemaInvalid: { refusedBy: 'page', reason: 'schemaViolation' },
  scheduleProgressInvalid: { refusedBy: 'page', reason: 'documentInvalid' },
  scheduleCheckFailed: { refusedBy: 'page', reason: 'documentInvalid' },
  scheduleVersionTooNew: { refusedBy: 'page', reason: 'grsJsonVersionTooNew' },
  editedScheduleInvalid: { refusedBy: 'page', reason: 'documentInvalid' },
  stampMissing: { refusedBy: 'page', reason: 'malformedRequest' },
  argumentMalformed: { refusedBy: 'relay', reason: 'malformedRequest' },
  exportNameRefused: { refusedBy: 'relay', reason: 'badFileName' },
  exportExists: { refusedBy: 'relay', reason: 'fileExists' },
  scheduleChanged: { refusedBy: 'relay', reason: 'fileChanged' },
  fileNotWritten: { refusedBy: 'relay', reason: 'saveFolderUnavailable' },
} as const)

type RefusalDetails = Partial<Pick<Refusal,
  'stamp' | 'documentFaults' | 'newestKnownGrsJsonVersion' | 'jsonPointer' | 'fileName' | 'existingFilePath' | 'saveFolderPath'>>

export interface CliRefusal {
  readonly cause: keyof typeof REFUSAL_OF_CAUSE
  readonly message: string
  readonly details?: RefusalDetails
}

export class CliRefusalError extends Error {
  /** @purity pure */
  constructor(readonly refusal: CliRefusal) {
    super(refusal.message)
  }
}

/** @purity pure */
export function refusalAnswerOf({ cause, message, details = {} }: CliRefusal, member: string) {
  const { refusedBy, reason } = REFUSAL_OF_CAUSE[cause]
  return { isAccepted: false, refusal: { refusedBy, member, reason, message, ...details } }
}
