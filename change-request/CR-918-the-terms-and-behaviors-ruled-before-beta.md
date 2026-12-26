# CR-918 —— β の前に、決めたのに入っていない用語と振る舞いを入れる（段 1: 画面・AI・頁に見える言葉 22 件、段 2: 仕様の文 31 件）

> 状態: ⭐ **段 1 の頭を当てた**（振る舞いの要求 3 件と、形の名の書き直し）。画面の語と仕様の文の改名は、1.3 節の波で Implementer が当てる。段 2 は 4 節。 —— 2026-12-26、Projects の Designer のスレッド「β 版の前にそろえる用語の案を作る」（枝 `claude/project-thread-7whtup`、PR 181 の頭 `c323aacb` から。develop は `4771f1b4`）。
> 決まり: オーナーは「連休中のβ版リリース前に用語は統一する。」と答えた（BGQA89 の問 7）。言い換えの文と、決まりが 2 通りに読める所は BGQA92・BGQA93・BGQA96 で聞いた。
> 新しい ID: 表 T-050 の `CD-7`、表 T-662 の `IMPS-2107`、場面 `SCN-174`〜`SCN-182`。退けた ID: 表 T-102 の `P-15`。当てる前（2026-12-26、`c323aacb` の木）に、新しい 5 つの ID がどこにも書かれていないことを `grep -rn` で確かめてから当てた。`SCN-177`〜`SCN-182` はレビューの後に足し、同じ確かめ（本枝の木と `change-request/`）をしてから当てた。`CR-918` は BOSS-Coordinator が渡した番号で、開いている PR と `change-request/` に同じ番号が無いことを同じ日に確かめた。
> 下書き: `/mnt/project-files/b-terms-before-beta/cr-draft-terms-before-beta.md`（波の名簿・残す語・数の元）。

---

## 0. ⛔ 立ちどまって答える 3 つ

### 0.1 裁定の鎖

| 裁定・答え | 何を決めたか | 本 CR との関係 |
| --- | --- | --- |
| BGQA89 の問 7（2026-12-25） | 連休中の β の前に用語を統一する | 本 CR を起こした |
| BGQA92 の問 1・2・3・5・8 の a（2026-12-26） | PUR-1 の文、紹介ページの 2 文と見出し、PNG と SVG の欄の名 `grs-built-at`、「デモ版」「コマンドライン版」を残す | 1.3 節の波 W3 |
| BGQA92 の問 4 の答え | 古い名前は、衝突や混同の恐れが無くなるまで別の用語に使い回さない | 規則 07 の付録 A.2 と道具の直しは別の CR（4 節の #15・#28・#29 と同じ CR） |
| BGQA93 の問 1 の a | 〇 の名は「円」。先に表 T-269 の `PK-5` を「白抜きの円」「塗りの円」に直す | 波 W1 |
| BGQA93 の問 2 の a | 設定パネルの欄の名 15 か所を、凍結の外として β の前に直す | 波 W2 |
| BGQA93 の問 3 の a ／ BGQA96 | 名は単数（見出しの名）。区分の名とまとめる名は複数。スキーマの説明は今のまま。単数と複数の食い違い 8 件 | 波 W1・W2、4 節の #32・#33 |
| BGQA93 の問 4 の b ／ BGQA96 の問 1 の a | 「の」を含む名のうち 13 を直す（命名規則・MSPDI の要素名・バージョンのキー・名は体を表す ほか 9）。「名は体を表す」は規則 07 の NEIM と同じ考えとして使う | 波 W1・W2 |
| BGQA96 の問 2 | 「Clear the Milestone's Actuals」はオーナーの確かめ待ち | 今の文のまま残す |
| `JDG-4789` | PNG と SVG に GRS のバージョンを書くのを β 版の前に入れる（BGQA89 の問 5 の b） | 波 W3（`vite.config.ts` の `grs-built-at`） |
| `JDG-4791` | 「日程データ」「日程表」を、承認済みの 2 か所も含めて β 版の前にそろえる（BGQA89 の問 7） | 段 2（仕様と用語集。4.1 節の ③ の 1 の行）、波 W3（頁） |
| `JDG-4814` | PUR-1 の「日程表」を「スケジュール」、「日程データ」を「スケジュールデータ」に（BGQA92 の問 1 の a） | 段 2（`spec-ch1-3.md` の `PUR-1`） |
| `JDG-4815` | 紹介ページの 2 文で、ファイルを落とす先を「GRS」と書く（BGQA92 の問 2 の a） | 波 W3（`docs/about/index.html`） |
| `JDG-4816` | 紹介ページの「単一 HTML の日程表エディタ」を「スケジュールエディター」に（BGQA92 の問 3 の a） | 波 W3（`docs/about/index.html`） |
| `JDG-4818` | PNG と SVG のバージョンの欄の名を `grs-built-at` にそろえる（BGQA92 の問 5 の a） | 波 W3（`vite.config.ts`） |
| `JDG-4821` | 「デモ版」「コマンドライン版」は残す語に足す（BGQA92 の問 8 の a） | 波 W1（1.2 節の残す語） |
| `JDG-4826` | 〇 の名は「円」。先に表 T-269 の `PK-5` を「白抜きの円」「塗りの円」に直す（BGQA93 の問 1 の a） | 波 W1（`PK-5` と 1.2 節の 〇 の行） |
| `JDG-4827` | 設定パネルの欄の名 15 か所を、凍結の外として β 版の前に直す（BGQA93 の問 2 の a） | 波 W2 |
| `JDG-4829` | 「の」を含む名を表の推奨どおりに直し、4 つを新しい名にする（BGQA93 の問 4 の b） | 波 W1（BGQA93 の問 4 の 4 つの名） |
| `JDG-3261` | MSPDI から帯の付いた日時が来たら、帯を落として取り込む | 1 節の 1（`IMPS-764`）、波 W4a |
| `JDG-3613` | 持ち越した要素の位置のキーは、指す実体を消すとき同じ命令の中で前の実体へ書き換える | 1 節の 2（`CD-7`）、波 W4b |
| `JDG-3565` | テンプレートから始めるときも `id` を毎回ランダムに作る | 1 節の 3（`IMPS-2107`）、波 W4c |
| `JDG-3311` | `shapeKind` を `taskShape` と `milestoneShape` に分ける。`Task.milestone` だけがマイルストーンかどうかを言う | 1 節の 4（コードは既に分けた形） |

