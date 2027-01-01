// File: SingleHtmlShell frame loop: holds what is under the pointer -- the point, the screen part, the grab and the hint target (EZ-2, IN-3) -- found by one walk per input (table T-023d).
// @unit      UF-234  (docs/spec/05-07-design.md, table T-075)
// @component SingleHtmlShell, layer Framework (table T-062)
// @purity    non-pure

import {
  answersAtPointer,
  grabSizesOf,
  pointerWalkOf,
  type Hit,
  type PointerAnswers,
  type PointerWalk,
} from '../../entity/layout-engine/item-hit-area/item-hit-area'
import type { DrawnGeometry } from '../../entity/layout-engine/schedule-geometry/schedule-geometry'
import { regionAtPointer } from '../../entity/layout-engine/screen-regions/screen-regions'
import { dualCursorFollowingIn, landedLinkIn, type ScreenSession, type ScreenValuesEvent } from '../../use-case/advance-screen-session/advance-screen-session'
import type { PointerInput } from '../../adapter/input-command-translator/input-command-translator'
import type { IconId, ScreenPart, ScreenViewReadings } from '../../adapter/screen-renderer/screen-renderer'
import type { Grabbed } from './pointer-shape'
import type { FrameLoopParts, FrameValues } from './frame-loop'

type PointerPoint = { readonly x: number; readonly y: number }

const HINT_TARGET_CHANGED: ScreenValuesEvent = { type: 'hintTargetChanged' }

/** @purity pure */
function hintedEntryOf(part: ScreenPart | null): IconId | null {
  return part === null || part.isBesideEntry === true ? null : part.entry
}

/** @purity pure */
export function isSameScreenPart(a: ScreenPart | null, b: ScreenPart | null): boolean {
  if (a === null || b === null) return a === b
  return a.part === b.part && a.entry === b.entry && a.isBesideEntry === b.isBesideEntry && a.notificationBoxReasons?.join() === b.notificationBoxReasons?.join()
}

/** @purity pure */
export function isSameGrab(a: Grabbed | null, b: Grabbed | null): boolean {
  if (a === null || b === null) return a === b
  return a.grab === b.grab && isSameGrabbedItem(a.item, b.item)
}

/** @purity pure */
function isSameGrabbedItem(a: Grabbed['item'], b: Grabbed['item']): boolean {
  return itemKeyOf(a) === itemKeyOf(b)
}

/** @purity pure */
export function itemKeyOf(item: Hit['item']): string {
  switch (item.kind) {
    case 'task':
      return `task:${item.taskUid}`
    case 'dependency':
      return `dependency:${item.predecessorUid}>${item.successorUid}`
    case 'highlightBox':
    case 'commentBox':
      return `${item.kind}:${item.id}`
    case 'statusLine':
      return item.kind
    case 'parentTaskLink':
      return `${item.kind}:${item.childUid}`
  }
}

// Spec: IN-3, EZ-2
// Why: the pressed entrance's trigger stays released until the pointer is over another part;
// while held, a drag (IC-53 included) may outrun the entrance, so a held move keeps it released.
/** @purity pure */
function hintReleasedEntryAfter(
  released: IconId | null,
  input: PointerInput,
  isHeld: boolean,
  under: IconId | null,
): IconId | null {
  if (input.phase === 'down') return under
  if (isHeld && input.phase === 'move') return released
  return under === released ? released : null
}

// Spec: IN-3, EZ-2
/** @purity pure */
function hintEntryOf(under: IconId | null, released: IconId | null): IconId | null {
  return under === released ? null : under
}

export type HintHolder = NonNullable<ScreenViewReadings['hintHolderUnderPointer']>

interface HintTarget {
  readonly icon: IconId | null
  readonly iconRow: string | null
  readonly hint: HintHolder | null
  readonly scrollbarAxis: ScreenPart['scrollbarAxis'] | null
}

