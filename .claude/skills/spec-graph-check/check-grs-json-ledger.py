# -*- coding: utf-8 -*-
"""Check 76: the GRS JSON format version, its change ledger and its address.

CR-699 (JDG-1677, JDG-1678, JDG-1693, DFC-2230), CR-851 (JDG-3262, JDG-3765,
JDG-4138), CR-905 (JDG-4698, JDG-4699, JDG-4702, JDG-4705).
Four things, each one a sentence of FR-073 or Chapter 6.2 that prose alone
would not keep:

  1. The format version is the `grsJsonVersion` of the LAST element of the
     ledger (CR-905: one place), a semver MAJOR.MINOR.PATCH with no leading
     zero, no pre-release and no build mark (IMPS-1012), and
     tools/generate_startup_template.py takes its SCHEMA_VERSION from there
     (one line `SCHEMA_VERSION = ledger_version()`, no literal).
  2. docs/spec/_source/grs-json-changes.json passes its contract
     (grs-json-changes.schema.json); its elements are in ascending version
     order -- every UTC instant (the versions before 1.0.0, CR-851) before
     every semver version, each form ascending by its own order -- and the
     last element is the newest.
  3. S-541 of table T-206 (the version official use began with) gates the
     ledger. While it is null the ledger holds only the elements a ruling
     writes before the declaration (RULED_BEFORE_DECLARATION): JDG-3262
     overturns in part JDG-1677's "the ledger stays empty until official use
     is declared" -- "GRS JSON の変更の台帳は CR-851 から書き始める" -- and
     JDG-3765 fixes that part to ONE element: "CR-851 の分は 1 行: kind は
     refused". JDG-4699 refuses the two root keys of the pre-release beta at 1.0.0
     (CR-905, names by JDG-4705), which adds two elements. So before the declaration the ledger is exactly those
     three elements.
     Once S-541 is set, a SCHEMA_VERSION newer than it needs at least one
     element of that version, and every element but the ruled ones is newer
     than it. A removed / renamed column is gone from erd.json (or the
     presentation keys), an added column and a renamed column's new name are
     there.
  4. S-540 (the schema's address) resolves on the published site: it is the
     site root followed by a path under docs/ that IS the generated schema,
     the site root is S-350's address minus its last segment (the download
     page, docs/download/), the Pages workflow still copies docs/ whole, and
     the generated schema's $id is S-540. An address that 404s (DFC-2230)
     fails here, offline.

--self-test feeds a broken version, a ledger row before declaration, a missing
row after declaration, rows out of order and an address outside docs/, and is
red unless each is reported, and a clean set (the ruled rows before and after
the declaration among them) reports none.

Run with PYTHONIOENCODING=utf-8. No baseline: 0.
"""
import io
import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(
    os.path.dirname(os.path.abspath(__file__)))))
REL_STARTUP = 'tools/generate_startup_template.py'
REL_LEDGER = 'docs/spec/_source/grs-json-changes.json'
REL_CONTRACT = 'docs/development-rules/manuscript-schemas/grs-json-changes.schema.json'
REL_SETTINGS = 'docs/spec/_source/settings.json'
REL_ERD = 'docs/spec/_source/erd.json'
REL_SCHEMA = 'docs/spec/_source/grs-document.schema.json'
REL_PAGES = '.github/workflows/pages.yml'
PAGES_COPY = 'cp -r docs/. _site/'
INSTANT_SHAPE = re.compile(r'\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z')
# IMPS-1012: three decimal integers, no leading zero but 0, no pre-release, no build mark.
VERSION_SHAPE = re.compile(r'(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)')
VERSION_KEY = 'grsJsonVersion'
PRESENTATION = 'documentSettings'
# The startup generator's one line that takes the version from the ledger.
STARTUP_READS_LEDGER = 'SCHEMA_VERSION = ledger_version()'
# The elements a ruling writes into the ledger before S-541 is set, in order,
# each with the ruling that writes it. The version is not part of the match:
# the seat landing CR-851 reset it to the landing instant.
RULED_BEFORE_DECLARATION = (
    # JDG-4138 names the column as the real key of its day, schemaVersionUtc; a
    # column is the name before that version, so it stays (CR-905 0 (3) 8).
    ('JDG-3765', {'kind': 'refused', 'entity': 'ScheduleDocument',
                  'column': 'schemaVersionUtc'}),
    # CR-905: 1.0.0 refuses, not renames, a document that holds the two root
    # keys under their names before 1.0.0 (JDG-4699 b; JDG-4705 names
    # grsJsonVersion and writerBuiltAt; JDG-3765 lets a beta CR add one row per key).
    ('JDG-4699', {'kind': 'refused', 'entity': 'ScheduleDocument',
                  'column': 'schemaVersionUtc'}),
    ('JDG-4699', {'kind': 'refused', 'entity': 'ScheduleDocument',
                  'column': 'buildVersionUtc'}),
)