### ① この変更は `CH-` / `GL-` のどれを前へ進めるか

- `CH-1`・`GL-008` —— 1 つの物を 1 つの語で呼ぶ（NEIM・OKPN）。画面と頁と AI に見える語が、用語集と仕様の語と同じになる。
- `CH-10`・`GL-004` —— MS Project が書く日時を拒まずに取り込み（`IMPS-764`）、タスクを消しても MSPDI に書き戻す持ち越しの要素の並びが崩れない（`CD-7`）。
- `GL-004` —— テンプレートから始めた 2 つの文書が同じ `id` を持たないので、合流（`MG-12`）が別の物を同じ物と取り違えない（`IMPS-2107`）。

### ② レビュー観点のどの条項を当て、何が出たか

規則 07 の NDD（NEIM・OKPN・OMPV・改名の手順 A.2）、規則 07 の文の決まり（代名詞を使わない・主語と動詞・受け身）、R2（互換性とバージョン）、規則 02 の 1 節の 2（`impact.py` と `induced.py`、2 節に結果）。

- 出たこと（仕様が裁定に遅れていた）: `JDG-3311` の 2 つのキーはスキーマと用語集とコードに入っていたが、仕様の文 9 か所が `TaskVisual.shapeKind` と書いていた。`IV-22` の規則（「`shapeKind` が `'milestone'` であることと…一致する」）は、今のコード（`schedule-invariants.ts` の `IV-22`）と食い違っていた。⇒ コードの形に仕様を合わせた（裁定 `JDG-3311` がその形を決めている）。
- 出たこと（試験が仕様の文を一字一句で持つ）: 3 本の契約の試験が `IV-22`・`MG-8`・`SQ-14` の古い文を引いていた。引用を新しい文に直し、`IV-22` の 2 文目を確かめる 1 行を足した（試験は弱めていない）。
- 出たこと（外に出る名）: 段 1 の頭は、画面の語・`GRS JSON`・スキーマの説明・`Agent API`・MCP の名を変えない。`IV-22` の知らせの語（`display-words.json`）は新しい規則でも合うので変えない（検査 37 の指紋だけが動く）。

### ③ 持ち主に**問わずに決めた**こと（**覆してよい**）

1. 決定 1 ⭐ **段 1 の頭（本 PR）は、要求の文だけを書く。** 名の改めは、道具（`tools/apply_glossary_renames.py`・`tools/apply_contract_renames.py`）が仕様と原稿と試験を一度に書き換えるので、原稿の行と試験の引用を同じ巡で着地させる（規則 02 の 3.5）ために、1.3 節の波で Implementer が当てる。
2. 決定 2 ⭐ **`JDG-3613` の規則は、表 T-050（削除の連鎖）に `CD-7` として足した。** 消す実体を指す位置のキーの書き換えは、消す命令が一緒に起こすことなので、連鎖の表が持つ。
3. 決定 3 ⭐ **`JDG-3261` の規則は `IMPS-764` の後ろに足した。** `GRS JSON` の日時は今までどおり帯を許さない（Chapter 6.2）。帯を落とすのは交換相手（MSPDI）から読むときだけ。
4. 決定 4 ⭐ **`MG-8` は、外れた形のキーを消して新しい種類の既定の形を置く、と書いた。** 前の文は「`null` へ戻す」で、2 つのキーに分けた後の形では言えない。今のコード（`import-document.ts` の `styleFollowingMilestone`）がこの形で動く。
5. 決定 5 ⭐ **表 T-102 の `P-15`（`shapeKind` の値 `'milestone'`）を退けた。** `taskShape` は 4 値で `'milestone'` を持たない。`retired.py` に席を焼いた。
6. 決定 6 ⭐ **`TaskVisual` を `TaskStyle` に直したのは、`shapeKind` と同じ行の所だけである。** `CD-1`・`DU-1`・`IV-23` の `TaskVisual` は、`TaskStyle` を `Task` の `grs.style` に入れ子で持つ形（`JDG-3699`）と文の意味が合わないので、名だけ替えずに 4 節の段 2 に残した。
7. 決定 7 ⭐ **場面 `SCN-174`〜`SCN-182` は自動の場面とした**（`@manual` を付けない）。試験は波 W4 の Implementer が書く。
8. 決定 8 ⭐ **`JDG-3311` の「`IV-22` は要らなくなる」は、`IV-22` を 2 つのキーの形に書き直して残すと読んだ。** `GRS JSON` は `taskShape` と `milestoneShape` を同時に持てるので、`Task.milestone` と食い違う形を断る規則が要る。Agent API の断りの理由 `milestoneShapeMismatch` は名も意味も今のまま。
9. 決定 9 ⭐ **MSPDI の日時の小数秒は扱わない。** `JDG-3261` は帯だけを裁いた。今の動き（秒まで読み、秒より下を読み捨てる）を W4a は変えない。小数秒をどう読むかは未決の問いとして残す。
10. 決定 10 ⭐ **帯を落として読んだ日時は、帯を書かずにエクスポートする（`IMPS-764`、表 T-033 の `EX-4`・`EX-7` の例外）。** `GRS JSON` の日時は帯を持てず（Chapter 6.2）、スキーマは凍結なので、元の帯を文書に残す所が無い。帯を書き戻したいときは、別の裁定が要る。
11. 決定 11 ⭐ **タスクの既定の形 `'rectangle'` の持ち主を `AT-100`（`erd.json` の日本語の意味）にした。** `AT-101` が `'diamond'` を持つのと対にした。スキーマの英語の説明は凍結なので変えない。`MG-8` は `AT-100`・`AT-101` を指す。

