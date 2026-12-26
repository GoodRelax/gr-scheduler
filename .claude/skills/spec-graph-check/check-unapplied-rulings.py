# -*- coding: utf-8 -*-
u"""Check 107 -- a decided ruling that nothing applies, and every mark that hides one.

WHY (owner, BGQA87, 2026-12-26): the delay diagnosis names of the Agent API
were decided on 2026-10-30 and 2026-12-04 (JDG-3473, JDG-3476, JDG-4396..4398,
JDG-4475) and are still the alpha names in src, in the manuscripts and in the
MCP tool descriptions. The rows said 「指示 —— CR-851 が当てる」 while CR-851
had landed on 2026-11-29 (0eeb4031c, df5e13ace). MEASURED on develop
e2f13ed7: 731 of 2,763 ruling rows read 指示, 327 of them name CR-851 and 114
name CR-857. Nothing read those rows: check 43 counts 未着地 only, and check
80 only asks that the CR cite the row, which CR-851 did. The manuscript still
carried `xProvisional` notes reading "final, not applied yet", and nothing
went red for them either.

WHICH RULING ROWS ARE READ (open_rows): a row whose state begins with 指示
(after **, ⭐, ⚠️ or a backquote); a row whose current state says 「指示 ——」
after another word; and a row that says 仕様に適用済 or 一部適用, or says
適用済 and then names what is left (「⚠️ コードはまだ」「残りは」「が当てる」
「次の巡」「後の波」「実装待ち」). The text after 「旧の状態:」 is history and is
not read; 「前の状態」「元の状態」 are prose and are read (rule 06, 7.1). Only rows
with five cells are read: the rows from before the book have no state. A CR named in the past
tense (「CR-851 が当てた分の残りを CR-912 が当てる」) is history too: the row
waits on CR-912 only.

WHAT GOES RED, one finding per line, each with its kind:

  landed-cr       a ruling that is read waits on a CR that
                  ruling-application-cr-states.tsv calls landed or withdrawn.
                  The CR is done, so the row is either applied (write the
                  state it reached) or orphaned (hand it to a CR that is open).
  undeclared-cr   a ruling that is read waits on a CR that the CR states file
                  does not list. Nobody has said whether that CR is still open.
  cr-overdue      the CR states file lists a CR as open past its due date.
  no-applier      a ruling that is read names no CR, and the first sentence of
                  its state is not a standing order (着地しない / 毎回守る).
                  「各席が当てる」 or
                  「後の CR が当てる」 names nobody who can be asked.
  state-word      a state begins with none of the eight words rule 06 7.1
                  allows (指示・適用済・覆された・未着地・一部未着地・仕様に適用済・
                  一部適用・対象不明). 「答えた」「済み」「TODO」 say nothing the
                  check can read.
  unknown-id      a state names a JDG that rulings.md does not hold, or a row
                  that is not waiting names a CR with no file under
                  change-request/ and no landed or withdrawn row in the CR
                  states file (「覆された（JDG-88888）」「CR-9999 が当てた」).
  provisional     a manuscript under docs/spec/_source still holds an
                  `xProvisional` item, or src/ or docs/spec/_source holds the
                  words "not applied yet", 未適用, 未反映 or 「裁定 … 当てていない」.
                  A decided-but-not-applied mark is
                  a debt with no date.
  old-name        a name that ruling-application-decided-names.tsv says was
                  replaced still appears where that row says to look (by
                  default src/, docs/spec/ and tests/; the alpha converter's
                  tests read the alpha names on purpose and are skipped).
  deferral-expired (a warning, never red) a review finding (an `RVF-` row
                  under docs/review/) whose response is 据置き and whose state is
                  open has passed the date in its 期限 column (rule 07, appendix
                  A: 期限までに直せなければ仕分け直す).
  roster          a row of one of the three files above is malformed: an open CR
                  with no file under change-request/, a CR listed twice (the closed
                  state wins), an open CR without the date its row was written
                  or due more than 60 days after it, a landed CR without
                  evidence, a name row without a ruling, a waiver without a
                  reason or a date, or written after today.
  waiver-expired  a waiver's date has passed.
  waiver-unused   a waiver matches no finding: delete it.

THE WAIVERS (ruling-application-waivers.tsv). The only way to hold a finding
back. Each row names the finding by kind and subject, says why in words, and
carries an expiry date (YYYY-MM-DD, at most 60 days after the row is written
-- the check reds a longer one).

THE BASELINE (unapplied-rulings-baseline.tsv). Every row is work still to do,
not a permission. The findings that were there when the check came in (1268
on develop 4771f1b47) are held, one row per key: the kind, the subject (the
ruling ID, the CR or the name) and the file without line numbers, with the
count the key may have. A key the baseline does not hold, or holds fewer
times, is red -- so a fixed key cannot make room for a new one (a swap across
keys reds although the totals are the same; a swap inside one key, one
old-name line fixed and one added in the same file, keeps the count and stays
green). A key below its count is green and asks for --lower. Roster findings
and a CR or waiver past its date are never held. Each row carries the class a
person found on reading the ruling (b-unapplied-rulings, 2026-12-26):
missed-before-beta (0 before the beta), missed-after-beta, missed-api-names
and missed-internal are rulings not applied; stale is a ruling the code and
spec carry (or a later ruling replaced) while its state cell in rulings.md
still says it waits -- rewriting that cell is the work left, for the
Integrator; work is an order about how sessions work; unseen is a key nobody
has read yet.
  --lower      writes the baseline down to this run, keeping each class and
               note; refuses, and writes nothing, while any key is new or grown.
  --accept-new <reasons.tsv>
               holds the new and grown keys, each with the class and reason a
               person wrote for it (kind, subject, path, class, reason);
               refuses, and writes nothing, if a key has no class or reason.

DEFERRALS PAST THEIR DATE (deferral-expired) only warn: the check names them
and counts them, and a date passing alone does not red develop.

NOT COVERED (no finding; check by hand):
  - 対象不明 rows (5 on 2026-12-26): what the ruling asks for is unknown, so no
    CR can apply it. The Integrator closes them or asks the owner.
  - A 適用済 row that says nothing about what is left: the check cannot tell
    whether the claim is true. Check 43 proves the IDs it names exist; the
    sampling of 適用済 rows (b-unapplied-rulings/applied-sample.tsv) is the
    stand-in.
  - Whether an open CR really applies the ruling: the check sees the CR's
    file and its due date, not its text. Check 80 asks the CR to cite the row.
  - A remainder said in other words than 残り・まだ・残る・が当てる・次の巡・
    後の波・〜待ち. Rule 06 7.1 allows only 「⚠️ 残り: … —— CR-<m> が当てる」;
    the check cannot red every other wording, because the state cell is prose
    and a word such as 未着手 is also the name of a task state (「未着手 → 進行中」).
⚠️ The result moves with the date: cr-overdue and waiver-expired can turn
red on a morning when nothing was committed; deferral-expired only warns.

TODAY is the UTC date of the run; `--today YYYY-MM-DD` replaces it (the
self-test uses it).

Usage:
    python check-unapplied-rulings.py [repo-root] [--self-test] [--today D]
                                      [--list] [--tsv PATH]

  --list   print every finding (by default each kind prints its first 12)
  --tsv    write every finding as kind<TAB>subject<TAB>where<TAB>detail
"""
import datetime
import glob
import io
import json
import os
import re
import shutil
import sys
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
RULINGS = 'docs/development-records/rulings.md'
CR_STATES = '.claude/skills/spec-graph-check/ruling-application-cr-states.tsv'
NAMES = '.claude/skills/spec-graph-check/ruling-application-decided-names.tsv'
WAIVERS = '.claude/skills/spec-graph-check/ruling-application-waivers.tsv'
BASELINE = '.claude/skills/spec-graph-check/unapplied-rulings-baseline.tsv'
# What a person found when they read the row (b-unapplied-rulings, 2026-12-26). A held finding is
# not a finding to forget: the class says which are real misses and which are ledger wording.
CLASSES = ('missed-before-beta', 'missed-after-beta', 'missed-api-names', 'missed-internal', 'stale', 'work',
           'unseen')
