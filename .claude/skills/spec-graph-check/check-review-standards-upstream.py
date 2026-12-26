# -*- coding: utf-8 -*-
"""Check 103 -- tell when rule 07's master has a newer version than the copy check 92 reads.

WHY THIS EXISTS. Check 92 compares rule 07 with a COPY of its master
(review-standards-master-names.tsv), never with the master itself, so the
copy stayed at version 20261123T131438Z for eleven days after gr-sw-maker
published 20261213T150146Z on its main (2026-12-14). Nobody noticed until the
layer and name audit of 2026-12-25 (its table 1.3, first row) read both by hand.

A NOTICE, NEVER A FAILURE. The master lives in another repository. A cloud
thread, a CI runner or an offline PC may not reach it, and a gate that turns
red because the network is down teaches people that red means nothing. So the
check prints exactly one of three lines and exits 0:
  OK      the master's version equals the copy's version
  NOTICE  the master's version differs from the copy's (newer, as a rule):
          refresh the copy and bring 07 up to it (09-tools.md, "the procedure
          to refresh the copy of check 92")
  SKIP    the master could not be read (the reason is printed)
--strict exits 1 on NOTICE and 2 on SKIP, for a person who wants a hard
answer by hand. check.sh never passes --strict.

WHERE THE MASTER IS READ (the first that answers wins):
  1. https://raw.githubusercontent.com/GoodRelax/gr-sw-maker/main/process-rules/review-standards-ja.md
     with a 5-second timeout. GRS_NO_NETWORK=1 leaves this out.
  2. a checkout of gr-sw-maker without the network: GRS_MASTER_CHECKOUT, else
     ../gr-sw-maker beside this repository. The file is read with git show at
     origin/main, then main -- as fresh as that checkout's last fetch.
Only the version on the master's head line is read (the line
"**<word>:** `20261213T150146Z`", the same pattern check 92's --refresh reads).

WHAT IT DOES NOT SEE. Whether a newer master changed any perspective (check 92
answers that after the refresh). A master that changed its text without
changing its version (the master's own version rule forbids that).

    python .claude/skills/spec-graph-check/check-review-standards-upstream.py [--strict]
    python .claude/skills/spec-graph-check/check-review-standards-upstream.py --self-test
"""
import io
import os
import re
import subprocess
import sys
import urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(HERE)))
COPY = os.path.join(HERE, 'review-standards-master-names.tsv')
MASTER_PATH = 'process-rules/review-standards-ja.md'
MASTER_URL = 'https://raw.githubusercontent.com/GoodRelax/gr-sw-maker/main/' + MASTER_PATH
TIMEOUT_SECONDS = 5
CHECKOUT_REFS = ('origin/main', 'main')
MASTER_VERSION = re.compile(r'^\*\*[^*]+:\*\* `(\d{8}T\d{6}Z)`')
REFRESH_HINT = ('refresh the copy and bring 07 up to it '
                '(docs/development-rules/09-tools.md, the procedure to refresh the copy of check 92)')


def master_version(text):
    """The version on the master's head line, or None."""
    for line in text.splitlines()[:10]:
        found = MASTER_VERSION.match(line)
        if found:
            return found.group(1)
    return None


def copy_version(path=COPY):
    """The Japanese version the copy was taken at, or None."""
    with io.open(path, encoding='utf-8') as handle:
        for line in handle:
            parts = line.rstrip('\n').split('\t')
            if len(parts) == 4 and parts[0] == 'version' and parts[1] == 'ja':
                return parts[3]
    return None


def read_from_network():
    """(text, where) from GitHub, or (None, reason)."""
    if os.environ.get('GRS_NO_NETWORK') == '1':
        return None, 'GRS_NO_NETWORK=1'
    try:
        with urllib.request.urlopen(MASTER_URL, timeout=TIMEOUT_SECONDS) as response:
            return response.read().decode('utf-8'), 'github.com main'
    except Exception as error:  # Why: any failure to reach the master is a SKIP, never a red.
        return None, 'github.com: %s' % type(error).__name__


def read_from_checkout():
    """(text, where) from a local checkout of gr-sw-maker, or (None, reason)."""
    checkout = os.environ.get('GRS_MASTER_CHECKOUT') or os.path.join(os.path.dirname(ROOT), 'gr-sw-maker')
    if not os.path.isdir(checkout):
        return None, 'no checkout beside this repository'
    for ref in CHECKOUT_REFS:
        out = subprocess.run(['git', '-C', checkout, 'show', '%s:%s' % (ref, MASTER_PATH)],
                             capture_output=True, encoding='utf-8')
        if out.returncode == 0:
            # Why: the folder holds a local user path, so only the ref is printed.
            return out.stdout, 'the gr-sw-maker checkout at %s' % ref
    return None, 'the checkout has no %s' % MASTER_PATH


def verdict(copy_at, master_at, where, reasons):
    """(kind, message) for the three outcomes."""
    if master_at is None:
        return 'SKIP', 'the master could not be read (%s); nothing to compare' % '; '.join(reasons)
    if copy_at == master_at:
        return 'OK', 'the master is at %s (%s), the same version as the copy' % (master_at, where)
    return 'NOTICE', ('the master is at %s (%s), the copy of check 92 at %s: %s'
                      % (master_at, where, copy_at, REFRESH_HINT))


def run(is_strict):
    copy_at = copy_version()
    reasons = []
    master_at, where = None, None
    for reader in (read_from_network, read_from_checkout):
        text, where = reader()
        if text is None:
            reasons.append(where)
            continue
        master_at = master_version(text)
        if master_at is None:
            reasons.append('%s has no version on its head line' % where)
            continue
        break
    kind, message = verdict(copy_at, master_at, where, reasons)
    print('%-8s check 103: %s' % (kind, message))
    if not is_strict:
        return 0
    return {'OK': 0, 'NOTICE': 1, 'SKIP': 2}[kind]


def self_test():
    ok = True
    head = '# t\n\n**V:** `20261213T150146Z`\n'
    if master_version(head) != '20261213T150146Z' or master_version('# t\n\nno version\n') is not None:
        print('FAIL     self-test: the head line was misread')
        ok = False
    cases = [
        ('the same version', ('20261213T150146Z', '20261213T150146Z', 'x', []), 'OK'),
        ('a newer master', ('20261123T131438Z', '20261213T150146Z', 'x', []), 'NOTICE'),
        ('an unreadable master', ('20261213T150146Z', None, None, ['offline']), 'SKIP'),
    ]
    for label, args, want in cases:
        kind, _message = verdict(*args)
        if kind != want:
            print('FAIL     self-test: %s gave %s, wanted %s' % (label, kind, want))
            ok = False
    if copy_version() is None:
        print('FAIL     self-test: the copy has no "version ja" line')
        ok = False
    if ok:
        print('OK       check 103 self-test: the head line read, the same version OK, a newer master NOTICE, '
              'an unreadable master SKIP; the copy has its version line')
    return 0 if ok else 1


def main(argv):
    sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8', newline='\n')
    if '--self-test' in argv:
        return self_test()
    return run('--strict' in argv)


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
