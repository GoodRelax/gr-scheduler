# -*- coding: utf-8 -*-
"""Check 104 -- no layer, component, folder, file or type of src/ is named by a role word alone.

WHY THIS EXISTS. Rule 07 R2 "Naming" (MUST) names the bad signs by layer:
"~Service" for a UseCase, a role alone ("Manager") or a method alone
("DbHelper") for an Adapter. A role word says what a part DOES for others,
never what it holds, so a part named by one can take on any duty (R2 SRP).
Nothing looked for these words by machine: the whole-spec review of
2026-11-28 (B14) grepped by hand, and the layer and name audit of 2026-12-25
(finding N-4) asked for this check.

WHAT IS READ.
  - the layer and component names of table T-062 (docs/spec/spec-ch*.md, the
    rows "| CP-n | `layer` | `Component` | ...");
  - every folder and file under src/ that git tracks;
  - every type declared in a tracked src/**/*.ts file (class, interface, type,
    enum).
A name is split into words (camelCase, PascalCase, kebab-case, snake_case);
it is a finding when ANY word is a role word of ROLE_WORDS (singular or
plural).

THE ROSTER (role-only-names-roster.txt beside this script). Each line is
"<kind> <name> -- <reason>", kind one of layer, component, folder, file,
type. A finding on the roster is held, with its reason printed.
  - a finding not on the roster FAILS (name the part by what it holds, or
    have the owner rule the name and add a line with the ruling);
  - a roster line whose name is gone FAILS too: remove the line in the same
    commit as the rename, so a stale line cannot hold the name again later.

WHAT IT DOES NOT SEE. Function and variable names (rule 07 holds those to
the part-of-speech table, not to this list). A role word spelled into a
longer word ("Servicing"). Whether a name WITHOUT a role word says what the
part holds (that is NEIM, read by a person).

    python .claude/skills/spec-graph-check/check-role-only-names.py [--list]
    python .claude/skills/spec-graph-check/check-role-only-names.py --self-test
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
ROSTER = os.path.join(HERE, 'role-only-names-roster.txt')
REL_ROSTER = '.claude/skills/spec-graph-check/role-only-names-roster.txt'
SPEC_GLOB = 'docs/spec/spec-ch*.md'
KINDS = ('layer', 'component', 'folder', 'file', 'type')
# Rule 07 R2 names Service, Manager and Helper; the rest say a role and no content in the same way.
ROLE_WORDS = frozenset((
    'controller', 'manager', 'handler', 'helper', 'service', 'engine', 'orchestrator',
    'util', 'utility', 'processor', 'coordinator', 'dispatcher', 'wrapper', 'facade',
))
COMPONENT_ROW = re.compile(r'^\| CP-\d+ \| `([A-Za-z]+)` \| `([A-Za-z]+)` \|')
DECLARATION = re.compile(r'^\s*(?:export\s+)?(?:declare\s+)?(?:abstract\s+)?(?:const\s+)?'
                         r'(?:class|interface|type|enum)\s+([A-Za-z_$][\w$]*)', re.M)
WORD = re.compile(r'[A-Z]+(?![a-z])|[A-Z]?[a-z0-9]+')


def words_of(name):
    """The lower-case words of a name, its file extension left out."""
    stem = re.sub(r'(\.[A-Za-z0-9]+)+$', '', name)
    out = []
    for part in re.split(r'[-_.]', stem):
        out += WORD.findall(part)
    return [w.lower() for w in out]


def role_word_of(name):
    """The first role word in a name, or None."""
    for word in words_of(name):
        singular = word[:-3] + 'y' if word.endswith('ies') else word[:-1] if word.endswith('s') else word
        if word in ROLE_WORDS or singular in ROLE_WORDS:
            return word
    return None


def tracked_sources():
    out = subprocess.run(['git', 'ls-files', 'src'], cwd=ROOT, capture_output=True,
                         text=True, encoding='utf-8', check=True).stdout
    return sorted(out.splitlines())


def names():
    """[(kind, name, where)] of every name this check reads."""
    found = []
    for path in sorted(glob.glob(os.path.join(ROOT, SPEC_GLOB))):
        with io.open(path, encoding='utf-8') as handle:
            for line in handle:
                row = COMPONENT_ROW.match(line)
                if row:
                    found.append(('layer', row.group(1), 'table T-062'))
                    found.append(('component', row.group(2), 'table T-062'))
    files = tracked_sources()
    folders = set()
    for path in files:
        folder = os.path.dirname(path)
        while folder and folder != 'src':
            folders.add(folder)
            folder = os.path.dirname(folder)
        found.append(('file', os.path.basename(path), path))
    for folder in sorted(folders):
        found.append(('folder', os.path.basename(folder), folder))
    for path in files:
        if not path.endswith('.ts'):
            continue
        full = os.path.join(ROOT, path)
        if not os.path.isfile(full):
            continue
        with io.open(full, encoding='utf-8') as handle:
            for declared in DECLARATION.finditer(handle.read()):
                found.append(('type', declared.group(1), path))
    return found


def findings(all_names):
    """{(kind, name): [where]} of the names holding a role word."""
    out = {}
    for kind, name, where in all_names:
        if role_word_of(name):
            out.setdefault((kind, name), [])
            if where not in out[(kind, name)]:
                out[(kind, name)].append(where)
    return out


def read_roster(path=ROSTER):
    """{(kind, name): reason}; a malformed line is returned under ('bad', line number)."""
    held = {}
    with io.open(path, encoding='utf-8') as handle:
        for number, raw in enumerate(handle, 1):
            line = raw.strip()
            if not line or line.startswith('#'):
                continue
            head, _sep, reason = line.partition(' -- ')
            parts = head.split()
            if len(parts) != 2 or parts[0] not in KINDS or not reason.strip():
                held[('bad', str(number))] = line
                continue
            held[(parts[0], parts[1])] = reason.strip()
    return held


def verdict(found, held):
    """(failures, asks, kept) as lists of message strings."""
    failures, asks, kept = [], [], []
    for key, line in sorted(held.items()):
        if key[0] == 'bad':
            failures.append('%s line %s is not "<kind> <name> -- <reason>": %s' % (REL_ROSTER, key[1], line))
    for (kind, name), wheres in sorted(found.items()):
        if (kind, name) in held:
            kept.append('%s %s (%s) held: %s' % (kind, name, ', '.join(wheres[:3]), held[(kind, name)]))
        else:
            failures.append('%s %s (%s) holds the role word "%s" (rule 07 R2 Naming): name it by what it holds, '
                            'or add a line with the reason to %s'
                            % (kind, name, ', '.join(wheres[:3]), role_word_of(name), REL_ROSTER))
    for key in sorted(held):
        if key[0] != 'bad' and key not in found:
            failures.append('%s %s is on %s but no longer found: remove its line in this commit'
                            % (key[0], key[1], REL_ROSTER))
    return failures, asks, kept


def gate(is_listing):
    found = findings(names())
    failures, asks, kept = verdict(found, read_roster())
    for message in failures:
        print('FAIL     ' + message)
    for message in asks:
        print('OK       ' + message)
    if is_listing or not failures:
        for message in kept:
            print('HELD     ' + message)
    if failures:
        return 1
    print('OK       check 104: %d name(s) hold a role word, every one on the roster with its reason' % len(found))
    return 0


def self_test():
    ok = True
    expectations = [
        ('TextEntrySurfaceHandlers', 'handlers'), ('layoutEngine', 'engine'), ('layout-engine', 'engine'),
        ('date-utils.ts', 'utils'), ('OrderService', 'service'), ('DocumentCodec', None),
        ('Schedule', None), ('PlaceOrder', None), ('servicing-plan.ts', None), ('ApiUtilities', 'utilities'),
    ]
    for name, want in expectations:
        if role_word_of(name) != want:
            print('FAIL     self-test: %s gave %r, wanted %r' % (name, role_word_of(name), want))
            ok = False
    found = findings([('type', 'FooManager', 'a.ts'), ('file', 'foo.ts', 'b.ts'), ('layer', 'layoutEngine', 'T')])
    cases = [
        ('an unheld finding', found, {('layer', 'layoutEngine'): 'r'}, 1, 0),
        ('every finding held', found, {('layer', 'layoutEngine'): 'r', ('type', 'FooManager'): 'r'}, 0, 0),
        ('a stale roster line', {}, {('type', 'Gone'): 'r'}, 1, 0),
        ('a malformed roster line', {}, {('bad', '3'): 'x'}, 1, 0),
    ]
    for label, given, held, want_fail, want_ask in cases:
        failures, asks, _kept = verdict(given, held)
        if len(failures) != want_fail or len(asks) != want_ask:
            print('FAIL     self-test: %s -> %d failure(s), %d ask(s); wanted %d, %d'
                  % (label, len(failures), len(asks), want_fail, want_ask))
            ok = False
    if ok:
        print('OK       check 104 self-test: role words found in every case and spelling, plain names left alone; '
              'an unheld finding, a malformed line and a stale line red')
    return 0 if ok else 1


def main(argv):
    sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8', newline='\n')
    if '--self-test' in argv:
        return self_test()
    return gate('--list' in argv)


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
