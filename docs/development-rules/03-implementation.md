# 03 実装の規則 —— 識別子・命名・コメント・読みやすさ

⛔ **本書は「レビュー観点の規約」を書き写さない。** 正は
`docs/development-rules/07-review-standards.md` にあり、章と観点の名で引く。
⭐ **本書が持つのは、あちらに無い規則と、この製品に固有の作法だけである。**

---

## 1. ⛔ 仕様にある名前を使って実装する

⭐ **仕様書は名前の正である。** 確定名は `_assets/tbl-glossary.md`、列は 表 T-058、
公開してよい名前は 表 T-064、設定値は `_assets/tbl-settings.md` が持つ。

- ⛔ **仕様が名前を持っている概念に、別名を与えてはならない（MUST NOT）** —— 同じものが 2 つの名で呼ばれた瞬間、
  読む者は「違うものかもしれない」と考えなければならなくなる
- ⛔ **仕様の名前を「言い換えて」はならない** —— `Task` を `Item`、`TaskGroup` を `Row` と呼び替えない
- ⭐ **綴りまで写す。** 仕様が `milestoneGlyph` と綴るなら、コードも `milestoneGlyph` である
- ⚠️ **例外は 1 つだけ** —— **仕様がまだ名前を決めていないもの。** そのときは 2. に従う

### ⭐ 名前を写すのではなく、値を生成する

⛔ **仕様が持つ「値」は、写さずに生成する。** 打ち直した値は、仕様が変わっても黙って古いままになる。
⚠️ **実例**: ある設定値を 2 から 6 へ変えたのに、生成物も型も試験も 1 つとして知らせなかった。
**その値を持っていたのは、試験が組み立てる部品ただ 1 か所だった。**

⭐ **いま原稿から生成されている定数**（増えたらここに足す）:

⛔⛔ **生成される定数を 1 つ足すには、3 か所に書く**（ほかのファイルが読むなら 4 か所）

```
tools/generate_entity_types.py  組の表（`NOT_STORED_` で探せ。行番号で探すな）
tools/generate_entity_types.py  ファイルごとの出力式（`not_stored_block(...)` を並べている所）
docs/development-rules/03-implementation.md  すぐ下の一覧
tools/generate_entity_types.py  公開する写しの一覧（`PUBLISHED_READ_BY_` で探せ）—— ほかのファイルが読むときだけ
```

