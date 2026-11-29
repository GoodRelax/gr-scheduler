# -*- coding: utf-8 -*-
"""Check 23: printed prose in a manuscript is held as a language dictionary.

Chapter 6.2 has said so since CR-175:

    ⚠️ 散文のうち刊行される欄は、言語ごとの辞書として持つこと（MUST）
       —— 後から言語を足す作業を、書き直しではなく記入にするためである。

⛔ Nothing measured it, and erd.json broke it for 213 strings and
settings.json for 62 while the rule sat in the specification looking kept.
That is the ladder the handoff wrote down: a rule in the specification but not
in a check gets skipped eventually. This is the bottom rung.

⭐ It is NOT "no Japanese outside a dictionary". Some Japanese in a manuscript
is not prose: the `type` and `nullable` columns hold a CLASSIFICATION, and
wrapping those would burn the display word 「可」 into the manuscript instead of
letting the generator print the classification per language. So the exemptions
are named below WITH THEIR COUNT -- a new bare string fails even at an exempt
path, and an exemption cannot quietly grow.

    python check-language-dictionary.py
"""
import io
import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(
    os.path.dirname(os.path.abspath(__file__)))))
SOURCE = os.path.join(ROOT, 'docs', 'spec', '_source')

# Hiragana, katakana, CJK ideographs, and the fullwidth forms.
JAPANESE = re.compile(u'[぀-ヿ一-鿿＀-￯]')

# A file says for itself whether it is a manuscript (CR-175, check 21), so
# this check does not carry a second list that could disagree with that one.
MANUSCRIPT = 'SINGLE SOURCE OF TRUTH'

