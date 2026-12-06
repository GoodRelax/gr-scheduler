# -*- coding: utf-8 -*-
"""row-id-prefixes.json -> docs/spec/_assets/tbl-row-id-prefixes.md

row-id-prefixes.json is the manuscript for what a row-ID prefix MEANS. EDIT
THAT. This file prints it as the document the specification carries, and
_assets/tbl-row-id-prefixes.md is a generated artifact: a hand edit to it is
overwritten, and --check catches one before it can be committed.

    python row_id_prefixes_json_to_md.py           rebuild the document
    python row_id_prefixes_json_to_md.py --check   exit 1 if the file differs

⭐ THE MANUSCRIPT HOLDS NO ROSTER, and that is the whole point (CR-371). Which
prefixes exist, where each one is defined and how many rows it has are read on
every run out of FOUR trees (the fourth scoped, see SCOPED_TREES) -- every `| XX-n |` row of their Markdown and the
表 caption it sits under. The manuscript holds the meanings, the walk holds the
numbers, and joining them IS the check:

    used by a tree, absent from the json        -> an unregistered prefix
    written in the json, used by no tree        -> a dead registration
    defined in two trees, undeclared            -> a collision
    declared a mirror, holding ids the owner
      never defined                             -> not a mirror

⛔ All of them exit 1. Nothing else checks this; `npm run gen:check` is where
it lands.

⛔⚠️ THE WALK COVERS SEVERAL TREES BECAUSE A COLLISION SPANS THEM. A prefix can
name a row of the specification AND a row of a ledger, and a register that
walked docs/spec alone could not see the second one: it would report green on
the very collision, and a classifier built on that spelling can strip live
pointers out of src/.

⭐ A MIRROR IS A TESTED CLAIM. The ledger records work about rows the
specification defines -- its UF-32 IS the specification's UF-32 -- so
`xMirroredIn` is held against the ids: every id in the mirroring tree must be
one the owner defines. That test separates a real mirror, with not one foreign
id, from a prefix that means two different things.

⭐ `section` IS A TESTED CLAIM TOO. The NDD review standard (appendix A.6,
'List of JSON Keys') makes `section` a required key of the ID registry. The
manuscript writes the one place that defines the rows; the walk must find the
owner tree defining rows of the prefix there, and fails the run when it does
not. The walk still prints every table and counts the rows: the manuscript
names the home, the walk proves it and finds the rest.

⭐ KEYS. prefix / standsFor / meaning / section are the standard's keys; every
key the project adds starts with `x` (xOwner, xMirroredIn, xPending,
xCollisionsSuppressed), as the standard requires. row-id-prefixes.schema.json
holds the shape.


⚠️ docs/spec/output/ is NOT walked. It is an untracked StrictDoc export: its
copies of the manuscripts would double every count and it goes stale between
runs.

⚠️ A ROW ID MAY BE WRAPPED. `| **`S-1`** |`, `| `S-1` |` and `| S-1 |` all
occur, and the number may carry a letter (`PTD-4a`). The pattern below matches
all of them and anchors on the FIRST cell, so a row that MENTIONS `MK-9a` in
its prose is not read as defining it.

⚠️ A CAPTION OWNS THE NEXT TABLE BLOCK, not every block that follows it. One
table of 01-04-requirements.md (the four SP rows under FR-083) carries no
caption at all, and taking the nearest caption above would have filed those
rows under 表 T-012, which belongs to SH. A captionless block is printed as
the requirement it sits under -- or, where there is no UID either (the ledger
and the rules number nothing), as the file it stands in -- instead of being
given someone else's number.

Run with PYTHONIOENCODING=utf-8.
"""
import io
import json
import os
import re
import sys

from spec_md_printing import say, separate_tables, broken_prose, broken

