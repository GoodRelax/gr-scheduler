// Unit test: NotifyChangeWatchers (UF-24/UF-25) -- who a watcher wakes, table T-035 AG-6.

import { afterEach, describe, expect, it } from 'vitest'

import type { Document } from '../../src/entity/document-model/document/document'
import {
  changeNoticeFor,
  type ConfirmedChange,
  type WatcherMark,
} from '../../src/use-case/notify-change-watchers/change-notice'
import {
  emptyChangeWatchers,
  notifyChangeWatchers,
  unwatchChanges,
  watchChanges,
  type ChangeNotice,
} from '../../src/use-case/notify-change-watchers/notify-change-watchers'

// Why: AG-6 compares a watcher's name against DocumentStamp.lastEditedBy,
// so these must be the same strings that land there.
const SELF = 'ai'
const OTHER = 'user'

// Why: these are only ever compared for equality; T1 < T2 appears exactly
// once below, only to prove the undo case really is the backwards one.
const T0 = '2026-08-17T00:00:00Z'
const T1 = '2026-08-17T00:01:00Z'
const T2 = '2026-08-17T00:02:00Z'

// Why: AG-6 reads only the schedule-data group's instant, so this fixture
// carries just the stamp and the four other root keys DR-1/DR-4 need.
// Why: AG-6 knows a watcher's own write by an agent editor of the watcher's name (AT-128, AT-225), so each
// writer of this file is an agent editor of that name.
const editorOf = (name: string) => ({ type: 'agent', name }) as const

const documentOf = (
  scheduleUpdatedAt: string,
  lastEditedBy: string,
  settingsUpdatedAt = T0,
): Document =>
  ({
    schemaVersionUtc: '2026-11-23T00:00:00Z',
    documentStamp: {
      scheduleDataUpdatedAt: scheduleUpdatedAt,
      documentUpdatedAt: settingsUpdatedAt,
      lastEditedBy: editorOf(lastEditedBy),
    },
    documentSettings: {},
    scheduleData: {
      scheduleDataTimeZone: { utcOffset: '+00:00' },
      project: { title: 'A' },
    },
  }) as unknown as Document

// Why: hasUpdatedSchedule is WS-5's own judgment.
const confirmedOf = (document: Document, hasUpdatedSchedule = false): ConfirmedChange => ({
  document,
  hasUpdatedSchedule,
})

const markAt = (confirmed: ConfirmedChange): WatcherMark => ({
  seenScheduleDataUpdatedAt: confirmed.document.documentStamp?.scheduleDataUpdatedAt as string,
})

// Why: table T-035's AG-6, copied here as fixed cases per Chapter 1.9 --
// the watcher is SELF, already handed the document as it stood at T0.
const SEEN: WatcherMark = { seenScheduleDataUpdatedAt: T0 }

const AG_6_CASES = [
  {
    case: 'someone else moved the schedule-data group',
    scheduleUpdatedAt: T1,
    movedSchedule: true,
    writer: OTHER,
    woken: true,
    carriesDocument: true,
  },
  {
    case: 'my own write moved the schedule-data group (MUST NOT wake me)',
    scheduleUpdatedAt: T1,
    movedSchedule: true,
    writer: SELF,
    woken: false,
    carriesDocument: false,
  },
  {
    case: 'nothing new to me',
    scheduleUpdatedAt: T0,
    movedSchedule: false,
    writer: OTHER,
    woken: false,
    carriesDocument: false,
  },
] as const satisfies readonly {
  case: string
  scheduleUpdatedAt: string
  movedSchedule: boolean
  writer: string
  woken: boolean
  carriesDocument: boolean
}[]

