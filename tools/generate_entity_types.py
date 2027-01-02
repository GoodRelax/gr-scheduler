# -*- coding: utf-8 -*-
"""Write the TypeScript types of the schedule group from erd.json.

The columns of the document already exist in machine-readable form -- the
"schema" key (plain JSON Schema) and the "required" flag of each column, which
check 17 turns into the `GRS JSON` schema. Writing them a second time by hand
would be one chance per column to drift from it, so they are generated into the
units that Chapter 5.3 says own them (CR-851: the beta shape, one printer):

  src/entity/document-model/schedule/schedule-entities.ts  the schedule data, its
                                                           row entities and the
                                                           shared types (DR-2)
  src/entity/document-model/document-stamp/…               the stamp and the log
  src/entity/document-model/document/document.ts          the root (DR-1)
  src/entity/document-model/document-settings/…            the presentation group

The presentation group is read from grs-document.schema.json rather than from
tbl-settings.md a second time: check 17 already keeps that artifact in step
with both of its sources, so deriving from it means one parser, not two.

Chapter 6.2 does not require this (CR-147 dropped the MUST for .ts types); it
only leaves it open. This is the project taking the offer.

Only the region between the two markers is written. Everything a person writes
outside it is left alone, exactly as tools/generate_unit_tree.py does.

  python tools/generate_entity_types.py            write the regions
  python tools/generate_entity_types.py --check    fail if a region has drifted

Run with PYTHONIOENCODING=utf-8.
"""
import collections
import copy
import io
import itertools
import json
import os
import re
import sys
import textwrap

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
ERD = os.path.join(ROOT, 'docs', 'spec', '_source', 'erd.json')
SCHEMA = os.path.join(ROOT, 'docs', 'spec', '_source', 'grs-document.schema.json')
SETTINGS = os.path.join(ROOT, 'docs', 'spec', '_source', 'settings.json')
GLOSSARY = os.path.join(ROOT, 'docs', 'spec', '_source', 'glossary.json')
MODEL = os.path.join(ROOT, 'src', 'entity', 'document-model')
LAYOUT = os.path.join(ROOT, 'src', 'entity', 'layout-engine')
# ⚠️ Not every generated region lands in Entity. Table T-206 holds values whose
# consumer is an Adapter unit, and the constant goes where its consumer is --
# see the note on NOT_STORED_TARGETS.
ADAPTER = os.path.join(ROOT, 'src', 'adapter')
USECASE = os.path.join(ROOT, 'src', 'use-case')
# ⚠️ AND ONE LANDS IN FRAMEWORK. S-138 is the box a glyph of figure F-019 is
# drawn in, and the only unit that draws one is DomScreenSurface -- the same
# rule as above, followed one layer further out. ⛔ No import crosses for it:
# the constant STANDS in its consumer, so table T-064 gains no member and no new
# name crosses a component folder.
FRAMEWORK = os.path.join(ROOT, 'src', 'framework')

# ⚠️ The marker carries NO path. It used to read "<generated from
# docs/spec/_assets/source/erd.json …>", and when CR-175 moved the manuscript
# the marker stopped matching the one already in the file -- so region() took
# the "no region yet" branch and APPENDED a second copy of everything instead
# of replacing the first. Nothing failed; the files simply doubled. The path
# belongs in the body, which is rewritten every run, not in the marker that has
# to survive being edited.
OPEN = '// <generated -- do not edit by hand>'
CLOSE = '// </generated>'
# Any older marker, so a file written before CR-175 is migrated rather than
# silently appended to. Matching this while OPEN is absent is an error.
STALE = '// <generated from '

# The stamp, its editor and the change log are the document's own record, not
# part of the schedule group (table T-052 DR-4), so they belong to DocumentStamp.
# The beta manuscript names each entity by its TypeScript name (CR-851), so the
# old mapping from the collection name to the type name is gone.
STAMP_ENTITIES = ('DocumentStamp', 'Editor', 'ChangeLogEntry')

# The root of the document (DR-1) belongs to Document (CP-34); every other
# entity and shared type of erd.json belongs to Schedule (CP-1, DR-2).
ROOT_ENTITY = 'ScheduleDocument'

say = lambda m: sys.stdout.write(m + '\n')


# ---- JSON Schema to TypeScript (CR-851) ---------------------------------------
#
# The beta manuscript states the value of every column as plain JSON Schema (the
# `schema` key of erd.json, and of each settings row), so the four units are
# printed by ONE printer from JSON Schema. Absent means not written (JDG-3309):
# a key the schema does not require is an optional property, never `| null` --
# exactOptionalPropertyTypes in tsconfig.json holds the code to exactly that.
# A rule TypeScript cannot hold is left to the validator (grs-json-schema.ts),
# and the printer says so in the type rather than dropping it unseen.

DEFS_PREFIX = '#/$defs/'
TS_SCALAR = {'integer': 'number', 'number': 'number', 'string': 'string',
             'boolean': 'boolean'}
IDENTIFIER = re.compile(r'[A-Za-z_$][A-Za-z0-9_$]*\Z')
# Past this width a union is printed one member to a line.
TS_UNION_WIDTH = 96

# NOTE: the object rules the printer does not turn into a union, one reason each.
# Any other rule it cannot read stops the run, so no rule leaves the types in
# silence (the same safety generate_json_schema_validator.py keeps).
RULES_LEFT_TO_THE_VALIDATOR = {
    'ColumnFilter': {'progressStatus': 'ProgressStatus', 'diagnosisStatus': 'DiagnosisStatus'},
    'Task': 'the milestone rule reaches into grs.style; the type keeps '
            'taskShape and milestoneShape both optional',
    'TaskStyle': 'a file holds fill, stroke or both, which IV-9 of table T-220 '
                 'judges; the type keeps both optional',
}

# Keys the published schema requires of a file while the type keeps them optional
# (CR-974): the reading path leaves their absence to IV-7 and IV-20 of table T-220
# (IMPS-1317), so a document in memory can still lack them when those rows judge
# it. Each name must be a required column, or this generator stops.
REQUIRED_OF_A_FILE_ONLY = {'ScheduleData': ('calendars', 'taskGroups')}


def ts_key(key):
    return key if IDENTIFIER.match(key) else "'%s'" % key


def ts_value_literal(value):
    """A JSON value as a TypeScript literal type."""
    if isinstance(value, bool):
        return 'true' if value else 'false'
    if isinstance(value, str):
        return "'%s'" % value.replace('\\', '\\\\').replace("'", "\\'")
    if isinstance(value, (int, float)):
        return repr(value)
    raise SystemExit('generate_entity_types: %r is no literal type' % (value,))


def ts_union_of(parts, pad):
    """Members joined by `|`, on one line while it fits, else one to a line."""
    one = ' | '.join(parts)
    if '\n' not in one and len(pad) + len(one) <= TS_UNION_WIDTH:
        return one
    return ''.join('\n%s  | %s' % (pad, part) for part in parts)


def pointed_node(ref):
    """The node a local `$ref` points at, inside the generated schema."""
    if not ref.startswith(DEFS_PREFIX):
        raise SystemExit('generate_entity_types: %r is not a local $defs '
                         'pointer' % ref)
    node = shape_definitions()
    for step in ref[len(DEFS_PREFIX):].split('/'):
        if step not in node:
            raise SystemExit('generate_entity_types: %r points at nothing' % ref)
        node = node[step]
    return node


def ts_reference(ref, pad):
    """A `$ref`: the named type, or the type of the property it points into.

    A pointer into a required property of a named type reads as that type's
    member (`ColumnFilter['column']`), which says where the choices live; a
    pointer into an optional one would carry `undefined` along, so the target
    is printed instead (`ShapeStyle/properties/fill` is `Paint`).
    """
    pointed_node(ref)
    steps = ref[len(DEFS_PREFIX):].split('/')
    if len(steps) == 1:
        return steps[0]
    if len(steps) == 3 and steps[1] == 'properties':
        owner = shape_definitions()[steps[0]]
        if steps[2] in owner.get('required', ()):
            return "%s['%s']" % (steps[0], steps[2])
    return ts_of(pointed_node(ref), pad)


def ts_narrowed(node, pad):
    """allOf of one `$ref` and overlays that only narrow it: the referenced type.

    TaskGroupColor refuses black and each table window narrows its column
    names; TypeScript keeps the wider type and the validator judges the rest.
    """
    first, overlays = node['allOf'][0], node['allOf'][1:]
    if set(first) != {'$ref'} or any(set(one) - {'properties'} for one in overlays):
        raise SystemExit('generate_entity_types: an allOf that is not a '
                         'reference narrowed by properties: %s'
                         % json.dumps(node)[:160])
    return ts_reference(first['$ref'], pad)


def ts_array(items, pad):
    inner = ts_of(items, pad)
    if inner.startswith('\n'):
        return 'ReadonlyArray<%s\n%s>' % (inner, pad)
    if '\n' in inner or ' | ' in inner:
        return 'ReadonlyArray<%s>' % inner
    return 'readonly %s[]' % inner


def ts_of(node, pad):
    """The TypeScript type of one JSON Schema node.

    `pad` is the indent of the line the type starts on; a type that spans lines
    indents from it. A key that starts with `_` is this printer's own note.
    """
    if node is False:
        return 'never'
    if '_ts' in node:
        return node['_ts']
    if '$ref' in node:
        return ts_reference(node['$ref'], pad)
    if 'allOf' in node and 'properties' not in node:
        return ts_narrowed(node, pad)
    if 'anyOf' in node and 'properties' not in node:
        return ts_union_of([ts_of(one, pad + '  ') for one in node['anyOf']], pad)
    if 'const' in node:
        return ts_value_literal(node['const'])
    if 'enum' in node:
        return ts_union_of([ts_value_literal(one) for one in node['enum']], pad)
    kind = node.get('type')
    if kind == 'object':
        return ts_object(node, pad)
    if kind == 'array':
        return ts_array(node['items'], pad)
    if kind in TS_SCALAR:
        return TS_SCALAR[kind]
    raise SystemExit('generate_entity_types: no TypeScript for %s'
                     % json.dumps(node)[:160])


def ts_members(properties, required, pad, notes=()):
    """An object type: one member per property, its seat above it."""
    lines = ['{']
    for note in notes:
        lines.extend('%s  // %s' % (pad, piece)
                     for piece in textwrap.wrap(note, 96 - len(pad), subsequent_indent='  '))
    for name, child in properties.items():
        if child is False:
            continue
        if '_seat' in child:
            lines.append('%s  /** AT-%d */' % (pad, child['_seat']))
        text = ts_of(child, pad + '  ')
        lines.append('%s  readonly %s%s:%s%s'
                     % (pad, ts_key(name), '' if name in required else '?',
                        '' if text.startswith('\n') else ' ', text))
    lines.append(pad + '}')
    return '\n'.join(lines)


# @purity pure
def ts_object(node, pad):
    properties = node.get('properties')
    if properties is None:
        extra = node.get('additionalProperties')
        if not isinstance(extra, dict):
            raise SystemExit('generate_entity_types: an object with neither '
                             'properties nor a value shape: %s'
                             % json.dumps(node)[:160])
        return '{ readonly [key: string]: %s }' % ts_of(extra, pad)
    variants = object_variants(node)
    if variants is not None:
        return ts_union_of([ts_members(props, required, pad + '    ', notes)
                         for props, required, notes in variants], pad)
    notes = []
    if 'allOf' in node or 'anyOf' in node:
        reason = RULES_LEFT_TO_THE_VALIDATOR.get(node.get('_name'))
        if not isinstance(reason, str):
            raise SystemExit(
                'generate_entity_types: %s holds a rule the printer neither turns '
                'into a union nor lists in RULES_LEFT_TO_THE_VALIDATOR: %s'
                % (node.get('_name', 'an object'), json.dumps(node.get('allOf', node.get('anyOf')))[:200]))
        notes.append('Trap: ' + reason + ('.' if 'T-220' in reason else
                                          ' -- the validator judges the rule.'))
    return ts_members(properties, node.get('required', ()), pad, notes)


# @purity pure
def discriminated_rules(node):
    """(column, [(constant, then)]) when every rule is "if column is X then",
    else None: the variant form TypeScript can hold as a union."""
    column, cases = None, []
    for rule in node.get('allOf', ()):
        test = rule.get('if', {})
        named = test.get('properties', {})
        if set(rule) != {'if', 'then'} or set(test) != {'properties'} or len(named) != 1:
            return None
        (key, pin), = named.items()
        if node.get('_name') == 'ColumnFilter' and key == 'column' and set(pin) == {'const'}:
            name = RULES_LEFT_TO_THE_VALIDATOR['ColumnFilter'].get(pin['const'])
            if name is None or rule['then'] != {'properties': {'hiddenValues': {'items': {'$ref': '#/$defs/' + name}}}}:
                return None
            continue
        if set(pin) != {'const'} or column not in (None, key):
            return None
        column = key
        cases.append((pin['const'], rule['then']))
    return (column, cases) if column is not None else None


def object_variants(node):
    """The variants of an object discriminated on one required enum column."""
    found = discriminated_rules(node)
    if found is None:
        return None
    column, cases = found
    choices = node['properties'].get(column, {}).get('enum')
    if column not in node.get('required', ()) or choices is None:
        return None
    then_of = dict((json.dumps(value), then) for value, then in cases)
    return [one_variant(node, column, value, then_of.get(json.dumps(value), {}))
            for value in choices]


def one_variant(node, column, value, then):
    """(properties, required, notes) of the variant whose column is `value`."""
    unknown = set(then) - {'required', 'properties', 'anyOf'}
    if unknown:
        raise SystemExit('generate_entity_types: a variant rule uses %s, which '
                         'the printer does not read' % sorted(unknown))
    properties = collections.OrderedDict(node['properties'])
    seat = properties[column].get('_seat')
    properties[column] = {'const': value} if seat is None else {'const': value, '_seat': seat}
    required = list(node.get('required', ())) + list(then.get('required', ()))
    for key, child in then.get('properties', {}).items():
        if child is False:
            properties[key] = False
        elif isinstance(child, dict) and set(child) == {'enum'}:
            narrowed = dict(child)
            if '_seat' in properties[key]:
                narrowed['_seat'] = properties[key]['_seat']
            properties[key] = narrowed
        else:
            raise SystemExit('generate_entity_types: a variant rule gives %s the '
                             'schema %s, which the printer does not read'
                             % (key, json.dumps(child)))
    notes = []
    if 'anyOf' in then:
        wanted = [one.get('required') for one in then['anyOf']]
        if any(not one or set(alt) != {'required'} for one, alt in zip(wanted, then['anyOf'])):
            raise SystemExit('generate_entity_types: a variant anyOf that is not '
                             'a choice of required keys')
        notes.append('Trap: the schema also wants one of %s; the type leaves '
                     'them optional.' % ', '.join(k for one in wanted for k in one))
    return properties, required, notes


# ---- erd.json read as JSON Schema ---------------------------------------------

def column_node(column):
    """One column of erd.json as a JSON Schema node carrying its seat."""
    if column.get('settings'):
        node = {'_ts': 'DocumentSettings'}
    elif 'object' in column:
        node = {'_ts': column['object']}
    else:
        node = copy.deepcopy(column['schema'])
    if 'columns' in column:
        target = node if node.get('type') == 'object' else node['items']
        target['properties'] = collections.OrderedDict(
            (inner['name'], column_node(inner)) for inner in column['columns'])
        wanted = [inner['name'] for inner in column['columns'] if inner['required']]
        if wanted:
            target['required'] = wanted
    node['_seat'] = column['seat']
    return node


def entity_node(entity):
    """One entity or shared type of erd.json as a JSON Schema node."""
    node = copy.deepcopy(entity['schema'])
    node['_name'] = entity['name']
    columns = entity.get('columns')
    if columns:
        node['properties'] = collections.OrderedDict(
            (column['name'], column_node(column)) for column in columns)
        file_only = REQUIRED_OF_A_FILE_ONLY.get(entity['name'], ())
        wanted = [column['name'] for column in columns if column['required']]
        if not set(file_only) <= set(wanted):
            raise SystemExit('generate_entity_types: %s no longer requires %s'
                             % (entity['name'], ', '.join(file_only)))
        wanted = [name for name in wanted if name not in file_only]
        if wanted:
            node['required'] = wanted
    return node


# Spec: IMPS-80
def named_type_block(name, node, row_id):
    """`export interface` for a plain object, `export type` for anything else."""
    text = ts_of(node, '')
    head = '/** %s of table T-056. */\n' % row_id if row_id else ''
    if text.startswith('{') and not text.startswith('{ readonly ['):
        return '%sexport interface %s %s' % (head, name, text)
    return '%sexport type %s =%s%s' % (head, name,
                                        '' if text.startswith('\n') else ' ', text)


def entity_block(entity):
    """One entity of erd.json, documented by pointing at its rows.

    Chapter 1.12 tells the specification not to write out the text it points at.
    The same reason applies here, and adds two of its own: a row ID cannot fall
    out of step with the row it names, and the tree stays ASCII.
    """
    return named_type_block(entity['name'], entity_node(entity),
                            'ET-%d' % entity['seat'])


TS_NAME = re.compile(r'\b[A-Z][A-Za-z0-9]*\b')


def local_scalar_aliases(erd, body, owned, imported):
    """Scalar shared types a unit names but does not own, printed once more.

    Not imported: Schedule imports DocumentSettings (time-zone.ts), so
    DocumentSettings may not import Schedule (LR-3), and DocumentStamp imports
    no component at all. A scalar such as `Uuid` is one $defs row printed into
    each unit that names it -- the bargain the settings constants already keep.
    An object type cannot be copied that way and stops the run.
    """
    by_name = dict((e['name'], e) for e in erd['entities'])
    named = sorted(set(TS_NAME.findall(body)) & set(by_name) - set(owned) - set(imported))
    out = []
    for name in named:
        entity = by_name[name]
        if entity.get('columns') or entity['schema'].get('type') in ('object', 'array'):
            raise SystemExit('generate_entity_types: a unit names %s, an object '
                             'type it neither owns nor imports' % name)
        out.append(named_type_block(name, entity_node(entity),
                                    'ET-%d' % entity['seat']).replace('export type', 'type', 1))
    if not out:
        return body
    note = ('// Why: the same $defs rows Schedule prints, printed here again;\n'
            '// a scalar is not imported across components.')
    return body + '\n\n' + note + '\n' + '\n\n'.join(out)


# Spec: IMPS-2435, IMPS-2436
def memory_schema():
    """The schema of the document GRS holds, a fresh copy for each reader.

    The GRS JSON file writes the tree, the row settings and the Delay Diagnosis
    settings in other places (onlyIn in erd.json and settings.json), so the
    types of GRS are not read from grs-document.schema.json.
    """
    sys.path.insert(0, os.path.dirname(ERD))
    import erd_json_to_schema
    schema, problems = erd_json_to_schema.build(erd_json_to_schema.MEMORY)
    if problems:
        raise SystemExit('generate_entity_types: %s' % problems[0])
    return schema


def memory_view(erd):
    """erd.json without the entities, columns and relations only the file holds."""
    held = [e for e in erd['entities'] if e.get('onlyIn') != 'file']
    for entity in held:
        if 'columns' in entity:
            entity['columns'] = [c for c in entity['columns'] if c.get('onlyIn') != 'file']
    names = set(e['name'] for e in held)
    erd['entities'] = held
    erd['relations'] = [r for r in erd['relations']
                        if r['parent'] in names and r['child'] in names]
    return erd


def entities_of(erd):
    return collections.OrderedDict((e['name'], e) for e in erd['entities'])


def schedule_names(erd):
    """The names Schedule prints: every entity and shared type but the root
    (Document's) and the stamp group (DocumentStamp's)."""
    return [e['name'] for e in erd['entities']
            if e['name'] != ROOT_ENTITY and e['name'] not in STAMP_ENTITIES]


def row_entities(erd):
    """The entities whose values are rows IV-1 and IV-2 judge.

    Not the shared types (`kind: "type"`), not the root, not the schedule
    data that holds the collections (`inline`), and not the stamp group.
    """
    return [e for e in erd['entities']
            if e.get('kind', 'entity') == 'entity' and not e.get('root')
            and not e.get('inline') and e['name'] not in STAMP_ENTITIES]


def flat_columns(columns, prefix=''):
    """(dotted name, column) of every column, the nested ones included.

    A nested object (`grs`, `style` ...) is part of its row, so its columns
    are named by their dotted path -- `grs.taskGroupId` is how relation 5 of
    table T-057 names its column too. The columns of an array of inline
    objects (`passthroughTasks`) are named the same way, for each element.
    """
    for column in columns:
        name = prefix + column['name']
        yield name, column
        if 'columns' in column:
            for inner in flat_columns(column['columns'], name + '.'):
                yield inner


def referenced_definition(node):
    """The $defs name a column's schema is, or holds an array of, else None."""
    for one in (node, node.get('items', {})):
        ref = one.get('$ref', '') if isinstance(one, dict) else ''
        if ref.startswith(DEFS_PREFIX) and '/' not in ref[len(DEFS_PREFIX):]:
            return ref[len(DEFS_PREFIX):], one is not node
    return None


DATE_DEFINITIONS = ('DateTime', 'Day')

DATE_COLUMNS_NOTE = [
    '// Spec: T-058, IV-14',
    'export const DATE_COLUMNS: {',
]


def date_columns_block(erd):
    """The date roster, typed per entity so a wrong name fails to compile.

    A date column is one whose schema is `DateTime` or `Day`. Only the
    columns of a row itself: a date nested in an inline object would need a
    dotted name `keyof` cannot check, so one stops the run instead.
    `ColumnOf` reaches every variant of a union, which `keyof` alone does not.
    """
    holders = []
    for entity in erd['entities']:
        got = []
        for name, column in flat_columns(entity.get('columns', [])):
            found = referenced_definition(column.get('schema', {}))
            if found is None or found[0] not in DATE_DEFINITIONS or found[1]:
                continue
            if '.' in name:
                raise SystemExit('generate_entity_types: %s.%s is a nested date '
                                 'column, which DATE_COLUMNS cannot name'
                                 % (entity['name'], name))
            got.append(name)
        if got:
            holders.append((entity['name'], got))
    out = ['type ColumnOf<T> = T extends unknown ? keyof T & string : never', '']
    out.extend(DATE_COLUMNS_NOTE)
    for name, _cols in holders:
        out.append('  readonly %s: readonly ColumnOf<%s>[]' % (name, name))
    out.append('} = {')
    for name, cols in holders:
        out.append('  %s: [%s],' % (name, ', '.join("'%s'" % c for c in cols)))
    out.append('}')
    return '\n'.join(out)


# THE ENTITIES AND TYPES THE PROPERTIES PANEL EDITS, and no others. The
# paragraph under table T-016 (MUST NOT) forbids the choices, the numeric bounds
# and the date columns to be written into that table on the ground that the
# schema and DATE_COLUMNS already hold them -- so the panel DERIVES them from
# here. The beta shape (CR-851) moved a task's look into `grs.style`
# (`TaskStyle`), a box's look into its own style type and every color into
# `Color`, so those types are rostered beside the rows that hold them. A roster
# of every entity would state a shape for columns no surface offers.
SHAPED_ENTITIES = ['Task', 'TaskGroup', 'PredecessorLink', 'CommentBox',
                   'HighlightBox', 'LeaderTarget', 'TaskStyle', 'TaskGroupStyle',
                   'HighlightBoxStyle', 'CommentBoxStyle', 'Paint', 'Stroke',
                   'Color', 'ColorSide']

COLUMN_SHAPES_NOTE = [
    '// Spec: T-058, T-016',
    'export const COLUMN_SHAPES: {',
]


def resolved_value_node(node):
    """A column's schema with scalar references followed, for its kind.

    The column's own keywords win over the definition's, which is how a
    column narrows a shared type.
    """
    merged = dict((k, v) for k, v in node.items() if k != '$ref')
    ref = node.get('$ref')
    while ref is not None:
        target = pointed_node(ref)
        if 'allOf' in target and 'properties' not in target:
            target = target['allOf'][0]
        for key, value in target.items():
            if key != '$ref':
                merged.setdefault(key, value)
        ref = target.get('$ref')
    return merged


def column_shape(column):
    """One column's accepted shape, read off its JSON Schema (table T-058)."""
    node = resolved_value_node(column.get('schema', {}))
    if 'const' in node:
        choices = [node['const']]
    else:
        choices = node.get('enum')
    return (node.get('type', 'object'), choices, node.get('minimum'),
            node.get('maximum'), bool(column['required']))


def column_shape_line(name, column):
    kind, choices, low, high, required = column_shape(column)
    return ("    %s: { kind: '%s', choices: %s, min: %s, max: %s, isRequired: %s },"
            % (ts_key(name), kind,
               ('[%s]' % ', '.join(ts_value_literal(c) for c in choices))
               if choices is not None else 'null',
               'null' if low is None else low,
               'null' if high is None else high,
               'true' if required else 'false'))


def column_shapes_block(erd):
    """The accepted shape of every column of the edited entities and types."""
    by_name = entities_of(erd)
    out = list(COLUMN_SHAPES_NOTE)
    for name in SHAPED_ENTITIES:
        if name not in by_name:
            raise SystemExit('erd.json holds no entity %s' % name)
        out.append('  readonly %s: {' % name)
        out.append('    readonly [column: string]: ColumnShape')
        out.append('  }')
    out.append('} = {')
    for name in SHAPED_ENTITIES:
        out.append('  %s: {' % name)
        out.extend(column_shape_line(column_name, column) for column_name, column
                   in flat_columns(by_name[name]['columns']))
        out.append('  },')
    out.append('}')
    return '\n'.join(COLUMN_SHAPE_TYPE) + '\n\n' + '\n'.join(out)


COLUMN_SHAPE_TYPE = [
    '// Spec: T-058',
    'export interface ColumnShape {',
    '  readonly kind: string',
    '  readonly choices: readonly (string | number | boolean)[] | null',
    '  readonly min: number | null',
    '  readonly max: number | null',
    '  readonly isRequired: boolean',
    '}',
]


# The marks the Key column of table T-058 puts on a column. ⚠️ Written as a
# MAPPING of every mark this generator understands, so that a mark the
# manuscript grows raises key_marks() below instead of dropping the column out
# of both rosters in silence -- which is how IV-1 and IV-2 would quietly stop
# judging a whole entity.
KEY_MARK_IS_PRIMARY = {'': False, 'PK': True, 'FK': False, 'PK/FK': True}
KEY_MARK_IS_FOREIGN = {'': False, 'PK': False, 'FK': True, 'PK/FK': True}


def key_marks(entities):
    """Which columns the key column of table T-058 makes a key, by entity.

    ⛔ An unknown mark is an error, not a shrug: IV-1 and IV-2 reach their
    columns through this roster and nothing else would say a column had gone
    missing from it.
    """
    primary, foreign = {}, {}
    for entity in entities:
        got_primary, got_foreign = [], []
        for name, column in flat_columns(entity.get('columns', [])):
            mark = column.get('key', '')
            if mark not in KEY_MARK_IS_PRIMARY:
                raise SystemExit(
                    'erd.json marks %s.%s with %r, which this generator does '
                    'not know. Add it to KEY_MARK_IS_PRIMARY and '
                    'KEY_MARK_IS_FOREIGN.' % (entity['name'], name, mark))
            if KEY_MARK_IS_PRIMARY[mark]:
                got_primary.append(name)
            if KEY_MARK_IS_FOREIGN[mark]:
                got_foreign.append(name)
        primary[entity['name']] = got_primary
        foreign[entity['name']] = got_foreign
    return primary, foreign


def reference_targets(erd):
    """Where each foreign key lands, from the relations of table T-057.

    ⭐ A relation states the column that holds the reference and the column it
    lands on, so the target is read rather than guessed from the spelling of
    the column. A relation that holds no column at all says so with a
    `noReference` note, and is passed over here.
    """
    out = {}
    for relation in erd['relations']:
        column = relation.get('fromColumn')
        if column is None:
            if 'noReference' not in relation:
                raise SystemExit(
                    'erd.json relates %s to %s with no fromColumn and no '
                    'noReference note, so this generator cannot tell a missing '
                    'column from one that does not exist'
                    % (relation['parent'], relation['child']))
            continue
        seat = (relation['parent'], column)
        if seat in out:
            raise SystemExit(
                'erd.json gives %s.%s two relations, so IV-2 would have two '
                'answers for one column' % seat)
        out[seat] = (relation['child'], relation['toColumn'])
    return out


def foreign_key_block_rows(erd, entities, foreign, primary):
    """One (column, child, toColumn) per foreign key of each row entity.

    ⭐ Two independent halves of the manuscript have to agree: the key column
    of table T-058 says WHICH columns hold a reference, and the relations of
    table T-057 say where each lands. A column marked in one and absent from
    the other is a hole in IV-2, so it is an error here rather than a row the
    walk never reaches.
    """
    targets = reference_targets(erd)
    columns = dict((e['name'], set(n for n, _c in flat_columns(e.get('columns', []))))
                   for e in erd['entities'])
    out = {}
    for entity in entities:
        got = []
        for column in foreign[entity['name']]:
            seat = (entity['name'], column)
            if seat not in targets:
                raise SystemExit(
                    'table T-058 marks %s.%s a foreign key but no relation of '
                    'table T-057 carries it, so IV-2 has nowhere to land it'
                    % seat)
            child, to_column = targets[seat]
            if to_column not in columns.get(child, ()):
                raise SystemExit(
                    'erd.json lands %s.%s on %s.%s, which is not a column of '
                    'that entity' % (entity['name'], column, child, to_column))
            if to_column not in primary.get(child, ()):
                raise SystemExit(
                    'erd.json lands %s.%s on %s.%s, which the key column of '
                    'table T-058 does not make a primary key'
                    % (entity['name'], column, child, to_column))
            got.append((column, child, to_column))
        out[entity['name']] = got
    for seat in targets:
        if seat[1] not in foreign.get(seat[0], ()):
            raise SystemExit(
                'a relation of table T-057 carries %s.%s but the key column of '
                'table T-058 does not mark it a foreign key' % seat)
    return out


def unrelated_marks(erd):
    """Keys marked on a column of an entity that holds no rows of its own.

    Warning: the schedule data's pass-through lists mark the uid they follow `FK`, and
    no relation of table T-057 lands it, so IV-2 cannot judge it. Printed as a
    trap in the roster rather than dropped (CR-851).
    """
    rows = set(e['name'] for e in row_entities(erd))
    others = [e for e in erd['entities'] if e['name'] not in rows]
    _primary, foreign = key_marks(others)
    return ['%s.%s' % (name, column) for name, columns in foreign.items()
            for column in columns]


def nested_rows(entity, rows):
    """The columns of one row that hold rows of another entity.

    Read off the same schema the interfaces above are printed from: a column
    holding one row entity, or an array of them, IS where those rows sit. IV-1
    judges each such array on its own and IV-2 looks a reference up across all
    of them, and neither can reach a row it cannot walk to. A nested object
    (`grs.importOrigin`) is named by its dotted path.
    """
    got = []
    for name, column in flat_columns(entity.get('columns', [])):
        found = referenced_definition(column.get('schema', {}))
        if found is not None and found[0] in rows:
            got.append((name, found[0], found[1]))
    return got


ENTITY_ROWS_NOTE = [
    '// Spec: IV-1, IV-2',
]


def holds_many(shape):
    """Whether one row of the container box holds an array or a single row.

    ⚠️ A Japanese literal, and the one exception rule 03 section 5 names: the
    shape column of the container is written in Japanese and something has to
    read it. It is read HERE and nowhere else, so the word sits in one place.
    """
    return shape == '配列'


def ts_array_field(name, members, indent=4):
    """One array field of a roster entry, broken up when the line grows long."""
    pad = ' ' * indent
    one_line = '%s%s: [%s],' % (pad, name, ', '.join(members))
    if len(one_line) <= 92:
        return [one_line]
    return ([('%s%s: [' % (pad, name))]
            + ['%s  %s,' % (pad, member) for member in members]
            + ['%s],' % pad])


ENTITY_ROWS_TYPES = [
    '// Spec: T-057',
    'export interface ForeignKeyColumn {',
    '  readonly fromColumn: string',
    '  readonly child: string',
    '  readonly toColumn: string',
    '}',
    '',
    'export interface NestedRows {',
    '  readonly column: string',
    '  readonly entity: string',
    '  readonly hasManyRows: boolean',
    '}',
    '',
    '// Spec: T-056, T-058',
    'export interface EntityRows {',
    '  readonly entity: string',
    '  readonly scheduleKey: string | null',
    '  readonly hasManyRows: boolean',
    '  readonly primaryKey: readonly string[]',
    '  readonly foreignKeys: readonly ForeignKeyColumn[]',
    '  readonly nested: readonly NestedRows[]',
    '}',
    '',
]


