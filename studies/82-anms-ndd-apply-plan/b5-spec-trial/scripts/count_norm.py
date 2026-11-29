"""Count normative sentences per FR/NFR node in docs/spec/01-04-requirements.md.

Unit (same as study 82 measurements/spec-vs-anms.md):
  - table rows that start with a row ID and contain MUST
  - prose lines outside tables that contain MUST
Usage: python count_norm.py [start_line end_line]
"""
import re
import sys

PATH = 'docs/spec/01-04-requirements.md'
ROW = re.compile(r'^\| `?[A-Z]{1,4}-[0-9]+[a-z]? ')
lines = open(PATH, encoding='utf-8').read().split('\n')
lo = int(sys.argv[1]) if len(sys.argv) > 2 else 1117
hi = int(sys.argv[2]) if len(sys.argv) > 2 else 9124

nodes = []
cur = None
for i in range(lo - 1, hi):
    s = lines[i]
    if s.startswith('#### '):
        cur = {'line': i + 1, 'title': s[5:], 'uid': '', 'rows': 0, 'prose': 0}
        nodes.append(cur)
        continue
    if cur is None:
        continue
    m = re.match(r'^\*\*UID\*\*: (\S+)', s)
    if m:
        cur['uid'] = m.group(1)
    if 'MUST' not in s:
        continue
    if ROW.match(s):
        cur['rows'] += 1
    elif not s.startswith('|'):
        cur['prose'] += 1

tot = 0
for n in nodes:
    t = n['rows'] + n['prose']
    tot += t
    print(f"{n['line']:>5} {n['uid']:<8} rows={n['rows']:<3} prose={n['prose']:<3} sum={t:<3} cum={tot:<4} {n['title']}")
print('TOTAL', tot)
