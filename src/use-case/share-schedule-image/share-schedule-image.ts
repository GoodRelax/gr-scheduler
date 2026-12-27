// File: ShareScheduleImage: empties the screen values an export picture of use case UC-017 is drawn with, keeping only the languages and the theme.
// @unit      UF-305  (docs/spec/05-07-design.md, table T-075)
// @component ShareScheduleImage, layer UseCase (table T-062)
// @purity    pure
// @publishes table T-064 row PI-59

import {
  emptyScreenSession,
  type ScreenSession,
  type ScreenValues,
} from '../advance-screen-session/advance-screen-session'

// Spec: CP-59, FR-080, EP-11, EP-12, EP-15, EP-16, EP-17, EP-18, EP-19, EP-20, EP-21, EP-22, EP-23, EP-25, IMPS-958
/** @purity pure */
export function pictureSessionOf(session: ScreenSession): ScreenSession {
  const now = session.screen
  const screen: ScreenValues = {
    ...emptyScreenSession.screen,
    screenLanguage: now.screenLanguage,
    helpLanguage: now.helpLanguage,
    themePreference: now.themePreference,
    currentPaletteDisplayState: { kind: 'hidden' },
  }
  return { ...emptyScreenSession, screen }
}
