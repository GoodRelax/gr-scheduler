# -*- coding: utf-8 -*-
"""Build the `GRS JSON` schema from the two manuscripts Chapter 6.2 names.

  the root, the schedule data     docs/spec/_source/erd.json
  and the shared types            (every entity, its columns, and the value
                                  schema of every column)
  documentSettings and the        docs/spec/_source/settings.json
  table shapes                    (its `documentSettings` section names the
                                  stored rows in order; table T-372 holds the
                                  shapes)

Output: docs/spec/_source/grs-document.schema.json -- a generated artifact.
It sits beside the manuscripts because it belongs to no language: the ja/en
split divides _assets/, and this schema is the ONE format contract of
FR-024, read by machines and exchange partners rather than looked up by a
person (CR-175).
Never edit it by hand; run this instead.

  python erd_json_to_schema.py            write the schema
  python erd_json_to_schema.py --check    fail if the file on disk has drifted
  python erd_json_to_schema.py --report   print what the manuscripts hold

CR-851 (the beta shape): the manuscripts hold the value schema of a key as
plain JSON Schema (`schema`), whether the key is required (`required`), and the
nested objects as nested `columns`, so this generator interprets no private
type language any more. What it still adds, and why:
  - a key's `description` is its `schemaNote.en` (CR-642: a summary and the
    reason only, no specification ID). A `{{S-n}}` token names a settings row
    and is printed from it (CR-644), in a description or in a schema string, and
    `{{grsJsonVersion}}` is the version of the last ledger element (CR-960);
  - `required` lists are collected from the columns that say `required: true`,
    in column order; the property order IS the manuscript's order (JDG-3423);
  - `"enumFrom": {"table": "T-376", "only": "standard" | "daylight"}` becomes
    the `enum` of the UTC offsets that table lists (CR-751 / CR-755: the time
    zones come from table T-376 through its one reader, never retyped). The
    table spells a key `UTC+09:00` or `UTC+09:00 DST`; GRS JSON writes the
    offset alone, `+09:00` (JDG-3644);
  - a documentSettings key takes its `default` from its row's default cell,
    and its `minimum` / `maximum` from the row's bound cells when those are
    numbers or name only constants. ⛔ Both are READ, never retyped: when the
    row's `schema` states the same keyword too, the two must agree or the
    build stops, so the table and the schema cannot hold two answers;
  - every `$ref` must resolve, or the build stops.
Run with PYTHONIOENCODING=utf-8.
"""
import collections
import copy
import io
import json
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
# tools/generate_entity_types.py owns the one reading of settings.json's
# defaults, bound fields and value rows; it is imported, not copied (CR-642).
sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(HERE))),
                                'tools'))
import generate_entity_types as settings_reader  # noqa: E402
# CR-751, CR-755: the time zone keys an enum may take come from table T-376
# through the one reading of that table, never retyped.
import generate_time_zone_roster  # noqa: E402

ERD = os.path.join(HERE, 'erd.json')
SETTINGS = os.path.join(HERE, 'settings.json')
OUT = os.path.join(HERE, 'grs-document.schema.json')
OD = collections.OrderedDict

# CR-699 (DFC-2230): the address of the latest schema is S-540 of table T-206,
# read through the one reader of not-stored strings -- never typed here. The
# same value is the first key, "$schema", of every document GRS writes (DR-4).
SCHEMA_ID = settings_reader.not_stored_string('S-540')
# ⭐ The change ledger's one source (Chapter 6.2), printed as the root
# annotation x-grsChanges (FR-073, check 76).
CHANGES = os.path.join(HERE, 'grs-json-changes.json')
CHANGES_KEY = 'x-grsChanges'

# The provenance banner check 21 reads near the top of the file. It is a
# `$comment`, not the description, because it speaks to whoever maintains the
# schema and not to the writer of a document.
PROVENANCE = (
    'Generated from docs/spec/_source/erd.json, settings.json and '
    'grs-json-changes.json by erd_json_to_schema.py (npm run gen). Never edit '
    'by hand.')

# CR-699, CR-960 (BGQA154): what a reader holding only the schema needs, and no
# more -- an AI reads the banner into its context. No specification ID.
LEDGER_NOTE = (
    'x-grsChanges lists the keys that each version added, removed, renamed or '
    'replaced, oldest first. To open a document of an older major version, '
    'convert the document first on the GRS JSON Version Converter page: ' + settings_reader.not_stored_string('S-638'))

