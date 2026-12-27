# -*- coding: utf-8 -*-
"""Write the generated region of each state-machine region unit.

A unit gets the transition table REGION_TABLE exactly when its hand-written
half names REGION_TABLE: there is no roster to edit, so moving a region onto
the shared step (step-by-table.ts) is a change to that unit alone.

READS   docs/spec/_source/state-machines.json (through the one reader,
        docs/spec/_source/state_machines_json_to_md.py `load()`)
WRITES  the region between `// <generated -- do not edit by hand>` and
        `// </generated>` of the unit each region names (`unit`), e.g.
        src/use-case/advance-screen-session/screen-values.ts

What it prints per region, with <Stem> the region's `typeStem` and <Noun>
a machine's name without `StateMachine`, in PascalCase (JDG-286, R4.4):
  <Stem>Key                 the root key and every state id (`machine.key`),
                            as a string-literal union
  <Noun>State               the current state of one machine, a discriminated
                            union (`kind` = the last key segment); a
                            composite state holds its own union as `child`,
                            typed <Noun><Path>State;
                            a carried value is a field typed through the
                            hand-written <Stem>StateCarried
  <Stem>                    the root: its carried values and one field per
                            machine, named current<Noun>State
                            (armModeStateMachine -> currentArmModeState: the
                            state the machine is in now, rule 07 R4)
  <Stem>Event               one member per event (`type` = the event key),
                            carried values typed through <Stem>EventCarried
  <Stem>EffectName          every effect name the tables use (`never` when
                            they use none)
  <Stem>GuardName           every guard name of the region's guard list (not
                            printed for a region that has none)
  <STEM>_GUARDS             one judgment per guard, compiled from its
                            condition (CR-767 wave 3,
                            tools/state_machine_guard_judgments.py); the
                            transition functions call the guards through it.
                            For a documentData region every judgment takes
                            the one hand-written <Stem>GuardInput (below)
  <Stem>Transition          the row shape of the table below: one branch of
                            one cell (state x event); printed only with it
  <STEM>_INITIAL_CHILDREN   the kind entered below a composite state (not
                            printed for a region that nests no composite)
  <machine name>            one const per machine under the manuscript's own
                            name (armModeStateMachine): the machine's
                            definition in code, holding its initial state
                            (rule 07 R4: the JSON `name` is the code
                            definition's name)
  <STEM>_INITIAL_AXES       the initial value of every machine, read off those
                            consts
  REGION_TABLE              printed only for a unit whose hand-written code
                            (comments and strings left out) names
                            REGION_TABLE (no roster to edit: a unit
                            that starts calling the table gets it at the next
                            npm run gen, and loses it when it stops). The
                            region's transition table for the shared step
                            (step-by-table.ts, table T-249 SF-12): each
                            machine's states (carried names, initial child,
                            entry and exit) and cells (event -> state key ->
                            branches, manuscript order), the root's cells,
                            and every guard called as (values, event). One
                            name in every unit, so rule 03 lists it once.
                            A region whose exits and entries raise events in
                            a loop is refused here, before stepByTable's own
                            limit would have to stop the step at run time.
                            A documentData region gets its one machine as a
                            TableMachine (cells only), read by
                            transitionCellOf
  <Stem>TableParts          printed with REGION_TABLE (not for documentData):
                            the parts the unit must write by hand -- a carried
                            builder for each state the default rule (SF-15)
                            cannot fill or a transition's xBuiltCarries marks,
                            an effect builder for each effect a
                            cell names without a fixed argument and whose
                            payload is more than its name (EffectBuilders),
                            and a root writer for each root cell of a region
                            whose root carries values. regionTable is given
                            it as a type, and stepByTable takes only those
                            parts (TablePartsFor), so a forgotten part stops
                            the type check
  <STEM>_TRANSITIONS        printed only for a unit TRANSITIONS_READ names
                            (JDG-139, below);
                            every branch of the region's tables (table T-280
                            for `screen`, table T-286 for `notifications`, table
                            T-289 for `gesture`, table T-290 for `fileFlow`,
                            table T-292 for `fieldEntry`, table T-293 for
                            `selection`, table T-295 for
                            `interactionRecord`, table T-296 for
                            `agentApi`, table T-328 for `taskGroupTree`), the
                            root's first, then each machine's in manuscript
                            order

A region that holds documentData (SD-5 of table T-250 -- the task group tree, whose
unit is src/use-case/edit-document/task-group-folding.ts) is a SAVED value of
the document, so it gets no state unions, no root type and no initial values:
its state type is the erd.json enum column the region names. Only <Stem>Key,
<Stem>Event, <Stem>EffectName, <Stem>GuardName, <STEM>_GUARDS, <Stem>Transition
and <STEM>_TRANSITIONS are printed for it (table T-328). Its judgments decide
one task group at a time, and the transition function looks a cell's guard up
by name, so each takes the unit's <Stem>GuardInput (the task group, null in a
root cell; the values the event carries; the named functions).

Everything else in the unit -- the carried-value types, the parts of
<Stem>TableParts (or, in a region not yet on REGION_TABLE, the transition
functions), the named functions a condition calls (`guardLanguage`, under the
same names) and the effect payloads -- is hand written (table T-250, SD-3), and
a contract test holds the functions against the manuscript.

A file without the two markers is refused, never created: the hand-written
half of the unit is not this script's to write.

Usage:
    python tools/generate_state_machine_types.py           write the regions
    python tools/generate_state_machine_types.py --check   exit 1 when one differs
    python tools/generate_state_machine_types.py --units   print the units it writes, one
                                                           path a line (checks 60 and 69 read
                                                           it, .claude/skills/spec-graph-check/
                                                           generated_fences.py)
Run with PYTHONIOENCODING=utf-8.
"""
import collections
import io
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
SOURCE_DIR = os.path.join(ROOT, 'docs', 'spec', '_source')

