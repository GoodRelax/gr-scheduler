# -*- coding: utf-8 -*-
"""Catch the six traps that only the after-the-fact checks catch today.

    python tools/precheck.py              # whatever git reports as changed
    python tools/precheck.py <path> ...   # those files
    python tools/precheck.py --unpushed   # everything a push would publish

Run with PYTHONIOENCODING=utf-8. Exit code 1 when anything is found.

WHY THIS EXISTS. Every trap below is already guarded -- but only AFTER the edit
lands, by `check.sh`, by `gen:check`, or by StrictDoc refusing to export. Each
of those costs a round trip: write, run, read a message that may not name the
cause, undo, write again. This runs in under a second on a diff, so the same
guard arrives before the edit instead of after it.

⛔ THIS DOES NOT REPLACE ANY CHECK. It is strictly cheaper and strictly
earlier, and it is allowed to be wrong in the safe direction only -- it may
miss, it may not invent. `check.sh` stays the authority.

⚠️ The fourth trap is the one no existing check catches at all: a change
request naming a challenge of table T-054 with the wrong goal beside it.
Check 22 asks only whether SOME `CH-` and `GL-` are named.
"""
import getpass
import io
import os
import re
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
sys.path.insert(0, HERE)
import spec_files  # noqa: E402

REL_REQUIREMENTS = 'docs/spec/01-04-requirements.md'

# The marker a generated artifact carries near its top. ⚠️ The manuscript that
# EMITS that sentence carries it too, as data -- so the position is what tells
# them apart: a generated file declares itself before its content starts.
GENERATED_MARKERS = ('本書は生成物である', 'GENERATED -- do not edit')
GENERATED_MARKER_WITHIN_LINES = 15

# ⛔ THE ONE FILE THIS TRAP MUST NOT READ. `dist/index.html` is the shipped
# deliverable, and it is tracked, not gitignored, so
# that a reader can open the product without building it. It INLINES the
# generated rosters, so their `GENERATED -- do not edit` lands inside its first
# fifteen lines as data -- the very confusion the note above describes, one
# level further out. And the rule the trap enforces does not apply to it: its
# manuscript is the whole of `src/`, which it cannot name, and it is rebuilt by
# `npx vite build` rather than by `npm run gen`.
# ⚠️ This is an exemption from ONE trap, not from the checks: `gen:check` and
# the unit suite still judge everything the bundle is built from.
# The two view figures are the same kind of exemption. docs/spec/_source/build.py
# draws them with the drawio-uml skill (`draw.py --view read|write`, under
# ~/.claude/skills, outside the repository), so their bytes follow that skill
# and Graphviz as well as components.json. A newer skill redraws them with
# components.json clean, and the trap then reads a correct `npm run gen` as a
# hand edit (CR-826 a60f69ed5 restored the old bytes; CR-850 3f2f324d1 kept the
# new ones, which `npm run gen` reproduces). The skill can never be dirty in
# this tree, so naming it in the declaration would not quiet the trap.
NOT_A_HAND_EDITED_ARTIFACT = (
    'dist/index.html',
    'docs/spec/_source/view-read.drawio',
    'docs/spec/_source/view-write.drawio',
)


def say(message):
    sys.stdout.write(message + '\n')


def path_of(relative):
    return os.path.join(ROOT, relative.replace('/', os.sep))


def changed_files():
    """What git reports as changed, tracked and untracked alike."""
    out = subprocess.run(
        # Why: `-uall` names each untracked file, so an ignored file beside one
        # (dist-relay/gr-scheduler-relay.mjs beside the untracked gr-scheduler-relay.mcpb) is not walked in.
        ['git', 'status', '--porcelain', '--untracked-files=all'],
        cwd=ROOT, capture_output=True, text=True, encoding='utf-8', errors='replace',
    ).stdout
    found = []
    for line in out.splitlines():
        if len(line) < 4:
            continue
        name = line[3:].strip().strip('"')
        # A rename reads `old -> new`; only the new side can be edited.
        if ' -> ' in name:
            name = name.split(' -> ', 1)[1]
        # ⚠️ git collapses an untracked DIRECTORY into one entry, and the files
        # inside it are exactly the ones nobody has checked yet.
        if name.endswith('/'):
            for base, _dirs, names in os.walk(path_of(name)):
                for one in names:
                    full = os.path.join(base, one)
                    found.append(os.path.relpath(full, ROOT).replace(os.sep, '/'))
            continue
        found.append(name)
    return found


