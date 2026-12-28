# CR-944 —— BGQA132 の 5 つの答えを、凍結の前に仕様へ当てる（本体を動かす時刻・AI の置き換えの未保存・タスクの無い MSPDI・帯のページ送り・全体表示の 1 日の幅）

> 状態: 仕様だけを当てた。コードは、本 CR の後に別のスレッドが書く（5 節）。  
> —— 2026-12-29、Projects の Designer のスレッド。枝: `claude/project-thread-7mx21t`。`origin/develop` の頭 `49fd23584` から切った。  
> 当てる裁定: BGQA132（`docs/development-records/owner-qa/goodrelax-qa-b132-grs-cli-and-uat.md`）の問 1「a」・問 2「a」・問 4（U-7）「おかしいなら、まれでもこのくらい直せよ。」・問 5（U-38）「βの前に直す。」・問 6（U-56）「b 変な挙動は直せ。」。台帳の `JDG-` の番号は統合役が振る。  
> 新しい ID: `CR-944`、`IMPS-2123`・`IMPS-2124`、`OP-21`、`SCN-202`〜`SCN-206`、ガード `isHandedDocument`。どれも 2026-12-29 に、木 `49fd23584` で `git grep -c` が 0 件だった（本 CR を当てる前）。`CR-944` は、開いている PR と閉じた PR の検索（`gh pr list --state all --search CR-944`）でも 0 件だった。  
> 残る問い: 0。AI が読む新しい英文 1 つ（7 節）は、オーナーが BGQA134 の問 1 で a（この 2 文）と決めた（2026-12-29、「どちらもa推奨通り」）。

---

## 0. ⛔ 立ちどまって答える 3 つ

### ① この変更は `CH-` / `GL-` のどれを前へ進めるか

- `GL-008`（描いた形を直接掴んで動かす）—— 本体を動かしても、タスクの時刻と長さが黙って変わらない（件 1）。帯を押すと 1 画面ぶん送る（件 4）。
- `GL-004`（構造化データとして出し入れし、情報を落とさない）—— AI が置き換えた文書を、［新規］が問わずに捨てない（件 2）。
- `CH-8`（AI との連携）—— `Agent API` が読む 1 日の幅が画面と同じになり、書けば画面が描き直す（件 5）。

### ② レビュー観点のどの条項を当て、何が出たか

`docs/development-rules/07-review-standards.md` の **R1b**（文の決まり・食い違い）、**R4**（ステートマシン）、**R2** の **OMPV**、`NDD`（新しい内の名 `isHandedDocument`）、規則 02 の 1 節（`impact.py`・`induced.py`）、規則 07 の文の決まり（代名詞を使わず指す物の名を書く・主語と動詞・受け身）。

出たこと（R1b、食い違い）:

- 件 1: `FR-103` の `IMPS-1601`（日で寄せるときは既定の時刻を書く）と、`FR-107` の `PE-1`（両端を同じ経過時間だけ動かす）・`FR-011` の `IMPS-425`（予定の日付だけをずらす）が食い違っていた。コードは `IMPS-1601` を本体の移動にも当てていた。`IMPS-1601` が本体の移動に当たらないことを書き、`PE-1` に日の数と時刻を保つことを書いた。数え方は `CY-5`（コピーをずらす量）にそろえた。`IMPS-425` はもとから「日付だけをずらす」と書くので変えない。
- 件 1（コードの席の指摘、2026-12-29）: 時刻を隠した間は、開始の時刻を `IMPS-1603` で日に置いて差を取ると、`00:00` に始まるタスクが小数の誤差で 1 日ずれ（`cr-940` の試験が赤）、`06:00` に始まるタスクは日の列をまたいでも動かない。時刻を隠した間は、ポインターがまたいだ日の列の数（描いた開始の端がまたぐ列の数）を日の数とした。差を取るのは時刻を表示している間だけである。
- 件 1（確かめの指摘、2026-12-29）: 日の数を「寄せた日 − 元の開始の日」と書くと、時刻を表示して日で寄せる間に、20:00 に始まるタスクを少し左へ引いただけで 1 日右へ動く（`CY-5` も同じ形、今のコードの `item-grab.ts` の `bodyDayCount` も同じ）。引く前の開始も同じ読み（`IMPS-1602`・`IMPS-1603`）で日に置き、2 つの日の差を数とした。`CY-5` には同じ数え方の文を 1 つ足した。
- 件 3（確かめの指摘、2026-12-29）: develop のコードはタスクの無い MSPDI を開く（PR 299）が、仕様の `IV-20` はタスクグループの無い文書を断るとだけ書き、MSPDI の例外を書いていなかった。`IMPS-2001` に MSPDI の場合と `GRS JSON` の場合を書き分けた。
- 件 4: 表 T-023d の `GR-21` の注は「帯を押しても動かさない」（持ち主、2026-09-22）と書いていた。その後、BGQA115 の問 5 で持ち主は「帯を押しても今のまま」と決めた（`JDG-4873`、2026-12-27）。BGQA132 の問 5（「βの前に直す。」）がこの 2 つを覆したので、注を書き替え、`FR-051` に `IMPS-2124` を足し、設定値 `S-208` の説明に 5 つ目の使い道（帯の押しと引きを分ける距離）を足した。
- 件 5: `OP-10` は、表示位置が自動の文書を全体表示の倍率で描くと書くが、`Agent API` の `readDocument`（`AM-3`）は「文書の凍結された複製」で、保存した 15 を返していた。`OP-21` を足し、`AM-3` の説明に 1 文を足した。

