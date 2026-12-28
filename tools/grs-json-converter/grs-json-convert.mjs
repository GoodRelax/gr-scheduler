#!/usr/bin/env node
// @ts-check
// The batch command of the GRS JSON Version Converter: converts many GRS JSON files at once.
// Spec: tools/grs-json-converter/spec/grs-json-converter-spec-ja.md section 5 (JCB-1 to JCB-8,
// JCR-22 to JCR-27). Node.js 20 or later, standard modules only, no network. It reads only the
// files of this folder and its inputs, so the folder works on its own.

import { mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { basename, dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import {
  checkVersionTable,
  convertBetween,
  convertedText,
  detectVersion,
  isTargetVersion,
  newestIndex,
  outputNameOf,
  withoutBom,
} from './grs-json-versions.mjs'

const HERE = dirname(fileURLToPath(import.meta.url))
const COMMAND = 'node tools/grs-json-converter/grs-json-convert.mjs'

/** @typedef {import('./grs-json-versions.mjs').VersionTable} VersionTable */
/** @typedef {{ to: string | undefined, out: string, overwrite: boolean, inputs: string[] }} Options */

class UsageError extends Error {}

/** @param {VersionTable} table */
function usageText(table) {
  const names = table.versions.filter((version) => isTargetVersion(table, version)).map((version) => version.name)
  return [
    'Usage:',
    `  ${COMMAND} [--to <version>] --out <folder> [--overwrite] <input>...`,
    `  ${COMMAND} --help`,
    '',
    'Converts GRS JSON files into the format of a newer version. The input files are never changed.',
    '',
    `  --to <version>  the version to convert to: ${names.join(', ')}. Default: ${names[names.length - 1]} (the newest)`,
    '  --out <folder>  where the converted files are written. Required; created if missing',
    '  --overwrite     replace a converted file that already exists',
    '  <input>...      files or folders; for a folder, the .json files directly in it',
    '  --help          show this text',
    '',
    'Exit code: 0 all converted or skipped, 1 some input failed, 2 wrong usage (nothing written).',
  ].join('\n')
}

/**
 * Reads the arguments (table 5). Throws UsageError for wrong usage (JCR-24).
 * @param {string[]} args
 * @param {VersionTable} table
 * @returns {Options}
 */
function parseArgs(args, table) {
  /** @type {{ to: string | undefined, out: string | undefined, overwrite: boolean, inputs: string[] }} */
  const options = { to: undefined, out: undefined, overwrite: false, inputs: [] }
  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index]
    if (arg === '--to' || arg === '--out') {
      const value = args[index + 1]
      if (value === undefined || value.startsWith('--')) throw new UsageError(`${arg} needs a value`)
      const field = arg === '--to' ? 'to' : 'out'
      if (options[field] !== undefined) throw new UsageError(`${arg} is given twice`)
      options[field] = value
      index += 1
    } else if (arg === '--overwrite') {
      options.overwrite = true
    } else if (arg.startsWith('--')) {
      throw new UsageError(`unknown option ${arg}`)
    } else {
      options.inputs.push(arg)
    }
  }
  if (options.out === undefined) throw new UsageError('--out <folder> is required')
  if (options.inputs.length === 0) throw new UsageError('no input file or folder is given')
  if (options.to !== undefined) {
    const named = table.versions.find((version) => version.name === options.to)
    if (named === undefined) {
      throw new UsageError(`--to ${options.to} is not a known version (${table.versions.filter((version) => isTargetVersion(table, version)).map((version) => version.name).join(', ')})`)
    }
    // JCR-31: a version the converter only reads is no target (JCR-7).
    if (!isTargetVersion(table, named)) {
      const newest = table.versions[newestIndex(table)]?.name ?? ''
      throw new UsageError(`--to ${named.name}: the converter only reads ${named.label.en} files and writes no ${named.label.en} files. Use --to ${newest}.`)
    }
  }
  return { to: options.to, out: options.out, overwrite: options.overwrite, inputs: options.inputs }
}

/**
 * The key two paths of one file share. Windows and macOS file names ignore case.
 * @param {string} path
 */
function samePathKey(path) {
  const full = resolve(path)
  return process.platform === 'win32' || process.platform === 'darwin' ? full.toLowerCase() : full
}

/**
 * The input files in order (JCB-4): a folder gives the .json files directly in it, by name;
 * a file named twice is taken once. A missing input is wrong usage.
 * @param {string[]} inputs
 * @returns {string[]}
 */
function inputFiles(inputs) {
  /** @type {string[]} */
  const files = []
  const seen = new Set()
  const take = (/** @type {string} */ path) => {
    const key = samePathKey(path)
    if (seen.has(key)) return
    seen.add(key)
    files.push(path)
  }
  for (const input of inputs) {
    let stat
    try {
      stat = statSync(input)
    } catch {
      throw new UsageError(`the input ${input} does not exist`)
    }
    if (stat.isDirectory()) {
      const names = readdirSync(input).filter((name) => /\.json$/i.test(name)).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0))
      for (const name of names) {
        const path = join(input, name)
        if (statSync(path).isFile()) take(path)
      }
    } else if (stat.isFile()) {
      take(input)
    } else {
      throw new UsageError(`the input ${input} is neither a file nor a folder`)
    }
  }
  return files
}

