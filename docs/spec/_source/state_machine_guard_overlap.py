# -*- coding: utf-8 -*-
"""Do two guarded branches of one cell ever hold at once? (R4 of the review
standard: the guards of one state and one event neither overlap nor leave gaps;
DFC-3742, RVF-68.)

READS   docs/spec/_source/state-machines.json, as the regions that
        docs/spec/_source/state_machines_json_to_md.py `load()` builds, and each
        guard's condition through the parser it hands in (`Condition`)
WRITES  nothing -- `load()` adds what it finds to its problems, so
        docs/spec/_assets/tbl-state-machines.md is not printed while one stands

The gaps are closed elsewhere: a cell whose branches leave cases open is printed
with an explicit fall-through (`covers_every_case`). This module looks for the
other fault, an overlap: a case two branches of one cell both answer, so the
answer would hang on the order the code tries them in.

How: every guard of the two branches is read into its condition tree, and the
two conjunctions are evaluated over every small world the trees can tell apart.
A world gives a value to each slot the trees read:

  in(m.s) / inAfter(m.s)  the leaf state machine m is in (before / after the
                          event: two slots), so `in a` and `in b` of one machine
                          are never both true
  a path (event.x, m.x)   a value out of the literals it is compared with, its
                          neighbours for an order comparison, null, and one value
                          none of them names; true and false where it stands bare
  a task group id         in a region that holds the document's task group tree
                          (SD-5): a node of a small forest, so ancestors() and
                          taskGroup.parentTaskGroupId follow from one real tree
  anything else           a call or a membership in a call's result, read as an
                          opaque value of its own (two copies of the same text
                          are one slot)

Two branches overlap when one world makes both conjunctions true. An opaque slot
can only make two branches look overlapping, never hide an overlap; the
manuscript of 2026-12-04 has none (measured: 0 of 9 pairs that overlap when every
named guard is read as an independent term).

Usage: imported by state_machines_json_to_md.py; no command line of its own.
"""
import itertools

# The task group ids live on these words; a path of a documentData region that
# meets an id in a comparison or as the argument of ancestors() is an id too.
TREE_FUNCTION = 'ancestors'
PARENT_WORDS = ('taskGroup', 'parentTaskGroupId')
ID_WORDS = ('taskGroup', 'id')
# The forest the ids are drawn from: three task groups are enough to tell a
# child, a parent, an ancestor, a sibling and the same task group apart.
NODES = (1, 2, 3)
# Stands for a value none of the compared literals names.
OTHER = '<other>'
ORDER = ('<', '<=', '>', '>=')
EQUALITY = ('==', '!=')


def overlapping_branches(region, parse):
    """Problem lines for every pair of branches of one cell of `region` that can
    hold at once. `parse` turns a condition text into an object with `.tree`."""
    found = []
    rows = [(region.name, event, branches) for event, branches in region.root_cells()]
    rows += [(m.state_id(key), event, branches)
             for m in region.machines for event, key, branches in m.cells()]
    for where, event, branches in rows:
        for one, other in itertools.combinations(branches, 2):
            if can_both_hold(region, parse, one.get('guard') or [], other.get('guard') or []):
                found.append('%s x %s: the branches [%s] and [%s] can both hold'
                             % (where, event, words_of(one), words_of(other)))
    return found


def words_of(branch):
    return ' & '.join(('not ' if t.get('not') else '') + (('in ' + t['in']) if 'in' in t else t['name'])
                      for t in branch.get('guard') or [])


def can_both_hold(region, parse, first, second):
    """True when one world makes every term of both conjunctions true."""
    terms = [term_tree(region, parse, t) for t in first + second]
    slots = Slots(region)
    for tree, _negated in terms:
        slots.collect(tree)
    for world in slots.worlds():
        if all(truthy(evaluate(tree, world, region)) != negated for tree, negated in terms):
            return True
    return False


def term_tree(region, parse, term):
    """(tree, negated) for one term of a branch's guard list."""
    if 'in' in term:
        return ('state', 'in', term['in']), bool(term.get('not'))
    return parse(region.guards[term['name']]['condition']).tree, bool(term.get('not'))


def is_id_side(node):
    """Does this side of a comparison hold a task group id (or a list of ids)?"""
    if node[0] == 'call':
        return node[1] == TREE_FUNCTION
    return node[0] == 'path' and tuple(node[1]) in (ID_WORDS, PARENT_WORDS)


def opaque(node):
    """A call (but ancestors), a field read off a call, or a membership in a
    call's result: read as one value of its own."""
    if node[0] == 'call':
        return node[1] != TREE_FUNCTION
    if node[0] == 'field':
        return node[1][0] == 'call'
    return node[0] == 'in' and node[2][0] == 'call' and node[2][1] != TREE_FUNCTION


