// Ask the sample and GRS the same questions, on the same board, and diff.
//
// ⭐ THE BOARD IS BUILT IN GRS THROUGH THE UI, which is what the user's
// instruction asks for: "rename, add or delete task groups in GRS".
// GRS starts with a bigger document than the sample seeds, so this empties it
// (IC-82 + the confirmation FR-046 raises) and stands the sample's tree up
// (IC-93 for a shallowest task group, IC-91 for a child, then the entry HF-14 opens).
//
// ⛔ THE WINDOW IS TALL ON PURPOSE. A task group is as tall as its tiers make it
// (`ST-9`, and `LF-2` for the arithmetic), which on the shipped build's own
// document measures 22..188px, so a 1080-high window draws only the first few
// and a task group below the fold cannot be pressed.
//
// ⚠️ THIS COMMENT USED TO SAY "64..148px (FR-042)" AND THAT WAS NOT IN THE
// SPECIFICATION. `FR-042` states one thing about the number a task group carries --
// "treat the specified height as a lower bound (MUST)" -- and no range at all. The
// invented range hid DFC-225 for a round: a task group holding no `Task` is 22..28px,
// which is smaller than the 48px lattice of `HF-1` standing on it, and a
// reader who believed the floor was 64 would not look for that case.
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium, openSample, openApp, SAMPLE_TREE } from './sample-and-app.mjs'

const DICTIONARY = path.join(
  path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'docs', 'spec', '_source', 'display-words.json')

const browser = await chromium.launch()
const sample = await openSample(browser)
const app = await openApp(browser)

// ------------------------------------------------------- build the board ----

/**
 * Take the document down to the ONE task group it must always hold, one press at a time.
 *
 * ⛔ THE FIRST DRAWN TASK GROUP, WHATEVER ITS DEPTH -- not the first ROOT. HF-9 lets
 * the panel scroll, so a task group above the viewport is not in the tree at all and
 * a loop that waits for a root to appear stops with task groups still standing.
 * ⭐ Deleting any task group takes its subtree with it (CD-2), so first-drawn is
 * enough: the document empties whatever order they are reached in.
 *
 * ⛔⛔ IT CANNOT REACH ZERO, AND MUST NOT TRY. The paragraph
 * under table T-050 (MUST) has the document always hold at least one
 * `TaskGroup`: "when an operation would leave zero task groups, create, as part of that operation,
 * one task group of depth `L1` (MUST)", named from the dictionary's
 * `defaultNames`/`taskGroup`. A loop that waits for no task group at all throws
 * "the document would not empty" after 200 presses -- which is the product
 * obeying its specification, not a fault.
 *
 * ⛔⛔ SO IT STOPS ON THE INVARIANT'S OWN TASK GROUP, NOT AT A COUNT. "Stop when one
 * task group is drawn" was tried and measured wrong: the drawn set is a SCROLLED
 * WINDOW, and the loop stopped with "Quality And Release" -- a task group of the SAMPLE, 148px
 * tall because it carries tasks -- still standing. The board was then built
 * beside it, and the next `pressRow` could not find its own parent.
 * ⭐ The task group the invariant makes is a NEW task group: JDG-300 Q14 (PND-488) retired
 * the fixed identifier, so deleting that task group stands another one up under a
 * new identifier every time (DFC-979, measured 2026-09-25: the id changed on
 * every press, 200 presses and no fixed point). The loop therefore stops when one
 * task group was drawn, a press left one task group drawn again with only its identifier
 * changed, and that task group carries the dictionary's `defaultNames`/`taskGroup` word --
 * the last check keeps a lone tall task group, replaced by another lone one when the
 * drawn window scrolls, from passing for the invariant's task group.
 */
/** The task groups on screen right now, as identifiers -- what the loop's stop compares. */
async function drawnRowIds() {
  return app.tab.evaluate(() =>
    [...document.querySelectorAll('[data-depth]')].map((row) => row.getAttribute('data-group-id')))
}

/** Every spelling the dictionary gives the name of a task group the invariant stands up. */
function defaultTaskGroupNames() {
  const dictionary = JSON.parse(readFileSync(DICTIONARY, 'utf8'))
  const found = (dictionary.defaultNames ?? []).find((one) => one.use === 'taskGroup')
  const names = Object.values(found?.text ?? {}).filter((one) => typeof one === 'string' && one !== '')
  if (names.length === 0) throw new Error(`${DICTIONARY} spells no default task group name`)
  return names
}

async function emptyTheApp() {
  const defaultNames = defaultTaskGroupNames()
  let before = null
  for (let guard = 0; guard < 200; guard += 1) {
    const ids = await drawnRowIds()
    // The stop: one task group before the press, one task group after it, only the id
    // changed, and the task group left is the invariant's (named by the dictionary).
    if (ids.length === 1 && before !== null && before.length === 1 && before[0] !== ids[0]) {
      const [only] = await app.rows()
      const name = (only ?? '').split(':').slice(1).join(':')
      if (defaultNames.includes(name)) return true
    }
    before = ids
    const top = await app.tab.evaluate(() => {
      const row = document.querySelector('[data-depth]')
      return row === null ? null : Math.round(row.getBoundingClientRect().y)
    })
    if (top === null) return true
    await app.hover(top)
    await app.pressEntry(top, 'IC-82')
    // FR-046 asks before a deletion that cannot be undone.
    // ⛔ THE ANSWER IS A WORD BUTTON, NOT AN ICON (NT-7 of table T-037). It
    // carries `data-confirmation-answer` and deliberately no `data-icon`: table
    // T-109 and figure F-019 hold GLYPH entrances, and a word button has no
    // glyph, so `IC-69` and `IC-70` are retired. ⛔ Do not select on
    // `data-icon` here: it finds nothing and waves every confirmation through
    // in silence.
    const asked = await app.tab.$('[data-confirmation-answer="proceed"]')
    if (asked !== null) {
      const box = await asked.boundingBox()
      await app.tab.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
      await app.tab.mouse.down(); await app.tab.mouse.up()
      await app.tab.waitForTimeout(350)
    }
    await app.away()
  }
  throw new Error('the document would not empty')
}

/**
 * Name the task group HF-14 just stood up, in the name field of its Properties Panel.
 *
 * The field is a textarea, not an input: FR-006 wraps a text field and grows
 * it downwards, which a one-line input cannot do.
 */
async function nameIt(name) {
  const entry = await app.tab.waitForSelector('input:focus, textarea:focus', { timeout: 5000 })
  await entry.fill(name)
  await app.tab.keyboard.press('Enter')
  await app.tab.waitForTimeout(320)
}

