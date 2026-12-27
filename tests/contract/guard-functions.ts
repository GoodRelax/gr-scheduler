// File: guard-functions: Test-side bodies of the named functions of guardLanguage (state-machines.json), written from the specification.

import { readRepoFile } from '../spec-files'
import { join } from 'node:path'

export type GuardFunction = (...args: readonly unknown[]) => unknown

const ROSTER = (
  JSON.parse(readRepoFile(join(process.cwd(), 'docs', 'spec', '_source', 'notification-reasons.json'), 'utf8')) as {
    readonly reasons: readonly { readonly id: string; readonly display: string; readonly wordsOf?: string }[]
  }
).reasons

// Spec: FR-076, NT-2, T-233
export function notificationDisplay(reason: unknown): string | null {
  return ROSTER.find((row) => row.id === reason)?.display ?? null
}

// Spec: NT-3, T-233
// Why: the row whose words a reason borrows, or the reason itself.
function wordsRow(reason: unknown): unknown {
  return ROSTER.find((row) => row.id === reason)?.wordsOf ?? reason
}

// Spec: NT-8, NT-2
export function reasonsOf(standing: unknown): readonly unknown[] {
  if (standing === null) return []
  if (!Array.isArray(standing)) throw new Error(`reasonsOf: ${JSON.stringify(standing)} is not a list of notifications`)
  return standing.map((card: unknown) => {
    const reason = (card as Record<string, unknown> | null)?.['reason']
    if (reason === undefined) throw new Error(`reasonsOf: a standing notification without a reason: ${JSON.stringify(card)}`)
    return reason
  })
}

// Spec: NT-3, FR-076, AG-12
// Why: the pair of the words row and the caller name, which only RS-106 and RS-107 carry.
export function standingKey(reason: unknown, callerName: unknown): string {
  return JSON.stringify([wordsRow(reason), callerName ?? null])
}

// Spec: NT-3, AG-12
// Why: one standingKey per standing card; null reads as empty.
export function standingKeysOf(standing: unknown): readonly string[] {
  if (standing === null) return []
  return reasonsOf(standing).map((reason, at) => standingKey(reason, ((standing as readonly Record<string, unknown>[])[at] ?? {})['callerName']))
}

const MINUTES_PER_DAY = 1440
const MINUTES_PER_HOUR = 60
const TIME_OF_DAY = /^(\d{1,2}):(\d{2})$/

function minutesOf(text: unknown, isEnd: boolean): number | null {
  const m = typeof text === 'string' ? TIME_OF_DAY.exec(text) : null
  if (m === null) return null
  const minutes = Number(m[1]) * MINUTES_PER_HOUR + Number(m[2])
  if (Number(m[2]) >= MINUTES_PER_HOUR || minutes > MINUTES_PER_DAY) return null
  return isEnd && minutes === 0 ? MINUTES_PER_DAY : minutes
}

// Spec: WC-10, WC-8, IV-24, IV-17
// Why: the time ranges and the weekdays of WC-10 are read here; an exception-day draft is refused
// loudly rather than half-read, so a scene must keep its exceptions empty.
export function calendarDraftRefusals(draft: unknown): readonly string[] {
  if (draft === null) return []
  const d = draft as { workingDayTypes?: readonly unknown[]; ranges?: readonly { start: unknown; end: unknown }[]; exceptions?: readonly unknown[] }
  if (d.workingDayTypes === undefined || d.ranges === undefined || d.exceptions === undefined) {
    throw new Error(`calendarDraftRefusals: a draft this test cannot read: ${JSON.stringify(draft)}`)
  }
  if (d.exceptions.length > 0) throw new Error('calendarDraftRefusals: exception days are outside what this test reads of WC-10')
  const refusals: string[] = []
  const spans: { start: number; end: number }[] = []
  for (const range of d.ranges) {
    const start = minutesOf(range.start, false)
    const end = minutesOf(range.end, true)
    if (start === null || end === null) {
      refusals.push('timeNotReadable')
      continue
    }
    if (start >= end) refusals.push('startNotBeforeEnd')
    else spans.push({ start, end })
  }
  for (const [i, a] of spans.entries()) {
    if (spans.slice(i + 1).some((b) => a.start < b.end && b.start < a.end)) refusals.push('rangesOverlap')
  }
  if (d.workingDayTypes.length === 0) refusals.push('noWorkingWeekday')
  return refusals
}

// Spec: AG-12
// Why: design-mcp-relay.md section 5 waits 1 s, 2 s, 4 s and 8 s before the retries, at most 4 of them;
// triesMade counts the retries already started, so the list is read at that index and runs out after 4.
const RELAY_RETRY_DELAYS_MS: readonly number[] = [1000, 2000, 4000, 8000]

export function relayRetryDelayAfter(triesMade: unknown): number | null {
  if (typeof triesMade !== 'number' || !Number.isInteger(triesMade) || triesMade < 0) {
    throw new Error(`relayRetryDelayAfter: ${JSON.stringify(triesMade)} is not a count of tries`)
  }
  return RELAY_RETRY_DELAYS_MS[triesMade] ?? null
}

export type TreeRow = { readonly id: string; readonly parentId: string | null }

// Spec: HR-3, HR-1a, SJ-2, HR-7, TD-6
export function treeFunctions(
  rows: readonly TreeRow[],
  settings: Readonly<Record<string, unknown>>,
): Readonly<Record<string, GuardFunction>> {
  return {
    ancestors: (id: unknown): readonly string[] => {
      const out: string[] = []
      let at = rows.find((r) => r.id === id)?.parentId ?? null
      while (at !== null) {
        out.push(at)
        const parentId: string | null = rows.find((r) => r.id === at)?.parentId ?? null
        at = parentId
      }
      return out
    },
    childTaskGroups: (id: unknown): readonly TreeRow[] => rows.filter((r) => r.parentId === id),
    setting: (row: unknown): unknown => {
      if (typeof row !== 'string' || !(row in settings)) throw new Error(`setting: no value given for ${String(row)}`)
      return settings[row]
    },
  }
}

export const GUARD_FUNCTIONS: Readonly<Record<string, GuardFunction>> = {
  notificationDisplay,
  reasonsOf,
  standingKey,
  standingKeysOf,
  calendarDraftRefusals,
  relayRetryDelayAfter,
}
