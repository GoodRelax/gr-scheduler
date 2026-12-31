// File: cr-959-the-built-relay-keeps-the-save-folder-the-settings-show.contract.test: DFC-4180: SCN-645, SCN-646 and IMPS-2293 against the built relay as a process, and the texts of CR-959 section 5.

import { spawn, spawnSync, type ChildProcess } from 'node:child_process'
import { createHash, randomBytes } from 'node:crypto'
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { connect, type Socket } from 'node:net'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'

import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest'

import { loadTool, type Loose } from './cr-954-gr-scheduler-cli-fixtures'
import { RELAY_PAGE_VERSIONS } from './relay-page-versions'

type Json = Record<string, unknown>

const ROOT = resolve('.')
const BUILD_TIMEOUT_MS = 120_000
const WAIT_MS = 5000
const POLL_MS = 20
const PLAN = '\u8a08\u753b.json'
const CONTENT = '{"plan":1}'
const OLD = 'the old content'

const made: string[] = []
const children: ChildProcess[] = []
const sockets: Socket[] = []
let relayFile = ''
let manifest: Loose = {}

const sleep = (ms: number): Promise<void> => new Promise((done) => setTimeout(done, ms))

/** @purity non-pure */
function temporary(): string {
  const folder = realpathSync(mkdtempSync(join(tmpdir(), 'grs-959-')))
  made.push(folder)
  return folder
}

/** @purity non-pure */
function copied(root: string, names: readonly string[]): void {
  for (const name of names) {
    mkdirSync(dirname(join(root, name)), { recursive: true })
    copyFileSync(join(ROOT, name), join(root, name))
  }
}

/** @purity non-pure */
function ran(cwd: string, args: readonly string[]): void {
  const run = spawnSync(process.execPath, args, { cwd, encoding: 'utf8' })
  if (run.status !== 0) throw new Error(`${run.stdout}${run.stderr}`)
}

// Why: the relay and the bundle are built in a temporary folder with a stand-in page, so dist/ and dist-relay/ stay as they are.
beforeAll(async () => {
  const root = temporary()
  copied(root, [
    'docs/spec/_source/grs-document.schema.json', 'docs/spec/_source/grs-commands.schema.json',
    'tools/build_relay_bundle.mjs', 'tools/relay_version.mjs', 'tools/artifact-versions.json',
    'src/adapter/mcp-tool-translator/mcp-tool-descriptions.json',
  ])
  mkdirSync(join(root, 'dist'))
  writeFileSync(join(root, 'dist', 'index.html'), '<!doctype html><title>t</title>\n')
  const vite = join(ROOT, 'node_modules', 'vite', 'bin', 'vite.js')
  ran(root, [vite, 'build', ROOT, '--config', join(ROOT, 'vite.relay.config.ts'), '--outDir', join(root, 'dist-relay'), '--logLevel', 'error'])
  relayFile = join(root, 'dist-relay', 'gr-scheduler-relay.mjs')
  ran(root, [join(root, 'tools', 'build_relay_bundle.mjs')])
  const { entriesOfZip } = await loadTool('build_relay_plugin.mjs')
  manifest = JSON.parse(entriesOfZip(readFileSync(join(root, 'dist-relay', 'gr-scheduler-relay.mcpb'))).get('manifest.json').toString('utf8'))
}, BUILD_TIMEOUT_MS)

afterEach(() => {
  for (const socket of sockets.splice(0)) socket.destroy()
  for (const child of children.splice(0)) child.kill()
})

afterAll(() => {
  for (const folder of made.splice(0)) rmSync(folder, { recursive: true, force: true })
})

/** @purity pure */
function frameOf(message: Json): Buffer {
  const body = Buffer.from(JSON.stringify(message), 'utf8')
  const mask = randomBytes(4)
  const head = body.length < 126 ? Buffer.from([0x81, 0x80 | body.length]) : Buffer.from([0x81, 0xfe, body.length >> 8, body.length & 0xff])
  for (let i = 0; i < body.length; i++) body[i] = (body[i] ?? 0) ^ (mask[i % 4] ?? 0)
  return Buffer.concat([head, mask, body])
}

