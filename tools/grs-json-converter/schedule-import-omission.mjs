// File: Schedule import omission: Drops the former MSPDI import record from legacy schedule fields.

const LAST_MSPDI_IMPORT_KEY = 'lastMspdiImport'
const LAST_MSPDI_IMPORT_NOTE = `DATA LOSS: The converter dropped ScheduleData.${LAST_MSPDI_IMPORT_KEY}`

// Spec: FR-073
/** @param {unknown} scheduleFields @purity pure */
export function scheduleImportOmissionOf(scheduleFields) {
  if (scheduleFields === null || typeof scheduleFields !== 'object' || Array.isArray(scheduleFields)
    || !Object.hasOwn(scheduleFields, LAST_MSPDI_IMPORT_KEY)) {
    return { scheduleFields, notes: [] }
  }

  const keptFields = Object.fromEntries(
    Object.entries(scheduleFields).filter(([key]) => key !== LAST_MSPDI_IMPORT_KEY),
  )
  return { scheduleFields: keptFields, notes: [LAST_MSPDI_IMPORT_NOTE] }
}