HERE = os.path.dirname(os.path.abspath(__file__))
SPEC = os.path.dirname(HERE)
ROOT = os.path.dirname(os.path.dirname(SPEC))
sys.path.insert(0, os.path.join(ROOT, 'tools'))
import spec_files  # noqa: E402
ASSETS = os.path.join(SPEC, '_assets')
SRC = os.path.join(HERE, 'row-id-prefixes.json')
SCHEMA = os.path.join(HERE, '..', '..', 'development-rules', 'manuscript-schemas', 'row-id-prefixes.schema.json')
OUT = os.path.join(ASSETS, 'tbl-row-id-prefixes.md')

LANG = 'ja'

# The trees a row ID can be defined in: the key the manuscript writes, the
# folder it stands for, and the word the document prints for it.
TREES = [
    ('spec', 'docs/spec', u'仕様書'),
    ('records', 'docs/development-records', u'台帳'),
    ('rules', 'docs/development-rules', u'規則'),
    ('review', 'docs/review', u'レビュー'),
]
TREE_WORD = dict((key, word) for key, _, word in TREES)

# ⚠️ A SCOPED TREE counts only the prefixes the registry gives it (xOwner or
# xMirroredIn). docs/review holds the review reports, where rule 07 writes
# one RVF row per finding, and also years of working notes numbered ad hoc
# (A-1, C-3, ...); those are not row IDs of the documentation, so the walk
# neither registers nor faults them.
SCOPED_TREES = ('review',)

# Folders that are not manuscripts. docs/development-records/owner-qa holds the
# owner's Q&A sheets (GQA, owner 2026-12-06); their option tables quote rows of
# the specification and define none.
SKIP_DIRS = ('output', '__pycache__', 'owner-qa')

# Files that are verbatim copies of an external master, not manuscripts of
# this repository: their example tables ("FR-012", "CH-001") define no row of
# GRS. The ANMS v0.36 template copy (2026-11-24, plan B1) is one.
SKIP_FILES = ('docs/development-rules/08-spec-template/anms-v036-ja.md',)

# The ids the specification retired on purpose (.claude/skills/spec-graph-check/
# retired.py, a module that holds data and nothing else). A ledger row about a
# retired id records a row the owner DID define, so it is no second meaning.
RETIRED_PY = os.path.join(ROOT, '.claude', 'skills', 'spec-graph-check', 'retired.py')


def retired_ids():
    """The burned seats, or none when the module is absent."""
    if not os.path.exists(RETIRED_PY):
        return set()
    space = {}
    with io.open(RETIRED_PY, encoding='utf-8') as f:
        exec(compile(f.read(), RETIRED_PY, 'exec'), space)
    return set(space.get('RETIRED', ()))

# The first cell of a table row, wrapped however the manuscripts wrap it.
ROW = re.compile(r'^\|\s*(?:\*\*)?`?([A-Z][A-Za-z]*)-(\d+[a-z]?)`?(?:\*\*)?\s*\|')
# 「**表 T-023a — ポインターを押したときの判定順序**」
CAPTION = re.compile(u'^\\*\\*表\\s+([A-Za-z0-9\\-]+)\\s*(?:—|--)')
# 「**UID**: FR-083」 -- what a captionless table is printed as.
UID = re.compile(r'^\*\*UID\*\*:\s*(\S+)')

JOIN = u' ／ '                       # the separator the tables join with
NO_TABLE = u'—'                     # an empty cell
PENDING_CELL = u'—（登録のみ）'    # registered, no rows yet

# The trees, as the document names them.
TREE_LIST = JOIN.join(u'%s（`%s`）' % (word, tree)
                      for _, tree, word in TREES)


def manuscripts(tree):
    """Every Markdown file of one tree, minus the generated export."""
    out = []
    for base, dirs, names in os.walk(os.path.join(ROOT, *tree.split('/'))):
        dirs[:] = [d for d in dirs if d not in SKIP_DIRS]
        for name in spec_files.listed_names(base, sorted(names)):
            path = os.path.join(base, name)
            relative = os.path.relpath(path, ROOT).replace(os.sep, '/')
            if name.endswith('.md') and relative not in SKIP_FILES:
                out.append(path)
    return sorted(out)


