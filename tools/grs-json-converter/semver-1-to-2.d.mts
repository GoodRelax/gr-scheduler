// Types of semver-1-to-2.mjs for the TypeScript tests (the module itself is plain JavaScript with JSDoc).

export type Semver2ConversionResult =
  | { readonly ok: true; readonly doc: Record<string, unknown>; readonly notes: string[] }
  | { readonly ok: false; readonly message: string }

export interface Semver2TextColumn {
  readonly place: string
  readonly maxLength: number
  readonly isUrl: boolean
}

// grsJsonVersion: the JCV-4 value to write (JCR-32); textColumns: the limits of JCR-35 (grs-json-versions.json).
export declare function convertSemver1ToSemver2(
  document: unknown,
  grsJsonVersion: string,
  textColumns?: readonly Semver2TextColumn[],
): Semver2ConversionResult