SOURCE_JSON = 'docs/spec/_source'
REVIEWS = 'docs/review'
DEFAULT_NAME_PATHS = ['src/**/*.ts', 'src/**/*.json', 'docs/spec/**/*.md', 'docs/spec/**/*.json', 'tests/**/*.ts']
# The alpha converter reads the alpha names on purpose: its tests feed them in.
NAME_PATHS_SKIPPED = ('docs/spec/output/', 'tests/unit/grs-json-converter/', 'tests/grs-json-converter/')
CR_FILES = 'change-request'
NOT_APPLIED_PATHS = ['src/**/*.ts', 'src/**/*.json', 'docs/spec/_source/**/*.json']
WAIVER_LONGEST_DAYS = 60
SHOWN_PER_KIND = 12

ROW = re.compile(r'^\| (JDG-\d+) \|')
CR_ID = re.compile(r'CR-(\d+)')
STANDING = re.compile(r'着地しない(?!とは|かも|わけ)|毎回守る')
DECORATION = re.compile(r'^[\s*⭐⚠️⛔✅`]+')
# 「旧の状態: 指示 —— …」 keeps the history of the row; nothing after it is read.
# Only this mark (rule 06, 7.1): 「前の状態」「元の状態」 are prose, and what follows them is read.
HISTORY = re.compile(r'旧の状態[:：]')
# The words a state may begin with (rule 06, 7.1). Any other first word is a state-word finding.
STATE_WORDS = ('指示', '適用済', '覆された', '未着地', '一部未着地', '仕様に適用済', '一部適用', '対象不明')
OPEN_INSIDE = re.compile(r'指示`?\s*[—-]')
PARTIAL_WORDS = ('仕様に適用済', '一部適用')
# The words that say part of a ruling is still waiting, behind a state that says it was applied.
REMAINDER = re.compile(u'\u26a0\ufe0f?\\s*(?![\ufe0f（])[^。⭐]*?(?:まだ|残る|残り|が当てる)'
                       r'|(?:コード|実装|試験|生成物|コメント)[^。]{0,40}?(?:は|が)?(?:まだ|残る)'
                       r'|が当てる|残りは|が残る(?=[。、（(]|$)|残っている'
                       r'|次の巡|後の波|(?:実装|仕様|試験|コード)待ち')
# A CR named in the past tense (「CR-851 が当てた分」) is the history of the row, not the one that applies it.
PAST_CR = re.compile(r'CR-(\d+)[`」）)\s]*(?:(?!当てる|CR-)[^。、]){0,12}?(?:当てた|着地した|取り込んだ|入れた|入った)')
DATE = re.compile(r'^(\d{4})-(\d{2})-(\d{2})$')
NOT_APPLIED = re.compile(r'not applied yet|未適用|未反映'
                         r'|(?:裁定|決定|決めた)[^。]{0,20}?(?:まだ)?当てていない', re.IGNORECASE)
KINDS = ['landed-cr', 'undeclared-cr', 'cr-overdue', 'no-applier', 'state-word', 'unknown-id', 'provisional',
         'old-name', 'deferral-expired', 'roster', 'waiver-expired', 'waiver-unused']


def say(message):
    """The cp932 guard every check in this tree carries."""
    enc = getattr(sys.stdout, 'encoding', None) or 'utf-8'
    sys.stdout.write(message.encode(enc, 'replace').decode(enc) + '\n')


def read(path):
    with io.open(path, encoding='utf-8', errors='replace') as handle:
        return handle.read()


def date_of(text):
    """A datetime.date for YYYY-MM-DD, or None."""
    match = DATE.match((text or '').strip())
    if not match:
        return None
    try:
        return datetime.date(int(match.group(1)), int(match.group(2)), int(match.group(3)))
    except ValueError:
        return None


def tsv_rows(root, relative):
    """[(line number, [cells])] of a TSV file; '#' lines, blank lines and the header are skipped."""
    path = os.path.join(root, relative)
    if not os.path.exists(path):
        return []
    rows = []
    header_seen = False
    for number, line in enumerate(read(path).split('\n'), 1):
        if not line.strip() or line.startswith('#'):
            continue
        if not header_seen:
            header_seen = True
            continue
        rows.append((number, [cell.strip() for cell in line.rstrip('\r').split('\t')]))
    return rows


def finding(kind, subject, where, detail, weight=1):
    return {'kind': kind, 'subject': subject, 'where': where, 'detail': detail, 'weight': weight}


# ---------------------------------------------------------------- rulings


def state_of(line):
    """The last cell of a ruling row, with the decoration in front of its first word struck."""
    cells = re.split(r'(?<!\\)\|', line.rstrip('\r\n'))
    cells = [cell.strip() for cell in cells[1:-1]] if len(cells) > 2 else []
    return cells[-1] if cells else ''


def ruling_rows(text):
    """[(ruling id, line number, the current state)] of every row with a state
    cell: five cells (# | 逐語 | 読み | 着地先 | 状態). The rows written before the
    book (「2026-09-07 以前」) have four cells and no state, and are skipped. The
    decoration in front of the first word is struck, and the history after
    「旧の状態:」 is cut off."""
    found = []
    for number, line in enumerate(text.split('\n'), 1):
        head = ROW.match(line)
        if not head or len(re.split(r'(?<!\\)\|', line.rstrip('\r\n'))) < 7:
            continue
        state = DECORATION.sub('', state_of(line))
        found.append((head.group(1), number, HISTORY.split(state)[0].strip()))
    return found


