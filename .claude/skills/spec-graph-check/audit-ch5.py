"""Audit chapter 5 against itself and against components.json.

Everything here is a claim the chapter makes about a count or a correspondence.
Green means the claim matches what is actually written -- it does not mean the
design is right.  Run with PYTHONIOENCODING=utf-8.
"""
import json
import os
import re
import sys

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "..", "tools"))
import spec_files  # noqa: E402

DESIGN = "docs/spec/05-07-design.md"
# ⭐ Table T-064 is printed into its own document from
# docs/spec/_source/published-entries.json (CR-581), the road table T-334 took.
# Its rows are read from there and joined to the chapter below, so every count
# here reads the table wherever it lives.
PUBLISHED = "docs/spec/_assets/tbl-published-entries.md"
GLOSSARY = "docs/spec/_assets/tbl-glossary.md"
# CR-765: table T-107 is printed here from _source/agent-api-members.json.
AGENT_API = "docs/spec/_assets/tbl-agent-api-members.md"
MODEL = "docs/spec/_source/components.json"
# ⭐ THE RECORD THIS FILE READS TWICE. The A.3 Changelog is kept in
# docs/development-records/changelog.md, not in docs/spec/A-appendix.md,
# because a dated 「…を置いた」 sentence is a record, not a requirement. Both
# reads below want the record, never the appendix.
CHANGELOG = "docs/development-records/changelog.md"

# ⛔ EVERY SENTENCE ENDS A LINE in docs/spec (check 46): `<br>` inside a table
# row, a hard break everywhere else. Both stand where the text had NO
# character, so they come out before anything here is counted -- otherwise a
# rule that a break runs through stops being found.
_BREAK = re.compile(u"<br[ ]*/?>", re.I)
_HARD = re.compile(u"  " + chr(10) + u"(?:[ ]*>[ ]?)?")
design = _HARD.sub(u"", _BREAK.sub(u"", spec_files.read_spec_file(DESIGN)))
published = _HARD.sub(u"", _BREAK.sub(u"", open(PUBLISHED, encoding="utf-8").read()))
tables = design + chr(10) * 2 + published
glossary = open(GLOSSARY, encoding="utf-8").read()
model = json.load(open(MODEL, encoding="utf-8"))
nodes = [n["name"] for n in model["nodes"]]

fails = []


def check(name, got, want):
    ok = got == want
    print("  %-52s %-18s %s" % (name, "%s vs %s" % (got, want), "OK" if ok else "MISMATCH"))
    if not ok:
        fails.append(name)


def rows_of(table_id):
    """Row-ID cells of the table with this caption, in order."""
    start = tables.index("**表 %s —" % table_id)
    block = tables[start:]
    end = block.find("\n\n**表 ", 10)
    block = block[:end] if end > 0 else block
    return re.findall(r"^\| ([A-Z]{2,3}-\d+[a-z]?) \|", block, re.M)


def stated(pattern):
    """Every number the design's PROSE states in this shape, as a sorted list.

    Nothing here may expect a number of its own: an absolute number goes stale
    the day a row moves (the ledger's DFC-227). A relation between two things
    READ cannot go stale that way.
    """
    return sorted({int(n) for n in re.findall(pattern, design)})


print("== counts the chapter asserts ==")
cp = rows_of("T-062")
pi = rows_of("T-064")
ut = rows_of("T-063")
iface = rows_of("T-065")
check("T-062 rows == components.json nodes", len(cp), len(nodes))
check("T-064 rows == T-062 rows", len(pi), len(cp))
check("CP-n and PI-n are one to one",
      [c.replace("CP-", "") for c in cp], [p.replace("PI-", "") for p in pi])

# 5.3's prose states three of these totals in words.  Read the number it
# states and hold it against the table, rather than expecting either.
check("prose 'N のフォルダ' == T-062 rows", stated(r"(\d+) のフォルダ"), [len(cp)])
check("prose '表 T-062 の N コンポーネント' == T-062 rows",
      stated(r"表 T-062 の (\d+) コンポーネント"), [len(cp)])