---

## 1. 対応（段 1 の頭）

| # | 直すこと | 仕様の ID | 置き場 |
| --- | --- | --- | --- |
| 1 | MSPDI の帯付きの日時を、帯を落として読む（`JDG-3261`） | `IMPS-764` | `docs/spec/spec-ch4-11.md` |
| 2 | 持ち越した要素の位置のキーの書き換え（`JDG-3613`） | 表 T-050 の `CD-7` | `docs/spec/spec-ch4-04.md` |
| 3 | テンプレートの `id` を作り直す（`JDG-3565`） | 表 T-662 の `IMPS-2107` と注 1 行 | `docs/spec/spec-ch4-15.md` |
| 4 | `shapeKind` を `taskShape`・`milestoneShape` に（`JDG-3311`） | `IV-22`・`MG-8`・`G-1`・`IMPS-1879`・`SQ-14`・`ND-1` の注・`IMPS-1122` と注・表 T-102 の `N-1`・`P-10`・`P-16`・`P-17`、`P-15` を退ける、接頭辞 `SH` の意味 | `spec-ch1-3.md`・`spec-ch4-01.md`・`spec-ch4-10.md`・`spec-ch4-13.md`・`spec-ch4-16.md`・`spec-ch6-7.md`・`_source/glossary-tables.json`・`_source/row-id-prefixes.json`・`.claude/skills/spec-graph-check/retired.py` |
| 5 | 場面 9 本 | `SCN-174`・`SCN-181`（`UC-010`）・`SCN-175`・`SCN-177`〜`SCN-180`・`SCN-182`（`UC-023`）・`SCN-176`（`UC-018`） | `docs/spec/08-10-test.md` |
| 6 | 試験の引用 3 本 | `IV-22`・`MG-8`・`SQ-14` の文 | `tests/contract/cr-586-*.test.ts` 2 本、`tests/contract/cr-760-clauses.ts` |
| 7 | 生成物 | 接頭辞の数（`CD` 6 → 7、`P` 22 → 21）、表 T-102 | `_assets/tbl-glossary.md`・`_assets/tbl-row-id-prefixes.md`・`_source/source-relations.json`・`studies/82-anms-ndd-apply-plan/glossary-review/` の生成物 2 本 |
| 8 | 変更履歴 | 1 行 | `docs/development-records/changelog.md` |

### 1.1 場面（Gherkin、`08-10-test.md` に当てた）

```gherkin
  @UC-010.OK @FR-054
  Scenario: SCN-174 MSPDI の日時が UTC からの差の帯を持っていても、帯を落としてインポートする（CR-918）
  @UC-010.OK @FR-054 @FR-057
  Scenario: SCN-181 帯を落としてインポートした日時は、帯を書かずにエクスポートする（CR-918）
  @UC-023.OK @FR-032
  Scenario: SCN-175 持ち越した要素が指すタスクを消すと、同じ命令の中で位置のキーが前に残るタスクを指す（CR-918）
  @UC-023.OK @FR-032 @FR-021
  Scenario: SCN-177 位置のキーを書き換えた持ち越しの要素は、前に残るタスクのすぐ後に書き戻る（CR-918）
  @UC-023.OK @FR-032
  Scenario: SCN-178 前に残るタスクが無いとき、持ち越しの要素は位置のキーを失い、一覧の先頭に来る（CR-918）
  @UC-023.OK @FR-032
  Scenario: SCN-179 持ち越しの要素が指すタスクを動かしても、位置のキーは変わらない（CR-918）
  @UC-023.OK @FR-032
  Scenario: SCN-180 担当を消して割当が一緒に消えると、持ち越しの割当の要素は前に残る割当を指す（CR-918）
  @UC-023.OK @FR-032 @FR-021
  Scenario: SCN-182 位置のキーを失った持ち越しの要素は、タスクの一覧の先頭に書き戻る（CR-918）
  @UC-018.OK @FR-027
  Scenario: SCN-176 テンプレートから 2 度始めた文書は、同じ `id` を 1 つも持たない（CR-918）
```

本文の `Given`・`When`・`Then` は `08-10-test.md` が持つ。

### 1.2 残す語（keep）と、誤って当たる語（波 W1 が `G` を当てる前に keep に入れる）

| 前の名 | 残す語・当てない語 |
| --- | --- |
| 版 | α 版・β 版・最新版・先行 β 版・デモ版・コマンドライン版（BGQA92 の問 8）。版数・完成版・版以下・版元・基準版・命名確定版・設定値確定版は 1 つずつ読む（「2012 年版」「UUID 版 4」は残す、`JDG-4658`） |
| 暦 | 暦日（51）。西暦（11）・暦年（7）は当てない |
| 文書の暦 | 「暦」より先に当てる（長い方を先に） |
| ボックス | マイルストーンの形 box の名だけを「箱」に。チェックボックス・通知ボックス・サンドボックス・行ボックス・コメントボックス・ハイライトボックスは当てない |
| 予定の表示 ／ 実績の表示 | 予定の表示切替・実績の表示切替（アイコンの名）は当てない |
| マーカー | マーカー径・マーカー全体・独立マーカー・未着手マーカー・今マーカーは 1 つずつ読んで「マーク」の名にする |
| Plan ／ Actual | 英語の文の Plan（79）・Actual（31）は語 plan・actual の名なので当てない。欄の名だけ |
| フィルタ | 語 filterIcon の日本語の名「フィルタ」を先に「フィルター」にしてから当てる |
| 〇 | 「円」。先に表 T-269 の `PK-5` を「白抜きの円」「塗りの円」に直す。「円筒」は当てない |