def open_rows(text):
    """[(ruling id, line number, the clause that names the applier, how the row was read)].

    A row is read when its state still waits on somebody:
      指示      the state begins with 指示 (after **, ⭐, ⚠️ or a backquote);
      inside    another word comes first, but the current state says 「指示 ——」
                (「答えた —— … 指示 —— CR-754 が当てる」);
      partial   the state says 仕様に適用済 or 一部適用, or says 適用済 (or any
                other word but 覆された and 未着地) and then names what is left
                (「適用済 —— … ⚠️ コードはまだ」).
    Everything after 「旧の状態」 is history and is not read. 覆された rows are
    not read (the later ruling has its own row), nor 未着地 rows (check 43).
    """
    found = []
    for ruling, number, current in ruling_rows(text):
        if current.startswith('指示'):
            found.append((ruling, number, current, '指示'))
            continue
        if current.startswith('覆された') or current.startswith('未着地') or current.startswith('一部未着地'):
            continue
        inside = list(OPEN_INSIDE.finditer(current))
        if inside:
            found.append((ruling, number, current[inside[-1].start():], 'inside'))
        elif current.startswith(PARTIAL_WORDS) or REMAINDER.search(current):
            found.append((ruling, number, current, 'partial'))
    return found


def wording_findings(root, text, states):
    """state-word: a state that begins with none of STATE_WORDS. unknown-id: a state
    names a JDG that rulings.md does not hold, or a row that is not waiting
    (覆された, 適用済 and the like) names a CR with no file under change-request/
    that the CR states file does not list as landed or withdrawn."""
    findings = []
    ids = set(ROW.match(line).group(1) for line in text.split('\n') if ROW.match(line))
    waiting = set(ruling for ruling, _, _, _ in open_rows(text))
    files = set()
    for path in glob.glob(os.path.join(root, CR_FILES, '**', 'CR-*.md'), recursive=True):
        match = re.match(r'CR-(\d+)', os.path.basename(path))
        if match:
            files.add(match.group(1))
    for ruling, number, current in ruling_rows(text):
        where = '%s:%d' % (RULINGS, number)
        if not current.startswith(STATE_WORDS):
            findings.append(finding('state-word', ruling, where,
                                    'the state begins with none of %s: %s' % ('・'.join(STATE_WORDS), current[:80])))
        for named in sorted(set(re.findall(r'JDG-\d+', current)) - ids):
            findings.append(finding('unknown-id', ruling, where, 'names %s, which rulings.md does not hold' % named))
        if ruling in waiting:
            continue  # a CR a waiting row names is read by landed-cr, undeclared-cr and roster
        for cr in sorted(set(CR_ID.findall(current)), key=int):
            known = states.get(cr)
            if cr not in files and not (known and known[0] in ('landed', 'withdrawn')):
                findings.append(finding('unknown-id', ruling, where,
                                        'names CR-%s, which has no file under %s/ and is not landed or withdrawn in %s'
                                        % (cr, CR_FILES, CR_STATES)))
    return findings


def appliers(clause):
    """The CR numbers a clause hands the ruling to: the ones it names in the present
    tense, or, when it names none that way, every CR it names (「同書の 8 節の波が当てる」
    points back at the CR named before it)."""
    past = set(PAST_CR.findall(clause))
    every = list(dict.fromkeys(CR_ID.findall(clause)))
    present = [cr for cr in every if cr not in past]
    if present:
        return present
    if past:
        # A CR named both in the past and the present tense is caught by `present`.
        return every
    return []


def standing(clause):
    """True when the first sentence after the state word says the ruling never lands."""
    body = re.sub(r'^指示`?\s*[—-]*\s*', '', clause)
    return bool(STANDING.search(body.split('。')[0]))


def cr_states(root, findings, today):
    """{CR number: (state, due date or None)}; malformed rows become roster findings.

    An open CR names the date its row was written, and its due date falls at most
    WAIVER_LONGEST_DAYS after that date, which is not after today: an open CR
    without a near date is a waiver without a limit. Every CR the file lists has a
    file under change-request/. A CR listed twice is a roster finding, and the
    closed state wins (a second `open` row cannot hide a landed CR)."""
    states = {}
    for number, cells in tsv_rows(root, CR_STATES):
        cells += [''] * (5 - len(cells))
        cr, state, when, evidence, due = cells[:5]
        where = '%s:%d' % (CR_STATES, number)
        match = re.match(r'^CR-(\d+)$', cr)
        if not match or state not in ('open', 'landed', 'withdrawn'):
            findings.append(finding('roster', cr or '?', where,
                                    'a CR row needs CR-<n> and a state of open, landed or withdrawn'))
            continue
        if state == 'open' and not glob.glob(os.path.join(root, CR_FILES, 'CR-%s-*.md' % match.group(1))):
            findings.append(finding('roster', cr, where, 'no %s/%s-*.md: the roster names a CR that does not exist'
                                    % (CR_FILES, cr)))
        if state == 'open' and not date_of(due):
            findings.append(finding('roster', cr, where, 'an open CR needs a due date (YYYY-MM-DD)'))
        elif state == 'open':
            written = date_of(when)
            if not written or written > today:
                findings.append(finding('roster', cr, where, 'an open CR needs the date its row was written, '
                                        'not after today, in the date column'))
            elif (date_of(due) - written).days > WAIVER_LONGEST_DAYS:
                findings.append(finding('roster', cr, where, 'an open CR may be due at most %d days after its row '
                                        'was written (%s to %s)' % (WAIVER_LONGEST_DAYS, written, date_of(due))))
        if state != 'open' and (not date_of(when) or not evidence):
            findings.append(finding('roster', cr, where,
                                    'a %s CR needs the date it was %s and the evidence (a commit or a PR)'
                                    % (state, state)))
        earlier = states.get(match.group(1))
        if earlier is not None:
            findings.append(finding('roster', cr, where, '%s is listed twice; the closed state wins' % cr))
            if earlier[0] != 'open':
                continue
        states[match.group(1)] = (state, date_of(due))
    return states


def ruling_findings(text, states, today):
    findings = []
    rows = open_rows(text)
    for ruling, number, clause, how in rows:
        where = '%s:%d' % (RULINGS, number)
        crs = appliers(clause)
        if not crs:
            if not standing(clause):
                findings.append(finding('no-applier', ruling, where, '(%s) %s' % (how, clause[:120])))
            continue
        for cr in crs:
            known = states.get(cr)
            if known is None:
                findings.append(finding('undeclared-cr', ruling, where,
                                        '(%s) waits on CR-%s, which %s does not list' % (how, cr, CR_STATES)))
            elif known[0] in ('landed', 'withdrawn'):
                findings.append(finding('landed-cr', ruling, where,
                                        '(%s) waits on CR-%s, which is %s' % (how, cr, known[0])))
    for cr, (state, due) in sorted(states.items(), key=lambda item: int(item[0])):
        if state == 'open' and due and due < today:
            waiting = len([1 for _, _, clause, _ in rows if cr in appliers(clause)])
            findings.append(finding('cr-overdue', 'CR-%s' % cr, CR_STATES,
                                    'open past its due date %s; %d ruling row(s) wait on it' % (due, waiting)))
    reads = {}
    for _, _, _, how in rows:
        reads[how] = reads.get(how, 0) + 1
    return findings, reads


