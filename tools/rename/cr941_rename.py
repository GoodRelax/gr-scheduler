# -*- coding: utf-8 -*-
"""Survey, check and apply the CR-941 renames (BGQA125 questions 1 and 2).

    PYTHONIOENCODING=utf-8 python tools/rename/cr941_rename.py --check
    PYTHONIOENCODING=utf-8 python tools/rename/cr941_rename.py --survey
    PYTHONIOENCODING=utf-8 python tools/rename/cr941_rename.py --apply
    (any mode) --group Q1    only the question 1 rows (JDG-4918)
    (any mode) --group Q2    only the question 2 rows (JDG-4919)
    (any mode) --root <dir>  work on another copy of the tree

Reads docs/review/cr-941-rename-map.tsv, docs/review/cr-941-related.tsv and
docs/review/cr-941-file-moves.tsv. Everything else is cr933_rename.py, as
cr939_rename.py uses it: the token reading, the live files, the scope and keep
columns, the four --check refusals and --apply's refusal while a related
identifier is UNDECIDED. This tool changes these things only:

  * the tables it reads, and --group;
  * check 4 holds this table against the three earlier tables (CR-930,
    CR-933, CR-939), and against the CR-938 table when the tree has it. A
    row whose note names CR-938 is exempt from the CR-938 half: CR-938 and
    this CR rename FieldEditNotice and its kin, and the rows hold both the
    CR-938 old names and the CR-938 new names, so either order ends at the
    CR-941 name (CR-941 section 5);
  * a line of glossary.json that records a former name (`"from": "..."`) is
    never changed, whatever the row: the record keeps the old name;
  * CONTEXT_KEEPS: a line that is word for word the same as a line the row
    must rename, told apart only by the lines after it (the two published
    entries named WriteMoment), is hidden from --apply and put back after it;
  * --apply moves the files of cr-941-file-moves.tsv first (git mv, a row
    whose old path is absent is passed over), and afterwards records the
    glossary renames (renames[] of each term whose label the apply changed),
    merges the term taskVisual into taskStyleType (the code type takes the
    GRS JSON name TaskStyle, K3) and gives armModeStateMachineNotArmed the
    label notArmed (K17).

The generated files are rewritten afterwards by `npm run gen` (CR-941
section 4); this tool never edits them.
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
import cr933_rename as tool  # noqa: E402
import rename_common as rc  # noqa: E402

tool.MAP_TSV = 'docs/review/cr-941-rename-map.tsv'
tool.RELATED_TSV = 'docs/review/cr-941-related.tsv'
MOVES_TSV = 'docs/review/cr-941-file-moves.tsv'
EARLIER_TABLES = ('docs/review/cr-930-rename-map.tsv', 'docs/review/cr-933-rename-map.tsv',
                  'docs/review/cr-939-rename-map.tsv')
CR938_TABLE = 'docs/review/cr-938-rename-map.tsv'
GROUPS = ('Q1', 'Q2')
GLOSSARY = 'docs/spec/_source/glossary.json'
# A former name in renames[] of a glossary term: a record, never renamed.
FORMER_NAME_LINE = r'^\s*"from": "'
# The rulings of BGQA125 that the renames of each group apply (rulings.md).
BASIS = {'Q1': 'JDG-4918', 'Q2': 'JDG-4919'}
QUESTION = {'Q1': 1, 'Q2': 2}
VERSION = 'CR-941'
# (path, the whole line, a marker in the next lines, why the line is kept).
# Two components publish an entry named WriteMoment: ApplyDocumentChange (the
# write readiness of BGQA125 question 2, renamed) and DocumentCodec (the moment
# a saved file is written, saved-file-encoding.ts, kept). Only the note under
# the name tells the two entries apart.
CONTEXT_KEEPS = (
    ('docs/spec/_source/published-entries.json', '     "name": "WriteMoment",', 'exportedText',
     'the DocumentCodec entry: the moment a saved file is written, not the write readiness'),
)
CONTEXT_REACH = 8

_all_rows = tool.rows
_hand_files = tool.hand_files


def hand_files():
    """cr933's hand files, less the former-name lines of the glossary.

    Why: --apply never changes a `"from": "..."` line, so --check must not
    count the old names those records hold (after CR-938 the glossary records
    FieldEditNotice as the former name of FieldEditNotification, and check 2
    would read the record as a second old name of FieldEditPhaseChange).
    """
    out = _hand_files()
    if GLOSSARY in out:
        former = re.compile(FORMER_NAME_LINE)
        out[GLOSSARY] = '\n'.join(line for line in out[GLOSSARY].split('\n') if not former.search(line))
    return out


tool.hand_files = hand_files
_check_930 = tool.check
_apply = tool.apply


def _rows_of(group):
    def rows():
        out = []
        for r in _all_rows():
            if group is not None and r.get('group') != group:
                continue
            keep = r.get('keep') or ''
            r['keep_re'] = re.compile('(?:%s)|%s' % (keep, FORMER_NAME_LINE) if keep else FORMER_NAME_LINE)
            out.append(r)
        return out
    return rows


def check():
    """cr933's checks 1 to 4 (4 against CR-930), then check 4 against the other tables."""
    tool.CR930_MAP_TSV = EARLIER_TABLES[0]
    status = _check_930()
    table = tool.rows()
    problems = 0
    for path in EARLIER_TABLES[1:] + (CR938_TABLE,):
        earlier = base.read_tsv(path)
        if path == CR938_TABLE and not earlier:
            print('Against %s: not in this tree' % path)
            continue
        names = set(r['old'] for r in earlier) | set(r['new'] for r in earlier)
        clashes = sorted(set(
            name for r in table for name in (r['old'], r['new'])
            if name in names and not (path == CR938_TABLE and 'CR-938' in r.get('note', ''))))
        for name in clashes:
            print('4 %s is also in %s' % (name, path))
        print('Against %s: problems %d' % (path, len(clashes)))
        problems += len(clashes)
    return 1 if status or problems else 0


