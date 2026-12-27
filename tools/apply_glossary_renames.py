# -*- coding: utf-8 -*-
"""Apply the renames that glossary.json records to the specification and the tests.

The owner rules names; glossary.json records each rename in renames[] of the
term (NDD review standard, appendix A.2, step 2). A rename the specification
has not taken yet carries `xAppliedToSpec: false`. This tool replaces the
former name with the current one wherever the specification, its manuscripts
and the tests write it, and then drops the mark. Code and generated files cite
names by row id or are printed from the manuscripts, so `npm run gen` carries
the rename on after this tool (owner policy JDG-3836, JDG-3837).

    python tools/apply_glossary_renames.py record <rows.tsv>   record renames
    python tools/apply_glossary_renames.py apply [--key K]... [--list]
                                                               replace, drop the marks
    python tools/apply_glossary_renames.py apply --dry-run [--key K]... [--rows <rows.tsv>] [--list]
    python tools/apply_glossary_renames.py --check [--version V] [--list]
    python tools/apply_glossary_renames.py --self-test

record <rows.tsv>
    One rename per row, tab separated, with a header line:
        key  language  new  basis  reasonEn  reasonJa
    language is en (label.en) or ja (label.ja); basis is ruling ids separated
    by spaces. An optional column `old` names the former name of a label the
    dictionary ALREADY carries as `new` (CR-857 took the ruled name into the
    dictionary first): the label is left as it is and renames[] records
    {from: old}; several rows may give one term several former names (CR-855). The term's label takes the new name, and renames[] gets
    {from: the old label, version: CR-855, reason, basis, xAppliedToSpec: false}
    (xLanguage: en or ja says which label it was). Refused, with nothing written:
    an unknown key, a new name equal to the old one, a new name that is a
    former name of a term while a risk of collision or confusion remains (a
    former name is not reused for another term until no such risk remains:
    JDG-4817, rule 02 section 2.6; see REUSE below), a term in
    a frozen contract group (GRS JSON, document commands, Agent API: JDG-3807),
    a new name that writes a spelling the notation table stops (section 5
    of rule 02, the table check 32 reads; JDG-4641 -- ask the owner instead),
    and a new en label that makes a head pair (one name the leading words of
    another) missing from tools/name-head-pairs-baseline.tsv (tools/name_heads.py).
    The frozen contracts are renamed by tools/apply_contract_renames.py, only
    after the owner's ruling; it shares this tool's replacement code.

REUSE (JDG-4817; the worked case is JDG-4826, the pointer shape 円 made 0
    before the milestone shape takes 円 again)
    record takes a former name as a new name only when no risk of collision
    or confusion remains, read from the dictionary and the tree:
      - every rename away from the former name is applied (no
        xAppliedToSpec: false), so the old meaning is no longer pending;
      - no other term carries the former name as a label or written name;
      - the former name stands delimited in 0 places of the files below, of
        src/, of the frozen contracts, of README.md and README-ja.md, and of
        docs/guides, docs/about, docs/download, docs/grs-json-converter and
        tools/grs-json-converter/spec (the old meaning is written nowhere a
        person or an AI reads; the published release notes keep old names);
      - the row gives the reason for the reuse in reasonEn and reasonJa.
    Otherwise the row is refused with each reason that is left.

apply
    Replaces every former name of a pending rename in the files below, all
    renames in ONE pass (so X->Y and Y->Z never chain), then removes
    xAppliedToSpec from the applied renames. Run `npm run gen` afterwards.
    --key K (repeatable) applies only the pending renames of term K.
    Only the chosen renames are judged (BGQA87): a pending rename outside
    the choice never stops them. A chosen rename is HELD -- left pending,
    with every delimited place of its former name listed -- when two pending
    renames send its former name to two names (円 to 白抜きの円 and to
    塗りの円: a place does not say which one it means), or when another term
    still carries the former name, or when its new name is the former name
    of a pending rename left out of the choice (M -> N chosen, N -> O not:
    the written N and the N already there could no longer be told apart;
    choose both, and one pass applies them). The others are applied, and
    tools/rename/glossary-renames-applied.tsv gets a row for each, which
    --check reads. When every chosen rename is held, apply writes nothing and
    exits 1.
    Only a DELIMITED former name is replaced: inside `...`, "...", '...',
    a Japanese bracket pair, **...**, or a whole table cell | ... |. A former
    name that stands loose in a sentence is listed for a person to read
    (--list prints each place), because a loose word may mean something else.
    A row of tools/rename/glossary-rename-keeps.tsv (path, name, the whole
    line stripped, why) keeps that name on that line: apply leaves it and
    --check does not count it (a quote that means something else, such as
    the ruling text of S-143 that a test quotes as 上下左右). --check lists a
    row whose line is gone.
    TRAP (seen 2026-11-25): a test may quote, in quotes, a word that stands
    LOOSE in a spec sentence; apply then changes the test's quote but not the
    sentence. Run the tests that read the spec after apply, and put such a
    quote back (or rewrite the sentence) -- the failure names the row.

apply --dry-run
    Writes nothing. For each chosen rename it prints the delimited places
    apply would replace, the loose places a person reads (with the word each
    sits in: 暦 in 暦日), the places in src/, and whether it would be held.
    --rows <rows.tsv> tries renames that are not recorded yet, in the record
    columns (key language new basis, optional old), plus `keep` (words, by
    `;`, that contain the former name and stay: α 版) and `note`. A row with
    no key is a word of the prose (old is then needed); a row record would
    refuse is still counted, with the refusal as a note.

--check
    Counts the delimited former names still written in the files below, for
    every pending rename, every rename apply has listed in
    tools/rename/glossary-renames-applied.tsv (so a former name written back
    after apply turns it red), and, with --version V, for the renames of
    version V already applied. A former name that is now the new name of
    another applied rename (the middle of before -> middle -> after) is not
    counted: a place cannot say which of the two it means. Exit 1 when any remains or a rename is held (a two-way
    former name is a rename a person has still to make). Loose hits are
    counted, never failed. --list prints each place.

FILES (repository-relative)
    docs/spec/**/*.md except generated files (their head carries the
        generated-file sentence GENERATED_MARK) and docs/spec/output/
    docs/spec/_source/*.json except glossary.json and the frozen contracts
    tests/**/*.ts
    A rename of a term in a frozen contract group (GRS JSON, document
    commands, Agent API) is never applied here: CR-851 renames those
    names together with the code that writes them.
    src/ is read by --check only and reported: a former name written there by
        hand is a finding for a person (code cites names by row id).

Run with PYTHONIOENCODING=utf-8.
"""
import csv
import io
import json
import os
import re
import sys
from collections import Counter, OrderedDict

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import name_heads  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, 'tools'))
import spec_files  # noqa: E402
GLOSSARY = os.path.join(ROOT, 'docs', 'spec', '_source', 'glossary.json')
VERSION = 'CR-855'
CONTRACT_USES = ('grsJsonSchema', 'commandSchema', 'agentApi')
FROZEN = {'glossary.json', 'grs-document.schema.json', 'grs-commands.schema.json',
          'agent-api-members.json', 'document-commands.json'}
