# -*- coding: utf-8 -*-
"""Writes the column keys of the columns GRS JSON never stores into search-answer.ts.

WHY THIS EXISTS. The Agent API names each table column by the name GRS JSON
stores it under (CR-919 section 5). A column GRS JSON never stores -- the check
columns and the columns of the fix log -- takes its key from table T-749
instead. Written by hand, those pairs restated the table (check 69); this
generator reads them.

    python tools/generate_agent_column_keys.py           # rewrite the region
    python tools/generate_agent_column_keys.py --check   # exit 1 on drift

@purity non-pure
"""
import io
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
sys.path.insert(0, HERE)
import spec_tables  # noqa: E402

REL_UNIT = 'src/adapter/agent-api-endpoint/search-answer.ts'
REL_SELF = 'tools/generate_agent_column_keys.py'
REL_TABLE = 'docs/spec/spec-ch4-07.md'
TABLE = 'T-749'
COLUMN = re.compile(u'^表 (T-\\d+) の `([A-Z]+-\\d+[a-z]?)`$')

OPEN = '// <generated -- do not edit by hand>'
CLOSE = '// </generated>'
HEADER = '// From table T-749 (the Agent API column keys of the columns GRS JSON never stores).'
REGION = re.compile(re.escape(OPEN) + r'\n' + re.escape(HEADER) + r'\n.*?'
                    + re.escape(CLOSE), re.S)
KEY = re.compile(r'^`([A-Za-z][A-Za-z0-9]*)`$')


def path_of(rel):
    return os.path.join(ROOT, *rel.split('/'))


def say(message):
    enc = getattr(sys.stdout, 'encoding', None) or 'utf-8'
    sys.stdout.write(message.encode(enc, 'replace').decode(enc) + '\n')


def pairs():
    """(row id of the column, key) for every row of table T-749, in print order.

    @purity semi-pure-mutable
    """
    found = []
    for row in spec_tables.read(REL_TABLE, TABLE):
        column = COLUMN.match(row.cell(u'列').strip())
        key = KEY.match(row.cell(u'列の鍵').strip())
        if column is None or key is None:
            raise SystemExit('%s: table %s row %s: expected a column of the form 表 T-nnn の `XX-n` and one key in backticks'
                             % (REL_TABLE, TABLE, row.id))
        found.append((column.group(2), key.group(1)))
    return found


def block(found):
    """@purity pure"""
    out = [OPEN, HEADER, '// Rebuild: npm run gen (%s).' % REL_SELF,
           'const COLUMN_KEY_OF_UNSTORED_ROW: Readonly<Record<string, string>> = {']
    out += ["  '%s': '%s'," % one for one in found]
    out += ['}', CLOSE]
    return '\n'.join(out)


def main(argv):
    unknown = [one for one in argv if one != '--check']
    if unknown:
        say('unknown argument(s): %s -- nothing was written. Known: --check' % ' '.join(unknown))
        return 2
    found = pairs()
    body = io.open(path_of(REL_UNIT), encoding='utf-8', newline='').read()
    text = body.replace('\r\n', '\n')
    if len(REGION.findall(text)) != 1:
        say('FAIL     %s holds no single region opening %s and %s' % (REL_UNIT, OPEN, HEADER))
        return 1
    wanted = REGION.sub(lambda _m: block(found), text)
    if '\r\n' in body:
        wanted = wanted.replace('\n', '\r\n')
    if body == wanted:
        say('OK       %s matches the unstored column keys (%d)' % (REL_UNIT, len(found)))
        return 0
    if '--check' in argv:
        say('FAIL     %s differs from the unstored column keys -- run npm run gen' % REL_UNIT)
        return 1
    io.open(path_of(REL_UNIT), 'w', encoding='utf-8', newline='').write(wanted)
    say('wrote    %s (%d unstored column key(s))' % (REL_UNIT, len(found)))
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
