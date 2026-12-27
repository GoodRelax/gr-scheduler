# CR-925 —— 画面と AI の呼び手に見える小さい残り 5 つ（帯の押し・入口の縦・「暦」・旧い名）

> 状態: ⭐ **仕様を当てた（見た目と振る舞いは変えない —— 5 節のコードの注と名は Implementer が直す）**。 —— 2026-12-27、Projects の Designer のスレッド「画面に見える小さい残りの仕様を直す」（枝 `claude/project-thread-8ayvud`、`integ/batch-4` の頭 `7239b7ca` から）。
> 当てる方針: `DFC-3921`・`DFC-3862`・`JDG-3464`・`JDG-3549`・`JDG-3383`・`JDG-3380`・`JDG-3410`・`DFC-3861`。一覧 `b-beta-remaining/remaining.md` の A の 1・2・3・5 と B の 22。
> 新しい ID: 無い。新しい行・要求・表・場面・設定値・知らせの行・外に出る名を足さない。CR の番号は 2026-12-27 に `origin` のすべての枝と開いている PR の `change-request/` を見て、使われていない次の番号（`CR-924` の次）を選んだ（`integ/batch-4` の頭 `7239b7ca`）。
> ⚠️ PR 200・216・225 と同じファイル（`agent-api-members.json`・`published-entries.json`・`spec-ch4-11.md`・`spec-ch4-13.md`・`spec-ch4-16.md`・生成した `tbl-agent-api-members.md`・`tbl-published-entries.md`）に触れるが、同じ行には触れない（2026-12-27 に 3 本の頭と `integ/batch-4` の差分を行で比べた）。`docs/development-records/changelog.md` は末尾に 1 行足すので、取り込む側が版の順に並べる。生成した 2 つの表は、取り込んだ後に `npm run gen` で作り直せば揃う。

---

## 0. ⛔ 立ちどまって答える 3 つ

### 0.1 裁定と指摘の鎖

| 裁定・指摘 | 何を決めたか | 本 CR との関係 |
| --- | --- | --- |
| `JDG-300`（`PND-468` の推奨 ①） | スクロールバーのつまみの外の帯を押したとき、つまみのドラッグとして読む | 表 T-023d の `GR-21` の注が既に書いている（`CR-914`）。本 CR は Chromium で押して確かめ、仕様を変えない（1 節の 1） |
| `DFC-3921` | 帯の押しがつまみの掴みになる「らしい」（押して確かめていない） | 確かめた結果、帯を押すだけでは表示位置が動かず、引くとつまみを引いたのと同じ量だけ動く —— `GR-21` の注のとおり |
| `DFC-3862` | 掴む帯・窓のタイトルバー・パネルの格子の縦が、外形の式（`IMPS-1104` の幅の式を縦にも当てた値）より約 1.3px 小さい。`IMPS-1823`（帯の高さ）と両立しない | `IMPS-1823` を正とし、`IMPS-1103` に 3 つの段の決まりを書いた（1 節の 2） |
| `DFC-3849` | コマンドパレットの群の段は、縦にも枠の線を数える（直した） | 変えない。群の段は高さを入口の側が決めるので、上下にも `S-141` を保つ（`IMPS-1103` の注） |
| `JDG-3464`・`JDG-3549`・`JDG-3550` | 名の辞書と意味の文の「暦」を「カレンダー」にする。「暦日」は別の語なので残す | `agent-api-members.json` の日本語の 3 か所（`AM-3`・`AV-2`・`AV-4`） |
| `JDG-3383`・`JDG-3410` | 表のウィンドウの名を窓の名にそろえ、Agent API の名も新しいキー名に合わせる | `AM-26` と `PI-39` の 3 つの名（今の `GRS JSON` のキーは `searchWindow`・`delayDiagnosisReportWindow`・`resourceListWindow`） |
| `JDG-3380` | `scheduleUpdatedAt` を `scheduleDataUpdatedAt` にする | `spec-ch5-02.md` の `WS-7` の段落の 1 か所 |
| `DFC-3861` | 旧い名 `CommentBox.anchorDate` が仕様に残る | `SQ-9`・`WH-7`・`WT-8`・`PI-1` の 4 か所を、今の列 `LeaderTarget.dateTime`（`AT-113`）に直した |

### ① この変更は `CH-` / `GL-` のどれを前へ進めるか

