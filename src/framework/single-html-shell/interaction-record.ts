// File: SingleHtmlShell frame loop: keeps the interaction record (FR-102) within S-207 and hands it to the clipboard.
// @unit      UF-160  (docs/spec/05-07-design.md, table T-075)
// @component SingleHtmlShell, layer Framework (table T-062)
// @purity    non-pure

import type { ScheduleLayout } from '../../entity/layout-engine/schedule-layout/schedule-layout'
import type { ScreenSession } from '../../use-case/advance-screen-session/advance-screen-session'
import type { HumanInput } from '../../adapter/input-command-translator/input-command-translator'
import { writeClipboard } from '../../adapter/clipboard-gateway/clipboard-gateway'
import type { FrameLoopHands } from './frame-loop'
import { readMonotonicMs } from './clock-readers'
import {
  dualCursorFollowingIn,
  isQuestionAskedIn,
  isRecordingInteractionsIn,
  panelShowingIn,
  standingNoticesIn,
} from './screen-session-queries'

// Trap: the dash the record already writes for an empty value; IR-2's third value of S-99h is none.
const UNREAD_IN_RECORD = '-'

const PANEL_NOT_SHOWN_IN_RECORD = 'none'

const HAND_OUT_FAILED = { type: 'interactionRecordHandOutFailed' } as const

// Trap: single-html-shell.ts answers this when the focus is on no field and no entrance.
export const FOCUS_ON_DOCUMENT_BODY = 'body'

// Why: paletteDisplayStateMachine.hidden has no child, so a hidden palette is never minimized.
/** @purity pure */
function paletteMinimizedForRecordOf(session: ScreenSession): boolean {
  const palette = session.screen.currentPaletteDisplayState
  return palette.kind === 'shown' && palette.child.kind === 'minimized'
}

export type InteractionRecordHands = Pick<FrameLoopHands, 'readSession' | 'readEnvironment' | 'screen' | 'clipboard' | 'sendFromFlow'>

export interface InteractionRecorder {
  appendRecordedLine(what: string, detail: string): void
  beginInteractionRecord(): void
  handInteractionRecordToClipboard(): void
}

// Spec: IMPS-824
/** @purity pure */
function interactionRecordTextOf(recordedLines: readonly string[], offered: number, dropped: number): string {
  const head = [
    'GRS interaction record (FR-102) -- no document contents are recorded',
    `lines: ${recordedLines.length} kept of ${offered} offered, ` +
      `${dropped} dropped from the oldest end ` +
      `(cap ${NOT_STORED_INTERACTION_RECORD_LIMITS['S-207']}, S-207)`,
    'seq\tms\twhat\tdetail',
  ]
  return [...head, ...recordedLines].join('\n')
}

/** @purity non-pure */
export function interactionRecorderOf(hands: InteractionRecordHands): InteractionRecorder {
  const recordedLines: string[] = []
  let interactionRecordDropped = 0
  let interactionRecordBeganAt = 0
  let interactionRecordOffered = 0

  // Spec: IMPS-824
  /** @purity non-pure */
  function appendRecordedLine(what: string, detail: string): void {
    interactionRecordOffered += 1
    const foundAt = Math.round(readMonotonicMs() - interactionRecordBeganAt)
    recordedLines.push(`${interactionRecordOffered}\t${foundAt}\t${what}\t${detail}`)
    while (recordedLines.length > NOT_STORED_INTERACTION_RECORD_LIMITS['S-207']) {
      recordedLines.shift()
      interactionRecordDropped += 1
    }
  }

  // Spec: IMPS-821
  /** @purity non-pure */
  function beginInteractionRecord(): void {
    forgetRecordedLines()
    interactionRecordBeganAt = readMonotonicMs()
    recordLine(hands, recorder, 'record', 'started entrance=IC-76')
  }

  // Spec: IMPS-821, IMPS-822, T-295
  /** @purity non-pure */
  function handInteractionRecordToClipboard(): void {
    appendRecordedLine('record', 'stopped entrance=IC-76')
    const text = interactionRecordTextOf(recordedLines, interactionRecordOffered, interactionRecordDropped)
    const seam = hands.clipboard
    if (seam === undefined) return hands.sendFromFlow(HAND_OUT_FAILED)
    void writeClipboard(seam, { kind: 'record', text }).then((writing) => (writing.ok ? forgetRecordedLines() : hands.sendFromFlow(HAND_OUT_FAILED)))
  }

  /** @purity non-pure */
  function forgetRecordedLines(): void {
    recordedLines.length = 0
    interactionRecordDropped = 0
    interactionRecordOffered = 0
  }

  const recorder: InteractionRecorder = {
    appendRecordedLine,
    beginInteractionRecord,
    handInteractionRecordToClipboard,
  }
  return recorder
}

