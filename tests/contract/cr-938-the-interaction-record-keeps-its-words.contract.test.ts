// CR-938 (BGQA123 Q4) Feature: the screen-side notice became notification in the code, and the words of the interaction record (FR-102) did not move.

import { readFileSync } from 'node:fs'

import { describe, expect, it } from 'vitest'

import type { LayoutInView } from '../../src/entity/layout-engine/schedule-layout/schedule-layout'
import { recordWordOf } from '../../src/framework/single-html-shell/input-reception'
import { recordFrame, type InteractionRecordHands } from '../../src/framework/single-html-shell/interaction-record'
import { advanceScreenSession, emptyScreenSession, type ScreenSession } from '../../src/use-case/advance-screen-session/advance-screen-session'

const INPUT_RECEPTION = 'src/framework/single-html-shell/input-reception.ts'

function recordingSession(): ScreenSession {
  return advanceScreenSession(emptyScreenSession, { type: 'interactionRecordToggled' }).state
}

function frameLineOf(session: ScreenSession): string {
  const lines: string[] = []
  const hands = {
    readSession: () => session,
    readEnvironment: () => ({ width: 800, height: 600 }),
  } as unknown as InteractionRecordHands
  const layout = { taskGroups: [], placements: [] } as unknown as LayoutInView
  recordFrame(hands, { appendRecordedLine: (what, detail) => lines.push(`${what} ${detail}`) }, '<svg></svg>', layout)
  return lines.join('\n')
}

describe('Scenario: Given the interaction record is on and no notification stands; When GRS records one frame; Then the frame line writes notices=0 and noticeReasons=-', () => {
  it('writes notices= and noticeReasons= on the frame line', () => {
    const line = frameLineOf(recordingSession())
    expect(line).toContain(' notices=0 ')
    expect(line).toContain(' noticeReasons=-')
    expect(line).not.toContain('notifications=')
    expect(line).not.toContain('notificationReasons=')
  })
})

describe('Scenario: Given the interaction record is on; When a press dismisses a notification; Then the done line writes spent=noticeDismiss', () => {
  it('writes spent=noticeDismiss when a press dismisses a notification', () => {
    const source = readFileSync(INPUT_RECEPTION, 'utf8')
    expect(source).toContain("'spent=noticeDismiss frame=yes'")
    expect(source).not.toContain('spent=notificationDismiss')
  })
})

describe('Scenario: Given the interaction record is on; When a press is recorded with its Esc level and its action; Then esc= and act= write the words of before the rename', () => {
  it.each([
    ['notification', 'notice'],
    ['searchWindow', 'searchPanel'],
    ['helpWindow', 'helpModal'],
    ['dismissStandingNotification', 'dismissNotice'],
    ['textEntry', 'textEntry'],
    ['-', '-'],
  ])('records %s as %s', (name, word) => {
    expect(recordWordOf(name)).toBe(word)
  })

  it('reads the Esc level and the action through recordWordOf on the done line', () => {
    const source = readFileSync(INPUT_RECEPTION, 'utf8')
    expect(source).toContain("`esc=${recordWordOf(escapeLevel ?? '-')} act=${recordWordOf(translated.action?.kind ?? '-')} `")
  })
})
