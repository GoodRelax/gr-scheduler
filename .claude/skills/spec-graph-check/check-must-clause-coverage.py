# -*- coding: utf-8 -*-
"""Check 39 -- how many of the specification's MUST / MUST NOT clauses are
held, verbatim, by some test under tests/.

WHY THIS EXISTS -- ledger row DFC-254. The person who had just written CR-350
moved seven places in the specification that each carry the literal marker
`（MUST）` or `（MUST NOT）` (FR-038's translation exemption and FR-032's old
"notify what was deleted" MUST among them) and reran `npm test`: zero cases
went red. ⛔ The 33 checks this script joins (35 by the time DFC-254 was
written; the count has moved since) all ask whether the specification agrees
with ITSELF -- undefined references, duplicate row ids, drifted generated
artifacts. Not one of them asks whether a TEST agrees with the specification.

⭐⭐ THE SAME DAY, A COUNTEREXAMPLE. DFC-257 moved `S-220` / `S-221` / `S-222` /
`S-102` (FR-020's four generated-constant values) and `S-223` (its ink
color): four cases in `tests/unit/fr-020-the-four-values-live-in-the-tables-
not-in-src.test.ts` went red, each naming the row it caught. DFC-260 moved the
`HF-4` wording (the order of the four TaskGroup grab-band icons) and nine
cases in `tests/unit/uf-72-screen-part.test.ts` shifted with it. ⇒ The cover
is not ABSENT -- it is MOTTLED: some clauses are held tight, most are not, and
until this check existed nothing said which was which.

WHAT THIS CHECKS, AND HOW "MUST-BEARING CLAUSE" IS COUNTED. Every occurrence
of the literal marker `（MUST）` or `（MUST NOT）` (half-width `(MUST)` /
`(MUST NOT)` also matched, though the manuscript is not observed to use it) in
the nine files `tests/contract/spec-table.ts` already trusts as "the
specification" for table lookups -- the same FILES tuple `check-dictionary-
table-covariance.py` (check 37) uses, copied rather than imported so this
check has no import-time dependency on that one:

    01-04-requirements.md, 05-07-design.md, 08-10-test.md, A-appendix.md,
    _assets/tbl-glossary.md, _assets/tbl-settings.md,
    _assets/tbl-property-items.md, _assets/tbl-published-entries.md,
    _assets/fig-erd-detail.md,
    _assets/fig-erd-overview.md

`docs/spec/_source/*.json` and `*.py` are deliberately excluded: those are
generator inputs and code, and several of them (`settings.json`,
`property_items_json_to_md.py`) quote a requirement's MUST wording back at the
reader inside a REMARK field -- counting those would count the same
requirement a second time for merely being cited. This check counts where a
MUST clause is COUNTED FROM, not every place its words are echoed.

⚠️ A LINE IS NOT THE UNIT. This manuscript writes a requirement's whole
STATEMENT -- often several sentences, several MUST/MUST NOT markers -- as one
long physical line, and a markdown table row is one physical line by
construction. Counting lines would either undercount (one line, several
distinct MUST clauses, counted once) or misreport coverage (one line held
because SOME clause on it is tested, when the other nine on the same line are
not -- exactly the "mottled" fact DFC-254/DFC-257 are about). So the unit counted
here is the MARKER ITSELF. This is a
literal count of the marker text, including any case where the specification
cites its own earlier requirement's MUST wording a second time elsewhere (the
non-marker "上の MUST NOT のとおり" style of reference is NOT counted, since it
carries no `（MUST）` / `（MUST NOT）` text of its own) -- deduplicating two
markers that happen to restate the same rule is a judgment call this
mechanical count does not make.

HOW "HELD" IS DECIDED -- stated plainly, as the ledger asked for. For each
marker, the LAST 120 characters of manuscript text ending at (and including)
the marker's own closing parenthesis are taken as its trailing window. Five
suffix lengths of that window -- 120, 90, 60, 40, 28 characters -- are tried
longest first against a single corpus built by concatenating every file under
the three test trees COUNTED_TREES names below -- tests/contract, tests/system
and tests/use-case, and no other (see "WHICH TESTS ARE READ" below) -- each
file's text joined with a NUL separator so a match can never straddle two
files. The clause
counts as HELD the moment the longest of those five lengths that is actually
present in the manuscript is ALSO found verbatim, in full, inside that corpus
-- e.g. an 83-character clause is tried at 60 first, and held if that 60-
character tail is quoted somewhere under tests/, however that test frames the
rest of its assertion. Below 28 characters a clause counts as NOT held: eyeballing
every match this check makes at exactly 28 characters turned up specific
wording every time --
`⛔ **そのタスクグループ自身を隠してはならない（MUST NOT）`, `` T-206 の `S-213` とすること
（MUST） `` and the like -- never a bare generic ending, so 28 was kept as the
floor rather than raised. ⚠️ This can UNDER-count: a clause whose own
manuscript context is shorter than 28 characters before the marker (rare;
none were found among the samples read) could be held by a test yet measured
as not-held here, because the 28-character floor demands more preceding
context than the clause itself carries. That is the safe direction for a
count that becomes a debt ceiling -- it can call a held clause unheld, never
the reverse, since the match is always checked for real, byte for byte,
against the actual test corpus. ⛔ NOT A CLAIM THAT THE TEST'S ASSERTION IS
CORRECT OR EVEN ABOUT THE RIGHT THING -- as `spec-table.ts`'s own convention
says of itself, only that some file under tests/ carries the clause's own
words, which is the one fact DFC-254 measured as absent for its seven clauses.

⛔⛔ A BOLT, NOT A DEBT. The number in
`must-clause-coverage-baseline.txt` is the UNHELD count, and it has exactly one
job: to fail the round that writes a NEW MUST / MUST NOT clause with nothing
under tests/ quoting it, exactly as DFC-254 found for its seven. ⛔ THE STANDING
COUNT IS NOT OWED. No round may write a test whose purpose is to lower this
number. A test written to close a clause nobody pressed holds WORDS, not
behavior -- this check says so about itself two paragraphs above, where it
disclaims any knowledge that the test's assertion is correct or even about the
right thing.

WHY IT IS A BOLT, measured 2026-09-10. The 431 settled rows of
`fixed-defects.md` each name how the defect was found: `vitest` found 4.9% of
them, against 74.9% for pressing the shipped build.

Meanwhile the lines added under tests/ by rounds that moved NEITHER docs/spec
NOR src/ ran at 26.8% over the last forty commits before `Before-Cleanup`
(2,004 of 7,471), and two of those rounds say what they were doing in their own
subject line -- 408ec98 `Repay the NFR-004 debt, and close undo, redo and
align` and 73c1986 `Read the four new reasons against their words, and repay
the debt`.

⚠️ THAT PERCENTAGE NEEDS ITS WINDOW.
Measured 2026-09-11 with `git log --numstat --no-merges`, counting a commit as
idle when it touched no path under `docs/spec` and none under `src/`: 26.8%
over the last forty commits, but only 8.6% over the whole history (19,457 of
225,001). ⇒ The habit is RECENT and growing. ⛔ Do not quote the recent
window as this project's lifetime behavior.
⇒ Repayment buys the least productive of the six ways this product is
observed to find a defect.

⭐ THE RATCHET STAYS, AND IT IS NOT REPAYMENT. When a round moves the
specification or src/ and the count falls out of that work, lower the baseline
so the ground cannot be given back. The rule is about the REASON a test is
written, not about the direction the number moves.

⚠️ THE ENTRIES BELOW LINE 1 OF THE BASELINE FILE ARE RECORDS, NOT ORDERS. They
were written while the number was read as a debt, and several of them tell a
later round to pay something back. ⛔ Do not obey them.

⛔ WHICH TESTS ARE READ (CR-573 section 5, JDG-637, 2026-09-26). Only
tests/contract, tests/system and tests/use-case. tests/unit is not read: a unit
test is written only where no omission row (table UO of rule 04, section 3.5)
applies, so what it quotes says nothing about whether the product was pressed
against a clause. tests/integration and tests/nfr are not read either -- the
ruling names the three trees and no more.
⚠️ MEASURED 2026-09-26 on the CR-573 working tree (d65097b9 plus waves 2a, 2b
and 3a, uncommitted), 2133 clauses: reading all of tests/ gave 660 held and
1473 unheld; reading the three trees gives 247 held and 1886 unheld. The
unheld count ROSE with the re-pointing, so the baseline is a user decision
(wave 4).

    python .claude/skills/spec-graph-check/check-must-clause-coverage.py

Run with PYTHONIOENCODING=utf-8 (the FAIL/PROBLEM lines below quote manuscript
text, which is Japanese).
"""
import io
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(HERE)))
sys.path.insert(0, os.path.join(ROOT, 'tools'))
import spec_files  # noqa: E402

