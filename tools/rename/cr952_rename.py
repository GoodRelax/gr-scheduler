# -*- coding: utf-8 -*-
"""Apply the CR-952 renames (BGQA139): GRS Relay and GRS CLI take their unabbreviated names.

    PYTHONIOENCODING=utf-8 python tools/rename/cr952_rename.py --survey  [--part spec|code]
    PYTHONIOENCODING=utf-8 python tools/rename/cr952_rename.py --apply   [--part spec|code]
    PYTHONIOENCODING=utf-8 python tools/rename/cr952_rename.py --check   [--part spec|code]
    PYTHONIOENCODING=utf-8 python tools/rename/cr952_rename.py --self-test
    (any mode) --root <dir>   work on another copy of the tree

--survey counts, per kind of place, what --apply would replace. --apply moves the files whose names carry
an old name (git mv), replaces the names, and records the former labels in renames[] of the glossary.
--check exits 1 while an old name is left. The result of --apply holds no old name, so a second --apply
changes nothing: after a merge of develop, run --apply again and then `npm run gen`.

PARTS. spec: docs/spec and docs/development-rules. code: every other live file. The generated copies in
src/ and docs/spec/_assets are written by `npm run gen`; apply reaches the same text.

NOT TOUCHED (records): change-request/, studies/, plan/, docs/development-records/, docs/release-notes/,
docs/review/, the earlier rename tools, and the built files (dist/, dist-relay/, plugins/,
.claude-plugin/, docs/grs-beta.html), which their builders write again. A link to a record keeps the
record's file name, and so do the three test files named after CR-882, CR-890 and CR-916. A
`"from": ...` line of glossary.json is the record of a former name.
A line that holds KEEP_MARK keeps its old name on purpose: the steps that tell a person to remove the
earlier extension must call the extension by the name the person sees. A comment line that holds nothing
but KEEP_MARK keeps the line below it (a Gherkin step takes no trailing comment).
.claude/skills/spec-graph-check/path-renames.txt is the record of the moves and keeps the old paths.
"""
import argparse
import collections
import io
import json
import os
import re
import subprocess
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
KEEP_MARK = 'CR-952 former name'
RELAY = 'GoodRelax Scheduler Relay'
CLI = 'GoodRelax Scheduler Command Line Interface'
GLOSSARY = 'docs/spec/_source/glossary.json'
JA_DIALOG = '\u63a5\u7d9a\u30c0\u30a4\u30a2\u30ed\u30b0'  # "connection dialog"
JA_DIALOG_SHORT = '\u30c0\u30a4\u30a2\u30ed\u30b0'  # "dialog"
OPEN, CLOSE = '\u300c', '\u300d'

RECORD_PREFIXES = (
    'change-request/', 'studies/', 'plan/', 'docs/development-records/', 'docs/release-notes/',
    'docs/review/', 'tools/rename/', 'dist/', 'dist-relay/', 'plugins/', '.claude-plugin/', 'docs/grs-beta.html',
    '.claude/skills/spec-graph-check/path-renames.txt',
)
SPEC_PREFIXES = ('docs/spec/', 'docs/development-rules/')
SPEC_OUTPUT = 'docs/spec/output/'

# Names of records, hidden while the rules run.
RECORD_NAME = re.compile(
    r'(?:change-request|studies)/[A-Za-z0-9_./-]*'
    r'|CR-\d+-[A-Za-z0-9_-]+(?:\.md)?'
    r'|cr-(?:882|890|916)-[a-z0-9.-]+')

DISPLAY_WORDS = re.compile(r'(?:^|/)display-words\.json$')
DOWNLOAD_PAGE = re.compile(r'^docs/download/index\.html$')
PLUGIN_NAMES = re.compile(r'^tools/relay-plugin/names\.json$')
PLUGIN_TEXTS = re.compile(r'^tools/relay-plugin/(?:README(?:-ja)?|SKILL)\.md$')
ANY = re.compile('')