sys.dont_write_bytecode = True
sys.path.insert(0, SOURCE_DIR)
import state_machines_json_to_md as manuscript  # noqa: E402
sys.path.insert(0, HERE)
from state_machine_guard_judgments import Judgment, judgment_lines  # noqa: E402

OPEN = '// <generated -- do not edit by hand>'
CLOSE = '// </generated>'
# ⚠️ The region is the fence followed by the line naming this manuscript: a
# unit may hold a second generated region from another manuscript
# (notification-values.ts holds the notification roster, tools/generate_notification_reasons.py,
# CR-712), and a bare fence would match that one too.
REGION = re.compile(re.escape(OPEN) + r'\n// From docs/spec/_source/state-machines\.json.*?'
                    + re.escape(CLOSE), re.S)


# ---- JDG-139: which transition tables are printed, and which leave their file
#
# The user's ruling of 2026-09-16 (tools/generate_entity_types.py holds the
# full reasoning): a generated constant is EXPORTED ONLY WHEN ANOTHER FILE
# READS IT, and is otherwise a plain `const`. A plain `const` that nothing
# reads at all -- not even its own file -- is refused by noUnusedLocals, so
# it is not generated (the precedent is NOT_STORED_TASK_GROUP_CONTROL_OUTER_SIZES).
#
# The hand-written `step` of a region answers from its own code and never
# reads the region's <STEM>_TRANSITIONS; the per-region contract test holds it
# against the manuscript directly (table T-250, SD-3). Only the tests that
# checked the printed table against the manuscript read it, and CR-573 (rule
# R3 of table UO, docs/development-rules/04-verification.md) removed them.
# A region unit not named below therefore gets neither the table nor its row
# type <Stem>Transition.
#
# Per unit, with the path relative to the repository root:
#   'export'  another file of src/ reads the table (a test reads the text)
#   'const'   only the unit itself reads it
# Check 30 (.claude/skills/spec-graph-check/check-generated-constants.py)
# refuses an exported copy nobody imports and a read copy that is not
# exported; this generator refuses an entry that names no region's unit.
TRANSITIONS_READ = {
    # task-group-folding.ts looks its cells up; the contract test counts rows
    # in the printed text (JDG-139 stage 3), so no other file imports it.
    'src/use-case/edit-document/task-group-folding.ts': 'const',
}


def refuse_unknown_transition_units(regions):
    """Stop when TRANSITIONS_READ names a unit no region writes, or a bad mode."""
    units = set(region.raw['unit'] for region in regions)
    stray = sorted(set(TRANSITIONS_READ) - units)
    if stray:
        raise SystemExit(
            'generate_state_machine_types: TRANSITIONS_READ names %s, which no '
            'region of state-machines.json names as its unit.' % ', '.join(stray))
    bad = sorted(rel for rel, mode in TRANSITIONS_READ.items()
                 if mode not in ('export', 'const'))
    if bad:
        raise SystemExit(
            'generate_state_machine_types: TRANSITIONS_READ gives %s a mode '
            'other than export / const.' % ', '.join(bad))


