import { OMITTED_ELEMENTS, RETIRED_NOTE_KEYS } from './mspdi-read-omissions.mjs'

const omittedTaskElements = OMITTED_ELEMENTS.filter(({ entity }) => entity === 'Task')

export const OMITTED_TASK_COLUMNS = Object.freeze(omittedTaskElements
  .map((omission) => 'formerColumn' in omission ? omission.formerColumn : undefined)
  .filter((column) => typeof column === 'string'))

export const OMITTED_TASK_PASSTHROUGH_KEYS = Object.freeze([
  ...omittedTaskElements.map(({ elementName }) => elementName),
  ...RETIRED_NOTE_KEYS.filter(({ entity }) => entity === 'Task').map(({ key }) => key),
])

/** @param {Record<string, unknown>} fields @param {readonly string[]} candidateKeys @purity pure */
export function fieldOmissionOf(fields, candidateKeys) {
  const omittedKeys = candidateKeys.filter((key) => Object.hasOwn(fields, key))
  if (omittedKeys.length === 0) return { keptFields: fields, omittedKeys }

  const keptFields = { ...fields }
  for (const key of omittedKeys) delete keptFields[key]
  return { keptFields, omittedKeys }
}

/** @param {string} taskFieldPath @purity pure */
export function taskOmissionNoteOf(taskFieldPath) {
  return `DATA LOSS: The converter dropped Task.${taskFieldPath}`
}
