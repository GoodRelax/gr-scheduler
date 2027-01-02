// File: cr-954-a-refusal-names-no-specification-row.contract.test: CR-954: SCN-508, AV-3 and AV-22, a text that refuses names no specification row and no table, and says what to correct.

import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

import { parseAst } from 'vite'
import { describe, expect, it } from 'vitest'

import { jsonFromDocument } from '../../src/adapter/document-codec/document-codec'
import { documentFromMspdi } from '../../src/adapter/document-codec/mspdi-codec'
import { mspdiTask, mspdiText } from '../unit/cr-646-stage'
import { T_376_ROWS, type ZoneRow } from './cr-755-stage'
import { UTF8, benchWithOpenedPlan, planDocument, type Loose } from './cr-947-stage'

// Why: every specification row ID and table number has this shape; UTF-8 has it too and names an encoding, not a row.
const SPEC_ID = /\b(?!UTF-)[A-Z]{1,4}-\d+[a-z]?\b/

const TASK_NAME = '試験'
const ABSENT_UID = 99999999
const COMMENT_BOX_ID = 'cccccccc-0000-4000-8000-00000000000c'

/** @purity non-pure */
async function refusedCommand(command: (uid: number) => Loose): Promise<Loose> {
  const plan = planDocument('2027-01-08T17:00:00', '2026-12-20T09:00:00Z', TASK_NAME)
  const bench = await benchWithOpenedPlan(UTF8.encode(jsonFromDocument(plan as never)))
  const before = bench.built.loop.document()
  const task = (before.scheduleData.tasks as unknown as Loose[])[0]!
  expect(task['name']).toBe(TASK_NAME)
  expect(task).not.toHaveProperty('actualStart')
  expect((before.scheduleData.tasks as unknown as Loose[]).map((one) => one['uid'])).not.toContain(ABSENT_UID)
  const outcome = bench.api.applyCommands({
    expectedStamp: bench.api.readStamp(),
    commands: [command(task['uid'] as number)],
  } as never) as unknown as Loose
  expect(outcome['isAccepted']).toBe(false)
  expect(bench.built.loop.document()).toBe(before)
  return outcome['refusal'] as Loose
}

describe('a refused command is told with no specification number (AV-3, AV-22)', () => {
  // Spec: SCN-508, AV-3, AV-22
  it.each([
    {
      name: 'setTaskProgressStatus with actualFinish on notStarted',
      place: 'actualFinish',
      command: (uid: number): Loose => ({ type: 'setTaskProgressStatus', taskUid: uid, progressStatus: 'notStarted', actualFinish: '2027-01-08T17:00:00' }),
    },
    {
      name: 'createCommentBox leading to an absent task',
      place: String(ABSENT_UID),
      command: (): Loose => ({
        type: 'createCommentBox',
        commentBoxId: COMMENT_BOX_ID,
        leaderTarget: { type: 'task', taskUid: ABSENT_UID, snapPart: 'planBar', snapPoint: 'topMiddle' },
      }),
    },
    {
      name: 'editTableWindow with a values filter without isBlankHidden',
      place: 'column filter',
      command: (): Loose => ({
        type: 'editTableWindow',
        tableWindow: 'searchWindow',
        set: { columnFilters: [{ type: 'values', column: 'taskName', hiddenValues: [TASK_NAME] }] },
      }),
    },
    {
      name: 'editDocumentSettings with a time zone GRS does not have',
      place: 'time zones',
      command: (): Loose => ({ type: 'editDocumentSettings', set: { additionalTimeZones: [{ utcOffset: '+09:15', zoneNameType: 'standard' }] } }),
    },
  ])('SCN-508 $name is refused naming $place and no row', async ({ place, command }) => {
    const refusal = await refusedCommand(command)
    expect(refusal['reason']).toBe('commandRefused')
    const messages = ((refusal['commandRefusals'] ?? []) as Loose[]).map((one) => String(one['message']))
    expect(messages.some((message) => message.includes(place)), JSON.stringify(messages)).toBe(true)
    expect(refusal['message']).toMatch(/\S/)
    for (const message of [String(refusal['message']), ...messages]) expect(message).not.toMatch(SPEC_ID)
  })
})