def upstream_of():
    """The commit a push would add to, or None when there is nothing to add to."""
    for argv in (['git', 'rev-parse', '--abbrev-ref', '--symbolic-full-name', '@{u}'],
                 ['git', 'rev-parse', '--verify', '--quiet', 'origin/main']):
        out = subprocess.run(argv, cwd=ROOT, capture_output=True, text=True,
                             encoding='utf-8', errors='replace')
        if out.returncode == 0 and out.stdout.strip():
            return out.stdout.strip()
    return None


def unpushed_files():
    """Everything a push would publish: the working tree AND the unpushed commits.

    ⛔ THE WORKING TREE IS NOT THE PUSH, and trap 5 is the one trap where that
    difference publishes something. `changed_files()` reads what is dirty right
    now, so a file committed three commits ago and never pushed carries an
    address or an account name into a PUBLIC repository with nothing having
    read it. This reads the same files as they stand on disk -- which is what
    the push carries -- plus every path the unpushed commits touch.

    ⚠️ A path a commit DELETED comes back in this list and is skipped by
    read_lines, which is right: a deletion publishes nothing.
    """
    base = upstream_of()
    names = list(changed_files())
    if base is None:
        say('PRECHECK  no upstream and no origin/main -- only the working tree was read')
        return names
    out = subprocess.run(['git', 'diff', '--name-only', base + '...HEAD'],
                         cwd=ROOT, capture_output=True, text=True,
                         encoding='utf-8', errors='replace')
    names.extend(one.strip() for one in out.stdout.splitlines() if one.strip())
    say('PRECHECK  reading what a push would add to %s' % base)
    return sorted(set(names))


def as_documents(names):
    """NAMES with each part file of a split document replaced by the document's old path."""
    owner = {}
    for document in spec_files.document_names():
        for part in spec_files.part_files(document):
            owner['docs/spec/' + part] = 'docs/spec/' + document
    out = []
    for name in names:
        name = owner.get(name.replace(os.sep, '/'), name)
        if name not in out:
            out.append(name)
    return out


def read_lines(relative):
    try:
        if os.path.dirname(relative) == 'docs/spec' and spec_files.is_split_document(relative):
            return spec_files.read_document(relative).split('\n')
        return io.open(path_of(relative), encoding='utf-8').read().split('\n')
    except (OSError, UnicodeDecodeError, ValueError):
        return None


def is_generated(relative, lines):
    """Whether this file declares itself a generated artifact near its top."""
    for line in lines[:GENERATED_MARKER_WITHIN_LINES]:
        if any(marker in line for marker in GENERATED_MARKERS):
            return True
    return False


# ---------------------------------------------------------------- trap 1
# `CR-nnn` and `PND-nnn` inside docs/spec read as row ids that do not resolve.
# ⚠️ PTD-1 .. PTD-5 ARE rows -- table T-023a's press decision order -- so only
# three digits and up is the pending-decision namespace that collides.
BACKTICKED_ID = re.compile(r'`(CR-\d+|PND-\d{3,})`')


# ⛔ A path that starts at a drive letter or at a home folder is a path that
# only exists on one machine, and when it holds a user name it publishes whose
# machine it was -- and this repository is PUBLIC. ⭐ So every path is
# relative.
#
# ⚠️ Deliberately narrow, because a noisy gate gets legitimate text "fixed":
#   - a URL scheme is not a path (http://, file://, and the rest)
#   - `C:\...\` with the middle elided is already anonymous -- it is an
#     illustration of a message, not a path anybody follows
#   - `C:\Users\<name>\` (`&lt;name&gt;` in HTML) is anonymous the same way: the
#     user name is a placeholder. The download page tells readers where the
#     relay saves by default (CR-799, the user's ruling R6)
#   - docs/reference/ is vendored from the exchange partner and is not ours
#   - a leading ~ is NOT flagged: `~/...` is already relative to the home
#     folder, which is the form this rule asks for when a path genuinely sits
#     outside the repository. ⚠️ Flagging it also matched `/~/g` inside a
#     regular expression, and a gate that cries at a regex gets turned off
ABSOLUTE_PATH = re.compile(
    r'''(?<![A-Za-z0-9/])(?:[A-Za-z]:[\\/]|/home/|/Users/)''')
ANONYMIZED = re.compile(r'''[A-Za-z]:[\\/](?:\.\.\.|Users[\\/](?:<name>|&lt;name&gt;)[\\/])''')
SCHEME = re.compile(
    r'(?<![A-Za-z0-9+.-])(?P<prefix>[0-9+.-]*)[A-Za-z][A-Za-z0-9+.-]*://')