// Spec: FR-102, S-207
/** @purity non-pure */
export function recordLine(
  hands: InteractionRecordHands,
  recorder: Pick<InteractionRecorder, 'appendRecordedLine'>,
  what: string,
  detail: string,
): void {
  if (!isRecordingInteractionsIn(hands.readSession())) return
  recorder.appendRecordedLine(what, detail)
}

/** @purity pure */
function recordedModifiers(modifiers: HumanInput['modifiers']): string {
  const held =
    (modifiers.isCtrlPressed ? 'C' : '') +
    (modifiers.isShiftPressed ? 'S' : '') +
    (modifiers.isAltPressed ? 'A' : '') +
    (modifiers.isMetaPressed ? 'M' : '')
  return held === '' ? '-' : held
}

// Trap: a one-character key is typed text; recording it puts document contents in the record.
/** @purity pure */
function recordedKey(key: string): string {
  return key.length <= 1 ? '#' : key
}

// Spec: IMPS-823
/** @purity non-pure */
export function recordHappening(
  hands: InteractionRecordHands,
  recorder: Pick<InteractionRecorder, 'appendRecordedLine'>,
  input: HumanInput,
): void {
  if (!isRecordingInteractionsIn(hands.readSession())) return
  const mods = `mods=${recordedModifiers(input.modifiers)}`
  if (input.kind === 'pointer') {
    recordLine(hands, recorder,
      'in.pointer',
      `${input.phase} x=${Math.round(input.x)} y=${Math.round(input.y)} ` +
        `button=${input.button} clicks=${input.clickCount} ${mods}`,
    )
    return
  }
  if (input.kind === 'wheel') {
    recordLine(hands, recorder,
      'in.wheel',
      `x=${Math.round(input.x)} y=${Math.round(input.y)} notches=${input.notches} ${mods}`,
    )
    return
  }
  recordLine(hands, recorder, 'in.key', `key=${recordedKey(input.key)} ${mods}`)
}

// Spec: FR-102, IF-1, IR-2, IMPS-823, IR-4
// Why: svg is the picture beneath and the marquee overlay joined, so a held marquee still counts (CR-736).
// Trap: SVG names are camelCase (clipPath); a lower-case-only pattern drops them from IR-4's census (DFC-2710).
/** @purity non-pure */
export function recordFrame(
  hands: InteractionRecordHands,
  recorder: Pick<InteractionRecorder, 'appendRecordedLine'>,
  svg: string,
  drawnLayout: ScheduleLayout,
): void {
  const session = hands.readSession()
  if (!isRecordingInteractionsIn(session)) return
  const drawn = new Map<string, number>()
  for (const found of svg.matchAll(/<([a-zA-Z]+)[\s/>]/g)) {
    const tag = found[1] ?? ''
    drawn.set(tag, (drawn.get(tag) ?? 0) + 1)
  }
  const census = [...drawn.entries()]
    .sort((a, b) => (a[0] < b[0] ? -1 : 1))
    .map(([tag, many]) => `${tag}=${many}`)
    .join(' ')
  recordLine(hands, recorder,
    'frame',
    `w=${hands.readEnvironment().width} h=${hands.readEnvironment().height} ` +
      `taskGroups=${drawnLayout.taskGroups.length} bars=${drawnLayout.placements.length} ` +
      `svgBytes=${svg.length} ${census} follow=${dualCursorFollowingIn(session) ?? '-'} ` +
      `minimized=${paletteMinimizedForRecordOf(session)} ` +
      `glyphList=${session.screen.currentMilestoneListDisplayState.kind === 'open'} ` +
      `notices=${standingNoticesIn(session).length} asking=${isQuestionAskedIn(session)} ` +
      `focus=${hands.screen?.readFocusPosition?.() ?? UNREAD_IN_RECORD} ` +
      `panel=${panelShowingIn(session) ?? PANEL_NOT_SHOWN_IN_RECORD} ` +
      `noticeReasons=${recordedNoticeReasons(hands)}`,
  )
}

// Spec: IR-3, IR-2
/** @purity semi-pure-mutable */
function recordedNoticeReasons(hands: InteractionRecordHands): string {
  const standing = standingNoticesIn(hands.readSession())
  if (standing.length === 0) return UNREAD_IN_RECORD
  return standing.map((one) => one.reason).join(',')
}

// <generated -- do not edit by hand>
// Single source of truth:
//   docs/spec/_source/settings.json (table T-206)
// Rebuild: npm run gen   ||   npm run gen:check fails on drift.
// Spec: T-206
const NOT_STORED_INTERACTION_RECORD_LIMITS: {
  readonly 'S-207': number
} = {
  'S-207': 2000,
}
// </generated>
