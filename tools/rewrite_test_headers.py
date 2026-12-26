# -*- coding: utf-8 -*-
"""Rewrite the head of each tests/**/*.ts file to the R3 `// File:` form (RVF-52).

What it does, per file under tests/:

  1. The first non-blank line is a kindless role line `// <role>`: it becomes
     `// File: <Name>: <role>`. <Name> is the file name without `.ts`.
  2. A `// WHY: ...` line becomes `// Why: ...`; a `// WHY:` line that follows
     one directly (same indent) loses its head and carries on the form.
  3. Nothing else changes. A file already opening with `// File:` is left as
     it is.

What it leaves for a hand, and lists: a file whose first line is the old
`// see <ID>` line, a code line, a block comment, an empty `//`, a `///`
directive, or a line that already opens with another kind (`// Spec:`,
`// Why:`, `// Summary:` ...). Those files have no role line to carry over, so a
role has to be written by a person.

It is idempotent: a second run over its own output changes nothing. It reads
and writes UTF-8 and keeps a file's line ending (LF or CRLF).

  python tools/rewrite_test_headers.py --check     count; write nothing
  python tools/rewrite_test_headers.py --apply     rewrite in place
  python tools/rewrite_test_headers.py --self-test  run on a scratch tree
  python tools/rewrite_test_headers.py --list      the files left for a hand

Run it on the switch day of check 55's strict reading, never before (see the
docstring of .claude/skills/spec-graph-check/check-comment-rules.py, "THE
STRICT TESTS READING"). It is not wired into check.sh.
"""
import io
import os
import re
import sys
import tempfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

# A first line that is already some other kind, or is not a role line.
OTHER_HEAD = re.compile(
    r'^//\s*(?:File:|see\s|Spec:|Why:|WHY:|Summary:|Temporary:|Trap:|TRAP:|'
    r'STOP:|STEP:|Step:|DEVIATION:|Unimplemented:|Provisional:|Section:|'
    r'Consistency:|@|eslint-|/)')
ROLE = re.compile(r'^//[ \t]+(\S.*?)[ \t]*$')
WHY = re.compile(r'^([ \t]*)// WHY:[ \t]*(.*)$')
WHY_NEXT = re.compile(r'^([ \t]*)// WHY:[ \t]*(.*)$')


def rewrite(text, name):
    """(new text, rewrote the head?, left for a hand?) for one file's text."""
    nl = '\r\n' if '\r\n' in text else '\n'
    lines = text.split(nl)
    head = False
    hand = False
    for index, line in enumerate(lines):
        if not line.strip():
            continue
        found = ROLE.match(line)
        if found and not OTHER_HEAD.match(line):
            lines[index] = '// File: %s: %s' % (name, found.group(1))
            head = True
        elif not line.startswith('// File:'):
            hand = True
        break
    else:
        pass
    changed_why = False
    previous_indent = None
    for index, line in enumerate(lines):
        found = WHY.match(line)
        if not found:
            previous_indent = None
            continue
        indent, rest = found.group(1), found.group(2)
        if previous_indent == indent:
            lines[index] = '%s// %s' % (indent, rest)
        else:
            lines[index] = '%s// Why: %s' % (indent, rest)
        previous_indent = indent
        changed_why = True
    return nl.join(lines), head or changed_why, hand


def files(top):
    for folder, _dirs, names in os.walk(top):
        for name in sorted(names):
            if name.endswith('.ts'):
                yield os.path.join(folder, name)


def run(tests_dir, apply):
    rewritten = 0
    hand = []
    for path in sorted(files(tests_dir)):
        with io.open(path, encoding='utf-8', newline='') as handle:
            text = handle.read()
        name = os.path.basename(path)[:-3]
        new, changed, left = rewrite(text, name)
        if left:
            hand.append(os.path.relpath(path, os.path.dirname(tests_dir)))
        if changed and new != text:
            rewritten += 1
            if apply:
                with io.open(path, 'w', encoding='utf-8', newline='') as out:
                    out.write(new)
    return rewritten, hand


def self_test():
    cases = (
        ('// CR-1: a role\n\nimport x from "y"\n',
         '// File: a.test: CR-1: a role\n\nimport x from "y"\n', False),
        ('// File: a.test: a role\nimport x\n',
         '// File: a.test: a role\nimport x\n', False),
        ('// see CR-541, HF-2\n\nimport x\n',
         '// see CR-541, HF-2\n\nimport x\n', True),
        ('import x from "y"\n', 'import x from "y"\n', True),
        ('// Unit tests: the bar\r\n\r\nimport x\r\n',
         '// File: a.test: Unit tests: the bar\r\n\r\nimport x\r\n', False),
        ('// File: a.test: r\n  // WHY: first\n  // WHY: second\n  // WHY: third'
         '\n\n  // WHY: lone\n',
         '// File: a.test: r\n  // Why: first\n  // second\n  // third'
         '\n\n  // Why: lone\n', False),
    )
    failures = []
    for text, want, want_hand in cases:
        got, _changed, hand = rewrite(text, 'a.test')
        again, _c2, _h2 = rewrite(got, 'a.test')
        if got != want or hand != want_hand:
            failures.append('rewrite %r -> %r (hand %s)' % (text, got, hand))
        if again != got:
            failures.append('not idempotent on %r' % text)
    with tempfile.TemporaryDirectory() as scratch:
        tests = os.path.join(scratch, 'tests')
        os.makedirs(os.path.join(tests, 'unit'))
        path = os.path.join(tests, 'unit', 'x.test.ts')
        with io.open(path, 'w', encoding='utf-8', newline='') as handle:
            handle.write('// CR-2: x\nimport a\n')
        first, _ = run(tests, True)
        second, _ = run(tests, True)
        with io.open(path, encoding='utf-8', newline='') as handle:
            body = handle.read()
        if (first, second) != (1, 0) or not body.startswith(
                '// File: x.test: CR-2: x\n'):
            failures.append('run on a tree: %s %s %r' % (first, second, body))
    for failure in failures:
        print('FAIL     rewrite_test_headers self-test: ' + failure)
    if failures:
        return 1
    print('OK       rewrite_test_headers self-test: %d cases, idempotent'
          % len(cases))
    return 0


def main(argv):
    if '--self-test' in argv:
        return self_test()
    tests = os.path.join(ROOT, 'tests')
    if '--apply' in argv:
        count, hand = run(tests, True)
        print('OK       rewrote %d file(s); %d left for a hand' % (count, len(hand)))
    else:
        count, hand = run(tests, False)
        print('INFO     %d file(s) would be rewritten; %d left for a hand'
              % (count, len(hand)))
    if '--list' in argv:
        for path in hand:
            print('         ' + path)
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
