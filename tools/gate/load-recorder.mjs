// Records the machine's load while GT-2 or PERF runs, one line every 30 s (DFC-3863; the owner
// asked on 2026-12-04 whether OneDrive is watched while a gate runs: oneDriveRefusal of
// gate-queue.mjs looks once, at the start, and nothing was recorded afterwards).
//
//   node tools/gate/load-recorder.mjs --self-test   the pure parts, on planted samples
//   node tools/gate/load-recorder.mjs --sample      two samples 5 s apart, printed, with their own cost
//
// run-gate.mjs calls startLoadRecorder() once the gate holds the lock, and stop() at the end. The
// gate's steps run under spawnSync, so the gate process cannot keep a timer; the recorder is a child
// node process (--record) that takes one PowerShell sample per interval, writes one JSON line to
// scratch/gate-load/<stamp>-<gate>.jsonl and one readable line to the gate's own output. It stops
// when the gate kills it or when the gate's process is gone.
//
// Each line holds: the machine's CPU over the interval, free memory, for OneDrive.exe,
// FileCoAuth.exe, msedge.exe and node.exe how many run and their CPU over the interval, the disk's
// busy share and queue at the sample, and the recorder's own CPU for that sample. OneDrive.exe
// appearing while the gate runs is written as a loud line; the recorder never stops anything.
// When a gate goes red, run-gate.mjs prints the load lines around each unexplained red.

