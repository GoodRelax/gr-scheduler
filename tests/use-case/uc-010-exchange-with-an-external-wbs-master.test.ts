// File: uc-010-exchange-with-an-external-wbs-master.test: Use-case test for UC-010 (exchange with an external WBS master), table T-334 row VT-1.
import { expect, test, type Page } from '@playwright/test'
import { VIEWPORT, acceptExportLimitations, enableAgentApi, type GrsDocument, figureBox, icon, launch, openThroughIc1, press, readDocument, readSample, savedFiles, settle } from './uc-harness'

test.use({ viewport: VIEWPORT, locale: 'en-US' })

const ERP = 'sample-large-erp-program.ja.xml'
const EDITED_UID = 2
const EDITED_NAME = 'Renamed in GRS'
const FINISH_EDITED_UID = 217
const BAR_END_INSET = 4

// Why: an unedited write of the large sample leaves out about 25,000 work and cost items (EX-52), so the cap sits above that.
const DIFFERENCE_CAP = 100_000

// Spec: T-228
const mspdiDifferences = (page: Page, left: string, right: string, namespaceBlind = false): Promise<string[]> =>
  page.evaluate(
    ({ left, right, namespaceBlind, cap }) => {
      // Spec: NR-7, DV-12
      // Why: Project/LastSaved is made at every write, so it is dropped from both sides first.
      const parse = (text: string) => {
        const root = new DOMParser().parseFromString(text, 'application/xml').documentElement
        for (const made of [...root.children].filter((k) => k.localName === 'LastSaved' && k.namespaceURI === root.namespaceURI)) made.remove()
        return root
      }
      const duration = /^-?P(?:(\d+(?:\.\d+)?)D)?(?:T(?:(\d+(?:\.\d+)?)H)?(?:(\d+(?:\.\d+)?)M)?(?:(\d+(?:\.\d+)?)S)?)?$/
      const leafValue = (text: string): string => {
        const d = text.match(duration)
        if (d && text !== 'P' && text !== 'PT') return 'duration:' + (Number(d[1] ?? 0) * 86400 + Number(d[2] ?? 0) * 3600 + Number(d[3] ?? 0) * 60 + Number(d[4] ?? 0))
        if (/^[+-]?\d+(\.\d+)?$/.test(text)) return 'number:' + Number(text)
        return text
      }
      const out: string[] = []
      const walk = (a: Element, b: Element, path: string): void => {
        if (out.length > cap) return
        const kidsA = [...a.children]
        const kidsB = [...b.children]
        if (kidsA.length === 0 && kidsB.length === 0) {
          if (leafValue(a.textContent ?? '') !== leafValue(b.textContent ?? '')) out.push(path + ' = ' + a.textContent + ' | ' + b.textContent)
          return
        }
        const group = (kids: Element[]) => {
          const byName = new Map<string, Element[]>()
          for (const k of kids) {
            const key = (namespaceBlind ? '' : k.namespaceURI ?? '') + ' ' + k.localName
            byName.set(key, [...(byName.get(key) ?? []), k])
          }
          return byName
        }
        const ga = group(kidsA)
        const gb = group(kidsB)
        for (const name of new Set([...ga.keys(), ...gb.keys()])) {
          const la = ga.get(name) ?? []
          const lb = gb.get(name) ?? []
          if (la.length !== lb.length) out.push(path + '/' + name.split(' ')[1] + ' count ' + la.length + ' | ' + lb.length)
          for (let i = 0; i < Math.min(la.length, lb.length); i++) walk(la[i]!, lb[i]!, path + '/' + name.split(' ')[1] + '[' + i + ']')
        }
      }
      walk(parse(left), parse(right), '')
      return out
    },
    { left, right, namespaceBlind, cap: DIFFERENCE_CAP },
  )