### 1.3 波（Implementer が当てる。段 1 の頭は本 PR の頭）

| 波 | 中身（下書きの 0 節の段 1 の行） | 触るファイル | 前提 |
| --- | --- | --- | --- |
| W1 名の改め（`G`） | #2・3・7・10・11・12・14・15・16・19・20・21（仕様の文の 5 か所）・22。BGQA93 の問 4 の 4 つの名（`namingRules`・`mspdiElementNames`・`versionKeys`・`descriptiveNames`）と `workingTimeIcon`。表 T-269 の `PK-5`。表 T-102 の `P-14` の値の綴り（`'endpointSpan'` → スキーマの `'dumbbell'`、`JDG-3696`・`JDG-3711`）と `P-16` の並び（今 8 つ → スキーマの 15 個）も名と一緒に直す。単数の名（`Highlight Boxes`・`Annotations` の表と本文。`U-1` は段 2 で済んだ）。`record` の後に `apply`、文の中の所（下書きの `dry-run-places.txt`）を 1 つずつ読む | `docs/spec/**/*.md`（生成物を除く）、`docs/spec/_source/` の `glossary.json`・`glossary-tables.json`・`display-words.json`・`icons.json`・`settings.json`・`state-machines.json`・`row-id-prefixes.json`・`image-to-grs-json-prompt.ja.md`、`tests/**/*.ts` の引用、生成物（`npm run gen`） | 本 PR |
| W2 凍結の約束の欄の名（`C` と手） | #1・8・9・13 と BGQA93 の問 4 の 8 つ（`dayWidthPx`・`fitDayRangeType`・`fitDayRange`・`viewTimeZone`・`isPlanBarVisible`・`isActualBarVisible`・`isTaskGroupGridLinesVisible`・`pinnedTaskGroupIds`）、#2・3 の `isBaselineOutlineVisible`、K-77 の「Dependency Lines」→「Dependency Line」（`JDG-3375`） | `glossary.json` の `documentSettings` の群、`display-words.json` | W1 の後（同じ `glossary.json`）。`C` の 5 段目は版を自分で上げるので、Agent API の CR（`CR-919` の予定）と 1 回の `apply` にまとめるか、順に走らせるかを Integrator と決める |
| W3 頁 | 紹介ページ・ダウンロードページ・README-ja・SECURITY.md・プロンプトの説明。BGQA92 の問 1〜3 の文、「日程表」「日程データ」、版、暦、長音、価値のことば（#19・20）、英語の「Delay Diagnostics」（#21）、PNG と SVG の欄 `grs-built-at`（BGQA92 の問 5、入れる時期は BGQA89 の問 5） | `docs/about/index.html`（ja と `EN_TEXT`、台本の CSP の指紋）、`docs/download/index.html`、`README-ja.md`、`SECURITY.md`、`docs/guides/schedule-to-grs-json/prompt-ja.md`、`vite.config.ts`（`grs-built-at` を入れるとき） | 本 PR。⚠️ README-ja の版の行は検査 86 が字面で読む |
| W4a 帯付きの日時 | `IMPS-764`、`SCN-174`・`SCN-181`。直す所は `mspdi-codec.ts` の `columnValueOf` と `readColumns`（日時の欄）。書き出しは決定 10（帯を書かない）。時刻だけの欄（`xsd:time` の `FromTime`・`ToTime`）の帯は、裁定が「日時」だけを言うので範囲の外。小数秒は決定 9 のとおり変えない | `src/adapter/document-codec/mspdi-codec.ts` と試験 | 本 PR |
| W4b 持ち越した要素の位置 | `CD-7`、`SCN-175`・`SCN-177`〜`SCN-180`・`SCN-182`。消す命令: `deleteTask`・`deleteTaskGroup`（`CD-2`）・`deleteResources`・`deleteUnreferencedResources`・`deleteAssignment`、`CD-6` の全削除（`task-group-tree-entrances.ts`）、連鎖で割当が消える `CD-1`・`CD-5`。⚠️ Calendar を消す命令は無い（`edit-calendar.ts` にも無い）ので、`CD-7` の Calendar の部分は今は通る道が無い。開くときに使えない日付のタスクを落とす `document-intake.ts` の `withTaskSubtreesDropped` は `deleteTask` を通るので一緒に直る。合流の `MG-11`（`merge-schedules.ts`）が同じ道を通るかを確かめ、通らなければ `src/use-case/merge-schedules/` も触る | `src/use-case/edit-document/`（と、要れば `src/use-case/merge-schedules/`）と試験 | 本 PR |
| W4c テンプレートの `id` | `IMPS-2107`、`SCN-176`。DFC-3584 を閉じる。`Uuid` を指す 8 つの値をすべて書き換える: `TaskGroup.parentTaskGroupId`・`Task.grs.taskGroupId`・`HighlightBox.firstTaskGroupId`・`HighlightBox.lastTaskGroupId`・`LeaderTarget.taskGroupId`・`LeaderTarget.highlightBoxId`・`documentSettings.pinnedTaskGroupIds`・`documentSettings.scrollPosition.topEdgeTaskGroupId`（今のテンプレートはボックスを持たないが、テンプレートが変わっても崩れないように）。テンプレートはページを読むたびに 1 回だけ読まれるので、`startupTemplateDocument` で作り直せば足りる | `src/framework/single-html-shell/single-html-shell.ts`（`startupTemplateDocument`）と試験 | 本 PR |
| W5 中の名と値（手） | 段 2 で後に回した行（4.2 節）。外に出る語かは下の表。`G` は `docs/spec` と原稿と試験の区切られた名だけを書き換え、`src/` の識別子と面の名の文字列は書き換えないので、W1 に入れず手で当てる。① #8・#9 面の名 `Difference Review` → `Difference Review Dialog`、`Confirmation` → `Confirmation Message`（表 T-103 の `U-61`・`U-55`、表 T-109 の `面`、仕様の文、`display-words.json` の `surfaces`、`data-role`、`JDG-3363`・`JDG-3364`・`JDG-3369`）。⚠️ 表 T-747 の `NK-5` の名（確認 ／ Confirmation）は画面に出るので変えない。② #6 `taskGroupArea` の族 → `taskGroupLanes` の名（`JDG-3349`・`JDG-3361`）。③ #14 `laneHeights`・`packedLanesOf` ほかの `lane` → Stack Tier の名（`JDG-3377`）。④ #10 `frame-drags.ts` の溝の `lane` → Scroll Track の名（`JDG-3367`）。⑤ #11 `TaskGroupExpander` → タスクグループボタンの名（`JDG-3368`）。⑥ #16 `planActualState` の族と `plan-actual-state.ts` → `progressStatus` の名（`JDG-3461`）。`CR-919` のコードが入った後に、中の識別子だけを改める。検索の答えのキー `planActualState`（AI に届く）を `progressStatus` に改めるのは `CR-919` が持つ（BGQA97 の「決まったこと」の表）。⑦ #1 `S-236` の 0.625 を定数 38 個と保存する値に畳み、`S-236` を退ける（`JDG-3277`） | ① `src/` 6 本（`open-modals.ts`・`open-modals-drawing.ts`・`dom-screen-surface.ts`・`screen-renderer.ts`・生成物 `display-words.json`・`icon-roster.json`）、試験 27 本、`docs/spec/_source/glossary-tables.json`・`display-words.json`、仕様の文 6 本（`spec-ch4-08`・`09`・`11`・`13`・`14`・`16`）。② `src/` 41 本 181 か所、試験 189 本 557 か所（大小の綴りを含めて `grep -rhioE taskGroupArea` で数えた）。③ `src/entity/layout-engine/schedule-layout/schedule-layout.ts` 1 本（`lane` の族 約 80 か所）。④ `src/adapter/input-command-translator/frame-drags.ts` 1 本 4 行。⑤ `src/adapter/screen-renderer/screen-renderer.ts`・`task-group-panel.ts`、試験 2 本。⑥ `src/` 21 本、試験 23 本、`published-entries.json`・`display-words.json` の鍵 `planActualStates`・仕様 `UT-13`・`UF-127` の file 名。⑦ `docs/spec/_source/settings.json`、`src/` の生成物と `screen-regions.ts` ほか 6 本、試験 28 本 | W1 の後。⑥ は `CR-919` のコードの後（①・⑥ は W1 と同じ `glossary-tables.json`・`display-words.json`・仕様の文を触る）。②〜⑤ はほかの波と同じファイルを触らないので、W1 と並べてよい。⑦ は描く寸法が丸めで少し変わるので、Integrator の性能と見た目の確かめ（GT-2）を伴う |

