// File: t-458-t-459-truncated-name-label.test: DFC-3703 spec-only cases: FR-002 table T-458 and FR-093 table T-459 -- the cut name label, its mark, its whole name in the tip.

import { readRepoFile } from '../spec-files'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import type { ScreenView, ScreenViewReadings } from '../../src/adapter/screen-renderer/screen-renderer'
import { tooltipsFromScreenView } from '../../src/adapter/screen-renderer/tooltips'
import { SETTINGS_CONSTANTS } from '../../src/entity/document-model/document-settings/document-settings'
import type { ScheduleData } from '../../src/entity/document-model/schedule/schedule'
import { emptyScreenSession, type ScreenSession } from '../../src/use-case/advance-screen-session/advance-screen-session'
import { scheduleOf, settingNumber, settingsOf, stageOf } from './t-038-layout-stage'

const S_35 = settingNumber('T-201', 'S-35')
const S_30 = settingNumber('T-201', 'S-30')
const S_650 = settingNumber('T-206', 'S-650')

// Spec: FR-093
// Why: counted as FR-093 counts, a full-width character 2 and a half-width one 1; anything past ASCII is taken as full-width.
const unitsOf = (text: string): number => [...text].reduce((sum, one) => sum + ((one.codePointAt(0) ?? 0) <= 0x7e ? 1 : 2), 0)

const LONG = 'Integration test of the order intake and the billing run across every branch office'
const stage = stageOf(scheduleOf([{ uid: 1, start: 5, finish: 20, name: LONG }]))
const label = stage.placed(1).label

const cutAt = (() => {
  let shared = 0
  while (shared < label.length && label[shared] === LONG[shared]) shared += 1
  return shared
})()
const mark = label.slice(cutAt)

describe('T-458 -- the name label is cut before it is placed, with a mark, inside S-35', () => {
  it('premise: the name is longer than S-35 and is cut', () => {
    expect(unitsOf(LONG)).toBeGreaterThan(S_35)
    expect(label).not.toBe(LONG)
  })

  // Spec: IMPS-1915
  it('IMPS-1915: a name that fits once cut is written inside the bar from the marker at its start (T-273 LP-1)', () => {
    const placed = stage.placed(1)
    const drawn = stage.drawn(1)
    if (drawn.marker === null || drawn.label === null) throw new Error('premise: the marker and the label are drawn')
    const barEnd = placed.x + placed.width
    expect(unitsOf(LONG) * placed.labelFontSize * S_30, 'premise: the uncut name is wider than the bar').toBeGreaterThan(placed.width)
    expect(drawn.marker.center.x, 'the marker stands at the bar start, not past its end').toBeLessThan(placed.x + placed.width / 2)
    expect(drawn.label.x + drawn.label.width, 'the cut label ends inside the bar').toBeLessThanOrEqual(barEnd)
  })

  // Spec: IMPS-1917
  it('IMPS-1917: the cut label keeps the head of the name and ends with a mark that is not part of the name', () => {
    expect(cutAt).toBeGreaterThan(0)
    expect(mark.length, 'a mark follows the kept head').toBeGreaterThan(0)
    expect(label.endsWith(mark)).toBe(true)
    expect(LONG.slice(cutAt).startsWith(mark), 'the mark is not the next letters of the name').toBe(false)
  })

  // Spec: IMPS-1918
  it('IMPS-1918: the cut label with its mark is at most S-35 units', () => {
    expect(unitsOf(label)).toBeLessThanOrEqual(S_35)
    const fullWidth = stageOf(scheduleOf([{ uid: 1, start: 5, finish: 20, name: '結合試験'.repeat(20) }])).placed(1).label
    expect(unitsOf(fullWidth), 'a full-width name is held to the same S-35').toBeLessThanOrEqual(S_35)
  })

  // Spec: IMPS-1919
  it('IMPS-1919: the mark is not a word of the FR-038 dictionary, and a full-width name gets the same mark', () => {
    const words = readRepoFile(join(process.cwd(), 'docs', 'spec', '_source', 'display-words.json'), 'utf8')
    const texts = new Set<string>()
    const walk = (node: unknown): void => {
      if (typeof node === 'string') texts.add(node)
      else if (Array.isArray(node)) node.forEach(walk)
      else if (node !== null && typeof node === 'object') Object.values(node).forEach(walk)
    }
    walk(JSON.parse(words))
    expect(texts.has(mark), `the mark ${JSON.stringify(mark)} is a dictionary entry`).toBe(false)
    const other = stageOf(scheduleOf([{ uid: 1, start: 5, finish: 20, name: '結合試験'.repeat(20) }])).placed(1).label
    expect(other.endsWith(mark), 'the same mark closes a cut full-width name').toBe(true)
  })
})

