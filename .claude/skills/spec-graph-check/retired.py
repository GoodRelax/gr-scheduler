# -*- coding: utf-8 -*-
"""The ids the gr-scheduler specification has retired on purpose, and why.

⛔⛔ WHY THE LIST LIVES ALONE, IN A MODULE THAT HOLDS DATA AND NOTHING ELSE.
A set literal kept in two files drifts, and nothing can report the drift: a
literal cannot notice that another file holds a different one. A short second
copy is what everything reading `specindex.known` would read -- edge building
in `graph.py`, seed classification in `graph.py` and `induced.py` -- so
references to retired ids would be classified as names the specification never
defined rather than as seats it burned, and the edges those references make
would be silently absent from the blast radius the next round is planned with.
⇒ One literal, and everyone imports it.

⚠️ THIS FILE MUST IMPORT NOTHING FROM THIS PACKAGE AND DO NOTHING AT IMPORT
TIME, for two separate reasons. `md-checks.py` already imports `specindex`,
so a single import back the other way would close a cycle. And
`check-spec-id-references.py` and `list-asserted-claims.py` used to lift this
literal out of `md-checks.py` with `ast.literal_eval` for one reason only:
`md-checks.py` runs checks 5 through 15 at module level, so importing it to
reach a set would have executed and printed every one of them. A file that
holds data and no behavior costs them nothing to import, which is the whole
point of moving the set here.

⛔ WHAT A SEAT IN THIS SET DOES NOT MEAN.
  - NOT that a reference naming the id is wrong. A withdrawal is recorded by
    the documents that name the withdrawn row, and those records are true of
    the day they were written.
  - NOT that the number is free. The opposite: the seat stays burned so that a
    later row or table cannot quietly take a used number, which is why an
    entry is never removed to "make the reference resolve".
  - NOT that the row ever shipped. Some of these lived hours.
  - NOT a list of everything ever withdrawn. It holds what something still
    names; an id no document mentions has no reason to be booked here.

⭐ A NEW ENTRY CARRIES ITS REASON. Every retirement below says what left,
when, on whose ruling, and which document still names it, so that a later
reader can refute the booking instead of trusting it. Add in the same voice.

NOTE ON NON-ASCII: several reasons quote specification wording in Japanese,
the language it is written in; those code points are data.
"""