- `GL-006`（横断 —— 操作できるものが操作できるように見える）—— 入口の縦の決まりが 1 つになり、仕様・コード・画面が同じ高さを言う（`FR-029`）。
- `GL-007`（AI と働く）—— AI が読む `Agent API` の説明（表 T-107・T-400）が、決まった語（カレンダー）と今の `GRS JSON` のキーの名を言う。古い名を読んだ AI が、無いキーを探さない。
- `DFC-3921` は仕様とコードの食い違いではなかった（確かめただけ）。`DFC-3861`・`JDG-3380` の直しは、仕様の文を今のスキーマにそろえるだけで、新しい目標は進めない。

### ② レビュー観点のどの条項を当て、何が出たか

`docs/development-rules/07-review-standards.md` の **R1b**（文の決まり・食い違い）と **R3**（一意に読める）、規則 02 の 1 節の 2（`impact.py` と `induced.py`、2 節に結果）と 2.6 節の 5（改名の後の検索）。

出たこと（`IMPS-1823` と `IMPS-1104` の食い違い）: `IMPS-1104` が定めるのは入口の外形の**幅**だけで、`IMPS-1103` の注は「外形の縦は本要求が定めない」と書く。`05-07-design.md` の 表 T-221 の `LF-16` は、格子の高さに枠の線を数えないと既に書く。食い違っていたのは `IMPS-1103` の「図形と入口の枠のあいだに `S-141` を最低限あける」と、`IMPS-1823`（グリップの高さは `S-135a` のまま）だけである。グリップの高さ `S-135a` × `S-235` は 24 × 0.6667 ＝ 16.0008px、図形の箱と上下の隙間の和は（16 ＋ 2 × 4）× 0.6667 ＝ 16.0008px で、枠の線の入る余りが無い。⇒ 3 つの段（グリップ・ウィンドウのタイトルバー・`Task Group Buttons` の格子）では枠の線を上下の隙間の内側に描くと書き、`IMPS-1103` の最低限の例外にした。

出たこと（どちらを正とするか）: `IMPS-1823` を正とした。理由は 3 つである。① 今の出荷ビルドの見た目のままである（下の測り）。② `IMPS-1104` の側に寄せると、グリップ・タイトルバーが 16 → 18px、格子が 24 → 26.67px に伸び、`LF-16` の余白も動き、最小化したウィンドウのタイトルバーと隅に置いたパレットのグリップから入口がはみ出す（`DFC-3862` の席が出荷ビルドの `every-shown-control-is-pressable-in-every-state` と `cr-575` が赤になるのを確かめた）。③ `LF-16` が既に同じ側（枠の線を縦に数えない）に立っている。代償は、3 つの段の入口の上下の隙間が左右より約 1px 狭いことで、`IMPS-1103` の注に書いた。

測り（2026-12-27、`integ/batch-4` `7239b7ca` を `npm run build` した `dist/index.html`、Chromium、1920 × 1080、タスクグループ 300 の文書）:

```
グリップ                      高さ 16px
グリップの IC-75              高さ 16px・幅 17.969px・枠の線 1px・図形 10.656px
                              ⇒ 上下の隙間 (16 − 2 − 10.656) ÷ 2 ＝ 1.672px、左右は 2.667px
パレットの群の入口            高さ 18px・図形 10.656px ⇒ 上下の隙間 2.672px
Task Group Buttons の格子     grid-template-rows 12px 12px、ボタンの高さ 11.969px、枠の線 0px、図形 10.656px
```

出たこと（帯の押し —— `DFC-3921`）: 同じ出荷ビルドで縦のスクロールバーを押した（つまみの長さ 148.4px、帯 989.9px）。

```
つまみの下の帯を押して離す（動かさない）      つまみの位置 72.1 → 72.1（動かない）
つまみの下の帯を押して 30px 引く              72.1 → 102.1（引いた 30px だけ動く。押した点へ跳ばない）
つまみそのものを押して 30px 引く              102.1 → 132.1（同じ量）
```

`GR-21` の注（「押しただけでは表示位置を変えず、押した点へ跳ばず、1 画面ぶん送らず、`Scroll Thumb` のドラッグと同じく引いた量だけ表示位置を変える」）のとおりであり、仕様とコードは食い違わない。⇒ 仕様を変えない。ふつうのスクロールバー（押した向きに 1 画面ぶん送る）に替えるかは、持ち主の裁定（`JDG-300`）を覆すことになるので、BOSS-Coordinator に問いとして渡す（本 CR の報告の ❓1）。

