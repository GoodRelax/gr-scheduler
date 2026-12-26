// CR-919 section 8: the AI zooms the vertical axis the way a person does (CM-117 to CM-120, ZE-7 to ZE-12),
// and every screen road that writes the vertical zoom still lands it with the screen command CM-120.

import { readRepoFile } from '../spec-files'

import { afterEach, describe, expect, it } from 'vitest'

import { installAgentApi, type AgentApi } from '../../src/adapter/agent-api-endpoint/agent-api-endpoint'
import { verticalZoomSetOf, zoomSetOf } from '../../src/adapter/input-command-translator/zoom-and-fit'
import type { Document } from '../../src/entity/document-model/document/document'
import { SETTINGS_BOUNDS } from '../../src/entity/document-model/document-settings/document-settings'
import type { ChangeStep, DocumentCommand, SettingsLimits } from '../../src/use-case/apply-document-change/apply-document-change'
import { planDocumentChange } from '../../src/use-case/apply-document-change/document-change-plan'
import type { EditHistory } from '../../src/entity/document-model/edit-history/edit-history'
import { searchJumpCommands } from '../../src/use-case/edit-document/search-jump'
import { taskGroupDocument, TEMPLATE, type TaskGroupSeed } from '../unit/cr-541-stage'
import { exportStage, restoreAnimationFrames, type ExportStage } from './w3-t3-frame-stage'

afterEach(restoreAnimationFrames)

type Loose = Record<string, unknown>
type ShowMode = NonNullable<TaskGroupSeed['showMode']>
type VerticalZoom = { readonly ratio?: number; readonly automaticallyShownDepth?: number }

const ZOOM_OUT = 'IC-14'
const ZOOM_IN = 'IC-15'
const FIT = 'IC-10'
const UNDO = 'IC-5'

// Spec: S-76
const RATIO_FLOOR = SETTINGS_BOUNDS['verticalZoom.ratio']?.min ?? Number.NaN

// Spec: T-328, S-629
// Why: G1 > G2 > G3 is three deep and G4 is a top-level leaf, so every depth 1..3 draws a different set of task groups.
const uuidOf = (n: number): string => `00000000-0000-4000-8000-00000000000${n}`
const [G1, G2, G3, G4] = [uuidOf(1), uuidOf(2), uuidOf(3), uuidOf(4)] as const
const TREE: readonly { readonly id: string; readonly parentId: string | null }[] = [
  { id: G1, parentId: null },
  { id: G2, parentId: G1 },
  { id: G3, parentId: G2 },
  { id: G4, parentId: null },
]

const documentOf = (verticalZoom: VerticalZoom, modes: Readonly<Record<string, ShowMode>> = {}): Document =>
  taskGroupDocument(
    TREE.map((row) => ({ ...row, ...(modes[row.id] === undefined ? {} : { showMode: modes[row.id] }) })),
    { verticalZoom },
  ) as unknown as Document

const stageOf = (verticalZoom: VerticalZoom, modes: Readonly<Record<string, ShowMode>> = {}): ExportStage =>
  exportStage(documentOf(verticalZoom, modes))

const zoomOf = (stage: ExportStage): VerticalZoom =>
  ((stage.loop.document().documentSettings as unknown as { verticalZoom?: VerticalZoom }).verticalZoom ?? {}) as VerticalZoom
const modesOf = (stage: ExportStage): Record<string, ShowMode> =>
  Object.fromEntries(((stage.loop.document().scheduleData as any).taskGroups ?? []).map((g: any) => [g.id, g.showMode ?? 'automatic']))

const apiOn = (stage: ExportStage): AgentApi =>
  installAgentApi({
    ...stage.loop.agentApiSeams(),
    writerName: 'cr-919 zoom tester',
    '$schema': TEMPLATE['$schema'],
    schemaVersion: TEMPLATE.grsJsonVersion,
  } as never)

interface Sent {
  readonly isAccepted: boolean
  readonly reason: string | null
  readonly refusal: Loose | null
}

