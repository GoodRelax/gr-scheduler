// File: cr-954-the-relay-saves-in-the-folders-a-person-allows.contract.test: CR-959 spec-only tests: GoodRelax Scheduler Relay saves only in folders that are allowed or that the person allows (FR-401, T-773, AG-12 (9)).

import { createHash, randomBytes } from 'node:crypto'
import { chmodSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, readlinkSync, realpathSync, renameSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { connect, type Socket } from 'node:net'
import { tmpdir } from 'node:os'
import { basename, dirname, join, relative, sep } from 'node:path'
import { PassThrough } from 'node:stream'
import { pathToFileURL } from 'node:url'

import { afterEach, describe, expect, it, vi } from 'vitest'

import { startMcpRelay, type McpRelay } from '../../src/framework/mcp-relay-server/mcp-relay-server'
import { isSameOrBelow } from '../../src/framework/mcp-relay-server/save-folder-permission'
import { heldFileRefusalOf } from '../../src/framework/mcp-relay-server/saved-file'
import { readRepoFile } from '../spec-files'
import { RELAY_PAGE_VERSIONS } from './relay-page-versions'

type Json = Record<string, unknown>

// Why: a system that has no network folder answers only "missing" for one, so the calls themselves are recorded.
const fsCalls = vi.hoisted(() => [] as string[])

vi.mock('node:fs/promises', async (importOriginal) => {
  const real = (await importOriginal()) as Record<string, unknown>
  const wrapped = Object.fromEntries(
    Object.entries(real).map(([name, value]) => {
      if (typeof value !== 'function') return [name, value]
      /** @purity non-pure */
      const recorded = (...args: unknown[]): unknown => {
        for (const one of args.slice(0, 2)) if (typeof one === 'string') fsCalls.push(`${name} ${one}`)
        return (value as (...all: unknown[]) => unknown)(...args)
      }
      return [name, recorded]
    }),
  )
  return { ...wrapped, default: wrapped }
})

/** @purity semi-pure */
const networkCalls = (): string[] => fsCalls.filter((call) => /^\w+ [\\/]{2}/.test(call))

const WAIT_MS = 2000
const CALL_MS = 6000
// Why: Windows takes up to 6 s to find that a network name it has not looked up lately does not exist.
const NETWORK_CALL_MS = 20000
const POLL_MS = 20
const SETTLE_MS = 250
const WEBSOCKET_GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11'
const PAGE_HTML = new Uint8Array(Buffer.from('<!doctype html><title>t</title>\n', 'utf8'))

interface Bilingual {
  readonly ja: string
  readonly en: string
}

const MANUSCRIPT = JSON.parse(readRepoFile(join(process.cwd(), 'docs', 'spec', '_source', 'agent-api-members.json'), 'utf8')) as {
  relayQuestionTexts: {
    saveFolderPermission: Record<'question' | 'answerTitle' | 'answerDescription' | 'always' | 'once' | 'no', Bilingual>
    allowedFoldersFileHeader: Bilingual
  }
  relayRefusalTexts: Record<'saveFolderNotAllowed' | 'saveFolderQuestionNotShown' | 'saveFolderChangeStepsInExtension' | 'saveFolderChangeStepsInPlugin', { en: string[] }>
}
const ASKED = MANUSCRIPT.relayQuestionTexts.saveFolderPermission
const HEADER = MANUSCRIPT.relayQuestionTexts.allowedFoldersFileHeader

type Choice = 'always' | 'once' | 'no'
type Language = 'ja' | 'en'

/** @purity pure */
const filled = (text: string, folder: string): string => text.split('{saveFolderPath}').join(folder)

/** @purity pure */
const refusalText = (kind: 'saveFolderNotAllowed' | 'saveFolderQuestionNotShown', folder: string): string =>
  filled(MANUSCRIPT.relayRefusalTexts[kind].en.join(' '), folder)

const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms))

/** @purity non-pure */
async function until<T>(read: () => T | undefined, what: string, ms: number = WAIT_MS): Promise<T> {
  const deadline = Date.now() + ms
  for (;;) {
    const got = read()
    if (got !== undefined) return got
    if (Date.now() > deadline) throw new Error(`timed out waiting for ${what}`)
    await sleep(POLL_MS)
  }
}

interface Call {
  readonly id: number
  readonly result: Promise<Json>
}

// Why: the relay sends its own requests (roots/list, elicitation/create), so the client tells them from answers by `method`.
class StdioClient {
  readonly input = new PassThrough()
  readonly output = new PassThrough()
  readonly messages: Json[] = []
  rootUris: readonly string[] | null = []
  private nextId = 1
  private held = ''

  constructor() {
    this.output.on('data', (chunk: Buffer) => {
      this.held += chunk.toString('utf8')
      for (let at = this.held.indexOf('\n'); at >= 0; at = this.held.indexOf('\n')) {
        const message = JSON.parse(this.held.slice(0, at)) as Json
        this.held = this.held.slice(at + 1)
        this.messages.push(message)
        if (message['method'] === 'roots/list' && this.rootUris !== null) {
          this.send({ jsonrpc: '2.0', id: message['id'], result: { roots: this.rootUris.map((uri) => ({ uri })) } })
        }
      }
    })
  }

  send(message: Json): void {
    this.input.write(`${JSON.stringify(message)}\n`)
  }

  requestsOf(method: string): Json[] {
    return this.messages.filter((one) => one['method'] === method)
  }

  questions(): Json[] {
    return this.requestsOf('elicitation/create')
  }

  question(nth: number = 0, ms: number = WAIT_MS): Promise<Json> {
    return until(() => this.questions()[nth], `question ${String(nth + 1)}`, ms)
  }

  answerTo(id: number, ms: number = WAIT_MS): Promise<Json> {
    return until(() => this.messages.find((one) => one['method'] === undefined && one['id'] === id), `the answer to ${String(id)}`, ms)
  }

  request(method: string, params: Json): { id: number; answer: (ms?: number) => Promise<Json> } {
    const id = this.nextId++
    this.send({ jsonrpc: '2.0', id, method, params })
    return { id, answer: (ms) => this.answerTo(id, ms) }
  }

  start(name: string, args: Json, ms: number = CALL_MS): Call {
    const sent = this.request('tools/call', { name, arguments: args })
    const result = sent.answer(ms).then((answer) => {
      if (answer['result'] === undefined) throw new Error(`tools/call ${name} answered ${JSON.stringify(answer)}`)
      return answer['result'] as Json
    })
    result.catch(() => undefined)
    return { id: sent.id, result }
  }

  callTool(name: string, args: Json = {}): Promise<Json> {
    return this.start(name, args).result
  }
}

type Answerer = (call: Json, page: FakePage) => Json | null

class FakePage {
  readonly received: Json[] = []
  closed = false
  private frames = Buffer.alloc(0)

  constructor(
    readonly socket: Socket,
    private readonly answerer: Answerer,
  ) {
    socket.on('close', () => {
      this.closed = true
    })
    socket.on('error', () => {
      this.closed = true
    })
  }

  feed(bytes: Buffer): void {
    this.frames = Buffer.concat([this.frames, bytes])
    for (;;) {
      const bytesNow = this.frames
      if (bytesNow.length < 2) return
      let length = (bytesNow[1] ?? 0) & 0x7f
      let at = 2
      if (length === 126) {
        if (bytesNow.length < 4) return
        length = bytesNow.readUInt16BE(2)
        at = 4
      }
      const masked = ((bytesNow[1] ?? 0) & 0x80) !== 0
      const mask = masked ? bytesNow.subarray(at, at + 4) : null
      if (masked) at += 4
      if (bytesNow.length < at + length) return
      const payload = Buffer.from(bytesNow.subarray(at, at + length))
      if (mask !== null) for (let i = 0; i < payload.length; i++) payload[i] = (payload[i] ?? 0) ^ (mask[i % 4] ?? 0)
      const opcode = (bytesNow[0] ?? 0) & 0x0f
      this.frames = bytesNow.subarray(at + length)
      this.take(opcode, payload)
    }
  }

  private take(opcode: number, payload: Buffer): void {
    if (opcode === 0x8) {
      this.closed = true
      this.socket.end()
      return
    }
    if (opcode === 0x9) {
      this.sendFrame(0xa, payload)
      return
    }
    if (opcode !== 0x1) return
    const message = JSON.parse(payload.toString('utf8')) as Json
    this.received.push(message)
    if (typeof message['method'] === 'string' && message['id'] !== undefined) {
      const answer = this.answerer(message, this)
      if (answer !== null) this.send({ jsonrpc: '2.0', id: message['id'], ...answer })
    }
  }

  private sendFrame(opcode: number, payload: Buffer): void {
    if (this.closed || this.socket.destroyed) return
    const mask = randomBytes(4)
    const length = payload.length
    const head =
      length < 126
        ? Buffer.from([0x80 | opcode, 0x80 | length])
        : Buffer.from([0x80 | opcode, 0x80 | 126, length >> 8, length & 0xff])
    const body = Buffer.from(payload)
    for (let i = 0; i < body.length; i++) body[i] = (body[i] ?? 0) ^ (mask[i % 4] ?? 0)
    this.socket.write(Buffer.concat([head, mask, body]))
  }

  send(message: Json): void {
    this.sendFrame(0x1, Buffer.from(JSON.stringify(message), 'utf8'))
  }

  presentKey(key: string): void {
    this.send({ jsonrpc: '2.0', method: 'relayKeyPresented', params: { key, ...RELAY_PAGE_VERSIONS } })
  }

  callsOf(method: string): Json[] {
    return this.received.filter((one) => one['method'] === method)
  }

  drop(): void {
    this.closed = true
    this.socket.destroy()
  }
}

const sockets: Socket[] = []
const relays: McpRelay[] = []
const clients: StdioClient[] = []
const bases: string[] = []

function openSocket(port: number, answerer: Answerer): Promise<FakePage> {
  return new Promise((resolve, reject) => {
    const socket = connect(port, '127.0.0.1')
    sockets.push(socket)
    const key = randomBytes(16).toString('base64')
    let held = Buffer.alloc(0)
    const timer = setTimeout(() => reject(new Error('the upgrade timed out')), WAIT_MS)
    const onData = (chunk: Buffer): void => {
      held = Buffer.concat([held, chunk])
      const end = held.indexOf('\r\n\r\n')
      if (end < 0) return
      socket.off('data', onData)
      clearTimeout(timer)
      const status = Number(/^HTTP\/1\.1 (\d{3})/.exec(held.toString('latin1'))?.[1] ?? '0')
      const accept = createHash('sha1').update(key + WEBSOCKET_GUID).digest('base64')
      if (status !== 101 || !held.toString('latin1').includes(accept)) {
        reject(new Error(`the upgrade was refused: HTTP ${String(status)}`))
        return
      }
      const page = new FakePage(socket, answerer)
      socket.on('data', (bytes: Buffer) => page.feed(bytes))
      page.feed(held.subarray(end + 4))
      resolve(page)
    }
    socket.on('data', onData)
    socket.on('error', reject)
    socket.write(
      [
        'GET / HTTP/1.1',
        `Host: 127.0.0.1:${String(port)}`,
        `Origin: http://127.0.0.1:${String(port)}`,
        'Upgrade: websocket',
        'Connection: Upgrade',
        `Sec-WebSocket-Key: ${key}`,
        'Sec-WebSocket-Version: 13',
        '',
        '',
      ].join('\r\n'),
    )
  })
}

