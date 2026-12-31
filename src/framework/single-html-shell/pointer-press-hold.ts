// File: SingleHtmlShell frame loop: holds the press while it is held (CS-2, table T-289) and the preview held-press-preview.ts made during that press (table T-023d).
// @unit      UF-232  (docs/spec/05-07-design.md, table T-075)
// @component SingleHtmlShell, layer Framework (table T-062)
// @purity    non-pure

import type { Document } from '../../entity/document-model/document/document'
import { grabSizesOf, itemAtPointer, type Hit } from '../../entity/layout-engine/item-hit-area/item-hit-area'
import { regionAtPointer } from '../../entity/layout-engine/screen-regions/screen-regions'
import {
  armedOf,
  dualCursorFollowingIn,
  landedLinkIn,
  openSurfaceNameIn,
  questionIn,
  selectedObjectsIn,
  type PressedOn,
  type ScreenSession,
  type SessionEvent,
} from '../../use-case/advance-screen-session/advance-screen-session'
import {
  hasDraggedPastThreshold,
  isScrollbarThumbPress,
  pressedRowOf,
  type HumanInput,
  type InputContext,
  type PointerInput,
  type PointerPress,
} from '../../adapter/input-command-translator/input-command-translator'
import {
  UI_PART_NAMES,
  horizontalScrollExtentOf,
  verticalScrollExtentOf,
  type HorizontalScrollExtent,
  type ScreenPart,
  type ScreenView,
  type VerticalScrollExtent,
} from '../../adapter/screen-renderer/screen-renderer'
import { PALETTE_GRAB_BAND_ENTRY } from './command-palette-place'
import { heldPropertiesPanelWidthPxOf, previewOfHeldPress } from './held-press-preview'
import type { FrameLoopParts, FrameValues } from './frame-loop'
import { itemKeyOf } from './under-pointer-hold'

export const POINTER_RELEASED: SessionEvent = { type: 'pointerReleased' }
export const PRESS_INTERRUPTED: SessionEvent = { type: 'pressInterrupted' }

// Spec: PTD-1, IMPS-2124
// Why: a press on the track follows nothing inside S-208, and once past it drags as the thumb for good (a return to the press point is no page).
/** @purity pure */
function followedPressOf(press: PointerPress | null, input: HumanInput, isFollowing: boolean): PointerPress | null {
  if (!isFollowing || press === null || input.kind !== 'pointer' || input.phase !== 'move') return press
  const isDragged = press.on === null ? press.pressRow === 'PTD-1' : press.on.scrollbarAxis !== undefined
  if (!isDragged) return press
  if (press.scrollTrackSideAtPress === undefined) return { ...press, followedTo: { x: input.x, y: input.y } }
  if (!hasDraggedPastThreshold(press, input)) return press
  const { scrollTrackSideAtPress: _paged, ...dragged } = press
  return { ...dragged, followedTo: { x: input.x, y: input.y } }
}

type PressedAsking = NonNullable<PointerPress['askingAtPress']>

type ShownScrollbars = ScreenView['frame']['scrollbars']

// Spec: IMPS-2124, GR-21
// Why: the track and the thumb answer one part, so the side is read off the thumb last shown; only a left press pages.
/** @purity pure */
function scrollTrackSideOf(on: ScreenPart | null, at: PointerInput, shown: ShownScrollbars): 'beforeThumb' | 'afterThumb' | undefined {
  const bar = shown.find((one) => one.axis === on?.scrollbarAxis)
  if (bar === undefined || at.button !== 'left') return undefined
  const isAcross = bar.axis === 'horizontal'
  const point = isAcross ? at.x : at.y
  const start = isAcross ? bar.thumb.x : bar.thumb.y
  if (point < start) return 'beforeThumb'
  return point > start + (isAcross ? bar.thumb.width : bar.thumb.height) ? 'afterThumb' : undefined
}

export interface HeldWholes {
  readonly horizontal: HorizontalScrollExtent | null
  readonly vertical: VerticalScrollExtent | null
}

// Spec: FR-052, GR-21, PE-8
/** @purity pure */
function measuredAtPress(
  frame: FrameValues,
): Pick<
  PointerPress,
  'propertiesPanelWidthPxAtPress' | 'horizontalScrollExtentAtPress' | 'verticalScrollExtentAtPress' | 'layoutRowsAtPress' | 'geometryAtPress'
