# CR-876 —— 通知ボックスを黄色で塗る（明は薄い黄色、暗は濃い黄土）

> 状態: ⭐ **仕様を当てた（コードはまだ）**。2026-12-06 に PR 46 の Reviewer の指摘（M1・M2・m1〜m6）を当てた。 —— 2026-12-06、Projects の Designer のスレッド「通知の帯を黄色にする」（枝 `claude/project-thread-74j9i9`、develop `f20e75e0` から）。
> 当てる裁定: 持ち主の依頼（2026-12-06、「Notification でるだろ？ ヘッダーの下に。あれの色を変えたい。気づくように薄い黄色にしてくれ。ダークの場合は濃い黄色かな？」）と、スレッドの見本（今の帯と案 L1・L2・D1・D2 を並べた絵）から持ち主が選んだ「L1 薄い黄色 + D1 濃い黄土」（2026-12-06）。JDG の番号は統合役が台帳に記録するときに付ける。
> 新しい ID: `S-641`・`S-642`・`S-643`（表 T-236）と `NT-10`（表 T-037）。2026-12-06 に develop `f20e75e0` と開いている PR の枝（PR 23・28・31・38・40・41・42・43・44）で測った: S の最大はどれも `S-640`（`grep -o '"id": "S-[0-9]*"' docs/spec/_source/settings.json`、PR は `gh api repos/GoodRelax/gr-scheduler/pulls/<n>/files` の `settings.json` の差分で `"id": "S-6`）、`NT` の最大は `NT-9`（`grep -rn "NT-10" docs src tests` で 0 件）。CR の番号は、develop の最大が `CR-875` で、開いている PR が `CR-848`・`CR-849`・`CR-871` だけを使うので `CR-876`。

---

## 0. ⛔ 立ちどまって答える 3 つ

### 0.1 裁定の鎖（`rulings.md` を「通知の帯」「通知ボックス」「NT-9」「Notification Area」で引いた）

| 裁定・記録 | 何を決めたか | 本 CR との関係 |
| --- | --- | --- |
| 持ち主の依頼と見本の選び（2026-12-06） | 通知ボックスを、明るいテーマで薄い黄色（#fff8c5、枠 #d4a72c）、暗いテーマで濃い黄土（#4a3b00、枠 #8a6d00、字は明るい）にする | 本 CR が当てる |
| `JDG-4286`（BGQA12 問 1 の行 68） | 作法の語を「通知ボックスの幅 ／ Width of notification box」の向きに | 生かす —— `NT-10` の作法の語を「通知ボックスの色 ／ Color of notification box」と同じ形にした |

### ① この変更は `CH-` / `GL-` のどれを前へ進めるか

`GL-006`（`FR-076` の ORIGIN、通知を横断して揃える）。今の通知ボックスは地（`S-146`）と同じ色で塗られ、日程の上に溶けるので、立ったことに気づかれない。通知は `NT-1`・`NT-3a`・`NT-6` が「人に伝える」と約束したものであり、気づかれなければその約束が果たせない。

### ② レビュー観点のどの条項を当て、何が出たか

`docs/development-rules/07-review-standards.md` の **R1**（要求品質）と **`R2`**（規則の在り処が 1 つ）。
出たこと（`R2`）: 塗る規則は 表 T-037 の `NT-10` が持ち、値は 表 T-236 の `S-641`〜`S-643` が持つ。値の行の備考は規則を書き写さず、`NT-10` を名指すだけにした。
出たこと（R1、検証可能性）: 字のコントラスト比を実測して値の行に書いた（`TG-4` の 4.5 : 1）。暗いテーマの控えめな字は、今の `S-148` では通知ボックスの地に対し 4.21 : 1 で割るので、`S-643` を足した。
出たこと（OKPN / OMPV）: 足した 3 行はどれも色 1 種類だけを取り、明と暗の 2 つの値はテーマの列が分ける（表 T-236 のほかの行と同じ形）。`GRS JSON` のキー・`Agent API` の名は作らない。用語集の名は `NT-10` の作法の名 `notificationBoxColor` 1 つで、色の 1 種類だけを指す。

### ③ 持ち主に**問わずに決めた**こと（**覆してよい**）

