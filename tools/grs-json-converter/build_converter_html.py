# -*- coding: utf-8 -*-
"""Write the alpha-to-beta GRS JSON converter page from alpha-to-beta.mjs.

    python tools/grs-json-converter/build_converter_html.py
    python tools/grs-json-converter/build_converter_html.py --check   exit 1 if the page differs

WHAT IS READ. tools/grs-json-converter/alpha-to-beta.mjs, the pure conversion
module (CR-851 section 4.1, JDG-3306 and JDG-3307). Its `export` keywords are
taken off and the module is inlined into one classic script, so the page needs
no module loader and works from a double-clicked file.
And the generated docs/spec/_source/grs-document.schema.json: the `version` of
its last x-grsChanges row is the schemaVersionUtc that every converted file
carries. It is injected into the page here, the one place it is copied, so a
moved version makes --check fail until the page is rebuilt. While x-grsChanges
is empty the build stops with a message instead of guessing a version.

WHAT IS WRITTEN. docs/download/grs-json-alpha-to-beta-converter.html: one file,
no network, no external fonts or scripts. A person drops or picks an alpha .json;
the page converts it, lists the notes, and saves "<name>.beta.json". The
Content-Security-Policy allows only the page's own style and script, by hash.

Never edit the page by hand: it is overwritten, and --check catches a hand edit
or a module change that was not rebuilt.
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
MODULE = os.path.join(HERE, 'alpha-to-beta.mjs')
SCHEMA = os.path.join(ROOT, 'docs', 'spec', '_source', 'grs-document.schema.json')
UTC_INSTANT = re.compile(r'^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$')
PAGE = os.path.join(ROOT, 'docs', 'download', 'grs-json-alpha-to-beta-converter.html')

# Japanese UI text, written as escapes so that this generator stays ASCII.
JA = {
    # "Converts an alpha GRS JSON file into a beta one."
    'lead': u'GRS JSON \u306e \u03b1 \u7248\u306e\u30d5\u30a1\u30a4\u30eb\u3092 \u03b2 \u7248\u306b\u5909\u63db\u3057\u307e\u3059\u3002',
    # "Drop an alpha .json here, or pick it with the button. The file never leaves this PC (no network)."
    'drop': u'\u03b1 \u7248\u306e .json \u3092\u3053\u3053\u306b\u30c9\u30ed\u30c3\u30d7\u3059\u308b\u304b\u3001\u30dc\u30bf\u30f3\u3067\u9078\u3093\u3067\u304f\u3060\u3055\u3044\u3002\u30d5\u30a1\u30a4\u30eb\u306f\u3053\u306e PC \u306e\u5916\u3078\u51fa\u307e\u305b\u3093\uff08\u901a\u4fe1\u3057\u307e\u305b\u3093\uff09\u3002',
    # "Pick a file"
    'pick': u'\u30d5\u30a1\u30a4\u30eb\u3092\u9078\u3076',
    # "Save the beta file"
    'save': u'\u03b2 \u7248\u3092\u4fdd\u5b58',
    # "Converted. Save it with the button below and open it in the beta GRS."
    'done': u'\u5909\u63db\u3057\u307e\u3057\u305f\u3002\u4e0b\u306e\u300c\u03b2 \u7248\u3092\u4fdd\u5b58\u300d\u3067\u4fdd\u5b58\u3057\u3001\u03b2 \u7248\u306e GRS \u3067\u958b\u3044\u3066\u304f\u3060\u3055\u3044\u3002',
    # "Could not convert. The reason (in English):"
    'fail': u'\u5909\u63db\u3067\u304d\u307e\u305b\u3093\u3067\u3057\u305f\u3002\u7406\u7531\uff08\u82f1\u8a9e\uff09:',
    # "What the conversion changed (in English):"
    'notes': u'\u5909\u63db\u3067\u5909\u3048\u305f\u3053\u3068\uff08\u82f1\u8a9e\uff09:',
    # "Nothing was changed."
    'none': u'\u5909\u3048\u305f\u3053\u3068\u306f\u3042\u308a\u307e\u305b\u3093\u3002',
}

STYLE = """
:root {
  --bg: #f7f8fa;
  --surface: #ffffff;
  --text: #1d2330;
  --muted: #5a6475;
  --line: #d9dee7;
  --accent: #1f5fbf;
  --accent-text: #ffffff;
  --bad: #a8321e;
}
@media (prefers-color-scheme: dark) {
  :root {
    --bg: #14171c;
    --surface: #1c2027;
    --text: #e6e9ef;
    --muted: #a3acba;
    --line: #333a46;
    --accent: #6ea2f0;
    --accent-text: #0d1420;
    --bad: #f08a76;
  }
}
* { box-sizing: border-box; }
body {
  margin: 0;
  background: var(--bg);
  color: var(--text);
  font-family: system-ui, -apple-system, "Segoe UI", "Hiragino Sans", "Yu Gothic UI", "Meiryo", sans-serif;
  font-size: 16px;
  line-height: 1.7;
}
main { max-width: 760px; margin: 0 auto; padding: 24px 16px 48px; }
h1 { font-size: 24px; margin: 0 0 8px; }
p { margin: 4px 0; }
.ja { color: var(--muted); }
.zone {
  margin: 20px 0;
  padding: 28px 16px;
  border: 2px dashed var(--line);
  border-radius: 10px;
  background: var(--surface);
  text-align: center;
}
.zone.over { border-color: var(--accent); }
button, .pick {
  display: inline-block;
  font: inherit;
  font-weight: 700;
  padding: 8px 18px;
  margin-top: 10px;
  border: 0;
  border-radius: 8px;
  background: var(--accent);
  color: var(--accent-text);
  cursor: pointer;
}
input[type=file] { position: absolute; width: 1px; height: 1px; opacity: 0; }
.result { padding: 12px 16px; border: 1px solid var(--line); border-radius: 10px; background: var(--surface); }
.bad { color: var(--bad); font-weight: 700; }
ul { padding-left: 22px; margin: 6px 0; }
li { margin: 2px 0; overflow-wrap: anywhere; }
.small { font-size: 14px; color: var(--muted); }
"""

UI_SCRIPT = """
  var input = document.getElementById('file');
  var zone = document.getElementById('zone');
  var done = document.getElementById('done');
  var fail = document.getElementById('fail');
  var reason = document.getElementById('reason');
  var notesList = document.getElementById('notes');
  var noNotes = document.getElementById('no-notes');
  var save = document.getElementById('save');
  var fileLine = document.getElementById('file-name');
  var saved = null;

  function betaNameOf(name) {
    var base = name.replace(/\\.json$/i, '');
    return base + '.beta.json';
  }

  function showFailure(message) {
    saved = null;
    done.hidden = true;
    fail.hidden = false;
    reason.textContent = message;
  }

  function showResult(name, result) {
    if (!result.ok) {
      showFailure(result.message);
      return;
    }
    saved = { name: betaNameOf(name), text: JSON.stringify(result.beta, null, 2) + '\\n' };
    fail.hidden = true;
    done.hidden = false;
    fileLine.textContent = saved.name;
    while (notesList.firstChild) notesList.removeChild(notesList.firstChild);
    result.notes.forEach(function (note) {
      var item = document.createElement('li');
      item.textContent = note;
      notesList.appendChild(item);
    });
    noNotes.hidden = result.notes.length > 0;
  }

  function convertFile(file) {
    if (!file) return;
    file.text().then(function (raw) {
      var parsed;
      try {
        parsed = JSON.parse(raw.charCodeAt(0) === 0xfeff ? raw.slice(1) : raw);
      } catch (error) {
        showFailure('The file is not JSON: ' + error.message);
        return;
      }
      try {
        showResult(file.name, convertAlphaToBeta(parsed, BETA_SCHEMA_VERSION_UTC));
      } catch (error) {
        showFailure('The converter stopped on an unexpected value: ' + error.message);
      }
    }, function () {
      showFailure('The file could not be read.');
    });
  }

  input.addEventListener('change', function () {
    convertFile(input.files && input.files[0]);
    input.value = '';
  });
  zone.addEventListener('dragover', function (event) {
    event.preventDefault();
    zone.classList.add('over');
  });
  zone.addEventListener('dragleave', function () {
    zone.classList.remove('over');
  });
  zone.addEventListener('drop', function (event) {
    event.preventDefault();
    zone.classList.remove('over');
    convertFile(event.dataTransfer && event.dataTransfer.files[0]);
  });
  save.addEventListener('click', function () {
    if (saved === null) return;
    var url = URL.createObjectURL(new Blob([saved.text], { type: 'application/json' }));
    var link = document.createElement('a');
    link.href = url;
    link.download = saved.name;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  });
