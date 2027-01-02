# -*- coding: utf-8 -*-
"""Write the GRS JSON Version Converter page and grs-json-versions.json.

    python tools/grs-json-converter/build_converter_page.py
    python tools/grs-json-converter/build_converter_page.py --check   exit 1 if either file differs

Spec: tools/grs-json-converter/spec/grs-json-converter-spec-ja.md (JCR-3, JCR-11, JCR-12, JCR-21).

WHAT IS READ.
- The spec itself. Table 1 (the versions) and table 4 (the words of the page) are read from it,
  so the spec is the one place they are written; the addresses of table 3 are checked against it.
- tools/grs-json-converter/mspdi-read-omissions.mjs, mspdi-omissions.mjs and schedule-import-omission.mjs:
  the rules shared by the conversion steps.
- tools/grs-json-converter/alpha-to-beta.mjs: the value that recognizes an alpha file
  (ALPHA_SCHEMA_VERSION), and the module itself.
- tools/grs-json-converter/early-beta-to-semver.mjs: step JCS-2, inlined like the alpha module.
- tools/grs-json-converter/semver-1-to-2.mjs and relocate-settings-in-2.mjs: steps JCS-3 and JCS-4, inlined the same way.
- docs/spec/_source/grs-document.schema.json: the grsJsonVersion of its one x-grsChanges row in the UTC instant form
  recognizes an early beta file (JCV-2), and the grsJsonVersion of its first row in the semver form recognizes a
  GRS JSON 1.0.0 file (JCV-3). When the ledger cannot name those values the build stops instead of guessing (JCR-3).
- tools/grs-json-converter/grs-json-versions.mjs: the shared module (detect, chain, name).
- tools/grs-json-converter/converter-page-template.html: the page with @@...@@ slots.

WHAT IS WRITTEN.
- tools/grs-json-converter/grs-json-versions.json: table 1, read by the page and the command.
- docs/grs-json-converter/index.html: one file, no network. The modules are linked into one
  classic script (each in its own function scope; a local import becomes a variable), so the
  page needs no module loader and works from a double-clicked file. The Content-Security-Policy
  allows only the page's own style and script, by hash.

Never edit either file by hand: --check catches a hand edit or a source change not rebuilt.
"""

import base64
import hashlib
import html
import io
import json
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.normpath(os.path.join(HERE, '..', '..'))
SPEC = os.path.join(HERE, 'spec', 'grs-json-converter-spec-ja.md')
TEMPLATE = os.path.join(HERE, 'converter-page-template.html')
ALPHA_MODULE = os.path.join(HERE, 'alpha-to-beta.mjs')
MODULES = [os.path.join(HERE, 'mspdi-read-omissions.mjs'), os.path.join(HERE, 'mspdi-omissions.mjs'),
           os.path.join(HERE, 'schedule-import-omission.mjs'), ALPHA_MODULE,
           os.path.join(HERE, 'early-beta-to-semver.mjs'),
           os.path.join(HERE, 'semver-1-to-2.mjs'), os.path.join(HERE, 'relocate-settings-in-2.mjs'),
           os.path.join(HERE, 'grs-json-versions.mjs')]
SCHEMA = os.path.join(ROOT, 'docs', 'spec', '_source', 'grs-document.schema.json')
VERSIONS_OUT = os.path.join(HERE, 'grs-json-versions.json')
PAGE_OUT = os.path.join(ROOT, 'docs', 'grs-json-converter', 'index.html')
UTC_INSTANT = re.compile(r'^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$')
# MAJOR.MINOR.PATCH without leading zeros, pre-release or build marks (IMPS-1012).
SEMVER = re.compile(r'^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$')

