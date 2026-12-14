// File: DomScreenSurface: the row window of a table window: which rows are drawn, their read heights and the scroll that keeps the row in view.
// @unit      UF-249  (docs/spec/05-07-design.md, table T-075)
// @component DomScreenSurface, layer Framework (table T-062)
// @purity    non-pure

import { atNextPaint } from './window-frame-drawing'

export const CELL_RULE_PX = 1

// Spec: IMPS-2059
// Why: the drawn rows from first to before last, where they stand, and each one's read height (0 while unread).
export interface RowsShown {
  readonly first: number
  readonly last: number
  readonly topPx: number
  readonly endPx: number
  readonly wholePx: number
  readonly unreadPx: number
  readonly heights: readonly number[]
}

// Why: an unread row counts the mean of the read rows, or the guess before any is read.
interface RowHeights {
  readonly read: readonly number[]
  readonly unreadPx: number
  readonly tops: readonly number[]
}

/** @purity pure */
function rowHeightsOf(read: readonly number[], guessPx: number): RowHeights {
  const known = read.filter((one) => one > 0)
  const unreadPx = known.length === 0 ? guessPx : known.reduce((sum, one) => sum + one, 0) / known.length
  const tops = [0]
  for (const one of read) tops.push((tops[tops.length - 1] ?? 0) + (one > 0 ? one : unreadPx))
  return { read, unreadPx, tops }
}

/** @purity pure */
export function unreadRowsOf(count: number, guessPx: number): RowHeights {
  return rowHeightsOf(new Array<number>(count).fill(0), guessPx)
}

/** @purity pure */
export function rowsShownOf(heights: RowHeights, first: number, last: number): RowsShown {
  const { tops } = heights
  return { first, last, topPx: tops[first] ?? 0, endPx: tops[last] ?? 0, wholePx: tops[tops.length - 1] ?? 0, unreadPx: heights.unreadPx, heights: heights.read.slice(first, last) }
}

// Spec: IMPS-2059
/** @purity pure */
export function rowsShownAtOpen(count: number, viewPx: number, guessPx: number): RowsShown {
  const heights = unreadRowsOf(count, guessPx)
  const around = rowsAround(heights, 0, viewPx)
  return rowsShownOf(heights, around.first, around.last)
}

// Spec: IMPS-2059, SV-17
// Why: no row is lower than one line of its letters and its rule; the drawn rows are read later and the height raised
// to the tallest, so a guess below every row is never drawn wrong.
/** @purity pure */
export function rowPxGuessOf(fontPx: number): number {
  return Math.floor(fontPx) + CELL_RULE_PX
}

/** @purity pure */
function rowsSeenOf(heights: RowHeights, topPx: number, viewPx: number): { readonly at: number; readonly end: number } {
  const count = heights.read.length
  const at = Math.min(rowAt(heights.tops, topPx), Math.max(0, count - 1))
  const bottom = rowAt(heights.tops, topPx + viewPx)
  const end = (heights.tops[bottom] ?? 0) < topPx + viewPx ? bottom + 1 : bottom
  return { at, end: Math.min(count, Math.max(at + 1, end)) }
}

// Why: the rows seen, and as many again above and below them.
/** @purity pure */
function rowsAround(heights: RowHeights, topPx: number, viewPx: number): { readonly first: number; readonly last: number } {
  const seen = rowsSeenOf(heights, topPx, viewPx)
  const many = seen.end - seen.at
  return { first: Math.max(0, seen.at - many), last: Math.min(heights.read.length, seen.end + many) }
}

/** @purity pure */
function rowAt(tops: readonly number[], topPx: number): number {
  let low = 0
  let high = tops.length - 1
  while (low < high) {
    const middle = Math.ceil((low + high) / 2)
    if ((tops[middle] ?? 0) <= topPx) low = middle
    else high = middle - 1
  }
  return low
}