import { spawn, spawnSync } from 'node:child_process'
import { appendFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs'
import { cpus } from 'node:os'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..')
const HERE = fileURLToPath(import.meta.url)
const LOG_DIR = 'scratch/gate-load'
const INTERVAL_MS = 30_000
// Why: a red is printed with the lines a little before it started and a little after it ended, so
// at least one 30 s sample falls on each side.
const AROUND_MS = 45_000
export const WATCHED = ['OneDrive', 'FileCoAuth', 'msedge', 'node']
const LOUD = '!!!!!!!!'

const posix = (path) => path.split('\\').join('/')

// One sample, read by Windows PowerShell 5.1 (always present on Windows). The CPU counter is raw so
// the gate's line is the average over the interval, not one instant; the disk is the instant.
const SAMPLE_SCRIPT = [
  "$ErrorActionPreference = 'SilentlyContinue'",
  "$cpu = Get-CimInstance Win32_PerfRawData_PerfOS_Processor -Filter \"Name='_Total'\"",
  '$os = Get-CimInstance Win32_OperatingSystem',
  "$disk = Get-CimInstance Win32_PerfFormattedData_PerfDisk_PhysicalDisk -Filter \"Name='_Total'\"",
  `$procs = @(Get-Process -Name ${WATCHED.join(',')} | ForEach-Object { @{ name = $_.ProcessName; pid = $_.Id; cpuMs = [double]$_.TotalProcessorTime.TotalMilliseconds } })`,
  '@{',
  '  idle100ns = [double]$cpu.PercentProcessorTime; time100ns = [double]$cpu.Timestamp_Sys100NS;',
  '  freeKb = [double]$os.FreePhysicalMemory; totalKb = [double]$os.TotalVisibleMemorySize;',
  '  diskIdlePct = [double]$disk.PercentIdleTime; diskQueue = [double]$disk.CurrentDiskQueueLength;',
  '  procs = $procs; selfCpuMs = [double](Get-Process -Id $PID).TotalProcessorTime.TotalMilliseconds',
  '} | ConvertTo-Json -Compress -Depth 4',
].join('\n')

// ------------------------------------------------------------- the pure parts ----

// @purity pure
// The line of one interval, from the raw reading before it (null on the first) and the one after.
export function loadLine(before, now, { at, cores, recorderCpuMs }) {
  const dTime = before === null ? 0 : now.time100ns - before.time100ns
  const cpuPct = dTime > 0 ? round1(100 * (1 - (now.idle100ns - before.idle100ns) / dTime)) : null
  const wallMs = dTime / 10_000
  const procs = {}
  for (const name of WATCHED) {
    const mine = now.procs.filter((one) => one.name.toLowerCase() === name.toLowerCase())
    let spentMs = 0
    for (const one of mine) {
      const earlier = before?.procs.find((other) => other.pid === one.pid)
      // Why: a process that started inside the interval spent all of its CPU inside it.
      spentMs += one.cpuMs - (earlier?.cpuMs ?? 0)
    }
    procs[name] = { count: mine.length, cpuPct: wallMs > 0 ? round1((100 * spentMs) / (wallMs * cores)) : null }
  }
  const oneDriveBefore = before === null ? null : before.procs.filter((one) => /^onedrive$/i.test(one.name)).length
  const oneDrive = procs.OneDrive.count === 0 ? undefined
    : oneDriveBefore === null ? 'running at the start'
      : oneDriveBefore === 0 ? 'started' : undefined
  return {
    at,
    cpuPct,
    freeMb: Math.round(now.freeKb / 1024),
    totalMb: Math.round(now.totalKb / 1024),
    procs,
    diskBusyPct: round1(Math.min(100, Math.max(0, 100 - now.diskIdlePct))),
    diskQueue: now.diskQueue,
    recorderCpuMs: Math.round(recorderCpuMs),
    ...(oneDrive === undefined ? {} : { oneDrive }),
  }
}

// @purity pure
export function readableLine(line) {
  const pct = (value) => (value === null ? '-' : `${value}%`)
  const parts = WATCHED.map((name) => {
    const one = line.procs[name] ?? { count: 0, cpuPct: null }
    return `${name} ${one.count}${one.count === 0 ? '' : ` ${pct(one.cpuPct)}`}`
  })
  const head = `gate load ${line.at.slice(11, 19)}Z cpu ${pct(line.cpuPct)} free ${(line.freeMb / 1024).toFixed(1)}/` +
    `${(line.totalMb / 1024).toFixed(1)} GB | ${parts.join(' | ')} | disk busy ${line.diskBusyPct}% queue ` +
    `${line.diskQueue} | recorder ${line.recorderCpuMs} ms`
  if (line.oneDrive === 'started') {
    return `${LOUD} OneDrive.exe STARTED while the gate runs (${line.at}); a red after this line may be its doing\n${head}`
  }
  if (line.oneDrive === 'running at the start') {
    return `${LOUD} OneDrive.exe is running as the gate starts (${line.at})\n${head}`
  }
  return head
}

// @purity pure
export function readLoadLog(text) {
  return text.split(/\r?\n/).filter((one) => one.trim() !== '').map((one) => JSON.parse(one))
}

// @purity pure
// The load lines from AROUND_MS before a red began to AROUND_MS after it ended.
export function linesAround(lines, startedAt, endedAt, aroundMs = AROUND_MS) {
  if (!Number.isFinite(startedAt) || !Number.isFinite(endedAt)) return []
  return lines.filter((one) => {
    const at = Date.parse(one.at)
    return at >= startedAt - aroundMs && at <= endedAt + aroundMs
  })
}

// @purity pure
// When a vitest case ran: its file's window (the JSON report times cases by duration only).
export function vitestWindow(file) {
  return { startedAt: file.startTime, endedAt: file.endTime ?? file.startTime }
}

// @purity pure
// When a playwright run ran: its last result's start and duration.
export function playwrightWindow(result) {
  const startedAt = Date.parse(result?.startTime ?? '')
  return { startedAt, endedAt: startedAt + (result?.duration ?? 0) }
}

// @purity pure
function round1(value) {
  return Math.round(value * 10) / 10
}

// ----------------------------------------------------------------- sampling ----

// @purity non-pure
function readSample() {
  const done = spawnSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', SAMPLE_SCRIPT], {
    encoding: 'utf8', windowsHide: true,
  })
  if (done.status !== 0) throw new Error(`load sample: powershell exited ${done.status}: ${(done.stderr ?? '').trim()}`)
  const raw = JSON.parse(done.stdout)
  // Why: ConvertTo-Json writes a one-item array as the item itself.
  const procs = raw.procs === null || raw.procs === undefined ? [] : Array.isArray(raw.procs) ? raw.procs : [raw.procs]
  return { ...raw, procs }
}

