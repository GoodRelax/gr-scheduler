# -*- coding: utf-8 -*-
"""Check 22: a change request has to answer the three questions nobody asks.

Measured 2026-08-17, and the reason this file exists:

  * check.sh mentioned change-request/ ZERO times.
  * 7 of 75 change requests named a CH- or a GL-. The rule saying to ask
    "which CH does this advance" has been in the standing rules the whole
    time and has almost never been followed.
  * The review standard was cited in the standing rules and in an anecdote
    about a past success, and in NO step of any procedure.

⭐ The pattern is not about importance, it is about form. The rule that got
followed -- write a change request and measure the blast radius first -- is
the one written as a numbered procedure with commands to type. The rules that
got dropped were written as principles. So these three move down the ladder:

    memory / skill file      skipped 4 sessions running
    a principle              7 of 75
    a numbered procedure     followed
    a check                  cannot be skipped        <- here

⚠️ What this cannot do: make the ANSWER good. A change request can name CH-1
and mean nothing by it. But an answer nobody wrote cannot be reviewed at all,
and 68 of 75 wrote nothing. Forcing the question is the part a machine can do;
judging the answer stays with whoever reads the change request.

⛔ Only change requests from CR_FROM onward are checked. The earlier ones are
history: back-filling a justification that was not thought at the time would
be worse than leaving the gap visible.

Run with PYTHONIOENCODING=utf-8.
"""
import io
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(
    os.path.dirname(os.path.abspath(__file__)))))
CRS = os.path.join(ROOT, 'change-request')

# The first change request written after the rules moved down the ladder.
CR_FROM = 175

# Rule ①: which challenge or goal does this advance?
# ⚠️ CR-372 widened both: 表 T-054 gained CH-6 (it receives GL-007, which
# no challenge had received) and 1.3 (now 1.6) gained GL-008. ⛔ Leaving the old range
# would read a change request that names GL-008 as naming nothing at all.
# ⚠️ CR-561 widened both again: 表 T-054 gained CH-7 and 1.3 (now 1.6) gained GL-009
# (Delay Diagnosis). The range stayed at CH-6 / GL-008 until CR-616 and
# CR-617 named CH-7 / GL-009 and went red (DFC-1482).
# ⚠️ The 2026-11-29 apply of BGQA10 widened both again: 表 T-054 gained CH-8 to
# CH-11 and 1.6 gained GL-010 to GL-012 (AI linkage and the basic
# features, JDG-4144 and JDG-4170).
# ⚠️ CR-908 widened both again: 表 T-054 gained CH-12 and 1.6 gained GL-013
# (compatibility across versions, the owner's 2026-12-21 card answer "a").
CHALLENGE = re.compile(r'`?(CH-(?:1[0-2]|[1-9])|GL-0(?:0[1-9]|1[0-3]))`?')
# Rule ②: which clauses of the review standard were held against it?
# ⛔ DO NOT DROP R1 FROM THIS RANGE. It is a
# real group -- docs/development-rules/07-review-standards.md opens with
# "R1: 要求品質レビュー観点（仕様書 Ch1-4 対象）" and carries R1.1 .. R1.6 --
# so without it a change request that held only R1 clauses against itself is
# told it held none. Ledger row DFC-323.
STANDARD = re.compile(r'review-standards|`?R[1-7](\.\d+)?`?')
# Rule ② for data elements (JDG-3226): a change request that touches a
# manuscript holding data elements must hold OKPN and OMPV against itself, in
# its ② section. ⚠️ From CR_DATA_FROM on only: the rule was written on
# 2026-10-24 while CR-851 was being drafted, and a landed change request takes
# no addendum (check 62).
CR_DATA_FROM = 851
DATA_SOURCES = re.compile(r'erd\.json|settings\.json|document-commands\.json|'
                          r'agent-api-members\.json|grs-document\.schema\.json|'
                          r'grs-commands\.schema\.json')
DATA_RULES = ('OKPN', 'OMPV')
SECTION_TWO = re.compile(r'^#{2,4} *②.*?(?=^#{2,4} |\Z)', re.M | re.S)
# Rule ⑧: what did the author settle without asking?
# A fixed phrase, so the section can be found rather than guessed at.
DECIDED = '問わずに決めた'

WANTED = [
    (CHALLENGE, '①', 'names no CH- and no GL-',
     'say which challenge of table T-054 or which goal it advances. ⛔ If none '
     'does, say so plainly -- infrastructure with no CH behind it is a real '
     'answer, and a silent one is not.'),
    (STANDARD, '②', 'names no clause of the review standard',
     'say which clauses of docs/development-rules/07-review-standards.md '
     'were held against the change, and what they found.'),
    (None, '⑧', 'has no "%s" section' % DECIDED,
     'list what was settled WITHOUT asking the user, so it can be overturned '
     'later. An empty list is fine; a missing section is not.'),
]


def main():
    problems = []
    checked = 0
    for name in sorted(os.listdir(CRS)):
        m = re.match(r'CR-(\d+)', name)
        if not m or int(m.group(1)) < CR_FROM or not name.endswith('.md'):
            continue
        checked += 1
        body = io.open(os.path.join(CRS, name), encoding='utf-8').read()
        for pattern, rule, missing, remedy in WANTED:
            found = pattern.search(body) if pattern else (DECIDED in body)
            if not found:
                problems.append('%s: %s (rule %s)\n      -> %s'
                                % (name, missing, rule, remedy))
        if int(m.group(1)) >= CR_DATA_FROM and DATA_SOURCES.search(body):
            section = SECTION_TWO.search(body)
            held = section.group(0) if section else ''
            absent = [rule for rule in DATA_RULES if rule not in held]
            if absent:
                problems.append('%s: changes a data-element manuscript but its ② '
                                'section names no %s (rule ②, JDG-3226)\n      -> '
                                'hold OKPN and OMPV (R2) of '
                                'docs/development-rules/07-review-standards.md '
                                'against every data element it adds or changes, '
                                'and say what they found.'
                                % (name, ' / '.join(absent)))

    for p in problems:
        sys.stdout.write('  %s\n' % p)
    if problems:
        sys.stdout.write('FAIL     %d change request(s) leave a standing rule '
                         'unanswered\n' % len(problems))
        return 1
    sys.stdout.write('OK       all %d change request(s) from CR-%d on answer '
                     'rules ①, ② and ⑧\n' % (checked, CR_FROM))
    return 0


if __name__ == '__main__':
    sys.exit(main())
