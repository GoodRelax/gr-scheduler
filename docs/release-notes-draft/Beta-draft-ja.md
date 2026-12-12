<!-- β のリリースノートの下書き。確定版ではない。統合役が、このファイルの名を Beta-<詰めた形>-ja.md に改め、TODO-INTEGRATOR の所を埋める。
TODO-INTEGRATOR の所: 版・タグ・コミット・日付・描画速度の文・内部の修正の件数・CR-879 と CR-880 の状態・変更履歴の範囲。
材料: docs/development-records/changelog.md の 20261107T231746Z 〜 20261209T003000Z の行、change-request フォルダ、develop の git log。 -->

# GoodRelax Scheduler -- Beta-TODO-INTEGRATOR

[English](Beta-draft.md) | 日本語

- 版: `TODO-INTEGRATOR`（ビルド版はコミット `TODO-INTEGRATOR`、TODO-INTEGRATOR）
- タグ: `Beta-TODO-INTEGRATOR`
- 状態: β 版

GoodRelax Scheduler（GRS）の最初の β 版です。1 つの HTML ファイルでできた日程表のエディターで、ブラウザーで動き、インストールもサーバーも要りません。β 版は `Alpha-20261031T105821Z` の次の版で、タスク・コメントボックス・タスクグループのハイパーリンク、形を改めた GRS JSON と α 版のファイルのコンバーター、わかりやすくなった画面の言葉と振る舞い、AI が迷いにくくなった Agent API と GRS Relay が入りました。

## できること

- タスク・マイルストーン・依存関係で日程表を描き、日程表の上のドラッグやプロパティパネルで編集する。
- タスクグループで 1 つの行に複数のバーを置き、アウトラインを畳んで見たい粒度で見る。
- 進捗マーカーで進み具合を記し、コメントボックスとハイライトボックスを日程表に置く。
- タスク・コメントボックス・タスクグループにハイパーリンクを付け、1 回のクリックでアドレスを開く。
- 検索パネルと担当リストでタスクを探し、チェックした行だけを日程表に出す。
- 遅延診断を実行する。遅れる所に印を付けて理由を示し、修正案を出し、修正の記録を `.tsv` で保存する。
- すべての編集を元に戻す・やり直す。
- 英語と日本語、ライトとダークを切り替える。
- ファイルを 1 つウィンドウにドロップするか、［開く］で日程表を開く。
- GRS JSON で保存し、MSPDI（Microsoft Project の XML）を読み込み・書き出す。日程表を PNG・SVG・1 ファイルの HTML で書き出す。

## AI を使う人への新しいこと

- GRS Relay が、ページのアドレスと接続の状態を、GRS Relay 自身で答える。
- Agent API の 4 つのフラグと GRS Relay の 1 つの設定の名が変わった。GRS Relay を更新する前に、下の「AI と使う（GRS Relay）」を読むこと。
- β 版に入る予定: 初めて GRS を見る AI に向けた GRS Relay の案内の書き直しと、既定のブラウザーで GRS のページを開く道具（下の「β に入る予定」）。

## α 版のファイルを開く前に