// Why: the stand-in page only answers the two calls these tests make; the relay sends short unmasked text frames.
/** @purity non-pure */
function openPage(port: number, key: string): Promise<void> {
  return new Promise((done, failed) => {
    const socket = connect(port, '127.0.0.1')
    sockets.push(socket)
    const nonce = randomBytes(16).toString('base64')
    let held = Buffer.alloc(0)
    let isUpgraded = false
    socket.on('error', failed)
    socket.on('data', (chunk: Buffer) => {
      held = Buffer.concat([held, chunk])
      if (!isUpgraded) {
        const end = held.indexOf('\r\n\r\n')
        if (end < 0) return
        const accept = createHash('sha1').update(`${nonce}258EAFA5-E914-47DA-95CA-C5AB0DC85B11`).digest('base64')
        if (!held.toString('latin1').includes(accept)) failed(new Error('the upgrade was refused'))
        isUpgraded = true
        held = held.subarray(end + 4)
        socket.write(frameOf({ jsonrpc: '2.0', method: 'relayKeyPresented', params: { key, ...RELAY_PAGE_VERSIONS } }))
        done()
      }
      for (;;) {
        if (held.length < 2) return
        const short = (held[1] ?? 0) & 0x7f
        const at = short === 126 ? 4 : 2
        if (held.length < at) return
        const length = short === 126 ? held.readUInt16BE(2) : short
        if (held.length < at + length) return
        const isText = ((held[0] ?? 0) & 0x0f) === 0x1
        const payload = held.subarray(at, at + length).toString('utf8')
        held = held.subarray(at + length)
        if (!isText) continue
        const message = JSON.parse(payload) as Json
        if (message['id'] === undefined || message['method'] === undefined) continue
        const result = message['method'] === 'exportJson' ? { isAccepted: true, exportedContent: CONTENT } : '1.0-fake'
        socket.write(frameOf({ jsonrpc: '2.0', id: message['id'], result }))
      }
    })
    const head = ['GET / HTTP/1.1', `Host: 127.0.0.1:${String(port)}`, `Origin: http://127.0.0.1:${String(port)}`, 'Upgrade: websocket', 'Connection: Upgrade', `Sec-WebSocket-Key: ${nonce}`, 'Sec-WebSocket-Version: 13', '', '']
    socket.write(head.join('\r\n'))
  })
}

interface Running {
  readonly cwd: string
  readonly stdout: () => string
  readonly stderrLines: () => string[]
  /** @purity non-pure */
  readonly exportPlan: () => Promise<Json>
}

/** @purity non-pure */
function homeOf(): string {
  const home = temporary()
  mkdirSync(join(home, 'OneDrive', 'Documents'), { recursive: true })
  return home
}

