// Types of alpha-to-beta.mjs for the TypeScript tests (the module itself is plain JavaScript with JSDoc).

export declare const ALPHA_SCHEMA_VERSION: string
export declare const BETA_SCHEMA_VERSION_UTC: string
export declare const SCHEMA_ADDRESS: string

export type ConversionRefusalReason = 'notAnObject' | 'notAlphaDocument' | 'invalidAlphaDocument' | 'unconvertibleValue'

export type ConversionResult =
  | { readonly ok: true; readonly beta: Record<string, unknown>; readonly notes: string[] }
  | { readonly ok: false; readonly reason: ConversionRefusalReason; readonly message: string }

export declare function convertAlphaToBeta(alpha: unknown): ConversionResult
