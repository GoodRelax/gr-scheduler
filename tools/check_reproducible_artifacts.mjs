// Build each published artifact twice and require the same bytes (CR-820), and require the
// committed GoodRelax Scheduler Relay bundle (the owner's ruling 2026-12-20) and GoodRelax Scheduler Command Line Interface (IMPS-2273) to be those bytes.
//
//     node tools/check_reproducible_artifacts.mjs              the GT-2 step (runs the self-test first)
//     node tools/check_reproducible_artifacts.mjs --self-test  red unless a planted difference and a missing file are both found
//
// Builds gr-scheduler-relay.mcpb (vite relay build + tools/build_relay_bundle.mjs), gr-scheduler-cli.mjs
// (tools/gr-scheduler-cli/build-standalone.mjs, from two different folders) and grs-server-sync-demo.zip (demo/server-sync/build-demo.mjs) twice from the dist/index.html
// on disk, and is red when a SHA-256 differs between the two runs: then something other than
// the inputs (a clock, a locale, an order) reached the bytes. Both builds read their version
// from tools/artifact-versions.json, so a docs-only commit cannot move them either.
// Then it compares the built gr-scheduler-relay.mcpb and gr-scheduler-cli.mjs with the files of dist-relay/ as committed in HEAD
// (.gitignore keeps those two files of dist-relay/): red when HEAD holds no such file or other
// bytes, so each file in git is always the one the commit builds. The fix is to commit the
// rebuilt file and run GT-2 again; only the Integrator commits it (10-versions.md section 2).
// Then it runs the built gr-scheduler-cli.mjs in an empty folder outside the repository: help, a read, a dry run,
// a write and an export (IMPS-2277).
// Last it holds the plugin files to those two files (IMPS-2271, tools/build_relay_plugin.mjs).
// The built version needs no second check: manifest.json's `version` is inside the bytes.
// Needs dist/index.html; run it after `npm run build`, as the gate does.

import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { copyFileSync, existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { pluginProblemsOf } from './build_relay_plugin.mjs'

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)))
const COMMITTED_BUNDLE = 'dist-relay/gr-scheduler-relay.mcpb'
const COMMITTED_CLI = 'dist-relay/gr-scheduler-cli.mjs'
const SAMPLE_SCHEDULE = 'sample-schedule/Three-Year Product Plan.json'
// Trap: the relay build empties dist-relay/, so gr-scheduler-cli.mjs comes after gr-scheduler-relay.mcpb.
const ARTIFACTS = [
  { name: 'gr-scheduler-relay.mcpb', path: join(ROOT, COMMITTED_BUNDLE), committedPath: COMMITTED_BUNDLE, build: buildRelay },
  { name: 'gr-scheduler-cli.mjs', path: join(ROOT, COMMITTED_CLI), committedPath: COMMITTED_CLI, build: buildCli },
  { name: 'grs-server-sync-demo.zip', path: join(ROOT, 'dist-server-sync-demo', 'grs-server-sync-demo.zip'), build: buildDemo },
]

/** @purity semi-pure-mutable */
function viteCli() {
  for (let at = ROOT; ; at = dirname(at)) {
    const cli = join(at, 'node_modules', 'vite', 'bin', 'vite.js')
    if (existsSync(cli)) return cli
    if (dirname(at) === at) throw new Error('check_reproducible_artifacts: no node_modules/vite above the tree')
  }
}

/** @purity non-pure */
function node(args, cwd = ROOT) {
  execFileSync(process.execPath, args, { cwd, stdio: ['ignore', 'ignore', 'inherit'] })
}

/** @purity non-pure */
function buildRelay() {
  node([viteCli(), 'build', '--config', 'vite.relay.config.ts', '--logLevel', 'error'])
  node([join('tools', 'build_relay_bundle.mjs')])
}

/** @purity non-pure */
function buildCli(isSecond) {
  node([join(ROOT, 'tools', 'gr-scheduler-cli', 'build-standalone.mjs'), '--out', join(ROOT, COMMITTED_CLI), '--sha256'], isSecond ? tmpdir() : ROOT)
}

/** @purity non-pure */
function buildDemo() {
  node([join('demo', 'server-sync', 'build-demo.mjs')])
}

/** @purity semi-pure-mutable */
function sha256Of(path) {
  return createHash('sha256').update(readFileSync(path)).digest('hex')
}

// Why: the build overwrites the working-tree copy, so the committed bytes are read from HEAD, never from disk.
/** @purity non-pure */
function committedBytesOf(path) {
  try {
    return execFileSync('git', ['show', `HEAD:${path}`], { cwd: ROOT, stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 1 << 30 })
  } catch {
    return null
  }
}

