# -*- coding: utf-8 -*-
"""Check 108 -- the pronouns of the outward texts do not grow.

WHY THIS EXISTS. Rule 07 applies the R1b rule "write the name of the thing,
not a pronoun" to every text that goes out (the GRS section "the pronoun rule
for outward texts", BGQA39, 2026-12-08). A pronoun violation still slipped out
afterwards, and the owner ruled (JDG-4586, 2026-12-09): count the pronouns of
the outward texts, hold today's count as the baseline, and turn red when the
count grows.

WHAT IS READ (the outward texts of that section of rule 07):
  - docs/spec/_source/display-words.json and agent-api-members.json: every
    string held under a key "en" or "ja" ($comment, names and notes are not
    outward text);
  - the published schema docs/spec/_source/grs-document.schema.json: every
    string held under "title" or "description";
  - src/framework/mcp-relay-server/*.ts: the string literals, comments cut;
  - README.md, README-ja.md and docs/release-notes/*.md: the text outside the
    code fences;
  - docs/download/index.html and docs/about/index.html: the text outside the
    tags, and the string literals of the inline scripts (the English words of
    a page live there);
  - tools/grs-json-converter/spec/grs-json-converter-spec-ja.md: the word
    cells of table 4 (the page words), the ID column cut.

WHAT IS COUNTED (web addresses cut first). English: it, its, itself, this, these, they, them, their,
those, as whole words in any case, after the fixed phrases rule 07 allows
("as it was saved", "as it is", "as it was") are cut. Japanese: kore, sore,
are, koko, soko and sono in hiragana, after the fixed phrases rule 07 allows
(sono mama, sono ba, sono ta, kore ijou, sore yori ato) and the kana runs that
are no pronoun (sorezore "each", areba "if there is", de are) are cut. The
Japanese words are written as code points so this file stays ASCII.

WHAT IS RED. A file whose count is above its line in
outward-pronouns-baseline.txt (a file without a line has baseline 0, so a new
release note starts at 0). A count BELOW the baseline is printed, not red.

REBUILD THE BASELINE.
    python .claude/skills/spec-graph-check/check-outward-pronouns.py --update
lowers the lines to today's counts and refuses while any file is above its
line; --update --first writes the lines from nothing (only for a new check or
after the owner rules a new count). --count prints each file and each word.

WHAT IT DOES NOT SEE. "that" as a demonstrative (the relative pronoun and the
conjunction share the spelling, so "that" is not counted); "this" or "sono"
whose target stands in the same sentence (rule 07 keeps those at Medium, and a
person reads them); outward words written anywhere else.

    python .claude/skills/spec-graph-check/check-outward-pronouns.py [--self-test | --update [--first] | --count]
"""
import io
import json
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(HERE)))
BASELINE = os.path.join(HERE, 'outward-pronouns-baseline.txt')

ENGLISH = re.compile(r"(?<![A-Za-z])(it|its|itself|this|these|they|them|their|those)(?![A-Za-z])", re.IGNORECASE)
ENGLISH_ALLOWED = re.compile(r'(?<![A-Za-z])as it (?:was saved|is|was)(?![A-Za-z])', re.IGNORECASE)
KORE, SORE, ARE, KOKO, SOKO, SONO = (u'\u3053\u308c', u'\u305d\u308c', u'\u3042\u308c',
                                     u'\u3053\u3053', u'\u305d\u3053', u'\u305d\u306e')
JAPANESE = re.compile(u'|'.join((KORE, SORE, ARE, KOKO, SOKO, SONO)))
JAPANESE_ALLOWED = (
    SONO + u'\u307e\u307e',            # sono mama
    SONO + u'\u5834',                  # sono ba
    SONO + u'\u4ed6',                  # sono ta
    KORE + u'\u4ee5\u4e0a',            # kore ijou
    SORE + u'\u3088\u308a\u5f8c',      # sore yori ato
    SORE + u'\u305e\u308c',            # sorezore (each; no pronoun)
    ARE + u'\u3070',                   # areba (if there is; no pronoun)
    u'\u3067' + ARE,                   # de are (no pronoun)
)
TEXT_KEYS = ('en', 'ja')
SCHEMA_KEYS = ('title', 'description')
TABLE_4 = u'**\u8868 4 \u2014\u2014'  # the bold caption that opens table 4


URL = re.compile(r'https?://[^\s)>"\'`]+')


def count_text(text):
    """{word: count} of the pronouns in one outward text. A web address is cut
    first: a file name in a link (CR-848-...-derives-its-...) is no prose."""
    found = {}
    text = URL.sub(' ', text)
    for m in ENGLISH.finditer(ENGLISH_ALLOWED.sub(' ', text)):
        word = m.group(1).lower()
        found[word] = found.get(word, 0) + 1
    for phrase in JAPANESE_ALLOWED:
        text = text.replace(phrase, ' ')
    for m in JAPANESE.finditer(text):
        found[m.group(0)] = found.get(m.group(0), 0) + 1
    return found


