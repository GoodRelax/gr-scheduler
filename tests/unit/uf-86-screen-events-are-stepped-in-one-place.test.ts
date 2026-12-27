// File: uf-86-screen-events-are-stepped-in-one-place.test: UF-86 screen-values: every event is stepped by the one shared step, and the parts it needs sit in exactly one of the five files (CR-928, SF-12).

import { describe, expect, it } from 'vitest'

import { SCREEN_ARMING_AND_CURSORS_TABLE_EVENTS } from '../../src/use-case/advance-screen-session/screen-arming-and-cursors'
import { SCREEN_DISPLAY_TABLE_EVENTS } from '../../src/use-case/advance-screen-session/screen-display'
import { SCREEN_DRAFTS_TABLE_EVENTS } from '../../src/use-case/advance-screen-session/screen-drafts'
import { SCREEN_SURFACES_TABLE_EVENTS } from '../../src/use-case/advance-screen-session/screen-surfaces'
import { SCREEN_WINDOWS_TABLE_EVENTS } from '../../src/use-case/advance-screen-session/screen-windows'
import { readStateMachineView } from '../contract/state-machine-manuscript'

type RawRegion = { readonly region: string; readonly events: readonly { readonly key: string }[] }

const SCREEN_EVENTS = (readStateMachineView() as { readonly regions: readonly RawRegion[] }).regions
  .find((region) => region.region === 'screen')
  ?.events.map((event) => event.key) ?? []

const FILES: readonly { readonly name: string; readonly tableEvents: readonly string[] }[] = [
  { name: 'screen-windows', tableEvents: SCREEN_WINDOWS_TABLE_EVENTS },
  { name: 'screen-surfaces', tableEvents: SCREEN_SURFACES_TABLE_EVENTS },
  { name: 'screen-drafts', tableEvents: SCREEN_DRAFTS_TABLE_EVENTS },
  { name: 'screen-arming-and-cursors', tableEvents: SCREEN_ARMING_AND_CURSORS_TABLE_EVENTS },
  { name: 'screen-display', tableEvents: SCREEN_DISPLAY_TABLE_EVENTS },
]

describe('UF-86 an event of the screen values has its parts in exactly one file', () => {
  // Spec: SF-12
  it('Given the five event lists, When they are read together, Then no event is in two lists', () => {
    const all = FILES.flatMap((file) => [...file.tableEvents])
    expect(all.filter((event, at) => all.indexOf(event) !== at)).toEqual([])
  })

  // Spec: SF-12, T-280
  it('Given the events of table T-280, When the five lists are read, Then each event is in a list and no list names another event', () => {
    expect(SCREEN_EVENTS.length).toBeGreaterThan(0)
    const listed = new Set(FILES.flatMap((file) => file.tableEvents))
    expect(SCREEN_EVENTS.filter((event) => !listed.has(event))).toEqual([])
    expect([...listed].filter((event) => !SCREEN_EVENTS.includes(event))).toEqual([])
  })
})