def entity_rows_entry(entity, seat_of, primary, references, rows):
    name = entity['name']
    key, many = seat_of.get(name, (None, False))
    out = ['  {',
           "    entity: '%s'," % name,
           '    scheduleKey: %s,' % (("'%s'" % key) if key else 'null'),
           '    hasManyRows: %s,' % ('true' if many else 'false'),
           '    primaryKey: [%s],' % ', '.join("'%s'" % c for c in primary[name])]
    out.extend(ts_array_field(
        'foreignKeys',
        ["{ fromColumn: '%s', child: '%s', toColumn: '%s' }" % one
         for one in references[name]]))
    out.extend(ts_array_field(
        'nested',
        ["{ column: '%s', entity: '%s', hasManyRows: %s }"
         % (column, child, 'true' if many_rows else 'false')
         for column, child, many_rows in nested_rows(entity, rows)]))
    out.append('  },')
    return out


def entity_rows_block(erd):
    """The roster IV-1 and IV-2 are driven by."""
    entities = row_entities(erd)
    rows = set(e['name'] for e in entities)
    primary, foreign = key_marks(entities)
    references = foreign_key_block_rows(erd, entities, foreign, primary)
    box = [b for b in erd['container']['boxes'] if b['id'] == 'scheduleData'][0]
    seat_of = dict((entity, (key, holds_many(shape)))
                   for shape, key, entity in box['entity_rows'])
    out = list(ENTITY_ROWS_TYPES) + list(ENTITY_ROWS_NOTE)
    unrelated = unrelated_marks(erd)
    if unrelated:
        out.append('// Trap: no relation of table T-057 lands these marked keys, so IV-2')
        out.append('// judges none of them:')
        out.extend('//   %s' % one for one in unrelated)
    out.append('export const ENTITY_ROWS: readonly EntityRows[] = [')
    for entity in entities:
        out.extend(entity_rows_entry(entity, seat_of, primary, references, rows))
    out.append(']')
    return '\n'.join(out)


COLUMN_DEFAULTS_NOTE = [
    '// Spec: T-058',
    'export const COLUMN_DEFAULTS: {',
]


def column_defaults(erd):
    """(owner, [(column, default)]) of every Schedule type that states one.

    A default on a nested column stops the run: `NonNullable<T['k']>` names
    one level, and a dotted key would type as nothing.
    """
    holders = []
    for name in schedule_names(erd):
        entity = entities_of(erd)[name]
        got = []
        for column_name, column in flat_columns(entity.get('columns', [])):
            if 'default' not in column.get('schema', {}):
                continue
            if '.' in column_name:
                raise SystemExit('generate_entity_types: %s.%s states a default '
                                 'on a nested column' % (name, column_name))
            got.append((column_name, column['schema']['default']))
        if got:
            holders.append((name, got))
    return holders


def column_defaults_block(erd):
    """The decided defaults, typed from the interfaces above."""
    holders = column_defaults(erd)
    if not holders:
        return ''
    out = list(COLUMN_DEFAULTS_NOTE)
    for name, cols in holders:
        out.append('  readonly %s: {' % name)
        for column, _value in cols:
            out.append("    readonly %s: NonNullable<%s['%s']>"
                       % (column, name, column))
        out.append('  }')
    out.append('} = {')
    for name, cols in holders:
        pairs = ', '.join('%s: %s' % (column, ts_value_literal(value))
                          for column, value in cols)
        out.append('  %s: { %s },' % (name, pairs))
    out.append('}')
    return '\n'.join(out)


# Spec: DR-2
# @purity semi-pure-mutable
def schedule_block(erd):
    """The schedule data, its row entities and the shared types (DR-2)."""
    by_name = entities_of(erd)
    out = [entity_block(by_name[name]) for name in schedule_names(erd)]
    for name, constant in [('ProgressStatus', 'PROGRESS_STATUSES'), ('DiagnosisStatus', 'DIAGNOSIS_STATUSES')]:
        choices = by_name[name]['schema']['enum']
        out.append('export const %s: readonly %s[] = Object.freeze([%s])'
                   % (constant, name, ', '.join(ts_value_literal(one) for one in choices)))
    out.append(date_columns_block(erd))
    out.append(column_shapes_block(erd))
    out.append(entity_rows_block(erd))
    defaults = column_defaults_block(erd)
    if defaults:
        out.append(defaults)
    out.append(default_calendar_block())
    return '\n\n'.join(out)


def stamp_block(erd):
    """The stamp, its editor and the change log entry (DR-4)."""
    by_name = entities_of(erd)
    body = '\n\n'.join(entity_block(by_name[name]) for name in STAMP_ENTITIES)
    return local_scalar_aliases(erd, body, STAMP_ENTITIES, ())


# Spec: IMPS-2220
# Why: an identifier cut short names another thing, so the two identifier
# columns stay out of the text columns and a document over their limit is
# refused whole (IMPS-2012).
IDENTIFIER_TEXT_COLUMNS = ('Project.uid', 'ImportOrigin.sourceProjectUid', 'TaskGroup.allowedEditorIds')

# The root properties the schema writes inline rather than as a $defs row,
# named by the entity erd.json gives them.
INLINE_ROOT_OWNERS = {'scheduleData': 'ScheduleData'}


def text_column_places(node, at, owner, column, seen, found):
    """(column key, place, minLength, maxLength) of every text column the
    schema bounds, walked from `node`; a place spells each array element `*`.

    @purity semi-pure-mutable
    """
    if not isinstance(node, dict):
        return
    ref = node.get('$ref', '')
    if ref.startswith(DEFS_PREFIX) and '/' not in ref[len(DEFS_PREFIX):]:
        name = ref[len(DEFS_PREFIX):]
        if name not in seen:
            text_column_places(shape_definitions()[name], at, name, '', seen | {name}, found)
    for key in ('allOf', 'anyOf', 'oneOf'):
        for one in node.get(key, []):
            text_column_places(one, at, owner, column, seen, found)
    if 'maxLength' in node:
        found.append(('%s.%s' % (owner, column), at, node.get('minLength', 0), node['maxLength']))
    for key, inner in node.get('properties', {}).items():
        inner_owner, inner_column = owner, (column + '.' + key if column else key)
        if owner is None:
            inner_owner, inner_column = INLINE_ROOT_OWNERS.get(key), ''
        if inner_owner is None:
            text_column_places(inner, at + '/' + key, None, '', seen, found)
        else:
            text_column_places(inner, at + '/' + key, inner_owner, inner_column, seen, found)
    if 'items' in node:
        text_column_places(node['items'], at + '/*', owner, column, seen, found)


def text_column_lengths_block():
    """Each text column's least and most characters, with the places the
    document holds the column (IMPS-2220). An array of texts bounds each
    element (ColumnFilter.hiddenValues).

    @purity semi-pure-mutable
    """
    schema = memory_schema()
    found = []
    text_column_places(schema, '', None, '', frozenset(), found)
    columns = collections.OrderedDict()
    for key, at, least, most in found:
        if key in IDENTIFIER_TEXT_COLUMNS:
            continue
        held = columns.setdefault(key, (least, most, []))
        if (held[0], held[1]) != (least, most):
            raise SystemExit('generate_entity_types: %s holds two lengths' % key)
        held[2].append(at)
    out = ['// Spec: IMPS-2220',
           '// Why: the one place the screen, the commands and the reading road take a text column\'s limit from.',
           'export const TEXT_COLUMN_LENGTHS = {']
    for key, (least, most, places) in columns.items():
        out.append("  '%s': { min: %d, max: %d, places: [%s] }," % (
            key, least, most, ', '.join("'%s'" % at for at in places)))
    out.append('} as const')
    return '\n'.join(out)


# What document.ts imports by hand for the root interface: the three groups.
ROOT_IMPORTS = ('ScheduleData', 'DocumentSettings', 'DocumentStamp', 'ChangeLogEntry')


def root_block(erd):
    """The root interface (DR-1), then the root keys in the schema's order."""
    body = entity_block(entities_of(erd)[ROOT_ENTITY])
    body = local_scalar_aliases(erd, body, (ROOT_ENTITY,), ROOT_IMPORTS)
    return body + NEWLINE * 2 + text_column_lengths_block() + NEWLINE * 2 + root_keys_block()


def shape_definitions():
    """The schema's $defs, read once: the shapes of table T-372 live there (CR-723)."""
    if not SHAPE_DEFINITIONS:
        schema = memory_schema()
        SHAPE_DEFINITIONS.update(schema['$defs'])
    return SHAPE_DEFINITIONS


SHAPE_DEFINITIONS = collections.OrderedDict()


def defs_named_in(node, found):
    """Every $defs name a node points at, followed through the named ones."""
    for ref in re.findall(r'"#/\$defs/(\w+)', json.dumps(node)):
        if ref not in found:
            found.append(ref)
            defs_named_in(shape_definitions()[ref], found)
    return found


# @purity non-pure
def settings_types_block(erd, node):
    """The presentation group and the shapes of table T-372 it points at (CR-723).

    The group is read from grs-document.schema.json, which check 17 keeps in
    step with settings.json and erd.json. A shape settings.json states (table
    T-372) is printed here; a scalar of erd.json is printed again by
    local_scalar_aliases, since Schedule imports this unit.
    """
    owned = set(e['name'] for e in erd['entities'])
    body = ['// Spec: DR-3, FR-063\nexport interface DocumentSettings '
            + ts_of(node, '')]
    shapes = [name for name in defs_named_in(node, []) if name not in owned]
    for name in shapes:
        body.append('// Spec: T-372\n' + named_type_block(name, dict(shape_definitions()[name], _name=name), None))
    return local_scalar_aliases(erd, '\n\n'.join(body), shapes, ())


def bounds_of(node, prefix, found):
    """Every numeric bound the sources state, by dotted key."""
    for name, child in node.get('properties', {}).items():
        path = ('%s.%s' % (prefix, name)) if prefix else name
        if 'properties' in child:
            bounds_of(child, path, found)
        elif 'minimum' in child or 'maximum' in child:
            found.append((path, child.get('minimum'), child.get('maximum')))
    return found


def open_bounds_of(node, prefix, found):
    """Every open bound the schema states, by dotted key (CR-851).

    S-176 and S-177 state their open maximum in prose the manuscript cell does
    not carry as a machine value; the schema states it as exclusiveMaximum.
    """
    for name, child in node.get('properties', {}).items():
        path = ('%s.%s' % (prefix, name)) if prefix else name
        if 'properties' in child:
            open_bounds_of(child, path, found)
        elif 'exclusiveMinimum' in child or 'exclusiveMaximum' in child:
            found[path] = (child.get('exclusiveMinimum'), child.get('exclusiveMaximum'))
    return found


# ⚠️ The manuscript writes its arithmetic with the typographic signs, not the
# ASCII ones. ⛔ Named by code point rather than typed, so this file stays ASCII
# (rule 03 section 5): multiply, divide, minus.
MANUSCRIPT_SIGNS = ((chr(0x00D7), '*'), (chr(0x00F7), '/'), (chr(0x2212), '-'))

def unit_phrase(unit):
    """'in px' for a unit, '' for none.

    Only table T-209's members still carry a unit in their comment. A unit that
    is not ASCII stops the run instead of reaching a comment in src/, which is
    ASCII only (docs/review/comment-rules-src.md, section 1): the sign the
    manuscript writes for a multiplier is what reached src/ before.
    """
    if not unit:
        return ''
    if any(ord(ch) > 0x7E for ch in unit):
        raise SystemExit(
            'generate_entity_types: settings.json writes the unit %s, which is '
            'not ASCII, so it cannot go into a comment in src/' % ascii(unit))
    return 'in %s' % unit

BOUND_PIECE = re.compile(r'`([^`]+)`|(\d+(?:\.\d+)?)|([-+*/()])|(\s+)')

# Left-associative, and the only two levels the manuscript's bound fields use.
BOUND_PRECEDENCE = {'+': 1, '-': 1, '*': 2, '/': 2}


def bound_pieces(text):
    """One bound field, cut into keys, numbers and operators.

    Answers `None` when a character this generator does not read turns up, so
    that a field which is prose rather than arithmetic is passed over instead
    of half-read.
    """
    for sign, plain in MANUSCRIPT_SIGNS:
        text = text.replace(sign, plain)
    out, at = [], 0
    while at < len(text):
        piece = BOUND_PIECE.match(text, at)
        if piece is None:
            return None
        at = piece.end()
        if piece.group(1) is not None:
            out.append(('key', piece.group(1)))
        elif piece.group(2) is not None:
            out.append(('num', piece.group(2)))
        elif piece.group(3) is not None:
            out.append(('op', piece.group(3)))
    return out


def bound_expression(pieces):
    """The same field in postfix order, so the reader needs no parser.

    ⭐ Postfix rather than the field's own spelling: evaluating it where the
    bound is judged means the expression is applied to the settings the
    DOCUMENT holds, which is what IV-16 asks for. A number worked out here
    would be the answer for the defaults and for nothing else.
    """
    out, ops = [], []
    for kind, held in pieces:
        if kind in ('key', 'num'):
            out.append((kind, held))
        elif held == '(':
            ops.append(held)
        elif held == ')':
            while ops and ops[-1] != '(':
                out.append(('op', ops.pop()))
            if not ops:
                return None
            ops.pop()
        elif held in BOUND_PRECEDENCE:
            while (ops and ops[-1] != '('
                   and BOUND_PRECEDENCE[ops[-1]] >= BOUND_PRECEDENCE[held]):
                out.append(('op', ops.pop()))
            ops.append(held)
        else:
            return None
    while ops:
        held = ops.pop()
        if held == '(':
            return None
        out.append(('op', held))
    # A well-formed expression leaves exactly one value on the stack.
    depth = 0
    for kind, _held in out:
        depth += -1 if kind == 'op' else 1
        if depth < 1:
            return None
    return out if depth == 1 else None


def ts_bound_expression(expression):
    """The postfix field as the array the generated reader walks."""
    spelled = []
    for kind, held in expression:
        if kind == 'key':
            spelled.append("{ key: '%s' }" % held)
        elif kind == 'num':
            spelled.append('{ num: %s }' % held)
        else:
            spelled.append("{ op: '%s' }" % held)
    return '[%s]' % ', '.join(spelled)


BOUND_OPERATION = {
    '+': lambda left, right: left + right,
    '-': lambda left, right: left - right,
    '*': lambda left, right: left * right,
    '/': lambda left, right: left / right,
}


def folds_to_closed_bound(expression, closed, where):
    """True when a postfix bound names no key and comes to the closed bound.

    ⭐ DFC-1797 (CR-642 decision 3): a bound folded from constants alone states
    the same number as the schema's closed bound, and printing both gives one
    bound two forms. The expression is the form kept -- IV-16 reads only the
    expressions, and clampedSettings applies either to the same result -- so
    the caller drops the closed number. ⛔ A constant expression that comes to
    a DIFFERENT number means the two readers of the manuscript disagree, and
    is refused rather than printed.
    """
    stack = []
    for kind, held in expression:
        if kind == 'key':
            return False
        if kind == 'num':
            stack.append(float(held))
            continue
        right = stack.pop()
        stack.append(BOUND_OPERATION[held](stack.pop(), right))
    value, want = stack[0], float(closed)
    if abs(value - want) > 1e-9 * max(1.0, abs(want)):
        raise SystemExit(
            'generate_entity_types: %s folds its constants to %s but the '
            'generated schema states %s' % (where, value, want))
    return True


def settings_manuscript():
    """Every row of settings.json that carries a machine value, by key.

    The manuscript is the one Chapter 6.2 names; tbl-settings.md is printed
    from it. A row's key is written in the キー column of some tables and the
    名前 column of others, and its value in 既定値 / 既定 / 値 -- the printed
    heading differs, the field name does not.
    """
    doc = json.load(io.open(SETTINGS, encoding='utf-8'))
    out = {}
    for block in doc['blocks']:
        if block['kind'] != 'table':
            continue
        for row in block['rows']:
            named = row.get('key', row.get('name'))
            if not isinstance(named, str):
                continue                      # a row whose name is prose
            key = named.strip('`').split('`')[0].strip()
            if not key:
                continue
            out[key] = {
                'row': row['id'],
                'default': row.get('default', row.get('value')),
                'min': row.get('min'),
                'max': row.get('max'),
            }
    return out


def literal_of(cell):
    """The TypeScript literal for one machine cell, or None."""
    if not isinstance(cell, dict):
        return None
    if 'num' in cell:
        return cell['num']
    if 'lit' in cell:
        # `quote` says the literal is a string. The document prints a date as
        # 1970-01-01 and not as '1970-01-01', so the quotes cannot live in the
        # cell -- they would print.
        if cell.get('quote'):
            return "'%s'" % cell['lit']
        return cell['lit'].replace("'", "'") if cell['lit'][0] == "'" else cell['lit']
    return None


def derived_defaults(manuscript, direct):
    """Every default a rule computes out of another key.

    ⭐ The rule stays in the manuscript -- `index` for S-3, which follows
    fontSizeStep, and `from`/`times`/`plusFrom`/`plusTimes` for S-2, which is
    three rows of the ruler plus three rows' worth of its padding. Evaluating
    it here rather than writing the answer down keeps the number in one place;
    a second copy is what CR-175 and CR-178 were spent removing.

    ⚠️ `plusFrom` names a key where `plus` would have written a number.
    CR-200 needed it: once the padding became a settings row of its own
    (S-136), a literal 6 here would have been that row written a second time.

    ⚠️ Resolved by repeated passes, because one derived key may feed another
    (S-2 reads S-3). A pass that settles nothing means the rest cannot be
    reached, and the caller reports them as unstated rather than guessing.

    ⭐ `times` IS READ ON THE `index` BRANCH TOO (CR-418 decision 1). S-3's
    cell became `index: [fontSizeStepSizesPx, fontSizeStep], times: 1.5` -- the ruler
    font is the font-size step times 1.5 -- and CR-417 section 6.3 names this
    function: before it read `times`, the branch ignored the key and the
    generated default stayed at the bare step (14), which the manuscript no
    longer states. ⛔ A cell with no `times` multiplies by 1, so an `index`
    cell written before CR-418 prints the value it always did.
    """
    known = dict(direct)
    pending = {key: said['default'] for key, said in manuscript.items()
               if isinstance(said['default'], dict)
               and ('index' in said['default'] or 'from' in said['default'])}
    out = {}
    while pending:
        settled = []
        for key, cell in pending.items():
            if 'index' in cell:
                table, by = cell['index']
                chosen = known.get(by)
                value = known.get('%s.%s' % (table, chosen)) if chosen else None
                if isinstance(chosen, str):
                    value = known.get('%s.%s' % (table, chosen.strip("'")))
                if isinstance(value, (int, float)):
                    value = value * cell.get('times', 1)
            else:
                base = known.get(cell['from'])
                value = None
                added = cell.get('plus', 0)
                if 'plusFrom' in cell:
                    # ⛔ Named, not resolved yet, is NOT zero: adding nothing
                    # would settle the key at a wrong value and the pass that
                    # could have settled it right would never run again.
                    other = known.get(cell['plusFrom'])
                    added = (cell.get('plus', 0) + other * cell.get('plusTimes', 1)
                             if isinstance(other, (int, float)) else None)
                if isinstance(base, (int, float)) and added is not None:
                    value = base * cell.get('times', 1) + added
            if value is None:
                continue
            if isinstance(value, float) and value == int(value):
                value = int(value)
            known[key] = value
            out[key] = value
            settled.append(key)
        if not settled:
            break
        for key in settled:
            del pending[key]
    return out


def number_of(cell):
    if isinstance(cell, dict) and 'num' in cell:
        return float(cell['num'])
    return None


# ---- table T-209: the calendar a document starts from ---------------------
#
# ⭐ Unlike table T-206 these values ARE stored: they land in the columns of
# Calendar and Project, so a document made without importing one still round
# trips (EX-1). FR-054 resolves the document's calendar down to them.
#
# ⛔ The two weekday columns are numbered DIFFERENTLY by the exchange format --
# WeekDay/DayType counts 1 = Sunday, Project/WeekStartDay counts 0 = Sunday
# (AT-73 and AT-17) -- so each row states its own encoding and this generator
# never converts between them. Monday is 2 in one row and 1 in the next, and
# that is the format's doing, not a mistake here.
# S-482 / S-483 are the default start and finish times (CR-646): a literal
# time of day, typed as a string.
# CR-710: S-580 is the default working times, a list of start-end spans that
# a working day without spans of its own is read with (FR-054).
DEFAULT_CALENDAR_ROWS = ['S-106', 'S-107', 'S-108', 'S-128', 'S-482', 'S-483',
                         'S-580']


def default_calendar_value(row_id):
    """The one plain value a row of table T-209 states, read where it is held.

    Prose that a generator prints (a schemaNote, the image prompt) names the row
    as `{{S-128}}` and gets the value from here, so no prose holds a copy of it
    (CR-644). A number comes back as a number; a literal (the times of day
    S-482 / S-483, CR-646) comes back as its own text; the spans of S-580 come
    back as "08:00-12:00, 13:00-17:00" (CR-751).
    """
    doc = json.load(io.open(SETTINGS, encoding='utf-8'))
    block = [b for b in doc['blocks'] if b.get('id') == 'T-209']
    rows = [r for r in (block[0]['rows'] if block else []) if r.get('id') == row_id]
    cell = rows[0].get('value') if len(rows) == 1 else None
    if isinstance(cell, dict) and 'lit' in cell:
        return cell['lit']
    if isinstance(cell, dict) and 'spans' in cell:
        # CR-751: the working time spans of one day (S-580), printed as prose.
        return ', '.join('%s-%s' % (start[:5], end[:5]) for start, end in cell['spans'])
    if not isinstance(cell, dict) or 'num' not in cell:
        raise SystemExit('table T-209 states no single plain value for %s' % row_id)
    number = float(cell['num'])
    return int(number) if number.is_integer() else number


CALENDAR_ROW_TOKEN = re.compile(r'\{\{(S-[0-9]+[a-z]?)\}\}')


def with_calendar_rows_printed(text, where):
    """`text` with every `{{S-n}}` replaced by the value table T-209 states."""
    printed = CALENDAR_ROW_TOKEN.sub(
        lambda found: str(default_calendar_value(found.group(1))), text)
    if '{{' in printed or '}}' in printed:
        raise SystemExit('%s holds a {{...}} token that names no row of table '
                         'T-209' % where)
    return printed


def default_calendar_block():
    """Table T-209, by row ID, with the encoding written beside each row."""
    doc = json.load(io.open(SETTINGS, encoding='utf-8'))
    block = [b for b in doc['blocks'] if b.get('id') == 'T-209']
    if not block:
        raise SystemExit('settings.json holds no table T-209')
    by_id = {r['id']: r for r in block[0]['rows']}
    got = []
    for row_id in DEFAULT_CALENDAR_ROWS:
        if row_id not in by_id:
            raise SystemExit('table T-209 has no row %s' % row_id)
        cell = by_id[row_id].get('value')
        if not isinstance(cell, dict):
            raise SystemExit('table T-209 row %s is not a machine value' % row_id)
        if 'days' in cell:
            days, encoding = cell['days'], cell['encoding']
            note = ('as `WeekDay.dayType` (1 = Sunday)' if encoding == 'dayType'
                    else 'as `Project.weekStartDay` (0 = Sunday)')
            if encoding == 'weekStartDay':
                # That column holds ONE day, so a list of any other length
                # would be silently truncated by whoever read it.
                if len(days) != 1:
                    raise SystemExit(
                        'table T-209 row %s is a weekStartDay and must state '
                        'exactly one day, not %d' % (row_id, len(days)))
                got.append((row_id, str(days[0]), 'number', note))
            else:
                got.append((row_id, '[%s]' % ', '.join(str(d) for d in days),
                            'readonly number[]', note))
        elif 'num' in cell:
            unit = (cell.get('suffix') or '').strip()
            got.append((row_id, cell['num'], 'number',
                        unit_phrase(unit) or 'the number the row states'))
        elif 'lit' in cell:
            # A time of day in the xsd:time form (S-482 / S-483, CR-646).
            got.append((row_id, "'%s'" % cell['lit'], 'string',
                        'the time of day the row states (HH:MM:SS)'))
        elif 'spans' in cell:
            # Start-end spans of one day in the xsd:time form (S-580, CR-710).
            literal = '[%s]' % ', '.join("['%s', '%s']" % (start, end)
                                         for start, end in cell['spans'])
            got.append((row_id, literal,
                        'ReadonlyArray<readonly [string, string]>',
                        'the working time spans the row states (HH:MM:SS)'))
        else:
            raise SystemExit(
                'table T-209 row %s holds no machine value this generator '
                'reads' % row_id)

    out = ['// Spec: T-209, FR-054',
           'export const DEFAULT_CALENDAR_VALUES: {']
    for row_id, _literal, ts, note in got:
        out.append('  /** %s, %s */' % (row_id, note))
        out.append("  readonly '%s': %s" % (row_id, ts))
    out.append('} = {')
    for row_id, literal, _ts, _note in got:
        out.append("  '%s': %s," % (row_id, literal))
    out.append('}')
    return '\n'.join(out)


# ---- table T-206: the values the document does NOT store ------------------
#
# ⛔ These rows have no key column: the Value column of table T-206 is prose for
# most of them ("grab margin of a plan endpoint", in Japanese), so they cannot be reached the way
# settings_manuscript() reaches a named setting. They are reached by ROW ID,
# which is the specification's own identifier and invents no name -- and the
# interfaces that consume them already document their fields that way
# (`/** S-90: … */` in PointerSlop).
#
# ⚠️ Which rows land in which unit is decided HERE, not in the manuscript: it
# is a fact about the code's shape, and the manuscript describes values.
#
# ⛔ ONE CONSTANT PER CONSUMING UNIT, never a shared one. S-134 is a grip (a grab handle) the
# same way S-90 to S-92 are, but its consumer is screen-frame.ts in the Adapter
# layer while NOT_STORED_SIZES is generated into item-hit-area.ts in the Entity
# layer. Adding the row to that constant would hand one unit a value belonging
# to another, which is the duplication rule 03 section 1 forbids -- and the
# Adapter would have to import an Entity unit to read a number the layer rules
# (table T-061) never meant it to cross for.
#
# Each entry is (the rows, the comment lines emitted after `// Spec: T-206`).
# Ruling 17 (docs/review/comment-rules-src.md) keeps the reasons below out of
# src/: a seam emits a TRAP where one is needed and nothing otherwise, and the
# paragraphs that explain each seam stay here, in the generator.
ARRIVES_AS_ARGUMENT = []
# ⛔ A THIRD SEAM: no door AND no caller. S-138 and S-140 are read by the unit
# that draws with them, and neither crosses a contract -- S-140 is the room the
# task group control keeps, which only the side that lays the panel out can subtract,
# and S-138 is a constant of the drawing itself rather than of any one item.
DRAWN_WITH_WHERE_IT_STANDS = []
# ⛔ A SEAM OF ITS OWN, AND THE ONE GROUND ABOVE DOES NOT FIT. S-138 and S-218
# are the room GR-20's grab strip keeps beside the task group's name, and FR-085 (MUST)
# subtracts both of them before cutting that name -- so what they settle is
# WHERE THE NAME IS CUT, and EP-3 of table T-076 draws the panel into the
# exported picture. ⇒ The closing sentence of DRAWN_WITH_WHERE_IT_STANDS ("the
# reader sees the same picture whatever this value is") would be false here, and
# FR-085 says so itself: "no width reserved for export alone may be set".
SUBTRACTED_WHERE_IT_STANDS = []

# ⛔ THE SAME THIRD SEAM, WITH A DIFFERENT GROUND. S-180 belongs to the mark
# FR-043 draws, the way S-138 and S-140 belong to what draws with them -- but
# the sentence that tells a reader their picture does not change is NOT the same
# sentence. The entrance is absent from an export because EP-1 and EP-4 draw no
# entrance at all; the dummy is absent because EP-14 says so of U-52 alone, and
# that row adds that no place is reserved for it (it lies over the task bar).
# ⛔ Sharing one paragraph would print the wrong row ID in the one place a
# reader looks for it, which is the copied-value defect rule 03 section 3 names.
#
# ⛔⛔ AND THE DRAWING UNIT IS NOT THE ONLY READER. Table T-023d's closing
# rule (MUST) sends "the pixels of the drawn dummy mark" to GR-17, which makes the drawn
# rectangle a fact the HIT TEST needs -- so `task-figures.ts` solves
# DM-3's width (the marker's diameter times S-247, at most S-180, CR-421) once
# onto `DummyGeometry.ink` and both sides read that. ⭐ The paragraph below claims only why the document does
# not keep the row.
DRAWN_FOR_THE_SCREEN_ALONE = []

# ⛔ THE SAME THIRD SEAM, AND A FOURTH GROUND. S-143 is read by the unit that
# draws with it, as S-138 is -- ⚠️ but the closing sentence of the
# entrance rows does NOT fit. EP-1 and EP-4 of table T-076 keep an ENTRANCE out
# of an exported picture, and this row is no entrance: its own note in table
# T-206 says the rule is a line rather than a word and not a shape either, so
# it has no row of table T-109 and no shape of figure F-019. What keeps it out
# of an export is EP-11, which draws no Command Palette at all.
#
# ⛔ AND THE UNIT IS NOT THE ONE THAT DESCRIBES THE PALETTE. UF-65 builds the
# groups and says in its own note that the rule belongs to the drawing side,
# which is DomScreenSurface in Framework -- and that side may not import
# command-palette.ts, because it is not ScreenRenderer's public entry
# (Chapter 5.3 MUST NOT, LR-2 of table T-061, enforced by
# tools/check_layer_rules.py). ⚠️ Routed here for the round S-143 spent in
# NOT_STORED_COMMAND_PALETTE_SIZES, where it was read by nobody and the
# boundary FR-053 (MUST) asks for was drawn by nothing.
DRAWN_INSIDE_THE_COMMAND_PALETTE = []

# ⛔ A FIFTH GROUND, AND THE ONLY ONE WHOSE PICTURE LEAVES THE TOOL. S-194 is
# read by the unit that draws with it, as S-138 is (and as S-180 was until the
# hit test came to need the drawn rectangle too) -- but all three of their
# closing sentences say some form of "the export does not show
# this", and EP-6 of table T-076 puts the Dual Cursor's two lines INTO the
# exported picture. What table T-206 records here is narrower: the document
# keeps the two DATES (S-65) and never the width they are drawn at.
DRAWN_INTO_THE_EXPORTED_PICTURE = []

# ⛔ A SIXTH GROUND, AND THE SECOND WHOSE PICTURE LEAVES THE TOOL. S-196 is the
# gap the name label of a line-only shape is lifted by (the label column of table
# T-012), and it is read by the unit that lays the label out. ⛔ The ground of
# S-138 and S-180 does NOT fit: both close with some form of "the
# export does not show this", and EP-5 of table T-076 draws the Task Group Lanes's
# contents -- the name label among them -- INTO the exported picture. ⚠️ Nor is
# S-194's sentence right: that one turns on the document keeping the two DATES,
# and a label has no such pair. What table T-206 records here is that the
# document keeps no label position at all -- the gap comes from the shape's
# own kind instead (T-297 RK-1/RK-2 retired the anchor columns).
DRAWN_INTO_THE_EXPORTED_PICTURE_FROM_THE_SHAPE = []

# ⛔ AN EIGHTH GROUND, AND THE THIRD WHOSE PICTURE LEAVES THE TOOL -- but the
# first where the SCREEN AND THE EXPORT READ THE SAME ROW. S-225 is the size
# the `Project Title` is written at and S-226 is its inset from the band's
# left edge, and EP-1 of table T-076 (MUST) has both sides read one row while
# forbidding (MUST NOT) an export a constant of its own, because an export
# with its own constants draws the title at a different size and inset from
# the screen's.
# ⛔ S-194's ground does NOT fit: that one turns on the document keeping the
# two DATES a cursor is drawn from, and a title has no such pair. ⚠️ Nor does
# S-196's: that one turns on the label's ANCHOR being kept, and nothing
# anchors a title. ⭐ What table T-206 records here is that the document keeps
# the title's TEXT (`Project.title`, U-27) and neither of the two numbers it
# is written with.
DRAWN_ON_THE_SCREEN_AND_IN_THE_EXPORT = []

