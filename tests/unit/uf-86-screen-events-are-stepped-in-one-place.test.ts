// UF-86 screen-values: an event is stepped by the shared step or by one hand-written step, never both and never by two files (CR-928, SF-12).

import { describe, expect, it } from 'vitest'

import { SCREEN_ARMING_AND_CURSORS_TABLE_EVENTS, screenArmingAndCursorHandlersOf } from '../../src/use-case/advance-screen-session/screen-arming-and-cursors'
import { SCREEN_DISPLAY_TABLE_EVENTS, screenDisplayHandlersOf } from '../../src/use-case/advance-screen-session/screen-display'
import { SCREEN_DRAFTS_TABLE_EVENTS, screenDraftHandlersOf } from '../../src/use-case/advance-screen-session/screen-drafts'
import { SCREEN_SURFACES_TABLE_EVENTS, screenSurfaceHandlersOf } from '../../src/use-case/advance-screen-session/screen-surfaces'
import type { ScreenFileTools } from '../../src/use-case/advance-screen-session/screen-values'
import { SCREEN_WINDOWS_TABLE_EVENTS, screenWindowHandlersOf } from '../../src/use-case/advance-screen-session/screen-windows'
import { textEntrySurfaceHandlersOf, type TextEntrySurfaceTools } from '../../src/use-case/advance-screen-session/text-entry-surfaces'

// Why: the five factories only read the tools they are given when a step runs, so an empty object builds the tables.
const NO_TOOLS = {} as unknown as ScreenFileTools

const FILES: readonly { readonly name: string; readonly tableEvents: readonly string[]; readonly handlerEvents: readonly string[] }[] = [
  { name: 'screen-windows', tableEvents: SCREEN_WINDOWS_TABLE_EVENTS, handlerEvents: Object.keys(screenWindowHandlersOf(NO_TOOLS)) },
  { name: 'screen-surfaces', tableEvents: SCREEN_SURFACES_TABLE_EVENTS, handlerEvents: Object.keys(screenSurfaceHandlersOf(NO_TOOLS)) },
  { name: 'screen-drafts', tableEvents: SCREEN_DRAFTS_TABLE_EVENTS, handlerEvents: Object.keys(screenDraftHandlersOf(NO_TOOLS)) },
  { name: 'screen-arming-and-cursors', tableEvents: SCREEN_ARMING_AND_CURSORS_TABLE_EVENTS, handlerEvents: Object.keys(screenArmingAndCursorHandlersOf(NO_TOOLS)) },
  { name: 'screen-display', tableEvents: SCREEN_DISPLAY_TABLE_EVENTS, handlerEvents: Object.keys(screenDisplayHandlersOf(NO_TOOLS)) },
]

const TEXT_ENTRY_EVENTS = Object.keys(textEntrySurfaceHandlersOf({} as unknown as TextEntrySurfaceTools))

describe('UF-86 an event of the screen values is stepped in exactly one place', () => {
  // Spec: SF-12
  it('Given the five table-event lists, When they are read together, Then no event is in two lists', () => {
    const all = FILES.flatMap((file) => [...file.tableEvents])
    expect(all.filter((event, at) => all.indexOf(event) !== at)).toEqual([])
  })

  // Spec: SF-12
  it('Given a file that moved an event to the shared step, When its hand-written steps are read, Then it holds no step for that event', () => {
    const both = FILES.flatMap((file) => file.tableEvents.filter((event) => file.handlerEvents.includes(event)).map((event) => `${file.name}: ${event}`))
    expect(both).toEqual([])
  })

  // Spec: SF-12
  it('Given a listed event, When every hand-written table is read, Then no hand-written table of any file keeps a step for it', () => {
    const handled = new Set([...FILES.flatMap((file) => file.handlerEvents), ...TEXT_ENTRY_EVENTS])
    const kept = FILES.flatMap((file) => file.tableEvents.filter((event) => handled.has(event)).map((event) => `${file.name}: ${event}`))
    expect(kept).toEqual([])
  })

  // Spec: SF-12
  it('Given the hand-written tables, When they are read together, Then no event has a step in two files', () => {
    const all = [...FILES.flatMap((file) => file.handlerEvents), ...TEXT_ENTRY_EVENTS]
    expect(all.filter((event, at) => all.indexOf(event) !== at)).toEqual([])
  })
})