# path -> (how many bare Japanese strings are expected, why it is not prose)
EXEMPT = {
    'glossary.json': {
        '/terms[]/renames[]/from': (
            61, 'a NAME, not prose: a rename of a Japanese label keeps the former '
                'label as written, and xLanguage ja says its language (NDD '
                'review standard A.2 step 2). 29 on 2026-11-25: the BGQA11 '
                'renames (JDG-3901, JDG-3903) applied by '
                'tools/apply_glossary_renames.py. 33 on 2026-11-27: BGQA11 '
                'round 2 renamed four Japanese labels again (JDG-3904..3906). '
                '45 on 2026-11-27: CR-855 recorded the former names of 11 '
                'Japanese labels the dictionary already carried (study 83) and '
                'of the IO-7 label (JDG-3353). '
                '58 on 2026-11-28: on top of the 45, BGQA9 renamed thirteen Japanese labels of '
                'panel fields and table columns (JDG-3838, JDG-3839). '
                '61 on 2026-11-29: BGQA11 questions 5 and 6 renamed three '
                'Japanese labels of report columns (JDG-4112, JDG-4113). '
                'Each later Japanese label rename raises the count by one.'),
    },
    'erd.json': {
        '/entities[]/columns[]/type': (
            145, 'a CLASSIFICATION, not prose: 「文字列（16 字以下）」 is a type '
                 'and a range, and the Japanese wording of it is a display '
                 'decision. Wrapping it would fix the wording in the '
                 'manuscript. CR-176 left it for the change that decides how '
                 'the classification is spelled.'),
        '/entities[]/columns[]/nullable': (
            160, 'the same: 9 distinct values of which 108 are 可 / 否 / '
                 '否（空可）. A classification plus a note, not prose.'
                 '⭐ 125->126 / 138->139 on 2026-09-06: '
                 'Project.outlineBase (AT-139) is one more 整数 / 否. '
                 '⭐ 126->127 / 139->140 on 2026-09-11: '
                 'documentStamp.fileSavedAt (AT-140) is one more '
                 '文字列（`ISO 8601`・UTC・秒） / 可 -- both values already '
                 'sat in the file, so the count rose and the '
                 'distinct set did not. '
                 '⭐ 127->128 / 140->141 on 2026-09-17: '
                 'TaskGroup.isKeptOpen (AT-142, CR-404) is one more '
                 'column whose type and nullable values already sat in the '
                 'file. '
                 '⭐ 128->129 / 141->142 on 2026-09-20: '
                 'Project.sourceFormat (AT-143, CR-429) is one more '
                 'column; raised with leave from the user (JDG-270). '
                 '⭐ 129->130 / 142->143 on 2026-09-22: '
                 'TaskGroup.editPermission (CR-433) is one more column whose '
                 'values already sat in the file; raised with leave from '
                 'the user (JDG-300, triage Q1), who also allowed a CR that '
                 'only adds a column to raise these by one in the same '
                 'commit. '
                 '⭐ 130->128 / 143->141 on 2026-09-24: CR-551 dropped '
                 'Task.nameAnchor (AT-98) and Task.nameAlign (AT-99); '
                 'lowered with leave from the user (JDG-404). '
                 '⭐ 128->126 / 141->139 on 2026-09-26: CR-570 folds '
                 'TaskGroup.isCollapsed, isHidden and isKeptOpen (AT-56, '
                 'AT-57, AT-142) into one treeState column (AT-153); a '
                 'lowering, written by the coordinator (JDG-520). '
                 '⭐ 126->134 / 139->147 on 2026-09-26: wave W3 of '
                 'cr-organize -- CR-558 and CR-559 add eight columns to '
                 'HighlightBox and CommentBox (AT-145..AT-152), each one '
                 'more type and nullable token of the same classification; '
                 'raised with leave from the user (JDG-745). '
                 '⭐ 134->135 / 147->148 on 2026-10-04: CR-651 adds '
                 'Project.parentTaskProgressToleranceDays (AT-156), one more '
                 '整数 / 否 whose values already sat in the file; a CR '
                 'that only adds a column raises these by one (JDG-300). '
                 '⭐ 135->139 / 148->154 on 2026-10-11: CR-710 adds '
                 'Project.scheduleDataTimeZone, WeekDay.workingTimes, '
                 'Exception.workingTimes and the WorkingTime entity '
                 '(AT-157..AT-162); raised with leave from the user '
                 '(JDG-1976). '
                 '⭐ 139->144 / 154->159 on 2026-10-16: CR-777 adds the five '
                 'CommentBox anchor columns (AT-163..AT-167); raised for now '
                 'with leave from the user (JDG-2416). '
                 '⭐ 144->145 / 159->160 on 2026-10-19: CR-809 adds '
                 'CommentBox.textSizePx (AT-168), one more 整数（px） / 可 '
                 'of the same classification as strokeWidthPx; a CR that only '
                 'adds a column raises these by one (JDG-300).'),
        '/container/boxes[]/rows[][]': (
            7, 'the TYPE TOKEN cell of a plain attribute row -- the same '
               'classification the type column holds. The comment cell of the '
               'same row IS prose and is a dictionary, which is why this count '
               'is 7 and not 12.'),
        '/container/boxes[]/entity_rows[][]': (
            12, 'the type token cell again. The comment cell of an entity row '
                'holds an entity NAME, which belongs to no language.'),
    },
    'property-items.json': {
        '/items[]/inputKinds[]': (
            45, 'a CLASSIFICATION, not prose: the seven tokens 文字 / 複数行 / '
                '日付 / 数値 / 真偽 / 選択 / 色 that table T-016 has always '
                'printed in its 入力の型 column, one per GRS JSON column. The '
                'schema of this manuscript states them as an enum, which is '
                'what makes them a closed set rather than wording -- and '
                'FR-006 (MUST) reads the token to choose the control, so a '
                'translation of it would be a second spelling nothing maps '
                'back. ⚠️ The `note` and `mspdi` cells of the same row ARE '
                'prose and are dictionaries, which is why this count is not '
                '53. ⭐ 21 -> 24 on 2026-09-02: table T-016 gained PR-18 / '
                'PR-19 / PR-20 for a TaskGroup\'s label, color and height '
                '(the user\'s ruling of that day), one token each and all '
                'three drawn from the same closed enum. The count rises '
                'because the table has three more rows, not because the '
                'exemption widened. '
                '⭐ 24 -> 25 on 2026-09-06: PR-21 carries the comment '
                'box body, drawn with the same 複数行 token PR-2 already used. '
                'One more row of the same closed enum. '
                '⭐ 25 -> 23 on 2026-09-24: CR-551 dropped PR-13 '
                '(nameAnchor / nameAlign, 数値 / 選択); lowered with leave '
                'from the user (JDG-404). '
                '⭐ 23 -> 24 on 2026-09-24: PR-22 (the highlight box '
                'frame color, DFC-800) adds one more 色 token of the same '
                'closed enum; raised with leave from the user (JDG-409, '
                '「検査 23 の除外数を 24 に上げてよい」). '
                '⭐ 24 -> 32 on 2026-09-26: wave W3 of cr-organize -- '
                'CR-558 (PR-23..PR-25) and CR-559 (PR-26..PR-28) add six '
                'rows of the same closed enum, eight tokens; raised with '
                'leave from the user (JDG-745). '
                '⭐ 32 -> 33 on 2026-09-26: wave W4b of cr-organize -- '
                'CR-563 adds PR-33, one more token of the same closed enum '
                '(JDG-745). '
                '⭐ 33 -> 42 on 2026-10-02: CR-606 adds PR-34..PR-44 (the '
                'milestone dates, predecessors / successors, outline color '
                'and width, and the Dependency rows), drawn from the same '
                'closed enum with read-only / one-input qualifiers; raised '
                'with leave from the user (JDG-1115). Lower it again once '
                'the qualifiers move to the dictionary (DFC-1676). '
                '⭐ 42 -> 44 on 2026-10-17: CR-786 adds PR-48 and PR-49 (the '
                'Bring to Front button of a comment box and of a highlight '
                'box), each with the one new token 命令 of the same closed '
                'enum (a button that writes no column); raised with leave '
                'from the user (JDG-2532). '
                '⭐ 44 -> 45 on 2026-10-19: CR-809 adds PR-50 (the '
                'comment box text size), one more 数値 token, with its column '
                '(JDG-300).'),
    },
    'spec-files.json': {
        '/documents[]/parts[]/startsAt': (
            19, 'a QUOTATION, not prose: each value is a heading line of the '
                'specification, matched byte for byte where the part is cut '
                '(plan B9, 2026-11-27); it moves only with that heading.'),
        '/documents[]/parts[]/title': (
            19, 'the StrictDoc title of a part file, written into its header '
                'by tools/spec_files.py; it follows the title of the first '
                'part, which the Markdown file holds in one language as every '
                'document of docs/spec does (plan B9, 2026-11-27).'),
        '/marker': (
            1, 'a FIXED LINE, not prose: tools/spec_files.py finds the end of '
               'a part header by this exact line, so a second language would '
               'be a second marker (plan B9, 2026-11-27).'),
    },
}


