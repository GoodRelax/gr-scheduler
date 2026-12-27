// File: dfc-991-the-task-group-boxes-are-measured-by-the-renderer.test: DFC-991: the drawn task group boxes of the Task Group Panel are published by ScreenRenderer (PI-37) and are the boxes the screen draws (SC-1, FR-098).

import { readRepoFile } from '../spec-files'
import { join } from 'node:path'

import { afterEach, describe, expect, it } from 'vitest'

import * as screenRenderer from '../../src/adapter/screen-renderer/screen-renderer'
import { unbroken } from '../contract/spec-table'
import { taskGroupDocument, shell, type ShellBench } from './cr-541-stage'

const PUBLISHED = unbroken(readRepoFile(join(process.cwd(), 'docs', 'spec', '_assets', 'tbl-published-entries.md'), 'utf8'))

const benches: ShellBench[] = []
afterEach(() => {
  for (const one of benches.splice(0)) one.restore()
})

const piRow = (id: string): string => PUBLISHED.split('\n').find((line) => line.startsWith(`| ${id} |`)) ?? ''

// Spec: PI-37, T-064, SC-1, FR-098
describe('PI-37 (DFC-991) -- ScreenRenderer publishes onScreenTaskGroupBoxesOf', () => {
  it('table T-064 lists onScreenTaskGroupBoxesOf on the ScreenRenderer row, and the component exports it', () => {
    expect(piRow('PI-37')).toContain('ScreenRenderer')
    expect(PUBLISHED).toContain('onScreenTaskGroupBoxesOf')
    expect(typeof (screenRenderer as Record<string, unknown>)['onScreenTaskGroupBoxesOf']).toBe('function')
  })

  it('SC-1 / FR-098: the boxes it measures are the boxes the Task Group Panel draws for the same frame', () => {
    const built = shell(taskGroupDocument([{ id: 'g1', parentId: null }, { id: 'g2', parentId: null }, { id: 'g3', parentId: null }]))
    benches.push(built)
    const frame = built.loop.current()
    expect(frame, 'premise: a frame was drawn').not.toBeNull()
    const measured = screenRenderer.onScreenTaskGroupBoxesOf(frame!.layout, frame!.regions)
    expect(measured.map((one) => one.taskGroupId)).toEqual(['g1', 'g2', 'g3'])
    const drawn = built.last().taskGroupPanel.titles
    for (const one of measured) {
      const title = drawn.find((entry) => entry.taskGroupId === one.taskGroupId)
      expect(title, `the panel draws ${one.taskGroupId}`).toBeDefined()
      expect(title?.box, `the box of ${one.taskGroupId}`).toEqual(one.box)
    }
  })
})