# (files, pattern, replacement), applied top to bottom: the longer form first.
RULES = [
    # The dialog, where a person reads its title (BGQA139 question 2-2).
    (DISPLAY_WORDS, r'"GRS Relay (?:%s|Connection)"' % JA_DIALOG, '"%s"' % RELAY),
    (DISPLAY_WORDS, r'(?:(?<=[\u3040-\u9fff]) )?GRS Relay ' + JA_DIALOG, OPEN + RELAY + CLOSE + JA_DIALOG_SHORT),
    (DISPLAY_WORDS, r'GRS Relay Connection Dialog', RELAY + ' dialog'),
    (DOWNLOAD_PAGE, r' ?(<span class="menu">)GRS Relay %s(</span>) ?' % JA_DIALOG,
     OPEN + r'\g<1>' + RELAY + r'\g<2>' + CLOSE + JA_DIALOG_SHORT),
    (DOWNLOAD_PAGE, r'(<span class="menu">)GRS Relay Connection(</span>)', r'\g<1>' + RELAY + r'\g<2>'),
    # The surface name (U-69).
    (ANY, r'GRS Relay ' + JA_DIALOG, RELAY + ' ' + JA_DIALOG_SHORT),
    (ANY, r'GRS Relay Connection Dialog', RELAY + ' Dialog'),
    # Its identifiers. relayConnectionOf becomes relayDialogOf, so the modal builder says modal.
    (ANY, r'relayConnectionDialogOf', 'relayDialogModalOf'),
    (ANY, r'([Rr])elayConnection(?:Dialog)?', r'\g<1>elayDialog'),
    (ANY, r'RELAY_CONNECTION(?:_DIALOG)?', 'RELAY_DIALOG'),
    (ANY, r'relay-connection(?:-dialog)?', 'relay-dialog'),
    # The one plugin holds both programs and takes the product's name.
    (PLUGIN_NAMES, r'("pluginName": )"grs-relay"', r'\g<1>"gr-scheduler"'),
    (PLUGIN_NAMES, r'("displayName": )"GRS Relay"', r'\g<1>"GoodRelax Scheduler"'),
    (PLUGIN_NAMES, r'GRS RELAY PLUGIN', 'GOODRELAX SCHEDULER PLUGIN'),
    (PLUGIN_NAMES, r'    "PROVISIONAL: [^\n]*\n', ''),
    (PLUGIN_TEXTS, r'(?m)^(?!# )(.*)$', lambda m: m.group(1).replace('{{displayName}}', RELAY)),
    (ANY, r'plugins/grs-relay', 'plugins/gr-scheduler'),
    (ANY, r'plugin of GRS Relay(?! and)', 'GoodRelax Scheduler plugin'),
    (ANY, r'the GRS Relay as a Claude plugin', 'the GoodRelax Scheduler plugin for Claude'),
    # The names themselves.
    (ANY, r'GRS_Relay', RELAY.replace(' ', '_')),
    (ANY, r'GRS [Rr]elay', RELAY),
    (ANY, r'GRS CLI', CLI),
    (ANY, r'grs-(relay|cli)', r'gr-scheduler-\g<1>'),
    (ANY, r'grs_(relay|cli)', r'gr_scheduler_\g<1>'),
    (ANY, r'GRS_(RELAY|CLI)', r'GR_SCHEDULER_\g<1>'),
    (ANY, r'grs(Relay|Cli)(?![a-z])', r'grScheduler\g<1>'),
    (ANY, r'Grs(Relay|Cli)(?![a-z])', r'GrScheduler\g<1>'),
]
RULES = [(files, re.compile(pattern), new) for files, pattern, new in RULES]

OLD_NAME = re.compile(
    r'GRS[ _-]?(?:Relay|CLI)(?![a-z])|grs[_-](?:relay|cli)|[gG]rs(?:Relay|Cli)(?![a-z])'
    r'|relay[_-]?connection|Relay ' + JA_DIALOG, re.I)
CLIPBOARD = re.compile(r'grs_*Clipboard', re.I)