// Why: the page draws the next frame on the next input, so a move of the pointer stands for "the screen is drawn again".
async function aiSends(stage: ExportStage, api: AgentApi, commands: readonly Loose[]): Promise<Sent> {
  const outcome = api.applyCommands({ expectedStamp: api.readStamp(), commands: commands as never }) as unknown as Loose
  await stage.pointAt(2, 2)
  const refusal = outcome['isAccepted'] === true ? null : (outcome['refusal'] as Loose)
  return { isAccepted: outcome['isAccepted'] === true, reason: refusal === null ? null : String(refusal['reason']), refusal }
}

async function aiUndoes(stage: ExportStage, api: AgentApi): Promise<boolean> {
  const outcome = api.undoEdit(api.readStamp()) as unknown as Loose
  await stage.pointAt(2, 2)
  return outcome['isAccepted'] === true
}

// Why: the ceiling of the vertical ratio on this scene (IMPS-1469) is about 1.76, so a target under it lands as sent.
const UNDER_THE_CEILING = 1.6

const IN = { type: 'verticalZoomIn' }
const OUT = { type: 'verticalZoomOut' }
const to = (targetRatio: number): Loose => ({ type: 'verticalZoomTo', targetRatio })

// Spec: CM-117, CM-118, ZE-7, ZE-12
describe('verticalZoomIn and verticalZoomOut are one press of the vertical (+) and (-)', () => {
  it('verticalZoomIn from depth 1 at ratio 1 writes, press by press, what IC-15 writes, and stops where IC-15 stops', async () => {
    const byPerson = stageOf({ ratio: 1, automaticallyShownDepth: 1 })
    const byAi = stageOf({ ratio: 1, automaticallyShownDepth: 1 })
    const api = apiOn(byAi)
    let presses = 0
    for (let last = ''; presses < 80 && JSON.stringify(zoomOf(byPerson)) !== last; presses += 1) {
      last = JSON.stringify(zoomOf(byPerson))
      await byPerson.take(ZOOM_IN)
      const sent = await aiSends(byAi, api, [IN])
      expect(sent.reason, `press ${presses + 1}`).toBeNull()
      expect(zoomOf(byAi), `press ${presses + 1}`).toEqual(zoomOf(byPerson))
    }
    expect(presses, 'premise: IC-15 stopped at its ceiling within the presses').toBeLessThan(80)
    expect(zoomOf(byPerson).automaticallyShownDepth, 'premise: the presses went through the depths').toBe(3)
    const atCeiling = JSON.stringify(byAi.loop.document())
    expect((await aiSends(byAi, api, [IN])).reason, 'ZE-3: one more press at the ceiling is not refused').toBeNull()
    expect(JSON.stringify(byAi.loop.document()), 'ZE-3: at the ceiling the press writes nothing').toBe(atCeiling)
  })

  it('verticalZoomOut from ratio 1.5 at depth 3 writes, press by press, what IC-14 writes, and stops where IC-14 stops', async () => {
    const byPerson = stageOf({ ratio: 1.5, automaticallyShownDepth: 3 })
    const byAi = stageOf({ ratio: 1.5, automaticallyShownDepth: 3 })
    const api = apiOn(byAi)
    let presses = 0
    for (let last = ''; presses < 40 && JSON.stringify(zoomOf(byPerson)) !== last; presses += 1) {
      last = JSON.stringify(zoomOf(byPerson))
      await byPerson.take(ZOOM_OUT)
      expect((await aiSends(byAi, api, [OUT])).reason, `press ${presses + 1}`).toBeNull()
      expect(zoomOf(byAi), `press ${presses + 1}`).toEqual(zoomOf(byPerson))
    }
    expect(presses, 'premise: IC-14 stopped at its floor within the presses').toBeLessThan(40)
    expect(zoomOf(byAi)).toEqual({ ratio: 1, automaticallyShownDepth: 1 })
  })

  it('verticalZoomIn turns hiddenUntilZoomIn to automatic, leaves hidden and shown, as IC-15 does', async () => {
    const start = { [G2]: 'hiddenUntilZoomIn', [G3]: 'hidden', [G4]: 'shown' } as const
    const byPerson = stageOf({ ratio: 1, automaticallyShownDepth: 3 }, start)
    const byAi = stageOf({ ratio: 1, automaticallyShownDepth: 3 }, start)
    await byPerson.take(ZOOM_IN)
    expect((await aiSends(byAi, apiOn(byAi), [IN])).reason).toBeNull()
    expect(modesOf(byAi)).toEqual({ [G1]: 'automatic', [G2]: 'automatic', [G3]: 'hidden', [G4]: 'shown' })
    expect(modesOf(byAi)).toEqual(modesOf(byPerson))
    expect(zoomOf(byAi)).toEqual(zoomOf(byPerson))
  })

  it('verticalZoomIn takes no field: with targetRatio 3 the batch is refused as malformedRequest', async () => {
    const stage = stageOf({ ratio: 1, automaticallyShownDepth: 1 })
    const before = JSON.stringify(stage.loop.document())
    const sent = await aiSends(stage, apiOn(stage), [{ ...IN, targetRatio: 3 }])
    expect(sent.reason).toBe('malformedRequest')
    expect(JSON.stringify(stage.loop.document())).toBe(before)
  })

  it('verticalZoomTo without targetRatio is refused as malformedRequest', async () => {
    const stage = stageOf({ ratio: 1, automaticallyShownDepth: 1 })
    expect((await aiSends(stage, apiOn(stage), [{ type: 'verticalZoomTo' }])).reason).toBe('malformedRequest')
  })
})