check("prose 'N コンポーネントの公開インターフェース' == T-064 rows",
      stated(r"(\d+) コンポーネントの公開インターフェース"), [len(pi)])
check("prose '層をまたぐ N 本' == T-065 rows", stated(r"層をまたぐ (\d+) 本"), [len(iface)])
check("prose '表 T-065 は N 行' == T-065 rows", stated(r"表 T-065 は (\d+) 行"), [len(iface)])

# 部品 (forbidden by T-006b A-17) is NOT counted here any more.  It moved to
# check 32 of style-checks.py, which check.sh runs -- this file does not, so a
# word this file caught was caught by nobody.  Two copies would part company.
# 17 -> 18 on 2026-12-04: UT-18 (ImportDocument split into import-document.ts and import-report.ts, DFC-3738 RVF-35).
# 18 -> 19 on 2026-12-12: UT-19 (McpRelayServer split into mcp-relay-server.ts and default-browser.ts, CR-880).
# 19 -> 20 on 2026-12-26: UT-20 (McpToolTranslator holds three units, CR-921).
# 20 -> 22 on 2026-12-26: UT-21 (RunDelayDiagnostics) and UT-22 (FileGateway), CR-921 after the PR 198 review.
# 22 -> 23 on 2026-12-27 (CR-928 section 5.6): UT-23 records the split of the new
# component StepByTable (step-by-table.ts and session-step.ts, moved out of UT-11).
check("T-063 rows", len(ut), 23)

# SU-1 defines a component by its public entry.  The earlier wording -- "it
# publishes an interface outward" -- was false for 7 of the 34 (CP-25 publishes
# no member; CP-26..CP-31 only implement interfaces another component declares),
# so it was abandoned.  It must not grow back, in the design or in the record.
SPEC = ("01-04-requirements", "05-07-design", "08-10-test", "A-appendix")
check("T-074 SU-1 defines a component by its entry",
      design.count("フォルダの外へ見せる公開エントリを 1 つ持つもの"), 1)
# ⭐ THE RECORD IS NO LONGER ONE OF THE MANUSCRIPTS. Every manuscript must hold
# the abandoned wording zero times and the changelog exactly once -- the same
# two claims as before P2-1, now that the changelog is a file of its own.
check("the abandoned definition survives only in the record",
      dict({d: spec_files.read_spec_file("docs/spec/%s.md" % d).count("外へインターフェースを公開")
            for d in SPEC},
           changelog=open(CHANGELOG, encoding="utf-8").read().count("外へインターフェースを公開")),
      {"01-04-requirements": 0, "05-07-design": 0, "08-10-test": 0,
       "A-appendix": 0, "changelog": 1})

# the directory tree in 5.3 must hold one folder per component
tree = design[design.index("```text"):design.index("```", design.index("```text") + 5)]
folders = re.findall(r"([a-z0-9-]+)/", tree)
leaves = [f for f in folders if f not in
          ("src", "entity", "document-model", "layout-engine", "use-case",
           "adapter", "framework")]
check("directory tree leaf folders == T-062 rows", len(leaves), len(cp))

# Agent API member count.  The design asserts it in prose in four places, and
# table T-107 (tbl-agent-api-members.md) is the owner -- so read both and pair them.  This
# replaces a check that expected 18 and a second one that hunted for the
# literals 10..17: neither could survive the table gaining a member.
api_rows = re.findall(r"^\| (AM-\d+) \|", open(AGENT_API, encoding="utf-8").read(), re.M)
check("prose 'N メンバ' == T-107 rows", stated(r"(\d+) の?メンバ"), [len(api_rows)])

print()
print("== components.json against table T-062 ==")
named = re.findall(r"^\| CP-\d+ \| `[^`]+` \| `([^`]+)` \|", design, re.M)
check("T-062 component names == model node names", sorted(named), sorted(nodes))