const TOO_MANY_ZONES = 'additionalTimeZones takes at most 4 time zones'
const UNOFFERED_ZONE = 'additionalTimeZones holds a time zone that GRS does not offer. The time zones that GRS offers: '

interface Clock {
  readonly utcOffset: string
  readonly zoneNameType: string
}

// Spec: T-376
/** @purity pure */
function clockOfRow(row: ZoneRow): Clock {
  const minutes = Math.abs(row.offsetMinutes)
  const two = /** @purity pure */ (value: number): string => String(value).padStart(2, '0')
  const sign = row.offsetMinutes < 0 ? '-' : '+'
  return { utcOffset: `${sign}${two(Math.floor(minutes / 60))}:${two(minutes % 60)}`, zoneNameType: row.isDaylight ? 'daylight' : 'standard' }
}

// Why: the text may write the kind before or after its offsets, one pair or one group at a time.
/** @purity pure */
function listedPairs(list: string): string[] {
  const tokens = list.match(/[+\-\u2212\u00b1]\d{2}:\d{2}|standard|daylight/g) ?? []
  const isKind = /** @purity pure */ (token: string): boolean => token === 'standard' || token === 'daylight'
  const ordered = isKind(tokens[0] ?? '') ? tokens : [...tokens].reverse()
  const pairs: string[] = []
  let kind = ''
  for (const token of ordered) {
    if (isKind(token)) kind = token
    else pairs.push(`${token} ${kind}`)
  }
  return pairs
}

/** @purity non-pure */
async function writtenZones(zones: readonly Clock[]): Promise<Loose> {
  const bench = await benchWithOpenedPlan(UTF8.encode(jsonFromDocument(planDocument('2027-01-08T17:00:00') as never)))
  return bench.api.applyCommands({
    expectedStamp: bench.api.readStamp(),
    commands: [{ type: 'editDocumentSettings', set: { additionalTimeZones: zones } }],
  } as never) as unknown as Loose
}

/** @purity pure */
function messagesOf(outcome: Loose): string[] {
  expect(outcome['isAccepted']).toBe(false)
  return ((outcome['refusal'] as Loose)['commandRefusals'] as Loose[]).map((one) => String(one['message']))
}

describe('a refused time zone write says what to correct (AV-22)', () => {
  // Spec: SCN-508, AV-22, T-376, IMPS-737
  it('SCN-508 a time zone GRS does not offer is refused with every offset and name kind of table T-376', async () => {
    const [message, ...others] = messagesOf(await writtenZones([{ utcOffset: '+09:15', zoneNameType: 'standard' }]))
    expect(others).toEqual([])
    expect(message!.slice(0, UNOFFERED_ZONE.length)).toBe(UNOFFERED_ZONE)
    const offered = T_376_ROWS.map(clockOfRow).map((clock) => `${clock.utcOffset} ${clock.zoneNameType}`)
    expect(listedPairs(message!.slice(UNOFFERED_ZONE.length)).sort()).toEqual([...offered].sort())
  })

  // Spec: AV-22, IMPS-735
  it('AV-22: five time zones that GRS offers are refused as too many', async () => {
    const outcome = await writtenZones(T_376_ROWS.slice(0, 5).map(clockOfRow))
    expect(messagesOf(outcome)).toEqual([TOO_MANY_ZONES])
  })

  // Spec: IMPS-735
  it('IMPS-735: four time zones that GRS offers are accepted', async () => {
    const outcome = await writtenZones(T_376_ROWS.slice(0, 4).map(clockOfRow))
    expect(outcome['isAccepted'], JSON.stringify(outcome['refusal'])).toBe(true)
  })
})