/**
 * Stand the sample's tree up beside the one task group the document must keep, then
 * take that task group away last.
 *
 * ⛔⛔ "THE PARENT VANISHES" WAS A MISREADING, AND IT IS WRITTEN DOWN HERE SO
 * NOBODY MEASURES IT AGAIN. With a task group left standing, naming a newly added task group
 * leaves `app.rows()` answering with the CHILD ALONE -- but `app.rows()` reads
 * `[data-depth]`, which is the DRAWN WINDOW and not the document. Measured: a
 * wheel-up over the panel brings every task group straight back
 * ("Quality And Release"@85, "Whole Product"@241, "Phase Bars"@277) and the
 * next press then lands. NOTHING IS EVER LOST.
 * ⚠️ What IS real is that the view parks below the content after that write, so
 * the panel builds DOM for a task group whose ancestors are above its top edge. ⭐ It
 * reproduces with the T-050 invariant REVERTED (rebuilt from HEAD and measured),
 * so it predates that work and belongs in its own ledger row -- it needs a tall
 * leftover task group and is invisible once `emptyTheApp` reaches its stop.
 *
 * ⚠️ THE LEFTOVER IS MATCHED BY THE WORD ON SCREEN, which FR-085 may have cut
 * with a `…`. That is what `pressRow` compares against, so a cut name still
 * resolves -- but it is why the name is read here rather than assumed.
 */
async function theOnlyTaskGroupsName() {
  const drawn = await app.rows()
  return drawn.length === 0 ? null : drawn[0].split(':').slice(1).join(':')
}

/** Scroll the Task Group Panel back to its top, the way a reader's wheel does. */
async function wheelUpOverTaskGroups() {
  const at = await app.tab.evaluate(() => {
    const box = document.querySelector('[data-role="Task Group Panel"]')?.getBoundingClientRect()
    return box === undefined ? null : { x: box.x + box.width / 2, y: box.y + box.height / 2 }
  })
  if (at === null) return
  await app.tab.mouse.move(at.x, at.y)
  for (let turn = 0; turn < 10; turn += 1) await app.tab.mouse.wheel(0, -600)
  await app.tab.waitForTimeout(300)
}

async function buildTheBoard() {
  await emptyTheApp()
  const leftover = await theOnlyTaskGroupsName()
  // ⛔ EVERY PRESS IS CHECKED. A task group below the fold is not in the tree (HF-9),
  // so `pressRow` can find nothing and return quietly -- and the next `nameIt`
  // would then type into whatever field happened to be open, which is how two
  // task groups landed under the wrong parent on the first run.
  const pressAdd = (parent) => (parent === null
    ? app.pressHead('addRoot')
    : app.pressRow(parent, 'add'))
  const stand = async (parent, kids) => {
    for (const [name, grandKids] of kids) {
      let done = await pressAdd(parent)
      // The view can park below the content after a write (the note above
      // theOnlyTaskGroupsName); a wheel-up over the panel brings the parent back.
      if (done === false) {
        await wheelUpOverTaskGroups()
        done = await pressAdd(parent)
      }
      if (done === false) {
        throw new Error(`could not press add for ${name} under ${parent ?? '段 0'} `
          + `-- drawn: ${JSON.stringify(await app.rows())}`)
      }
      await nameIt(name)
      await stand(name, grandKids)
    }
  }
  await stand(null, SAMPLE_TREE)

  // ⭐ NOW the leftover can go: the document holds the sample's task groups, so taking
  // it away cannot drive the count to zero and cannot raise the invariant again.
  if (leftover !== null) {
    const gone = await app.pressRow(leftover, 'del')
    if (gone === false) {
      throw new Error(`could not delete the leftover task group ${JSON.stringify(leftover)} `
        + `-- drawn: ${JSON.stringify(await app.rows())}`)
    }
    const asked = await app.tab.$('[data-confirmation-answer="proceed"]')
    if (asked !== null) {
      const box = await asked.boundingBox()
      await app.tab.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
      await app.tab.mouse.down(); await app.tab.mouse.up()
      await app.tab.waitForTimeout(350)
    }
    await app.away()
  }
}

// ------------------------------------------------------------- the diff ----