# ---- REGION_TABLE: which units get it, and the effect arguments it fills
#
# Not a roster: a unit gets REGION_TABLE exactly when its hand-written code
# names it, so the table is always read (JDG-139: a plain `const` its own file
# reads) and the region PRs that move onto the shared step touch no list. A
# comment or a string that names it does not count: it reads nothing.
TABLE_NAME = 'REGION_TABLE'
TABLE_READ = re.compile(r'\b%s\b' % TABLE_NAME)
COMMENT_OR_STRING = re.compile(
    r"//[^\n]*|/\*.*?\*/|'(?:\\.|[^'\\\n])*'" r'|"(?:\\.|[^"\\\n])*"|`(?:\\.|[^`\\])*`',
    re.S)

# SF-16: the field of the effect a fixed argument (xEffectArgument) fills, per
# effect name. An argument on an effect not named here stops the generator.
EFFECT_ARGUMENT_FIELDS = {
    'raiseNotification': 'reason',
    'raiseFlowSurface': 'surfaceName',
}

# Why: a hand-written union of an effect's fixed arguments restates the
# manuscript (check 69), so the generator prints it from the arguments the
# region's cells give; only the payload type named here is printed (CR-928 F1).
EFFECT_ARGUMENT_UNIONS = {
    ('fileFlow', 'raiseFlowSurface'): 'FileFlowSurfaceName',
}


def hand_written_of(path):
    """The unit's code without its generated region, comments and strings:
    what its own code reads."""
    text = io.open(path, encoding='utf-8').read().replace('\r\n', '\n')
    return COMMENT_OR_STRING.sub(' ', REGION.sub('', text))


def say(message):
    sys.stdout.write(message + '\n')


def pascal(word):
    return word[:1].upper() + word[1:]


def upper_snake(stem):
    return re.sub(r'(?<!^)(?=[A-Z])', '_', stem).upper()


def quoted(value):
    return "'%s'" % value


