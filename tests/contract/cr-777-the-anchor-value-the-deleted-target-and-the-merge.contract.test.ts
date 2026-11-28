// CR-777 spec-only tests: the AnnotationAnchor value of CM-46 / setCommentBoxAnchor, the rewrite on CM-7 / CM-53, and the merge mapping.

import { afterEach, describe, expect, it } from 'vitest'

import type { Document } from '../../src/entity/document-model/document/document'
import { SETTINGS_DEFAULTS } from '../../src/entity/document-model/document-settings/document-settings'
import { editDocument, type DocumentCommand } from '../../src/use-case/edit-document/edit-document'
import { drawnTipLanePercentsOf } from '../../src/entity/layout-engine/schedule-geometry/schedule-geometry'
import { importDocument, type ImportRequest } from '../../src/use-case/import-document/import-document'
import { NO_MODIFIERS, restoreAnimationFrames } from '../unit/cr-646-stage'
import {
  BAR_UID,
  COMMENT_ID,
  HIGHLIGHT_ID,
  LIMITS,
  MILESTONE_UID,
  OTHER_COMMENT_ID,
  SECOND_BAR_UID,
  april,
  bandOf,
  boxOfTask,
  commentRow,
  documentWith,
  frameOf,
  groupOf,
  highlightRow,
  leaderOf,
  stage,
} from './cr-777-stage'

afterEach(restoreAnimationFrames)

const DELETE_REWRITES = 'じ命令の中で、その対象に吸着した線先を ① の自由点に書き換えること（MUST）'
const MERGE_MAPS = 'AT-164` を、合流で振り直したタスクの `UID` へ写すこと（MUST）'

// Why: the beta leader target is a union (ET-22): a free point holds the instant, the band and its height (an alpha
// null height is 50 percent, MAPPING anchorBandFraction); a snapped target holds the target and the point only.
const FREE = { type: 'freePoint', dateTime: april(15, '12:00:00'), taskGroupId: groupOf(3), taskGroupTopOffsetPercent: 50 } as const
const TASK_TARGET = { type: 'task', taskUid: BAR_UID, snapPart: 'planBar', snapPoint: 'topMiddle' } as const

// Why: loose on purpose: the refused cases hand malformed targets over as data, as the Agent API does (AG-5).
type Anchor = Readonly<Record<string, unknown>>

const base = (): Document => documentWith([commentRow({ id: OTHER_COMMENT_ID })], [highlightRow()])

const create = (anchor: Anchor, document: Document = base()) =>
  editDocument(document, { type: 'createCommentBox', commentBoxId: COMMENT_ID, leaderTarget: anchor } as unknown as DocumentCommand, LIMITS, 'row')

// Why: setCommentBoxAnchor is folded into editCommentBox set.leaderTarget (JDG-3267).
const reanchor = (anchor: Anchor, document: Document = base()) =>
  editDocument(document, { type: 'editCommentBox', commentBoxId: OTHER_COMMENT_ID, set: { leaderTarget: anchor } } as unknown as DocumentCommand, LIMITS, 'row')

const rowOf = (document: Document, id: string) => (document.scheduleData.commentBoxes ?? []).find((one) => one.id === id)!

const targetOf = (document: Document, id: string) => leaderOf(rowOf(document, id))

