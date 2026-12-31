// File: state-machine-unsaved-edits.contract.test: Contract test: table T-290 unsavedEditsStateMachine (figure F-036) against advanceScreenSession.


import { describe, expect, it } from 'vitest'

import {
  advanceScreenSession,
  emptyScreenSession,
  type ScreenSession,
  type SessionEvent,
} from '../../src/use-case/advance-screen-session/advance-screen-session'
import { emptyFileFlowValues } from '../../src/use-case/advance-screen-session/file-flow-values'
import { NO_EFFECTS } from '../../src/use-case/step-by-table/step-by-table'
import { branchHolds } from './guard-language'
import { readStateMachineView } from './state-machine-manuscript'

type Loose = Record<string, unknown>
type RawGuard = { readonly name?: string; readonly not?: boolean; readonly in?: string }
type RawBranch = { readonly to?: string; readonly guard?: readonly RawGuard[]; readonly effect?: string }
type RawCell = RawBranch | readonly RawBranch[]
type RawState = { readonly key: string; readonly initial: boolean; readonly parent: string | null; readonly carries: readonly unknown[] }
type RawMachine = {
  readonly name: string
  readonly states: readonly RawState[]
  readonly transitions: Readonly<Record<string, Readonly<Record<string, RawCell>>>>
}
type RawEvent = { readonly key: string; readonly carries: readonly { readonly name: string }[] }
type RawRegion = { readonly region: string; readonly holds?: string; readonly events: readonly RawEvent[]; readonly machines: readonly RawMachine[] }

// Spec: SD-5
const REGIONS = (
  readStateMachineView() as {
    readonly regions: readonly RawRegion[]
  }
).regions.filter((r) => r.holds !== 'documentData')

function regionNamed(name: string): RawRegion {
  const region = REGIONS.find((r) => r.region === name)
  if (region === undefined) throw new Error(`state-machines.json has no region "${name}"`)
  return region
}

const FLOW = regionNamed('fileFlow')
const OTHER_REGIONS = REGIONS.map((r) => r.region).filter((name) => name !== FLOW.region)
const UNSAVED = FLOW.machines.find((m) => m.name === 'unsavedEditsStateMachine')
if (UNSAVED === undefined) throw new Error('T-290 lost unsavedEditsStateMachine')
const MACHINE: RawMachine = UNSAVED

const UNSAVED_ONLY = ['documentEditApplied', 'newDocumentApplied', 'startupDocumentHeld'] as const
const SHARED = ['documentOpenApplied', 'documentFileSaved'] as const

function flowOf(session: ScreenSession): Loose {
  return (session as unknown as Loose)['fileFlow'] as Loose
}

function unsavedOf(session: ScreenSession): Loose {
  return flowOf(session)['currentUnsavedEditsState'] as Loose
}

function step(session: ScreenSession, event: Loose): ReturnType<typeof advanceScreenSession> {
  return advanceScreenSession(session, event as unknown as SessionEvent)
}

function withFlow(fields: Loose): ScreenSession {
  return { ...(emptyScreenSession as unknown as Loose), fileFlow: { ...flowOf(emptyScreenSession), ...fields } } as unknown as ScreenSession
}

function question(row: string): Loose {
  return { manner: 'NT-7', question: row, items: [{ name: 'Task A', isShownOnAnotherTaskGroup: false }] }
}

const CANDIDATES = [{ currentUid: 1, currentName: 'Task A', incomingUid: 7, incomingName: 'Task A' }]
// Spec: FR-155
const FIX_BUNDLE: readonly Loose[] = [{ fixRow: 'FA-11', taskUid: 3 }]

const OPERATIONS: readonly Loose[] = [
  { kind: 'idle' },
  { kind: 'readingDocumentFile', openRoute: 'reopen' },
  { kind: 'readingDocumentFile', openRoute: 'drop' },
  // Why: a real awaitingOpenChoice carries the file it asks about; the table keeps that value on a refusing move.
  { kind: 'awaitingOpenChoice', incomingFile: { fileName: 'plan.xml', byteLength: 2048, documentTitle: 'Plan' } },
  { kind: 'awaitingDiscardAnswer' },
  { kind: 'importingDocument' },
  { kind: 'awaitingMergeMapping', mergeCandidates: CANDIDATES, unreadColumns: ['Cost'] },
  { kind: 'writingDocumentFile', fixBundle: null },
  { kind: 'writingDocumentFile', fixBundle: FIX_BUNDLE },
]

