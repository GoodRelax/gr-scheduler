// File: cr-922-w1-a-failed-relay-save-keeps-the-earlier-file.contract.test: CR-922 W1: every step of GoodRelax Scheduler Relay's overwrite is made to fail, and the earlier content is still there (NFR-017, IMPS-2112).

import { createHash, randomBytes } from 'node:crypto'
import { existsSync, mkdirSync, mkdtempSync, readdirSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { connect, type Socket } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { PassThrough } from 'node:stream'

import { afterEach, describe, expect, it, vi } from 'vitest'

import { backupNotRestoredMessage } from '../../src/adapter/mcp-tool-translator/mcp-tool-translator'
import { startMcpRelay, type McpRelay } from '../../src/framework/mcp-relay-server/mcp-relay-server'
import { readRepoFile } from '../spec-files'
import { RELAY_PAGE_VERSIONS } from './relay-page-versions'

type Json = Record<string, unknown>
type Step = 'lookUp' | 'writeTemporary' | 'moveToBackup' | 'placeNew' | 'restoreBackup' | 'removeTemporary'

const disk = vi.hoisted(() => ({
  failing: new Map<string, string>(),
  steps: [] as string[],
  heldPlacing: null as Promise<string | null> | null,
}))

// Why: only the save's own steps are named and can fail; every other call of node:fs/promises goes to the real one.
vi.mock('node:fs/promises', async (importOriginal) => {
  const real = await importOriginal<typeof import('node:fs/promises')>()
  const taken = (step: string, detail: string): void => {
    disk.steps.push(step)
    const code = disk.failing.get(step)
    if (code !== undefined) throw Object.assign(new Error(`${code}: made to fail, ${detail}`), { code })
  }
  return {
    ...real,
    lstat: async (path: string): Promise<unknown> => {
      taken('lookUp', `lstat '${path}'`)
      return real.lstat(path)
    },
    rename: async (from: string, to: string): Promise<void> => {
      const isBackup = (path: string): boolean => path.endsWith('-auto-bak.json')
      const step = isBackup(to) ? 'moveToBackup' : isBackup(from) ? 'restoreBackup' : 'placeNew'
      taken(step, `rename '${from}' -> '${to}'`)
      const held = step === 'placeNew' ? disk.heldPlacing : null
      if (held !== null) {
        disk.heldPlacing = null
        const code = await held
        if (code !== null) throw Object.assign(new Error(`${code}: made to fail, rename '${from}' -> '${to}'`), { code })
      }
      await real.rename(from, to)
    },
    writeFile: async (path: string, bytes: Buffer, options: { flag: string }): Promise<void> => {
      // Why: a full disk stops a write half way, so the failing write leaves half of the bytes behind.
      const isFailing = disk.failing.has('writeTemporary')
      await real.writeFile(path, isFailing ? bytes.subarray(0, bytes.length / 2) : bytes, options)
      taken('writeTemporary', `write '${path}'`)
    },
    unlink: async (path: string): Promise<void> => {
      taken('removeTemporary', `unlink '${path}'`)
      await real.unlink(path)
    },
  }
})

const WAIT_MS = 4000
const POLL_MS = 10
const WEBSOCKET_GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11'
const EARLIER = 'the earlier content\r\n\u3042'
const OLDER = 'the generation before the earlier content'
const NEWER = 'the new content of the save'

const cleanups: (() => Promise<void> | void)[] = []

afterEach(async () => {
  disk.failing.clear()
  disk.steps.length = 0
  disk.heldPlacing = null
  vi.restoreAllMocks()
  for (const clean of cleanups.splice(0).reverse()) await clean()
})

async function until<T>(read: () => T | undefined, what: string): Promise<T> {
  const deadline = Date.now() + WAIT_MS
  for (;;) {
    const got = read()
    if (got !== undefined) return got
    if (Date.now() > deadline) throw new Error(`timed out waiting for ${what}`)
    await new Promise((resolve) => setTimeout(resolve, POLL_MS))
  }
}

function clientFrame(text: string): Buffer {
  const payload = Buffer.from(text, 'utf8')
  const mask = randomBytes(4)
  const head = Buffer.from([0x81, 0x80 | 126, payload.length >> 8, payload.length & 0xff])
  return Buffer.concat([head, mask, payload.map((byte, at) => byte ^ mask[at % 4]!)])
}

// Why: the relay sends whole, unmasked text frames, and the calls of these tests stay under 64 KiB.
function textsOf(held: Buffer): { readonly texts: string[]; readonly rest: Buffer } {
  const texts: string[] = []
  let rest = held
  while (rest.length >= 4) {
    const isLong = rest[1] === 126
    const start = isLong ? 4 : 2
    const end = start + (isLong ? rest.readUInt16BE(2) : rest[1]!)
    if (rest.length < end) break
    if ((rest[0]! & 0x0f) === 1) texts.push(rest.subarray(start, end).toString('utf8'))
    rest = rest.subarray(end)
  }
  return { texts, rest }
}

// Why: null stands for a silent page, which never answers a call.
type PageContent = string | null | (() => string)

async function connectPage(relay: McpRelay, contentOf: PageContent): Promise<void> {
  const socket: Socket = connect(relay.port, '127.0.0.1')
  cleanups.push(() => void socket.destroy())
  socket.on('error', () => undefined)
  const key = randomBytes(16).toString('base64')
  const accept = createHash('sha1').update(key + WEBSOCKET_GUID).digest('base64')
  let held = Buffer.alloc(0)
  let isOpen = false
  let isAdmitted = false
  socket.on('data', (chunk: Buffer) => {
    held = Buffer.concat([held, chunk])
    if (!isOpen) {
      const end = held.indexOf('\r\n\r\n')
      if (end < 0) return
      isOpen = held.toString('latin1').includes(accept)
      held = held.subarray(end + 4)
      const params = { key: relay.pageUrl.slice(relay.pageUrl.indexOf('#') + 1), ...RELAY_PAGE_VERSIONS }
      socket.write(clientFrame(JSON.stringify({ jsonrpc: '2.0', method: 'relayKeyPresented', params })))
    }
    const read = textsOf(held)
    held = Buffer.from(read.rest)
    for (const text of read.texts) {
      const message = JSON.parse(text) as Json
      if (message['method'] === 'relayPageAdmitted') isAdmitted = true
      if (message['id'] === undefined || contentOf === null) continue
      const exportedContent = typeof contentOf === 'string' ? contentOf : contentOf()
      socket.write(clientFrame(JSON.stringify({ jsonrpc: '2.0', id: message['id'], result: { isAccepted: true, exportedContent } })))
    }
  })
  const origin = `127.0.0.1:${String(relay.port)}`
  socket.write(
    `GET / HTTP/1.1\r\nHost: ${origin}\r\nOrigin: http://${origin}\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n` +
      `Sec-WebSocket-Key: ${key}\r\nSec-WebSocket-Version: 13\r\n\r\n`,
  )
  await until(() => (isAdmitted ? true : undefined), 'the relay to take the page')
}

interface Relayed {
  readonly folder: string
  callTool(name: string, args: Json): Promise<Json>
}

async function relayed(contentOf: PageContent, options: Json = {}): Promise<Relayed> {
  const folder = realpathSync(mkdtempSync(join(tmpdir(), 'grs-cr922-')))
  cleanups.push(() => rmSync(folder, { recursive: true, force: true }))
  const input = new PassThrough()
  const output = new PassThrough()
  let written = ''
  output.on('data', (chunk: Buffer) => (written += chunk.toString('utf8')))
  const relay = await startMcpRelay({
    input,
    output,
    log: () => undefined,
    pageHtml: new Uint8Array(Buffer.from('<!doctype html>')),
    documentSchema: '{}',
    commandsSchema: '{}',
    saveFolder: folder,
    ...options,
  } as Parameters<typeof startMcpRelay>[0])
  cleanups.push(async () => {
    input.end()
    await relay.close()
  })
  await connectPage(relay, contentOf)
  let lastId = 0
  return {
    folder,
    async callTool(name, args) {
      const id = ++lastId
      input.write(`${JSON.stringify({ jsonrpc: '2.0', id, method: 'tools/call', params: { name, arguments: args } })}\n`)
      const answer = await until(
        () => written.split('\n').slice(0, -1).map((line) => JSON.parse(line) as Json).find((one) => one['id'] === id),
        `the answer of ${name}`,
      )
      if (answer['result'] === undefined) throw new Error(JSON.stringify(answer['error']))
      return (answer['result'] as Json)['structuredContent'] as Json
    },
  }
}

// Why: one comparison of the whole folder sees a lost, a changed and a left-over file alike.
function filesOf(folder: string): Record<string, string> {
  return Object.fromEntries(readdirSync(folder).map((name) => [name, readRepoFile(join(folder, name), 'utf8')]))
}

async function overwrite(files: Record<string, string>, failing: Partial<Record<Step, string>>): Promise<{ folder: string; answer: Json }> {
  const { folder, callTool } = await relayed(NEWER)
  for (const [name, content] of Object.entries(files)) writeFileSync(join(folder, name), content)
  for (const [step, code] of Object.entries(failing)) disk.failing.set(step, code)
  return { folder, answer: await callTool('exportJson', { fileName: 'plan.json', canOverwrite: true }) }
}

const refusalOf = (answer: Json): Json => answer['refusal'] as Json
const messageOf = (answer: Json): string => String(refusalOf(answer)['message'])

// Why: the sentences of BGQA105 question 1, choice a, letter for letter; the manuscript is compared with them, not read for them.
const THREE_SENTENCES = [
  'GoodRelax Scheduler Relay could not put the earlier content back under the name {fileName}.',
  'The earlier content is in {backupFilePath}.',
  'Tell the person to rename {backupFilePath} to {fileName} to get the earlier file back.',
]
const threeSentencesOf = (fileName: string, backupFilePath: string): string =>
  THREE_SENTENCES.join(' ').replaceAll('{fileName}', fileName).replaceAll('{backupFilePath}', backupFilePath)

// Spec: NFR-017, IMPS-2112, AG-12
describe('IMPS-2112: whichever step of the overwrite fails, plan.json keeps the earlier content under its name', () => {
  const BOTH = { 'plan.json': EARLIER, 'plan-auto-bak.json': OLDER }
  const failures: readonly (readonly [string, Partial<Record<Step, string>>, Record<string, string>])[] = [
    ['writing the temporary file (a full disk)', { writeTemporary: 'ENOSPC' }, BOTH],
    ['moving the earlier file to plain backup', { moveToBackup: 'EPERM' }, BOTH],
    ['putting the new file in place (EPERM)', { placeNew: 'EPERM' }, { 'plan.json': EARLIER }],
    ['putting the new file in place (EBUSY)', { placeNew: 'EBUSY' }, { 'plan.json': EARLIER }],
  ]

  it.each(failures)('%s', async (_step, failing, left) => {
    const { folder, answer } = await overwrite(BOTH, failing)
    expect(filesOf(folder)).toEqual(left)
    expect(answer['isAccepted']).toBe(false)
    expect(refusalOf(answer)['reason']).toBe('saveFolderUnavailable')
    expect(messageOf(answer)).toContain(`${join(folder, 'plan.json')} could not be written: Error: ${Object.values(failing)[0]}`)
    expect(messageOf(answer)).not.toContain('earlier content')
  })

  it('the plain backup goes back to its name before the temporary file is removed', async () => {
    await overwrite({ 'plan.json': EARLIER }, { placeNew: 'EPERM' })
    expect(disk.steps.filter((step) => step !== 'lookUp')).toEqual(['writeTemporary', 'moveToBackup', 'placeNew', 'restoreBackup', 'removeTemporary'])
  })

  it('a temporary file that cannot be removed either does not stop the earlier file from coming back', async () => {
    const { folder, answer } = await overwrite({ 'plan.json': EARLIER }, { placeNew: 'EPERM', removeTemporary: 'EBUSY' })
    expect(readRepoFile(join(folder, 'plan.json'), 'utf8')).toBe(EARLIER)
    expect(messageOf(answer)).toContain('EPERM')
  })

  it('after a failed save the same save succeeds and keeps the earlier content as plain backup', async () => {
    const { folder, callTool } = await relayed(NEWER)
    writeFileSync(join(folder, 'plan.json'), EARLIER)
    disk.failing.set('placeNew', 'EBUSY')
    await callTool('exportJson', { fileName: 'plan.json', canOverwrite: true })
    disk.failing.clear()
    const answer = await callTool('exportJson', { fileName: 'plan.json', canOverwrite: true })
    expect(answer['isAccepted']).toBe(true)
    expect(filesOf(folder)).toEqual({ 'plan.json': NEWER, 'plan-auto-bak.json': EARLIER })
  })

  it('a save of a new name that fails leaves a plain backup it did not make alone, and adds no sentence', async () => {
    const { folder, answer } = await overwrite({ 'plan-auto-bak.json': OLDER }, { placeNew: 'EPERM', restoreBackup: 'EPERM' })
    expect(filesOf(folder)).toEqual({ 'plan-auto-bak.json': OLDER })
    expect(disk.steps).not.toContain('restoreBackup')
    expect(messageOf(answer)).not.toContain('earlier content')
  })
})

// Spec: NFR-017, IMPS-2112, AG-12
describe('IMPS-2112, BGQA105: when plain backup cannot go back either, the refusal says where the earlier content is', () => {
  it('the earlier content stays in plain backup, and the three sentences follow the message of today', async () => {
    const { folder, callTool } = await relayed(NEWER)
    const sub = join(folder, 'sub')
    mkdirSync(sub)
    writeFileSync(join(sub, 'plan.json'), EARLIER)
    disk.failing.set('placeNew', 'EPERM').set('restoreBackup', 'EBUSY')
    const answer = await callTool('exportJson', { fileName: 'sub/plan.json', canOverwrite: true })

    expect(filesOf(sub)).toEqual({ 'plan-auto-bak.json': EARLIER })
    const place = join(sub, 'plan.json')
    const message = messageOf(answer)
    expect(message.startsWith(`${place} could not be written: Error: EPERM: `)).toBe(true)
    expect(message.endsWith(`'. ${threeSentencesOf('plan.json', join(sub, 'plan-auto-bak.json'))}`)).toBe(true)
    expect(message, 'the message tells the first failure, not the failure to go back').not.toContain('EBUSY')
  })

  it('the refusal has the same fields as a refusal without the three sentences', async () => {
    const plain = await overwrite({ 'plan.json': EARLIER }, { placeNew: 'EPERM' })
    const told = await overwrite({ 'plan.json': EARLIER }, { placeNew: 'EPERM', restoreBackup: 'EPERM' })
    expect(Object.keys(told.answer)).toEqual(Object.keys(plain.answer))
    expect(Object.keys(refusalOf(told.answer))).toEqual(Object.keys(refusalOf(plain.answer)))
    expect(refusalOf(told.answer)['reason']).toBe('saveFolderUnavailable')
    expect(refusalOf(told.answer)['saveFolderPath']).toBe(told.folder)
    expect(existsSync(join(told.folder, 'plan-auto-bak.json'))).toBe(true)
  })

  it('the manuscript holds the three sentences the owner chose, letter for letter', () => {
    const manuscript = JSON.parse(readRepoFile('docs/spec/_source/agent-api-members.json', 'utf8')) as {
      relayRefusalTexts: Record<string, { en?: string[] }>
    }
    expect(manuscript.relayRefusalTexts['backupNotRestored']?.en).toEqual(THREE_SENTENCES)
  })

  it.each([
    ['a message without a period gets one', 'It failed', 'It failed. '],
    ['a message with a period keeps the one it has', 'It failed.', 'It failed. '],
  ])('%s, then one space', (_label, message, start) => {
    const told = backupNotRestoredMessage(message, 'plan.json', '/saves/plan-auto-bak.json')
    expect(told).toBe(start + threeSentencesOf('plan.json', '/saves/plan-auto-bak.json'))
  })

  it('a file name that looks like a slot is written as it is', () => {
    const told = backupNotRestoredMessage('It failed', '{backupFilePath}.json', '/saves/x.bak')
    expect(told).toContain('under the name {backupFilePath}.json. The earlier content is in /saves/x.bak.')
  })
})

interface TwoSaves {
  readonly folder: string
  readonly first: Json
  readonly second: Json
  readonly stepsWhileHeld: readonly string[]
}

// Why: the first save stops between moving plan.json to plain backup and placing its new file; the second save is asked for there.
async function secondSaveDuringTheFirst(firstFailsWith: string | null, heldMs: number, options: Json = {}, secondName = 'plan.json'): Promise<TwoSaves> {
  const contents = ['content of the first save', 'content of the second save']
  const { folder, callTool } = await relayed(() => contents.shift() ?? 'no third save', options)
  writeFileSync(join(folder, 'plan.json'), EARLIER)
  let release = (_code: string | null): void => undefined
  disk.heldPlacing = new Promise((resolve) => (release = resolve))
  const save = (fileName: string): Promise<Json> => callTool('exportJson', { fileName, canOverwrite: true })
  const first = save('plan.json')
  await until(() => (disk.steps.includes('placeNew') ? true : undefined), 'the first save to place its file')
  const second = save(secondName)
  await Promise.race([second, new Promise((resolve) => setTimeout(resolve, heldMs))])
  const stepsWhileHeld = disk.steps.filter((step) => step !== 'lookUp')
  release(firstFailsWith)
  return { folder, first: await first, second: await second, stepsWhileHeld }
}

// Spec: NFR-017, IMPS-2112, AG-12
describe('IMPS-2112: one GoodRelax Scheduler Relay makes its saves one at a time, so a save told as done is still there', () => {
  const HELD_MS = 300

  it('a first save that fails does not put the earlier content over the file of a second save told as done', async () => {
    const { folder, first, second } = await secondSaveDuringTheFirst('EPERM', HELD_MS)
    expect(first['isAccepted']).toBe(false)
    expect(second['isAccepted']).toBe(true)
    expect(filesOf(folder)).toEqual({ 'plan.json': 'content of the second save', 'plan-auto-bak.json': EARLIER })
  })

  it('two saves told as done leave both contents: the second in plan.json, the first in plain backup', async () => {
    const { folder, first, second } = await secondSaveDuringTheFirst(null, HELD_MS)
    expect([first['isAccepted'], second['isAccepted']]).toEqual([true, true])
    expect(second['backupFilePath']).toBe(join(folder, 'plan-auto-bak.json'))
    expect(filesOf(folder)).toEqual({ 'plan.json': 'content of the second save', 'plan-auto-bak.json': 'content of the first save' })
  })

  it('a save of another name waits for its turn as well', async () => {
    const { folder, second, stepsWhileHeld } = await secondSaveDuringTheFirst('EPERM', HELD_MS, {}, 'other.json')
    expect(stepsWhileHeld).toEqual(['writeTemporary', 'moveToBackup', 'placeNew'])
    expect(second['isAccepted']).toBe(true)
    expect(filesOf(folder)).toEqual({ 'plan.json': EARLIER, 'other.json': 'content of the second save' })
  })

  it('IMPS-2114: the time a save waits for its turn does not count against the deadline for the page', async () => {
    const { second } = await secondSaveDuringTheFirst(null, HELD_MS, { callDeadlineMs: HELD_MS / 2 })
    expect(second['isAccepted']).toBe(true)
  })

  it('a save that ends in an error, not in a refusal, does not stop the next save', async () => {
    // Why: the lookup before the page is asked must pass, so the failure starts when the page is asked.
    const lookUps = [(): unknown => disk.failing.set('lookUp', 'EACCES'), (): unknown => disk.failing.delete('lookUp')]
    const { folder, callTool } = await relayed(() => {
      lookUps.shift()?.()
      return NEWER
    })
    writeFileSync(join(folder, 'plan.json'), EARLIER)
    const save = (): Promise<Json> => callTool('exportJson', { fileName: 'plan.json', canOverwrite: true })
    await expect(save()).rejects.toThrow('EACCES')
    expect(filesOf(folder)).toEqual({ 'plan.json': EARLIER })
    disk.failing.clear()
    expect((await save())['isAccepted']).toBe(true)
    expect(filesOf(folder)).toEqual({ 'plan.json': NEWER, 'plan-auto-bak.json': EARLIER })
  })
})

// Spec: NFR-017, IMPS-2114, S-654
describe('IMPS-2114: the relay waits for the page as long as S-654 says', () => {
  it('a call to a silent page sets a timer of the default of S-654', async () => {
    const settings = JSON.parse(readRepoFile('docs/spec/_source/settings.json', 'utf8')) as {
      blocks: { rows?: { id: string; default?: { num?: string } }[] }[]
    }
    const row = settings.blocks.flatMap((block) => block.rows ?? []).find((one) => one.id === 'S-654')
    const deadlineMs = Number(row?.default?.num)
    expect(deadlineMs).toBeGreaterThan(0)

    const { callTool } = await relayed(null)
    const timers = vi.spyOn(globalThis, 'setTimeout')
    callTool('readStamp', {}).catch(() => undefined)
    await until(() => timers.mock.calls.find(([, ms]) => ms === deadlineMs), `a timer of ${String(deadlineMs)} ms`)
  })
})