describe('ChangeNotice (UF-25) -- what one watcher has not been told', () => {
  it('AG-6 wakes a watcher for the confirmed changes of OTHER writers only', () => {
    for (const row of AG_6_CASES) {
      const confirmed = confirmedOf(
        documentOf(row.scheduleUpdatedAt, row.writer),
        row.movedSchedule,
      )
      const notice = changeNoticeFor(SELF, SEEN, confirmed)

      // Why: "not woken" is the absence of a notice -- a notice existing at
      // all is the wake-up, so AG-6's MUST NOTs are both answered with null.
      expect({ case: row.case, woken: notice !== null }).toEqual({
        case: row.case,
        woken: row.woken,
      })
      if (notice === null) continue

      expect(notice.notice.watcher).toBe(SELF)
      // Spec: AV-14, AG-6
      // Why: the notice carries the stamp, never the document; whether the SCHEDULE is new shows in the mark,
      // which moves to the new instant only when the schedule is new.
      expect(notice.notice.stamp).toBe(confirmed.document.documentStamp)
      expect({ case: row.case, mark: notice.mark.seenScheduleDataUpdatedAt }).toEqual({
        case: row.case,
        mark: row.carriesDocument ? confirmed.document.documentStamp?.scheduleDataUpdatedAt : SEEN.seenScheduleDataUpdatedAt,
      })
    }
  })

  it('AG-6 MUST NOT wake a watcher for a write that moved the presentation group ONLY', () => {
    // Why: a presentation-only write leaves the SCHEDULE instant standing
    // still while the other two stamp fields move (FR-063 MUST NOT).
    const presentationOnly = confirmedOf(
      documentOf(T0, OTHER, '2026-08-17T09:00:00Z'),
      false,
    )
    expect(changeNoticeFor(SELF, SEEN, presentationOnly)).toBeNull()

    // Why: stays silent however many times it happens -- a wheel turn puts
    // dozens of these through WS-1..WS-7, which is why the row says "only".
    for (let n = 1; n <= 30; n += 1) {
      const again = confirmedOf(
        documentOf(T0, OTHER, `2026-08-17T09:00:${String(n).padStart(2, '0')}Z`),
          false,
      )
      expect(changeNoticeFor(SELF, SEEN, again), `presentation write ${n}`).toBeNull()
    }

    const moved = confirmedOf(documentOf(T1, OTHER, '2026-08-17T09:00:00Z'), true)
    expect(changeNoticeFor(SELF, SEEN, moved)).not.toBeNull()
  })

  it('AG-6 MUST NOT wake a writer for its OWN write, whatever moved and however far behind it is', () => {
    // Why: the veto is on the writer's identity, so neither half of the
    // selection can talk round it -- not WS-5's judgment, not the mark equality.
    for (const movedSchedule of [true, false]) {
      for (const held of [T0, T2]) {
        const confirmed = confirmedOf(documentOf(T1, SELF), movedSchedule)
        const notice = changeNoticeFor(
          SELF,
          { seenScheduleDataUpdatedAt: held },
          confirmed,
        )
        expect(notice, `movedSchedule=${movedSchedule} held=${held}`).toBeNull()
      }
    }
  })

  it('AG-6 wakes a watcher holding t2 when an UNDO returns the document to t1', () => {
    // Why: this is the one case that goes red if an ordering read of the
    // stamp ever comes back (FR-063 MUST NOT); CR-205 was raised against it.
    const held: WatcherMark = { seenScheduleDataUpdatedAt: T2 }

    expect(T1 < T2).toBe(true)

    // Why: the restore claims no fresh schedule edit, so only the mark
    // equality against the watcher's held instant can wake it here.
    const restored = confirmedOf(documentOf(T1, OTHER), false)
    const notice = changeNoticeFor(SELF, held, restored)

    expect(notice).not.toBeNull()
    if (notice === null) return
    expect(notice.notice.stamp).toBe(restored.document.documentStamp)
    // Why: the mark is now t1 -- the watcher holds what it was handed, not
    // the high-water mark of everything it ever saw.
    expect(notice.mark.seenScheduleDataUpdatedAt).toBe(T1)

    const asAMove = confirmedOf(documentOf(T1, OTHER), true)
    expect(changeNoticeFor(SELF, held, asAMove)).not.toBeNull()

    const alreadyThere: WatcherMark = { seenScheduleDataUpdatedAt: T1 }
    expect(changeNoticeFor(SELF, alreadyThere, restored)).toBeNull()
  })

  it('AG-6 tells a watcher only what it has NOT received: its mark silences the repeat', () => {
    // Why: whatever the notice's mark is, it must be far enough along that
    // the same confirmed change said twice is not delivered twice.
    const confirmed = confirmedOf(documentOf(T1, OTHER), true)
    const first = changeNoticeFor(SELF, SEEN, confirmed)
    expect(first).not.toBeNull()
    if (first === null) return
    expect(first.mark.seenScheduleDataUpdatedAt).toBe(T1)

    // Why: hasUpdatedSchedule is false here because a second announcement of
    // the SAME write is not a second write -- only the mark equality is left to select on.
    const saidAgain = confirmedOf(confirmed.document, false)
    expect(changeNoticeFor(SELF, first.mark, saidAgain)).toBeNull()

    const next = confirmedOf(documentOf(T2, OTHER), true)
    const second = changeNoticeFor(SELF, first.mark, next)
    expect(second).not.toBeNull()
    if (second === null) return
    expect(second.notice.stamp).toBe(next.document.documentStamp)
  })

  it('UT-3 is pure: the same two values always answer the same, and neither is touched', () => {
    // Why: UT-3 (table T-063) -- the selection is pure, so calling it twice
    // cannot differ and cannot mutate anything it was handed.
    const confirmed = confirmedOf(documentOf(T1, OTHER), true)
    const once = changeNoticeFor(SELF, SEEN, confirmed)
    const twice = changeNoticeFor(SELF, SEEN, confirmed)
    expect(once).toEqual(twice)
    expect(confirmed.hasUpdatedSchedule).toBe(true)
    expect(confirmed.document.documentStamp).toEqual({
      scheduleDataUpdatedAt: T1,
      documentUpdatedAt: T0,
      lastEditedBy: editorOf(OTHER),
    })
  })
})

