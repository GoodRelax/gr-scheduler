// File: cr-851-fix-14-t-380-day-width-baseline-and-sort-rows.test: CR-851 apply 4 spec-only cases: T-380 RN-1 / RN-3 / RN-6 / RN-7 / RN-8 -- the day width in px (CR-918), the baseline outline row, and a sort row's own-table heading word.

import { readRepoFile } from '../spec-files'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import type { DisplayLanguage, PropertyField } from '../../src/adapter/screen-renderer/screen-renderer'
import { LANGUAGES, MARKED_WORDS, partWord, settingLabel, settingsPanel, surfaceHeading, TEMPLATE, type Loose } from './cr-754-stage'

// Spec: T-380, RN-1, RN-3, RN-6, RN-7, RN-8
const SECTION = 'readOnlySettings'
const STARTUP = TEMPLATE.documentSettings as unknown as Loose

// Spec: S-75
// Why: the default width is read from the settings manuscript row, so a case at the default follows it.
const SETTINGS_MANUSCRIPT: unknown = JSON.parse(readRepoFile(join(process.cwd(), 'docs', 'spec', '_source', 'settings.json'), 'utf8'))
const rowsOf = (node: unknown): readonly Loose[] => {
  if (Array.isArray(node)) return node.flatMap(rowsOf)
  if (node !== null && typeof node === 'object') {
    const one = node as Loose
    return [...(typeof one['id'] === 'string' ? [one] : []), ...Object.values(one).flatMap(rowsOf)]
  }
  return []
}
const S_75_DEFAULT = Number(rowsOf(SETTINGS_MANUSCRIPT).find((one) => one['id'] === 'S-75')?.['default']['num'])

/** @purity pure */
const word = (part: string, language: DisplayLanguage, fill: Record<string, string> = {}): string =>
  Object.entries(fill).reduce((text, [slot, value]) => text.split(`{${slot}}`).join(value), partWord(SECTION, part, language))

/** @purity pure */
const readOnlyOf = (language: DisplayLanguage, settings: Loose): readonly PropertyField[] =>
  settingsPanel({ language, settings }).fields.filter((one) => one.readOnlyGroup !== undefined)

/** @purity pure */
function rowText(language: DisplayLanguage, settings: Loose, name: string, section: string | null = null): string {
  const found = readOnlyOf(language, settings).filter(
    (one) => one.name === name && (one.readOnlyGroup?.section ?? null) === (section === null ? null : surfaceHeading(section, language)),
  )
  if (found.length !== 1) throw new Error(`premise: one read-only row ${name} / ${String(section)}, got ${found.length}`)
  return (found[0] as PropertyField).text
}

/** @purity pure */
const columnHeading = (specTableRowId: string, language: DisplayLanguage): string => {
  for (const part of ['searchColumns', 'resourceListColumns', 'delayReportColumns']) {
    const found = (MARKED_WORDS[part] as readonly Loose[]).find((one) => one['specTableRowId'] === specTableRowId)
    if (found !== undefined) return (found['text'][language] as string).split('|').join('')
  }
  throw new Error(`no table heading word for column ${specTableRowId}`)
}

describe('premise -- the rows and the default these cases read', () => {
  it('S-75 default is 3.75 and the dictionary names the px form and the percent form', () => {
    expect(S_75_DEFAULT).toBe(3.75)
    for (const language of LANGUAGES) expect(partWord(SECTION, 'pixels', language)).toBe('{n} px')
    expect(partWord(SECTION, 'percent', 'ja')).toContain('{n}')
  })

  it('the two heading words of a column two tables share differ (SQ-2 / DT-2), so the table decides the word', () => {
    for (const language of LANGUAGES) expect(columnHeading('SQ-2', language)).not.toBe(columnHeading('DT-2', language))
  })
})

describe('T-380 RN-3 -- the day width row is dayWidthPx itself in px, rounded to two decimals (JDG-3707, JDG-3292)', () => {
  // Spec: RN-3, S-75
  it.each(LANGUAGES)('%s: the stored width in px, not a ratio of the default', (language) => {
    for (const [width, px] of [
      [S_75_DEFAULT, '3.75'],
      [S_75_DEFAULT * 2, '7.5'],
      [24, '24'],
      [0.075, '0.08'],
      [900, '900'],
      [10.38961, '10.39'],
      [2.004, '2'],
    ] as const) {
      expect(rowText(language, { dayWidthPx: width }, settingLabel('K-67', language)), `${width}px`).toBe(word('pixels', language, { n: px }))
    }
  })

  // Spec: RN-3, S-234
  it('the display scale S-234 is applied at drawing, not to the stored width: dayWidthPx at the default reads 3.75 px at any scale', () => {
    for (const scale of [0.5, 1, 1.5, 2]) {
      expect(rowText('en', { dayWidthPx: S_75_DEFAULT, displayScaleRatio: scale }, settingLabel('K-67', 'en')), `scale ${scale}`).toBe(
        word('pixels', 'en', { n: '3.75' }),
      )
    }
  })

  // Spec: RN-3
  it('the day width row and the vertical zoom row are two rows: a vertical ratio of 2 reads 200% beside a day width of 3.75 px', () => {
    const settings = { dayWidthPx: S_75_DEFAULT, verticalZoom: { ratio: 2 } }
    expect(rowText('en', settings, settingLabel('K-67', 'en'))).toBe('3.75 px')
    expect(rowText('en', settings, settingLabel('K-68', 'en'))).toBe('200%')
  })
})

