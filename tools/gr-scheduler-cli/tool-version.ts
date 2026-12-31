// File: tool-version: Holds the build version that build-standalone writes into the bundle.

declare const __GR_SCHEDULER_CLI_VERSION__: string
declare const __GR_SCHEDULER_CLI_BUILT_AT__: string

// Spec: IMPS-2268, IMPS-2274
// Why: a test runs the source without the bundler, so the two constants can be absent.
export const TOOL_VERSION_LINE: string = typeof __GR_SCHEDULER_CLI_VERSION__ === 'string'
  ? `${__GR_SCHEDULER_CLI_VERSION__} (built ${__GR_SCHEDULER_CLI_BUILT_AT__})`
  : 'unbuilt'