# ⛔⛔ RETIRED (CR-369). The seventh ground held exactly one
# row and that row went out with the mode it measured, so
# NOT_STORED_GUIDE_CURSOR_SIZES is no longer written. ⭐ The paragraph is kept
# because DRAWN_UNDER_THE_HAND_ALONE is the sentence a future row of this
# shape would arrive on, and because it records WHY the other six grounds did
# not fit -- which is the part that would be re-derived otherwise.
# S-209
# is the distance between the two lines of CU-3's "two vertical lines", read by the unit
# that draws them. ⛔ The ground of S-138 and S-180 does NOT fit: those close
# on EP-1 / EP-4, which keep an ENTRANCE out of an export, and on EP-14, which
# keeps the dummy out -- and a cursor is neither. ⚠️ Nor is S-194's sentence
# right: that one turns on the picture LEAVING the tool, and EP-6 of table
# T-076 draws the `Status Line` and the `Dual Cursor` while keeping the
# `Guide Cursor` OUT. ⭐ The reason EP-6 gives is this row's own, and no other
# row of table T-206 stands on it: "the pointer position at the moment of export has no
# meaning" -- a line that follows a hand has nowhere to stand in a picture no
# hand is over.
DRAWN_UNDER_THE_HAND_ALONE = []

READ_WHERE_IT_STANDS = []
# ⛔ A SEAM OF ITS OWN, BECAUSE THE ONE ABOVE NAMES A COUNT THAT MOVED. UF-61
# takes FOUR arguments since DFC-298 -- `ScreenSession` joined them so GR-21 of
# table T-023d could reach the extents the grip's length is a fraction of -- so
# the sentence "fixes UF-61 at three arguments" is no longer true of the two
# constants that stand in the frame's own units. ⭐ The ground did not move with
# the count: the door that was opened carries EXTENTS and not settings values,
# and FR-051 (MUST NOT) still forbids a setting to hold what these rows bound.
# ⭐ AND THE SECOND HALF OF THE GROUND IS THE LAYER RULE: S-205 stands in
# `frame-loop.ts` as well, and Chapter 5.3 keeps an Adapter from importing a
# Framework file -- so one manuscript row is generated into both units rather
# than passed between them.
READ_WHERE_THE_FRAME_STANDS = []
# ⛔ A FOURTH SEAM: no door AND no caller, because the clock is the shell's
# own. FT-4 of table T-078 puts time arriving among the triggers a frame runs
# on and gives it to SingleHtmlShell (CP-25) to count for itself, and the note
# under that table refuses to widen what IF-2 supplies (table T-065) on the
# ground that a time is the host's value rather than an input device's event.
# So no argument may be added to hand these in through, and the unit that
# measures the wait is the unit that reads the rows.
TIMED_WHERE_IT_STANDS = []
# ⛔ A FIFTH SEAM: no door AND no caller, because the record is made of what
# this loop itself receives. FR-102 (MUST) has a person start and stop a record
# of the happenings and the frames, and both of those are the shell's own --
# IF-2 delivers the happenings here and table T-078 runs the frames here -- so
# there is no argument any caller could hand the cap in through.
KEPT_WHERE_IT_STANDS = []
# ⛔ A SIXTH SEAM: no door AND no caller, because the DECISION is the reading
# unit's own. S-208 is the distance HF-15 of table T-051 settles a grab's axis
# at -- "after a grab, the axis is settled by the first direction that crosses the threshold, and does not change until release
# (MUST)" -- and the unit that settles it is InputCommandTranslator. ⛔ The
# zoom trio's seam does NOT fit, although both land in that file: S-53 arrives
# as an argument because the SHELL applies the zoom and has to pass the step
# it stepped by, and nothing outside this unit applies an axis. ⛔ Nor does any
# drawing ground fit -- those close on what an exported picture does not show,
# and a threshold appears in no picture at all.
SETTLED_WHERE_IT_STANDS = []
# ⛔ AN EIGHTH SEAM: no door AND no caller, because the value is one END of a
# DERIVATION this unit alone can carry out. FR-016 (MUST) states the ceiling of
# the day axis as "the width of `Task Group Lanes` / (`S-229` x the width of one day at 1:1)", and
# both of the other two terms are already here and nowhere else: the region is
# `InputContext.regions.taskGroupLanes` and the width of one day at 1:1 is read back
# off the frame's own layout. ⛔ The row's own note forbids the number itself
# reaching `src/` by hand -- "never type 10 into `src/`" -- which is
# exactly what a generated block is for.
DERIVED_WHERE_IT_STANDS = []
# ⭐ Three rows of table T-206 hold no value of their own: their Value column NAMES
# a row of table T-201 instead (S-96 -> S-53, S-97 -> S-54, S-98 -> S-55). The
# zoom trio is stated once, among the drawing settings, and table T-206 records
# only that the document does not keep it.
#
# ⛔ Before this, nothing carried them into src/ at all, and that single gap
# stopped the whole of FT-1: `InputContext.zoomStep` is S-53 and
# `SettingsLimits.zoomMin` / `zoomMax` are S-54 / S-55, so no member of PI-18
# could be called and no pointer or key ever reached the application.
ARRIVES_AS_ARGUMENT_ZOOM = list(ARRIVES_AS_ARGUMENT)
# ⛔ A SEVENTH SEAM: no door AND no caller, because the STORE is the shell's
# own. S-99a is one of the rows table T-206 keeps in `localStorage`, LM-14
# admits an environment that refuses that store outright, and LY-5 of table
# T-060 leaves it with the Framework -- so the unit that reads the store is the
# unit that has to hold what to fall back to.
#
# ⭐ THE FALLBACK IS THE ROW'S OWN DEFAULT, AND FR-086 IS WHY THAT IS THE RIGHT
# ONE. That requirement (MUST) has a person enter the name and starts them from
# this very value; nothing in this build asks yet, so the start is all there is
# -- and FR-020 (MUST) still lays a name over the Task Group Lanes meanwhile. ⛔ The
# alternative was the shell typing the word in, which rule 03 forbids.
STORED_WHERE_IT_STANDS = []
NOT_STORED_TARGETS = {
    # ⭐ THE 41 VALUES OF TABLE T-266, AND NOT THE THREE THAT STOOD HERE
    # (CR-430). S-90 .. S-92 held ONE plan margin, ONE actual margin and ONE
    # slope square for every shape at once; FR-104 (MUST) now gives each of the
    # 22 grab areas its own row so that widening one target's margin moves no
    # other target's -- so the constant carries the rows table T-266 names,
    # in the order that table states them (GA-1 .. GA-22, outer / inner /
    # band-and-beyond).
    # ⛔ THE ROWS ARE NOT DERIVED FROM ONE ANOTHER HERE. Table T-266's own
    # closing rules cap the inner margins at half the drawn width and split
    # the dummy mark down its middle; those are the hit test's to apply, and
    # this constant hands over the stated numbers alone.
    # ⚠️ S-93 IS STILL NOT IN THIS LIST, and the ground outlived the rows that
    # carried it: the dummy's hit width is the ink's (table T-240's DM-3),
    # which S-180 states and NOT_STORED_DUMMY_SIZES carries.
    # ⭐ S-137 AND THE FOUR ANNOTATION ROWS RIDE ALONG, as S-137 and S-230
    # already did: table T-023d's GR-16 is the base-date line's grab and GR-14
    # is the annotation's, and the unit that answers WHICH grab area a point
    # falls in answers for those too (CR-430 section 6.3). S-293 is the
    # highlight box's frame, S-291 the comment box's leader line and S-292 its
    # line end -- the three GR-14 rows the older editions had no value for.
    # CR-555: S-363 is GA-24's margin, the grab area of the dots that end a
    # dependency line whose far end is not in view (table T-303's EL-9); it
    # is a row of table T-266 like the rest, so it rides the same constant.
    # CR-558: S-373 (the shortest side of a highlight box that still has a
    # midpoint grab point, HB-10 / HB-11) is NOT here: the geometry decides it
    # once, onto HighlightGeometry.hasSideHandles, and the hit test and the
    # renderer both read that answer (NOT_STORED_HIGHLIGHT_HANDLE_SIZES).
    'NOT_STORED_SIZES': (['S-250', 'S-251', 'S-252', 'S-253', 'S-254', 'S-255',
                          'S-256', 'S-257', 'S-258', 'S-259', 'S-260', 'S-261',
                          'S-262', 'S-263', 'S-264', 'S-265', 'S-266', 'S-267',
                          'S-268', 'S-269', 'S-270', 'S-271', 'S-272', 'S-273',
                          'S-274', 'S-275', 'S-276', 'S-277', 'S-278', 'S-279',
                          'S-280', 'S-281', 'S-282', 'S-283', 'S-284', 'S-285',
                          'S-286', 'S-287', 'S-288', 'S-289', 'S-290',
                          'S-137', 'S-230', 'S-293', 'S-291', 'S-292',
                          'S-363'],
                         ARRIVES_AS_ARGUMENT),
    'NOT_STORED_HIGHLIGHT_HANDLE_SIZES': (['S-373'], DRAWN_WITH_WHERE_IT_STANDS),
    'NOT_STORED_LIMITS': (['S-94', 'S-95'], ARRIVES_AS_ARGUMENT),
    'NOT_STORED_PANEL_DIVIDER_SIZES': (['S-134'], READ_WHERE_THE_FRAME_STANDS),
    # ⛔ S-135a ALONE, AND S-143 IS NOT WITH IT ANY MORE. Both rows are the
    # palette's, but the seam is not the same one: S-135a is a height UF-65
    # carries on the description it builds, and S-143 is a line the DRAWING
    # side lays between the groups -- see the paragraph above
    # DRAWN_INSIDE_THE_COMMAND_PALETTE. ⚠️ While the two shared a constant,
    # S-143 stood in a file that could not draw with it and that the drawing
    # side may not import.
    # ⭐ S-216 JOINS S-135a RATHER THAN OPENING A CONSTANT OF ITS OWN, and
    # the subject is the same one: both are values UF-65 reads where it stands
    # to build ONE description of ONE surface, and neither crosses a contract.
    # S-135a is the band's height, S-216 is how many milestone glyph entrances
    # stay out of the fold FR-053 (MUST) puts the rest behind. ⚠️ A count in a
    # constant named SIZES is not new: NOT_STORED_HELP_SIZES holds S-202, the
    # number of help columns, beside a share of the window.
    'NOT_STORED_COMMAND_PALETTE_SIZES': (['S-135a', 'S-216'], READ_WHERE_IT_STANDS),
    'NOT_STORED_PALETTE_GROUP_RULE_SIZES': (['S-143'],
                                            DRAWN_INSIDE_THE_COMMAND_PALETTE),
    # CR-652: NOT FOLDED INTO THE LINE ABOVE nor into each other -- one
    # constant per consuming SUBJECT. S-488 is how many entrances one group
    # lays in a row (FR-053), S-489 is the armed-name label's font size
    # (IC-54). Both are drawn inside the palette by command-palette-drawing.ts.
    'NOT_STORED_PALETTE_ROW_CAP': (['S-488'], DRAWN_INSIDE_THE_COMMAND_PALETTE),
    'NOT_STORED_ARMED_LABEL_SIZES': (['S-489'], DRAWN_INSIDE_THE_COMMAND_PALETTE),
    # CR-787: S-602 .. S-606 are the default widths of the other contents the
    # panel shows (JDG-2466); `frame-run.ts` picks one by what is shown.
    'NOT_STORED_PROPERTIES_PANEL_SIZES': (['S-171', 'S-602', 'S-603', 'S-604', 'S-605', 'S-606'], READ_WHERE_IT_STANDS),
    # NOT FOLDED INTO THE LINE ABOVE. S-248 is the least width FR-052 lets the
    # properties panel be drawn at, and TWO units read it that may not import
    # one another (Chapter 5.3): the translator stops the held boundary there,
    # and `frame-run.ts` opens a document whose S-80 is below it at S-171.
    # One name printed into both, as NOT_STORED_SCROLLBAR_SIZES is; folding it
    # into the line above would hand the translator S-171, which it never reads.
    'NOT_STORED_PROPERTIES_PANEL_FLOOR': (['S-248'], READ_WHERE_IT_STANDS),
    # ⛔ THE FLOOR UNDER THE SCROLLBAR AND NOT ITS THICKNESS. FR-051 forbids
    # the thickness to be a setting -- it is measured off the environment at
    # BO-1 -- and S-205 is the least this tool will draw whatever that
    # measurement says, because a host with overlay scrollbars answers 0 and
    # half of 0 is 0 (DFC-115).
    # ⭐⭐ AND IT IS WRITTEN INTO TWO UNITS, which is the bargain S-218 already
    # stands on a few entries below: one manuscript row read by two units that
    # may not import one another. `frame-loop.ts` floors the LANE'S THICKNESS
    # with it at BO-1, and `screen-frame.ts` floors the GRIP'S LENGTH with it
    # for GR-21 of table T-023d -- "make `S-205` the lower bound of the length (MUST)",
    # which that row states is the same number on purpose "so that the smallest grip is a square".
    # ⛔ The Adapter may not import the Framework file the block
    # already stood in (Chapter 5.3), and ⛔ the lane's own thickness may not be
    # substituted for it: that thickness is at least S-205 and usually more, so
    # flooring at it would make the grip longer than the fraction GR-21 fixes.
    # ⭐ ONE NAME AND NOT TWO, unlike S-218: there the two constants hold
    # DIFFERENT row sets for different subjects, and here both hold {S-205} for
    # the one subject table T-206's row names -- the least a scrollbar is drawn
    # at. Two names for one set would be the invented distinction.
    'NOT_STORED_SCROLLBAR_SIZES': (['S-205'], READ_WHERE_THE_FRAME_STANDS),
    # CR-929 (DFC-3594): the two lengths the fixed-span picture (IX-12) is laid
    # out with in place of what the screen measures -- S-655 is the App Header
    # band's height (instead of IMPS-1759's reading) and S-656 the strip right
    # of the Task Group Lanes (instead of IMPS-2084's). IX-13 holds the rule.
    # Read only by `export-scene.ts`, which builds that picture.
    # ⛔ NOT FOLDED INTO NOT_STORED_SCROLLBAR_SIZES, though S-656 and S-205 are
    # both 8 today: S-205 is the least a scrollbar is drawn at on the screen and
    # S-656 is the picture's strip, and table T-206's note on S-656 forbids the
    # two to share a row -- one constant would hand each subject the other's
    # value the day one of them is chosen again.
    'NOT_STORED_SPAN_PICTURE_SIZES': (['S-655', 'S-656'], READ_WHERE_IT_STANDS),
    # CR-661: the band U-67 (TV-11). S-497 is its height, which the shell
    # takes off the top of the Schedule Canvas, and S-498 its text size, which
    # the surface draws with. One name printed into both units, as
    # NOT_STORED_SCROLLBAR_SIZES is -- neither may import the other's.
    # CR-721: IX-11 no longer writes a caption into the picture, so the image
    # exporter is no longer a unit it is printed into.
    'NOT_STORED_SCHEDULE_FILTER_BAR_SIZES': (['S-497', 'S-498'], READ_WHERE_THE_FRAME_STANDS),
    # ⛔ NOT FOLDED INTO THE LINE ABOVE. S-171 is the panel's own width and
    # stands where the frame is laid out; S-199 is the room ONE control needs
    # beyond its value, and FR-006 (MUST) makes the side that ESTIMATES carry
    # it across -- which is `properties-panel.ts`. One shared constant would
    # hand each unit the other's value.
    # CR-754: S-589 / S-590 are the room a date and a date-and-time entry
    # need (FR-006); the same estimating side reads them beside S-199.
    'NOT_STORED_PROPERTY_CONTROL_SIZES': (['S-199', 'S-589', 'S-590'], READ_WHERE_IT_STANDS),
    'NOT_STORED_TASK_GROUP_CONTROL_SIZES': (['S-140', 'S-313'], DRAWN_WITH_WHERE_IT_STANDS),
    # ⛔ NOT FOLDED INTO THE LINE ABOVE, though both land in task-group-panel.ts
    # and both are terms of the same subtraction: one constant per consuming
    # SUBJECT, and the subject differs. S-140 is the room the row CONTROLS keep
    # (HF-6 of table T-051 lays them over the name, so it is 0); S-138 and S-218
    # are the room the GRAB STRIP keeps, and HF-15 states outright that the
    # strip is "a mark that points at a place to grab, not an entrance to press" -- not a control at all.
    # ⛔ S-218 IS NOT S-141, although both are 4px: S-141 is the gap between a
    # shape and its entrance FRAME (FR-029), and table T-206's own row for S-218
    # refuses that reading in as many words.
    'NOT_STORED_TASK_GROUP_GRAB_ROOM_SIZES': (['S-138', 'S-218'],
                                       SUBTRACTED_WHERE_IT_STANDS),
    # ⭐ CR-911 (JDG-4743, BGQA80 question 1): S-652 and S-653 are the half-width
    # and full-width coefficients IMPS-1967 hands FR-093's one formula when it
    # judges and cuts a task group name in the panel. ⛔ NOT FOLDED INTO
    # NOT_STORED_LABEL_SIZES, though S-650 is S-653's counterpart there: one
    # constant per consuming SUBJECT, and that one is the name label's, printed
    # into schedule-layout.ts -- IMPS-1967 forbids the panel those coefficients.
    # ⛔ Nor into the two lines above: those are rooms subtracted from the panel
    # width, and these are what the name's width is estimated with. ⭐ The
    # ground is the eighth: what they settle is where the name is cut, EP-3 of
    # table T-076 draws the panel's cut label into the exported picture, and the
    # screen and the export read the same cut.
    'NOT_STORED_TASK_GROUP_NAME_SIZES': (['S-652', 'S-653'],
                                         DRAWN_ON_THE_SCREEN_AND_IN_THE_EXPORT),
    # S-243 joins the three because the one unit that draws every entrance
    # draws the Task Group Panel's too: FR-029 (MUST) gives an entrance on that
    # panel the gap S-243 instead of S-141, and the box and frame line stay.
    'NOT_STORED_ICON_SIZES': (['S-138', 'S-141', 'S-237', 'S-243'],
                              DRAWN_WITH_WHERE_IT_STANDS),
    # ⭐ THE THREE ROWS AN ENTRANCE'S OUTER WIDTH IS COMPOSED OF, READ WHERE
    # THE FLOOR IS WORKED OUT. FR-029 (MUST) states that width as the box
    # (S-138) plus the gap (S-141) and the frame's line (S-237) on each side,
    # and FR-039's floor under the DRAWN Task Group Panel is four of them times
    # S-235, beside one grab strip of S-138 times S-235.
    # ⛔ THE OUTER WIDTH IS NOT A ROW AND MAY NOT BECOME ONE: FR-029 (MUST NOT)
    # forbids that px number a place in table T-206, because a table holding
    # both the terms and their sum lets one of them be corrected alone. ⇒ The
    # sum is composed in the unit, out of these three rows, and the day any
    # term moves the floor moves with it.
    # ⛔ NOT FOLDED INTO NOT_STORED_ICON_SIZES ABOVE, although that constant
    # holds two of the same rows: one constant per consuming UNIT, and that one
    # belongs to the Framework unit that DRAWS an entrance while this one
    # belongs to `screen-regions.ts`, which draws nothing and works out a
    # width. ⚠️ S-237 NOW STANDS IN BOTH CONSTANTS. The drawing side used to
    # carry its border as a raw `1px` in its own CSS, and the note here said
    # that the day it read the row instead, the row would join ITS constant
    # rather than this one moving. That day came: `dom-screen-surface.ts` draws
    # the entrance's frame from S-237 x S-235, so the row joined there too.
    # ⭐ IT STANDS IN `screen-regions.ts`, the bottom of the layout engine:
    # the floor belongs where the drawn settings are made, and that unit
    # imports `document-settings.ts` alone, so no import cycle is opened.
    # S-243 AND NOT S-141 SINCE CR-414: every entrance this unit composes sits
    # on the Task Group Panel (HF-1's lattice for LF-16's reserve, four task group
    # controls for FR-039's floor), and FR-029 (MUST) gives those the gap S-243.
    'NOT_STORED_ENTRANCE_SIZES': (['S-138', 'S-237', 'S-243'],
                                  READ_WHERE_IT_STANDS),
    # CR-890: the dot IMPS-1068 draws at the top right of IC-20 while the Agent
    # API is on and the page is not linked to GoodRelax Scheduler Relay. ⛔ NOT FOLDED INTO
    # NOT_STORED_ICON_SIZES: that constant composes every entrance's box, gap
    # and frame, while S-647 is a mark one entrance lays over its shape.
    # Drawn with the entrance, which no export draws (EP-1, EP-4).
    'NOT_STORED_AGENT_API_DOT_SIZES': (['S-647'], DRAWN_WITH_WHERE_IT_STANDS),
    # ⭐ THE FRAME AROUND THE CHART, FIXED AT TWO THIRDS. S-235 is what FR-051
    # and FR-053 (MUST) draw the `App Header` and the `Command Palette` at, and
    # what FR-029 (MUST) multiplies an entrance's box (S-138) and gap (S-141) by
    # ON EVERY SURFACE. ⛔ The display scale (S-234) is NOT applied to any of it
    # -- DS-6 and DS-7 of table T-252 say so in as many words.
    # ⭐⭐ IT IS WRITTEN INTO THREE UNITS, on the bargain S-225 / S-226 already
    # stand on a few entries below: EP-1 of table T-076 (MUST) has the screen and
    # the export read ONE row for the title's size and inset, and FR-051 (MUST)
    # multiplies that same pair by this row -- so the export has to reach it too.
    # ⛔ A second value in the exporter is what EP-1 (MUST NOT) forbids.
    # ⭐ THE THIRD IS `screen-regions.ts`, and FR-039's floor is why: the floor
    # under the drawn Task Group Panel is the grab strip and four entrances
    # multiplied by THIS row rather than by the display ratio (DS-7 of table
    # T-252 keeps the display scale off both), and it is worked out where the
    # drawn settings are made. ⛔ That unit may not import the Adapter or the
    # Framework one this row already stands in (Chapter 5.3).
    'NOT_STORED_CHROME_SCALE': (['S-235'], DRAWN_ON_THE_SCREEN_AND_IN_THE_EXPORT),
    # CR-916 (IMPS-1253): the head run's right gap and the two coefficients that
    # estimate the folded count's width stand where the drawn settings are made,
    # so the floor under the drawn Task Group Panel is known before anything is
    # drawn and is the same for the screen and the export. ⛔ Not measured in a
    # browser: the floor is needed before the first frame.
    'NOT_STORED_PANEL_HEAD_RUN_SIZES': (['S-313', 'S-652', 'S-653'], DRAWN_ON_THE_SCREEN_AND_IN_THE_EXPORT),
    # ⭐ THE SAME GAP, ON THE SIDE THAT DRAWS IT. S-218 stands twice because two
    # units read it and neither may import the other (Chapter 5.3): the Adapter
    # SUBTRACTS it before cutting the name and this unit LAYS it between the
    # strip and the name. ⛔ Two hand-typed 4s would be the copied value rule 03
    # section 1 forbids; two readings of one generated row are not -- what the
    # rule forbids is a value with two homes, and its home is table T-206.
    # ⛔ NOT FOLDED INTO NOT_STORED_ICON_SIZES: that constant is an ENTRANCE's
    # shape (S-138's box, S-141's inner gap and S-237's frame line), and GR-20
    # is no entrance.
    'NOT_STORED_TASK_GROUP_GRAB_STRIP_SIZES': (['S-218'], DRAWN_WITH_WHERE_IT_STANDS),
    # ⛔ NOT FOLDED INTO THE LINE ABOVE, though both land in
    # dom-screen-surface.ts: one constant per consuming SUBJECT. S-138, S-141
    # and S-237 are the box an ENTRANCE is drawn in; S-213 is the band a TASK GROUP is
    # marked with -- HF-18's holding mark and HF-15's insertion line and its ring -- and the
    # settings row itself states that those two bands are one number.
    'NOT_STORED_TASK_GROUP_BAND_SIZES': (['S-213'], DRAWN_WITH_WHERE_IT_STANDS),
    # CR-772: S-599 is how far the copy of a carried task group sits right of
    # and below the pointer (HF-15's fourth drawing). NOT folded into the band
    # line above: one constant per consuming SUBJECT, and this subject is the
    # carried copy, not a line drawn on the panel.
    'NOT_STORED_TASK_GROUP_GRAB_COPY_SIZES': (['S-599'], DRAWN_WITH_WHERE_IT_STANDS),
    # CR-789: S-620 is the outer size of the ring at the left end of the drop
    # line (HF-15). NOT folded into the band line: the ring's stroke IS S-213,
    # read from that constant; this subject is the ring's size alone.
    'NOT_STORED_TASK_GROUP_DROP_RING_SIZES': (['S-620'], DRAWN_WITH_WHERE_IT_STANDS),
    # THE SAME ROW, ON THE SIDE THAT DRAWS IT (seam S-9 of CR-541). S-313 stands
    # in NOT_STORED_TASK_GROUP_CONTROL_SIZES for task-group-panel.ts, which measures the
    # controls, and here for task-group-panel-drawing.ts, which lays the nearest
    # one in from the panel's right edge (HF-4 of table T-051); neither unit may
    # import the other (Chapter 5.3), so both read one generated row -- the
    # bargain S-218 already stands on. NOT folded into the lines above: one
    # constant per consuming SUBJECT, and this subject is the controls' inset.
    'NOT_STORED_TASK_GROUP_CONTROL_EDGE_SIZES': (['S-313'], DRAWN_WITH_WHERE_IT_STANDS),
    # ⛔ NOT FOLDED INTO THE LINE ABOVE EITHER, though it lands in the same
    # file: S-213 is a BAND drawn on a task group's edge and these two are how faint a
    # GROUND laid under something is, which is the subject S-214's own row
    # names ("how faint a state is shown on the ground").
    # ⭐ AND THE TWO ARE ONE SUBJECT, which is why they share a constant where
    # S-213 could not join them. S-215's own note says it exists to be READ
    # AGAINST S-214 -- "keep a separate value darker than `S-214` ... they cannot be told apart at the same strength"
    # -- so the pair is a single scale of state grounds with two steps on
    # it, and four rows read it: FR-029 (the entrance under the pointer),
    # FR-098 (the pinned task group) and OP-17 of table T-024a (the Drop Cue,
    # CR-727) take S-214, and HF-15 of table T-051 (the task group a hand is
    # holding) takes S-215.
    'NOT_STORED_STATE_GROUND_PERCENTS': (['S-214', 'S-215'],
                                         DRAWN_WITH_WHERE_IT_STANDS),
    # ⭐ FR-036's help, whose share of the screen and whose column count are
    # both the drawing side's to apply: the share is of the window, which is
    # the environment's own measure, and the columns are a layout. ⛔ Not
    # folded into the line above -- one constant per consuming SUBJECT.
    # ⭐ CR-551: S-339 (IN-7's inset of a tooltip from the window edge), and
    # S-334 / S-340 (DC-3's readout text factor and its px floor) join S-204,
    # the tooltip's text factor, because the one unit that draws them all is
    # tooltips-drawing.ts, which reads this constant already -- the readout is
    # drawn by the tooltip drawer, and S-334 is stated as S-204's half.
    # CR-574: S-436 is the gap between an entry's text and its assignment (an
    # em ratio, FR-036) and S-437 the rule between the help's title row and its
    # body; both are drawn by the help's own drawing unit beside S-201 .. S-204.
    # CR-622: S-457 (the room inside and around a block's frame) and S-458 (the
    # floor under a column's width) are the help's layout, em ratios like S-436.
    # CR-625: S-460, how far below the pointer's point a tooltip stands (IN-7),
    # joins S-339, IN-7's inset from the window edge, read by tooltips-drawing.ts.
    # CR-621: S-423 / S-424 (the floor under a window's width and height) and
    # S-426 (the strip a window's edge is held by, GR-25) are rows of table
    # T-335, which FR-036 holds for the help, the search panel, the Delay
    # Diagnostics Report and the Resource List alike. They ride this
    # constant, as S-475 .. S-481 ride the search panel's (CR-639): every
    # window is drawn by this file's drawing units, and a constant of their own
    # would stand unread until the code wave draws them -- noUnusedLocals
    # refuses an unread const and check 30 an exported copy nobody imports.
    # CR-628: S-459, the repository's address, which the help's copyright line
    # (FR-069) and the App Header's Branding (BR-4 of table T-349) both open;
    # both are drawn on this side. A string, as S-350 is in notifications.ts.
    # CR-793: S-621 / S-622, the width and the line cap of the task tooltip's
    # note (TL-14), which tooltips-drawing.ts draws beside S-339.
    'NOT_STORED_HELP_SIZES': (['S-201', 'S-202', 'S-203', 'S-204', 'S-334',
                               'S-339', 'S-340', 'S-436', 'S-437',
                               'S-457', 'S-458', 'S-460',
                               'S-423', 'S-424', 'S-426',
                               'S-459', 'S-621', 'S-622'],
                              DRAWN_WITH_WHERE_IT_STANDS),
    # FR-088's Holiday Settings list (table T-257, CR-406; moved there from
    # FR-099 by CR-722): the text factor RR-1 reads and the rule width RR-5 reads. Not folded into the help line above -- one
    # constant per consuming SUBJECT. S-241 is NOT S-237 / S-143 although all
    # three are 1px: the row's own note forbids sharing them.
    'NOT_STORED_HOLIDAY_SETTINGS_LIST_SIZES': (['S-240', 'S-241'],
                                         DRAWN_WITH_WHERE_IT_STANDS),
    # CR-681 decision 6: how a wheel turn is counted -- one line (S-514), one
    # notch in pixels (S-515), one notch in lines (S-516). Table T-023's
    # closing rule (MUST NOT) forbids each surface its own line, so one name
    # is printed into both units that count a turn: the input source (the
    # schedule) and the surface (the Holiday Settings list, RR-3). Neither may
    # import the other's, as NOT_STORED_SCHEDULE_FILTER_BAR_SIZES.
    'NOT_STORED_WHEEL_UNITS': (['S-514', 'S-515', 'S-516'], READ_WHERE_IT_STANDS),
    # CR-685: the gap between two format buttons of the Save As Dialog (FR-096).
    'NOT_STORED_EXPORT_CHOOSER_SIZES': (['S-517'], DRAWN_WITH_WHERE_IT_STANDS),
    # CR-727: the rim of the Drop Cue (U-68, OP-17 of table T-024a). Not folded
    # into NOT_STORED_STATE_GROUND_PERCENTS: S-214 is how faint the cue's ground
    # is laid and is read from there; this is the line around it, one constant
    # per consuming SUBJECT.
    'NOT_STORED_DROP_CUE_SIZES': (['S-553'], DRAWN_WITH_WHERE_IT_STANDS),
    # CR-571: the search panel's default width and height as ratios of the
    # Schedule Canvas (FR-151 SV-9). One constant per consuming SUBJECT, beside
    # the roster's, its sibling floating surface. `dom-screen-surface.ts` reads
    # it where it places the panel (searchWindowBoxOf).
    # CR-629: S-425 (the floor under a column's width, SV-18 / RW-9), S-465
    # (the strip either side of a column boundary, GR-28) and S-466 .. S-474,
    # the default widths of SQ-1 .. SQ-9 of table T-331. S-423 / S-424 / S-426
    # went to NOT_STORED_HELP_SIZES with the rest of table T-335 (CR-621).
    # S-427 still holds no value and S-428 is read by the use case that jumps
    # (search-tasks.ts), so neither is here -- S-428 has its own constant below.
    # CR-639: S-475 .. S-481, the default widths of the Delay Diagnosis
    # Report's table columns DT-1 .. DT-7 (RW-9 of table T-346, SV-18 as for
    # the search panel). The window is drawn as the search panel's sibling
    # with its view (FR-134), so the rows join this constant, which
    # dom-screen-surface.ts already reads -- a constant of their own would
    # stand unread until the window is drawn, and noUnusedLocals refuses it.
    # Provisional: OPQ-14
    # DFC-1770: S-428, the room SJ-6 of table T-332 leaves between the view's
    # left edge and where a jump lands. One constant per consuming SUBJECT:
    # the jump is decided by search-tasks.ts, which reads it where it stands.
    'NOT_STORED_SEARCH_JUMP_INSET': (['S-428'], READ_WHERE_IT_STANDS),
    # CR-728: S-554, how far down the room below the pins SJ-5 of table T-332
    # puts the landed shape's middle. Its own constant, not folded into the
    # inset above: that one is a width read only when a shape is too wide to
    # center (SJ-6), this one is a share of a height read on every jump.
    'NOT_STORED_SEARCH_JUMP_HEIGHT_SHARE': (['S-554'], READ_WHERE_IT_STANDS),
    # CR-728: the landing ring SJ-10 of table T-332 draws around a jumped-to
    # shape -- its gap from the shape (S-555) and its line width (S-556). Drawn
    # by schedule-overlays.ts in ZO-8 (CR-763), which imports this constant from
    # svg-renderer.ts as it does the selection's; the ripple reads the ring's
    # box and width off the same function, so the DOM surface holds neither.
    # CR-763: and the corner radius at the line's middle (S-588).
    'NOT_STORED_JUMP_LANDING_RING_SIZES': (['S-555', 'S-556', 'S-588'], DRAWN_WITH_WHERE_IT_STANDS),
    # CR-728: the ripple of SJ-10 -- how many times it runs (S-557), how long
    # one run lasts (S-558) and how far it spreads on each side (S-559). The
    # DOM surface animates it outside the schedule's SVG, so it alone reads them.
    # CR-763: the ripple starts with the ring's corner (S-588), one row read by
    # both units like S-573.
    'NOT_STORED_JUMP_LANDING_RIPPLE': (['S-557', 'S-558', 'S-559', 'S-588'], DRAWN_WITH_WHERE_IT_STANDS),
    # CR-721: S-425 and the eleven measured columns (S-468 .. S-470, S-474,
    # S-475, S-477, S-479, S-480, S-500 .. S-502) hold the rule "measure" (SV-18)
    # and no number, so they left this constant: the surface measures them.
    # CR-722: S-549 and S-552, the default widths of RQ-2 and RQ-5 of the
    # Resource List's table (RO-9 of table T-370), join for the same reason
    # S-475 .. S-481 did: the window is drawn as the search panel's sibling.
    # S-550 / S-551 hold the rule to measure (SV-18) and stay out. S-496 now names the Visibility
    # column of all three tables (SQ-10, DT-8, RQ-1).
    'NOT_STORED_SEARCH_WINDOW_SIZES': (['S-421', 'S-422', 'S-465',
                                       'S-466', 'S-467',
                                       'S-471', 'S-472', 'S-473',
                                       'S-496', 'S-476', 'S-478',
                                       'S-481', 'S-549', 'S-552', 'S-660'],
                                      DRAWN_WITH_WHERE_IT_STANDS),
    # CR-558: S-372 is the side of the square a selected highlight box's grab
    # points are drawn as. They are drawn in ZO-10 beside the selection frame,
    # bordered at S-174 (FR-016's closing rules of table T-023d), by
    # schedule-overlays.ts, which imports this constant from svg-renderer.ts;
    # a new constant would stand unread until the code wave draws the points,
    # and noUnusedLocals refuses an unread one.
    # CR-559: S-376 is the side of the square drawn on a selected comment
    # box's leader end -- the same kind of mark, drawn by the same unit in the
    # same order (ZO-10) and bordered at the same S-174, so it rides here too.
    'NOT_STORED_SELECTION_SIZES': (['S-174', 'S-175', 'S-178', 'S-372', 'S-376'],
                                   DRAWN_WITH_WHERE_IT_STANDS),
    # ⛔ NOT FOLDED INTO THE LINE ABOVE, though both land in svg-renderer.ts:
    # one constant per consuming SUBJECT, which is the split the notes around
    # this table state. S-174 .. S-178 are the SELECTION's sign and S-194 is
    # the Dual Cursor's own line width -- DC-8 of table T-029a borrows SL-8's
    # rule for the mark and table T-023c's own note keeps the Dual Cursor out
    # of SL-1, so the two are not one subject. ⚠️ S-178 is the Dual Cursor's
    # multiplier (DC-8); a dependency line adds S-447 instead (SL-8, CR-602).
    # It stays with the selection's rows so the export marks do not move.
    # ⛔ NOT FOLDED INTO THE SELECTION LINE EITHER. S-224 is the halo FR-009
    # lays on the dependency line in front, and its subject is the DEPENDENCY,
    # not the selection sign -- the halo is drawn on every line, selected or
    # not, and only the ORDER changes when one is selected. ⭐ Like S-178 it is
    # a multiplier on the line's own width (S-18) rather than a length.
    # CR-555: S-360 .. S-362 join S-224 -- the short line and the three dots
    # table T-303 (EL-7 .. EL-9) draws for a dependency line whose far end is
    # not in view. Their subject is the dependency line too, and EL-15 draws
    # them into an exported picture. They are LENGTHS multiplied by the
    # drawing ratio (DS-3 of table T-252), unlike S-224.
    # CR-555 wave 1a: printed into svg-renderer.ts (S-224, the halo) AND into
    # dependency-route.ts (S-360 .. S-362), because the geometry builds the
    # short line and the dots (seam S-1) and the renderer only draws them.
    'NOT_STORED_DEPENDENCY_SIZES': (['S-224', 'S-360', 'S-361', 'S-362'],
                                    DRAWN_INTO_THE_EXPORTED_PICTURE),
    # CR-602: S-447, the screen-px width a selected or landing dependency
    # line adds to its own width, and its end outlines add to the plan's
    # outline (SL-8, EL-16). ⛔ NOT FOLDED INTO NOT_STORED_SELECTION_SIZES:
    # one constant per consuming subject -- the subject is the EMPHASIS of a
    # dependency line and its ends (a selected line or the landing line), not
    # the selection sign. ⛔ NOT FOLDED INTO NOT_STORED_DEPENDENCY_SIZES
    # either: that one is drawn into an exported picture (EL-15), and these
    # never are (EP-12 of table T-076).
    'NOT_STORED_DEPENDENCY_EMPHASIS_SIZES': (['S-447'],
                                             DRAWN_WITH_WHERE_IT_STANDS),
    # CR-631: S-485, how wide a parent task arrow answers the pointer, and
    # S-486, the dash of an arrow to a derived parent (FR-135). One constant
    # for the one consuming subject, the family arrows, printed into the unit
    # that lays them out (parent-task-arrows.ts); the hit test and the renderer
    # read both off the geometry instead of a copy of their own.
    'NOT_STORED_PARENT_TASK_ARROW_SIZES': (['S-485', 'S-486'],
                                          DRAWN_WITH_WHERE_IT_STANDS),
    # ⭐ CR-551: S-333 (the base date line's width, CU-1 of table T-029) joins
    # S-194: both are the width a line of table T-029 is drawn at, both are
    # drawn by schedule-overlays.ts, which reads this constant already, and
    # EP-6 of table T-076 carries both into an exported picture.
    # CR-576: S-438 (the selected base date line's own width, SL-8) joins
    # S-333 -- the same line, drawn by the same unit, in pixels of its own
    # rather than S-333 times S-178.
    'NOT_STORED_DUAL_CURSOR_SIZES': (['S-194', 'S-333', 'S-438'],
                                     DRAWN_INTO_THE_EXPORTED_PICTURE),
    # ⭐ CR-551: the four numbers FR-013 (MUST) draws the delay mark `(!)` of
    # PM-4 with -- the bar's width against S-24, its lower end, the dot's
    # center and the dot's radius. ⛔ A NEW CONSTANT, not folded into any line
    # of svg-renderer.ts: one constant per consuming SUBJECT, and none of the
    # others is the progress marker's glyph. Read by schedule-task-figures.ts.
    # ⭐ CR-551 (E-42): S-341 joins them -- the symbol's half-height as a ratio
    # of the marker circle's radius, that PM-2's check and PM-3's slash also
    # read (table T-021), not only PM-4's `(!)`. ⛔ No separate marker-size
    # group exists yet, and this group is already schedule-task-figures.ts's
    # one constant for the progress marker's glyph, so S-341 lands here rather
    # than founding a new group of its own.
    # CR-561: the Delay Diagnosis marker glyphs (S-391 .. S-396, table T-315)
    # and the parent label's weight S-399 join their sibling rows of table
    # T-206 here. ⛔ S-397 is NOT here: the bottleneck threshold is no glyph
    # and nothing in this adapter reads it -- see NOT_STORED_BOTTLENECK_THRESHOLD.
    # CR-784: S-601, the arrowhead of PM-1's `(->)`, joins its sibling glyph rows.
    'NOT_STORED_DELAY_MARK_SIZES': (['S-328', 'S-329', 'S-330', 'S-331', 'S-341',
                                     'S-391', 'S-392', 'S-393', 'S-394', 'S-395',
                                     'S-396', 'S-399', 'S-601'],
                                    DRAWN_INTO_THE_EXPORTED_PICTURE),
    # ⭐ CR-561: S-397, the push-out a bottleneck must reach (FR-132), in the
    # one unit that decides what a bottleneck is -- the Schedule unit
    # delay-diagnosis.ts. It stood there as a hand copy while the generator
    # printed the row only into svg-renderer.ts, which never read it. The
    # decision is the reading unit's own and no picture shows a threshold, so
    # it rides SETTLED_WHERE_IT_STANDS, like S-208.
    'NOT_STORED_BOTTLENECK_THRESHOLD': (['S-397'], SETTLED_WHERE_IT_STANDS),
    # ⛔ NOT FOLDED INTO THE LINE ABOVE, though both are a cursor's and both
    # land in svg-renderer.ts. FR-048 (MUST) states in as many words that the
    # two "vertical lines" are different things -- CU-2 measures and the document
    # keeps its two dates, CU-3 follows the hand and keeps none -- and EP-6 of
    # table T-076 puts one in an exported picture and the other out of it. One
    # shared constant would say the two arrive on the same ground, and the
    # paragraph above each is what says the ground.
    # ⭐ The coefficient FR-017 prints the day tier's THIRD line at. ⚠️ NOT
    # A LENGTH -- it is a fraction of the ruler's own font size (S-3), so
    # what it multiplies is known only where the ruler is drawn.
    # ⛔ NOT WITH THE CURSORS ABOVE. Their ground is that the export does
    # not show them; EP-5 of table T-076 draws the ruler INTO an exported
    # picture, so this one is the reader's own for the other reason: the
    # document keeps the DATES and never the width their labels take.
    'NOT_STORED_RULER_WEEKDAY_SIZES': (['S-219'],
                                       DRAWN_INTO_THE_EXPORTED_PICTURE),
    # ⭐ CR-564: the HSL lightness floor and ceiling CV-10 clamps a custom
    # color's actual fill to, so that the derived value never crushes into
    # black or white and loses the hue CV-10 keeps. Read by actualOfCustom,
    # the one function that derives a custom color's actual fill, so the
    # subject is that derivation and not any other svg-renderer.ts drawing.
    'NOT_STORED_CUSTOM_ACTUAL_LIGHTNESS': (['S-415', 'S-416'],
                                           DRAWN_WITH_WHERE_IT_STANDS),
    # CR-683: the numbers table T-366 (FR-041) solves the theme colors with --
    # the shift step and cap (S-520, S-521), the four rows' ratios (S-522 ..
    # S-525) and the ground search's halvings (S-526). Read by the one solve in
    # svg-renderer.ts that colorOf reads, so the screen and the export agree.
    'NOT_STORED_THEME_SOLVE': (['S-520', 'S-521', 'S-522', 'S-523', 'S-524',
                                'S-525', 'S-526'],
                               DRAWN_ON_THE_SCREEN_AND_IN_THE_EXPORT),
    # ⭐ DFC-276: the two numbers EP-1 writes the `Project Title` with, in the
    # unit that assembles an exported picture. ⛔ NOT FOLDED INTO ANY LINE
    # ABOVE -- every one of them is read by a unit that draws the schedule,
    # and these two are read where the CHROME around it is drawn.
    # ⚠️ The screen draws the same title from the same two rows, so this
    # constant is generated a second time into the unit that paints it -- the
    # bargain S-218 already stands on in two units, and what EP-1 of table
    # T-076 asks for.
    # CR-628: S-462 (the Branding seat beside the title, BR-2 of table T-349)
    # and S-463 (the title's weight, FR-039) are read by the screen and the
    # export alike (EP-1); S-461 (the Branding outline, BR-3) is the screen's
    # alone, and rides here because the Branding is drawn beside the title.
    # CR-650: S-490 (the Branding glyph size, BR-1), S-491 (the gap on either
    # side of the divider rule, BR-7) and S-492 (that rule's width) also place
    # the title (BR-2), so the screen and the export read them alike (EP-1).
    'NOT_STORED_DOCUMENT_TITLE_SIZES': (['S-225', 'S-226', 'S-461', 'S-462',
                                         'S-463', 'S-490', 'S-491', 'S-492'],
                                        DRAWN_ON_THE_SCREEN_AND_IN_THE_EXPORT),
    # CR-797: S-623, the weight the Delay Diagnosis Report's Re-diagnose word
    # (IC-168, RW-3) is drawn at. NOT folded into the title's line above -- its
    # note forbids sharing S-463, and search-window-drawing.ts draws the word.
    'NOT_STORED_RE_DIAGNOSE_WEIGHT': (['S-623'], DRAWN_WITH_WHERE_IT_STANDS),
    # ⭐ The eight lengths FR-006's fields are drawn at, and the two
    # coefficients its typography is drawn at. ⚠️ THE LAST TWO ARE NOT
    # LENGTHS: S-197 is the panel's text size as a fraction of the host's own
    # base, and S-198 is the item name's as a fraction of THAT -- FR-006 (MUST)
    # states both multiplicands, and neither multiplies fontSizeStepSizesPx.
    # ⛔ NOT folded into
    # NOT_STORED_ICON_SIZES though both land in dom-screen-surface.ts: one
    # constant per consuming SUBJECT, which is the split the note under
    # NOT_STORED_DUMMY_SIZES states. S-138, S-141 and S-237 are an entrance's
    # shape and S-186 .. S-193 are the property fields', and a shared constant
    # would make one of the two paragraphs a lie.
    'NOT_STORED_PROPERTY_FIELD_SIZES': (
        # CR-551: S-335 and S-338 are COUNTS of CV-9's color field (squares
        # on a checker side, swatches in one row), drawn by the same unit.
        # CR-557: S-368 is the same count for the theme-hue field of FR-041
        # (table T-305), drawn in the same swatch box; its own note forbids
        # reading S-338 for it, so it is a key of its own.
        # CR-582: S-440 and S-441 are the rule between the unit and the
        # current height of the min height field (MH-5 of table T-338), drawn
        # by the same unit; their own notes forbid sharing S-190 / S-241.
        # CR-689 retired S-440 / S-441 with MH-5 (the field became three
        # lines) and added S-530 / S-531, the outline round the swatch that
        # holds the color field's value (CV-9).
        ['S-186', 'S-187', 'S-188', 'S-189', 'S-190', 'S-191', 'S-192', 'S-193',
         'S-197', 'S-198', 'S-335', 'S-338', 'S-368', 'S-530', 'S-531',
         # CR-787: S-607, how many choices the two-line list of FO-14 /
         # FO-15 shows before it scrolls, drawn by the same unit.
         'S-607',
         # CR-915: S-189a, the color row's share for its name (IMPS-33),
         # drawn by the same unit beside S-189.
         'S-189a'],
        DRAWN_WITH_WHERE_IT_STANDS),
    # NOT FOLDED INTO NOT_STORED_PALETTE_GROUP_RULE_SIZES though both are one
    # rule's thickness drawn by dom-screen-surface.ts: one constant per
    # consuming SUBJECT. S-143 separates the palette's groups, S-242 separates
    # a confirmation's question from its list (CQ-2 of table T-258), and the
    # row's own note forbids sharing it with S-241 as well.
    'NOT_STORED_CONFIRMATION_RULE_SIZES': (['S-242'], DRAWN_WITH_WHERE_IT_STANDS),
    # ⛔ NOT FOLDED INTO THE LINE ABOVE, though both land in svg-renderer.ts:
    # one constant per consuming SUBJECT, not per file. S-174 to S-178 are the
    # selection frame's and S-180 is the dummy's, and the two paragraphs state
    # different grounds -- a shared constant would make one of them a lie.
    # ⭐ The one gap the name label of a line-only shape is lifted by. ⛔ NOT
    # folded into any constant above: one per consuming SUBJECT, and this one
    # is read by the unit that PLACES the label rather than by one that paints
    # a mark over it. Its ground is the sixth, for the reason written there.
    # S-233 (CR-380 decision 11) rides the same constant because PI-5 of table
    # T-064 hands both rows over and OC-10 reads both to count the label's
    # height. Its reason for not being kept is its own row's note in table
    # T-206 (the document holds no typeface), not the sixth ground's.
    # ⭐ CR-551: S-325 rides the same constant. FR-002 (MUST) measures the
    # planned dates at the name's size times S-325 for T-273's fit and OC-1,
    # and this is the unit that measures them; the renderer draws the dates'
    # <tspan> at the same factor and reads it from this unit's public entry.
    # ⭐ CR-909: S-650 (the full-width coefficient of FR-093) and S-651 (the
    # room OC-1 adds after the name label's right end) ride the same constant.
    # This is the unit that estimates and places the label, and both rows'
    # notes give S-233's reason for not being kept (the document holds no
    # typeface).
    'NOT_STORED_LABEL_SIZES': (['S-196', 'S-233', 'S-325', 'S-650', 'S-651'],
                               DRAWN_INTO_THE_EXPORTED_PICTURE_FROM_THE_SHAPE),
    # ⭐ CR-551: FR-055's fit leaves S-332 of the Task Group Lanes's width free on each
    # side. ⛔ A NEW CONSTANT: its subject is the fit, which fitZoom in
    # fit-zoom.ts carries out, and no line above is the fit's.
    'NOT_STORED_FIT_MARGIN': (['S-332'], READ_WHERE_IT_STANDS),
    # ⭐ CR-565: the one place the address of the latest version lives.
    # FR-073 (MUST NOT) forbids copying it into a word; the words carry
    # {downloadUrl} and notifications.ts, which fills every reason word, puts this
    # row there. not_stored_cell reads the whole-cell code span as the value.
    # CR-851: S-638, the converter's place on that page, fills {converterUrl}
    # of RS-91 (JDG-3306, JDG-3307) in the same unit for the same reason.
    'NOT_STORED_DOWNLOAD_ADDRESS': (['S-350', 'S-638'], READ_WHERE_IT_STANDS),
    # CR-905 (JDG-4703, AV-3): GoodRelax Scheduler Relay's readSchema refuses an older major with
    # grsJsonVersionTooOld and adds the converter's place, the same value RS-91
    # fills. The relay bundle imports nothing of the page's units, so the row
    # stands again in a relay unit, relay-page-admission.ts (CR-921).
    'NOT_STORED_RELAY_CONVERTER_ADDRESS': (['S-638'], READ_WHERE_IT_STANDS),
    # CR-922 (IMPS-2114): how long GoodRelax Scheduler Relay waits for the page's answer. Only
    # the relay waits, and the document does not hold the relay's clocks.
    'NOT_STORED_RELAY_CALL_DEADLINE': (['S-654'], READ_WHERE_IT_STANDS),
    # CR-748: the address of the about page, which the help's link above the
    # basics block opens with the help's language (FR-036). It stands in the
    # unit that builds the help's values, open-modals.ts, as S-350 stands in
    # notifications.ts.
    'NOT_STORED_ABOUT_ADDRESS': (['S-583'], READ_WHERE_IT_STANDS),
    # CR-979: the least width of the Difference Review Dialog and the room kept
    # around it (IMPS-2383), which the unit that derives its bounds reads.
    'NOT_STORED_DIFFERENCE_REVIEW_SIZES': (['S-670', 'S-671'], READ_WHERE_IT_STANDS),
    # CR-979: how many rows the list keeps before it scrolls alone (IMPS-2382).
    # Only the unit that measures the drawn list can count them.
    'NOT_STORED_DIFFERENCE_REVIEW_ROW_FLOOR': (['S-672'], READ_WHERE_IT_STANDS),
    # CR-699 (JDG-1693): the address of the latest published GRS JSON schema.
    # DR-4 makes the writer put it as the first key of every written document,
    # so it stands in the one unit that writes GRS JSON text (json-codec.ts).
    # The schema's $id and the startup documents read the same row through
    # not_stored_string, so the address is typed nowhere else.
    'NOT_STORED_SCHEMA_ADDRESS': (['S-540'], READ_WHERE_IT_STANDS),
    # CR-663: the cap on the names TL-7 of table T-348 writes on the task
    # tooltip's one assignee line. Only tooltips.ts builds that line.
    'NOT_STORED_TASK_HINT_ASSIGNEE_CAP': (['S-513'], READ_WHERE_IT_STANDS),
    # S-247 (CR-421) rides the same constant: DM-3 of table T-240 draws the
    # dummy at the marker's diameter times S-247, capped by S-180, and the
    # row's own note gives S-180's reason for not being kept.
    # CR-756 adds S-585: while time of day is shown, DM-3 draws the dummy at
    # the larger of the mark's width and the width S-585 minutes take on the
    # time axis, so the unit that solves the band reads the minutes too.
    'NOT_STORED_DUMMY_SIZES': (['S-180', 'S-247', 'S-585'], DRAWN_FOR_THE_SCREEN_ALONE),
    # CR-756 (JDG-2108): the actual a dummy starts while time of day is shown
    # is S-585 working minutes long (GO-6, GO-9, PV-1). One manuscript row,
    # printed into the use-case unit that writes that actual.
    'NOT_STORED_DUMMY_ACTUAL_MINUTES': (['S-585'], READ_WHERE_IT_STANDS),
    # CR-556: the deadline mark's three ratios to the marker's diameter
    # (DA-2 of table T-304, FR-045) -- the arrowhead's width and height and
    # the shaft's width. CR-885: the box height's ratio to the diameter
    # (S-644) and the halo's ratio to the box height (S-645, DA-3); the three
    # older ratios now multiply the box height, not the diameter. A NEW CONSTANT: one constant per consuming SUBJECT,
    # and none of the others is the deadline mark. EP-5 of table T-076 draws
    # the mark into an exported picture. Printed into schedule-layout.ts (OC-9
    # counts the arrowhead's width) and task-figures.ts (the outline).
    # WARNING: until the code wave reads it there, each copy is an unread
    # const that noUnusedLocals refuses -- the reader lands in the same code
    # wave as the mark (CR-556 section 8).
    'NOT_STORED_DEADLINE_MARK_SIZES': (['S-365', 'S-366', 'S-367', 'S-644', 'S-645'],
                                       DRAWN_INTO_THE_EXPORTED_PICTURE),
    # CR-888: the width of the mark drawn before a name pulled to the left
    # edge (IMPS-2043 of table T-444, FR-109), as a ratio to the marker's
    # diameter. A NEW CONSTANT: one constant per consuming SUBJECT, and the
    # pulled name's mark is none of the others -- S-366 holds the same 0.5
    # for the deadline mark's head and is not reused (CR-888 section 0.2).
    # IMPS-2041 draws the mark into an exported picture. Printed into
    # task-figures.ts, the one unit that solves the pull's width (IMPS-2034)
    # and the mark's box; the renderer reads the box, never the ratio.
    'NOT_STORED_PULLED_NAME_MARK_SIZES': (['S-646'],
                                          DRAWN_INTO_THE_EXPORTED_PICTURE_FROM_THE_SHAPE),
    # CR-588: the dash pattern of the pre-change plan's outline (BL-3 of table
    # T-339, FR-015) -- a pair, drawn length and gap, not scaled by the zoom.
    # A NEW CONSTANT: one constant per consuming SUBJECT, and none of the
    # others is the pre-change outline. FR-080 carries the overlay into an
    # exported picture. Printed into svg-renderer.ts beside the delay mark and
    # published for schedule-task-figures.ts, which draws the outline parts
    # (CR-588 section 5, S-2). WARNING: until the code wave imports it, check
    # 30 reports an exported copy nobody imports.
    'NOT_STORED_BASELINE_OUTLINE_SIZES': (['S-444'],
                                          DRAWN_INTO_THE_EXPORTED_PICTURE),
    'NOT_STORED_REPEAT_TIMES': (['S-172', 'S-173'], TIMED_WHERE_IT_STANDS),
    # ⭐ How long SE-3 of table T-260 keeps the display scale message. ⚠️ Not
    # folded into NOT_STORED_REPEAT_TIMES though both are times counted off
    # the clock in frame-loop.ts: one constant per consuming SUBJECT, and those
    # two are how long a held entrance waits (CR-411).
    'NOT_STORED_SCALE_MESSAGE_TIMES': (['S-244'], TIMED_WHERE_IT_STANDS),
    # ⭐ How long NT-2 of table T-037 keeps a notification whose display is
    # autoDismiss (table T-233, CR-712). ⚠️ Not folded into
    # NOT_STORED_SCALE_MESSAGE_TIMES though both are counted off the clock in
    # frame-clock-wakes.ts: SE-5 says the scale message is no notification, so the
    # two are different SUBJECTS.
    'NOT_STORED_NOTIFICATION_TIMES': (['S-542'], TIMED_WHERE_IT_STANDS),
    # ⛔ A COUNT OF ENTRIES AND NOT A LENGTH OF TIME. FR-102 (MUST) drops the
    # record from the oldest end once S-207 is reached and writes at its head
    # how many were dropped, so what the row bounds is how many happenings the
    # record may hold. ⚠️ Not folded into NOT_STORED_REPEAT_TIMES though both
    # land in frame-loop.ts: one constant per consuming SUBJECT, and those two
    # are how long a held entrance waits.
    'NOT_STORED_INTERACTION_RECORD_LIMITS': (['S-207'], KEPT_WHERE_IT_STANDS),
    # ⭐ THE SIZES OF THE POINTER PICTURES THIS TOOL DRAWS ITSELF (table T-269
    # since CR-430; table T-264's PC-5 before it). They arrive on the sentence
    # DRAWN_UNDER_THE_HAND_ALONE keeps for a row of this shape: a pointer
    # follows the hand, and a picture no hand is over has nowhere to put it.
    # ⚠️ Not folded into any other line of frame-loop.ts: one constant per
    # consuming SUBJECT, and the others are a panel width, times and a count.
    # ⛔ The display scale (FR-039) must not reach any of them -- the closing
    # rule under table T-269 says so of the pictures.
    # ⭐ THE FOUR NEW ROWS JOIN S-249 RATHER THAN OPENING A CONSTANT OF THEIR
    # OWN, because the subject is the one table T-269 names -- the shapes the
    # tool hands the host. S-249 is the side of PK-1 / PK-2 / PK-4, S-294 the
    # slope triangle PK-3, S-295 the two circle diameters PK-5 / PK-6, S-296 the
    # resume arrow PK-9 and S-297 the one border every picture is drawn with.
    # ⛔ The name is kept as it stands: renaming a published constant is a
    # separate decision from carrying rows, and check 30 counts these names
    # against the list in rule 03.
    'NOT_STORED_END_POINTER_SIZES': (['S-249', 'S-294', 'S-295', 'S-296',
                                      'S-297'], DRAWN_UNDER_THE_HAND_ALONE),
    # ⛔ NOT FOLDED INTO ANY LINE ABOVE, and the subject is what keeps it
    # apart: every other row in this file's shell block is a length, a count
    # or a time, and this one is a NAME -- the word FR-020 lays over the Task Group
    # Area while FR-086's entry road does not exist. ⚠️ It is the only row of
    # table T-206 in `src/` whose cell is a `lit`, so its generated type is
    # the literal itself.
    'NOT_STORED_WATERMARK_NAME': (['S-99a'], STORED_WHERE_IT_STANDS),
    'NOT_STORED_ZOOM_STEP': (['S-96'], ARRIVES_AS_ARGUMENT_ZOOM),
    # ⛔ NOT FOLDED INTO THE LINE ABOVE, though both land in the translator:
    # one constant per consuming SUBJECT, and the two do not even arrive the
    # same way -- S-96 is handed in and S-208 is read where it stands, which
    # is what the paragraph above each says.
    # ⭐ S-597 AND S-598 JOIN S-208 BECAUSE THEY ARE ONE SUBJECT: all three are
    # HF-15's grab as the translator carries it, and none is a length the
    # document keeps. S-208 says when carrying starts, S-597 how near the
    # panel's top or bottom edge the panel starts to scroll, and S-598 how fast
    # it scrolls at the edge (CR-772; S-212 left with the axis lock).
    # ⛔ S-211 IS NOT WITH THEM AND CANNOT BE. That row states a STATE (is tier 0
    # folded?) whose value cell is "not folded", not a machine value,
    # so it has no literal to emit; its own note puts it beside S-99g, and the
    # shell holds it the way it holds that one.
    'NOT_STORED_TASK_GROUP_GRAB_SIZES': (['S-208', 'S-597', 'S-598'], SETTLED_WHERE_IT_STANDS),
    # ⛔ NOT FOLDED INTO EITHER LINE ABOVE, though all three land in the
    # translator: one constant per consuming SUBJECT. S-96 is how far one notch
    # steps, S-208 / S-597 / S-598 are HF-15's grab, and S-229 is the FLOOR ON WHAT
    # STAYS VISIBLE that FR-016 turns into the ceiling of the day axis -- three
    # subjects, and a shared constant would make one of the three paragraphs a
    # lie.
    'NOT_STORED_VISIBLE_DAY_FLOOR': (['S-229'], DERIVED_WHERE_IT_STANDS),
    # CR-710 X-26: S-579 is the width of one hour FR-016 turns into the ceiling of
    # the day axis while time of day is shown (24 x S-579 / S-1). A constant of its
    # own beside S-229: the same derivation seam, another subject.
    'NOT_STORED_HOUR_WIDTH_CEILING': (['S-579'], DERIVED_WHERE_IT_STANDS),
    # ⛔ NOT FOLDED INTO THE LINE ABOVE, though both land in the translator and
    # both end in an FR-016 ceiling: S-229 bounds the DAY axis, S-238 / S-239
    # are the step and the tolerance table T-253 searches the ROW axis's band
    # side with. The same seam as S-229: both are ends of a derivation only
    # `taskGroupBandCeilingOf` carries out, and neither may be typed into `src/`.
    # ⛔ S-238 IS NOT S-53 / S-96 although both default to 1.1: the row's own
    # note forbids the two to be shared (S-53 is how fast one notch moves).
    'NOT_STORED_ROW_BAND_CEILING_SEARCH': (['S-238', 'S-239'], DERIVED_WHERE_IT_STANDS),
    # CR-707: S-534 (OP-10's margin at the startup template's left edge) holds
    # no number of its own: its value is S-134 / 2 + S-268 / 2. Both ends of
    # that derivation stand in view-place-choice.ts, the one unit that seats
    # the startup place (CR-921 wave 2b moved it out of view-place.ts), and
    # the row's note forbids typing the sum into src/.
    'NOT_STORED_STARTUP_MARGIN_TERMS': (['S-134', 'S-268'], DERIVED_WHERE_IT_STANDS),
    'NOT_STORED_ZOOM_BOUNDS': (['S-97', 'S-98'], ARRIVES_AS_ARGUMENT_ZOOM),
    # ⭐ THE ONE TYPEFACE LIST EVERY TEXT IS DRAWN IN (CR-419). FR-039 (MUST)
    # draws every text of the screen AND of the exported picture in S-246's
    # list, and (MUST NOT) forbids a surface a list of its own -- so the row is
    # written into the three units that write text: `svg-renderer.ts` (the
    # chart's labels, ruler, watermark and highlight text, which travel into the
    # export inside the chart's SVG), `image-exporter.ts` (the title and task group
    # names the export draws around that SVG), and `dom-screen-surface.ts` (the
    # root every DOM surface inherits from).
    # ⭐ ONE NAME IN THREE UNITS, on the bargain NOT_STORED_CHROME_SCALE stands
    # on: the decision is the ROW, and three readers of one row is what "one
    # list, not one per surface" asks for. ⛔ A second value in any of them is
    # exactly the per-surface list the MUST NOT refuses.
    # ⚠️ The row's own note gives the reason the document does not keep it: the
    # way text is drawn belongs to the product, as S-233's does.
    'NOT_STORED_TYPEFACES': (['S-246'], DRAWN_ON_THE_SCREEN_AND_IN_THE_EXPORT),
    # ⭐ THE WEIGHT OF THE NAME LABEL ALONE (CR-419). FR-039 (MUST) draws the
    # shape's name label (OC-1 of table T-038) at S-245 and (MUST NOT) no other
    # text at that weight. ⛔ NOT FOLDED INTO NOT_STORED_TYPEFACES although both
    # land in `svg-renderer.ts`: one constant per consuming SUBJECT, and the two
    # subjects differ -- the list is every text's, the weight is one label's,
    # and the other two units that carry the list must not carry the weight.
    # ⛔ Nor into NOT_STORED_LABEL_SIZES: that constant stands in the unit that
    # PLACES the label, and a weight is read only where the label is written.
    'NOT_STORED_NAME_LABEL_WEIGHT': (['S-245'],
                                     DRAWN_INTO_THE_EXPORTED_PICTURE_FROM_THE_SHAPE),
    # CR-610: the two lines of the App Header's file status (HS-7 of table
    # T-341, FR-101) -- S-449 the file name above, S-210 the time and size
    # below, each multiplied after S-235. Printed into app-header-drawing.ts,
    # the one unit that draws the two lines. A NEW CONSTANT: one per consuming
    # SUBJECT, and NOT_STORED_DOCUMENT_TITLE_SIZES is the title's.
    'NOT_STORED_FILE_STATUS_SIZES': (['S-210', 'S-449'], DRAWN_FOR_THE_SCREEN_ALONE),
    # CR-904: the width the App Header keeps for the Project Title and the
    # file status beside the Header Commands (IMPS-2091), multiplied after
    # S-235. A NEW CONSTANT: one per consuming SUBJECT -- the width of the
    # title's strip is neither a text size of the file status nor the title's.
    'NOT_STORED_TITLE_STRIP_SIZES': (['S-648'], DRAWN_FOR_THE_SCREEN_ALONE),
    # CR-904: how much of the Task Group Lanes a palette opened expanded may
    # cover before the page opens it minimized (IMPS-2092). Read by the unit
    # that draws the palette, which judges it on the first band notification.
    'NOT_STORED_PALETTE_OPENING_SHARE': (['S-649'], DRAWN_INSIDE_THE_COMMAND_PALETTE),
    # CR-619: the id every file chooser is handed (FR-060). Read where it
    # stands, by the one unit that opens the choosers.
    'NOT_STORED_FILE_CHOOSER_ID': (['S-452'], READ_WHERE_IT_STANDS),
    # CR-947: how long the unit that opens the save chooser reads the opened
    # file before the chooser opens (IMPS-2144).
    'NOT_STORED_OPENED_FILE_READ_DEADLINE': (['S-657'], READ_WHERE_IT_STANDS),
}


