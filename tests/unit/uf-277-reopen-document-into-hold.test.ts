// File: uf-277-reopen-document-into-hold.test: UF-277 reopenDocumentIntoHold: a reopen reads the opened file again only while one is held, through the reopen route (OP-13).

import { describe, expect, it } from 'vitest'

import type { FileStore, OpenedFileState, OpenRoute } from '../../src/adapter/file-gateway/file-store'
import { reopenDocumentIntoHold } from '../../src/framework/single-html-shell/document-open-flow'

interface Reopening {
  readonly routes: readonly OpenRoute[]
  readonly faults: number
}

/** @purity non-pure */
async function reopenedWith(state: OpenedFileState): Promise<Reopening> {
  const routes: OpenRoute[] = []
  let faults = 0
  const store = {
    readOpenedFileState: async () => state,
    readFileToOpen: async (route: OpenRoute) => {
      routes.push(route)
      return { ok: false, fault: { reason: 'readBroke', what: 'test' } }
    },
  } as unknown as FileStore
  const hands = {
    readHeld: () => ({ document: null }),
    raiseNotification: () => undefined,
    raiseFileFault: () => void (faults += 1),
  }
  await reopenDocumentIntoHold(hands as never, {} as never, store)
  return { routes, faults }
}

// Spec: OP-13
describe('a reopen reads the held file again, and only a held file', () => {
  it('no file is held: nothing is read and no fault is told', async () => {
    expect(await reopenedWith({ kind: 'none' })).toEqual({ routes: [], faults: 0 })
  })

  it('a writable file is held: the file is read once, through the reopen route', async () => {
    expect(await reopenedWith({ kind: 'writable', fileName: 'a.json' })).toEqual({ routes: ['reopen'], faults: 1 })
  })

  it('a held file whose permission was lost is still read, so the reading tells the fault', async () => {
    expect(await reopenedWith({ kind: 'permissionLost', fileName: 'a.json' })).toEqual({ routes: ['reopen'], faults: 1 })
  })
})
