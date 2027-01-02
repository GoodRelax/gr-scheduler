// File: cr-796-s7-the-relay-saves-into-the-save-folder.contract.test: CR-796 slice 7 spec-only tests: the relay saves an export into the save folder -- fileName / canOverwrite, AV-21, .bak (AG-12 (9), design 3.1, 5, 7).

import { createHash, randomBytes } from 'node:crypto'
import { existsSync, mkdirSync, mkdtempSync, readdirSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { readRepoFile } from '../spec-files'
import { connect, type Socket } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { PassThrough } from 'node:stream'

import { afterEach, describe, expect, it } from 'vitest'

import { startMcpRelay, type McpRelay } from '../../src/framework/mcp-relay-server/mcp-relay-server'
import { unbroken } from './spec-table'
import { RELAY_PAGE_VERSIONS } from './relay-page-versions'

type Json = Record<string, unknown>

const WAIT_MS = 2000
const POLL_MS = 20
const WEBSOCKET_GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11'
const PAGE_HTML = new Uint8Array(Buffer.from('<!doctype html><title>t</title>\n', 'utf8'))
const DOCUMENT_SCHEMA = '{"title":"test schema"}\n'
const COMMANDS_SCHEMA = '{"title":"test commands schema"}'

const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms))

async function until<T>(read: () => T | undefined, what: string, ms: number = WAIT_MS): Promise<T> {
  const deadline = Date.now() + ms
  for (;;) {
    const got = read()
    if (got !== undefined) return got
    if (Date.now() > deadline) throw new Error(`timed out waiting for ${what}`)
    await sleep(POLL_MS)
  }
}

class StdioClient {
  readonly input = new PassThrough()
  readonly output = new PassThrough()
  readonly messages: Json[] = []
  readonly unparsed: string[] = []
  private nextId = 1
  private held = ''

  constructor() {
    this.output.on('data', (chunk: Buffer) => {
      this.held += chunk.toString('utf8')
      for (let at = this.held.indexOf('\n'); at >= 0; at = this.held.indexOf('\n')) {
        const line = this.held.slice(0, at)
        this.held = this.held.slice(at + 1)
        try {
          this.messages.push(JSON.parse(line) as Json)
        } catch {
          this.unparsed.push(line)
        }
      }
    })
  }

  newId(): number {
    return this.nextId++
  }

  send(message: Json): void {
    this.input.write(`${JSON.stringify(message)}\n`)
  }

  answerTo(id: number, ms: number = WAIT_MS): Promise<Json> {
    return until(() => this.messages.find((one) => one['id'] === id), `the answer to request ${String(id)}`, ms)
  }

  async callTool(name: string, args?: Json, ms: number = WAIT_MS): Promise<Json> {
    const id = this.newId()
    this.send({ jsonrpc: '2.0', id, method: 'tools/call', params: args === undefined ? { name } : { name, arguments: args } })
    const answer = await this.answerTo(id, ms)
    if (answer['result'] === undefined) throw new Error(`tools/call ${name} answered ${JSON.stringify(answer)}`)
    return answer['result'] as Json
  }

