// File: cr-765-t-400-the-value-types.contract.test: CR-765, CR-919 and CR-947 spec-only tests: table T-400, the value types AV-1 to AV-44 of T-107 in the ruled names, and AV-4.

import { readRepoFile } from '../spec-files'
import { join } from 'node:path'

import { describe, expect, expectTypeOf, it } from 'vitest'

import type { RefusalReason } from '../../src/adapter/agent-api-endpoint/agent-api-members'
import {
  mcpToolResultOf,
  pageNotConnectedResult,
} from '../../src/adapter/mcp-tool-translator/mcp-tool-translator'
import {
  T_400_HEADINGS,
  fieldAlternativesOf,
  printedMembers,
  printedValueTypes,
  quotedReasonsOf,
  typedLinesOf,
  valueRowsPointedAt,
} from './cr-765-printed-tables'
import { specTable, unbroken } from './spec-table'

const SPEC = join(process.cwd(), 'docs', 'spec')

const { members } = printedMembers()
const { caption, headings, values } = printedValueTypes()

const valueRow = (id: string) => {
  const found = values.find((one) => one.id === id)
  if (found === undefined) throw new Error(`T-400 has no row ${id}`)
  return found
}

const MANUSCRIPT_EXTERNAL_TYPES = (
  JSON.parse(readRepoFile(join(SPEC, '_source', 'agent-api-members.json'), 'utf8')) as { externalTypes: Record<string, { ja: string }> }
).externalTypes

const PREFIXES = readRepoFile(join(SPEC, '_assets', 'tbl-row-id-prefixes.md'), 'utf8')
const DESIGN = readRepoFile(join(SPEC, '_assets', 'design-mcp-relay.md'), 'utf8').replace(/\s+/g, ' ')

// Spec: T-400
const EXPECTED_TYPES = [
  ['AV-1', 'WriteRequest'],
  ['AV-2', 'WriteOutcome'],
  ['AV-3', 'Refusal'],
  ['AV-4', 'RefusalReason'],
  ['AV-5', 'ExportOutcome'],
  ['AV-6', 'FocusOutcome'],
  ['AV-7', 'ImportSource'],
  ['AV-8', 'DrawnTasks'],
  ['AV-9', 'DelayDiagnosisReport'],
  ['AV-10', 'ChangeReceiver'],
  ['AV-11', 'WatchOutcome'],
  ['AV-14', 'ChangeNotice'],
  ['AV-15', 'ImportOutcome'],
  // Spec: AV-44
  ['AV-44', 'ReopenOutcome'],
  ['AV-16', 'SearchWindowPage'],
  ['AV-17', 'TableColumn'],
  ['AV-18', 'TableRowsOutcome'],
  ['AV-19', 'TableRow'],
  ['AV-20', 'TableCell'],
  ['AV-21', 'SavedFile'],
  ['AV-22', 'CommandRefusal'],
  ['AV-23', 'PageConnection'],
  ['AV-24', 'PageOpeningOutcome'],
  ['AV-25', 'DelayFinding'],
  ['AV-26', 'DelayQuantities'],
  ['AV-27', 'Bottleneck'],
  ['AV-28', 'EndTaskDelay'],
  ['AV-29', 'DelayContribution'],
  ['AV-30', 'DiagnosisBlocker'],
  ['AV-31', 'TaskDiagnosisStatus'],
  ['AV-32', 'DerivedParentTask'],
  ['AV-33', 'TaskDelay'],
  ['AV-34', 'FixProposalRow'],
  ['AV-35', 'FixLogRow'],
  ['AV-36', 'ManualEditTarget'],
  ['AV-37', 'DelayFixChoice'],
  ['AV-38', 'DelayFixLink'],
  ['AV-39', 'Selection'],
  ['AV-40', 'TaskSearchRow'],
  ['AV-41', 'CommentBoxSearchRow'],
  ['AV-42', 'DocumentPartName'],
  ['AV-43', 'DelayDiagnosisPartName'],
  ['AV-45', 'ReadTask'],
  ['AV-46', 'ReadTasksAnswer'],
  ['AV-47', 'ReadTaskColumnKey'],
  ['AV-48', 'CheckKind'],
  ['AV-49', 'DocumentCheck'],
  ['AV-50', 'ValidationOutcome'],
  ['AV-51', 'ReadTaskPlanRange'],
  ['AV-52', 'ProgressStatus'],
  ['AV-53', 'DiagnosisStatus'],
] as const

