# 10 版の規則 —— **版の決め方・書き方・上げ方は本書の表だけが持つ**

⛔ **版の規則は本書だけに書く**（利用者 2026-10-20「そうしよう。 バージョンのルールはそこだけに書いておくようにしてくれ。」、`JDG-2980`）。
ほかの所（仕様・引継書・道具の注・README）は、本書を指す 1 行だけを持つ。
⭐ 仕様（`docs/spec/`）は、製品が動くときに守る約束だけを持つ —— 版の書式、比べ方、形が違えば版も違うこと、版をどこに出すか（`JDG-2985`）。
⛔ 規則の文が本書の外へ戻ると、検査 86 が赤にする（3 節）。
⭐ 版の方式を選んだ理由・比べた案・検討の経緯は 4 節が持つ。

---

## 1. 互換を判じる版は semver、ビルドの版は UTC の秒までの時刻

⭐ **互換を判じる版（`GRS JSON` の形式の版と `Agent API` の版）は semver の `MAJOR.MINOR.PATCH` である**（`JDG-4691`・`JDG-4698`、CR-905）。3 つの 10 進の整数をピリオドで区切り、0 のほかは頭に 0 を付けず、pre-release とビルドの印を付けない。比べるときは、メジャー・マイナー・パッチの順に整数として比べる —— 文字列の大小では比べない。

⭐ β では `GRS JSON` と `Agent API` をともに `2.0.0` で公開する。GoodRelax Scheduler Command Line Interface と GoodRelax Scheduler Relay は常に同じビルドの版を名乗る。組み立ては `tools/artifact-versions.json` の `grSchedulerRelayBuiltAt` だけから両方の版を作り、命令の定義と互換を判じる版を共通の原稿から作る。

| 数 | 上げる変更 |
|---|---|
| メジャー | 今あるものを壊す変更 —— 項目の意味か名を変える・項目を消す・必須の鍵を足す・値の幅を狭める（`Agent API` では、呼び方を壊す変更） |
| マイナー | 足す変更 —— 無くても今の意味が保たれる任意の鍵を足す・今ある鍵に値を足すか値の幅を広げる（`Agent API` では、メンバーか任意の引数を足す変更） |
| パッチ | 説明だけの変更 —— スキーマの説明・道具の説明だけを変える |

⭐ 互換を判じる版は `main` へ公開するときだけ変える。直前に公開した `main` と公開する内容を比べ、版ごとに当たる最も上の数を 1 回だけ上げ、下の数を 0 にする。差が無ければ公開済みの版を保つ。開発中のコミットや変更要求ごとには上げない。`Agent API` は `GRS JSON` の変更に必要な段以上を上げる。

⭐ **ビルドの版は、UTC の秒までの時刻である**（`JDG-2982`・`JDG-4697`）。互換の判定に使わない。キーの名は版と呼ばずに `At` で終える（`writerBuiltAt`・`grsAppBuiltAt`、`JDG-4704`）。1 つの時刻を、置き場が許す形で書く。3 つの形は機械で互いに移せる。

| 書き方 | 形 | 例（同じ時刻） | 置き場 | なぜこの形か |
|---|---|---|---|---|
| 詰めた形 | `YYYYMMDDTHHMMSSZ` | `20261019T022508Z` | タグ・リリースノートのファイル名・`package.json`・仕様書の変更履歴 | 名に `:` を書かない。`package.json` は private なので npm 11 が受け付ける（2026-10-20 に試した） |
| 区切りのある形 | `YYYY-MM-DDTHH:MM:SSZ`（20 字） | `2026-10-19T02:25:08Z` | JSON の中 —— `writerBuiltAt`・`tools/artifact-versions.json`。人が読む所（束の説明の頭・入手の頁） | RFC 3339。AI もスキーマの検証も日時として読む。辞書順が時刻の順 |
| semver | `年.月日.時分秒`、どの数も頭の 0 を落とす | `2026.1019.22508`（1 月 5 日 0 時 12 分 34 秒は `2026.105.1234`） | MCP の束の manifest.json の `version` と、取次の初期化の答えの `serverInfo` の版 | 束の決まりが semver を求める。⛔ pre-release の印（`0.0.0-20261019T022508Z`）にしない —— 入れる側が「不安定」と読む。3 つの数なら semver の順が時刻の順になる |