const SCRIPT = [
  ['head', 'headFoldAll'],
  ['head', 'headOne'],
  ['head', 'headOne'],
  ['head', 'headOpenAll'],
  ['row', 'Mobile Client', 'foldAll'],
  ['row', 'Mobile Client', 'openOne'],
  ['row', 'Phone App', 'openOne'],
  ['row', 'Mobile Client', 'foldAll'],
  ['row', 'Mobile Client', 'openAll'],
  ['row', 'Phone App', 'hideSelf'],
  ['row', 'Mobile Client', 'openOne'],
  ['row', 'Phone App', 'foldAll'],
  ['row', 'Whole Product', 'hideSelf'],
  ['head', 'headOne'],
  ['head', 'headOpenAll'],
  ['row', 'Phase Bars', 'foldAll'],
  ['row', 'Phase Bars', 'openOne'],
  ['row', 'Back Office', 'foldAll'],
  ['row', 'Back Office', 'openOne'],
  // ⭐ PINNING, WHICH THE FOLD FAMILY ABOVE NEVER TOUCHES. FR-098 lifts a
  // pinned task group out of the scrolling flow to the top, so every reading below
  // moves: `rows` because the order changes, `pinned` because the set does.
  // ⛔ The sample lifts only while its `pinTop` box is ticked, and it is
  // ticked by default -- do not untick it, or the two stop being comparable.
  ['row', 'Back Office', 'pin'],
  ['row', 'Mobile Client', 'pin'],
  // ⭐ A PINNED TASK GROUP MUST SURVIVE THE FOLD FAMILY (FR-098: only a folded or a
  // hidden ancestor may stop it being drawn).
  ['head', 'headFoldAll'],
  ['head', 'headOpenAll'],
  // ⭐ THE SAME ENTRANCE TAKES THE PIN OFF AGAIN (FR-098 puts both on one).
  ['row', 'Mobile Client', 'pin'],
  ['row', 'Back Office', 'pin'],

  // ------------------------------------------------------------------------
  // ⭐ FIFTEEN MORE MOVES, AND WHAT THEY REACH THAT THE TWENTY-FIVE
  // ABOVE NEVER DO. 25/25 agreeing is not "there is nothing left to find" --
  // it is "there is nothing left being asked". Measured over the board this
  // file builds, the twenty-five never once:
  //   - pressed anything on a task group at the DEEPEST tier the sample seeds (`L3`:
  //     `Phone Sign In`, `Phone Home Screen`),
  //   - pressed an entrance the two sides draw FAINT, so nothing checked that a
  //     spent press changes nothing on either side (FR-029 MUST NOT lets the
  //     press through so the reason can be told -- it does not let it act),
  //   - held more than TWO pins at once, or took the MIDDLE one off,
  //   - folded a PINNED task group's own parent, which is the one thing FR-098 allows
  //     to stop a pinned task group being drawn,
  //   - hid a pinned task group with `hideSelf`.
  //
  // ⛔ THE FIRST OF THEM IS A NORMALIZER, NOT A QUESTION. The twenty-five above
  // leave the board in a state this file does not spell out anywhere, and a
  // move whose meaning depends on an unstated state is a move nobody can read.
  // `headOpenAll` is still compared like every other step.
  ['head', 'headOpenAll'],

  // ⭐ A LEAF'S OPEN-ONE ENTRANCE IS DRAWN AND SPENT ON BOTH SIDES. The sample
  // draws it faint (its `faint` option stands at "draw faintly") and GRS marks it
  // `aria-disabled`; FR-029 (MUST NOT) forbids taking the press away, so both
  // receive it. ⛔ WHAT MUST NOT HAPPEN IS A CHANGE -- all four readings are
  // compared after it, so a side that quietly acts on a spent entrance is
  // caught here and nowhere else on this board.
  ['row', 'Phone Sign In', 'openOne'],

  // ⭐ THE DEEPEST TIER THE SAMPLE SEEDS, PINNED. Every pin above was on `L1`.
  ['row', 'Phone Sign In', 'pin'],
  // ⭐ FR-098's ONE EXCEPTION, PRESSED. "only a folded ancestor or a hidden ancestor may keep
  // a pinned task group from being drawn" -- so folding `Phone App` must take its
  // pinned child off the board even though the pin is still on, and opening one
  // tier again must bring it back still pinned.
  ['row', 'Phone App', 'foldAll'],
  ['row', 'Phone App', 'openOne'],

  // ⭐ THREE PINS, IN THREE DIFFERENT SUBTREES AND AT THREE DIFFERENT TIERS.
  // FR-098 (MUST NOT) "no pinned task group may outrank another -- stack them from the top in
  // the order they were fixed", and with two pins a tree-ordered stack and a
  // fixing-ordered stack can agree by accident. With three they cannot.
  ['row', 'Billing', 'pin'],
  ['row', 'Whole Product', 'pin'],

  // ⭐ THE WHOLE FOLD FAMILY, RUN WITH THREE PINS STANDING.
  ['head', 'headFoldAll'],
  ['head', 'headOne'],
  ['head', 'headOpenAll'],

  // ⭐ A PINNED TASK GROUP HIDDEN BY ITS OWN ENTRANCE, AND BROUGHT BACK BY ITS PARENT.
  ['row', 'Billing', 'hideSelf'],
  ['row', 'Back Office', 'openOne'],

  // ⭐ THE MIDDLE PIN COMES OFF FIRST. Taking the last one fixed off leaves a
  // stack that reads the same whichever rule built it; taking the middle one
  // off does not.
  ['row', 'Whole Product', 'pin'],
  ['row', 'Phone Sign In', 'pin'],
  ['row', 'Billing', 'pin'],

  // ⭐ A SPENT ENTRANCE PRESSED A SECOND TIME. The press just above armed
  // `Back Office`'s open-one by hiding a child; with both children back it is
  // spent, and this presses it again. ⛔ The board must not move.
  ['row', 'Back Office', 'openOne'],

  // ⭐ FR-098's OTHER EXCEPTION: A HIDDEN ANCESTOR, NOT A FOLDED ONE. The task group is
  // pinned at `L3` and its parent is taken away by that parent's OWN entrance
  // (`hideSelf`, IC-59), which is a different press from folding the parent's
  // children -- and the requirement names both.
  ['row', 'Phone Sign In', 'pin'],
  ['row', 'Phone App', 'hideSelf'],
  // ⛔ `openAll` AND NOT `openOne`, AND THE DIFFERENCE WAS MEASURED. A task group's
  // open-one entrance brings back its DIRECT children only; `Phone Sign In` is a
  // grandchild of `Mobile Client`, so after `openOne` it is still away -- BOTH
  // SIDES AGREED ON THAT (measured: "could not be pressed (sample:
  // false, GRS: false)"), which is the two behaving alike and this file asking a
  // move that cannot land. ⭐ An unpressable move is a failure here on purpose,
  // so the mistake showed rather than passing quietly.
  ['row', 'Mobile Client', 'openAll'],
  ['row', 'Phone Sign In', 'pin'],

  // ⭐ A TASK GROUP WITH NO CHILDREN AT ALL. `Tablet App` is a leaf, so both its
  // fold-all and its open-all are drawn spent on both sides. The twenty-five
  // pressed neither on a leaf.
  ['row', 'Tablet App', 'foldAll'],
  ['row', 'Tablet App', 'openAll'],

  // ⭐ FOLD-ALL PRESSED TWICE. The second press is spent on both sides.
  ['row', 'Mobile Client', 'foldAll'],
  ['row', 'Mobile Client', 'foldAll'],
  ['row', 'Mobile Client', 'openAll'],

  // ------------------------------------------------------------------------
  // ⭐ TWENTY-FIVE MORE MOVES, AND WHAT THE FIFTY ABOVE NEVER ASKED.
  // 50/50 agreeing is again not "there is nothing left to find" -- it is
  // "there is nothing left being asked". ⭐ MEASURED OVER THIS BOARD, not
  // guessed: the eleven task groups the sample seeds and the five acts a task group carries
  // make 55 cells, and the fifty above press 20 of them. THIRTY-FIVE ARE
  // NEVER PRESSED, and THREE TASK GROUPS ARE NEVER TOUCHED AT ALL --
  // "Phase Gates", "Phone Home Screen", "Reporting".
  //   - the deepest tier (`L3`) receives only `openOne` and `pin`; its
  //     `hideSelf`, `foldAll` and `openAll` are never pressed,
  //   - "Whole Product", the FIRST root, never receives one press of the fold
  //     family -- only `hideSelf` and `pin`,
  //   - no parent ever has EVERY child away at once, so nothing asks what a task group
  //     holding nothing draws,
  //   - folding and hiding are never combined on the same subtree, though
  //     `HR-6` (MUST) makes hiding do both: "also put that task group and everything under it
  //     in the folded state",
  //   - a pinned task group and a pinned ANCESTOR of it never stand together, so the
  //     pinned stack is never asked to hold a parent and its own child,
  //   - a pinned task group is never folded BY ITS OWN entrance, so a count is never
  //     read off a task group while it is lifted out of the flow,
  //   - the head's own entrances are never pressed twice running except
  //     `headOne`, so a SPENT HEAD entrance is never pressed at all -- every
  //     spent press above is on a task group.
  //
  // ⛔ THE PIN CAP IS DELIBERATELY NOT REACHED. `S-127` (`pinnedTaskGroupMax`) stands
  // at 5 and FR-098 (MUST) has GRS refuse the sixth and tell the reader; the
  // sample has no cap and would simply take it. That is a difference the
  // SPECIFICATION wins, but it is not a difference this file can express -- a
  // `KNOWN_DIVERGENCES` entry excuses a whole READING for the whole run, which
  // would blind every other move. ⭐ So this block holds at most FOUR pins, and
  // the cap stays a question for a test that can name it.

  // ⛔ A NORMALIZER AND A QUESTION AT ONCE. The fifty leave the board open, so
  // this press is the head's open-all with nothing left to open -- the first
  // SPENT HEAD entrance this file presses. FR-029 (MUST NOT) lets the press
  // through so the reason can be told; ⛔ what must not happen is a change.
  ['head', 'headOpenAll'],
  // ⭐ THE HEAD'S FOLD-ALL PRESSED TWICE. `headOne` is the only head entrance
  // the fifty press twice running, and it is never spent when they do.
  ['head', 'headFoldAll'],
  ['head', 'headFoldAll'],
  ['head', 'headOpenAll'],

  // ⭐ EVERY CHILD OF ONE PARENT TAKEN AWAY. "Reporting" is a task group the fifty
  // never touch, and with "Billing" already away "Back Office" becomes a task group
  // holding nothing -- which is what its count and its arming are then asked.
  ['row', 'Billing', 'hideSelf'],
  ['row', 'Reporting', 'hideSelf'],
  // ⭐ FOLDING A PARENT WHOSE CHILDREN ARE ALREADY HIDDEN. The two ways a task group
  // can be away are never combined above. `HR-6` already folded each child as
  // it was hidden, so this asks what folding the parent adds on top.
  ['row', 'Back Office', 'foldAll'],
  // ⭐ AND OPEN-ALL OVER BOTH. `HR-6` names the parent's OPEN-ONE (`HR-7`) as
  // what brings a hidden task group back; whether open-all does it too is a question
  // neither side has been asked. ⛔ Back Office's open-all is one of the 35
  // cells never pressed.
  ['row', 'Back Office', 'openAll'],

  // ⭐ HIDE-SELF AT THE DEEPEST TIER, on a task group the fifty never touch. `L3`
  // above receives only `openOne` and `pin`.
  ['row', 'Phone Home Screen', 'hideSelf'],
  // ⭐ OPEN-ALL ON A PARENT WITH A HIDDEN CHILD -- another never-pressed cell,
  // and the same question as `Back Office` asked one tier deeper.
  ['row', 'Phone App', 'openAll'],

  // ⭐ A PINNED TASK GROUP AND A PINNED ANCESTOR OF IT, STANDING TOGETHER. Every pin
  // above sits in a subtree of its own. FR-098 (MUST NOT) "never draw the same task group in its
  // original vertical position too" and stacks the pinned in the order they were
  // fixed -- with a parent and its own child both lifted, a stack that quietly
  // keeps tree order and one that keeps fixing order cannot read alike.
  ['row', 'Phone App', 'pin'],
  ['row', 'Phone Sign In', 'pin'],
  // ⭐ FR-098's FOLDED-ANCESTOR EXCEPTION WHERE THE ANCESTOR IS ITSELF PINNED.
  // "a pinned task group is left undrawn only when it is under a task group a person folded (`HR-1a` of table T-015)
  // or under a task group that was hidden (`HR-6` of the same table)
  // (MUST)" -- above, the folded ancestor was an ordinary task group. Here it is
  // itself lifted out of the flow, so the child is under a parent that is no
  // longer in the place it was folded in.
  ['row', 'Phone App', 'foldAll'],
  ['row', 'Phone App', 'openOne'],

  // ⭐ FOUR PINS, AT TWO TIERS, WITH A PARENT-CHILD PAIR AMONG THEM. Three was
  // the most the fifty held, and those three shared no ancestry.
  // "Phase Gates" is a task group the fifty never touch; the pin of "Tablet App" is one
  // of the 35 cells never pressed.
  ['row', 'Phase Gates', 'pin'],
  ['row', 'Tablet App', 'pin'],
  // ⭐ THE HEAD'S FOLD FAMILY OVER THAT STACK. Above it was run over three
  // pins that no fold could reach through a shared ancestor.
  ['head', 'headFoldAll'],
  ['head', 'headOpenAll'],
  // ⭐ THE FIRST-FIXED PIN COMES OFF. The block above took the MIDDLE one off;
  // taking the HEAD of the stack off asks whether the rest keep the order they
  // were fixed in, or quietly re-stack. ⛔ It also leaves a pinned task group whose
  // pinned ancestor has just stopped being pinned.
  ['row', 'Phone App', 'pin'],

  // ⭐ THE FOLD FAMILY ON THE FIRST ROOT, WHICH NEVER RECEIVES ONE PRESS OF IT
  // ABOVE -- and it now carries a pinned child, so folding it is FR-098's
  // exception reached from a third direction.
  ['row', 'Whole Product', 'foldAll'],
  ['row', 'Whole Product', 'openOne'],

  // ⭐ A PINNED TASK GROUP FOLDED BY ITS OWN ENTRANCE. Pins and a task group's own fold are
  // never combined on one task group above, so no count has ever been read off a task group
  // while FR-098 holds it out of the scrolling flow.
  ['row', 'Mobile Client', 'pin'],
  ['row', 'Mobile Client', 'foldAll'],
  ['row', 'Mobile Client', 'openAll'],
  ['row', 'Mobile Client', 'pin'],
]

