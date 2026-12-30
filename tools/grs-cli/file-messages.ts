// File: file-messages: Reports file errors using names supplied to the CLI.

import { isAbsolute } from 'node:path'

import { BACKUP_SUFFIX } from './cli-io'

const FILE_ERROR_CAUSES = Object.freeze({
  ENOENT: 'no such file',
  EACCES: 'permission denied',
  EPERM: 'operation not permitted',
  EBUSY: 'in use by another program',
  EEXIST: 'file already exists',
  EISDIR: 'is a directory',
  ENOTDIR: 'not a directory',
})

// Why: runNamedFileOperation passes this error on unchanged, so the core can tell which refusal the unread bytes cause.
export class NotUtf8Error extends Error {
  /** @purity pure */
  constructor() {
    super('the bytes are not UTF-8 text')
  }
}

// Spec: IMPS-2267
// Trap: Buffer.toString('utf8') replaces unreadable bytes with U+FFFD without an error; ignoreBOM keeps a leading BOM in the text.
/** @purity pure */
export function utf8TextOf(bytes: Uint8Array): string {
  try {
    return new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes)
  } catch (error) {
    if (error instanceof TypeError) throw new NotUtf8Error()
    throw error
  }
}

type FileSystemError = NodeJS.ErrnoException & { readonly dest?: string }

/** @purity pure */
export function hasErrorCode(error: unknown, code: string): boolean {
  return error instanceof Error && 'code' in error && error.code === code
}

/** @purity pure */
function isAbsolutePath(path: string | undefined): path is string {
  return path !== undefined && isAbsolute(path)
}

// Why: a message that gives a .bak the name of the schedule hides which file the OS refused.
/** @purity pure */
function givenNameOf(path: string, givenName: string, resolvedPaths: readonly string[]): string {
  const isBackup = path.endsWith(BACKUP_SUFFIX) && resolvedPaths.includes(path.slice(0, -BACKUP_SUFFIX.length))
  return isBackup ? `${givenName}${BACKUP_SUFFIX}` : givenName
}

/** @purity pure */
export function fileErrorMessageOf(error: unknown, givenName: string, resolvedPaths: readonly string[]): string {
  const failure = error instanceof Error ? error as FileSystemError : undefined
  const code = failure?.code
  if (code !== undefined && Object.hasOwn(FILE_ERROR_CAUSES, code)) {
    const refusedPath = failure?.dest ?? failure?.path ?? ''
    return `${givenNameOf(refusedPath, givenName, resolvedPaths)}: ${FILE_ERROR_CAUSES[code as keyof typeof FILE_ERROR_CAUSES]}`
  }
  const message = failure?.message ?? String(error)
  const absolutePaths = [...new Set([...resolvedPaths, failure?.path, failure?.dest].filter(isAbsolutePath))]
  if (absolutePaths.length === 0) return message
  const alternatives = absolutePaths
    .sort((first, second) => second.length - first.length)
    .map((path) => path.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
  return message.replace(new RegExp(alternatives.join('|'), 'g'), (path) => givenNameOf(path, givenName, resolvedPaths))
}

/** @purity non-pure */
export function runNamedFileOperation<T>(givenName: string, resolvedPaths: readonly string[], operation: () => T): T {
  try {
    return operation()
  } catch (error) {
    if (error instanceof NotUtf8Error) throw error
    throw new Error(fileErrorMessageOf(error, givenName, resolvedPaths), { cause: error })
  }
}
