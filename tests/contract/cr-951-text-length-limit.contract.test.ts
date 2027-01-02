// File: cr-951-text-length-limit.contract.test: text longer than its column allows never enters the document (CR-951).

import { describe, expect, it } from 'vitest'

import { documentFromJson, documentFromMspdi, jsonFromDocument, mspdiFromDocument } from '../../src/adapter/document-codec/document-codec'
import { clientNameOf } from '../../src/adapter/mcp-tool-translator/mcp-protocol-answers'
import {
  TEXT_COLUMN_LENGTHS,
  codePointCountOf,
  firstCharactersWithin,
  type Document,
  type TextColumn,
} from '../../src/entity/document-model/document/document'
import { relayPageAdmittedOf } from '../../src/framework/single-html-shell/agent-api-relay-link'
import { editDocument } from '../../src/use-case/edit-document/edit-document'
import { copiedTask } from '../../src/use-case/edit-document/task-paste'
import { convertSemver1ToSemver2, type Semver2TextColumn } from '../../tools/grs-json-converter/semver-1-to-2.mjs'
import { relocateSettingsInSemver2 } from '../../tools/grs-json-converter/relocate-settings-in-2.mjs'
import { readRepoFile } from '../spec-files'
import { betaOpenRefusals } from '../unit/grs-json-converter/beta-opens'
import { asDocument, mspdiText, taskOf, taskRow } from '../unit/cr-646-stage'
import { agentApiOf, windowStage } from './cr-760-stage'
import { openRelayLinkThroughSession } from './relay-link-harness'
import { PAGE_AGENT_API_VERSION } from './relay-page-versions'

const UID = 12
const BUILT = '2.0.0'
const LIMITS = { taskGroupDepth: 8 } as never

const text = (count: number, unit = 'x') => unit.repeat(count)

const plan = () => asDocument({ tasks: [taskRow(UID, { name: 'Design' })] })

function reopened(document: Document): Document {
  const read = documentFromJson(jsonFromDocument(document), BUILT)
  if (!read.ok) throw new Error(JSON.stringify(read.faults))
  return read.document
}

function applied(api: ReturnType<typeof agentApiOf>, commands: readonly unknown[]) {
  return api.applyCommands({ expectedStamp: api.readStamp(), commands: commands as never }) as {
    readonly isAccepted: boolean
    readonly refusal?: { readonly commandRefusals?: readonly { readonly reason: string; readonly message: string }[] }
  }
}

// Spec: IMPS-2220
describe('IMPS-2220 the text columns and their limits come from the published schema alone', () => {
  const schema = JSON.parse(readRepoFile('docs/spec/_source/grs-document.schema.json', 'utf8')) as Record<string, unknown>

  function boundedTexts(node: unknown, found: number[]): number[] {
    if (Array.isArray(node)) node.forEach((one) => boundedTexts(one, found))
    else if (node !== null && typeof node === 'object') {
      const record = node as Record<string, unknown>
      if (typeof record['maxLength'] === 'number') found.push(record['maxLength'])
      Object.values(record).forEach((one) => boundedTexts(one, found))
    }
    return found
  }

  it('holds every column the schema bounds but the three identifier columns', () => {
    const bounded = boundedTexts(schema, [])
    const identifiers = 3
    expect(Object.keys(TEXT_COLUMN_LENGTHS)).toHaveLength(bounded.length - identifiers)
    expect(Object.keys(TEXT_COLUMN_LENGTHS)).not.toContain('Project.uid')
    expect(Object.keys(TEXT_COLUMN_LENGTHS)).not.toContain('ImportOrigin.sourceProjectUid')
    expect(Object.keys(TEXT_COLUMN_LENGTHS)).not.toContain('TaskGroup.allowedEditorIds')
  })

  it('reads the limits the schema gives', () => {
    expect(TEXT_COLUMN_LENGTHS['Task.name']).toMatchObject({ min: 1, max: 512 })
    expect(TEXT_COLUMN_LENGTHS['Task.notes']).toMatchObject({ min: 1, max: 65535 })
    expect(TEXT_COLUMN_LENGTHS['Project.name']).toMatchObject({ min: 0, max: 255 })
    expect(TEXT_COLUMN_LENGTHS['Task.grs.aiUsageNote']).toMatchObject({ min: 1, max: 1024 })
  })
})

// Spec: IMPS-2221
describe('IMPS-2221 a character is a code point, and a cut falls on a grapheme boundary', () => {
  it('SCN-382 counts a supplementary character and a line feed as one character each', () => {
    expect(codePointCountOf('\u{1F600}' + text(511))).toBe(512)
    expect(('\u{1F600}' + text(511)).length).toBe(513)
    expect(codePointCountOf('a\n'.repeat(3))).toBe(6)
    expect(codePointCountOf('e\u0301')).toBe(2)
  })

  it('keeps a text within the limit as it is', () => {
    expect(firstCharactersWithin(text(512), 512)).toBe(text(512))
  })

  it('cuts the end of a longer text to the limit', () => {
    expect(firstCharactersWithin(text(600), 512)).toBe(text(512))
  })

  it('never splits a surrogate pair, an emoji sequence or a combined letter', () => {
    const family = '\u{1F468}\u200D\u{1F469}\u200D\u{1F467}'
    expect(firstCharactersWithin(text(510) + '\u{1F600}\u{1F600}', 512)).toBe(text(510) + '\u{1F600}\u{1F600}')
    expect(firstCharactersWithin(text(511) + '\u{1F600}\u{1F600}', 512)).toBe(text(511) + '\u{1F600}')
    expect(firstCharactersWithin(text(510) + family, 512)).toBe(text(510))
    expect(firstCharactersWithin(text(511) + 'e\u0301', 512)).toBe(text(511))
    expect(codePointCountOf(firstCharactersWithin(text(510) + family, 512))).toBeLessThanOrEqual(512)
  })

  it('SCN-382 cuts one grapheme longer than the limit at the code point limit, never to an empty text', () => {
    const longGrapheme = 'a' + '\u0301'.repeat(600)
    expect(firstCharactersWithin(longGrapheme, 512)).toBe('a' + '\u0301'.repeat(511))
    expect(firstCharactersWithin(text(3) + longGrapheme, 512)).toBe(text(3))
  })
})