1. ⭐ **枠の色 `S-642` は、見本で見せた値（明 #d4a72c、暗 #8a6d00）のままにした。** 地（`S-146`）との比は 明 2.24 : 1、暗は 360 の色相で最小 3.55 : 1。枠は入れ物の縁であり、操作できる要素の見分けにも中身の理解にも要らないので、`NFR-007` の `TG-5` の外（WCAG 2.1 の 1.4.11）と読み、その根拠を `S-642` の備考に書いた。今の枠（`S-149`、明 1.36 : 1）より濃くなる。Reviewer もこの読みを認めた（PR 46 のレビューの「枠の判断」）。
2. ⭐ **暗いテーマの控えめな字（次の手段の字）を #d9c98a にした（`S-643`）。** 見本の D1 で見せた値である。今の `S-148`（#9aa1ab）は通知ボックスの地に対し 4.21 : 1 で `TG-4` を割る。明は `S-148` と同じ #5b6068（5.87 : 1）。
3. ⭐ **色は通知ボックスだけに当て、問いの面（`NT-7`、`Confirmation`）と `Import Report`（`U-62`）には当てない。** 持ち主が名指したのは「ヘッダーの下に出る Notification」である。
3a. ⭐ **`NT-8` の消す入口は、入口の色（`S-150`・`S-149`）のままにした。** 明では入口の地が通知ボックスの地とほぼ同じ（1.005 : 1）になるが、入口は自分の語で見分けられる。`NT-10` に 1 文で書いた。
4. ⭐ **通知の理由（`NT-1` の拒否、`NT-5` の注意付き）で色を分けない。** すべての通知を同じ黄色で塗る。`NT-5` が求める拒否との見分けは本 CR の外である（今も色では分けていない）。
5. ⭐ **テーマ色の色相（`TH-`）に追随させない**（hue の列は「—」）。追随すると黄色でなくなる。モノクロ（`S-74`、`FR-041`）では、表 T-236 のほかの「—」の行と同じく彩度 0 の灰になる（明 #e2e2e2、暗 #252525）。そのときも文字は 13.43 / 12.86 : 1、次の手段の文字は 4.71 / 7.23 : 1 で `TG-4` を満たすので、`S-641` と `S-643` の備考に書いた。
6. ⭐ **`display-words.json` の `notices` に `NT-10` の作法の語（「通知ボックスの色」／ "Color of notification box"）を足した。** 生成器（`npm run words`）が、表 T-037 の全行に語を求めるため。作法の語は通知の理由が `NT-10` を名乗るときだけ画面に出るが、`NT-10` を名乗る通知は無いので、画面には出ない。語の形は `JDG-4286`（「通知ボックスの幅 ／ Width of notification box」）に従った。⭐ 用語集（`glossary.json`）の `xGroup: "notices"` に `NT-10` の行（鍵と名 `notificationBoxColor`）を足した。持ち主が「通知ボックスの色 / Color of notification box でOK。notificationBoxColor でもいい。NDD基準に合致するほうで選べ。」と答えた（2026-12-06）。2 つは択一ではなく、`NT-9` が作法の語「通知ボックスの幅 ／ Width of notification box」と用語集の名 `notificationBoxWidth` を対で持つのと同じ形で、両方を使う。名は NEIM（持ち主の物 + 属性）で読め、色は単位を持たないので単位を付けない（07 の R2 の Naming）。
7. ⭐ **通知を出す場所の呼び名は、用語集どおり「通知ボックス」にした。** 草案は「通知の帯」と書いたが、`NT-9` の作法の語と `JDG-4286` が「通知ボックス」と呼び、「帯」は仕様で別の物（タスクグループの帯 `S-164` ほか）に使われるので、Reviewer の指摘（M2）で揃えた。

---

## 1. 対応

