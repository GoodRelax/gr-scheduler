// File: alpha-to-beta.test: the alpha-to-beta GRS JSON converter, checked against the frozen beta schema.

import { execFileSync } from 'node:child_process'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { Ajv2020 } from 'ajv/dist/2020.js'
import { describe, expect, it } from 'vitest'

import { createHash } from 'node:crypto'

import { ALPHA_SCHEMA_VERSION, convertAlphaToBeta } from '../../../tools/grs-json-converter/alpha-to-beta.mjs'

type Obj = Record<string, any>

const ROOT = process.cwd()
const read = (path: string): any => JSON.parse(readFileSync(join(ROOT, path), 'utf8'))

const betaSchema = read('studies/76-grs-json-beta-shape/terms/grs-json-beta.schema.json')
const alphaSchema = read('tools/grs-json-converter/alpha-grs-document.schema.json')
const ajv = new Ajv2020({ allErrors: true, strict: false, logger: false })
const validateBeta = ajv.compile(betaSchema)

// Why: REVIEW-1 F1 -- the beta version has one source, the last x-grsChanges row of the GENERATED schema
// (its manuscript is docs/spec/_source/grs-json-changes.json); the frozen study schema is never edited.
const generatedChanges: Obj[] = read('docs/spec/_source/grs-document.schema.json')['x-grsChanges'] ?? []
const BETA_VERSION: string | undefined = generatedChanges[generatedChanges.length - 1]?.version
// Only so that the other tests can run while the row is missing; the version tests below fail then.
const conversionVersion = BETA_VERSION ?? '1970-01-01T00:00:00Z'
const convertWith = (alpha: unknown) => convertAlphaToBeta(alpha, conversionVersion)
const MISSING_ROW = 'docs/spec/_source/grs-document.schema.json has no x-grsChanges row: the CR-851 row must land (grs-json-changes.json, npm run gen:schema) before the converter has a beta schemaVersionUtc'

const errorsOf = (beta: unknown): string[] => {
  if (validateBeta(beta)) return []
  return (validateBeta.errors ?? []).slice(0, 10).map((e) => `${e.instancePath || '/'} ${e.message ?? ''} ${JSON.stringify(e.params)}`)
}

// Why: JDG-3714 -- keys are written in the order of the schema's properties. Walks the
// output beside the schema and returns every object whose keys break that order.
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
  return { beta: result.beta as Obj, notes: result.notes }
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

// Why: CR-851 rewrote src/framework/single-html-shell/empty-document.json as beta; the converter's input
// is its alpha form, written here as it stood before the reshape (git 6951ac698~1).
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


// Why: the shipped empty document is beta now (CR-851); its case converts the alpha copy above.
const EMPTY_DOCUMENT = 'src/framework/single-html-shell/empty-document.json'

describe('every alpha file the repository holds converts to a valid beta document', () => {
  const files = [
    ...readdirSync(join(ROOT, 'demo/server-sync/schedule-data')).filter((f) => f.endsWith('.json')).map((f) => `demo/server-sync/schedule-data/${f}`),
    ...readdirSync(join(ROOT, 'docs/about/samples')).filter((f) => f.endsWith('.json')).map((f) => `docs/about/samples/${f}`),
    'docs/guides/schedule-to-grs-json/grs-skeleton.json',
    EMPTY_DOCUMENT,
    // Retired by CR-851: the shipped file is beta now, and no alpha copy is kept in the tree
    'plan/gr-scheduler-plan.json',
  ]
  it.each(files)('%s', (file) => {
    const alpha = file === EMPTY_DOCUMENT ? alphaEmptyDocument() : read(file)
    const { beta } = convert(alpha)
    expect(beta.scheduleData.tasks?.length ?? 0).toBe(alpha.schedule.tasks.length)
    expect(beta.scheduleData.taskGroups?.length ?? 0).toBe(alpha.schedule.taskGroups.length)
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
    expect(convertWith({ schemaVersionUtc: '2026-11-25T00:00:00Z', scheduleData: {} })).toMatchObject({ ok: false, reason: 'notAlphaDocument' })
  })
  it('refuses a task that is in no task group', () => {
    const noGroup = baseDocument()
    noGroup.schedule.taskGroupMembers = []
    expect(convertWith(noGroup)).toMatchObject({ ok: false, reason: 'invalidAlphaDocument' })
  })
  it('refuses to run without a beta schemaVersionUtc (the module holds no copy of it)', () => {
    expect(() => convertAlphaToBeta(baseDocument(), undefined as unknown as string)).toThrow(TypeError)
    expect(() => convertAlphaToBeta(baseDocument(), '2026-11-25')).toThrow(TypeError)
  })
})

