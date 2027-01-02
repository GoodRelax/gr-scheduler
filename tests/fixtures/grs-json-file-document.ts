// File: grs-json-file-document: a document between the shape GRS holds and the shape of a GRS JSON file (table T-776, CR-1003), for a case that builds one and hands over the other.

type Loose = Record<string, any>

// Trap: written from table T-776 and not from the codec, so a codec that reads or writes a wrong place still turns a case red.
const HELD_ROW_KEYS = ['parentTaskGroupId', 'siblingIndex', 'showMode', 'minHeightPx']

interface TreeNode {
  readonly taskGroupId: string
  readonly children?: readonly TreeNode[]
}

/** @purity pure */
function isFields(value: unknown): value is Loose {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** @purity pure */
function without(row: Loose, keys: readonly string[]): Loose {
  return Object.fromEntries(Object.entries(row).filter(([key]) => !keys.includes(key)))
}

/** @purity pure */
function bySiblingIndex(rows: readonly Loose[]): readonly Loose[] {
  /** @purity pure */
  const rank = (row: Loose): number => row['siblingIndex'] ?? Number.MAX_VALUE
  return [...rows].sort((a, b) => rank(a) - rank(b))
}

// Why: a row the tree cannot place would vanish from the file, and the case would pass on a document it never built.
/** @purity pure */
function treeOf(taskGroups: readonly Loose[]): readonly TreeNode[] {
  const placed = new Set<unknown>()
  /** @purity non-pure */
  const nodesUnder = (parent: unknown): readonly TreeNode[] =>
    bySiblingIndex(taskGroups.filter((group) => group['parentTaskGroupId'] === parent)).map((group) => {
      if (placed.has(group['id'])) throw new Error(`two task groups of the document have the id ${group['id']}`)
      placed.add(group['id'])
      const children = nodesUnder(group['id'])
      return { taskGroupId: group['id'], ...(children.length === 0 ? {} : { children }) }
    })
  const tree = nodesUnder(undefined)
  const unplaced = taskGroups.find((group) => !placed.has(group['id']))
  if (unplaced !== undefined) throw new Error(`no walk from the top reaches the task group ${unplaced['id']}`)
  return tree
}

/** @purity pure */
function idsIn(tree: readonly TreeNode[]): readonly string[] {
  return tree.flatMap(({ taskGroupId, children }) => [taskGroupId, ...idsIn(children ?? [])])
}

// Spec: IMPS-2435
// Why: siblings swap places among themselves only, so a row that is already in order keeps its place in the list.
/** @purity pure */
function tasksInFileOrder(tasks: readonly Loose[]): readonly Loose[] {
  const waiting = new Map<unknown, Loose[]>()
  for (const parent of new Set(tasks.map((task) => task['parentTaskUid']))) {
    waiting.set(parent, [...bySiblingIndex(tasks.filter((task) => task['parentTaskUid'] === parent))])
  }
  return tasks.map((task) => without(waiting.get(task['parentTaskUid'])?.shift() ?? task, ['siblingIndex']))
}

// Spec: IMPS-2436
/** @purity pure */
function displaySettingsOf(taskGroups: readonly Loose[], tree: readonly TreeNode[]): readonly Loose[] {
  return idsIn(tree).flatMap((id) => {
    const { showMode, minHeightPx } = taskGroups.find((group) => group['id'] === id) ?? {}
    const given = {
      ...(showMode === undefined || showMode === 'automatic' ? {} : { showMode }),
      ...(minHeightPx === undefined ? {} : { minHeightPx }),
    }
    return Object.keys(given).length === 0 ? [] : [{ taskGroupId: id, ...given }]
  })
}

// Spec: T-776, IMPS-2435, IMPS-2436, IMPS-2439
/** @purity pure */
export function grsJsonFileOf(held: object): Loose {
  const root: Loose = held
  if (!isFields(root['scheduleData'])) return root
  const { tasks, taskGroups, ...schedule } = root['scheduleData']
  const { delayDiagnosisSettings, ...settings } = isFields(root['documentSettings']) ? root['documentSettings'] : {}
  const isHeld = Array.isArray(taskGroups) && taskGroups.some((group) => HELD_ROW_KEYS.some((key) => key in group))
  if (isHeld && 'taskGroupTree' in schedule) throw new Error('the document mixes the rows GRS holds with the taskGroupTree of a file')
  const tree = Array.isArray(taskGroups) && !('taskGroupTree' in schedule) ? treeOf(taskGroups) : undefined
  const shown = tree === undefined ? [] : displaySettingsOf(taskGroups, tree)
  return {
    ...root,
    ...(root['documentSettings'] === undefined && shown.length === 0
      ? {}
      : { documentSettings: { ...settings, ...(shown.length === 0 ? {} : { taskGroupDisplaySettings: shown }) } }),
    scheduleData: {
      ...schedule,
      ...(delayDiagnosisSettings === undefined ? {} : { delayDiagnosisSettings }),
      ...(Array.isArray(tasks) ? { tasks: tasksInFileOrder(tasks) } : {}),
      ...(tree === undefined || tree.length === 0 ? {} : { taskGroupTree: tree }),
      ...(Array.isArray(taskGroups) ? { taskGroups: taskGroups.map((group) => without(group, HELD_ROW_KEYS)) } : {}),
    },
  }
}

/** @purity pure */
function placesIn(tree: readonly TreeNode[], parent?: string): readonly (readonly [string, Loose])[] {
  return tree.flatMap(({ taskGroupId, children }, siblingIndex) => [
    [taskGroupId, { ...(parent === undefined ? {} : { parentTaskGroupId: parent }), siblingIndex }] as const,
    ...placesIn(children ?? [], taskGroupId),
  ])
}

// Spec: T-776, IMPS-2435, IMPS-2436, IMPS-2439
// Why: for a case that lays out or edits a file of the repository without opening it; the caller names the type.
/** @purity pure */
export function heldDocumentOf(file: object): any {
  const root: Loose = file
  const { taskGroupTree = [], delayDiagnosisSettings, tasks, taskGroups, ...schedule } = root['scheduleData']
  const { taskGroupDisplaySettings = [], ...settings } = root['documentSettings'] ?? {}
  const places = new Map(placesIn(taskGroupTree))
  const countUnder = new Map<unknown, number>()
  return {
    ...root,
    documentSettings: { ...settings, ...(delayDiagnosisSettings === undefined ? {} : { delayDiagnosisSettings }) },
    scheduleData: {
      ...schedule,
      ...(tasks === undefined ? {} : { tasks: tasks.map((task: Loose) => {
        const siblingIndex = countUnder.get(task['parentTaskUid']) ?? 0
        countUnder.set(task['parentTaskUid'], siblingIndex + 1)
        return { ...task, siblingIndex }
      }) }),
      ...(taskGroups === undefined ? {} : { taskGroups: taskGroups.map((group: Loose) => {
        const { taskGroupId: _taskGroupId, ...shown } = taskGroupDisplaySettings.find((one: Loose) => one['taskGroupId'] === group['id']) ?? {}
        return { ...group, ...places.get(group['id']), ...shown }
      }) }),
    },
  }
}
