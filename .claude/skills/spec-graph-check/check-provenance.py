# -*- coding: utf-8 -*-
"""Check 21: every generated artifact says where it came from.

A generated file that does not name its manuscript gets edited by hand. The
edit then survives until the next `npm run gen` throws it away, and nothing in
between says a word -- so the person who made it learns nothing and does it
again. Worse, tbl-settings.md used to OPEN with "本書が設定値の正である",
which was true until CR-175 made it a generated artifact and false afterwards.

So each artifact must carry three things near its top:

  1. that it is generated and must not be edited by hand
  2. the manuscript it is generated FROM, by path
  3. how to rebuild it

⚠️ Add a row here when you add a generated artifact. The list is the point:
a new generator that forgets the banner is exactly what this catches.

Run with PYTHONIOENCODING=utf-8.
"""
import io
import json
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(
    os.path.dirname(os.path.abspath(__file__)))))

# artifact -> the manuscript path its banner has to name.
ARTIFACTS = [
    ('docs/spec/_assets/tbl-settings.md', 'settings.json'),
    # The register of row-ID prefixes (CR-371). ⚠️ Its manuscript holds the
    # MEANINGS ONLY: which prefixes exist, which table defines each and how
    # many rows it has are read out of docs/spec on every run, which is why a
    # hand edit here is worth even less than usual -- half the document is not
    # in the manuscript at all.
    ('docs/spec/_assets/tbl-row-id-prefixes.md', 'row-id-prefixes.json'),
    # The naming review base of the names dictionary (CR-857, step 1), and
    # the glossary of the specification, printed from the same dictionary
    # since step 2 (with the layout glossary-tables.json and the icon rows
    # icons.json beside it).
    ('studies/82-anms-ndd-apply-plan/glossary-review/glossary-review-base.md',
     'glossary.json'),
    ('docs/spec/_assets/tbl-glossary.md', 'glossary.json'),
    ('docs/spec/_assets/tbl-glossary.md', 'glossary-tables.json'),
    ('docs/spec/_assets/tbl-glossary.md', 'icons.json'),
    ('docs/spec/_assets/fig-erd-detail.md', 'erd.json'),
    ('docs/spec/_assets/fig-erd-overview.md', 'erd.json'),
    ('docs/spec/_source/grs-document.schema.json', 'erd.json'),
    ('docs/review/components/components.md', 'components.json'),
    # The unsaved state machines (ADR-002, CR-436): the state, event and
    # transition tables and the diagram of each region, and the region unit
    # whose marked region holds the unions and the transition table. Most of
    # that unit is hand written -- the transition functions -- so its banner
    # has to say which part is generated.
    ('docs/spec/_assets/tbl-state-machines.md', 'state-machines.json'),
    # Tables T-334 and T-218 of Chapter 7 (CR-573, JDG-607). The T-218 column
    # saying what a place verifies is derived from the T-334 rows, so a hand
    # edit there would disagree with the manuscript twice over.
    ('docs/spec/_assets/tbl-verification.md', 'verification.json'),
    # Table T-064 of Chapter 5.3 (CR-581). Publishing a name is one entry in
    # the manuscript, so a hand edit here is the one way to publish a name
    # that the next `npm run gen` silently takes back.
    ('docs/spec/_assets/tbl-published-entries.md', 'published-entries.json'),
    # Tables T-233 and T-234 of FR-076 (CR-712). The roster used to be typed
    # twice -- the table and the shell's hand copy -- and the second region of
    # notification-values.ts below is where the hand copy went.
    ('docs/spec/_assets/tbl-notification-reasons.md', 'notification-reasons.json'),
    ('src/use-case/advance-screen-session/notification-values.ts',
     'notification-reasons.json'),
    ('src/use-case/advance-screen-session/screen-values.ts',
     'state-machines.json'),
    ('src/use-case/advance-screen-session/notification-values.ts',
     'state-machines.json'),
    ('src/use-case/advance-screen-session/gesture-values.ts',
     'state-machines.json'),
    ('src/use-case/advance-screen-session/file-flow-values.ts',
     'state-machines.json'),
    ('src/use-case/advance-screen-session/field-entry-values.ts',
     'state-machines.json'),
    ('src/use-case/advance-screen-session/selection-values.ts',
     'state-machines.json'),
    ('src/use-case/advance-screen-session/interaction-record-values.ts',
     'state-machines.json'),
    ('src/use-case/advance-screen-session/agent-api-values.ts',
     'state-machines.json'),
    # The comment rules card (JDG-59), pasted into briefs instead of the rules.
    ('docs/review/comment-rules-card.md', 'comment-rules-src.md'),
    ('src/entity/document-model/schedule/schedule-entities.ts', 'erd.json'),
    ('src/entity/document-model/document-stamp/document-stamp.ts', 'erd.json'),
    ('src/entity/document-model/document-settings/document-settings.ts',
     'settings.json'),
    # Three units whose generated region carries table T-206 -- the values the
    # document does NOT store, which reach the unit that owns their type
    # (CR-178). ⚠️ Most of each file is hand written; only the marked region
    # is generated, which is why the banner has to say so per file.
    # ⚠️ The third is an Adapter unit: a row of that table goes to the unit that
    # consumes it, and S-134's consumer is the screen frame, not a hit area.
    ('src/entity/layout-engine/item-hit-area/item-hit-area.ts', 'settings.json'),
    ('src/entity/document-model/edit-history/edit-history.ts', 'settings.json'),
    ('src/adapter/screen-renderer/screen-frame.ts', 'settings.json'),
    # ⚠️ Two more of the same kind, and the first pair whose table T-206 rows
    # hold no value of their own: S-96 / S-97 / S-98 NAME S-53 / S-54 / S-55 of
    # table T-201, so the manuscript is still settings.json but the number is
    # one hop away. ⛔ Nothing carried the zoom trio into src/ until then, and
    # that single gap stopped FT-1 -- every pointer and key path -- outright.
    ('src/adapter/input-command-translator/input-command-translator.ts',
     'settings.json'),
    ('src/use-case/edit-document/edit-document.ts', 'settings.json'),
    # ⭐ A unit built from TWO manuscripts takes one row per manuscript: the
    # banner has to name each. CR-589 prints the two entry maps of table T-109
    # (the settings-row column) into the translator, beside its table T-206
    # region, and into the palette and the header, which read the same join.
    ('src/adapter/input-command-translator/input-command-translator.ts',
     'tbl-glossary.md'),
    ('src/adapter/screen-renderer/command-palette.ts', 'tbl-glossary.md'),
    ('src/adapter/screen-renderer/app-header-items.ts', 'tbl-glossary.md'),
    # The roster of icons (table T-109), which UF-62 and UF-65 read instead of
    # naming its rows themselves. ⚠️ Its banner is a "$comment" key, which the
    # startup template beside it may NOT have: that one is validated by the GRS
    # JSON schema, and this one is not.
    ('src/adapter/screen-renderer/icon-roster.json', 'tbl-glossary.md'),
    # The MCP tools the relay lists (CR-613): one per row of table T-107, with
    # its description and, since CR-765, its input shape, so neither is written
    # by hand (AG-12 (4), design-mcp-relay.md 3.1).
    ('src/adapter/mcp-tool-translator/mcp-tool-descriptions.json',
     'agent-api-members.json'),
    # Tables T-107 and T-400 (CR-765) and the three units whose region carries
    # the call shapes printed from the same manuscript.
    ('docs/spec/_assets/tbl-agent-api-members.md', 'agent-api-members.json'),
    ('src/adapter/agent-api-endpoint/agent-api-members.ts',
     'agent-api-members.json'),
    ('src/adapter/agent-api-endpoint/relayed-call.ts', 'agent-api-members.json'),
    ('src/framework/mcp-relay-server/mcp-relay-server.ts',
     'agent-api-members.json'),
    # Table T-108 (CR-766). The command unions it prints into src/ are regions
    # of hand-written units, each naming the manuscript on its second line.
    ('docs/spec/_assets/tbl-document-commands.md', 'document-commands.json'),
    # The second MCP resource of the relay (CR-796, AG-12 (8)): the JSON Schema
    # of every command, printed by tools/generate_document_commands.py.
    ('docs/spec/_source/grs-commands.schema.json', 'document-commands.json'),
    # The chart's milestone shapes (CR-583): printed from figure F-044 after the
    # generator holds every element against figure F-019 (LF-18 allows two
    # differences), so the figure, not a table, is the manuscript.
    ('src/entity/layout-engine/schedule-geometry/milestone-shapes.json', 'fig-milestone-shapes.svg'),
    # The shapes themselves (figure F-019), which UF-71 draws instead of
    # printing the row id where a glyph belongs. ⚠️ Its manuscript is a FIGURE,
    # and the only one of these artifacts whose manuscript is not a table or a
    # _source/ file: FR-029 (MUST) makes that figure the authority for every
    # icon's shape, so the banner names the .svg and the generator cross-checks
    # it against table T-109 so neither can move alone.
    ('src/framework/dom-screen-surface/icon-glyphs.json', 'fig-icons.svg'),
    # The words the screen prints (FR-038). ⚠️ Its manuscript is a manuscript of
    # WORDS ONLY: which words exist is read from the specification on every run,
    # so this artifact drifts if a table moves and the manuscript does not.
    ('src/adapter/screen-renderer/display-words.json',
     'docs/spec/_source/display-words.json'),
    # The two MSPDI custom-field frames GRS borrows for the slope minute counts
    # (EX-6 / EX-8 of table T-033). ⚠️ The FieldID numbers are a quotation from
    # Microsoft's PjCustomField enumeration, so the manuscript has to say where
    # they came from as well as what it is -- rule 03 section 1 forbids typing
    # them a second time anywhere.
    ('src/adapter/document-codec/mspdi-custom-fields.json',
     'docs/spec/_source/mspdi-custom-fields.json'),
    ('src/adapter/document-codec/mspdi-read-omissions.json',
     'docs/spec/_source/mspdi-read-omissions.json'),
    ('tools/grs-json-converter/mspdi-read-omissions.mjs',
     'docs/spec/_source/mspdi-read-omissions.json'),
    # The names and order of children per MSPDI element path (EX-10 of table
    # T-033, the exception of CN-7). ⚠️ Its manuscript is the pj15 XSD, which
    # no clone holds (docs/reference/README.md), so the banner names the local
    # copy, and the file carries its own bodySha256 (JDG-251).
    ('src/adapter/document-codec/mspdi-child-order.json',
     'docs/reference/mspdi/pj15/mspdi_pj15.xsd'),
    # The two values OP-12 of table T-024a compares (CR-214 moved them out of
    # prose and into columns of table T-024, so that a generator could reach
    # them at all). ⚠️ Its manuscript is a REQUIREMENTS document rather than a
    # _source/ file: the values are the specification's own, and the row id is
    # the only join the table admits.
    ('src/adapter/document-codec/exchange-formats.json',
     'docs/spec/01-04-requirements.md'),
]