  countOf(id: number): number {
    return this.messages.filter((one) => one['id'] === id).length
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

interface Started {
  readonly relay: McpRelay
  readonly client: StdioClient
}

async function startRelay(options: Json = {}): Promise<Started> {
  const client = new StdioClient()
  clients.push(client)
  // Why: the list of allowed folders lives under the home folder; a test must not read the real one.
  const home = mkdtempSync(join(tmpdir(), 'grs-s7-home-'))
  bases.push(home)
  const relay = await startMcpRelay({
    input: client.input,
    output: client.output,
    log: () => undefined,
    pageHtml: PAGE_HTML,
    documentSchema: DOCUMENT_SCHEMA,
    commandsSchema: COMMANDS_SCHEMA,
    homeFolder: home,
    ...options,
  } as Parameters<typeof startMcpRelay>[0])
  relays.push(relay)
  return { relay, client }
}

const keyOf = (pageUrl: string): string => pageUrl.slice(pageUrl.indexOf('#') + 1)

const refusalOf = (result: Json): Json | undefined =>
  (result['structuredContent'] as { refusal?: Json } | undefined)?.refusal

const reasonOf = (result: Json): unknown => refusalOf(result)?.['reason']


async function connectPage({ relay, client }: Started, answerer: Answerer): Promise<FakePage> {
  const page = await openSocket(relay.port, answerer)
  page.presentKey(keyOf(relay.pageUrl))
  const deadline = Date.now() + WAIT_MS
  for (;;) {
    const result = await client.callTool('pageAgentApiVersion')
    if (reasonOf(result) !== 'pageNotConnected') return page
    if (Date.now() > deadline) throw new Error('the relay never took the page')
    await sleep(POLL_MS)
  }
}

const CLAUSE_WRITES =
  'エクスポートの道具（`_assets/tbl-agent-api-members.md` の 表 T-107 の `AM-11`〜`AM-15`・`AM-34`）が MCP だけの鍵 `fileName` を受けたとき、`GRS` は、取次で、ページが返した値を、取次の設定の保存先のフォルダか、人が許したフォルダ（表 T-773 の `IMPS-2280`）の中へファイルとして書くこと。'
const CLAUSE_PLACES = '`GRS` は、取次で、鍵が告げる所として、設定の保存先のフォルダからの相対の名と、全部のパスだけを受けること。'
const CLAUSE_OUTSIDE =
  '`GRS` は、取次で、`..` を含む名・Windows の装置名を含む名・制御の文字か字の向きを変える文字を含む名・全部のパスのドライブの名のほかに `:` を含む名・空の部分か `.` だけの部分を含む名・点か空白で終わる部分を含む名・`<`・`>`・`"`・`?`・`*`・縦棒（U+007C）のどれかを含む名・`\\\\?\\` か `\\\\.\\` で始まる名・Windows のほかの OS でドライブの名か `\\` で始まる名・相対の名のうち解いた実の所が設定の保存先のフォルダの外へ出る名を断ること。'
const CLAUSE_FULL_PATH =
  '`GRS` は、取次で、全部のパスを、ドライブの名と区切り・`/`・ネットワークのフォルダの `\\\\` のどれかで始まるパスとすること。'
const CLAUSE_PERMITTED = '全部のパスのフォルダに書いてよいかは、表 T-773 が決める。'
const CLAUSE_SEPARATORS = 'Windows では、`GRS` は、取次で、名の `/` と `\\` を同じ区切りとして読んでから、名の始まりを見分けること。'
const CLAUSE_READS_ONLY_LIST = '`GRS` は、取次で、許したフォルダの一覧（表 T-773 の `IMPS-2284`）のほかに、ファイルの中身を読まないこと'
const CLAUSE_EXISTS =
  '取次の設定「上書きの前に確認する」が入っている間、もし鍵が告げる所にファイルが既にあり、`canOverwrite` が真でない場合、`GRS` は、取次で、書き込みを拒むこと。'
const CLAUSE_BACKUP =
  '取次が既にあるファイルを上書きするとき、`GRS` は、前の中身を、名の拡張子の前（拡張子が無ければ末尾）に `-auto-bak` を入れた名（`<名>-auto-bak.<拡張子>`、例 `plan.json` なら `plan-auto-bak.json`）の控えとして 1 世代残すこと'
const CLAUSE_NO_DOCUMENT = '`GRS` は、取次に、文書もドメインの規則も持たせないこと'

const FORMATS: readonly (readonly [string, string])[] = [
  ['exportJson', '.json'],
  ['exportMspdi', '.xml'],
  ['exportSvg', '.svg'],
  ['exportPng', '.png'],
  ['exportEmbeddedHtml', '.html'],
]

const PNG_BYTES = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0xff, 0x0d, 0x0a, 0x7f])

// Why: CRLF, a lone LF and a non-ASCII letter prove the text is placed byte for byte.
const FIRST_TEXT = 'first\r\nline\n\u3042 end'

function freshContent(): Record<string, string> {
  return {
    exportJson: FIRST_TEXT,
    exportMspdi: `<?xml version="1.0"?>\r\n<Project>${FIRST_TEXT}</Project>`,
    exportSvg: `<svg>${FIRST_TEXT}</svg>`,
    exportPng: PNG_BYTES.toString('base64'),
    exportEmbeddedHtml: `<!doctype html>${FIRST_TEXT}`,
  }
}