def path(rel):
    return os.path.join(ROOT, *rel.split('/'))


def load(rel):
    return json.load(io.open(path(rel), encoding='utf-8'))


def schema_version(ledger):
    """The format version: the version of the last element of the ledger, or None (CR-905)."""
    changes = ledger.get('changes') if isinstance(ledger, dict) else None
    versions = [c.get(VERSION_KEY) for c in changes or [] if isinstance(c, dict)]
    return versions[-1] if versions else None


def version_order(version):
    """The order of a ledger version: every instant (before 1.0.0) before every semver.

    A value of neither form sorts last, after its contract has already reported it.
    """
    text = version if isinstance(version, str) else ''
    if INSTANT_SHAPE.fullmatch(text):
        return (0, text)
    if VERSION_SHAPE.fullmatch(text):
        return (1, tuple(int(part) for part in text.split('.')))
    return (2, text)


def startup_problems(text):
    lines = [line for line in text.split('\n') if line.startswith('SCHEMA_VERSION =')]
    if lines != [STARTUP_READS_LEDGER]:
        return ['%s: SCHEMA_VERSION must be the one line %r (the ledger is the one '
                'place of the version, CR-851), not %r'
                % (REL_STARTUP, STARTUP_READS_LEDGER, lines)]
    return []


def is_ruled(change, turn):
    """Whether element `turn` of the ledger is the one a ruling writes there.

    The words of `summary` are free (CR-960); the contract holds their form."""
    if turn >= len(RULED_BEFORE_DECLARATION) or not isinstance(change, dict):
        return False
    wanted = RULED_BEFORE_DECLARATION[turn][1]
    return dict((k, v) for k, v in change.items()
                if k not in (VERSION_KEY, 'summary')) == wanted


def t206(settings):
    for block in settings['blocks']:
        if block.get('id') == 'T-206':
            return dict((row['id'], row) for row in block['rows'])
    return {}


def address_of(row):
    spoken = ((row or {}).get('default') or {}).get('ja', '')
    span = re.match(r'^`([^`]+)`$', spoken.strip())
    return span.group(1) if span else None


def declared_of(row):
    cell = (row or {}).get('default') or {}
    if cell.get('lit') == 'null':
        return None
    return address_of(row) or cell.get('lit')


def columns_now(erd, settings):
    have = set()
    for entity in erd['entities']:
        for column in entity.get('columns', []):   # CR-851: a type may hold none
            have.add((entity['name'], column['name']))
    for block in settings['blocks']:
        if block.get('id') in ('T-202', 'T-203'):
            for row in block['rows']:
                key = (row.get('key') or '').strip('`').split('.')[0]
                if key:
                    have.add((PRESENTATION, key))
    return have


def version_problems(version):
    if version is None:
        return ['%s: no element, so the format version has no source (JDG-3765)'
                % REL_LEDGER]
    if not VERSION_SHAPE.fullmatch(version):
        return ['%s: the format version %r is not a semver MAJOR.MINOR.PATCH (IMPS-1012)'
                % (REL_LEDGER, version)]
    return []


