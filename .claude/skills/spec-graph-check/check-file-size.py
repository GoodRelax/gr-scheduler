# -*- coding: utf-8 -*-
"""Check 100 -- no hand-written src file grows past 1,000 lines (JDG-695, CR-578 section 5.1).

WHY THIS EXISTS. JDG-695 (owner, 2026-09-26) says a hand-written src file
over 1,000 lines MUST be split, and that a check stops any file from
crossing 1,000 again. CR-578 split frame-loop.ts from 4,495 hand lines to
under 1,000; nothing stopped the next feature from growing it back.

WHAT IS COUNTED. Every tracked src/**/*.ts file (git ls-files), line by
line, leaving out the generated regions: the lines from a line holding
"<generated -- do not edit by hand>" through the line holding
"</generated>" (the same rule as the awk count CR-578 used). Tracked files
only, as check 97 does: an untracked scratch file is not part of the tree.

THE RATCHET (file-size-baseline.txt beside this script, one
"<count> <path>" per line, "#" comments allowed):
  - a file over 1,000 hand lines that is not held in the baseline FAILS;
  - a held file that grew past its held count FAILS;
  - a held file that shrank prints OK and asks for the line to be lowered
    in the same commit; a held file now at 1,000 or less asks for its line
    to leave;
  - a held path that no longer exists asks for its line to leave.
Raising a line needs the owner's OK (JDG-520), like checks 60 and 96.

Usage:
  python .claude/skills/spec-graph-check/check-file-size.py               the gate
  python .claude/skills/spec-graph-check/check-file-size.py --list        every file over the limit
  python .claude/skills/spec-graph-check/check-file-size.py --print-baseline
  python .claude/skills/spec-graph-check/check-file-size.py --self-test
Exit 0 green, 1 red.
"""
import os
import subprocess
import sys

LIMIT = 1000
HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, '..', '..', '..'))
BASELINE = os.path.join(HERE, 'file-size-baseline.txt')
REL_BASELINE = '.claude/skills/spec-graph-check/file-size-baseline.txt'
GENERATED_OPEN = '<generated -- do not edit by hand>'
GENERATED_CLOSE = '</generated>'


def hand_lines(text):
    """Count the lines outside the generated regions."""
    count = 0
    inside = False
    for line in text.splitlines():
        if GENERATED_OPEN in line:
            inside = True
        if not inside:
            count += 1
        if GENERATED_CLOSE in line:
            inside = False
    return count


def tracked_sources():
    out = subprocess.run(['git', 'ls-files', 'src'], cwd=ROOT, capture_output=True,
                         text=True, encoding='utf-8', check=True).stdout
    return sorted(p for p in out.splitlines() if p.endswith('.ts'))


def measure():
    sizes = {}
    for path in tracked_sources():
        full = os.path.join(ROOT, path)
        if not os.path.isfile(full):
            continue
        with open(full, encoding='utf-8') as handle:
            sizes[path] = hand_lines(handle.read())
    return sizes


def read_baseline(path=BASELINE):
    held = {}
    with open(path, encoding='utf-8') as handle:
        for raw in handle:
            line = raw.strip()
            if not line or line.startswith('#'):
                continue
            count, name = line.split(None, 1)
            held[name] = int(count)
    return held


def verdict(sizes, held):
    """Return (failures, asks) as lists of message strings."""
    failures = []
    asks = []
    for path, count in sorted(sizes.items()):
        if count <= LIMIT:
            continue
        if path not in held:
            failures.append('%s has %d hand-written lines, over %d, and is not held in %s: split it (JDG-695)'
                            % (path, count, LIMIT, REL_BASELINE))
        elif count > held[path]:
            failures.append('%s grew from %d to %d hand-written lines (held in %s): split it, never raise the line '
                            'without the owner (JDG-520)' % (path, held[path], count, REL_BASELINE))
        elif count < held[path]:
            asks.append('%s shrank from %d to %d hand-written lines: lower its line in %s in this commit'
                        % (path, held[path], count, REL_BASELINE))
    for path, count in sorted(held.items()):
        if path not in sizes:
            asks.append('%s is held at %d but is gone: remove its line from %s' % (path, count, REL_BASELINE))
        elif sizes[path] <= LIMIT:
            asks.append('%s is down to %d hand-written lines, within %d: remove its line from %s'
                        % (path, sizes[path], LIMIT, REL_BASELINE))
    return failures, asks


def gate():
    sizes = measure()
    held = read_baseline()
    failures, asks = verdict(sizes, held)
    for message in failures:
        print('FAIL     ' + message)
    for message in asks:
        print('OK       ' + message)
    over = sum(1 for c in sizes.values() if c > LIMIT)
    if failures:
        return 1
    print('OK       %d src file(s) measured; %d over %d hand-written lines, every one held at or above its count '
          '(JDG-695 ratchet)' % (len(sizes), over, LIMIT))
    return 0


def print_baseline():
    for path, count in sorted(measure().items(), key=lambda item: (-item[1], item[0])):
        if count > LIMIT:
            print('%d %s' % (count, path))
    return 0


def list_over():
    for path, count in sorted(measure().items(), key=lambda item: (-item[1], item[0])):
        if count > LIMIT:
            print('%6d  %s' % (count, path))
    return 0


def self_test():
    ok = True
    text = 'a\n// <generated -- do not edit by hand>\nb\nc\n// </generated>\nd\n'
    if hand_lines(text) != 2:
        print('FAIL     self-test: the generated region was counted (%d)' % hand_lines(text))
        ok = False
    cases = [
        ('a new file over the limit', {'x.ts': 1001}, {}, 1, 0),
        ('a held file that grew', {'x.ts': 1200}, {'x.ts': 1100}, 1, 0),
        ('a held file that shrank', {'x.ts': 1050}, {'x.ts': 1100}, 0, 1),
        ('a held file within the limit', {'x.ts': 900}, {'x.ts': 1100}, 0, 1),
        ('a held file that is gone', {}, {'x.ts': 1100}, 0, 1),
        ('a file at exactly the limit', {'x.ts': 1000}, {}, 0, 0),
        ('a held file unchanged', {'x.ts': 1100}, {'x.ts': 1100}, 0, 0),
    ]
    for label, sizes, held, want_fail, want_ask in cases:
        failures, asks = verdict(sizes, held)
        if len(failures) != want_fail or len(asks) != want_ask:
            print('FAIL     self-test: %s -> %d failure(s), %d ask(s); wanted %d, %d'
                  % (label, len(failures), len(asks), want_fail, want_ask))
            ok = False
    if ok:
        print('OK       check 100 self-test: generated regions left out; a new crossing and a growth red, '
              'a shrink and a gone file asked, the limit itself green')
    return 0 if ok else 1


def main(argv):
    if '--self-test' in argv:
        return self_test()
    if '--print-baseline' in argv:
        return print_baseline()
    if '--list' in argv:
        return list_over()
    return gate()


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