// Spec: RW-19
/** @purity pure */
function revealedTopPx(at: number, topPx: number, viewPx: number, tops: readonly number[]): number {
  const rowTop = tops[at] ?? 0
  const rowBottom = tops[at + 1] ?? rowTop
  if (rowTop < topPx) return rowTop
  return rowBottom > topPx + viewPx ? rowBottom - viewPx : topPx
}

interface LinesRead {
  readonly rows: ReadonlyMap<number, number>
  readonly viewPx: number | null
  readonly topPx: number
}

// Spec: IMPS-2059, IMPS-2064, IMPS-2061
/** @purity semi-pure-mutable */
function linesReadIn(scroller: HTMLElement, rows: ReadonlyMap<number, number>, abovePx: number): LinesRead {
  const clientPx = Number(scroller.clientHeight) || 0
  return { rows, viewPx: clientPx > 0 ? Math.max(0, clientPx - abovePx) : null, topPx: Number(scroller.scrollTop) || 0 }
}

/** @purity pure */
function heightsAfterRead(heights: RowHeights, rows: ReadonlyMap<number, number>): RowHeights {
  const changed = [...rows].filter(([at, px]) => px > 0 && at < heights.read.length && heights.read[at] !== px)
  if (changed.length === 0) return heights
  const read = [...heights.read]
  for (const [at, px] of changed) read[at] = px
  return rowHeightsOf(read, heights.unreadPx)
}

// Why: the row at the top of the view keeps its place on the screen when the heights above it change.
/** @purity pure */
function topKept(before: RowHeights, after: RowHeights, topPx: number): number {
  if (before === after) return topPx
  const at = Math.min(rowAt(before.tops, topPx), Math.max(0, before.read.length - 1))
  return Math.max(0, Math.round((after.tops[at] ?? 0) + topPx - (before.tops[at] ?? 0)))
}

interface RowsDrawn {
  readonly shown: RowsShown
  readonly isKept: boolean
}

// Spec: IMPS-2059, IMPS-2064
// Why: null while the drawn rows cover the view in place; kept when only their place or heights moved.
/** @purity pure */
function rowsToDraw(drawn: RowsShown, heights: RowHeights, topPx: number, viewPx: number): RowsDrawn | null {
  const seen = rowsSeenOf(heights, topPx, viewPx)
  if (seen.at >= drawn.first && seen.end <= drawn.last) {
    const kept = rowsShownOf(heights, drawn.first, drawn.last)
    const isSame = kept.topPx === drawn.topPx && kept.wholePx === drawn.wholePx && kept.heights.every((one, at) => one === drawn.heights[at])
    return isSame ? null : { shown: kept, isKept: true }
  }
  const around = rowsAround(heights, topPx, viewPx)
  return { shown: rowsShownOf(heights, around.first, around.last), isKept: false }
}

// Why: a box drawn again keeps its old listener; only the box held now answers its scroll.
/** @purity non-pure */
function onScrollWhileHeld(scroller: HTMLElement, isHeld: () => boolean, scrolled: () => void): void {
  scroller.addEventListener('scroll', /** @purity non-pure */ () => {
    if (isHeld()) scrolled()
  })
}

interface RowWindowWays {
  readonly keepsRows: boolean
  readonly write: (shown: RowsShown, isKept: boolean) => void
  readonly rowsReadIn: (scroller: HTMLElement, shown: RowsShown) => ReadonlyMap<number, number>
  readonly abovePxIn: (scroller: HTMLElement) => number
  readonly unreadViewPx: number | null
  readonly onMoved: () => void
}

interface RowWindowState {
  heights: RowHeights
  viewPx: number | null
  shown: RowsShown
  scroller: HTMLElement | null
  revealAt: number | null
  isReadOwed: boolean
  isScrolled: boolean
}