def not_stored_cell(cell):
    """One machine value of table T-206, as a TypeScript literal and type."""
    if not isinstance(cell, dict):
        return None
    if 'pair' in cell:
        return ('[%s]' % ', '.join(cell['pair']), 'readonly [number, number]')
    if 'num' in cell:
        return (cell['num'], 'number')
    if 'lit' in cell:
        # CR-619: S-452 states its value already quoted ('grs-files'), so the
        # cell is the literal itself; a second pair of quotes would break it.
        quoted = re.match(r"^'[A-Za-z0-9_-]*'$", cell['lit'])
        if quoted:
            return (cell['lit'], 'string')
        return ("'%s'" % cell['lit'], "'%s'" % cell['lit'])
    # ⭐ A CELL PRINTED AS ONE CODE SPAN AND NOTHING ELSE STATES ITS VALUE IN
    # THAT SPAN. S-246 (CR-419) is the first such row: its value is the CSS
    # `font-family` list `"Yu Gothic UI", "Yu Gothic", ..., sans-serif`, printed in backticks and carrying no `lit`. The span is the
    # same in every edition, so reading it is reading the value, not a guess.
    # ⛔ Only a WHOLE-cell span: a cell with prose around a span (e.g. "same as
    # `S-53`") is not a value, and a span holding a single quote or a backslash
    # could not be carried in the '...' literal written below, so both are
    # refused by returning None and letting the caller stop.
    # ⚠️ Typed `string`, not the literal: a typeface list is not a key anything
    # switches on, and a 60-character literal type would say otherwise.
    spoken = cell.get('ja')
    if isinstance(spoken, str):
        span = re.match(r"^`([^`'\\]+)`$", spoken.strip())
        if span:
            return ("'%s'" % span.group(1), 'string')
    return None


