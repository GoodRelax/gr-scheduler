// File: cr-896-scn-124-the-lines-are-chosen-as-t-303-says.test: CR-896 / SCN-124, IMPS-2073 .. IMPS-2077: the lines a held shape set draws at each view place are the lines drawn before.

import { readFileSync } from 'node:fs'

import { describe, expect, it } from 'vitest'

import { emptySelection } from '../../src/entity/document-model/selection/selection'
import { drawnPictureHoldOf, type DrawnPicture, type PictureInputs } from '../../src/framework/single-html-shell/drawn-picture-hold'
import { lineDigestOf, routeDigestOf, SCENES, viewPlacesOf, type Scene, type ViewPlace } from './cr-896-scene'

interface RecordedPlace {
  readonly place: string
  readonly total: number
  readonly lines: readonly string[]
  readonly digest: string
  readonly routes: string
}

// Why: made as develop 26e38174 made it (the shapes laid afresh at each place, not held); remade for CR-909's name widths.
// Why: remade for CR-958 (IMPS-2360): the diamonds of 17:00 moved to the right line of their day. Compared line by line with the spec
// branch's code, every line that moved (13 in each scene's first place) starts or ends at a milestone; the lines between bars kept every point.
const RECORD = JSON.parse(readFileSync('tests/fixtures/cr-896-dependency-lines-golden.json', 'utf8')) as Record<string, {
  readonly landedKeys: readonly string[]
  readonly places: readonly RecordedPlace[]
}>

const NOTHING_CHOSEN = emptySelection()

const inputsAt = (scene: Scene, place: ViewPlace, landedLink: PictureInputs['landedLink'] = null): PictureInputs => ({
  schedule: scene.schedule,
  settings: place.settings,
  regions: place.regions,
  taskGroupControlsHeightPx: undefined,
  selection: NOTHING_CHOSEN,
  dualCursor: null,
  delayDiagnosis: undefined,
  parentTaskFamilies: null,
  shownTaskUids: scene.shownTaskUids,
  landedLink,
})

const keyOf = (line: { readonly predecessorUid: number; readonly successorUid: number }): string => `${line.predecessorUid}>${line.successorUid}`

const linkOf = (key: string): { readonly predecessorUid: number; readonly successorUid: number } => {
  const [predecessorUid, successorUid] = key.split('>').map(Number)
  return { predecessorUid: predecessorUid!, successorUid: successorUid! }
}

// Spec: SCN-124, T-303, CE-1, EL-1, EL-3, EL-6, EL-9, EL-19
describe.each(SCENES)('SCN-124 -- $name: a scroll and a pan keep the shapes and draw the recorded lines', (scene) => {
  const record = RECORD[scene.name]!
  const places = viewPlacesOf(scene)

  it('premise: the record holds every view place, and both kinds of line are drawn somewhere', () => {
    expect(places.map((one) => one.name)).toEqual(record.places.map((one) => one.place))
    const drawn = record.places.flatMap((one) => one.lines.map((line) => line.split(' ')[1]))
    for (const elision of ['EL-3', 'EL-4', 'EL-5']) expect(drawn, elision).toContain(elision)
  })

  it('IMPS-2076, EL-1, EL-3 .. EL-6, EL-9: at every place the frame draws the recorded lines with the recorded points', () => {
    const drawnPictureAt = drawnPictureHoldOf()
    let first: DrawnPicture | null = null
    places.forEach((place, at) => {
      const picture = drawnPictureAt(inputsAt(scene, place))
      first ??= picture
      const want = record.places[at]!
      expect(picture.scheduleGeometry, `IMPS-2073 / CE-1: the shapes are held at ${place.name}`).toBe(first.scheduleGeometry)
      expect(picture.scheduleGeometry.dependencies.length, place.name).toBe(want.total)
      const drawn = picture.geometry.dependencies.filter((line) => line.elision !== 'EL-6')
      expect(drawn.map((line) => `${keyOf(line)} ${line.elision}`), place.name).toEqual(want.lines)
      expect(lineDigestOf(drawn), place.name).toBe(want.digest)
    })
  })

  it('EL-19, IMPS-2075: the landed line is routed whole at every place as it was', () => {
    const drawnPictureAt = drawnPictureHoldOf()
    places.forEach((place, at) => {
      const every = drawnPictureAt(inputsAt(scene, place)).geometry.everyDependency ?? []
      const order = new Map(every.map((line, index) => [keyOf(line), index]))
      const keys = record.landedKeys.filter((key) => order.has(key)).sort((a, b) => order.get(a)! - order.get(b)!)
      const routes = keys.map((key) => {
        const line = drawnPictureAt(inputsAt(scene, place, linkOf(key))).geometry.dependencies.find((one) => keyOf(one) === key)
        expect(line, `${key} at ${place.name}`).toBeDefined()
        return line!
      })
      expect(routeDigestOf(routes), place.name).toBe(record.places[at]!.routes)
    })
  })
})