// Why: savedTo and backedUpTo are the absolute places of the files, under the real place of the save folder (AV-21).
const placeIn = (folder: string, name: string): string => join(realpathSync(folder), name)

const bytesOfValue = (method: string, value: string): Buffer =>
  method === 'exportPng' ? Buffer.from(value, 'base64') : Buffer.from(value, 'utf8')

const bases: string[] = []

interface Place {
  readonly base: string
  readonly folder: string
}

// Why: the base is a fresh folder under the temp folder; the save folder is a child of it that may or may not exist yet.
function placeOf(isFolderMade: boolean): Place {
  const base = mkdtempSync(join(tmpdir(), 'grs-s7-'))
  bases.push(base)
  const folder = join(base, 'save')
  if (isFolderMade) mkdirSync(folder)
  return { base, folder }
}

function filesUnder(dir: string): string[] {
  if (!existsSync(dir)) return []
  const found: string[] = []
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) found.push(...filesUnder(path).map((one) => join(entry.name, one)))
    else found.push(entry.name)
  }
  return found.sort()
}

interface Saving {
  readonly started: Started
  readonly page: FakePage
  readonly place: Place
  readonly content: Record<string, string>
}

async function savingSetup(options: Json = {}, isFolderMade: boolean = true, refusals: Record<string, Json> = {}): Promise<Saving> {
  const place = placeOf(isFolderMade)
  const started = await startRelay({ saveFolder: place.folder, ...options })
  const content = freshContent()
  const page = await connectPage(started, (call) => {
    const method = String(call['method'])
    if (method === 'pageAgentApiVersion') return { result: '1.0-fake' }
    const refused = refusals[method]
    if (refused !== undefined) return { result: refused }
    const value = content[method]
    if (value !== undefined) return { result: { isAccepted: true, exportedContent: value } }
    return { result: { isAccepted: true, stamp: 'stamp-1', value: { method } } }
  })
  return { started, page, place, content }
}

const structuredOf = (result: Json): Json => result['structuredContent'] as Json

afterEach(async () => {
  for (const socket of sockets.splice(0)) socket.destroy()
  for (const relay of relays.splice(0)) await Promise.race([relay.close(), sleep(WAIT_MS)])
  for (const client of clients.splice(0)) client.input.end()
  for (const base of bases.splice(0)) rmSync(base, { recursive: true, force: true })
})