"""

BODY = u"""<main>
<h1>GRS JSON converter: alpha to beta</h1>
<p>This page converts a GRS JSON file of the alpha GRS (schemaVersion 2026-10-19T00:35:37Z) into the beta shape. The beta GRS does not open alpha files.</p>
<p class="ja" lang="ja">{lead}</p>
<div class="zone" id="zone">
  <p>Drop an alpha .json file here, or pick it with the button. The file stays on this PC: the page sends nothing anywhere.</p>
  <p class="ja" lang="ja">{drop}</p>
  <label class="pick" for="file">Pick a file / <span lang="ja">{pick}</span></label>
  <input type="file" id="file" accept=".json,application/json">
</div>
<div class="result" id="done" hidden>
  <p><b>Converted.</b> Save the result and open it in the beta GRS.</p>
  <p class="ja" lang="ja">{done}</p>
  <button type="button" id="save">Save the beta file / <span lang="ja">{save}</span></button>
  <p class="small">File name: <span id="file-name"></span></p>
  <p>What the conversion changed:</p>
  <p class="ja" lang="ja">{notes}</p>
  <ul id="notes"></ul>
  <p id="no-notes" hidden>Nothing was changed. / <span lang="ja">{none}</span></p>
</div>
<div class="result" id="fail" hidden>
  <p class="bad">The file could not be converted.</p>
  <p class="ja" lang="ja">{fail}</p>
  <p id="reason"></p>