interface CommandText {
  readonly command: string
  readonly path: readonly string[]
  readonly keyPath: string
  readonly column: TextColumn
}

// Why: the commands of table T-108 that carry a text into a text column (CR-951 section 5, item 3).
const COMMAND_TEXTS: readonly CommandText[] = [
  { command: 'editTask', path: ['set', 'name'], keyPath: 'name', column: 'Task.name' },
  { command: 'editTask', path: ['set', 'notes'], keyPath: 'notes', column: 'Task.notes' },
  { command: 'editTask', path: ['set', 'grs', 'aiUsageNote'], keyPath: 'grs.aiUsageNote', column: 'Task.grs.aiUsageNote' },
  { command: 'editTask', path: ['set', 'hyperlinkAddress'], keyPath: 'hyperlinkAddress', column: 'Task.hyperlinkAddress' },
  { command: 'editTask', path: ['set', 'hyperlink'], keyPath: 'hyperlink', column: 'Task.hyperlink' },
  { command: 'createTaskGroup', path: ['name'], keyPath: 'name', column: 'TaskGroup.name' },
  { command: 'editTaskGroup', path: ['set', 'name'], keyPath: 'name', column: 'TaskGroup.name' },
  { command: 'editTaskGroup', path: ['set', 'hyperlinkAddress'], keyPath: 'hyperlinkAddress', column: 'TaskGroup.hyperlinkAddress' },
  { command: 'editTaskGroup', path: ['set', 'hyperlink'], keyPath: 'hyperlink', column: 'TaskGroup.hyperlink' },
  { command: 'editCommentBox', path: ['set', 'text'], keyPath: 'text', column: 'CommentBox.text' },
  { command: 'editCommentBox', path: ['set', 'hyperlinkAddress'], keyPath: 'hyperlinkAddress', column: 'CommentBox.hyperlinkAddress' },
  { command: 'editCommentBox', path: ['set', 'hyperlink'], keyPath: 'hyperlink', column: 'CommentBox.hyperlink' },
  { command: 'createResource', path: ['name'], keyPath: 'name', column: 'Resource.name' },
  { command: 'editResource', path: ['set', 'name'], keyPath: 'name', column: 'Resource.name' },
  { command: 'editProject', path: ['set', 'title'], keyPath: 'title', column: 'Project.title' },
  { command: 'editProject', path: ['set', 'name'], keyPath: 'name', column: 'Project.name' },
  { command: 'editProject', path: ['set', 'subject'], keyPath: 'subject', column: 'Project.subject' },
  { command: 'editProject', path: ['set', 'category'], keyPath: 'category', column: 'Project.category' },
  { command: 'editProject', path: ['set', 'company'], keyPath: 'company', column: 'Project.company' },
  { command: 'editProject', path: ['set', 'manager'], keyPath: 'manager', column: 'Project.manager' },
  { command: 'editProject', path: ['set', 'author'], keyPath: 'author', column: 'Project.author' },
  { command: 'replaceCalendarRules', path: ['exceptions', '1', 'name'], keyPath: 'exceptions[1].name', column: 'Exception.name' },
  { command: 'createChangeLogEntry', path: ['changeDescription'], keyPath: 'changeDescription', column: 'ChangeLogEntry.changeDescription' },
  { command: 'createChangeLogEntry', path: ['affectedArea'], keyPath: 'affectedArea', column: 'ChangeLogEntry.affectedArea' },
  { command: 'createChangeLogEntry', path: ['reason'], keyPath: 'reason', column: 'ChangeLogEntry.reason' },
  { command: 'createChangeLogEntry', path: ['remarks'], keyPath: 'remarks', column: 'ChangeLogEntry.remarks' },
  {
    command: 'editTableWindow',
    path: ['set', 'columnFilters', '0', 'hiddenValues', '2'],
    keyPath: 'columnFilters[0].hiddenValues[2]',
    column: 'ColumnFilter.hiddenValues',
  },
]

// Why: the text columns no command writes; a column the schema adds must land in one of the two lists.
const COLUMNS_NO_COMMAND_WRITES: readonly TextColumn[] = [
  'Editor.name',
  'Calendar.name',
  'BaselineTask.name',
  'ChangeLogEntry.changedBy.name',
]

/** @purity pure */
function commandCarrying(entry: CommandText, value: string): Record<string, unknown> {
  const command: Record<string, unknown> = { type: entry.command }
  let at: Record<string, unknown> | unknown[] = command
  entry.path.forEach((step, index) => {
    const isLast = index === entry.path.length - 1
    const next = entry.path[index + 1]
    const holder = at as Record<string, unknown>
    if (isLast) holder[step] = value
    else {
      const made: Record<string, unknown> | unknown[] = next !== undefined && /^\d+$/.test(next) ? Array.from({ length: Number(next) + 1 }, () => 'held') : {}
      if (Array.isArray(made) && entry.path[index + 2] !== undefined) made.forEach((_one, slot) => (made[slot] = {}))
      holder[step] = made
      at = made
    }
  })
  return command
}

