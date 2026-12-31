// File: state-machine-file-flow.contract.test: Contract test: table T-250 SD-3 -- the fileFlow manuscript (T-290) against advanceScreenSession.


import { describe, expect, it } from 'vitest'

import {
  advanceScreenSession,
  emptyScreenSession,
  type ScreenSession,
  type SessionEvent,
} from '../../src/use-case/advance-screen-session/advance-screen-session'
import { NO_EFFECTS } from '../../src/use-case/step-by-table/step-by-table'
import { branchHolds } from './guard-language'
import { currentStateFieldOf, readStateMachineView } from './state-machine-manuscript'

type Loose = Record<string, unknown>
type RawGuard = { readonly name?: string; readonly not?: boolean; readonly in?: string }
type RawBranch = {
  readonly to?: string
  readonly guard?: readonly RawGuard[]
  readonly effect?: string
  readonly effectArgument?: string
}
type RawCell = RawBranch | readonly RawBranch[]
type StateEffect = { readonly effect: string; readonly effectArgument?: string }
type RawState = {
  readonly key: string
  readonly parent: string | null
  readonly initial: boolean
  readonly entry?: StateEffect
  readonly exit?: StateEffect
}
type RawMachine = {
  readonly name: string
  readonly states: readonly RawState[]
  readonly transitions: Readonly<Record<string, Readonly<Record<string, RawCell>>>>
}
type RawEvent = { readonly key: string; readonly carries: readonly { readonly name: string }[] }
type RawRegion = {
  readonly region: string
  readonly events: readonly RawEvent[]
  readonly machines: readonly RawMachine[]
  readonly root: { readonly transitions: Readonly<Record<string, RawCell>> }
}

const REGIONS = (
  readStateMachineView() as {
    readonly regions: readonly RawRegion[]
  }
).regions

function regionNamed(name: string): RawRegion {
  const region = REGIONS.find((r) => r.region === name)
  if (region === undefined) throw new Error(`state-machines.json has no region "${name}"`)
  return region
}

const FLOW = regionNamed('fileFlow')
const OTHER_REGIONS = ['screen', 'notifications', 'gesture'] as const

// Spec: T-290
function fieldOf(machineName: string): string {
  return currentStateFieldOf(machineName)
}

function branchesOf(cell: RawCell | undefined): readonly RawBranch[] {
  if (cell === undefined) return []
  return Array.isArray(cell) ? (cell as readonly RawBranch[]) : [cell as RawBranch]
}

function regionsOf(session: ScreenSession): Loose {
  return session as unknown as Loose
}

function flowOf(session: ScreenSession): Loose {
  return regionsOf(session)['fileFlow'] as Loose
}

function kindOf(value: unknown): string {
  return String((value as Loose)['kind'])
}

function step(session: ScreenSession, event: Loose): ReturnType<typeof advanceScreenSession> {
  return advanceScreenSession(session, event as unknown as SessionEvent)
}

function withFlow(fields: Loose): ScreenSession {
  return { ...regionsOf(emptyScreenSession), fileFlow: { ...flowOf(emptyScreenSession), ...fields } } as unknown as ScreenSession
}

// Spec: QN-1, QN-4, QN-5, QN-11, NT-7
function question(row: string): Loose {
  return { manner: 'NT-7', question: row, items: [{ name: 'Task A', isShownOnAnotherTaskGroup: false }] }
}

const CHANGE_WRITES: Loose = { kind: 'changeDocument', writes: [[{ kind: 'CM-35' }]], created: null }
const START_NEW: Loose = { kind: 'startNewDocument' }
// Spec: FR-153
const RESET_GRS: Loose = { kind: 'resetGrs' }
const CANDIDATES = [{ currentUid: 1, currentName: 'Task A', incomingUid: 7, incomingName: 'Task A' }]
// Spec: FR-155
const FIX_BUNDLE: readonly Loose[] = [{ fixRow: 'FA-11', taskUid: 3 }]

