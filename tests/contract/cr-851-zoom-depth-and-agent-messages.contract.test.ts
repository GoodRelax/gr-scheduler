// File: cr-851-zoom-depth-and-agent-messages.contract.test: CR-851 spec-only cases: the embedded HTML export, inputs that keep the depth, Ctrl+wheel (MK-2), grsJsonVersionTooOld and the show-mode words.

import { readRepoFile } from '../spec-files'
import { join } from 'node:path'

import { Ajv2020 } from 'ajv/dist/2020.js'
import { afterEach, describe, expect, it } from 'vitest'

import { installAgentApi, type AgentApi } from '../../src/adapter/agent-api-endpoint/agent-api-endpoint'
import type { AppShellReading, AppShellSource } from '../../src/adapter/document-codec/document-codec'
import shippedWords from '../../src/adapter/screen-renderer/display-words.json'
import type { Document } from '../../src/entity/document-model/document/document'
import { shell, taskGroupDocument, TEMPLATE, type ShellBench } from '../unit/cr-541-stage'
import { grsJsonFileOf } from '../fixtures/grs-json-file-document'
import { shell as dragShell } from './cr-772-shell-stage'
import { S_208 } from './cr-772-stage'
import { exportStage, restoreAnimationFrames, type ExportStage } from './w3-t3-frame-stage'

const benches: ShellBench[] = []
afterEach(() => {
  for (const bench of benches.splice(0, benches.length)) bench.restore()
  restoreAnimationFrames()
})

type VerticalZoom = { readonly ratio?: number; readonly automaticallyShownDepth?: number }

const ROOT = process.cwd()
// Why: the frozen study schema keeps the pre-release root keys that CR-905 renamed (JDG-4704); the published
// schema is the beta shape a save must fit (FR-024).
const BETA_SCHEMA = JSON.parse(
  readRepoFile(join(ROOT, 'docs', 'spec', '_source', 'grs-document.schema.json'), 'utf8'),
) as Record<string, unknown>
const validateBeta = new Ajv2020({ allErrors: true, strict: false, logger: false }).compile(BETA_SCHEMA)
const schemaErrorsOf = (document: unknown): string =>
  validateBeta(document) ? '' : JSON.stringify((validateBeta.errors ?? []).slice(0, 5))

// Spec: S-76
const RATIO_CEILING = 240
const ZOOM_OUT = 'IC-14'
const ZOOM_IN = 'IC-15'
const DATE_AXIS_IN = 'IC-13'
const DATE_AXIS_OUT = 'IC-12'

// Spec: T-328, S-629
const uuidOf = (n: number): string => `00000000-0000-4000-8000-00000000000${n}`
const [G1, G2, G3, G4] = [uuidOf(1), uuidOf(2), uuidOf(3), uuidOf(4)] as const
const TREE: readonly { readonly id: string; readonly parentId: string | null }[] = [
  { id: G1, parentId: null },
  { id: G2, parentId: G1 },
  { id: G3, parentId: G2 },
  { id: G4, parentId: null },
]

const documentAt = (verticalZoom: VerticalZoom): Document => taskGroupDocument(TREE, { verticalZoom }) as unknown as Document
const stageAt = (verticalZoom: VerticalZoom): ExportStage => exportStage(documentAt(verticalZoom))
const settingsOf = (stage: { readonly loop: ExportStage['loop'] }): Record<string, any> =>
  stage.loop.document().documentSettings as unknown as Record<string, any>
const zoomOf = (stage: { readonly loop: ExportStage['loop'] }): VerticalZoom => (settingsOf(stage)['verticalZoom'] ?? {}) as VerticalZoom

const apiOn = (stage: { readonly loop: ExportStage['loop'] }, extra: Record<string, unknown> = {}): AgentApi =>
  installAgentApi({
    ...stage.loop.agentApiSeams(),
    writerName: 'cr-851 spec tester 2',
    '$schema': TEMPLATE['$schema'],
    schemaVersion: TEMPLATE.grsJsonVersion,
    ...extra,
  } as never)

const EMBEDDED_ID = 'embedded-document'
const PLAIN_SHELL =
  '<!doctype html><html lang="en"><head><meta charset="utf-8"><title>GRS</title></head>' +
  '<body><div id="app"></div><script type="module">boot()</script></body></html>\n'
const appShell: AppShellSource = {
  readAppShell: async () =>
    ({ ok: true, appShell: { html: PLAIN_SHELL, embeddedDocumentElementId: EMBEDDED_ID, omittedElementIds: [] } }) as AppShellReading,
}

