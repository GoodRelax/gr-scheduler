// File: alpha-to-beta.test: the alpha-to-beta GRS JSON converter, checked against the frozen beta schema.

import { execFileSync } from 'node:child_process'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { Ajv2020 } from 'ajv/dist/2020.js'
import { describe, expect, it } from 'vitest'

import {
  ALPHA_SCHEMA_VERSION,
  BETA_SCHEMA_VERSION_UTC,
  convertAlphaToBeta,
} from '../../../tools/grs-json-converter/alpha-to-beta.mjs'

type Obj = Record<string, any>

const ROOT = process.cwd()
const read = (path: string): any => JSON.parse(readFileSync(join(ROOT, path), 'utf8'))

const betaSchema = read('studies/76-grs-json-beta-shape/terms/grs-json-beta.schema.json')
const alphaSchema = read('tools/grs-json-converter/alpha-grs-document.schema.json')
const ajv = new Ajv2020({ allErrors: true, strict: false, logger: false })
const validateBeta = ajv.compile(betaSchema)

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
  const result = convertAlphaToBeta(alpha)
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

const baseDocument = (): Obj => {
  const doc = read('src/framework/single-html-shell/empty-document.json')
  doc.schedule.taskGroups = [alphaGroup(G1)]
  doc.schedule.tasks = [alphaTask(1)]
  doc.schedule.taskGroupMembers = [{ taskUid: 1, taskGroupId: G1 }]
  doc.schedule.taskVisuals = [visual(1)]
  return doc
}

const groupById = (beta: Obj, id: string): Obj => beta.scheduleData.taskGroups.find((g: Obj) => g.id === id)


describe('every alpha file the repository holds converts to a valid beta document', () => {
  const files = [
    ...readdirSync(join(ROOT, 'demo/server-sync/schedule-data')).filter((f) => f.endsWith('.json')).map((f) => `demo/server-sync/schedule-data/${f}`),
    ...readdirSync(join(ROOT, 'docs/about/samples')).filter((f) => f.endsWith('.json')).map((f) => `docs/about/samples/${f}`),
    'docs/guides/schedule-to-grs-json/grs-skeleton.json',
    'src/framework/single-html-shell/empty-document.json',
    'src/framework/single-html-shell/startup-template.json',
    'tests/fixtures/measuring-document.json',
    'plan/gr-scheduler-plan.json',
  ]
  it.each(files)('%s', (file) => {
    const alpha = read(file)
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
      expect(convertAlphaToBeta(value)).toMatchObject({ ok: false, reason: 'notAnObject' })
    }
  })
  it('refuses a missing or wrong schemaVersion, and a beta document, in plain English', () => {
    const missing = convertAlphaToBeta({ schedule: {} })
    expect(missing).toMatchObject({ ok: false, reason: 'notAlphaDocument' })
    expect((missing as { message: string }).message).toContain('no schemaVersion')
    const wrong = convertAlphaToBeta({ ...baseDocument(), schemaVersion: '2026-01-01T00:00:00Z' })
    expect((wrong as { message: string }).message).toContain(ALPHA_SCHEMA_VERSION)
    expect(convertAlphaToBeta({ schemaVersionUtc: '2026-11-25T00:00:00Z', scheduleData: {} })).toMatchObject({ ok: false, reason: 'notAlphaDocument' })
  })
  it('refuses a task that the beta cannot hold: no task group, no start', () => {
    const noGroup = baseDocument()
    noGroup.schedule.taskGroupMembers = []
    expect(convertAlphaToBeta(noGroup)).toMatchObject({ ok: false, reason: 'invalidAlphaDocument' })
    const noStart = baseDocument()
    noStart.schedule.tasks[0].start = null
    expect(convertAlphaToBeta(noStart)).toMatchObject({ ok: false, reason: 'unconvertibleValue' })
  })
})

describe('versions and the mapping table', () => {
  it('writes the schemaVersionUtc of the last x-grsChanges element of the frozen schema', () => {
    const changes = betaSchema['x-grsChanges']
    expect(BETA_SCHEMA_VERSION_UTC).toBe(changes[changes.length - 1].version)
    expect(convert(baseDocument()).beta.schemaVersionUtc).toBe(BETA_SCHEMA_VERSION_UTC)
    expect(alphaSchema.properties.schemaVersion.const).toBe(ALPHA_SCHEMA_VERSION)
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
    expect(box.style).toEqual({ cornerRadiusPx: 4, fill: { color: { type: 'theme' }, opacityPercent: 0 } })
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
  it('a highlight box covers firstDay..lastDay with both ends included; an end at midnight closes the day before', () => {
    const doc = baseDocument()
    doc.schedule.highlightBoxes = [
      { id: G2, start: '2026-12-01T00:00:00', finish: '2026-12-05T00:00:00', topTaskGroupId: G1, bottomTaskGroupId: G1, strokeColor: null, cornerRadiusPx: 2, strokeWidthPx: 3, fillColor: 'red', fillTransparencyPercent: 25 },
      { id: G3, start: '2026-12-01T00:00:00', finish: '2026-12-04T23:59:00', topTaskGroupId: G1, bottomTaskGroupId: G1, strokeColor: null, cornerRadiusPx: null, strokeWidthPx: null, fillColor: null, fillTransparencyPercent: null },
    ]
    const [a, b] = convert(doc).beta.scheduleData.highlightBoxes
    expect([a.firstDay, a.lastDay, b.firstDay, b.lastDay]).toEqual(['2026-12-01', '2026-12-04', '2026-12-01', '2026-12-04'])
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
