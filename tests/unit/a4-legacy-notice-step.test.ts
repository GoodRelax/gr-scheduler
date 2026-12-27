// Unit tests: A4 commit 1 only -- the table-driven notices step answers every case as the hand-written step it replaced.

import { describe, expect, it } from 'vitest'

import {
  stepNoticeValues,
  type ChangeDeliveryState,
  type NoticeDisplayState,
  type NoticeValues,
  type NoticeValuesEvent,
  type StandingNotice,
} from '../../src/use-case/advance-screen-session/notice-values'
import { NOTICE_WORDS_ROW_OF_REASON } from '../../src/use-case/advance-screen-session/advance-screen-session'
import { NO_EFFECTS } from '../../src/use-case/step-by-table/step-by-table'
import { stepNoticeValues as legacyStepNoticeValues } from './a4-legacy/notice-values'

// Why: a timed card (RS-23), a hidden reason (RS-19), shown reasons (RS-1), two reasons sharing one row's words (RS-6, RS-7), the caller-named reasons (RS-106), and one the roster does not hold.
const REASONS = ['RS-23', 'RS-19', 'RS-1', 'RS-6', 'RS-7', 'RS-106', 'RS-107', 'RS-33', 'RS-ZZ'] as const
const CALLERS = [null, 'A', 'B'] as const

const POOL: readonly StandingNotice[] = [
  { reason: 'RS-23', affectedCount: null },
  { reason: 'RS-1', affectedCount: 2 },
  { reason: 'RS-6', affectedCount: 1 },
  { reason: 'RS-7', affectedCount: null },
  { reason: 'RS-106', affectedCount: null, callerName: 'A' },
  { reason: 'RS-106', affectedCount: 3, callerName: 'B' },
  { reason: 'RS-33', affectedCount: 4 },
  { reason: 'RS-ZZ', affectedCount: null },
]

// Why: every ordered list of up to 3 notices from the pool, repeats included, so the gathering and the removal meet each order and each repeat.
function listsOf(depth: number): readonly (readonly StandingNotice[])[] {
  if (depth === 0) return [[]]
  const shorter = listsOf(depth - 1)
  return [[], ...shorter.flatMap((list) => POOL.map((one) => [...list, one]))].filter((list, at, all) => all.findIndex((x) => x.length === list.length && x.every((y, i) => y === list[i])) === at)
}

// Why: raising a notice gathers the one with the same key (NT-3), so no standing list holds one key twice; a list that does is a state the machine never reaches.
function holdsOneKeyTwice(list: readonly StandingNotice[]): boolean {
  const keys = list.map((one) => JSON.stringify([NOTICE_WORDS_ROW_OF_REASON[one.reason as keyof typeof NOTICE_WORDS_ROW_OF_REASON] ?? one.reason, one.callerName ?? null]))
  return new Set(keys).size !== keys.length
}

const DISPLAYS: readonly NoticeDisplayState[] = [
  { kind: 'hidden' },
  ...listsOf(3).filter((list) => list.length > 0 && !holdsOneKeyTwice(list)).map((standing): NoticeDisplayState => ({ kind: 'shown', standing })),
]
const DELIVERIES: readonly ChangeDeliveryState[] = [{ kind: 'idle' }, { kind: 'delivering' }]

const EVENTS: readonly NoticeValuesEvent[] = [
  ...REASONS.flatMap((reason) =>
    ([null, 2] as const).flatMap((affectedCount) => CALLERS.map((callerName) => ({ type: 'noticeRaised', reason, affectedCount, callerName }) as const)),
  ),
  ...REASONS.map((reason) => ({ type: 'noticeTimeElapsed', reason }) as const),
  { type: 'newestNoticeDismissAsked' },
  ...REASONS.flatMap((reason) => CALLERS.map((callerName) => ({ type: 'noticeDismissPressed', reason, callerName }) as const)),
  { type: 'documentReplaced' },
  { type: 'changeDelivered', silentWatchers: 0 },
  { type: 'changeDelivered', silentWatchers: 2 },
]

// Spec: SF-12, SF-16, SF-18, T-286
describe('table-driven notices step equals the hand-written step on every state x event', () => {
  for (const type of new Set(EVENTS.map((event) => event.type))) {
    it(`event ${type}`, () => {
      const different: string[] = []
      let cases = 0
      for (const display of DISPLAYS) {
        for (const delivery of DELIVERIES) {
          const values: NoticeValues = { currentNoticeDisplayState: display, currentChangeDeliveryState: delivery }
          for (const event of EVENTS.filter((one) => one.type === type)) {
            cases += 1
            const legacy = legacyStepNoticeValues(values, event)
            const table = stepNoticeValues(values, event)
            const same =
              JSON.stringify(table.state) === JSON.stringify(legacy.state) &&
              JSON.stringify(table.effects) === JSON.stringify(legacy.effects) &&
              (legacy.state !== values || table.state === values) &&
              (legacy.effects !== NO_EFFECTS || table.effects === NO_EFFECTS) &&
              (legacy.state.currentNoticeDisplayState !== display || table.state.currentNoticeDisplayState === display) &&
              (legacy.state.currentChangeDeliveryState !== delivery || table.state.currentChangeDeliveryState === delivery)
            if (!same) different.push(JSON.stringify({ values, event, legacy, table }))
          }
        }
      }
      expect(cases).toBeGreaterThan(0)
      expect(different.slice(0, 3)).toEqual([])
    })
  }
})
