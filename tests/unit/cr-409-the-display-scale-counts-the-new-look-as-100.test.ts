// File: cr-409-the-display-scale-counts-the-new-look-as-100.test: CR-409: the display scale steps run 50 .. 200 around a default of 100, drawn at S-234 / 100.

import { readRepoFile } from '../spec-files'
import { join } from 'node:path'

import { afterEach, describe, expect, it } from 'vitest'

import { documentFromJson } from '../../src/adapter/document-codec/json-codec'
import type { ScreenPart, ScreenSurface, ScreenView } from '../../src/adapter/screen-renderer/screen-renderer'
import {
  SETTINGS_DEFAULTS,
  type DocumentSettings,
} from '../../src/entity/document-model/document-settings/document-settings'
import type { Document } from '../../src/entity/document-model/document/document'
import {
  displayRatioOf,
  regionsFromScreen,
} from '../../src/entity/layout-engine/screen-regions/screen-regions'
import { layoutFromSchedule } from '../../src/entity/layout-engine/schedule-layout/schedule-layout'
import { frameLoop, type FrameEnvironment } from '../../src/framework/single-html-shell/frame-loop'
import { bare, specTable, unbroken } from '../contract/spec-table'
import { DEFAULT_DISPLAY_SCALE, DISPLAY_SCALE_STEPS, displayRatioAt } from '../fixtures/display-scale'
import { grsJsonFileOf, heldDocumentOf } from '../fixtures/grs-json-file-document'

const REQUIREMENTS = unbroken(
  readRepoFile(join(process.cwd(), 'docs', 'spec', '01-04-requirements.md'), 'utf8'),
)

const FR_039_THE_RATIO =
  '`GRS` は、描く比を、`_assets/tbl-settings.md` の 表 T-202 の `S-234`（表示の倍率の比）の値とすること。'
const FR_039_OPEN_AT_THE_STORED_STEP = '文書を開いたとき、`GRS` は、既定の 100 に置き換えずに、文書が保存している `S-234` の値で描くこと。'
const FR_039_NO_ROUNDING_TO_A_STEP = '`GRS` は、`S-234` の型の欄の段に無い値を、近い段へ読み替えないこと'
const FR_077_FIVE_EIGHTHS_OF_THE_SHIPPED_BUILD =
  '既定の倍率で字を 2026-09-16 の出荷ビルドの 5/8 まで縮めることを利用者が定めた（`_assets/tbl-settings.md` の 表 T-201 の `S-8` は、和文の可読の下限として置いた 12px の 5/8 の 7.5px である）'

describe('CR-409 -- the manuscript these cases are driven by', () => {
  it.each([
    ['FR-039 (MUST) -- the drawn ratio is S-234 itself, 1 at the default (JDG-3277)', FR_039_THE_RATIO],
    ['FR-039 (MUST) -- a document opens at the step it stored', FR_039_OPEN_AT_THE_STORED_STEP],
    ['FR-039 (MUST NOT) -- a value off the steps is not read as a near step', FR_039_NO_ROUNDING_TO_A_STEP],
    ['FR-077 -- the default is five eighths of the shipped build (CR-417)', FR_077_FIVE_EIGHTHS_OF_THE_SHIPPED_BUILD],
  ])('still says it, word for word: %s', (_name, clause) => {
    expect(REQUIREMENTS).toContain(clause)
  })
})

