# -*- coding: utf-8 -*-
u"""Check 75 -- the hand-written guide docs/guides/schedule-to-grs-json/ still
yields a document the GRS JSON schema accepts.

WHY THIS EXISTS. DFC-1790: the guide's base document grs-skeleton.json had
fallen two required keys behind the schema, and both prompts told the AI to
write a key the schema rejects (additionalProperties is false). Since
CR-851 the schema is the frozen beta shape (JDG-3807): the guide, its
skeleton and its prompts name the beta keys (scheduleData, grs.style,
predecessorLinks ...), and this check keeps them there. Nothing generates the guide, so
`npm run gen:check` never saw the drift; an app user following it got a
document GRS refuses to open.

WHAT IT CHECKS, against docs/spec/_source/grs-document.schema.json
(Draft 2020-12):
  1. grs-skeleton.json validates with 0 errors.
  2. In each of prompt-ja.md and prompt-en.md, the worked example (the first
     ```json fence) merged into the skeleton -- its keys (tasks, taskGroups)
     replace those of `scheduleData` -- validates with 0 errors.
  3. Inside each prompt block (the ````text fence):
     a. every quoted key ("name": ...) and every camelCase word is a name
        the schema defines somewhere (a property at any depth, a $defs
        name, an enum value) or a JSON Schema keyword -- so a retired key
        such as lineWeight is red;
     b. every key the line naming `scheduleData.project` lists is a Project
        property;
     c. every key the objects the AI writes from scratch REQUIRE (Task,
        Task.grs, TaskGroup, TaskGroupStyle, Stroke) appears in the block as
        a whole word, so a key the prompt never names is a key the AI leaves
        out.
     Project's required keys are not asked of the prompt: the prompt has
     the AI copy them from the skeleton, which step 1 already validates.

WHAT IT DOES NOT SEE. What the prose says about values (a color form,
a range, "is null" for a key whose type does not allow null); a lowercase
single-word key written in prose without quotes (it is only caught when it
displaces a required key, as `height` for minHeight would); whether ja and
en say the same thing; the document invariants outside the schema (the IV-
rows of 05-07-design.md section 6.1); the in-app prompt
src/use-case/import-schedule-from-image/image-to-grs-json-prompt.json, which
`npm run gen:check` guards.

Usage:
    python check-guide-grs-json.py [repo-root] [--self-test]

`--self-test` feeds an in-memory skeleton missing scheduleData.scheduleDataTimeZone and
an in-memory prompt naming an alpha key (lineWeight) and omitting the Task
key grs, and is red unless all three are reported; then a clean pair, which
must report none.
The clean pair is built on the real grs-skeleton.json, so a drifted skeleton
reddens the self-test as well as the run.
"""
import copy
import io
import json
import os
import re
import sys

import jsonschema

GUIDE = 'docs/guides/schedule-to-grs-json'
SCHEMA = 'docs/spec/_source/grs-document.schema.json'
PROMPTS = ('prompt-ja.md', 'prompt-en.md')
# (label, how to reach the object's schema) of every object the AI writes from scratch.
FROM_SCRATCH = (
    ('Task', lambda s: s['$defs']['Task']),
    ('Task.grs', lambda s: s['$defs']['Task']['properties']['grs']),
    ('TaskGroup', lambda s: s['$defs']['TaskGroup']),
    ('TaskGroupStyle', lambda s: s['$defs']['TaskGroupStyle']),
    ('Stroke', lambda s: s['$defs']['Stroke']),
)
SCHEMA_KEYWORDS = {'additionalProperties'}

WORD = r'(?<![A-Za-z0-9_])%s(?![A-Za-z0-9_])'
CAMEL = re.compile(WORD % r'([a-z]+(?:[A-Z][a-z0-9]*)+)')
QUOTED_KEY = re.compile(r'"([A-Za-z][A-Za-z0-9]*)"\s*:')
IDENT = re.compile(WORD % r'([a-z][A-Za-z0-9]*)')


def say(message):
    """The cp932 guard every check in this tree carries."""
    enc = getattr(sys.stdout, 'encoding', None) or 'utf-8'
    sys.stdout.write(message.encode(enc, 'replace').decode(enc) + '\n')


def schema_names(schema):
    """Every name the schema defines: properties at any depth, $defs names,
    string enum values."""
    names = set(schema.get('$defs', {}))
    stack = [schema]
    while stack:
        node = stack.pop()
        if isinstance(node, dict):
            props = node.get('properties')
            if isinstance(props, dict):
                names.update(props)
            for value in node.get('enum', []) or []:
                if isinstance(value, str):
                    names.add(value)
            stack.extend(node.values())
        elif isinstance(node, list):
            stack.extend(node)
    return names


def validate(schema, doc):
    v = jsonschema.Draft202012Validator(schema)
    return ['%s %s' % ('/'.join(str(p) for p in e.absolute_path), e.message[:140])
            for e in v.iter_errors(doc)]


