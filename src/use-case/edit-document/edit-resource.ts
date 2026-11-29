// File: EditDocument: the Resource and Assignment commands of table T-108.
// @unit      UF-15  (docs/spec/05-07-design.md, table T-075)
// @component EditDocument, layer UseCase (table T-062)
// @purity    pure

import type { Document } from '../../entity/document-model/document/document'
import type { Assignment, Resource } from '../../entity/document-model/schedule/schedule'
import type { EditResult, Refusal } from './edit-document'
import {
  acceptedEdit,
  editedRecord,
  listsOf,
  refusedEdit,
  reject,
  unwrittenEditRefusal,
  setGroupsOf,
  withScheduleData,
  isSameValue,
} from './edit-document'
import { documentWithTableWindowsKept } from './edit-document-settings'

// <generated -- do not edit by hand>
// From docs/spec/_source/document-commands.json (table T-108, ResourceCommand).
// Spec: T-108, CM-108
export interface EditResourceSet {
  readonly name?: NonNullable<Resource['name']>
}
export type EditResourceClear = '/name'
const EDIT_RESOURCE_CLEARS: readonly EditResourceClear[] = ['/name']

// Spec: T-108
export type ResourceCommand =
  | { readonly type: 'createResource'; readonly name: NonNullable<Resource['name']> }
  | {
      readonly type: 'editResource'
      readonly resourceUid: NonNullable<Resource['uid']>
      readonly set?: EditResourceSet
      readonly clear?: readonly EditResourceClear[]
    }
  | { readonly type: 'deleteResources'; readonly resourceUids: readonly NonNullable<Resource['uid']>[] }
  | { readonly type: 'deleteUnreferencedResources' }
  | {
      readonly type: 'createAssignment'
      readonly taskUid: NonNullable<Assignment['taskUid']>
      readonly resourceUid: NonNullable<Assignment['resourceUid']>
    }
  | {
      readonly type: 'deleteAssignment'
      readonly taskUid: NonNullable<Assignment['taskUid']>
      readonly resourceUid: NonNullable<Assignment['resourceUid']>
    }
// </generated>

const WORK_RESOURCE = 1

const RESOURCE_GROUPS = setGroupsOf<EditResourceSet>()()

type ResourceEdit<K extends ResourceCommand['type']> = (
  document: Document,
  command: Extract<ResourceCommand, { readonly type: K }>,
) => EditResult

/** @purity pure */
function nextUidOf(document: Document): number {
  return (document.scheduleData.highestIssuedUid ?? 0) + 1
}

/** @purity pure */
const resourceCreated: ResourceEdit<'createResource'> = (document, command) => {
  const uid = nextUidOf(document)
  const made: Resource = { uid, name: command.name, type: WORK_RESOURCE, isCostResource: false }
  const resources = [...listsOf(document.scheduleData).resources, made]
  return acceptedEdit(withScheduleData(document, { highestIssuedUid: uid, resources }))
}

// Spec: CM-108, FR-008, T-108
// Why: a uid the document lacks is refused, not skipped (also CM-42, CM-45): a bundle
// must not report success for an edit that did nothing (AG-3).
/** @purity pure */
const resourceEdited: ResourceEdit<'editResource'> = (document, command) => {
  const { resources } = listsOf(document.scheduleData)
  const held = resources.find((one) => one.uid === command.resourceUid)
  if (held === undefined) {
    return refusedEdit([reject('CM-108', 'FR-008', `no resource with uid ${command.resourceUid} is in the document`)])
  }
  const written = editedRecord(held, command, RESOURCE_GROUPS, EDIT_RESOURCE_CLEARS)
  if (!written.ok) return refusedEdit([unwrittenEditRefusal('CM-108', written)])
  if (isSameValue(held, written.record)) return acceptedEdit(document)
  const next = resources.map((one) => (one === held ? written.record : one))
  return acceptedEdit(withScheduleData(document, { resources: next }))
}