def not_stored_string(row_id):
    """The value of one table T-206 row written as a whole-cell code span.

    CR-699: S-540, the address of the latest published GRS JSON schema, is
    read by three generators -- the schema's $id (erd_json_to_schema.py), the
    startup documents' first key (generate_startup_template.py) and src/
    through NOT_STORED_SCHEMA_ADDRESS. All three go through not_stored_cell, so
    the address has one reading as well as one place.
    """
    doc = json.load(io.open(SETTINGS, encoding='utf-8'))
    block = [b for b in doc['blocks'] if b.get('id') == 'T-206']
    if not block:
        raise SystemExit('settings.json holds no table T-206')
    by_id = {r['id']: r for r in block[0]['rows']}
    if row_id not in by_id:
        raise SystemExit('table T-206 has no row %s' % row_id)
    cell = not_stored_cell(by_id[row_id].get('default'))
    if cell is None or cell[1] != 'string' or not cell[0].startswith("'"):
        raise SystemExit('table T-206 row %s holds no string value' % row_id)
    return cell[0][1:-1]


def pointed_row(cell, everywhere):
    """The row a table T-206 cell NAMES, when it states no value of its own.

    ⭐ S-96 says `S-53` rather than 1.1: the zoom trio is stated once, among
    the drawing settings, and table T-206 records only that the document does
    not keep it. Following the pointer keeps the number in that one place.

    ⚠️ Nothing is guessed. A cell that is not exactly one row ID in backticks
    is left alone, and a row ID that resolves to nothing is an error at the
    call site rather than a silent zero.
    """
    if not isinstance(cell, str):
        return None, None
    named = cell.strip().strip('`')
    if not re.match(r'^S-\d+[a-z]?$', named):
        return None, None
    row = everywhere.get(named)
    if row is None:
        raise SystemExit('table T-206 names row %s, which settings.json has not'
                         % named)
    return named, row.get('default')


NEWLINE = chr(10)

# ---- table T-236: the screen's colors ------------------------------------
#
# ⛔ ONE ROW, TWO CELLS. A color is one decision with two renderings, so the
# light and the dark cell are carried out of the SAME row. Two tables, or two
# constants, could drift apart without anything noticing.
#
# ⭐ THE HUE IS A LETTER, NOT A NUMBER, wherever the row follows the theme.
# S-73 holds themeHue once, and writing 214 into twenty rows is the copied
# value rule 03 forbids -- so the manuscript writes `H` and the consumer
# substitutes. A row whose hue-following column is not the circle mark states its own number and
# is left exactly as written (FR-041: the dependency and progress lines do NOT
# follow the theme).
COLOR_TARGETS = {
    # The chrome: the ground, the ink, the panels, the shadow. Only this unit
    # can paint them, and only this unit can set `color-scheme` (FR-041).
    # ⛔ S-168 AND S-169 (the ink and halo of a label ON A BAR) do not belong
    # here: this unit draws no bar, so it could never use them.
    # ⭐ S-183 STANDS WHERE TABLE T-236 PRINTS IT -- right after S-152, whose
    # pair it takes. The row's own note says the green is the one the table
    # already holds for "in effect now", and FR-029's table T-237 has this unit
    # FILL the armed entrance with it (EN-1), so it is the chrome's after all.
    # ⭐ S-151 IS THE CHROME'S TOO, by the same
    # reading: EN-3 of table T-237 fills a PINNED task group's `Pin Button` with it and
    # HF-6 of table T-051 (MUST) points at that task group. The pin is a task group control
    # this unit draws, not a bar, so the row has a reader on this side as
    # well as on the drawing side (where SL-8's selection frame keeps it).
    # ⛔ Not a second copy -- ONE row of table T-236 read by two units, which is
    # what S-146 / S-147 / S-149 already do below.
    # ⭐ S-231 IS THE TASK GROUP PANEL'S ALONE (DFC-601 / CR-385): the task group's
    # grab strip mark (HF-15, GR-20) is drawn by this unit only, and S-149
    # (the rule) no longer stands in for it -- that is the whole point of the
    # change request (`the grip no longer borrows the rule's color`).
    # ⭐ CR-551: S-336 / S-337 are CV-9's checker squares, which the property
    # panel draws on this side (properties-panel-drawing.ts), so they are the
    # chrome's too.
    # CR-628: S-464, the Branding outline (BR-3 of table T-349), drawn in the
    # App Header on this side; it names S-148 through sameAs.
    # CR-650: S-493, the App Header divider rule (BR-7), names S-149 likewise.
    # CR-657: S-165, the Group Grid Lines color, which FR-042 now has drawn
    # across the Task Group Panel too -- the panel is DOM, so it reads the row
    # here. ONE row read by two units, like S-151 above.
    'SCREEN_COLORS': ['S-146', 'S-147', 'S-148', 'S-149', 'S-150', 'S-231',
                       'S-151', 'S-152', 'S-183', 'S-153', 'S-154', 'S-170',
                       'S-336', 'S-337', 'S-464', 'S-493', 'S-165',
                       'S-503', 'S-161', 'S-162', 'S-326', 'S-327', 'S-663',
                       'S-385', 'S-386', 'S-387', 'S-388', 'S-389',
                       'S-390', 'S-543', 'S-544',
                       # CR-731: the related-task ring's color (RW-13), the same
                       # shape as S-503: one row read by both units.
                       'S-573',
                       # CR-763: the landing ring and ripple's color (SJ-10).
                       'S-587',
                       # CR-876: the notification box's ground, rule and quiet
                       # text (NT-10); the box is DOM, so it reads them here.
                       'S-641', 'S-642', 'S-643'],
    # The schedule itself: bars, the two lines, markers, bands -- and the time
    # ruler, which is drawn on this side too (`_source/components.json` gives
    # SvgRenderer the edge labeled "ruler and task groups" and gives ScreenRenderer no
    # edge to ScheduleLayout at all).
    # ⭐ S-146, S-147 AND S-149 STAND IN BOTH ROSTERS ON PURPOSE. They are the
    # ground, the ink and the rule, and both units draw with them: the chrome
    # paints its own panels and the ruler prints its tiers on a ground of its
    # own. ⛔ Without S-146 on this side the ruler has lines and text and
    # nothing under them, so whatever lies behind the band shows through --
    # and the row's own note in table T-236 says an unpainted ground falls back
    # to the OS default. ⚠️ S-162 and S-169 already carry this color into this
    # constant, but only as their own cells' `sameAs`; nothing here could name
    # the ground itself. ⛔ Two rows would be the drift the note above forbids;
    # ONE row read by two units is not.
    # ⭐ S-148 JOINS THEM, for the same reason and by the same note: the guide
    # cursor (CU-3 of table T-029) is drawn on this side, table T-236 holds no
    # row of its own for it, and the muted neutral is what the table keeps for
    # what is secondary. ⛔ NOT A NEW VALUE -- the row already stands, and the
    # color it lends is deliberately neither S-163's nor S-195's, which is what
    # FR-048's closing MUST asks of a line that carries no date.
    'SCHEDULE_COLORS': ['S-146', 'S-147', 'S-148', 'S-149', 'S-150', 'S-151', 'S-155', 'S-156',
                         'S-157', 'S-158', 'S-159', 'S-160', 'S-312', 'S-161', 'S-162',
                         'S-163', 'S-164', 'S-165', 'S-166', 'S-167', 'S-168',
                         'S-169', 'S-195', 'S-223',
                         # CR-551: the delay marker's ground and symbol (PM-4, FR-013).
                         'S-326', 'S-327',
                         # CR-561: the Delay Diagnosis markers' grounds and symbols
                         # (table T-315) and the parent label's color (FR-135).
                         'S-385', 'S-386', 'S-387', 'S-388', 'S-389', 'S-390', 'S-398',
                         # CR-556: the deadline mark's fill (DA-3 of table T-304, FR-045).
                         'S-364',
                         # CR-588: the pre-change plan's outline ink (BL-3 of table T-339,
                         # FR-015); it inherits S-148 through sameAs.
                         # CR-602: S-448 left; a selected or landing dependency line keeps S-159.
                         'S-443',
                         # CR-605: the non-working day shade (OD-5 of table T-343, FR-054).
                         'S-450',
                         # CR-683: the link ink, measured on the ground by CF-5 of table
                         # T-366, and the slope grab point's face and rim (FR-075).
                         'S-503', 'S-527', 'S-528',
                         # CR-731: the ring on the tasks related to a fix-proposal row
                         # (RW-13): SJ-10's ring in its own color, without the ripple.
                         'S-573',
                         # CR-763: SJ-10's own ring color, which follows no theme hue.
                         'S-587'],
}

COLOR_NOTE = [
    '// Spec: T-236, S-73',
]


def color_block(name):
    """The rows of table T-236 one unit needs, by row ID."""
    doc = json.load(io.open(SETTINGS, encoding='utf-8'))
    block = [b for b in doc['blocks'] if b.get('id') == 'T-236']
    if not block:
        raise SystemExit('settings.json holds no table T-236')
    by_id = {r['id']: r for r in block[0]['rows']}
    out = list(COLOR_NOTE) + [
           'export const %s: {' % name,
           '  readonly [specTableRowId: string]: {',
           '    readonly light: string',
           '    readonly dark: string',
           '    readonly isFollowingHue: boolean',
           '  }',
           '} = {']
    for row_id in COLOR_TARGETS[name]:
        if row_id not in by_id:
            raise SystemExit('table T-236 has no row %s' % row_id)
        row = by_id[row_id]
        cells = {}
        for side in ('light', 'dark'):
            cell = row.get(side)
            # ⛔ A cell may NAME another row rather than restate its color, so
            # that one value is stated once. Follow it before reading.
            seen = set()
            while isinstance(cell, dict) and 'sameAs' in cell:
                named = cell['sameAs']
                if named in seen:
                    raise SystemExit('table T-236 row %s follows a ring through %s'
                                     % (row_id, named))
                seen.add(named)
                if named not in by_id:
                    raise SystemExit('table T-236 row %s names %s, which the table '
                                     'has not' % (row_id, named))
                cell = by_id[named].get(side)
            if not isinstance(cell, dict) or 'color' not in cell:
                raise SystemExit(
                    'table T-236 row %s states no color for its %s cell, so '
                    '%s cannot be generated. A row that inherits another names '
                    'it in prose and cannot be carried by this constant.'
                    % (row_id, side, name))
            cells[side] = cell['color']
        follows = 'H' in cells['light'] or 'H' in cells['dark']
        out.append("  '%s': { light: '%s', dark: '%s', isFollowingHue: %s },"
                   % (row_id, cells['light'], cells['dark'],
                      'true' if follows else 'false'))
    out.append('}')
    return NEWLINE.join(out)


def color_sources_block(name):
    """The rows of one color constant whose cell names another row (CR-683).

    color_block prints the color a sameAs chain ends at, so the name is lost;
    table T-366 shifts S-146, S-151 and S-155 .. S-157 per hue, and a row that
    names one of them (S-527 names S-146, S-528 names S-156) must be drawn with
    the shifted value, so the renderer needs the row the chain ends at.
    """
    doc = json.load(io.open(SETTINGS, encoding='utf-8'))
    block = [b for b in doc['blocks'] if b.get('id') == 'T-236']
    by_id = {r['id']: r for r in block[0]['rows']}
    out = ['// Spec: T-236, T-366',
           'export const %s_SOURCES: {' % name,
           '  readonly [specTableRowId: string]: { readonly light: string; readonly dark: string }',
           '} = {']
    for row_id in COLOR_TARGETS[name]:
        ends = {}
        for side in ('light', 'dark'):
            cell = by_id[row_id].get(side)
            end = row_id
            while isinstance(cell, dict) and 'sameAs' in cell:
                end = cell['sameAs']
                cell = by_id[end].get(side)
            ends[side] = end
        if ends['light'] == row_id and ends['dark'] == row_id:
            continue
        out.append("  '%s': { light: '%s', dark: '%s' }," % (row_id, ends['light'], ends['dark']))
    out.append('}')
    return NEWLINE.join(out)


# ---- table T-294: the palette colors (CR-548) ---------------------------
#
# ⭐ ONE ROW PER COLOR, EIGHT CELLS: the four drawn forms (fill, outline,
# actual fill, task group band) in both themes. The document stores the row's KEY
# (CV-1 of table T-017b); these values are baked into the artifact.
# A cell is '#rrggbb', null (do-not-draw: not drawn), the row ID a `sameAs`
# names -- that row is a row of table T-236 which follows the hue, so the
# renderer resolves it through its own themed() -- or false for a dash (—):
# the color offers no value for that form (black's task group band, CV-9), and the
# form keeps the theme's.

PALETTE_FORMS = ('fill', 'outline', 'actual', 'band')


def is_palette_dash(cell):
    """A cell of table T-294 holding a dash (—): no value for that form."""
    return isinstance(cell, dict) and cell.get('ja', '').startswith('—')


def palette_cell(cell, row_id, field):
    if isinstance(cell, dict) and 'color' in cell:
        return "'%s'" % cell['color']
    if isinstance(cell, dict) and 'sameAs' in cell:
        return "{ sameAs: '%s' }" % cell['sameAs']
    if isinstance(cell, dict) and cell.get('ja') == '描かない':
        return 'null'
    if is_palette_dash(cell):
        return 'false'
    raise SystemExit('table T-294 row %s states nothing readable in %s'
                     % (row_id, field))


def beta_palette_name_of(spellings):
    """Each T-294 key's stored name: the frozen schema's Color.name entry.

    ⭐ The beta palette spells dimGray / lightGray where table T-294's key
    column spells dimgray / lightgray, so the two are matched here, ONCE and
    case-blind, and the renderer looks the stored name up as it is. ⚠️ A key
    with no schema name (transparent: the clear entrance, never stored) keeps
    its own spelling; a schema name with no T-294 row stops the generator.
    """
    schema = memory_schema()
    names = schema['$defs']['Color']['properties']['name']['enum']
    by_folded = dict((name.lower(), name) for name in names)
    unmatched = set(names) - set(by_folded.get(one.lower()) for one in spellings)
    if unmatched:
        raise SystemExit('table T-294 has no row for the palette name(s) %s'
                         % ', '.join(sorted(unmatched)))
    return dict((one, by_folded.get(one.lower(), one)) for one in spellings)


def palette_block():
    """COLOR_NAME_VALUES: table T-294 keyed by the stored (beta) name."""
    doc = json.load(io.open(SETTINGS, encoding='utf-8'))
    block = [b for b in doc['blocks'] if b.get('id') == 'T-294']
    if not block:
        raise SystemExit('settings.json holds no table T-294')
    stored = beta_palette_name_of([row['key'].strip('`') for row in block[0]['rows']])
    out = ['// Spec: T-294, T-017b',
           'type PaletteCell = string | null | false | { readonly sameAs: string }',
           'interface PaletteForms {',
           '  readonly fill: PaletteCell',
           '  readonly outline: PaletteCell',
           '  readonly actual: PaletteCell',
           '  readonly band: PaletteCell',
           '}',
           'export const COLOR_NAME_VALUES: {',
           '  readonly [spelling: string]: {',
           '    readonly specTableRowId: string',
           '    readonly light: PaletteForms',
           '    readonly dark: PaletteForms',
           '  }',
           '} = {']
    for row in block[0]['rows']:
        key = stored[row['key'].strip('`')]
        out.append("  %s: {" % key)
        out.append("    specTableRowId: '%s'," % row['id'])
        for side in ('light', 'dark'):
            cells = ', '.join(
                '%s: %s' % (form, palette_cell(row.get(side + form.capitalize()),
                                               row['id'], side + form.capitalize()))
                for form in PALETTE_FORMS)
            out.append('    %s: { %s },' % (side, cells))
        out.append('  },')
    out.append('}')
    return NEWLINE.join(out)


def not_stored_block(name):
    """The rows of table T-206 one unit needs, by row ID.

    ⭐ No seam moves: S-94 and S-95 still arrive as an argument, the way
    edit-history.ts says they do. What this adds is a correct thing for the
    caller to pass -- before it, the only place outside docs/spec holding these
    numbers was whatever a caller happened to type. ⚠️ Where a unit has no
    caller to be handed the value by, its own paragraph says so instead.
    """
    doc = json.load(io.open(SETTINGS, encoding='utf-8'))
    block = [b for b in doc['blocks'] if b.get('id') == 'T-206']
    if not block:
        raise SystemExit('settings.json holds no table T-206')
    by_id = {r['id']: r for r in block[0]['rows']}
    everywhere = {}
    for other in doc['blocks']:
        for row in other.get('rows', []) if other.get('kind') == 'table' else []:
            everywhere.setdefault(row['id'], row)
    rows, seam = NOT_STORED_TARGETS[name]
    got = []
    for row_id in rows:
        if row_id not in by_id:
            raise SystemExit('table T-206 has no row %s' % row_id)
        raw = by_id[row_id].get('default')
        # ⛔ The KEY stays the table T-206 row ID even when the value stands
        # elsewhere: that row is where the specification says the document does
        # not keep it, which is what this constant is about. The row it points
        # at rides in the comment instead -- a key of "S-96 -> S-53" would put
        # an arrow in every call site.
        named, stated = pointed_row(raw, everywhere)
        if named is not None:
            raw = stated
        cell = not_stored_cell(raw)
        if cell is None:
            raise SystemExit(
                'table T-206 row %s holds no machine value, so %s cannot be '
                'generated. Give the row a num / pair / lit cell, name a row '
                'that has one, or take the row out of NOT_STORED_TARGETS.'
                % (row_id, name))
        # The per-member note that carried the unit and the pointed row
        # ("S-95, in MB", "S-96, stated at S-53") is no longer emitted: the key
        # is the row ID, and the row states its unit and what it points at.
        # Ruling 17 (docs/review/comment-rules-src.md) leaves one `// see` line.
        got.append((cell[0], cell[1], row_id))
    out = ['// Spec: T-206'] + list(seam) + ['export const %s: {' % name]
    for _literal, ts, row_id in got:
        out.append("  readonly '%s': %s" % (row_id, ts))
    out.append('} = {')
    for literal, _ts, row_id in got:
        out.append("  '%s': %s," % (row_id, literal))
    out.append('}')
    return '\n'.join(out)


# ---- table T-206's four report marks: shapes stated in words and paths ----
#
# CR-980: S-658 / S-659 are one path each, which not_stored_cell reads. S-661
# states a face, two eyes and a mouth, and S-662 a path and its edge, in one
# cell each, so their numbers are read out of the sentence here. A cell whose
# wording no longer fits stops the run; nothing is guessed.
REPORT_MARK_FACE = re.compile(
    r'^顔: 中心 \(([\d.]+), ([\d.]+)\)・半径 ([\d.]+) の円。'
    r'目: 中心 \(([\d.]+), ([\d.]+)\) と \(([\d.]+), ([\d.]+)\)・半径 ([\d.]+) の円。'
    r"口: `([^`'\\]+)`（太さ ([\d.]+)、端は丸）$")
REPORT_MARK_TEAR = re.compile(r"^`([^`'\\]+)`（縁の太さ ([\d.]+)）$")


def report_mark_shapes_block():
    """The shapes of the report's own marks (RM-2, RM-3 and RM-7 of table T-774)."""
    doc = json.load(io.open(SETTINGS, encoding='utf-8'))
    rows = {r['id']: r for b in doc['blocks'] if b.get('id') == 'T-206' for r in b['rows']}
    face = REPORT_MARK_FACE.match(rows['S-661']['default']['ja'])
    tear = REPORT_MARK_TEAR.match(rows['S-662']['default']['ja'])
    if face is None or tear is None:
        raise SystemExit('table T-206 rows S-661 / S-662 no longer state the face and '
                         'the tear the way report_mark_shapes_block reads them')
    x, y, radius, lx, ly, rx, ry, eye, mouth, width = face.groups()
    return NEWLINE.join([
        '// Spec: T-206, T-774',
        'export const NOT_STORED_REPORT_MARK_SHAPES = {',
        "  'S-658': '%s'," % not_stored_string('S-658'),
        "  'S-659': '%s'," % not_stored_string('S-659'),
        "  'S-661': {",
        '    face: { x: %s, y: %s, radius: %s },' % (x, y, radius),
        '    eyes: [{ x: %s, y: %s }, { x: %s, y: %s }],' % (lx, ly, rx, ry),
        '    eyeRadius: %s,' % eye,
        "    mouth: '%s'," % mouth,
        '    mouthWidth: %s,' % width,
        '  },',
        "  'S-662': { tear: '%s', edgeWidth: %s }," % tear.groups(),
        '} as const',
    ])


# ---- table T-217's one row: a HighlightBox's own default, not a setting ----
#
# ⛔ NOT `not_stored_block`, AND NOT BECAUSE OF A DIFFERENT REASON THAN THE
# NAME SAYS. That function reads table T-206, whose whole point is a row
# where the document does NOT keep a value at all. S-132 is not that kind of
# row: table T-217's own paragraph says its value LANDS in the schedule data,
# as a `HighlightBox`'s own `cornerRadiusPx` column (DFC-314) -- so the document
# DOES keep the number once a box exists. What was missing from src/ was
# never a place to keep it; it was the STARTING number a newly created box is
# given, which is table T-217's own default cell and answers to no row of
# table T-206.
# CR-558: EVERY ROW OF THE TABLE, NOT S-132 ALONE. S-369 .. S-371 give the
# highlight box's stroke width, fill color and fill transparency the value a
# `null` column is drawn with (FR-019), and a newly created box starts from
# `null`, so the drawing side reads these defaults. The key stays the row ID,
# as in every other not-stored constant; the `HighlightBox.` head of the key
# column is not printed. WARNING: only the DEFAULT cell is carried: the bounds of
# table T-217 are not printed here, because no unit reads them yet and an
# unread constant is one noUnusedLocals refuses.
def annotation_cell(cell):
    """One default cell of table T-217, as a TypeScript literal and type."""
    if isinstance(cell, dict) and 'lit' in cell and cell['lit'].startswith("'"):
        return (cell['lit'], 'string')
    return not_stored_cell(cell)


def search_column_width_rows_block():
    """Each search / report table column -> the row of table T-206 that holds
    its default width (CR-660, SV-18 and RW-9).

    The rows S-466 .. S-481, S-500 .. S-502 and S-549 .. S-552 each name their
    column in their value cell (`SQ-n` of table T-331, `DT-n` of table T-347 or
    `RQ-n` of table T-371). The columns are not in the rows' order (SQ-11 ..
    SQ-13 came later), so the surface reads this map instead of counting
    places, and a hand-kept copy of it would restate the manuscript.
    CR-722: S-496 names the Visibility column of all three tables (SQ-10,
    DT-8, RQ-1) and holds one width for the three, so a row maps EVERY column
    its cell names; a row that names one column maps that one, as before.
    """
    names = NOT_STORED_TARGETS['NOT_STORED_SEARCH_WINDOW_SIZES'][0]
    doc = json.load(io.open(SETTINGS, encoding='utf-8'))
    by_id = {}
    for block in doc['blocks']:
        for row in block.get('rows', []):
            if row.get('id') in names:
                by_id[row['id']] = row
    got = []
    for row_id in names:
        value = by_id.get(row_id, {}).get('value', {})
        text = value.get('ja', '') if isinstance(value, dict) else ''
        for column in re.findall(r'`((?:SQ|DT|RQ)-\d+)`', text):
            got.append((column, row_id))
    columns = [column for column, _row in got]
    if len(set(columns)) != len(columns):
        raise SystemExit('two rows of table T-206 name the same column: %s' % columns)
    out = ['// Spec: SV-18, RW-9, T-206', 'export const SEARCH_COLUMN_WIDTH_ROWS: {',
           "  readonly [column: string]: keyof typeof NOT_STORED_SEARCH_WINDOW_SIZES", '} = {']
    for column, row_id in got:
        out.append("  '%s': '%s'," % (column, row_id))
    out.append('}')
    return '\n'.join(out)


import spec_tables  # noqa: E402  (tools/ is the script's own folder)

REL_REQUIREMENTS = 'docs/spec/01-04-requirements.md'
FINDING_LAYER_TABLES = ('T-310', 'T-311')
FINDING_LAYER_COLUMN = u'層'
# The first cell of a retired row: "(missing number -- ...)" in Japanese (rule 02 keeps the id; CR-919 retired VC-8).
RETIRED_ROW_MARK = u'（欠番'
# CR-919: the name the Agent API answers for each aspect row (AV-25, JDG-3285)
# and for each wall (AV-30); VC-13 holds two names, one per kind of line.
FINDING_NAME_TABLES = ('T-310', 'T-311', 'T-312')
BLOCKER_NAME_TABLE = 'T-316'
NAME_COLUMN = u'名'


def names_in(table, row):
    """The `code` names of a row's name cell; a retired row holds none."""
    names = re.findall(r'`([^`]+)`', row.cell(NAME_COLUMN))
    if not names and not row.cell(NAME_COLUMN).strip().startswith(RETIRED_ROW_MARK):
        raise SystemExit('table %s row %s holds no name' % (table, row.id))
    return names


def finding_layers_block():
    """Each aspect row of tables T-310 .. T-312 -> its names, and its layer (DX-3).

    The layer column orders the fixes (1 first). delay-diagnosis.ts held a
    hand copy of it, which check 69 found once CR-670 generated the same rows
    as the delayReportAspects dictionary keys; a row added to either table now
    reaches the finding without an edit in src/. A retired row has no layer.
    CR-919 adds the name column: the names the Agent API answers map to the
    rows the screen words, and the walls of table T-316 the same way, so no
    hand copy of a name or a row is left for check 69 to find.

    @purity semi-pure-mutable
    """
    got = []
    for table in FINDING_LAYER_TABLES:
        for row in spec_tables.read(REL_REQUIREMENTS, table):
            layer = row.cell(FINDING_LAYER_COLUMN).strip()
            if layer.startswith(RETIRED_ROW_MARK):
                continue
            if not layer.isdigit():
                raise SystemExit('table %s row %s holds no layer number: %r'
                                 % (table, row.id, layer))
            got.append((row.id, int(layer)))
    named = [(name, row.id) for table in FINDING_NAME_TABLES
             for row in spec_tables.read(REL_REQUIREMENTS, table)
             for name in names_in(table, row)]
    walls = [(name, row.id) for row in spec_tables.read(REL_REQUIREMENTS, BLOCKER_NAME_TABLE)
             for name in names_in(BLOCKER_NAME_TABLE, row)]
    out = ['// Spec: T-310, T-311, T-312, AV-25',
           'const ROW_OF_FINDING_REASON = {']
    out += ["  %s: '%s'," % (name, row_id) for name, row_id in named]
    out += ['} as const', '',
            '// Spec: T-316, AV-30',
            'const BLOCKER_ROW_OF_CAUSE = {']
    out += ["  %s: '%s'," % (name, row_id) for name, row_id in walls]
    out += ['} as const', '',
            '// Spec: T-310, T-311, DX-3',
            'const FINDING_LAYERS: Readonly<Record<string, number>> = {']
    for row_id, layer in got:
        out.append("  '%s': %d," % (row_id, layer))
    out.append('}')
    return '\n'.join(out)


# ---- CR-768: value sets src/ used to copy by hand (DFC-2645) ---------------
#
# Each block below replaces a hand copy check 69 or check 70 held in its
# baseline. ⛔ Every one is read from its manuscript; none is typed here.
# ⚠️ Table T-024 is parsed by tools/generate_exchange_formats.py alone and
# table T-016 by tools/generate_property_items.py alone: this file asks them,
# so that a table has one reader (the note at the head of spec_tables.py).
import generate_exchange_formats  # noqa: E402  (tools/ is the script's own folder)
import generate_property_items  # noqa: E402  (tools/ is the script's own folder)

EDITED_BY_TABLE = 'T-229'
EDITED_BY_SCREEN_ROW = 'ED-1'
# ⚠️ A Japanese needle: the heading of table T-229's word column.
EDITED_BY_WORD_COLUMN = u'書く語'
PLAIN_EXTENSION = re.compile(r'^\.[a-z0-9]+$')
PLAIN_WORD = re.compile(r'^[A-Za-z][A-Za-z0-9-]*$')
# A union longer than this is printed one member to a line.
UNION_LINE_LIMIT = 100


def ts_union(name, members, exported=False):
    """`type NAME = 'a' | 'b'`, one line or one member to a line. @purity pure"""
    head = '%stype %s =' % ('export ' if exported else '', name)
    quoted = ["'%s'" % one for one in members]
    one_line = '%s %s' % (head, ' | '.join(quoted))
    if len(one_line) <= UNION_LINE_LIMIT:
        return one_line
    return NEWLINE.join([head] + ['  | %s' % one for one in quoted])


