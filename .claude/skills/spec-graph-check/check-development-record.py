# -*- coding: utf-8 -*-
"""Check 24: the development record agrees with the tree.

`docs/development-records/` holds what git cannot answer -- where the work is
and what may be depended on yet (docs/development-rules/05-working-method.md).
⛔ A record that drifts from the tree is worse than none: the next session reads
it after a power cut and starts from a state that is not true.

⭐ "Not started" is decided EXACTLY, not by a heuristic: a unit is untouched
when its file is byte for byte what tools/generate_unit_tree.py writes for it.
That generator can render the stub, so this asks it rather than guessing from
line counts or exports -- which was tried first and separated nothing, because
a stub public entry already re-exports its seam.

    python check-development-record.py

Each record declares the folder it covers, so this file holds no second list
of waves to fall out of step with the records themselves.
"""
import io
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(HERE)))
RECORDS = os.path.join(ROOT, 'docs', 'development-records')

sys.path.insert(0, os.path.join(ROOT, 'tools'))

# The four stages of 05-working-method.md. ⛔ Only the first is decidable from
# the tree; the rest say "someone has worked on this", which is the half a
# machine can hold against reality.
NOT_STARTED = '⬜'
STAGES = (NOT_STARTED, '🔧', '🧪', '✅')

TARGET = re.compile(r'\*\*対象\*\*:\s*`([^`]+)`')
ROW = re.compile(r'^\|\s*(UF-\d+|—)\s*\|\s*`([^`]+\.ts)`\s*\|.*\|\s*(' +
                 '|'.join(STAGES) + r')\s')


def stub_text(unit, publishes, entries):
    import generate_unit_tree as tree
    return tree.body(unit, publishes, entries)


def units_of(folder):
    """Every unit the generator would write under `folder`, with its stub."""
    import generate_unit_tree as tree
    units, entries, declares, publishes, problems = tree.build()
    if problems:
        return None, ['tools/generate_unit_tree.py cannot read table T-075: %s'
                      % problems[0]]
    for component, declared in declares.items():
        entry = entries.get(component)
        if entry is not None:
            entry['reexports'] = [name for _row, name in declared]
    out = {}
    for unit in units:
        path = unit['path'].replace('\\', '/')
        if path.startswith(folder.rstrip('/') + '/'):
            out[os.path.basename(path)] = (path, stub_text(unit, publishes, entries))
    return out, []


def record_files():
    """(name, path) of every Markdown file in the records folder and in its
    history/ folder, where the finished records live (JDG-2972). The wave
    records W4 and W5 moved there with the rest, and this check still holds
    their state tables against the tree."""
    out = []
    for folder in (RECORDS, os.path.join(RECORDS, 'history')):
        if not os.path.isdir(folder):
            continue
        for name in sorted(os.listdir(folder)):
            path = os.path.join(folder, name)
            if os.path.isfile(path):
                out.append((name, path))
    return out