// Spec: T-400
const EXPECTED_FIELDS: Readonly<Record<string, readonly (readonly string[])[]>> = {
  'AV-1': [['expectedStamp', 'commands']],
  'AV-2': [
    ['isAccepted', 'stamp', 'isScheduleDataUpdated', 'createdUids'],
    ['isAccepted', 'refusal'],
  ],
  // Why: a refusal never carries the document (see AV-3, AG-2)
  'AV-3': [
    [
      'refusedBy',
      'member',
      'reason',
      'message',
      'stamp',
      'commandRefusals',
      'documentFaults',
      'pageUrl',
      'waitedSeconds',
      'fileName',
      'existingFilePath',
      'saveFolderPath',
      'converterUrl',
      'newestKnownGrsJsonVersion',
      'oldestReadableGrsJsonVersion',
      'missingTaskUids',
      'cause',
      'jsonPointer',
      'min',
      'max',
    ],
  ],
  'AV-4': [],
  'AV-5': [
    ['isAccepted', 'exportedContent'],
    ['isAccepted', 'refusal'],
  ],
  'AV-6': [
    ['isAccepted', 'stamp', 'isScheduleDataUpdated', 'isScrolled'],
    ['isAccepted', 'refusal'],
  ],
  'AV-7': [['document'], ['grsJsonText']],
  'AV-8': [['drawnTaskUids', 'filteringTableWindows']],
  // Spec: AV-9, JDG-3473, JDG-4396, JDG-4397, JDG-4398, JDG-4475, JDG-3564
  'AV-9': [
    [
      'isDiagnosed',
      'statusDate',
      'findings',
      'bottlenecks',
      'endTaskDelays',
      'diagnosisBlockers',
      'unreliableTaskCount',
      'diagnosisStatuses',
      'finishedDelayContributions',
      'derivedParentTasks',
      'delays',
      'fixProposals',
      'fixLogEntries',
    ],
  ],
  'AV-10': [['notice']],
  'AV-11': [['isEarlierWatchReplaced', 'stopWatching']],
  // Why: a notice carries the stamp, not the document (see AV-14, AG-6)
  'AV-14': [['watcher', 'stamp']],
  // Spec: AV-15
  'AV-15': [
    ['isAccepted', 'stamp', 'isScheduleDataUpdated'],
    ['isAccepted', 'pendingQuestion', 'stamp'],
    ['isAccepted', 'refusal'],
  ],
  // Spec: AV-16, AV-17
  'AV-16': [['taskRows', 'commentBoxRows', 'columns', 'taskRowCount', 'offset', 'nextOffset', 'lastDiagnosisState']],
  'AV-17': [['columnKey', 'ja', 'en', 'valueType']],
  // Spec: AV-18, AV-19, AV-20
  'AV-18': [
    ['isAccepted', 'table', 'columns', 'rows', 'rowCount', 'offset', 'nextOffset'],
    ['isAccepted', 'refusal'],
  ],
  'AV-19': [['rowKey', 'cells']],
  'AV-20': [['columnKey', 'text']],
  // Spec: AV-21
  'AV-21': [['isAccepted', 'savedFilePath', 'savedFileBytes', 'backupFilePath']],
  // Spec: AV-22, JDG-4836
  'AV-22': [['commandIndex', 'commandType', 'jsonPointer', 'reason', 'message', 'min', 'max']],
  // Spec: AV-23
  'AV-23': [['pageUrl', 'isPageConnected', 'isRelayUpdateRecommended', 'isPageUpdateRecommended', 'connectionRefusalReason']],
  // Spec: AV-24
  'AV-24': [
    ['isAccepted', 'pageUrl', 'isPageConnected', 'isRelayUpdateRecommended', 'isPageUpdateRecommended', 'connectionRefusalReason'],
    ['isAccepted', 'refusal'],
  ],
  // Spec: AV-25, AV-26, AV-27, AV-28, AV-29, AV-30, AV-31, AV-32, AV-33, AV-34, AV-35, AV-36, AV-37, AV-38
  'AV-25': [['findingReason', 'findingType', 'fixStageIndex', 'taskUid', 'taskName', 'values', 'suggestedActualFinish']],
  'AV-26': [['taskUid', 'taskName', 'dependencyDelayMinutes', 'internalDelayMinutes', 'delayContributionMinutes', 'reachedEndTaskCount']],
  'AV-27': [['taskUid', 'taskName', 'dependencyDelayMinutes', 'internalDelayMinutes', 'delayContributionMinutes', 'reachedEndTaskCount', 'bottleneckAncestorTaskUids']],
  'AV-28': [['taskUid', 'taskName', 'endTaskDelayMinutes', 'delayContributions']],
  'AV-29': [['taskUid', 'delayContributionMinutes']],
  'AV-30': [['causeType', 'causeTaskUid', 'stoppedTaskCount', 'stoppedTaskUids']],
  'AV-31': [['taskUid', 'diagnosisStatus']],
  'AV-32': [['taskUid', 'parentTaskUid']],
  'AV-33': [['taskUid', 'progressStatus', 'delayWorkingDays']],
  'AV-34': [
    [
      'key',
      'findingReason',
      'taskUid',
      'taskName',
      'propertyField',
      'before',
      'after',
      'fixType',
      'choices',
      'chosenChoiceKey',
      'suggestedDay',
      'isChecked',
      'isCheckable',
      'causedBy',
      'refusalReason',
      'manualEditTarget',
      'relatedTaskUids',
      'fixStageIndex',
      'parentTaskDepth',
      'applyIndex',
      'commands',
    ],
  ],
  'AV-35': [['findingReason', 'taskUid', 'taskName', 'propertyField', 'before', 'after', 'fixedDateTime', 'fixedBy', 'applyIndex', 'isCascade']],
  'AV-36': [['taskUid', 'propertyField']],
  'AV-37': [['key', 'action', 'predecessorUid', 'successorUid', 'dateTime', 'taskGroupName', 'after', 'commands']],
  'AV-38': [['predecessorUid', 'successorUid', 'type', 'linkLag']],
  // Spec: AV-39, AV-40, AV-41
  'AV-39': [['selectedItems', 'isInSelectionOrder']],
  'AV-40': [
    [
      'taskUid',
      'taskName',
      'resourceNames',
      'start',
      'finish',
      'actualToPlannedDurationPercent',
      'actualStart',
      'actualFinish',
      'progressStatus',
      'diagnosisStatus',
      'milestone',
      'taskGroupPath',
      'taskGroupId',
    ],
  ],
  'AV-41': [['commentBoxId', 'text', 'taskGroupName', 'leaderTargetDay', 'taskGroupId']],
  // Spec: AV-42, AV-43
  'AV-42': [],
  'AV-43': [],
  // Spec: AM-38, AM-39, AM-40
  'AV-44': [
    ['isAccepted', 'stamp', 'openedFileName'],
    ['isAccepted', 'refusal'],
  ],
  'AV-45': [['taskUid', 'taskName', 'resourceNames', 'start', 'finish', 'actualToPlannedDurationPercent', 'actualStart', 'actualFinish', 'progressStatus', 'milestone', 'taskGroupPath', 'taskGroupId', 'notes', 'aiUsageNote']],
  'AV-46': [['isAccepted', 'tasks', 'matchingTaskCount', 'offset', 'nextOffset', 'missingTaskUids'], ['isAccepted', 'refusal']],
  'AV-47': [],
  'AV-48': [],
  'AV-49': [['checkKind', 'hasRun', 'problemCount', 'problemTaskUids']],
  'AV-50': [['isAccepted', 'checks'], ['isAccepted', 'refusal']],
  'AV-51': [['start', 'finish']],
  'AV-52': [],
  'AV-53': [],
}