SPEC = os.path.join(ROOT, 'docs', 'spec')
TESTS = os.path.join(ROOT, 'tests')
# ⛔ The trees a clause may be held by (CR-573 section 5, JDG-637). The module
# docstring says why tests/unit, tests/integration and tests/nfr are not here.
COUNTED_TREES = ('contract', 'system', 'use-case')
BASELINE = os.path.join(HERE, 'must-clause-coverage-baseline.txt')
REL_BASELINE = '.claude/skills/spec-graph-check/must-clause-coverage-baseline.txt'

# ⭐ The same nine files check-dictionary-table-covariance.py (check 37) reads
# as "the specification" -- copied rather than imported so this check has no
# import-time dependency on that module.
# ⛔⛔ A-appendix.md IS NOT READ, because a dated quotation is a RECORD, not
# a rule. Its marked clauses read like 「FR-020 に「〜すること（MUST）」を
# 置いた」 -- a past tense sentence describing a change that was made. A
# test cannot hold one, and asking for one would ask a test to pin history.
FILES = (
    '01-04-requirements.md',
    '05-07-design.md',
    '08-10-test.md',
    os.path.join('_assets', 'tbl-glossary.md'),
    os.path.join('_assets', 'tbl-settings.md'),
    os.path.join('_assets', 'tbl-property-items.md'),
    os.path.join('_assets', 'tbl-published-entries.md'),
    # CR-712: tables T-233 / T-234 left 01-04-requirements.md for here.
    os.path.join('_assets', 'tbl-notification-reasons.md'),
    # CR-765: table T-107 left tbl-glossary.md for here, with table T-400.
    os.path.join('_assets', 'tbl-agent-api-members.md'),
    # CR-766: table T-108 left tbl-glossary.md for here, with the values each command carries.
    os.path.join('_assets', 'tbl-document-commands.md'),
    os.path.join('_assets', 'fig-erd-detail.md'),
    os.path.join('_assets', 'fig-erd-overview.md'),
)

