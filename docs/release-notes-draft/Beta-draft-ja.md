<!-- β のリリースノートの下書き。確定版ではない。統合役が、このファイルの名を Beta-<詰めた形>-ja.md に改め、TODO-INTEGRATOR を埋める。
TODO-INTEGRATOR の一覧: 版・タグ・コミット・日付、描画速度の文、内部の修正の件数、Agent API の版（src/adapter/agent-api-endpoint/agent-api-members.ts で測る）、タグ Alpha-20261031T105821Z が origin にあるかの確認（git ls-remote --tags origin）、変更履歴の範囲。
材料: changelog.md の 20261107T231746Z 〜 20261209T003000Z の行、change-request フォルダ、git log。CR の一覧は git log --format=%s 28109ba0..origin/develop | grep -oE 'CR-?[0-9]{3}' | sort -u でも照らす（変更履歴だけでは CR-863 が漏れる）。
CR-879 と CR-880（予定）: ビルドに入った CR だけを書く。CR-879 が入ったら、AI の表に 1 行足す（初めて GRS を見る AI に向けた案内）。CR-880 が入ったら、1 行足す（既定のブラウザーで GRS のページを開く道具。裁定された名を使う）。入らなかった CR は何も書かない。
直した不具合: リリースの日に fixed-defects.md に行がある DFC だけを載せる。2026-12-12 に defects.md で測った候補: DFC-2310・DFC-3631・DFC-4029（実測済）、DFC-3844・DFC-4032・DFC-4033・DFC-4035（実測待ち）。DFC-3845 は仕様だけの修正。DFC-4031 は直っていない。
持ち主への問い: GQA 待ち（BGQA の番号は統合役が付ける）。UW-5 の英語 "use it without downloading" が規則 07 に反する。下書きは "Use GRS without downloading" にしてある。 -->

# GoodRelax Scheduler -- Beta-TODO-INTEGRATOR

[English](Beta-draft.md) | 日本語

- 版: `TODO-INTEGRATOR`（ビルド版はコミット `TODO-INTEGRATOR`、TODO-INTEGRATOR）
- タグ: `Beta-TODO-INTEGRATOR`
- 状態: β 版

GoodRelax Scheduler（GRS）の最初の β 版です。1 つの HTML ファイルでできた日程表のエディターで、ブラウザーで動き、インストールもサーバーも要りません。β 版は `Alpha-20261031T105821Z` の次の版で、タスク・コメントボックス・タスクグループのハイパーリンク、形を改めた GRS JSON と α 版のファイルのコンバーター、わかりやすくなった画面の言葉と振る舞い、AI が読みやすくなった Agent API の名が入りました。

## できること

- タスク・マイルストーン・依存関係で日程表を描き、日程表の上のドラッグやプロパティパネルで編集する。
- タスクグループで 1 つの行に複数のバーを置き、アウトラインを畳んで見たい粒度で見る。
- 進捗ステータスマークで進み具合を記し、コメントボックスとハイライトボックスを日程表に置く。
- タスク・コメントボックス・タスクグループにハイパーリンクを付け、1 回のクリックでアドレスを開く。
- 検索ウィンドウと担当リストでタスクを探し、チェックした行だけを日程表に出す。
- 遅延診断を実行する。遅れる所に印を付けて理由を示し、修正案を出し、修正の記録を `.tsv` で保存する。
- すべての編集を元に戻す・やり直す。
- 英語と日本語、ライトとダークを切り替える。
- ファイルを 1 つウィンドウにドロップするか、［開く］で日程表を開く。
- GRS JSON で保存し、MSPDI（Microsoft Project の XML）を読み込み・書き出す。日程表を PNG・SVG・1 ファイルの HTML で書き出す。

## AI を使う人への新しいこと

- GRS Relay が、ページのアドレスと接続の状態を、ページの助けを借りずに答える。
- Agent API の道具・引数・命令・列挙の値の名と、GRS Relay の 1 つの設定の名が変わった。α 版の手順に従う AI は、新しい名を使うこと。GRS Relay を更新する前に、下の「GRS を AI と使う（GRS Relay）」を読むこと。

## α 版のファイルを開く前に