def moves():
    return base.read_tsv(MOVES_TSV)


def move_files(group=None):
    done = 0
    for r in moves():
        if group is not None and r['group'] != group:
            continue
        old = os.path.join(rc.ROOT, r['old'])
        if not os.path.exists(old):
            continue
        if os.path.exists(os.path.join(rc.ROOT, r['new'])):
            raise SystemExit('refused: %s already exists' % r['new'])
        if os.path.isdir(os.path.join(rc.ROOT, '.git')) or os.path.isfile(os.path.join(rc.ROOT, '.git')):
            subprocess.check_call(['git', 'mv', r['old'], r['new']], cwd=rc.ROOT)
        else:
            os.rename(old, os.path.join(rc.ROOT, r['new']))
        done += 1
    print('Moved: %d files' % done)


def _load_glossary():
    text = io.open(os.path.join(rc.ROOT, GLOSSARY), encoding='utf-8').read()
    return json.loads(text, object_pairs_hook=collections.OrderedDict)


def _write_glossary(doc):
    io.open(os.path.join(rc.ROOT, GLOSSARY), 'w', encoding='utf-8', newline='\n').write(
        json.dumps(doc, ensure_ascii=False, indent=1) + '\n')


def _record(term, old, language, group):
    reason = collections.OrderedDict([
        ('en', 'The owner ruled the name a first reader guesses from the name alone '
               '(BGQA125 question %d; CR-941).' % QUESTION[group]),
        ('ja', u'名だけを読んだ初見の AI が中身を当てる名に替えると、持ち主が裁定した'
               u'（BGQA125 の問 %d。CR-941）。' % QUESTION[group])])
    term.setdefault('renames', []).append(collections.OrderedDict([
        ('from', old), ('version', VERSION), ('reason', reason),
        ('basis', [BASIS[group]]), ('xLanguage', language)]))


def record_glossary_renames(before, group_of_label):
    """Append a renames[] record for each label the apply changed (NDD appendix A.2 step 3)."""
    doc = _load_glossary()
    if len(doc['terms']) != len(before):
        raise SystemExit('the glossary gained or lost a term during the apply')
    recorded = 0
    for term, (_old_key, old_label) in zip(doc['terms'], before):
        for language in ('en', 'ja'):
            old = old_label.get(language)
            new = (term.get('label') or {}).get(language)
            if old is None or old == new:
                continue
            group = group_of_label.get(old)
            if group is None:
                raise SystemExit('label %r of %s changed, but no row of the table names it' % (old, term['key']))
            _record(term, old, language, group)
            recorded += 1
    _write_glossary(doc)
    print('Glossary renames recorded: %d' % recorded)


