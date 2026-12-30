// File: cr-954-the-page-writes-no-update-time-twice.contract.test: CR-954: SCN-489 and IMPS-2260, a page leaves an older stamp refused after two changes in one second or a clock jump.

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { installAgentApi } from '../../src/adapter/agent-api-endpoint/agent-api-endpoint'
import { jsonFromDocument } from '../../src/adapter/document-codec/document-codec'
import type { Document } from '../../src/entity/document-model/document/document'
import type { Task } from '../../src/entity/document-model/schedule/schedule'
import { documentOf, readJson } from './codex-uat-stage'
import { exportStage, restoreAnimationFrames } from './w3-t3-frame-stage'

const BEFORE = '2026-12-30T09:00:00Z'
const NOW = '2026-12-30T10:00:00Z'
const ONE_LATER = '2026-12-30T10:00:01Z'
const TWO_DAYS_AHEAD = '2027-01-01T10:00:00Z'
const WRITER = 'plan-assistant'
const TASK = 1
const NAME = '基本設計'

type Loose = Record<string, unknown>

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(NOW) })
})

afterEach(() => {
  vi.useRealTimers()
  restoreAnimationFrames()
})

/** @purity pure */
function startingDocument(): Document {
  const base = documentOf('CR-954', { uid: TASK, start: '2027-01-04T08:00:00', finish: '2027-01-08T17:00:00' })
  const task = base.scheduleData.tasks?.[0] as Task
  return readJson(jsonFromDocument({
    ...base,
    documentStamp: { scheduleDataUpdatedAt: BEFORE, documentUpdatedAt: BEFORE, lastEditedBy: { type: 'user' } },
    scheduleData: { ...base.scheduleData, tasks: [{ ...task, name: NAME }] },
  }))
}

/** @purity non-pure */
async function onePageTwoAgents() {
  const stage = exportStage(startingDocument())
  /** @purity non-pure */
  const agent = () =>
    installAgentApi({ ...stage.loop.agentApiSeams(), writerName: WRITER, schemaVersion: BEFORE } as never)
  const first = agent()
  const other = agent()
  await stage.pointAt(3, 3)
  return {
    first,
    other,
    nameHeld: () => stage.loop.document().scheduleData.tasks?.[0]?.name,
    stampHeld: () => stage.loop.document().documentStamp,
    settle: () => stage.pointAt(3, 3),
  }
}

type Page = Awaited<ReturnType<typeof onePageTwoAgents>>
type Api = Page['first']

/** @purity non-pure */
async function rename(page: Page, api: Api, name: string, expectedStamp = api.readStamp()): Promise<Loose> {
  const outcome = api.applyCommands({
    expectedStamp,
    commands: [{ type: 'editTask', taskUid: TASK, set: { name } }],
  } as never) as Loose
  await page.settle()
  return outcome
}

/** @purity non-pure */
async function renameAgain(page: Page): Promise<void> {
  expect((await rename(page, page.other, '基本設計 第2版'))['isAccepted']).toBe(true)
}

/** @purity non-pure */
async function undoThenRename(page: Page): Promise<void> {
  expect(page.other.undoEdit(page.other.readStamp()).isAccepted).toBe(true)
  await page.settle()
  expect(page.nameHeld(), 'premise: the first edit was taken back').toBe(NAME)
  expect((await rename(page, page.other, '基本設計 第2版'))['isAccepted']).toBe(true)
}

// Spec: FR-063, FR-064, AG-2, IMPS-2260
describe('SCN-489 two changes in the same second: a page refuses the write that declares the older stamp', () => {
  it.each([
    ['renames the task once more', renameAgain],
    ['takes the first edit back with undoEdit and renames the task otherwise', undoThenRename],
  ])('SCN-489 the other agent %s -- staleStamp, and its name stays', async (_name, afterTheFirst) => {
    const page = await onePageTwoAgents()
    expect((await rename(page, page.first, '基本設計 第1版'))['isAccepted']).toBe(true)
    const read = structuredClone(page.first.readStamp())

    await afterTheFirst(page)
    const outcome = await rename(page, page.first, '基本設計 上書き', read)

    expect(outcome['isAccepted']).toBe(false)
    expect((outcome['refusal'] as Loose)['reason']).toBe('staleStamp')
    expect(page.nameHeld()).toBe('基本設計 第2版')
    expect(read.documentUpdatedAt).toBe(NOW)
    expect(page.stampHeld()?.documentUpdatedAt).toBe(ONE_LATER)
  })
})

// Spec: FR-063, FR-064, AG-2, IMPS-2260
describe('IMPS-2260 the clock of a page jumps 2 days ahead and back: the first stamp is not written again', () => {
  it.each([
    ['', false],
    [', the first edit taken back before the jump', true],
  ])('IMPS-2260 a write that declares the first stamp is refused as staleStamp%s', async (_name, isUndone) => {
    const page = await onePageTwoAgents()
    expect((await rename(page, page.first, '基本設計 第1版'))['isAccepted']).toBe(true)
    const read = structuredClone(page.first.readStamp())
    if (isUndone) {
      expect(page.other.undoEdit(page.other.readStamp()).isAccepted).toBe(true)
      await page.settle()
    }

    vi.setSystemTime(new Date(TWO_DAYS_AHEAD))
    expect((await rename(page, page.other, '基本設計 第2版'))['isAccepted']).toBe(true)
    expect(page.stampHeld()?.documentUpdatedAt, 'premise: the page reads the jumped clock').toBe(TWO_DAYS_AHEAD)
    vi.setSystemTime(new Date(NOW))
    expect((await rename(page, page.other, '基本設計 第3版'))['isAccepted']).toBe(true)
    const outcome = await rename(page, page.first, '基本設計 上書き', read)

    expect(outcome['isAccepted']).toBe(false)
    expect((outcome['refusal'] as Loose)['reason']).toBe('staleStamp')
    expect(page.nameHeld()).toBe('基本設計 第3版')
    expect(read.documentUpdatedAt).toBe(NOW)
    expect(page.stampHeld()?.documentUpdatedAt).toBe(ONE_LATER)
  })
})