const CONFIRMATIONS: readonly Loose[] = [
  { kind: 'notAsked' },
  { kind: 'questionAsked', question: question('QN-5'), owedAction: null },
  { kind: 'questionAsked', question: question('QN-1'), owedAction: { kind: 'changeDocument', writes: [[{ kind: 'CM-35' }]], created: null } },
]

const ROOTS: readonly Loose[] = [
  { openedFileName: null, skippedPredecessorLinks: [], droppedTaskNames: [], missingTaskNames: [] },
  { openedFileName: 'plan.xml', skippedPredecessorLinks: [], droppedTaskNames: ['Task B'], missingTaskNames: [] },
]

const EVENT_VARIANTS: Readonly<Record<string, readonly Loose[]>> = {
  documentOpenAsked: ['chooser', 'drop', 'reopen'].map((openRoute) => ({ openRoute })),
  agentDocumentHanded: [{}],
  // Spec: OP-22
  agentReopenAsked: [{}],
  // Spec: FR-155, SX-3
  documentFileWriteAsked: [
    { writeForm: { kind: 'save' }, fixBundle: null },
    { writeForm: { kind: 'export', format: 'MF-1' }, fixBundle: null },
    { writeForm: { kind: 'beforeFixOverwrite' }, fixBundle: FIX_BUNDLE },
    { writeForm: { kind: 'beforeFixBackup' }, fixBundle: FIX_BUNDLE },
  ],
  openChoiceAnswered: ['replace', 'merge', 'baseline'].map((openChoice) => ({ openChoice, question: question('QN-5') })),
  mergeMappingAnswered: [{ mergeMapping: { kind: 'allSame' } }, { mergeMapping: { kind: 'cancelImport' } }],
  confirmationAnswered: [{ isProceeding: true }, { isProceeding: false }],
  changeQuestionRaised: [{ question: question('QN-1'), owedAction: { kind: 'changeDocument', writes: [], created: null } }],
  newDocumentEntryPressed: [true, false].map((hasStartupTemplate) => ({ hasStartupTemplate, question: question('QN-5') })),
  grsResetEntryPressed: [{ question: question('QN-11') }],
  flowSurfaceClosed: ['U-56', 'U-61', 'U-62', 'U-72', 'U-73'].map((surfaceName) => ({ surfaceName })),
  documentFileRead: [false, true].map((isReplacePermitted) => ({ question: question('QN-5'), isReplacePermitted, documentFormat: 'IO-2' })),
  // Spec: OP-24, OP-4
  limitationsAccepted: [{}],
  baselineQuestionRaised: [{ question: question('QN-22') }],
  missingReferenceQuestionRaised: [{ question: question('QN-30') }],
  documentOpenFailed: [{}],
  mergeMappingAsked: [{ mergeCandidates: CANDIDATES, unreadColumns: ['Notes'] }],
  brokenSpotsAsked: [{ unreadColumns: ['colour'], leftOutTaskNames: ['Design'], cutTexts: [], leftOutHyperlinkUrls: [] }],
  brokenSpotsAccepted: [{}],
  documentOpenApplied: [
    { skippedPredecessorLinks: [], removedParentReferences: [], skippedBaselines: [], droppedTaskNames: [], missingTaskNames: [], reportedCounts: [], openedFileName: 'next.xml', openChoice: 'replace', isHandedDocument: false },
    { skippedPredecessorLinks: [], removedParentReferences: [], skippedBaselines: [], droppedTaskNames: ['Task C'], missingTaskNames: [], reportedCounts: [], openedFileName: null, openChoice: 'replace', isHandedDocument: false },
    // Spec: IMPS-2123
    { skippedPredecessorLinks: [], removedParentReferences: [], skippedBaselines: [], droppedTaskNames: [], missingTaskNames: [], reportedCounts: [], openedFileName: null, openChoice: 'replace', isHandedDocument: true },
    { skippedPredecessorLinks: [], removedParentReferences: [], skippedBaselines: [], droppedTaskNames: [], missingTaskNames: [], reportedCounts: [], openedFileName: null, openChoice: 'merge', isHandedDocument: true },
    { skippedPredecessorLinks: [], removedParentReferences: [], skippedBaselines: [], droppedTaskNames: ['Task C'], missingTaskNames: [], reportedCounts: [], openedFileName: 'next.xml', openChoice: 'baseline', isHandedDocument: false },
  ],
  overwriteQuestionRaised: [{ question: question('QN-4') }],
  documentFileSaved: [{ openedFileName: 'saved.xml' }, { openedFileName: null }],
  diagnosticFixBackupSaved: [{}],
  documentFileWriteEnded: [{}],
  documentEditApplied: [{ isBackToSavedDocument: false }, { isBackToSavedDocument: true }],
  newDocumentApplied: [{}],
  startupDocumentHeld: [{}],
}

