#!/usr/bin/env bash
# Every numbered mechanical check for the gr-scheduler specification (the count lives in 09-tools.md, not here).
#
# The count is the numbered checks below, NOT counting check 0 (the rules
# index, which prints before any check runs). ⛔ Recount it in the same change
# that adds a check, and BEFORE the heading goes in: a check added without a
# recount leaves this line wrong for every later reader. To recount:
#
#   grep -o '^section "[^"]*' check.sh
#
# then add up the ranges in the headings (1-4 is four, 5-10 is six, and so
# on). A heading may carry several numbers because one script answers them.
# The ranges today are 1 + 4 + 8 + 4 + 87. (Recounted 2026-12-26 at check 108
# (the pronouns of the outward texts, JDG-4586): 86 + 1. Recounted 2026-12-26 at check 107
# (a decided ruling that nothing applies, BGQA87 free notes): 85 + 1. Recounted 2026-12-26 at check 106
# (the word IDs of display-words.json, BGQA87 question 3): 84 + 1. Recounted 2026-12-26 at checks 103-105
# (rule 07's master upstream, role-only names, pure Framework units; the layer and
# name audit of 2026-12-25): 81 + 3. Recounted 2026-12-12 at check 102
# (the GQA ID on line 1 of an owner GQA): 80 + 1. Recounted 2026-12-06 at check 101
# (inline script and style hashes against the page's Content-Security-Policy): 79 + 1. Recounted 2026-11-27 at check 99
# (the part files of the split documents, plan B9): 78 + 1. Recounted 2026-11-25 at check 98
# (screen words in code, JDG-3836): 77 + 1. Recounted 2026-11-24 at checks 95-97
# (the test record of JDG-3827, @purity coverage of R7, the R1b gap counts): 74 + 3. Recounted 2026-11-08 at check 94
# (the retired purity values, CR-859): 73 + 1. Recounted 2026-10-24 at checks 91-93
# (old rule-07 numbers, rule 07 against its master, the lockfile and OSS;
# JDG-3251..3253): 70 + 3. Recounted 2026-10-24 at check 90
# (data elements, JDG-3226): 69 + 1 -- 89 is held by another branch. Recounted 2026-10-22 at checks 87-88
# (retired session words, the handoff note sections; JDG-3040..3042): 84 + 2 --
# the line still read 81 although 84 were in. Recounted 2026-10-17 at checks 83-84
# (the _source references and names, JDG-2692): 62 + 2. Recounted 2026-10-17 at check 82
# (the test route table, JDG-2419): 61 + 1. Recounted 2026-10-15 at checks 78-81
# (ledger row form, project plan, drafted rulings cited, the spec resting on
# src; JDG-2122..2124, JDG-2127): 57 + 4. Recounted 2026-10-11 at check 77
# (words spelled in code points, CR-726): 56 + 1. Recounted 2026-10-08 at check 76
# (the GRS JSON version, change ledger and address, CR-699): 55 + 1. Recounted 2026-10-03 at check 75
# (the schedule-to-grs-json guide, DFC-1790): 54 + 1. Recounted 2026-10-01 at the
# merge of check 74 (conflict markers, DFC-1461): 53 + 1. Recounted
# 2026-09-26 at the
# merge of checks 67-68 (parallel tools), 69-70 (CR-581),
# 71 (test inventory) and 72-73 (rules): 46 + 2 + 2 + 1 + 2. Before that,
# recounted 2026-09-26 when
# checks 64-66 went in: the single-number headings were 43, not 42, before
# them -- check 63 had gone in without a recount.)
# ⚠️ `26b` is written with ONE space after the number, so a recount that
# splits the heading on two spaces reads it as no number at all and lands one
# short. Counted by hand it is one check like any other.
#
# The index below is for the checks a session reads first. Checks 46 to 55 are
# read from their own docstrings and from docs/development-rules/09-tools.md.
#
#   0      The rules themselves. check-rules-index.py keeps the index of
#          docs/development-rules/ honest -- every rule linked, every number
#          cited, every link resolving -- and this script prints that index
#          before any check runs, because a session opens this before it
#          opens anything else
#   1-4    StrictDoc JSON export : node counts, parentless nodes,
#          ORIGIN vs Relations, UID gaps
#   5-10   Markdown source (md-checks.py) : undefined table reference,
#          duplicate row ID, row ID reference existence, pointed-to row
#          exists, prose count vs table rows, column count
#   15     Figure seat numbers (md-checks.py) : a reference to a figure that
#          is never defined, or one figure number defined twice
#   12-14  Recurring defect types (style-checks.py) : a rule sitting in a
#          value or name table (gate), a transfer leftover (advisory), a
#          value written twice (advisory)
#   32     the forbidden word 部品 (style-checks.py) : A-17 of table T-006b is
#          the one row that forbids a word outright, compounds included, and
#          states its own exemption -- a line may hold the word where it names
#          the ban. The exemption is READ from that rule rather than held in a
#          baseline, so it cannot go stale. The same check also reds every
#          spelling the notation table (section 5 of rule 02) marks 止める,
#          in the spec, the dictionary and the guides -- read from the table,
#          not held here (JDG-1857, CR-725: ウインドウ -> ウィンドウ;
#          JDG-1863, CR-726: 取込 -> 取り込み) -- and every English name of
#          the dictionary's name fields that the table's Title Case row lists
#          and that is not in Title Case (JDG-1862, CR-726)
#   33     audit-ch5.py, the Chapter 5 self-audit : the counts Chapter 5
#          asserts, read against the tables the same file holds. ⛔ It runs
#          inside this script because a check that a rule asks people to run
#          separately is a check that does not run
#   11     dup-check.py against the known-duplication baseline
#   30     the generated `const` of src/, exported or not, against the list
#          that names them in docs/development-rules/03-implementation.md;
#          and JDG-139 copy by copy: an exported copy no other file of src/
#          imports (stage 3, DFC-619), a read copy that is not exported, and the
#          generator's PUBLISHED_READ_BY_* list out of step with either
#   31     check-stale-blocked.py : a defects.md row whose 対応方針・決定仕様
#          cell still contains 未定 / 利用者の裁定が要る / 裁定を待つ /
#          仕様に行が無い while the SAME row also shows a ruling, a testing
#          status, or a ✅ 実物確認 -- the cell is written append-only, so the
#          opening clause outlives the ruling that overturns it. Held against
#          a baseline the same way check 29 is
#   16     erd_json_to_md.py --check : the two generated data-model documents
#          still match erd.json, which is what catches a hand edit to a file
#          whose banner says never to edit it
#   17     erd_json_to_schema.py --check : the GRS JSON schema still matches
#          the two sources Chapter 6.2 names (erd.json and tbl-settings.md),
#          the same guard as 16 for the other generated artifact
#   18     generate_unit_tree.py --check : src/ holds exactly the units of
#          table T-075, at the paths Chapter 5.3 fixes. It compares the set of
#          paths, never the contents, so it keeps guarding once the files are
#          written
#   19     check_layer_rules.py : src/ obeys table T-061 -- a dependency that
#          crosses a layer points inward only, a call into another component
#          goes through its public entry, and the same-layer graph is acyclic.
#          LR-6 is not here: tsconfig.entity.json compiles Entity and UseCase
#          without the DOM library, so the compiler enforces it
#   20     generate_entity_types.py --check : the TypeScript types of the
#          schedule group still match erd.json. Only the marked region is
#          compared, so a unit that has been filled in stays guarded
#   21     check-provenance.py : every generated artifact names the manuscript
#          it came from and how to rebuild it, and every file of _source/ says
#          which of the three it is. A stale signpost is worse than none
#   22     check-cr-discipline.py : every change request from CR-175 on
#          answers standing rules 1, 2 and 8 -- a rule carried only as a
#          principle is skipped, so the answers are checked. From CR-851 on,
#          one that touches a data-element manuscript (erd.json and the like)
#          names OKPN and OMPV in its section 2 (JDG-3226)
#   23     check-language-dictionary.py : a manuscript holds its PRINTED prose
#          as a language dictionary (Chapter 6.2), so adding an edition is a
#          fill-in. Japanese that is a classification rather than prose is
#          exempt BY PATH AND COUNT, so an exemption cannot grow in silence
#   24     check-development-record.py : the development record still matches
#          the tree. A record that has drifted is worse than none -- the next
#          session reads it after a stop and starts from a state that is not
#          true. "Not started" is decided exactly: the file is byte for byte
#          the stub tools/generate_unit_tree.py writes
#   25     check-pending-decisions.py : a value implemented before the user
#          decided it carries a mark, and the mark and the list agree in both
#          directions. A class the rule says to wait for may not carry a mark
#          at all, and a class that cannot be reversed may not be left open
#          behind a finished wave
#   27     the generated artifacts `npm run gen:check` holds -- the GRS JSON
#          validator, the startup template, the icon roster, the icon glyphs,
#          the display words, the MSPDI custom fields, the exchange formats,
#          the property items, the row-ID prefix table, the state-machine
#          tables and the region types printed from state-machines.json, and
#          the component overview and table build.py writes (not its figures),
#          table T-064 printed from published-entries.json and the public
#          entry index printed from src/ and that manuscript (CR-581).
#          ⛔ A suite quoted as the word on the tree has to run everything that
#          holds the tree to its manuscript, so none of these is left to
#          `gen:check` alone
#   26b    check-published-members.py : every member table T-064 publishes is
#          exported by its component's public entry, the one way out of the
#          folder Chapter 5.3 allows. The "b" is deliberate -- audit-ch5.py
#          already holds table T-064's ROWS against table T-075, and nothing
#          else holds a row's MEMBERS against an export. It reads a name only
#          where the cell IS one and prints how many pieces it skipped, so it
#          cannot be read as covering the whole table. Known gaps are held in
#          published-members-baseline.txt: green when the gaps found are
#          exactly those, red on a new one and red on a held line that is no
#          longer a gap. A held gap is a debt, not a permission.
#          ⭐ It also walks the OTHER way: every name that leaves a component
#          folder in src/ is held against the table, because a walk that
#          starts at the table can only confirm names the table already has.
#          Unlisted crossings are held in crossing-names-baseline.txt, so a NEW
#          unlisted crossing is red the day it appears
#   38     check-changelog-versions.py : the changelog table in
#          docs/development-records/changelog.md names each version number
#          once. Ordering is a separate claim and not checked here
#   37     check-dictionary-table-covariance.py : the 12 groups of
#          display-words.json keyed by a table row id (every one but
#          `reasons`, table T-233, which tests/contract/
#          t-233-reason-words-tell-the-row.contract.test.ts already guards)
#          are fingerprinted against that row's cells, so a table cell cannot
#          be rewritten out from under its display word. Held against
#          dictionary-table-pairing.txt, a fingerprint snapshot and not a debt
#          count: FAIL means either side moved and nobody re-read the pair,
#          not that a number rose
#   39     check-must-clause-coverage.py : counts every `（MUST）` /
#          `（MUST NOT）` marker in the nine manuscript files (the same set
#          check 37 reads), and holds a clause verbatim-tied only if a trailing
#          slice of its own text (>=28 characters, ending at the marker) is
#          quoted somewhere under tests/contract, tests/system or
#          tests/use-case (CR-573, JDG-637 -- not tests/unit, integration or
#          nfr), WITH THAT FILE'S COMMENT LINES STRUCK
#          OUT -- a comment cannot go red when the clause it quotes is
#          rewritten. Held against must-clause-coverage-baseline.txt, the
#          unheld count. ⛔ IT IS A BOLT, NOT A DEBT: it fails the round that
#          writes a NEW bare MUST, and no round may write a test whose purpose
#          is to lower the standing count
#   44     check-spec-id-references.py : the first check that reads src/ and
#          tests/ at all. It faults a reference from them to an id the
#          specification RETIRED (a burned seat) or never defined -- every
#          check above it reads only docs/, so a withdrawn id could go on being
#          cited by the code with every gate green. ⚠️ It matches ids OUTSIDE
#          backticks too, because most references in code carry no code span
#   45     check-repeated-expressions.py : one expression, normalized, written
#          in two or more places in src/. ⛔ Gated at a token floor of 20, not
#          10: read by hand, far more of the groups are real at 20, and a gate
#          that is often wrong teaches people to ignore red. ⚠️ So it does not
#          see a short expression repeated in a few places; `--floor 10` prints
#          that band and does not gate. tests/ is measured on every run and
#          never counted, because a case that states its own arrangement is
#          right to repeat itself
#   40     check-ruled-elsewhere.py : a defects.md row still reading as
#          un-ruled -- ステータス at 未検討 / 裁定待ち / 仕様待ち, or its
#          対応方針・決定仕様 cell holding 未検討 / 裁定待ち / 利用者の裁定が
#          要る / 裁定を待つ / 未定 / 仕様に行が無い -- while a `PND-nnn` the
#          same row NAMES stands at 裁定済 in pending-decisions.md. Check 31
#          is intra-row and check 25 reads the marks in src/; this one reads
#          the two books together. Held against ruled-elsewhere-baseline.txt.
#          ⚠️ It prints, without gating, the rows whose only link to a ruling
#          is a change request: a CR routinely cites the row that RAISED it,
#          so gating there would be mostly noise
#   42     check-quoted-source.py : a 「…」 quotation inside a comment of
#          src/ or of tests/contract, tests/system, tests/use-case (CR-573,
#          JDG-637) that NO manuscript under docs/spec contains -- a
#          paraphrase hardened into a citation, which reads as a rule the
#          specification does not have. Held against
#          quoted-source-baseline.txt; `--list` prints them
#   43     check-ruling-landed.py : a row of
#          docs/development-records/rulings.md that says 適用済 while its
#          着地先 names no ID defined in docs/spec and no file that exists (a
#          cell naming neither is searched for its 逐語), a row closing with an
#          empty 着地先, and the count of rulings still 未着地. rulings.md is
#          the one place a ruling lives, so a question already decided is not
#          asked again; this stops it decaying into a book nobody updates.
#          Held against ruling-landed-baseline.txt: line 1 is the 未着地
#          count, and each `HELD JDG-nn` line exempts one 適用済 row.
#          ⭐ Held in BOTH directions like check 26b: a HELD row that stops
#          being a miss is red too
#   41     tools/precheck.py : the six traps that otherwise cost a round trip
#          -- a bare change-request number, personal information or an
#          absolute path, a hand edit to a generated file, and the rest. It
#          goes first because a guard people must remember to run does not
#          run. It reads what git reports as changed, so on a clean tree it
#          passes having looked at nothing; that is correct, it is the
#          cheapest guard
#   56     check-grab-table-parents.py : both directions between the
#          grab-area requirements and their tables. FORWARD: a table written
#          inside one of those requirements that NO requirement of the family
#          names. REVERSE (CR-441): a requirement of the family that names
#          none of the nine grab tables. Both rules are `FR-104`'s own
#          RATIONALE -- 「親を持たない表を置かないこと（MUST NOT）」 and the line
#          after it, 「…のうち少なくとも 1 つを名指すこと（MUST）」 -- and the
#          requirements and tables of both are read out of the document on
#          every run, so no list can rot here. ⭐ A table's own `**表 T-nnn —`
#          heading and the two clause lines do not count as namings; counting
#          them would make the check green by construction
#   57     check-decision-tables.py : a decision table with a gap or an
#          overlap once 「—」 and 「（問わない）」 are expanded. The rule is the
#          MUST at the end of section 1.12. ⛔ The condition columns and each
#          column's DOMAIN live in the script, with the source of each domain
#          in a comment beside it, and a cell holding a value outside its
#          declared domain is itself a failure -- that is what stops the
#          domains there from going stale in silence
#   58     the CR-430 sweep, 256 turns of the seven axes, run from inside this
#          suite. ⛔ It is run with PLAYWRIGHT, not Vitest: tests/system/ is
#          Playwright's place (table T-218, see playwright.config.ts) and the
#          case imports `@playwright/test`, so `vitest run` on that file
#          answers "No test files found" and exits 1. ⚠️ It is the only check
#          here that starts a dev server; MEASURED 2026-09-21 at 6-7s wall
#          including the warm-up, and it leaves no server behind
#
#   59     check-component-edges.py : a cross-component import of src/ that
#          `_source/components.json` does not declare as an edge (`EG-5` of
#          table T-247). One direction only: an edge the figure declares and
#          no import makes is printed as NOT GATED, because CR-378 decision 7
#          keeps 「図 ⊆ コード」 out of the gate. ⚠️ It reads the code side
#          through check 19's own reader, so the two move together
#
#   60     check-function-size.py : the function-size ratchet of JDG-54 --
#          no function of src/ may GROW, and none may newly cross the band
#          (more than 50 lines or more than 15 branches) without its debt
#          being written down. ⚠️ There is no line of specification behind
#          it: JDG-54 deliberately sets no upper limit before stage 8, so
#          impact.py has nothing to point it at. ⛔ It is the first check
#          here that calls `node` -- function-size.mjs does the AST walk with
#          rolldown/parseAst, the parser the plan's record 1 used. Held two
#          ways against function-size-baseline.txt, the shape of checks 26b
#          and 43: line 1 carries the two totals (excess-lines,
#          excess-branches) and a rise in either FAILS, each HELD line is one
#          banded function and a rise in ITS numbers FAILS, and a HELD line
#          whose function has shrunk, moved or gone is stale and FAILS too.
#          ⭐ So SPLITTING a banded function is red until the same commit
#          rewrites the baseline, which is the point of the second direction:
#          the totals always fall on a real split, and only the file says
#          which names paid the debt
#   61     check-module-state.py : module-scope mutable state in the inner
#          three layers. The clause is table T-249's SF-7 --
#          「内側の 3 層のモジュールスコープに可変状態を置かない」 -- and 5.3's prose
#          behind it. Read lexically at column 0: a `let` / `var` always, a
#          `const X = new Map/Set/WeakMap/WeakSet(...)` or `const X = [` / `{`
#          only when the SAME file also mutates X, which is how a ReadonlyMap
#          nothing writes passes without this check parsing the annotation.
#          ⚠️ Aliasing and cross-file mutation are invisible to a lexical
#          read, and it prints that on every run rather than leaving it
#          implied. Held both ways against module-state-baseline.txt, which
#          exempts exactly the two findings DFC-583 already records
#   62     check-identifier-reservation.py : an identifier an IN-FLIGHT
#          change request says it will create, and the number it cites as
#          the evidence, re-measured against the tree it will be applied to.
#          The rule is section 2.5 of
#          docs/development-rules/02-changing-the-spec.md -- a name picked
#          from "the current maximum" is a claim with a shelf life of one
#          commit, and two sessions drafting at once cannot see each other at
#          all, which is why a number band handed out in a brief cannot close
#          it. Three claims about the PRESENT are read: 空いて / 空き for the
#          names to its LEFT (what stands to the right is usually the
#          opposite list), 表 … 最大 for the `T-nnn` after it, and
#          接頭辞 / 登録簿 … N 件 for the registry size.
#          ⛔ IT NEVER READS section 5's 数の予測 -- `rows=` / `tables=` /
#          `uids=` are frozen history, correct as of their own round, and a
#          check that held them against today would fault every change
#          request in the folder. ⛔ Scoped to what git reports as untracked
#          or modified, precheck.py's reader: a LANDED change request owns
#          its identifiers and may not be faulted for them. `--all` drops
#          the scoping and shows what that costs. No baseline: it is exact
#          and green at zero
#   63     check-sm-ev-tn-prefix-gone.py : `SM-` / `EV-` / `TN-` followed by
#          a number, over every tracked file. JDG-286 replaced the numbered
#          states, events and transitions of the state-machine manuscript
#          with names, and the three prefixes left the registry; this is the
#          check 51 form for them. The change requests that built the rows
#          keep the old numbers as history and are excluded BY NAME, with
#          their reasons printed on every run
#   64     check-purity-honesty.py (+ purity-calls.mjs) : a function tagged
#          `@purity pure` / `semi-pure-immutable` that calls a `semi-pure-mutable` /
#          `non-pure` function, touches `document` / `window` / `Date.now` /
#          `Math.random`, or awaits (CR-573 section 5). The tag is what
#          excuses it from a unit test (rule 04 table UO, UO-1), so a lying
#          tag is an untested function. Callees are resolved by the
#          TypeScript 7 checker through its `typescript/unstable/sync` API.
#          Held against purity-honesty-baseline.txt
#   65     check-unit-test-or-omission.py : an exported function of src/ that
#          no omission row of table UO covers and no tests/unit file imports,
#          and an `@external-contract` function no unit or contract test
#          imports (CR-573 section 5). ⚠️ Without coverage/coverage-final.json
#          UO-4 is not measured, and the line says UNMEASURED instead of OK.
#          Held against unit-test-or-omission-baseline.txt
#   66     check-perf-gate.py : playwright.config.ts keeps the clock-reading
#          files of tests/nfr out of every run without GRS_PERF=1, and a
#          change request landed since perf-pending.md began that touched a
#          per-frame path of rule 04 section 5 is in perf-pending.md or
#          measurements/performance-runs.md (PW-2). No baseline: 0
#   67     tools/merge_driver.py --check : .gitattributes still routes the
#          files that collided on every merge (the row-id prefix register,
#          the ledger) to a driver tools/merge_driver.py defines, and every
#          path it names is tracked. No baseline: 0
#   68     tools/renumber_ids.py --check : no tracked file holds a
#          provisional id (PREFIX-9NNNN) or a provisional change-request
#          file name. No baseline: 0
#   69     check-literal-restatement.py (CR-581) : a
#          module-level value set written by hand in src/ that restates a
#          generated set (Jaccard >= 0.7, 3+ shared members), unless a
#          Record / mapped type over the generated union makes drift a
#          compile error. Held against literal-restatement-baseline.txt,
#          keyed by name so a file split does not move the key
#   70     check-twin-comments.py (CR-581) : a comment
#          in src/ that says the code is a copy of code elsewhere. The
#          registry twin-comments-baseline.txt may only shrink: a new copy
#          is published and imported instead (table T-064 is one manuscript
#          entry away since CR-581), not registered
#   71     tools/generate_test_inventory.py --check : the test inventory
#          (docs/development-records/test-inventory.md, one row per test
#          file with the spec rows it names) is what the tests and the
#          specification give today. No baseline: stale is red
#   72     check-handoff-holds-state.py : docs/development-records/handoff.md
#          keeps a lesson only in its newest dated section, and no heading
#          of lessons waiting to be lowered. Rule 05 section 1: a lesson left
#          in the handoff is gone a round later, so the round's end lowers it
#          into docs/development-rules/. No baseline: 0
#   73     check-rules-name-real-things.py : every backticked path, every
#          `npm run` script and every 検査 number that a rule of
#          docs/development-rules/ names still exists. Check 0 keeps the
#          links; this keeps the names. No baseline: 0
#   75     check-guide-grs-json.py : the hand-written guide
#          docs/guides/schedule-to-grs-json/ still yields a document the
#          GRS JSON schema accepts -- grs-skeleton.json and each prompt's
#          worked example validate against the frozen beta schema (CR-851),
#          and a prompt names no key the schema lacks and leaves out no key
#          Task / Task.grs / TaskGroup require. Nothing generates the guide, so
#          gen:check never saw it drift (DFC-1790). No baseline: 0
#   76     check-grs-json-ledger.py : the format version is an RFC 3339 UTC
#          instant, the change ledger docs/spec/_source/grs-json-changes.json
#          passes its contract and stays empty while S-541 is null (a row for
#          every later version once it is set), and S-540 -- the schema's
#          $id and the first key of every written document -- is the
#          generated schema on the published site (DFC-2230: the old $id
#          was a 404). CR-699. No baseline: 0
#   77     check-code-point-words.py : a word src/ or tests/ spells in code
#          points (fromCharCode / fromCodePoint, a spread or mapped array
#          of numbers, a run of \uXXXX escapes) is decoded and must be an
#          exact substring of docs/spec. Check 42 reads only comments, so a
#          CR-726 rename left old spellings that nothing flagged until GT-2
#          ran 0 cases. Exemptions with a reason per line in
#          code-point-words-exempt.txt. Baseline 0
#   78     check-ledger-row-form.py : a ledger row whose head cell is an
#          id in another form than `| ID |` (ten rows hid as `|  DFC-n |` on
#          2026-10-08 and check.sh stayed green), one id heading two rows
#          across the four ledgers, and -- while a merge is in progress or
#          HEAD is a merge -- a ledger id of either side the merge lost
#          (tools/ledger_id_count.py). JDG-2122. Baseline 0
#   79     check-project-plan.py : plan/gr-scheduler-plan.json
#          and plan/gr-scheduler-plan.md exist together and change in the same
#          commit, and no task name is a bare id. JDG-2123. Baseline 0
#   80     check-drafted-ruling-cited.py : a rulings row reading
#          `指示 —— CR-n が当てる` is cited by change-request/CR-n-*.md once
#          that file exists (JDG-1492 waited eleven days on a CR that had
#          landed without it). JDG-2124. Baseline 0
#   81     check-spec-rests-on-src.py : a manuscript sentence that rests
#          its authority on a name only src/ holds (DFC-470's 「…の注が自ら
#          禁じている」), found by list-inverted-authority.py minus names
#          after 「表 T-nnn の」 and the exempted defining lines. The
#          specification is the truth (JDG-2071, JDG-2127). Baseline 0
#   82     tools/test_route.py --self-test / --check-rule : the routes that
#          say which costly test a merged range needs (PERF, the e2e subset,
#          GT-2, agent-driven Playwright probing) and in which order are the
#          same in the tool and in the route and step tables of rule 04
#          section 7 -- names, globs, words and order. JDG-2419. Baseline 0
#   83     check-source-references.py : a reference between the JSON
#          files of docs/spec/_source (a pointing field such as `column`,
#          `specTableRowId`, `valuesOf`, `entity`, or an id in any string, bare or
#          in a code span) that resolves nowhere, a pointing field whose
#          value is no id or lands in a family the field does not allow, a
#          command column on an entity its command does not write, a
#          retired command retired.py lacks, and a stale exemption
#          (source-references-exempt.txt); plus the edge list
#          source-relations.json the relation figure is drawn from is
#          current (source_relations.py --check). JDG-2692. Baseline 0
#   84     check-source-names.py : a name that does not match what it
#          points at -- a command value against the column it writes, a
#          value against the key column of the row it addresses, a stored
#          key against its screen word -- and is not on the allow-list
#          (source-names-allow.txt, reasons required; JDG-2691 seeds it), or
#          a stale allow-list line. JDG-2692. Baseline 0
#   85     tools/artifact_versions.mjs check : an input of the GRS HTML,
#          gr-scheduler-relay.mcpb or the server-sync demo zip changed after the line
#          holding its version (tools/artifact-versions.json) last moved, or
#          dist/index.html carries another build version than grsAppBuiltAt.
#          CR-820, DFC-3737. Baseline 0
#   86     tools/check_versions.mjs : package.json, package-lock.json or the
#          README version lines do not name the newest release note, a release
#          note is misnamed or lacks its pair, or the version rule is stated
#          outside docs/development-rules/10-versions.md. CR-822. Baseline 0
#   87     check-old-session-words.py : a living document (docs/ outside the
#          verbatim records, tools/, .claude/) holds more of the session words
#          retired by JDG-3042 than its line in old-session-words-baseline.txt.
#          The words come from docs/development-rules/session-names.md.
#          Baseline: 490 words in 17 files on 5dd50095c, lower only
#   88     tools/handover_guard : the handoff note keeps its newest dated
#          section and the first message for the next session (check-handoff
#          --no-registry; check 72 keeps lessons, not this), and the guard's
#          scenario test passes at a 5% threshold. JDG-3040. Baseline 0
#   90     check-data-element-kinds.py : a data element of the generated GRS
#          JSON or command schema packs two values behind a separator, mixes
#          bare words with a format in one pattern, holds two values in one
#          enum member (OKPN in R2) or takes null (Null Trap in R3) and is not on
#          data-element-kinds-baseline.txt; or a baseline line is no longer
#          found. JDG-3226. Baseline 195 on 8d162d7c7, lower only
#   91     check-old-review-numbers.py : a tracked text file holds more of the
#          retired rule-07 item numbers (the first column of the old-number
#          table at the end of 07-review-standards.md) than its
#          line in old-review-numbers-baseline.txt. CR-852 lowers it. JDG-3251.
#          Baseline: 2788 in 625 files on efed5c9a3, lower only
#   92     check-review-standards-master.py : the R1-R8 headings, the checklist's
#          (chapter, perspective) pairs or the master commit of 07 differ from
#          the copy of the gr-sw-maker master (review-standards-master-names.tsv,
#          refreshed by hand -- 09-tools.md, check 92 row), or a row of 07's
#          old-number table names a pair the checklist lacks. JDG-3252. Baseline 0
#   93     check-dependencies-and-oss.py : package-lock.json does not pin what
#          package.json declares, a locked package is not build-only, or src/
#          imports a package (it would be bundled, and FR-069's empty attribution
#          list would be false). R8 of 07. JDG-3253. Baseline 0
#   94     check-retired-purity-values.py : a tracked file outside the named
#          records holds one of the two purity values CR-859 retired. The
#          tags are read by purity-calls.mjs only in the new spelling, so an
#          old tag would hide its function from check 64. The records keep the
#          old values as history (BGQA question 8 = a, JDG-3593) and are
#          excluded BY NAME, printed on every run -- the check 63 form.
#          Baseline 0
#   95     tools/gate/test-record.mjs --check : a test record of JDG-3827
#          under docs/development-records/test-records/ keeps its shape and
#          holds no absolute path and no account name (the repository is
#          public)
#   96     check-purity-coverage.mjs : a function of src/ with no @purity
#          tag, a tag value outside the four, or two tags on one function
#          (R7 of the review standard). Ratchet: purity-coverage-baseline.txt
#   97     check-trace-gaps.py : the four traceability gap counts of R1b
#          over the StrictDoc chain and the traces rows. Ratchet:
#          trace-gaps-baseline.txt
#   98     check-screen-words-in-code.mjs : hand-written src/ reads the
#          glossary, or spells a display-word label as a string literal
#          (rule 03 section 1, JDG-3836). Ratchet:
#          screen-words-in-code-baseline.txt
#   102    tools/gqa_id_check.py : an owner GQA that still holds an open
#          question carries BGQA<N> on line 1, N equal to the number in
#          its file name (owner 2026-12-12)
#   103    check-review-standards-upstream.py : A NOTICE, NEVER A FAILURE --
#          rule 07's master in gr-sw-maker has a version other than the copy
#          check 92 reads. Reads GitHub (5 s) or a gr-sw-maker checkout beside
#          this repository; prints SKIP when neither answers
#   104    check-role-only-names.py : a layer or component of table T-062, or
#          a folder, file or type of src/, holds a role word (Manager,
#          Service, Handler, Engine ...; rule 07 R2 Naming) and is not on
#          role-only-names-roster.txt with its reason, or a roster line
#          names what is gone. Roster 3 on e2f13ed7
#   105    check-framework-pure-units.py : a Framework unit is marked pure
#          (table T-075 or its head comment; rule 07 R2 CA and SoC, table
#          T-060 LY-3) and is not on framework-pure-units-roster.txt, or a
#          roster line names a unit no longer pure. Roster 4 on e2f13ed7,
#          shrink only
#   106    check-display-word-ids.py : a row of display-words.json whose word
#          ID (its row ID, or the group name and its key) cannot be read, or
#          two rows of one group with the same ID (rule 07 NDD word ID,
#          BGQA87 question 3)
#
# Green does NOT prove the specification is sound: defects of meaning have
# appeared while all of these were green. They stop broken references, not
# broken meaning.
#
# Usage:  bash .claude/skills/spec-graph-check/check.sh
set -u

