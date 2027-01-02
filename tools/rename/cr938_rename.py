# -*- coding: utf-8 -*-
"""Survey, check and apply the CR-938 renames of the screen-side names (BGQA123 Q2 to Q4).

    PYTHONIOENCODING=utf-8 python tools/rename/cr938_rename.py --survey
    PYTHONIOENCODING=utf-8 python tools/rename/cr938_rename.py --check   [--group G]
    PYTHONIOENCODING=utf-8 python tools/rename/cr938_rename.py --apply   [--group G]
    PYTHONIOENCODING=utf-8 python tools/rename/cr938_rename.py --left    [--group G]
    (any mode) --root <dir>   work on another copy of the tree

G is one of notice (Q4 c: the screen notification), window (Q2 a: searchPanel and
helpModal) and slope (Q3 a: fade). The three groups are applied one after the
other, each in its own pull request, in the order notice, window, slope
(change-request/CR-938-*.md section 5).

Reads docs/review/cr-938-rename-map.tsv and docs/review/cr-938-file-moves.tsv.
The token reading, the live files and the generated-file test are those of
cr792_rename.py and cr933_rename.py: a token is compared whole on identifier
boundaries (a kebab or snake run is one token), history (change-request/,
docs/development-records/, studies/) and generated files are never edited,
and generated files follow `npm run gen`.

THE MAP. One row per token that holds a part of the old names (`notice`,
`search`+`panel`, `help`+`modal`, `fade`), with
  decision  rename, or keep (the reason is in `sense` and `note`)
  scope     ';'-separated path prefixes the row renames in ('' = every live
            file). A prefix that starts with '!' takes those paths out.
  keep      a regular expression: a line that matches it is left as it is for
            that row (the change notice of the Agent API, the copyright notice,
            the palette that fades, ...).
Two rows may share an old name when their scopes do not overlap.

DOCUMENTS ARE NEVER EDITED. A live .json file whose top level holds the key
scheduleData (beta) or schedule (alpha) is a GRS JSON document (the sample schedule, the startup template, the fixtures):
its text is a person's schedule ("Agree the sunset notice scope"), so no row
renames in it, whatever its scope.

--survey lists every token of the four kinds in the live hand-edited files that
the map does not decide, and exits 1 while one remains (UNDECIDED).

--check refuses (exit 1) when, in one file a rename row reaches:
  1. the new name is already a token there and is not itself renamed away there
     (two things, one name), unless the row's note says 'same thing as';
  2. two rows give one new name to two old names;
  3. two rows with the same old name reach the file.
It also prints, as WARN (not a refusal), each new name that is already a token
in a live file the row does not rename in, so a reader can see it is the same
thing (searchWindow is the GRS JSON key of the same window).

--apply renames (refusing while --survey or --check fails), records in
renames[] of the glossary each label the renames changed (NDD review standard,
appendix A.2, step 3: from, version CR-938, reason, basis, xLanguage), then
moves the files of the group with git mv (a plain copy of the tree: os.rename).

--left lists, per old name of the group, the occurrences the apply left (keep
rows, keep lines and paths out of scope) with their files, for the record in
the change request.
"""
import collections
import io
import json
import os
import re
import subprocess
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import cr792_rename as base  # noqa: E402
import rename_common as rc  # noqa: E402

MAP_TSV = 'docs/review/cr-938-rename-map.tsv'
MOVES_TSV = 'docs/review/cr-938-file-moves.tsv'
SAME_THING = 'same thing as'
GROUPS = ('notice', 'window', 'slope')
GLOSSARY = 'docs/spec/_source/glossary.json'
# The rulings of BGQA123 that the renames of each group apply (rulings.md).
BASIS = {'notice': 'JDG-4911', 'window': 'JDG-4909', 'slope': 'JDG-4910'}
QUESTION = {'notice': 4, 'window': 2, 'slope': 3}