出たこと（R4、ステートマシン）:

- 件 2: `unsavedEditsStateMachine` は、置き換えを、開く道を問わずに「未保存の編集なし」にしていた。ファイルの無い置き換え（`Agent API` の `importDocument`）を「未保存の編集あり」にする枝を足した。`documentOpenApplied` が真偽 `isHandedDocument` を運ぶ（起動時に渡された文書（`OP-14`）とファイルを読んだ道では偽）。`nothingUnsaved` と `editsUnsaved` のどちらの列も、すべての場合を言い切る（生成器が「それ以外 → —」を添える）。

出たこと（R2 の OKPN・OMPV、足す・変えるデータ要素）:

- 出来事 `documentOpenApplied` の運ぶ値 `isHandedDocument`（`state-machines.json`、真偽）: 反映した文書が `Agent API` の `importDocument` から渡された文書なら真、ファイルを読んだ道（`documentOpenAsked` の `openRoute` の 4 つの値）と起動時に渡された文書（`OP-14`）なら偽（OKPN: 1 つの名に 1 つの意味）。真と偽のほかの値は無い（OMPV）。⚠️ 初めの案は `openRoute` を運ばせたが、`documentOpenAsked` の `openRoute` は 4 つの値で、起動時の文書の値も決まっていなかった（確かめの指摘）。運ぶ値とガードを同じ名にするのは `isProceeding`・`isBackToSavedDocument` と同じ形である。
- 言葉の表は変えない（件 3 は、確かめの指摘で、`IV-20` の次の一手を元の文に戻した）。
- `AM-3` の `carries`（`agent-api-members.json`）: 鍵は変えず、文を 1 つ足す。`dayWidthPx` と `verticalZoom.ratio` の値の意味は、全体表示の開きの間だけ「画面が描いている値」になる。2 つの意味を 1 つの値に持たせる（OMPV）ので、どちらの意味かを決める条件（全体表示の開きの間か）を説明に書いた。

出たこと（NDD）: 内の名 `isHandedDocument` は、ガードの名の形（`is` ＋ 状態）にそろえ、出来事 `agentDocumentHanded` と `openRoute` の値 `handed` と同じ語を使う。外に出る名は足さない。

出たこと（規則 07 の文の決まり）: 足した日本語の文は主語と動詞を持つ。足した英文 1 つ（`AM-3` の説明）は代名詞を使わない。

### ③ 持ち主に**問わずに決めた**こと（**覆してよい**）

