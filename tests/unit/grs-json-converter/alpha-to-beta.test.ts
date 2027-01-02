// File: alpha-to-beta.test: the alpha-to-beta GRS JSON converter, checked against the frozen beta schema.

import { execFileSync } from 'node:child_process'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { Ajv2020 } from 'ajv/dist/2020.js'
import { describe, expect, it } from 'vitest'

import { createHash } from 'node:crypto'

import { documentFromJson } from '../../../src/adapter/document-codec/json-codec'
import startupTemplateManifest from '../../../src/framework/single-html-shell/startup-template-manifest.json'
import { ALPHA_SCHEMA_VERSION, convertAlphaToBeta } from '../../../tools/grs-json-converter/alpha-to-beta.mjs'
import { convertEarlyBetaToSemver } from '../../../tools/grs-json-converter/early-beta-to-semver.mjs'
import { convertSemver1ToSemver2 } from '../../../tools/grs-json-converter/semver-1-to-2.mjs'
import { afterJcs4, betaOpenRefusals } from './beta-opens'

type Obj = Record<string, any>

// Why: JCR-32 counts one slope day as 1440 elapsed minutes, nights and holidays included.
const MINUTES_PER_SLOPE_DAY = 1440
// Why: JCR-33 on the plan 2026-12-01T08:00 to 12-04T17:00 (3 days and 9 hours) with slopes of 2 and 5 days: the start slope is kept, the finish slope gets the rest.
const CUT_SLOPES_OF_IV_12_CASE: [number, number] = [2 * MINUTES_PER_SLOPE_DAY, 3 * MINUTES_PER_SLOPE_DAY + 9 * 60 - 2 * MINUTES_PER_SLOPE_DAY]

const ROOT = process.cwd()
const read = (path: string): any => JSON.parse(readFileSync(join(ROOT, path), 'utf8'))

const betaSchema = read('studies/76-grs-json-beta-shape/terms/grs-json-beta.schema.json')
const alphaSchema = read('tools/grs-json-converter/alpha-grs-document.schema.json')
const ajv = new Ajv2020({ allErrors: true, strict: false, logger: false })
const validateBeta = ajv.compile(betaSchema)

const generatedChanges: Obj[] = read('docs/spec/_source/grs-document.schema.json')['x-grsChanges'] ?? []
// Why: JCS-1 writes the early beta (JCV-2): the one ledger row in the instant form; JCS-2 then writes JCV-3 (CR-906), JCS-3 JCV-4 (CR-943).
const instantRows = generatedChanges.filter((row: Obj) => typeof row.grsJsonVersion === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/.test(row.grsJsonVersion))
const BETA_VERSION: string | undefined = instantRows.length === 1 ? instantRows[0]?.grsJsonVersion : undefined
const SEMVER_VERSION: string | undefined = generatedChanges.find((row: Obj) => typeof row.grsJsonVersion === 'string' && /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.test(row.grsJsonVersion))?.grsJsonVersion
const NEWEST_VERSION: string | undefined = generatedChanges.find((row: Obj) => typeof row.grsJsonVersion === 'string' && /^2\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.test(row.grsJsonVersion))?.grsJsonVersion
// Why: the other tests run while the row is missing; the version tests below fail then.
const conversionVersion = BETA_VERSION ?? '1970-01-01T00:00:00Z'
const convertWith = (alpha: unknown) => convertAlphaToBeta(alpha, conversionVersion)
const MISSING_ROW = 'docs/spec/_source/grs-document.schema.json has no x-grsChanges row: the CR-851 row must land (grs-json-changes.json, npm run gen:schema) before the converter has a beta schemaVersionUtc'

const errorsOf = (beta: unknown): string[] => {
  if (validateBeta(beta)) return []
  return (validateBeta.errors ?? []).slice(0, 10).map((e) => `${e.instancePath || '/'} ${e.message ?? ''} ${JSON.stringify(e.params)}`)
}

const resolve = (node: Obj): Obj => {
  let out = node
  while (typeof out.$ref === 'string') {
    out = out.$ref.replace(/^#\//, '').split('/').reduce((at: Obj, key: string) => at[key], betaSchema)
  }
  return out
}
const propertyOrderOf = (node: Obj): Obj | undefined => {
  const resolved = resolve(node)
  if (resolved.properties) return resolved.properties
  for (const part of resolved.allOf ?? []) {
    const found = propertyOrderOf(part)
    if (found) return found
  }
  return undefined
}
const orderBreaks = (value: unknown, node: Obj, path: string): string[] => {
  const resolved = resolve(node)
  if (Array.isArray(value)) {
    const items = resolved.items ?? resolve((resolved.allOf ?? [])[0] ?? {}).items
    return items ? value.flatMap((one, i) => orderBreaks(one, items, `${path}/${i}`)) : []
  }
  if (typeof value !== 'object' || value === null) return []
  const properties = propertyOrderOf(node)
  if (!properties) return []
  const order = Object.keys(properties)
  const keys = Object.keys(value)
  const ranks = keys.map((key) => order.indexOf(key))
  const out: string[] = []
  if (ranks.some((rank, i) => rank < 0 || (i > 0 && rank < (ranks[i - 1] ?? -1)))) out.push(`${path}: ${keys.join(',')}`)
  for (const key of keys) if (properties[key]) out.push(...orderBreaks((value as Obj)[key], properties[key], `${path}/${key}`))
  return out
}

const convert = (alpha: unknown): { beta: Obj; notes: string[] } => {
  const result = convertWith(alpha)
  if (!result.ok) throw new Error(`refused: ${result.message}`)
  expect(errorsOf(result.beta)).toEqual([])
  expect(orderBreaks(result.beta, betaSchema, '')).toEqual([])
  // Why: DFC-4029; the schema alone let through files that the beta GRS refuses, so every output must also open.
  expect(betaOpenRefusals(afterJcs4(newestOf(result.beta).doc))).toEqual([])
  return { beta: result.beta as Obj, notes: result.notes }
}

const semverOf = (earlyBeta: unknown): Obj => {
  const done = convertEarlyBetaToSemver(earlyBeta, conversionVersion, SEMVER_VERSION ?? '1.0.0')
  if (!done.ok) throw new Error(`JCS-2 refused: ${done.message}`)
  expect(done.notes).toEqual([])
  return done.doc as Obj
}

const newestOf = (earlyBeta: unknown): { doc: Obj; notes: string[] } => {
  const done = convertSemver1ToSemver2(semverOf(earlyBeta), NEWEST_VERSION ?? '2.0.0')
  if (!done.ok) throw new Error(`JCS-3 refused: ${done.message}`)
  return { doc: done.doc as Obj, notes: done.notes }
}


const G1 = '11111111-1111-4111-8111-111111111111'
const G2 = '22222222-2222-4222-8222-222222222222'
const G3 = '33333333-3333-4333-8333-333333333333'
const G4 = '44444444-4444-4444-8444-444444444444'

const alphaTask = (uid: number, more: Obj = {}): Obj => ({
  uid, parentTaskUid: null, wbsOrder: uid, name: `Task ${uid}`, start: '2026-12-01T08:00:00', finish: '2026-12-02T17:00:00',
  milestone: false, deadline: null, notes: null, calendarUid: null, actualStart: null, stop: null, actualFinish: null,
  resume: null, resumeValid: null, percentComplete: 0, fadeInDays: null, fadeOutDays: null, dependencies: [],
  carry: {}, carryElements: [], ...more,
})
const alphaGroup = (id: string, more: Obj = {}): Obj => ({
  id, parentId: null, name: `Group ${id.slice(0, 1)}`, derivedFromTaskUid: null, order: 0, treeState: 'auto',
  editPermission: null, color: null, minHeightPx: null, ...more,
})
const visual = (taskUid: number, more: Obj = {}): Obj => ({
  taskUid, shapeKind: null, milestoneGlyph: null, fillColor: null, strokeColor: null, strokeWidthPx: null, ...more,
})

const alphaEmptyDocument = (): Obj => ({
  $schema: 'https://goodrelax.github.io/gr-scheduler/spec/_source/grs-document.schema.json',
  schemaVersion: '2026-10-19T00:35:37Z',
  schedule: {
    project: {
      id: null, name: null, title: null, subject: null, category: null, company: null, manager: null, author: null,
      creationDate: null, revision: null, startDate: null, statusDate: null, minutesPerDay: null, minutesPerWeek: null,
      daysPerMonth: null, weekStartDay: 1, calendarUid: 1, defaultStartTime: null, defaultFinishTime: null, themeHue: 214,
      parentTaskProgressToleranceDays: 1, uidHighWaterMark: 0, importSequence: 0, outlineBase: 1, carry: {},
      carryElements: [], sourceFormat: 'grs', scheduleDataTimeZone: 'UTC+00:00',
    },
    calendars: [
      {
        uid: 1, name: 'Standard', isBaseCalendar: true, baseCalendarUid: null, ordinal: 0, carry: {}, carryElements: [],
        weekDays: [0, 1, 2, 3, 4, 5, 6].map((ordinal) => ({
          ordinal, dayType: ordinal + 1, dayWorking: ordinal >= 1 && ordinal <= 5, workingTimes: [], carry: {}, carryElements: [],
        })),
        exceptions: [],
      },
    ],
    tasks: [], resources: [], assignments: [], taskGroups: [], taskGroupMembers: [], taskVisuals: [], commentBoxes: [],
    highlightBoxes: [], taskOrigins: [], baselineTasks: [],
  },
  documentSettings: {
    displayScale: 100, displayTimeZones: [], fitSpanFinish: null, fitSpanStart: null, fontSizeStep: 'M',
    isActualVisible: true, isAssigneeVisible: false, isBaselineVisible: false, isDateGridLinesVisible: false,
    isDependencyVisible: true, isFitSpanFixed: false, isGroupGridLinesVisible: true, isPercentCompleteVisible: false,
    isPlanDatesVisible: false, isPlanVisible: true, isProgressLineVisible: false, isProgressMarkerVisible: true,
    isTaskGroupPanelWidthFixed: false, isThemeMonochrome: false, isTimeOfDayVisible: false, levelZeroTreeState: 'auto',
    pinnedTaskGroupIds: [], rulerFontSizePx: 21, rulerHeightPx: 69, scrollDate: null, scrollDateFraction: 0,
    scrollTaskGroupFraction: 0, scrollTaskGroupId: null, stackDirection: 'up',
    tableViews: {
      delayDiagnosticsReport: { columnFilters: [], isScheduleFilterApplied: false, shownTaskUids: [], sort: null },
      resourceList: { columnFilters: [], isScheduleFilterApplied: false, isUnassignedShown: false, shownResourceUids: [], sort: null },
      searchPanel: { columnFilters: [], isScheduleFilterApplied: false, shownTaskUids: [], sort: null },
    },
    taskGroupPanelWidthPx: 300, viewTimeZone: null, zoomX: 1, zoomY: 1,
  },
  documentStamp: { scheduleUpdatedAt: '2026-08-20T00:00:00Z', lastEditedBy: 'template', settingsUpdatedAt: '2026-08-20T00:00:00Z', fileSavedAt: null },
  changeLog: [],
})

const baseDocument = (): Obj => {
  const doc = alphaEmptyDocument()
  doc.schedule.taskGroups = [alphaGroup(G1)]
  doc.schedule.tasks = [alphaTask(1)]
  doc.schedule.taskGroupMembers = [{ taskUid: 1, taskGroupId: G1 }]
  doc.schedule.taskVisuals = [visual(1)]
  return doc
}

const groupById = (beta: Obj, id: string): Obj => beta.scheduleData.taskGroups.find((g: Obj) => g.id === id)


const EMPTY_DOCUMENT = 'src/framework/single-html-shell/empty-document.json'

// Spec: T-220, RS-91
describe('every alpha file the repository holds converts to a valid beta document', () => {
  const files = [
    // Why: the server-sync demo now ships beta samples; the alpha originals stay here as the corpus.
    ...readdirSync(join(ROOT, 'tests/fixtures/alpha')).filter((f) => f.endsWith('.json')).map((f) => `tests/fixtures/alpha/${f}`),
    EMPTY_DOCUMENT,
  ]
  it.each(files)('%s', (file) => {
    const alpha = file === EMPTY_DOCUMENT ? alphaEmptyDocument() : read(file)
    const { beta } = convert(alpha)
    expect(beta.scheduleData.tasks?.length ?? 0).toBe(alpha.schedule.tasks.length)
    // Why: DFC-4029; a document without a task group gets one (IV-20).
    expect(beta.scheduleData.taskGroups?.length ?? 0).toBe(Math.max(1, alpha.schedule.taskGroups.length))
    expect(beta.changeLogEntries?.length ?? 0).toBe(alpha.changeLog.length)
    expect(JSON.stringify(beta)).not.toMatch(/:null[,}\]]/)
  })
})