const FILE_OPERATION_VALUES: Readonly<Record<string, readonly Loose[]>> = {
  idle: [{}],
  // Spec: OP-15, OP-2
  readingDocumentFile: ['chooser', 'drop', 'reopen', 'baseline', 'handed'].map((openRoute) => ({ openRoute })),
  awaitingOpenChoice: [{ incomingFile: { fileName: 'next.json', byteLength: 120, documentTitle: null } }],
  awaitingDiscardAnswer: [{}],
  importingDocument: [{}],
  awaitingMergeMapping: [{ mergeCandidates: CANDIDATES, unreadColumns: ['Cost'] }],
  // Spec: FR-382, IMPS-2014
  awaitingBrokenSpotsAnswer: ['chooser', 'drop'].map((openRoute) => ({ openRoute, unreadColumns: ['colour'], leftOutTaskNames: ['Design', null], cutTexts: [{ holderKind: 'Task', holderName: 'Design', holderNumber: 1, column: 'Task.name', characterCount: 600, characterLimit: 512 }], leftOutHyperlinkUrls: [] })),
  leavingOutBrokenSpots: ['chooser', 'drop', 'reopen', 'baseline'].map((openRoute) => ({ openRoute })),
  writingDocumentFile: [{ fixBundle: null }, { fixBundle: FIX_BUNDLE }],
  // Spec: OP-24, IMPS-1033
  awaitingImportLimitationsAcceptance: ['chooser', 'drop', 'reopen', 'baseline'].map((openRoute) => ({
    openRoute, incomingFile: { fileName: 'next.xml', byteLength: 120, documentTitle: null }, question: question('QN-5'),
  })),
  awaitingExportLimitationsAcceptance: [{ writeForm: { kind: 'export', format: 'IO-1' } }],
}

const CONFIRMATION_VALUES: Readonly<Record<string, readonly Loose[]>> = {
  notAsked: [{}],
  questionAsked: [
    { question: question('QN-1'), owedAction: CHANGE_WRITES },
    { question: question('QN-5'), owedAction: START_NEW },
    { question: question('QN-5'), owedAction: null },
    { question: question('QN-4'), owedAction: null },
    { question: question('QN-11'), owedAction: RESET_GRS },
  ],
}

// Spec: MG-11, MG-14, RS-73
const ROOT_VALUES: readonly Loose[] = [
  { openedFileName: null, skippedPredecessorLinks: [], droppedTaskNames: [], missingTaskNames: [], exceptionDaysWithUnreadTimes: [], reportedCounts: [] },
  { openedFileName: 'plan.xml', skippedPredecessorLinks: [], droppedTaskNames: ['Task B', null], missingTaskNames: [], exceptionDaysWithUnreadTimes: [], reportedCounts: [] },
  { openedFileName: 'plan.xml', skippedPredecessorLinks: [], droppedTaskNames: [], missingTaskNames: ['Task M'], exceptionDaysWithUnreadTimes: [], reportedCounts: [{ reason: 'RS-14', count: 3 }] },
  { openedFileName: 'plan.xml', skippedPredecessorLinks: [], droppedTaskNames: [], missingTaskNames: [], exceptionDaysWithUnreadTimes: [{ fromDate: '2027-01-11T00:00:00', name: null }], reportedCounts: [] },
]

function machine(name: string): RawMachine {
  const found = FLOW.machines.find((m) => m.name === name)
  if (found === undefined) throw new Error(`T-290 lost ${name}`)
  return found
}

const OPERATION = machine('fileOperationStateMachine')
const CONFIRMATION = machine('confirmationStateMachine')

function describeValue(value: Loose): string {
  const q = value['question'] as Loose | undefined
  const owed = value['owedAction'] as Loose | null | undefined
  const parts = Object.entries(value)
    .filter(([k]) => k !== 'kind' && k !== 'question' && k !== 'owedAction' && k !== 'mergeCandidates' && k !== 'unreadColumns')
    .map(([k, v]) => `${k}=${String(v)}`)
  if (q !== undefined) parts.push(String(q['question']))
  if (owed !== undefined) parts.push(`owed=${owed === null ? 'null' : String(owed['kind'])}`)
  return parts.length === 0 ? '' : `(${parts.join(', ')})`
}