⛔ 小数秒と `Z` 以外の帯を書かない。

## 2. 版を持つもの —— 1 行に 1 つ

| 版を持つもの | 書き方と置き場 | 何が決めるか | 誰・何が上げるか | いつ | 誤りを止める機械 | 例 |
|---|---|---|---|---|---|---|
| GoodRelax Scheduler Relay（`gr-scheduler-relay.mcpb`・gr-scheduler-relay.mjs・取次の `serverInfo`）。入手の頁の 2 つのボタンの下にも出る | 区切りのある形を `tools/artifact-versions.json` の `grSchedulerRelayBuiltAt` に書きコミットする。束と `serverInfo` へは semver で、束の説明の頭と頁へは区切りのある形で、組み立てが書き入れる。⭐ β 版からは束そのもの（`dist-relay/gr-scheduler-relay.mcpb`）も git に置く（利用者の裁定、2026-12-20）。`.gitignore` は `dist-relay/*` と `!dist-relay/gr-scheduler-relay.mcpb` で束だけを通す。gr-scheduler-relay.mjs と `.sha256` はコミットしない。⛔ 束を手で直さない | 中身（同じファイルの `grSchedulerRelayInputs`）を最後に変えたコミットの時刻。組み立ては git に問わずファイルを読む —— docs だけのコミットからは同じ版と同じバイト列ができる。⭐ `package-lock.json` の版の行だけの変更は中身の変更に数えない（`JDG-2986`） | 中身を変えた子セッションが `node tools/artifact_versions.mjs bump grSchedulerRelay` を回す。⭐ git の束を置き換えるのは統合役だけ —— 子セッションは束をコミットしない | 版は中身を変えるコミットと同じコミット。束は、統合役が組み直した束をコミットし、そのコミットに GT-2 が通ってから push する（GT-2 の通った版だけが develop に入る） | 検査 85（中身が版より後に変わると赤）。GT-2 の `tools/check_reproducible_artifacts.mjs`（2 度作って同じ SHA-256。git（`HEAD`）の `dist-relay/gr-scheduler-relay.mcpb` が組み立てた束と同じバイト列でないか、git に無いと赤で、組み直した束をコミットせよと言う）。⭐ 検査 85 は束の版を見ない —— 検査 85 は子セッションの PR でも回り、版を上げても束をコミットしない子セッションの PR を必ず赤にしてしまう。束の manifest.json の `version` は束のバイト列の中にあるので、GT-2 のバイト列の比べが版の食い違いも止める | `2026-10-19T02:25:08Z` ＝ `2026.1019.22508` |
| GRS の HTML（`dist/index.html`。入手の頁が配る頁と、取次が配る頁も同じバイト列） | 区切りのある形を `tools/artifact-versions.json` の `grsAppBuiltAt` に書きコミットする。組み立て（`vite.config.ts`）が頁の頭に `<meta name="grs-built-at" content="…">` として書き入れる。⭐ 短い sha は刻まない —— 版は時刻だけであり（1 節）、コミットする頁は自分のコミットの sha を持てない。時刻から `git log -G grsAppBuiltAt` でコミットへ辿る | 中身（同じファイルの `grsAppInputs`）を最後に変えたコミットの時刻。組み立ては git に問わずファイルを読む | 中身を変えたセッションか、合流の後の調整役が `node tools/artifact_versions.mjs bump grsApp` を回し、`npm run build` で頁を組み直してから `bump grSchedulerRelay` を回す —— 頁は取次の中身なので、この順 | 中身を変えるコミットと同じコミットか、合流のコミットの直後 | 検査 85（中身が版より後に変わると赤。組み立てた頁の印が `grsAppBuiltAt` と違うと赤） | `2026-11-29T08:36:18Z` |
| サーバー同期のデモの zip（`grs-server-sync-demo.zip`） | 区切りのある形を同じファイルの `serverSyncDemoBuiltAt` に。zip の各項目がその時刻を持つ | 中身（`serverSyncDemoInputs`）を最後に変えたコミットの時刻 | `node tools/artifact_versions.mjs bump serverSyncDemo` | 同上 | 検査 85。GT-2 の同じ確かめ | `2026-10-19T19:51:01Z` |
| `GRS JSON` の形式の版（文書の根の `grsJsonVersion`） | semver（1 節）。値の置き場は `docs/spec/_source/grs-json-changes.json` の最後の行の `grsJsonVersion` の 1 か所で、`tools/generate_startup_template.py` の `SCHEMA_VERSION` が読み、`npm run gen` がスキーマ・テンプレートへ配る。⚠️ `1.0.0` より前の行（CR-851 の行）は先行 β の UTC の時刻を持つので、最新の版は値の大小ではなく最後の行とする | 1 節の 3 つの数 —— 文書の形（表 T-058 の列と 表 T-052 の鍵）か、刊行するスキーマの説明を変える変更（表 T-660 の `IMPS-1013`・`IMPS-1014`） | リリースする調整役が台帳に行を足し、`tests/contract/dfc-2950-fr-073-a-shape-change-raises-the-format-version.contract.test.ts` の版と指紋の対を 1 つ足す | `main` への公開時（1 節） | 同じ試験（形の指紋が変わったのに対が無ければ赤）。検査 76（semver の形、台帳の並び） | `1.0.0` |
| `Agent API` の版（ページの `pageAgentApiVersion`） | semver（1 節）。値の置き場は `docs/spec/_source/agent-api-members.json` の `version` で、`npm run gen` がコードへ配る | 呼び方（メンバーの名・引数・戻り値の型。表 T-107 と 表 T-400）か、取次とページのあいだの手続き（`docs/spec/_assets/design-mcp-relay.md` の 3.2 の文の名・中身・順）か、`GRS JSON` の形式の版を変える変更。段は 1 節で決める。取次が版を照らす相手は `Agent API` の版だけである（表 T-035 の `AG-12` の ⑦）。手続きの違う取次とページが同じ版を名乗って繋がると、片方が待つ文が来ない（CR-890 の `relayPageAdmitted`） | リリースする調整役が値を書き、`tests/contract/cr-822-a-call-shape-change-raises-the-agent-api-version.contract.test.ts` の版と指紋の対を 1 つ足す。改訂の台帳 `docs/spec/_source/agent-api-revisions.json` に行を 1 つ足し、相手が古いときに断るか（`refuse`）更新を勧めるか（`recommendUpdate`）を、取次が古いとき（`whenRelayIsOlder`）とページが古いとき（`whenPageIsOlder`）の向きごとに書く。何もしない向きは鍵を書かない。生成器が台帳から 4 つの下限を作る（表 T-035 の `AG-1`・`AG-12` の ⑦、CR-905） | `main` への公開時（1 節） | 同じ試験。`tools/generate_agent_api.py`（台帳の最初の行が `1.0.0` でない・行の版が昇順でない・最後の行の版が `version` と違う・メジャーを上げた行が両方の向きで `refuse` を持たない・下限が自分の版より新しいときに止まる） | `1.0.0` |
| 仕様書の変更履歴（`docs/development-records/changelog.md`） | 詰めた形。⚠️ `5.36` までの行は番号のまま残す（書き換えない）。日付の欄は版と同じ UTC の日（`5.36` までは日本時間の日）。⭐ 仕様を ANMS v0.36 へ組み替えた後の行は、新しい表に「バージョン / 変更 / 変えた ID / 根拠」の 4 列で書き、日付の欄を持たない（バージョンが時刻を持つ。列の中身は `docs/development-rules/08-spec-template/spec-template.md` の 1 節） | その行を書いた時刻（`date -u +%Y%m%dT%H%M%SZ`）。⛔ 前もって配らない（`JDG-2983`） | 仕様を変える CR の子セッション | 仕様を変える CR ごとに 1 行 | 検査 38（番号の行の後に時刻の行、どちらも上から小さい順、同じ版は 1 行だけ）。⭐ 合流で順が崩れたら時刻で並べ直す | `20261020T130000Z` |
| 仕様書の頭のバージョン（頭の 3 行の 1 行目） | 詰めた形。最初のファイルの頭だけに書く | 変更履歴の最後の行と同じ値 | 仕様を変える CR の子セッション | 変更履歴に行を足すたび | まだ無い（頭の値と変更履歴の最後の行が同じかを見る検査は、計画の B2 が足す） | `20261124T000000Z` |
| リリースのタグ | `<段階>-<詰めた形>`。段階は `Alpha`・`Beta`・`Release` の 3 つだけ（`JDG-2981`・`JDG-2984`） | 出す sha の `grSchedulerRelayBuiltAt` —— 出すもののビルド版 | 利用者が、合流の後に打つ。打つコマンドは `node tools/release_version.mjs <段階>` が出す | リリースごと | 検査 86（リリースノートの名の形と、最新のリリースノートが `package.json` と同じ時刻） | `Alpha-20261019T022508Z` |
| `package.json` と `package-lock.json`（2 か所）の版 | 詰めた形 | 最新のリリースの時刻 | `node tools/release_version.mjs <段階>` が書く。⛔ 手で打たない | リリースのコミットだけ | 検査 86（3 か所が最新のリリースノートの時刻と同じ） | `20261019T022508Z` |
| リリースノートと README の版の行 | `docs/release-notes/<タグ>.md`（英語）と `<タグ>-ja.md`（日本語）。README は「Version `<詰めた形>`, tag `<タグ>`」の 1 行（日本語は「バージョン … タグ …」。`JDG-4658`） | 最新のリリース | リリースのコミットで、リリースする調整役 | リリースごと | 検査 86（英日の対が揃う。README と README-ja が最新のタグと版を名指す） | `docs/release-notes/Alpha-20261019T022508Z.md` |