describe('refusals', () => {
  it('refuses a value that is not an object', () => {
    for (const value of [null, 3, 'x', [1]]) {
      expect(convertWith(value)).toMatchObject({ ok: false, reason: 'notAnObject' })
    }
  })
  it('refuses a missing or wrong schemaVersion, and a beta document, in plain English', () => {
    const missing = convertWith({ schedule: {} })
    expect(missing).toMatchObject({ ok: false, reason: 'notAlphaDocument' })
    expect((missing as { message: string }).message).toContain('no schemaVersion')
    const wrong = convertWith({ ...baseDocument(), schemaVersion: '2026-01-01T00:00:00Z' })
    expect((wrong as { message: string }).message).toContain(ALPHA_SCHEMA_VERSION)
    const early = convertWith({ schemaVersionUtc: '2026-11-29T06:07:34Z', scheduleData: {} })
    expect(early).toMatchObject({ ok: false, reason: 'notAlphaDocument' })
    expect((early as { message: string }).message).toBe('The file is not an alpha GRS JSON document: the file has schemaVersionUtc.')
  })
  it('refuses to run without a beta schemaVersionUtc (the module holds no copy of it)', () => {
    expect(() => convertAlphaToBeta(baseDocument(), undefined as unknown as string)).toThrow(TypeError)
    expect(() => convertAlphaToBeta(baseDocument(), '2026-11-25')).toThrow(TypeError)
  })
})

describe('versions and the mapping table', () => {
  it('writes as schemaVersionUtc the one x-grsChanges row in the UTC instant form (CR-905 1.3)', () => {
    expect(BETA_VERSION ?? '', MISSING_ROW).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/)
    expect(convert(baseDocument()).beta.schemaVersionUtc).toBe(BETA_VERSION)
    expect(alphaSchema.properties.schemaVersion.const).toBe(ALPHA_SCHEMA_VERSION)
  })
  // Why: CR-906; the running GRS refuses the early beta (RS-91) and opens what JCS-2 writes from the same document.
  it('JCR-29 / JCR-32: the running GRS refuses the JCS-1 and JCS-2 outputs with RS-91 and opens the JCS-3 output after JCS-4 as a known version', () => {
    const early = convert(baseDocument()).beta
    const reading = documentFromJson(JSON.stringify(early), startupTemplateManifest.grsJsonVersion)
    expect(reading.ok).toBe(false)
    if (!reading.ok) expect(reading.reason).toBe('RS-91')
    const semver = semverOf(early)
    expect(semver.grsJsonVersion).toBe(SEMVER_VERSION)
    const older = documentFromJson(JSON.stringify(semver), startupTemplateManifest.grsJsonVersion)
    expect(older.ok).toBe(false)
    if (!older.ok) expect(older.reason).toBe('RS-91')
    const newest = newestOf(early).doc
    expect(newest.grsJsonVersion).toBe(NEWEST_VERSION)
    const opened = documentFromJson(JSON.stringify(afterJcs4(newest)), startupTemplateManifest.grsJsonVersion)
    expect(opened.ok).toBe(true)
    if (opened.ok) expect(opened.formatVersion).toBe('known')
  })
  it('JCR-3 / JCR-21: grs-json-versions.json and the converter page carry that same version', () => {
    expect(BETA_VERSION, MISSING_ROW).toBeDefined()
    const versions = readFileSync(join(ROOT, 'tools/grs-json-converter/grs-json-versions.json'), 'utf8')
    expect(versions).toContain(JSON.stringify(BETA_VERSION))
    const page = readFileSync(join(ROOT, 'docs/grs-json-converter/index.html'), 'utf8')
    expect(page).toContain(JSON.stringify(BETA_VERSION))
  })
  it('MAPPING.md has one row for every key of the alpha schema', () => {
    const out = execFileSync('python', [join(ROOT, 'tools/grs-json-converter/check_mapping.py')], { encoding: 'utf8' })
    expect(out).toContain('alpha schema keys: 236; mapping rows: 236')
  })
  it('JCR-21: the converter page and grs-json-versions.json are not stale (build_converter_page.py --check exits 0)', () => {
    expect(() => execFileSync('python', [join(ROOT, 'tools/grs-json-converter/build_converter_page.py'), '--check'], { encoding: 'utf8' })).not.toThrow()
  })
})

describe('scale names (JDG-3277, JDG-3292, JDG-3293)', () => {
  it('dayWidthPx is 3.75 x zoomX, the panel width is x 0.625 rounded, the ratio is the display scale / 100', () => {
    const doc = baseDocument()
    Object.assign(doc.documentSettings, { zoomX: 2, zoomY: 1.5, taskGroupPanelWidthPx: 300, displayScale: 67, fontSizeStep: 'L', stackDirection: 'down' })
    const settings = convert(doc).beta.documentSettings
    expect(settings.dayWidthPx).toBe(7.5)
    expect(settings.verticalZoom).toEqual({ ratio: 1.5 })
    expect(settings.taskGroupPanelWidthPx).toBe(188)
    expect(settings.displayScaleRatio).toBe(0.67)
    expect(settings.fontSizePreset).toBe('large')
    expect(settings.taskPlacementDirection).toBe('topToBottom')
  })
  it('a vertical zoom below 1 becomes ratio 1 with no depth, and says so', () => {
    const doc = baseDocument()
    doc.documentSettings.zoomY = 0.5
    const { beta, notes } = convert(doc)
    expect(beta.documentSettings.verticalZoom).toEqual({ ratio: 1 })
    expect(notes.join('\n')).toContain('vertical zoom below 1')
  })
})

describe('treeState -> showMode (study 83 README item 3)', () => {
  const tree = (rootState: string, states: Record<string, string>): Obj => {
    const doc = baseDocument()
    doc.documentSettings.levelZeroTreeState = rootState
    doc.schedule.taskGroups = [
      alphaGroup(G1, { treeState: states.G1 ?? 'auto' }),
      alphaGroup(G2, { parentId: G1, order: 0, treeState: states.G2 ?? 'auto' }),
      alphaGroup(G3, { parentId: G1, order: 1, treeState: states.G3 ?? 'auto' }),
      alphaGroup(G4, { parentId: G2, order: 0, treeState: states.G4 ?? 'auto' }),
    ]
    return convert(doc).beta
  }
  it('collapsed hands hiddenUntilZoomIn to each child; the group itself keeps automatic', () => {
    const beta = tree('auto', { G1: 'collapsed' })
    expect(groupById(beta, G1).showMode).toBeUndefined()
    expect(groupById(beta, G2).showMode).toBe('hiddenUntilZoomIn')
    expect(groupById(beta, G3).showMode).toBe('hiddenUntilZoomIn')
    expect(groupById(beta, G4).showMode).toBeUndefined()
  })
  it('expanded and temporarilyExpanded hand shown to each child', () => {
    expect(groupById(tree('auto', { G2: 'expanded' }), G4).showMode).toBe('shown')
    expect(groupById(tree('auto', { G1: 'temporarilyExpanded' }), G3).showMode).toBe('shown')
  })
  it('auto writes nothing, and hidden wins over the value the parent hands down', () => {
    const beta = tree('auto', { G1: 'expanded', G3: 'hidden' })
    expect(groupById(beta, G2).showMode).toBe('shown')
    expect(groupById(beta, G3).showMode).toBe('hidden')
    expect(beta.scheduleData.taskGroups.map((g: Obj) => g.id)).toEqual([G1, G2, G4, G3])
  })
  it('a collapsed level 0 gives every top-level group hiddenUntilZoomIn (alpha drew no group)', () => {
    const beta = tree('collapsed', {})
    expect(groupById(beta, G1).showMode).toBe('hiddenUntilZoomIn')
    expect(groupById(beta, G2).showMode).toBeUndefined()
    expect(beta.documentSettings.verticalZoom.automaticallyShownDepth).toBeUndefined()
  })
})

describe('colors (JDG-3260, JDG-3265, JDG-3278, JDG-3310)', () => {
  it('a one-sided custom color writes only the chosen side, in lower case and without the calculated mark', () => {
    const doc = baseDocument()
    doc.schedule.taskVisuals = [visual(1, { fillColor: '#C0504D/', strokeColor: '/#B2423F', strokeWidthPx: 3 })]
    const style = convert(doc).beta.scheduleData.tasks[0].grs.style
    expect(style.fill).toEqual({ color: { type: 'custom', light: { hexColor: '#c0504d' } }, opacityPercent: 100 })
    expect(style.stroke).toEqual({ color: { type: 'custom', dark: { hexColor: '#b2423f' } }, opacityPercent: 100, widthPx: 2 })
  })
  it('the task outline width is x 0.625 rounded, at least 1; null outline is the theme line', () => {
    const doc = baseDocument()
    doc.schedule.tasks = [alphaTask(1), alphaTask(2), alphaTask(3)]
    doc.schedule.taskGroupMembers = [1, 2, 3].map((taskUid) => ({ taskUid, taskGroupId: G1 }))
    doc.schedule.taskVisuals = [visual(1, { strokeWidthPx: 1 }), visual(2, { strokeWidthPx: 10 }), visual(3)]
    const widths = convert(doc).beta.scheduleData.tasks.map((t: Obj) => t.grs.style.stroke.widthPx)
    expect(widths).toEqual([1, 6, 1])
    const stroke = convert(doc).beta.scheduleData.tasks[2].grs.style.stroke
    expect(stroke.color).toEqual({ type: 'theme' })
  })
  it('palette names take the beta spelling; transparent means no fill on a task and opacity 0 on a box', () => {
    const doc = baseDocument()
    doc.schedule.taskVisuals = [visual(1, { fillColor: 'transparent', strokeColor: 'dimgray' })]
    doc.schedule.highlightBoxes = [{
      id: G4, start: '2026-12-01T00:00:00', finish: '2026-12-05T00:00:00', topTaskGroupId: G1, bottomTaskGroupId: G1,
      strokeColor: 'transparent', cornerRadiusPx: null, strokeWidthPx: null, fillColor: 'transparent', fillTransparencyPercent: null,
    }]
    const { beta } = convert(doc)
    const style = beta.scheduleData.tasks[0].grs.style
    expect(style.fill).toBeUndefined()
    expect(style.stroke.color).toEqual({ type: 'palette', name: 'dimGray' })
    const box = beta.scheduleData.highlightBoxes[0]
    // Why: DFC-4029; a box with neither a seen fill nor a frame breaks IV-9, so it gets the theme frame.
    expect(box.style).toEqual({ fill: { color: { type: 'theme' }, opacityPercent: 0 }, stroke: { color: { type: 'theme' }, opacityPercent: 100, widthPx: 1 } })
  })
  it('a task group without a color takes the theme band; transparent leaves it uncolored', () => {
    const doc = baseDocument()
    doc.schedule.taskGroups = [alphaGroup(G1), alphaGroup(G2, { order: 1, color: 'transparent' })]
    const { beta } = convert(doc)
    expect(groupById(beta, G1).style).toEqual({ color: { type: 'theme' } })
    expect(groupById(beta, G2).style).toBeUndefined()
  })
})

describe('days and date-times (JDG-3261, JDG-3275)', () => {
  it('a highlight box covers the day of its start through the day of its finish, as alpha drew it (REVIEW-1 F3)', () => {
    const doc = baseDocument()
    doc.schedule.highlightBoxes = [
      { id: G2, start: '2026-12-01T00:00:00', finish: '2026-12-05T00:00:00', topTaskGroupId: G1, bottomTaskGroupId: G1, strokeColor: null, cornerRadiusPx: 2, strokeWidthPx: 3, fillColor: 'red', fillTransparencyPercent: 25 },
      { id: G3, start: '2026-12-01T00:00:00', finish: '2026-12-04T23:59:00', topTaskGroupId: G1, bottomTaskGroupId: G1, strokeColor: null, cornerRadiusPx: null, strokeWidthPx: null, fillColor: null, fillTransparencyPercent: null },
    ]
    const [a, b] = convert(doc).beta.scheduleData.highlightBoxes
    expect([a.firstDay, a.lastDay, b.firstDay, b.lastDay]).toEqual(['2026-12-01', '2026-12-05', '2026-12-01', '2026-12-04'])
    expect(a.style).toEqual({
      cornerRadiusPx: 2,
      fill: { color: { type: 'palette', name: 'red' }, opacityPercent: 75 },
      stroke: { color: { type: 'theme' }, opacityPercent: 100, widthPx: 3 },
    })
    expect(b.style.fill.opacityPercent).toBe(50)
  })
  it('a fixed fit span becomes a day range; a date-time loses its fraction and zone, never shifted', () => {
    const doc = baseDocument()
    Object.assign(doc.documentSettings, { isFitSpanFixed: true, fitSpanStart: '2026-11-30T00:00:00', fitSpanFinish: '2026-12-11T23:59:00' })
    doc.schedule.tasks[0].start = '2026-12-01T08:00:30.250+09:00'
    const { beta } = convert(doc)
    expect(beta.documentSettings.fitDayRange).toEqual({ type: 'fixed', firstDay: '2026-11-30', lastDay: '2026-12-11' })
    expect(beta.scheduleData.tasks[0].start).toBe('2026-12-01T08:00:30')
  })
  it('a fixed scroll position needs its day and its task group; the fractions become percents', () => {
    const doc = baseDocument()
    Object.assign(doc.documentSettings, { scrollDate: '2026-12-01T00:00:00', scrollDateFraction: 0.25, scrollTaskGroupId: G1.toUpperCase(), scrollTaskGroupFraction: 0.5 })
    expect(convert(doc).beta.documentSettings.scrollPosition).toEqual({
      type: 'fixed', leftEdgeDay: '2026-12-01', leftEdgeDayOffsetPercent: 25, topEdgeTaskGroupId: G1, topEdgeTaskGroupOffsetPercent: 50,
    })
    doc.documentSettings.scrollTaskGroupId = null
    expect(convert(doc).beta.documentSettings.scrollPosition).toEqual({ type: 'automatic' })
  })
})

