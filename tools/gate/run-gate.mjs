// Runs one gate of table GT (docs/development-rules/04-verification.md section 4) and holds its reds
// against tests/known-red.txt (section 3.9).
//
//   node tools/gate/run-gate.mjs GT-1   commit:  precheck, typecheck, gen:check, vitest, check.sh
//   node tools/gate/run-gate.mjs GT-2   push:    precheck --unpushed, GT-1, vite build, relay build,
//                                                both artifacts built twice to the same bytes,
//                                                use-case tests (file://) and e2e, parity
//   GRS_PERF=1 node tools/gate/run-gate.mjs PERF   performance: vite build, the two clock-reading
//                                                files of tests/nfr with GRS_PERF=1 (JDG-605)
//   node tools/gate/run-gate.mjs --self-test       the stops on a run that cannot be judged, on
//                                                planted reports (no runner is started)
//
// GT-2 and PERF refuse to start while OneDrive.exe runs (JDG-2086; gate-queue.mjs says why);
// --onedrive-running-ok after the gate name runs them anyway. While they run, load-recorder.mjs
// writes the machine's load every 30 s (OneDrive.exe starting midway is a loud line), and each red
// that no known-red line names is printed with the load lines around it (DFC-3863).
//
// Every gate holds the machine-wide lock of tools/gate/gate-queue.mjs while it runs, so two
// sessions never run two gates at once; a second gate waits in line (rule 04 section 6.8). PERF
// runs only when it is named AND GRS_PERF=1 is set by the caller -- GT-1 and GT-2 never measure.
//
// The gate stops on the first step that fails, on a red that no line of tests/known-red.txt names,
// and on a line whose case came out green (unless the line says flaky). Before it holds a runner's
// reds against the list, it stops when that run cannot be judged: the runner wrote no report, or one
// that is not JSON or lacks its list of cases; the report holds errors outside any case (playwright
// puts a test file that throws while it loads there, and then runs no case at all); the run read 0
// cases; or the runner exited non-zero with no red case to explain it (vitest does so on an
// unhandled error). Every GT-1 and GT-2 first runs the self-test of these stops (--self-test runs it
// alone), so a gate whose guard no longer goes red stops itself. It runs in the root checkout
// only: the MSPDI schema is local-only (JDG-644), and without it the cases that read it are skipped,
// which a gate must not take for green. It never sets GRS_PERF (JDG-640, JDG-643) and removes it,
// with GRS_UC_SHOW_MISMATCH, from the environment the steps see.