# term key after the rename -> {language: former label}
FORMER_LABELS = {
    'relayDialog': ({'en': 'GRS Relay Connection Dialog', 'ja': 'GRS Relay ' + JA_DIALOG}, 'JDG-5033'),
    'grSchedulerRelay': ({'en': 'GRS Relay', 'ja': 'GRS Relay'}, 'JDG-5031'),
    'grSchedulerCli': ({'en': 'GRS CLI', 'ja': 'GRS CLI'}, 'JDG-5031'),
    'grSchedulerRelayBundle': ({'en': 'grsRelayBundle', 'ja': 'grsRelayBundle'}, 'JDG-5032'),
    'grSchedulerRelayScript': ({'en': 'grsRelayScript', 'ja': 'grsRelayScript'}, 'JDG-5032'),
    'grSchedulerRelayBuiltAt': ({'en': 'grsRelayBuiltAt', 'ja': 'grsRelayBuiltAt'}, 'JDG-5032'),
}
REASON = {
    'en': 'The owner ruled that a name of the product is not abbreviated and that the dialog name does not repeat '
          'the link (BGQA139; CR-952).',
    'ja': '\u88fd\u54c1\u306e\u540d\u306f\u7565\u3055\u305a\u3001\u30c0\u30a4\u30a2\u30ed\u30b0\u306e\u540d\u3067'
          '\u63a5\u7d9a\u3092\u91cd\u306d\u3066\u8a00\u308f\u306a\u3044\u3068\u6301\u3061\u4e3b\u304c\u88c1\u5b9a'
          '\u3057\u305f\uff08BGQA139\u3002CR-952\uff09\u3002',
}


def is_live(path, part):
    if path.startswith(RECORD_PREFIXES) or path.startswith(SPEC_OUTPUT):
        return False
    is_spec = path.startswith(SPEC_PREFIXES)
    return part is None or is_spec == (part == 'spec')


def tracked(root, part):
    out = subprocess.run(['git', '-c', 'core.quotepath=off', 'ls-files', '--cached', '--others',
                          '--exclude-standard'], cwd=root, capture_output=True, check=True).stdout.decode('utf-8')
    return [path for path in dict.fromkeys(out.split('\n'))
            if path and is_live(path, part) and os.path.isfile(os.path.join(root, path))]


def read(root, path):
    """The text, or None for a file that is no UTF-8 text."""
    with open(os.path.join(root, path), 'rb') as handle:
        data = handle.read()
    if b'\0' in data:
        return None
    try:
        return data.decode('utf-8')
    except UnicodeDecodeError:
        return None


def write(root, path, text):
    with io.open(os.path.join(root, path), 'w', encoding='utf-8', newline='') as handle:
        handle.write(text)


MARK_ONLY = re.compile(r'\s*(?:#|//|<!--)\s*%s\s*(?:-->)?\s*' % KEEP_MARK)


def is_kept_line(path, line, above=''):
    return KEEP_MARK in line or MARK_ONLY.fullmatch(above) is not None or (path == GLOSSARY and re.search(r'"from":', line) is not None)


def split_kept(path, text):
    """Runs of (is_kept, text): a rule that reads a whole file must not reach a kept line."""
    runs = []
    above = ''
    for line in text.splitlines(keepends=True):
        kept = is_kept_line(path, line, above)
        above = line
        if runs and runs[-1][0] == kept:
            runs[-1][1].append(line)
        else:
            runs.append((kept, [line]))
    return [(kept, ''.join(lines)) for kept, lines in runs]


def renamed(path, text):
    done = []
    for kept, run in split_kept(path, text):
        if kept:
            done.append(run)
            continue
        hidden = []

        def hide(match):
            hidden.append(match.group(0))
            return '\x00%d\x00' % (len(hidden) - 1)

        run = RECORD_NAME.sub(hide, run)
        for files, pattern, new in RULES:
            if files.search(path):
                run = pattern.sub(new, run)
        done.append(re.sub('\x00(\\d+)\x00', lambda match: hidden[int(match.group(1))], run))
    return ''.join(done)


def old_names_in(path, text):
    found = []
    above = ''
    for number, line in enumerate(text.split('\n'), 1):
        kept = is_kept_line(path, line, above)
        above = line
        if kept:
            continue
        for match in OLD_NAME.finditer(CLIPBOARD.sub('', RECORD_NAME.sub('', line))):
            found.append((number, match.group(0)))
    return found


def moved(path):
    return renamed(path, path)


