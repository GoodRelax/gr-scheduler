// File: uc-012-let-an-ai-agent-edit.test: Use-case test for UC-012 (let an AI agent edit), table T-334 row VT-1.
import { expect, test, type Page } from '@playwright/test'
import { VIEWPORT, icon, launch, press, readDocument, settle } from './uc-harness'

// Spec: UC-012
test.use({ viewport: VIEWPORT, locale: 'en-US' })

const TASK = 16
const call = <T>(page: Page, body: string, arg?: unknown): Promise<T> =>
  page.evaluate(
    ({ body, arg }) => {
      try {
        return { threw: false, value: new Function('api', 'arg', body)((window as any).grSchedulerAgentApi, arg) }
      } catch (error) {
        return { threw: true, value: String(error) }
      }
    },
    { body, arg },
  ) as Promise<T>

type Outcome = { threw: boolean; value: any }

// Spec: SCN-46, SCN-47, SCN-48, SCN-51, UC-012, FR-028, FR-064, T-035, AG-1, AG-2, AG-3, AG-4, AG-9a, FR-065, AM-1, AM-7
test('SCN-46 SCN-47 SCN-48 SCN-51 UC-012 let an AI agent edit (FR-028, FR-064 T-035 AG-1 AG-2 AG-3 AG-4 AG-9a, FR-065, AM-1..AM-7) @UC-012.OK @UC-012.RJ1', async ({ page }) => {
  await launch(page)

  await test.step('SCN-48 UC-012.OK: until a person turns it on, the Agent API is not exposed (FR-065)', async () => {
    expect(await page.evaluate(() => typeof (window as any).grSchedulerAgentApi)).toBe('undefined')
  })

  await test.step('SCN-46 UC-012.OK: a person turns the Agent API on, and it shows as on (IC-20, FR-065)', async () => {
    await press(page, 'IC-20')
    expect(await page.evaluate(() => typeof (window as any).grSchedulerAgentApi)).toBe('object')
    // Why: no GoodRelax Scheduler Relay took this page, so on shows as the dot, not the pressed look (IMPS-1068, CR-890, BGQA65).
    await expect(page.locator(icon('IC-20'))).toHaveAttribute('data-pressed', 'false')
    await expect(page.locator(`${icon('IC-20')} [data-agent-api-unlinked-dot="true"]`)).toHaveCount(1)
  })

  let stamp: Record<string, unknown> = {}
  await test.step('SCN-46 UC-012.OK: the agent reads the version and checks it knows it (AM-1, AM-4, AG-1)', async () => {
    const version = await call<Outcome>(page, 'return api.pageAgentApiVersion')
    expect(version.threw).toBe(false)
    expect(version.value).toMatch(/^(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)$/)
    stamp = (await call<Outcome>(page, 'return api.readStamp()')).value
    // Why: beta writes no null (MAPPING R1): the startup document was never saved, so it has no fileSavedAt.
    expect(Object.keys(stamp).sort()).toEqual(['documentUpdatedAt', 'lastEditedBy', 'scheduleDataUpdatedAt'])
  })

  let outcome: Outcome = { threw: false, value: null }
  await test.step('SCN-46 UC-012.OK: the agent reads the document and asks for an edit (AM-3, AG-4, AM-7)', async () => {
    const frozen = await call<Outcome>(page, 'const d = api.readDocument(); try { d.scheduleData.tasks[0].name = "tampered" } catch (e) {} return api.readDocument().scheduleData.tasks[0].name !== "tampered"')
    expect(frozen.value).toBe(true)
    outcome = await call<Outcome>(page, 'return api.applyCommands({ expectedStamp: arg, commands: [{ type: "editTask", taskUid: ' + TASK + ', set: { name: "Renamed by agent" } }] })', stamp)
  })

  await test.step('SCN-46 UC-012.OK: GRS answers with a value, not an exception, and the edit is in the document (AM-7, FR-028)', async () => {
    expect(outcome.threw).toBe(false)
    expect(outcome.value.isAccepted).toBe(true)
    expect(outcome.value.stamp).not.toEqual(stamp)
    expect((await readDocument(page)).scheduleData.tasks.find((t) => t.uid === TASK)!.name).toBe('Renamed by agent')
    await settle(page)
    await expect(page.locator('[data-figure="task-' + TASK + '-label"]')).toHaveText(/^Renamed by agent/)
  })

  await test.step('SCN-47 UC-012.RJ1: a refused request comes back as a structured refusal that can be retried as it is (AG-2, AG-3, AG-9a)', async () => {
    const before = JSON.stringify((await readDocument(page)).scheduleData)
    const stale = await call<Outcome>(page, 'return api.applyCommands({ expectedStamp: arg, commands: [{ type: "editTask", taskUid: ' + TASK + ', set: { name: "Stale write" } }] })', stamp)
    expect(stale.threw).toBe(false)
    expect(stale.value.isAccepted).toBe(false)
    expect(stale.value.refusal.member).toBeTruthy()
    expect(stale.value.refusal.reason).toBeTruthy()
    expect(stale.value.refusal.stamp).toEqual((await call<Outcome>(page, 'return api.readStamp()')).value)
    // Why: AV-3 carries the current stamp and never the document (CR-796); the caller reads again what it needs.
    expect(stale.value.refusal.document).toBeUndefined()
    expect(JSON.stringify((await readDocument(page)).scheduleData)).toBe(before)
    const mixed = await call<Outcome>(page, 'return api.applyCommands({ expectedStamp: arg, commands: [{ type: "editTask", taskUid: ' + TASK + ', set: { name: "Half" } }, { type: "editTask", taskUid: 987654, set: { name: "Nobody" } }] })', stale.value.refusal.stamp)
    expect(mixed.threw).toBe(false)
    expect(mixed.value.isAccepted).toBe(false)
    expect(JSON.stringify((await readDocument(page)).scheduleData)).toBe(before)
    const retried = await call<Outcome>(page, 'return api.applyCommands({ expectedStamp: arg, commands: [{ type: "editTask", taskUid: ' + TASK + ', set: { name: "Retried" } }] })', stale.value.refusal.stamp)
    expect(retried.value.isAccepted).toBe(true)
    expect((await readDocument(page)).scheduleData.tasks.find((t) => t.uid === TASK)!.name).toBe('Retried')
  })
})
