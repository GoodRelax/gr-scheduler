// File: cr-1003-hm-13-a-move-that-leaves-the-parent-of-a-restricted-task-tells-it.contract.test: a moved task group whose restricted task would have taken another parent is told on one card that stays; a move that changes nothing, an undo, a redo and a paste tell nothing (HM-13, RS-150, NT-3, NT-5).

import { afterEach, describe, expect, it } from 'vitest'

import { installAgentApi } from '../../src/adapter/agent-api-endpoint/agent-api-endpoint'
import type { Document } from '../../src/entity/document-model/document/document'
import { shell as benchShell, taskGroupDocument, type TaskGroupSeed } from '../unit/cr-541-stage'
import { WORDS } from './cr-731-stage'
import { key, shell, type Shell } from './cr-772-shell-stage'
import { dragUnder } from './cr-774-stage'

const realRaf = (globalThis as { requestAnimationFrame?: unknown }).requestAnimationFrame
afterEach(() => {
  if (realRaf === undefined) delete (globalThis as { requestAnimationFrame?: unknown }).requestAnimationFrame
  else (globalThis as { requestAnimationFrame?: unknown }).requestAnimationFrame = realRaf
})

type Language = 'ja' | 'en'

// Why: each row is one task group; `task` is the task it carries and stands for, `standsFor` a task of another row, and a restricted row has allowedEditorIds.
interface Row {
  readonly id: string
  readonly under?: string
  readonly task?: { readonly uid: number; readonly name: string; readonly parentUid?: number }
  readonly standsFor?: number
  readonly isRestricted?: boolean
}

const ROBOT_UID = 1
const AREA_UID = 2

const PLAN: readonly Row[] = [
  { id: 'robot', task: { uid: ROBOT_UID, name: 'Whole Robot' } },
  { id: 'area', under: 'robot', isRestricted: true, task: { uid: AREA_UID, name: 'Develop area monitoring', parentUid: ROBOT_UID } },
  { id: 'folder', under: 'robot' },
  { id: 'features', task: { uid: 3, name: 'Plan related functions' } },
  { id: 'camera', task: { uid: 4, name: 'Calibrate the camera', parentUid: AREA_UID } },
  { id: 'voice', isRestricted: true, task: { uid: 5, name: 'Develop speech recognition', parentUid: ROBOT_UID } },
  { id: 'team' },
  { id: 'badge', under: 'team', isRestricted: true, task: { uid: 6, name: 'Print the badges', parentUid: ROBOT_UID } },
  { id: 'loose', isRestricted: true, task: { uid: 7, name: 'Rent a hall' } },
]

const DEEP: readonly Row[] = [
  { id: 'top', task: { uid: 11, name: 'Top' } },
  { id: 'mid', under: 'top', task: { uid: 12, name: 'Mid', parentUid: 11 } },
  { id: 'low', under: 'mid', task: { uid: 13, name: 'Low', parentUid: 12 } },
  { id: 'area', isRestricted: true, task: { uid: 21, name: 'Develop area monitoring' } },
  { id: 'camera', under: 'area', isRestricted: true, task: { uid: 22, name: 'Camera', parentUid: 21 } },
  { id: 'lens', under: 'camera', isRestricted: true, task: { uid: 23, name: 'Lens', parentUid: 22 } },
]

function documentOf(rows: readonly Row[], nameOf: (row: Row) => string = (row) => `group ${row.id}`): Document {
  const seeds: TaskGroupSeed[] = rows.map((row) => ({ id: row.id, parentId: row.under ?? null, showMode: 'shown' }))
  const built = taskGroupDocument(seeds)
  const { tasks, taskGroups } = built['scheduleData']
  built['scheduleData'].tasks = rows.flatMap((row, at) => (row.task === undefined ? [] : [{
    ...tasks[at], uid: row.task.uid, name: row.task.name, ...(row.task.parentUid === undefined ? {} : { parentTaskUid: row.task.parentUid }),
  }]))
  built['scheduleData'].taskGroups = rows.map((row, at) => ({
    ...taskGroups[at], name: nameOf(row),
    ...(row.task === undefined ? {} : { representativeTaskUid: row.task.uid }),
    ...(row.standsFor === undefined ? {} : { representativeTaskUid: row.standsFor }),
    ...(row.isRestricted === true ? { allowedEditorIds: ['taro@example.com'] } : {}),
  }))
  return built as unknown as Document
}

