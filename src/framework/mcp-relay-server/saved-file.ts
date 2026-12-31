// File: SavedFile: judges the file name an AI gives GoodRelax Scheduler Relay, finds the file it names, and writes the export there.
// @unit      UF-324   (docs/spec/05-07-design.md, table T-075)
// @component McpRelayServer, layer Framework (table T-062)
// @purity    non-pure

import { randomBytes } from 'node:crypto'
import { lstat, realpath, rename, unlink, writeFile } from 'node:fs/promises'
import { basename, dirname, join, parse, resolve } from 'node:path'

import { backupNotRestoredMessage, relayRefusalResult, type mcpToolResultOf } from '../../adapter/mcp-tool-translator/mcp-tool-translator'
import { HIDDEN_CHARACTERS, linkedFolderOf, madeFolderInside, saveFolderOf, type SaveFolderOptions } from './save-folder-permission'

type McpToolResult = ReturnType<typeof mcpToolResultOf>

// Why: Windows opens these as devices whatever extension follows; `:` would open an alternate data stream.
const DEVICE_NAME = /^(con|prn|aux|nul|com[0-9¹²³]|lpt[0-9¹²³]|conin\$|conout\$)$/i
const FORBIDDEN_CHARACTERS = /[<>:"|?*\u0000-\u001f]/
// Why: Windows reads a slash as a backslash, so any two leading separators start a network path.
const FULL_PATH_START = /^(?:[a-z]:[\\/]|[\\/]{1,2})/i
const NETWORK_START_LENGTH = 2
const FEWEST_NETWORK_PARTS = 3
const PATH_SEPARATORS = /[\\/]/
const LONGEST_NAME_PART = 255
const BACKUP_MARK = '-auto-bak'
const TEMP_NAME_BYTES = 6

/** @purity pure */
function namePartProblemOf(part: string): string | null {
  if (part === '' || part === '.' || part === '..') return 'must not hold an empty part, "." or ".."'
  if (part.length > LONGEST_NAME_PART) return `must not hold a part longer than ${LONGEST_NAME_PART} characters`
  if (/[. ]$/.test(part)) return 'must not hold a part ending in a dot or a space'
  if (DEVICE_NAME.test(part.split('.')[0]!.trimEnd())) return `must not name the device "${part}"`
  return null
}

// Trap: Node.js reads a path with a drive letter on macOS and Linux as a relative name and would make a file with that whole name.
/** @purity pure */
function fullPathProblemOf(start: string, partCount: number, platform: NodeJS.Platform): string | null {
  if (platform !== 'win32') return start === '' || start.startsWith('/') ? null : 'fileName is a full path of another operating system'
  const isShort = start.length === NETWORK_START_LENGTH && partCount < FEWEST_NETWORK_PARTS
  return isShort ? 'fileName must name a computer, a shared folder and a file in a network path' : null
}

/** @purity pure */
export function isFullPathName(fileName: string): boolean {
  return FULL_PATH_START.test(fileName)
}

// Spec: AG-12, IMPS-2255
/** @purity pure */
export function saveNameProblemOf(fileName: unknown, extension: string, platform: NodeJS.Platform = process.platform): string | null {
  if (typeof fileName !== 'string' || fileName === '') return 'fileName must be a non-empty string'
  const start = FULL_PATH_START.exec(fileName)?.[0] ?? ''
  const name = fileName.slice(start.length)
  if (FORBIDDEN_CHARACTERS.test(name) || HIDDEN_CHARACTERS.test(name) || (start === '' && PATH_SEPARATORS.test(fileName[0]!))) {
    return 'fileName must be a name relative to the save folder, or a full path: no control character, ' +
      'no ":" except after the drive letter and none of < > " | ? *'
  }
  const parts = name.split(PATH_SEPARATORS)
  for (const part of parts) {
    const problem = namePartProblemOf(part)
    if (problem !== null) return `fileName ${problem}`
  }
  const pathProblem = fullPathProblemOf(start, parts.length, platform)
  if (pathProblem !== null) return pathProblem
  return fileName.toLowerCase().endsWith(extension) ? null : `fileName must end in ${extension}`
}

export interface SaveTarget {
  readonly path: string
  readonly isExisting: boolean
}

/** @purity non-pure */
export async function usedFolderOf<T>(member: string, folder: string, use: () => Promise<T>): Promise<T | McpToolResult> {
  try {
    return await use()
  } catch (error) {
    return relayRefusalResult(member, 'saveFolderUnavailable', `The save folder ${folder} cannot be made or read: ${String(error)}`, { saveFolderPath: folder })
  }
}

// Spec: AG-12, IMPS-2281
/** @purity non-pure */
export async function saveTargetOf(
  options: SaveFolderOptions,
  member: string,
  fileName: string,
  allowedFolder: string | null,
  mayReplace: boolean,
): Promise<SaveTarget | McpToolResult> {
  const saveFolder = saveFolderOf(options)
  const holder = allowedFolder ?? (await usedFolderOf(member, saveFolder, () => linkedFolderOf(options, saveFolder)))
  if (typeof holder !== 'string') return holder
  // Trap: a Windows path without a drive letter would take the drive of the allowed folder, not the drive the permission was checked on.
  const named = allowedFolder === null ? resolve(holder, fileName) : resolve(fileName)
  const made = await usedFolderOf(member, dirname(named), () => madeFolderInside(options, holder, named))
  if ('problem' in made) return relayRefusalResult(member, 'badFileName', `fileName ${fileName} ${made.problem}`, { fileName })
  if (!('folder' in made)) return made
  const path = join(made.folder, basename(named))
  const held = await lstatOrAbsent(path)
  if (held !== null && !held.isFile()) {
    return relayRefusalResult(member, 'badFileName', `fileName ${fileName} names a folder or a link, not a file`, { fileName })
  }
  const target = { path, isExisting: held !== null }
  return target.isExisting && !mayReplace ? fileExistsResult(member, target) : target
}

/** @purity pure */
function fileExistsResult(member: string, target: SaveTarget): McpToolResult {
  return relayRefusalResult(
    member,
    'fileExists',
    `${target.path} already exists. Ask the person whether to replace the file, ` +
      'then call again with canOverwrite true; the old file is kept in the same folder with -auto-bak added to the name (for example plan-auto-bak.json).',
    { existingFilePath: target.path },
  )
}

/** @purity non-pure */
async function lstatOrAbsent(path: string): Promise<Awaited<ReturnType<typeof lstat>> | null> {
  try {
    return await lstat(path)
  } catch (error) {
    if ((error as NodeJS.ErrnoException | null)?.code === 'ENOENT') return null
    throw error
  }
}

// Spec: IMPS-2279
// Trap: on Windows even a look at a network path touches the network, so a network path is never looked at before the permission.
/** @purity non-pure */
export async function heldFileRefusalOf(member: string, fullPath: string, platform: NodeJS.Platform): Promise<McpToolResult | null> {
  if (platform === 'win32' && FULL_PATH_START.exec(fullPath)?.[0].length === NETWORK_START_LENGTH) return null
  try {
    const path = join(await realpath(dirname(fullPath)), basename(fullPath))
    return (await lstat(path)).isFile() ? fileExistsResult(member, { path, isExisting: true }) : null
  } catch {
    return null
  }
}

// Spec: AG-12, AV-21
/** @purity pure */
function backupPathOf(path: string): string {
  const { dir, name, ext } = parse(path)
  return join(dir, `${name}${BACKUP_MARK}${ext}`)
}

// Spec: NFR-017, IMPS-2112, AG-12, AV-21
// Why: the new bytes go to a temporary file first, so a write that stops half way leaves the old file whole.
/** @purity non-pure */
export async function writeSaveTarget(member: string, target: SaveTarget, bytes: Buffer): Promise<McpToolResult> {
  const temporary = join(dirname(target.path), `.${basename(target.path)}.${randomBytes(TEMP_NAME_BYTES).toString('hex')}.tmp`)
  const backup = backupPathOf(target.path)
  let isMovedToBackup = false
  try {
    await writeFile(temporary, bytes, { flag: 'wx' })
    if (target.isExisting) {
      await rename(target.path, backup)
      isMovedToBackup = true
    }
    await rename(temporary, target.path)
  } catch (error) {
    const isLeftInBackup = isMovedToBackup && (await rename(backup, target.path).then(() => false, () => true))
    await unlink(temporary).catch(() => undefined)
    const failure = `${target.path} could not be written: ${String(error)}`
    const message = isLeftInBackup ? backupNotRestoredMessage(failure, basename(target.path), backup) : failure
    return relayRefusalResult(member, 'saveFolderUnavailable', message, { saveFolderPath: dirname(target.path) })
  }
  const saved = { isAccepted: true, savedFilePath: target.path, savedFileBytes: bytes.length, backupFilePath: target.isExisting ? backup : null }
  return { content: [{ type: 'text', text: JSON.stringify(saved) }], structuredContent: saved }
}