interface Folders {
  readonly base: string
  readonly save: string
  readonly home: string
  readonly list: string
  readonly a: string
  readonly b: string
  readonly c: string
}

/** @purity non-pure */
function foldersOf(): Folders {
  const base = realpathSync(mkdtempSync(join(tmpdir(), 'grs-954-')))
  bases.push(base)
  const home = join(base, 'home')
  const folders = {
    base,
    save: join(base, '\u30c9\u30ad\u30e5\u30e1\u30f3\u30c8', 'GRS'),
    home,
    list: join(home, '.gr-scheduler', 'allowed-save-folders.txt'),
    a: join(base, '\u6848\u4ef6A'),
    b: join(base, '\u6848\u4ef6B'),
    c: join(base, '\u6848\u4ef6C'),
  }
  for (const folder of [folders.home, folders.a, folders.b, folders.c]) mkdirSync(folder)
  return folders
}

/** @purity non-pure */
function writeList(folders: Folders, text: string): void {
  mkdirSync(dirname(folders.list), { recursive: true })
  writeFileSync(folders.list, text)
}

/** @purity semi-pure */
const listText = (folders: Folders): string | null => (existsSync(folders.list) ? readFileSync(folders.list, 'utf8') : null)

/** @purity semi-pure */
const listedLines = (folders: Folders): string[] => (listText(folders) ?? '').split(/\r?\n/).filter((line) => line !== '')

/** @purity semi-pure */
function filesUnder(dir: string): string[] {
  if (!existsSync(dir)) return []
  return readdirSync(dir, { withFileTypes: true })
    .flatMap((entry) => (entry.isDirectory() ? [`${entry.name}/`, ...filesUnder(join(dir, entry.name)).map((one) => `${entry.name}/${one}`)] : [entry.name]))
    .sort()
}

interface Bench {
  readonly folders: Folders
  readonly relay: McpRelay
  readonly client: StdioClient
  readonly page: FakePage | null
  readonly logs: string[]
}

interface Setting {
  readonly folders?: Folders
  readonly capabilities?: Json
  readonly rootUris?: readonly string[] | null
  readonly options?: Json
  readonly hasPage?: boolean
  /** @purity non-pure */
  readonly beforeAnswer?: (method: string) => void
}

const ASKABLE: Json = { roots: {}, elicitation: {} }

const CONTENT: Readonly<Record<string, string>> = { exportJson: '{"plan":1}', exportMspdi: '<Project/>' }

/** @purity non-pure */
async function benchOf(setting: Setting = {}): Promise<Bench> {
  const folders = setting.folders ?? foldersOf()
  const client = new StdioClient()
  clients.push(client)
  client.rootUris = setting.rootUris === undefined ? [] : setting.rootUris
  const logs: string[] = []
  const relay = await startMcpRelay({
    input: client.input,
    output: client.output,
    log: (line: string) => logs.push(line),
    pageHtml: PAGE_HTML,
    documentSchema: '{"title":"test schema"}\n',
    commandsSchema: '{"title":"test commands schema"}',
    saveFolder: folders.save,
    homeFolder: folders.home,
    locale: 'en-US',
    ...setting.options,
  } as Parameters<typeof startMcpRelay>[0])
  relays.push(relay)
  await client.request('initialize', {
    protocolVersion: '2025-06-18',
    capabilities: setting.capabilities ?? ASKABLE,
    clientInfo: { name: 'agent under test', version: '1' },
  }).answer()
  client.send({ jsonrpc: '2.0', method: 'notifications/initialized' })
  if (setting.hasPage === false) return { folders, relay, client, page: null, logs }
  const page = await openSocket(relay.port, (call) => {
    const method = String(call['method'])
    setting.beforeAnswer?.(method)
    const content = CONTENT[method]
    return content === undefined ? { result: '1.0-fake' } : { result: { isAccepted: true, exportedContent: content } }
  })
  page.presentKey(relay.pageUrl.slice(relay.pageUrl.indexOf('#') + 1))
  const deadline = Date.now() + WAIT_MS
  while (reasonOf(await client.callTool('pageAgentApiVersion')) === 'pageNotConnected') {
    if (Date.now() > deadline) throw new Error('the relay never took the page')
    await sleep(POLL_MS)
  }
  return { folders, relay, client, page, logs }
}

/** @purity pure */
const structuredOf = (result: Json): Json => result['structuredContent'] as Json

/** @purity pure */
const refusalOf = (result: Json): Json | undefined => (structuredOf(result) as { refusal?: Json } | undefined)?.refusal

/** @purity pure */
const reasonOf = (result: Json): unknown => refusalOf(result)?.['reason']

/** @purity pure */
const paramsOf = (question: Json): Json => question['params'] as Json

/** @purity pure */
function answerFieldOf(question: Json): { name: string; field: Json } {
  const schema = paramsOf(question)['requestedSchema'] as { properties: Record<string, Json> }
  const entries = Object.entries(schema.properties)
  expect(entries, 'the form has one choice').toHaveLength(1)
  const [name, field] = entries[0] as [string, Json]
  return { name, field }
}

// Why: the spec names the choices by their words, not by the values of the enum, so the value is found by the word.
/** @purity non-pure */
function reply(client: StdioClient, question: Json, choice: Choice, language: Language = 'en'): void {
  const { name, field } = answerFieldOf(question)
  const at = (field['enumNames'] as string[]).indexOf(ASKED[choice][language])
  expect(at, `the question offers ${choice}`).toBeGreaterThanOrEqual(0)
  client.send({ jsonrpc: '2.0', id: question['id'], result: { action: 'accept', content: { [name]: (field['enum'] as string[])[at] } } })
}

/** @purity pure */
function expectSaved(result: Json, path: string): void {
  expect(structuredOf(result)).toMatchObject({ isAccepted: true, savedFilePath: path })
}

/** @purity pure */
function expectNotAllowed(result: Json, folder: string): void {
  expect(result['isError']).not.toBe(true)
  expect(structuredOf(result)['isAccepted']).toBe(false)
  expect(reasonOf(result)).toBe('saveFolderNotAllowed')
  expect(refusalOf(result)?.['saveFolderPath']).toBe(folder)
}

/** @purity pure */
const rootOf = (folder: string): string => pathToFileURL(folder).href

/** @purity non-pure */
function linked(target: string, at: string): void {
  symlinkSync(target, at, 'junction')
}

/** @purity non-pure */
const exportTo = (bench: Bench, fileName: string, more: Json = {}): Call => bench.client.start('exportJson', { fileName, ...more })

afterEach(async () => {
  for (const socket of sockets.splice(0)) socket.destroy()
  for (const relay of relays.splice(0)) await Promise.race([relay.close(), sleep(WAIT_MS)])
  for (const client of clients.splice(0)) client.input.end()
  for (const base of bases.splice(0)) rmSync(base, { recursive: true, force: true })
})

const PLAN = '\u8a08\u753b.json'
const SETTINGS_LINK = '\u8a2d\u5b9a'
const MONTHLY = '\u6708\u6b21'

// Spec: IMPS-2279, IMPS-2280
describe('SCN-497 the relay saves into a folder that is allowed without asking', () => {
  const places: readonly (readonly [string, (f: Folders) => string, (f: Folders) => string])[] = [
    ['a name without a folder', () => PLAN, (f) => join(f.save, PLAN)],
    ['the full path in the save folder', (f) => join(f.save, PLAN), (f) => join(f.save, PLAN)],
    ['the full path in the opened folder', (f) => join(f.a, PLAN), (f) => join(f.a, PLAN)],
    ['the full path below the opened folder', (f) => join(f.a, MONTHLY, PLAN), (f) => join(f.a, MONTHLY, PLAN)],
    ['the full path in a listed folder', (f) => join(f.b, PLAN), (f) => join(f.b, PLAN)],
  ]

  it.each(places)('SCN-497 %s', async (_label, named, written) => {
    const folders = foldersOf()
    writeList(folders, `${folders.b}\n`)
    const bench = await benchOf({ folders, rootUris: [rootOf(folders.a)] })
    expectSaved(await exportTo(bench, named(folders)).result, written(folders))
    expect(readFileSync(written(folders), 'utf8')).toBe(CONTENT['exportJson'])
    expect(bench.client.questions()).toEqual([])
  })

  it.skipIf(process.platform !== 'win32')('SCN-497 on Windows the full path in the opened folder with upper and lower case swapped', async () => {
    const folders = foldersOf()
    const opened = join(folders.base, 'Plans')
    mkdirSync(opened)
    const bench = await benchOf({ folders, rootUris: [rootOf(opened)] })
    const result = await exportTo(bench, join(folders.base, 'pLANS', PLAN)).result
    expect(structuredOf(result)['isAccepted']).toBe(true)
    expect(readFileSync(join(opened, PLAN), 'utf8')).toBe(CONTENT['exportJson'])
    expect(bench.client.questions()).toEqual([])
  })

  // Why: no other system can follow a network path, so only the permission is checked: nobody is asked and it is not refused for want of it.
  it.each([
    ['the folder itself', `\\\\server\\share\\plans\\${PLAN}`],
    ['below it in other letter case', `\\\\SERVER\\Share\\PLANS\\may\\${PLAN}`],
  ])('IMPS-2281: a listed network folder is compared by its letters and nobody is asked (%s)', async (_label, fileName) => {
    const folders = foldersOf()
    writeList(folders, '\\\\server\\share\\plans\n')
    const bench = await benchOf({ folders, options: { platform: 'win32' } })
    const result = await bench.client.start('exportJson', { fileName }, NETWORK_CALL_MS).result
    expect(reasonOf(result)).not.toBe('saveFolderNotAllowed')
    expect(bench.client.questions()).toEqual([])
    if (process.platform !== 'win32') expect(existsSync(fileName)).toBe(false)
  }, NETWORK_CALL_MS + WAIT_MS)
})