⛔ **2 つ目を落とすと、黙って何も出ない**（組の表に書いても、出力式が呼ばなければ出力されない）。
⚠️ **3 つ目を落とすと、木と一覧の数が合わないと検査が鳴る。**
⭐ **表 T-206 以外の表から出すときは、その表用の出力式を新しく書く** ——
**`not_stored_block` は 表 T-206 専用である**（`S-132` は 表 T-217 なので `annotation_defaults_block` を足した）。
```
AGENT_API_VALUES_GUARDS              `Agent API` のガードごとの判定（表 T-296 の領域のガードの一覧の式から組む。`tools/generate_state_machine_types.py` が刷る。`CR-767` の波 3）
AGENT_API_VALUES_INITIAL_AXES        `Agent API` の状態機械の初期の種類（表 T-296 の状態の一覧の初期。`tools/generate_state_machine_types.py` が刷る）
BLOCKER_ROW_OF_CAUSE                 遅延診断の壁の名ごとの行（表 T-316 の「名」の欄、`AV-30`。`delay-diagnosis.ts` が読む。`CR-919`）
COLOR_NAME_VALUES                   パレット色の名ごとの描く値（表 T-294。`SvgRenderer` が塗る）
COLUMN_DEFAULTS                      列の既定値（表 T-058 が刷る）
COLUMN_SHAPES                        列の入力の形・選択肢・下限上限（`erd.json`）
DIAGNOSIS_STATUSES                   診断結果の値と昇順（`erd.json` の `DiagnosisStatus`。`IMPS-2400`）
PROGRESS_STATUSES                    進捗ステータスの値と昇順（`erd.json` の `ProgressStatus`。`IMPS-2400`）
DATE_COLUMNS                         日付列の全数（表 T-058）
DEFAULT_CALENDAR_VALUES              既定の暦（表 T-209）
EDITED_BY_SCREEN                     画面を操作する人が `lastEditedBy` に書く語（表 T-229 の `ED-1`。`CR-768`）
ENTITY_ROWS                          実体の行（`erd.json`）
FINDING_LAYERS                       遅延診断の矛盾と疑義の観点ごとの層（表 T-310・表 T-311 の「層」の欄、`DX-3`。`delay-diagnosis.ts` が読む）
ROW_OF_FINDING_REASON                遅延診断の観点の名ごとの行（表 T-310〜表 T-312 の「名」の欄、`AV-25`。`VC-13` は名が 2 つ。`delay-diagnosis.ts` が読む。`CR-919`）
FIELD_ENTRY_VALUES_GUARDS            名前付けと入力欄のガードごとの判定（表 T-292 の領域のガードの一覧の式から組む。`tools/generate_state_machine_types.py` が刷る。`CR-767` の波 3）
FIELD_ENTRY_VALUES_INITIAL_AXES      名前付けと入力欄の各状態機械の初期の種類（表 T-292 の状態の一覧の初期。`tools/generate_state_machine_types.py` が刷る）
FILE_FLOW_VALUES_GUARDS              ファイル操作と問いのガードごとの判定（表 T-290 の領域のガードの一覧の式から組む。`tools/generate_state_machine_types.py` が刷る。`CR-767` の波 3）
FILE_FLOW_VALUES_INITIAL_AXES        ファイル操作と問いの各状態機械の初期の種類（表 T-290 の状態の一覧の初期。`tools/generate_state_machine_types.py` が刷る）
GESTURE_VALUES_GUARDS                身振りのガードごとの判定（表 T-289 の領域のガードの一覧の式から組む。`tools/generate_state_machine_types.py` が刷る。`CR-767` の波 3）
GESTURE_VALUES_INITIAL_AXES          身振りの各状態機械の初期の種類（表 T-289 の状態の一覧の初期。`tools/generate_state_machine_types.py` が刷る）
GRS_DOCUMENT_SCHEMA                  `GRS JSON` を読むときに当てるスキーマの根（`grs-document.schema.json`。`tools/generate_json_schema_validator.py` が刷る）
INTERACTION_RECORD_VALUES_INITIAL_AXES 操作の記録の状態機械の初期の種類（表 T-295 の状態の一覧の初期。`tools/generate_state_machine_types.py` が刷る）
MEDIA_TYPE_OF_EXTENSION              保存の選択面に渡す媒体の型を拡張子ごとに（表 T-024 の媒体の型の欄。`FR-096`、`JDG-2163`、`CR-768`）
NOT_STORED_CHROME_SCALE              `App Header`と`Command Palette`、入口の図形の箱と隙間の縮尺（`S-235`）
NOT_STORED_COMMAND_PALETTE_SIZES     `Command Palette` の掴み帯（`S-135a`）
NOT_STORED_CONFIRMATION_RULE_SIZES   一覧を持つ確認の、見出し部と一覧を隔てる線（`S-242`）
NOT_STORED_DOWNLOAD_ADDRESS          最新版を入手する所の URL（`S-350`。版が新しい文書の案内の `{downloadUrl}`）
NOT_STORED_ABOUT_ADDRESS             概要紹介の頁の所（`S-583`。ヘルプの基本操作の塊の上のリンク、`FR-036`、`CR-748`）
NOT_STORED_PANEL_HEAD_RUN_SIZES      タスクグループパネルの頭の並びの右の隔たりと、折りたたみ込んだ数の字の幅の概算の係数（`S-313` / `S-652` / `S-653`。パネルの幅の床、`IMPS-1253`、`CR-916`）
NOT_STORED_SCHEMA_ADDRESS            刊行する GRS JSON のスキーマの所（`S-540`。書き出す文書の先頭の `"$schema"`、`DR-4`、`CR-699`）
NOT_STORED_RELAY_CONVERTER_ADDRESS   GoodRelax Scheduler Relay が古い版を断るときに添える変換のページの所（`S-638`。`readSchema` の `grsJsonVersionTooOld` の `converterUrl`、取次の束は頁のユニットを読まないので、取次のユニット（`relay-page-admission.ts`）に立つ。`CR-905`）
NOT_STORED_RELAY_CALL_DEADLINE       取次がページの答えを待つ締め切り（`S-654`、`IMPS-2114`、`CR-922`）
NOT_STORED_DUAL_CURSOR_SIZES         2 連カーソルと基準日線の線の太さ（`S-194` / `S-333`）
NOT_STORED_DELAY_MARK_SIZES          遅れの記号 `(!)` の縦棒と点の寸法（`S-328` 〜 `S-331`）
NOT_STORED_REPORT_MARK_SHAPES        遅延診断レポートの疑義・記載漏れ・遅延確定の印の形（`S-658` / `S-659` / `S-661` / `S-662`、表 T-774、`CR-980`）
NOT_STORED_BOTTLENECK_THRESHOLD      ボトルネックとする押し出し日数の下限（`S-397`、`CR-561`。`delay-diagnosis.ts` が読む）
NOT_STORED_DUMMY_ACTUAL_MINUTES      時刻を表示しているときにダミーから置く実績の長さ（`S-585`、`CR-756`。`task-plan-actual.ts` が読む）。写しは 2 つ —— `field-commit.ts` も、未着手のタスクに入れた実績開始日から `actualStop` を求めるときに読む（`PR-4`、`CR-949`）
NOT_STORED_DUMMY_SIZES               実績のダミーを描く幅の上限と、進捗マーカーの径に対する比と、時刻を表示しているときの長さ（`S-180` / `S-247` / `S-585`）
NOT_STORED_END_POINTER_SIZES         本ツールが描くポインタの画像の大きさと縁（表 T-269。`S-249` / `S-294` 〜 `S-297`）
NOT_STORED_ENTRANCE_SIZES            タスクグループパネルの入口の図形の箱・枠・隙間（`S-138` / `S-237` / `S-243`）
NOT_STORED_HELP_SIZES                ヘルプの取り分と列と塊の空き、ツールチップと読み出しの字と余白とポインタからの隔たり、表 T-335 のウィンドウの下限と縁、対話欄の既定の大きさ、リポジトリの所（`S-201` 〜 `S-204` / `S-334` / `S-339` / `S-340` / `S-436` / `S-437` / `S-457` / `S-458` / `S-460` / `S-423` / `S-424` / `S-426` / `S-453` / `S-454` / `S-459`）
NOT_STORED_ICON_SIZES                アイコンの箱と隔たりと入口の枠、タスクグループパネルの入口の隔たり（`S-138` / `S-141` / `S-237` / `S-243`）
NOT_STORED_INTERACTION_RECORD_LIMITS 操作記録の上限（`S-207`）
NOT_STORED_LABEL_SIZES               ラベルの幅の係数と予定日の字の係数（`S-196` / `S-233` / `S-325`）
NOT_STORED_FIT_MARGIN                全体表示で横に残す余白の比（`S-332`）
NOT_STORED_STARTUP_MARGIN_TERMS      起動テンプレートの日程の左端の余白（`S-534`）の 2 つの項（`S-134` / `S-268`、`CR-707`。`view-place.ts` が読む）
NOT_STORED_FILE_STATUS_SIZES         ヘッダーのファイルの状態の 2 段の字の係数（`S-449` / `S-210`、表 T-341 の `HS-7`、`CR-610`）
NOT_STORED_TITLE_STRIP_SIZES         ヘッダーが `Project Title` とファイルの状態に残す幅の下限（`S-648`、表 T-447 の `IMPS-2091`、`CR-904`）
NOT_STORED_AGENT_API_DOT_SIZES       `Agent API` が有効で取次に繋がっていない間の `IC-20` の点の径（`S-647`、表 T-668 の `IMPS-1068`、`CR-890`）
NOT_STORED_FILE_CHOOSER_ID           ファイルを選ばせる面に渡す `id`（`S-452`、`FR-060`、`CR-619`）
NOT_STORED_LIMITS                    取り消しの段数と上限（`S-94` / `S-95`）
NOT_STORED_PALETTE_GROUP_RULE_SIZES  パレットの群の境目の線（`S-143`）
NOT_STORED_PALETTE_ROW_CAP           パレットの 1 つの群が 1 段に並べる入口の数の上限（`S-488`、`CR-652`）
NOT_STORED_ARMED_LABEL_SIZES         パレットの、いま構えているものの名称ラベルの字の大きさ（`S-489`、`CR-652`）
NOT_STORED_OPENED_FILE_READ_DEADLINE 保存の選択面を出す前に、開いているファイルの中身を読む長さの上限（`S-657`）
NOT_STORED_PALETTE_OPENING_SHARE     頁を開いたときにパレットを最小化して出す、`Task Group Lanes` を覆う割合の境（`S-649`、表 T-449 の `IMPS-2092`、`CR-904`）
NOT_STORED_PANEL_DIVIDER_SIZES       `Panel Divider` の掴み帯（`S-134`）
NOT_STORED_PROPERTIES_PANEL_SIZES    `Properties Panel` が開く幅（`S-171`）
NOT_STORED_PROPERTIES_PANEL_FLOOR    `Properties Panel` の幅の下限（`S-248`）
NOT_STORED_PROPERTY_CONTROL_SIZES    操作子 1 つが値の外に要る場所（`S-199`）
NOT_STORED_PROPERTY_FIELD_SIZES      プロパティパネルの欄の寸法（`S-186` 〜 `S-193` / `S-189a` / `S-197` / `S-198` / `S-335` / `S-338`）
NOT_STORED_REPEAT_TIMES              長押しの待ちと刻み（`S-172` / `S-173`）
NOT_STORED_HOLIDAY_SETTINGS_LIST_SIZES 休日の設定の一覧の字の係数と罫線の太さ（`S-240` / `S-241`、表 T-257、`CR-722`）
NOT_STORED_WHEEL_UNITS               ホイールの 1 行の長さと 1 ノッチの画素・行数（`S-514` 〜 `S-516`、表 T-023 の結び、`CR-681`）。写しは 2 つ —— 日程を送る `DomInputSource` と、名簿を送る `DomScreenSurface`
NOT_STORED_DIFFERENCE_REVIEW_SIZES   差分確認の面の幅の下限と縁のまわりの空き（`S-670` / `S-671`、表 T-640 の `IMPS-2383`、`CR-979`）
NOT_STORED_DIFFERENCE_REVIEW_ROW_FLOOR 差分確認の一覧だけをスクロールさせるために残す行の数（`S-672`、表 T-640 の `IMPS-2382`、`CR-979`）
NOT_STORED_EXPORT_CHOOSER_SIZES      保存の面の形式のボタンのあいだの隔たり（`S-517`、`FR-096`、`CR-685`）
NOT_STORED_DROP_CUE_SIZES            ドロップの案内の縁の線の太さ（`S-553`、`OP-17`、`CR-727`）
NOT_STORED_JUMP_LANDING_RIPPLE       飛んだ先の波紋の回数・1 回の長さ・広がる幅（`S-557` 〜 `S-559`、表 T-332 の `SJ-10`、`CR-728`）
NOT_STORED_JUMP_LANDING_RING_SIZES   飛んだ先の囲みと形のあいだ・囲みの太さ（`S-555` / `S-556`、表 T-332 の `SJ-10`、`CR-728`）
NOT_STORED_SCALE_MESSAGE_TIMES       表示の倍率のメッセージを出しておく時間（`S-244`）
NOT_STORED_NOTIFICATION_TIMES              時間で消す通知を出しておく時間（`S-542`、表 T-037 の `NT-2`。`CR-712`）
NOT_STORED_ROW_BAND_CEILING_SEARCH   縦軸の上限（帯の側）を探す刻みと許容（`S-238` / `S-239`）
NOT_STORED_TASK_GROUP_BAND_SIZES            タスクグループパネルに引く帯と線の太さ（`S-213`）
NOT_STORED_TASK_GROUP_CONTROL_SIZES         タスクグループの操作子の大きさと右端からの隔たり（`S-140` / `S-313`）
NOT_STORED_TASK_GROUP_CONTROL_EDGE_SIZES    タスクグループの操作子を描く側の、右端からの隔たり（`S-313`）
NOT_STORED_TASK_GROUP_GRAB_ROOM_SIZES       タスクグループの掴み代が取る場所（`S-138` / `S-218`）
NOT_STORED_TASK_GROUP_GRAB_COPY_SIZES       運んでいるタスクグループの写しのずれ（`S-599`、`CR-772`）
NOT_STORED_TASK_GROUP_DROP_RING_SIZES       差し込み線の左端の丸の外径（`S-620`、`CR-789`）
NOT_STORED_TASK_GROUP_GRAB_SIZES            掴んだタスクグループを運び始める距離と、縁で送る幅と速さ（`S-208` / `S-597` / `S-598`、`CR-772`）
NOT_STORED_TASK_GROUP_GRAB_STRIP_SIZES      掴み代とタスクグループ名の隔たり（`S-218`）
NOT_STORED_TASK_GROUP_NAME_SIZES            タスクグループパネルの名前の幅の見積もりの係数（半角 `S-652`・全角 `S-653`、表 T-206 の `IMPS-1967`、`CR-911`）
NOT_STORED_SCROLLBAR_SIZES           スクロールバーの厚みの下限（`S-205`）
NOT_STORED_SPAN_PICTURE_SIZES        期間を固定した絵の `App Header` の帯の高さと `Task Group Lanes` の右の帯（`S-655` / `S-656`、表 T-241 の `IX-13`、`CR-929`）。⛔ `S-205` と兼ねない
NOT_STORED_SCHEDULE_FILTER_BAR_SIZES スケジュールフィルタの帯の高さと字（`S-497` / `S-498`、`CR-661`、`CR-722`）。写しは 2 つ —— 帯を下げる `SingleHtmlShell`、帯を描く `DomScreenSurface`
NOT_STORED_ANNOTATION_SIZES          注記の見せ方の既定（表 T-217 の全行。`S-132` ・ `S-369` 〜 `S-371` ・ `S-374` ・ `S-375`）
NOT_STORED_HIGHLIGHT_HANDLE_SIZES    ハイライトボックスの辺が中点の掴み点を持つ長さの下限（表 T-206 の `S-373`、`CR-558`）
NOT_STORED_ANNOTATION_BOUNDS         その数値の行の下限・上限と鍵（表 T-217。`FR-006` ・ `FR-019`、`CR-558` ・ `CR-559`）
NOT_STORED_CUSTOM_ACTUAL_LIGHTNESS   カスタムカラーの実績の塗りの明度の下限・上限（`S-415` / `S-416`）
NOT_STORED_THEME_SOLVE               テーマ色を色相ごとに解く数 —— 寄せの刻み・上限・4 行の比・地の彩度を割る回数（`S-520` 〜 `S-526`、表 T-366、`CR-683`）
NOT_STORED_DEADLINE_MARK_SIZES       期限の印の径・矢じり・軸の比（`S-365` / `S-366` / `S-367`、`CR-556`）
NOT_STORED_PULLED_NAME_MARK_SIZES    左端に寄せた名前の印の幅の、進捗ステータスマークの径に対する比（`S-646`、表 T-444 の `IMPS-2043`、`CR-888`）
NOT_STORED_BASELINE_OUTLINE_SIZES    変更前の予定の輪郭の破線の刻み（`S-444`、`CR-588`）
NOT_STORED_PARENT_TASK_ARROW_SIZES    親タスクと子タスクの矢印の当たりの太さと、導いた親タスクへの矢印の破線の刻み（`S-485` / `S-486`、`CR-631`）
NOT_STORED_SEARCH_WINDOW_SIZES        検索パネルの大きさと、検索の表と遅延診断レポートの表の列の幅・下限・境目の掴み代（`S-421` / `S-422`、`CR-571`。`S-425` / `S-465` 〜 `S-474`、`CR-629`。`S-475` 〜 `S-481`、`CR-639`。`S-500` 〜 `S-502`、`CR-660`）
NOT_STORED_SEARCH_WINDOW_FONT_SIZES   検索パネルの字の大きさの段（表 T-333、`CR-571`）。写しは 2 つ —— `DomScreenSurface` が描く px を、`ScreenState` が段の並び（`S-429` の段は行の位置）を `AdvanceScreenSession` へ渡す
NOT_STORED_RE_DIAGNOSE_WEIGHT        遅延診断レポートの【再診断】（`IC-168`）の語の字の太さ（`S-623`、`CR-797`）
NOT_STORED_SEARCH_JUMP_INSET         検索から飛んだ先の左端と表示の左端のあいだ（`S-428`、表 T-332 の `SJ-6`、`DFC-1770`）
NOT_STORED_SEARCH_JUMP_HEIGHT_SHARE  飛んだ先の形の縦の中点を置く、帯の下に残る高さの上からの比（`S-554`、表 T-332 の `SJ-5`、`CR-728`）
NOT_STORED_DEPENDENCY_SIZES          依存線の縁の太さの倍率（`S-224`）
NOT_STORED_DEPENDENCY_EMPHASIS_SIZES 選んだ依存線と着地の印の線・両端の囲みに足す太さ（`S-447`、`CR-602`）
NOT_STORED_DOCUMENT_TITLE_SIZES      `Document Title` の字の大きさと左の余白と太さ、`Branding` の縁と席（`S-225` / `S-226` / `S-461` 〜 `S-463`）
NOT_STORED_SELECTION_SIZES           選択の枠の太さ・刻みと、追従しているカーソルの倍率（`S-174` / `S-175` / `S-178`）
NOT_STORED_SIZES                     掴み代・当たり判定（表 T-266 の `S-250` 〜 `S-290` ／ `S-137` ／ `S-230` ／ `S-291` 〜 `S-293`）
NOT_STORED_TASK_HINT_ASSIGNEE_CAP    タスクの説明の担当の行に書く名前の並びの字数の上限（`S-513`、表 T-348 の `TL-7`、`CR-663`）
NOT_STORED_STATE_GROUND_PERCENTS     状態を地で示すときの濃さ（`S-214` / `S-215`）
NOT_STORED_VISIBLE_DAY_FLOOR         見えている範囲に残す日数の下限（`S-229`）
NOT_STORED_HOUR_WIDTH_CEILING        時刻を表示するときの 1 時間の幅の上限（`S-579`、`CR-710`）
NOT_STORED_ZOOM_BOUNDS               倍率の下限・上限（`S-97` / `S-98`）
NOT_STORED_ZOOM_STEP                 1 ノッチの倍率（`S-96`）
NOTIFICATION_MANNER_OF_REASON              通知の理由ごとの作法（表 T-233 の作法の欄と、取り込みの拒否が運ぶ 表 T-220 の行。`_source/notification-reasons.json` から `tools/generate_notification_reasons.py` が刷る。`CR-712`）
NOTIFICATION_DISPLAY_OF_REASON             通知の理由ごとの表示の仕方（表 T-233 の表示の仕方の欄と、表 T-220 の行の家族の値。同じ生成器。`CR-712`）
NOTIFICATION_WORDS_ROW_OF_REASON           通知の理由ごとに語を刷る行（表 T-233 のまとめ方の欄。相乗りしない行は自身。同じ生成器。`CR-712`）
NOTIFICATION_VALUES_GUARDS                 通知のガードごとの判定（表 T-286 の領域のガードの一覧の式から組む。`tools/generate_state_machine_types.py` が刷る。`CR-767` の波 3）
NOTIFICATION_VALUES_INITIAL_AXES           通知の各状態機械の初期の種類（表 T-286 の状態の一覧の初期。`tools/generate_state_machine_types.py` が刷る）
AGENT_API_VERSION                    `Agent API` の版（`AM-1` が返す値。`_source/agent-api-members.json` の `version` から `tools/generate_agent_api.py` が `agent-api-members.ts` に刷る。`CR-765`）
MINIMUM_RELAY_AGENT_API_VERSION      ページが求める GoodRelax Scheduler Relay の最低の版（`AG-12` の ⑦。`_source/agent-api-revisions.json` から同じ生成器が `agent-api-relay-link.ts` に刷り、最初の文が渡す。`CR-905`）
RECOMMENDED_RELAY_AGENT_API_VERSION  ページが勧める GoodRelax Scheduler Relay の版（同上）
MINIMUM_PAGE_AGENT_API_VERSION       GoodRelax Scheduler Relay が求めるページの最低の版（`AG-12` の ⑦。同じ原稿から同じ生成器が `mcp-relay-server.ts` に刷る。`CR-905`）
RECOMMENDED_PAGE_AGENT_API_VERSION   GoodRelax Scheduler Relay が勧めるページの版（同上）
COLUMN_KEY_OF_UNSTORED_ROW           `GRS JSON` が保存しない列を `Agent API` が指す鍵（表 T-749。`tools/generate_agent_column_keys.py` が `search-answer.ts` に刷る。`CR-919`）
ELSEWHERE_DECLARED_FIELDS_MATCH      ほかのコンポーネントが宣言する 表 T-400 の型（`AV-13`・`AV-14`）の欄の名を型で照らす印（同じ生成器。`CR-765`）
MEMBER_PARAMETERS                    引数を持つメンバごとの引数の名の順（表 T-107 の引数の欄。同じ生成器が `relayed-call.ts` に刷る。`CR-765`）
READ_PAGE_URL                        取次が自分で答えるメンバ `readPageUrl` の確定名（表 T-107 の `AM-36` の `answeredBy: relay`、`AG-12` の ④。同じ生成器が `mcp-relay-server.ts` に刷る。`CR-846`）
OPEN_PAGE_IN_BROWSER                 取次が自分で答えるメンバ `openPageInBrowser` の確定名（表 T-107 の `AM-37` の `answeredBy: relay`、`AG-12` の ④。同じ生成器。`CR-880`）
READ_HOW_TO_CONVERT_SCHEDULE_TO_GRS_JSON  取次が自分で答えるメンバ `readHowToConvertScheduleToGrsJson` の確定名（表 T-107 の `AM-42` の `answeredBy: relay`、`AG-12` の ④。同じ生成器。`CR-948`）
READ_SCHEMA                          取次が自分で答えるメンバ `readSchema` の確定名（表 T-107 の `AM-30` の `answeredBy: relay`、`AG-12` の ④。同じ生成器。`CR-846`）
WATCH_CHANGES                        取次が待つメンバの確定名（表 T-107 の `AM-17`。同じ生成器が `mcp-relay-server.ts` に刷る。`CR-765`）
WAIT_MS_KEY                          そのメンバの MCP だけの鍵（`AM-17` の `waitMs`、`AG-12` の ⑤。同じ生成器。`CR-765`）
FILE_NAME_KEY                        書き出しのメンバが保存に受ける MCP だけの鍵（`AM-11`〜`AM-15` の `fileName`、`AG-12` の ⑨。同じ生成器。`CR-796`）
OVERWRITE_KEY                        上書きを許す MCP だけの鍵（`AM-11`〜`AM-15` の `overwrite`、`AG-12` の ⑨。同じ生成器。`CR-796`）
SAVED_EXTENSION_OF                   書き出しのメンバごとに保存の名が終わる拡張子（`AM-11`〜`AM-15` の「何を担うか」の欄。同じ生成器。`CR-796`）
COMMAND_KINDS_BY_UNION               命令の型ごとの命令の名（表 T-108 の行を型ごとに。`_source/document-commands.json` から `tools/generate_document_commands.py` が `edit-document.ts` に刷り、振り分けが読む。`CR-766`）
EDIT_TASK_CLEARS                     直す命令ごとに、消せる欄の指し先の並び（表 T-108 の消せる欄。同じ生成器が命令の型の隣に刷り、並びにない欄を消す命令を断るのに読む。`CR-851`）
EDIT_TASK_STYLE_CLEARS               同じ（その命令の消せる欄）
EDIT_TASK_GROUP_CLEARS               同じ（その命令の消せる欄）
EDIT_HIGHLIGHT_BOX_CLEARS            同じ（その命令の消せる欄）
EDIT_COMMENT_BOX_CLEARS              同じ（その命令の消せる欄）
EDIT_RESOURCE_CLEARS                 同じ（その命令の消せる欄）
EDIT_PROJECT_CLEARS                  同じ（その命令の消せる欄）
EDIT_DOCUMENT_SETTINGS_CLEARS        同じ（その命令の消せる欄）
EDIT_VERTICAL_ZOOM_CLEARS            同じ（その命令の消せる欄。`CM-120` は画面の内の命令で、消せる欄を持たない。`CR-919`）
EDIT_TABLE_WINDOW_SEARCH_WINDOW_CLEARS 同じ（その命令の消せる欄）
EDIT_TABLE_WINDOW_DELAY_DIAGNOSIS_REPORT_WINDOW_CLEARS 同じ（その命令の消せる欄）
EDIT_TABLE_WINDOW_RESOURCE_LIST_WINDOW_CLEARS 同じ（その命令の消せる欄）
LENGTH_LETTERS                       長さを綴る字（`TX-10`。表 T-108 の `TypedLag.lagUnit` の値。同じ生成器が `properties-panel.ts` に刷る —— `name-label.ts` には同じ値を型 `LengthLetter` として刷る。`CR-766`）
SHAPE_OF_COMMAND_KIND                命令の種類ごとの形（表 T-108 の行ごとに、要る値・持てない値・値の型。同じ生成器が `grs-json-schema.ts` に刷り、`commandShapeFaults` が読む。`DFC-2856`）
REGION_TABLE                         領域の遷移表（状態ごとの運ぶ値・初期の子・entry と exit、出来事 → 状態 → 枝の升、根の升、ガードの包み）。共有の 1 段 `stepByTable` が引く（表 T-249 の `SF-12`、`CR-928`）。名簿は無く、手書きの部分がこの名を読む領域のユニットにだけ `tools/generate_state_machine_types.py` が刷る —— 全部の領域で同じ名なので、領域を移す PR はこの一覧に触らない
MEMORY_ONLY_KEYS                     `GRS` の中だけが持ち、ファイルに書かない鍵の並び（`_source/erd.json` と `_source/settings.json` の `onlyIn` が `memory` の行。`IMPS-2435`・`IMPS-2436`・`IMPS-2439`、`CR-1003`。`tools/generate_grs_json_file_shape.py` が刷る）
ROOT_KEYS                            文書の根の鍵の並び（`grs-document.schema.json` の根の `properties`。`DR-1`・`DR-4`、`CR-768`）
SCHEDULE_COLORS                     日程の色（表 T-236 のうち `SvgRenderer` が塗る分）
SCHEDULE_COLORS_SOURCES             その行のうち、ほかの行を継ぐ行と継ぎ先（表 T-366 で寄せた行を継ぐ行が、寄せた値で描かれるため。`CR-683`）
SAVE_FILE_FORMS                      `FileGateway` が保存する形の並び —— 表 T-024 の「`IC-2` に出す」が「出す」の行の行 ID（`FR-096`、`CR-768`）。`SingleHtmlShell` が選ばれた行を形にする。型 `SaveFileForm` は `FileGateway` に同じ生成器が刷る
SCHEMA_DEFS                          そのスキーマの `$defs`（`GRS_DOCUMENT_SCHEMA` と同じ生成器）
SCREEN_COLORS                       画面の地の色（表 T-236 のうち `DomScreenSurface` が塗る分）
SCREEN_VALUES_GUARDS                 画面の値のガードごとの判定（表 T-280 の領域のガードの一覧の式から組む。`tools/generate_state_machine_types.py` が刷る。`CR-767` の波 3）
SCREEN_VALUES_INITIAL_AXES           画面の値の各状態機械の初期の種類（表 T-280 の状態の一覧の初期。`tools/generate_state_machine_types.py` が刷る）
SCREEN_VALUES_INITIAL_CHILDREN       入れ子の状態に入ったときの子の種類（表 T-280 の状態の一覧の初期。同じ生成器）
SEARCH_COLUMN_WIDTH_ROWS             検索の表と遅延診断レポートの表の列ごとに、既定の幅を持つ 表 T-206 の行（`S-466` 〜 `S-481`・`S-500` 〜 `S-502` の値の欄が名指す列から、`CR-660`）
SELECTION_VALUES_GUARDS              選択のガードごとの判定（表 T-293 の領域のガードの一覧の式から組む。`tools/generate_state_machine_types.py` が刷る。`CR-767` の波 3）
SELECTION_VALUES_INITIAL_AXES        選択の状態機械の初期の種類（表 T-293 の状態の一覧の初期。`tools/generate_state_machine_types.py` が刷る）
SETTINGS_CONSTANTS                   文書に保存しない設定の値（`_assets/tbl-settings.md` の見出しに「文書には保存しない」とある表。表 T-064 の `PI-2`、`CR-572`）
SETTINGS_BOUNDS                      その下限・上限
SETTINGS_DEFAULTS                    見せ方の群の既定値
SETTINGS_DERIVED                     他の鍵の式で書かれた既定値（⭐ 答えではなく式そのものを刷る）
SHAPE_FIELDS_MATCH                   命令が運ぶ形のうち、ほかのコンポーネントが手で宣言する型（`RememberedActual`）の欄の名を 表 T-108 の原稿と型で照らす印（`_source/document-commands.json` から `tools/generate_document_commands.py` が `edit-document/` の和のユニットに刷る。`CR-766`）
SHOW_MODE_GUARDS                     タスクグループの木のガードごとの判定（表 T-328 の領域のガードの一覧の式から組む。判定はどれも 1 つの入力を受ける。`tools/generate_state_machine_types.py` が刷る。`CR-768` の C 部の後）
SHOW_MODE_TRANSITIONS                タスクグループの木の状態遷移表の升を 1 つずつ並べたもの（表 T-328。`tools/generate_state_machine_types.py` が `task-group-folding.ts` に刷る）
STATES_IN_TABLE_ORDER                進捗ステータスの 5 つの値を表 T-019a の行の順に並べた物（用語集の `progressStatus` の下の語と `xSpecTableRowId` から、`CR-939`）。`ScreenRenderer` の検索パネルが行の語を値に当てる。型 `ProgressStatus` は `Schedule` に同じ生成器が刷る
PROGRESS_COLUMN_SETS                 タスクが同時に持てる進捗の列の組（表 T-019）。GRS JSON のスキーマの Task の規則のうち、列があるかないかだけを問う規則から刷る（`CR-949`）。`DocumentCodec` の json-codec.ts が読み込みで組を照らす。型 `ProgressColumnSet` は MSPDI の読み込みが返す形を作る
TEXT_COLUMN_LENGTHS                  文字の列ごとの字の数の下限と上限と、文書の中の置き場（刊行するスキーマの `maxLength`、表 T-768 の `IMPS-2220`。識別子の列を除く。`CHANGE_LOG_TEXT_LENGTHS` と `TASK_NOTES_MAX_LENGTH` を畳んだ。画面・命令・読む路が読む。`CR-951`）
VISIBLE_ELEMENT_BY_ENTRY             表示の切り替えの入口が反転する 表 T-202 の真偽の鍵（表 T-109 の `切り替える設定値`。`FR-049`、`CR-589`）。写しは 3 つ —— 翻訳係・`Command Palette`・`App Header`
GUIDE_CURSOR_MODE_BY_ENTRY           ガイドカーソルの入口が書く `S-66` の値（同じ欄。`FR-048`、`CR-589`）。写しは 2 つ —— 翻訳係・`Command Palette`
WATERMARK_UNLOCK_DIGEST              既定の透かし解除パスワードの SHA-256（表 T-207 の `S-101`）
WATERMARK_MARKS                      透かしを描く 4 値のうち色でないもの（表 T-207 の `S-220` / `S-221` / `S-222` / `S-102`）
NOT_STORED_RULER_WEEKDAY_SIZES       目盛の曜日の段の文字の大きさの係数（表 T-206 の `S-219`）
NOT_STORED_WATERMARK_NAME            透かしに出す名前の既定値（表 T-206 の `S-99a`）
NOT_STORED_TYPEFACES                 画面と書き出す絵のすべての字の書体の並び（表 T-206 の `S-246`）
NOT_STORED_NAME_LABEL_WEIGHT         タスクとマイルストーンの名称ラベルの字の太さ（表 T-206 の `S-245`）
agentApiEnablingStateMachine         ステートマシン（定義）の値。初期の状態を持ち、`*_INITIAL_AXES` がそれを読む（表 T-296。`tools/generate_state_machine_types.py` が刷る。`DFC-3742`）
agentApiRelayLinkStateMachine        ステートマシン（定義）の値。初期の状態を持ち、`*_INITIAL_AXES` がそれを読む（表 T-296。`tools/generate_state_machine_types.py` が刷る。`DFC-3742`）
armModeStateMachine                  ステートマシン（定義）の値。初期の状態を持ち、`*_INITIAL_AXES` がそれを読む（表 T-280。`tools/generate_state_machine_types.py` が刷る。`DFC-3742`）
scheduleDataTimeZoneDraftStateMachine        ステートマシン（定義）の値。初期の状態を持ち、`*_INITIAL_AXES` がそれを読む（表 T-280。`tools/generate_state_machine_types.py` が刷る。`DFC-3742`）
calendarDraftStateMachine            ステートマシン（定義）の値。初期の状態を持ち、`*_INITIAL_AXES` がそれを読む（表 T-280。`tools/generate_state_machine_types.py` が刷る。`DFC-3742`）
changeDeliveryStateMachine           ステートマシン（定義）の値。初期の状態を持ち、`*_INITIAL_AXES` がそれを読む（表 T-286。`tools/generate_state_machine_types.py` が刷る。`DFC-3742`）
confirmationStateMachine             ステートマシン（定義）の値。初期の状態を持ち、`*_INITIAL_AXES` がそれを読む（表 T-290。`tools/generate_state_machine_types.py` が刷る。`DFC-3742`）
createdTaskNamingStateMachine        ステートマシン（定義）の値。初期の状態を持ち、`*_INITIAL_AXES` がそれを読む（表 T-292。`tools/generate_state_machine_types.py` が刷る。`DFC-3742`）
delayDiagnosisDisplayStateMachine    ステートマシン（定義）の値。初期の状態を持ち、`*_INITIAL_AXES` がそれを読む（表 T-280。`tools/generate_state_machine_types.py` が刷る。`DFC-3742`）
delayDiagnosisReportWindowDisplayStateMachine  ステートマシン（定義）の値。初期の状態を持ち、`*_INITIAL_AXES` がそれを読む（表 T-280。`tools/generate_state_machine_types.py` が刷る。`DFC-3742`）
dropCueDisplayStateMachine           ステートマシン（定義）の値。初期の状態を持ち、`*_INITIAL_AXES` がそれを読む（表 T-280。`tools/generate_state_machine_types.py` が刷る。`DFC-3742`）
dualCursorModeStateMachine           ステートマシン（定義）の値。初期の状態を持ち、`*_INITIAL_AXES` がそれを読む（表 T-280。`tools/generate_state_machine_types.py` が刷る。`DFC-3742`）
fieldEditStateMachine                ステートマシン（定義）の値。初期の状態を持ち、`*_INITIAL_AXES` がそれを読む（表 T-292。`tools/generate_state_machine_types.py` が刷る。`DFC-3742`）
fileOperationStateMachine            ステートマシン（定義）の値。初期の状態を持ち、`*_INITIAL_AXES` がそれを読む（表 T-290。`tools/generate_state_machine_types.py` が刷る。`DFC-3742`）
fullScreenModeStateMachine           ステートマシン（定義）の値。初期の状態を持ち、`*_INITIAL_AXES` がそれを読む（表 T-280。`tools/generate_state_machine_types.py` が刷る。`DFC-3742`）
helpDisplayStateMachine              ステートマシン（定義）の値。初期の状態を持ち、`*_INITIAL_AXES` がそれを読む（表 T-280。`tools/generate_state_machine_types.py` が刷る。`DFC-3742`）
holidaySettingsWindowDisplayStateMachine  ステートマシン（定義）の値。初期の状態を持ち、`*_INITIAL_AXES` がそれを読む（表 T-280。`tools/generate_state_machine_types.py` が刷る。`DFC-3742`）
interactionRecordingStateMachine     ステートマシン（定義）の値。初期の状態を持ち、`*_INITIAL_AXES` がそれを読む（表 T-295。`tools/generate_state_machine_types.py` が刷る。`DFC-3742`）
landingMarkDisplayStateMachine       ステートマシン（定義）の値。初期の状態を持ち、`*_INITIAL_AXES` がそれを読む（表 T-280。`tools/generate_state_machine_types.py` が刷る。`DFC-3742`）
milestoneListDisplayStateMachine     ステートマシン（定義）の値。初期の状態を持ち、`*_INITIAL_AXES` がそれを読む（表 T-280。`tools/generate_state_machine_types.py` が刷る。`DFC-3742`）
notificationDisplayStateMachine            ステートマシン（定義）の値。初期の状態を持ち、`*_INITIAL_AXES` がそれを読む（表 T-286。`tools/generate_state_machine_types.py` が刷る。`DFC-3742`）
dialogDisplayStateMachine              ステートマシン（定義）の値。初期の状態を持ち、`*_INITIAL_AXES` がそれを読む（表 T-280。`tools/generate_state_machine_types.py` が刷る。`DFC-3742`）
paletteDisplayStateMachine           ステートマシン（定義）の値。初期の状態を持ち、`*_INITIAL_AXES` がそれを読む（表 T-280。`tools/generate_state_machine_types.py` が刷る。`DFC-3742`）
parentTaskLinksDisplayStateMachine   ステートマシン（定義）の値。初期の状態を持ち、`*_INITIAL_AXES` がそれを読む（表 T-280。`tools/generate_state_machine_types.py` が刷る。`DFC-3742`）
pointerPressStateMachine             ステートマシン（定義）の値。初期の状態を持ち、`*_INITIAL_AXES` がそれを読む（表 T-289。`tools/generate_state_machine_types.py` が刷る。`DFC-3742`）
propertiesPanelContentStateMachine   ステートマシン（定義）の値。初期の状態を持ち、`*_INITIAL_AXES` がそれを読む（表 T-280。`tools/generate_state_machine_types.py` が刷る。`DFC-3742`）
resourceListWindowDisplayStateMachine  ステートマシン（定義）の値。初期の状態を持ち、`*_INITIAL_AXES` がそれを読む（表 T-280。`tools/generate_state_machine_types.py` が刷る。`DFC-3742`）
scaleMessageDisplayStateMachine      ステートマシン（定義）の値。初期の状態を持ち、`*_INITIAL_AXES` がそれを読む（表 T-280。`tools/generate_state_machine_types.py` が刷る。`DFC-3742`）
searchWindowDisplayStateMachine       ステートマシン（定義）の値。初期の状態を持ち、`*_INITIAL_AXES` がそれを読む（表 T-280。`tools/generate_state_machine_types.py` が刷る。`DFC-3742`）
selectionStateMachine                ステートマシン（定義）の値。初期の状態を持ち、`*_INITIAL_AXES` がそれを読む（表 T-293。`tools/generate_state_machine_types.py` が刷る。`DFC-3742`）
taskGroupGrabStateMachine            ステートマシン（定義）の値。初期の状態を持ち、`*_INITIAL_AXES` がそれを読む（表 T-289。`tools/generate_state_machine_types.py` が刷る。`DFC-3742`）
timeShiftDraftStateMachine           ステートマシン（定義）の値。初期の状態を持ち、`*_INITIAL_AXES` がそれを読む（表 T-280。`tools/generate_state_machine_types.py` が刷る。`DFC-3742`）
tooltipDisplayStateMachine           ステートマシン（定義）の値。初期の状態を持ち、`*_INITIAL_AXES` がそれを読む（表 T-280。`tools/generate_state_machine_types.py` が刷る。`DFC-3742`）
unsavedEditsStateMachine             ステートマシン（定義）の値。初期の状態を持ち、`*_INITIAL_AXES` がそれを読む（表 T-290。`tools/generate_state_machine_types.py` が刷る。`DFC-3742`）
watermarkDisplayStateMachine         ステートマシン（定義）の値。初期の状態を持ち、`*_INITIAL_AXES` がそれを読む（表 T-280。`tools/generate_state_machine_types.py` が刷る。`DFC-3742`）
wholeScheduleShiftDraftStateMachine  ステートマシン（定義）の値。初期の状態を持ち、`*_INITIAL_AXES` がそれを読む（表 T-280。`tools/generate_state_machine_types.py` が刷る。`DFC-3742`）
```

