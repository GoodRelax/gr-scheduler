// File: cr-915-rs-105-pv-1-imps-738-startup-notice-actual-start-and-four-zones.test: CR-915: RS-105 at startup (BGQA83 Q7), the time PV-1 gives actualStart (BGQA83 Q3), and four display time zones (IMPS-738, BGQA83 Q1).

import { join } from 'node:path'

import { afterEach, describe, expect, it } from 'vitest'

import { documentFromJson } from '../../src/adapter/document-codec/json-codec'
import shippedWords from '../../src/adapter/screen-renderer/display-words.json'
import type { Document } from '../../src/entity/document-model/document/document'
import { DEFAULT_CALENDAR_VALUES, type Task } from '../../src/entity/document-model/schedule/schedule'
import { writeBrowserStored } from '../../src/framework/single-html-shell/browser-stored-values'
import { editDocument, type DocumentCommand, type SettingsLimits } from '../../src/use-case/edit-document/edit-document'
import { readRepoFile } from '../spec-files'
import { shell, taskGroupDocument, type ShellBench } from '../unit/cr-541-stage'
import { documentOf, PLAN_START, TIMED_UID } from './cr-756-stage'

const TEMPLATE_TEXT = readRepoFile(join(process.cwd(), 'src', 'framework', 'single-html-shell', 'startup-template.json'), 'utf8')
const KNOWN_VERSION = String((JSON.parse(TEMPLATE_TEXT) as Record<string, unknown>)['grsJsonVersion'])
const LIMITS: SettingsLimits = { zoomMin: 0.02, zoomMax: 240, taskGroupLanesWidthWithoutTaskGroupPanel: 1000 }

const SAVED_STORAGE = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
const benches: ShellBench[] = []

afterEach(() => {
  for (const bench of benches.splice(0, benches.length)) bench.restore()
  if (SAVED_STORAGE === undefined) delete (globalThis as unknown as Record<string, unknown>)['localStorage']
  else Object.defineProperty(globalThis, 'localStorage', SAVED_STORAGE)
})

const installMemoryStorage = (): void => {
  const held = new Map<string, string>()
  const storage = {
    getItem: (key: string): string | null => held.get(key) ?? null,
    setItem: (key: string, value: string): void => void held.set(key, value),
    removeItem: (key: string): void => void held.delete(key),
    clear: (): void => held.clear(),
    key: (index: number): string | null => [...held.keys()][index] ?? null,
    get length(): number {
      return held.size
    },
  }
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, writable: true, value: storage })
}

const RS_105_TEXTS: readonly string[] = (() => {
  const found = (shippedWords as unknown as { readonly reasons: readonly { readonly specTableRowId: string; readonly text: Record<string, string> }[] })
    .reasons.find((one) => one.specTableRowId === 'RS-105')
  if (found === undefined) throw new Error('premise: the shipped words hold RS-105')
  return Object.values(found.text)
})()

const startedShell = (isRememberedEnabled: boolean): ShellBench => {
  installMemoryStorage()
  if (isRememberedEnabled) {
    writeBrowserStored('S-99b', String(true), () => {
      throw new Error('premise: the memory storage takes S-99b')
    })
  }
  const bench = shell(taskGroupDocument([{ id: 'g1', name: 'one' }] as never))
  benches.push(bench)
  return bench
}

const rs105Count = (bench: ShellBench): number => bench.notifications().filter((text) => RS_105_TEXTS.includes(text)).length

describe('CR-915 RS-105: GRS tells at startup that the Agent API is on from an earlier enabling', () => {
  // Spec: RS-105, NT-4, FR-065
  it('a browser that enabled the Agent API before is told RS-105 once on opening, and not again as the page runs', () => {
    const bench = startedShell(true)
    expect(rs105Count(bench), 'RS-105 is told once').toBe(1)
    bench.click(5, 5)
    bench.click(6, 6)
    expect(rs105Count(bench), 'RS-105 is not told again').toBeLessThanOrEqual(1)
  })

  // Spec: RS-105
  it('a browser that never enabled it is told nothing', () => {
    expect(rs105Count(startedShell(false))).toBe(0)
  })
})

describe('CR-915 PV-1: with the time of day hidden, actualStart takes the start day at the default start time', () => {
  const cycled = (isTimeOfDayVisible: boolean): Task => {
    const document = documentOf({ isTimeOfDayVisible, pxPerDay: 400 })
    const result = editDocument(document, { type: 'switchTaskToNextProgressStatus', taskUid: TIMED_UID } as DocumentCommand, LIMITS, 'fixture default task group name')
    if (!result.ok) throw new Error(`refused: ${result.refusals.map((one) => one.what).join('; ')}`)
    const task = result.document.scheduleData.tasks?.find((one) => one.uid === TIMED_UID)
    if (task === undefined) throw new Error('the task left the document')
    return task
  }

  // Why: IMPS-909: a project naming no default start time takes S-482.
  const defaultStartOf = (document: Document): string => document.scheduleData.project?.defaultStartTime ?? DEFAULT_CALENDAR_VALUES['S-482']

  // Spec: PV-1, T-350
  it('the plan starts at 10:30, yet actualStart is the start day at the default start time', () => {
    expect(PLAN_START, 'premise: the plan start holds a time that is not the default').toMatch(/T10:30:00$/)
    const document = documentOf({ isTimeOfDayVisible: false, pxPerDay: 400 })
    expect(cycled(false).actualStart).toBe(`${PLAN_START.slice(0, 10)}T${defaultStartOf(document)}`)
  })

  // Spec: PV-1, FR-158
  it('with the time of day shown, actualStart is the start instant itself', () => {
    expect(cycled(true).actualStart).toBe(PLAN_START)
  })
})

describe('CR-915 IMPS-738: more than four display time zones keep the first four and are told as one key', () => {
  const ZONES = ['+01:00', '+02:00', '+03:00', '+04:00', '+05:00', '+06:00'].map((utcOffset) => ({ utcOffset, zoneNameType: 'standard' }))

  const openedWith = (zones: readonly unknown[] | undefined) => {
    const root = JSON.parse(TEMPLATE_TEXT) as Record<string, any>
    root['documentSettings'] = { ...root['documentSettings'], isTimeOfDayVisible: true }
    if (zones !== undefined) root['documentSettings']['additionalTimeZones'] = zones
    const read = documentFromJson(JSON.stringify(root), KNOWN_VERSION)
    if (!read.ok) throw new Error(`premise: the document opens, was ${JSON.stringify(read.faults).slice(0, 300)}`)
    return read
  }

  // Spec: IMPS-738, OP-6, RS-51, S-575
  it('six zones open as the first four, and the clamped count grows by one', () => {
    const base = openedWith(undefined).clampedCount
    const read = openedWith(ZONES)
    expect(read.document.documentSettings?.additionalTimeZones).toEqual(ZONES.slice(0, 4))
    expect(read.clampedCount - base, 'IMPS-738: S-575 counts as one key').toBe(1)
  })

  // Spec: IMPS-738
  it('four zones open as they are and are not told', () => {
    const base = openedWith(undefined).clampedCount
    const read = openedWith(ZONES.slice(0, 4))
    expect(read.document.documentSettings?.additionalTimeZones).toEqual(ZONES.slice(0, 4))
    expect(read.clampedCount).toBe(base)
  })
})
