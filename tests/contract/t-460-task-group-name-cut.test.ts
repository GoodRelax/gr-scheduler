// File: t-460-task-group-name-cut.test: DFC-3703 spec-only cases: FR-085 table T-460 (IMPS-1962, IMPS-1966) -- a task group name too wide for the panel.

import { describe, expect, it } from 'vitest'

import type { ScreenViewReadings, TaskGroupTitle } from '../../src/adapter/screen-renderer/screen-renderer'
import { taskGroupPanelFromSchedule } from '../../src/adapter/screen-renderer/task-group-panel'
import type { ScheduleData, TaskGroup } from '../../src/entity/document-model/schedule/schedule'
import { emptySelection } from '../../src/entity/document-model/selection/selection'
import { emptyScreenSession, type ScreenSession } from '../../src/use-case/advance-screen-session/advance-screen-session'
import { GROUP, scheduleOf, settingsOf } from './t-038-layout-stage'

const SESSION: ScreenSession = {
  ...emptyScreenSession,
  screen: { ...emptyScreenSession.screen, screenLanguage: 'en', helpLanguage: 'en' },
}
const BOX = { x: 0, y: 100, width: 188, height: 40 }
const readingsWith = (pointer: { readonly x: number; readonly y: number } | null): ScreenViewReadings =>
  ({
    openedFileName: null,
    fileSavedAt: null,
    fileSavedByteLength: null,
    isAgentApiEnabled: false,
    pointer,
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
    taskGroupBoxes: [{ taskGroupId: GROUP, box: BOX }],
    scrollExtent: { contentWidth: 0, contentHeight: 0, visibleHeight: 0 },
  }) as unknown as ScreenViewReadings

const LONG = 'Integration test of the order intake and the billing run across every branch office'

const named = (name: string): ScheduleData => {
  const schedule = scheduleOf([{ uid: 1, start: 5, finish: 10, name: 'Basic design' }])
  return { ...schedule, taskGroups: [{ id: GROUP, name, siblingIndex: 0 } as unknown as TaskGroup] }
}
const titleOf = (schedule: ScheduleData, pointer: { readonly x: number; readonly y: number } | null): TaskGroupTitle => {
  const panel = taskGroupPanelFromSchedule(schedule, settingsOf(), emptySelection(), SESSION, readingsWith(pointer))
  const title = [...panel.pinnedTitles, ...panel.titles].find((one) => one.taskGroupId === GROUP)
  if (title === undefined) throw new Error('premise: the task group has a title')
  return title
}

describe('T-460 IMPS-1962 -- a name wider than the panel is cut at its end and closed with an ellipsis', () => {
  // Spec: IMPS-1962
  it('IMPS-1962: the shown name is a head of the whole name followed by "…"; a short name is shown whole', () => {
    const cut = titleOf(named(LONG), null)
    expect(cut.wholeLabel).toBe(LONG)
    const shown = cut.label ?? ''
    expect(shown.endsWith('…'), JSON.stringify(shown)).toBe(true)
    const head = shown.slice(0, -1)
    expect(head.length).toBeGreaterThan(0)
    expect(LONG.startsWith(head), 'the head is the start of the name').toBe(true)
    expect(head.length).toBeLessThan(LONG.length)
    expect(titleOf(named('Design'), null).label, 'a name that fits is not cut').toBe('Design')
  })
})

describe('T-460 IMPS-1966 -- the room kept for the buttons does not change while they are drawn on hover', () => {
  // Spec: IMPS-1966
  it('IMPS-1966: the pointer on the task group box and away from it cut the name at the same place', () => {
    const away = titleOf(named(LONG), null)
    const over = titleOf(named(LONG), { x: BOX.x + BOX.width / 2, y: BOX.y + BOX.height / 2 })
    expect(over.label).toBe(away.label)
    expect(over.box).toEqual(away.box)
  })
})