// Spec: CM-119, ZE-9, ZE-10, ZE-11
describe('verticalZoomTo presses the buttons until the ratio reaches the target', () => {
  it('premise: the ceiling of the vertical ratio on this scene is above the target the next cases send', async () => {
    const stage = stageOf({ ratio: 1, automaticallyShownDepth: 1 })
    expect((await aiSends(stage, apiOn(stage), [to(100000)])).reason).toBeNull()
    expect(zoomOf(stage).ratio).toBeGreaterThan(UNDER_THE_CEILING)
  })

  it('to a larger ratio: the depth is the deepest that changes the drawn task groups and the ratio is exactly the target', async () => {
    const stage = stageOf({ ratio: 1, automaticallyShownDepth: 1 })
    expect((await aiSends(stage, apiOn(stage), [to(UNDER_THE_CEILING)])).reason).toBeNull()
    expect(zoomOf(stage)).toEqual({ ratio: UNDER_THE_CEILING, automaticallyShownDepth: 3 })
  })

  it('to a larger ratio past the ceiling: the ratio stops where IC-15 stops', async () => {
    const byPerson = stageOf({ ratio: 1, automaticallyShownDepth: 1 })
    for (let last = '', turn = 0; turn < 80 && JSON.stringify(zoomOf(byPerson)) !== last; turn += 1) {
      last = JSON.stringify(zoomOf(byPerson))
      await byPerson.take(ZOOM_IN)
    }
    const byAi = stageOf({ ratio: 1, automaticallyShownDepth: 1 })
    expect((await aiSends(byAi, apiOn(byAi), [to(100000)])).reason).toBeNull()
    expect(zoomOf(byAi).automaticallyShownDepth).toBe(zoomOf(byPerson).automaticallyShownDepth)
    expect(zoomOf(byAi).ratio).toBeCloseTo(zoomOf(byPerson).ratio ?? Number.NaN, 9)
  })

  it('to a smaller ratio keeps the levels: the ratio is the smallest vertical ratio and the depth stays 3', async () => {
    const stage = stageOf({ ratio: 2.5, automaticallyShownDepth: 3 })
    expect((await aiSends(stage, apiOn(stage), [to(0.01)])).reason).toBeNull()
    expect(zoomOf(stage)).toEqual({ ratio: RATIO_FLOOR, automaticallyShownDepth: 3 })
  })

  it('to the current ratio changes nothing: hiddenUntilZoomIn stays and the AI has no edit to undo', async () => {
    const stage = stageOf({ ratio: 2, automaticallyShownDepth: 3 }, { [G2]: 'hiddenUntilZoomIn', [G4]: 'hiddenUntilZoomIn' })
    const api = apiOn(stage)
    const before = JSON.stringify(stage.loop.document())
    expect((await aiSends(stage, api, [to(2)])).reason).toBeNull()
    expect(JSON.stringify(stage.loop.document())).toBe(before)
    expect(modesOf(stage)[G2]).toBe('hiddenUntilZoomIn')
    expect(modesOf(stage)[G4]).toBe('hiddenUntilZoomIn')
    expect(await aiUndoes(stage, api), 'the edit history has no new step').toBe(false)
  })
})

