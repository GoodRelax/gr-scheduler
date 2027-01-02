// File: scn-84-85-the-working-weekdays-in-holiday-settings.contract.test: SCN-84 (UC-019.OK) and SCN-85 (UC-019.RJ1): the working weekdays edited in Holiday Settings (U-65) -- a Saturday made working is recorded and no longer shaded, and a calendar left with no working weekday is not taken (FR-088, FR-054, FR-300, T-344 WC-2 / WC-7 / WC-10, T-343 OD-1, IV-17, IMPS-723).

import { readRepoFile } from '../spec-files'
import { join } from 'node:path'

import { afterEach, describe, expect, it } from 'vitest'

import type { Document } from '../../src/entity/document-model/document/document'
import { selfAndDescendants, type FakeElement } from '../fixtures/fake-browser'
import { templateDocument } from './cr-610-file-flow-stage'
import { windowStage, type WindowStage } from './cr-731-window-stage'

type Loose = Record<string, unknown>

const WORDS = JSON.parse(readRepoFile(join(process.cwd(), 'docs', 'spec', '_source', 'display-words.json'), 'utf8')) as Record<
  string,
  readonly { readonly part?: string; readonly text?: { readonly ja: string; readonly en: string } }[]
>
// Spec: WC-10, IV-17
const NO_WORKING_WEEKDAY = WORDS['holidaySettings']?.find((one) => one.part === 'noWorkingWeekday')?.text?.ja ?? 'the dictionary has no noWorkingWeekday'

// Spec: AT-73
const MONDAY = 2
const SATURDAY = 7

const realRaf = (globalThis as { requestAnimationFrame?: unknown }).requestAnimationFrame
afterEach(() => {
  ;(globalThis as { requestAnimationFrame?: unknown }).requestAnimationFrame = realRaf
})

// Why: wide days, so the ruler stands at the day tier where weekends are shaded (T-343 OD-2), and the view starts on a Monday.
function documentWith(working: readonly number[]): Document {
  const document = structuredClone(templateDocument()) as unknown as { documentSettings: Loose; scheduleData: { project: Loose; calendars?: Loose[]; taskGroups?: Loose[] } }
  document.documentSettings['dayWidthPx'] = 60
  document.documentSettings['scrollPosition'] = {
    type: 'fixed',
    leftEdgeDay: '2026-03-30',
    leftEdgeDayOffsetPercent: 0,
    topEdgeTaskGroupId: document.scheduleData.taskGroups?.[0]?.['id'],
    topEdgeTaskGroupOffsetPercent: 0,
  }
  const project = document.scheduleData.project
  const calendars = document.scheduleData.calendars ?? []
  const calendar = calendars.find((one) => one['uid'] === project['calendarUid']) ?? calendars[0]
  if (calendar === undefined) throw new Error('the template holds no calendar')
  calendar['weekDays'] = [1, 2, 3, 4, 5, 6, 7].map((dayType) => ({ ...(((calendar['weekDays'] as Loose[] | undefined) ?? []).find((one) => one['dayType'] === dayType) ?? {}), dayType, dayWorking: working.includes(dayType) }))
  delete calendar['exceptions']
  return document as unknown as Document
}

function workingDayTypes(document: Document): number[] {
  const project = document.scheduleData.project as unknown as Loose
  const calendars = (document.scheduleData as unknown as { readonly calendars?: readonly Loose[] }).calendars ?? []
  const calendar = calendars.find((one) => one['uid'] === project['calendarUid']) ?? calendars[0]
  return ((calendar?.['weekDays'] ?? []) as readonly Loose[])
    .filter((one) => one['dayWorking'] === true)
    .map((one) => Number(one['dayType']))
    .sort((a, b) => a - b)
}

const entryOf = (stage: WindowStage, icon: string, target?: number): FakeElement => {
  const found = selfAndDescendants(stage.built.root()).filter(
    (one) => one.getAttribute('data-icon') === icon && (target === undefined || one.getAttribute('data-holiday-target') === String(target)),
  )
  if (found.length === 0) throw new Error(`Holiday Settings draws no ${icon}${target === undefined ? '' : ` for weekday ${String(target)}`}`)
  return found[0] as FakeElement
}