function crossedSessions(): { name: string; session: ScreenSession }[] {
  const out: { name: string; session: ScreenSession }[] = []
  for (const op of OPERATION.states) {
    for (const opCarried of FILE_OPERATION_VALUES[op.key] ?? []) {
      for (const cf of CONFIRMATION.states) {
        for (const cfCarried of CONFIRMATION_VALUES[cf.key] ?? []) {
          for (const [i, root] of ROOT_VALUES.entries()) {
            const opValue = { kind: op.key, ...opCarried }
            const cfValue = { kind: cf.key, ...cfCarried }
            out.push({
              name: `${op.key}${describeValue(opValue)} & ${cf.key}${describeValue(cfValue)} & root${i}`,
              session: withFlow({ ...root, currentFileOperationState: opValue, currentConfirmationState: cfValue }),
            })
          }
        }
      }
    }
  }
  return out
}

const EVENT_VARIANTS: Readonly<Record<string, readonly Loose[]>> = {
  // Why: OP-15 (T-290 openRoute) -- `baseline` is the pre-change-plan entrance when no plan is overlaid.
  documentOpenAsked: ['chooser', 'drop', 'reopen', 'baseline'].map((openRoute) => ({ openRoute })),
  agentDocumentHanded: [{}],
  // Spec: OP-22
  agentReopenAsked: [{}],
  // Spec: FR-155, SX-3
  documentFileWriteAsked: [
    { writeForm: { kind: 'save' }, fixBundle: null },
    { writeForm: { kind: 'export', format: 'MF-1' }, fixBundle: null },
    // Spec: IMPS-1033
    { writeForm: { kind: 'export', format: 'IO-1' }, fixBundle: null },
    { writeForm: { kind: 'beforeFixOverwrite' }, fixBundle: FIX_BUNDLE },
    { writeForm: { kind: 'beforeFixBackup' }, fixBundle: FIX_BUNDLE },
  ],
  openChoiceAnswered: ['replace', 'merge', 'baseline'].map((openChoice) => ({ openChoice, question: question('QN-5') })),
  mergeMappingAnswered: [{ mergeMapping: { kind: 'allSame' } }, { mergeMapping: { kind: 'cancelImport' } }],
  confirmationAnswered: [{ isProceeding: true }, { isProceeding: false }],
  changeQuestionRaised: [{ question: question('QN-1'), owedAction: CHANGE_WRITES }],
  newDocumentEntryPressed: [{ question: question('QN-5') }],
  grsResetEntryPressed: [{ question: question('QN-11') }],
  flowSurfaceClosed: ['U-56', 'U-61', 'U-62', 'U-72', 'U-73', 'U-30'].map((surfaceName) => ({ surfaceName })),
  // Why: isReplacePermitted is read on the agentReopen road only (OP-22); both values walk every road.
  // Spec: OP-24
  documentFileRead: [false, true].flatMap((isReplacePermitted) => ['IO-2', 'IO-1'].map((documentFormat) => ({
    question: question('QN-5'), incomingFile: { fileName: 'next.json', byteLength: 120, documentTitle: null }, isReplacePermitted, documentFormat,
  }))),
  limitationsAccepted: [{}],
  // Spec: OP-4, OP-9
  baselineQuestionRaised: [{ question: question('QN-22') }, { question: question('QN-23') }],
  missingReferenceQuestionRaised: [{ question: question('QN-30') }],
  documentOpenFailed: [{}],
  mergeMappingAsked: [{ mergeCandidates: CANDIDATES, unreadColumns: ['Notes'] }],
  brokenSpotsAsked: [
    { unreadColumns: ['colour'], leftOutTaskNames: ['Design'], cutTexts: [], leftOutHyperlinkUrls: [] },
    { unreadColumns: [], leftOutTaskNames: [null], cutTexts: [{ holderKind: 'Task', holderName: 'Design', holderNumber: 1, column: 'Task.name', characterCount: 600, characterLimit: 512 }], leftOutHyperlinkUrls: [{ holderKind: 'Task', holderName: 'Design', holderNumber: 1, column: 'Task.name', characterCount: 600, characterLimit: 512 }] },
  ],
  brokenSpotsAccepted: [{}],
  documentOpenApplied: [
    { skippedPredecessorLinks: [], removedParentReferences: [], skippedBaselines: [], droppedTaskNames: ['Task C', null], missingTaskNames: [], exceptionDaysWithUnreadTimes: [], reportedCounts: [], openedFileName: 'next.xml', openChoice: 'replace', isHandedDocument: false },
    { skippedPredecessorLinks: [], removedParentReferences: [], skippedBaselines: [], droppedTaskNames: ['Task C'], missingTaskNames: ['Task M'], exceptionDaysWithUnreadTimes: [], reportedCounts: [], openedFileName: null, openChoice: 'merge', isHandedDocument: true },
    { skippedPredecessorLinks: [], removedParentReferences: [], skippedBaselines: [], droppedTaskNames: [], missingTaskNames: ['Task M', null], exceptionDaysWithUnreadTimes: [], reportedCounts: [], openedFileName: null, openChoice: 'merge', isHandedDocument: false },
    { skippedPredecessorLinks: [], removedParentReferences: [], skippedBaselines: [], droppedTaskNames: [], missingTaskNames: [], exceptionDaysWithUnreadTimes: [], reportedCounts: [], openedFileName: 'next.xml', openChoice: 'baseline', isHandedDocument: false },
    { skippedPredecessorLinks: [], removedParentReferences: [], skippedBaselines: [], droppedTaskNames: [], missingTaskNames: [], exceptionDaysWithUnreadTimes: [], reportedCounts: [], openedFileName: null, openChoice: 'replace', isHandedDocument: true },
    { skippedPredecessorLinks: [], removedParentReferences: [], skippedBaselines: [], droppedTaskNames: [], missingTaskNames: [], exceptionDaysWithUnreadTimes: [], reportedCounts: [{ reason: 'RS-51', count: 2 }], openedFileName: null, openChoice: 'merge', isHandedDocument: false },
    { skippedPredecessorLinks: [], removedParentReferences: [], skippedBaselines: [], droppedTaskNames: [], missingTaskNames: [], exceptionDaysWithUnreadTimes: [{ fromDate: '2027-01-11T00:00:00', name: null }], reportedCounts: [], openedFileName: 'next.xml', openChoice: 'replace', isHandedDocument: false },
    { skippedPredecessorLinks: [], removedParentReferences: [{ childName: 'Basic design', parentUid: 7 }], skippedBaselines: [], droppedTaskNames: [], missingTaskNames: [], exceptionDaysWithUnreadTimes: [], reportedCounts: [], openedFileName: 'next.xml', openChoice: 'replace', isHandedDocument: false },
    { skippedPredecessorLinks: [], removedParentReferences: [], skippedBaselines: [{ taskName: 'Design', start: '2027-02-30T08:00:00', finish: null }], droppedTaskNames: [], missingTaskNames: [], exceptionDaysWithUnreadTimes: [], reportedCounts: [], openedFileName: 'next.xml', openChoice: 'replace', isHandedDocument: false },
  ],
  overwriteQuestionRaised: [{ question: question('QN-4') }],
  documentFileSaved: [{ openedFileName: 'saved.xml' }, { openedFileName: null }],
  diagnosticFixBackupSaved: [{}],
  documentFileWriteEnded: [{}],
  documentEditApplied: [{}],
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
    .map(([k, v]) => {
      if (k === 'question') return String((v as Loose)['question'])
      if (typeof v === 'object' && v !== null) return `${k}=${JSON.stringify(v)}`
      return `${k}=${String(v)}`
    })
  return `${String(event['type'])}${parts.length === 0 ? '' : `(${parts.join(', ')})`}`
}

