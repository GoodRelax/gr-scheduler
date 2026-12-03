// File: SingleHtmlShell frame loop: the waits that wake a frame when time has come (table T-078, FT-4).
// @unit      UF-163  (docs/spec/05-07-design.md, table T-075)
// @component SingleHtmlShell, layer Framework (table T-062)
// @purity    non-pure

import { SETTINGS_CONSTANTS } from '../../entity/document-model/document-settings/document-settings'
import {
  NOTICE_DISPLAY_OF_REASON,
  type NoticeReason,
  type SessionEvent,
  type StandingNotice,
} from '../../use-case/advance-screen-session/advance-screen-session'
import type { FrameLoopHands } from './frame-loop'
import { isSizeSettled } from './frame-run'
import { readMonotonicMs } from './clock-readers'

export const ENTRY_REPEAT_TIME_ELAPSED: SessionEvent = { type: 'entryRepeatTimeElapsed' }

interface RepeatTimes {
  readonly delayMs: number
  readonly intervalMs: number
}

// Spec: FR-018, T-206, IMPS-774
/** @purity pure */
export function repeatTimesOfHeldEntry(): RepeatTimes {
  return {
    delayMs: NOT_STORED_REPEAT_TIMES['S-172'],
    intervalMs: NOT_STORED_REPEAT_TIMES['S-173'],
  }
}

export type FrameClockWakesHands = Pick<
  FrameLoopHands,
  'readValues' | 'readEnvironment' | 'screen' | 'sendToSession' | 'ask'
>

/** @purity non-pure */
export function frameClockWakesOf(hands: FrameClockWakesHands) {
  let pointerRestingSince: number | null = null
  let callOffTaskHintWait: (() => void) | null = null
  let hintTargetEnteredAt: number | null = null
  let callOffIconHintWait: (() => void) | null = null
  let callOffEntryRepeat: (() => void) | null = null
  let callOffScaleMessage: (() => void) | null = null

  // Spec: EZ-6, S-439
  /** @purity non-pure */
  function beginPointerRest(): void {
    pointerRestingSince = readMonotonicMs()
    callOffTaskHintWait?.()
    callOffTaskHintWait = null
    if (hands.screen === undefined) return
    const wake = setTimeout(/** @purity non-pure */ () => {
      callOffTaskHintWait = null
      hands.ask()
    }, SETTINGS_CONSTANTS.taskHintDelayMs)
    callOffTaskHintWait = () => clearTimeout(wake)
  }

  // Spec: EZ-2, S-124
  /** @purity non-pure */
  function beginHintTargetDwell(): void {
    hintTargetEnteredAt = readMonotonicMs()
    callOffIconHintWait?.()
    callOffIconHintWait = null
    if (hands.screen === undefined) return
    const wake = setTimeout(/** @purity non-pure */ () => {
      callOffIconHintWait = null
      hands.ask()
    }, SETTINGS_CONSTANTS.iconHintDelayMs)
    callOffIconHintWait = () => clearTimeout(wake)
  }

  // Spec: SE-3, SE-4
  /** @purity non-pure */
  function startScaleMessageTimer(): void {
    callOffScaleMessage?.()
    const wake = setTimeout(/** @purity non-pure */ () => {
      callOffScaleMessage = null
      hands.sendToSession({ type: 'scaleMessageTimeElapsed' }, null)
      if (isSizeSettled(hands.readEnvironment())) hands.ask()
    }, NOT_STORED_SCALE_MESSAGE_TIMES['S-244'])
    callOffScaleMessage = () => clearTimeout(wake)
  }

  // Spec: IMPS-774
  /** @purity non-pure */
  function beginEntryRepeat(): void {
    endEntryRepeat()
    tickEntryRepeat(repeatTimesOfHeldEntry().delayMs)
  }

  // Why: one wake chained per tick, not setInterval, so a late tick cannot pile onto the next.
  /** @purity non-pure */
  function tickEntryRepeat(afterMs: number): void {
    const wake = setTimeout(/** @purity non-pure */ () => {
      callOffEntryRepeat = null
      hands.sendToSession(ENTRY_REPEAT_TIME_ELAPSED, hands.readValues())
    }, afterMs)
    callOffEntryRepeat = () => clearTimeout(wake)
  }

  /** @purity non-pure */
  function endEntryRepeat(): void {
    callOffEntryRepeat?.()
    callOffEntryRepeat = null
  }

  /** @purity semi-pure-mutable */
  function readPointerRestedMs(): number {
    return pointerRestingSince === null ? 0 : readMonotonicMs() - pointerRestingSince
  }

  /** @purity semi-pure-mutable */
  function readHintTargetDwellMs(): number {
    return hintTargetEnteredAt === null ? 0 : readMonotonicMs() - hintTargetEnteredAt
  }

  return {
    beginPointerRest,
    beginHintTargetDwell,
    startScaleMessageTimer,
    beginEntryRepeat,
    tickEntryRepeat,
    endEntryRepeat,
    readPointerRestedMs,
    readHintTargetDwellMs,
  }
}