# `（MUST）` / `（MUST NOT）`, full-width parentheses (the manuscript's own
# convention; half-width tolerated too, at no extra cost, in case a future
# edit uses it).
MARKER_RE = re.compile(r'[（(]MUST(?:\s*NOT)?[）)]')

# Suffix lengths tried, longest first; see the module docstring for how these
# were chosen and what they measured against the real corpus.
TRY_LENS = (120, 90, 60, 40, 28)


# A comment line: `//`, or `*` / `/*` inside a block comment. ⛔ THE LINE'S OWN
# FIRST NON-SPACE CHARACTERS, not a parse -- a test file that opened a block
# comment and continued without a leading `*` would keep those lines in the
# corpus. No such run was found while the comment-only holds were being
# separated, and this is the same rule the cleanup counts
# comment lines by, so the two numbers can be compared.
COMMENT_RE = re.compile(r'^\s*(?://|\*|/\*)')


def strip_comments(text):
    """The same text with every comment line replaced by a NUL.

    ⛔ A NUL, NOT AN EMPTY LINE. The separator has to survive so that removing
    a comment cannot let the code above it and the code below it match as one
    run -- the same reason whole files are joined with NUL below."""
    return chr(0).join(
        '' if COMMENT_RE.match(line) else line
        for line in text.split(chr(10)))


BREAK_RE = re.compile(u'<br[ ]*/?>', re.I)
HARD_RE = re.compile(u'  ' + chr(10) + u'(?:[ ]*>[ ]?)?')


