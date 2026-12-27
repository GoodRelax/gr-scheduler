// File: dfc-4032-rs-98-puts-the-count-in-its-words.contract.test: DFC-4032 (spec-only): RS-98 puts the number of dropped hyperlinks into its own words, in place of {count}.

import { describe, expect, it } from 'vitest'

import type { Notification } from '../../src/adapter/screen-renderer/screen-renderer'
import { mspdiTask, mspdiText } from '../unit/cr-646-stage'
import { OPEN_CHOOSER, UTF8, reasonWords, shellStage, type ShellStage } from './cr-610-file-flow-stage'

const RS_98 = 'RS-98'
const COUNT_SLOT = '{count}'
const LINKED = (address: string): string => `<Hyperlink>Spec page</Hyperlink><HyperlinkAddress>${address}</HyperlinkAddress>`

/** @purity pure */
function mspdiWith(addresses: readonly string[]): string {
  return mspdiText({
    tasks: addresses.map((address, at) => mspdiTask(at + 1, '2026-04-06T08:00:00', '2026-04-10T17:00:00', LINKED(address))).join(''),
  })
}

/** @purity non-pure */
async function imported(addresses: readonly string[]): Promise<ShellStage> {
  const built = await shellStage()
  await built.open(built.file('linked.xml', UTF8.encode(mspdiWith(addresses))))
  if (built.last().openModal !== null) {
    await built.press(OPEN_CHOOSER(), 'IC-71')
    if (built.last().confirmation !== null) await built.answer('proceed')
  }
  return built
}

/** @purity pure */
function rs98Of(notifications: readonly Notification[]): readonly Notification[] {
  return notifications.filter((one) => one.raisedNotifications.some((raised) => raised.reason === RS_98))
}

// Spec: IMPS-2033, RS-98, NT-3, JDG-4568
describe('DFC-4032 -- RS-98 tells the number inside its words, not after them', () => {
  it.each([
    [['javascript:alert(1)', 'https://example.com/b'], 1],
    [['javascript:alert(1)', ' VBScript:x'], 2],
  ])('dropping %j tells %i in the words, and draws no number after them', async (addresses, count) => {
    const built = await imported(addresses)
    const told = rs98Of(built.last().notifications)
    expect(told, 'IMPS-2033: RS-98 was not told once').toHaveLength(1)
    const [notification] = told
    expect(notification?.raisedNotifications[0]?.affectedCount, 'IMPS-2033: the raised RS-98 lost its count').toBe(count)
    expect(notification?.text, 'DFC-4032: the words of RS-98 do not hold the count').toBe(reasonWords(RS_98).text.ja.replace(COUNT_SLOT, String(count)))
    expect(notification?.text.includes(COUNT_SLOT), 'DFC-4032: {count} is shown as written').toBe(false)
    expect(notification?.affectedCount, 'DFC-4032: the count is drawn again after the words').toBeNull()
  })
})