// Spec: NR-7, IMPS-878, EX-11, EX-12, EX-14, EX-28, EX-29, EX-30, EX-32, EX-33, EX-39, EX-44, EX-45, EX-46, EX-47, EX-52
// Why: T-762, T-033 and T-764 rebuild or leave out these items, so an unedited round trip compares only the carried rest.
const REBUILT_OR_LEFT_OUT: ReadonlySet<string> = new Set([
  'Start', 'Finish', 'Duration', 'ActualDuration', 'RemainingDuration', 'PercentComplete', 'PercentWorkComplete', 'PhysicalPercentComplete',
  'Stop', 'Resume', 'ResumeValid', 'ConstraintType', 'ConstraintDate', 'TotalSlack', 'FreeSlack', 'StartSlack', 'FinishSlack',
  'CalendarUID', 'IgnoreResourceCalendar', 'Units', 'Work', 'WorkVariance', 'RegularWork', 'OvertimeWork', 'ActualWork', 'RemainingWork',
  'ActualOvertimeWork', 'RemainingOvertimeWork', 'Cost', 'FixedCost', 'FixedCostAccrual', 'OvertimeCost', 'ActualCost', 'ActualOvertimeCost',
  'RemainingCost', 'RemainingOvertimeCost', 'ACWP', 'BCWS', 'BCWP', 'CV', 'SV', 'VAC', 'CostVariance', 'CostPerUse', 'StandardRate', 'OvertimeRate',
])
const carriedOnly = (lines: readonly string[]): string[] =>
  lines.filter((line) => {
    const path = line.split(/ = | count /)[0] ?? ''
    if (/\/Baseline\[\d+\]\//.test(path)) return false
    return !REBUILT_OR_LEFT_OUT.has(path.slice(path.lastIndexOf('/') + 1).replace(/\[\d+\]$/, ''))
  })

const exportMspdiByUi = async (page: Page): Promise<string> => {
  const before = (await savedFiles(page)).length
  await press(page, 'IC-2')
  await page.click('[data-role="Save As Dialog"] [data-format="IO-1"]')
  await acceptExportLimitations(page)
  await expect.poll(async () => (await savedFiles(page)).length).toBe(before + 1)
  return (await savedFiles(page))[before]!.text
}

// Spec: EX-41
// Why: GRS leaves out the assignment of a material or a cost resource on a zero-length task, so the comparison takes the same ones out of the imported file.
const withoutTheAssignmentsNotWritten = (mspdi: string): string => {
  const uidsOf = (element: string, isLeftOut: (block: string) => boolean): Set<string> =>
    new Set([...mspdi.matchAll(new RegExp(`<${element}>[\\s\\S]*?</${element}>`, 'g'))].filter((one) => isLeftOut(one[0])).map((one) => /<UID>(\d+)<\/UID>/.exec(one[0])![1]!))
  const costOrMaterial = uidsOf('Resource', (block) => !block.includes('<Type>1</Type>') || block.includes('<IsCostResource>1</IsCostResource>'))
  const zeroLength = uidsOf('Task', (block) => block.includes('<Duration>PT0H0M0S</Duration>'))
  let leftOut = 0
  const kept = mspdi.replace(/\s*<Assignment>[\s\S]*?<\/Assignment>/g, (one) => {
    const isLeftOut = costOrMaterial.has(/<ResourceUID>(-?\d+)</.exec(one)![1]!) && zeroLength.has(/<TaskUID>(-?\d+)</.exec(one)![1]!)
    if (isLeftOut) leftOut += 1
    return isLeftOut ? '' : one
  })
  expect(leftOut, 'premise: the sample holds one cost assignment on a milestone').toBe(1)
  return kept
}

test('SCN-37 SCN-38 UC-010 exchange with an external WBS master (FR-087 OP-3 OP-5, FR-023, FR-021 T-228, T-053) @UC-010.OK @UC-010.RJ1', async ({ page }) => {
  test.setTimeout(120000)
  await launch(page)
  await enableAgentApi(page)
  const original = readSample(ERP)
  const comparable = withoutTheAssignmentsNotWritten(original)
  let unedited: string[] = []

  await test.step('SCN-38 UC-010.RJ1: a broken file is not taken in and the place it failed is told (FR-023, OP-5)', async () => {
    const before = await readDocument(page)
    await page.evaluate((text) => {
      const transfer = new DataTransfer()
      transfer.items.add(new File([text], 'broken.xml'))
      const target = document.querySelector('[data-role="Schedule Canvas"]') as Element
      for (const type of ['dragenter', 'dragover', 'drop']) target.dispatchEvent(new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer: transfer }))
    }, original.slice(0, Math.floor(original.length / 2)))
    await settle(page)
    await expect(page.locator('[data-role="Open As Dialog"]')).toHaveCount(0)
    await expect.soft(page.locator('[data-role="Notification Area"]')).not.toHaveText('')
    // Why: CR-870 (IMPS-2022) -- RS-96 names the schema; the fallback RS-15 did not.
    await expect(page.locator('[data-role="Notification Area"]')).toContainText('mspdi_pj12.xsd')
    expect((await readDocument(page)).scheduleData.tasks.length).toBe(before.scheduleData.tasks.length)
    await page.keyboard.press('Escape')
    await settle(page)
  })

  // Why: a dropped file opens as a replace without U-56 (OP-19), so the author who wants the choice opens through IC-1.
  await test.step('SCN-37 UC-010.OK: the author opens an MSPDI file through the file dialog (FR-087 OP-2)', async () => {
    await openThroughIc1(page, ERP, original, null)
  })

  await test.step('SCN-37 UC-010.OK: GRS asks whether to replace or merge, and the author picks replace (OP-3, IC-71, IC-72)', async () => {
    await expect(page.locator(icon('IC-71', '[data-role="Open As Dialog"]'))).toHaveCount(1)
    await expect(page.locator(icon('IC-72', '[data-role="Open As Dialog"]'))).toHaveCount(1)
    await page.click(icon('IC-71', '[data-role="Open As Dialog"]'))
    // Why: a question over unsaved edits may stand before the replace, or none may; the count is read once it holds.
    await settle(page, () => page.locator('[data-role="Confirmation Message"]').count())
    if (await page.locator('[data-role="Confirmation Message"] [data-confirmation-answer="proceed"]').count()) await page.click('[data-role="Confirmation Message"] [data-confirmation-answer="proceed"]')
    await settle(page)
  })

  await test.step('SCN-37 UC-010.OK: the input was checked, and items GRS does not use are held as they were (FR-023, T-053)', async () => {
    // Why: beta readDocument leaves the MSPDI pass-through out unless includesPassthrough is true (agent-api-members readDocument).
    const doc: GrsDocument = await page.evaluate(() => (window as any).grSchedulerAgentApi.readDocument(true))
    expect(doc.scheduleData.tasks.length).toBeGreaterThan(100)
    expect(doc.scheduleData.tasks.some((t) => Object.keys(t.grs.passthrough ?? {}).length > 0)).toBe(true)
  })

  await test.step('SCN-37 UC-010.OK (no edit): writing back without an edit gives the carried items back after normalization (FR-021, IMPS-878, T-228)', async () => {
    const written = await exportMspdiByUi(page)
    unedited = await mspdiDifferences(page, comparable, written, true)
    expect.soft(carriedOnly(unedited)).toEqual([])
    expect.soft(carriedOnly(await mspdiDifferences(page, comparable, written))).toEqual([])
  })

  await test.step('SCN-37 UC-010.OK: the author edits the schedule (MK-13, PR-1)', async () => {
    await press(page, 'IC-7')
    const plan = (await figureBox(page, 'task-' + EDITED_UID + '-plan'))!
    await page.mouse.dblclick(plan.x + Math.min(plan.w / 2, 20), plan.y + plan.h / 2)
    await settle(page)
    await page.keyboard.press('Control+A')
    await page.keyboard.type(EDITED_NAME)
    await page.keyboard.press('Enter')
    await settle(page)
    expect((await readDocument(page)).scheduleData.tasks.find((t) => t.uid === EDITED_UID)!.name).toBe(EDITED_NAME)
  })

  await test.step('SCN-37 UC-010.OK: the author writes MSPDI and the held items come back around the edit (FR-021, FR-057)', async () => {
    const written = await exportMspdiByUi(page)
    const differences = (await mspdiDifferences(page, comparable, written, true)).filter((line) => !unedited.includes(line))
    expect(differences).toHaveLength(1)
    expect(differences[0]).toMatch(/\/Name\[0\] = .* \| Renamed in GRS$/)
  })
})