// Spec: ZE-12, UN-8, ZE-4
describe('ZE-12: undo, two zooms in one batch, and a page that has not drawn', () => {
  it('undo after a zoom in that showed hidden task groups brings back hiddenUntilZoomIn and keeps the ratio and the depth', async () => {
    const stage = stageOf({ ratio: 1, automaticallyShownDepth: 3 }, { [G2]: 'hiddenUntilZoomIn', [G4]: 'hiddenUntilZoomIn' })
    const api = apiOn(stage)
    expect((await aiSends(stage, api, [IN])).reason).toBeNull()
    expect(modesOf(stage)[G2], 'premise: the zoom in showed G2').toBe('automatic')
    const zoomed = zoomOf(stage)
    expect(await aiUndoes(stage, api), 'the conversion is one undo step of the AI').toBe(true)
    expect(modesOf(stage)[G2]).toBe('hiddenUntilZoomIn')
    expect(modesOf(stage)[G4]).toBe('hiddenUntilZoomIn')
    expect(zoomOf(stage)).toEqual(zoomed)
  })

  it('a zoom in that shows no hidden task group stacks no undo step', async () => {
    const stage = stageOf({ ratio: 1, automaticallyShownDepth: 1 })
    const api = apiOn(stage)
    expect((await aiSends(stage, api, [IN])).reason).toBeNull()
    expect(zoomOf(stage).automaticallyShownDepth, 'premise: the zoom moved').toBe(2)
    expect(await aiUndoes(stage, api)).toBe(false)
  })

  it('two verticalZoomIn in one batch move as far as one, since both count from the screen drawn before the batch', async () => {
    const once = stageOf({ ratio: 1, automaticallyShownDepth: 1 })
    const twice = stageOf({ ratio: 1, automaticallyShownDepth: 1 })
    expect((await aiSends(once, apiOn(once), [IN])).reason).toBeNull()
    expect((await aiSends(twice, apiOn(twice), [IN, IN])).reason).toBeNull()
    expect(zoomOf(twice)).toEqual(zoomOf(once))
    expect(zoomOf(twice).automaticallyShownDepth).toBe(2)
  })

  it('in one batch the later vertical zoom wins: verticalZoomTo then verticalZoomOut writes what verticalZoomOut alone writes', async () => {
    const alone = stageOf({ ratio: 1.5, automaticallyShownDepth: 2 })
    const both = stageOf({ ratio: 1.5, automaticallyShownDepth: 2 })
    expect((await aiSends(alone, apiOn(alone), [OUT])).reason).toBeNull()
    expect((await aiSends(both, apiOn(both), [to(UNDER_THE_CEILING), OUT])).reason).toBeNull()
    expect(zoomOf(both)).toEqual(zoomOf(alone))
  })

  it('in one batch verticalZoomOut then verticalZoomTo writes what verticalZoomTo alone writes', async () => {
    const alone = stageOf({ ratio: 1.5, automaticallyShownDepth: 2 })
    const both = stageOf({ ratio: 1.5, automaticallyShownDepth: 2 })
    expect((await aiSends(alone, apiOn(alone), [to(UNDER_THE_CEILING)])).reason).toBeNull()
    expect((await aiSends(both, apiOn(both), [OUT, to(UNDER_THE_CEILING)])).reason).toBeNull()
    expect(zoomOf(both)).toEqual(zoomOf(alone))
    expect(zoomOf(both).ratio).toBe(UNDER_THE_CEILING)
  })

  it.each([
    ['verticalZoomIn', IN],
    ['verticalZoomOut', OUT],
    ['verticalZoomTo', to(2)],
  ])('%s on a page that has not drawn its screen is refused as notDrawnYet and nothing changes', async (_name, command) => {
    const stage = stageOf({ ratio: 1.5, automaticallyShownDepth: 2 })
    const api = installAgentApi({
      ...stage.loop.agentApiSeams(),
      pageVerticalZoomWrites: () => null,
      writerName: 'cr-919 zoom tester',
      '$schema': TEMPLATE['$schema'],
      schemaVersion: TEMPLATE.grsJsonVersion,
    } as never)
    const before = JSON.stringify(stage.loop.document())
    const sent = await aiSends(stage, api, [{ type: 'editProject', set: { title: 'must not land' } }, command])
    expect(sent.reason).toBe('notDrawnYet')
    expect(JSON.stringify(stage.loop.document())).toBe(before)
  })
})