**外に出る語か（W5 の 7 つ）**:

| W5 | 外に出るか | 確かめたこと |
| --- | --- | --- |
| ① 面の名 | 出ない（`NK-5` の名「確認」／ Confirmation は画面に出るので、変えない） | 画面の見出しは `display-words.json` の `heading`（「差分確認」／ Difference Review、BGQA83 の問 9）が持ち、変わらない。面の名は表の名と `data-role` で、Agent API・MCP・GRS JSON・命令のスキーマに出ない（`agent-api-members.json` に `data-role` と面の名は 0 件） |
| ② `taskGroupArea` | 出ない | `src/` と試験の識別子だけ。原稿と仕様に 0 件 |
| ③ Stack Tier の `lane` | 出ない | `schedule-layout.ts` の中の識別子だけ |
| ④ Scroll Track の `lane` | 出ない | `frame-drags.ts` の中の識別子だけ |
| ⑤ `TaskGroupExpander` | 出ない | `src/` の型の名だけ |
| ⑥ `planActualState` | 検索の答えのキーは AI に出る（`CR-919` が持つ）。W5 で改めるのは中の識別子だけで、外に出ない | 検索の答えのキー `planActualState` は Agent API で AI に届く。`published-entries.json`（表 T-064、コンポーネントの公開面）と `display-words.json` の鍵 `planActualStates` は画面にも AI にも出ない |
| ⑦ `S-236` | 語ではない | 名は変わらない。寸法が丸めの分だけ変わる（目盛の字 21 → 13 など、`JDG-3277`） |

**並べられる組**: W3・W4a・W4b・W4c は互いに同じファイルを触らないので、同時に進められる。W1 と W2 は同じ `glossary.json` と `display-words.json` を触るので、1 人が W1 → W2 の順に当てる。W1 は `tests/**/*.ts` の引用を書き換えるので、W4 の試験のファイルと同じファイルを触らないかを当てる前に `git diff --name-only` で確かめる。W4b が `src/use-case/merge-schedules/` に及ぶときだけ、W4b の触るファイルが増える（ほかの波とは重ならない）。

⚠️ 遅延診断の修正案 FA-14 の「マイルストーンの実績を外す」が案に出ない欠陥（`delay-fix-methods.ts:683` が `actualFinish` を残したまま `actualsOutcome` に渡す）は、DFC の行を Integrator が立てた後に、W4 のどれかに足す。文「Clear the Milestone's Actuals」は BGQA96 の問 2 の答えまで変えない。

