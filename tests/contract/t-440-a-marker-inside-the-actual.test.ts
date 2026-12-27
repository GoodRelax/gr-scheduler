// File: t-440-a-marker-inside-the-actual.test: FR-105 table T-440, row IMPS-1627: the left half of a marker standing inside the actual answers the actual start.

import { describe, expect, it } from 'vitest'

import { actualOf, answerAt, boxOf, markerOf, sceneOf, STARTED_UID } from '../unit/cr-430-scene'
import { RATIO, stored } from '../unit/cr-430-cross-section-scene'

// Spec: S-584
const EDGE_GAP = stored('S-584') * RATIO

describe('T-440 IMPS-1627', () => {
  // Spec: IMPS-1627
  it('rectangle: inside the actual, the left half of the marker answers the actual start (GA-3), the right half the marker (GA-18)', () => {
    const scene = sceneOf('rectangle', { scheduleCanvasElements: { isProgressStatusMarkVisible: true } })
    const actual = boxOf(actualOf(scene.started))
    const marker = markerOf(scene.started)
    expect(marker, 'premise: a marker is drawn').not.toBeNull()
    const { center, radius } = marker as { center: { x: number; y: number }; radius: number }
    expect(center.x - radius, 'premise: the marker stands inside the actual (LP-1)').toBeCloseTo(actual.left + EDGE_GAP, 6)
    const halves = { left: new Set<string>(), right: new Set<string>() }
    for (let dx = 0.5; dx <= radius * 0.95; dx += 0.5) {
      for (let y = Math.max(actual.top, center.y - radius) + 0.25; y < Math.min(actual.bottom, center.y + radius); y += 0.5) {
        if (dx * dx + (y - center.y) ** 2 > (radius * 0.95) ** 2) continue
        const left = answerAt(scene, center.x - dx, y)
        const right = answerAt(scene, center.x + dx, y)
        halves.left.add(`${left.grab}/${left.taskUid}`)
        halves.right.add(`${right.grab}/${right.taskUid}`)
      }
    }
    expect([...halves.left]).toEqual([`GA-3/${STARTED_UID}`])
    expect([...halves.right]).toEqual([`GA-18/${STARTED_UID}`])
  })
})
