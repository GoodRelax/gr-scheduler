// Unit test helper: S5 commit 1 only -- the hand-written display and preference steps, kept for the comparison.

import type { EventOf, ScreenStep, ScreenValues, ScreenValuesEffect } from '../../../src/use-case/advance-screen-session/screen-values'
import { NO_EFFECTS, unchanged } from '../../../src/use-case/step-by-table/step-by-table'

const SCREEN_VALUES_INITIAL_CHILDREN = { 'paletteDisplayStateMachine.shown': { kind: 'expanded' } } as const
function moved(values: ScreenValues, patch: Partial<ScreenValues>, effects: readonly ScreenValuesEffect[] = NO_EFFECTS): ScreenStep {
  return { state: { ...values, ...patch }, effects }
}
function stayed(values: ScreenValues, effects: readonly ScreenValuesEffect[]): ScreenStep {
  return { state: values, effects }
}

/** @purity pure */
export function legacyDisplayHandlers() {

  // Spec: IMPS-1843, IMPS-1844
  /** @purity pure */
  function onPaletteToggled(values: ScreenValues): ScreenStep {
    if (values.currentPaletteDisplayState.kind === 'hidden') {
      const child = SCREEN_VALUES_INITIAL_CHILDREN['paletteDisplayStateMachine.shown']
      return moved(values, { currentPaletteDisplayState: { kind: 'shown', child } })
    }
    return moved(values, { currentPaletteDisplayState: { kind: 'hidden' } })
  }

  // Spec: IMPS-1835, IMPS-1836, IMPS-1837
  /** @purity pure */
  function onPaletteMinimizeToggled(values: ScreenValues): ScreenStep {
    const palette = values.currentPaletteDisplayState
    if (palette.kind === 'hidden') return unchanged(values)
    const kind = palette.child.kind === 'expanded' ? 'minimized' : 'expanded'
    return moved(values, { currentPaletteDisplayState: { kind: 'shown', child: { kind } } })
  }

  // Spec: IMPS-1831, IMPS-1832, IMPS-1833
  /** @purity pure */
  function onMilestoneListToggled(values: ScreenValues): ScreenStep {
    const kind = values.currentMilestoneListDisplayState.kind === 'closed' ? 'open' : 'closed'
    return moved(values, { currentMilestoneListDisplayState: { kind } })
  }

  /** @purity pure */
  function onFullScreenEntryPressed(values: ScreenValues): ScreenStep {
    return stayed(values, [{ type: 'askBrowserForFullScreen' }])
  }

  /** @purity pure */
  function onFullScreenChanged(values: ScreenValues, event: EventOf<'fullScreenChanged'>): ScreenStep {
    const isFull = values.currentFullScreenModeState.kind === 'full'
    const isFullScreen = event.isFullScreen
    if (isFull === isFullScreen) return unchanged(values)
    return moved(values, { currentFullScreenModeState: { kind: isFullScreen ? 'full' : 'normal' } })
  }

  /** @purity pure */
  function onScaleMessageRaised(
    values: ScreenValues,
    event: EventOf<'displayScaleStepped'> | EventOf<'verticalZoomEndReached'>,
  ): ScreenStep {
    const timer = values.currentScaleMessageDisplayState.kind === 'hidden' ? 'startScaleMessageTimer' : 'restartScaleMessageTimer'
    const scaleMessage = { kind: 'shown', percent: event.percent, end: event.end } as const
    return moved(values, { currentScaleMessageDisplayState: scaleMessage }, [{ type: timer }])
  }

  /** @purity pure */
  function onScaleMessageTimeElapsed(values: ScreenValues): ScreenStep {
    if (values.currentScaleMessageDisplayState.kind === 'hidden') return unchanged(values)
    return moved(values, { currentScaleMessageDisplayState: { kind: 'hidden' } })
  }

  // Spec: IMPS-1186, IMPS-1188, IMPS-1190, UN-10
  /** @purity pure */
  function onScreenLanguageChosen(
    values: ScreenValues,
    event: EventOf<'screenLanguageChosen'>,
  ): ScreenStep {
    const screenLanguage = event.screenLanguage
    return moved(values, { screenLanguage }, [{ type: 'storeScreenLanguage', screenLanguage }])
  }

  // Spec: IMPS-1188, IMPS-1190, FR-380
  /** @purity pure */
  function onHelpLanguageChosen(values: ScreenValues, event: EventOf<'helpLanguageChosen'>): ScreenStep {
    const helpLanguage = event.helpLanguage
    return moved(values, { helpLanguage }, [{ type: 'writeHelpLanguage', helpLanguage }])
  }

  // Spec: IMPS-1204, IMPS-1207, IMPS-145
  /** @purity pure */
  function onThemePreferenceChosen(
    values: ScreenValues,
    event: EventOf<'themePreferenceChosen'>,
  ): ScreenStep {
    const themePreference = event.themePreference
    return moved(values, { themePreference }, [{ type: 'storeThemePreference', themePreference }])
  }

  // Spec: IMPS-1787, IMPS-1795, IMPS-1796
  /** @purity pure */
  function onPropertyPanelWidthSettled(
    values: ScreenValues,
    event: EventOf<'propertyPanelWidthSettled'>,
  ): ScreenStep {
    const propertyPanelWidth = event.propertyPanelWidth
    return moved(values, { propertyPanelWidth }, [{ type: 'storePropertyPanelWidth', propertyPanelWidth }])
  }

  // Spec: T-280, PV-4, IMPS-1667
  /** @purity pure */
  function onProgressMarkerPressed(
    values: ScreenValues,
    event: EventOf<'progressMarkerPressed'>,
  ): ScreenStep {
    const held = values.rememberedActuals
    const kept = Object.entries(held).filter(([uid]) => Number(uid) !== event.taskUid)
    const remembered = event.rememberedActual
    const rememberedActuals =
      remembered === null ? Object.fromEntries(kept) : { ...held, [event.taskUid]: remembered }
    return moved(values, { rememberedActuals }, [
      { type: 'writeProgressStep', taskUid: event.taskUid, writes: event.writes },
    ])
  }

  /** @purity pure */
  function onHintTargetChanged(values: ScreenValues): ScreenStep {
    if (values.currentTooltipDisplayState.kind === 'allowed') return unchanged(values)
    return moved(values, { currentTooltipDisplayState: { kind: 'allowed' } })
  }

  // Spec: T-280, S-484, FR-135, IC-141
  /** @purity pure */
  function onParentTaskLinksToggled(values: ScreenValues): ScreenStep {
    const kind = values.currentParentTaskLinksDisplayState.kind === 'hidden' ? 'shown' : 'hidden'
    return moved(values, { currentParentTaskLinksDisplayState: { kind } })
  }

  return {
    paletteToggled: onPaletteToggled,
    paletteMinimizeToggled: onPaletteMinimizeToggled,
    milestoneListToggled: onMilestoneListToggled,
    fullScreenEntryPressed: onFullScreenEntryPressed,
    fullScreenChanged: onFullScreenChanged,
    displayScaleStepped: onScaleMessageRaised,
    verticalZoomEndReached: onScaleMessageRaised,
    scaleMessageTimeElapsed: onScaleMessageTimeElapsed,
    screenLanguageChosen: onScreenLanguageChosen,
    helpLanguageChosen: onHelpLanguageChosen,
    themePreferenceChosen: onThemePreferenceChosen,
    propertyPanelWidthSettled: onPropertyPanelWidthSettled,
    progressMarkerPressed: onProgressMarkerPressed,
    hintTargetChanged: onHintTargetChanged,
    parentTaskLinksToggled: onParentTaskLinksToggled,
  }
}
