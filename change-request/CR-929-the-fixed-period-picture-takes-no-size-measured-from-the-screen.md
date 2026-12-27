# CR-929 —— 期間を固定した絵は、画面から測った寸法を使わない（`DFC-3594`）

> 状態: ⭐ **仕様を当てた（コードは変えていない —— 4 節を Implementer が直す）**。 —— 2026-12-27、Projects の Designer のスレッド「書き出しの絵のずれの仕様を決める」（枝 `claude/project-thread-om1wil`、`integ/batch-5` から）。
> 当てる裁定: `JDG-3290`（固定した絵が `devicePixelRatio` でずれる不具合は直す —— 固定した絵の区画は DOM から測った寸法を入力にしない）・`JDG-1627`（期間の絵にスクロールバーの分を残さない）。不具合: `DFC-3594`。
> 下書きの出どころ: `CR-853`（下書き）の 0 節 ③ の 6 と 4 節の `I-9`。本 CR はその 2 つだけを当てる。`CR-853` のほかの行には触れない。
> 新しい ID: 表 T-206 の `S-655`（保存しない定数。鍵の名を持たない）と、場面 `SCN-187`。CR の番号・`S-655`・`SCN-187` は、2026-12-27 に `origin` の開いている PR の頭と `integ/batch-5` を見て、使われていないことを確かめた（`SCN-183`〜`SCN-186` は `CR-927` の枝が使う）。
> 外に出る名: 足さない・変えない（画面の語・`GRS JSON` の鍵・`Agent API` の名と説明に触れない）。

---

## 0. ⛔ 立ちどまって答える 3 つ

### 0.1 裁定と不具合の鎖

| 裁定・不具合 | 何を決めたか | 本 CR との関係 |
| --- | --- | --- |
| `JDG-3290` | 書き出しは 2 本立てのまま。固定した絵の `devicePixelRatio` での 0.33px のずれ（`DFC-3594`）は直す —— 固定した絵の区画は DOM から測った寸法を入力にしない | 本 CR が当てる |
| `JDG-1471` | どの PC でも同じ絵 | 生かす —— 本 CR の目的 |
| `JDG-1627` | 期間で書き出す絵は最後の行の下で終える。画面の余白もスクロールバーの分も含めない（スクロールバーの太さは OS で違う） | 生かす —— 同じ理由を右の帯にも当てる（0 節 ③ の 2） |
| `DFC-3594` | `App Header` の高さを DOM から測るので、`devicePixelRatio` 1.5 で 868 か所が縦に 0.33px ずれる | 本 CR が仕様の側を閉じる |
| `CR-901`（`IMPS-1759`・`IMPS-2084`・`IMPS-2086`） | 画面は `App Header` の高さ・`Scrollbars` の太さ・格子の高さを要因を問わず測って追従する | 生かす —— 画面はそのまま。期間の絵だけが測った値を使わない |

### ① この変更は `CH-` / `GL-` のどれを前へ進めるか

`GL-004`（WYSIWYG、`FR-080`）の期間の絵の側 —— 表 T-241 の `IX-12` の目的（同じ文書から毎回同じ絵を出す）を、ブラウザーの倍率・OS の倍率・宿主の地の文字についても満たす。

### ② レビュー観点のどの条項を当て、何が出たか

`docs/development-rules/07-review-standards.md` の **R1b**（食い違い）と **R3**（一意に読める）、**R2 の OKPN・OMPV**（`JDG-3223`・`JDG-3224`）、規則 02 の 1 節の 2（`impact.py` と `induced.py`）。

OKPN・OMPV（足した 1 つのデータの要素 `S-655` に当てた）: `S-655` は「期間を固定しているときの絵の `App Header` の帯の高さ（px）」という 1 つの意味だけを持つ（OMPV）。画面の帯の高さ（`IMPS-1759` が測る値）と上限の `S-116` とは別の行であり、同じ値を 2 つの名で持たない（OKPN）。`S-655` は鍵の名を持たない保存しない定数なので、`GRS JSON` に新しい鍵は出ない。

出たこと 1: 表 T-076 の `EP-1` は「帯の高さを画面のまま保つ」と書き、`IX-16` が期間の絵にも表 T-076 を当てる。⇒ 期間の絵の帯を定数にすると `EP-1` と食い違うので、`EP-1` に期間の絵の例外を 1 行書き、規則の持ち主を `IX-13` にした。