出たこと（「暦」の 3 か所目）: 一覧は `agent-api-members.json` の 2 か所（408・1470 行）を挙げたが、`AV-4` の `noCalendar` の意味（「（文書の欠陥）暦が 1 つも無い」）も同じ表に刷られる AI 向けの説明であり、`JDG-3549` の「すべて」に当たる。3 か所とも「カレンダー」にした。英語の文は「calendar」のままで動かない。

出たこと（表の名）: `AM-26` と `PI-39` が挙げる 3 つの名を、今のスキーマの `documentSettings.tableWindows` のキー（`searchWindow`・`delayDiagnosisReportWindow`・`resourceListWindow`）にした。`src/` の `VisibilityTable` は `TableWindowName`（同じキー）なので、コードと合う。⚠️ `JDG-3383` が書いた `delayDiagnosticsReportWindow` は、その後のスキーマで `delayDiagnosisReportWindow` になっている —— 今のスキーマの綴りを使った。

出たこと（改名の後の検索、規則 02 の 2.6 節の 5）: 本 CR が直した 4 つの旧い名で `docs/spec` を引き直した結果は 3 節に書く。

出たこと（OKPN・OMPV、規則 07 の NDD）: 本 CR はデータの要素を足さず、原稿の説明の文と、説明の中で引く名の綴りだけを変える。説明が引く名を今のスキーマの 1 つの名にそろえたので、同じ値（表のウィンドウ・線先の日時・スケジュールデータの刻）を 2 つの名で呼ぶ所が仕様から減った（OKPN）。`AV-4` の `noCalendar` は「カレンダーが 1 つも無い」の 1 つの意味だけを持ち、語を替えても意味は変わらない（OMPV）。`AM-26` の 3 つの値は、`documentSettings.tableWindows` のキーと同じ綴りで同じウィンドウを指す（OMPV）。

出たこと（文の決まり、規則 07）: 足した文は主語（`GRS`）と動詞を持ち、代名詞を使わない（「3 つの段」は名で指す）。受け身は使っていない。

出たこと（外に出る名）: 新しい外の名を作らない。`Agent API` の名・型・英語の説明は変えない（`agent-api-revisions.json` の版も動かさない —— 変わるのは日本語の説明の 3 語と、既に決まったキーの綴りの 3 つだけ）。画面の語・`GRS JSON` のキー・スキーマの説明は変えない。

### ③ 持ち主に**問わずに決めた**こと（**覆してよい**）

1. ⭐ **入口の縦は `IMPS-1823` の側に決めた**（見た目を変えない側）。逆を選ぶと 3 つの段が 2px ずつ伸びる。
2. ⭐ **`AV-4` の `noCalendar` の「暦」も直した**（一覧に無かった 3 か所目。`JDG-3549` の「すべて」に当たる）。
3. ⭐ **（1 版目は `LF-15` を直さなかった。2 版目で、BOSS-Coordinator の決め（今のコードの動きを正とする）を受けて直した —— 7 節）**
4. ⭐ **`AM-28`（`readTableRows`）の `table` の値 `'delayDiagnosisReport'`・`'resourceList'` は直さなかった。** 仕様とコード（`agent-api-members.ts:426`・`relayed-call.ts:31`）が同じ綴りであり、変えると `Agent API` の名を変えることになる（`CR-919` の 2.0.0 の名の範囲）。
5. ⭐ **`GR-21` の注を行の欄へ移さなかった**（`CR-914` の 8 と同じ理由 —— 表 T-023d の試験の引用を動かさない）。

---

## 1. 対応