def manuscripts():
    """Every file of _source/ that declares itself the single source."""
    out = []
    for name in sorted(os.listdir(SOURCE)):
        if not name.endswith('.json'):
            continue
        with io.open(os.path.join(SOURCE, name), encoding='utf-8') as f:
            head = f.read(4000)
        if MANUSCRIPT in head:
            out.append(name)
    return out


def bare(value, path='', key=None):
    """Every Japanese-bearing string whose own key is not a language."""
    if isinstance(value, dict):
        for k, v in value.items():
            for x in bare(v, path + '/' + k, k):
                yield x
    elif isinstance(value, list):
        for v in value:
            for x in bare(v, path + '[]', key):
                yield x
    elif isinstance(value, str) and JAPANESE.search(value):
        if key not in ('ja', 'en'):
            yield path, value


def main():
    files = manuscripts()
    if not files:
        sys.stdout.write('PROBLEM  no manuscript declares itself in %s\n'
                         % SOURCE)
        return 1

    problems = []
    for name in files:
        with io.open(os.path.join(SOURCE, name), encoding='utf-8') as f:
            doc = json.load(f)
        counted = {}
        examples = {}
        for path, value in bare(doc, ''):
            counted[path] = counted.get(path, 0) + 1
            examples.setdefault(path, value)
        allowed = EXEMPT.get(name, {})
        for path in sorted(counted):
            if path not in allowed:
                problems.append(
                    '%s: %d Japanese string(s) at %s are not held per '
                    'language, e.g. %r -- Chapter 6.2 requires printed prose '
                    'to be a language dictionary. If it is NOT prose, name it '
                    'in EXEMPT of this file with its count and why.'
                    % (name, counted[path], path, examples[path][:40]))
            elif counted[path] != allowed[path][0]:
                problems.append(
                    '%s: %s is exempt for %d string(s) but holds %d. An '
                    'exemption may not grow silently -- if the new one is '
                    'prose, wrap it; if not, raise the count and say why.'
                    % (name, path, allowed[path][0], counted[path]))
        for path in sorted(allowed):
            if path not in counted:
                problems.append(
                    '%s: %s is exempt for %d string(s) but holds none. Remove '
                    'the exemption -- an exemption nobody needs is one nobody '
                    'rereads.' % (name, path, allowed[path][0]))

    if problems:
        for p in problems:
            sys.stdout.write('PROBLEM  %s\n' % p)
        return 1

    total = sum(n for f in files for n, _ in EXEMPT.get(f, {}).values())
    sys.stdout.write(
        'OK       %d manuscript(s) hold every printed sentence per language; '
        '%d string(s) are exempt as classification, each named with its count\n'
        % (len(files), total))
    return 0


if __name__ == '__main__':
    sys.exit(main())
