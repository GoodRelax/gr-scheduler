# -*- coding: utf-8 -*-
"""Check 106 -- every screen word has one word ID, and no two words share one.

WHY THIS EXISTS. Rule 07 NDD "word ID" (MUST since the master's version
20261213T150146Z) asks for a unique ID on every row of the UI words. The
manuscript docs/spec/_source/display-words.json holds 66 groups; some rows
carry a row ID of the specification (specTableRowId), the others only an
English key ("part": "suggestedDate" in the group delayFixes). The owner ruled
(BGQA87 question 3, answer a, 2026-12-26) that the word ID of a keyed row is
the pair of the group name and the key ("delayFixes.suggestedDate"), and that a
check shows no two rows share a pair. A row with a row ID keeps it.

WHAT IS READ. Every row of every group of display-words.json. The ID of a row:
  - "<group>.<specTableRowId>" when the row has specTableRowId (a row ID may
    stand in two groups, as IC-20 in icons and in helpLinks: two words for one
    row of the specification, told apart by the group);
  - otherwise "<group>.<value>" of the row's one string field (part, name,
    block, weekday, spelling, firstRow ...).

WHAT IS RED.
  - a row with no string field, or with two string fields and no
    specTableRowId (its ID cannot be read);
  - two rows of one group with the same ID;
  - a group that is not a list of rows.

WHAT IT DOES NOT SEE. Whether src/ looks a word up by its ID (check 98 holds
that). Whether the key names what the word says (NEIM, read by a person).

    python .claude/skills/spec-graph-check/check-display-word-ids.py [--list]
    python .claude/skills/spec-graph-check/check-display-word-ids.py --self-test
Exit 0 green, 1 red.
"""
import io
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, '..', '..', '..'))
WORDS = 'docs/spec/_source/display-words.json'
ROW_ID = 'specTableRowId'
COMMENT = '$comment'


def row_id(group, row):
    """(word ID, None) of a row, or (None, the reason it has none)."""
    if not isinstance(row, dict):
        return None, 'is not an object'
    strings = {key: value for key, value in row.items() if isinstance(value, str)}
    if ROW_ID in strings:
        return '%s.%s' % (group, strings[ROW_ID]), None
    if len(strings) == 1:
        return '%s.%s' % (group, next(iter(strings.values()))), None
    if not strings:
        return None, 'has no string field to name it'
    return None, 'has %d string fields (%s) and no %s' % (len(strings), ', '.join(sorted(strings)), ROW_ID)


def verdict(words):
    """(failures, ids) for the parsed manuscript."""
    failures, ids, seen = [], [], set()
    for group, rows in words.items():
        if group == COMMENT:
            continue
        if not isinstance(rows, list):
            failures.append('group %s is not a list of rows' % group)
            continue
        for number, row in enumerate(rows, 1):
            word_id, reason = row_id(group, row)
            if word_id is None:
                failures.append('group %s row %d %s: its word ID cannot be read (BGQA87 question 3)'
                                % (group, number, reason))
            elif word_id in seen:
                failures.append('%s names two rows of group %s: give each row its own key' % (word_id, group))
            else:
                seen.add(word_id)
                ids.append(word_id)
    return failures, ids


def gate(is_listing):
    with io.open(os.path.join(ROOT, WORDS), encoding='utf-8') as handle:
        words = json.load(handle)
    failures, ids = verdict(words)
    for message in failures:
        print('FAIL     ' + message)
    if is_listing:
        for word_id in ids:
            print('ID       ' + word_id)
    if failures:
        return 1
    keyed = sum(1 for group, rows in words.items() if group != COMMENT
                for row in rows if isinstance(row, dict) and ROW_ID not in row)
    print('OK       check 106: %d screen words in %d groups, each with one word ID (%d by row ID, %d by group and key)'
          % (len(ids), len(words) - 1, len(ids) - keyed, keyed))
    return 0


def self_test():
    ok = True
    good = {COMMENT: [], 'icons': [{ROW_ID: 'IC-1', 'text': {}}], 'helpLinks': [{'link': 'x', ROW_ID: 'IC-1'}],
            'delayFixes': [{'part': 'a', 'text': {}}, {'part': 'b', 'text': {}}]}
    cases = [
        ('distinct IDs, one row ID in two groups', good, 0),
        ('two rows with one key', dict(good, delayFixes=[{'part': 'a'}, {'part': 'a'}]), 1),
        ('a row with no key', dict(good, delayFixes=[{'text': {}}]), 1),
        ('a row with two keys', dict(good, delayFixes=[{'part': 'a', 'block': 'b'}]), 1),
        ('a group that is not a list', dict(good, branding={'part': 'logo'}), 1),
    ]
    for label, words, want in cases:
        failures, _ids = verdict(words)
        if len(failures) != want:
            print('FAIL     self-test: %s -> %d failure(s), wanted %d' % (label, len(failures), want))
            ok = False
    if ok:
        print('OK       check 106 self-test: distinct IDs green; a shared key, a row with no key or two keys, '
              'and a group that is not a list red')
    return 0 if ok else 1


def main(argv):
    sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8', newline='\n')
    if '--self-test' in argv:
        return self_test()
    return gate('--list' in argv)


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