const say = (step) => step[0] === 'head' ? `head:${step[1]}` : `${step[1]}:${step[2]}`

/**
 * Readings where the sample and GRS are MEANT to differ, and why.
 *
 * ⛔⛔ THE SAMPLE IS NOT THE AUTHORITY -- the specification is. The sample is a
 * design reference the user approved for look and behavior, and where a
 * requirement decides something the sample got another way, the requirement
 * wins. ⚠️ Without this list a justified difference prints as ⛔ for ever, and
 * the obvious way to make the number go up is to break the requirement.
 *
 * ⭐ Measured: pinning `Back Office` then `Mobile Client` gives
 *    the sample ["Mobile Client","Back Office"] -- its document order
 *    GRS        ["Back Office","Mobile Client"] -- the order they were fixed
 * FR-098 (MUST NOT) "no pinned task group may outrank another -- stack them from the top in
 * the order they were fixed", so GRS is right and the sample keeps tree order.
 * `S-126` is an array for exactly this reason.
 */
const KNOWN_DIVERGENCES = [
  {
    reading: 'rows  ',
    why: 'FR-098: pinned task groups stack in the order they were fixed, not tree order',
  },
  {
    reading: 'pinned',
    why: 'FR-098: pinned task groups stack in the order they were fixed, not tree order',
  },
  // ⭐ AN ENTRANCE ONLY GRS HAS, NAMED ONE BY ONE (DFC-1006, JDG-672). An entry
  // with `onlyInGrs` excuses exactly the items that start with it and nothing
  // else of the reading -- any other difference in `arming` still fails.
  {
    reading: 'arming',
    onlyInGrs: 'head:IC-106=',
    why: 'HF-20: the head of the Task Group Panel holds an entrance that deletes every task group (IC-106); '
      + 'the sample has no such entrance, so GRS alone draws it',
  },
  {
    reading: 'arming',
    onlyInGrs: 'head:IC-173=',
    why: 'HF-23 (CR-913): the head of the Task Group Panel holds Collapse All One Level (IC-173, HR-10); '
      + 'the sample has no such entrance, so GRS alone draws it, faint by IMPS-1980',
  },
  {
    reading: 'arming',
    onlyInGrs: 'head:IC-172=',
    why: 'HF-22 (CR-913): the head of the Task Group Panel holds Expand All One Level (IC-172, HR-9); '
      + 'the sample has no such entrance, so GRS alone draws it, faint by IMPS-1980',
  },
  // ⭐ A PIN OUTLIVES A HIDE AND A FOLD (CR-862, JDG-3804, JDG-3811). Table T-329's TD-2 and TD-3 let a
  // pinned task group through its own hide and through every hide or fold above it, and TD-5 keeps it at
  // any zoom; the pin draws that one task group and no ancestor or child. The sample predates the ruling:
  // it drops a pinned task group with its folded or hidden ancestor, and its own hide drops the pin too.
  // ⛔ The sample is NOT changed to follow -- it is the record of the rule before CR-862.
  // ⭐ AN ENTRY WITH `move` EXCUSES THE NAMED READINGS OF THAT ONE MOVE AND NOTHING ELSE, and every run
  // prints both sides. ⛔ One whose reading never differs over the whole run fails it, like a stale
  // defect pin: an excuse for a difference that is gone has rotted.
  ...[
    ['Phone App:foldAll', 'the pinned child Phone Sign In stays drawn under the fold (TD-3)'],
    ['Phone App:hideSelf', 'the pinned child Phone Sign In stays drawn under the hidden Phone App (TD-3)'],
    ['head:headOne', 'the pinned Phone Sign In and Billing stay drawn when the top level is folded (TD-3)'],
    ['Billing:hideSelf', 'the pinned Billing stays drawn under its own hide and keeps its pin (TD-2); '
      + 'the sample drops both'],
    ['Billing:pin', 'GRS takes the pin off the hidden Billing, which then stays hidden (TD-2); '
      + 'the sample had dropped the pin with the hide, so the same press pins it again',
    ['rows  ', 'counts', 'arming']],
    ['Whole Product:foldAll', 'the pinned grandchild Phase Gates stays drawn under the fold (TD-3)'],
    ['Mobile Client:foldAll', 'the pinned Phone Sign In and Tablet App stay drawn under the fold (TD-3)'],
    ['head:headFoldAll', 'every pinned task group stays drawn when the head folds every task group, top level '
      + 'included (TD-2, TD-3); a drawn pinned top-level task group keeps the head\'s fold-all armed (HF-12)'],
  ].map(([move, what, readings = ['rows  ', 'counts', 'arming', 'pinned']]) => ({
    move,
    readings,
    why: `CR-862 (JDG-3804, JDG-3811): a pin beats a hide and a fold -- ${what}`,
  })),
]