def read(path):
    """A manuscript's lines, whatever line ending it was written with."""
    return spec_files.read_spec_file(path) \
        .replace('\r\n', '\n').split('\n')


def walk(tree):
    """One tree's roster: prefix -> {'tables': [...], 'rows': n, 'ids': set}.

    ⚠️ A fenced block is skipped. Chapter 5.3 draws its directory tree inside
    one and a line of it can start with `|`.
    """
    tables = {}
    rows = {}
    ids = {}
    for path in manuscripts(tree):
        where = os.path.relpath(path, ROOT).replace('\\', '/')
        pending = None          # a caption waiting for its table
        current = None          # the caption of the block being read
        uid = None
        in_block = False
        fenced = False
        for line in read(path):
            stripped = line.strip()
            if stripped.startswith('```'):
                fenced = not fenced
                continue
            if fenced:
                continue
            found = UID.match(stripped)
            if found:
                uid = found.group(1)
            found = CAPTION.match(stripped)
            if found:
                pending = found.group(1)
                in_block = False
                continue
            if stripped.startswith('|'):
                if not in_block:
                    in_block = True
                    if pending:
                        current = pending
                    elif uid:
                        current = 'UID:%s' % uid
                    else:
                        current = 'FILE:%s' % where
                    pending = None
                found = ROW.match(stripped)
                if found:
                    prefix = found.group(1)
                    rows[prefix] = rows.get(prefix, 0) + 1
                    ids.setdefault(prefix, set()).add(
                        '%s-%s' % (prefix, found.group(2)))
                    seen = tables.setdefault(prefix, [])
                    if current not in seen:
                        seen.append(current)
                continue
            if stripped:
                in_block = False
    return {p: {'tables': tables[p], 'rows': rows[p], 'ids': ids[p]}
            for p in rows}


def walk_all(doc):
    """Every tree's roster, keyed by the name the manuscript writes. A scoped
    tree keeps only the prefixes the registry gives it."""
    out = {}
    for key, tree, _ in TREES:
        found = walk(tree)
        if key in SCOPED_TREES:
            given = set(e['prefix'] for e in doc['prefixes']
                        if e.get('xOwner') == key
                        or key in e.get('xMirroredIn', []))
            found = dict((p, v) for p, v in found.items() if p in given)
        out[key] = found
    return out


def where_used(rosters, prefix):
    """Which trees define rows of this prefix, in the order TREES lists."""
    return [key for key, _, _ in TREES if prefix in rosters[key]]


def tables_cell(entry, found):
    """Where the OWNER tree defines this prefix's rows.

    ⭐ READ FROM THE MANUSCRIPTS, never from the json. A prefix whose numbering
    is split over several tables prints all of them: that is one run of numbers
    divided by subject, not one spelling meaning several things.
    """
    if found is None:
        return PENDING_CELL if entry.get('xPending') else NO_TABLE
    out = []
    for name in found['tables']:
        if name.startswith('UID:'):
            # A table with no caption. It is printed as the requirement it
            # sits under, because giving it the number above it would hand
            # these rows to a table that does not own them.
            out.append(u'—（`%s` の無題の表）' % name[4:])
        elif name.startswith('FILE:'):
            # No caption and no UID either -- the ledger and the rules number
            # nothing, so the file IS the locator.
            out.append('`%s`' % name[5:])
        else:
            out.append('`%s`' % name)
    return JOIN.join(out)


def spot(name):
    """One location, spelled for a MESSAGE rather than for the document.

    The walk marks a captionless block with `UID:` or `FILE:` so the printed
    cell can choose its wording; a problem message wants neither marker.
    """
    if name.startswith('UID:'):
        return 'an untitled table under %s' % name[4:]
    if name.startswith('FILE:'):
        return name[5:]
    return name