print()
print("== landing: every edge target declares a member ==")
# member cell of table T-064, per component
#
# ⛔ THE CLOSING BAR MAY HAVE NO SPACE BEFORE IT. Do not demand 「 |」 at the
# end of the line: PI-5 (`ScheduleLayout`) ends 「**）|」, and a row that
# fails to parse is reported as a component declaring no member at all while
# its row sits in table T-064 (the ledger's DFC-227). ⭐ The manuscript is
# right; a reader that depends on trailing whitespace is not.
member_cells = re.findall(
    r"^\| PI-\d+ \| `[^`]+` \| `([^`]+)` \| (.+?)\s*\|$", published, re.M)
members = {name: re.findall(r"`([A-Za-z][A-Za-z0-9]*)`", cell)
           for name, cell in member_cells}
check("T-064 covers every component", sorted(members), sorted(nodes))

FRAMEWORK = {"SingleHtmlShell", "DomSvgSurface", "DomInputSource",
             "FileSystemAccessFileStore", "LocalStorageDocumentStore",
             "BrowserClipboard", "CanvasRasterizer", "DomScreenSurface",
             # CR-613: the relay process entry; the AI app starts it, no component calls it (PI-41).
             "McpRelayServer"}

incoming = {}
for e in model["edges"]:
    incoming.setdefault(e["target"], []).append(e["source"])

no_member = [t for t in incoming if not members.get(t)]
print("  edge targets with no declared member : %s" % (no_member or "none"))
if no_member:
    fails.append("edge target without a member")

# PI-25 says the shell has no member other parts call
shell_in = incoming.get("SingleHtmlShell", [])
print("  edges pointing at SingleHtmlShell    : %s" % (shell_in or "none"))
if shell_in:
    fails.append("something calls the shell")

print()
print("== landing: every component with members is reached ==")
# ⛔ NOT YET CALLED, BY NAME AND WITH AN END. A component listed here has its
# members and its code, but the edge into it lands in a later wave of the same
# change request. Drawing that edge now would describe a call nobody makes.
# ⛔ Each entry names the wave that removes it; delete the entry in that wave.
# Approved by the user in chat on 2026-09-21 ("推奨の Aとせよ").
NOT_YET_CALLED = {
    # Empty since CR-436 wave B2 (2026-09-22) drew SingleHtmlShell ->
    # AdvanceScreenSession: the one entry this dictionary ever held is gone.
}
for waiting in sorted(NOT_YET_CALLED):
    print("  held until %s: %s has no caller yet" % (NOT_YET_CALLED[waiting], waiting))
    if waiting in incoming:
        fails.append("%s is called now -- remove it from NOT_YET_CALLED" % waiting)
unreached = [n for n in nodes
             if members.get(n) and n not in incoming and n not in FRAMEWORK
             and n not in NOT_YET_CALLED]
print("  components with members but no caller: %s" % (unreached or "none"))
if unreached:
    fails.append("unreached component")

print()
print("== table T-075: the unit inventory ==")
PURITY = {"pure", "semi-pure-immutable", "semi-pure-mutable", "non-pure"}


def kebab(name):
    return re.sub(r"(?<!^)(?=[A-Z])", "-", name).lower()


# The trailing bar is read the same way it is in table T-064 above, and for
# the same reason.
unit_cells = re.findall(
    r"^\| UF-\d+ \| `([^`]+)` \| `([^`]+)` \| (.+?) \| (.+?)\s*\|$", design, re.M)
check("T-075 rows that parse into 4 cells", len(unit_cells), len(rows_of("T-075")))
check("T-074 SU-3 states the unit count",
      design.count("**%d。** 全数は 表 T-075" % len(unit_cells)), 1)

files = [f for _, f, _, _ in unit_cells]
check("unit file names are unique", len(set(files)), len(files))

owners, purity_of = {}, {}
for comp, f, pur, _ in unit_cells:
    owners.setdefault(comp, []).append(f)
    purity_of[f] = set(re.findall(r"`([^`]+)`", pur)) or {pur.strip()}
check("T-075 covers every component", sorted(owners), sorted(nodes))

# every component owns the entry file named after its folder, and the folder
# is in the directory tree -- this is what ties T-075 to the tree in 5.3
no_entry = sorted(c for c in owners if kebab(c) + ".ts" not in owners[c])
print("  components missing their entry file  : %s" % (no_entry or "none"))
if no_entry:
    fails.append("component without its entry file")