| # | 直すこと | 仕様の ID | 置き場 |
| --- | --- | --- | --- |
| 1 | 帯の押しを Chromium で確かめた。仕様は変えない | 表 T-023d の `GR-21` の注 | `docs/spec/spec-ch4-08.md`（読むだけ） |
| 2 | 3 つの段の高さに枠の線を数えず、枠の線を上下の隙間の内側に描く（`IMPS-1103` の最低限の例外）。理由・代償・群の段の違いを注に書く | 表 T-680 の `IMPS-1103` と `FR-029` の RATIONALE の `IMPS-1103` の注 | `docs/spec/spec-ch4-16.md` |
| 3 | 「暦」を「カレンダー」にする（3 か所） | 表 T-107 の `AM-3`・表 T-400 の `AV-2`・`AV-4` | `docs/spec/_source/agent-api-members.json` |
| 4a | 表の名 `searchPanel`・`delayDiagnosisReport`・`resourceList` を `searchWindow`・`delayDiagnosisReportWindow`・`resourceListWindow` にする | 表 T-107 の `AM-26`・表 T-064 の `PI-39`（`VisibilityTable`） | `docs/spec/_source/agent-api-members.json`・`docs/spec/_source/published-entries.json` |
| 4b | `scheduleUpdatedAt` を `scheduleDataUpdatedAt` にする | `WS-7` の段落（表 T-067 の後） | `docs/spec/spec-ch5-02.md` |
| 5 | `CommentBox.anchorDate` を `LeaderTarget.dateTime` にする（`PI-1` は「自由点の `dateTime`」） | 表 T-331 の `SQ-9`・表 T-379 の `WH-7`・表 T-350 の `WT-8`・表 T-064 の `PI-1`（`commentBoxShownDateOf`） | `docs/spec/spec-ch4-10.md`・`spec-ch4-11.md`・`spec-ch4-13.md`・`_source/published-entries.json` |
| 5a | `SQ-9` の升を逐語で引く試験 2 つの引用を、同じ字に書き直す（判定は変えない） | `SQ-9` | `tests/contract/cr-786-a-snapped-tip-is-searched-where-it-stands.contract.test.ts`・`tests/contract/dfc-2968-a-snapped-tip-is-searched-and-jumped-to-where-it-is-drawn.test.ts` |
| 6 | 生成物を作り直す | 表 T-107・T-400・T-064 | `docs/spec/_assets/tbl-agent-api-members.md`・`tbl-published-entries.md`・`docs/review/public-entry-index.md` |

### 1.1 EARS の文（`IMPS-1103` に足した 2 文）

- `GRS` は、コマンドパレットのグリップ（高さは 表 T-449 の `IMPS-1823`）・ウィンドウのタイトルバー（`FR-036` の 表 T-335 の `WB-7`）・`Task Group Buttons` の格子（`05-07-design.md` の 表 T-221 の `LF-16`）の 3 つの段の高さに、入口の枠の線の太さを数えないこと。
- `GRS` は、`S-141` と `S-243` の隙間の例外として、グリップとタイトルバーに載る入口の枠の線を、上下の隙間の内側に描くこと —— グリップとタイトルバーの入口では、図形と枠の線のあいだの上下の隙間が `S-141` から描いた枠の線の太さを引いた値になり、左右の隙間は `S-141` を保つ（2 版目で、格子を外した —— 7 節）。

### 1.2 場面

新しい場面は足さない —— 2 は今の見た目を書いた文であり、確かめは 5 節の試験の席に渡す。

## 2. 影響（`impact.py` と `induced.py` で測った。2026-12-27、`integ/batch-4` `7239b7ca`）

```
誘導部分グラフ（FR-029 T-680 LF-16 FR-053 GR-21 SQ-9 WH-7 WT-8 AM-3 AM-26 AV-2 AV-4 PI-1 PI-39 WS-7）:
  閉路 1 —— 大きさ 2 : FR-029 LF-16
    → 本 CR が書いたのは FR-029 の表 T-680 の IMPS-1103 と注だけで、LF-16 は読んだだけで変えていない
      （値の行と規則を持つ要求の小さな閉路は作法である —— 規則 02 の 1 節）
  IMPS- の行（IMPS-1103・IMPS-1104・IMPS-1823）はグラフの対象ではないので、持ち主の要求 FR-029・FR-053 と表 T-680 で測った
impact.py（直す前 → 直した後。指す要求の件数 / 参照の箇所）:
  FR-029  29 件 / 120 → 29 件 / 120
  T-680   指す要求 2 件 → 2 件
  LF-16   5 件 / 14 → 5 件 / 15     IMPS-1103 の足した文が LF-16 を指す（新しい要求の辺は無い —— FR-029 は既に指していた）
  FR-053   8 件 / 100 → 8 件 / 100
  GR-21    1 件 / 13 → 1 件 / 13（書いていない）
  SQ-9     2 件 / 7   WH-7  0 件 / 0   WT-8  3 件 / 5   —— 前後で同じ（升の中の列の名だけ）
  AM-3     2 件 / 6   AM-26 0 件 / 3   AV-2  0 件 / 9   AV-4  3 件 / 9 —— 前後で同じ
  PI-1     1 件 / 7   PI-39 0 件 / 10  WS-7  1 件 / 9 —— 前後で同じ
外部契約（GRS JSON・スキーマ・Agent API の名と型・MCP の道具の名と英語の説明）: 変わらない
画面の語・知らせの行: 変わらない
```

