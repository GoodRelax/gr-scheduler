// File: fr-098-t-233-the-overflowing-band-tells-nobody.test: FR-098 after CR-363: the fact about table T-233 and its list of reasons, latched against removal.

import { readRepoFile } from '../spec-files'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import { specTable, unbroken } from './spec-table'

const REQUIREMENTS = unbroken(readRepoFile(
  join(process.cwd(), 'docs', 'spec', '01-04-requirements.md'),
  'utf8',
))

const RULING_2026_09_06 =
  'ピンが多すぎてスクロールできなくなったら、人が自分でピンを抜けばよく、その状態が起きうることは前提である'

// Spec: IMPS-782, IMPS-792
describe('FR-098 after CR-363 -- an overflowing band tells nobody', () => {
  it('FR-098 says in as many words that no notification is raised and no row is added to table T-233', () => {
    expect(REQUIREMENTS).toContain(RULING_2026_09_06)
    expect(REQUIREMENTS).toContain('収まらないことを通知しないこと')
    expect(REQUIREMENTS).toContain('表 T-233 に行を足さない')
  })

  it('table T-233 carries no reason that answers to FR-098 (通知は出さない)', () => {
    // Why: the table is the unit under test -- "no notification for this" means
    // no row of table T-233 names FR-098 in its own row.
    const named = specTable('T-233').rows.filter((row) => (row.by['正'] ?? '').includes('FR-098'))
    expect(
      named.map((row) => row.id),
      'table T-233 gained a reason for FR-098, which the ruling of 2026-09-06 forbade',
    ).toEqual([])
  })

  it('FR-098 limits an undrawn pinned task group to the all-required rows of table T-329 and the overflow', () => {
    // Why: latched whole, not paraphrased, so a rewrite that keeps the
    // overflow but drops the table cannot slip past separate substring checks.
    expect(REQUIREMENTS).toContain(
      '`GRS` は、ピン止めしたタスクグループを描かない場合を、`FR-018` の 表 T-329 の種類「すべて要る」の行のどれかが成り立たないときと、' +
        '帯が `Task Group Lanes` に収まらず入りきらないときに限ること',
    )
    expect(REQUIREMENTS).toContain('`GRS` は、ピン止めしたタスクグループを描かない場合を、`FR-018` の 表 T-329 の種類「すべて要る」の行のどれかが成り立たないときと、帯が `Task Group Lanes` に収まらず入りきらないときに限ること')
  })

  it('⛔ the MUST NOT against filling the Task Group Lanes is gone, and its replacement stands', () => {
    expect(
      REQUIREMENTS.includes(
        '帯が `Task Group Lanes` を埋め尽くし、スクロールするタスクグループが 1 つも描けなくなってはならない',
      ),
      'the withdrawn MUST NOT is back in FR-098; CR-363 removed it on 2026-09-06',
    ).toBe(false)
    expect(REQUIREMENTS).toContain(
      '帯が `Task Group Lanes` を埋め尽くし、スクロールするタスクグループが 1 つも描けなくなることは在りうる',
    )
    expect(REQUIREMENTS).toContain('`GRS` は、帯が `Task Group Lanes` を埋め尽くし、スクロールするタスクグループが 1 つも描けなくなることを防ぐ仕掛けを置かないこと。')
  })

  it('⛔ and FR-098 no longer asks the band to scroll', () => {
    // Why: latched here too -- this file's third case depends on the band
    // being cut, which only holds if the scroll MUST stays withdrawn.
    expect(
      REQUIREMENTS.includes('ピン止めしたタスクグループの並びを縦にスクロールできるようにすること'),
      'the withdrawn scroll MUST is back in FR-098',
    ).toBe(false)
  })
})
