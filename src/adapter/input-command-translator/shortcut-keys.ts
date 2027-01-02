// File: InputCommandTranslator: turns a key press into an operation by table T-036.
// @unit      UF-90   (docs/spec/05-07-design.md, table T-075)
// @component InputCommandTranslator, layer Adapter (table T-062)
// @purity    pure

import { escapeTarget, type EscapeContext } from '../../entity/document-model/screen-state/screen-state'
import { isToolWindowOpenIn } from '../../use-case/advance-screen-session/advance-screen-session'
import { taskByUid } from '../../entity/document-model/schedule/schedule'
import type { DocumentCommand } from '../../use-case/edit-document/edit-document'
import type { InputModifiers, KeyInput } from './input-source'
import {
  CONSUMED_ELSEWHERE,
  KEY,
  UNASSIGNED,
  acted,
  changed,
  changedInOrder,
  isCombo,
  isSingleCharacterKey,
  type InputAction,
  type InputContext,
  type TranslatedInput,
  scheduleDataOf,
} from './input-command-translator'
import { displayScaleStep } from './display-scale-steps'
import {
  fitWrites,
  keyZoomFactor,
  verticalZoomAnswer,
  statusLineWrites,
  zoomTimes,
  zoomWrites,
} from './zoom-and-fit'

export interface ModifierCombos {
  readonly isPlain: boolean
  readonly isCtrlOnly: boolean
  readonly isShiftOnly: boolean
  readonly isAltOnly: boolean
  readonly isCtrlShift: boolean
}

// Spec: T-036, MK-1, MK-2, MK-3, MK-4, MK-5
// Why: the key table and the wheel read the same five combos; one reading keeps their names the same.
/** @purity pure */
export function modifierCombosOf(modifiers: InputModifiers): ModifierCombos {
  return {
    isPlain: isCombo(modifiers, false, false, false),
    isCtrlOnly: isCombo(modifiers, true, false, false),
    isShiftOnly: isCombo(modifiers, false, true, false),
    isAltOnly: isCombo(modifiers, false, false, true),
    isCtrlShift: isCombo(modifiers, true, true, false),
  }
}

/** @purity pure */
function clipboardOrHistoryActionOfKey(key: string, combos: ModifierCombos): InputAction | null {
  const { isCtrlOnly: ctrl, isCtrlShift: ctrlShift } = combos
  if (ctrl && key === KEY.c) return { kind: 'copySelection' }
  if (ctrl && key === KEY.v) return { kind: 'pasteClipboard' }
  if (ctrl && key === KEY.z) return { kind: 'undoEdit' }
  if (ctrl && key === KEY.y) return { kind: 'redoEdit' }
  if (ctrlShift && key === KEY.z) return { kind: 'redoEdit' }
  return null
}

// Spec: T-036, SK-9, SK-10, SK-21
/** @purity pure */
function fileOrTitleActionOfKey(key: string, combos: ModifierCombos): InputAction | null {
  const { isPlain: plain, isCtrlOnly: ctrl } = combos
  if (plain && key === KEY.f2) {
    return { kind: 'editInPlace', target: { kind: 'documentTitle' } }
  }
  if (ctrl && key === KEY.o) return { kind: 'openDocumentFile' }
  if (ctrl && key === KEY.s) return { kind: 'saveDocumentFile' }
  if (ctrl && key === KEY.r) return { kind: 'reopenDocumentFile' }
  if (plain && key === KEY.n) return { kind: 'startNewDocument' }
  return null
}

