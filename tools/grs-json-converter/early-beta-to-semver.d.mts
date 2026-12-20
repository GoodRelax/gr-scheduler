// Types of early-beta-to-semver.mjs for the TypeScript tests (the module itself is plain JavaScript with JSDoc).

export type EarlyBetaConversionResult =
  | { readonly ok: true; readonly doc: Record<string, unknown>; readonly notes: string[] }
  | { readonly ok: false; readonly message: string }

// earlyBetaSchemaVersionUtc: the JCV-2 value; grsJsonVersion: the JCV-3 value to write (JCR-29).
export declare function convertEarlyBetaToSemver(
  earlyBeta: unknown,
  earlyBetaSchemaVersionUtc: string,
  grsJsonVersion: string,
): EarlyBetaConversionResult