def media_types_block():
    """The media type FR-096 hands the save chooser, keyed by extension (CR-768).

    Table T-024's media-type column, for every row that comes out as a file.
    FileSystemAccessFileStore held these six pairs by hand (MEDIA_TYPE_OF_
    EXTENSION, check 69); JDG-2163 put them in the table.

    @purity semi-pure-mutable
    """
    out = ['// Spec: T-024, FR-096, RW-7',
           '// Trap: .svg, .html and .md carry x- types: a well-known type makes Chromium list every',
           '// extension it maps to that type (text/html brings .htm and .shtml; DFC-1722, JDG-1165).',
           'const MEDIA_TYPE_OF_EXTENSION: Readonly<Record<string, string>> = {']
    printed = set()
    for row_id, extension, media_type, _offered in generate_exchange_formats.file_rows():
        if not PLAIN_EXTENSION.match(extension):
            raise SystemExit('table T-024 row %s writes the extension %r, which '
                             'this region cannot print as a key' % (row_id, extension))
        # Why: IO-10 shares `.json` with IO-2 (CR-827); generate_exchange_formats.py
        # has already refused two media types on one extension, so the first stands.
        if extension in printed:
            continue
        printed.add(extension)
        out.append("  '%s': '%s'," % (extension, media_type))
    out.append('}')
    return NEWLINE.join(out)


def save_file_form_block():
    """The forms FileGateway saves: the rows FR-096 offers on IC-2 (CR-768 X-f).

    A form IS its row id. document-file-flow.ts bound five English names to
    the rows by hand (TABLE_ROW_OF_SAVE_FORM, check 69); the row id is the
    only join table T-024 admits, so it is the form. ⛔ A type only: PI-22
    publishes two functions of FileGateway and no value, so the list the
    shell walks is printed into the shell (save_file_forms_block).

    @purity semi-pure-mutable
    """
    return NEWLINE.join([
        '// Spec: T-024, FR-096',
        ts_union('SaveFileForm', generate_exchange_formats.offered_rows(), exported=True),
    ])


def save_file_forms_block():
    """The same rows as a list, in the shell that turns a chosen row into a form.

    @purity semi-pure-mutable
    """
    rows = generate_exchange_formats.offered_rows()
    return NEWLINE.join([
        '// Spec: T-024, FR-096',
        'const SAVE_FILE_FORMS: readonly SaveFileForm[] = [%s]'
        % ', '.join("'%s'" % one for one in rows),
    ])


def property_item_unions_block():
    """The selections table T-016 names, and its rows that apply to a Task (CR-768).

    properties-panel.ts typed both by hand (AppliesTo and the keys of
    HELD_BY_ON_A_TASK, check 69). ⚠️ Which ENTITY holds a Task row's column is
    not table T-016's to say (the note at the head of
    tools/generate_property_items.py), so only the keys are printed: the hand
    map is keyed over the union and a row added to the table fails to compile.

    @purity semi-pure-mutable
    """
    items = generate_property_items.build()['items']
    applies_to = []
    for item in items:
        if item['appliesTo'] not in applies_to:
            applies_to.append(item['appliesTo'])
    task_rows = [item['specTableRowId'] for item in items
                 if item['appliesTo'] == generate_property_items.DEFAULT_APPLIES_TO]
    for word in applies_to:
        if not PLAIN_WORD.match(word):
            raise SystemExit('property-items.json names the selection %r, which '
                             'this region cannot print' % word)
    return NEWLINE.join([
        '// Spec: T-016, FR-006',
        ts_union('AppliesTo', applies_to),
        '',
        '// Spec: T-016, FR-006',
        ts_union('TaskPropertyItemRow', task_rows),
    ])


def root_keys_block():
    """The root keys of a GRS JSON document, in the schema's order (CR-768).

    document.ts held them by hand (ROOT_KEYS, check 69); the schema's root
    properties are the manuscript.

    @purity semi-pure-mutable
    """
    schema = memory_schema()
    keys = list(schema['properties'])
    if not keys:
        raise SystemExit('grs-document.schema.json holds no root property')
    out = ['// Spec: DR-1, DR-4',
           "// Why: '$schema' (DR-4) stands in the written text only -- DocumentCodec writes it first and drops it on read.",
           'const ROOT_KEYS = [']
    out.extend("  '%s'," % key for key in keys)
    out.append('] as const')
    return NEWLINE.join(out)


def edited_by_screen_block():
    """The word the screen writes to lastEditedBy: ED-1 of table T-229 (CR-768 X-e).

    frame-loop.ts held it by hand with a TRAP saying so (check 70, spec-copy).

    @purity semi-pure-mutable
    """
    cell = spec_tables.read(REL_REQUIREMENTS, EDITED_BY_TABLE).by_id(
        EDITED_BY_SCREEN_ROW).cell(EDITED_BY_WORD_COLUMN).strip()
    word = cell[1:-1] if len(cell) > 2 and cell[0] == cell[-1] == '`' else ''
    if not PLAIN_WORD.match(word):
        raise SystemExit('table %s row %s writes %r where one back-quoted word '
                         'stands' % (EDITED_BY_TABLE, EDITED_BY_SCREEN_ROW, cell))
    return NEWLINE.join(['// Spec: T-229, ED-1',
                         "export const EDITED_BY_SCREEN = '%s'" % word])


def progress_statuses_in_table_order():
    """The progress status values, in the row order of table T-019a (CR-939).

    The glossary names each value and gives it its PS row (`xParent`
    `progressStatus`, `xSpecTableRowId` PS-1 .. PS-5, JDG-3735), so the five
    names and their order come from that one manuscript. The commands carry
    the same five names in another order (CM-13), which is why the order is
    read from the PS rows and not from document-commands.json.
    """
    doc = json.load(io.open(GLOSSARY, encoding='utf-8'))
    rows = []
    for term in doc['terms']:
        row_id = term.get('xSpecTableRowId') or ''
        if term.get('xParent') == 'progressStatus' and row_id.startswith('PS-'):
            rows.append((int(row_id[len('PS-'):]), term['key']))
    rows.sort()
    if [number for number, _key in rows] != list(range(1, len(rows) + 1)) or len(rows) < 2:
        raise SystemExit('glossary.json: the terms under progressStatus do not '
                         'hold PS-1 .. PS-n once each, so table T-019a cannot '
                         'be generated')
    return [key for _number, key in rows]


# @purity pure
def progress_status_type_block():
    return "import type { ProgressStatus } from './schedule-entities'\nexport type { ProgressStatus }"


# CR-949: the progress columns and the sets of them a task may hold together
# (table T-019), read off the one rule of Task whose every test asks only which
# keys are present. Printed beside ProgressStatus so the codecs read the sets
# instead of writing the five names again (check 69).
PRESENCE_RULE_KEYWORDS = frozenset(['required', 'properties', 'if', 'then', 'else'])


def is_presence_rule(rule):
    """True for a rule whose test is `required` and nothing else."""
    test = rule.get('if')
    return isinstance(test, dict) and set(test) == {'required'}


def presence_keys(node, found):
    """Every key a presence rule requires or forbids, into `found`."""
    unknown = set(node) - PRESENCE_RULE_KEYWORDS
    if unknown:
        raise SystemExit('generate_entity_types: the presence rule of Task holds %s, '
                         'which the progress column sets cannot read' % sorted(unknown))
    found.update(node.get('required', ()))
    for key, inner in node.get('properties', {}).items():
        if inner is not False:
            raise SystemExit('generate_entity_types: the presence rule of Task gives '
                             '%s a shape, not false' % key)
        found.add(key)
    for part in ('if', 'then', 'else'):
        if part in node:
            presence_keys(node[part], found)


def presence_admits(node, held):
    """True when a task holding exactly the keys `held` passes the rule."""
    if any(key not in held for key in node.get('required', ())):
        return False
    if any(key in held for key in node.get('properties', {})):
        return False
    if 'if' not in node:
        return True
    branch = node.get('then') if presence_admits(node['if'], held) else node.get('else')
    return branch is None or presence_admits(branch, held)


def progress_column_sets(erd):
    """(columns, sets): the progress columns in erd.json's order, and each set
    of them the rule admits, smallest first."""
    schema = memory_schema()
    rules = [rule for rule in schema['$defs']['Task'].get('allOf', ()) if is_presence_rule(rule)]
    if len(rules) != 1:
        raise SystemExit('generate_entity_types: Task holds %d presence rules, not the '
                         'one table T-019 is read from' % len(rules))
    found = set()
    presence_keys(rules[0], found)
    task = [entity for entity in erd['entities'] if entity['name'] == 'Task'][0]
    columns = [name for name, _column in flat_columns(task['columns']) if name in found]
    if set(columns) != found:
        raise SystemExit('generate_entity_types: the presence rule of Task names %s, '
                         'which are no columns of Task' % sorted(found - set(columns)))
    sets = []
    for size in range(len(columns) + 1):
        for held in itertools.combinations(columns, size):
            if presence_admits(rules[0], set(held)):
                sets.append(list(held))
    return columns, sets


def progress_column_block(erd):
    """The progress columns, the sets of them a task may hold, as type and list."""
    columns, sets = progress_column_sets(erd)
    out = ['// Spec: T-019, T-220', 'export type ProgressColumn =']
    out.extend("  | '%s'" % name for name in columns)
    out.extend(['', '// Spec: T-019', 'export type ProgressColumnSet ='])
    out.extend('  | readonly [%s]' % ', '.join("'%s'" % name for name in held) for held in sets)
    out.extend(['', '// Spec: T-019', 'export const PROGRESS_COLUMN_SETS: readonly ProgressColumnSet[] = ['])
    out.extend('  [%s],' % ', '.join("'%s'" % name for name in held) for held in sets)
    out.append(']')
    return NEWLINE.join(out)


def progress_status_order_block():
    """The same values as a list, where the search window pairs them with words.

    The search window lays the words of the PS rows (display-words.json) on
    the values by their place, so it needs the values in the table's order.
    """
    out = ['// Spec: T-019a, JDG-3735',
           'const STATES_IN_TABLE_ORDER: readonly ProgressStatus[] = [']
    out.extend("  '%s'," % key for key in progress_statuses_in_table_order())
    out.append(']')
    return '\n'.join(out)


def search_window_font_sizes_block():
    """Every row of table T-333, by its row ID (CR-571, FR-151 SV-16).

    The four text sizes the search panel's step (S-429) chooses among. Their
    names (`searchWindowFontSizes[0]` ..) are not English keys, so
    SETTINGS_CONSTANTS passes them over; this constant carries them instead.
    Printed into two units: `dom-screen-surface.ts` reads the px it draws,
    `screen-state.ts` hands the rows' order to the use case (a step is a
    row's place in it).
    """
    doc = json.load(io.open(SETTINGS, encoding='utf-8'))
    block = [b for b in doc['blocks'] if b.get('id') == 'T-333']
    if not block:
        raise SystemExit('settings.json holds no table T-333')
    got = []
    for row in block[0]['rows']:
        cell = not_stored_cell(row.get('value'))
        if cell is None:
            raise SystemExit('table T-333 row %s holds no machine value, so '
                             'NOT_STORED_SEARCH_WINDOW_FONT_SIZES cannot be generated'
                             % row['id'])
        got.append((cell[0], cell[1], row['id']))
    out = ['// Spec: T-333, FR-151', 'export const NOT_STORED_SEARCH_WINDOW_FONT_SIZES: {']
    for _literal, ts, row_id in got:
        out.append("  readonly '%s': %s" % (row_id, ts))
    out.append('} = {')
    for literal, _ts, row_id in got:
        out.append("  '%s': %s," % (row_id, literal))
    out.append('}')
    return '\n'.join(out)


def annotation_defaults_block():
    """Every row of table T-217, by its row ID."""
    doc = json.load(io.open(SETTINGS, encoding='utf-8'))
    block = [b for b in doc['blocks'] if b.get('id') == 'T-217']
    if not block:
        raise SystemExit('settings.json holds no table T-217')
    rows = block[0]['rows']
    if not rows:
        raise SystemExit('table T-217 holds no row')
    got = []
    for row in rows:
        cell = annotation_cell(row.get('default'))
        if cell is None:
            raise SystemExit('table T-217 row %s holds no machine value, so '
                             'NOT_STORED_ANNOTATION_SIZES cannot be generated'
                             % row['id'])
        got.append((cell[0], cell[1], row['id']))
    out = ['// Spec: T-217, FR-019', 'export const NOT_STORED_ANNOTATION_SIZES: {']
    for _literal, ts, row_id in got:
        out.append("  readonly '%s': %s" % (row_id, ts))
    out.append('} = {')
    for literal, _ts, row_id in got:
        out.append("  '%s': %s," % (row_id, literal))
    out.append('}')
    return '\n'.join(out)


def annotation_bounds_block():
    """The numeric rows of table T-217 with their lower and upper bounds.

    ⭐ FR-006 hands the bounds of these columns to table T-217 rather than to
    the schema (CR-558 decision 9), and FR-019 (MUST) clamps a read value into
    them and refuses a command outside them. The key cell rides along so the
    Properties Panel can find a column's row without a second hand-typed map.
    ⛔ A color row (S-370) states no bounds and is left out, not printed as
    null -- a caller asking for its bounds has asked the wrong question.
    """
    doc = json.load(io.open(SETTINGS, encoding='utf-8'))
    block = [b for b in doc['blocks'] if b.get('id') == 'T-217']
    if not block:
        raise SystemExit('settings.json holds no table T-217')
    got = []
    for row in block[0]['rows']:
        low, high = row.get('min'), row.get('max')
        if not (isinstance(low, dict) and 'num' in low):
            continue
        if not (isinstance(high, dict) and 'num' in high):
            raise SystemExit('table T-217 row %s states a lower bound and no upper '
                             'bound' % row['id'])
        key = re.sub(r'^`|`$', '', row.get('key', ''))
        if not key:
            raise SystemExit('table T-217 row %s holds no key' % row['id'])
        # CR-811: the default rides along, so the Properties Panel can show
        # what a null column draws (PR-50) without a second hand-typed copy.
        default = row.get('default')
        if not (isinstance(default, dict) and 'num' in default):
            raise SystemExit('table T-217 row %s states bounds and no numeric '
                             'default' % row['id'])
        got.append((row['id'], key, low['num'], high['num'], default['num']))
    if not got:
        raise SystemExit('table T-217 holds no row with bounds')
    out = ['// Spec: T-217, FR-006, FR-019', 'export const NOT_STORED_ANNOTATION_BOUNDS: {']
    for row_id, _key, _low, _high, _default in got:
        out.append("  readonly '%s': { readonly key: string; readonly min: number; "
                   "readonly max: number; readonly default: number }" % row_id)
    out.append('} = {')
    for row_id, key, low, high, default in got:
        out.append("  '%s': { key: '%s', min: %s, max: %s, default: %s },"
                   % (row_id, key, low, high, default))
    out.append('}')
    return '\n'.join(out)


# ---- table T-207: what the watermark bakes into the artifact ---------------
#
# ⛔ NOT `not_stored_block`'s TABLE, AND NOT ITS SHAPE. That one reads table
# T-206, whose rows carry a `default` cell; table T-207 carries a `value` cell
# and says of itself "constants embedded in the artifact; not stored in the document". ⭐ So the two
# are generated apart rather than one being widened to admit the other's cell
# name -- a row of T-206 with no default and a row of T-207 with no value are
# different faults, and one function could no longer say which it had met.
#
# ⛔ ONE ROW OF THE TABLE IS CARRIED, AND THE OTHERS DELIBERATELY ARE NOT.
# S-100 is the default watermark unlock PASSWORD in the clear, and FR-020
# (MUST NOT) forbids the raw password to be kept in code, in the model or in
# what goes out -- that row's own note says "only the SHA-256 below goes
# into the artifact".
#
# ⭐ S-102, S-640 AND THE THREE OF CR-348 REACH THE DRAWING SIDE. ⛔ Do not leave a
# value out on the ground that nothing draws it yet: FR-020 (MUST) has GRS lay
# the mark over the Task Group Lanes, and FR-020 (MUST) names S-220 / S-221 / S-222
# and S-223 as the values it is drawn with and (MUST NOT) forbids them in
# `src/`, so the values are carried here -- the alternative is the drawing
# side typing -30.
# ⭐ `watermarkSvg` in svg-renderer.ts spends all four. A value that reaches no
# reader is dropped from the build as dead code, and a value that reaches no
# reader is a value the artifact does not carry.
# ⛔ S-223 IS NOT HERE. It is a color, so it is a row of table T-236 and
# rides with the other colors in SCHEDULE_COLORS; only a value with no
# light and dark rendering belongs in this constant.
WATERMARK_TARGETS = {
    # The raw password (S-100) stays out, and FR-020 (MUST NOT) is why; the
    # digest S-99c keeps in `localStorage` replaces this one when it is set.
    'WATERMARK_UNLOCK_DIGEST': (['S-101'], []),
    # The angle, the size, the spacing and the two opacities (S-102 when the
    # theme is not dark, S-640 when it is -- WM-14); the ink is S-223 and
    # rides in SCHEDULE_COLORS.
    'WATERMARK_MARKS': (['S-220', 'S-221', 'S-222', 'S-102', 'S-640'], []),
}


def watermark_block(name):
    """The rows of table T-207 one unit needs, by row ID."""
    doc = json.load(io.open(SETTINGS, encoding='utf-8'))
    block = [b for b in doc['blocks'] if b.get('id') == 'T-207']
    if not block:
        raise SystemExit('settings.json holds no table T-207')
    by_id = {r['id']: r for r in block[0]['rows']}
    rows, seam = WATERMARK_TARGETS[name]
    got = []
    for row_id in rows:
        if row_id not in by_id:
            raise SystemExit('table T-207 has no row %s' % row_id)
        raw = by_id[row_id].get('value')
        # ⛔ The published table prints the value in backticks, which are the
        # manuscript's markup and not part of the value.
        # ⚠️ A cell is EITHER a plain string OR a `num` object carrying the
        # printing marks (`code`, `mark`). S-100 and S-101 are the first shape
        # and S-102 is the second, and both are values; only a cell that is
        # neither is an error at the call site rather than a silent one.
        if isinstance(raw, dict) and 'num' in raw:
            raw = raw['num']
        if not isinstance(raw, str):
            raise SystemExit(
                'table T-207 row %s holds no plain value, so %s cannot be '
                'generated.' % (row_id, name))
        got.append((row_id, raw.strip().strip('`')))
    out = ['// Spec: T-207, FR-020'] + list(seam) + ['export const %s: {' % name]
    for row_id, _value in got:
        out.append("  readonly '%s': string" % row_id)
    out.append('} = {')
    for row_id, value in got:
        out.append("  '%s': '%s'," % (row_id, value))
    out.append('}')
    return '\n'.join(out)


DEFAULTS_NOTE = [
    'export const SETTINGS_DEFAULTS: Readonly<Record<string, unknown>> = {',
]


BOUNDS_NOTE = [
    '// Trap: the tokens are in postfix order.',
    'export type SettingsBoundToken =',
    '  | { readonly key: string }',
    '  | { readonly num: number }',
    "  | { readonly op: '+' | '-' | '*' | '/' }",
    '',
    'export interface SettingsBound {',
    '  readonly min?: number',
    '  readonly max?: number',
    '  readonly exclusiveMin?: number',
    '  readonly exclusiveMax?: number',
    '  readonly minExpression?: readonly SettingsBoundToken[]',
    '  readonly maxExpression?: readonly SettingsBoundToken[]',
    '}',
    '',
    '// Spec: IV-16',
    'export const SETTINGS_BOUNDS: Readonly<Record<string, SettingsBound>> = {',
]


DERIVED_NOTE = [
    '// Spec: FR-039',
    '// Trap: SETTINGS_DEFAULTS holds these keys worked out at the defaults only;',
    '// once a key they read is edited, work them out again from this rule.',
    '// Trap: the value is from * times + plus + plusFrom * plusTimes, and',
    '// plusFrom is null when the rule names no second key.',
    '// Trap: a rule with index instead of from is index[by] * times.',
    'export const SETTINGS_DERIVED = {',
]


def derived_rules(manuscript):
    """Print each derived default as the rule the manuscript states.

    ⭐ Every field is written out, defaults included, so a reader of the
    generated file never has to know which ones may be left off.

    ⭐ AN `index` RULE IS PRINTED TOO, AND CR-418 IS WHY. Until S-3 carried
    `times: 1.5` the rule was the bare step -- `fontSizeStepSizesPx[fontSizeStep]` --
    and the use-case that rewrites the ruler font on a font-size change
    (FR-039: 「タイムルーラーの文字サイズと高さがこれに追随し、その保存値が書き換わる」)
    could index the table itself. ⛔ With the factor in the manuscript, that
    use-case would have to type 1.5 a second time, which rule 03 forbids; the
    rule is printed here instead and the use-case reads it, the way it already
    reads S-2's.
    """
    out = []
    for key in sorted(manuscript):
        cell = manuscript[key]['default']
        if isinstance(cell, dict) and 'index' in cell:
            table, by = cell['index']
            out.append("  '%s': { index: '%s', by: '%s', times: %s },"
                       % (key, table, by, cell.get('times', 1)))
            continue
        if not isinstance(cell, dict) or 'from' not in cell:
            continue
        named = cell.get('plusFrom')
        out.append(
            "  '%s': { from: '%s', times: %s, plus: %s, plusFrom: %s, "
            "plusTimes: %s },"
            % (key, cell['from'], cell.get('times', 1), cell.get('plus', 0),
               ("'%s'" % named) if named else 'null', cell.get('plusTimes', 1)))
    return out


# ---- SETTINGS_CONSTANTS: the constants baked into the artifact (CR-572) -----
#
# Table T-064 row PI-2 publishes SETTINGS_CONSTANTS as the keys and values of
# every settings table whose caption says "not stored in the document" in Japanese (not stored in the
# document), read by an English name. ⭐ The tables are picked by that caption,
# not by a list typed here: the caption is what the specification says, and
# erd_json_to_schema.py keys its own not-stored tables to the same words.
# ⛔ NO BOUNDS ARE PRINTED FOR THEM. No in-app command writes a constant, so
# nothing clamps one; the range cells stay in the table as the guide for the
# next person who chooses a value (CR-572 section 4.1).
# ⛔ A key held by BOTH this group and DocumentSettings stops the build:
# DrawnSettings is the two joined, and one name with two sources is the
# split CR-572 exists to remove.
# Written with code points so this file's code stays ASCII: the Japanese caption words "not stored in the document".
CONSTANT_CAPTION = ''.join(chr(c) for c in (
    0x6587, 0x66F8, 0x306B, 0x306F, 0x4FDD, 0x5B58, 0x3057, 0x306A, 0x3044))
ENGLISH_KEY = re.compile(r'^[A-Za-z_][A-Za-z0-9_]*(\.[A-Za-z_][A-Za-z0-9_]*)?$')

CONSTANTS_NOTE = [
    '// see FR-063, table T-064 PI-2',
    '// Trap: never read one of these from a document; a file does not carry them.',
]


# Spec: IMPS-1200
def constant_rows():
    """Every (row id, key, cell) the not-stored tables state by an English name.

    @purity semi-pure-mutable
    """
    doc = json.load(io.open(SETTINGS, encoding='utf-8'))
    out, tables = [], []
    for block in doc['blocks']:
        if block['kind'] != 'table':
            continue
        caption = block.get('caption', {})
        caption = caption.get('ja', '') if isinstance(caption, dict) else str(caption)
        if CONSTANT_CAPTION not in caption:
            continue
        tables.append(block['id'])
        for row in block['rows']:
            named = row.get('key', row.get('name'))
            if not isinstance(named, str):
                continue                      # a row named in prose
            key = named.strip().strip('`').split('`')[0].strip()
            if not ENGLISH_KEY.match(key):
                continue
            cell = row.get('default', row.get('value'))
            if cell is None:
                # A key with no value column at all: table T-294 names each
                # palette color and keeps its drawn values in eight columns
                # of their own, which SCHEDULE_COLORS prints.
                continue
            out.append((row['id'], key, cell))
    if not tables:
        raise SystemExit(
            'generate_entity_types: no settings table says it is not stored in '
            'the document, so SETTINGS_CONSTANTS would be empty')
    return out


def constant_type(cell, row_id, key):
    """The TypeScript type of one constant, from its machine cell, or None."""
    if not isinstance(cell, dict):
        return None
    if 'pair' in cell and 'parts' in cell:
        return 'pair'
    if 'num' in cell:
        return 'number'
    if 'lit' in cell:
        text = cell['lit']
        if cell.get('quote') or text.startswith("'"):
            return 'string'
        if text in ('true', 'false'):
            return 'boolean'
        if text == 'null':
            return 'null'
        raise SystemExit(
            'generate_entity_types: %s (%s) states the literal %s, and this '
            'generator cannot say what type it is' % (key, row_id, text))
    return None


REFERENCED_ROW = re.compile(r'`(S-\d+[a-z]?)`')


def referenced_cell(cell, cells, row_id, key):
    """A cell written as another constant row's id stands for that row's cell.

    Table T-201 states S-300 as `S-19` (CR-758): the arrow head's base is its
    length, held once. A reference to a row with no machine cell stops here.

    @purity pure
    """
    if not isinstance(cell, str):
        return cell
    named = REFERENCED_ROW.fullmatch(cell.strip())
    if named is None:
        return cell
    target = cells.get(named.group(1))
    if not isinstance(target, dict):
        raise SystemExit('generate_entity_types: %s (%s) refers to %s, which states '
                         'no machine value of its own' % (key, row_id, named.group(1)))
    return target


def constants_block(stored, literals):
    """SETTINGS_CONSTANTS and DrawnSettings, for the not-stored tables."""
    shape, values, unstated, seen = collections.OrderedDict(), {}, [], {}
    listed = constant_rows()
    cells = {row_id: cell for row_id, _key, cell in listed}
    for row_id, key, cell in listed:
        cell = referenced_cell(cell, cells, row_id, key)
        if key in seen:
            raise SystemExit(
                'generate_entity_types: %s is named by both %s and %s'
                % (key, seen[key], row_id))
        seen[key] = row_id
        head = key.split('.')[0]
        if head in stored:
            raise SystemExit(
                'generate_entity_types: %s (%s) sits in a table that says it is '
                'not stored, and DocumentSettings holds %s too' % (key, row_id, head))
        kind = constant_type(cell, row_id, key)
        if kind is None and key in literals:
            kind = 'number'                   # a rule worked out from other keys
        if kind is None:
            unstated.append((key, row_id))
            continue
        if kind == 'pair':
            members = shape.setdefault(head, collections.OrderedDict())
            for name, number in zip(cell['parts'], cell['pair']):
                members[name] = 'number'
                values['%s.%s' % (key, name)] = number
            continue
        literal = literals.get(key)
        if literal is None:
            literal = literal_of(cell)
        if '.' in key:
            shape.setdefault(head, collections.OrderedDict())[key.split('.')[1]] = kind
        else:
            shape[key] = kind
        values[key] = literal

    kinds = ['export const SETTINGS_CONSTANTS: {']
    rows = []
    for name in sorted(shape):
        kind = shape[name]
        if isinstance(kind, dict):
            kinds.append('  readonly %s: {' % name)
            kinds.extend('    readonly %s: %s' % (member, kind[member])
                         for member in kind)
            kinds.append('  }')
            rows.append('  %s: {' % name)
            rows.extend('    %s: %s,' % (member, values['%s.%s' % (name, member)])
                        for member in kind)
            rows.append('  },')
        else:
            kinds.append('  readonly %s: %s' % (name, kind))
            rows.append('  %s: %s,' % (name, values[name]))
    kinds.append('} = {')
    if unstated:
        rows.append('  // Trap: these keys state no machine value, so none is generated:')
        for key, row_id in unstated:
            rows.append('  //   %s (%s)' % (key, row_id))
    drawn = ['// see table T-064 PI-2, PI-35',
             '// Trap: only drawnSettingsOf builds one; nothing else joins the two.',
             'export type DrawnSettings = DocumentSettings & typeof SETTINGS_CONSTANTS']
    return '\n'.join(CONSTANTS_NOTE + kinds + rows + ['}', ''] + drawn)


def settings_block(erd):
    schema = memory_schema()
    node = schema['properties']['documentSettings']

    body = [settings_types_block(erd, node)]

    manuscript = settings_manuscript()

    stored = set(flat_keys(node, ''))
    schema_bounds = dict((path, (low, high))
                         for path, low, high in bounds_of(node, '', []))
    schema_open = open_bounds_of(node, '', {})
    # The defaults, for every stored key the schema names. A key the schema
    # holds but the manuscript cannot state a machine value for is reported
    # rather than guessed -- those are the rows stage 3b promotes.
    # What each key states outright, before anything is derived. A pair
    # carries two numbers under the names its `parts` gives, which is how a
    # stored key holding an object reaches the code at all.
    direct, literals = {}, {}
    for key, said in manuscript.items():
        cell = said['default']
        if not isinstance(cell, dict):
            continue
        if 'pair' in cell and 'parts' in cell:
            for name, number in zip(cell['parts'], cell['pair']):
                literals['%s.%s' % (key, name)] = number
                direct['%s.%s' % (key, name)] = float(number)
            continue
        literal = literal_of(cell)
        if literal is None:
            continue
        literals[key] = literal
        direct[key] = float(cell['num']) if 'num' in cell else cell.get('lit')

    for key, value in derived_defaults(manuscript, direct).items():
        literals[key] = repr(value)

    rows, unreachable = [], []
    for path in flat_keys(node, ''):
        low, high = schema_bounds.get(path, (None, None))
        # ⭐ Two independent readers of the same manuscript have to agree: the
        # closed bounds come from grs-document.schema.json, which
        # erd_json_to_schema.py built by parsing the printed document, while
        # the manuscript is read here directly. A disagreement means one of the
        # two is misreading a cell, which is exactly the failure the whole
        # change request is about.
        checked = manuscript.get(path.split('.')[-1] if path not in manuscript else path)
        if checked is not None:
            for edge, want in (('min', low), ('max', high)):
                got = number_of(checked[edge])
                if want is not None and got is not None and float(want) != got:
                    raise SystemExit(
                        'generate_entity_types: %s (%s) states %s %s in '
                        'settings.json but %s in the generated schema'
                        % (path, checked['row'], edge, got, want))
        parts = []
        closed_at = {}
        # ⛔ Only an exact key is read for what follows. The lookup above falls
        # back to the last piece of a dotted path, which is enough to notice a
        # disagreement but would attach one row's OPEN bound or expression to
        # another row's key.
        said = manuscript.get(path)
        open_low, open_high = schema_open.get(path, (None, None))
        for edge, want, closed, opened, stated in (
                ('min', low, 'min', 'exclusiveMin', open_low),
                ('max', high, 'max', 'exclusiveMax', open_high)):
            cell = said[edge] if said is not None else None
            open_bound = isinstance(cell, dict) and cell.get('exclusive') is True
            if open_bound and want is not None:
                raise SystemExit(
                    'generate_entity_types: %s (%s) marks its %s open in '
                    'settings.json but the generated schema states it closed'
                    % (path, said['row'], edge))
            if open_bound:
                parts.append('%s: %s' % (opened, cell['num']))
            elif stated is not None:
                parts.append('%s: %s' % (opened, stated))
            elif want is not None:
                closed_at[edge] = (len(parts), want)
                parts.append('%s: %s' % (closed, want))
        for edge, field in (('min', 'minExpression'), ('max', 'maxExpression')):
            cell = said[edge] if said is not None else None
            if not isinstance(cell, str):
                continue
            named = re.findall(r'`([^`]+)`', cell)
            if not named:
                # A field that names no key states no bound between keys. "—"
                # and the prose fields land here.
                continue
            outside = [one for one in named if one not in stored]
            # Why: a key the presentation group does not hold is a constant
            # of SETTINGS_CONSTANTS (CR-572); its value is fixed by the
            # artifact, so the bound is judged with that value written in.
            folded = dict((one, literals[one]) for one in outside
                          if isinstance(direct.get(one), float) and one in literals)
            outside = [one for one in outside if one not in folded]
            if outside:
                # ⛔ Left out, and said so below rather than dropped in silence.
                # IV-16 is judged over a document at rest, and a key the
                # presentation group does not hold is not in one.
                unreachable.append((path, said['row'], edge, sorted(set(outside))))
                continue
            pieces = bound_pieces(cell)
            expression = bound_expression(pieces) if pieces is not None else None
            if expression is None:
                raise SystemExit(
                    'generate_entity_types: the %s field of %s (%s) names a '
                    'settings key but is not arithmetic this generator reads, '
                    'so IV-16 would stop judging that row without saying so'
                    % (edge, path, said['row']))
            expression = [('num', folded[held]) if kind == 'key' and held in folded
                          else (kind, held) for kind, held in expression]
            if edge in closed_at and folds_to_closed_bound(
                    expression, closed_at[edge][1],
                    '%s (%s) %s' % (path, said['row'], edge)):
                parts[closed_at[edge][0]] = None
            parts.append('%s: %s' % (field, ts_bound_expression(expression)))
        parts = [part for part in parts if part is not None]
        if not parts:
            continue
        one_line = "  '%s': { %s }," % (path, ', '.join(parts))
        # An expression makes a long line; the fields go one to a line so the
        # roster stays readable rather than needing a sideways scroll.
        if len(one_line) <= 92:
            rows.append(one_line)
        else:
            rows.append("  '%s': {" % path)
            rows.extend('    %s,' % part for part in parts)
            rows.append('  },')
    if unreachable:
        rows.append('  // Trap: IV-16 cannot judge these bounds on a document alone; each')
        rows.append('  // names a key this group does not hold:')
        for path, row_id, edge, outside in unreachable:
            rows.append('  //   %s (%s) %s names %s'
                        % (path, row_id, edge, ', '.join(outside)))

    defaults, unstated = [], []
    for path in sorted(flat_keys(node, '')):
        # ⚠️ A key whose own cell says `null` HOLDS null; the leaves the schema
        # lists under it describe what it looks like when it is not null, and
        # asking the manuscript for them would report a gap that is not one.
        parent = path.split('.')[0]
        if parent != path and literals.get(parent) == 'null':
            continue
        literal = literals.get(path)
        if literal is None:
            said = manuscript.get(path) or manuscript.get(path.split('.')[-1])
            literal = literal_of(said['default']) if said else None
        if literal is None:
            unstated.append(path)
            continue
        defaults.append("  '%s': %s," % (path, literal))
    for parent, literal in sorted(literals.items()):
        if literal == 'null' and any(p.startswith(parent + '.')
                                     for p in flat_keys(node, '')):
            defaults.append("  '%s': null," % parent)
    defaults.sort()
    if unstated:
        defaults.append('  // Trap: no default is generated for these keys, since settings.json')
        defaults.append('  // states none as a machine value; reading one gives undefined:')
        for path in unstated:
            defaults.append('  //   %s' % path)
    body.append('\n'.join(DEFAULTS_NOTE + defaults + ['}']))

    body.append('\n'.join(BOUNDS_NOTE + rows + ['}']))
    body.append('\n'.join(DERIVED_NOTE + derived_rules(manuscript)
                          + ['} as const']))
    body.append(constants_block(set(node['properties']), literals))
    return '\n\n'.join(body)