/** An item only GRS holds, excused by name for this reading? */
const excusedInGrs = (what, item) =>
  KNOWN_DIVERGENCES.some((one) =>
    one.reading === what && one.onlyInGrs !== undefined && item.startsWith(one.onlyInGrs))

/**
 * Is this a difference the specification has already settled -- an ordering
 * the whole reading is excused for, or only items GRS alone is meant to hold?
 */
const isKnownForEveryMove = (what, onlySample, onlyApp) => {
  if (onlySample.length > 0) return false
  if (onlyApp.length > 0) return onlyApp.every((item) => excusedInGrs(what, item))
  return KNOWN_DIVERGENCES.some((one) => one.reading === what && one.onlyInGrs === undefined)
}

// ⭐ THE READING-WIDE RULES ARE JUDGED FIRST: a move-scoped entry only catches what they leave, so its
// reason is printed, and its reading counted as differing, only where it is the one doing the excusing.
const isKnown = (what, onlySample, onlyApp, move) =>
  isKnownForEveryMove(what, onlySample, onlyApp) || movedDivergenceFor(move, what) !== null

const whyKnown = (what, onlySample, onlyApp, move) => {
  if (!isKnownForEveryMove(what, onlySample, onlyApp)) return movedDivergenceFor(move, what).why
  return KNOWN_DIVERGENCES.filter((one) => one.reading === what).map((one) => one.why).join('; ')
}

/** The move-scoped divergence that excuses this reading of this move, or `null`. */
function movedDivergenceFor(move, what) {
  return KNOWN_DIVERGENCES.find((one) => one.move === move && one.readings.includes(what)) ?? null
}

/** Is every move-scoped divergence one this run could actually reach? */
function theMovedDivergencesAreUsable() {
  const moves = new Set(SCRIPT.map(say))
  const complaints = []
  for (const one of KNOWN_DIVERGENCES.filter((entry) => entry.move !== undefined)) {
    if (!moves.has(one.move)) complaints.push(`${one.move} is a move this script never makes`)
    for (const what of one.readings) {
      if (!READINGS.includes(what)) complaints.push(`${one.move} names the reading ${JSON.stringify(what)}`)
    }
    if (typeof one.why !== 'string' || one.why.trim() === '') complaints.push(`${one.move} gives no reason`)
  }
  if (complaints.length === 0) return true
  console.log('⛔⛔ THE MOVE-SCOPED DIVERGENCES CANNOT BE USED AS WRITTEN')
  for (const why of complaints) console.log(`    ${why}`)
  return false
}

// ------------------------------ the second list, and it is not the first ----

