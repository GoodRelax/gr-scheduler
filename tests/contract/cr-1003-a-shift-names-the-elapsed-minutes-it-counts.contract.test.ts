// File: cr-1003-a-shift-names-the-elapsed-minutes-it-counts.contract.test: CR-1003 cut F: SCN-1021, the two amounts that count nights and holidays are named elapsed, and the former names are refused as any unknown name is.

import { afterEach, describe, expect, it } from 'vitest'

import { installAgentApi } from '../../src/adapter/agent-api-endpoint/agent-api-endpoint'
import type { Document } from '../../src/entity/document-model/document/document'
import toolDescriptions from '../../src/adapter/mcp-tool-translator/mcp-tool-descriptions.json'
import { documentOf } from './codex-uat-stage'
import { exportStage, restoreAnimationFrames } from './w3-t3-frame-stage'

afterEach(restoreAnimationFrames)

type Loose = Record<string, unknown>

const DESIGN = 1
const SCHEMA_VERSION = '2026-01-01T00:00:00Z'
const ONE_DAY = 1440
const THURSDAY = { start: '2027-05-20T09:00:00', finish: '2027-05-20T17:00:00' }
const FRIDAY = { start: '2027-05-21T09:00:00', finish: '2027-05-21T17:00:00' }
const SATURDAY = { start: '2027-05-22T09:00:00', finish: '2027-05-22T17:00:00' }

async function pageOf(document: Document) {
  const stage = exportStage(document)
  const api = installAgentApi({ ...stage.loop.agentApiSeams(), writerName: 'cr-1003 cut F', schemaVersion: SCHEMA_VERSION } as never)
  await stage.pointAt(3, 3)
  return {
    document: () => stage.loop.document(),
    plans: () => (stage.loop.document().scheduleData.tasks ?? []).map(({ start, finish }) => ({ start, finish })),
    send: async (command: Loose): Promise<Loose> => {
      const outcome = api.applyCommands({ expectedStamp: api.readStamp(), commands: [command] } as never) as Loose
      await stage.pointAt(3, 3)
      return outcome
    },
  }
}

const design = (plan = THURSDAY): Document => documentOf('CR-1003', { uid: DESIGN, ...plan })

// Spec: CM-98, FR-157, FR-385
describe('SCN-1021 shiftScheduleByElapsedMinutes counts nights and holidays', () => {
  it.each([
    ['a night', THURSDAY, FRIDAY],
    ['a night into a holiday', FRIDAY, SATURDAY],
  ])('Given a task, When 1440 crosses %s, Then the task starts at the same time on the next day', async (_what, from, to) => {
    const page = await pageOf(design(from))
    expect(await page.send({ type: 'shiftScheduleByElapsedMinutes', elapsedMinutes: ONE_DAY })).toMatchObject({ isAccepted: true })
    expect(page.plans()).toEqual([to])
  })
})

// Spec: CM-8, CY-5
it('pasteTasks moves the copy by shiftElapsedMinutes, across a night', async () => {
  const page = await pageOf(design())
  const placement = { shiftElapsedMinutes: ONE_DAY, taskGroupIdBySourceTaskUid: {} }
  expect(await page.send({ type: 'pasteTasks', sourceTaskUids: [DESIGN], placement })).toMatchObject({ isAccepted: true })
  expect(page.plans()).toEqual([THURSDAY, FRIDAY])
})

// Spec: AG-9a, AV-4, CM-98, CM-8
describe('a former name is refused as an unknown name is', () => {
  const paste = (placement: Loose): Loose => ({ type: 'pasteTasks', sourceTaskUids: [DESIGN], placement: { taskGroupIdBySourceTaskUid: {}, ...placement } })
  it.each<[string, Loose, Loose]>([
    ['the former command', { type: 'shiftScheduleByMinutes', minutes: 480 }, { type: 'noSuchCommand', minutes: 480 }],
    ['the former value of the shift', { type: 'shiftScheduleByElapsedMinutes', minutes: 480 }, { type: 'shiftScheduleByElapsedMinutes', noSuchValue: 480 }],
    ['the former value of the paste', paste({ shiftMinutes: 480 }), paste({ noSuchValue: 480 })],
    [
      'the former value beside the new one',
      { type: 'shiftScheduleByElapsedMinutes', elapsedMinutes: 480, minutes: 480 },
      { type: 'shiftScheduleByElapsedMinutes', elapsedMinutes: 480, noSuchValue: 480 },
    ],
  ])('Given %s, Then the refusal is the one of an unknown name and the document stays', async (_what, former, unknown) => {
    const page = await pageOf(design())
    const before = JSON.stringify(page.document())
    const outcome = await page.send(former)
    expect(outcome).toMatchObject({ isAccepted: false, refusal: { reason: 'malformedRequest' } })
    expect(JSON.stringify(page.document())).toBe(before)
    const spelledAsUnknown = (answer: Loose): string =>
      JSON.stringify(answer['refusal']).replaceAll(/noSuchCommand|shiftScheduleByMinutes/g, '<kind>').replaceAll(/noSuchValue|shiftMinutes|\bminutes\b/g, '<value>')
    expect(spelledAsUnknown(outcome)).toBe(spelledAsUnknown(await page.send(unknown)))
  })
})

// Spec: AM-7, AG-12
it('the texts an AI reads carry the new names and none of the former ones', () => {
  const told = JSON.stringify(toolDescriptions)
  expect(told).toContain('shiftScheduleByElapsedMinutes: Shifts all schedule date-times at once by `elapsedMinutes`')
  expect(told).not.toMatch(/shiftScheduleByMinutes|shiftMinutes/)
})
