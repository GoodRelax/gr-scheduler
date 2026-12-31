// File: cr-948-schedule-conversion-instructions.contract.test: Exercises the Agent API conversion instructions through GoodRelax Scheduler Relay and GoodRelax Scheduler Command Line Interface.

import { once } from 'node:events'
import { PassThrough } from 'node:stream'

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { McpTool, McpToolResult } from '../../src/adapter/mcp-tool-translator/mcp-tool-translator'
import { startMcpRelay, type McpRelay } from '../../src/framework/mcp-relay-server/mcp-relay-server'
import startupTemplateManifest from '../../src/framework/single-html-shell/startup-template-manifest.json'
import prompt from '../../src/use-case/import-schedule-from-image/image-to-grs-json-prompt.json'
import { imageToJsonPromptText } from '../../src/use-case/import-schedule-from-image/import-schedule-from-image'
import { HEADLESS_TOOLS, main, type CliIo } from '../../tools/gr-scheduler-cli/gr-scheduler-cli-core'
import { TOOL_NAME } from '../../tools/gr-scheduler-cli/tool-identity'

vi.mock('node:http', async (importOriginal) => {
  const http = await importOriginal<typeof import('node:http')>()
  const { EventEmitter } = await import('node:events')
  return {
    ...http,
    createServer: () => Object.assign(new EventEmitter(), {
      listen: (_port: number, _host: string, onListening: () => void) => onListening(),
      address: () => ({ port: 12345 }),
      close: (onClosed: () => void) => onClosed(),
    }),
  }
})

const MEMBER = 'readHowToConvertScheduleToGrsJson'
const { agentParts } = prompt
const unreadableOriginalRule =
  /When the original has a date or a person's name that you cannot read, or a bar whose dates you cannot place on the time scale, .*ask the person, and write the GRS JSON after the person answers\./

function stdioClient() {
  const input = new PassThrough()
  const output = new PassThrough()

  async function request<Result>(method: string, params?: Record<string, unknown>): Promise<Result> {
    const response = once(output, 'data')
    input.write(`${JSON.stringify({ jsonrpc: '2.0', id: 1, method, params })}\n`)
    const [chunk] = await response
    const reply = JSON.parse(String(chunk)) as { result?: Result }
    if (reply.result === undefined) throw new Error(`MCP ${method} returned ${String(chunk)}`)
    return reply.result
  }

  return { input, output, request }
}

function cliWithoutFiles() {
  const stdout: string[] = []
  const stderr: string[] = []

  function unexpectedIo(): never {
    throw new Error('The conversion instructions need no file, stdin or clock')
  }

  const io: CliIo = {
    resolveFilePath: unexpectedIo,
    readFile: unexpectedIo,
    readScheduleSnapshot: unexpectedIo,
    readStdin: unexpectedIo,
    writeFileIfUnchanged: unexpectedIo,
    deleteOldAutoBackups: unexpectedIo,
    writeExport: unexpectedIo,
    readCurrentTime: unexpectedIo,
    writeStdout: (line) => { stdout.push(line) },
    writeStderr: (line) => { stderr.push(line) },
  }

  return { stdout, stderr, run: (...args: string[]) => main(args, io) }
}

function clipboardPrompt() {
  return imageToJsonPromptText('en', startupTemplateManifest.grsJsonVersion).trimEnd()
}