export type FrameClockWakes = ReturnType<typeof frameClockWakesOf>

interface NoticeWait {
  readonly held: StandingNotice
  readonly callOff: (() => void) | null
}

// Spec: NT-2, T-233
/** @purity pure */
function isTimedNotice(notice: StandingNotice): boolean {
  return NOTICE_DISPLAY_OF_REASON[notice.reason as NoticeReason] === 'autoDismiss'
}

// Spec: NT-2, NT-3, S-542, T-286
// Why: one wait per standing timed notice: called off while the pointer is over its box, and started
// afresh when the pointer leaves or the notice is gathered again (a new standing value), as SE-4 restarts.
/** @purity non-pure */
export function noticeTimersOf(hands: Pick<FrameLoopHands, 'readEnvironment' | 'sendToSession' | 'ask'>) {
  const waits = new Map<string, NoticeWait>()

  /** @purity non-pure */
  function startWait(notice: StandingNotice): () => void {
    const wake = setTimeout(/** @purity non-pure */ () => {
      waits.delete(notice.reason)
      hands.sendToSession({ type: 'noticeTimeElapsed', reason: notice.reason }, null)
      if (isSizeSettled(hands.readEnvironment())) hands.ask()
    }, NOT_STORED_NOTICE_TIMES['S-542'])
    return () => clearTimeout(wake)
  }

  /** @purity non-pure */
  function followTimedNotices(standing: readonly StandingNotice[], hovered: readonly string[]): void {
    const timed = standing.filter(isTimedNotice)
    for (const [reason, wait] of waits) {
      if (timed.some((one) => one.reason === reason)) continue
      wait.callOff?.()
      waits.delete(reason)
    }
    for (const notice of timed) {
      const wait = waits.get(notice.reason)
      if (hovered.includes(notice.reason)) {
        wait?.callOff?.()
        waits.set(notice.reason, { held: notice, callOff: null })
        continue
      }
      if (wait !== undefined && wait.callOff !== null && wait.held === notice) continue
      wait?.callOff?.()
      waits.set(notice.reason, { held: notice, callOff: startWait(notice) })
    }
  }

  return { followTimedNotices }
}

// <generated -- do not edit by hand>
// Single source of truth:
//   docs/spec/_source/settings.json (table T-206)
// Rebuild: npm run gen   ||   npm run gen:check fails on drift.
// Spec: T-206
const NOT_STORED_REPEAT_TIMES: {
  readonly 'S-172': number
  readonly 'S-173': number
} = {
  'S-172': 1000,
  'S-173': 120,
}

// Spec: T-206
const NOT_STORED_SCALE_MESSAGE_TIMES: {
  readonly 'S-244': number
} = {
  'S-244': 1500,
}

// Spec: T-206
const NOT_STORED_NOTICE_TIMES: {
  readonly 'S-542': number
} = {
  'S-542': 3000,
}
// </generated>
