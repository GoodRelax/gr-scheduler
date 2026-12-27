// File: cr-851-vertical-zoom-steps-and-beta-files.contract.test: CR-851 spec-only cases: the vertical zoom step pulled in from CR-853 (CR-851 5.1) and the beta files it writes (S-76, S-629, FR-055).

import { readRepoFile } from '../spec-files'
import { join } from 'node:path'

import { Ajv2020 } from 'ajv/dist/2020.js'
import { afterEach, describe, expect, it } from 'vitest'

import { installAgentApi } from '../../src/adapter/agent-api-endpoint/agent-api-endpoint'
import type { Document } from '../../src/entity/document-model/document/document'
import { taskGroupDocument, TEMPLATE, type TaskGroupSeed } from '../unit/cr-541-stage'
import { keyOfRow } from './cr-610-file-flow-stage'
import { exportStage, restoreAnimationFrames, templateDocument, type ExportStage } from './w3-t3-frame-stage'

afterEach(restoreAnimationFrames)

type ShowMode = NonNullable<TaskGroupSeed['showMode']>
type VerticalZoom = { readonly ratio?: number; readonly automaticallyShownDepth?: number }

// Why: the frozen study schema keeps the pre-release root keys that CR-905 renamed (JDG-4704); the published
// schema is the beta shape a save must fit (FR-024).
const BETA_SCHEMA = JSON.parse(
  readRepoFile(join(process.cwd(), 'docs', 'spec', '_source', 'grs-document.schema.json'), 'utf8'),
) as Record<string, unknown>
const validateBeta = new Ajv2020({ allErrors: true, strict: false, logger: false }).compile(BETA_SCHEMA)

// Spec: S-53
const ZOOM_STEP = 1.1
// Spec: S-76
const RATIO_CEILING = 240
const ZOOM_OUT = 'IC-14'
const ZOOM_IN = 'IC-15'
const FIT = 'IC-10'
const UNDO = 'IC-5'
const SAVE = keyOfRow('SK-11')

// Spec: T-328, S-629
// Why: G1 > G2 > G3 is three deep, G4 is a top-level leaf; every depth 1..3 draws a different set of task groups.
const uuidOf = (n: number): string => `00000000-0000-4000-8000-00000000000${n}`
const [G1, G2, G3, G4] = [uuidOf(1), uuidOf(2), uuidOf(3), uuidOf(4)] as const
const TREE: readonly { readonly id: string; readonly parentId: string | null }[] = [
  { id: G1, parentId: null },
  { id: G2, parentId: G1 },
  { id: G3, parentId: G2 },
  { id: G4, parentId: null },
]

function stageOf(verticalZoom: VerticalZoom, modes: Readonly<Record<string, ShowMode>> = {}): ExportStage {
  const rows = TREE.map((row) => ({ ...row, ...(modes[row.id] === undefined ? {} : { showMode: modes[row.id] }) }))
  return exportStage(taskGroupDocument(rows, { verticalZoom }) as unknown as Document)
}

const zoomOf = (stage: ExportStage): VerticalZoom =>
  ((stage.loop.document().documentSettings as unknown as { verticalZoom?: VerticalZoom }).verticalZoom ?? {}) as VerticalZoom
const modesOf = (stage: ExportStage): Record<string, ShowMode> =>
  Object.fromEntries(((stage.loop.document().scheduleData as any).taskGroups ?? []).map((g: any) => [g.id, g.showMode ?? 'automatic']))

async function savedJson(stage: ExportStage): Promise<any> {
  await stage.press(SAVE)
  const last = stage.written[stage.written.length - 1]
  if (last === undefined) throw new Error('premise: SK-11 wrote a file')
  return JSON.parse(new TextDecoder().decode(last.bytes))
}

const schemaErrorsOf = (document: unknown): string =>
  validateBeta(document) ? '' : JSON.stringify((validateBeta.errors ?? []).slice(0, 5))

