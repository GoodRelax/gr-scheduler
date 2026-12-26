# -*- coding: utf-8 -*-
"""Check 105 -- no unit of the Framework layer is marked pure.

WHY THIS EXISTS. A pure unit holds a rule: a calculation, a choice, a
transition. Rule 07 R2 "CA" and "SoC" (MUST) put a rule in the layer that owns
it, table T-060 LY-3 puts transitions in UseCase, and ADR-001 says the shell
holds no algorithm. The whole-spec review of 2026-11-28 closed RVF-42 after
moving three named rules out of SingleHtmlShell, and nothing stopped the next
rule from moving in: the layer and name audit of 2026-12-25 (findings A-2,
A-3, A-4, A-6) found four Framework units marked pure in table T-075 and the
pure top-level functions of the shell grown from 235 to 286.

WHAT IS READ.
  - table T-062 (docs/spec/spec-ch*.md, "| CP-n | `layer` | `Component` |"):
    which components are in the layer Framework;
  - table T-075 ("| UF-n | `Component` | `file.ts` | `purity` |"): the units
    of those components whose purity column is `pure`;
  - every tracked src/framework/**/*.ts file: a unit whose head comment says
    "@purity pure" (the code's copy of the T-075 column).
A unit is a finding when EITHER source marks it pure.

THE ROSTER (framework-pure-units-roster.txt beside this script). Each line is
"<file path> <audit number> -- <reason>", the reason naming when the rule
moves out. The roster only shrinks:
  - a finding not on the roster FAILS (move the rule to the layer that owns
    it, never add a line without the owner);
  - a roster line whose unit is no longer a pure Framework unit FAILS too:
    remove the line in the same commit as the move, so a stale line cannot
    let the unit turn pure again unseen.

INFORMATION, NOT A GATE. The count of top-level functions tagged
"@purity pure" in src/framework is printed (the A-6 measure). Many are small
drawing and parsing steps a Framework unit may hold, so the count is not held
by this check.

WHAT IT DOES NOT SEE. A rule inside a non-pure Framework unit (the four units
of A-2 hold such rules; only the printed count hints at them). Whether a pure
unit of another layer is in the right layer.

    python .claude/skills/spec-graph-check/check-framework-pure-units.py
    python .claude/skills/spec-graph-check/check-framework-pure-units.py --self-test
Exit 0 green, 1 red.
"""
import glob
import io
import os
import re
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, '..', '..', '..'))
ROSTER = os.path.join(HERE, 'framework-pure-units-roster.txt')
REL_ROSTER = '.claude/skills/spec-graph-check/framework-pure-units-roster.txt'
SPEC_GLOB = 'docs/spec/spec-ch*.md'
FRAMEWORK = 'Framework'
FRAMEWORK_FOLDER = 'src/framework/'
COMPONENT_ROW = re.compile(r'^\| CP-\d+ \| `([A-Za-z]+)` \| `([A-Za-z]+)` \|')
UNIT_ROW = re.compile(r'^\| (UF-\d+) \| `([A-Za-z]+)` \| `([^`]+)` \| `([a-z-]+)` \|')
HEAD_PURITY = re.compile(r'^//\s*@purity\s+([a-z-]+)\s*$')
HEAD_LINES = 12
TOP_LEVEL_PURE = re.compile(r'^/\*\* @purity pure \*/', re.M)
AUDIT_NUMBER = re.compile(r'^A-\d+(/A-\d+)*$')


def kebab(name):
    return re.sub(r'(?<!^)(?=[A-Z])', '-', name).lower()


def spec_rows():
    """({component: layer}, [(unit, component, file, purity)]) from the specification."""
    layers, units = {}, []
    for path in sorted(glob.glob(os.path.join(ROOT, SPEC_GLOB))):
        with io.open(path, encoding='utf-8') as handle:
            for line in handle:
                row = COMPONENT_ROW.match(line)
                if row:
                    layers[row.group(2)] = row.group(1)
                row = UNIT_ROW.match(line)
                if row:
                    units.append(row.groups())
    return layers, units


def framework_files():
    out = subprocess.run(['git', 'ls-files', 'src/framework'], cwd=ROOT, capture_output=True,
                         text=True, encoding='utf-8', check=True).stdout
    return sorted(p for p in out.splitlines() if p.endswith('.ts'))


def head_purity(text):
    for line in text.splitlines()[:HEAD_LINES]:
        found = HEAD_PURITY.match(line)
        if found:
            return found.group(1)
    return None


