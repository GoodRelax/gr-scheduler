// Differential run of the alpha-to-beta converter (DFC-4029): every file the alpha GRS opens must, after
// conversion, open in the beta GRS. It opens files with the alpha code and the beta code side by side, the way
// each GRS opens a file (documentFromJson, validateImportedDocument, the IV-17 check of the open flow), over
// the alpha corpus, over targeted faults (every alpha foreign key pointed at nothing, repeated keys, loops, each
// table T-220 row broken, the ways a date-time can be written) and over random mutations.
//
// It needs the alpha source beside this checkout (the alpha GRS is main before the beta landed):
//   git worktree add ../gr-scheduler-alpha origin/main
//   npx tsx tools/grs-json-converter/differential/alpha-beta-differential.mts --alpha ../gr-scheduler-alpha [--n 3000] [--seed 1]
// Exit 0 when the alpha GRS opened nothing that the converted file fails to open in; 1 otherwise, with each
// kind of failure, its count and one example. Run it after any change to alpha-to-beta.mjs or to the beta's
// open checks (schedule-invariants.ts, validate-imported-document.ts, json-codec.ts).

import { readFileSync, readdirSync, existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { parseArgs } from 'node:util'

const { values: args } = parseArgs({ options: { alpha: { type: 'string' }, n: { type: 'string', default: '3000' }, seed: { type: 'string', default: '1' } } })
if (args.alpha === undefined) {
  console.error('usage: alpha-beta-differential.mts --alpha <alpha checkout> [--n <random mutations>] [--seed <seed>]')
  process.exit(2)
}
const ALPHA_ROOT = resolve(args.alpha)
const BETA_ROOT = resolve(import.meta.dirname, '..', '..', '..')
const A = `${ALPHA_ROOT}/src`, B = `${BETA_ROOT}/src`
const aCodec = await import(`${A}/adapter/document-codec/json-codec.ts`)
const aMspdi = await import(`${A}/adapter/document-codec/mspdi-codec.ts`)
const aVal = await import(`${A}/use-case/validate-imported-document/validate-imported-document.ts`)
const aEnt = await import(`${A}/entity/document-model/schedule/schedule-entities.ts`)
const aInv = await import(`${A}/entity/document-model/schedule/schedule-invariants.ts`)
const aEdit = await import(`${A}/use-case/edit-document/edit-document.ts`)
const bCodec = await import(`${B}/adapter/document-codec/json-codec.ts`)
const bVal = await import(`${B}/use-case/validate-imported-document/validate-imported-document.ts`)
const bEdit = await import(`${B}/use-case/edit-document/edit-document.ts`)
const bWbs = await import(`${B}/use-case/import-from-wbs-master/import-from-wbs-master.ts`)
const conv = await import(`${BETA_ROOT}/tools/grs-json-converter/alpha-to-beta.mjs`)
const step2 = await import(`${BETA_ROOT}/tools/grs-json-converter/early-beta-to-semver.mjs`)
const step3 = await import(`${BETA_ROOT}/tools/grs-json-converter/semver-1-to-2.mjs`)
const step4 = await import(`${BETA_ROOT}/tools/grs-json-converter/relocate-settings-in-2.mjs`)
const manifest = JSON.parse(readFileSync(`${B}/framework/single-html-shell/startup-template-manifest.json`, 'utf8'))
const V: string = manifest.grsJsonVersion
// CR-906: the converter chains JCS-1 (alpha -> early beta, whose version is the one ledger row in the UTC instant
// form, JCV-2), JCS-2 (early beta -> GRS JSON 1.0.0, the first ledger row in the semver form, JCV-3) and JCS-3
// (GRS JSON 1.x -> 2.0.0, the first ledger row of major 2, JCV-4; CR-943), then JCS-4 (the places of CR-1003). The beta GRS opens the JCS-4 output.
const INSTANT_FORM = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/
const SEMVER_FORM = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/
const ledger = JSON.parse(readFileSync(`${BETA_ROOT}/docs/spec/_source/grs-json-changes.json`, 'utf8'))
const instantRows = ledger.changes.filter((one: any) => INSTANT_FORM.test(String(one.grsJsonVersion)))
const semverRow = ledger.changes.find((one: any) => SEMVER_FORM.test(String(one.grsJsonVersion)))
const semver2Row = ledger.changes.find((one: any) => /^2\.\d+\.\d+$/.test(String(one.grsJsonVersion)))
if (instantRows.length !== 1 || semverRow === undefined || semver2Row === undefined) {
  console.error(`the ledger needs exactly one row whose grsJsonVersion is a UTC instant one in the semver form and one of major 2 (JCR-3, JCR-32); found ${instantRows.length}, ${semverRow === undefined ? 0 : 'some'} and ${semver2Row === undefined ? 0 : 'some'}`)
  process.exit(2)
}
const CONVERSION_VERSION: string = instantRows[0].grsJsonVersion
const SEMVER_VERSION: string = semverRow.grsJsonVersion
const SEMVER_2_VERSION: string = semver2Row.grsJsonVersion
const SEMVER_2_TEXT_COLUMNS = JSON.parse(readFileSync(`${BETA_ROOT}/tools/grs-json-converter/grs-json-versions.json`, 'utf8')).versions.find((one: any) => one.name.startsWith('2.')).textColumns ?? []

export function alphaOpens(text: string): { ok: boolean; why?: string } {
  try { return alphaOpensInner(text) } catch (e: any) { return { ok: false, why: 'alpha threw ' + e?.message } }
}
function alphaOpensInner(text: string): { ok: boolean; why?: string } {
  const d = aCodec.documentFromJson(text)
  if (!d.ok) return { ok: false, why: 'decode ' + JSON.stringify(d.faults ?? d).slice(0, 200) }
  let document = d.document
  let v = aVal.validateImportedDocument({ document, byteLength: text.length, emptyRowTaskUids: [] })
  // The alpha open flow (document-file-flow.ts, taskUidsWithAnUnusableDate) deleted every task that an IV-14
  // refusal points into, with its WBS subtree, and judged the document again; such a file opened.
  const seeds = v.ok ? [] : [...new Set(v.refusals.filter((one: any) => one.rule === 'IV-14')
    .map((one: any) => /^\/schedule\/tasks\/(\d+)\//.exec(one.at)?.[1]).filter((at: any) => at !== undefined)
    .map((at: any) => document.schedule.tasks[Number(at)]?.uid).filter((uid: any) => uid !== undefined))]
  if (seeds.length > 0) {
    for (const uid of seeds) {
      if (!document.schedule.tasks.some((one: any) => one.uid === uid)) continue
      const result = aEdit.editDocument(document, { kind: 'deleteTask', taskUid: uid }, ALPHA_LIMITS, 'Task group')
      if (result.ok) document = result.document
    }
    v = aVal.validateImportedDocument({ document, byteLength: text.length, emptyRowTaskUids: [] })
  }
  if (!v.ok) return { ok: false, why: 'validate ' + JSON.stringify(v.refusals).slice(0, 200) }
  // alpha frame-loop.ts noWorkingWeekdayReason: the open flow refuses an IV-17 breach
  if (aInv.scheduleViolations(document.schedule, document.documentSettings).some((one: any) => one.row === 'IV-17')) return { ok: false, why: 'IV-17' }
  return { ok: true }
}
// Why: deleteTask reads no zoom or panel limit; the open flow passed the limits of no frame.
const ALPHA_LIMITS = { zoomMin: 0.01, zoomMax: 100, taskGroupAreaWidthWithoutPanels: 1000 }
const BETA_LIMITS = { zoomMin: 0.01, zoomMax: 100, taskGroupLanesWidthWithoutTaskGroupPanel: 1000 }
export function betaOpens(text: string): { ok: boolean; rules: string[]; why?: string } {
  const d = bCodec.documentFromJson(text, V)
  if (!d.ok) return { ok: false, rules: (d.faults ?? []).map((f: any) => 'schema ' + String(f.at ?? f.path ?? '').replace(/\/\d+/g, '/#') + ' ' + String(f.what ?? f.message ?? '').replace(/\d+/g, 'N').slice(0, 60)), why: JSON.stringify(d.faults).slice(0, 300) }
  let document = d.document
  let v = bVal.validateImportedDocument({ document, byteLength: text.length, emptyRowTaskUids: [] })
  // The beta open flow (document-file-flow.ts, withUnusableDatesDropped) deletes every task that an IV-14
  // refusal points into, with its WBS subtree, and judges the document again, as the alpha one did.
  const seeds: Set<number> = v.ok ? new Set() : bWbs.taskUidsWithAnUnusableDate(v.refusals, bEdit.listsOf(document.scheduleData).tasks)
  if (seeds.size > 0) {
    for (const uid of seeds) {
      if (!bEdit.listsOf(document.scheduleData).tasks.some((one: any) => one.uid === uid)) continue
      const result = bEdit.editDocument(document, { type: 'deleteTask', taskUid: uid }, BETA_LIMITS, 'Task group')
      if (result.ok) document = result.document
    }
    v = bVal.validateImportedDocument({ document, byteLength: text.length, emptyRowTaskUids: [] })
  }
  const kept = v.ok ? [] : v.refusals
  const rules = kept.map((r: any) => `${r.rule} ${String(r.at).replace(/\/\d+/g, '/#')}`)
  if (bVal.hasNoWorkingWeekday(document)) rules.push('IV-17')
  return { ok: rules.length === 0, rules, why: kept.length === 0 ? undefined : JSON.stringify(kept).slice(0, 300) }
}

// ---- corpus: the alpha files of the alpha checkout, and its MSPDI samples as the alpha GRS saves them
const corpus: { name: string; doc: any }[] = []
const add = (name: string, text: string) => { const opened = alphaOpens(text); if (opened.ok) corpus.push({ name, doc: JSON.parse(text) }); else console.log('corpus: the alpha GRS refuses', name, opened.why) }
const jsonIn = (folder: string) => (existsSync(`${ALPHA_ROOT}/${folder}`) ? readdirSync(`${ALPHA_ROOT}/${folder}`).filter((f) => f.endsWith('.json')).map((f) => `${folder}/${f}`) : [])
for (const f of ['plan/gr-scheduler-plan.json', ...jsonIn('sample-schedule'), ...jsonIn('demo/server-sync/schedule-data')]) {
  if (existsSync(`${ALPHA_ROOT}/${f}`)) add(f, readFileSync(`${ALPHA_ROOT}/${f}`, 'utf8'))
}
const empty = JSON.parse(readFileSync(`${A}/framework/single-html-shell/empty-document.json`, 'utf8'))
add('empty-document.json', JSON.stringify(empty))
for (const f of readdirSync(`${ALPHA_ROOT}/sample-schedule`).filter((f) => f.endsWith('.xml'))) {
  const r = aMspdi.documentFromMspdi(readFileSync(`${ALPHA_ROOT}/sample-schedule/${f}`, 'utf8'), empty)
  if (!r.ok) { console.log('corpus: MSPDI not read', f); continue }
  add(`sample-schedule/${f}`, aCodec.jsonFromDocument(r.document))
}
console.log('corpus:', corpus.map((c) => c.name).join(', '))
const byName = (name: string) => { const found = corpus.find((c) => c.name === name); if (!found) throw new Error(`corpus file ${name} missing`); return found.doc }

const failures = new Map<string, { count: number; example: string }>()
const record = (key: string, example: string) => { const f = failures.get(key); if (f) f.count++; else failures.set(key, { count: 1, example }) }
let tried = 0, alphaOk = 0
function check(label: string, doc: any) {
  tried++
  const text = JSON.stringify(doc)
  if (!alphaOpens(text).ok) return
  alphaOk++
  let r: any
  try { r = conv.convertAlphaToBeta(doc, CONVERSION_VERSION) } catch (e: any) { record('THROW ' + String(e?.message).slice(0, 80), label); return }
  if (!r.ok) { record('REFUSED ' + r.reason + ' ' + String(r.message).replace(/\d+/g, 'N').slice(0, 90), label); return }
  const done = step2.convertEarlyBetaToSemver(r.beta, CONVERSION_VERSION, SEMVER_VERSION)
  if (!done.ok) { record('JCS-2 REFUSED ' + String(done.message).slice(0, 90), label); return }
  const major2 = step3.convertSemver1ToSemver2(done.doc, SEMVER_2_VERSION, SEMVER_2_TEXT_COLUMNS)
  if (!major2.ok) { record('JCS-3 REFUSED ' + String(major2.message).slice(0, 90), label); return }
  const last = step4.relocateSettingsInSemver2(major2.doc)
  if (!last.ok) { record('JCS-4 REFUSED ' + String(last.message).slice(0, 90), label); return }
  let b: any
  try { b = betaOpens(JSON.stringify(last.doc)) } catch (e: any) { record('BETA THREW ' + String(e?.message).replace(/\d+/g, 'N').slice(0, 80), label); return }
  if (!b.ok) for (const rule of new Set(b.rules)) record(rule, `${label} :: ${b.why}`)
}
for (const c of corpus) check(`${c.name} as is`, c.doc)

// ---- targeted: every alpha foreign key pointed at nothing
const clone = (x: any) => structuredClone(x)
const listOf: Record<string, (s: any) => any[]> = {
  Project: (s) => [s.project], Task: (s) => s.tasks, TaskGroup: (s) => s.taskGroups, TaskGroupMember: (s) => s.taskGroupMembers,
  Calendar: (s) => s.calendars, Resource: (s) => s.resources, Assignment: (s) => s.assignments, TaskVisual: (s) => s.taskVisuals,
  CommentBox: (s) => s.commentBoxes, HighlightBox: (s) => s.highlightBoxes, TaskOrigin: (s) => s.taskOrigins,
  Dependency: (s) => s.tasks.flatMap((t: any) => t.dependencies ?? []), BaselineTask: (s) => s.baselineTasks,
}
const missingValue = (child: string) => (child === 'Task' || child === 'Calendar' || child === 'Resource') ? 777777 : '9f9f9f9f-9f9f-4f9f-8f9f-9f9f9f9f9f9f'
for (const e of aEnt.ENTITY_ROWS) for (const k of e.foreignKeys) for (const c of corpus) {
  const doc = clone(c.doc); const rows = listOf[e.entity]?.(doc.schedule) ?? []
  const row = rows.find((r: any) => r && k.fromColumn in r && r[k.fromColumn] !== null) ?? rows.find((r: any) => r && k.fromColumn in r)
  if (!row) continue
  row[k.fromColumn] = missingValue(k.child)
  check(`${c.name} dangling ${e.entity}.${k.fromColumn}`, doc)
}

// ---- targeted: duplicated keys, cycles, MSPDI "none" values
const pkOf: Record<string, string> = { tasks: 'uid', calendars: 'uid', resources: 'uid', assignments: 'uid', taskGroups: 'id', taskGroupMembers: 'taskUid', taskVisuals: 'taskUid', taskOrigins: 'taskUid', commentBoxes: 'id', highlightBoxes: 'id', baselineTasks: 'uid' }
for (const c of corpus) {
  for (const [list, key] of Object.entries(pkOf)) {
    const doc = clone(c.doc); const rows = doc.schedule[list] ?? []
    if (rows.length < 2) continue
    rows[rows.length - 1][key] = rows[0][key]
    check(`${c.name} duplicate ${list}.${key}`, doc)
    const doc2 = clone(c.doc); doc2.schedule[list].push(clone(doc2.schedule[list][0]))
    check(`${c.name} duplicate whole row ${list}`, doc2)
  }
  for (const nested of ['weekDays', 'exceptions']) {
    const doc = clone(c.doc); const cal = doc.schedule.calendars.find((x: any) => (x[nested] ?? []).length >= 2)
    if (cal) { cal[nested][1].ordinal = cal[nested][0].ordinal; check(`${c.name} duplicate ${nested}.ordinal`, doc) }
  }
  { const doc = clone(c.doc); const t = doc.schedule.tasks; if (t.length >= 2) { t[0].parentTaskUid = t[1].uid; t[1].parentTaskUid = t[0].uid; check(`${c.name} task parent cycle`, doc) } }
  { const doc = clone(c.doc); const t = doc.schedule.tasks; if (t.length >= 1) { t[0].parentTaskUid = t[0].uid; check(`${c.name} task self parent`, doc) } }
  { const doc = clone(c.doc); const g = doc.schedule.taskGroups; if (g.length >= 2) { g[0].parentId = g[1].id; g[1].parentId = g[0].id; check(`${c.name} group parent cycle`, doc) } }
  { const doc = clone(c.doc); const g = doc.schedule.taskGroups; if (g.length >= 1) { g[0].parentId = g[0].id; check(`${c.name} group self parent`, doc) } }
  for (const calendarUid of new Set([-1, c.doc.schedule.project.calendarUid, null])) {
    const doc = clone(c.doc)
    for (const task of doc.schedule.tasks) task.calendarUid = calendarUid
    check(`${c.name} task calendarUid ${calendarUid}`, doc)
  }
  { const doc = clone(c.doc); doc.schedule.project.calendarUid = -1; check(`${c.name} project calendarUid -1`, doc) }
  { const doc = clone(c.doc); doc.schedule.project.calendarUid = null; check(`${c.name} project calendarUid null`, doc) }
  { const doc = clone(c.doc); (doc.schedule.resources ?? []).forEach((r: any) => { r.calendarUid = -1 }); check(`${c.name} resource calendarUid -1`, doc) }
  { const doc = clone(c.doc); doc.schedule.taskGroupMembers = doc.schedule.taskGroupMembers.slice(1); check(`${c.name} task without member`, doc) }
  { const doc = clone(c.doc); doc.schedule.taskVisuals = doc.schedule.taskVisuals.slice(1); check(`${c.name} task without visual`, doc) }
  { const doc = clone(c.doc); doc.schedule.calendars = []; check(`${c.name} no calendar`, doc) }
  { const doc = clone(c.doc); doc.schedule.taskGroups = []; doc.schedule.taskGroupMembers = []; check(`${c.name} no group`, doc) }
  { const doc = clone(c.doc); doc.documentSettings.pinnedTaskGroupIds = ['9f9f9f9f-9f9f-4f9f-8f9f-9f9f9f9f9f9f']; check(`${c.name} pinned missing group`, doc) }
  { const doc = clone(c.doc); doc.documentSettings.scrollTaskGroupId = '9f9f9f9f-9f9f-4f9f-8f9f-9f9f9f9f9f9f'; check(`${c.name} scroll missing group`, doc) }
}

// ---- targeted: the ways a date-time can be written
const dateKeys = new Set(['start', 'finish', 'stop', 'resume', 'actualStart', 'actualFinish', 'deadline', 'creationDate', 'startDate', 'statusDate', 'fromDate', 'toDate', 'anchorDate', 'fitSpanStart', 'fitSpanFinish', 'scrollDate'])
const spellings = (v: string) => [v.slice(0, 10), v.slice(0, 16), v.slice(0, 10) + ' ' + v.slice(11, 19), v.slice(0, 19) + '.000Z', v.slice(0, 19) + '+09:00', v.slice(0, 19) + 'Z', ' ' + v.slice(0, 19), v.slice(0, 19).replace('T', 't')]
for (const c of corpus) {
  const seenKey = new Set<string>()
  for (const l of leaves(c.doc)) {
    const key = String(l.path[l.path.length - 1])
    if (!dateKeys.has(key) || typeof l.value !== 'string' || l.value.length < 19) continue
    const where = l.path.filter((p) => typeof p === 'string').join('/')
    if (seenKey.has(where)) continue
    seenKey.add(where)
    for (const v of spellings(l.value)) {
      const doc = clone(c.doc); let at = doc; for (const p of l.path.slice(0, -1)) at = at[p]; at[key] = v
      check(`${c.name} ${l.path.join('/')} = ${v}`, doc)
    }
  }
}

// ---- random mutations
let seed = Number(args.seed)
const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff }
const pick = <T,>(xs: T[]): T => xs[Math.floor(rnd() * xs.length)]!
function leaves(x: any, path: (string | number)[] = [], out: { path: (string | number)[]; value: any }[] = []) {
  if (x !== null && typeof x === 'object') { for (const [k, v] of Object.entries(x)) leaves(v, [...path, Array.isArray(x) ? Number(k) : k], out); if (Array.isArray(x) || Object.keys(x).length === 0) out.push({ path, value: x }) }
  else out.push({ path, value: x })
  return out
}
const valuesByKey = new Map<string, any[]>()
for (const c of corpus) for (const l of leaves({ schedule: c.doc.schedule, documentSettings: c.doc.documentSettings, documentStamp: c.doc.documentStamp, changeLog: c.doc.changeLog })) { const k = String(l.path[l.path.length - 1]); if (typeof k === 'string' && isNaN(Number(k))) { const a = valuesByKey.get(k) ?? []; if (a.length < 40) a.push(l.value); valuesByKey.set(k, a) } }
const edges = ['2026-12-01T08:00', ' 2026-12-01 08:00 ', '2026-12-01T08:00:00+0900', 'auto', 'none', -65535, null, 0, -1, 1, 2147483647, 2147483648, 0.5, 1e9, '', 'x'.repeat(600), true, false, '2026-02-30T00:00:00', '1900-01-01T00:00:00', '2999-12-31T23:59:00', '2026-12-01', '2026-12-01T00:00:00Z', [], {}]
const N = Number(args.n)
for (let i = 0; i < N; i++) {
  const c = pick(corpus); const doc = clone(c.doc); const labels: string[] = []
  const times = 1 + Math.floor(rnd() * 3)
  for (let m = 0; m < times; m++) {
  const all = leaves({ schedule: doc.schedule, documentSettings: doc.documentSettings, documentStamp: doc.documentStamp, changeLog: doc.changeLog })
  const l = pick(all); const path = l.path
  if (path.length < 2) continue
  const key = String(path[path.length - 1])
  const mode = rnd()
  const pool = valuesByKey.get(key) ?? []
  const value = mode < 0.45 && pool.length ? pick(pool) : mode < 0.85 ? pick(edges) : undefined
  let at = doc; for (const p of path.slice(0, -1)) at = at[p]
  if (value === undefined) { if (Array.isArray(at)) at.splice(Number(key), 1); else delete at[key] } else at[key] = clone(value)
  labels.push(`${path.join('/')} = ${JSON.stringify(value)?.slice(0, 40)}`)
  }
  check(`${c.name} ${labels.join(' & ')}`, doc)
}
// ---- targeted: every pair of dates around a midnight, on each pair of columns, for a task and a milestone
const midnightDates = ['2026-12-03', '2026-12-03T00:00:00', '2026-12-03T08:00:00', '2026-12-03T18:00:00', '2026-12-04', '2026-12-04T00:00:00']
const smallest = [...corpus].filter((c) => c.doc.schedule.tasks.length > 0).sort((a, b) => JSON.stringify(a.doc).length - JSON.stringify(b.doc).length)[0]!
for (const milestone of [false, true]) for (const defaultFinishTime of [null, '00:00:00']) for (const clock of [false, true]) for (const from of midnightDates) for (const to of midnightDates) {
  for (const [start, end] of [['start', 'finish'], ['actualStart', 'stop'], ['actualStart', 'actualFinish']] as const) {
    const doc = clone(smallest.doc)
    const task = doc.schedule.tasks[0]
    Object.assign(task, { milestone, start: '2026-12-01', finish: milestone ? '2026-12-01' : '2026-12-10', actualStart: null, stop: null, actualFinish: null, resume: null, resumeValid: null, fadeInDays: null, fadeOutDays: null, [start]: from, [end]: to })
    doc.schedule.taskVisuals.find((v: any) => v.taskUid === task.uid).shapeKind = null
    doc.schedule.project.defaultFinishTime = defaultFinishTime
    if (clock) for (const day of doc.schedule.calendars.flatMap((c: any) => c.weekDays)) Object.assign(day, { dayWorking: true, workingTimes: [{ ordinal: 0, fromTime: '00:00:00', toTime: '00:00:00' }] })
    check(`${start} ${from} ${end} ${to}, milestone ${milestone}, finish time ${defaultFinishTime}, around the clock ${clock}`, doc)
  }
}
// ---- targeted: each table T-220 row broken once (a probe the alpha GRS refuses is fine: it is not converted)
const U = (n: number) => `${String(n).padStart(8, '0')}-0000-4000-8000-000000000000`
const withBox = (d: any) => { const g = d.schedule.taskGroups; d.schedule.highlightBoxes = [{ id: U(900), start: '2026-11-01T00:00:00', finish: '2026-11-05T00:00:00', topTaskGroupId: g[0].id, bottomTaskGroupId: g[g.length - 1].id, strokeColor: null, cornerRadiusPx: null, strokeWidthPx: null, fillColor: null, fillTransparencyPercent: null }]; return d.schedule.highlightBoxes[0] }
const withOrigin = (d: any) => { d.schedule.project.importSequence = 1; d.schedule.taskOrigins = [{ taskUid: d.schedule.tasks[0].uid, sourceProjectId: null, sourceUid: 5, lastSeenImportSequence: 1, importSessionId: U(901) }]; return d.schedule.taskOrigins[0] }
type P = [string, string, (d: any) => void]
const probes: P[] = [
  ['IV-5', 'plan', (d) => { let parent = null; for (let i = 1; i <= 7; i++) { d.schedule.taskGroups.push({ id: U(i), parentId: parent, name: `deep ${i}`, derivedFromTaskUid: null, order: 99, treeState: 'auto', editPermission: null, color: null, minHeightPx: null }); parent = U(i) } d.schedule.taskGroupMembers[0].taskGroupId = U(7) }],
  ['IV-9 task', 'plan', (d) => { d.schedule.taskVisuals[0].fillColor = 'transparent'; d.schedule.taskVisuals[0].strokeColor = 'transparent' }],
  ['IV-9 box', 'plan', (d) => { const b = withBox(d); b.fillColor = 'transparent'; b.strokeColor = 'transparent' }],
  ['IV-10', 'plan', (d) => { const t = d.schedule.tasks.find((t: any) => t.start && t.finish && t.start < t.finish); [t.start, t.finish] = [t.finish, t.start] }],
  ['IV-11', 'plan', (d) => { const t = d.schedule.tasks.find((t: any) => t.finish); t.finish = null; t.fadeInDays = 1 }],
  ['IV-12', 'plan', (d) => { const t = d.schedule.tasks.find((t: any) => t.start && t.finish); t.fadeInDays = 9999 }],
  ['IV-14 early', 'plan', (d) => { d.schedule.tasks[0].start = '1900-01-01T08:00:00' }],
  ['IV-14 late', 'plan', (d) => { d.schedule.tasks[0].finish = '2200-01-01T08:00:00' }],
  ['IV-14 deadline', 'plan', (d) => { d.schedule.tasks[0].deadline = '1900-01-01T08:00:00' }],
  ['IV-14 exception', 'plan', (d) => { const c = d.schedule.calendars[0]; c.exceptions.push({ ...(c.exceptions[0] ?? {}), ordinal: 999, fromDate: '1900-01-01T00:00:00', toDate: '1900-01-02T23:59:00', name: 'x', dayWorking: false, recurrenceKind: null, workingTimes: [], carry: {}, carryElements: [] }) }],
  ['IV-14 baseline', 'plan', (d) => { if (!d.schedule.baselineTasks[0]) throw 'nob'; d.schedule.baselineTasks[0].start = '1900-01-01T08:00:00' }],
  ['IV-14 box', 'plan', (d) => { withBox(d).start = '1900-01-01T00:00:00' }],
  ['IV-14 comment anchor', 'plan', (d) => { const c = d.schedule.commentBoxes[0]; if (!c) throw 'noc'; c.anchorDate = '1900-01-01T00:00:00'; c.anchorTaskUid = null; c.anchorHighlightBoxId = null }],
  ['IV-14 project start', 'plan', (d) => { d.schedule.project.startDate = '1900-01-01T00:00:00' }],
  ['IV-14 status', 'plan', (d) => { d.schedule.project.statusDate = '1900-01-01T00:00:00' }],
  ['IV-15', 'plan', (d) => { const o = withOrigin(d); o.lastSeenImportSequence = 999 }],
  ['IV-16 pinned 6', 'plan', (d) => { d.documentSettings.pinnedTaskGroupIds = d.schedule.taskGroups.slice(0, 6).map((g: any) => g.id) }],
  ['IV-16 zoomY big', 'plan', (d) => { d.documentSettings.zoomY = 1000 }],
  ['IV-17', 'plan', (d) => { for (const c of d.schedule.calendars) for (const w of c.weekDays) w.dayWorking = false }],
  ['IV-17 project cal only', 'plan', (d) => { const c = d.schedule.calendars.find((c: any) => c.uid === d.schedule.project.calendarUid) ?? d.schedule.calendars[0]; for (const w of c.weekDays) w.dayWorking = false }],
  ['IV-19 reversed', 'plan', (d) => { const b = withBox(d); [b.start, b.finish] = [b.finish, b.start] }],
  ['IV-19 top below', 'plan', (d) => { const b = withBox(d); const g = d.schedule.taskGroups; b.topTaskGroupId = g[g.length - 1].id; b.bottomTaskGroupId = g[0].id }],
  ['IV-21', 'plan', (d) => { const t = d.schedule.tasks[0]; t.actualStart = '2026-12-10T08:00:00'; t.actualFinish = '2026-12-01T17:00:00'; t.percentComplete = 100 }],
  ['IV-22 shape milestone on task', 'plan', (d) => { const v = d.schedule.taskVisuals.find((v: any) => !d.schedule.tasks.find((t: any) => t.uid === v.taskUid).milestone); v.shapeKind = 'milestone' }],
  ['IV-22 milestone with bar shape', 'plan', (d) => { const t = d.schedule.tasks.find((t: any) => t.milestone); if (!t) throw 'nom'; d.schedule.taskVisuals.find((v: any) => v.taskUid === t.uid).shapeKind = 'rectangle' }],
  ['IV-24 overlap', 'plan', (d) => { const w = d.schedule.calendars[0].weekDays.find((w: any) => w.dayWorking); w.workingTimes = [{ fromTime: '08:00:00', toTime: '12:00:00', ordinal: 0}, { fromTime: '11:00:00', toTime: '17:00:00', ordinal: 1}] }],
  ['IV-24 reversed', 'plan', (d) => { const w = d.schedule.calendars[0].weekDays.find((w: any) => w.dayWorking); w.workingTimes = [{ fromTime: '17:00:00', toTime: '08:00:00', ordinal: 0}] }],
  ['IV-24 six spans', 'plan', (d) => { const w = d.schedule.calendars[0].weekDays.find((w: any) => w.dayWorking); w.workingTimes = [0, 1, 2, 3, 4, 5].map((i) => ({ fromTime: `${String(8 + i).padStart(2, '0')}:00:00`, toTime: `${String(8 + i).padStart(2, '0')}:30:00`, ordinal: i})) }],
  ['box sanity', 'plan', (d) => { withBox(d) }],
  ['origin sanity', 'plan', (d) => { withOrigin(d) }],
  ['IV-4', 'plan', (d) => { const t = d.schedule.tasks; t[0].parentTaskUid = t[1].uid; t[1].parentTaskUid = t[0].uid }],
  ['RS-80 deep wbs', 'plan', (d) => { const t = d.schedule.tasks; for (let i = 1; i < 30 && i < t.length; i++) t[i].parentTaskUid = t[i - 1].uid }],
]
for (const [row, base, mutate] of probes) {
  const doc = structuredClone(byName(base === 'plan' ? 'plan/gr-scheduler-plan.json' : base))
  mutate(doc)
  check(`plan probe ${row}`, doc)
}

console.log(`tried ${tried}, the alpha GRS opened ${alphaOk}`)
for (const [k, v] of [...failures].sort((a, b) => b[1].count - a[1].count)) console.log(`${String(v.count).padStart(5)}  ${k}\n        e.g. ${v.example.slice(0, 400)}`)
console.log(failures.size === 0 ? 'passed: every file the alpha GRS opened opens in the beta GRS after conversion' : `failed: ${failures.size} kinds of failure`)
process.exit(failures.size === 0 ? 0 : 1)