def spots(found):
    return ', '.join(spot(name) for name in found['tables'])


def section_of(name):
    """One location as the manuscript's `section` spells it: a table id, the
    UID an untitled table stands under, or a file path."""
    if name.startswith('UID:') or name.startswith('FILE:'):
        return name.split(':', 1)[1]
    return name


def schema_problems(doc):
    """Soft dependency, as in state_machines_json_to_md.py: a machine without
    a validator must still be able to build the specification."""
    try:
        import jsonschema
    except ImportError:
        say('NOTE     jsonschema is not installed, so '
            'row-id-prefixes.schema.json was not enforced this run')
        return []
    schema = json.load(io.open(SCHEMA, encoding='utf-8'))
    validator = jsonschema.Draft202012Validator(schema)
    out = []
    for e in sorted(validator.iter_errors(doc), key=lambda e: list(e.path)):
        message = e.message if len(e.message) <= 160 else e.message[:157] + '...'
        out.append('%s: %s' % ('/'.join(str(x) for x in e.path) or '(root)',
                               message))
    return out


def rows_cell(entry, found):
    return '0' if found is None else str(found['rows'])


def owner_cell(entry, rosters, suppressed):
    """The tree that owns the prefix, and what else holds rows of it.

    ⭐ THE SUPPRESSED COLLISIONS ARE PRINTED HERE, not only in the manuscript:
    a debt nobody can see in the document is a debt nobody pays.
    """
    out = TREE_WORD[entry['xOwner']]
    extra = []
    for key in where_used(rosters, entry['prefix']):
        if key == entry['xOwner']:
            continue
        rows = rosters[key][entry['prefix']]['rows']
        if key in entry.get('xMirroredIn', []):
            extra.append(u'%sにも %d 行。コピーとして申告済み'
                         % (TREE_WORD[key], rows))
        else:
            extra.append(u'⛔ %sにも %d 行。別物であり、'
                         u'%s から抑止している'
                         % (TREE_WORD[key], rows,
                            suppressed[entry['prefix']]['since']))
    if extra:
        out += u'（%s）' % u'、'.join(extra)
    return out


