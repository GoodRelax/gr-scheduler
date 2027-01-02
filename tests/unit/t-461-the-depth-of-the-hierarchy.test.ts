// File: t-461-the-depth-of-the-hierarchy.test: T-461: a WBS deeper than S-125 is kept unclamped through GRS JSON and MSPDI, and hidden task groups never thicken a group grid line.

import { afterEach, describe, expect, it } from 'vitest'

import { documentFromJson, jsonFromDocument } from '../../src/adapter/document-codec/document-codec'
import { documentFromMspdi, mspdiFromDocument } from '../../src/adapter/document-codec/mspdi-codec'
import type { Document } from '../../src/entity/document-model/document/document'
import { settingRow } from '../fixtures/setting-number'
import { documentOf, elementsOf, groupIdOf, restoreAnimationFrames, stage } from './t-394-stage'

afterEach(restoreAnimationFrames)

// Spec: S-125
const MAX_GROUP_DEPTH = Number(settingRow('S-125')['value']['num'])
const DEEPEST = MAX_GROUP_DEPTH + 2
const LEVELS = Array.from({ length: DEEPEST }, (_one, index) => index + 1)

const parentsOf = (document: Document): Record<number, number | null> =>
  Object.fromEntries((document.scheduleData.tasks ?? []).map((one) => [one.uid, one.parentTaskUid ?? null]))

const chain = (): Record<number, number | null> => Object.fromEntries(LEVELS.map((uid) => [uid, uid === 1 ? null : uid - 1]))

describe('T-461 -- the WBS depth', () => {
  // Spec: IMPS-1975
  it(`a task chain ${DEEPEST} levels deep, two more than S-125, is read and written back with every parent as it was`, () => {
    const document = documentOf(LEVELS.map((uid) => ({ uid, part: { name: `Work package ${uid}`, ...(uid === 1 ? {} : { parentTaskUid: uid - 1 }) } })))
    expect(parentsOf(document)).toEqual(chain())
    const back = documentFromJson(jsonFromDocument(document))
    if (!back.ok) throw new Error(`the written GRS JSON does not read back: ${JSON.stringify(back.faults)}`)
    expect(parentsOf(back.document)).toEqual(chain())
  })

  // Spec: IMPS-1976
  it(`an imported MSPDI ${DEEPEST} outline levels deep keeps each parent on Task.parentTaskUid and writes each level back from the depth`, () => {
    const taskXml = (level: number): string =>
      `<Task><UID>${level}</UID><ID>${level}</ID><Name>Work package ${level}</Name>` +
      `<OutlineNumber>${Array.from({ length: level }, () => '1').join('.')}</OutlineNumber><OutlineLevel>${level}</OutlineLevel>` +
      '<Start>2026-04-06T08:00:00</Start><Finish>2026-04-10T17:00:00</Finish><Duration>PT40H0M0S</Duration><DurationFormat>7</DurationFormat>' +
      `<Milestone>0</Milestone><Summary>${level < DEEPEST ? 1 : 0}</Summary></Task>`
    const days = [1, 2, 3, 4, 5, 6, 7]
      .map((dayType) =>
        dayType === 1 || dayType === 7
          ? `<WeekDay><DayType>${dayType}</DayType><DayWorking>0</DayWorking></WeekDay>`
          : `<WeekDay><DayType>${dayType}</DayType><DayWorking>1</DayWorking><WorkingTimes><WorkingTime><FromTime>08:00:00</FromTime><ToTime>17:00:00</ToTime></WorkingTime></WorkingTimes></WeekDay>`,
      )
      .join('')
    const text = [
      '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',
      '<Project xmlns="http://schemas.microsoft.com/project">',
      '<SaveVersion>14</SaveVersion><Name>Deep</Name><StartDate>2026-04-06T08:00:00</StartDate><CalendarUID>1</CalendarUID>',
      '<MinutesPerDay>480</MinutesPerDay><WeekStartDay>1</WeekStartDay>',
      `<Calendars><Calendar><UID>1</UID><Name>Standard</Name><IsBaseCalendar>1</IsBaseCalendar><BaseCalendarUID>-1</BaseCalendarUID><WeekDays>${days}</WeekDays></Calendar></Calendars>`,
      `<Tasks>${LEVELS.map(taskXml).join('')}</Tasks></Project>`,
    ].join('\n')
    const read = documentFromMspdi(text, documentOf([{ uid: 1, part: {} }]))
    if (!read.ok) throw new Error(`the MSPDI does not read: ${JSON.stringify(read.faults)}`)
    expect(parentsOf(read.document)).toEqual(chain())
    const written = mspdiFromDocument(read.document, '2026-04-01T09:00:00').text
    const levels = Object.fromEntries(
      [...written.matchAll(/<Task>([\s\S]*?)<\/Task>/g)].map((one) => [
        Number(/<UID>(\d+)<\/UID>/.exec(one[1] ?? '')?.[1]),
        Number(/<OutlineLevel>(\d+)<\/OutlineLevel>/.exec(one[1] ?? '')?.[1]),
      ]),
    )
    for (const level of LEVELS) expect(levels[level], `task ${level}`).toBe(level)
  })
})

describe('T-461 -- the group grid line', () => {
  // Spec: IMPS-1978
  it('a task group with three hidden task groups below draws its grid line as thin as one with none', () => {
    const scene = (hiddenBelowFirst: number) =>
      stage(
        documentOf(
          [1, 2, 3, 4, 5].map((uid) => ({ uid, part: {} })),
          {},
          (draft) => {
            for (let index = 1; index <= hiddenBelowFirst; index += 1) {
              draft['scheduleData'].taskGroups[index].parentTaskGroupId = groupIdOf(1)
              draft['scheduleData'].taskGroups[index].showMode = 'hidden'
            }
          },
        ),
      )
    const ruleOf = (svg: string, index: number) => {
      const rule = elementsOf(svg).find((one) => one.attrs['data-figure'] === `task-group-${groupIdOf(index)}-rule`)
      if (rule === undefined) throw new Error(`task group ${index} draws no grid line`)
      return { width: rule.attrs['stroke-width'], stroke: rule.attrs['stroke'] }
    }
    const plain = scene(0).svg()
    const hiding = scene(3).svg()
    expect(hiding, 'premise: the three hidden task groups are not drawn').not.toContain(`task-group-${groupIdOf(2)}-band`)
    expect(ruleOf(hiding, 1)).toEqual(ruleOf(plain, 1))
    expect(ruleOf(hiding, 1)).toEqual(ruleOf(hiding, 5))
  })
})