function pick(cell: RawCell | undefined, flow: Loose, event: Loose): RawBranch | undefined {
  return branchesOf(cell).find((b) => branchHolds({ region: 'fileFlow', values: flow, event }, b))
}

type Fired = { machine: RawMachine; branch: RawBranch }

function firing(flow: Loose, event: Loose): { machines: Fired[]; root: RawBranch | undefined } {
  const type = String(event['type'])
  const machines: Fired[] = []
  for (const m of FLOW.machines) {
    const branch = pick(m.transitions[type]?.[kindOf(flow[fieldOf(m.name)])], flow, event)
    if (branch !== undefined) machines.push({ machine: m, branch })
  }
  return { machines, root: pick(FLOW.root.transitions[type], flow, event) }
}

// Spec: T-290, OP-22
const openRouteOf = (event: Loose): unknown =>
  event['type'] === 'agentDocumentHanded' ? 'handed' : event['type'] === 'agentReopenAsked' ? 'agentReopen' : event['openRoute']

// Spec: T-290, OP-3, FR-022, NT-7
function expectedEffect(branch: StateEffect, flow: Loose, event: Loose): Loose {
  const confirmation = flow['currentConfirmationState'] as Loose
  switch (branch.effect) {
    case 'raiseFlowSurface':
      return { type: 'raiseFlowSurface', surfaceName: branch.effectArgument }
    case 'raiseNotification':
      return { type: 'raiseNotification', reason: branch.effectArgument }
    case 'readDocumentFile':
      return { type: 'readDocumentFile', openRoute: openRouteOf(event) }
    case 'writeDocumentFile':
      // Spec: IMPS-1033
      if (event['type'] === 'limitationsAccepted') return { type: 'writeDocumentFile', writeForm: (flow['currentFileOperationState'] as Loose)['writeForm'] }
      return { type: 'writeDocumentFile', writeForm: event['writeForm'] }
    case 'importIncomingDocument':
      // Spec: FR-382, IMPS-2015
      if (event['type'] === 'brokenSpotsAccepted') return { type: 'importIncomingDocument', answer: { kind: 'brokenSpotsLeftOut' } }
      if (event['type'] === 'mergeMappingAnswered') {
        return { type: 'importIncomingDocument', answer: { kind: 'mergeMapping', mergeMapping: event['mergeMapping'] } }
      }
      if (event['type'] === 'openChoiceAnswered') {
        return { type: 'importIncomingDocument', answer: { kind: 'openChoice', openChoice: event['openChoice'] } }
      }
      // Spec: OP-15, OP-3
      if (['documentFileRead', 'limitationsAccepted'].includes(String(event['type'])) && (flow['currentFileOperationState'] as Loose)['openRoute'] === 'baseline') {
        return { type: 'importIncomingDocument', answer: { kind: 'openChoice', openChoice: 'baseline' } }
      }
      return { type: 'importIncomingDocument', answer: { kind: 'openChoice', openChoice: 'replace' } }
    case 'discardIncomingDocument':
      return { type: 'discardIncomingDocument' }
    case 'answerOverwriteQuestion':
      return { type: 'answerOverwriteQuestion', isProceeding: event['isProceeding'] }
    // Spec: OP-4, OP-9
    case 'answerBaselineQuestion':
      return { type: 'answerBaselineQuestion', isProceeding: event['isProceeding'] }
    case 'carryOutOwedAction':
      return { type: 'carryOutOwedAction', owedAction: event['type'] === 'newDocumentEntryPressed' ? START_NEW : confirmation['owedAction'] }
    // Spec: FR-155, UN-21
    case 'issueDelayFixBundle':
      return { type: 'issueDelayFixBundle', fixBundle: (flow['currentFileOperationState'] as Loose)['fixBundle'] }
    default:
      throw new Error(`effect ${String(branch.effect)} is named by the manuscript but not by this file's oracle`)
  }
}