// Why: one registry serves the whole file, so a case that leaves a subscription
// behind would be heard by the next one.
const REGISTERED: string[] = []
const WATCHERS = emptyChangeWatchers()

const subscribe = (watcher: string, since: WatcherMark, taken: ChangeNotice[]): void => {
  REGISTERED.push(watcher)
  watchChanges(WATCHERS, { watcher, since, deliver: (notice) => void taken.push(notice) })
}

afterEach(() => {
  while (REGISTERED.length > 0) unwatchChanges(WATCHERS, REGISTERED.pop()!)
})

describe('NotifyChangeWatchers (UF-24 / PI-15) -- registering, dropping, delivering', () => {
  it('AM-17 delivers a confirmed change to other writers, and AG-6 skips the writer', () => {
    const start = confirmedOf(documentOf(T0, OTHER))
    const heardBySelf: ChangeNotice[] = []
    const heardByOther: ChangeNotice[] = []
    subscribe(SELF, markAt(start), heardBySelf)
    subscribe(OTHER, markAt(start), heardByOther)

    const confirmed = confirmedOf(documentOf(T1, OTHER), true)
    const outcome = notifyChangeWatchers(WATCHERS, confirmed)

    expect([...outcome.notified].sort()).toEqual([SELF])
    expect(heardBySelf).toHaveLength(1)
    expect(heardBySelf[0]!.stamp).toBe(confirmed.document.documentStamp)
    expect(heardByOther).toHaveLength(0)
  })

  it('AG-6 delivers the UNDO to a watcher that already took t2, all the way through the registry', () => {
    // Why: the registry holds the mark that was actually TAKEN, so after the
    // t2 notice the watcher stands on t2 before the undo hands it t1; the delivered notice carries the stamp
    // whose schedule instant the mark is taken from (changeNoticeFor).
    const start = confirmedOf(documentOf(T1, OTHER))
    const heard: ChangeNotice[] = []
    subscribe(SELF, markAt(start), heard)

    const moved = confirmedOf(documentOf(T2, OTHER), true)
    expect([...notifyChangeWatchers(WATCHERS, moved).notified]).toEqual([SELF])
    expect(heard).toHaveLength(1)
    expect(heard[0]!.stamp.scheduleDataUpdatedAt).toBe(T2)

    const undone = confirmedOf(start.document, false)
    expect([...notifyChangeWatchers(WATCHERS, undone).notified]).toEqual([SELF])
    expect(heard).toHaveLength(2)
    expect(heard[1]!.stamp).toBe(start.document.documentStamp)
    expect(heard[1]!.stamp.scheduleDataUpdatedAt).toBe(T1)
  })

  it('AG-2 settles a same-instant collision as last-writer-wins: the watcher ends on the SECOND', () => {
    // Why: both writes carry the SAME scheduleUpdatedAt, so the stamp alone
    // cannot tell them apart; AG-6 selects on WS-5's judgment instead.
    const SECOND_WRITER = 'user-2'
    const start = confirmedOf(documentOf(T0, OTHER))
    const heard: ChangeNotice[] = []
    subscribe(SELF, markAt(start), heard)

    const first = confirmedOf(documentOf(T1, OTHER), true)
    const second = confirmedOf(documentOf(T1, SECOND_WRITER), true)
    expect(first.document.documentStamp?.scheduleDataUpdatedAt).toBe(
      second.document.documentStamp?.scheduleDataUpdatedAt,
    )

    expect([...notifyChangeWatchers(WATCHERS, first).notified]).toEqual([SELF])
    expect([...notifyChangeWatchers(WATCHERS, second).notified]).toEqual([SELF])

    expect(heard).toHaveLength(2)
    expect(heard.at(-1)!.stamp).toBe(second.document.documentStamp)
    expect(heard.at(-1)!.stamp.lastEditedBy).toEqual(editorOf(SECOND_WRITER))
    expect(heard.at(-1)!.stamp).not.toBe(first.document.documentStamp)
  })

  it('AG-6 tells each watcher once: the registry holds the mark of the notice taken', () => {
    const start = confirmedOf(documentOf(T0, OTHER))
    const heard: ChangeNotice[] = []
    subscribe(SELF, markAt(start), heard)

    const confirmed = confirmedOf(documentOf(T1, OTHER), true)
    expect([...notifyChangeWatchers(WATCHERS, confirmed).notified]).toEqual([SELF])
    // Why: said again as the same write, not a second one, so the second
    // round has nothing left to select and nobody is woken twice.
    const saidAgain = confirmedOf(confirmed.document, false)
    expect(notifyChangeWatchers(WATCHERS, saidAgain).notified).toEqual([])
    expect(heard).toHaveLength(1)
  })

  it('AM-17 stops at unwatchChanges: a subscription that was dropped hears nothing', () => {
    const start = confirmedOf(documentOf(T0, OTHER))
    const heard: ChangeNotice[] = []
    subscribe(SELF, markAt(start), heard)

    expect(
      [...notifyChangeWatchers(WATCHERS, confirmedOf(documentOf(T1, OTHER), true))
        .notified],
    ).toEqual([SELF])
    unwatchChanges(WATCHERS, REGISTERED.pop()!)
    expect(
      notifyChangeWatchers(WATCHERS, confirmedOf(documentOf(T2, OTHER), true)).notified,
    ).toEqual([])
    expect(heard).toHaveLength(1)
  })

  it('Chapter 5.5 keeps the delivering-notices window OUT of this unit (MUST)', () => {
    // Why: the delivery flag is not a parameter; the unit takes the shell-held
    // registrations (SF-10) and the confirmed change, so a subscriber cannot fake it.
    expect(notifyChangeWatchers.length).toBe(2)
  })
})