README_URL = 'https://github.com/GoodRelax/gr-scheduler/blob/main/tools/grs-json-converter/README.md'
FOLDER_URL = 'https://github.com/GoodRelax/gr-scheduler/tree/main/tools/grs-json-converter'
NODE_URL = 'https://nodejs.org/'
FOLDER_TEXT = 'github.com/GoodRelax/gr-scheduler/tree/main/tools/grs-json-converter'
# The language tab of JCP-1, "Japanese" in Japanese.
LANG_JA = u'日本語'
# JCW rows whose text carries a link, below table 4: (row, link text, address).
LINKED_WORDS = [('JCW-31', 'README.md', README_URL), ('JCW-34', 'Node.js', NODE_URL)]

# The slots of table 4, named in Japanese in the spec, and the ASCII names the page script fills.
SLOT_NAMES = {
    u'画面の名（英）': 'label',  # screen name (en)
    u'画面の名（日）': 'label',  # screen name (ja)
    u'判じるキー': 'key',  # recognizing key
    u'判じる値': 'value',  # recognizing value
    u'ファイルの grsJsonVersion の値': 'value',  # the grsJsonVersion of the file (JCW-18)
    u'キー': 'key',  # key
    u'値': 'value',  # value
    u'ブラウザの英語の理由': 'reason',  # the browser's reason in English
    u'理由': 'reason',  # reason
    u'件数': 'count',  # count
}

# The heading line that opens a table of the spec: "**<table> N ".
TABLE_HEAD = u'**表 %d '


def read(path):
    return io.open(path, encoding='utf-8', newline='').read().replace('\r\n', '\n')


def spec_table(spec, number):
    """The rows of table <number> of the spec, each a list of its cells."""
    lines = spec.split('\n')
    starts = [i for i, line in enumerate(lines) if line.startswith(TABLE_HEAD % number)]
    if len(starts) != 1:
        raise SystemExit('the converter spec must hold exactly one heading of table %d' % number)
    rows = []
    for line in lines[starts[0] + 1:]:
        if not line.strip() and not rows:
            continue
        if not line.startswith('|'):
            break
        rows.append([cell.strip() for cell in line.strip().strip('|').split('|')])
    body = [row for row in rows[2:]]
    if not body:
        raise SystemExit('table %d of the converter spec has no rows' % number)
    return body


def unquote(cell):
    match = re.match(r'^`([^`]*)`', cell)
    if not match:
        raise SystemExit('a cell of the converter spec must start with a `code` value: %r' % cell)
    return match.group(1)


def alpha_value():
    match = re.search(r"^export const ALPHA_SCHEMA_VERSION = '([^']+)'", read(ALPHA_MODULE), flags=re.M)
    if not match:
        raise SystemExit('alpha-to-beta.mjs has no ALPHA_SCHEMA_VERSION')
    return match.group(1)


def ledger_rows():
    changes = json.loads(read(SCHEMA)).get('x-grsChanges') or []
    if not changes:
        raise SystemExit(
            'docs/spec/_source/grs-document.schema.json has no x-grsChanges row, so the values that recognize '
            'an early beta file and a GRS JSON 1.x or 2.x file are unknown (JCR-3). Add the row to '
            'docs/spec/_source/grs-json-changes.json, run npm run gen:schema, then build again.')
    return [row.get('grsJsonVersion') for row in changes if isinstance(row.get('grsJsonVersion'), str)]


def beta_value():
    """JCV-2: the grsJsonVersion of the one x-grsChanges row in the UTC instant form (the CR-851 row)."""
    instants = [version for version in ledger_rows() if UTC_INSTANT.match(version)]
    if len(instants) != 1:
        raise SystemExit('grs-document.schema.json has %d x-grsChanges rows whose grsJsonVersion is '
                         'YYYY-MM-DDTHH:MM:SSZ, and the converter needs exactly one (JCR-3): %r'
                         % (len(instants), instants))
    return instants[0]