def build(doc, rosters, suppressed):
    """The document, as it is written out."""
    out = [
        '# 行 ID の接頭辞 — 登録簿',
        '',
        '**UID**: DOC-TBL-ROW-ID-PREFIXES',
        '**Version**: 0.2',
        '',
        '> ⛔ 本書は生成物である。手で直さない —— 直しても次の `npm run gen` で消える。',
        '> **行 ID の接頭辞の唯一の正は `_source/row-id-prefixes.json` である。**'
        ' 本書はそれを `_source/row_id_prefixes_json_to_md.py` が印字したものである。',
        '> ⚠️ **行数は登録簿の中に無い** —— `docs/spec`、`docs/development-records`、`docs/development-rules`、`docs/review` の'
        ' 4 つの木を毎回歩いて数えるので、'
        '**`01-04-requirements.md` など原稿が動けば本書も動く。**',
        '> **作り直す**: `npm run gen` ／ **ズレを検出する**: `npm run gen:check`。',
        '',
        '本書は表の行 ID の接頭辞の全数である。'
        '`1.12 Notation` がここを指す。',
        '',
        '⭐ **`接頭辞` `元の語` `何を指すか` `持ち主` と、行を定義する場所 1 つ（キー `section`）は原稿（`_source/row-id-prefixes.json`）が持つ。'
        '`定義する表` の全部と `行数` は生成のたびに文書の木を歩いて数える。**'
        ' 原稿は員数を持たない —— 持たせると、表が動いたときに黙ってずれる側ができる。'
        ' `section` は歩いた結果と突き合わせるので、黙ってはずれない。',
        '',
        '⭐ **歩く木は 4 つである** —— %s。'
        ' ⚠️ レビュー（`docs/review`）は、登録簿がその木を持ち主かコピーにした接頭辞（`RVF`）だけを数える —— '
        'その木の作業の記録が振った番号（`A-1` など）は文書の行 ID ではないからである。'
        '⛔ **1 つでは足りない** —— 同じ綴りが仕様書と台帳で別のものを指す形こそが、'
        '本登録簿の作られた理由だからである。' % TREE_LIST,
        '',
        '⛔ **次の 5 つを `npm run gen` が拒む（MUST）。** 別の検査は無い。',
        '',
        '| # | 拒むもの |',
        '| --- | --- |',
        '| 1 | 木が使っていて、登録の無い接頭辞 |',
        '| 2 | 登録が在って、どの木も使っていない接頭辞 |',
        '| 3 | 2 つ以上の木が行を定義していて、コピーとして申告されていない接頭辞 |',
        '| 4 | コピーと申告しながら、持ち主が定義していない綴りを持つ接頭辞 |',
        '| 5 | `section` が、持ち主の木が行を定義していない場所を指す接頭辞 |',
        '',
        '⭐ **「コピー」は申告ではなく検査である。**'
        '台帳が持ち主の行について記録を書くとき、その綴りは持ち主が定義したものに限る。'
        '1 つでも持ち主の知らない綴りを持てば、それはコピーではなく別物である。',
        '',
        '⚠️ **`元の語` が空の行は、綴りの由来を文書から読み取れなかったことを言う。**'
        ' 推測で埋めてはならない（MUST NOT） —— もっともらしい展開は、本登録簿が取り除こうとしている誤りそのものである。',
        '',
        '⚠️ **`定義する表` が「登録のみ」の行は、行が書かれる前に登録した接頭辞である。**'
        ' 死んだ登録としては数えない。',
        '',
        '**行 ID の接頭辞**',
        '',
        '| 接頭辞 | 元の語 | 何を指すか | 持ち主 | 定義する表 | 行数 |',
        '| --- | --- | --- | --- | --- | --- |',
    ]
    for entry in doc['prefixes']:
        found = rosters[entry['xOwner']].get(entry['prefix'])
        out.append('| `%s` | %s | %s | %s | %s | %s |' % (
            entry['prefix'],
            entry['standsFor'] or NO_TABLE,
            broken(entry['meaning'][LANG]),
            owner_cell(entry, rosters, suppressed),
            tables_cell(entry, found),
            rows_cell(entry, found),
        ))
    out.append('')
    out.extend(suppression_block(doc, rosters))
    return '\n'.join(out)


def suppression_block(doc, rosters):
    """The collisions the register is holding open, printed in full.

    ⛔ A DEBT, NOT A PERMISSION. Each one names the day it was written and what
    removes it, so a reader can count them and see that the count is not
    supposed to stay where it is.
    """
    held = doc.get('xCollisionsSuppressed', [])
    if not held:
        return []
    out = [
        '**⛔ 抑止している衝突 —— %d 件**' % len(held),
        '',
        '同じ綴りが 2 つの木で別のものを指しており、'
        'まだ直っていないものである。'
        '⛔ **これは借りであって、許可ではない。**'
        ' 直った日に原稿から消す —— 消し忘れは、衝突が解けた時点で生成器が赤にする。',
        '',
        '| 接頭辞 | 立っている木 | 行数 | いつから | なぜ | 何が外すか |',
        '| --- | --- | --- | --- | --- | --- |',
    ]
    for item in held:
        counts = []
        for key in item['trees']:
            rows = rosters[key].get(item['prefix'], {}).get('rows', 0)
            counts.append('%s %d' % (TREE_WORD[key], rows))
        out.append('| `%s` | %s | %s | %s | %s | %s |' % (
            item['prefix'],
            JOIN.join(TREE_WORD[k] for k in item['trees']),
            JOIN.join(counts),
            item['since'],
            broken(item['why'][LANG]),
            broken(item['until'][LANG]),
        ))
    out.append('')
    return out