describe('CM-46 / CM-50: the value AnnotationAnchor writes five more columns, a left-out key as null', () => {
  it('a free anchor with only date and task group writes the five new columns as null', () => {
    const made = create(FREE)
    if (!made.ok) throw new Error(`premise: accepted, was ${JSON.stringify(made.refusals)}`)
    const target = targetOf(made.document, COMMENT_ID)
    expect([target['taskGroupTopOffsetPercent'], target['taskUid'], target['snapPart'], target['highlightBoxId'], target['snapPoint']]).toEqual([
      50,
      undefined,
      undefined,
      undefined,
      undefined,
    ])
  })

  it('a snapped anchor to a task writes the target, the figure and the point, and no stored band height', () => {
    const made = create({ ...TASK_TARGET })
    if (!made.ok) throw new Error(`premise: accepted, was ${JSON.stringify(made.refusals)}`)
    const target = targetOf(made.document, COMMENT_ID)
    // Why: the alpha anchor stored a band fraction (0.4) beside its snap; a beta snapped target holds no fallback
    // place (ET-22, JDG-3547), so the height column is absent.
    expect([target['taskGroupTopOffsetPercent'], target['taskUid'], target['snapPart'], target['snapPoint'], target['highlightBoxId']]).toEqual([
      undefined,
      BAR_UID,
      'planBar',
      'topMiddle',
      undefined,
    ])
  })

  it('a snapped anchor to a highlight box writes its id and the point and no task', () => {
    const made = reanchor({ type: 'highlightBox', highlightBoxId: HIGHLIGHT_ID, snapPoint: 'leftMiddle' })
    if (!made.ok) throw new Error(`premise: accepted, was ${JSON.stringify(made.refusals)}`)
    const target = targetOf(made.document, OTHER_COMMENT_ID)
    expect([target['highlightBoxId'], target['snapPoint'], target['taskUid'], target['snapPart']]).toEqual([HIGHLIGHT_ID, 'leftMiddle', undefined, undefined])
  })

  it('a later free anchor clears the target a snapped box held', () => {
    const snapped = reanchor({ ...TASK_TARGET })
    if (!snapped.ok) throw new Error('premise: the snap is accepted')
    const freed = reanchor(FREE, snapped.document)
    if (!freed.ok) throw new Error('premise: the free anchor is accepted')
    const target = targetOf(freed.document, OTHER_COMMENT_ID)
    expect([target['taskUid'], target['snapPart'], target['snapPoint']]).toEqual([undefined, undefined, undefined])
  })
})

describe('CM-46 / CM-50: the anchors the commands refuse', () => {
  const REFUSED: readonly (readonly [string, Anchor])[] = [
    ['a band fraction above 1', { ...FREE, taskGroupTopOffsetPercent: 150 }],
    ['a band fraction below 0', { ...FREE, taskGroupTopOffsetPercent: -10 }],
    ['a task uid the document does not hold', { ...TASK_TARGET, taskUid: 999 }],
    ['a highlight box id the document does not hold', { type: 'highlightBox', highlightBoxId: '77700000-0000-4000-8000-0000000000ff', snapPoint: 'topMiddle' }],
    ['both targets at once', { ...TASK_TARGET, highlightBoxId: HIGHLIGHT_ID }],
    ['a task without a figure', { type: 'task', taskUid: BAR_UID, snapPoint: 'topMiddle' }],
    ['a figure without a task', { type: 'task', snapPart: 'planBar', snapPoint: 'topMiddle' }],
    ['a snap point without a target', { ...FREE, snapPoint: 'topMiddle' }],
    ['a target without a snap point', { type: 'task', taskUid: BAR_UID, snapPart: 'planBar' }],
  ]

  it.each(REFUSED)('createCommentBox refuses %s', (_label, anchor) => {
    expect(create(anchor).ok).toBe(false)
  })

  it.each(REFUSED)('setCommentBoxAnchor refuses %s and leaves the document as it was', (_label, anchor) => {
    const before = base()
    const result = reanchor(anchor, before)
    expect(result.ok).toBe(false)
    expect(before.scheduleData.commentBoxes).toEqual(base().scheduleData.commentBoxes)
  })

  it('a fraction of exactly 0 and exactly 1 is accepted', () => {
    expect(create({ ...FREE, taskGroupTopOffsetPercent: 0 }).ok).toBe(true)
    expect(create({ ...FREE, taskGroupTopOffsetPercent: 100 }).ok).toBe(true)
  })
})

