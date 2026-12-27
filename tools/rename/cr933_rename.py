# -*- coding: utf-8 -*-
"""Survey, check and apply the CR-933 renames of inner names (N1 to N4).

    PYTHONIOENCODING=utf-8 python tools/rename/cr933_rename.py --check
    PYTHONIOENCODING=utf-8 python tools/rename/cr933_rename.py --survey
    PYTHONIOENCODING=utf-8 python tools/rename/cr933_rename.py --apply
    (any mode) --root <dir>   work on another copy of the tree

Reads docs/review/cr-933-rename-map.tsv and docs/review/cr-933-related.tsv.
The token reading and the live files are those of cr792_rename.py; the
related-identifier survey is narrower (see related_tokens), and --apply
refuses while a related identifier is UNDECIDED, as cr792_rename.py does
(CR-930 applies its own table with that tool; CR-933 applies after it).

WHAT THIS TOOL ADDS TO cr792_rename.py. One token can mean two things
(`drawnTasks` is the palette's on-screen set in command-palette.ts and the
tasks a task group is about to place in schedule-layout.ts; `ScheduleLayout`
is a component and a type). So a map row may carry:
  scope  ';'-separated path prefixes the row renames in ('' = every live
         file). A prefix that starts with '!' takes those paths out.
  keep   a regular expression: a line that matches it is left as it is for
         that row (the lines that name the component ScheduleLayout).
Two rows may share an old name when their scopes do not overlap.

--check refuses (exit 1) when:
  1. a new name is already a token in a file the row renames in, and that
     token is not itself renamed away there (two things, one name);
  2. two rows give one new name to two old names in one file;
  3. two rows with the same old name reach the same file;
  4. an old or a new name of this table is an old or a new name of the
     CR-930 table (docs/review/cr-930-rename-map.tsv): the two tables apply
     one after the other and must not chain or collide.
A row whose note says 'same thing as' is exempt from check 1: the new name is
the name the same value already has elsewhere (anchorDate -> leaderTargetDay).
"""
import collections
import io
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import cr792_rename as base  # noqa: E402
import rename_common as rc  # noqa: E402

MAP_TSV = 'docs/review/cr-933-rename-map.tsv'
RELATED_TSV = 'docs/review/cr-933-related.tsv'
CR930_MAP_TSV = 'docs/review/cr-930-rename-map.tsv'
SAME_THING = 'same thing as'


def rows():
    out = []
    for r in base.read_tsv(MAP_TSV):
        r = dict(r)
        r['scope'] = [s for s in (r.get('scope') or '').split(';') if s]
        r['keep_re'] = re.compile(r['keep']) if r.get('keep') else None
        out.append(r)
    return out


def in_scope(row, path):
    takes = [s for s in row['scope'] if not s.startswith('!')]
    drops = [s[1:] for s in row['scope'] if s.startswith('!')]
    if takes and not any(path.startswith(s) for s in takes):
        return False
    return not any(path.startswith(s) for s in drops)


def hand_files():
    """Live, hand-edited files and their normalized text."""
    out = {}
    for path in base.live_files():
        try:
            text, _crlf = rc.read_text(path)
        except (UnicodeDecodeError, OSError, ValueError):
            continue
        if rc.is_generated(path, text):
            continue
        out[path] = text
    return out


def tokens_by_file(files):
    return dict((path, collections.Counter(base.TOKEN.findall(text))) for path, text in files.items())


def check():
    table = rows()
    files = hand_files()
    counts = tokens_by_file(files)
    problems = []
    for path, seen in counts.items():
        here = [r for r in table if in_scope(r, path)]
        olds_here = set(r['old'] for r in here if seen.get(r['old']))
        by_new = collections.defaultdict(set)
        by_old = collections.defaultdict(list)
        for r in here:
            if not seen.get(r['old']):
                continue
            by_new[r['new']].add(r['old'])
            by_old[r['old']].append(r['new'])
            if seen.get(r['new']) and r['new'] not in olds_here and SAME_THING not in r.get('note', ''):
                problems.append('1 %s: new %s is already a token here (%d), old %s'
                                % (path, r['new'], seen[r['new']], r['old']))
        for new, olds in by_new.items():
            if len(olds) > 1:
                problems.append('2 %s: %s <- %s' % (path, new, ', '.join(sorted(olds))))
        for old, news in by_old.items():
            if len(news) > 1:
                problems.append('3 %s: %s -> %s' % (path, old, ', '.join(news)))
    other = base.read_tsv(CR930_MAP_TSV)
    names930 = set(r['old'] for r in other) | set(r['new'] for r in other)
    for r in table:
        for name in (r['old'], r['new']):
            if name in names930:
                problems.append('4 %s is also in %s' % (name, CR930_MAP_TSV))
    for line in problems:
        print(line)
    print('Rows: %d. Problems: %d' % (len(table), len(problems)))
    return 1 if problems else 0


