// AdvanceScreenSession -- the steps of the arm machine, the dual cursor machine, the landing mark and the drop cue, with the guide cursor.
//
// @unit      UF-302   (docs/spec/05-07-design.md, table T-075)
// @component AdvanceScreenSession, layer UseCase (table T-062)
// @purity    pure

import type {
  DualCursorModeState,
  EventOf,
  ScreenFileTools,
  ScreenStep,
  ScreenStepsByEvent,
  ScreenValues,
  ScreenValuesEvent,
  ScreenValuesTableParts,
} from './screen-values'
import { stepByTable, type TablePartsFor } from '../step-by-table/step-by-table'

// Why: the events this file moves onto the shared step; screen-values.ts sends only these to stepByTable.
// armEntryPressed is stepped by the table too, through its handler below, which first refuses an event without its shape.
export const SCREEN_ARMING_AND_CURSORS_TABLE_EVENTS = [
  'dualCursorEntryPressed',
  'guideCursorEntryPressed',
  'dualCursorPlaced',
  'continuationMarkClicked',
  'landingMarkClearAsked',
  'searchJumpLanded',
  'fileDragEntered',
  'fileDragLeft',
] as const satisfies readonly ScreenValuesEvent['type'][]

export type ScreenArmingAndCursorsTableEvent = EventOf<(typeof SCREEN_ARMING_AND_CURSORS_TABLE_EVENTS)[number]>

type DualCursorModeOn = Extract<DualCursorModeState, { readonly kind: 'on' }>

// Why: dualCursorPlaced fixes the cursor the child is placing (DC-2); the date of the other cursor stays.
const FIXED_DATE_OF: { readonly [K in DualCursorModeOn['child']['kind']]: 'cursorADate' | 'cursorBDate' } = {
  placingCursorA: 'cursorADate',
  placingCursorB: 'cursorBDate',
}

/** @purity pure */
function guideCursorModeAfter(values: ScreenValues, event: EventOf<'guideCursorEntryPressed'>): ScreenValues['guideCursorMode'] {
  return values.guideCursorMode === event.guideCursor ? 'none' : event.guideCursor
}

// Spec: SF-12, SF-15, SF-16, T-280, DC-1, DC-2, DC-9, FR-048, EL-16, EL-17, SJ-10, OP-17, S-65, S-66, IMPS-1503, IMPS-858, IMPS-859
// Why: what the table cannot say for those events; the type lists exactly the parts the generated ScreenValuesTableParts needs for them.
const ARMING_AND_CURSORS_PARTS: TablePartsFor<ScreenValuesTableParts, ScreenArmingAndCursorsTableEvent> = {
  carried: {
    // Why: a dualCursorPlaced cell stands only below `on` (T-280), so the state before the event is `on` there.
    /** @purity pure */
    'dualCursorModeStateMachine.on': (values, event) => {
      if (event.type === 'dualCursorEntryPressed') return { dualCursor: { cursorADate: event.date, cursorBDate: event.date } }
      const mode = values.currentDualCursorModeState as DualCursorModeOn
      return { dualCursor: { ...mode.dualCursor, [FIXED_DATE_OF[mode.child.kind]]: event.date } }
    },
    'landingMarkDisplayStateMachine.shown': (_values, event) =>
      event.type === 'continuationMarkClicked'
        ? { landedBy: 'continuationMark', landedLink: event.landedLink, landedRelatedTasks: [] }
        : { landedBy: 'jump', landedLink: null, landedRelatedTasks: event.landedRelatedTasks },
  },
  effects: {
    storeGuideCursorMode: (values, event) => ({ type: 'storeGuideCursorMode', guideCursorMode: guideCursorModeAfter(values, event) }),
    storePlacedDualCursorClearingGuide: (_values, event) => ({ type: 'storePlacedDualCursorClearingGuide', date: event.date }),
    storeFixedCursorADate: (_values, event) => ({ type: 'storeFixedCursorADate', date: event.date }),
    storeFixedCursorBDate: (_values, event) => ({ type: 'storeFixedCursorBDate', date: event.date }),
  },
  root: {
    guideCursorEntryPressed: (_branch, values, event) => ({ guideCursorMode: guideCursorModeAfter(values, event) }),
    dualCursorEntryPressed: () => ({ guideCursorMode: 'none' }),
  },
}

// Why: the skeleton builds every file's parts from the tools; these parts read none, so the one value is shared.
/** @purity pure */
export function screenArmingAndCursorsPartsOf(_tools: ScreenFileTools): TablePartsFor<ScreenValuesTableParts, ScreenArmingAndCursorsTableEvent> {
  return ARMING_AND_CURSORS_PARTS
}

// Why: the press translation (screen-state-input.ts) carries shapeKind with taskShapeArmed and glyph with
// milestoneShapeArmed every time; the carried fields are nullable only because the event table is generated whole (RVF-50).
/** @purity pure */
function armEntryCarried(event: EventOf<'armEntryPressed'>): EventOf<'armEntryPressed'> {
  if (event.armKind === 'taskShapeArmed' && event.shapeKind === null) throw new RangeError('armEntryPressed carries no shapeKind')
  if (event.armKind === 'milestoneShapeArmed' && event.glyph === null) throw new RangeError('armEntryPressed carries no glyph')
  return event
}

/** @purity pure */
export function screenArmingAndCursorHandlersOf(tools: ScreenFileTools) {
  const { REGION_TABLE } = tools

  // Spec: SF-12, T-280, IMPS-1497, IMPS-1498, IMPS-1499, IMPS-1500, IMPS-1501, IMPS-1502, IMPS-1890, IMPS-1891, IMPS-1892, SP-1, SP-2, SP-3, SP-4, UN-11, PTL-1, PTL-2, IMPS-1423
  // Why: the cells need no part (the shape and the glyph are the event's); only the refusal of a missing one stays by hand.
  /** @purity pure */
  function onArmEntryPressed(values: ScreenValues, event: EventOf<'armEntryPressed'>): ScreenStep {
    return stepByTable(REGION_TABLE, ARMING_AND_CURSORS_PARTS, values, armEntryCarried(event))
  }

  return {
    armEntryPressed: onArmEntryPressed,
  } satisfies Partial<Omit<ScreenStepsByEvent, (typeof SCREEN_ARMING_AND_CURSORS_TABLE_EVENTS)[number]>>
}
