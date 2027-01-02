// File: cr-1002-gr-scheduler-cli-keeps-what-a-deletion-removes.contract.test: CR-1002: SCN-975 to SCN-977, a deletion by GoodRelax Scheduler Command Line Interface keeps a dated backup, and the AI reads to ask first.

import { readFileSync, readdirSync } from 'node:fs'
import { basename, isAbsolute, join } from 'node:path'

import { afterEach, expect, it } from 'vitest'

import commandsSchema from '../../docs/spec/_source/grs-commands.schema.json'
import { mcpToolList } from '../../src/adapter/mcp-tool-translator/mcp-tool-translator'
import {
  PLAN, answerOf, apply, bakOf, documentIn, documentOf, fakeClock, fileText, makeFolder, removeFolders, renameOf, runCli, textOf,
} from './cr-954-gr-scheduler-cli-fixtures'

afterEach(removeFolders)

const DATED = /-auto-bak-\d{8}-\d{6}\.json$/

/** @purity semi-pure-mutable */
function datedIn(folder: string): string[] {
  return readdirSync(folder).filter((name) => DATED.test(name)).sort()
}

/** @purity pure */
function restrictedText(): string {
  const document = documentOf()
  document['scheduleData'].taskGroups[0].allowedEditorIds = ['taro@example.com']
  return textOf(document)
}

// Spec: IMPS-2243, IMPS-2253
it('SCN-975 IMPS-2253: a deletion of a restricted task group keeps a dated backup that the next edit leaves alone @UC-013.OK', async () => {
  const folder = makeFolder({ [PLAN]: restrictedText() })
  const clock = fakeClock(new Date(2026, 11, 30, 10, 0, 0))
  const notes = { type: 'editProject', set: { title: 'First' } }
  const first = await apply(folder, [notes], { clock })
  expect(first.code, first.stdout).toBe(0)
  expect(datedIn(folder)).toHaveLength(1)
  clock.wait(60_000)
  const beforeDeletion = fileText(folder)
  const taskGroupId = documentIn(folder)['scheduleData'].taskGroups[0].id
  const deletion = await apply(folder, [{ type: 'deleteTaskGroup', taskGroupId }], { clock })
  expect(deletion.code, deletion.stdout).toBe(0)
  const { backupFilePath } = answerOf(deletion)
  expect(isAbsolute(backupFilePath)).toBe(true)
  expect(datedIn(folder)).toHaveLength(2)
  expect(datedIn(folder)).toContain(basename(backupFilePath))
  clock.wait(60_000)
  expect((await apply(folder, [{ ...notes, set: { title: 'Second' } }], { clock })).code).toBe(0)
  expect(readFileSync(backupFilePath, 'utf8')).toBe(beforeDeletion)
  expect(fileText(folder, bakOf(PLAN))).not.toBe(beforeDeletion)
})

// Spec: IMPS-2252, IMPS-2253
it('SCN-976 IMPS-2252: two deletions in the same second keep two dated backups @UC-013.OK', async () => {
  const folder = makeFolder({ [PLAN]: textOf(documentOf()) })
  const second = new Date(2026, 11, 30, 10, 0, 0)
  const contents: string[] = []
  const paths: string[] = []
  for (const taskUid of [1, 2]) {
    contents.push(fileText(folder))
    const ran = await apply(folder, [{ type: 'deleteTask', taskUid }], { clock: fakeClock(second) })
    expect(ran.code, ran.stdout).toBe(0)
    paths.push(answerOf(ran)['backupFilePath'])
  }
  expect(new Set(paths).size).toBe(2)
  expect(datedIn(folder)).toEqual(paths.map((path) => basename(path)).sort())
  expect(paths.map((path) => readFileSync(path, 'utf8'))).toEqual(contents)
})

// Spec: IMPS-2243
it('IMPS-2243: an edit that deletes nothing and needs no dated backup answers the path of the plain backup', async () => {
  const folder = makeFolder({ [PLAN]: textOf(documentOf()) })
  const clock = fakeClock()
  await apply(folder, [renameOf(1, 'One')], { clock })
  const ran = await apply(folder, [renameOf(1, 'Two')], { clock })
  expect(datedIn(folder)).toHaveLength(1)
  expect(basename(answerOf(ran)['backupFilePath'])).toBe(bakOf(PLAN))
  const unchanged = await apply(folder, [renameOf(1, 'Two')], { clock })
  expect(answerOf(unchanged)).not.toHaveProperty('backupFilePath')
})

// Spec: CM-7, CD-1
it('CM-7: the description of deleteTask says that the child tasks go too and that a restricted task group refuses', () => {
  const { description } = commandsSchema.$defs.deleteTask
  expect(description).toContain('the child tasks of the task `taskUid`, and every task below the child tasks')
  expect(description).toContain('GRS refuses `deleteTask` when the task `taskUid` is in a task group that has `allowedEditorIds`')
})

// Spec: IMPS-2433, AG-17
it('SCN-977 IMPS-2433: the help and the skill tell the AI to ask before it deletes, in the words of GoodRelax Scheduler Relay @UC-013.OK', async () => {
  const relayLine = mcpToolList().find((tool) => tool.name === 'applyCommands')!.description
    .split('\n').find((line) => line.startsWith('Before you delete'))!
  const relayText = JSON.stringify(mcpToolList()).replaceAll('\\n', '\n')
  const undo = ' The person can undo a deletion.'
  expect(relayLine.endsWith(undo)).toBe(true)
  const asking = relayLine.slice(0, -undo.length)
  const folder = makeFolder()
  const texts = [
    (await runCli(folder, ['--help'])).stdout,
    (await runCli(folder, ['applyCommands', '--help'])).stdout,
    readFileSync(join(process.cwd(), 'tools/relay-plugin/SKILL.md'), 'utf8'),
  ].map((text) => text.replace(/\s+/g, ' '))
  for (const text of texts) {
    expect(text).toContain(asking)
    expect(text).toContain('GoodRelax Scheduler Command Line Interface cannot undo an edit.')
    expect(text).not.toContain('can undo a deletion')
    expect(text).toContain('The answer to a deletion of a task or a task group holds backupFilePath, the full path of the backup file that keeps the schedule before the deletion.')
    expect(text).toContain('To take back the deletion, copy the file at backupFilePath over the schedule file.')
    for (const command of ['deleteTask', 'deleteTaskGroup'] as const) {
      const { description } = commandsSchema.$defs[command]
      expect(relayText).toContain(`${command}: ${description.replaceAll('\n', ' ')}`)
      expect(text.replace(/[`-]/g, '')).toContain(`${command}: ${description}`.replace(/\s+/g, ' ').replace(/[`-]/g, ''))
    }
  }
})