def ledger_problems(ledger, contract, version, declared, have):
    problems = []
    try:
        import jsonschema  # noqa: PLC0415
        for error in jsonschema.Draft202012Validator(contract).iter_errors(ledger):
            problems.append('%s: %s at /%s' % (
                REL_LEDGER, error.message, '/'.join(str(p) for p in error.path)))
    except ImportError:
        problems.append('jsonschema is not installed, so %s went unchecked' % REL_LEDGER)
    changes = ledger.get('changes') if isinstance(ledger, dict) else None
    if not isinstance(changes, list):
        return problems + ['%s: no "changes" array' % REL_LEDGER]
    versions = [c.get(VERSION_KEY, '') for c in changes if isinstance(c, dict)]
    if versions != sorted(versions, key=version_order):
        problems.append('%s: elements are not in ascending version order' % REL_LEDGER)
    if version and any(version_order(v) > version_order(version) for v in versions):
        problems.append('%s: an element is newer than SCHEMA_VERSION %s' % (REL_LEDGER, version))
    ruled = [turn for turn, change in enumerate(changes) if is_ruled(change, turn)]
    if declared is None:
        if len(ruled) != len(changes) or len(changes) != len(RULED_BEFORE_DECLARATION):
            problems.append('%s: while S-541 is null the ledger holds exactly the '
                            'element(s) a ruling writes before the declaration (%s), '
                            'and it holds %d element(s), %d of them ruled (JDG-3262, '
                            'JDG-3765; FR-073)'
                            % (REL_LEDGER, ', '.join(j for j, _ in RULED_BEFORE_DECLARATION),
                               len(changes), len(ruled)))
        return problems + column_problems(changes, have)
    if not VERSION_SHAPE.fullmatch(declared):
        problems.append('S-541 %r is not a semver MAJOR.MINOR.PATCH (IMPS-1012)' % declared)
    if any(version_order(c.get(VERSION_KEY, '')) <= version_order(declared)
           for turn, c in enumerate(changes) if isinstance(c, dict) and turn not in ruled):
        problems.append('%s: an element is not newer than S-541 %s' % (REL_LEDGER, declared))
    if version and version_order(version) > version_order(declared) and version not in versions:
        problems.append('%s: SCHEMA_VERSION %s is newer than S-541 %s but no element '
                        'carries it (FR-073)' % (REL_LEDGER, version, declared))
    return problems + column_problems(changes, have)


def column_problems(changes, have):
    problems = []
    for change in changes:
        if not isinstance(change, dict):
            continue
        entity, column, kind = change.get('entity'), change.get('column'), change.get('kind')
        if kind in ('removed', 'renamed') and (entity, column) in have:
            problems.append('%s: %s %s.%s is still a column' % (REL_LEDGER, kind, entity, column))
        if kind == 'added' and (entity, column) not in have:
            problems.append('%s: added %s.%s is no column' % (REL_LEDGER, entity, column))
        if kind == 'renamed' and (entity, change.get('to')) not in have:
            problems.append('%s: renamed to %s.%s, which is no column'
                            % (REL_LEDGER, entity, change.get('to')))
    return problems


def address_problems(address, download, schema_id, pages_text, exists):
    if not address:
        return ['S-540 holds no address in a whole-cell code span']
    if not download or '/' not in download.rstrip('/'):
        return ['S-350 holds no address to take the site root from']
    site = download.rstrip('/').rsplit('/', 1)[0] + '/'
    problems = []
    if not exists('docs/' + download.rstrip('/')[len(site):] + '/index.html'):
        problems.append('S-350 %s is not served from docs/ -- the site root %s is '
                        'not where docs/ lands' % (download, site))
    if not address.startswith(site):
        problems.append('S-540 %s is not on the published site %s' % (address, site))
    elif 'docs/' + address[len(site):] != REL_SCHEMA:
        problems.append('S-540 %s serves docs/%s, not the generated schema %s'
                        % (address, address[len(site):], REL_SCHEMA))
    if PAGES_COPY not in pages_text:
        problems.append('%s no longer copies docs/ whole (%r), so S-540 would 404'
                        % (REL_PAGES, PAGES_COPY))
    if schema_id != address:
        problems.append('%s: $id %r is not S-540 %r -- run npm run gen'
                        % (REL_SCHEMA, schema_id, address))
    return problems


