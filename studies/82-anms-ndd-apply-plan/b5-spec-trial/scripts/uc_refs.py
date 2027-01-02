"""List every reference to a use-case step or extension in docs/spec.

Prints: file:line  owner-UID  kind  the matched phrase  (ORIGIN or prose)
"""
import glob
import re

PAT = re.compile(
    r'UC-0\d\d(?: の)? ?(?:拡張|手順) ?\d+[a-z]?(?: ?(?:〜|～|・|/|／|、) ?(?:手順 ?|拡張 ?)?\d+[a-z]?)*')
files = sorted(glob.glob('docs/spec/*.md') + glob.glob('docs/spec/_assets/*.md'))
for f in files:
    uid = ''
    for n, s in enumerate(open(f, encoding='utf-8').read().split('\n'), 1):
        m = re.match(r'^\*\*UID\*\*: (\S+)', s)
        if m:
            uid = m.group(1)
        for mm in PAT.finditer(s):
            kind = 'ORIGIN' if s.startswith('**ORIGIN**') else 'prose'
            print(f'{f.split("/")[-1]}:{n}\t{uid}\t{kind}\t{mm.group(0)}')