HERE="$(cd "$(dirname "$0")" && pwd)"
REPO="$(cd "$HERE/../../.." && pwd)"
OUT="$REPO/scratch/spec-check"          # gitignored (see .gitignore "scratch/")
SD="$OUT/sd-out"
J="$SD/json/index.json"
fail=0
FAILED=""
SECTION=""
# ⭐ Every check announces itself through `section` and every failure goes
# through `failed`, so the end names the checks that went red instead of
# leaving only a line to scroll back from, and last-run.txt keeps it.
section() { SECTION="${1%% *}"; echo "===== $1 ====="; }
failed() {
    fail=1
    case " $FAILED " in
        *" $SECTION "*) ;;
        *) FAILED="${FAILED:+$FAILED }$SECTION" ;;
    esac
}

mkdir -p "$OUT"
cd "$REPO" || exit 2

# ⭐ The rules, before the checks. docs/development-rules/README.md is what a
# session is told to open first, and the measurement in that file's section 2
# says why this is printed rather than merely asked for: a rule written as a
# principle was followed 7 times in 75, and one written into a procedure ran.
# This IS the procedure -- every session runs this script before it starts.
#
# ⛔ The one-liners are READ from the index, never copied here. Two copies of
# the same sentence part company, which is the failure R4 is about.
section "0  the rules"
echo "   docs/development-rules/ is the authority on HOW this product is built."
echo "   Read ALL of them through before touching anything -- a rule you did"
echo "   not read is one you cannot notice yourself breaking."
echo "   The front session ORCHESTRATES: subagents implement and test (05.6)."
echo ""
# The index is Japanese; a cp932 console would mangle it.
PYTHONIOENCODING=utf-8 python "$HERE/check-rules-index.py" || failed