GENERATED_MARK = u'\u672c\u66f8\u306f\u751f\u6210\u7269\u3067\u3042\u308b'
OPENERS = u'`"\'\u300c'           # ` " ' and the Japanese opening bracket
CLOSERS = {u'`': u'`', u'"': u'"', u"'": u"'", u'\u300c': u'\u300d'}


def say(text):
    sys.stdout.write(text + '\n')


def read(path):
    return spec_files.read_spec_file(path)


def write(path, text):
    spec_files.write_spec_file(path, text)


def load_glossary():
    return json.loads(read(GLOSSARY))


def save_glossary(doc):
    write(GLOSSARY, json.dumps(doc, ensure_ascii=False, indent=1) + '\n')


def rel(path):
    return os.path.relpath(path, ROOT).replace('\\', '/')


def walk(top, suffix):
    for here, dirs, files in os.walk(top):
        dirs[:] = [d for d in dirs if d not in ('node_modules', 'output', '.git')]
        for name in sorted(spec_files.listed_names(here, files)):
            if name.endswith(suffix):
                yield os.path.join(here, name)


def is_generated(text):
    return GENERATED_MARK in '\n'.join(text.splitlines()[:15])


def target_files():
    """The files apply edits, in a stable order."""
    spec = os.path.join(ROOT, 'docs', 'spec')
    for path in walk(spec, '.md'):
        if not is_generated(read(path)):
            yield path
    source = os.path.join(spec, '_source')
    for name in sorted(os.listdir(source)):
        if name.endswith('.json') and name not in FROZEN:
            yield os.path.join(source, name)
    for path in walk(os.path.join(ROOT, 'tests'), '.ts'):
        yield path


def report_files():
    return list(walk(os.path.join(ROOT, 'src'), '.ts'))


# ---------------------------------------------------------------- the renames

def written_name(term):
    if 'xIdentifier' in term:
        return term['xIdentifier']
    if re.match(r'^[A-Za-z][A-Za-z0-9]*$', term['label']['en']):
        return term['label']['en']
    return term['key']


def current_name(term, rename):
    """The name a rename leads to: the label of its language for a label
    rename (xLanguage en or ja), the written name otherwise."""
    if rename.get('xLanguage') == 'ja':
        return term['label']['ja']
    if rename.get('xLanguage') == 'en':
        return term['label']['en']
    return written_name(term)


def is_contract(term):
    return any(u in term['xUses'] for u in CONTRACT_USES)


def chosen_renames(doc, version=None):
    """[(term, rename, old, new)] for the pending renames and, with a version,
    the applied renames of that version. A term of a frozen contract group
    is left out (CR-851 renames it with the code)."""
    chosen = []
    for term in doc['terms']:
        if is_contract(term):
            continue
        for rename in term.get('renames', []):
            pending = rename.get('xAppliedToSpec') is False
            if pending or (version and rename.get('version') == version):
                chosen.append((term, rename, rename['from'], current_name(term, rename)))
    return chosen


def names_in_use(doc, renamed):
    """{name: [keys]} of the names terms outside `renamed` carry today."""
    used = {}
    for term in doc.get('terms', []):
        if term['key'] in renamed:
            continue
        for name in {term['label']['en'], term['label']['ja'], written_name(term)}:
            used.setdefault(name, []).append(term['key'])
    return used


def mapping(chosen, doc=None):
    """{old: new}. Refuses a former name that two renames send to two names,
    and a former name another term still carries: one string would then name
    two things, and a blind replacement would rename the other one too. A
    person renames such a place by hand (its row id tells which thing)."""
    found, problems = OrderedDict(), []
    used = names_in_use(doc, {c[0]['key'] for c in chosen}) if doc else {}
    for term, _rename, old, new in chosen:
        if old == new:
            continue
        if old in found and found[old] != new:
            problems.append('former name %r leads to %r and to %r (term %s)'
                            % (old, found[old], new, term['key']))
        if old in used:
            problems.append('former name %r of %s is still the name of %s -- rename '
                            'by hand, by row id' % (old, term['key'], ', '.join(used[old])))
        found[old] = new
    return found, problems


# ---------------------------------------------------------- the replacement

def delimited_pattern(olds):
    """One regex for every delimited former name, longest first."""
    names = '|'.join(re.escape(o) for o in sorted(olds, key=len, reverse=True))
    return re.compile(
        u'(?P<open>[%s]|\\*\\*|\\| )(?P<name>%s)(?=(?P<close>[`"\'\u300d]|\\*\\*| \\|))'
        % (re.escape(OPENERS), names))


def closes(opening, closing):
    if opening == '**':
        return closing == '**'
    if opening == '| ':
        return closing == ' |'
    return CLOSERS.get(opening) == closing


def replace_text(text, names, pattern):
    """(new text, number of replacements). One pass: a replaced name is never
    read again, so renames cannot chain."""
    count = [0]

    def one(match):
        if not closes(match.group('open'), match.group('close')):
            return match.group(0)
        count[0] += 1
        return match.group('open') + names[match.group('name')]
    # The closing delimiter is only looked at, never consumed, so a cell
    # "| a | b |" lets its bar close one cell and open the next. One pass:
    # a replaced name is never read again, so renames cannot chain.
    text = pattern.sub(one, text)
    return text, count[0]


def loose_hits(text, olds, names):
    """[(line number, old)] for former names that stand outside delimiters."""
    hits = []
    pattern = delimited_pattern(olds)
    for number, line in enumerate(text.splitlines(), 1):
        stripped = pattern.sub(lambda m: m.group('open') + '\0'
                               if closes(m.group('open'), m.group('close')) else m.group(0), line)
        for old in olds:
            if re.search(r'(?<![A-Za-z0-9])%s(?![A-Za-z0-9])' % re.escape(old), stripped):
                hits.append((number, old))
    return hits


