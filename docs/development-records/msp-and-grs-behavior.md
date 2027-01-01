# MS Project と GRS で日程を受け渡すとき

「どうなっているか」「なぜそうなのか」に、1 回で答えるための文書。下の表の「短い答え」を読み、訳と根拠は「詳しい項目」で確かめる。定めは仕様（`docs/spec`）が持ち、仕様と食い違うときは仕様が正しい。

| よくある問い | 短い答え | 詳しい項目 |
| --- | --- | --- |
| 開いてそのまま書き出したのに、なぜ値が変わる？ | 着手したタスクの開始は実績開始に、完了したタスクの終了は実績終了に変えて書く。期間と作業時間は GRS の暦で計算し直す | [交換で優先するもの](#policy)・[渡らないものの一覧](#omissions) |
| 1 日は何分？ 終了が 1/8 なのにバーが 1/7 で終わるのはなぜ？ | 既定は 480 分。1/8 0:00 に終わる仕事が働く最後の日は 1/7 | [単位、勤務時間、暦](#units) |
| GRS で休日出勤を設定したのに、MSP で休みになるのはなぜ？ | MSP は、勤務時間のない稼働日を休みと読む。現行の GRS は勤務時間を書かないことがあり、次のバージョンから必ず書く | [例外日に書く時間帯と CR-992](#holiday) |
| MSP の休日が GRS で違って見える。どの暦を見る？ | GRS はプロジェクトの暦を 1 つだけ使う。タスクの暦と、繰り返す例外日は数えない | [暦の読み込み](#calendar-in) |
| 土日だけの仕事が MSP で 0 日や 99% になる。MSP で保存し直すと GRS で消えるのはなぜ？ | 土日が休みなら働く時間が 0 分になるから。「休日設定」で働く日を稼働日にしてから書き出すと防げる | [土日だけのタスクと再取り込み](#weekend-only) |
| 日曜まで仕事が残っているのに、MSP では金曜で完了に見えるのはなぜ？ | 金曜の後に働く時間が残っていないので、MSP が 99% を 100% にする。働く土日を稼働日にしてから書き出すと防げる | [土日をまたぐタスク](#weekend-crossing) |
| 100% を読んでも完了にならない。実績最終日や中断はどう決まる？ | 完了は実績終了の有無で決まる。実績最終日は `Stop` から読み、なければ実績期間、完了率の順で補う | [進捗の読み込み](#progress-in) |
| 終了日はいつ延びる？ 62.5% や 3 分の 1 はどうなる？ | 予定終了日まで作業しても未完了なら、次の稼働日まで延びる。完了率は整数（63%、33%）で渡り、MSP は整数から実績を計算し直す | [書き出す日付と期間](#dates-out)・[割合と端数](#progress-out) |
| 開始を元に戻しても制約が残るのはなぜ？ 中断後の再開予定日は渡る？ | 現行の GRS は編集のたびに制約を控えるから。仕様とは違う動き。再開予定日は、MSP が終了を延ばすので渡さない | [開始制約と再開予定日](#dates-out) |
| 0 日は必ずマイルストーン？ 材料を付けられる？ | 必ずではない。次のバージョンから、書き出す期間が 0 なら材料と費用を渡さない | [長さ 0 の読み込みと入力](#zero-in)・[マイルストーンの書き出し](#milestone-out) |
| 依存線の向きは？ ラグの 9600 は何日？ | 後続が先行を指す。単位は 0.1 分なので、1 日 480 分なら 2 日 | [依存線とラグ](#links) |
| 番号が同じなら同じ仕事？ 主担当はどの人？ | 番号だけでは決めない。主担当は割り当ての先頭の人 | [UID と担当の順](#identity)・[人の作業時間](#work) |
| 担当なしの行はなぜ消える？ | 古い行を戻すと、MSP が進捗と終了を変えるから | [割り当ての読み込み](#assignments-in) |
| 材料 10 個と毎日 10 個の違いは？ | 10 個は期間が変わっても 10 個。毎日 10 個は期間に比例する。現行は量を保てず、次のバージョンから保つ | [材料の量](#material) |
| 旅費はいくら渡る？ | 金額は渡らない（MSP では 0）。次のバージョンでは、着手前なら「旅費を割り当てた」ことだけが渡る。着手後の費用だけの仕事では割り当ても渡らない | [費用の割り当て](#cost) |
| 前回予定や独自の欄は残る？ | 番号 0 のベースラインは、GRS の前回予定で作り直す。独自の欄は、費用の欄を除いて戻す | [ベースライン](#baseline)・[拡張属性](#fields) |
| XML が GRS で開かない。ファイル全体と一部の行では何が違う？ | 番号・親子・暦の誤りはファイル全体を断る。1 つのタスクの日付の誤りは、該当するタスクだけを除く | [GRS が断る条件](#refusals) |
| XML が MSP で開かない | GRS の今の書き方で開けなかった見本はない。MSP が断る境目は未確認 | [書き出した XML を開くとき](#xml-out) |
| どの版で試した？ 仕様のどこから引く？ | MS Project 16.0.20729、GRS の develop `dd5d3be81` | [記録の読み方](#evidence)・[要求との対応表](#mapping) |

## 1. 基本の考え方

<a id="policy"></a>
### 元の予定を残すには、GRS の文書も保存する

**どうなるか**　MS Project（以下 MSP）と GRS は、日程を XML 形式の MSPDI で受け渡す。GRS は日程に使う値を読み、ほかの項目は書き戻せる範囲で控える。書き出すときは、現在の予定、実績、暦から日付や期間を決める。GRS の文書自体は書き換えない。

**なぜか**　たとえば予定より遅く始めた仕事は、XML の開始が実績開始になる。書き出した XML を GRS で読み直すと、実績開始の日が新しい予定開始になる。元の予定開始は XML に残らない。GRS は元の予定を中間計画にもベースラインにも自動で移さない。担当ごとの古い作業時間を戻すと、直した日程とも食い違う。

画面で MSPDI を開くときは、ファイルを読んで検証を通した後、取り込み方法を選ぶ前に 5 項目の制限を知らせる。MSPDI に書き出す前には 9 項目を知らせる。どちらも毎回表示し、OK で進み、キャンセルで取り込みや書き出しをやめる。Agent API と CLI では制限事項の画面を出さない。

**根拠**　JDG-3606・[JDG-4994](rulings.md)・JDG-5013・JDG-5094、[CR-949](../../change-request/CR-949-percent-complete-from-dates-and-mspdi-progress-record.md)・[CR-961](../../change-request/CR-961-remove-the-task-calendar-uid-that-grs-only-kept.md)。[FR-021 IMPS-878](../spec/spec-ch4-13.md)・[FR-057 EX-2〜4](../spec/spec-ch4-13.md)・[FR-087 OP-24](../spec/spec-ch4-14.md)・[FR-096 IMPS-1033](../spec/spec-ch4-15.md)。[読み込み](https://github.com/GoodRelax/gr-scheduler/blob/dd5d3be8176022c670be1b5a98ba76c9a76d27e3/src/adapter/document-codec/mspdi-codec.ts#L376)・[書き出し](https://github.com/GoodRelax/gr-scheduler/blob/dd5d3be8176022c670be1b5a98ba76c9a76d27e3/src/adapter/document-codec/mspdi-codec.ts#L778)・[制限事項の画面](https://github.com/GoodRelax/gr-scheduler/blob/dd5d3be8176022c670be1b5a98ba76c9a76d27e3/src/adapter/screen-renderer/open-modals.ts#L90)・[表示のタイミング（ADR-004）](../spec/spec-ch5-02.md)。

<a id="evidence"></a>
### 記録の読み方

「現行」は develop の `dd5d3be81`（2027-01-02）の仕様とコードを指す。**次のバージョンから**と記した動きは、`dd5d3be81` にまだ入っていない [PR 373](https://github.com/GoodRelax/gr-scheduler/pull/373)（材料と費用、CR-971）と [PR 383](https://github.com/GoodRelax/gr-scheduler/pull/383)（勤務時間、CR-992）による。2 本が develop に入った後は、「次のバージョンから」の段が現行の動きになり、同じ項目の「現行」の段は前の版の説明になる。

土日の見本 4 本は、PR 373 と PR 383 を合わせた GRS の出力と 1 字も違わない（[照合した版](#evidence-files)）。ただし、g4 の「別の暦」は比較用に人が付けた設定で、GRS は自動で付けない。

| 文中の印 | 根拠と、言えること |
| --- | --- |
| **実機** | MSP で開いた結果。入力 XML、MSP の画面の値、MSP が保存し直した XML を区別する。 |
| **公式資料** | Microsoft Learn や Microsoft の XML の定義書（XSD）について、手元の引用や抽出表で確認できた内容。実機で開いた結果とは別に記す。 |
| **GRS で実行** | 現行の GRS に XML を読ませた、または書かせた結果。MSP の動きの証拠にはしない。 |
| **未確認** | 見本の範囲を超える推測。実機で確かめた結果に含めない。 |

**実機**　2027 年 1 月 2 日、MS Project 16.0.20729 で次の 4 本がすべて開いた。各 37 タスク。以下の番号はタスクの UID で、同じ番号を横に比べられる。

| 略称と入力 XML | 土日の設定 | 比較した 370 個のうち一致 / 要確認 |
| --- | --- | --- |
| d1（`d1-weekend-closed`） | 休み | 331 / 39 |
| e2（`e2-weekend-open-by-day`） | 2/27、2/28 だけ働く | 366 / 4 |
| f3（`f3-weekend-open-by-week`） | 毎週土日も働く | 366 / 4 |
| g4（`g4-weekend-task-calendar`） | 比較用に土日だけの 18 件に別の暦を指定 | 353 / 17 |

4 本から読んだ 1,924 個のうち、比べずに残した 444 個を除くと、比較は 1,480 個。要確認 64 個の内訳は、終了・実績終了・完了率の調整 48 個、期間 0 の人の割合 6 個、端数の影響 10 個。NG と読めなかった値は 0 個。

<a id="evidence-files"></a>
**実機の値の置き場**　本文が引く値は [測った値の表](msp-and-grs-behavior/measured-values.tsv) にある。`run`・`file`・`uid` の 3 列で引く。画面の行は「見えるはずの値」と「MSP で見えた値」、XML の行は「入力の値」と「MSP の保存後の値」を並べる。

| `run` | いつ、何を試したか | 元の資料（プロジェクトの共有フォルダ） |
| --- | --- | --- |
| `final` | 2027-01-01 7:25。進捗・依存線・担当・長い名前。4 本とも開いた | `msp-final-check/results-2027-01-01/final-out/` |
| `placeholder` | 2027-01-01 7:26 ごろ。担当なしの割り当ての書き方 6 通り | `msp-final-check/results-2027-01-01/placeholder-out/` |
| `material-forms` | 2027-01-01 9:43。材料と費用の割り当ての書き方 36 本 | `material-forms-results-2027-01-01.zip` |
| `material-final` | 2027-01-01 10:16。CR-971 の下書きの出力と、書き方を変えた比較用の 9 本。8 本が開き、`c3-cost-amount` は[開けなかった](#xml-out) | `material-final-results-2027-01-01.zip` |
| `material-last-3` | 2027-01-01 22:49。勤務時間を書かない休日出勤（e6・f7・g8）と、期間 0 に割り当てを書いた h9 | `msp-material-last-3-out.zip` |
| `material-weekend` | 2027-01-02 0:20。上の表の d1・e2・f3・g4 | `msp-material-weekend-out.zip` |

どの回も MS Project 16.0.20729 で開いた。見本の人と資材の名前は架空。土日の 4 本と、PR 373 と PR 383（`a8c3f20fa`）を合わせた出力との照合は、共有フォルダの `msp-final-check/results-2027-01-01/material-weekend-findings.md` に残る。CR-971 と CR-992 の変更要求書は、PR 373 と PR 383 が持つ。

<a id="units"></a>
### 1 日の換算、実際の勤務時間、日付の境目

**どうなるか**　GRS は期間を分で数える。所要やラグの 1 稼働日は `Project/MinutesPerDay` 分、指定がなければ 480 分。ある日に何分働けるかは、勤務時間帯とタスクの重なる部分を足す。既定は月〜金の 8:00〜12:00 と 13:00〜17:00 で、祝日は最初から入っていない。計算した期間は例えば 8 時間なら `PT8H0M0S` と書く。

現行の GRS が [XML の期間を分に直す](https://github.com/GoodRelax/gr-scheduler/blob/dd5d3be8176022c670be1b5a98ba76c9a76d27e3/src/adapter/document-codec/mspdi-codec.ts#L172)ときは、`P1D` の 1 日を 24 時間と数える。`MinutesPerDay=480` でも `P1D` は 1,440 分になる。

**なぜか**　1 日を何分に換算するかと、どの日の何時に働くかは別々に設定できる。終了は仕事が終わる瞬間なので、1/8 0:00 終了なら表は 1/8、バーが覆う最後の日は 1/7。終了欄に日付だけを打つと、打った日の既定の終了時刻になる。

**公式資料**　Microsoft Learn の標準カレンダーの例も午前と午後の 2 枠。[引用と既定値 S-106・107・128・580](../spec/_assets/tbl-settings.md)。

**実機**　[土日の 4 本](#evidence)はいずれも入力には `MinutesPerDay` がなく、保存後は 480。別の [BGQA148 の実機記録](owner-qa/goodrelax-qa-b148-finish-day-follow-up.md)では、0:00 区切りの暦で 1/6 0:00〜1/8 0:00 は 2 日、2,880 分だった。同じ「2 日」でも e2 の UID 1 は日勤 2 回で 960 分。日勤の暦で 2/27 0:00 に終わる仕事（`final`、`msp-day`、UID 61）は、MSP では終了が 2/26 17:00 に変わった。

**根拠**　[JDG-5048](rulings.md)・JDG-5070、CR-940・CR-958。[FR-054 IMPS-755〜766](../spec/spec-ch4-11.md)・[FR-057 IMPS-909](../spec/spec-ch4-13.md)・[EX-7・9・12](../spec/spec-ch4-13.md)。[勤務分の計算](https://github.com/GoodRelax/gr-scheduler/blob/dd5d3be8176022c670be1b5a98ba76c9a76d27e3/src/entity/document-model/schedule/working-calendar.ts#L733)・[日時と期間の出力](https://github.com/GoodRelax/gr-scheduler/blob/dd5d3be8176022c670be1b5a98ba76c9a76d27e3/src/adapter/document-codec/mspdi-tasks.ts#L664)。

## 2. MSP → GRS

<a id="refusals"></a>
### XML が開けないとき、何を直せばよいか

**まず見るところ**　画面で開くときは、拡張子が `.xml`（大文字でも可）で、先頭の符号化の印（BOM）と空白を除いた最初の文字が `<` かを確かめる。片方でも違うと MSPDI として読まない。[FR-021 IO-1](../spec/spec-ch4-13.md)・[FR-087 OP-12](../spec/spec-ch4-14.md)・[形式の判別](https://github.com/GoodRelax/gr-scheduler/blob/dd5d3be8176022c670be1b5a98ba76c9a76d27e3/src/adapter/document-codec/document-codec.ts#L110)。

**どうなるか**　下の表は GRS の判定で、どの行も MSP の判定ではない。GRS がファイル全体を断ったときは、今の文書を保つ。取り込める場合は、除いたタスクと参照を反映後の一覧で確認できる。

| 結果 | 確かめるところ | 理由 |
| --- | --- | --- |
| ファイルを断る | XML の閉じ方がおかしい、根の要素が `Project` でない（RS-96）、[上限](../spec/_assets/tbl-settings.md)を超える（ファイル 32 MB、タスク 20,000 件、親子の深さ 64） | 文書として読み取れないか、扱える大きさを超える |
| ファイルを断る | タスクの UID が重複、親子または先行関係が循環、UID 0 のタスクがプロジェクト要約の条件を満たさない | どの仕事を指すか、どの順でたどるかを決められない |
| ファイルを断る | 下の 7 欄に使えない値がある。最初に見つけた要素と値を知らせる（RS-109） | 違う依存関係や稼働日として読み進めるのを防ぐ |
| ファイルを断る | `Calendar` が 1 件もない（IV-7） | 計算用の既定の暦があっても、文書には少なくとも 1 件の暦が必要 |
| ファイルを断る | [プロジェクトに選ばれた暦](#calendar-in)に稼働する曜日がない（IV-17） | 次の稼働日を数えられない。ほかの暦に稼働する曜日があっても補えない |
| ファイルを断る | 例外日の開始日や終了日が範囲外。例えば開始が 1983 年（IV-14） | 受け入れる日付は [1984/1/1〜2149/12/31](../spec/_assets/tbl-settings.md) |
| ファイルを断る | GRS が勤務時間帯として読み込んだ枠が重なる。または、曜日の枠に開始時刻か終了時刻がない（IV-24） | 勤務分を正しく数えられない。前の枠の終了と次の枠の開始が同時ならよい。例外日の枠の片方の時刻がないときは、断らずに元の形を控える |
| ファイルを断る | プロジェクトに選ばれた暦に、時間帯が 6 枠以上ある曜日がある（IV-17） | 1 日に読めるのは [5 枠まで](../spec/_assets/tbl-settings.md)（S-582）。1 つの曜日が読めないと、GRS は同じ暦の曜日を全部控えに回すので、稼働する曜日がなくなる。控えた枠の重なりは IV-24 では調べない |
| 該当するタスクを除く | 予定の開始・終了が欠ける、日付が使えない、終了が開始より前、補った実績が逆転・範囲外、または[長さ 0 のマイルストーンの例外](#zero-in) | 該当する行の日程が成り立たない。ほかの行は生かせる |
| 置き換え・合流の前に聞く | 親や先行がファイルにない、または除かれた。QN-30 に「はい」なら、残った祖先のうち一番近いものを子の新しい親にする。祖先もなければ最上位に置く。先行の線は参照先がないものだけを外す | 日程の一部だけを取り出したファイルでも作業を続けられる |

除いたタスクを指す割り当ても取り込まない。日付を持たない空行とプロジェクト要約は[別扱い](#identity)。

7 欄は `PredecessorLink/Type`（0〜3）、`LagFormat`（3〜12、19〜20、35〜44、51〜53）、`WeekDay/DayType`（0〜7）、曜日と例外日それぞれの `DayWorking`（0、1、false、true）、`Exception/Type`（1〜9）、`Exception/Period`（整数、Type が 1 なら 1 以上）。例えば依存の Type が 4、毎日の例外の Period が 0 なら断る。7 欄の検査では同じ欄の最初の値を見て、空なら欠けた扱いにする。

**仕様と実装の差**　[IMPS-2108](../spec/spec-ch4-13.md) では、`Type=1` の例外の `Period` が安全に扱える整数の上限を超えたらファイルを断る。ところが、e2 の休日出勤に `Period=9007199254740992` を加えて GRS で実行すると、読み込みも文書の検証も通り、UID 1 の出力期間は 960 分だった。

[7 欄の検査](https://github.com/GoodRelax/gr-scheduler/blob/dd5d3be8176022c670be1b5a98ba76c9a76d27e3/src/adapter/document-codec/mspdi-xml.ts#L46)は整数の上限を調べない。[整数に直す処理](https://github.com/GoodRelax/gr-scheduler/blob/dd5d3be8176022c670be1b5a98ba76c9a76d27e3/src/adapter/document-codec/mspdi-codec.ts#L149)で範囲を超えると、[元の文字列は控えに残り](https://github.com/GoodRelax/gr-scheduler/blob/dd5d3be8176022c670be1b5a98ba76c9a76d27e3/src/adapter/document-codec/mspdi-codec.ts#L253)、計算用の `period` は空になる。GRS は 2/27〜2/28 を[一度きりの例外](https://github.com/GoodRelax/gr-scheduler/blob/dd5d3be8176022c670be1b5a98ba76c9a76d27e3/src/entity/document-model/schedule/working-calendar.ts#L47)として数える。

子要素の順が違うだけなら読む。タスクが 0 件でも、暦の検査とほかの検査を通れば開ける。置き換えで開く場合は、既定のタスクグループを 1 つ作る。合流と重ねでは、今のタスクグループが残る。MSP で開いた結果は[別の項目](#xml-out)に記す。

**根拠**　[JDG-4787](rulings.md)・JDG-4538・[JDG-5040・5041](rulings.md)、CR-429・CR-870・[CR-920](../../change-request/CR-920-ruled-import-refusals-notices-and-spec-gaps-before-beta.md)・CR-944・CR-949、[DFC-4108](fixed-defects.md)。[FR-021 MR-1〜4・9〜18](../spec/spec-ch4-13.md)・[FR-023 IMPS-2320・2022・2108](../spec/spec-ch4-13.md)・[FR-341 IMPS-934〜936](../spec/spec-ch4-13.md)・FR-342・[FR-032 IMPS-2001](../spec/spec-ch4-04.md)。[XML の入口](https://github.com/GoodRelax/gr-scheduler/blob/dd5d3be8176022c670be1b5a98ba76c9a76d27e3/src/adapter/document-codec/mspdi-codec.ts#L376)・[7 欄の検査](https://github.com/GoodRelax/gr-scheduler/blob/dd5d3be8176022c670be1b5a98ba76c9a76d27e3/src/adapter/document-codec/mspdi-xml.ts#L44)・[タスクの検査](https://github.com/GoodRelax/gr-scheduler/blob/dd5d3be8176022c670be1b5a98ba76c9a76d27e3/src/adapter/document-codec/mspdi-tasks.ts#L136)・[文書全体の検査](https://github.com/GoodRelax/gr-scheduler/blob/dd5d3be8176022c670be1b5a98ba76c9a76d27e3/src/use-case/validate-imported-document/validate-imported-document.ts#L191)。

**暦の根拠**　[CR-171](../../change-request/CR-171-calendar-with-no-working-day.md)・FR-023 表 T-220 [IV-7・17](../spec/spec-ch6-7.md)・[IV-14](../spec/spec-ch6-7.md)・[IV-24](../spec/spec-ch6-7.md)。[暦と稼働曜日の検査](https://github.com/GoodRelax/gr-scheduler/blob/dd5d3be8176022c670be1b5a98ba76c9a76d27e3/src/entity/document-model/schedule/schedule-invariants.ts#L633)・[例外日の日付の検査](https://github.com/GoodRelax/gr-scheduler/blob/dd5d3be8176022c670be1b5a98ba76c9a76d27e3/src/use-case/validate-imported-document/validate-imported-document.ts#L262)・[曜日と例外日の時間帯の読み分け](https://github.com/GoodRelax/gr-scheduler/blob/dd5d3be8176022c670be1b5a98ba76c9a76d27e3/src/adapter/document-codec/mspdi-calendars.ts#L214)・[時間帯の検査](https://github.com/GoodRelax/gr-scheduler/blob/dd5d3be8176022c670be1b5a98ba76c9a76d27e3/src/entity/document-model/schedule/working-calendar.ts#L922)・[タスクがない場合](https://github.com/GoodRelax/gr-scheduler/blob/dd5d3be8176022c670be1b5a98ba76c9a76d27e3/src/use-case/validate-imported-document/validate-imported-document.ts#L297)・[開く前の検証](https://github.com/GoodRelax/gr-scheduler/blob/dd5d3be8176022c670be1b5a98ba76c9a76d27e3/src/framework/single-html-shell/document-open-flow.ts#L475)。

<a id="calendar-in"></a>
### どの暦と休日で数えるか

**どうなるか**　GRS が計算に使う暦は 1 つ。`Project/CalendarUID` の指す暦、なければ最初の基本カレンダー、基本カレンダーもなければ計算には既定の暦を使う。ただし、文書に暦が 1 件もなければ[ファイルを断る](#refusals)。親の暦をさかのぼって合成しない。タスクごとの `CalendarUID` は GRS のタスクに残さない。

- 繰り返さない例外日を曜日より優先する。重なったら暦の一覧で先に当たる行を使う。例外の `Type` が空か 9、または 1 で `Period` が空か 1 なら繰り返しなし。繰り返す例外は日付に展開せず、数えない。未対応と知らせる。
- 曜日欄の `DayType=0` は、別に `Exceptions/Exception` があるときは控えるだけ。なければ、読み取れるものを例外日にする。
- 稼働日で時間帯がなければ既定の 2 枠を使う。解釈できない例外日の時間帯は元の形を控える。置き換えで、プロジェクトの繰り返さない稼働例外日に該当するものがあれば RS-114 で知らせる。

**なぜか**　同じ休日を曜日欄と例外欄から二重に拾わず、画面で休みと示す日と期間の計算をそろえるため。時間帯が空のまま MSP に返すと、[休みと読まれた例](#holiday)がある。

**根拠**　[JDG-1300・1302](rulings.md)・[JDG-5092](rulings.md)、CR-654・CR-920・[CR-923](../../change-request/CR-923-an-exception-day-grs-cannot-fully-read-is-still-read-and-its-working-times-carried.md)・CR-961。[FR-054 IMPS-758・2116・2117・759・762](../spec/spec-ch4-11.md)・FR-088 WC-4・FR-021 IMPS-878。[暦の選択](https://github.com/GoodRelax/gr-scheduler/blob/dd5d3be8176022c670be1b5a98ba76c9a76d27e3/src/entity/document-model/schedule/working-calendar.ts#L129)・[曜日欄](https://github.com/GoodRelax/gr-scheduler/blob/dd5d3be8176022c670be1b5a98ba76c9a76d27e3/src/adapter/document-codec/mspdi-calendars.ts#L106)・[例外日の読み取り](https://github.com/GoodRelax/gr-scheduler/blob/dd5d3be8176022c670be1b5a98ba76c9a76d27e3/src/adapter/document-codec/mspdi-calendars.ts#L263)・[繰り返しの判定](https://github.com/GoodRelax/gr-scheduler/blob/dd5d3be8176022c670be1b5a98ba76c9a76d27e3/src/entity/document-model/schedule/working-calendar.ts#L47)・[時間帯の優先順](https://github.com/GoodRelax/gr-scheduler/blob/dd5d3be8176022c670be1b5a98ba76c9a76d27e3/src/entity/document-model/schedule/working-calendar.ts#L661)。

<a id="progress-in"></a>
### 100% でも実績終了がなければ完了にしない

**どうなるか**　着手前も着手後も `Start` と `Finish` を予定として読む。実績は次の順に決める。[長さ 0 のマイルストーン](#zero-in)には例外がある。

| 確かめること | GRS の決め方 |
| --- | --- |
| 着手したか | `ActualStart` が実績開始。欠けていても `ActualFinish`、`Stop`、秒を切り捨てて 1 分以上の `ActualDuration`、有効な 1〜100% のどれかがあれば予定開始で補う。1 つもなければ未着手。`ActualDuration=PT59S` だけでも未着手 |
| 完了したか | `ActualFinish` があれば `ActualFinish` の日時で完了。なければ `PercentComplete=100` でも終了を作らず、通常のタスクは進行中 |
| 未完了ならどこまで済んだか | `Stop` が実績最終日。なければ、秒を切り捨てて **0 分以外**の `ActualDuration`、予定の期間（分）× 有効な完了率 ÷ 100 を四捨五入した分数、0 分の順で使う。実績開始から暦の稼働時間で数え、0 分なら開始と同じ瞬間 |
| 中断しているか | 着手済み、未完了で、有効な完了率が 100 ではなく、`Resume` が実績最終日の覆う最後の日より後の日で、間に稼働時間があるときだけ中断。完了率が空や無効でも判定する。`ResumeValid` は使わない |

**なぜか**　割合だけでは終わった日時が分からない。完了率は不足した日付を補うために使う。0〜100 の整数に限り、実績終了があるのに 100 未満なら使わない。負の実績期間だけでは着手の証拠にならない。着手済みで `Stop` がなく、補完に負の期間を使うときは、仕様では逆算後に逆転として除き、現行コードは負の段階でタスクを除く。

**注意**　時差付きの日時は文書の時刻に直す規則。PC と文書の時差が違うときの合流・重ねで、実績最終日の再計算に問題があるとの記録が残る（[DFC-4148](defects.md)）。小数秒付きの実績開始で実績が消えた件は別に[修正済み](fixed-defects.md)。

**根拠**　JDG-4994、CR-949。[FR-021 MR-5〜7・11〜14](../spec/spec-ch4-13.md)・[FR-054 IMPS-764〜766](../spec/spec-ch4-11.md)。[秒の切り捨て](https://github.com/GoodRelax/gr-scheduler/blob/dd5d3be8176022c670be1b5a98ba76c9a76d27e3/src/adapter/document-codec/mspdi-tasks.ts#L463)・[実績最終日と中断](https://github.com/GoodRelax/gr-scheduler/blob/dd5d3be8176022c670be1b5a98ba76c9a76d27e3/src/adapter/document-codec/mspdi-progress-reading.ts#L155)・[着手と完了](https://github.com/GoodRelax/gr-scheduler/blob/dd5d3be8176022c670be1b5a98ba76c9a76d27e3/src/adapter/document-codec/mspdi-progress-reading.ts#L230)。

<a id="zero-in"></a>
### 長さ 0 の普通のタスクとマイルストーン

**どうなるか**　同じ瞬間に始まり終わる普通のタスクは、ファイルからはそのまま読む。画面や Agent API で、長さ 0 の普通のタスクを新しく作る入力は断る。自動でマイルストーンには変えない。[書き出す開始から終了まで](#dates-out)がすべて休日なら、両端の日時が違っても [XML の期間は 0 分](#weekend-only)になる。

読み込みで特別扱いするのは、① `Milestone=1`、② 予定の両端が同じ瞬間、③ `Duration` がないか秒を落とすと 0 分、の全部に当たるとき。

- 着手済みで実績終了がなければ、GRS は該当するタスクを除く。[MSP で保存し直した土日の仕事が 4 件除かれた例](#weekend-only)がある。
- 完了していて実績開始がないか、実績終了より前の日なら、実績開始を実績終了にそろえる。逆転した実績は除く。
- 予定に幅がある、または期間が正なら、マイルストーンでも普通のタスクと同じ方法で実績を読む。

**なぜか**　普通のタスクを節目にするかは利用者が決める。受け取った節目に作業の記録がある場合まで、長さ 0 にそろえると実績を失う。

**実機**　[BGQA148、4 回目の D1](owner-qa/goodrelax-qa-b148-finish-day-follow-up.md) で、手動タスクの開始と同じ 1/8 を終了に入力。既定が 0:00〜0:00 なら MSP は 1/8 0:00 のマイルストーンにした。8:00〜17:00 なら 1 日のままだった。

**根拠**　[JDG-5070・5072](rulings.md)、CR-949・[CR-958](../../change-request/CR-958-a-typed-finish-day-is-that-day-as-ms-project-writes-it.md)。[FR-012 IMPS-2363・2364](../spec/spec-ch4-06.md)・[FR-021 MR-6・14](../spec/spec-ch4-13.md)。[入力の検査](https://github.com/GoodRelax/gr-scheduler/blob/dd5d3be8176022c670be1b5a98ba76c9a76d27e3/src/use-case/edit-document/edit-task.ts#L292)・[読み込みの判定](https://github.com/GoodRelax/gr-scheduler/blob/dd5d3be8176022c670be1b5a98ba76c9a76d27e3/src/adapter/document-codec/mspdi-progress-reading.ts#L223)・[完了時の補完](https://github.com/GoodRelax/gr-scheduler/blob/dd5d3be8176022c670be1b5a98ba76c9a76d27e3/src/adapter/document-codec/mspdi-progress-reading.ts#L133)。

<a id="links"></a>
### 依存線とラグ

**公式資料**　後続タスクの `PredecessorLink` に先行の `PredecessorUID` が入る。`Type` は 0 が FF（終了→終了）、1 が FS（終了→開始）、2 が SF（開始→終了）、3 が SS（開始→開始）。`LinkLag` の単位は常に 0.1 分。[XSD の種別の抽出](../../studies/01-mspdi/mspdi-enums-ja.md)・[XSD の参照箇所 AT-45〜48](../spec/_assets/fig-erd-detail.md)。

**どうなるか**　GRS は先行の指定を並び順に読み、後続の下に書く。プロジェクト要約を指す線は控えておき、通常の線より前に戻す（MR-4）。1 日 480 分なら、2 日遅らせる値は 9600、1 日早める値は −4800、4 時間遅らせる値は 2400。`LagFormat` は表示単位で、7 は稼働日、5 は時間、3 は分。0 または空のラグは 0 とする。

**なぜか**　表示を変えても同じ時間差を保つため。GRS の依存の診断は、先行の日時から稼働時間でラグを数えた瞬間と比べる。ラグなしの FS は先行の終了と同時に始めてよい。同じ日でも 1 分早ければ違反になる。ほかの形式の 0 以外のラグは、依存の診断の対象外。例えば `LagFormat=53` は断らず、元の値を控えて戻す（IMPS-2108・[IMPS-362](../spec/spec-ch4-05.md)）。循環と参照先の欠落は[扱いが違う](#refusals)。

**実機**　GRS が書いた `msp-day`（`final`）では、UID 52 は先行 50 の FS＋960 分、UID 57 は 51 の FS と 54 の FS＋240 分。MSP の画面でも先行とラグは同じ値で、開始も 3/8 8:00 のままだった。**未確認**　FF・SF・SS と負のラグで、MSP が日付を動かすか。

**根拠**　JDG-1005・1017・5041、CR-618・CR-920・CR-949。[FR-009 IMPS-353〜362](../spec/spec-ch4-05.md)・[FR-131 VC-15](../spec/spec-ch4-06.md)・FR-021 MR-2・10・15。[読み](https://github.com/GoodRelax/gr-scheduler/blob/dd5d3be8176022c670be1b5a98ba76c9a76d27e3/src/adapter/document-codec/mspdi-tasks.ts#L417)・[書き](https://github.com/GoodRelax/gr-scheduler/blob/dd5d3be8176022c670be1b5a98ba76c9a76d27e3/src/adapter/document-codec/mspdi-tasks.ts#L762)・[ラグの換算](https://github.com/GoodRelax/gr-scheduler/blob/dd5d3be8176022c670be1b5a98ba76c9a76d27e3/src/entity/document-model/schedule/delay-diagnosis.ts#L487)・[日時の比較](https://github.com/GoodRelax/gr-scheduler/blob/dd5d3be8176022c670be1b5a98ba76c9a76d27e3/src/entity/document-model/schedule/delay-diagnosis.ts#L636)。

<a id="identity"></a>
### UID、行番号、担当の順

**どうなるか**　タスクを照合する番号は `UID`。表示用の `ID`、階層の深さ、階層番号、親を示す印は、書き出すたびに並びと親子関係から作る。親や深さが変わったとき、または親の WBS 番号を作り直したときは、子の WBS 番号も作り直す。

- 同じマスタからの再取り込みでは、前に取り込んだ記録を使う。記録で対応せず、UID だけが同じで名前が違えば、新しい UID で追加する。別マスタでは UID の一致を候補にして人に選んでもらう。出所が判別できなければ確認する。
- `UID=0` かつ `OutlineLevel=0` はプロジェクト全体の要約。通常のタスクにせず、直下の仕事を最上位として読む。元からあった要約と空行は、書き出すときに元の位置へ戻す。
- 同じタスクの担当は `Assignment` の出現順で、先頭が主担当。GRS で足した担当は末尾に付く。書き出しも同じ順。

**なぜか**　行を並べ替えても仕事の対応が切れず、偶然同じ番号になった別の仕事も上書きしないため。主担当は割り当ての順で表すので、名前順にすると変わってしまう。

**実機**　人 2 人と材料の仕事 4 件（`c4-draft-more`、2027-01-01 22:49）では、MSP の画面の担当は「青木・コンクリート・赤木」と担当の UID の順に並んだ。MSP が保存した XML の `Assignment` は、GRS が書いた「青木・赤木・コンクリート」の順のままだった。GRS で開き直しても主担当は変わらない。**未確認**　MSP で担当を付け直した後の並び。

**根拠**　[JDG-2473](rulings.md)・[JDG-5107](rulings.md)、CR-788・[CR-967](../../change-request/CR-967-a-number-alone-pairs-no-task-of-the-same-master.md)。[FR-008 AS-13](../spec/spec-ch4-04.md)・FR-021 MR-4・[FR-022 IMPS-903](../spec/spec-ch4-13.md)・[FR-056 MG-1〜3](../spec/spec-ch4-13.md)・FR-057 EX-2・5・41。[合流の照合](https://github.com/GoodRelax/gr-scheduler/blob/dd5d3be8176022c670be1b5a98ba76c9a76d27e3/src/use-case/import-document/import-document.ts#L531)・[階層と番号](https://github.com/GoodRelax/gr-scheduler/blob/dd5d3be8176022c670be1b5a98ba76c9a76d27e3/src/adapter/document-codec/mspdi-tasks.ts#L600)・[割り当ての並び](https://github.com/GoodRelax/gr-scheduler/blob/dd5d3be8176022c670be1b5a98ba76c9a76d27e3/src/adapter/document-codec/mspdi-codec.ts#L936)。

<a id="assignments-in"></a>
### 人、材料、費用、担当なしの行を読むとき

**どうなるか**　現行は割り当ての `Work` を全行で除く。タスクと担当の両方が GRS にある行では `Units` も除く。人の作業時間や費用額は取り込まない。`ResourceUID=-65535` は担当なしを表すので、行ごと除き、書き戻さない。

**次のバージョンから（PR 373、CR-971）**　タスクと担当がそろった材料・費用の割り当てに限り、元の `Units` と `Work` を残す。[費用資源は `IsCostResource` が真、材料資源は費用以外で `Resource/Type=0`](https://github.com/GoodRelax/gr-scheduler/blob/11782834691923289816d3659d2712e56cc2b80c/src/adapter/document-codec/mspdi-tasks.ts#L870)。残すのは、材料の `Work` に使う量が入るため。費用額と人の工数を除く扱いは続く。

**なぜか・実機**　e2 の UID 2 は、GRS が割り当てを書かなかった仕事。MSP は保存するときに担当なしの行を作り、`Work=PT16H0M0S`、`ActualWork=PT8H0M0S` と書いた。GRS で進捗を直した後に古い行を戻すと、[BGQA161 の比較](owner-qa/goodrelax-qa-b161-no-resource-assignments.md)（`placeholder`、`edited-a`）では B・E が 50% から 0%、終了は A が 4/17 から 4/10、C が 4/24 から 4/17 に動いた。行を省くと 140 個の値がすべて一致した。

**根拠**　[JDG-5094](rulings.md)・JDG-5108、CR-961・[CR-964](../../change-request/CR-964-an-assignment-to-no-resource-is-not-written-back.md)、[DFC-4187](defects.md)。FR-021 IMPS-878・MR-17、[FR-057 EX-41・52](../spec/spec-ch4-13.md)。[行の除外](https://github.com/GoodRelax/gr-scheduler/blob/dd5d3be8176022c670be1b5a98ba76c9a76d27e3/src/adapter/document-codec/read-omissions.ts#L51)・[担当の照合](https://github.com/GoodRelax/gr-scheduler/blob/dd5d3be8176022c670be1b5a98ba76c9a76d27e3/src/adapter/document-codec/mspdi-codec.ts#L489)・[PR 373 の読み込み](https://github.com/GoodRelax/gr-scheduler/blob/11782834691923289816d3659d2712e56cc2b80c/src/adapter/document-codec/mspdi-codec.ts#L511)。

<a id="baseline"></a>
### ベースラインを前回予定に使う範囲

**どうなるか**　タスクごとに `Baseline/Number=0` の最初の 1 件を選び、タスクの UID で照合して `Start` と `Finish` を前回予定に使う。最初の 1 件の日付が欠ける、または読めない場合は、該当するタスクの前回予定だけを見送る。次の番号 0 に乗り換えない。置き換え・合流では使える前回予定があれば反映するか聞く（QN-22）。ファイルの日程を前回予定として重ねる操作は別にある。

**なぜか**　比較する予定を利用者が選べるようにするため。書き出しでは、同じ UID の前回予定があるタスクだけに番号 0 を 1 件作る。読み込んだ番号 0 の原値は戻らない。ほかの番号は、作業時間と費用を除いて戻す。番号なしは 0 と重なる恐れがあるので省く。

**未確認**　番号なしを MSP が実際に 0 と読む条件や、同じ番号が重なった場合の表示は、手元の実機結果からは分からない。

**根拠**　[JDG-4988](rulings.md)・JDG-5016、CR-949。FR-015・[FR-021 MR-16](../spec/spec-ch4-13.md)・[FR-087 OP-4](../spec/spec-ch4-14.md)・[FR-057 EX-51・52](../spec/spec-ch4-13.md)。[最初の 1 件の選択](https://github.com/GoodRelax/gr-scheduler/blob/dd5d3be8176022c670be1b5a98ba76c9a76d27e3/src/adapter/document-codec/mspdi-tasks.ts#L358)・[書き出し](https://github.com/GoodRelax/gr-scheduler/blob/dd5d3be8176022c670be1b5a98ba76c9a76d27e3/src/adapter/document-codec/mspdi-tasks.ts#L639)。

<a id="fields"></a>
### 拡張属性でスロープの長さを渡す

**読み込み**　タスクの `ExtendedAttribute` にある `FieldID` を `Project/ExtendedAttributes` の定義と照合する。現行の GRS は登録済みの番号かどうかを確かめ、`Alias` で開始側か終了側かを決める。`ElemType` と `CFType` は開始側か終了側かの判定に使わない。前回の検証（Codex、2027-01-02）で GRS に実行させると、`ElemType=21`、`CFType=1` でもスロープを 30 分と読んだ。既定の組は次のとおり。

| 用途 | 欄と FieldID | Alias |
| --- | --- | --- |
| 開始側のスロープ | Number1、188743767 | `startSlopeElapsedMinutes` |
| 終了側のスロープ | Number2、188743768 | `finishSlopeElapsedMinutes` |

値は勤務時間に関係なく、経過した分の整数。古い `startSlopeCalendarDays`・`finishSlopeCalendarDays` は、同じ側の新しい欄がなければ 1 日を 1,440 分に換え、別名も更新する。両端の合計が予定の幅を超えたら開始側を先に残して短くし、件数を知らせる。

**書き出し**　タスクの数値欄を新しく定義するときに `ElemType=20`（タスク）、`CFType=5`（数値）を書く。別用途の欄を上書きしないよう、別名が合わないときは空き枠へ移して知らせ、空きがなければスロープを省いて知らせる。費用欄は[別に除く](#omissions)。

**公式資料**　[欄の番号と出典の記録](../spec/_source/mspdi-custom-fields.json)は Microsoft の `PjCustomField` 列挙と XSD を参照している。**未確認**　両枠とも使用中のファイルを MSP で保存し直したときの表示。

**根拠**　[JDG-4929](rulings.md)、CR-702・[CR-943](../../change-request/CR-943-slopes-in-elapsed-minutes-one-row-for-each-end.md)、[DFC-4119](fixed-defects.md)。FR-021 IMPS-878・[FR-057 EX-6・8・16](../spec/spec-ch4-13.md)。[番号と別名の照合](https://github.com/GoodRelax/gr-scheduler/blob/dd5d3be8176022c670be1b5a98ba76c9a76d27e3/src/adapter/document-codec/mspdi-slope-frames.ts#L93)・[旧単位の換算と長さの調整](https://github.com/GoodRelax/gr-scheduler/blob/dd5d3be8176022c670be1b5a98ba76c9a76d27e3/src/adapter/document-codec/mspdi-slope-frames.ts#L172)・[新しい定義の出力](https://github.com/GoodRelax/gr-scheduler/blob/dd5d3be8176022c670be1b5a98ba76c9a76d27e3/src/adapter/document-codec/mspdi-slope-frames.ts#L393)。

## 3. GRS → MSP

<a id="holiday"></a>
### 休日出勤の例外日には勤務時間も書く（CR-992）

**どうなるか**　現行の GRS では「休日設定」で追加した例外日を稼働にしても、XML に `DayWorking=1` だけが入り、`WorkingTimes` が抜けることがある。曜日を画面から変更するときは時間帯も渡るが、命令で曜日だけを渡すと同様に抜ける。GRS の中では既定の時間帯で働く日として数えている。

**なぜか・実機**　勤務時間を書かない見本 e6（`material-last-3`）では、入力の例外日は `DayWorking=1` で時間帯なし。MSP が保存した XML では `DayWorking=0` に変わった。GRS の 16 時間が MSP では 0 時間になった。f7 の曜日、g8 の別の暦でも、1 が 0 に変わった。**MSP は、稼働と書いてあっても勤務時間のない日を休みと読む。**

**次のバージョンから（PR 383、CR-992）**　「休日設定」で追加した稼働例外日には、画面で指定した時間帯を入れる。書き出し時には、どの暦でも、稼働する曜日と繰り返さない稼働例外日に、明示した時間帯も元の XML から控えた中身のある時間帯もなければ、8:00〜12:00 と 13:00〜17:00 を補う。休みの日と繰り返す例外日には補わない。補った時間帯は XML にだけ書き、GRS の文書には書かない。

**実機**　e2 の入力には「休日出勤」の 2 日間に 8:00〜12:00 と 13:00〜17:00 の 2 枠がある。MSP は 2 日間を稼働のまま保存し、UID 1 の期間は 960 分だった。毎週の曜日欄に時間帯がある f3 でも 960 分だった。

**根拠**　JDG-1300・[JDG-5006](rulings.md)、BGQA166 問 3 の回答 a。FR-054 IMPS-759・FR-088 IMPS-731・FR-057 EX-4。[現行の時間帯の出力](https://github.com/GoodRelax/gr-scheduler/blob/dd5d3be8176022c670be1b5a98ba76c9a76d27e3/src/adapter/document-codec/mspdi-calendars.ts#L381)・[PR 383 の出力条件](https://github.com/GoodRelax/gr-scheduler/blob/0a3339ee939c99481a605b782317826ad38bf077/src/adapter/document-codec/mspdi-calendars.ts#L389)・[休日設定で追加する処理](https://github.com/GoodRelax/gr-scheduler/blob/0a3339ee939c99481a605b782317826ad38bf077/src/use-case/advance-screen-session/calendar-draft.ts#L404)。

<a id="weekend-only"></a>
### 土日だけの仕事が 0 日や 99% になるとき、再取り込みで消えるとき

**注意**　MSP で保存し直した XML を GRS で開くと、途中のタスクが取り込まれないことがある。元の [GRS 文書も保存する](#policy)。

**どうするか**　休日に実際に働くなら、書き出す前に「休日設定」で働く日を稼働日にする。特定の週だけなら、e2 のように働く日だけを指定する。現行では[時間帯が抜ける場合](#holiday)がある。

**いつ 0 分になるか**　書き出す開始から終了までがすべて休日なら 0 分。予定が土日だけでも、未完了のまま実績最終日が予定終了日に達すると、[次の稼働日の終業まで延ばす](#dates-out)。例えば d1 の UID 2 の実績最終日時だけを 2/28（日）17:00 に変えて GRS で実行すると、書く終了は 3/1（月）17:00、残期間は 480 分になる（[EX-46](../spec/spec-ch4-13.md)・[終了の計算](https://github.com/GoodRelax/gr-scheduler/blob/dd5d3be8176022c670be1b5a98ba76c9a76d27e3/src/adapter/document-codec/mspdi-progress-writing.ts#L83)）。

**実機**　2027 年 2/27（土）8:00〜2/28（日）17:00 の仕事。4 本（`material-weekend`）の UID 1〜18 を比較した。材料と費用の行は**次のバージョンから（PR 373）**の書き方で試した。

| 見た値 | d1（土日が休み） | e2・f3・g4（UID 1〜18 は土日も働く） |
| --- | --- | --- |
| 未着手の UID 1 | 終了が開始と同じ 2/27 8:00、0 分 | 2/28 17:00、960 分 |
| 土曜まで済んだ UID 2 | XML の 0% が MSP で 99% | 50% |
| 固定 10 個の UID 4、毎日 10 個の UID 7 | どちらも材料の割り当てなし | 10 個、20 個 |
| 費用だけの UID 10・11・12 | 3 件とも費用の割り当てなし | 未着手の 10 だけに旅費、金額は 0 |
| 人だけの UID 13 | 割合 0、作業 0 分 | 割合 100%、作業 960 分 |

**なぜか**　GRS が XML に書く期間が 0 分で、未完了なら、XML の完了率は 0%。一方、GRS の画面では[予定と実績の端にある休日も数える](#progress-out)。d1 の次の 2 件は、どちらも実績 480 分、予定 960 分で予実期間比は 50% になる。

| d1 の仕事 | GRS の予実期間比 | 入力 XML の完了率 | 実機での MSP の完了率 |
| --- | ---: | ---: | ---: |
| UID 2、土曜〜日曜 | 50% | 0% | 99% |
| UID 29、金曜〜日曜 | 50% | 99% | 100%（[金曜で完了](#weekend-crossing)） |

**実機**　UID 2 には実績開始と土曜 17:00 の `Stop` があり、XML の実績期間も残期間も 0 分。MSP の保存後は `Stop` が土曜 8:00 に移った。**未確認**　期間 0 の途中の仕事で、MSP が 99 という数を選ぶ内部の計算手順。

**GRS への再取り込み**　MSP が保存した 4 本を GRS で実行して読むと、プロジェクト要約を除く各 37 件のうち、d1 は **33 件**、e2・f3・g4 は各 **37 件**を取り込めた。d1 の **UID 2、5、8、11** は保存後の XML に残っている。4 件とも `Milestone=1`、開始と終了は同じ土曜 8:00、期間 0 分、完了率 99% で、実績開始があり実績終了がない。GRS は UID 2、5、8、11 を[着手済みで未完了の長さ 0 のマイルストーン](#zero-in)と判定し、取り込みから除く。除いたタスクの名前は反映後の一覧に出る。

**残った仕事も元の形ではない**　MSP は d1 の土日だけの 18 件（UID 1〜18）すべてに `Milestone=1` を付けて保存した。除かれなかった 14 件は、GRS ではマイルストーンになる。未着手の仕事（例えば UID 1）は終了も土曜 8:00 に縮む。人を割り当てた途中の UID 14 と 17 は、終了が日曜のまま残るので除かれないが、実績最終日は土曜から日曜に進む。

**根拠**　JDG-5006・BGQA166 問 3、CR-949・CR-971・CR-992。[FR-021 MR-14](../spec/spec-ch4-13.md)・FR-054 IMPS-759、[FR-057 EX-31〜33](../spec/spec-ch4-13.md)・EX-41。[再取り込みの判定](https://github.com/GoodRelax/gr-scheduler/blob/dd5d3be8176022c670be1b5a98ba76c9a76d27e3/src/adapter/document-codec/mspdi-progress-reading.ts#L223)・[予実期間比](https://github.com/GoodRelax/gr-scheduler/blob/dd5d3be8176022c670be1b5a98ba76c9a76d27e3/src/use-case/edit-document/actual-to-planned-duration-percent.ts#L21)・[XML の完了率](https://github.com/GoodRelax/gr-scheduler/blob/dd5d3be8176022c670be1b5a98ba76c9a76d27e3/src/adapter/document-codec/mspdi-progress-writing.ts#L136)・[PR 373 の除外条件](https://github.com/GoodRelax/gr-scheduler/blob/11782834691923289816d3659d2712e56cc2b80c/src/adapter/document-codec/mspdi-progress-writing.ts#L269)。

<a id="weekend-crossing"></a>
### 金曜までで完了に見える理由と、休日設定の影響

**実機**　UID 29 と UID 35（`material-weekend`）の結果。どちらも金曜 2/26 の終業まで作業した。

| 予定 | d1・g4 | e2・f3 |
| --- | --- | --- |
| UID 29、金曜 2/26〜日曜 2/28 | 480 分。XML の 99% が MSP で 100%。終了も実績終了も金曜 17:00 | 1,440 分、33%。終了は日曜 17:00、実績終了なし |
| UID 35、2/22〜3/3 | 3,840 分（8 日）、63% | 4,800 分（10 日）、50% |

**なぜか**　d1 の UID 29 は日曜終了でも、金曜の後に働ける時間がない。GRS は実績 8 時間、残り 0 時間、未完了なので 99% と書いた。MSP の保存後には金曜の実績終了が入った。g4 の別の暦は UID 1〜18 だけに付けたので、29 には効かない。

**どうするか**　日曜まで残る仕事を完了に見せないには、働く土日を「休日設定」で稼働日にしてから書き出す（e2・f3 の列）。ただし、プロジェクトの休日を変更すると、同じ日を通るほかのタスクも、変更した日の勤務時間を数える。UID 35 のように、日付を動かさなくても期間と割合が変わる。GRS は各タスクにプロジェクトの `CalendarUID` と `IgnoreResourceCalendar=1` を書く。個人の暦では調整しない。

**次のバージョンから（PR 373）**　出力前の注意を 9 項目から 11 項目に増やす。BGQA166 問 3 の回答 a に合わせ、材料・費用を省く対象と、期間固定にしない対象を「稼働時間が 0 のタスク（マイルストーンや、休日だけのタスク）」と書く。休日の項目には、働く日を「休日設定」で稼働日にしてから出力する方法と、休日のままだと終了日が早まったり、作業が残るタスクが完了になったりする場合があることを足す。土日も働く暦を GRS が自動で付ける案（g4）は採らなかった。

**根拠**　JDG-5006・5092、CR-949・CR-961・CR-971・CR-992。[FR-057 EX-48・49](../spec/spec-ch4-13.md)・FR-096 IMPS-1033。[暦の指定](https://github.com/GoodRelax/gr-scheduler/blob/dd5d3be8176022c670be1b5a98ba76c9a76d27e3/src/adapter/document-codec/mspdi-tasks.ts#L674)・BGQA166 問 3 の回答 a・[11 項目の文](https://github.com/GoodRelax/gr-scheduler/blob/11782834691923289816d3659d2712e56cc2b80c/docs/spec/spec-ch4-15.md#L341)。

<a id="dates-out"></a>
### 書き出す日付と期間、再開予定日と開始制約

**どうなるか**　通常のタスクでは次のように書く。日付の前後は、終了側の日時が覆う最後の日で比べる。

| GRS の状態 | XML の開始 | XML の終了 | 実績期間 / 残期間 |
| --- | --- | --- | --- |
| 未着手 | 予定開始 | 予定終了 | 0 / 予定の全区間 |
| 進行中・中断で、実績最終日が予定終了日より前 | 実績開始 | 予定終了 | 実績開始から実績最終日まで / 実績最終日から予定終了まで |
| 進行中・中断で、実績最終日が予定終了日以後 | 実績開始 | 実績最終日の次の稼働日の終業 | 実績開始から実績最終日まで / 実績最終日から出力する終了まで |
| 完了 | 実績開始 | 実績終了 | 実績開始から実績終了まで / 0 |

プロジェクト全体の `FinishDate` は、書き出すタスクの終了のうち一番遅い日時にする。予定を超えて延ばした終了も含む（[JDG-5098](rulings.md)・[DV-1](../spec/_assets/fig-erd-detail.md)・[終了の選択](https://github.com/GoodRelax/gr-scheduler/blob/dd5d3be8176022c670be1b5a98ba76c9a76d27e3/src/adapter/document-codec/mspdi-progress-writing.ts#L178)）。

区間内の勤務時間だけを足す。中断していた間の勤務時間も実績の区間内なら含む。次の稼働日の終業を書けない場合（2149 年の上限を越える場合と、次の稼働日がない場合）は実績最終日時を使う。`Duration` は `ActualDuration` と `RemainingDuration` の和。着手済みなら `ActualStart`、完了なら `ActualFinish`、途中なら `Stop` を書く。タスクの `Resume` と `ResumeValid` は省く。

**再開予定日を省く理由・実機**　[ADR-004 の記録](../spec/spec-ch5-02.md)では、試験用の台本が GRS の代わりに XML を作った。4/17 終了の予定に再開予定日と担当を付けると、MSP で終了が 4/24 に、再開予定日だけを付けると 4/21 に延びた。終了が動くのを避けるため、中断と再開予定日は GRS JSON に残し、XML では進行中として渡す。

**残期間と暦を渡す理由・実機**　[BGQA135 の調査記録](owner-qa/goodrelax-qa-b135-mspdi-progress-for-msp.md)では、残期間を省くと 50% が 25% になり、タスクに暦の指定がないと祝日をまたぐ終了が延びた。

**開始を固定する理由・実機**　開始制約のない見本（`material-last-3`、e6・f7・g8 の UID 1）では、2/27 に始まる未着手の仕事を MSP が 2/22 に動かした。開始制約を付けた土日の 4 本では、開始は動かなかった。

**仕様（EX-11）**　GRS で作った文書の全タスク、追加したタスク、出力する `Start` か `Finish` が取り込み元と違うタスクには、`ConstraintType=2` と、出力する開始日時を `ConstraintDate` に書く。取り込んだタスクを編集しても、出力する両端の日時が元に戻れば、制約を追加せず、元の制約の有無と値を保つ。

**現行 GRS との違い**　MSPDI から取り込んだタスクを編集すると、GRS は[編集の直前と直後の予定を比べる](https://github.com/GoodRelax/gr-scheduler/blob/dd5d3be8176022c670be1b5a98ba76c9a76d27e3/src/use-case/edit-document/edit-task.ts#L361)。開始か終了が変わるたびに、[編集後の開始日時で制約を控えに書く](https://github.com/GoodRelax/gr-scheduler/blob/dd5d3be8176022c670be1b5a98ba76c9a76d27e3/src/use-case/edit-document/task-plan-actual.ts#L285)。[書き出し時](https://github.com/GoodRelax/gr-scheduler/blob/dd5d3be8176022c670be1b5a98ba76c9a76d27e3/src/adapter/document-codec/mspdi-tasks.ts#L591)に出力日時と比べるのは現在の予定。両者が同じなら[控えの制約をそのまま出す](https://github.com/GoodRelax/gr-scheduler/blob/dd5d3be8176022c670be1b5a98ba76c9a76d27e3/src/adapter/document-codec/mspdi-tasks.ts#L737)。e2 の UID 19 から開始制約を除き、開始を 8:00 → 9:00 → 8:00 と編集して GRS で実行すると、元に戻しても `ConstraintType=2` と 8:00 の `ConstraintDate` が残った。

**根拠**　JDG-4994、CR-949。[FR-057 EX-11・12](../spec/spec-ch4-13.md)・[EX-26〜33・44〜49](../spec/spec-ch4-13.md)。[終了日の選択](https://github.com/GoodRelax/gr-scheduler/blob/dd5d3be8176022c670be1b5a98ba76c9a76d27e3/src/adapter/document-codec/mspdi-progress-writing.ts#L83)。

<a id="progress-out"></a>
### 画面の割合と、MSP に渡す完了率と、端数

**どうなるか・なぜか**　GRS の「予実期間比」は予定に対してどれだけの期間を使ったかを示す。日付や暦が変われば計算し直し、GRS JSON に割合は保存しない。MSPDI の「完了率」は、書き出す全期間のうちどこまで済んだかを表す。

| | GRS の予実期間比 | XML の `PercentComplete` |
| --- | --- | --- |
| 割り算 | 実績の期間 ÷ 予定の期間 × 100 | 実績の稼働分 ÷（実績分＋残りの分）× 100 |
| 休みの日 | 開始・終了の端の日は勤務時間帯を当てて数える。間の休日は除く | 端でも休日は除く |
| 端数と上限 | 整数に四捨五入。100% を超えられる | 整数に四捨五入。未完了は最大 99%、完了は 100% |
| 分母が 0 | 未完了 0%、完了 100% | 未完了 0%、完了 100% |

**実機**　入力と、MSP の画面と保存後の XML を比べると、端数の影響が分かる（`material-weekend`）。

- d1 の UID 35 は 2,400 ÷ 3,840 で 62.5%、XML は 63%。人の実績作業は 2,400 分から 2,419.2 分に、固定 10 個の使用済みは 6.25 個から 6.3 個に変わった。`Stop` も 2/26 17:00 から 3/1 8:19:12 に動いた。
- e2 の UID 29 は 480 ÷ 1,440 で 3 分の 1、XML は 33%。MSP の実績作業は 475.2 分、`Stop` は 2/26 17:00 から 16:55:12 に戻った。UID 20 と 23 では材料の総量は 10 個と 30 個のまま、使用済みは 3.3 個と 9.9 個だった。

どちらも総量に整数の完了率を掛け直した値と一致する。**未確認**　ほかの版や、受け取った後に人が日程や担当を変えた場合にも同じ計算になるかは分からない。

**根拠**　JDG-4994・4997、CR-949。[FR-011・FR-012 IMPS-460〜462・473・474・485・486](../spec/spec-ch4-06.md)・FR-057 EX-31〜33。[端の日](https://github.com/GoodRelax/gr-scheduler/blob/dd5d3be8176022c670be1b5a98ba76c9a76d27e3/src/entity/document-model/schedule/working-calendar.ts#L745)・[画面の割合](https://github.com/GoodRelax/gr-scheduler/blob/dd5d3be8176022c670be1b5a98ba76c9a76d27e3/src/use-case/edit-document/actual-to-planned-duration-percent.ts#L21)・[出力の割合](https://github.com/GoodRelax/gr-scheduler/blob/dd5d3be8176022c670be1b5a98ba76c9a76d27e3/src/adapter/document-codec/mspdi-progress-writing.ts#L136)。

<a id="milestone-out"></a>
### マイルストーンでも実績があれば期間が付く

**どうなるか**　GRS のマイルストーンの予定の期間は 0。未着手なら XML の残期間も 0。着手後は、実績の両端の間に勤務時間があれば、両端の間の勤務時間を実績期間に入れる。

**次のバージョンから（PR 373、CR-971）**　書き出す期間が 0 なら、普通のタスクもマイルストーンも、材料と費用の割り当てを省く。人は期間 0 だけを理由に外さない。省いた割り当ては GRS の文書に残る。

**なぜか・実機**　未着手のマイルストーンに固定材料 10 個を付けて渡すと 60 分（`material-final`、`a1-draft`、UID 29）、費用を付けると 300 分（同じファイルの UID 33）に延びた。土日だけの普通のタスクに無理に書いた h9（`material-last-3`）では、固定材料で 60 分、毎日 10 個の材料で 960 分、費用で 9,000 分になった。h9 の完了した仕事（UID 6）では、期間は 0 のままで材料の量が 10 個から 0 個になった。延びた分数は見本ごとの結果で、一定の換算率にはできない。

逆に、土日の見本の UID 37 は実績が土曜から日曜まである。d1 では 0 分で材料なし。e2・f3 ではマイルストーンの印が付いたまま 960 分、100%、材料 10 個だった。

**根拠**　JDG-4994、BGQA166 問 3 a、CR-949・CR-971。FR-012 IMPS-461、[FR-057 EX-32・33](../spec/spec-ch4-13.md)・[次の版の EX-41](https://github.com/GoodRelax/gr-scheduler/blob/11782834691923289816d3659d2712e56cc2b80c/docs/spec/spec-ch4-13.md)。[現行の期間計算](https://github.com/GoodRelax/gr-scheduler/blob/dd5d3be8176022c670be1b5a98ba76c9a76d27e3/src/adapter/document-codec/mspdi-progress-writing.ts#L145)・[PR 373 の判定](https://github.com/GoodRelax/gr-scheduler/blob/11782834691923289816d3659d2712e56cc2b80c/src/adapter/document-codec/mspdi-progress-writing.ts#L269)。

<a id="work"></a>
### 人の作業時間と担当の交代

**どうなるか**　子のないタスクに現在の担当を割り当てる。現行は材料と費用も含めた担当数で 100 を割り、小数を切り捨て、余りを先頭に足す。3 人なら 34%、33%、33%。XML の `Units` は 0.34、0.33、0.33 になる。

実績期間に割合を掛けて `ActualWork`、残期間に掛けて `RemainingWork`、合計を `Work` とする。親タスクは子と工数を二重に数えないよう、担当名を順に半角のコンマと空白でつなぎ、`Contact` の先頭 255 文字までに収める。プロジェクト要約に割り当てがあった場合も名前で渡す。

**なぜか**　GRS は担当が実際に働いた時間や交代日を持たない。期間と現在の担当で全区間を計算するため、途中で担当を替えても以前の担当の実績は復元できない。

**実機**　[ADR-004 の記録](../spec/spec-ch5-02.md)では、試験用の台本が GRS の代わりに XML を作った。担当だけを渡すと、MSP でタスクの長さが 80 時間から 0 時間になった。親にも割り当てると合計 160 時間になり、親の担当名を `Contact` で渡すと 80 時間と責任者名が残った。GRS は結果に合わせ、子のない仕事では担当に作業時間を配り、親では名前を渡す。

**次のバージョンから（PR 373、CR-971）**　作業資源（人と、人と同じく時間で働く設備）だけで 100% を分け、余りも先頭の作業資源に付ける。人 1 人と材料なら、人は現行の 50% から 100% になる。

**実機**　e2 の UID 13 と 35 は、人だけでも、人と材料でも人の割合は 1。作業はそれぞれ 960 分と 4,800 分。一方、d1 の UID 13 は入力の割合 1 が MSP で 0 になった。人 3 人の `msp-day` の UID 41（`final`）は、MSP でも 0.34・0.33・0.33、作業は 816 分・792 分・792 分だった。

**根拠**　[JDG-4992](rulings.md)・JDG-5022、CR-788・CR-949・CR-971。FR-008 AS-13、FR-057 EX-5・14・38〜41・50。[現行の配分](https://github.com/GoodRelax/gr-scheduler/blob/dd5d3be8176022c670be1b5a98ba76c9a76d27e3/src/adapter/document-codec/mspdi-tasks.ts#L877)・[作業時間の出力](https://github.com/GoodRelax/gr-scheduler/blob/dd5d3be8176022c670be1b5a98ba76c9a76d27e3/src/adapter/document-codec/mspdi-codec.ts#L919)・[PR 373 の配分](https://github.com/GoodRelax/gr-scheduler/blob/11782834691923289816d3659d2712e56cc2b80c/src/adapter/document-codec/mspdi-tasks.ts#L907)。

<a id="material"></a>
### 材料 10 個と 1 日あたり 10 個

**現行**　材料も人と同じ計算に入る。**実機**　現行の書き方の `msp-day`（`final`）では、5 日間の仕事に人 1 人と材料を割り当てた UID 43 で、人は 50%・20 時間、材料は元の量と関係なく 20 個になった。材料だけの UID 42 は 40 個になった。

**次のバージョンから（PR 373、CR-971）**　材料の `Work` は量を表す。XML では 1 個を 1 時間分の形で表す。人の工数には加えない。[期間 0 の場合](#milestone-out)を除き、次のように書く。

| 指定 | GRS の書き方 | 実機で確認した値 |
| --- | --- | --- |
| 固定 10 個 | 元の `Work` を保つ。なければ `Units` の数を時間数にする。`Units` もなければ 1 とする | e2 の UID 4 は `Units=10`、`Work=PT10H0M0S`。2 日で合計 10 個 |
| 1 日に 10 個 | `HasFixedRateUnits=0` または `false` で元の `Units` があるときは、1 時間あたりの量 × 出力する期間で求め直す | e2 の UID 7 は 8 時間で 10 個なので `Units=1.25`。16 時間で `Work=PT20H0M0S`、合計 20 個 |

使用済みの量は総量に実績期間の割合を掛け、XML の秒単位に丸める。完了なら全量。残りは総量から使用済みを引く。子がなく、完了済みで、材料があり、作業資源がなく、出力期間が正のときは、費用も一緒に付いていても `Task/Type=1`（期間固定）にする。

**なぜか・実機**　2027 年 1 月 1 日の比較で次の差があった。

- 40 時間の仕事で `Units=1` だけを渡すと 40 個、`Work=PT1H0M0S` も書くと 1 個になった（`material-forms`、`q1-quantity`、UID 1 と 4）。
- 毎日 10 個の仕事を 5 日から 4 日で完了に直し、古い 5 日分の量を渡すと、MSP は期間を 4.8 日に延ばした（`material-final`、`a2-draft-edited`、UID 6）。
- 材料だけの途中の仕事は、割り当て側の `Stop` と `Resume` を省くと 50% が 1% になり、書くと 50% だった（`material-forms`、`f01-draft` と `f05-stop` の UID 1）。次のバージョンの GRS は、材料・費用の割り当ての `Stop` と `Resume` に、途中なら実績最終日時と、実績最終日時の後で最初に働ける時刻を書く。完了なら両欄に実績終了を書く。割り当ての `Resume` は、タスクの再開予定日とは別の値。
- 材料だけで完了した 5 日間の仕事は、タスクの種類を省くと 1 日に縮み（`material-forms`、`f05-stop`、UID 2）、期間固定なら 5 日・100%・10 個が残った（`material-final`、`c1-fixed-duration`、UID 1）。

**根拠**　JDG-5094、BGQA164 問 1・2、BGQA166 問 3 a、CR-961・CR-971。FR-057 [次の版の EX-14](https://github.com/GoodRelax/gr-scheduler/blob/11782834691923289816d3659d2712e56cc2b80c/docs/spec/spec-ch4-13.md)・EX-38・39・41・53。[現行の出力](https://github.com/GoodRelax/gr-scheduler/blob/dd5d3be8176022c670be1b5a98ba76c9a76d27e3/src/adapter/document-codec/mspdi-codec.ts#L919)・[割り当ての再開](https://github.com/GoodRelax/gr-scheduler/blob/11782834691923289816d3659d2712e56cc2b80c/src/adapter/document-codec/mspdi-progress-writing.ts#L250)・[期間固定の判定](https://github.com/GoodRelax/gr-scheduler/blob/11782834691923289816d3659d2712e56cc2b80c/src/adapter/document-codec/mspdi-progress-writing.ts#L276)・[総量の計算](https://github.com/GoodRelax/gr-scheduler/blob/11782834691923289816d3659d2712e56cc2b80c/src/adapter/document-codec/mspdi-progress-writing.ts#L313)。

<a id="cost"></a>
### 旅費の割り当てと、費用の金額

**どうなるか**　旅費を割り当てたことと金額は別に扱う。GRS は費用額、固定費、担当の単価を戻さない。プロジェクト全体の既定単価 `DefaultStandardRate` と `DefaultOvertimeRate` は残す。

**次のバージョンから（PR 373、CR-971）**　期間が正で費用だけを割り当てた仕事では、未着手なら割り当てを出し、実績開始があれば省く。人や材料も付く場合は、着手しただけでは省かない。期間 0 なら組み合わせを問わず費用の割り当てを省く。いずれも GRS の文書には残す。

**なぜか・実機**　担当の単価を戻すと、計算し直した工数から費用が生じる。費用だけの途中の仕事に割り当てを出すと、MSP で 50% が 0% になった（`material-forms`、`f01-draft`、UID 9）。割り当てを省くと完了率・終了・期間が残った。e2 では UID 10 は「見本旅費」ありで金額 0。11 と 12 は費用の割り当てがなく、それぞれ 50% と 100%。

**根拠**　[JDG-5094・5096](rulings.md)、BGQA164・166、CR-949・CR-961・CR-971。[FR-057 EX-41〜43・52](../spec/spec-ch4-13.md)。[費用欄の除外](../../src/adapter/document-codec/read-omissions.ts)・[PR 373 の省く条件](https://github.com/GoodRelax/gr-scheduler/blob/11782834691923289816d3659d2712e56cc2b80c/src/adapter/document-codec/mspdi-progress-writing.ts#L269)。

<a id="omissions"></a>
### 渡らないもの、別の形になるものの一覧

| 元の値 | XML ではどうなるか、なぜか | 根拠 |
| --- | --- | --- |
| 着手後の元の予定、途中の中断状態と再開予定日 | 実績を反映した日程で渡す。中断は進行中になる。元の予定を前回予定に自動で写さない | [日付の表](#dates-out)、FR-057 EX-26〜33・44〜47、JDG-4994 |
| 元のタスク別の暦、担当の暦を使う指定、期間・残期間、作業完了率・物理的な進捗率 | 同じプロジェクト暦で計算する。期間は作り直し、後ろの 2 つの率は省く | [暦](#calendar-in)、EX-12・34・48・49、JDG-5092 |
| `FreeSlack`・`TotalSlack`・`StartSlack`・`FinishSlack` | [開始制約を書き直すタスク](#dates-out)では、元の日程に対する余裕時間を 4 欄とも省く | [FR-057 EX-12](../spec/spec-ch4-13.md)・[編集時](https://github.com/GoodRelax/gr-scheduler/blob/dd5d3be8176022c670be1b5a98ba76c9a76d27e3/src/use-case/edit-document/task-plan-actual.ts#L297)・[出力時](https://github.com/GoodRelax/gr-scheduler/blob/dd5d3be8176022c670be1b5a98ba76c9a76d27e3/src/adapter/document-codec/mspdi-tasks.ts#L583) |
| 工数、超過作業、日ごとの配分、交代日、割り当て固有の日時・割合 | 古い工数を戻さず、現在の担当と期間で作り直す。親の担当は連絡先、担当なしの行は除く | [人の作業時間](#work)、EX-5・35・37〜41・50、JDG-4992・5108 |
| 費用、固定費、担当の単価、ベースライン内の工数・費用、費用の拡張値 | 元の金額と新たな工数を混ぜない。`CFType=0` の定義の値一覧と、空白だけでない `FieldID` が費用の定義と一致する拡張値も省く | [費用](#cost)、EX-42・43・52、JDG-5094・5096 |
| 元の番号 0 と番号なしのベースライン、空き枠のないスロープ | 現在の前回予定と重なる行、ほかの用途の欄を上書きする値は出さない | [前回予定](#baseline)・[拡張属性](#fields)、EX-6・51 |
| GRS のグループの見た目や配置、注記図形、画面の状態、AI Usage Note、`#` で始まる内部の控えのキー | 日程の交換欄には書かない。グループの並びはタスクの順に反映する | [出力する項目](https://github.com/GoodRelax/gr-scheduler/blob/dd5d3be8176022c670be1b5a98ba76c9a76d27e3/src/adapter/document-codec/mspdi-codec.ts#L809)、EX-2・17・18 |
| XML 1.0 で使えない文字、要素名にできないキー | XML が壊れないように出力から外し、件数を知らせる | [EX-18・20](../spec/spec-ch4-13.md)・[出力処理](https://github.com/GoodRelax/gr-scheduler/blob/dd5d3be8176022c670be1b5a98ba76c9a76d27e3/src/adapter/document-codec/mspdi-codec.ts#L778) |
| タスクの URL 欄に読み込んだ `javascript:`・`vbscript:`・`data:` で始まるアドレス | スクリプトの実行を防ぐため、文書の検証前にアドレスとタイトルの両方を外す。タスクは残す。外した件数は RS-98 で知らせる。**知らせる時が仕様と違う:** 仕様（IMPS-2033）は取り込みの後、現行の GRS は検証と取り込み方法の選択より前。現行では、取り込みをやめても「外した」と知らせる | [FR-023 IMPS-2033](../spec/spec-ch4-13.md)・[IV-25](../spec/spec-ch6-7.md)・[判定](https://github.com/GoodRelax/gr-scheduler/blob/dd5d3be8176022c670be1b5a98ba76c9a76d27e3/src/entity/document-model/schedule/schedule-invariants.ts#L464)・[取り込み時の除外](https://github.com/GoodRelax/gr-scheduler/blob/dd5d3be8176022c670be1b5a98ba76c9a76d27e3/src/adapter/document-codec/opened-file-decoding.ts#L145)・[知らせる所](https://github.com/GoodRelax/gr-scheduler/blob/dd5d3be8176022c670be1b5a98ba76c9a76d27e3/src/framework/single-html-shell/document-open-flow.ts#L469) |
| タスクの URL 欄で 512 UTF-16 単位を超えるアドレス | 別の場所を指さないよう途中で切らず、丸ごと外して件数を知らせる。タイトルは出す。MSPDI から読んだ長い URL は欄に入れず、控えから元どおり戻す | [FR-396 IMPS-2330](../spec/spec-ch4-13.md)・[EX-60](../spec/spec-ch4-13.md)・[URL の処理](https://github.com/GoodRelax/gr-scheduler/blob/dd5d3be8176022c670be1b5a98ba76c9a76d27e3/src/adapter/document-codec/mspdi-codec.ts#L754)、JDG-5051・5052・5053 |
| **次のバージョンから（PR 373）** 材料・費用の割り当ての一部 | 期間 0 なら両方、実績開始のある費用だけの仕事なら費用を省く。ほかは量を保つため `Units` と `Work` を利用 | [次の版の EX-38〜41](https://github.com/GoodRelax/gr-scheduler/blob/11782834691923289816d3659d2712e56cc2b80c/docs/spec/spec-ch4-13.md)、CR-971・BGQA166 問 3 a |

**根拠**　FR-021 IMPS-878・MR-17、FR-057、CR-949・CR-951・CR-961・CR-964。[除外する要素の全一覧](../spec/_source/mspdi-read-omissions.json)の `everyRow` は全行、`heldRow` は GRS が扱うプロジェクト、タスクと、タスク・担当がそろう割り当て、`costFieldOnly` は費用欄に適用する。[読み込み時の処理](https://github.com/GoodRelax/gr-scheduler/blob/dd5d3be8176022c670be1b5a98ba76c9a76d27e3/src/adapter/document-codec/read-omissions.ts#L61)・[次の版の例外](https://github.com/GoodRelax/gr-scheduler/blob/11782834691923289816d3659d2712e56cc2b80c/src/adapter/document-codec/read-omissions.ts#L72)。

<a id="xml-out"></a>
### 書き出した XML が開けないとき

**まず見るところ**　GRS の今の書き方で MSP が開けなかった見本は 1 本もない。MSP で開かないときは、GRS の書き出しの後に、ほかの道具か人が XML を直していないかを先に確かめる。

**実機で開けなかった 1 本**　`c3-cost-amount`（`material-final`）は、比較のために費用の割り当てへ金額の欄（`Cost`・`ActualCost`・`RemainingCost`）を足した見本。MSP はサーバーのエラー（0x80010105）を返して開けなかった。GRS は 3 つの欄を書かない。MSP 自身が書いた、金額の入った XML（同じ回の `b1-msp`）は開いたので、金額の欄があるだけでは失敗しない。**未確認**　失敗の原因と、もう一度開いても失敗するか。

**どうなるか**　GRS は pj15 だけの要素があれば pj15、なければ pj12 に合うように書く。GRS 新規は pj12 に合わせる。既知の子要素は定義書の順に並べる。どちらの定義書にもない要素を控えから戻す場合は、定義書への適合に例外がある。根の名前空間は、取り込み元があれば取り込み元の指定を保ち、GRS 新規なら `http://schemas.microsoft.com/project/2007` を使う。

**実機**　MSP で[土日の 4 本](#evidence)はすべて開いた。MSP 自身が書いた XML でも、名前空間と、`GUID`・`Views` を含む 12 種類の要素が公式の XSD と異なる（共有フォルダの `msp-final-check/README.md`）。XSD との違いだけから開けるかどうかは決められない。

**別製品の実機**　ProjectLibre 1.9.8 では、以前の見本が pj12・pj15 の XSD 検査を通っても、例外日が `Type=9` だと暦で止まり、`Type` だけを 1 に直すと `Units` のない割り当てで止まった。両方を直した写しは開いた。ProjectLibre の結果は MSP の拒否例には数えない。[DFC-1960・1962 の比較記録](fixed-defects.md)。

**なぜか**　定義書で許される値や省略でも、読み手が扱えないことがある。GRS が作る一度きりの例外日は `Type=1`、`Occurrences=1`、`EnteredByOccurrences=0` とし、日付の範囲で終了を決める。元からある Type 9 は勝手に変更しない。GRS が作る人の割り当てには割合を書く。

**公式資料**　[Microsoft の休日の例の引用](../../change-request/CR-654-the-mspdi-export-opens-in-other-readers.md)では、1 日の休日は `Occurrences=1`、2 日の休日は `Occurrences=2`。どちらも `EnteredByOccurrences=0` で、終了を日付で決める。[Microsoft Learn の年の範囲の引用](../../change-request/CR-831-the-accepted-days-are-the-years-ms-project-holds.md)は 1984〜2149 年。GRS も[1984〜2149 年の範囲](../spec/_assets/tbl-settings.md)を使う。

**見本の集計**　[交換相手が書いた XML 6 本](../../sample-schedule/)の例外日 516 件は、[2 日以上にわたる 64 件を含め](../../change-request/CR-654-the-mspdi-export-opens-in-other-readers.md)、すべて `Occurrences=1` だった。

**実機**　e2 の「休日出勤」は `Occurrences` が入力の 1 から、MSP の保存後の 2 に変わった。`EnteredByOccurrences=0` と 2/27〜2/28 の日付範囲は変わらなかった。

**実機**　名前が 255 文字、256 文字、512 文字のタスクを含むファイル（`final`、`msp-long-name`）も開いた。MSP は断らず、256 文字と 512 文字の名前を 255 文字に切った。

**未確認**　MSP が XML を断る条件。要素の値ごとに MSP が断る境目は調べていない。1984〜2149 年の範囲外の日付を含むファイルを、MSP が断るか、値を調整して開くかも試していない。GRS 自身が断る条件は[読み込みの表](#refusals)を参照。

**根拠**　JDG-1300・1301・3139、CR-429・CR-654・CR-831・CR-949。[FR-057 EX-1・10・13〜15](../spec/spec-ch4-13.md)。[名前空間](https://github.com/GoodRelax/gr-scheduler/blob/dd5d3be8176022c670be1b5a98ba76c9a76d27e3/src/adapter/document-codec/mspdi-codec.ts#L778)・[要素の並び](../../src/adapter/document-codec/mspdi-child-placement.ts)・[例外日](https://github.com/GoodRelax/gr-scheduler/blob/dd5d3be8176022c670be1b5a98ba76c9a76d27e3/src/adapter/document-codec/mspdi-calendars.ts#L356)・[割合](https://github.com/GoodRelax/gr-scheduler/blob/dd5d3be8176022c670be1b5a98ba76c9a76d27e3/src/adapter/document-codec/mspdi-codec.ts#L919)。

<a id="mapping"></a>
### β 版の後に仕様の付属資料へ移すときの対応表

| 仕様から参照する要求・行 | 参照先の項目 |
| --- | --- |
| FR-021 IMPS-878、FR-057 EX-2〜4、FR-087 OP-24、FR-096 IMPS-1033 | [交換の方針](#policy)・[実機の記録と対象の版](#evidence)・[渡らないもの](#omissions) |
| FR-054 IMPS-755〜766・2116・2117、FR-088 WC-4・IMPS-731、FR-057 IMPS-909・EX-4・7・13・48・49 | [単位と暦](#units)・[暦の読み込み](#calendar-in)・[例外日の時間帯](#holiday) |
| FR-021 IO-1・MR-1〜4・9〜15・18、FR-023 IMPS-2022・2108・2320、表 T-220 IV-7・14・17・24、FR-032 IMPS-2001、FR-087 OP-12、FR-341 IMPS-934〜936、FR-342 IMPS-938・939、FR-057 EX-1・10・15・18・20・60、FR-396 IMPS-2330 | [GRS が断る条件](#refusals)・[書き出した XML](#xml-out) |
| FR-011、FR-012 IMPS-460〜462・473・474・485・486・2363・2364、FR-021 MR-5〜7・11〜14 | [進捗の読み込み](#progress-in)・[長さ 0](#zero-in)・[割合と端数](#progress-out) |
| FR-057 EX-7・11・12・26〜33・44〜49（DV-1）、FR-096 IMPS-1033 | [出す日付と期間](#dates-out)・[土日だけ](#weekend-only)・[土日をまたぐ場合](#weekend-crossing)・[マイルストーン](#milestone-out) |
| FR-009 IMPS-353〜362、FR-131 VC-15、FR-021 MR-2・10・15 | [依存線とラグ](#links) |
| FR-008 AS-13、FR-022 IMPS-903、FR-056 MG-1〜3、FR-057 EX-2・5・14・41・50 | [UID と担当の順](#identity)・[作業時間](#work) |
| FR-015、FR-021 MR-16、FR-087 OP-4、FR-057 EX-6・8・16・51・52 | [前回予定](#baseline)・[拡張属性](#fields) |
| FR-021 IMPS-878・MR-17、FR-023 IMPS-2033・IV-25、FR-057 EX-12・14・34・35・37〜43・52、次のバージョンから EX-53（PR 373） | [割り当ての読み込み](#assignments-in)・[人](#work)・[材料](#material)・[費用](#cost)・[渡らないもの](#omissions) |