// Spec: AV-4
const FIXED_REASONS = [
  'staleStamp',
  'notOwnEdit',
  'dragInProgress',
  'inPlaceEditInProgress',
  'questionInProgress',
  'noticeDeliveryInProgress',
  'commandRefused',
  'taskGroupReadOnly',
  'allowedEditorGroupNameUserOnly',
  'notFound',
  'notDrawnYet',
  'imageTooTall',
  'rasterFailed',
  'embeddedHtmlFailed',
  'notImplemented',
  'malformedRequest',
  'internalFault',
  'historyEmpty',
  'fixProposalsEmpty',
  'importNotApplied',
  'noOpenedFile',
  'unsavedEditsExist',
  'openedFileUnreadable',
  'schemaViolation',
  'grsJsonVersionTooNew',
  'grsJsonVersionTooOld',
  'documentInvalid',
  'pageNotConnected',
  'relayTimedOut',
  'browserNotOpened',
  'badFileName',
  'fileExists',
  'saveFolderUnavailable',
  'saveFolderNotAllowed',
  'relayAgentApiVersionTooOld',
  'pageAgentApiVersionTooOld',
  'duplicateKey',
  'danglingReference',
  'taskParentCycle',
  'taskGroupTreeTooDeep',
  'noCalendar',
  'fillAndStrokeBothInvisible',
  'finishBeforeStart',
  'zeroLengthTask',
  'actualFinishBeforeActualStart',
  'lastDayBeforeFirstDay',
  'slopeWithoutFinish',
  'slopeLongerThanTask',
  'unusableDate',
  'importOriginCountAhead',
  'outOfRange',
  'calendarWithoutWorkingDay',
  'taskGroupParentCycle',
  'lastTaskGroupBeforeFirst',
  'noTaskGroup',
  'milestoneShapeMismatch',
  'invalidWorkingTimes',
  'fileTooLarge',
  'tooManyTasks',
  'taskTreeTooDeep',
  'taskWithoutDates',
  'notFound',
  'alreadyExists',
  'hyperlinkSchemeNotAllowed',
  'siblingListMismatch',
  'pinLimitReached',
  'uidLimitReached',
  'newTaskGroupIdMissing',
  'selfDependency',
  'alreadyStarted',
  'unknownCommand',
  'fieldSetAndCleared',
] as const satisfies readonly RefusalReason[]