1. ⭐ **件 1 は、時刻を表示していて寄せの単位が日の間（目盛が時の段に達していない）にも当てる。** `PE-1` の寄せの単位が日の間をすべて覆い、`CY-5` と同じにした。裁定の場面は「時刻を隠した表示」だが、目盛を縮めた時刻の表示でも同じ食い違いが起きる。
2. ⭐ **件 1 は、マイルストーンの本体（`PE-6`、`GO-11`）を変えない。** 裁定は「時刻を持つタスクの本体」を言う。マイルストーンは離した位置で読む（`GO-11`）ので、今の仕様に近いほうを残した。
3. ⭐ **件 1 の端を引く操作（`PE-3`、`GO-1`・`GO-2`）は変えない。** 裁定がそう言う。
4. ⭐ **件 2 は、`Agent API` が渡した文書で置き換えたときだけを「未保存の編集あり」にする。** ファイルを開いた・読み直した・ドロップした置き換え、起動時の文書、合流・重ねは今のまま。
5. ⭐ **件 2 で、未保存の印を下ろした時点の文書（`isBackToSavedDocument` が比べる相手）は、AI の置き換えで変えない。** 置き換えは「元に戻す」の履歴を引き継がない（`OP-4`）ので、比べる相手へ戻る手が無い。
6. ⭐ **件 3: タスクの無い MSPDI は、断らずに、既定のタスクグループ 1 つで開く（`IMPS-2001` に 2 文を足した）。`IV-20` の次の一手は元の「保存したときのファイルをそのまま開いてください」のまま変えない。** develop のコードは、PR 299（`73e639fc8`）から、タスクの無い MSPDI を `IV-20` で断らずに開き、既定のタスクグループを 1 つ作る（`validate-imported-document.ts` の `judgedRowRefusals`、試験 `tests/contract/codex-uat-b-own-export-reopens.contract.test.ts`）。U-7 を見つけた版（`95db0d564`）はその前の版だった。仕様はこの動きを書いていなかったので、`IMPS-2001` に書いた。いま `IV-20` に当たるのは、`taskGroups` の鍵を持たない `GRS JSON` だけで（`taskGroups` が空の並びは、`IV-20` より前にスキーマの `minItems` 1 で `RS-25` として断る —— コードの席の指摘）、`GRS` が保存した `GRS JSON` は必ずタスクグループを持つので、「保存したときのファイルをそのまま開いてください」が合う（ほかの壊れた `GRS JSON` の行 `IV-2`・`IV-6`・`IV-18` と同じ案内）。「タスクを 1 つ以上持つファイル」は、タスクグループの無い場面では従っても開けないので使わない（確かめの指摘）。
7. ⭐ **件 4 は、帯を押して動かさずに離したときに 1 画面ぶん送る。** 押して `S-208` を超えて引いたときは、今のとおり `Scroll Thumb` を引いたのと同じに動く（今の仕様に近いほう）。押し続けても繰り返さない —— 繰り返しの間隔は新しい設定値を要する。1 画面は、送る向きでいま見えている範囲の長さとし、重ねる分を設けない（新しい設定値を立てない）。
8. ⭐ **件 5 は、`dayWidthPx` のほかに `verticalZoom.ratio` にも当てる。** `OP-10` は縦のズームも全体表示に譲るので、同じ食い違いが縦にもある。描いている深さ（`automaticallyShownDepth`）は、書き出す文書が既に描いた深さを持つ（`withShownDepth`）ので変えない。
9. ⭐ **件 5 で、`Agent API` が倍率を書いたら、値が保存した値と同じでも、全体表示の開きを解く。** AI が読んだ値（画面の値）から見ると、保存した値と同じ値も「変える」書き込みである。`Agent API` が倍率を名指す書き込みは `CM-111` の `/dayWidthPx` だけである（`CM-120` の `editVerticalZoom` は `agent: false` で、AI は呼べない）。AI が縦の倍率を変える道は `CM-117`〜`CM-119` で、人の縦のズームの入口と同じ道で全体表示をやめ、`'fixed'` の表示位置を書く（確かめの指摘）。
10. ⭐ **件 5 で全体表示の開きを解いたとき、`GRS` は、人のズームと同じく、画面が描いている倍率（日の幅と縦の倍率。人の時間軸のズーム `IC-12`・`IC-13` と同じく、描いている深さは書かない —— 確かめの指摘）と、書く前に画面が描いていた左端の日と上端のタスクグループを指す表示位置（`'fixed'`）を、AI の書き込みより前に書き、その後に AI の書き込みを当てる。** 後に置くと、AI が書いた `dayWidthPx` を描いている値で上書きする（コードの席の指摘、PR 307）。 `'automatic'` のままだと、窓の大きさが変わったときに `OP-10` が全体表示をやり直し、AI が書いた幅が画面から消える（確かめの指摘、人のズームの書き込みは `zoom-and-fit.ts` の `unstoredZoomWrites` と `scrollPositionWrite`）。開き直した文書は書いた倍率と場所で開き、全体表示に落ちない。
11. ⭐ **`Agent API` の版を上げない。** 呼び方（名・引数・戻り値の型）を変えず、説明の文だけを足す（規則 10 の 2 節）。

