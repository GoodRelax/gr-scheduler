// Types of alpha-to-beta.mjs for the TypeScript tests (the module itself is plain JavaScript with JSDoc).

export declare const ALPHA_SCHEMA_VERSION: string
export declare const SCHEMA_ADDRESS: string

export type ConversionRefusalReason = 'notAnObject' | 'notAlphaDocument' | 'invalidAlphaDocument' | 'unconvertibleValue'

export type ConversionResult =
  | { readonly ok: true; readonly beta: Record<string, unknown>; readonly notes: string[] }
  | { readonly ok: false; readonly reason: ConversionRefusalReason; readonly message: string; readonly fault: { readonly jsonPointer: string; readonly message: string } }

// betaSchemaVersionUtc: the JCV-2 value, the one x-grsChanges row in the UTC instant form of docs/spec/_source/grs-document.schema.json.
export declare function convertAlphaToBeta(alpha: unknown, betaSchemaVersionUtc: string): ConversionResult
