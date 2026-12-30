// File: press-b3-mspdi-and-grs-json-exports.test: Press batch B3 on the shipped build: MSPDI exports and the shape of the GRS JSON export, written through IC-2 on one page.

// Why: every expectation is read from docs/spec (T-024, T-033, T-058, T-059, T-228, T-350, S-119/S-120, the document
// schema); the samples come from sample-schedule/.

import { expect, test, type Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { Ajv2020 } from 'ajv/dist/2020.js'
import {
  APP_URL,
  HOST_STUB,
  VIEWPORT,
  answerConfirmation,
  acceptExportLimitations,
  enableAgentApi,
  openByDrop,
  openThroughIc1,
  press,
  readSample,
  savedFiles,
  settle,
  type GrsDocument,
} from '../../use-case/uc-harness'

const SMALL = 'sample-small-website-renewal.en.xml'
const SCHEMA = JSON.parse(readFileSync(resolve('docs/spec/_source/grs-document.schema.json'), 'utf8')) as object
const CUSTOM_FIELDS = JSON.parse(readFileSync(resolve('docs/spec/_source/mspdi-custom-fields.json'), 'utf8')) as {
  frames: Array<{ name: string; fieldId: number; alias: string }>
}

type Written = { name: string; text: string }

// Spec: IC-2, FR-096, T-024
async function writeOut(page: Page, format: string): Promise<Written> {
  const before = (await savedFiles(page)).length
  await press(page, 'IC-2')
  await page.click('[data-role="Save As Dialog"] [data-format="' + format + '"]')
  if (format === 'IO-1') await acceptExportLimitations(page)
  await expect.poll(async () => (await savedFiles(page)).length, { message: 'the ' + format + ' file is written' }).toBe(before + 1)
  await settle(page)
  return (await savedFiles(page))[before]!
}

// Spec: AM-3
async function readDoc(page: Page): Promise<GrsDocument> {
  return page.evaluate(() => (window as any).grSchedulerAgentApi.readDocument(true))
}

// Spec: AG-2, T-108
async function apply(page: Page, commands: unknown[]): Promise<{ isAccepted: boolean; [key: string]: unknown }> {
  const answer = await page.evaluate((given) => {
    const api = (window as any).grSchedulerAgentApi
    return api.applyCommands({ expectedStamp: api.readStamp(), commands: given })
  }, commands)
  await settle(page)
  return answer
}

// Spec: OP-3, IC-71
async function openMspdi(page: Page, name: string, text: string): Promise<void> {
  await openThroughIc1(page, name, text, 'IC-71')
  await expect.poll(async () => (await readDoc(page)).scheduleData.tasks.length, { message: 'premise: the MSPDI file opened' }).toBeGreaterThan(10)
}

// Spec: SK-25, FR-095
async function newDocument(page: Page): Promise<void> {
  await page.mouse.move(VIEWPORT.width / 2, VIEWPORT.height / 2)
  await page.keyboard.press('n')
  await settle(page)
  if (await page.locator('[data-role="Confirmation Message"] [data-confirmation-answer="proceed"]').count()) await answerConfirmation(page, 'proceed')
  await expect.poll(async () => ((await readDoc(page)).scheduleData.tasks ?? []).length, { message: 'premise: N leaves the empty document' }).toBe(0)
}

const WORK_AND_COST = [
  'Work', 'RegularWork', 'OvertimeWork', 'ActualWork', 'ActualOvertimeWork', 'ActualWorkProtected',
  'ActualOvertimeWorkProtected', 'RemainingWork', 'RemainingOvertimeWork', 'WorkVariance', 'BudgetWork',
  'Cost', 'OvertimeCost', 'ActualCost', 'ActualOvertimeCost', 'RemainingCost', 'RemainingOvertimeCost',
  'FixedCost', 'FixedCostAccrual', 'CostVariance', 'BudgetCost', 'ACWP', 'BCWS', 'BCWP', 'CV', 'SV', 'VAC',
  'StandardRate', 'OvertimeRate', 'CostPerUse', 'Rates', 'TimephasedData',
]

// Spec: NR-7, IMPS-878, T-762, T-764, FR-057
// Why: keyed by parent and element name; the children listed are rebuilt by the export and checked against their rows elsewhere.
const REBUILT_BY_EXPORT: Readonly<Record<string, readonly string[]>> = {
  '>Project': ['FinishDate', 'CalendarUID'],
  'Tasks>Task': [
    'Start', 'Finish', 'Duration', 'ActualStart', 'ActualFinish', 'Stop', 'Resume', 'ResumeValid', 'PercentComplete',
    'ActualDuration', 'RemainingDuration', 'PercentWorkComplete', 'PhysicalPercentComplete', 'CalendarUID',
    'IgnoreResourceCalendar', ...WORK_AND_COST,
  ],
  // Spec: EX-11, EX-12
  'ex11Target>Task': ['ConstraintType', 'ConstraintDate', 'ManualStart', 'ManualFinish', 'ManualDuration', 'FreeSlack', 'TotalSlack', 'StartSlack', 'FinishSlack'],
  // Spec: EX-50
  'parent>Task': ['Contact'],
  'Assignments>Assignment': ['Start', 'Finish', 'ActualStart', 'ActualFinish', 'Stop', 'Resume', 'PercentWorkComplete', 'Units', ...WORK_AND_COST],
  'Resources>Resource': WORK_AND_COST,
  'Task>Baseline': WORK_AND_COST,
  'Resource>Baseline': WORK_AND_COST,
  'Assignment>Baseline': WORK_AND_COST,
}

// Spec: T-228, NR-2, NR-3, NR-4, NR-5, NR-6, NR-7
// Why: FR-021 compares children by (namespace URI, local name), same-named siblings in order, typed values as values,
// durations as amounts, LastSaved and the NR-7 rebuilt items dropped; byUid / skip* serve the cases that add a task.
async function mspdiDifferences(
  page: Page,
  left: string,
  right: string,
  options: { byUid?: boolean; skipUids?: string[]; skipTaskLeaves?: string[] } = {},
): Promise<string[]> {
  return page.evaluate(
    ({ left, right, options, rebuilt }) => {
      const parse = (text: string): Element => {
        const root = new DOMParser().parseFromString(text, 'application/xml').documentElement
        for (const made of [...root.children].filter((k) => k.localName === 'LastSaved')) made.remove()
        return root
      }
      const duration = /^-?P(?:(\d+(?:\.\d+)?)D)?(?:T(?:(\d+(?:\.\d+)?)H)?(?:(\d+(?:\.\d+)?)M)?(?:(\d+(?:\.\d+)?)S)?)?$/
      const leafValue = (text: string): string => {
        const d = text.match(duration)
        if (d && text !== 'P' && text !== 'PT') return 'duration:' + (Number(d[1] ?? 0) * 86400 + Number(d[2] ?? 0) * 3600 + Number(d[3] ?? 0) * 60 + Number(d[4] ?? 0))
        if (/^[+-]?\d+(\.\d+)?$/.test(text)) return 'number:' + Number(text)
        if (text === 'true') return 'number:1'
        if (text === 'false') return 'number:0'
        return text
      }
      const uidOf = (task: Element): string => [...task.children].find((k) => k.localName === 'UID')?.textContent ?? '?'
      const skipUids = new Set(options.skipUids ?? [])
      const skipLeaves = new Set(options.skipTaskLeaves ?? [])
      const out: string[] = []
      const walk = (a: Element, b: Element, path: string): void => {
        if (out.length > 200) return
        const isRebuilt = (parent: Element, k: Element): boolean => {
          const listed = rebuilt[(parent.parentElement?.localName ?? '') + '>' + parent.localName] ?? []
          if (listed.includes(k.localName)) return true
          const isTask = parent.parentElement?.localName === 'Tasks'
          if (isTask && ex11Targets.has(uidOf(parent)) && (rebuilt['ex11Target>Task'] ?? []).includes(k.localName)) return true
          if (isTask && parents.has(uidOf(parent)) && (rebuilt['parent>Task'] ?? []).includes(k.localName)) return true
          const number = [...k.children].find((c) => c.localName === 'Number')?.textContent
          return parent.parentElement?.localName === 'Tasks' && k.localName === 'Baseline' && number === '0'
        }
        const keep = (parent: Element) => (k: Element) =>
          !isRebuilt(parent, k) && !(parent.localName === 'Task' && skipLeaves.has(k.localName)) && !(k.localName === 'Task' && skipUids.has(uidOf(k)))
        const kidsA = [...a.children].filter(keep(a))
        const kidsB = [...b.children].filter(keep(b))
        if (kidsA.length === 0 && kidsB.length === 0) {
          if (leafValue(a.textContent ?? '') !== leafValue(b.textContent ?? '')) out.push(path + ' = ' + a.textContent + ' | ' + b.textContent)
          return
        }
        const attrs = (e: Element) => [...e.attributes].filter((x) => x.name !== 'xmlns' && !x.name.startsWith('xmlns:')).map((x) => (x.namespaceURI ?? '') + ' ' + x.localName + '=' + x.value).sort().join(';')
        if (attrs(a) !== attrs(b)) out.push(path + ' attributes ' + attrs(a) + ' | ' + attrs(b))
        const group = (kids: Element[]) => {
          const byName = new Map<string, Element[]>()
          for (const k of kids) {
            const key = (k.namespaceURI ?? '') + ' ' + k.localName
            byName.set(key, [...(byName.get(key) ?? []), k])
          }
          return byName
        }
        const ga = group(kidsA)
        const gb = group(kidsB)
        for (const name of new Set([...ga.keys(), ...gb.keys()])) {
          const la = ga.get(name) ?? []
          const lb = gb.get(name) ?? []
          const local = name.split(' ')[1]
          if (la.length !== lb.length) out.push(path + '/' + local + ' count ' + la.length + ' | ' + lb.length + ' (namespace ' + name.split(' ')[0] + ')')
          if (options.byUid && local === 'Task') {
            const mb = new Map(lb.map((t) => [uidOf(t), t]))
            for (const t of la) {
              const other = mb.get(uidOf(t))
              if (other === undefined) out.push(path + '/Task[UID ' + uidOf(t) + '] missing')
              else walk(t, other, path + '/Task[UID ' + uidOf(t) + ']')
            }
            continue
          }
          for (let i = 0; i < Math.min(la.length, lb.length); i++) walk(la[i]!, lb[i]!, path + '/' + local + '[' + i + ']')
        }
      }
      const leftRoot = parse(left)
      const rightRoot = parse(right)
      // Why: EX-11 rewrites only a task whose written Start or Finish moved; EX-50 rebuilds only an assigned parent's Contact.
      const rowsIn = (root: Element, name: string): Element[] => [...root.children].filter((k) => k.localName === name).flatMap((k) => [...k.children])
      const tasksIn = (root: Element): Element[] => rowsIn(root, 'Tasks')
      const leafOf = (task: Element, name: string): string => [...task.children].find((k) => k.localName === name)?.textContent ?? ''
      const resourceUids = new Set(rowsIn(leftRoot, 'Resources').map((row) => leafOf(row, 'UID')))
      const assigned = new Set(rowsIn(leftRoot, 'Assignments').filter((row) => resourceUids.has(leafOf(row, 'ResourceUID'))).map((row) => leafOf(row, 'TaskUID')))
      // Why: a date alone stands at its side's working time (IMPS-767), which the writer spells out on that same day.
      const isSameEnd = (written: string, source: string): boolean =>
        source.length === 10 ? written.slice(0, 10) === source : Date.parse(written) === Date.parse(source)
      const leftByUid = new Map(tasksIn(leftRoot).map((t) => [uidOf(t), t]))
      const ex11Targets = new Set<string>()
      const parents = new Set<string>()
      const rightTasks = tasksIn(rightRoot)
      rightTasks.forEach((task, at) => {
        const before = leftByUid.get(uidOf(task))
        const moved = (name: string): boolean => before === undefined || !isSameEnd(leafOf(task, name), leafOf(before, name))
        if (moved('Start') || moved('Finish')) ex11Targets.add(uidOf(task))
        const next = rightTasks[at + 1]
        const isParent = next !== undefined && Number(leafOf(next, 'OutlineLevel')) > Number(leafOf(task, 'OutlineLevel'))
        if (isParent && assigned.has(uidOf(task))) parents.add(uidOf(task))
      })
      walk(leftRoot, rightRoot, '')
      return out
    },
    { left, right, options, rebuilt: REBUILT_BY_EXPORT },
  )
}

// Spec: T-024, IO-1
// Why: one reading of a written MSPDI file -- per Task (by UID): the leaves named, in document order of the Tasks.
async function tasksOf(page: Page, xml: string): Promise<Array<{ uid: string; leaves: Record<string, string>; extended: string[] }>> {
  return page.evaluate((text) => {
    const root = new DOMParser().parseFromString(text, 'application/xml').documentElement
    const tasks = [...root.getElementsByTagNameNS(root.namespaceURI, 'Task')].filter((t) => t.parentElement?.localName === 'Tasks')
    return tasks.map((t) => {
      const leaves: Record<string, string> = {}
      for (const k of t.children) if (k.children.length === 0) leaves[k.localName] = k.textContent ?? ''
      const extended = [...t.children].filter((k) => k.localName === 'ExtendedAttribute').map((k) => [...k.children].find((c) => c.localName === 'FieldID')?.textContent ?? '')
      return { uid: leaves['UID'] ?? '', leaves, extended }
    })
  }, xml)
}

const seconds = (spelled: string): number => {
  const d = /^PT(\d+)H(\d+)M(\d+)S$/.exec(spelled)
  return d === null ? NaN : Number(d[1]) * 3600 + Number(d[2]) * 60 + Number(d[3])
}

test.describe.configure({ mode: 'serial' })

test.describe('B3 -- MSPDI and GRS JSON exports on the shipped build', () => {
  let page: Page

  test.beforeAll(async ({ browser }) => {
    page = await browser.newPage({ viewport: VIEWPORT, locale: 'en-US' })
    await page.addInitScript(HOST_STUB)
    await page.goto(APP_URL)
    await page.waitForSelector('[data-role="Schedule Canvas"]')
    await settle(page)
    await enableAgentApi(page)
  })

  test.afterAll(async () => {
    await page.close()
  })

  // Spec: T-058, T-350, WT-1, WT-2, WT-5, IMPS-908, IMPS-909, AT-154, AT-155, IV-23, DV-12, T-024, IO-2
  test('DFC-1823: the GRS JSON export has the T-058 shape (no stackOrder, no lastSaved, a style on every task) and T-350 times, also after an MSPDI import', async () => {
    test.setTimeout(120_000)
    const validate = new Ajv2020({ allErrors: true, strict: false, logger: false }).compile(SCHEMA)
    const check = (text: string, where: string): void => {
      const json = JSON.parse(text) as GrsDocument & Record<string, unknown>
      const ok = validate(json)
      expect(ok ? [] : (validate.errors ?? []).slice(0, 5).map((e) => e.instancePath + ' ' + e.message), where + ': the export follows the document schema of table T-058').toEqual([])
      expect(text.includes('"stackOrder"'), where + ': stackOrder is gone from the shape').toBe(false)
      const project = json.scheduleData.project as Record<string, unknown>
      expect('lastSaved' in project, where + ': Project.lastSaved is gone (DV-12, made only at an MSPDI write)').toBe(false)
      const startTime = String(project['defaultStartTime'] ?? '08:00:00')
      const finishTime = String(project['defaultFinishTime'] ?? '17:00:00')
      const wrong: string[] = []
      for (const task of json.scheduleData.tasks) {
        // Spec: IV-23
        if (typeof task['grs']?.['style'] !== 'object' || task['grs']['style'] === null) wrong.push('task ' + task['uid'] + ' has no style')
        const wantStart = task['milestone'] === true ? finishTime : startTime
        if (String(task['start']).slice(11) !== wantStart) wrong.push('task ' + task['uid'] + ' start ' + task['start'] + ' (want ' + wantStart + ')')
        if (String(task['finish']).slice(11) !== finishTime) wrong.push('task ' + task['uid'] + ' finish ' + task['finish'] + ' (want ' + finishTime + ')')
      }
      expect(wrong.slice(0, 10), where + ': T-350 times and one style per task').toEqual([])
    }
    check((await writeOut(page, 'IO-2')).text, 'the startup document')
    await openMspdi(page, SMALL, readSample(SMALL))
    check((await writeOut(page, 'IO-2')).text, 'the imported MSPDI')
  })

  // Spec: FR-021, T-228, NR-1, NR-3, NR-7, EX-15, EX-28, IMPS-422
  test('DFC-1017: an MSPDI written without an edit keeps the root namespace URI, writes Stop for each in-progress or suspended task and equals the file after T-228 normalization', async () => {
    const original = readSample(SMALL)
    await openMspdi(page, SMALL, original)
    const unfinished = ((await readDoc(page)).scheduleData.tasks ?? []).filter((one) => one.actualStart !== undefined && one.actualFinish === undefined)
    const written = await writeOut(page, 'IO-1')
    const namespaceOf = (text: string): string => /<Project[^>]*\sxmlns="([^"]*)"/.exec(text)?.[1] ?? ''
    expect(namespaceOf(written.text), 'EX-15: the root keeps the namespace URI the source named').toBe(namespaceOf(original))
    expect((written.text.match(/<Task>[\s\S]*?<\/Task>/g) ?? []).filter((one) => one.includes('<Stop>')).length, 'EX-28: one Stop for each in-progress or suspended task, unedited too').toBe(unfinished.length)
    expect(await mspdiDifferences(page, original, written.text), 'FR-021: equal after the normalization of table T-228').toEqual([])
  })

  // Spec: EX-16, EX-6, EX-8, FR-021, NR-6
  test('DFC-563: an unedited MSPDI with a slope between two ExtendedAttributes writes them back in the same order', async () => {
    const frame = CUSTOM_FIELDS.frames[0]!
    let text = readSample(SMALL)
    // Why: the definition side carries the roster Alias, which is how EX-6 tells the slope frame.
    text = text.replace(
      '</ExtendedAttributes>',
      '  <ExtendedAttribute>\n      <FieldID>' + frame.fieldId + '</FieldID>\n      <FieldName>' + frame.name.replace('pjCustomTask', '') + '</FieldName>\n      <Alias>' + frame.alias + '</Alias>\n    </ExtendedAttribute>\n  </ExtendedAttributes>',
    )
    // Why: task UID 6 carries Text1 then Text2; the slope value goes between them.
    const task6 = /<Task>\s*<UID>6<\/UID>[\s\S]*?<\/Task>/.exec(text)![0]
    const withSlope = task6.replace(
      /(<ExtendedAttribute>\s*<FieldID>188743731<\/FieldID>[\s\S]*?<\/ExtendedAttribute>)/,
      '$1\n      <ExtendedAttribute>\n        <FieldID>' + frame.fieldId + '</FieldID>\n        <Value>3</Value>\n      </ExtendedAttribute>',
    )
    text = text.replace(task6, withSlope)
    const sourceOrder = (await tasksOf(page, text)).find((t) => t.uid === '6')!.extended
    expect(sourceOrder, 'premise: the file holds three ExtendedAttributes, the slope in the middle').toEqual(['188743731', String(frame.fieldId), '188743734'])
    await openMspdi(page, 'slope-between.xml', text)
    const read = (await readDoc(page)).scheduleData.tasks.find((t) => t['uid'] === 6)
    expect(read?.['grs']?.[frame.alias], 'EX-6: the slope frame is read into its column').toBe(3)
    const written = await writeOut(page, 'IO-1')
    expect((await tasksOf(page, written.text)).find((t) => t.uid === '6')?.extended, 'EX-16: the slope value goes back where it was').toEqual(sourceOrder)
    expect(await mspdiDifferences(page, text, written.text), 'FR-021: equal after normalization').toEqual([])
  })

  // Spec: EX-2, DV-4, DV-5, DV-6, DV-7, FR-021
  test('DFC-564: after adding one task, unedited tasks keep every value; only the IDs after the added task move by one', async () => {
    const original = readSample(SMALL)
    await openMspdi(page, SMALL, original)
    const doc = await readDoc(page)
    const group = doc.scheduleData.tasks.find((t) => t['uid'] === 4)!['grs']['taskGroupId']
    const made = await apply(page, [{ type: 'createTask', taskShape: 'rectangle', start: '2026-06-10T08:00:00', finish: '2026-06-11T17:00:00', taskGroupId: group }])
    expect(made.isAccepted, 'premise: the task is added').toBe(true)
    const known = new Set(doc.scheduleData.tasks.map((t) => String(t['uid'])))
    const added = (await readDoc(page)).scheduleData.tasks.map((t) => String(t['uid'])).filter((uid) => !known.has(uid))
    expect(added.length, 'premise: one task was added').toBe(1)
    const written = await writeOut(page, 'IO-1')
    expect(
      await mspdiDifferences(page, original, written.text, { byUid: true, skipUids: added, skipTaskLeaves: ['ID', 'OutlineLevel', 'OutlineNumber', 'Summary'] }),
      'EX-2: no value of an unedited task changes',
    ).toEqual([])
    const before = new Map((await tasksOf(page, original)).map((t) => [t.uid, Number(t.leaves['ID'])]))
    const after = await tasksOf(page, written.text)
    const at = after.findIndex((t) => t.uid === added[0])
    const moved = after
      .filter((t) => t.uid !== added[0])
      .map((t) => ({ uid: t.uid, id: Number(t.leaves['ID']), want: (before.get(t.uid) ?? NaN) + (after.indexOf(t) > at ? 1 : 0) }))
      .filter((t) => t.id !== t.want)
    expect(moved, 'DV-4: the IDs before the added task stay; the IDs after it move by one').toEqual([])
  })

  // Spec: DV-8, EX-11, EX-12, EX-32, EX-47, CM-13, FR-054, IMPS-760, S-580
  test('DFC-666: a date-edited and a GRS-made task carry a Duration rebuilt from start, finish and the calendar; unedited tasks keep theirs', async () => {
    const original = readSample(SMALL)
    await openMspdi(page, SMALL, original)
    // Why: premise -- no exception day of the sample falls in June 2026, so the Standard week (08-12, 13-17, Mon-Fri) counts alone.
    expect(/<FromDate>2026-06-/.test(original), 'premise: no exception in June 2026').toBe(false)
    const group = (await readDoc(page)).scheduleData.tasks.find((t) => t['uid'] === 4)!['grs']['taskGroupId']
    const before = (await readDoc(page)).scheduleData.tasks.map((t) => String(t['uid']))
    // Why: tasks 3 and 5 are finished, so EX-47 writes their actual dates and EX-12 rebuilds Duration from them (EX-32).
    const edited = await apply(page, [
      { type: 'setTaskProgressStatus', taskUid: 3, progressStatus: 'finished', actualStart: '2026-06-11T08:00:00', actualFinish: '2026-06-15T17:00:00' },
      { type: 'setTaskProgressStatus', taskUid: 5, progressStatus: 'finished', actualStart: '2026-06-16T08:00:00', actualFinish: '2026-06-19T17:00:00' },
      { type: 'createTask', taskShape: 'rectangle', start: '2026-06-22T08:00:00', finish: '2026-06-26T17:00:00', taskGroupId: group },
    ])
    expect(edited.isAccepted, 'premise: the edits are accepted').toBe(true)
    const made = (await readDoc(page)).scheduleData.tasks.map((t) => String(t['uid'])).find((uid) => !before.includes(uid))!
    const written = await tasksOf(page, (await writeOut(page, 'IO-1')).text)
    const durationOf = (uid: string): string => written.find((t) => t.uid === uid)?.leaves['Duration'] ?? '(none)'
    const sourceDuration = (uid: string): string => (/<Duration>(.*?)<\/Duration>/.exec(new RegExp('<Task>\\s*<UID>' + uid + '</UID>[\\s\\S]*?</Task>').exec(original)![0]) ?? [])[1] ?? ''
    expect({
      startEdited: durationOf('3'),
      finishEdited: durationOf('5'),
      made: durationOf(made),
      unedited4: durationOf('4'),
      unedited6: durationOf('6'),
    }).toEqual({
      // Why: Thu 06-11 .. Mon 06-15 = 3 working days x 480 min; Tue 06-16 .. Fri 06-19 = 4; Mon 06-22 .. Fri 06-26 = 5.
      startEdited: 'PT24H0M0S',
      finishEdited: 'PT32H0M0S',
      made: 'PT40H0M0S',
      unedited4: sourceDuration('4'),
      unedited6: sourceDuration('6'),
    })
  })

  // Spec: EX-12, FR-033, CM-28
  test('DFC-1054: a pasted copy of a row writes no FreeSlack or TotalSlack to MSPDI; the source tasks still do', async () => {
    const original = readSample(SMALL)
    await openMspdi(page, SMALL, original)
    const before = (await readDoc(page)).scheduleData.tasks.map((t) => String(t['uid']))
    // Spec: FR-018, SK-4, SK-5
    await page.locator('[data-depth]').first().click({ timeout: 5_000 })
    await settle(page)
    await page.keyboard.press('Control+c')
    await settle(page)
    await page.keyboard.press('Control+v')
    await settle(page)
    const copies = (await readDoc(page)).scheduleData.tasks.map((t) => String(t['uid'])).filter((uid) => !before.includes(uid))
    expect(copies.length, 'premise: the row was copied with its tasks').toBeGreaterThan(0)
    const written = await tasksOf(page, (await writeOut(page, 'IO-1')).text)
    const slackOnCopies = written.filter((t) => copies.includes(t.uid) && ('FreeSlack' in t.leaves || 'TotalSlack' in t.leaves)).map((t) => t.uid)
    expect(slackOnCopies, 'EX-12 (MUST NOT): a pasted copy carries no slack').toEqual([])
    expect(written.filter((t) => before.includes(t.uid) && 'TotalSlack' in t.leaves).length, 'premise: the unedited source tasks keep their slack').toBeGreaterThan(0)
  })

  // Spec: DV-8, EX-12, FR-054, S-580, S-128, WT-5
  test('DFC-1837: a GRS-made task writes Duration PT8H0M0S for one day 08:00-17:00, PT40H0M0S for Mon-Fri and PT0H0M0S for a milestone', async () => {
    await newDocument(page)
    const group = (await readDoc(page)).scheduleData.taskGroups[0]!['id']
    const made = await apply(page, [
      { type: 'createTask', taskShape: 'rectangle', start: '2027-01-06T08:00:00', finish: '2027-01-06T17:00:00', taskGroupId: group },
      { type: 'createTask', taskShape: 'rectangle', start: '2027-01-04T08:00:00', finish: '2027-01-08T17:00:00', taskGroupId: group },
      { type: 'createTask', milestoneShape: 'diamond', start: '2027-01-06T17:00:00', finish: '2027-01-06T17:00:00', taskGroupId: group },
    ])
    expect(made.isAccepted, 'premise: three tasks are made').toBe(true)
    const tasks = (await readDoc(page)).scheduleData.tasks
    const uidAt = (start: string, finish: string): string => String(tasks.find((t) => t['start'] === start && t['finish'] === finish)?.['uid'])
    const written = await tasksOf(page, (await writeOut(page, 'IO-1')).text)
    const durationOf = (uid: string): string => written.find((t) => t.uid === uid)?.leaves['Duration'] ?? '(none)'
    const got = {
      oneDay: durationOf(uidAt('2027-01-06T08:00:00', '2027-01-06T17:00:00')),
      monToFri: durationOf(uidAt('2027-01-04T08:00:00', '2027-01-08T17:00:00')),
      milestone: durationOf(uidAt('2027-01-06T17:00:00', '2027-01-06T17:00:00')),
    }
    expect({ oneDay: seconds(got.oneDay), monToFri: seconds(got.monToFri), milestone: seconds(got.milestone) }, JSON.stringify(got)).toEqual({ oneDay: 8 * 3600, monToFri: 40 * 3600, milestone: 0 })
  })

  // Spec: S-119, S-120, CM-6, OP-6, IO-1
  test('DFC-3490: no entry lets a date outside 1984-01-01..2149-12-31 in, so a written MSPDI holds none', async () => {
    await newDocument(page)
    const group = (await readDoc(page)).scheduleData.taskGroups[0]!['id']
    const edges = await apply(page, [
      { type: 'createTask', taskShape: 'rectangle', start: '1984-01-02T08:00:00', finish: '1984-01-06T17:00:00', taskGroupId: group },
      { type: 'createTask', taskShape: 'rectangle', start: '2149-12-22T08:00:00', finish: '2149-12-30T17:00:00', taskGroupId: group },
    ])
    expect(edges.isAccepted, 'premise: dates at the edges of S-119 / S-120 are taken in').toBe(true)
    const outside = await apply(page, [{ type: 'createTask', taskShape: 'rectangle', start: '1975-03-03T08:00:00', finish: '2160-01-05T17:00:00', taskGroupId: group }])
    expect(outside.isAccepted, 'S-119 / S-120: the Agent API does not take a date outside the range in').toBe(false)
    // Why: a GRS JSON file holding a 1975 start is opened by a drop; the file must be refused.
    const json = JSON.parse((await writeOut(page, 'IO-2')).text) as GrsDocument
    json.scheduleData.tasks[0]!['start'] = '1975-03-03T08:00:00'
    await openByDrop(page, 'outside.json', JSON.stringify(json))
    const starts = (await readDoc(page)).scheduleData.tasks.map((t) => String(t['start']))
    expect(starts.some((s) => s.startsWith('1975')), 'S-119: the file with a 1975 date is not taken in').toBe(false)
    const xml = (await writeOut(page, 'IO-1')).text
    const years = [...xml.matchAll(/>(\d{4})-\d{2}-\d{2}T/g)].map((m) => Number(m[1]))
    expect(years.length, 'premise: the written file holds dates').toBeGreaterThan(0)
    expect(years.filter((y) => y < 1984 || y > 2149), 'the written MSPDI holds no year MS Project cannot take').toEqual([])
  })
})