// Why: a refusal (RS-27) leaves the operation as it was, so a self cell of the operation
// machine keeps its carried values; only entering a state takes them from the event.
function expectedCarried(target: string, before: Loose, event: Loose): Loose {
  const type = event['type']
  if (target === kindOf(before) && target !== 'questionAsked') {
    return Object.fromEntries(Object.entries(before).filter(([k]) => k !== 'kind'))
  }
  if (target === 'leavingOutBrokenSpots') return { openRoute: before['openRoute'] }
  if (target === 'readingDocumentFile') return { openRoute: openRouteOf(event) }
  if (target === 'awaitingBrokenSpotsAnswer') {
    return {
      openRoute: before['openRoute'],
      unreadColumns: event['unreadColumns'],
      leftOutTaskNames: event['leftOutTaskNames'],
      cutTexts: event['cutTexts'],
      leftOutHyperlinkUrls: event['leftOutHyperlinkUrls'],
    }
  }
  if (target === 'awaitingMergeMapping') return { mergeCandidates: event['mergeCandidates'], unreadColumns: event['unreadColumns'] }
  // Spec: OP-24, IMPS-1033
  if (target === 'awaitingImportLimitationsAcceptance') {
    return { openRoute: before['openRoute'], incomingFile: event['incomingFile'], question: event['question'] }
  }
  if (target === 'awaitingExportLimitationsAcceptance') return { writeForm: event['writeForm'] }
  if (target === 'writingDocumentFile' && type === 'limitationsAccepted') return { fixBundle: null }
  if (target === 'writingDocumentFile') {
    const kind = (event['writeForm'] as Loose)['kind']
    return { fixBundle: kind === 'beforeFixOverwrite' || kind === 'beforeFixBackup' ? event['fixBundle'] : null }
  }
  if (target !== 'questionAsked') return {}
  if (type === 'changeQuestionRaised') return { question: event['question'], owedAction: event['owedAction'] }
  if (type === 'newDocumentEntryPressed' && kindOf(before) === 'notAsked') {
    return { question: event['question'], owedAction: START_NEW }
  }
  if (type === 'newDocumentEntryPressed') return { question: before['question'], owedAction: before['owedAction'] }
  if (type === 'grsResetEntryPressed' && kindOf(before) === 'notAsked') {
    return { question: event['question'], owedAction: RESET_GRS }
  }
  if (type === 'grsResetEntryPressed') return { question: before['question'], owedAction: before['owedAction'] }
  return { question: event['question'], owedAction: null }
}