def state_machine_figures():
    """The UML state machine diagram of every machine (CR-767): one SVG per
    machine of state-machines.json, drawn by state_machine_figures.py. The
    rows are read from the manuscript rather than typed 31 times, so a machine
    added there is held here without an edit -- the banner rides in an XML
    comment ahead of the <svg> element, with the fingerprint --check reads."""
    path = os.path.join(ROOT, 'docs', 'spec', '_source', 'state-machines.json')
    doc = json.load(io.open(path, encoding='utf-8'))
    return [('docs/spec/_assets/fig-sm-%s.svg' % machine['name'], 'state-machines.json')
            for machine in doc['stateMachines']]


ARTIFACTS += state_machine_figures()

# How far into the file the banner may sit. Long enough for a StrictDoc header
# (title, UID, Version) or a JSON Schema's $schema and $id, and no longer.
HEAD_CHARS = 1400

# Artifacts that cannot carry a banner of their own because a schema refuses
# any extra key (the GRS JSON documents, JDG-2373). For these the GENERATOR
# names the artifact by path, says not to edit by hand and says how to run it,
# in its own head. artifact -> generator.
BANNERLESS = [
    ('sample-schedule/Three-Year Product Plan.json',
     'tools/generate_startup_template.py'),
]
GENERATOR_HEAD_CHARS = 4000

