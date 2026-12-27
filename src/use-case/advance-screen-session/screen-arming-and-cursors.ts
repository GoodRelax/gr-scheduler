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
  ScreenTableParts,
  ScreenValues,
} from './screen-values'
import { stepByTable, type TablePartsFor } from './step-by-table'

// Why: the nine events of the four machines this file is named for; the table steps them, the other screen events stay hand written until S6.
type ArmingAndCursorEvent = EventOf<
  | 'armEntryPressed'
  | 'dualCursorEntryPressed'
  | 'guideCursorEntryPressed'
  | 'dualCursorPlaced'
  | 'continuationMarkClicked'
  | 'landingMarkClearAsked'
  | 'searchJumpLanded'
  | 'fileDragEntered'
  | 'fileDragLeft'
>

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
const ARMING_AND_CURSOR_PARTS: TablePartsFor<ScreenTableParts, ArmingAndCursorEvent> = {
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

  // Spec: SF-12, T-280
  /** @purity pure */
  function onTable(values: ScreenValues, event: ArmingAndCursorEvent): ScreenStep {
    return stepByTable(REGION_TABLE, ARMING_AND_CURSOR_PARTS, values, event)
  }

  // Spec: IMPS-1497, IMPS-1498, IMPS-1499, IMPS-1500, IMPS-1501, IMPS-1502, IMPS-1890, IMPS-1891, IMPS-1892, SP-1, SP-2, SP-3, SP-4, UN-11, PTL-1, PTL-2, IMPS-1423
  /** @purity pure */
  function onArmEntryPressed(values: ScreenValues, event: EventOf<'armEntryPressed'>): ScreenStep {
    return onTable(values, armEntryCarried(event))
  }

  return {
    armEntryPressed: onArmEntryPressed,
    dualCursorEntryPressed: onTable,
    guideCursorEntryPressed: onTable,
    dualCursorPlaced: onTable,
    continuationMarkClicked: onTable,
    landingMarkClearAsked: onTable,
    searchJumpLanded: onTable,
    fileDragEntered: onTable,
    fileDragLeft: onTable,
  } satisfies Partial<ScreenStepsByEvent>
}