裁かれた行との突き合わせ（規則 02 の 1 節の注）: `IMPS-1103`・`IMPS-1104`・`IMPS-1823`・`S-135a`・`LF-16` で `docs/development-records/rulings.md` を引いた —— 当たるのは `JDG-4470`（`App Header` の入口の幅、`IMPS-1104`・`IMPS-1105`）だけで、幅の話なので本 CR の縦の文とぶつからない。

## 3. 変えない範囲

| 対象 | 理由 |
| --- | --- |
| `GR-21` の行と注 | `JDG-300` のとおりに動いている。替えるかは持ち主に問う |
| `IMPS-1104`・`IMPS-1823`・`LF-16` | `IMPS-1103` の文がこの 3 つを指すだけ。文は変えない |
| （2 版目で直した。7 節） | —— |
| `AM-28` の `table` の値 | 0 節の ③ の 4。`Agent API` の名 |
| `PI-37` の関数の名（`searchPanelAfterFilterEntry` ほか 6 つ） | `src/` の内部の名と同じ綴りであり、名の仕上げ（`CR-918` の W5）の範囲 |
| `docs/spec` のほかの「暦」（`published-entries.json` 20・`spec-ch5-01.md` 6 ほか、計 47 行） | 一覧が挙げたのは AI が読む `Agent API` の説明だけ。ほかは画面にも AI にも出ない仕様の文で、`JDG-3549` を当てる別の席に回す（数は 4 節） |

## 4. 数（実測）

- 予測: 表 +0、行 +0、UID +0、図 +0、場面 +0。書き換える表の行 4（`IMPS-1103`・`SQ-9`・`WH-7`・`WT-8`）、注 3 行足す（`IMPS-1103`）、段落 1（`WS-7` の段落）、原稿の文 6（`agent-api-members.json` 4・`published-entries.json` 2）。
- 実測（`git diff --stat 7239b7ca -- docs/spec`）: 9 ファイル、原稿 2・仕様 5・生成物 2。表の行は消した 4・足した 4（`git diff -U0 7239b7ca -- 'docs/spec/*.md' | grep -c '^+| [A-Z]\+-[0-9]'` と `'^-| …'` がどちらも 4）—— どれも同じ行 ID の書き換えで、新しい行 ID は 0。予測どおり。
- 検査 5〜10 の数: `tables=413  figures=33  rows=3862  uids=239` —— 前後で同じ。
- `npm run gen:check`: exit 0。
- `spec-graph-check`（`npm run check`）: 直す前（`integ/batch-4` `7239b7ca` の別の作業木）`FAILURES ABOVE -- red: 58`、直した後 `FAILURES ABOVE -- red: 58` —— 58 は基準のブラウザー `msedge` がクラウドに無い環境の赤（`CLAUDE.md` の 3.4）。検査 97 `below-unbuilt: 391 (held 391)`、検査 14（助言）134 → 134。
- 改名の後の検索（2026-12-27、`grep -rn` で `docs/spec` を引いた。用語集 `glossary.json` の改名の記録を除く）:
  - `scheduleUpdatedAt`: 1 → 0
  - `CommentBox.anchorDate`: 3 → 0。`anchorDate`（行の数）: 6 → 1（残るのは `LF-15` の 1 行 —— 0 節の ③ の 3）
  - `searchPanel`・`delayDiagnosisReport`・`resourceList` の表の名としての綴り: `AM-26`・`PI-39` で 0。残るのは `AM-28` の `table` の値（0 節の ③ の 4）、状態機械の `rung` の値（`state-machines.json`、`src/` と同じ内部の名）、画面の語の鍵（`display-words.json`）
  - `agent-api-members.json` の「暦」（「暦日」を除く）: 3 → 0。`docs/spec` 全体の行の数では 52 → 47（原稿 3 と、刷った `tbl-agent-api-members.md` の 2 行。`grep -rn 暦 docs/spec --include=*.md --include=*.json | grep -v 暦日 | wc -l`）