function ancestry(m: RawMachine, key: string): RawState[] {
  const chain: RawState[] = []
  for (let at = m.states.find((s) => s.key === key); at !== undefined; ) {
    chain.unshift(at)
    const parent = at.parent
    at = parent === null ? undefined : m.states.find((s) => s.key === parent)
  }
  return chain
}

// Spec: SD-1, SD-3
function cellEffects(f: Fired, flow: Loose): StateEffect[] {
  const own: StateEffect[] = f.branch.effect === undefined
    ? []
    : [{ effect: f.branch.effect, ...(f.branch.effectArgument === undefined ? {} : { effectArgument: f.branch.effectArgument }) }]
  const now = kindOf(flow[fieldOf(f.machine.name)])
  const to = f.branch.to
  if (to === undefined || to === now) return own
  const left = ancestry(f.machine, now)
  const entered = ancestry(f.machine, to)
  let common = 0
  while (common < left.length && common < entered.length && left[common] === entered[common]) common += 1
  const exits = left.slice(common).reverse().flatMap((s) => (s.exit === undefined ? [] : [s.exit]))
  const entries = entered.slice(common).flatMap((s) => (s.entry === undefined ? [] : [s.entry]))
  return [...exits, ...own, ...entries]
}

function expectedRoot(root: RawBranch | undefined, flow: Loose, event: Loose): Loose {
  const kept = {
    openedFileName: flow['openedFileName'],
    droppedTaskNames: flow['droppedTaskNames'],
    missingTaskNames: flow['missingTaskNames'],
    exceptionDaysWithUnreadTimes: flow['exceptionDaysWithUnreadTimes'],
    reportedCounts: flow['reportedCounts'],
  }
  if (root === undefined) return kept
  const carriedName = event['openedFileName']
  const name = typeof carriedName === 'string' ? carriedName : kept.openedFileName
  switch (event['type']) {
    case 'documentFileSaved':
      return { ...kept, openedFileName: name }
    case 'documentOpenApplied':
      return root.effect === 'raiseFlowSurface'
        ? {
            openedFileName: name, droppedTaskNames: event['droppedTaskNames'], missingTaskNames: event['missingTaskNames'],
            exceptionDaysWithUnreadTimes: event['exceptionDaysWithUnreadTimes'], reportedCounts: event['reportedCounts'],
          }
        : { ...kept, openedFileName: name }
    case 'flowSurfaceClosed':
      return { ...kept, skippedPredecessorLinks: [], droppedTaskNames: [], missingTaskNames: [], exceptionDaysWithUnreadTimes: [], reportedCounts: [] }
    case 'newDocumentApplied':
      return { ...kept, openedFileName: null }
    default:
      throw new Error(`root cell for ${String(event['type'])} has no oracle`)
  }
}

