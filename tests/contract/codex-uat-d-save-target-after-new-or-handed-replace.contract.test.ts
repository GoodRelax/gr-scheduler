// File: codex-uat-d-save-target-after-new-or-handed-replace.contract.test: Regression (UAT before beta, root D): after New or a replace with a handed document, Ctrl+S never overwrites the old file (IMPS-1054..1056, OP-3, FR-060).

import { afterEach, expect, it, vi } from 'vitest'

import { mspdiText } from './codex-uat-codec-stage'
import { documentOf, FINISH, openedStage, standInFile, START } from './codex-uat-stage'
import { grsJsonFileOf } from '../fixtures/grs-json-file-document'

afterEach(() => { vi.unstubAllGlobals() })

// Spec: OP-3, FR-060
it('UAT saveload F3: replacing with a handed document asks for a save destination', async () => {
  const stage = await openedStage('B.json')
  const originalText = stage.original.text()
  const answer = await stage.api.importDocument({
    document: grsJsonFileOf(documentOf('B', { uid: 20, start: START, finish: FINISH })) as never,
  })
  expect(answer).toMatchObject({ isAccepted: true, pendingQuestion: 'openAsQuestion' })
  await stage.flush()
  await stage.replace()
  expect(stage.loop.document().scheduleData.project?.title).toBe('B')

  await stage.key('S', true)

  expect.soft(stage.savePicker).toHaveBeenCalledTimes(1)
  expect.soft(stage.written).toEqual(['B.json'])
  expect(stage.original.text()).toBe(originalText)
})

// Spec: IMPS-1054, IMPS-1055, IMPS-1056
it('UAT saveload F2: New during a write leaves the next save without an overwrite target', async () => {
  let finishWrite!: () => void
  const pendingWrite = new Promise<void>((resolve) => { finishWrite = resolve })
  const beforeClose = vi.fn(() => pendingWrite)
  const stage = await openedStage('New.json', beforeClose)

  try {
    await stage.key('S', true)
    expect(beforeClose).toHaveBeenCalledTimes(1)
    expect(stage.written).toEqual([])
    await stage.key('N')
    expect(stage.loop.document().scheduleData.tasks ?? []).toHaveLength(0)
  } finally {
    finishWrite()
    await stage.flush()
  }

  expect(stage.written).toEqual(['A.json'])
  expect.soft(stage.last().appHeaderItems).toMatchObject({ openedFileName: null, fileSavedAt: null })
  expect.soft(stage.loop.hasUnsavedEdits()).toBe(false)
  const originalText = stage.original.text()
  const edit = stage.api.applyCommands({
    expectedStamp: stage.api.readStamp(),
    commands: [{ type: 'editProject', set: { title: 'New schedule' } }],
  })
  expect(edit.isAccepted).toBe(true)

  await stage.key('S', true)

  expect.soft(stage.savePicker).toHaveBeenCalledTimes(1)
  expect.soft(stage.written).toEqual(['A.json', 'New.json'])
  expect(stage.original.text()).toBe(originalText)
})

// Spec: WS-1, AT-172, OP-3
it('UAT PR 299 check 8: after an MSPDI replace, a write made with the replaced document stamp is refused', async () => {
  const stage = await openedStage('B.json')
  const staleStamp = stage.api.readStamp()
  const b = standInFile('B.xml', mspdiText('2026-04-08T08:00:00', '2026-04-08T17:00:00', 'PT8H0M0S', ''), [])
  stage.opens.push(b.handle)
  await stage.key('O', true)
  await stage.replace()
  expect(stage.loop.document().scheduleData.sourceFormat).toMatch(/^mspdi/)
  const stale = stage.api.applyCommands({ expectedStamp: staleStamp, commands: [{ type: 'editTask', taskUid: 1, set: { name: 'stale' } }] })
  expect(stale).toMatchObject({ isAccepted: false, refusal: { reason: 'staleStamp' } })
  const fresh = stage.api.applyCommands({ expectedStamp: stage.api.readStamp(), commands: [{ type: 'editTask', taskUid: 1, set: { name: 'fresh' } }] })
  expect(fresh.isAccepted).toBe(true)
})

// Spec: WS-1, AT-172, OP-3
it('UAT PR 299 check 8: an MSPDI replace of an MSPDI document refuses a write read before it', async () => {
  vi.useFakeTimers({ toFake: ['Date'] })
  try {
    vi.setSystemTime(new Date('2026-12-29T01:00:00Z'))
    const stage = await openedStage('B.json')
    const xml = mspdiText('2026-04-08T08:00:00', '2026-04-08T17:00:00', 'PT8H0M0S', '')
    stage.opens.push(standInFile('A.xml', xml, []).handle)
    await stage.key('O', true)
    await stage.replace()
    const staleStamp = stage.api.readStamp()
    vi.setSystemTime(new Date('2026-12-29T01:00:05Z'))
    stage.opens.push(standInFile('B.xml', xml, []).handle)
    await stage.key('O', true)
    await stage.replace()
    expect(stage.loop.document().documentStamp).toEqual({
      scheduleDataUpdatedAt: '2026-12-29T01:00:05Z', documentUpdatedAt: '2026-12-29T01:00:05Z', lastEditedBy: { type: 'user' },
    })
    const stale = stage.api.applyCommands({ expectedStamp: staleStamp, commands: [{ type: 'editTask', taskUid: 1, set: { name: 'stale' } }] })
    expect(stale).toMatchObject({ isAccepted: false, refusal: { reason: 'staleStamp' } })
  } finally {
    vi.useRealTimers()
  }
})

// Spec: WS-1, AT-172
it('UAT PR 299 check 8: two MSPDI replaces in the same second still refuse a write read before the second', async () => {
  vi.useFakeTimers({ toFake: ['Date'] })
  try {
    vi.setSystemTime(new Date('2026-12-29T02:00:00Z'))
    const stage = await openedStage('B.json')
    const xml = mspdiText('2026-04-08T08:00:00', '2026-04-08T17:00:00', 'PT8H0M0S', '')
    stage.opens.push(standInFile('A.xml', xml, []).handle)
    await stage.key('O', true)
    await stage.replace()
    const staleStamp = stage.api.readStamp()
    stage.opens.push(standInFile('B.xml', xml, []).handle)
    await stage.key('O', true)
    await stage.replace()
    expect(stage.loop.document().documentStamp?.documentUpdatedAt).toBe('2026-12-29T02:00:01Z')
    const stale = stage.api.applyCommands({ expectedStamp: staleStamp, commands: [{ type: 'editTask', taskUid: 1, set: { name: 'stale' } }] })
    expect(stale).toMatchObject({ isAccepted: false, refusal: { reason: 'staleStamp' } })
  } finally {
    vi.useRealTimers()
  }
})