const RS_150 = (WORDS['reasons'] as readonly Record<string, any>[]).find((one) => one['specTableRowId'] === 'RS-150') ?? {}
const wordOf = (cell: string, slots: Readonly<Record<string, string>>, language: Language = 'ja'): string =>
  String(RS_150[cell]?.[language]).replace(/\{(\w+)\}/g, (_whole, slot: string) => slots[slot] ?? `no value for ${slot}`)

const AREA_SLOTS = { taskGroupName: 'group area', taskName: 'Develop area monitoring', parentTaskName: 'Whole Robot' }
const cardsOf = (built: Pick<Shell, 'lastView'>) =>
  built.lastView().notifications.filter((one) => one.raisedNotifications.some((raised) => raised.reason === 'RS-150'))
const tellingsOf = (built: Pick<Shell, 'lastView'>) => cardsOf(built).map((one) => [one.text, ...one.nextSteps])
const parentUidOf = (built: Pick<Shell, 'loop'>, uid: number) => built.loop.document().scheduleData.tasks!.find((one) => one.uid === uid)!.parentTaskUid
const groupParentOf = (built: Pick<Shell, 'loop'>, id: string) => built.loop.document().scheduleData.taskGroups!.find((one) => one.id === id)!.parentTaskGroupId
const apiOf = (built: Pick<Shell, 'loop'>) =>
  installAgentApi({ ...built.loop.agentApiSeams(), writerName: 'test agent', schemaVersion: '2026-01-01T00:00:00Z' } as never)
const moveOf = (taskGroupId: string, parentTaskGroupId?: string) =>
  ({ type: 'moveTaskGroup', taskGroupId, siblingIndex: 0, ...(parentTaskGroupId === undefined ? {} : { parentTaskGroupId }) }) as const