// Spec: IMPS-2282, IMPS-2283
describe('SCN-498 the relay asks the person before it saves into a folder that is not allowed', () => {
  const answers: readonly (readonly [Choice, boolean, boolean, boolean])[] = [
    ['always', true, true, false],
    ['once', true, false, true],
    ['no', false, false, true],
  ]

  it.each(answers)('SCN-498 the person chooses %s', async (choice, isWritten, isListed, isAskedAgain) => {
    const bench = await benchOf()
    const { folders, client } = bench
    const target = join(folders.c, PLAN)
    const first = exportTo(bench, target)
    const question = await client.question()
    expect(paramsOf(question)['message']).toContain(folders.c)
    expect(answerFieldOf(question).field['enumNames']).toEqual([ASKED.always.en, ASKED.once.en, ASKED.no.en])
    reply(client, question, choice)
    const result = await first.result
    if (isWritten) expectSaved(result, target)
    else expectNotAllowed(result, folders.c)
    expect(existsSync(target)).toBe(isWritten)
    if (isListed) expect(listedLines(folders)).toContain(folders.c)
    else expect(listText(folders)).toBeNull()

    const second = exportTo(bench, target, { canOverwrite: true })
    if (isAskedAgain) reply(client, await client.question(1), 'once')
    expectSaved(await second.result, target)
    expect(client.questions()).toHaveLength(isAskedAgain ? 2 : 1)
  })
})

// Spec: IMPS-2285
describe('SCN-499 a line the person removes from the list takes the permission back', () => {
  it('SCN-499 after the line of the folder is removed the running relay asks again', async () => {
    const folders = foldersOf()
    writeList(folders, `${folders.a}\n${folders.b}\n`)
    const bench = await benchOf({ folders })
    expectSaved(await exportTo(bench, join(folders.b, 'before.json')).result, join(folders.b, 'before.json'))
    expect(bench.client.questions()).toEqual([])
    writeList(folders, `${folders.a}\n`)
    const call = exportTo(bench, join(folders.b, PLAN))
    const question = await bench.client.question()
    expect(paramsOf(question)['message']).toContain(folders.b)
    reply(bench.client, question, 'no')
    expectNotAllowed(await call.result, folders.b)
    expect(existsSync(join(folders.b, PLAN))).toBe(false)
  })
})

// Spec: IMPS-2286
describe('SCN-500 an AI app that cannot show the question saves only where it already may', () => {
  it.each([
    ['it does not declare the question ability', { roots: {} }, false],
    ['it declares the ability and answers the question with an error', ASKABLE, true],
  ] as const)('SCN-500 %s', async (_label, capabilities, isSent) => {
    const bench = await benchOf({ capabilities })
    const { folders, client } = bench
    const call = exportTo(bench, join(folders.c, PLAN))
    if (isSent) {
      const question = await client.question()
      client.send({ jsonrpc: '2.0', id: question['id'], error: { code: -32601, message: 'not supported' } })
    }
    const result = await call.result
    expectNotAllowed(result, folders.c)
    expect(refusalOf(result)?.['message']).toBe(refusalText('saveFolderQuestionNotShown', folders.c))
    const [, , nameAlone, chooseOrSaveAs] = MANUSCRIPT.relayRefusalTexts.saveFolderQuestionNotShown.en
    expect(chooseOrSaveAs).toContain('Save As')
    expect(chooseOrSaveAs).toContain("as the save folder in the relay's settings")
    for (const sentence of [nameAlone ?? '', chooseOrSaveAs ?? '']) {
      expect(sentence).not.toBe('')
      expect(refusalOf(result)?.['message']).toContain(filled(sentence, folders.c))
    }
    expect(client.questions()).toHaveLength(isSent ? 1 : 0)
    expect(filesUnder(folders.c)).toEqual([])
    expect(listText(folders)).toBeNull()
    expectSaved(await exportTo(bench, PLAN).result, join(folders.save, PLAN))
  })

  it('IMPS-2286: a client that names only the url kind of elicitation is not asked', async () => {
    const folders = foldersOf()
    const bench = await benchOf({ folders, capabilities: { roots: {}, elicitation: { url: {} } }, rootUris: [rootOf(folders.a)] })
    const result = await exportTo(bench, join(folders.c, PLAN)).result
    expectNotAllowed(result, folders.c)
    expectNotAllowed(await exportTo(bench, join(folders.a, PLAN)).result, folders.a)
    expect(bench.client.questions()).toEqual([])
    expect(bench.client.requestsOf('roots/list')).toEqual([])
  })

  it('IMPS-2282: a client that names the form kind of elicitation is asked', async () => {
    const bench = await benchOf({ capabilities: { elicitation: { form: {} } } })
    const call = exportTo(bench, join(bench.folders.c, PLAN))
    reply(bench.client, await bench.client.question(), 'once')
    expectSaved(await call.result, join(bench.folders.c, PLAN))
  })
})

// Spec: IMPS-2283
describe('SCN-501 nothing is written when the person ends without allowing', () => {
  it('SCN-501 the person closes the question', async () => {
    const bench = await benchOf()
    const { folders, client } = bench
    const call = exportTo(bench, join(folders.c, MONTHLY, PLAN))
    const question = await client.question()
    client.send({ jsonrpc: '2.0', id: question['id'], result: { action: 'cancel' } })
    expectNotAllowed(await call.result, join(folders.c, MONTHLY))
    expect(filesUnder(folders.c)).toEqual([])
    expect(listText(folders)).toBeNull()
  })

  it('SCN-501 the AI app cancels the tool call and the person then chooses always', async () => {
    const bench = await benchOf()
    const { folders, client, page } = bench
    const call = exportTo(bench, join(folders.c, MONTHLY, PLAN))
    const question = await client.question()
    client.send({ jsonrpc: '2.0', method: 'notifications/cancelled', params: { requestId: call.id } })
    await sleep(SETTLE_MS)
    reply(client, question, 'always')
    await sleep(SETTLE_MS)
    expect(filesUnder(folders.c)).toEqual([])
    expect(listText(folders)).toBeNull()
    expect(page?.callsOf('exportJson')).toEqual([])
    const next = exportTo(bench, join(folders.c, PLAN))
    reply(client, await client.question(1), 'no')
    expectNotAllowed(await next.result, folders.c)
  })

  const ENDINGS: readonly (readonly [string, Json, boolean])[] = [
    ['decline', { action: 'decline' }, true],
    ['cancel', { action: 'cancel' }, true],
    ['an accept with a value that is none of the three', { action: 'accept', content: { answer: 'maybe', choice: 'maybe' } }, false],
    ['an accept without a value', { action: 'accept', content: {} }, false],
    ['an unknown action', { action: 'later' }, false],
  ]

  it.each(ENDINGS)('IMPS-2283: %s is refused with saveFolderNotAllowed and nothing is made', async (_label, answer, isThePersonsNo) => {
    const bench = await benchOf()
    const { folders, client, page } = bench
    const call = exportTo(bench, join(folders.c, MONTHLY, PLAN))
    const question = await client.question()
    client.send({ jsonrpc: '2.0', id: question['id'], result: answer })
    const result = await call.result
    expectNotAllowed(result, join(folders.c, MONTHLY))
    if (isThePersonsNo) expect(refusalOf(result)?.['message']).toBe(refusalText('saveFolderNotAllowed', join(folders.c, MONTHLY)))
    expect(filesUnder(folders.c)).toEqual([])
    expect(listText(folders)).toBeNull()
    expect(page?.callsOf('exportJson')).toEqual([])
  })

  it('IMPS-2286: the message of a person who says no is the one for a person who did not allow', async () => {
    const bench = await benchOf()
    const call = exportTo(bench, join(bench.folders.c, PLAN))
    reply(bench.client, await bench.client.question(), 'no')
    expect(refusalOf(await call.result)?.['message']).toBe(refusalText('saveFolderNotAllowed', bench.folders.c))
  })
})