# ---------------------------------------------------------------- commands

def record(path):
    doc = load_glossary()
    rows = list(csv.DictReader(io.open(path, encoding='utf-8'), delimiter='\t'))
    problems, planned = plan_records(doc, rows)
    if problems:
        for p in problems:
            say('  ' + p)
        say('REFUSED  %d problem(s); glossary.json is unchanged' % len(problems))
        return 1
    write_records(planned)
    save_glossary(doc)
    say('OK       recorded %d rename(s) in glossary.json; next: apply' % len(planned))
    return 0


NOTATION_RULES = os.path.join(ROOT, 'docs', 'development-rules', '02-changing-the-spec.md')


def gated_spellings(lines=None):
    """(written, banned) of every 止める row of the notation table.

    The same table check 32 (style-checks.py) reads: section 5 of rule 02.
    JDG-4641: an owner's starred name was recorded as it was typed (配下を折り畳み)
    although JDG-1860 had settled 折りたたむ, so record refuses such a name
    before it reaches the dictionary, and the writer asks the owner instead.
    """
    if lines is None:
        with io.open(NOTATION_RULES, encoding='utf-8') as f:
            lines = f.read().splitlines()
    pairs, under = [], False
    for line in lines:
        if line.startswith('#'):
            if under and pairs:
                break
            under = '表記の表' in line
            continue
        if under and line.startswith('|'):
            cells = [c.strip() for c in line.strip().strip('|').split('|')]
            if len(cells) >= 4 and cells[3] == '止める' and ' ' not in cells[1]:
                pairs.append((cells[0], cells[1]))
    return pairs


def gated_in(name, pairs):
    """The (written, banned) pairs whose banned spelling the name writes."""
    found = []
    for written, banned in pairs:
        text, w, b = name, written, banned
        if b.isascii():
            text, w, b = text.lower(), w.lower(), b.lower()
        shields = w.startswith(b) and len(w) > len(b)
        at = text.find(b)
        while at >= 0:
            if not (shields and text.startswith(w, at)):
                found.append((written, banned))
                break
            at = text.find(b, at + 1)
    return found


OUTWARD_FOLDERS = (('docs', 'guides'), ('docs', 'about'), ('docs', 'download'),
                   ('docs', 'grs-json-converter'), ('tools', 'grs-json-converter', 'spec'))
OUTWARD_SUFFIXES = ('.md', '.html', '.json', '.xml')


def reuse_files():
    """The files a reuse reads beyond the files apply edits and src/: the
    frozen contracts (apply never replaces in them, yet a person and an AI
    read them), README.md, README-ja.md and the public pages and guides.
    glossary.json (it records the former names) and the release notes (a
    published note keeps the name it shipped with) are left out."""
    source = os.path.join(ROOT, 'docs', 'spec', '_source')
    files = [os.path.join(source, n) for n in sorted(FROZEN - {'glossary.json'})
             if os.path.isfile(os.path.join(source, n))]
    files += [os.path.join(ROOT, n) for n in ('README.md', 'README-ja.md')
              if os.path.isfile(os.path.join(ROOT, n))]
    for parts in OUTWARD_FOLDERS:
        top = os.path.join(ROOT, *parts)
        if os.path.isdir(top):
            files.extend(walk(top, OUTWARD_SUFFIXES))
    return files


def former_name_left(name):
    """How many delimited places still write name: the files apply edits,
    src/, and reuse_files() (the keep list is read, as --check reads it)."""
    names = OrderedDict([(name, name)])
    total = 0
    for files in (list(target_files()), report_files(), reuse_files()):
        per_file, _loose = scan(names, files, edit=False)
        total += sum(per_file.values())
    return total


def reuse_refusal(doc, term, new, row, count_left=None):
    """None when the former name `new` may name `term` again, else why not.
    The owner (JDG-4817): a former name is not reused for another term until
    no risk of collision or confusion remains. The risk is read from the
    dictionary and the tree (REUSE in the head of this file)."""
    retiring = [(t, r) for t in doc['terms'] for r in t.get('renames', []) if r['from'] == new]
    if not retiring:
        return None
    reasons = []
    pending = sorted({t['key'] for t, r in retiring if r.get('xAppliedToSpec') is False})
    if pending:
        reasons.append('the rename away from it is still pending (%s)' % ', '.join(pending))
    holders = sorted(t['key'] for t in doc['terms'] if t is not term and new in
                     {t['label'].get('en'), t['label'].get('ja'), written_name(t)})
    if holders:
        reasons.append('%s still carries it' % ', '.join(holders))
    left = (count_left or former_name_left)(new)
    if left:
        reasons.append('%d delimited place(s) still write it' % left)
    if not ((row.get('reasonEn') or '').strip() and (row.get('reasonJa') or '').strip()):
        reasons.append('the row gives no reason for the reuse in reasonEn and reasonJa (JDG-4826)')
    if not reasons:
        return None
    return ('%r is a former name of %s; a former name is reused only once no risk of collision '
            'or confusion remains (JDG-4817): %s' % (
                new, ', '.join(sorted({t['key'] for t, _r in retiring})), '; '.join(reasons)))