// Spec: HM-13, RS-150, NT-5, NT-8
describe('SCN-1011: a move that would have changed the parent of a restricted task is told on one card', () => {
  it.each<[string, string, number, string | undefined]>([
    ['under a task group that stands for another task', 'features', 0, 'features'],
    ['to the top level', 'camera', -1, undefined],
    ['under the task group of its own child task', 'camera', 0, 'camera'],
  ])('HM-13: a person moves it %s', (_where, above, steps, landsUnder) => {
    const built = shell(documentOf(PLAN))
    dragUnder(built, 'area', above, steps)
    expect(groupParentOf(built, 'area')).toBe(landsUnder)
    expect(parentUidOf(built, AREA_UID)).toBe(ROBOT_UID)
    expect(tellingsOf(built)).toEqual([[wordOf('text', AREA_SLOTS), wordOf('nextStep', AREA_SLOTS)]])
  })

  it('HM-13: an agent moves it, and the answer names no telling', () => {
    const built = shell(documentOf(PLAN), 'en')
    const api = apiOf(built)
    const plain = api.applyCommands({ expectedStamp: api.readStamp(), commands: [moveOf('camera', 'folder')] })
    expect(cardsOf(built)).toEqual([])
    const answer = api.applyCommands({ expectedStamp: api.readStamp(), commands: [moveOf('area', 'features')] })
    built.move(1, 1)
    expect(answer.isAccepted).toBe(true)
    expect(Object.keys(answer).sort()).toEqual(Object.keys(plain).sort())
    expect(parentUidOf(built, AREA_UID)).toBe(ROBOT_UID)
    expect(tellingsOf(built)).toEqual([[wordOf('text', AREA_SLOTS, 'en'), wordOf('nextStep', AREA_SLOTS, 'en')]])
  })

  it.each(['Enter', 'Esc'])('NT-5: the warning card draws no count, and stays until %s', (dismissing) => {
    const built = shell(documentOf(PLAN))
    dragUnder(built, 'area', 'features', 0)
    built.move(5, 5)
    expect(cardsOf(built)).toMatchObject([{ manner: 'NT-5', mark: '\u26a0\ufe0f', affectedCount: null }])
    built.send(key(dismissing))
    expect(cardsOf(built)).toEqual([])
  })

  it('NT-8: the button of the card takes it away', () => {
    const bench = benchShell(documentOf(PLAN) as never)
    try {
      const api = apiOf(bench)
      api.applyCommands({ expectedStamp: api.readStamp(), commands: [moveOf('area', 'features')] })
      bench.click(1, 1)
      const built = { lastView: bench.last }
      const dismissKey = cardsOf(built)[0]?.dismissKey
      expect(dismissKey).toBeDefined()
      bench.aim({ part: 'Notification', entry: null, format: null, taskGroupId: null, resourceUid: null, dividerPanel: null, notificationDismissKey: dismissKey } as never)
      bench.click(1, 1)
      expect(cardsOf(built)).toEqual([])
    } finally {
      bench.restore()
    }
  })

  it('RS-150: a task without a parent is told with the words for no parent', () => {
    const built = shell(documentOf(PLAN))
    dragUnder(built, 'loose', 'features', 1)
    const slots = { taskGroupName: 'group loose', taskName: 'Rent a hall' }
    expect(groupParentOf(built, 'loose')).toBe('features')
    expect(tellingsOf(built)).toEqual([[wordOf('textWithoutParent', slots), wordOf('nextStepWithoutParent', slots)]])
  })

  it('RS-150: names that hold braces or nothing are shown as SQ-1 says', () => {
    const rows = PLAN.map((row) => (row.task?.uid === AREA_UID ? { ...row, task: { ...row.task, name: '{parentTaskName}' } } : row))
    const built = shell(documentOf(rows, () => ''))
    dragUnder(built, 'area', 'features', 0)
    const noName = String((WORDS['searchWindow'] as readonly Record<string, any>[]).find((one) => one['part'] === 'noName')?.['text'].ja)
    expect(cardsOf(built)[0]?.text).toBe(wordOf('text', { taskGroupName: noName, taskName: '{parentTaskName}', parentTaskName: 'Whole Robot' }))
  })

  it('HM-13: an open task group that stands for a task carried by a restricted one is told as well', () => {
    const document = documentOf([...PLAN, { id: 'alias' }])
    const aliased = { ...document, scheduleData: { ...document.scheduleData,
      taskGroups: document.scheduleData.taskGroups!.map((one) => (one.id === 'alias' ? { ...one, representativeTaskUid: AREA_UID } : one)) } }
    const built = shell(aliased)
    dragUnder(built, 'alias', 'features', 1)
    expect(groupParentOf(built, 'alias')).toBe('features')
    expect(parentUidOf(built, AREA_UID)).toBe(ROBOT_UID)
    expect(tellingsOf(built)[0]?.[0]).toBe(wordOf('text', { ...AREA_SLOTS, taskGroupName: 'group alias' }))
  })
})