function flowEvents(): Loose[] {
  return FLOW.events.flatMap((ev) => {
    const variants = EVENT_VARIANTS[ev.key]
    if (variants === undefined) throw new Error(`no sample for fileFlow/${ev.key}`)
    return variants.map((v) => ({ type: ev.key, ...v }))
  })
}

function describeEvent(event: Loose): string {
  const parts = Object.entries(event)
    .filter(([k]) => k !== 'type')
    .map(([k, v]) => (k === 'question' ? String((v as Loose)['question']) : `${k}=${JSON.stringify(v)}`))
  return `${String(event['type'])}${parts.length === 0 ? '' : `(${parts.join(', ')})`}`
}

function expectedKind(from: string, event: Loose, fields: Loose = {}): string | undefined {
  const cell = MACHINE.transitions[String(event['type'])]?.[from]
  if (cell === undefined) return undefined
  const branches = Array.isArray(cell) ? (cell as readonly RawBranch[]) : [cell as RawBranch]
  const values = { ...flowOf(emptyScreenSession), ...fields, currentUnsavedEditsState: { kind: from } }
  return branches.find((b) => branchHolds({ region: 'fileFlow', values, event }, b))?.to
}

function other(kind: string): string {
  return kind === 'nothingUnsaved' ? 'editsUnsaved' : 'nothingUnsaved'
}

type Context = { name: string; fields: Loose }

function contexts(): Context[] {
  const out: Context[] = []
  for (const op of OPERATIONS) {
    for (const cf of CONFIRMATIONS) {
      for (const [i, root] of ROOTS.entries()) {
        const opName = `${String(op['kind'])}${op['openRoute'] === undefined ? '' : `(${String(op['openRoute'])})`}`
        const cfName = `${String(cf['kind'])}${cf['question'] === undefined ? '' : `(${String((cf['question'] as Loose)['question'])})`}`
        out.push({ name: `${opName} & ${cfName} & root${i}`, fields: { ...root, currentFileOperationState: op, currentConfirmationState: cf } })
      }
    }
  }
  return out
}

function cellCases(): (readonly [string, string, Loose, Loose])[] {
  return MACHINE.states.flatMap((s) =>
    contexts().flatMap((c) =>
      flowEvents().map((event) => [`${s.key} & ${c.name} x ${describeEvent(event)}`, s.key, c.fields, event] as const),
    ),
  )
}

