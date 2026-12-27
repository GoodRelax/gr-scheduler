// File: cr-890-mark-agent-api-link.test: CR-890: markAgentApiLink tells IC-20's three looks to assistive tools and draws the dot only while unlinked (IMPS-1068).

import { describe, expect, it } from 'vitest'

import { PAINT, markAgentApiLink } from '../../src/framework/dom-screen-surface/dom-screen-surface'
import { descendants, stage, styleMap, type FakeElement } from '../fixtures/fake-browser'

/** @purity non-pure */
function marked(link: 'linked' | 'unlinked' | 'off'): FakeElement {
  const built = stage()
  const entry = built.host.createElement('button') as unknown as FakeElement
  markAgentApiLink(built.host, entry as unknown as HTMLElement, link)
  return entry
}

const dotsOf = (entry: FakeElement): FakeElement[] => descendants(entry).filter((one) => one.getAttribute('data-agent-api-unlinked-dot') === 'true')

// Spec: IMPS-1068
describe('markAgentApiLink', () => {
  it.each([
    ['linked', 'true', 0],
    ['unlinked', 'false', 1],
    ['off', 'false', 0],
  ] as const)('%s: aria-pressed and data-pressed %s, %i dot(s)', (link, pressed, dots) => {
    const entry = marked(link)
    expect(entry.getAttribute('aria-pressed')).toBe(pressed)
    expect(entry.getAttribute('data-pressed')).toBe(pressed)
    expect(dotsOf(entry)).toHaveLength(dots)
  })

  it('the dot is painted in the caution color and hidden from assistive tools', () => {
    const [dot] = dotsOf(marked('unlinked'))
    expect(styleMap(dot!).get('background')).toBe(PAINT.caution)
    expect(dot!.getAttribute('aria-hidden')).toBe('true')
  })
})