describe('CR-851 5.1 (CR-853 0 (3) item 2): a zoomed-out document is a valid beta file', () => {
  it('S-76 / S-629: zoomed out to the end with IC-14, the SK-11 save validates against the published beta schema, ratio 1..240, depth 1..5', async () => {
    const stage = stageOf({ ratio: 1.5, automaticallyShownDepth: 3 })
    for (let turn = 0; turn < 20; turn += 1) await stage.take(ZOOM_OUT)
    const saved = await savedJson(stage)
    expect(schemaErrorsOf(saved)).toBe('')
    const zoom = saved.documentSettings?.verticalZoom ?? {}
    expect(zoom.ratio ?? 1).toBeGreaterThanOrEqual(1)
    expect(zoom.ratio ?? 1).toBeLessThanOrEqual(RATIO_CEILING)
    expect(zoom.automaticallyShownDepth).toBeGreaterThanOrEqual(1)
    expect(zoom.automaticallyShownDepth).toBeLessThanOrEqual(5)
  })

  it('S-76 / AM-12: the same zoomed-out document read by the Agent API exportJson validates against the published beta schema', async () => {
    const stage = stageOf({ ratio: 1.5, automaticallyShownDepth: 3 })
    for (let turn = 0; turn < 20; turn += 1) await stage.take(ZOOM_OUT)
    const api = installAgentApi({
      ...stage.loop.agentApiSeams(),
      writerName: 'cr-851 zoom tester',
      '$schema': TEMPLATE['$schema'],
      schemaVersion: TEMPLATE.grsJsonVersion,
    } as never)
    const outcome = api.exportJson()
    expect(outcome.isAccepted).toBe(true)
    if (!outcome.isAccepted) return
    const exported = JSON.parse(outcome.exportedContent)
    expect(schemaErrorsOf(exported)).toBe('')
    expect(exported.documentSettings?.verticalZoom?.ratio ?? 1).toBeGreaterThanOrEqual(1)
  })

  it('S-76 / FR-055: a fit (IC-10) then the SK-11 save validates against the published beta schema and lands ratio 1', async () => {
    const stage = stageOf({ ratio: 3, automaticallyShownDepth: 1 })
    await stage.take(FIT)
    const saved = await savedJson(stage)
    expect(schemaErrorsOf(saved)).toBe('')
    expect(saved.documentSettings?.verticalZoom?.ratio ?? 1).toBe(1)
  })
})

describe('CR-851 5.1 (CR-853 0 (3) item 4): one vertical zoom step', () => {
  it('zoom-out from ratio 1.5, depth 3: the ratio shrinks by S-53 to exactly 1 with the depth kept, then the depth steps 3 -> 2 -> 1, then ZE-2 writes nothing', async () => {
    const stage = stageOf({ ratio: 1.5, automaticallyShownDepth: 3 })
    await stage.take(ZOOM_OUT)
    expect(zoomOf(stage).ratio).toBeCloseTo(1.5 / ZOOM_STEP, 6)
    expect(zoomOf(stage).automaticallyShownDepth).toBe(3)
    let guard = 0
    while ((zoomOf(stage).ratio ?? 1) > 1 && guard < 20) {
      expect(zoomOf(stage).automaticallyShownDepth, 'the depth waits for ratio 1').toBe(3)
      await stage.take(ZOOM_OUT)
      guard += 1
    }
    expect(zoomOf(stage).ratio ?? 1, 'the floor is exactly 1').toBe(1)
    expect(zoomOf(stage).automaticallyShownDepth).toBe(3)
    await stage.take(ZOOM_OUT)
    expect(zoomOf(stage)).toMatchObject({ automaticallyShownDepth: 2 })
    await stage.take(ZOOM_OUT)
    expect(zoomOf(stage)).toMatchObject({ automaticallyShownDepth: 1 })
    // Step: at the end the input writes nothing (ZE-2)
    const before = JSON.stringify(stage.loop.document())
    await stage.take(ZOOM_OUT)
    expect(JSON.stringify(stage.loop.document())).toBe(before)
  })

  it('zoom-in from depth 1, ratio 1: depth 2, depth 3, then the ratio grows by S-53 (1.1, 1.21)', async () => {
    const stage = stageOf({ ratio: 1, automaticallyShownDepth: 1 })
    await stage.take(ZOOM_IN)
    expect(zoomOf(stage).automaticallyShownDepth).toBe(2)
    expect(zoomOf(stage).ratio ?? 1).toBe(1)
    await stage.take(ZOOM_IN)
    expect(zoomOf(stage).automaticallyShownDepth).toBe(3)
    await stage.take(ZOOM_IN)
    expect(zoomOf(stage).ratio).toBeCloseTo(ZOOM_STEP, 6)
    await stage.take(ZOOM_IN)
    expect(zoomOf(stage).ratio).toBeCloseTo(ZOOM_STEP * ZOOM_STEP, 6)
  })

  it('a depth whose drawn task groups equal the current ones is skipped: in a tree 3 deep, zoom-in at depth 3 grows the ratio and never writes depth 4 or 5', async () => {
    const stage = stageOf({ ratio: 1, automaticallyShownDepth: 3 })
    for (let turn = 0; turn < 3; turn += 1) {
      await stage.take(ZOOM_IN)
      expect(zoomOf(stage).automaticallyShownDepth).toBe(3)
    }
    expect(zoomOf(stage).ratio).toBeCloseTo(ZOOM_STEP ** 3, 6)
  })

  it('ZE-3: once zoom-in stops the ratio at its ceiling (at most S-76 240), one more zoom-in writes nothing', async () => {
    const stage = stageOf({ ratio: 100, automaticallyShownDepth: 3 })
    let last = -1
    for (let turn = 0; turn < 80 && zoomOf(stage).ratio !== last; turn += 1) {
      last = zoomOf(stage).ratio ?? 1
      await stage.take(ZOOM_IN)
    }
    expect(zoomOf(stage).ratio ?? 1).toBeLessThanOrEqual(RATIO_CEILING)
    const before = JSON.stringify(stage.loop.document())
    await stage.take(ZOOM_IN)
    expect(JSON.stringify(stage.loop.document())).toBe(before)
  })
})