// Spec: HM-13, HM-8, FR-031
describe('SCN-1012: an operation that changes no parent tells nothing', () => {
  it.each<[string, string, string, number, string | undefined]>([
    ['the same parent, another place', 'area', 'folder', 0, 'robot'],
    ['a task group without a task, under the same parent task', 'area', 'folder', 1, 'folder'],
    ['an open task group that holds a restricted one', 'team', 'features', 1, 'features'],
    ['an open task group that stands for an open task', 'camera', 'features', 1, 'features'],
  ])('HM-13: a move to %s', (_what, held, above, steps, landsUnder) => {
    const built = shell(documentOf(PLAN))
    const before = built.loop.document()
    dragUnder(built, held, above, steps)
    expect(built.loop.document()).not.toBe(before)
    expect(groupParentOf(built, held)).toBe(landsUnder)
    expect(cardsOf(built)).toEqual([])
  })

  it('HM-13: an undo and a redo raise no new card, and a card that stands is left as it is', () => {
    const built = shell(documentOf(PLAN))
    dragUnder(built, 'area', 'features', 0)
    const told = tellingsOf(built)
    built.send(key('Z', { isCtrlPressed: true }))
    expect(groupParentOf(built, 'area')).toBe('robot')
    expect(tellingsOf(built)).toEqual(told)
    built.send(key('Enter'))
    built.send(key('Y', { isCtrlPressed: true }))
    expect(groupParentOf(built, 'area')).toBe('features')
    built.send(key('Z', { isCtrlPressed: true }))
    expect(cardsOf(built)).toEqual([])
  })

  it('HM-13: a move back to where the parent task is the same raises no card', () => {
    const built = shell(documentOf(PLAN))
    dragUnder(built, 'area', 'features', 0)
    built.send(key('Enter'))
    dragUnder(built, 'area', 'robot', 0)
    expect(groupParentOf(built, 'area')).toBe('robot')
    expect(cardsOf(built)).toEqual([])
  })

  it('HM-8: a reorder under a parent that already differs from the parent task tells nothing', () => {
    const built = shell(documentOf([...PLAN, { id: 'sister', under: 'features' }]))
    dragUnder(built, 'area', 'features', 0)
    built.send(key('Enter'))
    dragUnder(built, 'area', 'sister', 0)
    const placeOf = (id: string) => built.loop.document().scheduleData.taskGroups!.find((one) => one.id === id)!.siblingIndex ?? 0
    expect(groupParentOf(built, 'area')).toBe('features')
    expect(placeOf('area')).toBeGreaterThan(placeOf('sister'))
    expect(cardsOf(built)).toEqual([])
  })

  it('HM-13: a batch that moves it away and back tells nothing', () => {
    const built = shell(documentOf(PLAN))
    const api = apiOf(built)
    expect(api.applyCommands({ expectedStamp: api.readStamp(), commands: [moveOf('area', 'features'), moveOf('area', 'robot')] }).isAccepted).toBe(true)
    built.move(1, 1)
    expect(cardsOf(built)).toEqual([])
  })

  it.each<[string, readonly ReturnType<typeof moveOf>[]]>([
    ['under the same parent', [moveOf('alias', 'features'), moveOf('area', 'folder')]],
    ['away and back', [moveOf('alias', 'features'), moveOf('area', 'features'), moveOf('area', 'robot')]],
  ])('HM-13: a batch tells the move of one task group, and another one of the same task moved %s does not take it back', (_where, commands) => {
    const built = shell(documentOf([...PLAN, { id: 'alias', standsFor: AREA_UID }]))
    const api = apiOf(built)
    expect(api.applyCommands({ expectedStamp: api.readStamp(), commands }).isAccepted).toBe(true)
    built.move(1, 1)
    const slots = { ...AREA_SLOTS, taskGroupName: 'group alias' }
    expect(tellingsOf(built)).toEqual([[wordOf('text', slots), wordOf('nextStep', slots)]])
  })

  it('HM-13: two task groups of the same task moved in one batch count as one task', () => {
    const built = shell(documentOf([...PLAN, { id: 'alias', standsFor: AREA_UID }]))
    const api = apiOf(built)
    api.applyCommands({ expectedStamp: api.readStamp(), commands: [moveOf('alias', 'features'), moveOf('area', 'features')] })
    built.move(1, 1)
    expect(tellingsOf(built)).toEqual([[wordOf('text', AREA_SLOTS), wordOf('nextStep', AREA_SLOTS)]])
  })

  it('HM-13: a refused batch tells nothing', () => {
    const built = shell(documentOf(PLAN))
    const api = apiOf(built)
    expect(api.applyCommands({ expectedStamp: api.readStamp(), commands: [moveOf('area', 'features'), moveOf('no such group')] }).isAccepted).toBe(false)
    built.move(1, 1)
    expect(cardsOf(built)).toEqual([])
  })

  it('HM-13: a person copies it and pastes it under another task group', () => {
    const bench = benchShell(documentOf(PLAN) as never)
    try {
      bench.press('Task Group Panel', null, 'area')
      bench.send(key('C', { isCtrlPressed: true }))
      bench.press('Task Group Panel', null, 'features')
      bench.send(key('V', { isCtrlPressed: true }))
      expect(bench.groups().filter((one) => one.parentTaskGroupId === 'features').map((one) => one.name)).toEqual(['group area'])
      expect(cardsOf({ lastView: bench.last })).toEqual([])
    } finally {
      bench.restore()
    }
  })
})