say = lambda m: sys.stdout.write(m + '\n')


def load(path):
    return json.load(io.open(path, encoding='utf-8'), object_pairs_hook=OD)


# Spec: IMPS-1387
def change_ledger():
    """The ledger's elements, read from its one manuscript (CR-699)."""
    changes = load(CHANGES).get('changes')
    if not isinstance(changes, list):
        raise SystemExit('%s holds no "changes" array' % CHANGES)
    return changes


# Spec: IMPS-1387
def published_changes():
    """One row per version, oldest first: the summaries of its elements, joined."""
    rows = OD()
    for one in change_ledger():
        rows.setdefault(one['grsJsonVersion'], []).append(one['summary'])
    return [OD([('grsJsonVersion', version), ('description', ' '.join(said))])
            for version, said in rows.items()]


# ------------------------------------------------------------- settings rows

TOKEN = re.compile(r'\{\{(S-[0-9]+[a-z]?)\}\}')
# CR-960: the newest version of the format, the last element of the ledger. An
# example typed by hand went stale and named a version GRS refuses.
VERSION_TOKEN = '{{grsJsonVersion}}'


def row_value_text(row_id, where):
    """The value one settings row states, as the text a token prints.

    Table T-209 (the calendar a document starts from) is read through
    default_calendar_value (CR-644), table T-206 (the not-stored strings, such
    as the schema's address S-540) through not_stored_string (CR-699).
    """
    doc = load(SETTINGS)
    for block in doc['blocks']:
        if block['kind'] != 'table':
            continue
        if any(r.get('id') == row_id for r in block['rows']):
            if block['id'] == 'T-209':
                return str(settings_reader.default_calendar_value(row_id))
            if block['id'] == 'T-206':
                return settings_reader.not_stored_string(row_id)
            raise SystemExit('%s names %s, but only rows of tables T-209 and T-206 '
                             'print into the schema' % (where, row_id))
    raise SystemExit('%s names %s, which settings.json does not hold' % (where, row_id))


def printed(text, where):
    out = TOKEN.sub(lambda m: row_value_text(m.group(1), where), text)
    if VERSION_TOKEN in out:
        out = out.replace(VERSION_TOKEN, change_ledger()[-1]['grsJsonVersion'])
    if '{{' in out or '}}' in out:
        raise SystemExit('%s holds a {{...}} token that names no settings row' % where)
    return out


# Spec: IMPS-1377
def offsets(only, where):
    """The UTC offsets table T-376 lists, as GRS JSON spells them (JDG-3644)."""
    keep = {'standard': lambda r: not r['isDaylight'],
            'daylight': lambda r: r['isDaylight']}.get(only)
    if keep is None:
        raise SystemExit('%s: enumFrom.only must be standard or daylight' % where)
    out = []
    for row in generate_time_zone_roster.build():
        if keep(row):
            spelled = re.match(r'^UTC([+-]\d{2}:\d{2})( DST)?$', row['key'])
            if not spelled:
                raise SystemExit('%s: table T-376 key %r is not UTC+hh:mm'
                                 % (where, row['key']))
            out.append(spelled.group(1))
    return out


def value_schema(node, where):
    """A manuscript schema fragment with its tokens and enumFrom resolved."""
    if isinstance(node, str):
        return printed(node, where)
    if isinstance(node, list):
        return [value_schema(x, where) for x in node]
    if not isinstance(node, dict):
        return node
    out = OD()
    for key, value in node.items():
        if key == 'enumFrom':
            if value.get('table') != 'T-376':
                raise SystemExit('%s: enumFrom reads only table T-376' % where)
            out['enum'] = offsets(value.get('only'), where)
            continue
        out[key] = value_schema(value, where)
    return out


def described(description, body, where):
    """`body` with its description first, printed from its manuscript text."""
    if description is None:
        return body
    out = OD([('description', printed(description, where))])
    out.update((k, v) for k, v in body.items() if k != 'description')
    return out


# Spec: IMPS-1368
def note_of(item):
    if 'schemaNote' not in item:
        return None
    note = item['schemaNote']
    # Why: fileRule speaks of a whole file, so generate_document_commands.py leaves it out of the commands (CR-974).
    return ' '.join(note[key] for key in ('en', 'fileRule') if key in note)