describe(`FR-019: ${DELETE_REWRITES}`, () => {
  // Why: a beta snapped target holds no free point beside it (ET-22): the alpha fallback columns of these rows
  // (date 28 April, band of Task 3, fraction 0.4) have no home, so the rows hold the target alone.
  const snappedTo = (leaderTarget: Record<string, unknown>): Document =>
    documentWith(
      [
        commentRow({ leaderTarget }),
        commentRow({ id: OTHER_COMMENT_ID, leaderTarget: { type: 'task', taskUid: SECOND_BAR_UID, snapPart: 'planBar', snapPoint: 'topMiddle' } }),
      ],
      [highlightRow()],
    )

  const columnsOf = (document: Document, id: string) => {
    const target = targetOf(document, id)
    return {
      date: String(target['dateTime']).slice(0, 16),
      group: target['taskGroupId'],
      fraction: target['taskGroupTopOffsetPercent'],
      target: [target['taskUid'], target['snapPart'], target['highlightBoxId'], target['snapPoint']],
    }
  }

  const NO_TARGET = [undefined, undefined, undefined, undefined]

  // Spec: IMPS-833
  it('deleting a task turns the tip snapped to its planned bar left corner into a free point at the bar start', () => {
    const document = snappedTo({ type: 'task', taskUid: BAR_UID, snapPart: 'planBar', snapPoint: 'topLeftCorner' })
    // Why: alpha kept the stored fallback height 0.4 of the snapped row; beta stores none (ET-22), so the screen hands
    // the tip height it drew with the delete and the freed point stands there (IMPS-833, JDG-4124).
    const before = stage(document)
    const frame = frameOf(before.loop)
    const tips = drawnTipLanePercentsOf(document.scheduleData, frame.layout, frame.geometry.commentBoxes)
    const result = editDocument(document, { type: 'deleteTask', taskUid: BAR_UID }, LIMITS, 'row', tips)
    if (!result.ok) throw new Error(`premise: accepted, was ${JSON.stringify(result.refusals)}`)
    const band = bandOf(before.loop, groupOf(BAR_UID))
    const bar = boxOfTask(before.loop, BAR_UID, 'plan')
    const { fraction, ...rest } = columnsOf(result.document, COMMENT_ID)
    expect(rest).toEqual({
      date: '2026-04-06T00:00',
      group: groupOf(BAR_UID),
      target: NO_TARGET,
    })
    expect(fraction).toBeCloseTo(((bar.y0 - band.y) / band.height) * 100, 1)
  })

  it('the actual bar left corner becomes the actual start instant', () => {
    const document = snappedTo({ type: 'task', taskUid: BAR_UID, snapPart: 'actualBar', snapPoint: 'bottomLeftCorner' })
    const result = editDocument(document, { type: 'deleteTask', taskUid: BAR_UID }, LIMITS, 'row')
    if (!result.ok) throw new Error('premise: accepted')
    expect(columnsOf(result.document, COMMENT_ID).date).toBe('2026-04-07T00:00')
    expect(columnsOf(result.document, COMMENT_ID).target).toEqual(NO_TARGET)
  })

  it('a tip snapped to another task is not touched', () => {
    const document = snappedTo({ type: 'task', taskUid: BAR_UID, snapPart: 'planBar', snapPoint: 'topLeftCorner' })
    const result = editDocument(document, { type: 'deleteTask', taskUid: BAR_UID }, LIMITS, 'row')
    if (!result.ok) throw new Error('premise: accepted')
    expect(rowOf(result.document, OTHER_COMMENT_ID)).toEqual(rowOf(document, OTHER_COMMENT_ID))
  })

  // Spec: CD-4
  it('deleting a highlight box turns a top-row tip into a free point at its top task group, fraction 0', () => {
    const document = snappedTo({ type: 'highlightBox', highlightBoxId: HIGHLIGHT_ID, snapPoint: 'topLeftCorner' })
    const result = editDocument(document, { type: 'deleteHighlightBox', highlightBoxId: HIGHLIGHT_ID }, LIMITS, 'row')
    if (!result.ok) throw new Error(`premise: accepted, was ${JSON.stringify(result.refusals)}`)
    expect(columnsOf(result.document, COMMENT_ID)).toEqual({
      date: '2026-04-08T00:00',
      group: groupOf(MILESTONE_UID),
      fraction: 0,
      target: NO_TARGET,
    })
  })

  it('a bottom-row tip goes to the bottom task group with fraction 1', () => {
    const document = snappedTo({ type: 'highlightBox', highlightBoxId: HIGHLIGHT_ID, snapPoint: 'bottomLeftCorner' })
    const result = editDocument(document, { type: 'deleteHighlightBox', highlightBoxId: HIGHLIGHT_ID }, LIMITS, 'row')
    if (!result.ok) throw new Error('premise: accepted')
    // Why: the fraction 1 is the percent 100 (MAPPING anchorBandFraction, x 100).
    expect(columnsOf(result.document, COMMENT_ID)).toEqual({
      date: '2026-04-08T00:00',
      group: groupOf(SECOND_BAR_UID),
      fraction: 100,
      target: NO_TARGET,
    })
  })

  it('one undo of the deletion by the screen brings back the target and the snapped tip together', () => {
    const document = documentWith(
      [commentRow({ leaderTarget: { type: 'task', taskUid: SECOND_BAR_UID, snapPart: 'planBar', snapPoint: 'topLeftCorner' } })],
      [],
    )
    const built = stage(document)
    const before = structuredClone(built.loop.document())
    const box = boxOfTask(built.loop, SECOND_BAR_UID, 'plan')
    built.click((box.x0 + box.x1) / 2, (box.y0 + box.y1) / 2)
    built.send({ kind: 'key', key: 'Delete', modifiers: { ...NO_MODIFIERS } })
    const afterDelete = built.loop.document()
    expect((afterDelete.scheduleData.tasks ?? []).some((one) => one.uid === SECOND_BAR_UID), 'premise: the task was deleted').toBe(false)
    expect(leaderOf((afterDelete.scheduleData.commentBoxes ?? [])[0]!)['taskUid'] ?? null, 'the tip still names the deleted task').toBeNull()
    built.send({ kind: 'key', key: 'Z', modifiers: { ...NO_MODIFIERS, ctrl: true } })
    expect(built.loop.document().scheduleData).toEqual(before.scheduleData)
  })

  it('one undo of a highlight box deletion by the screen brings back the box and the snapped tip together', () => {
    const document = documentWith(
      [commentRow({ leaderTarget: { type: 'highlightBox', highlightBoxId: HIGHLIGHT_ID, snapPoint: 'topLeftCorner' } })],
      [highlightRow()],
    )
    const built = stage(document)
    const before = structuredClone(built.loop.document())
    const box = frameOf(built.loop).geometry.highlightBoxes.find((one) => one.id === HIGHLIGHT_ID)!.box
    built.click(box.x + box.width / 4, box.y)
    built.send({ kind: 'key', key: 'Delete', modifiers: { ...NO_MODIFIERS } })
    const afterDelete = built.loop.document()
    expect(afterDelete.scheduleData.highlightBoxes ?? [], 'premise: the box was deleted').toHaveLength(0)
    expect(leaderOf((afterDelete.scheduleData.commentBoxes ?? [])[0]!)['highlightBoxId'] ?? null, 'the tip still names the deleted box').toBeNull()
    built.send({ kind: 'key', key: 'Z', modifiers: { ...NO_MODIFIERS, ctrl: true } })
    expect(built.loop.document().scheduleData).toEqual(before.scheduleData)
  })
})

