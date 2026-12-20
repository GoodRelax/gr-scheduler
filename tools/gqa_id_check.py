#!/usr/bin/env python3
"""Check that every owner GQA carries its ID on line 1 while it waits for the owner.

A GQA is docs/development-records/owner-qa/goodrelax-qa-b<N>-<topic>.md.
Rules (grsmd-qa skill, section "GQA ID"):
  * While an open question (a heading or a table row that starts with the
    open mark, the free notes excluded) remains, line 1 must read BGQA<N>,
    and <N> must equal the number in the file name.
  * When no open question remains, or the head says the GQA closed, line 1
    may be empty, a title, or BGQA<N>.
  * A placeholder such as BGQAxx anywhere in the file is a finding.
  * Two files must not share one number.

Usage:
  python tools/gqa_id_check.py            # GQAs that git sees as new or modified
  python tools/gqa_id_check.py --all      # every GQA in owner-qa/ and owner-qa/closed/
  python tools/gqa_id_check.py <file>...  # only these files
  python tools/gqa_id_check.py --self-test  # break a sample GQA and see it caught
Exit status 0 when there are no findings, 1 otherwise.
"""

from __future__ import annotations

import re
import subprocess
import sys
from pathlib import Path

QA_DIR = Path("docs/development-records/owner-qa")
CLOSED_DIR = QA_DIR / "closed"  # GQAs that reached a conclusion (BGQA56 question 2)
NAME_RE = re.compile(r"^goodrelax-qa-b(\d+)-[a-z0-9-]+\.md$")
OPEN_MARK = "❓"  # the open-question mark
CHANGE_MARK = "\U0001F504"  # the change mark written by mark_changes.py
FREE_NOTES_WORDS = ("自由", "Free notes")  # the Japanese word for "free", and English
CLOSED_WORDS = ("\u9589\u3058\u305f", "(closed)")  # the Japanese word for "closed", and English
PLACEHOLDER_RE = re.compile(r"BGQA(?:x+|X+|\?+|<[^>]*>|N)\b")


def strip_decoration(line: str) -> str:
    """Drop the change mark and italics so the open mark is found at the start."""
    return line.replace(CHANGE_MARK, "").replace("*", "").strip()


def open_questions(lines: list[str]) -> int:
    """Count open headings and open table rows, the free notes excluded."""
    count = 0
    in_fence = False
    for raw in lines:
        if raw.lstrip().startswith("```"):
            in_fence = not in_fence
            continue
        if in_fence:
            continue
        text = strip_decoration(raw)
        heading = re.match(r"^#{2,6}\s+(.*)$", text)
        if heading:
            body = heading.group(1).strip()
            if body.startswith(OPEN_MARK) and not any(w in body for w in FREE_NOTES_WORDS):
                count += 1
            continue
        if text.startswith("|"):
            first_cell = text.strip("|").split("|", 1)[0].strip()
            if first_cell.startswith(OPEN_MARK):
                count += 1
    return count


def check_file(path: Path) -> list[str]:
    findings: list[str] = []
    match = NAME_RE.match(path.name)
    if not match:
        return []  # an older GQA without a number is out of scope
    number = int(match.group(1))
    expected = f"BGQA{number}"
    text = path.read_text(encoding="utf-8").replace("\r\n", "\n")
    lines = text.split("\n")
    first = strip_decoration(lines[0]) if lines else ""
    closed = any(w in "\n".join(lines[:4]) for w in CLOSED_WORDS)
    opened = 0 if closed else open_questions(lines)
    id_match = re.match(r"BGQA(\d+)", first)
    if first.startswith("BGQA") and not (id_match and int(id_match.group(1)) == number):
        findings.append(f"{path}:1: line 1 reads '{first}', expected '{expected}'")
    elif opened and first != expected:
        findings.append(
            f"{path}:1: {opened} open question(s) remain, so line 1 must read '{expected}'"
        )
    for index, line in enumerate(lines, start=1):
        if PLACEHOLDER_RE.search(line):
            findings.append(f"{path}:{index}: placeholder GQA ID left in the text")
    return findings


def changed_files() -> list[Path]:
    """GQAs that git sees as new or modified: the ones about to reach the owner."""
    out = subprocess.run(
        ["git", "status", "--porcelain", "--untracked-files=all", "--", str(QA_DIR)],
        capture_output=True, text=True, encoding="utf-8", check=True,
    ).stdout
    paths = []
    for row in out.splitlines():
        name = row[3:].strip().strip('"')
        if Path(name).parent.as_posix() in (QA_DIR.as_posix(), CLOSED_DIR.as_posix()):
            paths.append(Path(name))
    return sorted(paths)


def self_test() -> int:
    """Write sample GQAs to a temp folder; the broken ones must be found, the good ones not."""
    import tempfile

    open_row = "| " + OPEN_MARK + " 1 | question |"
    cases = [
        ("goodrelax-qa-b9-ok.md", "BGQA9\n\n" + open_row + "\n", 0),
        ("goodrelax-qa-b9-no-id.md", "# title\n\n" + open_row + "\n", 1),
        ("goodrelax-qa-b9-wrong-id.md", "BGQA8\n\n" + open_row + "\n", 1),
        ("goodrelax-qa-b9-heading.md", "\n## " + OPEN_MARK + " Q1\n", 1),
        ("goodrelax-qa-b9-free-notes.md", "# title\n\n## " + OPEN_MARK + " Free notes\n", 0),
        ("goodrelax-qa-b9-answered.md", "# title\n\n| Q | answered |\n", 0),
        ("goodrelax-qa-b9-closed-tag.md", "BGQA9\uff08\u9589\u3058\u305f\uff09\n\n| Q | answered |\n", 0),
        ("goodrelax-qa-b9-placeholder.md", "BGQA9\n\nsee BGQAxx\n", 1),
    ]
    bad = 0
    with tempfile.TemporaryDirectory() as folder:
        for name, body, want in cases:
            path = Path(folder) / name
            path.write_text(body, encoding="utf-8")
            got = len(check_file(path))
            if (got > 0) != (want > 0):
                print(f"self-test FAIL {name}: {got} finding(s), expected {want}")
                bad += 1
    print(f"gqa_id_check self-test: {len(cases)} case(s), {bad} failure(s)")
    return 1 if bad else 0


def main(argv: list[str]) -> int:
    if argv == ["--self-test"]:
        return self_test()
    if argv == ["--all"]:
        paths = sorted(QA_DIR.glob("goodrelax-qa-*.md")) + sorted(CLOSED_DIR.glob("goodrelax-qa-*.md"))
    elif argv:
        paths = [Path(a) for a in argv]
    else:
        paths = [p for p in changed_files() if p.name.startswith("goodrelax-qa-")]
    findings: list[str] = []
    seen: dict[int, Path] = {}
    for path in paths:
        findings.extend(check_file(path))
        match = NAME_RE.match(path.name)
        if match:
            number = int(match.group(1))
            if number in seen:
                findings.append(f"{path}: number {number} is also used by {seen[number].name}")
            seen[number] = path
    for finding in findings:
        print(finding)
    print(f"gqa_id_check: {len(paths)} file(s), {len(findings)} finding(s)")
    return 1 if findings else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