# @purity pure
def trap_absolute_path(relative, lines):
    # ⛔ This file is the one that cannot obey its own rule: the pattern above
    # spells `/home/` and `/Users/` out, so it matches itself. Naming the
    # exemption keeps it visible instead of weakening the pattern for everyone.
    if relative == 'tools/precheck.py' or relative.startswith('docs/reference/'):
        return []
    found = []
    for number, line in enumerate(lines, start=1):
        if '/' not in line and '\\' not in line:
            continue
        bare = ANONYMIZED.sub('', line)
        if '://' in bare:
            bare = SCHEME.sub(r'\g<prefix>', bare)
        if ABSOLUTE_PATH.search(bare):
            found.append(
                '%s:%d  an absolute path -- write it relative to the repository '
                'root, or to ~ when it genuinely sits outside. A path that '
                'starts at a drive letter names one machine, and publishes '
                'whose it is' % (relative, number))
    return found


# ⛔ Personal information, held against a PUBLIC repository. Trap 5 above
# catches one shape a leak takes -- an absolute path -- but a bare
# user name, an address or a credential would walk straight past it.
#
# ⭐ THE USER NAME IS NEVER SPELLED OUT HERE. Writing it down to forbid it
# would put it in the very file that is published. It is asked of the operating
# system at run time instead, so this check works on any machine and names
# nobody. ⚠️ Under three characters it is not distinctive enough to search for.
ACCOUNT = getpass.getuser()
# Why: the name counts only where it stands whole -- a folder or file name
# between path separators, or a word of prose, code or Japanese text. Only a
# ASCII letter, a digit, a hyphen or an underscore joins it to the next word (a
# file slug, an identifier, a longer word like malice). A colon joins it only
# as a prefix (a CSS selector like :x) or when a word follows at once (x:y); a
# colon after the name and then a space or the line end (x: said) leaves it
# whole. Any other neighbour -- a space, punctuation, a kana or a kanji --
# leaves it whole. The rule is the one tools/gate/test-record.mjs
# holdsAccountName uses (check 95).
NAME_JOINER = r'A-Za-z0-9_\-'
# Why: an account that every machine of its kind runs as names no person. In
# the cloud the account is `root`, an English word the code itself spells as a
# whole word (a `root` parameter, the `/root/` home in a path pattern), so
# searching for it would only ever find the code, never a leak.
SHARED_ACCOUNTS = ('root',)
ACCOUNT_WHOLE = (
    None if len(ACCOUNT) < 3 or ACCOUNT in SHARED_ACCOUNTS
    else re.compile('(?<![%s:])%s(?![%s])(?!:[%s])' % (
        NAME_JOINER, re.escape(ACCOUNT), NAME_JOINER, NAME_JOINER)))
# Why: A failed domain rules out every suffix of the same local part.
EMAIL_CANDIDATE = re.compile(
    r'[A-Za-z0-9._%+-]+(?P<domain>@[A-Za-z0-9.-]+\.[A-Za-z]{2,})?')
EMAIL_FINE = ('noreply', 'example.com', 'example.org', '@example', 'localhost')
# High-signal prefixes only. A gate that guesses at "password" in prose gets
# turned off, and the review standard's own text is full of the word.
SECRET = re.compile(
    r'''ghp_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}'''
    r'''|AKIA[0-9A-Z]{16}|xox[baprs]-[A-Za-z0-9-]{10,}'''
    r'''|sk-[A-Za-z0-9]{32,}''')
PRIVATE_KEY_HEADER = re.compile(r'BEGIN [A-Z ]*')


# @purity pure
def email_addresses_in(line):
    if '@' in line:
        for candidate in EMAIL_CANDIDATE.finditer(line):
            if candidate['domain'] is not None:
                yield candidate.group()


# @purity pure
def has_secret(line):
    if SECRET.search(line):
        return True
    return any('PRIVATE KEY' in header.group()
               for header in PRIVATE_KEY_HEADER.finditer(line))


# @purity semi-pure-immutable
def trap_personal_information(relative, lines):
    if relative.startswith('docs/reference/') or relative == 'LICENSE':
        return []
    found = []
    for number, line in enumerate(lines, start=1):
        if ACCOUNT_WHOLE is not None and ACCOUNT_WHOLE.search(line):
            found.append(
                '%s:%d  the account name of the machine this ran on -- the '
                'repository is public, so take it out' % (relative, number))
        for hit in email_addresses_in(line):
            if not any(one in hit for one in EMAIL_FINE):
                found.append(
                    '%s:%d  an address -- publishing one is the user\'s call, '
                    'never a side effect of a commit' % (relative, number))
        if has_secret(line):
            found.append(
                '%s:%d  what looks like a credential -- do not commit it, and '
                'treat it as already compromised if it ever was'
                % (relative, number))
    return found


