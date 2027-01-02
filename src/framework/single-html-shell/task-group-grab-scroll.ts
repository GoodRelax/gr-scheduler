// File: SingleHtmlShell frame loop: while a task group is grabbed and carried (HF-15), holds the scroll the edge turned as a frame value (WS-2) and writes it once on release (S-597, S-598).
// @unit      UF-229  (docs/spec/05-07-design.md, table T-075)
// @component SingleHtmlShell, layer Framework (table T-062)
// @purity    non-pure

import type { Document } from '../../entity/document-model/document/document'
import type { DocumentSettings } from '../../entity/document-model/document-settings/document-settings'
import { settingsOf } from '../../use-case/edit-document/edit-document'
import {
  commandFromInput,
  grabScrollTopOf,
  type HumanInput,
  type InputAction,
  type InputContext,
} from '../../adapter/input-command-translator/input-command-translator'
import { readMonotonicMs } from './clock-readers'
import type { FrameLoopHands, FrameValues } from './frame-loop'
import type { ScreenViewReadingsTaken } from './frame-run'
import { placeWithTop, writeScrollPlace } from './document-write-gate'
import { scrollPlaceOf, type ScrollPlace } from './view-place'

const MS_PER_SECOND = 1000

type GrabScroll = Extract<InputAction, { readonly kind: 'scrollTaskGroupGrab' }>['to']

type HeldGrabScroll = NonNullable<ReturnType<typeof grabScrollTopOf>>

type TaskGroupGrabCarryHands = Pick<FrameLoopHands, 'ask' | 'readPressed' | 'readSession' | 'collectInputContext' | 'readHeld' | 'writeDocument'>

const PLAIN_MODIFIERS = { isCtrlPressed: false, isShiftPressed: false, isAltPressed: false, isMetaPressed: false } as const

// Spec: HF-15, MK-1, WS-2
// Why: the scroll a carry turns is a frame value until release; WS-2 refuses a write mid-gesture.
/** @purity non-pure */
function heldGrabScrollOf() {
  let scroll: HeldGrabScroll | null = null
  let scrolledFrom: Document | null = null
  let scrolledTo: Document | null = null
  return {
    read: (): HeldGrabScroll | null => scroll,
    /** @purity non-pure */
    hold: (to: HeldGrabScroll | null): void => {
      scroll = to
      scrolledTo = null
    },
    /** @purity non-pure */
    scrolled: (document: Document): Document => {
      if (scroll === null) return document
      if (scrolledFrom !== document || scrolledTo === null) {
        scrolledFrom = document
        scrolledTo = { ...document, documentSettings: { ...settingsOf(document), scrollPosition: placeWithTop(settingsOf(document), scroll) } }
      }
      return scrolledTo
    },
  }
}

// Spec: HF-15, CM-111
// Why: an edge tick that turned nothing owes no write; writing it would mark an unchanged document as edited.
/** @purity pure */
function turnedGrabScrollPlace(owed: HeldGrabScroll, stored: DocumentSettings): ScrollPlace | null {
  const place = scrollPlaceOf(stored)
  if (owed.topEdgeTaskGroupId === place?.topEdgeTaskGroupId && owed.topEdgeTaskGroupOffsetPercent === place?.topEdgeTaskGroupOffsetPercent) return null
  return placeWithTop(stored, owed)
}

// Spec: HF-15, S-597, S-598
/** @purity non-pure */
export function taskGroupGrabCarryOf(hands: TaskGroupGrabCarryHands) {
  const held = heldGrabScrollOf()
  let tickedAtMs: number | null = null

  /** @purity non-pure */
  function scrollTo(to: GrabScroll): void {
    const top = grabScrollTopOf(to)
    if (top !== null) held.hold(top)
    hands.ask()
  }

  // Why: turned as a plain wheel would turn it, one painted frame at a time; a host painting no frame would recurse.
  /** @purity non-pure */
  function edgeScroll(context: InputContext, pointer: { readonly x: number; readonly y: number }, speed: number): void {
    const now = readMonotonicMs()
    const since = tickedAtMs
    tickedAtMs = speed === 0 ? null : now
    if (speed === 0 || typeof globalThis.requestAnimationFrame !== 'function') return
    const dy = since === null ? 0 : (speed * (now - since)) / MS_PER_SECOND
    const turn: HumanInput = { kind: 'wheel', ...pointer, modifiers: PLAIN_MODIFIERS, notches: 0, scrollPx: { x: 0, y: dy } }
    const turned = commandFromInput(turn, context).action
    const top = turned?.kind === 'scrollTaskGroupGrab' ? grabScrollTopOf(turned.to) : null
    if (top !== null) held.hold(top)
    hands.ask()
  }

  /** @purity non-pure */
  function readingAt(frame: FrameValues | null, pointer: { readonly x: number; readonly y: number } | null): ScreenViewReadingsTaken['taskGroupGrabbedAt'] {
    const press = hands.readPressed()
    const grab = hands.readSession().gesture.currentTaskGroupGrabState
    const isCarrying = grab.kind === 'grabbed' && grab.child.kind === 'carrying'
    if (!isCarrying || frame === null || press === null || pointer === null) return (tickedAtMs = null)
    const context = hands.collectInputContext(frame)
    const follow = commandFromInput({ ...press.at, phase: 'move', x: pointer.x, y: pointer.y }, context).action
    if (follow?.kind !== 'followTaskGroupGrab') return null
    edgeScroll(context, pointer, follow.scrollSpeed)
    return { taskGroupId: follow.taskGroupId, placement: follow.placement }
  }

  /** @purity non-pure */
  function end(isInterrupted: boolean, frame: FrameValues): void {
    const owed = held.read()
    held.hold(null)
    tickedAtMs = null
    if (isInterrupted || owed === null) return
    const place = turnedGrabScrollPlace(owed, settingsOf(hands.readHeld().document))
    if (place !== null) writeScrollPlace(hands, place, frame)
  }

  return { scrolled: held.scrolled, scrollTo, readingAt, end }
}