describe(`FR-019: ${DELETE_REWRITES} -- the task group of the released tip`, () => {
  // Why: a beta snapped target holds no stored band (ET-22, JDG-3547) and a task sits on one task group (JDG-3614),
  // so the row holds the snap alone and the freed tip stands at its current place.
  const snapped = (): Document =>
    documentWith([commentRow({ leaderTarget: { type: 'task', taskUid: BAR_UID, snapPart: 'planBar', snapPoint: 'topLeftCorner' } })])

  const groupAfter = (document: Document, command: DocumentCommand): unknown => {
    const result = editDocument(document, command, LIMITS, 'row')
    if (!result.ok) throw new Error(`premise: accepted, was ${JSON.stringify(result.refusals)}`)
    return targetOf(result.document, COMMENT_ID)['taskGroupId']
  }

  it('a stale stored band the task is not a member of is replaced by the task band', () => {
    const document = snapped()
    expect(groupAfter(document, { type: 'deleteTask', taskUid: BAR_UID })).toBe(groupOf(BAR_UID))
  })

  // Why: retired by JDG-3547 (CR-851): 'a stored band the task is still a member of is kept' needs a stored band.
  // Why: retired by JDG-3547 (CR-851): 'deleting a task group frees a tip whose own band survives' needs one too.

  it('a tip whose own band is the deleted task group goes with it', () => {
    const document = snapped()
    const result = editDocument(document, { type: 'deleteTaskGroup', taskGroupId: groupOf(BAR_UID) }, LIMITS, 'row')
    if (!result.ok) throw new Error(`premise: accepted, was ${JSON.stringify(result.refusals)}`)
    expect((result.document.scheduleData.commentBoxes ?? []).some((one) => one.id === COMMENT_ID)).toBe(false)
  })

  it('a tip snapped to a highlight box that goes with a deleted task group is freed into that band and goes with it', () => {
    // Why: alpha freed the tip to its stored band (Task 3's); beta frees it at its current place (JDG-3547), which is
    // inside the deleted task group, so the box goes with that group as a free tip on it does.
    const document = documentWith(
      [commentRow({ leaderTarget: { type: 'highlightBox', highlightBoxId: HIGHLIGHT_ID, snapPoint: 'topLeftCorner' } })],
      [highlightRow({ firstTaskGroupId: groupOf(BAR_UID), lastTaskGroupId: groupOf(BAR_UID) })],
    )
    const result = editDocument(document, { type: 'deleteTaskGroup', taskGroupId: groupOf(BAR_UID) }, LIMITS, 'row')
    if (!result.ok) throw new Error(`premise: accepted, was ${JSON.stringify(result.refusals)}`)
    expect(result.document.scheduleData.highlightBoxes ?? [], 'premise: the box went with its group').toHaveLength(0)
    expect((result.document.scheduleData.commentBoxes ?? []).some((one) => one.id === COMMENT_ID)).toBe(false)
  })
})