describe('T-328 verticalZoomInRequested / FR-018: the zoom and the show modes (JDG-3663, JDG-3674)', () => {
  it('a vertical zoom-in (IC-15) turns hiddenUntilZoomIn to automatic and leaves hidden and shown, in one undo step', async () => {
    const start = { [G2]: 'hiddenUntilZoomIn', [G3]: 'hidden', [G4]: 'shown' } as const
    const stage = stageOf({ ratio: 1, automaticallyShownDepth: 3 }, start)
    await stage.take(ZOOM_IN)
    expect(modesOf(stage)).toEqual({ [G1]: 'automatic', [G2]: 'automatic', [G3]: 'hidden', [G4]: 'shown' })
    await stage.take(UNDO)
    expect(modesOf(stage)).toEqual({ [G1]: 'automatic', ...start })
  })

  it('a vertical zoom-out (IC-14) writes no show mode; hiddenUntilZoomIn stays', async () => {
    const stage = stageOf({ ratio: 1.5, automaticallyShownDepth: 3 }, { [G2]: 'hiddenUntilZoomIn', [G4]: 'shown' })
    await stage.take(ZOOM_OUT)
    await stage.take(ZOOM_OUT)
    expect(modesOf(stage)).toEqual({ [G1]: 'automatic', [G2]: 'hiddenUntilZoomIn', [G3]: 'automatic', [G4]: 'shown' })
  })

  it('FR-055 / HF-8: the fit (IC-10) resets shown and hiddenUntilZoomIn to automatic, keeps hidden, lands ratio 1, and is one undo step', async () => {
    const start = { [G1]: 'shown', [G2]: 'hiddenUntilZoomIn', [G4]: 'hidden' } as const
    const stage = stageOf({ ratio: 2, automaticallyShownDepth: 1 }, start)
    await stage.take(FIT)
    expect(modesOf(stage)).toEqual({ [G1]: 'automatic', [G2]: 'automatic', [G3]: 'automatic', [G4]: 'hidden' })
    expect(zoomOf(stage).ratio ?? 1).toBe(1)
    await stage.take(UNDO)
    expect(modesOf(stage)).toEqual({ [G3]: 'automatic', ...start })
  })
})

describe('S-629: a document without automaticallyShownDepth is drawn at the fit depth and saved with it', () => {
  it('a beta file with a ratio but no depth keeps its ratio and writes an integer depth 1..5 on SK-11', async () => {
    const stage = stageOf({ ratio: 1.5 })
    const saved = await savedJson(stage)
    expect(schemaErrorsOf(saved)).toBe('')
    expect(saved.documentSettings?.verticalZoom?.ratio).toBe(1.5)
    const depth = saved.documentSettings?.verticalZoom?.automaticallyShownDepth
    expect(Number.isInteger(depth)).toBe(true)
    expect(depth).toBeGreaterThanOrEqual(1)
    expect(depth).toBeLessThanOrEqual(5)
  })

  it('the new-document template (no depth) saved with SK-11 carries automaticallyShownDepth', async () => {
    const stage = exportStage(templateDocument())
    const saved = await savedJson(stage)
    expect(schemaErrorsOf(saved)).toBe('')
    expect(Number.isInteger(saved.documentSettings?.verticalZoom?.automaticallyShownDepth)).toBe(true)
  })
})