def flat_keys(node, prefix):
    """Every leaf key of the presentation group, dotted."""
    for name, child in node.get('properties', {}).items():
        path = ('%s.%s' % (prefix, name)) if prefix else name
        if 'properties' in child:
            for k in flat_keys(child, path):
                yield k
        else:
            yield path


# ---- table T-109's settings-row column: which setting an entry rewrites -------
#
# ⭐ CR-589 (JDG-691). Table T-109 names, for the entries of FR-049 and FR-048,
# the settings row each one rewrites; tools/generate_icon_roster.py reads that
# column (`entry_switches`, one reader for the one column) and this prints it,
# under the names the hand-written maps carried until CR-589's L4 removed them,
# into every unit that reads the join: the translator, the palette and the
# header. Neither name is exported (JDG-139); each unit reads its own copy.
# ⛔ NEVER PRINTED BESIDE A HAND-WRITTEN COPY. A second declaration of the same
# name would not compile, so a name is printed into a unit only when the
# unit's own code reads it and does not declare it; a unit that declares it by
# hand again has its map compared with the table instead, and a difference
# stops the run. A unit that neither reads nor declares the name gets nothing:
# a constant nobody reads is refused by noUnusedLocals (JDG-139).
import generate_icon_roster  # noqa: E402  (tools/ is the script's own folder)

ENTRY_SWITCH_NAMES = ('VISIBLE_ELEMENT_BY_ENTRY', 'GUIDE_CURSOR_MODE_BY_ENTRY')
LINE_COMMENT = re.compile(r'//[^\n]*')
BLOCK_COMMENT = re.compile(r'/\*.*?\*/', re.S)
PAIR = re.compile(r"'(IC-\d+[a-z]?)'\s*:\s*'([^']+)'")


def entry_switch_maps():
    """The two maps table T-109 states, each as [(entry, value)] in table order."""
    flips, chooses = [], []
    for entry, key, value in generate_icon_roster.entry_switches():
        if value is None:
            flips.append((entry, key))
        else:
            chooses.append((entry, value))
    return {'VISIBLE_ELEMENT_BY_ENTRY': (flips, 'FR-049'),
            'GUIDE_CURSOR_MODE_BY_ENTRY': (chooses, 'FR-048')}


def hand_written(text):
    """The part of a unit a person writes: outside the region, comments gone."""
    if OPEN in text:
        head, rest = text.split(OPEN, 1)
        text = head + rest.split(CLOSE, 1)[1]
    return LINE_COMMENT.sub('', BLOCK_COMMENT.sub('', text))


def entry_switch_block(path, names):
    """The maps of `names` this unit reads and does not declare by hand."""
    rel = os.path.relpath(path, ROOT).replace('\\', '/')
    own = hand_written(io.open(path, encoding='utf-8', newline='').read())
    maps = entry_switch_maps()
    out = []
    for name in names:
        pairs, requirement = maps[name]
        declared = re.search(r'\b(?:const|let|var)\s+%s\b' % name, own)
        if declared:
            literal = own[declared.end():].split('}', 1)[0]
            if PAIR.findall(literal) != pairs:
                raise SystemExit(
                    'generate_entity_types: %s in %s is written by hand and no '
                    'longer matches the settings-row column of table T-109 '
                    '(CR-589). Correct one of the two, or remove the hand-written '
                    'map so that this generator prints it.' % (name, rel))
            continue
        if not re.search(r'\b%s\b' % name, own):
            continue
        values = []
        for _entry, value in pairs:
            if value not in values:
                values.append(value)
        union = ' | '.join("'%s'" % value for value in values)
        lines = ['// Spec: T-109, %s' % requirement,
                 'const %s: Readonly<Record<string, %s>> = {' % (name, union)]
        lines.extend("  '%s': '%s'," % pair for pair in pairs)
        lines.append('}')
        out.append('\n'.join(lines))
    return (NEWLINE * 2).join(out)


def visible_element_block():
    """The use case's union of FR-049's settings rows, from the same column.

    ⭐ DFC-1289: `VisibleElement` was written by hand in
    edit-document-settings.ts and held the same eleven keys this generator
    prints as the value union of VISIBLE_ELEMENT_BY_ENTRY. It is printed from
    the one column (table T-109's settings row, read by entry_switch_maps), so
    a row added to or taken from FR-049 reaches the command type and the three
    maps together. ⛔ Only boolean rows of table T-202 sit in that column; a
    T-206 row such as watermarkVisible is not a document setting (FR-020) and
    cannot arrive here.
    """
    pairs, requirement = entry_switch_maps()['VISIBLE_ELEMENT_BY_ENTRY']
    values = []
    for _entry, value in pairs:
        if value not in values:
            values.append(value)
    lines = ['// Spec: T-109, T-202, %s' % requirement, 'export type VisibleElement =']
    lines.extend("  | '%s'" % value for value in values)
    return '\n'.join(lines)


def with_entry_switches(path, build, names):
    """A target's builder with the entry-switch maps appended to what it prints."""
    def built(erd):
        head = build(erd) if build is not None else ''
        tail = entry_switch_block(path, names)
        if build is None and not tail:
            # nothing to print, and the unit holds no region yet: leave it
            return None
        return head + (NEWLINE * 2 if head and tail else '') + tail
    return built


# Each target names EVERY manuscript it is built from. ⚠️ A back-pointer that
# is incomplete -- naming only erd.json for a unit whose defaults come from
# settings.json -- sends the next reader to the wrong file, which is the same
# failure as having none.
TARGETS = [
    (os.path.join(MODEL, 'schedule', 'schedule-entities.ts'), schedule_block,
     ['docs/spec/_source/erd.json',
      'docs/spec/_source/settings.json (table T-209)']),
    (os.path.join(MODEL, 'document-stamp', 'document-stamp.ts'), stamp_block,
     ['docs/spec/_source/erd.json']),
    # CR-768: the root keys DR-1 and DR-4 hold a document to.
    # CR-851: and the root's own type, the entity erd.json marks `root`.
    (os.path.join(MODEL, 'document', 'document.ts'), root_block,
     ['docs/spec/_source/erd.json',
      'docs/spec/_source/grs-document.schema.json (itself generated from erd.json and settings.json)']),
    (os.path.join(MODEL, 'document-settings', 'document-settings.ts'), settings_block,
     ['docs/spec/_source/settings.json',
      'docs/spec/_source/erd.json',
      'docs/spec/_source/grs-document.schema.json (itself generated from the two above)']),
    (os.path.join(LAYOUT, 'item-hit-area', 'item-hit-area.ts'),
     lambda _erd: not_stored_block('NOT_STORED_SIZES'),
     ['docs/spec/_source/settings.json (table T-206)']),
    (os.path.join(MODEL, 'edit-history', 'edit-history.ts'),
     lambda _erd: not_stored_block('NOT_STORED_LIMITS'),
     ['docs/spec/_source/settings.json (table T-206)']),
    # CR-571: table T-333 a second time, in the unit of the values the screen
    # uses and the document does not keep. The search panel's step (S-429) is
    # the place of a row in this table, and the use case that seats the step
    # can reach this unit and not `dom-screen-surface.ts`, which draws the px.
    # ⛔ Not a region of `screen-values.ts`: that unit's one region belongs to
    # tools/generate_state_machine_types.py, and both use the same markers.
    # CR-939: the progress status values. The glossary gives each value its
    # PS row of table T-019a; the Schedule unit holds their type, and the
    # search panel, which lays the PS rows' words on the values by place,
    # holds them in the table's order. One manuscript, printed into the two
    # units, so neither restates the five names by hand (check 69).
    (os.path.join(MODEL, 'schedule', 'progress-status.ts'),
     lambda _erd: progress_status_type_block(),
     ['docs/spec/_source/erd.json (ProgressStatus)']),
    # CR-949: the progress columns and the sets of them table T-019 allows, in
    # the DocumentCodec unit both codecs read, so no name crosses a folder.
    (os.path.join(ADAPTER, 'document-codec', 'mspdi-progress-reading.ts'),
     progress_column_block,
     ['docs/spec/_source/erd.json (the column order of Task)',
      'docs/spec/_source/grs-document.schema.json (the presence rule of Task, table T-019)']),
    (os.path.join(ADAPTER, 'screen-renderer', 'search-window.ts'),
     lambda _erd: progress_status_order_block(),
     ['docs/spec/_source/glossary.json (the terms under progressStatus, table T-019a)']),
    # CR-980: the shapes of the report's own marks, in the unit that draws them.
    (os.path.join(ADAPTER, 'screen-renderer', 'table-window.ts'),
     lambda _erd: report_mark_shapes_block(),
     ['docs/spec/_source/settings.json (table T-206)']),
    (os.path.join(MODEL, 'screen-state', 'screen-state.ts'),
     lambda _erd: search_window_font_sizes_block(),
     ['docs/spec/_source/settings.json (table T-333)']),
    # The deadline mark's head and shaft (S-366, S-367), drawn here.
    # NOT_STORED_DUMMY_SIZES no longer stands here: the dummy mark's width
    # (DM-3 of table T-240) is solved once, by `dummyInkWidthOf` in
    # schedule-layout.ts, and this unit copies that width onto
    # `DummyGeometry.ink`, which the renderer and the hit test (GR-17) both read.
    # CR-888: NOT_STORED_PULLED_NAME_MARK_SIZES beside it -- this unit solves
    # what a pull needs (IMPS-2034) and the mark's box (IMPS-2043) once per
    # Task, read off no view; the renderer pulls by those numbers.
    (os.path.join(LAYOUT, 'schedule-geometry', 'task-figures.ts'),
     lambda _erd: not_stored_block('NOT_STORED_DEADLINE_MARK_SIZES') + NEWLINE * 2
     + not_stored_block('NOT_STORED_PULLED_NAME_MARK_SIZES'),
     ['docs/spec/_source/settings.json (table T-206)']),
    # S-447 STANDS HERE AS WELL AS IN `svg-renderer.ts`, for the same reason
    # (CR-399). Table T-023d's closing rule (MUST) has GR-13 take only the
    # drawn line on a drawn plan or actual shape, and DS-7 of table T-252 puts
    # that width at S-18 times the drawing ratio, plus S-447 when the line is
    # selected (CR-602). Only this unit holds both the drawn settings and the
    # selection the hit test cannot be handed (PI-7 keeps its arguments), so
    # it solves the width and the head onto `DependencyGeometry` for the hit
    # test. The constant rides whole, as the one
    # NOT_STORED_DEPENDENCY_EMPHASIS_SIZES the row already stands in. WARNING: `svg-renderer.ts` still widens and heads the
    # line it draws from the same rows by itself; ledger row DFC-640 names
    # that pairing until the renderer reads these.
    # It stands in dependency-route.ts, the one unit of ScheduleGeometry that
    # reads it (CR-554 15.6.7).
    # CR-555: NOT_STORED_DEPENDENCY_SIZES beside it -- this unit draws the
    # short line (S-360, S-361) and the dots (S-362) of table T-303.
    (os.path.join(LAYOUT, 'schedule-geometry', 'dependency-route.ts'),
     lambda _erd: not_stored_block('NOT_STORED_DEPENDENCY_EMPHASIS_SIZES') + NEWLINE * 2
     + not_stored_block('NOT_STORED_DEPENDENCY_SIZES'),
     ['docs/spec/_source/settings.json (table T-206)']),
    # CR-631: the family arrows' hit width and derived-parent dash (FR-135).
    (os.path.join(LAYOUT, 'schedule-geometry', 'parent-task-arrows.ts'),
     lambda _erd: not_stored_block('NOT_STORED_PARENT_TASK_ARROW_SIZES'),
     ['docs/spec/_source/settings.json (table T-206)']),
    # ⭐⭐ LF-16's RESERVE, IN THE UNIT THAT DECIDES THE BAND. Table T-051's
    # HF-19 (MUST NOT) keeps HF-1's 2 x 2 lattice out of a task group's band, and
    # table T-221's LF-16 puts what the last scrolling task group lacks of it below
    # the task groups instead. This is the unit that settles both, so it asks
    # `screen-regions.ts` for the lattice (PI-35) rather than waiting for
    # whoever remembered to measure one. ⛔ NOT `NOT_STORED_ICON_SIZES` MOVED HERE: that constant is
    # the box `dom-screen-surface.ts` DRAWS an entrance in, and Chapter 5.3
    # keeps a Framework file out of the Entity layer's reach anyway -- what
    # crosses is the number, generated twice from the one manuscript, which is
    # the same bargain S-218 already stands on in two units.
    # ⭐⭐ NOT_STORED_SIZES (the grab margins S-90 .. S-92) STANDS IN THIS
    # COMPONENT'S `label-placement.ts` AS WELL AS IN `item-hit-area.ts`, on the bargain the note above states: table T-038's
    # closing rule (MUST) counts
    # "for an item that has a grab margin, the width of that grab margin", and
    # this is the unit that measures that order -- but `item-hit-area.ts`
    # imports ScheduleGeometry, which imports this file, so reading the constant
    # from there would be the cycle LR-3 forbids. ⇒ The number is generated
    # twice from the one manuscript, which is what `NOT_STORED_SCROLLBAR_SIZES`
    # already does.
    # ⭐ S-180 STANDS HERE AS WELL AS IN `task-figures.ts` AND THE RENDERER,
    # on the same bargain the entry above states: it is one manuscript row
    # printed into each unit that consumes it, not a duplicated value. This unit
    # needs it because table T-038's order counts "the width of the grab margin" and the closing
    # rule of table T-023d made that width the ink's -- DM-3 of table T-240
    # (CR-421) puts it at the marker's diameter times S-247, at most S-180 -- so
    # `dummyReachOf` can no longer read a fixed 30. `task-figures.ts` solves
    # the same width from its own copy; a TRAP line there names this pairing.
    # ⛔ IT MAY NOT REACH ScheduleGeometry FOR IT: that unit imports this one, and
    # LR-3 forbids the cycle.
    # S-196 is generated here and ONLY here (CR-380 decision 7, table T-064
    # row PI-5): table T-038's OC-10 counts the lifted label in the band, and
    # this is the unit that settles a band. `task-figures.ts` places the
    # label with the same gap and reads it from this unit's public entry -- it
    # imports this file already, so the edge runs the way LR-3 allows. A second
    # printing there is the copy PI-5's MUST NOT forbids.
    # ⭐ THE ENTRANCE'S THREE ROWS AND THE CHROME'S SCALE STAND HERE, for
    # FR-039's floor under the drawn Task Group Panel: the floor is composed
    # where the drawn settings are made, so nothing downstream has to know it.
    (os.path.join(LAYOUT, 'screen-regions', 'screen-regions.ts'),
     lambda _erd: not_stored_block('NOT_STORED_ENTRANCE_SIZES') + NEWLINE * 2
     + not_stored_block('NOT_STORED_CHROME_SCALE') + NEWLINE * 2
     + not_stored_block('NOT_STORED_PANEL_HEAD_RUN_SIZES'),
     ['docs/spec/_source/settings.json (table T-206)']),
    # NOT_STORED_TASK_GROUP_CONTROL_OUTER_SIZES used to lead this entry. CR-397 moved
    # the task-group-control floor to `screen-regions.ts`, which composes it from
    # NOT_STORED_ENTRANCE_SIZES and S-235, and left the sum with no reader
    # anywhere -- not even in this file. JDG-139 prints a constant nobody
    # outside its file reads as a plain `const`, and a plain `const` nobody
    # reads at all is refused by noUnusedLocals, so it is no longer generated.
    # NOT_STORED_DUMMY_SIZES leads it now for `dummyInkWidthOf` (DM-3), the one
    # place the dummy mark's width is solved.
    (os.path.join(LAYOUT, 'schedule-layout', 'schedule-layout.ts'),
     lambda _erd: not_stored_block('NOT_STORED_DUMMY_SIZES') + NEWLINE * 2
     + not_stored_block('NOT_STORED_LABEL_SIZES') + NEWLINE * 2
     + not_stored_block('NOT_STORED_DEADLINE_MARK_SIZES'),
     ['docs/spec/_source/settings.json (table T-206)']),
    # The bottleneck threshold stands in the one unit that decides a
    # bottleneck, delay-diagnosis.ts (CR-561, FR-132), and so do the
    # layer of each finding (tables T-310 / T-311, DX-3) and the names of
    # the findings and the walls (tables T-310 .. T-312, T-316; CR-919).
    (os.path.join(MODEL, 'schedule', 'delay-diagnosis.ts'),
     lambda _erd: not_stored_block('NOT_STORED_BOTTLENECK_THRESHOLD') + NEWLINE * 2
     + finding_layers_block(),
     ['docs/spec/_source/settings.json (table T-206)',
      'docs/spec/01-04-requirements.md (tables T-310, T-311, T-312, T-316)']),
    # The fit's margin stands in the one unit that reads it, fit-zoom.ts
    # (CR-554 15.6.7).
    (os.path.join(LAYOUT, 'schedule-layout', 'fit-zoom.ts'),
     lambda _erd: not_stored_block('NOT_STORED_FIT_MARGIN'),
     ['docs/spec/_source/settings.json (table T-206)']),
    # The address of the latest version stands in the unit that fills the
    # reason words' {downloadUrl} (CR-565, FR-073).
    (os.path.join(ADAPTER, 'screen-renderer', 'notifications.ts'),
     lambda _erd: not_stored_block('NOT_STORED_DOWNLOAD_ADDRESS'),
     ['docs/spec/_source/settings.json (table T-206)']),
    # CR-905: the converter's place stands in the relay unit that reads readSchema's requested version.
    (os.path.join(ADAPTER, 'mcp-tool-translator', 'relay-page-admission.ts'),
     lambda _erd: not_stored_block('NOT_STORED_RELAY_CONVERTER_ADDRESS'),
     ['docs/spec/_source/settings.json (table T-206)']),
    # CR-922: the call deadline stands in the relay unit that waits for the page.
    (os.path.join(FRAMEWORK, 'mcp-relay-server', 'mcp-relay-server.ts'),
     lambda _erd: not_stored_block('NOT_STORED_RELAY_CALL_DEADLINE'),
     ['docs/spec/_source/settings.json (table T-206)']),
    # CR-748: the about page's address stands in the unit that builds the
    # help's values and adds the help's language to it (FR-036).
    (os.path.join(ADAPTER, 'screen-renderer', 'open-modals.ts'),
     lambda _erd: not_stored_block('NOT_STORED_ABOUT_ADDRESS') + NEWLINE * 2
     + not_stored_block('NOT_STORED_DIFFERENCE_REVIEW_SIZES'),
     ['docs/spec/_source/settings.json (table T-206)']),
    # CR-979: the list's row floor stands in the unit that places the windows.
    (os.path.join(FRAMEWORK, 'dom-screen-surface', 'window-frame-drawing.ts'),
     lambda _erd: not_stored_block('NOT_STORED_DIFFERENCE_REVIEW_ROW_FLOOR'),
     ['docs/spec/_source/settings.json (table T-206)']),
    # CR-699: the schema's address stands in the unit that writes GRS JSON (DR-4).
    (os.path.join(ADAPTER, 'document-codec', 'json-codec.ts'),
     lambda _erd: not_stored_block('NOT_STORED_SCHEMA_ADDRESS'),
     ['docs/spec/_source/settings.json (table T-206)']),
    # CR-663: the assignee line's cap stands in the unit that writes the line (TL-7).
    (os.path.join(ADAPTER, 'screen-renderer', 'tooltips.ts'),
     lambda _erd: not_stored_block('NOT_STORED_TASK_HINT_ASSIGNEE_CAP'),
     ['docs/spec/_source/settings.json (table T-206)']),
    # CR-610: the file status's two text sizes stand in the unit that draws
    # the App Header's contents (HS-7).
    (os.path.join(FRAMEWORK, 'dom-screen-surface', 'app-header-drawing.ts'),
     lambda _erd: not_stored_block('NOT_STORED_FILE_STATUS_SIZES') + NEWLINE * 2
     # CR-904: the width kept for the title and the file status (IMPS-2091).
     + not_stored_block('NOT_STORED_TITLE_STRIP_SIZES'),
     ['docs/spec/_source/settings.json (table T-206)']),
    # CR-904: the share that opens the palette minimized (IMPS-2092).
    (os.path.join(FRAMEWORK, 'dom-screen-surface', 'command-palette-drawing.ts'),
     lambda _erd: not_stored_block('NOT_STORED_PALETTE_OPENING_SHARE'),
     ['docs/spec/_source/settings.json (table T-206)']),
    # CR-619: the chooser id stands in the unit that opens every chooser.
    (os.path.join(FRAMEWORK, 'file-system-access-file-store',
                  'file-system-access-file-store.ts'),
     lambda _erd: not_stored_block('NOT_STORED_FILE_CHOOSER_ID') + NEWLINE * 2
     # CR-947: the longest read before the save chooser opens (IMPS-2144).
     + not_stored_block('NOT_STORED_OPENED_FILE_READ_DEADLINE') + NEWLINE * 2
     # CR-768 (JDG-2163): the media types FR-096 hands the save chooser.
     + media_types_block(),
     ['docs/spec/_source/settings.json (table T-206)',
      'docs/spec/01-04-requirements.md (table T-024)']),
    # CR-768 X-f: the forms FileGateway saves are the rows FR-096 offers.
    (os.path.join(ADAPTER, 'file-gateway', 'file-gateway.ts'),
     lambda _erd: save_file_form_block(),
     ['docs/spec/01-04-requirements.md (table T-024)']),
    (os.path.join(FRAMEWORK, 'single-html-shell', 'document-file-flow.ts'),
     lambda _erd: save_file_forms_block(),
     ['docs/spec/01-04-requirements.md (table T-024)']),
    # ScheduleLayout's copy of NOT_STORED_SIZES stands in the one unit of the
    # component that reads it: label-placement.ts places the label past the
    # undecided resume icon (S-286) and keeps S-260 free inside the shape
    # (CR-554 15.6.7). The public entry re-exports it for the tests.
    (os.path.join(LAYOUT, 'schedule-layout', 'label-placement.ts'),
     lambda _erd: not_stored_block('NOT_STORED_SIZES'),
     ['docs/spec/_source/settings.json (table T-206)']),
    # ⭐ S-205 STANDS HERE AS WELL AS IN `frame-loop.ts`, and the entry for
    # NOT_STORED_SCROLLBAR_SIZES above says why: GR-21 of table T-023d floors
    # the GRIP'S LENGTH at the row the shell floors the LANE'S THICKNESS with,
    # and this Adapter unit may not import that Framework file to reach it.
    # ⛔ NOT FOLDED INTO NOT_STORED_PANEL_DIVIDER_SIZES, though both land in this
    # file: one constant per consuming SUBJECT, and the subject differs -- S-134
    # is the band FR-052's drag grabs at a panel boundary, S-205 is the least a
    # scrollbar is drawn at. One shared constant would name neither.
    (os.path.join(ADAPTER, 'screen-renderer', 'screen-frame.ts'),
     lambda _erd: not_stored_block('NOT_STORED_PANEL_DIVIDER_SIZES') + NEWLINE * 2
     + not_stored_block('NOT_STORED_SCROLLBAR_SIZES'),
     ['docs/spec/_source/settings.json (table T-206)']),
    # ⛔ ONE CONSTANT PER CONSUMING UNIT, the same split the note above states:
    # S-134 is UF-61's band and stands in `screen-frame.ts`; S-135a is UF-65's
    # and stands here. One shared constant would hand each unit the other's
    # value.
    (os.path.join(ADAPTER, 'screen-renderer', 'command-palette.ts'),
     with_entry_switches(
         os.path.join(ADAPTER, 'screen-renderer', 'command-palette.ts'),
         lambda _erd: not_stored_block('NOT_STORED_COMMAND_PALETTE_SIZES'),
         ENTRY_SWITCH_NAMES),
     ['docs/spec/_source/settings.json (table T-206)',
      'docs/spec/_assets/tbl-glossary.md (table T-109)']),
    # CR-589: the header paints EN-2 for the entries whose settings row it
    # reads, from the map printed here rather than from arms of its own.
    # DFC-1786: the Branding seat and the Project Title's left end (BR-2)
    # are worked out here, once, and carried on AppHeaderItems; the screen
    # and the export read that answer (EP-1) instead of each composing it.
    (os.path.join(ADAPTER, 'screen-renderer', 'app-header-items.ts'),
     with_entry_switches(
         os.path.join(ADAPTER, 'screen-renderer', 'app-header-items.ts'),
         lambda _erd: not_stored_block('NOT_STORED_DOCUMENT_TITLE_SIZES') + NEWLINE * 2
         + not_stored_block('NOT_STORED_CHROME_SCALE'),
         ('VISIBLE_ELEMENT_BY_ENTRY',)),
     ['docs/spec/_assets/tbl-glossary.md (table T-109)',
      'docs/spec/_source/settings.json (tables T-202 and T-206)']),
    # ⭐ HF-5's room, resolved on the side that can resolve it. S-140 is the
    # room the task group controls keep, and what it is subtracted from is the task group's
    # own name width, which only this side knows -- `DocumentSettings` does not
    # cross IF-9.
    # ⭐ And GR-20's room beside it, in a constant of its own: FR-085 (MUST)
    # subtracts "the room kept for the task group's grab margin (`GR-20` of table T-023d) (... `S-138`) and
    # the gap after it (`S-218` of the same table)" from the same panel width, and until CR-336
    # neither row reached this side at all -- the strip took 20px of the name's
    # box that the arithmetic never took off, so the cut was judged on a width
    # the name never had and the browser's own ellipsis ate the difference.
    (os.path.join(ADAPTER, 'screen-renderer', 'task-group-panel.ts'),
     lambda _erd: not_stored_block('NOT_STORED_TASK_GROUP_CONTROL_SIZES') + NEWLINE * 2
     + not_stored_block('NOT_STORED_TASK_GROUP_GRAB_ROOM_SIZES') + NEWLINE * 2
     + not_stored_block('NOT_STORED_TASK_GROUP_NAME_SIZES') + NEWLINE * 2
     + not_stored_block('NOT_STORED_CHROME_SCALE'),
     ['docs/spec/_source/settings.json (table T-206)']),
    # ⭐ The only generated region that lands in Framework, for the reason the
    # note on FRAMEWORK above gives: FR-029 (MUST) makes one box the authority
    # for every entrance, and one unit draws all of them.
    # ⭐ The zoom trio, split by consuming unit the way the note above requires:
    # `InputContext.zoomStep` is read by the translator, `SettingsLimits`
    # zoomMin / zoomMax by the edit path. ⛔ One shared constant would hand each
    # unit a value belonging to the other.
    # ⭐ And HF-15's threshold beside it, in a constant of its own: S-208 is the
    # distance a grab's axis is settled at, and this unit is the one that
    # settles it. ⛔ Not folded into the zoom step -- see NOT_STORED_TARGETS.
    (os.path.join(ADAPTER, 'input-command-translator', 'input-command-translator.ts'),
     with_entry_switches(
         os.path.join(ADAPTER, 'input-command-translator', 'input-command-translator.ts'),
         lambda _erd: not_stored_block('NOT_STORED_ZOOM_STEP') + NEWLINE * 2
         + not_stored_block('NOT_STORED_TASK_GROUP_GRAB_SIZES') + NEWLINE * 2
         + not_stored_block('NOT_STORED_VISIBLE_DAY_FLOOR') + NEWLINE * 2
         + not_stored_block('NOT_STORED_HOUR_WIDTH_CEILING') + NEWLINE * 2
         + not_stored_block('NOT_STORED_ROW_BAND_CEILING_SEARCH') + NEWLINE * 2
         + not_stored_block('NOT_STORED_PROPERTIES_PANEL_FLOOR'),
         ENTRY_SWITCH_NAMES),
     ['docs/spec/_source/settings.json (table T-206, which names table T-201)',
      'docs/spec/_assets/tbl-glossary.md (table T-109)']),
    # CR-921 wave 1b: the entries' answers moved to icon-entry-commands.ts, which now reads both maps.
    (os.path.join(ADAPTER, 'input-command-translator', 'icon-entry-commands.ts'),
     with_entry_switches(
         os.path.join(ADAPTER, 'input-command-translator', 'icon-entry-commands.ts'),
         None,
         ENTRY_SWITCH_NAMES),
     ['docs/spec/_assets/tbl-glossary.md (table T-109)']),
    # DFC-1289: the command's element union, from table T-109's settings rows.
    (os.path.join(USECASE, 'edit-document', 'edit-document-settings.ts'),
     lambda _erd: visible_element_block(),
     ['docs/spec/_assets/tbl-glossary.md (table T-109)',
      'docs/spec/_source/settings.json (table T-202)']),
    # CR-707: the two terms of S-534 stand in the unit that seats OP-10's
    # startup place and writes it into a saved copy (CR-921 wave 2b: UF-286).
    (os.path.join(ADAPTER, 'input-command-translator', 'view-place-choice.ts'),
     lambda _erd: not_stored_block('NOT_STORED_STARTUP_MARGIN_TERMS'),
     ['docs/spec/_source/settings.json (table T-206)']),
    # DFC-1770: the jump's inset stands in the unit that places the jump (SJ-6).
    (os.path.join(USECASE, 'search-tasks', 'search-tasks.ts'),
     lambda _erd: not_stored_block('NOT_STORED_SEARCH_JUMP_INSET') + NEWLINE * 2
     # CR-728: SJ-5's share of the room below the pins.
     + not_stored_block('NOT_STORED_SEARCH_JUMP_HEIGHT_SHARE'),
     ['docs/spec/_source/settings.json (table T-206)']),
    # CR-756: GO-6, GO-9 and PV-1 write an actual of S-585 working minutes
    # from the dummy while time of day is shown.
    (os.path.join(USECASE, 'edit-document', 'task-plan-actual.ts'),
     lambda _erd: not_stored_block('NOT_STORED_DUMMY_ACTUAL_MINUTES'),
     ['docs/spec/_source/settings.json (table T-206)']),
    (os.path.join(USECASE, 'edit-document', 'edit-document.ts'),
     lambda _erd: not_stored_block('NOT_STORED_ZOOM_BOUNDS'),
     ['docs/spec/_source/settings.json (table T-206, which names table T-201)']),
    # ⭐ The colors, split by who paints what. The chrome and `color-scheme`
    # are the surface's alone (FR-041); the schedule's own colors belong to
    # whoever draws the picture.
    # ⛔ NOT FOLDED INTO EITHER LINE ABOVE, though both land here: one
    # constant per consuming SUBJECT. S-138 and S-141 are the box every
    # entrance keeps, and S-143 is the line between two GROUPS of them -- a
    # decoration nothing can point at, arm or be reported for.
    # ⛔ NO RIM THICKNESS HERE (S-185 is retired): FR-029 and table T-237 draw
    # the armed entrance as a FILL, not a RIM, whose two colors are rows of
    # table T-236 and reach this unit through `SCREEN_COLORS`. A thickness
    # has no reader.
    # ⭐ S-214 AND S-215 COME BESIDE THE COLORS AND NOT AMONG THEM. Table T-236
    # states WHICH color a state's ground takes and table T-206 states HOW
    # FAINT it is laid, so the two halves arrive on the two roads their own
    # tables put them on -- ⛔ a percentage written into a color row, or a
    # color written into a settings row, would be one decision in two places.
    # ⭐⭐ S-225 AND S-226 ARE HANDED TO TWO FILES ON PURPOSE, and that is the
    # whole of EP-1 of table T-076 (MUST): "the font size and the left margin read one and the same row on screen and in
    # an export". `image-exporter.ts` reads the same pair a
    # few entries below; ⛔ this is NOT a duplicated decision -- the decision is
    # the ROW, and two readers of one row is what the requirement asks for,
    # while a second value would be what it forbids (DFC-276).
    (os.path.join(FRAMEWORK, 'dom-screen-surface', 'dom-screen-surface.ts'),
     lambda _erd: not_stored_block('NOT_STORED_ICON_SIZES') + NEWLINE * 2
     + not_stored_block('NOT_STORED_AGENT_API_DOT_SIZES') + NEWLINE * 2
     + not_stored_block('NOT_STORED_TASK_GROUP_GRAB_STRIP_SIZES') + NEWLINE * 2
     + not_stored_block('NOT_STORED_TASK_GROUP_BAND_SIZES') + NEWLINE * 2
     + not_stored_block('NOT_STORED_TASK_GROUP_GRAB_COPY_SIZES') + NEWLINE * 2
     + not_stored_block('NOT_STORED_TASK_GROUP_DROP_RING_SIZES') + NEWLINE * 2
     + not_stored_block('NOT_STORED_TASK_GROUP_CONTROL_EDGE_SIZES') + NEWLINE * 2
     + not_stored_block('NOT_STORED_STATE_GROUND_PERCENTS') + NEWLINE * 2
     + not_stored_block('NOT_STORED_HELP_SIZES') + NEWLINE * 2
     + not_stored_block('NOT_STORED_HOLIDAY_SETTINGS_LIST_SIZES') + NEWLINE * 2
     # CR-681 / CR-685: the roster's wheel line and the Save As Dialog's gap.
     + not_stored_block('NOT_STORED_WHEEL_UNITS') + NEWLINE * 2
     + not_stored_block('NOT_STORED_EXPORT_CHOOSER_SIZES') + NEWLINE * 2
     # CR-727: the Drop Cue's rim (OP-17).
     + not_stored_block('NOT_STORED_DROP_CUE_SIZES') + NEWLINE * 2
     # CR-728: the jump landing's ripple (SJ-10).
     + not_stored_block('NOT_STORED_JUMP_LANDING_RIPPLE') + NEWLINE * 2
     # CR-571: the search panel's default size and its four text sizes.
     + not_stored_block('NOT_STORED_SEARCH_WINDOW_SIZES') + NEWLINE * 2
     # CR-797: the Re-diagnose word's weight (IC-168).
     + not_stored_block('NOT_STORED_RE_DIAGNOSE_WEIGHT') + NEWLINE * 2
     # CR-660: which T-206 row holds each column's default width.
     + search_column_width_rows_block() + NEWLINE * 2
     + search_window_font_sizes_block() + NEWLINE * 2
     + not_stored_block('NOT_STORED_SCHEDULE_FILTER_BAR_SIZES') + NEWLINE * 2
     + not_stored_block('NOT_STORED_PALETTE_GROUP_RULE_SIZES') + NEWLINE * 2
     + not_stored_block('NOT_STORED_PALETTE_ROW_CAP') + NEWLINE * 2
     + not_stored_block('NOT_STORED_ARMED_LABEL_SIZES') + NEWLINE * 2
     + not_stored_block('NOT_STORED_PROPERTY_FIELD_SIZES') + NEWLINE * 2
     + not_stored_block('NOT_STORED_CONFIRMATION_RULE_SIZES') + NEWLINE * 2
     + not_stored_block('NOT_STORED_DOCUMENT_TITLE_SIZES') + NEWLINE * 2
     + not_stored_block('NOT_STORED_CHROME_SCALE') + NEWLINE * 2
     # ⭐ CR-419: the typeface list, set once on the surface's root so every
     # DOM surface under it inherits one list (FR-039 MUST NOT: no per-surface
     # list). See the entry in NOT_STORED_TARGETS.
     + not_stored_block('NOT_STORED_TYPEFACES') + NEWLINE * 2
     + color_block('SCREEN_COLORS'),
     ['docs/spec/_source/settings.json (tables T-206 and T-236)']),
    # ⭐ The selection frame's own two lengths land beside the colors, in the
    # one unit that draws the picture SL-8 puts the frame on.
    # ⭐ The dummy's drawn width is NOT here (DFC-619): table T-023d's closing
    # rule made the drawn rectangle a fact the hit test needs, so `task-figures.ts`
    # solves S-180 once and this unit reads the answer off `DummyGeometry.ink`.
    # The copy printed here was read by tests alone, and noUnusedLocals refuses
    # it once it is not exported.
    # ⭐ The Dual Cursor's own line width joins them, in a constant of its own
    # for the reason the entry in NOT_STORED_TARGETS gives: CU-2's two lines
    # are drawn by this unit and by no other, and S-194 is the only row that
    # gives them a width -- S-178 is the Dual Cursor's multiplier (DC-8) and
    # stands with the selection's rows; a dependency line adds S-447 instead.
    (os.path.join(ADAPTER, 'svg-renderer', 'svg-renderer.ts'),
     lambda _erd: not_stored_block('NOT_STORED_SELECTION_SIZES') + NEWLINE * 2
     + not_stored_block('NOT_STORED_DEPENDENCY_SIZES') + NEWLINE * 2
     # CR-602: the width a selected or landing dependency line and its end
     # outlines add (S-447), drawn only on the screen (EP-12).
     + not_stored_block('NOT_STORED_DEPENDENCY_EMPHASIS_SIZES') + NEWLINE * 2
     + not_stored_block('NOT_STORED_DUAL_CURSOR_SIZES') + NEWLINE * 2
     # CR-728: the jump landing's ring (SJ-10), drawn in ZO-10.
     + not_stored_block('NOT_STORED_JUMP_LANDING_RING_SIZES') + NEWLINE * 2
     + not_stored_block('NOT_STORED_DELAY_MARK_SIZES') + NEWLINE * 2
     # CR-588: the pre-change plan's outline dash (BL-3 of table T-339).
     + not_stored_block('NOT_STORED_BASELINE_OUTLINE_SIZES') + NEWLINE * 2
     + not_stored_block('NOT_STORED_RULER_WEEKDAY_SIZES') + NEWLINE * 2
     # ⭐ CR-564: CV-10's lightness floor and ceiling, beside the rest of this
     # unit's not-stored rows.
     + not_stored_block('NOT_STORED_CUSTOM_ACTUAL_LIGHTNESS') + NEWLINE * 2
     # CR-683: table T-366's numbers, and the rows whose cell names a row it shifts.
     + not_stored_block('NOT_STORED_THEME_SOLVE') + NEWLINE * 2
     # ⭐ CR-419: every <text> this unit writes carries S-246's list, and the
     # shape's name label alone carries S-245's weight -- see both entries in
     # NOT_STORED_TARGETS.
     + not_stored_block('NOT_STORED_TYPEFACES') + NEWLINE * 2
     + not_stored_block('NOT_STORED_NAME_LABEL_WEIGHT') + NEWLINE * 2
     + color_block('SCHEDULE_COLORS') + NEWLINE * 2
     + color_sources_block('SCHEDULE_COLORS') + NEWLINE * 2
     # ⭐ CR-548: the palette colors' drawn values, beside the theme's own.
     + palette_block()
     # ⭐ FR-020's four, in the unit that lays the mark over the Task Group Lanes. The
     # ink rides in SCHEDULE_COLORS above, because it is a row of table T-236
     # and has a light and a dark rendering; the angle, the size, the spacing
     # and the opacity have one value each and are rows of table T-207.
     # ⛔ Not in the shell beside WATERMARK_UNLOCK_DIGEST -- that one is
     # compared against an answer the shell hashes, and these are drawn.
     + NEWLINE * 2 + watermark_block('WATERMARK_MARKS'),
     ['docs/spec/_source/settings.json (tables T-206, T-207, T-236 and T-294)',
      'docs/spec/_source/grs-document.schema.json (Color.name, the stored palette names)']),
    # ⭐ DFC-276: the two numbers EP-1 writes the `Project Title` with, in the
    # one unit that assembles a picture that goes out. ⛔ Do not derive them
    # here as fractions of the band's own height (PND-52): EP-1 (MUST NOT)
    # forbids an export a constant of its own, because a second value lets
    # the title on the screen and the title in the picture stand apart.
    (os.path.join(ADAPTER, 'image-exporter', 'image-exporter.ts'),
     lambda _erd: not_stored_block('NOT_STORED_DOCUMENT_TITLE_SIZES') + NEWLINE * 2
     + not_stored_block('NOT_STORED_CHROME_SCALE') + NEWLINE * 2
     # ⭐ CR-419: the title and task group names this unit draws AROUND the chart's
     # SVG are texts of the exported picture too (FR-039 MUST), and the chart's
     # own texts already carry the list inside that SVG.
     + not_stored_block('NOT_STORED_TYPEFACES'),
     ['docs/spec/_source/settings.json (table T-206)']),
    # ⭐ The width the properties panel opens to, which only the shell can put
    # into force: S-80 is what the DOCUMENT keeps and 0 is what "closed" means
    # there, so the open width has to be laid over the settings for the frame
    # that draws the panel and nowhere else. ⛔ It is not a document setting and
    # must not become one -- FR-052's drag is what writes S-80.
    # The four rows the frame run reads stand in frame-run.ts (CR-578 W9a moved
    # them out of frame-loop.ts); S-205 stays with the entry below.
    (os.path.join(FRAMEWORK, 'single-html-shell', 'frame-run.ts'),
     lambda _erd: not_stored_block('NOT_STORED_PROPERTIES_PANEL_SIZES') + NEWLINE * 2
     + not_stored_block('NOT_STORED_PROPERTIES_PANEL_FLOOR') + NEWLINE * 2
     + not_stored_block('NOT_STORED_SCHEDULE_FILTER_BAR_SIZES') + NEWLINE * 2
     # ⭐ FR-020's other half, in the one unit that can reach the store S-99a
     # names. ⛔ Not folded into the digest watermark-unlock.ts holds -- that one
     # is a row of table T-207 baked into the artifact, and this is a row of
     # table T-206 the environment may hold a different value for.
     + not_stored_block('NOT_STORED_WATERMARK_NAME'),
     ['docs/spec/_source/settings.json (table T-206)']),
    (os.path.join(FRAMEWORK, 'single-html-shell', 'frame-loop.ts'),
     lambda _erd: not_stored_block('NOT_STORED_SCROLLBAR_SIZES'),
     ['docs/spec/_source/settings.json (table T-206)']),
    # CR-929: the fixed-span picture's band height and right strip (IX-13), in
    # the one unit that lays that picture out.
    (os.path.join(FRAMEWORK, 'single-html-shell', 'export-scene.ts'),
     lambda _erd: not_stored_block('NOT_STORED_SPAN_PICTURE_SIZES'),
     ['docs/spec/_source/settings.json (table T-206)']),
    # CR-768 X-e: the word the screen writes to lastEditedBy (ED-1), in the
    # unit that writes through the gate (CR-578 W8 moved it out of frame-loop.ts).
    (os.path.join(FRAMEWORK, 'single-html-shell', 'document-write-gate.ts'),
     lambda _erd: edited_by_screen_block(),
     ['docs/spec/01-04-requirements.md (table T-229)']),
    # ⭐ The two lengths FR-018 measures a held entrance with, in their own
    # constant rather than beside the panel width in frame-loop.ts: they are
    # times and it is a width, and the seam differs -- S-171 is laid over the
    # settings of the frame being drawn, while S-172 and S-173 are counted off
    # the clock FT-4 of table T-078 gives the shell. ⛔ One shared constant
    # would say the two arrive the same way, and the paragraph above each is
    # what says how. They stand, with S-244, in frame-clock-wakes.ts, the one
    # unit that counts them (CR-554 15.6.7).
    (os.path.join(FRAMEWORK, 'single-html-shell', 'frame-clock-wakes.ts'),
     lambda _erd: not_stored_block('NOT_STORED_REPEAT_TIMES') + NEWLINE * 2
     + not_stored_block('NOT_STORED_SCALE_MESSAGE_TIMES') + NEWLINE * 2
     + not_stored_block('NOT_STORED_NOTIFICATION_TIMES'),
     ['docs/spec/_source/settings.json (table T-206)']),
    # The record's cap stands in the one unit that keeps the record,
    # interaction-record.ts (CR-554 15.6.7).
    (os.path.join(FRAMEWORK, 'single-html-shell', 'interaction-record.ts'),
     lambda _erd: not_stored_block('NOT_STORED_INTERACTION_RECORD_LIMITS'),
     ['docs/spec/_source/settings.json (table T-206)']),
    # The end pointers' sizes stand in the one unit that draws the pointer
    # pictures, pointer-shape.ts (CR-554 15.6.7).
    (os.path.join(FRAMEWORK, 'single-html-shell', 'pointer-shape.ts'),
     lambda _erd: not_stored_block('NOT_STORED_END_POINTER_SIZES'),
     ['docs/spec/_source/settings.json (table T-206)']),
    # CR-681: the wheel's line and notches stand in the unit that turns a host
    # wheel event into a turn of the schedule (table T-023's closing rule).
    (os.path.join(FRAMEWORK, 'dom-input-source', 'dom-input-source.ts'),
     lambda _erd: not_stored_block('NOT_STORED_WHEEL_UNITS'),
     ['docs/spec/_source/settings.json (table T-206)']),
    # ⭐ FR-020's digest, in the one unit that compares against it: the answer
    # is read off a field this layer drew and hashed with the browser's own
    # SHA-256, which LR-6 keeps out of every other layer. ⛔ Not folded into
    # the rows frame-run.ts holds -- they are rows of table T-206 and this is
    # a row of table T-207, and the two tables say different things about their
    # rows. It stands in watermark-unlock.ts (CR-554 15.6.7); the entry
    # re-exports it for the tests.
    (os.path.join(FRAMEWORK, 'single-html-shell', 'watermark-unlock.ts'),
     lambda _erd: watermark_block('WATERMARK_UNLOCK_DIGEST'),
     ['docs/spec/_source/settings.json (table T-207)']),
    # ⭐ FR-006's room, resolved on the side that can resolve it. S-199 is a
    # MULTIPLE of the control's own font size rather than a px, so what it is
    # multiplied by is not known here -- what IS known here is `halfWidthCharWidthOfFont`
    # (S-30), which FR-093's estimate needs and which does not cross IF-9.
    # CR-558 S-8: the number fields of the two annotation boxes take their
    # min / max from table T-217, which the column shapes do not carry.
    (os.path.join(ADAPTER, 'screen-renderer', 'properties-panel.ts'),
     lambda _erd: not_stored_block('NOT_STORED_PROPERTY_CONTROL_SIZES') + NEWLINE * 2
     + annotation_bounds_block() + NEWLINE * 2
     # CR-768: the selections table T-016 names and its Task rows.
     + property_item_unions_block(),
     ['docs/spec/_source/settings.json (tables T-206 and T-217)',
      'docs/spec/_source/property-items.json (table T-016)']),
    # ⭐ DFC-314: the one call site FR-019 gives a fixed radius, reading table
    # T-217's own default rather than a copy typed at the use-case that
    # creates a `HighlightBox`. CR-558 / CR-559: its bounds refuse a command
    # outside them (FR-019).
    (os.path.join(USECASE, 'edit-document', 'edit-annotation.ts'),
     lambda _erd: annotation_defaults_block() + NEWLINE * 2 + annotation_bounds_block(),
     ['docs/spec/_source/settings.json (table T-217)']),
    # CR-915 (BGQA84 Q4, CV-9): a color chosen on a box fill at opacity 0
    # writes the opacity field's default (S-371 / S-375) in the same edit.
    # CR-949 (PR-4): an Actual Start typed into a not-started task takes the
    # actualStop GO-6 gives, S-585 working minutes on with the time of day shown.
    (os.path.join(ADAPTER, 'input-command-translator', 'field-commit.ts'),
     lambda _erd: annotation_defaults_block() + NEWLINE * 2 + not_stored_block('NOT_STORED_DUMMY_ACTUAL_MINUTES'),
     ['docs/spec/_source/settings.json (table T-217)',
      'docs/spec/_source/settings.json (table T-206)']),
    # CR-558 S-3 / CR-559 S-3: a `null` look column is drawn with table T-217's
    # default. Resolved once here, in the geometry, so the renderer draws
    # numbers only. JDG-4120: no bounds here -- a file holding a value outside
    # them is refused on open (RS-25), so the geometry never clamps.
    (os.path.join(LAYOUT, 'schedule-geometry', 'highlight-box.ts'),
     lambda _erd: not_stored_block('NOT_STORED_HIGHLIGHT_HANDLE_SIZES') + NEWLINE * 2
     + annotation_defaults_block(),
     ['docs/spec/_source/settings.json (tables T-206 and T-217)']),
]


