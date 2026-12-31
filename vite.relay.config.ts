import { existsSync, readFileSync } from 'node:fs'
import { artifactBuiltAt, buildVersion } from './tools/relay_version.mjs'
import { defineConfig, type Plugin } from 'vite'

// The relay's own build (FR-150, AG-12 (1); docs/spec/_assets/design-mcp-relay.md
// section 6): ONE ESM file for Node that carries the single .html built by
// `npm run build` inside itself and imports nothing but node: built-ins.
// Run it through `npm run build:relay`, which then packs the .mcpb
// (tools/build_relay_bundle.mjs).
//
// The process entry (stdin / stdout / stderr, exit when stdin ends) is a
// virtual module here, so no file under src/ exists for it: table T-075 has no
// unit for an entry, and McpRelayServer (UF-187) takes its streams as options.
// The page bytes are inlined at build time as base64, and the GRS JSON schema and
// the commands schema as strings (AG-12 (8)), so the relay reads nothing from disk when it runs.

const PAGE_HTML_PATH = 'dist/index.html'
// The two schemas the relay serves as its MCP resources (AG-12 (8), design-mcp-relay.md 3.1).
const DOCUMENT_SCHEMA_PATH = 'docs/spec/_source/grs-document.schema.json'
const COMMANDS_SCHEMA_PATH = 'docs/spec/_source/grs-commands.schema.json'
const OUTPUT_FILE_NAME = 'gr-scheduler-relay.mjs'
const ENTRY_ID = 'virtual:gr-scheduler-relay-entry'
const PAGE_HTML_ID = 'virtual:gr-scheduler-relay-page-html'
const DOCUMENT_SCHEMA_ID = 'virtual:gr-scheduler-relay-document-schema'
const COMMANDS_SCHEMA_ID = 'virtual:gr-scheduler-relay-commands-schema'
// Each virtual schema module and the generated file it inlines as a string.
const SCHEMA_PATH_OF_ID: ReadonlyMap<string, string> = new Map([
  [DOCUMENT_SCHEMA_ID, DOCUMENT_SCHEMA_PATH],
  [COMMANDS_SCHEMA_ID, COMMANDS_SCHEMA_PATH],
])
const RESOLVED_PREFIX = '\0'
const RELAY_SERVER_MODULE = '/src/framework/mcp-relay-server/mcp-relay-server.ts'
// Node 18 is the oldest runtime the bundle declares (manifest.json compatibility).
const NODE_TARGET = 'node18'

const ENTRY_SOURCE = `
import { dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { saveFolderOf, startMcpRelay } from ${JSON.stringify(RELAY_SERVER_MODULE)}
import pageHtmlBase64 from ${JSON.stringify(PAGE_HTML_ID)}
import documentSchema from ${JSON.stringify(DOCUMENT_SCHEMA_ID)}
import commandsSchema from ${JSON.stringify(COMMANDS_SCHEMA_ID)}

// The two relay settings (AG-12 (9), design-mcp-relay.md 7), as --saveFolder <folder> and
// --confirmsBeforeOverwrite <true|false>; the .mcpb passes the person's extension settings this way.
const argumentOf = (name) => {
  const at = process.argv.indexOf('--' + name)
  const value = at < 0 ? undefined : process.argv[at + 1]
  return value?.startsWith('--') ? undefined : value
}
const log = (line) => process.stderr.write(line + '\\n')
// IMPS-2293: a value that did not arrive, is empty or still holds a variable gives the first save folder.
const saveFolder = argumentOf('saveFolder')
const missing = saveFolder === undefined ? 'no saveFolder value arrived'
  : saveFolder === '' ? 'the saveFolder value is empty'
  : saveFolder.startsWith('\${') ? 'the saveFolder value arrived unfilled: ' + saveFolder
  : null
const saveFolderSetting = missing === null ? { saveFolder } : {}
const told = saveFolderOf(saveFolderSetting) + ' (' + (missing === null ? 'the saveFolder value as it arrived' : 'the default, because ' + missing) + ')'
log('GoodRelax Scheduler Relay [info]: the save folder is ' + told.replace(/[\\r\\n]+/g, ' '))
const relay = await startMcpRelay({
  input: process.stdin,
  output: process.stdout,
  log,
  pageHtml: Buffer.from(pageHtmlBase64, 'base64'),
  documentSchema,
  commandsSchema,
  ...saveFolderSetting,
  // IMPS-2286: the folder above this one tells the extension from the plugin.
  programFolder: dirname(fileURLToPath(import.meta.url)),
  confirmsBeforeOverwrite: argumentOf('confirmsBeforeOverwrite') !== 'false',
})
let stopping = false
const stop = () => {
  if (stopping) return
  stopping = true
  relay.close().finally(() => process.exit(0))
}
process.stdin.on('end', stop)
process.stdin.on('close', stop)
process.on('SIGINT', stop)
process.on('SIGTERM', stop)
if (process.stdin.readableEnded) stop()
`

function relayEntry(): Plugin {
  return {
    name: 'gr-scheduler-relay-entry',
    enforce: 'pre',
    resolveId(id) {
      return id === ENTRY_ID || id === PAGE_HTML_ID || SCHEMA_PATH_OF_ID.has(id) ? RESOLVED_PREFIX + id : null
    },
    load(id) {
      if (id === RESOLVED_PREFIX + ENTRY_ID) return ENTRY_SOURCE
      const schemaPath = SCHEMA_PATH_OF_ID.get(id.slice(RESOLVED_PREFIX.length))
      if (id.startsWith(RESOLVED_PREFIX) && schemaPath !== undefined) {
        if (!existsSync(schemaPath)) this.error(`${schemaPath} is missing -- run \`npm run gen\``)
        return `export default ${JSON.stringify(readFileSync(schemaPath, 'utf8'))}`
      }
      if (id !== RESOLVED_PREFIX + PAGE_HTML_ID) return null
      if (!existsSync(PAGE_HTML_PATH)) {
        this.error(`${PAGE_HTML_PATH} is missing -- run \`npm run build\` before \`npm run build:relay\``)
      }
      const pageHtml = readFileSync(PAGE_HTML_PATH)
      return `export default ${JSON.stringify(pageHtml.toString('base64'))}`
    },
  }
}

// CR-820: the version is the UTC time the relay's inputs last changed, in semver form (tools/relay_version.mjs);
// tools/build_relay_bundle.mjs writes the same into manifest.json, so the AI app and serverInfo agree.
const relayVersion = buildVersion().semver
// CR-905: the same instant as written in JSON (YYYY-MM-DDTHH:MM:SSZ), which the relay hands the page as relayBuiltAt.
const relayBuiltAt = artifactBuiltAt('grSchedulerRelayBuiltAt')

export default defineConfig({
  plugins: [relayEntry()],
  publicDir: false,
  define: { __GR_SCHEDULER_RELAY_VERSION__: JSON.stringify(relayVersion), __GR_SCHEDULER_RELAY_BUILT_AT__: JSON.stringify(relayBuiltAt) },
  ssr: { noExternal: true, target: 'node' },
  build: {
    ssr: true,
    target: NODE_TARGET,
    // WHY: not dist/ -- dist/ holds the one .html the app is (CN-1, NFR-004).
    outDir: 'dist-relay',
    emptyOutDir: true,
    copyPublicDir: false,
    minify: false,
    rollupOptions: {
      input: ENTRY_ID,
      output: { format: 'es', entryFileNames: OUTPUT_FILE_NAME },
    },
  },
})