def main():
    if not os.path.isdir(RECORDS):
        sys.stdout.write('OK       no development record yet\n')
        return 0

    problems, checked = [], 0
    for name, path in record_files():
        # ⚠️ Not every file here is a wave record. The index, the
        # pending-decision list and the defect ledger live beside them: the
        # first answers to nothing, the second to check 25, the third is
        # keyed by the user's report rather than by a folder of units,
        # and the fourth is the handing over itself.
        # ⭐ handoff.md is the fourth: it is what one round hands the next, and
        # it answers to the whole tree rather than to a folder of units.
        # ⭐ fixed-defects.md is the fifth: it is the defect
        # ledger's own second half, holding the rows that reached 実測済 or
        # 取下げ, and it is keyed the same way the ledger is.
        # ⭐ rulings.md is the sixth. It gives each ruling one place to live, so
        # the same question is not put to the user again.
        # It is keyed by the user's own words and their date, not by a folder
        # of units -- a ruling can land in a requirement, a table row, a
        # settings value or a rule of the development rules, and often in
        # several at once. ⛔ Check 43 is the one that reads it, and it asks
        # whether each ruling reached docs/spec rather than whether a folder
        # of units is accounted for.
        # ⭐ changelog.md is the seventh. It is the specification's own A.3
        # Changelog table, kept here rather than in docs/spec/A-appendix.md, and
        # kept at all because its version numbering is the specification's and
        # exists nowhere in git. It is
        # keyed by version and date, not by a folder of units. ⛔ Check 38 is
        # the one that reads it, and it asks whether each version number
        # appears once and above the next.
        # magic-numbers.md is the eighth: a work list of numeric literals in
        # src/, keyed by file path rather than by a folder of units.
        # src-comment-cleanup-report-2026-09-13.md is the ninth: a dated status
        # report of the src/ comment cleanup, keyed by its date.
        # refactor-plan-report-2026-09-13.md is the tenth: the refactor plan,
        # keyed by stage rather than by a folder of units.
        # refactor-stage1-state-inventory-2026-09-13.md is the eleventh: stage 1
        # of that plan, one row per unsaved state, keyed by variable name.
        # refactor-stage3-gates-proposal-2026-09-15.md is the twelfth: stage 3
        # of that plan, one table per gate, keyed by gate rather than a folder.
        # perf-pending.md is the thirteenth: the performance runs still owed,
        # one row per landed change request (rule 04 section 5, JDG-605),
        # keyed by change request rather than by a folder of units.
        # test-inventory.md is the fourteenth: generated by
        # tools/generate_test_inventory.py, one row per test file, keyed by
        # test file; check 71 holds it to the tests instead.
        # cr-plan-2026-09-26.md is the fifteenth: the plan that orders the
        # pending change requests into waves and lanes (JDG-740), keyed by
        # change request rather than by a folder of units.
        # backlog-plan-2026-10-04.md is the sixteenth: the plan that orders the
        # open defect rows into waves and lanes, keyed by row id.
        # project-plan.md was the seventeenth: how to read project-plan.json,
        # the plan as a GRS JSON schedule (JDG-2123). Both files moved on
        # 2026-10-31 to plan/ as gr-scheduler-plan.json and .md; check 79
        # holds the pair there, not this check.
        # relay-address-incident-report-2026-10-22.md is the eighteenth: the
        # report on the first-time AI that could not give the relay's page
        # address (JDG-3024, CR-823), keyed by root cause rather than by a
        # folder of units.
        # msp-and-grs-behavior.md is the nineteenth: how MS Project and GRS
        # act when a schedule is handed over (BGQA166), keyed by question
        # rather than by a folder of units.
        # ⭐ Since JDG-2972 the finished records -- the report, the three
        # refactor files and the two plans above, and the wave records W4 and
        # W5 -- sit in history/, whose README.md is that folder's index.
        if not name.endswith('.md') or name in (
            'README.md', 'pending-decisions.md', 'defects.md', 'handoff.md',
            'fixed-defects.md', 'rulings.md', 'changelog.md', 'magic-numbers.md',
            'src-comment-cleanup-report-2026-09-13.md',
            'refactor-plan-report-2026-09-13.md',
            'refactor-stage1-state-inventory-2026-09-13.md',
            'refactor-stage3-gates-proposal-2026-09-15.md',
            'perf-pending.md',
            'test-inventory.md',
            'cr-plan-2026-09-26.md',
            'backlog-plan-2026-10-04.md',
            'relay-address-incident-report-2026-10-22.md',
            'msp-and-grs-behavior.md'
        ):
            continue
        body = io.open(path, encoding='utf-8').read()
        found = TARGET.search(body)
        if not found:
            problems.append('%s does not declare the folder it covers -- add a '
                            'line "**対象**: `src/…`"' % name)
            continue
        folder = found.group(1).rstrip('/')
        expected, failed = units_of(folder)
        if failed:
            problems.extend(failed)
            continue
        if not expected:
            problems.append('%s covers %s, which holds no unit of table T-075'
                            % (name, folder))
            continue

        listed = {}
        for line in body.split('\n'):
            row = ROW.match(line)
            if row:
                listed.setdefault(row.group(2), []).append(row.group(3))

        for base in sorted(set(listed) - set(expected)):
            problems.append('%s lists %s, which is not a unit of %s'
                            % (name, base, folder))
        for base in sorted(set(expected) - set(listed)):
            problems.append('%s does not list %s -- every unit of %s needs a '
                            'row, or the record is a partial picture that reads '
                            'like a whole one' % (name, base, folder))
        for base, stages in sorted(listed.items()):
            if len(stages) > 1:
                problems.append('%s lists %s %d times' % (name, base, len(stages)))
            if base not in expected:
                continue
            unit_path, stub = expected[base]
            on_disk = io.open(os.path.join(ROOT, unit_path), encoding='utf-8',
                              newline='').read()
            untouched = on_disk == stub
            stage = stages[0]
            if stage == NOT_STARTED and not untouched:
                problems.append('%s calls %s not started, but the file is no '
                                'longer the stub' % (name, base))
            if stage != NOT_STARTED and untouched:
                problems.append('%s puts %s past not-started, but the file is '
                                'still exactly the stub' % (name, base))
            checked += 1

    if problems:
        for p in problems:
            sys.stdout.write('PROBLEM  %s\n' % p)
        return 1
    sys.stdout.write('OK       every development record matches the tree '
                     '(%d unit row(s) held against their files)\n' % checked)
    return 0


if __name__ == '__main__':
    sys.exit(main())