</div>
<p class="small">The converted file has schemaVersionUtc {version}. The rules of the conversion: tools/grs-json-converter/MAPPING.md in the GoodRelax Scheduler repository.</p>
</main>
"""


def module_as_script(source):
    """The module body as classic-script code: `export` keywords removed."""
    body, count = re.subn(r'^export (const|function|class) ', r'\1 ', source, flags=re.M)
    if count == 0 or re.search(r'^\s*(export|import)\b', body, flags=re.M):
        raise SystemExit('alpha-to-beta.mjs must hold only top-level exports of const, function or class, and no import')
    return body


def beta_schema_version():
    """The version of the last x-grsChanges row of the generated schema; stops when there is none."""
    schema = json.load(io.open(SCHEMA, encoding='utf-8'))
    changes = schema.get('x-grsChanges') or []
    if not changes:
        raise SystemExit(
            'docs/spec/_source/grs-document.schema.json has no x-grsChanges row, so the beta schemaVersionUtc '
            'is unknown. The converted files take the version of its last row (CR-851): add the row to '
            'docs/spec/_source/grs-json-changes.json, run npm run gen:schema, then rebuild this page.')
    version = changes[-1].get('version')
    if not isinstance(version, str) or not UTC_INSTANT.match(version):
        raise SystemExit('The last x-grsChanges row of docs/spec/_source/grs-document.schema.json has no version '
                         'of the form YYYY-MM-DDTHH:MM:SSZ: %r' % (version,))
    return version


def sha256_source(text):
    return "'sha256-%s'" % base64.b64encode(hashlib.sha256(text.encode('utf-8')).digest()).decode('ascii')


def page_text():
    source = io.open(MODULE, encoding='utf-8', newline='').read().replace('\r\n', '\n')
    version = beta_schema_version()
    script = ('\n(function () {\n  "use strict";\n'
              + '  var BETA_SCHEMA_VERSION_UTC = %s;\n' % json.dumps(version)
              + module_as_script(source) + UI_SCRIPT + '})();\n')
    csp = "default-src 'none'; style-src %s; script-src %s; base-uri 'none'; form-action 'none'" % (
        sha256_source(STYLE), sha256_source(script))
    body = BODY.replace('{version}', version)
    for key, value in JA.items():
        body = body.replace('{' + key + '}', value)
    return (
        '<!doctype html>\n'
        '<!-- Generated by tools/grs-json-converter/build_converter_html.py from alpha-to-beta.mjs. Do not edit by hand. -->\n'
        '<html lang="en">\n<head>\n<meta charset="utf-8">\n'
        '<meta name="viewport" content="width=device-width, initial-scale=1">\n'
        '<meta http-equiv="Content-Security-Policy" content="%s">\n'
        '<meta name="referrer" content="no-referrer">\n'
        '<title>GRS JSON converter: alpha to beta</title>\n'
        '<style>%s</style>\n</head>\n<body>\n%s<script>%s</script>\n</body>\n</html>\n'
    ) % (csp, STYLE, body, script)


def main(argv):
    text = page_text()
    if '--check' in argv:
        current = io.open(PAGE, encoding='utf-8', newline='').read() if os.path.exists(PAGE) else None
        if current != text:
            print('docs/download/grs-json-alpha-to-beta-converter.html is stale: run python tools/grs-json-converter/build_converter_html.py')
            return 1
        print('docs/download/grs-json-alpha-to-beta-converter.html is up to date')
        return 0
    with io.open(PAGE, 'w', encoding='utf-8', newline='\n') as out:
        out.write(text)
    print('wrote docs/download/grs-json-alpha-to-beta-converter.html')
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