describe('CR-851 5.1 (CR-853 0 (3) item 2): the embedded HTML export of a zoomed-out document holds a valid beta file', () => {
  it('IO-7 / S-76: zoomed out to the end with IC-14, exportEmbeddedHtml holds a GRS JSON that validates against the published beta schema', async () => {
    const stage = stageAt({ ratio: 1.5, automaticallyShownDepth: 3 })
    for (let turn = 0; turn < 20; turn += 1) await stage.take(ZOOM_OUT)
    const outcome = await apiOn(stage, { appShell }).exportEmbeddedHtml()
    expect(outcome.isAccepted).toBe(true)
    if (!outcome.isAccepted) return
    const found = new RegExp(`<script[^>]*id="${EMBEDDED_ID}"[^>]*>([\\s\\S]*?)</script>`).exec(outcome.exportedContent)
    expect(found, 'premise: the page holds the embedded document container').not.toBeNull()
    const embedded = JSON.parse(found?.[1] ?? 'null')
    expect(schemaErrorsOf(embedded)).toBe('')
    const zoom = embedded.documentSettings?.verticalZoom ?? {}
    expect(zoom.ratio ?? 1).toBeGreaterThanOrEqual(1)
    expect(zoom.ratio ?? 1).toBeLessThanOrEqual(RATIO_CEILING)
    expect(zoom.automaticallyShownDepth).toBeGreaterThanOrEqual(1)
    expect(zoom.automaticallyShownDepth).toBeLessThanOrEqual(5)
  })
})

describe('S-629: inputs that are not a vertical zoom never change automaticallyShownDepth', () => {
  for (const entry of [DATE_AXIS_IN, DATE_AXIS_OUT]) {
    it(`SK-16 / ${entry}: the date-axis zoom keeps the stored ratio 3 and depth 1`, async () => {
      const stage = stageAt({ ratio: 3, automaticallyShownDepth: 1 })
      const dayWidthBefore = settingsOf(stage)['dayWidthPx']
      await stage.take(entry)
      expect(settingsOf(stage)['dayWidthPx'], 'premise: the date axis moved').not.toEqual(dayWidthBefore)
      expect(zoomOf(stage)).toEqual({ ratio: 3, automaticallyShownDepth: 1 })
    })
  }

  it('HF-15: a task group drag that reorders the top level keeps the stored ratio 3 and depth 1', () => {
    const built = dragShell(documentAt({ ratio: 3, automaticallyShownDepth: 1 }))
    const home = built.stripPoint(G4)
    const target = built.stripPoint(G1).y - 2
    built.press(G4)
    built.move(home.x + 2, home.y + S_208 + 3)
    built.move(home.x + 2, target)
    built.release(home.x + 2, target)
    const tops = ((built.loop.document().scheduleData.taskGroups ?? []) as any[])
      .filter((g) => g.parentTaskGroupId === undefined)
      .sort((a, b) => (a.siblingIndex ?? 0) - (b.siblingIndex ?? 0))
      .map((g) => g.id)
    expect(tops, 'premise: the drag reordered the top level').toEqual([G4, G1])
    expect(zoomOf(built)).toEqual({ ratio: 3, automaticallyShownDepth: 1 })
  })
})

describe('MK-2: Ctrl+wheel zooms both axes; its vertical half is the same step as IC-15', () => {
  const ctrlWheelIn = async (stage: ExportStage): Promise<void> => {
    const frame = stage.loop.current()
    if (frame === null) throw new Error('premise: the loop ran a frame')
    const area = frame.regions.taskGroupLanes
    await stage.press({
      kind: 'wheel',
      x: area.x + area.width / 2,
      y: area.y + area.height / 2,
      modifiers: { isCtrlPressed: true, isShiftPressed: false, isAltPressed: false, isMetaPressed: false },
      notches: -1,
      scrollPx: { x: 0, y: -100 },
    } as never)
  }

  it('MK-2: from depth 1 at ratio 1, one Ctrl+wheel zoom-in writes the vertical zoom one IC-15 writes, and moves the date axis', async () => {
    const byKey = stageAt({ ratio: 1, automaticallyShownDepth: 1 })
    await byKey.take(ZOOM_IN)
    const byWheel = stageAt({ ratio: 1, automaticallyShownDepth: 1 })
    const dayWidthBefore = settingsOf(byWheel)['dayWidthPx']
    await ctrlWheelIn(byWheel)
    expect(settingsOf(byWheel)['dayWidthPx'], 'premise: the date axis moved').not.toEqual(dayWidthBefore)
    expect(zoomOf(byWheel)).toEqual(zoomOf(byKey))
    expect(zoomOf(byWheel).automaticallyShownDepth).toBe(2)
  })
})