def group_of(token):
    """The group a token belongs to by its parts, or None."""
    parts = base.parts(token)
    if any('notice' in p for p in parts):
        return 'notice'
    for a, b in zip(parts, parts[1:]):
        if (a, b) in (('search', 'panel'), ('search', 'panels'), ('help', 'modal'), ('help', 'modals')):
            return 'window'
    if any('fade' in p for p in parts):
        return 'slope'
    return None


def rows(group=None):
    out = []
    for r in base.read_tsv(MAP_TSV):
        r = dict(r)
        if group and r['group'] != group:
            continue
        r['scope'] = [s for s in (r.get('scope') or '').split(';') if s]
        r['keep_re'] = re.compile(r['keep']) if r.get('keep') else None
        out.append(r)
    return out


def renames(group=None):
    return [r for r in rows(group) if r['decision'] == 'rename']


def moves(group=None):
    return [r for r in base.read_tsv(MOVES_TSV) if not group or r['group'] == group]


def in_scope(row, path):
    takes = [s for s in row['scope'] if not s.startswith('!')]
    drops = [s[1:] for s in row['scope'] if s.startswith('!')]
    if takes and not any(path.startswith(s) for s in takes):
        return False
    return not any(path.startswith(s) for s in drops)


def is_document(path, text):
    """A GRS JSON document: the schedule text a person wrote, never renamed in."""
    if not path.endswith('.json') or '"schedule' not in text:
        return False
    try:
        top = json.loads(text)
    except ValueError:
        return False
    return isinstance(top, dict) and ('scheduleData' in top or 'schedule' in top)


def hand_files():
    """Live, hand-edited files (documents left out) and their normalized text."""
    out = {}
    for path in base.live_files():
        try:
            text, _crlf = rc.read_text(path)
        except (UnicodeDecodeError, OSError, ValueError):
            continue
        if rc.is_generated(path, text) or is_document(path, text):
            continue
        out[path] = text
    return out


def survey():
    decided = set(r['old'] for r in rows())
    found = collections.defaultdict(collections.Counter)
    for path, text in hand_files().items():
        for token in base.TOKEN.findall(text):
            if group_of(token) and token not in decided:
                found[token][path] += 1
    for token in sorted(found):
        hits = found[token]
        print('UNDECIDED %-8s %-50s %5d in %d files (%s)' % (
            group_of(token), token, sum(hits.values()), len(hits), ', '.join(sorted(hits)[:3])))
    print('Rows: %d. Undecided: %d' % (len(rows()), len(found)))
    return 1 if found else 0


def check(group=None):
    table = renames(group)
    files = hand_files()
    problems = []
    renamed_in = collections.defaultdict(set)
    for path, text in files.items():
        seen = collections.Counter(base.TOKEN.findall(text))
        here = [r for r in table if in_scope(r, path) and seen.get(r['old'])]
        olds_here = set(r['old'] for r in here)
        by_new = collections.defaultdict(set)
        by_old = collections.defaultdict(list)
        for r in here:
            renamed_in[r['new']].add(path)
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
    news = set(r['new'] for r in table)
    elsewhere = collections.defaultdict(set)
    for path, text in files.items():
        for token in set(base.TOKEN.findall(text)) & news:
            if path not in renamed_in[token]:
                elsewhere[token].add(path)
    for token in sorted(elsewhere):
        print('WARN %s is already a token in %d file(s) it is not renamed in: %s'
              % (token, len(elsewhere[token]), ', '.join(sorted(elsewhere[token])[:4])))
    for line in problems:
        print(line)
    print('Rows: %d. Problems: %d' % (len(table), len(problems)))
    return 1 if problems else 0


def move_files(group):
    done = 0
    for m in moves(group):
        old = os.path.join(rc.ROOT, m['old'])
        new = os.path.join(rc.ROOT, m['new'])
        if not os.path.exists(old):
            print('MOVE-SKIPPED %s (absent)' % m['old'])
            continue
        if os.path.exists(os.path.join(rc.ROOT, '.git')):
            subprocess.run(['git', 'mv', m['old'], m['new']], cwd=rc.ROOT, check=True)
        else:
            os.rename(old, new)
        done += 1
    print('Moved: %d files' % done)


