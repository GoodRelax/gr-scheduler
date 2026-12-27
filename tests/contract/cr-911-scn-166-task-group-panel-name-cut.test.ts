// File: cr-911-scn-166-task-group-panel-name-cut.test: CR-911 / FR-085 IMPS-1967, SCN-166: the Task Group Panel cuts a task group name by its own two coefficients (S-652, S-653).

import { describe, expect, it } from 'vitest'

import { settingDefaultOf, type ScreenViewReadings, type TaskGroupTitle } from '../../src/adapter/screen-renderer/screen-renderer'
import { taskGroupPanelFromSchedule, taskGroupTitleFontPxOf } from '../../src/adapter/screen-renderer/task-group-panel'
import { drawnSettingsOf } from '../../src/entity/layout-engine/screen-regions/screen-regions'
import { labelWidth } from '../../src/entity/layout-engine/schedule-layout/schedule-layout'
import type { DocumentSettings } from '../../src/entity/document-model/document-settings/document-settings'
import type { ScheduleData, TaskGroup } from '../../src/entity/document-model/schedule/schedule'
import { emptySelection } from '../../src/entity/document-model/selection/selection'
import { emptyScreenSession, type ScreenSession } from '../../src/use-case/advance-screen-session/advance-screen-session'
import { scheduleOf, settingNumber, settingsOf } from './t-038-layout-stage'

const ZETA_ID = '00000000-0000-4000-8000-000000000011'
const DESIGN_ID = '00000000-0000-4000-8000-000000000012'
const FINANCE_ID = '00000000-0000-4000-8000-000000000013'
const LONG_ID = '00000000-0000-4000-8000-000000000014'

const ZETA = 'ZetaHeadTaskGroup'
const FINANCE = '業務設計 - 財務・管理会計'
const LONG = 'Integration test of the order intake and the billing run across every branch office'

const SESSION: ScreenSession = {
  ...emptyScreenSession,
  screen: { ...emptyScreenSession.screen, screenLanguage: 'en', helpLanguage: 'en' },
}

const boxAt = (row: number) => ({ x: 0, y: 100 + row * 40, width: 188, height: 40 })
const BOXES = [ZETA_ID, DESIGN_ID, FINANCE_ID, LONG_ID].map((taskGroupId, row) => ({ taskGroupId, box: boxAt(row) }))

const READINGS = {
  openedFileName: null,
  fileSavedAt: null,
  fileSavedByteLength: null,
  isAgentApiEnabled: false,
  pointer: null,
  pointerRestedMs: 0,
  hintTargetDwellMs: 0,
  commandPaletteAt: { x: 0, y: 0 },
  iconUnderPointer: null,
  themePreference: 'light',
  themeHue: 214,
  selectedTaskGroupIds: [],
  selectedResourceUids: [],
  notifications: [],
  confirmation: null,
  taskGroupBoxes: BOXES,
  scrollExtent: { contentWidth: 0, contentHeight: 0, visibleHeight: 0 },
} as unknown as ScreenViewReadings

// Why: SCN-166's Given -- two top task groups, the second holding one child, and a third top task group with a long name.
const SCENE: ScheduleData = {
  ...scheduleOf([{ uid: 1, start: 5, finish: 10, name: 'Basic design' }]),
  taskGroups: [
    { id: ZETA_ID, name: ZETA, siblingIndex: 0 },
    { id: DESIGN_ID, name: '業務設計', siblingIndex: 1 },
    { id: FINANCE_ID, name: FINANCE, siblingIndex: 0, parentTaskGroupId: DESIGN_ID },
    { id: LONG_ID, name: LONG, siblingIndex: 2 },
  ] as unknown as TaskGroup[],
}

const titlesOf = (settings: DocumentSettings = settingsOf()): ReadonlyMap<string, TaskGroupTitle> => {
  const panel = taskGroupPanelFromSchedule(SCENE, settings, emptySelection(), SESSION, READINGS)
  return new Map([...panel.pinnedTitles, ...panel.titles].map((title) => [title.taskGroupId, title]))
}
const titleOf = (taskGroupId: string): TaskGroupTitle => {
  const title = titlesOf().get(taskGroupId)
  if (title === undefined) throw new Error(`premise: task group ${taskGroupId} has a title`)
  return title
}