// Spec: CM-111, CM-120, AV-4
describe('the AI can no longer write the vertical zoom directly', () => {
  it('editDocumentSettings with set verticalZoom is refused as malformedRequest, naming /set/verticalZoom', async () => {
    const stage = stageOf({ ratio: 1, automaticallyShownDepth: 1 })
    const before = JSON.stringify(stage.loop.document())
    const sent = await aiSends(stage, apiOn(stage), [{ type: 'editDocumentSettings', set: { verticalZoom: { ratio: 3 } } }])
    expect(sent.reason).toBe('malformedRequest')
    expect(JSON.stringify(sent.refusal)).toContain('/set/verticalZoom')
    expect(JSON.stringify(stage.loop.document())).toBe(before)
  })

  it('editVerticalZoom, the screen command, is refused as malformedRequest', async () => {
    const stage = stageOf({ ratio: 1, automaticallyShownDepth: 1 })
    const sent = await aiSends(stage, apiOn(stage), [{ type: 'editVerticalZoom', set: { verticalZoom: { ratio: 3 } } }])
    expect(sent.reason).toBe('malformedRequest')
    expect(zoomOf(stage)).toEqual({ ratio: 1, automaticallyShownDepth: 1 })
  })

  it('the commands schema the AI reads holds no command of type editVerticalZoom, and holds the three AI zoom commands', () => {
    const schema = JSON.parse(readRepoFile('docs/spec/_source/grs-commands.schema.json', 'utf8')) as Loose
    const kinds = Object.values(schema['$defs'] as Record<string, Loose>).map(
      (one) => ((one['properties'] as Loose | undefined)?.['type'] as Loose | undefined)?.['const'],
    )
    expect(kinds).not.toContain('editVerticalZoom')
    expect(kinds).toEqual(expect.arrayContaining(['verticalZoomIn', 'verticalZoomOut', 'verticalZoomTo']))
    const settings = (schema['$defs'] as Record<string, Loose>)['editDocumentSettings']
    expect(JSON.stringify(settings)).not.toContain('"verticalZoom"')
  })
})