def related_tokens(table, where):
    """Tokens that hold an old name's whole run of parts (or the run with its
    last part in the plural) but are not an old or a new name of the table.

    Unlike cr792_rename.py, the run less its last part is not counted: the
    old names here are of two or three common words (`taskGroupGap`), and the
    shorter run (`taskGroup`) is in every other identifier of the code.
    """
    names = set(r['old'] for r in table) | set(r['new'] for r in table)
    out = {}
    for r in table:
        run = base.parts(r['old'])
        plural = run[:-1] + [run[-1] + 's']
        for token in where:
            if token in names or token in out:
                continue
            token_parts = base.parts(token)
            if base.has_run(token_parts, run) or base.has_run(token_parts, plural):
                if any(in_scope(r, path) for path in where[token]):
                    out[token] = r['old']
    return out


def survey():
    """Related identifiers of the table, with their decisions in RELATED_TSV."""
    table = rows()
    where, _generated = base.scan()
    decided = dict((r['identifier'], r) for r in base.read_tsv(RELATED_TSV))
    found = related_tokens(table, where)
    lines = ['| identifier | contains | count | files | decision | new / reason |',
             '| --- | --- | ---: | ---: | --- | --- |']
    undecided = 0
    for token in sorted(found):
        d = decided.get(token)
        if d is None:
            undecided += 1
        hits = where[token]
        lines.append('| `%s` | `%s` | %d | %d | %s | %s |' % (
            token, found[token], sum(hits.values()), len(hits),
            d['decision'] if d else 'UNDECIDED',
            (d.get('new') if d and d['decision'] == 'add' else d.get('reason', '')) if d else ''))
    lines.append('\nUndecided: %d\n' % undecided)
    return '\n'.join(lines) + '\n', undecided


def apply():
    _text, undecided = survey()
    if undecided:
        sys.stdout.write('REFUSED: %d undecided identifiers (run --survey)\n' % undecided)
        return 1
    if check():
        sys.stdout.write('REFUSED: --check found problems\n')
        return 1
    table = rows()
    related = [r for r in base.read_tsv(RELATED_TSV) if r['decision'] == 'add']
    counts = collections.Counter()
    files = 0
    for path in base.live_files():
        full = os.path.join(rc.ROOT, path)
        try:
            if rc.is_split_document(path):
                text = rc.spec_files.read_document(path, rc.ROOT)
            else:
                text = io.open(full, 'rb').read().decode('utf-8')
        except (UnicodeDecodeError, OSError, ValueError):
            continue
        if rc.is_generated(path, text.replace('\r\n', '\n')):
            continue
        here = [r for r in table if in_scope(r, path)]
        if not here and not related:
            continue
        hits = []
        lines = text.split('\n')
        for at, line in enumerate(lines):
            swaps = dict((r['identifier'], r['new']) for r in related)
            for r in here:
                if r['keep_re'] is not None and r['keep_re'].search(line):
                    continue
                swaps[r['old']] = r['new']
            if not swaps:
                continue

            def swap(match, swaps=swaps):
                token = match.group(0)
                if token in swaps:
                    hits.append((token, swaps[token]))
                    return swaps[token]
                return token
            lines[at] = base.TOKEN.sub(swap, line)
        if hits:
            new = '\n'.join(lines)
            assert new.count('\r\n') == text.count('\r\n'), path
            if rc.is_split_document(path):
                rc.spec_files.write_document(path, new, rc.ROOT)
            else:
                io.open(full, 'wb').write(new.encode('utf-8'))
            files += 1
            counts.update(hits)
    for (old, new) in sorted(counts):
        print('%5d %s -> %s' % (counts[(old, new)], old, new))
    print('Total: %d occurrences in %d files' % (sum(counts.values()), files))
    return 0


def main(argv):
    if '--root' in argv:
        rc.set_root(argv[argv.index('--root') + 1])
    if '--check' in argv:
        return check()
    if '--survey' in argv:
        text, undecided = survey()
        sys.stdout.write(text)
        return 1 if undecided else 0
    if '--apply' in argv:
        return apply()
    sys.stdout.write(__doc__)
    return 2


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