def max_uid(node):
    best = 0
    if isinstance(node, dict):
        for key, value in node.items():
            if key == 'uid' and isinstance(value, int):
                best = max(best, value)
            best = max(best, max_uid(value))
    elif isinstance(node, list):
        for value in node:
            best = max(best, max_uid(value))
    return best


def check_prompt(name, text, schema, skeleton):
    """[problem] for one prompt file's text."""
    problems = []
    text = text.replace('\r\n', '\n')
    block = re.search(r'````text\n(.*?)\n````', text, re.S)
    if not block:
        return ['%s: no ````text prompt block' % name]
    body = block.group(1)
    known = schema_names(schema) | SCHEMA_KEYWORDS
    named = set(CAMEL.findall(body)) | set(QUOTED_KEY.findall(body))
    for word in sorted(named - known):
        problems.append('%s: the prompt names `%s`, which the schema does '
                        'not define' % (name, word))
    project_props = set(schema['$defs']['Project']['properties'])
    for line in body.split('\n'):
        at = line.find('scheduleData.project')
        if at < 0:
            continue
        tail = line[at + len('scheduleData.project'):]
        for word in IDENT.findall(tail):
            if word not in project_props:
                problems.append('%s: the scheduleData.project list names `%s`, '
                                'which Project does not define' % (name, word))
        break
    else:
        problems.append('%s: no line names scheduleData.project' % name)
    words = set(IDENT.findall(body))
    for entity, reach in FROM_SCRATCH:
        for key in reach(schema).get('required', []):
            if key not in words:
                problems.append('%s: %s requires `%s`, which the prompt never '
                                'names' % (name, entity, key))
    example = re.search(r'```json\n(.*?)\n```', text, re.S)
    if not example:
        problems.append('%s: no ```json worked example' % name)
        return problems
    try:
        fragment = json.loads(example.group(1))
    except ValueError as err:
        problems.append('%s: the worked example is not JSON: %s' % (name, err))
        return problems
    doc = copy.deepcopy(skeleton)
    doc['scheduleData'].update(fragment)
    doc['scheduleData'].pop('highestIssuedUid', None)
    for err in validate(schema, doc):
        problems.append('%s: worked example in the skeleton: %s' % (name, err))
    return problems


def run(schema, skeleton, prompts):
    problems = ['grs-skeleton.json: %s' % e for e in validate(schema, skeleton)]
    for name, text in prompts:
        problems.extend(check_prompt(name, text, schema, skeleton))
    return problems


def self_test(schema, skeleton):
    broken = copy.deepcopy(skeleton)
    broken['scheduleData'].pop('scheduleDataTimeZone', None)
    prose = ('- scheduleData.project: name / title\n'
             'uid start finish grs style taskGroupId id color widthPx\n')

    def prompt(extra_prose):
        return ('````text\n%s%s\n````\n```json\n{"taskGroups": [{"id": '
                '"00000000-0000-4000-8000-000000000002"}], "tasks": [{"uid": 1, '
                '"start": "2026-04-06T08:00:00", "finish": "2026-04-06T17:00:00", '
                '"grs": {"taskGroupId": "00000000-0000-4000-8000-000000000002", '
                '"style": {"taskShape": "rectangle", "fill": {"color": '
                '{"type": "palette", "name": "orange"}}}}}]}\n```\n'
                % (prose, extra_prose))

    bad = prompt('"lineWeight": 1').replace(' grs style', ' style')
    got_bad = run(schema, broken, [('bad', bad)])
    want = ['scheduleDataTimeZone', 'lineWeight', 'grs']
    caught = [w for w in want if any(w in p for p in got_bad)]
    got_good = run(schema, skeleton, [('good', prompt(''))])
    ok = len(caught) == len(want) and not got_good
    say(u'%s  self-test: the broken pair reported %d of %d (%s); the clean '
        u'pair reported %d (want 0)%s'
        % (u'OK      ' if ok else u'PROBLEM ', len(caught), len(want),
           ', '.join(want), len(got_good),
           '' if not got_good else ': ' + '; '.join(got_good[:3])))
    return 0 if ok else 1


def main(argv):
    positional = [a for a in argv[1:] if not a.startswith('--')]
    root = positional[0] if positional else '.'
    schema = json.load(io.open(os.path.join(root, SCHEMA), encoding='utf-8'))
    skeleton = json.load(io.open(os.path.join(root, GUIDE, 'grs-skeleton.json'),
                                 encoding='utf-8'))
    if '--self-test' in argv:
        return self_test(schema, skeleton)
    prompts = [(p, io.open(os.path.join(root, GUIDE, p), encoding='utf-8').read())
               for p in PROMPTS]
    problems = run(schema, skeleton, prompts)
    if problems:
        say(u'FAIL     %d place(s) where docs/guides/schedule-to-grs-json/ '
            u'has drifted from the GRS JSON schema (DFC-1790):' % len(problems))
        for p in problems[:40]:
            say(u'         ' + p)
        return 1
    say(u'OK       grs-skeleton.json and the worked examples of %d prompts '
        u'validate; every key the prompts name is in the schema, and every '
        u'key Task / TaskGroup require is named' % len(prompts))
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv))