// Spec: AG-12, AM-11, AM-12, AM-13, AM-14, AM-15, AV-21
describe('AG-12 (9): a save writes the page value into the save folder and answers AgentSavedFile (AV-21)', () => {
  it.each(FORMATS)(`${CLAUSE_WRITES} -- %s writes the exact bytes`, async (method, extension) => {
    const { started, place, content } = await savingSetup()
    const name = `plan-2026${extension}`
    const result = await started.client.callTool(method, { fileName: name })
    expect(result['isError']).not.toBe(true)
    const expected = bytesOfValue(method, content[method] ?? '')
    expect(structuredOf(result)).toEqual({ isAccepted: true, savedFilePath: placeIn(place.folder, name), savedFileBytes: expected.length, backupFilePath: null })
    expect(filesUnder(place.folder)).toEqual([name])
    expect(readRepoFile(join(place.folder, name)).equals(expected)).toBe(true)
  })

  it('AM-14: for exportPng the base64 is decoded -- the bytes on disk are the image, not the base64 text', async () => {
    const { started, place } = await savingSetup()
    const result = await started.client.callTool('exportPng', { fileName: 'picture.png' })
    const onDisk = readRepoFile(join(place.folder, 'picture.png'))
    expect(onDisk.equals(PNG_BYTES)).toBe(true)
    expect(structuredOf(result)['savedFileBytes']).toBe(PNG_BYTES.length)
  })

  it('design 5: the save folder is made on the first save when it does not exist yet', async () => {
    const { started, place } = await savingSetup({}, false)
    expect(existsSync(place.folder)).toBe(false)
    const result = await started.client.callTool('exportJson', { fileName: 'first.json' })
    expect(structuredOf(result)['isAccepted']).toBe(true)
    expect(readRepoFile(join(place.folder, 'first.json'), 'utf8')).toBe(FIRST_TEXT)
  })

  it('design 3.1: the page is not handed fileName or canOverwrite -- the relay reads them and does not carry them', async () => {
    const { started, page } = await savingSetup()
    await started.client.callTool('exportJson', { fileName: 'carry-check.json', canOverwrite: true })
    const calls = page.callsOf('exportJson')
    expect(calls).toHaveLength(1)
    const text = JSON.stringify(calls[0])
    expect(text).not.toContain('fileName')
    expect(text).not.toContain('canOverwrite')
    expect(text).not.toContain('carry-check')
  })

  it(`${CLAUSE_NO_DOCUMENT} -- the value is placed as the page returned it, not read or reshaped`, async () => {
    const { started, place, content } = await savingSetup()
    content['exportJson'] = 'this is not json at all {'
    await started.client.callTool('exportJson', { fileName: 'as-is.json' })
    expect(readRepoFile(join(place.folder, 'as-is.json'), 'utf8')).toBe('this is not json at all {')
  })

  it('design 5: a page that refuses the export is carried as the page said it -- nothing is written', async () => {
    const refused = { isAccepted: false, refusal: { member: 'exportSvg', reason: 'notDrawnYet' } }
    const { started, place } = await savingSetup({}, true, { exportSvg: refused })
    const result = await started.client.callTool('exportSvg', { fileName: 'never.svg' })
    expect(structuredOf(result)).toEqual(refused)
    expect(filesUnder(place.base)).toEqual([])
  })

  it('AM-11: without fileName the export answers the value as before and no file is written', async () => {
    const { started, place, content } = await savingSetup()
    const result = await started.client.callTool('exportJson')
    expect(structuredOf(result)).toEqual({ isAccepted: true, exportedContent: content['exportJson'] })
    expect(filesUnder(place.base)).toEqual([])
  })

  it('AG-12 (9): the relay reads no file -- no tool of the list reads or opens a file', async () => {
    const { started } = await savingSetup()
    const id = started.client.newId()
    started.client.send({ jsonrpc: '2.0', id, method: 'tools/list' })
    const answer = await started.client.answerTo(id)
    const names = ((answer['result'] as { tools: { name: string }[] }).tools ?? []).map((tool) => tool.name)
    expect(names).toContain('requestOpenFile')
    expect(names.filter((name) => /^(read|open|load|import)File/i.test(name))).toEqual([])
  })
})

