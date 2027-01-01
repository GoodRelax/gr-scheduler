# Report cell tooltips (RW-21)

The [reportTooltipStateMachine table](../../src/framework/dom-screen-surface/tooltips-drawing.ts)
defines the transitions. The [unit tests](../../tests/unit/cr-980-report-tooltips.test.ts)
cover all 35 cells. Each omitted arrow means `ignore` and preserves the state
and timer. No cell uses `error`.

An entry event requires clipped text. After Escape the same trigger cannot
raise another entry event until a different trigger clears the dismissal.
Cleared also covers scrolling, pressing the pointer, replacing the report,
and losing the anchor while waiting.

```mermaid
stateDiagram-v2
    [*] --> hidden
    hidden --> waiting : PointerEntered
    waiting --> waiting : PointerEntered
    hovered --> waiting : PointerEntered
    focused --> waiting : PointerEntered
    dismissed --> waiting : PointerEntered
    hidden --> focused : FocusEntered
    waiting --> focused : FocusEntered
    hovered --> focused : FocusEntered
    focused --> focused : FocusEntered
    dismissed --> focused : FocusEntered
    waiting --> hidden : PointerLeft
    hovered --> hidden : PointerLeft
    focused --> hidden : FocusLeft
    waiting --> hovered : DelayElapsed
    hovered --> dismissed : EscapePressed
    focused --> dismissed : EscapePressed
    waiting --> hidden : Cleared
    hovered --> hidden : Cleared
    focused --> hidden : Cleared
    dismissed --> hidden : Cleared
```