class Slots(object):
    """The slots two conjunctions read, and the values each may take."""

    def __init__(self, region):
        self.region = region
        self.states = {}            # (kind, machine name) -> [leaf key, ...]
        self.values = {}            # path words -> set of values
        self.opaque = {}            # repr(node) -> set of values
        self.ids = set()            # path words that hold a task group id
        self.is_tree = False
        self.links = []             # pairs of paths compared with each other

    def collect(self, node, is_bare=True, values=()):
        if opaque(node):
            self.opaque.setdefault(repr(node), set([True, False, None, OTHER])).update(values)
            return
        kind = node[0]
        if kind == 'state':
            machine, _key = self.region.state_of(node[2])
            self.states[(node[1], machine.name)] = [leaf['key'] for leaf in machine.leaves()]
        elif kind == 'path':
            self.add_path(node[1], [True, False] if is_bare else [])
        elif kind == 'call':
            self.is_tree = True
            for argument in node[2]:
                self.mark_id(argument)
                self.collect(argument, False)
        elif kind == 'not':
            self.collect(node[1])
        elif kind in ('&&', '||'):
            self.collect(node[1])
            self.collect(node[2])
        elif kind in EQUALITY + ORDER + ('in',):
            self.collect_comparison(node)
        elif kind == 'list':
            for item in node[1]:
                self.collect(item, False)

    def collect_comparison(self, node):
        operator, left, right = node
        for side, against in ((left, right), (right, left)):
            literals = self.literals_against(operator, against)
            if side[0] != 'path':
                self.collect(side, False, literals)
                continue
            self.add_path(side[1], literals)
            if against[0] == 'path':
                self.links.append((tuple(side[1]), tuple(against[1])))
            if is_id_side(against):
                self.mark_id(side)

    def literals_against(self, operator, against):
        if against[0] == 'lit':
            value = against[1]
            if operator in ORDER and isinstance(value, int):
                return [value - 1, value, value + 1]
            return [value]
        if against[0] == 'list':
            return [item[1] for item in against[1] if item[0] == 'lit']
        return []

    def add_path(self, words, values):
        key = tuple(words)
        if key == ID_WORDS:
            self.is_tree = True
            self.ids.add(key)
        if key == PARENT_WORDS:
            self.is_tree = True
            return
        known = self.values.setdefault(key, set([None, OTHER]))
        known.update(values)
        if key[-1] == 'length':
            known.update([0, 1, 2])

    def mark_id(self, node):
        if node[0] == 'path' and self.region.holds_document_data:
            self.ids.add(tuple(node[1]))
            self.is_tree = True

    def worlds(self):
        """Every world over the collected slots, one dict at a time."""
        free = dict((k, v) for k, v in self.values.items() if k not in self.ids)
        for left, right in self.links:
            if left in free and right in free:
                shared = free[left] | free[right] | set(['<p>', '<q>'])
                free[left] = free[right] = shared
        names = []
        domains = []
        for key, leaves in sorted(self.states.items()):
            names.append(('state',) + key)
            domains.append(leaves)
        for key, values in sorted(free.items()):
            names.append(('path', key))
            domains.append(sorted(values, key=repr))
        for key, values in sorted(self.opaque.items()):
            names.append(('opaque', key))
            domains.append(sorted(values, key=repr))
        ids = sorted(self.ids) if self.region.holds_document_data else []
        for key in ids:
            names.append(('path', key))
            # Why: a machine cell always decides one real task group, so its own id is never null.
            domains.append(list(NODES) + ([] if key == ID_WORDS else [None]))
        forests = list(all_forests()) if self.is_tree and self.region.holds_document_data else [None]
        for parents in forests:
            for values in itertools.product(*domains):
                world = dict(zip(names, values))
                world['forest'] = parents
                yield world


def all_forests():
    """Every parent map over NODES with no cycle (a node's parent is another
    node or None)."""
    for parents in itertools.product([None] + list(NODES), repeat=len(NODES)):
        forest = dict(zip(NODES, parents))
        if all(not reaches_itself(forest, node) for node in NODES):
            yield forest


def reaches_itself(forest, node):
    seen = set()
    at = forest[node]
    while at is not None:
        if at == node or at in seen:
            return True
        seen.add(at)
        at = forest[at]
    return False


def ancestors_in(forest, node):
    out = []
    at = forest.get(node) if forest is not None else None
    while at is not None:
        out.append(at)
        at = forest[at]
    return out


def truthy(value):
    return value is not None and value is not False and value != 0 and value != []


def evaluate(node, world, region):
    """The value of one condition tree in one world."""
    if opaque(node):
        return world[('opaque', repr(node))]
    kind = node[0]
    if kind == 'lit':
        return node[1]
    if kind == 'list':
        return [evaluate(item, world, region) for item in node[1]]
    if kind == 'path':
        return path_value(tuple(node[1]), world)
    if kind == 'state':
        machine, key = region.state_of(node[2])
        return machine.covers(key, world[('state', node[1], machine.name)])
    if kind == 'call':
        return ancestors_in(world['forest'], evaluate(node[2][0], world, region))
    if kind == 'not':
        return not truthy(evaluate(node[1], world, region))
    if kind == '&&':
        return truthy(evaluate(node[1], world, region)) and truthy(evaluate(node[2], world, region))
    if kind == '||':
        return truthy(evaluate(node[1], world, region)) or truthy(evaluate(node[2], world, region))
    return compare(kind, evaluate(node[1], world, region), evaluate(node[2], world, region))


def path_value(words, world):
    if words == PARENT_WORDS:
        return (world['forest'] or {}).get(world.get(('path', ID_WORDS)))
    return world.get(('path', words))


def compare(operator, left, right):
    if operator == '==':
        return left == right
    if operator == '!=':
        return left != right
    if operator == 'in':
        return isinstance(right, list) and left in right
    if not isinstance(left, int) or not isinstance(right, int) or isinstance(left, bool):
        return False
    return {'<': left < right, '<=': left <= right, '>': left > right, '>=': left >= right}[operator]
