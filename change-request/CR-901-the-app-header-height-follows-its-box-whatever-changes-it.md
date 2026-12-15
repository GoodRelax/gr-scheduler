# CR-901 —— `App Header` の高さは、何が変えても箱の高さに追従する

> 状態: ⭐ **仕様を当てた（コードはまだ）**。 —— 2026-12-15、Projects の Designer のスレッド「ヘッダーの高さの変化に追従する仕様を書く」（枝 `claude/project-thread-9wzh1n`、develop `71bc6a756` から）。
> 起こり: GQA BGQA71（`docs/development-records/owner-qa/closed/goodrelax-qa-b71-header-height-remeasure.md`）。オーナーの方針 `JDG-4688`（高さが変われば、何が変えたかを問わず追従する）と、問 1 の答え `JDG-4689`（a: 起動時に 1 度測り、起動の後は `App Header` の箱を `ResizeObserver` で見張る。書いた直後の問い合わせはやめる）。
> 当てない物: `JDG-4690`（タスクグループパネルの上の操作の帯の高さ、浮遊するコマンドパレットの帯の幅と高さ、`Scrollbars` の太さ）は、Windows の Edge で測った後の別の CR が当てる。本 CR は `Scrollbars` の太さを起動時のままと書く。
> 当てる方針: `JDG-2127`（実装済みの振る舞いを変えるので、オーナーが裁定した —— `JDG-4689`）と `JDG-2071`（仕様書が正）。画面の語・`GRS JSON`・`Agent API`・MCP の名を作らず、変えない。
> 新しい ID: `CR-901` と場面 `SCN-130`〜`SCN-133`。2026-12-15（UTC 22:50 ごろ）に develop `71bc6a756` と、リモートの枝 `claude/*` のすべてで `git grep` して測った —— CR は `CR-900`、場面は `SCN-129` まで使う。
> 測った命令: `for r in $(git branch -r | grep -v HEAD); do git grep -ohE 'CR-9[0-9]{2}' $r -- docs change-request; done | sort -t- -k2 -n -u | tail -1` と、同じ形で `'SCN-[0-9]+'` を `docs/spec` に。

---

## 0. ⛔ 立ちどまって答える 3 つ

### ① この変更は `CH-` / `GL-` のどれを前へ進めるか

`GL-003`（ぬるサク）。ズームのフレームごとの `App Header` の高さの問い合わせ（配置の計算をその場でやり直させる読み）を消す。BGQA71 の初版で、クラウドの Chromium のズームの 1 フレーム約 29 ms のうち約 1 ms だった。
あわせて、ブラウザーの文字の大きさの設定を変えた閲覧者の画面で、`App Header` がタスクグループパネルに重なる穴（地の文字 24px で 11.2 CSS px）を閉じる。

### ② レビュー観点のどの条項を当て、何が出たか

`docs/development-rules/07-review-standards.md` の **R1b**（文の決まり・EARS・重複と競合・完全性）と **R5**（パフォーマンス、フロントエンド）と **R4 のグリッチ**（知らせの前と後で区画が食い違う間）。

- 出たこと（R1b、競合）: `IMPS-1759` は「起動時に確定させる」だけを書き、コードは中身を書くたびに高さを問い合わせていた。`IMPS-2055` の「書き込みの後に読まない」の考え方とも食い違っていた。⇒ `IMPS-1759` に起動の後の追従を書き、`IMPS-2055` に `App Header` の高さの読み方を足した。
- 出たこと（R1b、`Scrollbars` との同居）: `IMPS-1759` は `App Header` の高さと `Scrollbars` の太さを 1 行で持つ。⇒ 行を割らず、追従は `App Header` の高さだけに当たると ⚠️ で書いた（`JDG-4690` の CR が `Scrollbars` を扱うとき、同じ行を直す）。
- 出たこと（R1b、契機の全数）: 表 T-078 は「本表に無い契機でフレームを起こしてはならない」と書く。見張りの知らせで起こすフレームの契機が表に無かった。⇒ `FT-3`（画面の寸法の変化）に `App Header` の高さを数え、気づくのは `DomScreenSurface`（`CP-38`）だと書いた。コードは今も `onAppHeaderHeightMeasured` → `loop.resize` で同じ道を通る。
- 出たこと（R1b、EARS）: 1 文に 1 つの動作になるよう、見張る・確定させ直す・組み直すを 3 つの文に分けた。指示代名詞を使わず、指す物の名を書いた（規則 07）。
- 出たこと（R1b、完全性・境界）: 区画が使う高さは `S-116`（56 px）を上限とする（`IMPS-1758`）。箱の高さが 56 px を超えたときは、追従しても区画は 56 px のまま。⇒ RATIONALE に ⚠️ で書いた。測った最大（地の文字 24px）は 40.2 px で、上限に届かない。
- 出たこと（R4 グリッチ）: 箱の高さが変わったフレームと、知らせを受けて区画を組み直したフレームのあいだ、`App Header` と下の区画が 1 フレーム食い違いうる（BGQA71 の見込み、約 16 ms。測っていない）。⇒ 場面は「次に描くフレームで合わせる」と書いた。
- 出たこと（R5）: 知らせを受けて読む高さは、ブラウザーが配置を済ませた値なので、その場の配置の計算を起こさない。⇒ `IMPS-2055` に書いた。
- 出たこと（外に出る名）: 画面の語・`GRS JSON`・`Agent API`・MCP の名は作らず、変えない。⇒ オーナーの裁定は要らない。

