// File: dfc-4173-a-notification-box-wraps-an-address-to-fit-the-screen.contract.test: DFC-4173: an address with no break point wraps inside the notification box.

import { describe, expect, it } from 'vitest'

import { STYLE } from '../../src/framework/dom-screen-surface/dom-screen-surface'

describe('DFC-4173 the notification box stays on a narrow screen', () => {
  // Spec: NT-9, RS-103
  // Why: the layout is the browser's; anywhere, unlike break-word, also shrinks the width the box asks for at least.
  it('Given a notification holds an address with no break point, Then the box may break the address anywhere', () => {
    expect(STYLE.notification).toContain('overflow-wrap:anywhere;')
  })

  // Spec: NT-9
  it('Given the notification box, Then no width caps the box, so the box keeps to the width of the content', () => {
    expect(STYLE.notification).not.toMatch(/(^|;)(max-)?width:/)
  })
})