def prose_en(description):
    en = description.get('en') if isinstance(description, dict) else None
    if isinstance(en, list):
        return '\n'.join(en)
    return en


# ------------------------------------------------------------- erd entities


# Spec: IMPS-2435, IMPS-2436
# The two places that hold a document. The GRS JSON file is the one this unit
# writes; MEMORY is the shape GRS and the commands hold, which the generators of
# tools/ read through build(MEMORY).
FILE = 'file'
MEMORY = 'memory'


def is_held(item, place):
    """Whether `place` holds the key, entity or shape (its onlyIn mark)."""
    return item.get('onlyIn', place) == place


class Builder(object):
    def __init__(self, erd, settings, place):
        self.erd = erd
        self.settings = settings
        self.place = place
        self.by_name = OD((e['name'], e) for e in erd['entities'])

    def entity_node(self, entity):
        where = entity['name']
        body = value_schema(entity.get('schema', OD()), where)
        if entity.get('root'):
            body = OD((k, v) for k, v in body.items() if k != 'title')
        if 'columns' not in entity:
            return described(prose_en(entity['description']), body, where)
        return self.object_node(body, entity['columns'], where,
                                prose_en(entity['description']) if not entity.get('root')
                                else None)

    def object_node(self, body, columns, where, description=None):
        """An object: its own keywords, then the columns as its properties."""
        columns = [c for c in columns if is_held(c, self.place)]
        out = OD()
        if 'title' in body:
            out['title'] = body['title']
        if 'type' in body:
            out['type'] = body['type']
        if description is not None:
            out['description'] = printed(description, where)
        props = OD()
        for column in columns:
            props[column['name']] = self.column_node(column, '%s.%s' % (where, column['name']))
        out['properties'] = props
        required = [c['name'] for c in columns if c.get('required')]
        if required:
            out['required'] = required
        for key, value in body.items():
            if key not in out:
                out[key] = value
        return out

    def column_node(self, column, where):
        if column.get('settings'):
            return document_settings(self.settings, where, self.place)
        if 'settingsRow' in column:
            # The rows are marked memory, because the file writes them here and not
            # in documentSettings; so they are read from the shape GRS holds.
            rows = settings_rows(self.settings)
            held = document_settings(self.settings, where, MEMORY)['properties']
            return held[row_key(rows[column['settingsRow']])]
        if column.get('object'):
            target = self.by_name.get(column['object'])
            if target is None or not target.get('inline'):
                raise SystemExit('%s inlines %r, which is no inline entity'
                                 % (where, column['object']))
            return described(note_of(column), self.entity_node(target), where)
        body = value_schema(column['schema'], where)
        if 'columns' in column:
            if body.get('type') == 'array':
                items = self.object_node(body.get('items', OD()), column['columns'],
                                         where + '[]')
                body = OD(body)
                body['items'] = items
            else:
                body = self.object_node(body, column['columns'], where)
        return described(note_of(column), body, where)


# ---------------------------------------------------------- documentSettings


def settings_rows(settings):
    rows = OD()
    for block in settings['blocks']:
        if block['kind'] == 'table':
            for row in block['rows']:
                rows[row['id']] = row
    return rows


def row_key(row):
    named = row.get('key', row.get('name'))
    if not isinstance(named, str):
        raise SystemExit('settings row %s names no key' % row['id'])
    return named.strip('`').split('`')[0].strip()


def cell_number(cell):
    if isinstance(cell, dict) and 'num' in cell:
        number = float(cell['num'])
        return int(number) if number.is_integer() else number
    return None


def default_value(cell):
    """The machine default one row states, or None when it states none.

    `null` and `[]` state that the key is left out, not a value to write
    (the beta shape omits a key with no value), so they give no default.
    """
    if not isinstance(cell, dict):
        return None
    if 'num' in cell:
        return cell_number(cell)
    if 'lit' in cell:
        lit = cell['lit']
        if cell.get('quote') or (lit[:1] == "'" and lit[-1:] == "'"):
            return lit.strip("'")
        value = json.loads(lit)
        return None if value is None or value == [] else value
    return None


def constants(stored):
    """Every settings value a bound may name: a number the document does not store."""
    direct = {}
    for key, said in settings_reader.settings_manuscript().items():
        if key in stored:
            continue
        number = cell_number(said['default'])
        if number is not None:
            direct[key] = float(number)
    return direct