// see CM-42, FR-099
/** @purity pure */
const resourcesDeleted: ResourceEdit<'deleteResources'> = (document, command) => {
  if (command.resourceUids.length === 0) return acceptedEdit(document)
  const { resources, assignments } = listsOf(document.scheduleData)
  const missing = command.resourceUids.filter((uid) => !resources.some((one) => one.uid === uid))
  if (missing.length > 0) {
    return refusedEdit(missing.map((uid) => reject('CM-42', 'FR-099', `no resource with uid ${uid} is in the document`)))
  }
  const going = new Set(command.resourceUids)
  return acceptedEdit(documentWithTableWindowsKept(withScheduleData(document, {
    resources: resources.filter((one) => !going.has(one.uid)),
    assignments: assignments.filter((one) => one.resourceUid === undefined || !going.has(one.resourceUid)),
  })))
}

/** @purity pure */
const unreferencedResourcesDeleted: ResourceEdit<'deleteUnreferencedResources'> = (document) => {
  const { resources, assignments } = listsOf(document.scheduleData)
  const referenced = new Set(assignments.flatMap((one) => (one.resourceUid === undefined ? [] : [one.resourceUid])))
  const kept = resources.filter((one) => referenced.has(one.uid))
  if (kept.length === resources.length) return acceptedEdit(document)
  return acceptedEdit(documentWithTableWindowsKept(withScheduleData(document, { resources: kept })))
}

// see CM-44, IV-2, FR-008
/** @purity pure */
function assignmentRefusals(document: Document, command: Extract<ResourceCommand, { readonly type: 'createAssignment' }>): Refusal[] {
  const { tasks, resources, assignments } = listsOf(document.scheduleData)
  const refusals: Refusal[] = []
  if (!tasks.some((one) => one.uid === command.taskUid)) {
    refusals.push(reject('CM-44', 'IV-2', `no task with uid ${command.taskUid} is in the document`))
  }
  if (!resources.some((one) => one.uid === command.resourceUid)) {
    refusals.push(reject('CM-44', 'IV-2', `no resource with uid ${command.resourceUid} is in the document`))
  }
  if (assignments.some((one) => one.taskUid === command.taskUid && one.resourceUid === command.resourceUid)) {
    const what = `task ${command.taskUid} already holds an assignment of resource ${command.resourceUid}`
    refusals.push(reject('CM-44', 'FR-008', what, 'alreadyExists'))
  }
  return refusals
}

/** @purity pure */
const assignmentCreated: ResourceEdit<'createAssignment'> = (document, command) => {
  const refusals = assignmentRefusals(document, command)
  if (refusals.length > 0) return refusedEdit(refusals)
  const uid = nextUidOf(document)
  const made: Assignment = { uid, taskUid: command.taskUid, resourceUid: command.resourceUid }
  const assignments = [...listsOf(document.scheduleData).assignments, made]
  return acceptedEdit(withScheduleData(document, { highestIssuedUid: uid, assignments }))
}

// Spec: CM-45, FR-008
// Trap: remove every assignment of the pair, not the first: an imported document may hold two.
/** @purity pure */
const assignmentDeleted: ResourceEdit<'deleteAssignment'> = (document, command) => {
  const { assignments } = listsOf(document.scheduleData)
  const kept = assignments.filter((one) => !(one.taskUid === command.taskUid && one.resourceUid === command.resourceUid))
  if (kept.length === assignments.length) {
    const what = `task ${command.taskUid} holds no assignment of resource ${command.resourceUid}`
    return refusedEdit([reject('CM-45', 'FR-008', what)])
  }
  return acceptedEdit(withScheduleData(document, { assignments: kept }))
}

const RESOURCE_EDITS: { readonly [K in ResourceCommand['type']]: ResourceEdit<K> } = {
  createResource: resourceCreated,
  editResource: resourceEdited,
  deleteResources: resourcesDeleted,
  deleteUnreferencedResources: unreferencedResourcesDeleted,
  createAssignment: assignmentCreated,
  deleteAssignment: assignmentDeleted,
}

// Spec: CM-40, CM-108, CM-42, CM-43, CM-44, CM-45, IMPS-193, IMPS-194, IMPS-196, IMPS-197, IMPS-198, IMPS-199, IMPS-200, IMPS-201, IMPS-267, IMPS-277, IMPS-283
/** @purity pure */
export function editResource(document: Document, command: ResourceCommand): EditResult {
  const run = RESOURCE_EDITS[command.type] as (held: Document, one: ResourceCommand) => EditResult
  return run(document, command)
}
