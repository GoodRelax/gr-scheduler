// File: uf-297-planned-batch.test: UF-297: withPageExpansions expands zoomToFit and the vertical zoom, and keeps each planned command's sent index.

import { describe, expect, it } from 'vitest'

import { plannedAsSent, withPageExpansions, type VerticalZoomCommand } from '../../src/adapter/agent-api-endpoint/planned-batch'
import type { DocumentCommand } from '../../src/use-case/apply-document-change/apply-document-change'

const title = (text: string): DocumentCommand => ({ type: 'editProject', set: { title: text } }) as DocumentCommand
const FIT = { type: 'zoomToFit' } as DocumentCommand
const ZOOM_IN = { type: 'verticalZoomIn' } as DocumentCommand
const ZOOM_TO = { type: 'verticalZoomTo', ratio: 2 } as unknown as DocumentCommand
const fitWrite = { type: 'editDocumentSettings', set: { dayWidthPx: 12 } } as unknown as DocumentCommand
const zoomWrite = (ratio: number): DocumentCommand => ({ type: 'editVerticalZoom', set: { verticalZoom: { ratio } } }) as unknown as DocumentCommand

// Spec: CM-102, CM-117, CM-118, CM-119, AV-22
describe('withPageExpansions', () => {
  it('Given no zoomToFit and no vertical zoom, Then the batch is planned as sent and the page is not asked', () => {
    const commands = [title('a'), title('b')]
    const asked: string[] = []
    const page = { pageFitWrites: () => (asked.push('fit'), null), pageVerticalZoomWrites: () => (asked.push('zoom'), null) }
    expect(withPageExpansions(page, commands)).toEqual({ ok: true, batch: plannedAsSent(commands) })
    expect(plannedAsSent(commands).sentIndexOfPlanned).toEqual([0, 1])
    expect(asked).toEqual([])
  })

  it('Given a fit and a vertical zoom among writes, Then each expands in place and every part keeps the index it was sent at', () => {
    const commands = [title('a'), FIT, ZOOM_IN, title('b')]
    const outcome = withPageExpansions({ pageFitWrites: () => [fitWrite, fitWrite], pageVerticalZoomWrites: () => [zoomWrite(1.25)] }, commands)
    expect(outcome).toEqual({
      ok: true,
      batch: { sent: commands, planned: [title('a'), fitWrite, fitWrite, zoomWrite(1.25), title('b')], sentIndexOfPlanned: [0, 1, 1, 2, 3] },
    })
  })

  it('Given two zoomToFit, Then the page is asked for the fit once and both expand to it', () => {
    let asked = 0
    const outcome = withPageExpansions({ pageFitWrites: () => (asked++, [fitWrite]) }, [FIT, FIT])
    expect(asked).toBe(1)
    expect(outcome.ok && outcome.batch.sentIndexOfPlanned).toEqual([0, 1])
  })

  it('Given each vertical zoom, Then the page is asked with that command', () => {
    const seen: VerticalZoomCommand[] = []
    withPageExpansions({ pageVerticalZoomWrites: (command) => (seen.push(command), [zoomWrite(1)]) }, [ZOOM_IN, title('a'), ZOOM_TO])
    expect(seen).toEqual([ZOOM_IN, ZOOM_TO])
  })

  it('Given a page that cannot draw the vertical zoom, Then the batch names the sent index of that zoom', () => {
    expect(withPageExpansions({ pageVerticalZoomWrites: () => null }, [title('a'), ZOOM_IN])).toEqual({ ok: false, undrawnIndex: 1 })
    expect(withPageExpansions({}, [ZOOM_TO])).toEqual({ ok: false, undrawnIndex: 0 })
  })

  it('Given a page with no fit, Then zoomToFit goes on as it was sent', () => {
    const outcome = withPageExpansions({ pageFitWrites: () => null }, [FIT, title('a')])
    expect(outcome).toEqual({ ok: true, batch: { sent: [FIT, title('a')], planned: [FIT, title('a')], sentIndexOfPlanned: [0, 1] } })
  })
})