// Spec: AG-12
describe('AG-12 (9) / design 7: a name that leaves the folder, or is not the format, is refused with badFileName', () => {
  const place = (): Place => placeOf(true)
  const bad: readonly (readonly [string, (base: string) => string])[] = [
    ['..', () => '..'],
    ['../escape.json', () => '../escape.json'],
    ['..\\escape.json', () => '..\\escape.json'],
    ['sub/../../escape.json', () => 'sub/../../escape.json'],
    ['a drive-relative name C:x.json', () => 'C:x.json'],
    ['a full path with ..', (base) => `${base}/save/../escape.json`],
    ['a full path with a device name', (base) => join(base, 'con', 'a.json')],
    ['a full path with a colon', (base) => join(base, 'a:b.json')],
    ['a control character', () => 'a\u0007b.json'],
    ['a character that turns the text direction', () => 'a\u202eb.json'],
    ['a name starting with \\\\?\\', () => ['\\\\?', 'C:', 'a.json'].join('\\')],
    ['a name starting with \\\\.\\', () => ['\\\\.', 'C:', 'a.json'].join('\\')],
    ['a device name con.json', () => 'con.json'],
    ['a device name NUL.json', () => 'NUL.json'],
    ['a device name aux.json', () => 'aux.json'],
    ['a name with a colon a:b.json', () => 'a:b.json'],
    ['an empty part sub//a.json', () => 'sub//a.json'],
    ['a part that is only a dot ./a.json', () => './a.json'],
    ['a part that is only a dot sub/./a.json', () => 'sub/./a.json'],
    ['a part that ends with a dot', () => 'sub./a.json'],
    ['a part that ends with a space', () => 'sub /a.json'],
    ['a name with <', () => 'a<b.json'],
    ['a name with >', () => 'a>b.json'],
    ['a name with "', () => 'a"b.json'],
    ['a name with ?', () => 'a?b.json'],
    ['a name with *', () => 'a*b.json'],
    ['a name with U+007C', () => 'a|b.json'],
  ]

  it.each(bad)(`${CLAUSE_OUTSIDE} -- %s`, async (_label, make) => {
    const here = place()
    const started = await startRelay({ saveFolder: here.folder })
    await connectPage(started, () => ({ result: { isAccepted: true, exportedContent: 'x' } }))
    const result = await started.client.callTool('exportJson', { fileName: make(here.base) })
    expect(result['isError']).not.toBe(true)
    expect(structuredOf(result)['isAccepted']).toBe(false)
    expect(reasonOf(result)).toBe('badFileName')
    expect(refusalOf(result)?.['fileName'], 'AV-3: the refusal names the fileName it was handed').toBe(make(here.base))
    expect(filesUnder(here.base)).toEqual([])
  })

  const fullPaths: readonly (readonly [string, (base: string) => string, Json])[] = [
    ['an absolute path of this machine', (base) => join(base, 'abs-escape.json'), {}],
    ['a rooted path /abs-escape.json', () => '/abs-escape.json', {}],
    ['a UNC path with backslashes', () => '\\\\server\\share\\a.json', { platform: 'win32' }],
    ['a UNC path with slashes', () => '//server/share/a.json', { platform: 'win32' }],
  ]

  it.each(fullPaths)(`${CLAUSE_PLACES} -- %s outside every allowed folder, from a client that cannot be asked, is not written`, async (_label, make, options) => {
    const here = place()
    const started = await startRelay({ saveFolder: here.folder, ...options })
    await connectPage(started, () => ({ result: { isAccepted: true, exportedContent: 'x' } }))
    const result = await started.client.callTool('exportJson', { fileName: make(here.base) })
    expect(result['isError']).not.toBe(true)
    expect(structuredOf(result)['isAccepted']).toBe(false)
    expect(reasonOf(result)).toBe('saveFolderNotAllowed')
    expect(filesUnder(here.base)).toEqual([])
  })

  const windowsOnlyNames: readonly (readonly [string, string])[] = [
    ['one backslash', '\\reports\\out.json'],
    ['a drive letter and backslashes', ['C:', 'plans', 'out.json'].join('\\')],
    ['a drive letter and slashes', ['c:', 'plans', 'out.json'].join('/')],
  ]

  it.each((['linux', 'darwin'] as const).flatMap((platform) => windowsOnlyNames.map(([label, name]) => [platform, label, name] as const)))(
    `${CLAUSE_OUTSIDE} -- on %s a name that starts with %s`,
    async (platform, _label, fileName) => {
      const here = place()
      const started = await startRelay({ saveFolder: here.folder, platform })
      await connectPage(started, () => ({ result: { isAccepted: true, exportedContent: 'x' } }))
      const result = await started.client.callTool('exportJson', { fileName })
      expect(reasonOf(result)).toBe('badFileName')
      expect(refusalOf(result)?.['fileName']).toBe(fileName)
      expect(filesUnder(here.base)).toEqual([])
    },
  )

  it(`${CLAUSE_PLACES} -- the full path of a file inside the save folder is written for a client that cannot show a question`, async () => {
    const here = place()
    const started = await startRelay({ saveFolder: here.folder })
    const id = started.client.newId()
    started.client.send({
      jsonrpc: '2.0',
      id,
      method: 'initialize',
      params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'agent under test', version: '1' } },
    })
    await started.client.answerTo(id)
    await connectPage(started, () => ({ result: { isAccepted: true, exportedContent: 'x' } }))
    const target = join(realpathSync(here.folder), 'inside.json')
    const result = await started.client.callTool('exportJson', { fileName: target })
    expect(structuredOf(result)).toMatchObject({ isAccepted: true, savedFilePath: target })
    expect(readRepoFile(target, 'utf8')).toBe('x')
    expect(started.client.messages.filter((one) => one['method'] === 'elicitation/create')).toEqual([])
  })

  it(`${CLAUSE_OUTSIDE} -- a name whose resolved real place leaves the folder (a link inside it) is refused`, async (context) => {
    const here = place()
    const outside = join(here.base, 'outside')
    mkdirSync(outside)
    try {
      symlinkSync(outside, join(here.folder, 'link'), 'junction')
    } catch {
      context.skip()
      return
    }
    const started = await startRelay({ saveFolder: here.folder })
    await connectPage(started, () => ({ result: { isAccepted: true, exportedContent: 'x' } }))
    const result = await started.client.callTool('exportJson', { fileName: 'link/a.json' })
    expect(reasonOf(result)).toBe('badFileName')
    expect(filesUnder(outside)).toEqual([])
  })

  const wrongExtensions: [string, string, string][] = []
  for (const [method, extension] of FORMATS) {
    const other = FORMATS.find(([, one]) => one !== extension)?.[1] ?? '.txt'
    wrongExtensions.push([method, 'plan.txt', extension], [method, 'plan', extension], [method, `plan${other}`, extension])
  }

  it.each(wrongExtensions)('design 5: %s refuses the name %s (the one extension is %s)', async (method, name) => {
    const here = place()
    const started = await startRelay({ saveFolder: here.folder })
    await connectPage(started, () => ({ result: { isAccepted: true, exportedContent: 'x' } }))
    const result = await started.client.callTool(method, { fileName: name })
    expect(structuredOf(result)['isAccepted']).toBe(false)
    expect(reasonOf(result)).toBe('badFileName')
    expect(refusalOf(result)?.['fileName']).toBe(name)
    expect(filesUnder(here.base)).toEqual([])
  })

  it('design 7: the folder cannot be changed by the AI -- a saveFolder argument is not taken, the file goes to the set folder', async () => {
    const { started, place: here } = await savingSetup()
    const elsewhere = join(here.base, 'elsewhere')
    mkdirSync(elsewhere)
    const result = await started.client.callTool('exportJson', { fileName: 'kept.json', saveFolder: elsewhere })
    expect(structuredOf(result)['isAccepted']).toBe(true)
    expect(filesUnder(elsewhere)).toEqual([])
    expect(existsSync(join(here.folder, 'kept.json'))).toBe(true)
  })
})