const NO_HINT_TARGET: HintTarget = { icon: null, iconRow: null, hint: null, scrollbarAxis: null }

// Spec: EZ-2, IMPS-2031
/** @purity pure */
function iconRowOf(partUnderPointer: ScreenPart | null): string | null {
  if (partUnderPointer === null || partUnderPointer.entry === null) return null
  return partUnderPointer.hyperlinkFigure ?? partUnderPointer.taskGroupId
}

// Spec: EZ-2, EZ-6, FR-037, IN-3
/** @purity pure */
function hintTargetOf(partUnderPointer: ScreenPart | null, hint: HintHolder | null): HintTarget {
  return {
    icon: hintedEntryOf(partUnderPointer),
    iconRow: iconRowOf(partUnderPointer),
    hint,
    scrollbarAxis: partUnderPointer?.scrollbarAxis ?? null,
  }
}

interface HintWalk {
  readonly geometry: DrawnGeometry
  readonly at: PointerPoint
  readonly holder: HintHolder | null
}

// Spec: EZ-6, T-023d, GR-26, GR-27
// Why: kept while the point and the drawn geometry stay, so the holder read by the frame keeps its identity.
/** @purity pure */
function hintWalkAt(
  walked: HintWalk | null,
  frame: FrameValues,
  at: PointerPoint,
  holder: HintHolder | null,
): HintWalk | null {
  if (holder === null) return null
  const isSamePoint = walked !== null && walked.at.x === at.x && walked.at.y === at.y
  if (isSamePoint && walked.geometry === frame.geometry) return walked
  return { geometry: frame.geometry, at, holder }
}

const NO_POINTER_ANSWERS: PointerAnswers = { hit: null, hint: null }

/** @purity pure */
function isSameHintTarget(a: HintTarget, b: HintTarget): boolean {
  const isSameHint = a.hint?.kind === b.hint?.kind && a.hint?.taskUid === b.hint?.taskUid
  return a.icon === b.icon && a.iconRow === b.iconRow && isSameHint && a.scrollbarAxis === b.scrollbarAxis
}

/** @purity non-pure */
export function underPointerHoldOf() {
  let pointerAt: PointerPoint | null = null
  let partUnderPointer: ScreenPart | null = null
  let hintReleasedEntry: IconId | null = null
  let hintTarget: HintTarget = NO_HINT_TARGET
  let grabUnderPointer: Grabbed | null = null
  let hintWalk: HintWalk | null = null
  let pointerWalk: PointerWalk | null = null
  return {
    /** @purity semi-pure-mutable */
    pointerAt: (): PointerPoint | null => pointerAt,
    /** @purity semi-pure-mutable */
    part: (): ScreenPart | null => partUnderPointer,
    /** @purity semi-pure-mutable */
    grab: (): Grabbed | null => grabUnderPointer,
    /** @purity semi-pure-mutable */
    hintHolder: (): HintHolder | null => hintWalk?.holder ?? null,
    /** @purity semi-pure-mutable */
    hintTarget: (): HintTarget => hintTarget,
    /** @purity semi-pure-mutable */
    iconUnderPointer: (): IconId | null => hintEntryOf(hintedEntryOf(partUnderPointer), hintReleasedEntry),
    /** @purity semi-pure-mutable */
    iconRow: (): string | null => iconRowOf(partUnderPointer),
    // Trap: judged on the point; hosts report moves that never leave the pixel, which would hold the rest open.
    /** @purity non-pure */
    pointTo(at: PointerPoint): boolean {
      const isMoved = pointerAt === null || pointerAt.x !== at.x || pointerAt.y !== at.y
      pointerAt = { x: at.x, y: at.y }
      return isMoved
    },
    /** @purity non-pure */
    holdPart(part: ScreenPart | null, input: PointerInput, isHeld: boolean): void {
      partUnderPointer = part
      const entryUnder = hintedEntryOf(partUnderPointer)
      hintReleasedEntry = hintReleasedEntryAfter(hintReleasedEntry, input, isHeld, entryUnder)
    },
    /** @purity non-pure */
    holdPartStill(part: ScreenPart | null): boolean {
      if (isSameScreenPart(part, partUnderPointer)) return false
      partUnderPointer = part
      const entryUnder = hintedEntryOf(partUnderPointer)
      hintReleasedEntry = entryUnder === hintReleasedEntry ? hintReleasedEntry : null
      return true
    },
    /** @purity non-pure */
    walkOver(geometry: DrawnGeometry, landed: Parameters<typeof pointerWalkOf>[2]): PointerWalk {
      if (pointerWalk?.geometry !== geometry || pointerWalk.landed !== landed) {
        pointerWalk = pointerWalkOf(geometry, grabSizesOf(), landed)
      }
      return pointerWalk
    },
    /** @purity non-pure */
    holdAnswers(answers: PointerAnswers, frame: FrameValues, at: PointerPoint): void {
      grabUnderPointer = answers.hit
      hintWalk = hintWalkAt(hintWalk, frame, at, answers.hint)
    },
    /** @purity non-pure */
    holdHintTarget(next: HintTarget): void {
      hintTarget = next
    },
  }
}

