# -*- coding: utf-8 -*-
"""Write the roster of theme hues of table T-305 into src/.

    python tools/generate_theme_hue_roster.py
    python tools/generate_theme_hue_roster.py --check

Table T-305 (FR-041) holds the hues the document settings surface offers, in
the order they are offered. The Properties Panel reads this roster instead of
typing the hues out: rule 03 of docs/development-rules forbids re-typing a
value the specification holds, and `npm run gen:check` is what fails when the
manuscript moves on without the roster.

The roster is a bare JSON array of { "specTableRowId": "TH-n", "name": <hue
name>, "hue": <integer> } in the table's print order. The words each row shows
are NOT carried here: the dictionary (display-words.json, section themeHues)
holds them by the same row id, and the row id is the only join.

The beta GRS JSON stores the NAME of the hue (S-73, documentSettings.themeHue,
an enum); the angle of each name is held by table T-305 alone. The name column of
the table is checked against the enum of S-73 -- same names, same order -- and
the default of S-73 must be one of them (IMPS-170: TH-1 returns to it).

Run with PYTHONIOENCODING=utf-8.
"""
import io
import json
import os
import re
import sys

import spec_tables

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
SETTINGS = os.path.join(ROOT, 'docs', 'spec', '_source', 'settings.json')
OUT = os.path.join(ROOT, 'src', 'adapter', 'screen-renderer',
                   'theme-hue-roster.json')

REL_REQUIREMENTS = 'docs/spec/01-04-requirements.md'
REL_SETTINGS = 'docs/spec/_source/settings.json'
REL_OUT = 'src/adapter/screen-renderer/theme-hue-roster.json'
REL_SELF = 'tools/generate_theme_hue_roster.py'

HUE_TABLE = 'T-305'
# The settings row whose enum names the hues (the key the chosen hue name is
# written to, documentSettings.themeHue).
HUE_SETTING = 'S-73'

ROW_ID = re.compile(r'^TH-\d+$')
PLAIN_HUE = re.compile(r'^\d+$')
# A name cell: "`'blue'`" -- one code span holding one quoted name.
NAME_CELL = re.compile(r"^`'([A-Za-z]+)'`$")
# The whole circle of hues, in degrees: an angle is 0 .. HUE_TURN - 1.
HUE_TURN = 360


def fail(message):
    """Stop the run with one reason."""
    # @purity non-pure
    sys.exit('generate_theme_hue_roster: ' + message)


def settings_row(row_id):
    """One row of _source/settings.json by id, or a refusal naming it."""
    # @purity semi-pure-mutable
    doc = json.load(io.open(SETTINGS, encoding='utf-8'))
    for block in doc['blocks']:
        for row in block.get('rows') or []:
            if row.get('id') == row_id:
                return row
    fail('%s holds no row %s' % (REL_SETTINGS, row_id))


def names_of(setting):
    """The hue names S-73 settles (its schema enum) and its default name."""
    # @purity pure
    names = (setting.get('schema') or {}).get('enum')
    if not names:
        fail('%s of %s settles no enum of hue names'
             % (HUE_SETTING, REL_SETTINGS))
    default = (setting.get('default') or {}).get('lit', '').strip("'")
    if default not in names:
        fail('the default %r of %s is none of its names'
             % (default, HUE_SETTING))
    return names


def row_of(cells):
    """One row of table T-305 as {specTableRowId, name, hue}."""
    # @purity pure
    row_id, name_cell, hue_cell = cells
    if not ROW_ID.match(row_id):
        fail('table %s holds a row %r whose id is not TH-n'
             % (HUE_TABLE, row_id))
    named = NAME_CELL.match(name_cell)
    if named is None:
        fail('%s of table %s writes the name %r, which is not one quoted name'
             % (row_id, HUE_TABLE, name_cell))
    if not PLAIN_HUE.match(hue_cell) or int(hue_cell) >= HUE_TURN:
        fail('%s of table %s writes the hue %r, which is not a whole number '
             'below %d' % (row_id, HUE_TABLE, hue_cell, HUE_TURN))
    return {'specTableRowId': row_id, 'name': named.group(1),
            'hue': int(hue_cell)}


def build():
    """The roster, as it is written out."""
    # @purity semi-pure-mutable
    table = spec_tables.read(REL_REQUIREMENTS, HUE_TABLE)
    if len(table.headings) != 3:
        fail('table %s must have 3 columns (row id, name, hue); it has %d'
             % (HUE_TABLE, len(table.headings)))
    names = names_of(settings_row(HUE_SETTING))
    roster = [row_of(row.cells) for row in table]
    ids = [one['specTableRowId'] for one in roster]
    hues = [one['hue'] for one in roster]
    if len(set(ids)) != len(ids):
        fail('table %s uses one row id twice' % HUE_TABLE)
    if len(set(hues)) != len(hues):
        fail('table %s offers one hue twice, so the field could not tell two '
             'rows apart' % HUE_TABLE)
    if [one['name'] for one in roster] != list(names):
        fail('the names of table %s are not the enum of %s, in that order (%s)'
             % (HUE_TABLE, HUE_SETTING, ', '.join(names)))
    return roster


def default_hue_angle():
    """The angle of the hue S-73 names as its default, read from table T-305.

    tools/generate_startup_template.py hands an alpha document (which carries
    the angle) to the alpha-to-beta converter, and asks for the angle here so
    that 214 is not typed a second time.
    """
    # @purity semi-pure-mutable
    setting = settings_row(HUE_SETTING)
    names_of(setting)
    default = setting['default']['lit'].strip("'")
    return [one['hue'] for one in build() if one['name'] == default][0]


def main():
    """Write the roster, or say whether the one on disk still matches."""
    # @purity non-pure
    roster = build()
    body = json.dumps(roster, ensure_ascii=True, indent=1) + '\n'
    if '--check' in sys.argv:
        if not os.path.exists(OUT):
            sys.stdout.write('PROBLEM  %s has not been written yet\n' % REL_OUT)
            return 1
        on_disk = io.open(OUT, encoding='utf-8', newline='').read()
        if on_disk != body:
            sys.stdout.write('PROBLEM  %s has drifted from its manuscript -- '
                             'run `python %s`\n' % (REL_OUT, REL_SELF))
            return 1
        sys.stdout.write('OK       the theme hue roster matches its manuscript '
                         '(%d hue(s))\n' % len(roster))
        return 0
    io.open(OUT, 'w', encoding='utf-8', newline='\n').write(body)
    sys.stdout.write('wrote %s (%d hue(s), %d byte(s))\n'
                     % (REL_OUT, len(roster), len(body)))
    return 0


if __name__ == '__main__':
    sys.exit(main())