// Spec: SD-3, SF-3, SS-5
function expectFlowStep(session: ScreenSession, event: Loose): void {
  const before = flowOf(session)
  const { machines, root } = firing(before, event)
  const result = step(session, event)
  const after = flowOf(result.state)

  for (const other of OTHER_REGIONS) {
    expect(regionsOf(result.state)[other], `SS-5: leaves ${other} at the same reference`).toBe(regionsOf(session)[other])
  }
  const rootAfter = expectedRoot(root, before, event)
  const rootChanges =
    rootAfter['openedFileName'] !== before['openedFileName'] ||
    JSON.stringify(rootAfter['droppedTaskNames']) !== JSON.stringify(before['droppedTaskNames']) ||
    JSON.stringify(rootAfter['missingTaskNames']) !== JSON.stringify(before['missingTaskNames']) ||
    JSON.stringify(rootAfter['exceptionDaysWithUnreadTimes']) !== JSON.stringify(before['exceptionDaysWithUnreadTimes']) ||
    JSON.stringify(rootAfter['reportedCounts']) !== JSON.stringify(before['reportedCounts'])
  const effectful = machines.some((f) => cellEffects(f, before).length > 0) || root?.effect !== undefined
  const moves = machines.some((f) => f.branch.to !== kindOf(before[fieldOf(f.machine.name)]) || f.branch.to === undefined)
  const carriesNew = machines.some((f) => {
    const now = before[fieldOf(f.machine.name)] as Loose
    const want = expectedCarried(String(f.branch.to), now, event)
    return Object.entries(want).some(([k, v]) => now[k] !== v)
  })
  if (!rootChanges && !effectful && !moves && !carriesNew) {
    expect(result.state, 'nothing changes: the same session reference').toBe(session)
    expect(result.effects, 'nothing changes: the shared NO_EFFECTS').toBe(NO_EFFECTS)
    return
  }

  for (const m of FLOW.machines) {
    const field = fieldOf(m.name)
    const f = machines.find((x) => x.machine === m)
    if (f === undefined) {
      expect(after[field], `no cell for ${m.name}: its value is kept`).toBe(before[field])
      continue
    }
    const value = after[field] as Loose
    expect(kindOf(value), `${m.name} lands on ${String(f.branch.to)}`).toBe(f.branch.to)
    for (const [k, v] of Object.entries(expectedCarried(String(f.branch.to), before[field] as Loose, event))) {
      expect(value[k], `${m.name}.${k}`).toEqual(v)
    }
  }

  expect(after['openedFileName'], 'openedFileName').toEqual(rootAfter['openedFileName'])
  expect(after['droppedTaskNames'], 'droppedTaskNames').toEqual(rootAfter['droppedTaskNames'])
  expect(after['missingTaskNames'], 'missingTaskNames').toEqual(rootAfter['missingTaskNames'])
  expect(after['exceptionDaysWithUnreadTimes'], 'exceptionDaysWithUnreadTimes').toEqual(rootAfter['exceptionDaysWithUnreadTimes'])
  expect(after['reportedCounts'], 'reportedCounts').toEqual(rootAfter['reportedCounts'])

  const rootEffects: StateEffect[] = root?.effect === undefined
    ? []
    : [{ effect: root.effect, ...(root.effectArgument === undefined ? {} : { effectArgument: root.effectArgument }) }]
  const cells = [...machines.flatMap((f) => cellEffects(f, before)), ...rootEffects]
  const expected = cells.map((b) => expectedEffect(b, before, event))
  const byType = (a: Loose, b: Loose): number => String(a['type']).localeCompare(String(b['type']))
  expect([...result.effects].map((e) => e as unknown as Loose).sort(byType), 'effects').toEqual(expected.sort(byType))
}

