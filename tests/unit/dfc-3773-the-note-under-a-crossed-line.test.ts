// File: dfc-3773-the-note-under-a-crossed-line.test: DFC-3773: the note under a Difference Review Dialog line that another incoming task also reaches by origin (MG-3, JDG-4290).

import { describe, expect, it } from 'vitest'

import { openModalFromSession } from '../../src/adapter/screen-renderer/open-modals'
import type {
  DifferenceReviewLine,
  DisplayLanguage,
  MergeCandidateLine,
  ScreenViewReadings,
} from '../../src/adapter/screen-renderer/screen-renderer'
import {
  emptyScreenSession,
  type ScreenSession,
} from '../../src/use-case/advance-screen-session/advance-screen-session'
import {
  SETTINGS_DEFAULTS,
  type DocumentSettings,
} from '../../src/entity/document-model/document-settings/document-settings'

const U_61_ROW = 'U-61'

const SETTINGS = SETTINGS_DEFAULTS as unknown as DocumentSettings

// Spec: MG-3
const NOTE_WORDS: Readonly<Record<DisplayLanguage, string>> = {
  ja: '前回「Foundation pour」からインポートしたタスクです',
  en: 'Imported from "Foundation pour" last time',
}

const CROSSED: MergeCandidateLine = {
  currentUid: 7,
  incomingUid: 7,
  currentName: 'Held',
  incomingName: 'By uid',
  originMatchedName: 'Foundation pour',
}

const PLAIN: MergeCandidateLine = { currentUid: 8, incomingUid: 8, currentName: 'Frame', incomingName: 'Frame' }

const sessionOn = (language: DisplayLanguage): ScreenSession => ({
  ...emptyScreenSession,
  screen: {
    ...emptyScreenSession.screen,
    screenLanguage: language,
    helpLanguage: language,
    currentDialogDisplayState: { kind: 'open', surfaceName: U_61_ROW },
  },
})

const readingsWith = (lines: readonly MergeCandidateLine[]): ScreenViewReadings =>
  ({ mergeCandidates: lines, notifications: [] }) as unknown as ScreenViewReadings

const linesShown = (language: DisplayLanguage, lines: readonly MergeCandidateLine[]): readonly DifferenceReviewLine[] => {
  const modal = openModalFromSession(sessionOn(language), readingsWith(lines), SETTINGS)
  if (modal === null || !('candidates' in modal)) throw new Error('the Difference Review Dialog did not open')
  return modal.candidates
}

describe('DFC-3773 -- each crossed line carries the note, the others none', () => {
  it.each(['ja', 'en'] as const)('%s: the crossed line names its last import source', (language) => {
    const shown = linesShown(language, [CROSSED, PLAIN])
    expect(shown[0]?.originMatchNote).toBe(NOTE_WORDS[language])
    expect(shown[1]?.originMatchNote).toBeUndefined()
  })

  it('many crossed lines stay on the one surface, one note per line', () => {
    const many = Array.from({ length: 100 }, (_, index) => ({ ...CROSSED, currentUid: index, incomingUid: index }))
    const shown = linesShown('en', many)
    expect(shown).toHaveLength(100)
    expect(shown.every((line) => line.originMatchNote === NOTE_WORDS.en)).toBe(true)
  })
})