describe('RS-91 / AV-3: an alpha file handed to importDocument is refused grsJsonVersionTooOld with the converter address', () => {
  const S_638 = (() => {
    const settings = readRepoFile(join(ROOT, 'docs', 'spec', '_assets', 'tbl-settings.md'), 'utf8')
    const row = settings.split('\n').find((line) => line.startsWith('| S-638 ')) ?? ''
    return /`(https:[^`]+)`/.exec(row)?.[1] ?? ''
  })()

  // Why: CR-905; a file is too old when its major is below the known major, or when it has no grsJsonVersion.
  const majorBefore = (version: string): string => {
    const [major = 0] = version.split('.').map(Number)
    return `${major - 1}.99.0`
  }
  const withoutVersion = (root: Record<string, unknown>): Record<string, unknown> =>
    Object.fromEntries(Object.entries(root).filter(([key]) => key !== 'grsJsonVersion'))

  const refusalOfImport = async (root: Record<string, unknown>): Promise<Record<string, unknown>> => {
    const bench = shell(taskGroupDocument(TREE))
    benches.push(bench)
    const outcome = await apiOn(bench).importDocument({ grsJsonText: JSON.stringify(grsJsonFileOf(root)) })
    expect(outcome.isAccepted).toBe(false)
    return outcome.isAccepted ? {} : (outcome.refusal as unknown as Record<string, unknown>)
  }

  it('RS-91 premise: S-638 holds an https address', () => {
    expect(S_638).toMatch(/^https:\/\//)
  })

  it('RS-91 / AV-3: importDocument of a file one major older than the known version is refused grsJsonVersionTooOld, converterUrl = S-638', async () => {
    const known = String(TEMPLATE.grsJsonVersion)
    const refusal = await refusalOfImport({ ...taskGroupDocument(TREE), grsJsonVersion: majorBefore(known) })
    expect(refusal['reason']).toBe('grsJsonVersionTooOld')
    expect(refusal['converterUrl']).toBe(S_638)
    expect(refusal['oldestReadableGrsJsonVersion']).toBe(`${known.split('.')[0]}.0.0`)
  })

  it.each([
    ['an alpha file (schemaVersion)', 'schemaVersion'],
    ['a pre-release beta file (schemaVersionUtc)', 'schemaVersionUtc'],
  ])('RS-91 / AV-3: importDocument of %s with no grsJsonVersion is refused grsJsonVersionTooOld, converterUrl = S-638', async (_what, key) => {
    const refusal = await refusalOfImport({ ...withoutVersion(taskGroupDocument(TREE)), [key]: '2026-11-29T06:07:34Z' })
    expect(refusal['reason']).toBe('grsJsonVersionTooOld')
    expect(refusal['converterUrl']).toBe(S_638)
  })
})

describe('JDG-3678 / JDG-3688: the show-mode buttons carry the ruled words', () => {
  const SPEC_WORDS = JSON.parse(readRepoFile(join(ROOT, 'docs', 'spec', '_source', 'display-words.json'), 'utf8')) as Record<string, any>
  const RULINGS = readRepoFile(join(ROOT, 'docs', 'development-records', 'rulings.md'), 'utf8')
  const iconOf = (words: Record<string, any>, id: string): Record<string, any> => {
    const found = (words['icons'] as Record<string, any>[]).find((one) => one['specTableRowId'] === id)
    if (found === undefined) throw new Error(`premise: display words hold ${id}`)
    return found
  }
  const rulingRow = (id: string): string => RULINGS.split('\n').find((line) => line.startsWith(`| ${id} `)) ?? ''

  // Why: JDG-4219 (2026-12-03) overturned JDG-3678's second sentence: the hint now names the parent's expand button.
  // Why: JDG-4591 (2026-12-09, CR-878) took the pronouns out of the English and quotes the whole new hint, so the latch reads that row.
  it('JDG-4591: the IC-59 English hint ends with the sentence the ruling quotes, naming the parent task group', () => {
    const hint = String(iconOf(SPEC_WORDS, 'IC-59')['hint']['en'])
    const second = hint.slice(hint.indexOf('To show the task group again'))
    expect(second).toMatch(/^To show the task group again, press \[.+\] on the parent task group\.$/)
    expect(rulingRow('JDG-4591')).toContain(hint)
  })

  // Spec: IC-74, IC-58, IC-78, IC-77, IC-92, IC-90
  for (const [head, band] of [
    ['IC-74', 'IC-58'],
    ['IC-78', 'IC-77'],
    ['IC-92', 'IC-90'],
  ] as const) {
    it(`JDG-3688: the head button ${head} carries the same label as the band button ${band}`, () => {
      expect(iconOf(SPEC_WORDS, head)['label']).toEqual(iconOf(SPEC_WORDS, band)['label'])
    })
  }

  for (const id of ['IC-59', 'IC-74', 'IC-78', 'IC-92']) {
    it(`FR-038: the shipped words of ${id} are the words docs/spec/_source/display-words.json holds`, () => {
      const shipped = iconOf(shippedWords as unknown as Record<string, any>, id)
      const spec = iconOf(SPEC_WORDS, id)
      expect({ label: shipped['label'], hint: shipped['hint'] }).toEqual({ label: spec['label'], hint: spec['hint'] })
    })
  }
})