// Why: SCN-90's finish, and the place of the edited task in the sample, read from the sample itself.
const NEW_FINISH = '2027-01-11'
const OLD_FINISH = '2026-12-22T17:00:00'
// Why: the unstarted task 217 runs 2026-12-02 to 2026-12-22; to 2027-01-11 it holds 24 working days of calendar 1,
// which rests 2026-12-29 to 2027-01-03 and 2027-01-11. EX-12 and EX-33 write 24 x 8 h = PT192H0M0S as Duration and remaining.
// Why: EX-11 writes ConstraintType 2 and a ConstraintDate equal to the exported Start.
// EX-12 writes none of the slacks of a task whose dates were edited.
const EDITED_TASK_CHANGES = [
  'Finish[0] = ' + OLD_FINISH + ' | ' + NEW_FINISH + 'T17:00:00',
  'Duration[0] = PT120H0M0S | PT192H0M0S',
  'RemainingDuration[0] = PT120H0M0S | PT192H0M0S',
  'ConstraintType[0] = 0 | 2',
  'ConstraintDate count 0 | 1',
  'FreeSlack count 1 | 0',
  'TotalSlack count 1 | 0',
]
const EDITED_START = '2026-12-02T08:00:00'
const assignmentIndicesOf = (mspdi: string, taskUid: number): number[] =>
  [...mspdi.matchAll(/<Assignment>[\s\S]*?<\/Assignment>/g)].flatMap((one, index) => (new RegExp(`<TaskUID>${String(taskUid)}</TaskUID>`).test(one[0]) ? [index] : []))
