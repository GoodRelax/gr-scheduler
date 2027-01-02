// File: t-681-the-manner-of-telling-a-person.test: Table T-681 (FR-076): the fallback rows, the rows that share words, and the questions a deletion raises, read from docs/spec only.

import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { afterEach, describe, expect, it } from 'vitest'

import { installAgentApi } from '../../src/adapter/agent-api-endpoint/agent-api-endpoint'
import { confirmationFromSession, reasonSurfaceWords } from '../../src/adapter/screen-renderer/notifications'
import type { ScreenPart } from '../../src/adapter/screen-renderer/screen-renderer'
import { emptyScreenSession } from '../../src/use-case/advance-screen-session/advance-screen-session'
import { keyOf, pointerOf, shell, taskGroupDocument, taskOf, TEMPLATE, type ShellBench } from './cr-541-stage'

const benches: ShellBench[] = []
afterEach(() => {
  for (const one of benches.splice(0)) one.restore()
})

const SOURCE = join(process.cwd(), 'docs', 'spec', '_source')
type Word = { ja: string; en: string }
const WORDS = JSON.parse(readFileSync(join(SOURCE, 'display-words.json'), 'utf8')) as {
  reasons: { specTableRowId: string; text: Word; nextStep: Word }[]
  questions: { specTableRowId: string; text: Word }[]
}
const NOTIFICATIONS = JSON.parse(readFileSync(join(SOURCE, 'notification-reasons.json'), 'utf8')) as {
  reasons: { id: string; wordsOf?: string }[]
  questions: { id: string }[]
}
const reasonWords = (row: string) => WORDS.reasons.find((one) => one.specTableRowId === row)
const LANGUAGES = ['ja', 'en'] as const
// Why: no row of T-233 or T-234 carries these ids; built at run time so check 44 does not count them.
const UNLISTED_REASON = ['RS', '999'].join('-')
const UNLISTED_QUESTION = ['QN', '999'].join('-')

describe('T-681 -- a reason or a question with no row', () => {
  // Spec: IMPS-1126
  it('IMPS-1126: a reason table T-233 has no row for is told in the words of RS-15', () => {
    const fallback = reasonWords('RS-15')
    expect(fallback, 'premise: the dictionary holds RS-15').toBeDefined()
    for (const language of LANGUAGES) {
      const told = reasonSurfaceWords(UNLISTED_REASON, language)
      expect(told.text, language).toBe(fallback?.text[language])
      expect(told.nextStep, language).toBe(fallback?.nextStep[language])
    }
  })

  // Spec: IMPS-1136
  it('IMPS-1136: a question table T-234 has no row for shows QN-8, and a deletion asks only T-234 rows', () => {
    const fallback = WORDS.questions.find((one) => one.specTableRowId === 'QN-8')
    expect(fallback, 'premise: the dictionary holds QN-8').toBeDefined()
    const shown = confirmationFromSession(emptyScreenSession, {
      confirmation: { manner: 'NT-7', question: UNLISTED_QUESTION, items: [] },
      parentTaskChoice: null,
    } as never)
    expect(Object.values(fallback?.text ?? {}), 'QN-8 in the session language').toContain(shown?.text)

    const built = shell(taskGroupDocument([{ id: 'g1', parentId: null }, { id: 'g2', parentId: null }], {}, {
      tasks: [taskOf(1, { grs: { taskGroupId: 'g1' } }), taskOf(2, { parentTaskUid: 1, grs: { taskGroupId: 'g2' } })],
    }))
    benches.push(built)
    const asked: string[] = []
    const ask = (part: ScreenPart): void => {
      built.aim(part)
      built.click(80, 120)
      built.aim(null)
      asked.push(String(built.last().confirmation?.question))
      built.send(keyOf('N'))
    }
    const panel = (entry: string, taskGroupId: string | null): ScreenPart =>
      ({ part: 'Task Group Panel', entry, format: null, taskGroupId, resourceUid: null, dividerPanel: null, notificationDismissKey: null }) as ScreenPart
    ask(panel('IC-82', 'g1'))
    ask(panel('IC-106', null))
    built.send(keyOf('A', { isCtrlPressed: true }))
    built.send(keyOf('Delete'))
    asked.push(String(built.last().confirmation?.question))
    const rows = new Set(NOTIFICATIONS.questions.map((one) => one.id))
    expect(asked.length, 'premise').toBe(3)
    for (const one of asked) expect(rows.has(one), one).toBe(true)
  })
})

describe('T-681 -- a row that shares another row\'s words', () => {
  // Spec: IMPS-1127
  it('IMPS-1127: the dictionary holds no entry for a sharing row, the screen prints the shared words, and the Agent API names the sharing case itself', () => {
    const sharing = NOTIFICATIONS.reasons.filter((one) => one.wordsOf !== undefined)
    expect(sharing.length, 'premise: T-233 has sharing rows').toBeGreaterThan(0)
    for (const row of sharing) {
      expect(reasonWords(row.id), `${row.id} has no entry of its own`).toBeUndefined()
      for (const language of LANGUAGES) expect(reasonSurfaceWords(row.id, language).text, row.id).toBe(reasonWords(row.wordsOf ?? '')?.text[language])
    }
    // Why: RS-7 shares the words of RS-6 (staleStamp in AV-4); a drag in flight is the RS-7 case.
    const built = shell(taskGroupDocument([{ id: 'g1', parentId: null }], {}, { tasks: [taskOf(1, { grs: { taskGroupId: 'g1' } })] }))
    benches.push(built)
    const api = installAgentApi({ ...built.loop.agentApiSeams(), writerName: 't-681', schemaVersion: TEMPLATE.grsJsonVersion } as never)
    const points = (built.loop.current()?.geometry.tasks[0] as unknown as { plan: { points: { x: number; y: number }[] } }).plan.points
    const at = { x: (Math.min(...points.map((one) => one.x)) + Math.max(...points.map((one) => one.x))) / 2, y: (Math.min(...points.map((one) => one.y)) + Math.max(...points.map((one) => one.y))) / 2 }
    built.send(pointerOf('down', at.x, at.y))
    built.send(pointerOf('move', at.x + 10, at.y))
    const refused = api.applyCommands({ expectedStamp: api.readStamp(), commands: [{ type: 'editTask', taskUid: 1, set: { name: 'Integration test' } }] } as never) as {
      isAccepted: boolean
      refusal?: { reason: string }
    }
    expect(refused.isAccepted, 'premise: a drag is in flight').toBe(false)
    expect(refused.refusal?.reason, 'RS-7 itself, not the RS-6 whose words it shares').toBe('dragInProgress')
  })
})
