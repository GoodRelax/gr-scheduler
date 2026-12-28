// File: build-standalone: Builds the CLI as a single Node.js module.

import { mkdirSync, realpathSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { build } from 'rolldown'

const ENTRY_PATH = fileURLToPath(new URL('./grs-cli-main.ts', import.meta.url))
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

// @purity non-pure
export async function bundleCli(isStandalone = false) {
  const result = await build({
    input: isStandalone ? STANDALONE_ENTRY_ID : ENTRY_PATH,
    platform: 'node',
    plugins: isStandalone ? [standaloneEntryPlugin()] : [],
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

// @purity non-pure
async function writeStandalone(args) {
  const [option, outputPath] = args
  if (args.length !== 2 || option !== '--out' || outputPath.startsWith('--') || !outputPath.endsWith('.mjs')) {
    const { reportFailure } = await import('./grs-cli.mjs')
    await reportFailure(new Error('usage: node build-standalone.mjs --out <file.mjs>'), USAGE_ERROR_EXIT_CODE)
    return
  }
  try {
    mkdirSync(dirname(resolve(outputPath)), { recursive: true })
    writeFileSync(outputPath, await bundleCli(true), 'utf8')
  } catch (error) {
    const { reportFailure } = await import('./grs-cli.mjs')
    await reportFailure(error)
  }
}

if (process.argv[1] && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))) {
  await writeStandalone(process.argv.slice(2))
}
