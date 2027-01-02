// File: cr-944-scn-204-a-task-free-mspdi-opens-and-a-group-free-grs-json-is-refused.contract.test: CR-944 SCN-204: a task-free MSPDI opens with one default L1 task group; a GRS JSON with no task group is refused with IV-20 in its words.

import { readRepoFile } from '../spec-files'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import { jsonFromDocument } from '../../src/adapter/document-codec/document-codec'
import { mspdiText } from '../unit/cr-646-stage'
import { OPEN_CHOOSER, UTF8, here, shellStage, type ShellStage } from './cr-610-file-flow-stage'

type Loose = Record<string, any>

const WORDS = JSON.parse(readRepoFile(join(process.cwd(), 'src', 'adapter', 'screen-renderer', 'display-words.json'), 'utf8')) as Loose
const IV_20 = (WORDS['invariants'] as Loose[]).find((one) => one['specTableRowId'] === 'IV-20')
const DEFAULT_TASK_GROUP = (WORDS['defaultNames'] as Loose[]).find((one) => one['use'] === 'taskGroup') as Loose

const BLANK_MSPDI = mspdiText({ tasks: '' })
const EMPTY_MSPDI = BLANK_MSPDI.replace('<Tasks></Tasks>', '')

/** @purity pure */
function groupFreeGrsJson(isListKept: boolean): Uint8Array {
  const draft = JSON.parse(jsonFromDocument(here())) as Loose
  if (isListKept) draft['scheduleData']['taskGroups'] = []
  else delete draft['scheduleData']['taskGroups']
  delete draft['scheduleData']['taskGroupTree']
  delete draft['scheduleData']['tasks']
  return UTF8.encode(JSON.stringify(draft))
}

/** @purity pure */
function raisedReasons(built: ShellStage): readonly string[] {
  return built.last().notifications.flatMap((one) => one.raisedNotifications.map((two) => two.reason))
}

/** @purity non-pure */
async function openAndReplace(built: ShellStage, name: string, text: string): Promise<void> {
  await built.open(built.file(name, UTF8.encode(text)))
  expect((built.last().openModal as { surface?: string } | null)?.surface, `premise: ${name} reached the Open As Dialog`).toBe(OPEN_CHOOSER())
  await built.press(OPEN_CHOOSER(), 'IC-71')
  if (built.last().confirmation !== null) await built.answer('proceed')
}

describe('Scenario: SCN-204 a task-free MSPDI opens; a GRS JSON with no task group is refused with IV-20 (CR-944)', () => {
  it('premise: the files are what the scenario names', () => {
    expect(EMPTY_MSPDI).not.toContain('<Tasks')
    expect(BLANK_MSPDI).toContain('<Tasks></Tasks>')
    expect(IV_20, 'the words of IV-20').toBeDefined()
  })

  it.each([
    ['empty.xml', EMPTY_MSPDI],
    ['blank.xml', BLANK_MSPDI],
  ])('%s opens with no task and one L1 task group under the default name, and IV-20 is not told', async (name, text) => {
    const built = await shellStage()
    await openAndReplace(built, name, text)
    const data = built.loop.document().scheduleData
    expect(data.tasks ?? []).toHaveLength(0)
    expect(data.taskGroups).toHaveLength(1)
    expect(data.taskGroups?.[0]?.parentTaskGroupId).toBeUndefined()
    expect(data.taskGroups?.[0]?.name).toBe(DEFAULT_TASK_GROUP['text']['ja'])
    expect(raisedReasons(built)).not.toContain('IV-20')
  })

  it('hand-made.json (a GRS JSON with no task group) is refused with IV-20 in its words, and the open document stays', async () => {
    const built = await shellStage()
    const before = built.loop.document()
    await built.open(built.file('hand-made.json', groupFreeGrsJson(false)))
    expect(raisedReasons(built)).toContain('IV-20')
    const told = JSON.stringify(built.last().notifications)
    expect(told).toContain(IV_20?.['text']['ja'])
    expect(told).toContain(IV_20?.['nextStep']['ja'])
    expect(built.last().openModal, 'no Open As Dialog').toBeNull()
    expect(built.loop.document()).toBe(before)
  })

  it('empty-groups.json (an empty taskGroups list) is refused with RS-25 before IV-20, and the open document stays', async () => {
    const built = await shellStage()
    const before = built.loop.document()
    await built.open(built.file('empty-groups.json', groupFreeGrsJson(true)))
    expect(raisedReasons(built)).toContain('RS-25')
    expect(raisedReasons(built)).not.toContain('IV-20')
    expect(built.loop.document()).toBe(before)
  })
})
