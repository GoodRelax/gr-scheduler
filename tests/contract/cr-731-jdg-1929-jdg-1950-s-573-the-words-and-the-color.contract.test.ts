// File: cr-731-jdg-1929-jdg-1950-s-573-the-words-and-the-color.contract.test: CR-731 spec-only cases: the dictionary of the fix window (delayFixColumns, delayFixes, the hints, the choice words) and the color S-573

import { describe, expect, it } from 'vitest'

import { WORDS, cellOf, rowText } from './cr-731-stage'
import { specTable } from './spec-table'

type Words = { readonly ja: string; readonly en: string }

const ICONS = ['IC-154', 'IC-155', 'IC-156', 'IC-157', 'IC-158', 'IC-159', 'IC-160']

const HINTS: Readonly<Record<string, Words>> = {
  'IC-154': { ja: '診断の結果の表を出す', en: 'Show the diagnosis table' },
  'IC-155': { ja: '修正案の表を出す（修正前と修正後）', en: 'Show the fix proposals (before and after)' },
  'IC-156': { ja: '修正の記録の表を出す', en: 'Show the log of fixes' },
  'IC-157': { ja: '\u30c1\u30a7\u30c3\u30af\u3057\u305f\u884c\u306e\u4fee\u6b63\u3092\u3001\u753b\u9762\u306e\u30b9\u30b1\u30b8\u30e5\u30fc\u30eb\u306b\u53cd\u6620\u3059\u308b\u3002GRS \u306f\u30d5\u30a1\u30a4\u30eb\u306b\u66f8\u304b\u306a\u3044\u3002', en: 'Apply the fixes of the checked rows to the schedule on the screen. GRS does not write the file.' },
  'IC-158': { ja: '修正する前のスケジュールを別名で保存してから、チェックした行を修正する', en: 'Save a backup under another name, then fix the checked rows' },
  'IC-159': { ja: '人が修正する 1 つ前の指摘へ移る', en: 'Go to the previous finding to fix by hand' },
  'IC-160': { ja: '人が修正する次の指摘へ移る', en: 'Go to the next finding to fix by hand' },
}

const CHOICES: readonly (readonly [string, Words])[] = [
  // Why: JDG-1950 writes the slots the user read as Predecessor and Successor as {predecessor} and {successor} in the dictionary.
  ['FA-1', { ja: '{predecessor} → {successor} を消す', en: 'Delete {predecessor} → {successor}' }],
  // Why: CR-878 (JDG-4591) took the pointing words out of three choice words; the English of FA-15, FA-16 and FA-20 stays.
  ['FA-3', { ja: '依存線を残す', en: 'Keep the Dependency Line' }],
  ['FA-4', { ja: '予定日を {date} にする', en: 'Set Planned Date to {date}' }],
  ['FA-9', { ja: '親の実績終了日を外す', en: "Clear the Parent Task's Actual Finish" }],
  ['FA-9', { ja: '未完了の子をすべて親の実績終了日で完了にする', en: "Finish Every Unfinished Child on the Parent Task's Actual Finish" }],
  ['FA-14', { ja: 'マイルストーンの実績を外す', en: "Clear the Milestone's Actuals" }],
  ['FA-14', { ja: '未完了の先行をすべてマイルストーンの日で完了にする', en: "Finish Every Unfinished Predecessor on the Milestone's Date" }],
  ['FA-15', { ja: '後続の予定を依存線が求める最も早い日へ送る', en: 'Move the Successor to the Earliest Date the Dependency Line Allows' }],
  ['FA-15', { ja: '依存線を消す', en: 'Delete the Dependency Line' }],
  ['FA-16', { ja: '依存線を消す', en: 'Delete the Dependency Line' }],
  ['FA-20', { ja: '基準日を実績の日へ進める', en: 'Move the Status Date to the Actual Date' }],
]

const PARTS = [
  'fixCount',
  'humanCounter',
  'automatic',
  'choose',
  'suggestedDate',
  'byHand',
  'suggested',
  'choosePlaceholder',
  'openPropertyRowHint',
  'cascadePrefix',
  'readOnlyReason',
  'fixedTelling',
  'refusedTelling',
]

const entryOf = (specTableRowId: string): Record<string, any> => {
  const found = (WORDS['icons'] as readonly Record<string, any>[]).find((one) => one['specTableRowId'] === specTableRowId)
  if (found === undefined) throw new Error(`the dictionary has no icon ${specTableRowId}`)
  return found
}