# ---- JDG-139: which generated constants leave their file ------------------
#
# The user's ruling of 2026-09-16: a generated constant is EXPORTED ONLY WHEN
# ANOTHER FILE READS IT. Every other constant is printed as a plain `const`,
# because an `export` nobody imports is a public name with no consumer -- it
# widens the face of the unit and says "something outside depends on this"
# when nothing does.
#
# The decision is made per COPY, a (file, constant) pair, and not per name:
# one row of table T-206 is printed into every unit that consumes it (see
# NOT_STORED_SIZES above), and each copy has its own readers. Judged by name,
# a copy nobody imports stays exported because another copy of the same name
# is imported somewhere else.
#
# The list is written out rather than worked out from the imports at
# generation time, for two reasons:
#   - publishing a name is a decision about the unit's public face, so it is
#     made in a reviewed line, not granted to whoever adds an import;
#   - this generator stays a function of the manuscripts and of this file --
#     its output does not change because a test gained or lost an import.
# The list cannot rot silently: this generator refuses an entry that names no
# constant it prints into that file, and check 30
# (.claude/skills/spec-graph-check/check-generated-constants.py) refuses an
# exported copy that no other file imports, a copy another file reads that is
# not exported (tsc sees a named import of it, but not a namespace read by a
# string key), and an entry sitting in the wrong one of the two groups below.
#
# Three stages, in the order the user ruled:
#   1. (done) take `export` off every copy no file of src/ or tests/ reads;
#   2. (done, DFC-619) rewrite the tests that read the READ_BY_TESTS_ONLY
#      copies so that they take the expected value from the settings table;
#   3. (done, DFC-619, except check 30) empty READ_BY_TESTS_ONLY; narrowing
#      check 30 to readers in src/ is left to that check's owner.
# Paths are relative to the repository root, with forward slashes.

# Copies at least one OTHER file of src/ imports.
PUBLISHED_READ_BY_SRC = {
    'src/adapter/input-command-translator/input-command-translator.ts': (
        'NOT_STORED_HOUR_WIDTH_CEILING',
        'NOT_STORED_PROPERTIES_PANEL_FLOOR',
        'NOT_STORED_ROW_BAND_CEILING_SEARCH',
        'NOT_STORED_TASK_GROUP_GRAB_SIZES',
        'NOT_STORED_VISIBLE_DAY_FLOOR',
        'NOT_STORED_ZOOM_STEP',
    ),
    'src/adapter/svg-renderer/svg-renderer.ts': (
        'NOT_STORED_DELAY_MARK_SIZES',
        'NOT_STORED_DEPENDENCY_SIZES',
        'NOT_STORED_DUAL_CURSOR_SIZES',
        # CR-728: schedule-overlays.ts draws the jump landing's ring (SJ-10).
        'NOT_STORED_JUMP_LANDING_RING_SIZES',
        'NOT_STORED_NAME_LABEL_WEIGHT',
        'NOT_STORED_RULER_WEEKDAY_SIZES',
        'NOT_STORED_SELECTION_SIZES',
        'WATERMARK_MARKS',
    ),
    'src/entity/document-model/document-settings/document-settings.ts': (
        'SETTINGS_BOUNDS',
        'SETTINGS_CONSTANTS',
        'SETTINGS_DEFAULTS',
        'SETTINGS_DERIVED',
    ),
    'src/entity/document-model/document/document.ts': (
        'TEXT_COLUMN_LENGTHS',
    ),
    'src/entity/document-model/edit-history/edit-history.ts': (
        'NOT_STORED_LIMITS',
    ),
    'src/entity/document-model/screen-state/screen-state.ts': (
        'NOT_STORED_SEARCH_WINDOW_FONT_SIZES',
    ),
    # CR-949: json-codec.ts judges a task's progress columns against the sets.
    'src/adapter/document-codec/mspdi-progress-reading.ts': (
        'PROGRESS_COLUMN_SETS',
    ),
    'src/entity/document-model/schedule/schedule-entities.ts': (
        'DIAGNOSIS_STATUSES',
        'PROGRESS_STATUSES',
        'COLUMN_DEFAULTS',
        'COLUMN_SHAPES',
        'DATE_COLUMNS',
        'DEFAULT_CALENDAR_VALUES',
        'ENTITY_ROWS',
    ),
    'src/entity/layout-engine/schedule-layout/label-placement.ts': (
        'NOT_STORED_SIZES',
    ),
    'src/entity/layout-engine/schedule-layout/schedule-layout.ts': (
        'NOT_STORED_LABEL_SIZES',
    ),
    'src/framework/dom-screen-surface/dom-screen-surface.ts': (
        'NOT_STORED_CONFIRMATION_RULE_SIZES',
        'NOT_STORED_DOCUMENT_TITLE_SIZES',
        'NOT_STORED_EXPORT_CHOOSER_SIZES',
        'NOT_STORED_HELP_SIZES',
        'NOT_STORED_ICON_SIZES',
        'NOT_STORED_PALETTE_GROUP_RULE_SIZES',
        'NOT_STORED_PALETTE_ROW_CAP',
        'NOT_STORED_ARMED_LABEL_SIZES',
        'NOT_STORED_PROPERTY_FIELD_SIZES',
        'NOT_STORED_HOLIDAY_SETTINGS_LIST_SIZES',
        'NOT_STORED_TASK_GROUP_BAND_SIZES',
        'NOT_STORED_TASK_GROUP_CONTROL_EDGE_SIZES',
        'NOT_STORED_TASK_GROUP_GRAB_COPY_SIZES',
        'NOT_STORED_TASK_GROUP_DROP_RING_SIZES',
        'NOT_STORED_TASK_GROUP_GRAB_STRIP_SIZES',
        'NOT_STORED_SEARCH_WINDOW_FONT_SIZES',
        'NOT_STORED_SEARCH_WINDOW_SIZES',
        'NOT_STORED_RE_DIAGNOSE_WEIGHT',
        'SCREEN_COLORS',
        'SEARCH_COLUMN_WIDTH_ROWS',
        'NOT_STORED_WHEEL_UNITS',
    ),
    'src/framework/single-html-shell/document-write-gate.ts': (
        # CR-768: document-file-flow.ts writes the same word (ED-1).
        'EDITED_BY_SCREEN',
    ),
    'src/framework/single-html-shell/frame-loop.ts': (
        'NOT_STORED_SCROLLBAR_SIZES',
    ),
    'src/framework/single-html-shell/watermark-unlock.ts': (
        'WATERMARK_UNLOCK_DIGEST',
    ),
    'src/use-case/edit-document/edit-document.ts': (
        'NOT_STORED_ZOOM_BOUNDS',
    ),
}

# Copies only tests/ reads. ⭐ Empty since DFC-619 (stages 2 and 3 of JDG-139):
# the tests that read these copies now take the expected value from the
# settings table (tests/fixtures/setting-number.ts), and a test that checks
# the generator itself reads the printed region as text. ⛔ Do not refill it:
# a test that wants a value reads table T-206, not an export.
PUBLISHED_READ_BY_TESTS_ONLY = {}

EXPORTED_CONST = re.compile(r'^export const ([A-Za-z_][A-Za-z0-9_]*)', re.M)


def published_in(rel):
    """The constants the file at `rel` exports, from both groups above."""
    return (set(PUBLISHED_READ_BY_SRC.get(rel, ()))
            | set(PUBLISHED_READ_BY_TESTS_ONLY.get(rel, ())))


def publish_only_listed(rel, body):
    """Take `export` off every generated constant the lists do not publish.

    The block builders all print `export const`; this is the one place that
    decides which of those keep the keyword, so no builder needs to know.
    """
    published = published_in(rel)
    printed = set(EXPORTED_CONST.findall(body))
    unknown = sorted(published - printed)
    if unknown:
        raise SystemExit(
            'generate_entity_types: the JDG-139 list publishes %s from %s, and '
            'this generator prints no such constant into that file. Take the '
            'entry out of PUBLISHED_READ_BY_SRC / PUBLISHED_READ_BY_TESTS_ONLY.'
            % (', '.join(unknown), rel))
    return EXPORTED_CONST.sub(
        lambda found: found.group(0) if found.group(1) in published
        else 'const %s' % found.group(1),
        body)


def refuse_unknown_published_files(written):
    """Stop when a list entry names a file this generator does not write."""
    listed = set(PUBLISHED_READ_BY_SRC) | set(PUBLISHED_READ_BY_TESTS_ONLY)
    stray = sorted(listed - set(written))
    if stray:
        raise SystemExit(
            'generate_entity_types: the JDG-139 list names %s, which is not a '
            'target of this generator.' % ', '.join(stray))


def provenance(sources):
    """The lines that lead a reader from this artifact back to its manuscript."""
    out = ['// Single source of truth:']
    out.extend('//   %s' % s for s in sources)
    out.append('// Rebuild: npm run gen   ||   npm run gen:check fails on drift.')
    return '\n'.join(out) + '\n'


def refuse_non_ascii_comments(rel, body):
    """Stop when a comment line of a region carries a character outside ASCII.

    src/ comments are ASCII only (docs/review/comment-rules-src.md, section 1).
    A generated region is where a manuscript's own words would otherwise reach
    src/ unseen, so this is checked on every run, --check included.
    tools/generate_json_schema_validator.py holds the same guard.
    """
    for number, line in enumerate(body.split('\n'), 1):
        if not line.lstrip().startswith(('//', '/*', '*')):
            continue
        bad = sorted(set(ch for ch in line if ord(ch) > 0x7E))
        if bad:
            raise SystemExit(
                'generate_entity_types: line %d of the region for %s is a '
                'comment carrying %s, and src/ comments are ASCII only:\n  %s'
                % (number, rel, ', '.join('U+%04X' % ord(ch) for ch in bad),
                   ascii(line)))


OPEN_LINE = re.compile(r'^' + re.escape(OPEN) + r'\r?$', re.M)


def refuse_quoted_open_marker(rel, text):
    """Stop unless the open marker stands once, on a line of its own (DFC-549).

    The region is cut at the FIRST occurrence of the marker. A comment that
    quotes the marker above the region would move the cut there, and the
    next run would overwrite the hand-written code between the quote and the
    close marker -- silently, with --check green afterwards.
    """
    quoted = text.count(OPEN)
    alone = len(OPEN_LINE.findall(text))
    if quoted == alone and alone <= 1:
        return
    raise SystemExit(
        'generate_entity_types: %s holds the open marker %d time(s), %d of them '
        'as a line of its own; a unit holds exactly one, alone on its line.\n'
        '  Reword the comment that quotes:\n    %s' % (rel, quoted, alone, OPEN))


# CR-766: a region another generator owns names its manuscript on the line after
# the marker (`// From docs/spec/_source/...`, tools/generate_document_commands.py);
# it is set aside before this generator counts or cuts its own, and put back after.
FOREIGN_REGION = re.compile(r'^' + re.escape(OPEN) + r'\r?\n// From docs/spec/_source/.*?^'
                            + re.escape(CLOSE) + r'$', re.M | re.S)
FOREIGN_MASK = '// <set aside: region %d of another generator>'


def region(text, body, rel='the unit'):
    """own_region() on the unit with every other generator's region set aside."""
    foreign = FOREIGN_REGION.findall(text)
    count = iter(range(len(foreign)))
    masked = FOREIGN_REGION.sub(lambda _match: FOREIGN_MASK % next(count), text)
    built = own_region(masked, body, rel)
    for number, one in enumerate(foreign):
        built = built.replace(FOREIGN_MASK % number, one, 1)
    return built


def own_region(text, body, rel='the unit'):
    """Replace the marked region, leaving everything around it untouched.

    Only what sits between the two markers belongs to this generator. What a
    person writes after the region is theirs, so the separating blank line is
    normalized rather than eaten -- otherwise --check would call a filled-in
    unit "drifted" for a newline nobody typed.
    """
    refuse_quoted_open_marker(rel, text)
    block = '%s\n%s\n%s\n' % (OPEN, body, CLOSE)
    if OPEN in text:
        head, rest = text.split(OPEN, 1)
        _old, tail = rest.split(CLOSE, 1)
        tail = tail.lstrip('\n')
        return head + block + ('\n' + tail if tail else '')
    # ⛔ A marker this generator no longer recognizes. Appending would leave two
    # regions in the file and nothing would say so, which is exactly what
    # happened when CR-175 moved the manuscript.
    if STALE in text:
        raise SystemExit(
            'generate_entity_types: found an unrecognized generated marker.\n'
            '  Replace the "%s…" line with:\n    %s\n  then run this again.'
            % (STALE, OPEN))
    if text and not text.endswith('\n'):
        text += '\n'
    return text + '\n' + block


def main():
    erd = memory_view(json.load(io.open(ERD, encoding='utf-8'),
                                object_pairs_hook=collections.OrderedDict))
    checking = '--check' in sys.argv
    drift = 0
    refuse_unknown_published_files(
        os.path.relpath(path, ROOT).replace('\\', '/') for path, _b, _s in TARGETS)

    for path, build, sources in TARGETS:
        if not os.path.exists(path):
            say('MISSING  %s -- run tools/generate_unit_tree.py first'
                % os.path.relpath(path, ROOT).replace('\\', '/'))
            return 1
        current = io.open(path, encoding='utf-8', newline='').read()
        # The manuscript's path rides in the body, not in the marker: the body
        # is rewritten every run, so moving the manuscript can never make the
        # region undiscoverable (see the note on OPEN).
        rel = os.path.relpath(path, ROOT).replace('\\', '/')
        printed = build(erd)
        if printed is None:
            # CR-589: a unit that holds no region and has nothing to print yet
            if OPEN in current:
                raise SystemExit('generate_entity_types: %s holds a region and '
                                 'its builder printed nothing for it' % rel)
            continue
        body = publish_only_listed(rel, provenance(sources) + printed)
        refuse_non_ascii_comments(rel, body)
        wanted = region(current, body, rel)
        if checking:
            if current != wanted:
                say('DRIFTED  %s no longer matches erd.json -- rerun '
                    'generate_entity_types.py' % rel)
                drift = 1
            continue
        io.open(path, 'w', encoding='utf-8', newline='\n').write(wanted)
        say('wrote %s' % rel)

    if checking and drift == 0:
        say('OK       the generated types still match erd.json')
    return drift


if __name__ == '__main__':
    sys.exit(main())