class Printer(object):
    def __init__(self, region, hand_written=''):
        self.region = region
        # The unit's text outside the generated region: what the hand-written half reads.
        self.hand_written = hand_written
        self.on_table = bool(TABLE_READ.search(hand_written))
        self.stem = region.stem
        self.upper = upper_snake(region.stem)
        self.root = region.name

    # --- names ---------------------------------------------------------------

    def union_name(self, machine, parent):
        """The type of one union: a machine's top kinds, or a composite's kinds."""
        path = parent.split('.') if parent else []
        noun = machine.name[:-len('StateMachine')]
        return pascal(noun) + ''.join(pascal(p) for p in path) + 'State'

    def state_carried(self, name):
        return "%sStateCarried['%s']" % (self.stem, name)

    def event_carried(self, name):
        return "%sEventCarried['%s']" % (self.stem, name)

    # --- the state types -----------------------------------------------------

    def member(self, machine, state):
        fields = ["readonly kind: '%s'" % machine.word(state)]
        fields += ['readonly %s: %s' % (c['name'], self.state_carried(c['name']))
                   for c in state['carries']]
        if state['key'] in machine.children:
            fields.append('readonly child: %s' % self.union_name(machine, state['key']))
        return '{ %s }' % '; '.join(fields)

    def union(self, machine, parent):
        lines = ['export type %s =' % self.union_name(machine, parent)]
        lines += ['  | %s' % self.member(machine, s) for s in machine.children[parent]]
        return lines + ['']

    def composites(self):
        return [(m, p) for m in self.region.machines for p in m.children if p is not None]

    def unions(self):
        """Innermost first, so a type is printed before the one that holds it."""
        out = []
        for machine, parent in sorted(self.composites(), key=lambda mp: -mp[1].count('.')):
            out += self.union(machine, parent)
        for machine in self.region.machines:
            out += self.union(machine, None)
        return out

    def root_type(self):
        carried = [c['name'] for c in self.region.root['carries']]
        lines = ['export interface %s {' % self.stem]
        lines += ['  readonly %s: %s' % (n, self.state_carried(n)) for n in carried]
        lines += ['  readonly %s: %s' % (m.holder(), self.union_name(m, None))
                  for m in self.region.machines]
        lines += ['}', '']
        omitted = ' | '.join(quoted(n) for n in carried) or 'never'
        lines += ['export type %sAxes = Omit<%s, %s>' % (self.stem, self.stem, omitted), '']
        return lines

    # --- the initial values --------------------------------------------------

    def initial_of(self, machine, parent):
        """The object literal of a union's initial member."""
        state = [s for s in machine.children[parent] if s['initial']][0]
        if state['carries']:
            raise ValueError('%s is an initial state and carries %s, which the '
                             'manuscript gives no initial value'
                             % (machine.state_id(state['key']),
                                ', '.join(c['name'] for c in state['carries'])))
        fields = ["kind: '%s'" % machine.word(state)]
        if state['key'] in machine.children:
            fields.append('child: %s_INITIAL_CHILDREN[%s]'
                          % (self.upper, quoted(machine.state_id(state['key']))))
        return '{ %s }' % ', '.join(fields)

    def initial_children(self):
        # Why: a region whose states nest no composite (`notifications`) would get an
        # empty table nobody reads, and noUnusedLocals refuses an unread constant.
        # A composite with no initial child (`armed`, entered only by naming a
        # child) has no initial value to print.
        composites = [(m, p) for m, p in self.composites()
                      if any(s['initial'] for s in m.children[p])]
        if not composites:
            return []
        name = '%s_INITIAL_CHILDREN' % self.upper
        # Why: on REGION_TABLE the table names each initial child itself, so the
        # constant stays only while an initial value or the hand-written half reads it.
        if self.on_table and not re.search(r'\b%s\b' % name, self.hand_written) and not any(
                name in self.initial_of(m, None) for m in self.region.machines):
            return []
        lines = ['const %s: {' % name]
        lines += ['  readonly %s: %s' % (quoted(m.state_id(p)), self.union_name(m, p))
                  for m, p in composites]
        lines += ['} = {']
        lines += ['  %s: %s,' % (quoted(m.state_id(p)), self.initial_of(m, p))
                  for m, p in composites]
        return lines + ['}', '']

    def initial_axes(self):
        lines = []
        for m in self.region.machines:
            lines += ['const %s: { readonly initial: %s } = {' % (m.name, self.union_name(m, None)),
                      '  initial: %s,' % self.initial_of(m, None), '}', '']
        lines += ['const %s_INITIAL_AXES: %sAxes = {' % (self.upper, self.stem)]
        lines += ['  %s: %s.initial,' % (m.holder(), m.name) for m in self.region.machines]
        return lines + ['}', '']

    # --- events, effects, transitions -----------------------------------------

    def events(self):
        lines = ['export type %sEvent =' % self.stem]
        for event in self.region.events:
            fields = ["readonly type: '%s'" % event['key']]
            fields += ['readonly %s: %s' % (c['name'], self.event_carried(c['name']))
                       for c in event['carries']]
            lines.append('  | { %s }' % '; '.join(fields))
        return lines + ['']

    def rows(self):
        """(state id, event, branch, target id) for every branch, the root's first."""
        region = self.region
        for event, branches in region.root_cells():
            for branch in branches:
                yield self.root, event, branch, self.root
        for machine in region.machines:
            for event, key, branches in machine.cells():
                for branch in branches:
                    yield machine.state_id(key), event, branch, machine.state_id(branch['to'])

    def effect_names(self):
        # Why: entry and exit effects (SD-1) are named where the cells that run them stand.
        names = []
        for effect in self.region.effect_order():
            if effect not in names:
                names.append(effect)
        # A region whose tables name no effect (table T-293) has none to name.
        if not names:
            return ['export type %sEffectName = never' % self.stem, '']
        lines = ['export type %sEffectName =' % self.stem]
        lines += ['  | %s' % quoted(n) for n in names]
        return lines + ['']

    def guard_names(self):
        names = list(self.region.guards)
        if not names:
            return []
        lines = ['export type %sGuardName =' % self.stem]
        lines += ['  | %s' % quoted(n) for n in names]
        return lines + ['']

    def argument_unions(self):
        lines = []
        for (region, effect), name in sorted(EFFECT_ARGUMENT_UNIONS.items()):
            if region != self.region.name:
                continue
            values = sorted(set(a for e, a, _event in self.runs() if e == effect and a))
            if not values:
                raise SystemExit('generate_state_machine_types: region %s gives %s no fixed argument, '
                                 'so %s would be empty' % (region, effect, name))
            lines += ['export type %s =' % name]
            lines += ['  | %s' % quoted(v) for v in values]
            lines += ['']
        return lines

    def transition_type(self):
        return [
            'export interface %sTransition {' % self.stem,
            '  readonly state: %sKey' % self.stem,
            "  readonly event: %sEvent['type']" % self.stem,
            '  readonly guard: string | null',
            '  readonly to: string',
            '  readonly effect: %sEffectName | null' % self.stem,
            '  readonly effectArgument: string | null',
            '}',
            '',
        ]

    def transitions(self, mode):
        keyword = 'export const' if mode == 'export' else 'const'
        lines = ['%s %s_TRANSITIONS: readonly %sTransition[] = ['
                 % (keyword, self.upper, self.stem)]
        for state, event, branch, target in self.rows():
            guard = manuscript.guard_words(branch.get('guard'))
            effect = branch.get('effect')
            argument = branch.get('effectArgument')
            lines += [
                '  {',
                '    state: %s,' % quoted(state),
                '    event: %s,' % quoted(event),
                '    guard: %s,' % (quoted(guard) if guard else 'null'),
                '    to: %s,' % quoted(target),
                '    effect: %s,' % (quoted(effect) if effect else 'null'),
                '    effectArgument: %s,' % (quoted(argument) if argument else 'null'),
                '  },',
            ]
        return lines + [']']

    # --- REGION_TABLE (table T-249 SF-12 to SF-18, step-by-table.ts) ---------
    #
    # The walk below is the one stepByTable makes at run time -- a cell on a
    # composite answers for every leaf below it, a target that names a
    # composite descends to its initial child, and exits run from the leaf --
    # so the parts it asks for are the parts the step will call.

    @staticmethod
    def path_of(key):
        words = key.split('.')
        return ['.'.join(words[:at + 1]) for at in range(len(words))]

    @staticmethod
    def initial_child(machine, key):
        first = [s for s in machine.children.get(key) or [] if s['initial']]
        return machine.word(first[0]) if first else None

    def entered(self, machine, key):
        child = self.initial_child(machine, key)
        return key if child is None else self.entered(machine, key + '.' + child)

    def landings(self, machine, key, branch, event):
        """(leaf, target leaf) for each leaf the cell on `key` answers and each
        kind its `to` can mean."""
        targets = [self.entered(machine, t) for t in machine.targets_of(branch['to'], event)]
        return [(leaf['key'], target) for leaf in machine.leaves()
                if machine.covers(key, leaf['key']) for target in targets]

    def crossed(self, leaf, target):
        if leaf == target:
            return [], []
        source, aim = self.path_of(leaf), self.path_of(target)
        return [k for k in source if k not in aim][::-1], [k for k in aim if k not in source]

    def effect_value(self, effect, argument, where):
        if not argument:
            return quoted(effect)
        field = EFFECT_ARGUMENT_FIELDS.get(effect)
        if field is None:
            raise SystemExit('generate_state_machine_types: %s gives %s the fixed argument %s, '
                             'and EFFECT_ARGUMENT_FIELDS names no field for %s'
                             % (where, effect, argument, effect))
        return '{ type: %s, %s: %s }' % (quoted(effect), field, quoted(argument))

    def runs(self):
        """(effect, fixed argument, event key) for every effect the region can run."""
        region = self.region
        out = [(b['effect'], b.get('effectArgument'), event)
               for event, branches in region.root_cells() for b in branches if b.get('effect')]
        for machine in region.machines:
            for event, key, branches in machine.cells():
                for branch in branches:
                    if branch.get('effect'):
                        out.append((branch['effect'], branch.get('effectArgument'), event))
                    for leaf, target in self.landings(machine, key, branch, region.event_by_key[event]):
                        left, entered = self.crossed(leaf, target)
                        moments = [machine.by_key[k].get('exit') or {} for k in left]
                        moments += [machine.by_key[k].get('entry') or {} for k in entered]
                        out += [(m['effect'], m.get('effectArgument'), event)
                                for m in moments if m.get('effect')]
        return out

    def raised_by(self):
        """event key -> the events an exit or an entry raises on some cell of it."""
        region = self.region
        out = collections.OrderedDict((e['key'], []) for e in region.events)
        for machine in region.machines:
            for event, key, branches in machine.cells():
                for branch in branches:
                    for leaf, target in self.landings(machine, key, branch, region.event_by_key[event]):
                        left, entered = self.crossed(leaf, target)
                        moments = [machine.by_key[k].get('exit') or {} for k in left]
                        moments += [machine.by_key[k].get('entry') or {} for k in entered]
                        out[event] += [m['raises'] for m in moments
                                       if m.get('raises') and m['raises'] not in out[event]]
        return out

    def raise_loop(self):
        """A chain of raised events that comes back to its start, or []."""
        raised = self.raised_by()

        def walk(event, chain):
            for one in raised.get(event, []):
                if one in chain:
                    return chain[chain.index(one):] + [one]
                found = walk(one, chain + [one])
                if found:
                    return found
            return []
        for event in raised:
            found = walk(event, [event])
            if found:
                return found
        return []

    def effect_uses(self):
        """effect name -> the events that run it with no fixed argument."""
        uses = collections.OrderedDict()
        for effect, argument, event in self.runs():
            if not argument and event not in uses.setdefault(effect, []):
                uses[effect].append(event)
        return uses

    def built_carried(self, machine):
        """[(state id, entering events, lacking names, other carried names)] for each state whose
        carried values the default rule (SF-15: the event's value, else the
        source state's) cannot fill on some cell that lands on it, or that a
        branch's xBuiltCarries says the branch builds rather than copies."""
        lacking, landing = collections.OrderedDict(), collections.OrderedDict()
        for event, key, branches in machine.cells():
            known = self.region.event_by_key[event]
            by_event = manuscript.names_of(known['carries'])
            for branch in branches:
                marked = branch.get('builtCarries') or []
                for leaf, target in self.landings(machine, key, branch, known):
                    source = [n for k in self.path_of(leaf)
                              for n in manuscript.names_of(machine.by_key[k]['carries'])]
                    for level in self.path_of(target):
                        names = manuscript.names_of(machine.by_key[level]['carries'])
                        if not names:
                            continue
                        events = landing.setdefault(level, [])
                        if event not in events:
                            events.append(event)
                        for name in names:
                            if (name in by_event or name in source) and name not in marked:
                                continue
                            if name not in lacking.setdefault(level, []):
                                lacking[level].append(name)
        return [(machine.state_id(level), landing[level], names,
                 [n for n in manuscript.names_of(machine.by_key[level]['carries']) if n not in names])
                for level, names in lacking.items()]

    @staticmethod
    def table_key(key):
        return key if re.match(r'^[A-Za-z_][A-Za-z0-9_]*$', key) else quoted(key)

    def guard_value(self, guard):
        terms = []
        for term in guard or []:
            if 'in' in term:
                terms.append('{ in: %s }' % quoted(term['in']))
            elif term.get('not'):
                terms.append('{ name: %s, not: true }' % quoted(term['name']))
            else:
                terms.append('{ name: %s }' % quoted(term['name']))
        return '[%s]' % ', '.join(terms)

    def branch_value(self, branch, where, to=True):
        fields = []
        if branch.get('guard'):
            fields.append('guard: %s' % self.guard_value(branch['guard']))
        if to:
            fields.append('to: %s' % quoted(branch['to']))
        if branch.get('effect'):
            fields.append('effect: %s' % self.effect_value(
                branch['effect'], branch.get('effectArgument'), where))
        return '{ %s }' % ', '.join(fields) if fields else '{}'

    def state_value(self, machine, state):
        fields = []
        carries = manuscript.names_of(state['carries'])
        if carries:
            fields.append('carries: [%s]' % ', '.join(quoted(n) for n in carries))
        child = self.initial_child(machine, state['key'])
        if child:
            fields.append('initialChild: %s' % quoted(child))
        for moment in ('entry', 'exit'):
            facts = state.get(moment)
            if not facts:
                continue
            inner = []
            if facts.get('effect'):
                inner.append('effect: %s' % self.effect_value(
                    facts['effect'], facts.get('effectArgument'),
                    '%s %s' % (machine.state_id(state['key']), moment)))
            if facts.get('raises'):
                inner.append('raises: %s' % quoted(facts['raises']))
            fields.append('%s: { %s }' % (moment, ', '.join(inner)))
        return '{ %s }' % ', '.join(fields) if fields else '{}'

    def cell_lines(self, machine, indent):
        lines = []
        rows = collections.OrderedDict()
        for event, key, branches in machine.cells():
            rows.setdefault(event, []).append((key, branches))
        for event, cells in rows.items():
            lines.append('%s%s: {' % (indent, event))
            for key, branches in cells:
                lines.append('%s  %s: [' % (indent, self.table_key(key)))
                lines += ['%s    %s,' % (indent, self.branch_value(
                    b, '%s x %s' % (machine.state_id(key), event))) for b in branches]
                lines.append('%s  ],' % indent)
            lines.append('%s},' % indent)
        return lines

    def guard_wrappers(self):
        lines = []
        uses = self.region.guard_uses()
        for name, guard in self.region.guards.items():
            tree = manuscript.Condition(guard['condition']).tree
            judgment = Judgment(self, name, tree, uses[name])
            if judgment.reads_after:
                raise SystemExit('generate_state_machine_types: guard %s of region %s reads '
                                 'after(), which the shared step cannot give a guard'
                                 % (name, self.region.name))
            args = (['values'] if judgment.reads_values else []) + (
                ['event as %s' % judgment.event_type()] if judgment.reads_event else [])
            params = '%s, %s' % ('values' if judgment.reads_values else '_values',
                                 'event' if judgment.reads_event else '_event')
            lines.append('    %s: (%s) => %s_GUARDS.%s(%s),'
                         % (name, params, self.upper, name, ', '.join(args)))
        return lines

    def table(self):
        region = self.region
        stem = self.stem
        if region.holds_document_data:
            return self.document_table()
        for event in region.events:
            if event['source']['kind'] == 'sameRegion' and event['carries']:
                raise SystemExit('generate_state_machine_types: %s is raised by an exit or an '
                                 'entry and carries values, which the shared step cannot fill'
                                 % region.event_id(event['key']))
        loop = self.raise_loop()
        if loop:
            raise SystemExit('generate_state_machine_types: region %s raises events in a loop (%s); '
                             'the shared step would never end its step (SF-17)'
                             % (region.name, ' -> '.join(loop)))
        guard_type = '%sGuardName' % stem if region.guards else 'never'
        lines = ['const %s = regionTable<%s, %sEvent, %sEffect, %s, %sTableParts>({'
                 % (TABLE_NAME, stem, stem, stem, guard_type, stem), '  machines: [']
        for machine in region.machines:
            lines += ['    {',
                      '      name: %s,' % quoted(machine.name),
                      '      holder: %s,' % quoted(machine.holder()),
                      '      states: {']
            lines += ['        %s: %s,' % (self.table_key(s['key']), self.state_value(machine, s))
                      for s in machine.states]
            lines += ['      },', '      cells: {']
            lines += self.cell_lines(machine, '        ')
            lines += ['      },', '    },']
        lines.append('  ],')
        roots = list(region.root_cells())
        if roots:
            lines.append('  root: {')
            for event, branches in roots:
                lines.append('    %s: [' % event)
                lines += ['      %s,' % self.branch_value(b, '%s x %s' % (region.name, event), to=False)
                          for b in branches]
                lines.append('    ],')
            lines.append('  },')
        else:
            lines.append('  root: {},')
        if region.guards:
            lines += ['  guards: {'] + self.guard_wrappers() + ['  },']
        else:
            lines.append('  guards: {},')
        return lines + ['})', ''] + self.parts_type()

    def parts_type(self):
        stem = self.stem
        empty = 'Record<never, never>'
        built = [one for m in self.region.machines for one in self.built_carried(m)]
        lines = ['type %sTableParts = {' % stem]
        if built:
            lines.append('  readonly carried: {')
            for state_id, events, names, others in built:
                result = 'Pick<%sStateCarried, %s>' % (stem, ' | '.join(quoted(n) for n in names))
                if others:
                    result += ' & Partial<Pick<%sStateCarried, %s>>' % (stem, ' | '.join(quoted(n) for n in others))
                lines.append("    readonly %s: (values: %s, event: Extract<%sEvent, { readonly type: %s }>) => %s"
                             % (quoted(state_id), stem, stem, ' | '.join(quoted(e) for e in events), result))
            lines.append('  }')
        else:
            lines.append('  readonly carried: %s' % empty)
        uses = self.effect_uses()
        if uses:
            lines.append('  readonly effects: EffectBuilders<%s, %sEvent, %sEffect, {' % (stem, stem, stem))
            lines += ['    readonly %s: %s' % (name, ' | '.join(quoted(e) for e in events))
                      for name, events in uses.items()]
            lines.append('  }>')
        else:
            lines.append('  readonly effects: EffectBuilders<%s, %sEvent, %sEffect, %s>'
                         % (stem, stem, stem, empty))
        carried = manuscript.names_of(self.region.root['carries'])
        roots = [event for event, _branches in self.region.root_cells()]
        if carried and roots:
            lines.append('  readonly root: {')
            lines += ["    readonly %s: (branch: RootBranch<%s, %sEffect>, values: %s, event: Extract<%sEvent, { readonly type: '%s' }>, after: %s) => Partial<Pick<%s, %s>>"
                      % (event, '%sGuardName' % stem if self.region.guards else 'never', stem, stem, stem,
                         event, stem, stem, ' | '.join(quoted(n) for n in carried))
                      for event in roots]
            lines.append('  }')
        else:
            lines.append('  readonly root: %s' % empty)
        return lines + ['}']

    def document_table(self):
        machines = self.region.machines
        if len(machines) != 1:
            raise SystemExit('generate_state_machine_types: documentData region %s has %d '
                             'machines; REGION_TABLE prints one TableMachine'
                             % (self.region.name, len(machines)))
        machine = machines[0]
        guard_type = '%sGuardName' % self.stem if self.region.guards else 'never'
        lines = ["const %s: TableMachine<%sEvent['type'], %s, { readonly type: %sEffectName }> = {"
                 % (TABLE_NAME, self.stem, guard_type, self.stem),
                 '  name: %s,' % quoted(machine.name), '  cells: {']
        lines += self.cell_lines(machine, '    ')
        return lines + ['  },', '}']

    def keys(self):
        lines = ['export type %sKey =' % self.stem, '  | %s' % quoted(self.root)]
        lines += ['  | %s' % quoted(m.state_id(s['key']))
                  for m in self.region.machines for s in m.states]
        return lines + ['']

    def block(self):
        lines = [OPEN,
                 '// From docs/spec/_source/state-machines.json, region %s (table %s).'
                 % (self.region.name, self.region.raw['table']['id']),
                 '// Rebuild: npm run gen (tools/generate_state_machine_types.py).',
                 '']
        lines += self.keys()
        # Why: SD-5 -- a documentData region's state type is an erd.json
        # column, and it has no unsaved root to hold or initialize.
        saved = self.region.holds_document_data
        if not saved:
            lines += self.unions()
            lines += self.root_type()
        lines += self.events()
        lines += self.effect_names()
        lines += self.guard_names()
        lines += self.argument_unions()
        # JDG-139: the table and its row type only where something reads it.
        mode = TRANSITIONS_READ.get(self.region.raw['unit'])
        if mode:
            lines += self.transition_type()
        if not saved:
            lines += self.initial_children()
            lines += self.initial_axes()
        lines += judgment_lines(self, lambda text: manuscript.Condition(text).tree)
        if mode:
            lines += self.transitions(mode)
        # SF-12: the table and the parts type only where the unit reads it.
        if self.on_table:
            if lines[-1] != '':
                lines.append('')
            lines += self.table()
        while lines[-1] == '':
            lines.pop()
        lines.append(CLOSE)
        return '\n'.join(lines)