---

## 1. 対応（仕様の文）

| 件 | 直すこと | 仕様の ID | 置き場 |
| --- | --- | --- | --- |
| 1 | 本体を引いて動かすとき、日で寄せても時刻と長さを保ち、日の数だけ動かす | 表 T-270 の `PE-1` とその注、表 T-438 の `IMPS-1601` | `docs/spec/spec-ch4-09.md`、`docs/spec/spec-ch4-08.md` |
| 1 | 場面 | ⭐`SCN-202` | `docs/spec/08-10-test.md` |
| 2 | AI が渡した文書で置き換えたら、未保存の編集を立てる | 表 T-655 の ⭐`IMPS-2123` | `docs/spec/spec-ch4-14.md` |
| 2 | 出来事 `documentOpenApplied` が真偽 `isHandedDocument` を運び、ガード ⭐`isHandedDocument` と枝 1 つを足す | 表 T-290 の `unsavedEditsStateMachine` | `docs/spec/_source/state-machines.json`（`tbl-state-machines.md`・図は生成物） |
| 2 | 場面 | ⭐`SCN-203` | `docs/spec/08-10-test.md` |
| 3 | `Task` を持たない MSPDI を開くと、タスクグループを 1 つ作って開き、`IV-20` で断らない。タスクグループの無い `GRS JSON` は `IV-20` で断る | 表 T-389 の `IMPS-2001` | `docs/spec/spec-ch4-04.md` |
| 3 | 場面 | ⭐`SCN-204` | `docs/spec/08-10-test.md` |
| 4 | 帯を押して離したら 1 画面ぶん送る | 表 T-447 の ⭐`IMPS-2124`、表 T-023d の `GR-21` の注 | `docs/spec/spec-ch4-09.md`、`docs/spec/spec-ch4-08.md` |
| 4 | 場面 | ⭐`SCN-205` | `docs/spec/08-10-test.md` |
| 5 | 全体表示で開いた間の `Agent API` の読みと書き | 表 T-024a の ⭐`OP-21` | `docs/spec/spec-ch4-14.md` |
| 5 | `readDocument` の説明に 1 文 | 表 T-107 の `AM-3` | `docs/spec/_source/agent-api-members.json`（`tbl-agent-api-members.md` ほかは生成物） |
| 5 | 場面 | ⭐`SCN-206` | `docs/spec/08-10-test.md` |
| — | 変更履歴に 1 行 | — | `docs/development-records/changelog.md` |

### 1.1 数の見込み

| 数 | 前 | 後 |
| --- | --- | --- |
| 仕様の表・要求（uid）・図 | — | 変わらない |
| 仕様の表の行 | — | 3 行増える（`IMPS-2123`・`IMPS-2124`・`OP-21`） |
| 場面 | — | 5 増える（`SCN-202`〜`SCN-206`） |
| ステートマシンのガード | — | 1 増える（`isHandedDocument`）。枝が 1 つ増える |
| 言葉の表・設定値 | — | 変わらない |

---

## 2. 影響（`impact.py`・`induced.py`、2026-12-29、木 `49fd23584`）

