// File: cli-review.test: Checks launcher diagnostics, the documented workflow, and publication behavior.

import { mkdtempSync, readFileSync, readdirSync, realpathSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { expect, it, vi } from 'vitest'

import sampleSchedule from '../../../sample-schedule/Three-Year Product Plan.json'
import { runNamedFileOperation } from '../../../tools/grs-cli/file-messages'
import { publishStagedFile } from '../../../tools/grs-cli/file-publication'
import { main, type CliIo } from '../../../tools/grs-cli/grs-cli-core'
// @ts-expect-error -- The JavaScript launcher ships without a TypeScript declaration.
import { launcherFailureMessageOf } from '../../../tools/grs-cli/grs-cli.mjs'
import { createNodeIo } from '../../../tools/grs-cli/node-io'

it('previews UTF-8 stdin notes and writes the same notes using the returned stamp', async () => {
  const directory = mkdtempSync(join(realpathSync(tmpdir()), 'grs-'))
  try {
    const fileName = 'Plan.json'
    const path = join(directory, fileName)
    const requestPath = join(directory, 'changes.json')
    const original = JSON.stringify(sampleSchedule)
    const notes = '\u65e5\u672c\u8a9e\u306e\u4f5c\u696d\u30e1\u30e2'
    const taskUid = 2
    const commands = [{ type: 'editTask', taskUid, set: { notes } }]
    writeFileSync(path, original, 'utf8')
    writeFileSync(requestPath, JSON.stringify({ commands }), 'utf8')
    const writeStdout = vi.fn<CliIo['writeStdout']>()
    const io = {
      ...createNodeIo(directory),
      readStdin: () => readFileSync(requestPath, 'utf8'),
      writeStdout,
      writeStderr: vi.fn<CliIo['writeStderr']>(),
    }
    const args = ['applyCommands', fileName, '--request', '-']
    expect(await main([...args, '--dryRun'], io)).toBe(0)
    const preview = JSON.parse(writeStdout.mock.calls[0]![0])
    expect(preview).toMatchObject({ outcome: { isAccepted: true }, expectedStamp: expect.any(Object) })
    expect(preview.changedTasks).toContainEqual(expect.objectContaining({ taskUid, field: 'notes', after: notes }))
    expect(readFileSync(path, 'utf8')).toBe(original)
    expect(readdirSync(directory).sort()).toEqual([fileName, 'changes.json'].sort())

    const request = JSON.parse(readFileSync(requestPath, 'utf8'))
    writeFileSync(requestPath, JSON.stringify({ ...request, expectedStamp: preview.expectedStamp }), 'utf8')
    expect(await main([...args, '--writerName', 'Planner'], io)).toBe(0)
    const saved = JSON.parse(readFileSync(path, 'utf8')) as typeof sampleSchedule
    expect(saved.scheduleData.tasks.find((task) => task.uid === taskUid)).toMatchObject({ notes })
    expect(readFileSync(`${path}.bak`, 'utf8')).toBe(original)
  } finally {
    rmSync(directory, { force: true, recursive: true })
  }
})

it('names the logical bundle when creating its temporary directory fails',
  /** @purity non-pure */
  () => {
    const directory = mkdtempSync(join(tmpdir(), 'grs-'))
    try {
      const createBundleDirectory = vi.fn(() => mkdtempSync(join(directory, 'missing', 'grs-')))
      expect(createBundleDirectory).toThrow()
      const message = launcherFailureMessageOf(createBundleDirectory.mock.results[0]?.value)
      expect(message).toBe('cli.mjs: no such file')
      expect(message).not.toContain(directory)
    } finally {
      rmSync(directory, { force: true, recursive: true })
    }
  },
)

it('reports a missing launcher module without exposing the importer or bundle path', () => {
  const directory = mkdtempSync(join(tmpdir(), 'grs-'))
  try {
    const importer = join(directory, 'tools', 'grs-cli', 'build-standalone.mjs')
    const bundle = join(directory, 'cli.mjs')
    const missingModule = Object.assign(new Error(`Cannot find package 'rolldown' imported from ${importer}`), {
      code: 'ERR_MODULE_NOT_FOUND',
    })
    expect(launcherFailureMessageOf(missingModule)).toBe(
      'cli.mjs: CLI module unavailable. Install the repository dependencies or use the standalone bundle.',
    )
    const bundleMessage = launcherFailureMessageOf(new Error(`Bundler failed to load ${importer} into ${bundle}`))
    expect(bundleMessage).toContain('CLI bundle build or load failed')
    expect(bundleMessage).not.toContain(directory)
  } finally {
    rmSync(directory, { force: true, recursive: true })
  }
})

it('executes file publication once and publishes the staged bytes', () => {
  const directory = mkdtempSync(join(tmpdir(), 'grs-'))
  try {
    const givenName = 'plan.json'
    const path = join(directory, givenName)
    const stagedPath = join(directory, 'staged')
    writeFileSync(stagedPath, 'scheduled work', 'utf8')
    const publish = vi.fn(() => publishStagedFile({ directory, givenName, path, stagedPath }, 'unbacked', {
      backUpDestination: vi.fn(),
      publishDestination: () => renameSync(stagedPath, path),
      restoreDestination: vi.fn(),
    }))
    expect(runNamedFileOperation(givenName, [path, stagedPath], publish)).toEqual({ kind: 'published' })
    expect(publish).toHaveBeenCalledTimes(1)
    expect(readFileSync(path, 'utf8')).toBe('scheduled work')
    expect(readdirSync(directory)).toEqual([givenName])
  } finally {
    rmSync(directory, { force: true, recursive: true })
  }
})

it('leaves the destination untouched when backing up fails', () => {
  const directory = mkdtempSync(join(tmpdir(), 'grs-'))
  try {
    const givenName = 'plan.json'
    const path = join(directory, givenName)
    const stagedPath = join(directory, 'staged')
    writeFileSync(path, 'original schedule', 'utf8')
    writeFileSync(stagedPath, 'replacement schedule', 'utf8')
    const publishDestination = vi.fn()
    expect(() => publishStagedFile({ directory, givenName, path, stagedPath }, 'backingUp', {
      backUpDestination: () => renameSync(join(directory, 'missing'), `${path}.bak`),
      publishDestination,
      restoreDestination: vi.fn(),
    })).toThrow()
    expect(publishDestination).not.toHaveBeenCalled()
    expect(readFileSync(path, 'utf8')).toBe('original schedule')
    expect(readdirSync(directory).sort()).toEqual([givenName, 'staged'].sort())
  } finally {
    rmSync(directory, { force: true, recursive: true })
  }
})