⭐ **この一覧は機械が見ている** —— `.claude/skills/spec-graph-check/check-generated-constants.py` が検査 30 として走り、**木の生成された `const` と本一覧が同じ集合を名指しているか**を数える。⛔ **足し忘れれば `check.sh` が落ちる。**⭐ **わざと 1 行消して落ちることを確かめてある**（`NOT_STORED_ICON_SIZES` を抜くと `FAIL` と、木と一覧の本数の食い違いを告げる）。⚠️ **数え方は生成器を走らせない** —— `// <generated -- do not edit by hand>` 〜 `// </generated>` の中だけを読むので、**生成物が古くても答えは変わらない。**
⭐ **数え方**: `src/` の生成ブロックの行頭の `const` を、**`export` の有無に依らず**全部拾う。
⚠️ `export const` だけを数えると、下の公開の規則で `export` を外した定数が、木から消えたと読まれる。
⚠️ 一覧には `tools/generate_json_schema_validator.py` が刷る 2 つ（`GRS_DOCUMENT_SCHEMA` / `SCHEMA_DEFS`）も載る —— 数え方が生成器を問わないからである。
⛔ **「増えたらここに足す」と書くだけの一覧は、機械が見ていなければ、増やした者が足し忘れても誰も気づかない。**

⚠️ **下の 2 つは、表 T-206 の行が値を持たず 表 T-201 の行を名指している初めての例である**（`S-96` → `S-53`）。
⛔ **これを運ぶ道が無いあいだ、ズームの 3 値は `src/` のどこにも届いておらず、`InputContext.zoomStep` が作れないために `FT-1`（ポインタと打鍵の経路）が丸ごと塞がっていた。**

