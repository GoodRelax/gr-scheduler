// File: cr-731-sx-3-fr-155-the-file-is-written-before-the-fix.contract.test: CR-731 spec-only cases: only IC-158 writes before applying fixes, and the fix log (section 9 items 6, 7, 11, 15)

import { describe, expect, it } from 'vitest'

import { installAgentApi } from '../../src/adapter/agent-api-endpoint/agent-api-endpoint'
import {
  FR_155_LOG_ROWS_ADDED,
  FR_155_NOT_WRITTEN_NO_FIX,
  FR_155_SAVE_THEN_ONE_BUNDLE,
  T_340_NOTHING_MOVES_ON_FAILURE,
  T_340_SX_2_ROW,
  T_340_SX_3_ROW,
} from './cr-731-clauses'
import { CHAIN, ONE_PARENT } from './cr-731-documents'
import {
  LOG_ROLE,
  containerIn,
  benchOver,
  bodyRowsOf,
  needContainer,
  diagnosisStarted,
  entryIn,
  pressEntry,
  proposalsShown,
  savedDocument,
  undoKey,
} from './cr-731-shell'
import { REQUIREMENTS, STATE_MACHINES_SOURCE, STATE_MACHINE_BOOK, dayOf, taskIn } from './cr-731-stage'
import { keyOfRow } from './cr-610-file-flow-stage'
import { specTable } from './spec-table'

const parentFinish = (document: Parameters<typeof taskIn>[0]) => dayOf(taskIn(document, 1)['finish'])

describe('FR-155 / T-340 / T-290 -- the manuscript these cases read', () => {
  it('FR-155 and T-340 require a successful backup before applying the backup bundle', () => {
    expect(REQUIREMENTS).toContain(FR_155_SAVE_THEN_ONE_BUNDLE)
    expect(REQUIREMENTS).toContain(FR_155_NOT_WRITTEN_NO_FIX)
    expect(REQUIREMENTS).toContain(FR_155_LOG_ROWS_ADDED)
    expect(REQUIREMENTS).toContain(T_340_NOTHING_MOVES_ON_FAILURE)
  })

  it('T-340 holds SX-1, SX-2 and SX-3, and the backup moves none of the three things a save moves', () => {
    expect(specTable('T-340').rows.map((one) => one.id)).toEqual(['SX-1', 'SX-2', 'SX-3'])
    expect(REQUIREMENTS).toContain(T_340_SX_2_ROW)
    expect(REQUIREMENTS).toContain(T_340_SX_3_ROW)
  })

  it('T-290 names the backup event, the backup write, the carried bundle and the effect', () => {
    const source = JSON.stringify(STATE_MACHINES_SOURCE)
    expect(source).not.toContain('beforeFixOverwrite')
    expect(STATE_MACHINE_BOOK).not.toContain('beforeFixOverwrite')
    for (const word of ['diagnosticFixBackupSaved', 'beforeFixBackup', 'fixBundle', 'issueDelayFixBundle']) {
      expect(source, word).toContain(word)
      expect(STATE_MACHINE_BOOK, word).toContain(word)
    }
  })
})

describe('item 15 -- FR-130: starting the diagnosis writes nothing', () => {
  it('the window opens over the document and nothing is left unsaved', async () => {
    const bench = await benchOver(ONE_PARENT(), { withTarget: false })
    const before = structuredClone(bench.built.loop.document().scheduleData)
    await diagnosisStarted(bench)
    expect(entryIn(bench.built, 'IC-140'), 'premise: the window stands').not.toBeNull()
    expect(bench.built.loop.hasUnsavedEdits()).toBe(false)
    expect(bench.built.loop.document().scheduleData).toEqual(before)
  })

  it('showing the proposals changes nothing either', async () => {
    const bench = await benchOver(ONE_PARENT(), { withTarget: false })
    const before = structuredClone(bench.built.loop.document().scheduleData)
    await proposalsShown(bench)
    expect(bench.built.loop.hasUnsavedEdits()).toBe(false)
    expect(bench.built.loop.document().scheduleData).toEqual(before)
  })
})