# Spec: IMPS-1378
def constant_bound(cell, direct):
    """A bound field that names only constants, worked out; else None."""
    if not isinstance(cell, str):
        return None
    named = re.findall(r'`([^`]+)`', cell)
    if not named or any(one not in direct for one in named):
        return None
    pieces = settings_reader.bound_pieces(cell)
    expression = (settings_reader.bound_expression(pieces)
                  if pieces is not None else None)
    if expression is None:
        return None
    stack = []
    for kind, held in expression:
        if kind == 'key':
            stack.append(direct[held])
        elif kind == 'num':
            stack.append(float(held))
        else:
            right, left = stack.pop(), stack.pop()
            stack.append({'+': left + right, '-': left - right,
                          '*': left * right, '/': left / right}[held])
    number = round(stack[0], 9)
    return int(number) if number.is_integer() else number


def agree(node, keyword, value, where):
    """Put `value` under `keyword`, or stop when the row's schema says otherwise."""
    if value is None:
        return
    if keyword in node and node[keyword] != value:
        raise SystemExit('%s: the row says %s %r but its schema says %r'
                         % (where, keyword, value, node[keyword]))
    node[keyword] = value


# Spec: IMPS-1376
def document_settings(settings, where, place=FILE):
    """The documentSettings object: the rows settings.json lists, in its order."""
    section = settings.get('documentSettings')
    if not isinstance(section, dict) or 'keys' not in section:
        raise SystemExit('settings.json holds no documentSettings section')
    rows = settings_rows(settings)
    listed = section['keys']
    missing = [r for r in listed if r not in rows]
    if missing or len(set(listed)) != len(listed):
        raise SystemExit('documentSettings lists rows settings.json does not hold, '
                         'or one twice: %s' % ', '.join(missing))
    listed = [r for r in listed if is_held(rows[r], place)]
    keys = OD((row_id, row_key(rows[row_id])) for row_id in listed)
    stored = set(k.split('.')[0] for k in keys.values())
    direct = constants(stored | set(keys.values()))

    root = OD()
    root['title'] = section['title']
    root['type'] = 'object'
    root['description'] = prose_en(section['description'])
    root['properties'] = OD()
    root['additionalProperties'] = False
    nodes = {'': root}
    for row_id, key in keys.items():
        row = rows[row_id]
        here = '%s %s' % (row_id, key)
        if 'schema' not in row:
            raise SystemExit('%s is listed in documentSettings but carries no schema' % here)
        parent_key, _dot, name = key.rpartition('.')
        parent = nodes.get(parent_key)
        if parent is None:
            raise SystemExit('%s: its parent key %r is not listed before it'
                             % (here, parent_key))
        body = value_schema(row['schema'], here)
        agree(body, 'default', default_value(row.get('default')), here)
        # A bound on an array counts its items.
        counted = body.get('type') == 'array'
        for edge, keyword in (('min', 'minItems' if counted else 'minimum'),
                              ('max', 'maxItems' if counted else 'maximum')):
            cell = row.get(edge)
            agree(body, keyword, cell_number(cell) if isinstance(cell, dict)
                  else constant_bound(cell, direct), here)
        node = described(note_of(row), body, here)
        if node.get('type') == 'object' and 'properties' not in node:
            # A key whose own rows follow: its properties are filled by them.
            shaped = OD()
            for k in ('type', 'description'):
                if k in node:
                    shaped[k] = node[k]
            shaped['properties'] = OD()
            shaped.update((k, v) for k, v in node.items() if k not in shaped)
            node = shaped
            nodes[key] = node
        parent.setdefault('properties', OD())[name] = node
        if row.get('required'):
            parent.setdefault('required', []).append(name)
    for key, node in nodes.items():
        if key and not node['properties']:
            raise SystemExit('documentSettings key %s is an object but no row fills it' % key)
    return root