- GRS JSON の形を β の前に 1 度だけ改めた。α 版で保存したファイルは、保存した形のままでは β 版で開かない。[GRS JSON バージョンコンバーターのページ](https://goodrelax.github.io/gr-scheduler/grs-json-converter/)でファイルを変換する。ページはブラウザーの中で動き、ファイルをどこへも送らない。
- 変換したファイルを確かめるまで、α 版で保存したファイルを残しておくこと。

## 分かっている制約

- TODO-INTEGRATOR: 目標の 60 fps に対する描画速度を、β 版のビルドで測った数で書く。
- スクリーンリーダーには対応していない。
- β 版でも画面は変わることがあり、古い版で保存したファイルは、版の確認を通ったときだけ開ける。使っている版の `GRS.html` を、ファイルと一緒に残しておくこと。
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

各行の CR 番号から、変更要求の詳しい中身へ移れます。変更履歴の `20261107T231746Z` 〜 `20261209T003000Z` の行、`Alpha-20261031T105821Z` の後のすべての変更要求です。TODO-INTEGRATOR: リリースの日に、変更履歴の最後の行と範囲を照らし合わせる。

### 画面と操作

| CR | 何が変わったか |
|---|---|
| [CR-849](https://github.com/GoodRelax/gr-scheduler/blob/main/change-request/CR-849-tasks-comments-and-task-groups-carry-a-hyperlink.md) | タスク・コメントボックス・タスクグループがハイパーリンクを持てる。名称ラベルの右上に小さなリンクのアイコンが出て、1 回クリックすると新しいブラウザーのタブでアドレスを開く。ハイパーリンクを持つタスクグループの名は青い字と下線で描き、ダブルクリックで名前を編集できるように、1 回の押下から 500 ms 待ってアドレスを開く。MSPDI の書き出しはハイパーリンクを外し、外したことを知らせる。 |
| [CR-848](https://github.com/GoodRelax/gr-scheduler/blob/main/change-request/CR-848-a-custom-colour-derives-its-other-theme-side.md) | 片方の明暗のテーマで任意の色を選ぶと、GRS は明るさを反転させてもう一方のテーマの色を導き、2 つの色をファイルに持つ。もう一方の色は自分で選び直せる。 |
| [CR-861](https://github.com/GoodRelax/gr-scheduler/blob/main/change-request/CR-861-the-resource-list-puts-the-selected-column-before-the-resource-name.md) | 担当リストは、選択の列を担当名の左に置く。 |
| [CR-862](https://github.com/GoodRelax/gr-scheduler/blob/main/change-request/CR-862-a-pinned-task-group-is-drawn-even-when-hidden.md) | ピン止めしたタスクグループは、タスクグループ自身か祖先が折りたたまれていても隠れていても描く。 |
| [CR-860](https://github.com/GoodRelax/gr-scheduler/blob/main/change-request/CR-860-the-pre-change-plan-outline-takes-the-current-task-shape.md) | 変更前の予定の輪郭は、UID が一致する今のタスクの形で描く。マイルストーンは菱形、タスクはバーの形のままになる。 |
| [CR-868](https://github.com/GoodRelax/gr-scheduler/blob/main/change-request/CR-868-a-milestone-hangs-its-assignee-label-on-the-earlier-diamond.md) | マイルストーンの担当と進捗のラベルは、予定の菱形と基準の菱形のうち左にある菱形から置く。依存線がラベルを横切らなくなった。 |
| [CR-866](https://github.com/GoodRelax/gr-scheduler/blob/main/change-request/CR-866-the-property-panel-width-follows-the-one-object-it-draws.md) | プロパティパネルの幅は、パネルが欄を描いている 1 つの物の種で決まる。 |
| [CR-871](https://github.com/GoodRelax/gr-scheduler/blob/main/change-request/CR-871-the-folding-controls-say-expand-and-arm-by-what-is-collapsed.md) | 折りたたみの操作子の語を「展開する」にそろえた。操作子の濃さは、タスクグループが折りたたまれているかで決まる。折りたたまれているタスクグループが無いときは、展開する操作子が通知で知らせる。 |
| [CR-874](https://github.com/GoodRelax/gr-scheduler/blob/main/change-request/CR-874-every-text-field-takes-esc-the-same-way-and-the-in-4-ladder-alone-decides.md) | 字を打つ欄の Esc は、どの欄でも同じに働く。1 回目の Esc で編集中の入力を取り消し、焦点を欄から欄を持つ入れ物へ戻す。 |
| [CR-875](https://github.com/GoodRelax/gr-scheduler/blob/main/change-request/CR-875-a-palm-grab-dragged-past-the-click-distance-shows-the-closed-hand.md) | てのひらの掴み代をクリックの距離を超えて引くと、ボタンを離すまで握った手のポインターを出す。 |
| [CR-873](https://github.com/GoodRelax/gr-scheduler/blob/main/change-request/CR-873-the-watermark-is-fainter-larger-and-keeps-its-dark-theme-contrast.md) | 透かしを薄く、大きくした。暗いテーマの濃さは前の版のまま保つ。 |
| [CR-876](https://github.com/GoodRelax/gr-scheduler/blob/main/change-request/CR-876-the-notification-box-is-painted-yellow.md) | 通知ボックスを黄色にした。通知に気づきやすくなった。 |
| [CR-856](https://github.com/GoodRelax/gr-scheduler/blob/main/change-request/CR-856-five-behaviors-the-term-rulings-change.md) | 語の裁定で 5 つの振る舞いが変わった。文書設定に「文書情報」の組が増えた。休日の設定がツールウィンドウになった。遅延診断のレポートに「終了見込み」の列が増えた。修正の記録に「修正者」（人か AI か）の列が増えた。クリティカルパスを GRS が計算しない理由を、ヘルプが説明する。 |
| [CR-870](https://github.com/GoodRelax/gr-scheduler/blob/main/change-request/CR-870-the-seven-spec-values-bgqa21-left-open-are-settled.md) | 仕様が決めていなかった 7 つの振る舞いを決めた。基準日が無いまま遅延診断を押すと、基準日が無いので診断しなかったことを知らせる。MSPDI のスキーマに合わないファイルは、スキーマの正式名称を添えて断る。向かう先の違う依存線は、文書の並びで後の線を手前に描く。 |

### ファイルと GRS JSON

| CR | 何が変わったか |
|---|---|
| [CR-851](https://github.com/GoodRelax/gr-scheduler/blob/main/change-request/CR-851-grs-json-is-reshaped-once-before-beta-and-alpha-files-go-through-a-converter.md) | GRS JSON の形を β の前に 1 度だけ改め、キーの名と形を 1 つの命名の規則にそろえた。α 版で保存したファイルは、保存した形のままでは β 版で開かない。ブラウザーの中で動き、ファイルをどこへも送らない [GRS JSON バージョンコンバーターのページ](https://goodrelax.github.io/gr-scheduler/grs-json-converter/) でファイルを変換する。 |
| [CR-865](https://github.com/GoodRelax/gr-scheduler/blob/main/change-request/CR-865-a-newer-file-with-unread-columns-is-refused-and-a-broken-file-asks.md) | GRS は、新しい版で保存されたファイルに読めない列があるとき、ファイルを開かずに断る。同じ版のファイルに壊れた所があるときは、壊れた所を並べて示し、続けて開くかを尋ねる。 |

### AI と使う（GRS Relay）

| CR | 何が変わったか |
|---|---|
| [CR-846](https://github.com/GoodRelax/gr-scheduler/blob/main/change-request/CR-846-the-relay-answers-its-page-address-with-read-page-url.md) | GRS Relay は、ページのアドレスと接続の状態を `readPageUrl` の道具で、GRS Relay 自身が答える。ページが接続していなくても、AI はアドレスを尋ねられる。 |
| [CR-851](https://github.com/GoodRelax/gr-scheduler/blob/main/change-request/CR-851-grs-json-is-reshaped-once-before-beta-and-alpha-files-go-through-a-converter.md) | Agent API の 4 つのフラグの名を、真偽の名の 1 つの規則にそろえた。`includesPassthrough`・`followsScreenFiltersAndSort`・`returnsWholeSchema`・`canOverwrite` である。古い名を使っていた AI は、新しい名に替える。Agent API の版は `2026-12-05T09:40:40Z` になった。 |
| [CR-867](https://github.com/GoodRelax/gr-scheduler/blob/main/change-request/CR-867-the-relay-overwrite-setting-is-named-confirms-before-overwrite.md) | GRS Relay の設定 `confirmBeforeOverwrite` を `confirmsBeforeOverwrite` に改めた。GRS Relay は古いキーを読まないので、切にしていた設定は既定の入に戻る。もう一度切にすれば元の動きになる。 |
| [CR-869](https://github.com/GoodRelax/gr-scheduler/blob/main/change-request/CR-869-a-first-relay-try-that-never-opened-stays-silent-and-the-pressed-agent-api-entry-means-enabled.md) | GRS Relay への初めの試みが繋がらないときは、GRS は何も告げない。Agent API の入口の押された見た目は、Agent API が有効であることを示し、GRS Relay に接続していることは示さない。 |

### β に入る予定

次の変更要求は、まだビルドに入っていません。TODO-INTEGRATOR: β のビルドに入ったものは上の表へ移し、入らなかったものは行を消す。

| CR | 何が変わるか |
|---|---|
| CR-879 | （β に入る予定。）GRS Relay が AI に渡す案内を、初めて GRS を見る AI に向けて書き直す。`readDelayDiagnosis` の説明に、行の記号（DL-1 など）の読み方とタスクの名前の引き方を書く。完了したタスクを名指さずに「予定を動かして」と頼まれたとき、AI は完了したタスクを動かさない。ダウンロードページの文も今の文にそろえる。GRS が返す答えと名前は変わらない。 |
| CR-880 | （β に入る予定。）AI が GRS Relay に頼んで、人の PC の既定のブラウザーで GRS のページを開かせる道具を足す。アドレスを写す手間がなくなる。道具の名は持ち主の裁定を待っている。 |

### 仕様とリポジトリ

次の変更要求は、画面を何も変えません: CR-855 と CR-857（仕様とコードの名を名前の辞書にそろえた）、CR-859（純粋性の札の新しい名）、CR-864（α 版のファイルを断るときの案内がコンバーターのページを指す）、CR-872（仕様の本文で undo を「元に戻す」の 1 語にそろえた）、CR-877（仕様の「フェード」をスロープにそろえた）。

### 直した不具合

`Alpha-20261031T105821Z` の後に、不具合の台帳（[開いている行](https://github.com/GoodRelax/gr-scheduler/blob/main/docs/development-records/defects.md)・[終わった行](https://github.com/GoodRelax/gr-scheduler/blob/main/docs/development-records/fixed-defects.md)）で閉じた不具合のうち、利用者に見えるものです。上の変更要求が直した不具合は、変更要求の行に書いてあります。TODO-INTEGRATOR: fixed-defects.md から一覧を補い、内部の修正の件数を測る。

| DFC | 何を直したか |
|---|---|
| DFC-3845 | 最も縮小した表示で、WBS の深さを制限しなくなった。 |
| DFC-3844 | まとめて親に結ぶと輪になるときは、理由を名指す知らせで断る。 |
| DFC-2310 | 日付の無いタスクを含む MSPDI のファイルは、知らせを出して断る。 |
| DFC-3631 | 埋め込まれた文書を断るときは、知らせが文書の行を告げる。 |
| DFC-4029 | 向かう先の無い依存線を持つ α 版のファイルも、変換した後は β 版で開く。 |
| DFC-4031 | ハイパーリンクを貼った直後の Esc は、貼ったタイトルを残す。 |
| DFC-4032 | 通知 RS-98 は、件数を数で示す。 |
| DFC-4033 | 選んだ入口は、ポインターを載せても塗りを保つ。 |
| DFC-4035 | 閉じたウィンドウは、ウィンドウのヒントを残さない。 |

内部の修正（利用者に見えないコード・試験・道具の修正）: TODO-INTEGRATOR 件。
