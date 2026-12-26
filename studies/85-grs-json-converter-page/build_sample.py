# -*- coding: utf-8 -*-
"""Build sample.html, the one-file touchable sample of the GRS JSON Version Converter page.

    python studies/85-grs-json-converter-page/build_sample.py

WHAT IS READ.
- page-template.html (this folder): the page with four placeholders.
- tools/grs-json-converter/alpha-to-beta.mjs: the real conversion module. Its `export`
  keywords are removed and it is inlined, the same way build_converter_html.py does it,
  so the sample converts for real and works from a double-clicked file.
- docs/spec/_source/grs-document.schema.json: the version of its last x-grsChanges row is
  the beta schemaVersionUtc.
- alpha-sample.json (this folder, written by make_alpha_sample.py): embedded for the
  "Load the sample alpha file" button of the sample-only box.

WHAT IS WRITTEN. sample.html (this folder). The Content-Security-Policy allows only the
page's own style and script, by hash, and no network.
"""

import base64
import hashlib
import io
import json
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.normpath(os.path.join(HERE, '..', '..'))
TEMPLATE = os.path.join(HERE, 'page-template.html')
SAMPLE_ALPHA = os.path.join(HERE, 'alpha-sample.json')
OUT = os.path.join(HERE, 'sample.html')
MODULE = os.path.join(ROOT, 'tools', 'grs-json-converter', 'alpha-to-beta.mjs')
SCHEMA = os.path.join(ROOT, 'docs', 'spec', '_source', 'grs-document.schema.json')


def read(path):
    return io.open(path, encoding='utf-8', newline='').read().replace('\r\n', '\n')


def module_as_script(source):
    body, count = re.subn(r'^export (const|function|class) ', r'\1 ', source, flags=re.M)
    if count == 0 or re.search(r'^\s*(export|import)\b', body, flags=re.M):
        raise SystemExit('alpha-to-beta.mjs must hold only top-level exports and no import')
    return body


def beta_version():
    changes = json.loads(read(SCHEMA)).get('x-grsChanges') or []
    if not changes:
        raise SystemExit('grs-document.schema.json has no x-grsChanges row: the beta version is unknown')
    return changes[-1]['version']


def sha256_source(text):
    return "'sha256-%s'" % base64.b64encode(hashlib.sha256(text.encode('utf-8')).digest()).decode('ascii')


def only_block(page, tag):
    found = re.findall(r'<%s>(.*?)</%s>' % (tag, tag), page, flags=re.S)
    if len(found) != 1:
        raise SystemExit('page-template.html must hold exactly one <%s> block' % tag)
    return found[0]


def build():
    page = read(TEMPLATE)
    alpha_text = json.dumps(read(SAMPLE_ALPHA), ensure_ascii=True)
    page = page.replace('/*@@CONVERTER_MODULE@@*/', module_as_script(read(MODULE)))
    page = page.replace('@@BETA_VERSION@@', beta_version())
    page = page.replace('@@ALPHA_SAMPLE@@', alpha_text)
    if re.search(r'@@[A-Z_]+@@', page.replace('@@CSP@@', '')):
        raise SystemExit('a placeholder of page-template.html was left unfilled')
    csp = "default-src 'none'; style-src %s; script-src %s; base-uri 'none'; form-action 'none'" % (
        sha256_source(only_block(page, 'style')), sha256_source(only_block(page, 'script')))
    return page.replace('@@CSP@@', csp)


def main():
    with io.open(OUT, 'w', encoding='utf-8', newline='\n') as out:
        out.write(build())
    print('wrote studies/85-grs-json-converter-page/sample.html')
    return 0


if __name__ == '__main__':
    sys.exit(main())
