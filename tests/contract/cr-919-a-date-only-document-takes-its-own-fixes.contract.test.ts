// File: cr-919-a-date-only-document-takes-its-own-fixes.contract.test: CR-919: a document that holds date-only texts takes the fixes the app proposes for it (Verifier P-4).

import { describe, expect, it } from 'vitest'

import type { Document } from '../../src/entity/document-model/document/document'
import * as DOCUMENTS from './cr-731-documents'
import { commandsOf, heldOf, planned, proposed, type Loose } from './cr-731-stage'

const DATE_KEYS = ['start', 'finish', 'actualStart', 'actualFinish', 'actualStop', 'plannedResume'] as const
const SECONDS_WRITTEN = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/

const dayOnly = (text: unknown): unknown => (typeof text === 'string' ? text.slice(0, 10) : text)

function dateOnly(document: Document): Document {
  const data = document.scheduleData as unknown as Loose
  const tasks = (data['tasks'] as readonly Loose[]).map((task) => {
    const out: Loose = { ...task }
    for (const key of DATE_KEYS) if (key in out) out[key] = dayOnly(out[key])
    return out
  })
  const project = { ...(data['project'] as Loose), statusDate: dayOnly((data['project'] as Loose)['statusDate']) }
  return { ...document, scheduleData: { ...data, tasks, project } } as unknown as Document
}

const BENCHES = Object.entries(DOCUMENTS).filter((entry): entry is [string, () => Document] => typeof entry[1] === 'function')

// Why: a command may send a held value back as it was (IV-14 refuses only a new text), so only a new date must be seconds-written.
function newDateTextsIn(document: Document, commands: readonly unknown[]): string[] {
  const tasks = document.scheduleData.tasks as unknown as readonly Loose[]
  const texts: string[] = []
  for (const command of commands as readonly Loose[]) {
    const held = tasks.find((task) => task['uid'] === command['taskUid']) ?? {}
    const set = (command['set'] ?? {}) as Loose
    for (const holder of [command, set]) for (const key of [...DATE_KEYS, 'statusDate']) {
      if (typeof holder[key] === 'string' && holder[key] !== held[key]) texts.push(holder[key] as string)
    }
  }
  return texts
}

const reasonsOf = (plan: ReturnType<typeof planned>): unknown[] =>
  plan.ok ? [] : (((plan.refusal as unknown as Loose)['commandRefusals'] ?? []) as readonly Loose[]).map((one) => one['reason'])

describe('the fixes of a date-only document leave in the command form', () => {
  it('premise: the benches propose fixes, and some of them write dates', () => {
    const texts = BENCHES.flatMap(([, make]) => newDateTextsIn(dateOnly(make()), commandsOf(proposed(dateOnly(make())))))
    expect(BENCHES.length).toBeGreaterThan(10)
    expect(texts.length).toBeGreaterThan(5)
  })

  // Spec: IV-14, CM-13, CM-104, IMPS-767
  it.each(BENCHES)('Given %s with every date cut to its day, When the default fixes are issued, Then each new date is seconds-written and none is refused as unusableDate', (_name, make) => {
    const document = dateOnly(make())
    const commands = commandsOf(proposed(document))
    const timed = planned(heldOf(make()), commandsOf(proposed(make())))

    expect(newDateTextsIn(document, commands).filter((text) => !SECONDS_WRITTEN.test(text))).toEqual([])
    expect(reasonsOf(planned(heldOf(document), commands))).not.toContain('unusableDate')
    expect(planned(heldOf(document), commands).ok, 'lands as the timed document does').toBe(timed.ok)
  })

  it.each(BENCHES)('Given %s with every date cut to its day, When each choice of each row is issued alone, Then none is refused as unusableDate', (_name, make) => {
    const document = dateOnly(make())
    const choices = proposed(document).flatMap((row) => ((row as unknown as Loose)['choices'] ?? []) as readonly Loose[])
    for (const choice of choices) {
      const commands = choice['commands'] as readonly never[]
      expect(newDateTextsIn(document, commands).filter((text) => !SECONDS_WRITTEN.test(text)), String(choice['key'])).toEqual([])
      expect(reasonsOf(planned(heldOf(document), commands)), String(choice['key'])).not.toContain('unusableDate')
    }
  })

  it('the fixed parent of ONE_PARENT closes on its child day at the hour the app reads a date-only finish', () => {
    const document = dateOnly(DOCUMENTS.ONE_PARENT())
    const plan = planned(heldOf(document), commandsOf(proposed(document)))
    expect(plan.ok).toBe(true)
    const parent = (plan.ok ? (plan.document.scheduleData.tasks as unknown as readonly Loose[]) : []).find((task) => task['uid'] === 1)
    expect(String(parent?.['finish'])).toMatch(/^2027-05-26T\d{2}:\d{2}:00$/)
  })
})