/** @purity pure */
function lengthRefusalsOf(command: Record<string, unknown>) {
  const result = editDocument(plan(), command as never, LIMITS, 'Group')
  return result.ok ? [] : result.refusals.filter((one) => one.rule === 'IMPS-2225')
}

// Why: a stand-in command may be refused for a key it lacks, but never for the text it carries.
/** @purity pure */
function refusalsNamingOf(command: Record<string, unknown>, keyPath: string) {
  const result = editDocument(plan(), command as never, LIMITS, 'Group')
  return result.ok ? [] : result.refusals.filter((one) => JSON.stringify(one).includes(keyPath))
}

// Spec: IMPS-2225, AG-3, AG-9a
describe('IMPS-2225 a command carrying a text over its column limit is refused, never cut', () => {
  it('lists every text column either with the commands that write it or as written by no command', () => {
    const covered = new Set<string>([...COMMAND_TEXTS.map((one) => one.column), ...COLUMNS_NO_COMMAND_WRITES])
    expect([...covered].sort()).toEqual(Object.keys(TEXT_COLUMN_LENGTHS).sort())
  })

  for (const entry of COMMAND_TEXTS) {
    const { min, max } = TEXT_COLUMN_LENGTHS[entry.column]
    it(`${entry.command} ${entry.keyPath}: the limit ${max} passes, one more is refused`, () => {
      expect(lengthRefusalsOf(commandCarrying(entry, text(max)))).toEqual([])
      expect(refusalsNamingOf(commandCarrying(entry, text(max)), entry.keyPath), 'no refusal names the text at its limit').toEqual([])
      const refused = lengthRefusalsOf(commandCarrying(entry, text(max + 1)))
      expect(refused).toHaveLength(1)
      expect(refused[0]).toMatchObject({
        command: entry.command,
        reasonCategory: 'malformedRequest',
        what: `${entry.keyPath} must hold ${min} to ${max} characters`,
      })
    })
  }

  it('counts the limit in code points: 512 characters of 513 UTF-16 units pass', () => {
    const entry = COMMAND_TEXTS[0]!
    expect(lengthRefusalsOf(commandCarrying(entry, '\u{1F600}' + text(511)))).toEqual([])
  })
})

// Spec: IMPS-2225, IMPS-2229, FR-396
describe('SCN-386 a command at the limit is written, and the saved file opens again', () => {
  it('writes name 512, notes 65,535 and a 2048 character URL, then a resource of 512 and a project name of 255', async () => {
    const api = agentApiOf(await windowStage(plan()))
    const url = 'https://example.com/' + text(2028)
    expect(codePointCountOf(url)).toBe(2048)
    const edit = { type: 'editTask', taskUid: UID, set: { name: text(512, '\u3042'), notes: text(65535), hyperlinkAddress: url } }
    expect(applied(api, [edit]).isAccepted).toBe(true)
    expect(applied(api, [{ type: 'createResource', name: text(512) }, { type: 'editProject', set: { name: text(255) } }]).isAccepted).toBe(true)
    const document = api.readDocument(true, [], []) as unknown as Document
    const back = reopened(document)
    expect(taskOf(back, UID).name).toBe(text(512, '\u3042'))
    expect(taskOf(back, UID).notes).toBe(text(65535))
    expect(taskOf(back, UID).hyperlinkAddress).toBe(url)
    expect(back.scheduleData.project?.name).toBe(text(255))
    expect(back.scheduleData.resources?.some((one) => one.name === text(512))).toBe(true)
  })

  it('writes every text editTask and editProject carry at its limit, and each comes back from the saved file', async () => {
    const api = agentApiOf(await windowStage(plan()))
    const task = { name: text(512, 'n'), notes: text(65535, 'o'), hyperlink: text(512, 'h'), hyperlinkAddress: 'https://example.com/' + text(2028), grs: { aiUsageNote: text(1024, 'a') } }
    const project = { name: text(255, 'p'), title: text(512, 't'), subject: text(512, 's'), category: text(512, 'c'), company: text(512, 'y'), manager: text(512, 'm'), author: text(512, 'w') }
    expect(applied(api, [{ type: 'editTask', taskUid: UID, set: task }, { type: 'editProject', set: project }]).isAccepted).toBe(true)
    const back = reopened(api.readDocument(true, [], []) as unknown as Document)
    const written = taskOf(back, UID)
    expect({ name: written.name, notes: written.notes, hyperlink: written.hyperlink, hyperlinkAddress: written.hyperlinkAddress, grs: { aiUsageNote: written.grs.aiUsageNote } }).toEqual(task)
    expect(back.scheduleData.project).toMatchObject(project)
  })
})

// Spec: IMPS-2225, SCN-387
describe('SCN-387 an empty name is refused with the clear named, clear removes the notes, and createTaskGroup names none', () => {
  it('refuses editTask name "", clears the notes by clear, and refuses createTaskGroup name "" with the first half only', async () => {
    const api = agentApiOf(await windowStage(asDocument({ tasks: [taskRow(UID, { name: 'Design', notes: 'n' } as never)] })))
    const empty = applied(api, [{ type: 'editTask', taskUid: UID, set: { name: '' } }])
    expect(empty.isAccepted).toBe(false)
    expect(empty.refusal?.commandRefusals?.[0]).toMatchObject({ reason: 'malformedRequest', message: 'name must hold 1 to 512 characters; to remove name, list /name in clear' })
    expect(applied(api, [{ type: 'editTask', taskUid: UID, clear: ['/notes'] }]).isAccepted).toBe(true)
    const document = api.readDocument(true, [], []) as unknown as Document
    expect(taskOf(document, UID).name).toBe('Design')
    expect(taskOf(document, UID).notes).toBeUndefined()
    const group = applied(api, [{ type: 'createTaskGroup', id: '95100000-0000-4000-8000-000000000003', siblingIndex: 0, name: '' }])
    expect(group.isAccepted).toBe(false)
    expect(group.refusal?.commandRefusals?.[0]?.message).toBe('name must hold 1 to 512 characters')
  })
})