// Spec: AG-12, AV-21
describe('AG-12 (9) / design 5: saveFolderUnavailable when the folder cannot be made', () => {
  it('a save folder under a plain file -> refused with saveFolderUnavailable, nothing is written', async () => {
    const here = placeOf(true)
    const blocker = join(here.base, 'blocker')
    writeFileSync(blocker, 'a plain file')
    const started = await startRelay({ saveFolder: join(blocker, 'sub') })
    await connectPage(started, () => ({ result: { isAccepted: true, exportedContent: 'x' } }))
    const result = await started.client.callTool('exportJson', { fileName: 'a.json' })
    expect(structuredOf(result)['isAccepted']).toBe(false)
    expect(reasonOf(result)).toBe('saveFolderUnavailable')
    expect(refusalOf(result)?.['saveFolderPath'], 'AV-3: the refusal names the folder').toBe(join(blocker, 'sub'))
    expect(filesUnder(here.base)).toEqual(['blocker'])
  })
})

// Spec: AG-12, AV-21
describe('AG-12 (9): a file that exists is not replaced unless canOverwrite is true, and the old content is kept as plain backup', () => {
  it(`${CLAUSE_EXISTS} -- the setting is on by default: a second save of the name is refused with fileExists`, async () => {
    const { started, place, content } = await savingSetup()
    await started.client.callTool('exportJson', { fileName: 'a.json' })
    content['exportJson'] = 'second'
    const result = await started.client.callTool('exportJson', { fileName: 'a.json' })
    expect(structuredOf(result)['isAccepted']).toBe(false)
    expect(reasonOf(result)).toBe('fileExists')
    expect(refusalOf(result)?.['existingFilePath'], 'AV-3: the refusal names the file that is there').toBe(realpathSync(join(place.folder, 'a.json')))
    expect(readRepoFile(join(place.folder, 'a.json'), 'utf8')).toBe(FIRST_TEXT)
    expect(filesUnder(place.folder)).toEqual(['a.json'])
  })

  it(`${CLAUSE_EXISTS} -- canOverwrite false is refused the same way`, async () => {
    const { started, place, content } = await savingSetup({ confirmsBeforeOverwrite: true })
    await started.client.callTool('exportJson', { fileName: 'a.json' })
    content['exportJson'] = 'second'
    const result = await started.client.callTool('exportJson', { fileName: 'a.json', canOverwrite: false })
    expect(reasonOf(result)).toBe('fileExists')
    expect(readRepoFile(join(place.folder, 'a.json'), 'utf8')).toBe(FIRST_TEXT)
  })

  it(`${CLAUSE_BACKUP} -- canOverwrite true replaces the file and the old content is a-auto-bak.json`, async () => {
    const { started, place, content } = await savingSetup()
    await started.client.callTool('exportJson', { fileName: 'a.json' })
    content['exportJson'] = 'second'
    const result = await started.client.callTool('exportJson', { fileName: 'a.json', canOverwrite: true })
    expect(structuredOf(result)).toEqual({ isAccepted: true, savedFilePath: placeIn(place.folder, 'a.json'), savedFileBytes: 6, backupFilePath: placeIn(place.folder, 'a-auto-bak.json') })
    expect(readRepoFile(join(place.folder, 'a.json'), 'utf8')).toBe('second')
    expect(readRepoFile(join(place.folder, 'a-auto-bak.json'), 'utf8')).toBe(FIRST_TEXT)
    expect(filesUnder(place.folder)).toEqual(['a-auto-bak.json', 'a.json'])
  })

  it(`${CLAUSE_BACKUP} -- one generation only: a third save replaces the older plain backup`, async () => {
    const { started, place, content } = await savingSetup()
    await started.client.callTool('exportJson', { fileName: 'a.json' })
    content['exportJson'] = 'second'
    await started.client.callTool('exportJson', { fileName: 'a.json', canOverwrite: true })
    content['exportJson'] = 'third!'
    const result = await started.client.callTool('exportJson', { fileName: 'a.json', canOverwrite: true })
    expect(structuredOf(result)['backupFilePath']).toBe(placeIn(place.folder, 'a-auto-bak.json'))
    expect(readRepoFile(join(place.folder, 'a.json'), 'utf8')).toBe('third!')
    expect(readRepoFile(join(place.folder, 'a-auto-bak.json'), 'utf8')).toBe('second')
    expect(filesUnder(place.folder)).toEqual(['a-auto-bak.json', 'a.json'])
  })

  it('AV-21: canOverwrite true on a name that is not there writes it, backedUpTo is null and no plain backup appears', async () => {
    const { started, place } = await savingSetup()
    const result = await started.client.callTool('exportJson', { fileName: 'new.json', canOverwrite: true })
    expect(structuredOf(result)).toEqual({ isAccepted: true, savedFilePath: placeIn(place.folder, 'new.json'), savedFileBytes: Buffer.byteLength(FIRST_TEXT), backupFilePath: null })
    expect(filesUnder(place.folder)).toEqual(['new.json'])
  })

  it(`${CLAUSE_BACKUP} -- a PNG overwritten keeps the earlier image as picture-auto-bak.png`, async () => {
    const { started, place, content } = await savingSetup()
    await started.client.callTool('exportPng', { fileName: 'picture.png' })
    const newer = Buffer.from([1, 2, 3, 4])
    content['exportPng'] = newer.toString('base64')
    const result = await started.client.callTool('exportPng', { fileName: 'picture.png', canOverwrite: true })
    expect(structuredOf(result)['backupFilePath']).toBe(placeIn(place.folder, 'picture-auto-bak.png'))
    expect(readRepoFile(join(place.folder, 'picture.png')).equals(newer)).toBe(true)
    expect(readRepoFile(join(place.folder, 'picture-auto-bak.png')).equals(PNG_BYTES)).toBe(true)
  })

  it('design 7: confirmsBeforeOverwrite false -- an existing file is replaced without canOverwrite, and the plain backup is still kept', async () => {
    const { started, place, content } = await savingSetup({ confirmsBeforeOverwrite: false })
    await started.client.callTool('exportJson', { fileName: 'a.json' })
    content['exportJson'] = 'second'
    const result = await started.client.callTool('exportJson', { fileName: 'a.json' })
    expect(structuredOf(result)).toEqual({ isAccepted: true, savedFilePath: placeIn(place.folder, 'a.json'), savedFileBytes: 6, backupFilePath: placeIn(place.folder, 'a-auto-bak.json') })
    expect(readRepoFile(join(place.folder, 'a.json'), 'utf8')).toBe('second')
    expect(readRepoFile(join(place.folder, 'a-auto-bak.json'), 'utf8')).toBe(FIRST_TEXT)
  })

  it('AG-12 (9): the relay reads no file -- an overwrite answer does not carry the old content', async () => {
    const { started, content } = await savingSetup()
    await started.client.callTool('exportJson', { fileName: 'a.json' })
    content['exportJson'] = 'second'
    const result = await started.client.callTool('exportJson', { fileName: 'a.json', canOverwrite: true })
    expect(JSON.stringify(result)).not.toContain('first')
  })
})