/** @purity non-pure */
async function relayOf(home: string, args: readonly string[]): Promise<Running> {
  const cwd = temporary()
  const child = spawn(process.execPath, [relayFile, ...args], { cwd, env: { ...process.env, HOME: home, USERPROFILE: home } })
  children.push(child)
  let stdout = ''
  let stderr = ''
  child.stdout.on('data', (chunk: Buffer) => (stdout += chunk.toString('utf8')))
  child.stderr.on('data', (chunk: Buffer) => (stderr += chunk.toString('utf8')))
  let nextId = 1
  /** @purity non-pure */
  const request = async (method: string, params: Json): Promise<Json> => {
    const id = nextId++
    child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id, method, params })}\n`)
    const deadline = Date.now() + WAIT_MS
    for (;;) {
      const found = stdout.split('\n').slice(0, -1).map((line) => JSON.parse(line) as Json).find((one) => one['id'] === id && one['method'] === undefined)
      if (found !== undefined) return found['result'] as Json
      if (Date.now() > deadline) throw new Error(`no answer to ${method}; stderr: ${stderr}`)
      await sleep(POLL_MS)
    }
  }
  /** @purity non-pure */
  const call = async (name: string, given: Json = {}): Promise<Json> => (await request('tools/call', { name, arguments: given }))['structuredContent'] as Json
  await request('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'agent under test', version: '1' } })
  const address = /http:\/\/127\.0\.0\.1:(\d+)\/#([^"\\\s]+)/.exec(JSON.stringify(await request('tools/call', { name: 'readPageUrl', arguments: {} })))
  await openPage(Number(address?.[1]), address?.[2] ?? '')
  const deadline = Date.now() + WAIT_MS
  while ((JSON.stringify(await call('pageAgentApiVersion')) ?? '').includes('pageNotConnected')) {
    if (Date.now() > deadline) throw new Error('the relay never took the page')
    await sleep(POLL_MS)
  }
  return {
    cwd,
    stdout: () => stdout,
    stderrLines: () => stderr.split('\n').filter((line) => line !== ''),
    exportPlan: () => call('exportJson', { fileName: PLAN }),
  }
}

/** @purity pure */
function expectLineOnlyOnStderr(running: Running, folder: string, isDefault: boolean): void {
  const lines = running.stderrLines().filter((line) => line.includes(folder))
  expect(lines).toHaveLength(1)
  const said = (lines[0] ?? '').split(folder).join('')
  expect(said).toContain('save folder')
  if (isDefault) expect(said).toMatch(/default, because .*saveFolder/)
  else {
    expect(said).not.toMatch(/default/i)
    expect(said).toMatch(/saveFolder value as it arrived/)
  }
  expect(running.stdout()).not.toContain('the save folder is')
}

// Spec: IMPS-2293, FR-401
describe('SCN-645 a save folder value that does not arrive gives Documents/GRS below the home folder', () => {
  const ways: readonly (readonly [string, readonly string[]])[] = [
    ['not passed', []],
    ['passed empty', ['--saveFolder', '']],
    ['passed as the letters of the variable of the home folder', ['--saveFolder', '${HOME}/Documents/GRS']],
    ['passed as the letters of the variable of the documents folder', ['--saveFolder', '${DOCUMENTS}/GRS']],
    ['named without a value before the next option', ['--saveFolder', '--confirmsBeforeOverwrite', 'true']],
  ]

  it.each(ways)('SCN-645 the value is %s', async (_label, args) => {
    const home = homeOf()
    const folder = join(home, 'Documents', 'GRS')
    const running = await relayOf(home, args)
    expect(await running.exportPlan()).toMatchObject({ isAccepted: true, savedFilePath: join(folder, PLAN) })
    expect(readFileSync(join(folder, PLAN), 'utf8')).toBe(CONTENT)
    expect(readdirSync(join(home, 'OneDrive', 'Documents'))).toEqual([])
    expect(readdirSync(running.cwd)).toEqual([])
    expectLineOnlyOnStderr(running, folder, true)
  })

  it('IMPS-2293: a save folder value that arrives is the save folder as it is', async () => {
    const home = homeOf()
    const folder = join(home, 'chosen folder')
    const running = await relayOf(home, ['--saveFolder', folder])
    expect(await running.exportPlan()).toMatchObject({ isAccepted: true, savedFilePath: join(folder, PLAN) })
    expect(readdirSync(home).sort()).toEqual(['OneDrive', 'chosen folder'])
    expectLineOnlyOnStderr(running, folder, false)
  })

  it.each([
    ['whole', 'first part', '\nsecond part', false],
    ['whole, with a carriage return', 'first part', '\rsecond part', false],
    ['unfilled', '${HOME}/first part', '\r\nsecond part', true],
  ])('IMPS-2293: a save folder value with a line break, %s, still gives one line about the save folder', async (_label, start, rest, isDefault) => {
    const home = homeOf()
    const running = await relayOf(home, ['--saveFolder', `${isDefault ? start : join(home, start)}${rest}`])
    const lines = running.stderrLines().flatMap((line) => line.split('\r')).filter((line) => line !== '')
    const about = lines.filter((line) => line.includes('save folder is'))
    expect(about).toHaveLength(1)
    expect(about[0]).toContain('first part')
    expect(about[0]).toContain('second part')
    expect(lines.filter((line) => line.includes('second part'))).toHaveLength(1)
    expect(about[0]).toMatch(isDefault ? /default, because .*saveFolder/ : /saveFolder value as it arrived/)
  })

  it('SCN-645 the first value of saveFolder in the built bundle is below the home folder', () => {
    expect(manifest['user_config']['saveFolder']['default']).toBe('${HOME}/Documents/GRS')
  })
})

// Spec: IMPS-2293
describe('SCN-646 a confirm-before-overwrite value that does not arrive refuses to overwrite', () => {
  /** @purity non-pure */
  async function exportOver(args: readonly string[]): Promise<{ answer: Json; path: string }> {
    const home = homeOf()
    const folder = join(home, 'save')
    mkdirSync(folder)
    writeFileSync(join(folder, PLAN), OLD)
    const running = await relayOf(home, ['--saveFolder', folder, ...args])
    return { answer: await running.exportPlan(), path: join(folder, PLAN) }
  }

  it.each([
    ['not passed', []],
    ['passed empty', ['--confirmsBeforeOverwrite', '']],
    ['passed as the letters of the variable', ['--confirmsBeforeOverwrite', '${user_config.confirmsBeforeOverwrite}']],
    ['named without a value', ['--confirmsBeforeOverwrite']],
  ] as const)('SCN-646 the value is %s', async (_label, args) => {
    const { answer, path } = await exportOver(args)
    expect(answer['isAccepted']).toBe(false)
    expect((answer['refusal'] as Json)['reason']).toBe('fileExists')
    expect(readFileSync(path, 'utf8')).toBe(OLD)
  })

  it('IMPS-2293: the value false replaces the file', async () => {
    const { answer, path } = await exportOver(['--confirmsBeforeOverwrite', 'false'])
    expect(answer['isAccepted']).toBe(true)
    expect(readFileSync(path, 'utf8')).toBe(CONTENT)
  })
})

// Why: the sentences are read from the change request, so no test spells them a second time.
/** @purity semi-pure */
function sentencesOfSection5(): { rows: string[][] } {
  const name = readdirSync(join(ROOT, 'change-request')).find((one) => one.startsWith('CR-959')) ?? ''
  const text = readFileSync(join(ROOT, 'change-request', name), 'utf8').replace(/\r\n/g, '\n')
  const section = text.split(/^## /m).find((part) => part.startsWith('5.')) ?? ''
  const table = section.split('\n\n').map((part) => part.trim()).filter((part) => part.startsWith('|')).at(-1) ?? ''
  return { rows: table.split('\n').slice(2).map((line) => line.split(/(?<!\\)\|/).slice(1, -1).map((cell) => cell.trim().replaceAll('`', ''))) }
}