// Spec: IMPS-2225
describe('SCN-387 a command one character over the limit is refused and writes nothing', () => {
  it('refuses name 513, notes 65,536, a project name of 256 and a resource of 513', async () => {
    const api = agentApiOf(await windowStage(plan()))
    const refusalOf = (commands: readonly unknown[]) => {
      const result = applied(api, commands)
      expect(result.isAccepted).toBe(false)
      return result.refusal?.commandRefusals?.[0]
    }
    expect(refusalOf([{ type: 'editTask', taskUid: UID, set: { name: text(513) } }])).toMatchObject({
      reason: 'malformedRequest',
      message: 'name must hold 1 to 512 characters',
    })
    expect(refusalOf([{ type: 'editTask', taskUid: UID, set: { notes: text(65536) } }])?.reason).toBe('malformedRequest')
    expect(refusalOf([{ type: 'editProject', set: { name: text(256) } }])?.message).toBe('name must hold 0 to 255 characters')
    expect(refusalOf([{ type: 'createResource', name: text(513) }])?.reason).toBe('malformedRequest')
    const document = api.readDocument(true, [], []) as unknown as Document
    expect(taskOf(document, UID).name).toBe('Design')
    expect(taskOf(document, UID).notes).toBeUndefined()
    expect(document.scheduleData.resources ?? []).toEqual([])
  })

  it('refuses the whole batch when one command of it carries a text over the limit', async () => {
    const api = agentApiOf(await windowStage(plan()))
    const before = JSON.stringify(api.readDocument(true, [], []))
    const group = (api.readDocument(true, [], []) as unknown as Document).scheduleData.taskGroups?.[0]?.id
    const result = applied(api, [
      { type: 'editTaskGroup', taskGroupId: group, set: { name: text(513) } },
      { type: 'editTask', taskUid: UID, set: { name: 'Design 2' } },
    ])
    expect(result.isAccepted).toBe(false)
    expect(JSON.stringify(api.readDocument(true, [], []))).toBe(before)
  })
})

// Spec: IMPS-2229, FR-396
describe('SCN-385 a document with every text column at its limit opens again after a save', () => {
  it('writes each place as it is and reads it back unchanged', () => {
    const document = asDocument({
      tasks: [taskRow(UID, { name: text(512), hyperlink: text(512), notes: text(65535) })],
      project: { name: text(255), title: text(512) },
      commentBoxes: [],
    })
    const back = reopened(document)
    expect(taskOf(back, UID).name).toBe(text(512))
    expect(taskOf(back, UID).hyperlink).toBe(text(512))
    expect(back.scheduleData.project?.name).toBe(text(255))
  })
})

// Spec: IMPS-2229, SCN-385
describe('SCN-385 -- a task group name, a comment box text, an assignee name and an exception name at their limits come back unchanged', () => {
  it('Given the sample document with each of the four at its limit, When it is saved and opened again, Then each holds the same text', () => {
    const sample = JSON.parse(readRepoFile('docs/about/samples/sample-large-erp-program.en.json', 'utf8')) as Record<string, any>
    const data = sample['scheduleData']
    data.taskGroups[0].name = text(512, 'g')
    data.resources[0].name = text(512, 'r')
    data.calendars.find((one: { exceptions?: unknown[] }) => (one.exceptions ?? []).length > 0).exceptions[0].name = text(512, 'e')
    const theme = { type: 'theme' }
    data.commentBoxes = [{
      id: '95100000-0000-4000-8000-000000000001',
      text: text(65535, 'b'),
      style: { fill: { color: theme, opacityPercent: 100 }, stroke: { color: theme, opacityPercent: 100, widthPx: 1 }, font: { color: theme, sizePx: 10 } },
      leaderTarget: { type: 'freePoint', dateTime: data.project.startDate, taskGroupId: data.taskGroups[0].id, taskGroupTopOffsetPercent: 50 },
      bodyOffsetPx: { dx: 10, dy: -10 },
    }]
    const read = documentFromJson(JSON.stringify(sample), BUILT)
    if (!read.ok) throw new Error(JSON.stringify(read.faults).slice(0, 400))
    const back = reopened(read.document).scheduleData as unknown as Record<string, any>
    expect(back.taskGroups[0].name).toBe(text(512, 'g'))
    expect(back.resources[0].name).toBe(text(512, 'r'))
    expect(back.calendars.flatMap((one: { exceptions?: { name: string }[] }) => one.exceptions ?? []).map((one: { name: string }) => one.name)).toContain(text(512, 'e'))
    expect(back.commentBoxes.map((one: { text: string }) => one.text)).toContain(text(65535, 'b'))
  })
})

// Spec: IMPS-2227, FR-396
describe('IMPS-2227 a copy adds no character to the texts it copies', () => {
  it('Given a task whose name, hyperlink and notes are at their limits, When it is copied, Then the copy holds the same texts', () => {
    const source = taskOf(asDocument({ tasks: [taskRow(UID, { name: text(512), hyperlink: text(512), notes: text(65535) })] }), UID)
    const copy = copiedTask(source, new Set([UID]), new Map([[UID, UID + 1]]))
    expect([copy.name, copy.hyperlink, copy.notes]).toEqual([text(512), text(512), text(65535)])
  })
})