const taskIndexOf = (mspdi: string, uid: number): number =>
  [...mspdi.matchAll(/<Task>[\s\S]*?<\/Task>/g)].findIndex((one) => new RegExp(`<UID>${String(uid)}</UID>`).test(one[0]))

// Spec: SCN-90, UC-023, FR-021, FR-057, T-228, PR-47, EX-11, EX-12, EX-14, EX-33, EX-39, EX-44, IMPS-469, DV-8
test('SCN-90 UC-023 the author writes back an imported schedule after a finish edit, and the held items come back around it (FR-021, FR-057) @UC-023.OK', async ({ page }) => {
  test.setTimeout(120000)
  await launch(page)
  await enableAgentApi(page)
  const original = readSample(ERP)
  const comparable = withoutTheAssignmentsNotWritten(original)
  const edited = taskIndexOf(original, FINISH_EDITED_UID)
  expect(edited, 'premise: the sample holds the task to edit').toBeGreaterThan(0)
  expect([...original.matchAll(/<Task>[\s\S]*?<\/Task>/g)][edited]?.[0] ?? '', 'premise: the task to edit has not started').not.toContain('<ActualStart>')
  await openThroughIc1(page, ERP, original)
  const held: GrsDocument = await page.evaluate(() => (window as any).grSchedulerAgentApi.readDocument(true))
  expect(held.scheduleData.tasks.some((t) => Object.keys(t.grs.passthrough ?? {}).length > 0), 'premise: items GRS does not use are held').toBe(true)
  expect(Object.keys(held.scheduleData.tasks.find((t) => t.uid === FINISH_EDITED_UID)!), 'IMPS-469: reading MSPDI takes no percent complete in').not.toContain('percentComplete')
  const unedited = await mspdiDifferences(page, comparable, await exportMspdiByUi(page), true)

  await test.step('SCN-90 UC-023.OK: the author changes the finish of the task to 2027-01-11 in the Properties Panel (PR-47)', async () => {
    await press(page, 'IC-7')
    const plan = (await figureBox(page, 'task-' + FINISH_EDITED_UID + '-plan'))!
    // Why: the progress marker sits near the left end of a short bar, so the author double-clicks its right end.
    await page.mouse.dblclick(plan.x + plan.w - BAR_END_INSET, plan.y + plan.h / 2)
    await settle(page)
    await page.fill('[data-role="Properties Panel"] input[data-field-row="PR-47"] >> nth=0', NEW_FINISH)
    await page.keyboard.press('Tab')
    await settle(page)
    expect((await readDocument(page)).scheduleData.tasks.find((t) => t.uid === FINISH_EDITED_UID)!.finish.slice(0, 10)).toBe(NEW_FINISH)
  })

  await test.step('SCN-90 UC-023.OK: the written MSPDI differs from the imported file only in the values of the edited task, and its finish is 2027-01-11', async () => {
    const written = await exportMspdiByUi(page)
    const differences = (await mspdiDifferences(page, comparable, written, true)).filter((line) => !unedited.includes(line))
    const inTheTask = '/Tasks[0]/Task[' + String(edited) + ']/'
    // Spec: EX-14, EX-39
    // Why: the assignments of the edited task follow its dates, and their work is the task's working time split equally.
    const inItsAssignments = assignmentIndicesOf(comparable, FINISH_EDITED_UID).map((index) => '/Assignments[0]/Assignment[' + String(index) + ']/')
    const outside = differences.filter((line) => !line.startsWith(inTheTask) && !inItsAssignments.some((prefix) => line.startsWith(prefix)))
    expect(outside, 'FR-021: everything outside the edited task and its assignments comes back as it was read').toEqual([])
    expect(
      differences.filter((line) => inItsAssignments.some((prefix) => line.startsWith(prefix))).map((line) => line.replace(/^\/Assignments\[0\]\/Assignment\[\d+\]\//, '')).filter((line) => line.startsWith('Finish')),
      'EX-39: each assignment of the edited task finishes with the task',
    ).toEqual(inItsAssignments.map(() => 'Finish[0] = ' + OLD_FINISH + ' | ' + NEW_FINISH + 'T17:00:00'))
    expect(
      differences.filter((line) => line.startsWith(inTheTask)).map((line) => line.slice(inTheTask.length)).sort(),
      'FR-021: the edited task differs only where EX-11, EX-12 and EX-33 say',
    ).toEqual([...EDITED_TASK_CHANGES].sort())
    const task = [...written.matchAll(/<Task>[\s\S]*?<\/Task>/g)][edited]?.[0] ?? ''
    expect(task, 'EX-11: the ConstraintDate is the exported Start').toContain('<ConstraintDate>' + EDITED_START + '</ConstraintDate>')
    expect(task, 'EX-11: the exported Start').toContain('<Start>' + EDITED_START + '</Start>')
  })
})