describe('passthrough (JDG-3606, JDG-3613, JDG-3748, JDG-3750, JDG-3802)', () => {
  it('carry and carryElements go to grs.passthrough; repeatable MSPDI elements are arrays, values stay strings', () => {
    const doc = baseDocument()
    doc.schedule.tasks[0].carry = { Priority: '500', Hyperlink: 'Page A' }
    doc.schedule.tasks[0].carryElements = [
      { ordinal: 40, name: 'ExtendedAttribute', fields: { FieldID: '188743731', Value: 'Alpha' }, children: [] },
      { ordinal: 41, name: 'Baseline', fields: { Number: '0' }, children: [] },
      { ordinal: 42, name: 'Custom', fields: { A: '1' }, children: [{ ordinal: 0, name: 'Inner', fields: { B: '2' }, children: [] }] },
    ]
    const task = convert(doc).beta.scheduleData.tasks[0]
    expect(task.hyperlink).toBe('Page A')
    expect(task.grs.passthrough).toEqual({
      Priority: '500',
      ExtendedAttribute: [{ FieldID: '188743731', Value: 'Alpha' }],
      Baseline: [{ Number: '0' }],
      Custom: { A: '1', Inner: { B: '2' } },
    })
  })
  it('a list element carried on the project becomes a passthrough list element after the entity it followed', () => {
    const doc = baseDocument()
    doc.schedule.tasks = [alphaTask(1), alphaTask(2)]
    doc.schedule.taskGroupMembers = [1, 2].map((taskUid) => ({ taskUid, taskGroupId: G1 }))
    doc.schedule.taskVisuals = [visual(1), visual(2)]
    doc.schedule.project.carryElements = [
      { ordinal: 0, name: 'Task', fields: { UID: '0', Name: 'Summary' }, children: [] },
      { ordinal: 2, name: 'Task', fields: { UID: '9', IsNull: '1' }, children: [] },
      { ordinal: 5, name: 'ExtendedAttributes', fields: {}, children: [{ ordinal: 0, name: 'ExtendedAttribute', fields: { FieldID: '1' }, children: [] }] },
    ]
    const data = convert(doc).beta.scheduleData
    expect(data.passthroughTasks).toEqual([
      { mspdiElement: { UID: '0', Name: 'Summary' } },
      { precedingTaskUid: 1, mspdiElement: { UID: '9', IsNull: '1' } },
    ])
    expect(data.project.grs.passthrough).toEqual({ ExtendedAttributes: { ExtendedAttribute: [{ FieldID: '1' }] } })
  })
  it('a resource or an assignment that the beta uid range cannot hold is kept whole in its passthrough list', () => {
    const doc = baseDocument()
    doc.schedule.resources = [
      { uid: 0, name: 'Unassigned', resourceKind: 1, isCostResource: false, calendarUid: null, carry: { IsNull: '0' }, carryElements: [] },
      { uid: 1, name: 'Analyst A', resourceKind: 1, isCostResource: null, calendarUid: -1, carry: {}, carryElements: [] },
    ]
    doc.schedule.assignments = [
      { uid: 1, taskUid: 1, resourceUid: 1, carry: {}, carryElements: [] },
      { uid: 2, taskUid: 1, resourceUid: -1, carry: { Units: '1' }, carryElements: [] },
    ]
    const data = convert(doc).beta.scheduleData
    expect(data.resources).toEqual([{ uid: 1, name: 'Analyst A', type: 1 }])
    expect(data.passthroughResources).toEqual([{ mspdiElement: { UID: '0', Name: 'Unassigned', Type: '1', IsCostResource: '0', IsNull: '0' } }])
    expect(data.assignments).toEqual([{ uid: 1, taskUid: 1, resourceUid: 1 }])
    expect(data.passthroughAssignments).toEqual([{ precedingAssignmentUid: 1, mspdiElement: { UID: '2', TaskUID: '1', ResourceUID: '-1', Units: '1' } }])
  })
  // Spec: JCR-32, IMPS-878, SCN-705
  it('an assignment to no resource is dropped with a loss note and is not told as kept', () => {
    const doc = baseDocument()
    doc.schedule.assignments = [{ uid: 2, taskUid: 1, resourceUid: -65535, carry: { Units: '1' }, carryElements: [] }]
    const { beta, notes } = convert(doc)
    expect(beta.scheduleData).not.toHaveProperty('passthroughAssignments')
    expect(notes).toContain('DATA LOSS: The converter dropped Assignment MSPDI passthrough values (1 row)')
    expect(notes.join('\n')).not.toContain('kept whole in passthroughAssignments')
  })
  // Spec: JCR-32, IMPS-878, SCN-705
  it('SCN-705 GRS opens a 1.1.0 file whose only carried assignment, one to no resource, the conversion dropped', () => {
    const older = semverOf(convert(baseDocument()).beta)
    const passthroughAssignments = [{ mspdiElement: { UID: '2', TaskUID: '1', ResourceUID: '-65535' } }]
    const result = convertSemver1ToSemver2({ ...older, grsJsonVersion: '1.1.0', scheduleData: { ...older.scheduleData, passthroughAssignments } }, '2.0.0')
    if (!result.ok) throw new Error(result.message)
    expect(result.doc.scheduleData).not.toHaveProperty('passthroughAssignments')
    expect(betaOpenRefusals(afterJcs4(result.doc))).toEqual([])
  })
  // Spec: IMPS-878, EX-38
  it('an alpha assignment of a material keeps Units and Work, and one of a person drops both', () => {
    const doc = baseDocument()
    doc.schedule.resources = [
      { uid: 1, name: 'Analyst A', resourceKind: 1, isCostResource: false, calendarUid: null, carry: {}, carryElements: [] },
      { uid: 2, name: 'Concrete', resourceKind: 0, isCostResource: false, calendarUid: null, carry: {}, carryElements: [] },
    ]
    doc.schedule.assignments = [1, 2].map((uid) => (
      { uid, taskUid: 1, resourceUid: uid, carry: { Units: '10', Work: 'PT10H0M0S' }, carryElements: [] }))
    const { assignments } = convert(doc).beta.scheduleData
    expect(assignments).toEqual([
      { uid: 1, taskUid: 1, resourceUid: 1 },
      { uid: 2, taskUid: 1, resourceUid: 2, grs: { passthrough: { Units: '10', Work: 'PT10H0M0S' } } },
    ])
  })
  // Spec: IMPS-878, EX-38
  it('an alpha assignment that holds Work twice keeps and tells both for a material, and drops both unsaid for a person', () => {
    const convertedWith = (resourceKind: number) => {
      const doc = baseDocument()
      doc.schedule.resources = [{ uid: 2, name: 'Concrete', resourceKind, isCostResource: false, calendarUid: null, carry: {}, carryElements: [] }]
      doc.schedule.assignments = [{
        uid: 2, taskUid: 1, resourceUid: 2, carry: { Work: 'PT10H0M0S' }, carryElements: [{ ordinal: 0, name: 'Work', fields: { A: '1' }, children: [] }],
      }]
      const { beta, notes } = convert(doc)
      return { assignments: beta.scheduleData.assignments, isTold: notes.join('\n').includes('joined into one array (assignment 2)') }
    }
    expect(convertedWith(0)).toEqual({
      assignments: [{ uid: 2, taskUid: 1, resourceUid: 2, grs: { passthrough: { Work: ['PT10H0M0S', { A: '1' }] } } }], isTold: true,
    })
    expect(convertedWith(1)).toEqual({ assignments: [{ uid: 2, taskUid: 1, resourceUid: 2 }], isTold: false })
  })
})

describe('tasks, groups, boxes, stamps', () => {
  it('wbsOrder becomes siblingIndex 0, 1, 2 per parent; a milestone takes milestoneShape', () => {
    const doc = baseDocument()
    doc.schedule.tasks = [
      alphaTask(1, { wbsOrder: 1 }),
      alphaTask(2, { parentTaskUid: 1, wbsOrder: 7 }),
      alphaTask(3, { parentTaskUid: 1, wbsOrder: 3, milestone: true, start: '2026-12-02T17:00:00', finish: '2026-12-02T17:00:00' }),
    ]
    doc.schedule.taskGroupMembers = [1, 2, 3].map((taskUid) => ({ taskUid, taskGroupId: G1 }))
    doc.schedule.taskVisuals = [visual(1, { shapeKind: 'endpointSpan' }), visual(2), visual(3, { shapeKind: 'milestone', milestoneGlyph: 'smile' })]
    const tasks = convert(doc).beta.scheduleData.tasks
    expect(tasks.map((t: Obj) => t.siblingIndex)).toEqual([0, 1, 0])
    expect(tasks.map((t: Obj) => t.grs.style.taskShape ?? t.grs.style.milestoneShape)).toEqual(['dumbbell', 'rectangle', 'smilingFace'])
    expect(tasks.every((t: Obj) => t.grs.taskGroupId === G1)).toBe(true)
  })
  it('a task group without a name keeps the task name alpha showed for it', () => {
    const doc = baseDocument()
    doc.schedule.taskGroups = [alphaGroup(G1, { name: null, derivedFromTaskUid: 1 })]
    const { beta, notes } = convert(doc)
    expect(groupById(beta, G1)).toMatchObject({ name: 'Task 1', representativeTaskUid: 1 })
    expect(notes.join('\n')).toContain('task name that alpha showed')
  })
  it('a comment box leader target follows its snap: task, highlight box or free point', () => {
    const doc = baseDocument()
    const box = (id: string, more: Obj): Obj => ({
      id, leaderShapeKind: null, text: 'Note', anchorDate: '2026-12-01T00:00:00', anchorTaskGroupId: G1, bodyOffsetPx: null,
      anchorBandFraction: null, anchorTaskUid: null, anchorTaskFigure: null, anchorHighlightBoxId: null, anchorSnapPoint: null,
      strokeColor: null, strokeWidthPx: null, fillColor: null, fillTransparencyPercent: null, textColor: null, fontSizePx: null, ...more,
    })
    doc.schedule.commentBoxes = [
      box(G2, { anchorTaskUid: 1, anchorTaskFigure: 'plannedBar', anchorSnapPoint: 'bottomMiddle', bodyOffsetPx: { dx: 12, dy: -12 } }),
      box(G3, { anchorBandFraction: 0.25, textColor: '#123456/#654321', fontSizePx: 30 }),
    ]
    const [snapped, free] = convert(doc).beta.scheduleData.commentBoxes
    expect(snapped.leaderTarget).toEqual({ type: 'task', taskUid: 1, snapPart: 'planBar', snapPoint: 'bottomMiddle' })
    expect(snapped.bodyOffsetPx).toEqual({ dx: 12, dy: -12 })
    expect(free.leaderTarget).toEqual({ type: 'freePoint', dateTime: '2026-12-01T00:00:00', taskGroupId: G1, taskGroupTopOffsetPercent: 25 })
    expect(free.bodyOffsetPx).toEqual({ dx: 0, dy: 0 })
    expect(free.style).toEqual({
      fill: { color: { type: 'theme' }, opacityPercent: 100 },
      stroke: { color: { type: 'theme' }, opacityPercent: 100, widthPx: 1 },
      font: { color: { type: 'custom', light: { hexColor: '#123456' }, dark: { hexColor: '#654321' } }, sizePx: 24 },
    })
  })
  it('lastEditedBy and changeLog editedBy become an editor with a type', () => {
    const doc = baseDocument()
    doc.documentStamp.lastEditedBy = 'claude-desktop'
    doc.changeLog = [
      { ordinal: 1, editedBy: 'user', explanation: 'Second', changedAt: '2026-10-02T00:00:00Z' },
      { ordinal: 0, editedBy: 'planning-assistant', explanation: 'First', changedAt: '2026-10-01T00:00:00.500Z' },
    ]
    const { beta } = convert(doc)
    expect(beta.documentStamp).toEqual({
      scheduleDataUpdatedAt: '2026-08-20T00:00:00Z', documentUpdatedAt: '2026-08-20T00:00:00Z',
      lastEditedBy: { type: 'agent', name: 'claude-desktop' },
    })
    expect(beta.changeLogEntries).toEqual([
      { changedAt: '2026-10-01T00:00:00Z', changedBy: { editorType: 'agent', name: 'planning-assistant' }, changeDescription: 'First' },
      { changedAt: '2026-10-02T00:00:00Z', changedBy: { editorType: 'user' }, changeDescription: 'Second' },
    ])
    doc.documentStamp.lastEditedBy = 'template'
    expect(convert(doc).beta.documentStamp.lastEditedBy).toEqual({ type: 'template' })
  })
  it('time zones lose the UTC prefix; a DST key is a daylight zone at that offset', () => {
    const doc = baseDocument()
    doc.schedule.project.scheduleDataTimeZone = 'UTC+09:00'
    Object.assign(doc.documentSettings, { viewTimeZone: 'UTC-05:00', displayTimeZones: ['UTC+00:00', 'UTC-04:00 DST'] })
    const { beta } = convert(doc)
    expect(beta.scheduleData.scheduleDataTimeZone).toEqual({ utcOffset: '+09:00' })
    expect(beta.documentSettings.viewTimeZone).toEqual({ type: 'fixed', utcOffset: '-05:00' })
    expect(beta.documentSettings.additionalTimeZones).toEqual([
      { utcOffset: '+00:00', zoneNameType: 'standard' },
      { utcOffset: '-04:00', zoneNameType: 'daylight' },
    ])
  })
  it('column filters take the beta column names, the blank cell becomes isBlankHidden, and dates become days', () => {
    const doc = baseDocument()
    doc.documentSettings.tableViews.searchPanel.columnFilters = [
      { column: 'SQ-2', hiddenValues: ['Analyst A', ''], fromDate: null, toDate: null },
      { column: 'SQ-3', hiddenValues: [], fromDate: null, toDate: '2026-10-31T00:00:00' },
      { column: 'SQ-10', hiddenValues: ['x'], fromDate: null, toDate: null },
    ]
    doc.documentSettings.tableViews.searchPanel.sort = { column: 'SQ-3', direction: 'descending' }
    doc.documentSettings.tableViews.searchPanel.shownTaskUids = [1, 99]
    const { beta, notes } = convert(doc)
    expect(beta.documentSettings.tableWindows.searchWindow).toEqual({
      isScheduleFilteredByChecks: false,
      checkedTaskUids: [1],
      columnFilters: [
        { type: 'values', column: 'resourceNames', hiddenValues: ['Analyst A'], isBlankHidden: true },
        { type: 'dateRange', column: 'start', lastDay: '2026-10-31' },
      ],
      columnSort: { column: 'start', direction: 'descending' },
    })
    expect(notes.join('\n')).toContain('SQ-10')
  })
})

