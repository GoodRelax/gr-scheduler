// File: grs-cli: Bundles and launches the CLI from the repository.

import { mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const BUNDLE_FAILURE_EXIT_CODE = 3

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
  try {
    const bundlePath = join(bundleDirectory, 'cli.mjs')
    writeFileSync(bundlePath, bundleSource, 'utf8')
    return await import(pathToFileURL(bundlePath).href)
  } finally {
    rmSync(bundleDirectory, { recursive: true, force: true })
  }
}

// @purity non-pure
async function launchCli() {
  let cli
  try {
    cli = await loadCli()
  } catch (error) {
    await reportFailure(error)
    return
  }
  process.exitCode = await cli.main(process.argv.slice(2), cli.nodeIo())
}

if (process.argv[1] && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))) {
  await launchCli()
}