- `npx vitest run`（仕様の試験は原稿を読むので回した）: `Test Files  901 passed (901)` / `Tests  66608 passed | 52 expected fail | 24 skipped | 10 todo (66694)`。

## 5. コードの側で直す所（Implementer に渡す。本 CR は触らない）

| ファイルと行 | 今 | 直すこと |
| --- | --- | --- |
| `src/framework/dom-screen-surface/command-palette-drawing.ts:47` | `// Trap: … the band and title bars keep theirs (DFC-3862).` | 注が指す先を `IMPS-1103`（3 つの段）にする。値は変えない |
| `src/framework/dom-screen-surface/shared-styles-drawing.ts:123` | `entranceOuterHeightPx` の `// Spec: FR-029, LF-16, HF-19` | `IMPS-1103` を足す。値は変えない |
| `src/framework/dom-screen-surface/window-frame-drawing.ts:61` | タイトルバーの高さ `entranceOuterHeightPx()` | `// Spec:` に `IMPS-1103` を足す。値は変えない |
| `src/framework/dom-screen-surface/task-group-panel-drawing.ts:121`・`:169` | 格子の段 `entranceOuterHeightPx('S-243')` | 同上 |
| `src/adapter/input-command-translator/frame-drags.ts:96` | `isScrollbarThumbPress` は帯の印 `data-axis` だけを見る | `GR-21` の注のとおりなので今は直さない。❓1 の答えが「1 画面ぶん送る」なら、帯の押しとつまみの押しを分けて当てる |
| `tests/`（新しく） | 帯の押しを確かめる試験が無い | `GR-21` の注（押すだけでは動かず、引いた量だけ動く）を出荷ビルドで押す試験を足す（本 CR の 0 節の測りと同じ手順） |
| `src/entity/document-model/schedule/schedule-search.ts:54`・`:235`、`src/adapter/screen-renderer/search-panel.ts:243`、`src/adapter/screen-renderer/search-table-filters.ts:153`、`src/adapter/agent-api-endpoint/search-answer.ts:88` | 検索の行の内部の名 `anchorDate` | 内部の名を今の列の名に合わせて替える（`DFC-3861` の後半）。外には出ない |
| `tests/` の 16 ファイル（`grep -rln anchorDate tests`）と `tests/unit/uf-24-25.test.ts`・`uf-8-9-replace-document.test.ts`・`edit-calendar.test.ts` の `scheduleUpdatedAt` | 試験の題・注・局所の名の旧い名 | 上と同じ回に替える。`tests/unit/grs-json-converter/alpha-to-beta.test.ts` と `tests/fixtures/alpha/` は α の古い名を読む試験なので残す |

## 6. 再現

```
git fetch origin claude/project-thread-8ayvud
git checkout claude/project-thread-8ayvud
npm run gen:check
bash .claude/skills/spec-graph-check/check.sh
PYTHONIOENCODING=utf-8 python3 .claude/skills/spec-graph-check/induced.py FR-029 T-680 LF-16 FR-053 GR-21 SQ-9 WH-7 WT-8 AM-3 AM-26 AV-2 AV-4 PI-1 PI-39 WS-7
PYTHONIOENCODING=utf-8 python3 .claude/skills/spec-graph-check/impact.py LF-16
```

## 7. 2 版目（2026-12-27、PR 231 のレビューと BOSS-Coordinator の追加の 1 件）

土台は `integ/batch-4` の頭 `b3e30d29` を取り込んだ（merge `62006d80`）。

### 7.1 レビューの指摘