### 1.4 Agent API の CR（`CR-919` の予定）との持ち分け

| 物 | 持つ CR | 理由 |
| --- | --- | --- |
| `glossary.json` の、Agent API の CR の 11 節のキー（`readDelayDiagnosis`・`applyFixProposals`・`fixProposalKeys`・`documentModelDelayDiagnosisReport`・`delayDiagnosisReport`・`delayDiagnosisReportRows`・`bottleneckPath`・`suspicion`・`omission`・`editDocumentSettings`、足す・外すキー） | `CR-919` | `Agent API` の名と説明 |
| `glossary.json` の、本 CR の W1・W2 のキー（1.3 節）と、4 節の `fixProposal` の名・`cursors` の意味の文 | `CR-918` | 画面と仕様の名。`CR-919` の 11 節と重なるキーは無い（2026-12-26 に両方の名簿を突き合わせた） |
| 「Delay Diagnostics」→「Delay Diagnosis」の綴り | 仕様と src と試験は `CR-919` の波 C、紹介ページの `EN_TEXT` の 2 か所だけ `CR-918` の W3 | `CR-919` の波 C が派生の名ごと語の境で置き換える |
| `agent-api-members.json:1952`（ja の説明「文書の暦」）・`:1005`（「全体表示時の期間」）、`published-entries.json` の「表示するタイムゾーン」3 か所と `:2032` | `CR-919` に 1 行ずつ足してもらう | 同じファイルを `CR-919` が直す。本 CR の W1・W2 は触らない |
| `markerStates` と「progress markers」（`JDG-3372`） | `CR-919` | `Agent API` の説明の書き直しに入る |
| `Dependency` → `PredecessorLink`（`JDG-3604`）、`carry`・`carryElements`（`JDG-4476`）、`AG-13` の「やめる名」（`JDG-3301`） | `CR-919` | BOSS-Coordinator の決め |
| `C` の道具の 1 回の `apply` | Integrator が決める | 道具の 5 段目が版を上げる |

`glossary.json` は 2 つの CR が別のキーを書くので、後から入る方が先の方を取り込んでから当てる。

---

## 2. 影響（`impact.py` と `induced.py` で測った。2026-12-26、本枝の木）

```
induced.py IMPS-764 T-053 DF-3 IV-22 IMPS-1879 SQ-14 G-1 MG-8 T-662 FR-027 FR-054 FR-021 FR-023 T-005:
  種 12 / 14（IMPS-764・IMPS-1879 は要求のグラフの外の行）、種の間の辺 12、閉路 1: IV-22 / MG-8（大きさ 2）
  → IV-22 と MG-8 は 1 回の編集で書いた（同じ巡の edit1.py）
impact.py IV-22: 指す要求 2 件、参照 2 箇所（MG-8 と T-251 の注）—— どちらも新しい文で読める
impact.py MG-8: 指す要求 2 件（FR-002・FR-056）、参照 3 箇所 —— 読むだけ
impact.py CD-7（書いた後）: 指す箇所 0 —— 新しい行。表 T-050 は FR-032 が持つ
impact.py T-662: 指す要求 0 件（表 T-662 は FR-027 の実装仕様の表）
外部契約（GRS JSON・スキーマ・Agent API・MCP）: 変わらない
画面の語・知らせの行: 変わらない（IV-22 の知らせの指紋だけが動く。検査 37）
```

## 3. 数（実測）

- 予測: 表 +0、行 +0（`CD-7` +1、`P-15` −1。`IMPS-2107` は検査 5〜10 の行の数に入らない）、UID +0、図 +0、場面 +9（`SCN-174`〜`SCN-182`）。
- 実測（`md-checks.py`、`c323aacb` の作業木と本枝の木で打った）: `tables=408  figures=33  rows=3723  uids=238` → `tables=408  figures=33  rows=3723  uids=238`。
- 行の数（`cat docs/spec/*.md | grep -c '^| CD-'` ほか）: `CD-` 6 → 7、`IMPS-` 1968 → 1969、表 T-102 の `P-` 22 → 21。
- 場面（`grep -c 'Scenario: SCN-' docs/spec/08-10-test.md`）: 167 → 176。
- 仕様の `shapeKind`（`cat docs/spec/*.md | grep -o shapeKind | wc -l`）: 9 → 0。`TaskVisual`（同じ数え方）: 13 → 4（`CD-1`・`DU-1`・`IV-23` は 4 節の段 2）。
- ⚠️ 数の範囲: 上の `shapeKind` 9 → 0 は `docs/spec/*.md` だけの数。`_assets/tbl-state-machines.md`（29 か所）・`_source/state-machines.json`（5 か所）・`src/` の 10 ファイルに残る `shapeKind` は、構えの状態機械が運ぶ値（`'milestone'` を含む）で、`Task.grs.style` のキーとは別の物である。同じ名を別の物に使うと NEIM に外れるので、状態機械の値の改名は W1 の後の別の行で扱う（名は持ち主に問う）。用語集 `N-13` の `TaskVisual` は段 2 で直す。

## 4. 段 2（仕様の文だけ。下書きの 2 節の 31 行と、単数と複数の 2 行）

段 1 の頭の後に、同じ枝で当てる。行の名簿は下書きの 2 節。BOSS-Coordinator の決めで、#3（`JDG-3301`）・#31（`JDG-4476`）は `CR-919` が持ち、#15・#28・#29（規則と検査）は別の CR に分ける。足す 2 行:

| # | 裁定 | 直すこと | 置き場 |
| --- | --- | --- | --- |
| 32 | `JDG-3375`（b） | 用語集 `fixProposal` の英語の名「Fix Proposals」を「Fix Proposal」に。アイコン `fixProposalsIcon` の「Fix Proposals」は残す | `glossary.json` |
| 33 | `JDG-3375`（b） | 用語集 `cursors` の意味の文の頭「The Cursors:」を「The Cursor:」に | `glossary.json` |

