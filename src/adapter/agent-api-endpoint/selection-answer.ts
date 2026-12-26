// File: AgentApiEndpoint: the selection readSelection answers, in the names of table T-400 (AV-39).
// @unit      UF-28   (docs/spec/05-07-design.md, table T-075)
// @component AgentApiEndpoint, layer Adapter (table T-062)
// @purity    pure

import type { ItemRef, Selection as HeldSelection } from '../../entity/document-model/selection/selection'

// Spec: AV-39
// Why: the answer's own shape: the screen's selection keeps its names (CR-918 W5 owns them), and the Agent API
// answers the names the owner ruled (BGQA97, JDG-3776).
export type SelectedItem =
  | { readonly type: 'task'; readonly taskUid: number }
  | { readonly type: 'dependency'; readonly successorUid: number; readonly index: number }
  | { readonly type: 'highlightBox'; readonly highlightBoxId: string }
  | { readonly type: 'commentBox'; readonly commentBoxId: string }
  | { readonly type: 'statusLine' }
  | { readonly type: 'parentTaskLink'; readonly childTaskUid: number }

// Spec: AV-39, AM-5, SL-7b
export interface Selection {
  readonly selectedItems: readonly SelectedItem[]
  readonly isInSelectionOrder: boolean
}

// Spec: AV-39
/** @purity pure */
function selectedItemOf(item: ItemRef): SelectedItem {
  switch (item.kind) {
    case 'task':
      return { type: 'task', taskUid: item.uid }
    case 'dependency':
      return { type: 'dependency', successorUid: item.successorUid, index: item.ordinal }
    case 'highlightBox':
      return { type: 'highlightBox', highlightBoxId: item.id }
    case 'commentBox':
      return { type: 'commentBox', commentBoxId: item.id }
    case 'statusLine':
      return { type: 'statusLine' }
    case 'parentTaskLink':
      return { type: 'parentTaskLink', childTaskUid: item.childUid }
  }
}

// Spec: AV-39, AM-5
/** @purity pure */
export function selectionAnswerOf(held: HeldSelection): Selection {
  return { selectedItems: held.items.map(selectedItemOf), isInSelectionOrder: held.isOrdered }
}