import { spawnSync } from 'node:child_process'
import { copyFileSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { acquire, oneDriveRefusal } from './gate-queue.mjs'
import { linesAround, loadLinesOf, playwrightWindow, readableLine, startLoadRecorder, vitestWindow } from './load-recorder.mjs'
import { writeTestRecord } from './test-record.mjs'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..')
const KNOWN_RED = 'tests/known-red.txt'
const MSPDI_XSD_LIST = 'tests/fixtures/mspdi-xsd.json'
const PLAYWRIGHT_PLACES = ['tests/use-case/', 'tests/system/', 'tests/nfr/']
const RED_STATES = new Set(['failed', 'timedOut', 'interrupted'])
const NEVER_PASSED_ON = ['GRS_PERF', 'GRS_UC_SHOW_MISMATCH']
const GATES_WITH_A_LOAD_LOG = ['GT-2', 'PERF']
const PERFORMANCE_FILES = [
  'tests/nfr/nfr-001-010-011-013-the-rest-of-chapter-7.test.ts',
  'tests/nfr/nfr-002-003-frame-time-is-the-interval.test.ts',
]

const posix = (path) => path.split('\\').join('/')

// ------------------------------------------------------------ known-red.txt ----

export function readKnownRed(text) {
  const lines = []
  const faults = []
  text.split(/\r?\n/).forEach((raw, index) => {
    const line = raw.trim()
    if (line === '' || line.startsWith('#')) return
    const fields = line.split(' | ').map((one) => one.trim())
    const where = `${KNOWN_RED}:${index + 1}`
    if (fields.length !== 6) {
      faults.push(`${where}: ${fields.length} fields, expected 6 (DFC | file | case | message | flaky | note)`)
      return
    }
    const [dfc, file, testCase, message, flaky, note] = fields
    if (!/^DFC-(\d+|nnn)$/.test(dfc)) faults.push(`${where}: "${dfc}" is not DFC-<number> or DFC-nnn`)
    if (flaky !== 'flaky' && flaky !== '-') faults.push(`${where}: the flaky field is "${flaky}", not flaky or -`)
    if (testCase === '' || testCase === '-') faults.push(`${where}: names no case`)
    lines.push({ where, dfc, file, testCase, message, flaky: flaky === 'flaky', note })
  })
  return { lines, faults }
}

// ----------------------------------------------------------- the two reports ----

export function vitestOutcomes(report) {
  const outcomes = []
  for (const file of report.testResults ?? []) {
    const path = posix(relative(ROOT, file.name))
    const cases = file.assertionResults ?? []
    const window = vitestWindow(file)
    for (const one of cases) {
      const title = [...(one.ancestorTitles ?? []), one.title].join(' > ')
      if (one.status === 'failed') {
        outcomes.push({ file: path, title, state: 'red', message: (one.failureMessages ?? []).join('\n'), ...window })
      } else if (one.status === 'passed') {
        outcomes.push({ file: path, title, state: 'green', message: '' })
      }
    }
    if (file.status === 'failed' && !cases.some((one) => one.status === 'failed')) {
      outcomes.push({ file: path, title: '(the file failed to load)', state: 'red', message: file.message ?? '', ...window })
    }
  }
  return outcomes
}

export function playwrightOutcomes(report) {
  const outcomes = []
  const testDir = report.config?.rootDir ?? join(ROOT, 'tests')
  const walk = (suite, titles) => {
    for (const spec of suite.specs ?? []) {
      const file = posix(relative(ROOT, resolve(testDir, spec.file)))
      const title = [...titles, spec.title].join(' > ')
      for (const run of spec.tests ?? []) {
        const last = (run.results ?? []).at(-1)
        if (last === undefined || last.status === 'skipped') continue
        const message = (last.errors ?? []).map((error) => error.message ?? '').join('\n')
        if (RED_STATES.has(last.status)) {
          outcomes.push({ file, title, state: 'red', message, ...playwrightWindow(last) })
        } else if (run.expectedStatus === 'failed') {
          // Why: a test.fail case that passes is the app now matching the specification; it is
          // reported as green so its known-red line, or its mark, is removed.
          outcomes.push({ file, title, state: 'green', message: 'a test.fail case passed', markedFail: true })
        } else {
          outcomes.push({ file, title, state: 'green', message: '' })
        }
      }
    }
    for (const child of suite.suites ?? []) {
      walk(child, child.file !== undefined && child.title === child.file ? titles : [...titles, child.title])
    }
  }
  for (const top of report.suites ?? []) walk(top, [])
  return outcomes
}

// ------------------------------------------------------------ the comparison ----

const names = (line, outcome) =>
  outcome.file === line.file &&
  outcome.title.includes(line.testCase) &&
  (line.message === '-' || outcome.message.includes(line.message))

export function judge(outcomes, lines) {
  const problems = []
  const reds = outcomes.filter((one) => one.state === 'red')
  const unnamed = reds.filter((red) => !lines.some((line) => names(line, red)))
  for (const red of unnamed) {
    problems.push(`red, and no line of ${KNOWN_RED} names it: ${red.file} > ${red.title}\n` +
      `      ${red.message.split('\n').find((text) => text.trim() !== '') ?? ''}`)
  }
  for (const line of lines) {
    if (reds.some((red) => names(line, red))) continue
    const sameCase = outcomes.filter((one) => one.file === line.file && one.title.includes(line.testCase))
    if (line.flaky) continue
    if (sameCase.length === 0) {
      problems.push(`${line.where} ${line.dfc}: no case of this run matches it -- a stale line (${line.note})`)
    } else {
      problems.push(`${line.where} ${line.dfc}: its case is green now -- the coordinator removes the line ` +
        `(and the test.fail mark, if any) (${line.note})`)
    }
  }
  for (const green of outcomes.filter((one) => one.markedFail)) {
    if (!lines.some((line) => line.file === green.file && green.title.includes(line.testCase))) {
      problems.push(`a test.fail case passed and no line names it: ${green.file} > ${green.title}`)
    }
  }
  const held = lines.filter((line) => reds.some((red) => names(line, red)))
  return { problems, held, reds: reds.length, unnamed }
}

// ------------------------------------------------ whether a run can be judged ----

const firstLine = (text) => String(text ?? '').split('\n').find((line) => line.trim() !== '')?.trim() ?? ''

// Summary: the errors a report holds outside any case, one line each. Playwright lists there a test
// file that throws while it loads, a global setup that fails and "no tests found" -- and runs no case
// at all. Vitest has no such list: a file that fails to load is a red of its own (vitestOutcomes).
// @purity pure
export function errorsOutsideCases(report) {
  return (Array.isArray(report.errors) ? report.errors : []).map((error) =>
    firstLine(typeof error === 'string' ? error : error?.message ?? JSON.stringify(error)))
}

// Summary: why one runner's run cannot be judged against the known-red list; an empty list is a run
// that can. Each line names its cause in one line and holds no path, since the first one becomes the
// verdict of the committed test record (an error's own text may hold one, so it is printed apart).
// @purity pure
export function runFaults(label, status, outcomes, errors) {
  const faults = []
  if (errors.length > 0) {
    faults.push(`${label} reported ${errors.length} error(s) outside any case (a test file that throws ` +
      'while it loads, a failed global setup, no tests found) -- each is printed above')
  }
  if (outcomes.length === 0) faults.push(`${label} read 0 cases -- a run that ran nothing is not green`)
  if (status !== 0 && !outcomes.some((one) => one.state === 'red')) {
    faults.push(`${label} exited ${status} with no red case to explain it (an unhandled error, a crash or ` +
      'an interrupted run) -- its output above says why')
  }
  return faults
}

// Summary: the parsed report of one runner, or a stop when the runner wrote none, wrote something
// that is not JSON, or wrote JSON without its list of cases (`listKey`).
// @purity non-pure
export function readReport(path, label, listKey) {
  if (!existsSync(path)) {
    console.log(`    ⛔ ${label}: no file at ${path}`)
    stop(`${label} wrote no report`)
  }
  let report
  try {
    report = JSON.parse(readFileSync(path, 'utf8'))
  } catch (error) {
    console.log(`    ⛔ ${label}: ${path} is not JSON: ${firstLine(error?.message)}`)
    stop(`${label} wrote a report that is not JSON`)
  }
  if (report === null || typeof report !== 'object' || !Array.isArray(report[listKey])) {
    console.log(`    ⛔ ${label}: ${path} has no "${listKey}" list`)
    stop(`${label} wrote a report without its list of cases ("${listKey}")`)
  }
  return report
}

// ----------------------------------------------------------------- the steps ----

function childEnvironment() {
  const env = { ...process.env }
  for (const name of NEVER_PASSED_ON) {
    if (env[name] !== undefined) console.log(`gate: ${name} removed from the environment of every step`)
    delete env[name]
  }
  return env
}

function findInNodeModules(inside) {
  for (let dir = ROOT; ; dir = dirname(dir)) {
    const candidate = join(dir, 'node_modules', inside)
    if (existsSync(candidate)) return candidate
    if (dirname(dir) === dir) throw new Error(`gate: node_modules/${inside} is not found above ${ROOT}`)
  }
}

function run(label, command, args, env, { shell = false, extraEnv = {} } = {}) {
  console.log(`\n=== gate: ${label}`)
  const result = spawnSync(command, args, { cwd: ROOT, env: { ...env, ...extraEnv }, stdio: 'inherit', shell })
  if (result.error !== undefined) throw result.error
  return result.status ?? 1
}

function mustPass(label, command, env) {
  const status = run(label, command, [], env, { shell: true })
  if (status !== 0) stop(`${label} exited ${status}`)
}

class GateStopped extends Error {}

function stop(why) {
  throw new GateStopped(why)
}

// Summary: stops when the run cannot be judged (runFaults), and otherwise holds its reds against the
// known-red list. The run is judged first, so a run that read nothing never reads as a stale line.
function holdTheRun(label, status, report, outcomesOf, lines, loadLog = null) {
  const outcomes = outcomesOf(report)
  const errors = errorsOutsideCases(report)
  const faults = runFaults(label, status, outcomes, errors)
  if (faults.length > 0) {
    const reds = outcomes.filter((one) => one.state === 'red').length
    console.log(`\n=== gate: ${label} -- ${outcomes.length} cases read, ${reds} red, exit status ${status}`)
    for (const error of errors) console.log(`    ⛔ error outside any case: ${error}`)
    for (const one of faults) console.log(`    ⛔ ${one}`)
    stop(faults.join('; '))
  }
  holdAgainstTheList(label, outcomes, lines, loadLog)
}

function holdAgainstTheList(label, outcomes, lines, loadLog = null) {
  const { problems, held, reds, unnamed } = judge(outcomes, lines)
  console.log(`\n=== gate: ${label} -- ${outcomes.length} cases read, ${reds} red, ` +
    `${held.length} known-red lines held`)
  for (const line of held) console.log(`    known red ${line.dfc}: ${line.note}`)
  if (problems.length > 0) {
    for (const one of problems) console.log(`    ⛔ ${one}`)
    printLoadAround(unnamed, loadLinesOf(loadLog))
    stop(`${problems.length} difference(s) from ${KNOWN_RED} in ${label}`)
  }
}

// Why: a red that passes alone is first a question of the machine; its load lines sit beside it.
function printLoadAround(reds, loadLines) {
  if (reds.length === 0 || loadLines.length === 0) return
  console.log('\n=== gate: the load around each red that no known-red line names')
  for (const red of reds) {
    console.log(`    ${red.file} > ${red.title}`)
    const near = linesAround(loadLines, red.startedAt, red.endedAt)
    if (near.length === 0) console.log('      (no load line near its time)')
    for (const line of near) console.log(`      ${readableLine(line).split('\n').join('\n      ')}`)
  }
}

// ----------------------------------------------------------------- self-test ----

// Summary: builds each way a run can fail to be judged, and each way a run passes today, and shows
// that the gate stops on every one of the first and on none of the second. Returns the number of
// cases that came out wrong. Rule 04 section 3.8: a check is broken on purpose before it is trusted.
// @purity non-pure
export function selfTest({ quiet = false } = {}) {
  const say = (text) => { if (!quiet) console.log(text) }
  const testDir = join(ROOT, 'tests')
  const pwCase = (title, status, expectedStatus = 'passed') => ({
    title, file: 'system/a.test.ts', tests: [{ expectedStatus, results: [{ status, errors: [] }] }],
  })
  const pw = (specs, errors = []) => ({
    config: { rootDir: testDir },
    suites: specs.length === 0 ? [] : [{ title: 'system/a.test.ts', file: 'system/a.test.ts', specs, suites: [] }],
    errors,
    stats: {},
  })
  const vtFile = (path, status, cases, message = '') => ({
    name: join(ROOT, path), status, message,
    assertionResults: cases.map(([title, state]) => ({ ancestorTitles: [], title, status: state, failureMessages: [] })),
  })
  const vt = (files) => ({ testResults: files, success: true })
  const flakyLine = readKnownRed('DFC-1 | tests/unit/b.test.ts | slow one | - | flaky | a planted flaky line').lines
  const pwRedLine = readKnownRed('DFC-2 | tests/system/a.test.ts | known | - | - | a planted known red').lines
  const loadError = [{ message: 'Error: boom while loading\n    at b.test.ts:2', location: { file: 'b.test.ts' } }]
  // [label, runner, exit status, report, known-red lines, should the gate stop]
  const runs = [
    ['playwright: one test file throws while it loads, so 0 cases ran (the incident)', 'playwright', 1, pw([], loadError), [], true],
    ['playwright: 0 cases read, exit 0, no error', 'playwright', 0, pw([]), [], true],
    ['playwright: every case skipped', 'playwright', 0, pw([pwCase('skipped one', 'skipped')]), [], true],
    ['playwright: exit 1 with every case green', 'playwright', 1, pw([pwCase('ok', 'passed')]), [], true],
    ['playwright: an error outside any case beside green cases', 'playwright', 1, pw([pwCase('ok', 'passed')], loadError), [], true],
    ['playwright: an error outside any case beside a known red', 'playwright', 1, pw([pwCase('known', 'failed')], loadError), pwRedLine, true],
    ['playwright: a known-red line while 0 cases ran', 'playwright', 1, pw([], loadError), pwRedLine, true],
    ['vitest: 0 cases read (no test file found)', 'vitest', 0, vt([]), [], true],
    ['vitest: a test file fails to load', 'vitest', 1, vt([vtFile('tests/unit/a.test.ts', 'passed', [['ok', 'passed']]), vtFile('tests/unit/c.test.ts', 'failed', [], 'boom while loading')]), [], true],
    ['vitest: exit 1 with every case green (an unhandled error)', 'vitest', 1, vt([vtFile('tests/unit/a.test.ts', 'passed', [['ok', 'passed']])]), [], true],
    ['vitest: a known-red line while 0 cases ran', 'vitest', 0, vt([]), flakyLine, true],
    ['playwright: green cases, exit 0 (passes today)', 'playwright', 0, pw([pwCase('ok', 'passed'), pwCase('skipped one', 'skipped')]), [], false],
    ['playwright: a known red named by its line, exit 1 (passes today)', 'playwright', 1, pw([pwCase('ok', 'passed'), pwCase('known', 'failed')]), pwRedLine, false],
    ['playwright: a test.fail case failing as marked, exit 0, named by its line (passes today)', 'playwright', 0, pw([pwCase('ok', 'passed'), pwCase('known', 'failed', 'failed')]), pwRedLine, false],
    ['vitest: green and skipped cases, exit 0 (passes today)', 'vitest', 0, vt([vtFile('tests/unit/a.test.ts', 'passed', [['ok', 'passed'], ['later', 'skipped']])]), [], false],
    ['vitest: the flaky line red, exit 1 (passes today)', 'vitest', 1, vt([vtFile('tests/unit/a.test.ts', 'passed', [['ok', 'passed']]), vtFile('tests/unit/b.test.ts', 'failed', [['slow one', 'failed']])]), flakyLine, false],
    ['vitest: the flaky line green, exit 0 (passes today)', 'vitest', 0, vt([vtFile('tests/unit/b.test.ts', 'passed', [['slow one', 'passed']])]), flakyLine, false],
  ]
  let wrong = 0
  const verdictOf = (label, wantStop, stopped, why) => {
    const right = stopped === wantStop
    if (!right) wrong += 1
    say(`${right ? 'OK  ' : 'FAIL'} self-test: ${label} -> ${stopped ? `stops (${firstLine(why)})` : 'passes'}`)
  }
  // Why: each case goes through holdTheRun itself, the code the gate runs, with its printing hushed.
  const stopReason = (act) => {
    const wasLog = console.log
    console.log = () => {}
    try {
      act()
      return undefined
    } catch (error) {
      if (!(error instanceof GateStopped)) throw error
      return error.message
    } finally {
      console.log = wasLog
    }
  }
  for (const [label, runner, status, report, lines, wantStop] of runs) {
    const outcomesOf = runner === 'vitest' ? vitestOutcomes : playwrightOutcomes
    const why = stopReason(() => holdTheRun(runner, status, report, outcomesOf, lines))
    verdictOf(label, wantStop, why !== undefined, why)
  }
  const folder = mkdtempSync(join(tmpdir(), 'grs-gate-self-test-'))
  const files = [
    ['vitest: no report written', 'vitest', 'testResults', null, true],
    ['playwright: no report written', 'playwright', 'suites', null, true],
    ['playwright: a report cut off midway', 'playwright', 'suites', '{"config":{},"suites":[{"title"', true],
    ['vitest: an empty report file', 'vitest', 'testResults', '', true],
    ['playwright: a report that is JSON but not a report', 'playwright', 'suites', '[]', true],
    ['vitest: a report without its list of cases', 'vitest', 'testResults', '{"success":true}', true],
    ['playwright: a whole report (passes today)', 'playwright', 'suites', JSON.stringify(pw([pwCase('ok', 'passed')])), false],
    ['vitest: a whole report (passes today)', 'vitest', 'testResults', JSON.stringify(vt([])), false],
  ]
  try {
    files.forEach(([label, runner, listKey, text, wantStop], index) => {
      const path = join(folder, `${index}.json`)
      if (text !== null) writeFileSync(path, text)
      const why = stopReason(() => readReport(path, runner, listKey))
      verdictOf(label, wantStop, why !== undefined, why)
    })
  } finally {
    rmSync(folder, { recursive: true, force: true })
  }
  say(`${wrong === 0 ? 'OK  ' : 'FAIL'} self-test of run-gate.mjs: ${runs.length + files.length} cases, ${wrong} wrong`)
  return wrong
}

function main(gate, argv = []) {
  if (gate === '--self-test') {
    process.exitCode = selfTest() === 0 ? 0 : 1
    return
  }
  if (gate !== 'GT-1' && gate !== 'GT-2' && gate !== 'PERF') {
    console.log('usage: node tools/gate/run-gate.mjs GT-1|GT-2|PERF [--onedrive-running-ok] | --self-test')
    process.exit(2)
  }
  if (gate !== 'PERF') {
    const wrong = selfTest({ quiet: true })
    if (wrong > 0) stop(`the self-test of run-gate.mjs has ${wrong} wrong case(s) -- run it with --self-test`)
    console.log('gate: the self-test of the stops on a run that cannot be judged passed')
  }
  const oneDrive = oneDriveRefusal(gate, argv)
  if (oneDrive !== undefined) stop(oneDrive)
  if (gate === 'PERF' && process.env.GRS_PERF !== '1') {
    stop('PERF measures only on explicit request: set GRS_PERF=1 for this command (JDG-605)')
  }
  const { schemas } = JSON.parse(readFileSync(join(ROOT, MSPDI_XSD_LIST), 'utf8'))
  const missing = schemas.filter((path) => !existsSync(join(ROOT, path)))
  if (missing.length > 0) {
    stop(`the MSPDI schema is absent (${missing.join(', ')}). It is local-only (JDG-644), so the ` +
      'cases that read it would be skipped here -- run the gate in the root checkout')
  }
  const listed = readKnownRed(readFileSync(join(ROOT, KNOWN_RED), 'utf8'))
  if (listed.faults.length > 0) stop(`${KNOWN_RED} cannot be read:\n    ${listed.faults.join('\n    ')}`)
  const inVitest = listed.lines.filter((line) => !PLAYWRIGHT_PLACES.some((place) => line.file.startsWith(place)))
  const inPlaywright = listed.lines.filter((line) => PLAYWRIGHT_PLACES.some((place) => line.file.startsWith(place)))

  const env = childEnvironment()
  const release = acquire(`gate ${gate}`)
  const load = GATES_WITH_A_LOAD_LOG.includes(gate) ? startLoadRecorder(gate) : { logPath: null, stop() {} }
  const scratch = mkdtempSync(join(tmpdir(), 'grs-gate-'))
  const vitestReport = join(scratch, 'vitest.json')
  const playwrightReport = join(scratch, 'playwright.json')
  let verdict = 'stopped: the gate ended before its last step'
  try {
    if (gate === 'PERF') {
      mustPass('vite build', 'npm run build', env)
      const status = run('performance (GRS_PERF=1)', process.execPath, [
        findInNodeModules(join('@playwright', 'test', 'cli.js')), 'test', '--reporter=list', ...PERFORMANCE_FILES,
      ], env, { extraEnv: { GRS_PERF: '1' } })
      if (status !== 0) stop(`performance exited ${status}`)
      console.log(`
✅ gate PERF passed`)
      return
    }
    if (gate === 'GT-2') mustPass('precheck of the unpushed commits', 'python tools/precheck.py --unpushed', env)
    mustPass('precheck', 'npm run precheck', env)
    mustPass('typecheck', 'npm run typecheck', env)
    mustPass('gen:check', 'npm run gen:check', env)

    const vitestStatus = run('vitest', process.execPath, [
      findInNodeModules(join('vitest', 'vitest.mjs')), 'run', '--passWithNoTests',
      '--reporter=default', '--reporter=json', `--outputFile.json=${vitestReport}`,
    ], env)
    holdTheRun('vitest', vitestStatus, readReport(vitestReport, 'vitest', 'testResults'), vitestOutcomes,
      inVitest, load.logPath)

    mustPass('check.sh', 'npm run check', env)
    if (gate === 'GT-1') {
      console.log(`\n✅ gate GT-1 passed`)
      return
    }

    mustPass('vite build', 'npm run build', env)
    mustPass('relay build', 'npm run build:relay', env)
    // CR-820: the same commit packs the same gr-scheduler-relay.mcpb and demo zip, built twice.
    mustPass('reproducible artifacts', 'node tools/check_reproducible_artifacts.mjs', env)
    const playwrightStatus = run('use-case tests (file://) and e2e', process.execPath, [
      findInNodeModules(join('@playwright', 'test', 'cli.js')), 'test', '--reporter=list,json',
    ], env, { extraEnv: { PLAYWRIGHT_JSON_OUTPUT_NAME: playwrightReport } })
    holdTheRun('playwright', playwrightStatus, readReport(playwrightReport, 'playwright', 'suites'),
      playwrightOutcomes, inPlaywright, load.logPath)

    mustPass('parity', 'npm run parity', env)
    verdict = 'passed'
    console.log(`\n✅ gate GT-2 passed`)
  } catch (error) {
    if (error instanceof GateStopped) verdict = `stopped: ${error.message.split('\n')[0]}`
    throw error
  } finally {
    load.stop()
    // Why: JDG-3827 keeps one summary per GT-2 in git; the reports themselves are deleted with
    // the scratch folder, so the record is written first, and only once vitest has reported.
    let recordFailed
    if (gate === 'GT-2' && existsSync(vitestReport)) {
      try {
        const written = writeTestRecord({ gate, verdict, vitestReport, playwrightReport })
        console.log(`test record: ${written.record} (full reports kept in ${written.reports})`)
        if (load.logPath !== null && existsSync(load.logPath)) {
          copyFileSync(load.logPath, join(ROOT, written.reports, 'load.jsonl'))
          console.log(`gate load: the load log is kept beside them as load.jsonl`)
        }
      } catch (error) {
        // Why: a report that is not JSON makes the record fail too; the reason the gate stopped, the
        // scratch folder and the lock must not be lost with it. A passed gate still fails on it.
        console.log(`test record: not written -- ${firstLine(error?.message)}`)
        recordFailed = error
      }
    }
    rmSync(scratch, { recursive: true, force: true })
    release()
    if (recordFailed !== undefined && verdict === 'passed') throw recordFailed
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  try {
    main(process.argv[2], process.argv.slice(3))
  } catch (error) {
    if (!(error instanceof GateStopped)) throw error
    console.log(`\n⛔ gate stopped: ${error.message}`)
    process.exitCode = 1
  }
}
