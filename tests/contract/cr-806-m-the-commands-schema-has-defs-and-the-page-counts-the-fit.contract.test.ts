// File: cr-806-m-the-commands-schema-has-defs-and-the-page-counts-the-fit.contract.test: CR-806 items 11 and 14: the commands schema has $defs, and the page counts the AI fit (CM-102, AM-7, AM-30).

import { readRepoFile } from '../spec-files'
import { join } from 'node:path'
import { PassThrough } from 'node:stream'

import { afterEach, describe, expect, it } from 'vitest'

import {
  agentApiMembers,
  type AgentApiWiring,
  type WriteOutcome,
} from '../../src/adapter/agent-api-endpoint/agent-api-members'
import type { AgentSnapshot } from '../../src/adapter/agent-api-endpoint/snapshot-source'
import { documentFromJson } from '../../src/adapter/document-codec/document-codec'
import { fitWrites, type InputContext } from '../../src/adapter/input-command-translator/input-command-translator'
import { DEFAULT_TASK_GROUP_NAME } from '../../src/adapter/screen-renderer/screen-renderer'
import type { Document } from '../../src/entity/document-model/document/document'
import { SETTINGS_BOUNDS, dayWidthPxOf } from '../../src/entity/document-model/document-settings/document-settings'
import { NOT_STORED_LIMITS, stepCount, type EditHistory } from '../../src/entity/document-model/edit-history/edit-history'
import { emptySelection } from '../../src/entity/document-model/selection/selection'
import { geometryFromLayout } from '../../src/entity/layout-engine/schedule-geometry/schedule-geometry'
import { layoutFromSchedule } from '../../src/entity/layout-engine/schedule-layout/schedule-layout'
import { regionsFromScreen, type ScreenEnvironment } from '../../src/entity/layout-engine/screen-regions/screen-regions'
import { startMcpRelay, type McpRelay } from '../../src/framework/mcp-relay-server/mcp-relay-server'
import { emptyScreenSession } from '../../src/use-case/advance-screen-session/advance-screen-session'
import type { ChangeStep, DocumentCommand, SettingsLimits } from '../../src/use-case/apply-document-change/apply-document-change'
import { NOT_STORED_ZOOM_BOUNDS } from '../../src/use-case/edit-document/edit-document'
import { emptyChangeWatchers, notifyChangeWatchers } from '../../src/use-case/notify-change-watchers/notify-change-watchers'
import { bare, specTable } from './spec-table'

type Json = Record<string, unknown>

const REAL_DOCUMENT_SCHEMA = readRepoFile('docs/spec/_source/grs-document.schema.json', 'utf8')
const REAL_COMMANDS_SCHEMA = readRepoFile('docs/spec/_source/grs-commands.schema.json', 'utf8')
const COMMANDS_SOURCE = JSON.parse(readRepoFile('docs/spec/_source/document-commands.json', 'utf8')) as {
  readonly rows: readonly Json[]
}
const TEMPLATE_PATH = join(process.cwd(), 'src', 'framework', 'single-html-shell', 'startup-template.json')

const WAIT_MS = 2000
const POLL_MS = 20
const PAGE_HTML = new Uint8Array(Buffer.from('<!doctype html><title>t</title>\n', 'utf8'))
const COMMANDS_URI = 'gr-scheduler-relay://grs-commands.schema.json'

const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms))

// Spec: T-108, CM-120
// Why: a row whose manuscript says agent: false (CM-120) is a screen-only command, kept out of the commands schema (CR-919).
const SCREEN_ONLY = new Set(COMMANDS_SOURCE.rows.filter((row) => row['agent'] === false).map((row) => row['name'] as string))
const T_108_NAMES = specTable('T-108')
  .rows.map((row) => bare(row.by['確定名'] ?? ''))
  .filter((name) => !SCREEN_ONLY.has(name))
const T_108_ROW = (id: string): ReturnType<typeof specTable>['rows'][number] | undefined =>
  specTable('T-108').rows.find((row) => row.id === id)