# ---------------------------------------------------------------- marks


def provisional_findings(root):
    findings = []
    for path in sorted(glob.glob(os.path.join(root, SOURCE_JSON, '**', '*.json'), recursive=True)):
        relative = os.path.relpath(path, root).replace(os.sep, '/')
        try:
            data = json.loads(read(path))
        except ValueError:
            continue
        for trail, items in marks_in(data, ''):
            for item in items if isinstance(items, list) else [items]:
                item = item if isinstance(item, dict) else {}
                subject = '%s:%s' % (relative, item.get('provisionalRow') or trail)
                findings.append(finding('provisional', subject, relative + ' ' + trail,
                                        '%s -> %s (%s): %s' % (item.get('alphaName', '?'),
                                                               item.get('provisionalName', '?'),
                                                               item.get('basis', '?'),
                                                               item.get('note', ''))))
    for pattern in NOT_APPLIED_PATHS:
        for path in sorted(glob.glob(os.path.join(root, pattern), recursive=True)):
            relative = os.path.relpath(path, root).replace(os.sep, '/')
            for number, line in enumerate(read(path).split('\n'), 1):
                if NOT_APPLIED.search(line) and '"note"' not in line:
                    findings.append(finding('provisional', '%s:%d' % (relative, number),
                                            '%s:%d' % (relative, number), line.strip()[:120]))
    return findings


def marks_in(node, trail):
    """Yield (json path, value) for every xProvisional key in a parsed manuscript."""
    if isinstance(node, dict):
        label = node.get('name') or node.get('id') or ''
        here = trail + ('/' + str(label) if label else '')
        for key, value in node.items():
            if key == 'xProvisional':
                yield here or '/', value
            else:
                for found in marks_in(value, here):
                    yield found
    elif isinstance(node, list):
        for value in node:
            for found in marks_in(value, trail):
                yield found


def name_findings(root):
    findings = []
    for number, cells in tsv_rows(root, NAMES):
        cells += [''] * (5 - len(cells))
        old, new, ruling, paths, pattern = cells[:5]
        where = '%s:%d' % (NAMES, number)
        if not old or not new or not re.match(r'^JDG-\d+', ruling):
            findings.append(finding('roster', old or '?', where,
                                    'a name row needs the old name, the decided name and the JDG that decided it'))
            continue
        try:
            token = re.compile(pattern) if pattern else re.compile(
                r'(?<![A-Za-z0-9_])' + re.escape(old) + r'(?![A-Za-z0-9_])')
        except re.error as error:
            findings.append(finding('roster', old, where, 'the pattern does not compile: %s' % error))
            continue
        globs = [one.strip() for one in paths.split(',') if one.strip()] or DEFAULT_NAME_PATHS
        hits = {}
        for one in globs:
            for path in glob.glob(os.path.join(root, one), recursive=True):
                relative = os.path.relpath(path, root).replace(os.sep, '/')
                if relative.startswith(NAME_PATHS_SKIPPED) or not os.path.isfile(path):
                    continue
                count = len([1 for line in read(path).split('\n')
                             if token.search(line) and '"alphaName"' not in line])
                if count:
                    hits[relative] = count
        for relative, count in sorted(hits.items()):
            findings.append(finding('old-name', old, relative,
                                    '%d line(s) still say %s; %s decided %s' % (count, old, ruling, new), count))
    return findings


def deferral_findings(root, today):
    findings = []
    for path in sorted(glob.glob(os.path.join(root, REVIEWS, '**', '*.md'), recursive=True)):
        relative = os.path.relpath(path, root).replace(os.sep, '/')
        columns = None
        for number, line in enumerate(read(path).split('\n'), 1):
            cells = [cell.strip() for cell in line.split('|')[1:-1]]
            if cells and cells[0] == 'ID' and '期限' in cells:
                columns = {name: index for index, name in enumerate(cells)}
                continue
            if not columns or not cells or not cells[0].startswith('RVF-'):
                continue
            def cell(name):
                index = columns.get(name)
                return cells[index] if index is not None and index < len(cells) else ''
            due = date_of(cell('期限'))
            if (due and due < today and '据置き' in cell('対応')
                    and cell('状態').lower().startswith('open')):
                findings.append(finding('deferral-expired', cells[0], '%s:%d' % (relative, number),
                                        '%s, 据置き, due %s' % (cell('重大度'), due)))
    return findings


# ---------------------------------------------------------------- waivers


def apply_waivers(root, findings, today):
    """(kept findings, waiver findings)."""
    waived = set()
    extra = []
    rows = tsv_rows(root, WAIVERS)
    for number, cells in rows:
        cells += [''] * (5 - len(cells))
        kind, subject, reason, expires, written = cells[:5]
        where = '%s:%d' % (WAIVERS, number)
        end = date_of(expires)
        start = date_of(written)
        if kind not in KINDS or not subject or len(reason) < 8 or not end or not start:
            extra.append(finding('roster', subject or '?', where,
                                 'a waiver needs a kind, a subject, a reason in words, an expiry '
                                 'and the date it was written (YYYY-MM-DD)'))
            continue
        if start > today:
            extra.append(finding('roster', subject, where,
                                 'a waiver cannot be written after today (%s): the 60 days count from today' % start))
            continue
        if (end - start).days > WAIVER_LONGEST_DAYS:
            extra.append(finding('roster', subject, where,
                                 'a waiver may run at most %d days (%s to %s)' % (WAIVER_LONGEST_DAYS, start, end)))
            continue
        if end < today:
            extra.append(finding('waiver-expired', subject, where,
                                 'expired %s: fix the finding or decide again (%s)' % (end, reason)))
            continue
        matched = [one for one in findings if one['kind'] == kind and one['subject'] == subject]
        if not matched:
            extra.append(finding('waiver-unused', subject, where, 'matches no %s finding: delete it' % kind))
        for one in matched:
            waived.add(id(one))
    return [one for one in findings if id(one) not in waived], extra, len(rows)


# ---------------------------------------------------------------- run


def run(root, today):
    findings = []
    states = cr_states(root, findings, today)
    ruled, open_count = ruling_findings(read(os.path.join(root, RULINGS)), states, today)
    findings += ruled
    findings += wording_findings(root, read(os.path.join(root, RULINGS)), states)
    findings += provisional_findings(root)
    findings += name_findings(root)
    findings += deferral_findings(root, today)
    kept, extra, waiver_count = apply_waivers(root, findings, today)
    return kept + extra, open_count, waiver_count