describe('REVIEW-1 adversarial inputs', () => {
  const H1 = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
  const C1 = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc'
  const S1 = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd'
  const withTasks = (doc: Obj, tasks: Obj[]): Obj => {
    doc.schedule.tasks = tasks
    doc.schedule.taskGroupMembers = tasks.map((t) => ({ taskUid: t.uid, taskGroupId: G1 }))
    doc.schedule.taskVisuals = tasks.map((t) => visual(t.uid))
    return doc
  }
  const highlightBox = (id: string, more: Obj = {}): Obj => ({
    id, start: '2026-12-01T00:00:00', finish: '2026-12-05T00:00:00', topTaskGroupId: G1, bottomTaskGroupId: G1,
    strokeColor: null, cornerRadiusPx: null, strokeWidthPx: null, fillColor: null, fillTransparencyPercent: null, ...more,
  })
  const commentBox = (id: string, more: Obj = {}): Obj => ({
    id, leaderShapeKind: null, text: 'note', anchorDate: '2026-12-03T00:00:00', anchorTaskGroupId: G1, bodyOffsetPx: null,
    anchorBandFraction: null, anchorTaskUid: null, anchorTaskFigure: null, anchorHighlightBoxId: null, anchorSnapPoint: null,
    strokeColor: null, strokeWidthPx: null, fillColor: null, fillTransparencyPercent: null, textColor: null, fontSizePx: null, ...more,
  })

  it('a1 (F2): a task without planned dates takes the project start; one end is copied; every filled uid is listed', () => {
    const doc = withTasks(baseDocument(), [
      alphaTask(1), alphaTask(2, { start: null, finish: null }), alphaTask(3, { start: null, finish: null }),
      alphaTask(4, { finish: null, milestone: true }),
    ])
    doc.schedule.project.startDate = '2026-11-30T08:00:00'
    const { beta, notes } = convert(doc)
    const tasks = beta.scheduleData.tasks
    expect(tasks.map((t: Obj) => [t.start, t.finish])).toEqual([
      ['2026-12-01T08:00:00', '2026-12-02T17:00:00'], ['2026-11-30T08:00:00', '2026-11-30T08:00:00'],
      ['2026-11-30T08:00:00', '2026-11-30T08:00:00'], ['2026-12-01T08:00:00', '2026-12-01T08:00:00'],
    ])
    expect(tasks[3].milestone).toBe(true)
    expect(notes.join('\n')).toContain('the project start date 2026-11-30T08:00:00, so the task is drawn there with zero length. Uids: 2, 3')
    expect(notes.join('\n')).toContain('Uids: 4')
  })
  it('a1 (F2): without a project start the earliest task date stands in; with no date anywhere the file is refused', () => {
    const doc = withTasks(baseDocument(), [
      alphaTask(1, { start: null, finish: null }),
      alphaTask(2, { start: '2026-12-03T09:00:00', finish: '2026-12-04T17:00:00' }),
      alphaTask(3, { start: null, finish: '2026-12-02T17:00:00' }),
    ])
    expect(convert(doc).beta.scheduleData.tasks[0].start).toBe('2026-12-02T17:00:00')
    const none = withTasks(baseDocument(), [alphaTask(1, { start: null, finish: null })])
    const refused = convertWith(none)
    expect(refused).toMatchObject({ ok: false, reason: 'unconvertibleValue' })
    expect((refused as { message: string }).message).toContain('no date to put in place of the missing dates')
  })

  it('a2 (F3, F4, F12): an end at midnight keeps its own day; a null corner radius draws no rounding; no whole-day note', () => {
    const doc = withTasks(baseDocument(), [alphaTask(1)])
    Object.assign(doc.documentSettings, { isFitSpanFixed: true, fitSpanStart: '2026-12-01T00:00:00', fitSpanFinish: '2026-12-31T00:00:00' })
    doc.schedule.highlightBoxes = [highlightBox(H1), highlightBox(G2, { start: '2026-12-09T13:00:00', finish: '2026-12-07T08:00:00' })]
    const { beta, notes } = convert(doc)
    expect(beta.documentSettings.fitDayRange).toEqual({ type: 'fixed', firstDay: '2026-12-01', lastDay: '2026-12-31' })
    const [box, reversed] = beta.scheduleData.highlightBoxes
    expect([box.firstDay, box.lastDay]).toEqual(['2026-12-01', '2026-12-05'])
    expect([reversed.firstDay, reversed.lastDay]).toEqual(['2026-12-07', '2026-12-09'])
    expect(box.style.cornerRadiusPx).toBeUndefined()
    expect(notes.join('\n')).not.toContain('whole days')
  })

  it('F6: a fixed fit span with one dated end copies it; a reversed one pulls the finish to the start; none is automatic', () => {
    const fit = (start: string | null, finish: string | null): { range: Obj; notes: string[] } => {
      const doc = baseDocument()
      Object.assign(doc.documentSettings, { isFitSpanFixed: true, fitSpanStart: start, fitSpanFinish: finish })
      const { beta, notes } = convert(doc)
      return { range: beta.documentSettings.fitDayRange, notes }
    }
    expect(fit('2026-12-04T00:00:00', null).range).toEqual({ type: 'fixed', firstDay: '2026-12-04', lastDay: '2026-12-04' })
    expect(fit(null, '2026-12-08T23:59:00').range).toEqual({ type: 'fixed', firstDay: '2026-12-08', lastDay: '2026-12-08' })
    const reversed = fit('2026-12-10T00:00:00', '2026-12-02T23:59:00')
    expect(reversed.range).toEqual({ type: 'fixed', firstDay: '2026-12-10', lastDay: '2026-12-10' })
    expect(reversed.notes.join('\n')).toContain('pulled to the first day')
    expect(fit(null, null).range).toEqual({ type: 'automatic' })
  })

  it('a3 (F11): a comment box snapped to a dropped highlight box falls back to its alpha fallback point', () => {
    const doc = withTasks(baseDocument(), [alphaTask(1)])
    doc.schedule.highlightBoxes = [highlightBox(H1, { bottomTaskGroupId: null })]
    doc.schedule.commentBoxes = [
      commentBox(C1, { anchorHighlightBoxId: H1, anchorSnapPoint: 'topMiddle', anchorBandFraction: 0.25 }),
      commentBox(G3, { anchorTaskUid: 77, anchorTaskFigure: 'plannedBar', anchorSnapPoint: 'topMiddle' }),
    ]
    const { beta, notes } = convert(doc)
    expect(beta.scheduleData.highlightBoxes).toBeUndefined()
    expect(beta.scheduleData.commentBoxes.map((box: Obj) => box.leaderTarget)).toEqual([
      { type: 'freePoint', dateTime: '2026-12-03T00:00:00', taskGroupId: G1, taskGroupTopOffsetPercent: 25 },
      { type: 'freePoint', dateTime: '2026-12-03T00:00:00', taskGroupId: G1, taskGroupTopOffsetPercent: 50 },
    ])
    expect(notes.join('\n')).toContain('written at the alpha fallback point')
  })

  it('a4 (F9): a string over a beta bound is cut to the bound in code points; notes[] and the task notes keep the full text', () => {
    const longName = `${'N'.repeat(510)}\u{1F600}\u{1F600}tail`
    const doc = withTasks(baseDocument(), [alphaTask(1, { name: longName, notes: 'Existing notes.' })])
    doc.schedule.project.name = 'P'.repeat(300)
    const { beta, notes } = convert(doc)
    expect(beta.scheduleData.project.name).toBe('P'.repeat(255))
    const task = beta.scheduleData.tasks[0]
    expect([...task.name].length).toBe(512)
    expect(task.name.endsWith('\u{1F600}\u{1F600}')).toBe(true)
    expect(task.notes).toBe(`Existing notes.\n\nFull task name (cut to 512 characters by the alpha-to-beta converter): ${longName}`)
    expect(notes.some((note) => note.includes('project.name had 300 characters') && note.endsWith('P'.repeat(300)))).toBe(true)
    expect(notes.some((note) => note.includes('The name of task 1 had 516 characters') && note.endsWith(longName))).toBe(true)
  })

  // Why: BGQA76 question 4 and CR-906 1.1 (12); an alpha file always ends as GRS JSON 2.0.0 (CR-943), so the notes name that target.
  it('BGQA76 q4: an alpha note names the target GRS JSON 2.0.0, and no note or refusal says the beta', () => {
    const doc = withTasks(baseDocument(), [alphaTask(1)])
    doc.schedule.project.name = 'P'.repeat(300)
    const { notes } = convert(doc)
    expect(notes.some((note) => note.includes('project.name had 300 characters, more than GRS JSON 2.0.0 allows'))).toBe(true)
    expect(notes.join('\n')).not.toMatch(/the beta/i)
    const source = readFileSync(join(ROOT, 'tools/grs-json-converter/alpha-to-beta.mjs'), 'utf8').split('\n')
    const told = source.filter((line) => /(notes\.add|Refusal\()/.test(line)).map((line) => line.replace(/\$\{[^}]*\}/g, ''))
    expect(told.filter((line) => /\bbeta\b/i.test(line))).toEqual([])
    expect(told.filter((line) => line.includes('GRS JSON 2.0.0')).length).toBe(29)
  })

  it('a5 (F5): the time of day of scrollDate is ignored, as alpha drew it; the fraction moves whole days', () => {
    const scroll = (scrollDate: string, scrollDateFraction: number): Obj => {
      const doc = baseDocument()
      Object.assign(doc.documentSettings, { scrollDate, scrollDateFraction, scrollTaskGroupId: G1, scrollTaskGroupFraction: 0 })
      return convert(doc).beta.documentSettings.scrollPosition
    }
    expect(scroll('2026-12-01T18:00:00', 1)).toMatchObject({ leftEdgeDay: '2026-12-02', leftEdgeDayOffsetPercent: 0 })
    expect(scroll('2026-12-01T18:00:00', 0.25)).toMatchObject({ leftEdgeDay: '2026-12-01', leftEdgeDayOffsetPercent: 25 })
    expect(scroll('2026-12-01T00:00:00', -0.25)).toMatchObject({ leftEdgeDay: '2026-11-30', leftEdgeDayOffsetPercent: 75 })
  })

  it('a6 (F7): a carry leaf named PredecessorLink is joined with a carried link, not overwritten', () => {
    const doc = withTasks(baseDocument(), [alphaTask(1, {
      carry: { PredecessorLink: 'kept-leaf' },
      dependencies: [{ predecessorUid: -5, linkType: 1, linkLag: 0, lagFormat: 7, carry: {}, carryElements: [] }],
    })])
    const { beta, notes } = convert(doc)
    expect(beta.scheduleData.tasks[0].grs.passthrough.PredecessorLink).toEqual([
      'kept-leaf', { PredecessorUID: '-5', Type: '1', LinkLag: '0', LagFormat: '7' },
    ])
    expect(notes.join('\n')).toContain('joined into one array (task 1)')
  })

  it('a7 (F10): renumbers out-of-range task and calendar uids above every uid in use, updates retained references, and drops the task calendar', () => {
    const doc = withTasks(baseDocument(), [
      alphaTask(0, { calendarUid: 0 }),
      alphaTask(1, { parentTaskUid: 0, dependencies: [{ predecessorUid: 0, linkType: 1, linkLag: 0, lagFormat: 7, carry: {}, carryElements: [] }] }),
    ])
    doc.schedule.project.uidHighWaterMark = 3
    doc.schedule.calendars = [{ ...doc.schedule.calendars[0], uid: 0 }, { ...doc.schedule.calendars[0], uid: 2, baseCalendarUid: 0 }]
    doc.schedule.project.calendarUid = 0
    doc.schedule.resources = [{ uid: 1, name: 'Analyst A', resourceKind: 1, isCostResource: null, calendarUid: 0, carry: {}, carryElements: [] }]
    doc.schedule.assignments = [{ uid: 1, taskUid: 0, resourceUid: 1, carry: {}, carryElements: [] }]
    doc.schedule.taskGroups = [alphaGroup(G1, { name: null, derivedFromTaskUid: 0 })]
    doc.schedule.commentBoxes = [commentBox(C1, { anchorTaskUid: 0, anchorTaskFigure: 'plannedBar', anchorSnapPoint: 'topMiddle' })]
    doc.documentSettings.tableViews.searchPanel.shownTaskUids = [0, 1]
    const { beta, notes } = convert(doc)
    const data = beta.scheduleData
    expect(data.tasks.map((t: Obj) => t.uid)).toEqual([4, 1])
    expect(data.tasks[0]).not.toHaveProperty('calendarUid')
    expect(data.tasks[0]).not.toHaveProperty('grs.passthrough.CalendarUID')
    expect(data.tasks[1].parentTaskUid).toBe(4)
    expect(data.tasks[1].predecessorLinks[0].predecessorUid).toBe(4)
    expect(data.calendars.map((c: Obj) => [c.uid, c.baseCalendarUid])).toEqual([[5, undefined], [2, 5]])
    expect(data.project.calendarUid).toBe(5)
    expect(data.resources[0].calendarUid).toBe(5)
    expect(data.assignments).toEqual([{ uid: 1, taskUid: 4, resourceUid: 1 }])
    expect(data.taskGroups[0].representativeTaskUid).toBe(4)
    expect(data.commentBoxes[0].leaderTarget.taskUid).toBe(4)
    expect(beta.documentSettings.tableWindows.searchWindow.checkedTaskUids).toEqual([4, 1])
    expect(data.highestIssuedUid).toBe(5)
    expect(notes.join('\n')).toContain('0 -> 4')
    expect(doc.schedule.tasks[0].uid).toBe(0)
  })

  it('a8 (F8): an origin with no session id gets a derived one; a last seen import of 0 becomes 1; none is dropped', () => {
    const doc = withTasks(baseDocument(), [alphaTask(1), alphaTask(2), alphaTask(3)])
    Object.assign(doc.schedule.project, { importSequence: 2, sourceFormat: 'pj15' })
    doc.schedule.taskOrigins = [
      { taskUid: 1, sourceProjectId: null, sourceUid: 11, lastSeenImportSequence: 2, importSessionId: null },
      { taskUid: 2, sourceProjectId: 'P1', sourceUid: 12, lastSeenImportSequence: 0, importSessionId: S1.toUpperCase() },
      { taskUid: 3, sourceProjectId: null, sourceUid: 13, lastSeenImportSequence: 2, importSessionId: null },
    ]
    const { beta, notes } = convert(doc)
    const origins = beta.scheduleData.tasks.map((t: Obj) => t.grs.importOrigin)
    // Why: R12: SHA-256 of "grs-alpha-to-beta importSessionId\n<sourceProjectId>\n<JSON of the alpha document>",
    // the first 16 bytes in the UUID version-4 layout.
    const bytes = createHash('sha256').update(`grs-alpha-to-beta importSessionId\n\n${JSON.stringify(doc)}`, 'utf8').digest().subarray(0, 16)
    bytes[6] = ((bytes[6] ?? 0) & 0x0f) | 0x40
    bytes[8] = ((bytes[8] ?? 0) & 0x3f) | 0x80
    const hex = bytes.toString('hex')
    const derived = `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`
    expect(origins).toEqual([
      { sourceTaskUid: 11, importSessionId: derived, mspdiImportCountWhenLastIncluded: 2 },
      { sourceProjectUid: 'P1', sourceTaskUid: 12, importSessionId: S1, mspdiImportCountWhenLastIncluded: 1 },
      { sourceTaskUid: 13, importSessionId: derived, mspdiImportCountWhenLastIncluded: 2 },
    ])
    expect(convert(doc).beta.scheduleData.tasks[0].grs.importOrigin.importSessionId).toBe(derived)
    expect(notes.join('\n')).not.toContain('DATA LOSS')
  })
})

