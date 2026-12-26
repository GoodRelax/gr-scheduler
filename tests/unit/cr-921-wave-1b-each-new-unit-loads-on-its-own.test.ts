// CR-921 wave 1b: each unit split out of a file over 1,000 lines loads on its own, in either order (section 9).

import { afterEach, describe, expect, it, vi } from 'vitest'

type Loaded = Promise<Record<string, unknown>>

// Spec: UF-273, UF-274, UF-281, UF-283
// Why: a split file and its entry read each other, so a value read while a module loads could be not yet set.
const SPLITS: readonly { readonly unit: string; readonly loadUnit: () => Loaded; readonly loadEntry: () => Loaded; readonly names: readonly string[] }[] = [
  {
    unit: 'mspdi-tasks',
    loadUnit: () => import('../../src/adapter/document-codec/mspdi-tasks'),
    loadEntry: () => import('../../src/adapter/document-codec/document-codec'),
    names: ['tasksFromRoot', 'withStopsFromActualDurations', 'writtenTasks'],
  },
  {
    unit: 'mspdi-calendars',
    loadUnit: () => import('../../src/adapter/document-codec/mspdi-calendars'),
    loadEntry: () => import('../../src/adapter/document-codec/document-codec'),
    names: ['calendarsFromRoot', 'writtenCalendars'],
  },
  {
    unit: 'merged-objects',
    loadUnit: () => import('../../src/use-case/import-document/merged-objects'),
    loadEntry: () => import('../../src/use-case/import-document/import-document'),
    names: ['builtMerge'],
  },
  {
    unit: 'progress-mark-figures',
    loadUnit: () => import('../../src/adapter/svg-renderer/progress-mark-figures'),
    loadEntry: () => import('../../src/adapter/svg-renderer/svg-renderer'),
    names: ['markerGlyphSvg', 'markerSvg', 'resumeSvg'],
  },
]

afterEach(() => {
  vi.resetModules()
})

describe('CR-921 wave 1b: a split unit loads before or after its entry', () => {
  for (const split of SPLITS) {
    it(`${split.unit} loads first and gives every moved name`, async () => {
      vi.resetModules()
      const unit = await split.loadUnit()
      for (const name of split.names) expect(typeof unit[name], name).toBe('function')
      const entry = await split.loadEntry()
      expect(Object.keys(entry).length).toBeGreaterThan(0)
    })

    it(`${split.unit} loads after its entry and gives every moved name`, async () => {
      vi.resetModules()
      const entry = await split.loadEntry()
      expect(Object.keys(entry).length).toBeGreaterThan(0)
      const unit = await split.loadUnit()
      for (const name of split.names) expect(typeof unit[name], name).toBe('function')
    })
  }
})