// Spec: T-036, IN-5a, IN-4, MK-10, SK-24, IMPS-1874, IMPS-1875, IMPS-1876, SK-10, SK-20, SK-21, SK-6, SK-7, SK-9, IMPS-1887, SK-1, SK-1a
/** @purity pure */
export function commandFromKey(input: KeyInput, context: InputContext): TranslatedInput {
  const key = input.key
  const combos = modifierCombosOf(input.modifiers)
  const { isPlain: plain, isCtrlOnly: ctrl, isShiftOnly: shiftOnly, isCtrlShift: ctrlShift } = combos
  const isDeleteKey = key === KEY.del || key === KEY.backspace

  // Why: a field asked for but not yet focused takes its keys too, or the first letter typed after MK-13 or HF-14 reaches SK-14 or SK-18 instead of the name.
  if (context.isTextEntryUnsettled || context.isTextFieldFocusWanted === true) {
    if ((plain || shiftOnly) && isSingleCharacterKey(key)) return UNASSIGNED
    if (plain && isDeleteKey) return UNASSIGNED
  }
  if (context.isTextEntryUnsettled) {
    if (ctrl && (key === KEY.c || key === KEY.v || key === KEY.a)) return UNASSIGNED
  }

  if (plain && key === KEY.enter) {
    if (context.isNotificationStanding === true) return acted({ kind: 'dismissStandingNotification' })
    if (context.isTextEntryUnsettled) return acted({ kind: 'settleTextEntry' })
    // Why: same kind as the settle stage; only the shell knows whether its commit settled anything.
    if (context.isPropertiesPanelShowing === true) return acted({ kind: 'settleTextEntry' })
    // Trap: with nothing chosen (task groups too) Enter stays unassigned, or tabbed-to controls lose activation.
    return escapeContextOf(context).isSelectionStanding === true ? CONSUMED_ELSEWHERE : UNASSIGNED
  }

  if (plain && key === KEY.escape) {
    return escapeTarget(escapeContextOf(context)) === null
      ? UNASSIGNED
      : CONSUMED_ELSEWHERE
  }

  if (ctrl && key === KEY.a) return CONSUMED_ELSEWHERE
  if (ctrl && key === KEY.f) return CONSUMED_ELSEWHERE

  if (plain && isDeleteKey) {
    return changed(deleteCommandsFor(context))
  }

  const shellAction = clipboardOrHistoryActionOfKey(key, combos) ?? fileOrTitleActionOfKey(key, combos)
  if (shellAction !== null) return acted(shellAction)

  if (ctrlShift && key === KEY.e) return CONSUMED_ELSEWHERE
  // Why: screenEventFromInput sends F1, P and F11 (T-280, PI-18); acting here as well asks twice.
  if (plain && (key === KEY.f1 || key === KEY.p || key === KEY.f11)) return CONSUMED_ELSEWHERE

  if (isTimeZoomKey(input)) {
    const factor = keyZoomFactor(context, key === KEY.plus)
    return changed(zoomWrites(context, zoomTimes(context, factor, 'x'), null, null, null))
  }
  if (isVerticalZoomKey(input)) {
    return verticalZoomAnswer(context, keyZoomFactor(context, key === KEY.plus), null, null)
  }

  // Trap: Ctrl alone with + / - / 0 stays UNASSIGNED; it is the browser's own zoom (T-255).
  if (isDisplayScaleKey(input)) {
    return displayScaleStep(context, key === KEY.plus ? 1 : -1)
  }

  if (plain && key === KEY.f) return changedInOrder(fitWrites(context))

  if (ctrlShift && key === KEY.d) {
    return changed(statusLineWrites(context))
  }

  return UNASSIGNED
}

/** @purity pure */
function isPlusOrMinus(key: string): boolean {
  return key === KEY.plus || key === KEY.minus
}

// Spec: SK-16, SK-16b
/** @purity pure */
function isTimeZoomKey(input: KeyInput): boolean {
  return isCombo(input.modifiers, false, true, false) && isPlusOrMinus(input.key)
}

// Spec: SK-16a, SK-16c
/** @purity pure */
function isVerticalZoomKey(input: KeyInput): boolean {
  return isCombo(input.modifiers, false, false, true) && isPlusOrMinus(input.key)
}