// Spec: IMPS-2229, FR-396
describe('IMPS-2229 a save writes a text over its limit as it is held, and is never refused for it', () => {
  it('Given a document holding a task name of 513 characters, When it is written, Then the written name has all 513', () => {
    const document = asDocument({ tasks: [taskRow(UID, { name: text(513) })], project: { name: 'p' }, commentBoxes: [] })
    const written = JSON.parse(jsonFromDocument(document)) as { scheduleData: { tasks: { name: string }[] } }
    expect(written.scheduleData.tasks[0]?.name).toBe(text(513))
  })
})

// Spec: IMPS-2226, ED-2
describe('SCN-388 a caller name over the Editor name limit is no name, never cut', () => {
  const over = text(512, '\u{1F600}') + 'x'
  const atLimit = text(512, '\u{1F600}')

  it('the relay takes a name of 512 characters, 1024 UTF-16 units, and drops one of 513', () => {
    expect(clientNameOf({ clientInfo: { name: atLimit } })).toBe(atLimit)
    expect(clientNameOf({ clientInfo: { name: over } })).toBeNull()
  })

  it('the page reads a name over the limit in the admission as no name', () => {
    const word = (callerName: string) => JSON.stringify({ jsonrpc: '2.0', method: 'relayPageAdmitted', params: { callerName } })
    expect(relayPageAdmittedOf(word(atLimit))?.callerName).toBe(atLimit)
    expect(relayPageAdmittedOf(word(over))?.callerName).toBeNull()
  })

  it.each(['readStamp', 'undoEdit'])('the page answers a %s request carrying a name over the limit with the Agent API for no name', async (method) => {
    const asked: (string | null)[] = []
    const sockets: { emit: (type: string, event?: unknown) => void }[] = []
    const api = new Proxy({} as Record<string, unknown>, {
      get: (_held, member) => {
        if (member === 'pageAgentApiVersion') return PAGE_AGENT_API_VERSION
        if (member === 'newestKnownGrsJsonVersion') return BUILT
        if (member === 'then') return undefined
        return () => ({ isAccepted: true, stamp: 'stamp-1' })
      },
    })
    openRelayLinkThroughSession(
      (caller) => (asked.push(caller), api as never),
      { hash: '#a-key-for-the-page-link-0123456789', host: '127.0.0.1:1' },
      () => {
        const listeners = new Map<string, ((event: unknown) => void)[]>()
        const socket = {
          onopen: null, onmessage: null, onclose: null, onerror: null,
          addEventListener: (type: string, listener: (event: unknown) => void) => void listeners.set(type, [...(listeners.get(type) ?? []), listener]),
          removeEventListener: () => undefined,
          send: () => undefined,
          close: () => undefined,
          emit: (type: string, event: unknown = {}) => {
            for (const listener of listeners.get(type) ?? []) listener(event)
            const property = (socket as unknown as Record<string, unknown>)[`on${type}`]
            if (typeof property === 'function') property(event)
          },
        }
        sockets.push(socket)
        return socket as unknown as WebSocket
      },
    )
    const socket = sockets[0]!
    socket.emit('open')
    socket.emit('message', { data: JSON.stringify({ jsonrpc: '2.0', id: 5, method, params: method === 'undoEdit' ? { stamp: 'stamp-1' } : {}, callerName: over }) })
    for (let step = 0; step < 20; step += 1) await Promise.resolve()
    expect(asked.length).toBeGreaterThan(1)
    expect(asked.every((one) => one === null)).toBe(true)
  })
})

// Spec: JCR-35, IMPS-2221
describe('SCN-391 the converter cuts a text of a 1.x document to the 2.0.0 limit and notes the full text', () => {
  const versions = (JSON.parse(readRepoFile('tools/grs-json-converter/grs-json-versions.json', 'utf8')) as {
    readonly versions: readonly { readonly name: string; readonly textColumns?: readonly Semver2TextColumn[] }[]
  }).versions
  const newest = versions[versions.length - 1]!
  const oneDocument = (tasks: readonly Record<string, unknown>[]) => ({
    ...(asDocument({ tasks: tasks.map((one, index) => taskRow(UID + index, one)) }) as unknown as Record<string, unknown>),
    grsJsonVersion: '1.1.0',
  })

  function convertedFrom(document: Record<string, unknown>) {
    const result = convertSemver1ToSemver2(document, newest.name, newest.textColumns)
    if (!result.ok) throw new Error(result.message)
    const relocated = relocateSettingsInSemver2(result.doc)
    if (!relocated.ok) throw new Error(relocated.message)
    const doc = relocated.doc as unknown as { readonly scheduleData: { readonly tasks: readonly Record<string, unknown>[] } }
    return { doc, notes: [...result.notes, ...relocated.notes] as readonly string[] }
  }

  it('cuts a name of 513 to the first 512, keeps a name of 512, notes the place, the count and the full text', () => {
    const long = text(512) + 'y'
    const result = convertedFrom(oneDocument([{ name: long }, { name: text(512) }]))
    expect(result.doc.scheduleData.tasks[0]?.['name']).toBe(text(512))
    expect(result.doc.scheduleData.tasks[1]?.['name']).toBe(text(512))
    expect(result.notes).toContain(
      `/scheduleData/tasks/0/name had 513 characters, more than GRS JSON 2.0.0 allows, and was cut to the first 512; the full text was: ${long}`,
    )
    expect(betaOpenRefusals(result.doc)).toEqual([])
  })

  it('cuts a name of one grapheme of 601 code points at the code point limit, never to an empty name', () => {
    const longGrapheme = 'a' + '\u0301'.repeat(600)
    const result = convertedFrom(oneDocument([{ name: longGrapheme }]))
    expect(result.doc.scheduleData.tasks[0]?.['name']).toBe('a' + '\u0301'.repeat(511))
    expect(betaOpenRefusals(result.doc)).toEqual([])
  })

  it('leaves out a URL of 2049 without cutting it, notes the full URL, keeps a URL of 1000, and GRS opens the result', () => {
    const url = 'https://example.com/' + text(2029)
    const kept = 'https://example.com/' + text(980)
    const result = convertedFrom(oneDocument([{ name: 'Design', hyperlinkAddress: url, hyperlink: 'Spec' }, { name: 'Test', hyperlinkAddress: kept }]))
    expect(Object.keys(result.doc.scheduleData.tasks[0] ?? {})).not.toContain('hyperlinkAddress')
    expect(result.doc.scheduleData.tasks[0]?.['hyperlink']).toBe('Spec')
    expect(result.doc.scheduleData.tasks[1]?.['hyperlinkAddress']).toBe(kept)
    expect(result.notes.filter((one) => one.includes('hyperlinkAddress'))).toHaveLength(1)
    expect(result.notes).toContain(
      `/scheduleData/tasks/0/hyperlinkAddress had 2049 characters, more than GRS JSON 2.0.0 allows, and was left out, because a cut URL points to another page; the full URL was: ${url}`,
    )
    expect(betaOpenRefusals(result.doc)).toEqual([])
  })

  it('cuts on a grapheme boundary, so an emoji sequence at the limit is not split', () => {
    const family = '\u{1F468}\u200D\u{1F469}\u200D\u{1F467}'
    const result = convertedFrom(oneDocument([{ name: text(510) + family }]))
    expect(result.doc.scheduleData.tasks[0]?.['name']).toBe(text(510))
    expect(result.notes[0]).toContain('was cut to the first 510')
  })
})