def key_of(one):
    """The key a finding is held by: its kind, its subject and its file, without line numbers
    (a row that moves down the book keeps its key)."""
    strip = lambda text: re.sub(r':\d+$', '', text.split(' ')[0])
    return (one['kind'], re.sub(r':\d+$', '', one['subject']), strip(one['where']))


# Kinds the baseline never holds: a malformed roster row or a CR or waiver past its date stays red.
NEVER_HELD = ('roster', 'cr-overdue', 'waiver-expired', 'waiver-unused')
# Kinds that only warn: a 据置き review finding past its date is counted and named, never red
# (a date passing is not a change anybody made; rule 07 appendix A asks for it to be sorted again).
WARNED = ('deferral-expired',)
LOWER_COMMAND = 'python .claude/skills/spec-graph-check/check-unapplied-rulings.py --lower'
ACCEPT_COMMAND = 'python .claude/skills/spec-graph-check/check-unapplied-rulings.py --accept-new <reasons.tsv>'
BASELINE_HEAD = [
    '# Check 107: every row below is work still to do, not a permission. The check holds these findings so that',
    '# it can red a new one; a held row is not forgotten. missed-* rows are applied by the CR or thread named in',
    '# the ruling; stale rows need their state cell rewritten in rulings.md (the Integrator, steps in',
    '# b-unapplied-rulings/ledger-steps-before-107.md); missed-before-beta must reach 0 before the beta.',
    '# One row per key (kind, subject, file without line numbers); count is how many findings (for old-name,',
    '# lines) the key may have. A key that is not here, or that grows, is red. A swap across keys (one key',
    '# fixed, another key new) is red; a swap inside one key (one old-name line fixed and one added in the',
    '# same file) keeps the count and stays green.',
    '# After a fix: ' + LOWER_COMMAND + '  (refuses while any key is new or grown).',
    '# To hold a new finding: ' + ACCEPT_COMMAND + '  (a reason for each key).',
    '# class (what a person found on reading the ruling, b-unapplied-rulings 2026-12-26):',
    '#   missed-before-beta  not applied; fix before the beta    missed-after-beta  not applied; the plan puts it after the beta',
    '#   missed-api-names    an Agent API name not applied yet    missed-internal  not applied; nobody outside sees it',
    '#   stale     the code and spec carry the ruling (or a later ruling replaced it), but the state cell in',
    '#             rulings.md still says it waits: rewriting that cell is the work left',
    '#   work      an order about how sessions work; the state cell needs its closing words',
    '#   unseen    nobody has read the row yet',
    '# note: where the class came from. 「段 C の読み」 is the reading of 722 rows on 2026-12-26: 中身 says whether the',
    '#   ruling is in the code and spec (入っている, 一部, 入っていない, 後の裁定で要らなくなった, 確かめられない), 範囲 says',
    '#   who sees it (外 = a person or an AI, 内 = nobody outside). 「beta-triage の n 節」 is a section of',
    '#   b-unapplied-rulings/beta-triage.md.',
]


def holdable(one):
    return one['kind'] not in NEVER_HELD and one['kind'] not in WARNED


def read_baseline(root):
    """{key: (count, class, note)}; malformed rows are returned as roster findings."""
    held = {}
    problems = []
    for number, cells in tsv_rows(root, BASELINE):
        cells += [''] * (6 - len(cells))
        kind, subject, path, count, klass, note = cells[:6]
        if (kind not in KINDS or kind in NEVER_HELD or kind in WARNED or not subject or not count.isdigit()
                or klass not in CLASSES):
            problems.append(finding('roster', subject or '?', '%s:%d' % (BASELINE, number),
                                    'a baseline row needs a kind (not %s), a subject, a path, a count and a class (%s)'
                                    % (', '.join(NEVER_HELD + WARNED), ', '.join(CLASSES))))
            continue
        held[(kind, subject, path)] = (int(count), klass, note)
    return held, problems


def totals_of(findings):
    totals = {}
    for one in findings:
        if holdable(one):
            totals[key_of(one)] = totals.get(key_of(one), 0) + one['weight']
    return totals


def against_baseline(findings, held):
    """(new findings, {key: (now, held)} below the baseline, held findings). A key the baseline
    does not hold, or holds fewer times, is new; NEVER_HELD kinds are always new; WARNED kinds
    are in none of the three."""
    now = {}
    for one in findings:
        if one['kind'] not in WARNED:
            now.setdefault(key_of(one), []).append(one)
    new, below, kept = [], {}, []
    for key, ones in now.items():
        weight = sum(one['weight'] for one in ones)
        allowed = held.get(key, (0, '', ''))[0] if key[0] not in NEVER_HELD else 0
        (new if weight > allowed else kept).extend(ones)
    for key, (count, _, _) in held.items():
        weight = sum(one['weight'] for one in now.get(key, []))
        if weight < count:
            below[key] = (weight, count)
    return new, below, kept


def write_baseline(root, totals, classes):
    """Writes one row per key of totals with the (class, note) of classes."""
    lines = BASELINE_HEAD + ['kind\tsubject\tpath\tcount\tclass\tnote']
    for key in sorted(totals, key=lambda k: (KINDS.index(k[0]), k[1], k[2])):
        klass, note = classes[key]
        lines.append('\t'.join([key[0], key[1], key[2], str(totals[key]), klass, note]))
    with io.open(os.path.join(root, BASELINE), 'w', encoding='utf-8', newline='\n') as handle:
        handle.write('\n'.join(lines) + '\n')
    return len(totals)


def lower_baseline(root, findings):
    """Lowers the baseline to this run. Refuses, and writes nothing, while any key is new or has
    grown: lowering must never take a new finding in. Returns (ok, lines to print)."""
    held, problems = read_baseline(root)
    if problems:
        return False, ['REFUSE --lower: the baseline has %d malformed row(s); fix them first' % len(problems)]
    new, below, _ = against_baseline(findings, held)
    grown = sorted(set(key_of(one) for one in new if holdable(one)))
    if grown:
        return False, (['REFUSE --lower: %d key(s) are new or have grown; fix them, or hold them with %s'
                        % (len(grown), ACCEPT_COMMAND)]
                       + ['  NEW   %s\t%s\t%s' % key for key in grown])
    totals = totals_of(findings)
    rows = write_baseline(root, totals, {key: held[key][1:] for key in totals})
    return True, ['LOWERED %s: %d key(s) went down, %d key(s) left, holding %d finding(s)'
                  % (BASELINE, len(below), rows, sum(totals.values()))]