出たこと 2: 期間の絵が画面から測った値を使う所は `App Header` の高さだけではない（`src/framework/single-html-shell/export-scene.ts` の `spanExportViewOf` が `environment` をそのまま渡す）。

| 測る値 | 仕様の行 | 期間の絵への効き方 | 変わる要因 |
| --- | --- | --- | --- |
| `App Header` の高さ | `IMPS-1759` | 帯より下の全部の縦の位置と、絵の高さ（`IX-15`） | `devicePixelRatio`（28.67〜29.24px）・宿主の地の文字（16px で 29、24px で 40.2px） |
| `Scrollbars` の太さ | `IMPS-2084` | `Task Group Lanes` の幅、つまり 1 日の幅と横の全部の位置（`IX-13`） | ブラウザーの倍率（Edge・OS 175 % で 30〜7 CSS px） |
| タスクグループボタンの格子の高さ | `IMPS-2086` | 今は絵に効かない（`LF-16` の余白は最後のタスクグループの下にだけ足され、期間の絵はその上で切る） | 宿主の地の文字・ブラウザーの倍率 |
| `Command Palette` の帯 | `IMPS-2085` | 効かない —— `IX-13` が閉じた状態として扱う | —— |

⇒ `JDG-3290` の読み「DOM から測った寸法を入力にしない」は 3 つすべてに当たるので、本 CR は 3 つを 1 つの行（`IX-13`）で閉じる。`DFC-3594` の測りで横がずれなかったのは、測りの Chromium がスクロールバーの太さを変えなかったからであり、Windows の Edge では変わる（`IMPS-2084` の注）。

### ③ 利用者に**問わずに決めた**こと（**覆してよい**）

1. ⭐ 期間の絵の `App Header` の帯の高さは **29px** の道具の定数（表 T-206 の `S-655`）とする —— `CR-853` の 0 節 ③ の 6 のまま。29px は今の作りが `devicePixelRatio` 1 と 2、地の文字 16px で測る値なので、ふつうの環境の絵は今と変わらない。
2. ⭐ 期間の絵の `Scrollbars` の太さは **0** と置く —— 絵は `Scrollbars` を描かず（`EP-10`）、下の帯は `JDG-1627` が既に切った。右の帯だけを残す理由が無い。⚠️ このため、期間の絵の `Task Group Lanes` は今より右へ広がり（今の環境の太さの分。多くは 8〜15px）、1 日の幅が少し広がる。代わりに太さの下限 `S-205`（8px）を置く案もあるが、何も描かない帯を残すので採らなかった。
3. ⭐ 期間の絵の格子の高さは `LF-16` の式で求める（画面から測らない）—— 今は絵に効かないが、効くように変わったときに測った値が入らないようにする。

---

## 1. 対応

| # | 直すこと | 裁定 | 仕様の ID |
| --- | --- | --- | --- |
| 1 | 期間の絵の区画と割り付けに、画面から測った値（`App Header` の高さ・`Scrollbars` の太さ・格子の高さ）を入れない | `JDG-3290`・`DFC-3594` | `FR-025` の 表 T-241 の `IX-13` |
| 2 | 期間の絵の `App Header` の帯の高さを道具の定数 29px にする | `JDG-3290`（0 節 ③ の 1） | 表 T-206 の `S-655`（新）・`IX-13` |
| 3 | 期間の絵の `Scrollbars` の太さを 0 と置く | `JDG-1627`・`JDG-3290`（0 節 ③ の 2） | `IX-13` |
| 4 | 期間の絵の格子の高さを `LF-16` の式で求める | `JDG-3290`（0 節 ③ の 3） | `IX-13` |
| 5 | `EP-1` の「帯の高さを画面のまま保つ」に、期間の絵の例外を書く | —— | `FR-080` の 表 T-076 の `EP-1` |
| 6 | 場面を 1 つ足す | —— | `SCN-187` |

## 2. 前 / 後

### 2.1 表 T-241 の `IX-13`（`spec-ch4-14.md`）—— 1 文目の後に足した

前: （なし）

後:

> `GRS` は、期間の絵の区画と割り付けに、画面から測った値を入れないこと —— 画面から測る値とは、`FR-051` の 表 T-447 の `IMPS-1759` の `App Header` の高さ、`IMPS-2084` の `Scrollbars` の太さ、`IMPS-2086` のタスクグループボタンの格子の高さである。
> ⭐ 測った値はブラウザーの倍率・OS の倍率・宿主の地の文字で変わるので、入れると同じ文書から違う絵が出る（`DFC-3594`。利用者が `JDG-3290` で直すと定めた）。
> `GRS` は、期間の絵の `App Header` の帯の高さを、`_assets/tbl-settings.md` の 表 T-206 の `S-655` とすること。
> `GRS` は、期間の絵の `Scrollbars` の太さを 0 と置くこと —— 絵は `Scrollbars` を描かず（表 T-076 の `EP-10`）、`Task Group Lanes` の下の帯を絵から切るのと同じく（`IX-15`）、右の帯も空けない。
> `GRS` は、期間の絵のタスクグループボタンの格子の高さを、`05-07-design.md` の 表 T-221 の `LF-16` の式で求めること。
> ⚠️ 画面の区画と、期間を固定していないときの絵（`FR-080`）は、今どおり画面から測った値で組む。

⚠️ `FR-055` の 表 T-367 の `FX-3`（全体表示の横）は `IX-13` の「置き方」（期間の両端の日の列を `Task Group Lanes` の両端に合わせる）だけを借りる。足した行は「期間の絵の」と限ったので、画面の全体表示には当たらない。

### 2.2 表 T-076 の `EP-1`（`spec-ch4-14.md`）—— 「帯の高さを画面のまま保つこと」の後に足した

> ⚠️ 全体表示期間を固定しているときの絵（`FR-025` の 表 T-241 の `IX-12`）は、帯の高さを画面から取らず、`IX-13` のとおり `_assets/tbl-settings.md` の 表 T-206 の `S-655` とする。

### 2.3 表 T-206 の `S-655`（`_source/settings.json` → `_assets/tbl-settings.md`）—— 新しい行（`S-226` の後）

| 行 ID | 値 | 既定 | 備考 |
| --- | --- | --- | --- |
| S-655 | 全体表示期間を固定しているときの絵（`FR-025` の 表 T-241 の `IX-12`）の、`App Header` の帯の高さ | 29px | 規則は `IX-13`。画面と固定していない絵は読まない。29px の出どころ（`devicePixelRatio` 1 と 2、地の文字 16px）と、測ってはならない理由（1.25 で 28.8px、1.5 で 28.67px、0.8 で 29.24px）。`S-116` の下限 32px より低い。保存しない |

### 2.4 `08-10-test.md` の `SCN-187`（`UC-017` の `SCN-45` の後）

```gherkin
  @UC-017.OK @FR-025
  Scenario: SCN-187 全体表示期間を固定した文書は、ブラウザーの倍率・OS の倍率・宿主の地の文字によらず、同じ絵をエクスポートする（CR-929）
    Given 文書は全体表示期間を 2026-03-02 から 2026-03-29 に固定している
    And 作成者は、次の 7 つの組で GRS を開いている —— OS の倍率 100 % とブラウザーの倍率 50 %・80 %・100 %・125 %・150 %・200 %、OS の倍率 150 % とブラウザーの倍率 100 %
    And 宿主の地の文字は 16px と 24px のどちらかである
    When 作成者は、どの組でも、SVG と PNG でエクスポートする
    Then 透かしの層を除いた SVG は、どの組でも、どの地の文字でも、1 バイトも違わない
    And PNG の幅と高さは、どの組でも、どの地の文字でも同じである
    And 絵の `App Header` の帯の高さは、どの組でも `S-655` の 29px である
    But GRS は、絵の区画に、画面から測った `App Header` の高さと `Scrollbars` の太さを使わない
```

## 3. 影響

