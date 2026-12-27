// File: uc-010-exchange-with-an-external-wbs-master.test: Use-case test for UC-010 (exchange with an external WBS master), table T-334 row VT-1.
import { expect, test, type Page } from '@playwright/test'
import { VIEWPORT, dismissStandingNotification, enableAgentApi, type GrsDocument, figureBox, icon, launch, openThroughIc1, press, readDocument, readSample, savedFiles, settle } from './uc-harness'

test.use({ viewport: VIEWPORT, locale: 'en-US' })

const ERP = 'sample-large-erp-program.ja.xml'
const EDITED_UID = 2
const EDITED_NAME = 'Renamed in GRS'

// Spec: T-228
const mspdiDifferences = (page: Page, left: string, right: string, namespaceBlind = false): Promise<string[]> =>
  page.evaluate(
    ({ left, right, namespaceBlind }) => {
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
        if (out.length > 2000) return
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
    { left, right, namespaceBlind },
  )

const exportMspdiByUi = async (page: Page): Promise<string> => {
  const before = (await savedFiles(page)).length
  await press(page, 'IC-2')
  await page.click('[data-role="Save As Dialog"] [data-format="IO-1"]')
  await expect.poll(async () => (await savedFiles(page)).length).toBe(before + 1)
  return (await savedFiles(page))[before]!.text
}

test('SCN-37 SCN-38 UC-010 exchange with an external WBS master (FR-087 OP-3 OP-5, FR-023, FR-021 T-228, T-053) @UC-010.OK @UC-010.RJ1', async ({ page }) => {
  test.setTimeout(120000)
  await launch(page)
  await enableAgentApi(page)
  const original = readSample(ERP)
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

  await test.step('SCN-37 UC-010.OK (no edit): writing back without an edit gives the same file after normalization (FR-021, T-228)', async () => {
    const written = await exportMspdiByUi(page)
    unedited = await mspdiDifferences(page, original, written, true)
    expect.soft(unedited).toEqual([])
    expect.soft(await mspdiDifferences(page, original, written)).toEqual([])
    // Why: step 7 shows the write as done with the RS-77 notification; the author reads it and presses its OK (NT-8),
    // else the Enter of the rename takes the notification down first (SK-19) and the name is not committed.
    await dismissStandingNotification(page, 'RS-77')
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
    const differences = (await mspdiDifferences(page, original, written, true)).filter((line) => !unedited.includes(line))
    expect(differences).toHaveLength(1)
    expect(differences[0]).toMatch(/\/Name\[0\] = .* \| Renamed in GRS$/)
  })
})

// Why: SCN-90's finish, and the place of the edited task in the sample, read from the sample itself.
const NEW_FINISH = '2027-01-11'
// Why: the sample's task 2 was done on plan, 2025-10-01 to 2025-10-15 (10 working days of calendar 1, 2025-10-13 is a
// holiday). The new plan, 2025-10-01 to 2027-01-11, holds 304 working days of 8 hours.
// Why: FR-012 (IMPS-463) counts the percent complete again from the dates: round(10 / 304 x 100) = 3.
// DV-8 (EX-12) writes the Duration again: 304 x 8 h = PT2432H0M0S.
// Why: EX-11 writes ConstraintType 2 and a ConstraintDate equal to the exported Start.
// EX-12 writes none of the slacks of a task whose dates were edited.
const EDITED_TASK_CHANGES = [
  'Finish[0] = 2025-10-15T17:00:00 | ' + NEW_FINISH + 'T17:00:00',
  'Duration[0] = PT80H0M0S | PT2432H0M0S',
  'PercentComplete[0] = 100 | 3',
  'ConstraintType[0] = 0 | 2',
  'ConstraintDate count 0 | 1',
  'FreeSlack count 1 | 0',
  'TotalSlack count 1 | 0',
]
const EDITED_START = '2025-10-01T08:00:00'
const taskIndexOf = (mspdi: string, uid: number): number =>
  [...mspdi.matchAll(/<Task>[\s\S]*?<\/Task>/g)].findIndex((one) => new RegExp(`<UID>${String(uid)}</UID>`).test(one[0]))

// Spec: SCN-90, UC-023, FR-021, FR-057, T-228, PR-47, EX-11, EX-12, FR-012, IMPS-463, IMPS-469, DV-8
test('SCN-90 UC-023 the author writes back an imported schedule after a finish edit, and the held items come back around it (FR-021, FR-057) @UC-023.OK', async ({ page }) => {
  test.setTimeout(120000)
  await launch(page)
  await enableAgentApi(page)
  const original = readSample(ERP)
  const edited = taskIndexOf(original, EDITED_UID)
  expect(edited, 'premise: the sample holds the task to edit').toBeGreaterThan(0)
  await openThroughIc1(page, ERP, original)
  const held: GrsDocument = await page.evaluate(() => (window as any).grSchedulerAgentApi.readDocument(true))
  expect(held.scheduleData.tasks.some((t) => Object.keys(t.grs.passthrough ?? {}).length > 0), 'premise: items GRS does not use are held').toBe(true)
  expect(held.scheduleData.tasks.find((t) => t.uid === EDITED_UID)!.percentComplete, 'IMPS-469: reading MSPDI keeps the 100 Microsoft Project wrote').toBe(100)
  const unedited = await mspdiDifferences(page, original, await exportMspdiByUi(page), true)
  expect(unedited.filter((line) => line.includes('/PercentComplete')), 'IMPS-469: an unedited task writes its percent complete back as read').toEqual([])
  await dismissStandingNotification(page, 'RS-77')

  await test.step('SCN-90 UC-023.OK: the author changes the finish of the task to 2027-01-11 in the Properties Panel (PR-47)', async () => {
    await press(page, 'IC-7')
    const plan = (await figureBox(page, 'task-' + EDITED_UID + '-plan'))!
    await page.mouse.dblclick(plan.x + Math.min(plan.w / 2, 20), plan.y + plan.h / 2)
    await settle(page)
    await page.fill('[data-role="Properties Panel"] input[data-field-row="PR-47"] >> nth=0', NEW_FINISH)
    await page.keyboard.press('Tab')
    await settle(page)
    expect((await readDocument(page)).scheduleData.tasks.find((t) => t.uid === EDITED_UID)!.finish.slice(0, 10)).toBe(NEW_FINISH)
  })

  await test.step('SCN-90 UC-023.OK: the written MSPDI differs from the imported file only in the values of the edited task, and its finish is 2027-01-11', async () => {
    const written = await exportMspdiByUi(page)
    const differences = (await mspdiDifferences(page, original, written, true)).filter((line) => !unedited.includes(line))
    const inTheTask = '/Tasks[0]/Task[' + String(edited) + ']/'
    expect(differences.filter((line) => !line.startsWith(inTheTask)), 'FR-021: everything outside the edited task comes back as it was read').toEqual([])
    expect(
      differences.map((line) => line.slice(inTheTask.length)).sort(),
      'FR-021: the edited task differs only where FR-012, EX-11 and EX-12 say',
    ).toEqual([...EDITED_TASK_CHANGES].sort())
    const task = [...written.matchAll(/<Task>[\s\S]*?<\/Task>/g)][edited]?.[0] ?? ''
    expect(task, 'EX-11: the ConstraintDate is the exported Start').toContain('<ConstraintDate>' + EDITED_START + '</ConstraintDate>')
    expect(task, 'EX-11: the exported Start').toContain('<Start>' + EDITED_START + '</Start>')
  })
})
