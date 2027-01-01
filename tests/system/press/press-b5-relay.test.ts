// File: press-b5-relay.test: Press batch B5 (plan 224): the built GoodRelax Scheduler Relay (dist-relay/gr-scheduler-relay.mjs) carrying MCP calls to the shipped page.

import { expect, test, type Page } from '@playwright/test'
import { spawn, type ChildProcess } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { HOST_STUB, VIEWPORT, settle } from '../../use-case/uc-harness'
import { cancelRelayDialog } from '../relay-dialog'

const RELAY_JS = resolve('dist-relay/gr-scheduler-relay.mjs')
const SOURCE = (name: string): string => readFileSync(resolve('docs/spec/_source', name), 'utf8')
const ANSWER_MS = 20_000

type Answer = { id?: number; result?: any; error?: { code: number; message: string } }

// Spec: AG-12
class Relay {
  private readonly child: ChildProcess
  private held = ''
  private next = 1
  private readonly waiting = new Map<number, (answer: Answer) => void>()

  constructor() {
    if (!existsSync(RELAY_JS)) throw new Error('dist-relay/gr-scheduler-relay.mjs is not built; run the build:relay script first')
    this.child = spawn(process.execPath, [RELAY_JS], { stdio: ['pipe', 'pipe', 'pipe'] })
    this.child.stderr?.on('data', () => undefined)
    this.child.stdout?.on('data', (chunk: Buffer) => {
      this.held += chunk.toString('utf8')
      for (let at = this.held.indexOf('\n'); at >= 0; at = this.held.indexOf('\n')) {
        const line = this.held.slice(0, at)
        this.held = this.held.slice(at + 1)
        const answer = JSON.parse(line) as Answer
        if (answer.id !== undefined) this.waiting.get(answer.id)?.(answer)
      }
    })
  }