GENERATED = ('生成物', 'generated', 'Generated')
NO_HAND = ('手で直さない', 'do not edit by hand', 'Do not edit by hand',
           'Never edit by hand')
REBUILD = ('npm run gen', 'build.py')


# Every file of docs/spec/_source/ has to say which of the two it is. The
# folder holds BOTH -- erd.json is edited by hand, overview.json and the
# .drawio are written by build.py -- so the folder name cannot answer the
# question and the file has to. ⚠️ A README cannot: whoever opens a file from
# a search result never sees it.
SOURCE_DIR = 'docs/spec/_source'
MANUSCRIPT = ('SINGLE SOURCE OF TRUTH', 'EDIT THIS', 'single source of truth')
DERIVED = ('GENERATED --', 'do not edit by hand', 'Never edit by hand',
           'Do not edit by hand')


def source_folder_problems():
    """docs/spec/_source holds manuscripts AND generated files. Each says which."""
    problems = []
    root = os.path.join(ROOT, *SOURCE_DIR.split('/'))
    for name in sorted(os.listdir(root)):
        path = os.path.join(root, name)
        if os.path.isdir(path) or name.startswith('.'):
            continue
        head = io.open(path, encoding='utf-8', errors='replace').read(HEAD_CHARS)
        if name.endswith('.py'):
            # A generator is neither. Its docstring must name what it writes.
            if 'docs/spec/' not in head:
                problems.append('%s/%s: a generator that does not name what it '
                                'writes' % (SOURCE_DIR, name))
            continue
        if not (any(w in head for w in MANUSCRIPT)
                or any(w in head for w in DERIVED)):
            problems.append('%s/%s: says neither that it is a single source of '
                            'truth nor that it is generated'
                            % (SOURCE_DIR, name))
    return problems


