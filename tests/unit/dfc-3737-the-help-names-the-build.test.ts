// DFC-3737: the help names the build the page was made from (IMPS-2011, FR-069).

import { describe, expect, it } from 'vitest'

import { helpModalFromSession } from '../../src/adapter/screen-renderer/open-modals'
import type { DisplayLanguage } from '../../src/adapter/screen-renderer/screen-renderer'
import { emptyScreenSession, type ScreenSession } from '../../src/use-case/advance-screen-session/advance-screen-session'
import { REQUIREMENTS } from './cr-541-stage'

const AREA = { belowAppHeader: { x: 0, y: 37, width: 1280, height: 763 } }
const BUILT_AT = '2026-11-30T08:10:23Z'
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
  helpModalFromSession(helpShownIn(language), AREA, builtAt)?.helpLegal.buildVersion

describe('IMPS-2011 -- the manuscript still says so', () => {
  it(IMPS_2011, () => {
    expect(REQUIREMENTS).toContain(IMPS_2011)
  })
})

// Spec: IMPS-2011, FR-069, IMPS-1088
describe('DFC-3737 -- the help shows the build version as stamped, in either help language', () => {
  it.each([
    ['en', `Build ${BUILT_AT}`],
    ['ja', `ビルド ${BUILT_AT}`],
  ] as const)('%s', (language, line) => {
    expect(buildLineOf(language, BUILT_AT)).toBe(line)
  })

  it('a page that was not built shows no build line', () => {
    expect(buildLineOf('en', null)).toBe('')
  })
})