const SOURCE_ROW = (id: string): Json | undefined => COMMANDS_SOURCE.rows.find((row) => row['id'] === id)
const ENGLISH_LINES = (row: Json | undefined): readonly string[] => ((row?.['carries'] as Json | undefined)?.['en'] ?? []) as string[]
const FIRST_SENTENCE = (text: string): string => /^[\s\S]*?\.(?=\s|$)/.exec(text)?.[0] ?? text

describe('CM-102 is in table T-108 and its source with no values', () => {
  it('the table row names fitScheduleToScreenOnPage, carries no values and takes FR-055 as its source', () => {
    const row = T_108_ROW('CM-102')
    expect(row, 'premise: T-108 holds CM-102').toBeDefined()
    expect(bare(row?.by['確定名'] ?? '')).toBe('zoomToFit')
    expect(row?.by['運ぶ値']?.trim()).toBe('—')
    expect(bare(row?.by['正'] ?? '')).toBe('FR-055')
  })

  it('the source row has the same name, an empty value list and the source FR-055', () => {
    const row = SOURCE_ROW('CM-102')
    expect(row?.['name']).toBe('zoomToFit')
    expect(row?.['values']).toEqual([])
    expect(((row?.['source'] as Json | undefined)?.['ja'] as string).includes('FR-055')).toBe(true)
  })

  it('the English description says the page computes, sets the show modes to automatic and is refused before a first draw', () => {
    const text = ENGLISH_LINES(SOURCE_ROW('CM-102')).join('\n')
    expect(text).toMatch(/page computes the zoom and the scroll position/)
    expect(text).toContain('sets the show mode of every task group that is `shown` or `hiddenUntilZoomIn` to `automatic`')
    expect(text).toContain('a task group that is `hidden` stays hidden')
    expect(text).toMatch(/refuses `zoomToFit` while the page has not drawn the screen/)
  })
})

describe('the commands schema holds one definition per command under $defs', () => {
  const schema = JSON.parse(REAL_COMMANDS_SCHEMA) as Json
  const defs = schema['$defs'] as Record<string, Json>

  it('every confirmed name of T-108 is a key of $defs and nothing else is', () => {
    expect(T_108_NAMES.length).toBeGreaterThan(0)
    expect(Object.keys(defs).sort()).toEqual([...T_108_NAMES].sort())
  })

  // Spec: SCN-330
  it('the screen-only commands (CM-14, CM-15, CM-120) are not keys of $defs', () => {
    expect(SCREEN_ONLY).toEqual(new Set(['beginTaskActual', 'switchTaskToNextProgressStatus', 'editVerticalZoom']))
    for (const name of SCREEN_ONLY) expect(Object.keys(defs)).not.toContain(name)
  })

  it('oneOf holds only $ref entries to those definitions, in the order of T-108', () => {
    expect(schema['oneOf']).toEqual(T_108_NAMES.map((name) => ({ $ref: `#/$defs/${name}` })))
  })

  it('each definition has its name as properties.type.const and every English carries line in its description', () => {
    for (const row of COMMANDS_SOURCE.rows.filter((one) => one['agent'] !== false)) {
      const name = row['name'] as string
      const def = defs[name]
      expect(def, `premise: $defs holds ${name}`).toBeDefined()
      const kind = ((def?.['properties'] as Json | undefined)?.['type'] as Json | undefined)?.['const']
      expect(kind, `kind of ${name}`).toBe(name)
      const description = def?.['description'] as string
      for (const line of ENGLISH_LINES(row)) expect(description, `description of ${name}`).toContain(line)
    }
  })
})

const relays: McpRelay[] = []
const clients: StdioClient[] = []

class StdioClient {
  readonly input = new PassThrough()
  readonly output = new PassThrough()
  readonly messages: Json[] = []
  private nextId = 1
  private held = ''

