"""List every former word left in the description text of the frozen contract files.

BGQA11 question 7-2 (JDG-4134): one row per place (file, JSON path, former word, current
name, ruling). The two beta schemas and their manuscripts are read at the CR-851 apply 4
commit, because the beta schemas reach develop only with CR-851; the Agent API and command
manuscripts are read at the given develop commit.

Usage (from the repository root):
  python studies/82-anms-ndd-apply-plan/frozen-words/list_frozen_words.py <beta-rev> <develop-rev>
Writes frozen-words.tsv beside this script. The committed .tsv is the list the owner
ruled on (JDG-4114, read at b79521454 and a889d81ab); after the fix a rerun on the
current tree reports 0 places.
"""
import io
import json
import os
import re
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, 'frozen-words.tsv')

# (pattern, former word, current name, ruling); the names come from studies/83-beta-rename-inventory/renames.tsv
WORDS = [
    (r'Delay Diagnostics', 'Delay Diagnostics', 'Delay Diagnosis', 'JDG-3512'),
    (r'Comment Boxes', 'Comment Boxes', 'Comment Box', 'JDG-3375'),
    (r'\b[Cc]hart\b', 'chart', '(not used)', 'JDG-3357'),
    (r'Search Panel', 'Search Panel', 'Search Window', 'JDG-3356'),
    (r'フィルタ(?!ー)', 'フィルタ', 'フィルター', 'JDG-3375'),
    (r'写し', '写し', 'コピー', 'JDG-3369'),
    (r'日程データ', '日程データ', 'スケジュールデータ', 'JDG-3358'),
    (r'日程表', '日程表', '(not used)', 'JDG-3357'),
    (r'進捗マーカー', '進捗マーカー', '進捗マーク', 'JDG-3372'),
    (r'\b(?:task |earlier task |resume |planned |actual )dates?\b(?!-time)', 'date (a date-time value)', 'date-time', 'JDG-3495'),
]

BETA_FILES = ['docs/spec/_source/grs-document.schema.json', 'docs/spec/_source/grs-commands.schema.json',
              'docs/spec/_source/erd.json', 'docs/spec/_source/settings.json']
DEVELOP_FILES = ['docs/spec/_source/agent-api-members.json', 'docs/spec/_source/document-commands.json']


def walk(o, path=''):
    if isinstance(o, dict):
        for k, v in o.items():
            yield from walk(v, f'{path}/{k}')
    elif isinstance(o, list):
        for i, v in enumerate(o):
            yield from walk(v, f'{path}/{i}')
    elif isinstance(o, str):
        yield path, o


def rows_of(rev, path):
    text = subprocess.run(['git', 'show', f'{rev}:{path}'], capture_output=True, check=True).stdout.decode('utf-8')
    for json_path, s in walk(json.loads(text)):
        for pattern, former, current, ruling in WORDS:
            n = len(re.findall(pattern, s))
            if n:
                yield [path, json_path, former, current, ruling, str(n), rev]


def main():
    beta_rev, develop_rev = sys.argv[1], sys.argv[2]
    rows = []
    out = OUT if len(sys.argv) < 4 else sys.argv[3]
    for p in BETA_FILES:
        rows += rows_of(beta_rev, p)
    for p in DEVELOP_FILES:
        rows += rows_of(develop_rev, p)
    head = ['file', 'json_path', 'former', 'current', 'ruling', 'count', 'rev']
    with io.open(out, 'w', encoding='utf-8', newline='\n') as f:
        f.write('\t'.join(head) + '\n')
        for r in rows:
            f.write('\t'.join(r) + '\n')
    print(f'wrote {out}: {len(rows)} places, {sum(int(r[5]) for r in rows)} hits')


if __name__ == '__main__':
    main()