> {
  return {
    propertiesPanelWidthPxAtPress: frame.regions.propertiesPanel.width,
    layoutRowsAtPress: frame.layout.taskGroups,
    geometryAtPress: frame.geometry,
    horizontalScrollExtentAtPress: horizontalScrollExtentOf(frame.layout, frame.regions),
    verticalScrollExtentAtPress: verticalScrollExtentOf(frame.layout, frame.regions),
  }
}

// Spec: GR-21
/** @purity pure */
export function heldWholeOf(press: PointerPress | null): HeldWholes | null {
  if (!isScrollbarThumbPress(press)) return null
  const axis = press.on.scrollbarAxis
  return {
    horizontal: axis === 'horizontal' ? press.horizontalScrollExtentAtPress ?? null : null,
    vertical: axis === 'vertical' ? press.verticalScrollExtentAtPress ?? null : null,
  }
}

// Spec: T-289, UN-8, GR-21
// Trap: the thumb before the entry and the strip before the band; the machine's guards read the kind alone.
/** @purity pure */
export function pressedOnOf(on: ScreenPart | null, hit: Hit | null): PressedOn | null {
  if (on === null) return hit === null ? null : { kind: 'grab', grabTaskGroup: hit.grab, itemId: itemKeyOf(hit.item) }
  if (on.scrollbarAxis !== undefined) return { kind: 'scrollbarThumb', axis: on.scrollbarAxis }
  if (on.isTaskGroupGrabStrip === true && on.taskGroupId !== null) return { kind: 'taskGroupGrabStrip', taskGroupId: on.taskGroupId }
  if (on.entry === PALETTE_GRAB_BAND_ENTRY) return { kind: 'paletteBand' }
  if (on.entry !== null) return { kind: 'entry', entry: on.entry }
  if (on.dividerPanel !== null) return { kind: 'panelBorder', panel: on.dividerPanel }
  return { kind: 'otherPart', part: on.part }
}

/** @purity pure */
function askingPressedOn(on: ScreenPart | null, session: ScreenSession): PressedAsking | null {
  if (on === null) return null
  const question = questionIn(session)
  if (question !== null && on.part === UI_PART_NAMES['U-55']) return { kind: 'question', question }
  const surfaceName = openSurfaceNameIn(session)
  const names: Readonly<Record<string, string>> = UI_PART_NAMES
  return surfaceName !== null && on.part === names[surfaceName] ? { kind: 'surface', surfaceName, questionOver: question } : null
}

// Spec: IN-1, NT-7, WB-10, OP-3, OP-4, OP-24
// Why: a file read can replace the surface or question under a held press (DFC-4164); a surface under a question takes no press but its title bar (DFC-4165); a question is told by reference, as a second QN-5 is another.
/** @purity pure */
export function isPressedAskingUnanswerable(press: PointerPress | null, session: ScreenSession): boolean {
  const asking = press?.askingAtPress
  if (asking === undefined) return false
  const question = questionIn(session)
  if (asking.kind === 'question') return question !== asking.question
  const isPressedUnderQuestion = asking.questionOver !== null && press?.on?.windowGrab === undefined
  return openSurfaceNameIn(session) !== asking.surfaceName || isPressedUnderQuestion || (question !== null && question !== asking.questionOver)
}