describe('SCN-783 IC-157 applies one bundle without writing a file', () => {
  // Spec: IMPS-646
  it('with no save target the chooser stays closed and the document is mended', async () => {
    const bench = await benchOver(ONE_PARENT(), { withTarget: false })
    await proposalsShown(bench)
    const chosen = bench.built.file('chosen.json', new Uint8Array(0))
    bench.built.browser.toSave.push(chosen)
    await pressEntry(bench.built, 'IC-157')
    expect(bench.built.written).toEqual([])
    expect(bench.built.browser.saveQuestions()).toBe(0)
    expect(chosen.bytes()).toHaveLength(0)
    expect(parentFinish(bench.built.loop.document())).toBe('2027-05-26')
  })

  // Spec: IMPS-646
  it('with a save target it leaves that file alone and asks nothing', async () => {
    const bench = await benchOver(ONE_PARENT(), { withTarget: true })
    await proposalsShown(bench)
    const asked = bench.built.browser.saveQuestions()
    await pressEntry(bench.built, 'IC-157')
    expect(bench.built.written).toEqual([])
    expect(bench.built.browser.saveQuestions()).toBe(asked)
    expect(parentFinish(savedDocument(bench.target!))).toBe('2027-05-21')
    expect(parentFinish(bench.built.loop.document())).toBe('2027-05-26')
  })

  it('what the bundle did stays unsaved, so the warning of FR-100 stands', async () => {
    const bench = await benchOver(ONE_PARENT(), { withTarget: true })
    await proposalsShown(bench)
    await pressEntry(bench.built, 'IC-157')
    expect(bench.built.loop.hasUnsavedEdits()).toBe(true)
  })

  it('SCN-794 one undo restores the document and leaves the file untouched', async () => {
    const bench = await benchOver(ONE_PARENT(), { withTarget: true })
    await proposalsShown(bench)
    await pressEntry(bench.built, 'IC-157')
    await bench.built.key(undoKey())
    expect(parentFinish(bench.built.loop.document())).toBe('2027-05-21')
    expect(bench.built.written).toEqual([])
  })

  // Spec: IMPS-648
  it('a chooser closed with nothing chosen mends nothing', async () => {
    const bench = await benchOver(ONE_PARENT(), { withTarget: false })
    await proposalsShown(bench)
    bench.built.browser.toSave.push('closed')
    await pressEntry(bench.built, 'IC-158')
    expect(bench.built.written).toEqual([])
    expect(parentFinish(bench.built.loop.document())).toBe('2027-05-21')
    expect(bench.built.loop.hasUnsavedEdits()).toBe(false)
  })

  it('a write the file refuses mends nothing', async () => {
    const bench = await benchOver(ONE_PARENT(), { withTarget: false })
    await proposalsShown(bench)
    const refusing = bench.built.file('refusing.json', new Uint8Array(0))
    const handle = refusing.handle as unknown as { createWritable: () => Promise<never> }
    handle.createWritable = () => Promise.reject(new Error('the write is refused'))
    bench.built.browser.toSave.push(refusing)
    await pressEntry(bench.built, 'IC-158')
    expect(bench.built.written).toEqual([])
    expect(parentFinish(bench.built.loop.document())).toBe('2027-05-21')
    await pressEntry(bench.built, 'IC-157')
    expect(parentFinish(bench.built.loop.document())).toBe('2027-05-26')
    expect(bench.built.written).toEqual([])
  })
})

