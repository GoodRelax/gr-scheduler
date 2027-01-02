// File: cr-954-gr-scheduler-cli-ships-with-gr-scheduler-relay.contract.test: CR-954: SCN-443 to 445, 452, 494, 495 and IMPS-2289, GoodRelax Scheduler Command Line Interface ships as one file beside GoodRelax Scheduler Relay, with its skill.

import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { copyFileSync, cpSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'

import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { initializeResultOf } from '../../src/adapter/mcp-tool-translator/mcp-protocol-answers'
import { PLAN, documentOf, linkFolder, loadTool, makeFolder, removeFolders, renameOf, requestOf, textOf, type Loose } from './cr-954-gr-scheduler-cli-fixtures'

const ROOT = resolve('.')
const BUILD = join(ROOT, 'tools', 'gr-scheduler-cli', 'build-standalone.mjs')
const BUILD_TIMEOUT_MS = 120_000
const SKILL = 'skills/gr-scheduler-cli/SKILL.md'
const PERMISSION_SOURCE = 'src/framework/mcp-relay-server/save-folder-permission.ts'
const ALLOWED_FOLDERS_LIST = '.gr-scheduler/allowed-save-folders.txt'
const DOCUMENTED_TOOLS = ['readSchema', 'applyCommands', 'applyFixProposals', 'exportJson', 'exportMspdi']
const NOT_TOOLS = ['expectedStamp', 'staleStamp', 'fileChanged', 'fileExists']

let built = ''
let root = ''
let pluginFolder = ''
let plugin: Loose = {}

/** @purity semi-pure-mutable */
function sha256Of(path: string): string {
  return createHash('sha256').update(readFileSync(path)).digest('hex')
}

/** @purity non-pure */
function node(cwd: string, args: readonly string[]) {
  return spawnSync(process.execPath, args, { cwd, encoding: 'utf8' })
}

/** @purity semi-pure-mutable */
function filesUnder(folder: string, prefix = ''): string[] {
  return readdirSync(join(folder, prefix), { withFileTypes: true }).flatMap((entry) => {
    const name = prefix === '' ? entry.name : `${prefix}/${entry.name}`
    return entry.isDirectory() ? filesUnder(folder, name) : [name]
  })
}

/** @purity semi-pure-mutable */
function pluginText(name: string): string {
  return readFileSync(join(pluginFolder, name), 'utf8')
}

/** @purity semi-pure-mutable */
function skillParts(): { front: Record<string, string>; body: string } {
  const found = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/.exec(pluginText(SKILL))
  if (found === null) throw new Error(`${SKILL} has no front matter`)
  const front = Object.fromEntries(found[1]!.split('\n').map((line) => {
    const at = line.indexOf(':')
    return [line.slice(0, at).trim(), line.slice(at + 1).trim()]
  }))
  return { front, body: found[2]! }
}

/** @purity semi-pure-mutable */
function nodeInstructions(): string[] {
  const section = skillParts().body.split(/^(?=## )/m).find((part) => part.includes('node --version'))
  if (section === undefined) throw new Error(`${SKILL} has no section that runs node --version`)
  return section.split(/^(?=\d+\. )/m).filter((part) => /^\d+\. /.test(part))
}

/** @purity pure */
function namesNodeVersions(text: string): boolean {
  return text.split('\n').some((line) => ['Node.js', '20.19', '20.x', '22.12'].every((part) => line.includes(part)))
}

/** @purity semi-pure-mutable */
function cliSectionOfDownloadPage(language: 'en' | 'ja'): string {
  const page = readFileSync(join(ROOT, 'docs/download/index.html'), 'utf8')
  const block = page.split(/(?=<div data-lang="(?:en|ja)" )/).find((part) => part.startsWith(`<div data-lang="${language}" `))
  const section = block?.split(/(?=<h2[\s>])/).find((part) => /^<h2[^>]*>[^<]*GoodRelax Scheduler Command Line Interface[^<]*<\/h2>/.test(part))
  if (section === undefined) throw new Error(`the download page has no GoodRelax Scheduler Command Line Interface section in ${language}`)
  return section
}

beforeAll(async () => {
  plugin = await loadTool('build_relay_plugin.mjs')
  const { bundleCli } = await loadTool('gr-scheduler-cli/build-standalone.mjs')
  built = join(makeFolder(), 'gr-scheduler-cli.mjs')
  const run = node(ROOT, [BUILD, '--out', built, '--sha256'])
  if (run.status !== 0) throw new Error(run.stderr)

  // Why: the committed GoodRelax Scheduler Command Line Interface belongs to another role, so the temporary root takes one built at the bundle's version.
  root = makeFolder()
  for (const name of ['LICENSE', 'NOTICE', 'tools/relay-plugin', 'dist-relay/gr-scheduler-relay.mcpb', PERMISSION_SOURCE]) {
    mkdirSync(dirname(join(root, name)), { recursive: true })
    cpSync(join(ROOT, name), join(root, name), { recursive: true })
  }
  const manifest = JSON.parse(plugin.entriesOfZip(readFileSync(join(ROOT, 'dist-relay/gr-scheduler-relay.mcpb'))).get('manifest.json').toString('utf8'))
  const builtAt = /^Built (\S+?)\. /.exec(manifest.description)![1]!
  writeFileSync(join(root, 'dist-relay/gr-scheduler-cli.mjs'), await bundleCli({ isStandalone: true, version: { semver: manifest.version, builtAt } }))
  plugin.writePluginFiles(root)
  const inPlugin = filesUnder(join(root, 'plugins')).find((name) => name.endsWith('/cli/gr-scheduler-cli.mjs'))!
  pluginFolder = join(root, 'plugins', inPlugin.split('/')[0]!)
}, BUILD_TIMEOUT_MS)

afterAll(removeFolders)

describe('one file that needs nothing but Node.js (FR-400)', () => {
  // Spec: IMPS-2277
  it('SCN-443 help, readTasks, --dryRun, a write and an export succeed in an empty folder outside the repository', () => {
    const folder = makeFolder({ [PLAN]: textOf(documentOf()) })
    copyFileSync(built, join(folder, 'gr-scheduler-cli.mjs'))
    const run = (...args: string[]) => node(folder, ['gr-scheduler-cli.mjs', ...args])
    const stamp = JSON.parse(run('readStamp', PLAN).stdout) as unknown
    const request = requestOf([renameOf(2, 'Acceptance')], stamp)
    const calls = [
      ['--help'],
      ['readTasks', PLAN],
      ['applyCommands', PLAN, '--request', request, '--dryRun'],
      ['applyCommands', PLAN, '--request', request],
      ['exportMspdi', PLAN, '--fileName', 'out.xml'],
    ]
    for (const args of calls) {
      const ran = run(...args)
      expect([ran.status, ran.status === 0 ? '' : ran.stderr], args[0]).toEqual([0, ''])
    }
    expect(existsSync(join(folder, 'out.xml'))).toBe(true)
  })

  it('IMPS-2272 the file imports only node: modules', () => {
    const source = readFileSync(built, 'utf8')
    const imported = [
      ...source.matchAll(/^(?:import|export)\s[^'";]*?from\s*["']([^"']+)["']/gm),
      ...source.matchAll(/^import\s*["']([^"']+)["']/gm),
      ...source.matchAll(/\bimport\(\s*["']([^"']+)["']\s*\)/g),
      ...source.matchAll(/\brequire\(\s*["']([^"']+)["']\s*\)/g),
    ].map((found) => found[1]!)
    expect(imported).not.toEqual([])
    expect(imported.filter((name) => !name.startsWith('node:'))).toEqual([])
  })

  it('IMPS-2272 the same answer comes from any folder that GoodRelax Scheduler Command Line Interface is started in', () => {
    const folder = makeFolder({ [PLAN]: textOf(documentOf()) })
    const inside = node(folder, [built, 'readTasks', PLAN])
    const outside = node(makeFolder(), [built, 'readTasks', join(folder, PLAN)])
    expect(inside.status).toBe(0)
    expect([outside.status, outside.stdout]).toEqual([0, inside.stdout])
  })

  it('IMPS-2273 the bytes hold no absolute path of this checkout', () => {
    expect(readFileSync(built, 'utf8')).not.toContain(ROOT)
    expect(readFileSync(built, 'utf8')).not.toContain(ROOT.replaceAll('\\', '/'))
  })

  // Why: rmSync of Node.js 24 on Windows stops the process for a path with Japanese text, so no handed-out tool calls it.
  it('IMPS-2250 no source of GoodRelax Scheduler Command Line Interface and no line of the file handed out calls rmSync', () => {
    const sources = readdirSync(join(ROOT, 'tools', 'gr-scheduler-cli')).filter((name) => /\.(ts|mjs)$/.test(name))
    expect(sources).toContain('gr-scheduler-cli-core.ts')
    for (const path of [...sources.map((name) => join(ROOT, 'tools', 'gr-scheduler-cli', name)), built]) {
      const code = readFileSync(path, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '$1')
      expect(code, path).not.toMatch(/\brmSync\s*\(/)
    }
  })

  it('SCN-445 builds from two places and from another folder give the same bytes', () => {
    const elsewhere = join(makeFolder(), 'elsewhere.mjs')
    expect(node(dirname(elsewhere), [BUILD, '--out', elsewhere]).status).toBe(0)
    expect(sha256Of(elsewhere)).toBe(sha256Of(built))

    const checkout = makeFolder()
    for (const name of ['tools', 'src', 'docs/spec', 'sample-schedule', 'package.json', 'package-lock.json', 'tsconfig.json']) {
      if (existsSync(join(ROOT, name))) cpSync(join(ROOT, name), join(checkout, name), { recursive: true })
    }
    linkFolder(join(ROOT, 'node_modules'), join(checkout, 'node_modules'))
    const copied = join(checkout, 'copied.mjs')
    const run = node(checkout, [join(checkout, 'tools/gr-scheduler-cli/build-standalone.mjs'), '--out', copied])
    expect([run.status, run.status === 0 ? '' : run.stderr]).toEqual([0, ''])
    expect(sha256Of(copied)).toBe(sha256Of(built))
  }, BUILD_TIMEOUT_MS)
})

describe('the plugin of GoodRelax Scheduler Relay and GoodRelax Scheduler Command Line Interface (FR-400)', () => {
  // Spec: IMPS-2271, IMPS-2274, IMPS-2276
  it('SCN-444 the plugin copy, the committed copy and the .sha256 value agree, and --version is the version of GoodRelax Scheduler Relay', async () => {
    const { buildVersion } = await loadTool('relay_version.mjs')
    expect(readFileSync(`${built}.sha256`, 'utf8')).toContain(sha256Of(built))
    expect(sha256Of(join(pluginFolder, 'cli/gr-scheduler-cli.mjs'))).toBe(sha256Of(join(root, 'dist-relay/gr-scheduler-cli.mjs')))
    const version = node(dirname(built), [built, '--version'])
    expect(version.stdout.split(' ')[0]).toBe(buildVersion().semver)
  })

  it('IMPS-2270 the plugin holds the relay in server/ and GoodRelax Scheduler Command Line Interface in cli/, and nothing in bin/', () => {
    const files = filesUnder(pluginFolder)
    expect(files).toEqual(expect.arrayContaining([
      '.claude-plugin/plugin.json', '.mcp.json', 'server/gr-scheduler-relay.mjs', 'cli/gr-scheduler-cli.mjs', SKILL, 'README.md', 'README-ja.md', 'LICENSE', 'NOTICE',
    ]))
    expect(files.filter((name) => name.startsWith('bin/'))).toEqual([])
    const bundled = plugin.entriesOfZip(readFileSync(join(root, 'dist-relay/gr-scheduler-relay.mcpb'))).get('server/gr-scheduler-relay.mjs')!
    expect(readFileSync(join(pluginFolder, 'server/gr-scheduler-relay.mjs')).equals(bundled)).toBe(true)
  })

  // Spec: IMPS-2271
  it.each(['cli/gr-scheduler-cli.mjs', 'server/gr-scheduler-relay.mjs', SKILL])('SCN-452 one changed byte in the plugin %s fails the check, which names the file', (name) => {
    expect(plugin.pluginProblemsOf(root)).toEqual([])
    const path = join(pluginFolder, name)
    const original = readFileSync(path)
    const changed = Buffer.from(original)
    changed[changed.length - 1] = changed[changed.length - 1]! ^ 1
    writeFileSync(path, changed)
    const problems = plugin.pluginProblemsOf(root)
    writeFileSync(path, original)
    expect((problems as string[]).join('\n')).toContain(name)
  })
})

describe('the unabbreviated names of the plugin, the MCP server and the MCP bundle (FR-400)', () => {
  // Spec: IMPS-2350
  it('SCN-560: the plugin is gr-scheduler, shown as GoodRelax Scheduler, in the marketplace gr-scheduler', () => {
    const manifest = JSON.parse(pluginText('.claude-plugin/plugin.json')) as Loose
    const marketplace = JSON.parse(readFileSync(join(root, '.claude-plugin/marketplace.json'), 'utf8')) as Loose
    expect([manifest['name'], manifest['displayName']]).toEqual(['gr-scheduler', 'GoodRelax Scheduler'])
    expect(marketplace['name']).toBe('gr-scheduler')
    expect((marketplace['plugins'] as Loose[]).map((one) => one['name'])).toEqual(['gr-scheduler'])
    expect(skillParts().front['name']).toBe('gr-scheduler-cli')
  })

  it('SCN-560: the MCP server, the MCP bundle and serverInfo are all gr-scheduler-relay, shown as GoodRelax Scheduler Relay', () => {
    const servers = Object.keys((JSON.parse(pluginText('.mcp.json')) as Loose)['mcpServers'])
    const bundle = plugin.entriesOfZip(readFileSync(join(root, 'dist-relay/gr-scheduler-relay.mcpb')))
    const manifest = JSON.parse(bundle.get('manifest.json').toString('utf8')) as Loose
    const serverInfo = initializeResultOf({})['serverInfo'] as Loose
    expect([servers, manifest['name'], serverInfo['name']]).toEqual([['gr-scheduler-relay'], 'gr-scheduler-relay', 'gr-scheduler-relay'])
    expect(manifest['display_name']).toBe('GoodRelax Scheduler Relay')
  })
})

describe('the GoodRelax Scheduler Command Line Interface skill and the texts of the plugin (FR-400)', () => {
  // Spec: IMPS-2270
  it('IMPS-2270 the plugin holds one skill, whose front matter names its folder and describes it', () => {
    expect(filesUnder(pluginFolder).filter((name) => name.startsWith('skills/') || name.endsWith('SKILL.md'))).toEqual([SKILL])
    const { front } = skillParts()
    expect(front['name']).toBe(SKILL.split('/')[1])
    expect(front['description'] ?? '').not.toBe('')
    expect(front['description']!.length).toBeLessThan(1536)
  })

  it('IMPS-2270 the skill tells the launch command, the dry run before a write, and when to use the MCP server instead', () => {
    const { body } = skillParts()
    expect(body).toContain('node "${CLAUDE_PLUGIN_ROOT}/cli/gr-scheduler-cli.mjs"')
    expect(existsSync(join(pluginFolder, 'cli/gr-scheduler-cli.mjs'))).toBe(true)

    const dryRun = body.indexOf('with `--dryRun`')
    const write = body.indexOf('without `--dryRun`')
    expect(dryRun).toBeGreaterThanOrEqual(0)
    expect(write).toBeGreaterThan(dryRun)
    expect(body.slice(dryRun, write)).toContain('differences')
    expect(body.slice(dryRun, write)).toContain('`expectedStamp`')

    const servers = Object.keys((JSON.parse(pluginText('.mcp.json')) as Loose)['mcpServers'])
    expect(servers).toHaveLength(1)
    const rule = body.split('\n').find((line) => /GRS page has the same file open/.test(line) && /do not use GoodRelax Scheduler Command Line Interface/i.test(line))
    expect(rule).toMatch(/tools of the MCP server/)
    expect(rule).toContain(`\`${servers[0]}\``)
  })

  it('IMPS-2270 no generated text file of the plugin keeps a {{placeholder}}', () => {
    const texts = filesUnder(pluginFolder).filter((name) => !name.startsWith('server/') && !name.startsWith('cli/'))
    expect(texts).toEqual(expect.arrayContaining(['.claude-plugin/plugin.json', SKILL, 'README.md', 'README-ja.md']))
    for (const path of [...texts.map((name) => join(pluginFolder, name)), join(root, '.claude-plugin/marketplace.json')]) {
      expect(readFileSync(path, 'utf8'), path).not.toMatch(/\{\{[^{}\n]*\}\}/)
    }
  })

  // Spec: IMPS-2275
  it.each(['README.md', 'README-ja.md', SKILL])('IMPS-2275 the plugin %s names Node.js 20.19 on the 20.x line and 22.12', (name) => {
    expect(namesNodeVersions(pluginText(name))).toBe(true)
  })

  it.each(['README.md', 'README-ja.md'])('IMPS-2275 the plugin %s does not say Node.js 18', (name) => {
    expect(pluginText(name)).not.toMatch(/Node(?:\.js)?\s*(?:v|version\s*)?18\b/i)
  })

  it.each(['en', 'ja'] as const)('IMPS-2275 the GoodRelax Scheduler Command Line Interface section of the download page names the Node.js versions (%s)', (language) => {
    expect(namesNodeVersions(cliSectionOfDownloadPage(language))).toBe(true)
  })

  // Spec: IMPS-2278
  it('IMPS-2278 the skill holds the five Node.js instructions in order', () => {
    const steps = nodeInstructions()
    expect(steps.map((step) => step.slice(0, 2))).toEqual(['1.', '2.', '3.', '4.', '5.'])
    const [check, ask, install, refused, again] = steps as [string, string, string, string, string]
    expect(check).toContain('`node --version`')
    expect(check).toMatch(/before the first use of GoodRelax Scheduler Command Line Interface/i)
    expect(check).toMatch(/when the GoodRelax Scheduler Relay tools are missing/i)
    expect(ask).toMatch(/missing or too old/i)
    expect(ask).toMatch(/name the program that needs Node\.js/i)
    expect(ask).toContain('nodejs.org')
    expect(ask).toMatch(/Yes \/ No/)
    expect(install).toMatch(/newest LTS/i)
    expect(install).toMatch(/only after the person answers Yes/i)
    expect(refused).toMatch(/answers No, or if the installation fails/i)
    expect(refused).toMatch(/do not try another way to install/i)
    expect(refused).toContain('https://nodejs.org/en/download')
    expect(again).toMatch(/after the installation/i)
    expect(again).toContain('`node --version` again')
    expect(again).toMatch(/Node\.js or the GoodRelax Scheduler Relay tools are still missing/i)
    expect(again).toMatch(/restart the AI app/i)
  })

  it('SCN-494 the skill asks before any install, installs the newest LTS only after Yes, and checks again', () => {
    const [check, ask, install, , again] = nodeInstructions() as [string, string, string, string, string]
    expect(ask).toMatch(/ask the person before you install anything/i)
    for (const question of ask.split('\n').filter((line) => line.includes('Yes / No'))) {
      expect(question).toMatch(/May I download .*from the official site \(nodejs\.org\)/)
    }
    expect(`${check}${ask}`).not.toMatch(/winget|\.msi|\.pkg/)
    expect(install).toMatch(/only after the person answers Yes/i)
    expect(install).toMatch(/newest LTS/i)
    expect(again).toContain('`node --version` again')
  })

  it('SCN-495 after No the skill installs nothing and tells the address of the download page', () => {
    const [, , , refused] = nodeInstructions() as [string, string, string, string]
    expect(refused).toMatch(/answers No/i)
    expect(refused).toMatch(/do not try another way to install Node\.js/i)
    expect(refused).toMatch(/tell the person the address <https:\/\/nodejs\.org\/en\/download>/i)
    expect(refused).not.toMatch(/winget|\.msi|\.pkg/)
  })

  it('IMPS-2278 the description of the skill says to use the skill when the GoodRelax Scheduler Relay tools are missing', () => {
    expect(skillParts().front['description']).toMatch(/use this skill when the GoodRelax Scheduler Relay tools are missing/i)
  })

  it.each([
    { name: 'README.md', asks: /Claude asks you whether Claude may download Node\.js/, only: /Claude installs Node\.js only after you answer Yes/ },
    { name: 'README-ja.md', asks: /インストールしてよいかを、あなたに尋ねます/, only: /「はい」と答えたときだけ/ },
  ])('IMPS-2278 the plugin $name says that Claude asks before installing Node.js', ({ name, asks, only }) => {
    expect(pluginText(name)).toMatch(asks)
    expect(pluginText(name)).toMatch(only)
  })

  // Spec: IMPS-2289, IMPS-2280, IMPS-2282
  it.each([
    {
      name: 'README.md',
      silent: [/without asking/, /save folder/i, /opened Claude Code/, /`\/add-dir`/, /`--add-dir`/, /`additionalDirectories`/, /subfolders/],
      asked: /Before .* saves in any other folder, .* asks you/,
    },
    {
      name: 'README-ja.md',
      silent: [/\u805e\u304b\u305a\u306b\u4fdd\u5b58/, /\u4fdd\u5b58\u5148\u306e\u30d5\u30a9\u30eb\u30c0/, /Claude Code \u3092\u958b\u3044\u305f\u30d5\u30a9\u30eb\u30c0/, /`\/add-dir`/, /`--add-dir`/, /`additionalDirectories`/, /\u4e2d\u306e\u30d5\u30a9\u30eb\u30c0/],
      asked: /\u307b\u304b\u306e\u30d5\u30a9\u30eb\u30c0\u306b\u4fdd\u5b58\u3059\u308b\u524d\u306b.*\u5c0b\u306d\u307e\u3059/,
    },
  ])('IMPS-2289 the plugin $name tells the folders saved without asking and the folders asked about first', ({ name, silent, asked }) => {
    const line = pluginText(name).split('\n').find((one) => silent[0]!.test(one) && asked.test(one)) ?? ''
    for (const part of silent) expect(line).toMatch(part)
    expect(line).toMatch(asked)
  })

  // Spec: IMPS-2289, IMPS-2284, IMPS-2285
  it.each([
    { name: 'README.md', home: /home folder/, revoke: /To take back a permission, delete the line/ },
    { name: 'README-ja.md', home: /\u30db\u30fc\u30e0\u306e\u30d5\u30a9\u30eb\u30c0/, revoke: /\u53d6\u308a\u6d88\u3059\u306b\u306f.*\u884c\u3092\u6d88\u3057\u3066/ },
  ])('IMPS-2289 the plugin $name tells where the list of allowed folders is and how to take a permission back', ({ name, home, revoke }) => {
    expect(plugin.allowedFoldersFileOf(readFileSync(join(ROOT, PERMISSION_SOURCE), 'utf8'))).toBe(ALLOWED_FOLDERS_LIST)
    const line = pluginText(name).split('\n').find((one) => one.includes(`\`${ALLOWED_FOLDERS_LIST}\``)) ?? ''
    expect(line).toMatch(home)
    expect(line).toMatch(revoke)
    const named = [...pluginText(name).matchAll(/[\w./~-]*allowed-save-folders[\w.-]*/g)].map((found) => found[0])
    expect(new Set(named)).toEqual(new Set([ALLOWED_FOLDERS_LIST]))
  })

  it.each([
    { name: 'README.md', told: [/If you open Claude Code in your home folder,/, /saves without asking/, /(?:every|any|all) (?:the )?(?:sub)?folders? (?:inside|below|under)/] },
    { name: 'README-ja.md', told: [/\u30db\u30fc\u30e0\u306e\u30d5\u30a9\u30eb\u30c0\u3067 Claude Code \u3092\u958b\u304f/, /\u805e\u304b\u305a\u306b\u4fdd\u5b58/, /(?:\u4e2d|\u4e0b)\u306e\u3069\u306e\u30d5\u30a9\u30eb\u30c0\u306b\u3082/] },
  ])('IMPS-2289 the plugin $name tells what opening Claude Code in the home folder allows', ({ name, told }) => {
    const sentences = pluginText(name).split(/\n|(?<=\u3002)|(?<=\.) /)
    expect(sentences.filter((sentence) => told.every((part) => part.test(sentence)))).toHaveLength(1)
  })

  it.each([
    {
      name: 'README.md',
      old: /only inside (?:this|the save) folder/i,
      row: /^\| Save folder \(`saveFolder`\) \|/,
      told: 'When Claude gives only a file name, GoodRelax Scheduler Relay saves the file in the save folder.',
      cannotAsk: /In an AI app that cannot show the question/,
    },
    {
      name: 'README-ja.md',
      old: /(?:\u3053\u306e|\u4fdd\u5b58\u5148\u306e)\u30d5\u30a9\u30eb\u30c0\u306e\u4e2d(?:\u306b)?\u3060\u3051/,
      row: /^\| \u4fdd\u5b58\u5148\u306e\u30d5\u30a9\u30eb\u30c0\uff08`saveFolder`\uff09 \|/,
      told: /Claude [^\u3002]*\u30d5\u30a1\u30a4\u30eb\u306e\u540d\u3060\u3051[^\u3002]*GoodRelax Scheduler Relay [^\u3002]*\u4fdd\u5b58\u5148\u306e\u30d5\u30a9\u30eb\u30c0\u306b[^\u3002]*\u30d5\u30a1\u30a4\u30eb\u3092\u4fdd\u5b58\u3057\u307e\u3059\u3002/,
      cannotAsk: /\u554f\u3044\u3092\u753b\u9762\u306b\u51fa\u305b\u306a\u3044 AI \u306e\u30a2\u30d7\u30ea\u3067\u306f/,
    },
  ])('IMPS-2289 the plugin $name says only inside the save folder of an app that cannot show a question, and nowhere else', ({ name, old, row, told, cannotAsk }) => {
    const settings = pluginText(name).split('\n').filter((line) => row.test(line))
    expect(settings).toHaveLength(1)
    expect(settings[0]).toMatch(told)
    expect(settings[0]).not.toMatch(old)
    const saying = pluginText(name).split(/\n|(?<=\u3002)|(?<=\.) /).filter((sentence) => old.test(sentence))
    expect(saying).toHaveLength(1)
    expect(saying[0]).toMatch(cannotAsk)
  })

  // Spec: IMPS-2289, IMPS-2280, IMPS-2283
  it.each([
    { name: 'README.md', told: [/Always for [^.,]*home folder/, /Always for [^.,]*(?:top|root) of a drive\b/, /\bor\b/, /(?:every|any|all) (?:the )?(?:sub)?folders? (?:inside|below|under)/] },
    { name: 'README-ja.md', told: [/\u30db\u30fc\u30e0\u306e\u30d5\u30a9\u30eb\u30c0[^\u3002\u3001]*\u300c\u3044\u3064\u3082\u3088\u3044\u300d/, /\u30c9\u30e9\u30a4\u30d6\u306e(?:\u4e00\u756a\u4e0a|\u6839|\u30eb\u30fc\u30c8)[^\u3002\u3001]*\u300c\u3044\u3064\u3082\u3088\u3044\u300d/, /(?:\u4e2d|\u4e0b)\u306e\u3069\u306e\u30d5\u30a9\u30eb\u30c0\u306b\u3082/] },
  ])('IMPS-2289 the plugin $name says that Always for the root of a drive or the home folder covers every folder below', ({ name, told }) => {
    const sentences = pluginText(name).split(/\n|(?<=\u3002)|(?<=\.) /)
    expect(sentences.filter((sentence) => told.every((part) => part.test(sentence)))).toHaveLength(1)
  })

  // Spec: IMPS-2289
  it.each([
    { name: 'README.md', told: '**Exports:** GoodRelax Scheduler Command Line Interface writes exported files in the folder that Claude names.' },
    { name: 'README-ja.md', told: /\*\*\u30a8\u30af\u30b9\u30dd\u30fc\u30c8:\*\* GoodRelax Scheduler Command Line Interface [^\u3002]*Claude [^\u3002]*\u6307\u5b9a\u3057\u305f\u30d5\u30a9\u30eb\u30c0\u306b[^\u3002]*\u30a8\u30af\u30b9\u30dd\u30fc\u30c8\u3057\u305f\u30d5\u30a1\u30a4\u30eb\u3092\u66f8\u304d\u307e\u3059\u3002/ },
  ])('IMPS-2289 the plugin $name says where GoodRelax Scheduler Command Line Interface writes exports', ({ name, told }) => {
    expect(pluginText(name)).toMatch(told)
  })

  // Spec: IMPS-2289, IMPS-2286
  it('IMPS-2289 plugin.json describes the save folder by the file name alone, and the bundle manifest keeps its own words', () => {
    const manifest = JSON.parse(pluginText('.claude-plugin/plugin.json')) as Loose
    expect(manifest['userConfig']['saveFolder']['description']).toBe(
      'GoodRelax Scheduler Relay saves a file here when the AI gives only a file name. GoodRelax Scheduler Relay makes the folder on the first save.',
    )
    const bundle = readFileSync(join(ROOT, 'tools/build_relay_bundle.mjs'), 'utf8')
    expect(/saveFolder: \{[^}]*?description: '([^']*)'/.exec(bundle)?.[1]).toBe('The AI saves files only inside this folder. It is made on the first save.')
  })

  it('IMPS-2270 the top description of marketplace.json names GoodRelax Scheduler Relay and GoodRelax Scheduler Command Line Interface', () => {
    const marketplace = JSON.parse(readFileSync(join(root, '.claude-plugin/marketplace.json'), 'utf8')) as Loose
    expect(marketplace['description']).toContain('GoodRelax Scheduler Relay')
    expect(marketplace['description']).toContain('GoodRelax Scheduler Command Line Interface')
  })

  // Spec: IMPS-2270
  it('IMPS-2270 plugin.json and the marketplace entry carry one description, which names GoodRelax Scheduler Relay and GoodRelax Scheduler Command Line Interface', () => {
    const manifest = JSON.parse(pluginText('.claude-plugin/plugin.json')) as Loose
    const marketplace = JSON.parse(readFileSync(join(root, '.claude-plugin/marketplace.json'), 'utf8')) as Loose
    const entry = (marketplace['plugins'] as Loose[]).find((one) => one['name'] === manifest['name'])
    expect(entry?.['description']).toBe(manifest['description'])
    expect(manifest['description']).toContain('GoodRelax Scheduler Relay')
    expect(manifest['description']).toContain('GoodRelax Scheduler Command Line Interface')
  })

  it('IMPS-2270 --help of the plugin copy lists every tool that the skill names', () => {
    const named = [...skillParts().body.matchAll(/`([a-z]+[A-Z][A-Za-z]*)`/g)].map((found) => found[1]!)
    const tools = [...new Set(named)].filter((name) => !NOT_TOOLS.includes(name))
    expect(tools).toEqual(expect.arrayContaining(DOCUMENTED_TOOLS))
    const help = node(makeFolder(), [join(pluginFolder, 'cli/gr-scheduler-cli.mjs'), '--help'])
    expect(help.status).toBe(0)
    const listed = [...help.stdout.matchAll(/^ {2}([a-z][A-Za-z]*) {2}/gm)].map((found) => found[1]!)
    expect(tools.filter((name) => !listed.includes(name))).toEqual([])
  })

  it('IMPS-2270 the dry run, then the write with its expectedStamp, works with the plugin copy from another folder', () => {
    const before = textOf(documentOf())
    const folder = makeFolder({ [PLAN]: before, 'changes.json': requestOf([renameOf(2, 'Acceptance')]) })
    const run = (...args: string[]) => node(folder, [join(pluginFolder, 'cli/gr-scheduler-cli.mjs'), ...args])

    const dry = run('applyCommands', PLAN, '--request', 'changes.json', '--dryRun')
    expect([dry.status, dry.status === 0 ? '' : dry.stderr]).toEqual([0, ''])
    const { expectedStamp } = JSON.parse(dry.stdout) as Loose
    expect(expectedStamp).toBeDefined()
    expect(readFileSync(join(folder, PLAN), 'utf8')).toBe(before)

    writeFileSync(join(folder, 'changes.json'), requestOf([renameOf(2, 'Acceptance')], expectedStamp))
    const written = run('applyCommands', PLAN, '--request', 'changes.json')
    expect([written.status, written.status === 0 ? '' : written.stdout]).toEqual([0, ''])
    const after = readFileSync(join(folder, PLAN), 'utf8')
    expect((JSON.parse(after) as Loose)['scheduleData'].tasks[1].name).toBe('Acceptance')

    const stale = run('applyCommands', PLAN, '--request', 'changes.json')
    expect(stale.status).toBe(1)
    expect(stale.stdout).toContain('staleStamp')
    expect(readFileSync(join(folder, PLAN), 'utf8')).toBe(after)
  })
})
