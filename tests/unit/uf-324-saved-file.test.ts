// File: uf-324-saved-file.test: UF-324 unit tests: the name check, the place of the file, and the write with its backup (AG-12 (9), AV-21, IMPS-2112, IMPS-2279, IMPS-2281).

import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { afterEach, describe, expect, it } from 'vitest'

import {
  heldFileRefusalOf,
  isFullPathName,
  saveNameProblemOf,
  saveTargetOf,
  usedFolderOf,
  writeSaveTarget,
} from '../../src/framework/mcp-relay-server/saved-file'

type Json = Record<string, unknown>

const MEMBER = 'exportJson'
const bases: string[] = []

/** @purity non-pure */
function foldersOf() {
  const base = realpathSync(mkdtempSync(join(tmpdir(), 'grs-uf324-')))
  bases.push(base)
  const folders = { base, save: join(base, 'save'), allowed: join(base, 'allowed'), outside: join(base, 'outside') }
  for (const folder of [folders.save, folders.allowed, folders.outside]) mkdirSync(folder)
  return folders
}

type Folders = ReturnType<typeof foldersOf>

/** @purity pure */
const optionsOf = (folders: Folders) => ({ log: () => undefined, homeFolder: folders.base, saveFolder: folders.save })

/** @purity pure */
const structuredOf = (result: object): Json => (result as { structuredContent: Json }).structuredContent

/** @purity pure */
const reasonOf = (result: object): unknown => (structuredOf(result)['refusal'] as Json | undefined)?.['reason']

/** @purity non-pure */
function linked(target: string, at: string, skip: () => void): void {
  try {
    symlinkSync(target, at, 'junction')
  } catch {
    skip()
  }
}

afterEach(() => {
  for (const base of bases.splice(0)) rmSync(base, { recursive: true, force: true })
})

describe('UF-324 the name that is handed', () => {
  it.each([
    ['/work/plan.json', true],
    [['C:', 'work', 'plan.json'].join('\\'), true],
    [['c:', 'work', 'plan.json'].join('/'), true],
    ['\\\\server\\share\\plan.json', true],
    ['plan.json', false],
    ['sub/plan.json', false],
    ['C:plan.json', false],
  ] as const)('AG-12 (9): %s is a full path: %s', (name, isFull) => {
    expect(isFullPathName(name)).toBe(isFull)
  })

  it.each(['plan.json', 'sub/plan.json'])('AG-12 (9): %s has no problem', (name) => {
    expect(saveNameProblemOf(name, '.json', 'linux')).toBeNull()
  })

  it.each([
    '../plan.json',
    'nul.json',
    'a\u0007.json',
    'a\u202e.json',
    'a\u200b.json',
    'a\u2060.json',
    'a\ufeff.json',
    'a\u200bb/plan.json',
    'a\u2060b/plan.json',
    'a\ufeffb/plan.json',
    'a:b.json',
    'sub//plan.json',
    './plan.json',
    'sub./plan.json',
    'sub /plan.json',
    'a<b.json',
    'a|b.json',
    ['\\\\?', 'C:', 'plan.json'].join('\\'),
    ['\\\\.', 'C:', 'plan.json'].join('\\'),
    ['C:', 'plans', 'plan.json'].join('\\'),
    '\\plans\\plan.json',
    'plan.xml',
    'plan',
  ])('AG-12 (9): on linux %j is a problem', (name) => {
    expect(saveNameProblemOf(name, '.json', 'linux')).toEqual(expect.any(String))
  })
})