describe('item 7 -- IC-158 and SX-3: a backup is written, the work file and the header stay', () => {
  const NAME_OF_A_BACKUP = /_before-fix_\d{4}-\d{2}-\d{2}-\d{4}\.json$/

  it('the chooser proposes a name that ends _before-fix_ and the minute, then .json', async () => {
    const bench = await benchOver(ONE_PARENT(), { withTarget: true })
    await proposalsShown(bench)
    bench.built.browser.toSave.push(bench.built.file('copy.json', new Uint8Array(0)))
    await pressEntry(bench.built, 'IC-158')
    const options = bench.built.browser.saveOptions.at(-1) as { suggestedName?: string }
    expect(options.suggestedName ?? '').toMatch(NAME_OF_A_BACKUP)
  })

  it('SCN-784 the backup holds the document as it was, and the document is then mended', async () => {
    const bench = await benchOver(ONE_PARENT(), { withTarget: true })
    await proposalsShown(bench)
    const backup = bench.built.file('copy.json', new Uint8Array(0))
    bench.built.browser.toSave.push(backup)
    await pressEntry(bench.built, 'IC-158')
    expect(bench.built.written).toEqual(['copy.json'])
    expect(parentFinish(savedDocument(backup))).toBe('2027-05-21')
    expect(parentFinish(bench.built.loop.document())).toBe('2027-05-26')
  })

  it('the header still names the work file and its save time, as an export leaves them (SX-3)', async () => {
    const bench = await benchOver(ONE_PARENT(), { withTarget: true })
    await bench.built.repaint()
    const before = bench.built.last().appHeaderItems
    await proposalsShown(bench)
    bench.built.browser.toSave.push(bench.built.file('copy.json', new Uint8Array(0)))
    await pressEntry(bench.built, 'IC-158')
    await bench.built.repaint()
    expect(bench.built.last().appHeaderItems.openedFileName).toBe(before.openedFileName)
    expect(bench.built.last().appHeaderItems.fileSavedAt).toBe(before.fileSavedAt)
  })

  it('SCN-795 the next save writes over the work file, not over the backup', async () => {
    const bench = await benchOver(ONE_PARENT(), { withTarget: true })
    await proposalsShown(bench)
    const asked = bench.built.browser.saveQuestions()
    bench.built.browser.toSave.push(bench.built.file('copy.json', new Uint8Array(0)))
    await pressEntry(bench.built, 'IC-158')
    await bench.built.save()
    expect(bench.built.written).toEqual(['copy.json', 'mine.json'])
    expect(bench.built.browser.saveQuestions()).toBe(asked + 1)
    expect(parentFinish(savedDocument(bench.target!))).toBe('2027-05-26')
  })

  it('SCN-785 cancelling the backup preserves the selected fixes for the next press', async () => {
    const bench = await benchOver(ONE_PARENT(), { withTarget: true })
    await proposalsShown(bench)
    bench.built.browser.toSave.push('closed')
    await pressEntry(bench.built, 'IC-158')
    expect(bench.built.written).toEqual([])
    expect(parentFinish(bench.built.loop.document())).toBe('2027-05-21')
    await pressEntry(bench.built, 'IC-157')
    expect(parentFinish(bench.built.loop.document())).toBe('2027-05-26')
    expect(bench.built.written).toEqual([])
  })
})

