// File: SingleHtmlShell frame loop: the waits that wake a frame when time has come (table T-078, FT-4).
// @unit      UF-163  (docs/spec/05-07-design.md, table T-075)
// @component SingleHtmlShell, layer Framework (table T-062)
// @purity    non-pure

import { SETTINGS_CONSTANTS } from '../../entity/document-model/document-settings/document-settings'
import {
  NOTIFICATION_DISPLAY_OF_REASON,
  type NotificationReason,
  type SessionEvent,
  type StandingNotification,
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

// Spec: EZ-6, S-439, EZ-2, S-124
/** @purity non-pure */
function dwellTimerOf(hands: FrameClockWakesHands, delaySetting: 'taskHintDelayMs' | 'iconHintDelayMs') {
  let dwellingSince: number | null = null
  let callOffDwellWait: (() => void) | null = null

  /** @purity non-pure */
  function beginDwell(): void {
    dwellingSince = readMonotonicMs()
    callOffDwellWait?.()
    callOffDwellWait = null
    if (hands.screen === undefined) return
    const wake = setTimeout(/** @purity non-pure */ () => {
      callOffDwellWait = null
      hands.ask()
    }, SETTINGS_CONSTANTS[delaySetting])
    callOffDwellWait = () => clearTimeout(wake)
  }

  /** @purity semi-pure-mutable */
  function readDwellMs(): number {
    return dwellingSince === null ? 0 : readMonotonicMs() - dwellingSince
  }

  return { beginDwell, readDwellMs }
}

/** @purity non-pure */
export function frameClockWakesOf(hands: FrameClockWakesHands) {
  const pointerRest = dwellTimerOf(hands, 'taskHintDelayMs')
  const hintTargetDwell = dwellTimerOf(hands, 'iconHintDelayMs')
  let callOffEntryRepeat: (() => void) | null = null
  let callOffScaleMessage: (() => void) | null = null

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

  return {
    beginPointerRest: pointerRest.beginDwell,
    beginHintTargetDwell: hintTargetDwell.beginDwell,
    startScaleMessageTimer,
    beginEntryRepeat,
    tickEntryRepeat,
    endEntryRepeat,
    readPointerRestedMs: pointerRest.readDwellMs,
    readHintTargetDwellMs: hintTargetDwell.readDwellMs,
  }
}

export type FrameClockWakes = ReturnType<typeof frameClockWakesOf>

interface NotificationWait {
  readonly held: StandingNotification
  readonly callOff: (() => void) | null
}

// Spec: NT-2, T-233
/** @purity pure */
function isTimedNotification(notification: StandingNotification): boolean {
  return NOTIFICATION_DISPLAY_OF_REASON[notification.reason as NotificationReason] === 'autoDismiss'
}

// Spec: NT-2, NT-3, S-542, T-286
// Why: one wait per standing timed notification: called off while the pointer is over its box, and started
// afresh when the pointer leaves or the notification is gathered again (a new standing value), as SE-4 restarts.
/** @purity non-pure */
export function notificationTimersOf(hands: Pick<FrameLoopHands, 'readEnvironment' | 'sendToSession' | 'ask'>) {
  const waits = new Map<string, NotificationWait>()

  /** @purity non-pure */
  function startWait(notification: StandingNotification): () => void {
    const wake = setTimeout(/** @purity non-pure */ () => {
      waits.delete(notification.reason)
      hands.sendToSession({ type: 'notificationTimeElapsed', reason: notification.reason }, null)
      if (isSizeSettled(hands.readEnvironment())) hands.ask()
    }, NOT_STORED_NOTIFICATION_TIMES['S-542'])
    return () => clearTimeout(wake)
  }

  /** @purity non-pure */
  function followTimedNotifications(standing: readonly StandingNotification[], hovered: readonly string[]): void {
    const timed = standing.filter(isTimedNotification)
    for (const [reason, wait] of waits) {
      if (timed.some((one) => one.reason === reason)) continue
      wait.callOff?.()
      waits.delete(reason)
    }
    for (const notification of timed) {
      const wait = waits.get(notification.reason)
      if (hovered.includes(notification.reason)) {
        wait?.callOff?.()
        waits.set(notification.reason, { held: notification, callOff: null })
        continue
      }
      if (wait !== undefined && wait.callOff !== null && wait.held === notification) continue
      wait?.callOff?.()
      waits.set(notification.reason, { held: notification, callOff: startWait(notification) })
    }
  }

  return { followTimedNotifications }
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
const NOT_STORED_NOTIFICATION_TIMES: {
  readonly 'S-542': number
} = {
  'S-542': 3000,
}
// </generated>
