// Write the GRS Relay as a Claude plugin, and the marketplace that lists it, from the committed grs-relay.mcpb.
//
//     npm run build:relay-plugin           write plugins/<pluginName>/ and .claude-plugin/marketplace.json
//     npm run build:relay-plugin:check     red when a written file differs from what this script writes, or plugins/ holds a stray file
//
// Nothing here builds the relay again. The plugin's MCP server is the very file server/grs-relay.mjs inside
// dist-relay/grs-relay.mcpb (the bundle the Integrator commits after a passing GT-2), copied byte for byte,
// so the plugin and the bundle of one version run the same code. The version, the description and the two
// settings come from the bundle's manifest.json for the same reason. The outward names come from
// tools/relay-plugin/names.json alone, and the two READMEs from the templates beside it.
//
// The plugin layout follows https://code.claude.com/docs/en/plugins/manifest-reference and the directory's
// pre-submission checklist (https://claude.com/docs/plugins/pre-submission-checklist): the MCP server starts as
// `node ${CLAUDE_PLUGIN_ROOT}/<file>` with plain arguments, no file climbs out of the plugin folder, and the
// folder holds text files only. Node built-ins only.

import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, relative, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { inflateRawSync } from 'node:zlib'

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)))
const BUNDLE = join(ROOT, 'dist-relay', 'grs-relay.mcpb')
const TEMPLATES = join(ROOT, 'tools', 'relay-plugin')
const NAMES = join(TEMPLATES, 'names.json')
const PLUGINS_FOLDER = 'plugins'
const MARKETPLACE_FILE = '.claude-plugin/marketplace.json'
const SERVER_ENTRY = 'server/grs-relay.mjs'
const REPOSITORY = 'https://github.com/GoodRelax/gr-scheduler'
const HOMEPAGE = 'https://goodrelax.github.io/gr-scheduler/'
const LICENSE_ID = 'Apache-2.0'
const KEYWORDS = ['schedule', 'gantt', 'project-management', 'mcp']
// The bundle's description starts with "Built <instant>. "; the plugin carries the version and the instant elsewhere.
const BUILT_PREFIX = /^Built \S+\. /
// The bundle's default save folder uses an MCPB variable a plugin cannot use; an empty value
// makes the relay take its own default, the folder GRS in the Documents folder.
const PLUGIN_SAVE_FOLDER_DEFAULT = ''
const NAME_PATTERN = /^[a-z0-9](?:[a-z0-9-]{0,62}[a-z0-9])?$/

// Zip format constants (APPNOTE.TXT), for the reader below.
const END_OF_CENTRAL_SIGNATURE = 0x06054b50
const CENTRAL_HEADER_SIGNATURE = 0x02014b50
const LOCAL_HEADER_SIGNATURE = 0x04034b50
const END_OF_CENTRAL_BYTES = 22
const CENTRAL_HEADER_BYTES = 46
const LOCAL_HEADER_BYTES = 30
const METHOD_STORED = 0
const METHOD_DEFLATE = 8

/** @purity non-pure */
function fail(message) {
  process.stderr.write(`build_relay_plugin: ${message}\n`)
  process.exit(1)
}