describe('versions and the mapping table', () => {
  it('writes the schemaVersionUtc of the last x-grsChanges row of the generated schema', () => {
    expect(BETA_VERSION ?? '', MISSING_ROW).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/)
    expect(convert(baseDocument()).beta.schemaVersionUtc).toBe(BETA_VERSION)
    expect(alphaSchema.properties.schemaVersion.const).toBe(ALPHA_SCHEMA_VERSION)
  })
  it('the converter page carries that same version', () => {
    expect(BETA_VERSION, MISSING_ROW).toBeDefined()
    const page = readFileSync(join(ROOT, 'docs/download/grs-json-alpha-to-beta-converter.html'), 'utf8')
    expect(page).toContain(`var BETA_SCHEMA_VERSION_UTC = ${JSON.stringify(BETA_VERSION)};`)
  })
  it('MAPPING.md has one row for every key of the alpha schema', () => {
    const out = execFileSync('python', [join(ROOT, 'tools/grs-json-converter/check_mapping.py')], { encoding: 'utf8' })
    expect(out).toContain('alpha schema keys: 236; mapping rows: 236')
  })
  it('the converter page is not stale', () => {
    const out = execFileSync('python', [join(ROOT, 'tools/grs-json-converter/build_converter_html.py'), '--check'], { encoding: 'utf8' })
    expect(out).toContain('up to date')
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
    expect(box.style).toEqual({ fill: { color: { type: 'theme' }, opacityPercent: 0 } })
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
      { uid: 2, taskUid: 1, resourceUid: -65535, carry: { Units: '1' }, carryElements: [] },
    ]
    const data = convert(doc).beta.scheduleData
    expect(data.resources).toEqual([{ uid: 1, name: 'Analyst A', type: 1 }])
    expect(data.passthroughResources).toEqual([{ mspdiElement: { UID: '0', Name: 'Unassigned', Type: '1', IsCostResource: '0', IsNull: '0' } }])
    expect(data.assignments).toEqual([{ uid: 1, taskUid: 1, resourceUid: 1 }])
    expect(data.passthroughAssignments).toEqual([{ precedingAssignmentUid: 1, mspdiElement: { UID: '2', TaskUID: '1', ResourceUID: '-65535', Units: '1' } }])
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

// Why: REVIEW-1 (tools/grs-json-converter/REVIEW-1.md) -- the reviewer's adversarial inputs a1..a8, each valid
// under the pinned alpha schema, and the readings that make the first beta picture the alpha picture.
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
    const doc = withTasks(baseDocument(), [alphaTask(1, { start: null, finish: null }), alphaTask(2, { start: '2026-12-03T09:00:00' })])
    expect(convert(doc).beta.scheduleData.tasks[0].start).toBe('2026-12-02T17:00:00')
    const none = withTasks(baseDocument(), [alphaTask(1, { start: null, finish: null })])
    const refused = convertWith(none)
    expect(refused).toMatchObject({ ok: false, reason: 'unconvertibleValue' })
    expect((refused as { message: string }).message).toContain('no date to put in their place')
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
    expect(reversed.notes.join('\n')).toContain('pulled to its first day')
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
    expect(notes.join('\n')).toContain('written at its alpha fallback point')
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

  it('a7 (F10): a task or a calendar uid outside the range is renumbered above every uid in use, with every reference', () => {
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
    expect(data.tasks[0].calendarUid).toBe(5)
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
    // R12: SHA-256 of "grs-alpha-to-beta importSessionId\n<sourceProjectId>\n<JSON of the alpha document>",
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
