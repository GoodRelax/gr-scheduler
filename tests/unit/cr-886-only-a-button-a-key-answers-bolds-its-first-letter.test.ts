// File: cr-886-only-a-button-a-key-answers-bolds-its-first-letter.test: CR-886: only a button a key answers bolds its first letter, and no surface bolds one letter twice (NT-7, BGQA57 question 6).

import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import { confirmationFromSession } from '../../src/adapter/screen-renderer/notifications'
import { openModalFromSession } from '../../src/adapter/screen-renderer/open-modals'
import { KEY } from '../../src/adapter/input-command-translator/input-command-translator'
import type { ConfirmationAnswer, OpenModal } from '../../src/adapter/screen-renderer/screen-renderer'
import { emptyScreenSession, type ScreenSession } from '../../src/use-case/advance-screen-session/advance-screen-session'
import { confirmationAnswerElement } from '../../src/framework/dom-screen-surface/notifications-drawing'
import { stage, type FakeElement } from '../fixtures/fake-browser'
import { unbroken } from '../contract/spec-table'
import { readRepoFile } from '../spec-files'

const LANGUAGES = ['ja', 'en'] as const
type Language = (typeof LANGUAGES)[number]

const BOLD = 'font-weight:bold'

// Why: the keys NT-7 hands to a standing question; nothing else answers a word button by key.
const ANSWERING_KEYS: readonly string[] = [KEY.y, KEY.n]

/** @purity pure */
function sessionOn(language: Language, surface: string | null): ScreenSession {
  return {
    ...emptyScreenSession,
    screen: {
      ...emptyScreenSession.screen,
      screenLanguage: language,
      helpLanguage: language,
      currentDialogDisplayState: surface === null ? { kind: 'closed' } : { kind: 'open', surfaceName: surface },
    },
  } as ScreenSession
}

/** @purity pure */
function modalAnswers(language: Language, surface: string): readonly ConfirmationAnswer[] {
  const modal = openModalFromSession(sessionOn(language, surface), {} as never, {} as never) as OpenModal & {
    readonly answers?: readonly ConfirmationAnswer[]
  }
  expect(modal?.answers, `premise: ${surface} has word buttons`).toBeDefined()
  return modal.answers ?? []
}

/** @purity pure */
function confirmationAnswers(language: Language): readonly ConfirmationAnswer[] {
  const shown = confirmationFromSession(sessionOn(language, null), {
    confirmation: { manner: 'NT-7', question: 'QN-10', items: [] },
    parentTaskChoice: null,
  } as never)
  return shown?.answers ?? []
}

/** @purity pure */
function parentTaskChoiceAnswers(language: Language, isArmed: boolean): readonly ConfirmationAnswer[] {
  const shown = confirmationFromSession(sessionOn(language, null), {
    confirmation: null,
    parentTaskChoice: { at: { x: 40, y: 40 }, isArmed },
  } as never)
  return shown?.answers ?? []
}

const SURFACES: readonly { readonly name: string; readonly answersOn: (language: Language) => readonly ConfirmationAnswer[]; readonly isKeyed: boolean }[] = [
  { name: 'Confirmation (NT-7)', answersOn: confirmationAnswers, isKeyed: true },
  { name: 'Watermark Unlock (U-60, WM-7)', answersOn: (language) => modalAnswers(language, 'U-60'), isKeyed: false },
  { name: 'GoodRelax Scheduler Relay Dialog (U-69, AG-14)', answersOn: (language) => modalAnswers(language, 'U-69'), isKeyed: false },
  { name: 'QN-12 armed', answersOn: (language) => parentTaskChoiceAnswers(language, true), isKeyed: false },
  { name: 'QN-12 not armed', answersOn: (language) => parentTaskChoiceAnswers(language, false), isKeyed: false },
]

/** @purity non-pure */
function drawn(answer: ConfirmationAnswer): { readonly initial: FakeElement; readonly button: FakeElement } {
  const button = confirmationAnswerElement(stage().host as unknown as Document, answer) as unknown as FakeElement
  const initial = button.childNodes[0] as unknown as FakeElement
  return { initial, button }
}

/** @purity pure */
function isBold(element: FakeElement): boolean {
  return (element.getAttribute('style') ?? '').includes(BOLD)
}

// Spec: NT-7, WM-7, AG-14, QN-12
describe('NT-7: the bold first letter marks a button its key answers (CR-886)', () => {
  for (const surface of SURFACES) {
    it.each(LANGUAGES)(`${surface.name} in %s: bolds the first letter only when a key answers the button`, (language) => {
      const answers = surface.answersOn(language)
      expect(answers.length, 'premise: the surface draws word buttons').toBeGreaterThan(0)
      for (const answer of answers) {
        const { initial, button } = drawn(answer)
        expect(button.textContent, 'the button reads its whole word').toBe(answer.text)
        expect(isBold(initial), answer.text).toBe(surface.isKeyed)
        if (isBold(initial)) expect(ANSWERING_KEYS, `the key of ${answer.text}`).toContain(answer.text.slice(0, 1).toUpperCase())
      }
    })

    it.each(LANGUAGES)(`${surface.name} in %s: no two bold first letters are the same`, (language) => {
      const bold = surface
        .answersOn(language)
        .filter((answer) => isBold(drawn(answer).initial))
        .map((answer) => answer.text.slice(0, 1).toUpperCase())
      expect(new Set(bold).size, bold.join(', ')).toBe(bold.length)
    })
  }
})

// Spec: SCN-114
const SCENARIOS = unbroken(readRepoFile(join(process.cwd(), 'docs', 'spec', '08-10-test.md'), 'utf8'))
const SCN_114 = 'Scenario: SCN-114 キーで答えられないボタンは頭の 1 文字を太字にしない（CR-886）'
const SCN_114_TASK_GROUPS = 'And 文書は 1 つ以上のタスクグループを持つ'
const SCN_114_DIALOG = 'Then GRS は「Connect」と「Cancel」の 2 つのボタンを、頭の 1 文字も残りの字と同じ太さで描く'
const SCN_114_CONFIRMATION = 'Then GRS は「Yes」の「Y」と「No」の「N」を太字で描く'
const SCN_114_DISTINCT = 'And 「Y」と「N」は重ならない'

describe(`${SCN_114}`, () => {
  it.each([SCN_114, SCN_114_TASK_GROUPS, SCN_114_DIALOG, SCN_114_CONFIRMATION, SCN_114_DISTINCT])('still says: %s', (clause) => {
    expect(SCENARIOS).toContain(clause)
  })

  // Why: the case the owner met on 2026-12-13 -- Connect and Cancel would both bold C.
  it(`${SCN_114_DIALOG}`, () => {
    const answers = modalAnswers('en', 'U-69')
    expect(answers.map((answer) => answer.text)).toEqual(['Connect', 'Cancel'])
    for (const answer of answers) expect(isBold(drawn(answer).initial), answer.text).toBe(false)
  })

  it(`${SCN_114_CONFIRMATION} / ${SCN_114_DISTINCT}`, () => {
    const answers = confirmationAnswers('en')
    expect(answers.map((answer) => answer.text)).toEqual(['Yes', 'No'])
    const bold = answers.filter((answer) => isBold(drawn(answer).initial)).map((answer) => answer.text.slice(0, 1))
    expect(bold, SCN_114_CONFIRMATION).toEqual(['Y', 'N'])
    expect(new Set(bold).size, SCN_114_DISTINCT).toBe(bold.length)
  })
})
