// File: codex-uat-d-save-target-after-new-or-handed-replace.contract.test: Regression (UAT before beta, root D): after New or a replace with a handed document, Ctrl+S never overwrites the old file (IMPS-1054..1056, OP-3, FR-060).

import { afterEach, expect, it, vi } from 'vitest'

import { documentOf, FINISH, openedStage, START } from './codex-uat-stage'

afterEach(() => { vi.unstubAllGlobals() })

// Spec: OP-3, FR-060
it('UAT saveload F3: replacing with a handed document asks for a save destination', async () => {
  const stage = await openedStage('B.json')
  const originalText = stage.original.text()
  const answer = await stage.api.importDocument({
    document: documentOf('B', { uid: 20, start: START, finish: FINISH }),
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