| # | 直すこと | 仕様の ID | 置き場 |
| --- | --- | --- | --- |
| 1 | 新しい行: 通知ボックスの地の色（明 #fff8c5、暗 #4a3b00） | 表 T-236 の `S-641` | `docs/spec/_source/settings.json` |
| 2 | 新しい行: 通知ボックスの枠の色（明 #d4a72c、暗 #8a6d00） | 表 T-236 の `S-642` | 同 |
| 3 | 新しい行: 通知ボックスの控えめな文字の色（明 #5b6068、暗 #d9c98a） | 表 T-236 の `S-643` | 同 |
| 4 | 新しい行: 通知ボックスの地を `S-641`、枠を `S-642`、字を `S-147`、次の手段の字を `S-643` で塗る | `FR-076` の 表 T-037 の `NT-10` | `docs/spec/spec-ch4-16.md` |
| 5 | `NT-10` の作法の語 | `notices` | `docs/spec/_source/display-words.json`（生成: `src/adapter/screen-renderer/display-words.json`） |
| 5a | `NT-10` の用語集の行（`notificationBoxColor`） | `xGroup: "notices"` | `docs/spec/_source/glossary.json`（生成: `studies/82-anms-ndd-apply-plan/glossary-review/` の 2 つ） |
| 6 | 変更履歴に 1 行 | — | `docs/development-records/changelog.md` |

## 2. 影響（`impact.py` と `induced.py` で測った。7 節に再現の手順）

```
誘導部分グラフ（FR-076 S-146 S-147 S-148 S-149 T-037 T-236）: 種 7 / 7、種の間の辺 1、閉路 0
外部契約（GRS JSON・Agent API・画面の語）: 変わらない。S-641〜S-643 は表 T-236（文書に保存しない）
生成: tbl-settings.md（3 行）、tbl-row-id-prefixes.md と source-relations.json（数）、display-words.json（語 1 つ）
```

## 3. 消すもの（旧 → 新）

無し。

## 4. 数（予測 → 実測）

測り方: `bash .claude/skills/spec-graph-check/check.sh` の 1 節の数と、検査 27 の `prefixes/rows walked: spec` を、当てる前（develop `f20e75e0`）と後で比べた。

| 数 | 予測 | 当てる前 | 当てた後 | 当たり |
| --- | --- | --- | --- | --- |
| tables | 変わらない | 400 | 400 | 当たり |
| figures | 変わらない | 30 | 30 | 当たり |
| rows | +4（`S-641`・`S-642`・`S-643`・`NT-10`） | 3588 | 3592 | 当たり |
| uids | 変わらない | 232 | 232 | 当たり |
| 行 ID の登録簿（spec） | +4 | 5485 | 5489 | 当たり |

検査の赤: 当てる前は `58` だけ（クラウドに `msedge` が無い）。当てた後は `58`・`66`・`85`。`66` は、`src/` の入力（生成した `src/adapter/screen-renderer/display-words.json`）に触れた CR が `perf-pending.md` に載っていない、という赤で、コミットの題の `CR-876` を読むのでコミットの後に出る。`perf-pending.md` は統合役の台帳なので、6 節の行を統合役に頼む。`85` は、成果物の入力（`display-words.json` の生成物）が変わったのに版が動いていない、という赤で、版の bump は統合役の仕事なので本 CR では動かしていない。検査 37 の新しい組（表 T-037 の `NT-10` と語）は、行と語を読み合わせてから `--write-baseline` で 1 行足した（`T-037 NT-10`）。⚠️ 検査の基準線は統合役の持ち物である —— 外すと PR の上で 37 が赤になるので残した。統合役が取り込むときに、この 1 行を読み合わせて残すか取り直すかを決める。検査 11 の重なり（`NT-10` と `S-641` の理由の文）は、`S-641` の備考を `NT-10` を指す形に直して 0 にした。

## 5. 継ぎ目（コード）と試験 —— 別の席（Implementer）に回す

| 置き場 | 直すこと |
| --- | --- |
| `src/framework/dom-screen-surface/dom-screen-surface.ts` の `PAINT_ROW`・`PAINT`・`STYLE.notice`・`STYLE.noticeNextStep` | `noticeGround: 'S-641'`・`noticeRule: 'S-642'`・`noticeQuiet: 'S-643'` を足し、`STYLE.notice` の `background` と `border` を、`STYLE.noticeNextStep` の `color` を替える。`--gr-*` の変数を出す所に 3 つを足す |
| モノクロ（`S-74`） | 表 T-236 の「—」の行と同じく彩度 0 になることを確かめる（`hued`） |
| `NT-8` の消す入口（`entryStyle()`） | 替えない（地 `S-150`、枠 `S-149` のまま） |
| `STYLE.noticeNextStep` と、それを共有していたほかの面（`Import Report`・`Difference Review`、`open-modals-drawing.ts`） | 型を分ける —— `STYLE.noticeNextStep` は通知ボックスだけが使い、`S-643` で塗る。`Import Report` と `Difference Review` は新しい `STYLE.reportNextStep`（`S-148`）を使い、色は今のまま |
| 試験（新） | 下の Gherkin |