describe('S-234 -- the steps and the default of table T-202', () => {
  it('spells the ten steps 0.5 .. 2 in order, with 1 as the default', () => {
    expect(DISPLAY_SCALE_STEPS).toEqual([0.5, 0.67, 0.75, 0.9, 1, 1.1, 1.25, 1.5, 1.75, 2])
    expect(DEFAULT_DISPLAY_SCALE).toBe(1)
  })

  it('generates the default the table prints', () => {
    expect(SETTINGS_DEFAULTS['displayScaleRatio']).toBe(DEFAULT_DISPLAY_SCALE)
  })

  it('holds the legible floor S-8 at exactly 5/8 of 12px, the ratio of CR-417 with no rounding', () => {
    const s8 = Number(bare(specTable('T-201').rows.find((one) => one.id === 'S-8')?.by['既定値'] ?? '').replace(/[^\d.]/g, ''))
    expect(s8).toBe(12 * (5 / 8))
  })

  it('carries the same ten steps as the enum of the GRS JSON schema', () => {
    const schema = JSON.parse(
      readRepoFile(join(process.cwd(), 'docs', 'spec', '_source', 'grs-document.schema.json'), 'utf8'),
    ) as { readonly properties: Record<string, { readonly properties?: Record<string, { readonly enum?: unknown }> }> }
    expect(schema.properties['documentSettings']?.properties?.['displayScaleRatio']?.enum).toEqual([...DISPLAY_SCALE_STEPS])
  })
})

const TEMPLATE = heldDocumentOf(JSON.parse(
  readRepoFile(join(process.cwd(), 'src', 'framework', 'single-html-shell', 'startup-template.json'), 'utf8'),
)) as Record<string, any>

const textWith = (settings: Record<string, unknown>): string =>
  JSON.stringify(grsJsonFileOf({ ...TEMPLATE, documentSettings: { ...TEMPLATE.documentSettings, ...settings } }))

const ENV: FrameEnvironment = { width: 1200, height: 700, appHeaderHeight: 56, scrollbarThickness: 8 }

describe('FR-039 (MUST) -- the drawn ratio', () => {
  // Spec: IMPS-1223
  it.each([
    [DEFAULT_DISPLAY_SCALE, 1],
    [2, 2],
    [0.5, 0.5],
  ])('answers %s -> %s', (scale, ratio) => {
    expect(displayRatioAt(scale), 'the manuscript alone').toBeCloseTo(ratio, 12)
    const settings = { ...(TEMPLATE.documentSettings as object), displayScaleRatio: scale } as unknown as DocumentSettings
    expect(displayRatioOf(settings), FR_039_THE_RATIO).toBeCloseTo(ratio, 12)
  })

  it('draws one day at S-1 x the default ratio when the generated defaults are laid out', () => {
    const nested: Record<string, unknown> = {}
    for (const [key, value] of Object.entries(SETTINGS_DEFAULTS)) {
      const [head, tail] = key.split('.')
      if (tail === undefined) nested[head!] = value
      else nested[head!] = { ...((nested[head!] as object | undefined) ?? {}), [tail]: value }
    }
    const settings = { ...nested, scrollPosition: { type: 'automatic' }, dayWidthPx: SETTINGS_DEFAULTS['dayWidthPx'] } as unknown as DocumentSettings
    const layout = layoutFromSchedule(
      TEMPLATE.scheduleData as Document['scheduleData'],
      settings,
      regionsFromScreen({ ...ENV, propertiesPanelWidthPx: 0 }, settings, 0),
    )
    const s1 = Number(bare(specTable('T-201').rows.find((one) => one.id === 'S-1')?.by['既定値'] ?? '').replace(/[^\d.]/g, ''))
    expect(layout.pxPerDay, FR_077_FIVE_EIGHTHS_OF_THE_SHIPPED_BUILD).toBeCloseTo(s1 * displayRatioAt(DEFAULT_DISPLAY_SCALE), 9)
  })
})

describe('FR-039 (MUST) -- a document opens at the step it stored', () => {
  // Spec: IMPS-1202, IMPS-1228
  it.each([1.5, DEFAULT_DISPLAY_SCALE])('reads a stored %s as that step and draws it at S-234', (stored) => {
    const read = documentFromJson(textWith({ displayScaleRatio: stored }))
    if (!read.ok) throw new Error(`${FR_039_OPEN_AT_THE_STORED_STEP} -- refused: ${JSON.stringify(read.faults)}`)
    expect(read.document.documentSettings?.displayScaleRatio, FR_039_OPEN_AT_THE_STORED_STEP).toBe(stored)
    expect(displayRatioOf(read.document.documentSettings ?? {}), FR_039_THE_RATIO).toBeCloseTo(displayRatioAt(stored), 12)
  })
})