def measure():
    """({path: [sources]} of the pure Framework units, the count of top-level pure functions)."""
    layers, units = spec_rows()
    found = {}
    for unit, component, name, purity in units:
        if layers.get(component) == FRAMEWORK and purity == 'pure':
            path = '%s%s/%s' % (FRAMEWORK_FOLDER, kebab(component), name)
            found.setdefault(path, []).append('table T-075 %s' % unit)
    top_level = 0
    for path in framework_files():
        full = os.path.join(ROOT, path)
        if not os.path.isfile(full):
            continue
        with io.open(full, encoding='utf-8') as handle:
            text = handle.read()
        top_level += len(TOP_LEVEL_PURE.findall(text))
        if head_purity(text) == 'pure':
            found.setdefault(path, []).append('head comment')
    return found, top_level


def read_roster(path=ROSTER):
    """{path: (audit number, reason)}; a malformed line is returned under ('bad', number)."""
    held = {}
    with io.open(path, encoding='utf-8') as handle:
        for number, raw in enumerate(handle, 1):
            line = raw.strip()
            if not line or line.startswith('#'):
                continue
            head, _sep, reason = line.partition(' -- ')
            parts = head.split()
            if len(parts) != 2 or not AUDIT_NUMBER.match(parts[1]) or not reason.strip():
                held[('bad', str(number))] = (None, line)
                continue
            held[parts[0]] = (parts[1], reason.strip())
    return held


def verdict(found, held):
    """(failures, asks, kept) as lists of message strings."""
    failures, asks, kept = [], [], []
    for key, (_audit, line) in sorted((k, v) for k, v in held.items() if isinstance(k, tuple)):
        failures.append('%s line %s is not "<path> <audit number> -- <reason>": %s' % (REL_ROSTER, key[1], line))
    for path, sources in sorted(found.items()):
        if path in held:
            kept.append('%s (%s) held, audit %s' % (path, ', '.join(sources), held[path][0]))
        else:
            failures.append('%s is a Framework unit marked pure (%s): move its rule to the layer that owns it '
                            '(rule 07 R2 CA and SoC, table T-060 LY-3); it is not on %s'
                            % (path, ', '.join(sources), REL_ROSTER))
    for path in sorted(k for k in held if not isinstance(k, tuple)):
        if path not in found:
            failures.append('%s is on %s but is no longer a pure Framework unit: remove its line in this commit'
                            % (path, REL_ROSTER))
    return failures, asks, kept


def gate():
    found, top_level = measure()
    failures, asks, kept = verdict(found, read_roster())
    for message in failures:
        print('FAIL     ' + message)
    for message in asks:
        print('OK       ' + message)
    for message in kept:
        print('HELD     ' + message)
    print('INFO     %d top-level function(s) in src/framework carry "@purity pure" (audit A-6; not held by this check)'
          % top_level)
    if failures:
        return 1
    print('OK       check 105: %d pure Framework unit(s), every one on the roster with its audit number' % len(found))
    return 0


def self_test():
    ok = True
    if kebab('SingleHtmlShell') != 'single-html-shell' or kebab('McpRelayServer') != 'mcp-relay-server':
        print('FAIL     self-test: the folder name of a component was misread')
        ok = False
    if head_purity('// x\n//\n// @purity    pure\n') != 'pure' or head_purity('// @purity    non-pure\n') != 'non-pure':
        print('FAIL     self-test: the head comment was misread')
        ok = False
    row = '| UF-243 | `SingleHtmlShell` | `document-intake.ts` | `pure` | text |'
    if not UNIT_ROW.match(row) or UNIT_ROW.match(row).group(4) != 'pure':
        print('FAIL     self-test: a T-075 row was misread')
        ok = False
    found = {'src/framework/a/x.ts': ['head comment']}
    cases = [
        ('an unheld unit', found, {}, 1, 0),
        ('a held unit', found, {'src/framework/a/x.ts': ('A-3', 'r')}, 0, 0),
        ('a unit that moved out', {}, {'src/framework/a/x.ts': ('A-3', 'r')}, 1, 0),
        ('a malformed roster line', {}, {('bad', '4'): (None, 'x')}, 1, 0),
    ]
    for label, given, held, want_fail, want_ask in cases:
        failures, asks, _kept = verdict(given, held)
        if len(failures) != want_fail or len(asks) != want_ask:
            print('FAIL     self-test: %s -> %d failure(s), %d ask(s); wanted %d, %d'
                  % (label, len(failures), len(asks), want_fail, want_ask))
            ok = False
    if ok:
        print('OK       check 105 self-test: T-075 rows, head comments and folder names read; an unheld unit and '
              'a malformed line red, a stale line for a unit that moved out red')
    return 0 if ok else 1


def main(argv):
    sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8', newline='\n')
    if '--self-test' in argv:
        return self_test()
    return gate()


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
