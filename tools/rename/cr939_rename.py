# -*- coding: utf-8 -*-
"""Survey, check and apply the CR-939 renames (task 13 and task 12).

    PYTHONIOENCODING=utf-8 python tools/rename/cr939_rename.py --check
    PYTHONIOENCODING=utf-8 python tools/rename/cr939_rename.py --survey
    PYTHONIOENCODING=utf-8 python tools/rename/cr939_rename.py --apply
    (any mode) --group D13   only the task 13 rows (DelayDiagnostics -> DelayDiagnosis)
    (any mode) --group P12   only the task 12 name rows (planActualState -> progressStatus)
    (any mode) --group P12V  only the task 12 value rows (the two suspended values, JDG-3735)
    (any mode) --root <dir>  work on another copy of the tree

Reads docs/review/cr-939-rename-map.tsv and docs/review/cr-939-related.tsv.
Everything else is cr933_rename.py: the token reading, the live files, the
scope and keep columns, the four --check refusals and --apply's refusal while
a related identifier is UNDECIDED. This tool changes three things only:

  * the two tables it reads;
  * --group, so task 13 can be applied and merged before task 12
    (CR-939 section 5: CR-936 first, then D13, then P12);
  * check 4 holds this table against BOTH earlier tables, CR-930 and CR-933,
    since both were applied before this one.

Every rename is a row of the map (no related identifier is 'add'): the
related table only records the identifiers that hold an old name's run and
are KEPT, with the reason, so --survey stays the list of what was left alone.

--apply renames tokens inside files. It never moves a file: the file moves of
CR-939 section 4 (git mv) come first, and the generated files are rewritten
afterwards by `npm run gen`, as CR-939 section 4 says.
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import cr792_rename as base  # noqa: E402
import cr933_rename as tool  # noqa: E402

tool.MAP_TSV = 'docs/review/cr-939-rename-map.tsv'
tool.RELATED_TSV = 'docs/review/cr-939-related.tsv'
EARLIER_TABLES = ('docs/review/cr-930-rename-map.tsv', 'docs/review/cr-933-rename-map.tsv')
GROUPS = ('D13', 'P12', 'P12V')

_all_rows = tool.rows
_check_930 = tool.check


def _rows_of(group):
    def rows():
        return [r for r in _all_rows() if group is None or r.get('group') == group]
    return rows


def check():
    """cr933's checks 1 to 4 (4 against CR-930), then check 4 against CR-933."""
    tool.CR930_MAP_TSV = EARLIER_TABLES[0]
    status = _check_930()
    earlier = base.read_tsv(EARLIER_TABLES[1])
    names = set(r['old'] for r in earlier) | set(r['new'] for r in earlier)
    clashes = sorted(set(name for r in tool.rows() for name in (r['old'], r['new']) if name in names))
    for name in clashes:
        print('4 %s is also in %s' % (name, EARLIER_TABLES[1]))
    print('Against %s: problems %d' % (EARLIER_TABLES[1], len(clashes)))
    return 1 if status or clashes else 0


def main(argv):
    group = None
    if '--group' in argv:
        group = argv[argv.index('--group') + 1]
        if group not in GROUPS:
            sys.stdout.write('--group takes one of %s\n' % ', '.join(GROUPS))
            return 2
    tool.rows = _rows_of(group)
    tool.check = check
    return tool.main([a for a in argv if a not in ('--group',) + GROUPS])


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