// Spec: IMPS-2281, AG-12
describe('SCN-502 a name that leaves the allowed folders is not written', () => {
  it('SCN-502 a full path with /../ is refused with badFileName and nobody is asked', async () => {
    const folders = foldersOf()
    const bench = await benchOf({ folders, rootUris: [rootOf(folders.a)] })
    const result = await exportTo(bench, `${folders.a}/../\u6848\u4ef6C/${PLAN}`).result
    expect(reasonOf(result)).toBe('badFileName')
    expect(bench.client.questions()).toEqual([])
    expect(filesUnder(folders.c)).toEqual([])
  })

  it('SCN-502 a link inside the opened folder asks with the full path of the folder it points to', async (context) => {
    const folders = foldersOf()
    try {
      linked(folders.c, join(folders.a, 'link'))
    } catch {
      context.skip()
    }
    const bench = await benchOf({ folders, rootUris: [rootOf(folders.a)] })
    const call = exportTo(bench, join(folders.a, 'link', PLAN))
    const question = await bench.client.question()
    expect(paramsOf(question)['message']).toBe(filled(ASKED.question.en, folders.c))
    reply(bench.client, question, 'no')
    expectNotAllowed(await call.result, folders.c)
    expect(filesUnder(folders.c)).toEqual([])
  })

  it('SCN-502 a folder that only starts with the name of the opened folder asks', async () => {
    const folders = foldersOf()
    const twin = `${folders.a}B`
    mkdirSync(twin)
    const bench = await benchOf({ folders, rootUris: [rootOf(folders.a)] })
    const call = exportTo(bench, join(twin, PLAN))
    const question = await bench.client.question()
    expect(paramsOf(question)['message']).toContain(twin)
    reply(bench.client, question, 'no')
    expectNotAllowed(await call.result, twin)
    expect(filesUnder(twin)).toEqual([])
  })

  it.each([
    ['backslashes', '\\\\server\\share\\plans', `\\\\server\\share\\plans\\${PLAN}`],
  ])('SCN-502 a network folder that is not allowed (%s) asks with the folder that was handed', async (_label, folder, fileName) => {
    const folders = foldersOf()
    const bench = await benchOf({ folders, rootUris: [rootOf(folders.a)], options: { platform: 'win32' } })
    const call = exportTo(bench, fileName)
    const question = await bench.client.question()
    expect(paramsOf(question)['message']).toBe(filled(ASKED.question.en, folder))
    reply(bench.client, question, 'no')
    expectNotAllowed(await call.result, folder)
  })

  // Why: the spec does not say which of the two separators the question writes for a path handed with `/`.
  it('SCN-502 a network folder that is not allowed and starts with // on Windows asks the person', async () => {
    const folders = foldersOf()
    const bench = await benchOf({ folders, rootUris: [rootOf(folders.a)], options: { platform: 'win32' } })
    const call = exportTo(bench, `//server/share/plans/${PLAN}`)
    const question = await bench.client.question()
    const folder = '\\\\server\\share\\plans'
    expect(String(paramsOf(question)['message']).split('/').join('\\')).toBe(filled(ASKED.question.en, folder))
    reply(bench.client, question, 'no')
    const result = await call.result
    expect(reasonOf(result)).toBe('saveFolderNotAllowed')
    expect(String(refusalOf(result)?.['saveFolderPath']).split('/').join('\\')).toBe(folder)
  })

  it('SCN-502 a folder that does not exist yet is not made and the question holds its full path', async () => {
    const folders = foldersOf()
    const bench = await benchOf({ folders, rootUris: [rootOf(folders.a)] })
    const call = exportTo(bench, join(folders.c, MONTHLY, PLAN))
    const question = await bench.client.question()
    expect(paramsOf(question)['message']).toBe(filled(ASKED.question.en, join(folders.c, MONTHLY)))
    expect(existsSync(join(folders.c, MONTHLY))).toBe(false)
    reply(bench.client, question, 'no')
    expectNotAllowed(await call.result, join(folders.c, MONTHLY))
    expect(filesUnder(folders.c)).toEqual([])
  })

  const DOT_NAMES: readonly (readonly [string, (f: Folders) => string, boolean, Json])[] = [
    ['.mcp.json in the opened folder', (f) => join(f.a, '.mcp.json'), false, {}],
    ['.claude/settings.json below the opened folder', (f) => join(f.a, '.claude', 'settings.json'), false, {}],
    ['.claude/settings.json below the opened folder, where the file exists', (f) => join(f.a, '.claude', 'settings.json'), true, {}],
    ['.claude/settings.json below the opened folder, where the file exists, with canOverwrite', (f) => join(f.a, '.claude', 'settings.json'), true, { canOverwrite: true }],
    ['.claude/settings.json below a listed folder', (f) => join(f.b, '.claude', 'settings.json'), false, {}],
    ['.claude/settings.json below a listed folder, where the file exists, with canOverwrite', (f) => join(f.b, '.claude', 'settings.json'), true, { canOverwrite: true }],
  ]

  it.each(DOT_NAMES)('SCN-502 %s is refused with badFileName and nobody is asked', async (_label, make, isThere, more) => {
    const folders = foldersOf()
    writeList(folders, `${folders.b}\n`)
    const target = make(folders)
    if (isThere) {
      mkdirSync(dirname(target), { recursive: true })
      writeFileSync(target, 'the old content')
    }
    const before = [filesUnder(folders.a), filesUnder(folders.b)]
    const bench = await benchOf({ folders, rootUris: [rootOf(folders.a)] })
    const result = await exportTo(bench, target, more).result
    expect(reasonOf(result)).toBe('badFileName')
    expect(bench.client.questions()).toEqual([])
    expect([filesUnder(folders.a), filesUnder(folders.b)]).toEqual(before)
    if (isThere) expect(readFileSync(target, 'utf8')).toBe('the old content')
  })

  it.each([
    ['in the save folder', (f: Folders) => join(f.save, '.plan.json')],
    ['in a folder that is not allowed', (f: Folders) => join(f.c, '.plan.json')],
  ])('IMPS-2281: a full path whose file name starts with a dot %s is refused with badFileName and nobody is asked', async (_label, make) => {
    const bench = await benchOf()
    const target = make(bench.folders)
    const result = await exportTo(bench, target).result
    expect(reasonOf(result)).toBe('badFileName')
    expect(bench.client.questions()).toEqual([])
    expect(existsSync(target)).toBe(false)
  })

  it.each([
    ['the opened folder', true],
    ['a listed folder', false],
  ])('IMPS-2281: a folder starting with a dot above %s is not a reason to refuse', async (_label, isOpened) => {
    const folders = foldersOf()
    const project = join(folders.base, '.work', 'project')
    mkdirSync(project, { recursive: true })
    if (!isOpened) writeList(folders, `${project}\n`)
    const bench = await benchOf({ folders, rootUris: isOpened ? [rootOf(project)] : [] })
    expectSaved(await exportTo(bench, join(project, PLAN)).result, join(project, PLAN))
    expect(bench.client.questions()).toEqual([])
  })

  it.skipIf(process.platform === 'win32')('SCN-502 a link to a folder with a line break in its name is refused with badFileName and nobody is asked', async () => {
    const folders = foldersOf()
    const broken = join(folders.base, 'line\nbreak')
    mkdirSync(broken)
    linked(broken, join(folders.a, 'link'))
    const bench = await benchOf({ folders, rootUris: [rootOf(folders.a)] })
    const result = await exportTo(bench, join(folders.a, 'link', PLAN)).result
    expect(reasonOf(result)).toBe('badFileName')
    expect(bench.client.questions()).toEqual([])
    expect(filesUnder(broken)).toEqual([])
  })

  // Why: the Given of the scenario; a link that the platform cannot make skips the case.
  /** @purity non-pure */
  async function scenario502(skip: () => void): Promise<{ bench: Bench; d: string; worktree: string }> {
    const folders = foldersOf()
    const d = join(folders.base, '\u6848\u4ef6D')
    const worktree = join(d, '.claude', 'worktrees', 'x')
    mkdirSync(worktree, { recursive: true })
    writeList(folders, `${d}\n`)
    mkdirSync(join(folders.a, '.claude'))
    writeFileSync(join(folders.a, '.claude', 'settings.json'), 'the old content')
    try {
      linked(join(folders.a, '.claude'), join(folders.a, SETTINGS_LINK))
    } catch {
      skip()
    }
    const bench = await benchOf({ folders, rootUris: [rootOf(folders.a), rootOf(worktree)] })
    return { bench, d, worktree }
  }

  const NEW_REFUSED: readonly (readonly [string, (f: Folders, d: string) => string])[] = [
    ['the full path of settings.json below the link to .claude', (f) => join(f.a, SETTINGS_LINK, 'settings.json')],
    ['a relative name of .claude/settings.json below the save folder', () => '.claude/settings.json'],
    ['the full path of .claude/settings.json below the listed folder', (_f, d) => join(d, '.claude', 'settings.json')],
  ]

  it.for(NEW_REFUSED)('SCN-502 %s is refused with badFileName and nobody is asked', async ([, make], context) => {
    const { bench, d } = await scenario502(() => context.skip())
    const { folders, client } = bench
    const result = await exportTo(bench, make(folders, d)).result
    expect(reasonOf(result)).toBe('badFileName')
    expect(client.questions()).toEqual([])
    expect(readFileSync(join(folders.a, '.claude', 'settings.json'), 'utf8')).toBe('the old content')
    expect(filesUnder(join(folders.a, '.claude'))).toEqual(['settings.json'])
    expect(existsSync(join(d, '.claude', 'settings.json'))).toBe(false)
    expect(filesUnder(folders.save)).toEqual([])
  })

  it('SCN-502 the full path in the opened folder below .claude of the listed folder is written without asking', async (context) => {
    const { bench, worktree } = await scenario502(() => context.skip())
    expectSaved(await exportTo(bench, join(worktree, PLAN)).result, join(worktree, PLAN))
    expect(readFileSync(join(worktree, PLAN), 'utf8')).toBe(CONTENT['exportJson'])
    expect(bench.client.questions()).toEqual([])
  })

  const BEFORE_EXISTS: readonly (readonly [string, (f: Folders) => string, (f: Folders) => string, Json])[] = [
    ['a full path in an opened folder', (f) => join(f.a, '.plan.json'), (f) => join(f.a, '.plan.json'), ASKABLE],
    ['a full path in a folder that is not allowed', (f) => join(f.c, '.plan.json'), (f) => join(f.c, '.plan.json'), ASKABLE],
    ['a relative name .plan.json, client that can be asked', () => '.plan.json', (f) => join(f.save, '.plan.json'), ASKABLE],
    ['a relative name .plan.json, client that cannot be asked', () => '.plan.json', (f) => join(f.save, '.plan.json'), { roots: {} }],
    ['a relative name .claude/settings.json, client that can be asked', () => '.claude/settings.json', (f) => join(f.save, '.claude', 'settings.json'), ASKABLE],
    ['a relative name .claude/settings.json, client that cannot be asked', () => '.claude/settings.json', (f) => join(f.save, '.claude', 'settings.json'), { roots: {} }],
  ]

  it.each(BEFORE_EXISTS)('IMPS-2279: a dot name that exists answers badFileName, not fileExists: %s', async (_label, named, at, capabilities) => {
    const folders = foldersOf()
    const target = at(folders)
    mkdirSync(dirname(target), { recursive: true })
    writeFileSync(target, 'the old content')
    const bench = await benchOf({ folders, capabilities, rootUris: [rootOf(folders.a)] })
    const result = await exportTo(bench, named(folders)).result
    expect(reasonOf(result)).toBe('badFileName')
    expect(bench.client.questions()).toEqual([])
    expect(readFileSync(target, 'utf8')).toBe('the old content')
    expect(readdirSync(dirname(target))).toEqual([basename(target)])
  })

  it.each([
    ['a client that can be asked', ASKABLE],
    ['a client that cannot be asked', { roots: {} }],
  ] as const)('IMPS-2281: a refused relative name makes no folder (%s)', async (_label, capabilities) => {
    const bench = await benchOf({ capabilities })
    for (const fileName of ['.claude/settings.json', 'sub/.hidden/plan.json', 'sub/.plan.json']) {
      expect(reasonOf(await exportTo(bench, fileName).result), fileName).toBe('badFileName')
    }
    expect(bench.client.questions()).toEqual([])
    expect([existsSync(bench.folders.save), filesUnder(bench.folders.save)]).toEqual([false, []])
  })

  it('IMPS-2281: for a relative name only the save folder counts, so a dot folder above it is not a reason to refuse', async () => {
    const folders = foldersOf()
    const save = join(folders.b, '.claude', 'save')
    writeList(folders, `${folders.b}\n`)
    const bench = await benchOf({ folders, options: { saveFolder: save } })
    expectSaved(await exportTo(bench, PLAN).result, join(save, PLAN))
    expect(bench.client.questions()).toEqual([])
  })

  it('IMPS-2281: a link whose target file name starts with a dot, in a folder that is not allowed, is refused with badFileName and nobody is asked', async (context) => {
    const folders = foldersOf()
    const target = join(folders.c, '.secret.json')
    writeFileSync(target, 'the old content')
    try {
      symlinkSync(target, join(folders.c, PLAN), 'file')
    } catch {
      context.skip()
    }
    const bench = await benchOf({ folders })
    const result = await exportTo(bench, join(folders.c, PLAN)).result
    expect(reasonOf(result)).toBe('badFileName')
    expect(bench.client.questions()).toEqual([])
    expect(readFileSync(target, 'utf8')).toBe('the old content')
  })

  it('IMPS-2281: Windows ignores upper and lower case and other systems do not', () => {
    expect(isSameOrBelow('win32', ['C:', 'Work', 'Plans'].join('\\'), ['c:', 'work', 'plans'].join('\\'))).toBe(true)
    expect(isSameOrBelow('win32', ['C:', 'Work', 'Plans'].join('\\'), ['c:', 'WORK', 'plans', 'May'].join('\\'))).toBe(true)
    expect(isSameOrBelow('win32', '\\\\Server\\Share\\Plans', '\\\\server\\share\\plans\\may')).toBe(true)
    expect(isSameOrBelow('linux', '/work/Plans', '/work/plans')).toBe(false)
    expect(isSameOrBelow('linux', '/work/plans', '/work/plans/may')).toBe(true)
  })

  it('IMPS-2281: folders are compared name by name, not by the letters at the start', () => {
    expect(isSameOrBelow('win32', ['C:', 'plans'].join('\\'), ['C:', 'plans2'].join('\\'))).toBe(false)
    expect(isSameOrBelow('win32', ['C:', 'plans'].join('\\'), ['c:', 'PLANSB', 'sub'].join('\\'))).toBe(false)
    expect(isSameOrBelow('linux', '/work/plans', '/work/plansB')).toBe(false)
    expect(isSameOrBelow('linux', '/work/plans/may', '/work/plans')).toBe(false)
    expect(isSameOrBelow('win32', ['C:', 'plans'].join('\\'), ['D:', 'plans'].join('\\'))).toBe(false)
  })

  it('IMPS-2281: a folder swapped for a link after the permission is refused with badFileName and nothing outside is written', async (context) => {
    const folders = foldersOf()
    const sub = join(folders.a, 'sub')
    mkdirSync(sub)
    try {
      linked(folders.c, join(folders.base, 'probe'))
    } catch {
      context.skip()
    }
    let isSwapped = false
    const bench = await benchOf({
      folders,
      rootUris: [rootOf(folders.a)],
      beforeAnswer: (method) => {
        if (method !== 'exportJson' || isSwapped) return
        isSwapped = true
        renameSync(sub, join(folders.base, 'moved'))
        linked(folders.c, sub)
      },
    })
    const result = await exportTo(bench, join(sub, PLAN)).result
    expect(isSwapped).toBe(true)
    expect(reasonOf(result)).toBe('badFileName')
    expect(filesUnder(folders.c)).toEqual([])
  })
})