/**
 * Moves that fail today because a DEFECT IS OPEN.
 *
 * ⛔⛔ THIS LIST IS NOT `KNOWN_DIVERGENCES`, AND THE TWO MUST NEVER BE MERGED.
 * That list says "the specification says the two differ" and the difference is
 * correct. This one says "the product is broken" and the difference is a bug
 * somebody still owes a fix for. Excusing a defect on the divergence list is
 * how a defect quietly turns into a design decision nobody ever took.
 *
 * ⭐ WHAT AN ENTRY BUYS. A green baseline. A step that is known to fail stops
 * hiding a NEW regression behind it, because the new one is the only ⛔ left.
 *
 * ⭐ WHAT AN ENTRY COSTS. A promise that it goes away the day the defect does.
 * ⛔ SO AN ENTRY WHOSE MOVE UNEXPECTEDLY AGREES FAILS THE RUN -- see
 * `agreedIn` and the stale-pin block at the end. A list that silently keeps
 * passing entries is exactly how a pin rots into decoration.
 *
 * ⛔ AN ENTRY IS NOT A PLACE TO PARK A MOVE THAT MERELY FAILS. It must name a
 * row of `docs/development-records/defects.md`, and `theDefectListIsUsable`
 * fails the run when the move is not one this script makes, when the reading
 * is not one of the four taken, or when the reading is ALREADY excused by
 * `KNOWN_DIVERGENCES` -- a pin that can never be reached says nothing.
 *
 * ⚠️ A MOVE THAT CANNOT BE PRESSED AT ALL IS NOT EXCUSED BY THIS LIST. That
 * path stays exactly as it was: an entrance that is not there is a failure.
 * Nothing here is allowed to soften it.
 *
 * ⚠️ EMPTY, AND MEASURED SO. The four defects once pressed out of the shipped
 * build and pinned here have all been closed:
 *
 *   DFC-06   a comment box could not be placed. One seam was missing: the armed
 *          comment-box entrance planned no command at all. Fixed and measured.
 *   DFC-147  the watermark entrance was inert -- `ENTRY` had no key for IC-41, so
 *          the press reached every member and changed nothing. FR-020 now
 *          raises U-60 `Watermark Unlock` and the press writes the setting.
 *   DFC-181  never a defect. The task group bands do not move; two LANES inside one band
 *          trade, which is table T-014's ST-2 ordering and ST-3's greedy pass
 *          doing what they say, and Ctrl+Y reproduces the trade with no pointer
 *          in it -- so it belongs to the document, not to holding the grab.
 *   DFC-182  a bar's dummy ignored where it was dropped. FR-043 now says the
 *          dropped day is the actual start, and the code writes it.
 *
 * ⛔ SO THEY ARE NOT PINNED ANYWHERE ANY MORE. `PINNED` in
 * `tests/system/open-defect-pins.test.ts` is the empty list, and its own last
 * case is what says so out loud. ⚠️ This note used to claim the four were
 * pinned there; it was true when it was written and rotted when they closed.
 *
 * ⭐ WHAT REMAINS TRUE IS THE REASON THIS BOARD EXCUSES NOTHING.
 * `studies/11-row-controls/row-controls-sample.html` is a ROW
 * CONTROLS sample: it has rows, and nothing else -- no task bars, no schedule
 * canvas to place a box on, no watermark. An open defect about any of those is
 * not a question this harness can ask, whoever is holding it.
 *
 * ⭐ THE MECHANISM IS STILL EXERCISED ON EVERY RUN -- `theMechanismWorks`
 * below drives it over a pretend entry -- so that an empty list cannot quietly
 * decay into a no-op that would wave a real entry through.
 */
const KNOWN_DEFECTS = [
  // {
  //   move: 'Phone App:hideSelf',  // spelled exactly as `say(step)` spells it
  //   reading: 'rows  ',           // one of READINGS
  //   ledger: 'DFC-000',             // the row of docs/development-records/defects.md
  //   wrong: 'one line saying what the product does instead',
  // },
]

/** The four readings a step takes, spelled as the step prints them. */
const READINGS = ['rows  ', 'counts', 'arming', 'pinned']

/** The entry of `list` that excuses this move's reading, or `null`. */
const defectIn = (list, move, what) =>
  list.find((one) => one.move === move && one.reading === what) ?? null

const defectFor = (move, what) => defectIn(KNOWN_DEFECTS, move, what)

/**
 * Entries of `list` for this move whose reading did NOT differ -- the pins
 * that have stopped being true.
 */
const agreedIn = (list, move, whatDiffered) =>
  list.filter((one) => one.move === move && !whatDiffered.includes(one.reading))

const agreedDespiteThePin = (move, whatDiffered) =>
  agreedIn(KNOWN_DEFECTS, move, whatDiffered)

/**
 * Drive the mechanism over a pretend entry, so that it is measured and not
 * merely present.
 *
 * ⭐ WHY THIS EXISTS AT ALL. `KNOWN_DEFECTS` is empty, and an empty list makes
 * every line that reads it unreachable -- a rename or a bad edit could turn
 * the whole thing into a no-op and no run would notice until the day somebody
 * added a real entry and it was waved through. Six assertions cost nothing and
 * keep the list honest while it is empty.
 */
function theMechanismWorks() {
  const pretend = [{
    move: 'head:headOne',
    reading: 'counts',
    ledger: 'DFC-000',
    wrong: 'a pretend entry, used by this self-check and nowhere else',
  }]
  const complaints = []
  const ok = (claim, why) => { if (claim !== true) complaints.push(why) }
  ok(defectIn(pretend, 'head:headOne', 'counts') !== null,
    'a move and reading that ARE pinned were not recognized')
  ok(defectIn(pretend, 'head:headOne', 'rows  ') === null,
    'a pin leaked onto a reading it does not name')
  ok(defectIn(pretend, 'head:headOpenAll', 'counts') === null,
    'a pin leaked onto a move it does not name')
  ok(agreedIn(pretend, 'head:headOne', ['counts']).length === 0,
    'a pin was called stale while the reading it names still differs')
  ok(agreedIn(pretend, 'head:headOne', ['rows  ']).length === 1,
    'a pin whose reading now agrees was not caught')
  ok(agreedIn(pretend, 'head:headOne', []).length === 1,
    'a pin on a step where nothing differs at all was not caught')
  // ⛔ The end-of-run verdict keeps the entries themselves in a Set, so it
  // depends on OBJECT IDENTITY surviving the loop. A future edit that mapped
  // or copied an entry on the way in would silently call every pin stale.
  const failed = new Set([pretend[0]])
  ok(pretend.filter((one) => !failed.has(one)).length === 0,
    'a pin that DID fail was still counted as never having failed')
  ok(pretend.filter((one) => !new Set().has(one)).length === 1,
    'a pin that never failed was not counted as stale')
  if (complaints.length === 0) {
    console.log('⭐ the known-defect mechanism was driven over a pretend entry: 8/8 hold')
    return true
  }
  console.log('⛔⛔ THE KNOWN-DEFECT MECHANISM IS BROKEN -- it cannot be trusted '
    + 'to hold a real entry')
  for (const why of complaints) console.log(`    ${why}`)
  return false
}

/** Is every entry one this run could actually reach? */
function theDefectListIsUsable() {
  const moves = new Set(SCRIPT.map(say))
  const complaints = []
  for (const one of KNOWN_DEFECTS) {
    const who = `${one.ledger ?? '(no ledger row)'} ${one.move ?? '(no move)'}`
    if (typeof one.ledger !== 'string' || /^DFC-\d+$/.test(one.ledger) === false) {
      complaints.push(`${who} names no row of docs/development-records/defects.md`)
    }
    if (typeof one.wrong !== 'string' || one.wrong.trim() === '') {
      complaints.push(`${who} says nothing about what the product does instead`)
    }
    if (!moves.has(one.move)) {
      complaints.push(`${who} names a move this script never makes`)
    }
    if (!READINGS.includes(one.reading)) {
      complaints.push(`${who} names the reading ${JSON.stringify(one.reading)}, `
        + `which is not one of ${JSON.stringify(READINGS)}`)
    }
    if (KNOWN_DIVERGENCES.some((other) => other.reading === one.reading && other.onlyInGrs === undefined)) {
      complaints.push(`${who} pins a reading KNOWN_DIVERGENCES already excuses, `
        + 'so the pin can never be reached')
    }
  }
  if (complaints.length === 0) return true
  console.log('⛔⛔ THE KNOWN-DEFECT LIST CANNOT BE USED AS WRITTEN')
  for (const why of complaints) console.log(`    ${why}`)
  return false
}

