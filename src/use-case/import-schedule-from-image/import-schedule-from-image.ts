// File: ImportScheduleFromImage: builds the prompt text of use case UC-022 that has an AI turn a schedule image into GRS JSON, and the schema file sent with it.
// @unit      UF-309  (docs/spec/05-07-design.md, table T-075)
// @component ImportScheduleFromImage, layer UseCase (table T-062)
// @purity    pure
// @publishes table T-064 row PI-64

import grsDocumentSchema from '../../../docs/spec/_source/grs-document.schema.json'
import imageToJsonPrompt from './image-to-grs-json-prompt.json'

const JSON_FENCE_OPEN = '```json\n'

const JSON_FENCE_CLOSE = '\n```'

// Spec: CP-64, FR-068, FR-027, FR-038, IMPS-1078, IMPS-1079, IMPS-1076, IMPS-1077, IMPS-2190, IMPS-2191
/** @purity pure */
export function imageToJsonPromptText(language: 'ja' | 'en', grsJsonVersion: string): string {
  const versionLine = `grsJsonVersion: ${grsJsonVersion}`
  const emptyDocument = JSON_FENCE_OPEN + imageToJsonPrompt.emptyDocument + JSON_FENCE_CLOSE
  return [imageToJsonPrompt[language], versionLine, emptyDocument].join('\n\n') + '\n'
}

// Spec: FR-068, IO-10, IMPS-1080
/** @purity pure */
export function imageToJsonSchemaFile(): { readonly fileName: string; readonly text: string } {
  return { fileName: imageToJsonPrompt.schemaFileName, text: JSON.stringify(grsDocumentSchema) + '\n' }
}

// Spec: FR-392, IMPS-2185, IMPS-2188, IMPS-2189, IMPS-2192
/** @purity pure */
export function imageToJsonPromptTextForAgent(
  route: 'cli' | 'relay',
  grsJsonVersion: string = imageToJsonPrompt.schemaVersion,
): string {
  const { agentParts } = imageToJsonPrompt
  return [agentParts.before, imageToJsonPromptText('en', grsJsonVersion).trimEnd(), agentParts[route]].join('\n\n')
}
