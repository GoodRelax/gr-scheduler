// File: cr-977-the-converter-link-opens-a-new-tab.contract.test: Contract tests: the refusal of an older document links to the converter page in a new tab (IMPS-2380, SCN-751).

import { describe, expect, it } from 'vitest'

import { notificationElement } from '../../src/framework/dom-screen-surface/notifications-drawing'
import { readRepoFile } from '../spec-files'
import { CONVERTER_ADDRESS, CONVERTER_URL_SEAT } from '../fixtures/download-address'
import { descendants, stage, type FakeElement } from '../fixtures/fake-browser'
import { UTF8, shellStage } from './cr-610-file-flow-stage'

const ALPHA_FILE = 'tests/fixtures/alpha/sample-small-website-renewal.ja.json'

// Spec: IMPS-2380, RS-91, S-638
describe('SCN-751 -- the refusal of an older document links to the converter page', () => {
  it('SCN-751: an alpha document is refused -> RS-91 is drawn -> its one link opens S-638 in a new tab, with no opener and no referrer', async () => {
    const built = await shellStage()
    await built.open(built.file('old.json', UTF8.encode(readRepoFile(ALPHA_FILE, 'utf8'))))
    const told = built.last().notifications.filter((one) => one.raisedNotifications.some((two) => two.reason === 'RS-91'))
    expect(told).toHaveLength(1)

    const drawn = notificationElement(stage().host as unknown as Document, told[0]!) as unknown as FakeElement
    const links = descendants(drawn).filter((one) => one.getAttribute('href') !== null)
    expect(links).toHaveLength(1)
    expect(links[0]?.getAttribute('href')).toBe(CONVERTER_ADDRESS)
    expect(links[0]?.textContent).toBe(CONVERTER_ADDRESS)
    expect(links[0]?.getAttribute('target')).toBe('_blank')
    expect((links[0]?.getAttribute('rel') ?? '').split(' ').sort()).toEqual(['noopener', 'noreferrer'])
    expect(descendants(drawn).some((one) => one.textContent.includes(CONVERTER_URL_SEAT))).toBe(false)
  })
})