def main():
    problems = source_folder_problems()
    for rel, manuscript in ARTIFACTS:
        path = os.path.join(ROOT, rel)
        if not os.path.exists(path):
            problems.append('%s is missing' % rel)
            continue
        head = io.open(path, encoding='utf-8').read(HEAD_CHARS)
        if not any(w in head for w in GENERATED):
            problems.append('%s does not say it is generated' % rel)
        if not any(w in head for w in NO_HAND):
            problems.append('%s does not say not to edit it by hand' % rel)
        if manuscript not in head:
            problems.append('%s does not name its manuscript (%s)'
                            % (rel, manuscript))
        if not any(w in head for w in REBUILD):
            problems.append('%s does not say how to rebuild it' % rel)

    for rel, generator in BANNERLESS:
        if not os.path.exists(os.path.join(ROOT, rel)):
            problems.append('%s is missing' % rel)
            continue
        head = io.open(os.path.join(ROOT, generator),
                       encoding='utf-8').read(GENERATOR_HEAD_CHARS)
        if rel not in head:
            problems.append('%s does not name %s in its head' % (generator, rel))
        if not any(w in head for w in NO_HAND):
            problems.append('%s does not say not to edit %s by hand'
                            % (generator, rel))
        if generator not in head:
            problems.append('%s does not say how to run itself' % generator)

    for p in problems:
        sys.stdout.write('  %s\n' % p)
    if problems:
        sys.stdout.write('FAIL     %d file(s) leave a reader unable to tell '
                         'a manuscript from an artifact\n' % len(problems))
        return 1
    sys.stdout.write('OK       %d generated artifacts name their manuscript and '
                     'how to rebuild (and %d more through their generator); '
                     'every file of %s says which it is\n'
                     % (len(ARTIFACTS), len(BANNERLESS), SOURCE_DIR))
    return 0


if __name__ == '__main__':
    sys.exit(main())
