// File: cr-938-the-interaction-record-writes-the-screen-names.contract.test: CR-938 (BGQA123 Q2, Q4) Feature: the interaction record (FR-102) writes the screen names the code now uses, so one word names one thing.

import { readFileSync } from 'node:fs'

import { describe, expect, it } from 'vitest'

import type { LayoutInView } from '../../src/entity/layout-engine/schedule-layout/schedule-layout'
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

describe('Scenario: Given the interaction record is on and no notification stands; When GRS records one frame; Then the frame line writes notifications=0 and notificationReasons=-', () => {
  it('writes notifications= and notificationReasons= on the frame line', () => {
    const line = frameLineOf(recordingSession())
    expect(line).toContain(' notifications=0 ')
    expect(line).toContain(' notificationReasons=-')
    expect(line).not.toContain(' notices=')
    expect(line).not.toContain('noticeReasons=')
  })
})

describe('Scenario: Given the interaction record is on; When a press dismisses a notification; Then the done line writes spent=notificationDismiss', () => {
  it('writes spent=notificationDismiss when a press dismisses a notification', () => {
    const source = readFileSync(INPUT_RECEPTION, 'utf8')
    expect(source).toContain("'spent=notificationDismiss frame=yes'")
    expect(source).not.toContain('spent=noticeDismiss')
  })
})

describe('Scenario: Given the interaction record is on; When a press is recorded with its Esc level and its action; Then esc= and act= write the names the code uses', () => {
  it('writes the Esc level and the action kind as they are, with no table of former words', () => {
    const source = readFileSync(INPUT_RECEPTION, 'utf8')
    expect(source).toContain("`esc=${escapeLevel ?? '-'} act=${translated.action?.kind ?? '-'} `")
    expect(source).not.toContain('recordWordOf')
  })
})