def trap_backticked_ids(relative, lines):
    if not relative.startswith('docs/spec/'):
        return []
    found = []
    for number, line in enumerate(lines, start=1):
        for hit in BACKTICKED_ID.findall(line):
            found.append(
                '%s:%d  `%s` in backticks reads as a specification row id and '
                'check 7 will refuse it -- write it bare' % (relative, number, hit))
    return found


# ------------------------------------------------------------ trap 1b
# An open-question mark of the NDD review standard (R3, appendix A.3) names an
# OPQ row of the specification. A mark spelled with a PND id mixes the new form
# with the old ledger, and checks 25 and 55 would refuse it only after the edit
# (study 82, stage B2, 2026-11-24).
OPEN_QUESTION_WITH_PND = re.compile(
    r'(?:\b(?:Unimplemented|Provisional):\s*|\((?:provisional|undecided):\s*|'
    r'（(?:仮|未決):\s*)(PND-\d+)')


def trap_open_question_with_pnd(relative, lines):
    found = []
    for number, line in enumerate(lines, start=1):
        for hit in OPEN_QUESTION_WITH_PND.findall(line):
            found.append(
                '%s:%d  an open-question mark names %s -- the mark names an '
                'OPQ-n row of the specification (appendix A.3); PND is the old '
                'ledger' % (relative, number, hit))
    return found


# ---------------------------------------------------------------- trap 2
# StrictDoc refuses two blank lines in a row, and says so only as a process
# pool dying unless --no-parallelization is passed.
def trap_double_blank(relative, lines):
    if not (relative.startswith('docs/spec/') and relative.endswith('.md')):
        return []
    found = []
    inside_fence = False
    # ⚠️ A file that ends with a newline splits into a final '' that is not a
    # blank LINE, it is the end of the file. StrictDoc accepts it -- every
    # manuscript in docs/spec has ended that way for the whole project -- so
    # pairing it with the blank above it reported a trap that was not there.
    last = len(lines) - 1
    for index in range(len(lines) - 1):
        if lines[index].startswith('```'):
            inside_fence = not inside_fence
        if inside_fence:
            continue
        if index + 1 == last and lines[last] == '':
            continue
        if lines[index] == '' and lines[index + 1] == '':
            found.append(
                '%s:%d  two blank lines in a row -- StrictDoc refuses the file '
                'and reports it as a dead process pool' % (relative, index + 1))
    return found


# ---------------------------------------------------------------- trap 3
RELAY_PLUGIN_SERVER_PATH = 'plugins/gr-scheduler/server/gr-scheduler-relay.mjs'


def trap_generated_edit(relative, lines, dirty=()):
    """A generated artifact in the diff with no manuscript beside it.

    ⛔ THE TRAP IS "EDITED BY HAND", NOT "IN THE DIFF". A round that edits a
    manuscript and reruns `npm run gen` puts every artifact of that manuscript
    in the diff, and that is the correct state, not a mistake: firing on it
    reports correct regenerations as hand edits. ⭐ So it
    fires only when NOTHING the artifact names as its
    manuscript is dirty in the same diff -- which is the shape of the mistake
    it was written for, someone typing into the artifact itself.
    ⚠️ Whether the artifact MATCHES its manuscript is not a question a
    one-second diff can answer; `npm run gen:check` (check 16) answers it.
    """
    if relative in NOT_A_HAND_EDITED_ARTIFACT:
        return []
    if relative == RELAY_PLUGIN_SERVER_PATH:
        # Why: the bundled roster carries the generated marker as data, so the
        # marker says nothing here; the rebuild that matches byte for byte does.
        try:
            subprocess.run(['node', 'tools/build_relay_plugin.mjs', '--check'],
                           cwd=ROOT, capture_output=True, check=True)
        except (OSError, subprocess.CalledProcessError):
            return ['%s  the relay plugin check failed -- run '
                    '`npm run build:relay-plugin` and commit the result' % relative]
        return []
    if not is_generated(relative, lines):
        return []
    declaration = chr(10).join(lines[:GENERATED_MARKER_WITHIN_LINES])
    for other in dirty:
        other = other.replace(os.sep, '/')
        if other == relative:
            continue
        if other in declaration or other.rsplit('/', 1)[-1] in declaration:
            return []
        # ⚠️ A TREE CAN BE THE MANUSCRIPT. tbl-row-id-prefixes.md declares that
        # it walks `docs/development-records` and counts its rows, so a new
        # ledger row regenerates it with no named file dirty: without this,
        # adding one pending decision fires this trap on a correct
        # `npm run gen`. A directory counts only when written in backticks.
        parts = other.split('/')
        for depth in range(1, len(parts)):
            # ⚠️ Both spellings: public-entry-index.md names its tree as `src/`.
            folder = '/'.join(parts[:depth])
            if '`%s`' % folder in declaration or '`%s/`' % folder in declaration:
                return []
    return ['%s  is a generated artifact -- edit its manuscript and rerun '
            '`npm run gen`, or the next run erases this' % relative]