def unbroken(text):
    """The manuscript with its line breaks read as the breaks they are.

    ⛔ EVERY SENTENCE ENDS A LINE (check 46): `<br>` inside a table row, a
    hard break everywhere else. Both stand where the text had NO character, so
    a clause that a break runs through is still one clause, and a test holding
    it verbatim still holds it. tests/contract/spec-table.ts reads the
    manuscript the same way.
    """
    return HARD_RE.sub(u'', BREAK_RE.sub(u'', text))


def load_test_corpus():
    """Every file under COUNTED_TREES with its COMMENT LINES REMOVED, concatenated
    with a NUL separator so a match can never straddle two files (source text
    never contains a raw NUL).

    ⛔⛔ COMMENTS DO NOT HOLD A CLAUSE.
    Measured 2026-09-11, against the corpus as it stood: of the 718 clauses
    this check called held, 367 (51.1%) were held by NOTHING BUT A COMMENT. The
    test beside such a clause asserts something else, or nothing, and a count
    that includes it reads as though the clause were pressed.

    ⭐ WHY THIS IS WORSE THAN AN UNHELD CLAUSE, AND WORSE THAN THE SAME LIE IN
    src/. A wrong comment in src/ can be caught by pressing the shipped build.
    A wrong comment in a test cannot: when the clause it quotes is rewritten,
    the test goes on asserting whatever it always asserted and goes on printing
    green, and this check goes on counting the clause as covered. ⇒ The one
    thing the count is for -- knowing which clauses a change would break -- is
    exactly what a comment-only hold destroys.

    ⚠️ THIS IS NOT A JUDGMENT THAT THE REMAINING 351 ASSERT THE RIGHT THING.
    The disclaimer in the docstring above still stands in full; this only
    removes the holds that could not possibly have been assertions."""
    parts = []
    if not os.path.isdir(TESTS):
        return ''
    for tree in COUNTED_TREES:
        top = os.path.join(TESTS, tree)
        if not os.path.isdir(top):
            continue
        for dirpath, _dirnames, filenames in os.walk(top):
            for name in sorted(filenames):
                path = os.path.join(dirpath, name)
                try:
                    with io.open(path, encoding='utf-8',
                                 errors='ignore') as handle:
                        parts.append(strip_comments(handle.read()))
                except OSError:
                    continue
    return chr(0).join(parts)


# ⛔⛔ CHAPTER 1 IS NOT READ EITHER, and for the second half of the same
# distinction: its clauses rule how the SPECIFICATION is written, not what
# the product does. Its clauses under 「Chapter 1. Foundation」 read
# like 「要求は必ず「〜すること。」
# で終える（MUST）」 and 「条件は主語より先に書く（MUST）」.
#
# ⛔⛔ DO NOT ARGUE THAT CHECKS 5 TO 15 ALREADY HOLD THESE CLAUSES, so that a
# test quoting them would be a second place holding one rule. They do not.
# Checks 5-10 and 15 read undefined table references, duplicate
# row ids, nonexistent row/UID references, row-belongs-to-table, prose count
# against row count, column count and figure seat numbers -- not one of them
# reads a requirement's wording. Measured 2026-09-11 by grepping every script
# under .claude/skills/ and tools/ for 「すること。」: no file but this one
# contains it.
#
# ⭐ THE EXCLUSION IS STILL RIGHT, on the first half of the reason alone: these
# clauses are satisfied or broken by the AUTHOR of the document, never by the
# shipped build, so not one of the six ways this product is observed to find a
# defect reaches them. ⚠️ A rule nothing enforces is not the same as a rule
# something else enforces, and this comment had been claiming the second.
SKIP_SECTIONS = (
    ('01-04-requirements.md', 'Chapter 1. Foundation'),
)


def skipped_spans(rel, text):
    """The [start, end) offsets of any section this check does not read."""
    spans = []
    for where, heading in SKIP_SECTIONS:
        if where != rel:
            continue
        # ⛔ THE HEADING'S OWN DEPTH, NOT ANY '# '. Searching for '# ' matches
        # inside '## ', and the span then runs to the end of the file, because
        # this manuscript carries exactly one top-level heading -- which
        # silently skips most of the clauses and reads as though the debt had
        # collapsed.
        opener = chr(10) + '## ' + heading
        at = text.find(opener)
        if at < 0:
            continue
        nxt = text.find(chr(10) + '## ', at + 1)
        spans.append((at, len(text) if nxt < 0 else nxt))
    return spans


