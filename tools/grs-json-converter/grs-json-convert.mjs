#!/usr/bin/env node
// @ts-check
// The batch command of the GRS JSON Version Converter: converts many GRS JSON files at once.
// Spec: tools/grs-json-converter/spec/grs-json-converter-spec-ja.md section 5 (JCB-1 to JCB-8,
// JCR-22 to JCR-27, JCR-44 to JCR-50). Node.js 20 or later, standard modules only, no network. It
// reads the contents of only the files of this folder and its inputs, so the folder works on its own.

import { randomUUID } from 'node:crypto'
import {
  accessSync, closeSync, constants, fchmodSync, fchownSync, fstatSync, fsyncSync, mkdirSync, openSync,
  readFileSync, readdirSync, realpathSync, renameSync, statSync, unlinkSync, writeFileSync,
} from 'node:fs'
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
const PERMISSION_BITS = 0o777
const NEW_FILE_MODE = 0o666
const OWNER_ONLY_MODE = 0o600
// Why: the codes with which Windows refuses to rename over a file that another program holds open.
const HELD_OPEN_CODES = new Set(['EPERM', 'EACCES', 'EBUSY'])
const HELD_OPEN = 'another program may have the file open. Close the file and run the command again.'
const OTHER_OWNER = 'another user owns the file. Choose another folder with --out, or delete the file, then run the command again.'

/** @typedef {import('./grs-json-versions.mjs').VersionTable} VersionTable */
/** @typedef {{ to: string | undefined, out: string, overwrite: boolean, inputs: string[] }} Options */
/** @typedef {{ identity: string, uid: number, gid: number, mode: number, isFolder: boolean }} FileEntry */

class UsageError extends Error {}

/** A previous output that could not be replaced, where the command knows what the user can do next. */
class NotReplaced extends Error {
  /**
   * @param {string} advice
   * @param {unknown} error
   */
  constructor(advice, error) {
    super(messageOf(error), { cause: error })
    this.advice = advice
  }
}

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
 * @param {string} path
 * @returns {FileEntry | undefined} undefined where no file stands
 * @purity semi-pure-mutable
 */