echo ""
section "41  the traps that are cheaper to catch before the edit"
# ⛔ `npm run precheck` is called here because there is no git hook: a guard
# that no gate calls runs only when somebody remembers. It was green (exit 0)
# before it was wired, because a gate that is born red teaches people to
# ignore gates. ⚠️ With no arguments it reads what git reports as changed, so
# on a clean tree it passes having examined nothing. That is correct: it is
# the early guard, not the authority. check.sh below stays the authority.
# ⭐ 2026-11-24 (study 82, B2): trap 1b catches an open-question mark
# (`Provisional:` / `Unimplemented:` / `(provisional:` / `(undecided:`) that
# names a PND id; the mark names an OPQ row (checks 25 and 55 hold it later).
PYTHONIOENCODING=utf-8 python tools/precheck.py || failed

echo ""
section "1-4  StrictDoc export"
# The export writes INTO $SD and never clears it, so a run leaves its own
# 9MB beside every earlier run's. Clearing it first costs nothing --
# every check below reads only what this run writes.
rm -rf "$SD"
strictdoc export docs/spec --formats=json --output-dir "$SD" \
    --no-parallelization >/dev/null 2>&1 || {
    echo "EXPORT FAILED -- rerun for the reason:"
    strictdoc export docs/spec --formats=json --output-dir "$SD" \
        --no-parallelization 2>&1 | grep -iE 'error' | head -3
    exit 2
}