// Spec: IMPS-2281, IMPS-2284
describe('SCN-643 a folder of the list whose real path is no longer the path of its line is not allowed', () => {
  /** @purity non-pure */
  async function allowedThenLinked(skip: () => void, to: (f: Folders) => string): Promise<{ bench: Bench; plans: string; target: string }> {
    const folders = foldersOf()
    const plans = join(folders.c, '\u56f3\u9762')
    mkdirSync(plans)
    const bench = await benchOf({ folders, rootUris: [rootOf(folders.a)] })
    const first = exportTo(bench, join(plans, 'first.json'))
    reply(bench.client, await bench.client.question(), 'always')
    expectSaved(await first.result, join(plans, 'first.json'))
    const target = to(folders)
    mkdirSync(target, { recursive: true })
    renameSync(plans, join(folders.base, 'moved'))
    try {
      linked(target, plans)
    } catch {
      skip()
    }
    return { bench, plans, target }
  }

  it('SCN-643 after the allowed folder becomes a link the next save asks about the folder it leads to, and no writes nothing there', async (context) => {
    const { bench, plans, target } = await allowedThenLinked(() => context.skip(), (f) => f.b)
    const call = exportTo(bench, join(plans, PLAN))
    const question = await bench.client.question(1)
    expect(paramsOf(question)['message']).toBe(filled(ASKED.question.en, target))
    reply(bench.client, question, 'no')
    expectNotAllowed(await call.result, target)
    expect(filesUnder(target)).toEqual([])
  })

  it('IMPS-2281: after the folder becomes a link to a .claude folder, canOverwrite does not replace settings.json', async (context) => {
    const { bench, plans, target } = await allowedThenLinked(() => context.skip(), (f) => join(f.base, 'secret', '.claude'))
    writeFileSync(join(target, 'settings.json'), 'the old content')
    const call = exportTo(bench, join(plans, 'settings.json'), { canOverwrite: true })
    const question = await bench.client.question(1)
    expect(paramsOf(question)['message']).toBe(filled(ASKED.question.en, target))
    reply(bench.client, question, 'no')
    expectNotAllowed(await call.result, target)
    expect(readFileSync(join(target, 'settings.json'), 'utf8')).toBe('the old content')
    expect(filesUnder(target)).toEqual(['settings.json'])
  })

  it('IMPS-2284: always for a folder reached through a link writes the path the link leads to', async (context) => {
    const folders = foldersOf()
    try {
      linked(folders.c, join(folders.b, 'link'))
    } catch {
      context.skip()
    }
    const bench = await benchOf({ folders })
    const call = exportTo(bench, join(folders.b, 'link', PLAN))
    reply(bench.client, await bench.client.question(), 'always')
    expectSaved(await call.result, join(folders.c, PLAN))
    expect(listedLines(folders).at(-1)).toBe(folders.c)
  })

  it('IMPS-2281: a line of the list with a separator at its end still counts', async () => {
    const folders = foldersOf()
    writeList(folders, `${folders.b}${sep}\n`)
    const bench = await benchOf({ folders })
    expectSaved(await exportTo(bench, join(folders.b, PLAN)).result, join(folders.b, PLAN))
    expect(bench.client.questions()).toEqual([])
  })

  it('IMPS-2281: a line whose folder is unchanged and a line whose folder is not there yet still save without a question', async () => {
    const folders = foldersOf()
    const later = join(folders.c, 'later')
    writeList(folders, `${folders.b}\n${later}\n`)
    const bench = await benchOf({ folders })
    expectSaved(await exportTo(bench, join(folders.b, PLAN)).result, join(folders.b, PLAN))
    expectSaved(await exportTo(bench, join(later, PLAN)).result, join(later, PLAN))
    expect(bench.client.questions()).toEqual([])
  })
})

// Spec: IMPS-2281
describe('SCN-502 a link that cannot be followed on the way to the folder is refused with badFileName', () => {
  /** @purity non-pure */
  const dead = (f: Folders, at: string): void => linked(join(f.base, 'none'), at)

  const WAYS: readonly (readonly [string, (f: Folders) => void, (f: Folders) => string])[] = [
    ['a link to no folder in a folder that is not allowed', (f) => dead(f, join(f.c, 'link')), (f) => join(f.c, 'link', PLAN)],
    ['a link to no folder in the opened folder', (f) => dead(f, join(f.a, 'link')), (f) => join(f.a, 'link', PLAN)],
    ['a link to no folder in the middle of the path', (f) => dead(f, join(f.c, 'link')), (f) => join(f.c, 'link', 'sub', PLAN)],
    ['a loop of links', (f) => linked(join(f.c, 'loop'), join(f.c, 'loop')), (f) => join(f.c, 'loop', PLAN)],
    ['a link to no folder in the save folder, for a relative name', (f) => { mkdirSync(f.save, { recursive: true }); dead(f, join(f.save, 'link')) }, () => `link/${PLAN}`],
    ['a loop of links in the save folder, for a relative name', (f) => { mkdirSync(f.save, { recursive: true }); linked(join(f.save, 'loop'), join(f.save, 'loop')) }, () => `loop/sub/${PLAN}`],
  ]

  it.for(WAYS.flatMap(([label, make, named]) => [[label, 'can', make, named, ASKABLE] as const, [label, 'cannot', make, named, { roots: {} }] as const]))(
    'SCN-502 %s is refused and nobody is asked (a client that %s be asked)',
    async ([, , make, named, capabilities], context) => {
      const folders = foldersOf()
      try {
        make(folders)
      } catch {
        context.skip()
      }
      const before = [filesUnder(folders.a), filesUnder(folders.c), filesUnder(folders.save)]
      const bench = await benchOf({ folders, capabilities, rootUris: [rootOf(folders.a)] })
      const result = await exportTo(bench, named(folders)).result
      expect(reasonOf(result)).toBe('badFileName')
      expect(bench.client.questions()).toEqual([])
      expect([filesUnder(folders.a), filesUnder(folders.c), filesUnder(folders.save)]).toEqual(before)
      expect(existsSync(join(folders.base, 'none'))).toBe(false)
    },
  )

  const NAMED: readonly (readonly [string, (f: Folders) => string])[] = [
    ['a name alone', () => PLAN],
    ['the full path of a file in the save folder', (f) => join(f.save, PLAN)],
  ]
  const SETTINGS: readonly (readonly [string, (f: Folders) => string])[] = [
    ['SCN-644 when the save folder is the link to nothing', (f) => f.save],
    ['IMPS-2281: when the folder above the save folder is the link to nothing', (f) => dirname(f.save)],
  ]

  it.for(SETTINGS.flatMap(([when, at]) => NAMED.map(([label, named]) => [when, label, at, named] as const)))(
    '%s, %s is refused with saveFolderUnavailable, nobody is asked and nothing is made',
    async ([, , at, named], context) => {
      const folders = foldersOf()
      mkdirSync(dirname(at(folders)), { recursive: true })
      try {
        dead(folders, at(folders))
      } catch {
        context.skip()
      }
      const before = filesUnder(folders.base)
      const bench = await benchOf({ folders })
      const result = await exportTo(bench, named(folders)).result
      expect(reasonOf(result)).toBe('saveFolderUnavailable')
      expect(bench.client.questions()).toEqual([])
      expect(filesUnder(folders.base)).toEqual(before)
    },
  )

  it('IMPS-2281: a full path that is not below the save folder, through the dead link above the save folder, is refused with badFileName', async (context) => {
    const folders = foldersOf()
    const above = dirname(folders.save)
    try {
      dead(folders, above)
    } catch {
      context.skip()
    }
    const before = filesUnder(folders.base)
    const bench = await benchOf({ folders })
    const result = await exportTo(bench, join(above, 'other', PLAN)).result
    expect(reasonOf(result)).toBe('badFileName')
    expect(bench.client.questions()).toEqual([])
    expect(filesUnder(folders.base)).toEqual(before)
  })

  it('SCN-502 a link to a folder whose name holds U+200B is refused with badFileName and nobody is asked', async (context) => {
    const folders = foldersOf()
    const unseen = join(folders.base, 'pla\u200bns')
    mkdirSync(unseen)
    try {
      linked(unseen, join(folders.a, 'link'))
    } catch {
      context.skip()
    }
    const bench = await benchOf({ folders, rootUris: [rootOf(folders.a)] })
    expect(reasonOf(await exportTo(bench, join(folders.a, 'link', PLAN)).result)).toBe('badFileName')
    expect(bench.client.questions()).toEqual([])
    expect(filesUnder(unseen)).toEqual([])
  })

  // Why: the folder the relay was started in gives the drive, so a made-up one on another drive is put in its place.
  it('SCN-502 on Windows a path without a drive letter asks about the folder on the drive the relay was started on', async () => {
    const bench = await benchOf({ options: { platform: 'win32' } })
    const started = vi.spyOn(process, 'cwd').mockReturnValue(['D:', 'started'].join('\\'))
    try {
      const call = exportTo(bench, '/reports/plan.json')
      const question = await bench.client.question()
      const folder = ['D:', 'reports'].join('\\')
      expect(paramsOf(question)['message']).toBe(filled(ASKED.question.en, folder))
      reply(bench.client, question, 'no')
      expectNotAllowed(await call.result, folder)
    } finally {
      started.mockRestore()
    }
  })
})