def find_markers():
    """Yields (rel_path, clause_window) for every MUST / MUST NOT marker in
    FILES, where clause_window is the up-to-120-character manuscript text
    ending at (and including) the marker's own closing parenthesis."""
    found_any_file = False
    for rel in FILES:
        path = os.path.join(SPEC, rel)
        if not spec_files.spec_file_exists(path):
            continue
        found_any_file = True
        text = unbroken(spec_files.read_spec_file(path))
        spans = skipped_spans(rel, text)
        for m in MARKER_RE.finditer(text):
            if any(a <= m.start() < b for a, b in spans):
                continue
            window_start = max(0, m.end() - TRY_LENS[0])
            yield rel, text[window_start:m.end()]
    if not found_any_file:
        raise RuntimeError('none of the %d manuscript files were found under %s'
                            % (len(FILES), SPEC))


def held_length(window, corpus):
    """The longest of TRY_LENS actually present in window that is also found
    verbatim in corpus, or 0 if none is."""
    for length in TRY_LENS:
        if len(window) < length:
            continue
        if window[-length:] in corpus:
            return length
    return 0


def main():
    missing = [rel for rel in FILES
               if not spec_files.spec_file_exists(os.path.join(SPEC, rel))]
    if len(missing) == len(FILES):
        print('PROBLEM  none of the %d manuscript files exist under %s' %
              (len(FILES), SPEC))
        return 1

    corpus = load_test_corpus()
    if not corpus:
        print('PROBLEM  tests/ is missing or empty -- nothing to hold a clause '
              'against')
        return 1

    total = 0
    unheld = 0
    unheld_sample = []
    for rel, window in find_markers():
        total += 1
        if held_length(window, corpus) == 0:
            unheld += 1
            unheld_sample.append('%s: …%s' % (rel, window[-40:]))

    held = total - unheld

    try:
        baseline_text = io.open(BASELINE, encoding='utf-8').read()
        held_baseline = int(baseline_text.split('\n')[0].strip())
    except (OSError, ValueError):
        held_baseline = None

    if held_baseline is None:
        print('NOTE     docs/spec/: %d MUST/MUST-NOT clause(s), %d held '
              'verbatim by tests/{contract,system,use-case}, %d not; no baseline held '
              'yet -- see %s' % (total, held, unheld, REL_BASELINE))
        return 0

    if unheld > held_baseline:
        sample = unheld_sample[:12]
        print('FAIL     docs/spec/: clauses with no verbatim tie under '
              'tests/{contract,system,use-case} went %d -> %d. ⛔ A NEW MUST/MUST NOT clause may not be '
              'written bare. ⛔ Do not close an OLD one to make room -- raise '
              '%s deliberately and say why in the commit.' % (held_baseline, unheld, REL_BASELINE))
        for line in sample:
            print('         %s' % line)
        if len(unheld_sample) > len(sample):
            print('         … and %d more' % (len(unheld_sample) - len(sample)))
        return 1

    if unheld < held_baseline:
        print('OK       docs/spec/: %d MUST/MUST-NOT clause(s), %d held, %d '
              'not (was %d) -- ⭐ lower the baseline to hold the ground' %
              (total, held, unheld, held_baseline))
        return 0

    print('OK       docs/spec/: %d MUST/MUST-NOT clause(s), %d held verbatim '
          'by tests/{contract,system,use-case}, %d not, which is the baseline' %
          (total, held, unheld))
    return 0


# ⛔ The success path prints a star, and a Windows console defaults to cp932,
# which cannot encode one. Left alone, the check crashes on the very path
# that says the ground improved, so a body that improved it sees a
# traceback instead. Reconfigure the stream rather than asking every caller
# to remember PYTHONIOENCODING.
for _stream in (sys.stdout, sys.stderr):
    if hasattr(_stream, 'reconfigure'):
        _stream.reconfigure(encoding='utf-8', errors='replace')

if __name__ == '__main__':
    sys.exit(main())