describe('T-290 initial kinds: emptyScreenSession holds each fileFlow machine in its initial state', () => {
  it.each(FLOW.machines.map((m) => [m.name, m] as const))('%s', (_, m) => {
    expect(kindOf(flowOf(emptyScreenSession)[fieldOf(m.name)])).toBe(m.states.find((s) => s.initial)?.key)
  })

  it('the root starts with no opened file name, no dropped and no missing task names', () => {
    expect(flowOf(emptyScreenSession)['openedFileName']).toBeNull()
    expect(flowOf(emptyScreenSession)['droppedTaskNames']).toEqual([])
    expect(flowOf(emptyScreenSession)['missingTaskNames']).toEqual([])
    expect(flowOf(emptyScreenSession)['exceptionDaysWithUnreadTimes']).toEqual([])
  })
})

describe('SD-3 (T-290): every fileFlow state (both machines crossed, root values varied) x every fileFlow event', () => {
  const cases = crossedSessions().flatMap((s) =>
    flowEvents().map((event) => [`${s.name} x ${describeEvent(event)}`, s.session, event] as const),
  )
  // Spec: MG-9a
  it.each(cases)('%s', (_, session, event) => {
    expectFlowStep(session, event)
  })
})

describe('SS-5: screen, notifications and gesture events leave the fileFlow region at the same reference', () => {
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
  }
  const busy = withFlow({
    openedFileName: 'plan.xml',
    skippedPredecessorLinks: [], droppedTaskNames: ['Task B'],
    missingTaskNames: ['Task M'],
    currentFileOperationState: { kind: 'awaitingOpenChoice', incomingFile: { fileName: 'next.json', byteLength: 120, documentTitle: null } },
    currentConfirmationState: { kind: 'questionAsked', question: question('QN-5'), owedAction: null },
  })
  const cases = OTHER_REGIONS.flatMap((name) =>
    regionNamed(name).events.map((ev) => {
      const event: Loose = { type: ev.key }
      for (const c of ev.carries) event[c.name] = c.name in sample ? sample[c.name] : true
      return [`${name}/${ev.key}`, event] as const
    }),
  )
  it.each(cases)('%s', (_, event) => {
    expect(flowOf(step(busy, event).state)).toBe(flowOf(busy))
  })
})

describe('SF-3 (T-290): the one landing the generated sweep does not reach (the safety net before the hand-written ifs move into a table)', () => {
  // Spec: T-290, FR-023, MG-14, U-62, RS-114
  // Why: the row is fileOperationStateMachine / unsavedEditsStateMachine x documentOpenApplied [hasAnythingToReport] -> raiseFlowSurface U-62.
  // Why: a landing that carries the very lists the region already holds moves no axis and no carried value (SF-3), yet the report surface is still raised.
  it('FR-023: a landing that reports the lists already held keeps the same fileFlow reference and still raises U-62', () => {
    const dropped = ['Task A']
    const skipped: readonly Loose[] = []
    const missing = ['Task B']
    const counts = [{ reason: 'IR-1', count: 2 }]
    // Why: a merge carries exceptionDaysWithUnreadTimes as well, and empty (T-290, RS-114).
    const exceptionDays: readonly Loose[] = []
    const session = withFlow({
      droppedTaskNames: dropped,
      skippedPredecessorLinks: skipped,
      removedParentReferences: skipped,
      skippedBaselines: skipped,
      missingTaskNames: missing,
      exceptionDaysWithUnreadTimes: exceptionDays,
      reportedCounts: counts,
      currentUnsavedEditsState: { kind: 'editsUnsaved' },
    })
    expect(kindOf(flowOf(session)['currentFileOperationState'])).toBe('idle')
    const event = {
      type: 'documentOpenApplied',
      droppedTaskNames: dropped,
      skippedPredecessorLinks: skipped,
      removedParentReferences: skipped,
      skippedBaselines: skipped,
      missingTaskNames: missing,
      exceptionDaysWithUnreadTimes: exceptionDays,
      reportedCounts: counts,
      openedFileName: null,
      openChoice: 'merge',
      isHandedDocument: false,
    }
    const result = step(session, event)
    expect(flowOf(result.state)).toBe(flowOf(session))
    expect(result.effects).toEqual([{ type: 'raiseFlowSurface', surfaceName: 'U-62' }])
  })
})