| 指摘 | 直したこと | 置き場 |
| --- | --- | --- |
| 高 1 | `Task Group Buttons` は枠の線を描かない（`shared-styles-drawing.ts` の `taskGroupControl` は `border:none`。出荷ビルドで測ると枠の線 0px、幅 13.328px、高さ 11.969px）。⇒ `IMPS-1103` の「枠の線を上下の隙間の内側に描く」をグリップとタイトルバーに限り、格子には「高さに枠の線を数えない」だけを当てた。`IMPS-1104` の 14.0006px を「タスクグループパネルの隅の入口」に限り（隅の入口は枠の線 1px、幅 13.969px を測った）、`Task Group Buttons` は枠の線を描かず、外形の幅に `S-235` を掛けた太さを 1 px に上げずに数える（16 × 0.6667 ＋ 2 ×（1 × 0.6667 ＋ 0.6667）＝ 13.3340px）と書いた。理由の注 2 行を足した | `spec-ch4-16.md` の 表 T-680 の `IMPS-1103`・`IMPS-1104` と注 |
| 中 1 | 「外形の縦は本要求が定めない」に「3 つの段を除いて」を足した。`Task Group Buttons` の格子の入口が上下にも `S-243` を保つ注を足した | `spec-ch4-16.md` の `IMPS-1103` の注 |
| 低 1 | 「上の 2 文の隙間」を「`S-141` と `S-243` の隙間」と書いた | 同上 |
| 中 2 | `LF-15` を今のスキーマとコードに合わせた —— 自由点の縦は `taskGroupTopOffsetPercent` ÷ 100（「`null` は 0.5」を外した。スキーマは自由点にこの値を必ず書かせる）、名は `dateTime`・`taskGroupId`・`snapPoint`・`snapPart`。吸着した線先は、タスクが 2 つ以上の帯に描かれても帯を選ばず、最初に描いた図形に立つ（`comment-box.ts` の `commentAnchorPointOf` が `targetPointOf(…, null)` を呼ぶ）。`AT-114` の注を「線先の自由点のタスクグループ（freePoint）。type が "freePoint" のときだけ書く」にした（`erd.json` の `meaning.ja` だけで、スキーマは動かない）。`SQ-8` も `AT-114` の前提に立っていたので、今のコード（`schedule-search.ts` の `leaderTaskGroupIdOf`）に合わせた。`LF-15` の升を引く試験 3 つの引用を同じ字にした | `spec-ch6-7.md` の `LF-15`、`erd.json`（`fig-erd-detail.md`）の `AT-114`、`spec-ch4-10.md` の `SQ-8`、`tests/contract/dfc-568-…`・`dfc-2911-…`・`tests/integration/schedule-drawing.sws.test.ts` |
| 低 2 | `AM-26` の文は変えない（AI が読む外の文。BOSS-Coordinator が次の GQA に入れる） | —— |

利用者のデータ: 失わない。スキーマは吸着の間 `taskGroupId` と `taskGroupTopOffsetPercent` を持たせない（`false`）ので、仕様の文を直しても、保存する値も読む値も変わらない。動きも変わらない。

### 7.2 追加の 1 件 —— 印の無い JSON は `RS-25`（`IMPS-2095`・`IMPS-2096`）

裁定の確かめ: `CR-905` の 0 節 ③ の 1（「キーの有る無しで判じる」）は、持ち主に問わずに決めたこと（覆してよい）であり、持ち主の裁定ではない。持ち主の `JDG-4699` は「β の GRS は先行 β のファイルを断り、変換器へ案内する」だけを決め、印の無い JSON の扱いを言わない（`JDG-4702`・`JDG-4704`・`JDG-4705` も言わない）。`rulings.md` を `grsJsonVersion`・`schemaVersionUtc`・`schemaVersion`・`RS-91`・`RS-25` で引いて、ほかに当たる裁定は無かった。⇒ 直した。

| 直したこと | 置き場 |
| --- | --- |
| `RS-91` は、`grsJsonVersion` を持たず `schemaVersionUtc`（先行 β の印）か `schemaVersion`（α の印）を持つ文書だけに告げる | `spec-ch4-15.md` の 表 T-660 の `IMPS-2095` と注、`notice-reasons.json` の `RS-91` の場面（`tbl-notice-reasons.md`） |
| 3 つの印のどれも持たない JSON は `RS-25` で拒む（`Agent API` の理由の区分は `schemaViolation`）。理由の注を足した —— 変換のページも同じファイルを「GRS JSON ではない」（`JCW-22`）と断るので、`RS-91` だと行き止まりになる | `spec-ch4-15.md` の `IMPS-2096`（題に「バージョンの印の無い文書」を足した） |

画面の文と外の名は増やさない（`RS-25` と `schemaViolation` は今ある）。⚠️ `AV-4` の `grsJsonVersionTooOld` の日本語の意味（「…か、文書が `grsJsonVersion` を持たない」）は AI が読む外の文なので変えず、直した文の案を BOSS-Coordinator に渡す。

### 7.3 コードの側で直す所（2 版目で増えた分）