describe('FR-392 through GoodRelax Scheduler Relay', () => {
  let client: ReturnType<typeof stdioClient>
  let relay: McpRelay | undefined

  beforeEach(async () => {
    client = stdioClient()
    relay = await startMcpRelay({
      input: client.input,
      output: client.output,
      pageHtml: new Uint8Array(),
      documentSchema: '{}',
      commandsSchema: '{}',
      log: () => undefined,
    })
  })

  afterEach(async () => {
    await relay?.close()
    relay = undefined
    client.input.end()
    client.output.end()
  })

  // Spec: SCN-276, SCN-278
  it('given no connected page, when the AI reads the instructions, then the clipboard text has the preface and relay steps around it', async () => {
    const page = await client.request<McpToolResult>('tools/call', { name: 'readPageUrl' })
    expect(page.structuredContent).toMatchObject({ isPageConnected: false })

    const expected = {
      content: [{
        type: 'text',
        text: [agentParts.before, clipboardPrompt(), agentParts.relay].join('\n\n'),
      }],
    }
    expect(await client.request<McpToolResult>('tools/call', { name: MEMBER })).toEqual(expected)
    expect(await client.request<McpToolResult>('tools/call', { name: MEMBER, arguments: {} })).toEqual(expected)

    expect(agentParts.relay).toMatch(/^# Handing over the GRS JSON \(GoodRelax Scheduler Relay\)/)
    expect(agentParts.relay).toContain('Call importDocument with source {"grsJsonText"')
    expect(agentParts.relay).toContain('When importDocument refuses with schemaViolation or documentInvalid')
  })

  // Spec: IMPS-2194
  it.each([{ suppliedArguments: { extra: true } }, { suppliedArguments: [] }, { suppliedArguments: null }])(
    'given an invalid argument payload $suppliedArguments, when the AI calls the tool, then the relay returns a malformedRequest refusal',
    async ({ suppliedArguments }) => {
      const refusal = await client.request<McpToolResult>('tools/call', { name: MEMBER, arguments: suppliedArguments })
      expect(refusal.structuredContent).toMatchObject({
        isAccepted: false,
        refusal: { member: MEMBER, refusedBy: 'relay', reason: 'malformedRequest' },
      })
    },
  )

  // Spec: IMPS-2193, IMPS-2194
  it('given a new MCP client, when it initializes and lists the tools, then it can discover the argument-free conversion tool', async () => {
    const initialization = await client.request<{ instructions: string }>('initialize')
    expect(initialization.instructions).toContain(`call ${MEMBER} first`)

    const { tools } = await client.request<{ tools: readonly McpTool[] }>('tools/list')
    const tool = tools.find(({ name }) => name === MEMBER)
    expect(tool?.inputSchema).toEqual({ type: 'object', properties: {} })
    for (const word of ['Excel', 'PowerPoint', 'PDF', 'image', 'schedule', 'GRS JSON']) {
      expect(tool?.description).toContain(word)
    }
  })
})

describe('FR-392 through GoodRelax Scheduler Command Line Interface', () => {
  // Spec: SCN-277, SCN-278, SCN-279
  it('given no file, when the AI reads the instructions, then stdout has the shared prompt followed by file validation steps', async () => {
    const cli = cliWithoutFiles()
    expect(await cli.run(MEMBER)).toBe(0)
    const expected = [agentParts.before, clipboardPrompt(), agentParts.cli].join('\n\n')
    expect(cli.stdout).toEqual([expected])
    expect(cli.stderr).toEqual([])

    expect(agentParts.before).toMatch(unreadableOriginalRule)
    expect(clipboardPrompt()).toMatch(unreadableOriginalRule)
    expect(cli.stdout.join('\n')).not.toContain('percentComplete is 100')
    expect(agentParts.cli).toMatch(/^# Handing over the GRS JSON \(GoodRelax Scheduler Command Line Interface\)/)
    expect(agentParts.cli).toContain('gr-scheduler-cli validateDocument <grs-json-file>')
    expect(agentParts.cli).toContain('Repeat until both counts are 0.')
    expect(agentParts.cli).toContain('Tell the person the counts and the task uids of the other checks')
  })

  // Spec: IMPS-2194, IMPS-2263, IMPS-2269
  it.each([
    { args: ['Plan.json'], message: 'unexpected argument Plan.json' },
    { args: ['--extra', 'value'], message: 'unknown argument --extra' },
  ])('given $args, when the AI calls the tool, then the CLI reports a usage error', async ({ args, message }) => {
    const cli = cliWithoutFiles()
    expect(await cli.run(MEMBER, ...args)).toBe(2)
    expect(JSON.parse(cli.stdout.join('\n'))).toMatchObject({
      isAccepted: false,
      refusal: { member: MEMBER, refusedBy: 'relay', reason: 'malformedRequest' },
    })
    expect(cli.stderr.join('\n')).toContain(message)
  })

  // Spec: IMPS-2193, IMPS-2194
  it('given a CLI caller, when it reads the tool list and help, then it sees a command that takes no file or options', async () => {
    const cli = cliWithoutFiles()
    expect(HEADLESS_TOOLS).toContain(MEMBER)
    expect(await cli.run('--help')).toBe(0)
    expect(cli.stdout.join('\n')).toContain(`\n  ${MEMBER}  `)

    const tool = cliWithoutFiles()
    expect(await tool.run(MEMBER, '--help')).toBe(0)
    expect(tool.stdout.join('\n').split('\n')[0]).toBe(`Usage: ${TOOL_NAME} ${MEMBER}`)
  })
})
