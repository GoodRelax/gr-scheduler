# -*- coding: utf-8 -*-
"""Print the document commands' types into src/ from their manuscript.

    python tools/generate_document_commands.py
    python tools/generate_document_commands.py --check

READS   docs/spec/_source/document-commands.json (table T-108, the commands
        applyDocumentChange takes and the values each one carries -- CR-766,
        JDG-2162), through docs/spec/_source/document_commands_json_to_md.py,
        which refuses an invalid manuscript first; the column a value points at
        is read from erd.json / settings.json there, and its JSON shape from
        docs/spec/_source/grs-document.schema.json here.
WRITES  one region per unit, the one that opens
        `// <generated -- do not edit by hand>` followed by the line naming
        document-commands.json, up to its `// </generated>`:

          src/use-case/edit-document/edit-task.ts            TaskCommand
          src/use-case/edit-document/edit-task-group.ts      TaskGroupCommand
          src/use-case/edit-document/edit-dependency.ts      DependencyCommand
          src/use-case/edit-document/edit-annotation.ts      AnnotationCommand
          src/use-case/edit-document/edit-resource.ts        ResourceCommand
          src/use-case/edit-document/edit-calendar.ts        CalendarCommand
          src/use-case/edit-document/edit-project.ts         ProjectCommand
          src/use-case/edit-document/whole-schedule-shift.ts WholeScheduleShiftCommand
          src/use-case/edit-document/edit-baseline-task.ts   BaselineTaskCommand
          src/use-case/edit-document/edit-change-log.ts      ChangeLogCommand
          src/use-case/edit-document/edit-document-settings.ts DocumentSettingsCommand
          src/use-case/edit-document/edit-document.ts        UnimplementedDocumentCommand,
                                                             DocumentCommand and
                                                             COMMAND_KINDS_BY_UNION
          src/entity/layout-engine/schedule-layout/name-label.ts
                                                             LengthLetter, the values of
                                                             TypedLag.lagUnit: the letters
                                                             a length is spelled in (TX-10)
          src/adapter/screen-renderer/properties-panel.ts    LENGTH_LETTERS, the same values
          src/adapter/document-codec/grs-json-schema.ts      SHAPE_OF_COMMAND_KIND, the shape of each
                                                             command as the walker there reads
                                                             it (DFC-2856)

        and, through tools/generate_mcp_tool_descriptions.py, which calls
        with_command_shapes() below, the input shape of the AM-7 MCP tool: the
        stamp, and each command as an object whose `type` is one of the
        confirmed names of table T-108 (no oneOf -- AG-12 (8)).
WRITES  docs/spec/_source/grs-commands.schema.json whole: the JSON Schema of
        the commands, one oneOf branch per command of table T-108 with its type,
        keys, types and description -- the second MCP resource of the relay
        (AG-12 (8), design-mcp-relay.md 3.1). Generated -- do not edit it by
        hand; rebuild with `npm run gen` (`npm run gen:check` fails on drift).

⭐ A VALUE THAT WRITES A COLUMN IS TYPED BY THAT COLUMN (CR-766 X-d). Its type
is the entity's own field, present (`NonNullable<NonNullable<Task['grs']>['startSlopeElapsedMinutes']>`,
`NonNullable<DocumentSettings['dayWidthPx']>`), a list as the manuscript says;
only a value that is no column carries a type of its own. So tsc, not a copy,
keeps the two equal. No value is null (CR-851, JDG-3309).

⭐ AN EDIT COMMAND (CR-851, JDG-3267, JDG-3268) carries `set` and `clear`: its
`edit` names the edited object and the JSON Pointers into it that may be set
and cleared. The pointers are resolved in grs-document.schema.json, so `set`
follows the beta keys and nesting; each gets `<Command>Set` / `<Command>Clear`
types in the unit, and one schema branch per edited object (editTableWindow).
The command is named by `type` (JDG-3773).

⭐ A SET THE CODE WALKS IS PRINTED, NEVER RETYPED (check 69). The router reads
COMMAND_KINDS_BY_UNION; a shape whose every field is optional (a command
writes only the fields it carries) gets `<SHAPE>_FIELD_NAMES`; and the letters
of TypedLag.lagUnit are printed into each unit that uses them -- the length
speller of ScheduleLayout and the Properties Panel of ScreenRenderer -- since
neither may import EditDocument (no declared edge).

⭐ A SHAPE IS DECLARED HERE TOO. The shapes a command carries (PastePlacement,
TableView ...) are declared in the region of the first unit that uses one. A
shape marked `inline` is declared nowhere and printed where it is used. A shape
marked `elsewhere` is declared by hand by another component (RememberedActual,
of ScreenState); the region holds its field names against the manuscript at
compile time (SHAPE_FIELDS_MATCH).

⚠️ A TYPE NAME IS NOT IMPORTED HERE. The regions use the names the manuscript
and erd.json give; each unit imports them by hand outside its region, so tsc
refuses a name nobody brings in.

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
ROOT = os.path.dirname(HERE)
SPEC_SOURCE = os.path.join(ROOT, 'docs', 'spec', '_source')
sys.path.insert(0, SPEC_SOURCE)
import document_commands_json_to_md as manuscript  # noqa: E402
import erd_json_to_schema  # noqa: E402
# CR-796: the English an MCP client reads, checked the one way (design-mcp-relay.md 3.1).
from generate_agent_api import english  # noqa: E402

REL_SOURCE = 'docs/spec/_source/document-commands.json'
REL_SELF = 'tools/generate_document_commands.py'
REL_DOCUMENT_SCHEMA = 'docs/spec/_source/grs-document.schema.json'
REL_ERD = 'docs/spec/_source/erd.json'
UNIT_DIR = 'src/use-case/edit-document/'

OPEN = '// <generated -- do not edit by hand>'
CLOSE = '// </generated>'
HEADER_PREFIX = '// From %s (' % REL_SOURCE
HEADER = HEADER_PREFIX + '%s).'

# Each union and the unit that declares it, in the order DocumentCommand joins them.
UNITS = [
    ('TaskCommand', 'edit-task.ts'),
    ('TaskGroupCommand', 'edit-task-group.ts'),
    ('DependencyCommand', 'edit-dependency.ts'),
    ('AnnotationCommand', 'edit-annotation.ts'),
    ('ResourceCommand', 'edit-resource.ts'),
    ('CalendarCommand', 'edit-calendar.ts'),
    ('ProjectCommand', 'edit-project.ts'),
    ('WholeScheduleShiftCommand', 'whole-schedule-shift.ts'),
    ('BaselineTaskCommand', 'edit-baseline-task.ts'),
    ('ChangeLogCommand', 'edit-change-log.ts'),
    ('DocumentSettingsCommand', 'edit-document-settings.ts'),
]
UNIMPLEMENTED = manuscript.UNIMPLEMENTED
ROUTER_UNIT = 'edit-document.ts'
# The router's const of the command names of each union.
KINDS_NAME = 'COMMAND_KINDS_BY_UNION'
# The enum whose values are the letters of a length (TX-10), and the units that
# use them: the speller as a type, the Properties Panel as an array it walks.
LENGTH_LETTER_FIELD = ('Lag', 'displayUnit')
LENGTH_LETTER_UNITS = [
    ('src/entity/layout-engine/schedule-layout/name-label.ts', 'type'),
    ('src/adapter/screen-renderer/properties-panel.ts', 'const'),
]
SETTINGS_TYPE = 'DocumentSettings'
# The erd.json entities that are no $def: the root and the object its scheduleData holds (CR-851).
INLINE_ENTITY_PARTS = {'ScheduleDocument': [], 'ScheduleData': ['properties', 'scheduleData']}
# JDG-3773: the key that names the command (JDG-3564: `kind` is used nowhere).
DISCRIMINATOR = 'type'
TS_OF_WORD = {'string': 'string', 'integer': 'number', 'number': 'number', 'boolean': 'boolean'}
JSON_OF_WORD = {'string': 'string', 'integer': 'integer', 'number': 'number', 'boolean': 'boolean'}
# A union alternative longer than this is printed one field per line.
LINE_WIDTH = 110
# The AM-7 argument type whose MCP input shape this generator prints.
WRITE_REQUEST_TYPE = 'WriteRequest'
COMMAND_LIST_TYPE = 'readonly DocumentCommand[]'
STAMP_TYPE = 'DocumentStamp'
# A named Agent API argument type that is a union of string values held by a value of one command here,
# as src defines it (TableWindowName = the tableWindow of editTableWindow, edit-document-settings.ts).
# The MCP input prints it as the string enum of those values, not as an object (design-mcp-relay.md 3.1).
NAMED_STRING_UNIONS = {'TableWindowName': ('editTableWindow', 'tableWindow')}
DROPPED_SCHEMA_KEYS = ('description', 'default', '$comment', 'title', 'examples')

# A command date-time and day are the form GRS writes plus what IMPS-764 reads: a Z or a
# +HH:MM / +HHMM offset up to 14:00 with minutes up to 59, and, for a date-time, fractional
# seconds, which GRS converts and drops. Every text these patterns take is one the
# conversion function reads (not the other way: the function also reads a date alone in a
# date-time column). The document schema keeps the written form. Wave C1's test runs the
# taken and refused examples of cr-766 through convertedDateTimeOf.
OFFSET_PATTERN = '(?:Z|[+-](?:(?:0\\d|1[0-3]):?[0-5]\\d|14:?00))'
COMMAND_READ_PATTERNS = {
    '#/$defs/DateTime': '^\\d{4}-\\d{2}-\\d{2}T\\d{2}:\\d{2}:\\d{2}(?:\\.\\d+)?' + OFFSET_PATTERN + '?$',
    '#/$defs/Day': '^\\d{4}-\\d{2}-\\d{2}' + OFFSET_PATTERN + '?$',
}
# The second MCP resource of the relay (AG-12 (8), design-mcp-relay.md 3.1).
REL_COMMANDS_SCHEMA = 'docs/spec/_source/grs-commands.schema.json'
COMMANDS_SCHEMA_ID = 'https://goodrelax.github.io/gr-scheduler/spec/_source/grs-commands.schema.json'
JSON_SCHEMA_DIALECT = 'https://json-schema.org/draft/2020-12/schema'
COMMANDS_SCHEMA_TITLE = 'GRS document commands'
COMMANDS_SCHEMA_COMMENT = (
    'Generated from docs/spec/_source/document-commands.json (table T-108, the commands applyCommands '
    'takes), the column shapes from docs/spec/_source/grs-document.schema.json. Never edit by hand. '
    'Rebuild: npm run gen -- npm run gen:check fails on drift. The generator is '
    'tools/generate_document_commands.py. One definition per command under $defs, keyed by its name, and '
    'a oneOf naming them in the order of the table; a command with a choice of shapes holds a oneOf of its own.')
COMMANDS_SCHEMA_DESCRIPTION = (
    'One command of the batch applyCommands takes: type names the command, the other keys are '
    'the values the command carries. A value that writes a column of the document has the shape of the same column '
    'in grs-document.schema.json.')
# CR-796: the head of the kind description; one line per command follows, from its English.
KIND_DESCRIPTION = (
    'The command. The keys and types of each command are in the resource grs-commands.schema.json. '
    'What each command does:')


def path_of(rel):
    return os.path.join(ROOT, *rel.split('/'))


def say(message):
    """The cp932 guard every generator in this tree carries.

    @purity non-pure
    """
    enc = getattr(sys.stdout, 'encoding', None) or 'utf-8'
    sys.stdout.write(message.encode(enc, 'replace').decode(enc) + '\n')


def stop(message):
    """@purity non-pure"""
    say('%s: %s' % (REL_SELF, message))
    sys.exit(1)


def load():
    """(doc, columns) of the manuscript, or stop when the printer refuses it.

    @purity semi-pure-mutable
    """
    doc, columns = manuscript.load_valid()
    if doc is None:
        for one in columns:
            say('  %s' % one)
        stop('%s is not valid; run docs/spec/_source/document_commands_json_to_md.py' % REL_SOURCE)
    return doc, columns


# ---------------------------------------------------------------- TypeScript

def path_type(root, parts):
    """`NonNullable<NonNullable<Task['grs']>['startSlopeElapsedMinutes']>`: the code's own type
    of the property a path names below the type `root`, present (CR-851: no property is null).

    @purity pure
    """
    node = root
    for index, part in enumerate(parts):
        node = "%s['%s']" % (node if index == 0 else 'NonNullable<%s>' % node, part)
    return 'NonNullable<%s>' % node


def column_type(row_id, columns):
    """The code's own type of the column an AT- or S- row names (a nested one by its path).

    @purity pure
    """
    if row_id in columns.at:
        entity, name, _schema = columns.at[row_id]
        return path_type(entity, name.split('.'))
    return path_type(SETTINGS_TYPE, columns.s[row_id].split('.'))


def literal(text):
    """@purity pure"""
    return "'%s'" % text


def joined(parts):
    """@purity pure"""
    return ' | '.join(parts)


def own_type(value, doc, columns):
    """The type of a value that writes `type`, before list and null.

    @purity pure
    """
    kind = value['type']
    if kind in TS_OF_WORD:
        return TS_OF_WORD[kind]
    if kind == 'enum':
        if 'valuesOf' in value:
            return joined(literal(columns.s[one]) for one in value['valuesOf'])
        return joined(literal(one) for one in value['values'])
    if kind == 'map':
        return 'Readonly<Record<%s, %s>>' % (TS_OF_WORD[value['keyType']],
                                            TS_OF_WORD[value['valueType']])
    shape = manuscript.shapes_by_name(doc).get(kind)
    if shape is not None and shape.get('inline'):
        return inline_object(shape['fields'], doc, columns)
    return kind


def value_type(value, doc, columns):
    """The TypeScript type of one value, narrowed as the manuscript says.

    @purity pure
    """
    if 'type' in value:
        base = own_type(value, doc, columns)
    else:
        base = column_type(manuscript.pointers(value)[0], columns)
    if value.get('list'):
        base = 'readonly %s[]' % (('(%s)' % base) if ' | ' in base else base)
    return base


def field_text(value, doc, columns):
    """@purity pure"""
    return 'readonly %s%s: %s' % (value['name'], '?' if value.get('optional') else '',
                                  value_type(value, doc, columns))


def inline_object(fields, doc, columns):
    """@purity pure"""
    return '{ %s }' % '; '.join(field_text(one, doc, columns) for one in fields)


def alternative_lines(row, doc, columns, selector=None, edit_type=None):
    """One command as an alternative of its union (an edit command: one per edited object).

    @purity pure
    """
    plain = [value for value in row['values'] if 'oneOf' not in value]
    choice = [value for value in row['values'] if 'oneOf' in value]
    fields = ["readonly %s: '%s'" % (DISCRIMINATOR, row['name'])]
    for one in plain:
        if selector is not None and one['name'] == row['edit']['by']:
            fields.append("readonly %s: '%s'" % (one['name'], selector))
        else:
            fields.append(field_text(one, doc, columns))
    if edit_type is not None:
        fields += ['readonly set?: %sSet' % edit_type, 'readonly clear?: readonly %sClear[]' % edit_type]
    tail = ' & (%s))' % joined(choice[0]['oneOf']) if choice else ''
    head = '  | (' if choice else '  | '
    shown = '%s{ %s }%s' % (head, '; '.join(fields), tail)
    if len(shown) <= LINE_WIDTH:
        return [shown]
    return [head + '{'] + ['      %s' % one for one in fields] + ['    }%s' % tail]


def union_lines(name, rows, doc, columns, schema):
    """The edit commands' set and clear types first, then the union.

    @purity pure
    """
    declared, out = [], ['// Spec: %s' % doc['table']['id'], 'export type %s =' % name]
    for row in rows:
        if 'edit' not in row:
            out += alternative_lines(row, doc, columns)
            continue
        for selector, obj in edited_objects(row):
            stem = pascal(row['name']) + (pascal(selector) if selector else '')
            declared += edit_type_lines(stem, row, obj, columns, schema)
            out += alternative_lines(row, doc, columns, selector, stem)
    return declared + out


# ---------------------------------------------------------------- edit commands (CR-851)

def pascal(name):
    """`editTask` -> `EditTask`.

    @purity pure
    """
    return name[:1].upper() + name[1:]


def edited_objects(row):
    """[(selector value or None, object)] an edit command edits: one, or one per value of `by`.

    @purity pure
    """
    spec = row['edit']
    if 'objects' in spec:
        return list(spec['objects'].items())
    return [(None, spec['object'])]


def object_root(obj, columns):
    """(code type, schema pointer parts) of an edited object: an entity, documentSettings or an S- row.

    @purity pure
    """
    if obj == manuscript.SETTINGS_OBJECT:
        return SETTINGS_TYPE, ['properties', 'documentSettings']
    if obj in columns.s:
        key = columns.s[obj].split('.')
        parts = ['properties', 'documentSettings']
        for one in key:
            parts += ['properties', one]
        return path_type(SETTINGS_TYPE, key), parts
    return obj, ['$defs', obj]


def held_pointers(row, obj, columns):
    """(set, clear) pointers of an edit command that name a property of `obj`.

    @purity pure
    """
    spec = row['edit']
    held = [one for one in spec['set'] if columns.place(obj, one)]
    return held, [one for one in spec['clear'] if one in held or any(one.startswith(s + '/') for s in held)]


def pointer_tree(pointers):
    """{part: subtree or None (a leaf)} of the set pointers, in their order.

    @purity pure
    """
    tree = collections.OrderedDict()
    for pointer in pointers:
        node = tree
        parts = pointer.strip('/').split('/')
        for part in parts[:-1]:
            node = node.setdefault(part, collections.OrderedDict())
        node[parts[-1]] = None
    return tree


def set_type_lines(root, tree, parts, depth):
    """The members of a set type: a leaf is the property's own type, a branch a nested object.

    @purity pure
    """
    pad = '  ' * depth
    out = []
    for part, below in tree.items():
        if below is None:
            out.append('%sreadonly %s?: %s' % (pad, part, path_type(root, parts + [part])))
        else:
            out.append('%sreadonly %s?: {' % (pad, part))
            out += set_type_lines(root, below, parts + [part], depth + 1)
            out.append('%s}' % pad)
    return out


def edit_type_lines(stem, row, obj, columns, schema):
    """`<Stem>Set` and `<Stem>Clear` of one edit command and one edited object.

    @purity pure
    """
    root, _parts = object_root(obj, columns)
    held, clear = held_pointers(row, obj, columns)
    out = ['// Spec: T-108, %s' % row['id'], 'export interface %sSet {' % stem]
    out += set_type_lines(root, pointer_tree(held), [], 1) + ['}']
    shown = 'export type %sClear = %s' % (stem, joined(literal(one) for one in clear) or 'never')
    if len(shown) <= LINE_WIDTH:
        return out + [shown] + clear_list_lines(stem, clear) + ['']
    return out + ['export type %sClear =' % stem] + ['  | %s' % literal(one) for one in clear] + clear_list_lines(stem, clear) + ['']


# The clear lists another file of src/ imports; every other one is a plain `const` (JDG-139).
# edit-document.ts reads the text-column ones to name the clear in an empty-text refusal (IMPS-2225);
# EDIT_COMMENT_BOX_CLEARS stays plain: its file is also generate_entity_types.py's, whose JDG-139 list
# publishes only what that generator prints, so edit-annotation.ts hands it out by commentBoxClears().
CLEARS_READ_ELSEWHERE = frozenset([
    'EDIT_TASK_STYLE_CLEARS', 'EDIT_TASK_GROUP_CLEARS',
    'EDIT_TASK_CLEARS', 'EDIT_PROJECT_CLEARS', 'EDIT_RESOURCE_CLEARS',
])


def clear_list_lines(stem, clear):
    """`<STEM>_CLEARS`: the clear pointers of one edit command as a value, for the refusal of any other.

    @purity pure
    """
    name = '%s_CLEARS' % re.sub(r'(?<!^)(?=[A-Z])', '_', stem).upper()
    keyword = 'export const' if name in CLEARS_READ_ELSEWHERE else 'const'
    head = '%s %s: readonly %sClear[] = ' % (keyword, name, stem)
    shown = head + '[%s]' % ', '.join(literal(one) for one in clear)
    if len(shown) <= LINE_WIDTH:
        return [shown]
    return [head + '['] + ['  %s,' % literal(one) for one in clear] + [']']


def shapes_used_by(rows, doc):
    """The declared shapes the rows use, directly or through another shape, in first use order.

    @purity pure
    """
    shapes = manuscript.shapes_by_name(doc)
    found = []

    def visit(value):
        for name in [value.get('type')] + list(value.get('oneOf', [])):
            shape = shapes.get(name)
            if shape is None or name in found:
                continue
            found.append(name)
            for one in manuscript.fields_of(shape):
                visit(one)

    for row in rows:
        for value in row['values']:
            visit(value)
    return [shapes[name] for name in found if not shapes[name].get('inline')]


def names_of(fields):
    """@purity pure"""
    return joined(literal(one['name']) for one in fields) or 'never'


def shape_checks(shape):
    """The SameFieldNames lines that hold one declared shape.

    @purity pure
    """
    code = shape['name']
    if 'variants' not in shape:
        return ['SameFieldNames<%s, %s>' % (code, names_of(shape['fields']))]
    tag = shape['discriminant']
    checks = ["SameFieldNames<Record<%s['%s'], true>, %s>" % (
        code, tag, joined(literal(v['tag']) for v in shape['variants']))]
    for variant in shape['variants']:
        checks.append("SameFieldNames<Extract<%s, { readonly %s: '%s' }>, %s>" % (
            code, tag, variant['tag'],
            joined([literal(tag)] + [literal(one['name']) for one in variant['fields']])))
    return checks


def variant_lines(shape, variant, doc, columns):
    """One alternative of a shape with variants.

    @purity pure
    """
    tag = shape['discriminant']
    fields = ["readonly %s: '%s'" % (tag, variant['tag'])] + [
        field_text(one, doc, columns) for one in variant['fields']]
    shown = '  | { %s }' % '; '.join(fields)
    if len(shown) <= LINE_WIDTH:
        return [shown]
    return ['  | {'] + ['      %s' % one for one in fields] + ['    }']


def shape_declaration(shape, doc, columns):
    """The code's declaration of one shape the manuscript defines.

    @purity pure
    """
    out = ['// Spec: %s' % doc['table']['id']]
    if 'variants' not in shape:
        out.append('export interface %s {' % shape['name'])
        out += ['  %s' % field_text(one, doc, columns) for one in shape['fields']]
        return out + ['}']
    out.append('export type %s =' % shape['name'])
    for variant in shape['variants']:
        out += variant_lines(shape, variant, doc, columns)
    return out


def checks_lines(shapes):
    """@purity pure"""
    if not shapes:
        return []
    checks = [one for shape in shapes for one in shape_checks(shape)]
    return [
        '',
        '// Spec: T-108',
        '// Why: another component declares these shapes; their field names are held against table T-108 here.',
        'type SameFieldNames<TValue, TNames extends PropertyKey> = [keyof TValue] extends [TNames]',
        '  ? ([TNames] extends [keyof TValue] ? true : false)',
        '  : false',
        'const SHAPE_FIELDS_MATCH: [',
    ] + ['  %s,' % one for one in checks] + [
        '] = [%s]' % ', '.join('true' for _ in checks),
        'void SHAPE_FIELDS_MATCH',
    ]


def rows_of(doc, union):
    """@purity pure"""
    return [row for row in doc['rows'] if row['union'] == union]


def upper_snake(name):
    """`TaskGroupCommand` -> `TASK_GROUP_COMMAND`.

    @purity pure
    """
    return re.sub(r'(?<=[a-z0-9])(?=[A-Z])', '_', name).upper()


def const_lines(name, items, suffix=' as const'):
    """A const array of string literals, on one line when it fits.

    @purity pure
    """
    shown = 'const %s = [%s]%s' % (name, ', '.join(literal(one) for one in items), suffix)
    if len(shown) <= LINE_WIDTH:
        return [shown]
    return ['const %s = [' % name] + ['  %s,' % literal(one) for one in items] + [']%s' % suffix]


def is_patch_shape(shape):
    """A shape every field of which is optional: a command writes only the fields it carries.

    @purity pure
    """
    return 'variants' not in shape and bool(shape['fields']) and all(
        one.get('optional') for one in shape['fields'])


def field_names_name(shape):
    """`ProjectProfileFields` -> `PROJECT_PROFILE_FIELD_NAMES`.

    @purity pure
    """
    stem = upper_snake(shape['name'])
    if stem.endswith('_FIELDS'):
        stem = stem[:-len('_FIELDS')]
    return stem + '_FIELD_NAMES'


def field_names_lines(shape, doc):
    """The field names of a patch shape, which the unit walks to write only what a command carries.

    @purity pure
    """
    return [''] + const_lines(
                field_names_name(shape), [one['name'] for one in shape['fields']],
                " as const satisfies readonly (keyof %s)[]" % shape['name'])


def kinds_lines(doc):
    """The command names of each union, which the router reads to send a command to its aggregate.

    @purity pure
    """
    out = ['',
           '// Spec: %s' % doc['table']['id'],
           '// Why: the router reads the commands of each union here rather than a hand copy (check 69).',
           'const %s = {' % KINDS_NAME]
    for name, _unit in UNITS:
        kinds = [row['name'] for row in rows_of(doc, name)]
        shown = '  %s: [%s],' % (name, ', '.join(literal(one) for one in kinds))
        if len(shown) <= LINE_WIDTH:
            out.append(shown)
        else:
            out += ['  %s: [' % name] + ['    %s,' % literal(one) for one in kinds] + ['  ],']
    return out + ['} as const']


def length_letters(doc):
    """The values of the enum that holds the letters of a length.

    @purity pure
    """
    shape_name, field_name = LENGTH_LETTER_FIELD
    shape = manuscript.shapes_by_name(doc).get(shape_name)
    fields = [one for one in manuscript.fields_of(shape) if one['name'] == field_name] if shape else []
    if not fields or fields[0].get('type') != 'enum' or 'values' not in fields[0]:
        stop('%s holds no enum %s.%s' % (REL_SOURCE, shape_name, field_name))
    return fields[0]['values']


def length_letter_regions(doc):
    """(unit, what, lines) of each unit that spells or reads the letters of a length.

    The speller is typed over them; the Properties Panel walks them at run time.
    Each unit gets its own copy, so no name crosses a component folder for them.

    @purity pure
    """
    letters = length_letters(doc)
    what = 'table %s, %s.%s' % (doc['table']['id'], LENGTH_LETTER_FIELD[0], LENGTH_LETTER_FIELD[1])
    see = '// Spec: %s, TX-10' % doc['table']['id']
    out = []
    for unit, form in LENGTH_LETTER_UNITS:
        if form == 'type':
            body = 'type LengthLetter = %s' % joined(literal(one) for one in letters)
        else:
            body = 'const LENGTH_LETTERS = [%s] as const' % ', '.join(literal(one) for one in letters)
        if len(body) > LINE_WIDTH:
            stop('the letters of %s no longer fit one line' % what)
        out.append((unit, what, [see, body]))
    return out


def regions(doc, columns, schema):
    """(unit, what, lines) for every unit, in UNITS order and then the router.

    @purity pure
    """
    known = set(name for name, _unit in UNITS) | {UNIMPLEMENTED}
    for row in doc['rows']:
        if row['union'] not in known:
            stop('%s names the union %s, which no unit of %s declares' % (row['id'], row['union'], REL_SELF))
    placed = set()
    out = []
    for name, unit in UNITS:
        rows = rows_of(doc, name)
        if not rows:
            stop('no command of %s names the union %s' % (REL_SOURCE, name))
        shapes = [one for one in shapes_used_by(rows, doc) if one['name'] not in placed]
        placed.update(one['name'] for one in shapes)
        declared = []
        for shape in shapes:
            if not shape.get('elsewhere'):
                declared += shape_declaration(shape, doc, columns)
                if is_patch_shape(shape):
                    declared += field_names_lines(shape, doc)
                declared += ['']
        held = [shape for shape in shapes if shape.get('elsewhere')]
        out.append((UNIT_DIR + unit, 'table %s, %s' % (doc['table']['id'], name),
                    declared + union_lines(name, rows, doc, columns, schema) + checks_lines(held)))
    pending = rows_of(doc, UNIMPLEMENTED)
    router = []
    if pending:
        router += ['// Spec: %s, %s' % (doc['table']['id'], ', '.join(row['id'] for row in pending)),
                   '// Why: rows of table T-108 nothing implements yet; editDocument refuses them as no aggregate owns them.']
        router += union_lines(UNIMPLEMENTED, pending, doc, columns, schema)[1:]
        router.append('')
    router += ['// Spec: %s' % doc['table']['id'], 'export type DocumentCommand =']
    router += ['  | %s' % name for name, _unit in UNITS]
    if pending:
        router.append('  | %s' % UNIMPLEMENTED)
    router += kinds_lines(doc)
    out.append((UNIT_DIR + ROUTER_UNIT, 'table %s, DocumentCommand' % doc['table']['id'], router))
    return out + length_letter_regions(doc)


def rewritten(rel, text, what, lines):
    """The unit with its region replaced, or stop when it has none or two.

    @purity pure
    """
    pattern = re.compile(re.escape(OPEN) + r'\r?\n' + re.escape(HEADER_PREFIX)
                         + r'[^\n]*\n.*?' + re.escape(CLOSE), re.S)
    found = pattern.findall(text)
    if len(found) != 1:
        stop('%s holds %d region(s) naming %s; it must hold exactly one' % (rel, len(found), REL_SOURCE))
    newline = '\r\n' if found[0].count('\r\n') * 2 > found[0].count('\n') else '\n'
    body = newline.join([OPEN, HEADER % what] + lines + [CLOSE])
    return pattern.sub(lambda _match: body, text, count=1)


# ---------------------------------------------------------------- MCP input shape

def file_rules(node):
    """Every schemaNote.fileRule of erd.json: a rule of a whole file, which no command repeats.

    @purity pure
    """
    if isinstance(node, list):
        return [rule for one in node for rule in file_rules(one)]
    if not isinstance(node, dict):
        return []
    own = [node['schemaNote']['fileRule']] if 'fileRule' in node.get('schemaNote', {}) else []
    return own + [rule for one in node.values() for rule in file_rules(one)]


def without_file_rules(node, rules):
    """The schema with each file rule cut from the end of the description that holds it (CR-974).

    @purity pure
    """
    if isinstance(node, list):
        return [without_file_rules(one, rules) for one in node]
    if not isinstance(node, dict):
        return node
    out = collections.OrderedDict((key, without_file_rules(one, rules)) for key, one in node.items())
    for rule in rules:
        if isinstance(out.get('description'), str) and out['description'].endswith(' ' + rule):
            out['description'] = out['description'][:-len(rule) - 1]
    return out


def document_schema():
    """@purity semi-pure-mutable"""
    schema, _problems = erd_json_to_schema.build(erd_json_to_schema.MEMORY)
    rules = file_rules(json.load(io.open(path_of(REL_ERD), encoding='utf-8')))
    return without_file_rules(schema, rules)


def resolve_ref(ref, schema):
    """The node a local $ref names, any depth (`#/$defs/ShapeStyle/properties/fill`).

    @purity pure
    """
    node = schema
    for part in ref.lstrip('#').strip('/').split('/'):
        node = node[part.replace('~1', '/').replace('~0', '~')]
    return node


def cleaned(node, schema, seen=()):
    """A column's JSON schema with its references resolved and its notes dropped.

    A definition reached again inside itself is cut to a bare object.

    @purity pure
    """
    if isinstance(node, list):
        return [cleaned(one, schema, seen) for one in node]
    if not isinstance(node, dict):
        return node
    if '$ref' in node:
        ref = node['$ref']
        if ref in seen:
            return {'type': 'object'}
        read = cleaned(resolve_ref(ref, schema), schema, seen + (ref,))
        if ref in COMMAND_READ_PATTERNS and 'pattern' in read:
            read = dict(read, pattern=COMMAND_READ_PATTERNS[ref])
        return read
    return dict((key, cleaned(one, schema, seen)) for key, one in node.items()
                if key not in DROPPED_SCHEMA_KEYS and not key.startswith('x-'))


def child_node(node, part, schema, at):
    """The node of the property `part` of an object node: through a $ref, and through allOf
    (a table window: the shared shape and the window's own columns).

    @purity pure
    """
    while '$ref' in node:
        node = resolve_ref(node['$ref'], schema)
    if part in node.get('properties', {}):
        return node['properties'][part]
    found = []
    for one in node.get('allOf', []):
        try:
            found.append(child_node(one, part, schema, at))
        except KeyError:
            continue
    if not found:
        raise KeyError('%s: no property %s' % (at, part))
    return found[0] if len(found) == 1 else {'allOf': found}


def pointer_node(parts, schema, at):
    """The raw node the pointer parts name from the root of grs-document.schema.json.

    @purity pure
    """
    node = schema
    for index, part in enumerate(parts):
        if index and parts[index - 1] == 'properties':
            continue
        if part == 'properties':
            node = child_node(node, parts[index + 1], schema, at)
        else:
            node = node[part]
    return node


def column_node(row_id, columns, schema):
    """The raw node of the column an AT- or S- row names, a nested one walked by its path.

    An entity marked `inline` (ScheduleData) is no $def: it is the root's scheduleData.

    @purity pure
    """
    if row_id in columns.at:
        entity, name, _schema = columns.at[row_id]
        parts = ['$defs', entity] if entity in schema['$defs'] else list(INLINE_ENTITY_PARTS[entity])
        for part in name.split('.'):
            parts += ['properties', part]
    else:
        parts = ['properties', 'documentSettings']
        for part in columns.s[row_id].split('.'):
            parts += ['properties', part]
    return pointer_node(parts, schema, row_id)


def column_schema(row_id, columns, schema):
    """@purity pure"""
    return cleaned(column_node(row_id, columns, schema), schema)


def own_schema(value, doc, columns, schema):
    """@purity pure"""
    kind = value['type']
    if kind in JSON_OF_WORD:
        return {'type': JSON_OF_WORD[kind]}
    if kind == 'enum':
        if 'valuesOf' in value:
            return {'enum': [columns.s[one] for one in value['valuesOf']]}
        return {'enum': list(value['values'])}
    if kind == 'map':
        return {'type': 'object', 'additionalProperties': {'type': JSON_OF_WORD[value['valueType']]}}
    shape = manuscript.shapes_by_name(doc).get(kind)
    if shape is not None:
        return shape_schema(shape, doc, columns, schema)
    return cleaned({'$ref': '#/$defs/' + kind}, schema)


def value_schema(value, doc, columns, schema):
    """@purity pure"""
    if 'type' in value:
        node = own_schema(value, doc, columns, schema)
    else:
        node = column_schema(manuscript.pointers(value)[0], columns, schema)
    node = with_text_patterns(node, value)
    if value.get('list'):
        node = {'type': 'array', 'items': node}
    return node


def with_text_patterns(node, value):
    """The node with the text forms a command takes where the saved column differs (CR-919).

    `textPattern` is the form of a string value. `unpatternedFields` names string
    fields of the objects a column value holds whose saved pattern the command does
    not keep: calendar exceptions take a day, a date-time or the text the calendar
    already holds, so a pattern would stop an AI from sending the held list back.
    The run-time shape check does not judge a pattern (SHAPE_NOT_JUDGED): the
    planning refuses a bad text with a reason of its own; the pattern tells the AI
    the form.

    @purity pure
    """
    if 'textPattern' not in value and 'unpatternedFields' not in value:
        return node
    node = copy.deepcopy(node)
    if 'textPattern' in value:
        if node.get('type') != 'string':
            stop('value %s has textPattern, but its schema is not a string' % value['name'])
        node['pattern'] = value['textPattern']
    for field in value.get('unpatternedFields', []):
        holder = node['items'] if node.get('type') == 'array' else node
        inner = holder.get('properties', {}).get(field)
        if inner is None or inner.get('type') != 'string':
            stop('value %s names unpatternedFields %s, which is no string field of its schema' % (value['name'], field))
        inner.pop('pattern', None)
    return node


def told_by(node, where):
    """The English description of a raw schema node, or None (CR-796: English only).

    @purity pure
    """
    if not node or 'description' not in node:
        return None
    return english({'en': node['description']}, '%s of %s' % (where, REL_DOCUMENT_SCHEMA))


def column_description(value, columns, schema):
    """The English description of the column a value points at, or None.

    CR-796: a value is described only in English (design-mcp-relay.md 3.1),
    and the one English source of a value is the description of its column in
    grs-document.schema.json; a value with none is printed without one.

    @purity pure
    """
    ids = manuscript.pointers(value)
    if not ids:
        return None
    return told_by(column_node(ids[0], columns, schema), ids[0])


def object_schema(values, doc, columns, schema, description, first=None):
    """@purity pure"""
    properties = collections.OrderedDict(first or {})
    required = list(properties)
    for value in values:
        node = value_schema(value, doc, columns, schema)
        # CR-919: a value's own English (meaning.en) comes first; else its column's description.
        own = value.get('meaning', {})
        told = (english(own, 'value %s' % value['name']) if own.get('en')
                else column_description(value, columns, schema))
        if told:
            node['description'] = told
        properties[value['name']] = node
        if not value.get('optional'):
            required.append(value['name'])
    out = {'type': 'object'}
    if description:
        out['description'] = description
    out.update({'properties': properties, 'required': required, 'additionalProperties': False})
    return out


def shape_schema(shape, doc, columns, schema):
    """@purity pure"""
    if 'variants' not in shape:
        return object_schema(shape['fields'], doc, columns, schema, None)
    tag = shape['discriminant']
    return {'oneOf': [object_schema(variant['fields'], doc, columns, schema, None,
                                    {tag: {'const': variant['tag']}})
                      for variant in shape['variants']]}


def carried(row):
    """What a command does, in English: its "what it carries" lines (CR-796).

    @purity pure
    """
    return english(row['carries'], '%s of %s' % (row['id'], REL_SOURCE))


def set_schema(tree, base, schema, at):
    """The `set` object of an edit command: each leaf takes its property's schema whole, each
    branch is an object holding only the listed properties below it (CR-851).

    @purity pure
    """
    properties = collections.OrderedDict()
    for part, below in tree.items():
        parts = base + ['properties', part]
        if below is None:
            raw = pointer_node(parts, schema, at)
            node = cleaned(raw, schema)
            told = told_by(raw, '%s /%s' % (at, part))
            if told:
                node['description'] = told
        else:
            node = set_schema(below, parts, schema, at)
        properties[part] = node
    return {'type': 'object', 'minProperties': 1, 'properties': properties, 'additionalProperties': False}


def edit_properties(row, obj, columns, schema):
    """{set, clear} of one edit command and one edited object, as JSON Schema.

    @purity pure
    """
    _root, base = object_root(obj, columns)
    held, clear = held_pointers(row, obj, columns)
    out = collections.OrderedDict([('set', set_schema(pointer_tree(held), base, schema, row['id']))])
    if clear:
        out['clear'] = {'type': 'array', 'minItems': 1, 'uniqueItems': True, 'items': {'enum': clear}}
    return out


def edit_branch(row, doc, columns, schema, selector, obj, description, first):
    """One edit command for one edited object: its values, `set` and `clear`, one of them at least.

    @purity pure
    """
    values = [one for one in row['values'] if selector is None or one['name'] != row['edit']['by']]
    head = collections.OrderedDict(first)
    if selector is not None:
        head[row['edit']['by']] = {'const': selector}
    out = object_schema(values, doc, columns, schema, description, head)
    out['properties'].update(edit_properties(row, obj, columns, schema))
    out['anyOf'] = [{'required': ['set']}, {'required': ['clear']}]
    return out


def command_ways(row, doc, columns, schema, description, first):
    """The objects of one command: one, one per shape of its choice, or one per edited object.

    @purity pure
    """
    if 'edit' in row:
        return [edit_branch(row, doc, columns, schema, selector, obj, description, first)
                for selector, obj in edited_objects(row)]
    plain = [value for value in row['values'] if 'oneOf' not in value]
    choice = [value for value in row['values'] if 'oneOf' in value]
    shapes = manuscript.shapes_by_name(doc)
    ways = [plain + shapes[name]['fields'] for name in choice[0]['oneOf']] if choice else [plain]
    return [object_schema(values, doc, columns, schema, description, first) for values in ways]


def agent_rows(doc):
    """The commands of table T-108 the Agent API takes, in the table's order.

    A row with `agent: false` is a command of the screen alone (JDG-3671,
    JDG-3691): it stays in the TypeScript union and is left out of every
    schema and enum the Agent API shows.

    @purity pure
    """
    return [row for row in doc['rows'] if row.get('agent') is not False]


def command_schemas(doc, columns, schema):
    """One alternative per command the Agent API takes, in the table's order.

    A command with a choice of shapes gives one alternative per shape, an edit
    command with a choice of objects one per object.

    @purity pure
    """
    out = []
    for row in agent_rows(doc):
        out += command_ways(row, doc, columns, schema, carried(row),
                            {DISCRIMINATOR: {'const': row['name']}})
    return out


def request_fields(agent_doc):
    """The fields of the write request as table T-400 of the Agent API manuscript holds them.

    @purity pure
    """
    for row in agent_doc['values']['rows']:
        if row['name'] == WRITE_REQUEST_TYPE:
            return row['fields']
    stop('the Agent API manuscript holds no value type %s' % WRITE_REQUEST_TYPE)


def kind_item_schema(doc):
    """One command as the AM-7 tool input shows it: an object that must carry `type`,
    one of the confirmed names of table T-108 in its order.

    ⛔ NO oneOf (AG-12 (8)): the MCP client drops it, so the keys of each command
    are in grs-commands.schema.json, the second resource, instead.

    @purity pure
    """
    told = [KIND_DESCRIPTION] + ['%s: %s' % (row['name'], carried(row).replace('\n', ' '))
                                 for row in agent_rows(doc)]
    kind = {'type': 'string', 'enum': [row['name'] for row in agent_rows(doc)], 'description': '\n'.join(told)}
    return {'type': 'object', 'properties': {DISCRIMINATOR: kind}, 'required': [DISCRIMINATOR]}


def named_string_values(type_name, doc):
    """The values of a named string union of NAMED_STRING_UNIONS, read from its command value.

    @purity pure
    """
    command, value = NAMED_STRING_UNIONS[type_name]
    for row in doc['rows']:
        if row['name'] != command:
            continue
        for one in row.get('values', []):
            if one['name'] == value and one.get('type') == 'enum':
                return list(one['values'])
    stop('%s: the command %s holds no enum value %s' % (type_name, command, value))


def with_named_string_unions(input_schema, member):
    """The MCP input of one Agent API member, with each argument of a named string union type
    printed as the string enum of its values (design-mcp-relay.md 3.1 means object types by a named type).

    @purity semi-pure-mutable
    """
    named = [one for one in member.get('mcpOnlyKeys', member['arguments']) if one['type'] in NAMED_STRING_UNIONS]
    if not named:
        return input_schema
    doc, _columns = load()
    out = copy.deepcopy(input_schema)
    for one in named:
        node = out['properties'][one['name']]
        node.update({'type': 'string', 'enum': named_string_values(one['type'], doc)})
        out['properties'][one['name']] = {key: node[key] for key in ('type', 'enum', 'description') if key in node}
    return out


def with_command_shapes(input_schema, member, agent_doc):
    """The MCP input of one Agent API member, with a write request argument
    printed from table T-108: the stamp, and the commands, each an object with its type.

    The member's own description of the argument is kept; each field is
    described by its meaning in table T-400.

    @purity semi-pure-mutable
    """
    written = [one for one in member['arguments'] if one['type'] == WRITE_REQUEST_TYPE]
    if not written:
        return input_schema
    doc, _columns = load()
    properties = {}
    for field in request_fields(agent_doc):
        if field['type'] == STAMP_TYPE:
            node = {'type': 'object'}
        elif field['type'] == COMMAND_LIST_TYPE:
            node = {'type': 'array', 'items': kind_item_schema(doc)}
        else:
            stop('%s holds the field %s of type %s, which no rule here prints'
                 % (WRITE_REQUEST_TYPE, field['name'], field['type']))
        # CR-796: English only; a field whose meaning has none is printed without one.
        if field['meaning'].get('en'):
            node['description'] = english(field['meaning'], '%s %s' % (WRITE_REQUEST_TYPE, field['name']))
        properties[field['name']] = node
    out = copy.deepcopy(input_schema)
    for one in written:
        out['properties'][one['name']].update({'properties': properties, 'required': list(properties)})
    return out


# ---------------------------------------------------------------- the commands resource

def command_branch(row, doc, columns, schema):
    """The branch of one command in grs-commands.schema.json.

    A command with a choice of shapes (setDependencyLag's lag aside: createTask)
    or of edited objects (editTableWindow) is one branch holding a oneOf of its
    ways, so its type is named once; each way lists `type` as allowed.

    @purity pure
    """
    description = carried(row)
    head = {DISCRIMINATOR: {'const': row['name']}}
    ways = command_ways(row, doc, columns, schema, None, {DISCRIMINATOR: True})
    if len(ways) == 1:
        return command_ways(row, doc, columns, schema, description, head)[0]
    return {'type': 'object', 'description': description, 'properties': head,
            'required': [DISCRIMINATOR], 'oneOf': ways}


def commands_schema_text(doc, columns, schema):
    """grs-commands.schema.json as it is written: every command of table T-108, in its order.

    @purity pure
    """
    out = collections.OrderedDict([
        ('$schema', JSON_SCHEMA_DIALECT),
        ('$id', COMMANDS_SCHEMA_ID),
        ('$comment', COMMANDS_SCHEMA_COMMENT),
        ('title', COMMANDS_SCHEMA_TITLE),
        ('description', COMMANDS_SCHEMA_DESCRIPTION),
        # CR-806: one definition per command, keyed by its confirmed name, so readSchema (AM-30) lists them.
        ('oneOf', [{'$ref': '#/$defs/%s' % row['name']} for row in agent_rows(doc)]),
        ('$defs', collections.OrderedDict(
            (row['name'], command_branch(row, doc, columns, schema)) for row in agent_rows(doc))),
    ])
    return json.dumps(out, ensure_ascii=False, indent=1) + '\n'


def commands_schema_drifted(doc, columns, schema):
    """Write grs-commands.schema.json, or under --check say whether it drifted.

    @purity non-pure
    """
    built = commands_schema_text(doc, columns, schema)
    path = path_of(REL_COMMANDS_SCHEMA)
    held = io.open(path, encoding='utf-8', newline='').read() if os.path.exists(path) else None
    if held == built:
        return False
    if '--check' in sys.argv:
        return True
    io.open(path, 'w', encoding='utf-8', newline='').write(built)
    say('wrote %s' % REL_COMMANDS_SCHEMA)
    return False


# ---------------------------------------------------------------- run-time shape check

SHAPE_UNIT = 'src/adapter/document-codec/grs-json-schema.ts'

# ⭐ What a run-time check of a command judges: its kind, the values it must
# carry, the values it may not carry, and the JSON type of each (FR-028, AG-9a
# of table T-035; DFC-2856). A bound, a spelling or a count is NOT judged here:
# the planning of the command already refuses those with a reason of its own,
# and a malformedRequest in their place would hide that reason.
SHAPE_KEPT = ('type', 'const', 'enum', 'required', 'additionalProperties', 'properties', 'items', 'oneOf')
SHAPE_NOT_JUDGED = ('description', 'pattern', 'format', 'minimum', 'maximum', 'maxItems', 'maxLength',
                    # CR-851: bounds, counts and the rules between keys of the beta shapes; the planning
                    # of a command refuses those with a reason of its own. `allOf` judges its first part.
                    'exclusiveMinimum', 'exclusiveMaximum', 'minItems', 'minLength', 'uniqueItems',
                    'minProperties', 'anyOf', 'allOf', 'if', 'then', 'else', 'not')


def shape_check_node(node, at):
    """One command schema node, cut down to the keywords the walker of SHAPE_UNIT reads.

    @purity pure
    """
    out = collections.OrderedDict()
    if 'allOf' in node and node['allOf'] and isinstance(node['allOf'][0], dict) and 'type' not in node:
        # A shape narrowed by allOf (TaskGroupColor, a table window): judged by the shape it narrows.
        return shape_check_node(dict(node['allOf'][0]), at + '/allOf/0')
    for keyword in node:
        if keyword not in SHAPE_KEPT and keyword not in SHAPE_NOT_JUDGED:
            stop('%s of a command schema uses %r, which neither SHAPE_KEPT nor SHAPE_NOT_JUDGED lists' % (at, keyword))
    if 'type' in node:
        out['type'] = [node['type']] if isinstance(node['type'], str) else list(node['type'])
    if 'const' in node:
        out['enum'] = [node['const']]
    if 'enum' in node:
        out['enum'] = list(node['enum'])
    if 'required' in node:
        out['required'] = list(node['required'])
    if 'additionalProperties' in node:
        extra = node['additionalProperties']
        if extra is False:
            out['closed'] = True
        elif isinstance(extra, dict):
            # A map whose keys are free and whose values have one shape (PastePlacement.taskGroupIdOf).
            out['values'] = shape_check_node(extra, at + '/{}')
        else:
            stop('%s of a command schema gives additionalProperties the value %r' % (at, extra))
    if 'properties' in node:
        out['properties'] = collections.OrderedDict(
            (key, shape_check_node(inner, at + '/' + key)) for key, inner in node['properties'].items())
    if 'items' in node:
        out['items'] = shape_check_node(node['items'], at + '/[]')
    if 'oneOf' in node:
        out['alternatives'] = [shape_check_node(one, '%s/oneOf/%d' % (at, index))
                               for index, one in enumerate(node['oneOf'])]
    if is_required_choice(node.get('anyOf')):
        if 'alternatives' in out:
            stop('%s of a command schema holds both oneOf and a required anyOf' % at)
        # DFC-2856: an edit command carries `set` or `clear` (JDG-3267); this one anyOf is
        # a value it must carry, not a rule between keys, so the walker judges it.
        out['alternatives'] = [collections.OrderedDict([('required', list(one['required']))])
                               for one in node['anyOf']]
    return out


def is_required_choice(alternatives):
    """True for an anyOf whose every member only names keys to carry (`set` or `clear`).

    @purity pure
    """
    return isinstance(alternatives, list) and len(alternatives) > 0 and all(
        isinstance(one, dict) and list(one) == ['required'] for one in alternatives)


def shape_check_region(doc, columns, schema):
    """(unit, what, lines) of SHAPE_OF_COMMAND_KIND, keyed by the kind of each command.

    @purity pure
    """
    # ⚠️ Imported here, not at the head: generate_mcp_tool_descriptions.py imports this file
    # for with_command_shapes() alone, and is run on copies that carry no validator.
    import generate_json_schema_validator as validator
    lines = ['// Spec: %s, FR-028, AG-9a' % doc['table']['id'],
             'const SHAPE_OF_COMMAND_KIND: Readonly<Record<string, SchemaNode>> = {']
    ways = collections.OrderedDict()
    for one in command_schemas(doc, columns, schema):
        kind = one['properties'][DISCRIMINATOR]['const']
        ways.setdefault(kind, []).append(shape_check_node(one, '/' + kind))
    for kind, nodes in ways.items():
        # A command with a choice of shapes (CM-38) is one alternative per shape.
        node = nodes[0] if len(nodes) == 1 else collections.OrderedDict([('alternatives', nodes)])
        lines.append('  %s: %s,' % (validator.ts_key(kind), validator.ts_node(node, 1)))
    lines.append('}')
    return (SHAPE_UNIT, 'table %s, SHAPE_OF_COMMAND_KIND' % doc['table']['id'], lines)


def main():
    """Write the regions, or say whether the units on disk still match.

    @purity non-pure
    """
    doc, columns = load()
    schema = document_schema()
    drifted = [REL_COMMANDS_SCHEMA] if commands_schema_drifted(doc, columns, schema) else []
    printed = regions(doc, columns, schema) + [shape_check_region(doc, columns, schema)]
    for rel, what, lines in printed:
        text = io.open(path_of(rel), encoding='utf-8', newline='').read()
        built = rewritten(rel, text, what, lines)
        if built == text:
            continue
        if '--check' in sys.argv:
            drifted.append(rel)
        else:
            io.open(path_of(rel), 'w', encoding='utf-8', newline='').write(built)
            say('wrote the region of %s' % rel)
    if drifted:
        for rel in drifted:
            say('PROBLEM  %s has drifted from %s -- run `python %s`' % (rel, REL_SOURCE, REL_SELF))
        return 1
    say('OK       %d unit region(s) and %s match %s (%d commands)'
        % (len(printed), REL_COMMANDS_SCHEMA, REL_SOURCE, len(doc['rows'])))
    return 0


if __name__ == '__main__':
    sys.exit(main())