describe('UF-324 where the file goes', () => {
  it('IMPS-2279: a relative name goes into the save folder, and its missing folder is made', async () => {
    const folders = foldersOf()
    const target = await saveTargetOf(optionsOf(folders), MEMBER, 'sub/plan.json', null, false)
    expect(target).toEqual({ path: join(folders.save, 'sub', 'plan.json'), isExisting: false })
    expect(existsSync(join(folders.save, 'sub'))).toBe(true)
  })

  it('AG-12 (9): a file that is there is refused with fileExists, and with leave to replace it is the target', async () => {
    const folders = foldersOf()
    const path = join(folders.allowed, 'plan.json')
    writeFileSync(path, 'old')
    const refused = await saveTargetOf(optionsOf(folders), MEMBER, path, folders.allowed, false)
    expect(reasonOf(refused)).toBe('fileExists')
    expect(await saveTargetOf(optionsOf(folders), MEMBER, path, folders.allowed, true)).toEqual({ path, isExisting: true })
    expect(readFileSync(path, 'utf8')).toBe('old')
  })

  it.each(['.plan.json', '.claude/settings.json'])('IMPS-2279, IMPS-2281: the relative name %s that exists is badFileName, not fileExists', async (name) => {
    const folders = foldersOf()
    mkdirSync(join(folders.save, '.claude'))
    writeFileSync(join(folders.save, name), 'old')
    expect(reasonOf(await saveTargetOf(optionsOf(folders), MEMBER, name, null, false))).toBe('badFileName')
    expect(readFileSync(join(folders.save, name), 'utf8')).toBe('old')
  })

  it('AG-12 (9): a relative name that a link leads out of the save folder is badFileName', async (context) => {
    const folders = foldersOf()
    linked(folders.outside, join(folders.save, 'link'), () => context.skip())
    expect(reasonOf(await saveTargetOf(optionsOf(folders), MEMBER, 'link/plan.json', null, false))).toBe('badFileName')
    expect(readdirSync(folders.outside)).toEqual([])
  })

  it('IMPS-2281: a full path that a link now leads out of the allowed folder is badFileName', async (context) => {
    const folders = foldersOf()
    linked(folders.outside, join(folders.allowed, 'link'), () => context.skip())
    const path = join(folders.allowed, 'link', 'plan.json')
    expect(reasonOf(await saveTargetOf(optionsOf(folders), MEMBER, path, folders.allowed, false))).toBe('badFileName')
    expect(readdirSync(folders.outside)).toEqual([])
  })

  it('IMPS-2281: a full path in a folder below the allowed one is written in its own folder', async () => {
    const folders = foldersOf()
    const path = join(folders.allowed, 'sub', 'plan.json')
    expect(await saveTargetOf(optionsOf(folders), MEMBER, path, folders.allowed, false)).toEqual({ path, isExisting: false })
  })

  it('IMPS-2279: the refusal before the question is fileExists for a file that is there, and nothing for one that is not', async () => {
    const folders = foldersOf()
    const path = join(folders.outside, 'plan.json')
    expect(await heldFileRefusalOf(MEMBER, path, process.platform)).toBeNull()
    writeFileSync(path, 'old')
    expect(reasonOf((await heldFileRefusalOf(MEMBER, path, process.platform)) as object)).toBe('fileExists')
  })

  it('AG-12 (9): a folder that cannot be used is saveFolderUnavailable with its path, else the answer of the use is kept', async () => {
    const folders = foldersOf()
    expect(await usedFolderOf(MEMBER, folders.save, async () => 7)).toBe(7)
    const failed = (await usedFolderOf(MEMBER, folders.save, async () => {
      throw new Error('no space')
    })) as object
    expect(reasonOf(failed)).toBe('saveFolderUnavailable')
    expect((structuredOf(failed)['refusal'] as Json)['saveFolderPath']).toBe(folders.save)
  })
})

describe('UF-324 the write', () => {
  const bytes = Buffer.from('new \u3042\r\n', 'utf8')

  it('AV-21: a new file holds the bytes and the answer names it, with no backup and no temporary file', async () => {
    const folders = foldersOf()
    const path = join(folders.save, 'plan.json')
    const result = await writeSaveTarget(MEMBER, { path, isExisting: false }, bytes)
    expect(structuredOf(result)).toEqual({ isAccepted: true, savedFilePath: path, savedFileBytes: bytes.length, backupFilePath: null })
    expect(readFileSync(path).equals(bytes)).toBe(true)
    expect(readdirSync(folders.save)).toEqual(['plan.json'])
  })

  it('AG-12 (9), AV-21: replacing a file keeps the earlier content as -auto-bak', async () => {
    const folders = foldersOf()
    const path = join(folders.save, 'plan.json')
    const backup = join(folders.save, 'plan-auto-bak.json')
    writeFileSync(path, 'old')
    writeFileSync(backup, 'older')
    const result = await writeSaveTarget(MEMBER, { path, isExisting: true }, bytes)
    expect(structuredOf(result)).toEqual({ isAccepted: true, savedFilePath: path, savedFileBytes: bytes.length, backupFilePath: backup })
    expect(readFileSync(path).equals(bytes)).toBe(true)
    expect(readFileSync(backup, 'utf8')).toBe('old')
    expect(readdirSync(folders.save).sort()).toEqual(['plan-auto-bak.json', 'plan.json'])
  })

  it('IMPS-2112: when the earlier file cannot be moved aside it stays as it was and the refusal is saveFolderUnavailable', async () => {
    const folders = foldersOf()
    const path = join(folders.save, 'plan.json')
    writeFileSync(path, 'old')
    mkdirSync(join(folders.save, 'plan-auto-bak.json', 'held'), { recursive: true })
    const result = await writeSaveTarget(MEMBER, { path, isExisting: true }, bytes)
    expect(reasonOf(result)).toBe('saveFolderUnavailable')
    expect(readFileSync(path, 'utf8')).toBe('old')
    expect(readdirSync(folders.save).sort()).toEqual(['plan-auto-bak.json', 'plan.json'])
  })
})
