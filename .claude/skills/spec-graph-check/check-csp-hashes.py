# -*- coding: utf-8 -*-
"""Check 101 -- every inline script and style of a shipped page matches its Content-Security-Policy hash.

WHY THIS EXISTS. GT-2 #48: PR 19 changed a letter in the language table of
docs/about/index.html. The inline script's sha256 no longer matched the
'sha256-...' in the page's Content-Security-Policy, the browser refused to
run the script, and ?lang=en stayed Japanese. Nothing in the suite compared
the two; the Integrator re-hashed by hand in 07bafca85.

WHAT IT READS. Every tracked .html under docs/ and dist/ that holds a
<meta http-equiv="Content-Security-Policy">. For script-src and style-src
(falling back to default-src does not matter: these pages set both):
  * each inline <script> (no src, no type other than JavaScript) and each
    <style> is hashed (sha256 of the exact text between the tags, UTF-8,
    base64) and must appear in the directive; if not, RED names the page,
    the element, its line and the hash the page should carry;
  * each 'sha256-...' in the directive must match some inline element of
    that kind; a hash nothing matches is RED (a leftover of an edit);
  * a directive holding 'unsafe-inline' is not hash-checked for that kind.
A page whose directive is absent while it has inline elements of that kind
is RED (default-src 'none' blocks them).

WHAT IT DOES NOT SEE. Inline event-handler attributes and style="" attributes
(CSP blocks them without a hash; the pages hold none today), non-script data
blocks (type="application/json" etc. are skipped on purpose), and a policy
sent as an HTTP header rather than a meta tag (GitHub Pages sends none).

Usage:
    python check-csp-hashes.py [--self-test] [--fix]
`--fix` rewrites the stale hashes in the meta tag of each page so that the
set equals the page's inline elements (use after editing a page's script or
style; the page's own hash order is kept, new ones are appended).
Exit 0 green, 1 red.
"""
import base64
import hashlib
import os
import re
import subprocess
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, '..', '..', '..'))
META = re.compile(r'<meta\s+http-equiv="Content-Security-Policy"\s+content="([^"]*)"', re.I)
ELEMENT = re.compile(r'<(script|style)((?:\s[^>]*)?)>(.*?)</\1\s*>', re.S | re.I)
JS_TYPES = ('', 'text/javascript', 'application/javascript', 'module')


def digest(text):
    raw = hashlib.sha256(text.encode('utf-8')).digest()
    return 'sha256-' + base64.b64encode(raw).decode('ascii')


def attribute(attrs, name):
    m = re.search(r'\b%s\s*=\s*"([^"]*)"' % name, attrs, re.I)
    return m.group(1) if m else None


def inline_elements(html):
    """[(kind, line, hash)] for the inline scripts and styles, in page order."""
    found = []
    for m in ELEMENT.finditer(html):
        kind, attrs, body = m.group(1).lower(), m.group(2), m.group(3)
        if kind == 'script':
            if attribute(attrs, 'src') is not None:
                continue
            if (attribute(attrs, 'type') or '').strip().lower() not in JS_TYPES:
                continue
        found.append((kind, html.count('\n', 0, m.start()) + 1, digest(body)))
    return found


def directive(policy, name):
    for part in policy.split(';'):
        words = part.split()
        if words and words[0].lower() == name:
            return words[1:]
    return None


def problems(path, html):
    """Red lines for one page; [] when the page agrees with its policy."""
    meta = META.search(html)
    if not meta:
        return []
    policy = meta.group(1)
    out = []
    elements = inline_elements(html)
    for kind in ('script', 'style'):
        words = directive(policy, kind + '-src')
        mine = [(ln, h) for k, ln, h in elements if k == kind]
        if words is not None and "'unsafe-inline'" in words:
            continue
        held = [w[1:-1] for w in (words or []) if w.startswith("'sha256-")]
        for ln, h in mine:
            if h not in held:
                out.append('%s: the inline <%s> at line %d hashes to %s, which %s-src does not hold '
                           '(the page must carry that hash)' % (path, kind, ln, h, kind))
        for h in held:
            if h not in [x[1] for x in mine]:
                out.append('%s: %s-src holds %s, which no inline <%s> hashes to '
                           '(a leftover: the element changed or went)' % (path, kind, h, kind))
    return out


def fixed(html):
    """The page with its policy's sha256 sets made equal to its inline elements."""
    meta = META.search(html)
    if not meta:
        return html
    parts = meta.group(1).split(';')
    elements = inline_elements(html)
    for i, part in enumerate(parts):
        words = part.split()
        if not words or words[0].lower() not in ('script-src', 'style-src'):
            continue
        kind = words[0].lower()[:-4]
        if "'unsafe-inline'" in words:
            continue
        want = [h for k, _, h in elements if k == kind]
        others = [w for w in words[1:] if not w.startswith("'sha256-")]
        kept = [w for w in words[1:] if w.startswith("'sha256-") and w[1:-1] in want]
        new = [("'%s'" % h) for h in want if ("'%s'" % h) not in kept]
        parts[i] = ' ' + ' '.join([words[0]] + kept + new + others)
    start, end = meta.span(1)
    rebuilt = ';'.join(parts)
    rebuilt = rebuilt.strip() if not meta.group(1).startswith(' ') else rebuilt
    return html[:start] + rebuilt + html[end:]


def pages():
    out = subprocess.run(['git', 'ls-files', 'docs', 'dist'], cwd=ROOT, capture_output=True,
                         text=True, encoding='utf-8', check=True).stdout.split('\n')
    return [p for p in out if p.endswith('.html') and not p.startswith('docs/spec/output/')]


def self_test():
    script = 'var a = 1;'
    good = ('<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; '
            "script-src '%s'\">\n<script>%s</script>" % (digest(script), script))
    bad = good.replace(script + '</script>', 'var a = 2;</script>')
    unused = good + '<script type="application/json">{}</script>'
    ok = (problems('good', good) == [] and problems('unused', unused) == []
          and len(problems('bad', bad)) == 2 and digest(script) not in fixed(bad)
          and problems('fixed', fixed(bad)) == [])
    print('check 101 self-test: %s' % ('green' if ok else 'RED'))
    return 0 if ok else 1


def main():
    if '--self-test' in sys.argv:
        return self_test()
    fix = '--fix' in sys.argv
    red = []
    checked = 0
    for rel in pages():
        full = os.path.join(ROOT, rel)
        with open(full, encoding='utf-8', newline='') as f:
            html = f.read()
        if not META.search(html):
            continue
        checked += 1
        found = problems(rel, html)
        if found and fix:
            with open(full, 'w', encoding='utf-8', newline='') as f:
                f.write(fixed(html))
            print('fixed ' + rel)
            continue
        red += found
    for line in red:
        print('   RED ' + line)
    print('check 101: %d page(s) with a Content-Security-Policy, %d problem(s)' % (checked, len(red)))
    return 1 if red else 0


if __name__ == '__main__':
    sys.exit(main())