echo "-- 1. node counts"
# Why: a later part of a split document (tools/spec_files.py) is a DOCUMENT
# of its own that repeats the SECTION headings it continues and holds the
# marker line as a TEXT; those nodes are counted once, as in the whole file.
jq -c --slurpfile sf docs/spec/_source/spec-files.json '
  def chain: ., (.NODES[0]? // empty | chain);
  def counts: group_by(.) | map({(.[0]): length}) | add;
  ($sf[0].marker | split("{first}")[0]) as $marker
  | ([.DOCUMENTS[] | recurse(.NODES[]?) | ._NODE_TYPE] | counts) as $all
  | ([.DOCUMENTS[] | [chain] as $c
      | ($c | map(._NODE_TYPE == "TEXT"
                  and ((.STATEMENT // "") | startswith($marker))) | index(true)) as $k
      | select($k != null) | $c[0:$k + 1][] | ._NODE_TYPE] | counts // {}) as $repeated
  | $all | with_entries(.value -= ($repeated[.key] // 0))' "$J"

echo "-- 2. parentless nodes (expect none)"
out=$(jq -r '.DOCUMENTS[] | recurse(.NODES[]?)
  | select(.UID? and ._NODE_TYPE!="DOCUMENT" and ._NODE_TYPE!="GOAL")
  | select(((.RELATIONS // []) | map(select(.TYPE=="Parent")) | length) == 0)
  | "PARENTLESS " + .UID' "$J")
[ -n "$out" ] && { echo "$out"; failed; } || echo "   none"

echo "-- 3. ORIGIN vs Relations mismatch (expect none)"
out=$(jq -r '.DOCUMENTS[] | recurse(.NODES[]?)
  | select(._NODE_TYPE=="FUNC_REQ" or ._NODE_TYPE=="NON_FUNC_REQ") | . as $n
  | [($n.ORIGIN // "") | scan("(?:UC|GL)-[0-9]+")] | unique as $o
  | [($n.RELATIONS // [])[] | select(.TYPE=="Parent") | .VALUE | select(test("^(UC|GL)-"))] | unique as $r
  | (($o - $r) + ($r - $o)) as $m
  | select(($m|length)>0) | "ORIGIN-MISMATCH " + $n.UID' "$J")
[ -n "$out" ] && { echo "$out"; failed; } || echo "   none"

echo "-- 4. UID gaps (FR-50 is retired on purpose; every other gap is a defect)"
jq -r '([.DOCUMENTS[] | recurse(.NODES[]?)
        | select(.UID? and ._NODE_TYPE!="DOCUMENT") | .UID]) as $u
  | ["FR-","NFR-","UC-","GL-"][] as $pre
  | ([$u[] | select(startswith($pre)) | ltrimstr($pre) | tonumber] | sort) as $n
  | ([range($n[0]; $n[-1]+1)] - $n) as $gap
  | "   " + $pre + " count=" + ($n|length|tostring) + " gaps="
    + (if ($gap|length)==0 then "none" else ($gap|map(tostring)|join(",")) end)' "$J"

echo ""
section "5-10, 15, 48  Markdown source"
python "$HERE/md-checks.py" "$REPO" || failed

echo ""
section "12-14, 32  recurring defect types"
# ⚠️ utf-8, like every other check that prints Japanese: check 32 names the
# forbidden word in its own finding, and a cp932 console mangles it.
# The self-test runs first: it feeds the spelling scan an in-memory table and
# lines (a gated spelling red, the written one green, ヘッダー not red under a
# gated ヘッダ) and is red when the real table stops gating ウインドウ.
PYTHONIOENCODING=utf-8 python "$HERE/style-checks.py" --self-test || failed
PYTHONIOENCODING=utf-8 python "$HERE/style-checks.py" "$REPO" || failed

echo ""
section "11  duplication detector"
python docs/review/dup-check.py 0.45 "$OUT/dup-report.txt" \
    docs/review/duplication-baseline.txt || failed
echo "   report: $OUT/dup-report.txt"

echo ""
section "16  generated documents still match their source"
python docs/spec/_source/erd_json_to_md.py --check || failed
PYTHONIOENCODING=utf-8 python docs/spec/_source/settings_json_to_md.py --check || failed

echo ""
section "21  every generated artifact names its manuscript"
PYTHONIOENCODING=utf-8 python .claude/skills/spec-graph-check/check-provenance.py || failed

echo ""
section "22  each change request answers standing rules 1, 2 and 8"
PYTHONIOENCODING=utf-8 python .claude/skills/spec-graph-check/check-cr-discipline.py || failed

echo ""
section "23  a manuscript holds its printed prose per language"
PYTHONIOENCODING=utf-8 python .claude/skills/spec-graph-check/check-language-dictionary.py || failed

echo ""
section "24  the development record still matches the tree"
PYTHONIOENCODING=utf-8 python .claude/skills/spec-graph-check/check-development-record.py || failed
# The ledger prints its own counts at its head; a count written by hand goes
# stale, so it is generated and held here.
PYTHONIOENCODING=utf-8 python tools/ledger_metrics.py --check || failed

echo ""
section "25  provisional marks match the pending-decision list"
# ⭐ 2026-11-24 (study 82, B2): the open questions of the NDD review standard
# (appendix A.3) are held too, as rule 06 sections 3 and 6 write them, while
# B7 moves the open PND rows: a | OPQ-n | row of docs/spec has eight cells
# with a class A-I in the seventh, every Provisional / Unimplemented comment
# and every (provisional / undecided: OPQ-n) mark of the specification names
# a row, every row is named by a mark, a D-I row carries no Provisional
# (except a row moved from a D-H STOP, printed on every run), an A-C row no
# Unimplemented, and a PND row moved to OPQ-n (its state cell) points at a
# row and keeps no @provisional mark. MEASURED by breaking it with probe
# files: a 2-cell row, a mark with no row, a spec mark with no row, rows with
# no mark, a bad class, Unimplemented on A, Provisional on E each reported;
# Provisional on an F row a PND row moved to was printed and passed.
PYTHONIOENCODING=utf-8 python .claude/skills/spec-graph-check/check-pending-decisions.py || failed

echo ""
section "17  the GRS JSON schema still matches its two sources"
PYTHONIOENCODING=utf-8 python docs/spec/_source/erd_json_to_schema.py --check || failed

echo ""
section "18  src/ still holds exactly the units of table T-075"
PYTHONIOENCODING=utf-8 python tools/generate_unit_tree.py --check || failed

echo ""
section "19  src/ obeys the dependency rules of table T-061"
PYTHONIOENCODING=utf-8 python tools/check_layer_rules.py || failed

echo ""
section "20  the generated entity types still match erd.json"
PYTHONIOENCODING=utf-8 python tools/generate_entity_types.py --check || failed

echo ""
# ⭐ Every target of `npm run gen:check` is a gate here: a generator whose
# --check runs only under `gen:check` can drift while this suite stays green.
# ⚠️ Five are checked in their own sections above -- 16 (settings and the
# two ERD figures), 17 (the schema), 18 (the unit tree) and 20 (the types)
# -- so the twenty-two below plus those five are the twenty-seven `gen:check` runs.
# ⚠️ A twenty-eighth, `gen:relations:check` (source_relations.py, JDG-2692),
# runs in section 83 beside the reference check it shares its reader with.
section "27  the twenty-two other generated artifacts still match their manuscripts"
PYTHONIOENCODING=utf-8 python tools/generate_json_schema_validator.py --check || failed
PYTHONIOENCODING=utf-8 python tools/generate_startup_template.py --check || failed
PYTHONIOENCODING=utf-8 python tools/generate_icon_roster.py --check || failed
PYTHONIOENCODING=utf-8 python tools/generate_icon_glyphs.py --check || failed
PYTHONIOENCODING=utf-8 python tools/generate_display_words.py --check || failed
PYTHONIOENCODING=utf-8 python tools/generate_mspdi_custom_fields.py --check || failed
# ⭐ The MSPDI child order checks its own bodySha256 even where the XSD is
# absent (JDG-251), so a hand edit goes red in every worktree too.
PYTHONIOENCODING=utf-8 python tools/generate_mspdi_child_order.py --check || failed
PYTHONIOENCODING=utf-8 python tools/generate_exchange_formats.py --check || failed
PYTHONIOENCODING=utf-8 python tools/generate_help_roster.py --check || failed
PYTHONIOENCODING=utf-8 python tools/generate_property_items.py --check || failed
PYTHONIOENCODING=utf-8 python tools/generate_license.py --check || failed
PYTHONIOENCODING=utf-8 python docs/spec/_source/property_items_json_to_md.py --check || failed
PYTHONIOENCODING=utf-8 python docs/spec/_source/state_machines_json_to_md.py --check || failed
# Tables T-334 and T-218 of Chapter 7, one manuscript (CR-573, JDG-607).
PYTHONIOENCODING=utf-8 python docs/spec/_source/verification_json_to_md.py --check || failed
PYTHONIOENCODING=utf-8 python tools/generate_state_machine_types.py --check || failed
# The notification roster (CR-712): tables T-233 / T-234 and the region of
# notification-values.ts that holds NotificationReason and its manners, one manuscript.
PYTHONIOENCODING=utf-8 python docs/spec/_source/notification_reasons_json_to_md.py --check || failed
PYTHONIOENCODING=utf-8 python tools/generate_notification_reasons.py --check || failed
PYTHONIOENCODING=utf-8 python docs/spec/_source/row_id_prefixes_json_to_md.py --check || failed
PYTHONIOENCODING=utf-8 python docs/spec/_source/build.py --check || failed
PYTHONIOENCODING=utf-8 python tools/generate_comment_rules_card.py --check || failed
# Table T-064 (CR-581): publishing a name is one manuscript entry, and the
# index a writer searches before adding a helper is read out of src/.
PYTHONIOENCODING=utf-8 python docs/spec/_source/published_entries_json_to_md.py --check || failed
PYTHONIOENCODING=utf-8 python tools/generate_public_entry_index.py --check || failed

echo ""
section "28  the ledger against what has been SEEN in the app"
PYTHONIOENCODING=utf-8 python .claude/skills/spec-graph-check/check-live-verification.py || failed

echo ""
section "29  the ledger against WHERE THE SPECIFICATION SAYS IT"
PYTHONIOENCODING=utf-8 python .claude/skills/spec-graph-check/check-decided-spec.py || failed

echo ""
section "26b table T-064 and src/ hold each other, both directions"
PYTHONIOENCODING=utf-8 python .claude/skills/spec-graph-check/check-published-members.py || failed

echo ""
section "30  the generated constants against the list that names them, and exported only where read (JDG-139)"
# The self-test runs first: it breaks a tree held in memory six ways and is red
# unless every break goes red and the unbroken tree stays green.
PYTHONIOENCODING=utf-8 python .claude/skills/spec-graph-check/check-generated-constants.py --self-test || failed
PYTHONIOENCODING=utf-8 python .claude/skills/spec-graph-check/check-generated-constants.py || failed

echo ""
section "33  Chapter 5 answers to itself"
# ⛔ utf-8: the audit prints Japanese table names, and a cp932 console
# mangles them into the mojibake that hid its own failures before.
PYTHONIOENCODING=utf-8 python .claude/skills/spec-graph-check/audit-ch5.py || failed

echo ""
section "31  a row that still reads blocked while the row says it is settled"
PYTHONIOENCODING=utf-8 python .claude/skills/spec-graph-check/check-stale-blocked.py || failed

echo ""
section "40  a row still un-ruled while its pending decision is 裁定済"
# ⛔ utf-8: it prints the two books' Japanese state words, and telling 未検討
# from 裁定済 is the whole point of the line.
PYTHONIOENCODING=utf-8 python .claude/skills/spec-graph-check/check-ruled-elsewhere.py || failed

echo ""
section "42  a comment quoting a sentence docs/spec does not contain"
# ⛔ utf-8: the quotations it prints are Japanese, and a mangled one cannot
# be looked up in the manuscript it is supposed to have come from.
PYTHONIOENCODING=utf-8 python .claude/skills/spec-graph-check/check-quoted-source.py || failed

echo ""
section "43  a ruling the book calls applied whose words nothing holds"
# ⛔ utf-8: it prints the user's own Japanese sentences, and a ruling that
# arrives mangled cannot be looked up in the manuscript that should hold it.
PYTHONIOENCODING=utf-8 python .claude/skills/spec-graph-check/check-ruling-landed.py || failed

echo ""
section "37  a table's row and its display word were read together"
PYTHONIOENCODING=utf-8 python .claude/skills/spec-graph-check/check-dictionary-table-covariance.py || failed

echo ""
section "38  revision history version numbers are unique"
PYTHONIOENCODING=utf-8 python .claude/skills/spec-graph-check/check-changelog-versions.py || failed

echo ""
section "39  MUST / MUST NOT clauses held verbatim by a test"
PYTHONIOENCODING=utf-8 python .claude/skills/spec-graph-check/check-must-clause-coverage.py || failed

echo ""
section "44  src/ and tests/ against a burned or unknown specification ID"
PYTHONIOENCODING=utf-8 python .claude/skills/spec-graph-check/check-spec-id-references.py || failed

echo ""
section "45  one expression written in two or more places in src/"
PYTHONIOENCODING=utf-8 python .claude/skills/spec-graph-check/check-repeated-expressions.py || failed

echo ""
section "46  every sentence ends a line"
PYTHONIOENCODING=utf-8 python "$HERE/check-line-breaks.py" || failed

echo ""
section "47  the marks are used once, and bold marks a phrase"
PYTHONIOENCODING=utf-8 python "$HERE/check-marks.py" || failed

echo ""
section "49  the published HTML: bold and captions actually arrived"
# ⛔ check-render.py is the ONLY check that opens the page a reader sees;
# every other one reads the manuscript or the JSON export. It was green BEFORE
# being wired -- 0 literal `**` across all four documents, 0 missing captions
# -- because a gate that is born red teaches people to ignore gates.
#
# ⚠️ This needs an HTML export, which is NOT the JSON export of checks 1-4.
# ⛔ Do not fold html into that one: it is SLOWER. Check 1-4 does
# `rm -rf "$SD"` every run, which throws away StrictDoc's cache, so a combined
# json,html export there is always cold. Measured, two runs each:
# one combined export 9s / 6s, against 6s / 5s for the JSON export plus a
# separate HTML export into a directory that is NOT wiped and stays warm.
# $HTMLOUT is therefore kept between runs. It does not grow -- the export
# overwrites in place, 43MB across four exports -- and scratch/ is gitignored.
HTMLOUT="$REPO/scratch/spec-html-probe"   # the path rule 04 section 4 names
strictdoc export docs/spec --formats=html --output-dir "$HTMLOUT" \
    --no-parallelization >/dev/null 2>&1 || {
    echo "HTML EXPORT FAILED -- rerun for the reason:"
    strictdoc export docs/spec --formats=html --output-dir "$HTMLOUT" \
        --no-parallelization 2>&1 | grep -iE 'error' | head -3
    failed
}
PYTHONIOENCODING=utf-8 python "$HERE/check-render.py" scratch/spec-html-probe || failed

section "50  表 T-023a and the PressRow type name the same rows"
# ⛔ Green before the rename it guards, not after. The press table's rows ARE
# the values of a TypeScript type, and before this check `grep -rn PressRow
# tools/ .claude/` returned NOTHING -- the manuscript could be renamed and the
# code would stay green. These strings never leave the product, so pressing
# the build cannot show a drift either. ⭐ A check added AFTER a rename would
# be born guarding something already broken, which is why this one goes in
# first.
PYTHONIOENCODING=utf-8 python "$HERE/check-press-row-ids.py" || failed

section "51  the PD- prefix, followed by a number, is gone"
# ⛔ It prints its exclusions ON EVERY RUN, each with the reason
# it is excluded, because the thing that would quietly rot here is not the
# count -- it is an exclusion nobody reads. ⚠️ Check 50's own docstring is on
# the list, by name.
PYTHONIOENCODING=utf-8 python "$HERE/check-pd-prefix-gone.py" || failed

section "52  表 T-007 / T-008 and the row ids the tests hold as values"
# ⛔ Green before the rename it guards, for the same reason as check 50.
# Two tests transcribe 表 T-008 into a fixture and a third reads the manuscript
# at run time and matches on the id, so a one-sided rename either reddens them
# or, worse, leaves `find` returning undefined. ⭐ Measured: putting one
# fixture's id to `CHN-9` turns it red and names both halves.
PYTHONIOENCODING=utf-8 python "$HERE/check-device-route-row-ids.py" || failed

section "53  the D- and R- prefixes, followed by a number, are gone"
# ⛔ In place since the CR that abolished both. ⭐ It prints its
# exclusions ON EVERY RUN, each with the reason: two trees, six files, the
# twenty-four LOCAL series a document numbers for itself, and eleven lines.
# ⛔ The local series are written out one by one rather than computed --
# "any document with three or more is exempt" would quietly cover the NEXT
# document that starts numbering `D-1`, which is what the ruling asked to stop.
# ⚠️ Its first run found 25 test FILE NAMES the inventory never saw, because
# the inventory scanned upper case only and the names are `d-102-...`.
PYTHONIOENCODING=utf-8 python "$HERE/check-dr-prefix-gone.py" || failed

section "54  docs/spec holds its reasons, not its history"
# ⛔ Green on arrival. It gates the two shapes that measured as unambiguous --
# 利用者の裁定 with a date, and a date followed by まで -- with no baseline and
# no exclusions.
PYTHONIOENCODING=utf-8 python "$HERE/check-spec-holds-no-history.py" || failed

section "55  src/ and tests/ comments hold to ruling 17 and JDG-62: ASCII, the allowed forms, the amount"
# src/ is held against comment-rules-baseline.txt, a ratchet: line 1 is the sum
# of the non-ASCII comment lines, the lines in no form the ruling allows, and
# the lines past the 10% allowance per file and for the tree. tests/ is held
# against comment-rules-tests-baseline.txt, per file (non-ASCII + form, with
# `// STEP:` allowed, 3 per test) and for the tree density; no 10% cap yet.
# Red when a number rises; lower the line in the commit that lowers it.
# `--list [tests]` names the files, `--file <path>` the lines.
# ⭐ 2026-11-24 (study 82, B2): the R3 kinds of the NDD review standard pass
# beside the old forms while B6 renames the heads -- Why: / Spec: / Summary:
# / Temporary: (with Until:) / Unimplemented: OPQ-n / Provisional: OPQ-n
# (the OPQ row must exist in docs/spec) / Section: / Consistency: / Trap: /
# Step:. `--new-only` prints what the old forms still leave (on 3027a1eff:
# src 4985 lines in 179 files, tests 34614 lines in 750 files); it gates
# nothing.
# The self-test runs first: it breaks a test file held in memory on purpose
# and is red unless every break goes red and the clean file stays green.
# MEASURED 2026-11-24: 6 breaks -- one Japanese line, a 4th STEP, a STEP
# outside a test, a Temporary with no Until:, a Provisional naming a missing
# OPQ, a two-sentence Summary with no Temporary -- each go red.
PYTHONIOENCODING=utf-8 python "$HERE/check-comment-rules.py" --self-test || failed
PYTHONIOENCODING=utf-8 python "$HERE/check-comment-rules.py" || failed

echo ""
section "56  the grab-area requirements and their tables name each other, both ways"
# ⛔ Green on arrival, with no baseline: MEASURED 2026-09-21 on 0163153c, 13
# tables defined inside the ten requirements the clause names, 0 of them
# parentless. ⭐ Both lists are READ -- the permitted parents from the clause
# line, the tables from the headings inside those requirements' blocks -- so
# the day FR-109 gains a table it is checked with no edit to the script.
# ⭐ MEASURED by breaking it: removing 「前後は表 T-020 に従うこと。」, T-020's
# only naming, reports 1; removing FR-106's 「表 T-269」 (the break CR-430 §8
# lists) reports 0, because FR-104's table header still names it -- the naming
# count falls 2 → 1 and the table still has a parent.
# ⭐ REVERSE (CR-441), MEASURED 2026-09-22: 10 requirements x 9 tables read
# from the second clause line, 0 naming none; FR-044 names exactly one
# (表 T-270, its 「PE-13」 pointer). Breaking it: deleting that sentence reports
# FR-044; deleting every naming but the clauses from FR-104 reports FR-104.
PYTHONIOENCODING=utf-8 python "$HERE/check-grab-table-parents.py" || failed

echo ""
section "57  a decision table covers its conditions and never overlaps"
# ⛔ Green on arrival, with no baseline: MEASURED 2026-09-21, 表 T-272 4/4
# combinations, 表 T-273 12/12, 表 T-270 42/42 cells over 14 rows, 0 gaps and
# 0 overlaps. ⭐ MEASURED by breaking it: deleting `LP-3` reports 1 gap,
# widening `LP-5`'s マーカー to 「（問わない）」 reports 2 overlaps, putting
# `RF-3`'s 実績を表示 to 「する」 reports 2 gaps and 2 overlaps, and naming a
# shape the declared domain does not hold reports the stale domain first.
PYTHONIOENCODING=utf-8 python "$HERE/check-decision-tables.py" || failed

echo ""
section "58  the CR-430 sweep: 256 turns, and nothing hidden answers"
# ⛔ RUN WITH PLAYWRIGHT, NOT VITEST. CR-430 §8 asked for `vitest run`, but
# tests/system/ is Playwright's place (table T-218) and the case imports
# `@playwright/test`; MEASURED 2026-09-21, `npx --no-install vitest run` on it
# prints "No test files found" and exits 1, because vitest.config.ts includes
# only tests/contract, tests/integration and tests/unit.
# ⚠️ THE ONLY CHECK HERE THAT STARTS A DEV SERVER. 6-7s wall on a warm tree,
# and the server is gone when it returns.
# ⭐ MEASURED by breaking it: deleting row `GA-18` from 表 T-266 turns 2 of the
# 6 cases red (「marker answered nowhere」) -- the sweep reads the table at run
# time. ⚠️ CR-430 §8's own break ④ (表 GA のマーカーの値を 0 にする) cannot go
# red: `S-284` IS ALREADY 0px, and putting it to 40px left all 6 green too.
npx --no-install playwright test \
    tests/system/cr-430-labels-and-hidden-things-sweep.test.ts \
    --reporter=line || failed

echo ""
section "59  every cross-component edge of src/ is in the component figure"
# ⛔ Green on arrival, with no baseline: MEASURED 2026-09-21, 127 cross-component
# edges over 193 import sites, read from 302 of 302 import specifiers, 0 of them
# undeclared -- the 52 the code had grown past the figure were written into
# components.json in the same change, and the figures rebuilt.
# ⭐ It reads the edges with check 19's own reader, so the two can never
# disagree about what an import is; and it holds ONE direction only, because
# CR-378 決定 7 keeps 「図 ⊆ コード」 out of the gate. The 11 declared edges no
# import makes are printed, never gated.
# ⭐ MEASURED by breaking it: adding `import type { Selection }` from
# entity/document-model/selection to src/use-case/undo-edit/undo-edit.ts -- an
# edge table T-061 permits and components.json does not declare -- reports
# exactly 1, while check 19 stays green on the same tree.
PYTHONIOENCODING=utf-8 python "$HERE/check-component-edges.py" || failed

echo ""
section "60  no function of src/ is bigger than the baseline already holds"
# ⛔ The clause is JDG-54, not a line of the specification: the upper limit is
# deliberately not decided before stage 8, so this is a RATCHET -- a function
# already over the band may stay over it, but it may not GROW, and a new one
# may not cross the band unheld. MEASURED 2026-09-21 on c71de89b: 1969
# function(s) in src/**/*.ts, excess-lines=8412 excess-branches=952, 78 held
# over the band.
# ⛔ The first check here that calls `node` (function-size.mjs, rolldown's
# parseAst). `npm run test` already needs node, so this adds no new premise.
# ⭐ MEASURED by breaking it: adding 6 lines and 1 branch to the held
# screenFrameFromRegions reports 2 (the totals rise, and that function's own
# HELD line rises); adding a brand-new 59-line function the baseline does not
# hold reports 2 (the totals rise, and the new function is banded and unheld);
# and SHRINKING that same held function out of the band -- its parameter list
# collapsed onto one line, 55 lines -> 50 -- reports 1, a stale HELD line,
# although the totals FELL (8412 -> 8407). ⚠️ That last one is the case that
# surprises people, and it is deliberate: a HELD line is a claim about one
# named function, so paying the debt means deleting its line in the same
# commit. Without the totals, a rename could fatten a function and pass;
# without the HELD lines, one function could grow by exactly as much as
# another shrank and the totals would not move.
PYTHONIOENCODING=utf-8 python "$HERE/check-function-size.py" || failed

echo ""
section "61  the inner three layers hold no module-scope mutable state"
# ⛔ The clause is SF-7 of 表 T-249 (docs/spec/05-07-design.md:915):
# 「内側の 3 層のモジュールスコープに可変状態を置かない」, with 5.3's prose behind
# it. MEASURED 2026-09-21 on c71de89b: 121 column-0 candidate(s) in 60 file(s)
# of src/entity, src/use-case and src/adapter, 2 flagged after the same-file
# mutation filter -- exactly the two DFC-583 records, both held.
# ⚠️ Lexical, not AST: mutation through an alias, and mutation from another
# file, are invisible to it. Its COVERAGE line prints that on every run.
# ⭐ MEASURED by breaking it: `let syntheticUndoCounter = 0` at column 0 of
# src/use-case/undo-edit/undo-edit.ts reports 1, and
# `const SYNTHETIC_SEEN = new Set<string>()` with one `.add(` in
# src/entity/document-model/screen-state/screen-state.ts reports 1 -- the
# const is flagged only because the same file mutates it, which is what lets
# a ReadonlyMap nobody writes stay green. Without this gate a third module
# state could be added in silence while DFC-583's two wait on CR-379.
PYTHONIOENCODING=utf-8 python "$HERE/check-module-state.py" || failed

echo ""
section "62  an in-flight change request's identifier reservation still holds"
# ⛔ The rule is docs/development-rules/02-changing-the-spec.md section 2.5:
# an identifier a change request says it will CREATE must be free when the
# change request is APPLIED, not merely when it was drafted, and the count or
# maximum cited as the evidence must be re-measured immediately before.
# ⚠️ MEASURED 2026-09-21, the failure it exists for: two sessions drafted a
# change request at the same moment, both read the tree, both concluded the
# largest table number was T-274, and both proposed T-275. One landed.
# ⛔ SCOPED TO WHAT IS IN FLIGHT -- git status's untracked and modified, the
# same reader tools/precheck.py uses. A LANDED change request must not be
# faulted: its identifiers are in the tree because it landed. MEASURED with
# `--all` (the scoping off) on 332 change requests: 66 fault(s) in 22 of
# them, every one a claim that was true on the day it was written. That is
# the number the scoping is buying.
# ⛔ IT NEVER READS section 5's 数の予測 (`rows=` / `tables=` / `uids=`).
# Those are frozen history -- rule 02 section 2 holds them against the
# measurement of their OWN round -- and a check that compared them with today
# would fault the whole folder.
# ⚠️ So on a clean tree it passes having read nothing, the shape of check 41.
# ⭐ MEASURED by breaking it: a throwaway in-flight change request claiming
# 「木が使う表の最大は `T-274`」 and 「`T-275` は空いている」 reports 2; one
# claiming 「接頭辞 `GP` は空いている」 beside 「登録簿 158 件」 reports 2 (the
# name and the count are separate claims); and one naming only `T-276`,
# `FR-112` and the prefix `UD` with the registry at 159 reads 5 claims and is
# green.
PYTHONIOENCODING=utf-8 python "$HERE/check-identifier-reservation.py" || failed

echo ""
section "63  the SM- / EV- / TN- prefixes, followed by a number, are gone"
# ⛔ JDG-286 (2026-09-21): the state-machine manuscript names its machines,
# states, events and transitions instead of numbering them. The same form as
# check 51: the exclusions -- the change requests whose appendices ARE the
# history of the numbered rows -- are named one at a time and printed.
# ⭐ MEASURED by breaking it: a see line naming the old number of the first
# palette transition, put back into screen-values.ts, reports 1.
PYTHONIOENCODING=utf-8 python "$HERE/check-sm-ev-tn-prefix-gone.py" "$REPO" || failed

echo ""
section "64  a function tagged pure / semi-pure-immutable does what its tag says"
# ⛔ CR-573 section 5 (JDG-635 / JDG-636): table UO's row UO-1 excuses a pure
# function from a unit test, so the tag has to be true. MEASURED 2026-09-26 on
# the CR-573 working tree: 1392 tagged functions, 1 lies -- builtMerge
# (src/use-case/import-document/import-document.ts) calls its own nested
# non-pure nextUid. The first run's count seeded the baseline.
# ⭐ MEASURED by breaking it on a scratch copy (--root): `void Date.now();
# void window.innerWidth; void globalThis.document` in the pure
# clampedSettings, a call to the non-pure applyDocumentChange from the pure
# isUndoable, and `void (async () => { await 0 })()` in the pure
# columnsOutsideHistory each reported, 1 -> 4.
PYTHONIOENCODING=utf-8 python "$HERE/check-purity-honesty.py" || failed

echo ""
section "65  an exported function no omission row covers has a unit test"
# ⛔ CR-573 section 5: table UO of rule 04 falls towards writing, and this is
# the count of what falls through it. MEASURED 2026-09-26 on the CR-573
# working tree: 496 exported functions, 39 with no row and no tests/unit
# import, all under src/framework; UO-4 unmeasured (no coverage file).
# ⭐ MEASURED by breaking it on a scratch copy: deleting the writeClipboard
# import from tests/unit/uf-45-46.test.ts and putting `@external-contract` on
# the untested pure `serial` reported 39 -> 41; a coverage file taking every
# branch of writeClipboard took it back to 40.
PYTHONIOENCODING=utf-8 python "$HERE/check-unit-test-or-omission.py" || failed

echo ""
section "66  the performance gate still gates, and per-frame landings wait to be measured"
# ⛔ CR-573 sections 5 and 6, JDG-605 / JDG-643: the gate is one line of
# playwright.config.ts and could be deleted or bypassed in silence. Held at 0.
# ⭐ MEASURED by breaking it: dropping nfr-002 from PERFORMANCE_GATES reports
# 1; `testIgnore: []` reports 1; `--since 0cddb2ac^` (before the rule began)
# reports the 8 landings of CR-565 / CR-568 / CR-570 that touched per-frame
# paths, and one CR-568 row in perf-pending.md takes that to 5.
PYTHONIOENCODING=utf-8 python "$HERE/check-perf-gate.py" || failed

echo ""
section "67  the files that collided on every merge still go to their merge driver"
# The drivers are tools/merge_driver.py; .gitattributes routes paths to them
# by name, and a renamed path or a misspelt driver falls back to the plain
# text merge IN SILENCE. MEASURED by breaking it: `merge=grs-ledgr` on
# defects.md reports 2; renaming the tbl-row-id-prefixes.md line reports 2.
PYTHONIOENCODING=utf-8 python "$REPO/tools/merge_driver.py" --check || failed

echo ""
section "68  no tracked file holds a provisional id (PREFIX-9NNNN)"
# The convention of tools/renumber_ids.py: a new id is drafted as its prefix
# and a five-digit number starting with 9, and `compact` renumbers it before
# the commit. MEASURED by breaking it: one `DFC-9NNNN` row in an added ledger
# file reports 1.
PYTHONIOENCODING=utf-8 python "$REPO/tools/renumber_ids.py" --check || failed

echo ""
section "69  a hand-written value set in src/ does not restate a generated set"
# CR-581. The
# survey of 2026-09-26 (docs/review/duplicate-survey-2026-09-26.md, method H)
# found hand sets that restate a generated roster and drift in silence.
# MEASURED 2026-09-26 on 0ad572f6: 181 module-level hand sets against 869
# generated sets, 35 at J >= 0.7 -- 19 held (14 restatements, 5
# coincidental), 16 exempt mechanically (14 Record / mapped types, 2 typed
# constructions). MEASURED by breaking it on a scratch copy: a planted
# LINE_WEIGHTS = ['thin', 'medium', 'thick'] reported new 1; moving
# NotificationReason to another file stayed green; deriving ShapeKind while its
# record stayed reported the paid debt.
PYTHONIOENCODING=utf-8 python "$HERE/check-literal-restatement.py" --self-test || failed
PYTHONIOENCODING=utf-8 python "$HERE/check-literal-restatement.py" || failed

echo ""
section "70  the registry of copy comments in src/ does not grow"
# CR-581. The registry may only shrink without the
# user's OK: a new copy is published through its public entry and imported.
# MEASURED 2026-09-26 on 0ad572f6: 50 claims held (36 copy, 2 hand copies of
# a spec table, 12 couplings), 5 of them naming a twin that moved or is gone.
# MEASURED by breaking it on a scratch copy of src/: a new "a copy of
# rectHoldsPoint in screen-regions.ts" reported new 1; deleting a held
# comment reported the paid debt; moving frame-loop.ts with its lines
# shifted stayed green. It loads check 55's lexer from check-comment-rules.py.
PYTHONIOENCODING=utf-8 python "$HERE/check-twin-comments.py" --self-test || failed
PYTHONIOENCODING=utf-8 python "$HERE/check-twin-comments.py" || failed

echo ""
section "71  the test inventory is what the tests and the specification give"
# ⭐ A gen:check target like those of check 27, kept in its own section so the
# count there stays eighteen. Any edit to a test file, known-red.txt or a spec
# row a test names makes it stale: run `npm run gen:tests` and commit the file.
PYTHONIOENCODING=utf-8 python tools/generate_test_inventory.py --check || failed

echo ""
section "72  the handoff holds state; last round's lessons went down into the rules"
# ⛔ Rule 05 section 1. MEASURED 2026-09-26 on 0ad572f6: 15 -- 8 lesson lines
# outside the newest section and 7 headings of lessons "not yet lowered",
# the oldest from 2026-09-14. The P1 chip of the process-first round lowered
# them into docs/development-rules/ and cut the handoff from 1,088 lines to
# about 150. ⭐ --self-test keeps an old lesson and a waiting heading in an
# in-memory handoff and is red unless it reports both.
PYTHONIOENCODING=utf-8 python "$HERE/check-handoff-holds-state.py" --self-test || failed
PYTHONIOENCODING=utf-8 python "$HERE/check-handoff-holds-state.py" || failed

echo ""
section "73  a rule names only files, npm scripts and checks that exist"
# ⛔ The rules' README section 2: a rule that points at nothing teaches the
# reader to stop reading the rules. MEASURED 2026-09-26 on 0ad572f6: 5 names
# in 3 files -- check 26 cited for the job of check 0 (README, 07), rule 03's
# `review-standards.md`, and 07's `development-mode.md` of the framework it
# was imported from. ⭐ --self-test feeds a rule with a dead path, a dead npm
# script and a dead check number and is red unless it reports all three.
PYTHONIOENCODING=utf-8 python "$HERE/check-rules-name-real-things.py" --self-test || failed
PYTHONIOENCODING=utf-8 python "$HERE/check-rules-name-real-things.py" || failed

echo ""
section "74  no tracked text file holds a git conflict marker"
# JDG-778 (2026-10-01), DFC-1461: the b3 merge committed rulings.md with a
# diff3 conflict hunk still inside it (fixed by hand in dfa36886) and no
# check had caught it. Scans every `git ls-files` text file except
# docs/reference/ and binaries for `<<<<<<< `, `>>>>>>> `, `||||||| ` and a
# bare `=======` held ONLY inside an open `<<<<<<<` .. `>>>>>>>` span, so an
# ordinary Markdown setext heading underline is never a false hit.
# --self-test checks a merge hunk (3 hits), a diff3 hunk (4 hits) and a
# clean setext heading (0 hits) against the in-memory scanner.
PYTHONIOENCODING=utf-8 python "$HERE/check-conflict-markers.py" --self-test || failed
PYTHONIOENCODING=utf-8 python "$HERE/check-conflict-markers.py" || failed

echo ""
section "75  the schedule-to-grs-json guide still yields a document the schema accepts"
# DFC-1790 (2026-10-03): grs-skeleton.json lacked the required
# Project.sourceFormat and TaskGroup.editPermission, and both prompts told the AI
# to write TaskVisual.lineWeight, which strokeWidthPx replaced -- MEASURED on
# 633db463: 32 problems (2 in the skeleton, 15 in each prompt). The guide is
# hand-written for app users who only download files, so no generator and no
# gen:check stands behind it. It does NOT read what the prose says about
# values (color forms, ranges), nor whether ja and en agree; the in-app
# prompt is gen:check's. --self-test feeds a skeleton without
# scheduleData.scheduleDataTimeZone and a prompt naming the alpha key
# lineWeight and omitting grs, and is red unless all three are reported and a
# clean pair reports none. (CR-851: the guide is on the beta shape.)
PYTHONIOENCODING=utf-8 python "$HERE/check-guide-grs-json.py" --self-test || failed
PYTHONIOENCODING=utf-8 python "$HERE/check-guide-grs-json.py" || failed

section "76  the GRS JSON version is an instant, its ledger obeys S-541, its address resolves"
# CR-699 (JDG-1677, JDG-1678, JDG-1693, DFC-2230). FR-073 makes the format
# version an RFC 3339 UTC instant and keeps the change ledger empty until the
# user declares official use (S-541); after that, a version bump without a
# ledger row is the defect this check exists for. S-540 is written into every
# document and the schema's $id, so an address that does not resolve
# (DFC-2230 MEASURED a 404 for the old $id on 2026-10-08) misleads every
# reader -- the check maps it onto docs/ the way the Pages workflow does,
# offline. --self-test feeds a version without seconds, a row before
# declaration, a missing row after it and an address outside docs/.
PYTHONIOENCODING=utf-8 python "$HERE/check-grs-json-ledger.py" --self-test || failed
PYTHONIOENCODING=utf-8 python "$HERE/check-grs-json-ledger.py" || failed

echo ""
section "77  a word spelled in code points is a word docs/spec holds"
# CR-726 (2026-10-10) renamed on-screen words, and
# tests/system/rows-fixed-with-nothing-holding-them.test.ts kept the old
# ones as String.fromCharCode(...) constants: check 42 reads comments only,
# so GT-2 went red with 0 cases before anything else did (fixed in
# c098de36). MEASURED 2026-10-11 on 70af1cb2: 113 spellings in 41 files,
# 6 not in docs/spec, all encoding or data samples, all exempted; the
# parent of c098de36 gives 2 findings, the two old words. Baseline 0.
# --self-test feeds a broken source (a fromCharCode call, an escape run and
# a spread array the in-memory spec lacks) and a clean one, and is red
# unless it reports exactly the three and none.
PYTHONIOENCODING=utf-8 python "$HERE/check-code-point-words.py" --self-test || failed
PYTHONIOENCODING=utf-8 python "$HERE/check-code-point-words.py" || failed

echo ""
section "78  every ledger row reads by its id, and a merge lost no row"
# JDG-2122 (2026-10-15). 2026-10-08: ten defects.md rows written as
# `|  DFC-n |` dropped out of every reader while this suite stayed green;
# only a hand count of both sides' ids found them. MEASURED 2026-10-15 on
# 81d363bd: 2975 rows in the four ledgers, 0 malformed, 0 duplicated; the
# last 150 merges of origin/refactor lose 0 ids; planting the ten-row
# incident reports lost 10. Baseline 0. --self-test feeds three malformed
# head cells and a duplicate and expects exactly those.
PYTHONIOENCODING=utf-8 python "$HERE/check-ledger-row-form.py" --self-test || failed
PYTHONIOENCODING=utf-8 python "$HERE/check-ledger-row-form.py" || failed

echo ""
section "79  the project plan is two files that change together, and no task is a bare id"
# JDG-2123 (2026-10-15): the user's form for the plan -- GRS JSON plus a
# short .md, both overwritten each round, task names like
# `CR-758(依存線とマーカーの干渉解消)の実装`. Green while neither file exists
# (the plan is written after CR-751). Break-tested on a scratch repository:
# one file alone, one file dirty, one file committed alone and a bare id
# each go red. Baseline 0.
PYTHONIOENCODING=utf-8 python "$HERE/check-project-plan.py" --self-test || failed
PYTHONIOENCODING=utf-8 python "$HERE/check-project-plan.py" || failed

echo ""
section "80  a ruling a change request is ordered to apply is cited by it"
# JDG-2124 (2026-10-15). Check 43 reads the FORM of the state cell only.
# MEASURED 2026-10-15 on 81d363bd: 9 rows read `指示 —— CR-n が当てる`, 1 waits
# for its CR file, and JDG-1492 was uncited by CR-676, which had landed on
# 2026-10-04. Baseline 0. --self-test feeds a cited, an uncited and a
# file-less row and expects the uncited one only.
PYTHONIOENCODING=utf-8 python "$HERE/check-drafted-ruling-cited.py" --self-test || failed
PYTHONIOENCODING=utf-8 python "$HERE/check-drafted-ruling-cited.py" || failed

echo ""
section "81  the specification never rests its authority on a name only src/ has"
# JDG-2071 / JDG-2127 (2026-10-15): the specification is the truth and the
# code follows it. MEASURED 2026-10-15 on 81d363bd: the lister found 8, five
# of them names inside a specification table (表 T-328 の `…` の行) -- now
# skipped -- and three lines that DEFINE the name, exempted with a reason in
# spec-rests-on-src-exempt.txt. Planting 「`copyDragWrite` の注が自ら定めて
# いる」 in 05-07-design.md gives 1. Baseline 0. --self-test feeds one
# deferral, one table cell and one exempted line, plus a stale exemption.
PYTHONIOENCODING=utf-8 python "$HERE/check-spec-rests-on-src.py" --self-test || failed
PYTHONIOENCODING=utf-8 python "$HERE/check-spec-rests-on-src.py" || failed

echo ""
section "82  the test route of rule 04 section 7 is the route the tool walks"
# JDG-2419 (2026-10-17): the user asked for a procedure and a tool, not a
# memory note, for choosing which costly test a merged range needs and in
# which order -- after the coordinator had a 13-row checklist pressed by
# hand, then by an agent reading screenshots. MEASURED 2026-10-17 on
# 9171429f plus this change: 7 routes and 4 steps agree; dropping
# `tools/gate/**` from the rule's config row, renaming the PROBE step,
# flipping the PERF word of other-src and swapping two route rows each
# report 1. Baseline 0. --self-test runs eleven planted ranges (a frame path
# goes PERF first, a screen flow e2e first, ledgers only run nothing, ...)
# and a planted rule section with two drifts.
PYTHONIOENCODING=utf-8 python "$REPO/tools/test_route.py" --self-test || failed
PYTHONIOENCODING=utf-8 python "$REPO/tools/test_route.py" --check-rule || failed

echo ""
section "83  every reference between the _source JSON files resolves"
# JDG-2692 (2026-10-17): the user keeps the GRS JSON keys, screen words, API
# and command names in docs/spec/_source and asked for a machine check that
# the files there agree. MEASURED 2026-10-17 on d4eb2573 plus the stage-0
# fixes the review of 585b29cc asked for: 7,766 references from 15
# manuscripts and 11 schemas, 5 exempted with a reason, 3 retired ids cited
# (printed, not red). The review's break tests B, C, D, E, F and J (a
# dangling id in state-machines `rows`, a dangling `manner`, a dangling PA
# `tag`, CM-26's column on a Task, a name where `column` wants an id,
# `valuesOf` naming a PR row) were green and now give 1 each. Baseline 0.
# The edge list the relation figure
# (fig-source-relations) is drawn from is held against the same references.
PYTHONIOENCODING=utf-8 python "$HERE/check-source-references.py" --self-test || failed
PYTHONIOENCODING=utf-8 python "$HERE/check-source-references.py" || failed
PYTHONIOENCODING=utf-8 python "$REPO/docs/spec/_source/source_relations.py" --check || failed

echo ""
section "84  a name in the _source JSON files matches what it points at"
# JDG-2692 / JDG-2691 (2026-10-17). MEASURED 2026-10-17 on d4eb2573 plus the
# stage-0 fixes: 368 pairs (a list-valued `column` makes one pair per
# column), 47 differ, all covered by the 44 reasoned lines of
# source-names-allow.txt. Renaming CM-87's value gives 1; deleting K-77's
# line gives 1; a dangling or non-id column gives 1 (it raised IndexError).
# Baseline 0. ⚠️ A rename that lands leaves its allow-list line stale, and
# that is red too: delete the line in the same change.
PYTHONIOENCODING=utf-8 python "$HERE/check-source-names.py" --self-test || failed
PYTHONIOENCODING=utf-8 python "$HERE/check-source-names.py" || failed

echo ""
section "85  a published artifact's version moves with its inputs"
# CR-820 (2026-10-20). A Pages build from a docs-only merge re-stamped
# gr-scheduler-relay.mcpb because its version was the HEAD commit's time; the version
# now lives in tools/artifact-versions.json. MEASURED 2026-10-20 on 922d57a8b:
# both artifacts green; a src edit with no bump goes red. Baseline 0.
node "$REPO/tools/artifact_versions.mjs" check || failed

echo ""
section "86  the version rule is stated in one place and the release versions agree"
# CR-822 (2026-10-20, JDG-2980): the version rule lives only in
# docs/development-rules/10-versions.md. MEASURED 2026-10-20, the first run on
# bbdfeec2f with the table added: 13 rule statements in 5 files, 10 files
# without a pointer, 5 release versions off; 0 after CR-822. Baseline 0.
node "$REPO/tools/check_versions.mjs" --self-test || failed
node "$REPO/tools/check_versions.mjs" || failed

echo ""
section "87  no new retired session words in the living documents"
# JDG-3042 (2026-10-22): one set of names for parent and child sessions; three
# old words retired. MEASURED 2026-10-22 on 5dd50095c, the first run: 490
# words in 17 files, all in the baseline; replacing them is a separate wave.
PYTHONIOENCODING=utf-8 python "$HERE/check-old-session-words.py" --self-test || failed
PYTHONIOENCODING=utf-8 python "$HERE/check-old-session-words.py" || failed

echo ""
section "88  the handoff note holds its sections and the handover guard works"
# JDG-3040 (2026-10-22). The registry part of check-handoff is local state and
# is not gated here. MEASURED 2026-12-28 on 9dec5f2fa: handoff green; scenario 31 of 31.
PYTHONIOENCODING=utf-8 python "$REPO/tools/handover_guard/guard.py" check-handoff --no-registry || failed
PYTHONIOENCODING=utf-8 python "$REPO/tools/handover_guard/self_test.py" || failed

echo ""
section "90  a data element of the generated schemas takes one kind of value and no null"
# OKPN (R2) and Null Trap (R3) of 07-review-standards.md (JDG-3221..3230). MEASURED
# 2026-10-24 on 8d162d7c7: 195 findings, all on the baseline -- packed 16,
# mixed 16 (the colour elements), spaced 2 (the DST time-zone keys), null 161.
# Before the {n,m} quantifiers were struck, 36 date-time patterns read as
# packed because of the comma in \d{4,}; the self-test now carries one.
PYTHONIOENCODING=utf-8 python "$HERE/check-data-element-kinds.py" --self-test || failed
PYTHONIOENCODING=utf-8 python "$HERE/check-data-element-kinds.py" || failed

echo ""
section "91  no new reference to a retired rule-07 item number"
# Rule 07 names an item by chapter and perspective since 2026-10-24 (JDG-3251).
# MEASURED 2026-10-24 on efed5c9a3, the first run: 2788 references in 625 files
# (docs/spec 46 in 10, change-request 2192 in 508), all on the baseline.
PYTHONIOENCODING=utf-8 python "$HERE/check-old-review-numbers.py" --self-test || failed
PYTHONIOENCODING=utf-8 python "$HERE/check-old-review-numbers.py" || failed

echo ""
section "92  rule 07 holds the perspectives of its master in gr-sw-maker"
# Reads the copy beside the script, never the other repository (JDG-3252).
# MEASURED 2026-10-24: 40 chapter headings and 70 checklist pairs, no difference.
PYTHONIOENCODING=utf-8 python "$HERE/check-review-standards-master.py" --self-test || failed
PYTHONIOENCODING=utf-8 python "$HERE/check-review-standards-master.py" || failed

echo ""
section "93  the lockfile pins package.json, and no installed package ships"
# R8 "dependencies and OSS" of 07, the part checks 27 and 86 do not hold
# (JDG-3253). MEASURED 2026-10-24: 119 locked packages, all build-only; 1132
# import specifiers in 185 src files, none a package. Known vulnerabilities
# are not looked at here -- npm audit needs the network, so rule 10 (2.1,
# step 2a) runs it by hand before each publish (BGQA87 question 5).
PYTHONIOENCODING=utf-8 python "$HERE/check-dependencies-and-oss.py" --self-test || failed
PYTHONIOENCODING=utf-8 python "$HERE/check-dependencies-and-oss.py" || failed

echo ""
section "94  the two retired purity values stay out of the living tree"
# CR-859 renamed them to semi-pure-immutable / semi-pure-mutable with the
# readers in the same change (BGQA3 question 23, JDG-3591). MEASURED
# 2026-11-08 on the CR-859 working tree: 0 sites; before the rename the
# same pattern found 758 lines in 163 files of the scanned area.
# MEASURED by breaking it: one old tag put back into a src file reports 1.
PYTHONIOENCODING=utf-8 python "$HERE/check-retired-purity-values.py" "$REPO" || failed

echo ""
section "95  every test record keeps its shape, with no absolute path and no account name"
# JDG-3827: each GT-2 commits one summary (the sha, and per test file the
# passed / failed / skipped counts) to docs/development-records/test-records/;
# run-gate.mjs writes it through tools/gate/test-record.mjs, and the full tool
# reports stay in the gitignored scratch/test-reports/. The repository is
# public, so a record holding a drive letter, a home folder or this machine's
# account name goes red. The self-test runs first, so a check that can no
# longer go red goes red itself.
# MEASURED by breaking it (--self-test, 2026-11-24): an absolute path in a
# row, the account name in a row, and a file name that disagrees with the
# title each report red; the clean record is green.
node tools/gate/test-record.mjs --self-test >/dev/null || { echo "FAIL the self-test of test-record.mjs"; failed; }
node tools/gate/test-record.mjs --check || failed
# The same gate keeps a load log beside its reports (DFC-3863): load-recorder.mjs computes each
# 30 s line, flags OneDrive.exe appearing midway and picks the lines around a red. Its self-test
# (15 planted cases, no Windows counter read) runs here so the record and its load log stay true.
node tools/gate/load-recorder.mjs --self-test >/dev/null || { echo "FAIL the self-test of load-recorder.mjs"; failed; }

echo ""
section "96  every function of src/ carries exactly one @purity tag of the four values"
# R7 of the review standard: tag coverage of product code is 100%. Check 64
# reads what a tag claims and check 94 the retired values; this one counts
# the functions with no tag. A RATCHET of four terms (untagged-named,
# untagged-anonymous, bad-value, two-tags) in purity-coverage-baseline.txt.
# MEASURED 2026-11-24 on e90fc8c65: 86 named block-bodied functions untagged
# in 31 files (study 82 counted the same 86), and 220 block-bodied anonymous
# callbacks, held apart until team T answers T7 (whether R7's "anonymous
# functions" exempts them). MEASURED by breaking it (--self-test): a bare
# named function, a bare block-bodied callback, the value n/a and two tags on
# one function each report 1 in their own term; a generated function reports 0.
node "$HERE/check-purity-coverage.mjs" --self-test >/dev/null || { echo "FAIL the self-test of check-purity-coverage.mjs"; failed; }
node "$HERE/check-purity-coverage.mjs" || failed

echo ""
section "97  the traceability gap counts of R1b do not grow"
# R1b of the review standard asks four gap counts to be 0: a chain node with
# no parent, an item above the requirements with no child, a leaf requirement
# with no implementation or no test, and a node below the requirements with
# no implementation or no test. Read over the StrictDoc export of sections
# 1-4 (GOAL / USE_CASE / FUNC_REQ / NON_FUNC_REQ / SW_SPEC) and the rows of
# any docs/spec table with a traces column; src/ builds an ID by a see or
# Spec: comment, tests/ tests it by naming it anywhere. A RATCHET in
# trace-gaps-baseline.txt. MEASURED 2026-11-24 on 9994f6d0c: 0, 0, 29, 8 --
# the 29 and 8 fall as stage B8 links the implementation tables. Since stage
# B13 (2026-11-28) it reads the verification method list (a table with a
# verification method and a verifier column; leaf requirements only), the
# MAY/SHOULD requirements the 1.10 Limitations section names, and leaves the
# retired rows out. MEASURED by breaking it (--self-test): a requirement
# whose parent is missing, a goal with no child, an unbuilt leaf and an
# unbuilt implementation specification each land in their term.
PYTHONIOENCODING=utf-8 python "$HERE/check-trace-gaps.py" --self-test >/dev/null || { echo "FAIL the self-test of check-trace-gaps.py"; failed; }
PYTHONIOENCODING=utf-8 python "$HERE/check-trace-gaps.py" || failed

echo ""
section "98  src/ looks a screen word up by its row ID, never by a glossary key or by the word"
# Rule 03 section 1 (JDG-3836, JDG-3837): renaming a screen word is a data
# change only. Hand-written src/ may not read glossary.json (its key changes
# on every rename), and may not spell a label of display-words.json as a
# string literal, nor spell a key name that changes with the primary modifier
# (IMPS-2423: Ctrl, Cmd, Alt, Option) anywhere in one -- that count is zero,
# with no baseline line. A bare literal equal to a glossary key is not counted: 1563
# of them in src/ are field names and identifiers. Labels shaped like an
# identifier (the settings rows) or holding no letter (+) are not words.
# Literals an outside standard or platform names (MSPDI elements, DOM key
# names) are exempt BY NAME in screen-words-in-code-exempt.txt, printed on
# every run; an exemption matching nothing is red. MEASURED 2026-11-25:
# glossary-lookup 0, word-literal 7 ("Resource List" x5, "Command Palette"
# x2), held as a ratchet in screen-words-in-code-baseline.txt. MEASURED by
# breaking it (--self-test): an English label, a Japanese label written as an
# escape, a glossary import with an index, and a key name in a sentence, in a
# template or touching Japanese each go red; a key name mark, an
# identifier-shaped label, "+" and a generated region stay green.
node "$HERE/check-screen-words-in-code.mjs" --self-test >/dev/null || { echo "FAIL the self-test of check-screen-words-in-code.mjs"; failed; }
node "$HERE/check-screen-words-in-code.mjs" || failed

echo ""
section "99  the part files of a split document join back into that document"
# Plan B9 split 01-04-requirements.md and 05-07-design.md into part files;
# docs/spec/_source/spec-files.json names the parts and where each is cut.
# Every reader asks for a whole document by its old name and gets the part
# bodies joined (tools/spec_files.py), so a part whose StrictDoc header,
# repeated headings or marker line was edited by hand, or a part that went
# missing, would hand every check above a document that is not the one the
# manifest implies. MEASURED 2026-11-27: 2 documents, 21 part files, 0
# problems. MEASURED by breaking it, in a scratch copy: a part's UID line
# changed, and a part file removed, each go red naming the file.
PYTHONIOENCODING=utf-8 python tools/spec_files.py --check || failed

echo ""
section "100 no hand-written src file grows past 1,000 lines"
# JDG-695 (owner, 2026-09-26): a hand-written src file over 1,000 lines MUST
# be split, and a check stops any file from crossing 1,000 again. CR-578 took
# frame-loop.ts from 4,495 hand lines to 769; the 18 files still over the
# limit are held at their count in file-size-baseline.txt (a ratchet like
# checks 60 and 96: growth or a new crossing is red, a shrink asks for the
# line to be lowered). Generated regions are left out. MEASURED 2026-12-03:
# 219 tracked src files, 18 over the limit.
PYTHONIOENCODING=utf-8 python .claude/skills/spec-graph-check/check-file-size.py --self-test || failed
PYTHONIOENCODING=utf-8 python .claude/skills/spec-graph-check/check-file-size.py || failed

echo ""
section "101 each inline script and style of a shipped page matches its Content-Security-Policy hash"
# GT-2 #48: a letter changed in docs/about/index.html's language table left the
# script's sha256 out of the policy, the browser blocked the script, and
# ?lang=en stayed Japanese. Reads the tracked docs/ and dist/ pages with a
# policy meta tag; names the page, the element, its line and the right hash.
# After editing a page's script or style, `check-csp-hashes.py --fix` re-hashes.
# MEASURED 2026-12-06: 4 pages with a policy, 0 problems. MEASURED by breaking
# it: one space added inside docs/about/index.html's first <script> went red
# naming the page, line 10 and the new hash; --fix returned it to green.
PYTHONIOENCODING=utf-8 python .claude/skills/spec-graph-check/check-csp-hashes.py --self-test || failed
PYTHONIOENCODING=utf-8 python .claude/skills/spec-graph-check/check-csp-hashes.py || failed

echo ""
section "102 an owner GQA with an open question carries its BGQA<N> ID on line 1"
# Owner 2026-12-12: a GQA sent without its ID cannot be named in the reply
# (BGQA<N>U). While a question other than the free notes stays open, line 1
# must read BGQA<N>, N equal to the number in goodrelax-qa-b<N>-*.md; a
# placeholder such as BGQAxx and two files with one number are red too.
# Reads the files in the working tree. MEASURED 2026-12-12: 27 tracked GQAs
# in owner-qa/ (git ls-files docs/development-records/owner-qa | grep -c
# "goodrelax-qa-.*[.]md"), 0 findings. MEASURED by breaking it (--self-test): a missing ID,
# a wrong number, an open heading and a placeholder go red; an answered sheet
# and open free notes stay green.
PYTHONIOENCODING=utf-8 python tools/gqa_id_check.py --self-test || failed
PYTHONIOENCODING=utf-8 python tools/gqa_id_check.py --all || failed

echo ""
section "103 rule 07's master in gr-sw-maker has no version newer than the copy of check 92"
# A NOTICE, NEVER A FAILURE: the master is in another repository, and a cloud
# thread, CI or an offline PC may not reach it. Prints OK, NOTICE or SKIP and
# exits 0 (the run itself never passes --strict). GRS_NO_NETWORK=1 leaves the
# network out. Found by hand 2026-12-25 (audit table 1.3, row 1): the copy sat at
# 20261123T131438Z for eleven days after 20261213T150146Z was published.
PYTHONIOENCODING=utf-8 python "$HERE/check-review-standards-upstream.py" --self-test || failed
PYTHONIOENCODING=utf-8 python "$HERE/check-review-standards-upstream.py" || failed

echo ""
section "104 no layer, component, folder, file or type is named by a role word alone"
# Rule 07 R2 Naming, the table by layer (audit N-4, 2026-12-25). MEASURED
# 2026-12-26 on e2f13ed7: 3 names hold a role word -- the layer layoutEngine,
# its folder layout-engine and the type TextEntrySurfaceHandlers -- all held
# on role-only-names-roster.txt with a reason.
PYTHONIOENCODING=utf-8 python "$HERE/check-role-only-names.py" --self-test || failed
PYTHONIOENCODING=utf-8 python "$HERE/check-role-only-names.py" || failed

echo ""
section "105 no Framework unit is marked pure"
# Rule 07 R2 CA and SoC, table T-060 LY-3 and LY-5, ADR-001 (audit A-2, A-3,
# A-4, A-6, 2026-12-25). MEASURED 2026-12-26 on e2f13ed7: 4 Framework units
# marked pure (UF-243, UF-225, UF-226, UF-245), all on
# framework-pure-units-roster.txt; 570 top-level pure functions in
# src/framework, printed and not held.
PYTHONIOENCODING=utf-8 python "$HERE/check-framework-pure-units.py" --self-test || failed
PYTHONIOENCODING=utf-8 python "$HERE/check-framework-pure-units.py" || failed

echo ""
section "106 every screen word has one word ID, and no two words of a group share one"
# Rule 07 NDD "word ID" (MUST). The owner ruled (BGQA87 question 3 = a,
# 2026-12-26) that a row without a row ID is named by its group and its key
# ("delayFixes.suggestedDate"). MEASURED 2026-12-26: 893 words in 65 groups,
# 629 by row ID and 264 by group and key, no shared ID.
PYTHONIOENCODING=utf-8 python "$HERE/check-display-word-ids.py" --self-test || failed
PYTHONIOENCODING=utf-8 python "$HERE/check-display-word-ids.py" || failed

echo ""
section "107 a decided ruling that nothing applies, and every mark that hides one"
# Owner 2026-12-26 (BGQA87, free notes): the delay diagnosis names of the
# Agent API, decided 2026-10-30 and 2026-12-04, were still the alpha names,
# because their rows read 「指示 —— CR-851 / CR-857 が当てる」 after both CRs
# had landed and no check read a 指示 row. Reds a 指示 row whose CR has landed
# or is undeclared or overdue, a 指示 row with no applier, an xProvisional
# mark and an old name of ruling-application-decided-names.tsv; a 据置き review
# finding past its date only warns (a date passing alone is not red). The
# findings of 2026-12-26 are held by key (kind, ruling ID or name, file) in
# unapplied-rulings-baseline.tsv: a new key or a key that grows is red, a swap
# across keys is red (a swap inside one key keeps the count and stays green),
# a key that shrinks asks for --lower, which refuses while any key is new or
# grown. --accept-new <reasons.tsv> holds a new key only with a class and a
# reason. Every held row is work still to do: its class says what a person
# found on reading it (real miss, stale state cell to rewrite, work order,
# unseen). The other relief is ruling-application-waivers.tsv, each row with
# a reason and an expiry. MEASURED 2026-12-26 on develop 4771f1b47: 923 rows
# read (785 指示, 2 with 指示 after another word, 136 that say 適用済 or
# 仕様に適用済 and then what is left); 1268 findings held under 1199 keys
# (landed-cr 464, undeclared-cr 190, no-applier 315, state-word 17, unknown-id
# 33, provisional 15, old-name 234): real misses 399 (before the beta 70,
# after 27, Agent API names 255, internal 47), stale 729, work 75, unseen 65;
# 16 deferrals past their date warn (26 on 2026-12-29).
# MEASURED by breaking it (--self-test): one violation of each kind goes red,
# each clean case stays green, a finding reds again once its waiver goes, and
# against the baseline a new row, a swap across keys and one more old-name
# line go red, --lower refuses while a key is new and keeps the class a person
# wrote, --accept-new refuses a key without a reason, a fix alone stays green
# and asks for --lower, and a deferral past its date warns without red.
# The holes PR 176's verification found in two rounds are in the scratch tree
# (an open CR with no file or a far due date, a CR listed twice, 「適用済 ——
# ⚠️ コードはまだ」, 指示 after another word, a backquoted 指示, 着地しない in a
# later sentence, a waiver written in the future, an old name in tests/, 未適用
# in Japanese; then 「前の状態」 read as history, 「後の波で直す」, a JDG or a CR
# that does not exist, a state word outside the list); the versions before
# each fix left them green there.
PYTHONIOENCODING=utf-8 python .claude/skills/spec-graph-check/check-unapplied-rulings.py --self-test || failed
PYTHONIOENCODING=utf-8 python .claude/skills/spec-graph-check/check-unapplied-rulings.py || failed

echo ""
section "108 the pronouns of the outward texts do not grow"
# Rule 07, the GRS section on pronouns in outward texts; the owner ruled
# (JDG-4586, 2026-12-09) to count them, hold today's count, and turn red on
# growth. MEASURED 2026-12-26 on 310cdba2 (develop 4771f1b4 with PR 179): 164
# pronouns in 13 of 18 files, all on outward-pronouns-baseline.txt.
PYTHONIOENCODING=utf-8 python "$HERE/check-outward-pronouns.py" --self-test || failed
PYTHONIOENCODING=utf-8 python "$HERE/check-outward-pronouns.py" || failed

echo ""
section "NOT COVERED  what this run did not look at"
# ⛔ Printed on every run, green or red. A suite that names only what it
# checked gets read as having checked everything, so a gate that sees only
# part of the import edges still reads as "OK".
echo "   docs/spec/_source/build.py --check (check 27) compares overview.json and"
echo "   docs/review/components/components.md only. The five figures --"
echo "   fig-components and the four views, each a .drawio (Graphviz) and an"
echo "   .svg (draw.io) -- are never rebuilt here to compare."
echo "   ⛔ A stale component figure passes this whole suite."
echo "   Provenance only (check 21) says where they came from, never that they"
echo "   are current."
echo ""
echo "   ⛔ A COMMENT THAT LIES IN THE PRESENT TENSE IS NOT GATED, and cannot"
echo "   be. check 44 faults the id; nothing here faults the SENTENCE around"
echo "   it. list-asserted-claims.py finds those -- 69 candidates on"
echo "   2026-09-11 -- but it is deliberately NOT in this suite: measured over"
echo "   a 30-line sample, 19 were really stale, so a gate would stop better"
echo "   than one round in three for nothing. Run it by hand in a cleanup:"
echo "     python .claude/skills/spec-graph-check/list-asserted-claims.py"
echo ""
echo "   Check 92 compares rule 07 with a COPY of its gr-sw-maker master, so a"
echo "   change to the master is not seen until somebody refreshes the copy"
echo "   (09-tools.md, check 92 row). Check 103 only tells that the master moved,"
echo "   and says SKIP when it cannot reach the master. Check 105 does not see a"
echo "   rule inside a non-pure Framework unit. Check 93 does not ask whether a locked"
echo "   package has a known vulnerability: npm audit needs the network, so it"
echo "   is run by hand before each publish (10-versions.md, 2.1, step 2a)."
echo "   Check 108 counts pronouns in the outward texts but not \"that\" (the"
echo "   demonstrative shares its spelling with the relative pronoun), and it does"
echo "   not tell whether a pronoun's target stands in the same sentence."

# ⛔ A WARNING, NEVER A FAILURE -- `fail` is untouched on purpose. The tree
# below appears because somebody OPENED the specification, and a gate that goes
# red for that teaches people that red means nothing.
if [ -d docs/spec/output ]; then
    echo ""
    echo "   ⚠️ docs/spec/output/ EXISTS, so docs/spec is no longer only the"
    echo "   manuscript. The StrictDoc server regenerates its whole tree there,"
    echo "   INSIDE the manuscript folder, and anything that greps docs/spec"
    echo "   then reads a stale generated copy as if it were the source."
    echo "   Measured 2026-09-11: CM-70 appeared 0 times in the source"
    echo "   _assets/tbl-glossary.md and once in the copy under output/, whose"
    echo "   files were 25 days old. A subagent grepped, concluded the row was"
    echo "   live, and wrote a false claim into a test. That tree was 790 MB;"
    echo "   deleting it is safe and it comes back whenever StrictDoc is opened."
    echo "   Sweep it before grepping, and before trusting anything you grepped:"
    echo "     python tools/sweep_strictdoc_output.py"
fi

echo ""
if [ "$fail" -eq 0 ]; then
    echo "ALL GREEN -- which proves references resolve, not that the"
    echo "specification agrees with itself, and not that anything under"
    echo "NOT COVERED above is current."
else
    echo "FAILURES ABOVE -- red: $FAILED"
fi
{
    echo "exit $fail"
    echo "red: ${FAILED:-none}"
} > "$OUT/last-run.txt"
exit "$fail"