describe('SCN-166 -- the Task Group Panel does not cut a task group name that fits its width (CR-911)', () => {
  // Spec: SCN-166, IMPS-1967, S-652, S-653
  it('SCN-166: the premise -- the two names stand at depth 1 and 2 at the default sizes', () => {
    expect(titleOf(ZETA_ID).depth).toBe(1)
    expect(titleOf(FINANCE_ID).depth).toBe(2)
    expect(titleOf(LONG_ID).depth).toBe(1)
    expect(taskGroupTitleFontPxOf(1, settingsOf())).toBe(15.84375)
    expect(taskGroupTitleFontPxOf(2, settingsOf())).toBe(12.1875)
  })

  // Spec: SCN-166, IMPS-1967, IMPS-1962
  it('SCN-166: "ZetaHeadTaskGroup" and "業務設計 - 財務・管理会計" are shown whole, without "…"', () => {
    const zeta = titleOf(ZETA_ID)
    expect(zeta.label).toBe(ZETA)
    expect(zeta.isLabelTruncated).toBe(false)
    const finance = titleOf(FINANCE_ID)
    expect(finance.label).toBe(FINANCE)
    expect(finance.isLabelTruncated).toBe(false)
  })

  // Spec: SCN-166, IMPS-1962, IMPS-1967
  it('SCN-166: the long English name is cut at its end and closed with "…"', () => {
    const cut = titleOf(LONG_ID)
    expect(cut.wholeLabel).toBe(LONG)
    expect(cut.isLabelTruncated).toBe(true)
    const shown = cut.label ?? ''
    expect(shown.endsWith('…'), JSON.stringify(shown)).toBe(true)
    const head = shown.slice(0, -1)
    expect(head.length).toBeGreaterThan(0)
    expect(LONG.startsWith(head), 'the head is the start of the name').toBe(true)
  })

  // Spec: IMPS-1967, IMPS-1964, FR-093, S-652, S-653
  it('IMPS-1967: the head kept before "…" is the longest one that S-652 and S-653 fit, with the mark, in the room for the name', () => {
    const halfCoef = settingNumber('T-206', 'S-652')
    const fullCoef = settingNumber('T-206', 'S-653')
    const drawn = drawnSettingsOf(settingsOf())
    const fontPx = taskGroupTitleFontPxOf(1, settingsOf())
    const estimate = (text: string): number => {
      let width = 0
      for (const character of text) width += fontPx * (character.charCodeAt(0) < 0x100 ? halfCoef : fullCoef)
      return width
    }
    // Why: IMPS-1964's room at depth 1 -- the panel width less one indent, the controls' room and the grab strip's room.
    const panelWidthPx = drawn.taskGroupPanelWidthPx ?? settingDefaultOf<number>('taskGroupPanelWidthPx')
    const roomPx =
      panelWidthPx -
      drawn.taskGroupTitleIndentPx -
      settingNumber('T-206', 'S-140') -
      (settingNumber('T-206', 'S-138') * settingNumber('T-206', 'S-235') + settingNumber('T-206', 'S-218'))
    expect(estimate(LONG)).toBeGreaterThan(roomPx)
    const head = (titleOf(LONG_ID).label ?? '').slice(0, -1)
    expect(estimate(head + '…')).toBeLessThanOrEqual(roomPx)
    expect(estimate(head + LONG.charAt(head.length) + '…')).toBeGreaterThan(roomPx)
  })
})

describe('IMPS-1967 second sentence -- the panel does not read the name label coefficients (S-30, S-650)', () => {
  // Spec: IMPS-1967, FR-093, S-30, S-650
  it('IMPS-1967: the name label estimate of the same names stays on S-30 and S-650 while the panel shows them whole', () => {
    const settings = drawnSettingsOf(settingsOf())
    const halfCoef = settingNumber('T-201', 'S-30')
    const fullCoef = settingNumber('T-206', 'S-650')
    expect(settings.halfWidthCharWidthOfFont).toBe(halfCoef)

    const zetaFont = taskGroupTitleFontPxOf(1, settingsOf())
    expect(labelWidth(ZETA, zetaFont, settings)).toBeCloseTo(ZETA.length * zetaFont * halfCoef, 9)
    const financeFont = taskGroupTitleFontPxOf(2, settingsOf())
    const financeHalf = [...FINANCE].filter((one) => one.charCodeAt(0) < 0x100).length
    const financeFull = [...FINANCE].length - financeHalf
    expect(labelWidth(FINANCE, financeFont, settings)).toBeCloseTo(
      financeHalf * financeFont * halfCoef + financeFull * financeFont * fullCoef,
      9,
    )

    // Why: by the name label coefficients both names would be cut (CR-911 section 5); the panel shows them whole all the same.
    expect(titleOf(ZETA_ID).label).toBe(ZETA)
    expect(titleOf(FINANCE_ID).label).toBe(FINANCE)
  })
})

describe('FR-085 RATIONALE -- a changed halfWidthCharWidthOfFont (S-30) does not move where the panel cuts a name (CR-911)', () => {
  // Why: the document cannot carry halfWidthCharWidthOfFont (drawnSettingsOf puts the constant last), so the change is made on drawn settings.
  const drawnWithHalfWidthCharWidthOfFont = (halfWidthCharWidthOfFont: number): DocumentSettings => {
    const drawn = drawnSettingsOf(settingsOf())
    const changed = Object.create(Object.getPrototypeOf(drawn), Object.getOwnPropertyDescriptors(drawn)) as Record<string, unknown>
    changed['halfWidthCharWidthOfFont'] = halfWidthCharWidthOfFont
    return changed as unknown as DocumentSettings
  }
  const shownOf = (settings: DocumentSettings): readonly (string | null)[] =>
    [...titlesOf(settings).values()].map((title) => title.label)

  // Spec: IMPS-1967, FR-085, S-30, S-652, S-653
  it.each([0.3, 0.5, 0.9])('IMPS-1967: at halfWidthCharWidthOfFont %f the panel shows every name as it does at the default', (halfWidthCharWidthOfFont) => {
    const changed = drawnWithHalfWidthCharWidthOfFont(halfWidthCharWidthOfFont)
    const fontPx = taskGroupTitleFontPxOf(1, settingsOf())
    // Why: the premise -- the changed value reaches the drawn settings the panel reads, so the name label estimate moves.
    expect(drawnSettingsOf(changed).halfWidthCharWidthOfFont).toBe(halfWidthCharWidthOfFont)
    expect(labelWidth(ZETA, fontPx, drawnSettingsOf(changed))).toBeCloseTo(ZETA.length * fontPx * halfWidthCharWidthOfFont, 9)
    expect(shownOf(changed)).toEqual(shownOf(settingsOf()))
    expect(titlesOf(changed).get(ZETA_ID)?.label).toBe(ZETA)
    expect(titlesOf(changed).get(LONG_ID)?.label).toBe(titlesOf().get(LONG_ID)?.label)
  })
})