def problems(doc, rosters, suppressed):
    """Everything that must hold before a single byte is written.

    ⛔ These messages ARE the check CR-371 asked for. Each names the prefix and
    says which side is wrong, because the repair differs: an unregistered
    prefix needs a meaning written, a dead registration needs the entry struck,
    a collision needs a rename or a ruling, and a false mirror needs the claim
    withdrawn.
    """
    found = []
    seen = set()
    for entry in doc['prefixes']:
        prefix = entry['prefix']
        if prefix in seen:
            found.append('%s is registered more than once' % prefix)
        seen.add(prefix)
        for lang in ('en', LANG):
            if lang not in entry.get('meaning', {}):
                found.append('%s has no meaning in %s' % (prefix, lang))
        owner = entry.get('xOwner')
        if owner not in TREE_WORD:
            found.append('%s names an owner tree nobody walks: %r' % (prefix, owner))
            continue
        used = where_used(rosters, prefix)
        if entry.get('xPending'):
            if used:
                found.append(
                    '%s is marked pending but %s -- strike the flag, the wave '
                    'it was waiting for has landed'
                    % (prefix, ' and '.join(
                        '%s already defines %d row(s) of it (%s)'
                        % (key, rosters[key][prefix]['rows'],
                           spots(rosters[key][prefix]))
                        for key in used)))
            continue
        if not used:
            found.append(
                '%s is registered and no tree uses it -- a dead registration. '
                'Strike it, or mark it "xPending": true if its rows are still '
                'to be written' % prefix)
            continue
        if owner not in used:
            found.append(
                '%s is registered as owned by %s, which defines no row of it; '
                'its rows stand in %s. Point `xOwner` at the tree that defines '
                'them' % (prefix, owner, ', '.join(used)))
        else:
            # ⭐ THE SECTION IS TESTED, not believed: the walk must find the
            # owner defining rows of this prefix at the place it names.
            homes = [section_of(name)
                     for name in rosters[owner][prefix]['tables']]
            if entry.get('section') not in homes:
                found.append(
                    '%s names section %r, but %s defines its rows at %s. '
                    'Point `section` at one of them'
                    % (prefix, entry.get('section'), owner, ', '.join(homes)))
        mirrors = entry.get('xMirroredIn', [])
        for key in mirrors:
            if key not in TREE_WORD:
                found.append('%s claims a mirror in a tree nobody walks: %r'
                             % (prefix, key))
            elif key == owner:
                found.append('%s names its own owner as a mirror' % prefix)
            elif key not in used:
                found.append(
                    '%s is declared mirrored in %s, which holds no row of it '
                    '-- a dead mirror declaration. Strike it' % (prefix, key))
            else:
                # ⭐ THE MIRROR IS TESTED, not believed: a tree that records
                # the owner's rows may not hold a spelling the owner never
                # wrote. This is what tells a record apart from a collision.
                theirs = rosters[key][prefix]['ids']
                ours = rosters[owner][prefix]['ids'] if owner in used else set()
                foreign = sorted(theirs - ours - retired_ids())
                if foreign:
                    found.append(
                        '%s is declared a mirror in %s, but %d of its %d '
                        'id(s) there are ones %s never defines (%s%s) -- that '
                        'is not a record of the owner\'s rows, it is a second '
                        'meaning. Withdraw the claim and rule the collision'
                        % (prefix, key, len(foreign), len(theirs), owner,
                           ', '.join(foreign[:4]),
                           ', ...' if len(foreign) > 4 else ''))
        for key in used:
            if key == owner or key in mirrors:
                continue
            if prefix in suppressed and key in suppressed[prefix]['trees']:
                continue
            found.append(
                '%s is defined in %s (%d row(s)) as well as in %s (%d row(s)) '
                'and %s declares neither a mirror nor a suppression -- one '
                'spelling, two meanings, which is the defect this register '
                'exists to catch. Declare "xMirroredIn" if %s only records '
                'what %s defines, and rule the collision if it does not'
                % (prefix, key, rosters[key][prefix]['rows'], owner,
                   rosters[owner][prefix]['rows'] if owner in used else 0,
                   prefix, key, owner))
    for key, _, _ in TREES:
        for prefix in sorted(rosters[key]):
            if prefix not in seen:
                found.append(
                    '%s is used by %s (%d row(s) in %s) and is registered '
                    'nowhere -- an unregistered prefix. Add it to '
                    'row-id-prefixes.json with what its letters stand for and '
                    'what it indexes'
                    % (prefix, key, rosters[key][prefix]['rows'],
                       spots(rosters[key][prefix])))
    for item in doc.get('xCollisionsSuppressed', []):
        prefix = item['prefix']
        if prefix not in seen:
            found.append('%s is suppressed as a collision and is not '
                         'registered at all' % prefix)
            continue
        still = [k for k in item['trees'] if prefix in rosters[k]]
        if len(still) < 2:
            found.append(
                '%s is held as a suppressed collision, but it no longer '
                'stands in two of the named trees (%s). The suppression has '
                'outlived its reason -- strike it'
                % (prefix, ', '.join(still) or 'none'))
    return found