const A_STAMP = { fileSavedAt: 'stamp-9' }

const refusalOf = (reason: string): Record<string, unknown> => ({
  refusedBy: 'page',
  member: 'applyCommands',
  reason,
  message: 'refused',
  stamp: A_STAMP,
})

const inClosure = (): Set<string> => {
  const seen = new Set<string>()
  const queue = members.flatMap((one) => [
    ...one.arguments.flatMap((argument) => argument.pointsAt),
    ...one.returnsPointsAt,
  ])
  while (queue.length > 0) {
    const next = queue.pop() ?? ''
    if (!/^AV-\d+$/.test(next) || seen.has(next)) continue
    seen.add(next)
    queue.push(...valueRowsPointedAt(valueRow(next).fieldsCell), ...typedLinesOf(valueRow(next).fieldsCell).flatMap((line) => line.pointsAt))
  }
  return seen
}

describe('T-400 is printed beside T-107 with 51 rows, AV-1 to AV-11 and AV-14 to AV-53 (CR-796, CR-846, CR-880, CR-919, CR-947)', () => {
  it('the shared table reader finds it in tbl-agent-api-members.md; the columns are row id, type name, fields, source', () => {
    expect(specTable('T-400').file).toBe(join('_assets', 'tbl-agent-api-members.md'))
    expect(headings).toEqual([...T_400_HEADINGS])
    expect(caption).toContain('表 T-400 — `Agent API` が受け渡す値の型')
  })

  it('the rows are AV-1 to AV-11 and AV-14 to AV-53 in order, each a distinct type name', () => {
    expect(values.map((one) => [one.id, one.bareName])).toEqual(EXPECTED_TYPES.map((one) => [...one]))
    expect(new Set(values.map((one) => one.bareName)).size).toBe(51)
    expect(valueRow('AV-5').typeName).toBe('ExportOutcome<TValue>')
  })

  it('the prefix AV is registered for table T-400 with its 51 rows', () => {
    const registered = PREFIXES.split('\n').find((line) => line.startsWith('| `AV` |')) ?? ''
    expect(registered).toContain('`T-400`')
    expect(registered.trim().endsWith('| 51 |')).toBe(true)
  })

  it('AV-14 is declared by another component and printed here with the field names of this table', () => {
    const prose = unbroken(readRepoFile(join(SPEC, '_assets', 'tbl-agent-api-members.md'), 'utf8'))
    expect(prose).toContain('`AV-14` は、ほかのコンポーネント（`NotifyChangeWatchers`）が宣言する型である')
  })
})