describe('item 11 -- the log of what was mended stands in the window only', () => {
  // Spec: IMPS-652
  it('before any fix IC-156 is not there; after one it is, and the log holds the one mended row', async () => {
    const bench = await benchOver(ONE_PARENT(), { withTarget: true })
    await proposalsShown(bench)
    expect(entryIn(bench.built, 'IC-156'), 'RW-11 puts IC-156 only with a row').toBeNull()
    await pressEntry(bench.built, 'IC-157')
    expect(entryIn(bench.built, 'IC-156')).not.toBeNull()
    await pressEntry(bench.built, 'IC-156')
    expect(bodyRowsOf(needContainer(bench.built, LOG_ROLE))).toHaveLength(1)
  })

  it('a chain of two mends leaves two rows in the log', async () => {
    const bench = await benchOver(CHAIN(), { withTarget: true })
    await proposalsShown(bench)
    const before = structuredClone(bench.built.loop.document().scheduleData)
    await pressEntry(bench.built, 'IC-157')
    expect(bench.built.loop.document().scheduleData).not.toEqual(before)
    await pressEntry(bench.built, 'IC-156')
    expect(bodyRowsOf(needContainer(bench.built, LOG_ROLE))).toHaveLength(2)
    await bench.built.key(undoKey())
    expect(bench.built.loop.document().scheduleData).toEqual(before)
    expect(entryIn(bench.built, 'IC-156')).toBeNull()
  })

  it('one undo takes the rows of that bundle out of the log and IC-156 goes with them (RW-16)', async () => {
    const bench = await benchOver(ONE_PARENT(), { withTarget: true })
    await proposalsShown(bench)
    await pressEntry(bench.built, 'IC-157')
    await bench.built.key(undoKey())
    expect(entryIn(bench.built, 'IC-156')).toBeNull()
  })

  // Spec: IMPS-654
  it('the file the fix is saved in holds no trace of the proposal, the checks or the log', async () => {
    const bench = await benchOver(ONE_PARENT(), { withTarget: true })
    const plainKeys = Object.keys(JSON.parse(new TextDecoder().decode(bench.target!.bytes())) as object)
    await proposalsShown(bench)
    await pressEntry(bench.built, 'IC-157')
    await bench.built.save()
    const text = new TextDecoder().decode(bench.target!.bytes())
    expect(Object.keys(JSON.parse(text) as object)).toEqual(plainKeys)
    for (const trace of ['FA-11', 'fixBundle', 'before-fix', 'Delay Fix', 'proposal']) expect(text, trace).not.toContain(trace)
  })
})

const tellingRole = 'Delay Fix Telling'

async function pendingBackup() {
  const bench = await benchOver(ONE_PARENT(), { withTarget: true })
  await proposalsShown(bench)
  const { built } = bench
  const copy = built.file('backup.json', new Uint8Array(0))
  const create = copy.handle.createWritable.bind(copy.handle)
  let release!: () => void
  const waiting = new Promise<void>((resolve) => { release = resolve })
  let isWriting = false
  copy.handle.createWritable = async () => {
    isWriting = true
    await waiting
    return create()
  }
  built.browser.toSave.push(copy)
  await pressEntry(built, 'IC-158')
  expect(isWriting).toBe(true)
  const finish = async () => {
    release()
    await built.repaint()
    expect(built.written).toEqual(['backup.json'])
    expect(parentFinish(savedDocument(copy))).toBe('2027-05-21')
  }
  return { built, finish }
}

// Spec: IMPS-647, RW-17
describe('CR-980 pending backups', () => {
  it.each(['IC-157', 'IC-158'])('SCN-796 refuses %s during the backup and applies once after it', async (icon) => {
    const { built, finish } = await pendingBackup()
    const questions = built.browser.saveQuestions()
    await pressEntry(built, icon)
    expect(built.browser.saveQuestions()).toBe(questions)
    expect(parentFinish(built.loop.document())).toBe('2027-05-21')
    expect(built.loop.hasUnsavedEdits()).toBe(false)
    expect(built.written).toEqual([])
    await finish()
    expect(parentFinish(built.loop.document())).toBe('2027-05-26')
    expect(built.loop.hasUnsavedEdits()).toBe(true)
    await built.key(undoKey())
    expect(parentFinish(built.loop.document())).toBe('2027-05-21')
  })

  it.each(['rename', 'before', 'after', 'removed'])('SCN-797 compares pending proposals after a concurrent edit to %s', async (change) => {
    const { built, finish } = await pendingBackup()
    const holder = built.loop.agentApiSeams().holder
    const held = holder.read()
    const schedule = held.document.scheduleData
    const tasks = schedule.tasks!.map((task) => {
      if (change === 'rename' && task.uid === 2) return { ...task, name: 'New name' }
      if (change === 'before' && task.uid === 1) return { ...task, finish: '2027-05-20T17:00:00' }
      if (change === 'after' && task.uid === 3) return { ...task, finish: '2027-05-28T17:00:00' }
      if (change === 'removed' && task.uid === 1) return { ...task, finish: '2027-05-26T17:00:00' }
      return task
    })
    holder.replace({ ...held, document: { ...held.document, scheduleData: { ...schedule, tasks } } })
    await finish()
    const document = built.loop.document()
    const telling = needContainer(built, tellingRole).textContent
    if (change === 'rename') {
      expect(parentFinish(document)).toBe('2027-05-26')
      expect(taskIn(document, 2)['name']).toBe('New name')
      expect(telling).toContain('Ctrl+S')
    } else {
      expect(document.scheduleData.tasks).toEqual(tasks)
      expect(telling).toContain('Task 1')
      expect(telling).not.toContain('Ctrl+S')
      expect(entryIn(built, 'IC-156')).toBeNull()
    }
  })

  it('ending the diagnosis cancels a pending fix even after starting a new diagnosis', async () => {
    const { built, finish } = await pendingBackup()
    await pressEntry(built, 'IC-40')
    expect(entryIn(built, 'IC-155')).toBeNull()
    await pressEntry(built, 'IC-107')
    await finish()
    expect(parentFinish(built.loop.document())).toBe('2027-05-21')
    expect(entryIn(built, 'IC-156')).toBeNull()
  })
})

