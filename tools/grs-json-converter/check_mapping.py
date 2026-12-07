# -*- coding: utf-8 -*-
"""Check that MAPPING.md has exactly one row for every key of the alpha schema.

    python tools/grs-json-converter/check_mapping.py

The alpha schema is alpha-grs-document.schema.json beside this file: the copy of
docs/spec/_source/grs-document.schema.json at commit 2cb3f844d (schemaVersion
2026-10-19T00:35:37Z, the shape of both alpha releases), pinned here because CR-851
rewrites the original into the beta shape. A key is named by where it is written in that schema:
"/schedule/tasks" for a key under the root, "/$defs/Task/uid" for a key of a
shared definition, "/$defs/CommentBox/bodyOffsetPx/dx" for a nested one.
MAPPING.md names each key in the first cell of a table row, in backticks.

Exit 0 when the two lists are the same, 1 otherwise (missing and extra rows
are printed). The count of keys is printed either way.
"""

import io
import json
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.normpath(os.path.join(HERE, '..', '..'))
ALPHA = os.path.join(HERE, 'alpha-grs-document.schema.json')
MAPPING = os.path.join(HERE, 'MAPPING.md')

ROW = re.compile(r'^\|\s*`([^`]+)`\s*\|')


def schema_paths(schema):
    """Every property of the alpha schema, by the place it is written."""
    out = []

    def walk(node, prefix):
        if not isinstance(node, dict):
            return
        for name, child in (node.get('properties') or {}).items():
            path = prefix + '/' + name
            out.append(path)
            walk(child, path)
        items = node.get('items')
        if isinstance(items, dict):
            walk(items, prefix)

    walk(schema, '')
    for name, definition in schema.get('$defs', {}).items():
        walk(definition, '/$defs/' + name)
    return out


def mapping_paths(text):
    return [m.group(1) for m in (ROW.match(line) for line in text.splitlines()) if m]


def main():
    schema = json.load(io.open(ALPHA, encoding='utf-8'))
    wanted = schema_paths(schema)
    rows = mapping_paths(io.open(MAPPING, encoding='utf-8').read())
    missing = [p for p in wanted if p not in rows]
    extra = [p for p in rows if p not in wanted]
    doubled = sorted({p for p in rows if rows.count(p) > 1})
    print('alpha schema keys: %d; mapping rows: %d' % (len(wanted), len(rows)))
    for label, paths in (('missing', missing), ('extra', extra), ('doubled', doubled)):
        for p in paths:
            print('%s: %s' % (label, p))
    return 1 if (missing or extra or doubled) else 0


if __name__ == '__main__':
    sys.exit(main())
