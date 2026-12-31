// File: cr-948b-conversion-instruction-rows.contract.test: Checks the conversion instructions returned by the clipboard, GoodRelax Scheduler Command Line Interface and GoodRelax Scheduler Relay.

import { once } from 'node:events'
import { PassThrough } from 'node:stream'

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { McpToolResult } from '../../src/adapter/mcp-tool-translator/mcp-tool-translator'
import { startMcpRelay, type McpRelay } from '../../src/framework/mcp-relay-server/mcp-relay-server'
import startupTemplateManifest from '../../src/framework/single-html-shell/startup-template-manifest.json'
import prompt from '../../src/use-case/import-schedule-from-image/image-to-grs-json-prompt.json'
import { imageToJsonPromptText } from '../../src/use-case/import-schedule-from-image/import-schedule-from-image'
import { main, type CliIo } from '../../tools/gr-scheduler-cli/gr-scheduler-cli-core'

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
  "When the original has a date or a person's name that you cannot read, " +
  'or a bar whose dates you cannot place on the time scale, ' +
  'do not fill the date or the name with a guess: ask the person, ' +
  'and write the GRS JSON after the person answers.'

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

async function agentInstructionTexts(client: ReturnType<typeof stdioClient>) {
  const cli = cliWithoutFiles()
  expect(await cli.run(MEMBER)).toBe(0)
  expect(cli.stdout).toHaveLength(1)

  const result = await client.request<McpToolResult>('tools/call', { name: MEMBER })
  expect(result.content).toHaveLength(1)
  const [item] = result.content
  if (item?.type !== 'text') throw new Error('Expected conversion instructions as text')

  return { cli: cli.stdout.join(''), relay: item.text }
}

describe('FR-392 conversion instruction rows', () => {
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

  // Spec: IMPS-2185
  it('given the English clipboard prompt, when the AI reads both tool instructions, then all three carry the same manuscript once', async () => {
    const { cli, relay } = await agentInstructionTexts(client)
    for (const instruction of [clipboardPrompt(), cli, relay]) {
      expect(instruction.split(prompt.en)).toHaveLength(2)
    }
  })

  // Spec: IMPS-2186
  it('given three conversion routes, when the AI reads their instructions, then only the preface and handover vary', async () => {
    const clipboard = clipboardPrompt()
    const { cli, relay } = await agentInstructionTexts(client)

    expect(clipboard).toContain('The finished GRS JSON in one code block.')
    expect(clipboard).not.toMatch(/^# (?:Before you start|Handing over the GRS JSON)/m)
    expect(cli).toBe([agentParts.before, clipboard, agentParts.cli].join('\n\n'))
    expect(relay).toBe([agentParts.before, clipboard, agentParts.relay].join('\n\n'))
    for (const instruction of [cli, relay]) {
      expect(instruction).toContain('Step 3 of "Output" changes: do not put the GRS JSON in your answer.')
    }

    expect(cli).toContain('Write the GRS JSON to the file as UTF-8 text.')
    expect(cli).toContain('Check the file: gr-scheduler-cli validateDocument <grs-json-file>')
    expect(cli).toContain(
      'When schemaViolation or documentInvalid has a problemCount above 0, read the faults GoodRelax Scheduler Command Line Interface prints on stderr, ' +
      'correct the file, and check the file again. Repeat until both counts are 0.',
    )
    expect(relay).toContain('Call importDocument with source {"grsJsonText": "<the GRS JSON>"}.')
    expect(relay).toContain(
      'When importDocument refuses with schemaViolation or documentInvalid, ' +
      'read the refusal message, correct the GRS JSON, and call importDocument again.',
    )
  })

  // Spec: IMPS-2187
  it('given conversion checks, when the AI reads the handover, then it reports other check counts and preserves schedule entries', async () => {
    const { cli, relay } = await agentInstructionTexts(client)

    expect(cli.match(/^.*\b(?:correct|fix|repair) the file\b.*$/gm)).toEqual([
      expect.stringMatching(/When schemaViolation or documentInvalid has a problemCount above 0,/),
    ])
    expect(cli).toMatch(
      /Tell the person the counts and the task uids of the other checks, and do not change the file for the other checks(?: unless the person asks)?\./,
    )
    expect(cli).toContain('Never delete a task, a date or a person only to bring a count to 0; ask the person instead.')
    expect(relay).toContain('Never delete a task, a date or a person only to pass the check; ask the person instead.')
  })

  // Spec: IMPS-2188
  it('given the instruction parts, when either tool returns them, then five parts appear in order with blank lines between them', async () => {
    const { cli, relay } = await agentInstructionTexts(client)
    const openingParts = [
      agentParts.before,
      prompt.en,
      `grsJsonVersion: ${startupTemplateManifest.grsJsonVersion}`,
      ['```json', prompt.emptyDocument, '```'].join('\n'),
    ]

    expect(cli).toBe([...openingParts, agentParts.cli].join('\n\n'))
    expect(relay).toBe([...openingParts, agentParts.relay].join('\n\n'))
  })

  // Spec: IMPS-2189
  it('given an unfilled manuscript, when the AI reads the preface, then it learns how to fill blanks and read the schema', async () => {
    const { cli, relay } = await agentInstructionTexts(client)
    for (const instruction of [cli, relay]) {
      const [preface] = instruction.split('\n\n', 1)
      expect(preface).toContain('The blanks in [ ] under "Attachments" and "Assumptions"')
      expect(preface).toContain('Fill each blank from the files the person gave you and from the words of the person.')
      expect(preface).toContain(
        'Before you write the GRS JSON, ask the person about each blank that the files and the words do not answer ' +
        'and that has no default.',
      )
      expect(preface).toContain('Keep the default of a blank that names a default, unless the person said otherwise.')
      expect(preface).toContain('No schema file is attached. Read the GRS JSON Schema with the readSchema tool instead:')
    }
  })

  // Spec: IMPS-2190
  it('given an unreadable date, assignee or bar, when the AI reads the instructions, then it must ask and wait for the answer', async () => {
    const { cli, relay } = await agentInstructionTexts(client)
    for (const instruction of [clipboardPrompt(), cli, relay]) {
      expect(instruction).toContain(unreadableOriginalRule)
      expect(instruction).toContain('When the original shows no people, do not ask about people.')
    }
  })

  // Spec: IMPS-2191
  it('given a source file or image, when the AI reads the instructions, then it learns to read cells and text directly or use the image scale', async () => {
    const { cli, relay } = await agentInstructionTexts(client)
    for (const instruction of [clipboardPrompt(), cli, relay]) {
      expect(instruction).toContain('Read the attached schedule (images, slides or spreadsheets)')
      expect(instruction).toContain(
        'When the original is a file that holds the dates and names as cells or text (a spreadsheet, slides or a PDF), ' +
        'read the dates and names from the cells or text',
      )
      expect(instruction).toContain('Read dates from the time scale and round to whole days.')
    }
  })

  // Spec: IMPS-2192
  it('given an AI using either tool, when it reads the English instruction, then it is told to write tables and questions in the person\'s language', async () => {
    const { cli, relay } = await agentInstructionTexts(client)
    for (const instruction of [cli, relay]) {
      const [preface] = instruction.split('\n\n', 1)
      expect(instruction).toContain('You are an expert at reading and converting schedules.')
      expect(instruction).not.toContain(prompt.ja)
      expect(preface).toContain('Write the tables, the lists and the questions for the person in the language the person writes in.')
    }
  })
})
