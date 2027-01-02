// File: cr-921-wave-1b-each-new-unit-loads-on-its-own.test: CR-921 wave 1b: each unit split out of a file over 1,000 lines loads on its own, in either order (section 9).

import { afterEach, describe, expect, it, vi } from 'vitest'

type Loaded = Promise<Record<string, unknown>>

// Spec: UF-259, UF-260, UF-261, UF-273, UF-274, UF-281, UF-282, UF-283
// Why: a split file and its entry read each other, so a value read while a module loads could be not yet set.
const SPLITS: readonly { readonly unit: string; readonly loadUnit: () => Loaded; readonly loadEntry: () => Loaded; readonly names: readonly string[]; readonly passedOn?: readonly string[] }[] = [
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
  {
    unit: 'icon-entry-commands',
    loadUnit: () => import('../../src/adapter/input-command-translator/icon-entry-commands'),
    loadEntry: () => import('../../src/adapter/input-command-translator/input-command-translator'),
    names: ['ENTRY', 'armedByEntry', 'commandFromEntry', 'guideCursorModeOfEntry', 'isTypedIntoSearchWord', 'VIEW_SCALE_ENTRIES'],
    passedOn: ['ENTRY', 'armedByEntry', 'guideCursorModeOfEntry', 'isTypedIntoSearchWord'],
  },
  {
    unit: 'pointer-commands',
    loadUnit: () => import('../../src/adapter/input-command-translator/pointer-commands'),
    loadEntry: () => import('../../src/adapter/input-command-translator/input-command-translator'),
    names: ['commandFromPointer', 'isScrollPositionInForce', 'isSwallowedSecondPress', 'pointerDownAssignment'],
    passedOn: ['isScrollPositionInForce', 'isSwallowedSecondPress'],
  },
  {
    unit: 'scroll-anchors',
    loadUnit: () => import('../../src/adapter/input-command-translator/scroll-anchors'),
    loadEntry: () => import('../../src/adapter/input-command-translator/input-command-translator'),
    names: ['dayAtX', 'heldScrollAnchorOf', 'panTo', 'scrollPositionOf', 'settingOr'],
    passedOn: ['dayAtX', 'heldScrollAnchorOf', 'panTo', 'scrollPositionOf', 'settingOr'],
  },
  {
    unit: 'annotation-grab',
    loadUnit: () => import('../../src/adapter/input-command-translator/annotation-grab'),
    loadEntry: () => import('../../src/adapter/input-command-translator/item-grab'),
    names: ['commentBoxShiftWrite', 'highlightBoxRangeWrite', 'highlightBoxShiftWrite', 'selectedBoxesOf'],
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
      for (const name of split.names) expect(unit[name], name).toBeDefined()
      const entry = await split.loadEntry()
      expect(Object.keys(entry).length).toBeGreaterThan(0)
    })

    it(`${split.unit} loads after its entry and gives every moved name`, async () => {
      vi.resetModules()
      const entry = await split.loadEntry()
      expect(Object.keys(entry).length).toBeGreaterThan(0)
      const unit = await split.loadUnit()
      for (const name of split.names) expect(unit[name], name).toBeDefined()
      for (const name of split.passedOn ?? []) expect(entry[name], name).toBe(unit[name])
    })
  }
})