// Spec: IMPS-2283
describe('IMPS-2283: a save cancelled while it waits for its turn', () => {
  it('IMPS-2283: after always to the first question the cancelled save makes neither a file nor a folder', async () => {
    const bench = await benchOf()
    const { folders, client } = bench
    const first = exportTo(bench, join(folders.c, PLAN))
    const question = await client.question()
    const second = exportTo(bench, join(folders.c, 'sub', PLAN))
    await sleep(SETTLE_MS)
    client.send({ jsonrpc: '2.0', method: 'notifications/cancelled', params: { requestId: second.id } })
    await sleep(SETTLE_MS)
    reply(client, question, 'always')
    expectSaved(await first.result, join(folders.c, PLAN))
    await sleep(SETTLE_MS)
    expect(existsSync(join(folders.c, 'sub'))).toBe(false)
    expect(client.questions()).toHaveLength(1)
  })
})

// Spec: IMPS-2281
describe('SCN-502 the network folder is not touched before the permission', () => {
  const NETWORK = ['\\\\server\\share\\plans', `\\\\server\\share\\plans\\${PLAN}`] as const

  it.each([
    ['backslashes', NETWORK[1]],
    ['slashes', `//server/share/plans/${PLAN}`],
  ])('SCN-502 the path that is handed (%s) is asked about and no file system call reaches the network', async (_label, fileName) => {
    const folders = foldersOf()
    const bench = await benchOf({ folders, options: { platform: 'win32' } })
    fsCalls.length = 0
    const call = exportTo(bench, fileName)
    reply(bench.client, await bench.client.question(), 'no')
    expect(reasonOf(await call.result)).toBe('saveFolderNotAllowed')
    expect(fsCalls.length).toBeGreaterThan(0)
    expect(networkCalls()).toEqual([])
  })

  it.each([
    ['a line of the list', true],
    ['a folder the AI app answers', false],
  ])('SCN-502 a network folder that is allowed as %s is not touched for a save outside it', async (_label, isListed) => {
    const folders = foldersOf()
    if (isListed) writeList(folders, `${NETWORK[0]}\n`)
    const bench = await benchOf({ folders, options: { platform: 'win32' }, rootUris: isListed ? [] : ['file://server/share/plans'] })
    fsCalls.length = 0
    const call = exportTo(bench, join(folders.c, PLAN))
    reply(bench.client, await bench.client.question(), 'no')
    await call.result
    expect(fsCalls.length).toBeGreaterThan(0)
    expect(networkCalls()).toEqual([])
  })

  it('SCN-502 the look for a file that is there does not reach a network folder', async () => {
    fsCalls.length = 0
    expect(await heldFileRefusalOf('exportJson', NETWORK[1], 'win32')).toBeNull()
    expect(fsCalls).toEqual([])
  })
})

// Spec: IMPS-2280
describe('IMPS-2280: a root whose URI would be cut short allows nothing', () => {
  it.each(['#x', '?x'])('IMPS-2280: a root ending with %s does not allow the folder before the mark', async (tail) => {
    const folders = foldersOf()
    const bench = await benchOf({ folders, rootUris: [`${rootOf(folders.c)}${tail}`] })
    const call = exportTo(bench, join(folders.c, PLAN))
    reply(bench.client, await bench.client.question(), 'no')
    expectNotAllowed(await call.result, folders.c)
  })
})

// Why: design 3.1: the requests to the client have the form of the revisions before 2026-07-28, so the relay names none from that date on.
// Spec: IMPS-2282
describe('IMPS-2282: the revision the relay names in its answer to initialize', () => {
  it.each(['2026-07-28', '2027-01-01'])('IMPS-2282: a client that asks for %s is answered with an earlier revision', async (protocolVersion) => {
    const bench = await benchOf({ hasPage: false })
    const answer = await bench.client.request('initialize', { protocolVersion, capabilities: ASKABLE, clientInfo: { name: 'x', version: '1' } }).answer()
    const named = String((answer['result'] as Json)['protocolVersion'])
    expect(named).toMatch(/^\d{4}-\d{2}-\d{2}$/)
    expect(named < '2026-07-28').toBe(true)
  })
})

// Spec: IMPS-2287
describe('SCN-503 questions are not piled up', () => {
  it('SCN-503 two saves into one folder ask once when the person chooses always', async () => {
    const bench = await benchOf()
    const { folders, client } = bench
    const json = exportTo(bench, join(folders.c, PLAN))
    const xml = client.start('exportMspdi', { fileName: join(folders.c, '\u8a08\u753b.xml') })
    const question = await client.question()
    await sleep(SETTLE_MS)
    expect(client.questions()).toHaveLength(1)
    reply(client, question, 'always')
    expectSaved(await json.result, join(folders.c, PLAN))
    expectSaved(await xml.result, join(folders.c, '\u8a08\u753b.xml'))
    expect(client.questions()).toHaveLength(1)
  })

  it('IMPS-2287: two folders are asked one question at a time', async () => {
    const bench = await benchOf()
    const { folders, client } = bench
    const first = exportTo(bench, join(folders.c, PLAN))
    const second = exportTo(bench, join(folders.b, PLAN))
    const one = await client.question()
    await sleep(SETTLE_MS)
    expect(client.questions()).toHaveLength(1)
    reply(client, one, 'once')
    const two = await client.question(1)
    reply(client, two, 'once')
    expectSaved(await first.result, join(folders.c, PLAN))
    expectSaved(await second.result, join(folders.b, PLAN))
  })

  // Spec: IMPS-2112
  it('IMPS-2287: a save into an allowed folder is not held up while a question is open', async () => {
    const folders = foldersOf()
    writeFileSync(join(folders.a, 'old.json'), 'the old content')
    const bench = await benchOf({ folders, rootUris: [rootOf(folders.a)] })
    const waiting = exportTo(bench, join(folders.c, PLAN))
    const question = await bench.client.question()
    expectSaved(await exportTo(bench, join(folders.a, PLAN)).result, join(folders.a, PLAN))
    expectSaved(await exportTo(bench, PLAN).result, join(folders.save, PLAN))
    expectSaved(await exportTo(bench, join(folders.a, 'old.json'), { canOverwrite: true }).result, join(folders.a, 'old.json'))
    expect(readFileSync(join(folders.a, 'old-auto-bak.json'), 'utf8')).toBe('the old content')
    expect(existsSync(join(folders.c, PLAN))).toBe(false)
    reply(bench.client, question, 'once')
    expectSaved(await waiting.result, join(folders.c, PLAN))
  })
})

// Spec: IMPS-2279
describe('SCN-504 an existing file is refused before the person is asked for the folder', () => {
  it('SCN-504 without canOverwrite the save is refused with fileExists, with it the person is asked and the old content is kept', async () => {
    const bench = await benchOf()
    const { folders, client } = bench
    const target = join(folders.c, PLAN)
    writeFileSync(target, 'the old content')
    const refused = await exportTo(bench, target).result
    expect(reasonOf(refused)).toBe('fileExists')
    expect(client.questions()).toEqual([])
    expect(readFileSync(target, 'utf8')).toBe('the old content')
    const call = exportTo(bench, target, { canOverwrite: true })
    reply(client, await client.question(), 'once')
    expectSaved(await call.result, target)
    expect(readFileSync(target, 'utf8')).toBe(CONTENT['exportJson'])
    expect(readFileSync(join(folders.c, '\u8a08\u753b-auto-bak.json'), 'utf8')).toBe('the old content')
  })
})

const BEFORE = '\u524d\u306e\u8a08\u753b.json'

// Spec: IMPS-2279, IMPS-2280, IMPS-2286
describe('SCN-640 an AI app without the question ability counts neither its folders nor the list', () => {
  const places: readonly (readonly [string, (f: Folders) => string, ((f: Folders) => string) | null, ((f: Folders) => string) | null])[] = [
    ['a name without a folder', () => PLAN, (f) => join(f.save, PLAN), null],
    ['the full path below the save folder', (f) => join(f.save, MONTHLY, PLAN), (f) => join(f.save, MONTHLY, PLAN), null],
    ['the full path in the opened folder', (f) => join(f.a, PLAN), null, (f) => f.a],
    ['the full path in a listed folder', (f) => join(f.b, PLAN), null, (f) => f.b],
    ['the full path of a file that exists in the opened folder', (f) => join(f.a, BEFORE), null, (f) => f.a],
  ]

  it.each(places)('SCN-640 %s', async (_label, named, written, refused) => {
    const folders = foldersOf()
    const before = `${folders.b}\n`
    writeList(folders, before)
    writeFileSync(join(folders.a, BEFORE), 'the old content')
    const bench = await benchOf({ folders, capabilities: { roots: {} }, rootUris: [rootOf(folders.a)] })
    const result = await exportTo(bench, named(folders)).result
    if (written !== null) {
      expectSaved(result, written(folders))
      expect(readFileSync(written(folders), 'utf8')).toBe(CONTENT['exportJson'])
    }
    if (refused !== null) {
      expectNotAllowed(result, refused(folders))
      expect(refusalOf(result)?.['message']).toBe(refusalText('saveFolderQuestionNotShown', refused(folders)))
      expect(filesUnder(folders.a)).toEqual([BEFORE])
      expect(filesUnder(folders.b)).toEqual([])
    }
    expect(readFileSync(join(folders.a, BEFORE), 'utf8')).toBe('the old content')
    expect(listText(folders)).toBe(before)
    expect(bench.client.requestsOf('roots/list')).toEqual([])
    expect(bench.client.questions()).toEqual([])
  })
})

type Marker = '.claude-plugin/plugin.json' | 'manifest.json'