| ファイルと行 | 今 | 直すこと |
| --- | --- | --- |
| `src/adapter/document-codec/json-codec.ts:339`・`:331` | `grsJsonVersion` が無ければ、いつも `RS-91`（`missingVersionFault` の最後の枝は「convert the file first」） | α か先行 β の印が無ければ、`RS-91` でなく `RS-25` で拒む（理由の文は「grsJsonVersion・schemaVersionUtc・schemaVersion のどれも無い」） |
| `tests/contract/cr-905-the-grs-json-version-is-a-semver-version.contract.test.ts:99` | 「a document with no version key at all is refused with RS-91」 | `RS-25` を期待する試験に直す（`IMPS-2096`） |
| `src/use-case/edit-document/search-jump.ts:92`〜`94` | 注が「AT-114 keeps the band of the snapped point」。ハイライトボックスに吸着した線先は飛ぶ先のタスクグループが `null` | 注を直す。⚠️ `SQ-8`（検索の行）はハイライトボックスに吸着した線先を箱の `AT-119` のタスクグループとし、飛ぶ道（`SJ-2`、「コメントボックスは `AT-114`」）は `null` とする —— 2 つの道が違う。`SJ-2` の升は試験 4 つが逐語で引くので本 CR では直さず、BOSS-Coordinator に知らせる |
| `src/entity/layout-engine/schedule-geometry/comment-box.ts:258` | 注「stands in the band the tip snapped in, else the first drawn」 | 「最初に描いた図形」に直す（`LF-15`）。動きは変えない |

### 7.4 数と検査（2 版目）

下の行は 2 版目の後に測った。

- 試験の引用（判定は変えない）: `tests/contract/cr-851-day-fields-a-tip-on-a-task-jump-and-the-prompt-base.contract.test.ts` の `AT_114_SNAPPED` を `AT-114` の新しい注の字にした。`tests/contract/t-233-reason-words-tell-the-row.contract.test.ts` の `RS-91` の指紋を `a69fa96e0fd17f7e` にした —— `RS-91` の場面を α か先行 β の印がある文書に狭めたので、語（「この文書は古い形式で書かれており…」と変換のページの案内）を場面と並べて読み、語が場面を今も正しく言うと確かめてから書いた。
- `impact.py`（2 版目の前 → 後）: `AT-114` 3 件 / 4 → 3 件 / 5、`AT-163` 2 件 / 2 → 2 件 / 3、`RS-91` 4 件 / 11 → 4 件 / 12。`LF-15`・`SQ-8`・`SJ-2`・`FR-073`・`T-660`・`RS-25`・`FR-029`・`T-680` は前後で同じ。`induced.py` の閉路は `FR-073`・`RS-91`（大きさ 2、値の行と規則を持つ要求の作法）だけで、`RS-91` の場面と `IMPS-2095` を 1 回で書いた。
- 検査 5〜10 の数: `tables=413  figures=33  rows=3862  uids=239` —— 前後で同じ。新しい行 ID は 0。
- `npm run gen:check`: exit 0。スキーマ（`grs-document.schema.json`）は動かない。
- `npm run check`: `FAILURES ABOVE -- red: 58`（クラウドに `msedge` が無い環境の赤）。検査 14（助言）134 → 134。
- `npx vitest run`: 1 回目 `Test Files  2 failed | 899 passed (901)`（上の 2 つの引用と指紋）。2 つを直して 2 ファイルを走らせ直し `Test Files  2 passed (2)` / `Tests  128 passed (128)`。

### 7.5 3 版目（Verifier の中 1 の続き）

- `IMPS-1104` の 1 文目を「`Task Group Buttons` を除く入口の枠の線の太さを `S-237` とすること」にした —— 2 版目で足した「`Task Group Buttons` に枠の線を描かない」と 1 文目が食い違わないようにした。新しい行 ID は 0。
- `npm run gen:check`: exit 0。`npm run check`: `FAILURES ABOVE -- red: 58`（`tables=413  figures=33  rows=3862  uids=239`）。`npx vitest run tests/unit/uf-71.test.ts tests/unit/cr-417-the-display-scale-draws-a-quarter-larger-at-100.test.ts tests/contract`: `Test Files  587 passed (587)` / `Tests  59918 passed | 52 expected fail | 15 skipped | 9 todo (59994)`。
- `AV-4` の `grsJsonVersionTooOld` の日本語の意味は、外の文なので本 PR では直さず、台帳に載せて BGQA116 で問う。