def accept_new(root, findings, reasons_path):
    """Holds the new and grown keys, each with the class and reason a person wrote in
    reasons_path (kind, subject, path, class, reason). Refuses, and writes nothing, if a key has
    no row with a class and a reason."""
    held, problems = read_baseline(root)
    if problems:
        return False, ['REFUSE --accept-new: the baseline has %d malformed row(s); fix them first' % len(problems)]
    reasons = {}
    if os.path.isfile(reasons_path):
        for line in io.open(reasons_path, encoding='utf-8'):
            cells = line.rstrip('\n').split('\t')
            if len(cells) >= 5 and not line.startswith('#') and cells[0] != 'kind':
                reasons[tuple(cells[:3])] = (cells[3].strip(), cells[4].strip())
    new, _, _ = against_baseline(findings, held)
    grown = sorted(set(key_of(one) for one in new if holdable(one)))
    missing = [key for key in grown
               if key not in reasons or reasons[key][0] not in CLASSES or not reasons[key][1]]
    if missing:
        return False, (['REFUSE --accept-new: %d key(s) have no row with a class (%s) and a reason in %s'
                        % (len(missing), ', '.join(CLASSES), reasons_path)]
                       + ['  NEED  %s\t%s\t%s\t<class>\t<reason>' % key for key in missing])
    totals = totals_of(findings)
    classes = {}
    for key in totals:
        if key not in held:
            classes[key] = reasons[key]                    # a new key: the class and reason written for it
        elif key in grown:
            classes[key] = (held[key][1], held[key][2] + ' / grown: ' + reasons[key][1])
        else:
            classes[key] = held[key][1:]
    write_baseline(root, totals, classes)
    return True, ['ACCEPTED %s\t%s\t%s\t%s' % (key + (reasons[key][1],)) for key in grown]


def report(findings, open_count, waiver_count, show_all, held):
    new, below, kept = against_baseline(findings, held)
    warned = [one for one in findings if one['kind'] in WARNED]
    by_kind = {kind: [one for one in new if one['kind'] == kind] for kind in KINDS}
    for kind in KINDS:
        rows = by_kind[kind]
        for one in rows if show_all else rows[:SHOWN_PER_KIND]:
            say('FAIL  %-16s %-14s %s  %s' % (kind, one['subject'], one['where'], one['detail']))
        if not show_all and len(rows) > SHOWN_PER_KIND:
            say('      %-16s ... and %d more (--list prints every one)' % (kind, len(rows) - SHOWN_PER_KIND))
    for one in warned if show_all else warned[:SHOWN_PER_KIND]:
        say('WARN  %-16s %-14s %s  %s' % (one['kind'], one['subject'], one['where'], one['detail']))
    if not show_all and len(warned) > SHOWN_PER_KIND:
        say('      %-16s ... and %d more (--list prints every one)' % ('deferral-expired', len(warned) - SHOWN_PER_KIND))
    if show_all:
        for one in kept:
            say('HELD  %-16s %-14s %s  %s' % (one['kind'], one['subject'], one['where'], one['detail']))
        for key, (weight, count) in sorted(below.items()):
            say('LOWER %-16s %-14s %s  %d -> %d' % (key[0], key[1], key[2], count, weight))
    by_class = {}
    for one in kept:
        klass = held.get(key_of(one), (0, 'unseen', ''))[1]
        by_class[klass] = by_class.get(klass, 0) + 1
    counted = [one for one in findings if one['kind'] not in WARNED]
    counts = ', '.join('%s %d' % (kind, len([1 for one in counted if one['kind'] == kind]))
                       for kind in KINDS if any(one['kind'] == kind for one in counted))
    reads = ', '.join('%d %s' % (open_count.get(how, 0), how) for how in ('指示', 'inside', 'partial'))
    classes = ', '.join('%s %d' % (klass, by_class[klass]) for klass in CLASSES if by_class.get(klass))
    say('%s  check 107: %d new finding(s) over the baseline; %d finding(s) in all (%s); %d held (%s); '
        '%d review deferral(s) past their date (warning). %d ruling row(s) read (%s); %d waiver(s).'
        % ('OK' if not new else 'FAIL', len(new), len(counted), counts, len(kept), classes, len(warned),
           sum(open_count.values()), reads, waiver_count))
    if warned:
        say('WARN  check 107: %d 据置き review finding(s) are past their date -- sort each again (rule 07, '
            'appendix A: fix, defer to a new date, or close); a date passing alone is not red' % len(warned))
    if below:
        say('LOWER check 107: %d key(s) are below the baseline -- lower it: %s' % (len(below), LOWER_COMMAND))
    return new