⭐ 変更要求の番号（`CR-`）・台帳の行 ID（`JDG-`・`DFC-` ほか）は版ではない —— 本書の外（規則 05）が持つ。

### 2.1 リリースの手順

| 段 | 何をする | 誰 | 機械 |
|---|---|---|---|
| 1 | 出す sha の上で `node tools/release_version.mjs <段階>` を回す —— `package.json` と lock の版を書き、タグ名・リリースノートの 2 つのファイル名・打つ `git tag` を出す。出すものが前のリリースと同じ時刻なら止まる | 調整役 | 同じ道具 |
| 2 | リリースノートの 2 本を書き、README と README-ja の版の行を直し、1 のファイルと同じコミットにする。変更は分野ごとの「CR ／ 何が変わったか」の表と、前のタグから閉じた DFC の「直した不具合」の表で、読者の言葉で 1 行ずつ（利用者に見えない修正は「内部の修正 N 件」、`JDG-2957`・`JDG-2959`） | 調整役 | 検査 86 |
| 2a | 出す sha の上で、手元で `npm audit` を回し、要約の行を `develop` → `main` の PR の本文に貼る。件数が 0 でなければ、直す PR を先に通してから 1 へ戻る（直せない物は持ち主に問う）。⭐ CI では回さない —— 弱点の発表だけで PR が赤くなるのを避ける（持ち主の裁定、BGQA87 の問 5 の a、2026-12-26。規則 07 の R8「依存と OSS」） | 調整役 | — |
| 3 | その sha に `GT-2` が通る | 調整役 | `tools/push_guard.py`（最後の `GT-2` が失敗なら push を拒む） |
| 4 | `develop` → `main` の PR を開く（`gh pr create --base main --head develop`。本文に変更履歴の範囲・ビルド版・`GT-2` の結果） | 調整役 | ⛔ `main` へは push しない（`tools/push_guard.py`、`JDG-2930`） |
| 5 | GitHub で見て合流する | 利用者 | GitHub の ruleset（`main` は PR のみ） |
| 6 | 配備 —— 5 の合流（`main` への push）で `pages.yml` がひとりでに動く。⭐ 配備をやり直すときだけ `gh workflow run pages.yml --ref main` を手で起こす（`JDG-3115`） | 機械（合流の後） | 配備の組み立てが版を書き入れる |
| 7 | 1 が出したタグを打ち、GitHub Release を作る | 利用者 | — |