describe('T-380 RN-1 -- the baseline outline row reads isBaselineOutlineVisible and says overlaid / notOverlaid', () => {
  const canvas = (isBaselineOutlineVisible: boolean, rest: Loose = {}): Loose => ({
    scheduleCanvasElements: { ...(STARTUP['scheduleCanvasElements'] as Loose), isBaselineOutlineVisible, ...rest },
  })

  // Spec: RN-1
  it.each(LANGUAGES)('%s: true is overlaid, false is notOverlaid', (language) => {
    const name = settingLabel('K-84', language)
    expect(rowText(language, canvas(true), name)).toBe(word('overlaid', language))
    expect(rowText(language, canvas(false), name)).toBe(word('notOverlaid', language))
  })

  // Spec: RN-1
  it.each(LANGUAGES)('%s: the other five rows of the group stay shown / hidden and follow their own keys', (language) => {
    const settings = canvas(true, { isPlanBarVisible: false, isActualBarVisible: true })
    expect(rowText(language, settings, settingLabel('K-122', language))).toBe(word('hidden', language))
    expect(rowText(language, settings, settingLabel('K-123', language))).toBe(word('shown', language))
    expect(rowText(language, settings, settingLabel('K-84', language))).toBe(word('overlaid', language))
  })

  // Spec: RN-1
  it('absent isBaselineOutlineVisible reads as its schema default false: notOverlaid', () => {
    const elements = { ...(STARTUP['scheduleCanvasElements'] as Loose) }
    delete elements['isBaselineOutlineVisible']
    expect(rowText('en', { scheduleCanvasElements: elements }, settingLabel('K-84', 'en'))).toBe(word('notOverlaid', 'en'))
  })
})

describe('T-380 RN-6 / RN-7 / RN-8 -- a sort row names its column by the heading word of its own table', () => {
  const SORT = (language: DisplayLanguage): string => partWord(SECTION, 'sortOrder', language)
  const windowsWith = (windows: Loose): Loose => ({ tableWindows: { ...(STARTUP['tableWindows'] as Loose), ...windows } })

  // Spec: RN-6
  it.each(LANGUAGES)('%s: a search sort on progressStatus, descending, reads the heading of SQ-5 and "descending"', (language) => {
    const settings = windowsWith({ searchWindow: { columnSort: { column: 'progressStatus', direction: 'descending' } } })
    expect(rowText(language, settings, SORT(language), 'Search Window')).toBe(
      word('sortDescending', language, { column: columnHeading('SQ-5', language) }),
    )
  })

  // Spec: RN-6, RN-8
  it.each(LANGUAGES)('%s: resourceNames is SQ-2 in the Search Window and DT-2 in the Delay Diagnosis Report, one document', (language) => {
    const settings = windowsWith({
      searchWindow: { columnSort: { column: 'resourceNames', direction: 'ascending' } },
      delayDiagnosisReportWindow: { columnSort: { column: 'resourceNames', direction: 'descending' } },
    })
    expect(rowText(language, settings, SORT(language), 'Search Window')).toBe(
      word('sortAscending', language, { column: columnHeading('SQ-2', language) }),
    )
    expect(rowText(language, settings, SORT(language), 'Delay Diagnosis Report')).toBe(
      word('sortDescending', language, { column: columnHeading('DT-2', language) }),
    )
  })

  // Spec: RN-7
  it.each(LANGUAGES)('%s: a resource list sort on resourceName reads the heading word of RQ-2', (language) => {
    const settings = windowsWith({ resourceListWindow: { columnSort: { column: 'resourceName', direction: 'ascending' } } })
    expect(rowText(language, settings, SORT(language), 'Resource List')).toBe(word('sortAscending', language, { column: columnHeading('RQ-2', language) }))
  })

  // Spec: RN-8
  it.each(LANGUAGES)('%s: a delay report sort on diagnosisStatus reads the heading word of DT-1', (language) => {
    const settings = windowsWith({ delayDiagnosisReportWindow: { columnSort: { column: 'diagnosisStatus', direction: 'ascending' } } })
    expect(rowText(language, settings, SORT(language), 'Delay Diagnosis Report')).toBe(
      word('sortAscending', language, { column: columnHeading('DT-1', language) }),
    )
  })

  // Spec: RN-6
  it.each(LANGUAGES)('%s: no stored column name is shown in a sort row', (language) => {
    const settings = windowsWith({
      searchWindow: { columnSort: { column: 'progressStatus', direction: 'ascending' } },
      delayDiagnosisReportWindow: { columnSort: { column: 'diagnosisStatus', direction: 'descending' } },
    })
    for (const section of ['Search Window', 'Delay Diagnosis Report']) {
      expect(rowText(language, settings, SORT(language), section)).not.toMatch(/progressStatus|diagnosisStatus|resourceNames/)
    }
  })

  // Spec: RN-6
  it.each(LANGUAGES)('%s: no sort stored reads defaultOrder', (language) => {
    const windows = { ...(STARTUP['tableWindows'] as Loose) }
    for (const key of Object.keys(windows)) windows[key] = { ...(windows[key] as Loose), columnSort: undefined }
    expect(rowText(language, { tableWindows: windows }, SORT(language), 'Search Window')).toBe(word('defaultOrder', language))
  })
})