async function holidaySettingsOpened(document: Document): Promise<WindowStage> {
  const stage = await windowStage(document)
  await stage.press('IC-132')
  return stage
}

interface Run {
  readonly x0: number
  readonly x1: number
}

// Spec: OD-1, OD-6
// Why: the shade is one path of closed rectangles, one per run of days the calendar does not work.
function shadeRunsOf(svg: string): readonly Run[] {
  const path = /<path\b[^>]*data-figure="non-working-days"[^>]*>/.exec(svg)?.[0] ?? ''
  const d = /\sd="([^"]*)"/.exec(path)?.[1] ?? ''
  const num = '(-?\\d+(?:\\.\\d+)?)'
  const one = new RegExp(`M${num} ${num} H${num} V${num} H${num} Z`, 'g')
  return [...d.matchAll(one)].map((m) => ({ x0: Number(m[1]), x1: Number(m[3]) })).sort((a, b) => a.x0 - b.x0)
}

const widthsOf = (runs: readonly Run[]): readonly number[] => runs.map((run) => run.x1 - run.x0)
const widest = (runs: readonly Run[]): number => Math.max(...widthsOf(runs))

// Spec: SCN-84, FR-088, FR-054, WC-2, WC-7, OD-1
describe('SCN-84 -- a Saturday added to the working weekdays is recorded and not shaded as a non-working day @UC-019.OK', () => {
  it('Monday to Friday, then IC-133 on Saturday and IC-138: the project calendar works Saturday, and each shaded weekend run loses its Saturday', async () => {
    const stage = await holidaySettingsOpened(documentWith([2, 3, 4, 5, 6]))
    expect(workingDayTypes(stage.loop.document()), 'premise: the calendar works Monday to Friday').toEqual([2, 3, 4, 5, 6])
    const before = shadeRunsOf(stage.svg())
    expect(before.length, 'premise: the weekends are shaded at this zoom').toBeGreaterThan(0)
    const day = widest(before) / 2

    await stage.clickOn(entryOf(stage, 'IC-133', SATURDAY))
    await stage.clickOn(entryOf(stage, 'IC-138'))

    expect(workingDayTypes(stage.loop.document()), 'FR-088: Saturday is recorded as a working weekday').toEqual([2, 3, 4, 5, 6, SATURDAY])
    const after = shadeRunsOf(stage.svg())
    expect(after.length, 'only Sundays stay shaded, one run each').toBe(before.length)
    expect(widest(after), 'no run spans more than one day: no Saturday is shaded').toBeLessThanOrEqual(day + 0.02)
    // Why: the run that remains is the Sunday, the second day of each weekend run, so each run ends where it ended.
    after.forEach((run, at) => expect(run.x1, `run ${String(at)} still ends after its Sunday`).toBeCloseTo(before[at]?.x1 ?? Number.NaN, 1))
  })
})

// Spec: SCN-85, FR-300, FR-088, IV-17, IMPS-723, WC-2, WC-10
describe('SCN-85 -- a calendar left with no working weekday is not taken @UC-019.RJ1', () => {
  it('Monday only, then IC-133 on Monday and IC-138: the calendar still works Monday, and Holiday Settings tells why in words', async () => {
    const stage = await holidaySettingsOpened(documentWith([MONDAY]))
    expect(workingDayTypes(stage.loop.document()), 'premise: the calendar works Monday alone').toEqual([MONDAY])
    expect(stage.built.root().textContent, 'premise: no refusal stands before the edit').not.toContain(NO_WORKING_WEEKDAY)

    await stage.clickOn(entryOf(stage, 'IC-133', MONDAY))
    expect(stage.built.root().textContent, 'WC-10: the refusal is told in the words of the dictionary').toContain(NO_WORKING_WEEKDAY)
    await stage.clickOn(entryOf(stage, 'IC-138'))

    expect(workingDayTypes(stage.loop.document()), 'IMPS-723: the calendar that works Monday is kept').toEqual([MONDAY])
    expect(stage.built.root().textContent, 'the refusal still stands after IC-138').toContain(NO_WORKING_WEEKDAY)
  })
})
