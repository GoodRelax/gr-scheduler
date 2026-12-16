// Test fixture: a stand-in for the host's ResizeObserver, so a case can hand a watched box a new size.

import { vi } from 'vitest'

export interface WatchedBox {
  readonly target: unknown
  readonly box: string | undefined
}

export interface FakeResizeObservers {
  readonly watched: WatchedBox[]
  notify(target: unknown, blockSize: number): void
}

// Why: installed on globalThis, the one place the unit looks for the host's ResizeObserver; undo with vi.unstubAllGlobals.
export function stubResizeObserver(): FakeResizeObservers {
  const watchers: { readonly target: unknown; readonly tell: (entries: unknown[]) => void }[] = []
  const watched: WatchedBox[] = []
  class FakeResizeObserver {
    constructor(private readonly tell: (entries: unknown[]) => void) {}
    observe(target: unknown, options?: { readonly box?: string }): void {
      watched.push({ target, box: options?.box })
      watchers.push({ target, tell: this.tell })
    }
    unobserve(): void {}
    disconnect(): void {}
  }
  vi.stubGlobal('ResizeObserver', FakeResizeObserver)
  return {
    watched,
    notify(target: unknown, blockSize: number): void {
      for (const one of watchers.filter((watcher) => watcher.target === target)) {
        one.tell([{ target, borderBoxSize: [{ blockSize, inlineSize: 0 }] }])
      }
    },
  }
}