/** @purity semi-pure-mutable */
export function collectPress(
  parts: Pick<FrameLoopParts, 'readSession'> & Partial<Pick<FrameLoopParts, 'pointerPress'>>,
  at: PointerInput,
  frame: FrameValues,
  on: ScreenPart | null,
): PointerPress {
  const session = parts.readSession()
  const isInRunBegunOnMarker = at.clickCount >= 2 && parts.pointerPress?.isRunBegunOnMarker() === true
  const resolving = at.clickCount >= 2 ? 'doubleClick' : 'press'
  // Trap: without the Task Group Lanes test a bar clipped under the Task Group Panel still takes the press.
  const isOnLanes = on === null && regionAtPointer(frame.regions, at.x, at.y) === 'taskGroupLanes'
  const pressed = isOnLanes ? itemAtPointer(frame.geometry, at.x, at.y, grabSizesOf(), resolving, landedLinkIn(session)) : null
  // Spec: IMPS-1528, IMPS-1672
  // Why: armed, a label starts a line too; the double-click resolution answers labels (GR-10, GR-11) before other hits.
  const isDependencyArmed = armedOf(session.screen.currentArmModeState)?.kind === 'dependencyArmed'
  const hit = isOnLanes && isDependencyArmed && pressed?.item.kind !== 'task'
    ? itemAtPointer(frame.geometry, at.x, at.y, grabSizesOf(), 'doubleClick', landedLinkIn(session))
    : pressed
  const pressRow = pressedRowOf({ at, hit }, { screen: session.screen, dualCursorFollowing: dualCursorFollowingIn(session), selection: selectedObjectsIn(session) })
  const scrollTrackSideAtPress = scrollTrackSideOf(on, at, parts.pointerPress?.scrollbarsShown() ?? [])
  const askingAtPress = askingPressedOn(on, session)
  return {
    at,
    hit: isInRunBegunOnMarker ? null : hit,
    on,
    pressRow: isInRunBegunOnMarker ? 'PTD-3' : pressRow,
    isInRunBegunOnMarker,
    followedTo: { x: at.x, y: at.y },
    isTaskGroupGrabCarried: false,
    ...measuredAtPress(frame),
    ...(scrollTrackSideAtPress === undefined ? {} : { scrollTrackSideAtPress }),
    ...(askingAtPress === null ? {} : { askingAtPress }),
  }
}

// Spec: CS-2, T-289, T-023d, FR-052
/** @purity non-pure */
export function pointerPressHoldOf() {
  let pressed: PointerPress | null = null
  let previewDocument: Document | null = null
  let heldPropertiesPanelWidthPx: number | null = null
  let scrollbarsShown: ShownScrollbars = []
  let isRunBegunOnMarker = false
  return {
    /** @purity semi-pure-mutable */
    pressed: (): PointerPress | null => pressed,
    /** @purity semi-pure-mutable */
    scrollbarsShown: (): ShownScrollbars => scrollbarsShown,
    /** @purity semi-pure-mutable */
    isRunBegunOnMarker: (): boolean => isRunBegunOnMarker,
    // Spec: IMPS-2124
    /** @purity non-pure */
    holdScrollbarsShown(shown: ShownScrollbars): void {
      scrollbarsShown = shown
    },
    /** @purity semi-pure-mutable */
    previewDocument: (): Document | null => previewDocument,
    /** @purity semi-pure-mutable */
    heldPropertiesPanelWidthPx: (): number | null => heldPropertiesPanelWidthPx,
    /** @purity non-pure */
    hold(press: PointerPress): void {
      pressed = press
      if (press.at.clickCount < 2) isRunBegunOnMarker = press.pressRow === 'PTD-3' && press.hit?.grab === 'GA-18'
    },
    /** @purity non-pure */
    drop(): void {
      pressed = null
    },
    /** @purity non-pure */
    follow(input: HumanInput, isFollowing: boolean): void {
      pressed = followedPressOf(pressed, input, isFollowing)
    },
    /** @purity non-pure */
    moveFollowedBy(by: { readonly dx: number; readonly dy: number }): void {
      if (pressed === null || pressed.followedTo === undefined) return
      const followed = pressed.followedTo
      pressed = { ...pressed, followedTo: { x: followed.x + by.dx, y: followed.y + by.dy } }
    },
    // Why: the carry goes back onto the press because UF-30 is pure and cannot remember it.
    /** @purity non-pure */
    markTaskGroupGrabCarried(): void {
      if (pressed !== null) pressed = { ...pressed, isTaskGroupGrabCarried: true }
    },
    /** @purity non-pure */
    holdPreview(hands: Parameters<typeof previewOfHeldPress>[0], pointerAt: { readonly x: number; readonly y: number } | null, context: InputContext, frame: FrameValues): void {
      previewDocument = previewOfHeldPress(hands, pressed, pointerAt, context, frame)
      heldPropertiesPanelWidthPx = heldPropertiesPanelWidthPxOf(pressed, pointerAt, context)
    },
    /** @purity non-pure */
    forgetPreview(): void {
      previewDocument = null
      heldPropertiesPanelWidthPx = null
    },
  }
}

export type PointerPressHold = ReturnType<typeof pointerPressHoldOf>