### ③ 持ち主に**問わずに決めた**こと（**覆してよい**）

1. ⭐ **場面の合否の幅を 0.5 CSS px 未満にした。** BGQA71 の測りでは、どの倍率・窓・地の文字でも差は 0.00 だった。小数の CSS px の高さ（40.2 など）を区画にそのまま使うので、0 ちょうどを求めると閲覧環境の丸めで落ちうる。1 CSS px の半分を幅にした。
2. ⭐ **場面を 4 つにした。** 依頼の 3 つ（文字の大きさの設定・倍率・窓の大きさ）に、`IMPS-2055` に足した「中身を書いた直後に読まない」を確かめる `SCN-133`（ズームの 5 刻み）を足した。BGQA71 の問 1 の a の速さの利点を確かめる場面が他に無いため。
3. ⭐ **`FT-3` に新しい契機の行を足さず、`FT-3` の「気づくもの」の欄に注を足した。** `App Header` の高さは区画を決める画面の寸法の 1 つであり（`ScreenRegions` の入力）、コードも窓の大きさの変化と同じ `resize` の道を通る。新しい行（`FT-7`）を立てると、`IMPS-1259`（画面の寸法の変化を操作に数える）と `UF-161`（寸法が変われば全体表示を解き直す）が新しい行を指さないまま残る。
4. ⭐ **`UF-71`（`DomScreenSurface` の `dom-screen-surface.ts`）を持ち主のままにした。** BGQA71 の問 1 の a の表の「持ち主は今の `DomScreenSurface` のまま」に従った。見張りの仕組みのために新しいユニットを立てない。
5. ⭐ **起動時の 1 度目の読みは、今のまま `BO-1` の前に同じ処理の中で読む。** 最初の 1 枚を出す前は描いた物が無く、`IMPS-2055` の「描いた直後」に当たらない。

---

## 1. 対応

| # | 直すこと | 仕様の ID | 置き場 |
| --- | --- | --- | --- |
| 1 | 起動の後も `App Header` の箱を見張り、箱の高さが変わったら何が変えたかを問わず高さを確定させ直し、区画を組み直す。要因を挙げて測り直す作りにしない。`Scrollbars` の太さは起動時のまま | 表 T-447 の `IMPS-1759` | `docs/spec/spec-ch4-09.md` |
| 2 | 帯の高さは、起動時の値と、起動の後に確定させ直した値 | 表 T-447 の `IMPS-1777` | `docs/spec/spec-ch4-09.md` |
| 3 | RATIONALE に、追従の理由（地の文字 24px で 11.2 CSS px の重なり）と `S-116` の上限の ⚠️ | `FR-051` の RATIONALE | `docs/spec/spec-ch4-09.md` |
| 4 | `App Header` の高さを中身を書いた直後に読まない。見張りの知らせを受けたときに読む。前と違うときだけ `FT-3` としてフレームを起こす | 表 T-743 の `IMPS-2055` | `docs/spec/spec-ch4-17.md` |
| 5 | `App Header` の高さも画面の寸法に数え、`DomScreenSurface` が見張りで気づいてシェルへ知らせる | 表 T-078 の `FT-3` | `docs/spec/spec-ch5-02.md` |
| 6 | ヘッダーの高さを起動時に測り、起動の後は箱を見張って知らせる | 表 T-075 の `UF-71` | `docs/spec/spec-ch5-01.md` |
| 7 | 場面 `SCN-130`〜`SCN-133` | UC-007 | `docs/spec/08-10-test.md` |
| 8 | 変更履歴に 1 行 | — | `docs/development-records/changelog.md` |

## 2. 影響（`impact.py` と `induced.py` で測った。7 節に再現の手順）