## 3. 規則を表の外へ戻さない機械（`JDG-2986`）

| # | 何を止めるか | 機械 |
|---|---|---|
| 1 | `package.json`・lock の 2 か所・README・README-ja が最新のリリースノートの時刻とタグを名指さない。リリースノートの名が 2 節の形でない・英日の対が欠ける | 検査 86（`tools/check_versions.mjs`） |
| 2 | 版の規則の文が本書の外に書かれる —— 目印の語句（`tools/check_versions.mjs` の `RULE_MARKS`）が、許された所（本書・実装する道具・試験・着地した CR・記録の台帳）の外に現れる。本書を指すべき所（同じファイルの `POINTERS`）が本書を指さない | 検査 86 |
| 3 | 変更履歴の時刻の順と重複 | 検査 38 |
| 4 | lock の版の行だけの変更で取次の版を上げさせる追いかけっこ | 検査 85 |
| 5 | `Agent API` の呼び方が変わったのに版が同じ | `tests/contract/cr-822-a-call-shape-change-raises-the-agent-api-version.contract.test.ts` |
| 6 | 版を手で打つ | `tools/release_version.mjs` |

⚠️ タグそのものは合流の後に利用者が打つので、機械は見ない —— 1 段の道具が打つコマンドを出す。

## 4. なぜ S1 にしたか —— `GRS` と GoodRelax Scheduler Relay の製品の版は時刻、semver は互換の 2 つだけ

