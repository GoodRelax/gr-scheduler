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

WHAT GOES RED, one finding per line, each with its kind:

  landed-cr       a ruling reads 指示 and names a CR that
                  ruling-application-cr-states.tsv calls landed or withdrawn.
                  The CR is done, so the row is either applied (write the
                  state it reached) or orphaned (hand it to a CR that is open).
  undeclared-cr   a ruling reads 指示 and names a CR that the CR states file
                  does not list. Nobody has said whether that CR is still open.
  cr-overdue      the CR states file lists a CR as open past its due date.
  no-applier      a ruling reads 指示 and names no CR, and its state is not a
                  standing order (着地しない / 毎回守る). 「各席が当てる」 or
                  「後の CR が当てる」 names nobody who can be asked.
  provisional     a manuscript under docs/spec/_source still holds an
                  `xProvisional` item, or src/ or docs/spec/_source holds the
                  words "not applied yet". A decided-but-not-applied mark is
                  a debt with no date.
  old-name        a name that ruling-application-decided-names.tsv says was
                  replaced still appears where that row says to look.
  deferral-expired a review finding (an `RVF-` row under docs/review/) whose
                  response is 据置き and whose state is open has passed the
                  date in its 期限 column (rule 07, appendix A: 期限までに直せ
                  なければ仕分け直す).
  roster          a row of one of the three files above is malformed: an open
                  CR without a due date, a landed CR without evidence, a name
                  row without a ruling, a waiver without a reason or a date.
  waiver-expired  a waiver's date has passed.
  waiver-unused   a waiver matches no finding: delete it.

THE WAIVERS (ruling-application-waivers.tsv). The only way to hold a finding
back. Each row names the finding by kind and subject, says why in words, and
carries an expiry date (YYYY-MM-DD, at most 60 days after the row is written
-- the check reds a longer one). There is no baseline count: a count lets a
new finding hide behind an old one that was fixed.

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
SOURCE_JSON = 'docs/spec/_source'
REVIEWS = 'docs/review'
DEFAULT_NAME_PATHS = ['src/**/*.ts', 'src/**/*.json', 'docs/spec/**/*.md', 'docs/spec/**/*.json']
NOT_APPLIED_PATHS = ['src/**/*.ts', 'src/**/*.json', 'docs/spec/_source/**/*.json']
WAIVER_LONGEST_DAYS = 60
SHOWN_PER_KIND = 12

ROW = re.compile(r'^\| (JDG-\d+) \|')
CR_ID = re.compile(r'CR-(\d+)')
STANDING = re.compile(r'着地しない|毎回守る')
DATE = re.compile(r'^(\d{4})-(\d{2})-(\d{2})$')
NOT_APPLIED = re.compile(r'not applied yet', re.IGNORECASE)
KINDS = ['landed-cr', 'undeclared-cr', 'cr-overdue', 'no-applier', 'provisional', 'old-name',
         'deferral-expired', 'roster', 'waiver-expired', 'waiver-unused']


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


def finding(kind, subject, where, detail):
    return {'kind': kind, 'subject': subject, 'where': where, 'detail': detail}


# ---------------------------------------------------------------- rulings


def state_of(line):
    """The last cell of a ruling row, with the decoration in front of its first word struck."""
    cells = re.split(r'(?<!\\)\|', line.rstrip('\r\n'))
    cells = [cell.strip() for cell in cells[1:-1]] if len(cells) > 2 else []
    return cells[-1] if cells else ''


def open_rows(text):
    """[(ruling id, line number, state)] of every row whose state cell begins with 指示."""
    found = []
    for number, line in enumerate(text.split('\n'), 1):
        head = ROW.match(line)
        if not head:
            continue
        state = state_of(line)
        if state.lstrip('*⭐⚠️ ').startswith('指示'):
            found.append((head.group(1), number, state))
    return found


def cr_states(root, findings):
    """{CR number: (state, due date or None)}; malformed rows become roster findings."""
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
        if state == 'open' and not date_of(due):
            findings.append(finding('roster', cr, where, 'an open CR needs a due date (YYYY-MM-DD)'))
        if state != 'open' and (not date_of(when) or not evidence):
            findings.append(finding('roster', cr, where,
                                    'a %s CR needs the date it was %s and the evidence (a commit or a PR)'
                                    % (state, state)))
        states[match.group(1)] = (state, date_of(due))
    return states


