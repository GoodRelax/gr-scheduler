// File: cr-796-manuscript-english: CR-796 spec-only reader: the English (`en`) of the manuscripts the MCP descriptions are printed from (design-mcp-relay.md 3.1).

import { readRepoFile } from '../spec-files'
import { join } from 'node:path'

const SOURCE = join(process.cwd(), 'docs', 'spec', '_source')

interface Cell {
  readonly ja?: string | readonly string[]
  readonly en?: string | readonly string[]
}

interface ManuscriptKey {
  readonly name: string
  readonly meaning: Cell
}

interface ManuscriptMember {
  readonly id: string
  readonly name: string
  readonly carries: Cell
  readonly arguments: readonly ManuscriptKey[]
  readonly mcpOnlyKeys?: readonly ManuscriptKey[]
}

interface ManuscriptCommand {
  readonly id: string
  readonly name: string
  readonly carries: Cell
}

// Why: the generator joins the lines of an `en` cell with newlines after trimming each line and the whole.
export const englishOf = (cell: Cell): string => {
  const lines = typeof cell.en === 'string' ? [cell.en] : [...(cell.en ?? [])]
  return lines.map((line) => line.trim()).join('\n').trim()
}

export const englishLinesOf = (cell: Cell): string[] =>
  (typeof cell.en === 'string' ? [cell.en] : [...(cell.en ?? [])]).map((line) => line.trim())

const raw = (file: string): string => readRepoFile(join(SOURCE, file), 'utf8')

// Why: a manuscript holds a token where the generator prints a version (design-mcp-relay.md 3.1, CR-960).
export const withVersionsFilled = (text: string): string => {
  const ledger = JSON.parse(raw('grs-json-changes.json')) as { changes: { grsJsonVersion: string }[] }
  const agentApi = JSON.parse(raw('agent-api-members.json')) as { version: string }
  return text.replaceAll('{{grsJsonVersion}}', ledger.changes.at(-1)?.grsJsonVersion ?? '').replaceAll('{{agentApiVersion}}', agentApi.version)
}

const read = <T>(file: string): T => JSON.parse(withVersionsFilled(raw(file))) as T

export const manuscriptMembers = (): readonly ManuscriptMember[] =>
  read<{ members: { rows: ManuscriptMember[] } }>('agent-api-members.json').members.rows

export const manuscriptMember = (name: string): ManuscriptMember => {
  const found = manuscriptMembers().find((one) => one.name === name)
  if (found === undefined) throw new Error(`the manuscript has no member ${name}`)
  return found
}

// Why: a key of an MCP tool is an argument or, for a member with MCP-only keys, one of those (AG-12 (5)).
export const keyMeaningEnglish = (member: string, key: string): string => {
  const row = manuscriptMember(member)
  const found = [...row.arguments, ...(row.mcpOnlyKeys ?? [])].find((one) => one.name === key)
  if (found === undefined) throw new Error(`the manuscript has no key ${key} of ${member}`)
  return englishOf(found.meaning)
}

export const manuscriptCommands = (): readonly ManuscriptCommand[] =>
  read<{ rows: ManuscriptCommand[] }>('document-commands.json').rows

export const commandEnglish = (name: string): string => {
  const found = manuscriptCommands().find((one) => one.name === name)
  if (found === undefined) throw new Error(`the manuscript has no command ${name}`)
  return englishOf(found.carries)
}