def plan_records(doc, rows, pairs=None, count_left=None):
    """(problems, planned) for record rows; nothing is changed here.
    count_left(name) counts the delimited places still writing a former name
    (former_name_left by default; the self-test passes its own)."""
    by_key = {t['key']: t for t in doc['terms']}
    former = {r['from'] for t in doc['terms'] for r in t.get('renames', [])}
    problems, planned = [], []
    for number, row in enumerate(rows, 2):
        key, language, new = row.get('key', ''), row.get('language', ''), row.get('new', '')
        term = by_key.get(key)
        basis = (row.get('basis') or '').split()
        if term is None:
            problems.append('line %d: no term %s' % (number, key))
            continue
        if language not in ('en', 'ja'):
            problems.append('line %d: language must be en or ja, not %r' % (number, language))
            continue
        if is_contract(term):
            problems.append('line %d: %s is in a frozen contract (JDG-3807); the owner '
                            'reopens the contract first' % (number, key))
            continue
        label = term['label'][language]
        given = (row.get('old') or '').strip()
        if given and label != new:
            problems.append('line %d: %s: old %r is given, but the label is %r, not the '
                            'new name %r -- leave old empty to rename the label'
                            % (number, key, given, label, new))
            continue
        old = given or label
        if not new or new == old:
            problems.append('line %d: %s: new name %r equals the old one' % (number, key, new))
            continue
        if any(r['from'] == old and r.get('xLanguage') == language
               for r in term.get('renames', [])):
            problems.append('line %d: %s: %r is already recorded as a former name'
                            % (number, key, old))
            continue
        if new in former:
            refusal = reuse_refusal(doc, term, new, row, count_left)
            if refusal:
                problems.append('line %d: %s: %s' % (number, key, refusal))
                continue
        if not basis or not all(re.match(r'^JDG-\d+$', b) for b in basis):
            problems.append('line %d: %s: basis needs ruling ids JDG-n' % (number, key))
            continue
        spelt = gated_in(new, gated_spellings() if pairs is None else pairs)
        if spelt:
            problems.append('line %d: %s: %r writes %s, which the notation table stops '
                            '(write %s; section 5 of rule 02). Do not record it: ask the '
                            'owner which ruling wins (JDG-4641)' % (
                                number, key, new, ' / '.join(b for _w, b in spelt),
                                ' / '.join(w for w, _b in spelt)))
            continue
        if not given and any(r.get('xAppliedToSpec') is False and r.get('xLanguage') == language
                             for r in term.get('renames', [])):
            problems.append('line %d: %s already has a pending %s rename' % (number, key, language))
            continue
        planned.append((term, language, old, new, basis, row))
    # The owner (2026-11-27): a new name is not the head of another name, nor
    # another name the head of it, unless the pair is in the baseline.
    for head, name in name_heads.new_pairs([p[3] for p in planned if p[1] == 'en']):
        problems.append('head pair not in %s: %s is the head of %s' % (
            rel(name_heads.BASELINE), name_heads.spell(head), name_heads.spell(name)))
    return problems, planned


def write_records(planned):
    for term, language, old, new, basis, row in planned:
        rename = OrderedDict([
            ('from', old), ('version', VERSION),
            ('reason', {'en': row.get('reasonEn') or 'The owner ruled the new name.',
                        'ja': row.get('reasonJa') or u'\u6301\u3061\u4e3b\u304c\u65b0\u3057\u3044\u540d\u3092\u88c1\u5b9a\u3057\u305f\u3002'}),
            ('basis', basis)])
        rename['xLanguage'] = language
        rename['xAppliedToSpec'] = False
        term['label'][language] = new
        term.setdefault('renames', []).append(rename)
        for b in basis:
            if b not in term.setdefault('checkedBasis', []):
                term['checkedBasis'].append(b)
        # A.2: a former name is kept in renames[], never also in avoid.
        avoid = term.get('avoid') or {}
        if old in avoid.get(language, []):
            avoid[language] = [a for a in avoid[language] if a != old]
            if not avoid[language]:
                del avoid[language]
            if not avoid:
                del term['avoid']


# ---------------------------------------------- places the keep list keeps

def keeps_file():
    return os.path.join(ROOT, 'tools', 'rename', 'glossary-rename-keeps.tsv')


def load_keeps():
    """{path: [(name, line, why)]} of tools/rename/glossary-rename-keeps.tsv.
    Why: a test may quote a former name that means something else there
    (fr-053 quotes the ruling text of S-143, not the pointer of PK-11). A
    row names the file, the name and the whole line (stripped) that keeps
    it; neither apply nor --check touches that name on that line. The list
    lives beside the tool because a comment in tests/ is ASCII only."""
    path = keeps_file()
    if not os.path.isfile(path):
        return {}
    keeps = {}
    with io.open(path, encoding='utf-8', newline='') as f:
        for row in csv.DictReader(f, delimiter='\t', quoting=csv.QUOTE_NONE):
            keeps.setdefault(row['path'], []).append((row['name'], row['line'], row.get('why', '')))
    return keeps


KEEPS = {}


def applied_file():
    return os.path.join(ROOT, 'tools', 'rename', 'glossary-renames-applied.tsv')


APPLIED_COLUMNS = ('key', 'language', 'from', 'to')


def load_applied():
    """[(key, language, from)] of tools/rename/glossary-renames-applied.tsv:
    the renames apply has applied since BGQA87. --check counts their former
    names with no --version, so a former name written back after apply turns
    it red. Renames applied before the list began are counted only with
    --version (their former names are common words in many places)."""
    path = applied_file()
    if not os.path.isfile(path):
        return []
    with io.open(path, encoding='utf-8', newline='') as f:
        return [(r['key'], r['language'], r['from'])
                for r in csv.DictReader(f, delimiter='\t', quoting=csv.QUOTE_NONE)]


def remember_applied(clean):
    """Add the renames apply has just applied to the list --check reads."""
    path = applied_file()
    known = set(load_applied())
    rows = [(t['key'], r.get('xLanguage', ''), old, new) for t, r, old, new in clean
            if old != new and (t['key'], r.get('xLanguage', ''), old) not in known]
    if not rows:
        return
    fresh = not os.path.isfile(path)
    if fresh and not os.path.isdir(os.path.dirname(path)):
        os.makedirs(os.path.dirname(path))
    with io.open(path, 'a', encoding='utf-8', newline='') as f:
        if fresh:
            f.write('\t'.join(APPLIED_COLUMNS) + '\n')
        for row in rows:
            f.write('\t'.join(row) + '\n')


def watched_renames(doc, chosen):
    """[(term, rename, old, new)] of the applied renames in the list, not
    already in chosen."""
    listed = set(load_applied())
    have = {id(c[1]) for c in chosen}
    found = []
    for term in doc['terms']:
        if is_contract(term):
            continue
        for rename in term.get('renames', []):
            if id(rename) in have or rename.get('xAppliedToSpec') is False:
                continue
            if (term['key'], rename.get('xLanguage', ''), rename['from']) in listed:
                found.append((term, rename, rename['from'], current_name(term, rename)))
    return found


def kept_lines(lines, path=None):
    """{line index: {names}} the keep list keeps in the file at path."""
    entries = KEEPS.get(rel(path), ()) if path else ()
    kept = {}
    if not entries:
        return kept
    for index, line in enumerate(lines):
        for name, whole, _why in entries:
            if line.strip() == whole:
                kept.setdefault(index, set()).add(name)
    return kept


