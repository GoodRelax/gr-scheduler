// File: cr-915-a-notice-carries-the-head-mark-of-table-t-747.contract.test: Contract tests: the head mark of a notification, an Import Report Dialog line and a question, read against table T-747 (CR-915).

import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import {
  confirmationFromSession,
  questionHeadMark,
  reasonHeadMark,
  reasonsHeadMark,
} from '../../src/adapter/screen-renderer/notifications'
import type { Notification } from '../../src/adapter/screen-renderer/screen-renderer'
import { emptyScreenSession } from '../../src/use-case/advance-screen-session/advance-screen-session'
import { headMarkElement, notificationElement } from '../../src/framework/dom-screen-surface/notifications-drawing'
import { descendants, stage, type FakeElement } from '../fixtures/fake-browser'
import { bare, specTable } from './spec-table'

const LANGUAGES = ['ja', 'en'] as const

type Language = (typeof LANGUAGES)[number]

const MANUSCRIPT = JSON.parse(
  readFileSync(join(process.cwd(), 'docs', 'spec', '_source', 'display-words.json'), 'utf8'),
) as { readonly notificationMarks: readonly { readonly specTableRowId: string; readonly name: Readonly<Record<Language, string>> }[] }

const T747 = specTable('T-747')

const T233 = specTable('T-233')

const T234 = specTable('T-234')

