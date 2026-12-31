// File: build-standalone: Builds the CLI as a single Node.js module.

import { createHash } from 'node:crypto'
import { mkdirSync, realpathSync, writeFileSync } from 'node:fs'
import { basename, dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { build } from 'rolldown'

import { buildVersion } from '../relay_version.mjs'

const ROOT = fileURLToPath(new URL('../../', import.meta.url))
const ENTRY_PATH = fileURLToPath(new URL('./gr-scheduler-cli-main.ts', import.meta.url))
const STANDALONE_ENTRY_ID = '\0standalone-entry'
const USAGE_ERROR_EXIT_CODE = 2

// @purity pure
function standaloneEntryPlugin() {
  return {
    name: 'standalone-entry',
    // @purity pure
    resolveId(id) {
      if (id === STANDALONE_ENTRY_ID) return id
      return undefined
    },
    // @purity semi-pure-immutable
    load(id) {
      if (id !== STANDALONE_ENTRY_ID) return undefined
      return [
        `import { main, createNodeIo } from ${JSON.stringify(ENTRY_PATH.replaceAll('\\', '/'))}`,
        'process.exitCode = await main(process.argv.slice(2), createNodeIo())',
      ].join('\n')
    },
  }
}

// Spec: IMPS-2272, IMPS-2273, IMPS-2274
// @purity non-pure
export async function bundleCli({ isStandalone = false, version = buildVersion() } = {}) {
  const result = await build({
    // Why: the bundler writes module paths relative to cwd, so the folder of the caller would change the bytes.
    cwd: ROOT,
    input: isStandalone ? STANDALONE_ENTRY_ID : ENTRY_PATH,
    platform: 'node',
    plugins: isStandalone ? [standaloneEntryPlugin()] : [],
    transform: {
      define: {
        __GR_SCHEDULER_CLI_VERSION__: JSON.stringify(version.semver),
        __GR_SCHEDULER_CLI_BUILT_AT__: JSON.stringify(version.builtAt),
      },
    },
    // @purity non-pure
    onLog(level, log, emitLog) {
      if (level === 'error') emitLog(level, log)
    },
    output: { format: 'esm', codeSplitting: false },
    write: false,
  })
  const [chunk] = result.output
  if (result.output.length !== 1 || chunk?.type !== 'chunk') {
    throw new Error('expected one JavaScript bundle')
  }
  return chunk.code
}

// Spec: IMPS-2276
// @purity pure
function sha256LineOf(bytes, fileName) {
  return `${createHash('sha256').update(bytes).digest('hex')}  ${fileName}\n`
}

// @purity non-pure
async function writeStandalone(args) {
  const [option, outputPath, hashOption] = args
  const isUsable = option === '--out' && outputPath?.endsWith('.mjs') && !outputPath.startsWith('--')
    && args.length <= 3 && (hashOption === undefined || hashOption === '--sha256')
  if (!isUsable) {
    const { reportFailure } = await import('./gr-scheduler-cli.mjs')
    await reportFailure(new Error('usage: node build-standalone.mjs --out <file.mjs> [--sha256]'), USAGE_ERROR_EXIT_CODE)
    return
  }
  try {
    mkdirSync(dirname(resolve(outputPath)), { recursive: true })
    const bytes = Buffer.from(await bundleCli({ isStandalone: true }), 'utf8')
    writeFileSync(outputPath, bytes)
    if (hashOption !== undefined) writeFileSync(`${outputPath}.sha256`, sha256LineOf(bytes, basename(outputPath)), 'utf8')
  } catch (error) {
    const { reportFailure } = await import('./gr-scheduler-cli.mjs')
    await reportFailure(error)
  }
}

if (process.argv[1] && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))) {
  await writeStandalone(process.argv.slice(2))
}
