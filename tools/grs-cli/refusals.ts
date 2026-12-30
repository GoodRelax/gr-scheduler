// File: refusals: Decides the reason and the answer of every refusal that GRS CLI makes itself.

import type { Refusal } from '../../src/adapter/agent-api-endpoint/agent-api-members'
import { relayRefusalResult } from '../../src/adapter/mcp-tool-translator/mcp-tool-translator'

// Spec: IMPS-2242, IMPS-2245, IMPS-2255, IMPS-2256, IMPS-2257, IMPS-2267
const REASON_OF_CAUSE = Object.freeze({
  scheduleNotUtf8: 'openedFileUnreadable',
  argumentNotUtf8: 'malformedRequest',
  editedScheduleInvalid: 'documentInvalid',
  scheduleChanged: 'fileChanged',
  exportNameRefused: 'badFileName',
  exportExists: 'fileExists',
})

export interface CliRefusal {
  readonly cause: keyof typeof REASON_OF_CAUSE
  readonly message: string
  readonly fileName?: string
  readonly documentFaults?: NonNullable<Refusal['documentFaults']>
}

export class CliRefusalError extends Error {
  /** @purity pure */
  constructor(readonly refusal: CliRefusal) {
    super(refusal.message)
  }
}

// Temporary: the refusal shape of GRS Relay with refusedBy relay. Until: the owner answers BGQA142 question 1-2 and IMPS-2264 holds the shape.
/** @purity pure */
export function refusalAnswerOf({ cause, message, ...details }: CliRefusal, member: string): Readonly<Record<string, unknown>> {
  return relayRefusalResult(REASON_OF_CAUSE[cause], message, { member, ...details }).structuredContent ?? {}
}
