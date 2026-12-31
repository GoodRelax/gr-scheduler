// File: MSPDI export: Verifies assignment work, carried rows, costs and previous plans.

import { describe, expect, it } from 'vitest'
import { mspdiFromDocument } from '../../src/adapter/document-codec/document-codec'
import {
  april,
  asDocument,
  elementTexts,
  taskElementOf,
  taskRow,
  type DocumentParts,
} from '../unit/cr-646-stage'

const LAST_SAVED = april(1)
const MONDAY_START = april(6, '08:00:00')
const MONDAY_FINISH = april(6, '17:00:00')
const TUESDAY_START = april(7, '08:00:00')
const TUESDAY_FINISH = april(7, '17:00:00')
const FRIDAY_FINISH = april(10, '17:00:00')
const COSTS = [
  'Cost', 'ActualCost', 'RemainingCost', 'OvertimeCost', 'ActualOvertimeCost', 'RemainingOvertimeCost',
]
const COST_VARIANCES = ['ACWP', 'BCWS', 'BCWP', 'CV', 'SV', 'CostVariance', 'BudgetCost', 'VAC']
const RATES = ['FixedCost', 'FixedCostAccrual', 'StandardRate', 'OvertimeRate', 'CostPerUse']
const WORK = [
  'Work', 'RegularWork', 'OvertimeWork', 'ActualWork', 'ActualOvertimeWork',
  'ActualWorkProtected', 'ActualOvertimeWorkProtected', 'RemainingWork', 'RemainingOvertimeWork',
  'WorkVariance', 'BudgetWork',
]
const ORIGINAL_WORK = { Work: 'PT900H', ActualWork: 'PT800H', RemainingWork: 'PT100H' }
const TIMEPHASED = { TimephasedData: [{ Type: '1', Value: 'discarded' }] }
const RESOURCES = [{ uid: 11, name: 'Ada' }, { uid: 12, name: 'Ben' }]
const SUMMARY = {
  UID: '0',
  ID: '0',
  OutlineLevel: '0',
  Name: 'Original summary',
  Start: MONDAY_START,
  Finish: MONDAY_FINISH,
  Contact: 'Original contact',
}

/** @purity pure */
function xmlOf(parts: DocumentParts): string {
  return mspdiFromDocument(asDocument(parts), LAST_SAVED).text
}

/** @purity pure */
function originalsOf(names: readonly string[]): Record<string, string> {
  return Object.fromEntries(names.map((name) => [name, '789']))
}

/** @purity pure */
function summaryXmlOf(
  columns: Record<string, unknown> = {},
  assignments: readonly Record<string, unknown>[] = [],
): string {
  return xmlOf({
    tasks: [taskRow(1)],
    scheduleData: {
      sourceFormat: 'mspdi12',
      resources: RESOURCES,
      passthroughTasks: [{ mspdiElement: { ...SUMMARY, ...columns } }],
      passthroughAssignments: assignments.map((mspdiElement) => ({ mspdiElement })),
    },
  })
}

/** @purity pure */
function rowXmlOf(original: Record<string, unknown>): string {
  const passthrough = { ...original, Baseline: [{ Number: '2', Start: TUESDAY_START, ...original }] }
  return xmlOf({
    tasks: [taskRow(1, { grs: { passthrough } })],
    scheduleData: {
      sourceFormat: 'mspdi15',
      resources: [{ uid: 11, name: 'Ada', grs: { passthrough } }],
      assignments: [{ uid: 21, taskUid: 1, resourceUid: 11, grs: { passthrough } }],
      passthroughResources: [{ mspdiElement: { UID: '0', Name: 'Carried resource', ...passthrough } }],
    },
  })
}

/** @purity non-pure */
function expectAbsent(xml: string, names: readonly string[]): void {
  for (const name of names) expect(xml).not.toContain(`<${name}>`)
}