// Spec: HM-13, RS-150, NT-3
describe('SCN-1013: moves while the card stands are gathered on the one card', () => {
  const VOICE = { taskName: 'Develop speech recognition' }

  it('RS-150: another task makes it one more, the same task again keeps the number, and a third makes it 2 more', () => {
    const built = shell(documentOf(PLAN))
    dragUnder(built, 'area', 'features', 0)
    dragUnder(built, 'voice', 'features', 1)
    const oneMore = [[wordOf('textOneMore', VOICE), wordOf('nextStepMore', VOICE)]]
    expect(tellingsOf(built)).toEqual(oneMore)
    dragUnder(built, 'voice', 'camera', 0)
    expect(groupParentOf(built, 'voice')).toBe('camera')
    expect(tellingsOf(built)).toEqual(oneMore)
    dragUnder(built, 'loose', 'features', 1)
    const more = { taskName: 'Rent a hall', count: '2' }
    expect(tellingsOf(built)).toEqual([[wordOf('textMore', more), wordOf('nextStepMore', more)]])
  })

  it('RS-150: once the card is dismissed, the next move is counted from one', () => {
    const built = shell(documentOf(PLAN))
    dragUnder(built, 'area', 'features', 0)
    built.send(key('Enter'))
    dragUnder(built, 'voice', 'features', 1)
    const slots = { ...VOICE, taskGroupName: 'group voice', parentTaskName: 'Whole Robot' }
    expect(tellingsOf(built)).toEqual([[wordOf('text', slots), wordOf('nextStep', slots)]])
  })

  it('RS-150: a card that stands from a replaced document adds no number to the next one', () => {
    const built = shell(documentOf(PLAN))
    dragUnder(built, 'area', 'features', 0)
    built.loop.holdDocument({ row: 'RD-6', document: documentOf(PLAN) })
    built.move(1, 1)
    dragUnder(built, 'voice', 'features', 1)
    const slots = { ...VOICE, taskGroupName: 'group voice', parentTaskName: 'Whole Robot' }
    expect(tellingsOf(built).map(([text]) => text)).toEqual([wordOf('text', slots)])
  })

  it.each<Language>(['ja', 'en'])('HM-13: two tasks in one batch of an agent are on one card (%s)', (language) => {
    const built = shell(documentOf(PLAN), language)
    const api = apiOf(built)
    api.applyCommands({ expectedStamp: api.readStamp(), commands: [moveOf('voice', 'features'), moveOf('area', 'features')] })
    built.move(1, 1)
    expect(tellingsOf(built)).toEqual([[wordOf('textOneMore', AREA_SLOTS, language), wordOf('nextStepMore', AREA_SLOTS, language)]])
  })
})

// Spec: HM-13, HF-15, QN-16
describe('SCN-1014: a move that lifts the too-deep task groups tells every task it concerns on one card', () => {
  it('QN-16: No moves nothing and tells nothing', () => {
    const built = shell(documentOf(DEEP))
    const before = built.loop.document()
    dragUnder(built, 'area', 'low', 3)
    built.send(key('N'))
    expect(built.loop.document()).toBe(before)
    expect(cardsOf(built)).toEqual([])
  })

  it('HM-13: two of the three tasks are told after Yes', () => {
    const built = shell(documentOf(DEEP))
    dragUnder(built, 'area', 'low', 3)
    expect(built.lastView().confirmation?.question).toBe('QN-16')
    expect(cardsOf(built)).toEqual([])
    built.send(key('Y'))
    expect(['area', 'camera', 'lens'].map((id) => groupParentOf(built, id))).toEqual(['low', 'area', 'area'])
    expect([21, 22, 23].map((uid) => parentUidOf(built, uid))).toEqual([undefined, 21, 22])
    const slots = { taskName: 'Develop area monitoring' }
    expect(tellingsOf(built)).toEqual([[wordOf('textOneMore', slots), wordOf('nextStepMore', slots)]])
  })
})
