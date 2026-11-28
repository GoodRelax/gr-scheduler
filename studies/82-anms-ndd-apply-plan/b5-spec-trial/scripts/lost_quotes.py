"""Find string literals in tests/ that the spec held before B5 (636d8bc1a^) and no longer holds.

A literal counts when it has at least one non-ASCII character and is at least 8 characters long.
Prints: file:line  literal (first 70 chars)
"""
import glob
import re
import subprocess

FILES = ['docs/spec/01-04-requirements.md', 'docs/spec/_assets/tbl-verification.md', 'docs/spec/_source/verification.json']


def old_text(path):
    return subprocess.run(['git', 'show', f'636d8bc1a^:{path}'], capture_output=True, encoding='utf-8').stdout


old = ''.join(old_text(p) for p in FILES)
new = ''.join(open(p, encoding='utf-8').read() for p in FILES)
LIT = re.compile(r"'((?:[^'\\\n]|\\.)*)'|`((?:[^`\\]|\\.)*)`|\"((?:[^\"\\\n]|\\.)*)\"")
hits = 0
for f in sorted(glob.glob('tests/**/*.ts', recursive=True)):
    src = open(f, encoding='utf-8').read()
    for m in LIT.finditer(src):
        s = next(g for g in m.groups() if g is not None)
        s = s.replace("\\'", "'").replace('\\`', '`')
        if len(s) < 8 or s.isascii() or '${' in s:
            continue
        if s in old and s not in new:
            line = src.count('\n', 0, m.start()) + 1
            print(f'{f}:{line}\t{s[:70]}')
            hits += 1
print('hits', hits)