あわせて: `CD-1`・`DU-1`・`IV-23` の `TaskVisual` を、`TaskStyle` を `grs.style` に入れ子で持つ形（`JDG-3699`）で書き直す（決定 6）。

### 4.1 当てた結果（段 2 の頭）

| # | 裁定 | 当てたこと | 置き場 |
| --- | --- | --- | --- |
| 2 | `JDG-3288` | `RW-6`・`RW-20` に「中身は画面の言語で書く人向けの書類で、外の契約に数えない」 | `spec-ch4-07.md` |
| 4 | `JDG-3305` | `CN-5` に名指しの例外（修正の記録の `.tsv` は BOM 付き・CRLF）、`RW-20` から `CN-5` を指す | `spec-ch1-3.md`・`spec-ch4-07.md` |
| 5 | `JDG-3348` | 用語集に `view`（View ／ 見えている範囲）と `timeAxis`（Time Axis ／ 時間軸）、表 T-103 に `U-70`・`U-71` | `glossary.json`・`glossary-tables.json` |
| 7 | `JDG-3361` | 表 T-103 の `U-1` を `{label:taskGroupLane}` に。`G-2`・`EP-5`・`LY-2`・`CP-5`・`U-50` の `Task Groups` も | `glossary-tables.json`・`spec-ch1-3.md`・`spec-ch4-14.md`・`spec-ch5-01.md` |
| 10 | `JDG-3367` | `GR-21` の「帯」を `Scroll Track` に | `spec-ch4-08.md`、試験の引用 1 本 |
| 11 | `JDG-3368` | 「操作子」をボタンの名に（仕様の文と、命令の原稿の日本語の意味 8 か所） | `spec-ch4-02.md`・`spec-ch4-11.md`・`08-10-test.md`・`document-commands.json`・`glossary.json` |
| 12 | `JDG-3369` | 「名前の写し」を「名前のドラッグ中コピー」に | `08-10-test.md` |
| 13 | `JDG-3370` | 「札」をラベルの語に（BGQA68 の問 2 の引用 1 か所は字のまま残す） | `spec-ch4-09.md`・`spec-ch4-17.md`・`08-10-test.md`・`glossary.json` |
| 16 | `JDG-3461` | 「予実の状態」を「進捗ステータス」に（15 か所） | `spec-ch4-05.md`・`spec-ch5-01.md`・`spec-ch5-02.md`・`spec-ch6-7.md`・`row-id-prefixes.json` |
| 17 | `JDG-3523` | `hexColor` の意味の文 | `glossary.json` |
| 18 | `JDG-3558` | 5.4 節が用語集の `uid`・`id` を指す | `spec-ch5-02.md` |
| 19・24・25 | `JDG-3650`・`JDG-3776`・`JDG-3777` | `unitSuffixes` に Count・Depth・Index（0 から）、Order で終わるキーを使わない、ページ送りの 3 語。`typeDiscriminator` に「`type` は必須」 | `glossary.json` |
| 20 | `JDG-3662` | 用語集に `taskGroupVisibility`、`IMPS-779` に導いた結果の名 | `glossary.json`・`spec-ch4-11.md` |
| 22 | `JDG-3704` | `colorDimGray` に CSS の darkgray との違い | `glossary.json` |
| 23 | `JDG-3716` | `descriptiveNames` の許す略に Url | `glossary.json` |
| 26 | `JDG-3803` | `TC-2` を `highestIssuedUid` で書き直し、キーの無い文書の読み方と上限の断りを足す。`IMPS-200` と `AT-20` も | `spec-ch4-01.md`・`spec-ch4-04.md`・`erd.json` |
| 27 | `JDG-4151` | `checkedBasis` を 7 語に足す（`collapsed`・`columnKey`・`relayConnectionDialog`・`openAnywayIcon`・`openHyperlinkIcon`・`grsDocumentSchema`・`grsCommandsSchema`） | `glossary.json` |
| 30 | `JDG-4768` | 当てる所は既に直っていた（名は「インポート結果ダイアログ」、前の名は `formerLabels` に残る） | —— |
| 32・33 | `JDG-3375`（b） | `fixProposal` の英語の名と `cursors` の意味の文の頭 | `glossary.json` |
| —— | BGQA96 の問 1 の a | `descriptiveNames` に「規則 07 の NEIM を GRS JSON の名に当てた決まり」 | `glossary.json` |
| —— | ③ の 1 | 「日程表」「日程データ」を指す物で「スケジュール」「スケジュールキャンバス」に（仕様書 1〜3 章、試験の仕様 51 行、用語集 2 語） | `spec-ch1-3.md`・`08-10-test.md`・`glossary.json` |
| —— | 決定 6 | `CD-1`・`DU-1`・`IV-23` の `TaskVisual` を、`Task` が `grs.style` に入れ子で持つ `TaskStyle` に | `spec-ch4-04.md`・`spec-ch6-7.md`、試験の引用 1 本 |

あわせて、段 1 の取り込みの判定で出た 3 件を直した: `SCN-174` と `SCN-178` の 2 つ目の動作（エクスポート）を `SCN-181`・`SCN-182` に分けた。`MG-8` が 1 つの文で `AT-100`・`AT-101` を 2 度指していたのを 1 度にした。`EX-4` の ⚠️ の文に主語「`GRS` は」を足した。

### 4.2 段 2 で当てなかった行と、その理由