def glossary_labels():
    """[(key, {language: label})] of the glossary terms, in file order."""
    full = os.path.join(rc.ROOT, GLOSSARY)
    doc = json.loads(io.open(full, encoding='utf-8').read())
    return [(term['key'], dict(term.get('label') or {})) for term in doc['terms']]


def record_glossary_renames(before):
    """Append a renames[] record for each label the apply changed.

    Why: appendix A.2 step 3 of the NDD review standard keeps the former name
    of a renamed term in renames[], so a former name is never taken again for
    another thing (JDG-4817). Only a changed label is recorded; a term whose
    key alone changed keeps its label (a state name such as hidden).
    """
    full = os.path.join(rc.ROOT, GLOSSARY)
    text = io.open(full, encoding='utf-8').read()
    doc = json.loads(text, object_pairs_hook=collections.OrderedDict)
    if len(doc['terms']) != len(before):
        raise SystemExit('the glossary gained or lost a term during the apply')
    recorded = 0
    for term, (old_key, old_label) in zip(doc['terms'], before):
        group = group_of(old_key)
        if group is None:
            continue
        for language in ('en', 'ja'):
            old = old_label.get(language)
            new = (term.get('label') or {}).get(language)
            if old is None or old == new:
                continue
            reason = collections.OrderedDict([
                ('en', 'The owner ruled that the code calls the screen thing by its screen name '
                       '(BGQA123 question %d; CR-938).' % QUESTION[group]),
                ('ja', u'コードの中でも画面の物を画面の名で呼ぶと、持ち主が裁定した'
                       u'（BGQA123 の問 %d。CR-938）。' % QUESTION[group])])
            term.setdefault('renames', []).append(collections.OrderedDict([
                ('from', old), ('version', 'CR-938'), ('reason', reason),
                ('basis', [BASIS[group]]), ('xLanguage', language)]))
            recorded += 1
    if recorded:
        io.open(full, 'w', encoding='utf-8', newline='\n').write(
            json.dumps(doc, ensure_ascii=False, indent=1) + '\n')
    print('Glossary renames recorded: %d' % recorded)


def apply(group=None):
    if survey():
        sys.stdout.write('REFUSED: undecided tokens (run --survey)\n')
        return 1
    if check(group):
        sys.stdout.write('REFUSED: --check found problems\n')
        return 1
    table = renames(group)
    before = glossary_labels()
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
        if rc.is_generated(path, text.replace('\r\n', '\n')) or is_document(path, text):
            continue
        here = [r for r in table if in_scope(r, path)]
        if not here:
            continue
        hits = []
        lines = text.split('\n')
        for at, line in enumerate(lines):
            swaps = {}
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
    record_glossary_renames(before)
    move_files(group)
    return 0


def left(group=None):
    olds = set(r['old'] for r in rows(group))
    found = collections.defaultdict(collections.Counter)
    for path, text in hand_files().items():
        for token in base.TOKEN.findall(text):
            if token in olds:
                found[token][path] += 1
    total = 0
    for token in sorted(found):
        hits = found[token]
        total += sum(hits.values())
        print('%-48s %5d in %3d files: %s' % (token, sum(hits.values()), len(hits), ', '.join(sorted(hits)[:6])))
    print('Left: %d occurrences of %d names' % (total, len(found)))
    return 0


def main(argv):
    if '--root' in argv:
        rc.set_root(argv[argv.index('--root') + 1])
    group = argv[argv.index('--group') + 1] if '--group' in argv else None
    if group is not None and group not in GROUPS:
        sys.stdout.write('--group is one of %s\n' % ', '.join(GROUPS))
        return 2
    if '--survey' in argv:
        return survey()
    if '--check' in argv:
        return check(group)
    if '--apply' in argv:
        return apply(group)
    if '--left' in argv:
        return left(group)
    sys.stdout.write(__doc__)
    return 2


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