  ask(method: string, params: unknown): Promise<Answer> {
    const id = this.next++
    return new Promise<Answer>((done, fail) => {
      const timer = setTimeout(() => fail(new Error('no answer to ' + method)), ANSWER_MS)
      this.waiting.set(id, (answer) => {
        clearTimeout(timer)
        done(answer)
      })
      this.child.stdin?.write(JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n')
    })
  }

  tell(method: string): void {
    this.child.stdin?.write(JSON.stringify({ jsonrpc: '2.0', method }) + '\n')
  }

  async tool(name: string, args: Record<string, unknown> = {}): Promise<any> {
    const answer = await this.ask('tools/call', { name, arguments: args })
    if (answer.error !== undefined) throw new Error(name + ': ' + answer.error.message)
    const result = answer.result
    if (result?.structuredContent !== undefined) return result.structuredContent
    const text = String(result?.content?.[0]?.text ?? '')
    try {
      return JSON.parse(text)
    } catch {
      return text
    }
  }

  stop(): void {
    this.child.kill()
  }
}

// Why: the page's own sockets are kept so a case can cut one, as a standby wake-up does.
const SOCKET_RECORDER = `(() => {
  const Native = window.WebSocket
  window.__grsSockets = []
  window.WebSocket = class extends Native {
    constructor(...args) { super(...args); window.__grsSockets.push(this) }
  }
})()`

// Why: a row marked agent false (editVerticalZoom, CR-919) is a command for the screen alone and is not published to the AI.
const commandNames = (): string[] => (JSON.parse(SOURCE('document-commands.json')).rows as Array<{ name: string; agent?: boolean }>).filter((row) => row.agent !== false).map((row) => row.name)
const members = (): Array<{ name: string; arguments?: Array<{ name: string; type: string }> }> => JSON.parse(SOURCE('agent-api-members.json')).members.rows

const walk = (node: unknown, visit: (key: string, value: unknown, owner: Record<string, unknown>) => void): void => {
  if (Array.isArray(node)) for (const one of node) walk(one, visit)
  else if (node !== null && typeof node === 'object') {
    for (const [key, value] of Object.entries(node as Record<string, unknown>)) {
      visit(key, value, node as Record<string, unknown>)
      walk(value, visit)
    }
  }
}

test.describe('B5 the GoodRelax Scheduler Relay and the page it serves', () => {
  test.describe.configure({ mode: 'default' })
  test.setTimeout(90_000)
  let relay: Relay
  let initialized: Answer
  let tools: Array<{ name: string; description: string; inputSchema: any }> = []
  let page: Page

  test.beforeAll(async ({ browser }) => {
    test.setTimeout(150_000)
    relay = new Relay()
    initialized = await relay.ask('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'press-b5', version: '0' } })
    relay.tell('notifications/initialized')
    tools = (await relay.ask('tools/list', {})).result.tools
    const unconnected = await relay.tool('pageAgentApiVersion')
    const pageUrl = String(unconnected?.refusal?.pageUrl ?? '')
    expect(pageUrl, 'premise: pageNotConnected carries the whole address').toMatch(/^http:\/\/127\.0\.0\.1:\d+\/#.+/)
    page = await browser.newPage({ viewport: VIEWPORT, locale: 'en-US' })
    await page.addInitScript(HOST_STUB)
    await page.addInitScript(SOCKET_RECORDER)
    await page.goto(pageUrl)
    await page.waitForSelector('[data-role="Schedule Canvas"]')
    await settle(page)
    await page.click('[data-icon="IC-20"]')
    await cancelRelayDialog(page)
    await expect.poll(async () => (await relay.tool('readStamp'))?.refusal?.reason ?? 'connected', { timeout: 15_000 }).toBe('connected')
  })
  test.afterAll(async () => {
    await page?.close()
    relay?.stop()
  })

  // Spec: AG-12, FR-150
  test('DFC-3130: initialize hands the instructions and the resources list hands grs-document.schema.json', async () => {
    const result = initialized.result
    expect(Object.keys(result.capabilities).sort()).toEqual(['resources', 'tools'])
    const table = SOURCE('../_assets/tbl-agent-api-members.md').replace(/\r\n/g, '\n')
    const after = table.slice(table.indexOf('**MCP の初期化の答えに載せる案内**'))
    const block = /```text\n([\s\S]*?)\n```/.exec(after)?.[1] ?? ''
    expect(block.length, 'premise: the spec holds the instructions').toBeGreaterThan(0)
    expect(String(result.instructions).replace(/\r\n/g, '\n').trim()).toBe(block.trim())
    const listed = (await relay.ask('resources/list', {})).result.resources as Array<Record<string, string>>
    const schema = listed.find((one) => one.uri === 'gr-scheduler-relay://grs-document.schema.json')
    expect(schema?.name).toBe('grs-document.schema.json')
    expect(schema?.mimeType).toBe('application/schema+json')
    const read = await relay.ask('resources/read', { uri: 'gr-scheduler-relay://grs-document.schema.json' })
    expect(JSON.parse(read.result.contents[0].text)).toEqual(JSON.parse(SOURCE('grs-document.schema.json')))
  })

  // Spec: AG-12, AM-1
  test('DFC-3131: every tool description is English and carries no row id of the specification', async () => {
    const prefixes = (JSON.parse(SOURCE('row-id-prefixes.json')).prefixes as Array<{ prefix: string }>).map((one) => one.prefix)
    const rowId = new RegExp('\\b(?:' + [...prefixes, 'T'].join('|') + ')-\\d+[a-z]?\\b')
    const japanese = /[぀-ヿ一-鿿]/
    const texts: string[] = []
    for (const one of tools) {
      texts.push(one.description)
      walk(one.inputSchema, (key, value) => {
        if (key === 'description' && typeof value === 'string') texts.push(value)
      })
    }
    expect(texts.length).toBeGreaterThan(tools.length)
    expect(texts.filter((text) => japanese.test(text))).toEqual([])
    expect(texts.filter((text) => rowId.test(text)).map((text) => rowId.exec(text)?.[0])).toEqual([])
  })

  // Spec: AG-12, FR-150, T-107
  test('DFC-2641: the tools are the members of the manuscript, and each input takes the manuscript argument names and types', async () => {
    const all = members()
    expect(tools.map((one) => one.name).sort()).toEqual(all.map((one) => one.name).sort())
    const mcpOnly = ['fileName', 'canOverwrite', 'waitMilliseconds']
    const expected = (type: string): Record<string, unknown> => {
      if (type === 'string' || type === 'number' || type === 'boolean') return { type }
      if (type === 'readonly number[]') return { type: 'array', items: { type: 'number' } }
      if (type === 'readonly string[]') return { type: 'array', items: { type: 'string' } }
      if (type.includes("'")) return { type: 'string', enum: [...type.matchAll(/'([^']+)'/g)].map((m) => m[1]) }
      if (type === 'TableWindowName') return { type: 'string' }
      if (/^readonly \w+\[\]$/.test(type)) return { type: 'array' }
      return { type: 'object' }
    }
    for (const member of all) {
      const shape = tools.find((one) => one.name === member.name)?.inputSchema
      const properties = (shape?.properties ?? {}) as Record<string, Record<string, unknown>>
      const named = (member.arguments ?? []).filter((one) => one.type !== 'ChangeReceiver')
      for (const argument of named) {
        expect(properties[argument.name], member.name + '.' + argument.name).toMatchObject(expected(argument.type))
      }
      const extra = Object.keys(properties).filter((key) => !named.some((one) => one.name === key))
      expect(extra.filter((key) => !mcpOnly.includes(key)), member.name).toEqual([])
    }
  })

  // Spec: AG-12, AM-7, AM-27
  test('DFC-3257: tool inputs print no oneOf, anyOf or type list; the command kinds and a plain list for taskUids are readable', async () => {
    const found: string[] = []
    for (const one of tools) {
      walk(one.inputSchema, (key, value) => {
        if (key === 'oneOf' || key === 'anyOf') found.push(one.name + ': ' + key)
        if (key === 'type' && Array.isArray(value)) found.push(one.name + ': type list')
      })
    }
    expect(found).toEqual([])
    const apply = tools.find((one) => one.name === 'applyCommands')?.inputSchema
    const kinds = apply?.properties?.request?.properties?.commands?.items?.properties?.type?.enum as string[]
    expect([...(kinds ?? [])].sort()).toEqual(commandNames().sort())
    expect(tools.find((one) => one.name === 'showOnlyTasks')?.inputSchema?.properties?.taskUids).toMatchObject({ type: 'array', items: { type: 'number' } })
  })

  // Spec: AM-30, AG-12, T-108
  test('DFC-2642: readSchema hands each command of the manuscript with the fields of the published commands schema', async () => {
    const names = commandNames()
    const contents = await relay.tool('readSchema', { part: 'commands' })
    expect((contents.defs as Array<{ name: string }>).map((one) => one.name).sort()).toEqual([...names].sort())
    const picked = await relay.tool('readSchema', { part: 'commands', defs: names })
    const published = JSON.parse(SOURCE('grs-commands.schema.json')).$defs
    for (const name of names) expect(picked.defs[name], name).toEqual(published[name])
  })

  // Spec: AM-30, CR-806
  test('DFC-3332: the commands table of contents has one line per command, and defs with one name returns that shape alone', async () => {
    const contents = await relay.tool('readSchema', { part: 'commands' })
    const lines = contents.defs as Array<{ name: string; about: string }>
    expect(new Set(lines.map((one) => one.name)).size).toBe(lines.length)
    expect(lines.length).toBe(commandNames().length)
    for (const one of lines) expect(one.about.length, one.name).toBeGreaterThan(0)
    const picked = await relay.tool('readSchema', { part: 'commands', defs: ['editTask'] })
    expect(Object.keys(picked.defs)).toEqual(['editTask'])
  })

  // Spec: CM-36, FR-009
  test('DFC-3330: the createDependency description says a milestone end always draws finish-to-start', async () => {
    const picked = await relay.tool('readSchema', { part: 'commands', defs: ['createDependency'] })
    const about = String(picked.defs.createDependency.description)
    expect(about).toMatch(/milestone/i)
    expect(about).toMatch(/finish-to-start/i)
  })

  // Spec: CM-39, IV-24, S-580
  test('DFC-3331: the replaceCalendarRules description says an empty set of working times is refused and how to go back to the default', async () => {
    const picked = await relay.tool('readSchema', { part: 'commands', defs: ['replaceCalendarRules'] })
    const about = String(picked.defs.replaceCalendarRules.description)
    expect(about).toMatch(/empty list is refused/i)
    expect(about).toContain('08:00:00-12:00:00')
    expect(about).toContain('13:00:00-17:00:00')
  })

  // Spec: AG-12, FR-150, AM-1, AM-3, AM-7
  test('DFC-1336: through the relay the AI reads the version and the document of the page and writes to it', async () => {
    const inPage = await page.evaluate(() => (window as any).grSchedulerAgentApi.pageAgentApiVersion)
    expect(await relay.tool('pageAgentApiVersion')).toBe(inPage)
    const doc = await relay.tool('readDocument', { parts: ['taskGroups'] })
    const pageDoc = await page.evaluate(() => (window as any).grSchedulerAgentApi.readDocument())
    expect(doc.scheduleData.project.name).toBe(pageDoc.scheduleData.project.name)
    const stamp = await relay.tool('readStamp')
    const written = await relay.tool('applyCommands', { request: { expectedStamp: stamp, commands: [{ type: 'editProject', set: { title: 'Written through the relay' } }] } })
    expect(written.isAccepted, JSON.stringify(written.refusal ?? null)).toBe(true)
    await settle(page)
    expect(await page.evaluate(() => (window as any).grSchedulerAgentApi.readDocument().scheduleData.project.title)).toBe('Written through the relay')
  })

  // Spec: AM-9, AM-10, AG-10, FR-031, RD-1, RD-2
  test('DFC-3250: undoEdit and redoEdit through the relay step the AI write back and forth with a WriteOutcome', async () => {
    const nameOf = (): Promise<string> => page.evaluate(() => (window as any).grSchedulerAgentApi.readDocument().scheduleData.tasks.find((t: any) => t.uid === 3)?.name)
    const original = await nameOf()
    const written = await relay.tool('applyCommands', { request: { expectedStamp: await relay.tool('readStamp'), commands: [{ type: 'editTask', taskUid: 3, set: { name: 'Undo me' } }] } })
    expect(written.isAccepted, JSON.stringify(written.refusal ?? null)).toBe(true)
    const undone = await relay.tool('undoEdit', { expectedStamp: written.stamp })
    expect(undone.isAccepted, JSON.stringify(undone.refusal ?? null)).toBe(true)
    expect(undone.stamp).toBeDefined()
    await settle(page)
    expect(await nameOf()).toBe(original)
    const redone = await relay.tool('redoEdit', { expectedStamp: undone.stamp })
    expect(redone.isAccepted, JSON.stringify(redone.refusal ?? null)).toBe(true)
    await settle(page)
    expect(await nameOf()).toBe('Undo me')
  })

  // Spec: AM-25, AM-19, AM-31, SQ-5, SQ-15, IMPS-2401
  test('DFC-2025: readSearchRows answers the last diagnosis and runs none, and its description points to readDelayDiagnosis', async () => {
    const before = await relay.tool('readSearchRows', { word: '', limit: 100 })
    const statusesOf = (rows: readonly { readonly diagnosisStatus: unknown }[]): readonly unknown[] => rows.map((one) => one.diagnosisStatus)
    const restOf = (rows: readonly object[]): readonly object[] => rows.map((one) => ({ ...one, diagnosisStatus: undefined }))
    expect([before.lastDiagnosisState, ...new Set(statusesOf(before.taskRows))]).toEqual(['notDiagnosed', null])
    const run = await relay.tool('runDelayDiagnosis')
    expect(run.isAccepted, JSON.stringify(run.refusal ?? null)).toBe(true)
    await settle(page)
    const after = await relay.tool('readSearchRows', { word: '', limit: 100 })
    expect(restOf(after.taskRows), 'the diagnosis changes no other value of a row').toEqual(restOf(before.taskRows))
    expect(after.lastDiagnosisState).toBe('current')
    const report = await relay.tool('readDelayDiagnosis')
    const reported = new Map<number, string>(report.diagnosisStatuses.map((one: { taskUid: number; diagnosisStatus: string }) => [one.taskUid, one.diagnosisStatus]))
    expect(reported.size, 'premise: the diagnosis gives some tasks a value').toBeGreaterThan(0)
    expect(statusesOf(after.taskRows), 'the rows and the report give one task the same value').toEqual(after.taskRows.map((one: { taskUid: number }) => reported.get(one.taskUid) ?? null))
    expect(tools.find((one) => one.name === 'readSearchRows')?.description).toContain('readDelayDiagnosis')
  })

  // Spec: AG-12, AM-8, AV-15, FR-022, OP-3, OP-16
  test('DFC-3252: importDocument through the relay returns at once with the asked outcome while the person chooses', async () => {
    const exported = await relay.tool('exportJson')
    const grsJsonText = typeof exported === 'string' ? exported : String(exported.exportedContent)
    const started = Date.now()
    const asked = await relay.tool('importDocument', { source: { grsJsonText } })
    const tookMs = Date.now() - started
    expect(asked.isAccepted, JSON.stringify(asked.refusal ?? null)).toBe(true)
    expect(typeof asked.pendingQuestion).toBe('string')
    expect(tookMs, 'AG-12 (6): no wait for the answer').toBeLessThan(10_000)
    await page.waitForSelector('[data-role="Open As Dialog"]')
    await page.click('[data-role="Open As Dialog"] [data-icon="IC-52"]')
    await settle(page)
    await expect(page.locator('[data-role="Open As Dialog"]')).toHaveCount(0)
  })

  // Spec: AG-12, RS-90
  test('DFC-3340: when the page socket closes while the relay runs, the page reconnects by itself and the next call answers', async () => {
    const opened = await page.evaluate(() => (window as any).__grsSockets.length as number)
    await page.evaluate(() => {
      for (const socket of (window as any).__grsSockets as WebSocket[]) if (socket.readyState === WebSocket.OPEN) socket.close()
    })
    // Why: AG-12 waits 15 s before each reconnect attempt (BGQA83 Q5), so a 15 s poll raced the first attempt.
    await expect.poll(() => page.evaluate(() => (window as any).__grsSockets.length as number), { timeout: 30_000 }).toBeGreaterThan(opened)
    await expect.poll(async () => (await relay.tool('readStamp'))?.refusal?.reason ?? 'answered', { timeout: 20_000 }).toBe('answered')
  })
})
