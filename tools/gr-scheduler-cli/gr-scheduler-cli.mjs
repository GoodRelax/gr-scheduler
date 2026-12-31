// File: gr-scheduler-cli: Bundles and launches the CLI from the repository.

import { existsSync, mkdtempSync, readFileSync, realpathSync, rmdirSync, unlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const BUNDLE_FAILURE_EXIT_CODE = 3
const BUNDLE_FILE_NAME = 'cli.mjs'
const BUNDLE_FILE_ERROR_CAUSES = Object.freeze({
  ENOENT: 'no such file',
  EACCES: 'permission denied',
  EPERM: 'operation not permitted',
  ENOTDIR: 'not a directory',
  ENOSPC: 'no space left',
})

/** @purity pure */
export function launcherFailureMessageOf(error) {
  if (error instanceof Error) {
    if ('syscall' in error || 'path' in error || 'dest' in error) {
      const cause = Object.hasOwn(BUNDLE_FILE_ERROR_CAUSES, error.code)
        ? BUNDLE_FILE_ERROR_CAUSES[error.code]
        : 'filesystem operation failed'
      return `${BUNDLE_FILE_NAME}: ${cause}`
    }
    if (error.code === 'ERR_MODULE_NOT_FOUND' || error.code === 'MODULE_NOT_FOUND') {
      return `${BUNDLE_FILE_NAME}: CLI module unavailable. Install the repository dependencies or use the standalone bundle.`
    }
  }
  return `${BUNDLE_FILE_NAME}: CLI bundle build or load failed`
}

// @purity non-pure
export async function reportFailure(error, exitCode = BUNDLE_FAILURE_EXIT_CODE) {
  // Why: loading the identity as JavaScript also works on Node versions without TypeScript support.
  const identitySource = readFileSync(new URL('./tool-identity.ts', import.meta.url))
  const { TOOL_NAME } = await import(`data:text/javascript;base64,${identitySource.toString('base64')}`)
  const message = error instanceof Error ? error.message : String(error)
  process.stderr.write(`${TOOL_NAME}: ${message.replace(/\s+/g, ' ').trim()}\n`)
  process.exitCode = exitCode
}

// @purity non-pure
async function loadCli() {
  const { bundleCli } = await import('./build-standalone.mjs')
  const bundleSource = await bundleCli()
  const bundleDirectory = mkdtempSync(join(tmpdir(), 'grs-'))
  const bundlePath = join(bundleDirectory, BUNDLE_FILE_NAME)
  try {
    writeFileSync(bundlePath, bundleSource, 'utf8')
    return await import(pathToFileURL(bundlePath).href)
  } finally {
    // Trap: rmSync of Node.js 24 on Windows stops the process when the temporary folder holds Japanese text.
    if (existsSync(bundlePath)) unlinkSync(bundlePath)
    rmdirSync(bundleDirectory)
  }
}

// @purity non-pure
async function launchCli() {
  let cli
  try {
    cli = await loadCli()
  } catch (error) {
    await reportFailure(launcherFailureMessageOf(error))
    return
  }
  process.exitCode = await cli.main(process.argv.slice(2), cli.createNodeIo())
}

if (process.argv[1] && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))) {
  await launchCli()
}