  constructor() {
    this.output.on('data', (chunk: Buffer) => {
      this.held += chunk.toString('utf8')
      for (let at = this.held.indexOf('\n'); at >= 0; at = this.held.indexOf('\n')) {
        const line = this.held.slice(0, at)
        this.held = this.held.slice(at + 1)
        try {
          this.messages.push(JSON.parse(line) as Json)
        } catch {
          // Why: a line that is not JSON cannot answer a request; the caller times out on its own id.
        }
      }
    })
  }

  newId(): number {
    return this.nextId++
  }

  send(message: Json): void {
    this.input.write(`${JSON.stringify(message)}\n`)
  }

  async answerTo(id: number): Promise<Json> {
    const deadline = Date.now() + WAIT_MS
    for (;;) {
      const found = this.messages.find((one) => one['id'] === id)
      if (found !== undefined) return found
      if (Date.now() > deadline) throw new Error(`timed out waiting for request ${String(id)}`)
      await sleep(POLL_MS)
    }
  }

  async callTool(name: string, args?: Json): Promise<Json> {
    const id = this.newId()
    this.send({ jsonrpc: '2.0', id, method: 'tools/call', params: args === undefined ? { name } : { name, arguments: args } })
    const answer = await this.answerTo(id)
    if (answer['result'] === undefined) throw new Error(`tools/call ${name} answered ${JSON.stringify(answer)}`)
    return answer['result'] as Json
  }
}

afterEach(async () => {
  for (const relay of relays.splice(0)) await Promise.race([relay.close(), sleep(WAIT_MS)])
  for (const client of clients.splice(0)) client.input.end()
})

async function startRelay(): Promise<StdioClient> {
  const client = new StdioClient()
  clients.push(client)
  const relay = await startMcpRelay({
    input: client.input,
    output: client.output,
    log: () => undefined,
    pageHtml: PAGE_HTML,
    documentSchema: REAL_DOCUMENT_SCHEMA,
    commandsSchema: REAL_COMMANDS_SCHEMA,
  } as Parameters<typeof startMcpRelay>[0])
  relays.push(relay)
  return client
}

async function readCommandsResource(client: StdioClient): Promise<Json> {
  const id = client.newId()
  client.send({ jsonrpc: '2.0', id, method: 'resources/read', params: { uri: COMMANDS_URI } })
  const answer = await client.answerTo(id)
  const contents = (answer['result'] as Json)['contents'] as Json[]
  return JSON.parse(contents[0]?.['text'] as string) as Json
}

async function schemaAnswer(client: StdioClient, args: Json): Promise<Json> {
  const result = await client.callTool('readSchema', args)
  expect(result['isError']).not.toBe(true)
  const content = result['content'] as Json[]
  return JSON.parse(content[0]?.['text'] as string) as Json
}

// Spec: AM-30
describe('AM-30 readSchema on the commands hands a table of contents and single definitions', () => {
  it('the table of contents lists every command name in T-108 order, each with the first sentence of its description', async () => {
    const client = await startRelay()
    const toc = await schemaAnswer(client, { part: 'commands' })
    const resource = await readCommandsResource(client)
    const defs = resource['$defs'] as Record<string, Json>
    const listed = toc['defs'] as Json[]
    expect(listed.map((one) => one['name'])).toEqual(T_108_NAMES)
    for (const one of listed) {
      const name = one['name'] as string
      expect(one['about'], `about of ${name}`).toBe(FIRST_SENTENCE(defs[name]?.['description'] as string))
    }
  })

  it('with defs createDependency and setCalendar it returns exactly those two, equal to the resource entries', async () => {
    const client = await startRelay()
    const answer = await schemaAnswer(client, { part: 'commands', defs: ['createDependency', 'replaceCalendarRules'] })
    const resource = await readCommandsResource(client)
    const all = resource['$defs'] as Json
    const got = answer['defs'] as Json
    expect(Object.keys(got).sort()).toEqual(['createDependency', 'replaceCalendarRules'])
    expect(got['createDependency']).toEqual(all['createDependency'])
    expect(got['replaceCalendarRules']).toEqual(all['replaceCalendarRules'])
    expect(answer['unknown']).toEqual([])
  })
})