/** @purity non-pure */
function programFolderOf(folders: Folders, markers: readonly Marker[], content: string = '{}'): string {
  const install = join(folders.base, 'install')
  const program = join(install, 'server')
  mkdirSync(program, { recursive: true })
  for (const marker of markers) {
    mkdirSync(dirname(join(install, marker)), { recursive: true })
    writeFileSync(join(install, marker), content)
  }
  return program
}

type Steps = 'saveFolderChangeStepsInExtension' | 'saveFolderChangeStepsInPlugin'

/** @purity pure */
const notShownWith = (steps: Steps | null, folder: string): string =>
  [refusalText('saveFolderQuestionNotShown', folder), ...(steps === null ? [] : [MANUSCRIPT.relayRefusalTexts[steps].en.join(' ')])].join(' ')

/** @purity pure */
function expectOnlySteps(message: unknown, steps: Steps | null): void {
  for (const one of ['saveFolderChangeStepsInExtension', 'saveFolderChangeStepsInPlugin'] as const) {
    const [first] = MANUSCRIPT.relayRefusalTexts[one].en
    if (one === steps) expect(message).toContain(MANUSCRIPT.relayRefusalTexts[one].en.join(' '))
    else expect(message).not.toContain(first)
  }
}

// Spec: IMPS-2286
describe('SCN-642 an AI app that cannot show the question is told only the steps of the way it was installed', () => {
  /** @purity non-pure */
  async function refused(markers: readonly Marker[], content: string = '{}', capabilities: Json = { roots: {} }): Promise<{ folders: Folders; message: unknown }> {
    const folders = foldersOf()
    const bench = await benchOf({ folders, capabilities, options: { programFolder: programFolderOf(folders, markers, content) } })
    const call = exportTo(bench, join(folders.c, PLAN))
    if (capabilities['elicitation'] !== undefined) {
      const question = await bench.client.question()
      bench.client.send({ jsonrpc: '2.0', id: question['id'], error: { code: -32601, message: 'not supported' } })
    }
    const result = await call.result
    expectNotAllowed(result, folders.c)
    expect(filesUnder(folders.c)).toEqual([])
    return { folders, message: refusalOf(result)?.['message'] }
  }

  const WAYS: readonly (readonly [string, readonly Marker[], Steps | null])[] = [
    ['an extension of Claude Desktop (MCP bundle)', ['manifest.json'], 'saveFolderChangeStepsInExtension'],
    ['a plugin', ['.claude-plugin/plugin.json'], 'saveFolderChangeStepsInPlugin'],
    ['a command that starts gr-scheduler-relay.mjs', [], null],
  ]

  it.each(WAYS)('SCN-642 installed as %s', async (_label, markers, steps) => {
    const { folders, message } = await refused(markers)
    expectOnlySteps(message, steps)
    expect(message).toBe(notShownWith(steps, folders.c))
  })

  it.each(WAYS)('SCN-642 installed as %s, a client whose question is answered with an error', async (_label, markers, steps) => {
    const { folders, message } = await refused(markers, '{}', ASKABLE)
    expectOnlySteps(message, steps)
    expect(message).toBe(notShownWith(steps, folders.c))
  })

  it('IMPS-2286: with both files one folder up the relay is a plugin', async () => {
    const { folders, message } = await refused(['.claude-plugin/plugin.json', 'manifest.json'])
    expect(message).toBe(notShownWith('saveFolderChangeStepsInPlugin', folders.c))
  })

  it.each(WAYS.slice(0, 2))('IMPS-2286: the file is only looked for, not read: %s with a file that is not JSON', async (_label, markers, steps) => {
    const { folders, message } = await refused(markers, 'this is not json {')
    expect(message).toBe(notShownWith(steps, folders.c))
  })

  it('IMPS-2286: a manifest.json in the folder of the program itself, not one folder up, adds no steps', async () => {
    const folders = foldersOf()
    const program = programFolderOf(folders, [])
    writeFileSync(join(program, 'manifest.json'), '{}')
    const bench = await benchOf({ folders, capabilities: { roots: {} }, options: { programFolder: program } })
    const result = await exportTo(bench, join(folders.c, PLAN)).result
    expect(refusalOf(result)?.['message']).toBe(notShownWith(null, folders.c))
  })

  it.each(WAYS.slice(0, 2))('IMPS-2286: after the person says no, no steps are added (%s)', async (_label, markers) => {
    const folders = foldersOf()
    const bench = await benchOf({ folders, options: { programFolder: programFolderOf(folders, markers) } })
    const call = exportTo(bench, join(folders.c, PLAN))
    reply(bench.client, await bench.client.question(), 'no')
    const message = refusalOf(await call.result)?.['message']
    expectOnlySteps(message, null)
    expect(message).toBe(refusalText('saveFolderNotAllowed', folders.c))
  })
})

// Spec: IMPS-2279
describe('IMPS-2279: the permission is settled before the page is asked for the value', () => {
  it('IMPS-2279: the page gets no request before the person answers', async () => {
    const bench = await benchOf()
    const call = exportTo(bench, join(bench.folders.c, PLAN))
    const question = await bench.client.question()
    await sleep(SETTLE_MS)
    expect(bench.page?.callsOf('exportJson')).toEqual([])
    reply(bench.client, question, 'once')
    expectSaved(await call.result, join(bench.folders.c, PLAN))
    expect(bench.page?.callsOf('exportJson')).toHaveLength(1)
  })

  it('IMPS-2279: with no page connected the save is refused and nobody is asked', async () => {
    const bench = await benchOf({ hasPage: false })
    const result = await exportTo(bench, join(bench.folders.c, PLAN)).result
    expect(reasonOf(result)).toBe('pageNotConnected')
    expect(bench.client.questions()).toEqual([])
    expect(filesUnder(bench.folders.c)).toEqual([])
  })

  const SPLIT: readonly (readonly [string, string])[] = [
    ['U+0007', '\u0007'],
    ['U+001F', '\u001f'],
    ['U+007F', '\u007f'],
    ['U+0085', '\u0085'],
    ['U+200B', '\u200b'],
    ['U+2060', '\u2060'],
    ['U+FEFF', '\ufeff'],
    ['U+061C', '\u061c'],
    ['U+200E', '\u200e'],
    ['U+200F', '\u200f'],
    ['U+202A', '\u202a'],
    ['U+202E', '\u202e'],
    ['U+2066', '\u2066'],
    ['U+2069', '\u2069'],
  ]
  const REFUSED: (readonly [string, (f: Folders) => string])[] = [
    ...SPLIT.flatMap(([label, character]) => [
      [`${label} in the file name`, (f: Folders) => join(f.c, `a${character}b.json`)] as const,
      [`${label} in a folder name`, (f: Folders) => join(f.c, `a${character}b`, 'plan.json')] as const,
    ]),
    ['a device name as a folder', (f) => join(f.c, 'con', 'plan.json')],
    ['a device name as the file', (f) => join(f.c, 'nul.json')],
    ['a colon in a folder of a full path', (f) => join(f.c, 'a:b', 'plan.json')],
    ['.. in a full path', (f) => `${f.c}/../plan.json`],
  ]

  it.each(REFUSED)('AG-12 (9): a name with %s is refused with badFileName and asks nobody', async (_label, make) => {
    const bench = await benchOf()
    const result = await exportTo(bench, make(bench.folders)).result
    expect(reasonOf(result)).toBe('badFileName')
    expect(bench.client.questions()).toEqual([])
    expect(bench.page?.callsOf('exportJson')).toEqual([])
    expect(filesUnder(bench.folders.c)).toEqual([])
  })

  it.each([['\\\\?', 'C:', 'plans', 'plan.json'].join('\\'), ['\\\\.', 'C:', 'plans', 'plan.json'].join('\\')])('AG-12 (9): %s is refused with badFileName and asks nobody', async (fileName) => {
    const bench = await benchOf({ options: { platform: 'win32' } })
    const result = await exportTo(bench, fileName).result
    expect(reasonOf(result)).toBe('badFileName')
    expect(bench.client.questions()).toEqual([])
  })
})

// Spec: IMPS-2280
describe('IMPS-2280: the folders the AI app answers', () => {
  it('IMPS-2280: a client without the roots ability is not asked for roots and the person is asked', async () => {
    const folders = foldersOf()
    const bench = await benchOf({ folders, capabilities: { elicitation: {} }, rootUris: [rootOf(folders.a)] })
    const call = exportTo(bench, join(folders.a, PLAN))
    reply(bench.client, await bench.client.question(), 'no')
    expectNotAllowed(await call.result, folders.a)
    expect(bench.client.requestsOf('roots/list')).toEqual([])
  })

  it('IMPS-2280: roots/list with no answer within the deadline counts as no folder', async () => {
    const bench = await benchOf({ rootUris: null, options: { rootsDeadlineMs: 200 } })
    const call = exportTo(bench, join(bench.folders.a, PLAN))
    reply(bench.client, await bench.client.question(), 'no')
    expectNotAllowed(await call.result, bench.folders.a)
    expect(bench.client.requestsOf('roots/list')).toHaveLength(1)
  })

  it('IMPS-2280: roots/list answered with an error counts as no folder', async () => {
    const bench = await benchOf({ rootUris: null })
    const call = exportTo(bench, join(bench.folders.a, PLAN))
    const asked = await until(() => bench.client.requestsOf('roots/list')[0], 'roots/list')
    bench.client.send({ jsonrpc: '2.0', id: asked['id'], error: { code: -32603, message: 'no roots' } })
    reply(bench.client, await bench.client.question(), 'no')
    expectNotAllowed(await call.result, bench.folders.a)
    expect(existsSync(join(bench.folders.a, PLAN))).toBe(false)
  })

  it('IMPS-2280: without a set deadline the relay waits 10 seconds for roots/list', async () => {
    const bench = await benchOf({ rootUris: null })
    const startedAt = Date.now()
    const call = exportTo(bench, join(bench.folders.a, PLAN), {})
    const question = await bench.client.question(0, 13000)
    const waited = Date.now() - startedAt
    expect(waited).toBeGreaterThanOrEqual(9500)
    expect(waited).toBeLessThan(12000)
    reply(bench.client, question, 'no')
    call.result.catch(() => undefined)
    const answer = await bench.client.answerTo(call.id)
    expectNotAllowed(answer['result'] as Json, bench.folders.a)
  }, 20000)

  it('IMPS-2280: every save asks roots/list again and does not reuse the last answer', async () => {
    const folders = foldersOf()
    const bench = await benchOf({ folders, rootUris: [rootOf(folders.a)] })
    expectSaved(await exportTo(bench, join(folders.a, 'one.json')).result, join(folders.a, 'one.json'))
    bench.client.rootUris = [rootOf(folders.b)]
    expectSaved(await exportTo(bench, join(folders.b, 'two.json')).result, join(folders.b, 'two.json'))
    const third = exportTo(bench, join(folders.a, 'three.json'))
    reply(bench.client, await bench.client.question(), 'no')
    expectNotAllowed(await third.result, folders.a)
    expect(bench.client.requestsOf('roots/list').length).toBeGreaterThanOrEqual(3)
    expect(new Set(bench.client.requestsOf('roots/list').map((one) => one['id'])).size).toBe(bench.client.requestsOf('roots/list').length)
  })

  it('IMPS-2280: a root that is not a file URI is skipped and a file root with # in its name is read', async () => {
    const folders = foldersOf()
    const sharp = join(folders.base, 'plans #1')
    mkdirSync(sharp)
    const bench = await benchOf({ folders, rootUris: [`https://example.com${folders.c}`, folders.b, rootOf(sharp)] })
    expectSaved(await exportTo(bench, join(sharp, PLAN)).result, join(sharp, PLAN))
    expect(bench.client.questions()).toEqual([])
    for (const [nth, folder] of [folders.c, folders.b].entries()) {
      const call = exportTo(bench, join(folder, PLAN))
      reply(bench.client, await bench.client.question(nth), 'no')
      expectNotAllowed(await call.result, folder)
    }
  })
})