- β 版は α 版で保存したファイルを開かずに断り、知らせが [GRS JSON バージョンコンバーターのページ](https://goodrelax.github.io/gr-scheduler/grs-json-converter/) のアドレスを示す。ページはブラウザーの中で動き、ファイルをどこへも送らない。
- コンバーターのページは、β 版に置き場の無い値を落とし、落とした値を報告に DATA LOSS として並べる。報告を読むこと。
- 変換したファイルを確かめるまで、α 版で保存したファイルのバックアップを取っておくこと。

## 分かっている制約

- TODO-INTEGRATOR: 目標の 60 fps に対する描画速度を、β 版のビルドで測った数で書く。
- GRS はスクリーンリーダーに対応していない。
- β 版でも画面は変わることがあり、古い版が保存したファイルは、版の確認を通ったときだけ開ける。使っている版の `GRS.html` を、ファイルと一緒に残しておくこと。
- 残っている項目は [引継書](https://github.com/GoodRelax/gr-scheduler/blob/main/docs/development-records/handoff.md) と [変更要求](https://github.com/GoodRelax/gr-scheduler/tree/main/change-request) にある。

## データの置き場所

- GRS は日程表のデータをあなたの PC に置く。あなたがファイルとして PC に保存し、GRS はデータをどのサーバーにも送らない。
- GRS Relay が通信する相手は、同じ PC の `127.0.0.1` だけである。
- 例外は 1 つだけ: GRS Relay を通して AI に読ませたものは、AI アプリが、AI アプリの規約に従って扱う。
- サーバー連携デモが通信する相手は、同じ PC の上のダミーのサーバーだけである。

## インストール方法

- **ダウンロードせずに使う:** <https://goodrelax.github.io/gr-scheduler/> をブラウザーで開く。
- **オフラインで使う:** <https://goodrelax.github.io/gr-scheduler/download/>（またはリリースの添付ファイル）から `GRS.html` をダウンロードし、好きな場所に保存してブラウザーで開く。
- **AI と使う:** `grs-relay.mcpb` をダウンロードし、ダウンロードページの手順に従ってインストールする。α 版の GRS Relay を使っている場合は、GRS Relay を再インストールする。
- **サーバー連携デモ（Windows）:** `grs-server-sync-demo.zip` をダウンロードして展開し、デモの README に従う。

## この版の変更

各行の CR 番号から、変更要求の詳しい中身へ移れます。`Alpha-20261031T105821Z` の後の変更要求を載せています。

### 画面と操作

| CR | 何が変わったか |
|---|---|
| [CR-849](https://github.com/GoodRelax/gr-scheduler/blob/main/change-request/CR-849-tasks-comments-and-task-groups-carry-a-hyperlink.md) | タスク・コメントボックス・タスクグループがハイパーリンクを持てる。名称ラベルの右上に外部リンクの印が出て、1 回クリックすると新しいブラウザーのタブでアドレスを開く。GRS はハイパーリンクを持つタスクグループの名を青い字と下線で描き、ダブルクリックで名前を編集できるように、1 回のクリックから 500 ms 待ってアドレスを開く。MSPDI の書き出しはハイパーリンクを外し、外したことを知らせる。 |
| [CR-848](https://github.com/GoodRelax/gr-scheduler/blob/main/change-request/CR-848-a-custom-colour-derives-its-other-theme-side.md) | 片方の明暗のテーマで任意の色を選ぶと、GRS は明るさを反転させてもう一方のテーマの色を導き、2 つの色をファイルに持つ。もう一方の色は自分で選び直せる。 |
| [CR-861](https://github.com/GoodRelax/gr-scheduler/blob/main/change-request/CR-861-the-resource-list-puts-the-selected-column-before-the-resource-name.md) | 担当リストは、選択の列を担当名の左に置く。 |
| [CR-862](https://github.com/GoodRelax/gr-scheduler/blob/main/change-request/CR-862-a-pinned-task-group-is-drawn-even-when-hidden.md) | GRS は、ピン止めしたタスクグループを、タスクグループ自身か祖先が折りたたまれていても隠れていても描く。 |
| [CR-860](https://github.com/GoodRelax/gr-scheduler/blob/main/change-request/CR-860-the-pre-change-plan-outline-takes-the-current-task-shape.md) | GRS は前回予定輪郭を、UID が一致する今のタスクの形で描く。マイルストーンは菱形、タスクはバーの形のままになる。 |
| [CR-868](https://github.com/GoodRelax/gr-scheduler/blob/main/change-request/CR-868-a-milestone-hangs-its-assignee-label-on-the-earlier-diamond.md) | マイルストーンの担当と進捗のラベルは、予定の菱形と前回予定の菱形のうち左にある菱形から置く。依存線がラベルを横切らなくなった。 |
| [CR-866](https://github.com/GoodRelax/gr-scheduler/blob/main/change-request/CR-866-the-property-panel-width-follows-the-one-object-it-draws.md) | プロパティパネルの幅は、パネルが欄を見せている 1 つの物の種で決まる。 |
| [CR-871](https://github.com/GoodRelax/gr-scheduler/blob/main/change-request/CR-871-the-folding-controls-say-expand-and-arm-by-what-is-collapsed.md) | タスクグループのボタンの語を「展開する」にそろえた。1 階層展開ボタン・配下展開ボタン・配下折りたたみボタンの濃さは、タスクグループが折りたたまれているかで決まる。 |
| [CR-874](https://github.com/GoodRelax/gr-scheduler/blob/main/change-request/CR-874-every-text-field-takes-esc-the-same-way-and-the-in-4-ladder-alone-decides.md) | 字を打つ欄の Esc は、どの欄でも同じに働く。1 回目の Esc で編集中の入力を取り消し、焦点を欄から欄を持つ入れ物へ戻す。 |
| [CR-875](https://github.com/GoodRelax/gr-scheduler/blob/main/change-request/CR-875-a-palm-grab-dragged-past-the-click-distance-shows-the-closed-hand.md) | てのひらの掴み代を押してクリックの距離を超えて引くと、ボタンを離すまで握った手のポインターを出す。 |
| [CR-873](https://github.com/GoodRelax/gr-scheduler/blob/main/change-request/CR-873-the-watermark-is-fainter-larger-and-keeps-its-dark-theme-contrast.md) | 透かしを薄く、大きくした。暗いテーマの濃さは前の版のまま保つ。 |
| [CR-876](https://github.com/GoodRelax/gr-scheduler/blob/main/change-request/CR-876-the-notification-box-is-painted-yellow.md) | GRS は通知ボックスを黄色で塗る。通知に気づきやすくなった。 |
| [CR-856](https://github.com/GoodRelax/gr-scheduler/blob/main/change-request/CR-856-five-behaviors-the-term-rulings-change.md) | 語の裁定で 4 つの振る舞いが変わった。文書設定に「文書情報」の組が増えた。休日の設定が休日設定ウィンドウになった。遅延診断レポートウィンドウに「終了見込み」の列が増えた。修正の記録に「修正者」（人か AI か）の列が増えた。 |
| [CR-870](https://github.com/GoodRelax/gr-scheduler/blob/main/change-request/CR-870-the-seven-spec-values-bgqa21-left-open-are-settled.md) | 仕様が決めていなかった 7 つの振る舞いを決めた。基準日が無いまま遅延診断を押すと、基準日が無いので診断しなかったことを知らせる。MSPDI のスキーマに合わないファイルは、スキーマの名を添えて断る。向かう先の違う依存線は、文書の並びで後の線を手前に描く。 |
| [CR-863](https://github.com/GoodRelax/gr-scheduler/blob/main/change-request/CR-863-delay-diagnosis-does-not-mark-a-plan-without-parent-tasks-unreliable.md) | 遅延診断は、親タスクの無い予定を「信頼できない」と印さなくなった。 |
| [CR-878](https://github.com/GoodRelax/gr-scheduler/blob/main/change-request/CR-878-the-fix-choice-buttons-name-the-dependency-line-without-pointing-words.md) | 修正の候補を選ぶボタンの名から指す語を外した。「この依存線を残す」は「依存線を残す」に、「その依存線を消す」は「依存線を消す」に、「基準日を、その実績の日へ進める」は「基準日を実績の日へ進める」になった。 |

### ファイルと GRS JSON

| CR | 何が変わったか |
|---|---|
| [CR-851](https://github.com/GoodRelax/gr-scheduler/blob/main/change-request/CR-851-grs-json-is-reshaped-once-before-beta-and-alpha-files-go-through-a-converter.md) | GRS は GRS JSON の形を β の前に 1 度だけ改め、キーの名と形を 1 つの命名の規則にそろえた。β 版は α 版で保存したファイルを開かずに断り、知らせが [GRS JSON バージョンコンバーターのページ](https://goodrelax.github.io/gr-scheduler/grs-json-converter/) のアドレスを示す。ページはブラウザーの中で動き、ファイルをどこへも送らない。ページは β 版に置き場の無い値を落とし、落とした値を報告に DATA LOSS として並べる。 |
| [CR-865](https://github.com/GoodRelax/gr-scheduler/blob/main/change-request/CR-865-a-newer-file-with-unread-columns-is-refused-and-a-broken-file-asks.md) | 新しい版が保存したファイルに、動いている版が読めない列があるとき、GRS はファイルを開かずに断る。同じ版のファイルに壊れた所があるときは、壊れた所を並べて示し、続けて開くかを尋ねる。 |

### GRS を AI と使う（GRS Relay）

| CR | 何が変わったか |
|---|---|
| [CR-846](https://github.com/GoodRelax/gr-scheduler/blob/main/change-request/CR-846-the-relay-answers-its-page-address-with-read-page-url.md) | GRS Relay は、ページのアドレスと接続の状態を `readPageUrl` の道具で、ページの助けを借りずに答える。ページが接続する前にも、AI はアドレスを尋ねられる。 |
| [CR-851](https://github.com/GoodRelax/gr-scheduler/blob/main/change-request/CR-851-grs-json-is-reshaped-once-before-beta-and-alpha-files-go-through-a-converter.md) | GRS は、Agent API の道具・引数・命令・列挙の値の名を、β の命名の規則で改めた。α 版の手順やプロンプトに従う AI は新しい名を使うこと。α 版の名は通らない。主な改名は下の表にある。Agent API の版は TODO-INTEGRATOR（リリースの日に値を測る）。 |
| [CR-867](https://github.com/GoodRelax/gr-scheduler/blob/main/change-request/CR-867-the-relay-overwrite-setting-is-named-confirms-before-overwrite.md) | GRS Relay は設定 `confirmBeforeOverwrite` を `confirmsBeforeOverwrite` に改めた。GRS Relay は古いキーを読まないので、切にしていた設定は既定の入に戻る。もう一度切にすれば元の動きになる。 |

Agent API の主な改名:

| α 版の名 | β 版の名 |
|---|---|
| `readDelayDiagnostics`・`runDelayDiagnostics`・`issueDelayFixes` | `readDelayDiagnosis`・`runDelayDiagnosis`・`applyFixProposals` |
| `readShownTasks` | `readDrawnTasks` |
| `agentApiVersion`・`schemaVersion` | `pageAgentApiVersion`・`newestKnownGrsJsonVersion` |
| `readSchema` の `which`・`full` | `part`・`returnsWholeSchema` |
| `readDocument` の `includeCarry` | `includesPassthrough` |
| `readSearchRows`・`readTableRows` の `filters` | `followsScreenFiltersAndSort`（真偽の値） |
| `closeWindow` の `which`、`watchChanges` の `waitMs` | `tableWindow`、`waitMilliseconds` |
| 書き出しの 6 つの道具の `overwrite` | `canOverwrite` |
| `applyFixProposals`（α 版は `issueDelayFixes`）の `fixKeys` | `fixProposalKeys` |
| `applyCommands` の `kind` と、多くの命令の名（例: `fitScheduleToScreen`・`cycleTaskPlanActualState`） | `type`・`zoomToFit`・`cycleTaskProgressStatus` ほか、改めた命令の名 |
| `delayDiagnosticsReport`・`delayFixLog`・`delayFixProposals` | `delayDiagnosisReport`・`fixLog`・`fixProposals` |

### 仕様とリポジトリ

次の変更要求は、画面を何も変えません: CR-855 と CR-857（仕様とコードの名を名前の辞書にそろえた）、CR-859（純粋性の札の新しい名）、CR-864（α 版のファイルを断るときの案内がコンバーターのページを指す）、CR-869（GRS Relay への初めの試みと Agent API のアイコンの振る舞いに、仕様を合わせた）、CR-872（仕様の本文で undo を「元に戻す」の 1 語にそろえた）、CR-877（仕様の「フェード」をスロープにそろえた）。

### 直した不具合

TODO-INTEGRATOR: リリースの日に fixed-defects.md に行がある不具合を、`| DFC-nnnn | GRS が今することを書く |` の形で載せる。上の変更要求が直した不具合は、変更要求の行に書いてある。

| DFC | 何を直したか |
|---|---|

内部の修正（利用者に見えないコード・試験・道具の修正）: TODO-INTEGRATOR 件。
