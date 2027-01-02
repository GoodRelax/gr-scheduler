"""Generate the MSPDI reader and converter lists from the omissions manuscript."""

import argparse
import json
from pathlib import Path
import sys

from jsonschema import Draft202012Validator, ValidationError

ROOT = Path(__file__).resolve().parent.parent
MANUSCRIPT = 'docs/spec/_source/mspdi-read-omissions.json'
SCHEMA = 'docs/development-rules/manuscript-schemas/mspdi-read-omissions.schema.json'
ERD = 'docs/spec/_source/erd.json'
READER_OUTPUT = 'src/adapter/document-codec/mspdi-read-omissions.json'
CONVERTER_OUTPUT = 'tools/grs-json-converter/mspdi-read-omissions.mjs'
PROVENANCE = (
    f'Generated from {MANUSCRIPT} by tools/generate_mspdi_read_omissions.py. '
    'Never edit by hand. Rebuild with npm run gen.'
)


# @purity pure
def column_names_of(columns, prefix=''):
    names = set()
    for column in columns:
        name = prefix + column['name']
        names.add(name)
        names.update(column_names_of(column.get('columns', []), name + '.'))
    return names


# @purity pure
def omission_problems_of(manuscript, erd):
    columns_by_entity = {
        entity['name']: column_names_of(entity.get('columns', []))
        for entity in erd['entities']
    }
    problems = []
    for list_name, name_key in (('omittedElements', 'elementPath'), ('keptGuidParents', 'elementPath'), ('omittedRows', 'elementPath'), ('retiredNoteKeys', 'key')):
        seen = set()
        for entry in manuscript[list_name]:
            entity = entry['entity']
            name = entry[name_key]
            label = f'{list_name} {entity}/{name}'
            columns = columns_by_entity.get(entity)
            if columns is None:
                problems.append(f'{label} names an unknown ERD entity')
            if (entity, name) in seen:
                problems.append(f'{label} is duplicated')
            seen.add((entity, name))
            former_column = entry.get('formerColumn')
            if columns is not None and former_column in columns:
                problems.append(f'{label} names {entity}.{former_column}, a current ERD column')
    return problems


# @purity pure
def generated_files_of(manuscript):
    omitted_elements = manuscript['omittedElements']
    kept_guid_parents = manuscript['keptGuidParents']
    omitted_rows = manuscript['omittedRows']
    reader = {
        '$comment': PROVENANCE, 'omittedElements': omitted_elements,
        'keptGuidParents': kept_guid_parents, 'omittedRows': omitted_rows,
    }
    converter = [
        f'// {PROVENANCE}',
        'export const OMITTED_ELEMENTS = ' + json.dumps(omitted_elements, indent=2),
        'export const KEPT_GUID_PARENTS = ' + json.dumps(kept_guid_parents, indent=2),
        'export const OMITTED_ROWS = ' + json.dumps(omitted_rows, indent=2),
        'export const RETIRED_NOTE_KEYS = ' + json.dumps(manuscript['retiredNoteKeys'], indent=2),
    ]
    return {
        READER_OUTPUT: json.dumps(reader, indent=2) + '\n',
        CONVERTER_OUTPUT: '\n'.join(converter) + '\n',
    }


# @purity semi-pure-mutable
def read_json(relative_path):
    return json.loads((ROOT / relative_path).read_text(encoding='utf-8'))


# @purity non-pure
def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check', action='store_true', help='Check both generated files for drift')
    args = parser.parse_args()
    try:
        manuscript = read_json(MANUSCRIPT)
        Draft202012Validator(read_json(SCHEMA)).validate(manuscript)
        erd = read_json(ERD)
    except ValidationError as error:
        print(f'PROBLEM  {MANUSCRIPT}: {error.message}', file=sys.stderr)
        return 1
    except (OSError, ValueError) as error:
        print(f'PROBLEM  {error}', file=sys.stderr)
        return 1

    problems = omission_problems_of(manuscript, erd)
    if problems:
        for problem in problems:
            print(f'PROBLEM  {MANUSCRIPT}: {problem}', file=sys.stderr)
        return 1

    drifted_paths = []
    for relative_path, content in generated_files_of(manuscript).items():
        target = ROOT / relative_path
        expected_bytes = content.encode('utf-8')
        if args.check:
            if not target.is_file() or target.read_bytes() != expected_bytes:
                drifted_paths.append(relative_path)
        else:
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_bytes(expected_bytes)
    if drifted_paths:
        for relative_path in drifted_paths:
            print(f'PROBLEM  {relative_path} is missing or stale. Run npm run mspdi:omissions.',
                  file=sys.stderr)
        return 1
    return 0


if __name__ == '__main__':
    sys.exit(main())