```
外部契約     無い（画面の語・GRS JSON の鍵とスキーマ・Agent API・MCP の名と説明に触れない。S-655 は鍵の名を持たない保存しない定数）
仕様の他の行 IX-13・EP-1 を指す行は impact.py で見た（当てる前 IX-13: 要求 4 件 / 参照 8 か所、EP-1: 要求 3 件 / 参照 12 か所。当てた後 IX-13: 5 件 / 10 か所、S-655: 2 件 / 3 か所）。
             文を変える必要のある行は無かった（FX-3 は 2.1 節の注のとおり）。induced.py の閉路は、当てる前は EP-1 ↔ S-225 ↔ S-226 の 1 つ（本 CR は S-225 / S-226 を変えない）、
             当てた後は IX-13 ↔ S-655 が増えた。どちらも値の行が持ち主を指す決まりの形で、IX-13 と S-655 は同じ 1 回で書いた
生成物       _assets/tbl-settings.md（npm run gen:settings。541 行）・_assets/tbl-row-id-prefixes.md（gen:prefixes）・_source/source-relations.json（gen:relations。数だけ）
絵           期間を固定した絵だけが変わる —— 横は Task Group Lanes が右の帯の分だけ広がる。縦はふつうの環境では変わらない
試験         4 節
毎フレーム   変わらない（期間の絵はエクスポートの時にだけ組む）
```

## 4. Implementer が直す所と試験

直す所（コード。本 CR の枝では触れていない）:

1. `src/framework/single-html-shell/export-scene.ts` の `spanExportViewOf` —— 区画を組む `environmentForRegionsOf(...)` に渡す `environment` を、`appHeaderHeight` ＝ `S-655`（29）・`scrollbarThickness` ＝ 0 にする。`layoutFromSchedule(...)` の `environment.taskGroupControlsHeightPx` は `undefined` にする（`LF-16` の式 `taskGroupControlLatticeHeightPx()` だけが効く）。`// Spec:` に `S-655` を足す。
2. `S-655` の定数を、ほかの保存しない定数と同じ形（`NOT_STORED_…` に行 ID を鍵にして値を置く）で 1 か所に置く。
3. 期間を固定していない絵（`screenExportViewOf`）と画面（`IMPS-1759`・`IMPS-2084`・`IMPS-2086`）は変えない。

試験:

| # | 置き場 | 確かめること |
| --- | --- | --- |
| T-1 | `tests/unit/uf-241-export-scene.test.ts` に足す | `environment` の `appHeaderHeight` を 28.67・29・29.24・40.2、`scrollbarThickness` を 0・8・15・30、`taskGroupControlsHeightPx` を `undefined`・大きい値と変えても、期間の絵の `regions` と `layout` が同じで、`regions.appHeader.height` が 29、`Task Group Lanes` の右端が `S-81` の幅 − `canvasPadding`（`S-56`）である |
| T-2 | 同じファイル | 期間を固定していない絵は、今どおり `environment` の値で組む（`appHeaderHeight` を変えると `regions` が変わる）—— 画面側を壊していないこと |
| T-3 | e2e（`SCN-187`） | 7 つの組（`deviceScaleFactor` とブラウザーの倍率）と地の文字 16px / 24px で、透かしの層を除いた SVG の sha256 がすべて同じ、PNG の幅と高さが同じ。手順は `studies/78-scaling-strategy/sweep-app-export.mjs` の `FIXED=1`（直した後は `result-app-export-fixed.json` の `svgHash` が全行で同じになる）。⚠️ e2e の全体は Integrator に頼む |
| T-4 | 今ある試験を走らせ直す | `tests/contract/w3-t3-export-span-picture-and-chooser-line.test.ts`・`w3-t4-a-saved-export-span-draws-one-picture.test.ts`・`cr-690-the-fit-span-fields-and-the-fixed-fit.test.ts`・`cr-909-fr-383-names-do-not-overlap.test.ts`、`tests/system/w3-t1-the-export-span-picture.test.ts`・`w3-t2-file-and-picture-clauses.test.ts`・`press/press-b4-picture-and-file-exports.test.ts`。⚠️ 右の帯を 0 にすると 1 日の幅が変わるので、期間の絵の座標を数で持つ期待値は動く —— 動いた数は `IX-13` の式から求め直し、試験を弱めない |

## 5. 台帳（Integrator が書く）

| 台帳 | 行 |
| --- | --- |
| `defects.md` | `DFC-3594` の状態を `仕様待ち` から「直し待ち —— 仕様は `CR-929` が当てた（`IX-13`・`S-655`）」へ。対策の欄に「`Scrollbars` の太さも 0 と置き、格子の高さも測らない（`CR-929` の 0 節 ②）」を足す |
| `rulings.md` | `JDG-3290` の着地先に「`DFC-3594` の側は `CR-929` が当てた（`IX-13`・`EP-1`・`S-655`）」を足す。状態の欄は `CR-853` のほかの行が残るので変えない |