/** @purity pure */
function assignmentElements(xml: string): string[] {
  return [...xml.matchAll(/<Assignment>([\s\S]*?)<\/Assignment>/g)].map((match) => match[1] ?? '')
}

/** @purity pure */
function baselineElements(xml: string): string[] {
  return [...xml.matchAll(/<Baseline>([\s\S]*?)<\/Baseline>/g)].map((match) => match[1] ?? '')
}

// Spec: EX-5, EX-35, EX-37, EX-38, EX-39, EX-40, EX-42, EX-50, EX-52, MR-4
describe('MSPDI project summary and empty rows', () => {
  it('S-1 should remove costs while preserving the original summary dates and name', () => {
    const xml = summaryXmlOf(originalsOf([...COSTS, ...COST_VARIANCES, ...RATES]))
    const summary = taskElementOf(xml, 0)
    expectAbsent(summary, [...COSTS, ...COST_VARIANCES, ...RATES])
    expect(elementTexts(summary, 'Name')).toEqual(['Original summary'])
    expect(elementTexts(summary, 'Start')).toEqual([MONDAY_START])
    expect(elementTexts(summary, 'Finish')).toEqual([MONDAY_FINISH])
    expect(xml.indexOf('<UID>0</UID>')).toBeLessThan(xml.indexOf('<Name>T1</Name>'))
  })

  it('S-2 should remove all original work and timephased values from the summary', () => {
    const summary = taskElementOf(summaryXmlOf({
      ...originalsOf(WORK),
      ...TIMEPHASED,
      Baseline: [{ Number: '1', ...ORIGINAL_WORK, ...TIMEPHASED }],
    }), 0)
    expectAbsent(summary, [...WORK, 'TimephasedData'])
    expect(elementTexts(summary, 'Number')).toEqual(['1'])
  })

  it('S-3 should export no work or costs from assignments to the summary', () => {
    const xml = summaryXmlOf({}, [{
      UID: '91', TaskUID: '0', ResourceUID: '11', ...ORIGINAL_WORK, ...originalsOf(COSTS), ...TIMEPHASED,
    }])
    expectAbsent(xml, [...WORK, ...COSTS, 'TimephasedData'])
    expect(assignmentElements(xml)).toEqual([])
    expect(elementTexts(taskElementOf(xml, 0), 'Contact')).toEqual(['Ada'])
  })

  it('S-4 should replace summary assignments with ordered names and otherwise retain Contact', () => {
    const xml = summaryXmlOf({}, [
      { UID: '92', TaskUID: '0', ResourceUID: '12' },
      { UID: '91', TaskUID: '0', ResourceUID: '11' },
    ])
    expect(assignmentElements(xml)).toEqual([])
    expect(elementTexts(taskElementOf(xml, 0), 'Contact')).toEqual(['Ben, Ada'])
    expect(elementTexts(taskElementOf(summaryXmlOf(), 0), 'Contact')).toEqual(['Original contact'])
    const longName = 'x'.repeat(248) + '\u{1F600}'.repeat(8)
    const longXml = xmlOf({
      tasks: [taskRow(1)],
      scheduleData: {
        resources: [{ uid: 11, name: longName }],
        passthroughTasks: [{ mspdiElement: SUMMARY }],
        passthroughAssignments: [{ mspdiElement: { UID: '91', TaskUID: '0', ResourceUID: '11' } }],
      },
    })
    expect(elementTexts(taskElementOf(longXml, 0), 'Contact')).toEqual(['x'.repeat(248) + '\u{1F600}'.repeat(7)])
  })

  // Spec: EX-5, EX-50, IMPS-2228
  it('S-4b should name a resource whose name over the column limit stays in passthrough, cut to 255 code points', () => {
    const overLimit = 'y'.repeat(513)
    const xml = xmlOf({
      tasks: [taskRow(1)],
      scheduleData: {
        resources: [{ uid: 11, grs: { passthrough: { Name: overLimit } } }],
        passthroughTasks: [{ mspdiElement: SUMMARY }],
        passthroughAssignments: [{ mspdiElement: { UID: '91', TaskUID: '0', ResourceUID: '11' } }],
      },
    })
    expect(assignmentElements(xml)).toEqual([])
    expect(elementTexts(taskElementOf(xml, 0), 'Contact')).toEqual(['y'.repeat(255)])
  })

  // Spec: EX-5, EX-50
  it('EX-5 should omit generated contacts without names and retain an unassigned summary contact', () => {
    const xml = xmlOf({
      tasks: [taskRow(1, { grs: { passthrough: { Contact: 'Former assignee' } } }), taskRow(2, { parentTaskUid: 1 })],
      scheduleData: {
        resources: [{ uid: 11 }, { uid: 12, name: '' }],
        assignments: [
          { uid: 21, taskUid: 1, resourceUid: 11 },
          { uid: 22, taskUid: 1, resourceUid: 12 },
        ],
        passthroughTasks: [{ mspdiElement: SUMMARY }],
        passthroughAssignments: [
          { mspdiElement: { UID: '91', TaskUID: '0', ResourceUID: '99' } },
          { mspdiElement: { UID: '92', TaskUID: '0', ResourceUID: '12' } },
        ],
      },
    })
    expect(taskElementOf(xml, 0)).not.toMatch(/<Contact\b/)
    expect(taskElementOf(xml, 1)).not.toMatch(/<Contact\b/)
    const unassigned = xmlOf({
      tasks: [taskRow(1, { grs: { passthrough: { Contact: 'Carried contact' } } }), taskRow(2, { parentTaskUid: 1 })],
    })
    expect(elementTexts(taskElementOf(unassigned, 1), 'Contact')).toEqual(['Carried contact'])
    expect(elementTexts(taskElementOf(summaryXmlOf(), 0), 'Contact')).toEqual(['Original contact'])
    expect(taskElementOf(summaryXmlOf({ Contact: '' }), 0)).not.toMatch(/<Contact\b/)
    const mixed = summaryXmlOf({}, [
      { UID: '91', TaskUID: '0', ResourceUID: '99' },
      { UID: '92', TaskUID: '0', ResourceUID: '11' },
    ])
    expect(elementTexts(taskElementOf(mixed, 0), 'Contact')).toEqual(['Ada'])
  })

  it('S-5 should preserve an empty row between the same two tasks', () => {
    const xml = xmlOf({
      tasks: [taskRow(1), taskRow(2)],
      scheduleData: {
        passthroughTasks: [{
          precedingTaskUid: 1,
          mspdiElement: { UID: '77', ID: '42', IsNull: '1', Name: 'Spacer' },
        }],
      },
    })
    const empty = taskElementOf(xml, 77)
    expect(elementTexts(empty, 'ID')).toEqual(['42'])
    expect(elementTexts(empty, 'IsNull')).toEqual(['1'])
    expect(elementTexts(empty, 'Name')).toEqual(['Spacer'])
    expectAbsent(empty, ['Start', 'Finish', 'CalendarUID', 'IgnoreResourceCalendar', 'Duration', 'PercentComplete'])
    expect(xml.indexOf('<Name>T1</Name>')).toBeLessThan(xml.indexOf('<Name>Spacer</Name>'))
    expect(xml.indexOf('<Name>Spacer</Name>')).toBeLessThan(xml.indexOf('<Name>T2</Name>'))
    expect(xml).not.toContain('<UID>0</UID>')
  })
})