# ---------------------------------------------------------------- trap 4
# ⛔ The one nothing else catches. Each goal of section 1.6 names the challenge
# of table T-054 it serves in its PARENT field (ANMS v0.36: the child holds the
# parent's ID; JDG-3885 removed the goals column from table T-054). A change
# request that names both may still pair them wrong.
#
# ⚠️ ONLY THE ONE PHRASE THAT CLAIMS A PAIRING. A change request may also
# ENUMERATE every CH- and GL- of table T-054 while arguing that none of them
# applies, and it may QUOTE a pairing it is correcting -- neither is a claim.
# Matching mere nearness reported ten such lines and every one was noise, so
# the guard is the sentence the answer is actually written in.
GOAL_UID = re.compile(r'^\*\*UID\*\*: (GL-\d+)\s*$')
GOAL_PARENT = re.compile(r'^\*\*PARENT\*\*: (.*)$')
CHALLENGE_ID = re.compile(r'CH-\d+')
CLAIMED_PAIR = re.compile(r'`(CH-\d+)`[^`]{0,12}?受ける目標は[^`]{0,8}?`(GL-\d+)`')


def challenge_goals():
    """Which goals each challenge of table T-054 receives, read from the goals.

    ⚠️ A challenge may receive MORE THAN ONE -- CH-2 receives two -- so the
    answer is a set and a change request naming either one of them is right.
    """
    lines = read_lines(REL_REQUIREMENTS)
    if lines is None:
        return {}
    goals = {}
    goal = None
    for line in lines:
        m = GOAL_UID.match(line)
        if m is not None:
            goal = m.group(1)
            continue
        m = GOAL_PARENT.match(line)
        if m is not None and goal is not None:
            for challenge in CHALLENGE_ID.findall(m.group(1)):
                goals.setdefault(challenge, set()).add(goal)
            goal = None
    return goals


def trap_challenge_pairing(relative, lines, goals):
    if not relative.startswith('change-request/') or not goals:
        return []
    found = []
    for number, line in enumerate(lines, start=1):
        for challenge, goal in CLAIMED_PAIR.findall(line):
            wanted = goals.get(challenge)
            if wanted is not None and goal not in wanted:
                found.append(
                    '%s:%d  %s receives %s in table T-054, not %s'
                    % (relative, number, challenge, ' / '.join(sorted(wanted)), goal))
    return found


TRAPS = (
    ('backticked change-request or pending-decision id in docs/spec', trap_backticked_ids),
    ('an open-question mark that names a PND id', trap_open_question_with_pnd),
    ('two blank lines in a row', trap_double_blank),
    ('a generated artifact edited by hand', trap_generated_edit),
    ('an absolute path, which names one machine', trap_absolute_path),
    ('personal information in a public repository', trap_personal_information),
)


def main():
    wanted = [one for one in sys.argv[1:] if not one.startswith('--')]
    if wanted:
        files = wanted
    elif '--unpushed' in sys.argv[1:]:
        files = unpushed_files()
    else:
        files = changed_files()
    # Why: a split document is read and reported whole, under its old path.
    files = as_documents(files)
    goals = challenge_goals()
    found = []
    looked = 0
    for name in files:
        relative = name.replace(os.sep, '/')
        lines = read_lines(relative)
        if lines is None:
            continue
        looked += 1
        for _title, trap in TRAPS:
            if trap is trap_generated_edit:
                found.extend(trap(relative, lines, files))
            else:
                found.extend(trap(relative, lines))
        found.extend(trap_challenge_pairing(relative, lines, goals))

    if found:
        for one in found:
            say('  ' + one)
        say('PRECHECK  %d trap(s) in %d file(s) -- fix before running the checks'
            % (len(found), looked))
        return 1
    say('PRECHECK  OK  %d file(s), %d challenge pairing(s) known' % (looked, len(goals)))
    return 0


if __name__ == '__main__':
    sys.exit(main())