// Spec: IMPS-2282
describe('IMPS-2282: the words of the question', () => {
  it.each([
    ['ja-JP', 'ja'],
    ['en-US', 'en'],
    ['fr-FR', 'en'],
  ] as const)('IMPS-2282: locale %s asks in %s with the words of the manuscript and no chosen answer', async (locale, language) => {
    const bench = await benchOf({ options: { locale } })
    const { folders, client } = bench
    const call = exportTo(bench, join(folders.c, PLAN))
    const question = await client.question()
    expect(paramsOf(question)['message']).toBe(filled(ASKED.question[language], folders.c))
    const { field } = answerFieldOf(question)
    expect(field['type']).toBe('string')
    expect(field['title']).toBe(ASKED.answerTitle[language])
    expect(field['description']).toBe(ASKED.answerDescription[language])
    expect(field['description']).not.toMatch(/\{\w+\}/)
    expect(field['description']).not.toContain(folders.base)
    expect(paramsOf(question)['message']).toContain(folders.c)
    expect(field['enumNames']).toEqual([ASKED.always[language], ASKED.once[language], ASKED.no[language]])
    expect(new Set(field['enum'] as string[]).size).toBe(3)
    expect(field).not.toHaveProperty('default')
    reply(client, question, 'once', language)
    expectSaved(await call.result, join(folders.c, PLAN))
  })
})

// Spec: IMPS-2284, IMPS-2285
describe('IMPS-2284: the list of allowed folders', () => {
  /** @purity non-pure */
  async function allow(bench: Bench, fileName: string): Promise<Json> {
    const call = exportTo(bench, fileName)
    reply(bench.client, await bench.client.question(bench.client.questions().length), 'always')
    return call.result
  }

  it('IMPS-2284: a new list starts with one comment line in Japanese and one in English, then the full path', async () => {
    const bench = await benchOf()
    const { folders } = bench
    expectSaved(await allow(bench, join(folders.c, PLAN)), join(folders.c, PLAN))
    expect(listedLines(folders)).toEqual([HEADER.ja, HEADER.en, folders.c])
    expect(readdirSync(dirname(folders.list))).toEqual(['allowed-save-folders.txt'])
  })

  it('IMPS-2284: comment lines, blank lines and relative lines of the list permit nothing', async () => {
    const folders = foldersOf()
    writeList(folders, `# ${folders.c}\n\n${relative(process.cwd(), folders.c)}\n${folders.b}\n`)
    const bench = await benchOf({ folders })
    expectSaved(await exportTo(bench, join(folders.b, PLAN)).result, join(folders.b, PLAN))
    const call = exportTo(bench, join(folders.c, PLAN))
    reply(bench.client, await bench.client.question(), 'no')
    expectNotAllowed(await call.result, folders.c)
  })

  it('IMPS-2284: a last line without a newline stays a line of its own', async () => {
    const folders = foldersOf()
    writeList(folders, folders.b)
    const bench = await benchOf({ folders })
    await allow(bench, join(folders.c, PLAN))
    expect(listedLines(folders)).toEqual([folders.b, folders.c])
  })

  it('IMPS-2284: the bytes of the lines that are there are kept', async () => {
    const folders = foldersOf()
    const before = `# my own note  \r\n\r\nnot/a/full/path\r\n${folders.b}\r\n`
    writeList(folders, before)
    const bench = await benchOf({ folders })
    await allow(bench, join(folders.c, PLAN))
    const after = readFileSync(folders.list)
    expect(after.subarray(0, Buffer.byteLength(before)).toString('utf8')).toBe(before)
    expect(listedLines(folders).at(-1)).toBe(folders.c)
  })

  it('IMPS-2284: the list is read again just before the folder is added', async () => {
    const bench = await benchOf()
    const { folders, client } = bench
    const call = exportTo(bench, join(folders.c, PLAN))
    const question = await client.question()
    writeList(folders, `${folders.b}\n`)
    reply(client, question, 'always')
    await call.result
    expect(listedLines(folders)).toEqual([folders.b, folders.c])
  })

  it('IMPS-2285: a list that cannot be read is empty, and the one save the person allows still happens with a log line', async () => {
    const folders = foldersOf()
    mkdirSync(folders.list, { recursive: true })
    const bench = await benchOf({ folders })
    const before = bench.logs.length
    expectSaved(await allow(bench, join(folders.c, PLAN)), join(folders.c, PLAN))
    expect(bench.logs.slice(before).filter((line) => /\[(warn|error)\]/.test(line) && line.includes('allowed-save-folders.txt'))).not.toEqual([])
    const again = exportTo(bench, join(folders.c, 'again.json'))
    reply(bench.client, await bench.client.question(1), 'no')
    expectNotAllowed(await again.result, folders.c)
  })

  it('IMPS-2284: when the folder of the list cannot be made the one save still happens and the log says so', async () => {
    const folders = foldersOf()
    writeFileSync(join(folders.home, '.gr-scheduler'), 'a plain file')
    const bench = await benchOf({ folders })
    const before = bench.logs.length
    expectSaved(await allow(bench, join(folders.c, PLAN)), join(folders.c, PLAN))
    expect(bench.logs.slice(before).filter((line) => /\[(warn|error)\]/.test(line) && line.includes('allowed-save-folders.txt'))).not.toEqual([])
  })
})

// Spec: IMPS-2284, IMPS-2285
describe('SCN-641 a list of allowed folders that cannot be read asks the person and loses no line', () => {
  /** @purity non-pure */
  async function alwaysInto(folders: Folders): Promise<{ bench: Bench; added: string[] }> {
    const bench = await benchOf({ folders })
    const before = bench.logs.length
    const call = exportTo(bench, join(folders.c, PLAN))
    reply(bench.client, await bench.client.question(), 'always')
    expectSaved(await call.result, join(folders.c, PLAN))
    expect(readFileSync(join(folders.c, PLAN), 'utf8')).toBe(CONTENT['exportJson'])
    return { bench, added: bench.logs.slice(before).filter((line) => line.includes('allowed-save-folders.txt')) }
  }

  /** @purity non-pure */
  function canBeRead(path: string): boolean {
    try {
      readFileSync(path)
      return true
    } catch {
      return false
    }
  }

  it('SCN-641 there is no list: it gets the two lines of explanation and the folder', async () => {
    const folders = foldersOf()
    await alwaysInto(folders)
    expect(listedLines(folders)).toEqual([HEADER.ja, HEADER.en, folders.c])
  })

  it('SCN-641 the list has a line that is not a full path: the line stays and the folder is added', async () => {
    const folders = foldersOf()
    writeList(folders, 'not/a/full/path\n')
    await alwaysInto(folders)
    expect(listedLines(folders)).toEqual(['not/a/full/path', folders.c])
  })

  it('SCN-641 a folder stands in the place of the list: it is not changed and one line goes to standard error', async () => {
    const folders = foldersOf()
    mkdirSync(folders.list, { recursive: true })
    writeFileSync(join(folders.list, 'kept.txt'), 'kept')
    expect(canBeRead(folders.list)).toBe(false)
    const { added } = await alwaysInto(folders)
    expect(added).toHaveLength(1)
    expect(filesUnder(dirname(folders.list))).toEqual(['allowed-save-folders.txt/', 'allowed-save-folders.txt/kept.txt'])
    expect(readFileSync(join(folders.list, 'kept.txt'), 'utf8')).toBe('kept')
  })

  it('SCN-641 a list without the permission to read it keeps its bytes and one line goes to standard error', async (context) => {
    const folders = foldersOf()
    const before = `${folders.b}\n`
    writeList(folders, before)
    chmodSync(folders.list, 0o000)
    if (canBeRead(folders.list)) context.skip()
    const { added } = await alwaysInto(folders)
    expect(added).toHaveLength(1)
    chmodSync(folders.list, 0o600)
    expect(readFileSync(folders.list, 'utf8')).toBe(before)
  })

  // Why: the superuser reads a file of mode 000, and a link to itself is there but cannot be read by anyone.
  it.skipIf(process.platform === 'win32')('SCN-641 a list that is a link to itself stays that link and one line goes to standard error', async () => {
    const folders = foldersOf()
    mkdirSync(dirname(folders.list), { recursive: true })
    symlinkSync(folders.list, folders.list)
    expect(canBeRead(folders.list)).toBe(false)
    const { added } = await alwaysInto(folders)
    expect(added).toHaveLength(1)
    expect(lstatSync(folders.list).isSymbolicLink()).toBe(true)
    expect(readlinkSync(folders.list)).toBe(folders.list)
    expect(readdirSync(dirname(folders.list))).toEqual(['allowed-save-folders.txt'])
  })
})

// Spec: IMPS-2288
describe('IMPS-2288: what the AI is told', () => {
  it('IMPS-2288: the instructions name full paths and saveFolderNotAllowed', async () => {
    const bench = await benchOf({ hasPage: false })
    const answer = await bench.client.request('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'x', version: '1' } }).answer()
    const instructions = String((answer['result'] as Json)['instructions'])
    expect(instructions).toContain('saveFolderNotAllowed')
    expect(instructions).toMatch(/full path/i)
    expect(instructions).toMatch(/name alone.*?save folder/i)
    expect(instructions).toMatch(/second schedule file/i)
    expect(instructions).toMatch(/do not try the same folder again unless the person asks/i)
  })
})