// Spec: EX-3, EX-14, EX-34, EX-35, EX-37, EX-38, EX-39, EX-40, EX-41, EX-42, EX-43, EX-50, EX-51, EX-52, IMPS-878
describe('MSPDI current assignments and passthrough exclusions', () => {
  it('W-1 should omit all six cost amounts on tasks, resources, assignments and baselines', () => {
    const xml = rowXmlOf(originalsOf(COSTS))
    expectAbsent(xml, COSTS)
    expect(assignmentElements(xml)).toHaveLength(1)
    expect(elementTexts(xml, 'Number')).toEqual(['2', '2', '2', '2'])
  })

  // Spec: IMPS-878, EX-3, EX-52
  it('IMPS-878 should retain work and cost children under extension baseline paths', () => {
    const extension = {
      Baseline: {
        Work: 'PT9H',
        Cost: '123',
        TimephasedData: [{ Type: '1', Value: 'extension value' }],
      },
    }
    const passthrough = {
      Partner: extension,
      Baseline: [{ Number: '2', Work: 'PT8H', Cost: '456', ...TIMEPHASED }],
    }
    const xml = xmlOf({
      tasks: [taskRow(1, { grs: { passthrough } })],
      scheduleData: {
        resources: [{ uid: 11, name: 'Ada', grs: { passthrough } }],
        assignments: [{ uid: 21, taskUid: 1, resourceUid: 11, grs: { passthrough } }],
      },
    })
    const extensions = xml.match(/<Partner>[\s\S]*?<\/Partner>/g) ?? []
    expect(extensions).toHaveLength(3)
    for (const partner of extensions) {
      expect(elementTexts(partner, 'Work')).toEqual(['PT9H'])
      expect(elementTexts(partner, 'Cost')).toEqual(['123'])
      expect(elementTexts(partner, 'Value')).toEqual(['extension value'])
    }
    expect(xml).not.toContain('PT8H')
    expect(xml).not.toContain('>456<')
    expect(xml).not.toContain('discarded')
  })

  // Spec: EX-10, EX-51, EX-52
  it('EX-51 should keep an unknown baseline child beside its preceding sibling while removing work and costs', () => {
    const baseline = {
      Number: '2',
      Partner: { Code: 'kept' },
      Start: TUESDAY_START,
      Finish: TUESDAY_FINISH,
      Work: 'PT8H',
      Cost: '456',
      ...TIMEPHASED,
    }
    const xml = xmlOf({
      tasks: [taskRow(1, { grs: { passthrough: { Baseline: [baseline] } } })],
    })
    const baselines = baselineElements(taskElementOf(xml, 1))
    expect(baselines).toHaveLength(1)
    const carried = baselines[0] ?? ''
    expect(carried).toMatch(/<Number>2<\/Number>\s*<Partner>\s*<Code>kept<\/Code>\s*<\/Partner>\s*<Start>/)
    expect(elementTexts(carried, 'Start')).toEqual([TUESDAY_START])
    expect(elementTexts(carried, 'Finish')).toEqual([TUESDAY_FINISH])
    expectAbsent(carried, ['Work', 'Cost', 'TimephasedData'])
  })

  it('W-2 should omit earned value, variances and budgets while replacing baseline zero by UID', () => {
    expectAbsent(rowXmlOf(originalsOf(COST_VARIANCES)), COST_VARIANCES)
    const carried = [
      { Number: '0', Start: MONDAY_START, Finish: MONDAY_FINISH, Notes: 'old zero' },
      { Number: '00', Notes: 'duplicate zero' },
      { Start: FRIDAY_FINISH, Notes: 'missing number' },
      { Number: '2', Start: MONDAY_START, Finish: MONDAY_FINISH, Notes: 'other plan', ...originalsOf(COST_VARIANCES) },
    ]
    const document = asDocument({
      tasks: [
        taskRow(1, { grs: { passthrough: { Baseline: carried } } }),
        taskRow(2, { grs: { passthrough: { Baseline: carried } } }),
        taskRow(3),
      ],
      scheduleData: {
        baselineTasks: [
          { uid: 3, start: '2026-04-06', finish: '2026-04-06', milestone: true },
          { uid: 1, start: TUESDAY_START, finish: TUESDAY_FINISH },
          { uid: 99, start: MONDAY_START, finish: FRIDAY_FINISH },
        ],
      },
    })
    const before = structuredClone(document)
    const xml = mspdiFromDocument(document, LAST_SAVED).text
    const first = baselineElements(taskElementOf(xml, 1))
    expect(first).toHaveLength(2)
    expect(elementTexts(first[0] ?? '', 'Number')).toEqual(['0'])
    expect(elementTexts(first[0] ?? '', 'Start')).toEqual([TUESDAY_START])
    expect(elementTexts(first[0] ?? '', 'Finish')).toEqual([TUESDAY_FINISH])
    expect(elementTexts(first[1] ?? '', 'Number')).toEqual(['2'])
    expect(elementTexts(first[1] ?? '', 'Notes')).toEqual(['other plan'])
    expect(elementTexts(taskElementOf(xml, 2), 'Number')).toEqual(['2'])
    const milestone = baselineElements(taskElementOf(xml, 3))
    expect(milestone).toHaveLength(1)
    expect(elementTexts(milestone[0] ?? '', 'Start')).toEqual([MONDAY_FINISH])
    expect(elementTexts(milestone[0] ?? '', 'Finish')).toEqual([MONDAY_FINISH])
    expect(xml).not.toMatch(/old zero|duplicate zero|missing number/)
    expectAbsent(xml, COST_VARIANCES)
    expect(document).toEqual(before)
  })

  it('W-3 should omit fixed charges, rate tables and custom cost values while retaining other fields', () => {
    expectAbsent(rowXmlOf({
      ...originalsOf(RATES),
      Rates: { Rate: [{ StandardRate: '123', CostPerUse: '45' }] },
    }), [...RATES, 'Rates'])
    const passthrough = {
      ExtendedAttribute: [
        { FieldID: '101', Value: 'private cost' },
        { FieldID: '102', Value: 'kept text' },
      ],
    }
    const xml = xmlOf({
      project: {
        grs: {
          passthrough: {
            ExtendedAttributes: {
              ExtendedAttribute: [
                { FieldID: '101', CFType: '0', Alias: 'Cost field', ValueList: { Value: [{ Value: 'cost option' }] } },
                { FieldID: '102', CFType: '7', Alias: 'Text field', ValueList: { Value: [{ Value: 'text option' }] } },
              ],
            },
          },
        },
      },
      tasks: [taskRow(1, { grs: { passthrough } })],
      scheduleData: {
        resources: [{ uid: 11, name: 'Ada', grs: { passthrough } }],
        assignments: [{ uid: 21, taskUid: 1, resourceUid: 11, grs: { passthrough } }],
      },
    })
    expect(xml).not.toContain('private cost')
    expect(xml).not.toContain('cost option')
    expect(xml).toContain('Cost field')
    expect(xml).toContain('text option')
    expect(xml.match(/kept text/g)).toHaveLength(3)
  })

  // Spec: EX-52
  it('EX-52 should match exact FieldID text and remove cost value lists even without a usable ID', () => {
    const costOptions = { Value: [{ Value: 'cost option' }] }
    const definitions = [
      { FieldID: 'cost-code', CFType: '0', ValueList: costOptions },
      { FieldID: '007', CFType: '0', ValueList: costOptions },
      { FieldID: '7', CFType: '7', ValueList: { Value: [{ Value: 'text option' }] } },
      { CFType: '0', Alias: 'Missing ID', ValueList: costOptions },
      { FieldID: '', CFType: '0', Alias: 'Empty ID', ValueList: costOptions },
    ]
    const passthrough = {
      ExtendedAttribute: [
        { FieldID: 'cost-code', Value: 'named cost' },
        { FieldID: '007', Value: 'padded cost' },
        { FieldID: '7', Value: 'kept text' },
      ],
    }
    const xml = xmlOf({
      project: { grs: { passthrough: { ExtendedAttributes: { ExtendedAttribute: definitions } } } },
      tasks: [taskRow(1, { grs: { passthrough } })],
      scheduleData: {
        resources: [{ uid: 11, name: 'Ada', grs: { passthrough } }],
        assignments: [{ uid: 21, taskUid: 1, resourceUid: 11, grs: { passthrough } }],
      },
    })
    expect(xml).not.toMatch(/named cost|padded cost|cost option/)
    expect(xml.match(/kept text/g)).toHaveLength(3)
    expect(xml).toContain('text option')
    expect(xml).toContain('Missing ID')
    expect(xml).toContain('Empty ID')
    const withoutIds = xmlOf({
      project: {
        grs: {
          passthrough: {
            ExtendedAttributes: {
              ExtendedAttribute: [{ CFType: '0', Alias: 'Cost without ID', ValueList: costOptions }],
            },
          },
        },
      },
    })
    expect(withoutIds).toContain('Cost without ID')
    expect(withoutIds).not.toContain('<ValueList>')
  })

  it('W-4 should suppress original work, protected amounts and alternative task percentages', () => {
    const xml = rowXmlOf(originalsOf(WORK))
    expectAbsent(xml, WORK.filter((name) => !['Work', 'ActualWork', 'RemainingWork'].includes(name)))
    expectAbsent(taskElementOf(xml, 1), WORK)
    expect(xml).not.toContain('>789<')
    expect(elementTexts(xml, 'Work')).toEqual(['PT40H0M0S'])
    expect(elementTexts(xml, 'ActualWork')).toEqual(['PT0H0M0S'])
    expect(elementTexts(xml, 'RemainingWork')).toEqual(['PT40H0M0S'])
    const task = taskElementOf(xmlOf({
      tasks: [taskRow(1, {
        grs: { passthrough: { PercentWorkComplete: '44', PhysicalPercentComplete: '55' } },
      })],
    }), 1)
    expectAbsent(task, ['PercentWorkComplete', 'PhysicalPercentComplete'])
  })

  it('W-5 should recompute units, dates and work for each current leaf assignee in order', () => {
    const passthrough = {
      Units: '0.8',
      Start: MONDAY_START,
      Finish: MONDAY_FINISH,
      ActualStart: MONDAY_START,
      ActualFinish: MONDAY_FINISH,
      Stop: MONDAY_FINISH,
      Resume: MONDAY_FINISH,
      ResumeValid: '1',
      PercentWorkComplete: '99',
      Notes: 'kept assignment',
      ...ORIGINAL_WORK,
    }
    const resources = [...RESOURCES, { uid: 13, name: 'Cara' }]
    const assignments = [
      { uid: 21, taskUid: 1, resourceUid: 12, grs: { passthrough } },
      { uid: 22, taskUid: 1, resourceUid: 11, grs: { passthrough } },
      { uid: 23, taskUid: 1, resourceUid: 13, grs: { passthrough } },
    ]
    const xml = xmlOf({
      tasks: [taskRow(1, { actualStart: TUESDAY_START, actualStop: TUESDAY_FINISH })],
      scheduleData: { resources, assignments },
    })
    const rows = assignmentElements(xml)
    expect(rows).toHaveLength(3)
    expect(elementTexts(xml, 'ResourceUID')).toEqual(['12', '11', '13'])
    expect(elementTexts(xml, 'Units')).toEqual(['0.34', '0.33', '0.33'])
    expect(elementTexts(xml, 'ActualWork')).toEqual(['PT2H43M12S', 'PT2H38M24S', 'PT2H38M24S'])
    expect(elementTexts(xml, 'RemainingWork')).toEqual(['PT8H9M36S', 'PT7H55M12S', 'PT7H55M12S'])
    expect(elementTexts(xml, 'Work')).toEqual(['PT10H52M48S', 'PT10H33M36S', 'PT10H33M36S'])
    for (const row of rows) {
      expect(elementTexts(row, 'Start')).toEqual([TUESDAY_START])
      expect(elementTexts(row, 'Finish')).toEqual([FRIDAY_FINISH])
      expect(elementTexts(row, 'ActualStart')).toEqual([TUESDAY_START])
      expect(elementTexts(row, 'Notes')).toEqual(['kept assignment'])
      expectAbsent(row, ['ActualFinish', 'Stop', 'Resume', 'ResumeValid', 'PercentWorkComplete'])
    }
    const finished = xmlOf({
      tasks: [taskRow(1, { actualStart: TUESDAY_START, actualFinish: TUESDAY_FINISH })],
      scheduleData: { resources, assignments: assignments.slice(0, 1) },
    })
    const completed = assignmentElements(finished)[0] ?? ''
    expect(elementTexts(completed, 'ActualFinish')).toEqual([TUESDAY_FINISH])
    expect(elementTexts(completed, 'Finish')).toEqual([TUESDAY_FINISH])
    expect(elementTexts(completed, 'RemainingWork')).toEqual(['PT0H0M0S'])
    const unstarted = xmlOf({
      tasks: [taskRow(1)],
      scheduleData: { resources, assignments: assignments.slice(0, 1) },
    })
    expectAbsent(assignmentElements(unstarted)[0] ?? '', ['ActualStart', 'ActualFinish'])
  })

  it('W-6 should remove every timephased value including those in numbered baselines', () => {
    const xml = rowXmlOf(TIMEPHASED)
    expectAbsent(xml, ['TimephasedData'])
    expect(xml).not.toContain('discarded')
    expect(baselineElements(xml)).toHaveLength(4)
    for (const baseline of baselineElements(xml)) {
      expect(elementTexts(baseline, 'Start')).toEqual([TUESDAY_START])
    }
  })

  it('W-7 should apply the exclusions to summary rows and replace parent assignments with current names', () => {
    const longName = 'x'.repeat(248) + '\u{1F600}'.repeat(8)
    const original = { ...originalsOf([...WORK, ...COSTS, ...COST_VARIANCES, ...RATES]), ...TIMEPHASED }
    const document = asDocument({
      tasks: [
        taskRow(1, { grs: { passthrough: { Contact: 'Old parent', ...original } } }),
        taskRow(2, { parentTaskUid: 1 }),
        taskRow(3, { grs: { passthrough: { Contact: 'Kept contact' } } }),
      ],
      scheduleData: {
        resources: [...RESOURCES, { uid: 13, name: longName }],
        assignments: [
          { uid: 21, taskUid: 1, resourceUid: 12 },
          { uid: 22, taskUid: 2, resourceUid: 11 },
          { uid: 23, taskUid: 1, resourceUid: 13 },
        ],
        passthroughTasks: [{ mspdiElement: { ...SUMMARY, ...original, Baseline: [{ Number: '4', ...original }] } }],
        passthroughAssignments: [{
          mspdiElement: { UID: '91', TaskUID: '0', ResourceUID: '12', ...original },
        }],
      },
    })
    const before = structuredClone(document)
    const xml = mspdiFromDocument(document, LAST_SAVED).text
    const summary = taskElementOf(xml, 0)
    expectAbsent(summary, [...WORK, ...COSTS, ...COST_VARIANCES, ...RATES, 'TimephasedData'])
    expect(elementTexts(summary, 'Contact')).toEqual(['Ben'])
    expect(elementTexts(taskElementOf(xml, 1), 'Contact')).toEqual(['Ben, ' + 'x'.repeat(248) + '\u{1F600}'.repeat(2)])
    expect(elementTexts(taskElementOf(xml, 3), 'Contact')).toEqual(['Kept contact'])
    expect(elementTexts(xml, 'TaskUID')).toEqual(['2'])
    expect(elementTexts(xml, 'ResourceUID')).toEqual(['11'])
    expect(elementTexts(xml, 'Units')).toEqual(['1'])
    expect(elementTexts(xml, 'Work')).toEqual(['PT40H0M0S'])
    expect(document).toEqual(before)
  })
})
