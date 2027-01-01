// File: cr-974-the-schema-finds-a-file-that-grs-cannot-open.contract.test: CR-974 contract: the published GRS JSON schema refuses a file without calendars, without taskGroups or with a task that has neither fill nor stroke; GRS refuses the same files by IV-7, IV-20 and IV-9; and a file that GRS writes fits the schema.

import { Ajv2020 } from 'ajv/dist/2020.js'
import { join } from 'node:path'

import { describe, expect, it } from 'vitest'

import { jsonFromDocument } from '../../src/adapter/document-codec/document-codec'
import { SETTINGS_CONSTANTS } from '../../src/entity/document-model/document-settings/document-settings'
import { readRepoFile } from '../spec-files'
import { mspdiText } from '../unit/cr-646-stage'
import { OPEN_CHOOSER, UTF8, here, keyOfRow, shellStage, type ShellStage } from './cr-610-file-flow-stage'

type Loose = Record<string, any>

const SCHEMA = JSON.parse(readRepoFile(join(process.cwd(), 'docs', 'spec', '_source', 'grs-document.schema.json'), 'utf8')) as Loose
const fitsSchema = new Ajv2020({ allErrors: true, strict: false, logger: false, validateFormats: false }).compile(SCHEMA)

/** @purity pure */
function planWith(change: (draft: Loose) => void): Loose {
  const draft = JSON.parse(jsonFromDocument(here())) as Loose
  change(draft)
  return draft
}

/** @purity pure */
function firstTaskStyleOf(draft: Loose): Loose {
  return draft['scheduleData']['tasks'][0]['grs']['style'] as Loose
}

const PAINT = { color: { type: 'theme' } }

const LACKING: readonly { readonly lacks: string; readonly row: string; readonly at: string; readonly plan: Loose }[] = [
  { lacks: 'calendars', row: 'IV-7', at: '/scheduleData', plan: planWith((draft) => delete draft['scheduleData']['calendars']) },
  { lacks: 'taskGroups', row: 'IV-20', at: '/scheduleData', plan: planWith((draft) => delete draft['scheduleData']['taskGroups']) },
  {
    lacks: 'fill and stroke of a task',
    row: 'IV-9',
    at: '/scheduleData/tasks/0/grs/style',
    plan: planWith((draft) => {
      delete firstTaskStyleOf(draft)['fill']
      delete firstTaskStyleOf(draft)['stroke']
    }),
  },
]

/** @purity pure */
function raisedReasons(built: ShellStage): readonly string[] {
  return built.last().notifications.flatMap((one) => one.raisedNotifications.map((two) => two.reason))
}

describe('Scenario: SCN-740 the schema finds a GRS JSON file without calendars, task groups or paint (CR-974)', () => {
  // Spec: SCN-740, FR-024
  it('passes plan.json', () => {
    expect(fitsSchema(planWith(() => undefined)), JSON.stringify(fitsSchema.errors)).toBe(true)
  })

  // Spec: SCN-740, FR-024, AT-181, AT-197, AT-102
  it.each(LACKING)('refuses the file that lacks $lacks', ({ at, plan }) => {
    expect(fitsSchema(plan)).toBe(false)
    expect([...new Set(fitsSchema.errors?.map((one) => one.instancePath))]).toEqual([at])
  })

  // Spec: SCN-740, AT-102, AT-103
  it.each([
    ['fill', { fill: PAINT }],
    ['stroke', { stroke: { ...PAINT, widthPx: 1 } }],
  ])('passes a task that has %s alone', (_name, held) => {
    const plan = planWith((draft) => {
      const { fill: _fill, stroke: _stroke, ...shape } = firstTaskStyleOf(draft)
      draft['scheduleData']['tasks'][0]['grs']['style'] = { ...shape, ...held }
    })
    expect(fitsSchema(plan), JSON.stringify(fitsSchema.errors)).toBe(true)
  })
})

describe('Scenario: SCN-741 GRS refuses the same files and names what each file lacks (CR-974)', () => {
  // Spec: SCN-741, IMPS-1317, IV-7, IV-20, IV-9
  it.each(LACKING)('a file that lacks $lacks is refused by $row, not by RS-25, and the open document stays', async ({ row, plan }) => {
    const built = await shellStage()
    const before = built.loop.document()
    await built.open(built.file('plan.json', UTF8.encode(JSON.stringify(plan))))
    expect(raisedReasons(built)).toContain(row)
    expect(raisedReasons(built)).not.toContain('RS-25')
    expect(built.last().openModal, 'no Open As Dialog').toBeNull()
    expect(built.loop.document()).toBe(before)
  })
})

describe('Scenario: SCN-742 a GRS JSON file that GRS writes fits the schema (CR-974)', () => {
  // Spec: SCN-742, FR-095, FR-024
  it('the empty document started afresh', async () => {
    const built = await shellStage()
    await built.key(keyOfRow('SK-25'))
    expect(built.loop.document().scheduleData.tasks, 'premise: the document started afresh').toBeUndefined()
    expect(fitsSchema(JSON.parse(jsonFromDocument(built.loop.document()))), JSON.stringify(fitsSchema.errors)).toBe(true)
  })

  // Spec: SCN-742, IMPS-2001, FR-024
  it('the document opened from an MSPDI file without tasks', async () => {
    const built = await shellStage()
    await built.open(built.file('empty.xml', UTF8.encode(mspdiText({ tasks: '' }))))
    await built.press(OPEN_CHOOSER(), 'IC-71')
    if (built.last().confirmation !== null) await built.answer('proceed')
    expect(built.loop.document().scheduleData.tasks ?? [], 'premise: the MSPDI file opened').toHaveLength(0)
    expect(fitsSchema(JSON.parse(jsonFromDocument(built.loop.document()))), JSON.stringify(fitsSchema.errors)).toBe(true)
  })
})

describe('the depth limit the schema tells is the depth limit GRS keeps (CR-974)', () => {
  // Spec: S-125, AT-197, AT-52, IV-5
  it('the descriptions of taskGroups and parentTaskGroupId name maxGroupDepth', () => {
    const limit = SETTINGS_CONSTANTS.maxGroupDepth
    const groups = SCHEMA['properties']['scheduleData']['properties']['taskGroups']['description'] as string
    expect(groups).toContain(`nest to depth ${limit} at most`)
    expect(groups).toContain(`deeper than depth ${limit}.`)
    expect(SCHEMA['$defs']['TaskGroup']['properties']['parentTaskGroupId']['description']).toContain(`The depth limit is ${limit}.`)
  })
})

describe('the rule of a whole file is told by the document schema alone (CR-974)', () => {
  // Spec: IMPS-1368, AT-102, CM-106
  it('the fill of TaskStyle asks for a fill or a stroke, and the fill of editTaskStyle does not', () => {
    const commands = JSON.parse(readRepoFile(join(process.cwd(), 'docs', 'spec', '_source', 'grs-commands.schema.json'), 'utf8')) as Loose
    const ofFile = SCHEMA['$defs']['TaskStyle']['properties']['fill']['description'] as string
    const ofCommand = commands['$defs']['editTaskStyle']['properties']['set']['properties']['fill']['description'] as string
    expect(ofFile.startsWith(`${ofCommand} Write fill, stroke or both: `), ofFile).toBe(true)
    expect(ofCommand).toMatch(/No key means no fill\.$/)
  })
})