def with_former_labels(text):
    """renames[] of the renamed terms; a term that already records CR-952 is left alone."""
    lines = text.split('\n')
    terms = {term['key']: term for term in json.loads(text)['terms']}
    for key, (labels, basis) in FORMER_LABELS.items():
        term = terms.get(key)
        if term is None or any(one.get('version') == 'CR-952' for one in term.get('renames', [])):
            continue
        if 'renames' in term:
            raise SystemExit('cr952_rename: term %s already has renames; add the CR-952 record by hand' % key)
        records = [collections.OrderedDict([
            ('from', labels[language]), ('version', 'CR-952'), ('reason', REASON), ('basis', [basis]),
            ('xLanguage', language)]) for language in ('en', 'ja')]
        block = json.dumps({'renames': records}, ensure_ascii=False, indent=1).split('\n')[1:-1]
        at = lines.index('   "key": "%s",' % key)
        group = next(i for i in range(at, len(lines)) if lines[i].startswith('   "xGroup"'))
        block = ['  ' + line for line in block]
        block[-1] += ','
        lines[group:group] = block
    return '\n'.join(lines)


def apply(root, part):
    count = collections.Counter()
    for path in tracked(root, part):
        target = moved(path)
        if target != path:
            if os.path.exists(os.path.join(root, target)):
                raise SystemExit('cr952_rename: %s exists already; %s is not moved' % (target, path))
            os.makedirs(os.path.dirname(os.path.join(root, target)) or root, exist_ok=True)
            subprocess.run(['git', 'mv', path, target], cwd=root, check=True)
            print('moved   %s -> %s' % (path, target))
            count['moved'] += 1
        text = read(root, target)
        if text is None:
            continue
        new = renamed(target, text)
        if target == GLOSSARY:
            new = with_former_labels(new)
        if new != text:
            write(root, target, new)
            count['changed'] += 1
    print('moved %d files, changed %d files' % (count['moved'], count['changed']))


KINDS = (
    ('screen words', lambda p: DISPLAY_WORDS.search(p) is not None),
    ('download page', lambda p: p.startswith('docs/download/')),
    ('README', lambda p: re.search(r'(?:^|/)(?:README|SECURITY|SKILL)[^/]*$', p) is not None),
    ('specification', lambda p: p.startswith('docs/spec/')),
    ('development rules', lambda p: p.startswith('docs/development-rules/')),
    ('tests', lambda p: p.startswith('tests/')),
    ('code', lambda p: p.startswith('src/') or p.startswith(('tools/grs-cli/', 'tools/gr-scheduler-cli/'))),
    ('tools, CI, settings', lambda p: True),
)


def survey(root, part):
    table = collections.OrderedDict((name, collections.Counter()) for name, _ in KINDS)
    files = 0
    for path in tracked(root, part):
        kind = next(name for name, fits in KINDS if fits(path))
        files += moved(path) != path
        for _, word in old_names_in(path, read(root, path) or ''):
            table[kind][re.sub(r'[ _-]', '', word).lower().replace('relay' + JA_DIALOG, 'relayconnection')] += 1
    columns = ('grsrelay', 'grscli', 'relayconnection')
    print('| kind | %s |' % ' | '.join(columns))
    print('|:---|' + '---:|' * len(columns))
    for kind, counts in table.items():
        print('| %s | %s |' % (kind, ' | '.join(str(counts[column]) for column in columns)))
    print('| total | %s |' % ' | '.join(str(sum(c[column] for c in table.values())) for column in columns))
    print('files to move: %d' % files)


def check(root, part):
    left = 0
    for path in tracked(root, part):
        if moved(path) != path:
            print('FILE  %s' % path)
            left += 1
        for number, word in old_names_in(path, read(root, path) or ''):
            print('NAME  %s:%d  %s' % (path, number, word))
            left += 1
    print('OK    no old name is left' if left == 0 else 'FAIL  %d places hold an old name' % left)
    return 1 if left else 0


