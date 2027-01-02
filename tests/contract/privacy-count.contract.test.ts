// File: privacy-count.contract.test: Protect the privacy counts on short lines and minified bundles.

import { spawnSync } from 'node:child_process'

import { expect, it } from 'vitest'

const PYTHON_TIMEOUT_MS = 10_000
const TEST_ACCOUNT = ['privacy', 'fixture', '731'].join('-')

const fixture = String.raw`
import os
import re
import sys
from unittest.mock import patch

sys.path.insert(0, 'tools')
import privacy_count

precheck = privacy_count.load_precheck()
account = precheck.ACCOUNT
assert account == os.environ['LOGNAME']
assert precheck.ACCOUNT_WHOLE is not None

drive = 'Q' + ':'
path = drive + '/' + 'workspace'
address = 'mailbox' + '@' + 'fixture.invalid'
secret = 'gh' + 'p_' + 'A' * 24
private_key = 'BEGIN ' + 'RSA ' + 'PRIVATE' + ' KEY'
empty_counts = {'names': 0, 'absolute paths': 0, 'e-mail': 0, 'secrets': 0}

# @purity non-pure
def counts_of(line):
    with patch.object(precheck, 'read_lines', return_value=[line]):
        counts, read = privacy_count.count(['bundle.js'], precheck)
    assert read == 1
    return counts
`

/** @purity non-pure */
function runPrivacyChecks(checks: string): void {
  const ran = spawnSync('python', ['-B', '-c', fixture + checks], {
    cwd: process.cwd(),
    encoding: 'utf8',
    timeout: PYTHON_TIMEOUT_MS,
    env: { ...process.env, LOGNAME: TEST_ACCOUNT, PYTHONIOENCODING: 'utf-8', PYTHONOPTIMIZE: '0' },
  })
  expect(ran.error, 'Python failed to start or exceeded the time limit').toBeUndefined()
  expect(ran.status, `${ran.stdout}${ran.stderr}`).toBe(0)
}

it('preserves the original counts on short lines and keeps the test source clean', () => {
  runPrivacyChecks(String.raw`
previous_scheme = re.compile(r'[A-Za-z][A-Za-z0-9+.-]*://')
previous_email = re.compile(r'[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}')
previous_secret = re.compile(
    r'ghp_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}'
    r'|AKIA[0-9A-Z]{16}|xox[baprs]-[A-Za-z0-9-]{10,}'
    r'|sk-[A-Za-z0-9]{32,}|BEGIN [A-Z ]*PRIVATE KEY')

# @purity semi-pure-immutable
def previous_counts_of(line):
    bare = previous_scheme.sub('', precheck.ANONYMIZED.sub('', line))
    return {
        'names': int(precheck.ACCOUNT_WHOLE.search(line) is not None),
        'absolute paths': int(precheck.ABSOLUTE_PATH.search(bare) is not None),
        'e-mail': sum(
            1 for hit in previous_email.findall(line)
            if not any(one in hit for one in precheck.EMAIL_FINE)),
        'secrets': int(previous_secret.search(line) is not None),
    }

scheme = 'a' + '://'
home = '/' + 'home' + '/'
users = '/' + 'Users' + '/'
elided = drive + '\\' + '...'
placeholder = drive + users + '<name>/'
html_placeholder = drive + users + '&lt;name&gt;/'
at = '@'
short_lines = [
    '', 'ordinary text', '123+.-' + '://', scheme + 'host',
    path, path + ' ' + path, 'x' + path, '/' + path,
    drive + '\\' + 'workspace', home + 'folder', users + 'folder',
    elided, placeholder, html_placeholder, placeholder + path,
    scheme + home, scheme + scheme + path,
    '9' + scheme + path, '+' + scheme + path,
    '9+.-' + scheme + path, '9a1b' + '://' + path,
    'a' + elided + 'bc' + '://' + path,
    'a:' + elided + '//' + path,
    account, account + ' ' + account, ':' + account,
    account + ':', account + ': word', account + ':word',
    '_' + account, account + '-', '/' + account + '/',
    address, address + ' ' + address, at + 'host.invalid',
    'a' + at + 'b.c', 'a' + at + 'b..cd',
    'a' + at + 'b.cd1' + at + 'c.ef',
    'a' + at + 'b.cd+' + address,
    'a' + at + 'bad' + at + 'valid.invalid',
    'a' + at + 'b.cd.ef-12', 'a' + at + 'b.cd.' + address,
    'noreply' + at + 'host.invalid', 'a' + at + 'example.com',
    'a' + at + 'example.org', 'a' + at + 'example.invalid',
    'a' + at + 'localhost.invalid', 'NOREPLY' + at + 'host.invalid',
    'noreply' + at + 'b.cd1' + at + 'c.ef',
    secret, secret + ' ' + secret, 'gh' + 'p_' + 'A' * 19,
    'github_' + 'pat_' + '_' * 20, 'AK' + 'IA' + '9' * 16,
    'xo' + 'xb-' + 'a' * 10, 's' + 'k-' + 'a' * 32,
    private_key, 'BEGIN ' * 4, 'BEGIN ' * 4 + private_key,
    'BEGIN lower ' + 'PRIVATE' + ' KEY',
    'BEGIN ' + 'PRIVATE' + ' KEY' + ' extra',
    ' '.join([account, path, address, address, secret, private_key]),
]

for number, line in enumerate(short_lines, start=1):
    expected = previous_counts_of(line)
    actual = counts_of(line)
    assert actual == expected, (number, expected, actual)
    assert list(precheck.email_addresses_in(line)) == previous_email.findall(line), number

source_counts, read = privacy_count.count(['tests/contract/privacy-count.contract.test.ts'], precheck)
assert read == 1
assert source_counts == empty_counts, source_counts
`)
})

it('finds each kind at the start, middle and end of a clean multi-million-character line', () => {
  runPrivacyChecks(String.raw`
run_length = 700_000
header_count = 20_000
letters = 'a' * run_length
digits = '7' * run_length
dots = '.' * run_length
long_line = letters + digits + dots + '!' + 'BEGIN ' * header_count
assert len(long_line) >= 2_000_000
assert counts_of(long_line) == empty_counts
assert counts_of(long_line + '!' + 'a' + '://' + 'host') == empty_counts
assert counts_of('a' + '@' + long_line) == empty_counts
assert counts_of(digits + dots + letters + '!' + 'a' + '://') == empty_counts

findings = {
    'names': account,
    'absolute paths': path,
    'e-mail': address,
    'secrets': secret,
}
positions = (0, len(long_line) // 2, len(long_line))
for kind, value in findings.items():
    expected = {**empty_counts, kind: 1}
    for position in positions:
        parts = (long_line[:position], value, long_line[position:])
        line = ' '.join(part for part in parts if part)
        actual = counts_of(line)
        assert actual == expected, (kind, position, expected, actual)

assert counts_of(long_line + private_key) == {**empty_counts, 'secrets': 1}
`)
})