/**
 * Screen text is ASCII only (JCR-23): any other character is written as \\uXXXX.
 * @param {string} text
 */
function ascii(text) {
  return text.replace(/[^\x20-\x7e]/g, (char) => `\\u${char.charCodeAt(0).toString(16).padStart(4, '0')}`)
}

/** @param {unknown} error */
function messageOf(error) {
  return error instanceof Error ? error.message : String(error)
}

/**
 * Converts one input (JCR-25, JCR-26). Returns the line kind, the text after it, and the notes.
 * @param {string} file
 * @param {{ table: VersionTable, targetIndex: number, options: Options, inputKeys: Set<string>, claimed: Map<string, string> }} run
 * @returns {{ kind: 'converted' | 'skipped' | 'failed', text: string, notes?: string[] }}
 */
function convertOne(file, run) {
  const { table, targetIndex, options } = run
  const target = table.versions[targetIndex]
  const failed = (/** @type {string} */ reason) => ({ kind: /** @type {const} */ ('failed'), text: `${file}: ${reason}` })
  let raw
  try {
    raw = readFileSync(file, 'utf8')
  } catch (error) {
    return failed(`the file could not be read: ${messageOf(error)}`)
  }
  let doc
  try {
    doc = JSON.parse(withoutBom(raw))
  } catch (error) {
    return failed(`the file is not JSON: ${messageOf(error)}`)
  }
  const found = detectVersion(table, doc)
  if (found.kind === 'notGrs') return failed('the file is not a GRS JSON file: the file has none of grsJsonVersion, schemaVersionUtc, or schemaVersion')
  if (found.kind === 'unknown') {
    return failed(`this converter does not know the version of the file (${found.key} ${found.value}); it may be newer than this converter`)
  }
  const source = table.versions[found.index]
  // JCR-30: a newer minor or patch of the same major (JCR-28) is reported by its own grsJsonVersion.
  if (found.index === targetIndex) return { kind: 'skipped', text: `${file}: already ${found.value === target.value ? target.name : found.value}` }
  if (found.index > targetIndex) {
    return failed(`the file is ${source.name}, which is newer than ${target.name}; conversion to an older version is not offered`)
  }
  const outPath = join(options.out, outputNameOf(basename(file), target.name, table))
  const outKey = samePathKey(outPath)
  if (run.inputKeys.has(outKey)) return failed(`the output ${outPath} is one of the inputs`)
  const earlier = run.claimed.get(outKey)
  if (earlier !== undefined) return failed(`the output ${outPath} was already written for ${earlier} in this run`)
  const result = convertBetween(table, doc, found.index, targetIndex)
  if (!result.ok) return failed(result.message)
  try {
    writeFileSync(outPath, convertedText(result.doc), { encoding: 'utf8', flag: options.overwrite ? 'w' : 'wx' })
  } catch (error) {
    if (/** @type {NodeJS.ErrnoException} */ (error).code === 'EEXIST') {
      return failed(`the output ${outPath} already exists (use --overwrite to replace it)`)
    }
    return failed(`the output ${outPath} could not be written: ${messageOf(error)}`)
  }
  run.claimed.set(outKey, file)
  return { kind: 'converted', text: `${file} -> ${outPath} (${result.notes.length} notes)`, notes: result.notes }
}

/**
 * @param {string[]} args
 * @param {{ out: (line: string) => void, err: (line: string) => void }} io
 * @returns {number} the exit code (table 6)
 */
export function main(args, io) {
  const table = checkVersionTable(JSON.parse(readFileSync(join(HERE, 'grs-json-versions.json'), 'utf8')))
  if (args.includes('--help')) {
    io.out(usageText(table))
    return 0
  }
  let options
  let files
  try {
    options = parseArgs(args, table)
    files = inputFiles(options.inputs)
    mkdirSync(options.out, { recursive: true })
  } catch (error) {
    if (!(error instanceof UsageError) && /** @type {NodeJS.ErrnoException} */ (error).code === undefined) throw error
    io.err(ascii(`error: ${messageOf(error)}`))
    io.err(usageText(table))
    return 2
  }
  const targetIndex = options.to === undefined ? newestIndex(table) : table.versions.findIndex((version) => version.name === options.to)
  const run = { table, targetIndex, options, inputKeys: new Set(files.map(samePathKey)), claimed: new Map() }
  const counts = { converted: 0, skipped: 0, failed: 0 }
  for (const file of files) {
    const line = convertOne(file, run)
    counts[line.kind] += 1
    io.out(ascii(`${line.kind.padEnd(9)} ${line.text}`))
    for (const note of line.notes ?? []) io.out(ascii(`    ${note}`))
  }
  io.out(`${counts.converted} converted, ${counts.skipped} skipped, ${counts.failed} failed`)
  return counts.failed > 0 ? 1 : 0
}

if (process.argv[1] !== undefined && samePathKey(process.argv[1]) === samePathKey(fileURLToPath(import.meta.url))) {
  process.exitCode = main(process.argv.slice(2), {
    out: (line) => process.stdout.write(`${line}\n`),
    err: (line) => process.stderr.write(`${line}\n`),
  })
}