def strings_under(node, keys, key=None):
    """Every string of a JSON value held under one of keys ($comment cut)."""
    if isinstance(node, dict):
        for k, v in node.items():
            if not k.startswith('$'):
                for s in strings_under(v, keys, k):
                    yield s
    elif isinstance(node, list):
        for v in node:
            for s in strings_under(v, keys, key):
                yield s
    elif isinstance(node, str) and key in keys:
        yield node


STRING_LITERAL = re.compile(r"'(?:\\.|[^'\\\n])*'|\"(?:\\.|[^\"\\\n])*\"|`(?:\\.|[^`\\])*`")


def script_strings(code):
    """The string literals of TypeScript or JavaScript, comments cut first.
    A comment opener inside a literal is kept: literals are matched first."""
    out, at = [], 0
    pattern = re.compile(r"//[^\n]*|/\*.*?\*/|" + STRING_LITERAL.pattern, re.DOTALL)
    for m in pattern.finditer(code):
        token = m.group(0)
        if not token.startswith('/'):
            out.append(token[1:-1])
    return out


def markdown_prose(text):
    """The text of a Markdown file outside its code fences."""
    return re.sub(r'(?ms)^```.*?^```[^\n]*$', ' ', text)


def html_texts(text):
    """The text outside the tags of an HTML page, and the string literals of
    its inline scripts; the style blocks are cut."""
    scripts = re.findall(r'(?is)<script[^>]*>(.*?)</script>', text)
    rest = re.sub(r'(?is)<(script|style)[^>]*>.*?</\1>', ' ', text)
    rest = re.sub(r'(?s)<!--.*?-->', ' ', rest)
    rest = re.sub(r'(?s)<[^>]+>', ' ', rest)
    return [rest] + [s for code in scripts for s in script_strings(code)]


def table_4_cells(text):
    """The word cells of table 4 of the converter spec (the ID column cut)."""
    start = text.find(TABLE_4)
    if start < 0:
        return []
    cells = []
    for line in text[start:].splitlines()[1:]:
        if line.startswith('|'):
            cells.extend(c.strip() for c in line.strip().strip('|').split('|')[1:])
        elif cells:
            break
    return cells


def sources(root=None):
    """[(path, [outward texts])] of every outward text file in scope."""
    root = root or ROOT

    def read(path):
        with io.open(os.path.join(root, path), encoding='utf-8') as f:
            return f.read()

    def listed(folder, suffix):
        full = os.path.join(root, folder)
        if not os.path.isdir(full):
            return []
        return sorted('%s/%s' % (folder, n) for n in os.listdir(full) if n.endswith(suffix))

    out = []
    for path in ('docs/spec/_source/display-words.json', 'docs/spec/_source/agent-api-members.json'):
        out.append((path, list(strings_under(json.loads(read(path)), TEXT_KEYS))))
    path = 'docs/spec/_source/grs-document.schema.json'
    out.append((path, list(strings_under(json.loads(read(path)), SCHEMA_KEYS))))
    for path in listed('src/framework/mcp-relay-server', '.ts'):
        out.append((path, script_strings(read(path))))
    for path in ['README.md', 'README-ja.md'] + listed('docs/release-notes', '.md'):
        out.append((path, [markdown_prose(read(path))]))
    for path in ('docs/download/index.html', 'docs/about/index.html'):
        out.append((path, html_texts(read(path))))
    path = 'tools/grs-json-converter/spec/grs-json-converter-spec-ja.md'
    out.append((path, table_4_cells(read(path))))
    return out


def counts(root=None):
    """({path: count}, {path: {word: count}}) of the files in scope."""
    totals, words = {}, {}
    for path, texts in sources(root):
        per = {}
        for text in texts:
            for word, n in count_text(text).items():
                per[word] = per.get(word, 0) + n
        totals[path] = sum(per.values())
        words[path] = per
    return totals, words


def read_baseline(path=BASELINE):
    base = {}
    if os.path.exists(path):
        for line in io.open(path, encoding='utf-8'):
            if line.strip() and not line.startswith('#'):
                name, n = line.rstrip('\n').split('\t')
                base[name] = int(n)
    return base


def write_baseline(found, path=BASELINE):
    with io.open(path, 'w', encoding='utf-8', newline='\n') as f:
        f.write(u'# check 108: pronouns of the outward texts per file (path TAB count; JDG-4586). '
                u'Lower only; rebuild with --update (see the script).\n')
        for name in sorted(found):
            f.write(u'%s\t%d\n' % (name, found[name]))


def judge(found, base):
    """(red, lower): red is [(path, count, baseline)] above the line, lower the ones below it."""
    red = [(p, n, base.get(p, 0)) for p, n in sorted(found.items()) if n > base.get(p, 0)]
    lower = [(p, found.get(p, 0), n) for p, n in sorted(base.items()) if found.get(p, 0) < n]
    return red, lower