// Spec: AM-7, CM-111, CM-102
interface State {
  document: Document
  history: EditHistory<ChangeStep>
}

type Loose = Record<string, unknown>

const HISTORY_LIMITS = {
  maxSteps: NOT_STORED_LIMITS['S-94'],
  maxTotalSizeBytes: NOT_STORED_LIMITS['S-95'] * 1024 * 1024,
}
const SETTINGS_LIMITS: SettingsLimits = { zoomMin: 0.02, zoomMax: 64, taskGroupLanesWidthWithoutTaskGroupPanel: 982 }
const CHANGE_WATCHERS = emptyChangeWatchers()
const AI = 'cr-806 agent'

const startDocument = (): Document => {
  const read = documentFromJson(readRepoFile(TEMPLATE_PATH, 'utf8'))
  if (!read.ok) throw new Error(`the bundled template is not GRS JSON: ${JSON.stringify(read.faults)}`)
  return read.document
}

const startingState = (): State => ({ document: startDocument(), history: { done: [], undone: [] } })

function wiringFor(state: State, pageFitWrites?: (() => readonly DocumentCommand[] | null) | undefined): AgentApiWiring {
  const readSnapshot = (): AgentSnapshot => ({
    defaultTaskGroupName: DEFAULT_TASK_GROUP_NAME,
    document: state.document,
    documentAsWritten: state.document,
    selection: emptySelection(),
    frame: null,
    exportScene: null,
    isGestureInFlight: false,
    isEditingInPlace: false,
    isQuestionAsked: false,
    isDeliveringNotices: false,
    historyLimits: HISTORY_LIMITS,
    settingsLimits: SETTINGS_LIMITS,
    readAt: '2026-10-18T08:30:00Z',
    localReadAt: '2026-10-18T09:00:00',
  })
  return {
    changeWatchers: CHANGE_WATCHERS,
    source: { readSnapshot },
    holder: {
      read: () => ({ document: state.document, history: state.history }),
      replace: (next) => {
        state.document = next.document
        state.history = next.history
      },
    },
    audience: {
      deliver: (document, isScheduleDataUpdated) => notifyChangeWatchers(CHANGE_WATCHERS, { document, isScheduleDataUpdated }),
    },
    rasterizer: undefined,
    takeInDocument: undefined,
    shownTasks: undefined,
    readNewTaskGroupId: () => crypto.randomUUID(),
    appShell: undefined,
    ...(pageFitWrites === undefined ? {} : { pageFitWrites }),
    writerName: AI,
    schemaVersion: '2026-01-01T00:00:00Z',
  }
}

const FIRST_TASK = (state: State): Loose => (state.document.scheduleData.tasks as unknown as readonly Loose[])[0] as Loose
const FIRST_GROUP_ID = (state: State): string => (state.document.scheduleData.taskGroups?.[0] as unknown as Loose)['id'] as string
const settingsOf = (state: State): Loose => state.document.documentSettings as unknown as Loose

const FIT_ON_PAGE = { type: 'zoomToFit' } as unknown as DocumentCommand
const renameFirst = (state: State, name: string): DocumentCommand =>
  ({ type: 'editTask', taskUid: FIRST_TASK(state)['uid'], set: { name } }) as unknown as DocumentCommand