⭐ **`GRS` 本体と GoodRelax Scheduler Relay の人に見せる版は、1 節のビルドの時刻とする。製品の semver（人が上げる `1.0.0` の形）は作らない。semver を持つのは、互換を判じる `GRS JSON` の形式の版と `Agent API` の版の 2 つだけである**（利用者 2026-12-21「S1 を採用する。」（`JDG-4727`）。4 案を比べた問いへの答え）。
仕様（`docs/spec/spec-ch1-3.md` の `GL-013`）は、互換の目標だけを持ち、方式の理由を本節へ委ねる（利用者 2026-12-21 の決めのカード「a 目標と課題を足し、規則10を指す」（`JDG-4729`））。

### 4.1 理由

| # | 理由 | 中身 |
|---|---|---|
| 1 | 機械で採番する（MUST、`JDG-4692`）を守る | 人が段を決める製品の semver（4.3 の S2）は、版を機械で採番する決まりを破る |
| 2 | 独自の形を作らない | ヘルプの版の行などの表示は ISO 8601（RFC 3339）の日時のままで、誰でも読める。S3（`Agent API` の版＋時刻、`1.0.20261220095752`）と S4（年.月日.時分秒、`2026.1220.95752` を全部に広げる）は、semver の見た目に別の意味を詰めた独自の形であり、説明と検査を抱え続ける負債になる |
| 3 | semver の意味を 1 つに保つ | semver は互換を判じる 2 つの版だけが持つ。製品にも semver を付けると「GRS 1.0.0」「GRS JSON 1.0.0」「Agent API 1.0.0」が並び、読む人が取り違える |
| 4 | 負債が最も少ない | 本書・用語集（GoodRelax Scheduler Relay の版 ＝ 中身を変えた最後のコミットの時刻）・タグ・検査 86 は、どれもすでに S1 でそろっている |

### 4.2 承知のうえで残す弱点