describe('T-290 manuscript: unsavedEditsStateMachine holds the two states and five events the table names', () => {
  it('states nothingUnsaved (initial) and editsUnsaved, flat, carrying no values', () => {
    expect(MACHINE.states.map((s) => [s.key, s.initial, s.parent, s.carries.length])).toEqual([
      ['nothingUnsaved', true, null, 0],
      ['editsUnsaved', false, null, 0],
    ])
  })

  it('every cell of the table, the absent pairs included', () => {
    const table: Record<string, Record<string, string | undefined>> = {}
    for (const ev of FLOW.events) {
      table[ev.key] = Object.fromEntries(
        MACHINE.states.map((s) => [
          s.key,
          [...new Set(EVENT_VARIANTS[ev.key]?.map((v) => expectedKind(s.key, { type: ev.key, ...v }) ?? '—'))].join('|'),
        ]),
      )
    }
    expect(Object.keys(MACHINE.transitions).sort()).toEqual([...SHARED, ...UNSAVED_ONLY].sort())
    expect(table['documentEditApplied']).toEqual({ nothingUnsaved: 'editsUnsaved', editsUnsaved: '—|nothingUnsaved' })
    expect(table['documentOpenApplied']).toEqual({
      nothingUnsaved: '—|editsUnsaved',
      editsUnsaved: 'nothingUnsaved|—',
    })
    for (const key of ['documentFileSaved', 'newDocumentApplied', 'startupDocumentHeld']) {
      expect(table[key], key).toEqual({ nothingUnsaved: '—', editsUnsaved: 'nothingUnsaved' })
    }
    for (const ev of FLOW.events.filter((e) => !(e.key in MACHINE.transitions))) {
      expect(table[ev.key], ev.key).toEqual({ nothingUnsaved: '—', editsUnsaved: '—' })
    }
    expect(FLOW.events.find((e) => e.key === 'documentOpenApplied')?.carries.map((c) => c.name)).toContain('openChoice')
  })
})

describe('T-290 initial state: the root\'s empty session holds nothingUnsaved', () => {
  it('emptyScreenSession.fileFlow.currentUnsavedEditsState is nothingUnsaved and carries nothing else', () => {
    expect(unsavedOf(emptyScreenSession)).toEqual({ kind: MACHINE.states.find((s) => s.initial)?.key })
  })

  it('emptyFileFlowValues is the value the root session holds', () => {
    expect(emptyFileFlowValues.currentUnsavedEditsState).toEqual({ kind: 'nothingUnsaved' })
    expect(flowOf(emptyScreenSession)['currentUnsavedEditsState']).toEqual(emptyFileFlowValues.currentUnsavedEditsState)
  })
})

describe('SD-3 (T-290): every unsavedEditsStateMachine state x every fileFlow event, crossed with the other two machines', () => {
  // Spec: IMPS-981
  it.each(cellCases())('%s', (_, kind, fields, event) => {
    const before = { kind }
    const session = withFlow({ ...fields, currentUnsavedEditsState: before })
    const after = unsavedOf(step(session, event).state)
    const want = expectedKind(kind, event, fields)
    if (want === undefined) {
      expect(after, 'SF-3 / NFR-010: a — cell keeps the same reference').toBe(before)
      return
    }
    expect(after, 'the machine carries no values').toEqual({ kind: want })
  })
})

describe('OP-3: the choice is read from the landing, both ways of the guarded pair', () => {
  const landed = (openChoice: string, isHandedDocument = false): Loose => ({ type: 'documentOpenApplied', skippedPredecessorLinks: [], droppedTaskNames: [], missingTaskNames: [], reportedCounts: [], openedFileName: null, openChoice, isHandedDocument })
  const importing = (kind: string): ScreenSession =>
    withFlow({ currentFileOperationState: { kind: 'importingDocument' }, currentUnsavedEditsState: { kind } })

  it('どちらになるかを`GRS` が勝手に決めてはならない（MUST NOT）', () => {
    for (const openChoice of ['merge', 'baseline']) {
      expect(unsavedOf(step(importing('nothingUnsaved'), landed(openChoice)).state), openChoice).toEqual({ kind: 'editsUnsaved' })
      const edited = importing('editsUnsaved')
      expect(unsavedOf(step(edited, landed(openChoice)).state), openChoice).toBe(unsavedOf(edited))
    }
    const clean = importing('nothingUnsaved')
    expect(unsavedOf(step(clean, landed('replace')).state)).toBe(unsavedOf(clean))
    expect(unsavedOf(step(importing('editsUnsaved'), landed('replace')).state)).toEqual({ kind: 'nothingUnsaved' })
  })

  // Spec: IMPS-2123
  it('IMPS-2123: a replace with the document the Agent API handed leaves edits unsaved; a replace read from a file does not', () => {
    expect(unsavedOf(step(importing('nothingUnsaved'), landed('replace', true)).state)).toEqual({ kind: 'editsUnsaved' })
    const edited = importing('editsUnsaved')
    expect(unsavedOf(step(edited, landed('replace', true)).state)).toBe(unsavedOf(edited))
    const clean = importing('nothingUnsaved')
    expect(unsavedOf(step(clean, landed('replace', false)).state)).toBe(unsavedOf(clean))
    expect(unsavedOf(step(importing('editsUnsaved'), landed('replace', false)).state)).toEqual({ kind: 'nothingUnsaved' })
  })
})