const DAY_WIDTH_AT_ZOOM_ONE = dayWidthPxOf({})
// Why: a depth other than the startup template's stored 4 (TP-9), so the write is seen to land.
const PAGE_FIT_DEPTH = 2
const fitCommandsOf = (
  state: State,
  over: { readonly dayWidthPx?: number; readonly ratio?: number } = {},
): readonly DocumentCommand[] =>
  [
    {
      type: 'editDocumentSettings',
      set: {
        dayWidthPx: over.dayWidthPx ?? 2.5 * DAY_WIDTH_AT_ZOOM_ONE,
        scrollPosition: {
          type: 'fixed',
          leftEdgeDay: '2026-03-02',
          leftEdgeDayOffsetPercent: 25,
          topEdgeTaskGroupId: FIRST_GROUP_ID(state),
          topEdgeTaskGroupOffsetPercent: 75,
        },
      },
    },
    { type: 'editVerticalZoom', set: { verticalZoom: { ratio: over.ratio ?? 1, automaticallyShownDepth: PAGE_FIT_DEPTH } } },
  ] as unknown as readonly DocumentCommand[]

const applied = (_state: State, api: ReturnType<typeof agentApiMembers>, commands: readonly DocumentCommand[]): WriteOutcome =>
  api.applyCommands({ expectedStamp: api.readStamp(), commands })

const FIT_KEYS = ['dayWidthPx', 'verticalZoom', 'scrollPosition']
const fitValuesOf = (state: State): Loose => Object.fromEntries(FIT_KEYS.map((key) => [key, settingsOf(state)[key]]))
const scrollOf = (state: State): Loose => settingsOf(state)['scrollPosition'] as Loose
const ratioOf = (state: State): unknown => (settingsOf(state)['verticalZoom'] as Loose | undefined)?.['ratio']

describe('AM-7 applyCommands replaces CM-102 with the page own CM-111 write', () => {
  it('accepts the batch and the document settings hold the values the page chose', () => {
    const state = startingState()
    const chosen = fitCommandsOf(state)
    const api = agentApiMembers(wiringFor(state, () => chosen))

    const outcome = applied(state, api, [FIT_ON_PAGE])

    expect(outcome.isAccepted).toBe(true)
    expect(fitValuesOf(state)).toEqual({
      dayWidthPx: 2.5 * DAY_WIDTH_AT_ZOOM_ONE,
      verticalZoom: { ratio: 1, automaticallyShownDepth: PAGE_FIT_DEPTH },
      scrollPosition: {
        type: 'fixed',
        leftEdgeDay: '2026-03-02',
        leftEdgeDayOffsetPercent: 25,
        topEdgeTaskGroupId: FIRST_GROUP_ID(state),
        topEdgeTaskGroupOffsetPercent: 75,
      },
    })
  })

  it('clamps the zoom of the page count to the limits', () => {
    const state = startingState()
    const api = agentApiMembers(
      wiringFor(state, () => fitCommandsOf(state, { dayWidthPx: 1000 * DAY_WIDTH_AT_ZOOM_ONE, ratio: 0.001 })),
    )

    expect(applied(state, api, [FIT_ON_PAGE]).isAccepted).toBe(true)

    expect(settingsOf(state)['dayWidthPx']).toBe(SETTINGS_BOUNDS['dayWidthPx']?.max)
    expect(ratioOf(state)).toBe(SETTINGS_BOUNDS['verticalZoom.ratio']?.min)
  })

  it('keeps the other command of the batch and replaces only the fit', () => {
    const state = startingState()
    const api = agentApiMembers(wiringFor(state, () => fitCommandsOf(state)))

    const outcome = applied(state, api, [renameFirst(state, 'renamed with the fit'), FIT_ON_PAGE])

    expect(outcome.isAccepted).toBe(true)
    expect(FIRST_TASK(state)['name']).toBe('renamed with the fit')
    expect(settingsOf(state)['dayWidthPx']).toBe(2.5 * DAY_WIDTH_AT_ZOOM_ONE)
    expect(scrollOf(state)['leftEdgeDayOffsetPercent']).toBe(25)
  })

  it.each([
    ['absent', undefined],
    ['returning null', () => null],
  ])('with pageFitWrites %s the batch is refused as a value and the document is unchanged', (_label, pageFitWrites) => {
    const state = startingState()
    const api = agentApiMembers(wiringFor(state, pageFitWrites))
    const held = state.document
    const heldHistory = state.history

    const outcome = applied(state, api, [renameFirst(state, 'must not land'), FIT_ON_PAGE])

    expect(outcome.isAccepted).toBe(false)
    expect(state.document).toBe(held)
    expect(state.history).toBe(heldHistory)
    expect(FIRST_TASK(state)['name']).not.toBe('must not land')
  })

  // Spec: UN-8
  it('a batch of only CM-102 stacks no undo step, since CM-111 and CM-120 are view-only', () => {
    const state = startingState()
    const api = agentApiMembers(wiringFor(state, () => fitCommandsOf(state)))
    const before = stepCount(state.history)

    expect(applied(state, api, [FIT_ON_PAGE]).isAccepted).toBe(true)

    expect(stepCount(state.history)).toBe(before)
  })
})