- Claude Desktop の拡張機能の一覧に出る GoodRelax Scheduler Relay の `version`（`2026.1220.95843`）は、MCP の拡張としては珍しい形である。2026-12-21 に GitHub のコード検索で MCPB の manifest の先頭 100 件を読み、99 件の値が取れた —— 81 件が人の上げる semver、18 件が組み立てで差し込む形、CalVer は 0 件。ただし MCPB の決まり（`version` は semver）には合い、後のビルドほど数が大きくなるので、新旧の比べ方は壊れない。
- ヘルプは `GRS` 本体の時刻を、タグとリリースノートの名は GoodRelax Scheduler Relay の時刻を使うので、2 つの値が合わない。`GRS` 本体と GoodRelax Scheduler Relay は別の製品のビルドなので、2 つの値の差は食い違いではない。

### 4.3 比べた 4 案

互換の 2 つの版（1 節）は、4 案とも今のままである。

| 案 | ヘルプ | Claude の拡張の一覧 | タグ | 機械で採番 | 主な弱点 |
|---|---|---|---|---|---|
| ⭐ S1 時刻（採った案） | GRS バージョン 2026-12-20T09:57:52Z | 2026.1220.95843 | Beta-20261220T095843Z | ◎ | 同じ時刻を 3 つの形で書く（決まりには反しない）。拡張の版の形が珍しい |
| S2 製品 semver | GRS 1.0.0 | 1.0.0 | v1.0.0-beta | ✕ | 機械で採番する MUST を破る。アプリの「壊す変更」に決まりが無い。`1.0.0` が 3 つ並ぶ。リリースで頁へ版を書き入れる仕組み（GT-2 の再現も）が要る |
| S3 互換の版＋時刻 | GRS 1.0.20261220095752 | 1.0.20261220095843 | Beta-1.0.20261220095843 | ◎ | 14 桁で読めない。1 つの数に 2 つの意味を詰めた独自の形 |
| S4 CalVer 統一 | GRS 2026.1220.95752 | 2026.1220.95843 | Beta-2026.1220.95843 | ◎ | 時刻が読みにくい（09:57:52 → 95752）。年.月日.時分秒は CalVer の考え方による独自の組み合わせ。一度出すと普通の semver へ戻れない |

### 4.4 検討の経緯

1. 2026-12-21 の利用者の確かめで、ヘルプの「GRS バージョン 2026-12-20T09:57:52Z」に「GRS のバージョンは semver のはず」と指摘が出た。
2. 確かめた結果、1 節は semver を互換の 2 つの版だけに当て、`GRS` 本体と GoodRelax Scheduler Relay の製品の版（人に見せる版）はビルドの時刻である（互換を判じる `Agent API` の版は、ページが `pageAgentApiVersion`、取次が `relayAgentApiVersion` として別に持つ）。BGQA72 の 5 回目の問 1-2「版をどう持ちますか？」（`JDG-4691`、P4）は、`GRS`・GoodRelax Scheduler Relay・`GRS JSON` のあいだの互換の版だけを扱った。P4 の例でも、semver を付けたのは `interfaceSemver`（今の `Agent API` の版）と `formatSemver`（今の `GRS JSON` の形式の版）だけで、`GRS` 本体は `buildVersionUtc` だった。人に見せる製品の版を semver にするかは、一度も問いに出ていなかった。問いの題が「版」だけだったので、`GRS` 全体が semver になると読める書き方だった —— 認識のずれの原因は、問いの書き方にある。
3. 4.3 の 4 案を比べた。
4. 一度 S4 を推したが、推した理由の「形がそろう」は見た目の好みの問題で、世の中の決まりの問題ではないと分かり、S1 に戻した。
5. 利用者が S1 を採った。続いて、ヘルプの語を「GRS ビルド」に直すかを問い、客観的な問題が無いので直さないと決めた（ヘルプの版の行は `JDG-4657` のまま「GRS バージョン {時刻}」）。
6. 仕様にどこまで書くかを問い、利用者は「a 目標と課題を足し、規則10を指す」（`JDG-4729`）を選んだ。仕様の Chapter 1 に互換の課題 `CH-12` と目標 `GL-013` を足し、`FR-073`・`FR-150` の親にした（CR-908）。本書の冒頭の決め（`JDG-2980`・`JDG-2985`）と検査 86 は変えない。