⚠️ **`SETTINGS_DEFAULTS` が持つのは「その式を、指し先も既定値のままで解いた答え」だけである。** ⛔ **指し先が動いた瞬間に古くなる。**
⭐ **だから式を要る側は `SETTINGS_DERIVED` を読む** —— `S-2`（タイムルーラーの高さ）は `S-3` に追随するので（`FR-039`）、文字が変わるたびに解き直す。
⚠️ **実例**: これが無かったあいだ、`edit-document-settings.ts` が `rulerFont * 3 + 6` と打ち直しており、**その `6` は後に `S-136` という 1 行になった**（`CR-200`）。⭐ **鍵の名はリテラル型で刷るので、原稿で鍵を改名すると型検査が落ちる。**

⚠️ **表 T-206 の行は、値の種類ではなく**使うユニット**で分ける。** ⭐ 同じ掴み代でも
表 T-266 の `S-250` 〜 `S-290` は `item-hit-area.ts`（`Entity`）へ、`S-134` は `screen-frame.ts`（`Adapter`）へ行く ——
⛔ **1 つの定数に相乗りさせると、片方のユニットが他方の値を持つことになる**（1. の重複）。
**どの行がどのユニットへ行くかは `tools/generate_entity_types.py` が決める。**

### ⛔ 生成定数に `export` を付けるのは、ほかのファイルが読む写しだけ（JDG-139）