// Section: DFC-4029, files the alpha GRS opened (found by differential/alpha-beta-differential.mts)
describe('DFC-4029: files the alpha GRS opened convert to files the beta GRS opens', () => {
  const H1 = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
  const C1 = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc'
  const MISSING = '9f9f9f9f-9f9f-4f9f-8f9f-9f9f9f9f9f9f'
  const twoTasks = (): Obj => {
    const doc = baseDocument()
    doc.schedule.taskGroups = [alphaGroup(G1), alphaGroup(G2, { order: 1 })]
    doc.schedule.tasks = [alphaTask(1), alphaTask(2, { wbsOrder: 2 })]
    doc.schedule.taskGroupMembers = [{ taskUid: 1, taskGroupId: G1 }, { taskUid: 2, taskGroupId: G2 }]
    doc.schedule.taskVisuals = [visual(1), visual(2)]
    return doc
  }
  const resource = (uid: number, more: Obj = {}): Obj => ({ uid, name: `R${uid}`, resourceKind: 1, isCostResource: false, calendarUid: null, carry: {}, carryElements: [], ...more })
  const assignment = (uid: number, taskUid: number, resourceUid: number): Obj => ({ uid, taskUid, resourceUid, carry: {}, carryElements: [] })
  const link = (predecessorUid: number): Obj => ({ predecessorUid, linkType: 1, linkLag: 0, lagFormat: 7, carry: {}, carryElements: [] })
  const box = (id: string, more: Obj = {}): Obj => ({
    id, start: '2026-12-01T00:00:00', finish: '2026-12-02T00:00:00', topTaskGroupId: G1, bottomTaskGroupId: G1,
    strokeColor: null, cornerRadiusPx: null, strokeWidthPx: null, fillColor: null, fillTransparencyPercent: null, ...more,
  })
  const joined = (notes: string[]): string => notes.join('\n')

  it('IV-2: a dependency on a task the document does not hold is dropped with a DATA LOSS note (the GRS plan, task 330)', () => {
    const doc = twoTasks()
    doc.schedule.tasks[1].dependencies = [link(1), link(330)]
    const { beta, notes } = convert(doc)
    expect(beta.scheduleData.tasks[1].predecessorLinks).toEqual([{ predecessorUid: 1, type: 1, linkLag: 0, lagFormat: 7 }])
    expect(joined(notes)).toMatch(/DATA LOSS: a dependency on a task the document does not hold was dropped.*2 <- 330/)
  })

  it('IV-2: an assignment of a task or a resource the document does not hold is dropped with a DATA LOSS note', () => {
    const doc = twoTasks()
    doc.schedule.resources = [resource(5)]
    doc.schedule.assignments = [assignment(10, 1, 5), assignment(11, 777, 5), assignment(12, 2, 778)]
    const { beta, notes } = convert(doc)
    expect(beta.scheduleData.assignments).toEqual([{ uid: 10, taskUid: 1, resourceUid: 5 }])
    expect(joined(notes)).toMatch(/DATA LOSS: an assignment of a task or a resource the document does not hold was dropped.*2 times/)
  })

  it('IV-2: calendar references that name no calendar point where the alpha GRS counted days', () => {
    const doc = twoTasks()
    doc.schedule.project.calendarUid = 99
    doc.schedule.tasks[0].calendarUid = 98
    doc.schedule.resources = [resource(5, { calendarUid: 97 })]
    doc.schedule.calendars[0].baseCalendarUid = 96
    const { beta, notes } = convert(doc)
    expect(beta.scheduleData.project.calendarUid).toBe(1)
    expect(beta.scheduleData.tasks[0].calendarUid).toBeUndefined()
    expect(beta.scheduleData.resources[0].calendarUid).toBeUndefined()
    expect(beta.scheduleData.calendars[0].baseCalendarUid).toBeUndefined()
    expect(joined(notes)).toContain('project.calendarUid named calendar 99')
  })

  // Spec: IMPS-764
  it('R9: a week day without a day type is kept whole in the calendar, its working times and its carried elements too', () => {
    const doc = twoTasks()
    doc.schedule.calendars[0].weekDays.push({
      ordinal: 7, dayType: null, dayWorking: true, carry: { Kept: 'x' }, carryElements: [],
      workingTimes: [{ ordinal: 1, fromTime: '13:00:00', toTime: '17:00:00' }, { ordinal: 0, fromTime: '08:00:00', toTime: null }],
    }, { ordinal: 8, dayType: 0, dayWorking: false, workingTimes: [], carry: {}, carryElements: [] })
    const { beta, notes } = convert(doc)
    expect(beta.scheduleData.calendars[0].grs.passthrough.WeekDays).toEqual({ WeekDay: [
      { DayWorking: '1', Kept: 'x', WorkingTimes: { WorkingTime: [{ FromTime: '08:00:00' }, { FromTime: '13:00:00', ToTime: '17:00:00' }] } },
      { DayType: '0', DayWorking: '0' },
    ] })
    expect(joined(notes)).toContain('A week day without a day type is kept whole')
  })

  it('IV-7: a document without a calendar gets the built-in Monday-to-Friday calendar the alpha GRS used', () => {
    const doc = twoTasks()
    doc.schedule.calendars = []
    const { beta, notes } = convert(doc)
    const [calendar] = beta.scheduleData.calendars
    expect(beta.scheduleData.project.calendarUid).toBe(calendar.uid)
    expect(calendar.weekDays.filter((day: Obj) => day.isWorkingDay !== false && day.dayWorking !== false).length).toBeGreaterThan(0)
    expect(joined(notes)).toContain('The document had no calendar')
  })

  it('IV-2 / IV-18 / IV-5: task group parents that name nothing, loops and nesting past 5 levels are mended', () => {
    const doc = twoTasks()
    const ids = ['a1', 'a2', 'a3', 'a4', 'a5', 'a6', 'a7'].map((tail) => `0000000${tail.slice(1)}-0000-4000-8000-0000000000${tail.slice(1).padStart(2, '0')}`)
    doc.schedule.taskGroups = [
      alphaGroup(G1, { parentId: MISSING }),
      alphaGroup(G2, { parentId: G3, order: 1 }),
      alphaGroup(G3, { parentId: G2, order: 2 }),
      ...ids.map((id, i) => alphaGroup(id, { parentId: i === 0 ? null : ids[i - 1], order: 3 + i })),
    ]
    doc.schedule.taskGroupMembers[1].taskGroupId = ids[6]
    const { beta, notes } = convert(doc)
    expect(groupById(beta, G1).parentTaskGroupId).toBeUndefined()
    expect(groupById(beta, G2).parentTaskGroupId).toBeUndefined()
    expect(groupById(beta, G3).parentTaskGroupId).toBe(G2)
    expect(groupById(beta, ids[5] as string).parentTaskGroupId).toBe(ids[3])
    expect(groupById(beta, ids[6] as string).parentTaskGroupId).toBe(ids[3])
    expect(joined(notes)).toContain('A loop of task groups')
    expect(joined(notes)).toContain('nested deeper than the 5 levels')
  })

  it('IV-2 / IV-6: a task whose parent or task group is missing is placed where the beta can draw it', () => {
    const doc = twoTasks()
    doc.schedule.tasks.push(alphaTask(3, { parentTaskUid: 2 }), alphaTask(4, { parentTaskUid: 555 }))
    doc.schedule.taskVisuals.push(visual(3), visual(4))
    doc.schedule.taskGroupMembers.push({ taskUid: 4, taskGroupId: MISSING })
    const { beta, notes } = convert(doc)
    const byUid = new Map(beta.scheduleData.tasks.map((task: Obj) => [task.uid, task]))
    expect((byUid.get(3) as Obj).grs.taskGroupId).toBe(G2)
    expect((byUid.get(4) as Obj).grs.taskGroupId).toBe(G1)
    expect((byUid.get(4) as Obj).parentTaskUid).toBeUndefined()
    expect(joined(notes)).toContain('A task was in no task group that the alpha GRS could draw')
  })

  it('IV-20: a document without a task group gets one without a name, which holds every task', () => {
    const doc = twoTasks()
    doc.schedule.taskGroups = []
    doc.schedule.taskGroupMembers = []
    const { beta } = convert(doc)
    expect(beta.scheduleData.taskGroups).toHaveLength(1)
    expect(beta.scheduleData.taskGroups[0].name).toBeUndefined()
    expect(beta.scheduleData.tasks.every((task: Obj) => task.grs.taskGroupId === beta.scheduleData.taskGroups[0].id)).toBe(true)
  })

  it('IV-1: repeated uids and ids get fresh ones; a second baseline row is dropped with a DATA LOSS note', () => {
    const doc = twoTasks()
    doc.schedule.tasks.push(alphaTask(2, { name: 'Twin' }))
    doc.schedule.calendars.push({ ...structuredClone(doc.schedule.calendars[0]), name: 'Twin' })
    doc.schedule.resources = [resource(5), resource(5)]
    doc.schedule.assignments = [assignment(10, 1, 5), assignment(10, 2, 5)]
    doc.schedule.taskGroups.push(alphaGroup(G1, { name: 'Twin', order: 9 }))
    doc.schedule.highlightBoxes = [box(H1), box(H1)]
    doc.schedule.baselineTasks = [
      { uid: 1, name: 'B', start: '2026-12-01T08:00:00', finish: '2026-12-02T17:00:00', milestone: false, carry: {}, carryElements: [] },
      { uid: 1, name: 'B2', start: '2026-12-01T08:00:00', finish: '2026-12-02T17:00:00', milestone: false, carry: {}, carryElements: [] },
    ]
    const { beta, notes } = convert(doc)
    const data = beta.scheduleData
    for (const list of ['tasks', 'calendars', 'resources', 'assignments', 'baselineTasks']) {
      const keys = data[list].map((row: Obj) => row.uid)
      expect(new Set(keys).size, list).toBe(keys.length)
    }
    for (const list of ['taskGroups', 'highlightBoxes']) {
      const keys = data[list].map((row: Obj) => row.id)
      expect(new Set(keys).size, list).toBe(keys.length)
    }
    expect(data.tasks.find((task: Obj) => task.name === 'Twin').grs.taskGroupId).toBe(G1)
    expect(data.baselineTasks).toHaveLength(1)
    expect(joined(notes)).toContain('DATA LOSS: a second baseline row for one task was dropped')
    expect(data.highestIssuedUid).toBeGreaterThanOrEqual(Math.max(...data.tasks.map((task: Obj) => task.uid)))
  })

  it('R5: a task group, highlight box or comment box id that is not a UUID gets a derived UUID, references follow', () => {
    const doc = twoTasks()
    const odd = '2026-12-01T08:00:00+0900'
    doc.schedule.taskGroups[0].id = odd
    doc.schedule.taskGroupMembers[0].taskGroupId = odd
    doc.schedule.taskGroups[1].parentId = odd
    doc.documentSettings.pinnedTaskGroupIds = [odd]
    const { beta, notes } = convert(doc)
    const renamed = beta.scheduleData.tasks[0].grs.taskGroupId
    expect(renamed).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/)
    expect(groupById(beta, G2).parentTaskGroupId).toBe(renamed)
    expect(beta.documentSettings.pinnedTaskGroupIds).toEqual([renamed])
    expect(joined(notes)).toContain('id was not a UUID')
  })

  it('IV-2: a task group derived from a task the document does not hold drops the reference', () => {
    const doc = twoTasks()
    doc.schedule.taskGroups[0].derivedFromTaskUid = 777
    const { beta } = convert(doc)
    expect(groupById(beta, G1).representativeTaskUid).toBeUndefined()
  })

  it('IV-9: a task or a highlight box drawn with nothing gets the theme line', () => {
    const doc = twoTasks()
    doc.schedule.taskVisuals[0] = visual(1, { fillColor: 'transparent', strokeColor: 'transparent' })
    doc.schedule.highlightBoxes = [box(H1, { fillColor: '#123456', fillTransparencyPercent: 100, strokeColor: 'transparent' })]
    const { beta } = convert(doc)
    expect(beta.scheduleData.tasks[0].grs.style.stroke).toEqual({ color: { type: 'theme' }, opacityPercent: 100, widthPx: 1 })
    expect(beta.scheduleData.highlightBoxes[0].style.stroke.color).toEqual({ type: 'theme' })
  })

  it('IV-12: slopes longer than the plan are kept by JCS-1 and cut by JCS-3, the start slope first (JCR-33)', () => {
    const doc = twoTasks()
    doc.schedule.tasks[0] = alphaTask(1, { start: '2026-12-01T08:00:00', finish: '2026-12-04T17:00:00', fadeInDays: 2, fadeOutDays: 5 })
    const early = convert(doc).beta
    const written = early.scheduleData.tasks[0].grs
    expect([written.startSlopeCalendarDays, written.finishSlopeCalendarDays]).toEqual([2, 5])
    const newest = newestOf(early)
    const grs = newest.doc.scheduleData.tasks[0].grs
    expect([grs.startSlopeElapsedMinutes, grs.finishSlopeElapsedMinutes]).toEqual(CUT_SLOPES_OF_IV_12_CASE)
    expect(newest.notes.some((note) => note.startsWith('The converter shortened the slopes of a task'))).toBe(true)
  })

  it('IV-15: an import origin later than the import count, or origins with no count, are brought within it', () => {
    const doc = twoTasks()
    doc.schedule.project.importSequence = 0
    doc.schedule.taskOrigins = [
      { taskUid: 1, sourceProjectId: null, sourceUid: 5, lastSeenImportSequence: 3, importSessionId: C1 },
      { taskUid: 2, sourceProjectId: null, sourceUid: 6, lastSeenImportSequence: 0, importSessionId: C1 },
    ]
    const { beta, notes } = convert(doc)
    expect(beta.scheduleData.mspdiImportCount).toBe(1)
    expect(notes.filter((note) => note.includes('document merge count'))).toHaveLength(3)
    expect(notes.join('\n')).not.toContain('MSPDI import count')
    expect(beta.scheduleData.tasks.map((task: Obj) => task.grs.importOrigin.mspdiImportCountWhenLastIncluded)).toEqual([1, 1])
  })

  it('IV-19: a highlight box whose top task group is below its bottom one has them swapped', () => {
    const doc = twoTasks()
    doc.schedule.highlightBoxes = [box(H1, { topTaskGroupId: G2, bottomTaskGroupId: G1 })]
    const hb = convert(doc).beta.scheduleData.highlightBoxes[0]
    expect([hb.firstTaskGroupId, hb.lastTaskGroupId]).toEqual([G1, G2])
  })

  // Spec: IMPS-909, IMPS-766
  // Why: CR-940 section 5.4 replaced the 23:59:00 a date-only finish took: the finish takes the GRS finish time (S-483).
  it('R3: date-times are read as the alpha GRS read them; a date alone is the whole day', () => {
    const doc = twoTasks()
    doc.schedule.tasks[0] = alphaTask(1, { start: '2026-12-01', finish: '2026-12-03', actualStart: ' 2026-12-01 08:00 ', actualFinish: '2026-12-02T17:00:00.000+09:00' })
    doc.documentSettings.scrollDate = 'not a date'
    const { beta, notes } = convert(doc)
    expect(beta.scheduleData.tasks[0]).toMatchObject({ start: '2026-12-01T00:00:00', finish: '2026-12-03T17:00:00', actualStart: '2026-12-01T08:00:00', actualFinish: '2026-12-02T17:00:00' })
    expect(joined(notes)).toContain('documentSettings.scrollDate held "not a date"')
  })

  // Spec: IMPS-909, IMPS-766, WT-2, WT-4, WT-5
  describe('CR-940 W10 to W13: a finish-side value converts to the end of the day the alpha GRS showed', () => {
    const SHOWN_DAY = '2026-12-03'
    // Why: CR-955 decision 18; the day after an explicit 00:00:00 would show one day late, so that text stays.
    const KINDS = [
      { finishTime: null, written: '2026-12-03T17:00:00', writtenOfMidnight: '2026-12-03T17:00:00' },
      { finishTime: '00:00:00', written: '2026-12-04T00:00:00', writtenOfMidnight: '2026-12-03T00:00:00' },
    ] as const
    // Why: the alpha GRS read a task's finish, stop and actualFinish on the finish side (00:00:00 closes the day
    // before), and the status date, a deadline and a milestone's dates by the date part (dayOf).
    const FORMS = [
      { form: 'a date alone', finishSide: SHOWN_DAY, datePart: SHOWN_DAY },
      { form: 'an explicit 00:00:00', finishSide: '2026-12-04T00:00:00', datePart: '2026-12-03T00:00:00' },
    ] as const
    for (const kind of KINDS) {
      for (const { form, finishSide, datePart } of FORMS) {
        it(`defaultFinishTime ${kind.finishTime ?? 'empty (S-483)'}, ${form}: every finish-side column ends the day the alpha GRS showed`, () => {
          const doc = twoTasks()
          doc.schedule.project.defaultFinishTime = kind.finishTime
          doc.schedule.project.statusDate = datePart
          doc.schedule.tasks[0] = alphaTask(1, { start: '2026-12-01', finish: finishSide, deadline: datePart, actualStart: '2026-12-01', stop: finishSide, resumeValid: true })
          doc.schedule.tasks[1] = alphaTask(2, { wbsOrder: 2, milestone: true, start: datePart, finish: datePart, actualStart: datePart, actualFinish: datePart })
          doc.schedule.tasks.push(alphaTask(3, { wbsOrder: 3, start: '2026-12-01', finish: finishSide, actualStart: '2026-12-01', actualFinish: finishSide }))
          doc.schedule.baselineTasks = [
            { uid: 1, name: 'B1', start: '2026-12-01', finish: finishSide, milestone: false, carry: {}, carryElements: [] },
            { uid: 2, name: 'B2', start: datePart, finish: datePart, milestone: true, carry: {}, carryElements: [] },
          ]
          const { beta } = convert(doc)
          const data = beta.scheduleData
          const [task, milestone, finished] = data.tasks
          const [baseline, baselineMilestone] = data.baselineTasks
          expect([task.finish, task.stop, finished.finish, finished.actualFinish, baseline.finish]).toEqual(Array(5).fill(kind.written))
          const byDatePart = [data.project.statusDate, task.deadline, milestone.start, milestone.finish, milestone.actualStart, milestone.actualFinish,
            baselineMilestone.start, baselineMilestone.finish]
          expect(byDatePart).toEqual(Array(8).fill(datePart === SHOWN_DAY ? kind.written : kind.writtenOfMidnight))
          expect([task.start, task.actualStart, baseline.start], 'a start side keeps 00:00:00').toEqual(['2026-12-01T00:00:00', '2026-12-01T00:00:00', '2026-12-01T00:00:00'])
        })
      }
    }

    it('a milestone resume of 00:00:00 keeps its text where the finish time is 00:00:00, as a task resume keeps its start side', () => {
      const doc = twoTasks()
      doc.schedule.project.defaultFinishTime = '00:00:00'
      doc.schedule.tasks[0] = alphaTask(1, { start: '2026-12-01', finish: '2026-12-10', actualStart: '2026-12-01', stop: '2026-12-02', resume: '2026-12-03T00:00:00', resumeValid: true })
      doc.schedule.tasks[1] = alphaTask(2, { wbsOrder: 2, milestone: true, start: '2026-12-05', finish: '2026-12-05', resume: '2026-12-03T00:00:00', resumeValid: true })
      const [task, milestone] = convert(doc).beta.scheduleData.tasks
      expect([task.resume, milestone.resume]).toEqual(['2026-12-03T00:00:00', '2026-12-03T00:00:00'])
    })

    // Spec: T-214
    it('the end of 2149-12-31 is written one minute early, inside the range the GRS accepts (DFC-4152)', () => {
      const LAST_MINUTE = '2149-12-31T23:59:00'
      const doc = baseDocument()
      doc.schedule.project.defaultFinishTime = '00:00:00'
      doc.schedule.project.statusDate = '2149-12-31'
      doc.schedule.tasks = [alphaTask(1, { start: '2149-12-30', finish: '2149-12-31', deadline: '2149-12-31' })]
      doc.schedule.baselineTasks = [{ uid: 1, start: '2149-12-31T18:00:00', finish: '2149-12-31', milestone: false }]
      const { scheduleData } = convert(doc).beta
      expect(scheduleData.tasks[0]).toMatchObject({ start: '2149-12-30T00:00:00', finish: LAST_MINUTE, deadline: LAST_MINUTE })
      expect(scheduleData.project.statusDate).toBe(LAST_MINUTE)
      expect(scheduleData.baselineTasks[0]).toMatchObject({ start: '2149-12-31T18:00:00', finish: LAST_MINUTE })
    })

    it('a milestone whose finish of 00:00:00 would stand before its start closes its day', () => {
      const doc = baseDocument()
      doc.schedule.project.defaultFinishTime = '00:00:00'
      doc.schedule.tasks = [alphaTask(1, { milestone: true, start: '2026-12-03', finish: '2026-12-03T00:00:00' })]
      expect(convert(doc).beta.scheduleData.tasks[0]).toMatchObject({ start: '2026-12-04T00:00:00', finish: '2026-12-04T00:00:00' })
    })

    // Spec: IV-10, IV-21
    it('keeps a baseline finish on its day when its start is later than the default finish time', () => {
      const doc = baseDocument()
      doc.schedule.project.defaultFinishTime = '17:00:00'
      doc.schedule.baselineTasks = [
        { uid: 1, start: '2026-12-03T18:00:00', finish: '2026-12-03', milestone: false },
      ]
      expect(convert(doc).beta.scheduleData.baselineTasks).toMatchObject([
        { uid: 1, start: '2026-12-03T18:00:00', finish: '2026-12-04T00:00:00' },
      ])
    })

    // Spec: IV-10, IV-21, WT-5
    // Why: each end is written on its own side, so a pair the alpha GRS opened could come out reversed, and the beta GRS refuses that.
    it('a pair of dates the alpha GRS held in order stays in order, with the milestone stop read by its date part', () => {
      const ends = ['2026-12-03', '2026-12-03T00:00:00', '2026-12-03T08:00:00', '2026-12-03T18:00:00', '2026-12-04', '2026-12-04T00:00:00']
      const instantOf = (text: string, dayEdge: string): string => (text.length === 10 ? `${text}T${dayEdge}` : text)
      const pairs = ends.flatMap((from) => ends.filter((to) => instantOf(to, '24:00:00') >= instantOf(from, '00:00:00')).map((to) => [from, to] as const))
      const AROUND_THE_CLOCK = [{ ordinal: 0, fromTime: '00:00:00', toTime: '00:00:00' }]
      const refused: string[] = []
      for (const milestone of [false, true]) for (const defaultFinishTime of [null, '00:00:00']) for (const isAroundTheClock of [false, true]) for (const [from, to] of pairs) {
        const doc = baseDocument()
        doc.schedule.project.defaultFinishTime = defaultFinishTime
        if (isAroundTheClock) for (const day of doc.schedule.calendars[0].weekDays) Object.assign(day, { dayWorking: true, workingTimes: AROUND_THE_CLOCK })
        const shapes = { plan: { start: from, finish: to }, stop: { actualStart: from, stop: to }, actualFinish: { actualStart: from, actualFinish: to }, both: { actualStart: from, stop: to, actualFinish: to } }
        for (const [name, shape] of Object.entries(shapes)) {
          doc.schedule.tasks = [alphaTask(1, { milestone, ...(name === 'plan' ? {} : { start: '2026-12-01', finish: milestone ? '2026-12-01' : '2026-12-10' }), ...shape })]
          const refusals = betaOpenRefusals(afterJcs4(newestOf(convertWith(doc).ok ? (convertWith(doc) as Obj)['beta'] : undefined).doc))
          if (refusals.length > 0) refused.push(`${name} ${from} to ${to}, milestone ${milestone}, finish time ${defaultFinishTime}, around the clock ${isAroundTheClock}: ${refusals.join('; ')}`)
        }
      }
      expect(refused).toEqual([])
    }, 60_000)

    it.each([
      ['a milestone at 00:00:00', { milestone: true, actualStart: '2026-12-03T00:00:00', stop: '2026-12-03T00:00:00' }, ['2026-12-03T17:00:00', '2026-12-03T17:00:00']],
      ['a milestone that stops at a time of day', { milestone: true, actualStart: '2026-12-03', stop: '2026-12-03T08:00:00' }, ['2026-12-03T08:00:00', '2026-12-03T08:00:00']],
      ['a task of no length at 00:00:00', { actualStart: '2026-12-03T00:00:00', stop: '2026-12-03T00:00:00' }, ['2026-12-03T00:00:00', '2026-12-03T00:00:00']],
      ['a task that starts after the finish time', { actualStart: '2026-12-03T18:00:00', stop: '2026-12-03' }, ['2026-12-03T18:00:00', '2026-12-04T00:00:00']],
      ['a milestone reversed over a night', { milestone: true, actualStart: '2026-12-09T00:00:00', stop: '2026-12-08T17:00:00' }, ['2026-12-09T00:00:00', '2026-12-08T17:00:00']],
      ['a task reversed over a night', { actualStart: '2026-12-04T08:00:00', stop: '2026-12-03T17:00:00' }, ['2026-12-04T08:00:00', '2026-12-03T17:00:00']],
    ])('the actual dates of %s keep the day the alpha GRS showed', (_name, shape, written) => {
      const doc = baseDocument()
      doc.schedule.tasks = [alphaTask(1, { start: '2026-12-01', finish: '2026-12-10', ...shape })]
      const [task] = convert(doc).beta.scheduleData.tasks
      expect([task.actualStart, task.stop]).toEqual(written)
    })

    it('a finish-side value with a time other than 00:00:00 keeps its day and time; an exception toDate keeps 23:59:00', () => {
      const doc = twoTasks()
      doc.schedule.project.defaultFinishTime = '00:00:00'
      doc.schedule.tasks[0] = alphaTask(1, { finish: '2026-12-03T12:30:00', deadline: '2026-12-03T12:30:00' })
      doc.schedule.calendars[0].exceptions = [{ name: 'Holiday', fromDate: '2026-12-24', toDate: '2026-12-25', dayWorking: false, workingTimes: [], carry: {}, carryElements: [] }]
      const { beta } = convert(doc)
      expect([beta.scheduleData.tasks[0].finish, beta.scheduleData.tasks[0].deadline]).toEqual(['2026-12-03T12:30:00', '2026-12-03T12:30:00'])
      expect(JSON.stringify(beta.scheduleData.calendars[0])).toContain('2026-12-25T23:59:00')
    })
  })

  it('IV-14: a task date that is not a date-time is dropped with a DATA LOSS note; the task and its children stay', () => {
    const doc = twoTasks()
    doc.schedule.tasks[0] = alphaTask(1, { start: '2026-02-30T08:00:00', finish: '2026-12-02T17:00:00', deadline: 'soon', actualStart: '2026-12-01T25:00:00' })
    doc.schedule.tasks[1].parentTaskUid = 1
    const { beta, notes } = convert(doc)
    const task = beta.scheduleData.tasks.find((one: Obj) => one.uid === 1)
    expect(task).toMatchObject({ start: '2026-12-02T17:00:00', finish: '2026-12-02T17:00:00' })
    expect(task.deadline).toBeUndefined()
    expect(task.actualStart).toBeUndefined()
    expect(beta.scheduleData.tasks.find((one: Obj) => one.uid === 2).parentTaskUid).toBe(1)
    expect(notes.filter((one) => one.startsWith('DATA LOSS: ') && one.includes('is not a date-time'))).toHaveLength(3)
  })

  it('IV-25: a carried hyperlink address that runs in the page is dropped with its title and a DATA LOSS note', () => {
    const doc = twoTasks()
    doc.schedule.tasks[0].carry = { Priority: '500', Hyperlink: 'Page A', HyperlinkAddress: ' Java\tScript:alert(1)' }
    doc.schedule.tasks[1].carry = { Hyperlink: 'Page B', HyperlinkAddress: 'https://example.com/b' }
    const { beta, notes } = convert(doc)
    const [first, second] = beta.scheduleData.tasks
    expect(first.hyperlinkAddress).toBeUndefined()
    expect(first.hyperlink).toBeUndefined()
    expect(first.grs.passthrough).toEqual({ Priority: '500' })
    expect(second).toMatchObject({ hyperlink: 'Page B', hyperlinkAddress: 'https://example.com/b' })
    expect(notes.filter((one) => one.startsWith('DATA LOSS: '))).toEqual([
      'DATA LOSS: task 1 held a hyperlink that starts with javascript:, vbscript: or data: (" Java\\tScript:alert(1)"); the address and the hyperlink title were dropped',
    ])
  })

  it('IV-25: the DATA LOSS line shows only the first 80 characters of a long address', () => {
    const doc = twoTasks()
    const long = `data:image/png;base64,${'A'.repeat(400)}`
    doc.schedule.tasks[0].carry = { HyperlinkAddress: long }
    const { notes } = convert(doc)
    const line = notes.find((one) => one.startsWith('DATA LOSS: task 1 held a hyperlink'))
    expect(line).toContain(`("${long.slice(0, 80)}...")`)
    expect(line).not.toContain(long.slice(0, 81))
  })

  it('a task that is its own parent is still refused: the alpha GRS refused it too (IV-4)', () => {
    const doc = twoTasks()
    doc.schedule.tasks[0].parentTaskUid = 1
    expect(convertWith(doc)).toMatchObject({ ok: false, reason: 'invalidAlphaDocument' })
  })
})