// Why: the repository has no zip library; the bundle is written by tools/build_relay_bundle.mjs,
// which needs only the central directory to be read back.
/** @purity pure */
export function entriesOfZip(bytes) {
  let end = -1
  for (let at = bytes.length - END_OF_CENTRAL_BYTES; at >= 0; at -= 1) {
    if (bytes.readUInt32LE(at) === END_OF_CENTRAL_SIGNATURE) {
      end = at
      break
    }
  }
  if (end < 0) throw new Error('not a zip: no end of central directory')
  const count = bytes.readUInt16LE(end + 10)
  let at = bytes.readUInt32LE(end + 16)
  const entries = new Map()
  for (let index = 0; index < count; index += 1) {
    if (bytes.readUInt32LE(at) !== CENTRAL_HEADER_SIGNATURE) throw new Error(`not a zip: bad central entry ${index}`)
    const method = bytes.readUInt16LE(at + 10)
    const packedSize = bytes.readUInt32LE(at + 20)
    const nameLength = bytes.readUInt16LE(at + 28)
    const extraLength = bytes.readUInt16LE(at + 30)
    const commentLength = bytes.readUInt16LE(at + 32)
    const localAt = bytes.readUInt32LE(at + 42)
    const name = bytes.subarray(at + CENTRAL_HEADER_BYTES, at + CENTRAL_HEADER_BYTES + nameLength).toString('utf8')
    at += CENTRAL_HEADER_BYTES + nameLength + extraLength + commentLength
    if (bytes.readUInt32LE(localAt) !== LOCAL_HEADER_SIGNATURE) throw new Error(`not a zip: bad local entry ${name}`)
    const dataAt = localAt + LOCAL_HEADER_BYTES + bytes.readUInt16LE(localAt + 26) + bytes.readUInt16LE(localAt + 28)
    const packed = bytes.subarray(dataAt, dataAt + packedSize)
    if (method === METHOD_STORED) entries.set(name, Buffer.from(packed))
    else if (method === METHOD_DEFLATE) entries.set(name, inflateRawSync(packed))
    else throw new Error(`zip entry ${name} uses method ${method}`)
  }
  return entries
}

/** @purity pure */
function textOf(bytes) {
  return bytes.toString('utf8').replace(/\r\n/g, '\n')
}

/** @purity pure */
function jsonText(value) {
  return `${JSON.stringify(value, null, 2)}\n`
}

/** @purity pure */
function filled(template, values) {
  return template.replace(/\{\{(\w+)\}\}/g, (whole, key) => {
    if (!(key in values)) throw new Error(`template placeholder ${whole} has no value`)
    return values[key]
  })
}

/** @purity pure */
export function checkedNames(names) {
  for (const key of ['pluginName', 'serverName', 'marketplaceName']) {
    if (!NAME_PATTERN.test(names[key] ?? '')) {
      throw new Error(`names.json ${key} "${names[key]}" is not lowercase letters, digits and hyphens of up to 64 characters`)
    }
  }
  for (const key of ['displayName', 'ownerName']) {
    if (typeof names[key] !== 'string' || names[key].trim() === '') throw new Error(`names.json ${key} is empty`)
  }
  return names
}

/** @purity pure */
function builtAtOf(description) {
  return /^Built (\S+)\. /.exec(description)?.[1] ?? ''
}

/** @purity pure */
export function pluginManifestOf(names, manifest) {
  const settings = manifest.user_config ?? {}
  const userConfig = {}
  for (const [key, setting] of Object.entries(settings)) {
    const isSaveFolder = key === 'saveFolder'
    userConfig[key] = {
      type: setting.type,
      title: setting.title,
      description: setting.description,
      default: isSaveFolder ? PLUGIN_SAVE_FOLDER_DEFAULT : setting.default,
      required: setting.required ?? false,
    }
  }
  return {
    name: names.pluginName,
    displayName: names.displayName,
    version: manifest.version,
    description: manifest.description.replace(BUILT_PREFIX, ''),
    author: { name: names.ownerName },
    homepage: HOMEPAGE,
    repository: REPOSITORY,
    license: LICENSE_ID,
    keywords: KEYWORDS,
    // Why: the relay reaches no host; it only listens on 127.0.0.1 (README, "Connections out").
    network: { hosts: [] },
    userConfig,
  }
}

// The bundle hands its settings to the entry as --<key> <value> (tools/build_relay_bundle.mjs); the plugin passes the same.
/** @purity pure */
export function mcpConfigOf(names, manifest) {
  const args = [`\${CLAUDE_PLUGIN_ROOT}/${SERVER_ENTRY}`]
  for (const key of Object.keys(manifest.user_config ?? {})) args.push(`--${key}`, `\${user_config.${key}}`)
  return { mcpServers: { [names.serverName]: { command: 'node', args } } }
}

