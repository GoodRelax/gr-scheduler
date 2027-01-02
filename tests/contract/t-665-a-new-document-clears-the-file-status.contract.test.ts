// File: t-665-a-new-document-clears-the-file-status.contract.test: T-665 spec-only case: after a new document is started, both lines of the header file status go back to the not-yet-written side

import { describe, expect, it } from 'vitest'

import { oneByRole } from '../fixtures/fake-browser'
import { partName, shellStage, surfaceOfEntrance, templateDocument, type ShellStage } from './cr-610-file-flow-stage'

const NAME = partName('U-58')
const SAVED_AT = partName('U-59')
const NEW_DOCUMENT = 'IC-98'

const upperText = (built: ShellStage): string => oneByRole(built.domRoot(), NAME).textContent.trim()
const lowerText = (built: ShellStage): string => oneByRole(built.domRoot(), SAVED_AT).textContent.trim()

describe('IMPS-1056 -- a new document leaves the file status as never written', () => {
  // Spec: IMPS-1056
  it('after a save the lines name the file and its time; after IC-98 the name is empty and the lower line is the HS-5 words', async () => {
    const built = await shellStage({ document: templateDocument(), dom: true })
    built.browser.toSave.push(built.file('chosen.json', new Uint8Array(0)))
    await built.save()
    expect(built.written, 'premise: the save wrote the file').toEqual(['chosen.json'])
    await built.repaint()
    expect(upperText(built), 'premise: the upper line names the file').toContain('chosen')
    const neverSaved = built.last().appHeaderItems.fileNeverSavedText
    expect(lowerText(built), 'premise: the lower line holds the time').not.toBe(neverSaved)
    await built.press(surfaceOfEntrance(NEW_DOCUMENT), NEW_DOCUMENT)
    await built.repaint()
    expect(built.loop.document().scheduleData.tasks ?? [], 'premise: the document was replaced by the empty one').toHaveLength(0)
    expect(upperText(built)).toBe('')
    expect(lowerText(built)).toBe(neverSaved)
  })
})