check("T-075 components vs tree folders",
      sorted(kebab(c) for c in owners), sorted(leaves))

# T-063 records why a component was split, so each of its rows must be split
split = re.findall(r"^\| UT-\d+ \| `([^`]+)` \|", design, re.M)
unsplit = sorted(c for c in split if len(owners.get(c, [])) < 2)
print("  T-063 rows that T-075 shows as 1 unit: %s" % (unsplit or "none"))
if unsplit:
    fails.append("T-063 row is not split in T-075")

# each cross-layer interface of T-065 is a unit of the component declaring it
iface_rows = re.findall(r"^\| IF-\d+ \| `([^`]+)` \| `([^`]+)`", design, re.M)
check("T-065 rows that parse", len(iface_rows), len(iface))
iface_files = {kebab(n) + ".ts": d for n, d in iface_rows}
homeless = sorted(f for f, d in iface_files.items() if f not in owners.get(d, []))
print("  interfaces with no unit of their own : %s" % (homeless or "none"))
if homeless:
    fails.append("cross-layer interface without a unit")
check("interface units carry no purity",
      sorted(f for f in iface_files if purity_of.get(f) != {"—"}), [])

bad = sorted(f for f, p in purity_of.items()
             if f not in iface_files and not p <= PURITY)
print("  units with a purity outside the 4    : %s" % (bad or "none"))
if bad:
    fails.append("purity outside the four values")

# T-064 annotates members; T-075 annotates units.  Where a component's only
# code unit is its entry, every purity T-064 names must appear on that unit.
missed = []
for name, cell in member_cells:
    code = [f for f in owners.get(name, []) if f not in iface_files]
    if len(code) != 1:
        continue
    declared = {p for p in PURITY if "`%s`" % p in cell}
    if not declared <= purity_of[code[0]]:
        missed.append("%s: T-064 has %s, T-075 has %s"
                      % (name, sorted(declared), sorted(purity_of[code[0]])))
print("  purity T-064 names but T-075 drops   : %s" % (missed or "none"))
if missed:
    fails.append("purity dropped between T-064 and T-075")

# the changelog names the components holding more than two units.  That claim
# went stale once already, so derive it from T-075 and compare it exactly.
appendix = open(CHANGELOG, encoding="utf-8").read()
sentence = appendix[appendix.index("2 つより多いユニットを持つのは"):]
sentence = sentence[:sentence.index("。")]
check("changelog's >2-unit claim matches T-075",
      {n: int(c) for n, c in re.findall(r"`([A-Za-z]+)`（(\d+)）", sentence)},
      {c: len(u) for c, u in owners.items() if len(u) > 2})

print()
print("== layer rules ==")
layer = {}


def walk(cluster, outer):
    here = cluster.get("label", outer)
    for n in cluster.get("nodes", []):
        layer[n] = here
    for c in cluster.get("clusters", []):
        walk(c, here)


for top in model["layout"]["clusters"]:
    walk(top, None)
RANK = {"documentModel": 0, "layoutEngine": 1, "UseCase": 2, "Adapter": 3, "Framework": 4}
outward = ["%s -> %s" % (e["source"], e["target"]) for e in model["edges"]
           if RANK[layer[e["target"]]] > RANK[layer[e["source"]]]]
print("  LR-1 outward edges                   : %s" % (outward or "none"))
if outward:
    fails.append("outward edge")

# T-062's layer column must agree with components.json's clusters
declared = {name: lay for lay, name in
            re.findall(r"^\| CP-\d+ \| `([^`]+)` \| `([^`]+)` \|", design, re.M)}
bad_layer = ["%s: table=%s model=%s" % (n, declared.get(n), layer.get(n))
             for n in nodes if declared.get(n) != layer.get(n)]
print("  T-062 layer vs model cluster         : %s" % (bad_layer or "all agree"))
if bad_layer:
    fails.append("layer disagreement")

print()
print("RESULT: %s" % ("PASS" if not fails else "FAIL -- " + "; ".join(fails)))
sys.exit(0 if not fails else 1)
