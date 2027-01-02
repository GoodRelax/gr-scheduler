// File: DocumentCodec: turns the settings of single rows in a GRS JSON file into the show mode and the minimum height of each task group GRS holds, and back (IMPS-2436).
// @unit      UF-328  (docs/spec/05-07-design.md, table T-075)
// @component DocumentCodec, layer Adapter (table T-062)
// @purity    pure

import type { TaskGroup } from '../../entity/document-model/schedule/schedule'
import type { FileRuleFault, TaskGroupDisplaySettings } from './grs-json-file-shape'
import { isObject } from './mspdi-codec'

const DISPLAY_SETTINGS_KEY = 'taskGroupDisplaySettings'

const DISPLAY_SETTINGS_AT = `/documentSettings/${DISPLAY_SETTINGS_KEY}`

// Spec: AT-59, OP-6
const LEAST_MIN_HEIGHT_PX = 1

const SETTING_KEYS: ReadonlySet<string> = new Set(['showMode', 'minHeightPx'])

// Spec: IMPS-2436
// Why: a setting that does not fit reads as absent, and the other settings of the rows stay (OP-6 would reset the whole key).
/** @purity pure */
export function isSettingOfOneRow(segments: readonly string[]): boolean {
  return segments.length === 4 && segments[1] === DISPLAY_SETTINGS_KEY && SETTING_KEYS.has(segments[3] ?? '')
}

// Spec: IMPS-2436, IV-28
// Why: such a fault waits for the other rows of table T-220 and refuses the file; a reset of the whole key would show every hidden row without a word.
/** @purity pure */
export function isNameOfOneRow(segments: readonly string[]): boolean {
  return segments[1] === DISPLAY_SETTINGS_KEY && (segments.length === 3 || (segments.length === 4 && segments[3] === 'taskGroupId'))
}

// Spec: IV-28, IMPS-2440
// Why: the items come as the file wrote them, so one can hold no taskGroupId, or a value of another type.
/** @purity pure */
function displaySettingsFaultsOf(settings: readonly unknown[], heldIds: ReadonlySet<string>): readonly FileRuleFault[] {
  const seen = new Set<string>()
  return settings.flatMap(/** @purity pure */ (item, index): readonly FileRuleFault[] => {
    const written = isObject(item) ? item['taskGroupId'] : undefined
    const place = { rule: 'IV-28' as const, at: `${DISPLAY_SETTINGS_AT}/${index}` }
    if (written === undefined) return [{ ...place, what: `the item ${index + 1} of ${DISPLAY_SETTINGS_KEY} holds no taskGroupId`, taskGroupId: `#${index + 1}` }]
    const taskGroupId = typeof written === 'string' ? written : JSON.stringify(written)
    const isRepeated = seen.has(taskGroupId)
    seen.add(taskGroupId)
    if (!isRepeated && heldIds.has(taskGroupId)) return []
    const what = isRepeated
      ? `${DISPLAY_SETTINGS_KEY} names the task group ${taskGroupId} twice`
      : `no task group in taskGroups has the id ${taskGroupId}`
    return [{ ...place, what, taskGroupId }]
  })
}

// Spec: IMPS-2436, IV-28, AT-153, AT-59, RS-51
/** @purity pure */
export function taskGroupsWithDisplaySettings(
  taskGroups: readonly TaskGroup[],
  settings: readonly TaskGroupDisplaySettings[] | undefined,
): { readonly taskGroups: readonly TaskGroup[]; readonly faults: readonly FileRuleFault[]; readonly clampedCount: number } {
  if (settings === undefined) return { taskGroups, faults: [], clampedCount: 0 }
  const faults = displaySettingsFaultsOf(settings, new Set(taskGroups.map((group) => group.id)))
  if (faults.length > 0) return { taskGroups, faults, clampedCount: 0 }
  const settingsById = new Map(settings.map(/** @purity pure */ ({ taskGroupId, showMode, minHeightPx }) => [taskGroupId, {
    ...(showMode === undefined ? {} : { showMode }),
    ...(minHeightPx === undefined ? {} : { minHeightPx: Math.max(LEAST_MIN_HEIGHT_PX, minHeightPx) }),
  }]))
  return {
    taskGroups: taskGroups.map((group) => ({ ...group, ...settingsById.get(group.id) })),
    faults,
    clampedCount: settings.filter(({ minHeightPx }) => minHeightPx !== undefined && minHeightPx < LEAST_MIN_HEIGHT_PX).length,
  }
}

// Spec: IMPS-2436
// Why: no key says that no setting is given, so an automatic show mode and a task group without a setting write nothing.
/** @purity pure */
export function displaySettingsOf(inTreeOrder: readonly TaskGroup[]): readonly TaskGroupDisplaySettings[] {
  return inTreeOrder.flatMap(/** @purity pure */ ({ id, showMode, minHeightPx }): readonly TaskGroupDisplaySettings[] => {
    const isShowModeGiven = showMode !== undefined && showMode !== 'automatic'
    if (!isShowModeGiven && minHeightPx === undefined) return []
    return [{ taskGroupId: id, ...(isShowModeGiven ? { showMode } : {}), ...(minHeightPx === undefined ? {} : { minHeightPx }) }]
  })
}