// Spec: JCR-44
function readFileEntry(path) {
  const stat = statSync(path, { bigint: true, throwIfNoEntry: false })
  if (stat === undefined) return undefined
  // Why: a file system without file numbers reports 0 for every file.
  const identity = stat.ino === 0n ? samePathKey(realpathSync.native(path)) : `${stat.dev}:${stat.ino}`
  return {
    identity,
    uid: Number(stat.uid),
    gid: Number(stat.gid),
    mode: Number(stat.mode) & PERMISSION_BITS,
    isFolder: stat.isDirectory(),
  }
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

/** @param {unknown} error */
function codeOf(error) {
  return /** @type {NodeJS.ErrnoException} */ (error).code
}

/**
 * @param {string} writtenPath
 * @param {string} outPath
 * @param {FileEntry | undefined} previous
 * @purity non-pure
 */
// Spec: JCR-45, JCR-51
function renameOver(writtenPath, outPath, previous) {
  try {
    renameSync(writtenPath, outPath)
  } catch (error) {
    if (process.platform === 'win32' && previous !== undefined && HELD_OPEN_CODES.has(codeOf(error) ?? '')) {
      throw new NotReplaced(HELD_OPEN, error)
    }
    throw error
  }
}

/**
 * @param {number} descriptor
 * @param {FileEntry} previous
 * @purity non-pure
 */
// Spec: JCR-48, JCR-52
function keepOwnerAndPermissions(descriptor, previous) {
  const created = fstatSync(descriptor)
  if (created.uid !== previous.uid || created.gid !== previous.gid) {
    try {
      fchownSync(descriptor, previous.uid, previous.gid)
    } catch (error) {
      // Why: a refusal to give only the group leaves the user the owner of the file.
      if (created.uid !== previous.uid && codeOf(error) === 'EPERM') throw new NotReplaced(OTHER_OWNER, error)
      throw error
    }
  }
  if ((fstatSync(descriptor).mode & PERMISSION_BITS) !== previous.mode) fchmodSync(descriptor, previous.mode)
}

/**
 * @param {string} path
 * @param {unknown} writeError
 * @purity non-pure
 */
// Spec: JCR-47
function removeUnfinishedFile(path, writeError) {
  try {
    unlinkSync(path)
  } catch (error) {
    const both = new Error(`${messageOf(writeError)}; ${messageOf(error)}`, { cause: writeError })
    throw writeError instanceof NotReplaced ? new NotReplaced(writeError.advice, both) : both
  }
}

/**
 * @param {string} outPath
 * @param {string} text
 * @param {FileEntry | undefined} previous
 * @param {boolean} overwrite
 * @purity non-pure
 */
// Spec: JCR-45, JCR-46, JCR-47, JCR-48, JCR-49, JCR-50, JCR-51, JCR-52
function writeOutput(outPath, text, previous, overwrite) {
  if (overwrite && previous !== undefined) {
    // Why: a rename replaces a link to a folder and a read-only file on POSIX, where opening either of them for writing fails.
    if (previous.isFolder) throw new Error(`EISDIR: illegal operation on a directory, open '${outPath}'`)
    accessSync(outPath, constants.W_OK)
  }
  const writtenPath = overwrite ? join(dirname(outPath), `.grs-${randomUUID()}.tmp`) : outPath
  const descriptor = openSync(writtenPath, 'wx', previous === undefined ? NEW_FILE_MODE : OWNER_ONLY_MODE)
  try {
    try {
      writeFileSync(descriptor, text, 'utf8')
      if (previous !== undefined) keepOwnerAndPermissions(descriptor, previous)
      fsyncSync(descriptor)
    } finally {
      closeSync(descriptor)
    }
    if (overwrite) renameOver(writtenPath, outPath, previous)
  } catch (error) {
    removeUnfinishedFile(writtenPath, error)
    throw error
  }
}

/**
 * Converts one input (JCR-25, JCR-26). Returns the line kind, the text after it, and the notes.
 * @param {string} file
 * @param {{ table: VersionTable, targetIndex: number, options: Options, inputKeys: Set<string>, inputIdentities: Set<string | undefined>, claimed: Map<string, string> }} run
 * @returns {{ kind: 'converted' | 'skipped' | 'failed', text: string, notes?: string[] }}
 * @purity non-pure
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
  // JCR-54: a file with the places before the release of 2.0.0 is converted, not skipped.
  if (found.index === targetIndex && found.isBeforeRelocation !== true) return { kind: 'skipped', text: `${file}: already ${found.value === target.value ? target.name : found.value}` }
  if (found.index > targetIndex) {
    return failed(`the file is ${source.name}, which is newer than ${target.name}; conversion to an older version is not offered`)
  }
  const outPath = join(options.out, outputNameOf(basename(file), target.name, table))
  const outKey = samePathKey(outPath)
  // Spec: JCR-51, JCR-52, JCR-53
  const notWritten = (/** @type {unknown} */ error) => failed(error instanceof NotReplaced
    ? `the output ${outPath} could not be replaced; ${error.advice} The previous output is unchanged. (${messageOf(error)})`
    : `the output ${outPath} could not be written: ${messageOf(error)}`)
  let previous
  try {
    previous = readFileEntry(outPath)
  } catch (error) {
    return notWritten(error)
  }
  if (run.inputKeys.has(outKey) || (previous !== undefined && run.inputIdentities.has(previous.identity))) {
    return failed(`the output ${outPath} is one of the inputs`)
  }
  const earlier = run.claimed.get(outKey)
  if (earlier !== undefined) return failed(`the output ${outPath} was already written for ${earlier} in this run`)
  const result = convertBetween(table, doc, found.index, targetIndex)
  if (!result.ok) return failed(result.message)
  try {
    writeOutput(outPath, convertedText(result.doc), previous, options.overwrite)
  } catch (error) {
    if (!options.overwrite && /** @type {NodeJS.ErrnoException} */ (error).code === 'EEXIST') {
      return failed(`the output ${outPath} already exists (use --overwrite to replace it)`)
    }
    return notWritten(error)
  }
  run.claimed.set(outKey, file)
  return { kind: 'converted', text: `${file} -> ${outPath} (${result.notes.length} notes)`, notes: result.notes }
}

/**
 * @param {string[]} args
 * @param {{ out: (line: string) => void, err: (line: string) => void }} io
 * @returns {number} the exit code (table 6)
 * @purity non-pure
 */
export function main(args, io) {
  const table = checkVersionTable(JSON.parse(readFileSync(join(HERE, 'grs-json-versions.json'), 'utf8')))
  if (args.includes('--help')) {
    io.out(usageText(table))
    return 0
  }
  let options
  let files
  let inputIdentities
  try {
    options = parseArgs(args, table)
    files = inputFiles(options.inputs)
    inputIdentities = new Set(files.map((file) => readFileEntry(file)?.identity))
    mkdirSync(options.out, { recursive: true })
  } catch (error) {
    if (!(error instanceof UsageError) && /** @type {NodeJS.ErrnoException} */ (error).code === undefined) throw error
    io.err(ascii(`error: ${messageOf(error)}`))
    io.err(usageText(table))
    return 2
  }
  const targetIndex = options.to === undefined ? newestIndex(table) : table.versions.findIndex((version) => version.name === options.to)
  const run = { table, targetIndex, options, inputKeys: new Set(files.map(samePathKey)), inputIdentities, claimed: new Map() }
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