describe('T-400 fields, row by row', () => {
  it.each(EXPECTED_TYPES.map((one) => [one[0], one[1]] as const))('%s %s names the fields the type has', (id) => {
    expect(fieldAlternativesOf(valueRow(id).fieldsCell)).toEqual(EXPECTED_FIELDS[id]?.map((one) => [...one]))
  })
})

describe('every row of T-400 is used by a member, and every type a member names is a row of T-400', () => {
  // Why: AV-21 is the one value no member's type names; only the relay answers it (see AV-21)
  it('the rows a member reaches, directly or through the rows it points at, are all 51 except AV-21, which only the relay answers', () => {
    expect([...inClosure()].sort((a, b) => Number(a.slice(3)) - Number(b.slice(3)))).toEqual(
      values
        .map((one) => one.id)
        .filter((id) => id !== 'AV-21')
        .sort((a, b) => Number(a.slice(3)) - Number(b.slice(3))),
    )
    expect(valueRow('AV-21').sourceCell).toContain('取次だけが返す')
  })

  it('the rows a member points at directly are AV-1, AV-2, AV-5 to AV-11, AV-15, AV-16, AV-18, AV-23, AV-24, AV-39, AV-42, AV-43, AV-44, AV-46 to AV-48 and AV-50 to AV-52 (CR-796, CR-846, CR-880, CR-919, CR-947)', () => {
    const direct = new Set(
      members.flatMap((one) => [...one.arguments.flatMap((argument) => argument.pointsAt), ...one.returnsPointsAt]).filter((id) => id.startsWith('AV-')),
    )
    expect([...direct].sort((a, b) => Number(a.slice(3)) - Number(b.slice(3)))).toEqual([
      'AV-1',
      'AV-2',
      'AV-5',
      'AV-6',
      'AV-7',
      'AV-8',
      'AV-9',
      'AV-10',
      'AV-11',
      'AV-15',
      'AV-16',
      'AV-18',
      'AV-23',
      'AV-24',
      'AV-39',
      'AV-42',
      'AV-43',
      'AV-44',
      'AV-46',
      'AV-47',
      'AV-48',
      'AV-50',
      'AV-51',
      'AV-52',
    ])
  })

  it('a pointer to AV-n from a member sits beside the name of that very row', () => {
    for (const one of members) {
      const places = [
        ...one.arguments.map((argument) => ({ typeText: argument.typeText, pointsAt: argument.pointsAt })),
        { typeText: one.returnsType, pointsAt: one.returnsPointsAt },
      ]
      for (const place of places) {
        for (const pointer of place.pointsAt.filter((id) => id.startsWith('AV-'))) {
          expect(place.typeText, `${one.id} points at ${pointer}`).toContain(valueRow(pointer).bareName)
        }
      }
    }
  })

  it('every type a member names is a row of T-400, or points at the row of table T-064 that publishes it', () => {
    const published = specTable('T-064').rows
    const bare = new Set(values.map((one) => one.bareName))
    for (const one of members) {
      const places = [
        ...one.arguments.map((argument) => ({ typeText: argument.typeText, pointsAt: argument.pointsAt })),
        { typeText: one.returnsType, pointsAt: one.returnsPointsAt },
      ]
      for (const place of places) {
        // Why: a quoted literal ('asShown', 'none') is a value, not a named type (AM-25)
        const named = (place.typeText.replace(/'[^']*'/g, '').match(/[A-Za-z_$][\w$]*/g) ?? []).filter(
          (word) => !['readonly', 'null', 'string', 'number', 'boolean', 'Promise', 'Uint8Array'].includes(word),
        )
        for (const type of named) {
          if (bare.has(type)) continue
          const row = place.pointsAt.find((id) => id.startsWith('PI-'))
          const publishedRow = published.find((candidate) => candidate.id === row)
          expect(publishedRow?.cells.join(' ') ?? '', `${one.id} names ${type}`).toContain('`' + type + '`')
        }
      }
    }
  })

  it('every type a row of T-400 writes is another row, or points at its publishing row, or at a table that exists', () => {
    const published = specTable('T-064').rows
    // Why: CR-919 section 0.1 item 2 of (3): a sum shape no field check can hold (DelayFixValue, SelectedItem) and the
    // values map FindingValues have their shape in the meaning of the field that names them, and their name in externalTypes.
    const shapedInAField = new Set(Object.entries(MANUSCRIPT_EXTERNAL_TYPES).filter(([, note]) => /`AV-\d+` の `\w+`/.test(note.ja)).map(([name]) => name))
    const bare = new Set([...values.map((one) => one.bareName), ...shapedInAField])
    const UNDER_REPORT: ReadonlySet<string> = new Set(['FixLogWriter'])
    for (const value of values) {
      const parameters = /<(.*)>$/.exec(value.typeName)?.[1]?.split(',') ?? []
      for (const line of typedLinesOf(value.fieldsCell)) {
        // Why: a type shaped in a field's meaning prints its externalTypes note as its pointer; the note is no type.
        // Temporary: the same for FixLogWriter, which PI-1 does not name. Until: the Designer points FixLogWriter at a
        // row that names it (reported from CR-919 wave B); then UNDER_REPORT goes.
        if (line.named.some((type) => shapedInAField.has(type) || UNDER_REPORT.has(type))) continue
        for (const type of line.named) {
          if (bare.has(type) || parameters.includes(type)) continue
          const row = line.pointsAt.find((id) => id.startsWith('PI-'))
          if (row !== undefined) {
            const publishedRow = published.find((candidate) => candidate.id === row)
            expect(publishedRow?.cells.join(' ') ?? '', `${value.id} writes ${type}`).toContain('`' + type + '`')
            continue
          }
          const table = line.pointsAt.find((id) => /^T-\d+[a-z]?$/.test(id))
          expect(table, `${value.id} writes ${type} and points at nothing`).toBeDefined()
          expect(specTable(table ?? '').rows.length, `${value.id} points at ${table}`).toBeGreaterThan(0)
        }
      }
    }
    // Why: retired by CR-851 (fix-7): TableWindowName, the one type resolved by a table, now resolves by PI-9.
  })
})