def stale_keeps():
    """Rows of the keep list whose line no longer stands in its file."""
    stale = []
    for path, entries in KEEPS.items():
        full = os.path.join(ROOT, path)
        lines = {l.strip() for l in read(full).splitlines()} if os.path.isfile(full) else set()
        stale.extend('%s %s' % (path, name) for name, whole, _why in entries if whole not in lines)
    return stale


def replace_kept(text, names, pattern, path=None):
    """replace_text, except the names the keep list keeps on a line."""
    kept = kept_lines(text.splitlines(), path) if path else {}
    if not kept:
        return replace_text(text, names, pattern)
    out, total = [], 0
    for index, line in enumerate(text.splitlines(True)):
        held = kept.get(index, set()) & set(names)
        if held:
            rest = OrderedDict((o, n) for o, n in names.items() if o not in held)
            line, count = replace_text(line, rest, delimited_pattern(rest)) if rest else (line, 0)
        else:
            line, count = replace_text(line, names, pattern)
        out.append(line)
        total += count
    return ''.join(out), total


def scan(names, files, edit):
    pattern = delimited_pattern(names) if names else None
    per_file, loose = OrderedDict(), []
    for path in files:
        text = read(path)
        if not pattern or not any(o in text for o in names):
            continue
        changed, count = replace_kept(text, names, pattern, path)
        if count:
            per_file[rel(path)] = count
            if edit:
                write(path, changed)
        after = changed if edit else text
        kept = kept_lines(after.splitlines(), path)
        for number, old in loose_hits(after, list(names), names):
            if old not in kept.get(number - 1, ()):
                loose.append('%s:%d %s' % (rel(path), number, old))
    return per_file, loose


WORD_CHAR = u'[A-Za-z0-9\u3005\u30a1-\u30fa\u30fc-\u30ff\u4e00-\u9fff\uff10-\uff19\uff21-\uff3a\uff41-\uff5a]'


def word_around(line, start, end):
    """The run of word letters (kanji, katakana, Latin, digits) the hit sits
    in: 暦 in 暦日 gives 暦日. A person reads these to see what a loose search
    would hit by mistake."""
    while start > 0 and re.match(WORD_CHAR, line[start - 1]):
        start -= 1
    while end < len(line) and re.match(WORD_CHAR, line[end]):
        end += 1
    return line[start:end]


def inside_keep(line, start, end, keeps):
    """The keep word that covers line[start:end], else None."""
    for keep in keeps:
        at = line.find(keep)
        while at >= 0:
            if at <= start and end <= at + len(keep):
                return keep
            at = line.find(keep, at + 1)
    return None


def places(olds, files, keeps=None):
    """[(path, line number, old, kind, word, keep, kept by marker)] for every
    place a former name is written: kind is delimited (apply replaces it) or
    loose (a person reads it). keeps: {old: [words that contain old and stay]}."""
    olds = list(olds)
    keeps = keeps or {}
    pattern = delimited_pattern(olds) if olds else None
    found = []
    for path in files:
        text = read(path)
        if not pattern or not any(o in text for o in olds):
            continue
        lines = text.splitlines()
        kept = kept_lines(lines, path)
        for index, line in enumerate(lines):
            if not any(o in line for o in olds):
                continue
            marked = kept.get(index, set())
            spans = []
            for m in pattern.finditer(line):
                if closes(m.group('open'), m.group('close')):
                    s, e = m.start('name'), m.end('name')
                    spans.append((s, e))
                    found.append((rel(path), index + 1, m.group('name'), 'delimited',
                                  m.group('name'), None, m.group('name') in marked))
            for old in olds:
                for m in re.finditer(r'(?<![A-Za-z0-9])%s(?![A-Za-z0-9])' % re.escape(old), line):
                    s, e = m.start(), m.end()
                    if any(a <= s and e <= b for a, b in spans):
                        continue
                    found.append((rel(path), index + 1, old, 'loose', word_around(line, s, e),
                                  inside_keep(line, s, e, keeps.get(old, ())), old in marked))
    return found


# ----------------------------------------------------- judging the renames

def judge(selected, pending, doc):
    """(clean, held) of the selected renames. Only the selected renames are
    judged: a pending rename outside the selection never stops them (BGQA87:
    the two-way 円 of BGQA32 refused every other rename). held is
    [(rename, reason)]: a former name that two pending renames send to two
    names (which one a place means is not written, so no place is replaced),
    or a former name another term still carries. A held rename keeps its
    pending mark, and apply lists the places for a person."""
    targets = OrderedDict()
    for _term, _rename, old, new in list(pending) + list(selected):
        if old != new:
            targets.setdefault(old, OrderedDict())[new] = True
    used = names_in_use(doc, {c[0]['key'] for c in selected})
    clean, held = [], []
    for chosen in selected:
        term, _rename, old, new = chosen
        reasons = []
        if old != new and len(targets.get(old, ())) > 1:
            reasons.append('former name %r leads to %s; a place does not say which, so '
                           'no place is replaced' % (old, ' and to '.join(
                               repr(n) for n in targets[old])))
        if old != new and old in used:
            reasons.append('former name %r is still the name of %s; rename by hand, by row id'
                           % (old, ', '.join(used[old])))
        if reasons:
            held.append((chosen, '; '.join(reasons)))
        else:
            clean.append(chosen)
    # A chain: a chosen rename writes a name that a pending rename left out
    # of this pass still reads as its former name (before -> middle chosen,
    # middle -> after not). Applied alone, the written middle and the middle
    # already there could no longer be told apart; in one pass they can.
    moved = True
    while moved:
        moved = False
        staying = {id(c) for c in clean}
        unread = OrderedDict()
        for c in list(pending) + list(selected):
            if id(c) not in staying and c[2] != c[3]:
                unread.setdefault(c[2], c[0]['key'])
        for chosen in list(clean):
            _term, _rename, old, new = chosen
            if old != new and new in unread:
                clean.remove(chosen)
                held.append((chosen, 'the new name %r is still the former name of the pending '
                             'rename of %s; apply that one first, or both together (--key %s)'
                             % (new, unread[new], unread[new])))
                moved = True
    return clean, held


def label_of(chosen):
    term, rename, old, new = chosen
    return '%s -> %s  (%s%s)' % (old, new, term['key'],
                                 '/' + rename['xLanguage'] if rename.get('xLanguage') else '')