- `PE-1` は `FR-033`・`FR-107`・`FR-109` と「直接操作の原則」の節から指される。どれも行を指すだけで、時刻を書かない。`CY-5` は `FR-033` と `FR-016` から指される。本 CR は `CY-5` に日の数え方の文を 1 つ足し、今の文は変えない（`tests/contract/cr-753-…` が引く文はそのまま）。
- `induced.py`（種 `PE-1` `IMPS-1601` `IMPS-425` `CY-5` `FR-100` `OP-10` `GR-21` `FR-051` `IV-20` `AM-3` `FR-103` `FR-107`）の輪は 1 つ（`FR-103`・`FR-107`・`PE-1`）。`PE-1` と `IMPS-1601`（`FR-103` の表の行）を 1 つのコミットで書いた。
- `FR-100` は 5 章・6 章と表 T-290 の出来事・ガード・状態から指される。足すのは行と枝であり、今の行の意味を変えない。
- `OP-10` は 5 章・6 章、付録 A.3 の `OPQ-1`、設定値の `S-77`・`S-78`・`S-534` から指される。`OP-10` の文は変えず、`OP-21` が後を受ける。
- `IV-20` を指すのは 6.1 節の 1 か所だけ。
- `AM-3` は `FR-087`・`FR-101`・`FR-064` から指される。足す文は値の読み方だけで、呼び方を変えない。
- 本 CR の前の `bash .claude/skills/spec-graph-check/check.sh`（手元の PC）: `ALL GREEN`。

---

## 3. 変えない範囲

- 端を引いて長さを変える操作（`PE-3`、表 T-245）と、マイルストーンの本体（`PE-6`、`GO-11`）。
- 表 T-378 の寄せの単位と、`IMPS-1602`・`IMPS-1603` の寄せた日の読み方。
- ファイルを開いた置き換え・読み直し・ドロップ・起動時の文書・合流・重ねの未保存の扱い。
- `IV-20` の不変条件と、断りの文（`text`）と次の一手（`nextStep`）。
- `Scroll Thumb` を掴んで引いたときの動き。
- 保存する文書の値（`S-75`・`S-76`・`S-77`・`S-78`・`S-631`）と、`OP-10` の全体表示の選び方。
- `Agent API` の版、メンバーの名・引数・戻り値の型。

---

## 4. 名の対応

外に出る名は足さず、変えない。内の名を 1 つ足す。

| 名 | 種類 | 置き場 |
| --- | --- | --- |
| `isHandedDocument` | ガード（条件 `event.isHandedDocument`） | `docs/spec/_source/state-machines.json` |
| `isHandedDocument`（`documentOpenApplied` が運ぶ値） | 出来事の運ぶ真偽。`Agent API` が渡した文書なら真 | 同じ |

---

## 5. Implementer が直す所（実装を並行の席に分けるための一覧）

件どうしで触るファイルは重ならない。件 2 だけは、生成された型（`npm run gen` が `state-machines.json` から刷る）が変わるので、型検査が赤になる所を直す。

| 件 | 何をする所 | 触る見込みの src（`49fd23584`） | 直すこと |
| --- | --- | --- | --- |
| 1 | 本体を引いたときの予定 | `src/adapter/input-command-translator/item-grab.ts`（535 行の `PE-1` の段、513 行の `IMPS-1601` の段、`bodyDayCount`、664 行の `CY-5` の段）、必要なら `src/entity/document-model/schedule/working-calendar.ts`（972 行） | 寄せの単位が日の間、開始の側の日の数を求め、`start` と `finish` に同じ日の数を足す。既定の時刻を書かない。コピー（664 行の `CY-5`）と同じ数え方の関数を使う |
| 2 | 置き換えの未保存 | `src/use-case/advance-screen-session/file-flow-values.ts`・`advance-screen-session.ts`（`unsavedEditsStateMachine` の段）、`src/framework/single-html-shell/document-open-flow.ts`（`documentOpenApplied` を送る所）、生成された型 | `documentOpenApplied` に `isHandedDocument` を載せる（`agentDocumentHanded` から始まった開きなら真、`frame-loop.ts` の `startupReadingApplied` とファイルの道は偽）。`isHandedDocument` の枝 |
| 3 | タスクの無い MSPDI | 無し —— develop のコード（`validate-imported-document.ts` の `judgedRowRefusals`）が既に `IMPS-2001` のとおりに動く | 直しは無い。`DFC` の行（仕様が動きを書いていなかった）は統合役が立てて、本 CR で閉じる |
| 4 | 帯の押下 | `src/adapter/input-command-translator/frame-drags.ts`（`GR-21` の段）、`src/framework/single-html-shell/pointer-press-hold.ts`、必要なら `src/adapter/screen-renderer/screen-frame.ts`・`src/framework/dom-screen-surface/dom-screen-surface.ts`（帯と `Scroll Thumb` の矩形） | 押して `S-208` を超えずに離したら、押した点の側へ 1 画面ぶん送る命令を出す。届く範囲の端で止める。引いたときは今のまま |
| 5 | 全体表示で開いた間の読みと書き | `src/framework/single-html-shell/view-place.ts`（解いた表示の場所）、`src/adapter/agent-api-endpoint/agent-api-members.ts`（440 行の `readDocument`）、`src/framework/single-html-shell/frame-loop.ts`（`applyCommands` の束を当てる所） | `readDocument` の `documentSettings` の `dayWidthPx` と `verticalZoom.ratio` を、全体表示の開きの間は画面の値にする。`editDocumentSettings` の `set` の `/dayWidthPx` を受け入れたら（`CM-117`〜`CM-119` は今の人のズームの道のままで、直しは要らない）、`src/adapter/input-command-translator/zoom-and-fit.ts` の `unstoredZoomWrites` と `scrollPositionWrite` と同じ書き込み（描いている日の幅と縦の倍率（深さは書かない）と、書く前に描いていた場所の `'fixed'`）を AI の書き込みより前に書き、その後に AI の書き込みを当てて描き直す（後に置くと AI の値を上書きする） |

