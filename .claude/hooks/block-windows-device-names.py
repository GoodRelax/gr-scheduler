#!/usr/bin/env python3
"""PreToolUse guard: refuse to write a file whose name is a Windows device name.

Windows reserves CON, PRN, AUX, NUL, COM0-9, LPT0-9 (also with the superscript
digits 1-3), CONIN$ and CONOUT$ -- with ANY extension: `nul.txt` and
`aux.tar.gz` are reserved too. Windows 11 lets some of these be created, but
OneDrive refuses to sync them and stops with an error, and git checkouts on
older Windows cannot hold them.

Seen 2026-12-11: a QA fixture named `nul.txt` (a text file holding one NUL
byte) sat in a OneDrive folder for six weeks and stopped OneDrive's sync.
The usual other source is a cmd habit typed into bash: `cmd 2>nul` writes a
FILE named `nul` there. In bash the sink is /dev/null; in PowerShell it is
$null.

WHAT IT REFUSES
  Write, Edit, MultiEdit, NotebookEdit
      tool_input.file_path / notebook_path whose last part is a device name.
  Bash, PowerShell
      a redirect target (> >> 2> &> 1> >| and the forms glued to the
      target, such as 2>nul) whose last part is a device name. `/dev/null`
      and PowerShell's `$null` pass.

NOT SEEN
  A device name written by a program the command runs (a script, node,
  python, cp/mv/touch arguments). Only redirects are read from a command,
  because an argument named NUL is often text, not a path (grep NUL x).
  Heredoc bodies and quoted strings are not read as commands.

  python .claude/hooks/block-windows-device-names.py --self-test
"""
import json
import re
import sys

DEVICE_STEM = re.compile(r'(con|prn|aux|nul|com[0-9\u00b9\u00b2\u00b3]|lpt[0-9\u00b9\u00b2\u00b3]|conin\$|conout\$)',
                         re.IGNORECASE)
HEREDOC = re.compile(r"<<-?\s*(['\"]?)([A-Za-z_][A-Za-z0-9_]*)\1")
# A redirect operator and its target word: >x  > x  2>x  &>x  >>x  1>|x
REDIRECT = re.compile(r'(?<![<>=-])(?:[0-9]*|&)>{1,2}\|?\s*([^\s;&|()<>]+)')
QUOTED = re.compile(r"'[^']*'|\"(?:\\.|[^\"\\])*\"")
FILE_TOOLS = ('Write', 'Edit', 'MultiEdit', 'NotebookEdit')
COMMAND_TOOLS = ('Bash', 'PowerShell')


def device_name_of(path):
    """The reserved last part of `path`, or None."""
    if not path:
        return None
    last = re.split(r'[\\/]', path.strip().strip('"\''))[-1]
    # WHY: Windows drops trailing dots and spaces and reads only the part before the first dot.
    stem = last.split('.', 1)[0].rstrip(' .')
    if DEVICE_STEM.fullmatch(stem):
        return last
    return None


def without_heredoc_bodies(command):
    lines = command.split('\n')
    kept = []
    i = 0
    while i < len(lines):
        line = lines[i]
        kept.append(line)
        i += 1
        opened = HEREDOC.search(line)
        if opened:
            terminator = opened.group(2)
            while i < len(lines) and lines[i].strip() != terminator:
                i += 1
            i += 1
    return '\n'.join(kept)


def redirect_refusal_of(command):
    text = QUOTED.sub('""', without_heredoc_bodies(command))
    for target in REDIRECT.findall(text):
        found = device_name_of(target)
        if found:
            return ('a redirect writes to `%s`, a Windows device name. On Windows bash and in the cloud it '
                    'becomes a real file that OneDrive refuses to sync. Send output nowhere with /dev/null '
                    '(bash) or $null (PowerShell).' % found)
    return None