# Retired on purpose; the reduction-candidate table records the retirement,
# so a reference to them is correct and must not be reported.
#
# T-044..T-047 and F-002..F-007 belong to a discarded Chapter 5/6 design.
# The changelog names them so the numbers are never handed to something
# else; the seats stay burned. Do NOT remove them from this set to "make the
# reference resolve" -- resolving it would mean a new table had taken a used
# seat number.
# FR-026 / FR-061 and the rows below them are the autosave CR-280 removed.
# The changelog names them, so their seats stay burned like every other
# retirement in this set.
RETIRED = {'FR-050', 'T-030',
           'FR-026', 'FR-061', 'BT-3', 'LM-17', 'RS-17', 'RS-18',
           'QN-6', 'QN-7', 'S-112', 'K-96', 'U-28', 'PG-13', 'TR-2',
           'IC-55', 'IC-56', 'IC-57', 'IF-4', 'RD-5', 'CP-23', 'CP-29',
           # IC-46 (guide cursor -> 'none') and IC-49 (guide cursor ->
           # 'double-vertical') left table T-109 with CR-369. The changelog of
           # 1.15 names IC-49 as the neighbor a glyph had to be told apart
           # from, and that record is true of the day it was written, so the
           # seats stay burned.
           'IC-46', 'IC-49',
           # SK-17 (Ctrl + Shift + 0, reset the display scale and the chart
           # zoom) left table T-036 with CR-541 on the user's ruling JDG-301
           # of 2026-09-22 ("discard the function, remove it from the help
           # too"). CR-410, CR-411 and the ledgers name it, so the seat
           # stays burned.
           'SK-17',
           # AT-35 (Task.actualDuration) and DV-9 (the written Task/Stop) left
           # tables T-058 and T-059 with CR-376: the actual is held as dates
           # (JDG-69), the length is counted from them by FR-011, and Stop is
           # the stored column AT-141. Change requests and the ledgers name
           # both, so the seats stay burned.
           'AT-35', 'DV-9',
           # P-15 (the shapeKind value 'milestone') left table T-102 with
           # CR-918 on the owner's ruling JDG-3311 of 2026-10-25: shapeKind
           # was split into taskShape (4 values, never 'milestone') and
           # milestoneShape, and Task.milestone alone says whether a task is
           # a milestone. CR-918 names it, so the seat stays burned.
           'P-15',
           'UF-43', 'UF-44', 'UF-52', 'PI-23', 'PI-29',
           'T-044', 'T-045', 'T-046', 'T-047',
           'F-002', 'F-003', 'F-004', 'F-005', 'F-006', 'F-007',
           'S-21', 'S-52', 'K-21', 'S-57', 'K-66', 'S-139',
           # S-59 (planActualDisplay) and K-74, its key, split into two
           # independent booleans (PND-442): S-227 isPlanVisible and S-228
           # isActualVisible, K-122 and K-123. The changelog names S-59, so the
           # seat stays burned.
           'S-59', 'K-74',
           # CM-57 (setPlanActualDisplay) went with them: with the pair as two
           # ordinary boolean rows of table T-202, CM-58 setVisibilitySetting is
           # the command that writes them, and a second command for the same
           # two columns would be a second entrance to one thing.
           'CM-57',
           # S-209 (the gap between the guide cursor's two vertical lines)
           # went out with the mode it measured (CR-369).
           'S-209',
           # S-82 (exportPngScale) went with the very idea of a scale: a
           # picture is always S-81's size, and anyone needing more is handed
           # an exchange format instead.
           'S-82',
           # CM-70 (setExportPngScale) and K-88 followed S-82 on the same day:
           # a command that accepts and writes nothing is a published name with
           # no meaning, and the key it named is gone.
           'CM-70', 'K-88',
           # AS-11 gave CM-41 setResourceName the entrance table T-225 never
           # had: an unknown name committed on a task that ALREADY has an
           # assignee would rename that person rather than swap in a new one.
           # It was withdrawn in favor of the swap, because the assignee can
           # already be changed from the Properties Panel and removed from the
           # assignee list -- so AS-7 takes the input.
           # ⭐ The seat stays burned because AS-7's own row cites AS-11 as the
           # thing it no longer has to be told apart from, and that record is
           # true of the day it was written.
           # ⚠️ CM-41 is a command no human entrance reaches. It is still
           # reachable through the Agent API, so the notification requirement that
           # names it is not stranded -- and ledger row DFC-273, which asked
           # for the human path, is answered by that choice, not by a row.
           'AS-11',
           # S-93 (the dummies' own hit box, 30px) went because the hit area of
           # GR-9 / GR-17 / GR-18 IS the mark FR-043 draws -- 「印の外へ広げては
           # ならない（MUST NOT）」 -- which leaves the row with no reader at all.
           # A 30px box swallows the plan's own end point (GR-4) on any task
           # shorter than five days at the default magnification. The closing
           # rule of table T-023d, S-180's note, FR-043 and the appendix all
           # record the withdrawal by naming the row, and those records are
           # true of the day they were written, so the seat stays burned like
           # every other retirement here.
           'S-93',
           # U-29 (the hidden-group tab) went with CR-320, when the task group
           # controls were matched to the approved sample. It was the only
           # entrance that brought a hidden task group back, and HR-6 (hide this task group)
           # now gets its way back from the parent's 1 階層開く -- HR-7, reached
           # through HF-13 -- which left U-29 with no reader at all. Appendix 1.74
           # says so in as many words: 「U-29（非表示グループタブ）を廃止した」.
           'U-29',
           # IC-51 (畳む) merged into IC-50 (一覧を開く) with CR-273: 図 F-019
           # was handing both of them a byte-identical three-dot glyph, so a
           # reader saw two indistinguishable entrances of which one did nothing
           # in either state. One row now toggles, as IC-11 / IC-60 already did.
           # ⚠️ An EARLIER changelog row -- appendix 1.15, CR-263 -- says
           # 「⚠️ **IC-51 は廃していない**」. That was true of 1.15, where only
           # the glyph changed; version 1.25 SUPERSEDES it and is what retired the
           # row. ⛔ Do not read 1.15 as evidence that this booking is a mistake:
           # 1.25 is the later record, and the seat stays burned.
           'IC-51',
           # IC-69 (丸囲みの ✓) and IC-70 (丸囲みの ✕) were the two glyphs a
           # confirmation was answered with. CR-327 replaced them with word
           # buttons, because a spelled Yes / No is what lets the leading
           # letter name the y / n key that also answers.
           # Both rows left table T-109 and 図 F-019, and NT-7 of table T-037 now
           # forbids their return: 「答えの入口に 表 T-109 の行を与えてはならない
           # （MUST NOT）」. A reference to either number is therefore a reference to
           # a deliberate withdrawal, not to an invented icon.
           'IC-69', 'IC-70',
           # S-185 (構えている入口の縁の太さ) went with CR-311: an armed entrance
           # is shown by filling it, not by rimming it. FR-029 and table T-237
           # forbid 「縁の色や太さ」 outright, so nothing is left to read a rim
           # thickness.
           # Appendix 1.65 records the withdrawal and the seat in one sentence --
           # 「S-185（縁の太さ）を廃止した … 番号は席番号なので S-185 は欠番のまま
           # 残す」 -- naming FR-050 as the precedent it follows.
           'S-185',
           # IC-94 was an icon on the difference-review surface, since
           # withdrawn. CR-366, which builds the merge face over that same
           # surface, stops to say the seat is deliberately vacant rather than
           # the next free number: 「⛔ 席は詰めない —— IC-94 は退役済み
           # なので空けたまま」. IC-93 and IC-95 are both live rows, so anything that
           # renumbers into this gap would silently reuse a used seat.
           'IC-94',
           # RS-45 was a refusal reason -- 「この画面を動かす本体が、このファイルの
           # 中に見つからない」 -- retired by CR-347 section 2.7, because a single
           # .html is made to be handed out and opened, not read back by the
           # application, so the shipped build has no route to that fault at
           # all. RS-44 and RS-46 are both still live rows, which is what makes
           # this a seat rather than an off-by-one.
           'RS-45',
           # T-006（EARS 構文パターン）held the six sentence shapes a requirement
           # may take. It was not withdrawn but SENT HOME: §1.12's writing rules
           # live in spec-writing-rules.md, not in the product's own
           # specification, and its Chapter 4.1 carries this very table. The
           # seat is booked because the rule that moved with it is itself the
           # reason: 「番号は席番号
           # とする（MUST）。…途中の表や図を削っても残りの番号を詰め直しては
           # ならない（MUST NOT）」. Leave it unbooked and a later table takes a
           # used number, and T-006 names two different things across the history.
           # ⛔ THE TABLE IS BOOKED, NOT ITS ROWS. E-1..E-6 were rows OF this
           # table and went with it, but they have no seat register of their own
           # and must not be given one here: `E-` is short enough that booking it
           # would swallow real misses everywhere else. ⚠️ Do not "complete" this
           # entry. ⚠️ WR-1 / WR-2 are not part of it either -- they were rows of
           # a separate unnumbered table in the same section, and they are LIVE in
           # the rule file today.
           # ⛔ T-006a and T-006b are LIVE tables that stayed behind in 1.12 (then 1.9), so a
           # search for this seat must exclude them: measured 2026-09-11, a naive
           # `T-006` matches 62 occurrences over 31 files under docs/spec, src/
           # and tests/, and every one of them is the suffixed pair. What still
           # names the bare number is change-request/CR-106 and four files under
           # docs/review, and those records are true of the day they were written.
           # ⭐ CR-430 (2026-09-20) moved the grab margins, the hit order, the
           # pointers, the labels, the press/drag effects and the paint order
           # into nine tables of their own -- T-266 (GA) .. T-273 (LP) and the
           # widened T-020 -- and retired what those tables absorbed. Every id
           # below is STILL NAMED by docs/development-records: rulings.md keeps
           # the verbatim rulings that decided them (JDG-180 .. JDG-249), the
           # changelog's 2.51 row lists them by name, and defects.md rows name
           # them as the place a defect was found. Those records are true of the
           # day they were written, so the references are correct and the seats
           # stay burned: a later table or row must not take a used number.
           #
           # ⛔ The seats are burned for the NUMBER, never for the prefix. GR,
           # DM, OR, LF and S all have live rows either side of these gaps --
           # GR-10 / GR-11 / GR-14 / GR-16 / GR-19 .. GR-23 are the nine rows
           # table T-023d kept -- so anything that renumbered into a gap would
           # quietly reuse a used seat.
           #
           # The four whole tables. T-013 (NL, the name-label decision order)
           # went into FR-109's tables T-272 and T-273; T-261 (GS) and T-244
           # (TE) went into FR-105's tables T-267 and T-268; T-264 (PC) went
           # into FR-106's table T-269.
           'T-013', 'T-244', 'T-261', 'T-264',
           'NL-1', 'NL-3',
           'GS-1', 'GS-2', 'GS-3', 'GS-4',
           'TE-1',
           'PC-1', 'PC-5', 'PC-6', 'PC-7',
           # Table T-023d kept nine rows and gained GR-23; these fourteen are
           # the schedule-shape rows table T-266 and tables T-267 / T-268 now
           # hold. ⚠️ GR-8 (the resume icon) is in the set even though the icon
           # itself lives on -- it lives on as a row of table T-266 (GA-20) and
           # of table T-268 (TY-2), not as GR-8.
           'GR-1', 'GR-2', 'GR-3', 'GR-4', 'GR-5', 'GR-6', 'GR-7', 'GR-8',
           'GR-9', 'GR-12', 'GR-13', 'GR-15', 'GR-17', 'GR-18',
           # Table T-240 kept its drawing rules and lost the four that spoke
           # about grabbing; table T-243 kept only OR-2.
           'DM-5', 'DM-6', 'DM-10', 'DM-13', 'OR-1', 'OR-3', 'OR-4', 'OR-5', 'OR-6',
           # LF-4 held the dependency line's run as one value derived from the
           # arrow head. The run is now two settings rows of its own
           # (dependencyLeadOutPx / dependencyLeadInPx), so the formula row has
           # nothing left to compute.
           'LF-4',
           # The settings rows and the saved-format keys the new tables replaced.
           # S-90 .. S-92 became the 41 rows of table T-266 (S-250 .. S-290);
           # S-40 .. S-42 / S-45 became the line and arrow head of the
           # line-only shapes; S-47 became the endpoint span's dot; S-20 became
           # the two dependency runs; S-23 lost its last user when the resume
           # icon left the label row.
           'S-20', 'S-23', 'S-40', 'S-41', 'S-42', 'S-45', 'S-47',
           'S-90', 'S-91', 'S-92',
           'K-20', 'K-23',
           # ⭐ CR-441 (2026-09-22) normalized five of those nine tables by the
           # rules that already decide their rows (CR-441 section 3): a dummy
           # counts as an actual (FR-043), a variant another MUST already
           # decides is not a row of its own, and two rows with identical
           # conclusions are one. The absorbing row keeps the smaller id and
           # widens its meaning; no id was renumbered. PK-2 -> PK-1, PK-6 ->
           # PK-5 (table T-269); PE-2 / PE-4 -> PE-3, PE-5 -> PE-7, PE-9 ->
           # PE-8 (table T-270); XS-11 -> XS-10, XS-13 -> XS-12, XS-14 -> XS-6
           # (table T-271); RF-2 -> RF-1 (table T-272, whose column 実績がある
           # left with it). rulings.md still names them in the landing column
           # of the rulings that decided them, and the seats stay burned.
           'PK-2', 'PK-6',
           'PE-2', 'PE-4', 'PE-5', 'PE-9',
           'XS-11', 'XS-13', 'XS-14',
           'RF-2',
           # CR-552 (2026-09-23, ruling JDG-399): a Task is no longer dropped
           # for being narrow; it is drawn at max(its span, S-49 x the drawing
           # ratio) and stacked by the lane assignment. L-2 (the task LOD row
           # of table T-005a), S-86 (its threshold, taskLevelOfDetailReadablePx),
           # DS-2 (the display-scale row that multiplied S-86) and K-55 (the
           # key row of table T-104) left with it. rulings.md (JDG-399) and the
           # change requests still name them, and the seats stay burned.
           'L-2', 'S-86', 'DS-2', 'K-55',
           # CR-570 (2026-09-26, ruling JDG-596): a task group's three booleans --
           # AT-56 isCollapsed, AT-57 isHidden, AT-142 isKeptOpen -- became one
           # column of five values, AT-153 treeState. Table T-254 (KO-1 .. KO-7,
           # the entrances that set and cleared the kept-open mark) left with
           # them, because the generated table T-328 now says what every
           # entrance writes; the KO prefix is gone from the registry. N-15
           # (the isKeptOpen glossary row) became N-26, and the commands CM-33
           # setTaskGroupCollapsed, CM-34 setTaskGroupHidden and CM-75
           # setTaskGroupKeptOpen became CM-85 setTaskGroupTreeState.
           # S-211 (the unsaved level-zero fold of table T-206) left on ruling
           # JDG-600: level zero's fold is now saved, as S-418 of table T-203.
           # CR-570 and rulings.md still name all of them, and the seats stay
           # burned.
           'AT-56', 'AT-57', 'AT-142',
           'T-254', 'KO-1', 'KO-2', 'KO-3', 'KO-4', 'KO-5', 'KO-6', 'KO-7',
           'N-15', 'CM-33', 'CM-34', 'CM-75',
           'S-211',
           # CR-562 (2026-09-24, rulings JDG-505 .. JDG-507): IC-19 (the
           # header entrance that showed and copied the open document for an
           # AI) left table T-109 when the user chose to hand a schedule to an
           # AI as the saved .json file; the header's AI group became IC-115,
           # IC-20 and IC-18. RS-35 (the dialogue field cannot be shown while
           # the Agent API is off) left table T-233 when pressing IC-18 while
           # the Agent API is off began to turn it on, which leaves the reason
           # no scene. CR-562, CR-563 and the ledgers name both, so the seats
           # stay burned.
           'IC-19', 'RS-35',
           # CR-602 (2026-10-01, rulings JDG-910 .. JDG-919): S-446 (the landing
           # line's width, S-18 times 3, table T-206) and S-448 (the color of a
           # selected dependency line, of the landing line and of their end
           # outlines, table T-236) left. A selected or landing line keeps the
           # dependency color S-159 and is drawn at its own width plus S-447,
           # and S-447 also widens the plan outline its end Tasks are traced
           # with. CR-596, CR-602 and the ledgers name both, so the seats stay
           # burned.
           'S-446', 'S-448',
           # CR-621 (2026-10-02, rulings JDG-1080 / JDG-1081): IC-120 and IC-121
           # (the minimize and maximize entries of the search panel and the delay
           # diagnostics report, table T-109)
           # left when the four windows of table T-335 came to share one frame;
           # their place is taken by IC-129 .. IC-131, which every window carries.
           # CR-621, CR-629 and the ledgers name both, so the seats stay burned.
           'IC-120', 'IC-121',
           # CR-797 (2026-10-18, rulings JDG-2804 / JDG-2805): IC-167 (End
           # Diagnostics, the report window's entry that ended the display) left
           # when the window came to offer Re-diagnose instead; its place is
           # taken by IC-168. CR-781, CR-797 and the ledgers name it, so the
           # seat stays burned.
           'IC-167',
           # CR-630 (2026-10-02, rulings JDG-850 / JDG-1082 / JDG-1083): RG-15
           # (the Esc rung for a search panel holding focus) left when Esc came to close the
           # window in front, whichever of the four windows of table T-335 it is;
           # the new rung is RG-16. CR-630 and the ledgers name it, so the seat
           # stays burned.
           'RG-15',
           # CR-646 (2026-10-03, rulings JDG-1195 / JDG-1210): AT-62
           # (TaskGroupMember.stackOrder, a lane nobody read -- ST-2 stacks a
           # row by itself) and AT-11 (Project.lastSaved -- the save time is
           # held once, in documentStamp.fileSavedAt, and MSPDI's LastSaved
           # is made at export, DV-12) left table T-058. PF-10 (the document
           # information panel's row for lastSaved, table T-224) and N-4 (the
           # data word stackOrder, table T-101) left with them; G-4 of table
           # T-005 now names the concept 積み順 instead. CR-646, rulings.md and
           # the review docs/review/grs-json-schema-self-explanation-2026-10-03.md
           # name them, so the seats stay burned.
           'AT-62', 'AT-11', 'PF-10', 'N-4',
           # CR-648 (2026-10-04, ruling JDG-1232): table T-333 went from
           # four text-size steps to three (9 / 10 / 12 px), so S-433 (the
           # fourth step, 20 px) left it. CR-571, CR-617 and the changelog
           # name it, so the seat stays burned.
           'S-433',
           # CR-701 (2026-10-08, rulings JDG-1610 / JDG-1611): FR-154 (ask
           # whether to make a non-working day a working day when a task end is
           # placed on it), its table T-354 (rows HW-1 .. HW-12) and the
           # question QN-13 of table T-234 left. The user abolished the
           # question: an end is placed on a non-working day as it is and the
           # document calendar is not changed; the export drift this leaves is
           # LM-22. CR-668 (which added them), CR-682, CR-689, CR-701, the
           # changelog and rulings.md name them, so the seats stay burned.
           'FR-154', 'T-354', 'QN-13',
           'HW-1', 'HW-2', 'HW-3', 'HW-4', 'HW-5', 'HW-6', 'HW-7', 'HW-8',
           'HW-9', 'HW-10', 'HW-11', 'HW-12',
           # CR-689 (2026-10-08, rulings JDG-1559 / JDG-1569): the min height
           # field of table T-338 became three lines (check, value, current
           # height), so the rule between the unit and the current height (MH-5)
           # and its thickness and gap (S-440, S-441) left. CR-582, CR-689, the
           # changelog and rulings.md name them, so the seats stay burned.
           'MH-5', 'S-440', 'S-441',
           # CR-690 (2026-10-08, rulings JDG-1560 / JDG-1626): the export span is
           # no longer an export-only value, so its value and field rules moved to
           # table T-367 of FR-055 and its place to table T-369 of FR-072; IX-17
           # left table T-241. CR-677, CR-694, the changelog and rulings.md name
           # it, so the seat stays burned.
           'IX-17',
           'T-006',
           # CR-772 (2026-10-16, rulings JDG-2390 / JDG-2393): one drag now picks
           # both the gap and the depth of a grabbed task group, so the axis lock
           # of HF-15 left. RS-36 / RS-37 / RS-39 (no sibling above, already at
           # the shallowest depth, no place in that direction) had no scene any
           # more, RS-38 (the depth cap during a drag) left when the user ruled
           # the line stops silently, and S-212 (the share a refused direction
           # follows) had no refused direction to follow. CR-772, the changelog
           # and the ledgers name them, so the seats stay burned.
           'RS-36', 'RS-37', 'RS-38', 'RS-39', 'S-212',
           # Table T-108's own `retired` list (document-commands.json) held
           # five commands this set did not, found by check 83 on 2026-10-17:
           # CM-25 setTaskVisualNamePlacement left with the name anchor
           # (CR-181), and CM-59 setGuideCursorMode, CM-60 / CM-61 the dual
           # cursor and CM-63 setThemePreference left when the file stopped
           # holding the viewer's screen (CR-572). Check 83 now reds a seat
           # that list names and this set lacks.
           'CM-25', 'CM-59', 'CM-60', 'CM-61', 'CM-63',
           # CR-796 slice 6 (2026-10-18, ruling JDG-2767): the dialogue
           # feature left -- the person talks with the AI in the AI's own app.
           # FR-066 (the Dialogue Field), the glossary word U-44, its entry
           # IC-18, its display state S-99i, its place and default size
           # S-456 / S-453 / S-454, its stacking row UZ-9, AG-11 (reading the
           # utterances), the members AM-6 readDialogueMessages / AM-18
           # postDialogueMessage and their value types AV-12 / AV-13 left;
           # with them the components PostDialogueMessage (CP-16, PI-16,
           # UF-26) and DialogueLog (CP-33, PI-33, UF-56), the units UF-68 /
           # UF-111 that drew the field, and the frame trigger FT-5 (an
           # utterance that did not move the revision). CR-796, the
           # changelog and the ledgers name them, so the seats stay burned.
           'FR-066', 'U-44', 'IC-18', 'S-99i', 'S-456', 'S-453', 'S-454',
           'UZ-9', 'AG-11', 'AM-6', 'AM-18', 'AV-12', 'AV-13',
           'CP-16', 'CP-33', 'PI-16', 'PI-33', 'UF-26', 'UF-56', 'UF-68',
           'UF-111', 'FT-5',
           # CR-851 (2026-11-27, the beta shape of GRS JSON, owner ruling
           # JDG-3807 freezes studies/76-grs-json-beta-shape/terms/
           # grs-json-beta.schema.json). Table T-058 lost the columns the beta
           # shape has no key for: AT-23 / AT-44 / AT-50 / AT-69 / AT-76 /
           # AT-84 / AT-91 / AT-96 (the eight carryElements, folded into
           # grs.passthrough, which keeps the carry seats, RN-018), AT-67 /
           # AT-72 / AT-77 / AT-160 / AT-123 / AT-130 (the ordinal columns:
           # array order says it), AT-60 / AT-97 / AT-105 (the taskUid of
           # TaskGroupMember, TaskVisual and TaskOrigin: the task now holds
           # them under grs), AT-111 (CommentBox.leaderShapeKind, RN-056),
           # AT-124 / AT-125 / AT-126 (CarryElement name, fields, children:
           # MspdiElement is keyed by child element names, RN-020 / RN-033),
           # AT-145 / AT-149 (two strokeWidthPx, folded into Stroke.widthPx,
           # which keeps AT-104) and AT-147 (HighlightBox
           # fillTransparencyPercent, folded into Paint.opacityPercent, which
           # keeps AT-151), and AT-19 / AT-156 (Project.themeHue and
           # parentTaskProgressToleranceDays moved to documentSettings, where
           # their settings rows S-73 / S-487 now are the keys). ET-5
           # (TaskGroupMember, RN-006: tasks[].grs.taskGroupId) and its
           # relation RL-6 left table T-056 / T-057, and RL-21 (CarryElement
           # children) left with the children column. S-560 .. S-572 (the
           # tableViews rows of table T-203) became the fields of the shapes
           # TaskTableWindow and ResourceTableWindow of table T-372, which
           # carry no row ID. The specification, src/, tests/ and the CR-851
           # records name them, so the seats stay burned.
           'AT-19', 'AT-23', 'AT-44', 'AT-50', 'AT-60', 'AT-67', 'AT-69',
           'AT-72', 'AT-76', 'AT-77', 'AT-84', 'AT-91', 'AT-96', 'AT-97',
           'AT-105', 'AT-111', 'AT-123', 'AT-124', 'AT-125', 'AT-126',
           'AT-130', 'AT-145', 'AT-147', 'AT-149', 'AT-156', 'AT-160',
           'ET-5', 'RL-6', 'RL-21',
           'S-560', 'S-561', 'S-562', 'S-563', 'S-564', 'S-565', 'S-566',
           'S-567', 'S-568', 'S-569', 'S-570', 'S-571', 'S-572',
           # CR-851 again (JDG-3267 / JDG-3268: the commands that each wrote
           # one field of one entity fold into one edit command per entity,
           # with set / clear lists; studies/76-grs-json-beta-shape/
           # commands-map.tsv holds the row by row map; themeHue and the tolerance
           # moved to documentSettings). Table T-108 lost: CM-1..CM-4 (into CM-104
           # editProject), CM-9..CM-12,
           # CM-16 .. CM-18 (into CM-105 editTask), CM-20..CM-24 (into CM-106
           # editTaskStyle), CM-29..CM-32 and CM-76 (into CM-107
           # editTaskGroup), CM-41 (into CM-108 editResource), CM-48, CM-50,
           # CM-51, CM-80..CM-84 and CM-103 (into CM-109 editCommentBox),
           # CM-54, CM-55 and CM-77..CM-79 (into CM-110 editHighlightBox),
           # CM-5, CM-56, CM-58, CM-62, CM-64..CM-67, CM-71, CM-74, CM-86, CM-87,
           # CM-88..CM-91 and CM-95..CM-97 (into CM-111 editDocumentSettings)
           # and CM-92 setTableView (into CM-112 editTableWindow). CM-49
           # setCommentBoxLeaderShapeKind left with no successor: the leader
           # shape column left (AT-111, RN-056, JDG-3301). The changelog,
           # tests/ and the CR-851 records name them, so the seats stay burned.
           'CM-1', 'CM-2', 'CM-3', 'CM-4', 'CM-5', 'CM-9', 'CM-10', 'CM-11',
           'CM-12', 'CM-16', 'CM-17', 'CM-18', 'CM-20', 'CM-21', 'CM-22',
           'CM-23', 'CM-24', 'CM-29', 'CM-30', 'CM-31', 'CM-32', 'CM-41',
           'CM-48', 'CM-49', 'CM-50', 'CM-51', 'CM-54', 'CM-55', 'CM-56',
           'CM-58', 'CM-62', 'CM-64', 'CM-65', 'CM-66', 'CM-67', 'CM-71',
           'CM-74', 'CM-76', 'CM-77', 'CM-78', 'CM-79', 'CM-80', 'CM-81',
           'CM-82', 'CM-83', 'CM-84', 'CM-86', 'CM-87', 'CM-88', 'CM-89',
           'CM-90', 'CM-91', 'CM-92', 'CM-95', 'CM-96', 'CM-97', 'CM-103',
           # CR-851 once more (ruling JDG-3664 item 1, 2026-11-21): the root of
           # the task group tree is always shown and holds no show value, so
           # S-418 (levelZeroTreeState, table T-203) left the document and
           # K-138 (its key row of table T-104) left with it, together with
           # the read-only row of table T-380 RN-3 and its two value words.
           # rulings.md, the change requests, tests/ and the requirement rows
           # that still cite S-418 name them, so the seats stay burned.
           'S-418', 'K-138',
           # CR-918 W5 (7) (ruling JDG-3277, 2026-10-25): S-236, the 0.625 the
           # chart was drawn at when the display scale reads 100, left table
           # T-206 -- the 38 constants it multiplied now hold the product.
           # rulings.md and the change requests name it, so the seat stays burned.
           'S-236',
           # CR-851 (ruling JDG-3315, 2026-10-25): a task group may hold
           # neither a name nor a task it stands for, and shows an empty title,
           # so IV-8 (name and derivedFromTaskUid not both null, table T-220)
           # left the table. src/ keeps the row as a check that finds nothing
           # (schedule-invariants.ts, notification-values.ts), and display-words,
           # tests/ and studies/76-grs-json-beta-shape name it, so the seat
           # stays burned.
           'IV-8',
           # CR-851, the spec pass of apply 4 (2026-11-29). Rulings JDG-3306 and
           # JDG-3667 item 2: the beta GRS never opens an alpha GRS JSON and
           # sends the person to the converter instead, so nothing is read and
           # re-shaped any more: IMPS-1308 and the rows of table T-297 RK-1 /
           # RK-2 (columns dropped on read), IMPS-1309 (look columns filled with
           # null) and IMPS-424 (an old file's actualDuration read as stop)
           # left. JDG-3276: a color holds no transparent, a box fill is hidden
           # by opacity 0 alone, so IMPS-856 (never offer transparent for the
           # Comment Box line and text) left. JDG-3315: a task group may have
           # no name and no representative task, so IMPS-239 left. The ruler
           # text size and band height are derived from fontSizePreset and
           # are no document keys (S-2 / S-3), so IMPS-1212 left; IMPS-1210
           # says the derivation. tests/ and the CR-851 records name them, so
           # the seats stay burned.
           'IMPS-239', 'IMPS-424', 'IMPS-856', 'IMPS-1212', 'IMPS-1308',
           'IMPS-1309', 'RK-1', 'RK-2',
           # CR-851, the closing round of apply 4 (2026-11-29). Ruling JDG-3294:
           # rulerHeightPx and rulerFontSizePx left the document and are
           # derived from the text size step, so no screen shows them: K-2 and
           # K-3 (their key rows of table T-104) left, together with their
           # words and the read-only value word "{n} px" of table T-380 RN-5.
           # glossary.json, tests/ and the CR-851 records name them, so the
           # seats stay burned.
           'K-2', 'K-3',
           # OPQ-20 (2026-11-29, ruling JDG-4157): the owner answered which
           # rows of table T-220 an opened file is checked against -- all of
           # them, refused with the broken row's ID. The answer went into
           # FR-023 and the preamble of table T-220, and the row left
           # appendix A.3. The ledgers name it, so the number stays burned.
           'OPQ-20',
           # CR-921 wave 1a (2026-12-26): UF-226 screen-session-queries.ts
           # emptied -- the session readers went to UF-292, the surface names
           # to UF-285, raisedNotificationsOf to UF-67, the key set to field-entry.ts
           # and ScreenLink to frame-loop.ts. CR-921 and the records name it,
           # so the seat stays burned.
           'UF-226',
           # CR-924 (2026-12-27, review round): MG-16, written by the first
           # CR-924 draft and never landed, moved to table T-024a as OP-20; the
           # draft and its PR name it, so the seat stays burned.
           'MG-16',
           # CR-924 (2026-12-27): OPQ-25 is answered (BGQA113 Q1 = a); wave W1
           # (PR 226) took the src mark off and the row left appendix A.3, so
           # the seat stays burned.
           'OPQ-25',
           # CR-921 wave 2a (2026-12-27): UF-243 document-intake.ts emptied --
           # the decoding went to UF-293, the WBS subtree drop to UF-11, and
           # the unusable-date drop and the date-time conversion to UF-277.
           # CR-921 and the records name it, so the seat stays burned.
           'UF-243',
           # CR-921 wave 3a (2026-12-27): UF-245 page-admission.ts emptied --
           # the page admission went to UF-290 relay-page-admission.ts, the key
           # compare and the log lines to UF-187. CR-921 and the records name
           # it, so the seat stays burned.
           'UF-245'}
