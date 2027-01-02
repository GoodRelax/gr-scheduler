// File: cr-719-rs-78-to-rs-83-are-shown-and-rs-84-to-rs-88-leave-by-themselves.contract.test: CR-719 spec-only cases: RS-78 to RS-83 are shown until dismissed and RS-84 to RS-88 leave after S-542, as the display column of table T-233 says (FR-076, NT-2).

import { describe, expect, it } from 'vitest'

import {
  advanceScreenSession,
  emptyScreenSession,
  NOTIFICATION_DISPLAY_OF_REASON,
  type ScreenSession,
  type SessionEvent,
} from '../../src/use-case/advance-screen-session/advance-screen-session'
import { REQUIREMENTS, rowOf } from './cr-719-stage'

const FR_076_THE_COLUMN_HOLDS_IT = '`GRS` は、理由ごとに画面へどう出すかを、表 T-233 の「表示の仕方」の欄に従わせること。'
// Spec: IMPS-1132
const FR_076_NOT_DECIDED_AGAIN = '⚠️ 要求の本文は、「告げる」と書いていても、理由を出すかどうかを本文で決め直さない。'
const NT_2_ONLY_TIMED_ROWS = '`GRS` は、時間で消す通知を、表 T-233 の表示の仕方が「時間で消す」の理由の通知だけとすること'
const NT_2_GONE_AFTER_S_542 =
  'その通知が立ってから `_assets/tbl-settings.md` の 表 T-206 の `S-542` が経ったとき、`GRS` は、人の操作を待たずにその通知を消すこと'

const SHOWN = ['RS-78', 'RS-79', 'RS-80', 'RS-81', 'RS-82', 'RS-83'] as const
const TIMED = ['RS-84', 'RS-85', 'RS-86', 'RS-87', 'RS-88'] as const

describe('FR-076 / NT-2 -- the clauses this file is driven by still stand', () => {
  it.each([FR_076_THE_COLUMN_HOLDS_IT, FR_076_NOT_DECIDED_AGAIN, NT_2_ONLY_TIMED_ROWS, NT_2_GONE_AFTER_S_542])('%s', (clause) => {
    expect(REQUIREMENTS).toContain(clause)
  })

  it.each([
    ...SHOWN.map((row) => [row, '出す'] as const),
    ...TIMED.map((row) => [row, '時間で消す'] as const),
  ])('table T-233 prints %s with the display %s', (row, printed) => {
    expect(rowOf('T-233', row).by['表示の仕方']).toBe(printed)
  })
})

describe(`NOTIFICATION_DISPLAY_OF_REASON -- ${FR_076_THE_COLUMN_HOLDS_IT}`, () => {
  it.each(SHOWN)('%s is shown', (row) => {
    expect(NOTIFICATION_DISPLAY_OF_REASON[row]).toBe('show')
  })

  it.each(TIMED)('%s leaves by itself', (row) => {
    expect(NOTIFICATION_DISPLAY_OF_REASON[row]).toBe('autoDismiss')
  })
})

/** @purity pure */
function standing(session: ScreenSession): readonly string[] {
  const shown = session.notifications.currentNotificationDisplayState
  return shown.kind === 'shown' ? shown.standing.map((one) => one.reason) : []
}

/** @purity pure */
function raisedThenElapsed(reason: string): { readonly raised: readonly string[]; readonly later: readonly string[] } {
  const raised: SessionEvent = { type: 'notificationRaised', reason, affectedCount: null, callerName: null, fieldName: null, characterLimit: null }
  const elapsed = { type: 'notificationTimeElapsed', reason } as unknown as SessionEvent
  const first = advanceScreenSession(emptyScreenSession, raised).state
  return { raised: standing(first), later: standing(advanceScreenSession(first, elapsed).state) }
}

describe(`NT-2 -- ${NT_2_GONE_AFTER_S_542}`, () => {
  it.each(TIMED)('%s stands when raised and is gone once S-542 has passed', (row) => {
    const seen = raisedThenElapsed(row)
    expect(seen.raised, `${row} stands when raised`).toContain(row)
    expect(seen.later, `${row} is gone after S-542`).not.toContain(row)
  })

  it.each(SHOWN)(`${NT_2_ONLY_TIMED_ROWS} -- %s is still standing after S-542`, (row) => {
    const seen = raisedThenElapsed(row)
    expect(seen.raised, `${row} stands when raised`).toContain(row)
    expect(seen.later, `${row} stands until a person dismisses it`).toContain(row)
  })
})
