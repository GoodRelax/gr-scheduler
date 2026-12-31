// File: uf-323-save-folder-permission.test: UF-323 unit tests: whether the folder of a full path may be saved into, and the folder made after it (IMPS-2280 to IMPS-2287).

import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'

import { afterEach, describe, expect, it, vi } from 'vitest'

import {
  isSameOrBelow,
  linkedFolderOf,
  madeFolderInside,
  saveFolderOf,
  saveFolderPermissionOf,
  type PermissionHands,
} from '../../src/framework/mcp-relay-server/save-folder-permission'

type Json = Record<string, unknown>
type Answer = Awaited<ReturnType<PermissionHands['ask']>>

const MEMBER = 'exportJson'

// Why: a test puts a link in place just before the folder is made, as another program could between the two checks.
const race = vi.hoisted(() => ({ beforeMkdir: null as null | ((path: string) => void) }))

vi.mock('node:fs/promises', async (importOriginal) => {
  const real = await importOriginal<typeof import('node:fs/promises')>()
  /** @purity non-pure */
  const mkdir = ((path: string, options: { recursive: boolean }) => {
    race.beforeMkdir?.(path)
    return real.mkdir(path, options)
  }) as typeof real.mkdir
  return { ...real, mkdir, default: { ...real, mkdir } }
})
const bases: string[] = []

/** @purity non-pure */
function foldersOf() {
  const base = realpathSync(mkdtempSync(join(tmpdir(), 'grs-uf323-')))
  bases.push(base)
  const folders = {
    base,
    home: join(base, 'home'),
    save: join(base, 'save'),
    open: join(base, 'open'),
    other: join(base, 'other'),
    list: join(base, 'home', '.gr-scheduler', 'allowed-save-folders.txt'),
  }
  for (const folder of [folders.home, folders.save, folders.open, folders.other]) mkdirSync(folder)
  return folders
}

type Folders = ReturnType<typeof foldersOf>

/** @purity pure */
const optionsOf = (folders: Folders) => ({ log: () => undefined, homeFolder: folders.home, saveFolder: folders.save, platform: process.platform })

interface Asked {
  readonly hands: PermissionHands
  readonly questions: Json[]
  readonly rootCalls: () => number
}

interface Setting {
  readonly answer?: (question: Json) => Answer
  readonly hasFormQuestions?: boolean
  readonly roots?: readonly string[]
  readonly heldFileRefusal?: Awaited<ReturnType<PermissionHands['readHeldFileRefusal']>>
}

/** @purity pure */
const chosen = (value: string) => (question: Json): Answer => {
  const [name] = Object.keys((question['requestedSchema'] as { properties: Json }).properties)
  return { result: { action: 'accept', content: { [name as string]: value } } }
}

/** @purity semi-pure-mutable */
function handsOf(folders: Folders, setting: Setting = {}): Asked {
  const questions: Json[] = []
  let rootCalls = 0
  const hands: PermissionHands = {
    options: optionsOf(folders),
    questions: { lastQuestion: Promise.resolve(), finishedQuestions: 0 },
    abilities: { hasRoots: true, hasFormQuestions: setting.hasFormQuestions ?? true },
    readRootUris: async () => {
      rootCalls += 1
      return (setting.roots ?? []).map((folder) => `file://${folder.startsWith('/') ? '' : '/'}${folder.replaceAll('\\', '/')}`)
    },
    ask: async (question) => {
      questions.push(question)
      return setting.answer === undefined ? chosen('no')(question) : setting.answer(question)
    },
    readHeldFileRefusal: async () => setting.heldFileRefusal ?? null,
  }
  return { hands, questions, rootCalls: () => rootCalls }
}

/** @purity pure */
const reasonOf = (permission: Awaited<ReturnType<typeof saveFolderPermissionOf>>): unknown =>
  permission.kind === 'refused' ? (permission.result.structuredContent?.['refusal'] as Json)['reason'] : permission.kind

/** @purity semi-pure */
const listedLines = (folders: Folders): string[] => (existsSync(folders.list) ? readFileSync(folders.list, 'utf8').split(/\r?\n/).filter((line) => line !== '') : [])

afterEach(() => {
  race.beforeMkdir = null
  vi.restoreAllMocks()
  for (const base of bases.splice(0)) rmSync(base, { recursive: true, force: true })
})