SELF_TEST = (
    ('docs/x.md', 'GRS Relay, `GRS CLI`, two GRS Relays', '%s, `%s`, two %ss' % (RELAY, CLI, RELAY)),
    ('docs/x.md', 'dist-relay/grs-relay.mcpb.sha256 grs-relay://a tools/grs-cli/grs-cli-core.ts',
     'dist-relay/gr-scheduler-relay.mcpb.sha256 gr-scheduler-relay://a tools/gr-scheduler-cli/gr-scheduler-cli-core.ts'),
    ('docs/x.md', 'mcp__GRS_Relay__readPageUrl', 'mcp__GoodRelax_Scheduler_Relay__readPageUrl'),
    ('docs/x.md', 'GRS JSON, GRS.html, GRS page, grs.style, grsApp, relayLink', None),
    ('tests/x.ts', 'window.__grsClipboard grsClipboardReads', None),
    ('docs/x.md', 'change-request/CR-954-grs-cli-writes-and-one-plugin-with-grs-relay.md', None),
    ('docs/x.md', 'studies/88-grs-relay-plugin/README.md', None),
    ('docs/x.md', 'tests/contract/cr-916-grs-relay-reconnects-within-a-minute-and-names-the-ai.contract.test.ts', None),
    ('docs/x.md', 'GRS Relay <!-- %s -->' % KEEP_MARK, None),
    ('docs/x.md', '    # %s\n    Then GRS Relay\n    And GRS Relay' % KEEP_MARK,
     '    # %s\n    Then GRS Relay\n    And %s' % (KEEP_MARK, RELAY)),
    (GLOSSARY, '     "from": "GRS Relay",', None),
    ('src/a.ts', 'cancelRelayConnectionDialog relayConnectionAsked isRelayConnectionSurface relayConnectionDialogOf',
     'cancelRelayDialog relayDialogAsked isRelayDialogSurface relayDialogModalOf'),
    ('src/a.ts', 'RELAY_CONNECTION_DIALOG_PARTS RELAY_CONNECTION_ROW __GRS_RELAY_VERSION__ grsRelayBuiltAt',
     'RELAY_DIALOG_PARTS RELAY_DIALOG_ROW __GR_SCHEDULER_RELAY_VERSION__ grSchedulerRelayBuiltAt'),
    ('docs/spec/_source/display-words.json', '"en": "GRS Relay Connection"', '"en": "%s"' % RELAY),
    ('docs/spec/_source/display-words.json', '"ja": "GRS Relay ' + JA_DIALOG + '"', '"ja": "%s"' % RELAY),
    ('docs/spec/_source/display-words.json', '2. GRS Relay ' + JA_DIALOG, '2. ' + OPEN + RELAY + CLOSE + JA_DIALOG_SHORT),
    ('docs/spec/_source/display-words.json', '\u3092 GRS Relay ' + JA_DIALOG + '\u306b',
     '\u3092' + OPEN + RELAY + CLOSE + JA_DIALOG_SHORT + '\u306b'),
    ('docs/spec/a.md', '`GRS Relay Connection Dialog` GRS Relay ' + JA_DIALOG,
     '`%s Dialog` %s %s' % (RELAY, RELAY, JA_DIALOG_SHORT)),
    ('tools/relay-plugin/names.json', '  "pluginName": "grs-relay",\n  "displayName": "GRS Relay",\n  "serverName": "grs-relay",',
     '  "pluginName": "gr-scheduler",\n  "displayName": "GoodRelax Scheduler",\n  "serverName": "gr-scheduler-relay",'),
    ('tools/relay-plugin/README.md', '# {{displayName}}\n{{displayName}} runs', '# {{displayName}}\n%s runs' % RELAY),
    ('docs/x.md', 'plugins/grs-relay/server/grs-relay.mjs', 'plugins/gr-scheduler/server/gr-scheduler-relay.mjs'),
)


def self_test():
    failed = 0
    for path, before, after in SELF_TEST:
        after = before if after is None else after
        once = renamed(path, before)
        for what, got in (('once', once), ('twice', renamed(path, once))):
            if got != after:
                failed += 1
                print('FAIL  %s %s\n  want %r\n  got  %r' % (path, what, after, got))
        if old_names_in(path, once):
            failed += 1
            print('FAIL  %s the check still finds an old name in %r' % (path, once))
    print('self-test: %d cases, %d failures' % (len(SELF_TEST), failed))
    return 1 if failed else 0


def main():
    parser = argparse.ArgumentParser(description='Apply the CR-952 renames.')
    mode = parser.add_mutually_exclusive_group(required=True)
    for name in ('survey', 'apply', 'check', 'self-test'):
        mode.add_argument('--' + name, action='store_true')
    parser.add_argument('--part', choices=('spec', 'code'))
    parser.add_argument('--root', default=ROOT)
    args = parser.parse_args()
    if args.self_test:
        return self_test()
    root = os.path.abspath(args.root)
    if args.survey:
        survey(root, args.part)
    elif args.apply:
        apply(root, args.part)
    else:
        return check(root, args.part)
    return 0


if __name__ == '__main__':
    sys.exit(main())