describe('T-458 IMPS-1922 .. IMPS-1924 -- the whole name of a cut label is read in the EZ-6 tip, and in no other', () => {
  const sessionIn = (language: 'ja' | 'en'): ScreenSession => ({
    ...emptyScreenSession,
    screen: { ...emptyScreenSession.screen, screenLanguage: language, helpLanguage: language },
  })
  const readingsOn = (taskUid: number): ScreenViewReadings =>
    ({
      openedFileName: null,
      fileSavedAt: null,
      fileSavedByteLength: null,
      isAgentApiEnabled: false,
      pointer: { x: 500, y: 300 },
      pointerRestedMs: SETTINGS_CONSTANTS.taskHintDelayMs,
      hintTargetDwellMs: SETTINGS_CONSTANTS.taskHintDelayMs,
      hintHolderUnderPointer: { kind: 'task', taskUid },
      commandPaletteAt: { x: 0, y: 0 },
      iconUnderPointer: null,
      themePreference: 'light',
      themeHue: 214,
      selectedTaskGroupIds: [],
      selectedResourceUids: [],
      notifications: [],
      confirmation: null,
      taskGroupBoxes: [],
      scrollExtent: { contentWidth: 0, contentHeight: 0, visibleHeight: 0 },
    }) as unknown as ScreenViewReadings
  const tipsOf = (schedule: ScheduleData, language: 'ja' | 'en') => {
    const shown = { frame: { scrollbars: [] } } as unknown as Omit<ScreenView, 'tooltips'>
    return tooltipsFromScreenView(shown, settingsOf(), sessionIn(language), readingsOn(1), schedule)
  }
  const schedule = scheduleOf([{ uid: 1, start: 5, finish: 20, name: LONG }])

  // Spec: IMPS-1922, IMPS-1923
  it.each(['ja', 'en'] as const)('IMPS-1922 / IMPS-1923 (%s): the task tip carries the whole name, uncut', (language) => {
    const tips = tipsOf(schedule, language).filter((one) => one.anchor.kind === 'task')
    expect(tips, 'premise: the EZ-6 task tip is raised').toHaveLength(1)
    expect(tips[0]?.text.split('\n')).toContain(LONG)
  })

  // Spec: IMPS-1924
  it('IMPS-1924: a cut name raises no tooltip besides the one task tip an uncut name raises', () => {
    const cut = tipsOf(schedule, 'en')
    const uncut = tipsOf(scheduleOf([{ uid: 1, start: 5, finish: 20, name: 'Review' }]), 'en')
    expect(cut.map((one) => one.anchor)).toEqual(uncut.map((one) => one.anchor))
    expect(cut.filter((one) => one.text.includes(LONG))).toHaveLength(1)
  })
})

describe('T-459 IMPS-1939 / IMPS-2103 -- the label width is the FR-093 estimate, never a measured glyph width', () => {
  // Spec: IMPS-1939, FR-093, IMPS-2103
  it('IMPS-1939: narrow and wide letters of one count give one width, half-width count x font size x halfWidthCharWidthOfFont', () => {
    const narrow = stageOf(scheduleOf([{ uid: 1, start: 5, finish: 30, name: 'iiiiiiii' }])).placed(1)
    const wide = stageOf(scheduleOf([{ uid: 1, start: 5, finish: 30, name: 'WWWWWWWW' }])).placed(1)
    expect(narrow.labelTextWidth).toBeCloseTo(8 * narrow.labelFontSize * S_30, 6)
    expect(wide.labelTextWidth).toBeCloseTo(narrow.labelTextWidth, 6)
  })

  // Spec: FR-093, IMPS-2103, S-650
  it('FR-093: a full-width letter takes S-650 of the font size, never twice halfWidthCharWidthOfFont', () => {
    const kanji = stageOf(scheduleOf([{ uid: 1, start: 5, finish: 30, name: '設計設計' }])).placed(1)
    const mixed = stageOf(scheduleOf([{ uid: 1, start: 5, finish: 30, name: 'UAT 設計' }])).placed(1)
    expect(kanji.labelTextWidth, 'four full-width letters').toBeCloseTo(4 * kanji.labelFontSize * S_650, 6)
    expect(mixed.labelTextWidth, 'four half-width and two full-width letters')
      .toBeCloseTo(4 * mixed.labelFontSize * S_30 + 2 * mixed.labelFontSize * S_650, 6)
    expect(S_650, 'premise: S-650 is not twice S-30, so the two sums tell the formulas apart').not.toBeCloseTo(2 * S_30, 6)
  })
})