describe('an MSPDI text with a DOCTYPE is refused in words (AV-3)', () => {
  // Spec: AV-3, FR-023
  it('AV-3: the fault of a DOCTYPE names the declaration and no specification row', () => {
    const tasks = mspdiTask(1, '2027-01-04T08:00:00', '2027-01-08T17:00:00')
    const text = mspdiText({ tasks }).replace('<Project', '<!DOCTYPE Project>\n<Project')
    const read = documentFromMspdi(text, planDocument('2027-01-08T17:00:00') as never)
    expect(read.ok).toBe(false)
    if (read.ok) return
    expect(read.faults.map((fault) => (fault as unknown as Loose)['what'])).toEqual(['a DOCTYPE declaration, which GRS does not accept'])
  })
})

const EDIT_DOCUMENT = join(process.cwd(), 'src', 'use-case', 'edit-document')

interface Walk {
  readonly rejectCalls: number
  readonly named: readonly string[]
}

type Node = Record<string, any>

/** @purity pure */
function isNode(value: unknown): value is Node {
  return typeof value === 'object' && value !== null && typeof (value as Node)['type'] === 'string'
}

/** @purity pure */
function writtenText(node: Node): string | null {
  if (node['type'] === 'Literal') return typeof node['value'] === 'string' ? node['value'] : null
  if (node['type'] !== 'TemplateLiteral') return null
  return (node['quasis'] as Node[]).map((quasi) => String(quasi['value'].cooked)).join('~')
}

/** @purity pure */
function isThrownError(node: Node): boolean {
  return node['type'] === 'ThrowStatement' && node['argument'].type === 'NewExpression' && node['argument'].callee.name === 'Error'
}

// Why: the other arguments of reject are row IDs on purpose; a literal with a space is a text some helper or rule table hands to it.
// Why: typescript 7 ships no stable compiler API, so the parser of vite reads the sources.
/** @purity pure */
function walked(fileName: string, source: string): Walk {
  const named: string[] = []
  let rejectCalls = 0
  const visit = (node: Node, isRejectText: boolean): void => {
    if (isThrownError(node)) return
    const text = writtenText(node)
    if (text !== null && (isRejectText || text.includes(' ')) && SPEC_ID.test(text)) named.push(`${fileName}: ${text}`)
    const isReject = node['type'] === 'CallExpression' && node['callee'].type === 'Identifier' && node['callee'].name === 'reject'
    if (isReject) rejectCalls += 1
    const rejectText: unknown = isReject ? node['arguments'][2] : undefined
    for (const child of Object.values(node).flat()) if (isNode(child)) visit(child, isRejectText || child === rejectText)
  }
  visit(parseAst(source, { lang: 'ts' }) as unknown as Node, false)
  return { rejectCalls, named }
}

describe('no text of edit-document that refuses a command names a specification number (AV-22)', () => {
  // Spec: SCN-508, AV-3, AV-22
  it('AV-22: no text handed to reject holds a row ID or a table number', () => {
    const walks = readdirSync(EDIT_DOCUMENT)
      .filter((name) => name.endsWith('.ts'))
      .map((name) => walked(name, readFileSync(join(EDIT_DOCUMENT, name), 'utf8')))
    expect(walks.reduce((sum, one) => sum + one.rejectCalls, 0)).toBeGreaterThan(50)
    expect(walks.flatMap((one) => one.named)).toEqual([])
  })

  // Spec: SCN-508, AV-22
  it('AV-22: the check catches a planted text and passes a row ID argument and a thrown Error', () => {
    const planted = [
      "reject(command, 'IV-14', 'a bare (T-019)')",
      "reject(command, 'IV-14', isLate ? 'RL-33' : 'fine')",
      'reject(command, row, `${label} is not held (HM-3a)`)',
      "ruleOf('IV-2', test, 'the table T-372 gives')",
      "reject(command, 'IV-14', 'not UTF-8')",
      "throw new Error('table T-214: broken')",
    ].join('\n')
    const walk = walked('planted.ts', planted)
    expect(walk.rejectCalls).toBe(4)
    expect(walk.named).toEqual([
      'planted.ts: a bare (T-019)',
      'planted.ts: RL-33',
      'planted.ts: ~ is not held (HM-3a)',
      'planted.ts: the table T-372 gives',
    ])
  })
})