/** @purity non-pure */
function rowsDrawnAt(state: RowWindowState, ways: RowWindowWays, topPx: number, isForced: boolean): boolean {
  const view = state.viewPx ?? ways.unreadViewPx
  if (view === null) return false
  const around = rowsAround(state.heights, topPx, view)
  const drawn = isForced ? null : rowsToDraw(state.shown, state.heights, topPx, view)
  const next = isForced || (drawn?.isKept === true && !ways.keepsRows) ? { shown: rowsShownOf(state.heights, around.first, around.last), isKept: false } : drawn
  if (next === null) return false
  state.shown = next.shown
  ways.write(next.shown, next.isKept)
  if (!next.isKept) rowsReadOwed(state, ways)
  return true
}

// Why: a scroll writes nothing; the next paint reads first and writes after (atNextPaint), then tells the shell once.
/** @purity non-pure */
function rowsReadOwed(state: RowWindowState, ways: RowWindowWays): void {
  if (!state.isReadOwed) atNextPaint(() => rowsReadAtPaint(state, ways))
  state.isReadOwed = true
}

/** @purity non-pure */
function rowsReadAtPaint(state: RowWindowState, ways: RowWindowWays): (() => void) | void {
  state.isReadOwed = false
  const now = state.scroller
  if (now === null || !now.isConnected || typeof now.getBoundingClientRect !== 'function') return
  const read = linesReadIn(now, ways.rowsReadIn(now, state.shown), ways.abovePxIn(now))
  return /** @purity non-pure */ () => void (state.scroller === now && rowsSettled(state, ways, now, read))
}

// Spec: IMPS-2059, RW-19
/** @purity non-pure */
function rowsSettled(state: RowWindowState, ways: RowWindowWays, now: HTMLElement, read: LinesRead): void {
  const before = state.heights
  state.heights = heightsAfterRead(before, read.rows)
  state.viewPx = read.viewPx ?? state.viewPx
  const kept = topKept(before, state.heights, read.topPx)
  const topPx = state.revealAt === null || state.viewPx === null ? kept : revealedTopPx(state.revealAt, kept, state.viewPx, state.heights.tops)
  state.revealAt = null
  const isWritten = rowsDrawnAt(state, ways, topPx, false)
  if (topPx !== read.topPx) now.scrollTop = topPx
  if (isWritten || state.isScrolled || topPx !== read.topPx) ways.onMoved()
  state.isScrolled = false
}

// Spec: IMPS-2059, IMPS-2064, IMPS-2055, IMPS-2061
/** @purity non-pure */
export function rowWindowOf(ways: RowWindowWays) {
  const empty = unreadRowsOf(0, 0)
  const state: RowWindowState = { heights: empty, viewPx: null, shown: rowsShownOf(empty, 0, 0), scroller: null, revealAt: null, isReadOwed: false, isScrolled: false }
  return {
    /** @purity non-pure */
    hold(held: HTMLElement, rows: number, drawn: RowsShown): void {
      state.scroller = held
      state.heights = unreadRowsOf(rows, drawn.unreadPx)
      state.shown = drawn
      onScrollWhileHeld(held, () => state.scroller === held, /** @purity non-pure */ () => {
        state.isScrolled = true
        rowsReadOwed(state, ways)
      })
      rowsReadOwed(state, ways)
    },
    /** @purity non-pure */
    recount(rows: number, topPx: number): void {
      state.heights = unreadRowsOf(rows, state.heights.unreadPx)
      if (rowsDrawnAt(state, ways, topPx, true)) ways.onMoved()
    },
    /** @purity non-pure */
    reveal(at: number): void {
      state.revealAt = at
      rowsReadOwed(state, ways)
    },
    /** @purity semi-pure-mutable */
    openShown: (rows: number, boxPx: number, guessPx: number | null): RowsShown => rowsShownAtOpen(rows, state.viewPx ?? boxPx, guessPx ?? state.heights.unreadPx),
    /** @purity non-pure */
    forget(): void {
      state.scroller = null
      state.viewPx = null
    },
  }
}