def rewritten(path, block):
    """The unit's text with its region replaced, or None when it has none."""
    body = io.open(path, encoding='utf-8', newline='').read()
    ending = '\r\n' if body.count('\r\n') * 2 > body.count('\n') else '\n'
    text = body.replace('\r\n', '\n')
    if len(REGION.findall(text)) != 1:
        return body, None
    text = REGION.sub(lambda _m: block, text)
    return body, text.replace('\n', ending)


def main(argv):
    check = '--check' in argv
    regions, found = manuscript.load()
    if found:
        for one in found:
            say('PROBLEM  %s' % one.encode('ascii', 'backslashreplace').decode('ascii'))
        say('FAIL     state-machines.json: %d problem(s); nothing written' % len(found))
        return 1
    refuse_unknown_transition_units(regions)
    if '--units' in argv:
        for region in regions:
            say(region.raw['unit'])
        return 0
    failed = 0
    for region in regions:
        rel = region.raw['unit']
        path = os.path.join(ROOT, *rel.split('/'))
        if not os.path.exists(path):
            say('FAIL     %s does not exist -- write its hand-written half first' % rel)
            failed += 1
            continue
        current, wanted = rewritten(path, Printer(region, hand_written_of(path)).block())
        if wanted is None:
            say('FAIL     %s holds no single generated region (%s ... %s)'
                % (rel, OPEN, CLOSE))
            failed += 1
            continue
        if current == wanted:
            say('OK       %s matches state-machines.json' % rel)
            continue
        if check:
            say('FAIL     %s differs from state-machines.json -- run npm run gen' % rel)
            failed += 1
            continue
        io.open(path, 'w', encoding='utf-8', newline='').write(wanted)
        say('wrote    %s' % rel)
    return 1 if failed else 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