describe('FR-100: the machine is what says whether unsaved edits exist', () => {
  const run = (events: readonly Loose[]): string[] => {
    let session = emptyScreenSession
    return events.map((event) => {
      session = step(session, event).state
      return String(unsavedOf(session)['kind'])
    })
  }

  it('`GRS` は、**離れる前に宿主の警告が出るようにすること（MUST）', () => {
    expect(
      run([
        { type: 'documentEditApplied', isBackToSavedDocument: false },
        { type: 'documentEditApplied', isBackToSavedDocument: false },
        { type: 'documentFileSaved', openedFileName: 'a.xml' },
        { type: 'documentEditApplied', isBackToSavedDocument: false },
        { type: 'newDocumentApplied' },
        { type: 'documentEditApplied', isBackToSavedDocument: false },
        { type: 'startupDocumentHeld' },
      ]),
    ).toEqual(['editsUnsaved', 'editsUnsaved', 'nothingUnsaved', 'editsUnsaved', 'nothingUnsaved', 'editsUnsaved', 'nothingUnsaved'])
  })

  // Spec: IMPS-977
  it('未保存の編集が無いときに出させてはならない（MUST NOT）', () => {
    const quiet = flowEvents().filter((e) => e['type'] !== 'documentEditApplied' && !(e['type'] === 'documentOpenApplied' && (e['openChoice'] !== 'replace' || e['isHandedDocument'] === true)))
    for (const event of quiet) {
      expect(unsavedOf(step(emptyScreenSession, event).state), describeEvent(event)).toBe(unsavedOf(emptyScreenSession))
    }
  })
})

const READ_BY_OTHER_MACHINES: ReadonlySet<string> = new Set(
  FLOW.machines
    .filter((m) => m.name !== 'unsavedEditsStateMachine')
    .flatMap((m) => Object.entries(m.transitions))
    .filter(([, row]) => JSON.stringify(row).includes('"unsavedEditsStateMachine.'))
    .map(([event]) => event),
)