- **#8・#9（`U-61` を `Difference Review Dialog`、`U-55` を `Confirmation Message` に）**: 表 T-103 の名は、表 T-109 の `面` の欄とコードの面の名（`data-role`、`open-modals.ts`・`dom-screen-surface.ts`・`display-words.json` の `surfaces`）を兼ねる。名を変えると原稿とコードと試験を同じ巡で直す要がある（規則 02 の 3.5）。1.3 節の W5 の ① に回す。
- **#1（`JDG-3277`、`S-236` の 0.625 を定数 38 個に畳む）**: 定数の値と `src/` の描き方が一緒に変わる。仕様だけでは当てられないので、1.3 節の W5 の ⑦ に回す。
- **#6・#14 と、#10・#11・#16 のコードの識別子**: コードの改名なので、1.3 節の W5 の ②〜⑥ に回す。
- **#21（`JDG-3671`）**: `CR-919` の `CM-119` が例外を原稿の JSON で持つ形を作るので、`CR-919` に任せる。
- **#27 の残り 11 語**: Agent API と MCP の 9 語（`isPageConnected`・`pageConnection`・`pageOpeningOutcome`・`reasonBrowserNotOpened`・`reasonUnknownCommand`・`fileName`・`canOverwrite`・`readPageUrl`・`openPageInBrowser`）は `CR-919` の持ち分。`expandAllOneLevelIcon`・`collapseAllOneLevelIcon` は BGQA82 の問 3 の答えが `rulings.md` に JDG の行として書かれていないので、拠り所を書けない（Integrator に JDG の行を頼む）。
- **「日程表」の残り 2 語**: `drawnTaskUids`・`readShownTasks` の日本語の意味は Agent API の語なので `CR-919` に任せる。

### 4.3 段 2 で見つけて、直さなかったもの

- 用語集の `createTask` の英語の説明が `project.highestIssuedUid` と書く（正しくは `scheduleData.highestIssuedUid`）。命令のスキーマに出る文なので、`CR-919` か凍結の約束の直しで扱う。
- `IV-23` の知らせの語（画面の言葉）「欠けているか重なっている」の「重なっている」は、入れ子の 1 キーでは起こらない。欠けている方は今も正しい。語を変えるのは画面の言葉の変更なので、別に裁定を取る。
- 仕様の文が、スキーマと `erd.json` に無い実体 `TaskGroupMember` を指す（`cat docs/spec/*.md | grep -c TaskGroupMember` で 12 行、`CD-1`・`DU-1` ほか）。タスクグループへの所属は `Task.grs.taskGroupId` が持つ。決定 6 と同じ形の直しが要る。

## 5. 確かめ方

| 何 | 命令 | 本 PR の結果 |
| --- | --- | --- |
| 生成 | `npm run gen` の各段と `npm run gen:check` | `gen:check` は緑。`gen:components`・`gen:relations` の図の段は、クラウドに図の道具（`drawio-uml` の技能）が無いので止まる（変更のせいではない） |
| 仕様の検査 | `bash .claude/skills/spec-graph-check/check.sh` | 赤 37・58・97。58 はクラウドの環境の赤。37 と 97 は下の 2 つで、どちらも検査の基準線の書き換えが要る（Integrator） |
| 検査 37 | 表の行と知らせの語の指紋 | `IV-22` の行が動いた。知らせの語は新しい規則でも合う。`--write-baseline` を Integrator に頼む |
| 検査 97 | 実装の無い行の数 | 391 → 393（`CD-7`・`IMPS-2107`）。波 W4b・W4c が実装と試験を足すと戻る |
| 型・組み立て | `npm run typecheck`・`npm run build` | 緑（`dist/` は戻した） |
| 試験 | `npx vitest run` | 3 本が古い文を引いて赤 → 引用を直して 3 本とも緑。要約の行は PR の本文 |
| 個人情報 | `python tools/privacy_count.py --staged` | PR の本文 |

## 6. 台帳への文（Integrator に渡す）

- `rulings.md` の `JDG-3261`・`JDG-3613`・`JDG-3565`・`JDG-3311` の状態: 「仕様に適用 —— CR-918 の段 1 の頭（<commit>）。コードは波 W4（`JDG-3311` はコードが先に入っていた）」。
- DFC（新）: 「FA-14 の『マイルストーンの実績を外す』が案に出ない。`delay-fix-methods.ts:683` が `actualStart` だけを外して `actualFinish` を残したまま `actualsOutcome` に渡し、開始の無い終了として捨てられる。仕様 `FA-14`（`spec-ch4-07.md:271`）は択を 2 つと書く」。
- 検査 37 の基準線（`IV-22`・`IV-23` の指紋）と検査 97 の基準線（391 → 393、W4b・W4c の後に戻す）。
- 検査 85: `grsApp`・`grsRelay` の BuiltAt の bump（段 2 が生成物 `src/adapter/screen-renderer/icon-roster.json` を書き換えたため）。
- `perf-pending.md` に足す 1 行（検査 66）: `| <次の #> | `CR-918`（表 T-103 の `U-1` の名と `U-70`・`U-71` を足し、生成物の名の表 `uiPartNames` が変わった。読むコードは無く、毎フレームの計算は変えない。規則どおり測り待ちに載せる） | `aa69cebd`（PR 186） | `src/adapter/screen-renderer/icon-roster.json` |`
- DFC（新）: 「仕様の文が、スキーマと `erd.json` に無い実体 `TaskGroupMember` を指す（`cat docs/spec/*.md \| grep -c TaskGroupMember` で 12 行。`CD-1`・`DU-1`・`IMPS-298` ほか）。タスクグループへの所属は `Task.grs.taskGroupId` が持つ。決定 6 と同じ形で、仕様の文だけを直す」。
- `rulings.md` に BGQA82 の問 3 の答え（[>]「すべて 1 階層展開」／ Expand All One Level ほか）を JDG の行として書く。行ができれば、`expandAllOneLevelIcon`・`collapseAllOneLevelIcon` に `checkedBasis` を足せる。
