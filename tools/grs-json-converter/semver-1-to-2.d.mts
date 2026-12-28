// Types of semver-1-to-2.mjs for the TypeScript tests (the module itself is plain JavaScript with JSDoc).

export type Semver2ConversionResult =
  | { readonly ok: true; readonly doc: Record<string, unknown>; readonly notes: string[] }
  | { readonly ok: false; readonly message: string }

// grsJsonVersion: the JCV-4 value to write (JCR-32).
export declare function convertSemver1ToSemver2(document: unknown, grsJsonVersion: string): Semver2ConversionResult