試験の場面（Gherkin）:

- Given 明暗テーマが `'light'`、When 通知が立つ、Then 通知ボックスの地は #fff8c5、枠は #d4a72c、次の手段の字は #5b6068。
- Given 明暗テーマが `'dark'`、When 通知が立つ、Then 通知ボックスの地は #4a3b00、枠は #8a6d00、次の手段の字は #d9c98a。
- Given テーマの色相を 214 以外に変えた、When 通知が立つ、Then 通知ボックスの地は変わらない。
- Given 問いの面（`NT-7`）が開いている、Then その面の地は `S-641` ではない。
- Given `isThemeMonochrome`（`S-74`）が `true`、When 通知が立つ、Then 通知ボックスの地は `S-641` を彩度 0 にした色（明 #e2e2e2、暗 #252525）。
- Given 通知が立っている、Then `NT-8` の消す入口の地は `S-150`、枠は `S-149`。
- Given 明暗テーマが `'dark'`、When `Import Report`（`U-62`）か `Difference Review`（`U-61`）が次の手段の文字を描く、Then その文字の色は `S-148`（#9aa1ab）のままで、`S-643` ではない —— `S-643` は通知ボックスの中だけに当てる（`NT-10`）。

## 6. 台帳（統合役に頼む文）

| 台帳 | 行 |
| --- | --- |
| `rulings.md` | 持ち主の依頼（2026-12-06）—— 逐語「1つ小さい案件追加してくれ。Notifiationでるだろ？ ヘッダーの下に。あれの色を変えたい。気づくように薄い黄色にしてくれ。ダークの場合は濃い黄色かな？ 簡単なサンプルを見せろ。」と、見本の選び「L1 薄い黄色 + D1 濃い黄土」（示した案: L1 + D1（推奨）／ L1 + D2 鮮やかな黄 #d9a800 に黒い字 ／ L2 #fff1a8 + D1）。着地先 `S-641`・`S-642`・`S-643`・`NT-10`。状態 仕様に適用済、コードは未。⭐ 作法の語「通知ボックスの色 ／ Color of notification box」と用語集の名 `notificationBoxColor` は `JDG-4286`（「通知ボックスの幅 ／ Width of notification box」、`notificationBoxWidth`）の形に従い、持ち主が承けた —— 逐語「通知ボックスの色 / Color of notification box でOK。notificationBoxColor でもいい。NDD基準に合致するほうで選べ。」（2026-12-06）。読み: 2 つは択一ではなく対で使う（作法の語は画面の語、`notificationBoxColor` は用語集の鍵と名）。⭐ 当てる席が問わずに決めたこと: `CR-876` の ③ |
| `perf-pending.md` | 次の番号で —— `CR-876`（通知ボックスの色の設定 3 行と作法の語 1 つ。生成器が `src/adapter/screen-renderer/display-words.json` に語を 1 つ足しただけで、毎フレームの仕事は変わらない）／ `fdcfcb6b` と本 CR の直しのコミット ／ `src/adapter/screen-renderer/display-words.json` |
| 検査の基準線 | `.claude/skills/spec-graph-check/dictionary-table-pairing.txt` の `T-037 NT-10 0a50cbaf692512e4` —— 本 CR が `--write-baseline` で足した。読み合わせて残すか取り直すかを決める |
| `defects.md` | 無し |

## 7. 測り方の再現

```bash
bash .claude/skills/spec-graph-check/check.sh
PYTHONIOENCODING=utf-8 python .claude/skills/spec-graph-check/impact.py FR-076
PYTHONIOENCODING=utf-8 python .claude/skills/spec-graph-check/impact.py S-146
PYTHONIOENCODING=utf-8 python .claude/skills/spec-graph-check/induced.py FR-076 S-146 S-147 S-148 S-149 T-037 T-236
# コントラスト比: WCAG 2.1 の相対輝度の式で、表 T-236 の値の組を測った
```