def self_test():
    bad = []
    english = count_text('Save it as it is. Keep this file, as it was saved; its rows and THEY. Edit them. '
                         'Iterate Itself? those, there, other, item, thisWeek, that')
    if english != {'it': 1, 'this': 1, 'its': 1, 'they': 1, 'them': 1, 'itself': 1, 'those': 1}:
        bad.append('English words: %r' % english)
    japanese = count_text(KORE + u'\u3092\u958b\u304f\u3002' + SONO + u'\u307e\u307e\u3001' + SORE
                          + u'\u305e\u308c\u3001\u3042\u308c\u3070\u3001' + SONO + u'\u5024\u3001'
                          + KOKO + u'\u3001' + SORE + u'\u3088\u308a\u5f8c')
    if japanese != {KORE: 1, SONO: 1, KOKO: 1}:
        bad.append('Japanese words: %r' % japanese)
    doc = {'$comment': ['this is a comment'], 'g': [{'specTableRowId': 'X-1', 'name': 'its',
                                                    'en': 'Open it', 'ja': KORE}]}
    if list(strings_under(doc, TEXT_KEYS)) != ['Open it', KORE]:
        bad.append('JSON walk: %r' % list(strings_under(doc, TEXT_KEYS)))
    code = "// this comment\nconst a = 'Open it' /* them */\nconst b = \"a // b\"\nconst c = `x ${y} this`\n"
    if script_strings(code) != ['Open it', 'a // b', 'x ${y} this']:
        bad.append('script strings: %r' % script_strings(code))
    page = '<p title="this">Read it</p><style>.this{}</style><script>var t = {en: "Use them"}; this.x = 1</script>'
    if sum(sum(count_text(t).values()) for t in html_texts(page)) != 2:
        bad.append('HTML texts: %r' % html_texts(page))
    if count_text(markdown_prose('Use it.\n```\nthis\n```\n[CR-1](https://x.org/CR-1-keeps-its-row.md)')) != {'it': 1}:
        bad.append('code fences are not cut')
    table = TABLE_4 + u' x**\n\n| ID | en | ja |\n|---|---|---|\n| `JCW-1` | Open it | ' + KORE + u' |\n\nthis\n'
    if table_4_cells(table) != ['en', 'ja', '---', '---', 'Open it', KORE]:
        bad.append('table 4 cells: %r' % table_4_cells(table))
    red, lower = judge({'a.md': 3, 'b.md': 1, 'new.md': 1}, {'a.md': 3, 'b.md': 2})
    if red != [('new.md', 1, 0)] or lower != [('b.md', 1, 2)]:
        bad.append('baseline judgement: %r %r' % (red, lower))
    red, _lower = judge({'a.md': 4}, {'a.md': 3})
    if red != [('a.md', 4, 3)]:
        bad.append('a planted extra pronoun is not red: %r' % red)
    for line in bad:
        print('FAIL check 108 self-test: %s' % line)
    print('self-test %s' % ('passed' if not bad else 'FAILED'))
    return 1 if bad else 0


def main(argv):
    sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8', newline='\n')
    if '--self-test' in argv:
        return self_test()
    found, words = counts()
    base = read_baseline()
    red, lower = judge(found, base)
    if '--update' in argv:
        if not base and '--first' not in argv:
            print('FAIL check 108: no baseline yet; --update --first writes the first one')
            return 1
        if base and red and '--first' not in argv:
            print('FAIL check 108: --update only lowers; %d file(s) are above their line (%s)'
                  % (len(red), ', '.join(p for p, _n, _b in red[:5])))
            return 1
        write_baseline({p: n for p, n in found.items() if n})
        print('baseline written: %d files, %d pronouns' % (sum(1 for n in found.values() if n),
                                                          sum(found.values())))
        return 0
    if '--count' in argv:
        for path in sorted(found, key=lambda p: -found[p]):
            detail = ', '.join('%s %d' % w for w in sorted(words[path].items(), key=lambda w: -w[1]))
            print('%6d  %s  (%s)' % (found[path], path, detail))
        print('%6d  total in %d files' % (sum(found.values()), len(found)))
        return 0
    for path, n, b in red:
        print('FAIL check 108: %s has %d pronouns in its outward text, baseline %d -- write the name of '
              'the thing (rule 07, the pronoun rule for outward texts; --count lists the words)' % (path, n, b))
    for path, n, b in lower:
        print('note check 108: %s is down to %d from %d; --update lowers the baseline' % (path, n, b))
    if not red:
        print('OK   check 108: no new pronouns in the outward texts (%d in %d files at or under the baseline)'
              % (sum(found.values()), sum(1 for n in found.values() if n)))
    return 1 if red else 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
