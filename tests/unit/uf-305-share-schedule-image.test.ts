// File: uf-305-share-schedule-image.test: Unit test: UF-305 share-schedule-image (UC-017, CP-59, PI-59).

import { describe, expect, it } from 'vitest'

import { emptyScreenSession, type ScreenSession } from '../../src/use-case/advance-screen-session/advance-screen-session'
import { pictureSessionOf } from '../../src/use-case/share-schedule-image/share-schedule-image'

const OPEN_PALETTE = { kind: 'shown' }
const WIDE_PANEL = 420

/** @purity pure */
function sessionOnScreen(): ScreenSession {
  const screen = {
    ...emptyScreenSession.screen,
    screenLanguage: 'ja',
    helpLanguage: 'en',
    themePreference: 'dark',
    propertiesPanelWidthPx: WIDE_PANEL,
    currentPaletteDisplayState: OPEN_PALETTE,
  }
  return { ...emptyScreenSession, screen } as unknown as ScreenSession
}

// Spec: CP-59, FR-080, EP-11, EP-12
describe('UF-305 -- an export picture is drawn from empty screen values that keep only the languages and the theme', () => {
  it('keeps the screen language, the help language and the theme', () => {
    const picture = pictureSessionOf(sessionOnScreen())
    expect([picture.screen.screenLanguage, picture.screen.helpLanguage, picture.screen.themePreference]).toEqual(['ja', 'en', 'dark'])
  })

  it('draws no palette and takes no other screen value from the session', () => {
    const picture = pictureSessionOf(sessionOnScreen())
    expect(picture.screen.currentPaletteDisplayState).toEqual({ kind: 'hidden' })
    expect(picture.screen.propertiesPanelWidthPx).toBe(emptyScreenSession.screen.propertiesPanelWidthPx)
  })

  it('takes every other region from the empty session, so the same document draws the same picture', () => {
    const { screen: _pictureScreen, ...pictureRest } = pictureSessionOf(sessionOnScreen())
    const { screen: _emptyScreen, ...emptyRest } = emptyScreenSession
    expect(pictureRest).toEqual(emptyRest)
  })

  it('leaves the session it reads as it was', () => {
    const session = sessionOnScreen()
    pictureSessionOf(session)
    expect(session.screen.propertiesPanelWidthPx).toBe(WIDE_PANEL)
  })
})