/** Print the list, loudly, whether or not it holds anything. */
function sayTheDefects(when) {
  console.log('')
  console.log('=============================================================')
  console.log(`⛔⛔ KNOWN DEFECTS -- moves excused because THE PRODUCT IS BROKEN (${when})`)
  if (KNOWN_DEFECTS.length === 0) {
    console.log('    none: no move on THIS board is excused by an open defect.')
    console.log('    ⚠️  That is not a claim that the product has none. It says only')
    console.log('    that no OPEN row of docs/development-records/defects.md is a')
    console.log('    question a ROW CONTROLS sample can be asked -- it has rows and')
    console.log('    nothing else: no task bars, no canvas, no watermark.')
    // ⛔ NO SENTENCE ABOUT ANOTHER FILE'S STATE BELONGS HERE. A copy of, say,
    // the PINNED list of tests/system/open-defect-pins.test.ts rots at the
    // next pin, and so would a corrected copy, so what is printed is
    // only what THIS file can vouch for -- its own list, above.
    console.log('    ⭐ Which pins stand is the pin file\'s own to report, and it')
    console.log('    prints them on its own run. This board does not repeat them.')
  }
  for (const one of KNOWN_DEFECTS) {
    console.log(`    ⛔⛔ ${one.ledger}  ${one.move}  [${one.reading}]`)
    console.log(`         ${one.wrong}`)
  }
  console.log('=============================================================')
  console.log('')
}