describe(`FR-019: ${MERGE_MAPS}`, () => {
  const DEFAULTS: Record<string, unknown> = (() => {
    const out: Record<string, any> = {}
    for (const [key, value] of Object.entries(SETTINGS_DEFAULTS)) {
      const parts = key.split('.')
      let at = out
      for (const part of parts.slice(0, -1)) at = at[part] ??= {}
      at[parts[parts.length - 1]!] = structuredClone(value)
    }
    return out
  })()

  const requestOf = (incoming: Document, mapping: 'allSame' | 'allDifferent'): ImportRequest => ({
    current: documentWith([]),
    incoming,
    format: 'grsJson',
    choice: 'merge',
    validationPassed: true,
    anotherOpenInProgress: false,
    unsavedEditsDiscardConfirmed: true,
    merge: { mapping: { kind: mapping }, profileConflict: 'keepExisting', settingsConflict: 'keepExisting' },
    defaultSettings: structuredClone(DEFAULTS) as never,
    importSessionId: 'cr-777-session',
  })

  const incomingWithSnap = (): Document =>
    documentWith([commentRow({ id: OTHER_COMMENT_ID, leaderTarget: { type: 'task', taskUid: BAR_UID, snapPart: 'planBar', snapPoint: 'topMiddle' } })])

  it('a task added as a different task carries the tip to its new UID', () => {
    const outcome = importDocument(requestOf(incomingWithSnap(), 'allDifferent'))
    if (!outcome.ok) throw new Error(`premise: accepted, was ${JSON.stringify(outcome.refusal)}`)
    const renumbered = outcome.report.addedAsDifferent.find((one) => one.incomingTaskUid === BAR_UID)
    if (renumbered === undefined) throw new Error('premise: the incoming task was renumbered')
    expect(renumbered.taskUid).not.toBe(BAR_UID)
    const target = targetOf(outcome.document, OTHER_COMMENT_ID)
    expect(target['taskUid']).toBe(renumbered.taskUid)
    expect([target['snapPart'], target['snapPoint']]).toEqual(['planBar', 'topMiddle'])
  })

  it('a tip that names a task the merge did not take is told to the person', () => {
    // Why: the alpha row kept a free point beside the snap; a beta snapped row holds no fallback (ET-22), so a
    // missing target is told to the person (JDG-3547) as a dropped comment box reference.
    const incoming = documentWith([
      commentRow({
        id: OTHER_COMMENT_ID,
        leaderTarget: { type: 'task', taskUid: 999, snapPart: 'planBar', snapPoint: 'topMiddle' },
      }),
    ])
    const outcome = importDocument(requestOf(incoming, 'allDifferent'))
    if (!outcome.ok) throw new Error(`premise: accepted, was ${JSON.stringify(outcome.refusal)}`)
    expect(outcome.report.droppedReferences).toContainEqual(expect.objectContaining({ what: 'commentBox', owner: OTHER_COMMENT_ID }))
  })

  it('a task taken as the same task keeps the UID the tip names', () => {
    const outcome = importDocument(requestOf(incomingWithSnap(), 'allSame'))
    if (!outcome.ok) throw new Error(`premise: accepted, was ${JSON.stringify(outcome.refusal)}`)
    expect(targetOf(outcome.document, OTHER_COMMENT_ID)['taskUid']).toBe(BAR_UID)
  })
})