// Spec: IMPS-2228, FR-021
describe('SCN-392 an MSPDI name over the limit stays out of the column and goes back as it was read', () => {
  const long = text(513, 'n')
  const element = (uid: number, name: string) =>
    `<Task><UID>${uid}</UID><ID>${uid}</ID><Name>${name}</Name><Start>2026-04-06T08:00:00</Start><Finish>2026-04-07T17:00:00</Finish></Task>`
  const SAVED = '2026-12-30T00:00:00'

  function read(): Document {
    const decoded = documentFromMspdi(mspdiText({ tasks: element(1, long) + element(2, text(512, 'm')) }), asDocument())
    if (!decoded.ok) throw new Error(JSON.stringify(decoded.faults))
    return decoded.document
  }
  const taskElementOf = (xml: string, uid: number) => (xml.match(/<Task>[\s\S]*?<\/Task>/g) ?? []).find((one) => one.includes(`<UID>${uid}</UID>`)) ?? ''

  it('reads the name of 512 into the column and leaves the name of 513 out of it', () => {
    const document = read()
    expect(taskOf(document, 2).name).toBe(text(512, 'm'))
    expect(taskOf(document, 1).name).toBeUndefined()
    expect(taskOf(document, 1).grs.passthrough?.['Name']).toBe(long)
  })

  it('writes the name of 513 back as it was read', () => {
    expect(taskElementOf(mspdiFromDocument(read(), SAVED).text, 1)).toContain(`<Name>${long}</Name>`)
  })

  it('once the name is written, drops the element held in passthrough and writes one Name', () => {
    const edited = editDocument(read(), { type: 'editTask', taskUid: 1, set: { name: 'Design' } } as never, LIMITS, 'Group')
    if (!edited.ok) throw new Error(JSON.stringify(edited.refusals))
    expect(taskOf(edited.document, 1).grs.passthrough?.['Name']).toBeUndefined()
    const written = taskElementOf(mspdiFromDocument(edited.document, SAVED).text, 1)
    expect(written.match(/<Name>/g)).toHaveLength(1)
    expect(written).toContain('<Name>Design</Name>')
  })
})

// Spec: IMPS-2228, SCN-392
describe('IMPS-2228 notes written by editTaskNotes drop an MSPDI Notes element held in passthrough', () => {
  const longNotes = text(65536, 'o')
  const element = `<Task><UID>1</UID><ID>1</ID><Name>Build</Name><Notes>${longNotes}</Notes><Start>2026-04-06T08:00:00</Start><Finish>2026-04-07T17:00:00</Finish></Task>`
  const SAVED = '2026-12-30T00:00:00'

  function read(): Document {
    const decoded = documentFromMspdi(mspdiText({ tasks: element }), asDocument())
    if (!decoded.ok) throw new Error(JSON.stringify(decoded.faults))
    return decoded.document
  }

  it('Given notes of 65,536 characters held in passthrough and left alone, When the file is written, Then they go back as they were read', () => {
    expect(mspdiFromDocument(read(), SAVED).text).toContain(`<Notes>${longNotes}</Notes>`)
  })

  it('Given notes of 65,536 characters held in passthrough, When editTaskNotes adds a line and the notes are then cleared, Then the long notes never come back and each saved file opens with the task', () => {
    const document = read()
    expect(taskOf(document, 1).grs.passthrough).toEqual({ Notes: longNotes })
    const noted = editDocument(document, { type: 'editTaskNotes', taskUid: 1, appendedText: 'new note' } as never, LIMITS, 'Group')
    if (!noted.ok) throw new Error(JSON.stringify(noted.refusals))
    expect(taskOf(noted.document, 1).grs.passthrough, 'no empty passthrough stays').toBeUndefined()
    expect(taskOf(reopened(noted.document), 1).notes).toBe('new note')
    expect(mspdiFromDocument(noted.document, SAVED).text.match(/<Notes>[^<]*<\/Notes>/g)).toEqual(['<Notes>new note</Notes>'])
    const cleared = editDocument(noted.document, { type: 'editTask', taskUid: 1, clear: ['/notes'] } as never, LIMITS, 'Group')
    if (!cleared.ok) throw new Error(JSON.stringify(cleared.refusals))
    expect(taskOf(reopened(cleared.document), 1).notes).toBeUndefined()
    expect(mspdiFromDocument(cleared.document, SAVED).text).not.toContain(longNotes)
  })
})