// Spec: SK-22, SK-23, MK-10, IMPS-1876, IMPS-1236
/** @purity pure */
function isDisplayScaleKey(input: KeyInput): boolean {
  return isCombo(input.modifiers, true, true, false) && isPlusOrMinus(input.key)
}

// Spec: EL-17, UN-8, FR-039
/** @purity pure */
export function isViewScaleKey(input: KeyInput): boolean {
  return isTimeZoomKey(input) || isVerticalZoomKey(input) || isDisplayScaleKey(input)
}

// Spec: SK-3, SL-1, FR-046, IMPS-1400, IMPS-1417, IMPS-1419, PTL-11
/** @purity pure */
function deleteCommandsFor(context: InputContext): readonly DocumentCommand[] {
  const schedule = scheduleDataOf(context)
  const commands: DocumentCommand[] = []
  for (const one of context.selection.items) {
    switch (one.kind) {
      case 'task':
        commands.push({ type: 'deleteTask', taskUid: one.uid })
        break
      case 'dependency': {
        const successor = taskByUid(schedule, one.successorUid)
        const edge = successor === null ? undefined : successor.predecessorLinks?.[one.ordinal]
        if (edge === undefined) break
        commands.push({
          type: 'deleteDependency',
          predecessorUid: edge.predecessorUid,
          successorUid: one.successorUid,
        })
        break
      }
      case 'highlightBox':
        commands.push({ type: 'deleteHighlightBox', highlightBoxId: one.id })
        break
      case 'commentBox':
        commands.push({ type: 'deleteCommentBox', commentBoxId: one.id })
        break
      case 'statusLine':
        commands.push({ type: 'editProject', clear: ['/statusDate'] })
        break
      case 'parentTaskLink':
        commands.push({ type: 'editTask', taskUid: one.childUid, clear: ['/parentTaskUid'] })
        break
    }
  }
  return commands
}

// Spec: IN-4, IN-1, IF-9
// Why: the focus answer stands the rung (IF-9); a held press gives the Esc to its interruption (IN-1).
/** @purity pure */
function isTextEntryRungOf(context: InputContext): boolean {
  return context.isTextEntryFocused === true && context.pressed === null
}

// Spec: IN-4
/** @purity pure */
export function escapeContextOf(context: InputContext): EscapeContext {
  const report = context.delayDiagnosisReport ?? null
  const resourceList = context.resourceList ?? null
  const holidaySettings = context.holidaySettings ?? null
  return {
    isNotificationStanding: context.isNotificationStanding === true,
    isTextEntryUnsettled: isTextEntryRungOf(context),
    isSurfaceOpen: context.screen.currentDialogDisplayState.kind === 'open',
    isDragInProgress: context.pressed !== null,
    isSearchWindowStanding: isToolWindowOpenIn(context.screen, 'currentSearchWindowDisplayState'),
    isHelpStanding: isToolWindowOpenIn(context.screen, 'currentHelpDisplayState'),
    isDelayDiagnosisReportStanding: report !== null && report.shown !== 'minimized',
    focusedWindow: context.focusedWindow ?? null,
    isDelayDiagnosisReportInFront: report?.isInFront === true,
    isResourceListStanding: resourceList !== null && resourceList.shown !== 'minimized',
    isResourceListInFront: resourceList?.isInFront === true,
    isHolidaySettingsStanding: holidaySettings !== null && holidaySettings.shown !== 'minimized',
    isHolidaySettingsInFront: holidaySettings?.isInFront === true,
    isFocusInPropertiesPanel: context.isFocusInPropertiesPanel === true,
    isArmed: context.screen.currentArmModeState.kind !== 'notArmed',
    isPropertiesPanelOpen: context.isPropertiesPanelShowing === true,
    isSelectionStanding: context.selection.items.length > 0 || (context.chosenTaskGroups?.length ?? 0) > 0,
    isDualCursorMode: context.dualCursorFollowing !== null,
    isFullScreen: context.screen.currentFullScreenModeState.kind === 'full',
  }
}
