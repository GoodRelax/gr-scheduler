# -*- coding: utf-8 -*-
"""Write the shape of a GRS JSON file, where it differs from the document GRS holds.

Table T-776 (docs/spec/spec-ch6-7.md) keeps two shapes of one document: the GRS
JSON file holds the task group tree, the settings of single rows and the Delay
Diagnosis settings in one place, and GRS holds the same facts in another. The
manuscripts mark every key that only one shape holds (`onlyIn` of erd.json and
settings.json). The types of GRS are printed from the memory shape by
tools/generate_entity_types.py; this generator prints the file side from the
same marks into one unit:

  src/adapter/document-codec/grs-json-file-shape.ts

    MEMORY_ONLY_KEYS     the keys a writer leaves out of the file, by the entity
    the shared types     every definition only the file holds
    FileTask and others  the entity of GRS with the keys of the file

So a key marked `onlyIn` in a manuscript changes the types here, and the
compiler names every converter that does not carry the key yet.

Only what sits between the two markers belongs to this generator.

  python tools/generate_grs_json_file_shape.py            write the region
  python tools/generate_grs_json_file_shape.py --check    fail on drift

Run with PYTHONIOENCODING=utf-8.
"""
import io
import json
import os
import sys

import generate_entity_types as entity_types  # tools/ is the script's own folder

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
SPEC_SOURCE = os.path.join(ROOT, 'docs', 'spec', '_source')
sys.path.insert(0, SPEC_SOURCE)
import erd_json_to_schema  # noqa: E402

ERD = os.path.join(SPEC_SOURCE, 'erd.json')
TARGET = os.path.join(ROOT, 'src', 'adapter', 'document-codec', 'grs-json-file-shape.ts')
SOURCES = ['docs/spec/_source/erd.json', 'docs/spec/_source/settings.json']

SETTINGS_ENTITY = 'DocumentSettings'
SCHEDULE_ENTITY = 'ScheduleData'

say = lambda m: sys.stdout.write(m + '\n')


def schema_of(place):
    """@purity semi-pure-mutable"""
    schema, problems = erd_json_to_schema.build(place)
    if problems:
        raise SystemExit('generate_grs_json_file_shape: %s' % problems[0])
    return schema


def objects_of(schema):
    """Every named object of a schema, with the two groups of the root beside them.

    @purity pure
    """
    found = dict((name, node) for name, node in schema['$defs'].items() if 'properties' in node)
    found[SCHEDULE_ENTITY] = schema['properties']['scheduleData']
    found[SETTINGS_ENTITY] = schema['properties']['documentSettings']
    return found


def keys_held_by_one(held, other):
    """The keys each object holds in `held` and not in `other`, for the objects of both.

    @purity pure
    """
    out = {}
    for name, node in held.items():
        if name not in other:
            continue
        only = [key for key in node['properties'] if key not in other[name]['properties']]
        if only:
            out[name] = only
    return out


def refuse_deeper_difference(memory, file_held, named):
    """Stop when a key both shapes hold reads differently in the two.

    The printer changes the top keys of an object only; a difference further
    inside would be left out of the types without a word.

    @purity pure
    """
    for name, node in memory.items():
        for key, child in node['properties'].items():
            other = file_held.get(name, {'properties': {}})['properties'].get(key)
            if other is None or strip_prose(child) == strip_prose(other):
                continue
            if name == SCHEDULE_ENTITY and key in named:
                continue
            raise SystemExit('generate_grs_json_file_shape: %s.%s reads differently in the '
                             'file and in GRS, which this generator cannot print' % (name, key))


def strip_prose(node):
    """@purity pure"""
    if isinstance(node, dict):
        return dict((key, strip_prose(value)) for key, value in node.items() if key != 'description')
    if isinstance(node, list):
        return [strip_prose(one) for one in node]
    return node


def quoted(keys, joint):
    """@purity pure"""
    return joint.join("'%s'" % key for key in keys)


def member(key, text, is_required):
    """@purity pure"""
    return '  readonly %s%s: %s' % (key, '' if is_required else '?', text)


def omitted(base, keys):
    """@purity pure"""
    return base if not keys else 'Omit<%s, %s>' % (base, quoted(keys, ' | '))


def file_type(name, base, left_out, members):
    """@purity pure"""
    head = 'export type %s = %s' % (name, omitted(base, left_out))
    return head if not members else head + ' & {\n' + '\n'.join(members) + '\n}'


def member_text(name, key, node, memory_settings):
    """The type of a key only the file holds.

    A settings row the file writes in scheduleData keeps the type GRS gives the
    same row in documentSettings, so the two cannot come apart.

    @purity pure
    """
    if name == SCHEDULE_ENTITY and key in memory_settings['properties']:
        return "NonNullable<DocumentSettings['%s']>" % key
    return entity_types.ts_of(node, '  ')