⭐ **利用者の裁定（2026-09-16）** —— 生成器は、ほかのファイルが読む生成定数にだけ `export` を付ける。
⭐ 利用者の問いは「公開する者だけPublicにするもんじゃない？」である。
⚠️ **判定は名前ではなく写しで行う。**
写しとは、定義したファイルと名前の組である。
1 つの名前は、それを使うユニットごとに刷られる（上の注）。
⛔ 名前で数えると、ある写しを誰も読んでいないのに、同じ名前の別の写しが読まれているせいで公開のまま残る。

| 何が | 規則 | 誰が落とすか |
|---|---|---|
| `export` の付いた写し | `src/` のほかのファイルが少なくとも 1 つ import している（試験の import は数えない —— 第 3 段） | 検査 30 |
| `export` の無い写し | ほかのファイルが読んでいない | 名前での import は `tsc`。<br>名前空間を文字列の鍵で読む形（`(ns as Record<string, unknown>)['NAME']`）は `tsc` を素通りし、実行時に黙って `undefined` になるので、検査 30 |
| どの写しに `export` を付けるか | `tools/generate_entity_types.py` の一覧に書く。<br>`PUBLISHED_READ_BY_SRC` は `src/` が読む写し、`PUBLISHED_READ_BY_TESTS_ONLY` は試験だけが読む写しである。<br>一覧に無い写しは `export` の無い `const` として刷られる | 一覧が、生成器の刷らない定数を名指せば生成器が止まる。<br>一覧と木の食い違いと、2 つの群の取り違えは検査 30 |
| 自分のファイルの中でも読まれない写し | 生成しない。<br>`export` を外せば `noUnusedLocals` で落ち、公開のまま残せば消費者の無い公開名になる | `tsc` |