def semver_value(name):
    """JCV-3, JCV-4: the grsJsonVersion of the first x-grsChanges row of the major of the table 1 name
    (CR-906 0 3-4, CR-943)."""
    semvers = [version for version in ledger_rows() if SEMVER.match(version)]
    if not semvers:
        raise SystemExit('grs-document.schema.json has no x-grsChanges row whose grsJsonVersion is a semver '
                         'MAJOR.MINOR.PATCH, so the value that recognizes a GRS JSON file is unknown (JCR-3)')
    named = SEMVER.match(name)
    if not named:
        raise SystemExit('table 1 names the grsJsonVersion version %r, which is not MAJOR.MINOR.PATCH' % name)
    of_major = [version for version in semvers if SEMVER.match(version).group(1) == named.group(1)]
    if not of_major:
        raise SystemExit('grs-document.schema.json has no x-grsChanges row of the major version of %s (JCR-3)' % name)
    return of_major[0]


def refuse_unlisted_majors(versions):
    """Every major of the semver x-grsChanges rows needs its row in table 1 (JCR-3)."""
    held = set(SEMVER.match(one['value']).group(1) for one in versions if one['key'] == 'grsJsonVersion')
    for version in ledger_rows():
        found = SEMVER.match(version)
        if found and found.group(1) not in held:
            raise SystemExit('the x-grsChanges row %s is of a major version table 1 does not hold: add the row of the '
                             'new major version to table 1 and its step to table 2 of the converter spec, then build '
                             'again (JCR-3)' % version)


# How the value of each version of table 1 is found, by its recognizing key: never copied by hand (JCR-3).
VALUE_SOURCES = {'schemaVersion': alpha_value, 'schemaVersionUtc': beta_value, 'grsJsonVersion': semver_value}


def version_table(spec):
    versions = []
    for cells in spec_table(spec, 1):
        if len(cells) != 6:
            raise SystemExit('a row of table 1 must have 6 cells: %r' % cells)
        name = unquote(cells[1])
        key = unquote(cells[4])
        if key not in VALUE_SOURCES:
            raise SystemExit('table 1 gives version %r the key %r, which build_converter_page.py cannot find the value of'
                             % (name, key))
        value = semver_value(name) if key == 'grsJsonVersion' else VALUE_SOURCES[key]()
        if key == 'schemaVersion' and unquote(cells[5]) != value:
            raise SystemExit('table 1 gives alpha the value %r, but alpha-to-beta.mjs holds %r' % (unquote(cells[5]), value))
        if key == 'grsJsonVersion' and name != value:
            raise SystemExit('table 1 names the semver version %r, but x-grsChanges gives %r (JCR-3)' % (name, value))
        versions.append({
            'id': unquote(cells[0]),
            'name': name,
            'label': {'en': cells[2], 'ja': cells[3]},
            'key': key,
            'value': value,
        })
    refuse_unlisted_majors(versions)
    versions[-1]['textColumns'] = text_columns()
    return {
        'comment': 'Generated by tools/grs-json-converter/build_converter_page.py from table 1 of '
                   'spec/grs-json-converter-spec-ja.md. Do not edit by hand.',
        'versions': versions,
    }


# JCR-35 (GRS IMPS-2220): the identifier columns are never cut, and a cut URL points to another page.
IDENTIFIER_PLACES = ('/scheduleData/project/uid', '/scheduleData/tasks/*/grs/importOrigin/sourceProjectUid')
URL_KEY = 'hyperlinkAddress'
DEFS_PREFIX = '#/$defs/'


def bounded_places(node, at, defs, seen, found):
    """(place, maxLength) of every bounded text under `node`; `*` stands for each element of an array."""
    if not isinstance(node, dict):
        return
    ref = node.get('$ref', '')
    if ref.startswith(DEFS_PREFIX) and '/' not in ref[len(DEFS_PREFIX):] and ref not in seen:
        bounded_places(defs[ref[len(DEFS_PREFIX):]], at, defs, seen | {ref}, found)
    for key in ('allOf', 'anyOf', 'oneOf'):
        for one in node.get(key, []):
            bounded_places(one, at, defs, seen, found)
    if 'maxLength' in node:
        found.append((at, node['maxLength']))
    for key, inner in node.get('properties', {}).items():
        bounded_places(inner, at + '/' + key, defs, seen, found)
    if 'items' in node:
        bounded_places(node['items'], at + '/*', defs, seen, found)


