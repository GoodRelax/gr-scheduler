// File: dfc-3737-the-help-names-the-build.test: DFC-3737: the help names the build the page was made from (IMPS-2011, FR-069).

import { describe, expect, it } from 'vitest'

import { helpWindowFromSession } from '../../src/adapter/screen-renderer/open-modals'
import type { DisplayLanguage } from '../../src/adapter/screen-renderer/screen-renderer'
import { emptyScreenSession, type ScreenSession } from '../../src/use-case/advance-screen-session/advance-screen-session'
import { REQUIREMENTS } from './cr-541-stage'

const AREA = { belowAppHeader: { x: 0, y: 37, width: 1280, height: 763 } }
const BUILT_AT = '2026-11-30T08:10:23Z'
const KNOWN_SCHEMA = '2026-11-29T06:07:34Z'
const IMPS_2011 = '頁がバージョンを刻んでいないとき、`GRS` は、バージョンの行を出さないこと。'

const helpShownIn = (helpLanguage: DisplayLanguage): ScreenSession =>
  ({
    ...emptyScreenSession,
    screen: {
      ...emptyScreenSession.screen,
      screenLanguage: helpLanguage,
      helpLanguage,
      currentHelpDisplayState: { kind: 'shown', child: { kind: 'normal' } },
    },
  }) as unknown as ScreenSession

const buildLineOf = (language: DisplayLanguage, builtAt: string | null): string | undefined =>
  helpWindowFromSession(helpShownIn(language), 'Control', AREA, { builtAt: builtAt, newestKnownGrsJsonVersion: KNOWN_SCHEMA })?.helpLegal.buildVersion

describe('IMPS-2011 -- the manuscript still says so', () => {
  it(IMPS_2011, () => {
    expect(REQUIREMENTS).toContain(IMPS_2011)
  })
})

// Spec: IMPS-2011, FR-069, IMPS-1088
describe('DFC-3737 -- the help shows the build version as stamped, in either help language', () => {
  it.each([
    ['en', `GRS version ${BUILT_AT}`],
    ['ja', `GRS バージョン ${BUILT_AT}`],
  ] as const)('%s', (language, line) => {
    expect(buildLineOf(language, BUILT_AT)).toBe(line)
  })

  it('a page that was not built shows no build line', () => {
    expect(buildLineOf('en', null)).toBe('')
  })

  // Spec: IMPS-2011, SCN-112
  it('a page that was not built shows no schema value either, even when the GRS knows its shape', () => {
    expect(helpWindowFromSession(helpShownIn('en'), 'Control', AREA, { builtAt: null, newestKnownGrsJsonVersion: KNOWN_SCHEMA })?.helpLegal.schemaVersion).toBe('')
  })

  // Spec: IMPS-2011, JDG-4657, JDG-4676
  it.each([
    ['en', 'GRS JSON Schema version 2026-11-29T06:07:34Z'],
    ['ja', 'GRS JSON スキーマ バージョン 2026-11-29T06:07:34Z'],
  ] as const)('%s: the second value names the GRS JSON shape the GRS knows', (language, line) => {
    expect(helpWindowFromSession(helpShownIn(language), 'Control', AREA, { builtAt: BUILT_AT, newestKnownGrsJsonVersion: KNOWN_SCHEMA })?.helpLegal.schemaVersion).toBe(line)
  })
})