⭐ **一覧は、生成のときに import から割り出さず、手で書く。**
公開はユニットの顔を決めることなので、import を足した者に自動で与えず、差分の 1 行として残す。
生成器の出力も、原稿と生成器だけで決まる（試験の import が増えても減っても変わらない）。
⚠️ **実例**: `NOT_STORED_TASK_GROUP_CONTROL_OUTER_SIZES` は `CR-397` で床の式が `screen-regions.ts` へ移ったあと、自分のファイルを含めて誰にも読まれないまま刷られ続けていた。
第 1 段で生成をやめた。

⭐ **3 段で進めた。3 段とも済んでいる（第 3 段は 2026-10-08、`DFC-619`）。**

| 段 | すること | 検査 30 が数える「ほかのファイル」 |
|---|---|---|
| 1（済） | どのファイルからも読まれない写しの `export` を外す | `src/` と `tests/` |
| 2（済） | 試験だけが読む写しを読む試験を、期待値を設定表から読む形に直す（2026-10-04、`tests/fixtures/setting-number.ts` の `settingNumber`・`generatedConstantOf`） | `src/` と `tests/` |
| 3（済） | `PUBLISHED_READ_BY_TESTS_ONLY` を空にする。<br>最後の 1 写し —— `tools/generate_state_machine_types.py` の `TRANSITIONS_READ` が刷る `TREE_STATE_TRANSITIONS`（`src/use-case/edit-document/task-group-folding.ts`）—— は、`tests/contract/tree-state-machine.contract.test.ts` が刷った文字列を読む形にし、`export` の無い `const` で刷る（2026-10-08、`DFC-619`） | `src/` だけ（検査 30 の `READERS_THAT_PUBLISH`） |

⭐ **いまの数は検査 30 が毎回刷る**（`python .claude/skills/spec-graph-check/check-generated-constants.py` の `OK` の行）。
⚠️ 第 1 段を当てた日（2026-09-16）の実測: 48 名・56 写し。
うち `export` の付いた写しは 29（`src/` が読む 13、試験だけが読む 16）、ほかのファイルが読まない写しは 27 である。
⭐ **検査 30 の自己試験**（`--self-test`）は、メモリに持った木を 6 通りに破り、どれも赤になり、破る前の木が緑であることを確かめる。
⚠️ **検査 30 が見ないもの**: 試験がソースを文字列として読み、`export const 名前` を探す形。
import ではないので読み手として数えない。

### ⭐ 生成した判定は、関数の大きさ（検査 60）と集まりの写し（検査 69）で数えない

⭐ **調整役の裁定（2026-10-23、`CR-767` の波 3）** —— 生成器が原稿のガードの式から組んだ判定（`<STEM>_GUARDS`）の大きさは、式の大きさである。縮めるのは仕様の仕事で、コードの側で割らない。判定の中の並びは式の項であり、仕様が使い回すために出す集まりではない。
⛔ 免除は、囲みの頭が名指す生成器が `tools/` に在り、そのファイルを書くと答え（`--units`）、`--check` が緑の囲みの中だけ（`.claude/skills/spec-graph-check/generated_fences.py`）。その生成器が書かないファイルの囲みは赤、手で書いた関数と並びは今までどおり数える。

### ⛔ 画面の語は、変わらない ID で引く。語そのものをコードに書かない（`JDG-3836`・`JDG-3837`）

⭐ **画面の語を改めるのは、データの変更だけにする。** コードを書き換えずに済ませる。

- ⭐ **画面に出す語は、原稿 `docs/spec/_source/display-words.json` に置き、GRS の行 ID（例: `IC-7`・`PR-1`・`K-1`）をキーにする。** src は、`npm run gen` が作った写しを行 ID で引く
- ⛔ **コードは、用語集 `docs/spec/_source/glossary.json` の `key` で語を引かない（MUST NOT）** —— `key` は辞書の中の ID で、語を改名するたびに変わる（基準書の付録 A.2、`renames[]`）。`key` で引くと、画面の語を改めるたびにコードが変わる
- ⛔ **コードは、画面の語の文字列を直に書かない（MUST NOT）** —— 語は原稿にだけ書く。改名では原稿を直し、`npm run gen` で写しを作り直す
- ⚠️ **仕様の文と試験は、画面の語をそのまま引くことがある**（例: 「フェード」は試験 18 ファイル・仕様 18 ファイル、2026-11-25 に `grep -rlF` で数えた）。改名では、前の名で全部のファイルを検索し、置き換え、後で前の名が記録の外に 0 件であることを確かめる（基準書の付録 A.2 の手順）
- ⭐ **名を決めにくい物と、改名の多い物には、半端な名を付けない** —— 例: 画面の要素の名、多人数で作る部分。変わらない ID をキーにし、名をデータで持ち、改名を前提に作る。改名が起きても、検索と置き換えで済む（`JDG-3837`）

---

## 2. ⛔ 名前を足すときは、名が体を表すこと

⭐ **必要なら名前を足してよい。** ⛔ **ただし、その識別子の意味と責務が読んで分かること。**
⛔ **名前を改めるときは、規則 02 の 2.6「名前を改めるときの手順」に従う**（07 の付録 A.2）—— 前に古い名前で全部のファイルを検索し、用語集に改名の履歴を残し、後で古い名前の当たりを数える。

⚠️ **品詞・接頭辞・単位の規約は既にある。書き写さない:**

| 何を決めたいか | どこ |
|---|---|
| クラス・コマンド・クエリ・イベントの品詞 | `R2` の品詞の規約 |
| Boolean は `is` / `has` / `can` / `should` で始める | `R2` |
| コレクションは複数形 | `R2` |
| 単位が固定の量は名前に単位を入れる（`timeoutMs`）| `R2` |
| 層ごとのコンポーネント名（Entity は名詞、UseCase は動詞句 …）| `R2` の層別表 |
| 純粋性の 4 値と `@purity` タグ | `R7` |

### ⭐ 足す前に自問する 3 つ

