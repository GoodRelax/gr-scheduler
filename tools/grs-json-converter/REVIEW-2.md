# REVIEW-2: files the alpha GRS opened that the beta GRS refused after conversion (DFC-4029)

Found on 2026-12-06: the GRS plan of main (`plan/gr-scheduler-plan.json`, alpha) converts, and the beta GRS then
refuses it with IV-2 ("a reference points at something that does not exist"): task 157 depends on task 330,
which the file does not hold. The converter copied the dependency (MAPPING.md, `/$defs/Dependency/predecessorUid`).

## How the faults were found

`differential/alpha-beta-differential.mts` opens files with the alpha code (origin/main) and the beta code side
by side, each the way its GRS opens a file, and converts every file the alpha GRS opens. Inputs: the alpha
corpus (the GRS plan, the samples, the empty document, the MSPDI samples as the alpha GRS saves them), targeted
faults (every alpha foreign key pointed at nothing, repeated keys, loops, each table T-220 row broken once, eight
ways of writing a date-time) and random mutations (one to three per file, several seeds, about 19,000 files in
all). Every kind of failure below was found by it; after the fix every run passes:
`tried 4357, the alpha GRS opened 2673` ... `passed` (`--n 3000 --seed 5`; also seeds 6, 11, 12, 13, 21, 22, 23).

| beta rule | what the alpha GRS opened and the beta GRS refused after conversion | was |
|---|---|---|
| IV-2 | a dependency on a task the file does not hold (the GRS plan) | copied |
| IV-2 | an assignment of a task or a resource the file does not hold | copied |
| IV-2 | a project, task, resource or base calendar uid that names no calendar | copied |
| IV-2 | a task group derived from a task the file does not hold | copied |
| IV-2 | a task group parent that names no task group | refused |
| IV-2 | a task parent that names no task | refused |
| IV-6 | a task with no task group member row, or whose row names no task group | refused |
| IV-1 | a repeated task, calendar, resource or assignment uid | copied |
| IV-1 | a repeated task group, highlight box or comment box id | copied (task group: refused) |
| IV-1 | a second baseline row for one task | copied |
| IV-5 | task groups nested deeper than 5 | copied |
| IV-7 | no calendar | copied |
| IV-9 | a task or a highlight box drawn with nothing (transparent fill and line) | copied |
| IV-12 | slopes longer than the plan (a plan the converter filled, or the alpha's own) | copied |
| IV-15 | an import origin later than the import count; origins with an import count of 0 (also from REVIEW-1 F8: 0 -> 1) | copied |
| IV-18 | a loop of task group parents | refused |
| IV-19 | a highlight box whose top task group is below its bottom one | copied |
| IV-20 | no task group (the alpha empty document of the tests too) | copied |
| R5 | a task group id that is not a UUID | refused |
| R3 | a date-time without seconds, with a space, with spaces around it, or a date alone | refused |
| OP-6 | a `documentSettings` date-time or time zone the alpha GRS could not read (it used the default) | refused |
| IV-14 | a task date that is not a date-time (`2026-02-30`, `soon`): the alpha open deleted the task and its WBS subtree and opened the rest | refused (found by the Verifier of PR 41; the first differential run did not copy that step) |

The fix is R13 in MAPPING.md and its section "Faults the alpha GRS opened": each fault is mended the way the
alpha GRS read it; what the beta has no place for (a dependency or an assignment that points at nothing, a second
baseline row) is dropped with a `DATA LOSS` note. A task date that is not a date-time loses only that value
(DATA LOSS note), and the task and its subtree stay; the alpha GRS deleted them. A fault the alpha GRS refused
too (IV-4, IV-10, IV-11, IV-17, IV-21, IV-24, and IV-14 outside the tasks) is still refused.

## Why the faults got in

1. The converter was checked against the beta JSON Schema only. `alpha-to-beta.test.ts` validated every output
   with ajv against the frozen schema. The beta GRS refuses a file under the rows of table T-220 too (IV-1,
   IV-2, IV-6, ...), which no JSON Schema can say. No test opened a converted file the way the beta GRS opens one.
2. The beta open became strict after the converter was reviewed. The converter and REVIEW-1 are from 2026-11-27;
   commit 9b0ae856 (2026-11-29, "strict open") made the beta open judge every T-220 row
   (`judgedRowRefusals` in validate-imported-document.ts). Nothing tied that change to the converter, so the
   converter was not checked again.
3. The input was taken to be what the alpha specification allows, not what the alpha GRS opened. The alpha open
   judged only IV-23 and IV-24 of table T-220 (alpha `validate-imported-document.ts`, `judgedRowRefusals`), plus
   its own checks for IV-4, IV-10, IV-14, IV-17 and IV-21, and its open flow deleted a task whose date it could
   not read (IV-14 into a task) with its WBS subtree, then opened the rest (`document-file-flow.ts`,
   `taskUidsWithAnUnusableDate`); and its IV-1/IV-2 walk skipped nested rows (alpha
   `ENTITY_ROWS` nested entries carry no `hasManyRows`). So the alpha GRS opened, drew and saved files that break
   IV-1, IV-2, IV-5, IV-6, IV-7, IV-9, IV-12, IV-15, IV-18, IV-19 and IV-20. REVIEW-1 built its adversarial inputs
   to be valid under the pinned alpha schema, which says nothing about references either.

## What keeps it from coming back

1. Every converted file in the tests is opened the way the beta GRS opens a file: `beta-opens.ts`
   (`documentFromJson`, `validateImportedDocument`, the IV-17 check) runs inside `convert()` of
   `alpha-to-beta.test.ts` and on the output of the batch command. A change to the beta open that refuses a
   converted file now fails the converter tests at once (this is what found the IV-9, IV-20 and IV-15 faults in
   the existing cases).
2. A guard test lists every table T-220 row and every beta foreign key with how the converter answers it. A new
   row or key fails the test until a case (or the proof that the alpha GRS refused such a file too) is added.
3. The differential run is kept in the repository and copies each open flow, the alpha step that deletes a task
   with an unreadable date included (its first version did not, and missed that fault), and the beta step that
   deletes a task with a day outside the accepted range (its second version only ignored that refusal, and
   then counted the task's other refusals against a file the beta opens). Run it after any change
   to `alpha-to-beta.mjs` or to the beta open checks (`schedule-invariants.ts`, `validate-imported-document.ts`,
   `json-codec.ts`). It is not in CI: it needs the alpha source (a second checkout of main) and about three
   and a half minutes (200 s for --n 3000 on 4 cloud cores, 2026-12-06), and changing CI is the owner's call. Until the owner decides, the PR that touches those files runs
   it by hand and pastes its last line; the beta-open check in the unit tests (1) and the guard (2) stand in CI.
4. R13 states the rule the converter now follows: never refuse what the alpha GRS opened, unless it refused it too.

## Kept out on purpose

A dropped dependency or assignment is not kept in `grs.passthrough`: the beta writes passthrough back to MSPDI,
and a link or an assignment to a uid that the file does not hold would make a broken MSPDI file. The DATA LOSS
note keeps the uids for the person.

## Not covered here

The differential run checks that the beta GRS opens the converted file. It does not compare what the two GRS
draw from it; the per-key meaning is MAPPING.md and REVIEW-1.