def printed():
    """The region: the keys, then the types.

    @purity semi-pure-mutable
    """
    memory_schema = schema_of(erd_json_to_schema.MEMORY)
    file_schema = schema_of(erd_json_to_schema.FILE)
    # The type printer resolves a `$ref` in the schema it was given first.
    entity_types.SHAPE_DEFINITIONS.update(file_schema['$defs'])
    memory, file_held = objects_of(memory_schema), objects_of(file_schema)
    memory_only = keys_held_by_one(memory, file_held)
    file_only = keys_held_by_one(file_held, memory)
    changed = [name for name in memory if name in memory_only or name in file_only]
    rows = [name for name in changed if name not in (SCHEDULE_ENTITY, SETTINGS_ENTITY)]
    lists = {}
    for key, node in memory[SCHEDULE_ENTITY]['properties'].items():
        for name in rows:
            if node.get('items') == {'$ref': '#/$defs/%s' % name}:
                lists[key] = name
    if sorted(lists.values()) != sorted(rows):
        raise SystemExit('generate_grs_json_file_shape: %s hold a key of one shape only, but '
                         'scheduleData lists %s' % (', '.join(rows), ', '.join(lists.values())))
    refuse_deeper_difference(memory, file_held, lists)

    out = ['// Spec: T-776\n// Why: a converter leaves these keys out of the file, so a key a manuscript marks memory never reaches a file.\n'
           'export const MEMORY_ONLY_KEYS = {\n'
           + ''.join('  %s: [%s],\n' % (name, quoted(memory_only[name], ', '))
                     for name in memory if name in memory_only)
           + '} as const']
    for name in file_schema['$defs']:
        if name in memory_schema['$defs']:
            continue
        node = dict(file_schema['$defs'][name], _name=name)
        out.append('// Spec: T-776\n' + entity_types.named_type_block(name, node, None))
    for name in rows:
        members = [member(key, member_text(name, key, file_held[name]['properties'][key], memory[SETTINGS_ENTITY]),
                          key in file_held[name].get('required', ())) for key in file_only.get(name, ())]
        out.append(file_type('File' + name, name, memory_only.get(name, ()), members))
    settings = [member(key, member_text(SETTINGS_ENTITY, key, file_held[SETTINGS_ENTITY]['properties'][key],
                                        memory[SETTINGS_ENTITY]), False)
                for key in file_only.get(SETTINGS_ENTITY, ())]
    out.append(file_type('FileDocumentSettings', SETTINGS_ENTITY, memory_only.get(SETTINGS_ENTITY, ()), settings))
    # Every key is optional here: the reading path leaves an absent required list to
    # table T-220 (IMPS-1317), so a file can lack one when the converters meet it.
    schedule = [member(key, 'readonly File%s[]' % name, False) for key, name in lists.items()]
    schedule += [member(key, member_text(SCHEDULE_ENTITY, key, file_held[SCHEDULE_ENTITY]['properties'][key],
                                         memory[SETTINGS_ENTITY]), False)
                 for key in file_only.get(SCHEDULE_ENTITY, ())]
    out.append(file_type('FileScheduleData', SCHEDULE_ENTITY,
                         list(memory_only.get(SCHEDULE_ENTITY, ())) + list(lists), schedule))
    out.append("export type GrsJsonDocument = Omit<Document, 'scheduleData' | 'documentSettings'> & {\n"
               '  readonly documentSettings?: FileDocumentSettings\n'
               '  readonly scheduleData: FileScheduleData\n}')
    erd = json.load(io.open(ERD, encoding='utf-8'))
    # The unit imports or prints every object type; a scalar type is printed once more.
    objects = [one['name'] for one in erd['entities'] if 'columns' in one]
    return entity_types.local_scalar_aliases(erd, '\n\n'.join(out), objects, ())


def main():
    """@purity non-pure"""
    rel = os.path.relpath(TARGET, ROOT).replace('\\', '/')
    if not os.path.exists(TARGET):
        say('MISSING  %s' % rel)
        return 1
    current = io.open(TARGET, encoding='utf-8', newline='').read()
    body = entity_types.provenance(SOURCES) + printed()
    entity_types.refuse_non_ascii_comments(rel, body)
    wanted = entity_types.region(current, body, rel)
    if '--check' in sys.argv:
        if current != wanted:
            say('DRIFTED  %s no longer matches erd.json and settings.json -- rerun '
                'generate_grs_json_file_shape.py' % rel)
            return 1
        say('OK       the file shape of GRS JSON still matches its manuscripts')
        return 0
    io.open(TARGET, 'w', encoding='utf-8', newline='\n').write(wanted)
    say('wrote %s' % rel)
    return 0


if __name__ == '__main__':
    sys.exit(main())