- `induced.py FR-051 NFR-002 FT-3 UF-71 T-447 T-743 T-078 NFR-011 BO-1` —— 種 9 のうち 9 が仕様の物、種の間の辺 9、**閉路 0**（1 つずつ書いてよい）。
- 種を広げた `induced.py IMPS-1759 IMPS-1777 IMPS-2055 FT-3 UF-71 FR-051 NFR-002 NFR-011 BO-1 HS-8 IMPS-1758 SC-3 SCN-129` —— 閉路 1（`FR-051` ↔ `HS-8`、値の行と規則の要求の作法の閉路）。本 CR は `HS-8` を直さない。
- `impact.py T-447` —— 表を指す要求は `FR-051`・`FR-052`、2 次は 14。どれも `IMPS-1759` の「起動時に確定させる」を写していない。
- `impact.py T-743` —— 表を指す要求は `FR-109`・`NFR-002`・`NFR-014`。`IMPS-2061` が `IMPS-2055` の読み直しの時機を指すが、本 CR が足したのは `App Header` の高さの段落だけで、点の下の読み直しの文は変えていない。
- `impact.py T-078`・`FT-3` —— 指す所は `NFR-002`・`NFR-010` と 5.5 の 3 か所。`FT-3` の契機の名（画面の寸法の変化）は変えていない。
- 裁定との突き合わせ: `rulings.md` を `IMPS-1759`・`IMPS-1777`・`IMPS-2055`・`FT-3`・`UF-71` で grep した。当たるのは `JDG-4689` だけで、本 CR はその裁定を当てる。`HS-8`（2 段を高さに数えない、地の文字が大きいと 2 段が切れうる）は追従と食い違わない。
- 試験: `tests/contract/dfc-753-a-first-header-height-of-zero-is-reported.contract.test.ts` が `IMPS-1759`・`IMPS-1777` を `// Spec:` で指す（文は引かない）。`tests/unit/cr-892-imps-2055-the-part-under-the-pointer-is-read-at-the-next-paint.test.ts` が `IMPS-2055` を指す（文は引かない）。

## 3. 消すもの（旧 → 新）

| 旧 | 新 |
| --- | --- |
| `IMPS-1759` の「起動時に環境から確定させること」だけ | 起動時に確定させ、起動の後は箱を見張って追従する（`Scrollbars` の太さは起動時のまま） |
| `IMPS-1777` の「確定させる値（`IMPS-1759`）のまま」 | 同じ文に「起動時に確定させた値と、起動の後に確定させ直した値である」を足した |
| `UF-71` の「ヘッダーの高さを測って知らせ」 | 「ヘッダーの高さを起動時に測り、起動の後は `App Header` の箱の大きさを見張って高さが変わるたびに測って知らせ（`IMPS-1759`）」 |

## 4. 数

新しい表 0、新しい図 0、新しい行 0、新しい UID 0。直した行 5（`IMPS-1759`・`IMPS-1777`・`IMPS-2055`・`FT-3`・`UF-71`）、直した RATIONALE 1（`FR-051`）、新しい場面 4（`SCN-130`〜`SCN-133`）。

## 5. 試験（Implementer と Verifier へ）

- `SCN-130` —— e2e は、Chromium の `Page.setFontSizes`（CDP）か、宿主の地の文字の大きさの変更で、ブラウザーの文字の大きさの設定の代わりにできる（BGQA71 の `hdr.cjs` は地の文字を変えて測った）。Edge の設定の「フォントサイズ」で確かめる手順は BGQA71 の「手元の Edge で確かめる手順」の 6 にある。
- `SCN-131` —— ブラウザーの倍率は、Chromium の中で `devicePixelRatio` とページの領域の大きさの変更で代わりにできる（BGQA71 の `zoom.cjs`）。
- `SCN-132` —— 窓の大きさ（BGQA71 の `window.cjs`）。
- `SCN-133` —— 単体試験で、`App Header` の中身を書く処理の中で `App Header` の要素の `getBoundingClientRect` が呼ばれないことと、見張りの知らせで高さが前と同じなら `resize` を起こさないことを確かめる。
- 今の `dfc-753` の試験（最初の高さ 0 も 1 度だけ知らせる）は、見張りに移した後も守る。

## 6. 検査の赤と、統合役に頼む基準線

PR の本文に書く。本 CR は基準線に行を足さない。

## 7. 再現の手順

```bash
bash .claude/skills/spec-graph-check/check.sh                  # 直す前と後
PYTHONIOENCODING=utf-8 python .claude/skills/spec-graph-check/induced.py FR-051 NFR-002 FT-3 UF-71 T-447 T-743 T-078 NFR-011 BO-1
PYTHONIOENCODING=utf-8 python .claude/skills/spec-graph-check/impact.py T-447 T-743 T-078 FR-051 NFR-002
```

## 8. 台帳に書いてほしい文（Integrator へ）

- `handoff.md`: 「`CR-901`（`JDG-4689`）の仕様を当てた。コードの波（`DomScreenSurface` の `reportHeaderHeight` を `ResizeObserver` の知らせに移し、中身を書いた直後の問い合わせを消す）が次。`JDG-4690` の 3 つの値は、Windows の Edge で測った後の別の CR」
- `rulings.md` の `JDG-4689` の最後の欄: 「指示 —— BGQA71 の a を当てる CR が当てる」を「`CR-901` が仕様に当てた（2026-12-15）。コードはまだ」に。