describe('AV-4: the reasons a refusal carries, and what the relay returns of them', () => {
  const printed = quotedReasonsOf(valueRow('AV-4').fieldsCell)

  it('the quoted reasons are the whole list, one name space with no row-id family', () => {
    expect(printed).toEqual([...FIXED_REASONS])
    expect(new Set(printed).size).toBe(71)
    const rest = valueRow('AV-4').fieldsCell.split(/<br\s*\/?>/i).map((line) => line.trim())
    expect(rest[0]).toContain('⛔ 1 つの値へ潰さない（`AG-9a`）')
  })

  it('the type holds those fourteen and the two other families, and nothing else', () => {
    expectTypeOf<Exclude<RefusalReason, `IV-${number}` | `RS-${number}`>>().toEqualTypeOf<(typeof FIXED_REASONS)[number]>()
  })

  it.each(FIXED_REASONS.map((reason) => [reason] as const))('%s: the relay hands a page refusal on with the reason unchanged and as a value', (reason) => {
    const result = { isAccepted: false, refusal: refusalOf(reason) }
    const answered = mcpToolResultOf('applyCommands', { result })
    expect(answered.isError ?? false).toBe(false)
    expect(answered.structuredContent).toEqual(result)
    expect((answered.structuredContent?.['refusal'] as { reason: string }).reason).toBe(reason)
  })

  it('the reasons a table T-233 row id or a table T-220 row id gives pass through the same way', () => {
    for (const reason of ['schemaViolation', 'grsJsonVersionTooNew', 'danglingReference']) {
      const result = { isAccepted: false, refusal: refusalOf(reason) }
      const answered = mcpToolResultOf('exportJson', { result })
      expect((answered.structuredContent?.['refusal'] as { reason: string }).reason).toBe(reason)
    }
  })

  it('the one reason the relay makes itself is pageNotConnected, which design 5 names and AV-4 lists', () => {
    const URL = 'http://127.0.0.1:50123/#abcdefABCDEF0123456789_-'
    const refusal = pageNotConnectedResult(URL, 'readStamp').structuredContent?.['refusal'] as { reason: string; member: string; stamp?: unknown }
    expect(refusal.member).toBe('readStamp')
    expect(refusal.reason).toBe('pageNotConnected')
    expect(printed).toContain(refusal.reason)
    expect(DESIGN).toContain('理由の区分は `pageNotConnected` とし、開く URL を添える')
    expect(DESIGN).toContain('ページが無いので現在の刻印は無く、刻印の欄は空とする')
    expect(refusal.stamp).toBeUndefined()
  })
})