// Spec: IMPS-2277
/** @purity non-pure */
function cliRunProblems() {
  const folder = mkdtempSync(join(tmpdir(), 'gr-scheduler-cli-run-'))
  try {
    copyFileSync(join(ROOT, COMMITTED_CLI), join(folder, 'gr-scheduler-cli.mjs'))
    copyFileSync(join(ROOT, SAMPLE_SCHEDULE), join(folder, 'plan.json'))
    const run = (args) => execFileSync(process.execPath, ['gr-scheduler-cli.mjs', ...args], { cwd: folder, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] })
    const commands = [{ type: 'editTask', taskUid: 1, set: { notes: 'A note from the check of the published file' } }]
    let expectedStamp
    const calls = [
      () => run(['--help']),
      () => run(['readTasks', 'plan.json']),
      () => { ({ expectedStamp } = JSON.parse(run(['applyCommands', 'plan.json', '--request', JSON.stringify({ commands }), '--dryRun']))) },
      () => run(['applyCommands', 'plan.json', '--request', JSON.stringify({ commands, expectedStamp })]),
      () => run(['exportMspdi', 'plan.json', '--fileName', 'plan.xml']),
    ]
    for (const call of calls) call()
    return []
  } catch (error) {
    return [`gr-scheduler-cli.mjs failed outside the repository: ${error.message}`]
  } finally {
    rmSync(folder, { recursive: true, force: true })
  }
}

/** @purity pure */
export function committedBundleProblem(committed, built, path = COMMITTED_BUNDLE) {
  const fix = `commit the rebuilt ${path} (git add ${path}) and run GT-2 again`
  if (committed === null) return `${path} is not in git (HEAD) -- ${fix}`
  if (Buffer.compare(committed, built) !== 0) return `${path} in git (HEAD) is not the file this commit builds -- ${fix}`
  return null
}

/** @purity pure */
export function selfTestProblems() {
  const out = []
  const bytes = Buffer.from('PK bundle')
  if (committedBundleProblem(Buffer.from(bytes), bytes) !== null) out.push('self-test: the same bytes are red')
  if (committedBundleProblem(Buffer.from('PK bundle2'), bytes) === null) out.push('self-test: a planted difference is not found')
  if (committedBundleProblem(null, bytes) === null) out.push('self-test: a bundle missing from git is not found')
  if (!/commit the rebuilt/.test(committedBundleProblem(null, bytes) ?? '')) out.push('self-test: the message does not say to commit the rebuilt bundle')
  return out
}

/** @purity non-pure */
function main() {
  const selfTest = selfTestProblems()
  for (const one of selfTest) process.stdout.write(`FAIL     ${one}\n`)
  if (process.argv.includes('--self-test')) {
    if (selfTest.length === 0) process.stdout.write('OK       check_reproducible_artifacts self-test\n')
    return selfTest.length === 0 ? 0 : 1
  }
  if (selfTest.length !== 0) return 1
  if (!existsSync(join(ROOT, 'dist', 'index.html'))) {
    process.stderr.write('check_reproducible_artifacts: dist/index.html is missing -- run npm run build first\n')
    return 2
  }
  let failed = 0
  for (const one of ARTIFACTS) {
    one.build(false)
    const first = sha256Of(one.path)
    one.build(true)
    const second = sha256Of(one.path)
    const isSame = first === second
    if (!isSame) failed += 1
    process.stdout.write(`${isSame ? 'OK      ' : 'FAIL    '} ${one.name}  ${first.slice(0, 8)}${isSame ? '' : ` then ${second.slice(0, 8)}`}\n`)
  }
  for (const { path, committedPath } of ARTIFACTS) {
    if (committedPath === undefined) continue
    const problem = committedBundleProblem(committedBytesOf(committedPath), readFileSync(path), committedPath)
    if (problem !== null) failed += 1
    process.stdout.write(problem === null ? `OK       ${committedPath} in git is the built file\n` : `FAIL     ${problem}\n`)
  }
  const runProblems = cliRunProblems()
  if (runProblems.length > 0) failed += 1
  for (const one of runProblems) process.stdout.write(`FAIL     ${one}\n`)
  if (runProblems.length === 0) process.stdout.write('OK       gr-scheduler-cli.mjs runs help, a read, a dry run, a write and an export outside the repository\n')
  const pluginProblems = pluginProblemsOf(ROOT)
  if (pluginProblems.length > 0) failed += 1
  for (const one of pluginProblems) process.stdout.write(`FAIL     ${one} -- run npm run build:relay-plugin and commit plugins/\n`)
  if (pluginProblems.length === 0) process.stdout.write('OK       the plugin holds the built files\n')
  return failed === 0 ? 0 : 1
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) process.exit(main())
