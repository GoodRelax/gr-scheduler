// Types of relocate-settings-in-2.mjs for the TypeScript tests (the module itself is plain JavaScript with JSDoc).

export type RelocationResult =
  | { readonly ok: true; readonly doc: Record<string, unknown>; readonly notes: string[] }
  | { readonly ok: false; readonly message: string; readonly fault?: { readonly jsonPointer: string; readonly message: string } }

export declare function isBeforeRelocation(document: unknown): boolean
export declare function relocateSettingsInSemver2(document: unknown): RelocationResult