export type UnderPointerHold = ReturnType<typeof underPointerHoldOf>

// Spec: T-023d, EZ-6, PTD-2
// Why: one walk per input answers the press and the hint (in the Dual Cursor mode, the hint alone); built once per geometry.
/** @purity non-pure */
export function answersAtPointerOf(
  parts: Pick<FrameLoopParts, 'readSession' | 'underPointer'>,
  frame: FrameValues,
  x: number,
  y: number,
  on: ScreenPart | null,
): PointerAnswers {
  if (on !== null) return NO_POINTER_ANSWERS
  if (regionAtPointer(frame.regions, x, y) !== 'taskGroupLanes') return NO_POINTER_ANSWERS
  const session = parts.readSession()
  const answers = answersAtPointer(parts.underPointer.walkOver(frame.geometry, landedLinkIn(session)), x, y)
  return dualCursorFollowingIn(session) === null ? answers : { hit: null, hint: answers.hint }
}

// Spec: PTD-2, IMPS-1406
/** @purity pure */
export function familyPointedIn(session: ScreenSession, holder: HintHolder | null): HintHolder | null {
  return dualCursorFollowingIn(session) === null ? holder : null
}

// Spec: EZ-2, IN-3
// Why: after the grab is read, since a task is a target; the icon's wait and the Esc-dismissed
// tooltip both follow the target, never a move inside it.
/** @purity non-pure */
export function noteHintTarget(parts: Pick<FrameLoopParts, 'underPointer' | 'beginHintTargetDwell' | 'sendToSession'>, frame: FrameValues): void {
  const { underPointer } = parts
  const next = hintTargetOf(underPointer.part(), underPointer.hintHolder())
  if (isSameHintTarget(next, underPointer.hintTarget())) return
  underPointer.holdHintTarget(next)
  parts.beginHintTargetDwell()
  parts.sendToSession(HINT_TARGET_CHANGED, frame)
}

// Spec: IN-3, SV-14
// Why: a key (Esc closing a window) can take the part from under a still pointer, so read it again after each draw.
/** @purity non-pure */
export function rereadPartAfterDraw(
  parts: Pick<FrameLoopParts, 'underPointer' | 'pointerPress' | 'screen' | 'beginHintTargetDwell' | 'sendToSession'>,
  frame: FrameValues,
): void {
  const { underPointer, screen } = parts
  const at = underPointer.pointerAt()
  if (at === null || screen === undefined || parts.pointerPress.pressed() !== null) return
  if (!underPointer.holdPartStill(screen.surface.readScreenPartAt(at.x, at.y))) return
  noteHintTarget(parts, frame)
}