describe('FR-039 (MUST NOT) with OP-6 -- a value off the steps opens at the default, not at a near step', () => {
  // Why: OP-6 (CR-565) reads an enum miss as that key alone at its default; the trailing
  // clause of FR-039 still says refused with RS-25, reported as a spec mismatch, not pinned.
  // Spec: IMPS-1229, IMPS-1230
  it.each([0.33, 0.66, 0.85])('reads a stored %s as the default step', (scale) => {
    const read = documentFromJson(textWith({ displayScaleRatio: scale }))
    if (!read.ok) throw new Error(`OP-6 -- ${scale} refused: ${JSON.stringify(read.faults)}`)
    expect(read.document.documentSettings?.displayScaleRatio, `${FR_039_NO_ROUNDING_TO_A_STEP} -- ${scale}`).toBe(
      DEFAULT_DISPLAY_SCALE,
    )
  })
})

const realRaf = (globalThis as Record<string, unknown>)['requestAnimationFrame']

afterEach(() => {
  if (realRaf === undefined) delete (globalThis as Record<string, unknown>)['requestAnimationFrame']
  else (globalThis as Record<string, unknown>)['requestAnimationFrame'] = realRaf
})

// Spec: FR-029, IC-104, IC-105
const headerAt = (scale: number): ScreenView => {
  const waiting: ((time: number) => void)[] = []
  ;(globalThis as Record<string, unknown>)['requestAnimationFrame'] = (callback: (time: number) => void): number =>
    waiting.push(callback)
  const views: ScreenView[] = []
  const surface: ScreenSurface = {
    showScreenView: (view) => {
      views.push(view)
    },
    readFieldCommit: () => null,
    readScreenPartAt: (): ScreenPart | null => null,
  }
  const document = {
    ...structuredClone(TEMPLATE),
    documentSettings: { ...TEMPLATE.documentSettings, displayScaleRatio: scale },
  } as unknown as Document
  frameLoop({ showBeneathPicture: () => undefined } as never, document, ENV, { surface, language: 'ja' })
  for (let turn = 0; turn < 8 && waiting.length > 0; turn += 1) {
    for (const callback of waiting.splice(0, waiting.length)) callback(turn)
  }
  const last = views[views.length - 1]
  if (last === undefined) throw new Error('the loop drew no screen')
  return last
}

const enabledOf = (view: ScreenView, icon: string): boolean => {
  const found = view.appHeaderItems.commands.find((one) => one.icon === icon)
  if (found === undefined) throw new Error(`the header carries no ${icon}`)
  return found.isEnabled
}

describe('FR-029 / FR-039 -- the two entrances are faint at the two ends of the new steps', () => {
  // Spec: IMPS-1235
  it('draws IC-104 faint at the lowest step and IC-105 live', () => {
    const view = headerAt(DISPLAY_SCALE_STEPS[0]!)
    expect(enabledOf(view, 'IC-104')).toBe(false)
    expect(enabledOf(view, 'IC-105')).toBe(true)
  })

  it('draws IC-105 faint at the highest step and IC-104 live', () => {
    const view = headerAt(DISPLAY_SCALE_STEPS[DISPLAY_SCALE_STEPS.length - 1]!)
    expect(enabledOf(view, 'IC-105')).toBe(false)
    expect(enabledOf(view, 'IC-104')).toBe(true)
  })

  it('draws both live at the default step', () => {
    const view = headerAt(DEFAULT_DISPLAY_SCALE)
    expect(enabledOf(view, 'IC-104')).toBe(true)
    expect(enabledOf(view, 'IC-105')).toBe(true)
  })
})