def measure():
    settings = load(REL_SETTINGS)
    rows = t206(settings)
    ledger = load(REL_LEDGER)
    version = schema_version(ledger)
    problems = version_problems(version)
    problems += startup_problems(io.open(path(REL_STARTUP), encoding='utf-8').read())
    problems += ledger_problems(ledger, load(REL_CONTRACT), version,
                                declared_of(rows.get('S-541')),
                                columns_now(load(REL_ERD), settings))
    problems += address_problems(address_of(rows.get('S-540')),
                                 address_of(rows.get('S-350')),
                                 load(REL_SCHEMA).get('$id'),
                                 io.open(path(REL_PAGES), encoding='utf-8').read(),
                                 lambda rel: os.path.exists(path(rel)))
    return problems


def self_test():
    contract = load(REL_CONTRACT)
    have = {('Task', 'name'), ('Task', 'title')}
    site = 'https://example.test/app/'
    exists = lambda rel: rel in ('docs/download/index.html',)
    pages = 'run: ' + PAGES_COPY
    clean_id = site + REL_SCHEMA[len('docs/'):]
    cr851 = dict(RULED_BEFORE_DECLARATION[0][1], grsJsonVersion='2026-11-25T00:00:00Z')
    beta = [dict(RULED_BEFORE_DECLARATION[turn][1], grsJsonVersion='1.0.0') for turn in (1, 2)]
    ruled = [cr851] + beta
    raw = lambda changes: {'$schema': 'x', '$comment': ['x'], 'changes': changes}
    # Every fixture row carries a summary, so a case is red for its own reason only.
    ledger = lambda changes: raw([dict({'summary': 'Removed Task.gone.'}, **c) for c in changes])
    row = {'grsJsonVersion': '1.1.0', 'kind': 'renamed', 'entity': 'Task', 'column': 'label', 'to': 'title'}
    cases = [
        ('a version as an instant', version_problems('2026-10-08T03:13:21Z'), True),
        ('a version without a patch', version_problems('1.0'), True),
        ('a version with a leading zero', version_problems('01.0.0'), True),
        ('a version with a pre-release', version_problems('1.0.0-beta'), True),
        ('a version with a trailing newline', version_problems('1.0.0\n'), True),
        ('a clean version', version_problems('1.0.0'), False),
        ('the newest version is the last element, not the greatest text',
         schema_version(ledger(ruled)) != '1.0.0', False),
        ('a row before declaration', ledger_problems(
            ledger([{'grsJsonVersion': '1.0.0', 'kind': 'removed',
                     'entity': 'Task', 'column': 'gone'}]),
            contract, '1.0.0', None, have), True),
        ('the ruled rows before declaration', ledger_problems(
            ledger(ruled), contract, '1.0.0', None, have), False),
        ('the CR-851 row alone before declaration', ledger_problems(
            ledger([cr851]), contract, cr851['grsJsonVersion'], None, have), True),
        ('a semver row before the instant row', ledger_problems(
            ledger(beta + [cr851]), contract, cr851['grsJsonVersion'], None, have), True),
        ('a fourth row beside the ruled ones before declaration', ledger_problems(
            ledger(ruled + [{'grsJsonVersion': '1.1.0', 'kind': 'removed',
                             'entity': 'Task', 'column': 'gone'}]),
            contract, '1.1.0', None, have), True),
        ('the ruled rows and a later row after declaration', ledger_problems(
            ledger(ruled + [{'grsJsonVersion': '1.1.0', 'kind': 'renamed',
                             'entity': 'Task', 'column': 'label', 'to': 'title'}]),
            contract, '1.1.0', '1.0.0', have), False),
        ('1.10.0 after 1.9.0 is in order', ledger_problems(
            ledger([{'grsJsonVersion': '1.9.0', 'kind': 'renamed',
                     'entity': 'Task', 'column': 'label', 'to': 'title'},
                    {'grsJsonVersion': '1.10.0', 'kind': 'renamed',
                     'entity': 'Task', 'column': 'label', 'to': 'title'}]),
            contract, '1.10.0', '1.0.0', have), False),
        ('1.9.0 after 1.10.0 is out of order', ledger_problems(
            ledger([{'grsJsonVersion': '1.10.0', 'kind': 'renamed',
                     'entity': 'Task', 'column': 'label', 'to': 'title'},
                    {'grsJsonVersion': '1.9.0', 'kind': 'renamed',
                     'entity': 'Task', 'column': 'label', 'to': 'title'}]),
            contract, '1.9.0', '1.0.0', have), True),
        ('a startup generator with a literal version', startup_problems(
            "SCHEMA_VERSION = '1.0.0'\n"), True),
        ('a startup generator that reads the ledger', startup_problems(
            STARTUP_READS_LEDGER + '\n'), False),
        ('an empty ledger has no version', version_problems(
            schema_version({'changes': []})), True),
        ('no row for a version after declaration', ledger_problems(
            ledger([]), contract, '1.1.0', '1.0.0', have), True),
        ('a removed column still present', ledger_problems(
            ledger([{'grsJsonVersion': '1.1.0', 'kind': 'removed',
                     'entity': 'Task', 'column': 'name'}]),
            contract, '1.1.0', '1.0.0', have), True),
        ('a renamed row without to', ledger_problems(
            ledger([{'grsJsonVersion': '1.1.0', 'kind': 'renamed',
                     'entity': 'Task', 'column': 'label'}]),
            contract, '1.1.0', '1.0.0', have), True),
        ('a row keyed version instead of grsJsonVersion', ledger_problems(
            ledger([{'version': '1.1.0', 'kind': 'renamed',
                     'entity': 'Task', 'column': 'label', 'to': 'title'}]),
            contract, '1.1.0', '1.0.0', have), True),
        ('a clean declared ledger', ledger_problems(
            ledger([{'grsJsonVersion': '1.1.0', 'kind': 'renamed',
                     'entity': 'Task', 'column': 'label', 'to': 'title'}]),
            contract, '1.1.0', '1.0.0', have), False),
        ('a row without a summary (CR-960)', ledger_problems(
            raw([row]), contract, '1.1.0', '1.0.0', have), True),
        ('a summary that names a specification ID (CR-960)', ledger_problems(
            ledger([dict(row, summary='Renamed Task.label to title, IMPS-2121.')]),
            contract, '1.1.0', '1.0.0', have), True),
        ('an empty ledger before declaration (JDG-3765 writes one row)', ledger_problems(
            ledger([]), contract, '1.0.0', None, have), True),
        ('an address outside docs/ (DFC-2230)', address_problems(
            'https://github.com/owner/app/docs/spec/_source/grs-document.schema.json',
            site + 'download', clean_id, pages, exists), True),
        ('an address to another file', address_problems(
            site + 'spec/_source/erd.json', site + 'download', clean_id, pages, exists), True),
        ('a workflow that stopped copying docs/', address_problems(
            clean_id, site + 'download', clean_id, 'run: true', exists), True),
        ('a clean address', address_problems(
            clean_id, site + 'download', clean_id, pages, exists), False),
    ]
    wrong = 0
    for name, got, should_fail in cases:
        if bool(got) != should_fail:
            wrong += 1
            sys.stdout.write('  self-test: %s -> %r\n' % (name, got))
    if wrong:
        sys.stdout.write('FAIL     self-test: %d of %d case(s) answered wrongly\n'
                         % (wrong, len(cases)))
        return 1
    sys.stdout.write('OK       self-test: %d cases answered as expected\n' % len(cases))
    return 0


def main():
    if '--self-test' in sys.argv:
        return self_test()
    problems = measure()
    for p in problems:
        sys.stdout.write('  %s\n' % p)
    if problems:
        sys.stdout.write('FAIL     %d problem(s) in the GRS JSON version, ledger or '
                         'address\n' % len(problems))
        return 1
    sys.stdout.write('OK       the format version is a semver version, the change ledger '
                     'obeys S-541, and S-540 is the published schema\n')
    return 0


if __name__ == '__main__':
    sys.exit(main())