def self_test():
    """Builds a scratch tree with one violation of each kind and one clean case of each."""
    root = tempfile.mkdtemp(prefix='check107-')
    try:
        def put(relative, text):
            path = os.path.join(root, relative)
            os.makedirs(os.path.dirname(path), exist_ok=True)
            with io.open(path, 'w', encoding='utf-8') as handle:
                handle.write(text)
        put(RULINGS, '| # | 逐語 | 読み | 着地先 | 状態 |\n|---|---|---|---|---|\n'
            '| JDG-1 | a | b | c | 指示 —— `CR-10` が当てる |\n'        # landed-cr
            '| JDG-2 | a | b | c | 指示 —— `CR-11` が当てる |\n'        # open, in time: green
            '| JDG-3 | a | b | c | 指示 —— `CR-12` が当てる |\n'        # undeclared-cr
            '| JDG-4 | a | b | c | 指示 —— 各席が当てる |\n'            # no-applier
            '| JDG-5 | a | b | c | 指示 —— 作業の進め方であり、仕様に着地しない |\n'  # standing: green
            '| JDG-6 | a | b | c | 適用済 —— `CR-10` が当てた |\n'      # applied: green
            '| JDG-7 | a | b | c | 指示 —— `CR-13` が当てる |\n'        # overdue CR (the row itself is fine)
            '| JDG-8 | a | b | c | 指示 —— `CR-10` が当てる |\n'        # landed-cr, waived
            # The holes PR 176's verification found (2026-12-26). Each was green before the fix.
            '| JDG-19 | a | b | c | 指示 —— `CR-99` が当てる |\n'       # hole 1: CR-99 has no file (roster)
            '| JDG-20 | a | b | c | 適用済 —— 仕様へ着地（`CR-10`）。⚠️ コードはまだ |\n'  # hole 3: partial
            '| JDG-21 | a | b | c | 答えた —— JDG-2 で決まった。指示 —— `CR-10` が当てる |\n'  # hole 4: inside
            '| JDG-22 | a | b | c | `指示` —— `CR-10` が当てる |\n'     # hole 5: backquoted
            '| JDG-23 | a | b | c | 指示 —— 各席が当てる。仕様に着地しないとは限らない |\n'  # hole 6
            '| JDG-24 | a | b | c | 指示 —— `CR-10` が当てた分の残りを `CR-11` が当てる |\n'  # green: handed on
            '| JDG-25 | a | b | c | 適用済 —— 読みの ⚠️（12px は利用者はまだ見ていない）は答えが出た |\n'  # green
            '| JDG-26 | a | b | c | 適用済 —— `CR-10` が当てた。 旧の状態: 指示 —— `CR-12` が当てる |\n'  # green
            # The second round of the verification (2026-12-26). Each was green before the fix.
            '| JDG-27 | a | b | c | 適用済 —— 前の状態に戻した（`CR-10`）。⚠️ コードはまだ |\n'  # N5: only 旧の状態: cuts
            '| JDG-28 | a | b | c | 適用済 —— 仕様へ着地（`CR-10`）。コードは後の波で直す |\n'  # N7
            '| JDG-29 | a | b | c | 覆された（`JDG-88888`、2026-12-26） |\n'                 # N8: no such ruling
            '| JDG-30 | a | b | c | 適用済 —— `CR-9999` が当てた |\n'                        # N9: no such CR
            '| JDG-31 | a | b | c | TODO —— 後で見る |\n'                                     # a state word outside the list
            '| JDG-32 | a | b | c | 適用済 —— 進み順の輪（未着手 → 進行中）を足した |\n'      # green: 未着手 is a task state
            '| JDG-33 | a | 2026-09-07 | 表 T-1 |\n')                                         # green: the four-cell rows before the book
        for number in (10, 11, 13, 14):
            put('%s/CR-%d-a-change.md' % (CR_FILES, number), '# CR-%d\n' % number)
        put(CR_STATES, 'cr\tstate\tdate\tevidence\tdue\n'
            'CR-10\tlanded\t2026-11-29\t0eeb4031c\t\n'
            'CR-11\topen\t2026-12-20\t\t2027-01-31\n'
            'CR-13\topen\t2026-11-20\t\t2026-12-01\n'
            'CR-14\topen\t2026-12-20\t\t\n'                               # roster: no due
            'CR-99\topen\t2026-12-26\t\t2099-12-31\n'                     # hole 1: no file, due too far
            'CR-10\topen\t2026-12-26\t\t2027-01-31\n')                    # hole 2: listed twice
        put(NAMES, 'old\tnew\truling\tpaths\tpattern\n'
            'oldName\tnewName\tJDG-9\t\t\n'
            'goneName\tfreshName\tJDG-9\t\t\n'
            'bad\t\tnot-a-ruling\t\t\n')                                  # roster
        put('src/a.ts', 'const oldName = 1 // the old name is here\nconst oldNameLonger = 2\n')
        put('tests/a.test.ts', 'expect(row.oldName).toBe(1)\n')                # hole 8: tests
        put('tests/unit/grs-json-converter/b.test.ts', 'const oldName = 1\n')  # the converter: green
        put('src/b.ts', '// 未適用: まだ当てていない\n')                       # hole 9: Japanese
        put('docs/spec/_source/x.json', json.dumps({'members': [
            {'name': 'm', 'xProvisional': [{'provisionalRow': 'PN-1', 'basis': 'JDG-9',
                                            'alphaName': 'oldName', 'provisionalName': 'newName',
                                            'note': 'final, not applied yet'}]},
            {'name': 'n'}]}))
        put('docs/review/r.md', '| ID | 重大度 | 対応 | 状態 | 期限 |\n|---|---|---|---|---|\n'
            '| RVF-1 | Medium | 据置き (deferred) | open | 2026-12-14 |\n'   # expired
            '| RVF-2 | Low | 据置き (deferred) | open | 2027-01-14 |\n'     # in time
            '| RVF-3 | Medium | 据置き (deferred) | closed | 2026-12-14 |\n')  # closed
        put(WAIVERS, 'kind\tsubject\treason\texpires\twritten\n'
            'landed-cr\tJDG-8\tthe owner holds this one for the 2.0.0 batch\t2027-01-10\t2026-12-26\n'
            'old-name\tnoSuchName\tleft over from an earlier batch of names\t2027-01-10\t2026-12-26\n'
            'deferral-expired\tRVF-9\tan old waiver whose date has passed\t2026-12-20\t2026-12-01\n'
            'landed-cr\tJDG-1\ttoo long a hold for any waiver\t2027-06-01\t2026-12-26\n'
            'landed-cr\tJDG-1\tx\t2027-01-01\t2026-12-26\n'
            'landed-cr\tJDG-22\twritten in the future to stretch the limit\t2027-04-20\t2027-02-20\n')  # hole 7
        findings, _, _ = run(root, datetime.date(2026, 12, 26))
        got = sorted((one['kind'], one['subject']) for one in findings)
        want = sorted([
            ('landed-cr', 'JDG-1'), ('undeclared-cr', 'JDG-3'), ('no-applier', 'JDG-4'),
            ('cr-overdue', 'CR-13'), ('roster', 'CR-14'), ('roster', 'bad'),
            ('old-name', 'oldName'), ('provisional', 'docs/spec/_source/x.json:PN-1'),
            ('deferral-expired', 'RVF-1'), ('waiver-unused', 'noSuchName'),
            ('waiver-expired', 'RVF-9'), ('roster', 'JDG-1'), ('roster', 'JDG-1'),
            # the holes
            ('roster', 'CR-99'), ('roster', 'CR-99'),
            ('roster', 'CR-10'),
            ('landed-cr', 'JDG-20'), ('landed-cr', 'JDG-21'), ('landed-cr', 'JDG-22'), ('no-applier', 'JDG-23'),
            ('roster', 'JDG-22'), ('old-name', 'oldName'), ('provisional', 'src/b.ts:1'),
            # the second round
            ('state-word', 'JDG-21'), ('landed-cr', 'JDG-27'), ('landed-cr', 'JDG-28'),
            ('unknown-id', 'JDG-29'), ('unknown-id', 'JDG-30'), ('state-word', 'JDG-31'),
        ])
        ok = got == want
        if not ok and '--verbose' in sys.argv:
            say('got  %s' % got)
            say('want %s' % sorted(want))
        say('%s  self-test: %d finding(s) on the scratch tree, one of each kind; %s'
            % ('OK' if ok else 'FAIL', len(got), 'as expected' if ok else
               'missing %s, unexpected %s' % (sorted(set(want) - set(got)), sorted(set(got) - set(want)))))
        # A waiver may only hold back what it names: with JDG-8's waiver gone, JDG-8 reds.
        put(WAIVERS, 'kind\tsubject\treason\texpires\twritten\n')
        again, _, _ = run(root, datetime.date(2026, 12, 26))
        held = ('landed-cr', 'JDG-8') in [(one['kind'], one['subject']) for one in again]
        say('%s  self-test: without its waiver, JDG-8 reds' % ('OK' if held else 'FAIL'))
        return 0 if ok and held and baseline_self_test(root, put) else 1
    finally:
        shutil.rmtree(root, ignore_errors=True)