1. **仕様に同じ概念の名前が既に無いか**（1. に戻る）
2. **その名前は「何であるか」を言っているか、「どう作ったか」を言っていないか** ——
   ⛔ `parsedDataList` ではなく `acceptedTasks`
3. ⚠️ **範囲・限界を含む名前は、境界を含むかどうかが名前から分かるか** ——
   `min` / `max` は**含む**、`begin` / `end` は**終端を含まない**、`first` / `last` は**含む**。
   ⭐ **この 3 組を混ぜない**

⛔ **`data` / `info` / `tmp` / `obj` / `manager` / `helper` / `util` は名前ではない。**

### ⭐ 名付けの家の流儀（JDG-2241、CR-771）

| 何 | 形 | 例 |
|---|---|---|
| 値を計算するだけの関数（純粋） | 値の名詞句 —— `xOf`・`xFromY`・`withX`。⛔ `getX` と書かない。⚠️ 頭の語が動詞にも読める `…Of` は、名詞か過去分詞にする | `colorOf`・`geometryFromLayout`・`pressedRowOf` |
| 作用を持つ関数 | 動詞で始める | `applyCommands`・`focusTask` |
| 真偽を返す関数・コードの中だけの真偽の欄 | `is`／`has`／`can`／`should` で始め（`R2`）、肯定の句にする | `isDelayed`・`isPlanSpanningYears`。⛔ `hasNo…` |
| 保存される真偽・外へ出す真偽 | 表 T-006a の `W-10` に従う | `isPlanVisible` |
| 保存される名を写すコードの名 | 保存される名と同じ語で書く | `seenScheduleUpdatedAt`（`scheduleUpdatedAt` を写す）・`selectedTaskGroupIds`（`taskGroupId` を写す） |
| 初期の空の値（モジュールの定数） | `empty…` の camelCase（試験が数百か所で引くので CONSTANT_CASE にしない） | `emptyScreenSession` |
| 種類を言う名 | `Kind`。`Type` は MSPDI の要素名を写す所と、外の API が決めた所だけ | `shapeKind`・`linkType` |
| 呼び返しの欄 | `on` ＋ 出来事 | `onAppHeaderHeightMeasured` |
| 2 つで組の名 | 番号を付けない（`date1`・`date2` と書かない）。仕様の呼び名か役の名で書く | `cursorADate`・`cursorBDate` |

出どころ: 名詞句と動詞の分け方は Swift API Design Guidelines とコマンドとクエリの分離（Meyer）。真偽の頭は typescript-eslint の naming-convention の例と .NET Framework Design Guidelines。

---

## 3. ⛔ コメントは決まった種類だけを書く。「なぜ」を書き、「どう動くか」を書かない

⭐ **コードを見れば分かることをコメントに書かない。** ⛔ **コードを見ても分からない意図を書く。**
⭐ **種類と書く時は [07](07-review-standards.md) の R3「コメント」が持つ** —— `Why`・`Spec`・`Summary`・`Temporary`・`Unimplemented`・`Provisional` と R7 のコメント（`@purity`・`Section`・`Consistency`）。基準書は「ほかの種類を使うなら、先にプロジェクトルールに定める」と言う —— ⭐ **GRS の種類は下の「GRS の種類」の表だけである**（種類の名は子セッションが決める、`JDG-3597`）。
⛔ **コメントの形・置き場・量は `docs/review/comment-rules-src.md`（裁定 17・18、`tests/` は `JDG-62`）が決め、検査 55 が数える。** 本節は何を書くかだけを持つ。
⛔ **コメントは英語の ASCII で書く**（5 節）。下の例も、そのまま書ける形にしてある。

### 書くべきこと

| | 種類 | 例 |
|---|---|---|
| ⭐ **なぜ他の選び方を採らなかったか** | `Why` | `// Why: looping per row would let the stacking order change the winner, so rows are the outer loop.` |
| ⭐ **実装する仕様の行 ID**（仕様の振る舞いを実装する所とテストだけ） | `Spec` | `// Spec: FR-013` |
| ⭐ **危険の理由** | `Trap`（GRS の種類） | `// Trap: treating null and undefined alike marks a task that never finished as complete.` |
| ⭐ **仕様が決めていない所** | `Unimplemented`・`Provisional` | `// Provisional: OPQ-012`（どちらを書くかと一覧の行は規則 06） |
| ⭐ **わざと仕様から外れている暫定のコード** | `Temporary` | `// Temporary: spec says the list is sorted by name; here it is unsorted (DFC-n). Until: DFC-n is fixed.` |

### `Spec` を書く所と書かない所

⭐ **`Spec` は、仕様の振る舞いを実装する所とテストにだけ書く** —— UseCase の公開の関数、コンポーネントの公開面の関数、実装仕様を実装する関数、テスト。⛔ **ほかのコードは呼ぶ側の親を受け継ぎ、`Spec` を書かない**（07 の R3「コメント（Spec）」、ANMS の「親の ID を書く所」）。
⛔ **`Spec` に書けるのは仕様の本文の ID だけである。** 裁定（`JDG`）・不具合（`DFC`）・変更要求（`CR`）・未決の問い（`OPQ`）の ID は親にならない —— 未決の問いは `Unimplemented`・`Provisional` に、不具合は `Temporary` の理由に書く。

### GRS の種類（07 の R3 が「先にプロジェクトルールに定める」とした分）

| 種類 | 書く形 | 書く時 |
|---|---|---|
| Trap | `// Trap: <何をすると何が壊れるか>` | 型・試験・機械検査のどれも止めない壊れ方がある |
| File | `// File: <Name>: <役割を 1 文>` | ファイルの先頭の役割の行。続けて頭の札を置く |
| 頭の札 | `// @unit <UF-n>`・`// @component <Name>, layer <Layer>`・`// @publishes <表と行>`・`// @seam <Name>, ...` | ファイルの先頭。単位・部品・公開する行・継ぎ目を名乗る（検査が読む） |
| 試験の札 | `@unit-test-omitted`・`@external-contract` | 単体テストを省く理由が表 UO にある関数と、外部との約束の行を試す試験（検査 65） |
| Step | `// Step: <1 つの手順>` | `tests/` に限る。押し方の順が自明でない |
| ツールの指示 | `// eslint-disable-next-line <rule> -- <reason>` ほか、ツールが読む形 | ツールが求める時。理由を `--` の後に書く |
| 生成領域の印 | `<generated -- do not edit by hand>` から `</generated>` まで、と出どころの見出し | 生成器が書く。手で書かない（検査 21） |

⚠️ **移る間（計画 `studies/82-anms-ndd-apply-plan/README.md` の B6・B11）**: 2026-11-24 までの形 —— `// see`・`// WHY:`・`// TRAP:`・`// STOP:` と `@provisional PND-n`・`// DEVIATION:`・`// STEP:`・役割の行 —— はまだ木に在る。⛔ **新しく書くコメントは新しい種類で書く。** 検査 55 は移る間だけ新旧の両方を通す。古い形から新しい種類への対応は `docs/review/comment-rules-src.md` の 3 節。

### 書いてはならないこと

- ⛔ **コードの言い換え**（`// i を 1 増やす`）
- ⛔ **仕様の本文の写し** —— **`Spec` で行 ID を書く。** 写すと 2 か所になり、片方が腐る
- ⛔ **値の写し** —— ⚠️ **実例**: 掴み代の注記が `6px` / `15 x 15` / `30 x 20` と数を写しており、
  原稿を変えても古い数を言い続けた。**注記は行 ID を名乗る**
- ⛔ **嘘** —— ⚠️ **実例**: 「これは DOM ではない」と書いたコメントを型検査が拒んだ。
  **注記が事実かどうかは、機械が確かめられる形にしておくほうがよい**
- ⛔ **数と範囲の綴り**（`CM-56 to CM-71`）—— 事実を書いた文は、事実が動くと腐る。⭐ 集合を名乗らせ、数はコンパイラに数えさせる
- ⛔ **未決の問いの中身** —— `Unimplemented`・`Provisional` には ID を 1 つだけ書く。決まっていないこと・探した所・仮の扱いは一覧の行に書く

⭐ **ごみの判定基準は 1 つ** —— **その文を消したとき、失われる規則があるか。無ければごみである。**
⛔ **注に合わせてコードを直すな** —— コードが正しく、理由だけが誤っていた例が何度もあった。注とコードが食い違ったら、仕様で裁け。

### ⭐ 印の使い分け（仕様書・コード・変更要求で共通）

```
⛔  禁止・欠落・本物の欠陥
⚠️  注意・過去に踏んだ罠
⭐  要点
```

⛔ **同じ印を 2 つ並べてはならない（MUST NOT）** —— `⛔⛔` は 135 回、`⭐⭐` は 151 回書かれていたが、
2 つ目が何を足すのかを定めた規則はどこにも無く、読む側には区別できない。
⚠️ 規則に無い印を使ってもよいが、**使う場所で意味を定めること（MUST）** ——
`🔎` は `tbl-settings.md` が自分で「由来が記録されていない」と定めている。

### ⭐ 太字の使い分け

⛔ **太字は文の中の句を指すものであり、文をまたいではならない（MUST NOT）。**
「A。B」を抱えた `**…**` は強調ではなく、星印を着た段落である。
⚠️ 規則が無いと、太字は `01-04-requirements.md` の半分近くにまで広がる ——
半分を指す印は何も指していない。
⭐ どちらも検査 47（`check-marks.py`）が機械的に見ている。

