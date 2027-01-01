// AdvanceScreenSession -- the steps of the display machines (palette, milestone list, full screen, scale message, tooltip, parent task links) and the preferences.
//
// @unit      UF-303   (docs/spec/05-07-design.md, table T-075)
// @component AdvanceScreenSession, layer UseCase (table T-062)
// @purity    pure

import type { EventOf, ScreenFileTools, ScreenValuesEvent, ScreenValuesTableParts } from './screen-values'
import type { TablePartsFor } from '../step-by-table/step-by-table'

// Why: the events whose parts this file holds; the type of the parts reads them.
export const SCREEN_DISPLAY_TABLE_EVENTS = [
  'paletteToggled',
  'paletteMinimizeToggled',
  'milestoneListToggled',
  'fullScreenEntryPressed',
  'fullScreenChanged',
  'displayScaleStepped',
  'verticalZoomEndReached',
  'scaleMessageTimeElapsed',
  'screenLanguageChosen',
  'helpLanguageChosen',
  'themePreferenceChosen',
  'propertiesPanelWidthPxSettled',
  'progressMarkerPressed',
  'documentReplacedByAnother',
  'hintTargetChanged',
  'parentTaskLinksToggled',
] as const satisfies readonly ScreenValuesEvent['type'][]

export type ScreenDisplayTableEvent = EventOf<(typeof SCREEN_DISPLAY_TABLE_EVENTS)[number]>

// Why: the table holds every cell; these parts write only the root values and the effect arguments the events carry.
// Spec: IMPS-1843, IMPS-1844, IMPS-1835, IMPS-1836, IMPS-1837, IMPS-1831, IMPS-1832, IMPS-1833, IMPS-1186, IMPS-1188, IMPS-1190, UN-10, FR-380, IMPS-1204, IMPS-1207, IMPS-145, IMPS-1787, IMPS-1795, IMPS-1796, T-280, PV-4, IMPS-1667, IMPS-2379, S-484, FR-135, IC-141
/** @purity pure */
export function screenDisplayPartsOf(_tools: ScreenFileTools): TablePartsFor<ScreenValuesTableParts, ScreenDisplayTableEvent> {
  return {
    carried: {},
    effects: {
      storeScreenLanguage: (_before, event) => ({ type: 'storeScreenLanguage', screenLanguage: event.screenLanguage }),
      writeHelpLanguage: (_before, event) => ({ type: 'writeHelpLanguage', helpLanguage: event.helpLanguage }),
      storeThemePreference: (_before, event) => ({ type: 'storeThemePreference', themePreference: event.themePreference }),
      storePropertiesPanelWidthPx: (_before, event) => ({ type: 'storePropertiesPanelWidthPx', propertiesPanelWidthPx: event.propertiesPanelWidthPx }),
      writeProgressStep: (_before, event) => ({ type: 'writeProgressStep', taskUid: event.taskUid, writes: event.writes }),
    },
    root: {
      screenLanguageChosen: (_branch, _before, event) => ({ screenLanguage: event.screenLanguage }),
      helpLanguageChosen: (_branch, _before, event) => ({ helpLanguage: event.helpLanguage }),
      themePreferenceChosen: (_branch, _before, event) => ({ themePreference: event.themePreference }),
      propertiesPanelWidthPxSettled: (_branch, _before, event) => ({ propertiesPanelWidthPx: event.propertiesPanelWidthPx }),
      /** @purity pure */
      progressMarkerPressed: (_branch, before, event) => {
        const kept = Object.entries(before.rememberedActuals).filter(([uid]) => Number(uid) !== event.taskUid)
        const remembered = event.rememberedActual
        const rememberedActuals = remembered === null ? Object.fromEntries(kept) : { ...before.rememberedActuals, [event.taskUid]: remembered }
        return { rememberedActuals }
      },
      documentReplacedByAnother: (_branch, before) => ({ rememberedActuals: Object.keys(before.rememberedActuals).length === 0 ? before.rememberedActuals : {} }),
    },
  }
}