def text_columns():
    """JCR-35: the text columns of scheduleData the newest version bounds, read from the schema (GRS IMPS-2220)."""
    schema = json.loads(read(SCHEMA))
    found = []
    bounded_places(schema['properties']['scheduleData'], '/scheduleData', schema['$defs'], frozenset(), found)
    return [{'place': at, 'maxLength': most, 'isUrl': at.endswith('/' + URL_KEY)}
            for at, most in found if at not in IDENTIFIER_PLACES]


def page_words(spec):
    """Table 4: {row: {'en': text, 'ja': text}}, slots renamed to the ASCII names of SLOT_NAMES."""
    words = {}
    for cells in spec_table(spec, 4):
        if len(cells) != 3:
            raise SystemExit('a row of table 4 must have 3 cells: %r' % cells)
        row = unquote(cells[0])
        words[row] = {lang: rename_slots(row, text) for lang, text in (('en', cells[1]), ('ja', cells[2]))}
    return words


def rename_slots(row, text):
    def rename(match):
        if match.group(1) not in SLOT_NAMES:
            raise SystemExit('%s has a slot build_converter_page.py does not know: {%s}' % (row, match.group(1)))
        return '{' + SLOT_NAMES[match.group(1)] + '}'
    return re.sub(r'\{([^}]*)\}', rename, text)


def plain(text):
    return text.replace('**', '')


def word_html(row, text):
    """One word as HTML: escaped, **bold** as <b>, and its link if below table 4 names one."""
    if '{' in text:
        raise SystemExit('%s has a slot and cannot be written into the page as it is' % row)
    out = re.sub(r'\*\*(.+?)\*\*', r'<b>\1</b>', html.escape(text, quote=False))
    for linked_row, link_text, address in LINKED_WORDS:
        if linked_row == row:
            if link_text not in out:
                raise SystemExit('%s must hold the link text %s' % (row, link_text))
            out = out.replace(link_text, '<a href="%s" rel="noreferrer noopener" target="_blank">%s</a>'
                              % (address, link_text), 1)
    return out


def both_languages(row, word):
    return ('<span data-lang="en" lang="en">%s</span><span data-lang="ja" lang="ja" hidden>%s</span>'
            % (word_html(row, word['en']), word_html(row, word['ja'])))


def linked_module(path):
    """One .mjs as a classic-script function scope: its exports are returned, a local import is a variable."""
    source = read(path)

    def import_line(match):
        names = [name.strip() for name in match.group(1).split(',') if name.strip()]
        return ''.join('var %s = %s.%s;\n' % (name, module_variable(match.group(2)), name) for name in names)
    body = re.sub(r"^import \{([^}]*)\} from '\./([\w.-]+\.mjs)'\n", import_line, source, flags=re.M)
    exports = re.findall(r'^export (?:const|function|class) (\w+)', body, flags=re.M)
    body = re.sub(r'^export (const|function|class) ', r'\1 ', body, flags=re.M)
    if not exports or re.search(r'^\s*(export|import)\b', body, flags=re.M):
        raise SystemExit('%s must hold only top-level exports of const, function or class, and imports of a '
                         'module next to it' % os.path.basename(path))
    returned = ', '.join('%s: %s' % (name, name) for name in exports)
    return exports, 'var %s = (function () {\n"use strict";\n%s\nreturn { %s };\n})();\n' % (
        module_variable(os.path.basename(path)), body, returned)


def module_variable(file_name):
    return 'module_' + re.sub(r'\W', '_', file_name[:-len('.mjs')])