// Spec: FM-1, FM-8, T-374, T-373
describe('FM-1 to FM-8 and the sections delayFixColumns and delayFixes', () => {
  it('delayFixColumns holds one word for each row of T-374, in the order of the table, in both languages', () => {
    const section = WORDS['delayFixColumns'] as readonly Record<string, any>[]
    expect(section.map((one) => one['specTableRowId'])).toEqual(specTable('T-374').rows.map((one) => one.id))
    for (const one of section) {
      expect(String(one['text']['ja']).length, one['specTableRowId']).toBeGreaterThan(0)
      expect(String(one['text']['en']).length, one['specTableRowId']).toBeGreaterThan(0)
    }
  })

  it('delayFixes holds every part the window draws, in both languages', () => {
    const section = WORDS['delayFixes'] as readonly Record<string, any>[]
    expect(section.map((one) => one['part'])).toEqual(expect.arrayContaining(PARTS))
    for (const one of section) {
      expect(String(one['text']['ja']).length, one['part']).toBeGreaterThan(0)
      expect(String(one['text']['en']).length, one['part']).toBeGreaterThan(0)
    }
  })

  it('the four words of a fix type are the words T-373 writes in its fix type column', () => {
    const section = WORDS['delayFixes'] as readonly Record<string, any>[]
    const ja = ['automatic', 'choose', 'suggestedDate', 'byHand'].map((part) => section.find((one) => one['part'] === part)?.['text']['ja'])
    expect(ja).toEqual(['機械', '選ぶ', '日付の候補', '手で修正'])
  })
})

// Spec: IC-154, IC-160, T-109
describe('IC-154 to IC-160 -- the label comes from the table, the hint is the one the user chose (JDG-1929)', () => {
  it.each(ICONS)('%s: a label in both languages, and a row in T-109', (icon) => {
    expect(entryOf(icon)['label']['ja'].length).toBeGreaterThan(0)
    expect(entryOf(icon)['label']['en'].length).toBeGreaterThan(0)
    expect(rowText('T-109', icon)).toContain('Delay Diagnosis Report')
  })

  it.each(ICONS)('%s: the hint reads as the user chose it, in Japanese and in English', (icon) => {
    expect(entryOf(icon)['hint']).toEqual(HINTS[icon])
  })
})

// Spec: FA-1, FA-20, T-373
describe('FA-1 to FA-20 -- the words of the choices are the ones the user settled (JDG-1950)', () => {
  const text = JSON.stringify(WORDS)

  it.each(CHOICES)('%s: the pair stands in the dictionary', (_row, words) => {
    expect(text).toContain(JSON.stringify(words.ja).slice(1, -1))
    expect(text).toContain(JSON.stringify(words.en).slice(1, -1))
  })

  it('the number of choices in the settled list is the number the choose rows of T-373 carry', () => {
    const wanted = new Map<string, number>()
    for (const [row] of CHOICES) wanted.set(row, (wanted.get(row) ?? 0) + 1)
    for (const [row, count] of wanted) {
      if (row === 'FA-1' || row === 'FA-3' || row === 'FA-4') continue
      const cell = cellOf('T-373', row, '直し（修正後）')
      // Why: since CR-949 FA-9 names each choice in its own sentence, one per chosen proposal, instead of a count of choices.
      const stated = /択は\s*(\d+)\s*つ/.exec(cell)?.[1] ?? String(cell.match(/案を選んだとき/g)?.length ?? 0)
      expect(Number(stated), row).toBe(count)
    }
  })

  // Spec: FA-7, FA-23
  it.each(['FA-7', 'FA-23'])('%s is retired, so no choice of it is settled (CR-949)', (row) => {
    expect(cellOf('T-373', row, '観点')).toContain('（欠番 —— CR-949 で消した')
    expect(CHOICES.map(([one]) => one)).not.toContain(row)
  })
})

// Spec: S-573, T-236
describe('S-573 -- the color that marks the related tasks', () => {
  it('is the pair the user left to be compared on a real screen (JDG-1952): light #07695a, dark #4fd1b5, not following the hue', () => {
    expect(cellOf('T-236', 'S-573', '明るいテーマ')).toContain('#07695a')
    expect(cellOf('T-236', 'S-573', '暗いテーマ')).toContain('#4fd1b5')
  })

  it('stands in the table of colors next to the other marks, as a color (T-236)', () => {
    expect(specTable('T-236').rows.map((one) => one.id)).toContain('S-573')
  })
})