// Section: DFC-4029 guard
// Spec: IMPS-2269
describe('every refusal carries the place of the fault without quoting the schedule', () => {
  const BAD = 'SECRET text'
  const H1 = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
  const C1 = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc'
  const exception = (more: Obj): Obj => ({
    ordinal: 0, name: 'Closed', fromDate: '2026-12-07T00:00:00', toDate: '2026-12-07T23:59:00', dayWorking: false, recurrenceKind: 1,
    workingTimes: [], carry: {}, carryElements: [], ...more,
  })
  const highlightBox = (more: Obj): Obj => ({
    id: H1, start: '2026-12-01T00:00:00', finish: '2026-12-05T00:00:00', topTaskGroupId: G1, bottomTaskGroupId: G1,
    strokeColor: null, cornerRadiusPx: null, strokeWidthPx: null, fillColor: null, fillTransparencyPercent: null, ...more,
  })
  const commentBox = (more: Obj): Obj => ({
    id: C1, leaderShapeKind: null, text: 'note', anchorDate: '2026-12-03T00:00:00', anchorTaskGroupId: G1, bodyOffsetPx: null,
    anchorBandFraction: null, anchorTaskUid: null, anchorTaskFigure: null, anchorHighlightBoxId: null, anchorSnapPoint: null,
    strokeColor: null, strokeWidthPx: null, fillColor: null, fillTransparencyPercent: null, textColor: null, fontSizePx: null, ...more,
  })
  const at = (doc: unknown, pointer: string): unknown =>
    pointer.split('/').slice(1).reduce((node: any, key) => node?.[key.replaceAll('~1', '/').replaceAll('~0', '~')], doc)

  // Why: each message is the one the converter printed before it carried a fault.
  const CASES: { label: string; row: string; spoil: (doc: Obj) => void; message: string }[] = [
    {
      label: 'project.startDate', row: '/schedule/project', message: 'project.startDate holds the date-time "SECRET text", which the GRS JSON 2.0.0 shape cannot hold (the GRS JSON 2.0.0 shape needs YYYY-MM-DDTHH:MM:SS with a four-digit year).',
      spoil: (doc) => {
        doc.schedule.project.startDate = BAD
      },
    },
    {
      label: 'project.defaultStartTime', row: '/schedule/project', message: 'project.defaultStartTime holds the time "SECRET text", which the GRS JSON 2.0.0 shape cannot hold (the GRS JSON 2.0.0 shape needs HH:MM:SS).',
      spoil: (doc) => {
        doc.schedule.project.defaultStartTime = BAD
      },
    },
    {
      label: 'project.scheduleDataTimeZone', row: '/schedule/project', message: 'The time zone "SECRET text" is not an alpha time zone key.',
      spoil: (doc) => {
        doc.schedule.project.scheduleDataTimeZone = BAD
      },
    },
    {
      label: 'documentStamp.fileSavedAt', row: '/documentStamp', message: 'documentStamp.fileSavedAt holds the UTC time "SECRET text", which the GRS JSON 2.0.0 shape cannot hold.',
      spoil: (doc) => {
        doc.documentStamp.fileSavedAt = BAD
      },
    },
    {
      label: 'changeLog[1].changedAt', row: '/changeLog/1', message: 'changeLog.changedAt holds the UTC time "SECRET text", which the GRS JSON 2.0.0 shape cannot hold.',
      spoil: (doc) => {
        doc.changeLog = [
        { ordinal: 0, editedBy: 'user', explanation: 'First', changedAt: '2026-10-01T00:00:00Z' },
        { ordinal: 1, editedBy: 'user', explanation: 'Second', changedAt: BAD },
      ]
      },
    },
    {
      label: 'a task group id', row: '/schedule/taskGroups/1', message: 'A task group id holds ["SECRET text"], which is not a UUID.',
      spoil: (doc) => {
        doc.schedule.taskGroups.push(alphaGroup(G2, { id: [BAD], order: 1 }))
      },
    },
    {
      label: 'a calendar exception fromDate', row: '/schedule/calendars/0', message: 'calendar 1 exception fromDate holds the date-time "SECRET text", which the GRS JSON 2.0.0 shape cannot hold (the GRS JSON 2.0.0 shape needs YYYY-MM-DDTHH:MM:SS with a four-digit year).',
      spoil: (doc) => {
        doc.schedule.calendars[0].exceptions = [exception({ fromDate: BAD })]
      },
    },
    {
      label: 'a calendar exception working time', row: '/schedule/calendars/0', message: 'calendar 1 exception fromTime holds the time "SECRET text", which the GRS JSON 2.0.0 shape cannot hold (the GRS JSON 2.0.0 shape needs HH:MM:SS).',
      spoil: (doc) => {
        doc.schedule.calendars[0].exceptions = [
        exception({ dayWorking: true, workingTimes: [{ ordinal: 0, fromTime: BAD, toTime: '12:00:00' }] }),
      ]
      },
    },
    {
      label: 'a baseline start', row: '/schedule/baselineTasks/0', message: 'The baseline start of task 1 holds the date-time "SECRET text", which the GRS JSON 2.0.0 shape cannot hold (the GRS JSON 2.0.0 shape needs YYYY-MM-DDTHH:MM:SS with a four-digit year).',
      spoil: (doc) => {
        doc.schedule.baselineTasks = [{ uid: 1, name: 'B', start: BAD, finish: '2026-12-02T17:00:00', milestone: false }]
      },
    },
    {
      label: 'a highlight box start', row: '/schedule/highlightBoxes/0', message: 'The start of highlight box aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa holds the date-time "SECRET text", which the GRS JSON 2.0.0 shape cannot hold (the GRS JSON 2.0.0 shape needs YYYY-MM-DDTHH:MM:SS with a four-digit year).',
      spoil: (doc) => {
        doc.schedule.highlightBoxes = [highlightBox({ start: BAD })]
      },
    },
    {
      label: 'a comment box anchorDate', row: '/schedule/commentBoxes/0', message: 'The anchor date of comment box cccccccc-cccc-4ccc-8ccc-cccccccccccc holds the date-time "SECRET text", which the GRS JSON 2.0.0 shape cannot hold (the GRS JSON 2.0.0 shape needs YYYY-MM-DDTHH:MM:SS with a four-digit year).',
      spoil: (doc) => {
        doc.schedule.commentBoxes = [commentBox({ anchorDate: BAD })]
      },
    },
  ]

  it.each(CASES)('IMPS-2269: a bad value in $label is refused at its row and the fault does not quote it', ({ row, spoil, message }) => {
    const doc = baseDocument()
    spoil(doc)
    const refused = convertWith(doc)
    if (refused.ok) throw new Error('the converter accepted the value')
    expect(refused.message).toBe(message)
    expect(refused.fault).toEqual({ jsonPointer: expect.any(String), message: expect.stringMatching(/\S/) })
    expect(refused.fault.message).not.toContain('SECRET')
    const { jsonPointer } = refused.fault
    expect(jsonPointer === row || jsonPointer.startsWith(`${row}/`), jsonPointer).toBe(true)
    expect(JSON.stringify(at(doc, jsonPointer))).toContain(BAD)
  })

  const baseline = (uid: number, more: Obj = {}): Obj => ({ uid, name: 'B', start: '2026-12-01T08:00:00', finish: '2026-12-02T17:00:00', milestone: false, ...more })
  const threeTasks = (): Obj => {
    const doc = baseDocument()
    doc.schedule.tasks.push(alphaTask(2), alphaTask(3))
    doc.schedule.taskGroupMembers.push({ taskUid: 2, taskGroupId: G1 }, { taskUid: 3, taskGroupId: G1 })
    return doc
  }

  it.each([
    { second: 'repeats the uid of the first and is dropped', uid: 1, kept: 1 },
    { second: 'is kept (no row dropped)', uid: 3, kept: 2 },
  ])('IMPS-2269: the second baseline row $second -- the fault points at /schedule/baselineTasks/2, the row as given', ({ uid, kept }) => {
    const doc = threeTasks()
    doc.schedule.baselineTasks = [baseline(1), baseline(uid)]
    expect(convert(structuredClone(doc)).beta.scheduleData.baselineTasks, 'premise: the rows the converter keeps').toHaveLength(kept)
    doc.schedule.baselineTasks.push(baseline(2, { start: BAD }))

    const refused = convertWith(doc)

    if (refused.ok) throw new Error('the converter accepted the value')
    expect(refused.fault.jsonPointer.replace(/\/start$/, '')).toBe('/schedule/baselineTasks/2')
    expect(refused.fault.message).not.toContain('SECRET')
  })

  // Why: the converter repairs these values as the alpha GRS drew them, so no refusal and no fault arises.
  it.each<[string, (doc: Obj) => void]>([
    ['a task group parentId', (doc) => { doc.schedule.taskGroups.push(alphaGroup(G2, { parentId: BAD, order: 1 })) }],
    ['a taskGroupMembers taskGroupId', (doc) => { doc.schedule.taskGroupMembers[0].taskGroupId = BAD }],
    ['a task uid that is text', (doc) => { doc.schedule.tasks = [alphaTask(1, { uid: BAD })] }],
  ])('DFC-4029: a bad value in %s is repaired, not refused, and the output does not hold it', (_label, spoil) => {
    const doc = baseDocument()
    spoil(doc)
    expect(JSON.stringify(convert(doc).beta)).not.toContain('SECRET')
  })

  it.each([
    ['a value that is not an object', 3],
    ['a document without a schemaVersion', { schedule: {} }],
    ['a document of another schemaVersion', { ...baseDocument(), schemaVersion: BAD }],
  ])('IMPS-2269: %s is refused with a fault that does not quote it', (_label, doc) => {
    const refused = convertWith(doc)
    if (refused.ok) throw new Error('the converter accepted the value')
    expect(refused.fault).toEqual({ jsonPointer: expect.any(String), message: expect.stringMatching(/\S/) })
    expect(refused.fault.message).not.toContain('SECRET')
    expect(at(doc, refused.fault.jsonPointer)).toBeDefined()
  })
})