件 2 の試験（`tests/`）で、本 CR の後に赤になるもの（2026-12-29、本 PR の木で `vitest run` を測った）:

| 試験のファイル | 赤 | 理由 | 直すこと |
| --- | --- | --- | --- |
| `tests/contract/state-machine-unsaved-edits.contract.test.ts` | 多数 | 試験の `documentOpenApplied` の見本が `isHandedDocument` を持たず、ガードの式を読む `tests/contract/guard-language.ts` が `event.isHandedDocument` を引けない | 見本に `isHandedDocument` を足し、真の置き換えの場合を足す |
| `tests/contract/state-machine-file-flow.contract.test.ts` | 多数 | 同じ | 同じ |
| `tests/contract/cr-767-wave-2-composites-and-the-panel-rung.contract.test.ts` | 1 | ガードの数を 74 と数えている（本 CR で 75） | 数を 75 にする |
| `tests/contract/cr-767-wave-3-generated-judgments.contract.test.ts` | 4 | ガードの真と偽の場合の表に `fileFlow/isHandedDocument` が無い | 真と偽の場合を足す |

件 4: 帯を押して動かさずに離したとき表示位置が動かないことを主張する試験があれば、`IMPS-2124` に合わせて直す（本 CR の木の `vitest run` では赤は出なかった）。

`src/adapter/mcp-tool-translator/mcp-tool-descriptions.json` など、`agent-api-members.json` から刷る物は本 CR の `npm run gen` が刷った。

---

## 6. 試験（Gherkin は `docs/spec/08-10-test.md`）

| 場面 | 見ること | ほかに要る試験 |
| --- | --- | --- |
| `SCN-202` | 時刻を隠した画面で、06:00〜10:00 を 3 日右へ動かすと 06:00〜10:00 のまま。時刻を表示し寄せの単位が日の画面でも同じ | 選んだ 2 つ以上のタスクを動かす（`IMPS-1648`）。`Shift` の縦だけの移動は日付を変えない（`IMPS-1653`） |
| `SCN-203` | AI の `importDocument` で置き換えた直後に［新規］を押すと `QN-5` を問う | ファイルを開いて置き換えた直後は問わない（今のまま） |
| `SCN-204` | タスクの無い MSPDI は断らずにタスクグループ 1 つで開く。タスクグループの無い `GRS JSON` は `IV-20` と元の次の一手で断る | 既存の `codex-uat-b-own-export-reopens` が両方を見る |
| `SCN-205` | 帯を押して離すと 1 画面ぶん送り、端で止まる | 縦の帯。押して引いたときは `Scroll Thumb` を引いたのと同じ |
| `SCN-206` | 全体表示で開いた間、`readDocument` の `dayWidthPx` が画面の値。書けば描き直す | `verticalZoom.ratio`。開き直すと全体表示 |

---

## 7. 外に出る文（✅ BGQA134 の問 1 で決まった）