def say_held(held, files, listing=False):
    """Each held rename, and every delimited place of its former name (the
    places apply would have replaced); --list adds the loose places."""
    if not held:
        return
    olds = OrderedDict((c[2], True) for c, _why in held)
    for chosen, why in held:
        say('HELD     %s: %s' % (label_of(chosen), why))
    loose = Counter()
    for path, number, old, kind, word, _keep, marked in places(olds, files):
        if marked:
            continue
        if kind == 'loose':
            loose[old] += 1
            if not listing:
                continue
        say('  held   %s:%d %s %s%s' % (path, number, kind, old,
                                        '' if word == old else ' (in %s)' % word))
    for old, count in loose.items():
        say('  held   %r also stands loose in %d place(s)%s' % (
            old, count, '' if listing else ' (--list prints them)'))


def read_rows(path):
    return list(csv.DictReader(io.open(path, encoding='utf-8'), delimiter='\t'))


def planned_rows(doc, rows):
    """[(rename, keeps, notes)] for rows a dry run tries, as record would
    plan them; nothing is changed. A row with no key is a word rename (a
    word of the prose, not a term's name: 暦 to カレンダー). A row record
    would refuse is still counted, with the refusal as a note. Column keep:
    words, separated by ;, that contain the former name and stay (α 版)."""
    by_key = {t['key']: t for t in doc['terms']}
    former = {r['from'] for t in doc['terms'] for r in t.get('renames', [])}
    planned = []
    for number, row in enumerate(rows, 2):
        key = (row.get('key') or '').strip()
        language = (row.get('language') or '').strip()
        new = (row.get('new') or '').strip()
        given = (row.get('old') or '').strip()
        keeps = [k.strip() for k in (row.get('keep') or '').split(';') if k.strip()]
        notes = []
        term = by_key.get(key)
        if not key:
            term = {'key': '(word)', 'label': {'en': '', 'ja': ''}, 'xUses': []}
            old = given
        elif term is None:
            notes.append('no term %s' % key)
            term = {'key': key, 'label': {'en': '', 'ja': ''}, 'xUses': []}
            old = given
        else:
            old = given or term['label'].get(language, '')
            problems, _p = plan_records(doc, [row])
            notes.extend('record refuses: ' + re.sub(r'^line \d+: ', '', p) for p in problems)
        if not old or not new:
            notes.append('line %d: old and new are both needed' % number)
            continue
        if not key and new in former:
            refusal = reuse_refusal(doc, term, new, row)
            if refusal:
                notes.append('the new name ' + refusal)
        if new != old and old in new:
            keeps.append(new)
            notes.append('the new name contains the former name; a loose search finds %r too'
                         % new)
        rename = OrderedDict([('from', old), ('basis', (row.get('basis') or '').split()),
                              ('xLanguage', language), ('xAppliedToSpec', False)])
        planned.append(((term, rename, old, new), keeps, notes + (
            [row['note']] if (row.get('note') or '').strip() else [])))
    return planned


def dry_run(selected_with, pending, doc, listing):
    """Print what apply would do, and write nothing."""
    selected = [s[0] for s in selected_with]
    clean, held = judge(selected, pending, doc)
    held_reason = {id(c): why for c, why in held}
    files = list(target_files())
    src = report_files()
    keeps = {}
    for chosen, words, _notes in selected_with:
        keeps.setdefault(chosen[2], []).extend(words)
    olds = OrderedDict((c[2], True) for c in selected if c[2] != c[3])
    found = places(olds, files, keeps)
    in_src = places(olds, src, keeps)
    say('DRY RUN  nothing is written')
    totals = Counter()
    for chosen, _words, notes in selected_with:
        old = chosen[2]
        mine = [p for p in found if p[2] == old and not p[6]]
        delimited = [p for p in mine if p[3] == 'delimited']
        loose = [p for p in mine if p[3] == 'loose']
        kept = [p for p in loose if p[5]]
        words = Counter(p[4] for p in loose if not p[5])
        src_hits = sum(1 for p in in_src if p[2] == old)
        state = 'HELD' if id(chosen) in held_reason else 'apply'
        say('%-8s %s: delimited %d in %d file(s), loose %d (%d inside kept words), src %d'
            % (state, label_of(chosen), len(delimited), len({p[0] for p in delimited}),
               len(loose) - len(kept), len(kept), src_hits))
        if id(chosen) in held_reason:
            say('  held   ' + held_reason[id(chosen)])
        for note in notes:
            say('  note   ' + note)
        if words:
            say('  words  ' + ', '.join('%s x%d' % w for w in words.most_common(12)))
        if kept:
            say('  kept   ' + ', '.join('%s x%d' % w for w in Counter(p[5] for p in kept).most_common()))
        if listing:
            for path, number, _o, kind, word, keep, _m in delimited + loose:
                say('    %-9s %s:%d%s%s' % (kind, path, number,
                                            '' if word == old else ' (in %s)' % word,
                                            ' kept' if keep else ''))
        if state == 'apply':
            totals['delimited'] += len(delimited)
        totals['loose'] += len(loose) - len(kept)
    say('SUMMARY  %d rename(s): apply would replace %d delimited name(s); %d held; %d loose '
        'place(s) left for a person' % (len(selected), totals['delimited'], len(held),
                                        totals['loose']))
    return 0


# ---------------------------------------------------------------- apply

def apply(listing, keys=(), dry=False, rows_path=None):
    doc = load_glossary()
    pending = [c for c in chosen_renames(doc) if c[1].get('xAppliedToSpec') is False]
    if rows_path:
        return dry_run(planned_rows(doc, read_rows(rows_path)), pending, doc, listing)
    known = {t['key'] for t in doc['terms']}
    unknown = [k for k in keys if k not in known]
    if unknown:
        say('REFUSED  no term %s; nothing was written' % ', '.join(unknown))
        return 1
    selected = [c for c in pending if not keys or c[0]['key'] in keys]
    if keys and not selected:
        say('REFUSED  %s has no pending rename (a frozen contract term is renamed by '
            'tools/apply_contract_renames.py); nothing was written' % ', '.join(keys))
        return 1
    if dry:
        return dry_run([(c, [], []) for c in selected], pending, doc, listing)
    clean, held = judge(selected, pending, doc)
    files = list(target_files())
    if not clean:
        say_held(held, files, listing)
        say('REFUSED  every chosen rename is held; nothing was written')
        return 1
    names = OrderedDict((old, new) for _t, _r, old, new in clean if old != new)
    per_file, loose = scan(names, files, edit=True)
    for _term, rename, _old, _new in clean:
        rename.pop('xAppliedToSpec', None)
    save_glossary(doc)
    remember_applied(clean)
    for path, count in per_file.items():
        say('replaced %4d  %s' % (count, path))
    say_held(held, files, listing)
    say('OK       %d rename(s) applied: %d replacement(s) in %d file(s); %d loose hit(s) '
        'left for a person%s; %d held (still pending)' % (
            len(clean), sum(per_file.values()), len(per_file), len(loose),
            '' if listing else ' (--list prints them)', len(held)))
    if listing:
        for hit in loose:
            say('  loose  ' + hit)
    say('next: npm run gen, then npm run gen:check and the tests that quote the spec')
    return 0