type Bench = Awaited<ReturnType<typeof benchOver>>['built']

const parentStart = (document: Parameters<typeof taskIn>[0]) => dayOf(taskIn(document, 1)['start'])

/** @purity non-pure */
function agentEdits(built: Bench, command: Record<string, unknown>): void {
  const api = installAgentApi({ ...built.loop.agentApiSeams(), writerName: 'cr-980 tester', '$schema': 'x', schemaVersion: '2.0.0' } as never)
  const sent = api.applyCommands({ expectedStamp: api.readStamp(), commands: [command] as never })
  expect(sent, 'premise: the edit landed').toMatchObject({ isAccepted: true })
}

// Why: the parent's start moves off its children's, so a new diagnosis finds a start fix that nobody checked.
const START_MOVED = { type: 'editTask', taskUid: 1, set: { start: '2027-05-11T08:00:00' } }

// Spec: IMPS-646, IMPS-647, FR-155
describe('CR-980 a fix writes only the rows that were checked', () => {
  it('SCN-797 a fix found while the backup is written is not applied with the checked one', async () => {
    const { built, finish } = await pendingBackup()
    agentEdits(built, START_MOVED)
    await finish()
    expect(parentFinish(built.loop.document()), 'the checked finish is mended').toBe('2027-05-26')
    expect(parentStart(built.loop.document()), 'the AI edit stays').toBe('2027-05-11')
  })

  it('IC-157 keeps an edit made after the diagnosis', async () => {
    const { built } = await benchOver(ONE_PARENT(), { withTarget: true })
    await proposalsShown({ built, target: null })
    agentEdits(built, START_MOVED)
    await pressEntry(built, 'IC-157')
    expect(parentFinish(built.loop.document())).toBe('2027-05-26')
    expect(parentStart(built.loop.document())).toBe('2027-05-11')
  })

  it('IC-157 mends nothing and names the row when the value it would mend has changed', async () => {
    const { built } = await benchOver(ONE_PARENT(), { withTarget: true })
    await proposalsShown({ built, target: null })
    agentEdits(built, { type: 'editTask', taskUid: 1, set: { finish: '2027-05-20T17:00:00' } })
    await pressEntry(built, 'IC-157')
    expect(parentFinish(built.loop.document())).toBe('2027-05-20')
    expect(needContainer(built, tellingRole).textContent).toContain('Task 1')
    expect(needContainer(built, tellingRole).textContent).not.toContain('Ctrl+S')
  })
})

const ZOOMED = { type: 'editDocumentSettings', set: { dayWidthPx: 33 } }