def refused_arguments(argv):
    """None when the arguments may run; else the exit code, after printing why.

    `--help` used to fall through to the default branch and REWRITE the
    document. Help and any unknown argument now return before anything is read.
    """
    if '-h' in argv or '--help' in argv:
        encoding = sys.stdout.encoding or 'utf-8'
        sys.stdout.write(__doc__.encode(encoding, 'replace').decode(encoding))
        return 0
    unknown = [one for one in argv if one != '--check']
    if unknown:
        say('unknown argument(s): %s -- nothing was written. Known: --check, '
            '--help' % ' '.join(unknown))
        return 2
    return None


def main():
    refused = refused_arguments(sys.argv[1:])
    if refused is not None:
        return refused
    doc = json.load(io.open(SRC, encoding='utf-8'))
    rosters = walk_all(doc)
    suppressed = dict((item['prefix'], item)
                      for item in doc.get('xCollisionsSuppressed', []))
    found = schema_problems(doc) or problems(doc, rosters, suppressed)
    if found:
        for p in found:
            say('  %s' % p)
        say('the documents and row-id-prefixes.json disagree; '
            'nothing was written')
        return 1
    built = broken_prose(separate_tables(build(doc, rosters, suppressed)))
    rel = os.path.relpath(OUT, ROOT).replace('\\', '/')
    counted = ', '.join(
        '%s %d/%d' % (key, len(rosters[key]),
                      sum(r['rows'] for r in rosters[key].values()))
        for key, _, _ in TREES)
    if '--check' in sys.argv:
        if not os.path.exists(OUT):
            say('PROBLEM  %s has not been written yet' % rel)
            return 1
        current = io.open(OUT, encoding='utf-8', newline='').read()
        # The document is written with LF; read it the same way.
        current = current.replace('\r\n', '\n')
        if current != built:
            say('DRIFTED  %s no longer matches row-id-prefixes.json or the '
                'documents it counts -- rerun row_id_prefixes_json_to_md.py'
                % rel)
            return 1
        say('OK       %s matches row-id-prefixes.json (%d registered; '
            'prefixes/rows walked: %s; %d collision(s) suppressed)'
            % (rel, len(doc['prefixes']), counted, len(suppressed)))
        return 0
    io.open(OUT, 'w', encoding='utf-8', newline='\n').write(built)
    say('wrote %s  (%d registered; prefixes/rows walked: %s; '
        '%d collision(s) suppressed)'
        % (rel, len(doc['prefixes']), counted, len(suppressed)))
    return 0


if __name__ == '__main__':
    sys.exit(main())