/** @purity semi-pure */
function plainText(path: string): string {
  return readFileSync(join(ROOT, path), 'utf8')
    .replace(/<\/?(?:p|code|span|b|a|li|div)\b[^>]*>/g, '')
    .replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('`', '')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
}

// Spec: IMPS-2293, FR-400
describe('IMPS-2293: the download page and the two READMEs hold the texts of CR-959 section 5', () => {
  const PAGE = 'docs/download/index.html'
  const README = { ja: 'tools/relay-plugin/README-ja.md', en: 'tools/relay-plugin/README.md' } as const

  it('IMPS-2293: the table of section 5 holds the six places', () => {
    expect(sentencesOfSection5().rows.map((row) => row.length)).toEqual([3, 3, 3, 3, 3, 3])
  })

  it('IMPS-2293: the description at the top of the marketplace is the sentence of the change request, whole', () => {
    const [place, , en] = sentencesOfSection5().rows[5] as [string, string, string]
    expect(place).toContain('marketplaceDescription')
    const names = JSON.parse(readFileSync(join(ROOT, 'tools/relay-plugin/names.json'), 'utf8')) as Json
    expect(names['marketplaceDescription']).toBe(en)
  })

  it.each([
    ['the first sentence about the save folder', 0],
    ['the sentence about the default of the setting', 1],
    ['the sentence about the plugin', 2],
  ])('IMPS-2293: the download page holds %s in English and Japanese', (_label, at) => {
    const [, ja, en] = sentencesOfSection5().rows[at] as [string, string, string]
    expect(plainText(PAGE)).toContain(en)
    expect(plainText(PAGE)).toContain(ja)
  })

  it.each([
    ['ja', 1],
    ['en', 2],
  ] as const)('IMPS-2293: the README in %s holds the default of the save folder and the two places where it runs', (language, column) => {
    const rows = sentencesOfSection5().rows
    const text = plainText(README[language])
    expect(text).toContain(rows[3]?.[column])
    for (const pair of (rows[4]?.[column] ?? '').split('<br>')) {
      const cells = pair.split('\uff5c').map((cell) => cell.trim())
      expect(cells).toHaveLength(2)
      const line = text.split('\n').find((one) => one.startsWith(`| ${cells[0] ?? ''} |`)) ?? ''
      // Why: the change request names the download page in words, and the README writes it as a link with spaces of its own.
      expect(line.replaceAll(' ', '')).toContain((cells[1] ?? '').replaceAll(' ', ''))
    }
    expect(text.split('\n').filter((line) => line.startsWith('| Cowork'))).toEqual([])
  })
})
