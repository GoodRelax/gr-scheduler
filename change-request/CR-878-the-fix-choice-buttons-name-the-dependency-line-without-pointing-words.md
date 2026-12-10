# CR-878 —— 修正の候補のボタンの名と ∧ のヒントの英語から「この・その・This・it」を外す

> 状態: ⭐ **当てた（仕様の表と原稿、原稿から刷る辞書、語を逐語で引く試験）** —— 2026-12-09、Projects の Designer のスレッド「修正候補のボタンの名を変える」（枝 `claude/project-thread-q0jtki`）。
> 起点: develop `bed63907`。
> 当てる裁定: BGQA39 の問 4 の答え **a**（`JDG-4591` の ①、持ち主 2026-12-08）。基にする裁定: 規則 07 の「外に出る文にも当てる指示代名詞の決まり（GRS）」（持ち主 2026-12-08）、`JDG-1950`（表 T-373 の択の語を決めた裁定）。
> `JDG-4591` の ②（`IC-59` の ∧ のヒントの英語）も当てた —— 統合役が `JDG-4219` の行を「覆された（一部。`JDG-4591`）」に書き直した後（develop `bed63907`）、持ち主が 2026-12-10 の決めのカードで本 PR に入れることを選んだ。
> 新しい ID: 無い。表・行・要求・図の数は変わらない。

---

## 0. ⛔ 立ちどまって答える 3 つ

### ① この変更は `CH-` / `GL-` のどれを前へ進めるか

`GL-006`（誤操作から戻れる）。遅延診断の修正案の表の択のボタンは、1 つだけ押されて「元に戻す」の 1 段になる。ボタンの名が「この依存線」「その依存線」「その実績の日」と前の文を指す語で始まると、名だけを読む人と AI は、指す先の依存線や日を名から読めない。持ち主は BGQA39 の問 4 で、ボタンの名から指す語を外す直し案を選んだ（`JDG-4591` の ①）。同じ問 4 で、帯の ∧「親へしまう」（`IC-59`）のヒントの英語の this・it・its も、名詞で指す文に替えた（`JDG-4591` の ②）。1 文だけ出るヒントは前の文を持たないので、it の指す先を名から読めない。

### ② レビュー観点のどの条項を当て、何が出たか

`docs/development-rules/07-review-standards.md` の「外に出る文にも当てる指示代名詞の決まり（GRS）」と R1b の文の決まり、同じ規則の NDD の「改名」、用語集（`docs/spec/_assets/tbl-glossary.md`）、`docs/development-rules/user-wording.md`。

- 出たこと（指示代名詞の決まり）: 替える前の 3 つの名は「この」「その」「This」で依存線と日を指していた。替えた後の名は「依存線」「実績の日」と名詞だけで指す。英語の名 3 つのうち `Keep This Dependency Line` だけが `This` を持ち、`Keep the Dependency Line` に替えた。`Delete the Dependency Line` と `Move the Status Date to the Actual Date` は指す語を持たないので、英語は替えない（BGQA39 の第 2 版の問 4 の表の「英は今のまま」）。
- 出たこと（用語集）: 「依存線」／`Dependency Line` は用語集の `U-16` の名である。「基準日」／`Status Date` と「実績」は今の名のまま使う。新しい語は無い。表 T-006b の単独で使ってはならない日本語（`A-9` 基準線ほか）に当たる語は無い。
- 出たこと（名の衝突）: 辞書（`docs/spec/_source/display-words.json`）を新しい 3 つの日本語と `Keep the Dependency Line` で引いた。替える前の辞書に同じ文字の項は無かった（`grep -n '"ja": "依存線を\(消す\|残す\)"\|"ja": "基準日を実績の日へ進める"\|"en": "Keep the Dependency Line"' docs/spec/_source/display-words.json` が 0 行）。`deleteLinkBetween`（「{predecessor} → {successor} を消す」）とは先行と後続の名の有無で分かれる。
- 出たこと（user-wording）: `user-wording.json` の行（UW-）に依存線と基準日の行は無い。正は用語集と辞書である。
- 出たこと（改名の手順）: 規則 02 の 2.6 の 3 は「画面の語の改名は、原稿 display-words.json の値の変更だけである」と言う。辞書の鍵（`keepThisLink`・`deleteLink`・`moveStatusDateToActual`）と `GRS JSON`・`Agent API`・MCP の名は変わらない。

### ③ 持ち主に**問わずに決めた**こと（**覆してよい**）