describe('orthogonality: unsavedEditsStateMachine and the other two fileFlow machines do not read each other', () => {
  // Why: limitationsAccepted asks QN-5 after the U-72 OK on the reopen and the drop roads (OP-24).
  it('only the QN-5 events read this machine (FR-095)', () => {
    expect([...READ_BY_OTHER_MACHINES].sort()).toEqual(['documentFileRead', 'limitationsAccepted', 'newDocumentEntryPressed', 'openChoiceAnswered'])
  })

  const pairs = MACHINE.states.flatMap((s) =>
    contexts().flatMap((c) =>
      flowEvents().filter((e) => !READ_BY_OTHER_MACHINES.has(String(e['type']))).map((event) => [`${s.key} vs ${other(s.key)} & ${c.name} x ${describeEvent(event)}`, s.key, c.fields, event] as const),
    ),
  )

  it.each(pairs)('%s', (_, kind, fields, event) => {
    const one = step(withFlow({ ...fields, currentUnsavedEditsState: { kind } }), event)
    const two = step(withFlow({ ...fields, currentUnsavedEditsState: { kind: other(kind) } }), event)
    const pick = (s: ScreenSession): Loose => {
      const { currentUnsavedEditsState: _drop, ...rest } = flowOf(s)
      return rest
    }
    expect(pick(one.state), 'root, currentFileOperationState and currentConfirmationState ignore this machine').toEqual(pick(two.state))
    expect(one.effects, 'effects ignore this machine').toEqual(two.effects)
  })

  const ownCases = contexts().flatMap((c) =>
    MACHINE.states.flatMap((s) => UNSAVED_ONLY.map((type) => [`${s.key} & ${c.name} x ${type}`, s.key, c.fields, type] as const)),
  )

  it.each(ownCases)('%s: currentFileOperationState, currentConfirmationState and root stay the same reference; no effect', (_, kind, fields, type) => {
    const session = withFlow({ ...fields, currentUnsavedEditsState: { kind } })
    // Why: documentEditApplied carries isBackToSavedDocument (T-290); false is the reading of a landing that is no undo back.
    const event: Loose = type === 'documentEditApplied' ? { type, isBackToSavedDocument: false } : { type }
    const result = step(session, event)
    const before = flowOf(session)
    const after = flowOf(result.state)
    // Spec: T-290, FR-095
    const rootMoves = type === 'newDocumentApplied' && before['openedFileName'] !== null
    for (const key of ['currentFileOperationState', 'currentConfirmationState', 'openedFileName', 'droppedTaskNames', 'missingTaskNames']) {
      if (key === 'openedFileName' && type === 'newDocumentApplied') expect(after[key], key).toBeNull()
      else expect(after[key], key).toBe(before[key])
    }
    expect(result.effects).toBe(NO_EFFECTS)
    if (expectedKind(kind, event, fields) === undefined && !rootMoves) expect(result.state, 'SF-3: the same session reference').toBe(session)
  })

  it('a — cell of this machine on a shared event with nothing else moving returns the same session and NO_EFFECTS', () => {
    const cases: [string, Loose][] = [
      ['nothingUnsaved', { type: 'documentOpenApplied', skippedPredecessorLinks: [], droppedTaskNames: [], missingTaskNames: [], reportedCounts: [], openedFileName: null, openChoice: 'replace', isHandedDocument: false }],
      ['editsUnsaved', { type: 'documentOpenApplied', skippedPredecessorLinks: [], droppedTaskNames: [], missingTaskNames: [], reportedCounts: [], openedFileName: null, openChoice: 'merge', isHandedDocument: false }],
      ['nothingUnsaved', { type: 'documentFileSaved', openedFileName: null }],
    ]
    for (const [kind, event] of cases) {
      const session = withFlow({ currentUnsavedEditsState: { kind } })
      const result = step(session, event)
      expect(result.state, `${kind} x ${describeEvent(event)}`).toBe(session)
      expect(result.effects).toBe(NO_EFFECTS)
    }
  })
})

describe('SS-5: every event of the other regions leaves currentUnsavedEditsState at the same reference', () => {
  const sample: Record<string, unknown> = {
    surfaceName: 'U-56',
    target: 'surface',
    rung: 'confirmation',
    armKind: 'dependencyArmed',
    shapeKind: null,
    glyph: null,
    subject: { selection: { items: [], isOrdered: false }, taskGroupIds: [] },
    date: '2026-01-05',
    percent: 100,
    end: 'max',
    language: 'en',
    taskUid: 1,
    rememberedActual: null,
    reason: 'RS-27',
    affectedCount: null,
    silentWatchers: 1,
    pressRow: 'PTD-5',
    pressedOn: null,
    axis: 'position',
    fieldRow: 'PR-1',
    created: { kind: 'task', uid: 3 },
    pickedObjects: { items: [{ kind: 'task', uid: 1 }], isOrdered: true },
  }
  const cases = OTHER_REGIONS.flatMap((name) =>
    regionNamed(name).events.map((ev) => {
      const event: Loose = { type: ev.key }
      for (const c of ev.carries) event[c.name] = c.name in sample ? sample[c.name] : true
      return [`${name}/${ev.key}`, event] as const
    }),
  )
  it.each(cases)('%s', (_, event) => {
    const edited = withFlow({ currentUnsavedEditsState: { kind: 'editsUnsaved' } })
    expect(unsavedOf(step(edited, event).state)).toBe(unsavedOf(edited))
  })
})