/** @purity pure */
export function marketplaceOf(names, manifest) {
  return {
    name: names.marketplaceName,
    owner: { name: names.ownerName },
    description: `${names.displayName}: the MCP server of GoodRelax Scheduler (GRS) for Claude Code and Cowork.`,
    plugins: [
      {
        name: names.pluginName,
        source: `./${PLUGINS_FOLDER}/${names.pluginName}`,
        description: manifest.description.replace(BUILT_PREFIX, ''),
      },
    ],
  }
}

/** @purity semi-pure-mutable */
function expectedFiles() {
  if (!existsSync(BUNDLE)) fail('dist-relay/grs-relay.mcpb is missing -- it is committed; check out the branch again')
  const names = checkedNames(JSON.parse(readFileSync(NAMES, 'utf8')))
  const entries = entriesOfZip(readFileSync(BUNDLE))
  const manifestBytes = entries.get('manifest.json')
  const server = entries.get(SERVER_ENTRY)
  if (manifestBytes === undefined || server === undefined) fail(`the bundle lacks manifest.json or ${SERVER_ENTRY}`)
  const manifest = JSON.parse(textOf(manifestBytes))
  const values = {
    pluginName: names.pluginName,
    displayName: names.displayName,
    serverName: names.serverName,
    marketplaceName: names.marketplaceName,
    version: manifest.version,
    builtAt: builtAtOf(manifest.description),
  }
  const plugin = `${PLUGINS_FOLDER}/${names.pluginName}`
  return new Map([
    [`${plugin}/.claude-plugin/plugin.json`, Buffer.from(jsonText(pluginManifestOf(names, manifest)), 'utf8')],
    [`${plugin}/.mcp.json`, Buffer.from(jsonText(mcpConfigOf(names, manifest)), 'utf8')],
    [`${plugin}/${SERVER_ENTRY}`, server],
    [`${plugin}/README.md`, Buffer.from(filled(textOf(readFileSync(join(TEMPLATES, 'README.md'))), values), 'utf8')],
    [`${plugin}/README-ja.md`, Buffer.from(filled(textOf(readFileSync(join(TEMPLATES, 'README-ja.md'))), values), 'utf8')],
    [`${plugin}/LICENSE`, Buffer.from(textOf(readFileSync(join(ROOT, 'LICENSE'))), 'utf8')],
    [`${plugin}/NOTICE`, Buffer.from(textOf(readFileSync(join(ROOT, 'NOTICE'))), 'utf8')],
    [MARKETPLACE_FILE, Buffer.from(jsonText(marketplaceOf(names, manifest)), 'utf8')],
  ])
}

/** @purity semi-pure-mutable */
function filesUnder(folder) {
  if (!existsSync(folder)) return []
  return readdirSync(folder, { withFileTypes: true, recursive: true })
    .filter((entry) => entry.isFile())
    .map((entry) => relative(ROOT, join(entry.parentPath, entry.name)).split(sep).join('/'))
}

/** @purity non-pure */
function main() {
  const isCheck = process.argv.includes('--check')
  const expected = expectedFiles()
  const stray = filesUnder(join(ROOT, PLUGINS_FOLDER)).filter((path) => !expected.has(path))
  if (isCheck) {
    const drifted = [...expected].filter(([path, bytes]) => {
      const absolute = join(ROOT, path)
      return !existsSync(absolute) || Buffer.compare(readFileSync(absolute), bytes) !== 0
    })
    for (const [path] of drifted) process.stderr.write(`DRIFTED  ${path}\n`)
    for (const path of stray) process.stderr.write(`STRAY    ${path}\n`)
    if (drifted.length > 0 || stray.length > 0) fail('run `npm run build:relay-plugin` and commit the result')
    process.stdout.write(`OK       ${expected.size} plugin files match dist-relay/grs-relay.mcpb and tools/relay-plugin/\n`)
    return
  }
  if (stray.length > 0) fail(`plugins/ holds files this script does not write: ${stray.join(', ')} -- remove them first`)
  for (const [path, bytes] of expected) {
    const absolute = join(ROOT, path)
    mkdirSync(dirname(absolute), { recursive: true })
    writeFileSync(absolute, bytes)
  }
  process.stdout.write(`wrote ${expected.size} files: ${[...expected.keys()].join(', ')}\n`)
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) main()