async function run() {
  // ⛔ BEFORE ANY BOARD IS BUILT. A broken or unusable list would decide which
  // of the steps below counts, so it is judged first and the run stops here.
  const listIsSound = theMechanismWorks() && theDefectListIsUsable() && theMovedDivergencesAreUsable()
  sayTheDefects('opening')
  if (listIsSound !== true) return 1

  console.log('building the sample’s board in GRS through the UI ...')
  await buildTheBoard()

  // ⛔⛔ THE PANEL IS WIDENED BEFORE ONE NAME IS READ, AND IT IS NOT A
  // CONVENIENCE. FR-085 (MUST) cuts a name that does not fit the width the
  // `Task Group Panel` leaves it, and since CR-336 the formula subtracts the
  // grab strip and its gap as well, so at this window "Phone Home Screen" at
  // depth 2 is drawn "Phone Home Sc...". ⭐ FR-085's own last clause says what
  // to do about it -- "a reader who wants the whole text widens the panel (`FR-052`)" -- and
  // HF-15 of table T-051 repeats it. So the harness
  // widens the panel by dragging U-24 `Panel Divider`, which is a reader's
  // move and not a change to the product.
  // ⛔ THE COMPARISON ITSELF IS NOT LOOSENED BY ONE CHARACTER. Both sides are
  // still `depth:whole name`, compared whole and in order -- a cut name and a
  // different name must never read alike, because telling them apart is the
  // only thing this gate does.
  if ((await app.showWholeNames()) !== true) {
    console.log('⛔ THE TASK GROUP NAMES ARE STILL BEING CUT AFTER WIDENING THE PANEL '
      + '-- nothing after this is comparable')
    console.log('   still cut:', JSON.stringify(await app.cutTaskGroups()))
    return 1
  }

  const built = await app.rows()
  const seeded = await sample.rows()
  console.log('sample seed :', JSON.stringify(seeded))
  console.log('GRS built   :', JSON.stringify(built))
  if (JSON.stringify(built) !== JSON.stringify(seeded)) {
    console.log('⛔ THE BOARDS DO NOT MATCH -- nothing after this is comparable')
    return 1
  }
  console.log('✅ the boards match\n')

  let diverged = 0
  // Steps whose only unexplained readings are ones an OPEN DEFECT owns.
  let onOpenDefects = 0
  // ⭐ WHICH PINS ACTUALLY EARNED THEIR KEEP. A pin is live when the move it
  // names failed AT LEAST ONCE in this run. ⛔ It is judged over the WHOLE run
  // and not step by step, because `SCRIPT` makes several moves twice -- pinning
  // and unpinning are the same entrance (FR-098) -- so one occurrence agreeing
  // says nothing on its own. Measured: a per-step verdict called one live pin
  // stale because the second press took the pin off again.
  const pinsThatFailed = new Set()
  // ⭐ THE SAME VERDICT FOR A MOVE-SCOPED DIVERGENCE: `move|reading` pairs that differed at least once.
  const movedThatDiffered = new Set()
  for (const step of SCRIPT) {
    // ⛔⛔ A PRESS THAT LANDS ON NOTHING IS A FAILURE, NOT A PASS. Both sides
    // return false when the entrance is not there, and until this was checked
    // an unpressable step compared two UNCHANGED boards and printed ✅ -- the
    // step tested nothing and said it agreed.
    const landed = step[0] === 'head'
      ? [await sample.pressHead(step[1]), await app.pressHead(step[1])]
      : [await sample.pressRow(step[1], step[2]), await app.pressRow(step[1], step[2])]
    if (landed[0] === false || landed[1] === false) {
      diverged += 1
      console.log(`⛔ ${say(step)} -- could not be pressed `
        + `(sample: ${landed[0]}, GRS: ${landed[1]})`)
      continue
    }
    // ⭐ THREE READINGS, NOT ONE. The drawn task groups say what happened; the counts
    // say what each task group is holding away (HF-18); the arming says which
    // entrances FR-029 spends. A build could match on any one and differ on
    // the others.
    // ⛔ THE ARMING IS COMPARED AS A SET. The two draw their entrances in
    // different orders inside a task group -- the sample by its own print order, GRS by
    // HF-4's right-to-left placement -- and the ORDER is HF-4's business, not
    // this comparison's. ⭐ The task groups and the counts ARE compared in order,
    // because the order task groups stand in is exactly what the fold family decides.
    const sorted = (list) => [...list].sort()
    const readings = [
      ['rows  ', await sample.rows(), await app.rows()],
      ['counts', sorted(await sample.counts()), sorted(await app.counts())],
      ['arming', sorted(await sample.faint()), sorted(await app.faint())],
      // ⭐ COMPARED IN ORDER. FR-098 says pinned task groups are stacked in the order
      // they were fixed, so the order IS the rule being checked.
      ['pinned', await sample.pinned(), await app.pinned()],
    ]
    let wrong = readings
      .filter(([, left, right]) => JSON.stringify(left) !== JSON.stringify(right))
      .map(([what, left, right]) => [
        what,
        left.filter((one) => !right.includes(one)),
        right.filter((one) => !left.includes(one)),
        left,
        right,
      ])
    // ⭐ A DIFFERENCE THE SPECIFICATION HAS ALREADY SETTLED IS NOT A FAILURE,
    // but it is never silent either -- it prints its reason every run.
    const move = say(step)
    for (const [what, onlySample, onlyApp] of wrong) {
      if (!isKnownForEveryMove(what, onlySample, onlyApp)) movedThatDiffered.add(`${move}|${what}`)
    }
    const settled = wrong.filter(([what, onlySample, onlyApp]) =>
      isKnown(what, onlySample, onlyApp, move))
    const rest = wrong.filter(([what, onlySample, onlyApp]) =>
      !isKnown(what, onlySample, onlyApp, move))
    // ⭐ THE THIRD CATEGORY, AND IT IS KEPT APART FROM THE SECOND ON PURPOSE.
    // `settled` is "the specification says they differ". `broken` is "a defect
    // is open". Only `unexplained` decides the exit code, so a NEW regression
    // still stands out against a green baseline.
    const broken = rest.filter(([what]) => defectFor(move, what) !== null)
    const unexplained = rest.filter(([what]) => defectFor(move, what) === null)
    if (unexplained.length > 0) diverged += 1
    else if (broken.length > 0) onOpenDefects += 1
    // ⛔⛔ A PIN THAT NOW AGREES IS A FAILURE. The move was listed because a
    // defect made it fail; if it passes, either the defect is fixed and the
    // entry must go, or the entry never described this move in the first place.
    const stale = agreedDespiteThePin(move, wrong.map(([what]) => what))
    const mark = unexplained.length > 0
      ? '⛔'
      : (broken.length > 0 ? '⛔⛔' : (settled.length > 0 ? '⚠️ ' : '✅'))
    console.log(`${mark} ${move}`)
    // ⛔⛔ AND IT SHOWS ITS WORKING. `isKnown` excuses a reading on ONE test --
    // the two hold the same items in a different ORDER -- and says nothing
    // about WHICH order either side took. That is blunt enough to swallow a
    // real find: the moves that stand a pinned task group beside its own pinned
    // ANCESTOR are order questions too, and an excuse that prints only its
    // reason would wave them through unread. ⭐ So both orders are printed
    // every run, and a reader can see that GRS's IS the order they were fixed.
    for (const [what, onlySample, onlyApp, left, right] of settled) {
      console.log(`    ${what} differs as the specification says it should`
        + ` -- ${whyKnown(what, onlySample, onlyApp, move)}`)
      console.log(`    ${what} the sample:`, JSON.stringify(left))
      console.log(`    ${what} GRS       :`, JSON.stringify(right))
    }
    for (const [what, onlySample, onlyApp, left, right] of broken) {
      const one = defectFor(move, what)
      pinsThatFailed.add(one)
      console.log(`    ⛔⛔ OPEN DEFECT ${one.ledger} -- ${one.wrong}`)
      console.log(`    ⛔⛔ ${what} the sample:`, JSON.stringify(left))
      console.log(`    ⛔⛔ ${what} GRS       :`, JSON.stringify(right))
      console.log(`    ⛔⛔ only in the sample: ${JSON.stringify(onlySample)}`
        + ` / only in GRS: ${JSON.stringify(onlyApp)}`)
      console.log(`    ⛔⛔ not counted as a failure. It is counted the day `
        + `${one.ledger} is fixed and this entry is still here.`)
    }
    for (const one of stale) {
      console.log(`    ⛔⛔ ${one.ledger} PINS THIS MOVE, AND THIS PRESS AGREED `
        + `[${one.reading}]. The verdict is at the end of the run.`)
    }
    wrong = unexplained
    for (const [what, onlySample, onlyApp, left, right] of wrong) {
      // ⛔⛔ AN EMPTY PAIR OF "only in" LISTS IS NOT "NO DIFFERENCE". It means
      // the two hold the SAME items in a DIFFERENT ORDER, and for `rows` and
      // `pinned` the order IS the rule -- FR-098 stacks pinned task groups in the
      // order they were fixed. ⭐ Measured: without this, two real order
      // divergences printed as ⛔ with four empty lists and said nothing.
      if (onlySample.length === 0 && onlyApp.length === 0) {
        console.log(`    ${what} same items, DIFFERENT ORDER`)
        console.log(`    ${what} the sample:`, JSON.stringify(left))
        console.log(`    ${what} GRS       :`, JSON.stringify(right))
        continue
      }
      console.log(`    ${what} only in the sample:`, JSON.stringify(onlySample))
      console.log(`    ${what} only in GRS       :`, JSON.stringify(onlyApp))
    }
  }
  console.log(`\n${SCRIPT.length - diverged - onOpenDefects}/${SCRIPT.length} steps agree`)
  console.log(`${onOpenDefects}/${SCRIPT.length} steps fail on an OPEN DEFECT `
    + '(named above, not counted as failures)')
  console.log(`${diverged}/${SCRIPT.length} steps diverge with no entry on either list`)
  sayTheDefects('closing')
  // ⛔⛔ A STALE PIN IS FATAL. Nothing else in this file may report green while
  // an entry claims a move fails and the move never failed once.
  const stalePins = KNOWN_DEFECTS.filter((one) => !pinsThatFailed.has(one))
  if (stalePins.length > 0) {
    console.log(`⛔⛔ ${stalePins.length} KNOWN-DEFECT ENTRY / ENTRIES NEVER FAILED IN `
      + 'THIS RUN. THE MOVES AGREE -- THESE ARE FIXED.')
    console.log('⛔⛔ TAKE THEM OFF KNOWN_DEFECTS IN tools/parity/check.mjs, and move the')
    console.log('⛔⛔ ledger rows on. A pin that keeps passing is a pin that has rotted.')
    for (const one of stalePins) {
      console.log(`    ⛔⛔ ${one.ledger}  ${one.move}  [${one.reading}]  -- ${one.wrong}`)
    }
  }
  // ⛔⛔ A MOVE-SCOPED DIVERGENCE THAT NEVER DIFFERED IS FATAL TOO -- the excuse has outlived its difference.
  const staleMoved = KNOWN_DIVERGENCES
    .filter((one) => one.move !== undefined)
    .flatMap((one) => one.readings.filter((what) => !movedThatDiffered.has(`${one.move}|${what}`))
      .map((what) => `${one.move} [${what}]`))
  if (staleMoved.length > 0) {
    console.log(`⛔⛔ ${staleMoved.length} MOVE-SCOPED DIVERGENCE READING(S) NEVER DIFFERED IN THIS RUN -- `
      + 'take them off KNOWN_DIVERGENCES in tools/parity/check.mjs:')
    for (const one of staleMoved) console.log(`    ⛔⛔ ${one}`)
  }
  return diverged === 0 && stalePins.length === 0 && staleMoved.length === 0 ? 0 : 1
}

const code = await run()
await browser.close()
process.exit(code)