describe('UF-323 the folders and how they are compared', () => {
  it('IMPS-2280: the save folder is the one of the settings, else GRS in the documents folder of the home folder', () => {
    const folders = foldersOf()
    expect(saveFolderOf(optionsOf(folders))).toBe(folders.save)
    expect(saveFolderOf({ log: () => undefined, homeFolder: folders.home })).toBe(join(folders.home, 'Documents', 'GRS'))
  })

  it('IMPS-2281: a folder that does not exist yet is the nearest existing folder followed through links, with the rest added', async (context) => {
    const folders = foldersOf()
    try {
      symlinkSync(folders.other, join(folders.open, 'link'), 'junction')
    } catch {
      context.skip()
    }
    expect(await linkedFolderOf(optionsOf(folders), join(folders.open, 'link', 'a', 'b'))).toBe(join(folders.other, 'a', 'b'))
    expect(existsSync(join(folders.other, 'a'))).toBe(false)
  })

  it.each([
    ['win32', ['C:', 'Work', 'Plans'].join('\\'), ['c:', 'work', 'PLANS', 'may'].join('\\'), true],
    ['win32', ['C:', 'plans'].join('\\'), ['C:', 'plans2'].join('\\'), false],
    ['linux', '/work/plans', '/work/plans', true],
    ['linux', '/work/plans', '/work/plans/may', true],
    ['linux', '/work/plans', '/work/Plans', false],
    ['linux', '/work/plans', '/work/plansB', false],
    ['linux', '/work/plans/may', '/work/plans', false],
  ] as const)('IMPS-2281: on %s the folder %s holds %s: %s', (platform, holder, folder, isHeld) => {
    expect(isSameOrBelow(platform, holder, folder)).toBe(isHeld)
  })
})

describe('UF-323 whether a full path may be saved into', () => {
  it.each([
    ['the save folder', (f: Folders) => f.save],
    ['a folder below an opened folder', (f: Folders) => join(f.open, 'sub')],
    ['a listed folder', (f: Folders) => f.other],
  ])('IMPS-2280: %s is allowed and nobody is asked', async (_label, folderOf) => {
    const folders = foldersOf()
    mkdirSync(dirname(folders.list), { recursive: true })
    writeFileSync(folders.list, `${folders.other}\n`)
    const asked = handsOf(folders, { roots: [folders.open] })
    const permission = await saveFolderPermissionOf(asked.hands, MEMBER, join(folderOf(folders), 'plan.json'))
    expect(permission.kind).toBe('allowed')
    if (permission.kind === 'allowed') expect(isSameOrBelow(process.platform, permission.allowedFolder, folderOf(folders))).toBe(true)
    expect(asked.questions).toEqual([])
  })

  it('IMPS-2280, IMPS-2286: without the question ability the opened and listed folders do not count, and roots are not asked for', async () => {
    const folders = foldersOf()
    mkdirSync(dirname(folders.list), { recursive: true })
    writeFileSync(folders.list, `${folders.other}\n`)
    const asked = handsOf(folders, { roots: [folders.open], hasFormQuestions: false })
    for (const folder of [folders.open, folders.other]) {
      expect(reasonOf(await saveFolderPermissionOf(asked.hands, MEMBER, join(folder, 'plan.json')))).toBe('saveFolderNotAllowed')
    }
    expect((await saveFolderPermissionOf(asked.hands, MEMBER, join(folders.save, 'plan.json'))).kind).toBe('allowed')
    expect(asked.rootCalls()).toBe(0)
    expect(asked.questions).toEqual([])
  })

  it.each([
    ['always', true],
    ['once', false],
  ] as const)('IMPS-2283: the answer %s allows the save, listed: %s', async (answer, isListed) => {
    const folders = foldersOf()
    const asked = handsOf(folders, { answer: chosen(answer) })
    expect((await saveFolderPermissionOf(asked.hands, MEMBER, join(folders.other, 'plan.json'))).kind).toBe('allowed')
    expect(asked.questions).toHaveLength(1)
    expect(asked.questions[0]?.['message']).toContain(folders.other)
    if (isListed) {
      expect(listedLines(folders).filter((line) => line.startsWith('#'))).toHaveLength(2)
      expect(listedLines(folders).at(-1)).toBe(folders.other)
    } else {
      expect(existsSync(folders.list)).toBe(false)
    }
  })

  const ENDINGS: readonly (readonly [string, (question: Json) => Answer])[] = [
    ['the person says no', chosen('no')],
    ['the person closes the question', () => ({ result: { action: 'cancel' } })],
    ['the tool call is cancelled', () => null],
    ['the question is answered with an error', () => ({ error: { code: -32601, message: 'no' } })],
  ]

  it.each(ENDINGS)('IMPS-2283, IMPS-2286: when %s the save is refused and nothing is made', async (label, answer) => {
    const folders = foldersOf()
    const asked = handsOf(folders, { answer })
    const permission = await saveFolderPermissionOf(asked.hands, MEMBER, join(folders.other, 'new', 'plan.json'))
    if (label === 'the tool call is cancelled') expect(permission.kind).toBe('refused')
    else expect(reasonOf(permission)).toBe('saveFolderNotAllowed')
    expect(existsSync(join(folders.other, 'new'))).toBe(false)
    expect(existsSync(folders.list)).toBe(false)
  })

  it('IMPS-2279: the refusal of a file that is there comes before the question', async () => {
    const folders = foldersOf()
    const held = { content: [], structuredContent: { isAccepted: false, refusal: { reason: 'fileExists' } } }
    const asked = handsOf(folders, { heldFileRefusal: held })
    expect(reasonOf(await saveFolderPermissionOf(asked.hands, MEMBER, join(folders.other, 'plan.json')))).toBe('fileExists')
    expect(asked.questions).toEqual([])
  })

  it('IMPS-2281: a file name that starts with a dot is refused with badFileName and nobody is asked', async () => {
    const folders = foldersOf()
    const asked = handsOf(folders)
    expect(reasonOf(await saveFolderPermissionOf(asked.hands, MEMBER, join(folders.other, '.plan.json')))).toBe('badFileName')
    expect(asked.questions).toEqual([])
  })

  it('IMPS-2287: two saves into one folder ask once when the person chooses always', async () => {
    const folders = foldersOf()
    const asked = handsOf(folders, { answer: chosen('always') })
    const both = await Promise.all(['a.json', 'b.json'].map((name) => saveFolderPermissionOf(asked.hands, MEMBER, join(folders.other, name))))
    expect(both.map((one) => one.kind)).toEqual(['allowed', 'allowed'])
    expect(asked.questions).toHaveLength(1)
  })

  // Why: the second save is held after its first look, so the first answer always comes before it reaches its own question.
  it('IMPS-2287: a save that looked before the first answer looks again just before it shows the next question', async () => {
    const folders = foldersOf()
    const asked = handsOf(folders, { answer: chosen('always') })
    let reached = (): void => undefined
    let release = (): void => undefined
    const isHeld = new Promise<void>((resolve) => (reached = resolve))
    const isReleased = new Promise<void>((resolve) => (release = resolve))
    const held: PermissionHands = {
      ...asked.hands,
      readHeldFileRefusal: async () => {
        reached()
        await isReleased
        return null
      },
    }
    const second = saveFolderPermissionOf(held, MEMBER, join(folders.other, 'b.json'))
    await isHeld
    expect((await saveFolderPermissionOf(asked.hands, MEMBER, join(folders.other, 'a.json'))).kind).toBe('allowed')
    release()
    expect((await second).kind).toBe('allowed')
    expect(asked.questions).toHaveLength(1)
  })
})

