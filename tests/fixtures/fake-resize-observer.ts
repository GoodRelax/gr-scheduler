// File: fake-resize-observer: Test fixture: a stand-in for the host's ResizeObserver, so a case can hand a watched box a new size.

import { vi } from 'vitest'

export interface WatchedBox {
  readonly target: unknown
  readonly box: string | undefined
}

export interface FakeResizeObservers {
  readonly watched: WatchedBox[]
  // Why: the boxes still watched now, after unobserve and disconnect let some go.
  watching(): unknown[]
  notify(target: unknown, blockSize: number): void
  notifyContentWidth(target: unknown, inlineSize: number): void
}

interface Watcher {
  readonly observer: object
  readonly target: unknown
  readonly tell: (entries: unknown[]) => void
}

// Why: installed on globalThis, the one place the unit looks for the host's ResizeObserver; undo with vi.unstubAllGlobals.
export function stubResizeObserver(): FakeResizeObservers {
  let watchers: Watcher[] = []
  const watched: WatchedBox[] = []
  class FakeResizeObserver {
    constructor(private readonly tell: (entries: unknown[]) => void) {}
    observe(target: unknown, options?: { readonly box?: string }): void {
      watched.push({ target, box: options?.box })
      watchers.push({ observer: this, target, tell: this.tell })
    }
    unobserve(target: unknown): void {
      watchers = watchers.filter((one) => one.observer !== this || one.target !== target)
    }
    disconnect(): void {
      watchers = watchers.filter((one) => one.observer !== this)
    }
  }
  vi.stubGlobal('ResizeObserver', FakeResizeObserver)
  const tellAll = (target: unknown, entry: object): void => {
    for (const one of watchers.filter((watcher) => watcher.target === target)) one.tell([{ target, ...entry }])
  }
  return {
    watched,
    watching: () => watchers.map((one) => one.target),
    notify(target: unknown, blockSize: number): void {
      tellAll(target, { borderBoxSize: [{ blockSize, inlineSize: 0 }] })
    },
    notifyContentWidth(target: unknown, inlineSize: number): void {
      tellAll(target, { contentBoxSize: [{ blockSize: 0, inlineSize }] })
    },
  }
}