def refusal_of(tool_name, tool_input):
    if tool_name in FILE_TOOLS:
        path = tool_input.get('file_path') or tool_input.get('notebook_path') or ''
        found = device_name_of(path)
        if found:
            return ('`%s` is a Windows device name (CON PRN AUX NUL COM0-9 LPT0-9, with any extension). '
                    'OneDrive refuses to sync it. Pick another name, such as nul-byte.txt.' % found)
        return None
    if tool_name in COMMAND_TOOLS:
        return redirect_refusal_of(tool_input.get('command') or '')
    return None


SELF_TEST = [
    ('Write', {'file_path': 'temp/qa/nul.txt'}, True),
    ('Write', {'file_path': 'repo\\temp\\NUL'}, True),
    ('Write', {'file_path': '/repo/aux.tar.gz'}, True),
    ('Write', {'file_path': 'tests/fixtures/com1.json'}, True),
    ('Write', {'file_path': 'x/LPT9.md'}, True),
    ('Write', {'file_path': 'x/con .txt'}, True),
    ('Edit', {'file_path': 'docs/prn.md'}, True),
    ('NotebookEdit', {'notebook_path': 'nb/conin$.ipynb'}, True),
    ('Write', {'file_path': 'temp/qa/nul-byte.txt'}, False),
    ('Write', {'file_path': 'tools/null-survey.mjs'}, False),
    ('Write', {'file_path': 'src/console.ts'}, False),
    ('Write', {'file_path': 'docs/auxiliary.md'}, False),
    ('Write', {'file_path': 'x/com10.txt'}, False),
    ('Write', {'file_path': 'nul/readme.md'}, False),
    ('Bash', {'command': 'python x.py > nul'}, True),
    ('Bash', {'command': 'python x.py 2>nul'}, True),
    ('Bash', {'command': 'cmd /c dir >NUL 2>&1'}, True),
    ('Bash', {'command': 'node a.mjs &> nul.txt'}, True),
    ('Bash', {'command': 'echo hi >> logs/aux.log'}, True),
    ('Bash', {'command': 'a && b 2> nul; c'}, True),
    ('PowerShell', {'command': 'git status > nul'}, True),
    ('Bash', {'command': 'python x.py > /dev/null 2>&1'}, False),
    ('Bash', {'command': 'python x.py 2>/dev/null'}, False),
    ('PowerShell', {'command': 'git status > $null'}, False),
    ('Bash', {'command': 'grep -n NUL vite.config.ts'}, False),
    ('Bash', {'command': 'git commit -m "never write > nul"'}, False),
    ('Bash', {'command': "echo 'a > nul' > notes.txt"}, False),
    ('Bash', {'command': 'cat <<EOF > notes.md\nuse 2>nul in cmd only\nEOF'}, False),
    ('Bash', {'command': 'cat <<EOF > nul\nx\nEOF'}, True),
    ('Bash', {'command': 'if [ $a -ge 2 ]; then echo ok > out.txt; fi'}, False),
    ('Bash', {'command': 'node -e "a=>nul"'}, False),
    ('Read', {'file_path': 'temp/nul.txt'}, False),
]


def self_test():
    wrong = [(tool, given, expected) for tool, given, expected in SELF_TEST
             if (refusal_of(tool, given) is not None) != expected]
    for tool, given, expected in wrong:
        print('WRONG  expected %s: %s %r' % ('refuse' if expected else 'allow', tool, given))
    print('%s  %d case(s), %d wrong' % ('OK' if not wrong else 'FAIL', len(SELF_TEST), len(wrong)))
    return 0 if not wrong else 1


def main():
    if sys.argv[1:] == ['--self-test']:
        return self_test()
    try:
        payload = json.loads(sys.stdin.buffer.read().decode('utf-8', 'replace'))
        tool_name = payload.get('tool_name') or ''
        tool_input = payload.get('tool_input') or {}
    except (ValueError, AttributeError):
        return 0
    reason = refusal_of(tool_name, tool_input)
    if reason is not None:
        sys.stderr.write('Blocked by .claude/hooks/block-windows-device-names.py: %s\n' % reason)
        return 2
    return 0


if __name__ == '__main__':
    sys.exit(main())