// Why: a new T-220 row or foreign key fails here until a case above, or proof the alpha GRS refused it, is added.
describe('DFC-4029 guard: every beta refusal rule is answered for', () => {
  const ALPHA_REFUSED_TOO = 'the alpha GRS refused such a file too (checked by the differential run)'
  const RULES: Record<string, string> = {
    'IV-1': 'IV-1: repeated uids and ids',
    'IV-2': 'every foreign key below',
    'IV-3': 'pinnedOf drops a pinned task group the document does not hold',
    'IV-4': ALPHA_REFUSED_TOO,
    'IV-5': 'IV-2 / IV-18 / IV-5 case',
    'IV-6': 'IV-2 / IV-6 case',
    'IV-7': 'IV-7 case',
    'IV-9': 'IV-9 case',
    'IV-10': ALPHA_REFUSED_TOO,
    'IV-11': ALPHA_REFUSED_TOO,
    'IV-12': 'IV-12 case',
    'IV-14': 'IV-14 case (a task date that is not a date-time); a day out of range is dropped by the beta open as by the alpha one',
    'IV-15': 'IV-15 case',
    'IV-16': 'the settings rules clamp to the beta bounds (scale names cases)',
    'IV-17': ALPHA_REFUSED_TOO,
    'IV-18': 'IV-2 / IV-18 / IV-5 case',
    'IV-19': 'IV-19 case; a reversed day range is sorted (R6)',
    'IV-20': 'IV-20 case',
    'IV-21': ALPHA_REFUSED_TOO,
    'IV-22': 'convertTaskStyle writes the shape from Task.milestone',
    'IV-23': 'convertTask writes a style for every task',
    'IV-24': ALPHA_REFUSED_TOO,
    'IV-25': 'IV-25 case (a carried hyperlink address that runs in the page)',
    'IV-29': 'step JCS-4 writes a repeated pin once (JCR-57 cases of relocate-settings-in-2.test.ts)',
  }
  const FOREIGN_KEYS: Record<string, string> = {
    'Assignment.resourceUid -> Resource.uid': 'assignment case',
    'Assignment.taskUid -> Task.uid': 'assignment case',
    'Calendar.baseCalendarUid -> Calendar.uid': 'calendar references case',
    'HighlightBox.firstTaskGroupId -> TaskGroup.id': 'convertHighlightBoxes drops a box whose task group is missing',
    'HighlightBox.lastTaskGroupId -> TaskGroup.id': 'convertHighlightBoxes drops a box whose task group is missing',
    'LeaderTarget.highlightBoxId -> HighlightBox.id': 'REVIEW-1 a3 (F11)',
    'LeaderTarget.taskGroupId -> TaskGroup.id': 'freePointOf',
    'LeaderTarget.taskUid -> Task.uid': 'REVIEW-1 a3 (F11)',
    'PredecessorLink.predecessorUid -> Task.uid': 'dependency case',
    'Project.calendarUid -> Calendar.uid': 'calendar references case',
    'Resource.calendarUid -> Calendar.uid': 'calendar references case',
    'Task.grs.taskGroupId -> TaskGroup.id': 'IV-2 / IV-6 case',
    'Task.parentTaskUid -> Task.uid': 'IV-2 / IV-6 case',
    'TaskGroup.parentTaskGroupId -> TaskGroup.id': 'IV-2 / IV-18 / IV-5 case',
    'TaskGroup.representativeTaskUid -> Task.uid': 'derived-from case',
  }
  it('the table T-220 rows the beta GRS refuses under are the ones listed here', () => {
    const source = readFileSync(join(ROOT, 'src/entity/document-model/schedule/schedule-invariants.ts'), 'utf8')
    // Why: any spelling of a row key counts, one line or many (a one-line row slipped past an anchored match).
    const rows = [...new Set([...source.matchAll(/\brow:\s*['"`](IV-\d+)['"`]/g)].map((hit) => hit[1]))]
    expect(rows.sort()).toEqual(Object.keys(RULES).sort())
  })
  it('the beta foreign keys are the ones listed here', async () => {
    const { ENTITY_ROWS } = await import('../../../src/entity/document-model/schedule/schedule-entities')
    const keys = ENTITY_ROWS.flatMap((entry) => entry.foreignKeys.map((key) => `${entry.entity}.${key.fromColumn} -> ${key.child}.${key.toColumn}`))
    expect(keys.sort()).toEqual(Object.keys(FOREIGN_KEYS).sort())
  })
})