describe('UF-323 the folder made after the permission', () => {
  it('IMPS-2281: the missing folder of the file is made inside the allowed folder', async () => {
    const folders = foldersOf()
    const made = await madeFolderInside(optionsOf(folders), folders.open, join(folders.open, 'a', 'plan.json'))
    expect(made).toEqual({ folder: join(folders.open, 'a') })
    expect(existsSync(join(folders.open, 'a'))).toBe(true)
  })

  it('IMPS-2281: a way that a link leads out of the allowed folder is a problem and nothing is made outside', async (context) => {
    const folders = foldersOf()
    try {
      symlinkSync(folders.other, join(folders.open, 'link'), 'junction')
    } catch {
      context.skip()
    }
    const made = await madeFolderInside(optionsOf(folders), folders.open, join(folders.open, 'link', 'a', 'plan.json'))
    expect(made).toHaveProperty('problem')
    expect(existsSync(join(folders.other, 'a'))).toBe(false)
  })
})

describe('UF-323 what changes under the relay, and the language of the question', () => {
  it('IMPS-2281: a link that appears while the folder is made is found by the check after it', async (context) => {
    const folders = foldersOf()
    try {
      symlinkSync(folders.other, join(folders.open, 'probe'), 'junction')
    } catch {
      context.skip()
    }
    const sub = join(folders.open, 'a')
    let isLinked = false
    race.beforeMkdir = (path) => {
      if (path !== sub || isLinked) return
      isLinked = true
      symlinkSync(folders.other, sub, 'junction')
    }
    const made = await madeFolderInside(optionsOf(folders), folders.open, join(sub, 'plan.json'))
    expect(isLinked).toBe(true)
    expect(made).toHaveProperty('problem')
  })

  it('IMPS-2282: with no language set the question is in the language of the system', async () => {
    const folders = foldersOf()
    const real = Intl.DateTimeFormat().resolvedOptions()
    vi.spyOn(Intl.DateTimeFormat.prototype, 'resolvedOptions').mockReturnValue({ ...real, locale: 'ja-JP' })
    const asked = handsOf(folders)
    await saveFolderPermissionOf(asked.hands, MEMBER, join(folders.other, 'plan.json'))
    const manuscript = JSON.parse(readFileSync(join(process.cwd(), 'docs', 'spec', '_source', 'agent-api-members.json'), 'utf8')) as {
      relayQuestionTexts: { saveFolderPermission: { question: { ja: string } } }
    }
    expect(asked.questions[0]?.['message']).toBe(manuscript.relayQuestionTexts.saveFolderPermission.question.ja.replace('{saveFolderPath}', folders.other))
  })
})