def modules_script():
    parts = []
    exports = []
    for path in MODULES:
        exports, text = linked_module(path)
        parts.append(text)
    entry = module_variable(os.path.basename(MODULES[-1]))
    parts.append(''.join('var %s = %s.%s;\n' % (name, entry, name) for name in exports))
    return ''.join(parts)


def sha256_source(text):
    return "'sha256-%s'" % base64.b64encode(hashlib.sha256(text.encode('utf-8')).digest()).decode('ascii')


def only_block(page, tag):
    found = re.findall(r'<%s>(.*?)</%s>' % (tag, tag), page, flags=re.S)
    if len(found) != 1:
        raise SystemExit('the converter page must hold exactly one <%s> block' % tag)
    return found[0]


def batch_command(spec):
    """The command example of JCP-8 (table 3)."""
    for cells in spec_table(spec, 3):
        if unquote(cells[0]) == 'JCP-8':
            match = re.search(r'`(node [^`]+)`', cells[2])
            if match:
                return match.group(1)
    raise SystemExit('the row JCP-8 of table 3 must give the command example as `node ...`')


def page_text(spec, table):
    words = page_words(spec)
    for address in (README_URL, FOLDER_URL, NODE_URL):
        if address not in spec:
            raise SystemExit('the converter spec no longer names %s' % address)
    page = read(TEMPLATE)
    page = page.replace('/*@@MODULES@@*/', modules_script())
    page = page.replace('/*@@VERSION_TABLE@@*/', json.dumps(table, ensure_ascii=True, sort_keys=True))
    page = page.replace('/*@@WORDS@@*/', json.dumps(
        {lang: {row: plain(word[lang]) for row, word in sorted(words.items())} for lang in ('en', 'ja')},
        ensure_ascii=True, sort_keys=True))
    page = page.replace('@@TITLE@@', html.escape(plain(words['JCW-2']['en'])))
    page = page.replace('@@LANG_JA@@', LANG_JA)
    page = page.replace('@@FOLDER_URL@@', FOLDER_URL).replace('@@FOLDER_TEXT@@', FOLDER_TEXT)
    page = page.replace('@@BATCH_COMMAND@@', html.escape(batch_command(spec)))
    page = re.sub(r'@@(JCW-\d+)@@', lambda match: both_languages(match.group(1), words[match.group(1)]), page)
    left = re.findall(r'@@[A-Z_]+@@', page.replace('@@CSP@@', ''))
    if left:
        raise SystemExit('converter-page-template.html has unfilled slots: %s' % ', '.join(sorted(set(left))))
    csp = "default-src 'none'; style-src %s; script-src %s; base-uri 'none'; form-action 'none'" % (
        sha256_source(only_block(page, 'style')), sha256_source(only_block(page, 'script')))
    return page.replace('@@CSP@@', csp)


def outputs():
    spec = read(SPEC)
    table = version_table(spec)
    return [
        (VERSIONS_OUT, json.dumps(table, ensure_ascii=False, indent=2) + '\n'),
        (PAGE_OUT, page_text(spec, table)),
    ]


def shown(path):
    return os.path.relpath(path, ROOT).replace(os.sep, '/')


def main(argv):
    files = outputs()
    if '--check' in argv:
        stale = [path for path, text in files
                 if not os.path.exists(path) or io.open(path, encoding='utf-8', newline='').read() != text]
        for path in stale:
            print('%s is stale: run python tools/grs-json-converter/build_converter_page.py' % shown(path))
        if stale:
            return 1
        print('%s are up to date' % ' and '.join(shown(path) for path, _ in files))
        return 0
    for path, text in files:
        if not os.path.isdir(os.path.dirname(path)):
            os.makedirs(os.path.dirname(path))
        with io.open(path, 'w', encoding='utf-8', newline='\n') as out:
            out.write(text)
        print('wrote %s' % shown(path))
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
