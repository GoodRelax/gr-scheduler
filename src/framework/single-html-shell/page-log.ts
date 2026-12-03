// File: SingleHtmlShell: the page's levelled log, written to the browser console.
// @unit      UF-223  (docs/spec/05-07-design.md, table T-075)
// @component SingleHtmlShell, layer Framework (table T-062)
// @purity    non-pure

import type { HeldDocument } from '../../use-case/apply-document-change/apply-document-change'
import { agentChangeUnderReviewOf } from '../../use-case/consult-ai-on-schedule/consult-ai-on-schedule'

export type PageLogLevel = 'error' | 'warn' | 'info'

const PAGE_LOG_PREFIX = '[grs]'

// Why: one prefix and level per line, as the relay writes its own (design-mcp-relay.md 4), so a support reader can
// filter the console; the cause travels as its own argument so the console keeps its stack.
/** @purity non-pure */
export function writePageLog(level: PageLogLevel, text: string, cause?: unknown): void {
  const line = `${PAGE_LOG_PREFIX} [${level}] ${text}`
  const write = level === 'error' ? console.error : level === 'warn' ? console.warn : console.info
  if (cause === undefined) write(line)
  else write(line, cause)
}

// Spec: UC-013, FR-031
/** @purity non-pure */
export function logAgentChangeTakenBack(history: HeldDocument['history']): void {
  const change = agentChangeUnderReviewOf(history)
  if (change === null) return
  writePageLog('info', `the author takes back a change by ${change.editedBy}: ${change.commands.join(', ')}`)
}