// @purity non-pure
// One sample and the line from the previous one; the recorder's cost is PowerShell's CPU plus node's.
function sampleOnce(before) {
  const nodeBefore = process.cpuUsage()
  const now = readSample()
  const nodeSpent = process.cpuUsage(nodeBefore)
  const line = loadLine(before, now, {
    at: new Date().toISOString(),
    cores: cpus().length,
    recorderCpuMs: now.selfCpuMs + (nodeSpent.user + nodeSpent.system) / 1000,
  })
  return { now, line }
}

// @purity non-pure
function isAlive(pid) {
  try {
    process.kill(pid, 0)
    return true
  } catch {
    return false
  }
}

// @purity non-pure
function record(logPath, parentPid, intervalMs) {
  let before = null
  const tick = () => {
    if (!isAlive(parentPid)) process.exit(0)
    try {
      const { now, line } = sampleOnce(before)
      before = now
      appendFileSync(logPath, `${JSON.stringify(line)}\n`)
      console.log(readableLine(line))
    } catch (error) {
      console.log(`gate load: no sample (${error.message.split('\n')[0]})`)
    }
  }
  tick()
  setInterval(tick, intervalMs)
}

// @purity non-pure
// Starts the recorder for `gate`; returns where it writes and how to stop it.
export function startLoadRecorder(gate, { root = ROOT, intervalMs = INTERVAL_MS, now = new Date() } = {}) {
  if (process.platform !== 'win32') {
    console.log('gate load: not recorded -- the recorder reads Windows counters only')
    return { logPath: null, stop() {} }
  }
  const stamp = now.toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z')
  mkdirSync(join(root, LOG_DIR), { recursive: true })
  const logPath = join(root, LOG_DIR, `${stamp}-${gate}.jsonl`)
  const child = spawn(process.execPath, [HERE, '--record', logPath, String(process.pid), String(intervalMs)], {
    cwd: root, stdio: ['ignore', 'inherit', 'inherit'], windowsHide: true,
  })
  child.unref()
  console.log(`gate load: one line every ${intervalMs / 1000} s to ${posix(relative(root, logPath))}`)
  return {
    logPath,
    stop() {
      if (child.exitCode === null) child.kill()
    },
  }
}

// @purity non-pure
export function loadLinesOf(logPath) {
  if (logPath === null || logPath === undefined || !existsSync(logPath)) return []
  try {
    return readLoadLog(readFileSync(logPath, 'utf8'))
  } catch {
    return []
  }
}

// ---------------------------------------------------------------- self-test ----