// Spec: AG-12
describe('AG-12 (9) -- the clauses slice 7 added, held verbatim', () => {
  const requirements = unbroken(readRepoFile(join(process.cwd(), 'docs', 'spec', '01-04-requirements.md'), 'utf8'))
  const clauses = [CLAUSE_WRITES, CLAUSE_PLACES, CLAUSE_FULL_PATH, CLAUSE_OUTSIDE, CLAUSE_PERMITTED, CLAUSE_SEPARATORS, CLAUSE_READS_ONLY_LIST, CLAUSE_EXISTS, CLAUSE_BACKUP, CLAUSE_NO_DOCUMENT]
  it.each(clauses)('the specification says: %s', (clause) => {
    expect(requirements).toContain(clause)
  })
})

// Spec: AG-12, AV-21
describe('AG-12 (9): an overwrite never touches a <name>.bak that a person keeps', () => {
  const PERSONS = 'kept by a person\r\n'
  const EARLIER = 'the earlier plan\r\nof \u8a08\u753b\n'

  it.each(['a writable file', 'a read-only file', 'a folder'])(
    'SCN-493 a relay overwrite of plan.json keeps plan-auto-bak.json and leaves a person\'s plan.json.bak, %s',
    async (state) => {
      const { started, place, content } = await savingSetup()
      const theirs = join(place.folder, 'plan.json.bak')
      writeFileSync(join(place.folder, 'plan.json'), EARLIER)
      if (state === 'a folder') mkdirSync(theirs)
      else writeFileSync(theirs, PERSONS, { mode: state === 'a read-only file' ? 0o444 : 0o644 })
      const result = await started.client.callTool('exportJson', { fileName: 'plan.json', canOverwrite: true })
      expect(structuredOf(result)['isAccepted']).toBe(true)
      expect(structuredOf(result)['backupFilePath']).toBe(placeIn(place.folder, 'plan-auto-bak.json'))
      expect(readRepoFile(join(place.folder, 'plan.json')).equals(Buffer.from(content['exportJson'] ?? '', 'utf8'))).toBe(true)
      expect(readRepoFile(join(place.folder, 'plan-auto-bak.json')).equals(Buffer.from(EARLIER, 'utf8'))).toBe(true)
      if (state === 'a folder') expect(readdirSync(theirs)).toEqual([])
      else expect(readRepoFile(theirs).equals(Buffer.from(PERSONS, 'utf8'))).toBe(true)
    })

  it('AG-12: the fileExists refusal says under which name the old file is kept', async () => {
    const { started, place } = await savingSetup()
    writeFileSync(join(place.folder, 'a.json'), 'earlier')
    const result = await started.client.callTool('exportJson', { fileName: 'a.json' })
    expect(JSON.stringify(result)).toContain(
      'the old file is kept in the same folder with -auto-bak added to the name (for example plan-auto-bak.json).')
    expect(filesUnder(place.folder)).toEqual(['a.json'])
  })
})
