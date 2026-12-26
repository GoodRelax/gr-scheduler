"""List every FUNC_REQ node of the spec parts with its Parent IDs (B5, 2026-11-28).

Usage: python fr_parents.py "docs/spec/spec-ch4-*.md"
Splits each file at its headings, takes the nodes whose **Type** is FUNC_REQ,
and reads the Parent IDs under **Relations**. Prints the counts, then one TSV row per node.
"""
import re, sys, glob, io, os
from collections import Counter
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')
files = sorted(glob.glob(sys.argv[1]))
nodes = []
for f in files:
    txt = open(f, encoding='utf-8').read().replace('\r\n', '\n')
    parts = re.split(r'\n(?=#{2,6} )', '\n' + txt)
    for p in parts:
        m = re.match(r'#{2,6} (.*)', p)
        if not m:
            continue
        title = m.group(1).strip()
        t = re.search(r'^\*\*Type\*\*: (\w+)', p, re.M)
        if not t:
            continue
        typ = t.group(1)
        uid = re.search(r'^\*\*UID\*\*: (\S+)', p, re.M)
        rel = p.split('**Relations**:')[-1] if '**Relations**:' in p else ''
        parents = re.findall(r'\*\*Type\*\*: `Parent`\s*\n\s*\*\*ID\*\*: `([^`]+)`', rel)
        nodes.append((os.path.basename(f), typ, uid.group(1) if uid else '?', title, parents))
print('#', Counter(n[1] for n in nodes))
fr = [n for n in nodes if n[1] == 'FUNC_REQ']
uc = [n for n in fr if any(x.startswith('UC-') for x in n[4])]
gl_only = [n for n in fr if n[4] and all(x.startswith('GL-') for x in n[4])]
other = [n for n in fr if n not in uc and n not in gl_only]
print('# FUNC_REQ', len(fr), 'withUC', len(uc), 'GLonly', len(gl_only), 'other', len(other))
for n in fr:
    print('\t'.join([n[0], n[2], n[3], ','.join(n[4])]))