# Spec: IMPS-1363
def shape_defs(settings, taken, place=FILE):
    """CR-723: one $defs entry per shape of settings.json's shape tables."""
    defs = OD()
    for block in settings['blocks']:
        if block['kind'] != 'shape':
            continue
        own = block.get('shapes', {})
        grouped = OD()
        for field in block['fields']:
            grouped.setdefault(field['shape'].strip('`'), []).append(field)
        for shape, fields in grouped.items():
            if not is_held(own.get(shape, {}), place):
                continue
            if shape in taken:
                raise SystemExit('%s %s: the shape name is already a definition'
                                 % (block['id'], shape))
            body = value_schema(own.get(shape, {}).get('schema', OD([('type', 'object')])),
                                shape)
            props = OD()
            for field in fields:
                name = field['name'].strip('`')
                here = '%s %s.%s' % (block['id'], shape, name)
                props[name] = described(note_of(field), value_schema(field['schema'], here),
                                        here)
            node = OD()
            node['type'] = body.get('type', 'object')
            node['properties'] = props
            required = [f['name'].strip('`') for f in fields if f.get('required')]
            if required:
                node['required'] = required
            node.update((k, v) for k, v in body.items() if k not in node)
            defs[shape] = node
    return defs


# ---------------------------------------------------------------------- build


def check_refs(schema):
    found = []

    def resolves(ref):
        node = schema
        for tok in ref[2:].split('/'):
            if not isinstance(node, dict) or tok not in node:
                return False
            node = node[tok]
        return True

    def walk(node, path):
        if isinstance(node, dict):
            ref = node.get('$ref')
            if isinstance(ref, str) and not (ref.startswith('#/') and resolves(ref)):
                found.append('%s: $ref %s does not resolve' % (path, ref))
            for k, v in node.items():
                walk(v, path + '/' + k)
        elif isinstance(node, list):
            for i, v in enumerate(node):
                walk(v, '%s/%d' % (path, i))
    walk(schema, '')
    return found


# Spec: IMPS-1383, IMPS-1385, IMPS-1393, IMPS-1367, IMPS-1375, IMPS-1381, IMPS-1344, IMPS-1345
def build(place=FILE):
    erd = load(ERD)
    settings = load(SETTINGS)
    builder = Builder(erd, settings, place)

    roots = [e for e in erd['entities'] if e.get('root')]
    if len(roots) != 1:
        raise SystemExit('erd.json must hold exactly one root entity, not %d' % len(roots))
    root = roots[0]

    defs = OD()
    for entity in erd['entities']:
        if entity.get('root') or entity.get('inline') or not is_held(entity, place):
            continue
        defs[entity['name']] = builder.entity_node(entity)
    defs.update(shape_defs(settings, set(defs), place))

    top = builder.entity_node(root)
    schema = OD()
    schema['$schema'] = 'https://json-schema.org/draft/2020-12/schema'
    schema['$id'] = SCHEMA_ID
    schema['$comment'] = ' '.join([PROVENANCE, LEDGER_NOTE])
    schema['title'] = root['schema']['title']
    schema['description'] = printed(prose_en(root['description']), root['name'])
    schema[CHANGES_KEY] = published_changes()
    for key, value in top.items():
        schema[key] = value
    schema['$defs'] = defs

    problems = check_refs(schema)
    return schema, problems


def render(schema):
    return json.dumps(schema, ensure_ascii=False, indent=1) + '\n'


# Spec: IMPS-1391
def main():
    schema, problems = build()
    text = render(schema)
    if problems:
        for x in problems:
            say('PROBLEM  %s' % x)
        return 2

    if '--report' in sys.argv:
        say('root keys          : %d' % len(schema['properties']))
        say('settings keys      : %d'
            % len(schema['properties']['documentSettings']['properties']))
        say('definitions        : %d' % len(schema['$defs']))
        return 0

    if '--check' in sys.argv:
        if not os.path.exists(OUT):
            say('MISSING  %s -- run erd_json_to_schema.py' % os.path.basename(OUT))
            return 1
        on_disk = io.open(OUT, encoding='utf-8', newline='').read()
        if on_disk != text:
            say('DRIFTED  %s no longer matches its sources -- rerun '
                'erd_json_to_schema.py' % os.path.basename(OUT))
            return 1
        say('OK       %s matches erd.json and settings.json'
            % os.path.basename(OUT))
        return 0

    io.open(OUT, 'w', encoding='utf-8', newline='').write(text)
    say('wrote %s  (%d chars)' % (OUT, len(text)))
    say('root keys %d  settings keys %d  definitions %d'
        % (len(schema['properties']),
           len(schema['properties']['documentSettings']['properties']),
           len(schema['$defs'])))
    return 0


if __name__ == '__main__':
    sys.exit(main())