def baseline_self_test(root, put):
    """The baseline holds findings by key: a new key or a key that grows reds, a key that shrinks
    asks for --lower, --lower refuses while any key is new or grown, --accept-new holds a key only
    with a class and a reason, and a 据置き review finding past its date only warns."""
    today = datetime.date(2026, 12, 26)
    base_rulings = read(os.path.join(root, RULINGS))
    base_source = read(os.path.join(root, 'src/a.ts'))
    fixed_one = base_rulings.replace('| JDG-1 | a | b | c | 指示 —— `CR-10` が当てる |',
                                     '| JDG-1 | a | b | c | 適用済 —— 0eeb4031c |')
    new_row = '| JDG-34 | a | b | c | 指示 —— `CR-10` が当てる |\n'
    reasons = os.path.join(root, 'reasons.tsv')

    def outcome():
        findings, _, _ = run(root, today)
        held, _ = read_baseline(root)
        new, below, _ = against_baseline(findings, held)
        return (sorted(key_of(one)[:2] for one in new if holdable(one)), sorted(key[:2] for key in below))

    findings, _, _ = run(root, today)
    totals = totals_of(findings)
    write_baseline(root, totals, {key: ('unseen', '') for key in totals})
    cases = []
    cases.append(('the same tree is green against its own baseline', outcome(), ([], [])))
    put(RULINGS, base_rulings + new_row)
    cases.append(('a new row reds', outcome(), ([('landed-cr', 'JDG-34')], [])))
    put(RULINGS, fixed_one + new_row)
    cases.append(('a swap across keys (JDG-1 fixed, JDG-34 new) reds although the count is the same', outcome(),
                  ([('landed-cr', 'JDG-34')], [('landed-cr', 'JDG-1')])))
    before = read(os.path.join(root, BASELINE))
    findings, _, _ = run(root, today)
    ok, _ = lower_baseline(root, findings)
    cases.append(('--lower refuses while a key is new, and writes nothing', (ok, read(os.path.join(root, BASELINE)) == before),
                  (False, True)))
    put(RULINGS, base_rulings)
    put('src/a.ts', base_source + 'const again = oldName\n')
    cases.append(('one more line of an old name in the same file reds', outcome(), ([('old-name', 'oldName')], [])))
    put('src/a.ts', base_source)
    put(BASELINE, before.replace('landed-cr\tJDG-20\t%s\t1\tunseen\t' % RULINGS,
                                 'landed-cr\tJDG-20\t%s\t1\tstale\tread by hand' % RULINGS))
    put(RULINGS, fixed_one)
    cases.append(('a fix alone is green and asks to lower the baseline', outcome(), ([], [('landed-cr', 'JDG-1')])))
    findings, _, _ = run(root, today)
    ok, _ = lower_baseline(root, findings)
    held, _ = read_baseline(root)
    cases.append(('--lower drops the fixed key and keeps the class a person wrote',
                  (ok, ('landed-cr', 'JDG-1', RULINGS) in held, held.get(('landed-cr', 'JDG-20', RULINGS), (0, ''))[1]),
                  (True, False, 'stale')))
    put(RULINGS, fixed_one + new_row)
    findings, _, _ = run(root, today)
    put('reasons.tsv', 'kind\tsubject\tpath\tclass\treason\nlanded-cr\tJDG-34\t%s\tmissed-internal\t\n' % RULINGS)
    ok, _ = accept_new(root, findings, reasons)
    cases.append(('--accept-new refuses a key without a reason', (ok, outcome()[0]), (False, [('landed-cr', 'JDG-34')])))
    put('reasons.tsv', 'kind\tsubject\tpath\tclass\treason\nlanded-cr\tJDG-34\t%s\tmissed-internal\tthe CR is being reopened\n' % RULINGS)
    ok, _ = accept_new(root, findings, reasons)
    held, _ = read_baseline(root)
    cases.append(('--accept-new holds the key with the class and reason written for it',
                  (ok, outcome()[0], held.get(('landed-cr', 'JDG-34', RULINGS), (0, '', ''))[1:]),
                  (True, [], ('missed-internal', 'the CR is being reopened'))))
    # RVF-1 in the scratch tree is past its date: it warns and is neither new nor held.
    findings, _, _ = run(root, today)
    new, _, kept = against_baseline(findings, held)
    cases.append(('a 据置き review finding past its date warns and does not red',
                  ([one['subject'] for one in findings if one['kind'] == 'deferral-expired'],
                   [one for one in new + kept if one['kind'] == 'deferral-expired']), (['RVF-1'], [])))
    put(RULINGS, base_rulings)
    good = True
    for label, got, want in cases:
        good = good and got == want
        say('%s  self-test (baseline): %s%s' % ('OK' if got == want else 'FAIL', label,
                                               '' if got == want else ' -- got %s, want %s' % (got, want)))
    return good


def main(argv):
    if '--self-test' in argv:
        return self_test()
    today = datetime.datetime.now(datetime.timezone.utc).date()
    tsv_out = None
    positional = []
    index = 0
    while index < len(argv):
        one = argv[index]
        if one == '--today':
            today = date_of(argv[index + 1]) or today
            index += 1
        elif one in ('--tsv', '--accept-new'):
            tsv_out = argv[index + 1] if one == '--tsv' else tsv_out
            index += 1
        elif not one.startswith('--'):
            positional.append(one)
        index += 1
    root = positional[0] if positional else os.getcwd()
    findings, open_count, waiver_count = run(root, today)
    if '--write-baseline' in argv:
        say('REFUSE --write-baseline is gone: use --lower after a fix (it refuses while any key is new or '
            'grown), or --accept-new <reasons.tsv> to hold a new finding with a reason')
        return 2
    if '--lower' in argv or '--accept-new' in argv:
        if '--lower' in argv:
            ok, lines = lower_baseline(root, findings)
        else:
            at = argv.index('--accept-new')
            ok, lines = accept_new(root, findings, argv[at + 1] if at + 1 < len(argv) else '')
        for line in lines:
            say(line)
        if not ok:
            return 1
    held, problems = read_baseline(root)
    findings += problems
    new = report(findings, open_count, waiver_count, '--list' in argv, held)
    if tsv_out:
        with io.open(tsv_out, 'w', encoding='utf-8') as handle:
            handle.write('kind\tsubject\twhere\tdetail\theld\n')
            news = set(id(one) for one in new)
            for one in findings:
                state = 'warn' if one['kind'] in WARNED else 'new' if id(one) in news else 'held'
                handle.write('\t'.join(one[key].replace('\t', ' ') for key in ('kind', 'subject', 'where', 'detail'))
                             + '\t' + state + '\n')
    return 0 if not new else 1


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