// @purity non-pure
function selfTest() {
  const raw = (idle, time, procs, extra = {}) => ({
    idle100ns: idle, time100ns: time, freeKb: 8 * 1024 * 1024, totalKb: 32 * 1024 * 1024,
    diskIdlePct: 85, diskQueue: 0.5, procs, selfCpuMs: 0, ...extra,
  })
  const first = raw(0, 0, [{ name: 'node', pid: 1, cpuMs: 100 }, { name: 'msedge', pid: 2, cpuMs: 50 }])
  // 30 s later on 4 cores: idle 25% of the time; node 1 spent 30,000 ms (25% of the machine);
  // msedge 2 is gone and msedge 3 started inside the interval with 12,000 ms (10%).
  const second = raw(0.25 * 300_000_000, 300_000_000, [
    { name: 'node', pid: 1, cpuMs: 30_100 }, { name: 'msedge', pid: 3, cpuMs: 12_000 },
  ])
  const third = raw(0.5 * 600_000_000, 600_000_000, [
    { name: 'node', pid: 1, cpuMs: 30_100 }, { name: 'OneDrive', pid: 9, cpuMs: 600 },
  ])
  const options = { at: '2026-12-04T00:00:30.000Z', cores: 4, recorderCpuMs: 400 }
  const a = loadLine(null, first, options)
  const b = loadLine(first, second, options)
  const c = loadLine(second, third, { ...options, at: '2026-12-04T00:01:00.000Z' })
  const d = loadLine(null, third, options)
  const lines = [
    { at: '2026-12-04T00:00:00.000Z' }, { at: '2026-12-04T00:00:30.000Z' }, { at: '2026-12-04T00:01:00.000Z' },
    { at: '2026-12-04T00:01:30.000Z' }, { at: '2026-12-04T00:02:00.000Z' },
  ]
  const red = { startedAt: Date.parse('2026-12-04T00:01:10Z'), endedAt: Date.parse('2026-12-04T00:01:20Z') }
  const around = linesAround(lines, red.startedAt, red.endedAt).map((one) => one.at.slice(14, 19))
  const pw = playwrightWindow({ startTime: '2026-12-04T00:01:10.000Z', duration: 10_000 })
  const cases = [
    ['the first sample has no interval, so no CPU share', a.cpuPct === null && a.procs.node.cpuPct === null],
    ['the machine CPU is the busy share of the interval (75%)', b.cpuPct === 75],
    ['a process CPU is its time over the interval and the cores (node 25%)', b.procs.node.cpuPct === 25],
    ['a process started inside the interval counts all of its time (msedge 10%)', b.procs.msedge.cpuPct === 10],
    ['counts follow the processes (msedge 1, OneDrive 0)', b.procs.msedge.count === 1 && b.procs.OneDrive.count === 0],
    ['memory and disk are carried (8192 MB free, 15% busy)', b.freeMb === 8192 && b.diskBusyPct === 15],
    ['OneDrive appearing between two samples is "started"', c.oneDrive === 'started'],
    ['OneDrive already there at the first sample is "running at the start"', d.oneDrive === 'running at the start'],
    ['no OneDrive, no flag', b.oneDrive === undefined],
    ['the loud line names the start', readableLine(c).startsWith(`${LOUD} OneDrive.exe STARTED`)],
    ['a quiet line is one line', !readableLine(b).includes('\n') && readableLine(b).includes('node 1 25%')],
    ['the lines around a red are the 45 s before and after it', around.join(' ') === '00:30 01:00 01:30 02:00'],
    ['a red with no time gets no lines', linesAround(lines, NaN, NaN).length === 0],
    ['a playwright run spans its start and duration', pw.endedAt - pw.startedAt === 10_000],
    ['the log reads back', readLoadLog(`${JSON.stringify(b)}\n\n${JSON.stringify(c)}\n`).length === 2],
  ]
  let bad = 0
  for (const [label, ok] of cases) {
    console.log(`${ok ? 'OK  ' : 'FAIL'} self-test: ${label}`)
    if (!ok) bad += 1
  }
  return bad === 0 ? 0 : 1
}

// @purity non-pure
function sampleTwice() {
  const first = sampleOnce(null)
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 5_000)
  const second = sampleOnce(first.now)
  console.log(readableLine(first.line))
  console.log(readableLine(second.line))
  return 0
}

// @purity non-pure
function main(argv) {
  if (argv[0] === '--self-test') return selfTest()
  if (argv[0] === '--sample') return sampleTwice()
  if (argv[0] === '--record') {
    record(argv[1], Number(argv[2]), Number(argv[3]))
    return undefined
  }
  console.log('usage: node tools/gate/load-recorder.mjs --self-test | --sample')
  return 2
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const code = main(process.argv.slice(2))
  if (code !== undefined) process.exitCode = code
}