// Spec: IMPS-2228, IMPS-2220
// Why: a holder whose only passthrough element was the long text keeps no empty passthrough, which the schema refuses
// (minProperties 1): a saved file would then lose the task, or be refused whole for a resource, the project or a calendar.
describe('IMPS-2228 a written column leaves no empty passthrough, and the saved file opens again', () => {
  const long = (count: number) => text(count, 'L')
  const SAVED_AT = '2026-12-30T00:00:00'
  const exceptionOf = (name: string) =>
    `<Exception><EnteredByOccurrences>0</EnteredByOccurrences><TimePeriod><FromDate>2026-05-04T00:00:00</FromDate><ToDate>2026-05-04T23:59:00</ToDate></TimePeriod><Occurrences>1</Occurrences><Name>${name}</Name><Type>1</Type><DayWorking>0</DayWorking></Exception>`
  const mspdi = [
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',
    '<Project xmlns="http://schemas.microsoft.com/project">',
    `<SaveVersion>14</SaveVersion><Name>Side times</Name><Title>${long(513)}</Title>`,
    '<StartDate>2026-04-06T08:00:00</StartDate><CalendarUID>1</CalendarUID><MinutesPerDay>480</MinutesPerDay><WeekStartDay>1</WeekStartDay>',
    '<Calendars><Calendar><UID>1</UID><Name>Standard</Name><IsBaseCalendar>1</IsBaseCalendar><BaseCalendarUID>-1</BaseCalendarUID>',
    `<Exceptions>${exceptionOf(long(513))}</Exceptions></Calendar></Calendars>`,
    `<Tasks><Task><UID>1</UID><ID>1</ID><Name>Build</Name><Notes>${long(65536)}</Notes><Start>2026-04-06T08:00:00</Start><Finish>2026-04-07T17:00:00</Finish></Task></Tasks>`,
    `<Resources><Resource><UID>1</UID><ID>1</ID><Name>${long(513)}</Name></Resource></Resources>`,
    '</Project>',
  ].join('')

  function read(): Document {
    const decoded = documentFromMspdi(mspdi, asDocument())
    if (!decoded.ok) throw new Error(JSON.stringify(decoded.faults))
    return decoded.document
  }

  function edited(document: Document, command: unknown): Document {
    const result = editDocument(document, command as never, LIMITS, 'Group')
    if (!result.ok) throw new Error(JSON.stringify(result.refusals))
    return result.document
  }

  const passthroughsOf = (document: Document): unknown[] => {
    const data = document.scheduleData
    return [
      data.project?.grs?.passthrough,
      ...(data.tasks ?? []).map((one) => one.grs.passthrough),
      ...(data.resources ?? []).map((one) => one.grs?.passthrough),
      ...(data.calendars ?? []).flatMap((one) => [one.grs?.passthrough, ...(one.exceptions ?? []).map((day) => day.grs?.passthrough)]),
    ]
  }

  it('Given the long texts held in passthrough, When the task notes, the resource name and the project title are written, Then no empty passthrough stays and the saved file keeps the task', () => {
    const document = read()
    expect(taskOf(document, 1).grs.passthrough).toEqual({ Notes: long(65536) })
    const written = [
      { type: 'editTask', taskUid: 1, set: { notes: 'short notes' } },
      { type: 'editResource', resourceUid: 1, set: { name: 'Builder' } },
      { type: 'editProject', set: { title: 'Plan' } },
    ].reduce(edited, document)
    expect(passthroughsOf(written).filter((one) => one !== undefined && Object.keys(one as object).length === 0)).toEqual([])
    const opened = reopened(written)
    expect(taskOf(opened, 1).notes).toBe('short notes')
    expect(opened.scheduleData.resources?.[0]?.name).toBe('Builder')
    expect(opened.scheduleData.project?.title).toBe('Plan')
    // Why: the exception name of 513, never written here, is the one long text the file still holds.
    expect(mspdiFromDocument(opened, SAVED_AT).text.split(long(513))).toHaveLength(2)
  })

  it('Given an exception name of 513 held in passthrough, When it is renamed and then emptied, Then the long Name never comes back and the saved file opens', () => {
    const document = read()
    const held = document.scheduleData.calendars?.[0]?.exceptions ?? []
    expect(held[0]?.grs?.passthrough?.['Name']).toBe(long(513))
    const renamed = edited(document, { type: 'replaceCalendarRules', exceptions: held.map((one) => ({ ...one, name: 'Holiday' })) })
    expect(renamed.scheduleData.calendars?.[0]?.exceptions?.[0]?.grs?.passthrough?.['Name']).toBeUndefined()
    const kept = renamed.scheduleData.calendars?.[0]?.exceptions ?? []
    const emptied = edited(renamed, { type: 'replaceCalendarRules', exceptions: kept.map(({ name: _name, ...rest }) => rest) })
    expect(/<Exceptions>[\s\S]*<\/Exceptions>/.exec(mspdiFromDocument(emptied, SAVED_AT).text)?.[0]).not.toContain(long(513))
    expect(reopened(emptied).scheduleData.calendars?.[0]?.exceptions).toHaveLength(1)
  })

  it('Given an exception whose caller took the Name out and left an empty passthrough, When replaceCalendarRules writes it, Then the empty box goes and the saved file opens', () => {
    const document = read()
    const held = document.scheduleData.calendars?.[0]?.exceptions ?? []
    const renamed = edited(document, { type: 'replaceCalendarRules', exceptions: held.map((one) => ({ ...one, name: 'Holiday', grs: { passthrough: {} } })) })
    expect(renamed.scheduleData.calendars?.[0]?.exceptions?.[0]?.grs).toBeUndefined()
    expect(reopened(renamed).scheduleData.calendars?.[0]?.exceptions?.[0]?.name).toBe('Holiday')
  })
})

