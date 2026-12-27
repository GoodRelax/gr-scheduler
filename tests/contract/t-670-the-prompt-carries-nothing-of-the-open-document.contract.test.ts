// File: t-670-the-prompt-carries-nothing-of-the-open-document.contract.test: T-670 spec-only case: IC-115 copies the prompt only; nothing of the open document reaches the clipboard

import { describe, expect, it } from 'vitest'

import { FINISH_OF, START_OF, documentOf } from './cr-731-stage'
import { windowStage } from './cr-731-window-stage'

async function copiedOver(taskName: string, statusDate: string | null): Promise<string> {
  const stage = await windowStage(
    documentOf([{ uid: 7, name: taskName, start: START_OF('2027-05-10'), finish: FINISH_OF('2027-05-12') }], { statusDate }),
  )
  await stage.press('IC-115')
  expect(stage.copied, 'premise: IC-115 put one thing on the clipboard').toHaveLength(1)
  return JSON.stringify(stage.copied[0])
}

describe('IMPS-1077 -- GRS has no path that copies the open document for an AI', () => {
  // Spec: IMPS-1077
  it('the copied prompt names no task of the open document, and is the same over two different documents', async () => {
    const first = await copiedOver('Zebra quartz marker', null)
    const second = await copiedOver('Walnut ember marker', '2027-05-11T17:00:00')
    expect(first).not.toContain('Zebra quartz marker')
    expect(second).not.toContain('Walnut ember marker')
    expect(second).toBe(first)
  })
})