def check(version, listing):
    doc = load_glossary()
    chosen = chosen_renames(doc, version)
    chosen += watched_renames(doc, chosen)
    pending = [c for c in chosen if c[1].get('xAppliedToSpec') is False]
    _clean, held = judge(chosen, pending, doc)
    for c, why in held:
        say('  held   %s: %s' % (label_of(c), why))
    # A chain applied in one pass (before -> middle, middle -> after): the
    # middle written now is the new name of an applied rename, not a former
    # name left, so it is not counted. While that rename is pending, the
    # middle already written is the other rename's former name, and counts.
    now_named = OrderedDict()
    for term, rename, old, new in chosen:
        if old != new and rename.get('xAppliedToSpec') is not False:
            now_named.setdefault(new, term['key'])
    names = OrderedDict()
    for term, _r, old, new in chosen:
        if old == new:
            continue
        if now_named.get(old, term['key']) != term['key']:
            say('  shared %r, a former name of %s, is now the name of %s; not counted'
                % (old, term['key'], now_named[old]))
            continue
        names.setdefault(old, new)
    files = list(target_files())
    per_file, loose = scan(names, files, edit=False)
    in_src, src_loose = scan(names, report_files(), edit=False)
    remaining = sum(per_file.values())
    for path, count in list(per_file.items()) + list(in_src.items()):
        say('left     %4d  %s' % (count, path))
    if listing:
        for path, number, old, kind, _w, _k, marked in places(names, files):
            if kind == 'delimited' and not marked:
                say('  left   %s:%d %s' % (path, number, old))
        for hit in loose + src_loose:
            say('  loose  ' + hit)
    for row in stale_keeps():
        say('  stale  keep-list row whose line is gone: %s (%s)' % (row, rel(keeps_file())))
    status = 1 if (remaining or held or in_src) else 0
    say('%s %d rename(s) checked (%d pending%s): %d delimited former name(s) left, '
        '%d in src by hand, %d loose, %d held' % (
            'FAIL    ' if status else 'OK      ', len(chosen), len(pending),
            ', version %s' % version if version else '', remaining,
            sum(in_src.values()), len(loose) + len(src_loose), len(held)))
    return status