def merge_task_visual():
    """K3: the code type TaskVisual takes the GRS JSON name TaskStyle (glossary taskStyleType).

    The term taskVisual said "the code still uses this earlier name of
    TaskStyle"; after the rename the code uses TaskStyle, so the term goes and
    taskStyleType keeps TaskVisual as a former name (JDG-4817).
    """
    doc = _load_glossary()
    keys = [t['key'] for t in doc['terms']]
    if 'taskVisual' not in keys:
        print('Glossary merge taskVisual -> taskStyleType: already done')
        return
    gone = doc['terms'][keys.index('taskVisual')]
    target = doc['terms'][keys.index('taskStyleType')]
    for language in ('en', 'ja'):
        _record(target, gone['label'][language], language, 'Q1')
    doc['terms'] = [t for t in doc['terms'] if t['key'] != 'taskVisual']
    _write_glossary(doc)
    print('Glossary merge taskVisual -> taskStyleType: 1 term')


def relabel_not_armed():
    """K17: the state's label is its code name notArmed, as every other state label is."""
    doc = _load_glossary()
    for term in doc['terms']:
        if term['key'] != 'armModeStateMachineNotArmed':
            continue
        changed = 0
        for language in ('en', 'ja'):
            old = term['label'][language]
            if old != 'notArmed':
                _record(term, old, language, 'Q1')
                term['label'][language] = 'notArmed'
                changed += 1
        _write_glossary(doc)
        print('Glossary label armModeStateMachineNotArmed -> notArmed: %d' % changed)
        return
    raise SystemExit('the glossary has no term armModeStateMachineNotArmed')


def hide_context_keeps():
    """Swap each CONTEXT_KEEPS line for a placeholder; return what put_back needs."""
    hidden = []
    for number, (path, line, marker, _why) in enumerate(CONTEXT_KEEPS):
        full = os.path.join(rc.ROOT, path)
        raw = io.open(full, 'rb').read().decode('utf-8')
        lines = raw.split('\n')
        hits = [at for at, one in enumerate(lines)
                if one.rstrip('\r') == line and any(marker in later for later in lines[at + 1:at + 1 + CONTEXT_REACH])]
        if len(hits) != 1:
            raise SystemExit('refused: %s holds %d lines %r followed by %r (wanted 1)' % (path, len(hits), line, marker))
        placeholder = '__CR941_CONTEXT_KEEP_%d__' % number
        original = lines[hits[0]]
        lines[hits[0]] = placeholder
        io.open(full, 'wb').write('\n'.join(lines).encode('utf-8'))
        hidden.append((full, placeholder, original))
    return hidden


def put_back(hidden):
    for full, placeholder, original in hidden:
        raw = io.open(full, 'rb').read().decode('utf-8')
        if raw.count(placeholder) != 1:
            raise SystemExit('the placeholder %s is lost in %s' % (placeholder, full))
        io.open(full, 'wb').write(raw.replace(placeholder, original).encode('utf-8'))


def apply(group=None):
    _text, undecided = tool.survey()
    if undecided:
        sys.stdout.write('REFUSED: %d undecided identifiers (run --survey)\n' % undecided)
        return 1
    if check():
        sys.stdout.write('REFUSED: --check found problems\n')
        return 1
    move_files(group)
    before = [(t['key'], dict(t.get('label') or {})) for t in _load_glossary()['terms']]
    group_of_label = dict((r['old'], r['group']) for r in tool.rows())
    hidden = hide_context_keeps() if group in (None, 'Q2') else []
    try:
        status = _apply()
    finally:
        put_back(hidden)
    if status:
        return status
    record_glossary_renames(before, group_of_label)
    if group in (None, 'Q1'):
        merge_task_visual()
        relabel_not_armed()
    return 0


def main(argv):
    if '--root' in argv:
        rc.set_root(argv[argv.index('--root') + 1])
    group = None
    if '--group' in argv:
        group = argv[argv.index('--group') + 1]
        if group not in GROUPS:
            sys.stdout.write('--group takes one of %s\n' % ', '.join(GROUPS))
            return 2
    tool.rows = _rows_of(group)
    tool.check = check
    if '--apply' in argv:
        return apply(group)
    return tool.main([a for a in argv if a not in ('--group',) + GROUPS])


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