def ruling_findings(text, states, today):
    findings = []
    rows = open_rows(text)
    for ruling, number, state in rows:
        where = '%s:%d' % (RULINGS, number)
        crs = list(dict.fromkeys(CR_ID.findall(state)))
        if not crs:
            if not STANDING.search(state):
                findings.append(finding('no-applier', ruling, where, state[:120]))
            continue
        for cr in crs:
            known = states.get(cr)
            if known is None:
                findings.append(finding('undeclared-cr', ruling, where,
                                        'names CR-%s, which %s does not list' % (cr, CR_STATES)))
            elif known[0] in ('landed', 'withdrawn'):
                findings.append(finding('landed-cr', ruling, where,
                                        'reads 指示 and names CR-%s, which is %s' % (cr, known[0])))
    for cr, (state, due) in sorted(states.items(), key=lambda item: int(item[0])):
        if state == 'open' and due and due < today:
            waiting = len([1 for _, _, s in rows if re.search(r'CR-%s(?!\d)' % cr, s)])
            findings.append(finding('cr-overdue', 'CR-%s' % cr, CR_STATES,
                                    'open past its due date %s; %d ruling row(s) wait on it' % (due, waiting)))
    return findings, len(rows)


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
                if relative.startswith('docs/spec/output/') or not os.path.isfile(path):
                    continue
                count = len([1 for line in read(path).split('\n')
                             if token.search(line) and '"alphaName"' not in line])
                if count:
                    hits[relative] = count
        for relative, count in sorted(hits.items()):
            findings.append(finding('old-name', old, relative,
                                    '%d line(s) still say %s; %s decided %s' % (count, old, ruling, new)))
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
    states = cr_states(root, findings)
    ruled, open_count = ruling_findings(read(os.path.join(root, RULINGS)), states, today)
    findings += ruled
    findings += provisional_findings(root)
    findings += name_findings(root)
    findings += deferral_findings(root, today)
    kept, extra, waiver_count = apply_waivers(root, findings, today)
    return kept + extra, open_count, waiver_count


def report(findings, open_count, waiver_count, show_all):
    by_kind = {kind: [one for one in findings if one['kind'] == kind] for kind in KINDS}
    for kind in KINDS:
        rows = by_kind[kind]
        for one in rows if show_all else rows[:SHOWN_PER_KIND]:
            say('FAIL  %-16s %-14s %s  %s' % (kind, one['subject'], one['where'], one['detail']))
        if not show_all and len(rows) > SHOWN_PER_KIND:
            say('      %-16s ... and %d more (--list prints every one)' % (kind, len(rows) - SHOWN_PER_KIND))
    counts = ', '.join('%s %d' % (kind, len(by_kind[kind])) for kind in KINDS if by_kind[kind])
    say('%s  check 107: %d finding(s)%s. %d ruling row(s) read 指示; %d waiver(s). Baseline 0'
        % ('OK' if not findings else 'FAIL', len(findings), ' (' + counts + ')' if counts else '',
           open_count, waiver_count))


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
            '| JDG-8 | a | b | c | 指示 —— `CR-10` が当てる |\n')       # landed-cr, waived
        put(CR_STATES, 'cr\tstate\tdate\tevidence\tdue\n'
            'CR-10\tlanded\t2026-11-29\t0eeb4031c\t\n'
            'CR-11\topen\t\t\t2027-01-31\n'
            'CR-13\topen\t\t\t2026-12-01\n'
            'CR-14\topen\t\t\t\n')                                       # roster: no due
        put(NAMES, 'old\tnew\truling\tpaths\tpattern\n'
            'oldName\tnewName\tJDG-9\t\t\n'
            'goneName\tfreshName\tJDG-9\t\t\n'
            'bad\t\tnot-a-ruling\t\t\n')                                  # roster
        put('src/a.ts', 'const oldName = 1 // the old name is here\nconst oldNameLonger = 2\n')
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
            'landed-cr\tJDG-1\tx\t2027-01-01\t2026-12-26\n')
        findings, _, _ = run(root, datetime.date(2026, 12, 26))
        got = sorted((one['kind'], one['subject']) for one in findings)
        want = sorted([
            ('landed-cr', 'JDG-1'), ('undeclared-cr', 'JDG-3'), ('no-applier', 'JDG-4'),
            ('cr-overdue', 'CR-13'), ('roster', 'CR-14'), ('roster', 'bad'),
            ('old-name', 'oldName'), ('provisional', 'docs/spec/_source/x.json:PN-1'),
            ('deferral-expired', 'RVF-1'), ('waiver-unused', 'noSuchName'),
            ('waiver-expired', 'RVF-9'), ('roster', 'JDG-1'), ('roster', 'JDG-1'),
        ])
        ok = got == want
        say('%s  self-test: %d finding(s) on the scratch tree, one of each kind; %s'
            % ('OK' if ok else 'FAIL', len(got), 'as expected' if ok else
               'missing %s, unexpected %s' % (sorted(set(want) - set(got)), sorted(set(got) - set(want)))))
        # A waiver may only hold back what it names: with JDG-8's waiver gone, JDG-8 reds.
        put(WAIVERS, 'kind\tsubject\treason\texpires\twritten\n')
        again, _, _ = run(root, datetime.date(2026, 12, 26))
        held = ('landed-cr', 'JDG-8') in [(one['kind'], one['subject']) for one in again]
        say('%s  self-test: without its waiver, JDG-8 reds' % ('OK' if held else 'FAIL'))
        return 0 if ok and held else 1
    finally:
        shutil.rmtree(root, ignore_errors=True)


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
        elif one == '--tsv':
            tsv_out = argv[index + 1]
            index += 1
        elif not one.startswith('--'):
            positional.append(one)
        index += 1
    root = positional[0] if positional else os.getcwd()
    findings, open_count, waiver_count = run(root, today)
    report(findings, open_count, waiver_count, '--list' in argv)
    if tsv_out:
        with io.open(tsv_out, 'w', encoding='utf-8') as handle:
            handle.write('kind\tsubject\twhere\tdetail\n')
            for one in findings:
                handle.write('\t'.join(one[key].replace('\t', ' ') for key in ('kind', 'subject', 'where', 'detail')) + '\n')
    return 0 if not findings else 1


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