def self_test():
    names = OrderedDict([('Zoom to Fit', 'Fit All'), ('Fit All', 'Show All'),
                         (u'\u5168\u4f53\u3092\u53ce\u3081\u308b', u'\u5168\u4f53\u8868\u793a')])
    pattern = delimited_pattern(names)
    cases = [
        (u'press `Zoom to Fit`', u'press `Fit All`'),                     # backticks
        (u'"Fit All" and \'Zoom to Fit\'', u'"Show All" and \'Fit All\''),  # one pass, no chain
        (u'| Zoom to Fit | Fit All |', u'| Fit All | Show All |'),          # shared bar
        (u'\u300c\u5168\u4f53\u3092\u53ce\u3081\u308b\u300d', u'\u300c\u5168\u4f53\u8868\u793a\u300d'),               # Japanese brackets
        (u'the Zoom to Fit entry', u'the Zoom to Fit entry'),              # loose: kept
        (u'`Zoom to Fit"', u'`Zoom to Fit"'),                              # mismatched pair
        (u'**Zoom to Fit**', u'**Fit All**'),
    ]
    bad = 0
    for given, wanted in cases:
        got, _n = replace_text(given, names, pattern)
        if got != wanted:
            bad += 1
            say('FAIL     %r -> %r, wanted %r' % (given, got, wanted))
    loose = loose_hits(u'the Zoom to Fit entry, `Fit All`', list(names), names)
    if loose != [(1, 'Zoom to Fit')]:
        bad += 1
        say('FAIL     loose hits %r' % loose)
    _m, problems = mapping([({'key': 'a'}, {}, 'X', 'Y'), ({'key': 'b'}, {}, 'X', 'Z')])
    if not problems:
        bad += 1
        say('FAIL     a former name sent to two names was not refused')
    doc = {'terms': [{'key': 'helpWindow', 'label': {'en': 'Help Window', 'ja': 'H'},
                      'xUses': ['spec']}]}
    row = {'key': 'helpWindow', 'language': 'en', 'new': 'Help Window', 'basis': 'JDG-1'}
    problems, planned = plan_records(doc, [dict(row, old='Help Modal'), dict(row, old='Help Box')])
    if problems or [p[2] for p in planned] != ['Help Modal', 'Help Box']:
        bad += 1
        say('FAIL     a label the dictionary already carries: %r %r' % (problems, planned))
    problems, _p = plan_records(doc, [dict(row, new='Help Pane', old='Help Modal')])
    if not problems:
        bad += 1
        say('FAIL     old given while the label is not the new name was not refused')
    fold = [('折りたたむ', '折り畳'), ('ヘッダー', 'ヘッダ'), ('color', 'colour')]
    jdoc = {'terms': [{'key': 'k', 'label': {'en': 'Fill Color', 'ja': '配下を展開'},
                       'xUses': ['spec']}]}
    jrow = {'key': 'k', 'language': 'ja', 'basis': 'JDG-1'}
    problems, _p = plan_records(jdoc, [dict(jrow, new='配下を折り畳み')], fold)
    ok_problems, _p = plan_records(jdoc, [dict(jrow, new='ヘッダーを折りたたみ')], fold)
    en_problems, _p = plan_records(jdoc, [dict(jrow, language='en', new='Fill Colour')], fold)
    if not problems or ok_problems or not en_problems:
        bad += 1
        say('FAIL     a gated spelling in a new name: %r %r %r' % (problems, ok_problems, en_problems))
    if ('折りたたむ', '折り畳') not in gated_spellings():
        bad += 1
        say('FAIL     the real notation table no longer gates 折り畳 (JDG-4641)')
    inv = name_heads.Inventory()
    for name in ('Fit All', 'Search Panel'):
        inv.add('t', 'k', name)
    fresh = name_heads.new_pairs(['Fit', 'Search Panel Rows', 'Fixed'], inv, set())
    if [name_heads.pair_line(p) for p in fresh] != ['fit\tfitAll', 'searchWindow\tsearchPanelRows']:
        bad += 1
        say('FAIL     head pairs of new labels %r' % fresh)
    a, b, c = {'key': 'a'}, {'key': 'b'}, {'key': 'c'}
    two = [(a, {}, 'X', 'Y'), (b, {}, 'X', 'Z'), (c, {}, 'P', 'Q')]
    clean, held = judge([two[2]], two, {'terms': []})
    if clean != [two[2]] or held:
        bad += 1
        say('FAIL     an unrelated two-way rename stopped the chosen one: %r %r' % (clean, held))
    clean, held = judge(two, two, {'terms': []})
    if clean != [two[2]] or [h[0] for h in held] != two[:2]:
        bad += 1
        say('FAIL     a two-way former name was not held: %r %r' % (clean, held))
    global KEEPS
    saved, KEEPS = KEEPS, {'tests/k.test.ts': [('Fit All', u"x('Fit All')", 'a quote')]}
    first, second = (a, {}, 'M', 'N'), (b, {}, 'N', 'O')
    clean, held = judge([first], [first, second], {'terms': []})
    together, _h = judge([first, second], [first, second], {'terms': []})
    if clean or [h[0] for h in held] != [first] or together != [first, second]:
        bad += 1
        say('FAIL     a chain applied by halves was not held: %r %r' % (clean, held))
    kept_text = u"  x('Fit All')\ny('Fit All')\n"
    got, n = replace_kept(kept_text, names, pattern, os.path.join(ROOT, 'tests', 'k.test.ts'))
    KEEPS = saved
    if n != 1 or got != kept_text.replace(u"y('Fit All')", u"y('Show All')"):
        bad += 1
        say('FAIL     a row of the keep list: %r' % got)
    # JDG-4817: a former name is reused only once no risk of collision or
    # confusion remains (JDG-4826: the pointer shape "circle" made 0, then the
    # milestone shape takes "circle" again, with the reason written).
    pointer = {'key': 'pointerShape', 'label': {'en': 'Pointer', 'ja': u'\u767d\u629c\u304d\u306e\u5186'},
               'xUses': ['spec'], 'renames': [{'from': u'\u5186', 'xLanguage': 'ja'}]}
    milestone = {'key': 'milestoneShape', 'label': {'en': 'Milestone', 'ja': u'\u4e38'}, 'xUses': ['spec']}
    rdoc = {'terms': [pointer, milestone]}
    rrow = {'key': 'milestoneShape', 'language': 'ja', 'new': u'\u5186', 'basis': 'JDG-4826',
            'reasonEn': 'The pointer shape no longer uses it.', 'reasonJa': u'\u7a7a\u3044\u305f'}
    none_left, two_left = (lambda _n: 0), (lambda _n: 2)
    reused, planned_reuse = plan_records(rdoc, [rrow], count_left=none_left)
    still_written, _p = plan_records(rdoc, [rrow], count_left=two_left)
    no_reason, _p = plan_records(rdoc, [dict(rrow, reasonJa='')], count_left=none_left)
    pointer['renames'][0]['xAppliedToSpec'] = False
    still_pending, _p = plan_records(rdoc, [rrow], count_left=none_left)
    del pointer['renames'][0]['xAppliedToSpec']
    other = {'key': 'otherCircle', 'label': {'en': 'Other', 'ja': u'\u5186'}, 'xUses': ['spec']}
    carried, _p = plan_records({'terms': [pointer, milestone, other]}, [rrow], count_left=none_left)
    if (reused or len(planned_reuse) != 1 or not still_written or not no_reason
            or not still_pending or not carried):
        bad += 1
        say('FAIL     the reuse of a former name (JDG-4817): %r %r %r %r %r' % (
            reused, still_written, no_reason, still_pending, carried))
    say('%s self-test: %d case(s)' % ('OK      ' if not bad else 'FAIL    ', len(cases) + 12))
    return 1 if bad else 0


def apply_arguments(rest):
    """(keys, dry, rows, listing) of `apply [--key K]... [--dry-run] [--rows FILE]
    [--list]`, or None for arguments it does not know."""
    keys, dry, rows, listing = [], False, None, False
    i = 0
    while i < len(rest):
        word = rest[i]
        if word in ('--key', '--rows') and i + 1 < len(rest):
            if word == '--key':
                keys.append(rest[i + 1])
            else:
                rows = rest[i + 1]
            i += 2
            continue
        if word == '--dry-run':
            dry = True
        elif word == '--list':
            listing = True
        else:
            return None
        i += 1
    return keys, dry, rows, listing


def set_root(root):
    """Point the tool at another tree (the tests build one in a temporary
    folder). The notation table and the head-pair baseline stay the
    repository's own."""
    global ROOT, GLOSSARY
    ROOT = os.path.abspath(root)
    GLOSSARY = os.path.join(ROOT, 'docs', 'spec', '_source', 'glossary.json')


def main(argv):
    global KEEPS
    KEEPS = load_keeps()
    if argv[:1] == ['--self-test']:
        return self_test()
    if argv[:1] == ['record'] and len(argv) == 2:
        return record(argv[1])
    if argv[:1] == ['apply']:
        parsed = apply_arguments(argv[1:])
        if parsed is not None:
            keys, dry, rows, listing = parsed
            if rows and not dry:
                say('--rows plans renames that are not recorded: give --dry-run, or record '
                    'them first; nothing was written')
                return 2
            return apply(listing, keys, dry, rows)
    if argv[:1] == ['--check']:
        rest = argv[1:]
        version = None
        if '--version' in rest:
            i = rest.index('--version')
            if i + 1 >= len(rest):
                say('--version needs a value')
                return 2
            version = rest[i + 1]
            rest = rest[:i] + rest[i + 2:]
        if set(rest) <= {'--list'}:
            return check(version, '--list' in rest)
    say(__doc__.split('\n\n')[1])
    say('unknown arguments: %s -- nothing was written' % ' '.join(argv))
    return 2


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