// Why: the cell says what the row covers before the em-dash pair and why after it.
const coveredOf = (cell: string): readonly string[] =>
  [...(cell.split(' —— ')[0] ?? '').matchAll(/`([^`]+)`/g)].map((found) => found[1] ?? '')

const MARK_ROWS = T747.rows.map((row) => ({
  id: row.id,
  mark: bare(row.by['印'] ?? ''),
  covered: coveredOf(row.by['印を置くもの'] ?? ''),
  asks: (row.by['印を置くもの'] ?? '').startsWith('表 T-234'),
  names: (row.by['印の名（ja ／ en）'] ?? '').split(' ／ '),
}))

const T681 = specTable('T-681')

// Why: the sentence of IMPS-2104 naming NT-4 and an order is the oracle (specTable drops the `<br>`, so sentences split at the full stop).
const GATHERED_ORDER: readonly string[] = (() => {
  const cell = T681.rows.find((row) => row.id === 'IMPS-2104')?.by['実装仕様'] ?? ''
  const clauses = cell.split('。').filter((clause) => clause.includes('`NT-4`') && clause.includes('の順で'))
  if (clauses.length !== 1) throw new Error(`IMPS-2104 holds ${clauses.length} clause(s) ordering a gathered card`)
  return coveredOf(clauses[0] ?? '').filter((id) => /^NK-\d+$/.test(id))
})()

const MANNER_OF = new Map(T233.rows.map((row) => [row.id, bare(row.by['作法'] ?? '')]))

const expectedRowOf = (reason: string) =>
  MARK_ROWS.find((row) => row.covered.includes(reason) || row.covered.includes(MANNER_OF.get(reason) ?? ''))

const nameOf = (rowId: string, language: Language): string | undefined =>
  MANUSCRIPT.notificationMarks.find((one) => one.specTableRowId === rowId)?.name[language]

// Spec: T-747, NK-1, NK-2, NK-3, NK-4, NK-5, IMPS-2104, IMPS-2105, NT-5
describe('CR-915 -- the head mark of table T-747', () => {
  it('table T-747 is read -> the five rows stand -> each writes one mark and the manuscript names each as the table does', () => {
    expect(MARK_ROWS.map((row) => row.mark).sort()).toEqual(['⚠️', '⛔', '✅', '❓', '🔄'].sort())
    for (const row of MARK_ROWS) {
      for (const language of LANGUAGES) {
        expect(nameOf(row.id, language), `${row.id} ${language}`).toBe(row.names[LANGUAGES.indexOf(language)])
      }
    }
  })

  it('every reason of table T-233 is raised -> its mark is asked for -> it is the topmost row naming the reason or its manner', () => {
    for (const reason of T233.rows.map((row) => row.id)) {
      const expected = expectedRowOf(reason)
      expect(expected, `${reason}: table T-747 gives it no mark`).toBeDefined()
      for (const language of LANGUAGES) {
        const marked = reasonHeadMark(reason, language)
        expect(marked.mark, `${reason} ${language}`).toBe(expected?.mark)
        expect(marked.markName, `${reason} ${language}`).toBe(nameOf(expected?.id ?? '', language))
      }
    }
  })

  it('NT-5: a reason not accepted and a reason accepted with a caution -> both are marked -> the two marks differ', () => {
    const refused = T233.rows.find((row) => bare(row.by['作法'] ?? '') === 'NT-1')?.id ?? ''
    const cautioned = 'RS-20'
    expect(MANNER_OF.get(cautioned), 'premise: RS-20 is told in the manner of NT-5').toBe('NT-5')
    expect(reasonHeadMark(refused, 'ja').mark).not.toBe(reasonHeadMark(cautioned, 'ja').mark)
  })

  it('IMPS-2104: the order of a gathered card is read from the clause naming NT-4 -> it names every row marking a reason once, the questions row aside', () => {
    expect(GATHERED_ORDER.length, 'no duplicate row').toBe(new Set(GATHERED_ORDER).size)
    expect([...GATHERED_ORDER].sort()).toEqual(MARK_ROWS.filter((row) => !row.asks).map((row) => row.id).sort())
  })

  it('IMPS-2104: a card gathering reasons of two different marks (NT-4) -> its mark is asked for -> the mark first in the order of IMPS-2104 stands', () => {
    const reasonOf = (rowId: string): string =>
      T233.rows.map((row) => row.id).find((reason) => expectedRowOf(reason)?.id === rowId) ?? ''
    const markOf = (rowId: string): string | undefined => MARK_ROWS.find((row) => row.id === rowId)?.mark
    const order = GATHERED_ORDER
    for (const [at, first] of order.entries()) {
      for (const later of order.slice(at + 1)) {
        const gathered = [later, first].map((rowId) => ({ reason: reasonOf(rowId), manner: MANNER_OF.get(reasonOf(rowId)) ?? '' }))
        expect(reasonsHeadMark(gathered, 'en').mark, `${later} with ${first}`).toBe(markOf(first))
      }
    }
  })

  it('a question of table T-234 is raised -> the confirmation is built -> it carries the mark of the row on table T-234', () => {
    const asking = MARK_ROWS.filter((row) => row.asks)
    expect(asking.length, 'one row of table T-747 marks the questions').toBe(1)
    const question = T234.rows[0]?.id ?? ''
    const shown = confirmationFromSession(emptyScreenSession, {
      confirmation: { manner: 'NT-7', question, items: [] },
      parentTaskChoice: null,
    } as never)
    expect(shown?.mark).toBe(asking[0]?.mark)
    expect(questionHeadMark('en').markName).toBe(nameOf(asking[0]?.id ?? '', 'en'))
  })

  it('IMPS-2105: a notification is drawn -> the mark stands first -> its name is the tooltip and the accessible name, never printed', () => {
    const host = stage().host
    const marked = reasonHeadMark('RS-20', 'ja')
    const notification: Notification = {
      manner: 'NT-5',
      mannerText: '',
      ...marked,
      text: 'NotificationTextOne',
      nextSteps: [],
      affectedCount: null,
      dismissText: 'OK',
      dismissKey: 'NT-5/RS-20',
      raisedNotifications: [],
    }
    const box = notificationElement(host, notification) as unknown as FakeElement
    const head = descendants(box).find((one) => one.getAttribute('data-head-mark') !== null)
    expect(box.textContent.startsWith(marked.mark), 'the mark stands first').toBe(true)
    expect(head?.textContent).toBe(marked.mark)
    expect(head?.getAttribute('title')).toBe(marked.markName)
    expect(head?.getAttribute('aria-label')).toBe(marked.markName)
    expect(box.textContent).not.toContain(marked.markName)
    const alone = headMarkElement(host, marked) as unknown as FakeElement
    expect(alone.textContent).toBe(marked.mark)
  })
})