// Spec: RW-16, RW-17, UN-8
describe('CR-980 the log and the reminder follow the step, not the view', () => {
  it('SCN-786 after a zoom, undoing another edit keeps the log and the reminder', async () => {
    const { built } = await fixedReport()
    agentEdits(built, ZOOMED)
    await built.repaint()
    expect(entryIn(built, 'IC-156'), 'a zoom is no step').not.toBeNull()
    agentEdits(built, { type: 'editTask', taskUid: 2, set: { name: 'Renamed' } })
    await built.key(undoKey())
    expect(taskIn(built.loop.document(), 2)['name'], 'premise: the rename alone was undone').not.toBe('Renamed')
    expect(parentFinish(built.loop.document())).toBe('2027-05-26')
    expect(entryIn(built, 'IC-156')).not.toBeNull()
    expect(needContainer(built, tellingRole).textContent).toContain('Ctrl+S')
  })

  it('a zoom between the undo and the redo of the fix loses no log row', async () => {
    const { built } = await fixedReport()
    await built.key(undoKey())
    expect(entryIn(built, 'IC-156')).toBeNull()
    agentEdits(built, ZOOMED)
    await built.key(keyOfRow('SK-7'))
    expect(parentFinish(built.loop.document())).toBe('2027-05-26')
    await pressEntry(built, 'IC-156')
    expect(bodyRowsOf(needContainer(built, LOG_ROLE))).toHaveLength(1)
  })
})

// Spec: RW-11, RW-12, RW-17, RW-20, IC-169
describe('SCN-793 the fix entries stand only while the proposals are shown', () => {
  const ACTIONS = ['separator', 'count', 'IC-166', 'IC-157', 'IC-158']

  // Why: what stands right of the last table entry, in the order it is drawn.
  const rightOfTheTabs = (built: Bench): readonly string[] => {
    const tabs = entryIn(built, 'IC-156')
    const line = tabs?.parentNode?.children ?? []
    return line.slice(line.findIndex((one) => one === tabs) + 1).map((one) => one.getAttribute('data-icon') ?? (one.getAttribute('aria-hidden') === 'true' ? 'separator' : 'count'))
  }

  it.each([
    ['the diagnosis', 'IC-154', []],
    ['the fix log', 'IC-156', ['separator', 'IC-169']],
  ] as const)('%s (%s) takes the entries and the message away; the proposals bring them back', async (_table, icon, left) => {
    const { built } = await fixedReport()
    expect(rightOfTheTabs(built)).toEqual(ACTIONS)
    await pressEntry(built, icon)
    expect(rightOfTheTabs(built)).toEqual(left)
    for (const action of ['IC-157', 'IC-158', 'IC-166']) expect(entryIn(built, action)).toBeNull()
    expect(containerIn(built, tellingRole)).toBeNull()
    await pressEntry(built, 'IC-155')
    expect(rightOfTheTabs(built)).toEqual(ACTIONS)
    expect(entryIn(built, 'IC-169')).toBeNull()
    expect(needContainer(built, tellingRole).textContent).toContain('Ctrl+S')
  })
})

// Spec: RW-17, UN-21
describe('SCN-786 the save reminder follows the applied bundle', () => {
  it('keeps the reminder across tabs until a save succeeds on another tab', async () => {
    const { built } = await fixedReport()
    await pressEntry(built, 'IC-154')
    await pressEntry(built, 'IC-155')
    expect(needContainer(built, tellingRole).textContent).toContain('Ctrl+S')
    await pressEntry(built, 'IC-156')
    await built.save()
    await pressEntry(built, 'IC-155')
    expect(containerIn(built, tellingRole)).toBeNull()
    expect(built.written).toEqual(['mine.json'])
    expect(built.loop.hasUnsavedEdits()).toBe(false)
  })

  it('undo discards the reminder permanently and redo restores the log', async () => {
    const { built } = await fixedReport()
    await built.key(undoKey())
    expect(containerIn(built, tellingRole)).toBeNull()
    await built.key(keyOfRow('SK-7'))
    expect(entryIn(built, 'IC-156')).not.toBeNull()
    expect(containerIn(built, tellingRole)).toBeNull()
  })
})

async function fixedReport() {
  const bench = await benchOver(ONE_PARENT(), { withTarget: true })
  await proposalsShown(bench)
  await pressEntry(bench.built, 'IC-157')
  expect(needContainer(bench.built, tellingRole).textContent).toContain('Ctrl+S')
  return bench
}