// Spec: IMPS-2225, CM-105, IMPS-2197
// Why: an empty text carries no meaning of its own (OMPV, JDG-3224): a column with a least of one character refuses it,
// so no saved file holds fewer characters than the least; the caller clears a column with clear.
describe('IMPS-2225 an empty text a command carries into a column with a least of one is refused', () => {
  const start = () =>
    asDocument({ tasks: [taskRow(UID, { name: 'Design', notes: 'n', hyperlink: 'h', hyperlinkAddress: 'https://example.com/', grs: { aiUsageNote: 'a' } } as never)] })

  it.each([
    ['name', { name: '' }, 512, '/name'],
    ['notes', { notes: '' }, 65535, '/notes'],
    ['hyperlink', { hyperlink: '' }, 512, '/hyperlink'],
    ['hyperlinkAddress', { hyperlinkAddress: '' }, 2048, '/hyperlinkAddress'],
    ['grs.aiUsageNote', { grs: { aiUsageNote: '' } }, 1024, '/grs/aiUsageNote'],
  ])('Given a task with a %s, When editTask sets it to an empty text, Then the command is refused, names the clear, and the task keeps it', (key, set, max, clearPath) => {
    const result = editDocument(start(), { type: 'editTask', taskUid: UID, set } as never, LIMITS, 'Group')
    expect(result.ok).toBe(false)
    expect(result.ok ? [] : result.refusals.map((one) => one.what)).toEqual([`${key} must hold 1 to ${max} characters; to remove ${key}, list ${clearPath} in clear`])
  })

  it('Given a task group, When editTaskGroup sets a name or an ID of allowedEditorIds to an empty text, Then the name is refused for its length, and the ID because GRS does not write allowedEditorIds yet (FR-111)', () => {
    const empty = (key: string) => lengthRefusalsOf({ type: 'editTaskGroup', taskGroupId: 'g', set: { [key]: '' } }).map((one) => one.what)
    const most = (key: string) => TEXT_COLUMN_LENGTHS[`TaskGroup.${key}` as TextColumn].max
    expect(empty('name')).toEqual([`name must hold 1 to ${most('name')} characters; to remove name, list /name in clear`])
    const document = start()
    const ofId = editDocument(document, { type: 'editTaskGroup', taskGroupId: document.scheduleData.taskGroups![0]!.id, set: { allowedEditorIds: [''] } } as never, LIMITS, 'Group')
    expect(ofId.ok ? [] : ofId.refusals.map((one) => one.what)).toEqual(['writing or clearing allowedEditorIds is not implemented yet'])
  })

  it('Given a text one over the limit, When it is refused, Then the sentence names no clear: only an empty text has one', () => {
    const result = editDocument(start(), { type: 'editTask', taskUid: UID, set: { name: text(513) } } as never, LIMITS, 'Group')
    expect(result.ok ? [] : result.refusals.map((one) => one.what)).toEqual(['name must hold 1 to 512 characters'])
  })

  it('Given a task with notes, When editTask names them in clear, Then the notes are cleared and the saved file keeps the task', () => {
    const result = editDocument(start(), { type: 'editTask', taskUid: UID, clear: ['/notes'] } as never, LIMITS, 'Group')
    if (!result.ok) throw new Error(JSON.stringify(result.refusals))
    expect(taskOf(reopened(result.document), UID).notes).toBeUndefined()
  })

  it.each([
    ['createTaskGroup', { type: 'createTaskGroup', name: '' }, 'name'],
    ['createResource', { type: 'createResource', name: '' }, null],
  ])('Given %s with an empty name, When it is applied, Then a column with a least of one refuses it and one with none takes it', (_type, command, refusedKey) => {
    const result = editDocument(start(), command as never, LIMITS, 'Group')
    const lengthRefusals = result.ok ? [] : result.refusals.filter((one) => one.rule === 'IMPS-2225').map((one) => one.what)
    expect(lengthRefusals).toEqual(refusedKey === null ? [] : [`${refusedKey} must hold 1 to 512 characters`])
  })
})

// Spec: IMPS-2012, IMPS-2013
// Why: an identifier column is no text column (IMPS-2220): one over its limit refuses the document whole, never as a task to drop.
describe('IMPS-2013 an identifier over its limit refuses the file whole', () => {
  it('Given a task whose importOrigin.sourceProjectUid holds 17 characters, When the file is opened, Then it is refused, not opened without the task', () => {
    const origin = { sourceProjectUid: text(17, 'p'), sourceTaskUid: 1, importSessionId: '95100000-0000-4000-8000-000000000002', documentMergeCountWhenLastIncluded: 1 }
    const row = taskRow(UID, { name: 'Design' }) as unknown as { readonly grs: Record<string, unknown> }
    const document = asDocument({ tasks: [{ ...row, grs: { ...row.grs, importOrigin: origin } } as never] })
    const read = documentFromJson(jsonFromDocument(document), BUILT)
    expect(read.ok).toBe(false)
    expect(read.ok ? null : (read as { readonly repair?: unknown }).repair, 'no question that drops the task').toBeUndefined()
  })
})