| 置き場 | 前 | 後 |
| --- | --- | --- |
| `AM-3` の説明（en、AI が読む） | （無い） | While documentSettings.scrollPosition.type is automatic, the page draws the document with Zoom to Fit, or at the stored zoom for a document opened from the startup template, and documentSettings.dayWidthPx and documentSettings.verticalZoom.ratio hold the values that the page draws, not the values stored in the document. Writing dayWidthPx with editDocumentSettings, or changing the vertical zoom with verticalZoomIn, verticalZoomOut or verticalZoomTo, ends Zoom to Fit and also writes a fixed scrollPosition at the place that the page drew. |

英文は確かめの席の案（AI が直に読める `scrollPosition.type` で条件を言い、用語集の `X-6` の英語 Zoom to Fit を使い、`scrollPosition` が書かれることを言う）に、起動テンプレートの例外と、縦のズームの命令（`verticalZoomIn`・`verticalZoomOut`・`verticalZoomTo`）を足した。オーナーが BGQA134 の問 1 で a と決めた。`AM-3` の日本語の説明は仕様の表（表 T-107）にだけ出る。リリースノートの下書きは木に無い。次のリリースノートに要る文の案:

- 日本語:「時刻を隠した表示でタスクを横に動かしても、タスクの時刻と長さが変わらなくなりました。スクロールバーの帯を押すと、1 画面ぶん送るようになりました。」
- 英語: "Moving a task sideways with the time of day hidden now keeps the task's times and length. A press on a scrollbar track now scrolls one screen."

---

## 8. この PR の木で走らせた検査

測った木は本 PR の最後のコミット（手元の Windows の PC）。

| 命令 | 結果 |
| --- | --- |
| `bash .claude/skills/spec-graph-check/check.sh`（前、`49fd23584`） | `ALL GREEN` |
| `bash .claude/skills/spec-graph-check/check.sh`（後） | `FAILURES ABOVE -- red: 37 66 85 97`（下の注） |
| `npm run gen:check` | 緑（exit 0） |
| `tsc --noEmit`（`npm run typecheck` の前半） | 赤 5 件（件 2。`documentOpenApplied` を組む所が運ぶ値を持たない。5 節）。⚠️ 確かめの指摘を入れた後の木では、運ぶ値を `isHandedDocument` に替えたので、手で書いた `FileFlowValuesEventCarried` に `isHandedDocument: boolean` が要る（`TS2367` は消える）。測り直しは PC の速さの測りが済んでから |
| `tsc -p tsconfig.entity.json --noEmit`（`npm run typecheck` の後半） | 赤 1 件（件 2。`file-flow-values.ts` の生成された比べ。前半の 5 件の 1 つと同じ所） |
| `vite build` | 緑（`dist/` は書き戻した —— 刷り直しは統合役） |
| `vitest run`（クラウド、`572f3a120`、確かめの席が測った） | 赤は件 2 の 4 ファイルだけ（1518 件）。`npm run gen:check` は 0 |
| `vitest run`（全体） | `Test Files  4 failed \| 943 passed (947)`、`Tests  1518 failed \| 71100 passed \| 28 expected fail \| 24 skipped \| 10 todo (72680)`。赤は 5 節の表の 4 ファイルだけ |
| `induced.py`（後） | 輪 3 つ: `CY-5`・`FR-103`・`FR-107`・`PE-1`（件 1 のコミットで `PE-1` と `IMPS-1601` を一緒に書いた。`CY-5` は変えない）／ `AM-3`・`OP-21`（件 5 で一緒に書いた）／ `FR-051`・`GR-21`（件 4 で一緒に書いた） |

- 検査 37（`IV-20` の行と言葉の印）は、確かめの指摘で `IV-20` の言葉を元に戻したので、緑に戻る見込み（測り直しは PC の速さの測りの後）。
- 検査 66 は、`CR-944` が `src/` の生成物（後の木では `file-flow-values.ts`・`mcp-tool-descriptions.json`）を変えたので、性能の測り待ちの一覧（`docs/development-records/perf-pending.md`）に `CR-944` の行が要る。統合役が書く。
- 検査 85 は、`grsApp`・`grsRelay` の版の bump（統合役）。
- 検査 97 は、仕様の行に実装がまだ無い数が 391 > 390。コードの PR で戻る。