---

## 4. ⭐ 読みやすいコードの常識

⛔ **既に規約が持つものは、ここでは指すだけにする**（[07](07-review-standards.md)）:

| 常識 | どこ |
|---|---|
| 繰り返しを避ける／マジックナンバーを定数にする | `R2.7`（DRY）|
| 1 つの仕事は 1 か所に置く／補助関数を書く前に公開の入口を探す | `R2.21` ／ `R2.22` |
| ネストを 4 段以上にしない／早期 return で平坦にする | `R2.8`（KISS）|
| 今の要求に無い機能を先回りで作らない | `R2.9`（YAGNI）|
| 1 つの関数に複数の抽象度を混ぜない | `R2.11`（SLAP）|
| 関心を分ける（UI と業務、データ取得と業務）| `R2.10`（SoC）|
| 状態を変える操作と値を返す操作を分ける | `R2.13`（CQS）|
| チェーン呼び出しで他人の内部に触らない | `R2.12`（LoD）|
| 驚かせない | `R2.14`（POLA）|
| エラーを握り潰さない／境界とインデックス／資源の生存期間／時刻 | `R3` |
| アルゴリズムとデータ構造・毎フレームの経路 | `R5` |

### ⛔ 規約に無いので、ここで定めるもの

| | 規則 |
|---|---|
| **説明変数・要約変数** | ⭐ **複雑な式には名前を付ける。** `if (task.actualFinish !== null && task.percentComplete === 100)` より `const isComplete = …` を挟む。**名前がその式の説明になる** |
| **変数のスコープを縮める** | ⭐ **変数は使う直前で宣言し、寿命を短くする。** 上で宣言して下で使う形は、間の全行が「この変数に触るかもしれない」場所になる |
| **短さより明確さ** | ⛔ **行数を減らすために意味を潰さない。** 三項演算子の入れ子・1 行に詰めた副作用は短いが読めない |
| **条件は肯定形で書く** | ⭐ `if (!isNotReady)` を書かない。**否定の否定は読む速度を半分にする** |
| **似た処理は似た形で書く** | ⭐ **並んだコードは、並んで見えるように書く。** 見た目の違いは意味の違いだと読まれる |
| **意味のある順序を保つ** | ⭐ 仕様の表が持つ順序（印刷順）を、コードの順序にも保つ。⚠️ **実例**: 掴みの優先順を行 ID の数字順に並べ替えると、表の裁定を 3 つ黙って逆にする |
| **無関係の下位問題を抽出する** | ⭐ その関数の主題でない汎用処理は、別の関数へ出す |
| **試験も読み手のために書く** | 詳細は [04](04-verification.md) |

### ⛔ 描いた寸法の境目は、浮動小数の誤差だけを吸収する比べ方で比べる

⭐ **仕様の「以上」「以下」「未満」「超える」「下回る」は、実数の意味である。**
⛔ **描いた寸法（px）どうしの境目の比較は、`>=` や `<` で直に書かず、浮動小数の誤差だけを吸収する共通の比べ方を通すこと（MUST）。**

| | |
|---|---|
| いまどこに在るか | `src/entity/layout-engine/schedule-geometry/dependency-route.ts` の `isAtLeastDrawnPx`（許容は同じファイルの `DRAWN_PX_ROUNDING`）。<br>⚠️ **通しているのは 表 T-222 の経路の選択だけである** —— ほかの境目はまだ直に比べており、次の段で当てる |
| 許容の大きさ | 描いた寸法の丸めの誤差を吸収し、画面で意味のある差（1px の何分の 1）を決して飲まない値。<br>⚠️ **測って決めた値ではない** —— 導き方は定数の `WHY:` が持つ |
| ⛔ 使ってはならない所 | 日数・件数・時間（ミリ秒）の比較。<br>境目の近くの値を丸めて寄せる目的（誤差より大きい幅を足すこと） |
| ⛔ 境を越えて使うとき | 同じ関数を写して 2 つ目を作らない。<br>ほかのコンポーネントへ公開するには 表 T-064 の行が、新しいファイルへ移すには 表 T-075 の行が要る（検査 26b / 24）|
| なぜ仕様に書かないか（`JDG-138`）| 浮動小数は実装の都合である。<br>仕様に許容を書くと、以上・以下を使うほかの表すべてに同じ問いが生える。<br>退けた案: 仕様に許容を書く、その 1 か所だけ描く比を掛ける前の日数と設定値で比べる（日数を経路の選択へ運び込むことになり、ほかの場所の同じ問題は残る）、試験を緩める |

⚠️ **実例（`DFC-616`）**: 表示の倍率（`S-234`）を掛けると、1 日の幅が 2 進で割り切れない値になる。
2 本のバーの間隔を「2 つの辺の絶対位置の差」で求めるので、入口の走りと数学では等しい間隔が 1 ulp 足りず、表 T-222 の `RP-1` ではなく `RP-4` を選んでいた（`tests/integration/schedule-drawing.sws.test.ts` の `SWS-3`）。

### ⛔ 画面の配置に効く値を、任意の欄で足さない（`JDG-4295`）

⛔ **画面の位置・大きさ・範囲に効く値を入れ物（型）に足すときは、必須の欄にする（MUST）。** 任意の欄（`?`）や既定値つきの引数にすると、読むべき所を型検査が 1 つも指さない。

| | |
|---|---|
| ⭐ 必須にできないとき | その値を読むべき所を `src/` の grep で全部挙げ、Remark に grep の語と件数を書く |
| ⭐ 外周（Framework）の側 | 置く位置は内側の出力から読む。DOM で測った値から求め直さない —— 同じ決まりを 2 か所が持つ |
| ⚠️ 実例（`DFC-3853`） | 日程抽出の帯の高さ（`topBandHeight`）を任意の欄で足したので、パネルを置く DOM の 5 か所が帯を知らないまま残り、帯が頭の操作子を約 60 日覆った。必須の欄にすると、型検査は 59 ファイルを指した |

---

## 5. ⛔ コードは英語・ASCII

⭐ **識別子・コメント・文字列・ログ出力を含む。** 世界に公開する前提である。
⚠️ **日本語の仕様書を引くときは行 ID を書く**（`FR-094` / `GA-5` / `S-262`）—— **本文を訳して写さない。**
⚠️ **例外は、日本語そのものを扱う処理**（分類の欄を解析するなど）。**その場合も、なぜ日本語が要るかを書く。**

⛔ **文字列の鍵は ASCII だけにする。** ⚠️ 制御文字が 1 つ混じると、成果物のハッシュが変わって
**アプリ全体が読み込まれなくなる**（[04](04-verification.md)）。

⭐ **試験が画面の語を符号位置で綴るとき**（`String.fromCharCode(...)` など、本節が ASCII を求めるため）、**解いた語は `docs/spec` にそのまま在ること** —— 検査 77（`.claude/skills/spec-graph-check/check-code-point-words.py`）が解いて引き当てる（`CR-726` の語の改名を、古い綴りの試験が素通りした）。⚠️ わざと仕様に無い綴り（符号化の見本など）は `.claude/skills/spec-graph-check/code-point-words-exempt.txt` に理由を添えて書く。

---

## 5b. ⛔ パスは相対で書く

⛔ **絶対パスを書いてはならない。** ⭐ **書く場所は問わない** —— コード・注記・変更要求・開発の記録・台本、すべてである。

| 何を書くか | 形 |
|---|---|
| リポジトリの中 | ⭐ **リポジトリ root からの相対**（`docs/spec/01-04-requirements.md`）|
| リポジトリの外 | ⭐ **`~` からの相対**（`~/.claude/skills/drawio-uml/scripts/`）|
| 導入された実行ファイル | ⭐ **環境変数か `PATH` から引く。** ⛔ 打ち込まない |
| 相手のメッセージの引用 | ⭐ **途中を伏せる**（`C:\...\06-lower.md`）|

⚠️ **理由**: 絶対パスは、この計算機の利用者名を運ぶ。
⛔ **公開リポジトリでは、push したものは後から消しても履歴に残る。**

⭐ **機械検査に下ろしてある** —— `tools/precheck.py` の 5 つ目の罠が、**編集の前に**落とす。
⛔ **URL は対象外**（`https://` も `file://` も路ではない）。⛔ **`~/` も対象外**（既に相対である）。
⚠️ **`docs/reference/` は交換相手から持ち込んだものなので対象外。**
⚠️ **過去の変更要求に残る 3 か所は掃いていない** —— 利用者名を含まず、**当時そう書いたという記録**だからである
（`CR-122` / `CR-123` / `CR-133`）。⭐ **検査は差分に対して走るので、触らないかぎり鳴らない。**

---

## 6. ⭐ 参考資料を当たる順序（8 条の ⑤）

```
1. docs/spec                                      ⛔ 仕様が勝つ
2. docs/reference/mspdi                           交換相手の正典（XSD ＋ 公式文書）
   docs/reference/wcag                            アクセシビリティの正典
3. studies/03-ui-naming/          前プロジェクトの確定文書
4. studies/08-poc/                動く試作（値を発明せずに済む）
```

⛔ **参考のコードを流用しない。** ⭐ **値と規則だけを採る。**
⚠️ **`studies/01-mspdi/` は README だけである。** 正典は `docs/reference/` にある。