// Spec: FR-055, IC-10, FR-031
const ENV: ScreenEnvironment = { width: 1000, height: 700, appHeaderHeight: 56, scrollbarThickness: 8, propertiesPanelWidthPx: 0 }

function inputContextOf(document: Document): InputContext {
  const settings = document.documentSettings ?? {}
  const regions = regionsFromScreen(ENV, settings, 0)
  const layout = layoutFromSchedule(document.scheduleData, settings, regions)
  return {
    document,
    layout,
    geometry: geometryFromLayout(document.scheduleData, settings, layout, regions, emptySelection(), null),
    regions,
    screen: emptyScreenSession.screen,
    selection: emptySelection(),
    zoomStep: 3,
    zoomMin: NOT_STORED_ZOOM_BOUNDS['S-97'],
    zoomMax: NOT_STORED_ZOOM_BOUNDS['S-98'],
    pressed: null,
    isTextEntryUnsettled: false,
    isSurfaceStanding: false,
    dualCursorFollowing: null,
    today: '2026-03-01T00:00:00',
    instantNow: '2026-03-01T00:00:00Z',
    newTaskGroupId: 'task-group-minted-outside',
    newCommentBoxId: 'comment-box-minted-outside',
    newHighlightBoxId: 'highlight-box-minted-outside',
  }
}

describe('the published entry fitWrites counts the fit the page hands to the Agent API', () => {
  it('its first write group is one editDocumentSettings command and one editVerticalZoom command, in that order', () => {
    const groups = fitWrites(inputContextOf(startDocument()))

    expect(groups.length).toBeGreaterThanOrEqual(1)
    expect(groups[0]?.map((command) => command.type)).toEqual(['editDocumentSettings', 'editVerticalZoom'])
    const settings = (groups[0]?.[0] as unknown as Loose)['set'] as Loose
    expect(Object.keys(settings)).not.toContain('verticalZoom')
  })

  it('its first group, handed over as pageFitWrites, lands as the document settings', () => {
    const state = startingState()
    const first = fitWrites(inputContextOf(state.document))[0] as readonly DocumentCommand[]
    const api = agentApiMembers(wiringFor(state, () => first))

    expect(applied(state, api, [FIT_ON_PAGE]).isAccepted).toBe(true)

    const written = (first[0] as unknown as Loose)['set'] as Loose
    const writtenZoom = ((first[1] as unknown as Loose)['set'] as Loose)['verticalZoom'] as Loose
    const clamp = (value: number): number => Math.max(SETTINGS_LIMITS.zoomMin, Math.min(SETTINGS_LIMITS.zoomMax, value))
    expect(settingsOf(state)['dayWidthPx']).toBe(clamp((written['dayWidthPx'] as number) / DAY_WIDTH_AT_ZOOM_ONE) * DAY_WIDTH_AT_ZOOM_ONE)
    expect(ratioOf(state)).toBe(writtenZoom['ratio'])
    expect(scrollOf(state)['leftEdgeDay']).toBe((written['scrollPosition'] as Loose)['leftEdgeDay'])
  })
})