// Spec: CM-120, UN-8, IC-14, IC-15, MK-2, IC-10, IC-5, FO-13, EL-10, SJ-1
describe('every screen road that writes the vertical zoom lands it with CM-120 and is not refused', () => {
  it('IC-15, the vertical (+), moves the depth and stacks no undo step', async () => {
    const stage = stageOf({ ratio: 1, automaticallyShownDepth: 1 })
    await stage.take(ZOOM_IN)
    expect(zoomOf(stage)).toEqual({ ratio: 1, automaticallyShownDepth: 2 })
    expect(await aiUndoes(stage, apiOn(stage))).toBe(false)
  })

  it('IC-14, the vertical (-), moves the ratio', async () => {
    const stage = stageOf({ ratio: 1.5, automaticallyShownDepth: 3 })
    await stage.take(ZOOM_OUT)
    expect(zoomOf(stage).ratio).toBeLessThan(1.5)
  })

  it('MK-2, Ctrl and the wheel, moves the vertical zoom as IC-15 does', async () => {
    const stage = stageOf({ ratio: 1, automaticallyShownDepth: 1 })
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
    expect(zoomOf(stage).automaticallyShownDepth).toBe(2)
  })

  it('IC-10, the fit, lands ratio 1', async () => {
    const stage = stageOf({ ratio: 3, automaticallyShownDepth: 1 })
    await stage.take(FIT)
    expect(zoomOf(stage).ratio ?? 1).toBe(1)
  })

  it('IC-5, undo after IC-15 showed a hidden task group, brings the show mode back and keeps the zoom', async () => {
    const stage = stageOf({ ratio: 1, automaticallyShownDepth: 3 }, { [G2]: 'hiddenUntilZoomIn' })
    await stage.take(ZOOM_IN)
    const zoomed = zoomOf(stage)
    expect(modesOf(stage)[G2], 'premise').toBe('automatic')
    await stage.take(UNDO)
    expect(modesOf(stage)[G2]).toBe('hiddenUntilZoomIn')
    expect(zoomOf(stage)).toEqual(zoomed)
  })

  // Why: the roads the frame loop reaches only through a laid-out press hand these same commands to the change plan;
  // the plan is the one judge of a refusal (WS-2), so each set of commands is planned as the screen hands it.
  const LIMITS: SettingsLimits = { zoomMin: 0.02, zoomMax: 64, taskGroupLanesWidthWithoutTaskGroupPanel: 982 }
  const EMPTY: EditHistory<ChangeStep> = { done: [], undone: [] }
  const planned = (commands: readonly DocumentCommand[]) => {
    const document = documentOf({ ratio: 1, automaticallyShownDepth: 1 })
    return planDocumentChange({
      defaultTaskGroupName: 'cr-919 default task group name',
      newTaskGroupId: '00000000-0000-4000-8000-0000000000f1',
      document,
      expectedStamp: document.documentStamp,
      commands,
      moment: { isGestureInFlight: false, isEditingInPlace: true, isQuestionAsked: false, isDeliveringNotices: false },
      history: EMPTY,
      historyLimits: { maxSteps: 50, maxTotalSizeBytes: 64 * 1024 * 1024 },
      settingsLimits: LIMITS,
      editedBy: 'cr-919-tester',
      updatedAt: '2026-12-26T01:00:00Z',
    })
  }

  it.each([
    ['FO-13, the time-of-day field pulling the zoom back (zoomSetOf)', zoomSetOf(2, 1.5)],
    ['EL-10, the continuation mark sending the view deeper (verticalZoomSetOf)', verticalZoomSetOf(2, { ratio: 1.5, depth: 3 })],
    [
      'SJ-1, a search jump on a picture drawn off the stored zoom (searchJumpCommands)',
      searchJumpCommands(
        {
          showModeWrites: [],
          scrollWrite: {
            type: 'editDocumentSettings',
            set: {
              scrollPosition: {
                type: 'fixed',
                leftEdgeDay: '2026-04-02',
                leftEdgeDayOffsetPercent: 0,
                topEdgeTaskGroupId: G1,
                topEdgeTaskGroupOffsetPercent: 0,
              },
            },
          },
        } as never,
        { dayWidthPx: 30, verticalZoom: { ratio: 1.5 } },
      ),
    ],
  ] as const)('%s: CM-120 carries the vertical zoom, the plan lands it while a field is half-typed, and no undo step', (_name, commands) => {
    const written = commands as readonly DocumentCommand[]
    const settingsWrites = written.filter((one) => one.type === 'editDocumentSettings')
    expect(settingsWrites.every((one) => !('verticalZoom' in ((one as unknown as Loose)['set'] as Loose))), 'no CM-111 carries verticalZoom').toBe(true)
    expect(written.filter((one) => one.type === 'editVerticalZoom'), 'one CM-120 carries it').toHaveLength(1)
    const plan = planned(written)
    expect(plan.ok ? null : plan.refusal).toBeNull()
    if (!plan.ok) return
    expect(plan.document.documentSettings?.verticalZoom?.ratio).toBe(1.5)
    expect(plan.history).toEqual(EMPTY)
  })
})