1. ⭐ **表 T-373 の `FA-2`（機械の直し）の「直し（修正後）」も「依存線を消す」にした。** `FA-2` はボタンを持たないが、同じ表の `FA-15`・`FA-16` の択と同じ動作である。1 つの動作を 1 つの語で書き、表の中で語を分けない。どの依存線かは観点の欄（`VC-2`）が言う。
2. ⭐ **`FA-20` の表の文「基準日を、その実績の日へ進める」は、読点も外してボタンの名と同じ文字にした。**
3. ⭐ **辞書の鍵 `keepThisLink` は替えなかった。** 鍵はコードの識別子で、画面に出ない。規則 07 の「当てないもの」はコードを外す。鍵を替えるとコードと生成器（`tools/generate_display_words.py`）も替わるので、要るなら命名の別の仕事にする。
4. ⭐ **用語集の改名の履歴（`renames[]`）は書かなかった。** 3 つの名は用語集の語ではなく、辞書の択の語である（規則 02 の 2.6 の 3）。
5. ⭐ **原稿から刷る辞書（`src/adapter/screen-renderer/display-words.json`）と、旧の語を逐語で引く試験 1 本を同じ PR で直した。** 規則 02 の 1 節の 6 は、原稿を触ったら同じコミットで `npm run gen` を打つことを求める。刷り直した辞書は旧の語を引く試験を赤にするので、試験の期待値も新しい語にした（弱めない。`CR-872` の 5 節と同じ形）。手で書くコードの変更は無い。`dist/` の組み直しは統合役が受け持つ。
6. ⭐ **表 T-373 のほかの行の「その」（`FA-3` の「その先行から来る線」、`FA-4` の「その日にそろえる」ほか）は替えなかった。** ボタンの名ではなく仕様の本文であり、本 CR の持ち場（ボタンの名 3 つ）の外である。

---

## 1. 対応

| # | 直すこと | 置き場 |
| --- | --- | --- |
| 1 | 表 T-373 の `FA-2`・`FA-15`・`FA-16` の「その依存線を消す」を「依存線を消す」に、`FA-20` の「基準日を、その実績の日へ進める」を「基準日を実績の日へ進める」にする | `docs/spec/spec-ch4-07.md` |
| 2 | 辞書の `delayFixes` の 3 項の語を替える（下の表） | `docs/spec/_source/display-words.json` |
| 3 | 原稿から辞書と試験の一覧を刷り直す（`npm run gen` の各段。`gen:components` と `gen:relations` は draw.io が無いので走らない —— どちらも語を持たない） | `src/adapter/screen-renderer/display-words.json`・`docs/development-records/test-inventory.md` |
| 4 | 旧の語を逐語で引く試験の期待値を新しい語にする | `tests/contract/cr-731-jdg-1929-jdg-1950-s-573-the-words-and-the-color.contract.test.ts` |
| 5 | `IC-59` のヒントの英語を `JDG-4591` の ② の文にする（日本語は `JDG-4219` のまま） | `docs/spec/_source/display-words.json` |
| 6 | 用語集の `collapseIcon`（`IC-59`）の英語の定義を同じ文にする | `docs/spec/_source/glossary.json`（刷り物 `studies/82-anms-ndd-apply-plan/glossary-review/glossary-terms.tsv`） |
| 7 | `IC-59` の英語が裁定の行にあることを見る試験の見る先を、`JDG-4219` から `JDG-4591` に替える | `tests/contract/cr-851-zoom-depth-and-agent-messages.contract.test.ts` |
| 8 | 変更履歴に 1 行 | `docs/development-records/changelog.md` |

### 1.1 改名の表

| 辞書の鍵 | 使う行 | from（日 / 英） | to（日 / 英） | reason | basis |
| --- | --- | --- | --- | --- | --- |
| `keepThisLink` | `FA-3` | この依存線を残す / Keep This Dependency Line | 依存線を残す / Keep the Dependency Line | 指す語を外し、名詞で指す | `JDG-4591`（BGQA39 の問 4） |
| `deleteLink` | `FA-15`・`FA-16` | その依存線を消す / Delete the Dependency Line | 依存線を消す / Delete the Dependency Line | 同じ | 同じ |
| `moveStatusDateToActual` | `FA-20` | 基準日をその実績の日へ進める / Move the Status Date to the Actual Date | 基準日を実績の日へ進める / Move the Status Date to the Actual Date | 同じ | 同じ |

version: 本 CR を取り込む版（統合役が上げる）。

`IC-59` は名ではなくヒントの文なので、改名の表に入れない。替える前と後:

- 前: Retract this task group, with everything under it, into its parent task group. To show it again, press [∨] on the parent task group.
- 後: Retract the task group, with everything under the task group, into the parent task group. To show the task group again, press [∨] on the parent task group.

### 1.2 古い名の出現（改名の前に数えた）

測った命令: `git grep -c -e "この依存線を残す" -e "Keep This Dependency Line" -e "その依存線を消す" -e "基準日をその実績の日へ進める" -e "基準日を、その実績の日へ進める" bed63907 -- .`

| ファイル | 数 | 扱い |
| --- | --: | --- |
| `docs/spec/spec-ch4-07.md` | 4 | 替えた |
| `docs/spec/_source/display-words.json` | 4 | 替えた（3 項。`Keep This Dependency Line` は日と英の 2 つに数える） |
| `src/adapter/screen-renderer/display-words.json` | 4 | 刷り直して替わった |
| `tests/contract/cr-731-jdg-1929-jdg-1950-s-573-the-words-and-the-color.contract.test.ts` | 4 | 替えた |
| `dist/index.html` | 1 | 残した —— 統合役が組み直す |
| `change-request/CR-731-…`・`CR-752-…`・`CR-759-…` | 9 | 残した —— 着地した変更要求は書き換えない（規則 02 の 1 節） |
| `docs/development-records/defects.md`・`rulings.md` | 4 | 残した —— 台帳と持ち主の逐語は履歴 |
| `docs/review/user-checklist-2026-10-15.md` | 1 | 残した —— レビューの記録は履歴 |
| `studies/62-…`・`studies/76-…`（3 本） | 5 | 残した —— 調べの記録は履歴 |

## 2. 影響（`impact.py` と `induced.py` で測った）

```
impact.py FA-2 FA-3 FA-15 FA-16 FA-20     FA-15 を FR-155 が 1 か所で指す。FA-2・FA-3・FA-16・FA-20 を指す要求は無い（表の中の行として FR-155 が束ねる）
induced.py FA-2 FA-3 FA-15 FA-16 FA-20 T-373 FR-155
                                         種 7 / 7、閉路 1 つ（大きさ 2: FA-15 FR-155）。値の行と規則を持つ要求の作法の閉路で、本 CR は FR-155 を触らない
裁かれた行                                rulings.md を旧の語で引いた（2 行: JDG-1950 の持ち主の逐語と JDG-4591）。JDG-1950 の択の語のうち 3 つを JDG-4591 が覆し、ほかの語は残る
外部契約                                 GRS JSON のキーと値・Agent API の名・MCP の道具名・辞書の鍵は変わらない
数の予測                                 tables / figures / rows / uids とも変わらない
```

## 3. 消すもの（旧 → 新）

文は消さない。語だけを替える（1.1 の表）。

## 4. 数（予測 → 実測）

測り方: `bash .claude/skills/spec-graph-check/check.sh` の 1 節の数を、当てる前（`bed63907`）と後で比べた。

| 数 | 予測 | 当てる前 | 当てた後 | 当たり |
| --- | --- | --- | --- | --- |
| tables | 変わらない | 400 | 400 | 当たり |
| figures | 変わらない | 30 | 30 | 当たり |
| rows | 変わらない | 3605 | 3605 | 当たり |
| uids | 変わらない | 232 | 232 | 当たり |
| `check.sh` の赤 | 変わらない | 58 | 58 85 | 外れ —— 85 は辞書（`grsApp` ほかの入力）が変わったのに版の印が動かないため。版の bump は統合役が受け持つ（`CR-872` の 4 節と同じ赤） |

## 5. 試験

- `cr-731-jdg-1929-jdg-1950-s-573-the-words-and-the-color.contract.test.ts` の `CHOICES` の 4 行（`FA-3`・`FA-15`・`FA-16`・`FA-20`）の期待値を、新しい語にした。試験は辞書に新しい語の組が在ることを引き続き確かめる（弱めない）。
- `cr-851-zoom-depth-and-agent-messages.contract.test.ts` の `IC-59` の試験は、ヒントの 2 文目が「To show the task group again, press [∨] on the parent task group.」の形であることと、`JDG-4591` の行がヒントの英語の全文を引いていることを見る。替える前は 2 文目だけを `JDG-4219` の行で見ていた。全文を見るので、前より強い。
- 択の語を鍵で引く試験（`tests/system/press/press-c1-delay-documents.test.ts` の `wordOf('delayFixes', 'keepThisLink')` ほか）は、辞書から語を読むので直さない。
